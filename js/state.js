// セーブデータと、そこから読み取る値（レベル込みの能力、時間帯など）。
import { CONFIG } from '../data/config.js';
import { YOKAI, YOKAI_BY_ID, STARTERS } from '../data/yokai.js';
import { INITIAL_TOWN } from '../data/buildings.js';

const SAVE_KEY = 'mikakunin-daitoshi-save-v1';

export function newState() {
  const state = {
    version: 1,
    orbs: 150, // 霊玉
    rankExp: 0,
    yokai: {}, // 仲間 id → { count, level, form }
    party: [...STARTERS],
    loadout: ['candy'],
    items: { candy: 3, cucumber: 2, bone_meat: 2 },
    evidence: {},
    zukan: {}, // 図鑑 id → { seen, rules:[弱点,禁じ手,作法], wins, befriended }
    progress: 0, // 物語の進み具合（STORY_ORDER の何番目まで勝ったか）
    rumors: null,
    rumorsNew: true,
    town: { sizeIndex: 0, nextUid: 1, cells: [] },
    settings: { volume: 0.5 },
    tutorial: 0,
  };
  for (const id of STARTERS) {
    state.yokai[id] = { count: 1, level: 1, form: 1 };
    const z = zukanEntry(state, id);
    z.seen = true;
    z.befriended = 1;
  }
  const now = Date.now();
  for (const c of INITIAL_TOWN) {
    state.town.cells.push({ uid: state.town.nextUid++, type: c.type, x: c.x, y: c.y, owner: c.owner || null, product: c.product || null, stock: 0, progress: 0, last: now });
  }
  return state;
}

export function zukanEntry(state, id) {
  if (!state.zukan[id]) state.zukan[id] = { seen: false, rules: [false, false, false], wins: 0, befriended: 0 };
  return state.zukan[id];
}

// ---- 保存 ----
function storage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}
export function hasSave() {
  const s = storage();
  return !!(s && s.getItem(SAVE_KEY));
}
export function saveState(state) {
  const s = storage();
  if (!s || !state) return;
  try { s.setItem(SAVE_KEY, JSON.stringify(state)); } catch { /* 容量不足などは無視 */ }
}
export function loadState() {
  const s = storage();
  if (!s) return null;
  try { return normalize(JSON.parse(s.getItem(SAVE_KEY))); } catch { return null; }
}
export function deleteSave() {
  const s = storage();
  if (s) s.removeItem(SAVE_KEY);
}
// 古いセーブや引き継ぎコードに足りない項目を補う
function normalize(data) {
  if (!data || typeof data !== 'object' || !data.yokai || !data.town) return null;
  const base = newState();
  const state = { ...base, ...data };
  state.settings = { ...base.settings, ...(data.settings || {}) };
  state.party = (state.party || []).filter((id) => state.yokai[id] && YOKAI_BY_ID[id]);
  if (!state.party.length) state.party = Object.keys(state.yokai).slice(0, 1);
  return state;
}

// 引き継ぎコード（セーブデータを文字列にしたもの）
export function exportCode(state) {
  const json = JSON.stringify(state);
  return 'MD1.' + btoa(unescape(encodeURIComponent(json)));
}
export function importCode(code) {
  try {
    const body = code.trim().replace(/^MD1\./, '').replace(/\s+/g, '');
    return normalize(JSON.parse(decodeURIComponent(escape(atob(body)))));
  } catch { return null; }
}

// ---- 調査員ランク ----
export function rankOf(state) {
  return 1 + Math.floor(state.rankExp / CONFIG.rank.expPerRank);
}
export function carHp(state) {
  return CONFIG.car.baseHp + CONFIG.rank.carHpPerRank * (rankOf(state) - 1);
}

// ---- 怪異 ----
export function formDef(def, form) {
  return def.forms[Math.min(form, def.forms.length) - 1];
}
// 図鑑や一覧で使う表示名
export function yokaiName(state, id) {
  const o = state.yokai[id];
  return o ? formDef(YOKAI_BY_ID[id], o.form).name : YOKAI_BY_ID[id].name;
}
// レベル・形態・重なりを反映した、戦闘で使う能力
export function unitDef(state, id) {
  const def = YOKAI_BY_ID[id];
  const o = state.yokai[id] || { count: 1, level: 1, form: 1 };
  const g = CONFIG.growth;
  let mul = 1 + g.perLevel * (o.level - 1);
  if (o.form >= 2) mul *= g.form2Mul;
  if (o.form >= 3) mul *= g.form3Mul;
  mul *= 1 + g.dupBonus * Math.min(g.dupMax, o.count - 1);
  const f = formDef(def, o.form);
  return {
    ...def,
    name: f.name,
    form: o.form,
    level: o.level,
    hp: Math.round(def.hp * mul),
    atk: Math.round(def.atk * mul),
    ability: { ...def.ability, ...(o.form >= 3 && f.ability ? f.ability : {}) },
    abilityText: (o.form >= 3 && f.abilityText) || def.abilityText,
  };
}
export function ownedIds(state) {
  return YOKAI.map((y) => y.id).filter((id) => state.yokai[id]);
}
// 形態変化できるか。できないときは理由を返す。
export function formCheck(state, id) {
  const def = YOKAI_BY_ID[id];
  const o = state.yokai[id];
  const g = CONFIG.growth;
  if (!o) return { ok: false, reason: '' };
  if (o.form === 1) {
    if (o.level >= g.form2Level) return { ok: true, next: 2 };
    return { ok: false, next: 2, reason: `レベル${g.form2Level}で第2形態になれる` };
  }
  if (o.form === 2) {
    const f3 = def.forms[2];
    if (!f3) return { ok: false, reason: '真の姿は、まだ見つかっていない' };
    const lacks = [];
    if (o.level < g.form3Level) lacks.push(`レベル${g.form3Level}`);
    for (const [ev, n] of Object.entries(f3.require.evidence)) {
      if ((state.evidence[ev] || 0) < n) lacks.push('証拠');
    }
    if ((state.items[def.food] || 0) < f3.require.food) lacks.push('好物');
    if (!lacks.length) return { ok: true, next: 3 };
    return { ok: false, next: 3, reason: `足りないもの: ${[...new Set(lacks)].join('・')}` };
  }
  return { ok: false, reason: 'これが真の姿' };
}

// ---- 持ち物 ----
export function addItem(state, id, n = 1) {
  state.items[id] = Math.max(0, (state.items[id] || 0) + n);
}
export function addEvidence(state, id, n = 1) {
  state.evidence[id] = Math.max(0, (state.evidence[id] || 0) + n);
}

// ---- 時間帯（端末の時刻） ----
export function timeOfDay(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  const t = CONFIG.time;
  if (h >= t.night || h < t.morning) return 'night';
  if (h >= t.evening) return 'evening';
  if (h >= t.day) return 'day';
  return 'morning';
}
export const TIME_NAMES = { morning: '朝', day: '昼', evening: '夕方', night: '夜' };
const AWAKE = {
  day: ['morning', 'day', 'evening'],
  night: ['night'],
  evening_night: ['evening', 'night'],
  dawn_dusk: ['morning', 'evening'],
};
export const ACTIVE_NAMES = { day: '昼', night: '夜', evening_night: '夕方〜夜', dawn_dusk: '夜明けと夕方' };
export function isAwake(def, tod = timeOfDay()) {
  return AWAKE[def.active].includes(tod);
}
// 時間限定の噂が今の時間帯に合うか
export function rumorTimeOk(time, tod = timeOfDay()) {
  if (!time) return true;
  if (time === 'night') return tod === 'night';
  return tod === 'morning' || tod === 'day';
}

// ---- 図鑑の解明度 ----
// 項目: 遭遇、ルール3つ、仲間にした、第2形態、（あれば）真の姿
export function zukanItems(state, id) {
  const def = YOKAI_BY_ID[id];
  const z = zukanEntry(state, id);
  const o = state.yokai[id];
  const items = [
    { label: '遭遇した', done: z.seen },
    { label: '弱点がわかった', done: z.rules[0] },
    { label: '禁じ手がわかった', done: z.rules[1] },
    { label: '作法がわかった', done: z.rules[2] },
    { label: '仲間にした', done: !!o },
    { label: '第2形態を見た', done: !!o && o.form >= 2 },
  ];
  if (def.forms[2]) items.push({ label: '真の姿を見た', done: !!o && o.form >= 3 });
  return items;
}
export function zukanPercent(state, id) {
  const items = zukanItems(state, id);
  return Math.round((items.filter((i) => i.done).length / items.length) * 100);
}
