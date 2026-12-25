// るすのあいだ: ゲームを閉じていた間に、街で実際に起きたことをまとめる（30分以上あけて開いたとき、ホームに入る前に出す）。
// ・生産は、本当に増えた数（閉じていた間の計算は js/townLogic.js の tickTown。ここで霊玉や品物を足すことはしない）。
// ・住民の出来事は、閉じていた間のどこかの時刻をえらび、その時刻の時間割（寝ている・働いている・食事・休日・自由時間）と行き先から、
//   実際に同じ場所にいた住民どうし・同じ家の住民どうし・相性の良い組み合わせを見つけて、文をえらぶ（文は data/away.js）。
// 過去の報告は state.diary に20件まで残り、図鑑の「にっき」で読める。
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { ITEM_BY_ID } from '../data/items.js';
import { AWAY_FRIENDS, AWAY_FULL, AWAY_HOUSE, AWAY_HOUSE_SLEEP, AWAY_LUNCH, AWAY_MADE, AWAY_MEET, AWAY_MORE, AWAY_PLACE, AWAY_QUIET, AWAY_SOLO, AWAY_VISIT, AWAY_WHEN } from '../data/away.js';
import { fill } from '../data/text.js';
import { AWAY_CITY } from '../data/cityText.js';
import { eventOf } from './season.js';
import { activityAt, baseOf, hangoutOf, isFriend, lunchShopOf, production, tickTown, townFacts } from './townLogic.js';

export const AWAY_MIN = 30 * 60 * 1000; // これ以上あけて開いたら、報告を出す
export const AWAY_LINES = 5;
export const DIARY_MAX = 20;
const order = Object.fromEntries(IDKS.map((y, i) => [y.id, i]));
const whenOf = (date) => { const h = date.getHours(); return AWAY_WHEN.find(([lim]) => h < lim)[1]; };

// いつから留守だったか（以前のセーブには記録が無いので、街の時間を最後に進めた時刻を使う）
export function lastSeenOf(state) {
  return state.lastSeen || state.town.cells.reduce((m, c) => Math.max(m, c.last || 0), 0) || 0;
}

// 報告を作る。state の生産は、ここで to の時刻まで進む。{ from, to, lines: [{ text, uid, key }] }
export function buildAway(state, from, to = Date.now(), rng = Math.random) {
  const cells = state.town.cells;
  const recent = new Set((state.diary || []).slice(0, 2).flatMap((d) => d.keys || [])); // 同じ文が続かないように（直前の2回ぶんに出た文は使わない）
  // must=true は、かならず何か返す（生産の知らせ）。そうでなければ、使える文が無いとき null（その出来事は見送る）
  const pick = (list, prefix, must = false) => {
    const idx = list.map((_, i) => i).filter((i) => !recent.has(`${prefix}${i}`));
    if (!idx.length && !must) return null;
    const i = idx.length ? idx[Math.floor(rng() * idx.length)] : Math.floor(rng() * list.length);
    return { tpl: list[i], key: `${prefix}${i}` };
  };
  const lines = [];
  // ---- 1. 生産（本当の数）----
  const before = new Map(cells.map((c) => [c.uid, c.stock || 0]));
  tickTown(state, to);
  const made = cells.map((c) => ({ c, n: (c.stock || 0) - before.get(c.uid), p: production(c) })).filter((m) => m.n > 0 && m.p && m.c.worker).sort((a, b) => b.n - a.n);
  made.slice(0, 2).forEach((m) => {
    const vars = { shop: BUILDING_BY_ID[m.c.type].name, a: IDK_BY_ID[m.c.worker].name, item: ITEM_BY_ID[m.p.id].name, n: m.n };
    if (m.c.stock >= m.p.cap) lines.push({ text: fill(AWAY_FULL, vars), uid: m.c.uid, key: 'full' });
    else { const t = pick(AWAY_MADE, 'made', true); lines.push({ text: fill(t.tpl, vars), uid: m.c.uid, key: t.key }); }
  });
  if (made.length > 2) lines.push({ text: fill(AWAY_MORE, { n: made.length - 2 }), uid: null, key: 'more' });
  // ---- 2. 住民の出来事（閉じていた間の、どこかの時刻の街のようすから）----
  const facts = townFacts(state);
  const ids = Object.keys(state.idk).filter((id) => facts.homeBy[id] || facts.jobBy[id]);
  const used = new Set();
  const events = [];
  const name = (id) => IDK_BY_ID[id].name;
  for (let k = 0; k < 10 && events.length < AWAY_LINES - lines.length && ids.length; k++) {
    const t = new Date(from + (to - from) * (0.1 + 0.8 * rng()));
    const when = whenOf(t);
    // その時刻に、だれがどこで何をしていたか（街の画面の planWalkers と同じ決まり）
    const at = ids.filter((id) => !used.has(id)).map((id) => {
      const home = facts.homeBy[id];
      const job = facts.jobBy[id];
      const act = activityAt(id, !!job, t);
      let dest = home || job;
      if (act === 'work') dest = job;
      else if (act === 'lunch') dest = lunchShopOf(state, id, facts) || home || job;
      else if (act === 'free' || act === 'holiday') dest = hangoutOf(state, id, facts, t) || baseOf(state, id, facts);
      return { id, act, dest: dest && dest.type ? dest : null, home };
    });
    const pairs = [];
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      let [a, b] = [at[i], at[j]];
      if (!a.dest || a.dest !== b.dest) continue;
      if (order[a.id] > order[b.id]) [a, b] = [b, a];
      const out = (x) => x.act === 'free' || x.act === 'holiday';
      const type = a.dest.type;
      const vars = { when, a: name(a.id), b: name(b.id), shop: BUILDING_BY_ID[type].name };
      const awake = a.act !== 'sleep' && b.act !== 'sleep';
      let cand = null;
      if (awake && isFriend(a.id, b.id) && AWAY_FRIENDS[`${a.id}+${b.id}`]) cand = { list: AWAY_FRIENDS[`${a.id}+${b.id}`], prefix: `fr:${a.id}+${b.id}:`, w: 5 };
      else if (out(a) && out(b)) cand = { list: AWAY_PLACE[type] || AWAY_MEET, prefix: AWAY_PLACE[type] ? `pl:${type}:` : 'meet', w: 3 };
      else if (a.act === 'lunch' && b.act === 'lunch') cand = { list: AWAY_LUNCH, prefix: 'lunch', w: 3 };
      else if ((a.act === 'lunch' && b.act === 'work') || (b.act === 'lunch' && a.act === 'work')) { const [c, w] = a.act === 'lunch' ? [a, b] : [b, a]; Object.assign(vars, { a: name(c.id), b: name(w.id) }); cand = { list: AWAY_VISIT, prefix: 'visit', w: 3 }; }
      else if (a.dest === a.home && b.dest === b.home && a.act === 'sleep' && b.act === 'sleep') cand = { list: AWAY_HOUSE_SLEEP, prefix: 'hs', w: 1 };
      else if (a.dest === a.home && b.dest === b.home && awake) cand = { list: AWAY_HOUSE, prefix: 'house', w: 2 };
      if (cand) pairs.push({ ...cand, vars, ids: [a.id, b.id], uid: a.dest.uid });
    }
    let ev = null;
    // 街の段階ごとの出来事（data/cityText.js。営業時間・行列・残業・終電 など）を、ときどきまぜる
    const lv = facts.city;
    const fest = eventOf(t); // その日の行事（正月・花見・梅雨 など）の出来事
    if (fest && at.length && rng() < 0.35) {
      const one = at[Math.floor(rng() * at.length)];
      ev = { list: fest.away, prefix: `ev:${fest.id}:`, vars: { when, a: name(one.id) }, ids: [one.id], uid: (one.home || one.dest || {}).uid ?? null };
    } else if (lv >= 1 && at.length && rng() < 0.4) {
      const one = at[Math.floor(rng() * at.length)];
      ev = { list: AWAY_CITY[lv], prefix: `city${lv}:`, vars: { when, a: name(one.id) }, ids: [one.id], uid: (one.home || one.dest || {}).uid ?? null };
    } else if (pairs.length) {
      // 相性の良い組み合わせ・外で居合わせた組み合わせを、出やすくする
      let r = rng() * pairs.reduce((s, p) => s + p.w, 0);
      ev = pairs.find((p) => (r -= p.w) <= 0) || pairs[0];
    } else if (at.length) {
      // だれも居合わせていなければ、ひとりの様子（寝ている・働いている・休んでいる）
      const one = at[Math.floor(rng() * at.length)];
      const kind = one.act === 'sleep' ? 'sleep' : one.act === 'work' ? 'work' : 'rest';
      const tpl = AWAY_SOLO[IDK_BY_ID[one.id].art || one.id]?.[kind];
      if (tpl) ev = { list: [tpl], prefix: `solo:${one.id}:${kind}:`, vars: { when, shop: one.dest ? BUILDING_BY_ID[one.dest.type].name : '' }, ids: [one.id], uid: one.dest ? one.dest.uid : null };
    }
    if (!ev) continue;
    const t2 = pick(ev.list, ev.prefix);
    if (!t2 || events.some((e) => e.key === t2.key)) continue;
    ev.ids.forEach((id) => used.add(id));
    events.push({ text: fill(t2.tpl, ev.vars), uid: ev.uid, key: t2.key });
  }
  lines.push(...events);
  if (!lines.length) { const t = pick(AWAY_QUIET, 'quiet', true); lines.push({ text: fill(t.tpl, { when: whenOf(new Date((from + to) / 2)) }), uid: null, key: t.key }); }
  return { from, to, lines: lines.slice(0, AWAY_LINES) };
}

// にっきに残す（新しい順。20件まで）
export function keepDiary(state, report) {
  state.diary = [{ from: report.from, to: report.to, lines: report.lines.map((l) => l.text), keys: report.lines.map((l) => l.key) }, ...(state.diary || [])].slice(0, DIARY_MAX);
}
