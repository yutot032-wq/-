// 特別ステージ「狂った荒野」の難しさの確認（追加仕様06）。
// 目安: 第3形態までの編成で勝率15〜25%、第4形態を含む編成で40〜55%。
// 使い方: node tools/wildtest.mjs [--n=300] [--power=2.5]（--power で、敵の強さの倍率をその場だけ変えて試す。決まった値は data/stages.js の WILD_POWER に書く）
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { IDKS, IDK_BY_ID } from '../data/idk.js';
import { STAGE_BY_ID } from '../data/stages.js';
import { autoPlay, carAt, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 300);
const base = STAGE_BY_ID.wild;
const stage = args.power ? { ...base, powerMul: Number(args.power) } : base;
const all = IDKS.map((y) => y.id);
function run(label, formOf) {
  const rng = seeded(4242);
  let w = 0, h = 0, t = 0;
  const rec = {};
  for (let i = 0; i < N; i++) {
    const ids = [...all].sort(() => rng() - 0.5).slice(0, 5);
    const party = ids.map((id) => buildUnit(id, { count: 11, level: 50, form: formOf(id, rng) })); // 重なりは上限まで（第4形態は、進化のときに上限ぶんが残る。第3形態も同じ条件で比べる）
    const b = new Battle({ mode: 'invasion', stage, party, items: [], car: carAt(50), rng: seeded(i * 53 + 9), headless: true });
    let n = 0;
    while (!b.result && b.time < 480 && n < 8000) { b.update(1 / 8); if (n % 2 === 0) autoPlay(b, rng); n++; }
    const win = b.result === 'win';
    if (win) w++;
    if (win && b.stats.enemyAttacks === 0) h++;
    t += b.time;
    for (const id of ids) { (rec[id] ||= { n: 0, w: 0 }).n++; if (win) rec[id].w++; }
  }
  const top = Object.entries(rec).sort((a, c) => c[1].w / c[1].n - a[1].w / a[1].n).slice(0, 4).map(([id, r]) => `${IDK_BY_ID[id].name} ${Math.round((r.w / r.n) * 100)}%`).join(' / ');
  console.log(`${label}: 勝率 ${Math.round((w / N) * 100)}%（${N}戦・平均 ${Math.round(t / N)}秒・ハメ ${h}）　採用時勝率の上位: ${top}`);
  return w / N;
}
console.log(`# 特別ステージ「${base.name}」（Lv${base.level}・敵の強さ ×${stage.powerMul}）`);
const a = run('第3形態までの編成（全員 第3形態 Lv50・重なり上限）', () => 3);
// ハッピーは、このステージを落とすまで第4形態になれないので、第3形態のまま
const mix = run('第4形態を含む編成（半分ほどが第4形態）', (id, rng) => (id !== 'happy' && rng() < 0.5 ? 4 : 3));
run('（参考）全員が第4形態', (id) => (id === 'happy' ? 3 : 4));
const okA = a >= 0.15 && a <= 0.25, okB = mix >= 0.4 && mix <= 0.55;
console.log(`${okA ? 'OK ' : 'NG '} 第3形態までの編成で15〜25%`);
console.log(`${okB ? 'OK ' : 'NG '} 第4形態を含む編成で40〜55%`);
process.exit(okA && okB ? 0 : 1);
