import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { STAGES } from '../data/stages.js';
import { TRIALS } from '../data/trials.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';
const NEW = ['bunnyman', 'ponda', 'ningyo', 'alien', 'lion'];
const stage = STAGES.find((s) => s.id === '4-3');
for (const id of NEW) for (const form of [1, 2, 3, 4]) {
  let w = 0, n = 40;
  for (let i = 0; i < n; i++) {
    const r = seeded(i * 31 + 7);
    const party = [id, 'kappa', 'hanako', 'jinmenken'].map((y) => buildUnit(y, { count: 1, level: stage.level, form: y === id ? form : formAt(stage.level) }, false));
    const b = new Battle({ mode: 'invasion', stage, party, items: [], car: carAt(stage.level), rng: r, headless: true, night: false });
    let t = 0; while (!b.result && b.time < 480 && t < 8000) { b.update(1 / 8); if (t % 2 === 0) autoPlay(b, r); t++; }
    if (b.result === 'win') w++;
  }
  console.log(id, 'form', form, 'win', w + '/' + n);
}
for (const id of NEW) {
  let w = 0, n = 40;
  for (let i = 0; i < n; i++) {
    const r = seeded(i * 17 + 3); const T = TRIALS[id];
    const party = ['kappa', 'hanako', 'jinmenken', 'kuchisake', 'ittan'].map((y) => buildUnit(y, { count: 1, level: T.level, form: formAt(T.level) }, false));
    const b = new Battle({ mode: 'trial', stage: T, bossId: id, party, items: [], car: carAt(T.level), rng: r, headless: true, night: false });
    let t = 0; while (!b.result && b.time < 480 && t < 8000) { b.update(1 / 8); if (t % 2 === 0) autoPlay(b, r); t++; }
    if (b.result === 'win') w++;
  }
  console.log('trial', id, 'win', w + '/' + n);
}
