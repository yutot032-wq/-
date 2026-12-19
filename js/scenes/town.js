// 街（斜め見下ろしのマス目）。設置・移動・撤去、家の持ち主と店の店員の割り当て、品物の受け取り、土地の購入。
// 住民は時間割どおりに、家・店・食事の店・お気に入りの場所のあいだを歩く。
import { CONFIG } from '../../data/config.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { ACTIVITY_NAMES, AFFINITY_NAMES, CHAT_LINES, FRIEND_LINES, PLAY_LINES, WEEKDAYS } from '../../data/schedule.js';
import { TIME_NAMES, idkName, newCell, ownedIds, timeOfDay } from '../state.js';
import {
  activityAt, activityOf, affinityOf, assignHome, assignWorker, baseOf, buyLand, canBuild, canBuyLand, cellAt, collectAll, collectCell, facilityOpen, hangoutOf, holidayText, unlockText,
  homeOf, isHouse, isShop, jobOf, landCost, lunchShopOf, mood, production, productionRate, tickTown, townFacts, townSize,
} from '../townLogic.js';
import { TINT, drawIdk, drawItem, drawOrb, drawSky, getImage, imagesLoaded, panel, text } from '../draw.js';
import { ui, drawConfirm, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const T = CONFIG.town;
const PALETTE_PER_PAGE = 7;
const CHOOSER_PER_PAGE = 10;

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

// 街に置くものを1つ描く。(cx, top) はマスのひし形の上の角。lit=true で窓に明かり。
export function drawBuilding(ctx, def, cx, top, z, { lit = false, alpha = 1 } = {}) {
  const hw = (T.tileW / 2) * z;
  const hh = (T.tileH / 2) * z;
  const faded = alpha !== 1;
  if (faded) {
    ctx.save();
    ctx.globalAlpha *= alpha;
  }
  const img = getImage(`assets/building/${def.id}.png`);
  if (img) {
    const w = hw * 2;
    const h = w * (img.height / img.width);
    ctx.drawImage(img, cx - hw, top + hh * 2 - h, w, h);
    if (faded) ctx.restore();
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
    } else if (def.id === 'rail') {
      ctx.strokeStyle = '#d8d0c0';
      ctx.lineWidth = 2 * z;
      for (const o of [-0.18, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.5 + o * hw, top + hh * 0.5 - o * hh);
        ctx.lineTo(cx + hw * 0.5 + o * hw, top + hh * 1.5 - o * hh);
        ctx.stroke();
      }
    } else if (def.id === 'road') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, top + hh, hw * 0.12, hh * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (faded) ctx.restore();
    return;
  }
  const h = def.height * z;
  if (def.id === 'tree' || def.id === 'forest') {
    const many = def.id === 'forest' ? [-0.3, 0.3, 0] : [0];
    for (const o of many) {
      ctx.fillStyle = '#6a4a30';
      ctx.fillRect(cx + o * hw - 4 * z, top + hh - h * 0.3, 8 * z, h * 0.3 + hh * 0.2);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(cx + o * hw, top + hh - h * (o ? 0.55 : 0.7), hw * (many.length > 1 ? 0.32 : 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shade(def.color, 0.7);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (faded) ctx.restore();
    return;
  }
  // 箱型の仮の絵
  const iw = hw * 0.78;
  const ih = hh * 0.78;
  const cy = top + hh;
  ctx.fillStyle = shade(def.color, 0.72);
  ctx.beginPath();
  ctx.moveTo(cx - iw, cy);
  ctx.lineTo(cx, cy + ih);
  ctx.lineTo(cx, cy + ih - h);
  ctx.lineTo(cx - iw, cy - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(def.color, 0.55);
  ctx.beginPath();
  ctx.moveTo(cx + iw, cy);
  ctx.lineTo(cx, cy + ih);
  ctx.lineTo(cx, cy + ih - h);
  ctx.lineTo(cx + iw, cy - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = def.color;
  diamond(ctx, cx, cy - ih - h, iw, ih);
  ctx.fill();
  ctx.strokeStyle = shade(def.color, 0.45);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (def.kind === 'house' || def.kind === 'shop' || def.id === 'school') {
    ctx.fillStyle = lit ? '#ffd35c' : 'rgba(20,16,30,0.55)';
    const ww = iw * 0.28;
    const wh = Math.min(h * 0.32, 14 * z);
    ctx.fillRect(cx - iw * 0.7, cy - h * 0.62 + ih * 0.3, ww, wh);
    ctx.fillRect(cx + iw * 0.42, cy - h * 0.62 + ih * 0.3, ww, wh);
  }
  if (z >= 0.5) text(ctx, def.name, cx, cy - ih - h + ih, { size: Math.max(9, Math.round(12 * z)), align: 'center', color: '#1d1826', maxW: iw * 1.7 }); // 小さすぎて読めないときは描かない
  if (faded) ctx.restore();
}

export class TownScene {
  constructor(game) {
    this.game = game;
    this.draggable = true;
    this.t = 0;
    this.tick = 1;
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.mode = 'view'; // view / build / move
    this.selected = null; // えらんでいるもの（cell）
    this.buildType = null;
    this.page = 0;
    this.chooser = null; // 'owner'（家の持ち主）| 'worker'（店の店員）| 'product'
    this.chooserPage = 0;
    this.confirmRemove = false;
    this.walkers = {}; // 住民 id → { x, y, tx, ty, inside, act, say, sayT }
    this.rev = 0; // 設置物を動かすたびに増やす（地面の作り置きを作り直す目印）
    this.ground = null; // 地面と、地面に敷くものを描いておいた絵
    this.facts = townFacts(game.state); // 街のようす（1秒に1回だけ作り直す）
    tickTown(game.state);
    const n = townSize(game.state);
    this.cam.zoom = n <= 8 ? 1 : Math.max(0.45, 8 / n + 0.1);
  }

  update(dt) {
    this.t += dt;
    this.tick += dt;
    if (this.tick >= 1) {
      // 1秒に1回だけ: 生産を進め、時間割から住民の行き先を決め、立ち話の相手を探す
      this.tick = 0;
      tickTown(this.game.state);
      this.planWalkers();
      this.chat();
    }
    // 毎フレームは、行き先へまっすぐ歩かせるだけ
    for (const w of Object.values(this.walkers)) {
      if (w.sayT > 0) w.sayT -= dt;
      const dx = w.tx - w.x;
      const dy = w.ty - w.y;
      const d = Math.hypot(dx, dy);
      w.moving = d > 0.03;
      if (!w.moving) continue;
      w.train = this.station && d > T.trainDistance ? true : w.train && d > 0.5;
      const step = Math.min(d, (w.train ? T.trainSpeed : T.walkSpeed) * dt);
      w.x += (dx / d) * step;
      w.y += (dy / d) * step;
      if (Math.abs(dx - dy) > 0.01) w.face = dx - dy > 0 ? 1 : -1;
    }
  }

  // 時間割から、住民それぞれの行き先を決める（家・店・食事の店・お気に入りの場所）
  planWalkers() {
    const st = this.game.state;
    const facts = (this.facts = townFacts(st));
    const now = new Date();
    const seen = {};
    this.station = facilityOpen(st, 'station');
    for (const id of ownedIds(st)) {
      const home = homeOf(st, id);
      const job = jobOf(st, id);
      if (!home && !job) continue; // 家も店も無いIDKは、まだ街にいない
      seen[id] = true;
      const act = activityOf(st, id, now);
      let dest = home || job;
      let inside = true; // 着いたら建物の中に入る（外からは見えない）
      if (act === 'work') dest = job;
      else if (act === 'lunch') dest = lunchShopOf(st, id, facts) || home || job;
      else if (act === 'free' || act === 'holiday') {
        const h = hangoutOf(st, id, facts);
        dest = h || baseOf(st, id);
        inside = false;
      } else if (act === 'sleep' && !home) inside = false; // 家が無いと、店の前で寝る
      // 建物や場所の手前に立つ（同じ場所に重ならないよう、少しずらす）
      const k = id.length * 7 + id.charCodeAt(0);
      const tx = dest.x + (inside ? 0 : ((k % 5) - 2) * 0.16);
      const ty = dest.y + (inside ? 0.45 : 0.55 + ((k % 3) - 1) * 0.14);
      let w = this.walkers[id];
      if (!w) w = this.walkers[id] = { x: tx, y: ty, face: 1, sayT: 0, say: '' };
      Object.assign(w, { id, tx, ty, inside, act, dest });
    }
    for (const id of Object.keys(this.walkers)) if (!seen[id]) delete this.walkers[id];
  }
  // 外にいて近くにいる住民どうしは、立ち話をしたり一緒に遊んだりする
  chat() {
    const out = Object.values(this.walkers).filter((w) => !w.moving && !w.inside && w.act !== 'sleep');
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > T.chatDistance || Math.random() > 0.4) continue;
        const playing = a.dest && BUILDING_BY_ID[a.dest.type]?.id === 'park';
        const friends = a.id && b.id && IDK_BY_ID[a.id].friend === b.id; // 相性の良い仲間は話が弾む
        const lines = playing ? PLAY_LINES : friends ? FRIEND_LINES : CHAT_LINES;
        const who = Math.random() < 0.5 ? a : b;
        if (who.sayT <= 0) {
          who.say = lines[Math.floor(Math.random() * lines.length)];
          who.sayT = 2.2;
          who.play = playing;
        }
      }
    }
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
    const lim = 300 + townSize(this.game.state) * 50 * this.cam.zoom;
    this.cam.x = Math.max(-lim, Math.min(lim, this.cam.x + dx));
    this.cam.y = Math.max(-lim, Math.min(lim, this.cam.y + dy));
  }
  onZoom(f, cx, cy) {
    // 指（カーソル）の下の地点が動かないように、カメラをずらす
    const o = this.origin();
    const z0 = this.cam.zoom;
    const a = (cx - o.x) / ((T.tileW / 2) * z0);
    const b = (cy - o.y) / ((T.tileH / 2) * z0);
    this.cam.zoom = Math.max(0.25, Math.min(2.2, z0 * f));
    const p = this.toScreen((a + b) / 2, (b - a) / 2);
    this.cam.x += cx - p.x;
    this.cam.y += cy - p.y;
  }
  // タップした所にあるもの。まずマスにあるものを選ぶ。何もないマスなら、手前の背の高いもの（木や建物）の絵に触れていればそれを選ぶ。
  pick(x, y) {
    const st = this.game.state;
    const g = this.toGrid(x, y);
    const under = this.inTown(g) ? cellAt(st, g.x, g.y) : null;
    if (under) return under;
    const z = this.cam.zoom;
    const hw = (T.tileW / 2) * z;
    const hh = (T.tileH / 2) * z;
    const tall = st.town.cells.filter((c) => BUILDING_BY_ID[c.type].kind !== 'ground').sort((a, b) => b.x + b.y - (a.x + a.y));
    for (const c of tall) {
      const p = this.toScreen(c.x, c.y);
      const top = p.y + hh - BUILDING_BY_ID[c.type].height * z - hh * 0.8;
      if (Math.abs(x - p.x) <= hw * 0.7 && y >= top && y <= p.y + hh) return c;
    }
    return null;
  }

  // ---- 操作 ----
  onTap(x, y) {
    const game = this.game;
    const st = game.state;
    const g = this.toGrid(x, y);
    if (this.mode === 'build') {
      const def = BUILDING_BY_ID[this.buildType];
      if (!def || !this.inTown(g)) return;
      if (cellAt(st, g.x, g.y)) { game.toast('そこには、もう何かがあります'); return; }
      if (unlockText(st, def)) { game.toast(`${def.name}は、${unlockText(st, def)}`); return; }
      if (!canBuild(st, def)) { game.toast(`${def.name}は、街に1軒だけです`); return; }
      if (st.orbs < def.cost) { game.toast('霊玉が足りません'); return; }
      st.orbs -= def.cost;
      st.town.cells.push(newCell(st, def.id, g.x, g.y, { product: def.products ? def.products[0] : null }));
      this.rev++;
      game.sfx('deploy');
      game.save();
    } else if (this.mode === 'move') {
      if (!this.inTown(g)) return;
      if (cellAt(st, g.x, g.y)) { game.toast('そこには、もう何かがあります'); return; }
      this.selected.x = g.x;
      this.selected.y = g.y;
      this.rev++;
      this.mode = 'view';
      this.tick = 1;
      game.sfx('deploy');
      game.save();
    } else {
      this.selected = this.pick(x, y);
      if (this.selected) game.sfx('tap');
    }
  }
  collect(cell) {
    const r = collectCell(this.game.state, cell);
    if (r) {
      this.game.toast(`${r.name} を${r.n}個 受け取りました`);
      this.game.sfx('get');
      this.game.save();
    }
  }
  // 撤去。持ち主や店員のいる建物は、確認してから。
  askRemove(cell) {
    if (cell.owner || cell.worker) this.confirmRemove = true;
    else this.remove(cell);
  }
  remove(cell) {
    const st = this.game.state;
    collectCell(st, cell);
    st.town.cells = st.town.cells.filter((c) => c !== cell);
    st.orbs += Math.floor(BUILDING_BY_ID[cell.type].cost * T.refundRatio);
    this.rev++;
    this.selected = null;
    this.confirmRemove = false;
    this.tick = 1;
    this.game.sfx('tap');
    this.game.save();
  }
  // 市役所: 街に名前を付ける（文字の入力が要るので、ブラウザの入力窓を使う）
  nameTown() {
    const st = this.game.state;
    const name = window.prompt('街の名前を付けてください（12文字まで）', st.townName || CONFIG.title);
    if (name == null) return;
    st.townName = name.trim().slice(0, 12) || null;
    this.game.toast(st.townName ? `街の名前は「${st.townName}」になった` : '街の名前を元に戻した');
    this.game.save();
  }
  assign(cell, id) {
    const st = this.game.state;
    if (this.chooser === 'owner') assignHome(st, cell, id);
    else assignWorker(st, cell, id);
    this.chooser = null;
    this.tick = 1;
    this.game.save();
  }

  // ---- 描画 ----
  // 地面のマスと、地面に敷くもの（道・池・草むら・線路）は、1枚の絵に描いておいて毎フレームはそれを貼るだけにする。
  // 設置物を動かしたとき・拡大率が変わったとき・画像が届いたときだけ作り直す。大きすぎるときは作り置きせず直接描く。
  drawGround(ctx, n, z) {
    const st = this.game.state;
    const hw = (T.tileW / 2) * z;
    const hh = (T.tileH / 2) * z;
    const w = Math.ceil(n * hw * 2) + 4;
    const h = Math.ceil(n * hh * 2 + 18 * z) + 4;
    const tiles = (g, ox, oy, visible) => {
      for (let gx = 0; gx < n; gx++) {
        for (let gy = 0; gy < n; gy++) {
          const x = ox + (gx - gy) * hw;
          const y = oy + (gx + gy) * hh;
          if (visible && !visible(x, y)) continue;
          diamond(g, x, y, hw, hh);
          g.fillStyle = (gx + gy) % 2 ? '#4f8a4a' : '#579252'; // 白いキャラクターが見えるよう、やや暗めの緑
          g.fill();
        }
      }
      // 地面の厚み
      g.fillStyle = '#5a4a38';
      g.beginPath();
      g.moveTo(ox - n * hw, oy + n * hh); g.lineTo(ox, oy + n * hh * 2); g.lineTo(ox + n * hw, oy + n * hh);
      g.lineTo(ox + n * hw, oy + n * hh + 18 * z); g.lineTo(ox, oy + n * hh * 2 + 18 * z); g.lineTo(ox - n * hw, oy + n * hh + 18 * z);
      g.fill();
    };
    const o = this.origin();
    if (w > 4096 || h > 4096) {
      tiles(ctx, o.x, o.y, (x, y) => x > -hw * 2 && x < W + hw * 2 && y > -hh * 2 && y < H + hh * 2);
      return false;
    }
    const moveUid = this.mode === 'move' && this.selected ? this.selected.uid : 0;
    const key = `${n}|${z}|${this.rev}|${moveUid}|${st.town.cells.length}|${imagesLoaded()}`;
    if (!this.ground || this.ground.key !== key) {
      const canvas = this.ground ? this.ground.canvas : document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d');
      tiles(g, n * hw + 2, 2, null);
      for (const c of st.town.cells) {
        const def = BUILDING_BY_ID[c.type];
        if (def.kind === 'ground' && c.uid !== moveUid) drawBuilding(g, def, n * hw + 2 + (c.x - c.y) * hw, 2 + (c.x + c.y) * hh, z);
      }
      this.ground = { key, canvas };
    }
    ctx.drawImage(this.ground.canvas, o.x - n * hw - 2, o.y - 2);
    return true;
  }

  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const tod = timeOfDay();
    const n = townSize(st);
    const z = this.cam.zoom;
    const hw = (T.tileW / 2) * z;
    const hh = (T.tileH / 2) * z;
    const lit = tod === 'night' || tod === 'evening';
    const onScreen = (p) => p.x > -hw * 2 && p.x < W + hw * 2 && p.y > -160 * z && p.y < H + hh * 2;

    drawSky(ctx, tod, 0, 0, W, H);
    const baked = this.drawGround(ctx, n, z);

    // 地面に敷くもの → 建物と住民（奥から手前へ）
    const marks = [];
    const things = [];
    const now = new Date();
    for (const c of st.town.cells) {
      const def = BUILDING_BY_ID[c.type];
      const p = this.toScreen(c.x, c.y);
      if (!onScreen(p)) continue;
      const moving = this.mode === 'move' && this.selected === c;
      const drawOne = () => {
        drawBuilding(ctx, def, p.x, p.y, z, { lit: lit && (def.kind !== 'shop' || !!c.worker), alpha: moving ? 0.4 : 1 });
        if (this.selected === c && this.mode !== 'move') {
          diamond(ctx, p.x, p.y, hw, hh);
          ctx.strokeStyle = '#ffd35c';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
      };
      if (def.kind === 'ground') {
        if (!baked || moving || this.selected === c) drawOne(); // ふだんは作り置きの絵に入っている
      } else {
        things.push({ depth: c.x + c.y, draw: drawOne });
        if (def.kind === 'house' || def.kind === 'shop') marks.push({ c, p, def });
      }
    }
    for (const [id, w] of Object.entries(this.walkers)) {
      if (w.inside && !w.moving) continue; // 建物の中にいる
      const y = IDK_BY_ID[id];
      const p = this.toScreen(w.x, w.y);
      if (!onScreen(p)) continue;
      things.push({
        depth: w.x + w.y + 0.2,
        draw: () => {
          const asleep = w.act === 'sleep' && !w.moving;
          const hop = w.moving ? Math.abs(Math.sin(this.t * 7 + w.x)) * 3 * z : w.play && w.sayT > 0 ? Math.abs(Math.sin(this.t * 9)) * 6 * z : 0;
          if (w.train && w.moving) {
            // 電車に乗っている
            ctx.fillStyle = '#c0443a';
            ctx.fillRect(p.x - 26 * z, p.y + hh - 24 * z, 52 * z, 22 * z);
            ctx.fillStyle = '#f4efe6';
            ctx.fillRect(p.x - 20 * z, p.y + hh - 20 * z, 40 * z, 8 * z);
          }
          drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: y.color, x: p.x, y: p.y + hh - (w.train && w.moving ? 30 : 20) * z - hop, r: (w.train && w.moving ? 12 : 20) * z, facing: w.face });
          if (asleep) text(ctx, 'Zzz', p.x + 14 * z, p.y + hh - 44 * z, { size: Math.round(14 * z), color: '#cfe0ff', outline: true });
        },
      });
    }
    things.sort((a, b) => a.depth - b.depth);
    for (const th of things) th.draw();

    if (TINT[tod]) {
      ctx.fillStyle = TINT[tod];
      ctx.fillRect(0, 0, W, H);
    }
    // 明かり・しるし（暗くした後に描く）
    for (const m of marks) {
      const top = m.p.y + hh - m.def.height * z - hh * 0.9;
      const c = m.c;
      if (m.def.kind === 'shop') {
        const act = c.worker ? activityAt(c.worker, true, now) : null; // 店員は働き手なので、店を探し直さずに引ける
        const open = act === 'work';
        if (lit && open) {
          ctx.fillStyle = 'rgba(255,211,92,0.22)';
          ctx.beginPath();
          ctx.arc(m.p.x, m.p.y + hh - m.def.height * z * 0.4, hw * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        const label = !c.worker ? '閉店' : open ? '営業中' : act === 'lunch' ? '昼休み' : '準備中';
        if (z >= 0.5 || !c.worker) text(ctx, label, m.p.x + hw * 0.1, top - 4 * z, { size: Math.round(13 * z), align: 'center', color: !c.worker ? '#ff9a8a' : open ? '#ffd35c' : '#c9c0da', outline: true });
        if (c.stock > 0) {
          // たまった品物（タップで受け取る）
          const bx = m.p.x - hw * 0.55;
          const by = top + 4 * z;
          ctx.fillStyle = '#ff5a5a';
          ctx.beginPath();
          ctx.arc(bx, by, 13 * z, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2;
          ctx.stroke();
          text(ctx, `${c.stock}`, bx, by + 1, { size: Math.round(14 * z), align: 'center', color: '#fff' });
          if (this.mode === 'view' && !this.chooser && !this.confirmRemove) ui.hit({ x: bx - 20 * z, y: by - 20 * z, w: 40 * z, h: 40 * z }, () => this.collect(c), `受け取る:${c.type}`);
        }
      } else if (c.owner) {
        const w = this.walkers[c.owner];
        if (lit && w && w.inside && !w.moving && w.act !== 'sleep') {
          ctx.fillStyle = 'rgba(255,211,92,0.22)';
          ctx.beginPath();
          ctx.arc(m.p.x, m.p.y + hh - m.def.height * z * 0.4, hw * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
        if (w && w.act === 'sleep' && w.inside) text(ctx, 'Zzz', m.p.x + hw * 0.45, top - 6 * z + Math.sin(this.t * 2) * 3, { size: Math.round(15 * z), color: '#cfe0ff', outline: true });
      } else {
        text(ctx, '空き家', m.p.x, top - 4 * z, { size: Math.round(12 * z), align: 'center', color: '#c9c0da', outline: true });
      }
    }
    // 立ち話の吹き出し
    for (const w of Object.values(this.walkers)) {
      if (w.sayT <= 0 || (w.inside && !w.moving)) continue;
      const p = this.toScreen(w.x, w.y);
      const bw = Math.max(44, w.say.length * 15 + 16);
      const r = { x: p.x - bw / 2, y: p.y + hh - 74 * z, w: bw, h: 26 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826', radius: 12 });
      text(ctx, w.say, p.x, r.y + 14, { size: 14, align: 'center', color: '#1d1826' });
    }
    if (this.mode === 'build' || this.mode === 'move') {
      text(ctx, this.mode === 'build' ? '置きたいマスをタップ（つづけて置けます）' : '移動先のマスをタップ', W / 2, 86, { size: 22, align: 'center', outline: true });
    }

    drawHeader(ctx, game, '街');
    text(ctx, `土地 ${n}×${n}マス　いまは${TIME_NAMES[tod]}（${WEEKDAYS[now.getDay()]}曜）　ドラッグで移動・ピンチ（ホイール）で拡大縮小`, 230, 31, { size: 16, color: '#c9c0da', bold: false, maxW: 760 });

    if (this.mode === 'view') this.drawSideButtons(ctx);
    if (this.mode === 'build') this.drawPalette(ctx);
    if (this.mode === 'move') ui.button(ctx, { x: W - 220, y: 640, w: 200, h: 60 }, 'やめる', () => { this.mode = 'view'; }, { size: 22 });
    if (this.mode === 'view' && this.selected) this.drawCellPanel(ctx, this.selected);
    if (this.chooser === 'owner' || this.chooser === 'worker') this.drawIdkChooser(ctx);
    if (this.chooser === 'product') this.drawProductChooser(ctx);
    if (this.confirmRemove) {
      const c = this.selected;
      const def = BUILDING_BY_ID[c.type];
      const who = idkName(st, c.owner || c.worker);
      drawConfirm(ctx, `${def.name}を撤去しますか？\n${who}が${c.owner ? '住んでいます' : '働いています'}。`, () => this.remove(c), () => { this.confirmRemove = false; }, '撤去する');
    }
  }

  drawSideButtons(ctx) {
    const game = this.game;
    const st = game.state;
    const x = W - 232;
    ui.button(ctx, { x, y: 72, w: 220, h: 56 }, '建てる', () => { this.mode = 'build'; this.selected = null; this.buildType = this.buildType || 'road'; }, { size: 22, fill: '#5a4a80' });
    const pending = st.town.cells.some((c) => c.stock > 0);
    ui.button(ctx, { x, y: 136, w: 220, h: 56 }, 'まとめて受け取る', () => {
      const got = collectAll(st);
      const parts = Object.entries(got).map(([name, k]) => `${name}×${k}`);
      game.toast(parts.length ? `受け取り: ${parts.join('、')}` : '受け取れるものがありません');
      if (parts.length) game.sfx('get');
      game.save();
    }, { size: 20, badge: pending, enabled: pending });
    // 土地の購入（侵攻で取り戻す土地とは別枠。買うほど値段が上がる）
    if (canBuyLand(st)) {
      const cost = landCost(st);
      ui.button(ctx, { x, y: 200, w: 220, h: 56 }, `土地を買う（${cost}）`, () => {
        if (buyLand(st)) {
          const s = townSize(st);
          game.toast(`土地が ${s}×${s} マスに広がりました`);
          game.sfx('ok');
          game.save();
        }
      }, { size: 19, enabled: st.orbs >= cost, id: '土地を買う' });
    }
  }

  drawPalette(ctx) {
    const st = this.game.state;
    const bar = { x: 0, y: 590, w: W, h: 130 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.92)', radius: 0, stroke: null });
    ui.hit(bar, () => {}, '');
    const pages = Math.ceil(BUILDINGS.length / PALETTE_PER_PAGE);
    ui.button(ctx, { x: 8, y: 606, w: 56, h: 98 }, '◀', () => { this.page = (this.page + pages - 1) % pages; }, { size: 26 });
    BUILDINGS.slice(this.page * PALETTE_PER_PAGE, (this.page + 1) * PALETTE_PER_PAGE).forEach((def, i) => {
      const r = { x: 72 + i * 140, y: 600, w: 132, h: 110 };
      const on = this.buildType === def.id;
      const lock = unlockText(st, def);
      const can = st.orbs >= def.cost && canBuild(st, def);
      panel(ctx, r, { fill: on ? '#5a4a80' : '#2a2438', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.25)', radius: 8 });
      ctx.save();
      if (!can) ctx.globalAlpha = 0.45;
      drawBuilding(ctx, def, r.x + r.w / 2, r.y + 26, 0.62);
      text(ctx, def.name, r.x + r.w / 2, r.y + 80, { size: 15, align: 'center', maxW: r.w - 6 });
      drawOrb(ctx, r.x + r.w / 2 - 22, r.y + 98, 7);
      text(ctx, `${def.cost}`, r.x + r.w / 2 - 10, r.y + 99, { size: 14, color: '#bfeaff' });
      ctx.restore();
      if (lock) text(ctx, lock, r.x + r.w / 2, r.y + 44, { size: 12, align: 'center', color: '#ff9a8a', outline: true, maxW: r.w - 4 });
      ui.hit(r, () => { this.buildType = def.id; }, `建物:${def.id}`);
    });
    ui.button(ctx, { x: 72 + PALETTE_PER_PAGE * 140, y: 606, w: 56, h: 98 }, '▶', () => { this.page = (this.page + 1) % pages; }, { size: 26 });
    ui.button(ctx, { x: W - 150, y: 606, w: 140, h: 98 }, 'おわる', () => { this.mode = 'view'; }, { size: 22, fill: '#5a4a80' });
  }

  // えらんだものの情報と操作。どの設置物も移動・撤去できる。
  drawCellPanel(ctx, cell) {
    const game = this.game;
    const st = game.state;
    const def = BUILDING_BY_ID[cell.type];
    const bar = { x: 0, y: 560, w: W, h: 160 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.93)', radius: 0, stroke: null });
    ui.hit(bar, () => {}, '');
    text(ctx, def.name, 24, 588, { size: 26 });
    const who = isHouse(cell) ? cell.owner : cell.worker;
    if (isHouse(cell) || isShop(cell)) {
      const role = isHouse(cell) ? '持ち主' : '店員';
      if (who) {
        const y = IDK_BY_ID[who];
        const act = activityOf(st, who);
        const m = mood(st, who, this.facts);
        drawIdk(ctx, { id: who, form: st.idk[who].form, name: idkName(st, who), color: y.color, x: 50, y: 652, r: 28 });
        text(ctx, `${role}: ${idkName(st, who)}${isShop(cell) ? `（相性: ${AFFINITY_NAMES[affinityOf(who, cell.type)]}）` : ''}`, 92, 626, { size: 19, maxW: 470 });
        text(ctx, `いま: ${ACTIVITY_NAMES[act]}　機嫌 ${m.level}/${m.max}　休日 ${holidayText(who)}曜`, 92, 654, { size: 15, bold: false, color: '#ffd35c', maxW: 470 });
        if (isShop(cell) && !production(cell)) {
          text(ctx, def.effect, 92, 688, { size: 15, bold: false, color: '#bfeaff', maxW: 470 });
        } else if (isShop(cell)) {
          const p = production(cell);
          const rate = productionRate(st, cell, this.facts);
          const left = cell.stock >= p.cap ? 'いっぱい' : act === 'work' ? `次まで ${Math.ceil((p.time - cell.progress) / rate)}秒` : '勤務時間に作る';
          drawItem(ctx, p.id, 106, 690, 13);
          text(ctx, `${p.name}  ${cell.stock}/${p.cap}　${left}（速さ×${rate.toFixed(2)}）`, 128, 690, { size: 16, color: '#bfeaff', maxW: 430 });
        } else {
          const job = jobOf(st, who);
          text(ctx, job ? `${BUILDING_BY_ID[job.type].name}で働いている` : 'どの店でも働いていない', 92, 688, { size: 15, bold: false, color: '#c9c0da' });
        }
      } else {
        text(ctx, isHouse(cell) ? '空き家。IDKに与えると、ここに住む。' : def.facility ? `閉店中。店員がいると: ${def.effect}` : '閉店中。店員がいると、勤務している時間だけ品物を作る。', 24, 640, { size: 18, bold: false, color: '#c9c0da', maxW: 540 });
      }
    } else {
      text(ctx, def.kind === 'ground' ? '地面に敷くもの' : 'かざり・施設', 24, 630, { size: 18, bold: false, color: '#c9c0da' });
    }
    const btns = [];
    if (isHouse(cell) || isShop(cell)) {
      btns.push(['中に入る', () => game.go('interior', { uid: cell.uid }), true]);
      if (isHouse(cell)) btns.push(['持ち主', () => { this.chooser = 'owner'; this.chooserPage = 0; }, true]);
      else btns.push(['店員', () => { this.chooser = 'worker'; this.chooserPage = 0; }, true]);
      if (isShop(cell) && def.products.length > 1) btns.push(['作るもの', () => { this.chooser = 'product'; }, true]);
      if (isShop(cell) && production(cell)) btns.push(['受け取る', () => this.collect(cell), cell.stock > 0]);
      if (cell.type === 'cityhall' && cell.worker) btns.push(['街の名前', () => this.nameTown(), true]);
    }
    btns.push(['移動', () => { this.mode = 'move'; }, true]);
    btns.push(['撤去', () => this.askRemove(cell), true]);
    btns.push(['とじる', () => { this.selected = null; }, true]);
    const bw = 92;
    btns.forEach(([label, act, enabled], i) => {
      ui.button(ctx, { x: W - 12 - (btns.length - i) * (bw + 6), y: 606, w: bw, h: 84 }, label, act, { size: 18, enabled, fill: label === '撤去' ? '#7a3a3a' : label === 'とじる' ? '#3d3552' : '#5a4a80' });
    });
  }

  // 家の持ち主・店の店員をえらぶ（IDKが増えてもページで見られる）
  drawIdkChooser(ctx) {
    const st = this.game.state;
    const cell = this.selected;
    const owner = this.chooser === 'owner';
    ui.block(ctx);
    const p = { x: 140, y: 80, w: 1000, h: 570 };
    panel(ctx, p);
    text(ctx, `${BUILDING_BY_ID[cell.type].name}の${owner ? '持ち主' : '店員'}をえらぶ`, W / 2, p.y + 36, { size: 26, align: 'center' });
    text(ctx, owner ? '住む家は1体につき1軒。ほかの家に住んでいれば、引っ越します。' : '働く店は1体につき1軒。どの店でも働けますが、相性で速さが変わります（得意1.0・普通0.7・苦手0.4）。', W / 2, p.y + 70, { size: 16, align: 'center', bold: false, color: '#c9c0da' });
    const ids = ownedIds(st);
    const pages = Math.max(1, Math.ceil(ids.length / CHOOSER_PER_PAGE));
    const cur = owner ? cell.owner : cell.worker;
    ids.slice(this.chooserPage * CHOOSER_PER_PAGE, (this.chooserPage + 1) * CHOOSER_PER_PAGE).forEach((id, i) => {
      const y = IDK_BY_ID[id];
      const r = { x: p.x + 30 + (i % 5) * 190, y: p.y + 92 + Math.floor(i / 5) * 178, w: 180, h: 168 };
      const place = owner ? homeOf(st, id) : jobOf(st, id);
      const here = cur === id;
      const aff = owner ? null : affinityOf(id, cell.type);
      const good = aff === 'good';
      panel(ctx, r, { fill: here ? '#3d5048' : '#463c60', stroke: here ? '#ffd35c' : good ? '#6fd08c' : 'rgba(255,255,255,0.25)' });
      drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: y.color, x: r.x + r.w / 2, y: r.y + 50, r: 34 });
      text(ctx, y.name, r.x + r.w / 2, r.y + 100, { size: 17, align: 'center', maxW: r.w - 8 });
      text(ctx, owner ? `好み: ${y.wish.text}` : `相性: ${AFFINITY_NAMES[aff]}（速さ×${T.affinity[aff]}）`, r.x + r.w / 2, r.y + 124, { size: 12, align: 'center', bold: false, color: good ? '#6fd08c' : aff === 'bad' ? '#ff9a8a' : '#ffd35c', maxW: r.w - 8 });
      text(ctx, here ? (owner ? 'ここに住んでいる' : 'ここで働いている') : place ? `いまは${BUILDING_BY_ID[place.type].name}` : owner ? '家なし' : '働いていない', r.x + r.w / 2, r.y + 146, { size: 12, align: 'center', bold: false, color: '#c9c0da', maxW: r.w - 8 });
      ui.hit(r, () => this.assign(cell, id), `${owner ? '持ち主' : '店員'}:${id}`);
    });
    if (pages > 1) {
      ui.button(ctx, { x: p.x + 30, y: p.y + 494, w: 110, h: 56 }, '◀', () => { this.chooserPage = (this.chooserPage + pages - 1) % pages; }, { size: 22 });
      text(ctx, `${this.chooserPage + 1}/${pages}`, p.x + 180, p.y + 522, { size: 18, align: 'center' });
      ui.button(ctx, { x: p.x + 220, y: p.y + 494, w: 110, h: 56 }, '▶', () => { this.chooserPage = (this.chooserPage + 1) % pages; }, { size: 22 });
    }
    ui.button(ctx, { x: p.x + 420, y: p.y + 494, w: 260, h: 56 }, owner ? '持ち主なしにする' : '店員なしにする', () => this.assign(cell, null), { size: 20, enabled: !!cur, id: 'なしにする' });
    ui.button(ctx, { x: p.x + 700, y: p.y + 494, w: 260, h: 56 }, 'やめる', () => { this.chooser = null; }, { size: 20 });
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
