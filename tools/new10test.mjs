// 追加仕様05の「特に確かめること」4つ（開発用）。使い方: node tools/new10test.mjs [--n=40]
//  1. 足止めと鈍足を重ねた編成（メガ・雪女・妖怪っず・夢の男・ハンド・一反木綿）で、敵が一度も攻撃できずに終わる戦闘が0
//  2. 加速を使った編成（メガ＋速攻役）が、同じコスト帯のほかの壁役にかえた編成より、勝率で10ポイント以上高くならない
//  3. 超ダメージで、ボスが極端に早く倒れない（超ダメージあり・なしで、ボスが場にいた時間をくらべる）
//  4. 新キャラ1種類だけで勝てるステージ（node tools/balance.mjs --solo で数える。ここでは新キャラぶんだけ手早く数える）
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { STAGES } from '../data/stages.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 40);
const NEW = ['akachibi', 'sky_fish', 'yokaiz', 'yukionna', 'hand', 'doll', 'yeti', 'tengu', 'mothman', 'mega'];
let bad = 0;
const check = (ok, label) => { console.log(`${ok ? 'OK ' : 'NG '} ${label}`); if (!ok) bad++; };
const targets = [
  ...STAGES.map((s) => ({ kind: 'invasion', id: s.id, name: `${s.id} ${s.name}`, stage: s, level: s.level, chapter: s.chapter })),
  ...Object.entries(TRIALS).map(([id, t]) => ({ kind: 'trial', id, name: `腕試し ${IDK_BY_ID[id].name}`, stage: t, level: t.level, chapter: 9 })),
];
// （2. は、相手の適正レベルのまま、形態だけをそろえてくらべる）
// form を指定しなければ、レベルに合った形態。level を指定しなければ、相手の適正レベル
function fight(t, ids, seed, { form, level, noCrit = false } = {}) {
  const lv = level || t.level;
  const rng = seeded(seed);
  const saved = { ...CONFIG.rules.crit };
  if (noCrit) { CONFIG.rules.crit.mul = 1; CONFIG.rules.crit.bossMul = 1; }
  const b = new Battle({ mode: t.kind, stage: t.stage, bossId: t.kind === 'trial' ? t.id : null,
    party: ids.map((id) => buildUnit(id, { count: 1, level: lv, form: form || formAt(lv) })), items: [], car: carAt(lv), rng, headless: true });
  let n = 0, bossT = 0;
  while (!b.result && b.time < 480 && n < 8000) {
    if (b.choice) b.answerChoice(Math.floor(rng() * b.choice.options.length));
    b.update(1 / 8);
    if (n % 2 === 0) autoPlay(b, rng);
    if (b.boss && b.boss.alive) bossT += 1 / 8;
    n++;
  }
  Object.assign(CONFIG.rules.crit, saved);
  return { b, bossT };
}

// ---- 1. 足止め＋鈍足を重ねた編成 ----
{
  const LOCK = ['mega', 'yukionna', 'yokaiz', 'yumeotoko', 'hand', 'ittan'];
  const parties = LOCK.map((skip) => LOCK.filter((id) => id !== skip)); // 6体から5体をえらぶ、6とおり
  let total = 0, hame = 0, wins = 0, maxStop = 0;
  for (const [label, opt] of [['適正レベル・その形態', {}], ['第4形態（いちばん強い形）で、相手の適正レベルの6割', { form: 4, ratio: 0.6 }]]) {
    let t0 = 0, h0 = 0, w0 = 0;
    for (const t of targets) {
      if (opt.form && t.level < 20) continue; // 第4形態で、序盤に行くことはない
      for (let i = 0; i < Math.max(4, Math.round(N / 6)); i++) {
        const { b } = fight(t, parties[i % parties.length], i * 17 + 3, opt.form ? { form: opt.form, level: Math.max(1, Math.round(t.level * opt.ratio)) } : {});
        t0++;
        if (b.result === 'win') { w0++; if (b.stats.enemyAttacks === 0) h0++; }
      }
    }
    console.log(`   ${label}: ${t0}戦 勝ち ${Math.round(w0 / t0 * 100)}% / 敵が一度も攻撃できなかった勝ち ${h0}`);
    total += t0; hame += h0; wins += w0;
  }
  check(hame === 0, `足止めと鈍足を重ねた編成（メガ・雪女・妖怪っず・夢の男・ハンド・一反木綿）: 敵が一度も攻撃できずに終わる戦闘 ${hame} / ${total}`);
}

// ---- 2. 加速を使った編成（メガ＋速攻役）----
{
  const FAST = ['jinmenken', 'kuchisake', 'ittan', 'turbo_baba', 'akachibi', 'sky_fish'];
  const WALLS = ['yeti', 'bigfoot', 'suit_gaikotsu']; // くらべる相手（同じコスト帯〜近いコストの壁役）
  const stages = targets.filter((t) => t.kind === 'invasion' && t.chapter >= 4);
  for (const [label, opt] of [['全員 第2形態（メガは「ギガ」＝加速・弱）', { form: 2 }], ['全員 第4形態（メガは「ペタ」＝加速・強）。レベルは相手の6割', { form: 4, ratio: 0.6 }]]) {
    const rate = (wall) => {
      let w = 0, n = 0;
      for (const t of stages) for (let i = 0; i < N; i++) {
        const r = seeded(i * 13 + 5);
        const fast = [...FAST].sort(() => r() - 0.5).slice(0, 3);
        const { b } = fight(t, [wall, ...fast, 'hanako'], i * 31 + 7, { form: opt.form, level: Math.max(1, Math.round(t.level * (opt.ratio || 1))) });
        n++; if (b.result === 'win') w++;
      }
      return w / n;
    };
    const mega = rate('mega');
    const others = WALLS.map((w) => [w, rate(w)]);
    const best = Math.max(...others.map((o) => o[1]));
    console.log(`   ${label}: メガ＋速攻役3体＋花子さん ${Math.round(mega * 100)}% / 壁をかえると ${others.map(([w, r]) => `${IDK_BY_ID[w].name} ${Math.round(r * 100)}%`).join('・')}`);
    check(mega - best < 0.1, `加速の編成が、ほかの壁役の編成より10ポイント以上高くない（差 ${Math.round((mega - best) * 100)}ポイント）`);
  }
}

// ---- 3. 超ダメージとボス ----
{
  const CRIT = ['akachibi', 'yokaiz', 'hand'];
  const bosses = targets.filter((t) => (t.kind === 'invasion' && t.stage.boss) || t.kind === 'trial');
  for (const [label, opt] of [['適正レベル', {}], ['第4形態で、相手の適正レベルの6割', { form: 4, ratio: 0.6 }]]) {
    let on = 0, off = 0, n = 0, fastest = 999, fastestName = '';
    for (const t of bosses) {
      if (opt.form && t.level < 20) continue;
      const o2 = opt.form ? { form: opt.form, level: Math.max(1, Math.round(t.level * opt.ratio)) } : {};
      for (let i = 0; i < Math.max(4, Math.round(N / 5)); i++) {
        const ids = [...CRIT, 'kappa', 'zashiki'];
        const a = fight(t, ids, i * 7 + 1, o2), c = fight(t, ids, i * 7 + 1, { ...o2, noCrit: true });
        if (a.b.result === 'win' && c.b.result === 'win') { on += a.bossT; off += c.bossT; n++; if (a.bossT < fastest) { fastest = a.bossT; fastestName = t.name; } }
      }
    }
    const ratio = on / off;
    console.log(`   ${label}: 両方勝った ${n}戦で、ボスが場にいた時間の平均 超ダメージあり ${(on / n).toFixed(1)}秒 / なし ${(off / n).toFixed(1)}秒（${Math.round(ratio * 100)}%）。いちばん早かったのは ${fastestName} の ${fastest.toFixed(1)}秒`);
    check(ratio > 0.8, `超ダメージで、ボスが極端に早く倒れない（あり÷なし = ${Math.round(ratio * 100)}%。80%より上が目安）`);
  }
}

// ---- 4. 新キャラ1種類だけで勝てるステージ ----
{
  const list = [];
  for (const t of targets) {
    if (t.id === '1-1') continue;
    for (const id of NEW) {
      const y = IDK_BY_ID[id];
      const ch = t.kind === 'trial' ? Math.min(5, Math.max(1, IDK_BY_ID[t.id].rumorChapter || 2)) : t.chapter;
      if (Math.min(5, y.rumorChapter) > ch || (t.kind === 'trial' && t.id === id)) continue;
      let w = 0;
      for (let i = 0; i < 8; i++) if (fight(t, [id], i * 31 + 7).b.result === 'win') w++;
      if (w >= 6) list.push(`${t.name}: ${y.name}だけで ${w}/8`);
    }
  }
  console.log(list.length ? list.map((s) => `   ${s}`).join('\n') : '   なし');
  check(list.length <= Number(args.soloMax ?? 3), `新キャラ1種類だけで勝てる（8戦中6勝以上の）ステージ・腕試し: ${list.length}件`);
}
console.log(bad ? `\n問題 ${bad}件` : '\nすべて OK');
