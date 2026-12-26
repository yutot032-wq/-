// 今日のうわさ: 毎日1件、日付から決まる特別な腕試し。相手は、すでに仲間にしたことのあるIDK。その日だけの条件が1つ付く。
// 相手の強さは、手持ちの仲間のレベルに合わせる（上から5体の平均）。条件ごとの強さの補正は data/dailyFit.js（tools/dailytest.mjs が合わせる）。
// 逃しても何も失わない。連続日数は数えない。
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { DAILY_FIT } from '../data/dailyFit.js';
import { DAILY, fill } from '../data/text.js';
import { SHINY } from '../data/shiny.js';

// その日だけの条件（文は data/text.js の DAILY.conds）。mods は js/battle.js に渡す
export const DAILY_CONDS = [
  { id: 'slow', mods: { regenMul: 0.6 } }, // 霊力の回復が遅い
  { id: 'noItems', mods: {}, noItems: true }, // 道具が使えない
  { id: 'fastOnly', mods: { roleOnly: 'fast' } }, // 速攻役しか出せない
  { id: 'small', mods: { fieldMax: 6 } }, // 場に出せるのは6体まで
  { id: 'rush', mods: { enrageAfter: 120 } }, // 敵の強化が早い
];
export const COND_BY_ID = Object.fromEntries(DAILY_CONDS.map((c) => [c.id, c]));
export const DAILY_REWARD_MUL = 2; // 霊玉は、同じレベルの侵攻の報酬のこの倍
export const dailyOrbs = (level) => Math.round((40 + 16 * level + level * level) * DAILY_REWARD_MUL);

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 手持ちの強さ: レベルの高い順に5体の平均
export function topLevel(state) {
  const lv = Object.values(state.idk).map((o) => o.level).sort((a, b) => b - a).slice(0, 5);
  return Math.max(1, Math.round(lv.reduce((s, v) => s + v, 0) / lv.length));
}
// 補正を合わせた3つの帯（第1形態のころ / 第2形態のころ / 真の姿のころ）
export const bucketOf = (level) => (level < 10 ? 0 : level < 34 ? 1 : 2);
export const fitKey = (id, cond, level) => `${id}:${cond}:${bucketOf(level)}`;

// その日のうわさを、いまの手持ちからえらぶ（セーブには書かない）
function pickDaily(state, date) {
  const day = dayKey(date);
  const h = hash(day);
  const owned = IDKS.map((y) => y.id).filter((id) => state.idk[id]);
  const id = owned[h % owned.length];
  const level = topLevel(state);
  const fast = owned.filter((x) => IDK_BY_ID[x].role === 'fast').length;
  const banFast = (TRIALS[id].rules || []).some((r) => r.type === 'banDeploy' && r.role === 'fast'); // 速攻役が禁じ手の相手に、速攻役だけの日は出さない
  // 検証で勝率が合わせられた条件だけを出す。速攻役だけの日は、速攻役が2体以上いるときだけ
  const conds = DAILY_CONDS.filter((c) => DAILY_FIT[fitKey(id, c.id, level)] != null && (c.id !== 'fastOnly' || (fast >= 2 && !banFast)));
  const cond = conds.length ? conds[(h >>> 9) % conds.length].id : 'noItems';
  return { day, id, cond, done: false };
}
// その日のうわさを決めて、セーブに覚えておく（1日のあいだは変わらない）。state.daily = { day, id, cond, done }
// ホームの「このあと」で予告した「あしたのうわさ」（state.dailyNext）があれば、そのとおりにする
export function ensureDaily(state, date = new Date()) {
  const day = dayKey(date);
  if (state.daily && state.daily.day === day && state.idk[state.daily.id]) return state.daily;
  const next = state.dailyNext;
  state.daily = next && next.day === day && state.idk[next.id] ? { ...next, done: false } : pickDaily(state, date);
  return state.daily;
}
// あしたのうわさ（予告）。一度決めたら覚えておき、あしたはそのとおりに出す
export function tomorrowDaily(state, date = new Date()) {
  const t = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 12);
  const day = dayKey(t);
  if (!state.dailyNext || state.dailyNext.day !== day || !state.idk[state.dailyNext.id]) state.dailyNext = pickDaily(state, t);
  return state.dailyNext;
}
// まだ今日のうわさに勝っていないか
export const dailyOpen = (state, date = new Date()) => !ensureDaily(state, date).done;

// 条件つきの腕試しのステージと条件。level は相手の強さ
export function dailyStage(id, cond, level) {
  return { stage: { ...TRIALS[id], level, powerMul: DAILY_FIT[fitKey(id, cond, level)] ?? 1 }, mods: COND_BY_ID[cond].mods, noItems: !!COND_BY_ID[cond].noItems };
}
// 掲示板に出す1件（腕試しの結果の計算に、ふつうのうわさと同じ形で渡す）
export function dailyRumor(state, date = new Date()) {
  const d = ensureDaily(state, date);
  const level = topLevel(state);
  return {
    daily: true, idkId: d.id, cond: d.cond, level, truth: 'real', shiny: hash(`${d.day}*`) % Math.round(1 / SHINY.chance) === 0, cred: 3, danger: TRIALS[d.id].danger, // 色違いの日もある（日付で決まる）
    orbs: dailyOrbs(level),
    text: fill(DAILY.rumor, { name: IDK_BY_ID[d.id].name }) + DAILY.conds[d.cond].rumor,
  };
}
