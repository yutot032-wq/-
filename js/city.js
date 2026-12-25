// 街づくり（追加仕様04）の計算: 建て替え、となり同士の効果、にんげん度と街の段階。数値は data/city.js。
// 画面は js/scenes/town.js・town3d.js・interior.js。
import { CITY } from '../data/city.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { eventGiftMul } from './season.js';

const U = CITY.upgrade;
const DAY = 86400000;
const kindOf = (cell) => { const d = BUILDING_BY_ID[cell.type]; return d.kind === 'house' ? 'house' : d.kind === 'shop' ? (d.facility ? 'facility' : 'shop') : null; };

// ================= A. 建て替え =================
export const stageOf = (cell) => (cell && cell.stage) || 1; // 以前のセーブ（stage なし）は1段階
export function maxStage(cell) {
  const k = kindOf(cell);
  if (!k) return 1;
  return k === 'facility' ? (U.facility.three.includes(cell.type) ? 3 : 2) : 3;
}
export const stageName = (cell) => { const k = kindOf(cell); return k ? U[k].names[stageOf(cell)] : ''; };
export const houseCap = (cell) => U.house.cap[stageOf(cell)]; // 家の定員
export const workerMax = (cell) => (kindOf(cell) === 'shop' ? U.shop.workers[stageOf(cell)] : 1); // 店員の数（施設は1体のまま）
export const capMul = (cell) => (kindOf(cell) === 'shop' ? U.shop.capMul[stageOf(cell)] : 1);
// 店員の一覧（1体目は worker、2体目からは helpers）
export const workersOf = (cell) => (cell.worker ? [cell.worker, ...(cell.helpers || [])] : []);
export const worksAt = (cell, id) => cell.worker === id || (!!cell.helpers && cell.helpers.includes(id));
// 使い込み: 家は「いまの住人のうち、いちばん長く住んでいる者の日数」、店は「作った品物の累計」
export function usage(cell, now = Date.now()) {
  if (kindOf(cell) === 'house') return cell.residents.reduce((m, r) => Math.max(m, Math.floor((now - r.movedIn) / DAY)), 0);
  return cell.made || 0;
}
// 建て替えられるか。{ ok, next, cost, lacks: [足りないもの], kind }。もう上が無ければ next=0
export function upgradeCheck(state, cell, cityStage, now = Date.now()) {
  const k = kindOf(cell);
  const next = stageOf(cell) + 1;
  if (!k || next > maxStage(cell)) return { ok: false, next: 0, lacks: [], kind: k };
  const cost = U[k].cost[next];
  const lacks = [];
  const need = U.needStage[next];
  if (cityStage < need) lacks.push(`街が「${STAGE_NAMES[need]}」になる`);
  if (k === 'house' && usage(cell, now) < U.house.days[next]) lacks.push(`住んで${U.house.days[next]}日（いま${usage(cell, now)}日）`);
  if (k === 'shop' && usage(cell) < U.shop.made[next]) lacks.push(`品物を${U.shop.made[next]}個作る（いま${usage(cell)}個）`);
  if (k === 'facility' && !cell.worker) lacks.push('店員がいる');
  if (state.orbs < cost) lacks.push(`霊玉${cost}`);
  return { ok: !lacks.length, next, cost, lacks, kind: k };
}
export function upgrade(state, cell, cityStage, now = Date.now()) {
  const chk = upgradeCheck(state, cell, cityStage, now);
  if (!chk.ok) return false;
  state.orbs -= chk.cost;
  cell.stage = chk.next;
  cell.builtT = now; // 足場の演出のはじまり
  return true;
}
// 元に戻す（1段階下げる。霊玉は返らない）。定員や店員の数からはみ出す者がいるときは戻せない
export function downgradeBlock(cell) {
  if (stageOf(cell) <= 1) return 'これ以上は戻せない';
  const k = kindOf(cell);
  const to = stageOf(cell) - 1;
  if (k === 'house' && cell.residents.length > U.house.cap[to]) return `住人を${U.house.cap[to]}体までに減らすと戻せる`;
  if (k === 'shop' && workersOf(cell).length > U.shop.workers[to]) return `店員を${U.shop.workers[to]}体までに減らすと戻せる`;
  return null;
}
export function downgrade(cell) {
  if (downgradeBlock(cell)) return false;
  cell.stage = stageOf(cell) - 1;
  if (cell.stage <= 1) delete cell.stage;
  return true;
}
// 施設の段階（その種類の施設のうち、店員がいて、いちばん高いもの。無ければ0）
export function facilityStage(state, type) {
  let s = 0;
  for (const c of state.town.cells) if (c.type === type && c.worker) s = Math.max(s, stageOf(c));
  return s;
}

// ================= C. 街の段階（名前だけ先に。にんげん度の計算は下） =================
export const STAGE_NAMES = ['隠れ里', '村', '町', '都市', '大都市'];

// にんげん度: { score（0〜100）, stage（0〜4）, parts: 内訳 }
export function humanity(state) {
  const Hm = CITY.human;
  let road = 0, stage = 0, shop = 0, house = 0, transit = 0, fac = 0, green = 0;
  for (const c of state.town.cells) {
    const d = BUILDING_BY_ID[c.type];
    if (!d) continue;
    if (c.type === 'road') road += Hm.road;
    else if (c.type === 'rail') transit += Hm.rail;
    else if (Hm.green[c.type]) green += Hm.green[c.type];
    if (d.kind === 'house') house += Hm.house;
    if (d.kind === 'shop') {
      if (c.type === 'station') transit += Hm.station;
      else if (d.facility) fac += Hm.facility[c.type] || Hm.facility.other;
      else shop += Hm.shop;
    }
    if (c.stage > 1) stage += (c.stage - 1) * Hm.stage;
  }
  const parts = {
    road: Math.min(Hm.roadMax, road), stage: Math.min(Hm.stageMax, stage), shop: Math.min(Hm.shopMax, shop), house: Math.min(Hm.houseMax, house),
    transit: Math.min(Hm.transitMax, transit), facility: Math.min(Hm.facilityMax, fac), green: -Math.min(Hm.greenMax, green),
  };
  const score = Math.max(0, Math.min(100, Math.round(Object.values(parts).reduce((a, b) => a + b, 0))));
  let st = 0;
  for (let i = 0; i < Hm.stages.length; i++) if (score >= Hm.stages[i]) st = i;
  return { score, stage: st, parts };
}
export const cityStage = (state) => humanity(state).stage;

// ---- 施設の増築の効果（説明は data/city.js の upgrade.facility.effect）----
const MATERIAL_SHOP = { wood: 'sawmill', cloth: 'tailor', machine: 'factory' };
// 家具を贈る霊玉（製材所・仕立て屋・工場を増築していると、その材料の家具が割引）
export function giftCost(state, f) {
  const shop = MATERIAL_SHOP[f.material];
  const base = Math.round(f.cost * eventGiftMul(f.id)); // 行事の記念の家具は、その行事の間だけ安い
  return shop && facilityStage(state, shop) >= 2 ? Math.round(base * (1 - U.facility.giftCut)) : base;
}
// 土地を買う霊玉の割引（市役所の段階）と、うわさを集めなおす霊玉の倍率（郵便局を増築していると半分）
export const landCut = (state) => U.facility.landCut[facilityStage(state, 'cityhall')] || 0;
export const refreshMul = (state) => (facilityStage(state, 'post') >= 2 ? 0.5 : 1);

// ================= B. となり同士の効果 =================
const N = CITY.near;
const sizeOf = (c) => BUILDING_BY_ID[c.type].size || 1;
// 2つの設置物のあいだのすきま（斜めも1歩と数える。となり合っていれば0）
function gap(a, b) {
  const sa = sizeOf(a), sb = sizeOf(b);
  return Math.max(0, a.x - (b.x + sb), b.x - (a.x + sa), a.y - (b.y + sb), b.y - (a.y + sa));
}
const isHouseCell = (c) => BUILDING_BY_ID[c.type].kind === 'house';
const isStore = (c) => { const d = BUILDING_BY_ID[c.type]; return d.kind === 'shop' && !d.facility; }; // 店（施設はふくまない。工房はふくむ）
// 街ぜんたいの効果をまとめて調べる。Map(建物 → { prod, cap, mood, list: [{ key, sign }] })
// cells を渡すと、その並びで調べる（建てる・動かす前の下見に使う）
export function nearEffects(state, cells = state.town.cells) {
  const by = {};
  for (const c of cells) (by[c.type] ||= []).push(c);
  const roads = new Set((by.road || []).map((c) => c.x * 1000 + c.y));
  const onRoad = (c) => {
    const s = sizeOf(c);
    for (let i = 0; i < s; i++) if (roads.has((c.x + i) * 1000 + c.y - 1) || roads.has((c.x + i) * 1000 + c.y + s) || roads.has((c.x - 1) * 1000 + c.y + i) || roads.has((c.x + s) * 1000 + c.y + i)) return true;
    return false;
  };
  const stores = cells.filter(isStore);
  // 商店街: 道沿いの店を、近いものどうしでつないで、かたまりの大きさを数える
  const street = stores.filter(onRoad);
  const group = new Map();
  for (const s of street) {
    if (group.has(s)) continue;
    const g = [s];
    group.set(s, g);
    for (let i = 0; i < g.length; i++) for (const t of street) if (!group.has(t) && gap(g[i], t) <= N.arcade.gap) { group.set(t, g); g.push(t); }
  }
  const smoke = N.smoke.types.flatMap((t) => by[t] || []);
  const supply = N.supply.types.flatMap((t) => by[t] || []);
  const stations = (by.station || []).filter((c) => c.worker);
  const baths = (by.bathhouse || []).filter((c) => c.worker);
  const greens = [...(by.pond || []), ...(by.park || []), ...(by.swing || [])];
  const trees = [...(by.tree || []).map((c) => [c, 1]), ...(by.forest || []).map((c) => [c, 3])];
  const out = new Map();
  for (const c of cells) {
    const store = isStore(c);
    const house = isHouseCell(c);
    if (!store && !house) continue;
    const list = [];
    let prod = 0, cap = 1, mood = 0;
    if (store) {
      const g = group.get(c);
      if (g && g.length >= N.arcade.big) { prod += N.arcade.bigBonus; list.push({ key: 'arcadeBig', sign: 1 }); }
      else if (g && g.length >= N.arcade.min) { prod += N.arcade.bonus; list.push({ key: 'arcade', sign: 1 }); }
      if ((by[c.type] || []).some((o) => o !== c && gap(o, c) <= N.same.gap)) { prod += N.same.penalty; list.push({ key: 'same', sign: -1 }); }
      if (supply.some((o) => o !== c && gap(o, c) <= N.supply.dist)) { prod += N.supply.bonus; list.push({ key: 'supply', sign: 1 }); }
      let best = 0;
      for (const o of stations) if (gap(o, c) <= ((o.stage || 1) >= 2 ? N.station.dist2 : N.station.dist)) best = Math.max(best, (o.stage || 1) >= 3 ? N.station.cap3 : N.station.cap);
      if (best) { cap += best; list.push({ key: best >= N.station.cap3 ? 'station3' : 'station', sign: 1 }); }
    } else {
      let n = 0;
      for (const [t, k] of trees) if (gap(t, c) <= N.green.dist) n += k;
      if (n >= N.green.trees || greens.some((o) => gap(o, c) <= N.green.dist)) { mood += 1; list.push({ key: 'green', sign: 1 }); }
      if (smoke.some((o) => gap(o, c) <= N.smoke.dist)) { mood -= 1; list.push({ key: 'smoke', sign: -1 }); }
      if (baths.some((o) => gap(o, c) <= ((o.stage || 1) >= 2 ? N.bath.dist2 : N.bath.dist))) { mood += 1; list.push({ key: 'bath', sign: 1 }); }
    }
    out.set(c, { prod: Math.max(-N.prodMax, Math.min(N.prodMax, prod)), cap, mood, list });
  }
  return out;
}
const NONE = { prod: 0, cap: 1, mood: 0, list: [] };
// いちばん新しく調べた効果（js/townLogic.js の townFacts が、1秒に1回入れ直す）
let lastFx = new Map();
export const setNear = (map) => { lastFx = map; };
export const nearOf = (cell) => lastFx.get(cell) || NONE;
// 下見: その種類のものを (x, y) に置いたら、そこに付く効果と、まわりの建物に付く・消える効果。moving = 動かしている建物
// { own: [{ key, sign }], around: [{ key, sign, n }] }
export function previewNear(state, type, x, y, moving = null) {
  const cells = state.town.cells.filter((c) => c !== moving);
  const ghost = { ...(moving || {}), type, x, y, residents: moving ? moving.residents : [], worker: moving ? moving.worker : (BUILDING_BY_ID[type].kind === 'shop' ? 'x' : null) };
  const before = nearEffects(state, cells);
  const after = nearEffects(state, [...cells, ghost]);
  const count = {};
  for (const c of cells) {
    const a = new Set((before.get(c)?.list || []).map((e) => e.key));
    for (const e of after.get(c)?.list || []) if (!a.has(e.key)) { const k = `${e.key}|${e.sign}`; count[k] = (count[k] || 0) + 1; }
  }
  return { own: after.get(ghost)?.list || [], around: Object.entries(count).map(([k, n]) => { const [key, sign] = k.split('|'); return { key, sign: Number(sign), n }; }) };
}
export const nearLabel = (e) => `${e.sign > 0 ? '＋' : '−'}${CITY.nearText[e.key][0]}`;

// ---- 段階が上がったときの紙芝居（各1回）と、もう1つの結末 ----
// まだ見ていない、いちばん手前の段階の紙芝居の id（無ければ null）
export function cityStoryDue(state, stage = cityStage(state)) {
  if (globalThis.__noCityStory) return null; // 動作確認のとき、紙芝居をはさまない
  for (let k = 1; k <= stage; k++) if (!state.story[`city_${k}`]) return `city_${k}`;
  return null;
}
// もう1つの結末を見られるか（「大都市」に達し、人間資料館が建っている。まだ見ていない）
export function trueEndDue(state, stage = cityStage(state)) {
  return !globalThis.__noCityStory && stage >= 4 && !state.story.true_end && state.town.cells.some((c) => c.type === CITY.humanRumor.museum);
}

// ---- 「人間を見た」といううわさ（第5章クリア後、かつ「都市」以上で始まる）----
// 出ているか: はじめの need 回は、いつでも。そのあとは、1日に1回
export function humanRumorOpen(state, cleared, day, stage = cityStage(state)) {
  if (!cleared || stage < CITY.humanRumor.fromStage) return false;
  const h = state.humanRumor;
  return !h || h.count < CITY.humanRumor.need || h.day !== day;
}
// 調べ終わった。資料館が建てられるようになった瞬間なら true
export function humanRumorDone(state, day) {
  const h = (state.humanRumor ||= { count: 0, day: '', ev: {} });
  h.count++;
  h.day = day;
  return h.count === CITY.humanRumor.need;
}
