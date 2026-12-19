// ゲーム全体の設定（すべて仮値）。ここを書き換えるだけで調整できる。
export const CONFIG = {
  title: '未確認大都市',
  screen: { w: 1280, h: 720 },

  // ---- 戦闘 ----
  lane: {
    carX: 120, // 調査車両の中心
    nestX: 1160, // 巣の中心
    groundY: 440, // 地面の高さ
    spawnOffset: 50, // 車・巣からどれだけ離れた所に出現するか
  },
  // 霊力。levels[0] が開始時。戦闘中に cost を払うと次の段階へ強化できる。
  energy: {
    start: 100,
    levels: [
      { cap: 500, regen: 10 },
      { cap: 750, regen: 13, cost: 200 },
      { cap: 1000, regen: 16, cost: 400 },
    ],
  },
  range: { none: 0, near: 14, mid: 170, far: 320 }, // 射程（相手との隙間、px）
  speed: { none: 0, verySlow: 18, slow: 30, slowish: 38, normal: 50, fastish: 62, fast: 80 }, // 移動速度（px/秒）
  size: { small: 20, normal: 26, large: 42, huge: 64 }, // 当たり判定の半径
  baseRadius: 55, // 車・巣の当たり判定の半径
  maxAllies: 30, // 場に出せる仲間の上限
  dashSpeedMul: 4, // 口裂け女の「一気に走る」の速度倍率
  bossKnockbackResist: 0.3, // ボスは吹き飛ばしを何割だけ受けるか
  flyHeight: 56, // 飛行する怪異が浮く高さ
  holdLineRatio: 0.42, // 「待て」のとき仲間が止まる位置（車→巣の何割の所か）
  holdBand: 40, // 「待て」の線の幅。これより先へ出た仲間は「待て」でも止まらない
  stationaryBossOffset: 130, // 動かないボスが巣からどれだけ手前に立つか
  escortArriveOffset: 110, // 「届ける」作法で、巣からこの距離まで来たら到着
  escortCountZone: 140, // 到着の瞬間、巣からこの距離にいる仲間を「届いた数」に数える

  // ---- 編成 ----
  partyMax: 5, // 出撃する怪異の数
  loadoutMax: 3, // 車に積む道具の種類
  itemCarry: 3, // 1回の戦闘で使える、道具1種類あたりの個数

  // ---- 育成 ----
  growth: {
    maxLevel: 30,
    perLevel: 0.08, // レベル1つごとの体力・攻撃の伸び
    costA: 20, costB: 12, costC: 1.0, // レベルを上げる霊玉 = A + B*Lv + C*Lv*Lv
    form2Level: 10,
    form3Level: 20,
    form2Mul: 1.2, // 第2形態の体力・攻撃の倍率
    form3Mul: 1.25, // 第3形態で更にかかる倍率
    dupBonus: 0.03, // 同じ怪異を重ねて仲間にしたときの伸び（1体ごと）
    dupMax: 10,
    foodPerLevel: 2, // 好物をこの数あげると、霊玉なしでレベルが1上がる
  },
  // 調査員ランク
  rank: { expPerRank: 120, carHpPerRank: 40 },
  car: { baseHp: 1000 },

  // ---- 報酬 ----
  rewards: {
    loseRatio: 0.35, // 負けたときにもらえる霊玉の割合
    befriendBonus: 1.5, // 仲間にできたときの霊玉の倍率
    loseRankExp: 5,
  },

  // ---- 噂と調査 ----
  rumor: {
    realChance: { 3: 1, 2: 0.85, 1: 0.55 }, // 信憑度ごとの「本物」の確率
    rewardMul: { 3: 1, 2: 1.15, 1: 1.4 }, // 信憑度が低いほど報酬は多い
    credWeights: { 3: 3, 2: 4, 1: 3 }, // 信憑度の出やすさ
    refreshCost: 20, // 噂を集めなおす霊玉
    nothingOrbs: 15, // ガセだったときの手間賃
    residentWeight: 2, // 住民が呼ぶ噂の出やすさの上乗せ
  },
  investigate: {
    spots: 5,
    picks: 3,
    evidenceChanceHit: 0.5, // 当たりの場所で証拠が出る確率
    evidenceChanceMiss: 0.12,
    missOrbs: [5, 15],
    evidenceWeights: { photo: 30, footprint: 30, hair: 25, recording: 15, tail: 3 },
    timedTailBonus: 6, // 時間限定の噂では尾ひれが出やすい
  },

  // ---- 街 ----
  town: {
    sizes: [8, 10, 12, 14], // 土地の広さ（マス）
    expandCosts: [0, 300, 900, 2500], // その広さにするための霊玉
    offlineMaxHours: 8, // 閉じている間に進む生産の上限
    moodSpeed: 1.5, // 機嫌が良いときの生産の速さ
    refundRatio: 0.5, // 撤去で戻る霊玉
    tileW: 96, tileH: 48,
  },
  // 時間帯の境目（時）
  time: { morning: 5, day: 10, evening: 16, night: 19 },
};

export function levelCost(lv) {
  const g = CONFIG.growth;
  return Math.round(g.costA + g.costB * lv + g.costC * lv * lv);
}
