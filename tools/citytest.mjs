// 街づくり（追加仕様04）で、生産と育成の速さがどれだけ変わるかを数える。
// 使い方: node tools/citytest.mjs
// 同じ住民（店員9体）で、「前のまま（建て替えなし・となりの効果なし・隠れ里）」と、段階ごと・建て替えごとの街をくらべる。
// 数えるもの: 1日（24時間・閉じたまま）に作られる品物の数、こまめに受け取ったとき（在庫が上限に届かない）の数、好物でレベルが上がる回数（好物2個で1レベル）。
import { newState, newCell } from '../js/state.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { CONFIG } from '../data/config.js';
import { CITY } from '../data/city.js';
import { IDKS } from '../data/idk.js';
import { cityStage, humanity, STAGE_NAMES } from '../js/city.js';
import { moveIn, tickTown, townFacts, productionRate, production } from '../js/townLogic.js';

const WORKERS = ['zashiki', 'hanako', 'ittan', 'kuchisake', 'tsuchinoko', 'chupacabra', 'bigfoot', 'nessie', 'turbo_baba'];
const SHOPS = ['butcher', 'greengrocer', 'diner', 'liquor', 'craft', 'barber', 'fish_shop', 'kimono', 'ame_shop'];
function town({ gap = 3, roads = 0, stage = 1, extra = [], three = false }) {
  const st = newState();
  for (const y of IDKS) st.idk[y.id] = { count: 1, level: 5, form: 1 };
  st.town.cells = []; st.town.bought = 12;
  const put = (t, x, y, e = {}) => { const c = newCell(st, t, x, y, e); st.town.cells.push(c); return c; };
  for (let r = 0; r < roads; r++) for (let x = 0; x < 50; x++) put('road', x, 6 + r * 7);
  // three=true は、3体ずつ3軒にまとめる（2体目からは半分の速さ）
  if (three) for (let i = 0; i < 3; i++) put(SHOPS[i], 12 + i * gap, 4, { worker: WORKERS[i * 3], helpers: [WORKERS[i * 3 + 1], WORKERS[i * 3 + 2]], stage: 3, product: BUILDING_BY_ID[SHOPS[i]].products[0] });
  else SHOPS.forEach((t, i) => put(t, 12 + i * gap, 4, { worker: WORKERS[i], stage, product: BUILDING_BY_ID[t].products[0] }));
  for (let i = 0; i < 3; i++) { const h = put('house', 12 + i * 3, 8, { stage: 3 }); /* 9体が住めるように、この3軒だけ3段階 */ for (const id of WORKERS.slice(i * 3, i * 3 + 3)) moveIn(st, h, id); }
  for (const [t, x, y, e] of extra) put(t, x, y, e || {});
  return st;
}
const START = new Date(2026, 4, 11, 0, 0, 0).getTime(); // 月曜の0時から
function day(st, every) {
  // every 時間ごとに受け取る（0 = 1日の終わりに1回だけ）
  for (const c of st.town.cells) { c.last = START; c.stock = 0; c.progress = 0; }
  let total = 0;
  const steps = every ? 24 / every : 1;
  for (let i = 1; i <= steps; i++) { tickTown(st, START + (i * 24 / steps) * 3600000); for (const c of st.town.cells) { total += c.stock || 0; c.stock = 0; } }
  return total;
}
const full = [['station', 0, 13, { worker: 'suit_gaikotsu' }], ['station', 40, 13], ['bathhouse', 22, 13], ['factory', 28, 13], ['cinema', 32, 13], ['cityhall', 36, 13, { stage: 3 }], ['sawmill', 6, 0], ['tailor', 3, 8], ['post', 6, 8]];
const rails = Array.from({ length: 37 }, (_, i) => ['rail', 3 + i, 16]);
const houses = (n, y, stage = 1) => Array.from({ length: n }, (_, i) => ['house', 12 + i * 3, y, { stage }]);
const CASES = [
  ['前のまま（店9軒・はなして置く・建て替えなし）', { gap: 5 }],
  ['商店街にする（となり同士で並べる・5軒以上）', { gap: 3, roads: 1 }],
  ['道2本・駅・風呂を足す', { gap: 3, roads: 2, extra: [...full.slice(0, 3), ...rails, ...houses(6, 9)] }],
  ['施設をそろえて、店を2段階', { gap: 3, roads: 3, stage: 2, extra: [...full, ...rails, ...houses(8, 20)] }],
  ['店を3段階（家も増やす）', { gap: 3, roads: 3, stage: 3, extra: [...full, ...rails, ...houses(8, 20, 3), ...houses(8, 24, 3)] }],
  ['3体ずつ3軒にまとめる（3段階）', { gap: 3, roads: 3, three: true, extra: [...full, ...rails, ...houses(8, 20, 3), ...houses(8, 24, 3)] }],
];
let base = null;
console.log('| 街 | にんげん度 | 段階 | 速さの合計 | 在庫の上限の合計 | 1日（1回だけ受け取る） | 1日（4時間ごと） | 好物でのレベル/日 | 前とくらべて |');
console.log('|---|---|---|---|---|---|---|---|---|');
for (const [name, o] of CASES) {
  const st = town(o);
  const facts = townFacts(st);
  const shops = st.town.cells.filter((c) => production(c));
  const rate = shops.reduce((s, c) => s + productionRate(st, c, facts), 0);
  const cap = shops.reduce((s, c) => s + production(c).cap, 0);
  const once = day(st, 0), often = day(st, 4);
  base ||= often;
  console.log(`| ${name} | ${facts.human.score ?? facts.human.total ?? JSON.stringify(Object.keys(facts.human))} | ${STAGE_NAMES[facts.city]} | ${rate.toFixed(2)} | ${cap} | ${once} | ${often} | ${(often / CONFIG.growth.foodPerLevel).toFixed(1)} | ${(often / base).toFixed(2)}倍 |`);
}
console.log(`\n霊玉: 店は霊玉を作らない（品物だけ）。おねがいのお礼は1日 ${CONFIG.requests.orbCap} まで（変えていない）。建て替えは霊玉を使うだけ（${CITY.upgrade.house.cost.slice(2).join('・')} / ${CITY.upgrade.shop.cost.slice(2).join('・')} / ${CITY.upgrade.facility.cost.slice(2).join('・')}）。`);
