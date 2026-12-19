// 街（隠れ里）に置けるもの。数値はすべて仮値。置いたものは、どれも移動・撤去できる。
// kind: ground=地面に敷くもの / deco=かざり・施設 / house=家 / shop=店
//   house … IDKが「住む」（1軒に3体まで。部屋は住人ごと）。ベッドなど生活の家具がある。
//   shop  … IDKが「働く」（1軒につき店員1体）。店員が勤務している時間だけ products のどれか1つを作る。
//           店員のいない店は閉店。cap は店にためておける数。food: true は食べ物を扱う店（IDKが食事に来る）。
//           interior は店の中に置かれる設備（data/furniture.js の SHOP_FIXTURES）。
// 得意な店（data/idk.js の shop）で働くと、生産が速い。
// img … 絵のファイル名（assets/building/{名前}.png）。同じ名前で上書きすれば、いつでも差し替わる。無ければ仮の絵。
//   [[名前, 大きさ（マスの幅に対する割合）, 横のずれ, 奥行きのずれ], ...] と書くと、小さい絵をマスの上に並べる（公園・森など）。
// unique: true … 街に1軒だけ置ける。height は仮の絵の高さ。
// 店との相性（得意・普通・苦手）で生産の速さが変わる（data/config.js の affinity、data/idk.js の shop と dislike）。
// 新しい施設を足すときは、この一覧に1行足す（効果を増やすときは js/townLogic.js の facilityOpen を使う）。
export const BUILDINGS = [
  { id: 'road', name: '道', kind: 'ground', cost: 5, color: '#8a8794', height: 0 },
  { id: 'pond', name: '池', kind: 'ground', cost: 15, color: '#4f9fd0', height: 0 },
  { id: 'grass', name: '草むら', kind: 'ground', cost: 8, img: [['obj_grass', 0.6]], color: '#5fae5a', height: 6 },
  { id: 'tree', name: '木', kind: 'deco', cost: 10, img: [['obj_tree', 0.8]], color: '#2f7d4a', height: 46 },
  { id: 'forest', name: '森', kind: 'deco', cost: 40, img: [['obj_tree', 0.55, -0.42, -0.25], ['obj_tree', 0.55, 0.42, -0.25], ['obj_tree', 0.6, 0, 0.2]], color: '#1f5d3a', height: 50 },
  { id: 'lamp', name: '街灯', kind: 'deco', cost: 10, img: [['obj_lamp', 0.9]], color: '#3a3a44', height: 40 },
  { id: 'bench', name: 'ベンチ', kind: 'deco', cost: 10, img: [['obj_bench', 0.5]], color: '#8a5a3a', height: 10 },
  { id: 'park', name: '公園', kind: 'deco', cost: 40, img: [['obj_swing', 0.5, -0.3, -0.25], ['obj_slide', 0.5, 0.32, 0], ['obj_bench', 0.3, -0.25, 0.45]], color: '#9ad08a', height: 10 },
  { id: 'laundry', name: '物干し場', kind: 'deco', cost: 30, img: 'house_laundry', color: '#e8e4d8', height: 26 },
  { id: 'pasture', name: '牧場', kind: 'deco', cost: 60, img: [['barn', 0.75]], color: '#c8b070', height: 12 },
  { id: 'school', name: '学校', kind: 'deco', cost: 200, img: 'school', color: '#d8c8a8', height: 56 },
  { id: 'house', name: '家', kind: 'house', cost: 100, img: 'house_normal', color: '#d89a6a', height: 40 },
  { id: 'old_house', name: '古い家', kind: 'house', cost: 150, img: 'house_old', color: '#8a6a50', height: 38 },
  { id: 'butcher', name: '肉屋', kind: 'shop', cost: 150, img: 'shop_niku', color: '#c97b5a', height: 40, cap: 12, food: true, products: ['bone_meat'], interior: ['showcase', 'counter', 'shelf'] },
  { id: 'greengrocer', name: '八百屋', kind: 'shop', cost: 150, img: 'shop_yaoya', color: '#7fc878', height: 40, cap: 12, food: true, products: ['cucumber', 'apple'], interior: ['crates', 'counter', 'shelf'] },
  { id: 'candy_shop', name: '駄菓子屋', kind: 'shop', cost: 150, img: 'shop_dagashi', color: '#f0a6c8', height: 40, cap: 12, food: true, products: ['candy', 'ohajiki'], interior: ['showcase', 'counter', 'seats'] },
  { id: 'ame_shop', name: '飴屋', kind: 'shop', cost: 200, img: 'shop_ame', color: '#e8b040', height: 40, cap: 12, food: true, products: ['bekko_ame'], interior: ['kitchen', 'counter', 'showcase'] },
  { id: 'kimono', name: '呉服屋', kind: 'shop', cost: 200, img: 'shop_gofuku', color: '#b8a8e0', height: 42, cap: 12, products: ['tanmono'], interior: ['loom', 'counter', 'shelf'] },
  { id: 'diner', name: '食堂', kind: 'shop', cost: 200, img: 'shop_shokudo', color: '#e8b070', height: 42, cap: 12, food: true, products: ['azuki_rice', 'tomato_juice'], interior: ['kitchen', 'counter', 'seats'] },
  { id: 'liquor', name: '酒屋', kind: 'shop', cost: 200, img: 'shop_sakaya', color: '#9fc7e8', height: 42, cap: 12, food: true, products: ['sake'], interior: ['barrels', 'counter', 'seats'] },
  { id: 'craft', name: '手芸屋', kind: 'shop', cost: 200, color: '#c9a0e0', height: 42, cap: 12, products: ['decoy'], interior: ['worktable', 'counter', 'shelf'] },
  { id: 'barber', name: '床屋', kind: 'shop', cost: 200, img: 'shop_tokoya', color: '#d8d2b0', height: 42, cap: 12, products: ['pomade'], interior: ['barber_chair', 'counter', 'shelf'] },
  { id: 'fish_shop', name: '魚屋', kind: 'shop', cost: 250, img: 'shop_sakana', color: '#f09080', height: 42, cap: 12, food: true, products: ['salmon'], interior: ['fish_case', 'counter', 'shelf'] },
  { id: 'workshop', name: '朧車の工房', kind: 'shop', cost: 150, img: 'kobo', color: '#7fd0d0', height: 46, cap: 12, unique: true, products: ['flashlight', 'camera', 'sonic'], interior: ['worktable', 'counter', 'shelf'] },
  // ---- 施設（章の進行や住民の数で建てられるようになる。店と同じく店員を1体割り当てる。品物は作らない） ----
  // unlock: { chapter: n }＝第n章をすべて落とす / { residents: n }＝家に住んでいるIDKがn体以上。effect は画面に出す説明。
  { id: 'sawmill', name: '製材所', kind: 'shop', facility: true, cost: 300, img: 'fac_seizai', color: '#b08a5a', height: 44, products: [], interior: ['saw', 'counter', 'lumber'],
    unlock: { chapter: 1 }, effect: '木の家具（いす、棚、机など）を贈れるようになる' },
  { id: 'tailor', name: '仕立て屋', kind: 'shop', facility: true, cost: 500, img: 'fac_shitate', color: '#e0a0b0', height: 44, products: [], interior: ['sewing', 'counter', 'cloth_rack'],
    unlock: { chapter: 2 }, effect: '布の家具（カーテン、じゅうたん、のれんなど）を贈れるようになる' },
  { id: 'bathhouse', name: '銭湯', kind: 'shop', facility: true, cost: 600, img: 'fac_sento', color: '#9fc7e8', height: 50, products: [], interior: ['bath', 'counter', 'lockers'],
    unlock: { residents: 5 }, effect: '自由時間の行き先になる。街のIDKの機嫌が上がる' },
  { id: 'post', name: '郵便局', kind: 'shop', facility: true, cost: 600, img: 'fac_yubin', color: '#c0443a', height: 46, products: [], interior: ['mailbox', 'counter', 'bench'],
    unlock: { chapter: 2 }, effect: '噂掲示板のうわさが3件から4件に増える' },
  { id: 'factory', name: '工場', kind: 'shop', facility: true, cost: 1000, img: 'fac_kojo', color: '#6a7a8a', height: 56, products: [], interior: ['machine', 'counter', 'conveyor'],
    unlock: { chapter: 3 }, effect: '機械の家具（冷蔵庫、テレビ、扇風機など）を贈れるようになる' },
  { id: 'station', name: '駅', kind: 'shop', facility: true, cost: 1200, img: 'fac_eki', color: '#8a9aaa', height: 48, products: [], interior: ['ticket', 'counter', 'bench'],
    unlock: { chapter: 3 }, effect: '線路を敷ける。遠い行き先へは電車で行く。遠い土地のうわさが届く' },
  { id: 'rail', name: '線路', kind: 'ground', cost: 10, color: '#6a5a4a', height: 0, unlock: { chapter: 3 } },
  { id: 'cinema', name: '映画館', kind: 'shop', facility: true, cost: 1500, img: 'fac_eiga', color: '#7a4a8a', height: 54, products: [], interior: ['screen', 'counter', 'seats'],
    unlock: { chapter: 4 }, effect: '自由時間の行き先になる。街に2体以上住んでいると機嫌が上がる' },
  { id: 'cityhall', name: '市役所', kind: 'shop', facility: true, unique: true, cost: 3000, img: 'fac_shiyakusho', color: '#d8c8a8', height: 64, products: [], interior: ['desk_office', 'counter', 'bench'],
    unlock: { chapter: 5 }, effect: '街に名前を付けられる。大都市の完成のしるし' },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

// はじめから街にあるもの（最初の土地は 6×6 マス）。residents は家の住人（1軒に3体まで）、worker は店の店員、product は作るもの。
export const INITIAL_TOWN = [
  ...[0, 1, 2, 3, 4, 5].map((x) => ({ type: 'road', x, y: 3 })),
  { type: 'house', x: 0, y: 2, residents: ['kappa'] },
  { type: 'house', x: 1, y: 2, residents: ['jinmenken'] },
  { type: 'candy_shop', x: 2, y: 2, worker: 'kappa', product: 'candy' },
  { type: 'workshop', x: 4, y: 2, worker: 'jinmenken', product: 'flashlight' },
  { type: 'pond', x: 3, y: 1 },
  { type: 'park', x: 5, y: 4 },
  { type: 'tree', x: 0, y: 0 },
  { type: 'grass', x: 5, y: 5 },
];
