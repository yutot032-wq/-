// 追加仕様08（P6-3）の検証: 戦闘の長さ、場の上限に張りついた時間、提灯の灯し方、1種類だけの編成。
// 使い方: node tools/bigtest.mjs [--chapter=3] [--n=40] [--json=ファイル]
//   適正な編成（その章までの仲間から無作為に3〜5体、適正レベル、朧車はその章までに上げられる段階の半分）で、ふつうの遊び方。
import fs from 'node:fs';
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { STAGES } from '../data/stages.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 40);
const stages = STAGES.filter((s) => !s.special && (!args.chapter || s.chapter === Number(args.chapter)));
const pct = (x) => `${Math.round(x * 100)}%`;
function fight(stage, ids, seed, opts = {}) {
  const r = seeded(seed * 31 + 7);
  const b = new Battle({ mode: 'invasion', stage, party: ids.map((id) => buildUnit(id, { count: 1, level: stage.level, form: formAt(stage.level) }, false)), items: [], car: carAt(stage.level), rng: r, headless: true, night: false });
  let t = 0;
  while (!b.result && b.time < 480 && t < 8000) { b.update(1 / 8); if (t % 2 === 0) autoPlay(b, r, opts); t++; }
  return b;
}
const out = [];
for (const stage of stages) {
  const pool = IDKS.filter((y) => Math.min(5, y.rumorChapter) <= stage.chapter).map((y) => y.id);
  const rng = seeded(stage.id.length * 7919 + stage.level);
  const parties = [];
  for (let i = 0; i < N; i++) { const k = 3 + Math.floor(rng() * 3); parties.push([...pool].sort(() => rng() - 0.5).slice(0, Math.min(k, pool.length))); }
  const run = (opts) => { let w = 0, time = 0, full = 0, idle = 0; parties.forEach((p, i) => { const b = fight(stage, p, i, opts); if (b.result === 'win') w++; time += b.time; full += b.fullTime / Math.max(1, b.time); }); return { win: w / N, time: time / N, full: full / N }; };
  const normal = run({});
  const none = run({ lantern: 'none' });
  const first = run({ lantern: 'first' });
  // 1種類だけの編成（その章までの仲間を1種類ずつ。各6戦）
  const mono = [];
  for (const id of pool) { let w = 0; for (let i = 0; i < 6; i++) if (fight(stage, [id], i + 100).result === 'win') w++; mono.push([id, w / 6]); }
  // 何も出撃しない
  const idleB = (() => { const r = seeded(5); const b = new Battle({ mode: 'invasion', stage, party: pool.slice(0, 3).map((id) => buildUnit(id, { count: 1, level: stage.level, form: 1 }, false)), items: [], car: carAt(stage.level), rng: r, headless: true, night: false }); let t = 0; while (!b.result && b.time < 480 && t < 8000) { b.update(1 / 8); t++; } return b.result; })();
  const best = mono.reduce((a, c) => (c[1] > a[1] ? c : a), ['', 0]);
  const row = { id: stage.id, name: stage.name, win: normal.win, time: normal.time, full: normal.full, none: none.win, first: first.win, monoBest: best, monoOver: mono.filter((m) => m[1] >= 0.5).map((m) => m[0]), monoMean: mono.reduce((s, m) => s + m[1], 0) / mono.length, idle: idleB };
  out.push(row);
  console.log(`${stage.id} ${stage.name}: 勝率 ${pct(row.win)} / 長さ ${Math.round(row.time)}秒 / 上限に張りつき ${pct(row.full)} / 提灯なし ${pct(row.none)}・最初に灯し切る ${pct(row.first)} / 1種類だけ: 平均 ${pct(row.monoMean)}・最高 ${IDK_BY_ID[best[0]]?.name} ${pct(best[1])}・5割以上 ${row.monoOver.length}種類 / 放置 ${row.idle}`);
}
if (args.json) fs.writeFileSync(args.json, JSON.stringify(out));
