// 家・店の中（壁を取り払った横からの断面図）。のぞくと、その時間の行動（寝ている・働いている・食事中・留守）が見える。
// 家: IDKが住む。寝床と生活の家具。画面下は「持ち主」。家具は住んだ日数で少しずつ増え、贈ることもできる。
// 店: IDKが働く。寝床は無く、店の種類ごとの設備。画面下は「店員」。食事の時間には客が来る。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { FURNITURE, FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS, SHOP_FIXTURES } from '../../data/furniture.js';
import { ACTIVITY_NAMES, AFFINITY_NAMES } from '../../data/schedule.js';
import { timeOfDay, idkName, ownedIds } from '../state.js';
import { activityAt, activityOf, affinityOf, giftBlock, daysLived, furnitureOf, hangoutOf, holidayText, lifeText, isHouse, jobOf, lunchShopOf, mood, production, productionRate, tickTown, townFacts } from '../townLogic.js';
import { SKY, drawItem, drawIdk, drawOrb, getImage, panel, rr, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const ROOM = { x: 190, y: 90, w: 900, h: 440 };
const FLOOR = ROOM.y + ROOM.h - 70;
const FLOOR_X = [320, 397, 474, 551, 628, 705, 782, 859]; // 家の床の置き場（部屋の左端からの位置）
const WALL_X = [90, 250, 640, 800]; // 家の壁の置き場
const FIXTURE_X = { back: 150, mid: 450, side: 760 }; // 店の設備の位置

// 家具・設備を1つ描く。(cx, bottom) は足元の中心。
function drawThing(ctx, id, f, cx, bottom, scale = 1) {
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
  if (h >= 26 && w >= 40) text(ctx, f.name.slice(0, Math.max(1, Math.floor(w / 16))), cx, bottom - h / 2, { size: Math.max(10, Math.round(13 * scale)), align: 'center', color: 'rgba(0,0,0,0.6)', bold: false, maxW: w - 4 });
}

export class InteriorScene {
  // args: { uid }（街の建物）
  constructor(game, { uid }) {
    this.game = game;
    this.cell = game.state.town.cells.find((c) => c.uid === uid);
    this.house = isHouse(this.cell);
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
    if (st.orbs < f.cost || giftBlock(st, this.cell, id)) return;
    st.orbs -= f.cost;
    (this.cell.gifts ??= []).push(id);
    this.gifting = false;
    const owner = this.cell.owner ? idkName(st, this.cell.owner) : null;
    this.game.toast(owner ? `${owner}に「${f.name}」を贈った。さっそく置いてくれた` : `「${f.name}」を置いた`);
    this.game.sfx('get');
    this.game.save();
  }
  // 話しかけられる相手を描く
  person(ctx, id, x, y, r, facing = 1) {
    const st = this.game.state;
    const d = IDK_BY_ID[id];
    drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: d.color, x, y, r, facing });
    if (!this.gifting) ui.hit({ x: x - r, y: y - r, w: r * 2, h: r * 2 }, () => {
      this.line = d.lines[this.lineIndex++ % d.lines.length];
      this.speechT = 3.5;
      this.speechX = x;
      this.speechY = y - r;
    }, `話す:${id}`);
  }

  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const cell = this.cell;
    const def = BUILDING_BY_ID[cell.type];
    const tod = timeOfDay();
    const night = tod === 'night';
    if (!this.facts || this.t - this.factsT >= 1) {
      // 街のようすと食事に来ている客は、1秒に1回だけ調べる
      this.facts = townFacts(st);
      this.factsT = this.t;
      const now = new Date();
      this.guests = BUILDING_BY_ID[cell.type].food ? ownedIds(st).filter((id) => activityAt(id, !!this.facts.jobBy[id], now) === 'lunch' && lunchShopOf(st, id, this.facts) === cell) : [];
    }
    const facts = this.facts;
    const who = this.house ? cell.owner : cell.worker;
    const act = who ? activityOf(st, who) : null;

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
    ctx.fillStyle = old ? '#7a6a52' : this.house ? '#8a7c6c' : '#7c8088'; // 白いキャラクターが埋もれない、中間の色の壁
    ctx.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h);
    ctx.fillStyle = old ? '#5a6a3a' : this.house ? '#6a5038' : '#5a5a60';
    ctx.fillRect(ROOM.x, FLOOR, ROOM.w, ROOM.y + ROOM.h - FLOOR);
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(ROOM.x - 14, ROOM.y, 14, ROOM.h);
    ctx.fillRect(ROOM.x + ROOM.w, ROOM.y, 14, ROOM.h);
    ctx.fillRect(ROOM.x - 14, ROOM.y + ROOM.h, ROOM.w + 28, 14);
    // 窓（外の空）
    const win = { x: ROOM.x + 380, y: ROOM.y + 60, w: 150, h: 110 };
    const g = ctx.createLinearGradient(0, win.y, 0, win.y + win.h);
    g.addColorStop(0, SKY[tod][0]);
    g.addColorStop(1, SKY[tod][2]);
    ctx.fillStyle = g;
    ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 8;
    ctx.strokeRect(win.x, win.y, win.w, win.h);

    let here = false; // 持ち主・店員が、いまこの建物の中にいるか
    let status = '';
    if (this.house) {
      // ---- 家: 寝床と生活の家具 ----
      drawThing(ctx, 'bed', { name: '寝床', w: 240, h: 60, color: '#9a7a9a' }, ROOM.x + 160, FLOOR);
      drawThing(ctx, 'pillow', { name: '', w: 60, h: 26, color: '#f4efe6' }, ROOM.x + 80, FLOOR - 54);
      const furn = furnitureOf(cell);
      furn.wall.forEach((it, i) => drawThing(ctx, it.id, FURNITURE_BY_ID[it.id], ROOM.x + WALL_X[i], ROOM.y + 190));
      furn.floor.forEach((it, i) => drawThing(ctx, it.id, FURNITURE_BY_ID[it.id], ROOM.x + FLOOR_X[i], FLOOR));
      if (who) {
        const d = IDK_BY_ID[who];
        const job = jobOf(st, who);
        if (act === 'sleep') {
          here = true;
          status = '寝ている';
          // 寝ている: ゆっくり伸び縮みする
          const s = 1 + Math.sin(this.t * 1.6) * 0.05;
          ctx.save();
          ctx.translate(ROOM.x + 170, FLOOR - 78);
          ctx.scale(1 + (s - 1) * 0.5, s);
          drawIdk(ctx, { id: who, form: st.idk[who].form, name: idkName(st, who), color: d.color, x: 0, y: 0, r: 46, facing: 1 });
          ctx.restore();
          drawThing(ctx, 'blanket', { name: '', w: 160, h: 44, color: '#7a8ac0' }, ROOM.x + 200, FLOOR - 18);
          text(ctx, 'Z z z', ROOM.x + 250, FLOOR - 150 + Math.sin(this.t * 2) * 6, { size: 30, color: '#cfd8f0', outline: true });
        } else if (act === 'work') status = `留守（${BUILDING_BY_ID[job.type].name}で働いている）`;
        else if (act === 'lunch' && lunchShopOf(st, who, facts)) status = `留守（${BUILDING_BY_ID[lunchShopOf(st, who, facts).type].name}で食事中）`;
        else if (act !== 'lunch' && hangoutOf(st, who, facts)) status = `留守（${d.hangout.text}へ出かけている）`;
        else {
          here = true;
          status = act === 'lunch' ? '家で食事中' : act === 'holiday' ? '休日。家でのんびりしている' : '家でくつろいでいる';
          const x = W / 2 + Math.sin(this.t * 0.7) * 120;
          this.person(ctx, who, x, FLOOR - 52 - Math.abs(Math.sin(this.t * 4)) * 4, 52, Math.cos(this.t * 0.7) >= 0 ? 1 : -1);
        }
        if (!here) text(ctx, '（留守）', W / 2, FLOOR - 110, { size: 28, align: 'center', color: 'rgba(255,255,255,0.5)' });
      } else text(ctx, '（だれも住んでいない）', W / 2, FLOOR - 120, { size: 26, align: 'center', color: 'rgba(255,255,255,0.5)' });
    } else {
      // ---- 店: 種類ごとの設備（寝床は無い） ----
      for (const id of def.interior) {
        const f = SHOP_FIXTURES[id];
        drawThing(ctx, id, f, ROOM.x + FIXTURE_X[f.place], FLOOR);
      }
      const p = production(cell);
      if (p) for (let i = 0; i < cell.stock; i++) drawItem(ctx, p.id, ROOM.x + 350 + (i % 8) * 28, FLOOR - 96 - Math.floor(i / 8) * 28, 12);
      if (who) {
        if (act === 'work') {
          here = true;
          status = '働いている';
          // カウンターの中で、せっせと作る
          this.person(ctx, who, ROOM.x + 450 + Math.sin(this.t * 1.3) * 40, FLOOR - 118 - Math.abs(Math.sin(this.t * 6)) * 5, 46, Math.cos(this.t * 1.3) >= 0 ? 1 : -1);
          drawThing(ctx, 'counter', SHOP_FIXTURES.counter, ROOM.x + FIXTURE_X.mid, FLOOR);
        } else if (act === 'lunch') status = '昼休み（食事に出ている）';
        else if (act === 'holiday') status = `休日（${holidayText(who)}曜は休み）`;
        else if (act === 'sleep') status = '勤務時間外（家で寝ている）';
        else status = '勤務時間外';
        if (!here) text(ctx, '準備中', W / 2, FLOOR - 190, { size: 32, align: 'center', color: 'rgba(255,255,255,0.55)' });
      } else text(ctx, '閉店中（店員がいない）', W / 2, FLOOR - 190, { size: 28, align: 'center', color: '#ff9a8a' });
      // 食事に来ている客
      if (def.food) {
        this.guests.slice(0, 4).forEach((id, i) => {
          const x = ROOM.x + 660 + i * 62;
          this.person(ctx, id, x, FLOOR - 40 - Math.abs(Math.sin(this.t * 3 + i)) * 3, 30, -1);
          text(ctx, 'もぐもぐ', x, FLOOR - 86, { size: 13, align: 'center', color: '#fff6d8', outline: true });
        });
      }
    }
    // 明かり
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(W / 2 - 2, ROOM.y, 4, 34);
    ctx.fillStyle = night && here && act !== 'sleep' ? '#ffd35c' : '#6a6458';
    ctx.beginPath();
    ctx.arc(W / 2, ROOM.y + 42, 13, 0, Math.PI * 2);
    ctx.fill();
    if (night && !(here && act !== 'sleep')) {
      ctx.fillStyle = 'rgba(10,10,50,0.4)';
      ctx.fillRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h);
    }
    if (this.speechT > 0) {
      const r = { x: Math.min(W - 420, Math.max(20, this.speechX - 190)), y: Math.max(70, this.speechY - 110), w: 400, h: 96 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
      wrapText(ctx, this.line, r.x + 18, r.y + 30, r.w - 36, 30, { size: 20, color: '#1d1826' });
    }

    drawHeader(ctx, game, def.name, { back: { label: '街へ', act: () => game.go('town') } });

    // 画面下: 家は「持ち主」、店は「店員」
    const bar = { x: 0, y: 580, w: W, h: 140 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.95)', radius: 0, stroke: null });
    const role = this.house ? '持ち主' : '店員';
    if (who) {
      const d = IDK_BY_ID[who];
      const m = mood(st, who, facts);
      drawIdk(ctx, { id: who, form: st.idk[who].form, name: idkName(st, who), color: d.color, x: 76, y: 650, r: 44 });
      text(ctx, `${role}: ${idkName(st, who)}`, 136, 606, { size: 24, maxW: 330 });
      text(ctx, `いま: ${ACTIVITY_NAMES[act]}（${status}）`, 136, 636, { size: 15, color: '#ffd35c', maxW: 340 });
      text(ctx, lifeText(who), 136, 662, { size: 13, bold: false, color: '#c9c0da', maxW: 350 });
      text(ctx, `休日 ${holidayText(who)}曜　好物 ${ITEM_BY_ID[d.food].name}`, 136, 684, { size: 13, bold: false, color: '#c9c0da', maxW: 340 });
      if (this.house) text(ctx, `住んで${daysLived(cell)}日（${CONFIG.town.furnitureDays}日ごとに好みの家具が1つ増える）`, 136, 706, { size: 12, bold: false, color: '#c9c0da', maxW: 340 });
      else {
        const p = production(cell);
        if (p) text(ctx, `${p.name} ${cell.stock}/${p.cap}（相性: ${AFFINITY_NAMES[affinityOf(who, cell.type)]}・速さ×${productionRate(st, cell, facts).toFixed(2)}）`, 136, 706, { size: 13, color: '#bfeaff', maxW: 350 });
        else text(ctx, def.effect, 136, 706, { size: 13, color: '#bfeaff', maxW: 350 });
      }
      // 機嫌（生産の速さだけに影響する）
      text(ctx, `機嫌 ${m.level} / ${m.max}（良いほど仕事が速い。戦いには関係しない）`, 500, 604, { size: 16, color: '#ffd35c' });
      m.items.forEach((it, i) => {
        text(ctx, `${it.ok ? '○' : '・'} ${it.label}`, 500 + (i % 3) * 194, 632 + Math.floor(i / 3) * 27, { size: 12, bold: false, color: it.ok ? '#f4efe6' : '#8a84a0', maxW: 188 });
      });
    } else {
      text(ctx, this.house ? '空き家' : '閉店中', 40, 630, { size: 28 });
      text(ctx, `街の画面で「${role}」をえらぶと、IDKが${this.house ? '住みはじめます' : '働きはじめます'}。`, 40, 672, { size: 18, bold: false, color: '#c9c0da' });
    }
    if (this.house) ui.button(ctx, { x: W - 200, y: 606, w: 184, h: 88 }, '家具を贈る', () => { this.gifting = true; }, { size: 22, fill: '#5a4a80' });
    if (this.gifting) this.drawGift(ctx, furnitureOf(cell));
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
      const why = giftBlock(st, this.cell, f.id);
      const ok = st.orbs >= f.cost && !why;
      const liked = this.cell.owner && IDK_BY_ID[this.cell.owner].likes.includes(f.id);
      panel(ctx, r, { fill: ok ? '#463c60' : '#2a2438' });
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.45;
      drawThing(ctx, f.id, f, r.x + r.w / 2, r.y + 78, Math.min(1, 120 / f.w, 60 / f.h));
      text(ctx, f.name, r.x + r.w / 2, r.y + 100, { size: 15, align: 'center', maxW: r.w - 8 });
      text(ctx, `${f.place === 'floor' ? '床' : '壁'}・霊玉 ${f.cost}`, r.x + r.w / 2, r.y + 122, { size: 14, align: 'center', bold: false, color: '#bfeaff' });
      ctx.restore();
      if (why) text(ctx, why, r.x + r.w / 2, r.y + 16, { size: 12, align: 'center', color: '#ff9a8a' });
      else if (liked) text(ctx, '好み！', r.x + r.w - 10, r.y + 16, { size: 13, align: 'right', color: '#ffd35c' });
      if (ok) ui.hit(r, () => this.gift(f.id), `家具:${f.id}`);
    });
    ui.button(ctx, { x: p.x + 30, y: p.y + p.h - 74, w: 160, h: 56 }, '◀ 前へ', () => { this.page = (this.page + pages - 1) % pages; }, { size: 20 });
    text(ctx, `${this.page + 1} / ${pages}`, p.x + 250, p.y + p.h - 46, { size: 20, align: 'center' });
    ui.button(ctx, { x: p.x + 310, y: p.y + p.h - 74, w: 160, h: 56 }, '次へ ▶', () => { this.page = (this.page + 1) % pages; }, { size: 20 });
    ui.button(ctx, { x: p.x + p.w - 230, y: p.y + p.h - 74, w: 200, h: 56 }, 'やめる', () => { this.gifting = false; }, { size: 20 });
  }
}
