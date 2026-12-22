// 追加の家具（新しいIDK 5体ぶん・23個）の絵を作る: art_src/furniture/{id}.svg → assets/furniture/{id}.png
// 使い方: node tools/art/furniture2.mjs [id ...]   （id を省くと、このファイルにある23個ぜんぶ）
// 絵柄・大きさの決まりは tools/art/furniture.mjs と同じ（data/furniture.js の w:h の2.6倍、線の太さ5、左右中央・下端そろえ）。
// このファイルで定義した id しか書き出さないので、前からある家具の絵は変わらない。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FURNITURE } from '../../data/furniture.js';
import { pen, R, C, E, PG, PL, PA, LN, G, tube, star, clipIn, rng, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.FURN_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/furn2';

// ---- 色（furniture.mjs と同じ、くすんだ色） ----
const wood = '#a87c55', woodD = '#7a5638', woodL = '#c9a070', cream = '#efe6d2', white = '#f2efe6';
const red = '#b8483e', redD = '#8f372f', blue = '#5f8fa6', sky = '#a9cddc', green = '#6f9a62', greenD = '#3f6650';
const yellow = '#e2c263', gray = '#9aa0a8', dark = '#55556a', purple = '#8672a0', pink = '#d99aa6', navy = '#3f4f80';
const straw = '#d6bf72', metal = '#b9c0c6', orange = '#d98a45', terra = '#b5694a', skin = '#efd9b8';
const INK = '#1d1826';

const D = {}; // id → { w, h, sw, draw }
const def = (id, w, h, draw) => { D[id] = { w, h, sw: 5, draw }; };
const mirror = (W, inner) => G(inner, `transform="translate(${W} 0) scale(-1 1)"`);
const rot = (inner, deg, x, y) => G(inner, `transform="rotate(${deg} ${x} ${y})"`);
// 本の列（x から w のはば、下端 y）
function books(p, x, y, w, h, seed) {
  const r = rng(seed), cols = [red, blue, yellow, green, purple, cream, pink, navy, orange];
  const out = [];
  let bx = x;
  while (bx < x + w - 14) {
    const bw = Math.min(14 + Math.floor(r() * 9), x + w - bx), bh = h * (0.72 + r() * 0.26);
    out.push(p.f(cols[Math.floor(r() * cols.length)], R(bx, y - bh, bw, bh, 2)));
    bx += bw;
  }
  return out;
}
// 肉球（輪郭線なし）と骨
const paw = (x, y, s = 1) => [C(x, y, 6.5 * s), C(x - 8.5 * s, y - 6 * s, 3.2 * s), C(x - 3.2 * s, y - 10.5 * s, 3.2 * s), C(x + 3.2 * s, y - 10.5 * s, 3.2 * s), C(x + 8.5 * s, y - 6 * s, 3.2 * s)];
const bone = (x, y, s = 1) => [R(x - 12 * s, y - 3.5 * s, 24 * s, 7 * s), C(x - 13 * s, y - 4 * s, 4.5 * s), C(x - 13 * s, y + 4 * s, 4.5 * s), C(x + 13 * s, y - 4 * s, 4.5 * s), C(x + 13 * s, y + 4 * s, 4.5 * s)];

// ================= ターボババア =================
def('yutanpo', 130, 78, (p) => [ // 金属の湯たんぽ（横置き）
  p.f(yellow, R(54, 3, 22, 18, 4)),
  p.f('#c3c9c4', R(4, 16, 122, 59, 28)),
  p.t(0.8, PA('M30 23 Q22 46 30 68'), PA('M48 19 Q42 46 48 72'), PA('M82 19 Q88 46 82 72'), PA('M100 23 Q108 46 100 68')),
  p.lc(white, 1.2, LN(14, 40, 19, 31)),
]);
def('umeboshi_jar', 120, 130, (p) => { // 茶色い壺に梅の札
  const body = PA('M22 40 C2 60 4 104 20 120 Q24 127 34 127 H86 Q96 127 100 120 C116 104 118 60 98 40Z');
  return [
    p.f('#8a5a48', body),
    clipIn(body, p.n('#6a4234', R(0, 36, 120, 22))),
    p.l(body),
    p.f(cream, R(40, 66, 40, 42, 3)),
    p.f(red, C(60, 87, 11)),
    p.f(woodL, R(50, 10, 20, 18, 6)),
    p.f('#a87058', R(22, 24, 76, 18, 7)),
  ];
});
def('shoe_shelf', 208, 182, (p) => {
  const shoe = (x, y, c) => [
    p.f(c, PA(`M${x} ${y - 7} V${y - 26} Q${x + 10} ${y - 31} ${x + 18} ${y - 24} L${x + 30} ${y - 16} Q${x + 50} ${y - 15} ${x + 50} ${y - 7}Z`)),
    p.f(white, R(x - 1, y - 9, 52, 9, 4)),
    p.t(0.6, LN(x + 21, y - 22, x + 16, y - 15), LN(x + 28, y - 18, x + 23, y - 12)),
  ];
  const out = [p.f(wood, R(3, 3, 202, 176, 6)), p.f(woodD, R(16, 16, 176, 46, 2), R(16, 72, 176, 44, 2), R(16, 126, 176, 42, 2))];
  const cols = [[red, white, blue], [yellow, navy, pink], [green, orange, '#dfe3e6']];
  [62, 116, 168].forEach((y, i) => [22, 78, 134].forEach((x, j) => out.push(shoe(x, y, cols[i][j]))));
  return out;
});
def('trophy', 104, 156, (p) => [
  tube(p, 'M26 22 C2 22 4 60 36 62', 6, yellow),
  tube(p, 'M78 22 C102 22 100 60 68 62', 6, yellow),
  p.f('#c9a84a', R(45, 74, 14, 30, 2)),
  p.f(yellow, PA('M22 8 H82 C82 50 72 80 52 80 C32 80 22 50 22 8Z')),
  p.n('#f4e6a8', star(52, 38, 14)),
  p.f(yellow, R(17, 3, 70, 11, 5)),
  p.f(yellow, R(32, 100, 40, 13, 4)),
  p.f(woodD, R(18, 111, 68, 42, 5)),
  p.f(cream, R(33, 124, 38, 15, 2)),
  p.t(0.6, LN(40, 131.5, 64, 131.5)),
]);

// ================= スーツの骸骨 =================
def('office_desk', 286, 156, (p) => [ // 片そでの事務机。卓上に書類・ペン立て・明かり
  p.f(cream, R(28, 27, 58, 14, 2), R(34, 16, 50, 12, 2)),
  p.t(0.6, LN(42, 22, 74, 22), LN(38, 34, 76, 34)),
  p.l(LN(114, 22, 110, 8), LN(122, 22, 128, 6)),
  p.f(dark, R(106, 20, 24, 22, 3)),
  p.f(yellow, R(227, 20, 8, 16, 2), R(212, 33, 38, 8, 3)),
  p.f(greenD, PA('M196 24 Q196 6 216 6 H246 Q266 6 266 24Z')),
  p.f(woodD, R(30, 56, 150, 44, 2)),
  p.f(wood, R(14, 56, 18, 97, 3)),
  p.f(wood, R(178, 56, 94, 97, 4)),
  p.f(woodL, R(188, 66, 74, 23, 3), R(188, 95, 74, 23, 3), R(188, 124, 74, 23, 3)),
  p.f(dark, R(214, 74, 22, 6, 3), R(214, 103, 22, 6, 3), R(214, 132, 22, 6, 3)),
  p.f(woodL, R(3, 40, 280, 18, 5)),
]);
def('file_shelf', 182, 286, (p) => {
  const out = [p.f('#9a8468', R(3, 3, 176, 280, 6)), p.f(woodD, R(16, 16, 150, 70, 2), R(16, 96, 150, 70, 2))];
  const binder = (x, y, c) => [p.f(c, R(x, y + 12, 23, 58, 2)), p.f(cream, R(x + 5, y + 19, 13, 20, 1)), p.n(INK, C(x + 11.5, y + 56, 3))];
  [navy, navy, greenD, red, navy, dark].forEach((c, i) => out.push(binder(20 + i * 23.5, 16, c)));
  [greenD, red, navy].forEach((c, i) => out.push(binder(20 + i * 23.5, 96, c)));
  out.push(p.f(cream, R(100, 156, 58, 10, 2), R(104, 146, 52, 10, 2), R(100, 136, 56, 10, 2)));
  out.push(p.f(woodL, R(16, 178, 72, 92, 3), R(94, 178, 72, 92, 3)));
  out.push(p.f(dark, R(76, 214, 6, 20, 3), R(100, 214, 6, 20, 3)));
  return out;
});
def('suit_rack', 182, 286, (p) => [ // 木のスタンドに紺の上着とネクタイ
  p.f(woodD, PG(91, 258, 152, 274, 152, 283, 30, 283, 30, 274)),
  p.f(wood, R(85, 14, 12, 250, 5)),
  p.f('#454c68', PA('M91 30 L146 50 Q160 56 161 72 L166 176 Q150 184 136 178 L134 206 H48 L46 178 Q32 184 16 176 L21 72 Q22 56 36 50Z')),
  p.l(LN(47, 178, 50, 92), LN(135, 178, 132, 92), LN(91, 104, 91, 206)),
  p.f(white, PG(70, 38, 91, 30, 112, 38, 91, 104)),
  p.f(red, PG(86, 44, 96, 44, 99, 90, 91, 102, 83, 90)),
  p.f('#343a52', PG(70, 38, 91, 104, 74, 88, 58, 66), PG(112, 38, 91, 104, 108, 88, 124, 66)),
  p.f(yellow, C(91, 134, 4.5), C(91, 162, 4.5)),
  p.l(LN(56, 150, 76, 150), LN(106, 150, 126, 150)),
  p.f(woodL, C(91, 14, 11)),
]);
def('alarm_clock', 94, 104, (p) => [ // ベルが2つの目覚まし時計
  tube(p, 'M26 86 L17 95', 5, dark), tube(p, 'M68 86 L77 95', 5, dark),
  p.l(PA('M30 14 C30 -1 64 -1 64 14')),
  p.f(yellow, C(24, 22, 15), C(70, 22, 15)),
  p.f(dark, R(43, 8, 8, 14, 3)),
  p.f(red, C(47, 58, 40)),
  p.f(cream, C(47, 58, 29)),
  p.t(0.6, LN(47, 33, 47, 38), LN(47, 78, 47, 83), LN(22, 58, 27, 58), LN(67, 58, 72, 58)),
  p.l(LN(47, 58, 47, 42), LN(47, 58, 60, 65)),
  p.n(INK, C(47, 58, 4)),
]);
def('kanyo_plant', 130, 286, (p) => [ // 背の高い観葉植物（白い鉢）
  tube(p, 'M65 226 C58 180 72 120 64 56', 7, woodD),
  p.f(greenD, E(36, 182, 32, 16, 25), E(96, 160, 32, 16, -25)),
  p.f(green, E(34, 122, 30, 15, 35), E(96, 100, 30, 15, -35)),
  p.f('#7fae6e', E(42, 68, 28, 14, 50), E(88, 52, 28, 14, -50)),
  p.f(green, E(65, 30, 15, 26)),
  p.t(0.7, LN(65, 12, 65, 50), LN(16, 170, 54, 192), LN(116, 148, 78, 170), LN(14, 106, 52, 136), LN(116, 84, 78, 114)),
  p.f(white, PG(34, 234, 96, 234, 88, 283, 42, 283)),
  p.f(navy, PG(36.5, 250, 93.5, 250, 91.5, 262, 38.5, 262)),
  p.f(white, R(26, 220, 78, 18, 6)),
]);

// ================= 筋肉ネコ =================
def('dumbbell', 156, 68, (p) => {
  const half = [p.f('#6b6b80', R(5, 15, 20, 40, 6)), p.f(dark, R(22, 4, 23, 61, 7)), p.lc('#8a8aa0', 1, LN(30, 14, 30, 30))];
  return [
    p.f(metal, R(40, 27, 76, 14, 4)),
    p.t(0.6, LN(62, 28, 62, 40), LN(70, 28, 70, 40), LN(78, 28, 78, 40), LN(86, 28, 86, 40), LN(94, 28, 94, 40)),
    half, mirror(156, half),
  ];
});
def('scratch_post', 104, 234, (p) => {
  const ropes = [];
  for (let y = 46; y < 212; y += 13) ropes.push(LN(36, y, 68, y - 5));
  return [
    p.f(straw, R(36, 28, 32, 190, 4)),
    p.t(0.6, ropes),
    p.lc(woodD, 0.9, LN(44, 96, 50, 128), LN(51, 94, 57, 126), LN(58, 96, 64, 128)),
    p.l(LN(86, 30, 86, 62)),
    p.f(red, C(86, 70, 9)),
    p.f(wood, R(12, 14, 80, 18, 7)),
    p.f(woodL, R(6, 214, 92, 17, 6)),
  ];
});
def('sandbag', 156, 312, (p) => { // スタンドにつるしたサンドバッグ
  const bag = R(28, 56, 68, 192, 26);
  return [
    p.f(gray, R(118, 8, 13, 290, 4)),
    p.f(gray, R(36, 6, 98, 13, 5)),
    tube(p, 'M124 252 L96 298', 6, gray),
    p.l(LN(50, 19, 50, 62), LN(74, 19, 74, 62)),
    p.f(red, bag),
    clipIn(bag, [p.n(redD, R(20, 50, 90, 30), R(20, 218, 90, 34)), p.n(cream, R(20, 132, 90, 34))]),
    p.l(bag, LN(28, 80, 96, 80), LN(28, 218, 96, 218), LN(28, 132, 96, 132), LN(28, 166, 96, 166)),
    p.n(red, star(62, 149, 11)),
    p.f(dark, R(8, 294, 140, 15, 5)),
  ];
});
def('protein_shelf', 208, 234, (p) => {
  const tub = (x, y, c, h = 56) => [p.f(c, R(x, y - h, 48, h, 6)), p.f(dark, R(x - 2, y - h - 10, 52, 14, 4)), p.f(cream, R(x + 7, y - h + 12, 34, 28, 3)), p.n(c, star(x + 24, y - h + 26, 10))];
  const shaker = (x, y, c) => [p.f('#cfe2ea', PG(x, y - 54, x + 28, y - 54, x + 25, y, x + 3, y)), p.n(cream, PG(x + 2.5, y - 30, x + 25.5, y - 30, x + 23.5, y - 2.5, x + 4.5, y - 2.5)), p.l(PG(x, y - 54, x + 28, y - 54, x + 25, y, x + 3, y)), p.f(c, R(x + 9, y - 76, 10, 10, 2)), p.f(c, R(x - 2, y - 68, 32, 15, 4))];
  return [
    p.f(wood, R(3, 3, 202, 228, 6)),
    p.f(woodD, R(16, 16, 176, 96, 2), R(16, 124, 176, 96, 2)),
    tub(24, 112, red, 62), tub(82, 112, yellow), shaker(148, 112, green),
    shaker(26, 220, orange), tub(70, 220, navy, 62), tub(130, 220, greenD, 50),
  ];
});
def('big_mirror', 182, 312, (p) => [ // 上が丸い大きな姿見（壁）
  p.f(woodL, PA('M5 309 V90 A86 86 0 0 1 177 90 V309Z')),
  p.f(sky, PA('M22 292 V90 A69 69 0 0 1 160 90 V292Z')),
  p.lc(white, 1.2, LN(42, 130, 92, 64), LN(42, 172, 124, 70), LN(84, 270, 140, 200), LN(112, 274, 142, 236)),
  p.f(yellow, C(91, 12, 7)),
]);

// ================= 猫と犬のコンビ =================
def('bunk_bed', 338, 260, (p) => {
  const bunk = (y, c) => [
    p.f(cream, R(28, y - 26, 282, 30, 10)),
    p.f(white, R(36, y - 42, 62, 24, 11)),
    p.f(c, PA(`M130 ${y - 34} H300 Q310 ${y - 34} 310 ${y - 24} V${y + 4} H120 V${y - 24} Q120 ${y - 34} 130 ${y - 34}Z`)),
    p.f(wood, R(22, y, 294, 20, 4)),
  ];
  return [
    bunk(96, orange), bunk(214, blue),
    p.n(cream, paw(170, 82, 1), paw(208, 86, 0.8)),
    p.n(cream, bone(180, 196, 0.9)),
    p.f(woodL, R(238, 100, 9, 138, 3), R(282, 100, 9, 138, 3)),
    p.f(woodL, R(238, 128, 53, 8, 3), R(238, 160, 53, 8, 3), R(238, 192, 53, 8, 3)),
    p.f(woodD, R(5, 20, 20, 237, 6), R(313, 20, 20, 237, 6)),
    p.f(woodD, R(5, 34, 328, 10, 4)),
    p.f(woodL, C(15, 14, 11), C(323, 14, 11)),
  ];
});
def('cat_tower', 182, 312, (p) => {
  const rope = (x, y0, y1) => { const a = []; for (let y = y0 + 12; y < y1 - 2; y += 13) a.push(LN(x, y, x + 22, y - 4)); return p.t(0.6, a); };
  return [
    p.f(straw, R(126, 60, 22, 234, 3), R(46, 150, 22, 76, 3)),
    rope(126, 60, 136), rope(126, 152, 294), rope(46, 150, 224),
    p.l(LN(96, 60, 96, 92)),
    p.f(red, C(96, 100, 9)),
    p.f(pink, PA('M92 48 Q92 22 110 22 H154 Q172 22 172 48Z')),
    p.f(cream, R(104, 32, 56, 16, 8)),
    p.f('#d8c8a8', R(82, 46, 96, 16, 6)),
    p.f('#d8c8a8', R(8, 136, 150, 16, 6)),
    p.f(purple, R(14, 222, 88, 74, 10)),
    p.f('#3d3a44', C(58, 262, 22)),
    p.n(cream, PG(30, 228, 40, 228, 35, 221), PG(76, 228, 86, 228, 81, 221)),
    p.f('#d8c8a8', R(4, 292, 174, 17, 6)),
  ];
});
def('doghouse_shelf', 208, 208, (p) => [ // 犬小屋の形の棚
  p.f(woodL, R(18, 76, 172, 129, 4)),
  p.f(woodD, R(30, 96, 148, 40, 2)),
  books(p, 34, 136, 84, 34, 5),
  p.u(cream, bone(148, 124, 1)),
  p.f(woodD, R(30, 146, 34, 50, 2), R(144, 146, 34, 50, 2)),
  p.f(blue, C(47, 182, 11)), p.f(yellow, R(152, 172, 18, 24, 3)),
  p.f('#3d3a44', PA('M72 205 V168 A32 32 0 0 1 136 168 V205Z')),
  p.f(pink, PA('M88 205 Q88 192 104 192 Q120 192 120 205Z')),
  p.f(red, PG(104, 4, 204, 70, 204, 86, 4, 86, 4, 70)),
  p.l(PL(18, 86, 104, 26, 190, 86)),
  p.f(cream, R(88, 56, 32, 16, 4)),
]);
def('twin_bowls', 182, 52, (p) => [ // 台にのった2つの食器（肉球と骨のしるし）
  p.f('#a8845f', PA('M24 16 Q50 -8 76 16Z'), PA('M106 16 Q132 -8 158 16Z')),
  p.f(pink, PA('M12 14 H88 L80 40 H20Z')),
  p.f(blue, PA('M94 14 H170 L162 40 H102Z')),
  p.n(cream, paw(50, 31, 0.75)),
  p.n(cream, bone(132, 27, 0.7)),
  p.f(wood, R(3, 38, 176, 11, 5)),
]);

// ================= 夢の男 =================
def('fluffy_bed', 390, 156, (p) => [ // 雲みたいな布団の大きなベッド
  p.f(woodD, R(46, 136, 20, 17, 3), R(344, 136, 20, 17, 3)),
  p.f(purple, PA('M4 142 V40 Q4 6 26 6 Q48 6 48 40 V142Z')),
  p.f(purple, R(24, 112, 352, 30, 6)),
  p.f(cream, R(30, 80, 344, 40, 12)),
  p.f(sky, R(54, 36, 78, 36, 17)),
  p.f(white, R(42, 52, 86, 38, 18)),
  p.f('#aab4dc', PA('M120 100 C108 70 130 52 154 62 C162 40 202 38 214 58 C228 38 270 38 280 58 C294 40 332 42 340 62 C366 56 388 78 376 104 Q384 128 362 130 H132 Q110 128 120 100Z')),
  p.t(0.7, PA('M154 62 C150 76 156 88 166 94'), PA('M214 58 C210 74 214 88 224 96'), PA('M280 58 C276 74 280 88 290 96'), PA('M340 62 C336 76 338 88 346 94')),
  p.n(yellow, star(190, 104, 10), star(256, 82, 8), star(318, 106, 10)),
]);
def('pillow_pile', 208, 130, (p) => [
  p.f(sky, R(5, 84, 112, 42, 19)),
  p.f(pink, R(98, 88, 105, 38, 17)),
  rot([p.f(cream, R(40, 48, 124, 42, 19)), p.t(0.7, PA('M62 60 Q70 69 62 78'), PA('M142 60 Q134 69 142 78'))], -4, 102, 69),
  rot([p.f('#b8a8e0', R(62, 8, 92, 42, 19)), p.n(yellow, star(108, 29, 10))], 6, 108, 29),
  p.t(0.7, PA('M24 96 Q32 105 24 114'), PA('M184 98 Q176 107 184 116')),
]);
def('sheep_plush', 146, 130, (p) => [
  p.f(dark, R(42, 102, 18, 25, 7), R(86, 102, 18, 25, 7)),
  p.u(white, C(73, 86, 30), C(42, 84, 20), C(104, 84, 20), C(52, 102, 17), C(94, 102, 17), C(73, 106, 17), C(54, 66, 18), C(92, 66, 18)),
  p.f('#d8cdb8', E(36, 46, 14, 8, 22), E(110, 46, 14, 8, -22)),
  p.f(skin, E(73, 50, 27, 25)),
  p.u(white, C(58, 26, 12), C(73, 20, 13), C(88, 26, 12)),
  p.n(INK, C(62, 50, 4.5), C(84, 50, 4.5)),
  p.f(pink, E(73, 60, 5.5, 3.5)),
  p.f(yellow, C(73, 78, 7)),
]);
def('music_box', 120, 104, (p) => [ // ふたの開いたオルゴール
  tube(p, 'M100 78 H110 V68', 4, metal),
  p.f(yellow, C(110, 64, 5.5)),
  p.f(woodL, R(10, 5, 88, 54, 4)),
  p.f(sky, R(21, 15, 66, 36, 2)),
  p.l(LN(54, 58, 54, 44)),
  p.f(yellow, star(54, 34, 13)),
  p.f(yellow, R(12, 93, 16, 8, 3), R(80, 93, 16, 8, 3)),
  p.f(purple, R(5, 56, 98, 40, 5)),
  p.f(cream, E(54, 76, 22, 11)),
  p.n(purple, C(46, 76, 3), C(54, 76, 3), C(62, 76, 3)),
  p.f(yellow, R(5, 54, 98, 9, 4)),
]);
def('moon_lamp', 130, 130, (p) => [ // 三日月の明かり（壁）
  p.l(LN(60, 10, 60, 16), LN(98, 10, 98, 50)),
  p.f(yellow, PA('M82 19 A52 52 0 1 0 110 87 A40 40 0 1 1 82 19Z')),
  p.l(PA('M30 62 Q37 69 44 62')),
  p.n(pink, E(36, 78, 6, 4)),
  p.f('#f4e6a8', star(98, 62, 12)),
  p.f(woodD, R(38, 3, 78, 10, 5)),
]);

// ================= 書き出し =================
const byId = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));
for (const [id, d] of Object.entries(D)) {
  const f = byId[id];
  if (!f) throw new Error(`data/furniture.js に無い: ${id}`);
  const w = Math.round(f.w * 2.6), h = Math.round(f.h * 2.6);
  if (d.w !== w || d.h !== h) throw new Error(`大きさが data と違う: ${id} ${d.w}×${d.h} → ${w}×${h}`);
}
const args = process.argv.slice(2);
for (const id of args) if (!D[id]) throw new Error(`このファイルに絵の定義が無い: ${id}`);
const ids = args.length ? args : Object.keys(D);
mkdirSync(`${ROOT}/art_src/furniture`, { recursive: true });
const jobs = ids.map((id) => {
  const d = D[id];
  const svg = `${ROOT}/art_src/furniture/${id}.svg`;
  writeFileSync(svg, svgDoc(d.w, d.h, d.draw(pen({ sw: d.sw }))));
  return { svg, out: `${ROOT}/assets/furniture/${id}.png`, w: d.w, h: d.h };
});
console.log(`${await renderSheet(jobs, TMP)} 件を書き出した`);
