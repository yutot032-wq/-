// 追加仕様02の確認: スーツゾンビの復活と、精霊の最後の一撃が、ハメや詰みの原因にならないか（開発用）。
// 使い方: node tools/new5test.mjs
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG, levelMul } from '../data/config.js';
import { IDKS } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { STAGES } from '../data/stages.js';
import { autoPlay, carAt, seeded } from './sim.mjs';

const R = CONFIG.rules;
const unit = (id, level = 34, form = 3) => buildUnit(id, { count: 1, level, form });
let bad = 0;
const check = (ok, label) => { console.log(`${ok ? 'OK ' : 'NG '} ${label}`); if (!ok) bad++; };

// ---- 1. 復活の決まり（1体を直接動かして確かめる） ----
{
  const b = new Battle({ mode: 'invasion', stage: STAGES[20], party: [unit('suit_gaikotsu'), unit('kappa')], car: carAt(34), rng: seeded(3), headless: true });
  b.energy = 9999;
  b.deploy('suit_gaikotsu');
  const u = b.units.find((x) => x.defId === 'suit_gaikotsu');
  const foe = b.makeEnemy({ id: 'x', name: 'x', hp: 99999, atk: 1, interval: 1, range: 'near', speed: 'normal', size: 'normal', role: 'power' });
  b.units.push(foe);
  u.x = 600; // 朧車から離れた所で試す
  b.damage(u, 1e9, foe);
  check(u.alive && u.down > 0 && b.allyDeaths === 0, `倒れても場に残り、倒された数に数えない（倒れている残り ${u.down}秒）`);
  check(!b.canTarget(foe, u), '倒れている間は、敵に狙われない（壁にならない）');
  check(b.stun(u, 3, 'flinch') === false && b.heal(u, 100) === 0 && b.damage(u, 100, foe) === 0, '倒れている間は、足止め・回復・ダメージを受けない');
  foe.x = u.x + 30; const x0 = foe.x;
  for (let i = 0; i < 16; i++) b.update(1 / 8); // 2秒
  check(foe.x < x0 - 40, `敵は倒れている上を素通りする（${Math.round(x0 - foe.x)}px 進んだ）`);
  let t = 0; while (u.down > 0 && t < 20) { b.update(1 / 8); t += 1 / 8; }
  check(Math.abs(t - 8) < 0.3 + 2 && u.hp === u.maxHp, `10秒後に全回復して立ち上がる（体力 ${u.hp}/${u.maxHp}）`);
  b.damage(u, 1e9, foe);
  check(!u.alive && b.allyDeaths === 1, '2回目は、そのまま倒れる（復活は1回の出撃につき一度だけ。倒された数は1）');
}
// 踏みとどまり（第1・第2形態）
{
  const b = new Battle({ mode: 'invasion', stage: STAGES[5], party: [unit('suit_gaikotsu', 12, 2)], car: carAt(12), rng: seeded(3), headless: true });
  b.energy = 9999; b.deploy('suit_gaikotsu');
  const u = b.units[0]; const foe = b.makeEnemy({ id: 'x', name: 'x', hp: 1, atk: 1, interval: 1, range: 'near', speed: 'normal', size: 'normal', role: 'power' });
  b.damage(u, 1e9, foe);
  check(u.alive && Math.abs(u.hp / u.maxHp - 0.4) < 0.01, `第2形態は体力4割で踏みとどまる（${u.hp}/${u.maxHp}）`);
  b.damage(u, 1e9, foe);
  check(!u.alive, '踏みとどまるのは一度だけ');
}
// ---- 2. 最後の一撃の決まり ----
{
  let stunN = 0, knockN = 0, chained = 0;
  const one = seeded(12345); // 200回を1本の乱数で回す
  for (let seed = 1; seed <= 200; seed++) {
    const b = new Battle({ mode: 'invasion', stage: STAGES[20], party: [unit('nekoinu')], car: carAt(34), rng: one, headless: true });
    b.energy = 9999; b.deploy('nekoinu');
    const u = b.units[0];
    const foe = b.makeEnemy({ id: 'x', name: 'x', hp: 99999, atk: 1, interval: 1, range: 'near', speed: 'normal', size: 'normal', role: 'power' });
    foe.x = u.x + 60; b.units.push(foe);
    const x0 = foe.x;
    b.damage(u, 1e9, foe);
    if (foe.stun > 0) stunN++; else if (foe.x !== x0) knockN++;
    // 続けてもう1体の最後の一撃を受けても、5秒の決まりで効かない
    const before = { stun: foe.stun, x: foe.x };
    b.cooldowns = {}; b.deploy('nekoinu');
    const u2 = b.units.find((x) => x.alive && x.defId === 'nekoinu');
    if (u2) { u2.x = u.x; b.damage(u2, 1e9, foe); if (foe.stun > before.stun + 0.01 || foe.x !== before.x) chained++; }
  }
  check(stunN > 70 && knockN > 70, `足止めと吹き飛ばしは半々（200回中 足止め ${stunN} / 吹き飛ばし ${knockN}）`);
  check(chained === 0, `続けて受けても、足止め・吹き飛ばしは重ならない（重なった回数 ${chained}）`);
}
// ---- 3. 第3形態どうしで、第4〜5章と後半の腕試しを回す（ハメ・詰み・ボスの止まりっぱなしを数える） ----
{
  const pool = IDKS.map((y) => y.id);
  const targets = [
    ...STAGES.filter((s) => s.chapter >= 4).map((s) => ({ kind: 'invasion', id: s.id, stage: s, level: s.level })),
    ...['bigfoot', 'nessie', 'nekoinu', 'yumeotoko'].map((id) => ({ kind: 'trial', id, stage: TRIALS[id], level: TRIALS[id].level })),
  ];
  for (const must of [['suit_gaikotsu'], ['nekoinu'], ['suit_gaikotsu', 'nekoinu', 'yumeotoko'], []]) {
    let n = 0, win = 0, hame = 0, stuck = 0, loseDown = 0, maxStunRatio = 0;
    for (const t of targets) for (let seed = 1; seed <= 30; seed++) {
      const rng = seeded(seed * 97 + t.id.length);
      const rest = pool.filter((id) => !must.includes(id)).sort(() => rng() - 0.5).slice(0, 5 - must.length);
      const level = Math.max(34, t.level);
      const b = new Battle({ mode: t.kind, stage: t.stage, bossId: t.kind === 'trial' ? t.id : null, party: [...must, ...rest].map((id) => unit(id, level, 3)), car: carAt(level), rng, headless: true, power: undefined });
      b.scale *= levelMul(level) / levelMul(t.level); // 敵も同じレベルまで上げる（こちらだけが強い状態にしない）
      let steps = 0, bossT = 0, bossStun = 0;
      while (!b.result && b.time < 480 && steps < 8000) {
        if (b.choice) b.answerChoice(0);
        b.update(1 / 8);
        if (steps % 2 === 0) autoPlay(b, rng);
        if (b.bossActive()) { bossT += 1 / 8; if (b.boss.stun > 0) bossStun += 1 / 8; }
        steps++;
      }
      n++;
      if (!b.result) stuck++;
      if (b.result === 'win') { win++; if (b.stats.enemyAttacks === 0) hame++; }
      if (b.result === 'lose' && b.units.some((u) => u.side === 'ally' && u.down > 0)) loseDown++;
      if (bossT > 10) maxStunRatio = Math.max(maxStunRatio, bossStun / bossT);
    }
    const name = must.length ? must.join('+') + ' を必ず入れる' : '指定なし（比べる用）';
    console.log(`   ${name}: ${n}戦 勝ち ${Math.round(win / n * 100)}% / ハメ ${hame} / 決着がつかない ${stuck} / 復活待ちの間に朧車が落ちた負け ${loseDown} / ボスが止まっていた時間の割合（最大） ${Math.round(maxStunRatio * 100)}%`);
    if (must.length) check(hame === 0 && stuck === 0 && maxStunRatio < 0.5, `${name}: ハメ0・決着がつかない戦い0・ボスが半分以上止まることがない`);
  }
}
console.log(bad ? `問題 ${bad}件` : 'すべて OK');
