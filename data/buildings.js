// 街（隠れ里）に置けるもの。数値はすべて仮値。
// kind: ground=地面に敷くもの / deco=かざり・施設 / house=家 / shop=店
// house と shop はIDKに与えられる（1軒につき持ち主1体）。house は霊玉を、shop は products のどれか1つを時間で作る。
// cap はためておける数。height は仮の絵の高さ。
// auto: true … 持ち主がいなくても作る。fixed: true … 建てたり撤去したりできない（最初からある）。
// 得意な店（data/idk.js の shop）の持ち主になると、生産が速い。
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
  { id: 'house', name: '家', kind: 'house', cost: 100, color: '#d89a6a', height: 40, orbTime: 60, cap: 60 },
  { id: 'old_house', name: '古い家', kind: 'house', cost: 150, color: '#8a6a50', height: 38, orbTime: 60, cap: 60 },
  { id: 'butcher', name: '肉屋', kind: 'shop', cost: 150, color: '#c97b5a', height: 40, cap: 5, products: ['bone_meat'] },
  { id: 'greengrocer', name: '八百屋', kind: 'shop', cost: 150, color: '#7fc878', height: 40, cap: 5, products: ['cucumber', 'apple'] },
  { id: 'candy_shop', name: '駄菓子屋', kind: 'shop', cost: 150, color: '#f0a6c8', height: 40, cap: 5, products: ['candy', 'ohajiki'] },
  { id: 'ame_shop', name: '飴屋', kind: 'shop', cost: 200, color: '#e8b040', height: 40, cap: 5, products: ['bekko_ame'] },
  { id: 'kimono', name: '呉服屋', kind: 'shop', cost: 200, color: '#b8a8e0', height: 42, cap: 5, products: ['tanmono'] },
  { id: 'diner', name: '食堂', kind: 'shop', cost: 200, color: '#e8b070', height: 42, cap: 5, products: ['azuki_rice', 'tomato_juice'] },
  { id: 'liquor', name: '酒屋', kind: 'shop', cost: 200, color: '#9fc7e8', height: 42, cap: 5, products: ['sake'] },
  { id: 'craft', name: '手芸屋', kind: 'shop', cost: 200, color: '#c9a0e0', height: 42, cap: 5, products: ['decoy'] },
  { id: 'barber', name: '床屋', kind: 'shop', cost: 200, color: '#d8d2b0', height: 42, cap: 5, products: ['pomade'] },
  { id: 'fish_shop', name: '魚屋', kind: 'shop', cost: 250, color: '#f09080', height: 42, cap: 5, products: ['salmon'] },
  { id: 'workshop', name: '朧車の工房', kind: 'shop', cost: 0, color: '#7fd0d0', height: 46, cap: 5, products: ['flashlight', 'camera', 'sonic'], auto: true, fixed: true },
];
export const BUILDING_BY_ID = Object.fromEntries(BUILDINGS.map((b) => [b.id, b]));

// はじめから街にあるもの（最初の土地は 6×6 マス）。owner は持ち主、product は作るもの。
export const INITIAL_TOWN = [
  ...[0, 1, 2, 3, 4, 5].map((x) => ({ type: 'road', x, y: 3 })),
  { type: 'workshop', x: 4, y: 2, product: 'flashlight' },
  { type: 'house', x: 1, y: 2 },
  { type: 'candy_shop', x: 2, y: 2, owner: 'kappa', product: 'candy' },
  { type: 'pond', x: 3, y: 1 },
  { type: 'tree', x: 0, y: 0 },
  { type: 'grass', x: 5, y: 5 },
];
