// 街の計算（土地、家と店、1日の時間割、機嫌、生産、家具）。描画は scenes/town.js と scenes/interior.js。
// IDKが増えても重くならないよう、生活は「いまの時刻 → 行動」を時間割から引くだけにしてある（積み上げる数値は持たない）。
import { CONFIG } from '../data/config.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { IDK_BY_ID } from '../data/idk.js';
import { ITEM_BY_ID } from '../data/items.js';
import { FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS, MATERIAL_FACILITY } from '../data/furniture.js';
import { LUNCH_HOURS, WEEKDAYS } from '../data/schedule.js';
import { STAGES } from '../data/stages.js';
import { addItem } from './state.js';

const T = CONFIG.town;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ================= 土地 =================
// 広さ = 最初の広さ + 侵攻で取り戻した分 + 霊玉で買った分
export function townSize(state) {
  const cleared = Object.keys(state.invasion.cleared).length;
  return Math.min(T.maxSize, T.baseSize + Math.floor(cleared * T.perStage) + (state.town.bought || 0));
}
// 次に土地を買う値段（買うほど上がる）
export function landCost(state) {
  return Math.round((T.landCostBase * Math.pow(T.landCostGrowth, state.town.bought || 0)) / 10) * 10;
}
export function canBuyLand(state) {
  return townSize(state) < T.maxSize;
}
export function buyLand(state) {
  const cost = landCost(state);
  if (!canBuyLand(state) || state.orbs < cost) return false;
  state.orbs -= cost;
  state.town.bought = (state.town.bought || 0) + 1;
  return true;
}

// ================= 家と店 =================
export const isHouse = (cell) => BUILDING_BY_ID[cell.type].kind === 'house';
export const isShop = (cell) => BUILDING_BY_ID[cell.type].kind === 'shop';
export function cellAt(state, x, y) {
  return state.town.cells.find((c) => c.x === x && c.y === y) || null;
}
// 住んでいる家 / 働いている店
export function homeOf(state, id) {
  return state.town.cells.find((c) => c.owner === id) || null;
}
export function jobOf(state, id) {
  return state.town.cells.find((c) => c.worker === id) || null;
}
// 家の持ち主を決める（1体につき家は1軒。ほかの家に住んでいたら引っ越す）
export function assignHome(state, cell, id, now = Date.now()) {
  if (id) for (const c of state.town.cells) if (c.owner === id && c !== cell) { c.owner = null; c.movedIn = null; }
  if (cell.owner !== id) {
    cell.owner = id;
    cell.movedIn = id ? now : null; // 家具は住んだ日数で増えるので、住みはじめた時刻をおぼえる
  }
}
// 店の店員を決める（1体につき店は1軒。ほかの店で働いていたら移る）
export function assignWorker(state, cell, id, now = Date.now()) {
  tickTown(state, now);
  if (id) for (const c of state.town.cells) if (c.worker === id && c !== cell) { c.worker = null; c.progress = 0; }
  cell.worker = id;
  cell.progress = 0;
  cell.last = now;
}

// ================= 1日の時間割（IDKごと。data/idk.js の life） =================
const inRange = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
// 食事の時刻（いちばん長い勤務のまんなか）
const mealCache = {};
export function mealHour(id) {
  if (mealCache[id] != null) return mealCache[id];
  const blocks = IDK_BY_ID[id].life.work;
  const len = ([a, b]) => (b - a + 24) % 24;
  const [a, b] = blocks.reduce((m, w) => (len(w) > len(m) ? w : m));
  return (mealCache[id] = (a + Math.floor(len([a, b]) / 2)) % 24);
}
export function holidayText(id) {
  return IDK_BY_ID[id].life.holidays.map((d) => WEEKDAYS[d]).join('・');
}
export function lifeText(id) {
  const l = IDK_BY_ID[id].life;
  const t = (h) => `${h}時`;
  return `起床${t(l.wake)}・勤務${l.work.map(([a, b]) => `${a}〜${b}時`).join('と')}・食事${t(mealHour(id))}・就寝${t(l.sleep)}${l.nap ? `・昼寝${l.nap.map(([a, b]) => `${a}〜${b}時`).join('')}` : ''}`;
}
// その時刻の行動: 'sleep'（昼寝もふくむ）| 'work' | 'lunch' | 'free' | 'holiday'
// hasJob が false なら、勤務の時間も自由時間（食事はする）。休日は働かない。
export function activityAt(id, hasJob, date = new Date()) {
  const l = IDK_BY_ID[id].life;
  const h = date.getHours() + date.getMinutes() / 60;
  if (!inRange(h, [l.wake, l.sleep])) return 'sleep';
  if (l.nap && l.nap.some((n) => inRange(h, n))) return 'sleep';
  const meal = mealHour(id);
  if (inRange(h, [meal, (meal + LUNCH_HOURS) % 24])) return 'lunch';
  if (!l.work.some((w) => inRange(h, w))) return 'free';
  // 休日は「その日に起きた曜日」で決める（夜型は日付をまたぐため）
  const local = (date.getTime() - date.getTimezoneOffset() * 60000) / 3600000 - l.wake;
  const weekday = (Math.floor(local / 24) + 4) % 7; // 1970-01-01 は木曜
  if (l.holidays.includes(weekday)) return 'holiday';
  return hasJob ? 'work' : 'free';
}
export function activityOf(state, id, date = new Date()) {
  return activityAt(id, !!jobOf(state, id), date);
}
// t0〜t1（ミリ秒）のあいだに、その店員が勤務していた秒数。閉じていた間の生産の計算に使う。
export function dutySeconds(id, t0, t1) {
  if (t1 <= t0) return 0;
  if (t1 - t0 <= 60000) return activityAt(id, true, new Date(t1)) === 'work' ? (t1 - t0) / 1000 : 0;
  const step = 600000; // 10分きざみ
  let sec = 0;
  for (let t = t0; t < t1; t += step) {
    const end = Math.min(t1, t + step);
    if (activityAt(id, true, new Date((t + end) / 2)) === 'work') sec += (end - t) / 1000;
  }
  return sec;
}

// ================= 店との相性・施設 =================
// 'good'=得意 / 'normal'=普通 / 'bad'=苦手
export function affinityOf(id, shopType) {
  const def = IDK_BY_ID[id];
  return def.shop === shopType ? 'good' : def.dislike === shopType ? 'bad' : 'normal';
}
// その施設が建っていて、店員がいるか（施設の効果は、これが true のときだけ出る）
export function facilityOpen(state, type) {
  return state.town.cells.some((c) => c.type === type && c.worker);
}
// 建てられるようになったか。まだなら理由を返す。
export function unlockText(state, def) {
  const u = def.unlock;
  if (!u) return null;
  if (u.chapter && !STAGES.filter((s) => s.chapter === u.chapter).every((s) => state.invasion.cleared[s.id])) return `第${u.chapter}章クリアで解放`;
  if (u.residents && state.town.cells.filter((c) => c.owner).length < u.residents) return `住民${u.residents}体で解放`;
  return null;
}

// ================= 住みたがる場所 =================
function countNear(state, cell, tile, dist, diag) {
  let n = 0;
  for (const c of state.town.cells) {
    if (c.type !== tile || c === cell) continue;
    const dx = Math.abs(c.x - cell.x);
    const dy = Math.abs(c.y - cell.y);
    if (diag ? Math.max(dx, dy) <= dist : dx + dy <= dist) n++;
  }
  return n;
}
function isType(state, x, y, type) {
  const c = cellAt(state, x, y);
  return !!c && c.type === type;
}
function pondCluster(state, x, y) {
  const seen = new Set();
  const stack = [[x, y]];
  while (stack.length) {
    const [cx, cy] = stack.pop();
    const key = `${cx},${cy}`;
    if (seen.has(key) || !isType(state, cx, cy, 'pond')) continue;
    seen.add(key);
    for (const [dx, dy] of N4) stack.push([cx + dx, cy + dy]);
  }
  return seen.size;
}
// その家が、持ち主の「住みたがる場所」の条件を満たしているか
export function wishOk(state, cell) {
  if (!cell || !cell.owner) return false;
  const w = IDK_BY_ID[cell.owner].wish;
  if (w.type === 'building') return cell.type === w.building;
  if (w.type === 'near') return countNear(state, cell, w.tile, w.dist, !!w.diag) >= w.count;
  if (w.type === 'crossroad') {
    return N4.some(([dx, dy]) => {
      const x = cell.x + dx;
      const y = cell.y + dy;
      return isType(state, x, y, 'road') && N4.filter(([ex, ey]) => isType(state, x + ex, y + ey, 'road')).length >= 3;
    });
  }
  if (w.type === 'bigPond') {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (isType(state, cell.x + dx, cell.y + dy, 'pond') && pondCluster(state, cell.x + dx, cell.y + dy) >= w.size) return true;
      }
    }
  }
  return false;
}

// ================= 行き先（食事・お気に入りの場所） =================
function nearest(cells, from) {
  let best = null;
  let bd = Infinity;
  for (const c of cells) {
    const d = Math.abs(c.x - from.x) + Math.abs(c.y - from.y);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
// 街のようすをまとめたもの（何度も数えないよう、1回作って使い回す）
export function townFacts(state) {
  const cells = state.town.cells;
  const homeBy = {}; // IDKのid → 住んでいる家
  const jobBy = {}; // IDKのid → 働いている店
  for (const c of cells) {
    if (c.owner) homeBy[c.owner] = c;
    if (c.worker) jobBy[c.worker] = c;
  }
  return {
    homeBy, jobBy,
    foodShops: cells.filter((c) => BUILDING_BY_ID[c.type].food && c.worker), // 店員のいる、食べ物の店
    fun: cells.filter((c) => (c.type === 'bathhouse' || c.type === 'cinema') && c.worker), // 営業している銭湯・映画館
    homes: cells.filter((c) => c.owner),
    byType: cells.reduce((m, c) => { (m[c.type] ||= []).push(c); return m; }, {}),
  };
}
// そのIDKの拠点（家。無ければ店。どちらも無ければ街の入口）
export function baseOf(state, id, facts = null) {
  const home = facts ? facts.homeBy[id] : homeOf(state, id);
  const job = facts ? facts.jobBy[id] : jobOf(state, id);
  return home || job || { x: 0, y: townSize(state) - 1 };
}
// 食事に行く店（家からいちばん近い、店員のいる食べ物の店）
export function lunchShopOf(state, id, facts = townFacts(state)) {
  return nearest(facts.foodShops, baseOf(state, id, facts));
}
// 自由時間の行き先: お気に入りの場所（いちばん近いもの）。銭湯や映画館があれば、時間によってはそちらへ行く。
export function hangoutOf(state, id, facts = townFacts(state), date = new Date()) {
  const base = baseOf(state, id, facts);
  if (facts.fun.length && (date.getHours() + id.length) % 3 === 0) return nearest(facts.fun, base);
  const spots = IDK_BY_ID[id].hangout.tiles.flatMap((t) => facts.byType[t] || []).filter((c) => c !== base);
  return nearest(spots, base);
}

// ================= 機嫌 =================
// 機嫌は、いま満たしている条件の数。影響するのは仕事（生産）の速さだけ。戦闘には関係しない。
export function mood(state, id, facts = townFacts(state)) {
  const def = IDK_BY_ID[id];
  const home = facts.homeBy[id] || null;
  const near = !!home && facts.homes.some((c) => c !== home && Math.abs(c.x - home.x) + Math.abs(c.y - home.y) <= T.friendDistance);
  const hang = def.hangout.tiles.some((t) => (facts.byType[t] || []).some((c) => c !== home));
  const liked = !!home && (home.gifts || []).some((g) => def.likes.includes(g));
  const items = [
    { label: `住みたい場所（${def.wish.text}）`, ok: wishOk(state, home) },
    { label: '食事（食べ物の店が開いている）', ok: facts.foodShops.length > 0 },
    { label: `お気に入りの場所（${def.hangout.text}）`, ok: hang },
    { label: '会話（近くに仲間の家がある）', ok: near },
    { label: '遊び（公園がある）', ok: (facts.byType.park || []).length > 0 },
    { label: `相性の良い仲間（${IDK_BY_ID[def.friend].name}が街に住んでいる）`, ok: !!facts.homeBy[def.friend] },
    { label: '好みの家具を贈られた', ok: liked },
    { label: '銭湯（営業している）', ok: facts.fun.some((c) => c.type === 'bathhouse') },
    { label: '映画館（営業していて、2体以上住んでいる）', ok: facts.fun.some((c) => c.type === 'cinema') && facts.homes.length >= 2 },
  ];
  return { level: items.filter((i) => i.ok).length, max: items.length, items };
}

// ================= 生産 =================
// その店が作っているもの: { id, name, time（1個あたりの秒数）, cap }
export function production(cell) {
  const def = BUILDING_BY_ID[cell.type];
  if (def.kind !== 'shop' || !def.products.length) return null; // 施設は品物を作らない
  const id = def.products.includes(cell.product) ? cell.product : def.products[0];
  return { id, name: ITEM_BY_ID[id].name, time: ITEM_BY_ID[id].time, cap: def.cap };
}
// 生産の速さ = 店との相性（得意1.0・普通0.7・苦手0.4）×（1 + 機嫌の分）
export function productionRate(state, cell, facts = townFacts(state)) {
  if (!cell.worker) return 0;
  return T.affinity[affinityOf(cell.worker, cell.type)] * (1 + T.moodSpeed * mood(state, cell.worker, facts).level);
}
// 時間を進めて生産する。店員が勤務していた時間だけ進む（閉じていた間のぶんも、時間割と休日から計算する）。
export function tickTown(state, now = Date.now()) {
  const maxMs = T.offlineMaxDays * 86400000;
  let facts = null;
  for (const cell of state.town.cells) {
    const p = production(cell);
    const from = Math.max(cell.last || now, now - maxMs);
    cell.last = now;
    if (!p || !cell.worker) continue;
    if (cell.stock >= p.cap) { cell.progress = 0; continue; }
    const sec = dutySeconds(cell.worker, from, now);
    if (sec <= 0) continue;
    facts ||= townFacts(state);
    cell.progress += sec * productionRate(state, cell, facts);
    const made = Math.min(Math.floor(cell.progress / p.time), p.cap - cell.stock);
    cell.stock += made;
    cell.progress = cell.stock >= p.cap ? 0 : cell.progress - made * p.time;
  }
}
// 店にたまっている品物の合計（ホームのお知らせ用）
export function pendingStock(state) {
  return state.town.cells.reduce((s, c) => s + (c.stock || 0), 0);
}
export function collectCell(state, cell) {
  const p = production(cell);
  if (!p || !cell.stock) return null;
  const n = cell.stock;
  cell.stock = 0;
  addItem(state, p.id, n);
  return { id: p.id, name: p.name, n };
}
export function collectAll(state) {
  const got = {};
  for (const cell of state.town.cells) {
    const r = collectCell(state, cell);
    if (r) got[r.name] = (got[r.name] || 0) + r.n;
  }
  return got;
}

// ================= 家具（家の個性は少しずつ） =================
// 家を与えた直後は最低限（寝床だけ）。住んだ日数に応じて、持ち主の好みの家具が1つずつ増える。贈られた家具も置かれる。
export function daysLived(cell, now = Date.now()) {
  return cell.owner && cell.movedIn ? Math.floor((now - cell.movedIn) / 86400000) : 0;
}
export function furnitureOf(cell, now = Date.now()) {
  const own = cell.owner ? IDK_BY_ID[cell.owner].likes.slice(0, Math.floor(daysLived(cell, now) / T.furnitureDays)) : [];
  const all = [...own.map((id) => ({ id, gift: false })), ...(cell.gifts || []).map((id) => ({ id, gift: true }))];
  const floor = [];
  const wall = [];
  for (const it of all) {
    const def = FURNITURE_BY_ID[it.id];
    if (!def) continue;
    if (def.place === 'floor' && floor.length < FLOOR_SLOTS) floor.push(it);
    if (def.place === 'wall' && wall.length < WALL_SLOTS) wall.push(it);
  }
  return { floor, wall };
}
// 家具を贈れるか。できないときは理由を返す（できるなら null）。
export function giftBlock(state, cell, furnitureId) {
  if (!isHouse(cell)) return '家にだけ贈れる';
  const def = FURNITURE_BY_ID[furnitureId];
  const need = MATERIAL_FACILITY[def.material];
  if (need && !facilityOpen(state, need)) return `${BUILDING_BY_ID[need].name}が要る`;
  const f = furnitureOf(cell);
  if (def.place === 'floor' ? f.floor.length >= FLOOR_SLOTS : f.wall.length >= WALL_SLOTS) return '置き場がいっぱい';
  return null;
}
// 建てられるか（解放の条件を満たし、1軒だけのものはまだ無い）
export function canBuild(state, def) {
  return !unlockText(state, def) && (!def.unique || !state.town.cells.some((c) => c.type === def.id));
}
