// バランス検証機能（仕様書7-4。開発用で、プレイヤーには見せない）。
// 画面を描かずに戦闘を高速で自動実行し、編成の組み合わせを多数つくって各ステージ・各腕試しに挑ませる。
//
// 使い方:
//   node tools/balance.mjs            … 検証して結果を表示（1ステージあたり200戦）
//   node tools/balance.mjs --n=400    … 1ステージあたりの戦闘数を変える
//   node tools/balance.mjs --fit      … 目安に収まるよう、強さの補正を合わせ込んで data/fit.js に書き出す
//   node tools/balance.mjs --out=ファイル … 結果を文章ファイルにも書き出す
//
// 目安: 同じコスト帯のIDK同士で採用時勝率の差が10ポイント以内 / 適正レベルでのステージ勝率が40〜70% / ハメ検出の割合がほぼ0
import fs from 'node:fs';
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG, BUDGET } from '../data/config.js';
import { IDKS, IDK_BY_ID, COST_BANDS } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { STAGES, CHAPTERS, nightStage, NIGHT_LEVEL_ADD } from '../data/stages.js';
import { ENEMY_BY_ID, HUMANS } from '../data/enemies.js';
import { FIT } from '../data/fit.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 200);
const TARGET = 0.55; // 合わせ込みで狙う勝率
const lines = [];
const out = (s = '') => { lines.push(s); console.log(s); };
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);

function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---- 対戦相手の一覧（侵攻25＋腕試し10） ----
const TARGETS = [
  ...STAGES.map((s) => ({ kind: 'invasion', id: s.id, name: `${s.id} ${s.name}`, stage: s, level: s.level, chapter: s.chapter })),
  ...Object.entries(TRIALS).map(([id, t]) => ({ kind: 'trial', id, name: `腕試し ${IDK_BY_ID[id].name}`, stage: t, level: t.level, chapter: Math.max(1, IDK_BY_ID[id].rumorChapter || 2) })),
];
// その章までに仲間にできるIDK
const poolAt = (chapter, exclude) => IDKS.filter((y) => y.rumorChapter <= chapter && y.id !== exclude).map((y) => y.id);
const formAt = (level) => (level >= CONFIG.growth.form3Level + 4 ? 3 : level >= CONFIG.growth.form2Level ? 2 : 1);
const carAt = (level) => CONFIG.car.levels[Math.min(CONFIG.car.levels.length - 1, Math.floor(level / 8))];
function unitsOf(ids, level) {
  return ids.map((id) => buildUnit(id, { count: 1, level: Math.min(CONFIG.growth.maxLevel, level), form: formAt(level) }));
}
function randomParty(rng, pool) {
  const max = Math.min(CONFIG.partyMax, pool.length);
  const min = Math.min(3, max);
  const k = min + Math.floor(rng() * (max - min + 1));
  return [...pool].sort(() => rng() - 0.5).slice(0, k).sort();
}

// ---- 自動で遊ぶ（ふつうの遊び方。ルールは気にしない） ----
function autoPlay(b, rng) {
  if (b.choice) b.answerChoice(Math.floor(rng() * b.choice.options.length));
  if (b.canKnock()) b.call();
  const ids = b.party.map((p) => p.id);
  const wall = ids.filter((id) => b.partyById[id].role === 'wall').sort((a, c) => b.partyById[a].cost - b.partyById[c].cost)[0];
  if (wall && b.allyCount(wall) < 2) b.deploy(wall);
  const danger = b.units.some((u) => u.side === 'enemy' && u.x < 480);
  if (danger || b.energy >= b.energyCap * 0.5) {
    const order = [...ids].sort((a, c) => b.partyById[c].cost * (0.6 + rng() * 0.8) - b.partyById[a].cost * (0.6 + rng() * 0.8));
    for (const id of order) if (b.deploy(id)) break;
  }
}
export function simulate(target, ids, seed, { power, idle = false, levelAdd = 0 } = {}) {
  const rng = seeded(seed);
  const stage = levelAdd ? nightStage(target.stage) : target.stage;
  const level = target.level + levelAdd;
  const b = new Battle({
    mode: target.kind, stage, bossId: target.kind === 'trial' ? target.id : null,
    party: unitsOf(ids, level), items: [], car: carAt(level), rng, power, headless: true,
  });
  let n = 0;
  while (!b.result && b.time < 480 && n < 8000) {
    if (b.choice) b.answerChoice(Math.floor(rng() * b.choice.options.length)); // 問いかけには放置でも答える
    b.update(1 / 8);
    if (!idle && n % 2 === 0) autoPlay(b, rng);
    n++;
  }
  return b;
}
function winrate(target, n, opts = {}, record = null) {
  const rng = seeded(target.name.length * 7919 + 13);
  const pool = poolAt(target.chapter, target.kind === 'trial' ? null : null);
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const ids = randomParty(rng, pool);
    const b = simulate(target, ids, i * 31 + 7, opts);
    const win = b.result === 'win';
    if (win) wins++;
    if (record) record(ids, win, b);
  }
  return wins / n;
}

// ---- 合わせ込み: 勝率が狙いに近づくよう、敵の強さの補正を二分探索する ----
function fitTarget(target, n) {
  let lo = 0.1;
  let hi = 6;
  for (let i = 0; i < 9; i++) {
    const mid = Math.sqrt(lo * hi);
    if (winrate(target, n, { power: mid }) > TARGET) lo = mid; else hi = mid;
  }
  return Math.round(Math.sqrt(lo * hi) * 100) / 100;
}
function setFit(target, v) {
  (target.kind === 'trial' ? FIT.trial : FIT.stage)[target.id] = v;
}
function pickRates(n) {
  const rec = {};
  for (const t of TARGETS) {
    winrate(t, n, {}, (ids, win) => {
      for (const id of ids) {
        rec[id] ??= { n: 0, w: 0 };
        rec[id].n++;
        if (win) rec[id].w++;
      }
    });
  }
  return rec;
}
if (args.fit) {
  const n = Math.max(60, Math.round(N / 2));
  for (let round = 0; round < 3; round++) {
    console.log(`合わせ込み ${round + 1}/3: ステージと腕試しの強さ…`);
    for (const t of TARGETS) setFit(t, fitTarget(t, n));
    console.log('  IDKの強さ…');
    const rec = pickRates(n);
    for (const band of COST_BANDS) {
      const rates = band.ids.map((id) => rec[id].w / rec[id].n);
      const mean = rates.reduce((a, c) => a + c, 0) / rates.length;
      band.ids.forEach((id, i) => {
        const cur = FIT.idk[id] ?? 1;
        FIT.idk[id] = Math.round(Math.max(0.6, Math.min(1.6, cur * (1 - (rates[i] - mean) * 0.9))) * 100) / 100;
      });
    }
  }
  for (const t of TARGETS) setFit(t, fitTarget(t, n));
  const body = `// 検証機能（tools/balance.mjs --fit）が書き出す、強さの補正。手で書き換えてもよい。
// stage / trial … そのステージ・腕試しの敵の体力と攻撃にかかる倍率
// idk … そのIDKの体力と攻撃にかかる倍率
export const FIT = ${JSON.stringify(FIT, null, 2)};
`;
  fs.writeFileSync(new URL('../data/fit.js', import.meta.url), body);
  console.log('data/fit.js に書き出しました。\n');
}

// ================= 検証 =================
out(`# バランス検証の結果（1ステージあたり${N}戦、編成は無作為）`);
out();

// ---- 1. 決まりの確認（仕様書7-2、7-3） ----
out('## 1. 決まりの確認');
const problems = [];
const isCharger = (id) => { const e = ENEMY_BY_ID[id]; return e.role === 'ranged' || (e.role === 'fast' && e.ability?.dash); };
for (const t of TARGETS) {
  if (!t.stage.spawn.table.some((e) => isCharger(e.id))) problems.push(`${t.name}: 突進する速攻か遠距離の敵がいない`);
}
for (const band of COST_BANDS) {
  const others = band.ids.map((id) => IDK_BY_ID[id]).filter((y) => y.role !== 'ranged');
  const avg = others.reduce((s, y) => s + y.hp / y.cost, 0) / others.length;
  for (const id of band.ids) {
    const y = IDK_BY_ID[id];
    if (y.role === 'ranged' && y.hp / y.cost > avg * 0.5 + 1e-9) problems.push(`${y.name}: 遠距離なのに体力が同コスト帯の半分を超えている`);
  }
}
const allowed = new Set(['dryAfter', 'dryDamageMul', 'dash', 'flying', 'splashRadius', 'hop', 'multiTarget', 'spawnCount', 'fullHpHaste', 'bonusVsRole', 'remoteHand', 'projectile',
  'lifesteal', 'regen', 'auraHeal', 'wrap', 'dashStun', 'stunOnHit', 'knockback', 'energyRegenMul', 'energyCapAdd']);
for (const y of [...IDKS, ...HUMANS]) {
  for (const ab of [y.ability, ...(y.forms || []).map((f) => f.ability)]) {
    for (const k of Object.keys(ab || {})) if (!allowed.has(k)) problems.push(`${y.name}: 決まりに無い能力 ${k}`);
  }
  if (!['wall', 'fast', 'power', 'ranged'].includes(y.role)) problems.push(`${y.name}: 役割が4種類のどれでもない`);
}
out(problems.length ? problems.map((p) => `- 問題: ${p}`).join('\n') : '- 役割4種類・効果4種類・遠距離の体力・敵の構成、すべて決まりどおり');
out();

// 予算（7-3）: コストあたりの点数
out('## 2. 強さの予算（コストあたりの点数。帯の中で揃っているほどよい）');
function budgetOf(y) {
  const dps = y.atk / y.interval;
  let pts = y.hp * BUDGET.hp + dps * BUDGET.dps * BUDGET.rangeMul[y.range] * BUDGET.speedMul[y.speed] + BUDGET.redeploy / y.redeploy;
  let abil = 0;
  for (const k of Object.keys(y.ability)) abil += BUDGET.ability[k] || 0;
  pts *= 1 + abil;
  return pts / y.cost;
}
for (const band of COST_BANDS) {
  const vals = band.ids.map((id) => budgetOf(buildUnit(id, { count: 1, level: 1, form: 1 })));
  const mean = vals.reduce((a, c) => a + c, 0) / vals.length;
  out(`- ${band.name}: ` + band.ids.map((id, i) => `${IDK_BY_ID[id].name} ${(vals[i] / mean).toFixed(2)}`).join(' / ') + '（1.00が帯の平均）');
}
out();

// ---- 2. ステージ勝率・採用時勝率・ハメ検出 ----
const pick = {};
const comps = {};
let total = 0;
let hame = 0;
const stageRows = [];
for (const t of TARGETS) {
  const wr = winrate(t, N, {}, (ids, win, b) => {
    total++;
    if (win && b.stats.enemyAttacks === 0) hame++;
    for (const id of ids) {
      pick[id] ??= { n: 0, w: 0 };
      pick[id].n++;
      if (win) pick[id].w++;
    }
    const key = ids.join('+');
    comps[key] ??= { n: 0, w: 0 };
    comps[key].n++;
    if (win) comps[key].w++;
  });
  stageRows.push({ t, wr });
}
out('## 3. 適正レベルでの勝率（目安 40〜70%）');
const bad = stageRows.filter((r) => r.wr < 0.4 || r.wr > 0.7);
for (const r of stageRows) out(`- ${r.t.name.padEnd(16, '　')} Lv${String(r.t.level).padStart(2)} ${pct(r.wr)}${r.wr < 0.4 || r.wr > 0.7 ? '  ← 目安の外' : ''}`);
out(`→ 目安の外: ${bad.length}件 / ${stageRows.length}件`);
out();

out('## 4. IDKごとの採用時勝率（同じコスト帯で差が10ポイント以内が目安）');
for (const band of COST_BANDS) {
  const rates = band.ids.map((id) => pick[id].w / pick[id].n);
  const gap = Math.max(...rates) - Math.min(...rates);
  out(`- ${band.name}: ` + band.ids.map((id, i) => `${IDK_BY_ID[id].name}${pct(rates[i])}`).join(' / ') + `  差 ${Math.round(gap * 100)}ポイント${gap > 0.1 ? '  ← 目安の外' : ''}`);
}
out();

out('## 5. 突出して強い編成（8戦以上で、全体より30ポイント以上高いもの）');
const overall = Object.values(pick).reduce((s, p) => s + p.w, 0) / Object.values(pick).reduce((s, p) => s + p.n, 0);
const strong = Object.entries(comps).filter(([, c]) => c.n >= 8 && c.w / c.n >= overall + 0.3).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n).slice(0, 8);
out(strong.length ? strong.map(([k, c]) => `- ${k.split('+').map((id) => IDK_BY_ID[id].name).join('・')}: ${pct(c.w / c.n)}（${c.n}戦）`).join('\n') : `- なし（全体の勝率 ${pct(overall)}）`);
out();

out('## 6. 1体だけで勝てる編成（そのステージで5割以上勝つもの）');
const solo = [];
for (const t of TARGETS) {
  for (const id of poolAt(t.chapter)) {
    let w = 0;
    const n = 6;
    for (let i = 0; i < n; i++) if (simulate(t, [id], i * 17 + 3).result === 'win') w++;
    if (w / n >= 0.5) solo.push(`${t.name}: ${IDK_BY_ID[id].name}だけで ${w}/${n}`);
  }
}
out(solo.length ? solo.map((s) => `- ${s}`).join('\n') : '- なし');
out();

out('## 7. ハメの検出（敵が一度も攻撃できずに終わった勝ち戦の割合。ほぼ0が目安）');
out(`- ${hame} / ${total} 戦（${(hame / total * 100).toFixed(2)}%）`);
out();

out('## 8. 放置勝ちの確認（何も出撃しないと必ず負けるか）');
const idleWins = TARGETS.filter((t) => simulate(t, poolAt(t.chapter).slice(0, 3), 5, { idle: true }).result !== 'lose');
out(idleWins.length ? idleWins.map((t) => `- 問題: ${t.name} は放置しても負けない`).join('\n') : '- すべてのステージ・腕試しで、放置すると負ける');
out();

out(`## 9. 深夜の侵攻（レベル+${NIGHT_LEVEL_ADD}。参考）`);
const night = CHAPTERS.map((ch) => {
  const ts = TARGETS.filter((t) => t.kind === 'invasion' && t.chapter === ch.n);
  const wr = ts.reduce((s, t) => s + winrate(t, Math.round(N / 4), { levelAdd: NIGHT_LEVEL_ADD }), 0) / ts.length;
  return `${ch.name}${pct(wr)}`;
});
out(`- 章ごとの平均勝率: ${night.join(' / ')}`);

if (args.out) fs.writeFileSync(args.out, lines.join('\n') + '\n');
