// 怪異データ（味方としての能力）。数値はすべて仮値。
// range / speed / size のキーは data/config.js を参照。
// tags は段階B以降のルール判定で使う属性。
//
// ability に書ける項目:
//   dryAfter, dryDamageMul … 出撃から dryAfter 秒後、受けるダメージが dryDamageMul 倍
//   energyRegenMul          … 場にいる間、霊力の回復が何倍になるか
//   uniqueOnField           … 同時に1体までしか出せない
//   holdNearCar             … 車の少し前で止まり、前線に出ない
//   dash                    … 出撃直後、敵に出会うまで一気に走る
//   flying                  … 飛行。手下の攻撃が届かない（ボスの攻撃は当たる）
//   wrap {duration, cooldown} … 敵1体に巻き付いて duration 秒止める
//   remoteHand              … 離れた敵の足元から手を伸ばす（演出）
//   splashRadius            … 攻撃が当たった所から、この半径内の敵すべてに当たる
//   hop                     … 攻撃のとき跳ねる（演出）
//   lifesteal               … 与えたダメージのこの割合だけ回復
//   knockback               … 攻撃した敵を後ろへ吹き飛ばす距離(px)
export const YOKAI = [
  {
    id: 'jinmenken', name: '人面犬', role: '速攻・量産',
    cost: 50, hp: 120, atk: 15, interval: 0.8, range: 'near', speed: 'fast', redeploy: 2,
    size: 'small', color: '#c9a36b', tags: [],
    abilityText: '足が速く再出撃が早い',
    ability: {},
  },
  {
    id: 'kappa', name: '河童', role: '壁役',
    cost: 75, hp: 400, atk: 12, interval: 1.2, range: 'near', speed: 'slowish', redeploy: 4,
    size: 'normal', color: '#6fbf73', tags: ['water', 'wall'],
    abilityText: '出撃20秒後に皿が乾き、防御が下がる',
    ability: { dryAfter: 20, dryDamageMul: 1.5 },
  },
  {
    id: 'zashiki', name: '座敷わらし', role: '支援',
    cost: 100, hp: 80, atk: 0, interval: 1, range: 'none', speed: 'slow', redeploy: 15,
    size: 'small', color: '#e58a8a', tags: [],
    abilityText: '場にいる間、霊力の回復+50%（同時1体まで）',
    ability: { energyRegenMul: 1.5, uniqueOnField: true, holdNearCar: true },
  },
  {
    id: 'kuchisake', name: '口裂け女', role: '速攻・単体火力',
    cost: 200, hp: 220, atk: 70, interval: 0.9, range: 'near', speed: 'fast', redeploy: 8,
    size: 'normal', color: '#d9534f', tags: ['blade'],
    abilityText: '出撃直後に前線まで一気に走る',
    ability: { dash: true },
  },
  {
    id: 'ittan', name: '一反木綿', role: '妨害',
    cost: 180, hp: 150, atk: 10, interval: 1.0, range: 'near', speed: 'fastish', redeploy: 10,
    size: 'normal', color: '#eeeeea', tags: [],
    abilityText: '飛行。敵1体に巻き付き3秒止める',
    ability: { flying: true, wrap: { duration: 3, cooldown: 8 } },
  },
  {
    id: 'hanako', name: '花子さん', role: '遠距離',
    cost: 220, hp: 130, atk: 40, interval: 1.6, range: 'far', speed: 'slow', redeploy: 9,
    size: 'small', color: '#e0607e', tags: ['ranged'],
    abilityText: '離れた敵の足元から手を伸ばす',
    ability: { remoteHand: true },
  },
  {
    id: 'tsuchinoko', name: 'ツチノコ', role: '範囲攻撃',
    cost: 250, hp: 200, atk: 45, interval: 1.8, range: 'near', speed: 'normal', redeploy: 10,
    size: 'normal', color: '#a8894f', tags: ['area'],
    abilityText: '跳ねて着地し周囲を攻撃',
    ability: { splashRadius: 85, hop: true },
  },
  {
    id: 'chupacabra', name: 'チュパカブラ', role: '持久型',
    cost: 240, hp: 260, atk: 35, interval: 1.1, range: 'near', speed: 'normal', redeploy: 9,
    size: 'normal', color: '#7d8f5a', tags: [],
    abilityText: '与えたダメージの50%を回復',
    ability: { lifesteal: 0.5 },
  },
  {
    id: 'bigfoot', name: 'ビッグフット', role: '大型近接',
    cost: 450, hp: 900, atk: 90, interval: 1.8, range: 'near', speed: 'slow', redeploy: 20,
    size: 'large', color: '#8a6648', tags: ['large'],
    abilityText: '敵を後ろへ吹き飛ばす',
    ability: { knockback: 55 },
  },
  {
    id: 'nessie', name: 'ネッシー', role: '切り札',
    cost: 900, hp: 2500, atk: 120, interval: 1.6, range: 'mid', speed: 'verySlow', redeploy: 45,
    size: 'huge', color: '#4f8fa8', tags: ['water', 'large'],
    abilityText: '高体力、長い首で中距離攻撃',
    ability: {},
  },
];

export const YOKAI_BY_ID = Object.fromEntries(YOKAI.map((y) => [y.id, y]));
