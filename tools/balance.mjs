// バランス検証機能（仕様書7-4。開発用で、プレイヤーには見せない）。
// 画面を描かずに戦闘を高速で自動実行し、編成の組み合わせを多数つくって各ステージ・各腕試しに挑ませる。
//
// 使い方:
//   node tools/balance.mjs            … 検証して結果を表示（1ステージあたり200戦）
//   node tools/balance.mjs --n=400    … 1ステージあたりの戦闘数を変える
//   node tools/balance.mjs --fit      … 目標に収まるよう、強さの補正を合わせ込んで data/fit.js に書き出す
//   node tools/balance.mjs --refit    … ステージと腕試しの補正だけを合わせ直す（IDKの強さは変えない。仕上げ用）
//   node tools/balance.mjs --fitnew=id,id … 新しく足したIDKの強さと、その腕試しだけを合わせ込む（前からいるIDKとステージの補正は変えない）
//   node tools/balance.mjs --solo     … 1体だけで勝てる編成だけを手早く調べる
//   node tools/balance.mjs --out=ファイル … 結果を文章ファイルにも書き出す
//
// 勝率の目標（下の GOALS）: 1-1 は最初の2体だけで85〜90% / 第1章 70〜80% / 第2〜3章 60〜70% / 第4〜5章 50〜65% / 腕試し 65〜75%
// ほかの目安: 同じコスト帯のIDK同士で採用時勝率（目標との差）の開きが10ポイント以内 / ハメ検出の割合がほぼ0
import fs from 'node:fs';
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG, BUDGET } from '../data/config.js';
import { IDKS, IDK_BY_ID, COST_BANDS, STARTERS } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { STAGES, CHAPTERS, nightStage, NIGHT_LEVEL_ADD } from '../data/stages.js';
import { ENEMY_BY_ID, HUMANS } from '../data/enemies.js';
import { FIT } from '../data/fit.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 200);
// --patch=ファイル … その場だけ数値を変えて試す（ファイルは export default ({ IDK_BY_ID, FIT, CONFIG, … }) => { … } の形。データは書きかえない）
if (args.patch) (await import(new URL(args.patch, `file://${process.cwd()}/`).href)).default({ IDK_BY_ID, FIT, CONFIG, TRIALS });
const lines = [];
const out = (s = '') => { lines.push(s); console.log(s); };
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);

// ---- 勝率の目標（章ごと）: [下限, 上限, 合わせ込みで狙う値] ----
const GOALS = {
  first: [0.85, 0.9, 0.875], // 1-1（最初の2体だけ）
  1: [0.7, 0.8, 0.75],
  2: [0.6, 0.7, 0.65],
  3: [0.6, 0.7, 0.65],
  4: [0.5, 0.65, 0.575],
  5: [0.5, 0.65, 0.575],
  trial: [0.65, 0.75, 0.7], // 腕試し（ルール無視で勝つだけ）
};

// ---- 対戦相手の一覧（侵攻25＋腕試し10） ----
const TARGETS = [
  ...STAGES.map((s) => ({
    kind: 'invasion', id: s.id, name: `${s.id} ${s.name}`, stage: s, level: s.level, chapter: s.chapter,
    goal: s.id === '1-1' ? GOALS.first : GOALS[s.chapter], party: s.id === '1-1' ? STARTERS : null,
  })),
  ...Object.entries(TRIALS).map(([id, t]) => {
    const chapter = Math.min(5, Math.max(1, IDK_BY_ID[id].rumorChapter || 2));
    return { kind: 'trial', id, name: `腕試し ${IDK_BY_ID[id].name}`, stage: t, level: t.level, chapter, goal: GOALS.trial, party: null };
  }),
  // 昼と夜で相手が変わる腕試し（二宮金次郎像）は、夜のぶんも1件として合わせる（夜は味方の二宮金次郎像も夜の姿になる）
  ...Object.entries(TRIALS).filter(([, t]) => t.night).map(([id, t]) => {
    const chapter = Math.min(5, Math.max(1, IDK_BY_ID[id].rumorChapter || 2));
    return { kind: 'trial', id, night: true, fitKey: t.night.nightKey, name: `腕試し ${IDK_BY_ID[id].name}（夜）`, stage: t, level: t.level, chapter, goal: GOALS.trial, party: null };
  }),
];
// その章までに仲間にできるIDK
const poolAt = (chapter) => IDKS.filter((y) => Math.min(5, y.rumorChapter) <= chapter).map((y) => y.id); // 第5章のあとに出るIDK（6）は、検証では第5章の仲間として数える
function unitsOf(ids, level, night = false) {
  return ids.map((id) => buildUnit(id, { count: 1, level: Math.min(CONFIG.growth.maxLevel, level), form: formAt(level) }, night));
}
function randomParty(rng, pool) {
  const max = Math.min(CONFIG.partyMax, pool.length);
  const min = Math.min(3, max);
  const k = min + Math.floor(rng() * (max - min + 1));
  return [...pool].sort(() => rng() - 0.5).slice(0, k).sort();
}

function simulate(target, ids, seed, { power, idle = false, levelAdd = 0 } = {}) {
  const rng = seeded(seed);
  const stage = levelAdd ? nightStage(target.stage) : target.stage;
  const level = target.level + levelAdd;
  const b = new Battle({
    mode: target.kind, stage, bossId: target.kind === 'trial' ? target.id : null,
    party: unitsOf(ids, level, !!target.night), items: [], car: carAt(level), rng, power, headless: true, night: !!target.night,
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
  const pool = poolAt(target.chapter);
  let wins = 0;
  for (let i = 0; i < n; i++) {
    const ids = target.party && !opts.levelAdd ? [...target.party] : randomParty(rng, pool);
    const b = simulate(target, ids, i * 31 + 7, opts);
    const win = b.result === 'win';
    if (win) wins++;
    if (record) record(ids, win, b);
  }
  return wins / n;
}

// ---- 合わせ込み: 勝率が狙いに近づくよう、敵の強さの補正を二分探索する ----
function fitTarget(target, n) {
  let lo = 0.05;
  let hi = 6;
  for (let i = 0; i < 10; i++) {
    const mid = Math.sqrt(lo * hi);
    if (winrate(target, n, { power: mid }) > target.goal[2]) lo = mid; else hi = mid;
  }
  return Math.round(Math.sqrt(lo * hi) * 100) / 100;
}
function setFit(target, v) {
  (target.kind === 'trial' ? FIT.trial : FIT.stage)[target.fitKey || target.id] = v;
}
// IDKごとの採用時勝率。目標の勝率がステージごとに違うので、「目標との差」で比べる。
function pickRates(n, extra = null) {
  const rec = {};
  for (const t of TARGETS) {
    if (t.party) continue; // 編成が決まっているステージは、比べる材料にならない
    winrate(t, n, {}, (ids, win, b) => {
      for (const id of ids) {
        rec[id] ??= { n: 0, w: 0, e: 0 };
        rec[id].n++;
        rec[id].e += t.goal[2];
        if (win) rec[id].w++;
      }
      if (extra) extra(t, ids, win, b);
    });
  }
  return rec;
}
const diffOf = (r) => (r.w - r.e) / r.n; // 目標との差
// 1種類のIDKだけの編成で、そのステージの目標以上に勝ててしまうものを探す（1-1は対象外）
function soloList(n = 8) {
  const list = [];
  const byId = {}; // IDKごと: 挑めるステージ・腕試しの数と、1体だけで勝ててしまう数
  for (const t of TARGETS) {
    if (t.party) continue;
    for (const id of poolAt(t.chapter)) {
      let w = 0;
      for (let i = 0; i < n; i++) if (simulate(t, [id], i * 17 + 3).result === 'win') w++;
      byId[id] ??= { n: 0, w: 0 };
      byId[id].n++;
      if (w / n >= t.goal[2]) { byId[id].w++; list.push(`${t.name}: ${IDK_BY_ID[id].name}だけで ${w}/${n}`); }
    }
  }
  const all = Object.entries(byId).filter(([, r]) => r.w === r.n).map(([id]) => IDK_BY_ID[id].name);
  const top = Object.entries(byId).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0];
  list.push(`1体だけで全部に勝てるIDK: ${all.length ? all.join('・') : 'なし'}（いちばん多いのは${IDK_BY_ID[top[0]].name}の ${top[1].w}/${top[1].n}）`);
  return list;
}
// --probe=1-5 [--from=0.7 --to=0.9]: 1つのステージ・腕試しについて、補正を少しずつ変えたときの勝率を並べる（合わせ込みが決まらないときの確認用）
if (args.probe) {
  const t = TARGETS.find((x) => x.id === args.probe);
  const from = Number(args.from || 0.5);
  const to = Number(args.to || 1.5);
  for (let i = 0; i <= 12; i++) {
    const p = Math.round((from + ((to - from) * i) / 12) * 1000) / 1000;
    console.log(`${t.name} 補正 ${p}: 勝率 ${pct(winrate(t, N, { power: p }))}`);
  }
  process.exit(0);
}
// --part=i/k --json=ファイル [--n=120]: ステージと腕試しの補正だけを、k 個に分けたうちの i 番目だけ合わせて、ファイルに書き出して終わる。
//   1戦が重くなった（敵も味方も増えた）ので、k 個の端末で並べて回し、tools/fitmerge.mjs でまとめる。IDKの強さ（FIT.idk）は変えない
if (args.part) {
  const [pi, pk] = String(args.part).split('/').map(Number);
  const res = { stage: {}, trial: {} };
  TARGETS.forEach((t, i) => {
    if (i % pk !== pi) return;
    const v = fitTarget(t, N);
    setFit(t, v);
    res[t.kind === 'trial' ? 'trial' : 'stage'][t.fitKey || t.id] = v;
    console.log(`${t.name} 補正 ${v} 勝率 ${pct(winrate(t, N))}`);
  });
  fs.writeFileSync(args.json, JSON.stringify(res));
  process.exit(0);
}
// --pick=i/k --json=ファイル: IDKごとの採用時勝率の材料（出た回数・勝った回数・目標の合計）を、k 個に分けたうちの i 番目だけ数えて書き出す。
//   tools/pickmerge.mjs が足し合わせて、同じコスト帯の中で強さの補正（FIT.idk）を寄せる
if (args.pick) {
  const [pi, pk] = String(args.pick).split('/').map(Number);
  const keep = TARGETS.filter((t, i) => i % pk === pi);
  const all = TARGETS.splice(0, TARGETS.length, ...keep);
  const rec = pickRates(N);
  TARGETS.splice(0, TARGETS.length, ...all);
  fs.writeFileSync(args.json, JSON.stringify(rec));
  process.exit(0);
}
// --solo: 1体だけで勝てる編成だけを調べて終わる（数値を直すときの手早い確認用）
if (args.solo) {
  const list = soloList(Number(args.n || 8));
  console.log(list.join('\n'));
  process.exit(0);
}
// --refit: IDKの強さはそのままに、ステージと腕試しの補正だけを検証と同じ戦闘数で合わせ直す（目標の幅が狭いので、最後の仕上げに使う）
// --fitnew=id,id,…: 前からいるIDKとステージの補正はそのままに、新しく足したIDKの強さだけを「前からいるIDKの平均」に合わせ、その腕試しだけを合わせ込む
//   （全部を合わせ直すと、新しいIDKに引っぱられてステージが弱くなり、前からいる強いIDKが1体で勝てる所が増えるため）
const NEWIDS = typeof args.fitnew === 'string' ? args.fitnew.split(',') : [];
if (args.fit || args.refit || args.fitnew) {
  const n = Math.max(60, Math.round(N / 2));
  for (let round = 0; round < (args.fitnew ? 4 : 0); round++) {
    console.log(`新しいIDKの合わせ込み ${round + 1}/4…`);
    for (const t of TARGETS) if (t.kind === 'trial' && NEWIDS.includes(t.id)) setFit(t, fitTarget(t, n));
    const rec = pickRates(n);
    const old = IDKS.filter((y) => !NEWIDS.includes(y.id) && rec[y.id]).map((y) => diffOf(rec[y.id]));
    const mean = old.reduce((a, c) => a + c, 0) / old.length;
    for (const id of NEWIDS) {
      const cur = FIT.idk[id] ?? 1;
      FIT.idk[id] = Math.round(Math.max(0.5, Math.min(2.4, cur * (1 - (diffOf(rec[id]) - mean) * 0.9))) * 100) / 100;
    }
    console.log('  ' + NEWIDS.map((id) => `${id} ${FIT.idk[id]}`).join(' / '));
  }
  for (let round = 0; round < (args.refit || args.fitnew ? 0 : 3); round++) {
    console.log(`合わせ込み ${round + 1}/3: ステージと腕試しの強さ…`);
    for (const t of TARGETS) setFit(t, fitTarget(t, n));
    console.log('  IDKの強さ…');
    const rec = pickRates(n);
    for (const band of COST_BANDS) {
      const d = band.ids.map((id) => diffOf(rec[id]));
      const mean = d.reduce((a, c) => a + c, 0) / d.length;
      band.ids.forEach((id, i) => {
        const cur = FIT.idk[id] ?? 1;
        FIT.idk[id] = Math.round(Math.max(0.6, Math.min(1.6, cur * (1 - (d[i] - mean) * 0.9))) * 100) / 100;
      });
    }
  }
  for (const t of TARGETS) if (!args.fitnew || (t.kind === 'trial' && NEWIDS.includes(t.id))) setFit(t, fitTarget(t, N));
  const body = `// 検証機能（tools/balance.mjs --fit）が書き出す、強さの補正。手で書き換えてもよい。
// stage / trial … そのステージ・腕試しの敵の体力と攻撃にかかる倍率
// idk … そのIDKの体力と攻撃にかかる倍率
// boss … ボスとの相性。そのボス戦（昼の侵攻）でだけ、そのIDKの体力と攻撃にかかる倍率（tools/bosstest.mjs --fit が書き出す）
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
const allowed = new Set(['entryStun', 'splashEcho', 'killHeal', 'warp', 'echoCount', 'dryAfter', 'dryDamageMul', 'dash', 'flying', 'splashRadius', 'hop', 'multiTarget', 'spawnCount', 'fullHpHaste', 'bonusVsRole', 'remoteHand', 'projectile',
  'rampUp', 'echoHit', 'altShot', 'sleepBonus', 'lastStrike', 'secondWind', 'revive', 'sleep',
  'lifesteal', 'regen', 'auraHeal', 'wrap', 'dashStun', 'stunOnHit', 'knockback', 'energyRegenMul', 'energyCapAdd',
  // 追加仕様05: 鈍足・加速・超ダメージと、新しい攻撃の形
  'slowAura', 'slowOnHit', 'hasteAura', 'crit', 'combo', 'pierce', 'pierceAll', 'harden', 'takenMul', 'intervalMul', 'speedMul', 'everyN', 'dive', 'freeze', 'freezeBonus', 'knockRadius', 'deathKnock',
  // 追加仕様06: 戦い方そのものが違う10体（効果は今までの7種類の範囲内）
  'squad', 'contrary', 'statue', 'maxSame', 'statueStep', 'flurry', 'web', 'tails', 'grow', 'hidden', 'lift', 'mimic', 'lastShot',
  // 追加仕様07: 毒と、新しい攻撃の形
  'poison', 'leap', 'tunnel', 'abduct', 'selfSplash', 'atkMul', 'charge']);
for (const y of [...IDKS, ...HUMANS]) {
  for (const ab of [y.ability, ...(y.forms || []).map((f) => f.ability)]) {
    for (const k of Object.keys(ab || {})) if (!allowed.has(k)) problems.push(`${y.name}: 決まりに無い能力 ${k}`);
  }
  if (!['wall', 'fast', 'power', 'ranged'].includes(y.role)) problems.push(`${y.name}: 役割が4種類のどれでもない`);
}
out(problems.length ? problems.map((p) => `- 問題: ${p}`).join('\n') : '- 役割4種類・効果7種類（回復・足止め・吹き飛ばし・霊力増加・鈍足・加速・超ダメージ）・遠距離の体力・敵の構成、すべて決まりどおり');
out();

// 予算（7-3）: コストあたりの点数
out('## 2. 強さの予算（コストあたりの点数。帯の中で揃っているほどよい）');
function budgetOf(y) {
  const dps = y.atk / y.interval;
  const pts = y.hp * BUDGET.hp + dps * BUDGET.dps * BUDGET.rangeMul[y.range] * BUDGET.speedMul[y.speed] + BUDGET.redeploy / y.redeploy;
  let abil = 0;
  for (const k of Object.keys(y.ability)) abil += BUDGET.ability[k] || 0;
  return pts / y.cost + abil;
}
for (const band of COST_BANDS) {
  const vals = band.ids.map((id) => budgetOf(buildUnit(id, { count: 1, level: 1, form: 1 })));
  const mean = vals.reduce((a, c) => a + c, 0) / vals.length;
  const off = vals.some((v) => Math.abs(v / mean - 1) > 0.25);
  out(`- ${band.name}: ` + band.ids.map((id, i) => `${IDK_BY_ID[id].name} ${(vals[i] / mean).toFixed(2)}`).join(' / ') + `（1.00が帯の平均。±0.25以内が目安）${off ? '  ← 目安の外' : ''}`);
}
out();

// ---- 3〜5, 7. 勝率・採用時勝率・突出した編成・ハメ検出 ----
const comps = {};
const stageStat = {};
let total = 0;
let hame = 0;
const count = (t, ids, win, b) => {
  total++;
  if (win && b.stats.enemyAttacks === 0) hame++;
  stageStat[t.name] ??= { n: 0, w: 0, ke: 0, capped: 0, time: 0 };
  stageStat[t.name].n++;
  stageStat[t.name].ke += b.killEnergy;
  stageStat[t.name].time += b.time;
  if (b.killEnergy >= CONFIG.killEnergy.capPerBattle - 0.5) stageStat[t.name].capped++;
  if (win) stageStat[t.name].w++;
  const key = ids.join('+');
  comps[key] ??= { n: 0, w: 0, e: 0 };
  comps[key].n++;
  comps[key].e += t.goal[2];
  if (win) comps[key].w++;
};
const pick = pickRates(N, count);
for (const t of TARGETS.filter((x) => x.party)) winrate(t, N, {}, (ids, win, b) => count(t, ids, win, b));

out('## 3. 適正レベルでの勝率（目標: 1-1 は最初の2体だけで85〜90% / 第1章 70〜80% / 第2〜3章 60〜70% / 第4〜5章 50〜65% / 腕試し 65〜75%）');
let bad = 0;
for (const t of TARGETS) {
  const wr = stageStat[t.name].w / stageStat[t.name].n;
  const off = wr < t.goal[0] - 1e-9 || wr > t.goal[1] + 1e-9;
  if (off) bad++;
  out(`- ${t.name.padEnd(16, '　')} Lv${String(t.level).padStart(2)} ${pct(wr)}（目標 ${Math.round(t.goal[0] * 100)}〜${Math.round(t.goal[1] * 100)}%${t.party ? '・人面犬と河童だけ' : ''}）${off ? '  ← 目標の外' : ''}`);
}
out(`→ 目標の外: ${bad}件 / ${TARGETS.length}件`);
out();

out('## 4. IDKごとの採用時勝率（目標との差。同じコスト帯で開きが10ポイント以内が目安）');
const pt = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}`;
for (const band of COST_BANDS) {
  const d = band.ids.map((id) => diffOf(pick[id]));
  const gap = Math.max(...d) - Math.min(...d);
  out(`- ${band.name}: ` + band.ids.map((id, i) => `${IDK_BY_ID[id].name} ${pt(d[i])}`).join(' / ') + `  開き ${Math.round(gap * 100)}ポイント${gap > 0.1 ? '  ← 目安の外' : ''}`);
}
out();

out('## 5. 突出して強い編成（8戦以上で、目標より25ポイント以上高いもの）');
const strong = Object.entries(comps).filter(([, c]) => c.n >= 8 && (c.w - c.e) / c.n >= 0.25).sort((a, b) => (b[1].w - b[1].e) / b[1].n - (a[1].w - a[1].e) / a[1].n).slice(0, 8);
out(strong.length ? strong.map(([k, c]) => `- ${k.split('+').map((id) => IDK_BY_ID[id].name).join('・')}: 目標比 ${pt((c.w - c.e) / c.n)}ポイント（${c.n}戦）`).join('\n') : '- なし');
out();

out('## 6. 1体だけで勝てる編成（そのステージの目標以上に勝つもの。1-1は対象外）');
const solo = soloList();
out(solo.map((s) => `- ${s}`).join('\n'));
out();

if (args.quick) process.exit(0); // --quick … 採用時勝率と1体勝ちまでで終える（合わせ込みの実験用）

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

out();

// ---- 10. ボスごとに「特定の1編成だけが極端に有利」になっていないか ----
out('## 10. ボス戦の偏り（そのボス戦で、いちばん勝つ編成と、IDKごとの採用時勝率の開き）');
for (const t of TARGETS.filter((x) => x.stage.boss && x.kind === 'invasion')) {
  const c = {};
  const p = {};
  let w = 0;
  const n = N * 2;
  winrate(t, n, {}, (ids, win) => {
    if (win) w++;
    const key = ids.join('+');
    c[key] ??= { n: 0, w: 0 };
    c[key].n++;
    if (win) c[key].w++;
    for (const id of ids) { p[id] ??= { n: 0, w: 0 }; p[id].n++; if (win) p[id].w++; }
  });
  const mean = w / n;
  const best = Object.entries(c).filter(([, v]) => v.n >= 8).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)[0];
  const rates = Object.entries(p).map(([id, v]) => [id, v.w / v.n]).sort((a, b) => b[1] - a[1]);
  const gap = rates[0][1] - rates[rates.length - 1][1];
  const lone = best && best[1].w / best[1].n - mean >= 0.35; // 1編成だけが35ポイント以上高い
  out(`- ${t.name}（${ENEMY_BY_ID[t.stage.boss].type}）: 全体${pct(mean)} / いちばん勝つ編成 ${best ? best[0].split('+').map((id) => IDK_BY_ID[id].name).join('・') + pct(best[1].w / best[1].n) + `（${best[1].n}戦）` : 'なし'} / IDKごとの開き ${Math.round(gap * 100)}ポイント（${IDK_BY_ID[rates[0][0]].name}〜${IDK_BY_ID[rates[rates.length - 1][0]].name}）${lone || gap > 0.3 ? '  ← 偏りあり' : ''}`);
}

out();
// ---- 11. 敵を倒してもらう霊力（1回の戦闘の平均と、上限に届いた割合。時間でたまる分とくらべる） ----
out(`## 11. 敵を倒してもらう霊力（1回の戦闘の上限 ${CONFIG.killEnergy.capPerBattle}）`);
for (const t of TARGETS) {
  const s = stageStat[t.name];
  const regen = carAt(t.level).regen * (s.time / s.n);
  out(`- ${t.name.padEnd(16, '　')} 倒して ${String(Math.round(s.ke / s.n)).padStart(4)} / 時間で ${String(Math.round(regen)).padStart(5)}（${Math.round((s.ke / s.n) / regen * 100)}%）/ 上限に届いた戦闘 ${Math.round(s.capped / s.n * 100)}% / 平均 ${Math.round(s.time / s.n)}秒`);
}

if (args.out) fs.writeFileSync(args.out, lines.join('\n') + '\n');
