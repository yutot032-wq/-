// 今日のうわさ（条件つきの腕試し）の検証。画面を描かずに自動で戦わせ、条件ごとの勝率が 50〜70% に収まるかを確かめる。
// 使い方:
//   node tools/dailytest.mjs            … いまの補正（data/dailyFit.js）で検証して結果を表示（1件あたり300戦）
//   node tools/dailytest.mjs --fit      … 勝率が6割になるよう補正を合わせ直して data/dailyFit.js に書き出し、そのあと検証する
//   node tools/dailytest.mjs --adjust   … いまの補正から、外れたものだけ少し動かして合わせ直す（--fit より速い）
//   node tools/dailytest.mjs --fill     … 補正の無い組み合わせだけ、戦闘数を増やして合わせ直す
//   node tools/dailytest.mjs --nudge    … 検証で目標の外だったものだけ、補正を少し動かして書き出す
//   node tools/dailytest.mjs --n=500 --out=ファイル
// 前提: 相手の強さは手持ちのレベルに合わせる。レベルの帯は3つ（第1形態のころ=Lv5 / 第2形態のころ=Lv20 / 真の姿のころ=Lv42）。
//       編成は、その帯までに仲間にできるIDKから無作為に3〜5体（速攻役だけの日は、速攻役から）。遊び方はルールを気にしない「ふつうの遊び方」。
import fs from 'node:fs';
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { DAILY } from '../data/text.js';
import { DAILY_FIT } from '../data/dailyFit.js';
import { DAILY_CONDS, dailyStage, fitKey } from '../js/daily.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 300);
const GOAL = [0.5, 0.7, 0.6];
const BUCKETS = [{ level: 5, chapter: 1, name: 'Lv5（第1形態のころ）' }, { level: 20, chapter: 3, name: 'Lv20（第2形態のころ）' }, { level: 42, chapter: 6, name: 'Lv42（真の姿のころ）' }];
const lines = [];
const out = (s = '') => { lines.push(s); console.log(s); };
const pct = (x) => `${Math.round(x * 100)}%`;
const poolAt = (chapter) => IDKS.filter((y) => y.rumorChapter <= chapter).map((y) => y.id);

function battle(id, cond, bucket, power, seed) {
  const rng = seeded(seed);
  const { stage, mods } = dailyStage(id, cond.id, bucket.level);
  stage.powerMul = power;
  let pool = poolAt(bucket.chapter);
  if (mods.roleOnly) pool = pool.filter((x) => IDK_BY_ID[x].role === mods.roleOnly);
  const max = Math.min(CONFIG.partyMax, pool.length);
  const min = Math.min(3, max);
  const ids = [...pool].sort(() => rng() - 0.5).slice(0, min + Math.floor(rng() * (max - min + 1)));
  const party = ids.map((x) => buildUnit(x, { count: 1, level: bucket.level, form: formAt(bucket.level) }));
  const b = new Battle({ mode: 'trial', stage, bossId: id, party, items: [], car: carAt(bucket.level), rng, headless: true, mods });
  let n = 0;
  while (!b.result && b.time < 480 && n < 8000) {
    b.update(1 / 8);
    if (n % 2 === 0) autoPlay(b, rng);
    n++;
  }
  return b;
}
function winrate(id, cond, bucket, power, n, seed0) {
  let w = 0;
  for (let i = 0; i < n; i++) if (battle(id, cond, bucket, power, seed0 + i * 31 + 7).result === 'win') w++;
  return w / n;
}
const combos = [];
BUCKETS.forEach((bucket, bi) => {
  for (const id of poolAt(bucket.chapter)) for (const cond of DAILY_CONDS) {
    if (cond.mods.roleOnly && poolAt(bucket.chapter).filter((x) => IDK_BY_ID[x].role === cond.mods.roleOnly).length < 2) continue;
    combos.push({ id, cond, bucket, bi, key: fitKey(id, cond.id, bucket.level) });
  }
});

// --part=i/k --json=ファイル: 合わせ込みを k 個に分けたうちの i 番目だけ行い、結果（名前→補正）をファイルに書いて終わる（並べて回す用。tools/dailymerge.mjs でまとめる）
if (args.part) {
  const [pi, pk] = String(args.part).split('/').map(Number);
  const res = {};
  combos.forEach((c, idx) => {
    if (idx % pk !== pi) return;
    let lo = 0.05;
    let hi = 6;
    if (winrate(c.id, c.cond, c.bucket, lo, 100, 1000) < GOAL[2]) return; // いちばん弱くしても5割勝てない組み合わせは、出さない
    for (let i = 0; i < 9; i++) { const mid = Math.sqrt(lo * hi); if (winrate(c.id, c.cond, c.bucket, mid, 100, 1000) > GOAL[2]) lo = mid; else hi = mid; }
    let v = Math.round(Math.sqrt(lo * hi) * 100) / 100;
    for (let round = 0; round < 4; round++) { // 別の乱数で確かめ、外れたら少し動かす。それでも外れるものは出さない
      const wr = winrate(c.id, c.cond, c.bucket, v, 300, 50000);
      if (wr >= 0.54 && wr <= 0.66) { res[c.key] = v; break; }
      v = Math.round(v * (1 + (wr - GOAL[2]) * 0.8) * 100) / 100;
    }
  });
  fs.writeFileSync(args.json, JSON.stringify(res));
  console.log(`${Object.keys(res).length}件`);
  process.exit(0);
}
if (args.fit || args.adjust || args.fill) {
  if (args.fit || args.fill) {
  const n = args.fill ? 400 : 120;
    let k = 0;
    for (const c of combos) {
      if (args.fill && DAILY_FIT[c.key] != null) continue; // --fill: 補正の無い組み合わせだけ、ていねいに合わせ直す
      let lo = 0.05;
      let hi = 6;
      // いちばん弱くしても5割勝てない組み合わせは、出さない（補正を持たせない）
      if (winrate(c.id, c.cond, c.bucket, lo, n, 1000) < GOAL[2]) { delete DAILY_FIT[c.key]; k++; continue; }
      for (let i = 0; i < 9; i++) {
        const mid = Math.sqrt(lo * hi);
        if (winrate(c.id, c.cond, c.bucket, mid, n, 1000) > GOAL[2]) lo = mid; else hi = mid;
      }
      DAILY_FIT[c.key] = Math.round(Math.sqrt(lo * hi) * 100) / 100;
      if (++k % 15 === 0) console.log(`合わせ込み ${k}/${combos.length}`);
    }
}
  const write = () => fs.writeFileSync(new URL('../data/dailyFit.js', import.meta.url), `// 今日のうわさの、条件ごとの強さの補正（tools/dailytest.mjs --fit が書き出す）。
// 名前は「相手:条件:レベルの帯（0=Lv9まで / 1=Lv10〜33 / 2=Lv34から）」。値は、相手の体力と攻撃にかかる倍率。
// 載っていない組み合わせは、その帯では出ない（勝率を 50〜70% に合わせられなかったもの）。
export const DAILY_FIT = ${JSON.stringify(DAILY_FIT, null, 2)};
`);
  // 別の乱数で確かめ、外れたものは補正を少し動かして合わせ直す。それでも外れるものは出さない
  for (const c of combos) {
    if (DAILY_FIT[c.key] == null) continue;
    for (let round = 0; round < 6; round++) {
      const wr = winrate(c.id, c.cond, c.bucket, DAILY_FIT[c.key], 600, 50000);
      if (wr >= 0.55 && wr <= 0.65) break;
      if (round === 5) { delete DAILY_FIT[c.key]; break; }
      DAILY_FIT[c.key] = Math.round(DAILY_FIT[c.key] * (1 + (wr - GOAL[2]) * 0.8) * 100) / 100;
    }
  }
  write();
  console.log('data/dailyFit.js に書き出しました。\n');
}

out(`# 今日のうわさの検証（条件つきの腕試し。1件あたり${N}戦、編成は無作為。目標 50〜70%）`);
out();
let bad = 0;
let total = 0;
let none = 0;
let hame = 0;
let fights = 0;
const byCond = {};
for (const bucket of BUCKETS) {
  out(`## ${bucket.name}`);
  for (const id of poolAt(bucket.chapter)) {
    const parts = [];
    for (const c of combos.filter((x) => x.bucket === bucket && x.id === id)) {
      const p = DAILY_FIT[c.key];
      if (p == null) { parts.push(`${DAILY.conds[c.cond.id].name} 出さない`); none++; continue; }
      let w = 0;
      for (let i = 0; i < N; i++) {
        const b = battle(id, c.cond, bucket, p, 90000 + i * 31 + 7);
        fights++;
        if (b.result === 'win') { w++; if (b.stats.enemyAttacks === 0) hame++; }
      }
      const wr = w / N;
      const off = wr < GOAL[0] - 1e-9 || wr > GOAL[1] + 1e-9;
      total++;
      if (off) bad++;
      if (off && args.nudge) DAILY_FIT[c.key] = Math.round(p * (1 + (wr - GOAL[2]) * 0.8) * 100) / 100;
      (byCond[c.cond.id] ||= []).push(wr);
      parts.push(`${DAILY.conds[c.cond.id].name} ${pct(wr)}（補正${p}）${off ? ' ← 目標の外' : ''}`);
    }
    out(`- ${IDK_BY_ID[id].name}: ${parts.join(' / ')}`);
  }
  out();
}
out('## まとめ');
for (const c of DAILY_CONDS) { const v = byCond[c.id] || []; if (v.length) out(`- ${DAILY.conds[c.id].name}: ${v.length}件、勝率 ${pct(Math.min(...v))}〜${pct(Math.max(...v))}（平均 ${pct(v.reduce((a, x) => a + x, 0) / v.length)}）`); }
out(`- 目標（50〜70%）の外: ${bad}件 / ${total}件。勝率を合わせられず、出さないことにした組み合わせ: ${none}件`);
out(`- ハメの検出（敵が一度も攻撃できずに終わった勝ち戦）: ${hame} / ${fights}戦`);
if (args.out) fs.writeFileSync(args.out, lines.join('\n') + '\n');
// --nudge: 目標の外だったものだけ、補正を少し動かして書き出す（もう一度ふつうに回して確かめる）
if (args.nudge && bad) fs.writeFileSync(new URL('../data/dailyFit.js', import.meta.url), `// 今日のうわさの、条件ごとの強さの補正（tools/dailytest.mjs --fit が書き出す）。
// 名前は「相手:条件:レベルの帯（0=Lv9まで / 1=Lv10〜33 / 2=Lv34から）」。値は、相手の体力と攻撃にかかる倍率。
// 載っていない組み合わせは、その帯では出ない（勝率を 50〜70% に合わせられなかったもの）。
export const DAILY_FIT = ${JSON.stringify(DAILY_FIT, null, 2)};
`);
