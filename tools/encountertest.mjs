// 遭遇の演出の割合の確認（開発用）。うわさをたくさん作り、演出ごとに「その中身が何だったか」の割合を出す。
// 使い方: node tools/encountertest.mjs [--n=400000]
// 見るところ: どの段階でも、強い演出のほうが「本物（色違いをふくむ）」の割合が高いこと。金色の影は、色違いが100%であること。
import { CONFIG } from '../data/config.js';
import { SHINY, ENCOUNTER } from '../data/shiny.js';
import { pickStaging } from '../js/encounter.js';
import { seeded } from './sim.mjs';
const N = Number((process.argv.find((a) => a.startsWith('--n=')) || '--n=400000').slice(4));
const rng = seeded(20261225);
const creds = Object.entries(CONFIG.rumor.credWeights).map(([c, w]) => ({ c: Number(c), w }));
const total = creds.reduce((s, e) => s + e.w, 0);
const cnt = {};
const add = (key, kind) => { cnt[key] ||= { n: 0, shiny: 0, real: 0, ambush: 0, nothing: 0 }; cnt[key].n++; cnt[key][kind]++; };
let shinyN = 0;
for (let i = 0; i < N; i++) {
  // うわさの作り方は js/progress.js の makeRumor と同じ（信憑度 → 本物か → 待ち伏せか → 色違いか）
  let r = rng() * total, cred = 3;
  for (const e of creds) { r -= e.w; if (r <= 0) { cred = e.c; break; } }
  let truth = 'real';
  if (rng() > CONFIG.rumor.realChance[cred]) truth = rng() < CONFIG.rumor.ambushChance ? 'ambush' : 'nothing';
  const shiny = truth === 'real' && rng() < SHINY.chance;
  if (shiny) shinyN++;
  const s = pickStaging({ truth, shiny }, rng);
  add(s.kehai ? '気配: 強い' : '気配: ふつう', s.kind);
  add(s.oto ? '物音: 強い' : '物音: ふつう', s.kind);
  add(s.gold ? '影: 金色' : s.kage ? '影: 大きい' : '影: ふつう', s.kind);
}
const pct = (x) => `${(x * 100).toFixed(1)}%`;
console.log(`# 遭遇の演出の割合（うわさ ${N}件。色違いは ${shinyN}件 = ${pct(shinyN / N)}、決めた確率は ${pct(SHINY.chance)}）`);
console.log('強い演出が出る確率（決めた表）: ' + JSON.stringify(ENCOUNTER.strong));
console.log('| 演出 | 出た割合 | 本物（色違いをふくむ） | うち色違い | 待ち伏せ | 何も出ない |');
console.log('|---|---|---|---|---|---|');
for (const k of ['気配: ふつう', '気配: 強い', '物音: ふつう', '物音: 強い', '影: ふつう', '影: 大きい', '影: 金色']) {
  const c = cnt[k] || { n: 0, shiny: 0, real: 0, ambush: 0, nothing: 0 };
  console.log(`| ${k} | ${pct(c.n / N)} | ${pct((c.real + c.shiny) / (c.n || 1))} | ${pct(c.shiny / (c.n || 1))} | ${pct(c.ambush / (c.n || 1))} | ${pct(c.nothing / (c.n || 1))} |`);
}
const ok = (a, b) => (cnt[a].real + cnt[a].shiny) / cnt[a].n > (cnt[b].real + cnt[b].shiny) / cnt[b].n;
console.log(`強い演出ほど本物の割合が高い: 気配 ${ok('気配: 強い', '気配: ふつう')} / 物音 ${ok('物音: 強い', '物音: ふつう')} / 影 ${ok('影: 大きい', '影: ふつう')}　金色の影は色違いだけ: ${cnt['影: 金色'].shiny === cnt['影: 金色'].n}`);
console.log('（何も出ないうわさは、物音か影の段階で終わるので、その先の演出は画面には出ない）');
