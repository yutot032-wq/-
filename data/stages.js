// 侵攻（人間の拠点を攻める）の章とステージ。数値はすべて仮値。
// 各章はステージ5つ（最後がボス戦）。勝利条件は砦の体力を0にすること。ボス戦では、ボスがいる間は砦に攻撃が通らない。
// level … ステージの強さ（敵と砦にレベルの倍率がかかる。さらに data/fit.js の補正がかかる）。適正レベルの目安でもある。
// spawn … 敵の出現。firstDelay 秒後から interval 秒ごと。1体出るたび accel 倍して minInterval まで縮む。
//         table の weight は出やすさ、from は開戦から何秒後に解禁か。
// どのステージにも、突進する速攻（猟犬）か遠距離の敵を必ず混ぜる（仕様書7-2）。
const e = (id, weight, from = 0) => ({ id, weight, from });

export const CHAPTERS = [
  {
    n: 1, name: 'はずれの村', bg: 'village', fort: '見張り小屋', boss: 'boss_ryoyukai', baseLevel: 1, rumors: ['zashiki', 'ittan'],
    stages: [
      ['あぜ道', [e('murabito', 5), e('ryoken', 1, 25)]],
      ['鎮守の森の入口', [e('murabito', 4), e('ryoken', 2, 10)]],
      ['猟師小屋', [e('murabito', 3), e('ryoken', 2), e('ryoshi', 1, 15)]],
      ['村の広場', [e('murabito', 3), e('ryoken', 3), e('ryoshi', 2, 10)]],
      ['猟友会の集会所', [e('murabito', 3), e('ryoken', 2), e('ryoshi', 1, 20)]],
    ],
  },
  {
    n: 2, name: '町', bg: 'town', fort: '交番', boss: 'boss_keisatsu', baseLevel: 7, rumors: ['hanako', 'kuchisake'],
    stages: [
      ['町はずれの橋', [e('murabito', 3), e('kidotai', 2), e('ryoken', 1, 10)]],
      ['商店街', [e('murabito', 2), e('kidotai', 2), e('kisha', 1, 10), e('ryoken', 1)]],
      ['新聞社の前', [e('kidotai', 2), e('kisha', 2), e('ryoshi', 1), e('heishi', 1, 60)]],
      ['大通り', [e('kidotai', 3), e('kisha', 2), e('ryoken', 2), e('heishi', 1, 40)]],
      ['警察署', [e('kidotai', 2), e('kisha', 1), e('ryoken', 1), e('heishi', 1, 60)]],
    ],
  },
  {
    n: 3, name: '研究所', bg: 'lab', fort: '実験棟', boss: 'boss_kenkyu', baseLevel: 14, rumors: ['tsuchinoko', 'chupacabra'], evidenceChance: 0.7,
    stages: [
      ['研究所の門', [e('kidotai', 2), e('kagakusha', 2), e('ryoken', 1)]],
      ['標本室', [e('kagakusha', 3), e('kidotai', 2), e('robo', 1, 40)]],
      ['飼育棟', [e('kagakusha', 2), e('robo', 1, 20), e('ryoshi', 2), e('heishi', 1, 30)]],
      ['地下の実験場', [e('kagakusha', 3), e('robo', 2, 20), e('kisha', 1), e('heishi', 1, 30)]],
      ['所長室', [e('kagakusha', 2), e('robo', 1, 30), e('kidotai', 1), e('heishi', 1, 40)]],
    ],
  },
  {
    n: 4, name: '基地', bg: 'base', fort: '司令塔', boss: 'boss_shogun', baseLevel: 21, rumors: ['bigfoot'],
    stages: [
      ['検問所', [e('heishi', 3), e('ryoken', 2), e('kidotai', 1)]],
      ['演習場', [e('heishi', 3), e('ryoshi', 2), e('robo', 1, 30)]],
      ['格納庫', [e('heishi', 2), e('robo', 2, 15), e('kagakusha', 1)]],
      ['滑走路', [e('heishi', 4), e('robo', 2, 15), e('ryoken', 2), e('kagakusha', 1)]],
      ['司令部', [e('heishi', 3), e('robo', 1, 30), e('ryoshi', 1)]],
    ],
  },
  {
    n: 5, name: '人間の都', bg: 'capital', fort: '城門', boss: 'boss_ou', baseLevel: 28, rumors: ['nessie'],
    stages: [
      ['都の外壁', [e('murabito', 2), e('kidotai', 2), e('heishi', 2), e('ryoken', 2), e('ryoshi', 1)]],
      ['大時計の広場', [e('kidotai', 2), e('kisha', 2), e('heishi', 2), e('kagakusha', 1), e('ryoken', 1)]],
      ['議事堂', [e('heishi', 3), e('kagakusha', 2), e('robo', 1, 20), e('kisha', 1)]],
      ['王宮の庭', [e('heishi', 3), e('robo', 2, 10), e('kagakusha', 2), e('ryoshi', 2), e('ryoken', 2)]],
      ['玉座の間', [e('heishi', 3), e('kagakusha', 2), e('robo', 1, 30), e('kidotai', 2), e('ryoken', 1)]],
    ],
  },
];

// 報酬の霊玉（レベルが上がるほど育成の費用も増えるので、同じ形で増やす）
const stageOrbs = (level) => Math.round(40 + 16 * level + level * level);

// ---- 追加仕様08: 同じ仲間を何体でも出せるようになった分、どのステージも敵を増やした ----
// 章ごとの、敵が出る間隔の倍率（小さいほど、たくさん出る）。第1章はやさしいまま、章が進むほど押し寄せる
const SPAWN_MUL = [0.7, 0.55, 0.48, 0.43, 0.4];
const SPAWN_MIN_MUL = [0.62, 0.5, 0.44, 0.4, 0.36];
const ENEMY_MAX = [20, 26, 32, 36, 40]; // 場に同時にいられる敵の数（章ごと）
const FORT_MUL = 1.8; // 砦の体力の倍率

export const STAGES = [];
for (const ch of CHAPTERS) {
  ch.stages.forEach(([name, table], i) => {
    const level = ch.baseLevel + i;
    const last = i === ch.stages.length - 1;
    STAGES.push({
      id: `${ch.n}-${i + 1}`, chapter: ch.n, index: i + 1, name, level,
      bg: ch.bg, fortName: last ? `${ch.fort}（ボス）` : ch.fort,
      fortHp: Math.round((500 + 140 * i) * FORT_MUL),
      boss: last ? ch.boss : null,
      spawn: { firstDelay: 4, interval: (6 - 0.3 * i) * SPAWN_MUL[ch.n - 1], minInterval: (3.4 - 0.1 * i) * SPAWN_MIN_MUL[ch.n - 1], accel: 0.97, table },
      enemyMax: ENEMY_MAX[ch.n - 1],
      reward: { orbs: stageOrbs(level) },
      evidenceChance: ch.evidenceChance ?? 0.2,
    });
  });
}
// ---- 特別ステージ（章の外。第5章クリア後に侵攻の地図に出る高難度の1ステージずつ。何度でも挑めて、負けても何も失わない）----
// クリアすると、決まったIDKが第4形態へ進化できる（data/idk.js の forms[3].evolveBy: { stage }）。ステージを足すときは、ここに1つ足す。
// 落とした記録は state.invasion.special に入る（昼・深夜・丑三つの数には数えない）。
const WILD_POWER = 1.2; // 敵の体力と攻撃の倍率（tools/wildtest.mjs で、第3形態までの編成で15〜25%、第4形態を含む編成で40〜55%になるよう合わせる）
export const SPECIAL_STAGES = [
  {
    id: 'wild', special: true, chapter: 5, index: 0, name: '狂った荒野', level: 50, bg: 'wild',
    fortName: '荒野の酒場（ボス）', fortHp: 1500, boss: 'boss_mad_happy',
    spawn: { firstDelay: 3, interval: 4.6, minInterval: 2.8, accel: 0.97, table: [e('kage_dash', 3), e('kage_shot', 2), e('kage_mid', 3, 10), e('kage_big', 1, 40)] },
    reward: { orbs: stageOrbs(50) * 2 }, evidenceChance: 0.3,
    powerMul: WILD_POWER, repeatAdd: 0.5, // 深夜・丑三つと同じ決まり（同じ仲間は場に1体まで。続けて出すと再出撃が延びる）
    intro: '色の反転したハッピーが、荒野の酒場に立てこもっている。こっちのハッピーは、あれを「おれじゃない」と言っている。',
  },
];
export const STAGE_BY_ID = Object.fromEntries([...STAGES, ...SPECIAL_STAGES].map((s) => [s.id, s]));
export const NIGHT_LEVEL_ADD = 22; // 深夜の侵攻は、この分だけレベルが高い
const NIGHT_POWER = Number(globalThis.process?.env?.NIGHT_POWER || 2.4); // さらに敵の体力と攻撃にかかる倍率
const NIGHT_EARLY = 3; // 前の章ほど上乗せするレベル（章が1つ手前になるごと）
const NIGHT_REPEAT = 0.5; // 深夜・丑三つでは、同じIDKを続けて出すたびに再出撃がこの割合ずつ延びる（1種類だけで押し切れないように）

const NIGHT_SAME = 99; // 深夜・丑三つでも、同じIDKを何体でも出せる（追加仕様08。続けて出すと再出撃が延びる決まりは残す）

// 深夜・丑三つでは、遠距離の敵がいないステージ（1-1・1-2・2-1・4-1）にも、猟師が見回りに出る。
// 足止めを重ねた強い編成でも、敵が一度も攻撃できないまま終わらないようにするため（ハメの防止。仕様書7-2）。昼の侵攻は変えない。
const NIGHT_RANGED = ['ryoshi', 'kisha', 'kagakusha'];
function nightSpawn(stage) {
  if (stage.spawn.table.some((x) => NIGHT_RANGED.includes(x.id))) return stage.spawn;
  return { ...stage.spawn, table: [...stage.spawn.table, e('ryoshi', 2)] };
}
// 深夜の侵攻（クリア後の高難度版）
export function nightStage(stage) {
  return { ...stage, spawn: nightSpawn(stage), id: `N${stage.id}`, baseId: stage.id, night: true, level: stage.level + NIGHT_LEVEL_ADD + (5 - stage.chapter) * NIGHT_EARLY, powerMul: NIGHT_POWER, repeatAdd: NIGHT_REPEAT, sameMax: NIGHT_SAME, name: `深夜の${stage.name}` };
}
// 丑三つの侵攻（第4形態＝存在進化向けの最高難度。深夜の侵攻をすべて落とすと開く）
const USHI_LEVEL = 48; // どの章も、このレベルから（章の中で1つ進むごとに+1、章ごとに USHI_CHAPTER）
const USHI_CHAPTER = 2;
const USHI_POWER = Number(globalThis.process?.env?.USHI_POWER || 4.2); // 敵の体力と攻撃の倍率（tools/form4test.mjs で、第4形態の編成の勝率が6割前後になるよう合わせた）
export function ushiStage(stage) {
  const i = Number(stage.id.split('-')[1]) - 1;
  return { ...stage, spawn: nightSpawn(stage), id: `U${stage.id}`, baseId: stage.id, night: true, ushi: true, level: USHI_LEVEL + (stage.chapter - 1) * USHI_CHAPTER + i, powerMul: USHI_POWER, repeatAdd: NIGHT_REPEAT, sameMax: NIGHT_SAME, name: `丑三つの${stage.name}` };
}
// 噂がガセで「人間の待ち伏せ」だったときのステージ（その章の2つ目を短くしたもの）
function ambushStage(chapter) {
  const base = STAGE_BY_ID[`${Math.min(chapter, CHAPTERS.length)}-2`]; // 全ステージを落としたあとの噂は「第6章」扱いなので、最後の章のステージを使う
  return { ...base, id: `ambush-${chapter}`, ambush: true, name: '人間の待ち伏せ', fortName: '待ち伏せの陣', fortHp: base.fortHp * 0.6, reward: { orbs: Math.round(base.reward.orbs * 0.6) } };
}
export function stageById(id) {
  if (id.startsWith('N')) return nightStage(STAGE_BY_ID[id.slice(1)]);
  if (id.startsWith('U')) return ushiStage(STAGE_BY_ID[id.slice(1)]);
  if (id.startsWith('ambush-')) return ambushStage(Number(id.slice(7)));
  return STAGE_BY_ID[id];
}
