// 家・店の中（壁を取り払った横からの断面図）。のぞくと、その時間の行動（寝ている・働いている・食事中・留守）が見える。
// 家: IDKが住む（1軒に3体まで）。住人ごとに部屋が分かれ、断面図に住人の数だけ部屋が並ぶ。画面下は住人全員の顔と名前。
//     家具は住人それぞれの好みで、自分の部屋に住んだ日数で少しずつ増える。贈った家具は、贈った相手の部屋に置く。
// 店: IDKが働く。寝床は無く、店の種類ごとの設備。画面下は「店員」。食事の時間には客が来る。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { FURNITURE, FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS, SHOP_FIXTURES } from '../../data/furniture.js';
import { ACTIVITY_NAMES, AFFINITY_NAMES } from '../../data/schedule.js';
import { timeOfDay, idkName, ownedIds } from '../state.js';
import { activityAt, affinityOf, giftBlock, daysLived, furnitureOf, hangoutOf, holidayText, lifeText, isHouse, lunchShopOf, mood, production, productionRate, roomOf, tickTown, townFacts } from '../townLogic.js';
import { SKY, drawItem, drawIdk, drawOrb, getImage, panel, rr, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const ROOM = { x: 190, y: 90, w: 900, h: 440 };
const FLOOR = ROOM.y + ROOM.h - 70;
// 家の部屋の間取り（部屋の左端からの位置）。1部屋のときは広く、2〜3部屋のときは幅をつめた間取りを縮めて並べる。
// L=間取りの幅 / bed=寝床の中心 / floor0, floorStep=床の置き場 / wall=壁の置き場 / win, winW=窓 / walk=歩きまわる中心
const narrow = (L) => ({ L, bed: 135, floor0: 285, floorStep: (L - 315) / (FLOOR_SLOTS - 1), wall: [45, 130, L - 150, L - 55], win: L / 2 - 55, winW: 110, walk: (L + 255) / 2 });
const ROOM_LAYOUT = [null, { L: 900, bed: 160, floor0: 320, floorStep: 77, wall: [90, 250, 640, 800], win: 380, winW: 150, walk: 450 }, narrow(600), narrow(500)];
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
    this.sel = null; // 家: 画面下でえらんでいる住人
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
    const room = roomOf(this.cell, this.sel);
    if (st.orbs < f.cost || giftBlock(st, room, id)) return;
    st.orbs -= f.cost;
    room.gifts.push(id);
    this.gifting = false;
    this.game.toast(`${idkName(st, room.id)}に「${f.name}」を贈った。さっそく部屋に置いてくれた`);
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
    const now = new Date();
    if (this.house && !roomOf(cell, this.sel)) this.sel = cell.residents[0]?.id || null;
    const who = this.house ? this.sel : cell.worker;
    const act = who ? activityAt(who, !!facts.jobBy[who], now) : null;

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
    let status = '';
    if (this.house) {
      // ---- 家: 住人の数だけ部屋が並ぶ（だれも住んでいなければ、空の1部屋） ----
      const rooms = cell.residents.length ? cell.residents : [null];
      this.states = {};
      rooms.forEach((room, i) => this.drawRoom(ctx, room, i, rooms.length, tod, now));
      status = who ? this.states[who].status : '';
    } else {
      let here = false; // 店員が、いまこの店の中にいるか
      // ---- 店: 内装の絵（assets/interior/{建物のid}.png）。無ければ、種類ごとの設備を仮の絵で置く（寝床は無い） ----
      const bg = getImage(`assets/interior/${cell.type}.png`);
      if (bg) {
        // 横幅を合わせ、はみ出す分は天井側を切る
        const sh = bg.width * (ROOM.h / ROOM.w);
        ctx.drawImage(bg, 0, bg.height - sh, bg.width, sh, ROOM.x, ROOM.y, ROOM.w, ROOM.h);
      } else {
        this.window(ctx, tod, ROOM.x + 380, 150, 110);
        for (const id of def.interior) {
          const f = SHOP_FIXTURES[id];
          drawThing(ctx, id, f, ROOM.x + FIXTURE_X[f.place], FLOOR);
        }
      }
      const p = production(cell);
      if (p) for (let i = 0; i < cell.stock; i++) drawItem(ctx, p.id, ROOM.x + 30 + i * 28, bg ? ROOM.y + ROOM.h - 20 : FLOOR - 96, 12);
      if (who) {
        if (act === 'work') {
          here = true;
          status = '働いている';
          // カウンターの中で、せっせと作る
          this.person(ctx, who, ROOM.x + (bg ? 250 : 450) + Math.sin(this.t * 1.3) * 40, FLOOR - (bg ? 40 : 118) - Math.abs(Math.sin(this.t * 6)) * 5, 46, Math.cos(this.t * 1.3) >= 0 ? 1 : -1);
          if (!bg) drawThing(ctx, 'counter', SHOP_FIXTURES.counter, ROOM.x + FIXTURE_X.mid, FLOOR);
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
      this.lamp(ctx, W / 2, ROOM.x, ROOM.w, night, here);
    }
    if (this.speechT > 0) {
      const r = { x: Math.min(W - 420, Math.max(20, this.speechX - 190)), y: Math.max(70, this.speechY - 110), w: 400, h: 96 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
      wrapText(ctx, this.line, r.x + 18, r.y + 30, r.w - 36, 30, { size: 20, color: '#1d1826' });
    }

    drawHeader(ctx, game, def.name, { back: { label: '街へ', act: () => game.go('town') } });

    // 画面下: 家は住人全員の顔と名前、店は「店員」
    const bar = { x: 0, y: 580, w: W, h: 140 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.95)', radius: 0, stroke: null });
    if (this.house) this.drawResidents(ctx, status);
    else if (who) {
      const d = IDK_BY_ID[who];
      const m = mood(st, who, facts);
      drawIdk(ctx, { id: who, form: st.idk[who].form, name: idkName(st, who), color: d.color, x: 76, y: 650, r: 44 });
      text(ctx, `店員: ${idkName(st, who)}`, 136, 606, { size: 24, maxW: 330 });
      text(ctx, `いま: ${ACTIVITY_NAMES[act]}（${status}）`, 136, 636, { size: 15, color: '#ffd35c', maxW: 340 });
      text(ctx, lifeText(who), 136, 662, { size: 13, bold: false, color: '#c9c0da', maxW: 350 });
      text(ctx, `休日 ${holidayText(who)}曜　好物 ${ITEM_BY_ID[d.food].name}`, 136, 684, { size: 13, bold: false, color: '#c9c0da', maxW: 340 });
      const p = production(cell);
      if (p) text(ctx, `${p.name} ${cell.stock}/${p.cap}（相性: ${AFFINITY_NAMES[affinityOf(who, cell.type)]}・速さ×${productionRate(st, cell, facts).toFixed(2)}）`, 136, 706, { size: 13, color: '#bfeaff', maxW: 350 });
      else text(ctx, def.effect, 136, 706, { size: 13, color: '#bfeaff', maxW: 350 });
      // 機嫌（生産の速さだけに影響する）
      text(ctx, `機嫌 ${m.level} / ${m.max}（良いほど仕事が速い。戦いには関係しない）`, 500, 604, { size: 16, color: '#ffd35c' });
      m.items.forEach((it, i) => {
        text(ctx, `${it.ok ? '○' : '・'} ${it.label}`, 500 + (i % 4) * 190, 632 + Math.floor(i / 4) * 27, { size: 12, bold: false, color: it.ok ? '#f4efe6' : '#8a84a0', maxW: 184 });
      });
    } else {
      text(ctx, '閉店中', 40, 630, { size: 28 });
      text(ctx, '街の画面で「店員」をえらぶと、IDKが働きはじめます。', 40, 672, { size: 18, bold: false, color: '#c9c0da' });
    }
    if (this.gifting) this.drawGift(ctx, furnitureOf(roomOf(cell, this.sel)));
  }

  // 窓（外の空）
  window(ctx, tod, x, w, h) {
    const y = ROOM.y + 60;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, SKY[tod][0]);
    g.addColorStop(1, SKY[tod][2]);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#5a4030';
    ctx.lineWidth = 8;
    ctx.strokeRect(x, y, w, h);
  }
  // 明かり。夜は、起きている者が中にいる部屋だけ明るい。
  lamp(ctx, cx, x0, w, night, awake) {
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(cx - 2, ROOM.y, 4, 34);
    ctx.fillStyle = night && awake ? '#ffd35c' : '#6a6458';
    ctx.beginPath();
    ctx.arc(cx, ROOM.y + 42, 13, 0, Math.PI * 2);
    ctx.fill();
    if (night && !awake) {
      ctx.fillStyle = 'rgba(10,10,50,0.4)';
      ctx.fillRect(x0, ROOM.y, w, ROOM.h);
    }
  }

  // 家の部屋を1つ描く。room は住人1体ぶんの記録（空き家なら null）。i 番目 / 全 n 部屋。
  drawRoom(ctx, room, i, n, tod, now) {
    const st = this.game.state;
    const facts = this.facts;
    const lay = ROOM_LAYOUT[n] || ROOM_LAYOUT[3];
    const rw = ROOM.w / n;
    const x0 = ROOM.x + i * rw;
    const s = rw / lay.L; // 間取りを部屋の幅に合わせて縮める
    const X = (lx) => x0 + lx * s;
    // 部屋の絵（assets/interior/room_*.png）。ふつうの家は2種類を部屋ごとに交互に使う。無ければ窓だけ描く。
    const bg = getImage(`assets/interior/room_${this.cell.type}${this.cell.type === 'house' && i % 2 ? '_b' : ''}.png`);
    if (bg) ctx.drawImage(bg, x0 + (i ? 5 : 0), ROOM.y, rw - (i ? 5 : 0), ROOM.h);
    else this.window(ctx, tod, X(lay.win), lay.winW * s, 110 * s);
    if (i) {
      ctx.fillStyle = '#5a4030'; // 部屋の仕切り
      ctx.fillRect(x0 - 5, ROOM.y, 10, ROOM.h);
    }
    drawThing(ctx, 'bed', { name: '寝床', w: 240, h: 60, color: '#9a7a9a' }, X(lay.bed), FLOOR, s);
    drawThing(ctx, 'pillow', { name: '', w: 60, h: 26, color: '#f4efe6' }, X(lay.bed - 80), FLOOR - 54 * s, s);
    if (!room) {
      text(ctx, '（だれも住んでいない）', x0 + rw / 2, FLOOR - 120, { size: 26, align: 'center', color: 'rgba(255,255,255,0.5)' });
      this.lamp(ctx, x0 + rw / 2, x0, rw, tod === 'night', false);
      return;
    }
    const id = room.id;
    const d = IDK_BY_ID[id];
    const furn = furnitureOf(room);
    furn.wall.forEach((it, k) => drawThing(ctx, it.id, FURNITURE_BY_ID[it.id], X(lay.wall[k]), FLOOR - 70 - 110 * s, s));
    furn.floor.forEach((it, k) => drawThing(ctx, it.id, FURNITURE_BY_ID[it.id], X(lay.floor0 + k * lay.floorStep), FLOOR, s));
    // 部屋をタップすると、その住人をえらぶ
    if (!this.gifting) ui.hit({ x: x0, y: ROOM.y, w: rw, h: ROOM.h }, () => { this.sel = id; }, `部屋:${id}`);

    const job = facts.jobBy[id];
    const act = activityAt(id, !!job, now);
    let here = false; // 住人が、いまこの部屋にいるか
    let status;
    if (act === 'sleep') {
      here = true;
      status = '寝ている';
      // 寝ている: ゆっくり伸び縮みする
      const b = 1 + Math.sin(this.t * 1.6 + i) * 0.05;
      ctx.save();
      ctx.translate(X(lay.bed + 10), FLOOR - 78 * s);
      ctx.scale(1 + (b - 1) * 0.5, b);
      drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: d.color, x: 0, y: 0, r: 46 * s, facing: 1 });
      ctx.restore();
      drawThing(ctx, 'blanket', { name: '', w: 160, h: 44, color: '#7a8ac0' }, X(lay.bed + 40), FLOOR - 18 * s, s);
      text(ctx, 'Z z z', X(lay.bed + 90), FLOOR - 150 * s + Math.sin(this.t * 2 + i) * 6, { size: Math.round(30 * Math.max(s, 0.6)), color: '#cfd8f0', outline: true });
    } else if (act === 'work') status = `留守（${BUILDING_BY_ID[job.type].name}で働いている）`;
    else if (act === 'lunch' && lunchShopOf(st, id, facts)) status = `留守（${BUILDING_BY_ID[lunchShopOf(st, id, facts).type].name}で食事中）`;
    else if (act !== 'lunch' && hangoutOf(st, id, facts)) status = `留守（${d.hangout.text}へ出かけている）`;
    else {
      here = true;
      status = act === 'lunch' ? '家で食事中' : act === 'holiday' ? '休日。家でのんびりしている' : '家でくつろいでいる';
      const ph = this.t * 0.7 + i * 2;
      this.person(ctx, id, X(lay.walk) + Math.sin(ph) * (lay.L - 330) * 0.4 * s, FLOOR - 52 * s - Math.abs(Math.sin(this.t * 4 + i)) * 4, 52 * s, Math.cos(ph) >= 0 ? 1 : -1);
    }
    if (!here) text(ctx, '（留守）', x0 + rw / 2, FLOOR - 110, { size: 28, align: 'center', color: 'rgba(255,255,255,0.5)' });
    this.states[id] = { act, status };
    this.lamp(ctx, x0 + rw / 2, x0, rw, tod === 'night', here && act !== 'sleep');
    // 表札（えらんでいる住人は金色）
    text(ctx, `${idkName(st, id)}の部屋`, x0 + rw / 2, ROOM.y + ROOM.h - 24, { size: 18, align: 'center', color: id === this.sel ? '#ffd35c' : '#f4efe6', outline: true, maxW: rw - 24 });
  }

  // 画面下（家）: 住人全員の顔と名前。タップでえらぶと、右にそのIDKのくわしい様子が出る。
  drawResidents(ctx, status) {
    const game = this.game;
    const st = game.state;
    const cell = this.cell;
    const max = CONFIG.town.houseMax;
    for (let i = 0; i < max; i++) {
      const room = cell.residents[i];
      const r = { x: 8 + i * 126, y: 588, w: 120, h: 124 };
      const on = room && room.id === this.sel;
      panel(ctx, r, { fill: on ? '#463c60' : '#2a2438', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.2)', radius: 10 });
      if (!room) {
        text(ctx, '空き', r.x + r.w / 2, r.y + r.h / 2, { size: 18, align: 'center', color: '#8a84a0', bold: false });
        continue;
      }
      const d = IDK_BY_ID[room.id];
      drawIdk(ctx, { id: room.id, form: st.idk[room.id].form, name: idkName(st, room.id), color: d.color, x: r.x + r.w / 2, y: r.y + 40, r: 28 });
      text(ctx, idkName(st, room.id), r.x + r.w / 2, r.y + 90, { size: 15, align: 'center', maxW: r.w - 8 });
      text(ctx, ACTIVITY_NAMES[this.states[room.id].act], r.x + r.w / 2, r.y + 110, { size: 12, align: 'center', bold: false, color: '#ffd35c', maxW: r.w - 8 });
      if (!this.gifting) ui.hit(r, () => { this.sel = room.id; game.sfx('tap'); }, `住人:${room.id}`);
    }
    const x = 396;
    const who = this.sel;
    if (!who) {
      text(ctx, '空き家', x, 630, { size: 28 });
      text(ctx, `街の画面で「住人」をえらぶと、IDKが住みはじめます（1軒に${max}体まで）。`, x, 672, { size: 18, bold: false, color: '#c9c0da', maxW: 860 });
      return;
    }
    const d = IDK_BY_ID[who];
    const room = roomOf(cell, who);
    const m = mood(st, who, this.facts);
    text(ctx, `${idkName(st, who)}　いま: ${ACTIVITY_NAMES[this.states[who].act]}（${status}）`, x, 604, { size: 17, maxW: 674 });
    text(ctx, `${lifeText(who)}　休日 ${holidayText(who)}曜　好物 ${ITEM_BY_ID[d.food].name}`, x, 628, { size: 12, bold: false, color: '#c9c0da', maxW: 674 });
    text(ctx, `この部屋に住んで${daysLived(room)}日（${CONFIG.town.furnitureDays}日ごとに好みの家具が1つ増える）　機嫌 ${m.level} / ${m.max}（良いほど仕事が速い）`, x, 651, { size: 13, color: '#ffd35c', maxW: 674 });
    m.items.forEach((it, i) => {
      text(ctx, `${it.ok ? '○' : '・'} ${it.label}`, x + (i % 4) * 170, 674 + Math.floor(i / 4) * 18, { size: 11, bold: false, color: it.ok ? '#f4efe6' : '#8a84a0', maxW: 164 });
    });
    ui.button(ctx, { x: W - 196, y: 606, w: 184, h: 88 }, '家具を贈る', () => { this.gifting = true; }, { size: 22, fill: '#5a4a80' });
  }

  // 家具をえらんで贈る
  drawGift(ctx, furn) {
    const st = this.game.state;
    ui.block(ctx);
    const p = { x: 60, y: 50, w: W - 120, h: H - 100 };
    panel(ctx, p);
    const room = roomOf(this.cell, this.sel);
    const likes = IDK_BY_ID[room.id].likes;
    text(ctx, `${idkName(st, room.id)}の部屋に贈る家具`, p.x + 30, p.y + 38, { size: 26, maxW: 420 });
    text(ctx, `床 ${furn.floor.length}/${FLOOR_SLOTS}　壁 ${furn.wall.length}/${WALL_SLOTS}`, p.x + 470, p.y + 38, { size: 18, color: '#c9c0da', bold: false });
    drawOrb(ctx, p.x + p.w - 280, p.y + 38, 11);
    text(ctx, `${st.orbs}`, p.x + p.w - 262, p.y + 38, { size: 22, color: '#bfeaff' });
    const per = 18;
    const pages = Math.ceil(FURNITURE.length / per);
    FURNITURE.slice(this.page * per, (this.page + 1) * per).forEach((f, i) => {
      const r = { x: p.x + 30 + (i % 6) * 184, y: p.y + 70 + Math.floor(i / 6) * 150, w: 176, h: 140 };
      const why = giftBlock(st, room, f.id);
      const ok = st.orbs >= f.cost && !why;
      const liked = likes.includes(f.id);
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
