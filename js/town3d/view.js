// 立体の街を描く（Three.js）。別のキャンバスに描いて、ゲームの画面へ貼る。
// 軽くするための決まり:
//   ・動かない物は、区画（12×12マス）ごとにまとめて1〜2回で描く。画面の外の区画は描かない。
//   ・遠い区画の建物は、壁と屋根だけの簡単な形に切り替える。
//   ・本物の影の計算はせず、足元に影の形を敷く。
//   ・画質「軽い」は、輪郭線と細かい飾りを省き、描く細かさも下げる。
import * as THREE from '../../vendor/three.module.min.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { MODELS, GROUND, LAND as LAND0, LAND_SEASON, LIGHTS, ROADS, WINDOW, fallbackModel, seasonLeaf, seasonParts, stackedModel } from '../../data/models3d.js';
import { compileModel, place } from './geo.js';
import { TOWN_IDK_SCALE, TOWN_VIEW } from '../../data/townView.js';

export const IDK_H = 0.62 * TOWN_IDK_SCALE; // IDKの背の高さ（マス）。見やすいように、建物の扉（0.6）より少し大きい（data/townView.js）
const WHITE = new THREE.Color(0xffffff);
const FOV = 32;
const CHUNK = 12; // 区画の大きさ（マス）
const QUALITY = {
  normal: { line: true, detail: true, scale: 1, aa: true, far: 62, ring: 3 },
  light: { line: false, detail: false, scale: 0.7, aa: false, far: 30, ring: 1 },
};
const lin = (hex) => new THREE.Color(hex); // sRGB の色を、光の計算用の色に直す

// 段階のある陰影（3段）
function toonSteps() {
  const t = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,216,74,0.9)');
  gr.addColorStop(0.4, 'rgba(255,216,74,0.35)');
  gr.addColorStop(1, 'rgba(255,216,74,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const attr = (arr, size = 3) => new THREE.Float32BufferAttribute(arr, size);
function colorAttr(b) {
  const out = new Float32Array(b.col.length);
  const c = new THREE.Color();
  for (let i = 0; i < out.length; i += 3) {
    c.setRGB(b.col[i], b.col[i + 1], b.col[i + 2], THREE.SRGBColorSpace);
    out[i] = c.r; out[i + 1] = c.g; out[i + 2] = c.b;
  }
  return new THREE.BufferAttribute(out, 3);
}
function geo(b, { col = true, nor = true } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', attr(b.pos));
  if (nor) g.setAttribute('normal', attr(b.nor));
  if (col) g.setAttribute('color', colorAttr(b));
  return g;
}
// 場所から決まる、でたらめに見える数（0〜1）。木の並びなどに使う
const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

// 地面に敷くもの1マスの部品。nb = となりに同じ種類があるか { u, d, l, r }（u=奥、d=手前）
let iceNow = false; // 冬かどうか（build のはじめに入れる）
function groundParts(type, nb, seed, lv = 2) {
  let g = (type === 'road' && ROADS[lv]) || GROUND[type] || { c: '#999999' };
  if (type === 'pond' && iceNow) g = { ...g, c: '#cfe4ec', wave: '#e6f1f5' }; // 冬は、池に氷
  const y = 0.006;
  const parts = [{ s: 'flat', p: [0, y, 0], d: [1.002, 1.002], c: g.c }];
  const side = (k, w, c, h = y + 0.002) => { // ふち（となりが同じ種類でない辺だけ）
    if (!nb.u) parts.push({ s: 'flat', p: [0, h, -0.5 + k], d: [1, w], c });
    if (!nb.d) parts.push({ s: 'flat', p: [0, h, 0.5 - k], d: [1, w], c });
    if (!nb.l) parts.push({ s: 'flat', p: [-0.5 + k, h, 0], d: [w, 1], c });
    if (!nb.r) parts.push({ s: 'flat', p: [0.5 - k, h, 0], d: [w, 1], c });
  };
  if (type === 'road') {
    side(0.04, lv >= 3 ? 0.05 : 0.08, g.edge);
    // 石畳の継ぎ目（村）と、まんなかの白線（都市から）
    if (lv === 1) for (const z of [-0.25, 0.25]) parts.push({ s: 'flat', p: [0, y + 0.002, z], d: [0.9, 0.03], c: g.edge });
    if (g.line) { const h = nb.l || nb.r || !(nb.u || nb.d); parts.push({ s: 'flat', p: [0, y + 0.003, 0], d: h ? [0.5, 0.06] : [0.06, 0.5], c: g.line }); }
  }
  if (type === 'soil') {
    for (const z of [-0.3, 0, 0.3]) parts.push({ s: 'flat', p: [0, y + 0.002, z], d: [0.86, 0.07], c: g.edge });
  }
  if (type === 'pond') {
    side(0.05, 0.1, g.rim, y + 0.004); // 岸
    // 水面のゆらぎ（明るい短い線）
    for (let i = 0; i < 2; i++) parts.push({ s: 'flat', p: [(rnd(seed, i) - 0.5) * 0.5, y + 0.002, (rnd(i, seed) - 0.5) * 0.6], d: [0.2 + rnd(seed + i, 3) * 0.16, 0.035], c: g.wave });
  }
  if (type === 'rail') {
    // 枕木とレール。左右につながるなら横向き、奥と手前につながるなら縦向き（角と行き止まりは両方）
    const h = nb.l || nb.r || !(nb.u || nb.d);
    const v = nb.u || nb.d;
    for (const [on, ry] of [[h, 0], [v, Math.PI / 2]]) {
      if (!on) continue;
      for (const k of [-0.375, -0.125, 0.125, 0.375]) parts.push({ s: 'box', p: ry ? [0, y, -k] : [k, y, 0], d: [0.1, 0.035, 0.62], c: g.tie, ry, bucket: 'flat' });
      for (const k of [-0.2, 0.2]) parts.push({ s: 'box', p: ry ? [k, y + 0.03, 0] : [0, y + 0.03, k], d: [1.002, 0.035, 0.05], c: g.rail, ry, bucket: 'flat' });
    }
  }
  return parts;
}

export class TownView {
  constructor({ quality = 'normal' } = {}) {
    this.q = QUALITY[quality] || QUALITY.normal;
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: this.q.aa, powerPreference: 'high-performance' });
    this.canvas.addEventListener('webglcontextlost', () => { this.lost = true; }); // 端末が立体の表示を止めたとき（メモリ不足など）
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xffffff, 50, 120);
    this.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.8, 520);
    this.amb = new THREE.AmbientLight(0xffffff, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    // 夜に、えらんだ建物だけを照らす明かり（暗くなりすぎないように）。使わないときは強さ0のまま置いておく（出し入れすると、描き方の作り直しで一瞬止まる）
    this.spotLight = new THREE.PointLight(0xfff0d0, 0, 8, 0);
    this.scene.add(this.amb, this.sun, this.spotLight);
    this.steps = toonSteps();
    this.thick = { value: 0.03 };
    this.toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.steps });
    // 輪郭線: 同じ形を外へ少しふくらませ、裏側だけを黒で描く
    this.line = new THREE.MeshBasicMaterial({ color: 0x14101a, side: THREE.BackSide });
    this.line.onBeforeCompile = (sh) => {
      sh.uniforms.uThick = this.thick;
      sh.vertexShader = `attribute vec3 outlineDir;\nuniform float uThick;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += outlineDir * uThick;');
    };
    this.winMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.town = new THREE.Group(); // 街を作り直すたびに入れ替える
    this.scene.add(this.town);
    this.cam = { x: 0, z: 0, yaw: 0, pitch: 0.9, dist: 20 };
    this.sprites = new Map(); // IDKの id → 板
    this.spriteMats = new Map(); // 画像の場所 → 材質と絵の範囲
    this.spriteGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0); // 下の辺のまんなかが原点
    this.spriteGroup = new THREE.Group();
    this.scene.add(this.spriteGroup);
    // IDKの足元の丸い影（まとめて1回で描く）
    const blob = new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(blob, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), 128);
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 2;
    this.scene.add(this.blobs);
    // 置く場所・えらんだ場所を光らせるマス
    this.marks = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 5;
    this.marks.visible = false;
    this.scene.add(this.marks);
    this.marksKey = '';
    this.ray = new THREE.Raycaster();
    this.boxes = [];
    this.chunks = [];
    this.tod = null;
    this.spriteTint = new THREE.Color(0xffffff);
    this.tmp = new THREE.Object3D();
    this.models = {};
  }
  // stage … 建て替えの段階（2・3は、上へ階を積んだ模型）
  // 季節の見た目を変える（変わったら、模型を作り直す）
  setLook(look) {
    if (look === this.look) return;
    this.look = look;
    this.models = {};
  }
  model(type, lod, stage = 1) {
    const key = type + (stage > 1 ? `@${stage}` : '') + (lod ? ':far' : '');
    if (!this.models[key]) {
      const parts = seasonParts(stackedModel(MODELS[type] || fallbackModel(BUILDING_BY_ID[type]), stage), this.look, type);
      this.models[key] = compileModel(lod ? parts.slice(0, 2) : parts, { detail: this.q.detail });
    }
    return this.models[key];
  }
  solidMesh(b, parent, withLine = true) {
    const g = geo(b);
    parent.add(new THREE.Mesh(g, this.toon));
    if (withLine && this.q.line) {
      g.setAttribute('outlineDir', attr(b.line));
      parent.add(new THREE.Mesh(g, this.line));
    }
    return g;
  }

  // ---- 街を作る（置いてある物が変わったときだけ）。skip = 動かしている最中の建物（描かない）----
  build(cells, n, skip = null, lv = 2) {
    const drop = (o) => { for (const c of [...o.children]) { drop(c); o.remove(c); } if (o.geometry) o.geometry.dispose(); };
    drop(this.town);
    this.n = n;
    const half = n / 2;
    const add = (mesh, order = 0, parent = this.town) => { mesh.renderOrder = order; parent.add(mesh); return mesh; };
    const LAND = LAND_SEASON[this.look] || LAND0; // 季節の草地の色
    iceNow = this.look === 'winter';
    const all = {}; // 街ぜんたいで1つにまとめるもの（地面・窓・看板・影）
    const chunkOf = new Map();
    this.boxes = [];
    this.winRanges = [];
    // 地面: 土地（草地）と、そのまわり
    place(all, compileModel([
      { s: 'flat', p: [0, -0.03, 0], d: [n + 400, n + 400], c: LAND.outside },
      { s: 'flat', p: [0, -0.01, 0], d: [n + 0.5, n + 0.5], c: LAND.edge },
      { s: 'flat', p: [0, 0, 0], d: [n, n], c: LAND.grass },
    ]), 0, 0);
    // 草地のむら（少し濃い色の四角をまばらに置く）
    const patch = compileModel([{ s: 'flat', p: [0, 0.002, 0], d: [1.6, 1.1], c: LAND.patch }]);
    for (let i = 0; i < (n * n) / 14; i++) place(all, patch, (rnd(i, 1) - 0.5) * (n - 2), (rnd(2, i) - 0.5) * (n - 2), i % 2);
    const map = new Map();
    for (const c of cells) if (BUILDING_BY_ID[c.type].kind === 'ground') map.set(c.x * 1000 + c.y, c.type);
    const groundModels = {};
    const lamps = [];
    for (const c of cells) {
      if (c === skip) continue;
      const def = BUILDING_BY_ID[c.type];
      const s = def.size || 1;
      const x = c.x + s / 2 - half;
      const z = c.y + s / 2 - half;
      if (def.kind === 'ground') {
        const same = (dx, dy) => map.get((c.x + dx) * 1000 + c.y + dy) === c.type;
        const nb = { u: same(0, -1), d: same(0, 1), l: same(-1, 0), r: same(1, 0) };
        const seed = c.type === 'pond' ? (c.x * 7 + c.y * 13) % 5 : 0;
        const key = `${c.type}${+nb.u}${+nb.d}${+nb.l}${+nb.r}${seed}`;
        place(all, (groundModels[key] ||= compileModel(groundParts(c.type, nb, seed, lv))), x, z);
        continue;
      }
      const key = `${Math.floor(c.x / CHUNK)},${Math.floor(c.y / CHUNK)}`;
      let ch = chunkOf.get(key);
      if (!ch) chunkOf.set(key, (ch = { near: {}, far: {}, x: (Math.floor(c.x / CHUNK) + 0.5) * CHUNK - half, z: (Math.floor(c.y / CHUNK) + 0.5) * CHUNK - half }));
      const m = this.model(c.type, false, c.stage || 1);
      const rot = c.rot || 0;
      // 足元の影（建物の形に合わせた四角。少し右手前へずらす）
      if (s > 1) place(all, (this.models[`shadow${s}`] ||= compileModel([{ s: 'flat', p: [0.1, 0.004, 0.12], d: [s * 0.86, s * 0.8], bucket: 'shadow' }])), x, z);
      // 立体の部分は区画ごとに、窓・看板・地面に敷く部分は街ぜんたいでまとめる
      const { solid, ...rest } = m.buckets;
      if (solid) place(ch.near, { buckets: { solid } }, x, z, rot);
      const r = place(all, { buckets: rest }, x, z, rot);
      if (s > 1) place(ch.far, this.model(c.type, true, c.stage || 1), x, z, rot);
      else if (solid) place(ch.far, { buckets: { solid } }, x, z, rot);
      if (r.win) this.winRanges.push({ cell: c, kind: def.kind, start: r.win[0], count: r.win[1] });
      if (def.light) lamps.push([x, z]);
      this.boxes.push({ cell: c, box: new THREE.Box3(new THREE.Vector3(x - s * 0.45, 0, z - s * 0.45), new THREE.Vector3(x + s * 0.45, m.top, z + s * 0.45)) });
    }
    if (all.flat) add(new THREE.Mesh(geo(all.flat), this.toon)).frustumCulled = false;
    if (all.shadow) add(new THREE.Mesh(geo(all.shadow, { col: false, nor: false }), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false })), 1).frustumCulled = false;
    this.chunks = [];
    for (const ch of chunkOf.values()) {
      const near = new THREE.Group();
      const far = new THREE.Group();
      if (ch.near.solid) this.solidMesh(ch.near.solid, near);
      if (ch.far.solid) this.solidMesh(ch.far.solid, far, false);
      this.town.add(near, far);
      this.chunks.push({ near, far, x: ch.x, z: ch.z });
    }
    this.win = null;
    this.halo = this.pools = null;
    if (all.win) {
      const g = geo(all.win, { nor: false });
      this.win = { geo: g, glow: all.win.glow, state: new Map(), base: Float32Array.from(g.getAttribute('color').array) }; // base = 明かりが消えているときの色（提灯の赤など。部品の c）
      add(new THREE.Mesh(g, this.winMat)).frustumCulled = false;
    }
    if (lamps.length) {
      // 街灯の光（夕方と夜だけ。光の玉と、地面の明かり）
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', attr(lamps.flatMap(([x, z]) => [x, 1.03, z])));
      this.halo = add(new THREE.Points(pg, new THREE.PointsMaterial({ map: (this.glowTex ||= glowTexture()), size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })), 4);
      const pools = {};
      const disc = compileModel([{ s: 'disc', p: [0, 0.02, 0], d: [1.1], bucket: 'pool', seg: 16 }]);
      for (const [x, z] of lamps) place(pools, disc, x, z);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', attr(pools.pool.pos));
      this.pools = add(new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })), 3);
      this.halo.frustumCulled = this.pools.frustumCulled = false;
    }
    for (const [name, b] of Object.entries(all)) {
      if (!name.startsWith('tex:')) continue;
      const g = geo(b, { col: false });
      g.setAttribute('uv', attr(b.uv, 2));
      const tex = name === 'tex:@barber' ? this.barberTexture() : new THREE.TextureLoader().load(name.slice(4));
      tex.colorSpace = THREE.SRGBColorSpace;
      add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: tex, gradientMap: this.steps, transparent: true, alphaTest: 0.5 }))).frustumCulled = false;
    }
    // 土地の外側: 森で囲む（その先は霧でぼかす）。土地が広がれば、森も外へ動く
    const ring = {};
    const trees = [0, 1, 2].map((k) => compileModel([
      { s: 'cyl', p: [0, 0, 0], d: [0.1, 0.5], seg: 5, c: '#5c4230' },
      { s: 'ball', p: [0, 0.3, 0], d: [0.5 + k * 0.08], sy: 1 + k * 0.15, seg: 6, rings: 4, c: seasonLeaf(['#3f5f42', '#48694a', '#375639'][k], this.look, k) },
    ]));
    for (let row = 0; row < this.q.ring; row++) {
      const r0 = half + 1.2 + row * 1.6;
      const count = Math.floor((r0 * 8) / 1.5);
      for (let i = 0; i < count; i++) {
        const t = (i / count) * 4; // 四角い土地のまわりを一周
        const sidePos = (t % 1) * 2 - 1;
        const off = r0 + rnd(i, row) * 1.1;
        const [x, z] = [[sidePos * r0, -off], [off, sidePos * r0], [-sidePos * r0, off], [-off, -sidePos * r0]][Math.floor(t) % 4];
        place(ring, trees[(i + row) % 3], x + (rnd(row, i) - 0.5) * 0.8, z + (rnd(i * 3, row) - 0.5) * 0.8);
      }
    }
    if (ring.solid) add(new THREE.Mesh(geo(ring.solid), this.toon)).frustumCulled = false;
    this.tod = null;
  }

  // 床屋のポールのしま模様（赤・白・青のななめの帯。描くたびに少しずつ流して、回って見せる）
  barberTexture() {
    if (this.barber) return this.barber;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#f2efe6';
    g.fillRect(0, 0, 64, 64);
    for (const [col, off] of [['#c0443a', 0], ['#3f5f9a', 32]]) {
      g.fillStyle = col;
      for (let k = -1; k < 2; k++) { g.beginPath(); g.moveTo(0, off + k * 64); g.lineTo(64, off + 64 + k * 64); g.lineTo(64, off + 80 + k * 64); g.lineTo(0, off + 16 + k * 64); g.fill(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return (this.barber = t);
  }

  // ---- 電車（線路の上を走る）。list: [{ x, z, angle=進む向き, color=路線の色（無ければ帯なし） }]。路線ごとに1本 ----
  trains(list) {
    this.trainGroups ||= [];
    if (list.length && !this.trainParts) {
      const m = compileModel(MODELS.train || [
        { s: 'rbox', p: [0, 0.12, 0], d: [2.1, 0.56, 0.66], r: 0.1, c: '#6f8f6a' },
        { s: 'box', p: [0, 0.68, 0], d: [2.0, 0.07, 0.6], c: '#d8d2c0' },
      ], { detail: this.q.detail });
      // 形は1回だけ作って、どの電車でも使い回す
      const solid = m.buckets.solid ? geo(m.buckets.solid) : null;
      if (solid && this.q.line) solid.setAttribute('outlineDir', attr(m.buckets.solid.line));
      this.trainWin = new THREE.MeshBasicMaterial({ color: lin(this.tod === 'night' || this.tod === 'evening' ? WINDOW.lit : WINDOW.day) });
      this.trainParts = { solid, win: m.buckets.win ? geo(m.buckets.win, { col: false, nor: false }) : null, top: m.top, band: new THREE.BoxGeometry(2.0, 0.07, 0.7) };
    }
    list.forEach((t, i) => {
      let g = this.trainGroups[i];
      if (!g) {
        g = this.trainGroups[i] = new THREE.Group();
        const P = this.trainParts;
        if (P.solid) { g.add(new THREE.Mesh(P.solid, this.toon)); if (this.q.line) g.add(new THREE.Mesh(P.solid, this.line)); }
        if (P.win) g.add(new THREE.Mesh(P.win, this.trainWin));
        g.userData.band = new THREE.Mesh(P.band, new THREE.MeshBasicMaterial({ color: 0xffffff })); // 路線の色の帯（屋根の上）
        g.userData.band.position.y = P.top + 0.02;
        g.add(g.userData.band);
        for (const o of g.children) o.frustumCulled = false;
        this.scene.add(g);
      }
      g.visible = true;
      g.position.set(t.x, 0.05, t.z);
      g.rotation.y = t.angle;
      g.userData.band.visible = !!t.color;
      if (t.color) g.userData.band.material.color.set(t.color);
    });
    for (let i = list.length; i < this.trainGroups.length; i++) this.trainGroups[i].visible = false;
  }

  // ---- 時間帯の光と、窓の明かり ----
  // lit(cell) は、その建物に明かりがついているか
  light(tod, lit) {
    const lkey = tod === 'night' && this.cityBright ? 'nightCity' : tod; // 大都市の夜は明るい
    const L = LIGHTS[lkey];
    if (tod !== this.tod || lkey !== this.lkey) {
      this.tod = tod;
      this.lkey = lkey;
      this.amb.color.set(L.amb[0]);
      this.amb.intensity = L.amb[1] * Math.PI;
      this.sun.color.set(L.sun[0]);
      this.sun.intensity = L.sun[1] * Math.PI;
      this.sun.position.set(...L.dir);
      this.renderer.setClearColor(lin(L.sky));
      this.scene.fog.color.set(L.sky);
      this.spriteTint.set(L.sprite);
      if (tod === 'night') this.spriteTint.lerp(WHITE, TOWN_VIEW.nightIdk); // 夜でも、IDKは暗くなりすぎないようにする
      for (const m of this.spriteMats.values()) m.mat.color.copy(this.spriteTint);
      if (this.win) this.win.state.clear();
      const glow = tod === 'night' || tod === 'evening';
      if (this.halo) this.halo.visible = this.pools.visible = glow;
      if (this.pools) this.pools.material.opacity = tod === 'night' ? 0.16 : 0.07;
      if (this.trainWin) this.trainWin.color.set(glow ? WINDOW.lit : WINDOW.day);
    }
    if (!this.win) return;
    const night = tod === 'night';
    const dusk = tod === 'evening';
    const col = this.win.geo.getAttribute('color');
    const c = new THREE.Color();
    let changed = false;
    for (const r of this.winRanges) {
      const on = lit(r.cell);
      // 窓: 昼は水色。夕方・夜は明かりがあれば黄色、夜に明かりが無ければ暗い。街灯や提灯: 夕方と夜に光る。
      const w = night ? (on ? 'lit' : 'dark') : dusk && on ? 'lit' : 'day';
      const l = night || dusk ? 'lit' : 'lampOff';
      const key = w + l;
      if (this.win.state.get(r.cell) === key) continue;
      this.win.state.set(r.cell, key);
      changed = true;
      for (let i = r.start; i < r.start + r.count; i++) {
        if (this.win.glow[i] && l === 'lampOff') { col.setXYZ(i, this.win.base[i * 3], this.win.base[i * 3 + 1], this.win.base[i * 3 + 2]); continue; }
        c.set(WINDOW[this.win.glow[i] ? l : w]);
        col.setXYZ(i, c.r, c.g, c.b);
      }
    }
    if (changed) col.needsUpdate = true;
  }

  // 夜に、その建物（cell）を照らす。null なら消す
  spot(cell) {
    const b = cell && this.tod === 'night' ? this.boxes.find((o) => o.cell === cell) : null;
    if (!b) { this.spotLight.intensity = 0; return; }
    const { min, max } = b.box;
    const w = max.x - min.x;
    // 建物の、カメラ側のななめ上から照らす
    this.spotLight.position.set((min.x + max.x) / 2 + Math.sin(this.cam.yaw) * (w * 0.5 + 1.2), max.y + 1.6, (min.z + max.z) / 2 + Math.cos(this.cam.yaw) * (w * 0.5 + 1.2));
    this.spotLight.distance = w * 1.6 + 5;
    this.spotLight.intensity = TOWN_VIEW.nightLight;
  }

  // ---- 置く場所・えらんだ場所のマスを光らせる。list: [{ x, y, w, h, c }]（マス。c は色）----
  mark(list) {
    const key = list.map((m) => `${m.x},${m.y},${m.w},${m.h},${m.c}`).join('|');
    if (key === this.marksKey) return;
    this.marksKey = key;
    const pos = [];
    const col = [];
    const c = new THREE.Color();
    const half = this.n / 2;
    for (const m of list) {
      const x0 = m.x - half + 0.03, x1 = m.x + m.w - half - 0.03, z0 = m.y - half + 0.03, z1 = m.y + m.h - half - 0.03;
      pos.push(x0, 0.04, z0, x0, 0.04, z1, x1, 0.04, z1, x0, 0.04, z0, x1, 0.04, z1, x1, 0.04, z0);
      c.set(m.c);
      for (let i = 0; i < 6; i++) col.push(c.r, c.g, c.b);
    }
    const g = this.marks.geometry;
    g.setAttribute('position', attr(pos));
    g.setAttribute('color', attr(col));
    this.marks.visible = list.length > 0;
  }

  // ---- IDK（常にカメラの方を向く板）----
  // ghost=true は足元を半透明にする（花子さん）
  // recolor … 読みこんだ絵を作り変える（色違い）。そのときは、別の絵として覚えておく
  // fallback … 絵のファイルがまだ無いとき（追加仕様05の10体）に、かわりに使う仮の絵を作る関数
  spriteMat(path, ghost, recolor = null, fallback = null, name = null) {
    const key = name || (recolor ? `${path}#s` : path); // name … 作り変えた絵に付ける別の名前（池のクラーケンの触手など）
    let m = this.spriteMats.get(key);
    if (m) return m;
    // 絵の中でキャラが描かれている範囲（足元を地面に付けるため）。読み込めたら調べる
    m = { mat: null, box: { top: 1, bottom: 0 }, aspect: 1 };
    const tex = new THREE.Texture();
    const raw = new Image();
    raw.onerror = () => { if (fallback) use(fallback()); };
    raw.onload = () => use(recolor ? recolor(raw) : raw);
    const use = (img) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, 64, 64);
      const d = g.getImageData(0, 0, 64, 64).data;
      let y0 = 64, y1 = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 40) { y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      if (y1 > y0) m.box = { top: 1 - y0 / 64, bottom: 1 - y1 / 64 };
      m.aspect = img.width / img.height || 1;
      if (ghost) {
        // 足元へ向かって、だんだん透ける絵に作り変える
        const big = document.createElement('canvas');
        big.width = img.width;
        big.height = img.height;
        const b = big.getContext('2d');
        b.drawImage(img, 0, 0);
        b.globalCompositeOperation = 'destination-out';
        const fade = b.createLinearGradient(0, ((y0 + (y1 - y0) * 0.62) / 64) * img.height, 0, (y1 / 64) * img.height);
        fade.addColorStop(0, 'rgba(0,0,0,0)');
        fade.addColorStop(1, 'rgba(0,0,0,0.85)');
        b.fillStyle = fade;
        b.fillRect(0, 0, img.width, img.height);
        tex.image = big;
      } else tex.image = img;
      tex.needsUpdate = true;
    };
    raw.src = path;
    tex.colorSpace = THREE.SRGBColorSpace;
    m.mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: ghost ? 0.08 : 0.5, transparent: !!ghost, depthWrite: !ghost, side: THREE.DoubleSide, color: this.spriteTint.clone() });
    this.spriteMats.set(key, m);
    return m;
  }
  // list: [{ id, path, x, z, face, hop, ghost, scale }]（x, z は街のまんなかを原点にした位置）
  walkers(list) {
    const seen = new Set();
    let i = 0;
    // 真上に近い目線では、板を少しだけ起こして、細い線に見えないようにする
    const tilt = -Math.max(0, this.cam.pitch - 0.85) * 0.75;
    for (const w of list) {
      seen.add(w.id);
      let s = this.sprites.get(w.id);
      const m = this.spriteMat(w.path, w.ghost, w.recolor, w.fallback, w.key);
      if (!s) {
        s = new THREE.Mesh(this.spriteGeo, m.mat);
        s.rotation.order = 'YXZ';
        s.renderOrder = 6;
        this.sprites.set(w.id, s);
        this.spriteGroup.add(s);
      }
      s.material = m.mat;
      // 絵の中のキャラの高さを IDK_H にそろえ、足元（キャラの下端）を地面に置く
      // 横長の絵は、板を絵の幅に合わせる（幅はふつうの w.wide 倍まで）。空を飛ぶIDKは浮かせる
      const fit = m.aspect > 1 ? Math.min(1, (w.wide || 1) / m.aspect) : 1;
      const k = (IDK_H * (w.scale || 1) * fit) / Math.max(0.2, m.box.top - m.box.bottom);
      s.scale.set(k * w.face * m.aspect, k, 1);
      s.position.set(w.x, -k * m.box.bottom + (w.hop || 0) + (w.float || 0) * IDK_H * 0.5, w.z);
      s.rotation.y = this.cam.yaw;
      s.rotation.x = tilt;
      if (i < 128) {
        this.tmp.position.set(w.x, 0.015, w.z);
        this.tmp.scale.setScalar((w.scale || 1) * TOWN_IDK_SCALE);
        this.tmp.updateMatrix();
        this.blobs.setMatrixAt(i++, this.tmp.matrix);
      }
    }
    this.blobs.count = i;
    this.blobs.instanceMatrix.needsUpdate = true;
    for (const [id, s] of this.sprites) if (!seen.has(id)) { this.spriteGroup.remove(s); this.sprites.delete(id); }
  }

  // ---- 視点 ----
  placeCamera() {
    const c = this.cam;
    c.pitch = Math.max(0.12, Math.min(1.5, c.pitch)); // 低い目線（約7度）〜ほぼ真上（約86度）。地面の下には潜らない
    c.dist = Math.max(4, Math.min(Math.max(60, this.n * 2.4), c.dist));
    const lim = this.n / 2 + 4;
    c.x = Math.max(-lim, Math.min(lim, c.x));
    c.z = Math.max(-lim, Math.min(lim, c.z));
    const h = Math.cos(c.pitch) * c.dist;
    this.camera.position.set(c.x + Math.sin(c.yaw) * h, Math.sin(c.pitch) * c.dist, c.z + Math.cos(c.yaw) * h);
    this.camera.lookAt(c.x, 0.4, c.z);
    this.thick.value = Math.max(0.016, Math.min(0.09, c.dist * 0.0017)); // 遠くから見ても輪郭線が消えない太さ
    // 霧: 見ている所ははっきり、土地の外へ行くほど空の色にとける
    this.scene.fog.near = c.dist + this.n * 0.45 + 6;
    this.scene.fog.far = c.dist + this.n * 0.9 + 46;
    // 遠い区画は、簡単な形に切り替える
    const p = this.camera.position;
    for (const ch of this.chunks) {
      const far = Math.hypot(ch.x - p.x, p.y, ch.z - p.z) > this.q.far;
      ch.near.visible = !far;
      ch.far.visible = far;
    }
  }
  // 画面の1点ぶん指を動かしたときに、地面の上で動く長さ
  panScale() {
    return (2 * this.cam.dist * Math.tan((FOV * Math.PI) / 360)) / 720;
  }
  pan(dx, dy) {
    const c = this.cam;
    const k = this.panScale();
    const f = k / Math.max(0.35, Math.sin(c.pitch));
    c.x += -Math.cos(c.yaw) * dx * k - Math.sin(c.yaw) * dy * f;
    c.z += Math.sin(c.yaw) * dx * k - Math.cos(c.yaw) * dy * f;
  }

  // ---- 描く ----
  render(w, h) {
    w = Math.round(w * this.q.scale);
    h = Math.round(h * this.q.scale);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.placeCamera();
    if (this.barber) this.barber.offset.y = -(performance.now() / 1600) % 1;
    this.renderer.render(this.scene, this.camera);
    return this.canvas;
  }
  // 街の中の場所 → 画面（W×H）の場所。カメラの後ろなら null
  project(x, y, z, W, H) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    if (v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
  }
  aim(sx, sy, W, H) {
    this.ray.setFromCamera(new THREE.Vector2((sx / W) * 2 - 1, 1 - (sy / H) * 2), this.camera);
    return this.ray.ray;
  }
  // 画面の場所 → タップした建物（無ければ null）
  pick(sx, sy, W, H) {
    const ray = this.aim(sx, sy, W, H);
    let best = null;
    const p = new THREE.Vector3();
    for (const b of this.boxes) {
      if (!ray.intersectBox(b.box, p)) continue;
      const d = p.distanceTo(this.camera.position);
      if (!best || d < best.d) best = { d, cell: b.cell };
    }
    return best && best.cell;
  }
  // 画面の場所 → 地面の上の場所（マス。街の左上が 0,0）。空を指していれば null
  ground(sx, sy, W, H) {
    const p = this.aim(sx, sy, W, H).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
    return p ? { x: p.x + this.n / 2, y: p.z + this.n / 2 } : null;
  }
  info() {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles };
  }
  // 描き終わるまで待つ（速さを測るとき用）。1点だけ色を読み出すと、そこまでの描画が終わるのを待つことになる
  finish() {
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, (this.px ||= new Uint8Array(4)));
  }
  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
