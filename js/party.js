// 追加仕様08 P3-3・P3-4: 仲間の一覧の並べ替え・絞り込みと、おすすめ編成・編成の保存。
// 画面にさわらない関数だけを置く（node でも動かして確かめられるように、js/state.js は読まない）。
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID, ROLES } from '../data/idk.js';
import { ITEM_BY_ID } from '../data/items.js';
import { STAGE_BY_ID } from '../data/stages.js';
import { TRIALS } from '../data/trials.js';
import { ROLE_ORDER, SORTS, TAG_NAMES, TIDY } from '../data/tidyText.js';

const put = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));

// ---- 一覧の見方（並べ替えと絞り込み）。以前のセーブには無いので、無ければ作る
export function listView(state) {
  const v = (state.listView ||= {});
  if (!SORTS.includes(v.sort)) v.sort = 'book';
  if (!ROLES[v.role]) v.role = null;
  if (typeof v.lineage !== 'string') v.lineage = null;
  v.favOnly = !!v.favOnly;
  return v;
}
export function favs(state) {
  return (state.fav ||= {});
}
export function toggleFav(state, id) {
  const f = favs(state);
  if (f[id]) delete f[id]; else f[id] = true;
  return !!f[id];
}
// 持っている仲間を、いまの見方で並べて返す（同じ種類は1つ）
export function sortedOwned(state, view = listView(state)) {
  const got = Object.keys(state.idk).filter((id) => IDK_BY_ID[id]); // 仲間になった順
  const book = (id) => IDKS.indexOf(IDK_BY_ID[id]);
  const f = favs(state);
  let ids = got.filter((id) => {
    const y = IDK_BY_ID[id];
    return (!view.role || y.role === view.role) && (!view.lineage || y.lineage === view.lineage) && (!view.favOnly || f[id]);
  });
  const lv = (id) => state.idk[id].level || 1;
  if (view.sort === 'new') ids.reverse();
  else if (view.sort === 'role') ids.sort((a, b) => ROLE_ORDER.indexOf(IDK_BY_ID[a].role) - ROLE_ORDER.indexOf(IDK_BY_ID[b].role) || lv(b) - lv(a) || book(a) - book(b));
  else if (view.sort === 'level') ids.sort((a, b) => lv(b) - lv(a) || book(a) - book(b));
  else if (view.sort === 'cost') ids.sort((a, b) => IDK_BY_ID[a].cost - IDK_BY_ID[b].cost || book(a) - book(b));
  else ids.sort((a, b) => book(a) - book(b));
  return ids;
}
// 絞り込みのボタンを押すたびに、次の値へ（null=すべて → 1つめ → … → null）
export function cycle(list, cur) {
  const i = list.indexOf(cur);
  return i + 1 < list.length ? list[i + 1] : null;
}

// ---- おすすめ編成
const matches = (r, who) => (r.role ? who.role === r.role : (who.tags || []).includes(r.tag)); // js/rules.js と同じ決まり
const what = (r) => (r.role ? `${ROLES[r.role].name}役` : TAG_NAMES[r.tag] || r.tag);
const FORM_MUL = [1, 1, 1.2, 1.5, 2];
// 強さの目安（レベルと霊力から。形態と重なりで少し上がる）
export function powerScore(state, id) {
  const o = state.idk[id];
  const y = IDK_BY_ID[id];
  return (8 + (o.level || 1)) * Math.sqrt(y.cost) * (FORM_MUL[o.form || 1] || 1) * (1 + 0.01 * Math.min(10, (o.count || 1) - 1));
}
// 腕試しで、開示ずみのルールだけを返す
export function knownRules(state, bossId) {
  const t = TRIALS[bossId];
  const z = state.zukan[bossId];
  if (!t || !z || !z.rules) return [];
  return t.rules.filter((r, i) => z.rules[i]);
}
// その仲間を編成に入れると、開示ずみのルールを破るか
export function breaksRule(rules, id) {
  const y = IDK_BY_ID[id];
  return rules.some((r) => (r.type === 'banDeploy' && matches(r, y)) || (r.type === 'banParty' && r.id === id));
}
// target: { mode: 'trial', bossId } | { mode: 'invasion', stageId } | null（相手を決めない）
// 返すもの: { ids, loadout, reason, roles } / 仲間が1体もいなければ null
export function autoParty(state, target = null) {
  const rules = target && target.mode === 'trial' ? knownRules(state, target.bossId) : [];
  const owned = Object.keys(state.idk).filter((id) => IDK_BY_ID[id]);
  const ok = owned.filter((id) => !breaksRule(rules, id)).sort((a, b) => powerScore(state, b) - powerScore(state, a));
  if (!ok.length) return null;
  const max = CONFIG.partyMax;
  const ids = [];
  const add = (id) => { if (id && !ids.includes(id) && ids.length < max) { ids.push(id); return true; } return false; };
  const has = (role) => ids.some((id) => IDK_BY_ID[id].role === role);
  const notes = [];
  // 1. 弱点・作法で要る仲間（「この役割・この属性の攻撃が効く」「この仲間を出す」）
  for (const r of rules) {
    if (r.type !== 'hitBy' && r.type !== 'needDeploy') continue;
    if (ids.some((id) => matches(r, IDK_BY_ID[id]))) continue;
    if (add(ok.find((id) => matches(r, IDK_BY_ID[id])))) notes.push(put(TIDY.reasonNeed, { what: what(r) }));
  }
  // 2. 壁を1体、遠距離を1体、火力を1体
  for (const role of ['wall', 'ranged', 'power']) if (!has(role)) add(ok.find((id) => IDK_BY_ID[id].role === role));
  // 3. 残りは強い順。速攻がいれば、1枠は速攻に空けておく
  const fast = has('fast') ? null : ok.find((id) => IDK_BY_ID[id].role === 'fast' && !ids.includes(id));
  for (const id of ok) {
    if (ids.length >= max - (fast && !has('fast') ? 1 : 0)) break;
    add(id);
  }
  if (fast && !has('fast')) add(fast);
  for (const id of ok) add(id); // まだ空きがあれば埋める
  // 先頭（ホームに立つ仲間）は、今の先頭が入っていればそのまま
  const lead = state.party && state.party[0];
  if (ids.includes(lead)) { ids.splice(ids.indexOf(lead), 1); ids.unshift(lead); }

  // 道具: 開示ずみの弱点・作法の道具を、持っていれば積む
  const loadout = (state.loadout || []).filter((it) => ITEM_BY_ID[it]);
  for (const r of rules) {
    if (!r.item || !ITEM_BY_ID[r.item]) continue;
    const name = ITEM_BY_ID[r.item].name;
    if (!((state.items || {})[r.item] > 0)) { if (!notes.some((n) => n.includes(name))) notes.push(put(TIDY.reasonNoItem, { item: name })); continue; }
    if (loadout.includes(r.item)) loadout.splice(loadout.indexOf(r.item), 1);
    else notes.push(put(TIDY.reasonItem, { item: name }));
    loadout.unshift(r.item);
  }
  loadout.length = Math.min(loadout.length, CONFIG.loadoutMax);

  // 理由（1行）
  const roles = { wall: 0, ranged: 0, power: 0, fast: 0 };
  for (const id of ids) roles[IDK_BY_ID[id].role]++;
  const head = Object.keys(roles).filter((r) => roles[r]).map((r) => `${ROLES[r].name}${roles[r]}`).join('・');
  const bans = rules.filter((r) => r.type === 'banDeploy' || r.type === 'banParty');
  const banNotes = bans.map((r) => put(TIDY.reasonBan, { what: r.type === 'banParty' ? IDK_BY_ID[r.id].name : what(r) }));
  const lack = ['wall', 'ranged'].filter((r) => !roles[r] && !bans.some((b) => b.role === r)).map((r) => put(TIDY.reasonLack, { role: ROLES[r].name }));
  return { ids, loadout, roles, reason: [head, ...banNotes, ...notes, ...lack].join('。') };
}
// 相手の名前（おすすめのボタンの横に出す）
export function targetName(target) {
  if (target && target.mode === 'trial' && IDK_BY_ID[target.bossId]) return put(TIDY.targetTrial, { name: IDK_BY_ID[target.bossId].name });
  if (target && target.mode === 'invasion' && STAGE_BY_ID[target.stageId]) return put(TIDY.targetStage, { name: STAGE_BY_ID[target.stageId].name });
  return TIDY.targetNone;
}

// ---- 編成の保存（3つまで）
export function savedParties(state) {
  if (!Array.isArray(state.parties)) state.parties = [null, null, null];
  while (state.parties.length < 3) state.parties.push(null);
  return state.parties;
}
export function saveParty(state, i) {
  savedParties(state)[i] = { name: put(TIDY.saveSlot, { n: i + 1 }), ids: [...state.party], loadout: [...state.loadout] };
}
// 呼び出す。いまは無い仲間・道具は外す。返すもの: 'ok' | 'drop'（外したものがある）| 'none'（仲間が1体も残らない・保存が無い）
export function loadParty(state, i) {
  const p = savedParties(state)[i];
  if (!p) return 'none';
  const ids = [...new Set(p.ids || [])].filter((id) => state.idk[id] && IDK_BY_ID[id]).slice(0, CONFIG.partyMax);
  if (!ids.length) return 'none';
  const loadout = [...new Set(p.loadout || [])].filter((it) => ITEM_BY_ID[it] && (state.items[it] || 0) > 0).slice(0, CONFIG.loadoutMax);
  state.party = ids;
  state.loadout = loadout;
  return ids.length < (p.ids || []).length || loadout.length < (p.loadout || []).length ? 'drop' : 'ok';
}
