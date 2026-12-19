// 噂の生成と、調査・戦闘の結果をセーブデータに反映する処理。
import { CONFIG } from '../data/config.js';
import { BOSSES, TIMED_RUMORS } from '../data/bosses.js';
import { YOKAI_BY_ID, STORY_ORDER, STARTERS } from '../data/yokai.js';
import { EVIDENCE, ITEM_BY_ID } from '../data/items.js';
import { BUILDINGS } from '../data/buildings.js';
import { addEvidence, addItem, rankOf, rumorTimeOk, timeOfDay, zukanEntry } from './state.js';

function weightedPick(entries, rng) {
  let r = rng() * entries.reduce((s, e) => s + e.weight, 0);
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return entries[entries.length - 1];
}

// いま物語で追っている怪異（全部終わっていれば null）
export function storyTarget(state) {
  return STORY_ORDER[state.progress] || null;
}
// 噂に出てくる可能性がある怪異（一度勝った相手と、物語が進んだあとの最初の2体）
export function rumorPool(state) {
  const pool = Object.keys(BOSSES).filter((id) => (state.zukan[id]?.wins || 0) > 0);
  if (state.progress >= 1) for (const id of STARTERS) if (!pool.includes(id)) pool.push(id);
  return pool;
}

function makeRumor(state, yokaiId, cred, rng, timed = null) {
  const boss = BOSSES[yokaiId];
  const pool = rumorPool(state).filter((id) => id !== yokaiId);
  let truth = 'real';
  let actualId = yokaiId;
  if (rng() > CONFIG.rumor.realChance[cred]) {
    if (pool.length && rng() < 0.5) {
      truth = 'other';
      actualId = pool[Math.floor(rng() * pool.length)];
    } else truth = 'nothing';
  }
  return {
    yokaiId, cred, truth, actualId,
    danger: boss.danger,
    orbs: Math.round(boss.reward.orbs * CONFIG.rumor.rewardMul[cred] * (timed ? timed.rewardMul : 1)),
    text: timed ? timed.text : boss.rumor,
    time: timed ? timed.time : null,
  };
}

// 噂掲示板を作り直す。物語で追っている怪異の噂は、必ず信憑度最高で1件入る。
export function refreshRumors(state, rng = Math.random) {
  const tod = timeOfDay();
  const list = [];
  const used = new Set();
  const story = storyTarget(state);
  if (story) {
    list.push(makeRumor(state, story, 3, rng));
    used.add(story);
  }
  // 住民が呼ぶ噂は出やすい
  const boost = {};
  for (const c of state.town.cells) {
    if (!c.owner) continue;
    for (const id of YOKAI_BY_ID[c.owner].attracts) boost[id] = (boost[id] || 0) + CONFIG.rumor.residentWeight;
  }
  const pool = rumorPool(state);
  const cands = [];
  for (const id of pool) cands.push({ yokaiId: id, timed: null, weight: 2 + (boost[id] || 0) });
  for (const t of TIMED_RUMORS) {
    if (pool.includes(t.yokaiId) && rumorTimeOk(t.time, tod)) cands.push({ yokaiId: t.yokaiId, timed: t, weight: 3 + (boost[t.yokaiId] || 0) });
  }
  const credEntries = Object.entries(CONFIG.rumor.credWeights).map(([c, weight]) => ({ cred: Number(c), weight }));
  while (list.length < 3) {
    const rest = cands.filter((c) => !used.has(c.yokaiId));
    if (!rest.length) break;
    const pick = weightedPick(rest, rng);
    used.add(pick.yokaiId);
    list.push(makeRumor(state, pick.yokaiId, weightedPick(credEntries, rng).cred, rng, pick.timed));
  }
  state.rumors = list;
  state.rumorsNew = true;
}
// 掲示板を開いたとき、噂が無い・時間帯が合わなくなった噂があれば作り直す
export function ensureRumors(state) {
  if (!state.rumors || !state.rumors.length || state.rumors.some((r) => !rumorTimeOk(r.time))) refreshRumors(state);
}

// 証拠を1つ抽選する
export function rollEvidence(rng = Math.random, timed = false) {
  const w = CONFIG.investigate.evidenceWeights;
  const entries = EVIDENCE.map((e) => ({ id: e.id, weight: w[e.id] + (timed && e.id === 'tail' ? CONFIG.investigate.timedTailBonus : 0) }));
  return weightedPick(entries, rng).id;
}

// 戦闘の結果を反映し、結果画面に出す内容を返す
export function applyBattleResult(state, battle, rumor) {
  const id = battle.bossId;
  const boss = BOSSES[id];
  const z = zukanEntry(state, id);
  const rankBefore = rankOf(state);
  const win = battle.result === 'win';
  z.seen = true;
  let orbs = Math.round(rumor.orbs * (win ? 1 : CONFIG.rewards.loseRatio));
  let joined = false;
  let duplicate = false;
  if (win) {
    z.wins++;
    if (storyTarget(state) === id) state.progress++;
    if (battle.befriend) {
      joined = true;
      z.befriended++;
      if (state.yokai[id]) {
        state.yokai[id].count++;
        duplicate = true;
      } else state.yokai[id] = { count: 1, level: 1, form: 1 };
      orbs = Math.round(orbs * CONFIG.rewards.befriendBonus);
    }
    state.rankExp += boss.reward.rankExp;
  } else state.rankExp += CONFIG.rewards.loseRankExp;
  state.orbs += orbs;
  for (const [itemId, n] of Object.entries(battle.itemsUsed)) addItem(state, itemId, -n);
  if (battle.photoTaken) addEvidence(state, 'photo', 1);
  refreshRumors(state);
  return {
    kind: 'battle', win, bossId: id, orbs, joined, duplicate,
    photo: battle.photoTaken,
    rules: battle.rules.map((r, i) => ({ kind: r.kind, text: r.text, status: r.status, known: z.rules[i] })),
    rankUp: rankOf(state) > rankBefore ? rankOf(state) : 0,
    time: battle.time,
  };
}

// ガセだったとき
export function applyNothingResult(state, rumor) {
  state.orbs += CONFIG.rumor.nothingOrbs;
  refreshRumors(state);
  return { kind: 'nothing', orbs: CONFIG.rumor.nothingOrbs, rumor };
}

// ホームに出す、次にやることの案内（詰まらないための一言）
function itemHint(state, id, loadoutToo = true) {
  const z = state.zukan[id];
  const weak = BOSSES[id].rules[0];
  if (!z || !z.rules[0] || weak.type !== 'useItem') return null;
  const name = YOKAI_BY_ID[id].name;
  if (!(state.items[weak.item] > 0)) {
    const shop = BUILDINGS.find((b) => b.products && b.products.includes(weak.item));
    return `${name}の弱点を突くには「${ITEM_BY_ID[weak.item].name}」が要る。街の「${shop.name}」で作れる。`;
  }
  if (loadoutToo && !state.loadout.includes(weak.item)) return `${name}の弱点は「${ITEM_BY_ID[weak.item].name}」。編成で車に積んでおこう。`;
  return null;
}
export function nextHint(state) {
  const homeless = Object.keys(state.yokai).filter((id) => !state.town.cells.some((c) => c.owner === id));
  const story = storyTarget(state);
  const z = story ? state.zukan[story] : null;
  // 物語の相手に負けが続いているときは、仲間を増やすことをすすめる
  const missed = Object.keys(BOSSES).filter((id) => !state.yokai[id] && (state.zukan[id]?.wins || 0) > 0);
  if (story) {
    const h = itemHint(state, story);
    if (h) return h;
  }
  if (homeless.length && state.progress >= 1) return `${YOKAI_BY_ID[homeless[0]].name}に、まだ家がない。街で家や店を建てて与えると、ものを作ってくれる。`;
  for (const id of missed) {
    const h = itemHint(state, id, false);
    if (h) return h;
  }
  if (missed.length && (!story || (z && z.seen && z.wins === 0))) {
    return `${YOKAI_BY_ID[missed[0]].name}は、まだ仲間になっていない。うわさを調べてルールを3つ知り、守って勝てば仲間になる。`;
  }
  if (story) {
    if (z && z.seen && z.wins === 0) return `${YOKAI_BY_ID[story].name}にまだ勝てていない。育成で仲間のレベルを上げよう。仲間の数を増やすのも近道。`;
    return `次のうわさ: ${BOSSES[story].site.name}。「調査に出る」から調べに行こう。`;
  }
  if (homeless.length) return `${YOKAI_BY_ID[homeless[0]].name}に、まだ家がない。街で家や店を建てて与えよう。`;
  return 'ひととおりの怪異に出会った。ルールを守って全員を仲間にし、図鑑を100%にしよう。';
}
