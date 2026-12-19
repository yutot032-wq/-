// 街（隠れ里）に置けるもの。数値はすべて仮値。置いたものは、どれも移動・撤去できる。
// kind: ground=地面に敷くもの / deco=かざり・施設 / house=家 / shop=店
//   house … IDKが「住む」（1軒につき持ち主1体）。ベッドなど生活の家具がある。
//   shop  … IDKが「働く」（1軒につき店員1体）。店員が勤務している時間だけ products のどれか1つを作る。
//           店員のいない店は閉店。cap は店にためておける数。food: true は食べ物を扱う店（IDKが食事に来る）。
//           interior は店の中に置かれる設備（data/furniture.js の SHOP_FIXTURES）。
// 得意な店（data/idk.js の shop）で働くと、生産が速い。
// unique: true … 街に1軒だけ置ける。height は仮の絵の高さ。
export const BUILDINGS = [
  { id: 'road', name: '道', kind: 'ground', cost: 5, color: '#8a8794', height: 0 },
  { id: 'pond', name: '池', kind: 'ground', cost: 15, color: '#4f9fd0', height: 0 },
  { id: 'grass', name: '草むら', kind: 'ground', cost: 8, color: '#5fae5a', height: 6 },
  { id: 'tree', name: '木', kind: 'deco', cost: 10, color: '#2f7d4a', height: 46 },
  { id: 'forest', name: '森', kind: 'deco', cost: 40, color: '#1f5d3a', height: 50 },
  { id: 'park', name: '公園', kind: 'deco', cost: 40, color: '#9ad08a', height: 10 },
  { id: 'laundry', name: '物干し場', kind: 'deco', cost: 30, color: '#e8e4d8', height: 26 },
  { id: 'pasture', name: '牧場', kind: 'deco', cost: 60, color: '#c8b070', height: 12 },
  { id: 'school', name: '学校', kind: 'deco', cost: 200, color: '#d8c8a8', height: 56 },
  { id: 'house', name: '家', kind: 'house', cost: 100, color: '#d89a6a', height: 40 },
  { id: 'old_house', name: '古い家', kind: 'house', cost: 150, color: '#8a6a50', height: 38 },
  { id: 'butcher', name: '肉屋', kind: 'shop', cost: 150, color: '#c97b5a', height: 40, cap: 12, food: true, products: ['bone_meat'], interior: ['showcase', 'counter', 'shelf'] },
  { id: 'greengrocer', name: '八百屋', kind: 'shop', cost: 150, color: '#7fc878', height: 40, cap: 12, food: true, products: ['cucumber', 'apple'], interior: ['crates', 'counter', 'shelf'] },
  { id: 'candy_shop', name: '駄菓子屋', kind: 'shop', cost: 150, color: '#f0a6c8', height: 40, cap: 12, food: true, products: ['candy', 'ohajiki'], interior: ['showcase', 'counter', 'seats'] },
  { id: 'ame_shop', name: '飴屋', kind: 'shop', cost: 200, color: '#e8b040', height: 40, cap: 12, food: true, products: ['bekko_ame'], interior: ['kitchen', 'counter', 'showcase'] },
  { id: 'kimono', name: '呉服屋', kind: 'shop', cost: 200, color: '#b8a8e0', height: 42, cap: 12, products: ['tanmono'], interior: ['loom', 'counter', 'shelf'] },
  { id: 'diner', name: '食堂', kind: 'shop', cost: 200, color: '#e8b070', height: 42, cap: 12, food: true, products: ['azuki_rice', 'tomato_juice'], interior: ['kitchen', 'counter', 'seats'] },
  { id: 'liquor', name: '酒屋', kind: 'shop', cost: 200, color: '#9fc7e8', height: 42, cap: 12, food: true, products: ['sake'], interior: ['barrels', 'counter', 'seats'] },
  { id: 'craft', name: '手芸屋', kind: 'shop', cost: 200, color: '#c9a0e0', height: 42, cap: 12, products: ['decoy'], interior: ['worktable', 'counter', 'shelf'] },
  { id: 'barber', name: '床屋', kind: 'shop', cost: 200, color: '#d8d2b0', height: 42, cap: 12, products: ['pomade'], interior: ['barber_chair', 'counter', 'shelf'] },
  { id: 'fish_shop', name: '魚屋', kind: 'shop', cost: 250, color: '#f09080', height: 42, cap: 12, food: true, products: ['salmon'], interior: ['fish_case', 'counter', 'shelf'] },
  { id: 'workshop', name: '朧車の工房', kind: 'shop', cost: 150, color: '#7fd0d0', height: 46, cap: 12, unique: true, products: ['flashlight', 'camera', 'sonic'], interior: ['worktable', 'counter', 'shelf'] },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

// はじめから街にあるもの（最初の土地は 6×6 マス）。owner は家の持ち主、worker は店の店員、product は作るもの。
export const INITIAL_TOWN = [
  ...[0, 1, 2, 3, 4, 5].map((x) => ({ type: 'road', x, y: 3 })),
  { type: 'house', x: 0, y: 2, owner: 'kappa' },
  { type: 'house', x: 1, y: 2, owner: 'jinmenken' },
  { type: 'candy_shop', x: 2, y: 2, worker: 'kappa', product: 'candy' },
  { type: 'workshop', x: 4, y: 2, worker: 'jinmenken', product: 'flashlight' },
  { type: 'pond', x: 3, y: 1 },
  { type: 'park', x: 5, y: 4 },
  { type: 'tree', x: 0, y: 0 },
  { type: 'grass', x: 5, y: 5 },
];
