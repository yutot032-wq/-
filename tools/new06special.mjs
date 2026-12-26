// 追加仕様06「特に確かめること」6つ（node tools/new06test.mjs --special から呼ぶ）。
// どれも、画面なしの戦闘を自動で多数回して数える。編成は無作為（決めた仲間を必ず入れる）。
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID, COST_BANDS } from '../data/idk.js';
import { TRIALS } from '../data/trials.js';
import { STAGES, nightStage, ushiStage } from '../data/stages.js';
import { autoPlay, carAt, formAt, seeded } from './sim.mjs';

const N = Number(process.env.N || 40); // 1ステージあたりの戦闘数
const poolAt = (chapter) => IDKS.filter((y) => Math.min(5, y.rumorChapter) <= chapter).map((y) => y.id);
const pct = (x) => `${Math.round(x * 100)}%`;
function party(rng, pool, must = [], size = null) {
  const rest = pool.filter((id) => !must.includes(id)).sort(() => rng() - 0.5);
  const k = size ?? 3 + Math.floor(rng() * 3);
  return [...must, ...rest.slice(0, Math.max(0, k - must.length))];
}
// 1戦。opts: night（夜の時刻）, form（全員の形態）, level, idle（何も出さない）, only（この仲間しか出さない）
function fight(stage, ids, seed, { kind = 'invasion', bossId = null, night = false, form = null, level = stage.level, play = null } = {}) {
  const rng = seeded(seed);
  const units = ids.map((id) => buildUnit(id, { count: 1, level: Math.min(50, level), form: Math.min(form ?? formAt(level), IDK_BY_ID[id].forms.length) }, night));
  const b = new Battle({ mode: kind, stage, bossId, party: units, items: [], car: carAt(level), rng, headless: true, night });
  let n = 0;
  while (!b.result && b.time < 480 && n < 8000) {
    if (b.choice) b.answerChoice(Math.floor(rng() * b.choice.options.length));
    b.update(1 / 8);
    if (n % 2 === 0) (play || autoPlay)(b, rng);
    n++;
  }
  return b;
}
const hame = (b) => b.result === 'win' && b.stats.enemyAttacks === 0;
// 侵攻のステージぜんぶで、must を入れた編成の勝率・ハメ
function sweep(must, { stages = STAGES, n = N, mk = (s) => s, opts = {}, minChapter = 1, filter = null } = {}) {
  let w = 0, t = 0, h = 0;
  for (const s of stages) {
    if (s.chapter < minChapter) continue;
    const rng = seeded(s.id.length * 131 + s.level * 7 + must.join('').length);
    const pool = poolAt(s.chapter);
    for (let i = 0; i < n; i++) {
      const ids = party(rng, opts.pool || pool, must.filter((id) => (opts.pool || pool).includes(id) || opts.force));
      if (filter && !filter(ids)) continue;
      const st = mk(s);
      const b = fight(st, ids, i * 37 + 11, { ...opts, level: opts.level ?? st.level });
      t++;
      if (b.result === 'win') w++;
      if (hame(b)) h++;
    }
  }
  return { rate: t ? w / t : 0, n: t, hame: h };
}

export default async function special(ok) {
  // ---- 1. 小さいおじさんで、がしゃどくろ・九尾の狐を育てる稼ぎができない ----
  console.log('## 1. 小さいおじさんを大量に出しても、がしゃどくろ・九尾の狐の稼ぎにならない');
  {
    // 同じ霊力で「倒れ役」を出し続けたとき、がしゃどくろが大きくなる速さ。小さいおじさんが、ふつうの安い仲間（人面犬）より速くなければよい
    const grow = (fodder) => {
      const stage = STAGES.find((s) => s.id === '3-3');
      let total = 0;
      for (let k = 0; k < 10; k++) {
        const rng = seeded(100 + k);
        const units = ['gashadokuro', fodder].map((id) => buildUnit(id, { count: 1, level: stage.level, form: 2 }));
        const b = new Battle({ mode: 'invasion', stage, party: units, items: [], car: carAt(stage.level), rng, headless: true });
        let peak = 0;
        for (let i = 0; i < 8 * 90 && !b.result; i++) {
          b.update(1 / 8);
          if (!b.allyCount('gashadokuro')) b.deploy('gashadokuro'); else b.deploy(fodder);
          for (const u of b.units) if (u.defId === 'gashadokuro' && u.grown > peak) peak = u.grown;
        }
        total += peak;
      }
      return total / 10;
    };
    const gO = grow('ojisan');
    const gJ = grow('jinmenken');
    const gA = grow('akachibi');
    ok(gO <= Math.max(gJ, gA) * 1.3 && gO < 6, `90秒のあいだ倒れ役を出し続けたときの、がしゃどくろの大きさ: 小さいおじさん ${gO.toFixed(1)}体ぶん / 人面犬 ${gJ.toFixed(1)}体ぶん / 赤ちび ${gA.toFixed(1)}体ぶん（5人で1体ぶん。ほかの安い仲間の1.3倍以内）`);
    // 腕試しの小さいおじさんを相手に、九尾の狐の尾が何本になるか（5人倒して1本）
    const rng = seeded(7);
    const st = TRIALS.ojisan;
    const units = ['kyubi', 'kappa'].map((id) => buildUnit(id, { count: 1, level: 34, form: 3 }));
    const b = new Battle({ mode: 'trial', stage: { ...st, spawn: { ...st.spawn, firstDelay: 1e9 } }, bossId: 'ojisan', party: units, items: [], car: carAt(34), rng, headless: true });
    let tails = 0;
    for (let i = 0; i < 8 * 200 && !b.result; i++) { b.update(1 / 8); b.deploy('kyubi'); for (const u of b.units) if (u.defId === 'kyubi' && u.side === 'ally' && u.tails > tails) tails = u.tails; }
    ok(b.result === 'win' && tails <= 1, `腕試しの小さいおじさん（5人）を倒しても、九尾の狐の尾は ${tails}本（5人で1体ぶん）`);
    const a = sweep(['gashadokuro', 'ojisan'], { minChapter: 4 });
    const k1 = sweep(['kyubi', 'ojisan'], { minChapter: 4 });
    // 比べる相手は、同じく安い速攻役（人面犬）と組んだとき。おじさんと組んだときだけ跳ね上がらなければよい
    const c = sweep(['gashadokuro', 'jinmenken'], { minChapter: 4 });
    const k0 = sweep(['kyubi', 'jinmenken'], { minChapter: 4 });
    ok(a.rate - c.rate < 0.1 && k1.rate - k0.rate < 0.1, `第4〜5章の勝率: がしゃどくろ＋おじさん ${pct(a.rate)} / がしゃどくろ＋人面犬 ${pct(c.rate)} ・ 九尾＋おじさん ${pct(k1.rate)} / 九尾＋人面犬 ${pct(k0.rate)}（差が10ポイント未満）`);
  }
  // ---- 2. ドッペルゲンガーが第4形態の高コストに化けても、同じコスト帯より10ポイント以上高くならない ----
  console.log('## 2. ドッペルゲンガー（第4形態）が、第4形態の高コストに化けたとき');
  {
    const band = COST_BANDS.find((b) => b.ids.includes('doppel')).ids;
    const all = IDKS.map((y) => y.id);
    const rec = {};
    let hi = { n: 0, w: 0 };
    for (const base of STAGES) {
      const s = ushiStage(base);
      const rng = seeded(base.level * 13 + 5);
      for (let i = 0; i < Math.max(8, Math.round(N / 2)); i++) {
        const ids = party(rng, all, [], 5);
        const b = fight(s, ids, i * 41 + 3, { form: 4, level: 50 });
        const win = b.result === 'win';
        for (const id of ids) { (rec[id] ||= { n: 0, w: 0 }).n++; if (win) rec[id].w++; }
        if (ids.includes('doppel') && ids.some((id) => id !== 'doppel' && IDK_BY_ID[id].cost >= 400)) { hi.n++; if (win) hi.w++; }
      }
    }
    const rate = (id) => rec[id].w / rec[id].n;
    const others = band.filter((id) => id !== 'doppel');
    const mean = others.reduce((a, id) => a + rate(id), 0) / others.length;
    const top = Math.max(...others.map(rate));
    ok(rate('doppel') - mean < 0.1, `丑三つの侵攻・全員第4形態: ドッペルゲンガー入り ${pct(rate('doppel'))}（${rec.doppel.n}戦）/ 同じコスト帯の平均 ${pct(mean)}・最高 ${pct(top)}`);
    ok(!hi.n || hi.w / hi.n - mean < 0.1, `そのうち、コスト400以上の仲間と組んだとき ${hi.n ? pct(hi.w / hi.n) : '-'}（${hi.n}戦）`);
  }
  // ---- 3. 二宮金次郎像が、昼・夜のどちらでも強すぎず弱すぎない ----
  console.log('## 3. 二宮金次郎像の昼と夜');
  {
    // 第2章からの侵攻と腕試しをぜんぶ（像は、侵攻では前に出られず、腕試しでは相手が寄ってくるので、両方で見る）
    const targets = [...STAGES.filter((s) => s.chapter >= 2).map((s) => ({ kind: 'invasion', stage: s, ch: s.chapter })),
      ...Object.entries(TRIALS).filter(([id]) => IDK_BY_ID[id].rumorChapter >= 2).map(([id, t]) => ({ kind: 'trial', bossId: id, stage: t, ch: Math.min(5, IDK_BY_ID[id].rumorChapter) }))];
    const run = (must, night, solo = false) => {
      let w = 0, n = 0;
      for (const t of targets) {
        const rng = seeded(t.stage.level * 31 + 5);
        const pool = poolAt(t.ch).filter((id) => id !== 'kinjiro');
        for (let i = 0; i < (solo ? 4 : Math.round(N / 2.5)); i++) {
          const ids = solo ? ['kinjiro'] : [...must, ...[...pool].sort(() => rng() - 0.5).slice(0, 2 + Math.floor(rng() * 3) + (must.length ? 0 : 1))];
          n++;
          if (fight(t.stage, ids, i * 31 + 7, { kind: t.kind, bossId: t.bossId, night }).result === 'win') w++;
        }
      }
      return w / n;
    };
    const base = run([], false), day = run(['kinjiro'], false), night = run(['kinjiro'], true);
    ok(Math.abs(day - base) <= 0.1 && Math.abs(night - base) <= 0.1, `第2章からの侵攻と腕試しの勝率: 昼の像入り ${pct(day)} / 夜の像入り ${pct(night)} / 像なし ${pct(base)}（どちらも差が10ポイント以内）`);
    const sd = run([], false, true), sn = run([], true, true);
    ok(sd < 0.3 && sn < 0.3, `像だけの編成で勝てる割合: 昼 ${pct(sd)} / 夜 ${pct(sn)}`);
  }
  // ---- 4. クラーケンが攻撃されないことで、放置勝ちやハメにならない ----
  console.log('## 4. クラーケン（本体が攻撃されない）');
  {
    const only = (b) => { b.deploy('kraken'); };
    let w = 0, t = 0, h = 0;
    for (const s of [...STAGES, ...STAGES.map(nightStage)]) {
      if (s.chapter < 5 && !s.night) continue;
      for (let i = 0; i < 4; i++) { const b = fight(s, ['kraken'], i * 9 + 2, { play: only, form: s.night ? 4 : null, level: s.night ? 50 : s.level }); t++; if (b.result === 'win') w++; if (hame(b)) h++; }
    }
    ok(w / t < 0.2 && h === 0, `クラーケンだけを出し続ける: 勝ち ${w}/${t}・敵が一度も攻撃できない勝ち ${h}`);
    const a = sweep(['kraken'], { minChapter: 5 });
    const nA = sweep(['kraken'], { mk: nightStage, opts: { form: 4, level: 50, pool: IDKS.map((y) => y.id) }, n: Math.round(N / 2) });
    const base = sweep([], { minChapter: 5 });
    ok(a.hame === 0 && nA.hame === 0 && a.rate - base.rate < 0.1, `クラーケン入りの編成: 第5章 ${pct(a.rate)}（指定なし ${pct(base.rate)}）・ハメ ${a.hame}/${a.n} ／ 深夜（第4形態）${pct(nA.rate)}・ハメ ${nA.hame}/${nA.n}`);
  }
  // ---- 5. 土蜘蛛の巣と、ほかの足止め・鈍足を重ねても、敵が一度も攻撃できずに終わる戦闘が0 ----
  console.log('## 5. 土蜘蛛の巣 ＋ ほかの足止め・鈍足');
  {
    const cc = [['tsuchigumo', 'yukionna', 'mega'], ['tsuchigumo', 'nekoinu', 'yumeotoko'], ['tsuchigumo', 'hanako', 'ittan', 'yokaiz'], ['tsuchigumo', 'kuchisake', 'hand', 'kraken']];
    let total = 0, h = 0, wins = 0;
    for (const must of cc) {
      const d = sweep(must, { minChapter: 3, opts: { force: true }, n: Math.round(N / 2) });
      const nt = sweep(must, { mk: nightStage, opts: { form: 4, level: 50, pool: IDKS.map((y) => y.id), force: true }, n: Math.round(N / 4) });
      total += d.n + nt.n; h += d.hame + nt.hame; wins += Math.round(d.rate * d.n + nt.rate * nt.n);
    }
    ok(h === 0, `足止め・鈍足だらけの編成4種（昼の第3〜5章と、深夜の第4形態）: ${total}戦・勝ち ${wins}・敵が一度も攻撃できずに終わった戦闘 ${h}`);
  }
  // ---- 6. 天邪鬼が回復役（河童の水神、イエティ）と組んでも破綻しない ----
  console.log('## 6. 天邪鬼 ＋ 回復役');
  {
    const o = { form: 3 }; // レベルはステージの適正のまま、形態だけ第3（水神の河童・イエティの回復が出る形態）
    const st = STAGES.filter((s) => s.chapter >= 4);
    const solo = sweep(['amanojaku'], { stages: st, opts: o });
    const kap = sweep(['amanojaku', 'kappa'], { stages: st, opts: o });
    const yet = sweep(['amanojaku', 'yeti'], { stages: st, opts: o });
    const both = sweep(['amanojaku', 'kappa', 'yeti'], { stages: st, opts: o });
    const base = sweep([], { stages: st, opts: o });
    const worst = Math.min(kap.rate, yet.rate, both.rate), best = Math.max(kap.rate, yet.rate, both.rate);
    ok(best - solo.rate < 0.15 && solo.rate - worst < 0.15, `第4〜5章・全員第3形態（適正レベル）の勝率: 天邪鬼入り ${pct(solo.rate)} / ＋水神の河童 ${pct(kap.rate)} / ＋イエティ ${pct(yet.rate)} / ＋両方 ${pct(both.rate)} / 指定なし ${pct(base.rate)}`);
  }
}
