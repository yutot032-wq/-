// 街（斜め見下ろしのマス目）。建物の設置・移動・撤去、住民への割り当て、生産の回収、土地の拡張。
import { CONFIG } from '../../data/config.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { TIME_NAMES, isAwake, ownedIds, timeOfDay, idkName } from '../state.js';
import { canOwn, cellAt, collectAll, collectCell, homeOf, production, productionRate, tickTown, townSize, wishOk } from '../townLogic.js';
import { TINT, drawItem, drawOrb, drawSky, drawIdk, getImage, panel, text } from '../draw.js';
import { ui, drawConfirm, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const T = CONFIG.town;
const PALETTE_PER_PAGE = 7;
const BUILDABLE = BUILDINGS.filter((b) => !b.fixed);

// 色を暗く（f<1）・明るく（f>1）する
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
function diamond(ctx, cx, top, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + hw, top + hh);
  ctx.lineTo(cx, top + hh * 2);
  ctx.lineTo(cx - hw, top + hh);
  ctx.closePath();
}

// 建物などを1つ描く。(cx, top) はマスのひし形の上の角。lit=true で窓に明かり。
export function drawBuilding(ctx, def, cx, top, z, { lit = false, alpha = 1 } = {}) {
  const hw = (T.tileW / 2) * z;
  const hh = (T.tileH / 2) * z;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const img = getImage(`assets/building/${def.id}.png`);
  if (img) {
    const w = hw * 2;
    const h = w * (img.height / img.width);
    ctx.drawImage(img, cx - hw, top + hh * 2 - h, w, h);
    ctx.restore();
    return;
  }
  if (def.kind === 'ground') {
    diamond(ctx, cx, top, hw, hh);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.strokeStyle = shade(def.color, 0.75);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (def.id === 'pond') {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, top + hh, hw * 0.45, hh * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (def.id === 'grass') {
      ctx.strokeStyle = shade(def.color, 0.65);
      ctx.lineWidth = 2 * z;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * hw * 0.22, top + hh * 1.15);
        ctx.lineTo(cx + i * hw * 0.22 + 3 * z, top + hh * 0.7);
        ctx.stroke();
      }
    } else if (def.id === 'road') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, top + hh, hw * 0.12, hh * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const h = def.height * z;
  if (def.id === 'tree') {
    ctx.fillStyle = '#6a4a30';
    ctx.fillRect(cx - 4 * z, top + hh - h * 0.3, 8 * z, h * 0.3 + hh * 0.2);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.arc(cx, top + hh - h * 0.65, hw * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(def.color, 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }
  // 箱型の仮の絵
  const iw = hw * 0.78;
  const ih = hh * 0.78;
  const cy = top + hh; // マスの中心
  // 左の壁
  ctx.fillStyle = shade(def.color, 0.72);
  ctx.beginPath();
  ctx.moveTo(cx - iw, cy);
  ctx.lineTo(cx, cy + ih);
  ctx.lineTo(cx, cy + ih - h);
  ctx.lineTo(cx - iw, cy - h);
  ctx.closePath();
  ctx.fill();
  // 右の壁
  ctx.fillStyle = shade(def.color, 0.55);
  ctx.beginPath();
  ctx.moveTo(cx + iw, cy);
  ctx.lineTo(cx, cy + ih);
  ctx.lineTo(cx, cy + ih - h);
  ctx.lineTo(cx + iw, cy - h);
  ctx.closePath();
  ctx.fill();
  // 屋根
  ctx.fillStyle = def.color;
  diamond(ctx, cx, cy - ih - h, iw, ih);
  ctx.fill();
  ctx.strokeStyle = shade(def.color, 0.45);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (def.kind === 'house' || def.kind === 'shop' || def.id === 'school') {
    // 窓（夜は明かりがつく）
    ctx.fillStyle = lit ? '#ffd35c' : 'rgba(20,16,30,0.55)';
    const ww = iw * 0.28;
    const wh = Math.min(h * 0.32, 14 * z);
    ctx.fillRect(cx - iw * 0.7, cy - h * 0.62 + ih * 0.3, ww, wh);
    ctx.fillRect(cx + iw * 0.42, cy - h * 0.62 + ih * 0.3, ww, wh);
  }
  text(ctx, def.name, cx, cy - ih - h + ih, { size: Math.max(9, Math.round(12 * z)), align: 'center', color: '#1d1826', maxW: iw * 1.7 });
  ctx.restore();
}

export class TownScene {
  constructor(game) {
    this.game = game;
    this.draggable = true;
    this.t = 0;
    this.tick = 0;
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.mode = 'view'; // view / build / move
    this.selected = null; // えらんでいる建物（cell）
    this.buildType = null;
    this.page = 0;
    this.chooser = null; // 'owner' | 'product'
    this.confirmRemove = false;
    this.walkers = {}; // 歩いている住民 id → { x, y, tx, ty, wait }
    tickTown(game.state);
    const n = townSize(game.state);
    this.cam.zoom = n <= 8 ? 1 : Math.max(0.6, 8 / n + 0.1);
  }

  update(dt) {
    this.t += dt;
    this.tick += dt;
    if (this.tick >= 1) {
      this.tick = 0;
      tickTown(this.game.state);
    }
    this.updateWalkers(dt);
  }

  // 起きている住民は街を歩く（建物のないマスと、道・草むらなどの上を、家の近くでうろうろする）
  walkable(x, y) {
    const st = this.game.state;
    const n = townSize(st);
    if (x < 0 || y < 0 || x >= n || y >= n) return false;
    const c = cellAt(st, x, y);
    return !c || (BUILDING_BY_ID[c.type].kind === 'ground' && c.type !== 'pond');
  }
  updateWalkers(dt) {
    const st = this.game.state;
    const tod = timeOfDay();
    const seen = {};
    for (const c of st.town.cells) {
      if (!c.owner || !isAwake(IDK_BY_ID[c.owner], tod)) continue;
      seen[c.owner] = true;
      let w = this.walkers[c.owner];
      if (!w) w = this.walkers[c.owner] = { x: c.x, y: c.y + 1, tx: c.x, ty: c.y + 1, wait: Math.random() * 2, face: 1 };
      if (w.wait > 0) { w.wait -= dt; continue; }
      const dx = w.tx - w.x;
      const dy = w.ty - w.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.05) {
        // 次の行き先: となりのマスのうち、歩けて、家から離れすぎない所
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ax, ay]) => [Math.round(w.x) + ax, Math.round(w.y) + ay])
          .filter(([x, y]) => this.walkable(x, y) && Math.abs(x - c.x) + Math.abs(y - c.y) <= 4);
        if (opts.length) [w.tx, w.ty] = opts[Math.floor(Math.random() * opts.length)];
        w.wait = Math.random() < 0.3 ? 1 + Math.random() * 2 : 0;
        continue;
      }
      const step = Math.min(d, T.walkSpeed * dt);
      w.x += (dx / d) * step;
      w.y += (dy / d) * step;
      if (Math.abs(dx - dy) > 0.01) w.face = dx - dy > 0 ? 1 : -1;
    }
    for (const id of Object.keys(this.walkers)) if (!seen[id]) delete this.walkers[id];
  }

  // ---- 座標 ----
  origin() {
    const n = townSize(this.game.state);
    return { x: W / 2 + this.cam.x, y: 330 - (n * T.tileH * this.cam.zoom) / 2 + this.cam.y };
  }
  toScreen(gx, gy) {
    const o = this.origin();
    const z = this.cam.zoom;
    return { x: o.x + (gx - gy) * (T.tileW / 2) * z, y: o.y + (gx + gy) * (T.tileH / 2) * z };
  }
  toGrid(sx, sy) {
    const o = this.origin();
    const z = this.cam.zoom;
    const a = (sx - o.x) / ((T.tileW / 2) * z);
    const b = (sy - o.y) / ((T.tileH / 2) * z);
    return { x: Math.floor((a + b) / 2), y: Math.floor((b - a) / 2) };
  }
  inTown(g) {
    const n = townSize(this.game.state);
    return g.x >= 0 && g.y >= 0 && g.x < n && g.y < n;
  }
  onDrag(dx, dy) {
    this.cam.x = Math.max(-900, Math.min(900, this.cam.x + dx));
    this.cam.y = Math.max(-600, Math.min(600, this.cam.y + dy));
  }
  onZoom(f, cx, cy) {
    // 指（カーソル）の下の地点が動かないように、カメラをずらす
    const o = this.origin();
    const z0 = this.cam.zoom;
    const a = (cx - o.x) / ((T.tileW / 2) * z0);
    const b = (cy - o.y) / ((T.tileH / 2) * z0);
    this.cam.zoom = Math.max(0.45, Math.min(2.2, z0 * f));
    const p = this.toScreen((a + b) / 2, (b - a) / 2);
    this.cam.x += cx - p.x;
    this.cam.y += cy - p.y;
  }

  // ---- 操作 ----
  onTap(x, y) {
    const game = this.game;
    const st = game.state;
    const g = this.toGrid(x, y);
    if (!this.inTown(g)) {
      if (this.mode === 'view') this.selected = null;
      return;
    }
    const cell = cellAt(st, g.x, g.y);
    if (this.mode === 'build') {
      const def = BUILDING_BY_ID[this.buildType];
      if (!def) return;
      if (cell) { game.toast('そこには、もう何かがあります'); return; }
      if (st.orbs < def.cost) { game.toast('霊玉が足りません'); return; }
      st.orbs -= def.cost;
      st.town.cells.push({ uid: st.town.nextUid++, type: def.id, x: g.x, y: g.y, owner: null, product: def.products ? def.products[0] : null, stock: 0, progress: 0, last: Date.now(), furnT: 0, gifts: [] });
      game.sfx('deploy');
      game.save();
    } else if (this.mode === 'move') {
      if (cell) { game.toast('そこには、もう何かがあります'); return; }
      this.selected.x = g.x;
      this.selected.y = g.y;
      this.mode = 'view';
      game.sfx('deploy');
      game.save();
    } else {
      this.selected = cell;
      if (cell) game.sfx('tap');
    }
  }
  collect(cell) {
    const r = collectCell(this.game.state, cell);
    if (r) {
      this.game.toast(`${r.name} を${r.n}個 回収しました`);
      this.game.sfx('get');
      this.game.save();
    }
  }
  remove(cell) {
    const st = this.game.state;
    collectCell(st, cell);
    st.town.cells = st.town.cells.filter((c) => c !== cell);
    st.orbs += Math.floor(BUILDING_BY_ID[cell.type].cost * T.refundRatio);
    this.selected = null;
    this.confirmRemove = false;
    this.game.save();
  }
  setOwner(cell, id) {
    const st = this.game.state;
    tickTown(st);
    if (id) {
      const old = homeOf(st, id);
      if (old && old !== cell) { collectCell(st, old); old.owner = null; old.progress = 0; }
    }
    collectCell(st, cell);
    cell.owner = id;
    cell.progress = 0;
    cell.last = Date.now();
    this.chooser = null;
    this.game.save();
  }

  // ---- 描画 ----
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const tod = timeOfDay();
    const n = townSize(st);
    const z = this.cam.zoom;
    const hw = (T.tileW / 2) * z;
    const hh = (T.tileH / 2) * z;
    const lit = tod === 'night' || tod === 'evening';

    drawSky(ctx, tod, 0, 0, W, H);
    // 地面
    for (let s = 0; s <= (n - 1) * 2; s++) {
      for (let gx = Math.max(0, s - n + 1); gx <= Math.min(n - 1, s); gx++) {
        const gy = s - gx;
        const p = this.toScreen(gx, gy);
        diamond(ctx, p.x, p.y, hw, hh);
        ctx.fillStyle = (gx + gy) % 2 ? '#4f8a4a' : '#579252'; // 白いキャラクターが見えるよう、やや暗めの緑
        ctx.fill();
      }
    }
    // 地面の厚み
    const pl = this.toScreen(0, n);
    const pb = this.toScreen(n, n);
    const pr = this.toScreen(n, 0);
    ctx.fillStyle = '#5a4a38';
    ctx.beginPath();
    ctx.moveTo(pl.x, pl.y); ctx.lineTo(pb.x, pb.y); ctx.lineTo(pr.x, pr.y);
    ctx.lineTo(pr.x, pr.y + 18 * z); ctx.lineTo(pb.x, pb.y + 18 * z); ctx.lineTo(pl.x, pl.y + 18 * z);
    ctx.fill();

    // 地面に敷くもの → 建物と歩く住民（奥から手前へ）
    const marks = [];
    const things = [];
    for (const c of st.town.cells) {
      const def = BUILDING_BY_ID[c.type];
      const p = this.toScreen(c.x, c.y);
      const moving = this.mode === 'move' && this.selected === c;
      const drawOne = () => {
        drawBuilding(ctx, def, p.x, p.y, z, { lit, alpha: moving ? 0.4 : 1 });
        if (this.selected === c && this.mode !== 'move') {
          diamond(ctx, p.x, p.y, hw, hh);
          ctx.strokeStyle = '#ffd35c';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      };
      if (def.kind === 'ground') drawOne();
      else {
        things.push({ depth: c.x + c.y, draw: drawOne });
        if (c.owner || c.stock > 0) marks.push({ c, p, def, awake: c.owner ? isAwake(IDK_BY_ID[c.owner], tod) : true });
      }
    }
    for (const [id, w] of Object.entries(this.walkers)) {
      const y = IDK_BY_ID[id];
      things.push({
        depth: w.x + w.y + 0.5,
        draw: () => {
          const p = this.toScreen(w.x, w.y);
          const moving = w.wait <= 0;
          drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: y.color, x: p.x, y: p.y + hh - 20 * z - (moving ? Math.abs(Math.sin(this.t * 7 + w.x)) * 3 * z : 0), r: 20 * z, facing: w.face });
        },
      });
    }
    things.sort((a, b) => a.depth - b.depth);
    for (const th of things) th.draw();
    if (TINT[tod]) {
      ctx.fillStyle = TINT[tod];
      ctx.fillRect(0, 0, W, H);
    }
    // 明かり・印（暗くした後に描く）
    for (const m of marks) {
      const top = m.p.y + hh - m.def.height * z - hh * 0.9;
      if (lit) {
        ctx.fillStyle = 'rgba(255,211,92,0.22)';
        ctx.beginPath();
        ctx.arc(m.p.x, m.p.y + hh - m.def.height * z * 0.4, hw * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!m.awake) text(ctx, 'Zzz', m.p.x + hw * 0.45, top - 6 * z + Math.sin(this.t * 2) * 3, { size: Math.round(15 * z), color: '#cfe0ff', outline: true });
      if (m.c.stock > 0) {
        ctx.fillStyle = '#ff5a5a';
        ctx.beginPath();
        ctx.arc(m.p.x - hw * 0.4, top, 11 * z, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, `${m.c.stock}`, m.p.x - hw * 0.4, top + 1, { size: Math.round(13 * z), align: 'center', color: '#fff' });
      }
      if (wishOk(st, m.c)) text(ctx, '♪', m.p.x, top - 4 * z, { size: Math.round(16 * z), align: 'center', color: '#ffd35c', outline: true });
    }
    // 置こうとしているものの案内
    if (this.mode === 'build' || this.mode === 'move') {
      text(ctx, this.mode === 'build' ? '置きたいマスをタップ（つづけて置けます）' : '移動先のマスをタップ', W / 2, 86, { size: 22, align: 'center', outline: true });
    }

    drawHeader(ctx, game, '街');
    text(ctx, `土地 ${n}×${n}マス（人間の拠点を落とすと広がる）　いまは${TIME_NAMES[tod]}　ドラッグで移動・ピンチ（ホイール）で拡大縮小`, 230, 31, { size: 16, color: '#c9c0da', bold: false });

    if (this.mode === 'view') this.drawSideButtons(ctx);
    if (this.mode === 'build') this.drawPalette(ctx);
    if (this.mode === 'move') ui.button(ctx, { x: W - 220, y: 640, w: 200, h: 60 }, 'やめる', () => { this.mode = 'view'; }, { size: 22 });
    if (this.mode === 'view' && this.selected) this.drawCellPanel(ctx, this.selected);
    if (this.chooser === 'owner') this.drawOwnerChooser(ctx);
    if (this.chooser === 'product') this.drawProductChooser(ctx);
    if (this.confirmRemove) {
      const def = BUILDING_BY_ID[this.selected.type];
      drawConfirm(ctx, `${def.name}を撤去しますか？\n（霊玉が${Math.floor(def.cost * T.refundRatio)}もどります）`, () => this.remove(this.selected), () => { this.confirmRemove = false; }, '撤去する');
    }
  }

  drawSideButtons(ctx) {
    const game = this.game;
    const st = game.state;
    const x = W - 232;
    ui.button(ctx, { x, y: 72, w: 220, h: 56 }, '建てる', () => { this.mode = 'build'; this.selected = null; this.buildType = this.buildType || 'road'; }, { size: 22, fill: '#5a4a80' });
    const pending = st.town.cells.some((c) => c.stock > 0);
    ui.button(ctx, { x, y: 136, w: 220, h: 56 }, 'まとめて回収', () => {
      const got = collectAll(st);
      const parts = Object.entries(got).map(([name, n]) => `${name}×${n}`);
      game.toast(parts.length ? `回収: ${parts.join('、')}` : '回収できるものがありません');
      if (parts.length) game.sfx('get');
      game.save();
    }, { size: 22, badge: pending, enabled: pending });
  }

  drawPalette(ctx) {
    const st = this.game.state;
    const bar = { x: 0, y: 590, w: W, h: 130 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.92)', radius: 0, stroke: null });
    ui.hit(bar, () => {}, '');
    const pages = Math.ceil(BUILDABLE.length / PALETTE_PER_PAGE);
    ui.button(ctx, { x: 8, y: 606, w: 56, h: 98 }, '◀', () => { this.page = (this.page + pages - 1) % pages; }, { size: 26 });
    BUILDABLE.slice(this.page * PALETTE_PER_PAGE, (this.page + 1) * PALETTE_PER_PAGE).forEach((def, i) => {
      const r = { x: 72 + i * 140, y: 600, w: 132, h: 110 };
      const on = this.buildType === def.id;
      const can = st.orbs >= def.cost;
      panel(ctx, r, { fill: on ? '#5a4a80' : '#2a2438', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.25)', radius: 8 });
      ctx.save();
      if (!can) ctx.globalAlpha = 0.45;
      drawBuilding(ctx, def, r.x + r.w / 2, r.y + 26, 0.62);
      text(ctx, def.name, r.x + r.w / 2, r.y + 80, { size: 15, align: 'center', maxW: r.w - 6 });
      drawOrb(ctx, r.x + r.w / 2 - 22, r.y + 98, 7);
      text(ctx, `${def.cost}`, r.x + r.w / 2 - 10, r.y + 99, { size: 14, color: '#bfeaff' });
      ctx.restore();
      ui.hit(r, () => { this.buildType = def.id; }, `建物:${def.id}`);
    });
    ui.button(ctx, { x: 72 + PALETTE_PER_PAGE * 140, y: 606, w: 56, h: 98 }, '▶', () => { this.page = (this.page + 1) % pages; }, { size: 26 });
    ui.button(ctx, { x: W - 150, y: 606, w: 140, h: 98 }, 'おわる', () => { this.mode = 'view'; }, { size: 22, fill: '#5a4a80' });
  }

  drawCellPanel(ctx, cell) {
    const game = this.game;
    const st = game.state;
    const def = BUILDING_BY_ID[cell.type];
    const bar = { x: 0, y: 560, w: W, h: 160 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.93)', radius: 0, stroke: null });
    ui.hit(bar, () => {}, '');
    text(ctx, def.name, 24, 588, { size: 26 });
    const ownable = canOwn(cell);
    if (ownable) {
      if (cell.owner) {
        const y = IDK_BY_ID[cell.owner];
        drawIdk(ctx, { id: y.id, form: st.idk[y.id].form, name: idkName(st, y.id), color: y.color, x: 50, y: 652, r: 28 });
        text(ctx, `持ち主: ${idkName(st, y.id)}`, 92, 628, { size: 19 });
        const good = wishOk(st, cell);
        text(ctx, (good ? `機嫌: 良い♪（${y.wish.text}）` : `機嫌: ふつう（住みたがる場所: ${y.wish.text}）`) + (y.shop === cell.type ? '　得意な店！' : ''), 92, 656, { size: 16, bold: false, color: good ? '#ffd35c' : '#c9c0da', maxW: 520 });
        const p = production(cell);
        const rate = productionRate(st, cell);
        const left = cell.stock >= p.cap ? 'いっぱい' : `次まで ${Math.ceil((p.time - cell.progress) / rate)}秒`;
        if (p.id !== 'orbs') drawItem(ctx, p.id, 106, 692, 13);
        else drawOrb(ctx, 106, 692, 10);
        text(ctx, `${p.name}  ${cell.stock}/${p.cap}　${left}`, 128, 692, { size: 17, color: '#bfeaff' });
      } else {
        text(ctx, '持ち主がいません。怪異に与えると、ものを作ってくれます。', 24, 640, { size: 18, bold: false, color: '#c9c0da', maxW: 620 });
      }
    } else if (def.auto) {
      const p = production(cell);
      text(ctx, '朧車がひとりでに道具を作っている（持ち主はいらない）。', 24, 630, { size: 17, bold: false, color: '#c9c0da', maxW: 540 });
      drawItem(ctx, p.id, 40, 676, 14);
      text(ctx, `${p.name}  ${cell.stock}/${p.cap}　${cell.stock >= p.cap ? 'いっぱい' : `次まで ${Math.ceil(p.time - cell.progress)}秒`}`, 64, 676, { size: 17, color: '#bfeaff' });
    } else {
      text(ctx, def.kind === 'ground' ? '地面に敷くもの' : 'かざり・施設', 24, 630, { size: 18, bold: false, color: '#c9c0da' });
    }
    const btns = [];
    if (ownable) {
      btns.push(['中に入る', () => game.go('interior', { uid: cell.uid }), true]);
      btns.push(['持ち主', () => { this.chooser = 'owner'; }, true]);
      if (def.kind === 'shop' && def.products.length > 1) btns.push(['作るもの', () => { this.chooser = 'product'; }, true]);
      btns.push(['回収', () => this.collect(cell), cell.stock > 0]);
    }
    if (def.auto) {
      btns.push(['作るもの', () => { this.chooser = 'product'; }, true]);
      btns.push(['回収', () => this.collect(cell), cell.stock > 0]);
    }
    btns.push(['移動', () => { this.mode = 'move'; }, true]);
    if (!def.fixed) btns.push(['撤去', () => { this.confirmRemove = true; }, true]);
    btns.push(['とじる', () => { this.selected = null; }, true]);
    const bw = 92;
    btns.forEach(([label, act, enabled], i) => {
      ui.button(ctx, { x: W - 12 - (btns.length - i) * (bw + 6), y: 606, w: bw, h: 84 }, label, act, { size: 18, enabled, fill: label === '撤去' ? '#7a3a3a' : label === 'とじる' ? '#3d3552' : '#5a4a80' });
    });
  }

  drawOwnerChooser(ctx) {
    const st = this.game.state;
    const cell = this.selected;
    ui.block(ctx);
    const p = { x: 140, y: 90, w: 1000, h: 540 };
    panel(ctx, p);
    text(ctx, `${BUILDING_BY_ID[cell.type].name}の持ち主をえらぶ`, W / 2, p.y + 38, { size: 26, align: 'center' });
    text(ctx, '1体が持てる建物は1軒まで。ほかの建物の持ち主をえらぶと、引っ越します。', W / 2, p.y + 74, { size: 16, align: 'center', bold: false, color: '#c9c0da' });
    ownedIds(st).forEach((id, i) => {
      const y = IDK_BY_ID[id];
      const r = { x: p.x + 30 + (i % 5) * 190, y: p.y + 100 + Math.floor(i / 5) * 170, w: 180, h: 160 };
      const home = homeOf(st, id);
      const here = home === cell;
      panel(ctx, r, { fill: here ? '#3d5048' : '#463c60', stroke: here ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: y.color, x: r.x + r.w / 2, y: r.y + 50, r: 34 });
      text(ctx, y.name, r.x + r.w / 2, r.y + 100, { size: 17, align: 'center', maxW: r.w - 8 });
      text(ctx, `好み: ${y.wish.text}`, r.x + r.w / 2, r.y + 124, { size: 12, align: 'center', bold: false, color: '#ffd35c', maxW: r.w - 8 });
      text(ctx, here ? 'ここの持ち主' : home ? `いまは${BUILDING_BY_ID[home.type].name}` : '家なし', r.x + r.w / 2, r.y + 144, { size: 12, align: 'center', bold: false, color: '#c9c0da', maxW: r.w - 8 });
      ui.hit(r, () => this.setOwner(cell, id), `持ち主:${id}`);
    });
    ui.button(ctx, { x: p.x + 250, y: p.y + 460, w: 240, h: 60 }, '持ち主なしにする', () => this.setOwner(cell, null), { size: 20, enabled: !!cell.owner });
    ui.button(ctx, { x: p.x + 510, y: p.y + 460, w: 240, h: 60 }, 'やめる', () => { this.chooser = null; }, { size: 20 });
  }

  drawProductChooser(ctx) {
    const st = this.game.state;
    const cell = this.selected;
    const def = BUILDING_BY_ID[cell.type];
    ui.block(ctx);
    const p = { x: 290, y: 170, w: 700, h: 380 };
    panel(ctx, p);
    text(ctx, `${def.name}で作るものをえらぶ`, W / 2, p.y + 40, { size: 26, align: 'center' });
    def.products.forEach((id, i) => {
      const it = ITEM_BY_ID[id];
      const r = { x: p.x + 40, y: p.y + 76 + i * 72, w: p.w - 80, h: 64 };
      const on = production(cell).id === id;
      panel(ctx, r, { fill: on ? '#3d5048' : '#463c60', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      drawItem(ctx, id, r.x + 38, r.y + 32, 22);
      text(ctx, it.name, r.x + 76, r.y + 22, { size: 20 });
      text(ctx, `${it.desc}（1個 ${it.time}秒・いま${st.items[id] || 0}個）`, r.x + 76, r.y + 46, { size: 14, bold: false, color: '#c9c0da', maxW: r.w - 90 });
      ui.hit(r, () => {
        if (!on) { collectCell(st, cell); cell.product = id; cell.progress = 0; this.game.save(); }
        this.chooser = null;
      }, `作る:${id}`);
    });
    ui.button(ctx, { x: W / 2 - 120, y: p.y + 306, w: 240, h: 56 }, 'やめる', () => { this.chooser = null; }, { size: 20 });
  }
}
