// 住民の道さがし。建物を通り抜けず、道があれば道を優先して歩く。
// 軽くするための決まり: 「行き先ごと」に、街じゅうのマスからの近さの表を1回だけ作って使い回す
// （同じ店へ向かう住民が何体いても、表は1つ）。置いてある物が変わったら作り直す。
import { BUILDING_BY_ID } from '../data/buildings.js';
import { dirOf, sizeOf, townSize } from './townLogic.js';

const FAR = 65535;
const COST = { road: 1 }; // 道は歩きやすい。ほかの地面は3
const WALK_OVER = { grass: true }; // 置き物でも、上を歩けるもの

// 歩ける場所の表を作る。cost[x + y * n] = 0（通れない）/ 1（道）/ 3（草地・土・線路）
export function makeNav(state) {
  const n = townSize(state);
  const cost = new Uint8Array(n * n).fill(3);
  for (const c of state.town.cells) {
    const def = BUILDING_BY_ID[c.type];
    const s = sizeOf(c);
    const v = def.kind === 'ground' ? (c.type === 'pond' ? 0 : COST[c.type] || 3) : WALK_OVER[c.type] ? 3 : 0;
    for (let dx = 0; dx < s; dx++) for (let dy = 0; dy < s; dy++) if (c.x + dx < n && c.y + dy < n) cost[c.x + dx + (c.y + dy) * n] = v;
  }
  return { n, cost, fields: new Map() };
}
const open = (nav, x, y) => x >= 0 && y >= 0 && x < nav.n && y < nav.n && nav.cost[x + y * nav.n] > 0;

// その建物（や池）へ行くときに目指すマス: 入口の前。ふさがっていれば、まわりの空いているマス
export function goalTile(nav, cell) {
  if (!cell.type) return open(nav, Math.floor(cell.x), Math.floor(cell.y)) ? { x: Math.floor(cell.x), y: Math.floor(cell.y) } : null;
  const s = sizeOf(cell);
  const d = dirOf(cell);
  const fx = Math.floor(cell.x + s / 2 - 0.01 + d.x * (s / 2 + 0.5));
  const fy = Math.floor(cell.y + s / 2 - 0.01 + d.y * (s / 2 + 0.5));
  if (open(nav, fx, fy)) return { x: fx, y: fy };
  let best = null;
  for (let i = -1; i <= s; i++) {
    for (const [x, y] of [[cell.x + i, cell.y + s], [cell.x + i, cell.y - 1], [cell.x - 1, cell.y + i], [cell.x + s, cell.y + i]]) {
      if (!open(nav, x, y)) continue;
      const far = Math.abs(x - fx) + Math.abs(y - fy);
      if (!best || far < best.far) best = { x, y, far };
    }
  }
  return best;
}

// 目指すマスからの近さの表（小さいほど近い。行けないマスは FAR）。一度作ったら使い回す
export function fieldTo(nav, goal) {
  const key = goal.x + goal.y * nav.n;
  let f = nav.fields.get(key);
  if (f) return f;
  const n = nav.n;
  f = new Uint16Array(n * n).fill(FAR);
  // 近い順に広げていく（歩きにくさが 1 か 3 なので、近さごとの箱に入れて順に取り出す）
  const buckets = [[key]];
  f[key] = 0;
  for (let d = 0; d < buckets.length; d++) {
    const list = buckets[d];
    if (!list) continue;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (f[i] !== d) continue;
      const x = i % n, y = (i - x) / n;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
        const j = X + Y * n;
        const c = nav.cost[j];
        if (!c || d + c >= f[j]) continue;
        f[j] = d + c;
        (buckets[d + c] ||= []).push(j);
      }
    }
  }
  if (nav.fields.size > 400) nav.fields.clear();
  nav.fields.set(key, f);
  return f;
}

// いまの場所 (x, y) から、次に向かう点を返す。目指すマスに着いていれば null（あとは行き先へまっすぐ）。
// 行ける道が無いときも null（まっすぐ歩く）。
export function nextPoint(nav, field, goal, x, y) {
  const n = nav.n;
  const cx = Math.max(0, Math.min(n - 1, Math.floor(x)));
  const cy = Math.max(0, Math.min(n - 1, Math.floor(y)));
  if (cx === goal.x && cy === goal.y) return null;
  let best = null;
  let bv = field[cx + cy * n];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = cx + dx, Y = cy + dy;
    if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
    const v = field[X + Y * n];
    if (v < bv) { bv = v; best = { x: X + 0.5, y: Y + 0.5 }; }
  }
  return best;
}
