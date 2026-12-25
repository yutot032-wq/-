// 街づくり（追加仕様04）の計算: 建て替え、となり同士の効果、にんげん度と街の段階。数値は data/city.js。
// 画面は js/scenes/town.js・town3d.js・interior.js。
import { CITY } from '../data/city.js';
import { BUILDING_BY_ID } from '../data/buildings.js';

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
  return shop && facilityStage(state, shop) >= 2 ? Math.round(f.cost * (1 - U.facility.giftCut)) : f.cost;
}
// 土地を買う霊玉の割引（市役所の段階）と、うわさを集めなおす霊玉の倍率（郵便局を増築していると半分）
export const landCut = (state) => U.facility.landCut[facilityStage(state, 'cityhall')] || 0;
export const refreshMul = (state) => (facilityStage(state, 'post') >= 2 ? 0.5 : 1);
