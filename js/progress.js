// 進み具合（章）、噂の生成、調査・戦闘の結果をセーブデータに反映する処理。
import { CONFIG } from '../data/config.js';
import { TRIALS, TIMED_RUMORS } from '../data/trials.js';
import { CHAPTERS, STAGES } from '../data/stages.js';
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { HUMAN_BY_ID } from '../data/enemies.js';
import { EVIDENCE, ITEM_BY_ID } from '../data/items.js';
import { BUILDINGS, BUILDING_BY_ID } from '../data/buildings.js';
import { NEXT, fill } from '../data/text.js';
import { IDK_HINTS, LOSE_HINTS, RECOMMEND } from '../data/hints.js';
import { SHINY } from '../data/shiny.js';
import { worksAt } from './city.js';
import { dailyOpen } from './daily.js';
import { requestList, requestState } from './requests.js';
import { addEvidence, addItem, bump, clock, formCheck, mark, rumorTimeOk, timeOfDay, trialStars, zukanEntry } from './state.js';
import { TRIAL_PAR } from '../data/trialPar.js';
import { levelCost } from '../data/config.js';
import { nearestTitle } from './titles.js';

function weightedPick(entries, rng) {
  let r = rng() * entries.reduce((s, e) => s + e.weight, 0);
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return entries[entries.length - 1];
}

// ---- 侵攻の進み具合 ----
function chapterCleared(state, n) {
  return STAGES.filter((s) => s.chapter === n).every((s) => state.invasion.cleared[s.id]);
}
// いまの章（1〜5）。全部落としても5のまま。
export function currentChapter(state) {
  for (const ch of CHAPTERS) if (!chapterCleared(state, ch.n)) return ch.n;
  return CHAPTERS.length;
}
// 深夜の侵攻をすべて落としたか（丑三つの侵攻が開く）
export function nightCleared(state) {
  return allCleared(state) && STAGES.every((s) => state.invasion.night[s.id]);
}
export function allCleared(state) {
  return CHAPTERS.every((ch) => chapterCleared(state, ch.n));
}
// そのステージに挑めるか（章が開いていて、前のステージを落としている）
export function stageOpen(state, stage, night = false) {
  if (night === 'ushi') return nightCleared(state);
  if (night) return allCleared(state);
  if (stage.chapter > currentChapter(state)) return false;
  return stage.index === 1 || !!state.invasion.cleared[`${stage.chapter}-${stage.index - 1}`];
}
// 次に攻めるステージ（全部落としていれば null）
function nextStage(state) {
  return STAGES.find((s) => !state.invasion.cleared[s.id]) || null;
}

// ---- 噂 ----
// 噂の出る時期。全部落としたあとは「6」（第5章クリア後に出る噂）
const rumorChapterNow = (state) => (allCleared(state) ? CHAPTERS.length + 1 : currentChapter(state));
// 噂に出てくるIDK（いまの章までに解放されたもの。最初の2体は1章を越えると出る）
// 追加仕様08（P3-1）: 40体が一度に出てこないよう、少しずつ解放する。
//   ・噂に出るのは「もう仲間にしたIDK」と「解放ずみのIDK」だけ（state.revealed）。
//   ・まだ仲間にしていない解放ずみのIDKは、同時に RUMOR_OPEN 体まで。1体仲間にすると、次の1体が解放される。
//   ・1つの章のあいだに新しく解放されるのは、多くて RUMOR_PER_CHAPTER 体まで（第5章をすべて落としたあとは、残りが順に出る）。
//   ・解放の順番は、噂の出る章（rumorChapter）→ data/idk.js の並び。
export const RUMOR_OPEN = 3;
export const RUMOR_PER_CHAPTER = 6;
function chapterPool(state) {
  const ch = rumorChapterNow(state);
  return IDKS.filter((y) => (y.rumorChapter >= 1 && y.rumorChapter <= ch) || (y.rumorChapter === 0 && ch >= 2));
}
// 解放の順番（報告・手帳用）
export const RUMOR_ORDER = [...IDKS].filter((y) => y.rumorChapter >= 1).sort((a, b) => a.rumorChapter - b.rumorChapter).map((y) => y.id);
export function revealRumors(state) {
  // 以前のセーブ: 会ったことのあるIDKは、解放ずみ
  if (!state.revealed) state.revealed = IDKS.filter((y) => state.idk[y.id] || state.zukan[y.id]?.seen).map((y) => y.id);
  state.revealedIn ||= {};
  const ch = rumorChapterNow(state);
  const cap = ch > CHAPTERS.length ? 99 : RUMOR_PER_CHAPTER;
  const rest = chapterPool(state).filter((y) => y.rumorChapter >= 1 && !state.idk[y.id] && !state.revealed.includes(y.id)).sort((a, b) => a.rumorChapter - b.rumorChapter);
  const open = () => state.revealed.filter((id) => !state.idk[id]).length;
  while (rest.length && open() < RUMOR_OPEN && (state.revealedIn[ch] || 0) < cap) {
    state.revealed.push(rest.shift().id);
    state.revealedIn[ch] = (state.revealedIn[ch] || 0) + 1;
  }
}
export function rumorPool(state) {
  revealRumors(state);
  return chapterPool(state).filter((y) => state.idk[y.id] || state.revealed.includes(y.id)).map((y) => y.id);
}
// おすすめ（P3-1）: いまの編成に足りない役割、進んでいる章、まだ仲間にしていないIDKから1体えらび、理由を1行で返す { id, reason }。無ければ null
export function recommendRumor(state) {
  const pool = rumorPool(state).filter((id) => !state.idk[id]);
  if (!pool.length) return null;
  const roles = { wall: 0, fast: 0, power: 0, ranged: 0 };
  for (const id of state.party) roles[IDK_BY_ID[id].role]++;
  const lack = ['wall', 'ranged', 'power', 'fast'].find((r) => !roles[r] && pool.some((id) => IDK_BY_ID[id].role === r));
  const pick = lack ? pool.find((id) => IDK_BY_ID[id].role === lack) : pool[0];
  const y = IDK_BY_ID[pick];
  return { id: pick, reason: lack ? fill(RECOMMEND.lack[lack], { name: y.name }) : fill(RECOMMEND.next, { name: y.name, hint: IDK_HINTS[pick] || '' }) };
}
// まだ仲間になっていない、いちばん早く出会えるIDK（この噂は必ず信憑度最高で1件出る）
function rumorTarget(state) {
  const rec = recommendRumor(state); // おすすめ（足りない役割を先に）。無ければ、いちばん早く出会えるIDK
  if (rec && IDK_BY_ID[rec.id].rumorChapter >= 1) return rec.id;
  return [...rumorPool(state)].sort((a, b) => IDK_BY_ID[a].rumorChapter - IDK_BY_ID[b].rumorChapter).find((id) => !state.idk[id] && IDK_BY_ID[id].rumorChapter >= 1) || null;
}
// 絞り込み（うわさの掲示板）: その条件に合うIDKのうわさが出やすくなる。null=なし / 役割の名前 / 'new'=まだ仲間にしていない / 'evolve'=存在進化に必要
export function rumorFilterOk(state, id, f) {
  if (!f) return true;
  const y = IDK_BY_ID[id];
  const o = state.idk[id];
  if (f === 'new') return !o;
  if (f === 'evolve') return evolveLeft(state, id) > 0;
  return y.role === f;
}
// 存在進化まで、あと何体か（進化ずみ・特別ステージで進化するIDK・まだ仲間でないときは 0）
export function evolveLeft(state, id) {
  const y = IDK_BY_ID[id];
  const o = state.idk[id];
  if (!o || o.form >= 4 || !y.forms[3] || y.forms[3].evolveBy) return 0;
  return Math.max(0, CONFIG.growth.form4Need - ((o.count || 1) - 1));
}

function makeRumor(state, idkId, cred, rng, timed = null) {
  const trial = TRIALS[idkId];
  let truth = 'real';
  if (rng() > CONFIG.rumor.realChance[cred]) truth = rng() < CONFIG.rumor.ambushChance ? 'ambush' : 'nothing';
  return {
    idkId, cred, truth,
    shiny: truth === 'real' && rng() < SHINY.chance, // 色違い（見た目だけ。先に決めておき、遭遇の演出をそれに合わせる）
    danger: trial.danger,
    orbs: Math.round(trial.reward.orbs * CONFIG.rumor.rewardMul[cred] * (timed ? timed.rewardMul : 1)),
    text: timed ? timed.text : trial.rumor,
    time: timed ? timed.time : null,
    chapter: rumorChapterNow(state),
  };
}

// うわさの掲示板を作り直す
export function refreshRumors(state, rng = Math.random) {
  const tod = timeOfDay();
  const list = [];
  const used = new Set();
  const target = rumorTarget(state);
  if (target) {
    list.push(makeRumor(state, target, 3, rng));
    used.add(target);
  }
  // 住民が呼ぶ噂は出やすい
  const boost = {};
  for (const c of state.town.cells) {
    for (const r of c.residents) for (const id of IDK_BY_ID[r.id].attracts) boost[id] = (boost[id] || 0) + CONFIG.rumor.residentWeight;
  }
  const pool = rumorPool(state);
  const cands = [];
  const fmul = (id) => (state.rumorFilter && rumorFilterOk(state, id, state.rumorFilter) ? 8 : 1); // 絞り込みに合ううわさは、出やすい
  for (const id of pool) cands.push({ idkId: id, timed: null, weight: (2 + (boost[id] || 0) + (state.idk[id] ? 0 : 2)) * fmul(id) });
  for (const t of TIMED_RUMORS) {
    if (pool.includes(t.idkId) && rumorTimeOk(t.time, tod)) cands.push({ idkId: t.idkId, timed: t, weight: 3 + (boost[t.idkId] || 0) });
  }
  const credEntries = Object.entries(CONFIG.rumor.credWeights).map(([c, weight]) => ({ cred: Number(c), weight }));
  const open = (type) => state.town.cells.some((c) => c.type === type && c.worker); // 施設が営業しているか
  const max = open('post') ? 4 : 3; // 郵便局があると、うわさが4件に増える
  while (list.length < max) {
    const rest = cands.filter((c) => !used.has(c.idkId));
    if (!rest.length) break;
    const pick = weightedPick(rest, rng);
    used.add(pick.idkId);
    list.push(makeRumor(state, pick.idkId, weightedPick(credEntries, rng).cred, rng, pick.timed));
  }
  // 駅があると、遠い土地のうわさが1件まじる（報酬が多い）
  if (open('station') && list.length > 1) {
    const r = list[list.length - 1];
    r.far = true;
    r.orbs = Math.round(r.orbs * 1.5);
    r.text = `【遠方】${r.text}`;
  }
  state.rumors = list;
  state.rumorsNew = true;
}
// 掲示板を開いたとき、噂が無い・時間帯が合わない・章が進んだ、なら作り直す
export function ensureRumors(state) {
  const ch = rumorChapterNow(state);
  if (!state.rumors || !state.rumors.length || state.rumors.some((r) => !rumorTimeOk(r.time) || r.chapter !== ch)) refreshRumors(state);
}

// 証拠を1つ抽選する（尾ひれは重みが0なので出ない。尾ひれは腕試しの完全勝利と章ボス撃破でだけ出る）
export function rollEvidence(rng = Math.random) {
  const w = CONFIG.investigate.evidenceWeights;
  const entries = EVIDENCE.map((e) => ({ id: e.id, weight: w[e.id] }));
  return weightedPick(entries, rng).id;
}

// ---- 結果の反映 ----
function common(state, battle) {
  for (const [itemId, n] of Object.entries(battle.itemsUsed)) addItem(state, itemId, -n);
  for (const [id, n] of Object.entries(battle.killed)) if (HUMAN_BY_ID[id]) state.humans[id] = (state.humans[id] || 0) + n;
  // 出会った人間は図鑑に載る
  for (const u of battle.units) if (u.human && state.humans[u.defId] == null) state.humans[u.defId] = 0;
}

// 負けたときの、理由の手がかり（1行）。戦闘の記録から、いちばん当てはまるものを1つえらぶ（文は data/hints.js の LOSE_HINTS）
export function loseHint(battle) {
  if (battle.result !== 'lose' || battle.retreated) return null;
  const roles = new Set(battle.party.map((p) => p.role));
  if (!roles.has('wall')) return LOSE_HINTS.noWall;
  if (battle.lantern != null && battle.lanternLit === 0 && battle.lantern < 8 && battle.time > 40) return LOSE_HINTS.noLantern;
  if (battle.energy >= battle.energyCap * 0.6) return LOSE_HINTS.energyLeft;
  if (battle.fullTime != null && battle.fullTime > battle.time * 0.3) return LOSE_HINTS.full;
  if (!roles.has('ranged')) return LOSE_HINTS.noRanged;
  return LOSE_HINTS.weak;
}
// 腕試しの結果
export function applyTrialResult(state, battle, rumor) {
  const id = battle.bossId;
  const z = zukanEntry(state, id);
  const win = battle.result === 'win';
  z.seen = true;
  mark(state, 'trial');
  const daily = !!rumor.daily; // 今日のうわさ: 負けたときの手間賃は出ない（何度でも挑めるため）。勝つと証拠が必ず1つ出る
  let orbs = battle.retreated ? 0 : Math.round(rumor.orbs * (win ? 1 : daily ? 0 : CONFIG.rewards.loseRatio));
  let joined = false;
  let gotShiny = false;
  let duplicate = false;
  let evidence = null;
  const starsBefore = trialStars(state, id);
  const bestBefore = z.best ?? null;
  if (win) {
    z.wins++;
    if (battle.befriend) {
      joined = true;
      if (!daily) z.best = Math.min(z.best ?? Infinity, Math.round(battle.time * 10) / 10); // いちばん速かった時間（星3つの記録。今日のうわさは相手の強さがちがうので数えない）
      z.befriended++;
      if (state.idk[id]) {
        state.idk[id].count++;
        duplicate = true;
      } else state.idk[id] = { count: 1, level: 1, form: 1 };
      // 色違いは、色違いのまま仲間になる。はじめての色違いなら、本人をその姿にする（育成の画面で、いつでも切り替えられる）
      if (rumor.shiny) {
        const o = state.idk[id];
        o.shiny = (o.shiny || 0) + 1;
        if (o.shiny === 1) o.shinyOn = true;
        z.shiny = true;
        gotShiny = true;
      }
      orbs = Math.round(orbs * CONFIG.rewards.befriendBonus);
    }
    if (Math.random() < CONFIG.rewards.trialEvidenceChance) evidence = rollEvidence();
    // 尾ひれは、ルール3つを守って勝ったときに低い確率で出る
    if (battle.befriend && Math.random() < CONFIG.rewards.tailTrial) evidence = 'tail';
    if (daily) {
      evidence ||= rollEvidence();
      if (state.daily) state.daily.done = true;
      bump(state, 'dailyWins');
    }
  }
  // ルールを3つとも守って勝った回数の続き（途中でやめた戦闘は数えない）
  if (!battle.retreated) {
    state.stats.clean = win && battle.befriend ? (state.stats.clean || 0) + 1 : 0;
    state.stats.bestClean = Math.max(state.stats.bestClean || 0, state.stats.clean);
  }
  state.orbs += orbs;
  if (evidence) addEvidence(state, evidence, 1);
  if (battle.photoTaken) addEvidence(state, 'photo', 1);
  common(state, battle);
  if (!daily) refreshRumors(state);
  return {
    kind: 'trial', daily, win, bossId: id, orbs, joined, duplicate, evidence, shiny: !!rumor.shiny, gotShiny,
    photo: battle.photoTaken,
    stars: trialStars(state, id), starsBefore, par: TRIAL_PAR[id], best: z.best ?? null, newBest: !daily && joined && (bestBefore == null || z.best < bestBefore),
    rules: battle.rules.map((r, i) => ({ kind: r.kind, text: r.text, status: r.status, known: z.rules[i] })),
    time: battle.time, hint: loseHint(battle),
  };
}

// 侵攻（と待ち伏せ）の結果
export function applyInvasionResult(state, battle, stage) {
  const win = battle.result === 'win';
  const book = stage.special ? (state.invasion.special ||= {}) : stage.ushi ? (state.invasion.ushi ||= {}) : stage.night ? state.invasion.night : state.invasion.cleared;
  const key = stage.baseId || stage.id;
  const first = win && !stage.ambush && !book[key];
  const wasAll = allCleared(state);
  const sizeBefore = Object.keys(state.invasion.cleared).length;
  let orbs = stage.reward.orbs * (stage.ushi ? CONFIG.rewards.ushiMul : stage.night ? CONFIG.rewards.nightMul : 1);
  orbs = battle.retreated ? 0 : Math.round(win ? orbs * (first ? CONFIG.rewards.firstClearMul : 1) : orbs * CONFIG.rewards.loseRatio);
  let evidence = null;
  if (win) {
    if (!stage.ambush) book[key] = true;
    if (Math.random() < stage.evidenceChance) evidence = rollEvidence();
    // 尾ひれは、章のボスを倒したときに低い確率で出る
    if (stage.boss && Math.random() < CONFIG.rewards.tailBoss) evidence = 'tail';
  }
  state.orbs += orbs;
  if (evidence) addEvidence(state, evidence, 1);
  common(state, battle);
  const chapterDone = first && !stage.night && !stage.special && stage.boss ? stage.chapter : 0; // 特別ステージは、章のクリアに数えない
  if (chapterDone) refreshRumors(state);
  return {
    kind: 'invasion', win, stageId: stage.id, stageName: stage.name, orbs, first, evidence, night: !!stage.night, ushi: !!stage.ushi, ambush: !!stage.ambush,
    landGrew: Object.keys(state.invasion.cleared).length > sizeBefore,
    chapterDone,
    ending: !wasAll && allCleared(state),
    time: battle.time, hint: loseHint(battle),
    // 「つぎのステージ」: 昼の侵攻で勝ったとき、次のステージが開いていれば、その id
    nextStage: win && !stage.night && !stage.special && !stage.ambush ? (STAGES.find((s) => s.chapter === stage.chapter && s.index === stage.index + 1) || {}).id || null : null,
  };
}

// ガセ（何も出ない）だったとき
export function applyNothingResult(state, rumor) {
  state.orbs += CONFIG.rumor.nothingOrbs;
  refreshRumors(state);
  return { kind: 'nothing', orbs: CONFIG.rumor.nothingOrbs, rumor };
}

// 「つぎにやること」: いまの進み具合から、次の一手を1つだけ返す { text, scene, args }（文は data/text.js の NEXT）
export function nextStep(state) {
  const name = (id) => IDK_BY_ID[id].name;
  const go = (text, scene, args) => ({ text, scene, args });
  const cells = state.town.cells;
  const owned = Object.keys(state.idk);
  if (!state.invasion.cleared['1-1']) return go(NEXT.first, 'map');
  const homeless = owned.find((id) => !cells.some((c) => c.residents.some((r) => r.id === id)));
  if (homeless) return go(fill(NEXT.home, { name: name(homeless) }), 'town');
  const target = rumorTarget(state);
  if (target && !state.zukan[target]?.seen) return go(NEXT.rumorNew, 'rumor');
  const formable = owned.find((id) => formCheck(state, id).ok);
  if (formable) return go(fill(NEXT.form, { name: name(formable) }), 'training');
  const closed = cells.find((c) => BUILDING_BY_ID[c.type]?.kind === 'shop' && !c.worker);
  const jobless = owned.find((id) => !cells.some((c) => worksAt(c, id)));
  if (closed && jobless) return go(fill(NEXT.work, { shop: BUILDING_BY_ID[closed.type].name, name: name(jobless) }), 'town');
  if (cells.reduce((n, c) => n + (c.stock || 0), 0) >= 6) return go(NEXT.stock, 'town');
  const rq = requestList(state).find((r) => r.kind !== 'furniture' && requestState(state, r).ok); // すぐかなえられるおねがい
  if (rq) return go(fill(NEXT.request, { name: name(rq.id) }), 'town');
  if (target) {
    // 弱点の道具がわかっているのに、持っていない・積んでいない
    const weak = TRIALS[target].rules[0];
    if (state.zukan[target]?.rules[0] && weak.type === 'useItem') {
      const item = ITEM_BY_ID[weak.item].name;
      const shop = BUILDINGS.find((b) => b.products && b.products.includes(weak.item));
      if (!(state.items[weak.item] > 0)) return go(fill(NEXT.needItem, { shop: shop.name, item, name: name(target) }), 'town');
      if (!state.loadout.includes(weak.item)) return go(fill(NEXT.loadItem, { item, name: name(target) }), 'formation');
    }
  }
  const stage = nextStage(state);
  if (stage) {
    const avg = state.party.reduce((s, id) => s + state.idk[id].level, 0) / state.party.length;
    if (avg < stage.level - 2) return go(fill(NEXT.level, { stage: stage.name, level: stage.level }), 'training');
    return go(stage.boss ? fill(NEXT.boss, { n: stage.chapter }) : fill(NEXT.stage, { stage: stage.name }), 'map', { chapter: stage.chapter });
  }
  if (target) return go(fill(NEXT.befriend, { name: name(target) }), 'rumor');
  if (dailyOpen(state)) return go(NEXT.daily, 'rumor');
  if (!STAGES.every((s) => state.invasion.night[s.id])) return go(NEXT.night, 'map', { night: true });
  if (!STAGES.every((s) => (state.invasion.ushi || {})[s.id])) return go(NEXT.ushi, 'map', { ushi: true });
  return go(NEXT.rest, 'town');
}

// 結果画面の「もうすこし」: いちばん近い目標を1つだけ返す { text, button, scene, args } / 無ければ null。
// すぐできること（進化・レベル上げ）を先に、次に「あと少しで届くもの」を近い順に出す。罰や取り逃しは入れない
export function nearGoal(state, s = {}) {
  const name = (id) => IDK_BY_ID[id].name;
  const list = []; // { near: 0〜1（1がいちばん近い）, text, button, scene, args }
  const g = CONFIG.growth;
  const ids = [...new Set([...state.party, ...Object.keys(state.idk)])].filter((id) => state.idk[id]);
  // 腕試しの直後: その相手の星
  if (s.kind === 'trial' && !s.daily && s.win && s.stars < 3) {
    if (!s.joined) {
      const left = s.rules.filter((r) => r.status !== 'ok').length;
      list.push({ near: 0.99, text: `${name(s.bossId)}: あとルール${left}つ守れば、仲間になる（★2）` });
    } else if (s.par) list.push({ near: s.time <= s.par * 1.5 ? 0.93 : 0.6, text: `${name(s.bossId)}の★3まで あと${Math.ceil(s.time - s.par)}秒（${clock(s.par)} のうちに勝つ）` });
  }
  for (const id of ids) {
    const o = state.idk[id];
    const inParty = state.party.includes(id);
    const fc = formCheck(state, id);
    if (fc.ok) { list.push({ near: inParty ? 1 : 0.98, text: `${name(id)}が、${fc.next === 4 ? '存在進化' : fc.next === 3 ? '真の姿' : '第2形態'}になれる！`, button: '育成へ', scene: 'training', args: { focus: id } }); continue; }
    if (!inParty || o.level >= g.maxLevel) continue;
    const cost = levelCost(o.level);
    const formLv = o.form === 1 ? g.form2Level : o.form === 2 ? g.form3Level : o.form === 3 && IDK_BY_ID[id].forms[3] ? g.form4Level : 0;
    const toForm = formLv > o.level ? formLv - o.level : 0;
    const tail = toForm ? `（${formLv === g.form2Level ? '第2形態' : formLv === g.form3Level ? '真の姿' : '存在進化'}のレベルまで あと${toForm}）` : '';
    if (state.orbs >= cost) list.push({ near: 0.9 + (toForm ? 0.05 / toForm : 0), text: `${name(id)}を Lv${o.level + 1} に上げられる${tail}`, button: '育成へ', scene: 'training', args: { focus: id } });
    else list.push({ near: 0.85 * (state.orbs / cost), text: `${name(id)}の Lv${o.level + 1} まで あと霊玉${cost - state.orbs}${tail}` });
  }
  const t = nearestTitle(state);
  if (t && t.goal > 0 && t.cur < t.goal) list.push({ near: 0.8 * (t.cur / t.goal), text: `称号まで あと${t.goal - t.cur}: ${t.cond}（${t.cur} / ${t.goal}）`, button: '称号を見る', scene: 'zukan', args: { tab: 'title' } });
  if (!list.length) return null;
  return list.reduce((a, b) => (b.near > a.near ? b : a));
}
