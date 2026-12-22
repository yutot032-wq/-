// 立体の街（試作）。設定の「街の表示：立体」でこちらが開く。
// 住民の動き・時間割・窓の明かりの決まりは、平面の街（town.js）をそのまま使う。変えているのは表示だけ。
// 試作では、模型のある建物（家・八百屋・銭湯・木・街灯・ベンチ）だけを並べた 12×12 マスの街を見せる。
// 「自分の街」に切り替えると、いまの街を立体で見られる（模型の無い建物は仮の箱）。
// 視点: 1本指（左ドラッグ）で移動 / 2本指のひねり（右ドラッグ・Shift＋ドラッグの左右）で回転 /
//       2本指を上下（右ドラッグの上下）で傾き / つまむ（ホイール）で拡大縮小。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { TIME_NAMES, idkName, newCell, ownedIds, timeOfDay } from '../state.js';
import { activityAt, canPlace, townSize } from '../townLogic.js';
import { panel, text } from '../draw.js';
import { ui, drawHeader } from '../ui.js';
import { TownScene } from './town.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const HOME = { yaw: 0, pitch: 0.82 };

// 試作の街: 12×12 マスに、模型のある物を2〜3個ずつ並べる。いまの仲間を家と店に割り振る。
function demoState(st) {
  const demo = { ...st, invasion: { ...st.invasion, cleared: {} }, town: { ...st.town, cells: [], bought: 0, nextUid: 1 } };
  const put = (type, x, y) => {
    if (!canPlace(demo, BUILDING_BY_ID[type], x, y)) return null;
    const c = newCell(demo, type, x, y);
    demo.town.cells.push(c);
    return c;
  };
  for (let i = 0; i < 12; i++) { put('road', i, 5); put('road', 5, i); put('road', i, 11); }
  for (const [x, y] of [[8, 0], [9, 0], [10, 0], [8, 1], [9, 1], [10, 1], [9, 2]]) put('pond', x, y);
  const houses = [put('house', 0, 3), put('house', 3, 3), put('house', 3, 9)];
  const shops = [put('greengrocer', 6, 3), put('greengrocer', 9, 3), put('bathhouse', 0, 8), put('bathhouse', 7, 8)];
  for (const [x, y] of [[0, 0], [2, 1], [4, 0], [0, 6], [10, 6], [6, 0], [11, 9]]) put('tree', x, y);
  for (const [x, y] of [[4, 6], [6, 6], [11, 6], [4, 4]]) put('lamp', x, y);
  for (const [x, y] of [[7, 6], [2, 6], [8, 2]]) put('bench', x, y);
  const ids = ownedIds(st);
  const now = Date.now();
  ids.forEach((id, i) => {
    const h = houses[i % houses.length];
    if (h && h.residents.length < CONFIG.town.houseMax) h.residents.push({ id, movedIn: now, gifts: [] });
  });
  shops.forEach((c, i) => { if (c && ids[i]) c.worker = ids[i]; });
  return demo;
}

export class Town3DScene extends TownScene {
  constructor(game, args = {}) {
    const real = !!(args.real ?? game.state.settings.town3dReal);
    // 試作の街は写しの上で動かす（本当の街のデータには触らない。保存もしない）
    const g = real ? game : { state: demoState(game.state), go: (n, a) => game.go(n, a), toast: (m) => game.toast(m), save() {}, sfx: (n) => game.sfx(n) };
    super(g);
    this.real = real;
    this.app = game;
    this.view = null;
    this.error = null;
    this.picked = null; // タップした建物
    this.pickedT = 0;
    this.yawTo = null; // 「90度回す」「視点を戻す」で動いている途中の向き
    this.planWalkers();
    import('../town3d/view.js').then(({ TownView }) => {
      const view = new TownView();
      view.build(this.game.state.town.cells, townSize(this.game.state));
      this.view = view;
      this.resetView(true);
    }).catch((e) => { this.error = String(e && e.message || e); });
  }
  resetView(now) {
    const n = townSize(this.game.state);
    const to = { x: 0, z: 0, pitch: HOME.pitch, dist: n * 1.75 + 4 };
    if (now) Object.assign(this.view.cam, to, { yaw: HOME.yaw });
    else this.camTo = to, this.yawTo = Math.round((this.view.cam.yaw - HOME.yaw) / (Math.PI * 2)) * Math.PI * 2 + HOME.yaw;
  }
  update(dt) {
    super.update(dt);
    if (this.pickedT > 0) this.pickedT -= dt;
    const v = this.view;
    if (!v) return;
    const k = Math.min(1, dt * 7);
    if (this.yawTo !== null) {
      v.cam.yaw += (this.yawTo - v.cam.yaw) * k;
      if (Math.abs(this.yawTo - v.cam.yaw) < 0.002) { v.cam.yaw = this.yawTo; this.yawTo = null; }
    }
    if (this.camTo) {
      let far = 0;
      for (const key of ['x', 'z', 'pitch', 'dist']) { v.cam[key] += (this.camTo[key] - v.cam[key]) * k; far += Math.abs(this.camTo[key] - v.cam[key]); }
      if (far < 0.01) this.camTo = null;
    }
  }

  // ---- 操作 ----
  onDrag(dx, dy, e = {}) {
    const v = this.view;
    if (!v) return;
    this.camTo = null;
    if (e.rotate) { this.yawTo = null; v.cam.yaw -= dx * 0.007; v.cam.pitch += dy * 0.005; } else v.pan(dx, dy);
  }
  onZoom(f) {
    if (this.view) { this.camTo = null; this.view.cam.dist /= f; }
  }
  onTwist(a) {
    if (this.view) { this.yawTo = null; this.view.cam.yaw += a; }
  }
  onTilt(dy) {
    if (this.view) { this.camTo = null; this.view.cam.pitch += dy * 0.005; }
  }
  onTap(x, y) {
    if (!this.view || y < 60) return;
    this.picked = this.view.pick(x, y, W, H);
    this.pickedT = this.picked ? 4 : 0;
  }
  setFlat() {
    const st = this.app.state;
    st.settings.townView = '2d';
    this.app.save();
    this.app.go('town');
  }
  switchTown() {
    const st = this.app.state;
    st.settings.town3dReal = !this.real;
    this.app.save();
    this.app.go('town');
  }
  leave() {
    if (this.view) this.view.dispose();
  }

  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const v = this.view;
    const tod = timeOfDay();
    if (!v) {
      ctx.fillStyle = '#17121f';
      ctx.fillRect(0, 0, W, H);
      text(ctx, this.error ? '立体の表示を始められませんでした。平面の街にもどします。' : '立体の街を用意しています…', W / 2, H / 2, { size: 24, align: 'center' });
      if (this.error) ui.button(ctx, { x: W / 2 - 140, y: H / 2 + 40, w: 280, h: 60 }, '平面の街へ', () => this.setFlat());
      drawHeader(ctx, this.app, '街（立体）');
      return;
    }
    const n = townSize(st);
    const now = new Date();
    // 窓の明かり（平面の街と同じ決まり）: 店は店員が働いているとき、家は起きている住人が中にいるとき
    v.light(tod, (c) => {
      const def = BUILDING_BY_ID[c.type];
      if (def.kind === 'shop') return !!c.worker && activityAt(c.worker, true, now) === 'work';
      if (def.kind === 'house') return c.residents.some((r) => { const w = this.walkers[r.id]; return w && w.dest === c && w.inside && !w.moving && w.act !== 'sleep'; });
      return !!def.light;
    });
    // 住民: 建物の中にいる者は出さない。向きは、画面の上で右へ進んでいるか左へ進んでいるか
    const list = [];
    const cs = Math.cos(v.cam.yaw), sn = Math.sin(v.cam.yaw);
    for (const [id, w] of Object.entries(this.walkers)) {
      if (w.inside && !w.moving) continue;
      const y = IDK_BY_ID[id];
      const form = st.idk[id].form;
      if (w.moving) {
        const side = (w.tx - w.x) * cs - (w.ty - w.y) * sn;
        if (Math.abs(side) > 0.02) w.face3 = side > 0 ? 1 : -1;
      }
      const hop = w.moving ? Math.abs(Math.sin(this.t * 7 + w.x)) * 0.05 : w.play && w.sayT > 0 ? Math.abs(Math.sin(this.t * 9)) * 0.1 : 0;
      list.push({ id, path: `assets/idk/${y.art || id}_${form}.png`, x: w.x - n / 2, z: w.y - n / 2, face: w.face3 || 1, hop });
    }
    v.walkers(list);
    const dpr = ctx.canvas.width / W;
    ctx.drawImage(v.render(Math.round(W * dpr), Math.round(H * dpr)), 0, 0, W, H);

    // ---- ここから上に重ねる文字とボタン ----
    for (const w of Object.values(this.walkers)) {
      if (w.inside && !w.moving) continue;
      const zzz = w.act === 'sleep' && !w.moving;
      if (w.sayT <= 0 && !zzz) continue;
      const p = v.project(w.x - n / 2, 0.78, w.y - n / 2, W, H);
      if (!p || p.y < 70) continue;
      if (zzz) { text(ctx, 'Zzz', p.x + 10, p.y, { size: 15, color: '#cfe0ff', outline: true }); continue; }
      const bw = Math.max(44, w.say.length * 15 + 16);
      const b = { x: p.x - bw / 2, y: p.y - 30, w: bw, h: 26 };
      panel(ctx, b, { fill: '#f4efe6', stroke: '#1d1826', radius: 12 });
      text(ctx, w.say, p.x, b.y + 14, { size: 14, align: 'center', color: '#1d1826' });
    }
    if (this.picked && this.pickedT > 0) {
      const c = this.picked;
      const def = BUILDING_BY_ID[c.type];
      const s = def.size || 1;
      const p = v.project(c.x + s / 2 - n / 2, 0.2, c.y + s / 2 - n / 2, W, H);
      if (p) {
        const who = def.kind === 'house' ? c.residents.map((r) => idkName(st, r.id)).join('・') || '空き家' : def.kind === 'shop' ? (c.worker ? `店員: ${idkName(st, c.worker)}` : '閉店中') : '';
        const label = who ? `${def.name}（${who}）` : def.name;
        const bw = Math.min(520, label.length * 21 + 40);
        const b = { x: Math.max(8, Math.min(W - bw - 8, p.x - bw / 2)), y: Math.max(70, p.y - 120), w: bw, h: 44 };
        panel(ctx, b, { fill: 'rgba(20,14,34,0.92)', stroke: '#ffd35c', radius: 22 });
        text(ctx, label, b.x + bw / 2, b.y + 23, { size: 20, align: 'center', maxW: bw - 24 });
      }
    }
    drawHeader(ctx, this.app, this.real ? '街（立体）' : '街（立体の試作）');
    const d = new Date();
    text(ctx, `${TIME_NAMES[tod]} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, W - 240, 31, { size: 20, align: 'right', color: '#ffd35c' });
    const bx = W - 196;
    ui.button(ctx, { x: bx, y: 72, w: 184, h: 56 }, '90度回す', () => { this.yawTo = (Math.round(v.cam.yaw / (Math.PI / 2)) + 1) * (Math.PI / 2); }, { size: 20 });
    ui.button(ctx, { x: bx, y: 136, w: 184, h: 56 }, '視点を戻す', () => this.resetView(false), { size: 20 });
    ui.button(ctx, { x: bx, y: 200, w: 184, h: 56 }, this.real ? '試作の街を見る' : '自分の街を見る', () => this.switchTown(), { size: 18, fill: '#5a4a80', id: '街の切り替え' });
    ui.button(ctx, { x: bx, y: 264, w: 184, h: 56 }, '平面にもどす', () => this.setFlat(), { size: 20, fill: '#3d3552' });
    const touch = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    text(ctx, touch ? '1本指: 移動　2本指: ひねると回転・上下で傾き・つまむと拡大縮小　建物をタップ: 名前' : '左ドラッグ: 移動　右ドラッグ（Shift＋ドラッグ）: 回転と傾き　ホイール: 拡大縮小　建物をクリック: 名前', W / 2, H - 22, { size: 16, align: 'center', bold: false, outline: true, maxW: W - 40 });
  }
}
