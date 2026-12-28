// 街（隠れ里）に置けるもの。数値はすべて仮値。置いたものは、どれも移動・撤去できる。
// kind: ground=地面に敷くもの / deco=かざり・施設 / house=家 / shop=店
//   house … IDKが「住む」（1軒に3体まで。部屋は住人ごと）。ベッドなど生活の家具がある。
//   shop  … IDKが「働く」（1軒につき店員1体）。店員が勤務している時間だけ products のどれか1つを作る。
//           店員のいない店は閉店。cap は店にためておける数。food: true は食べ物を扱う店（IDKが食事に来る）。
//           interior は店の中に置かれる設備（data/furniture.js の SHOP_FIXTURES）。
// 得意な店（data/idk.js の shop）で働くと、生産が速い。
// size … 占めるマスの数（縦横）。家・店は2×2、銭湯・工場・映画館・駅・学校は3×3、市役所は4×4、木や街灯などは1×1。
// img … 絵のファイル名（assets/building/{名前}.png）。同じ名前で上書きすれば、いつでも差し替わる。無ければ仮の絵。絵は下端そろえ。
//   [[名前, 大きさ, 横の位置, 縦の位置], ...]（どれも占める範囲に対する割合）と書くと、小さい絵を並べる（森）。
// 道・土・池・線路（kind: ground）は画像を使わず、コードで描く（となりのマスとつながって見える）。草地は何も置いていない地面。
// room … 家の部屋の絵（assets/interior/{名前}.png）。店・施設の中の絵は assets/interior/{id}.png（interiorImg があれば、その名前の絵）。
// scale … 絵の大きさ（占める範囲に対する倍率。省くと1.1）。木や街灯は、マスより背が高い。
// light: true … 夜に明かりがつく置き物。unique: true … 街に1軒だけ置ける。
// 店との相性（得意・普通・苦手）で生産の速さが変わる（data/config.js の affinity、data/idk.js の shop と dislike）。
// 新しい施設を足すときは、この一覧に1行足す（効果を増やすときは js/townLogic.js の facilityOpen を使う）。
export const BUILDINGS = [
  { id: 'road', size: 1, name: '道', kind: 'ground', cost: 5, color: '#8f8b86' },
  { id: 'soil', size: 1, name: '土', kind: 'ground', cost: 3, color: '#8a7458' },
  { id: 'pond', size: 1, name: '池', kind: 'ground', cost: 15, color: '#5d8fa3' },
  { id: 'grass', size: 1, scale: 1.0, name: '草むら', kind: 'deco', cost: 8, img: 'obj_grass', color: '#5fae5a' },
  { id: 'tree', size: 1, scale: 1.7, name: '木', kind: 'deco', cost: 10, img: 'obj_tree', color: '#2f7d4a' },
  { id: 'forest', size: 2, name: '森', kind: 'deco', cost: 40, img: [['obj_tree', 0.62, 0.02, 0], ['obj_tree', 0.62, 0.38, 0.06], ['obj_tree', 0.66, 0.17, 0.34]], color: '#1f5d3a' },
  { id: 'lamp', size: 1, scale: 1.6, name: '街灯', kind: 'deco', cost: 10, img: 'obj_lamp', color: '#3a3a44', light: true },
  { id: 'bench', size: 1, scale: 0.95, name: 'ベンチ', kind: 'deco', cost: 10, img: 'obj_bench', color: '#8a5a3a' },
  { id: 'park', size: 1, scale: 1.35, name: 'すべり台', kind: 'deco', cost: 40, img: 'obj_slide', color: '#9ad08a' }, // id は以前の「公園」のまま（遊び場として数える）
  { id: 'swing', size: 1, scale: 1.25, name: 'ブランコ', kind: 'deco', cost: 40, img: 'obj_swing', color: '#c0443a' }, // これも遊び場
  { id: 'laundry', size: 2, room: 'room_house_b', name: '物干し場のある家', kind: 'house', cost: 130, img: 'house_laundry', color: '#7a9a7a' }, // id は以前の「物干し場」のまま
  { id: 'pasture', size: 2, name: '牧場の小屋', kind: 'deco', enter: true, cost: 60, img: 'barn', color: '#a0483a' },
  { id: 'school', size: 3, name: '学校', kind: 'deco', enter: true, cost: 200, img: 'school', color: '#d8c8a8' },
  // 人間資料館（追加仕様04）: 「人間を見た」うわさを3回調べると建てられる。中に、集めた証拠と、人間13体が「未確認生物」として並ぶ。絵は無く、コードで描く
  { id: 'museum', size: 3, name: '人間資料館', kind: 'deco', enter: true, unique: true, cost: 2000, color: '#b8b0a0', unlock: { humanSeen: 3 } },
  { id: 'house', size: 2, room: 'room_house', name: '家', kind: 'house', cost: 100, img: 'house_normal', color: '#d89a6a' },
  { id: 'old_house', size: 2, room: 'room_old_house', name: '古い家', kind: 'house', cost: 150, img: 'house_old', color: '#8a6a50' },
  { id: 'butcher', size: 2, name: '肉屋', kind: 'shop', cost: 150, img: 'shop_niku', color: '#c97b5a', cap: 24, food: true, products: ['bone_meat'], interior: ['showcase', 'counter', 'shelf'] },
  { id: 'greengrocer', size: 2, name: '八百屋', kind: 'shop', cost: 150, img: 'shop_yaoya', color: '#7fc878', cap: 24, food: true, products: ['cucumber'], interior: ['crates', 'counter', 'shelf'] },
  { id: 'candy_shop', size: 2, name: '駄菓子屋', kind: 'shop', cost: 150, img: 'shop_dagashi', color: '#f0a6c8', cap: 24, food: true, products: ['candy'], interior: ['showcase', 'counter', 'seats'] },
  { id: 'ame_shop', size: 2, name: '飴屋', kind: 'shop', cost: 200, img: 'shop_ame', color: '#e8b040', cap: 24, food: true, products: ['bekko_ame', 'cotton_candy', 'pearl_candy'], interior: ['kitchen', 'counter', 'showcase'] },
  { id: 'kimono', size: 2, name: '呉服屋', kind: 'shop', cost: 200, img: 'shop_gofuku', color: '#b8a8e0', cap: 24, products: ['tanmono'], interior: ['loom', 'counter', 'shelf'] },
  { id: 'diner', size: 2, name: '食堂', kind: 'shop', cost: 200, img: 'shop_shokudo', interiorImg: 'diner_clean', // 中の絵は、短冊を無地に塗り直したもの（元の絵 interior/diner.png は残してある。tools/art/diner_clean.py）
    color: '#e8b070', cap: 24, food: true, products: ['azuki_rice', 'onigiri', 'soba'], interior: ['kitchen', 'counter', 'seats'] },
  { id: 'liquor', size: 2, name: '酒屋', kind: 'shop', cost: 200, img: 'shop_sakaya', color: '#9fc7e8', cap: 24, food: true, products: ['sake'], interior: ['barrels', 'counter', 'seats'] },
  { id: 'craft', size: 2, name: '手芸屋', kind: 'shop', cost: 200, img: 'shop_shugei', color: '#c9a0e0', cap: 24, products: ['decoy'], interior: ['worktable', 'counter', 'shelf'] },
  { id: 'barber', size: 2, name: '床屋', kind: 'shop', cost: 200, img: 'shop_tokoya', color: '#d8d2b0', cap: 24, products: ['pomade'], interior: ['barber_chair', 'counter', 'shelf'] },
  { id: 'fish_shop', size: 2, name: '魚屋', kind: 'shop', cost: 250, img: 'shop_sakana', color: '#f09080', cap: 24, food: true, products: ['salmon', 'konbu'], interior: ['fish_case', 'counter', 'shelf'] },
  { id: 'workshop', size: 2, name: 'よろず屋', kind: 'shop', cost: 150, img: 'kobo', color: '#7fd0d0', cap: 24, unique: true, yorozu: true, products: [], interior: ['worktable', 'counter', 'shelf'] },
  // ---- 追加仕様08（P2）: 道具は「1店1品」。新しい道具の店5つ ----
  { id: 'denki', size: 2, name: '電気屋', kind: 'shop', cost: 200, img: 'shop_denki', color: '#f3e36a', cap: 24, products: ['flashlight'], interior: ['worktable', 'counter', 'shelf'] },
  { id: 'shashin', size: 2, name: '写真館', kind: 'shop', cost: 250, img: 'shop_shashin', color: '#8a8a9a', cap: 24, products: ['camera'], interior: ['showcase', 'counter', 'shelf'] },
  { id: 'gakki', size: 2, name: '楽器屋', kind: 'shop', cost: 250, img: 'shop_gakki', color: '#7fd0d0', cap: 24, products: ['sonic'], interior: ['worktable', 'counter', 'shelf'] },
  { id: 'tofu', size: 2, name: '豆腐屋', kind: 'shop', cost: 200, img: 'shop_tofu', color: '#e0b050', cap: 24, food: true, products: ['aburaage'], interior: ['kitchen', 'counter', 'showcase'] },
  { id: 'dango', size: 2, name: 'だんご屋', kind: 'shop', cost: 200, img: 'shop_dango', color: '#6aa85a', cap: 24, food: true, products: ['sasa_dango'], interior: ['kitchen', 'counter', 'seats'] },
  // ---- 好物の店（1つの店が作れる好物は3種類まで。同時に作るのは1種類）。新しい店9つ ----
  { id: 'teahouse', size: 2, name: '茶屋', kind: 'shop', cost: 200, img: 'shop_teahouse', color: '#b87a3a', cap: 24, food: true, products: ['mugicha', 'karasen', 'shiratama'], interior: ['kitchen', 'counter', 'seats'] },
  { id: 'cafe', size: 2, name: '喫茶店', kind: 'shop', cost: 200, img: 'shop_cafe', color: '#8a5a3a', cap: 24, food: true, products: ['can_coffee', 'tomato_juice', 'carrot_cake'], interior: ['kitchen', 'counter', 'seats'] },
  { id: 'milk_shop', size: 2, name: '牛乳屋', kind: 'shop', cost: 200, img: 'shop_milk_shop', color: '#cfe4f0', cap: 24, food: true, products: ['milk', 'hot_milk', 'bin_gyunyu'], interior: ['showcase', 'counter', 'shelf'] },
  { id: 'koori', size: 2, name: '氷屋', kind: 'shop', cost: 200, img: 'shop_koori', color: '#9fd0e8', cap: 24, food: true, products: ['kakigori', 'ramune', 'glow_jelly'], interior: ['showcase', 'counter', 'seats'] },
  { id: 'kanbutsu', size: 2, name: '乾物屋', kind: 'shop', cost: 200, img: 'shop_kanbutsu', color: '#c8843a', cap: 24, food: true, products: ['hoshigaki', 'umeboshi', 'hoshiniku'], interior: ['crates', 'counter', 'shelf'] },
  { id: 'sozai', size: 2, name: '惣菜屋', kind: 'shop', cost: 200, img: 'shop_sozai', color: '#c97b5a', cap: 24, food: true, products: ['sasami', 'pepper_meat'], interior: ['showcase', 'counter', 'shelf'] },
  { id: 'fruit', size: 2, name: '果物屋', kind: 'shop', cost: 200, img: 'shop_fruit', color: '#e86a5a', cap: 24, food: true, products: ['apple', 'honey'], interior: ['crates', 'counter', 'shelf'] },
  { id: 'kanzume', size: 2, name: '缶詰屋', kind: 'shop', cost: 200, img: 'shop_kanzume', color: '#8a9aaa', cap: 24, food: true, products: ['oyatsu_can', 'bean_can', 'oil_can'], interior: ['crates', 'counter', 'shelf'] },
  { id: 'zakka', size: 2, name: '雑貨屋', kind: 'shop', cost: 200, img: 'shop_zakka', color: '#c9a0e0', cap: 24, products: ['ohajiki', 'wax', 'new_book'], interior: ['worktable', 'counter', 'shelf'] },
  // ---- 施設（章の進行や住民の数で建てられるようになる。店と同じく店員を1体割り当てる。品物は作らない） ----
  // unlock: { chapter: n }＝第n章をすべて落とす / { residents: n }＝家に住んでいるIDKがn体以上。effect は画面に出す説明。
  { id: 'sawmill', size: 2, name: '製材所', kind: 'shop', facility: true, cost: 300, img: 'fac_seizai', color: '#b08a5a', products: [], interior: ['saw', 'counter', 'lumber'],
    unlock: { chapter: 1 }, effect: '木の家具（いす、棚、机など）を贈れるようになる' },
  { id: 'tailor', size: 2, name: '仕立て屋', kind: 'shop', facility: true, cost: 500, img: 'fac_shitate', color: '#e0a0b0', products: [], interior: ['sewing', 'counter', 'cloth_rack'],
    unlock: { chapter: 2 }, effect: '布の家具（カーテン、じゅうたん、のれんなど）を贈れるようになる' },
  { id: 'bathhouse', size: 3, name: '銭湯', kind: 'shop', facility: true, cost: 600, img: 'fac_sento', color: '#9fc7e8', products: [], interior: ['bath', 'counter', 'lockers'],
    unlock: { residents: 5 }, effect: '自由時間の行き先になる。街のIDKの機嫌が上がる' },
  { id: 'post', size: 2, name: '郵便局', kind: 'shop', facility: true, cost: 600, img: 'fac_yubin', color: '#c0443a', products: [], interior: ['mailbox', 'counter', 'bench'],
    unlock: { chapter: 2 }, effect: '噂掲示板のうわさが3件から4件に増える' },
  { id: 'factory', size: 3, name: '工場', kind: 'shop', facility: true, cost: 1000, img: 'fac_kojo', color: '#6a7a8a', products: [], interior: ['machine', 'counter', 'conveyor'],
    unlock: { chapter: 3 }, effect: '機械の家具（冷蔵庫、テレビ、扇風機など）を贈れるようになる' },
  { id: 'station', size: 3, name: '駅', kind: 'shop', facility: true, cost: 1200, img: 'fac_eki', color: '#8a9aaa', products: [], interior: ['ticket', 'counter', 'bench'],
    unlock: { chapter: 3 }, effect: '線路を敷ける。遠い行き先へは電車で行く。遠い土地のうわさが届く' },
  { id: 'rail', size: 1, name: '線路', kind: 'ground', cost: 10, color: '#7d7568', unlock: { chapter: 3 } },
  { id: 'cinema', size: 3, name: '映画館', kind: 'shop', facility: true, cost: 1500, img: 'fac_eiga', color: '#7a4a8a', products: [], interior: ['screen', 'counter', 'seats'],
    unlock: { chapter: 4 }, effect: '自由時間の行き先になる。街に2体以上住んでいると機嫌が上がる' },
  { id: 'cityhall', size: 4, name: '市役所', kind: 'shop', facility: true, unique: true, cost: 3000, img: 'fac_shiyakusho', color: '#d8c8a8', products: [], interior: ['desk_office', 'counter', 'bench'],
    unlock: { chapter: 5 }, effect: '街に名前を付けられる。大都市の完成のしるし' },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));
// その品物を作る店（無ければ undefined）
export const shopOfItem = (itemId) => BUILDINGS.find((b) => (b.products || []).includes(itemId));

// はじめから街にあるもの（最初の土地は 12×12 マス）。x, y は左上のマス。residents は家の住人（1軒に3体まで）、worker は店の店員、product は作るもの。
export const INITIAL_TOWN = [
  ...Array.from({ length: 12 }, (_, x) => ({ type: 'road', x, y: 6 })),
  { type: 'house', x: 0, y: 4, residents: ['kappa'] },
  { type: 'house', x: 2, y: 4, residents: ['jinmenken'] },
  { type: 'candy_shop', x: 5, y: 4, worker: 'kappa', product: 'candy' },
  { type: 'workshop', x: 8, y: 4, worker: 'jinmenken', product: 'flashlight' },
  { type: 'pond', x: 0, y: 2 }, { type: 'pond', x: 1, y: 2 }, { type: 'pond', x: 0, y: 3 }, { type: 'pond', x: 1, y: 3 }, // 河童の家のとなり（河童は池のそばに住みたい）
  { type: 'park', x: 10, y: 8 },
  { type: 'bench', x: 9, y: 8 },
  { type: 'tree', x: 4, y: 0 }, { type: 'tree', x: 5, y: 1 }, { type: 'tree', x: 11, y: 0 },
  { type: 'grass', x: 10, y: 10 }, { type: 'grass', x: 11, y: 10 },
  { type: 'lamp', x: 4, y: 5 },
];
