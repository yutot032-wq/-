// 立体の街を描く（Three.js）。別のキャンバスに描いて、ゲームの画面へ貼る。
// 軽くするための決まり: 動かない物（建物・木・地面）は全部まとめて数回で描く。本物の影の計算はせず、足元に丸い影を敷く。
import * as THREE from '../../vendor/three.module.min.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { MODELS, GROUND, LAND, LIGHTS, WINDOW, fallbackModel } from '../../data/models3d.js';
import { compileModel, place } from './geo.js';

const IDK_H = 0.62; // IDKの背の高さ（マス）。建物の扉（0.6）とほぼ同じ
const FOV = 32;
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

const modelCache = {};
function modelOf(type) {
  if (!modelCache[type]) modelCache[type] = compileModel(MODELS[type] || fallbackModel(BUILDING_BY_ID[type]));
  return modelCache[type];
}

export class TownView {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.8, 420);
    this.amb = new THREE.AmbientLight(0xffffff, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.scene.add(this.amb, this.sun);
    this.steps = toonSteps();
    this.thick = { value: 0.03 };
    this.town = new THREE.Group(); // 街を作り直すたびに入れ替える
    this.scene.add(this.town);
    this.cam = { x: 0, z: 0, yaw: 0, pitch: 0.9, dist: 20 };
    this.sprites = new Map(); // IDKの id → 板
    this.spriteMats = new Map(); // 画像の場所 → 材質と絵の範囲
    this.spriteGeo = new THREE.PlaneGeometry(1, 1);
    this.spriteGroup = new THREE.Group();
    this.scene.add(this.spriteGroup);
    // IDKの足元の丸い影（まとめて1回で描く）
    const blob = new THREE.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2);
    this.blobs = new THREE.InstancedMesh(blob, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }), 128);
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 2;
    this.scene.add(this.blobs);
    this.ray = new THREE.Raycaster();
    this.boxes = []; // 建物ごとの、タップの当たり判定の箱
    this.tod = null;
    this.spriteTint = new THREE.Color(0xffffff);
    this.tmp = new THREE.Object3D();
  }

  // ---- 街を作る（置いてある物が変わったときだけ）----
  build(cells, n) {
    for (const o of [...this.town.children]) {
      this.town.remove(o);
      o.geometry.dispose();
    }
    this.n = n;
    const all = {};
    this.boxes = [];
    this.winRanges = []; // 建物ごとの窓の範囲（明かりの色を後で変える）
    const half = n / 2;
    // 地面: 土地（草地）と、そのまわり
    place(all, compileModel([
      { s: 'flat', p: [0, -0.02, 0], d: [n + 60, n + 60], c: LAND.outside },
      { s: 'flat', p: [0, -0.01, 0], d: [n + 0.3, n + 0.3], c: LAND.edge },
      { s: 'flat', p: [0, 0, 0], d: [n, n], c: LAND.grass },
    ]), 0, 0);
    const groundModels = {};
    for (const c of cells) {
      const def = BUILDING_BY_ID[c.type];
      const s = def.size || 1;
      const x = c.x + s / 2 - half;
      const z = c.y + s / 2 - half;
      if (def.kind === 'ground') {
        const g = GROUND[c.type] || { c: def.color, y: 0.006 };
        groundModels[c.type] ||= compileModel([
          { s: 'flat', p: [0, g.y, 0], d: [1.002, 1.002], c: g.c },
          ...(g.rim ? [{ s: 'flat', p: [0, g.y - 0.003, 0], d: [1.14, 1.14], c: g.rim }] : []),
        ]);
        place(all, groundModels[c.type], x, z);
        continue;
      }
      if (c.type === 'grass') { // 草むら: 低い茂み
        place(all, (modelCache.grass ||= compileModel([0, 1, 2].map((i) => ({ s: 'ball', p: [(i - 1) * 0.26, 0, (i % 2) * 0.16 - 0.08], d: [0.2], sy: 0.75, c: i === 1 ? '#6f9a62' : '#62895a' })))), x, z);
        continue;
      }
      const m = modelOf(c.type);
      // 足元の影（建物の形に合わせた四角。少し右手前へずらす）
      if (s > 1) place(all, (modelCache[`shadow${s}`] ||= compileModel([{ s: 'flat', p: [0.1, 0.004, 0.12], d: [s * 0.86, s * 0.8], bucket: 'shadow' }])), x, z);
      const r = place(all, m, x, z);
      if (r.win) this.winRanges.push({ cell: c, kind: def.kind, start: r.win[0], count: r.win[1] });
      this.boxes.push({ cell: c, box: new THREE.Box3(new THREE.Vector3(x - s * 0.45, 0, z - s * 0.45), new THREE.Vector3(x + s * 0.45, m.top, z + s * 0.45)) });
    }
    const attr = (arr, size = 3) => new THREE.Float32BufferAttribute(arr, size);
    const colors = (b) => {
      const out = new Float32Array(b.col.length);
      const c = new THREE.Color();
      for (let i = 0; i < out.length; i += 3) {
        c.setRGB(b.col[i], b.col[i + 1], b.col[i + 2], THREE.SRGBColorSpace);
        out[i] = c.r; out[i + 1] = c.g; out[i + 2] = c.b;
      }
      return new THREE.BufferAttribute(out, 3);
    };
    const geo = (b, { col = true, nor = true } = {}) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', attr(b.pos));
      if (nor) g.setAttribute('normal', attr(b.nor));
      if (col) g.setAttribute('color', colors(b));
      return g;
    };
    const add = (mesh, order = 0) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.town.add(mesh);
      return mesh;
    };
    if (all.flat) add(new THREE.Mesh(geo(all.flat), new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.steps })));
    if (all.shadow) add(new THREE.Mesh(geo(all.shadow, { col: false, nor: false }), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false })), 1);
    if (all.solid) {
      const g = geo(all.solid);
      g.setAttribute('outlineDir', attr(all.solid.line));
      add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: this.steps })));
      // 輪郭線: 同じ形を外へ少しふくらませ、裏側だけを黒で描く
      const line = new THREE.MeshBasicMaterial({ color: 0x14101a, side: THREE.BackSide });
      line.onBeforeCompile = (sh) => {
        sh.uniforms.uThick = this.thick;
        sh.vertexShader = `attribute vec3 outlineDir;\nuniform float uThick;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += outlineDir * uThick;');
      };
      add(new THREE.Mesh(g, line));
    }
    this.win = null;
    if (all.win) {
      const g = geo(all.win, { nor: false });
      this.win = { geo: g, glow: all.win.glow, state: new Map() };
      add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true })));
      // 街灯の光（夜だけ。光の玉と、地面の明かり）
      const lamps = cells.filter((c) => BUILDING_BY_ID[c.type].light).map((c) => [c.x + 0.5 - half, c.y + 0.5 - half]);
      const pg = new THREE.BufferGeometry();
      pg.setAttribute('position', attr(lamps.flatMap(([x, z]) => [x, 1.03, z])));
      this.halo = add(new THREE.Points(pg, new THREE.PointsMaterial({ map: (this.glowTex ||= glowTexture()), size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })), 4);
      const pools = {};
      const disc = compileModel([{ s: 'disc', p: [0, 0.02, 0], d: [1.1], bucket: 'pool', seg: 16 }]);
      for (const [x, z] of lamps) place(pools, disc, x, z);
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', attr(pools.pool ? pools.pool.pos : []));
      this.pools = add(new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })), 3);
    }
    for (const [name, b] of Object.entries(all)) {
      if (!name.startsWith('tex:')) continue;
      const g = geo(b, { col: false });
      g.setAttribute('uv', attr(b.uv, 2));
      const tex = name === 'tex:@barber' ? this.barberTexture() : new THREE.TextureLoader().load(name.slice(4));
      tex.colorSpace = THREE.SRGBColorSpace;
      add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ map: tex, gradientMap: this.steps, transparent: true, alphaTest: 0.5 })));
    }
    this.tod = null;
  }

  // 床屋のポールのしま模様（赤・白・青のななめの帯。描くたびに少しずつ上へ流して、回って見せる）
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

  // ---- 時間帯の光と、窓の明かり ----
  // lit(cell) は、その建物に明かりがついているか
  light(tod, lit) {
    const L = LIGHTS[tod];
    if (tod !== this.tod) {
      this.tod = tod;
      this.amb.color.set(L.amb[0]);
      this.amb.intensity = L.amb[1] * Math.PI;
      this.sun.color.set(L.sun[0]);
      this.sun.intensity = L.sun[1] * Math.PI;
      this.sun.position.set(...L.dir);
      this.renderer.setClearColor(lin(L.sky));
      this.spriteTint.set(L.sprite);
      for (const m of this.spriteMats.values()) m.mat.color.copy(this.spriteTint);
      if (this.win) this.win.state.clear();
      if (this.halo) this.halo.visible = this.pools.visible = tod === 'night' || tod === 'evening';
      if (this.pools) this.pools.material.opacity = tod === 'night' ? 0.16 : 0.07;
    }
    if (!this.win) return;
    const night = tod === 'night';
    const dusk = tod === 'evening';
    const col = this.win.geo.getAttribute('color');
    const c = new THREE.Color();
    let changed = false;
    for (const r of this.winRanges) {
      const on = lit(r.cell);
      // 窓: 昼は水色。夕方・夜は明かりがあれば黄色、夜に明かりが無ければ暗い。街灯: 夕方と夜に光る。
      const w = night ? (on ? 'lit' : 'dark') : dusk && on ? 'lit' : 'day';
      const l = night || dusk ? 'lit' : 'lampOff';
      const key = w + l;
      if (this.win.state.get(r.cell) === key) continue;
      this.win.state.set(r.cell, key);
      changed = true;
      for (let i = r.start; i < r.start + r.count; i++) {
        c.set(WINDOW[this.win.glow[i] ? l : w]);
        col.setXYZ(i, c.r, c.g, c.b);
      }
    }
    if (changed) col.needsUpdate = true;
  }

  // ---- IDK（常にカメラの方を向く板。上下には傾けない）----
  spriteMat(path) {
    let m = this.spriteMats.get(path);
    if (m) return m;
    // 絵の中でキャラが描かれている範囲（足元を地面に付けるため）。読み込めたら調べる
    m = { mat: null, box: { x0: 0, x1: 1, top: 1, bottom: 0 } };
    const tex = new THREE.TextureLoader().load(path, (t) => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 64;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(t.image, 0, 0, 64, 64);
      const d = g.getImageData(0, 0, 64, 64).data;
      let x0 = 64, x1 = 0, y0 = 64, y1 = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      if (x1 > x0) m.box = { x0: x0 / 64, x1: x1 / 64, top: 1 - y0 / 64, bottom: 1 - y1 / 64 };
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    m.mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, color: this.spriteTint.clone() });
    this.spriteMats.set(path, m);
    return m;
  }
  // list: [{ id, path, x, z, face, hop }]（x, z は街のまんなかを原点にした位置）
  walkers(list) {
    const seen = new Set();
    let i = 0;
    for (const w of list) {
      seen.add(w.id);
      let s = this.sprites.get(w.id);
      const m = this.spriteMat(w.path);
      if (!s) {
        s = new THREE.Mesh(this.spriteGeo, m.mat);
        this.sprites.set(w.id, s);
        this.spriteGroup.add(s);
      }
      s.material = m.mat;
      // 絵の中のキャラの高さを IDK_H にそろえ、足元（絵の下端）を地面に置く
      const k = (IDK_H * (w.scale || 1)) / Math.max(0.2, m.box.top - m.box.bottom);
      s.scale.set(k * w.face, k, 1);
      s.position.set(w.x, k * (0.5 - m.box.bottom) + (w.hop || 0), w.z);
      s.rotation.y = this.cam.yaw;
      if (i < 128) {
        this.tmp.position.set(w.x, 0.015, w.z);
        this.tmp.scale.setScalar(w.scale || 1);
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
    c.dist = Math.max(4, Math.min(160, c.dist));
    const lim = this.n / 2 + 4;
    c.x = Math.max(-lim, Math.min(lim, c.x));
    c.z = Math.max(-lim, Math.min(lim, c.z));
    const h = Math.cos(c.pitch) * c.dist;
    this.camera.position.set(c.x + Math.sin(c.yaw) * h, Math.sin(c.pitch) * c.dist, c.z + Math.cos(c.yaw) * h);
    this.camera.lookAt(c.x, 0.4, c.z);
    this.thick.value = Math.max(0.016, Math.min(0.09, c.dist * 0.0017)); // 遠くから見ても輪郭線が消えない太さ
    if (this.halo) this.halo.material.size = 1.5;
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
  // 街の中の場所 → 画面（1280×720）の場所。カメラの後ろなら null
  project(x, y, z, W, H) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    if (v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
  }
  // 画面の場所 → タップした建物（無ければ null）
  pick(sx, sy, W, H) {
    this.ray.setFromCamera(new THREE.Vector2((sx / W) * 2 - 1, 1 - (sy / H) * 2), this.camera);
    let best = null;
    const p = new THREE.Vector3();
    for (const b of this.boxes) {
      if (!this.ray.ray.intersectBox(b.box, p)) continue;
      const d = p.distanceTo(this.camera.position);
      if (!best || d < best.d) best = { d, cell: b.cell };
    }
    return best && best.cell;
  }
  info() {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles };
  }
  // 描き終わるまで待つ（速さを測るとき用）
  finish() {
    // 1点だけ色を読み出すと、そこまでの描画が終わるのを待つことになる
    const gl = this.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, (this.px ||= new Uint8Array(4)));
  }
  dispose() {
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }
}
