// 追加仕様06（戦い方そのものが違う10体）の確認。画面なしで戦闘を動かし、1体ずつ仕組みを確かめる。
// 使い方: node tools/new06test.mjs            … 10体の仕組みの確認
//         node tools/new06test.mjs --special  … 仕様書「特に確かめること」6つ（時間がかかる）
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID, COST_BANDS } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { STAGES, stageById } from '../data/stages.js';
import { ENEMY_BY_ID } from '../data/enemies.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
let bad = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK ' : 'NG '} ${msg}`); if (!cond) bad++; };
const L = CONFIG.lane;
const unit = (id, form = 1, level = 20, night = false) => buildUnit(id, { count: 1, level, form }, night);
// 何も湧かない、広い戦場（侵攻の形）。敵は手で置く
function field(party, { night = false, seed = 5 } = {}) {
  const stage = { id: 'test', level: 1, fortName: '砦', fortHp: 1e9, boss: null, spawn: { firstDelay: 1e9, interval: 1e9, minInterval: 1e9, accel: 1, table: [{ id: 'murabito', weight: 1, from: 0 }] } };
  const b = new Battle({ mode: 'invasion', stage, party, items: [], car: { hp: 1e9, cap: 99999, regen: 0 }, rng: seeded(seed), headless: true, power: 1, night });
  b.energy = 99999;
  return b;
}
const foe = (b, id, x, extra = {}) => { const u = b.makeEnemy({ ...ENEMY_BY_ID[id], ...extra }); u.x = x; b.units.push(u); return u; };
const run = (b, sec) => { for (let i = 0; i < sec * 20 && !b.result; i++) b.update(1 / 20); };
const allies = (b, id) => b.units.filter((u) => u.alive && u.side === 'ally' && (!id || u.defId === id));

function basics() {
  console.log('## 1. 小さいおじさん');
  {
    const b = field([unit('ojisan'), unit('gashadokuro')]);
    b.deploy('ojisan');
    ok(allies(b, 'ojisan').length === 5 && b.allyCount() === 1, `1回の出撃で5人出て、場の数は1体ぶん（${allies(b, 'ojisan').length}人 / 数 ${b.allyCount()}）`);
    b.deploy('gashadokuro');
    const g = allies(b, 'gashadokuro')[0];
    const os = allies(b, 'ojisan');
    for (let i = 0; i < 4; i++) b.damage(os[i], 1e6, b.nest);
    ok(b.allyDeaths === 0 && g.grown === 0, '4人倒れても、倒された数は0・がしゃどくろは大きくならない');
    b.damage(os[4], 1e6, b.nest);
    ok(b.allyDeaths === 1 && g.grown === 1, `5人全員が倒れて1体と数える（倒された数 ${b.allyDeaths} / がしゃどくろ ${g.grown}体ぶん）`);
    const b4 = field([unit('ojisan', 4, 45)]);
    b4.deploy('ojisan');
    ok(allies(b4).length === 8, `第4形態は8人（${allies(b4).length}人）`);
  }
  console.log('## 2. 天邪鬼');
  {
    const b = field([unit('amanojaku')]);
    b.deploy('amanojaku');
    const u = allies(b)[0];
    const full = b.contraryMul(u);
    u.hp = u.maxHp * 0.2;
    const low = b.contraryMul(u);
    u.hp = u.maxHp * 0.6;
    const mid = b.contraryMul(u);
    ok(Math.abs(full - 0.7) < 0.01 && Math.abs(low - 1.8) < 0.01 && mid > full && mid < low, `満タン ${full.toFixed(2)} / 残り6割 ${mid.toFixed(2)} / 残り2割 ${low.toFixed(2)}`);
    b.heal(u, 5);
    ok(b.contraryMul(u) < mid * 1.02 * 0.8, `回復を受けると弱くなる（${b.contraryMul(u).toFixed(2)}）`);
  }
  console.log('## 3. 二宮金次郎像');
  {
    const day = unit('kinjiro', 1, 20, false);
    const night = unit('kinjiro', 1, 20, true);
    ok(day.role === 'wall' && night.role === 'fast' && Math.abs(night.hp / day.hp - 0.5) < 0.02 && night.atk > day.atk * 1.5, `昼=壁（体力${day.hp}・攻撃${day.atk}）/ 夜=速攻（体力${night.hp}・攻撃${night.atk}）`);
    const b = field([day]);
    b.deploy('kinjiro');
    const u = allies(b)[0];
    const x0 = u.x;
    run(b, 12);
    ok(u.x === x0 && x0 < L.carX + 260, `昼は出した場所（朧車の少し前 x=${Math.round(x0)}）から動かない`);
    const b4 = field([unit('kinjiro', 4, 45, false)]);
    b4.deploy('kinjiro');
    const u4 = allies(b4)[0];
    const x4 = u4.x;
    run(b4, 21);
    ok(u4.x > x4 + 100 && u4.x < x4 + 160, `第4形態は、昼でも10秒に一度だけ前へ進む（21秒で ${Math.round(u4.x - x4)}）`);
    const bn = field([night], { night: true });
    bn.deploy('kinjiro');
    const un = allies(bn)[0];
    run(bn, 3);
    ok(un.x > L.carX + 200, '夜は走り回る');
  }
  console.log('## 4. すっぱい');
  {
    const b = field([unit('suppai'), unit('doll')]);
    b.deploy('suppai');
    run(b, 0.2);
    const off = b.pairOn.suppai;
    b.deploy('doll');
    run(b, 0.2);
    ok(!off && b.pairOn.suppai === 1.1 && b.pairOn.doll === 1.1, `ドールと同じ場にいると、2体とも攻撃が速い（${b.pairOn.suppai}倍）`);
    const b4 = field([unit('suppai', 4, 45)]);
    b4.deploy('suppai');
    const u = allies(b4)[0];
    const t = foe(b4, 'robo', u.x + 60, { hp: 1e7, atk: 0 });
    let hits = 0;
    const orig = b4.damage.bind(b4);
    b4.damage = (tt, a, at) => { if (at === u) hits++; return orig(tt, a, at); };
    while (u.atkCount < 10) b4.update(1 / 20);
    ok(hits === 15, `ナイフ10回で、パンチ5回（当たった回数 ${hits}）`);
  }
  console.log('## 5. 土蜘蛛');
  {
    const b = field([unit('tsuchigumo')]);
    b.deploy('tsuchigumo');
    run(b, 20);
    ok(b.webs.length === 2, `巣は同時に2つまで（${b.webs.length}）`);
    const wx = b.webs[0].x;
    const e = foe(b, 'kidotai', wx + 10, { atk: 0 });
    run(b, 0.2);
    ok(e.stun > 0 && e.stunKind === 'web' && b.webs.length === 1, '踏んだ敵1体を足止めして、巣は消える');
    const e2 = foe(b, 'kidotai', b.webs[0].x, { atk: 0 });
    e2.ccImmune = 5;
    run(b, 0.2);
    ok(e2.stun <= 0, '足止めの耐性中の敵は、かからない（5秒の決まり）');
    const b4 = field([unit('tsuchigumo', 4, 45)]);
    b4.deploy('tsuchigumo');
    run(b4, 40);
    ok(b4.webs.length === 4, `第4形態は4つまで（${b4.webs.length}）`);
  }
  console.log('## 6. 九尾の狐');
  {
    const b = field([unit('kyubi')]);
    b.deploy('kyubi');
    const u = allies(b)[0];
    for (let i = 0; i < 5; i++) foe(b, 'murabito', u.x + 40 + i * 4, { hp: 1, atk: 0 });
    run(b, 12);
    ok(u.tails === 3, `倒すたびに尾が増え、第1形態は3本まで（${u.tails}本）`);
    b.damage(u, 1e9, b.nest);
    b.cooldowns.kyubi = 0;
    b.deploy('kyubi');
    ok(allies(b)[0].tails === 0, '倒されると元に戻る（再出撃しても引き継がない）');
  }
  console.log('## 7. がしゃどくろ');
  {
    const b = field([unit('gashadokuro'), unit('jinmenken'), unit('suit_gaikotsu', 3, 35)]);
    b.deploy('gashadokuro');
    const g = allies(b)[0];
    const hp0 = g.maxHp;
    const atk0 = g.atk;
    b.deploy('jinmenken');
    b.damage(allies(b, 'jinmenken')[0], 1e9, b.nest);
    ok(g.grown === 1 && Math.abs(g.maxHp / hp0 - 1.06) < 0.001 && Math.abs(g.atk / atk0 - 1.06) < 0.001, `味方が1体倒れると、最大体力と攻撃が+6%（${(g.maxHp / hp0).toFixed(2)}倍）`);
    b.deploy('suit_gaikotsu');
    const s = allies(b, 'suit_gaikotsu')[0];
    b.damage(s, 1e9, b.nest);
    ok(s.down > 0 && g.grown === 1, 'スーツの骸骨の「復活する倒れ方」は数えない');
  }
  console.log('## 8. クラーケン');
  {
    const b = field([unit('kraken')]);
    b.deploy('kraken');
    const k = allies(b)[0];
    const e1 = foe(b, 'kidotai', 400, { atk: 5, hp: 1e6 });
    const e2 = foe(b, 'kidotai', 430, { atk: 5, hp: 1e6 });
    const e3 = foe(b, 'kidotai', 460, { atk: 5, hp: 1e6 });
    run(b, 6);
    const hit = [e1, e2, e3].filter((e) => e.hp < e.maxHp).length;
    ok(hit === 2, `触手2本が、敵2体を攻撃する（当たった敵 ${hit}体）`);
    ok(k.hp === k.maxHp && !b.canTarget(e1, k), '本体は攻撃されない');
    run(b, 21);
    ok(!allies(b).length && b.allyDeaths === 0, '25秒で穴に帰る（倒された数には数えない）');
    ok(b.cooldowns.kraken > 10, `帰ったあとも、再出撃までの時間が残る（あと${Math.round(b.cooldowns.kraken)}秒）`);
  }
  console.log('## 9. ドッペルゲンガー');
  {
    const party = [unit('doppel'), unit('bigfoot'), unit('jinmenken'), unit('kraken'), unit('ojisan'), unit('kinjiro')];
    const b = field(party);
    b.deploy('jinmenken'); b.deploy('bigfoot'); b.deploy('kraken'); b.deploy('ojisan'); b.deploy('kinjiro');
    b.deploy('doppel');
    const d = allies(b, 'doppel')[0];
    const src = b.partyById.bigfoot;
    ok(d.mimic && d.mimic.id === 'bigfoot' && d.maxHp === Math.round(src.hp * 0.7) && Math.abs(d.atk - src.atk * 0.7) < 0.01, `場でいちばんコストの高い味方（ビッグフット）に化け、強さは70%（体力 ${d.maxHp} / 本物 ${src.hp}）`);
    const b2 = field([unit('doppel'), unit('kraken'), unit('ojisan'), unit('kinjiro')]);
    b2.deploy('kraken'); b2.deploy('ojisan'); b2.deploy('kinjiro'); b2.deploy('doppel');
    ok(!allies(b2, 'doppel')[0].mimic, 'クラーケン・小さいおじさん・昼の二宮金次郎像には化けない（影のまま）');
    const b3 = field([unit('doppel', 4, 45), unit('chupacabra', 3, 45), unit('nekoinu', 3, 45)]);
    b3.deploy('chupacabra'); b3.deploy('nekoinu'); b3.deploy('doppel');
    const d3 = allies(b3, 'doppel')[0];
    ok(d3.mimic.id === 'nekoinu' && !d3.ab.altShot && !d3.ab.lifesteal, '固有能力（特殊効果のあるもの）はまねない');
    const b5 = field([unit('doppel'), unit('kyubi')]);
    b5.deploy('kyubi');
    allies(b5, 'kyubi')[0].tails = 3;
    b5.deploy('doppel');
    const d5 = allies(b5, 'doppel')[0];
    ok(d5.tails === 0 && Math.abs(d5.atk - b5.partyById.kyubi.atk * 0.7) < 0.01, '九尾の狐に化けても、増えた分は引き継がない');
  }
  console.log('## 10. ハッピー');
  {
    const b = field([unit('happy')]);
    b.deploy('happy');
    const u = allies(b)[0];
    const e = foe(b, 'robo', u.x + 200, { hp: 1e7, atk: 0 });
    let hits = 0;
    const orig = b.damage.bind(b);
    b.damage = (tt, a, at) => { if (at === u) hits++; return orig(tt, a, at); };
    while (!u.struck) b.update(1 / 20);
    ok(hits === 2, `2発ずつ撃つ（1回の攻撃で ${hits}発）`);
    const b4 = field([unit('happy', 4, 45)]);
    b4.deploy('happy');
    const u4 = allies(b4)[0];
    const e4 = foe(b4, 'robo', u4.x + 200, { hp: 1e7, atk: 0 });
    const before = e4.hp;
    b4.damage(u4, 1e9, e4);
    const d = before - e4.hp;
    ok(u4.flying && Math.abs(d / u4.atk - CONFIG.rules.crit.mul) < 0.01, `第4形態は空を飛び、倒れるときに一度だけ超ダメージ（攻撃の${(d / u4.atk).toFixed(1)}倍）`);
    const f3 = buildUnit('happy', { count: 3, level: 45, form: 4 });
    const f3b = buildUnit('happy', { count: 3, level: 45, form: 3 });
    const one4 = buildUnit('happy', { count: 1, level: 45, form: 4 }), one3 = buildUnit('happy', { count: 1, level: 45, form: 3 });
    ok(Math.abs(f3.hp / one4.hp - f3b.hp / one3.hp) < 0.02, // 第4形態そのものの倍率（検証で合わせた数値）とは別に、重なりの伸びが変わらないことを見る
      '特別ステージでの進化は素材を使わないので、重なりの伸びは持っている数のまま');
  }
}

if (!args.special) basics();
if (args.special) await (await import('./new06special.mjs')).default(ok);
console.log(bad ? `\n問題 ${bad}件` : '\nすべて OK');
process.exit(bad ? 1 : 0);
