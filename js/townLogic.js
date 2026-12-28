// 街の計算（土地、マスと設置物の位置、家と店、1日の時間割、機嫌、生産、家具）。描画は scenes/town.js と scenes/interior.js。
// IDKが増えても重くならないよう、生活は「いまの時刻 → 行動」を時間割から引くだけにしてある（積み上げる数値は持たない）。
import { CONFIG } from '../data/config.js';
import { BUILDINGS, BUILDING_BY_ID } from '../data/buildings.js';
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { ITEMS, ITEM_BY_ID } from '../data/items.js';
import { FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS, MATERIAL_FACILITY } from '../data/furniture.js';
import { LUNCH_HOURS, WEEKDAYS } from '../data/schedule.js';
import { STAGES } from '../data/stages.js';
import { addItem } from './state.js';
import { CITY } from '../data/city.js';
import { eventOf } from './season.js';
import { capMul, facilityStage, houseCap, humanity, landCut, nearEffects, nearOf, setNear, workersOf, worksAt, workerMax } from './city.js';

const T = CONFIG.town;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// ================= 土地 =================
// 広さ = 最初の広さ + 侵攻で取り戻した分 + 霊玉で買った分
export function townSize(state) {
  const cleared = Object.keys(state.invasion.cleared).length;
  return Math.min(T.maxSize, T.baseSize + Math.floor(cleared * T.perStage) + (state.town.bought || 0) * T.landStep);
}
// 次に土地を買う値段（買うほど上がる）
export function landCost(state) {
  return Math.round((T.landCostBase * Math.pow(T.landCostGrowth, state.town.bought || 0) * (1 - landCut(state))) / 10) * 10; // 市役所を増築していると割引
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
// ---- マスと設置物（まっすぐな四角のマス目。x, y は設置物の左上のマス。奥が上・手前が下） ----
export const sizeOf = (cell) => BUILDING_BY_ID[cell.type].size || 1; // 占めるマスの数（縦横）
export function cellAt(state, x, y) {
  for (const c of state.town.cells) {
    const s = sizeOf(c);
    if (x >= c.x && y >= c.y && x < c.x + s && y < c.y + s) return c;
  }
  return null;
}
// マス → そこにあるもの、の表（何度も探さないよう、1回作って使い回す）
const tileKey = (x, y) => x * 1000 + y;
export function tileMap(state) {
  const m = new Map();
  for (const c of state.town.cells) {
    const s = sizeOf(c);
    for (let dx = 0; dx < s; dx++) for (let dy = 0; dy < s; dy++) m.set(tileKey(c.x + dx, c.y + dy), c);
  }
  return m;
}
export const typeAt = (map, x, y) => map.get(tileKey(x, y))?.type;
// その種類のものを (x, y) を左上にして置けるか（土地の中で、ほかのものと重ならない）。ignore は動かしている最中のもの。
export function canPlace(state, def, x, y, ignore = null) {
  const n = townSize(state);
  const s = def.size || 1;
  if (x < 0 || y < 0 || x + s > n || y + s > n) return false;
  for (const c of state.town.cells) {
    if (c === ignore) continue;
    const cs = sizeOf(c);
    if (x < c.x + cs && c.x < x + s && y < c.y + cs && c.y < y + s) return false;
  }
  return true;
}
// 2つの設置物のあいだのすきま（マス）。となり合っていれば0。diag=true なら斜めも1歩と数える。
export function gapOf(a, b, diag = false) {
  const sa = a.type ? sizeOf(a) : 1;
  const sb = b.type ? sizeOf(b) : 1;
  const dx = Math.max(0, a.x - (b.x + sb), b.x - (a.x + sa));
  const dy = Math.max(0, a.y - (b.y + sb), b.y - (a.y + sa));
  return diag ? Math.max(dx, dy) : dx + dy;
}
// 入口（手前の辺のまんなか）。住民はここへ歩いてくる。
// 建物の向き: rot = 0 手前（下）/ 1 右 / 2 奥（上）/ 3 左。入口のある側。古いセーブ（rot なし）は手前向き。
const DIRS = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }];
export const dirOf = (c) => DIRS[(c.rot || 0) % 4];
// 入口（向いている側の辺のまんなか）
export const doorOf = (c) => {
  if (!c.type) return { x: c.x + 0.5, y: c.y + 0.5 };
  const s = sizeOf(c);
  const d = dirOf(c);
  return { x: c.x + s / 2 + (d.x * s) / 2, y: c.y + s / 2 + (d.y * s) / 2 };
};
// 住んでいる家 / 働いている店
export function homeOf(state, id) {
  return state.town.cells.find((c) => c.residents.some((r) => r.id === id)) || null;
}
// その家での、そのIDKの部屋（住人1体ぶんの記録）
export function roomOf(cell, id) {
  return (cell && cell.residents.find((r) => r.id === id)) || null;
}
// あと何体住めるか
export function vacancy(cell) {
  return houseCap(cell) - cell.residents.length; // 定員は、建て替えの段階で増える（3 → 4 → 6）
}
export function jobOf(state, id) {
  return state.town.cells.find((c) => worksAt(c, id)) || null;
}
// 家に住ませる（1体につき家は1軒。ほかの家に住んでいたら引っ越す）。満室なら false。
// 贈られた家具は、引っ越し先の自分の部屋へ持っていく。住んだ日数は数え直す。
export function moveIn(state, cell, id, now = Date.now()) {
  if (roomOf(cell, id)) return true;
  if (vacancy(cell) <= 0) return false;
  const old = homeOf(state, id);
  const gifts = old ? roomOf(old, id).gifts : [];
  if (old) old.residents = old.residents.filter((r) => r.id !== id);
  // 住人のいなかった家に残っていた家具は、入ってきた住人の部屋に置く
  cell.residents.push({ id, movedIn: now, gifts: [...gifts, ...(cell.gifts || [])] });
  delete cell.gifts;
  return true;
}
// 家から出す。贈られた家具は家に残り、次に入った住人の部屋に置かれる。
export function moveOut(cell, id) {
  const room = roomOf(cell, id);
  if (!room) return;
  cell.residents = cell.residents.filter((r) => r !== room);
  if (room.gifts.length) cell.gifts = [...(cell.gifts || []), ...room.gifts];
}
// 店の店員を決める（1体につき店は1軒。ほかの店で働いていたら移る）
// その店から、その店員を外す（1体目がいなくなったら、2体目が1体目になる）
function leaveShop(cell, id) {
  const rest = workersOf(cell).filter((w) => w !== id);
  cell.worker = rest[0] || null;
  cell.helpers = rest.slice(1);
  if (!cell.helpers.length) delete cell.helpers;
}
export function assignWorker(state, cell, id, now = Date.now()) {
  tickTown(state, now);
  if (id) for (const c of state.town.cells) if (c !== cell && worksAt(c, id)) { leaveShop(c, id); if (!c.worker) c.progress = 0; }
  cell.worker = id;
  delete cell.helpers;
  cell.progress = 0;
  cell.last = now;
}
// 建て替えた店（店員が2体以上）: タップしたIDKを店員に加える／すでに店員なら外す。いっぱいなら false
export function toggleWorker(state, cell, id, now = Date.now()) {
  tickTown(state, now);
  if (worksAt(cell, id)) { leaveShop(cell, id); return true; }
  if (workersOf(cell).length >= workerMax(cell)) return false;
  for (const c of state.town.cells) if (c !== cell && worksAt(c, id)) { leaveShop(c, id); if (!c.worker) c.progress = 0; }
  const list = [...workersOf(cell), id];
  cell.worker = list[0];
  cell.helpers = list.slice(1);
  if (!cell.helpers.length) delete cell.helpers;
  cell.last = now;
  return true;
}

// ================= 1日の時間割（IDKごと。data/idk.js の life） =================
const inRange = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
// いまの街の段階（0=隠れ里 … 4=大都市）。townFacts が入れ直す。段階が上がるほど、勤務の終わりが延びる（data/city.js の life.extraHours）
let cityLevel = 0;
// 同じ家の住人1体と、同じ時間割・同じ好物になるIDK（ドッペルゲンガー。data/idk.js の copyLife）。ひとり暮らしのときは、自分の時間割（昼型）
const COPY = {}; // id → まねている同居人の id（townFacts が入れ直す）
export function copyMateOf(state, id) {
  if (!IDK_BY_ID[id].copyLife) return null;
  const home = state.town.cells.find((c) => c.residents && c.residents.some((r) => r.id === id));
  const mate = home && home.residents.find((r) => r.id !== id && !IDK_BY_ID[r.id].copyLife);
  return mate ? mate.id : null;
}
const srcOf = (id) => COPY[id] || id;
export const lifeOf = (id) => IDK_BY_ID[srcOf(id)].life;
export const foodOf = (state, id) => IDK_BY_ID[copyMateOf(state, id) || id].food;
// 食事の時刻（いちばん長い勤務のまんなか）
const mealCache = {};
export function mealHour(who) {
  const id = srcOf(who);
  if (mealCache[id] != null) return mealCache[id];
  const blocks = IDK_BY_ID[id].life.work;
  const len = ([a, b]) => (b - a + 24) % 24;
  const [a, b] = blocks.reduce((m, w) => (len(w) > len(m) ? w : m));
  return (mealCache[id] = (a + Math.floor(len([a, b]) / 2)) % 24);
}
export function holidayText(id) {
  return lifeOf(id).holidays.map((d) => WEEKDAYS[d]).join('・');
}
export function lifeText(id) {
  const l = lifeOf(id);
  const t = (h) => `${h}時`;
  return `起床${t(l.wake)}・勤務${l.work.map(([a, b]) => `${a}〜${b}時`).join('と')}・食事${t(mealHour(id))}・就寝${t(l.sleep)}${l.nap ? `・昼寝${l.nap.map(([a, b]) => `${a}〜${b}時`).join('')}` : ''}`;
}
// その時刻の行動: 'sleep'（昼寝もふくむ）| 'work' | 'lunch' | 'free' | 'holiday'
// hasJob が false なら、勤務の時間も自由時間（食事はする）。休日は働かない。
// noOvertime が true なら、延びた営業時間（残業）を数えない（生産の計算用。残業しても、品物は増えない）
export function activityAt(id, hasJob, date = new Date(), noOvertime = false) {
  const l = lifeOf(id);
  const h = date.getHours() + date.getMinutes() / 60;
  if (!inRange(h, [l.wake, l.sleep])) return 'sleep';
  if (l.nap && l.nap.some((n) => inRange(h, n))) return 'sleep';
  const meal = mealHour(id);
  if (inRange(h, [meal, (meal + LUNCH_HOURS) % 24])) return 'lunch';
  const ext = hasJob && !noOvertime ? CITY.life.extraHours[cityLevel] : 0; // 営業時間の延び（残業）。仕事の無い者には関係ない
  if (!l.work.some((w) => inRange(h, ext ? [w[0], (w[1] + ext) % 24] : w))) return 'free';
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
export function dutySeconds(id, t0, t1, noOvertime = false) {
  if (t1 <= t0) return 0;
  if (t1 - t0 <= 60000) return activityAt(id, true, new Date(t1), noOvertime) === 'work' ? (t1 - t0) / 1000 : 0;
  const step = 600000; // 10分きざみ
  let sec = 0;
  for (let t = t0; t < t1; t += step) {
    const end = Math.min(t1, t + step);
    if (activityAt(id, true, new Date((t + end) / 2), noOvertime) === 'work') sec += (end - t) / 1000;
  }
  return sec;
}

// ================= 店との相性・施設 =================
// 'good'=得意 / 'normal'=普通 / 'bad'=苦手
export function affinityOf(id, shopType) {
  const def = IDK_BY_ID[id];
  const good = Array.isArray(def.shop) ? def.shop.includes(shopType) : def.shop === shopType; // 得意な店が2つあるIDKもいる
  return good ? 'good' : def.dislike === shopType ? 'bad' : 'normal';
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
  if (u.residents && state.town.cells.reduce((n, c) => n + c.residents.length, 0) < u.residents) return `住民${u.residents}体で解放`;
  if (u.humanSeen && ((state.humanRumor || {}).count || 0) < u.humanSeen) return `「人間を見た」うわさを${u.humanSeen}回調べると解放`;
  return null;
}

// ================= 住みたがる場所 =================
// 「そば」の広さ: 条件の dist（1=すぐそば、2=少し離れていてもよい）を、マスのすきまに直す
const nearGap = (dist) => dist * 2 - 1;
function countNear(state, cell, tile, dist, diag) {
  let n = 0;
  for (const c of state.town.cells) if (c.type === tile && c !== cell && gapOf(c, cell, diag) <= nearGap(dist)) n++;
  return n;
}
function pondCluster(map, x, y) {
  const seen = new Set();
  const stack = [[x, y]];
  while (stack.length) {
    const [cx, cy] = stack.pop();
    const key = tileKey(cx, cy);
    if (seen.has(key) || typeAt(map, cx, cy) !== 'pond') continue;
    seen.add(key);
    for (const [dx, dy] of N4) stack.push([cx + dx, cy + dy]);
  }
  return seen.size;
}
// 家のまわりを1周するマス（corners=true で斜めの角もふくむ）
function ringOf(cell, corners) {
  const s = sizeOf(cell);
  const out = [];
  for (let i = corners ? -1 : 0; i < (corners ? s + 1 : s); i++) {
    out.push([cell.x + i, cell.y - 1], [cell.x + i, cell.y + s]);
    if (i >= 0 && i < s) out.push([cell.x - 1, cell.y + i], [cell.x + s, cell.y + i]);
  }
  return out;
}
// その家が、そのIDKの「住みたがる場所」の条件を満たしているか
export function wishOk(state, cell, id, map = tileMap(state)) {
  if (!cell) return false;
  const w = IDK_BY_ID[id].wish;
  if (w.type === 'building') return cell.type === w.building;
  if (w.type === 'near') return countNear(state, cell, w.tile, w.dist, !!w.diag) >= w.count;
  // 街角: 家のとなりに、3方向以上に道がつながる道（交差点）がある
  if (w.type === 'crossroad') return ringOf(cell, false).some(([x, y]) => typeAt(map, x, y) === 'road' && N4.filter(([ex, ey]) => typeAt(map, x + ex, y + ey) === 'road').length >= 3);
  // 大きな池: 家のとなり（斜めもふくむ）に、決まった数以上つながった池がある
  if (w.type === 'bigPond') return ringOf(cell, true).some(([x, y]) => typeAt(map, x, y) === 'pond' && pondCluster(map, x, y) >= w.size);
  return false;
}

// ================= 行き先（食事・お気に入りの場所） =================
const mid = (c) => (c.type ? { x: c.x + sizeOf(c) / 2, y: c.y + sizeOf(c) / 2 } : c);
function nearest(cells, from) {
  const f = mid(from);
  let best = null;
  let bd = Infinity;
  for (const c of cells) {
    const m = mid(c);
    const d = Math.abs(m.x - f.x) + Math.abs(m.y - f.y);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
// 街のようすをまとめたもの（何度も数えないよう、1回作って使い回す）
export function townFacts(state) {
  for (const y of IDKS) if (y.copyLife) COPY[y.id] = copyMateOf(state, y.id);
  const cells = state.town.cells;
  const homeBy = {}; // IDKのid → 住んでいる家
  const jobBy = {}; // IDKのid → 働いている店
  for (const c of cells) {
    for (const r of c.residents) homeBy[r.id] = c;
    for (const w of workersOf(c)) jobBy[w] = c;
  }
  const byType = cells.reduce((m, c) => { (m[c.type] ||= []).push(c); return m; }, {});
  if (byType.swing) byType.park = [...(byType.park || []), ...byType.swing]; // すべり台もブランコも「遊び場」
  const human = humanity(state);
  setNear(nearEffects(state)); // となり同士の効果（商店街・緑のそば など）を調べ直す
  cityLevel = human.stage;
  return {
    homeBy, jobBy, byType,
    map: tileMap(state), // マス → そこにあるもの
    foodShops: cells.filter((c) => BUILDING_BY_ID[c.type].food && c.worker), // 店員のいる、食べ物の店
    fun: cells.filter((c) => (c.type === 'bathhouse' || c.type === 'cinema') && c.worker), // 営業している銭湯・映画館
    homes: cells.filter((c) => c.residents.length), // 住人のいる家
    residents: Object.keys(homeBy).length, // 街に住んでいる数
    human, city: human.stage, // にんげん度と、街の段階（0=隠れ里 … 4=大都市）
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

// 相性の良い仲間。自分が選んだ相手と、自分を選んでいる相手の両方（組み合わせは、おたがいさま）
const FRIENDS = {};
for (const y of IDKS) for (const f of [].concat(y.friend)) { (FRIENDS[y.id] ||= new Set()).add(f); (FRIENDS[f] ||= new Set()).add(y.id); } // friend は、1体でも並びでもよい
export const friendsOf = (id) => [...(FRIENDS[id] || [])];
export const isFriend = (a, b) => !!FRIENDS[a] && FRIENDS[a].has(b);
const friendNames = (id) => friendsOf(id).map((f) => IDK_BY_ID[f].name).join('か');

// ================= 機嫌 =================
// 機嫌は、いま満たしている条件の数（11個）。同居で上がるのは「相性の良い組み合わせ」だけで、ほかの組み合わせに効果は無い。
// 影響するのは仕事（生産）の速さだけ。戦闘には関係しない。
export function mood(state, id, facts = townFacts(state)) {
  const def = IDK_BY_ID[id];
  const home = facts.homeBy[id] || null;
  const near = !!home && facts.homes.some((c) => c !== home && gapOf(c, home) <= T.friendDistance);
  const hang = def.hangout.tiles.some((t) => (facts.byType[t] || []).some((c) => c !== home));
  const liked = !!home && roomOf(home, id).gifts.some((g) => def.likes.includes(g));
  const items = [
    { label: `住みたい場所（${def.wish.text}）`, ok: wishOk(state, home, id, facts.map) },
    { label: '食事（食べ物の店が開いている）', ok: facts.foodShops.length > 0 },
    { label: `お気に入りの場所（${def.hangout.text}）`, ok: hang },
    { label: '会話（近くに仲間の家がある）', ok: near },
    { label: '遊び（すべり台かブランコがある）', ok: (facts.byType.park || []).length > 0 },
    { label: `相性の良い仲間（${friendNames(id)}が街にいる）`, ok: friendsOf(id).some((f) => !!facts.homeBy[f]) },
    { label: `同居（${friendNames(id)}と同じ家）`, ok: friendsOf(id).some((f) => !!roomOf(home, f)) },
    { label: '好みの家具を贈られた', ok: liked },
    { label: '銭湯（営業している）', ok: facts.fun.some((c) => c.type === 'bathhouse') },
    { label: '映画館（営業中・2体以上住む）', ok: facts.fun.some((c) => c.type === 'cinema') && (facts.residents >= 2 || facilityStage(state, 'cinema') >= 2) },
    { label: 'おねがいをかなえてもらった（1日のあいだ）', ok: ((state.cheer || {})[id] || 0) > Date.now() },
  ];
  // となり同士の効果（家の場所で決まる）: 緑のそば・湯のそば は上がり、煙のそば は下がる（bad の項目は、当てはまると機嫌が1つ下がる）
  const fx = home ? nearOf(home).list : [];
  items.push({ label: '緑のそば（池・遊び場・木3本が近い）', ok: fx.some((e) => e.key === 'green') });
  items.push({ label: '湯のそば（銭湯が近い）', ok: fx.some((e) => e.key === 'bath') });
  items.push({ label: '煙のそば（工場・製材所が近い）', ok: fx.some((e) => e.key === 'smoke'), bad: true });
  // 街の段階: 都市からは、働いている住民は いそがしい（自由時間が減る）。大都市では、もう1つ下がる
  const busy = facts.jobBy[id] ? CITY.life.busy[facts.city] : 0;
  items.push({ label: 'いそがしい（都市の暮らし。残業がある）', ok: busy >= 1, bad: true });
  items.push({ label: '空を見るひまがない（大都市の暮らし）', ok: busy >= 2, bad: true });
  if (id === 'kappa' && eventOf(new Date())?.id === 'tsuyu') items.push({ label: '梅雨（雨が、うれしい）', ok: true }); // 梅雨の間、河童の機嫌が上がる
  const good = items.filter((i) => !i.bad);
  const level = Math.max(0, good.filter((i) => i.ok).length - items.filter((i) => i.bad && i.ok).length);
  return { level, max: good.length, items };
}

// ================= 生産 =================
// その店が作っているもの: { id, name, time（1個あたりの秒数）, cap }
export function production(cell) {
  const def = BUILDING_BY_ID[cell.type];
  if (def.kind !== 'shop' || !def.products.length) return null; // 施設は品物を作らない
  const id = def.products.includes(cell.product) ? cell.product : def.products[0];
  return { id, name: ITEM_BY_ID[id].name, time: ITEM_BY_ID[id].time, cap: Math.round(def.cap * capMul(cell) * nearOf(cell).cap) }; // 在庫の上限は、建て替えの段階と「駅前」で増える
}
// 生産の速さ = 店との相性（得意1.0・普通0.7・苦手0.4）×（1 + 機嫌の分）
// 店員が2体以上いる店は、店員ごとに生産する（2体目からは、data/city.js の helperRate 倍）
export function workerRate(state, cell, id, facts = townFacts(state)) {
  const first = cell.worker === id;
  return T.affinity[affinityOf(id, cell.type)] * (1 + T.moodSpeed * mood(state, id, facts).level) * (first ? 1 : CITY.upgrade.shop.helperRate) * (1 + nearOf(cell).prod); // 商店街・資材のそば・同業のとなり
}
// 店員が全員働いているときの速さ（画面に出す数字）
export function productionRate(state, cell, facts = townFacts(state)) {
  let rate = 0;
  for (const id of workersOf(cell)) rate += workerRate(state, cell, id, facts);
  return rate;
}
// 時間を進めて生産する。店員が勤務していた時間だけ進む（閉じていた間のぶんも、時間割と休日から計算する）。
export function tickTown(state, now = Date.now()) {
  const maxMs = T.offlineMaxDays * 86400000;
  let facts = townFacts(state); // となり同士の効果（在庫の上限・生産の速さ）を、いまの街で調べ直してから進める
  for (const cell of state.town.cells) {
    const p = production(cell);
    const from = Math.max(cell.last || now, now - maxMs);
    cell.last = now;
    if (!p) continue;
    if (cell.stock >= p.cap) { cell.progress = 0; continue; }
    // 店員ごとに、勤務していた時間だけ進む。店員がいない店も、ゆっくり作る（「店員がいないと何も作られない」をなくす）
    let work = cell.worker ? 0 : ((now - from) / 1000) * T.noWorkerRate;
    for (const id of cell.worker ? workersOf(cell) : []) {
      const sec = dutySeconds(id, from, now, !CITY.life.overtimeOutput); // 街の段階で延びた営業時間は、品物を増やさない（育成が速くなりすぎないように）
      if (sec <= 0) continue;
      facts ||= townFacts(state);
      work += sec * workerRate(state, cell, id, facts);
    }
    if (work <= 0) continue;
    cell.progress += work;
    const made = Math.min(Math.floor(cell.progress / p.time), p.cap - cell.stock);
    cell.stock += made;
    cell.made = (cell.made || 0) + made; // 作った品物の累計（建て替えの条件）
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
// 部屋は住人ごと。住みはじめた直後は最低限（寝床だけ）。自分の部屋に住んだ日数に応じて、その住人の好みの家具が1つずつ増える。
// 贈られた家具は、贈った相手の部屋に置かれる。room は住人1体ぶんの記録（roomOf で引く）。
export function daysLived(room, now = Date.now()) {
  return room ? Math.floor((now - room.movedIn) / 86400000) : 0;
}
export function furnitureOf(room, now = Date.now()) {
  const own = IDK_BY_ID[room.id].likes.slice(0, T.furnitureStart + Math.floor(daysLived(room, now) / T.furnitureDays));
  const all = [...own.map((id) => ({ id, gift: false })), ...room.gifts.map((id) => ({ id, gift: true }))];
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
export function giftBlock(state, room, furnitureId) {
  if (!room) return '住人にだけ贈れる';
  const def = FURNITURE_BY_ID[furnitureId];
  const need = MATERIAL_FACILITY[def.material];
  if (need && !facilityOpen(state, need)) return `${BUILDING_BY_ID[need].name}が要る`;
  const f = furnitureOf(room);
  if (def.place === 'floor' ? f.floor.length >= FLOOR_SLOTS : f.wall.length >= WALL_SLOTS) return '置き場がいっぱい';
  return null;
}
// 建てられるか（解放の条件を満たし、1軒だけのものはまだ無い）
export function canBuild(state, def) {
  return !unlockText(state, def) && (!def.unique || !state.town.cells.some((c) => c.type === def.id));
}

// ================= 追加仕様08（P2）: 生産をわかりやすく =================
// その品物を作る店の種類（data/buildings.js。1つの品物は1つの店）
export function shopTypeOf(itemId) {
  return BUILDINGS.find((b) => (b.products || []).includes(itemId)) || null;
}
// よろず屋（もとの朧車の工房）: どの道具も、霊玉を払えばその場で1個買える。よろず屋が建っていること
export function hasYorozu(state) {
  return state.town.cells.some((c) => BUILDING_BY_ID[c.type]?.yorozu);
}
export function buyTool(state, itemId) {
  const it = ITEM_BY_ID[itemId];
  if (!it || !it.tool || !hasYorozu(state) || state.orbs < T.yorozuPrice) return false;
  state.orbs -= T.yorozuPrice;
  addItem(state, itemId, 1);
  return true;
}
// 生産の一覧（ホームと街の「生産」）: すべての道具と好物について、どの店で作るか・店員・相性・在庫・次の1個まで・状態を返す。
// state: 'making'=作っている / 'other'=その店は、いま別の品を作っている / 'noworker'=店員がいない（ゆっくり作る）/ 'noshop'=まだ店が無い / 'rest'=店員が休み・勤務時間外 / 'full'=在庫がいっぱい
export function productionList(state, now = Date.now()) {
  const facts = townFacts(state);
  return ITEMS.map((it) => {
    const def = shopTypeOf(it.id);
    const cells = def ? state.town.cells.filter((c) => c.type === def.id) : [];
    // その品をいま作っている店を優先して出す
    const cell = cells.find((c) => production(c).id === it.id) || cells[0] || null;
    const row = { item: it, own: state.items[it.id] || 0, shop: def, cell, worker: cell ? cell.worker : null, affinity: null, stock: 0, cap: 0, left: null, state: 'noshop' };
    if (!cell) return row;
    const p = production(cell);
    const mine = p.id === it.id;
    row.cap = p.cap;
    row.stock = mine ? cell.stock || 0 : 0;
    row.affinity = cell.worker ? affinityOf(cell.worker, cell.type) : null;
    const working = cell.worker && workersOf(cell).some((id) => activityAt(id, true, new Date(now)) === 'work');
    const rate = cell.worker ? (working ? productionRate(state, cell, facts) : 0) : T.noWorkerRate;
    if (mine && rate > 0 && cell.stock < p.cap) row.left = Math.max(0, (p.time - (cell.progress || 0)) / rate);
    row.state = !mine ? 'other' : cell.stock >= p.cap ? 'full' : !cell.worker ? 'noworker' : working ? 'making' : 'rest';
    return row;
  });
}
