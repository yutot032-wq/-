// 家・店の中（壁を取り払った横からの断面図）。画面下に持ち主の名前と顔。
// 持ち主は好みの家具を時間とともに自分で置いていく。プレイヤーは家具を贈れる。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { FURNITURE, FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS } from '../../data/furniture.js';
import { ACTIVE_NAMES, isAwake, timeOfDay, idkName } from '../state.js';
import { canGift, furnitureOf, production, tickTown, wishOk } from '../townLogic.js';
import { SKY, drawItem, drawIdk, drawOrb, getImage, panel, rr, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const ROOM = { x: 190, y: 90, w: 900, h: 440 };
const FLOOR = ROOM.y + ROOM.h - 70;
const FLOOR_X = [330, 450, 570, 690, 810]; // 床の置き場（部屋の左端からの位置）
const WALL_X = [90, 250, 640, 800]; // 壁の置き場

// 家具を1つ描く。(cx, bottom) は足元の中心。scale で大きさを変える。
function drawFurniture(ctx, id, cx, bottom, scale = 1) {
  const f = FURNITURE_BY_ID[id];
  const w = f.w * scale;
  const h = f.h * scale;
  const img = getImage(`assets/furniture/${id}.png`);
  if (img) { ctx.drawImage(img, cx - w / 2, bottom - h, w, h); return; }
  rr(ctx, cx - w / 2, bottom - h, w, h, Math.min(8, h / 3));
  ctx.fillStyle = f.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (h * 1 >= 26 && w >= 40) text(ctx, f.name.slice(0, Math.max(1, Math.floor(w / 16))), cx, bottom - h / 2, { size: Math.max(10, Math.round(13 * scale)), align: 'center', color: 'rgba(0,0,0,0.6)', bold: false, maxW: w - 4 });
}
function box(ctx, id, x, y, w, h, color) {
  const img = getImage(`assets/furniture/${id}.png`);
  if (img) { ctx.drawImage(img, x, y, w, h); return; }
  rr(ctx, x, y, w, h, 6);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export class InteriorScene {
  // args: { uid }（街の建物）
  constructor(game, { uid }) {
    this.game = game;
    this.cell = game.state.town.cells.find((c) => c.uid === uid);
    this.t = 0;
    this.speechT = 0;
    this.line = '';
    this.lineIndex = 0;
    this.gifting = false;
    this.page = 0;
    tickTown(game.state);
  }
  update(dt) {
    this.t += dt;
    if (this.speechT > 0) this.speechT -= dt;
  }
  gift(id) {
    const st = this.game.state;
    const f = FURNITURE_BY_ID[id];
    if (st.orbs < f.cost || !canGift(this.cell, id)) return;
    st.orbs -= f.cost;
    (this.cell.gifts ??= []).push(id);
    this.gifting = false;
    const owner = this.cell.owner ? idkName(st, this.cell.owner) : null;
    this.game.toast(owner ? `${owner}に「${f.name}」を贈った。さっそく置いてくれた` : `「${f.name}」を置いた`);
    this.game.sfx('get');
    this.game.save();
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const cell = this.cell;
    const def = BUILDING_BY_ID[cell.type];
    const tod = timeOfDay();
    const night = tod === 'night';
    const owner = cell.owner ? IDK_BY_ID[cell.owner] : null;
    const awake = owner ? isAwake(owner, tod) : false;

    ctx.fillStyle = '#17121f';
    ctx.fillRect(0, 0, W, H);
    // 断面: 屋根、壁、床
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(ROOM.x - 40, ROOM.y);
    ctx.lineTo(W / 2, ROOM.y - 28);
    ctx.lineTo(ROOM.x + ROOM.w + 40, ROOM.y);
    ctx.fill();
    const old = cell.type === 'old_house';
    ctx.fillStyle = old ? '#7a6a52' : '#8a7c6c'; // 白いキャラクターが埋もれない、中間の色の壁
    ctx.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h);
    ctx.fillStyle = old ? '#5a6a3a' : '#6a5038';
    ctx.fillRect(ROOM.x, FLOOR, ROOM.w, ROOM.y + ROOM.h - FLOOR);
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(ROOM.x - 14, ROOM.y, 14, ROOM.h);
    ctx.fillRect(ROOM.x + ROOM.w, ROOM.y, 14, ROOM.h);
    ctx.fillRect(ROOM.x - 14, ROOM.y + ROOM.h, ROOM.w + 28, 14);
    // 窓（外の空）
    const win = { x: ROOM.x + 380, y: ROOM.y + 70, w: 150, h: 120 };
    const g = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
    g.addColorStop(0, SKY[tod][0]);
    g.addColorStop(1, SKY[tod][2]);
    ctx.fillStyle = g;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 8;
    ctx.strokeRect(win.x, win.y, win.w, win.h);
    ctx.beginPath();
    ctx.moveTo(win.x + win.w / 2, win.y);
    ctx.lineTo(win.x + win.w / 2, win.y + win.h);
    ctx.stroke();
    // 寝床（はじめからある）
    box(ctx, 'bed', ROOM.x + 40, FLOOR - 60, 240, 60, '#9a7a9a');
    box(ctx, 'pillow', ROOM.x + 50, FLOOR - 80, 60, 26, '#f4efe6');
    // 家具（持ち主が自分で置いたもの＋贈られたもの）
    const furn = furnitureOf(cell);
    furn.wall.forEach((it, i) => drawFurniture(ctx, it.id, ROOM.x + WALL_X[i], ROOM.y + 190));
    furn.floor.forEach((it, i) => drawFurniture(ctx, it.id, ROOM.x + FLOOR_X[i], FLOOR));
    if (def.kind === 'shop') {
      // 店は、売り物が棚に並ぶ
      const p = production(cell);
      for (let i = 0; i < Math.min(cell.stock, 5); i++) drawItem(ctx, p.id, ROOM.x + 600 + i * 54, ROOM.y + 250, 20);
    }
    // 明かり
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(W / 2 - 2, ROOM.y, 4, 40);
    ctx.fillStyle = night && awake ? '#ffd35c' : '#8a8478';
    ctx.beginPath();
    ctx.arc(W / 2, ROOM.y + 48, 14, 0, Math.PI * 2);
    ctx.fill();

    // 持ち主
    if (owner) {
      const name = idkName(st, owner.id);
      const form = st.idk[owner.id].form;
      if (awake) {
        const x = W / 2 + Math.sin(this.t * 0.7) * 120;
        const y = FLOOR - 52 - Math.abs(Math.sin(this.t * 4)) * 4;
        drawIdk(ctx, { id: owner.id, form, name, color: owner.color, x, y, r: 52, facing: Math.cos(this.t * 0.7) >= 0 ? 1 : -1 });
        if (!this.gifting) ui.hit({ x: x - 60, y: y - 60, w: 120, h: 120 }, () => {
          this.line = owner.lines[this.lineIndex++ % owner.lines.length];
          this.speechT = 3.5;
        }, '持ち主');
        if (this.speechT > 0) {
          const r = { x: Math.min(W - 420, Math.max(20, x - 190)), y: y - 180, w: 400, h: 96 };
          panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
          wrapText(ctx, this.line, r.x + 18, r.y + 30, r.w - 36, 30, { size: 20, color: '#1d1826' });
        }
      } else {
        // 寝ている: ゆっくり伸び縮みする
        const s = 1 + Math.sin(this.t * 1.6) * 0.05;
        ctx.save();
        ctx.translate(ROOM.x + 170, FLOOR - 78);
        ctx.scale(1 + (s - 1) * 0.5, s);
        drawIdk(ctx, { id: owner.id, form, name, color: owner.color, x: 0, y: 0, r: 46, facing: 1 });
        ctx.restore();
        box(ctx, 'blanket', ROOM.x + 120, FLOOR - 62, 160, 44, '#7a8ac0');
        text(ctx, 'Z z z', ROOM.x + 250, FLOOR - 150 + Math.sin(this.t * 2) * 6, { size: 30, color: '#9fb0e0' });
      }
    } else {
      text(ctx, '（だれも住んでいない）', W / 2, FLOOR - 120, { size: 26, align: 'center', color: '#8a7a68' });
    }
    if (night && !(owner && awake)) {
      ctx.fillStyle = 'rgba(10,10,50,0.45)';
      ctx.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h);
    }

    drawHeader(ctx, game, def.name, { back: { label: '街へ', act: () => game.go('town') } });

    // 画面下: 持ち主の名前と顔
    const bar = { x: 0, y: 580, w: W, h: 140 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.95)', radius: 0, stroke: null });
    if (owner) {
      drawIdk(ctx, { id: owner.id, form: st.idk[owner.id].form, name: idkName(st, owner.id), color: owner.color, x: 90, y: 650, r: 46 });
      text(ctx, `持ち主: ${idkName(st, owner.id)}`, 160, 618, { size: 28 });
      text(ctx, awake ? 'いまは起きている' : 'いまは寝ている', 160, 656, { size: 20, color: awake ? '#ffd35c' : '#9fb0e0' });
      text(ctx, `活動する時間: ${ACTIVE_NAMES[owner.active]}　好物: ${ITEM_BY_ID[owner.food].name}`, 160, 690, { size: 17, bold: false, color: '#c9c0da' });
      const good = wishOk(st, cell);
      const p = production(cell);
      text(ctx, good ? `機嫌: 良い♪（${owner.wish.text}）` : `機嫌: ふつう（住みたがる場所: ${owner.wish.text}）`, 560, 618, { size: 18, color: good ? '#ffd35c' : '#c9c0da', bold: false, maxW: 440 });
      text(ctx, `作っているもの: ${p.name}　${cell.stock}/${p.cap}`, 560, 652, { size: 19, color: '#bfeaff' });
      const own = furn.floor.concat(furn.wall).filter((it) => !it.gift).length;
      text(ctx, `自分で置いた家具 ${own}/${owner.likes.length}（${CONFIG.town.furnitureMinutes}分に1つ増える）`, 560, 686, { size: 15, bold: false, color: '#c9c0da', maxW: 440 });
    } else {
      text(ctx, '空き家', 40, 630, { size: 28 });
      text(ctx, '街の画面で「持ち主」をえらぶと、IDKが住みはじめます。', 40, 672, { size: 18, bold: false, color: '#c9c0da' });
    }
    ui.button(ctx, { x: W - 250, y: 606, w: 230, h: 88 }, '家具を贈る', () => { this.gifting = true; }, { size: 24, fill: '#5a4a80' });

    if (this.gifting) this.drawGift(ctx, furn);
  }

  // 家具をえらんで贈る
  drawGift(ctx, furn) {
    const st = this.game.state;
    ui.block(ctx);
    const p = { x: 60, y: 50, w: W - 120, h: H - 100 };
    panel(ctx, p);
    text(ctx, '贈る家具をえらぶ', p.x + 30, p.y + 38, { size: 26 });
    text(ctx, `床 ${furn.floor.length}/${FLOOR_SLOTS}　壁 ${furn.wall.length}/${WALL_SLOTS}`, p.x + 300, p.y + 38, { size: 18, color: '#c9c0da', bold: false });
    drawOrb(ctx, p.x + p.w - 280, p.y + 38, 11);
    text(ctx, `${st.orbs}`, p.x + p.w - 262, p.y + 38, { size: 22, color: '#bfeaff' });
    const per = 18;
    const pages = Math.ceil(FURNITURE.length / per);
    FURNITURE.slice(this.page * per, (this.page + 1) * per).forEach((f, i) => {
      const r = { x: p.x + 30 + (i % 6) * 184, y: p.y + 70 + Math.floor(i / 6) * 150, w: 176, h: 140 };
      const ok = st.orbs >= f.cost && canGift(this.cell, f.id);
      panel(ctx, r, { fill: ok ? '#463c60' : '#2a2438' });
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.45;
      const sc = Math.min(1, 120 / f.w, 60 / f.h);
      drawFurniture(ctx, f.id, r.x + r.w / 2, r.y + 78, sc);
      text(ctx, f.name, r.x + r.w / 2, r.y + 100, { size: 15, align: 'center', maxW: r.w - 8 });
      text(ctx, `${f.place === 'floor' ? '床' : '壁'}・霊玉 ${f.cost}`, r.x + r.w / 2, r.y + 122, { size: 14, align: 'center', bold: false, color: '#bfeaff' });
      ctx.restore();
      if (ok) ui.hit(r, () => this.gift(f.id), `家具:${f.id}`);
    });
    ui.button(ctx, { x: p.x + 30, y: p.y + p.h - 74, w: 160, h: 56 }, '◀ 前へ', () => { this.page = (this.page + pages - 1) % pages; }, { size: 20 });
    text(ctx, `${this.page + 1} / ${pages}`, p.x + 250, p.y + p.h - 46, { size: 20, align: 'center' });
    ui.button(ctx, { x: p.x + 310, y: p.y + p.h - 74, w: 160, h: 56 }, '次へ ▶', () => { this.page = (this.page + 1) % pages; }, { size: 20 });
    ui.button(ctx, { x: p.x + p.w - 230, y: p.y + p.h - 74, w: 200, h: 56 }, 'やめる', () => { this.gifting = false; }, { size: 20 });
  }
}
