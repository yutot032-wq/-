// 交通（追加仕様04のD）: 路線・電車・通勤・踏切の計算。数値は data/city.js の transit。描くのは街の画面。
// 軽くするための決まり: 路線と踏切は、置いてある物が変わったときだけ作り直す。電車は路線ごとに1本。
// 通勤の道すじは「駅まで歩く → 乗る → 降りて歩く」の3つに分け、歩く部分は今までの道さがしの表を使い回す。
import { CITY } from '../data/city.js';
import { BUILDING_BY_ID } from '../data/buildings.js';

const TR = CITY.transit;
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const key = (x, y) => x * 1000 + y;

// 路線を作る: 駅を2つ以上、線路でつなぐと路線になる（長い順に3本まで）。
// [{ color, name, path: [{x,y}…], stops: [{ pos=道すじの上の位置, cell=駅 }] }]
export function buildLines(state) {
  const cells = state.town.cells;
  const rails = new Map();
  for (const c of cells) if (c.type === 'rail') rails.set(key(c.x, c.y), c);
  const stations = cells.filter((c) => c.type === 'station');
  if (rails.size < 2 || stations.length < 2) return [];
  // 駅ごとの、となりの線路
  const touch = new Map();
  for (const s of stations) {
    const size = BUILDING_BY_ID[s.type].size;
    const list = [];
    for (let i = 0; i < size; i++) for (const [x, y] of [[s.x + i, s.y - 1], [s.x + i, s.y + size], [s.x - 1, s.y + i], [s.x + size, s.y + i]]) if (rails.has(key(x, y))) list.push(rails.get(key(x, y)));
    touch.set(s, list);
  }
  // 線路のつながり（かたまり）ごとに調べる
  const seen = new Set();
  const lines = [];
  const bfs = (from, comp) => {
    const dist = new Map([[from, 0]]);
    const prev = new Map();
    const q = [from];
    for (let i = 0; i < q.length; i++) {
      const c = q[i];
      for (const [dx, dy] of N4) {
        const o = rails.get(key(c.x + dx, c.y + dy));
        if (o && !dist.has(o)) { dist.set(o, dist.get(c) + 1); prev.set(o, c); q.push(o); if (comp) comp.add(o); }
      }
    }
    return { dist, prev };
  };
  for (const start of rails.values()) {
    if (seen.has(start)) continue;
    const comp = new Set([start]);
    bfs(start, comp);
    for (const c of comp) seen.add(c);
    const here = stations.map((s) => ({ s, tiles: touch.get(s).filter((t) => comp.has(t)) })).filter((e) => e.tiles.length);
    if (here.length < 2) continue;
    // いちばん離れた2つの駅のあいだを、路線にする
    let best = null;
    for (const a of here) {
      const { dist, prev } = bfs(a.tiles[0]);
      for (const b of here) {
        if (a === b) continue;
        for (const t of b.tiles) if (dist.has(t) && (!best || dist.get(t) > best.d)) best = { d: dist.get(t), a, b, end: t, prev };
      }
    }
    if (!best || best.d < 1) continue;
    const path = [];
    for (let c = best.end; c; c = best.prev.get(c)) path.push({ x: c.x, y: c.y });
    path.reverse();
    const index = new Map(path.map((p, i) => [key(p.x, p.y), i]));
    const stops = [];
    for (const e of here) {
      const on = e.tiles.map((t) => index.get(key(t.x, t.y))).filter((i) => i != null);
      if (on.length) stops.push({ pos: e === best.a ? 0 : e === best.b ? path.length - 1 : on[0], cell: e.s });
    }
    stops.sort((p, q) => p.pos - q.pos);
    if (stops.length >= 2) lines.push({ path, stops });
  }
  lines.sort((a, b) => b.path.length - a.path.length);
  return lines.slice(0, TR.maxLines).map((l, i) => ({ ...l, color: TR.colors[i], name: TR.names[i] }));
}

// 電車を1本つくる・進める。t = { pos, dir, dwell, stop（停まっている駅の番号。走っている間は -1）, x, y, face, angleDx, angleDy }
export const newTrain = (line) => ({ line, pos: 0, dir: 1, dwell: TR.dwell, stop: 0, x: line.path[0].x + 0.5, y: line.path[0].y + 0.5, face: 1, dx: 1, dy: 0 });
export function stepTrain(t, dt, speed) {
  const { path, stops } = t.line;
  const last = path.length - 1;
  if (t.dwell > 0) { t.dwell -= dt; if (t.dwell <= 0) t.stop = -1; }
  else {
    const before = t.pos;
    t.pos += t.dir * speed * dt;
    // 駅を通りかかったら、そこで停まる
    for (let i = 0; i < stops.length; i++) {
      const p = stops[i].pos;
      if ((before < p && t.pos >= p) || (before > p && t.pos <= p)) { t.pos = p; t.dwell = TR.dwell; t.stop = i; break; }
    }
    if (t.pos >= last) { t.pos = last; t.dir = -1; }
    if (t.pos <= 0) { t.pos = 0; t.dir = 1; }
  }
  const i = Math.max(0, Math.min(last - 1, Math.floor(t.pos)));
  const a = path[i], b = path[Math.min(last, i + 1)];
  const f = t.pos - i;
  t.x = a.x + (b.x - a.x) * f + 0.5;
  t.y = a.y + (b.y - a.y) * f + 0.5;
  t.dx = (b.x - a.x) * t.dir;
  t.dy = (b.y - a.y) * t.dir;
  if (t.dx) t.face = t.dx > 0 ? 1 : -1;
}

// 踏切: 線路のマスのうち、両がわ（左右か上下）に道があるもの。[{ x, y, vertical=線路が縦に走っている }]
export function findCrossings(state) {
  const at = new Map();
  for (const c of state.town.cells) if (c.type === 'road' || c.type === 'rail') at.set(key(c.x, c.y), c.type);
  const out = [];
  for (const c of state.town.cells) {
    if (c.type !== 'rail') continue;
    const road = (dx, dy) => at.get(key(c.x + dx, c.y + dy)) === 'road';
    if (road(-1, 0) && road(1, 0)) out.push({ x: c.x, y: c.y, vertical: true }); // 道は左右、線路は上下
    else if (road(0, -1) && road(0, 1)) out.push({ x: c.x, y: c.y, vertical: false });
  }
  return out;
}
// 遮断機が下りているか（どれかの電車が近い）
export const gateDown = (crossing, trains) => trains.some((t) => Math.abs(t.x - crossing.x - 0.5) + Math.abs(t.y - crossing.y - 0.5) < TR.gateDist);

// 通勤の計画: いまの場所 (x, y) から行き先 (dx, dy) まで遠いとき、乗る駅と降りる駅を決める。近ければ null
// { line=路線の番号, from, to（stops の番号） }
export function planCommute(lines, x, y, dx, dy) {
  const walk = Math.abs(dx - x) + Math.abs(dy - y);
  if (walk < TR.commuteMin) return null;
  let best = null;
  lines.forEach((line, li) => {
    const near = (px, py) => {
      let b = null;
      line.stops.forEach((s, i) => { const size = BUILDING_BY_ID[s.cell.type].size; const d = Math.abs(s.cell.x + size / 2 - px) + Math.abs(s.cell.y + size / 2 - py); if (!b || d < b.d) b = { i, d }; });
      return b;
    };
    const a = near(x, y), b = near(dx, dy);
    if (a.i === b.i || a.d > TR.stationReach || b.d > TR.stationReach) return;
    const total = a.d + b.d;
    if (total < walk - 3 && (!best || total < best.total)) best = { line: li, from: a.i, to: b.i, total };
  });
  return best;
}
// 出勤と退勤の多い時間か
export const isRush = (date = new Date()) => TR.rush.some(([a, b]) => date.getHours() >= a && date.getHours() < b);
