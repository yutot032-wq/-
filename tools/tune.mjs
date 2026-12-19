// 調整用: 「はじめて挑むころの強さ」で勝てるか（ルールは気にしない遊び方）と、
// 「少し育てて、ルールを3つ守る遊び方」で仲間にできるかを、まとめて確かめる。
// 使い方: node tools/tune.mjs
import { Battle } from '../js/battle.js';
import { BOSSES } from '../data/bosses.js';
import { unitDef } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { SCENARIOS, run, brute } from './sim.mjs';

// はじめて挑むころの想定: [レベル, 連れていく仲間]
const FIRST = {
  zashiki: [1, ['jinmenken', 'kappa']],
  ittan: [3, ['jinmenken', 'kappa', 'zashiki']],
  jinmenken: [3, ['jinmenken', 'kappa', 'zashiki']],
  kappa: [3, ['jinmenken', 'kappa', 'zashiki']],
  hanako: [4, ['jinmenken', 'kappa', 'zashiki']],
  kuchisake: [6, ['jinmenken', 'kappa', 'zashiki', 'hanako']],
  tsuchinoko: [7, ['jinmenken', 'kappa', 'zashiki', 'hanako', 'kuchisake']],
  chupacabra: [9, ['kappa', 'zashiki', 'hanako', 'kuchisake', 'tsuchinoko']],
  bigfoot: [11, ['kappa', 'zashiki', 'hanako', 'tsuchinoko', 'chupacabra']],
  nessie: [14, ['kappa', 'zashiki', 'hanako', 'chupacabra', 'bigfoot']],
};
function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function party(level, ids) {
  const st = { yokai: {} };
  ids.forEach((id) => { st.yokai[id] = { count: 1, level, form: level >= 10 ? 2 : 1 }; });
  return ids.map((id) => unitDef(st, id));
}
function first(id, seed, carHp, startersOnly = false) {
  const [lv0, ids0] = FIRST[id];
  const ids = startersOnly ? ['jinmenken', 'kappa', 'zashiki'].filter((y) => y !== 'zashiki' || id !== 'zashiki') : ids0;
  const level = Math.max(1, lv0 + Number(process.env.OFFSET || 0));
  const b = new Battle({ stage: BOSSES[id], bossId: id, party: party(level, ids), items: [], rng: seeded(seed), carHp });
  let n = 0;
  while (!b.result && b.time < 900) {
    b.update(1 / 30);
    if (n++ % 6 === 0) {
      if (b.choice) b.answerChoice(0);
      if (b.canKnock()) b.call();
      brute(b);
    }
  }
  return b;
}
const N = 10;
console.log('ボス        はじめて(Lv) 勝率  平均秒 | 仲間化(Lv) 勝率 仲間率 平均秒 | 最初の3体だけで勝てる割合');
for (const id of Object.keys(FIRST)) {
  let w = 0, t = 0, w2 = 0, f2 = 0, t2 = 0, w3 = 0;
  for (let s = 1; s <= N; s++) {
    const b = first(id, s, CONFIG.car.baseHp);
    if (b.result === 'win') w++;
    t += b.time;
    if (first(id, s, CONFIG.car.baseHp, true).result === 'win') w3++;
    const c = run(id, { seed: s });
    if (c.result === 'win') w2++;
    if (c.befriend) f2++;
    t2 += c.time;
  }
  console.log(id.padEnd(11), `Lv${FIRST[id][0]}`.padEnd(11), `${w}/${N}`.padEnd(6), String(Math.round(t / N)).padEnd(6), '|', `Lv${SCENARIOS[id].level}`.padEnd(9), `${w2}/${N}`.padEnd(5), `${f2}/${N}`.padEnd(6), String(Math.round(t2 / N)).padEnd(6), '|', `${w3}/${N}`);
}
