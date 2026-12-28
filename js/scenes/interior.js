import { drawSouvenir } from '../seasonArt.js';
import { FULL, W } from '../screen.js';
// 家・店の中。のぞくと、その時間の行動（寝ている・働いている・食事中・留守）が見える。
// 内装の絵の名前は、外観（assets/building）と同じ（data/buildings.js の img。shop_niku・house_normal など）。
// 店・施設: 内装の絵（1280×720）を画面いっぱいに出す。店員は左、客は右に立つ。
// 家: 部屋の絵（720×720）を、1部屋ずつ大きく出す。左右のボタン（か、横になぞる）で、となりの部屋へ送る。家具は別の絵として重ねる。
//     家具は住人それぞれの好みで、自分の部屋に住んだ日数で少しずつ増える。贈った家具は、贈った相手の部屋に置く。
// 店（品物を作る店）: 「この店で作っている物」「在庫」「次ができるまで」を、上に大きく出す。
// 画面下: 家は住人全員、店は店員の顔と名前。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { FURNITURE, FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS, SHOP_FIXTURES } from '../../data/furniture.js';
import { ACTIVITY_NAMES, AFFINITY_NAMES } from '../../data/schedule.js';
import { IDK_LINES, SHORT } from '../../data/text.js';
import { timeOfDay, idkName, ownedIds } from '../state.js';
import { activityAt, affinityOf, foodOf, giftBlock, daysLived, furnitureOf, hangoutOf, holidayText, lifeText, isHouse, lunchShopOf, mood, production, productionRate, roomOf, tickTown, townFacts, workerRate } from '../townLogic.js';
import { drawHuman, drawItem, drawIdk, drawOrb, getImage, panel, rr, text, wrapText } from '../draw.js';
import { tintedImage } from '../buildingArt.js';
import { ui, drawHeader } from '../ui.js';
import { giftCost, houseCap, stageOf, workersOf } from '../city.js';
import { HUMAN_RUMOR, MUSEUM } from '../../data/cityText.js';
import { HUMANS } from '../../data/enemies.js';
import { CITY } from '../../data/city.js';

const H = CONFIG.screen.h;
const STRIP = { x: 0, y: 668, w: 1280, h: 52 }; // 画面下の帯（顔と名前）
// 立ち位置と大きさ（絵の大きさに対する割合）
const FEET = 0.93; // 足元の高さ
const TALL = 0.3; // IDKの背の高さ（店）
const ROOM_TALL = 0.42; // 家の部屋での、住人の背の高さ（部屋を1つずつ大きく出すので、住人も大きく）
const SLIDE = 0.28; // となりの部屋へ送るときの、すべる長さ（秒）
const WORKER_X = 0.16; // 店員の横の位置
const GUEST_X = [[0.84], [0.74, 0.88], [0.7, 0.8, 0.9]]; // 客の横の位置（1体・2体・3体のとき）
const DIM = 0.1; // 室内を少し暗くして、白いIDKが埋もれないようにする
// 家の部屋の中の置き場（部屋の大きさに対する割合）
const BED_X = 0.24;
const FLOOR_X0 = 0.44; // 床の置き場（左端）と間隔
const FLOOR_STEP = 0.07;
const WALL_X = [0.1, 0.25, 0.75, 0.9];
const WALL_Y = 0.6;
const ROOM_FEET = 0.9;

// 家具・設備を1つ描く。(cx, bottom) は足元の中心。
function drawThing(ctx, id, f, cx, bottom, scale = 1) {
  const w = f.w * scale;
  const h = f.h * scale;
  const img = getImage(`assets/furniture/${id}.png`);
  if (img) { ctx.drawImage(img, cx - w / 2, bottom - h, w, h); return; }
  if (id.startsWith('ev_')) { drawSouvenir(ctx, id, cx, bottom, w, h); return; } // 行事の記念の家具は、コードで描く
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
    this.sel = null; // 家: えらんでいる住人
    this.gifting = false;
    this.detail = false; // くわしい様子（時間割・機嫌）の窓
    this.page = 0;
    this.draggable = this.house; // 家: 横になぞって、となりの部屋へ送る（タップは、指を離したとき）
    this.slideT = 0; // となりの部屋へすべっている途中（1 → 0）
    this.slideDir = 1;
    this.prevSel = null; // すべる前に見ていた部屋の住人
    this.dragX = 0;
    this.dragIdle = 0;
    this.shopInfo = null; // 店: 上に出している生産のようす { name, stock, cap, left }（動作確認用）
    if (this.house) this.sel = this.cell.residents[0]?.id || null;
    tickTown(game.state);
  }
  update(dt) {
    this.t += dt;
    if (this.speechT > 0) this.speechT -= dt;
    if (this.slideT > 0) this.slideT = Math.max(0, this.slideT - dt / SLIDE);
    if (this.dragX && (this.dragIdle += dt) > 0.3) this.dragX = 0; // なぞるのをやめたら、数え直す
  }
  // ---- 家: いま見ている部屋（0〜）。えらんでいる住人の部屋 ----
  get room() {
    return Math.max(0, this.cell.residents.findIndex((r) => r.id === this.sel));
  }
  // その住人の部屋を見せる（となりへ、すべって移る）
  showRoom(id) {
    const list = this.cell.residents;
    const to = list.findIndex((r) => r.id === id);
    if (to < 0 || id === this.sel) return;
    const from = this.room;
    this.prevSel = this.sel;
    // 端から端へ回るときも、押したボタンの向きにすべらせる
    this.slideDir = this.turnDir || (to > from ? 1 : -1);
    this.turnDir = 0;
    this.slideT = 1;
    this.sel = id;
    this.speechT = 0;
  }
  // 左右へ送る（dir = 1 で右どなり、-1 で左どなり。端まで行ったら、反対の端へ回る）
  turn(dir) {
    const list = this.cell.residents;
    if (list.length < 2 || this.slideT > 0) return;
    this.turnDir = dir;
    this.showRoom(list[(this.room + dir + list.length) % list.length].id);
    this.game.sfx('tap');
  }
  onDrag(dx) {
    if (!this.house || this.gifting || this.detail) return;
    this.dragIdle = 0;
    this.dragX += dx;
    if (Math.abs(this.dragX) > 70) { this.turn(this.dragX < 0 ? 1 : -1); this.dragX = 0; }
  }
  gift(id) {
    const st = this.game.state;
    const f = FURNITURE_BY_ID[id];
    const room = roomOf(this.cell, this.sel);
    const cost = giftCost(st, f);
    if (st.orbs < cost || giftBlock(st, room, id)) return;
    st.orbs -= cost;
    room.gifts.push(id);
    this.gifting = false;
    this.game.toast(`${idkName(st, room.id)}に「${f.name}」を贈った。さっそく部屋に置いてくれた`);
    this.game.sfx('get');
    this.game.save();
  }
  // 話しかけられる相手を描く。(x, feet) は足元、r は半径。
  // working: 店で働いている店員（タップすると「仕事」の台詞。それ以外は立ち話の台詞のどちらか）
  person(ctx, id, x, feet, r, facing = 1, working = false) {
    const st = this.game.state;
    const d = IDK_BY_ID[id];
    drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: d.color, x, y: feet - r * 1.3, r, facing, wide: true });
    if (!this.gifting && !this.detail && !this.quiet) ui.hit({ x: x - r, y: feet - r * 2.6, w: r * 2, h: r * 2.6 }, () => {
      const l = IDK_LINES[id];
      this.line = working ? l.work : l.chat[Math.floor(Math.random() * l.chat.length)];
      this.speechT = 3.5;
      this.speechX = x;
      this.speechY = feet - r * 2.6;
      if (this.house) this.sel = id;
    }, `話す:${id}`);
  }
  // 窓の色: 昼は水色。夕方・夜は、起きている者が中にいれば黄色、いなければ暗い（部屋も暗い）。
  mode(tod, awake) {
    return tod === 'night' ? (awake ? 'lit' : 'dark') : tod === 'evening' && awake ? 'lit' : 'day';
  }

  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const cell = this.cell;
    const def = BUILDING_BY_ID[cell.type];
    const tod = timeOfDay();
    if (!this.facts || this.t - this.factsT >= 1) {
      // 街のようすと食事に来ている客は、1秒に1回だけ調べる（生産も進める。「次ができるまで」が、見ている間も減っていく）
      tickTown(st);
      this.facts = townFacts(st);
      this.factsT = this.t;
      const at = new Date();
      const free = (id) => ['free', 'holiday'].includes(activityAt(id, !!this.facts.jobBy[id], at));
      this.guests = def.enter ? ownedIds(st).filter((id) => free(id) && hangoutOf(st, id, this.facts, at) === cell) : def.food ? ownedIds(st).filter((id) => !workersOf(cell).includes(id) && activityAt(id, !!this.facts.jobBy[id], at) === 'lunch' && lunchShopOf(st, id, this.facts) === cell) : [];
    }
    const now = new Date();
    if (this.house && !roomOf(cell, this.sel)) this.sel = cell.residents[0]?.id || null;
    const who = this.house ? this.sel : cell.worker;

    ctx.fillStyle = '#17121f';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    this.states = {};
    if (this.house) this.drawHouse(ctx, tod, now);
    else if (cell.type === 'museum') this.drawMuseum(ctx);
    else this.drawShop(ctx, tod, now);

    if (this.speechT > 0) {
      const r = { x: Math.min(W - 420, Math.max(20, this.speechX - 190)), y: Math.max(70, this.speechY - 106), w: 400, h: 96 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
      wrapText(ctx, this.line, r.x + 18, r.y + 30, r.w - 76, 30, { size: 20, color: '#1d1826' });
    }
    drawHeader(ctx, game, def.name, { back: { label: '街へ', act: () => game.go('town') } });
    this.drawStrip(ctx, who);
    // 右上のボタン
    if (who) ui.button(ctx, { x: W - 176, y: 72, w: 164, h: 62 }, 'くわしく', () => { this.detail = true; }, { size: 22 });
    if (this.house && who) ui.button(ctx, { x: W - 176, y: 142, w: 164, h: 62 }, '家具を贈る', () => { this.gifting = true; }, { size: 22, fill: '#5a4a80' });
    if (this.detail && who) this.drawDetail(ctx, who);
    if (this.gifting) this.drawGift(ctx, furnitureOf(roomOf(cell, this.sel)));
  }

  // 横に広い画面では、絵（16:9）は中央のまま、左右の余りを絵の端の色でなじませる（端の細い帯を引きのばす）
  blend(ctx, bg, x, y, w, h) {
    const l = x - FULL.x;
    const r = FULL.x + FULL.w - (x + w);
    const k = Math.max(1, Math.round(bg.width / 320));
    if (l > 0.5) ctx.drawImage(bg, 0, 0, k, bg.height, FULL.x, y, l + 1, h);
    if (r > 0.5) ctx.drawImage(bg, bg.width - k, 0, k, bg.height, x + w - 1, y, r + 1, h);
  }

  // ---- 店・施設: 絵を画面いっぱいに。店員は左、客は右 ----
  drawShop(ctx, tod, now) {
    const st = this.game.state;
    const cell = this.cell;
    const def = BUILDING_BY_ID[cell.type];
    const who = cell.worker;
    const act = who ? activityAt(who, true, now) : null;
    const here = act === 'work';
    const guests = this.guests.slice(0, 3);
    const m = this.mode(tod, here || guests.length > 0);
    // 新しい名前（外観と同じ）の絵が無いあいだだけ、以前の名前（建物のid）の絵を使う
    const bg = (def.interiorImg && tintedImage(`assets/interior/${def.interiorImg}.png`, m, 1280)) || tintedImage(`assets/interior/${def.img}.png`, m, 1280) || tintedImage(`assets/interior/${cell.type}.png`, m, 1280); // interiorImg … 中の絵を別の名前のものにするとき（data/buildings.js）
    const place = !!def.enter; // 学校・牧場の小屋: 店員はいない。遊びに来た仲間だけが見える
    if (bg) {
      ctx.drawImage(bg, 0, 0, W, H);
      this.blend(ctx, bg, 0, 0, W, H);
    }
    else {
      // 絵が無いときは、壁と床と、種類ごとの設備の仮の絵
      ctx.fillStyle = '#7c8088';
      ctx.fillRect(FULL.x, 0, FULL.w, H);
      ctx.fillStyle = '#5a5a60';
      ctx.fillRect(0, H * 0.78, W, H * 0.22);
    }
    // 設備（カウンターや棚など）は、背景の絵の上に別の絵として重ねる。奥のもの → 右手のもの → 手前のカウンター の順
    const fx = (def.interior || []).filter((id) => SHOP_FIXTURES[id]);
    const spot = { back: [0.6, 0.8, 1.25], side: [0.87, 0.9, 1.15], mid: [0.45, 0.925, 1.3] };
    for (const where of ['back', 'side', 'mid']) for (const id of fx) {
      const f = SHOP_FIXTURES[id];
      if (f.place !== where) continue;
      const [px, py, sc] = spot[where];
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; // 足元の影
      ctx.beginPath();
      ctx.ellipse(W * px, H * py - 4, f.w * sc * 0.52, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      drawThing(ctx, id, f, W * px, H * py, sc);
    }
    ctx.fillStyle = `rgba(0,0,0,${DIM})`;
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    const r = (H * TALL) / 2.6;
    const feet = H * FEET;
    let status = '閉店中（店員がいない）';
    if (who) {
      if (here) {
        status = '働いている';
        // 働いている間は、小さく動く
        this.person(ctx, who, W * WORKER_X + Math.sin(this.t * 1.3) * 14, feet - Math.abs(Math.sin(this.t * 5)) * 6, r, 1, true);
      } else if (act === 'lunch') status = '昼休み（食事に出ている）';
      else if (act === 'holiday') status = `休日（${holidayText(who)}曜は休み）`;
      else if (act === 'sleep') status = '勤務時間外（家で寝ている）';
      else status = '勤務時間外';
      this.states[who] = { act, status };
      // 建て替えた店: 2体目からの店員も、働いている間は店に立つ
      workersOf(cell).slice(1).forEach((id, k) => {
        if (activityAt(id, true, now) === 'work') this.person(ctx, id, W * (WORKER_X + 0.1 * (k + 1)) + Math.sin(this.t * 1.1 + k + 1) * 10, feet - Math.abs(Math.sin(this.t * 4.6 + k)) * 5, r * 0.94, 1, true);
      });
    }
    if (stageOf(cell) > 1) {
      // 2段階より上は、画面の隅に「2階あり」の印
      const tag = { x: 14, y: 72, w: 132, h: 40 };
      panel(ctx, tag, { fill: 'rgba(20,14,34,0.85)', stroke: '#ffd35c', radius: 8 });
      text(ctx, `${stageOf(cell)}階あり`, tag.x + tag.w / 2, tag.y + tag.h / 2 + 1, { size: 20, align: 'center', color: '#ffd35c' });
    }
    const noteY = production(cell) ? 98 : 110; // 品物を作る店は、下に生産の枠が出るので、少し上へ寄せる
    if (place) { if (!guests.length) text(ctx, SHORT.placeEmpty, W * 0.5, 110, { size: 30, align: 'center', color: '#f4efe6', outline: true }); }
    else if (!here) text(ctx, !who ? SHORT.shopNoWorker : act === 'lunch' ? SHORT.shopLunch : SHORT.shopClosed, W * 0.5, noteY, { size: 30, align: 'center', color: who ? '#f4efe6' : '#ff9a8a', outline: true });
    // 食事に来ている客
    guests.forEach((id, i) => {
      const x = W * GUEST_X[guests.length - 1][i];
      this.person(ctx, id, x, feet - Math.abs(Math.sin(this.t * 3 + i)) * 4, r, -1);
      text(ctx, place ? '♪' : 'もぐもぐ', x, feet - r * 2.75, { size: 18, align: 'center', color: '#fff6d8', outline: true });
    });
    // 品物を作る店: 「この店で作っている物」「在庫」「次ができるまで」を、上に大きく出す
    const p = production(cell);
    this.shopInfo = null;
    if (p) this.drawProduction(ctx, p, now);
  }
  drawProduction(ctx, p, now) {
    const st = this.game.state;
    const cell = this.cell;
    const crew = workersOf(cell);
    // いま働いている店員の速さの合計（残業の時間は、品物を増やさない。js/townLogic.js の tickTown と同じ決まり）
    const slow = crew.length ? 0 : CONFIG.town.noWorkerRate || 0; // 店員がいない店も、ゆっくり作る（data/config.js の noWorkerRate）
    let rate = slow;
    for (const id of crew) if (activityAt(id, true, now, !CITY.life.overtimeOutput) === 'work') rate += workerRate(st, cell, id, this.facts);
    const full = cell.stock >= p.cap;
    const secs = rate > 0 && !full ? Math.max(1, Math.ceil((p.time - cell.progress) / rate)) : null;
    const clock = (s) => (s >= 3600 ? `あと ${Math.floor(s / 3600)}時間${Math.floor((s % 3600) / 60)}分` : s >= 60 ? `あと ${Math.floor(s / 60)}分${s % 60}秒` : `あと ${s}秒`);
    const left = full ? 'いっぱい' : secs != null ? clock(secs) : crew.length ? '勤務時間に作る' : '店員がいない';
    this.shopInfo = { name: p.name, stock: cell.stock, cap: p.cap, left, slow: slow > 0 };
    const bw = 292;
    const bh = 108;
    const x0 = (W - bw * 3 - 24) / 2;
    const y0 = 134;
    const box = (i, title) => {
      const r = { x: x0 + i * (bw + 12), y: y0, w: bw, h: bh };
      panel(ctx, r, { fill: 'rgba(20,14,34,0.88)', stroke: 'rgba(255,255,255,0.35)', radius: 12 });
      text(ctx, title, r.x + 16, r.y + 22, { size: 17, color: '#c9c0da' });
      return r;
    };
    const a = box(0, 'この店で作っている物');
    drawItem(ctx, p.id, a.x + 44, a.y + 68, 26);
    text(ctx, p.name, a.x + 82, a.y + 68, { size: 32, maxW: bw - 96 });
    const b = box(1, '在庫');
    text(ctx, `${cell.stock}`, b.x + bw / 2 - 12, b.y + 68, { size: 46, align: 'right', color: full ? '#ffd35c' : cell.stock > 0 ? '#9fe0b0' : '#f4efe6' });
    text(ctx, `/ ${p.cap}個`, b.x + bw / 2, b.y + 74, { size: 26, color: '#c9c0da' });
    if (cell.stock > 0) text(ctx, '街の画面で受け取れる', b.x + bw - 14, b.y + 22, { size: 13, align: 'right', bold: false, color: '#9fe0b0', maxW: bw - 90 });
    const c = box(2, '次ができるまで');
    if (slow > 0 && !full) text(ctx, '店員なし・ゆっくり', c.x + bw - 14, c.y + 22, { size: 14, align: 'right', bold: false, color: '#ffb0a0' });
    text(ctx, left, c.x + 16, c.y + 60, { size: secs == null ? 28 : 34, color: secs == null ? (full ? '#ffd35c' : '#ff9a8a') : '#bfeaff', maxW: bw - 32 });
    // 進みぐあいの目盛り
    const bar = { x: c.x + 16, y: c.y + 86, w: bw - 32, h: 10 };
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    ctx.fillStyle = full ? '#ffd35c' : '#6fc3e8';
    ctx.fillRect(bar.x, bar.y, bar.w * (full ? 1 : Math.max(0, Math.min(1, cell.progress / p.time))), bar.h);
  }

  // ---- 人間資料館: 集めた証拠と、人間13体が「未確認生物」として並ぶ。説明はIDKの側から（data/cityText.js の MUSEUM）----
  drawMuseum(ctx) {
    const st = this.game.state;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#5a5262');
    g.addColorStop(1, '#3a3340');
    ctx.fillStyle = g;
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    ctx.fillStyle = '#2a2430';
    ctx.fillRect(FULL.x, H * 0.84, FULL.w, H * 0.16);
    text(ctx, MUSEUM.sub, W / 2, 92, { size: 24, align: 'center', color: '#f1e8d0' });
    // 集めた証拠（足あと・写真・録音）
    const ev = (st.humanRumor || {}).ev || {};
    text(ctx, MUSEUM.evidence, 40, 136, { size: 16, color: '#ffd35c' });
    Object.entries(HUMAN_RUMOR.finds).forEach(([k, f], i) => {
      const r = { x: 40 + i * 250, y: 150, w: 236, h: 62 };
      panel(ctx, r, { fill: ev[k] ? '#e8e2d2' : '#4a4452', stroke: '#8a7a58', radius: 4 });
      text(ctx, ev[k] ? f.name : '？？？', r.x + 14, r.y + 22, { size: 17, color: ev[k] ? '#3a2a20' : '#8a84a0' });
      text(ctx, ev[k] ? `${ev[k]}点` : MUSEUM.none, r.x + 14, r.y + 46, { size: 13, bold: false, color: ev[k] ? '#6a5a48' : '#8a84a0' });
    });
    // 人間13体（額に入れて並べる。タップすると説明）
    HUMANS.forEach((h, i) => {
      const col = i % 7;
      const row = Math.floor(i / 7);
      const r = { x: 40 + col * 172, y: 232 + row * 170, w: 160, h: 158 };
      const on = this.exhibit === h.id;
      panel(ctx, r, { fill: '#e8e2d2', stroke: on ? '#ffd35c' : '#8a7a58', radius: 4 });
      drawHuman(ctx, { id: h.id, name: h.name, color: h.color, x: r.x + r.w / 2, y: r.y + 68, r: 40 });
      text(ctx, h.name, r.x + r.w / 2, r.y + 128, { size: 15, align: 'center', color: '#3a2a20', maxW: r.w - 10 });
      text(ctx, '未確認生物', r.x + r.w / 2, r.y + 146, { size: 11, align: 'center', bold: false, color: '#8a7a68' });
      if (!this.detail) ui.hit(r, () => { this.exhibit = h.id; this.game.sfx('tap'); }, `展示:${h.id}`);
    });
    const box = { x: 40, y: 580, w: W - 80, h: 78 };
    panel(ctx, box, { fill: 'rgba(15,10,25,0.85)', stroke: '#8a7a58', radius: 6 });
    wrapText(ctx, this.exhibit ? MUSEUM.humans[this.exhibit] : MUSEUM.foot, box.x + 20, box.y + 30, box.w - 40, 26, { size: 19, color: '#f4efe6' });
  }

  // ---- 家: 部屋を1つずつ大きく出す（だれも住んでいなければ、空の1部屋）。左右のボタンか、横になぞって、となりの部屋へ ----
  // その住人の、いまの様子 { act, here（部屋にいるか）, status }
  roomState(room, now) {
    const st = this.game.state;
    const facts = this.facts;
    const id = room.id;
    const job = facts.jobBy[id];
    const act = activityAt(id, !!job, now);
    let here = false;
    let status = '';
    if (act === 'sleep') { here = true; status = '寝ている'; }
    else if (act === 'work') status = `留守（${BUILDING_BY_ID[job.type].name}で働いている）`;
    else if (act === 'lunch' && lunchShopOf(st, id, facts)) status = `留守（${BUILDING_BY_ID[lunchShopOf(st, id, facts).type].name}で食事中）`;
    else if (act !== 'lunch' && hangoutOf(st, id, facts)) status = `留守（${IDK_BY_ID[id].hangout.text}へ出かけている）`;
    else { here = true; status = act === 'lunch' ? '家で食事中' : act === 'holiday' ? '休日。家でのんびりしている' : '家でくつろいでいる'; }
    return { act, here, status };
  }
  drawHouse(ctx, tod, now) {
    const st = this.game.state;
    const list = this.cell.residents;
    for (const room of list) this.states[room.id] = this.roomState(room, now); // 下の帯に全員の様子を出すので、見ていない部屋のぶんも調べる
    const n = list.length;
    const i = this.room;
    const size = H; // 部屋は正方形。画面の高さいっぱい
    const x0 = (W - size) / 2;
    if (this.slideT > 0 && n > 1) {
      // となりの部屋へすべっている途中: 前の部屋と、次の部屋を並べて動かす（前の部屋は、押せない）
      const e = this.slideT * this.slideT * (3 - 2 * this.slideT);
      const off = e * size * this.slideDir;
      const prev = list.find((r) => r.id === this.prevSel);
      this.quiet = true;
      if (prev) this.drawRoom(ctx, prev, x0 + off - size * this.slideDir, 0, size, tod, now, list.indexOf(prev), false);
      this.quiet = false;
      this.drawRoom(ctx, list[i], x0 + off, 0, size, tod, now, i, false);
    } else this.drawRoom(ctx, n ? list[i] : null, x0, 0, size, tod, now, i, true);
    if (n < 2) return;
    // だれの部屋か と、左右へ送るボタン（となりの部屋の住人の顔を添える）
    const tag = { x: W / 2 - 190, y: 68, w: 380, h: 44 };
    panel(ctx, tag, { fill: 'rgba(20,14,34,0.82)', stroke: 'rgba(255,255,255,0.3)', radius: 22 });
    text(ctx, `${idkName(st, list[i].id)}の部屋　${i + 1} / ${n}`, W / 2, tag.y + 23, { size: 21, align: 'center', maxW: tag.w - 30 });
    const free = !this.gifting && !this.detail;
    [[-1, '◀', x0 - 100], [1, '▶', x0 + size + 12]].forEach(([dir, label, bx]) => {
      const r = { x: bx, y: 286, w: 88, h: 150 };
      const next = list[(i + dir + n) % n].id;
      if (free) ui.button(ctx, r, '', () => this.turn(dir), { fill: 'rgba(40,32,62,0.9)', id: `部屋${label}` });
      else panel(ctx, r, { fill: 'rgba(40,32,62,0.9)' });
      text(ctx, label, r.x + r.w / 2, r.y + 34, { size: 34, align: 'center' });
      drawIdk(ctx, { id: next, form: st.idk[next].form, shiny: !!st.idk[next].shinyOn, name: idkName(st, next), color: IDK_BY_ID[next].color, x: r.x + r.w / 2, y: r.y + 86, r: 24 });
      text(ctx, idkName(st, next), r.x + r.w / 2, r.y + 132, { size: 13, align: 'center', maxW: r.w - 6 });
    });
  }
  drawRoom(ctx, room, x, y, size, tod, now, i, stretch = true) {
    const st = this.game.state;
    const def = BUILDING_BY_ID[this.cell.type];
    const k = size / 720; // 家具の大きさは、720×720 の部屋を基準にする
    const feet = y + size * ROOM_FEET;
    const r = (size * ROOM_TALL) / 2.6;
    const { act = null, here = false } = room ? this.states[room.id] : {};
    const awake = here && act !== 'sleep';
    const bg = tintedImage(`assets/interior/${def.img}.png`, this.mode(tod, awake), 720) || tintedImage(`assets/interior/${def.room}.png`, this.mode(tod, awake), 720);
    if (bg) {
      ctx.drawImage(bg, x, y, size, size);
      // 部屋の左右の余りは、部屋の端の色を外へ延ばしてなじませる（すべっている途中は、しない）
      if (stretch) this.blend(ctx, bg, x, y, size, size);
    }
    else {
      ctx.fillStyle = '#8a7c6c';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#6a5038';
      ctx.fillRect(x, y + size * 0.78, size, size * 0.22);
    }
    ctx.fillStyle = `rgba(0,0,0,${DIM})`;
    ctx.fillRect(x, y, size, size);
    if (!stretch) {
      ctx.fillStyle = '#3a2a20'; // 部屋の仕切り（すべっている途中だけ見える）
      ctx.fillRect(x - 3, y, 6, size);
      ctx.fillRect(x + size - 3, y, 6, size);
    }
    // 寝床と家具（別の絵として重ねる）
    const bedX = x + size * BED_X;
    drawThing(ctx, 'bed', { name: '寝床', w: 250, h: 62, color: '#9a7a9a' }, bedX, feet, k);
    drawThing(ctx, 'pillow', { name: '', w: 62, h: 28, color: '#f4efe6' }, bedX - 86 * k, feet - 56 * k, k);
    if (!room) {
      text(ctx, '（だれも住んでいない）', x + size / 2, y + size * 0.5, { size: 28, align: 'center', color: '#f4efe6', outline: true });
      return;
    }
    const id = room.id;
    const furn = furnitureOf(room);
    furn.wall.forEach((it, j) => drawThing(ctx, it.id, FURNITURE_BY_ID[it.id], x + size * WALL_X[j], y + size * WALL_Y, k * 1.3));
    // 床の家具は、1つおきに少し奥へずらして、重なって隠れないようにする（奥の列を先に描く）
    for (const back of [1, 0]) furn.floor.forEach((it, j) => { if (j % 2 === back) drawThing(ctx, it.id, FURNITURE_BY_ID[it.id], x + size * (FLOOR_X0 + j * FLOOR_STEP), feet - back * 44 * k, k * 1.3); });
    // 部屋をタップすると、その住人をえらぶ
    if (!this.gifting && !this.detail && !this.quiet) ui.hit({ x, y, w: size, h: size }, () => { this.sel = id; }, `部屋:${id}`);
    if (act === 'sleep') {
      // 寝ているときは、横にして寝床にのせる（ゆっくり伸び縮みする）
      const b = 1 + Math.sin(this.t * 1.6 + i) * 0.04;
      const rs = Math.min(r, 96 * k); // 寝床からはみ出さない大きさ
      ctx.save();
      ctx.translate(bedX + 10 * k, feet - 62 * k - rs * 0.55);
      ctx.rotate(-Math.PI / 2);
      ctx.scale(b, 1);
      drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: IDK_BY_ID[id].color, x: 0, y: 0, r: rs, facing: 1, wide: true });
      ctx.restore();
      drawThing(ctx, 'blanket', { name: '', w: 170, h: 50, color: '#7a8ac0' }, bedX + 40 * k, feet - 30 * k, k);
      text(ctx, 'Z z z', bedX + 60 * k, feet - 62 * k - rs * 1.5 + Math.sin(this.t * 2 + i) * 6, { size: Math.round(34 * Math.max(k, 0.6)), color: '#cfd8f0', outline: true });
    } else if (here) {
      const ph = this.t * 0.7 + i * 2;
      this.person(ctx, id, x + size * 0.66 + Math.sin(ph) * size * 0.12, feet - Math.abs(Math.sin(this.t * 4 + i)) * 4, r, Math.cos(ph) >= 0 ? 1 : -1);
    } else text(ctx, '（留守）', x + size / 2, y + size * 0.48, { size: Math.round(30 * Math.max(k, 0.7)), align: 'center', color: '#f4efe6', outline: true });
  }

  // ---- 画面下の帯: 家は住人全員、店は店員の顔と名前 ----
  drawStrip(ctx, who) {
    const st = this.game.state;
    const cell = this.cell;
    panel(ctx, { ...STRIP, x: FULL.x, w: FULL.w }, { fill: 'rgba(15,10,25,0.9)', radius: 0, stroke: null });
    const face = (id, x) => drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: IDK_BY_ID[id].color, x, y: STRIP.y + 26, r: 18 });
    const cy = STRIP.y + 27;
    if (!this.house) {
      if (cell.type === 'museum') { text(ctx, MUSEUM.foot, 16, cy, { size: 18, color: '#c9c0da', bold: false }); return; }
      if (BUILDING_BY_ID[cell.type].enter) {
        const g = this.guests.slice(0, 3);
        g.forEach((id, i) => face(id, 32 + i * 44));
        text(ctx, g.length ? `遊びに来ている: ${g.map((id) => idkName(st, id)).join('、')}` : 'ここがお気に入りの仲間が、自由時間や休日に遊びに来ます。', 32 + g.length * 44, cy, { size: 20, color: g.length ? '#ffd35c' : '#c9c0da', maxW: 1100 });
        return;
      }
      if (!who) { text(ctx, '閉店中。街の画面で「店員」をえらぶと、IDKが働きはじめます。', 16, cy, { size: 20, color: '#ff9a8a' }); return; }
      face(who, 32);
      const crew = workersOf(cell);
      crew.slice(1).forEach((id, k) => face(id, 32 + (k + 1) * 30));
      text(ctx, crew.length > 1 ? `店員${crew.length}体` : `店員: ${idkName(st, who)}`, 62 + (crew.length - 1) * 30, cy, { size: crew.length > 1 ? 18 : 22, maxW: 250 - (crew.length - 1) * 30 });
      text(ctx, `いま: ${this.states[who].status}`, 320, cy, { size: 19, color: '#ffd35c', maxW: 340 });
      const p = production(cell);
      const info = p ? `${p.name} ${cell.stock}/${p.cap}（相性: ${AFFINITY_NAMES[affinityOf(who, cell.type)]}・速さ×${productionRate(st, cell, this.facts).toFixed(2)}）` : BUILDING_BY_ID[cell.type].effect;
      text(ctx, info, 670, cy, { size: 18, color: '#bfeaff', maxW: 596 });
      return;
    }
    const max = houseCap(cell);
    const sw = max > 3 ? Math.floor(654 / max) : 218; // 定員が増えたら、枠を細くして並べる
    for (let i = 0; i < max; i++) {
      const room = cell.residents[i];
      const r = { x: 6 + i * sw, y: STRIP.y + 3, w: sw - 6, h: STRIP.h - 6 };
      const on = room && room.id === this.sel;
      panel(ctx, r, { fill: on ? '#463c60' : '#2a2438', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.2)', radius: 8 });
      if (!room) { text(ctx, '空き', r.x + r.w / 2, cy, { size: 16, align: 'center', color: '#8a84a0', bold: false }); continue; }
      face(room.id, r.x + 26);
      text(ctx, idkName(st, room.id), r.x + 52, cy - 10, { size: max > 3 ? 13 : 18, maxW: r.w - 58 });
      text(ctx, ACTIVITY_NAMES[this.states[room.id].act], r.x + 52, cy + 12, { size: max > 3 ? 11 : 14, bold: false, color: '#ffd35c', maxW: r.w - 58 });
      if (!this.gifting && !this.detail) ui.hit({ x: r.x, y: r.y - 24, w: r.w, h: r.h + 24 }, () => { this.showRoom(room.id); this.game.sfx('tap'); }, `住人:${room.id}`);
    }
    if (who) text(ctx, `${idkName(st, who)}: ${this.states[who].status}`, 670, cy, { size: 19, color: '#ffd35c', maxW: 596 });
    else text(ctx, `空き家。街の画面で「住人」をえらぶと、IDKが住みはじめます（${max}体まで）。`, 670, cy, { size: 16, color: '#c9c0da', bold: false, maxW: 596 });
  }

  // くわしい様子: 時間割・休日・好物・機嫌の内訳
  drawDetail(ctx, who) {
    const st = this.game.state;
    const d = IDK_BY_ID[who];
    ui.block(ctx);
    const p = { x: 190, y: 66, w: 900, h: 596 };
    panel(ctx, p);
    drawIdk(ctx, { id: who, form: st.idk[who].form, shiny: !!st.idk[who].shinyOn, name: idkName(st, who), color: d.color, x: p.x + 80, y: p.y + 86, r: 52 });
    text(ctx, `${this.house ? '住人' : '店員'}: ${idkName(st, who)}`, p.x + 160, p.y + 50, { size: 30, maxW: 520 });
    text(ctx, `いま: ${ACTIVITY_NAMES[this.states[who].act]} ／ ${this.states[who].status}`, p.x + 160, p.y + 92, { size: 20, color: '#ffd35c', maxW: 700 });
    text(ctx, lifeText(who), p.x + 160, p.y + 126, { size: 17, bold: false, color: '#d8d0e8', maxW: 700 });
    text(ctx, `休日 ${holidayText(who)}曜　好物 ${ITEM_BY_ID[foodOf(st, who)].name}${d.copyLife ? '（同居人と同じ）' : ''}`, p.x + 40, p.y + 176, { size: 19, bold: false, color: '#d8d0e8' });
    if (this.house) text(ctx, `この部屋に住んで${daysLived(roomOf(this.cell, who))}日（${CONFIG.town.furnitureDays}日ごとに、好みの家具が1つ増える）`, p.x + 40, p.y + 208, { size: 19, bold: false, color: '#d8d0e8', maxW: 820 });
    else text(ctx, `この店との相性: ${AFFINITY_NAMES[affinityOf(who, this.cell.type)]}`, p.x + 40, p.y + 208, { size: 19, bold: false, color: '#d8d0e8' });
    const m = mood(st, who, this.facts);
    text(ctx, `機嫌 ${m.level} / ${m.max}（良いほど仕事が速い。戦いには関係しない）`, p.x + 40, p.y + 254, { size: 22, color: '#ffd35c' });
    m.items.forEach((it, i) => {
      text(ctx, `${it.bad ? (it.ok ? '×' : '・') : it.ok ? '○' : '・'} ${it.label}`, p.x + 40 + (i % 2) * 420, p.y + 292 + Math.floor(i / 2) * 30, { size: 17, bold: false, color: it.bad && it.ok ? '#ff9a8a' : it.ok ? '#f4efe6' : '#8a84a0', maxW: 400 }); // bad=当てはまると機嫌が下がるもの
    });
    ui.button(ctx, { x: p.x + p.w - 200, y: p.y + p.h - 78, w: 170, h: 60 }, 'とじる', () => { this.detail = false; }, { size: 22 });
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
      const ok = st.orbs >= giftCost(st, f) && !why;
      const liked = likes.includes(f.id);
      panel(ctx, r, { fill: ok ? '#463c60' : '#2a2438' });
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.45;
      drawThing(ctx, f.id, f, r.x + r.w / 2, r.y + 78, Math.min(1, 120 / f.w, 60 / f.h));
      text(ctx, f.name, r.x + r.w / 2, r.y + 100, { size: 15, align: 'center', maxW: r.w - 8 });
      text(ctx, `${f.place === 'floor' ? '床' : '壁'}・霊玉 ${giftCost(st, f)}${giftCost(st, f) < f.cost && f.id.startsWith('ev_') ? '（行事の間は安い）' : ''}`, r.x + r.w / 2, r.y + 122, { size: 14, align: 'center', bold: false, color: '#bfeaff' });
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
