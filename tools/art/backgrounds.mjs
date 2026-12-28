// 戦闘の背景（15件＋特別ステージ「狂った荒野」）を作る。使い方: node tools/art/backgrounds.mjs [id ...]（id を省くと全部）
// 出力: art_src/bg/{id}.svg と assets/bg/{id}.png（1280×528）。
// 戦闘画面では 1280×528 がそのままの大きさで出る。キャラの足もとは y=440 前後（data/config.js の groundY）なので、
// 地面の上端を GY=404 にして、その下を歩く帯にしている。白いIDKと暗い灰色の人間が沈まないよう、全体を中間の明るさにする。
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { R, C, E, PG, PL, PA, LN, mix, rng, pens, hills, mountains, cloud, smoke, tree, pine, bamboo, bush, rock, grass, reeds, house, building, fence, pole, wires, lamp, flag, toro, svgDoc, save, shot } from './lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const W = 1280, H = 528, GY = 404;
const full = (fill, y = 0, h = H) => `<rect x="0" y="${y}" width="${W}" height="${h - 0}" fill="${fill}"/>`;
const band = (fill, y, h) => `<rect x="0" y="${y}" width="${W}" height="${h}" fill="${fill}"/>`;
// 地面: 上端に輪郭線を1本。front は手前の帯（y=486〜）の色
function ground(P, fill, front = null, edge = null) {
  let s = band(fill, GY, H - GY);
  if (edge) s += band(edge, GY, 12);
  if (front) s += band(front, 486, H - 486) + (front === fill ? '' : P.t(0.8, LN(0, 486, W, 486)));
  return s + P.l(LN(0, GY, W, GY));
}
const tufts = (P, seed, fill, y0 = 492, y1 = 522, count = 16) => { const r = rng(seed); let s = ''; for (let i = 0; i < count; i++) s += grass(P, r() * W, y0 + r() * (y1 - y0), 0.8 + r() * 0.5, fill); return s; };
const pebbles = (P, seed, fill, count = 14, y0 = 416, y1 = 480) => { const r = rng(seed); const a = []; for (let i = 0; i < count; i++) { const x = r() * W, y = y0 + r() * (y1 - y0), w = 5 + r() * 7; a.push(E(x, y, w, w * 0.45)); } return P.t(0.6, a.join('')).replace('fill="none"', `fill="${fill}"`); };

const SCENES = {
  // ---------------- 第1章 はずれの村 ----------------
  village() {
    const sky = '#a9c0c2', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#b7cbc3', 230, 180);
    s += cloud(far, 240, 90, 1.3, '#dfe6e0') + cloud(far, 820, 130, 1, '#dfe6e0') + cloud(far, 1120, 70, 0.8, '#dfe6e0');
    s += mountains(far, W, 330, 190, 11, GY, '#6f8f82');
    s += far.f('#7a9a72', hills(W, 330, 34, 5, GY));
    // 中: 棚田と かやぶきの家
    s += mid.f('#8aa56c', hills(W, 362, 22, 9, GY));
    for (const [x, y, w] of [[90, 372, 210], [330, 384, 180], [780, 378, 220], [1040, 388, 200]]) {
      s += mid.f('#9db27a', PG(x, y, x + w, y - 6, x + w + 20, y + 14, x - 14, y + 18));
      for (let i = 1; i < 5; i++) s += mid.t(0.5, LN(x + (w * i) / 5, y - 5, x + (w * i) / 5 - 4, y + 15));
    }
    s += tree(mid, 60, 372, 0.9) + tree(mid, 1235, 380, 1.0, { leaf: '#6a8a58' });
    s += house(mid, 250, 372, 150, 104, { kind: 'thatch', roof: '#8a7a5a', wall: '#b7a98c' });
    s += house(mid, 640, 384, 190, 128, { kind: 'thatch', roof: '#8a7a5a', wall: '#b7a98c' });
    s += house(mid, 960, 374, 130, 92, { kind: 'thatch', roof: '#7f7258', wall: '#b0a286' });
    s += tree(mid, 500, 388, 0.75, { leaf: '#5f8256' }) + tree(mid, 790, 390, 0.8) + pine(mid, 1110, 384, 0.7);
    s += smoke(far, 640, 250, 0.9, '#dfe6e0');
    // 手前: 土の道、柵、草
    s += ground(near, '#a89470', '#7f9a5f', '#8aa565');
    s += fence(near, -10, GY + 2, 380, 40, '#8f7a5c', 48) + fence(near, 870, GY + 2, 420, 40, '#8f7a5c', 48);
    s += bush(near, 430, GY + 4, 0.7, '#6f9058') + bush(near, 820, GY + 4, 0.6, '#6f9058') + rock(near, 520, GY + 6, 0.5);
    s += pebbles(near, 4, '#97845f') + tufts(near, 2, '#6a8a50');
    return s;
  },

  // ---------------- 第2章 町 ----------------
  town() {
    const sky = '#a9b3c4', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#b6bfca', 220, 190);
    s += cloud(far, 180, 80, 1.1, '#d9dde4') + cloud(far, 930, 100, 1.2, '#d9dde4');
    // 奥: ビルの並び
    const r = rng(8);
    for (let x = -20; x < W; ) { const w = 70 + r() * 70, h = 110 + r() * 150; s += building(far, x, GY, w, h, { wall: '#7f879c', win: '#a9b3c4', rows: Math.round(h / 34), cols: 3, seed: x }); x += w + r() * 14; }
    // 中: 商店の並び
    const shops = [['#b9a78a', '#9a4f48'], ['#a9b0a0', '#4f6f8a'], ['#b5a590', '#5f7f5a'], ['#aaa3a8', '#b58a4a'], ['#b9a78a', '#7a5f8a'], ['#a9b0a0', '#9a4f48']];
    let x = -30;
    shops.forEach(([wall, aw], i) => {
      const w = 190 + (i % 3) * 26, h = 150 + ((i * 37) % 50);
      s += mid.f(wall, R(x, GY - h, w, h)) + mid.f(mix(wall, '#555555', 0.3), R(x - 4, GY - h - 10, w + 8, 12));
      s += mid.f('#7f8aa0', R(x + 12, GY - h + 20, 34, 34), R(x + w - 46, GY - h + 20, 34, 34));
      s += mid.f('#d9d0b8', R(x + w / 2 - 40, GY - h + 22, 80, 30, 4)) + mid.f(aw, C(x + w / 2, GY - h + 37, 9));
      s += mid.f(aw, PG(x + 8, GY - 84, x + w - 8, GY - 84, x + w + 4, GY - 62, x - 4, GY - 62));
      for (let k = 1; k < 6; k++) s += mid.t(0.5, LN(x + 8 + ((w - 16) * k) / 6, GY - 84, x - 4 + ((w + 8) * k) / 6, GY - 62));
      s += mid.f('#d6c27a', R(x + 20, GY - 54, w * 0.42, 54)) + mid.f('#6a5a50', R(x + w * 0.62, GY - 56, w * 0.24, 56));
      x += w + 6;
    });
    s += pole(mid, 212, GY, 250) + pole(mid, 652, GY, 250) + pole(mid, 1092, GY, 250);
    s += wires(mid, [[-40, 170], [181, 162], [621, 162], [1061, 162], [1300, 170]]) + wires(mid, [[-40, 190], [243, 162], [683, 162], [1123, 162], [1300, 190]], 24);
    // 手前: 歩道と車道
    s += ground(near, '#84858f', '#84858f', '#a9a69c');
    s += near.l(LN(0, GY + 12, W, GY + 12));
    for (let k = 0; k < 14; k++) s += near.t(0.5, LN(k * 96 + 30, GY, k * 96 + 30, GY + 12));
    for (let k = 0; k < 8; k++) s += near.f('#b5b5ac', R(k * 170 + 20, 498, 90, 9));
    s += lamp(near, 430, GY + 6, 150) + lamp(near, 900, GY + 6, 150);
    s += near.f('#9a4a44', R(96, GY - 52, 34, 56, 6)) + near.f('#9a4a44', R(92, GY - 58, 42, 10, 5)) + near.f('#2f2a36', R(102, GY - 38, 22, 5));
    s += near.f('#6f8a5a', C(1190, GY - 22, 20)) + near.f('#8a6a50', PG(1174, GY + 4, 1178, GY - 14, 1202, GY - 14, 1206, GY + 4));
    return s;
  },

  // ---------------- 第3章 研究所 ----------------
  lab() {
    const sky = '#a2b8b6', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#b2c5bf', 230, 180);
    s += cloud(far, 420, 80, 1.2, '#d6e0dc') + cloud(far, 1050, 120, 0.9, '#d6e0dc');
    s += far.f('#6f9088', hills(W, 320, 50, 21, GY));
    // 奥: 鉄塔
    for (const x of [140, 1180]) { s += far.l(PL(x - 26, GY - 40, x, GY - 250, x + 26, GY - 40), LN(x - 18, GY - 110, x + 18, GY - 110), LN(x - 10, GY - 180, x + 10, GY - 180), LN(x - 22, GY - 70, x + 14, GY - 140), LN(x + 22, GY - 70, x - 14, GY - 140)); s += far.f('#b06058', C(x, GY - 254, 5)); }
    // 中: 研究棟、ドーム、タンク、パラボラ
    s += mid.f('#c0c8c4', R(150, GY - 150, 420, 150)) + mid.f('#6f8f98', R(150, GY - 100, 420, 14)) + mid.f('#8f9a98', R(142, GY - 160, 436, 12));
    for (let i = 0; i < 7; i++) s += mid.f('#7f9aa5', R(172 + i * 56, GY - 140, 38, 28)) + mid.f('#7f9aa5', R(172 + i * 56, GY - 74, 38, 34));
    s += mid.f('#b5bdb9', R(300, GY - 52, 60, 52)) + mid.t(0.6, LN(330, GY - 52, 330, GY));
    // ドーム
    s += mid.f('#aab4b2', R(640, GY - 110, 200, 110)) + mid.f('#c9cfcc', PA(`M630 ${GY - 110}A110 100 0 0 1 850 ${GY - 110}Z`)) + mid.f('#5f6f75', PG(726, GY - 206, 754, GY - 206, 760, GY - 110, 720, GY - 110));
    s += mid.f('#7f9aa5', R(662, GY - 80, 36, 30), R(782, GY - 80, 36, 30)) + mid.f('#8f9a98', R(718, GY - 60, 44, 60));
    // タンク
    for (const x of [900, 968]) { s += mid.f('#b9b5a5', R(x, GY - 130, 58, 130, 26)) + mid.t(0.6, LN(x, GY - 90, x + 58, GY - 90), LN(x, GY - 50, x + 58, GY - 50)); }
    s += mid.l(PL(929, GY - 130, 929, GY - 150, 997, GY - 150, 997, GY - 130));
    // パラボラ
    s += mid.f('#8f9a98', PG(1096, GY, 1110, GY - 90, 1126, GY - 90, 1140, GY)) + mid.f('#d0d5d0', E(1118, GY - 130, 70, 26, -28)) + mid.l(LN(1110, GY - 138, 1076, GY - 190)) + mid.f('#b06058', C(1076, GY - 190, 6));
    // 煙突
    s += mid.f('#a79a94', R(60, GY - 230, 34, 230)) + mid.f('#b06058', R(60, GY - 222, 34, 14)) + smoke(far, 80, 150, 1.1, '#d6e0dc');
    s += mid.f('#aab4b2', R(-10, GY - 70, 130, 70));
    // 手前: コンクリートの地面、金網、注意の線
    s += ground(near, '#939c98', null, '#a7afab');
    const fx = [];
    for (let x = -10; x <= W; x += 80) fx.push(R(x - 3, GY - 44, 6, 48));
    let mesh = '';
    for (let x = -40; x < W; x += 16) mesh += LN(x, GY - 2, x + 38, GY - 40) + LN(x + 38, GY - 2, x, GY - 40);
    s += near.t(0.3, mesh) + near.f('#6f7a7a', fx) + near.l(LN(0, GY - 42, W, GY - 42));
    s += band('#c4ae5a', 492, 16) + near.l(LN(0, 492, W, 492), LN(0, 508, W, 508));
    for (let x = -10; x < W; x += 44) s += near.f('#4a4a52', PG(x, 508, x + 16, 492, x + 32, 492, x + 16, 508));
    s += band('#939c98', 508, 20) + near.l(LN(0, 508, W, 508));
    for (let x = 100; x < W; x += 260) s += near.t(0.5, LN(x, GY + 12, x - 30, 492));
    return s;
  },

  // ---------------- 第4章 基地 ----------------
  base() {
    const sky = '#b0aa92', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#bdb59c', 230, 180);
    s += cloud(far, 300, 100, 1.3, '#d6d0ba') + cloud(far, 1000, 70, 1, '#d6d0ba');
    s += mountains(far, W, 340, 170, 31, GY, '#8a7f66');
    s += far.f('#8f8a68', hills(W, 350, 20, 33, GY));
    // 中: 格納庫、管制塔、レーダー、見張り台
    for (const [x, w] of [[60, 300], [390, 260]]) {
      s += mid.f('#75805c', PA(`M${x} ${GY}L${x} ${GY - 70}A${w / 2} 90 0 0 1 ${x + w} ${GY - 70}L${x + w} ${GY}Z`));
      s += mid.f('#5a6058', PA(`M${x + w * 0.2} ${GY}L${x + w * 0.2} ${GY - 62}A${w * 0.3} 50 0 0 1 ${x + w * 0.8} ${GY - 62}L${x + w * 0.8} ${GY}Z`));
      s += mid.t(0.6, LN(x + w / 2, GY - 110, x + w / 2, GY));
      s += mid.f('#c9c0a0', C(x + w / 2, GY - 132, 12));
    }
    s += mid.f('#9a947f', R(760, GY - 220, 44, 220)) + mid.f('#7f8f95', PG(736, GY - 268, 828, GY - 268, 818, GY - 220, 746, GY - 220)) + mid.f('#75805c', R(730, GY - 280, 104, 14)) + mid.l(LN(782, GY - 280, 782, GY - 320)) + mid.f('#b06058', C(782, GY - 322, 5));
    s += mid.f('#9a947f', R(880, GY - 90, 150, 90)) + mid.f('#6a7078', R(896, GY - 70, 30, 24), R(940, GY - 70, 30, 24), R(984, GY - 70, 30, 24)) + mid.f('#7f7a68', R(874, GY - 100, 162, 12));
    s += mid.f('#7f7a68', PG(946, GY - 100, 954, GY - 150, 962, GY - 150, 970, GY - 100)) + mid.f('#c0baa0', PA(`M918 ${GY - 176}Q958 ${GY - 120} 1000 ${GY - 180}Z`));
    // 見張り台
    s += mid.l(LN(1130, GY, 1146, GY - 150), LN(1214, GY, 1198, GY - 150), LN(1134, GY - 50, 1210, GY - 50), LN(1138, GY - 100, 1206, GY - 50), LN(1206, GY - 100, 1138, GY - 50));
    s += mid.f('#8a7a5a', R(1132, GY - 196, 80, 46)) + mid.f('#5a6058', R(1144, GY - 186, 56, 18)) + mid.f('#75805c', PG(1122, GY - 196, 1172, GY - 226, 1222, GY - 196));
    s += flag(mid, 700, GY, 190, '#a8504a', 50);
    // 手前: 滑走路、有刺鉄線の柵、土のう、ドラム缶
    s += ground(near, '#878980', '#878980', '#9c9a84');
    const posts = [];
    for (let x = 20; x <= W; x += 90) posts.push(R(x - 3, GY - 50, 6, 52));
    s += near.t(0.5, LN(0, GY - 44, W, GY - 44), LN(0, GY - 30, W, GY - 30), LN(0, GY - 16, W, GY - 16)) + near.f('#6a6a62', posts);
    for (let x = 0; x < W; x += 30) s += near.t(0.5, LN(x, GY - 48, x + 6, GY - 40), LN(x + 6, GY - 48, x, GY - 40));
    for (let k = 0; k < 7; k++) s += near.f('#c4b87a', R(k * 190 + 40, 498, 110, 9));
    const bag = (x, y) => near.f('#a89a72', R(x, y, 44, 18, 8));
    s += bag(540, GY - 14) + bag(586, GY - 14) + bag(632, GY - 14) + bag(563, GY - 30) + bag(609, GY - 30) + bag(586, GY - 46);
    for (const [x, c] of [[1060, '#5f7a80'], [1096, '#8a5a4a']]) s += near.f(c, R(x, GY - 44, 30, 48, 4)) + near.t(0.5, LN(x, GY - 28, x + 30, GY - 28), LN(x, GY - 12, x + 30, GY - 12));
    return s;
  },

  // ---------------- 第5章 人間の都 ----------------
  capital() {
    const sky = '#a698b4', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#bda8b6', 200, 110) + band('#c9b0a8', 310, 100);
    s += cloud(far, 200, 110, 1.2, '#d9c9d0') + cloud(far, 1090, 90, 1.1, '#d9c9d0');
    // 奥: 丘の上の城
    s += far.f('#7a6f95', hills(W, 330, 40, 51, GY));
    const tower = (P, x, y, w, h, roof, wall) => P.f(wall, R(x - w / 2, y - h, w, h)) + P.f(roof, PG(x - w / 2 - 6, y - h, x, y - h - w * 1.3, x + w / 2 + 6, y - h)) + P.f('#3f3a50', R(x - w * 0.14, y - h + w * 0.3, w * 0.28, w * 0.5, w * 0.14));
    s += far.f('#8f86a5', R(480, GY - 220, 320, 160));
    for (let x = 480; x < 800; x += 32) s += far.f('#8f86a5', R(x, GY - 234, 18, 16));
    s += tower(far, 500, GY - 60, 60, 220, '#5f5a8a', '#8f86a5') + tower(far, 780, GY - 60, 60, 220, '#5f5a8a', '#8f86a5') + tower(far, 640, GY - 60, 90, 290, '#8a5060', '#958ca8') + tower(far, 570, GY - 60, 40, 250, '#5f5a8a', '#8f86a5') + tower(far, 710, GY - 60, 40, 250, '#5f5a8a', '#8f86a5');
    s += flag(far, 640, GY - 466, 40, '#a8504a', 36);
    // 中: 城壁、塔、大きな建物
    s += mid.f('#9a8fa0', R(-10, GY - 110, W + 20, 110));
    const cren = [];
    for (let x = -10; x < W; x += 44) cren.push(R(x, GY - 126, 26, 18));
    s += mid.f('#9a8fa0', cren) + mid.t(0.5, LN(0, GY - 70, W, GY - 70), LN(0, GY - 34, W, GY - 34));
    for (let x = 30; x < W; x += 120) s += mid.t(0.5, LN(x, GY - 108, x, GY - 70), LN(x + 60, GY - 70, x + 60, GY - 34), LN(x, GY - 34, x, GY));
    for (const x of [120, 420, 860, 1160]) {
      s += tower(mid, x, GY, 84, 210, x % 240 ? '#5f6a95' : '#95505c', '#a79aa8');
      s += mid.f('#a8504a', PG(x - 16, GY - 150, x + 16, GY - 150, x + 16, GY - 80, x, GY - 94, x - 16, GY - 80)) + mid.f('#d0b05a', C(x, GY - 124, 7));
    }
    // 門
    s += mid.f('#a79aa8', R(570, GY - 170, 140, 170)) + mid.f('#5a4a52', PA(`M596 ${GY}L596 ${GY - 80}A44 44 0 0 1 684 ${GY - 80}L684 ${GY}Z`)) + mid.f('#d0b05a', PG(620, GY - 150, 640, GY - 164, 660, GY - 150, 652, GY - 132, 628, GY - 132));
    for (let x = 570; x < 710; x += 30) s += mid.f('#a79aa8', R(x, GY - 186, 20, 18));
    // 手前: 石畳、街灯
    s += ground(near, '#978f9c', '#978f9c', '#aaa2ac');
    for (let row = 0; row < 3; row++) { const y = GY + 12 + row * 30; s += near.t(0.4, LN(0, y, W, y)); for (let x = (row % 2) * 60; x < W; x += 120) s += near.t(0.4, LN(x, y, x - 8, y + 30)); }
    for (let x = 30; x < W; x += 110) s += near.t(0.4, LN(x, 486, x - 10, H));
    for (const x of [300, 980]) s += lamp(near, x, GY + 6, 140, { fill: '#5a4f6a', light: '#e0c878' });
    for (const x of [760, 520]) { s += near.f('#aaa2ac', R(x - 22, GY - 22, 44, 26, 3)) + near.f('#7a9a78', C(x, GY - 38, 20)); }
    return s;
  },

  // ---------------- 人面犬: 路地裏（夜） ----------------
  jinmenken() {
    const sky = '#66708f', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#727b98', 240, 170);
    s += far.f('#e0d8b0', C(1010, 96, 40));
    const r = rng(61);
    for (let x = -20; x < W; ) { const w = 90 + r() * 80, h = 170 + r() * 130; s += building(far, x, GY, w, h, { wall: '#4f5878', win: '#5f6888', lit: '#d6bb6a', litRate: 0.25, rows: Math.round(h / 40), cols: 3, seed: x }); x += w + 6; }
    // 中: 建物の裏、室外機、配管
    for (const [x, w, h, c] of [[-20, 330, 250, '#868aa0'], [330, 280, 210, '#7d8298'], [640, 340, 270, '#8a8a9c'], [1000, 300, 230, '#7d8298']]) {
      s += mid.f(c, R(x, GY - h, w, h)) + mid.f(mix(c, '#333344', 0.3), R(x - 4, GY - h - 8, w + 8, 10));
      s += mid.f('#d6bb6a', R(x + 40, GY - h + 40, 50, 40)) + mid.f('#5f6680', R(x + w - 100, GY - h + 40, 50, 40)) + mid.f('#5f6680', R(x + 40, GY - h + 120, 50, 40));
      s += mid.l(PL(x + w - 30, GY - h, x + w - 30, GY - 60, x + w - 50, GY - 60, x + w - 50, GY)) + mid.f('#a5a8b0', R(x + 130, GY - 150, 56, 40, 4)) + mid.f('#6f7488', C(x + 158, GY - 130, 13));
    }
    // 手前: ブロック塀、電柱、自動販売機、ゴミ箱、植え込み
    s += near.f('#9c9ca4', R(-10, GY - 96, 560, 96)) + near.f('#8a8a94', R(-14, GY - 104, 568, 10));
    for (let row = 1; row < 4; row++) s += near.t(0.4, LN(0, GY - row * 24, 550, GY - row * 24));
    for (let row = 0; row < 4; row++) for (let x = (row % 2) * 30 + 20; x < 550; x += 60) s += near.t(0.4, LN(x, GY - row * 24, x, GY - row * 24 - 24));
    s += near.f('#9c9ca4', R(900, GY - 96, 400, 96)) + near.f('#8a8a94', R(896, GY - 104, 408, 10));
    for (let row = 1; row < 4; row++) s += near.t(0.4, LN(900, GY - row * 24, W, GY - row * 24));
    for (let row = 0; row < 4; row++) for (let x = 920 + (row % 2) * 30; x < W; x += 60) s += near.t(0.4, LN(x, GY - row * 24, x, GY - row * 24 - 24));
    s += ground(near, '#7c7e90', '#7c7e90', '#8c8e9c');
    s += pole(near, 600, GY + 8, 330) + wires(near, [[-40, 110], [569, 90], [1300, 130]], 30);
    s += lamp(near, 1130, GY + 4, 170, { fill: '#50505f' });
    // 自動販売機
    s += near.f('#a8b4c4', R(660, GY - 128, 84, 132, 5)) + near.f('#e0d8b0', R(670, GY - 118, 64, 50)) + near.f('#5f6680', R(670, GY - 30, 64, 20, 3));
    for (let i = 0; i < 4; i++) s += near.f(['#a8504a', '#5f8a6a', '#c9a04a', '#5f7aa0'][i], R(675 + i * 15, GY - 110, 10, 22, 3)) + near.f('#8a8a94', R(676 + i * 15, GY - 60, 8, 5));
    // ゴミ箱
    s += near.f('#6f8aa0', PG(780, GY - 50, 830, GY - 50, 824, GY + 4, 786, GY + 4)) + near.f('#5f7a90', R(774, GY - 60, 62, 12, 4));
    s += near.f('#9a9aa0', R(846, GY - 44, 40, 48, 4)) + near.f('#8a8a90', E(866, GY - 46, 24, 7)) + near.t(0.5, LN(846, GY - 26, 886, GY - 26), LN(846, GY - 10, 886, GY - 10));
    s += near.f('#b8b0a0', PA(`M250 ${GY + 4}Q244 ${GY - 30} 268 ${GY - 34}Q296 ${GY - 30} 290 ${GY + 4}Z`)) + near.t(0.5, LN(262, GY - 34, 270, GY - 44), LN(276, GY - 34, 270, GY - 44));
    s += bush(near, 150, GY + 4, 0.7, '#5f7a5f') + bush(near, 1020, GY + 4, 0.7, '#5f7a5f');
    s += near.f('#8c8e9c', E(420, 506, 34, 9)) + near.t(0.5, LN(396, 506, 444, 506));
    return s;
  },

  // ---------------- 河童: 川べり ----------------
  kappa() {
    const sky = '#a6c0c0', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#b5cbc4', 200, 120);
    s += cloud(far, 260, 80, 1.2, '#dbe6e2') + cloud(far, 760, 120, 0.9, '#dbe6e2');
    s += mountains(far, W, 290, 150, 71, GY, '#6f9088') + far.f('#7a9a78', hills(W, 286, 20, 73, GY));
    // 川: 奥へ曲がっていく流れ ＋ 手前の広い流れ
    const water = '#82adb2';
    s += mid.f('#8aa56c', hills(W, 300, 10, 75, GY));
    s += mid.f(water, PA(`M880 292Q900 320 840 340L-20 340L-20 ${GY + 4}L${W + 20} ${GY + 4}L${W + 20} 340L1010 340Q1000 318 960 292Z`));
    // 橋（奥へ行く流れにかかる）
    s += mid.f('#9a5f50', PA(`M770 312Q910 262 1060 312L1060 324Q910 276 770 324Z`));
    for (const x of [800, 850, 910, 970, 1024]) s += mid.t(0.7, LN(x, 310 - 30 + Math.abs(x - 912) * 0.14, x, 310 - 6 + Math.abs(x - 912) * 0.12));
    s += mid.l(PA(`M770 294Q910 244 1060 294`)) + mid.f('#8a8a84', R(838, 318, 16, 26), R(970, 318, 16, 26));
    // 向こう岸の木としげみ
    s += tree(mid, 150, 306, 0.8) + tree(mid, 320, 302, 0.65, { leaf: '#6a8a58' }) + pine(mid, 560, 304, 0.6) + tree(mid, 1170, 306, 0.85) + bush(mid, 440, 304, 0.6) + bush(mid, 680, 304, 0.5);
    // 波
    const r = rng(77); let wv = '';
    for (let i = 0; i < 22; i++) { const x = r() * W, y = 352 + r() * 40, w = 26 + r() * 30; wv += PA(`M${x} ${y}q${w / 4} -5 ${w / 2} 0t${w / 2} 0`); }
    s += mid.lc('#c4dcd8', 0.9, wv);
    s += rock(mid, 640, 392, 0.9, '#8f9590') + rock(mid, 240, 380, 0.6, '#8f9590');
    // 古い桟橋
    s += near.f('#8a7358', R(40, GY - 30, 12, 44), R(150, GY - 30, 12, 44), R(260, GY - 30, 12, 44)) + near.f('#9a8262', PG(20, GY - 30, 300, GY - 30, 290, GY - 16, 10, GY - 16));
    for (let x = 60; x < 290; x += 46) s += near.t(0.5, LN(x, GY - 30, x - 4, GY - 16));
    // 手前: 砂利の岸、葦、岩
    s += ground(near, '#a29d86', '#8f9a66', '#b0ab92');
    s += reeds(near, 420, GY + 6, 1, { seed: 1 }) + reeds(near, 470, GY + 8, 0.8, { seed: 2 }) + reeds(near, 1110, GY + 6, 1, { seed: 3 }) + reeds(near, 1160, GY + 8, 0.85, { seed: 4 }) + reeds(near, 760, GY + 6, 0.7, { seed: 5 });
    s += rock(near, 880, GY + 8, 1, '#8f9590') + rock(near, 940, GY + 8, 0.6, '#9a9f98') + rock(near, 560, GY + 8, 0.7, '#9a9f98');
    s += near.f('#7f9a55', E(898, GY - 26, 12, 5, -15));
    s += pebbles(near, 78, '#8c8872', 22) + tufts(near, 79, '#6f8a50');
    return s;
  },

  // ---------------- 座敷わらし: 古い旅館 ----------------
  zashiki() {
    const sky = '#5f6a88', { far, mid, near } = pens(sky);
    // 奥: 開いた障子の向こうの夜の庭
    let s = full('#a59a80');
    s += `<rect x="470" y="96" width="340" height="${GY - 96}" fill="${sky}"/>`;
    s += far.f('#e0d8b0', C(700, 170, 30)) + far.f('#4f6a5a', hills(W, 330, 16, 81, GY));
    s += pine(far, 540, 372, 1.2, { leaf: '#4f6f5a' }) + toro(far, 730, 372, 1.1) + bush(far, 640, 374, 0.9, '#5f7f5a');
    s += mid.f('#8a8f78', R(470, 372, 340, GY - 372));
    // 中: 天井、かべ、床の間、障子、ふすま
    s += mid.f('#75604c', R(-10, -10, W + 20, 56));
    for (let x = 40; x < W; x += 120) s += mid.t(0.5, LN(x, 0, x, 46));
    s += mid.f('#8a7358', R(-10, 46, W + 20, 16)) + mid.f('#8a7358', R(-10, 84, W + 20, 12));
    // 床の間
    s += mid.f('#958a70', R(60, 96, 230, GY - 96)) + mid.f('#7a644e', R(50, 96, 14, GY - 96), R(286, 96, 14, GY - 96));
    s += mid.f('#d0c8b0', R(140, 124, 70, 190)) + mid.f('#7f5a5a', R(134, 118, 82, 10), R(134, 308, 82, 10));
    s += mid.l(PA('M160 280Q175 220 168 180Q190 210 186 260'), LN(175, 280, 175, 170)) + mid.f('#8a5a5a', C(168, 176, 7), C(188, 200, 6));
    s += mid.f('#7a644e', R(64, GY - 26, 222, 26)) + mid.f('#6f8a8a', PA(`M196 ${GY - 26}Q184 ${GY - 60} 204 ${GY - 70}L216 ${GY - 70}Q236 ${GY - 60} 224 ${GY - 26}Z`)) + mid.l(PA(`M210 ${GY - 70}Q200 ${GY - 110} 226 ${GY - 120}`)) + mid.f('#8fa56a', E(230, GY - 122, 12, 6, -20));
    // 障子
    const shoji = (x, w) => { let t = mid.f('#c9c1a8', R(x, 96, w, GY - 96)); for (let i = 1; i < 3; i++) t += mid.t(0.5, LN(x + (w * i) / 3, 96, x + (w * i) / 3, GY - 60)); for (let j = 1; j < 5; j++) t += mid.t(0.5, LN(x, 96 + ((GY - 156) * j) / 5, x + w, 96 + ((GY - 156) * j) / 5)); return t + mid.f('#8a7358', R(x, GY - 60, w, 60)) + mid.t(1, PA(`M${x} 96L${x} ${GY}M${x + w} 96L${x + w} ${GY}`)); };
    s += shoji(330, 140) + shoji(810, 140);
    // ふすま
    for (const x of [980, 1120]) { s += mid.f('#b5ab90', R(x, 96, 140, GY - 96)) + mid.f('#4f4a52', C(x + (x === 980 ? 122 : 18), 270, 7)); s += mid.f('#8fa088', PA(`M${x + 10} ${GY - 10}Q${x + 50} ${GY - 100} ${x + 130} ${GY - 60}L${x + 130} ${GY - 10}Z`)); }
    s += mid.f('#7a644e', R(300, 96, 30, GY - 96), R(950, 96, 30, GY - 96), R(1260, 96, 30, GY - 96), R(-10, 96, 60, GY - 96));
    // 縁側
    s += mid.f('#9a8262', R(470, GY - 14, 340, 14));
    // 手前: たたみ、あんどん、ざぶとん
    s += band('#a3a67a', GY, H - GY) + near.l(LN(0, GY, W, GY));
    s += band('#4f5f4a', GY + 54, 7) + near.t(0.5, LN(0, GY + 54, W, GY + 54), LN(0, GY + 61, W, GY + 61));
    for (const x of [200, 640, 1080]) s += near.f('#4f5f4a', PG(x, GY, x + 8, GY, x - 12, GY + 54, x - 22, GY + 54)) + near.f('#4f5f4a', PG(x - 190, GY + 61, x - 180, GY + 61, x - 216, H, x - 228, H));
    s += near.f('#7a644e', R(400, GY - 76, 8, 80), R(448, GY - 76, 8, 80)) + near.f('#dcc88a', R(396, GY - 70, 64, 56, 3)) + near.f('#7a644e', R(392, GY - 78, 72, 9), R(392, GY - 16, 72, 9)) + near.t(0.5, LN(428, GY - 69, 428, GY - 16));
    s += near.f('#8a5a5a', R(860, GY - 6, 80, 14, 6));
    return s;
  },

  // ---------------- 口裂け女: 夕暮れの通学路 ----------------
  kuchisake() {
    const sky = '#c49a80', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#d0a882', 190, 110) + band('#d8b488', 300, 110);
    s += far.f('#e8c070', C(300, 330, 64));
    s += cloud(far, 620, 110, 1.3, '#dcb69a') + cloud(far, 1080, 160, 0.9, '#dcb69a');
    // 奥: 家なみの影
    const r = rng(91);
    for (let x = -30; x < W; ) { const w = 110 + r() * 60, h = 90 + r() * 60; s += house(far, x + w / 2, GY, w, h, { wall: '#8f6a66', roof: '#7a5560', door: '#7a5560', win: '#e8c070', kind: r() > 0.5 ? 'gable' : 'tile' }); x += w + 10; }
    // 中: 家、ブロック塀、電柱
    s += house(mid, 180, GY, 230, 190, { wall: '#b59a84', roof: '#5f5a6a', win: '#e0c070', kind: 'tile' });
    s += house(mid, 1010, GY, 250, 200, { wall: '#a8a090', roof: '#7a5a58', win: '#e0c070', kind: 'gable', chimney: true });
    s += tree(mid, 800, GY, 1.1, { leaf: '#6a7a52' });
    s += mid.f('#a59a94', R(-10, GY - 72, 460, 72)) + mid.f('#958a84', R(-14, GY - 80, 468, 10));
    s += mid.f('#a59a94', R(840, GY - 72, 460, 72)) + mid.f('#958a84', R(836, GY - 80, 468, 10));
    for (const x0 of [0, 850]) { for (let row = 1; row < 3; row++) s += mid.t(0.4, LN(x0, GY - row * 24, x0 + 440, GY - row * 24)); for (let row = 0; row < 3; row++) for (let x = x0 + 20 + (row % 2) * 30; x < x0 + 440; x += 60) s += mid.t(0.4, LN(x, GY - row * 24, x, GY - row * 24 - 24)); }
    s += pole(mid, 500, GY, 280, '#7a6a66') + pole(mid, 1240, GY, 280, '#7a6a66') + wires(mid, [[-40, 150], [469, 132], [1209, 132], [1300, 140]], 26);
    // 手前: 電話ボックス、街灯、バス停、公園の入口
    s += ground(near, '#8d8083', '#8d8083', '#a39690');
    s += near.f('#b9d0c8', R(560, GY - 150, 76, 154)) + near.t(0.6, LN(598, GY - 150, 598, GY + 4), LN(560, GY - 100, 636, GY - 100), LN(560, GY - 50, 636, GY - 50));
    s += near.f('#5f8a78', R(554, GY - 164, 88, 18, 4)) + near.f('#5f8a78', R(554, GY - 4, 88, 10)) + near.f('#6a9a70', R(574, GY - 92, 20, 30, 3));
    s += lamp(near, 700, GY + 6, 190, { fill: '#5a505a', light: '#f0d488' });
    // バス停
    s += near.f('#8a8a90', R(336, GY - 130, 6, 134)) + near.f('#d8cfb8', C(339, GY - 150, 24)) + near.f('#a8504a', R(318, GY - 154, 42, 8)) + near.f('#d8cfb8', R(322, GY - 118, 34, 46, 2)) + near.f('#8a8a90', R(324, GY - 2, 30, 8, 3));
    s += near.f('#8a7358', R(200, GY - 28, 100, 8, 2)) + near.f('#8a7358', R(208, GY - 20, 8, 24), R(284, GY - 20, 8, 24));
    // 公園の入口（車止め）と カーブミラー
    for (const x of [860, 910, 960]) s += near.f('#c9a04a', PA(`M${x} ${GY + 4}L${x} ${GY - 30}A14 14 0 0 1 ${x + 28} ${GY - 30}L${x + 28} ${GY + 4}`).replace('/>', ' fill="none"/>'));
    s += near.f('#c9803a', R(1076, GY - 190, 6, 194)) + near.f('#c9803a', C(1079, GY - 210, 30)) + near.f('#b9c8c8', C(1079, GY - 210, 22));
    for (let k = 0; k < 8; k++) s += near.f('#bdb0a4', R(k * 170 + 60, 498, 90, 9));
    return s;
  },

  // ---------------- 一反木綿: 物干し台のある丘 ----------------
  ittan() {
    const sky = '#b5a6a8', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#c4b0a8', 200, 100) + band('#d0bca4', 300, 110);
    s += far.f('#e6cf9a', C(1150, 250, 46));
    s += cloud(far, 240, 90, 1.3, '#dccbc6') + cloud(far, 700, 140, 1, '#dccbc6');
    s += mountains(far, W, 380, 110, 101, GY, '#8a7f95');
    // 奥: ふもとの町
    const r = rng(102);
    for (let x = 520; x < 1300; x += 56 + r() * 30) s += house(far, x, 392, 50, 36 + r() * 16, { wall: '#a59a94', roof: '#6a6478', win: '#e6cf9a', door: '#6a6478', kind: 'gable' });
    // 中: 丘、竹やぶ、物干し、井戸、お地蔵さん
    s += mid.f('#8a9a6a', PA(`M-20 ${GY + 4}L-20 300Q200 270 480 330Q760 388 1300 380L1300 ${GY + 4}Z`));
    s += bamboo(mid, 70, 318, 250, { seed: 1, count: 5 }) + bamboo(mid, 210, 316, 220, { seed: 2, count: 4 });
    // 手前: 草の地面、物干し、井戸、石段、お地蔵さん
    s += ground(near, '#8f9a6a', '#7f8f5f', '#9aa672');
    // 物干し
    for (const x of [420, 760]) s += near.f('#8a7358', R(x - 5, GY - 170, 10, 176)) + near.f('#8a7358', PG(x - 16, GY - 176, x, GY - 166, x + 16, GY - 176, x + 16, GY - 184, x, GY - 174, x - 16, GY - 184));
    s += near.f('#a8946a', R(400, GY - 172, 380, 7, 3));
    const cloths = [[450, 54, 92, '#5f7a95'], [520, 40, 70, '#a8605a'], [578, 70, 110, '#c9bfa0'], [664, 44, 80, '#7f9a78'], [720, 30, 56, '#c9a860']];
    for (const [x, w, h, c] of cloths) s += near.f(c, PA(`M${x} ${GY - 166}L${x + w} ${GY - 166}L${x + w} ${GY - 166 + h - 6}Q${x + w * 0.75} ${GY - 166 + h + 4} ${x + w / 2} ${GY - 166 + h - 4}Q${x + w * 0.25} ${GY - 166 + h - 10} ${x} ${GY - 166 + h}Z`));
    // 井戸
    s += near.f('#8a7358', R(906, GY - 130, 8, 134), R(1006, GY - 130, 8, 134)) + near.f('#6a5a50', PG(890, GY - 126, 960, GY - 164, 1030, GY - 126)) + near.l(LN(960, GY - 130, 960, GY - 70)) + near.f('#8a7358', R(950, GY - 74, 20, 18, 3));
    s += near.f('#9a9a94', R(916, GY - 44, 88, 50, 6)) + near.t(0.5, LN(916, GY - 20, 1004, GY - 20), LN(946, GY - 44, 946, GY - 20), LN(976, GY - 20, 976, GY + 6));
    // お地蔵さん
    for (const [x, sc] of [[1130, 1], [1184, 0.8]]) s += near.f('#a5a59c', PA(`M${x - 18 * sc} ${GY + 4}L${x - 18 * sc} ${GY - 40 * sc}Q${x} ${GY - 54 * sc} ${x + 18 * sc} ${GY - 40 * sc}L${x + 18 * sc} ${GY + 4}Z`)) + near.f('#a5a59c', C(x, GY - 62 * sc, 17 * sc)) + near.f('#a8504a', PA(`M${x - 14 * sc} ${GY - 46 * sc}Q${x} ${GY - 22 * sc} ${x + 14 * sc} ${GY - 46 * sc}Z`)) + near.t(0.5, LN(x - 7 * sc, GY - 62 * sc, x - 2 * sc, GY - 62 * sc), LN(x + 2 * sc, GY - 62 * sc, x + 7 * sc, GY - 62 * sc));
    // 石段
    for (let i = 0; i < 4; i++) s += near.f('#a5a59c', R(1220 - i * 0 + i * 16, GY - 4 - i * 14 + 8, 90, 14));
    s += bush(near, 310, GY + 4, 0.7, '#6f8a58') + tufts(near, 103, '#6a8550') + pebbles(near, 104, '#7f8a5c', 10);
    return s;
  },

  // ---------------- 花子さん: 旧校舎 ----------------
  hanako() {
    const sky = '#7f88a5', { far, mid, near } = pens(sky);
    let s = full('#b0a892');
    // 天井
    s += mid.f('#75604c', R(-10, -10, W + 20, 50)) + mid.f('#8a7358', R(-10, 40, W + 20, 14));
    for (let x = 70; x < W; x += 140) s += mid.t(0.5, LN(x, 0, x, 40));
    // 窓（外は夕暮れ）
    const win = (x) => {
      let t = `<rect x="${x}" y="110" width="200" height="170" fill="${sky}"/>`;
      t += far.f('#c9a890', C(x + 150, 250, 26)) + far.f('#4f5a70', hills(200, 240, 14, x, 280).replace('<path', `<path transform="translate(${x} 0)" clip-path="inset(0)"`));
      t += `<rect x="${x}" y="110" width="200" height="170" fill="none" stroke="${mid.ink}" stroke-width="6"/>` + mid.f('#8a7358', R(x - 8, 280, 216, 12)) + mid.t(1.2, LN(x + 100, 110, x + 100, 280), LN(x, 195, x + 200, 195));
      return t;
    };
    // 丘が窓からはみ出ないよう、窓ごとに切り抜く
    for (const x of [60, 330, 870]) s += `<svg x="${x - 3}" y="107" width="206" height="176" viewBox="${x - 3} 107 206 176">${win(x)}</svg>` + mid.f('#8a7358', R(x - 8, 280, 216, 12));
    // 腰板
    s += mid.f('#8f7860', R(-10, 300, W + 20, GY - 300)) + mid.f('#7a644e', R(-10, 294, W + 20, 10));
    for (let x = 20; x < W; x += 46) s += mid.t(0.4, LN(x, 304, x, GY));
    // 教室の引き戸と札
    s += mid.f('#7a644e', R(594, 96, 216, GY - 96)) + mid.f('#9a8262', R(604, 106, 96, GY - 106), R(704, 106, 96, GY - 106)) + mid.f('#8f9ab0', R(618, 124, 68, 110), R(718, 124, 68, 110)) + mid.t(0.5, LN(652, 124, 652, 234), LN(752, 124, 752, 234));
    s += mid.f('#d8cfb8', R(820, 100, 16, 54)) + mid.l(LN(828, 96, 828, 100));
    // 手洗い場と鏡
    s += mid.f('#b9c4c4', R(1104, 150, 120, 110)) + mid.f('#8a7358', R(1098, 144, 132, 8), R(1098, 258, 132, 8));
    s += near.f('#a5a8a4', R(1080, GY - 76, 180, 40, 5)) + near.f('#8f9290', R(1096, GY - 36, 14, 40), R(1230, GY - 36, 14, 40));
    for (const x of [1110, 1164, 1218]) s += near.l(PL(x, GY - 76, x, GY - 100, x + 14, GY - 100, x + 14, GY - 92));
    // 掃除用具入れ、バケツ、消火器
    s += near.f('#8f9a98', R(450, GY - 190, 90, 194)) + near.t(0.5, LN(495, GY - 190, 495, GY + 4)) + near.f('#5f6a6a', R(464, GY - 170, 22, 6), R(504, GY - 170, 22, 6), R(484, GY - 100, 5, 18), R(500, GY - 100, 5, 18));
    s += near.f('#a8504a', PG(360, GY - 30, 404, GY - 30, 398, GY + 4, 366, GY + 4)) + near.l(PA(`M362 ${GY - 30}Q382 ${GY - 62} 402 ${GY - 30}`));
    s += near.l(LN(300, GY + 2, 318, GY - 130)) + near.f('#b9a070', PG(286, GY + 4, 292, GY - 24, 312, GY - 24, 318, GY + 4));
    // ぶら下がった明かり
    for (const x of [230, 560, 900, 1230]) s += mid.l(LN(x, 54, x, 76)) + mid.f('#e0d09a', PG(x - 20, 92, x - 10, 76, x + 10, 76, x + 20, 92));
    // 手前: 板の床
    s += band('#9a8566', GY, H - GY) + near.l(LN(0, GY, W, GY));
    for (const y of [GY + 22, GY + 50, GY + 86]) s += near.t(0.4, LN(0, y, W, y));
    const r = rng(111);
    for (let row = 0; row < 4; row++) for (let x = r() * 200; x < W; x += 180 + r() * 120) { const y = [GY, GY + 22, GY + 50, GY + 86][row], y2 = [GY + 22, GY + 50, GY + 86, H][row]; s += near.t(0.4, LN(x, y, x, y2)); }
    return s;
  },

  // ---------------- ツチノコ: 山あいの畑 ----------------
  tsuchinoko() {
    const sky = '#a8c2b6', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#b6ccbc', 200, 120);
    s += cloud(far, 620, 70, 1.2, '#dde8de') + cloud(far, 1120, 120, 0.9, '#dde8de');
    // 奥: せまる山
    s += far.f('#5f8a70', PA(`M-20 ${GY}L-20 150Q160 60 330 200Q420 270 560 250Q760 110 930 220Q1100 300 1300 130L1300 ${GY}Z`));
    for (const [x, y, sc] of [[90, 210, 0.5], [180, 190, 0.45], [260, 220, 0.5], [720, 220, 0.5], [800, 200, 0.45], [1180, 230, 0.5], [1240, 210, 0.45]]) s += pine(far, x, y, sc, { leaf: '#4f7a60' });
    // 中: 段々畑と石垣
    const terrace = (y, h, seed, crop) => {
      let t = mid.f('#8fa870', R(-10, y, W + 20, h)) + mid.f('#9a9a8c', R(-10, y + h - 22, W + 20, 22));
      const rr = rng(seed);
      for (let x = rr() * 30; x < W; x += 36 + rr() * 22) t += mid.t(0.4, LN(x, y + h - 22, x + 4, y + h - 11), LN(x + 18, y + h - 11, x + 14, y + h));
      t += mid.t(0.4, LN(0, y + h - 11, W, y + h - 11));
      const a = [];
      for (let x = 10 + rr() * 20; x < W; x += 34) a.push(C(x, y + h - 30, 9), C(x + 9, y + h - 36, 7));
      return t + mid.u(crop, a);
    };
    s += terrace(270, 60, 121, '#6f9a5a') + terrace(330, 74, 122, '#7fa060');
    // 納屋、かかし、切り株
    s += house(mid, 1040, 330, 170, 120, { wall: '#9a7f62', roof: '#6a5a52', win: '#5f5048', door: '#5f5048', kind: 'gable' });
    s += mid.l(LN(360, 330, 360, 250), LN(326, 272, 394, 272)) + mid.f('#c9b080', C(360, 244, 14)) + mid.f('#a8605a', PG(336, 268, 384, 268, 378, 304, 342, 304)) + mid.f('#b59a5a', PG(338, 236, 360, 218, 382, 236));
    s += tree(mid, 180, 332, 0.8, { leaf: '#5f8a58' }) + tree(mid, 820, 334, 0.7);
    // 手前: 土の道、用水路、草むら、切り株
    s += ground(near, '#a4926e', '#7f9a5c', '#8aa565');
    s += near.f('#82a5a8', R(-10, GY - 16, W + 20, 14)) + near.f('#9a9a8c', R(-10, GY - 22, W + 20, 8)) + near.f('#9a9a8c', R(-10, GY - 4, W + 20, 8));
    for (let x = 30; x < W; x += 70) s += near.t(0.4, LN(x, GY - 22, x, GY - 14), LN(x + 30, GY - 4, x + 30, GY + 4));
    s += near.f('#9a8060', R(600, GY - 30, 70, 34, 6)) + near.f('#c0a880', E(635, GY - 30, 35, 9)) + near.t(0.5, E(635, GY - 30, 18, 4));
    s += bush(near, 120, GY + 6, 0.8, '#6a9055') + bush(near, 190, GY + 6, 0.55, '#75995c') + bush(near, 1180, GY + 6, 0.8, '#6a9055') + bush(near, 900, GY + 6, 0.5, '#75995c');
    s += rock(near, 400, GY + 6, 0.5, '#9a9a8c') + pebbles(near, 123, '#93825f') + tufts(near, 124, '#6a8a50', 492, 522, 22);
    return s;
  },

  // ---------------- チュパカブラ: 町はずれの牧場（夜） ----------------
  chupacabra() {
    const sky = '#687290', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#747d98', 230, 180);
    s += far.f('#e0d8b0', C(250, 110, 44)) + far.n('#687290', C(268, 100, 36));
    const r = rng(131); const st = [];
    for (let i = 0; i < 26; i++) st.push(C(r() * W, 30 + r() * 200, 1.6 + r() * 1.6));
    s += far.n('#d8d8c8', st);
    s += far.f('#4f6a70', hills(W, 330, 40, 132, GY));
    // 奥: 風車
    s += far.f('#8a8a9a', PG(1088, GY - 40, 1098, GY - 230, 1106, GY - 230, 1116, GY - 40)) + far.l(LN(1102, GY - 230, 1102, GY - 300), LN(1102, GY - 230, 1040, GY - 200), LN(1102, GY - 230, 1160, GY - 196)) + far.f('#8a8a9a', C(1102, GY - 230, 7));
    s += mid.f('#6f8566', hills(W, 372, 14, 133, GY));
    // 中: 牛舎、サイロ、干し草
    s += mid.f('#a5a8a4', R(560, GY - 250, 76, 250)) + mid.f('#8f9290', PA(`M556 ${GY - 250}A42 38 0 0 1 640 ${GY - 250}Z`)) + mid.t(0.5, LN(560, GY - 180, 636, GY - 180), LN(560, GY - 110, 636, GY - 110));
    s += mid.f('#9a5a50', R(660, GY - 130, 300, 130)) + mid.f('#6a5a60', PG(640, GY - 130, 700, GY - 200, 920, GY - 200, 980, GY - 130));
    s += mid.f('#7a4a44', R(770, GY - 96, 80, 96)) + mid.l(LN(770, GY - 96, 850, GY), LN(850, GY - 96, 770, GY), LN(810, GY - 96, 810, GY)) + mid.f('#d6bb6a', R(690, GY - 96, 44, 36), R(886, GY - 96, 44, 36)) + mid.f('#d8cfb8', C(810, GY - 160, 16));
    s += tree(mid, 120, GY, 1.1, { leaf: '#4f6f5a' }) + tree(mid, 1210, GY, 0.9, { leaf: '#4f6f5a' });
    // 手前: 牧草地、柵、干し草、水飲み場、牛乳缶
    s += ground(near, '#7c8c68', '#6f8060', '#869672');
    s += fence(near, -10, GY + 2, 460, 54, '#a59478', 60) + fence(near, 600, GY + 2, 700, 54, '#a59478', 60);
    s += near.f('#a59478', PG(450, GY - 40, 520, GY - 6, 516, GY + 2, 446, GY - 32));
    const hay = (x, y, sc) => near.f('#c0a860', R(x - 34 * sc, y - 44 * sc, 68 * sc, 44 * sc, 8 * sc)) + near.t(0.5, LN(x - 14 * sc, y - 44 * sc, x - 14 * sc, y), LN(x + 14 * sc, y - 44 * sc, x + 14 * sc, y));
    s += hay(250, GY + 6, 1) + hay(322, GY + 6, 1) + hay(286, GY - 38, 1);
    s += near.f('#8a7358', PG(1000, GY - 30, 1130, GY - 30, 1120, GY + 6, 1010, GY + 6)) + near.f('#7f9aa8', PG(1008, GY - 26, 1122, GY - 26, 1120, GY - 18, 1010, GY - 18));
    for (const x of [1160, 1196]) s += near.f('#a5a8a4', PA(`M${x - 13} ${GY + 6}L${x - 13} ${GY - 26}Q${x - 13} ${GY - 36} ${x - 6} ${GY - 38}L${x - 6} ${GY - 46}L${x + 6} ${GY - 46}L${x + 6} ${GY - 38}Q${x + 13} ${GY - 36} ${x + 13} ${GY - 26}L${x + 13} ${GY + 6}Z`));
    s += tufts(near, 134, '#5f7a55', 492, 522, 20) + pebbles(near, 135, '#6f7f5f', 8);
    return s;
  },

  // ---------------- ビッグフット: 山奥の登山道 ----------------
  bigfoot() {
    const sky = '#a7b8be', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#b5c4c4', 200, 130);
    s += cloud(far, 200, 70, 1.2, '#dbe3e2') + cloud(far, 900, 60, 1, '#dbe3e2');
    s += mountains(far, W, 340, 290, 141, GY, '#6a7c98', '#eef0ec', 300);
    s += far.f('#5f8070', hills(W, 318, 30, 142, GY));
    const r = rng(143);
    for (let x = -10; x < W; x += 52 + r() * 30) s += pine(far, x, 340 + r() * 14, 0.6 + r() * 0.3, { leaf: '#4f7562' });
    // 中: 深い森、山小屋、岩
    for (let x = 20; x < W; x += 92 + r() * 60) { if (x > 820 && x < 1040) continue; s += pine(mid, x, GY, 1.3 + r() * 0.6, { leaf: r() > 0.5 ? '#4f6f5a' : '#587a5a' }); }
    s += house(mid, 930, GY, 190, 140, { wall: '#8f7860', roof: '#6a5a58', win: '#d6bb6a', door: '#5f5048', kind: 'gable', chimney: true });
    s += smoke(far, 990, 228, 0.8, '#dbe3e2');
    s += rock(mid, 600, GY, 1.6, '#8f9494') + rock(mid, 330, GY, 1.1, '#8f9494');
    // 手前: 山道、道しるべ、折れた木、大きな足あと
    s += ground(near, '#9c9079', '#7a8f60', '#8a9a68');
    s += near.f('#8a7358', R(1136, GY - 110, 10, 114)) + near.f('#b59a70', PG(1100, GY - 106, 1180, GY - 106, 1198, GY - 92, 1180, GY - 78, 1100, GY - 78)) + near.f('#b59a70', PG(1186, GY - 70, 1106, GY - 70, 1090, GY - 58, 1106, GY - 46, 1186, GY - 46));
    // 折れた木
    s += near.f('#7a6450', PG(180, GY + 6, 184, GY - 70, 196, GY - 54, 206, GY - 80, 218, GY - 58, 226, GY - 74, 230, GY + 6));
    s += near.f('#7a6450', PG(236, GY - 20, 420, GY - 34, 424, GY - 6, 240, GY + 6)) + near.f('#c0a880', E(422, GY - 20, 8, 14)) + near.f('#587a5a', PG(300, GY - 30, 330, GY - 70, 350, GY - 32)) + near.t(0.5, LN(270, GY - 14, 330, GY - 18));
    s += rock(near, 760, GY + 6, 0.8, '#9a9c98') + bush(near, 60, GY + 6, 0.8, '#5f8055') + bush(near, 1240, GY + 6, 0.7, '#5f8055');
    const foot = (x, y, fl) => { const d = fl ? -1 : 1; return near.f('#85795f', E(x, y, 30, 11), C(x + 34 * d, y - 9, 5), C(x + 38 * d, y - 1, 5), C(x + 36 * d, y + 7, 4.5)); };
    s += foot(300, 502, 0) + foot(560, 512, 0) + foot(820, 500, 0) + foot(1080, 512, 0);
    s += tufts(near, 144, '#62804f', 490, 496, 10) + pebbles(near, 145, '#8a7f68');
    return s;
  },

  // ---------------- ネッシー: 霧の湖 ----------------
  nessie() {
    const sky = '#b0bcbe', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#bcc6c6', 170, 130);
    s += far.f('#d8d6c0', C(400, 120, 40));
    s += far.f('#6a8090', hills(W, 232, 62, 151, 312));
    s += far.f('#6f8a85', hills(W, 286, 22, 152, 312));
    // 湖
    s += band('#93aeb2', 300, GY - 300) + far.l(LN(0, 300, W, 300));
    const r = rng(153); let wv = '';
    for (let i = 0; i < 26; i++) { const x = r() * W, y = 316 + r() * 78, w = 26 + r() * 34; wv += PA(`M${x} ${y}q${w / 4} -4 ${w / 2} 0t${w / 2} 0`); }
    s += mid.lc('#c9dad8', 0.9, wv);
    // 奥: 向こう岸の展望台と島
    s += far.f('#6f8a85', PA('M860 300Q930 262 1010 300Z')) + pine(far, 920, 286, 0.4) + pine(far, 950, 290, 0.35);
    s += far.l(LN(180, 300, 186, 240), LN(230, 300, 224, 240)) + far.f('#9a9088', R(170, 222, 70, 20)) + far.f('#7a7078', PG(162, 222, 205, 200, 248, 222));
    // 霧
    const fog = (x, y, w, h, o) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="#dfe5e2" opacity="${o}"/>`;
    s += fog(-60, 250, 560, 30, 0.55) + fog(600, 232, 760, 26, 0.5) + fog(300, 280, 640, 24, 0.5);
    // 中: ボート小屋、桟橋、ボート、売店
    s += mid.l(LN(80, GY, 80, 340), LN(170, GY, 170, 340), LN(260, GY, 260, 340));
    s += house(mid, 170, 352, 230, 130, { wall: '#9a8a78', roof: '#6a6470', win: '#6f7a88', door: '#6a5a50', kind: 'gable' });
    s += mid.f('#9a8468', PG(290, 352, 620, 352, 620, 364, 290, 364));
    for (const x of [340, 420, 500, 580, 612]) s += mid.f('#8a7358', R(x, 352, 9, 44));
    s += mid.f('#a8605a', PA('M660 372Q700 396 780 372L770 366L670 366Z')) + mid.l(LN(716, 370, 750, 340));
    s += house(mid, 1100, GY, 220, 150, { wall: '#a59a84', roof: '#5f7a80', win: '#d6bb6a', door: '#6a5a50', kind: 'tile' });
    s += mid.f('#a8605a', PG(1010, GY - 66, 1190, GY - 66, 1200, GY - 50, 1000, GY - 50)) + mid.f('#d8cfb8', R(1060, GY - 138, 80, 24, 4));
    s += fog(700, 330, 620, 22, 0.4) + fog(-40, 376, 520, 20, 0.4);
    // 手前: 岸、葦、岩
    s += ground(near, '#9a9684', '#8a9070', '#a8a492');
    s += reeds(near, 360, GY + 6, 0.9, { seed: 6 }) + reeds(near, 880, GY + 6, 1, { seed: 7 }) + reeds(near, 930, GY + 8, 0.75, { seed: 8 });
    s += rock(near, 560, GY + 8, 0.8, '#8f9590') + rock(near, 1250, GY + 8, 0.7, '#8f9590');
    s += near.f('#8a7358', R(700, GY - 60, 8, 64)) + near.f('#c9bfa0', R(672, GY - 64, 64, 34, 3)) + near.f('#5f7a80', PA(`M684 ${GY - 42}q10 -10 20 0t20 0`).replace('/>', ' fill="none"/>'));
    s += pebbles(near, 154, '#85816f', 18) + tufts(near, 155, '#6f8058', 492, 522, 14);
    return s;
  },
  // ---------------- 特別ステージ 狂った荒野 ----------------
  // 夕焼けの荒野。岩山（メサ）、サボテン、枯れ木、風に転がる草。空の色が少しおかしい（狂ったハッピーの場所）
  wild() {
    const sky = '#c98a6a', { far, mid, near } = pens(sky);
    let s = full(sky) + band('#d8a070', 150, 120) + band('#e0b878', 250, 160);
    s += far.f('#f0d8a0', C(930, 250, 74)) + far.f('#f6e6b8', C(930, 250, 54)); // 大きな夕日
    s += cloud(far, 220, 96, 1.2, '#b07a8a') + cloud(far, 700, 70, 0.9, '#b07a8a') + cloud(far, 1150, 120, 1.0, '#a8708a');
    // 遠くの岩山（上が平らなメサ）
    const mesa = (P, x, w, h, fill) => P.f(fill, PG(x, GY, x + w * 0.1, GY - h, x + w * 0.9, GY - h, x + w, GY)) + P.t(0.5, LN(x + w * 0.14, GY - h * 0.62, x + w * 0.86, GY - h * 0.62)) + P.t(0.4, LN(x + w * 0.1, GY - h * 0.3, x + w * 0.9, GY - h * 0.3));
    s += mesa(far, 40, 300, 150, '#a86a5a') + mesa(far, 420, 190, 100, '#b07462') + mesa(far, 1010, 280, 170, '#a0645a');
    s += far.f('#b88468', hills(W, 372, 14, 21, GY));
    // 中: 岩の塔、枯れ木、看板
    s += mid.f('#9a6250', PG(640, GY, 652, GY - 120, 668, GY - 136, 690, GY - 118, 700, GY)) + mid.t(0.5, LN(650, GY - 70, 694, GY - 70));
    s += mid.f('#6a4a40', PA(`M250 ${GY}L256 ${GY - 96}L232 ${GY - 132}M256 ${GY - 96}L286 ${GY - 140}M254 ${GY - 60}L282 ${GY - 84}`).replace('/>', ' fill="none" stroke-width="7"/>'));
    const cactus = (P, x, y, k, fill = '#6a8a5a') => P.f(fill, R(x - 9 * k, y - 78 * k, 18 * k, 78 * k, 9 * k)) + P.f(fill, PA(`M${x - 9 * k} ${y - 36 * k}h${-16 * k}v${-24 * k}h${9 * k}v${15 * k}h${7 * k}Z`)) + P.f(fill, PA(`M${x + 9 * k} ${y - 46 * k}h${18 * k}v${-26 * k}h${-9 * k}v${17 * k}h${-9 * k}Z`));
    s += cactus(mid, 470, GY, 1.1) + cactus(mid, 880, GY, 0.9, '#5f8058') + cactus(mid, 1180, GY, 1.2);
    s += mid.f('#8a6a50', R(1056, GY - 70, 8, 70)) + mid.f('#c9b088', PG(1020, GY - 96, 1104, GY - 104, 1106, GY - 70, 1022, GY - 62)); // かたむいた看板
    // 手前: 赤土の地面、岩、転がる草
    s += ground(near, '#b8805a', '#a87050', '#c8946a');
    s += rock(near, 150, GY + 8, 0.9, '#9a6a58') + rock(near, 760, GY + 8, 0.7, '#9a6a58') + rock(near, 1240, GY + 10, 0.8, '#8f6052');
    s += near.f('#b89a60', C(380, GY + 30, 16)) + near.t(0.6, PA(`M368 ${GY + 30}q12 -14 24 0M370 ${GY + 36}q10 8 20 0M380 ${GY + 16}v28`).replace('/>', ' fill="none"/>')); // 転がる草
    s += pebbles(near, 171, '#946650', 18) + tufts(near, 172, '#a89058', 492, 522, 10);
    return s;
  },
};

export const BG_IDS = Object.keys(SCENES);

const ids = process.argv.slice(2).length ? process.argv.slice(2) : BG_IDS;
for (const id of ids) {
  const svg = join(ROOT, 'art_src', 'bg', `${id}.svg`);
  save(svg, svgDoc(W, H, SCENES[id]()));
  await shot(`file://${svg}`, join(ROOT, 'assets', 'bg', `${id}.png`), W, H);
  console.log('bg', id);
}
