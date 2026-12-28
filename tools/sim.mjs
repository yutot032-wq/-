// 腕試しを「ルールを3つ守る遊び方」で自動で遊び、仲間にできるかを確かめる（開発用）。
// 使い方: node tools/sim.mjs [レベルの上乗せ]
import { carCap, carStats } from '../js/state.js';
import { Battle } from '../js/battle.js';
import { TRIALS } from '../data/trials.js';
import { buildUnit } from '../js/state.js';
import { CONFIG } from '../data/config.js';

globalThis.__hour ??= Number((typeof process !== "undefined" && process.env.HOUR) || 12); // 検証は、端末の時刻に左右されないよう昼（12時）で回す。夜の二宮金次郎像は、夜を指定した戦闘で確かめる
export function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const formAt = (level) => (level >= CONFIG.growth.form3Level + 4 ? 3 : level >= CONFIG.growth.form2Level ? 2 : 1);
// 検証で使う朧車: その章までに上げられる段階の半分まで、どの項目も上げている前提（追加仕様08 P6-1）
export const chapterAt = (level) => (level <= 5 ? 1 : level <= 12 ? 2 : level <= 19 ? 3 : level <= 26 ? 4 : 5);
export const carAt = (level, share = 0.5) => { const lv = Math.round(carCap(chapterAt(level)) * share); return carStats(Object.fromEntries(CONFIG.carUp.items.map((it) => [it.id, lv]))); };
export const carTop = () => carStats(Object.fromEntries(CONFIG.carUp.items.map((it) => [it.id, CONFIG.carUp.max])));
const find = (b, id) => b.units.find((u) => u.alive && u.side === 'ally' && u.defId === id);
const useOnce = (b, s, id) => { if (!s[id] && b.bossActive()) s[id] = b.useItem(id); };
// 決めた順に、出せるものを1体出す
function pick(b, order) {
  for (const id of order) if (b.deploy(id)) return true;
  return false;
}
// 戦場の位置は、道のりの割合で決める（追加仕様08で戦場が1.4倍になった。0=朧車、1=ねぐら、「待て」の線は 0.42）
const at = (ratio) => CONFIG.lane.carX + (CONFIG.lane.nestX - CONFIG.lane.carX) * ratio;
const danger = (b) => b.units.some((u) => u.side === 'enemy' && u.x < at(0.35));
// 提灯: あぶなくないときに、時間とともに max 個まで灯す（上限の4割より高い提灯は灯さない）
function lamp(b, max = 4, spare = 60) {
  const lc = b.lanternCost();
  if (lc == null || b.lantern >= max || danger(b)) return false;
  if (b.energy >= lc + spare && lc <= b.energyCap * 0.4 && b.lantern < 1 + Math.floor(b.time / 12)) return b.lightLantern();
  return false;
}
// id の仲間を、場に n 体になるまで出す
const keep = (b, id, n = 1) => b.partyById[id] && b.allyCount(id) < n && b.deploy(id);
// ふつうの遊び方: 提灯を少しだけ灯し（灯しすぎると、はじめの出撃が遅れる）、壁を時間とともに厚くし、霊力がたまったら高い仲間から何体でも出す
// max … 場に出す数の上限 / avoid … 出さない仲間 / lamps … 灯す提灯の数 / walls … 壁の数の上限
function brute(b, { max = 99, avoid = [], lamps = 2, walls = 3 } = {}) {
  const ids = b.party.map((p) => p.id).filter((id) => !avoid.includes(id));
  lamp(b, lamps);
  if (b.allyCount() >= max) return;
  if (ids.includes('zashiki') && !b.allyCount('zashiki')) b.deploy('zashiki');
  const wall = ids.find((id) => b.partyById[id].role === 'wall' && !b.partyById[id].ability.statue);
  if (wall && b.allyCount(wall) < Math.min(walls, 2 + Math.floor(b.time / 40))) b.deploy(wall);
  if (b.allyCount() >= max) return;
  if (danger(b) || b.energy >= b.energyCap * 0.5) pick(b, ids.filter((id) => worth(b, id)).sort((a, c) => b.partyById[c].cost - b.partyById[a].cost));
}

// 「◯秒以上経ってから倒す」作法のための見はからい: 相手の体力が、残り時間のわりに減りすぎていたら false（攻め手を足すのをやめる）
function pace(b, T) {
  if (!b.bossActive()) return true;
  const left = Math.max(0, T - b.time);
  const all = Math.max(1, T - b.bossSpawnTime);
  return b.boss.hp / b.boss.maxHp > 0.25 + 0.7 * (left / all);
}
// T 秒までは「待て」で受けて待つ（提灯を灯し切る。場の数は少なめにして、相手の体力を減らしすぎない）。T 秒を過ぎたら true を返す
// walls … 待つ間に並べる壁（[id, 数]）/ hitters … 攻め手 / pre … 相手が出る前の数 / many・few … 出てからの数（体力が減りすぎていたら few）。座敷わらしは数えない
function stall(b, T, { walls = [], hitters = [], pre = 4, few = 2, many = 4 }) {
  if (b.time >= T) { b.order = 'advance'; return true; }
  b.order = 'hold';
  lamp(b, 8, 150);
  keep(b, 'zashiki');
  const n = b.allyCount() - b.allyCount('zashiki');
  const close = b.units.some((u) => u.side === 'enemy' && !u.isBoss && u.x < at(0.15)); // 手下が朧車のそばまで来たら、数を足して守る
  if (n >= (!b.bossActive() ? pre : pace(b, T) ? many : few) + (close ? 2 : 0)) return false;
  for (const [id, k] of walls) if (keep(b, id, k)) return false;
  pick(b, hitters);
  return false;
}
// 潜る相手（ネッシー・クラーケン）: 潜っている間は「待て」の線にいれば届かない。頭を出す少し前に歩きはじめ、いちばん早い仲間が届く直前に音波装置で浮かせる
function dive(b, s, need) {
  lamp(b, 4);
  keep(b, 'zashiki');
  keep(b, 'kappa', 3);
  if (b.energy > b.energyCap * 0.4) pick(b, ['hanako', 'chupacabra', 'tsuchinoko']);
  const boss = b.boss;
  if (!b.bossActive()) { b.order = 'hold'; return; }
  // いま歩きはじめたら、いちばん早い仲間が何秒で届くか（arrive）、いま何体が届いているか
  let arrive = Infinity;
  for (const u of b.units) {
    if (!u.alive || u.side !== 'ally' || u.hidden) continue;
    const gap = boss.x - boss.radius - u.x - u.radius - u.range - (u.ab.splashRadius ? u.ab.splashRadius + 40 : 0); // まわりを巻きこむ攻撃は、手下を狙っても届いてしまう
    arrive = Math.min(arrive, gap <= 0 ? 0 : gap / Math.max(1, u.speed));
  }
  const it = b.items.find((i) => i.id === 'sonic');
  const sonic = it && it.count > 0 && it.cd <= 0;
  if (boss.state === 'submerged') {
    if (arrive < 1.6 && sonic) b.useItem('sonic'); // もうすぐ届く: 浮かせる
    if (s.go) { b.order = 'advance'; if (!sonic && arrive < boss.stateTimer + 0.6) b.order = 'hold'; return; }
    b.order = 'hold';
    // 歩きはじめる: 音波装置があって花子さんがたまっているとき。無ければ、自分で頭を出すのに合わせる（出る前には届かない間合いで）
    if (sonic ? b.allyCount('hanako') >= need : arrive > boss.stateTimer + 0.6 && arrive < boss.stateTimer + 4) { s.go = true; b.order = 'advance'; }
  } else {
    s.go = false;
    if (!s.cam && boss.stateAge < 3.5) s.cam = b.useItem('camera');
    if (sonic && boss.stateTimer < 1.5 && arrive === 0) b.useItem('sonic'); // 届いているうちに、もう一度鳴らして潜らせない
    b.order = boss.stateTimer > 2.5 ? 'advance' : 'hold';
  }
}
// 出しても働けない仲間は出さない（ふつうの人がそうするように）: 穴の中のクラーケンは触手の届く所に敵が来てから、動かない像は敵が寄ってきてから
function worth(b, id) {
  const ab = b.partyById[id].ability;
  const near = (d) => b.units.some((u) => u.alive && u.side === 'enemy' && u.x - b.car.x < d);
  if (ab.hidden) return near(ab.hidden.reach);
  if (ab.statue) return near(CONFIG.rules.statueOffset + 260);
  return true;
}

// ---- 自動で遊ぶ（ふつうの遊び方。ルールは気にしない） ----
// opts.lantern … 提灯の灯し方: 'normal'=ようすを見ながら少しずつ / 'none'=まったく灯さない / 'first'=最初に灯し切ってから出撃する
// 同じ仲間を何体でも出せる（追加仕様08）。壁は時間とともに厚くし、霊力がたまったら、出せる仲間から出す
export function autoPlay(b, rng = Math.random, opts = {}) {
  if (b.choice) b.answerChoice(Math.floor(rng() * b.choice.options.length));
  if (b.canKnock()) b.call();
  const danger = b.units.some((u) => u.side === 'enemy' && u.x < 480);
  const how = opts.lantern ?? 'normal';
  const lc = b.lanternCost();
  if (lc != null && how !== 'none') {
    if (how === 'first') { if (b.energy >= lc) b.lightLantern(); if (!danger) return; }
    else if (!danger && b.energy >= lc + 60 && lc <= b.energyCap * 0.4 && b.lantern < 1 + Math.floor(b.time / 18)) b.lightLantern(); // 上限の4割より高い提灯は、灯さない（途中まで）
  }
  const ids = b.party.map((p) => p.id);
  const wall = ids.filter((id) => b.partyById[id].role === 'wall' && !b.partyById[id].ability.statue).sort((a, c) => b.partyById[a].cost - b.partyById[c].cost)[0];
  if (wall && b.allyCount(wall) < Math.min(5, 2 + Math.floor(b.time / 50))) b.deploy(wall);
  if (danger || b.energy >= b.energyCap * 0.45) {
    const order = ids.filter((id) => worth(b, id)).sort((a, c) => b.partyById[c].cost * (0.6 + rng() * 0.8) - b.partyById[a].cost * (0.6 + rng() * 0.8));
    for (const id of order) if (b.deploy(id)) break;
  }
}

// ids … 連れていく仲間（持っていない仲間は外して使う）。require … ルールを守るのに欠かせない仲間。
export const SCENARIOS = {
  // 河童を2体、先に歩かせて手下を受け、あとから人面犬を1体だけ走らせる（足が速いので、河童を追いこして先に着く）。人面犬が座敷わらしの目の前まで来てから、お菓子（早く使うと、河童までいっしょに通ってしまう）
  zashiki: { ids: ['jinmenken', 'kappa'], items: ['candy'], play(b) {
    keep(b, 'kappa', 2);
    if (b.time > 8 && !b.allyCount('jinmenken')) b.deploy('jinmenken');
    const dog = find(b, 'jinmenken');
    if (dog && dog.x > CONFIG.lane.nestX - 190 && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('candy');
  } },
  // 同時に3体まで。河童で受けて、口裂け女と人面犬でたたく。あらわれたら骨つき肉で止めて、60秒以内に倒す
  jinmenken: { ids: ['jinmenken', 'kappa', 'kuchisake'], items: ['bone_meat'], play(b) {
    if (b.allyCount() < 3) { if (!b.allyCount('kappa')) b.deploy('kappa'); else if (!b.deploy('kuchisake') && b.energy > 250) b.deploy('jinmenken'); }
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('bone_meat');
  } },
  // 水に関わる仲間なし（壁の河童は出せない）。120秒までは「待て」で、少ない数で受けて提灯を灯す。120秒を過ぎたら、きゅうりで気を引いて一気に倒す
  kappa: { ids: ['jinmenken', 'zashiki', 'ittan', 'hanako', 'kuchisake'], items: ['cucumber'], play(b) {
    const go = stall(b, 120, { hitters: ['jinmenken', 'ittan', 'hanako'], pre: 4, many: 3, few: 2 });
    if (go) brute(b, { lamps: 8 });
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && (go || b.boss.x < at(0.3))) b.useItem('cucumber');
  } },
  // ずっと「待て」で線の所で戦う（前線に1体だけ、を避ける）。あらわれる少し前から霊力をためて、口裂け女（刃物）を必ず当てる
  ittan: { ids: ['jinmenken', 'kappa', 'zashiki', 'hanako', 'kuchisake'], require: ['kuchisake'], items: [], play(b) {
    b.order = 'hold';
    const weak = b.rules.find((r) => r.kind === 'weak');
    keep(b, 'zashiki');
    keep(b, 'kappa', 3);
    if (b.time > 28 && weak.status !== 'ok') { if (b.bossActive()) keep(b, 'kuchisake', 2); if (b.energy < b.partyById.kuchisake.cost + 80) return; } // 口裂け女のぶんを残す
    lamp(b, 3);
    if (b.energy > 260 || b.bossActive()) pick(b, ['hanako', 'kappa', 'jinmenken']);
  } },
  hanako: { ids: ['jinmenken', 'kappa', 'zashiki', 'ittan'], items: ['flashlight'], play(b, s) {
    brute(b);
    if (b.canKnock()) { if (b.knocks < 3) b.knockDoor(); else b.call(); }
    useOnce(b, s, 'flashlight');
  } },
  kuchisake: { ids: ['jinmenken', 'kappa', 'zashiki', 'hanako', 'ittan'], items: ['pomade'], play(b, s) {
    if (b.choice) b.answerChoice(2);
    brute(b);
    useOnce(b, s, 'pomade');
    if (b.bossActive() && b.boss.x < at(0.29)) b.useItem('pomade');
  } },
  // 速攻役なし。体力が減ってきたら、足止めの耐性が切れているときに地酒で眠らせて、眠っている間に倒す（吹き飛ばす仲間は、耐性を付けてしまうので連れていかない）
  tsuchinoko: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'hand'], items: ['sake'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.hp < b.boss.maxHp * 0.3) b.useItem('sake');
  } },
  // 壁を保ち、体力が半分を切ったらおとり人形で止めて一気に倒す
  chupacabra: { ids: ['kappa', 'zashiki', 'hanako', 'tsuchinoko', 'kuchisake'], items: ['decoy'], play(b) {
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 3) b.deploy('kappa');
    if (b.energy > 350 || b.bossActive()) pick(b, ['hanako', 'tsuchinoko', 'kuchisake']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.hp < b.boss.maxHp * 0.5) b.useItem('decoy');
  } },
  bigfoot: { ids: ['zashiki', 'hanako', 'tsuchinoko', 'chupacabra', 'kuchisake'], items: [], play(b) {
    b.order = 'hold';
    brute(b);
  } },
  // 「待て」で花子さんをためる → 歩いて近づき、届く少し前に音波装置 → すぐカメラ。潜っている間は手を出さない（潜るときの波で線まで戻される）
  nessie: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'tsuchinoko'], items: ['sonic', 'camera'], play(b, s) { dive(b, s, 4); } },
  // ---- 追加仕様02 ----
  // 一反木綿（速攻役）を出して巻き付かせる。壁を切らさず、朧車に触れさせない
  turbo_baba: { ids: ['kappa', 'zashiki', 'ittan', 'hanako', 'kuchisake'], require: ['ittan'], items: [], play(b) {
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.time > 20 && b.allyCount('ittan') < 2) b.deploy('ittan');
    brute(b);
  } },
  // 近づいてきたら地酒で一杯付き合う。一度立ち上がらせたら、もう一度地酒で止めて30秒以内に倒しきる
  suit_gaikotsu: { ids: ['kappa', 'zashiki', 'hanako', 'kuchisake', 'ittan'], items: ['sake'], play(b, s) {
    brute(b);
    if (!b.bossActive() || b.boss.stun > 0 || b.boss.ccImmune > 0) return;
    if (!s.first && b.boss.x < at(0.7)) s.first = b.useItem('sake');
    else if (b.boss.windUsed) b.useItem('sake');
  } },
  // 遠距離なしで60秒以内。あらわれたら、おとり人形で止めて一気に
  kinniku_neko: { ids: ['kappa', 'kuchisake', 'tsuchinoko', 'chupacabra', 'ittan'], items: ['decoy'], play(b) {
    brute(b, { lamps: 1, walls: 2 }); // 時間が短いので、提灯は1つだけにして出撃を急ぐ
    if (b.bossActive() && b.boss.stun <= 0 && b.time - b.bossSpawnTime > 4) b.useItem('decoy');
  } },
  // 水に関わる仲間なし。同じ種類を3体並べたまま倒す
  nekoinu: { ids: ['zashiki', 'hanako', 'tsuchinoko', 'chupacabra', 'bigfoot'], items: ['bone_meat'], play(b) {
    if (b.bossActive() && b.allyCount('hanako') < 3) b.deploy('hanako');
    if (b.bossActive() && b.allyCount('chupacabra') < 3) b.deploy('chupacabra');
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0) b.useItem('bone_meat');
  } },
  // 同時に4体まで。壁役は夢に落ちやすいので、体力の高いネッシーを前に置き、後ろから撃つ。時間との勝負なので提灯は灯さない。眠らされる数が増える前に、音波装置で止めて倒す
  yumeotoko: { ids: ['nessie', 'nekoinu', 'hanako', 'lion', 'tengu'], items: ['sonic'], play(b) {
    if (b.allyCount() < 4) {
      if (!b.allyCount('nessie')) b.deploy('nessie');
      else if (b.energy > 350 || b.bossActive()) pick(b, ['lion', 'nekoinu', 'hanako', 'tengu']);
    }
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('sonic');
  } },
  // 大型なし。80秒までは「待て」で、河童1〜2体だけで受けて、おとり人形で遊ばせておく（数を出すと、すぐ倒してしまう）。80秒を過ぎたら倒す
  akachibi: { ids: ['kappa', 'zashiki', 'kuchisake', 'hanako', 'jinmenken'], items: ['decoy'], play(b) {
    const go = stall(b, 80, { walls: [['kappa', 2]], hitters: ['kappa'], pre: 2, many: 1, few: 1 });
    if (go) brute(b, { lamps: 8 });
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && (go || b.boss.x < at(0.5))) b.useItem('decoy');
  } },
  // 壁を切らさず朧車に触れさせない。弱ってきたらカメラで止めて、10秒以内に倒す
  sky_fish: { ids: ['kappa', 'zashiki', 'kuchisake', 'hanako', 'ittan'], items: ['camera'], play(b, s) {
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    brute(b);
    if (b.bossActive() && b.boss.hp < b.boss.maxHp * 0.22 && (s.cam == null || b.time - s.cam > 9.5) && b.useItem('camera')) s.cam = b.time;
  } },
  // 同時に4体まで。お菓子で気をそらして、120秒以内に倒す
  yokaiz: { ids: ['kappa', 'kuchisake', 'hanako', 'turbo_baba'], items: ['candy'], play(b) {
    if (b.allyCount() < 4) {
      if (!b.allyCount('kappa')) b.deploy('kappa');
      else if (b.energy > 200 || b.bossActive()) pick(b, ['kuchisake', 'hanako', 'turbo_baba', 'kappa']);
    }
    if (b.bossActive() && b.boss.stun <= 0) b.useItem('candy');
  } },
  // 問いかけには「言わない」。同時に4体まで。火を持つ仲間（筋肉ネコ）の攻撃を当てる
  yukionna: { ids: ['kappa', 'kinniku_neko', 'kuchisake', 'hanako'], require: ['kinniku_neko'], items: [], play(b) {
    if (b.choice) b.answerChoice(0);
    const weak = b.rules.find((r) => r.kind === 'weak');
    lamp(b, 2);
    if (b.allyCount() >= 4) return;
    // 筋肉ネコの攻撃が当たる（怯む）までは、河童と筋肉ネコだけで進む（火が当たる前に倒してしまわない）
    if (weak.status !== 'ok') {
      if (b.allyCount('kappa') < 2) b.deploy('kappa');
      else if (!b.allyCount('kinniku_neko')) b.deploy('kinniku_neko');
      else if (b.allyCount('kappa') < 3 && b.energy > 300) b.deploy('kappa');
      return;
    }
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    else if (b.energy > 250 || b.bossActive()) pick(b, ['kinniku_neko', 'kuchisake', 'hanako', 'kappa']);
  } },
  // 遠距離なし。あらわれたらポマードで止めて、90秒以内に倒す
  hand: { ids: ['kappa', 'kuchisake', 'tsuchinoko', 'chupacabra', 'ittan'], items: ['pomade'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.time - b.bossSpawnTime > 3) b.useItem('pomade');
  } },
  // 本体が出てきて立ち止まるまでは「待て」で壁と花子さんを並べる（線からは飾り窓に届かない）。止まったらカメラで動きを止めて「進め」。壁を前にして、倒される数をおさえる
  doll: { ids: ['kappa', 'suit_gaikotsu', 'hanako', 'zashiki', 'chupacabra'], items: ['camera'], play(b) {
    const out = b.bossActive() && b.time - b.bossSpawnTime > 5;
    b.order = out ? 'advance' : 'hold';
    lamp(b, 2);
    keep(b, 'zashiki');
    keep(b, 'kappa', 3);
    keep(b, 'suit_gaikotsu', 2);
    if (b.energy > b.energyCap * 0.5 || out) pick(b, ['hanako', 'chupacabra', 'suit_gaikotsu', 'kappa']);
    if (out && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('camera');
  } },
  // 水に関わる仲間なし。120秒までは「待て」で、スーツ骸骨を中心に少ない数で受けて待つ。120秒を過ぎたら、骨つき肉で気をそらして倒す
  yeti: { ids: ['suit_gaikotsu', 'zashiki', 'hanako', 'kuchisake', 'chupacabra'], items: ['bone_meat'], play(b) {
    const go = stall(b, 120, { walls: [['suit_gaikotsu', 3]], hitters: ['chupacabra', 'suit_gaikotsu'], pre: 5, many: 5, few: 3 });
    if (go) brute(b, { lamps: 8 });
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && (go || b.boss.x < at(0.3))) b.useItem('bone_meat');
  } },
  // 速攻役なし。120秒までは「待て」で、河童を中心に少ない数で受けて待つ。地酒は120秒を過ぎてから
  tengu: { ids: ['kappa', 'zashiki', 'hanako', 'tsuchinoko', 'bigfoot'], items: ['sake'], play(b) {
    const go = stall(b, 120, { walls: [['kappa', 4]], hitters: ['kappa'], pre: 5, many: 4, few: 3 });
    if (go) brute(b, { lamps: 8 });
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && (go || b.boss.x < at(0.3))) b.useItem('sake');
  } },
  // 飛んでいる間は「待て」で手を出さない（線にいれば届かない）。ビッグフットを前に、後ろから撃つ。降りてきたら懐中電灯で引き寄せて、「進め」で倒す
  mothman: { ids: ['bigfoot', 'zashiki', 'hanako', 'nekoinu', 'hand'], items: ['flashlight'], play(b) {
    keep(b, 'zashiki');
    keep(b, 'bigfoot', 2);
    lamp(b, 3);
    pick(b, ['nekoinu', 'hanako', 'hand']);
    const boss = b.boss;
    if (!b.bossActive() || boss.state === 'flying') { b.order = 'hold'; return; }
    if (boss.stun <= 0 && boss.ccImmune <= 0 && boss.stateTimer > 4) b.useItem('flashlight');
    b.order = boss.stateTimer > 2.5 ? 'advance' : 'hold';
  } },
  // 大型なし。壁を厚くして朧車に近づけない。近づいたら音波装置で止める
  mega: { ids: ['kappa', 'suit_gaikotsu', 'hanako', 'chupacabra', 'nekoinu'], items: ['sonic'], play(b) {
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.allyCount('suit_gaikotsu') < 2) b.deploy('suit_gaikotsu');
    brute(b, { lamps: 4, walls: 4 }); // 長い戦いになるので、提灯を多めに灯す
    if (b.bossActive() && b.boss.stun <= 0 && (b.boss.x < at(0.38) || b.boss.hp < b.boss.maxHp * 0.5)) b.useItem('sonic');
  } },
  // ---- 追加仕様06 ----
  // 大型なし。5人が出たらお菓子で止めて、90秒以内に全員倒す
  ojisan: { ids: ['jinmenken', 'kappa', 'zashiki', 'ittan', 'akachibi'], items: ['candy'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('candy');
  } },
  // 火力役なし。河童（回復の力）を当てる。半分までは少ない数で削り、半分を切る手前で数をそろえて一気に倒す
  amanojaku: { ids: ['kappa', 'jinmenken', 'hanako', 'zashiki', 'kuchisake'], items: [], play(b) {
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    const boss = b.bossActive() ? b.boss : null;
    if (boss && boss.hp > boss.maxHp * 0.62) { if (b.allyCount() < 5) pick(b, ['hanako', 'kappa']); }
    else pick(b, ['kuchisake', 'hanako', 'jinmenken', 'kappa']);
  } },
  // 昼: 遠距離なし。100秒までは「待て」で手下だけ受けて提灯を灯し、それから進んで、120秒を過ぎてから倒す
  kinjiro: { ids: ['kappa', 'jinmenken', 'kuchisake', 'tsuchinoko', 'turbo_baba'], items: ['flashlight'], play(b) {
    if (b.time < 100) { b.order = 'hold'; lamp(b, 8); keep(b, 'kappa', 4); if (b.allyCount() < 8 && b.energy > b.energyCap * 0.5) pick(b, ['tsuchinoko', 'jinmenken']); }
    else { b.order = 'advance'; brute(b, { lamps: 8, max: b.time < 120 && b.bossActive() && b.boss.hp < b.boss.maxHp * 0.5 ? 0 : 99 }); }
  } },
  // 夜: 遠距離なし。走り回る像を懐中電灯で止めて、出てから60秒以内に倒す
  'kinjiro@night': { trial: 'kinjiro', night: true, ids: ['kappa', 'jinmenken', 'kuchisake', 'tsuchinoko', 'turbo_baba'], items: ['flashlight'], play(b) {
    brute(b, { lamps: 1, walls: 2 }); // 時間が短いので、提灯は1つだけにして出撃を急ぐ
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('flashlight');
  } },
  // ドールを入れない。壁を2枚保って倒される数をおさえ、近づいたらポマード
  suppai: { ids: ['kappa', 'suit_gaikotsu', 'hanako', 'zashiki', 'chupacabra'], items: ['pomade'], play(b) {
    b.order = 'hold';
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.allyCount('suit_gaikotsu') < 2) b.deploy('suit_gaikotsu');
    if (b.energy > 300 || b.bossActive()) pick(b, ['hanako', 'chupacabra']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < at(0.65)) b.useItem('pomade');
  } },
  // ねぐらに触れない＝ずっと「待て」。花子さんの射程は土蜘蛛より長い。火を持つ筋肉ネコは、近づいてきたときに1体だけ出す。立ち止まっていれば巣にかからない
  tsuchigumo: { ids: ['kappa', 'zashiki', 'hanako', 'kinniku_neko', 'suit_gaikotsu'], require: ['kinniku_neko'], items: [], play(b) {
    b.order = 'hold';
    // 巣は土蜘蛛の少し前に張られる。あとから歩いてくる仲間がかかるので、出てくる前に並べ終えて、出てからは筋肉ネコと、倒れた壁の補充だけ
    if (!b.bossActive()) {
      if (!b.allyCount('zashiki')) b.deploy('zashiki');
      if (b.allyCount('kappa') < 2) b.deploy('kappa');
      if (b.allyCount('hanako') < 2) b.deploy('hanako');
      if (b.allyCount('suit_gaikotsu') < 2 && b.energy > 300) b.deploy('suit_gaikotsu');
    } else {
      if (b.boss.x < at(0.75) && !b.allyCount('kinniku_neko')) b.deploy('kinniku_neko');
      // 筋肉ネコだけを線の先へ通す（線に着くあいだだけ「進め」。線を越えた仲間は、そのまま進む）
      const cat = find(b, 'kinniku_neko');
      if (cat && cat.x > b.frontX - 30 && cat.x < b.frontX + 46) b.order = 'advance';
      if (!b.allyCount('kappa') && !b.allyCount('suit_gaikotsu')) b.deploy('kappa');
      if (!b.allyCount('hanako')) b.deploy('hanako');
    }
  } },
  // 倒されるのは1体まで。体力の高いビッグフットを前に置き、後ろから3種類の撃ち手で撃つ。油あげで止めている間に削り、尾が5本になる前（出てから約2分）に倒す
  kyubi: { ids: ['bigfoot', 'zashiki', 'hanako', 'nekoinu', 'hand'], items: ['aburaage'], play(b) {
    b.order = 'hold';
    keep(b, 'zashiki');
    if (!keep(b, 'bigfoot', 1) && !b.allyCount('bigfoot')) return; // まずビッグフット（前に立つ仲間）を出してから
    lamp(b, 3);
    pick(b, ['nekoinu', 'hanako', 'hand']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < b.frontX + 170) b.useItem('aburaage');
  } },
  // だれも倒されない。体力の高いビッグフットを先に出して前に置き、後ろから3種類の撃ち手で撃つ（同じ仲間ばかりだと、次が出るのが遅くなる）。なぐり合いになったら音波装置で止める。120秒以内
  gashadokuro: { ids: ['bigfoot', 'hand', 'hanako', 'zashiki', 'nekoinu'], items: ['sonic'], play(b) {
    b.order = 'hold';
    keep(b, 'zashiki');
    if (!keep(b, 'bigfoot', 1) && !b.allyCount('bigfoot')) return; // まずビッグフット（前に立つ仲間）を出してから
    lamp(b, 3);
    pick(b, ['nekoinu', 'hanako', 'hand']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < b.frontX + 170) b.useItem('sonic'); // なぐり合いになってから使う
  } },
  // ネッシーと同じ手順: 「待て」でためる → 歩いて近づき、届く少し前に音波装置 → すぐカメラ。頭を出していない間は手を出さない
  kraken: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'tsuchinoko'], items: ['sonic', 'camera'], play(b, s) { dive(b, s, 3); } },
  // 場には2体まで。削っておいて、残り少なくなったらカメラで正体を写し、解けている間に倒す
  doppel: { ids: ['bigfoot', 'nekoinu', 'chupacabra', 'hanako', 'kappa'], items: ['camera'], play(b) {
    if (b.allyCount() < 2) { if (!b.allyCount('bigfoot')) b.deploy('bigfoot'); else pick(b, ['nekoinu', 'chupacabra', 'hanako', 'kappa']); }
    const boss = b.bossActive() ? b.boss : null;
    if (boss && boss.state !== 'unmasked' && boss.hp < boss.maxHp * 0.32) b.useItem('camera');
  } },
  // 早撃ちに勝つ。壁を前に出して朧車に近づけない。近づいたらおとり人形
  happy: { ids: ['bigfoot', 'kappa', 'kuchisake', 'chupacabra', 'nekoinu'], items: ['decoy'], play(b) {
    if (b.choice) b.answerChoice(0);
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.time - b.bossSpawnTime > 3) b.useItem('decoy');
  } },
  // ---- 追加仕様07 ----
  // 「いっしょに渡ろう」と答える。待ての線で受けて、飛び越えてきたら後ろの仲間でたたく。朧車に近づいたら懐中電灯
  bunnyman: { ids: ['jinmenken', 'kappa', 'zashiki', 'hanako', 'ittan'], items: ['flashlight'], play(b) {
    if (b.choice) b.answerChoice(2);
    b.order = 'hold';
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < at(0.38)) b.useItem('flashlight');
  } },
  // 近接はビッグフットだけ（2体まで）。提灯を灯して、あとは遠くから大勢で撃つ。毒にかかる仲間を増やさないよう、笹だんごで止めている間にけずる
  ponda: { ids: ['bigfoot', 'zashiki', 'hanako', 'doll', 'yukionna'], items: ['sasa_dango'], play(b) {
    b.order = 'hold';
    lamp(b, 4);
    keep(b, 'zashiki');
    keep(b, 'bigfoot', 1);
    if (b.energy > b.energyCap * 0.45 || b.bossActive()) pick(b, ['hanako', 'doll', 'yukionna']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < at(0.62)) b.useItem('sasa_dango');
  } },
  // 水に関わる仲間は連れていかない。体力の高いポンダを前に置いて超ダメージを受けさせ、「待て」のまま後ろに撃ち手をためる。そろったら（か、ポンダが弱ってきたら）みんなで進んで、ポンダが倒れる前に倒す。撃たれはじめたら音波装置で歌を止める
  ningyo: { ids: ['ponda', 'hanako', 'hand', 'chupacabra', 'zashiki'], items: ['sonic'], play(b, s) {
    if (!keep(b, 'ponda', 1) && !b.allyCount('ponda')) return; // まずポンダ（前に立つ仲間）を出してから
    keep(b, 'zashiki');
    lamp(b, 3);
    pick(b, ['hanako', 'hand', 'chupacabra']);
    const front = Math.max(0, ...b.units.filter((u) => u.alive && u.side === 'ally').map((u) => u.x));
    const near = b.bossActive() && b.boss.x - front < 440;
    const tank = find(b, 'ponda');
    if (near && (b.allyCount('hanako') + b.allyCount('hand') >= 4 || !tank || tank.hp < tank.maxHp * 0.8)) s.go = true;
    b.order = s.go ? 'advance' : 'hold';
    if (near && b.boss.x - front < 395 && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('sonic');
  } },
  // 100秒以内。ビッグフットを壁に、後ろから3種類の撃ち手で撃つ。カメラで円盤に隠れさせて、連れ去りを遅らせる
  alien: { ids: ['bigfoot', 'zashiki', 'hanako', 'nekoinu', 'hand'], items: ['camera'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.time - b.bossSpawnTime > 4) b.useItem('camera');
  } },
  // 火を持つ仲間は連れていかない。河童とクリティカル人魚（水に関わる仲間）の攻撃で炎を弱め、ビッグフットと天狗の吹き飛ばしで溜めを止める
  lion: { ids: ['bigfoot', 'kappa', 'ningyo', 'zashiki', 'tengu'], items: [], play(b) {
    if (b.bossActive() && !b.allyCount('ningyo')) b.deploy('ningyo'); // 相手が出てきたら、人魚を後ろに置いて撃たせる
    brute(b);
  } },
};

export function run(id, { levelAdd = 2, seed = 1, ids } = {}) {
  const sc = SCENARIOS[id];
  const tid = sc.trial || id; // 昼と夜で相手が変わる腕試しは、夜のぶんを別の手順として持つ
  const level = TRIALS[tid].level + levelAdd;
  const party = (ids || sc.ids).slice(0, 5).map((y) => buildUnit(y, { count: 1, level, form: formAt(level) }, !!sc.night));
  const b = new Battle({
    mode: 'trial', stage: TRIALS[tid], bossId: tid, party, car: carAt(level), night: !!sc.night,
    items: sc.items.map((i) => ({ id: i, count: CONFIG.rules.itemCarry })), rng: seeded(seed), headless: true,
  });
  const s = {};
  let n = 0;
  while (!b.result && b.time < 480 && n < 20000) {
    b.update(1 / 20);
    if (n++ % 4 === 0) sc.play(b, s);
  }
  return b;
}

if (typeof process !== 'undefined' && process.argv[1] && process.argv[1].endsWith('sim.mjs')) {
  const levelAdd = process.argv[2] ? Number(process.argv[2]) : 2;
  for (const id of Object.keys(SCENARIOS)) {
    const outp = [];
    let friends = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const b = run(id, { levelAdd, seed });
      if (b.befriend) friends++;
      if (seed <= 4) outp.push(`${b.result || '時間切れ'}(${b.rules.map((r) => (r.status === 'ok' ? 'o' : 'x')).join('')})@${Math.round(b.time)}秒`);
    }
    console.log(id.padEnd(11), `Lv${TRIALS[SCENARIOS[id].trial || id].level + levelAdd}`.padEnd(5), `仲間化 ${friends}/10 `, outp.join(' '));
  }
}
