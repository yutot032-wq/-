// 追加仕様07「特に確かめること」5つ（開発用）。使い方: node tools/new07test.mjs [--n=300] [--only=1,2,3,4,5]
// 1 毒: ボスへのダメージのうち毒の割合、ポンダだけで勝てるステージ（0が目標）
// 2 連れ去りの重ねがけ: 宇宙人×2＋天狗＋ビッグフットで、敵が一度も攻撃できずに終わる戦闘（0が目標）
// 3 漆黒ライオンの第4形態: 同じコスト帯（高コスト）との採用時勝率の差（+10ポイント未満）、溜めを止められたときの弱り
// 4 クリティカル人魚の第4形態: 回復は人魚自身の超ダメージでだけ起きる。超ダメージ持ちと組んでも、倒されない編成にならない
// 5 バニーマン: 出撃1回あたりの生きていた時間と与えたダメージを、同じくらいのコストの速攻と比べる
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID, COST_BANDS } from '../data/idk.js';
import { STAGES, nightStage } from '../data/stages.js';
import { TRIALS } from '../data/trials.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 300);
const only = args.only ? String(args.only).split(',').map(Number) : [1, 2, 3, 4, 5];
const pct = (x) => `${Math.round(x * 100)}%`;
const problems = [];
const check = (ok, text) => { console.log(`${ok ? 'OK ' : 'NG '} ${text}`); if (!ok) problems.push(text); };
const unit = (id, level, form) => buildUnit(id, { count: 1, level, form: Math.min(form, IDK_BY_ID[id].forms.length) }, false);
const TOPCAR = CONFIG.car.levels[CONFIG.car.levels.length - 1];
const NIGHT = STAGES.filter((s) => !s.special).map(nightStage); // 深夜の侵攻（第4形態・レベル45・朧車は最大で挑む。tools/form4test.mjs と同じ）
function fight({ stage, mode = 'invasion', bossId = null, party, seed, level = stage.level, watch = null, play = autoPlay, car = null }) {
  const r = seeded(seed * 31 + 7);
  const b = new Battle({ mode, stage, bossId, party, items: [], car: car || carAt(level), rng: r, headless: true, night: false });
  let t = 0;
  while (!b.result && b.time < 480 && t < 8000) { b.update(1 / 8); if (t % 2 === 0) play(b, r); if (watch) watch(b); t++; }
  return b;
}
const dayStages = STAGES.filter((s) => !s.special);

if (only.includes(1)) {
  console.log('\n## 1. 毒');
  // ボスへのダメージのうち、毒の割合（ポンダ第4形態を入れた編成。ボスのいるステージ）
  for (const noKill of [false, true]) {
    CONFIG.rules.poison.noKill = noKill;
    let boss = 0, pois = 0, w = 0, n = 0, all = 0, allP = 0;
    for (const stage of dayStages.filter((s) => s.boss && s.chapter >= 3)) for (let i = 0; i < Math.round(N / 3); i++) {
      const party = ['ponda', 'hanako', 'kuchisake', 'zashiki', 'chupacabra'].map((id) => unit(id, stage.level, id === 'ponda' ? 4 : formAt(stage.level)));
      const b = fight({ stage, party, seed: i });
      boss += b.stats.bossDmg; pois += b.stats.bossPoison; allP += b.stats.poison; n++; if (b.result === 'win') w++;
      for (const u of b.units) all += 0;
    }
    console.log(`毒だけでは倒れない設定=${noKill ? 'あり' : 'なし'}: 勝率 ${pct(w / n)}（${n}戦）/ ボスへのダメージのうち毒 ${pct(pois / Math.max(1, boss))}`);
    if (!noKill) check(pois / Math.max(1, boss) < 0.25, `ボスへのダメージのうち、毒は4分の1未満（${pct(pois / Math.max(1, boss))}）`);
  }
  CONFIG.rules.poison.noKill = false;
  // ポンダだけを出し続けて勝てるステージ・腕試し（その場所の適正レベル・適正の形態と、第4形態の両方）
  for (const form of ['適正', 4]) {
    const wins = [];
    for (const stage of dayStages) { let w = 0; for (let i = 0; i < 8; i++) if (fight({ stage, party: [unit('ponda', stage.level, form === 4 ? 4 : formAt(stage.level))], seed: i }).result === 'win') w++; if (w) wins.push(`${stage.id} ${w}/8`); }
    for (const [id, T] of Object.entries(TRIALS)) { let w = 0; for (let i = 0; i < 8; i++) if (fight({ stage: T, mode: 'trial', bossId: id, party: [unit('ponda', T.level, form === 4 ? 4 : formAt(T.level))], seed: i }).result === 'win') w++; if (w) wins.push(`腕試し${IDK_BY_ID[id].name} ${w}/8`); }
    if (form === 4) console.log(`（参考）第4形態のポンダだけで勝てる所: ${wins.length ? wins.join(' / ') : 'なし'}`);
    else check(wins.length === 0, `ポンダだけを出し続けて勝てるステージ・腕試しは無い${wins.length ? '（' + wins.join(' / ') + '）' : ''}`);
  }
}

if (only.includes(2)) {
  console.log('\n## 2. 連れ去りの重ねがけ（宇宙人×2・天狗・ビッグフット）');
  let hame = 0, n = 0, w = 0, abd = 0;
  const sets = [['alien', 'tengu', 'bigfoot'], ['alien', 'tengu', 'bigfoot', 'yumeotoko', 'tsuchigumo'], ['alien', 'tengu', 'bigfoot', 'kuchisake', 'yukionna'], ['alien', 'tengu', 'bigfoot', 'mothman', 'ittan']];
  const play = (bt, r) => { if (bt.allyCount('alien') < 2) bt.deploy('alien'); autoPlay(bt, r); }; // 宇宙人を2体そろえることを優先して出す（そのあとは、ふつうの遊び方）
  const by = {};
  const tally = (key, b) => { const t = (by[key] ||= { n: 0, w: 0, h: 0 }); t.n++; n++; if (b.result === 'win') { t.w++; w++; if (b.stats.enemyAttacks === 0) { t.h++; hame++; } } };
  // 昼の侵攻（適正レベル。第2形態から連れ去りがある）と、深夜の侵攻（第4形態・レベル45）
  for (const stage of dayStages.filter((s) => s.chapter >= 2)) for (const set of sets) for (let i = 0; i < Math.max(2, Math.round(N / 25)); i++) {
    const form = Math.max(2, formAt(stage.level));
    tally('昼・適正', fight({ stage, party: set.map((id) => unit(id, stage.level, form)), seed: i, play }));
  }
  for (const stage of NIGHT) for (const set of sets) for (let i = 0; i < Math.max(2, Math.round(N / 25)); i++) tally('深夜・第4形態', fight({ stage, party: set.map((id) => unit(id, 45, 4)), seed: i, play, car: TOPCAR }));
  for (const [k, t] of Object.entries(by)) console.log(`${k}: ${t.n}戦 勝ち ${pct(t.w / t.n)} / 敵が一度も攻撃できずに終わった勝ち ${t.h}`);
  console.log(`${n}戦 勝ち ${pct(w / n)} / 敵が一度も攻撃できずに終わった勝ち ${hame}`);
  check(hame === 0, `連れ去りを重ねても、敵が一度も攻撃できずに終わる戦闘は0（${hame} / ${n}）`);
}

if (only.includes(3)) {
  console.log('\n## 3. 漆黒ライオンの第4形態');
  // 高コスト帯の仲間を1体ずつ入れかえて、同じ相方3体（第3形態）と組ませたときの勝率（深夜の侵攻の第3〜5章・レベル45）
  const band = COST_BANDS.find((b) => b.ids.includes('lion')).ids.filter((id) => IDK_BY_ID[id].forms.length >= 4);
  const mates = ['kappa', 'hanako', 'kuchisake'];
  const stages = NIGHT.filter((s) => s.chapter >= 3);
  const rate = {};
  for (const id of band) {
    let w = 0, n = 0;
    for (const stage of stages) for (let i = 0; i < Math.max(2, Math.round(N / 15)); i++) { const b = fight({ stage, party: [id, ...mates].map((y) => unit(y, 45, y === id ? 4 : 3)), seed: i, car: TOPCAR }); n++; if (b.result === 'win') w++; }
    rate[id] = w / n;
  }
  const others = band.filter((id) => id !== 'lion');
  const mean = others.reduce((s, id) => s + rate[id], 0) / others.length;
  console.log('高コスト帯（第4形態）の勝率: ' + band.map((id) => `${IDK_BY_ID[id].name} ${pct(rate[id])}`).join(' / '));
  check(rate.lion - mean < 0.1, `漆黒ライオンの第4形態は、同じコスト帯の平均より10ポイント以上は高くない（ライオン ${pct(rate.lion)} / 平均 ${pct(mean)}）`);
  // 溜めを止められると弱いか: 同じ相手の列に、6秒ごとに足止めを当てる場合と当てない場合で、60秒間に与えたダメージを比べる
  const dmg = (interrupt) => {
    let total = 0, slams = 0;
    for (let i = 0; i < 40; i++) {
      const stage = STAGES.find((s) => s.id === '5-2');
      const b = new Battle({ mode: 'invasion', stage, party: [unit('lion', 40, 4)], items: [], car: carAt(40), rng: seeded(i + 3), headless: true, night: false });
      b.energy = 9999; b.deploy('lion'); b.spawnTimer = 9999;
      const lion = b.units.find((u) => u.defId === 'lion');
      lion.maxHp = lion.hp = 1e9;
      let next = 0, was = false;
      for (let t = 0; t < 60 * 8; t++) {
        b.spawnTimer = 9999;
        if (b.units.filter((u) => u.side === 'enemy' && u.alive).length < 4) { const e = b.makeEnemy({ ...ENEMY_BY_ID.heishi, hp: 99999, atk: 1 }); e.x = lion.x + 60 + b.rng() * 80; b.units.push(e); }
        if (interrupt && lion.charging && b.time >= next && b.stun(lion, 1, 'flinch')) next = b.time + 6; // 溜めているところを止める（耐性5秒の決まりはそのまま）
        if (was && !lion.charging && lion.stun <= 0) slams++;
        was = lion.charging;
        b.update(1 / 8);
      }
      total += lion.dealt || 0;
    }
    return { total: total / 40, slams: slams / 40 };
  };
  const free = dmg(false), cut = dmg(true);
  console.log(`60秒間に与えたダメージ: 止められない ${Math.round(free.total)}（大技 ${free.slams.toFixed(1)}回）/ 溜めを止められる ${Math.round(cut.total)}（大技 ${cut.slams.toFixed(1)}回）`);
  check(cut.total < free.total * 0.8, `溜めを止められると、与えるダメージが2割以上へる（${pct(cut.total / free.total)}）`);
}

if (only.includes(4)) {
  console.log('\n## 4. クリティカル人魚の第4形態の回復');
  const stages = NIGHT.filter((s) => s.chapter >= 2);
  const run = (party, forms, tweak) => {
    let w = 0, n = 0, deaths = 0, heals = 0;
    for (const stage of stages) for (let i = 0; i < Math.max(2, Math.round(N / 20)); i++) {
      const ps = party.map((id, k) => unit(id, 45, forms[k]));
      if (tweak) tweak(ps);
      const b = fight({ stage, party: ps, seed: i, car: TOPCAR });
      n++; if (b.result === 'win') w++; deaths += b.allyDeaths; heals += b.stats.critHeals;
    }
    return { win: w / n, deaths: deaths / n, heals: heals / n, n };
  };
  const crew = ['ningyo', 'akachibi', 'yokaiz', 'hand', 'happy'];
  const f4 = run(crew, [4, 4, 4, 4, 4]);
  const f3 = run(crew, [3, 4, 4, 4, 4]);
  const noCrit = run(crew, [4, 4, 4, 4, 4], (ps) => { ps[0] = { ...ps[0], ability: { ...ps[0].ability, crit: { chance: 0, heal: 0.04 } } }; });
  console.log(`超ダメージ持ち4体と（全員第4形態）: 勝率 ${pct(f4.win)} / 1戦あたり倒された仲間 ${f4.deaths.toFixed(1)}体 / 回復が起きた回数 ${f4.heals.toFixed(1)}回（${f4.n}戦）`);
  console.log(`人魚だけ第3形態（回復なし）: 勝率 ${pct(f3.win)} / 倒された仲間 ${f3.deaths.toFixed(1)}体`);
  check(noCrit.heals === 0, `人魚自身の超ダメージが出なければ、ほかの仲間の超ダメージでは回復は起きない（${noCrit.heals}回）`);
  check(f4.deaths >= 1, `超ダメージ持ちと組んでも、仲間は倒される（1戦あたり ${f4.deaths.toFixed(1)}体）`);
  check(f4.win - f3.win < 0.1, `回復があっても、勝率は10ポイント以上は上がらない（第4 ${pct(f4.win)} / 第3 ${pct(f3.win)}）`);
}

if (only.includes(5)) {
  console.log('\n## 5. バニーマンが、背後に降りてすぐ倒されるだけにならないか');
  const ids = ['bunnyman', 'kuchisake', 'akachibi', 'turbo_baba', 'ittan'];
  const rec = Object.fromEntries(ids.map((id) => [id, { life: 0, dealt: 0, n: 0 }]));
  for (const stage of dayStages.filter((s) => s.chapter >= 2 && s.chapter <= 4)) for (let i = 0; i < Math.round(N / 15); i++) {
    const seen = new Map();
    fight({ stage, party: ids.map((id) => unit(id, stage.level, formAt(stage.level))), seed: i, watch: (b) => { for (const u of b.units) if (u.side === 'ally') seen.set(u.uid, u); } });
    for (const u of seen.values()) { if (u.alive) continue; const r = rec[u.defId]; r.life += u.age; r.dealt += u.dealt || 0; r.n++; }
  }
  const row = (id) => { const r = rec[id]; return { life: r.life / Math.max(1, r.n), dealt: r.dealt / Math.max(1, r.n) / IDK_BY_ID[id].cost }; };
  console.log(ids.map((id) => `${IDK_BY_ID[id].name}: 生きていた時間 ${row(id).life.toFixed(1)}秒 / 霊力1あたりのダメージ ${row(id).dealt.toFixed(2)}（${rec[id].n}回）`).join('\n'));
  const others = ids.slice(1).map(row);
  const meanLife = others.reduce((s, r) => s + r.life, 0) / others.length;
  const meanDealt = others.reduce((s, r) => s + r.dealt, 0) / others.length;
  check(row('bunnyman').life >= meanLife * 0.6, `バニーマンの生きていた時間は、ほかの速攻の6割以上（${row('bunnyman').life.toFixed(1)}秒 / 平均 ${meanLife.toFixed(1)}秒）`);
  check(row('bunnyman').dealt >= meanDealt * 0.7, `バニーマンの霊力1あたりのダメージは、ほかの速攻の7割以上（${row('bunnyman').dealt.toFixed(2)} / 平均 ${meanDealt.toFixed(2)}）`);
}
console.log(problems.length ? `\n問題 ${problems.length}件:\n- ${problems.join('\n- ')}` : '\nすべて OK');
