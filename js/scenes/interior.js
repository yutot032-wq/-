// 家・店の中（壁を取り払った横からの断面図）。画面下に持ち主の名前と顔。
// 最小版は部屋1つ。持ち主が寝ているか起きているかで様子が変わる。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { YOKAI_BY_ID } from '../../data/yokai.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { ACTIVE_NAMES, isAwake, timeOfDay, yokaiName } from '../state.js';
import { production, tickTown, wishOk } from '../townLogic.js';
import { SKY, drawItem, drawYokai, getImage, panel, rr, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const ROOM = { x: 190, y: 90, w: 900, h: 440 };
const FLOOR = ROOM.y + ROOM.h - 70;

// 家具。assets/furniture/{id}.png があればそれを使う。
function furniture(ctx, id, x, y, w, h, color) {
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
    tickTown(game.state);
  }
  update(dt) {
    this.t += dt;
    if (this.speechT > 0) this.speechT -= dt;
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const cell = this.cell;
    const def = BUILDING_BY_ID[cell.type];
    const tod = timeOfDay();
    const night = tod === 'night';
    const owner = cell.owner ? YOKAI_BY_ID[cell.owner] : null;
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
    ctx.fillStyle = old ? '#c9b48a' : '#e8dcc0';
    ctx.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h);
    ctx.fillStyle = old ? '#8a9a5a' : '#b08a5a';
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
    // 家具
    furniture(ctx, 'bed', ROOM.x + 40, FLOOR - 60, 240, 60, '#9a7a9a');
    furniture(ctx, 'pillow', ROOM.x + 50, FLOOR - 80, 60, 26, '#f4efe6');
    if (def.kind === 'shop') {
      furniture(ctx, 'counter', ROOM.x + 560, FLOOR - 90, 300, 90, '#8a6a48');
      const p = production(cell);
      for (let i = 0; i < Math.min(cell.stock, 5); i++) drawItem(ctx, p.id, ROOM.x + 600 + i * 54, FLOOR - 116, 22);
      furniture(ctx, 'shelf', ROOM.x + 600, ROOM.y + 70, 240, 110, '#a8875f');
    } else {
      furniture(ctx, 'table', ROOM.x + 600, FLOOR - 56, 200, 56, '#8a6a48');
      furniture(ctx, 'shelf', ROOM.x + 640, ROOM.y + 80, 180, 100, '#a8875f');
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
      const name = yokaiName(st, owner.id);
      const form = st.yokai[owner.id].form;
      if (awake) {
        const x = W / 2 + Math.sin(this.t * 0.7) * 120;
        const y = FLOOR - 52 - Math.abs(Math.sin(this.t * 4)) * 4;
        drawYokai(ctx, { id: owner.id, form, name, color: owner.color, x, y, r: 52, facing: Math.cos(this.t * 0.7) >= 0 ? 1 : -1 });
        ui.hit({ x: x - 60, y: y - 60, w: 120, h: 120 }, () => {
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
        drawYokai(ctx, { id: owner.id, form, name, color: owner.color, x: 0, y: 0, r: 46, facing: 1 });
        ctx.restore();
        furniture(ctx, 'blanket', ROOM.x + 120, FLOOR - 62, 160, 44, '#7a8ac0');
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
      drawYokai(ctx, { id: owner.id, form: st.yokai[owner.id].form, name: yokaiName(st, owner.id), color: owner.color, x: 90, y: 650, r: 46 });
      text(ctx, `持ち主: ${yokaiName(st, owner.id)}`, 160, 618, { size: 28 });
      text(ctx, awake ? 'いまは起きている' : 'いまは寝ている', 160, 656, { size: 20, color: awake ? '#ffd35c' : '#9fb0e0' });
      text(ctx, `活動する時間: ${ACTIVE_NAMES[owner.active]}　好物: ${ITEM_BY_ID[owner.food].name}`, 160, 690, { size: 17, bold: false, color: '#c9c0da' });
      const good = wishOk(st, cell);
      const p = production(cell);
      text(ctx, good ? `機嫌: 良い♪（${owner.wish.text}）` : `機嫌: ふつう（住みたがる場所: ${owner.wish.text}）`, 640, 618, { size: 18, color: good ? '#ffd35c' : '#c9c0da', bold: false, maxW: 620 });
      text(ctx, `作っているもの: ${p.name}　${cell.stock}/${p.cap}`, 640, 656, { size: 20, color: '#bfeaff' });
    } else {
      text(ctx, '空き家', 40, 630, { size: 28 });
      text(ctx, '街の画面で「持ち主」をえらぶと、怪異が住みはじめます。', 40, 672, { size: 18, bold: false, color: '#c9c0da' });
    }
  }
}
