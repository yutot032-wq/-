// 怪異データ。数値はすべて仮値。range / speed / size のキーは data/config.js を参照。
//
// role … 役割。wall=壁 / fast=速攻 / power=火力 / ranged=遠距離 の4種類のみ。
// tags … ルール判定で使う属性。water=水に関わる / large=大型 / blade=刃物
//
// ability に書ける項目:
//   dryAfter, dryDamageMul … 出撃から dryAfter 秒後、受けるダメージが dryDamageMul 倍
//   regen                  … 毎秒、最大体力のこの割合だけ回復
//   energyRegenMul         … 場にいる間、霊力の回復が何倍になるか
//   uniqueOnField          … 同時に1体までしか出せない
//   dash                   … 出撃直後、敵に出会うまで一気に走る
//   dashStrikeMul, dashStun … 走り込んだ最初の一撃の倍率と、相手を止める秒数
//   flying                 … 飛行。手下の攻撃が届かない（ボスの攻撃は当たる）
//   wrap {duration, cooldown} … 敵1体に巻き付いて duration 秒止める
//   remoteHand             … 離れた敵の足元から手を伸ばす（演出）
//   projectile             … 玉を投げる（演出）
//   splashRadius           … 攻撃が当たった所から、この半径内の敵すべてに当たる
//   hop                    … 攻撃のとき跳ねる（演出）
//   lifesteal              … 与えたダメージのこの割合だけ回復
//   knockback              … 攻撃した敵を後ろへ吹き飛ばす距離(px)
//
// active … 起きている時間帯。day=昼型 / night=夜型 / evening_night=夕方〜夜 / dawn_dusk=夜明けと夕方
// wish   … 住みたがる場所。type: near（tile が dist マス以内に count 個。diag=斜めも数える）
//          / building（その種類の建物に住む） / crossroad（道の交差点のとなり） / bigPond（size マス以上つながった池のとなり）
// forms  … [第1, 第2, 第3] 形態。第3形態は require（証拠と好物の数）と ability（上書き）を持てる。
// attracts … 住民になったとき、呼び寄せやすい噂の怪異
export const ROLES = {
  wall: { name: '壁', color: '#4a90d9' },
  fast: { name: '速攻', color: '#e8c23a' },
  power: { name: '火力', color: '#d9534f' },
  ranged: { name: '遠距離', color: '#5cb85c' },
};

export const YOKAI = [
  {
    id: 'jinmenken', name: '人面犬', role: 'fast',
    cost: 50, hp: 120, atk: 15, interval: 0.8, range: 'near', speed: 'fast', redeploy: 2,
    size: 'small', color: '#c9a36b', tags: [],
    abilityText: '足が速く再出撃が早い',
    ability: {},
    description: '顔だけおじさんの犬。話しかけると「ほっといてくれ」と言うが、ついてくる。',
    lines: ['ほっといてくれ。…で、今日はどこ行くんだ。', '骨つき肉？ べ、別に好きじゃないぞ。'],
    active: 'night', food: 'bone_meat',
    wish: { type: 'near', tile: 'road', dist: 1, count: 1, text: '道路沿い' },
    attracts: ['kuchisake', 'chupacabra'],
    forms: [{ name: '人面犬' }, { name: '立派な人面犬' }],
  },
  {
    id: 'kappa', name: '河童', role: 'wall',
    cost: 75, hp: 400, atk: 12, interval: 1.2, range: 'near', speed: 'slowish', redeploy: 4,
    size: 'normal', color: '#6fbf73', tags: ['water'],
    abilityText: '出撃20秒後に皿が乾き、防御が下がる',
    ability: { dryAfter: 20, dryDamageMul: 1.5 },
    description: '川に住む。相撲ときゅうりが好き。皿が乾くと急に弱気になる。',
    lines: ['きゅうり、ある？ ないなら相撲しよう。', '皿が乾く前に帰りたいなあ。'],
    active: 'day', food: 'cucumber',
    wish: { type: 'near', tile: 'pond', dist: 1, diag: true, count: 1, text: '池のそば' },
    attracts: ['nessie', 'tsuchinoko'],
    forms: [
      { name: '河童' },
      { name: '大河童' },
      {
        name: '水神', abilityText: '皿が乾かず、体力が少しずつ回復する',
        ability: { dryAfter: 0, regen: 0.012 },
        require: { evidence: { footprint: 2, hair: 2 }, food: 5 },
      },
    ],
  },
  {
    id: 'zashiki', name: '座敷わらし', role: 'ranged',
    cost: 100, hp: 80, atk: 8, interval: 1.5, range: 'far', speed: 'slow', redeploy: 15,
    size: 'small', color: '#e58a8a', tags: [],
    abilityText: 'お手玉を投げて攻撃。場にいる間、霊力の回復+50%（同時1体まで）',
    ability: { energyRegenMul: 1.5, uniqueOnField: true, projectile: true },
    description: '古い家に住みつく子ども。いると家が栄える。いなくなると、まあ、それなりになる。',
    lines: ['あそぼ。お手玉、できる？', 'この車、座布団ないの？'],
    active: 'day', food: 'azuki_rice',
    wish: { type: 'building', building: 'old_house', text: '古い家' },
    attracts: ['hanako', 'ittan'],
    forms: [{ name: '座敷わらし' }, { name: '立派な座敷わらし' }],
  },
  {
    id: 'kuchisake', name: '口裂け女', role: 'fast',
    cost: 200, hp: 220, atk: 70, interval: 0.9, range: 'near', speed: 'fast', redeploy: 8,
    size: 'normal', color: '#d9534f', tags: ['blade'],
    abilityText: '出撃直後に前線まで一気に走る',
    ability: { dash: true },
    description: 'マスクの女の人。足がとても速い。質問の答えには、こだわりがある。',
    lines: ['わたし、きれい？ …あ、いまのは練習。', 'ポマードの話はしないで。'],
    active: 'night', food: 'bekko_ame',
    wish: { type: 'crossroad', text: '街角（道の交差点）' },
    attracts: ['jinmenken', 'hanako'],
    forms: [
      { name: '口裂け女' },
      { name: '赤いコートの口裂け女' },
      {
        name: '素顔の口裂け女', abilityText: '走り込んだ最初の一撃が3倍になり、相手をすくませる',
        ability: { dash: true, dashStrikeMul: 3, dashStun: 1.5 },
        require: { evidence: { photo: 2, recording: 2 }, food: 5 },
      },
    ],
  },
  {
    id: 'ittan', name: '一反木綿', role: 'fast',
    cost: 180, hp: 150, atk: 10, interval: 1.0, range: 'near', speed: 'fastish', redeploy: 10,
    size: 'normal', color: '#eeeeea', tags: [],
    abilityText: '飛行。敵1体に巻き付き3秒止める',
    ability: { flying: true, wrap: { duration: 3, cooldown: 8 } },
    description: '空を飛ぶ白い布。洗濯物にまぎれていることがある。たたむと怒る。',
    lines: ['風がいいね。飛ぶ？ 飛ばない？', 'たたまないで。しわになる。'],
    active: 'evening_night', food: 'tanmono',
    wish: { type: 'near', tile: 'laundry', dist: 1, diag: true, count: 1, text: '物干し場のある家' },
    attracts: ['zashiki', 'tsuchinoko'],
    forms: [{ name: '一反木綿' }, { name: '立派な一反木綿' }],
  },
  {
    id: 'hanako', name: '花子さん', role: 'ranged',
    cost: 220, hp: 130, atk: 40, interval: 1.6, range: 'far', speed: 'slow', redeploy: 9,
    size: 'small', color: '#e0607e', tags: [],
    abilityText: '離れた敵の足元から手を伸ばす',
    ability: { remoteHand: true },
    description: '学校の三番目の個室にいる。ノックの回数にうるさい。',
    lines: ['はーい。…って、呼んでないの？', 'ノックは3回。これ常識ね。'],
    active: 'day', food: 'ohajiki',
    wish: { type: 'near', tile: 'school', dist: 2, diag: true, count: 1, text: '学校のそば' },
    attracts: ['kuchisake', 'zashiki'],
    forms: [{ name: '花子さん' }, { name: '立派な花子さん' }],
  },
  {
    id: 'tsuchinoko', name: 'ツチノコ', role: 'power',
    cost: 250, hp: 200, atk: 45, interval: 1.8, range: 'near', speed: 'normal', redeploy: 10,
    size: 'normal', color: '#a8894f', tags: [],
    abilityText: '跳ねて着地し周囲を攻撃',
    ability: { splashRadius: 85, hop: true },
    description: '胴の太いヘビのようなもの。酒に弱い。見つけた人には賞金が出るらしいが、本人は知らない。',
    lines: ['ぴょーん。…いまの見た？', '地酒の匂いがする。気のせい？'],
    active: 'day', food: 'sake',
    wish: { type: 'near', tile: 'grass', dist: 1, diag: true, count: 1, text: '草むら' },
    attracts: ['bigfoot', 'kappa'],
    forms: [{ name: 'ツチノコ' }, { name: '立派なツチノコ' }],
  },
  {
    id: 'chupacabra', name: 'チュパカブラ', role: 'power',
    cost: 240, hp: 260, atk: 35, interval: 1.1, range: 'near', speed: 'normal', redeploy: 9,
    size: 'normal', color: '#7d8f5a', tags: [],
    abilityText: '与えたダメージの50%を回復',
    ability: { lifesteal: 0.5 },
    description: '牧場に出る吸血の生き物。最近はトマトジュースで手を打っている。',
    lines: ['トマトジュース、冷えてる？', '牧場のにおい、落ち着く。'],
    active: 'night', food: 'tomato_juice',
    wish: { type: 'near', tile: 'pasture', dist: 2, diag: true, count: 1, text: '牧場のそば' },
    attracts: ['bigfoot', 'jinmenken'],
    forms: [{ name: 'チュパカブラ' }, { name: '立派なチュパカブラ' }],
  },
  {
    id: 'bigfoot', name: 'ビッグフット', role: 'wall',
    cost: 450, hp: 900, atk: 90, interval: 1.8, range: 'near', speed: 'slow', redeploy: 20,
    size: 'large', color: '#8a6648', tags: ['large'],
    abilityText: '敵を後ろへ吹き飛ばす',
    ability: { knockback: 55 },
    description: '山に住む大きな毛むくじゃら。足あとだけ有名で、顔は知られていない。',
    lines: ['……（りんごを見ている）', '……（足のサイズを聞かれたくないらしい）'],
    active: 'day', food: 'apple',
    wish: { type: 'near', tile: 'tree', dist: 1, diag: true, count: 2, text: '森の端（木が2本以上そば）' },
    attracts: ['chupacabra', 'nessie'],
    forms: [{ name: 'ビッグフット' }, { name: '立派なビッグフット' }],
  },
  {
    id: 'nessie', name: 'ネッシー', role: 'power',
    cost: 900, hp: 2500, atk: 120, interval: 1.6, range: 'mid', speed: 'verySlow', redeploy: 45,
    size: 'huge', color: '#4f8fa8', tags: ['water', 'large'],
    abilityText: '高体力、長い首で中距離攻撃',
    ability: {},
    description: '湖の首長。写真に写るのが苦手で、いつもぶれる。',
    lines: ['写真？ 三つ数えてからにして。', '首が長いと、肩がこるの。'],
    active: 'dawn_dusk', food: 'salmon',
    wish: { type: 'bigPond', size: 4, text: '大きな池（4マス以上つながった池）' },
    attracts: ['kappa', 'tsuchinoko'],
    forms: [
      { name: 'ネッシー' },
      { name: '首長ネッシー' },
      {
        name: '太古の首長竜', abilityText: '首のひと振りで、まわりの敵をまとめて攻撃する',
        ability: { splashRadius: 100 },
        require: { evidence: { photo: 3, tail: 1 }, food: 5 },
      },
    ],
  },
];

export const YOKAI_BY_ID = Object.fromEntries(YOKAI.map((y) => [y.id, y]));

// 噂が段階的に出る順番（仕様書12章）
export const STORY_ORDER = ['zashiki', 'ittan', 'hanako', 'kuchisake', 'tsuchinoko', 'chupacabra', 'bigfoot', 'nessie'];
// 最初から仲間の2体。物語が1つ進むと、敵としても噂に出るようになる。
export const STARTERS = ['jinmenken', 'kappa'];
