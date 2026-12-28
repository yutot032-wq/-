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
// ふつうの遊び方: 壁を保ち、霊力がたまったら高い仲間から出す
function brute(b, { max = 99, avoid = [] } = {}) {
  const ids = b.party.map((p) => p.id).filter((id) => !avoid.includes(id));
  if (b.allyCount() >= max) return;
  if (ids.includes('zashiki') && !b.allyCount('zashiki')) b.deploy('zashiki');
  const wall = ids.find((id) => b.partyById[id].role === 'wall' && !b.partyById[id].ability.statue);
  if (wall && b.allyCount(wall) < 2) b.deploy(wall);
  const danger = b.units.some((u) => u.side === 'enemy' && u.x < 480);
  if (danger || b.energy >= b.energyCap * 0.5) pick(b, ids.filter((id) => worth(b, id)).sort((a, c) => b.partyById[c].cost - b.partyById[a].cost));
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
  // 河童を1体だけ先に出して手下を受け、人面犬を1体だけ走らせ、座敷わらしに着いたらお菓子
  zashiki: { ids: ['jinmenken', 'kappa'], items: ['candy'], play(b) {
    if (!b.allyCount('kappa') && b.time < 3) b.deploy('kappa');
    if (b.time > 8 && !b.allyCount('jinmenken')) b.deploy('jinmenken');
    const dog = find(b, 'jinmenken');
    if (dog && dog.x > 940 && b.boss.stun <= 0) b.useItem('candy');
  } },
  jinmenken: { ids: ['jinmenken', 'kappa', 'kuchisake'], items: ['bone_meat'], play(b) {
    if (b.allyCount() < 2) { if (!b.allyCount('kappa')) b.deploy('kappa'); else if (!b.deploy('kuchisake')) b.deploy('jinmenken'); }
    if (b.bossActive() && b.boss.stun <= 0) b.useItem('bone_meat');
  } },
  kappa: { ids: ['jinmenken', 'zashiki', 'ittan', 'hanako', 'kuchisake'], items: ['cucumber'], play(b, s) {
    if (b.time < 92) {
      b.order = 'hold';
      brute(b, { max: b.bossActive() && b.boss.hp < b.boss.maxHp * 0.5 ? 1 : 3 }); // 早く倒しすぎないよう、ボスが弱ってきたら壁だけで待つ
      if (b.bossActive() && b.boss.x < 520) useOnce(b, s, 'cucumber');
    } else { b.order = 'advance'; brute(b); useOnce(b, s, 'cucumber'); }
  } },
  // ずっと「待て」で線の所で戦う（前線に1体だけ、を避ける）。ボスが出たら口裂け女を優先
  ittan: { ids: ['jinmenken', 'kappa', 'zashiki', 'hanako', 'kuchisake'], require: ['kuchisake'], items: [], play(b) {
    b.order = 'hold';
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.bossActive()) pick(b, ['kuchisake', 'hanako', 'kappa', 'jinmenken']);
    else if (b.energy > 300) pick(b, ['hanako', 'kappa', 'jinmenken']);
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
    if (b.bossActive() && b.boss.x < 420) b.useItem('pomade');
  } },
  tsuchinoko: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'bigfoot'], items: ['sake'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.hp < b.boss.maxHp * 0.3) b.useItem('sake'); // 足止めの耐性が切れているときに使う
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
  // 「待て」で花子さんをためる → 音波装置 → すぐカメラ → 浮いている間だけ「進め」
  nessie: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'tsuchinoko'], items: ['sonic', 'camera'], play(b, s) {
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.energy > 300) pick(b, ['hanako', 'chupacabra', 'tsuchinoko']);
    const boss = b.boss;
    if (!b.bossActive()) { b.order = 'hold'; return; }
    if (boss.state === 'submerged') {
      b.order = 'hold';
      if (b.allyCount('hanako') >= 2 && b.useItem('sonic')) s.wantCam = true;
    } else {
      if (!s.cam && boss.stateAge < 3.5) s.cam = b.useItem('camera');
      b.order = boss.stateTimer > 2.5 ? 'advance' : 'hold';
    }
  } },
  // ---- 追加仕様02 ----
  // 一反木綿（速攻役）を出して巻き付かせる。壁を切らさず、朧車に触れさせない
  turbo_baba: { ids: ['kappa', 'zashiki', 'ittan', 'hanako', 'kuchisake'], require: ['ittan'], items: [], play(b) {
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.time > 20 && b.allyCount('ittan') < 2) b.deploy('ittan');
    brute(b);
  } },
  // 一度立ち上がらせたら、地酒で止めて30秒以内に倒しきる
  suit_gaikotsu: { ids: ['kappa', 'zashiki', 'hanako', 'kuchisake', 'ittan'], items: ['sake'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.windUsed && b.boss.stun <= 0) b.useItem('sake');
  } },
  // 遠距離なしで60秒以内。あらわれたら、おとり人形で止めて一気に
  kinniku_neko: { ids: ['kappa', 'kuchisake', 'tsuchinoko', 'chupacabra', 'ittan'], items: ['decoy'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.time - b.bossSpawnTime > 4) b.useItem('decoy');
  } },
  // 水に関わる仲間なし。同じ種類を2体並べたまま倒す
  nekoinu: { ids: ['zashiki', 'hanako', 'tsuchinoko', 'chupacabra', 'bigfoot'], items: ['bone_meat'], play(b) {
    if (b.bossActive() && b.allyCount('hanako') < 2) b.deploy('hanako');
    if (b.bossActive() && b.allyCount('chupacabra') < 2) b.deploy('chupacabra');
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0) b.useItem('bone_meat');
  } },
  // 同時に4体まで。3体眠らされる前に、音波装置で止めて倒す
  yumeotoko: { ids: ['kappa', 'hanako', 'chupacabra', 'tsuchinoko', 'nekoinu'], items: ['sonic'], play(b) {
    if (b.allyCount() < 4) {
      if (!b.allyCount('kappa')) b.deploy('kappa');
      else if (b.energy > 250 || b.bossActive()) pick(b, ['nekoinu', 'hanako', 'chupacabra', 'tsuchinoko']);
    }
    if (b.bossActive() && b.boss.stun <= 0) b.useItem('sonic');
  } },
  // ---- 追加仕様05 ----
  // 大型なし。60秒までは「待て」で手下だけ相手にし、あらわれたら、おとり人形で遊ばせておく。60秒を過ぎたら倒す
  akachibi: { ids: ['kappa', 'zashiki', 'kuchisake', 'hanako', 'jinmenken'], items: ['decoy'], play(b) {
    if (b.time < 61) {
      b.order = 'hold';
      brute(b, { max: b.bossActive() && b.boss.hp < b.boss.maxHp * 0.5 ? 1 : 3 });
      if (b.bossActive() && b.boss.stun <= 0) b.useItem('decoy');
    } else { b.order = 'advance'; brute(b); if (b.bossActive() && b.boss.stun <= 0) b.useItem('decoy'); }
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
    // 筋肉ネコの攻撃が当たる（怯む）までは、河童と筋肉ネコだけで進む（火が当たる前に倒してしまわない）
    if (weak.status !== 'ok') {
      if (!b.allyCount('kappa')) b.deploy('kappa');
      else if (!b.allyCount('kinniku_neko')) b.deploy('kinniku_neko');
      else if (b.allyCount('kappa') < 2 && b.energy > 300) b.deploy('kappa');
      return;
    }
    // 同時に4体まで。筋肉ネコは先に出しておく
    if (b.allyCount() < 4) {
      if (!b.allyCount('kappa')) b.deploy('kappa');
      else if (b.energy > 250 || b.bossActive()) pick(b, ['kinniku_neko', 'kuchisake', 'hanako', 'kappa']);
    }
  } },
  // 遠距離なし。あらわれたらポマードで止めて、90秒以内に倒す
  hand: { ids: ['kappa', 'kuchisake', 'tsuchinoko', 'chupacabra', 'ittan'], items: ['pomade'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.time - b.bossSpawnTime > 3) b.useItem('pomade');
  } },
  // ずっと「待て」。飾り窓には近づかず、出てきた本体を遠距離で倒す。カメラで止める
  // 遠距離は連れていかない。本体が出てきて立ち止まるまでは「待て」。止まったらカメラで動きを止めて「進め」で本体だけを倒す
  doll: { ids: ['kappa', 'suit_gaikotsu', 'kuchisake', 'tsuchinoko', 'chupacabra'], items: ['camera'], play(b) {
    const out = b.bossActive() && b.time - b.bossSpawnTime > 5;
    b.order = out ? 'advance' : 'hold';
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (!b.allyCount('suit_gaikotsu')) b.deploy('suit_gaikotsu');
    if (b.energy > 250 || out) pick(b, ['chupacabra', 'tsuchinoko', 'kuchisake', 'suit_gaikotsu']);
    if (out && b.boss.stun <= 0) b.useItem('camera');
  } },
  // 水に関わる仲間なし。90秒までは「待て」、骨つき肉で気をそらす
  yeti: { ids: ['suit_gaikotsu', 'zashiki', 'hanako', 'kuchisake', 'chupacabra'], items: ['bone_meat'], play(b) {
    if (b.time < 91) {
      b.order = 'hold';
      brute(b, { max: b.bossActive() && b.boss.hp < b.boss.maxHp * 0.5 ? 2 : 4 });
      if (b.bossActive() && b.boss.stun <= 0 && b.boss.x < 620) b.useItem('bone_meat');
    } else { b.order = 'advance'; brute(b); if (b.bossActive() && b.boss.stun <= 0) b.useItem('bone_meat'); }
  } },
  // 速攻役なし。90秒までは「待て」、地酒で上きげんにさせる
  tengu: { ids: ['kappa', 'zashiki', 'hanako', 'tsuchinoko', 'bigfoot'], items: ['sake'], play(b) {
    if (b.time < 91) {
      b.order = 'hold';
      // 早く倒しすぎないよう、あらわれたら壁を中心に2体まで（弱ってきたら1体だけ）で受けて待つ。地酒は90秒を過ぎてから
      brute(b, { max: !b.bossActive() ? 4 : b.boss.hp < b.boss.maxHp * 0.6 ? 1 : 2, avoid: b.bossActive() ? ['tsuchinoko', 'hanako'] : [] });
    } else { b.order = 'advance'; brute(b); if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('sake'); }
  } },
  // 飛んでいる間は「待て」で手を出さない。降りてきたら懐中電灯で引き寄せて、「進め」で倒す
  mothman: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'tsuchinoko'], items: ['flashlight'], play(b) {
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.energy > 300) pick(b, ['hanako', 'chupacabra', 'tsuchinoko']);
    const boss = b.boss;
    if (!b.bossActive() || boss.state === 'flying') { b.order = 'hold'; return; }
    if (boss.stun <= 0 && boss.stateTimer > 4) b.useItem('flashlight');
    b.order = boss.stateTimer > 2.5 ? 'advance' : 'hold';
  } },
  // 大型なし。壁を厚くして朧車に近づけない。近づいたら音波装置で止める
  mega: { ids: ['kappa', 'suit_gaikotsu', 'hanako', 'chupacabra', 'nekoinu'], items: ['sonic'], play(b) {
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.allyCount('suit_gaikotsu') < 2) b.deploy('suit_gaikotsu');
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && (b.boss.x < 520 || b.boss.hp < b.boss.maxHp * 0.5)) b.useItem('sonic');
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
  // 昼: 遠距離なし。90秒までは「待て」で手下だけ受け、90秒を過ぎてから進んで倒す
  kinjiro: { ids: ['kappa', 'jinmenken', 'kuchisake', 'tsuchinoko', 'turbo_baba'], items: ['flashlight'], play(b) {
    if (b.time < 84) { b.order = 'hold'; if (b.allyCount('kappa') < 2) b.deploy('kappa'); if (b.allyCount() < 4) pick(b, ['tsuchinoko', 'jinmenken']); }
    else { b.order = 'advance'; brute(b); }
  } },
  // 夜: 遠距離なし。走り回る像を懐中電灯で止めて、出てから60秒以内に倒す
  'kinjiro@night': { trial: 'kinjiro', night: true, ids: ['kappa', 'jinmenken', 'kuchisake', 'tsuchinoko', 'turbo_baba'], items: ['flashlight'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0) b.useItem('flashlight');
  } },
  // ドールを入れない。壁を2枚保って倒される数をおさえ、近づいたらポマード
  suppai: { ids: ['kappa', 'suit_gaikotsu', 'hanako', 'zashiki', 'chupacabra'], items: ['pomade'], play(b) {
    b.order = 'hold';
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.allyCount('suit_gaikotsu') < 2) b.deploy('suit_gaikotsu');
    if (b.energy > 300 || b.bossActive()) pick(b, ['hanako', 'chupacabra']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < 800) b.useItem('pomade');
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
      if (b.boss.x < 900 && !b.allyCount('kinniku_neko')) b.deploy('kinniku_neko');
      // 筋肉ネコだけを線の先へ通す（線に着くあいだだけ「進め」。線を越えた仲間は、そのまま進む）
      const cat = find(b, 'kinniku_neko');
      if (cat && cat.x > b.frontX - 30 && cat.x < b.frontX + 46) b.order = 'advance';
      if (!b.allyCount('kappa') && !b.allyCount('suit_gaikotsu')) b.deploy('kappa');
      if (!b.allyCount('hanako')) b.deploy('hanako');
    }
  } },
  // 倒されるのは1体まで。壁を厚くして、油あげで止めている間に削る。尾が5本になる前（出てから約2分）に倒す
  kyubi: { ids: ['bigfoot', 'kappa', 'hanako', 'zashiki', 'nekoinu'], items: ['aburaage'], play(b) {
    b.order = 'hold';
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (!b.allyCount('bigfoot')) b.deploy('bigfoot');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.energy > 320 || b.bossActive()) pick(b, ['nekoinu', 'hanako', 'bigfoot']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < 700) b.useItem('aburaage');
  } },
  // だれも倒されない。ビッグフットを壁に、後ろから撃つ。近づいたら音波装置で止める。120秒以内
  gashadokuro: { ids: ['bigfoot', 'yeti', 'hanako', 'zashiki', 'nekoinu'], items: ['sonic'], play(b) {
    b.order = 'hold';
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('bigfoot') < 2) b.deploy('bigfoot');
    if (b.allyCount('yeti') < 2) b.deploy('yeti');
    if (b.energy > 330 || b.bossActive()) pick(b, ['nekoinu', 'hanako']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < 720) b.useItem('sonic');
  } },
  // ネッシーと同じ手順: 「待て」でためる → 音波装置 → すぐカメラ → 頭を出している間だけ「進め」
  kraken: { ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'tsuchinoko'], items: ['sonic', 'camera'], play(b, s) {
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (b.allyCount('kappa') < 2) b.deploy('kappa');
    if (b.energy > 300) pick(b, ['hanako', 'chupacabra', 'tsuchinoko']);
    const boss = b.boss;
    if (!b.bossActive()) { b.order = 'hold'; return; }
    if (boss.state === 'submerged') {
      b.order = 'hold';
      if (b.allyCount('hanako') >= 2) b.useItem('sonic');
    } else {
      if (!s.cam && boss.stateAge < 3.5) s.cam = b.useItem('camera');
      b.order = boss.stateTimer > 2.5 ? 'advance' : 'hold';
    }
  } },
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
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < 520) b.useItem('flashlight');
  } },
  // 近接はビッグフットだけ（2体まで）。あとは遠くから撃つ。毒にかかる仲間を増やさないよう、笹だんごで止めている間にけずる
  ponda: { ids: ['bigfoot', 'zashiki', 'hanako', 'doll', 'yukionna'], items: ['sasa_dango'], play(b) {
    b.order = 'hold';
    if (!b.allyCount('zashiki')) b.deploy('zashiki');
    if (!b.allyCount('bigfoot')) b.deploy('bigfoot');
    if (b.energy > 300 || b.bossActive()) pick(b, ['doll', 'hanako', 'yukionna']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.boss.x < 760) b.useItem('sasa_dango');
  } },
  // 水に関わる仲間は連れていかない。硬い壁で超ダメージを受け、音波装置で歌を止めている間に倒す
  ningyo: { ids: ['bigfoot', 'zashiki', 'hanako', 'kuchisake', 'chupacabra'], items: ['sonic'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.ccImmune <= 0 && b.time - b.bossSpawnTime > 2) b.useItem('sonic');
  } },
  // 90秒以内。カメラで円盤に隠れさせて、連れ去りを遅らせる
  alien: { ids: ['bigfoot', 'zashiki', 'hanako', 'nekoinu', 'kuchisake'], items: ['camera'], play(b) {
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
