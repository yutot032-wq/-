// 街の計算（住みたがる場所の判定、店の生産）。描画は scenes/town.js。
import { CONFIG } from '../data/config.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { IDK_BY_ID } from '../data/idk.js';
import { ITEM_BY_ID } from '../data/items.js';
import { FURNITURE_BY_ID, FLOOR_SLOTS, WALL_SLOTS } from '../data/furniture.js';
import { addItem } from './state.js';

// 土地の広さ。侵攻でステージを落とすごとに広がる。
export function townSize(state) {
  const t = CONFIG.town;
  const cleared = Object.keys(state.invasion.cleared).length;
  return Math.min(t.maxSize, t.baseSize + Math.floor(cleared * t.perStage));
}
export function cellAt(state, x, y) {
  return state.town.cells.find((c) => c.x === x && c.y === y) || null;
}
// その怪異が持ち主になっている建物
export function homeOf(state, idkId) {
  return state.town.cells.find((c) => c.owner === idkId) || null;
}
export function canOwn(cell) {
  const def = BUILDING_BY_ID[cell.type];
  return (def.kind === 'house' || def.kind === 'shop') && !def.auto;
}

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
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function isType(state, x, y, type) {
  const c = cellAt(state, x, y);
  return !!c && c.type === type;
}
// (x, y) の池がつながっている大きさ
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

// 持ち主の「住みたがる場所」を満たしているか（＝機嫌が良いか）
export function wishOk(state, cell) {
  if (!cell.owner) return false;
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

// その建物が作っているもの: { id（'orbs' か道具id）, time（1個あたりの秒数）, cap }
export function production(cell) {
  const def = BUILDING_BY_ID[cell.type];
  if (def.kind === 'house') return { id: 'orbs', name: '霊玉', time: def.orbTime, cap: def.cap };
  if (def.kind === 'shop') {
    const id = def.products.includes(cell.product) ? cell.product : def.products[0];
    return { id, name: ITEM_BY_ID[id].name, time: ITEM_BY_ID[id].time, cap: def.cap };
  }
  return null;
}

// 生産の速さ（機嫌が良い・得意な店だと速い）
export function productionRate(state, cell) {
  let rate = wishOk(state, cell) ? CONFIG.town.moodSpeed : 1;
  if (cell.owner && IDK_BY_ID[cell.owner].shop === cell.type) rate *= CONFIG.town.specialtySpeed;
  return rate;
}

// 時間を進めて生産する。ゲームを閉じていた間のぶんも、上限つきで進む。
// 持ち主がいる家・店では、家具を置くための時間（furnT）もたまる。
export function tickTown(state, now = Date.now()) {
  const maxDt = CONFIG.town.offlineMaxHours * 3600;
  for (const cell of state.town.cells) {
    const p = production(cell);
    const dt = Math.max(0, Math.min(maxDt, (now - (cell.last || now)) / 1000));
    cell.last = now;
    if (!p) continue;
    if (cell.owner) cell.furnT = (cell.furnT || 0) + dt;
    if (!cell.owner && !BUILDING_BY_ID[cell.type].auto) continue;
    if (cell.stock >= p.cap) { cell.progress = 0; continue; }
    cell.progress += dt * productionRate(state, cell);
    const made = Math.min(Math.floor(cell.progress / p.time), p.cap - cell.stock);
    cell.stock += made;
    cell.progress = cell.stock >= p.cap ? 0 : cell.progress - made * p.time;
  }
}

// その建物に置かれている家具（持ち主が自分で置いたもの＋贈られたもの）。床と壁の置き場の数まで。
export function furnitureOf(cell) {
  const own = cell.owner ? IDK_BY_ID[cell.owner].likes.slice(0, Math.floor((cell.furnT || 0) / (CONFIG.town.furnitureMinutes * 60))) : [];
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
// 家具を贈れるか（置き場が空いているか）
export function canGift(cell, furnitureId) {
  const f = furnitureOf(cell);
  return FURNITURE_BY_ID[furnitureId].place === 'floor' ? f.floor.length < FLOOR_SLOTS : f.wall.length < WALL_SLOTS;
}

// たまっている生産物の合計（ホームのお知らせ用）
export function pendingStock(state) {
  return state.town.cells.reduce((s, c) => s + (c.stock || 0), 0);
}
export function collectCell(state, cell) {
  const p = production(cell);
  if (!p || !cell.stock) return null;
  const n = cell.stock;
  cell.stock = 0;
  if (p.id === 'orbs') state.orbs += n;
  else addItem(state, p.id, n);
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
