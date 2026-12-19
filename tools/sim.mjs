// 動作確認と調整のための自動対戦。使い方: node tools/sim.mjs [レベル]
// それぞれのボスに「ルールを3つ守る遊び方」で挑み、勝てるか・仲間になるかを見る。
import { Battle } from '../js/battle.js';
import { BOSSES } from '../data/bosses.js';
import { unitDef } from '../js/state.js';
import { CONFIG } from '../data/config.js';

function seeded(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function party(level, ids) {
  const st = { yokai: {} };
  ids.forEach((id) => { st.yokai[id] = { count: 1, level, form: level >= 10 ? 2 : 1 }; });
  return ids.map((id) => unitDef(st, id));
}
const count = (b, id) => b.units.filter((u) => u.alive && u.side === 'ally' && (!id || u.defId === id)).length;
const find = (b, id) => b.units.find((u) => u.alive && u.side === 'ally' && u.defId === id);
const useOnce = (b, s, id) => { if (!s[id] && b.bossActive()) s[id] = b.useItem(id); };

// ふつうの遊び方: 壁を保ち、霊力を強化し、たまったら高い仲間から出す
export function brute(b, { max = 99, avoid = [], upgrade = true } = {}) {
  const ids = b.party.map((p) => p.id).filter((id) => !avoid.includes(id));
  if (ids.includes('zashiki') && count(b) < max) b.deploy('zashiki');
  const wall = ids.find((id) => b.partyById[id].role === 'wall');
  if (wall && count(b, wall) < 2 && count(b) < max) b.deploy(wall);
  const danger = b.units.some((u) => u.side === 'enemy' && u.x < 480);
  if (upgrade && !danger && b.time > 25 && b.nextEnergyLevel && b.energy >= b.nextEnergyLevel.cost) { b.upgradeEnergy(); return; }
  if (upgrade && !danger && b.time > 25 && b.nextEnergyLevel && b.energy < b.nextEnergyLevel.cost + 60) return;
  const sorted = [...ids].sort((a, c) => b.partyById[c].cost - b.partyById[a].cost);
  if (danger || b.energy >= b.energyInfo.cap * 0.55) {
    for (const id of sorted) { if (count(b) >= max) break; if (b.deploy(id)) break; }
  }
}

// 決めた順に、出せるものを1体出す
function pick(b, order, max = 99) {
  for (const id of order) { if (count(b) >= max) return false; if (b.partyById[id] && b.deploy(id)) return true; }
  return false;
}
const has = (b, id) => !!b.partyById[id];
const upgrade = (b) => { if (b.time > 25 && b.nextEnergyLevel && b.energy >= b.nextEnergyLevel.cost) b.upgradeEnergy(); };

export const SCENARIOS = {
  // 河童を1体だけ先に出して手下を受け、人面犬を1体だけ走らせ、座敷わらしに着いたらお菓子
  zashiki: { level: 2, ids: ['jinmenken', 'kappa'], items: ['candy'], play(b, s) {
    if (!count(b, 'kappa') && b.time < 3) b.deploy('kappa');
    if (b.time > 8 && !count(b, 'jinmenken')) b.deploy('jinmenken');
    const dog = find(b, 'jinmenken');
    if (dog && dog.x > 940 && b.boss.stun <= 0) b.useItem('candy');
  } },
  jinmenken: { level: 5, ids: ['jinmenken', 'kappa', 'kuchisake'], items: ['bone_meat'], play(b) {
    if (count(b) < 2) { if (!count(b, 'kappa')) b.deploy('kappa'); else if (!b.deploy('kuchisake')) b.deploy('jinmenken'); }
    if (b.bossActive() && b.boss.stun <= 0) b.useItem('bone_meat');
  } },
  kappa: { level: 4, ids: ['jinmenken', 'zashiki', 'ittan'], items: ['cucumber'], play(b, s) {
    if (b.time < 84) {
      b.order = 'hold';
      if (count(b) < 3) brute(b, { upgrade: false });
      if (b.bossActive() && b.boss.x < 520) useOnce(b, s, 'cucumber');
    } else { b.order = 'advance'; brute(b); useOnce(b, s, 'cucumber'); }
  } },
  // ずっと「待て」で線の所で戦う（前線に1体だけ、を避ける）。ボスが出たら口裂け女を優先
  ittan: { level: 7, ids: ['jinmenken', 'kappa', 'zashiki', 'hanako', 'kuchisake'], require: ['kuchisake'], items: [], play(b) {
    b.order = 'hold';
    b.deploy('zashiki');
    if (count(b, 'kappa') < 2) b.deploy('kappa');
    if (b.bossActive()) pick(b, ['kuchisake', 'hanako', 'kappa']);
    else if (b.energy > 300) pick(b, ['hanako', 'kappa']);
  } },
  hanako: { level: 5, ids: ['jinmenken', 'kappa', 'zashiki', 'ittan'], items: ['flashlight'], play(b, s) {
    brute(b);
    if (b.canKnock()) { if (b.knocks < 3) b.knock(); else b.call(); }
    useOnce(b, s, 'flashlight');
  } },
  kuchisake: { level: 7, ids: ['jinmenken', 'kappa', 'zashiki', 'hanako', 'ittan'], items: ['pomade'], play(b, s) {
    if (b.choice) b.answerChoice(2);
    brute(b);
    useOnce(b, s, 'pomade');
    if (b.bossActive() && b.boss.x < 420) b.useItem('pomade');
  } },
  tsuchinoko: { level: 9, ids: ['kappa', 'zashiki', 'hanako', 'chupacabra', 'bigfoot'], items: ['sake'], play(b) {
    brute(b);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.hp < b.boss.maxHp * 0.3) b.useItem('sake');
  } },
  // 壁を保ち、体力が半分を切ったらおとり人形で止めて一気に倒す
  chupacabra: { level: 11, ids: ['kappa', 'zashiki', 'hanako', 'tsuchinoko', 'kuchisake', 'ittan', 'jinmenken'], items: ['decoy'], play(b) {
    b.deploy('zashiki');
    upgrade(b);
    if (count(b, 'kappa') < 3) b.deploy('kappa');
    if (b.energy > 350 || b.bossActive()) pick(b, ['hanako', 'tsuchinoko', 'kuchisake', 'ittan', 'jinmenken']);
    if (b.bossActive() && b.boss.stun <= 0 && b.boss.hp < b.boss.maxHp * 0.5) b.useItem('decoy');
  } },
  bigfoot: { level: 13, ids: ['zashiki', 'hanako', 'tsuchinoko', 'chupacabra', 'kuchisake'], items: [], play(b) {
    b.order = 'hold';
    brute(b);
  } },
  // 「待て」で花子さんをためる → 音波装置 → すぐカメラ → 浮いている間だけ「進め」
  nessie: { level: 16, ids: ['kappa', 'zashiki', 'hanako', 'chupacabra'], items: ['sonic', 'camera'], play(b, s) {
    b.deploy('zashiki');
    upgrade(b);
    if (count(b, 'kappa') < 2) b.deploy('kappa');
    if (b.energy > 300) pick(b, count(b, 'hanako') < 6 ? ['hanako'] : ['chupacabra', 'hanako']);
    const boss = b.boss;
    if (!b.bossActive()) { b.order = 'hold'; return; }
    if (boss.state === 'submerged') {
      b.order = 'hold';
      if (count(b, 'hanako') >= 3 && b.useItem('sonic')) { if (!s.cam) s.cam = b.useItem('camera'); }
    } else {
      if (!s.cam && boss.stateAge < 3) s.cam = b.useItem('camera');
      b.order = boss.stateTimer > 2.5 ? 'advance' : 'hold';
    }
  } },
};

export function run(id, { level, seed = 1, policy } = {}) {
  const sc = SCENARIOS[id];
  const b = new Battle({
    stage: BOSSES[id], bossId: id, party: party(level ?? sc.level, sc.ids.slice(0, 5)),
    items: sc.items.map((i) => ({ id: i, count: CONFIG.itemCarry })), rng: seeded(seed),
  });
  const s = {};
  let n = 0;
  while (!b.result && b.time < 900) {
    b.update(1 / 30);
    if (n++ % 6 === 0) (policy || sc.play)(b, s);
  }
  return b;
}

if (typeof process !== 'undefined' && process.argv[1].endsWith('sim.mjs')) {
  const level = process.argv[2] ? Number(process.argv[2]) : undefined;
  for (const id of Object.keys(SCENARIOS)) {
    const out = [];
    for (let seed = 1; seed <= 5; seed++) {
      const b = run(id, { level, seed });
      const marks = b.rules.map((r) => (r.status === 'ok' ? 'o' : 'x')).join('');
      out.push(`${b.result || 'timeout'}${b.befriend ? '+仲間' : ''}(${marks})@${Math.round(b.time)}s`);
    }
    console.log(id.padEnd(11), `Lv${level ?? SCENARIOS[id].level}`.padEnd(5), out.join('  '));
  }
}
