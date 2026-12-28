import { FULL, W } from '../screen.js';
// 街（まっすぐな四角のマス目。奥が上・手前が下）。設置・移動・撤去、家の住人（1軒に3体まで）と店の店員の割り当て、品物の受け取り、土地の購入。
// 住民は時間割どおりに、家・店・食事の店・お気に入りの場所のあいだを歩く。下にあるものほど後から描く（住民も同じ順序に入れる）。
import { CONFIG, isNight } from '../../data/config.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { ACTIVITY_NAMES, AFFINITY_NAMES, WEEKDAYS } from '../../data/schedule.js';
import { DOING, TOWN_IDK_SCALE, TOWN_VIEW } from '../../data/townView.js';
import { FRIEND_LINES, IDK_LINES, PLAY_LINES } from '../../data/text.js';
import { TIME_NAMES, idkName, mark, newCell, ownedIds, timeOfDay } from '../state.js';
import {
  toggleWorker, activityAt, activityOf, affinityOf, friendsOf, isFriend, assignWorker, baseOf, dirOf, buyLand, canBuild, canBuyLand, canPlace, cellAt, collectAll, collectCell, doorOf, facilityOpen, hangoutOf, holidayText, unlockText,
  homeOf, isHouse, isShop, jobOf, landCost, lunchShopOf, mood, moveIn, moveOut, roomOf, sizeOf, vacancy, production, productionRate, tickTown, townFacts, townSize,
} from '../townLogic.js';
import { TINT, drawIdk, drawItem, drawOrb, drawSky, drawTentacles, getImage, panel, rr, text, wrapText } from '../draw.js';
import { LAND_COLORS, LAND_SEASON, buildingImage, drawBuilding, drawGround, seasonLookNow, setSeasonLook } from '../buildingArt.js';
import { eventOf, seasonOf, treeLook } from '../season.js';
import { drawSeason } from '../seasonArt.js';
import { SEASONS, SUMMER_CHAT } from '../../data/season.js';
import { ui, drawConfirm, drawHeader } from '../ui.js';
import { fieldTo, goalTile, makeNav, nextPoint } from '../townPath.js';

import { REQUEST, fill, quote } from '../../data/text.js';
import { CITY } from '../../data/city.js';
import { CITY_CHAT, HUMAN_CHAT, LIKE_HUMANS, SILENCE } from '../../data/cityText.js';
import { buildLines, findCrossings, gateDown, isRush, newTrain, planCommute, stepTrain } from '../transit.js';
import { drawHumanGauge, humanLines } from '../cityUi.js';
import { cityStoryDue, nearLabel, nearOf, previewNear, cityStage, downgrade, downgradeBlock, houseCap, maxStage, stageName, stageOf, upgrade, upgradeCheck, workerMax, workersOf, worksAt } from '../city.js';
import { declineRequest, fulfilRequest, requestLine, requestList, requestState, tickRequests } from '../requests.js';
const H = CONFIG.screen.h;
const T = CONFIG.town;
// 「建てる」の一覧の分け方（追加仕様08 P2）。道具の店は「1店1品」、好物の店は3種類までのうち1つをえらんで作る
export const BUILD_TABS = ['家', '道具の店', '好物の店', '施設', '道・かざり'];
export function buildTabOf(def) {
  if (def.kind === 'house') return '家';
  if (def.kind === 'shop' && !def.facility) return def.yorozu || isToolShop(def) ? '道具の店' : '好物の店';
  if (def.kind === 'shop' || def.enter) return '施設';
  return '道・かざり';
}
// 道具を1つだけ作る店か（1店1品）
export const isToolShop = (def) => def.kind === 'shop' && (def.products || []).length === 1 && !!ITEM_BY_ID[def.products[0]].tool;
// 「建てる」の一覧に出す、その建物の説明（何を作るか・何の役に立つか）
export function buildNote(def) {
  const names = (def.products || []).map((id) => ITEM_BY_ID[id].name);
  if (def.yorozu) return `霊玉${T.yorozuPrice}で、どの道具もその場で1個買える（街に1軒だけ）`;
  if (isToolShop(def)) return `道具「${names[0]}」を作る（1店1品）`;
  if (def.kind === 'shop' && names.length) return names.length > 1 ? `${names.join('・')}から、1つをえらんで作る` : `「${names[0]}」を作る`;
  if (def.kind === 'shop') return def.effect || '';
  if (def.kind === 'house') return 'IDKが住む（1軒に3体まで）';
  if (def.enter) return '中に入れる';
  return def.kind === 'ground' ? '地面に敷く（となり合うとつながる）' : 'かざり';
}
// 残りの時間の書き方（秒 → 「2分10秒」）
const clock = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)}時間${Math.floor((sec % 3600) / 60)}分` : sec >= 60 ? `${Math.floor(sec / 60)}分${Math.floor(sec % 60)}秒` : `${Math.ceil(sec)}秒`);
const CHOOSER_PER_PAGE = 10;
const IDK_R = 0.3 * TOWN_IDK_SCALE; // 住民の大きさ（マスに対する半径）。見やすいように、建物の扉より少し大きい（data/townView.js）
const V = TOWN_VIEW;

// 建物の上に浮かべる顔の丸。1体につき1回だけ絵にしておき、毎フレームはそれを貼るだけにする
const FACE_PX = 80;
const faces = new Map();
function faceCanvas(st, id) {
  const y = IDK_BY_ID[id];
  const form = st.idk[id] ? st.idk[id].form : 1;
  const shiny = !!(st.idk[id] && st.idk[id].shinyOn);
  const art = y.art || id;
  const ready = !!(getImage(`assets/idk/${art}_${form}.png`) || (form > 1 && getImage(`assets/idk/${art}_1.png`))); // 絵が読みこまれたら、作り直す
  const key = `${id}|${form}|${shiny}|${ready}`;
  let c = faces.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = FACE_PX;
  const g = c.getContext('2d');
  const h = FACE_PX / 2;
  g.beginPath();
  g.arc(h, h, h - 3, 0, Math.PI * 2);
  g.fillStyle = '#f4efe6';
  g.fill();
  g.save();
  g.clip();
  drawIdk(g, { id, form, shiny, name: idkName(st, id), color: y.color, x: h, y: h + h * 0.38, r: h * 1.12, wide: true }); // 顔のあたりが丸に入るように、少し大きく・下へずらして描く
  g.restore();
  g.beginPath();
  g.arc(h, h, h - 3, 0, Math.PI * 2);
  g.strokeStyle = '#1d1826';
  g.lineWidth = 5;
  g.stroke();
  faces.set(key, c);
  return c;
}
// その建物の上に出す顔: 家は最初の住人、店は店員。{ id, more（ほかに何体いるか） }。だれもいなければ null
export function faceOf(cell) {
  if (isHouse(cell)) return cell.residents.length ? { id: cell.residents[0].id, more: cell.residents.length - 1 } : null;
  return cell.worker ? { id: cell.worker, more: workersOf(cell).length - 1 } : null;
}

const ROT_NAMES = ['手前', '右', '奥', '左']; // 入口の向く側

export class TownScene {
  static layout = 'wide'; // 横幅いっぱいを使う
  // args（生産の一覧などから開くとき）: { focus: 建物のuid, assign: true で店員をえらぶ窓も開く } / { build: 建物の種類 } / returnTo（どこから来たか）
  constructor(game, args = {}) {
    this.game = game;
    this.args = args || {};
    this.draggable = true;
    this.t = 0;
    this.tick = 1;
    this.cam = { x: 0, y: 0, zoom: 1 };
    this.mode = 'view'; // view / build / move
    this.selected = null; // えらんでいるもの（cell）
    this.buildType = null;
    this.page = 0;
    this.chooser = null; // 'owner'（家の住人）| 'worker'（店の店員）| 'product'
    this.chooserPage = 0;
    this.confirmRemove = false;
    this.buildRot = 0; // これから置く建物の向き（0 手前 / 1 右 / 2 奥 / 3 左）
    this.walkers = {}; // 住民 id → { x, y, tx, ty, inside, act, say, sayT }
    this.rev = 0; // 設置物を動かすたびに増やす（地面の作り置きと線路の道すじを作り直す目印）
    this.ground = null; // 地面と、地面に敷くものを描いておいた絵
    this.train = null; // 線路を走る電車 { path, pos, dir }（駅が1つだけのとき。路線が無い街の、今までどおりの電車）
    this.lines = []; // 路線（駅を2つ以上、線路でつないだもの。3本まで）
    this.trains = []; // 路線ごとの電車
    this.crossings = []; // 踏切
    this.downs = []; // いま遮断機が下りている踏切
    this.facts = townFacts(game.state); // 街のようす（1秒に1回だけ作り直す）
    this.reqOpen = false; // 住民のおねがいの窓
    this.buildTab = null; // 「建てる」の一覧で開いている分類（BUILD_TABS）
    this.signs = new Map(); // いま店の上に出している看板（建物のuid → 品物のid。よろず屋は 'yorozu'）。動作確認用
    this.upg = false; // 建て替えの窓
    this.showFx = false; // 「効果を見る」: となり同士の効果の付いている建物を、色で示す
    this.hoverG = null; // カーソルの下のマス（建てる・動かすときの下見）
    this.pre = null; // 下見の結果 { key, own, around }
    this.talk = null; // タップしたIDKの吹き出し { id, t, mood }
    this.glow = null; // 「さがす」でえらんで、光らせているもの { id | cell, t }
    this.findOpen = false; // 「さがす」の窓
    this.findTab = 'idk'; // 'idk' | 'cell'
    this.findPage = 0;
    this.camGo = null; // 「さがす」で動いている途中の視点 { gx, gy, zoom }
    this.faceStat = { face: 0, empty: 0 }; // いま建物の上に出している、顔の丸と「空き」の印の数（動作確認用）
    tickTown(game.state);
    tickRequests(game.state);
    this.showAll();
    // 自分の家（編成の先頭のIDKの家）がまんなかに来るように、近くから始める。家が1軒も無ければ、街ぜんたい
    const home = this.homeCell();
    if (home) this.centerOn(home.x + sizeOf(home) / 2, home.y + sizeOf(home) / 2, Math.max(this.cam.zoom, V.startZoom));
    this.openArgs();
  }
  // 生産の一覧などから開いたとき: その建物をえらんで光らせる（assign なら店員をえらぶ窓も開く）／その種類を建てる画面にする
  openArgs() {
    const a = this.args;
    const st = this.game.state;
    this.argCell = a.focus != null ? st.town.cells.find((c) => c.uid === a.focus) || null : null;
    const c = this.argCell;
    if (c) {
      this.selected = c;
      this.glow = { id: null, cell: c, t: V.glowTime };
      this.lookAt(c.x + sizeOf(c) / 2, c.y + sizeOf(c) / 2, true);
      if (a.assign && isShop(c)) { this.chooser = 'worker'; this.chooserPage = 0; }
    } else if (a.build && BUILDING_BY_ID[a.build]) this.startBuild(a.build, true);
  }
  // 「建てる」に入る。type を渡すと、その建物をえらんだ状態で始める（一覧も、その建物のあるページを開く）。why=true なら、建てられない理由を知らせる
  startBuild(type = null, why = false) {
    const st = this.game.state;
    this.mode = 'build';
    this.selected = null;
    this.chooser = null;
    this.buildType = type || this.buildType || 'road';
    const def = BUILDING_BY_ID[this.buildType];
    this.buildTab = buildTabOf(def);
    this.page = Math.floor(Math.max(0, this.paletteList().indexOf(def)) / this.palettePer());
    if (!why) return;
    const lock = unlockText(st, def);
    if (lock) this.game.toast(`${def.name}は、${lock}`, 4);
    else if (!canBuild(st, def)) this.game.toast(`${def.name}は、街に1軒だけです`, 4);
    else if (st.orbs < def.cost) this.game.toast(`${def.name}を建てるには、霊玉が${def.cost}要ります`, 4);
    else this.game.toast(`${def.name}を置く場所をタップ`, 3);
  }
  // 「建てる」の一覧: いま開いている分類の建物と、1ページに並ぶ数（画面の横幅で変わる）
  paletteList() { return BUILDINGS.filter((b) => buildTabOf(b) === this.buildTab); }
  palettePer() { return Math.max(4, Math.floor((W - 72 - 64 - 158) / 140)); }
  // 街を開いたときに、まんなかに見せる家: 編成の先頭のIDKの家。無ければ最初の家。家が無ければ null
  homeCell() {
    const st = this.game.state;
    const lead = (st.party || [])[0];
    return (lead && homeOf(st, lead)) || st.town.cells.find((c) => isHouse(c)) || null;
  }
  // 街ぜんたいが見える視点にする（これまでの、街を開いたときの見え方。動作確認の画像でも使う）
  showAll() {
    this.camGo = null;
    this.cam.x = this.cam.y = 0;
    this.cam.zoom = Math.max(0.12, Math.min(1.3, 610 / (townSize(this.game.state) * T.tile)));
  }
  // マス (gx, gy) が画面のまんなかに来るように、視点を置く（平面の街）
  centerOn(gx, gy, zoom = this.cam.zoom) {
    this.cam.zoom = zoom;
    const half = (townSize(this.game.state) * this.ts) / 2;
    this.cam.x = half - gx * this.ts;
    this.cam.y = half - gy * this.ts;
  }
  // 視点を、マス (gx, gy) へなめらかに動かす（now=true なら、すぐ）
  lookAt(gx, gy, now = false) {
    const zoom = Math.max(this.cam.zoom, V.focusZoom);
    if (now) { this.camGo = null; this.centerOn(gx, gy, zoom); } else this.camGo = { gx, gy, zoom };
  }
  // ---- IDKの吹き出し・「さがす」 ----
  // 外に見えているか（建物の中・電車の中にいるときは、見えない）
  visible(w) { return !!w && !(w.inside && !w.moving); }
  // そのIDKが今していること（吹き出しと「さがす」の一覧に出す言葉）
  doing(id) {
    const w = this.walkers[id];
    const act = w ? w.act : activityAt(id, !!this.facts.jobBy[id]);
    if (w && w.riding) return DOING.train;
    if (w && w.statue) return DOING.statue;
    if (w && w.moving) {
      if (act === 'work') return DOING.toWork;
      if (act === 'lunch') return DOING.toLunch;
      if (act === 'sleep' || (w.dest && w.dest === this.facts.homeBy[id])) return DOING.toHome;
      return DOING.toPlay;
    }
    return DOING[act] || ACTIVITY_NAMES[act];
  }
  // そのIDKのいる場所: 外にいれば本人（マスでの位置）、建物の中にいれば、その建物
  spotOf(id) {
    const w = this.walkers[id];
    if (this.visible(w)) return { x: w.x, y: w.y, cell: null, w };
    const c = (w && w.dest && w.dest.type ? w.dest : null) || this.facts.homeBy[id] || this.facts.jobBy[id];
    return c ? { x: c.x + sizeOf(c) / 2, y: c.y + sizeOf(c) / 2, cell: c, w: null } : null;
  }
  // IDKをタップしたときの吹き出しを出す（名前・今していること・機嫌）
  openTalk(id) {
    this.talk = { id, t: V.talkTime, mood: mood(this.game.state, id, this.facts) };
  }
  // 「さがす」でえらんだもの（{ id } か { cell }）へ視点を動かして、しばらく光らせる
  focus(target) {
    this.findOpen = false;
    this.selected = null;
    if (target.id) {
      const s = this.spotOf(target.id);
      if (!s) return;
      this.glow = { id: target.id, cell: null, t: V.glowTime };
      this.openTalk(target.id);
      this.lookAt(s.x, s.y);
    } else {
      const c = target.cell;
      this.glow = { id: null, cell: c, t: V.glowTime };
      this.talk = null;
      this.lookAt(c.x + sizeOf(c) / 2, c.y + sizeOf(c) / 2);
    }
    this.game.sfx('ok');
  }
  // いま光らせている場所: { x, y（マス）, cell（建物を光らせるとき）, w（IDKを光らせるとき） }
  glowSpot() {
    const g = this.glow;
    if (!g) return null;
    if (g.id) return this.spotOf(g.id);
    return { x: g.cell.x + sizeOf(g.cell) / 2, y: g.cell.y + sizeOf(g.cell) / 2, cell: g.cell, w: null };
  }
  // 画面の場所にいるIDK（平面の街。重なっていれば、手前にいるもの）
  walkerAt(sx, sy) {
    const ts = this.ts;
    const o = this.origin();
    const r = IDK_R * ts;
    let best = null;
    for (const [id, w] of Object.entries(this.walkers)) {
      if (!this.visible(w)) continue;
      const x = o.x + w.x * ts;
      const y = o.y + w.y * ts;
      if (Math.abs(sx - x) > r * 1.05 || sy > y + r * 0.2 || sy < y - r * 2.7) continue;
      if (!best || w.y > best.w.y) best = { id, w };
    }
    return best && best.id;
  }
  // 「さがす」の一覧: 街にいるIDKと、建物（家・店・中に入れる所）
  findList(tab) {
    const st = this.game.state;
    if (tab === 'idk') return ownedIds(st).filter((id) => this.facts.homeBy[id] || this.facts.jobBy[id]);
    return st.town.cells.filter((c) => isHouse(c) || isShop(c) || BUILDING_BY_ID[c.type].enter);
  }

  update(dt) {
    this.t += dt;
    this.tick += dt;
    if (this.talk && (this.talk.t -= dt) <= 0) this.talk = null;
    if (this.glow && (this.glow.t -= dt) <= 0) this.glow = null;
    this.moveCam(dt);
    if (this.tick >= 1) {
      // 1秒に1回だけ: 生産を進め、時間割から住民の行き先を決め、立ち話の相手を探す
      this.tick = 0;
      tickTown(this.game.state);
      tickRequests(this.game.state);
      this.planWalkers();
      if (this.talk) { if (this.walkers[this.talk.id]) this.talk.mood = mood(this.game.state, this.talk.id, this.facts); else this.talk = null; }
      if (this.glow && this.glow.id && !this.walkers[this.glow.id]) this.glow = null;
      if (this.glow && this.glow.cell && !this.game.state.town.cells.includes(this.glow.cell)) this.glow = null;
      // 街の段階が上がったら、その紙芝居を見せる（建てている最中や、窓を開いている間は待つ）
      if (this.mode === 'view' && !this.selected && !this.chooser && !this.reqOpen && !this.findOpen && !this.upg && !this.photo) {
        const due = cityStoryDue(this.game.state, this.facts.city);
        if (due) { this.game.go('story', { id: due, next: { scene: 'town' } }); return; }
      }
      this.chat();
    }
    // 毎フレームは、行き先へまっすぐ歩かせるだけ
    // 「人間みたいだね」のあと: 少し間をおいて、外にいる全員が「……」と黙る
    if (this.hushT > 0) {
      const before = this.hushT;
      this.hushT -= dt;
      if (before > 2.6 && this.hushT <= 2.6) for (const w of Object.values(this.walkers)) if (!(w.inside && !w.moving)) { w.say = SILENCE; w.sayT = 2.4; w.play = false; }
    }
    for (const w of Object.values(this.walkers)) {
      if (w.sayT > 0) w.sayT -= dt;
      // 電車に乗っている間は、電車といっしょに動く（姿は見えない）
      if (w.riding) { w.x = w.riding.x; w.y = w.riding.y; w.moving = false; continue; }
      const d = Math.hypot(w.tx - w.x, w.ty - w.y);
      w.moving = d > 0.03;
      if (!w.moving) continue;
      w.fast = !this.lines.length && this.station && d > T.farDistance ? true : w.fast && d > 1; // 路線の無い街では、駅があれば、遠くへは速く着く（路線があれば、電車に乗る）
      // 建物をよけて歩く: 行き先の前のマスまでは道さがしの表に沿って進み、着いたら行き先へまっすぐ
      // 入口の前のマスに一度着いたら、あとは道さがしに戻らない（戻ると、入口の境目で行ったり来たりして揺れる）
      const via = !w.near && w.goal && w.field ? nextPoint(this.nav, w.field, w.goal, w.x, w.y) : null;
      if (!via) w.near = true;
      const px = via ? via.x : w.tx;
      const py = via ? via.y : w.ty;
      const dx = px - w.x;
      const dy = py - w.y;
      const dd = Math.hypot(dx, dy) || 1;
      const step = Math.min(dd, (w.fast ? T.farSpeed : T.walkSpeed) * dt);
      // 踏切: 遮断機が下りている間は、手前で待つ（すでに渡りはじめていれば、渡りきる）
      let wait = false;
      for (const c of this.downs) {
        const d0 = Math.abs(w.x - c.x - 0.5) + Math.abs(w.y - c.y - 0.5);
        if (d0 < 1.3 && d0 > 0.55 && Math.abs(w.x + (dx / dd) * step - c.x - 0.5) + Math.abs(w.y + (dy / dd) * step - c.y - 0.5) < d0) { wait = true; break; }
      }
      if (wait) { w.moving = false; continue; }
      w.x += (dx / dd) * step;
      w.y += (dy / dd) * step;
      w.dx = dx / dd;
      w.dy = dy / dd;
      if (Math.abs(dx) > 0.05 && step > 0.001) w.face = dx > 0 ? 1 : -1;
    }
    this.runTrain(dt);
  }

  // 「さがす」でえらんだ場所へ、視点を少しずつ寄せる（平面の街）
  moveCam(dt) {
    const go = this.camGo;
    if (!go) return;
    const ts = this.ts;
    const half = (townSize(this.game.state) * ts) / 2;
    const k = Math.min(1, dt * 7);
    let gx = (half - this.cam.x) / ts; // いま、まんなかに見えているマス
    let gy = (half - this.cam.y) / ts;
    gx += (go.gx - gx) * k;
    gy += (go.gy - gy) * k;
    const zoom = this.cam.zoom + (go.zoom - this.cam.zoom) * k;
    const done = Math.abs(go.gx - gx) + Math.abs(go.gy - gy) < 0.02 && Math.abs(go.zoom - zoom) < 0.005;
    if (done) { this.centerOn(go.gx, go.gy, go.zoom); this.camGo = null; } else this.centerOn(gx, gy, zoom);
  }
  // 時間割から、住民それぞれの行き先を決める（家・店・食事の店・お気に入りの場所）
  planWalkers() {
    const st = this.game.state;
    const facts = (this.facts = townFacts(st));
    const now = new Date();
    const seen = {};
    this.station = facilityOpen(st, 'station');
    // 季節と行事（端末の日付から）。行事の一言は、街に入ったとき、1日に1回だけ出す
    this.season = seasonOf(now);
    this.fest = eventOf(now);
    setSeasonLook(treeLook(now));
    const dkey = `${now.getMonth() + 1}/${now.getDate()}`;
    if (this.fest && st.festSeen !== `${this.fest.id}:${dkey}` && !globalThis.__noFest) { st.festSeen = `${this.fest.id}:${dkey}`; this.game.toast(`${this.fest.name}: ${this.fest.irony}`, 7); }
    if (!this.nav || this.nav.rev !== this.rev || this.nav.count !== st.town.cells.length || this.nav.n !== townSize(st)) {
      this.nav = makeNav(st);
      this.nav.rev = this.rev;
      this.nav.count = st.town.cells.length;
      for (const w of Object.values(this.walkers)) w.dest = null;
    }
    for (const id of ownedIds(st)) {
      const home = facts.homeBy[id];
      const job = facts.jobBy[id];
      if (!home && !job) continue; // 家も店も無いIDKは、まだ街にいない
      seen[id] = true;
      const act = activityAt(id, !!job, now);
      let dest = home || job;
      let inside = true; // 着いたら建物の中に入る（外からは見えない）
      if (act === 'work') dest = job;
      else if (act === 'lunch') dest = lunchShopOf(st, id, facts) || home || job;
      else if (act === 'free' || act === 'holiday') {
        const h = hangoutOf(st, id, facts);
        dest = h || baseOf(st, id, facts);
        inside = false;
      } else if (act === 'sleep' && !home) inside = false; // 家が無いと、店の前で寝る
      // 昼の二宮金次郎像: 寝ている時間も、お気に入りの場所（学校）か家の前に、石像として立っている（夜になると歩きだす）
      const statue = act === 'sleep' && !!IDK_BY_ID[id].ability.statue && !isNight(now);
      if (statue) { dest = hangoutOf(st, id, facts) || baseOf(st, id, facts) || dest; inside = false; }
      // 通勤: 行き先が遠く、路線が使えるなら、駅まで歩く → 電車に乗る → 降りて歩く
      const w0 = this.walkers[id];
      if (w0 && this.lines.length) {
        const cm = w0.commute;
        if (cm && cm.final !== dest && cm.phase !== 'ride') w0.commute = null; // 途中で行き先が変わったら、やめる
        if (!w0.commute && w0.final !== dest) {
          const dd = doorOf(dest);
          const plan = planCommute(this.lines, w0.x, w0.y, dd.x, dd.y);
          if (plan) w0.commute = { ...plan, final: dest, phase: 'to' };
        }
        w0.final = dest;
        if (w0.commute) {
          const c2 = w0.commute;
          const line = this.lines[c2.line];
          const train = this.trains[c2.line];
          if (!line || !train) w0.commute = null;
          else if (c2.phase === 'ride') {
            if (train.stop === c2.to) {
              // 着いた: 降りる駅の入口に現れて、あとは歩く
              const out = doorOf(line.stops[c2.to].cell);
              const od = dirOf(line.stops[c2.to].cell);
              Object.assign(w0, { x: out.x + od.x * 0.4, y: out.y + od.y * 0.4, riding: null, commute: null, dest: null, inside: false });
            } else { w0.inside = true; w0.act = act; continue; } // 乗っている間
          } else {
            const from = line.stops[c2.from].cell;
            const fd = doorOf(from);
            if (c2.phase === 'to' && Math.abs(w0.x - fd.x) + Math.abs(w0.y - fd.y) < 1.6) c2.phase = 'wait';
            if (c2.phase === 'wait' && train.stop === c2.from) { c2.phase = 'ride'; w0.riding = train; w0.inside = true; w0.act = act; continue; }
            dest = from; // 駅の前で待つ
            inside = false;
          }
        }
      } else if (w0) { w0.commute = null; w0.riding = null; }
      // 入口（手前の辺のまんなか）へ向かう。外で過ごすときは、重ならないよう少しずらして手前に立つ
      const k = id.length * 7 + id.charCodeAt(0);
      const door = doorOf(dest);
      const dir = dest.type ? dirOf(dest) : { x: 0, y: 1 };
      const side = inside ? 0 : ((k % 5) - 2) * 0.28; // 入口の左右へのずれ
      const front = inside ? -0.1 : 0.3 + (k % 3) * 0.22; // 入口から外へ出る長さ
      const tx = door.x + dir.y * side + dir.x * front;
      const ty = door.y + dir.x * side + dir.y * front;
      let w = this.walkers[id];
      if (!w) w = this.walkers[id] = { x: tx, y: ty, face: 1, sayT: 0, say: '' };
      if (w.dest !== dest) {
        w.goal = goalTile(this.nav, dest);
        w.near = false;
        w.field = w.goal ? fieldTo(this.nav, w.goal) : null;
      }
      Object.assign(w, { id, tx, ty, inside, act, dest, statue });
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
        const playing = a.dest && (a.dest.type === 'park' || a.dest.type === 'swing');
        const friends = a.id && b.id && isFriend(a.id, b.id); // 相性の良い仲間は話が弾む
        const who = Math.random() < 0.5 ? a : b;
        // ふだんの立ち話は、そのIDKの台詞（data/text.js）。遊んでいるとき・相性の良い仲間どうしは共通の短い言葉
        let lines = playing ? PLAY_LINES : friends ? FRIEND_LINES : IDK_LINES[who.id]?.chat || FRIEND_LINES;
        const lv = this.facts.city;
        const st = this.game.state;
        // 街の段階ごとの立ち話（data/cityText.js）。「人間を見た」うわさが始まっていれば、その話もまじる
        if (!playing && lv >= 1 && CITY_CHAT[lv][who.id] && Math.random() < 0.45) lines = [CITY_CHAT[lv][who.id]];
        if (!playing && st.humanRumor && Math.random() < 0.15) lines = HUMAN_CHAT;
        if (!playing && this.fest && Math.random() < 0.35) lines = this.fest.chat; // 行事の間の立ち話
        else if (!playing && this.season === 'summer' && Math.random() < 0.12) lines = [SUMMER_CHAT];
        // だれかが「なんだか、人間みたいだね」と言い、みんなが黙る（段階ごとに1回だけ）
        if (lv >= 1 && !(st.cityTalk || {})[lv] && who.sayT <= 0 && !(this.hushT > 0)) {
          (st.cityTalk ||= {})[lv] = true;
          who.say = LIKE_HUMANS;
          who.sayT = 3.2;
          who.play = false;
          this.hushT = 5; // このあと、みんなが黙る
          this.game.save();
          return;
        }
        if (this.hushT > 0) return;
        if (who.sayT <= 0) {
          who.say = lines[Math.floor(Math.random() * lines.length)];
          who.sayT = 2.2;
          who.play = playing;
        }
      }
    }
  }

  // ---- 電車（駅があり、線路が3マス以上つながっていると、線路の上を行ったり来たりする） ----
  // 線路の道すじ: 端のマスから、つながっている線路を順にたどったもの
  railPath() {
    const st = this.game.state;
    const map = this.facts.map;
    const rails = st.town.cells.filter((c) => c.type === 'rail');
    if (rails.length < 3 || !st.town.cells.some((c) => c.type === 'station')) return null;
    const nb = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => map.get((c.x + dx) * 1000 + c.y + dy)).filter((o) => o && o.type === 'rail');
    let best = [];
    for (const start of rails.filter((c) => nb(c).length <= 1).slice(0, 4).concat(rails[0])) {
      const path = [start];
      const used = new Set(path);
      for (let cur = start; ;) {
        const next = nb(cur).find((o) => !used.has(o));
        if (!next) break;
        path.push(next);
        used.add(next);
        cur = next;
      }
      if (path.length > best.length) best = path;
    }
    return best.length >= 3 ? best : null;
  }
  runTrain(dt) {
    if (!this.train || this.train.rev !== this.rev) {
      // 路線と踏切は、置いてある物が変わったときだけ作り直す
      this.lines = buildLines(this.game.state);
      this.trains = this.lines.map(newTrain);
      this.crossings = findCrossings(this.game.state);
      for (const w of Object.values(this.walkers)) { w.commute = null; w.riding = null; w.final = null; }
      const path = this.lines.length ? null : this.railPath(); // 路線が無ければ、今までどおり線路の端から端まで走る
      this.train = { rev: this.rev, path, pos: 0, dir: 1, face: 1, x: 0, y: 0, dx: 1, dy: 0 };
    }
    for (const t of this.trains) stepTrain(t, dt, T.trainSpeed);
    const tr = this.train;
    const all = this.trainList();
    this.downs = this.crossings.length && all.length ? this.crossings.filter((c) => gateDown(c, all)) : [];
    if (!tr.path) return;
    const last = tr.path.length - 1;
    tr.pos += tr.dir * T.trainSpeed * dt;
    if (tr.pos >= last) { tr.pos = last; tr.dir = -1; }
    if (tr.pos <= 0) { tr.pos = 0; tr.dir = 1; }
    const i = Math.min(last - 1, Math.floor(tr.pos));
    const a = tr.path[i];
    const b = tr.path[i + 1];
    const f = tr.pos - i;
    tr.x = a.x + (b.x - a.x) * f + 0.5;
    tr.y = a.y + (b.y - a.y) * f + 0.5;
    const dx = (b.x - a.x) * tr.dir;
    tr.dx = dx;
    tr.dy = (b.y - a.y) * tr.dir;
    if (dx) tr.face = dx > 0 ? 1 : -1; // 左へ進むときは反転する
  }
  // いま走っている電車の一覧（路線の電車。路線が無ければ、今までどおりの1本）
  trainList() {
    return this.trains.length ? this.trains : this.train && this.train.path ? [this.train] : [];
  }
  // 駅の行列（朝と夕方だけ。見た目だけ）: 駅ごとに、並んでいる数と場所
  stationQueues(now) {
    if (!isRush(now)) return [];
    const st = this.game.state;
    const n = Math.min(CITY.transit.queueMax, Math.max(2, Math.ceil(this.facts.residents / 2)));
    return st.town.cells.filter((c) => c.type === 'station' && c.worker).map((c) => {
      const door = doorOf(c);
      const d = dirOf(c);
      return { cell: c, spots: Array.from({ length: n }, (_, i) => ({ x: door.x + d.x * 0.5 - d.y * (i * 0.42 + 0.6), y: door.y + d.y * 0.5 + Math.abs(d.x) * (i * 0.42 + 0.6) + (d.y ? 0.1 * (i % 2) : 0) })) };
    });
  }

  // ---- 座標（gx, gy はマス。画面では右が +x、手前が +y） ----
  get ts() { return T.tile * this.cam.zoom; }
  origin() {
    const half = (townSize(this.game.state) * this.ts) / 2;
    return { x: W / 2 - half + this.cam.x, y: 388 - half + this.cam.y }; // 上の帯（60点）をのぞいた範囲のまんなか
  }
  // マスの左上の、画面での位置
  toScreen(gx, gy) {
    const o = this.origin();
    return { x: o.x + gx * this.ts, y: o.y + gy * this.ts };
  }
  toGrid(sx, sy) {
    const o = this.origin();
    return { x: Math.floor((sx - o.x) / this.ts), y: Math.floor((sy - o.y) / this.ts) };
  }
  onDrag(dx, dy) {
    this.camGo = null;
    const lim = 300 + (townSize(this.game.state) * this.ts) / 2;
    this.cam.x = Math.max(-lim, Math.min(lim, this.cam.x + dx));
    this.cam.y = Math.max(-lim, Math.min(lim, this.cam.y + dy));
  }
  onZoom(f, cx, cy) {
    // 指（カーソル）の下の地点が動かないように、カメラをずらす
    this.camGo = null;
    const o = this.origin();
    const gx = (cx - o.x) / this.ts;
    const gy = (cy - o.y) / this.ts;
    this.cam.zoom = Math.max(0.12, Math.min(2.5, this.cam.zoom * f));
    const p = this.toScreen(gx, gy);
    this.cam.x += cx - p.x;
    this.cam.y += cy - p.y;
  }
  // 置く・動かすときの左上のマス。大きい建物は、タップした所がまんなかに来るようにする。
  anchor(def, g) {
    const off = Math.floor(((def.size || 1) - 1) / 2);
    return { x: g.x - off, y: g.y - off };
  }

  // ---- 操作 ----
  onTap(x, y) {
    const game = this.game;
    const st = game.state;
    const g = this.toGrid(x, y);
    if (this.mode === 'build') {
      const def = BUILDING_BY_ID[this.buildType];
      if (!def) return;
      const a = this.anchor(def, g);
      if (unlockText(st, def)) { game.toast(`${def.name}は、${unlockText(st, def)}`); return; }
      if (!canBuild(st, def)) { game.toast(`${def.name}は、街に1軒だけです`); return; }
      if (!canPlace(st, def, a.x, a.y)) { game.toast(def.size > 1 ? `そこには置けません（${def.size}×${def.size}マスの空きが要ります）` : 'そこには置けません'); return; }
      if (st.orbs < def.cost) { game.toast('霊玉が足りません'); return; }
      st.orbs -= def.cost;
      const fxNew = this.preview(def.id, a.x, a.y); // 置く前に、その場所で付く効果を調べておく
      st.town.cells.push(newCell(st, def.id, a.x, a.y, { product: def.products ? def.products[0] : null, rot: def.kind === 'ground' ? 0 : this.buildRot }));
      if (fxNew.text) game.toast(`${def.name}: ${fxNew.text}`, 3);
      this.rev++;
      game.sfx('deploy');
      game.save();
    } else if (this.mode === 'move') {
      const def = BUILDING_BY_ID[this.selected.type];
      const a = this.anchor(def, g);
      if (!canPlace(st, def, a.x, a.y, this.selected)) { game.toast(def.size > 1 ? `そこには置けません（${def.size}×${def.size}マスの空きが要ります）` : 'そこには置けません'); return; }
      const fxNew = this.preview(def.id, a.x, a.y, this.selected);
      this.selected.x = a.x;
      this.selected.y = a.y;
      if (fxNew.text) game.toast(`${def.name}: ${fxNew.text}`, 3);
      this.rev++;
      this.mode = 'view';
      this.tick = 1;
      game.sfx('deploy');
      game.save();
    } else {
      // IDKをタップすると、吹き出し（名前・今していること・機嫌）。それ以外は、建物をえらぶ
      this.talk = null;
      const who = this.walkerAt(x, y);
      if (who) { this.selected = null; this.openTalk(who); game.sfx('tap'); return; }
      this.selected = cellAt(st, g.x, g.y);
      if (this.selected) game.sfx('tap');
    }
  }
  collect(cell) {
    const r = collectCell(this.game.state, cell);
    if (r) {
      mark(this.game.state, 'collect');
      this.game.toast(`${r.name} を${r.n}個 受け取りました`);
      this.game.sfx('get');
      this.game.save();
    }
  }
  // 建物を90度回す（入口の向きが変わる）
  rotate(cell) {
    cell.rot = ((cell.rot || 0) + 1) % 4;
    this.rev++;
    this.tick = 1;
    this.game.sfx('tap');
    this.game.save();
  }
  // 撤去。住人や店員のいる建物は、確認してから。
  askRemove(cell) {
    if (cell.residents.length || cell.worker) this.confirmRemove = true;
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
  // 家: タップしたIDKを住ませる／すでに住んでいれば出す（3体まで。続けてえらべる）。店: 店員を決める。
  assign(cell, id) {
    const st = this.game.state;
    if (this.chooser === 'owner') {
      if (roomOf(cell, id)) moveOut(cell, id);
      else if (!moveIn(st, cell, id)) { this.game.toast(`この家はいっぱいです（${houseCap(cell)}体まで）`); return; }
      if (roomOf(cell, id)) mark(st, 'house');
      this.tick = 1;
      this.game.sfx('tap');
      this.game.save();
      return;
    }
    // 建て替えた店（店員が2体以上）は、家と同じく、タップで加える／外す
    if (workerMax(cell) > 1 && id) {
      if (!toggleWorker(st, cell, id)) { this.game.toast(`この店の店員は${workerMax(cell)}体までです`); return; }
      mark(st, 'shop');
      this.tick = 1;
      this.game.sfx('tap');
      this.game.save();
      return;
    }
    assignWorker(st, cell, id);
    if (id) { mark(st, 'shop'); this.game.tip('holiday'); } // はじめての「休日」の説明
    this.chooser = null;
    this.tick = 1;
    this.game.save();
  }

  // ---- となり同士の効果 ----
  // 下見: その種類のものをその場所に置いたときに付く効果（＋／−）。同じ場所なら、調べ直さない
  preview(type, x, y, moving = null) {
    const key = `${type}|${x}|${y}|${moving ? moving.uid : 0}|${this.rev}`;
    if (this.pre && this.pre.key === key) return this.pre;
    const r = previewNear(this.game.state, type, x, y, moving);
    const parts = [...r.own.map(nearLabel), ...r.around.map((e) => `まわりの${e.n}軒に${nearLabel(e)}`)];
    return (this.pre = { key, ...r, text: parts.join('　') });
  }
  onHover(x, y) { this.hoverG = y > 60 ? this.toGrid(x, y) : null; }
  // 建てる・動かすとき: カーソルの下（指の端末では、最後にタップした所）に置いたら付く効果を、上に出す
  drawPreview(ctx) {
    const def = BUILDING_BY_ID[this.mode === 'build' ? this.buildType : this.selected && this.selected.type];
    const g = this.hoverG || this.hover || this.tapped;
    if (!def || !g || g.x < -50) return;
    const a = this.anchor(def, g);
    const pre = this.preview(def.id, a.x, a.y, this.mode === 'move' ? this.selected : null);
    if (!pre.text) return;
    const parts = [...pre.own.map((e) => [nearLabel(e), e.sign]), ...pre.around.map((e) => [`まわりの${e.n}軒に${nearLabel(e)}`, e.sign])];
    let x = W / 2 - parts.reduce((s2, [t]) => s2 + t.length * 17 + 30, 0) / 2;
    for (const [t, sign] of parts) {
      const w = t.length * 17 + 22;
      panel(ctx, { x, y: 104, w, h: 32 }, { fill: sign > 0 ? 'rgba(30,70,45,0.92)' : 'rgba(90,30,30,0.92)', stroke: sign > 0 ? '#6fd08c' : '#ff9a8a', radius: 16 });
      text(ctx, t, x + w / 2, 121, { size: 16, align: 'center', color: sign > 0 ? '#c8f5cf' : '#ffd0c8' });
      x += w + 8;
    }
  }

  // ---- 建て替え（同じ場所で上へ育てる。元に戻すこともできる）----
  drawUpgrade(ctx, cell) {
    const game = this.game;
    const st = game.state;
    const def = BUILDING_BY_ID[cell.type];
    const U = CITY.upgrade;
    const chk = upgradeCheck(st, cell, this.facts.city ?? cityStage(st));
    ui.block(ctx);
    const p = { x: W / 2 - 400, y: 120, w: 800, h: 470 };
    panel(ctx, p, { fill: '#2a2438' });
    text(ctx, `${def.name}の建て替え`, p.x + 30, p.y + 40, { size: 26, color: '#ffd35c' });
    const kind = chk.kind;
    const info = (s) => (kind === 'house' ? `${U.house.names[s]}（定員${U.house.cap[s]}）` : kind === 'shop' ? `${U.shop.names[s]}（店員${U.shop.workers[s]}・在庫の上限×${U.shop.capMul[s]}）` : s === 1 ? 'そのまま' : `${U.facility.names[s]}${cell.type === 'station' && s === 3 ? '（駅ビル）' : ''}`);
    text(ctx, `いま: ${stageOf(cell)}段階　${info(stageOf(cell))}`, p.x + 30, p.y + 92, { size: 20 });
    if (chk.next) {
      text(ctx, `つぎ: ${chk.next}段階　${info(chk.next)}`, p.x + 30, p.y + 130, { size: 20, color: '#9fe0ff' });
      if (kind === 'facility') text(ctx, `増築の効果: ${U.facility.effect[cell.type] || '—'}`, p.x + 30, p.y + 164, { size: 16, bold: false, color: '#bfeaff', maxW: p.w - 60 });
      else text(ctx, kind === 'house' ? '占めるマスは変わらず、上へ伸びる。部屋が増える。' : '占めるマスは変わらず、上へ伸びる。店員が増えると、店員ごとに生産する（2体目からは速さが半分）。', p.x + 30, p.y + 164, { size: 16, bold: false, color: '#c9c0da', maxW: p.w - 60 });
      text(ctx, `かかる霊玉: ${chk.cost}`, p.x + 30, p.y + 206, { size: 20, color: st.orbs >= chk.cost ? '#bfeaff' : '#ff9a8a' });
      if (chk.lacks.length) wrapText(ctx, `足りないもの: ${chk.lacks.join(' ／ ')}`, p.x + 30, p.y + 246, p.w - 60, 26, { size: 17, color: '#ff9a8a' });
      else text(ctx, '条件は、そろっている', p.x + 30, p.y + 246, { size: 17, color: '#6fd08c' });
    } else text(ctx, 'これ以上は、上へ伸ばせない', p.x + 30, p.y + 130, { size: 20, color: '#c9c0da' });
    const back = downgradeBlock(cell);
    if (stageOf(cell) > 1) text(ctx, back ? `元に戻すには: ${back}` : '元に戻すこともできる（霊玉は返らない）', p.x + 30, p.y + 330, { size: 15, bold: false, color: '#c9c0da', maxW: p.w - 60 });
    ui.button(ctx, { x: p.x + 30, y: p.y + 380, w: 260, h: 64 }, chk.next ? `建て替える（霊玉${chk.cost}）` : '建て替える', () => {
      if (!upgrade(st, cell, this.facts.city ?? cityStage(st))) return;
      this.upg = false;
      this.rev++;
      this.tick = 1;
      game.toast(`${def.name}を建て替えた（${stageName(cell) || `${stageOf(cell)}段階`}）`);
      game.sfx('deploy');
      game.save();
    }, { size: 19, fill: '#b0503f', enabled: chk.ok, id: '建て替える' });
    ui.button(ctx, { x: p.x + 304, y: p.y + 380, w: 220, h: 64 }, '元に戻す', () => {
      if (!downgrade(cell)) return;
      this.rev++;
      this.tick = 1;
      game.toast(`${def.name}を、1段階もどした`);
      game.sfx('tap');
      game.save();
    }, { size: 19, enabled: stageOf(cell) > 1 && !back, id: '元に戻す' });
    ui.button(ctx, { x: p.x + p.w - 230, y: p.y + 380, w: 200, h: 64 }, 'とじる', () => { this.upg = false; }, { size: 20, id: '建て替えをとじる' });
  }

  // ---- 住民のおねがい ----
  // 印を出す場所（街のマス）。外にいれば本人の頭の上、建物の中にいれば家の上
  requestMarks() {
    const st = this.game.state;
    return requestList(st).map((r) => {
      const w = this.walkers[r.id];
      if (w && !(w.inside && !w.moving)) return { r, x: w.x, y: w.y, cell: null };
      const home = this.facts.homeBy[r.id] || (w && w.dest);
      return home ? { r, x: home.x + sizeOf(home) / 2, y: home.y, cell: home } : null;
    }).filter(Boolean);
  }
  // 印（ふきだしに「！」。かなえられるものは緑の「♪」）。タップで、おねがいの窓が開く
  drawRequestMark(ctx, m, x, y) {
    const ok = requestState(this.game.state, m.r).ok;
    const bob = Math.sin(this.t * 4 + m.r.uid) * 3;
    const rad = 15;
    ctx.fillStyle = ok ? '#c8f5cf' : '#fff2b8';
    ctx.strokeStyle = '#1d1826';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y + bob, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 5, y + bob + rad - 2); ctx.lineTo(x, y + bob + rad + 8); ctx.lineTo(x + 5, y + bob + rad - 2);
    ctx.fill();
    text(ctx, ok ? '♪' : '！', x, y + bob + 1, { size: 19, align: 'center', color: ok ? '#1f7a3a' : '#c0443a' });
    if (this.mode === 'view') ui.hit({ x: x - 26, y: y - 26, w: 52, h: 56 }, () => { this.reqOpen = true; this.game.sfx('tap'); }, `おねがい:${m.r.id}`);
  }
  drawRequests(ctx) {
    const game = this.game;
    const st = game.state;
    const Q = CONFIG.requests;
    const list = requestList(st);
    ui.block(ctx);
    const p = { x: W / 2 - 480, y: 62, w: 960, h: 600 };
    panel(ctx, p, { fill: '#2a2438' });
    text(ctx, REQUEST.title, p.x + 30, p.y + 36, { size: 26, color: '#ffd35c' });
    text(ctx, REQUEST.note, p.x + 30, p.y + 70, { size: 15, bold: false, color: '#c9c0da', maxW: p.w - 60 });
    list.forEach((r, i) => {
      const y = IDK_BY_ID[r.id];
      const s = requestState(st, r);
      const row = { x: p.x + 24, y: p.y + 92 + i * 140, w: p.w - 48, h: 130 };
      panel(ctx, row, { fill: s.ok ? '#2f4a3a' : '#3a3350', stroke: s.ok ? '#6fd08c' : 'rgba(255,255,255,0.25)' });
      drawIdk(ctx, { id: r.id, form: st.idk[r.id].form, shiny: !!st.idk[r.id].shinyOn, name: idkName(st, r.id), color: y.color, x: row.x + 58, y: row.y + 58, r: 40 });
      text(ctx, y.name, row.x + 58, row.y + 114, { size: 14, align: 'center', maxW: 110 });
      wrapText(ctx, quote(requestLine(r)), row.x + 122, row.y + 30, row.w - 430, 26, { size: 19, bold: true });
      text(ctx, s.need, row.x + 122, row.y + 88, { size: 16, color: '#bfeaff', maxW: row.w - 430 });
      if (s.how) text(ctx, s.how, row.x + 122, row.y + 112, { size: 14, bold: false, color: '#ffb0a0', maxW: row.w - 430 });
      const done = () => {
        const res = fulfilRequest(st, r);
        if (!res) return;
        game.toast(`${y.name}${quote(res.line)}　霊玉+${res.orbs}${res.evidence ? `・証拠「${res.evidence}」` : ''}`, 4);
        if (res.capped) game.toast(REQUEST.capped, 4);
        if (res.evidence) game.tip('evidence');
        const w = this.walkers[r.id];
        if (w) { w.say = '♪'; w.sayT = 3; }
        this.tick = 1;
        game.sfx('get');
        game.save();
      };
      ui.button(ctx, { x: row.x + row.w - 296, y: row.y + 30, w: 160, h: 70 }, s.cost ? `かなえる（霊玉${s.cost}）` : 'かなえる', done, { size: s.cost ? 15 : 22, fill: '#3d7a52', enabled: s.ok, id: `かなえる:${r.id}` });
      ui.button(ctx, { x: row.x + row.w - 126, y: row.y + 30, w: 112, h: 70 }, 'ことわる', () => {
        declineRequest(st, r);
        game.toast(fill(REQUEST.declined, { name: y.name }));
        game.save();
      }, { size: 18, id: `ことわる:${r.id}` });
    });
    if (!list.length) text(ctx, 'いまは、だれも困っていないようだ', W / 2, p.y + 250, { size: 22, align: 'center', color: '#c9c0da', bold: false });
    const R = st.requests || { orbs: 0, made: 0 };
    text(ctx, `今日もらったお礼の霊玉 ${R.orbs} / ${Q.orbCap}　今日のおねがい ${R.made} / ${Q.perDay}件（同時に${Q.max}件まで）`, p.x + 30, p.y + p.h - 44, { size: 16, bold: false, color: '#c9c0da', maxW: p.w - 280 });
    ui.button(ctx, { x: p.x + p.w - 230, y: p.y + p.h - 74, w: 200, h: 56 }, 'とじる', () => { this.reqOpen = false; }, { size: 20, id: 'おねがいをとじる' });
  }

  // ---- 描画 ----
  // 草地と、地面に敷くもの（道・土・池・線路）は、1枚の絵に描いておいて毎フレームはそれを貼るだけにする。
  // 設置物を動かしたとき・拡大率が変わったときだけ作り直す。大きすぎるときは作り置きせず、見えている所だけ直接描く。
  paintGround(g, ox, oy, ts, n, skip, visible) {
    const st = this.game.state;
    const map = this.facts.map;
    // 草地（うすい市松もよう）
    const land = LAND_SEASON[seasonLookNow()] || LAND_COLORS;
    g.fillStyle = land[0];
    g.fillRect(ox, oy, n * ts, n * ts);
    if (ts >= 10) {
      g.fillStyle = land[1];
      for (let gx = 0; gx < n; gx++) {
        for (let gy = gx % 2; gy < n; gy += 2) {
          if (!visible || visible(ox + gx * ts, oy + gy * ts)) g.fillRect(ox + gx * ts, oy + gy * ts, ts, ts);
        }
      }
    }
    for (const c of st.town.cells) {
      if (BUILDING_BY_ID[c.type].kind !== 'ground' || c === skip) continue;
      const x = ox + c.x * ts;
      const y = oy + c.y * ts;
      if (visible && !visible(x, y)) continue;
      const same = (dx, dy) => { const o = map.get((c.x + dx) * 1000 + c.y + dy); return !!o && o.type === c.type && o !== skip; };
      drawGround(g, c.type, x, y, ts, { u: same(0, -1), d: same(0, 1), l: same(-1, 0), r: same(1, 0) }, this.facts.city);
    }
  }
  drawLand(ctx, n) {
    const ts = this.ts;
    const o = this.origin();
    const size = n * ts;
    // 土地のふち（少し厚みを見せる）
    ctx.fillStyle = '#4a4034';
    ctx.fillRect(o.x - 4, o.y - 4, size + 8, size + 8 + 10 * this.cam.zoom);
    const skip = this.mode === 'move' ? this.selected : null;
    const px = Math.abs(ctx.getTransform().a); // 画面の細かさ
    if (size * px > 4096) {
      this.paintGround(ctx, o.x, o.y, ts, n, skip, (x, y) => x > -ts && x < W && y > -ts && y < H);
      return;
    }
    const key = `${n}|${ts}|${px}|${this.rev}|${skip ? skip.uid : 0}|${this.game.state.town.cells.length}|${this.facts.city}|${seasonLookNow()}`;
    if (!this.ground || this.ground.key !== key) {
      const canvas = this.ground ? this.ground.canvas : document.createElement('canvas');
      canvas.width = Math.ceil(size * px);
      canvas.height = Math.ceil(size * px);
      const g = canvas.getContext('2d');
      g.scale(px, px);
      this.paintGround(g, 0, 0, ts, n, skip, null);
      this.ground = { key, canvas };
    }
    ctx.drawImage(this.ground.canvas, o.x, o.y, size, size);
  }

  draw(ctx) {
    this.drawWorld(ctx);
    if (!this.photo) this.drawUI(ctx); // 写真モード（立体の街）では、ボタンや文字を出さない
  }
  // 街そのもの（地面・建物・住民）。立体の街は、ここだけを置き換える
  drawWorld(ctx) {
    const game = this.game;
    const st = game.state;
    const tod = timeOfDay();
    const n = townSize(st);
    const ts = this.ts;
    const night = tod === 'night';
    const evening = tod === 'evening';
    const now = new Date();
    const o = this.origin();
    if (this.facts.rev !== this.rev) { this.facts = townFacts(st); this.facts.rev = this.rev; } // 設置物が動いたら、すぐ数え直す

    drawSky(ctx, tod, FULL.x, 0, FULL.w, H);
    this.drawLand(ctx, n);
    // 建てる・動かすときは、マスの線を出す（大きい建物の置き場を数えやすいように）
    if (this.mode !== 'view' && ts >= 14) {
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        ctx.moveTo(o.x + i * ts, o.y); ctx.lineTo(o.x + i * ts, o.y + n * ts);
        ctx.moveTo(o.x, o.y + i * ts); ctx.lineTo(o.x + n * ts, o.y + i * ts);
      }
      ctx.stroke();
    }
    // 夕方と夜は、地面を先に暗くする（建物は、窓の明かりを残した絵を上に描く）
    if (TINT[tod]) {
      ctx.fillStyle = TINT[tod];
      ctx.fillRect(FULL.x, 0, FULL.w, H);
    }

    // 建物・置き物と住民を、奥（上）から手前（下）へ描く
    const gs = this.photo ? null : this.glowSpot(); // 「さがす」で光らせている場所
    const glowCell = gs && gs.cell;
    const names = st.settings.townNames === true; // 設定の「名前をいつも表示」
    const marks = [];
    const things = [];
    for (const c of st.town.cells) {
      const def = BUILDING_BY_ID[c.type];
      if (def.kind === 'ground' && !(this.mode === 'move' && this.selected === c)) continue; // 地面に敷くものは、作り置きの絵に入っている
      const s = def.size || 1;
      const x = o.x + c.x * ts;
      const y = o.y + c.y * ts;
      if (x > W || y > H + ts || x + s * ts < 0 || y + s * ts < -ts) continue;
      const moving = this.mode === 'move' && this.selected === c;
      // 窓の明かり: 店は店員が働いているとき、家は起きている住人が中にいるとき。街灯は夜いつも。
      let on = !!def.light;
      let label = null;
      if (def.kind === 'shop') {
        const act = c.worker ? activityAt(c.worker, true, now) : null; // 店員は働き手なので、店を探し直さずに引ける
        on = workersOf(c).some((w) => activityAt(w, true, now) === 'work');
        label = !c.worker ? '閉店' : on ? '営業中' : act === 'lunch' ? '昼休み' : '準備中';
        // 町からは、食事どきの食べ物の店に行列ができる。都市からは、夜になっても窓の明かりが消えない
        if (on && def.food && this.facts.city >= CITY.life.queueFrom && [11, 12, 18].includes(now.getHours())) label = '行列';
        if (c.worker && night && this.facts.city >= CITY.life.nightLitFrom) on = true;
      } else if (def.kind === 'house') {
        const inside = c.residents.map((r) => this.walkers[r.id]).filter((w) => w && w.dest === c && w.inside && !w.moving); // この家の中にいる住人
        on = inside.some((w) => w.act !== 'sleep');
        label = !c.residents.length ? '空き家' : inside.length && inside.every((w) => w.act === 'sleep') ? 'Zzz' : null;
      }
      // 夜でも、えらんだ建物・「さがす」で光らせている建物は、暗くしない
      const bright = night && (c === this.selected || c === glowCell);
      const mode = bright ? 'lit' : night ? (on ? 'night' : 'dark') : evening && on ? 'lit' : 'day';
      things.push({ depth: c.y + s, draw: () => {
        drawBuilding(ctx, def, x, y, ts, { mode, alpha: moving ? 0.4 : 1 });
        // 建て替えた建物は、絵の上に階数の印
        if (c.stage > 1) {
          const bw = Math.max(26, ts * 0.62);
          const bh = Math.max(14, ts * 0.34);
          panel(ctx, { x: x + s * ts - bw - 2, y: y - bh * 0.4, w: bw, h: bh }, { fill: c.stage >= 3 ? '#8a4a2a' : '#5a4a80', stroke: '#ffd35c', radius: 5 });
          text(ctx, `${c.stage}階`, x + s * ts - bw / 2 - 2, y + bh * 0.12, { size: Math.max(10, Math.round(bh * 0.7)), align: 'center' });
        }
        // 建て替えの演出: 足場が組まれて、外れる
        const age = (Date.now() - (c.builtT || 0)) / 1000;
        if (age >= 0 && age < CITY.upgrade.scaffold) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, age / 0.3, (CITY.upgrade.scaffold - age) / 0.5));
          ctx.strokeStyle = '#8a6a3a';
          ctx.lineWidth = Math.max(2, ts * 0.05);
          ctx.beginPath();
          const w = s * ts;
          for (let i = 0; i <= 4; i++) { ctx.moveTo(x + (w * i) / 4, y - ts * 0.3); ctx.lineTo(x + (w * i) / 4, y + w); }
          for (let j = 0; j <= 4; j++) { const yy = y - ts * 0.3 + ((w + ts * 0.3) * j) / 4; ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); }
          ctx.stroke();
          ctx.restore();
        }
      } });
      if (def.kind === 'shop' || def.kind === 'house') marks.push({ c, x, y, s, label, on }); // 家と店は、上に顔の丸（か「空き」の印）をいつも出す
    }
    const r = IDK_R * ts;
    for (const [id, w] of Object.entries(this.walkers)) {
      if (w.inside && !w.moving) continue; // 建物の中にいる
      const x = o.x + w.x * ts;
      const y = o.y + w.y * ts;
      if (x < -ts || x > W + ts || y < -ts || y > H + ts) continue;
      const pondK = IDK_BY_ID[id].ability.hidden && !w.moving && w.dest && w.dest.type === 'pond'; // クラーケンは、池では触手だけ出す
      things.push({
        depth: pondK ? w.dest.y + 1.2 : w.y,
        draw: () => {
          const hop = w.moving ? Math.abs(Math.sin(this.t * 7 + w.x)) * 0.06 * ts : w.play && w.sayT > 0 ? Math.abs(Math.sin(this.t * 9)) * 0.12 * ts : 0;
          if (pondK) { drawTentacles(ctx, o.x + (w.dest.x + 0.5) * ts, o.y + (w.dest.y + 0.62) * ts, ts, this.t); return; } // クラーケンは、池では触手だけ出す
          if (night) { ctx.fillStyle = 'rgba(255,240,200,0.2)'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.05, r * 1.15, r * 0.42, 0, 0, Math.PI * 2); ctx.fill(); } // 夜は、足元にうすい明かりを敷いて、暗い地面に埋もれないようにする
          drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: IDK_BY_ID[id].color, x, y: y - r * 1.3 - hop, r, facing: w.face, air: true, wide: true });
          if (w.act === 'sleep' && !w.moving && !w.statue) text(ctx, 'Zzz', x + r, y - r * 2.8, { size: Math.max(9, Math.round(0.3 * ts)), color: '#cfe0ff', outline: true });
          if (names && ts >= 16) { const fs = Math.max(12, Math.min(17, Math.round(0.24 * ts))); text(ctx, idkName(st, id), x, y - r * 2.62 - hop - fs * 0.8, { size: fs, align: 'center', outline: true }); }
        },
      });
    }
    const rush = isRush(now);
    for (const tr of this.trainList()) {
      things.push({
        depth: tr.y + 0.5,
        draw: () => {
          const img = buildingImage('train', night ? 'night' : evening ? 'lit' : 'day');
          const w = ts * 2.4;
          const x = o.x + tr.x * ts;
          const y = o.y + (tr.y + 0.42) * ts; // 車輪が線路に乗る高さ
          if (!img) { ctx.fillStyle = '#4a6a4a'; ctx.fillRect(x - w / 2, y - w * 0.4, w, w * 0.4); return; }
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(tr.face, 1);
          ctx.drawImage(img, -w / 2, -w, w, w);
          ctx.restore();
          // 路線の色の帯と、朝夕の窓の顔（ぎゅうぎゅうに並ぶ）
          if (tr.line) { ctx.fillStyle = tr.line.color; ctx.fillRect(x - w * 0.42, y - w * 0.44, w * 0.84, Math.max(2, ts * 0.07)); }
          if (rush) {
            ctx.fillStyle = '#f4efe6';
            ctx.strokeStyle = '#1d1826';
            ctx.lineWidth = 1;
            for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(x - w * 0.33 + i * w * 0.11, y - w * 0.3 + (i % 2) * ts * 0.03, Math.max(2, ts * 0.075), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
          }
        },
      });
    }
    // 駅の行列（朝と夕方）
    for (const q of this.stationQueues(now)) for (const p of q.spots) {
      things.push({ depth: p.y, draw: () => {
        const x = o.x + p.x * ts, y = o.y + p.y * ts, r = Math.max(3, ts * 0.13);
        ctx.fillStyle = '#e8e2d2'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y - r * 2.4, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillRect(x - r * 0.7, y - r * 1.5, r * 1.4, r * 1.5); ctx.strokeRect(x - r * 0.7, y - r * 1.5, r * 1.4, r * 1.5);
      } });
    }
    // 踏切: 道と線路が交わる所。電車が来ると、遮断機が下りる
    for (const c of this.crossings) {
      const down = this.downs.includes(c);
      things.push({ depth: c.y + 0.2, draw: () => {
        const x = o.x + c.x * ts, y = o.y + c.y * ts;
        ctx.fillStyle = '#3a3a44';
        ctx.fillRect(x + ts * 0.02, y - ts * 0.5, ts * 0.07, ts * 0.9);
        ctx.fillStyle = down && Math.floor(this.t * 4) % 2 ? '#ff5a5a' : '#7a2b2b';
        ctx.beginPath(); ctx.arc(x + ts * 0.055, y - ts * 0.5, Math.max(2, ts * 0.09), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = down ? '#ffd35c' : '#c9c0a0';
        ctx.lineWidth = Math.max(2, ts * 0.07);
        ctx.beginPath();
        ctx.moveTo(x + ts * 0.055, y + ts * 0.1);
        if (down) { if (c.vertical) ctx.lineTo(x + ts * 0.055, y + ts * 1.0); else ctx.lineTo(x + ts * 1.0, y + ts * 0.1); } else ctx.lineTo(x + ts * 0.3, y - ts * 0.55);
        ctx.stroke();
      } });
    }
    things.sort((a, b) => a.depth - b.depth);
    for (const th of things) th.draw();
    // 「さがす」でえらんだもの: 建物は枠を、IDKは足元の輪を、点滅させる（上の矢印は、ほかの印より後に描く）
    if (gs) {
      const blink = 0.55 + 0.45 * Math.sin(this.t * 9);
      ctx.strokeStyle = `rgba(255,236,120,${blink})`;
      ctx.lineWidth = Math.max(4, ts * 0.1);
      if (gs.cell) {
        const sz = sizeOf(gs.cell) * ts;
        ctx.strokeRect(o.x + gs.cell.x * ts - 3, o.y + gs.cell.y * ts - 3, sz + 6, sz + 6);
        ctx.fillStyle = `rgba(255,236,120,${0.22 * blink})`;
        ctx.fillRect(o.x + gs.cell.x * ts, o.y + gs.cell.y * ts, sz, sz);
      } else {
        ctx.beginPath();
        ctx.ellipse(o.x + gs.x * ts, o.y + gs.y * ts - r * 0.05, r * 1.5, r * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 「効果を見る」: 効果の付いている建物を色で示し、名前を添える
    if (this.showFx && !this.photo) {
      for (const c of st.town.cells) {
        const fx = nearOf(c);
        if (!fx.list.length) continue;
        const sz = sizeOf(c) * ts;
        const net = fx.list.reduce((a, e) => a + e.sign, 0);
        ctx.fillStyle = net > 0 ? 'rgba(111,208,140,0.42)' : net < 0 ? 'rgba(255,106,106,0.42)' : 'rgba(255,211,92,0.42)';
        ctx.fillRect(o.x + c.x * ts, o.y + c.y * ts, sz, sz);
        if (ts >= 20) fx.list.forEach((e, i) => text(ctx, nearLabel(e), o.x + c.x * ts + sz / 2, o.y + c.y * ts + 12 + i * 15, { size: 12, align: 'center', color: e.sign > 0 ? '#d8ffe0' : '#ffd8d0', outline: true }));
      }
    }
    // えらんでいるもの・置こうとしている場所の枠
    if (this.selected && this.mode !== 'move') {
      const s = sizeOf(this.selected) * ts;
      ctx.strokeStyle = '#ffd35c';
      ctx.lineWidth = 3;
      ctx.strokeRect(o.x + this.selected.x * ts, o.y + this.selected.y * ts, s, s);
    }
    // 入口の向きの矢印（えらんでいる建物）
    if (this.selected && BUILDING_BY_ID[this.selected.type].kind !== 'ground') {
      const d = dirOf(this.selected);
      const door = doorOf(this.selected);
      const ax = o.x + (door.x + d.x * 0.3) * ts;
      const ay = o.y + (door.y + d.y * 0.3) * ts;
      const k = Math.max(7, ts * 0.22);
      ctx.fillStyle = '#9fe0ff';
      ctx.strokeStyle = '#1d1826';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax + d.x * k, ay + d.y * k);
      ctx.lineTo(ax - d.x * k * 0.6 + d.y * k, ay - d.y * k * 0.6 + d.x * k);
      ctx.lineTo(ax - d.x * k * 0.6 - d.y * k, ay - d.y * k * 0.6 - d.x * k);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // しるし（営業中・閉店・空き家・たまった品物）
    const small = ts < 22; // 引いて見ているときは、だいじなものだけ出す
    const fr = Math.max(ts < 12 ? 5 : V.faceMin, Math.min(V.faceMax, ts * V.face)); // 顔の丸の半径
    this.faceStat.face = this.faceStat.empty = 0;
    this.signs.clear();
    for (const m of marks) {
      const cx = m.x + (m.s * ts) / 2;
      const top = m.y - ts * 0.12;
      // 「閉店」「空き家」は、顔の丸のかわりの「空き」の印で示す
      const lab = m.label && m.label !== '閉店' && m.label !== '空き家' && !small ? m.label : null;
      const ls = Math.max(10, Math.round(0.27 * ts));
      if (lab) {
        text(ctx, lab, cx, top, { size: ls, align: 'center', color: lab === '行列' ? '#ffb86a' : lab === '営業中' ? '#ffd35c' : lab === 'Zzz' ? '#cfe0ff' : '#d8d0e8', outline: true });
      }
      // 持ち主（家）・店員（店）の顔の丸。いつも出す。品物を作る店は、顔のとなりに看板（いま作っている品物の絵。引いて見ているときも出す）
      const sign = this.signOf(m.c);
      const fy = top - (lab ? ls * 0.62 : 0) - fr * 0.9;
      if (!(this.mode === 'move' && this.selected === m.c)) {
        if (!this.photo) this.drawFace(ctx, faceOf(m.c), cx - (sign ? fr * 0.82 : 0), fy, fr);
        if (sign) this.drawSign(ctx, m.c, sign, cx + fr * 1.0, fy, fr * 0.86);
      }
      if (m.c.stock > 0) {
        // たまった品物（タップで受け取る）
        const br = Math.max(9, 0.28 * ts);
        const bx = m.x + br * 0.6;
        const by = m.y + br * 0.6;
        ctx.fillStyle = '#ff5a5a';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        text(ctx, `${m.c.stock}`, bx, by + 1, { size: Math.round(br * 1.1), align: 'center', color: '#fff' });
        if (this.mode === 'view' && !this.chooser && !this.confirmRemove) ui.hit({ x: bx - br * 1.6, y: by - br * 1.6, w: br * 3.2, h: br * 3.2 }, () => this.collect(m.c), `受け取る:${m.c.type}`);
      }
    }
    // 立ち話の吹き出し
    for (const w of Object.values(this.walkers)) {
      if (w.sayT <= 0 || (w.inside && !w.moving) || (this.talk && this.talk.id === w.id)) continue;
      const x = o.x + w.x * ts;
      const bw = Math.max(44, w.say.length * 15 + 16);
      const b = { x: x - bw / 2, y: o.y + w.y * ts - r * 2.6 - 34, w: bw, h: 26 };
      panel(ctx, b, { fill: '#f4efe6', stroke: '#1d1826', radius: 12 });
      text(ctx, w.say, x, b.y + 14, { size: 14, align: 'center', color: '#1d1826' });
    }
    // 「さがす」の矢印と、タップしたIDKの吹き出し（建物の中にいるときは、その建物の上に出す）
    if (gs) this.drawArrow(ctx, o.x + gs.x * ts, gs.cell ? o.y + gs.cell.y * ts - ts * 0.2 - fr * 2 : o.y + gs.y * ts - r * 2.9);
    if (this.talk && !this.photo) {
      const s = this.spotOf(this.talk.id);
      if (s) this.drawTalk(ctx, o.x + s.x * ts, s.cell ? o.y + s.cell.y * ts - ts * 0.2 - fr * 2 : o.y + s.y * ts - r * 2.75);
    }
    // 季節と行事の飾り（門松・豆・桜の敷物・雨・屋台と花火・すすきとだんご・かぼちゃ・電飾・雪）
    drawSeason(ctx, this, (wx, wy) => ({ x: o.x + wx * ts, y: o.y + wy * ts, k: ts }), { tod, now });
    // 住民のおねがいの印
    if (!this.photo) for (const m of this.requestMarks()) this.drawRequestMark(ctx, m, o.x + m.x * ts + (m.cell ? fr * 2.2 : 0), o.y + m.y * ts - (m.cell ? ts * 0.4 : r * 2.6 + 44)); // 家の上の印は、顔の丸の右どなりに出す
    if (this.mode === 'build' || this.mode === 'move') {
      const d = BUILDING_BY_ID[this.mode === 'build' ? this.buildType : this.selected.type];
      const big = d && d.size > 1 ? `（${d.name}は ${d.size}×${d.size}マス。タップした所がまんなかになります）` : '';
      text(ctx, (this.mode === 'build' ? '置きたいマスをタップ（つづけて置けます）' : '移動先のマスをタップ') + big, W / 2, 86, { size: 20, align: 'center', outline: true, maxW: W - 520 });
    }
  }
  // 看板に出すもの: いま作っている品物のid。よろず屋は 'yorozu'。品物を作らない建物は null
  signOf(cell) {
    const p = production(cell);
    return p ? p.id : BUILDING_BY_ID[cell.type].yorozu ? 'yorozu' : null;
  }
  // 店の看板（木の札に、いま作っている品物の絵。よろず屋は霊玉の印）。r は札の半分の大きさ
  drawSign(ctx, cell, id, x, y, r) {
    this.signs.set(cell.uid, id);
    rr(ctx, x - r, y - r, r * 2, r * 2, r * 0.32);
    ctx.fillStyle = '#f6ecd2';
    ctx.fill();
    ctx.strokeStyle = '#6a4424';
    ctx.lineWidth = Math.max(1.5, r * 0.17);
    ctx.stroke();
    if (id === 'yorozu') drawOrb(ctx, x, y, r * 0.58);
    else drawItem(ctx, id, x, y, r * 0.8);
  }
  // 建物の上の顔の丸。who = { id, more } か null（空き家・店員のいない店は「空き」の印）
  drawFace(ctx, who, x, y, r) {
    if (!who) {
      this.faceStat.empty++;
      ctx.fillStyle = 'rgba(34,28,48,0.88)';
      ctx.strokeStyle = '#b8b0c8';
      ctx.lineWidth = Math.max(1.5, r * 0.12);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (r >= 7) text(ctx, '空き', x, y + 1, { size: Math.max(8, Math.round(r * 0.78)), align: 'center', color: '#e4dcf0' });
      return;
    }
    this.faceStat.face++;
    ctx.drawImage(faceCanvas(this.game.state, who.id), x - r, y - r, r * 2, r * 2);
    if (who.more > 0 && r >= 7) {
      // ほかにも住人（店員）がいるときは、右下に「+n」
      const br = Math.max(6, r * 0.52);
      ctx.fillStyle = '#5a4a80';
      ctx.strokeStyle = '#f4efe6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x + r * 0.85, y + r * 0.62, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      text(ctx, `+${who.more}`, x + r * 0.85, y + r * 0.62 + 1, { size: Math.max(8, Math.round(br * 1.15)), align: 'center', color: '#fff' });
    }
  }
  // 「さがす」でえらんだものの上で、上下に弾む矢印
  drawArrow(ctx, x, y) {
    const b = y - 8 - Math.abs(Math.sin(this.t * 5)) * 12;
    ctx.fillStyle = '#ffec78';
    ctx.strokeStyle = '#1d1826';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, b);
    ctx.lineTo(x - 16, b - 22);
    ctx.lineTo(x - 6, b - 22);
    ctx.lineTo(x - 6, b - 40);
    ctx.lineTo(x + 6, b - 40);
    ctx.lineTo(x + 6, b - 22);
    ctx.lineTo(x + 16, b - 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // タップしたIDKの吹き出し: 名前・今していること・機嫌。(x, y) は、吹き出しの先がさす場所（頭の上）
  drawTalk(ctx, x, y) {
    const st = this.game.state;
    const tk = this.talk;
    const m = tk.mood;
    const bw = 250;
    const bh = 96;
    const b = { x: Math.max(FULL.x + 8, Math.min(FULL.x + FULL.w - bw - 8, x - bw / 2)), y: Math.max(66, y - bh - 14), w: bw, h: bh };
    const px = Math.max(b.x + 20, Math.min(b.x + bw - 20, x)); // 吹き出しの先
    ctx.fillStyle = '#f4efe6';
    ctx.strokeStyle = '#1d1826';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 10, b.y + bh - 2);
    ctx.lineTo(px, b.y + bh + 13);
    ctx.lineTo(px + 10, b.y + bh - 2);
    ctx.fill();
    ctx.stroke();
    panel(ctx, b, { fill: '#f4efe6', stroke: '#1d1826', radius: 14 });
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(px - 9, b.y + bh - 4, 18, 5); // 先のつなぎ目の線を消す
    ctx.drawImage(faceCanvas(st, tk.id), b.x + 8, b.y + 8, 44, 44);
    text(ctx, idkName(st, tk.id), b.x + 60, b.y + 20, { size: 19, color: '#1d1826', maxW: bw - 70 });
    text(ctx, `いま: ${this.doing(tk.id)}`, b.x + 60, b.y + 44, { size: 15, color: '#8a4a1a', maxW: bw - 70 });
    text(ctx, `機嫌 ${m.level}/${m.max}`, b.x + 14, b.y + 74, { size: 15, color: '#1d1826' });
    // 機嫌の目盛り
    const bar = { x: b.x + 104, y: b.y + 67, w: bw - 118, h: 13 };
    ctx.fillStyle = '#cfc6b4';
    ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
    const f = m.max ? Math.min(1, m.level / m.max) : 0;
    ctx.fillStyle = f >= 0.6 ? '#3d9a5a' : f >= 0.3 ? '#d09a2a' : '#c0443a';
    ctx.fillRect(bar.x, bar.y, bar.w * f, bar.h);
    ctx.strokeStyle = '#1d1826';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bar.x, bar.y, bar.w, bar.h);
  }
  // 「さがす」の窓: IDKと建物の一覧。えらぶと、視点がそこへ動いて光る
  drawFind(ctx) {
    const st = this.game.state;
    ui.block(ctx);
    const p = { x: W / 2 - 500, y: 66, w: 1000, h: 590 };
    panel(ctx, p, { fill: '#2a2438' });
    text(ctx, 'さがす', p.x + 30, p.y + 38, { size: 26, color: '#ffd35c' });
    text(ctx, 'えらぶと、視点がそこへ動いて光ります', p.x + 130, p.y + 40, { size: 15, bold: false, color: '#c9c0da' });
    const tab = this.findTab;
    ui.button(ctx, { x: p.x + 520, y: p.y + 12, w: 140, h: 52 }, 'IDK', () => { this.findTab = 'idk'; this.findPage = 0; }, { size: 20, fill: tab === 'idk' ? '#5a4a80' : '#3d3552', id: 'さがす:IDK' });
    ui.button(ctx, { x: p.x + 670, y: p.y + 12, w: 140, h: 52 }, '建物', () => { this.findTab = 'cell'; this.findPage = 0; }, { size: 20, fill: tab === 'cell' ? '#5a4a80' : '#3d3552', id: 'さがす:建物' });
    ui.button(ctx, { x: p.x + p.w - 170, y: p.y + 12, w: 150, h: 52 }, 'とじる', () => { this.findOpen = false; }, { size: 20, id: 'さがすをとじる' });
    const list = this.findList(tab);
    const per = V.findPerPage;
    const pages = Math.max(1, Math.ceil(list.length / per));
    this.findPage = Math.min(this.findPage, pages - 1);
    list.slice(this.findPage * per, (this.findPage + 1) * per).forEach((it, i) => {
      const r = { x: p.x + 24 + (i % 5) * 192, y: p.y + 78 + Math.floor(i / 5) * 146, w: 184, h: 138 };
      panel(ctx, r, { fill: '#463c60', stroke: 'rgba(255,255,255,0.25)' });
      if (tab === 'idk') {
        const y = IDK_BY_ID[it];
        drawIdk(ctx, { id: it, form: st.idk[it].form, shiny: !!st.idk[it].shinyOn, name: idkName(st, it), color: y.color, x: r.x + r.w / 2, y: r.y + 48, r: 34 });
        text(ctx, idkName(st, it), r.x + r.w / 2, r.y + 98, { size: 17, align: 'center', maxW: r.w - 8 });
        text(ctx, this.doing(it), r.x + r.w / 2, r.y + 121, { size: 13, align: 'center', bold: false, color: '#ffd35c', maxW: r.w - 8 });
        ui.hit(r, () => this.focus({ id: it }), `さがす:idk:${it}`);
      } else {
        const def = BUILDING_BY_ID[it.type];
        const span = 70 / Math.max(1, def.scale || 1.1);
        drawBuilding(ctx, def, r.x + r.w / 2 - span / 2, r.y + 80 - span, span / (def.size || 1));
        const who = isHouse(it) || isShop(it) ? faceOf(it) : null;
        if (who) ctx.drawImage(faceCanvas(st, who.id), r.x + r.w - 46, r.y + 6, 40, 40);
        text(ctx, def.name, r.x + r.w / 2, r.y + 98, { size: 17, align: 'center', maxW: r.w - 8 });
        const sub = def.enter ? 'あそび場' : !who ? '空き' : `${isHouse(it) ? '住人' : '店員'}: ${idkName(st, who.id)}${who.more > 0 ? ` +${who.more}` : ''}`;
        text(ctx, sub, r.x + r.w / 2, r.y + 121, { size: 13, align: 'center', bold: false, color: who || def.enter ? '#bfeaff' : '#b8b0c8', maxW: r.w - 8 });
        ui.hit(r, () => this.focus({ cell: it }), `さがす:cell:${it.uid}`);
      }
    });
    if (!list.length) text(ctx, tab === 'idk' ? 'まだ、街に住んでいるIDKがいません（家か店をえらんで、住人・店員を決めてください）' : 'まだ、家も店もありません', W / 2, p.y + 280, { size: 19, align: 'center', bold: false, color: '#c9c0da', maxW: p.w - 60 });
    if (pages > 1) {
      ui.button(ctx, { x: p.x + 24, y: p.y + p.h - 66, w: 120, h: 54 }, '◀', () => { this.findPage = (this.findPage + pages - 1) % pages; }, { size: 22, id: 'さがす◀' });
      text(ctx, `${this.findPage + 1} / ${pages}`, p.x + 200, p.y + p.h - 38, { size: 19, align: 'center' });
      ui.button(ctx, { x: p.x + 256, y: p.y + p.h - 66, w: 120, h: 54 }, '▶', () => { this.findPage = (this.findPage + 1) % pages; }, { size: 22, id: 'さがす▶' });
    }
  }
  // 上に重ねる文字・ボタン・窓（平面でも立体でも同じ）
  drawUI(ctx) {
    const game = this.game;
    const st = game.state;
    const tod = timeOfDay();
    const n = townSize(st);
    const now = new Date();
    drawHeader(ctx, game, this.title || '街');
    text(ctx, `土地 ${n}×${n}マス　${this.fest ? this.fest.name : SEASONS[this.season || 'summer'].name}の${TIME_NAMES[tod]}（${WEEKDAYS[now.getDay()]}曜）　${this.help || 'ドラッグで移動・ピンチ（ホイール）で拡大縮小'}`, 230, 31, { size: 16, color: '#c9c0da', bold: false, maxW: 760 });

    // にんげん度の目盛り（タップで説明）
    if (this.mode === 'view' && !this.selected) drawHumanGauge(ctx, this.facts.human, 176, 68, 330, () => { for (const l of humanLines(this.facts.human)) game.toast(l, 6); });
    if (this.mode === 'view') this.drawSideButtons(ctx);
    if (this.mode === 'build') this.drawPalette(ctx);
    if (this.mode === 'move') ui.button(ctx, { x: W - 220, y: 640, w: 200, h: 60 }, 'やめる', () => { this.mode = 'view'; }, { size: 22 });
    // 向き: 置く前に決められる。移動中は、その建物をその場で回す
    const turnDef = BUILDING_BY_ID[this.mode === 'move' ? this.selected && this.selected.type : this.buildType]; // 建てるものが決まっていないときは、向きのボタンを出さない
    const turning = !turnDef || turnDef.kind === 'ground' ? null : this.mode === 'move' ? this.selected : this.mode === 'build' ? { rot: this.buildRot } : null;
    if (turning) {
      ui.button(ctx, { x: W - 232, y: 72, w: 220, h: 56 }, `向き: ${ROT_NAMES[(turning.rot || 0) % 4]}（回す）`, () => {
        if (this.mode === 'move') this.rotate(this.selected);
        else { this.buildRot = (this.buildRot + 1) % 4; game.sfx('tap'); }
      }, { size: 20, fill: '#5a4a80', id: '向き' });
    }
    if (this.mode !== 'view') this.drawPreview(ctx);
    if (this.mode === 'view' && this.selected) this.drawCellPanel(ctx, this.selected);
    if (this.chooser === 'owner' || this.chooser === 'worker') this.drawIdkChooser(ctx);
    if (this.chooser === 'product') this.drawProductChooser(ctx);
    if (this.reqOpen) this.drawRequests(ctx);
    if (this.findOpen) this.drawFind(ctx);
    if (this.upg && this.selected) this.drawUpgrade(ctx, this.selected);
    if (this.confirmRemove) {
      const c = this.selected;
      const def = BUILDING_BY_ID[c.type];
      const who = c.residents.length ? c.residents.map((x) => idkName(st, x.id)).join('・') : idkName(st, c.worker);
      drawConfirm(ctx, `${def.name}を撤去しますか？\n${who}が${c.residents.length ? '住んでいます' : '働いています'}。`, () => this.remove(c), () => { this.confirmRemove = false; }, '撤去する');
    }
  }

  drawSideButtons(ctx) {
    const game = this.game;
    const st = game.state;
    const x = W - 232;
    ui.button(ctx, { x, y: 72, w: 220, h: 56 }, '建てる', () => this.startBuild(), { size: 22, fill: '#5a4a80' });
    const pending = st.town.cells.some((c) => c.stock > 0);
    ui.button(ctx, { x, y: 136, w: 220, h: 56 }, 'まとめて受け取る', () => {
      const got = collectAll(st);
      const parts = Object.entries(got).map(([name, k]) => `${name}×${k}`);
      game.toast(parts.length ? `受け取り: ${parts.join('、')}` : '受け取れるものがありません');
      if (parts.length) { game.sfx('get'); mark(st, 'collect'); }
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
    // 「効果を見る」: となり同士の効果の付いている建物を、色で示す（緑=上がる / 赤=下がる）
    ui.button(ctx, { x: x - 168, y: 72, w: 160, h: 56 }, this.showFx ? '効果をかくす' : '効果を見る', () => { this.showFx = !this.showFx; }, { size: 18, fill: this.showFx ? '#3d7a52' : '#3d3552', id: '効果を見る' });
    // 「生産」: すべての道具と好物の一覧（どの店で作るか・在庫・次の1個まで）。これまでの「店の品物」のかわり
    ui.button(ctx, { x: x - 168, y: 136, w: 160, h: 56 }, '生産', () => game.go('produce', { returnTo: 'town' }), { size: 20, fill: '#b0503f', id: '生産' });
    // 「さがす」: IDKや建物を一覧からえらぶと、視点がそこへ動いて光る
    ui.button(ctx, { x: x - 168, y: 200, w: 160, h: 56 }, 'さがす', () => { this.findOpen = true; this.findPage = 0; }, { size: 20, fill: '#3d6a7a', id: 'さがす' });
    // 住民のおねがい（出ているときだけ）
    const reqs = requestList(st).length;
    if (reqs) ui.button(ctx, { x, y: canBuyLand(st) ? 264 : 200, w: 220, h: 56 }, `おねがい（${reqs}件）`, () => { this.reqOpen = true; }, { size: 20, fill: '#8a6a2a', id: 'おねがい' });
  }

  // 「建てる」の一覧: 分類（家・道具の店・好物の店・施設・道とかざり）ごとに、ページで送る。店は、作る品物の絵を右に出す
  drawPalette(ctx) {
    const st = this.game.state;
    const bar = { x: FULL.x, y: 540, w: FULL.w, h: 180 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.92)', radius: 0, stroke: null });
    ui.hit(bar, () => {}, '');
    const cur = BUILDING_BY_ID[this.buildType];
    if (!this.buildTab) this.buildTab = buildTabOf(cur || BUILDINGS[0]);
    BUILD_TABS.forEach((name, i) => {
      ui.button(ctx, { x: 8 + i * 134, y: 548, w: 128, h: 46 }, name, () => { this.buildTab = name; this.page = 0; }, { size: 18, fill: this.buildTab === name ? '#b0503f' : '#3d3552', id: `建てる:${name}` });
    });
    // えらんでいる建物が、何を作るか・何の役に立つか
    if (cur) text(ctx, `${cur.name}: ${buildNote(cur)}`, 8 + BUILD_TABS.length * 134 + 8, 572, { size: 16, color: '#ffe9a0', maxW: W - (8 + BUILD_TABS.length * 134 + 8) - 12 });
    const list = this.paletteList();
    const per = this.palettePer();
    const pages = Math.max(1, Math.ceil(list.length / per));
    this.page = Math.min(this.page, pages - 1);
    if (pages > 1) ui.button(ctx, { x: 8, y: 606, w: 56, h: 98 }, '◀', () => { this.page = (this.page + pages - 1) % pages; }, { size: 26 });
    list.slice(this.page * per, (this.page + 1) * per).forEach((def, i) => {
      const r = { x: 72 + i * 140, y: 602, w: 132, h: 112 };
      const on = this.buildType === def.id;
      const lock = unlockText(st, def);
      const can = st.orbs >= def.cost && canBuild(st, def);
      const items = def.products || [];
      const side = items.length || def.yorozu; // 右に、作る品物の絵を並べる
      panel(ctx, r, { fill: on ? '#5a4a80' : '#2a2438', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.25)', radius: 8 });
      ctx.save();
      if (!can) ctx.globalAlpha = 0.45;
      const span = (side ? 56 : 60) / Math.max(1, def.scale || 1.1); // 背の高い絵も枠に収まる大きさ
      const bx = side ? r.x + 42 : r.x + r.w / 2;
      drawBuilding(ctx, def, bx - span / 2, r.y + 68 - span, span / (def.size || 1));
      if (def.yorozu) drawOrb(ctx, r.x + 102, r.y + 36, 13);
      else if (items.length === 1) drawItem(ctx, items[0], r.x + 102, r.y + 36, 19);
      else items.forEach((id, k) => drawItem(ctx, id, r.x + 104, r.y + 15 + k * 23, 11)); // 3種類まで
      text(ctx, def.name, r.x + r.w / 2, r.y + 81, { size: 15, align: 'center', maxW: r.w - 6 });
      if (def.size > 1 && !side) text(ctx, `${def.size}×${def.size}`, r.x + 8, r.y + 14, { size: 12, bold: false, color: '#c9c0da' }); // 占めるマスの数
      drawOrb(ctx, r.x + r.w / 2 - 22, r.y + 99, 7);
      text(ctx, `${def.cost}`, r.x + r.w / 2 - 10, r.y + 100, { size: 14, color: '#bfeaff' });
      ctx.restore();
      if (lock) text(ctx, lock, r.x + r.w / 2, r.y + 44, { size: 12, align: 'center', color: '#ff9a8a', outline: true, maxW: r.w - 4 });
      ui.hit(r, () => { this.buildType = def.id; }, `建物:${def.id}`);
    });
    if (pages > 1) {
      const nx = 72 + per * 140;
      ui.button(ctx, { x: nx, y: 606, w: 56, h: 98 }, '▶', () => { this.page = (this.page + 1) % pages; }, { size: 26 });
      text(ctx, `${this.page + 1}/${pages}`, nx + 28, 712, { size: 12, align: 'center', bold: false, color: '#c9c0da' });
    }
    ui.button(ctx, { x: W - 150, y: 606, w: 140, h: 98 }, 'おわる', () => { this.mode = 'view'; }, { size: 22, fill: '#5a4a80' });
  }

  // えらんだものの情報と操作。どの設置物も移動・撤去できる。
  drawCellPanel(ctx, cell) {
    const game = this.game;
    const st = game.state;
    const def = BUILDING_BY_ID[cell.type];
    if (cell.residents.length || cell.worker) game.tip('mood'); // はじめての「機嫌」の説明
    const bar = { x: FULL.x, y: 560, w: FULL.w, h: 160 };
    panel(ctx, bar, { fill: 'rgba(15,10,25,0.93)', radius: 0, stroke: null });
    ui.hit(bar, () => {}, '');
    text(ctx, def.name, 24, 588, { size: 26 });
    if (stageOf(cell) > 1) text(ctx, stageName(cell), 24, 610, { size: 13, color: '#ffd35c' }); // 建て替えの段階
    // 何の店か（道具の店は1店1品。好物の店は、3種類までのうち1つをえらんで作る）
    const made = isShop(cell) ? production(cell) : null;
    const tag = def.yorozu ? '霊玉で、道具を買える店' : !made ? '' : isToolShop(def) ? `道具の店・1店1品（${made.name}だけを作る）` : def.products.length > 1 ? `好物の店（${def.products.length}種類から、1つをえらんで作る）` : `${made.name}を作る店`;
    const tagX = 24 + 12 + def.name.length * 26;
    if (tag) text(ctx, tag, tagX, 590, { size: 15, color: '#ffc9a0' });
    this.panelInfo = { tag, left: null, slow: false }; // えらんだ店のようす（動作確認用）
    { // となり同士の効果（この建物に付いているもの）
      let fx0 = Math.max(330, tag ? tagX + tag.length * 15 + 16 : 0);
      for (const e of nearOf(cell).list) { const t = nearLabel(e); text(ctx, t, fx0, 590, { size: 14, color: e.sign > 0 ? '#6fd08c' : '#ff9a8a' }); fx0 += t.length * 15 + 12; }
    }
    const who = cell.worker;
    if (isHouse(cell)) {
      // 家: 住人全員の顔と名前、空きの数
      const left = vacancy(cell);
      text(ctx, `住人 ${cell.residents.length} / ${houseCap(cell)}${left ? `（あと${left}体住める）` : '（満室）'}`, 24 + 8 + def.name.length * 26, 590, { size: 17, bold: false, color: left ? '#6fd08c' : '#ffd35c' });
      // 4体から先は、右のボタンに隠れないよう2段に分けて小さく並べる
      const many = cell.residents.length > 3;
      const cols = many ? Math.ceil(cell.residents.length / 2) : cell.residents.length;
      const slot = Math.min(190, Math.floor((W - 24 - 12 - 7 * 98 - 8) / Math.max(1, cols)));
      cell.residents.forEach((r, i) => {
        const y = IDK_BY_ID[r.id];
        const x = 24 + (many ? i % cols : i) * slot;
        const m = mood(st, r.id, this.facts);
        if (many) {
          const yy = 642 + Math.floor(i / cols) * 40;
          drawIdk(ctx, { id: r.id, form: st.idk[r.id].form, shiny: !!st.idk[r.id].shinyOn, name: idkName(st, r.id), color: y.color, x: x + 20, y: yy, r: 18 });
          text(ctx, idkName(st, r.id), x + 44, yy - 9, { size: 15, maxW: slot - 48 });
          text(ctx, `${ACTIVITY_NAMES[activityAt(r.id, !!this.facts.jobBy[r.id])]}・機嫌 ${m.level}/${m.max}`, x + 44, yy + 10, { size: 12, bold: false, color: '#ffd35c', maxW: slot - 48 });
          return;
        }
        drawIdk(ctx, { id: r.id, form: st.idk[r.id].form, shiny: !!st.idk[r.id].shinyOn, name: idkName(st, r.id), color: y.color, x: x + 28, y: 652, r: 26 });
        text(ctx, idkName(st, r.id), x + 62, 634, { size: 17, maxW: slot - 66 });
        text(ctx, ACTIVITY_NAMES[activityAt(r.id, !!this.facts.jobBy[r.id])], x + 62, 658, { size: 13, bold: false, color: '#ffd35c', maxW: slot - 66 });
        text(ctx, `機嫌 ${m.level}/${m.max}`, x + 62, 680, { size: 13, bold: false, color: '#c9c0da', maxW: slot - 66 });
      });
      if (!cell.residents.length) text(ctx, `空き家。「住人」でIDKをえらぶと、ここに住む（${houseCap(cell)}体まで）。`, 24, 640, { size: 18, bold: false, color: '#c9c0da', maxW: 540 });
    } else if (isShop(cell)) {
      if (who) {
        const y = IDK_BY_ID[who];
        const act = activityOf(st, who);
        const m = mood(st, who, this.facts);
        drawIdk(ctx, { id: who, form: st.idk[who].form, shiny: !!st.idk[who].shinyOn, name: idkName(st, who), color: y.color, x: 50, y: 644, r: 26 });
        const more = workersOf(cell).length - 1;
        text(ctx, `店員: ${idkName(st, who)}（相性: ${AFFINITY_NAMES[affinityOf(who, cell.type)]}）${more > 0 ? `＋${workersOf(cell).slice(1).map((w) => idkName(st, w)).join('・')}` : ''}`, 88, 626, { size: 19, maxW: 474 });
        text(ctx, `いま: ${ACTIVITY_NAMES[act]}　機嫌 ${m.level}/${m.max}　休日 ${holidayText(who)}曜`, 88, 652, { size: 15, bold: false, color: '#ffd35c', maxW: 474 });
      } else if (made) {
        // 店員がいない店も、ゆっくり作る（data/config.js の noWorkerRate）
        text(ctx, '店員なし・ゆっくり作っている', 24, 626, { size: 19, color: '#ffd35c' });
        text(ctx, `「店員」でIDKを置くと、速くなる（いまは速さ×${T.noWorkerRate.toFixed(2)}）`, 24, 652, { size: 15, bold: false, color: '#c9c0da', maxW: 540 });
      } else if (!def.yorozu) {
        text(ctx, `閉店中。店員がいると: ${def.effect || ''}`, 24, 640, { size: 18, bold: false, color: '#c9c0da', maxW: 540 });
      }
      if (def.yorozu) {
        // よろず屋: どの道具も、霊玉でその場で1個買える（店員がいなくても買える）
        drawOrb(ctx, 40, 690, 12);
        text(ctx, `どの道具も、霊玉${T.yorozuPrice}で1個買える（店で作るより高い）`, 62, 690, { size: 16, color: '#bfeaff', maxW: 500 });
        if (!who) text(ctx, '「道具を買う」で、道具の一覧へ。店員は、いなくても買える', 24, 640, { size: 18, bold: false, color: '#c9c0da', maxW: 540 });
      } else if (made) {
        // 作っている品物・在庫・次の1個まで
        const working = !!who && workersOf(cell).some((w) => activityAt(w, true) === 'work');
        const rate = who ? productionRate(st, cell, this.facts) : T.noWorkerRate;
        const next = rate > 0 ? clock(Math.max(0, (made.time - (cell.progress || 0)) / rate)) : '';
        const left = cell.stock >= made.cap ? 'いっぱい（受け取ると、また作る）' : !who ? (next ? `次まで ${next}（店員なし・ゆっくり）` : '店員がいない') : working ? `次まで ${next}（速さ×${rate.toFixed(2)}）` : '勤務時間に作る';
        this.panelInfo.left = left;
        this.panelInfo.slow = !who && rate > 0;
        const others = def.products.filter((id) => id !== made.id); // 好物の店: ほかに作れるもの（「作るもの」で切り替える）
        drawItem(ctx, made.id, 40, 690, 15);
        text(ctx, `${made.name}　在庫 ${cell.stock}/${made.cap}　${left}`, 62, 690, { size: 16, color: '#bfeaff', maxW: others.length ? 392 : 500 });
        if (others.length) {
          text(ctx, 'ほかに', 464, 690, { size: 13, bold: false, color: '#c9c0da' });
          others.forEach((id, k) => drawItem(ctx, id, 522 + k * 26, 690, 11));
        }
      } else if (who) text(ctx, def.effect || '', 88, 688, { size: 15, bold: false, color: '#bfeaff', maxW: 474 });
    } else {
      text(ctx, def.kind === 'ground' ? '地面に敷くもの（となり合うとつながる）' : `置き物（${def.size}×${def.size}マス）`, 24, 630, { size: 18, bold: false, color: '#c9c0da' });
    }
    const btns = [];
    if (def.enter) btns.push(['中に入る', () => game.go('interior', { uid: cell.uid }), true]);
    if (isHouse(cell) || isShop(cell)) {
      btns.push(['中に入る', () => game.go('interior', { uid: cell.uid }), true]);
      if (isHouse(cell)) btns.push(['住人', () => { this.chooser = 'owner'; this.chooserPage = 0; }, true]);
      else btns.push(['店員', () => { this.chooser = 'worker'; this.chooserPage = 0; }, true]);
      if (isShop(cell) && def.products.length > 1) btns.push(['作るもの', () => { this.chooser = 'product'; }, true]);
      if (isShop(cell) && production(cell)) btns.push(['受け取る', () => this.collect(cell), cell.stock > 0]);
      if (def.yorozu) btns.push(['道具を買う', () => game.go('produce', { returnTo: 'town', tab: 'tool' }), true]);
      if (cell.type === 'cityhall' && cell.worker) btns.push(['街の名前', () => this.nameTown(), true]);
    }
    if (maxStage(cell) > 1) btns.push(['建て替え', () => { this.upg = true; }, true]);
    if (def.kind !== 'ground') btns.push(['回す', () => this.rotate(cell), true]);
    btns.push(['移動', () => { this.mode = 'move'; }, true]);
    btns.push(['撤去', () => this.askRemove(cell), true]);
    btns.push(['とじる', () => { this.selected = null; }, true]);
    const bw = btns.length > 8 ? 70 : btns.length > 7 ? 80 : 92;
    btns.forEach(([label, act, enabled], i) => {
      ui.button(ctx, { x: W - 12 - (btns.length - i) * (bw + 6), y: 606, w: bw, h: 84 }, label, act, { size: bw < 80 ? 15 : 18, enabled, fill: label === '撤去' ? '#7a3a3a' : label === 'とじる' ? '#3d3552' : label === '道具を買う' ? '#6a4a22' : '#5a4a80' });
    });
  }

  // 家の住人（3体まで）・店の店員をえらぶ（IDKが増えてもページで見られる）
  drawIdkChooser(ctx) {
    const st = this.game.state;
    const cell = this.selected;
    const owner = this.chooser === 'owner';
    ui.block(ctx);
    const p = { x: W / 2 - 500, y: 80, w: 1000, h: 570 };
    panel(ctx, p);
    const left = owner ? vacancy(cell) : 0;
    text(ctx, `${BUILDING_BY_ID[cell.type].name}の${owner ? '住人' : '店員'}をえらぶ`, W / 2, p.y + 36, { size: 26, align: 'center' });
    if (owner) text(ctx, left ? `空き あと${left}体（${cell.residents.length} / ${houseCap(cell)}）` : `満室（${houseCap(cell)} / ${houseCap(cell)}）`, p.x + p.w - 30, p.y + 36, { size: 20, align: 'right', color: left ? '#6fd08c' : '#ffd35c' });
    text(ctx, owner ? `この家には${houseCap(cell)}体まで住める。タップで住む／出る。ほかの家に住んでいれば、引っ越します。相性の良い仲間と同居すると機嫌が上がる。` : (workerMax(cell) > 1 ? `この店は店員${workerMax(cell)}体まで。タップで加える／外す。2体目からは速さが半分。` : '働く店は1体につき1軒。') + 'どの店でも働けますが、相性で速さが変わります（得意1.0・普通0.7・苦手0.4）。', W / 2, p.y + 70, { size: 16, align: 'center', bold: false, color: '#c9c0da' });
    const ids = ownedIds(st);
    const pages = Math.max(1, Math.ceil(ids.length / CHOOSER_PER_PAGE));
    const cur = cell.worker;
    ids.slice(this.chooserPage * CHOOSER_PER_PAGE, (this.chooserPage + 1) * CHOOSER_PER_PAGE).forEach((id, i) => {
      const y = IDK_BY_ID[id];
      const r = { x: p.x + 30 + (i % 5) * 190, y: p.y + 92 + Math.floor(i / 5) * 178, w: 180, h: 168 };
      const place = owner ? homeOf(st, id) : jobOf(st, id);
      const here = owner ? !!roomOf(cell, id) : worksAt(cell, id);
      const full = owner && !here && !left; // 満室で、もう入れない
      const pal = owner && !here && friendsOf(y.id).some((f) => roomOf(cell, f)); // 相性の良い仲間が、この家に住んでいる
      const aff = owner ? null : affinityOf(id, cell.type);
      const good = aff === 'good';
      panel(ctx, r, { fill: here ? '#3d5048' : full ? '#2a2438' : '#463c60', stroke: here ? '#ffd35c' : good || pal ? '#6fd08c' : 'rgba(255,255,255,0.25)' });
      if (pal) text(ctx, '相性◎', r.x + r.w - 8, r.y + 16, { size: 13, align: 'right', color: '#6fd08c' });
      drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: y.color, x: r.x + r.w / 2, y: r.y + 50, r: 34 });
      text(ctx, y.name, r.x + r.w / 2, r.y + 100, { size: 17, align: 'center', maxW: r.w - 8 });
      text(ctx, owner ? `好み: ${y.wish.text}` : `相性: ${AFFINITY_NAMES[aff]}（速さ×${T.affinity[aff]}）`, r.x + r.w / 2, r.y + 124, { size: 12, align: 'center', bold: false, color: good ? '#6fd08c' : aff === 'bad' ? '#ff9a8a' : '#ffd35c', maxW: r.w - 8 });
      text(ctx, here ? (owner ? 'ここに住んでいる（タップで出る）' : 'ここで働いている') : place ? `いまは${BUILDING_BY_ID[place.type].name}${owner ? `（${place.residents.length}体）` : ''}` : owner ? '家なし' : '働いていない', r.x + r.w / 2, r.y + 146, { size: 12, align: 'center', bold: false, color: '#c9c0da', maxW: r.w - 8 });
      if (!full) ui.hit(r, () => this.assign(cell, id), `${owner ? '住人' : '店員'}:${id}`);
    });
    if (pages > 1) {
      ui.button(ctx, { x: p.x + 30, y: p.y + 494, w: 110, h: 56 }, '◀', () => { this.chooserPage = (this.chooserPage + pages - 1) % pages; }, { size: 22 });
      text(ctx, `${this.chooserPage + 1}/${pages}`, p.x + 180, p.y + 522, { size: 18, align: 'center' });
      ui.button(ctx, { x: p.x + 220, y: p.y + 494, w: 110, h: 56 }, '▶', () => { this.chooserPage = (this.chooserPage + 1) % pages; }, { size: 22 });
    }
    if (!owner) ui.button(ctx, { x: p.x + 420, y: p.y + 494, w: 260, h: 56 }, '店員なしにする', () => this.assign(cell, null), { size: 20, enabled: !!cur, id: 'なしにする' });
    ui.button(ctx, { x: p.x + 700, y: p.y + 494, w: 260, h: 56 }, owner || workerMax(cell) > 1 ? 'とじる' : 'やめる', () => { this.chooser = null; }, { size: 20 });
  }

  drawProductChooser(ctx) {
    const st = this.game.state;
    const cell = this.selected;
    const def = BUILDING_BY_ID[cell.type];
    ui.block(ctx);
    const cols = def.products.length > 3 ? 2 : 1; // 品物が多い店は2列に並べる
    const rows = Math.ceil(def.products.length / cols);
    const ph = 76 + rows * 72 + 88;
    const p = { x: W / 2 - (cols > 1 ? 560 : 350), y: Math.max(64, Math.round((H + 60 - ph) / 2)), w: cols > 1 ? 1120 : 700, h: ph };
    panel(ctx, p);
    text(ctx, `${def.name}で作るものをえらぶ`, W / 2, p.y + 40, { size: 26, align: 'center' });
    def.products.forEach((id, i) => {
      const it = ITEM_BY_ID[id];
      const cw = (p.w - 80 - (cols - 1) * 16) / cols;
      const r = { x: p.x + 40 + (i % cols) * (cw + 16), y: p.y + 76 + Math.floor(i / cols) * 72, w: cw, h: 64 };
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
    ui.button(ctx, { x: W / 2 - 120, y: p.y + p.h - 74, w: 240, h: 56 }, 'やめる', () => { this.chooser = null; }, { size: 20 });
  }
}
