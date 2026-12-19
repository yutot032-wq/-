// 家具。数値はすべて仮値。画像は assets/furniture/{id}.png（無ければ仮の絵）。
// place: floor=床に置く / wall=壁に掛ける。w, h は仮の絵の大きさ。cost は贈るときの霊玉。
// IDKごとの好みの家具は data/idk.js の likes（持ち主が時間とともに自分で置いていく）。
const f = (id, name, place, w, h, color, cost) => ({ id, name, place, w, h, color, cost });
export const FURNITURE = [
  f('lamp', '行灯', 'floor', 40, 70, '#e8c86a', 30),
  f('plant', '鉢植え', 'floor', 46, 70, '#5fae5a', 30),
  f('stone', '庭石', 'floor', 70, 40, '#8a8a8a', 30),
  f('zabuton', '座布団', 'floor', 70, 18, '#b04a6a', 20),
  f('chabudai', 'ちゃぶ台', 'floor', 110, 40, '#8a6a48', 50),
  f('tansu', 'たんす', 'floor', 90, 100, '#6a4a30', 80),
  f('dresser', '鏡台', 'floor', 70, 100, '#a87858', 80),
  f('tv', 'ブラウン管テレビ', 'floor', 80, 70, '#5a5a6a', 100),
  f('dog_bed', '犬用ベッド', 'floor', 90, 26, '#c9a36b', 40),
  f('bone_shelf', '骨のたな', 'wall', 100, 50, '#e8e0d0', 60),
  f('newspaper', '新聞の束', 'floor', 50, 30, '#d8d8d0', 20),
  f('water_jar', '水がめ', 'floor', 56, 70, '#4f8fa8', 50),
  f('sumo_ring', '小さな土俵', 'floor', 130, 16, '#c8b070', 80),
  f('cucumber_box', 'きゅうりの箱', 'floor', 70, 44, '#6fbf73', 40),
  f('otedama', 'お手玉', 'floor', 44, 20, '#e58a8a', 20),
  f('kokeshi', 'こけし', 'floor', 26, 60, '#e8b890', 40),
  f('mirror', '大きな鏡', 'wall', 70, 100, '#b8d8e8', 80),
  f('coat_rack', 'コート掛け', 'floor', 40, 120, '#d9534f', 60),
  f('candy_jar', '飴のびん', 'floor', 36, 50, '#e8b040', 30),
  f('clothes_pole', '物干しざお', 'wall', 150, 14, '#c8c0a8', 40),
  f('iron', 'アイロン台', 'floor', 100, 50, '#b8c8e8', 50),
  f('fan', '扇風機', 'floor', 50, 80, '#a8c8d8', 60),
  f('school_desk', '学校の机', 'floor', 80, 60, '#b08a5a', 50),
  f('blackboard', '黒板', 'wall', 150, 80, '#2f5a48', 80),
  f('randoseru', 'ランドセル', 'floor', 46, 50, '#c0443a', 60),
  f('bucket', 'バケツ', 'floor', 40, 40, '#7a9ab8', 20),
  f('sake_barrel', '酒だる', 'floor', 70, 70, '#a8894f', 60),
  f('straw_bed', 'わらの寝床', 'floor', 120, 24, '#d8c070', 40),
  f('juice_fridge', '小さな冷蔵庫', 'floor', 60, 90, '#e8e8f0', 100),
  f('hammock', 'ハンモック', 'wall', 150, 40, '#7d8f5a', 70),
  f('star_map', '星図', 'wall', 110, 80, '#2a2a5a', 70),
  f('log_chair', '丸太のいす', 'floor', 70, 50, '#8a6648', 40),
  f('apple_basket', 'りんごのかご', 'floor', 60, 40, '#e0404a', 40),
  f('big_bed', '特大の寝床', 'floor', 150, 36, '#7a6a9a', 100),
  f('fish_tank', '水そう', 'floor', 100, 60, '#4fb0d0', 100),
  f('photo_frame', 'ぶれた写真', 'wall', 70, 56, '#d0d0d8', 40),
];
export const FURNITURE_BY_ID = Object.fromEntries(FURNITURE.map((x) => [x.id, x]));
export const FLOOR_SLOTS = 8; // 部屋の床に置ける数（好みの家具5つ＋贈り物）
export const WALL_SLOTS = 4; // 壁に掛けられる数

// 店の中の設備（店の種類ごとに決まっている。data/buildings.js の interior）。贈り物にはできない。
// place: back=奥の壁ぎわ / mid=中央 / side=右手
export const SHOP_FIXTURES = {
  counter: { name: 'カウンター', place: 'mid', w: 260, h: 80, color: '#8a6a48' },
  kitchen: { name: '厨房', place: 'back', w: 220, h: 150, color: '#9aa0a8' },
  seats: { name: '客席', place: 'side', w: 200, h: 60, color: '#a87858' },
  shelf: { name: '商品棚', place: 'side', w: 200, h: 160, color: '#a8875f' },
  showcase: { name: 'ショーケース', place: 'back', w: 220, h: 100, color: '#b8d8e8' },
  crates: { name: '野菜の箱', place: 'back', w: 220, h: 90, color: '#7fc878' },
  barrels: { name: '酒だる', place: 'back', w: 220, h: 130, color: '#a8894f' },
  loom: { name: 'はた織り機', place: 'back', w: 220, h: 150, color: '#b8a8e0' },
  worktable: { name: '作業台', place: 'back', w: 220, h: 100, color: '#7a8a9a' },
  barber_chair: { name: '床屋のいす', place: 'back', w: 140, h: 150, color: '#d8d2b0' },
  fish_case: { name: '魚の氷箱', place: 'back', w: 220, h: 90, color: '#9fd0e8' },
};
