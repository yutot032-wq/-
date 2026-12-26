// 住民のおねがい。街の住民が、ときどき頭の上に印を出しておねがいをする（同時に3件まで、1日に新しく出るのは3件まで）。
// 内容は3種類: 品物がほしい（item）／ 家具がほしい（furniture）／ だれかの近くに住みたい・働きたい（live / work）。
// かなえると、機嫌が1日のあいだ1つ上がり、霊玉を少しもらえる（1日の合計に上限）。たまに証拠。断っても放っておいても、何も失わない。
// state.requests = { day, made（今日出た数）, orbs（今日もらった霊玉）, nextAt, list: [{ uid, id, kind, what, n, who, shop, t }] }
import { CONFIG } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { ITEMS, ITEM_BY_ID, EVIDENCE_BY_ID } from '../data/items.js';
import { BUILDING_BY_ID, shopOfItem } from '../data/buildings.js';
import { FURNITURE, FURNITURE_BY_ID } from '../data/furniture.js';
import { REQUEST, REQUEST_LINES, fill } from '../data/text.js';
import { addEvidence, addItem, bump } from './state.js';
import { foodOf, friendsOf, furnitureOf, giftBlock, homeOf, jobOf, roomOf } from './townLogic.js';
import { currentChapter, rollEvidence } from './progress.js';
import { dayKey } from './daily.js';
import { cityStage, giftCost } from './city.js';
import { REQUEST_CITY } from '../data/cityText.js';

const Q = CONFIG.requests;
const pickOne = (list, rng) => list[Math.floor(rng() * list.length)];
const goodShops = (id) => [].concat(IDK_BY_ID[id].shop);

function book(state, now) {
  const R = (state.requests ||= { day: '', made: 0, orbs: 0, nextAt: 0, list: [] });
  const day = dayKey(new Date(now));
  if (R.day !== day) { R.day = day; R.made = 0; R.orbs = 0; }
  return R;
}
export const requestList = (state) => (state.requests ? state.requests.list : []);

// そのIDKのおねがいを1つ作る（いま、かなえようのあるものだけ）。作れなければ null。
function makeRequest(state, id, now, rng) {
  const def = IDK_BY_ID[id];
  const home = homeOf(state, id);
  const room = roomOf(home, id);
  const made = new Set(state.town.cells.flatMap((c) => BUILDING_BY_ID[c.type].products || [])); // 街の店で作れる品物
  const kinds = ['item', 'item', 'furniture', 'furniture', 'near'].sort(() => rng() - 0.5);
  for (const kind of kinds) {
    if (kind === 'item') {
      const tools = ITEMS.filter((it) => it.tool && made.has(it.id)).map((it) => it.id);
      const what = made.has(foodOf(state, id)) && (rng() < 0.65 || !tools.length) ? foodOf(state, id) : tools.length ? pickOne(tools, rng) : null;
      if (what) {
        // 街の段階ごとのおねがいの文（data/cityText.js）があれば、ときどきそれを使う
        const lv = cityStage(state);
        const line = lv >= 1 && REQUEST_CITY[lv][id] && rng() < 0.5 ? REQUEST_CITY[lv][id] : null;
        return { id, kind, what, n: 1 + (rng() < 0.4 ? 1 : 0), t: now, ...(line ? { line } : {}) };
      }
    }
    if (kind === 'furniture') {
      const f = furnitureOf(room);
      const have = new Set([...f.floor, ...f.wall].map((x) => x.id));
      const ok = FURNITURE.filter((x) => !have.has(x.id) && !giftBlock(state, room, x.id)).map((x) => x.id);
      const liked = ok.filter((x) => def.likes.includes(x));
      const what = liked.length ? liked[0] : ok.length ? pickOne(ok, rng) : null;
      if (what) return { id, kind, what, t: now };
    }
    if (kind === 'near') {
      const pal = friendsOf(id).find((f) => state.idk[f] && homeOf(state, f) && homeOf(state, f) !== home);
      const job = jobOf(state, id);
      const shop = (!job || !goodShops(id).includes(job.type)) ? goodShops(id).find((t) => state.town.cells.some((c) => c.type === t)) : null;
      if (pal && (rng() < 0.5 || !shop)) return { id, kind: 'live', who: pal, t: now };
      if (shop) return { id, kind: 'work', shop, t: now };
    }
  }
  return null;
}

// 時間を進める: 古いおねがいを消し、間があいていれば新しいおねがいを1つ出す。新しく出たら true。
export function tickRequests(state, now = Date.now(), rng = Math.random) {
  const R = book(state, now);
  R.list = R.list.filter((r) => now - r.t < Q.life * 1000 && state.idk[r.id] && homeOf(state, r.id));
  if (R.list.length >= Q.max || R.made >= Q.perDay || now < (R.nextAt || 0)) return false;
  const ids = state.town.cells.flatMap((c) => c.residents.map((r) => r.id)).filter((id) => state.idk[id] && !R.list.some((r) => r.id === id));
  if (!ids.length) return false;
  const req = makeRequest(state, pickOne(ids, rng), now, rng);
  R.nextAt = now + (Q.gap[0] + rng() * (Q.gap[1] - Q.gap[0])) * 1000;
  if (!req) return false;
  req.uid = (R.seq = (R.seq || 0) + 1);
  R.list.push(req);
  R.made++;
  return true;
}

// おねがいの文（そのIDKの口調）と、必要なものの説明
export function requestLine(r) {
  const what = r.kind === 'item' ? ITEM_BY_ID[r.what].name + (r.n > 1 ? `${r.n}つ` : '') : r.kind === 'furniture' ? FURNITURE_BY_ID[r.what].name : '';
  return fill(r.line || REQUEST_LINES[r.id][r.kind], { what, who: r.who ? IDK_BY_ID[r.who].name : '', shop: r.shop ? BUILDING_BY_ID[r.shop].name : '' });
}
// いまの様子: { ok（かなえられる）, need（必要なものの文）, cost（かかる霊玉）, how（どうすればよいか）}
export function requestState(state, r) {
  const name = IDK_BY_ID[r.id].name;
  if (r.kind === 'item') {
    const have = state.items[r.what] || 0;
    return { ok: have >= r.n, need: `${ITEM_BY_ID[r.what].name} ×${r.n}（持っている数 ${have}）`, how: have >= r.n ? '' : shopOfItem(r.what) ? `街の${shopOfItem(r.what).name}で作れる` : '街の店で作れる' };
  }
  if (r.kind === 'furniture') {
    const room = roomOf(homeOf(state, r.id), r.id);
    const f = FURNITURE_BY_ID[r.what];
    const placed = !!room && room.gifts.includes(r.what);
    const block = placed || !room ? null : giftBlock(state, room, r.what);
    const cost = giftCost(state, f);
    return { ok: placed || (!block && state.orbs >= cost), need: placed ? `${f.name}（もう贈った）` : `${f.name}（贈るのに霊玉${cost}）`, cost: placed ? 0 : cost, how: block || (placed || state.orbs >= f.cost ? '' : '霊玉が足りない') };
  }
  if (r.kind === 'live') {
    const ok = !!roomOf(homeOf(state, r.id), r.who);
    return { ok, need: `${IDK_BY_ID[r.who].name}と同じ家に住む`, how: ok ? '' : fill(REQUEST.howLive, { who: IDK_BY_ID[r.who].name, name }) };
  }
  const job = jobOf(state, r.id);
  const ok = !!job && job.type === r.shop;
  return { ok, need: `${BUILDING_BY_ID[r.shop].name}で働く`, how: ok ? '' : fill(REQUEST.howWork, { shop: BUILDING_BY_ID[r.shop].name, name }) };
}
// かなえる。できなければ null。できたら { orbs, evidence, line, capped }
export function fulfilRequest(state, r, now = Date.now(), rng = Math.random) {
  const s = requestState(state, r);
  if (!s.ok) return null;
  const R = book(state, now);
  if (r.kind === 'item') addItem(state, r.what, -r.n);
  if (r.kind === 'furniture' && s.cost) {
    state.orbs -= s.cost;
    roomOf(homeOf(state, r.id), r.id).gifts.push(r.what);
  }
  const want = Q.baseOrbs + Q.perChapter * currentChapter(state);
  const orbs = Math.max(0, Math.min(want, Q.orbCap - R.orbs)); // 1日の合計に上限
  R.orbs += orbs;
  state.orbs += orbs;
  const evidence = rng() < Q.evidenceChance ? rollEvidence(rng) : null;
  if (evidence) addEvidence(state, evidence, 1);
  (state.cheer ||= {})[r.id] = now + Q.cheer * 1000;
  bump(state, 'requests');
  R.list = R.list.filter((x) => x !== r);
  return { orbs, evidence: evidence ? EVIDENCE_BY_ID[evidence].name : null, line: REQUEST_LINES[r.id].thanks, capped: orbs < want };
}
// 断る（何も失わない）
export function declineRequest(state, r) {
  if (state.requests) state.requests.list = state.requests.list.filter((x) => x !== r);
}
