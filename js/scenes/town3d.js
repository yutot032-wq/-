import { FULL, W } from '../screen.js';
// 立体の街。設定の「街の表示」が立体のとき、ホームの「街」でこちらが開く。
// 建てる・動かす・撤去・住人や店員の割り当て・受け取り・土地の購入は、平面の街（town.js）と同じ仕組みと画面をそのまま使う。
// ここで変えているのは「街そのものの描き方」と「視点の操作」だけ。
// 視点: 1本指（左ドラッグ）で移動 / 2本指のひねり（右ドラッグ・Shift＋ドラッグの左右）で回転 /
//       2本指を上下（右ドラッグの上下）で傾き / つまむ（ホイール）で拡大縮小。
import { CONFIG } from '../../data/config.js';
import { CITY } from '../../data/city.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { bump, idkName, timeOfDay } from '../state.js';
import { activityAt, canBuild, canPlace, cellAt, production, sizeOf, townSize, unlockText } from '../townLogic.js';
import { drawIdk, drawItem, panel, shinyCanvas, text, floatOf, tentacleCanvas } from '../draw.js';
import { ui } from '../ui.js';
import { nearLabel, nearOf, workersOf } from '../city.js';
import { isRush } from '../transit.js';
import { seasonLookNow } from '../buildingArt.js';
import { drawSeason } from '../seasonArt.js';
import { TownScene, faceOf } from './town.js';
import { TOWN_IDK_SCALE, TOWN_VIEW } from '../../data/townView.js';

const H = CONFIG.screen.h;
const HOME = { yaw: 0, pitch: 0.82 };
// 街の中の場所 → 画面の場所（立体の絵は画面ぜんたいに描いているので、そのぶんずらす）
const proj = (view, x, y, z) => { const p = view.project(x, y, z, FULL.w, H); if (p) p.x += FULL.x; return p; };
const MARK = { ok: '#7dff9a', bad: '#ff5a5a', sel: '#ffd35c' };
const SCAFFOLD = CITY.upgrade.scaffold;
const IDK_TOP = 0.62 * TOWN_IDK_SCALE; // IDKの頭の高さ（マス。js/town3d/view.js の IDK_H と同じ）

// この端末で立体の表示（WebGL）が使えるか。一度だけ調べる
let webgl = null;
function webglOk() {
  if (webgl === null) {
    try {
      const c = document.createElement('canvas');
      webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
    } catch { webgl = false; }
  }
  return webgl;
}

// 入口の前の1マス（水色に光らせて、建物の向きを示す）
const FRONT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function frontMark(x, y, s, rot = 0) {
  const [dx, dy] = FRONT[(rot || 0) % 4];
  const mid = Math.floor((s - 1) / 2);
  return { x: dx ? (dx > 0 ? x + s : x - 1) : x + mid, y: dy ? (dy > 0 ? y + s : y - 1) : y + mid, w: 1, h: 1, c: '#9fe0ff' };
}

export class Town3DScene extends TownScene {
  constructor(game) {
    super(game);
    this.view = null;
    this.help = matchMedia('(pointer: coarse)').matches ? '1本指で移動・2本指で回転と傾きと拡大縮小' : '左ドラッグで移動・右ドラッグで回転・ホイールで拡大縮小';
    this.built = '';
    this.hover = null; // カーソルの下のマス（PC）
    this.tapped = null; // 最後にタップしたマス（置けなかった場所を赤く見せる）
    this.tappedT = 0;
    this.yawTo = null; // 「90度回す」「視点を戻す」で動いている途中の向き
    this.camTo = null;
    this.photo = false; // 写真モード（ボタンや文字を消して、視点だけ動かせる）
    this.flash = 0; // 撮った瞬間の白い光
    this.lastPhoto = null; // 最後に撮った写真の大きさなど（動作確認用）
    this.planWalkers();
    if (!webglOk()) { this.fallback(); return; }
    import('../town3d/view.js').then(({ TownView }) => {
      if (this.left) return;
      this.view = new TownView({ quality: game.state.settings.quality3d });
      this.rebuild();
      this.resetView(true);
      this.startView();
    }).catch((e) => { console.error(e); this.fallback(String(e && e.message || e).slice(0, 80)); });
  }
  // 描いている途中で失敗したら、真っ暗のままにせず、平面の街に切り替えて理由を出す
  draw(ctx) {
    if (this.view && this.view.lost) { this.fallback('表示が途中で止まった'); return; }
    try { super.draw(ctx); } catch (e) { console.error(e); this.fallback(String(e && e.message || e).slice(0, 80)); }
  }
  // 立体の表示が動かない端末では、自動で平面に切り替える
  fallback(why) {
    if (this.left) return;
    this.left = true;
    const st = this.game.state;
    st.settings.townView = '2d';
    st.settings.townViewAuto = true; // 自動で切り替えたしるし（設定の画面で知らせる）
    this.game.save();
    this.game.toast(why ? `立体の街でエラーが出たため、平面に切り替えました（${why}）` : 'この端末では立体の表示が使えないため、平面の街に切り替えました', why ? 12 : 2.4);
    if (this.view) { try { this.view.dispose(); } catch { /* 片づけの失敗は無視 */ } }
    this.view = null;
    this.game.go('town');
  }
  rebuild() {
    const st = this.game.state;
    const skip = this.mode === 'move' ? this.selected : null;
    const look = seasonLookNow();
    this.view.setLook(look);
    const key = `${this.rev}|${st.town.cells.length}|${townSize(st)}|${skip ? skip.uid : 0}|${this.facts.city}|${look}`;
    if (key === this.built) return;
    this.built = key;
    this.view.build(st.town.cells, townSize(st), skip, this.facts.city);
  }
  resetView(now) {
    const n = townSize(this.game.state);
    const to = { x: 0, z: 0, pitch: HOME.pitch, dist: Math.min(n * 1.75 + 4, 60) };
    if (now) Object.assign(this.view.cam, to, { yaw: HOME.yaw });
    else {
      this.camTo = to;
      this.yawTo = Math.round((this.view.cam.yaw - HOME.yaw) / (Math.PI * 2)) * Math.PI * 2 + HOME.yaw;
    }
  }
  // 街を開いたとき: 自分の家（編成の先頭のIDKの家。無ければ最初の家）を、近くから見る。家が無ければ、街ぜんたい
  startView() {
    const home = this.homeCell();
    if (!home) return;
    const n = townSize(this.game.state);
    const c = this.view.cam;
    c.x = home.x + sizeOf(home) / 2 - n / 2;
    c.z = home.y + sizeOf(home) / 2 - n / 2;
    c.dist = Math.min(c.dist, TOWN_VIEW.startDist);
  }
  // 視点を、マス (gx, gy) へ動かす（「さがす」）
  lookAt(gx, gy, now = false) {
    const v = this.view;
    if (!v) return;
    const n = townSize(this.game.state);
    const to = { x: gx - n / 2, z: gy - n / 2, pitch: v.cam.pitch, dist: Math.min(v.cam.dist, TOWN_VIEW.focusDist) };
    if (now) { this.camTo = null; Object.assign(v.cam, to); } else this.camTo = to;
  }
  moveCam() {} // 平面の街の視点（this.cam）は使わない
  showAll() { if (this.view) this.resetView(true); else super.showAll(); } // 街ぜんたいが見える視点（「視点を戻す」と同じ）
  // 画面の場所にいるIDK（重なっていれば、手前にいるもの）
  walkerAt(sx, sy) {
    const v = this.view;
    if (!v) return null;
    const n = townSize(this.game.state);
    let best = null;
    for (const [id, w] of Object.entries(this.walkers)) {
      if (!this.visible(w)) continue;
      const feet = proj(v, w.x - n / 2, 0, w.y - n / 2);
      const head = proj(v, w.x - n / 2, IDK_TOP, w.y - n / 2);
      if (!feet || !head) continue;
      const h = Math.max(24, feet.y - head.y);
      if (Math.abs(sx - feet.x) > h * 0.42 || sy > feet.y + 6 || sy < feet.y - h - 6) continue;
      if (!best || feet.y > best.y) best = { id, y: feet.y };
    }
    return best && best.id;
  }
  update(dt) {
    super.update(dt);
    if (this.flash > 0) this.flash -= dt;
    if (this.tappedT > 0) this.tappedT -= dt;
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
  leave() {
    this.left = true;
    if (this.view) this.view.dispose();
  }

  // ---- 操作 ----
  toGrid(sx, sy) {
    const p = this.view && this.view.ground(sx - FULL.x, sy, FULL.w, H);
    return p ? { x: Math.floor(p.x), y: Math.floor(p.y) } : { x: -99, y: -99 };
  }
  // マスのまんなか → 画面の場所（建物があれば、その壁の高さあたり）
  toScreen(gx, gy) {
    const n = townSize(this.game.state);
    const c = cellAt(this.game.state, Math.floor(gx), Math.floor(gy));
    const solid = c && BUILDING_BY_ID[c.type].kind !== 'ground';
    const s = c ? sizeOf(c) : 1;
    return solid ? proj(this.view, c.x + s / 2 - n / 2, 0.5, c.y + s / 2 - n / 2) : proj(this.view, gx - n / 2, 0, gy - n / 2);
  }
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
  onHover(x, y) {
    this.hover = this.view && y > 60 ? this.toGrid(x, y) : null;
    this.hoverG = null; // 下見は hover（立体の街のマス）を使う
  }
  onTap(x, y) {
    if (!this.view || this.photo) return;
    const st = this.game.state;
    const g = this.toGrid(x, y);
    if (this.mode === 'view') {
      // IDKをタップすると、吹き出し（名前・今していること・機嫌）
      this.talk = null;
      const who = this.walkerAt(x, y);
      if (who) { this.selected = null; this.openTalk(who); this.game.sfx('tap'); return; }
      // 建物は、屋根や壁をタップしてもえらべる。それ以外は地面のマス
      this.selected = this.view.pick(x - FULL.x, y, FULL.w, H) || cellAt(st, g.x, g.y);
      if (this.selected) this.game.sfx('tap');
      return;
    }
    this.tapped = g;
    this.tappedT = 1.2;
    super.onTap(x, y);
  }
  // 置こうとしている場所（左上のマス）と、置けるかどうか
  spot(g) {
    const st = this.game.state;
    const def = BUILDING_BY_ID[this.mode === 'build' ? this.buildType : this.selected && this.selected.type];
    if (!def || !g || g.x < -50) return null;
    const a = this.anchor(def, g);
    const ok = this.mode === 'build'
      ? canPlace(st, def, a.x, a.y) && canBuild(st, def) && !unlockText(st, def) && st.orbs >= def.cost
      : canPlace(st, def, a.x, a.y, this.selected);
    const rot = this.mode === 'build' ? this.buildRot : this.selected.rot;
    return { x: a.x, y: a.y, w: def.size || 1, h: def.size || 1, c: ok ? MARK.ok : MARK.bad, front: def.kind === 'ground' ? null : frontMark(a.x, a.y, def.size || 1, rot) };
  }

  // 写真を撮る: いまの視点の街だけを絵にして、隅に小さく題名を入れ、保存する。
  // スマホで、端末の共有の仕組み（写真に保存・ほかのアプリへ送る）が使えるときは、それを開く。使えなければ、画像を端末に落とす。
  shoot() {
    const v = this.view;
    if (!v) return;
    const game = this.game;
    const w = 1920;
    const h = Math.round((w * H) / FULL.w);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.drawImage(v.render(w, h), 0, 0, w, h);
    const size = Math.round(h * 0.024);
    g.font = `bold ${size}px "Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif`;
    g.textAlign = 'right';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineWidth = size * 0.22;
    g.strokeStyle = 'rgba(20,14,34,0.6)';
    g.fillStyle = 'rgba(255,255,255,0.9)';
    const name = game.state.townName && game.state.townName !== CONFIG.title ? `${game.state.townName}　${CONFIG.title}` : CONFIG.title;
    g.strokeText(name, w - size * 0.8, h - size * 0.8);
    g.fillText(name, w - size * 0.8, h - size * 0.8);
    this.flash = 0.35;
    game.sfx('item');
    bump(game.state, 'photos');
    game.save();
    const d = new Date();
    const file = `mikakunin-daitoshi-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}.png`;
    this.lastPhoto = { w, h, file, canvas: c, how: null };
    const download = (blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      this.lastPhoto.how = 'download';
      game.toast('写真を保存しました');
    };
    c.toBlob(async (blob) => {
      if (!blob) { game.toast('写真を作れませんでした'); return; }
      this.lastPhoto.bytes = blob.size;
      const touch = matchMedia('(pointer: coarse)').matches;
      try {
        const f = new File([blob], file, { type: 'image/png' });
        if (touch && navigator.canShare && navigator.canShare({ files: [f] })) {
          this.lastPhoto.how = 'share';
          await navigator.share({ files: [f], title: CONFIG.title });
          return;
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return; // 共有の窓を閉じただけ
      }
      download(blob);
    }, 'image/png');
  }

  // ---- 街そのものを描く（平面の街の drawWorld の置き換え）----
  drawWorld(ctx) {
    const game = this.game;
    const st = game.state;
    const v = this.view;
    const tod = timeOfDay();
    if (!v) {
      ctx.fillStyle = '#17121f';
      ctx.fillRect(FULL.x, 0, FULL.w, H);
      text(ctx, '立体の街を用意しています…', W / 2, H / 2, { size: 24, align: 'center' });
      return;
    }
    this.rebuild();
    const n = townSize(st);
    const now = new Date();
    // 窓の明かり（平面の街と同じ決まり）: 店は店員が働いているとき、家は起きている住人が中にいるとき。街灯は夕方と夜いつも
    v.cityBright = this.facts.city >= 4;
    v.light(tod, (c) => {
      const def = BUILDING_BY_ID[c.type];
      if (def.kind === 'shop') return workersOf(c).some((w) => activityAt(w, true, now) === 'work') || (!!c.worker && tod === 'night' && this.facts.city >= CITY.life.nightLitFrom); // 都市からは、夜も明かりが消えない
      if (def.kind === 'house') return c.residents.some((r) => { const w = this.walkers[r.id]; return w && w.dest === c && w.inside && !w.moving && w.act !== 'sleep'; });
      return !!def.light;
    });
    // 住民: 建物の中にいる者は出さない（入口で消え、入口から現れる）。向きは、画面の上で右へ進んでいるか左へ進んでいるか
    const list = [];
    const cs = Math.cos(v.cam.yaw), sn = Math.sin(v.cam.yaw);
    for (const [id, w] of Object.entries(this.walkers)) {
      if (w.inside && !w.moving) continue;
      const y = IDK_BY_ID[id];
      const form = st.idk[id].form;
      if (w.moving && w.dx !== undefined) {
        const side = w.dx * cs - w.dy * sn;
        if (Math.abs(side) > 0.15) w.face3 = side > 0 ? 1 : -1;
      }
      if (y.ability.hidden && !w.moving && w.dest && w.dest.type === 'pond') { list.push({ id, path: `assets/idk/${id}_${form}.png`, key: 'kraken#pond', recolor: () => tentacleCanvas(), x: w.dest.x + 0.5 - n / 2, z: w.dest.y + 0.5 - n / 2, face: 1, hop: 0, ghost: false, wide: 1, float: 0 }); continue; } // クラーケンは、池では触手だけ出す
      const hop = w.moving ? Math.abs(Math.sin(this.t * 7 + w.x)) * 0.05 : w.play && w.sayT > 0 ? Math.abs(Math.sin(this.t * 9)) * 0.1 : 0;
      list.push({ id, path: `assets/idk/${y.art || id}_${form}.png`, x: w.x - n / 2, z: w.y - n / 2, face: w.face3 || 1, hop, ghost: !!y.ghost, wide: Number(y.wide) || 1, float: floatOf(id, form), recolor: st.idk[id].shinyOn ? (img) => shinyCanvas(img, id, form) : null,
        // 絵がまだ無いIDKは、仮の絵（色付きの図形＋名前）を板に貼る
        fallback: () => { const c = document.createElement('canvas'); c.width = c.height = 256; drawIdk(c.getContext('2d'), { id, form, name: y.name, color: y.color, x: 128, y: 140, r: 84, shiny: !!st.idk[id].shinyOn }); return c; } });
    }
    v.walkers(list);
    // 電車（路線ごとに1本。路線が無ければ、今までどおりの1本）
    v.trains(this.trainList().map((tr) => ({ x: tr.x - n / 2, z: tr.y - n / 2, angle: Math.atan2(-tr.dy, tr.dx || (tr.dy ? 0 : 1)), color: tr.line ? tr.line.color : null })));
    // 光らせるマス: えらんだ建物（黄）、置こうとしている場所（置ければ緑、置けなければ赤）
    const marks = [];
    const gs = this.photo ? null : this.glowSpot(); // 「さがす」で光らせている場所
    if (gs && gs.cell && Math.floor(this.t * 5) % 2 === 0) marks.push({ x: gs.cell.x, y: gs.cell.y, w: sizeOf(gs.cell), h: sizeOf(gs.cell), c: '#fff2a0' }); // 建物の足元を点滅させる
    if (gs && !gs.cell && Math.floor(this.t * 5) % 2 === 0) marks.push({ x: gs.x - 0.5, y: gs.y - 0.5, w: 1, h: 1, c: '#fff2a0' });
    v.spot(this.photo ? null : (gs && gs.cell) || (this.mode === 'view' ? this.selected : null)); // 夜でも、えらんだ建物は暗くしない
    if (this.photo) { /* 写真には、えらんだ印を写さない */ } else if (this.mode === 'view' && this.selected) marks.push({ x: this.selected.x, y: this.selected.y, w: sizeOf(this.selected), h: sizeOf(this.selected), c: MARK.sel });
    if (this.mode !== 'view' && !this.photo) {
      const m = this.spot(this.tappedT > 0 ? this.tapped : this.hover);
      if (m) marks.push(m);
      if (m && m.front) marks.push(m.front);
    }
    if (!this.photo && this.mode === 'view' && this.selected && BUILDING_BY_ID[this.selected.type].kind !== 'ground') marks.push(frontMark(this.selected.x, this.selected.y, sizeOf(this.selected), this.selected.rot));
    // 「効果を見る」: 効果の付いている建物の足元を色で示す
    if (this.showFx && !this.photo) {
      for (const c of st.town.cells) {
        const fx = nearOf(c);
        if (!fx.list.length) continue;
        const net = fx.list.reduce((a, e) => a + e.sign, 0);
        marks.push({ x: c.x, y: c.y, w: sizeOf(c), h: sizeOf(c), c: net > 0 ? '#6fd08c' : net < 0 ? '#ff6a6a' : '#ffd35c' });
      }
    }
    v.mark(marks);
    const dpr = ctx.canvas.height / H;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(v.render(Math.round(FULL.w * dpr), Math.round(H * dpr)), FULL.x, 0, FULL.w, H); // 街は、切り欠きの外側もふくめて画面いっぱいに描く

    // ---- 写真モード: 街だけを見せる。右下に小さく「撮る」「もどる」だけ置く（写真には写らない）----
    if (this.photo) {
      if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.8, this.flash * 3)})`; ctx.fillRect(FULL.x, 0, FULL.w, H); }
      ui.button(ctx, { x: W - 250, y: H - 76, w: 116, h: 60 }, '撮る', () => this.shoot(), { size: 22, fill: 'rgba(176,80,63,0.82)', id: '撮る' });
      ui.button(ctx, { x: W - 126, y: H - 76, w: 110, h: 60 }, 'もどる', () => { this.photo = false; }, { size: 20, fill: 'rgba(40,32,62,0.7)', id: '写真をやめる' });
      return;
    }
    // ---- 街の上に重ねるもの（吹き出し・Zzz・たまった品物）。どれも常にこちらを向く ----
    for (const w of Object.values(this.walkers)) {
      if (w.inside && !w.moving) continue;
      const zzz = w.act === 'sleep' && !w.moving && !w.statue; // 昼の二宮金次郎像は、立っているだけ
      if (w.sayT <= 0 && !zzz) continue;
      if (w.sayT > 0 && !zzz && this.talk && this.talk.id === w.id) continue; // 吹き出し（名前・今していること）を出している間は、立ち話を重ねない
      const p = proj(v, w.x - n / 2, IDK_TOP + 0.16, w.y - n / 2);
      if (!p || p.y < 70) continue;
      if (zzz) { text(ctx, 'Zzz', p.x + 10, p.y, { size: 15, color: '#cfe0ff', outline: true }); continue; }
      const bw = Math.max(44, w.say.length * 15 + 16);
      const b = { x: p.x - bw / 2, y: p.y - 30, w: bw, h: 26 };
      panel(ctx, b, { fill: '#f4efe6', stroke: '#1d1826', radius: 12 });
      text(ctx, w.say, p.x, b.y + 14, { size: 14, align: 'center', color: '#1d1826' });
    }
    // 設定の「名前をいつも表示」
    if (st.settings.townNames === true) for (const [id, w] of Object.entries(this.walkers)) {
      if (!this.visible(w)) continue;
      const p = proj(v, w.x - n / 2, IDK_TOP + 0.1, w.y - n / 2);
      if (p && p.y > 70 && p.y < H && p.x > 0 && p.x < W) text(ctx, idkName(st, id), p.x, p.y - 6, { size: 14, align: 'center', outline: true });
    }
    const free = this.mode === 'view' && !this.chooser && !this.confirmRemove;
    this.faceStat.face = this.faceStat.empty = 0;
    for (const b of v.boxes) {
      const c = b.cell;
      const made = production(c);
      const kind = BUILDING_BY_ID[c.type].kind;
      const faced = kind === 'house' || kind === 'shop';
      if (!(c.stock > 0) && !made && !faced) continue;
      const p = proj(v, (b.box.min.x + b.box.max.x) / 2, b.box.max.y + 0.35, (b.box.min.z + b.box.max.z) / 2);
      if (!p || p.y < 80 || p.y > H || p.x < 0 || p.x > W) continue;
      // 持ち主（家）・店員（店）の顔の丸。空き家・店員のいない店は「空き」の印。品物の絵があるときは、その上に出す
      if (faced) this.drawFace(ctx, faceOf(c), p.x, p.y - (c.stock > 0 ? 42 : made ? 26 : 0), TOWN_VIEW.face3d);
      if (!(c.stock > 0) && !made) continue;
      if (!(c.stock > 0)) {
        // 品物がたまっていない店にも、いま作っている品物の小さな絵を出す（なんの店かが、すぐわかるように）
        ctx.fillStyle = 'rgba(244,239,230,0.85)';
        ctx.beginPath();
        ctx.arc(p.x, p.y + 6, 13, 0, Math.PI * 2);
        ctx.fill();
        drawItem(ctx, made.id, p.x, p.y + 6, 9.5);
        continue;
      }
      const bob = Math.sin(this.t * 3 + c.uid) * 3;
      const r = 20;
      ctx.fillStyle = 'rgba(244,239,230,0.95)';
      ctx.strokeStyle = '#1d1826';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const prod = production(c);
      if (prod) drawItem(ctx, prod.id, p.x, p.y + bob, 14);
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.arc(p.x + r * 0.8, p.y + bob - r * 0.7, 10, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `${c.stock}`, p.x + r * 0.8, p.y + bob - r * 0.7 + 1, { size: 13, align: 'center', color: '#fff' });
      if (free) ui.hit({ x: p.x - 28, y: p.y - 28, w: 56, h: 56 }, () => this.collect(c), `受け取る:${c.type}`);
    }
    // 季節と行事の飾り
    drawSeason(ctx, this, (wx, wy) => { const p = proj(v, wx - n / 2, 0, wy - n / 2); if (!p || p.y < 64) return null; const q2 = proj(v, wx + 1 - n / 2, 0, wy - n / 2); p.k = q2 ? Math.max(8, Math.hypot(q2.x - p.x, q2.y - p.y)) : 20; return p; }, { tod, now });
    // 交通: 踏切（遮断機が下りると赤く点滅）、朝夕の駅の行列と、電車の窓の顔（見た目だけ）
    for (const c of this.crossings) {
      const p = proj(v, c.x + 0.5 - n / 2, 0.75, c.y + 0.5 - n / 2);
      if (!p || p.y < 70 || p.y > H) continue;
      const down = this.downs.includes(c);
      ctx.fillStyle = '#3a3a44';
      ctx.fillRect(p.x - 2, p.y, 4, 22);
      ctx.fillStyle = down && Math.floor(this.t * 4) % 2 ? '#ff5a5a' : '#7a2b2b';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
      if (down) text(ctx, 'カンカン', p.x, p.y - 14, { size: 12, align: 'center', color: '#ffd35c', outline: true });
    }
    if (isRush(now)) {
      const head = (x, y, r) => { ctx.fillStyle = '#e8e2d2'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
      for (const q of this.stationQueues(now)) for (const s2 of q.spots) { const p = proj(v, s2.x - n / 2, 0.42, s2.y - n / 2); if (p && p.y > 70 && p.y < H) head(p.x, p.y, 6); }
      for (const tr of this.trainList()) for (let i = -3; i <= 3; i++) { const p = proj(v, tr.x - n / 2 + (tr.dx || 0) * i * 0.28, 0.5, tr.y - n / 2 + (tr.dy || 0) * i * 0.28); if (p && p.y > 70 && p.y < H) head(p.x, p.y - 2, 4.5); }
    }
    // 「効果を見る」: 効果の名前を、建物の上に出す
    if (this.showFx) for (const b of v.boxes) {
      const fx = nearOf(b.cell);
      if (!fx.list.length) continue;
      const p = proj(v, (b.box.min.x + b.box.max.x) / 2, b.box.max.y + 0.2, (b.box.min.z + b.box.max.z) / 2);
      if (!p || p.y < 80 || p.y > H || p.x < 0 || p.x > W) continue;
      fx.list.forEach((e, i) => text(ctx, nearLabel(e), p.x, p.y - i * 16, { size: 13, align: 'center', color: e.sign > 0 ? '#d8ffe0' : '#ffd8d0', outline: true }));
    }
    // 建て替えの演出: 足場が組まれて、外れる（建物の箱のまわりに、足場の線を重ねる）
    {
      const nowMs = Date.now();
      for (const b of v.boxes) {
        const age = (nowMs - (b.cell.builtT || 0)) / 1000;
        if (!(age >= 0 && age < SCAFFOLD)) continue;
        const a = Math.min(1, age / 0.3, (SCAFFOLD - age) / 0.5);
        const { min, max } = b.box;
        const P = (x, y, z) => proj(v, x, y, z);
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const line = (p, q) => { if (p && q) { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); } };
        for (let i = 0; i <= 4; i++) { // 柱
          const t = i / 4;
          line(P(min.x + (max.x - min.x) * t, 0, max.z), P(min.x + (max.x - min.x) * t, max.y, max.z));
          line(P(max.x, 0, min.z + (max.z - min.z) * t), P(max.x, max.y, min.z + (max.z - min.z) * t));
          line(P(min.x, 0, min.z + (max.z - min.z) * t), P(min.x, max.y, min.z + (max.z - min.z) * t));
        }
        for (let y = 0.4; y <= max.y + 0.01; y += 0.4) { // 横木
          line(P(min.x, y, max.z), P(max.x, y, max.z));
          line(P(max.x, y, min.z), P(max.x, y, max.z));
          line(P(min.x, y, min.z), P(min.x, y, max.z));
        }
        ctx.stroke();
        ctx.restore();
      }
    }
    // 住民のおねがいの印（外にいれば頭の上、中にいれば家の屋根の上）
    if (!this.photo) for (const m of this.requestMarks()) {
      const box = m.cell && v.boxes.find((b) => b.cell === m.cell);
      const p = box ? proj(v, (box.box.min.x + box.box.max.x) / 2, box.box.max.y + 0.35, (box.box.min.z + box.box.max.z) / 2) : proj(v, m.x - n / 2, IDK_TOP + 0.6, m.y - n / 2);
      if (p && p.y > 80 && p.y < H && p.x > 0 && p.x < W) this.drawRequestMark(ctx, m, p.x + (box ? 40 : 0), p.y - (box ? 14 : 0)); // 家の上の印は、顔の丸の右どなりに出す
    }
    // 「さがす」でえらんだものの上の矢印と、タップしたIDKの吹き出し（建物の中にいるときは、その建物の上に出す）
    const above = (s) => {
      const box = s.cell && v.boxes.find((b) => b.cell === s.cell);
      const p = box ? proj(v, (box.box.min.x + box.box.max.x) / 2, box.box.max.y + 0.35, (box.box.min.z + box.box.max.z) / 2) : proj(v, s.x - n / 2, s.cell ? 0.6 : IDK_TOP + 0.12, s.y - n / 2);
      if (p && box) p.y -= (s.cell.stock > 0 ? 42 : production(s.cell) ? 26 : 0) + TOWN_VIEW.face3d + 4; // 顔の丸（と品物の絵）の上
      return p;
    };
    if (gs) { const p = above(gs); if (p) this.drawArrow(ctx, p.x, Math.max(120, p.y)); }
    if (this.talk) {
      const s = this.spotOf(this.talk.id);
      const p = s && above(s);
      if (p) this.drawTalk(ctx, p.x, p.y);
    }
    // 視点のボタン（左上）
    if (free || this.mode !== 'view') {
      ui.button(ctx, { x: 12, y: 72, w: 150, h: 50 }, '90度回す', () => { this.yawTo = (Math.round(v.cam.yaw / (Math.PI / 2)) + 1) * (Math.PI / 2); }, { size: 18 });
      ui.button(ctx, { x: 12, y: 128, w: 150, h: 50 }, '視点を戻す', () => this.resetView(false), { size: 18 });
      if (free) ui.button(ctx, { x: 12, y: 184, w: 150, h: 50 }, '写真', () => { this.photo = true; this.selected = null; game.sfx('tap'); }, { size: 18, fill: '#5a4a80' });
    }
    if (this.mode !== 'view') text(ctx, this.mode === 'build' ? '置きたい場所をタップ（緑のマスに置けます。赤は置けません）' : '移動先をタップ（緑のマスに置けます）', W / 2, 86, { size: 20, align: 'center', outline: true, maxW: W - 520 });
  }
}
