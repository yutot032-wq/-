// 追加仕様03（存在進化＝第4形態）の確認（開発用）。
// 使い方: node tools/form4test.mjs [--n=20] [--level=45] [--out=ファイル]
//   1. 新しい能力の決まり（1体を直接動かして確かめる）
//   2. 深夜の侵攻・丑三つの侵攻を、第4形態の編成で回す（勝率・ハメ・足止めの組み合わせ）
//   3. 第4形態1種類だけの編成で、深夜の侵攻を全部勝てるものが無いか
//   4. 同じコスト帯の第4形態どうしの、採用時勝率の差
import { writeFileSync } from 'node:fs';
import { Battle } from '../js/battle.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';
import { IDKS, IDK_BY_ID, COST_BANDS } from '../data/idk.js';
import { STAGES, nightStage, ushiStage } from '../data/stages.js';
import { autoPlay, seeded } from './sim.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const N = Number(args.n || 20);
// --patch=ファイル … その場だけ数値を変えて試す（ファイルは export default ({ IDK_BY_ID, FIT, CONFIG, … }) => { … } の形。データは書きかえない）
if (args.patch) (await import(new URL(args.patch, `file://${process.cwd()}/`).href)).default({ IDK_BY_ID, CONFIG });
const LEVEL = Number(args.level || 45);
const lines = [];
const out = (s = '') => { lines.push(s); console.log(s); };
const R = CONFIG.rules;
const car = CONFIG.car.levels[CONFIG.car.levels.length - 1];
const unit = (id, form = 4, level = LEVEL) => buildUnit(id, { count: 1, level, form });
// --mul=bigfoot:0.8,turbo_baba:1.5 … 第4形態の数値の倍率を、その場だけ変えて試す（合わせ込み用）
for (const kv of String(args.mul || '').split(',').filter(Boolean)) { const [id, v] = kv.split(':'); IDK_BY_ID[id].forms[3].statMul = Number(v); }
let bad = 0;
const check = (ok, label) => { out(`${ok ? 'OK ' : 'NG '} ${label}`); if (!ok) bad++; };
const foeDef = (hp = 99999) => ({ id: 'x', name: 'x', hp, atk: 1, interval: 1, range: 'near', speed: 'normal', size: 'normal', role: 'power' });
const fresh = (ids, seed = 3) => { const b = new Battle({ mode: 'invasion', stage: STAGES[20], party: ids.map((id) => unit(id)), car, rng: seeded(seed), headless: true }); b.energy = 99999; b.spawnTimer = 1e9; return b; };
const foes = (b, xs, hp) => xs.map((x) => { const f = b.makeEnemy(foeDef(hp)); f.x = x; b.units.push(f); return f; });

out('# 存在進化（第4形態）の確認');
out(`第4形態・レベル${LEVEL}・朧車は最大まで強化。1ステージ ${N}戦。`);
out('');
out('## 1. 新しい能力の決まり');
{ // 噂の女王: 出撃の瞬間に全体を足止め（1度だけ）。耐性5秒の間は効かない。大型は半分
  const b = fresh(['kuchisake']);
  const fs = foes(b, [500, 700, 900]); fs[2].large = true;
  b.deploy('kuchisake');
  check(fs[0].stun === 1.5 && fs[1].stun === 1.5 && fs[2].stun === 0.75, `噂の女王: 出撃した瞬間に敵全体が止まる（ふつう ${fs[0].stun}秒、大型 ${fs[2].stun}秒）`);
  for (let i = 0; i < 16; i++) b.update(1 / 8);
  b.cooldowns = {}; b.deploy('kuchisake');
  check(fs[1].stun <= 0 && fs[1].ccImmune > 0, `噂の女王: 続けて出しても、耐性の間（残り ${fs[1].ccImmune.toFixed(1)}秒）は止まらない`);
}
{ // 夢の王: 2体を眠らせる
  const b = fresh(['yumeotoko']);
  const fs = foes(b, [600, 800, 1000]);
  b.deploy('yumeotoko');
  for (let i = 0; i < 24; i++) b.update(1 / 8);
  const n = fs.filter((f) => f.stunKind === 'dream' || f.ccImmune > 0).length;
  check(n === 2 && fs[0].ccImmune <= 0, `夢の王: 後ろから2体だけ眠る（眠った数 ${n}。いちばん手前は起きている）`);
}
{ // 天の羽衣: 5体まで
  const b = fresh(['ittan']);
  const fs = foes(b, [300, 310, 320, 330, 340, 350, 360]);
  b.deploy('ittan');
  for (let i = 0; i < 40 && !fs.some((f) => f.stun > 0); i++) b.update(1 / 8);
  check(fs.filter((f) => f.stunKind === 'wrap').length === 5, `天の羽衣: 巻き付くのは5体まで（${fs.filter((f) => f.stunKind === 'wrap').length}体）`);
}
{ // 時を超えるババア: 前線へ現れ、3回当たり、吹き飛ばしは1回分
  const b = fresh(['turbo_baba']);
  const [f] = foes(b, [900]);
  b.deploy('turbo_baba');
  const u = b.units.find((x) => x.defId === 'turbo_baba');
  check(u.x > 700, `時を超えるババア: 出撃した瞬間に前線へ現れる（位置 ${Math.round(u.x)}、敵は900）`);
  const hp0 = f.hp, x0 = f.x;
  b.attack(u, f);
  const dealt = hp0 - f.hp;
  check(Math.abs(dealt / u.atk - 2) < 0.25 && Math.abs(f.x - x0 - 26) < 0.01, `時を超えるババア: 3回当たる（合計 攻撃の${(dealt / u.atk).toFixed(2)}倍＝1+0.5+0.5）。吹き飛ばしは1回分（${f.x - x0}px）`);
}
{ // 八つ頭: 範囲の敵それぞれに2回（2回目は半分）
  const b = fresh(['tsuchinoko']);
  const fs = foes(b, [500, 600, 640]);
  b.deploy('tsuchinoko'); const u = b.units.find((x) => x.defId === 'tsuchinoko'); u.x = 480;
  const hp = fs.map((f) => f.hp);
  b.attack(u, fs[0]);
  const d = fs.map((f, i) => (hp[i] - f.hp) / u.atk);
  check(d[0] > 1.3 && d[1] > 1.3 && d[2] > 1.3 && d[0] < 1.7, `八つ頭のツチノコ: 範囲160の敵それぞれに1.5倍ぶん（${d.map((x) => x.toFixed(2)).join(' / ')}）`);
}
{ // 炎虎と雷狼: 両方が、別々の敵に
  const b = fresh(['nekoinu']);
  const fs = foes(b, [300, 360, 420]);
  b.deploy('nekoinu'); const u = b.units.find((x) => x.defId === 'nekoinu'); u.x = 260;
  const x1 = fs[1].x;
  b.damage(u, 1e9, fs[0]);
  check(fs[0].stun > 0 && fs[1].x > x1 && fs[1].stun <= 0 && fs[2].stun <= 0 && fs[2].x === 420, `炎虎と雷狼: いちばん近い敵は足止め、次の敵は吹き飛ばし（別々の敵に1体ずつ。3体目は何も受けない）`);
}
{ // 不死の会長: 5秒で復活、一度だけ
  const b = fresh(['suit_gaikotsu']);
  const [f] = foes(b, [900]);
  b.deploy('suit_gaikotsu'); const u = b.units.find((x) => x.defId === 'suit_gaikotsu'); u.x = 500;
  b.damage(u, 1e9, f);
  let t = 0; while (u.down > 0 && t < 20) { b.update(1 / 8); t += 1 / 8; }
  b.damage(u, 1e9, f);
  check(Math.abs(t - 5) < 0.3 && !u.alive && b.allyDeaths === 1, `不死の会長: ${t.toFixed(1)}秒で立ち上がり、2回目はそのまま倒れる`);
}
{ // 狛犬: 3体同時。場にいる間は出せない
  const b = fresh(['jinmenken']);
  b.deploy('jinmenken');
  const n = b.allyCount('jinmenken');
  b.cooldowns = {};
  check(n === 3 && b.deployBlock('jinmenken') === 'same', `狛犬: 3体同時に出る。場にいる間は続けて出せない（${b.deployBlock('jinmenken')}）`);
}
{ // 銀河のチュパカブラ: 倒すと回復するが、毎秒3%まで
  const b = fresh(['chupacabra']);
  const fs = foes(b, [300, 305, 310], 1);
  b.deploy('chupacabra'); const u = b.units.find((x) => x.defId === 'chupacabra'); u.x = 280; u.hp = 1;
  for (const f of fs) b.attack(u, f);
  check(u.hp - 1 <= u.maxHp * R.healCapPerSec + 1, `銀河のチュパカブラ: 3体続けて倒しても、回復は毎秒の上限まで（最大体力の ${(((u.hp - 1) / u.maxHp) * 100).toFixed(1)}%）`);
}
{ // 龍神: 場の全員を回復、霊力は1体分
  const b = fresh(['kappa', 'zashiki', 'bigfoot']);
  b.deploy('kappa'); b.deploy('bigfoot'); b.deploy('zashiki'); b.cooldowns = {}; b.deploy('zashiki');
  const big = b.units.find((x) => x.defId === 'bigfoot'); big.x = 1000; big.hp = 1;
  b.update(1 / 8); b.update(1 / 8);
  check(big.hp > 1 && b.regenMul === 2 && b.energyCap === car.cap + 350, `龍神: 離れた味方も回復する。宝船のわらしは2体いても霊力は1体分（回復 ×${b.regenMul}、上限 +${b.energyCap - car.cap}）`);
}

// ---- 2〜4. 深夜の侵攻 ----
function play(stage, ids, seed, form = 4) {
  const rng = seeded(seed);
  const b = new Battle({ mode: 'invasion', stage, party: ids.map((id) => unit(id, form)), items: [], car, rng, headless: true });
  let n = 0, bossT = 0, bossStun = 0, stopped = 0, seen = 0;
  while (!b.result && b.time < 480 && n < 8000) {
    b.update(1 / 8);
    if (n % 2 === 0) autoPlay(b, rng);
    if (b.bossActive()) { bossT += 1 / 8; if (b.boss.stun > 0) bossStun += 1 / 8; }
    if (n % 8 === 0) for (const u of b.units) if (u.side === 'enemy') { seen++; if (u.stun > 0) stopped++; }
    n++;
  }
  return { b, win: b.result === 'win', hame: b.result === 'win' && b.stats.enemyAttacks === 0, stuck: !b.result, bossStun: bossT > 10 ? bossStun / bossT : 0, stopped: seen ? stopped / seen : 0 };
}
const ALL = IDKS.map((y) => y.id);
const pct = (x) => `${Math.round(x * 100)}%`;
function sweep(label, stages, { must = [], form = 4 } = {}) {
  let n = 0, win = 0, hame = 0, stuck = 0, maxBoss = 0, stop = 0;
  const pick = Object.fromEntries(ALL.map((id) => [id, { n: 0, w: 0 }]));
  const per = [];
  const hameList = [];
  for (const st of stages) {
    let w = 0;
    for (let i = 0; i < N; i++) {
      const rng = seeded(i * 131 + st.level * 7 + st.id.length);
      const rest = ALL.filter((id) => !must.includes(id)).sort(() => rng() - 0.5).slice(0, 5 - must.length);
      const ids = [...must, ...rest];
      const r = play(st, ids, i * 31 + 7, form);
      n++; if (r.win) { win++; w++; } if (r.hame) { hame++; hameList.push(`${st.id}（${ids.map((id) => unit(id, form).name).join('・')}、${Math.round(r.b.time)}秒）`); } if (r.stuck) stuck++;
      maxBoss = Math.max(maxBoss, r.bossStun); stop += r.stopped;
      for (const id of ids) { pick[id].n++; if (r.win) pick[id].w++; }
    }
    per.push(w / N);
  }
  out(`- ${label}: 勝率 ${pct(win / n)}（ステージごと ${pct(Math.min(...per))}〜${pct(Math.max(...per))}） / ハメ ${hame}/${n} / 決着がつかない ${stuck} / 敵が止まっていた時間 平均${pct(stop / n)} / ボスが止まっていた時間 最大${pct(maxBoss)}`);
  for (const h of hameList) out(`  - ハメ: ${h}`);
  return { win: win / n, hame, stuck, maxBoss, pick, per };
}
// --fit: 丑三つの侵攻で、同じコスト帯の採用時勝率がそろうように、第4形態の数値の倍率を合わせ込んで表示する
if (args.fit) {
  const ush = STAGES.map(ushiStage);
  const mul = Object.fromEntries(ALL.map((id) => [id, IDK_BY_ID[id].forms[3].statMul ?? CONFIG.growth.form4Mul]));
  const quiet = lines.length;
  for (let round = 0; round < Number(args.fit === true ? 5 : args.fit); round++) {
    const r = sweep(`合わせ込み ${round + 1}回目`, ush);
    for (const band of COST_BANDS) {
      const rate = (id) => r.pick[id].w / Math.max(1, r.pick[id].n);
      const mean = band.ids.reduce((s, id) => s + rate(id), 0) / band.ids.length;
      for (const id of band.ids) {
        mul[id] = Math.max(0.6, Math.min(3.0, mul[id] * (1 - 0.9 * (rate(id) - mean))));
        IDK_BY_ID[id].forms[3].statMul = mul[id];
      }
    }
  }
  console.log(Object.entries(mul).map(([id, v]) => `${id}:${v.toFixed(2)}`).join(','));
  process.exit(0);
}
const night = STAGES.map(nightStage);
const ushi = STAGES.map(ushiStage);
// --only=cc [--stages=N1-1,N4-1] … 足止めを重ねた編成の、深夜の侵攻だけを回して終わる（ハメの調べ直し用）
if (args.only === 'cc') { sweep('足止めを重ねた編成・深夜', night.filter((x) => !args.stages || String(args.stages).split(',').includes(x.id)), { must: ['kuchisake', 'yumeotoko', 'ittan'] }); process.exit(0); }
out('');
out('## 2. 第4形態の編成（5体を無作為）');
const base3 = sweep('深夜の侵攻・第3形態だけ（比べる用）', night, { form: 3 });
const n4 = sweep('深夜の侵攻・第4形態', night);
const u3 = sweep('丑三つの侵攻・第3形態だけ（比べる用）', ushi, { form: 3 });
const u4 = sweep('丑三つの侵攻・第4形態', ushi);
out('');
out('### 足止めを重ねた編成（噂の女王＋夢の王＋天の羽衣を必ず入れる）');
const cc = sweep('深夜の侵攻', night, { must: ['kuchisake', 'yumeotoko', 'ittan'] });
const ccU = sweep('丑三つの侵攻', ushi, { must: ['kuchisake', 'yumeotoko', 'ittan'] });
const cc2 = sweep('丑三つ・さらに炎虎と雷狼と湖の竜王も入れる（足止め・吹き飛ばしだけの5体）', ushi, { must: ['kuchisake', 'yumeotoko', 'ittan', 'nekoinu', 'nessie'] });
check(n4.hame + u4.hame + cc.hame + ccU.hame + cc2.hame === 0, 'ハメ（敵が一度も攻撃できずに終わる戦闘）が0');
check(n4.stuck + u4.stuck + cc.stuck + ccU.stuck + cc2.stuck === 0, '決着がつかない戦いが0');
check(Math.max(cc.maxBoss, ccU.maxBoss, cc2.maxBoss) < 0.5, 'ボスが半分以上の時間止まることがない');
check(u4.win < n4.win && u4.win <= 0.75, `丑三つの侵攻は、第4形態でも歯ごたえが残る（勝率 ${pct(u4.win)}）`);

out('');
out('## 3. 第4形態1種類だけの編成');
{
  const soloN = Math.max(4, Math.round(N / 3));
  const rows = [];
  for (const id of ALL) {
    const cnt = (stages) => stages.filter((st) => { let w = 0; for (let i = 0; i < soloN; i++) if (play(st, [id], i * 17 + 3).win) w++; return w > soloN / 2; }).length;
    rows.push({ id, night: cnt(night), ushi: cnt(ushi) });
  }
  for (const r of rows) out(`- ${unit(r.id).name}: 深夜 ${r.night}/25 ・ 丑三つ ${r.ushi}/25 で勝ち越し`);
  check(rows.every((r) => r.night < 25), '1種類だけで深夜の侵攻を全部勝てる第4形態が無い');
  check(rows.every((r) => r.ushi < 25), '1種類だけで丑三つの侵攻を全部勝てる第4形態が無い');
}

out('');
out('## 4. 同じコスト帯の第4形態どうしの、採用時勝率（丑三つの侵攻。全体の勝率との差）');
{
  let worst = 0;
  for (const band of COST_BANDS) {
    const vals = band.ids.map((id) => ({ id, d: Math.round((u4.pick[id].w / Math.max(1, u4.pick[id].n) - u4.win) * 100) }));
    const gap = Math.max(...vals.map((v) => v.d)) - Math.min(...vals.map((v) => v.d));
    worst = Math.max(worst, gap);
    out(`- ${band.name}: 開き ${gap}ポイント（${vals.map((v) => `${unit(v.id).name} ${v.d >= 0 ? '+' : ''}${v.d}`).join('、')}）`);
  }
  check(worst <= 10, `どのコスト帯も、開きが10ポイント以内（最大 ${worst}）`);
}
out('');
out(bad ? `問題 ${bad}件` : 'すべて OK');
if (args.out) writeFileSync(args.out, lines.join('\n') + '\n');
