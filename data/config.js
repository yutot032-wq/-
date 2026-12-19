// 戦闘全体の設定（すべて仮値）。ここを書き換えるだけで調整できる。
export const CONFIG = {
  screen: { w: 1280, h: 720 },

  // 横一列の位置関係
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

  // 射程（相手との隙間、px）
  range: { none: 0, near: 14, mid: 170, far: 320 },

  // 移動速度（px/秒）
  speed: {
    verySlow: 18, // とても遅い
    slow: 30, // 遅い
    slowish: 38, // 遅め
    normal: 50, // 普通
    fastish: 62, // やや速い
    fast: 80, // 速い
  },

  // 大きさ（当たり判定の半径、px）
  size: { small: 20, normal: 26, large: 42, huge: 64 },

  baseRadius: 55, // 車・巣の当たり判定の半径
  maxAllies: 30, // 場に出せる仲間の上限
  holdDistance: 170, // 支援役（座敷わらし）が車からどれだけ前で止まるか
  dashSpeedMul: 4, // 口裂け女の「一気に走る」の速度倍率
  bossKnockbackResist: 0.3, // ボスは吹き飛ばしを何割だけ受けるか
  flyHeight: 56, // 飛行する怪異が浮く高さ
};
