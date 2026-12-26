// 称号（data/titles.js）の判定。進み具合はセーブデータから数える（数えられないものだけ state.stats に持つ）。
// state.titles = { 称号のid: true }。取ると霊玉をもらえる。
import { CONFIG } from '../data/config.js';
import { TITLES } from '../data/titles.js';
import { IDKS } from '../data/idk.js';
import { BUILDINGS } from '../data/buildings.js';
import { STAGES } from '../data/stages.js';
import { trialStars, zukanPercent } from './state.js';
import { isFriend, townSize } from './townLogic.js';
import { humanity } from './city.js';

const SHOPS = BUILDINGS.filter((b) => b.kind === 'shop' && !b.facility).map((b) => b.id);
const FACILITIES = BUILDINGS.filter((b) => b.facility).map((b) => b.id);

// 進み具合をまとめたもの
export function titleFacts(state) {
  const cells = state.town.cells;
  const own = Object.values(state.idk);
  const types = (list, staffed) => new Set(cells.filter((c) => list.includes(c.type) && (!staffed || c.worker)).map((c) => c.type)).size;
  return {
    stats: state.stats || {},
    idkTotal: IDKS.length,
    owned: own.length,
    residents: cells.reduce((n, c) => n + c.residents.length, 0),
    together: cells.some((c) => c.residents.some((a) => c.residents.some((b) => a !== b && isFriend(a.id, b.id)))) ? 1 : 0,
    shopsOpen: types(SHOPS, true), shopTotal: SHOPS.length,
    facilities: types(FACILITIES, false), facilityTotal: FACILITIES.length,
    cells: cells.length,
    size: townSize(state),
    trueEnd: state.story && state.story.true_end ? 1 : 0, human: humanity(state).score,
    shiny: Object.values(state.zukan).filter((z) => z.shiny).length, // 色違いを仲間にしたことのある種類
    rules: Object.values(state.zukan).reduce((n, z) => n + z.rules.filter(Boolean).length, 0),
    maxForm: Math.max(...own.map((o) => o.form)),
    maxLevel: Math.max(...own.map((o) => o.level)),
    maxCount: Math.max(...own.map((o) => o.count || 1)),
    maxSpare: Math.max(...own.map((o) => (o.form === 3 ? (o.count || 1) - 1 : 0))),
    car: state.carLevel, carMax: CONFIG.car.levels.length - 1,
    cleared: (n) => STAGES.filter((s) => s.chapter <= n && state.invasion.cleared[s.id]).length,
    night: Object.keys(state.invasion.night || {}).length,
    ushi: Object.keys(state.invasion.ushi || {}).length,
    humans: Object.values(state.humans || {}).reduce((n, v) => n + v, 0),
    stars3: IDKS.filter((y) => trialStars(state, y.id) === 3).length, // 腕試しで★3を取った種類
    zukan: Math.round(IDKS.reduce((s, y) => s + zukanPercent(state, y.id), 0) / IDKS.length),
  };
}
// 一覧（図鑑用）: { ...称号, done, cur, goal }
export function titleList(state) {
  const f = titleFacts(state);
  const got = state.titles || {};
  return TITLES.map((t) => { const [cur, goal] = t.prog(f); return { ...t, done: !!got[t.id], cur, goal }; });
}
// いちばん近い、まだ取っていない称号（ホームの「もうすこし」）。全部取っていれば null
export function nearestTitle(state) {
  const rest = titleList(state).filter((t) => !t.done);
  if (!rest.length) return null;
  return rest.reduce((a, b) => (b.cur / b.goal > a.cur / a.goal ? b : a));
}
// 条件を満たした称号を取る。新しく取ったものを返す（霊玉はここで足す）
export function checkTitles(state, date = new Date()) {
  if (!state || !state.idk || globalThis.__noTitles) return [];
  state.titles ||= {};
  state.stats ||= {};
  if (date.getHours() < 4) state.stats.lateNight = 1;
  const f = titleFacts(state);
  const got = [];
  for (const t of TITLES) {
    if (state.titles[t.id]) continue;
    const [cur, goal] = t.prog(f);
    if (cur < goal) continue;
    state.titles[t.id] = true;
    state.orbs += t.orbs;
    got.push(t);
  }
  return got;
}
