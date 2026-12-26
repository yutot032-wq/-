// ボス戦の偏りの検証（開発用）。そのボス戦で、連れていくIDKによって採用時勝率がどれだけ開くかを調べる。
// 使い方: node tools/bosstest.mjs [--stages=2-5,5-5] [--n=2000] [--power=2-5:0.5]（補正を仮に変えて試す）
//         node tools/bosstest.mjs --fit --stages=2-5,5-5 … 「ボスとの相性」（data/fit.js の boss）を合わせ込む。
//           仲間ごとの倍率を少しずつ動かして開きを小さくし、そのたびにステージの補正を合わせ直して、全体の勝率を目標のまんなかに保つ。
// 編成・乱数・遊び方は tools/balance.mjs と同じ（その章までの仲間から無作為に3〜5体、適正レベル）。
// 目安: IDKごとの採用時勝率の開きが15ポイント以内。全体の勝率は章の目標（第2〜3章 60〜70% / 第4〜5章 50〜65%）。
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { STAGES } from '../data/stages.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';
import fs from 'node:fs';
import { FIT } from '../data/fit.js';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 2000);
// --patch=ファイル … その場だけ数値を変えて試す（ファイルは export default ({ IDK_BY_ID, FIT, CONFIG, … }) => { … } の形。データは書きかえない）
if (args.patch) (await import(new URL(args.patch, `file://${process.cwd()}/`).href)).default({ IDK_BY_ID, FIT, CONFIG });
const ids = (args.stages || STAGES.filter((s) => s.boss).map((s) => s.id).join(',')).split(',');
const powers = Object.fromEntries(String(args.power || '').split(',').filter(Boolean).map((p) => p.split(':')).map(([k, v]) => [k, Number(v)]));
const GOAL = { 1: [0.7, 0.8], 2: [0.6, 0.7], 3: [0.6, 0.7], 4: [0.5, 0.65], 5: [0.5, 0.65] };
const pct = (x) => `${Math.round(x * 100)}%`;
export function bossBias(stage, n, power) {
  const name = `${stage.id} ${stage.name}`;
  const rng = seeded(name.length * 7919 + 13);
  const pool = IDKS.filter((y) => Math.min(5, y.rumorChapter) <= stage.chapter).map((y) => y.id);
  const p = {};
  let w = 0;
  for (let i = 0; i < n; i++) {
    const max = Math.min(CONFIG.partyMax, pool.length);
    const k = 3 + Math.floor(rng() * (max - 3 + 1));
    const party = [...pool].sort(() => rng() - 0.5).slice(0, k).sort();
    const r2 = seeded(i * 31 + 7);
    const b = new Battle({ mode: 'invasion', stage, party: party.map((id) => buildUnit(id, { count: 1, level: stage.level, form: formAt(stage.level) })), items: [], car: carAt(stage.level), rng: r2, power, headless: true });
    let t = 0;
    while (!b.result && b.time < 480 && t < 8000) { b.update(1 / 8); if (t % 2 === 0) autoPlay(b, r2); t++; }
    const win = b.result === 'win';
    if (win) w++;
    for (const id of party) { p[id] ??= { n: 0, w: 0 }; p[id].n++; if (win) p[id].w++; }
  }
  const rates = Object.entries(p).map(([id, v]) => [id, v.w / v.n]).sort((a, b) => b[1] - a[1]);
  return { mean: w / n, rates, gap: rates[0][1] - rates[rates.length - 1][1] };
}
function fitBoss(stage) {
  const g = GOAL[stage.chapter];
  const target = (g[0] + g[1]) / 2;
  const aff = (FIT.boss[stage.id] ||= {});
  const refit = () => {
    let lo = 0.05, hi = 6;
    for (let i = 0; i < 8; i++) { const mid = Math.sqrt(lo * hi); if (bossBias(stage, 1500, mid).mean > target) lo = mid; else hi = mid; }
    FIT.stage[stage.id] = Math.round(Math.sqrt(lo * hi) * 100) / 100;
  };
  for (let round = 0; round < 10; round++) {
    refit();
    const r = bossBias(stage, 6000);
    console.log(`  ${stage.id} ${round + 1}回目: 補正 ${FIT.stage[stage.id]} 全体 ${pct(r.mean)} 開き ${Math.round(r.gap * 100)}ポイント`);
    if (r.gap <= 0.11) break;
    for (const [id, v] of r.rates) aff[id] = Math.round(Math.max(0.5, Math.min(2, (aff[id] ?? 1) * (1 - (v - r.mean) * 0.7))) * 100) / 100;
  }
  for (const id of Object.keys(aff)) if (Math.abs(aff[id] - 1) < 0.02) delete aff[id]; // ほとんど変わらないものは、相性なしにする
  refit();
}
if (import.meta.url === `file://${process.argv[1]}`) {
  if (args.fit) {
    FIT.boss ||= {};
    for (const id of ids) fitBoss(STAGES.find((s) => s.id === id));
    // --json=ファイル … data/fit.js は書きかえず、合わせた分（そのステージの補正と相性）だけをファイルに出す（ステージごとに並べて回し、あとでまとめるとき用）
    if (args.json) { fs.writeFileSync(args.json, JSON.stringify({ stage: Object.fromEntries(ids.map((id) => [id, FIT.stage[id]])), boss: Object.fromEntries(ids.map((id) => [id, FIT.boss[id]])) })); process.exit(0); }
    fs.writeFileSync(new URL('../data/fit.js', import.meta.url), `// 検証機能（tools/balance.mjs --fit）が書き出す、強さの補正。手で書き換えてもよい。
// stage / trial … そのステージ・腕試しの敵の体力と攻撃にかかる倍率
// idk … そのIDKの体力と攻撃にかかる倍率
// boss … ボスとの相性。そのボス戦（昼の侵攻）でだけ、そのIDKの体力と攻撃にかかる倍率（tools/bosstest.mjs --fit が書き出す）
export const FIT = ${JSON.stringify(FIT, null, 2)};
`);
    console.log('data/fit.js に書き出しました。');
  }
  for (const id of ids) {
    const stage = STAGES.find((s) => s.id === id);
    const r = bossBias(stage, N, powers[id]);
    const g = GOAL[stage.chapter];
    console.log(`${id} ${stage.name}（${ENEMY_BY_ID[stage.boss].name}・${ENEMY_BY_ID[stage.boss].type}）${N}戦: 全体 ${pct(r.mean)}（目標 ${pct(g[0])}〜${pct(g[1])}）${r.mean < g[0] || r.mean > g[1] ? ' ← 目標の外' : ''} / IDKごとの開き ${Math.round(r.gap * 100)}ポイント${r.gap > 0.15 ? ' ← 15ポイントを超える' : ''}`);
    console.log('   ' + r.rates.map(([x, v]) => `${IDK_BY_ID[x].name} ${pct(v)}`).join(' / '));
  }
}
