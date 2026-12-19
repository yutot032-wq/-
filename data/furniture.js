// 家具。数値はすべて仮値。画像は assets/furniture/{id}.png（無ければ仮の絵）。
// place: floor=床に置く / wall=壁に掛ける。w, h は仮の絵の大きさ。cost は贈るときの霊玉。
// material: 贈るのに要る施設。basic=いつでも / wood=製材所 / cloth=仕立て屋 / machine=工場（どれも店員がいること）
// どのIDKがどの家具を好むかは data/idk.js の likes（住んだ日数に応じて、その順で自分の家に増えていく）。
// 好みの家具を贈ると、そのIDKの機嫌が上がる。
const f = (id, name, place, material, w, h, color, cost) => ({ id, name, place, material, w, h, color, cost });
export const FURNITURE = [
  // ---- いつでも贈れる ----
  f('lamp', '行灯', 'floor', 'basic', 40, 70, '#e8c86a', 30),
  f('plant', '鉢植え', 'floor', 'basic', 46, 70, '#5fae5a', 30),
  f('cardboard_bed', '段ボールの寝床', 'floor', 'basic', 100, 30, '#c9a36b', 30),
  f('yunomi', '湯のみ', 'floor', 'basic', 26, 30, '#8ab0a0', 20),
  f('newspaper', '新聞の束', 'floor', 'basic', 50, 30, '#d8d8d0', 20),
  f('water_jar', '水がめ', 'floor', 'basic', 56, 70, '#4f8fa8', 50),
  f('otedama_box', 'お手玉の箱', 'floor', 'basic', 50, 30, '#e58a8a', 30),
  f('mask_box', 'マスクの箱', 'floor', 'basic', 46, 30, '#f0f0f0', 30),
  f('scissors_stand', 'ハサミ立て', 'floor', 'basic', 30, 50, '#a0a8b0', 40),
  f('furin', '風鈴', 'wall', 'basic', 30, 50, '#9fd0e8', 30),
  f('randoseru_hook', 'ランドセル掛け', 'wall', 'basic', 60, 70, '#c0443a', 50),
  f('door_mirror', '扉の形の姿見', 'wall', 'basic', 60, 110, '#b8d8e8', 80),
  f('straw_bed', '藁の寝床', 'floor', 'basic', 120, 24, '#d8c070', 40),
  f('irori', 'いろり', 'floor', 'basic', 90, 30, '#6a5a4a', 60),
  f('hyotan', 'ひょうたん', 'wall', 'basic', 30, 60, '#c8a860', 30),
  f('firewood', '薪の山', 'floor', 'basic', 80, 50, '#8a6648', 30),
  f('foot_statue', '足型の置物', 'floor', 'basic', 60, 40, '#b0a090', 50),
  f('giant_tub', '特大の浴槽', 'floor', 'basic', 150, 50, '#9fc7e8', 100),
  f('lake_painting', '湖の絵', 'wall', 'basic', 110, 70, '#4f8fa8', 60),
  f('float_ring', '浮き輪', 'floor', 'basic', 60, 24, '#e8a040', 30),
  f('shell_decor', '貝がらの飾り', 'wall', 'basic', 60, 40, '#f0d8d0', 40),
  // ---- 木の家具（製材所） ----
  f('chair', 'いす', 'floor', 'wood', 44, 60, '#a87858', 40),
  f('shelf_w', '棚', 'wall', 'wood', 100, 60, '#a8875f', 50),
  f('desk', '机', 'floor', 'wood', 90, 50, '#b08a5a', 50),
  f('kotatsu', '小さなこたつ', 'floor', 'wood', 90, 40, '#c97b5a', 80),
  f('tub_bath', 'たらいの風呂', 'floor', 'wood', 90, 36, '#b89868', 60),
  f('pickle_barrel', '漬物の樽', 'floor', 'wood', 56, 60, '#8a6a48', 50),
  f('kokeshi', 'こけし', 'floor', 'wood', 26, 60, '#e8b890', 40),
  f('chabudai', 'ちゃぶ台', 'floor', 'wood', 110, 40, '#8a6a48', 50),
  f('kamidana', '神棚', 'wall', 'wood', 90, 50, '#d8c8a0', 80),
  f('dresser', '鏡台', 'floor', 'wood', 70, 100, '#a87858', 80),
  f('coat_rack', 'コート掛け', 'floor', 'wood', 40, 120, '#8a5a40', 60),
  f('clothes_pole', '物干し竿', 'wall', 'wood', 150, 14, '#c8c0a8', 40),
  f('tansu', 'たんす', 'floor', 'wood', 90, 100, '#6a4a30', 80),
  f('tanmono_shelf', '反物の棚', 'floor', 'wood', 80, 90, '#b8a8e0', 70),
  f('study_desk', '学習机', 'floor', 'wood', 80, 60, '#b08a5a', 60),
  f('bookshelf', '本棚', 'floor', 'wood', 70, 110, '#8a6a48', 70),
  f('blackboard', '黒板', 'wall', 'wood', 150, 80, '#2f5a48', 80),
  f('sake_shelf', '一升瓶の棚', 'floor', 'wood', 80, 90, '#a8894f', 70),
  f('log_chair', '丸太の椅子', 'floor', 'wood', 70, 50, '#8a6648', 40),
  f('giant_bed', '特大のベッド', 'floor', 'wood', 150, 36, '#7a6a9a', 100),
  // ---- 布の家具（仕立て屋） ----
  f('curtain', 'カーテン', 'wall', 'cloth', 100, 90, '#e0a0b0', 50),
  f('carpet', 'じゅうたん', 'floor', 'cloth', 140, 12, '#b04a6a', 60),
  f('noren', 'のれん', 'wall', 'cloth', 110, 40, '#3a4a8a', 40),
  f('sudare', 'すだれ', 'wall', 'cloth', 90, 80, '#c8b878', 40),
  f('mawashi_rack', '相撲のまわし掛け', 'wall', 'cloth', 100, 50, '#e8e0d0', 60),
  f('zabuton', '座布団', 'floor', 'cloth', 70, 18, '#b04a6a', 20),
  f('red_sofa', '赤いソファ', 'floor', 'cloth', 130, 60, '#c0443a', 100),
  f('round_zabuton', '丸い座布団', 'floor', 'cloth', 60, 18, '#8a6a9a', 30),
  f('blackout_curtain', '遮光カーテン', 'wall', 'cloth', 110, 100, '#2a2a4a', 70),
  f('goat_plush', 'ヤギのぬいぐるみ', 'floor', 'cloth', 50, 50, '#f0e8d8', 50),
  f('hammock', 'ハンモック', 'wall', 'cloth', 150, 40, '#7d8f5a', 70),
  f('fur_rug', '毛皮の敷物', 'floor', 'cloth', 130, 12, '#8a6648', 60),
  // ---- 機械の家具（工場） ----
  f('fridge', '冷蔵庫', 'floor', 'machine', 60, 110, '#e8e8f0', 120),
  f('tv', 'テレビ', 'floor', 'machine', 80, 70, '#5a5a6a', 100),
  f('fan', '扇風機', 'floor', 'machine', 50, 80, '#a8c8d8', 60),
  f('old_radio', '古いラジオ', 'floor', 'machine', 56, 40, '#8a6a48', 60),
  f('iron_board', 'アイロン台', 'floor', 'machine', 100, 50, '#b8c8e8', 50),
  f('mini_fridge', '小さな冷蔵庫', 'floor', 'machine', 56, 70, '#e8e8f0', 90),
  f('star_model', '星の模型', 'floor', 'machine', 50, 60, '#2a2a5a', 80),
  f('mini_lighthouse', '小さな灯台', 'floor', 'machine', 40, 100, '#f0f0e8', 100),
];
export const FURNITURE_BY_ID = Object.fromEntries(FURNITURE.map((x) => [x.id, x]));
export const FLOOR_SLOTS = 8; // 部屋の床に置ける数（好みの家具＋贈り物）
export const WALL_SLOTS = 4; // 壁に掛けられる数
// 家具の材料 → 贈るのに要る施設（data/buildings.js の id）
export const MATERIAL_FACILITY = { wood: 'sawmill', cloth: 'tailor', machine: 'factory' };
export const MATERIAL_NAMES = { basic: 'いつでも', wood: '木', cloth: '布', machine: '機械' };

// 店・施設の中の設備（種類ごとに決まっている。data/buildings.js の interior）。贈り物にはできない。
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
  saw: { name: '丸のこ', place: 'back', w: 220, h: 110, color: '#b0a090' },
  lumber: { name: '材木の山', place: 'side', w: 200, h: 90, color: '#b08a5a' },
  sewing: { name: 'ミシン', place: 'back', w: 200, h: 100, color: '#5a5a6a' },
  cloth_rack: { name: '布の棚', place: 'side', w: 200, h: 150, color: '#e0a0b0' },
  bath: { name: '大きな湯ぶね', place: 'back', w: 240, h: 70, color: '#9fc7e8' },
  lockers: { name: '下足箱', place: 'side', w: 180, h: 120, color: '#a87858' },
  mailbox: { name: 'しわけ棚', place: 'back', w: 220, h: 150, color: '#c0443a' },
  machine: { name: '機械', place: 'back', w: 240, h: 150, color: '#6a7a8a' },
  conveyor: { name: 'ベルト', place: 'side', w: 220, h: 50, color: '#4a4a52' },
  ticket: { name: '改札', place: 'back', w: 200, h: 90, color: '#8a9aaa' },
  bench: { name: '待合のベンチ', place: 'side', w: 200, h: 50, color: '#a87858' },
  screen: { name: '銀幕', place: 'back', w: 260, h: 150, color: '#e8e8f0' },
  desk_office: { name: '窓口', place: 'back', w: 240, h: 100, color: '#8a7a68' },
};
