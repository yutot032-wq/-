// 追加の家具（追加仕様05のIDK 10体ぶん・49個）の絵を作る: art_src/furniture/{id}.svg → assets/furniture/{id}.png
// 使い方: node tools/art/furniture3.mjs [id ...]   （id を省くと、このファイルにある49個ぜんぶ）
// 絵柄・大きさの決まりは tools/art/furniture.mjs と同じ（data/furniture.js の w:h の2.6倍、線の太さ5、左右中央・下端そろえ）。
// このファイルで定義した id しか書き出さないので、前からある家具の絵は変わらない（雪女の冷蔵庫 fridge はここでは描かない）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FURNITURE } from '../../data/furniture.js';
import { pen, R, C, E, PG, PL, PA, LN, G, tube, star, ring, clipIn, rng, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.FURN_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/furn3';

// ---- 色（furniture.mjs と同じ、くすんだ色） ----
const wood = '#a87c55', woodD = '#7a5638', woodL = '#c9a070', cream = '#efe6d2', white = '#f2efe6';
const red = '#b8483e', redD = '#8f372f', blue = '#5f8fa6', sky = '#a9cddc', green = '#6f9a62', greenD = '#3f6650';
const yellow = '#e2c263', gray = '#9aa0a8', dark = '#55556a', purple = '#8672a0', pink = '#d99aa6', navy = '#3f4f80';
const straw = '#d6bf72', metal = '#b9c0c6', orange = '#d98a45', terra = '#b5694a', skin = '#efd9b8';
const ice = '#cfe6ee', black = '#3d3a44', glow = '#f4e6a8';
const INK = '#1d1826';

const D = {}; // id → { w, h, sw, draw }
const def = (id, w, h, draw) => { D[id] = { w, h, sw: 5, draw }; };
const mirror = (W, inner) => G(inner, `transform="translate(${W} 0) scale(-1 1)"`);
const rot = (inner, deg, x, y) => G(inner, `transform="rotate(${deg} ${x} ${y})"`);
// 雪の結晶（線だけ。3本の線を交差させる）
const flake = (x, y, r) => [0, 60, 120].map((a) => { const c = Math.cos(a * Math.PI / 180) * r, s = Math.sin(a * Math.PI / 180) * r; return LN(x - c, y - s, x + c, y + s); });
// しずくの形
const drop = (x, y, s = 1) => PA(`M${x} ${y - 8 * s} Q${x + 7 * s} ${y + 2 * s} ${x} ${y + 6 * s} Q${x - 7 * s} ${y + 2 * s} ${x} ${y - 8 * s}Z`);
// 2段の棚のわく（物を置く下端は y=86 と y=170）
const shelf2 = (p, W, c = wood) => [p.f(c, R(3, 3, W - 6, 176, 6)), p.f(woodD, R(14, 14, W - 28, 72, 2), R(14, 98, W - 28, 72, 2))];

// ================= 赤ちび（赤ん坊の赤鬼） =================
def('cradle', 234, 156, (p) => [ // ゆれる脚のついたゆりかご（ほろ付き）
  tube(p, 'M20 136 Q117 158 214 136', 7, woodD),
  p.f(wood, R(50, 110, 12, 30, 3), R(172, 110, 12, 30, 3)),
  p.f(white, R(108, 38, 52, 24, 10)),
  p.f(yellow, PA('M150 58 Q160 32 190 36 Q208 40 210 58Z')),
  p.f(woodL, PA('M22 62 H212 L200 118 Q198 126 190 126 H44 Q36 126 34 118Z')),
  p.t(0.6, LN(70, 74, 72, 116), LN(100, 74, 101, 116), LN(134, 74, 133, 116), LN(164, 74, 162, 116)),
  p.f(pink, PA('M18 58 V42 Q18 6 60 6 Q98 6 102 58Z')),
  p.t(0.7, PA('M44 10 Q36 30 38 56'), PA('M72 10 Q76 30 72 56')),
  p.f(wood, R(14, 54, 206, 14, 6)),
]);
def('toy_blocks', 156, 104, (p) => [ // 積み木（下に3つ、上に四角と三角）
  p.f(red, R(8, 57, 44, 44, 4)), p.f(blue, R(56, 57, 44, 44, 4)), p.f(yellow, R(104, 57, 44, 44, 4)),
  p.f(green, R(30, 13, 44, 44, 4)),
  p.f(orange, PG(82, 57, 104, 14, 126, 57)),
  p.n(cream, C(30, 79, 9), star(78, 79, 11), R(118, 71, 16, 16, 2), PG(52, 24, 63, 45, 41, 45)),
]);
def('rattle_stand', 78, 130, (p) => { // 台に立てたがらがら
  const ball = C(39, 37, 32);
  return [
    p.f(woodL, R(14, 114, 50, 13, 5)),
    p.f(pink, R(33, 62, 12, 54, 5)),
    p.f(yellow, ball),
    clipIn(ball, p.n(red, R(0, 29, 78, 16))),
    p.l(ball, LN(8, 29, 70, 29), LN(8, 45, 70, 45)),
    p.n(cream, C(24, 19, 4), C(39, 15, 4), C(54, 19, 4), C(24, 56, 4), C(39, 60, 4), C(54, 56, 4)),
    p.f(blue, R(27, 68, 24, 12, 6)),
  ];
});
def('tiger_pants_rack', 156, 130, (p) => { // さおに掛けた虎柄のパンツ（壁）
  const pants = PA('M26 30 H130 Q136 30 136 38 L142 114 Q142 125 132 125 H98 Q90 125 88 115 L78 84 L68 115 Q66 125 58 125 H24 Q14 125 14 114 L20 38 Q20 30 26 30Z');
  return [
    p.f(woodD, R(4, 5, 148, 11, 5)),
    p.l(LN(46, 16, 46, 30), LN(110, 16, 110, 30)),
    p.f(yellow, pants),
    clipIn(pants, p.n(black, PG(10, 54, 46, 62, 10, 72), PG(146, 54, 110, 62, 146, 72), PG(10, 88, 42, 97, 10, 106), PG(146, 88, 114, 97, 146, 106), PG(66, 44, 78, 70, 90, 44), PG(40, 125, 48, 100, 56, 125), PG(100, 125, 108, 100, 116, 125))),
    p.l(pants, LN(21, 44, 135, 44)),
    p.f(woodL, R(40, 22, 12, 14, 3), R(104, 22, 12, 14, 3)),
  ];
});
def('bottle_shelf', 156, 182, (p) => {
  const bottle = (x, y, c) => [
    p.f('#e8c9a0', PA(`M${x + 7} ${y - 52} Q${x + 7} ${y - 66} ${x + 13} ${y - 66} Q${x + 19} ${y - 66} ${x + 19} ${y - 52}Z`)),
    p.f('#e4eeee', R(x, y - 44, 26, 44, 7)),
    p.n(cream, R(x + 2.5, y - 26, 21, 23.5, 5)),
    p.l(R(x, y - 44, 26, 44, 7)),
    p.t(0.6, LN(x + 15, y - 32, x + 22, y - 32), LN(x + 15, y - 22, x + 22, y - 22), LN(x + 15, y - 12, x + 22, y - 12)),
    p.f(c, R(x - 1, y - 53, 28, 11, 3)),
  ];
  return [
    shelf2(p, 156),
    bottle(22, 86, pink), bottle(65, 86, blue), bottle(108, 86, yellow),
    bottle(22, 170, green), bottle(60, 170, red),
    p.f(sky, R(96, 126, 40, 44, 4)), p.f(white, R(94, 118, 44, 12, 4)), p.n(cream, C(116, 150, 10)),
  ];
});

// ================= スカイフィッシュ =================
def('windsock', 130, 182, (p) => { // 風になびく吹き流し（壁）
  const sock = PG(22, 14, 122, 96, 102, 130, 22, 76);
  return [
    p.f(gray, R(12, 8, 9, 170, 4)),
    p.f(white, sock),
    clipIn(sock, rot(p.n(red, R(22, -30, 26, 160), R(72, -30, 24, 160)), 40, 22, 44)),
    p.l(sock),
    p.t(0.7, PA('M62 152 Q84 142 108 152'), PA('M50 170 Q68 162 88 170')),
    p.f(yellow, C(16.5, 9, 6.5)),
  ];
});
def('perch_pole', 104, 234, (p) => [ // 止まり木（くぐる輪つき）
  p.f(woodD, R(14, 216, 76, 15, 6)),
  p.f(wood, R(46, 30, 12, 190, 4)),
  p.l(LN(84, 43, 84, 56)),
  p.f(yellow, ring(84, 72, 16, 16, 9, 9)),
  p.l(LN(28, 120, 28, 130)),
  p.f(yellow, C(28, 136, 7)),
  p.f(woodL, R(18, 110, 68, 11, 5)),
  p.f(woodL, R(4, 30, 96, 13, 6)),
  p.f(woodL, C(52, 20, 10)),
]);
def('speed_meter', 120, 120, (p) => { // 針がふり切れた速度計（壁）
  const ticks = [];
  for (let a = 150; a <= 390; a += 30) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); ticks.push(LN(60 + c * 31, 60 + s * 31, 60 + c * 39, 60 + s * 39)); }
  return [
    p.f(metal, C(60, 60, 56)),
    p.f(cream, C(60, 60, 45)),
    p.lc(red, 1.8, PA('M90.3 42.5 A35 35 0 0 1 90.3 77.5')),
    p.t(0.6, ticks),
    p.f(dark, R(42, 82, 36, 14, 3)),
    p.n(glow, R(47, 86, 6, 6, 1), R(57, 86, 6, 6, 1), R(67, 86, 6, 6, 1)),
    p.l(LN(60, 60, 88, 72)),
    p.f(red, C(60, 60, 7)),
  ];
});
def('cloud_cushion', 208, 94, (p) => [
  p.u(white, C(40, 60, 29), C(84, 40, 34), C(128, 42, 32), C(168, 60, 29), R(40, 50, 128, 39, 19)),
  p.lc(sky, 1, PA('M62 74 Q104 84 146 74')),
  p.t(0.7, PA('M70 44 Q80 36 92 42'), PA('M118 46 Q128 38 140 46')),
]);
def('blurry_photo', 130, 104, (p) => { // 速すぎて、ぶれて写った写真（壁）
  const pic = R(14, 14, 102, 76, 2);
  return [
    p.f(woodL, R(3, 3, 124, 98, 5)),
    p.f(sky, pic),
    clipIn(pic, [
      p.n(green, R(14, 76, 102, 14)),
      p.n('#dcebf0', E(62, 50, 52, 13, -12)),
      p.n(white, E(70, 48, 40, 7, -12)),
      p.lc(white, 0.7, LN(18, 34, 46, 28), LN(22, 72, 54, 65), LN(82, 30, 112, 24), LN(84, 70, 112, 64)),
    ]),
    p.l(pic),
  ];
});

// ================= ヨーカイズ（目が1・2・3・4つの4人組） =================
def('quad_bunk', 286, 312, (p) => { // 四段ベッド。ふとんに目のしるしが1〜4つ
  const bunk = (y, c, eyes) => {
    const out = [
      p.f(cream, R(26, y - 22, 234, 26, 9)),
      p.f(white, R(32, y - 36, 50, 20, 9)),
      p.f(c, PA(`M106 ${y - 29} H250 Q258 ${y - 29} 258 ${y - 21} V${y + 3} H98 V${y - 21} Q98 ${y - 29} 106 ${y - 29}Z`)),
      p.f(wood, R(20, y, 246, 16, 4)),
    ];
    for (let k = 0; k < eyes; k++) { const x = 150 + (k - (eyes - 1) / 2) * 19; out.push(p.n(cream, C(x, y - 13, 6.5)), p.n(INK, C(x, y - 13, 2.8))); }
    return out;
  };
  return [
    bunk(72, red, 1), bunk(144, yellow, 2), bunk(216, green, 3), bunk(288, blue, 4),
    p.f(woodL, R(206, 76, 8, 214, 3), R(240, 76, 8, 214, 3)),
    p.f(woodL, R(206, 104, 42, 7, 3), R(206, 176, 42, 7, 3), R(206, 248, 42, 7, 3)),
    p.f(woodD, R(5, 18, 18, 291, 6), R(263, 18, 18, 291, 6)),
    p.f(woodD, R(5, 30, 276, 9, 4)),
    p.f(woodL, C(14, 13, 10), C(272, 13, 10)),
  ];
});
def('four_chairs', 286, 130, (p) => { // 小さい順に並んだ4つの椅子。背に目のしるしが1〜4つ
  const out = [];
  let x = 10;
  [[0.6, red], [0.75, yellow], [0.88, green], [1, blue]].forEach(([s, c], i) => {
    const x0 = x + 3 * s, W = 56 * s, H = 122 * s, top = 127 - H, seat = 127 - 54 * s;
    out.push(p.f(woodD, R(x0 + 6 * s, 127 - 26 * s, W - 12 * s, 6 * s, 2)));
    out.push(p.f(wood, R(x0, top, 9 * s, H, 3), R(x0 + W - 9 * s, top, 9 * s, H, 3)));
    out.push(p.f(woodL, R(x0 + 3 * s, top + 8 * s, W - 6 * s, 32 * s, 6 * s)));
    for (let k = 0; k <= i; k++) out.push(p.n(INK, C(x0 + W / 2 + (k - i / 2) * 10 * s, top + 24 * s, 3.2 * s)));
    out.push(p.f(c, R(x0 - 3 * s, seat, W + 6 * s, 14 * s, 5 * s)));
    x += 62 * s + 22;
  });
  return out;
});
def('sunglasses_rack', 156, 78, (p) => { // レンズが1・2・3・4枚のサングラスを2本のさおに掛ける（壁）
  const out = [p.f(woodL, R(3, 3, 150, 8, 4), R(3, 40, 150, 8, 4))];
  const glasses = (x, y, n, c) => {
    const w = n * 20 + (n - 1) * 4;
    out.push(p.t(0.6, LN(x + w / 2, y - 6, x + w / 2, y + 4)));
    out.push(p.t(0.8, LN(x + 6, y + 6, x + w - 6, y + 6)));
    for (let k = 0; k < n; k++) out.push(p.fw(0.7, c, R(x + k * 24, y, 20, 17, 7)), p.lc(white, 0.5, LN(x + k * 24 + 5, y + 9, x + k * 24 + 10, y + 5)));
  };
  glasses(18, 16, 1, dark); glasses(68, 16, 3, black);
  glasses(7, 54, 2, black); glasses(58, 54, 4, dark);
  return out;
});
def('height_pillar', 62, 286, (p) => { // 背くらべの柱（4人ぶんのしるし。壁）
  const ticks = [];
  for (let y = 40; y < 270; y += 22) ticks.push(LN(12, y, 20, y));
  const mark = (y, c) => [p.l(LN(12, y, 36, y)), p.fw(0.7, c, R(34, y - 8, 24, 16, 4))];
  return G([
    p.f(wood, R(12, 3, 30, 280, 4)),
    p.lc(woodD, 0.7, LN(30, 14, 30, 60), LN(24, 232, 24, 272)),
    p.t(0.5, ticks),
    mark(206, red), mark(162, yellow), mark(118, green), mark(74, blue),
  ], 'transform="translate(-3 0)"');
});
def('toy_chest', 182, 130, (p) => [ // ふたの開いたおもちゃ箱
  p.f(redD, R(12, 5, 158, 60, 8)),
  p.l(LN(144, 62, 150, 26)),
  p.f(yellow, star(150, 24, 13)),
  p.f(blue, R(92, 32, 32, 32, 4)),
  p.n(cream, C(108, 48, 7)),
  p.f(green, C(54, 46, 20)),
  p.t(0.7, PA('M36 40 Q54 52 72 40')),
  p.f(red, R(5, 58, 172, 69, 8)),
  p.f(yellow, R(5, 58, 172, 13, 4)),
  p.f(yellow, R(80, 64, 22, 22, 4)),
  p.n(INK, C(91, 75, 3.5)),
  p.n(cream, star(40, 100, 12), star(142, 100, 12)),
]);

// ================= 雪女 =================
def('ice_dresser', 182, 260, (p) => [ // 氷の鏡台（丸い鏡と引き出し、つらら付き）
  p.f(blue, R(18, 240, 16, 17, 3), R(148, 240, 16, 17, 3)),
  p.f(sky, PA('M40 152 V62 A51 51 0 0 1 142 62 V152Z')),
  p.f('#e4f2f6', PA('M54 152 V64 A37 37 0 0 1 128 64 V152Z')),
  p.lc(white, 1.2, LN(66, 100, 94, 58), LN(70, 130, 114, 72)),
  p.f(pink, R(152, 122, 14, 22, 4)), p.f(white, R(154, 114, 10, 10, 3)),
  p.f(sky, R(8, 150, 166, 96, 6)),
  p.f(ice, R(20, 164, 66, 32, 3), R(96, 164, 66, 32, 3), R(20, 204, 142, 32, 3)),
  p.f(white, C(53, 180, 5), C(129, 180, 5), C(91, 220, 5)),
  p.fw(0.7, white, PG(10, 154, 24, 154, 17, 178), PG(26, 154, 36, 154, 31, 168), PG(158, 154, 172, 154, 165, 178), PG(146, 154, 156, 154, 151, 168)),
  p.f(ice, R(3, 142, 176, 14, 5)),
]);
def('snow_lantern', 120, 156, (p) => [ // 雪で作った灯ろう。中にろうそく
  p.f(white, R(26, 62, 68, 76, 10)),
  p.f(glow, PA('M42 126 V98 A18 18 0 0 1 78 98 V126Z')),
  p.fw(0.7, cream, R(55, 108, 10, 18, 2)),
  p.fw(0.7, orange, PA('M60 90 Q68 101 60 107 Q52 101 60 90Z')),
  p.f(white, R(10, 132, 100, 21, 8)),
  p.f(white, PA('M6 64 Q10 30 60 24 Q110 30 114 64 Q114 72 106 72 H14 Q6 72 6 64Z')),
  p.f(white, C(60, 16, 12)),
  p.lc(sky, 1, PA('M22 56 Q30 44 44 40'), PA('M24 144 H50')),
]);
def('white_kimono_rack', 234, 234, (p) => { // さおに広げて掛けた白い着物（壁）
  const body = PA('M14 22 H220 V114 H162 V228 H72 V114 H14Z');
  return [
    p.f(woodD, R(3, 26, 228, 11, 5)),
    p.f(white, body),
    clipIn(body, [p.n('#dce8ee', R(60, 200, 120, 40)), p.n('#dce8ee', R(0, 96, 76, 24), R(158, 96, 80, 24))]),
    p.lc(sky, 0.8, flake(94, 176, 10), flake(140, 150, 8), flake(40, 70, 9), flake(194, 64, 9), flake(132, 196, 6)),
    p.l(body),
    p.t(0.7, LN(72, 40, 72, 114), LN(162, 40, 162, 114)),
    p.f(sky, PG(96, 22, 110, 22, 126, 100, 126, 228, 112, 228, 112, 104)),
    p.f(sky, PG(124, 22, 138, 22, 121, 72, 116, 50)),
  ];
});
def('icicle_chime', 78, 146, (p) => [ // つららの下がった風鈴（壁）
  p.l(LN(39, 3, 39, 20), LN(39, 60, 39, 98)),
  p.fw(0.7, '#e4f2f6', PG(13, 60, 27, 60, 20, 88), PG(51, 60, 65, 60, 58, 88), PG(27, 60, 37, 60, 32, 76), PG(41, 60, 51, 60, 46, 76)),
  p.f(sky, PA('M10 62 Q10 18 39 18 Q68 18 68 62Z')),
  p.lc(white, 1, PA('M21 46 Q23 32 34 27')),
  p.f(white, R(28, 98, 22, 45, 2)),
  p.lc(blue, 0.6, flake(39, 120, 7)),
]);

// ================= 手 =================
def('mitten_rack', 234, 182, (p) => { // 特大のミトンを2つ掛けた板（壁）
  const body = PA('M36 62 V134 Q36 177 70 177 Q104 177 104 134 V62Z');
  const mitten = (c) => [
    p.l(LN(70, 14, 70, 42)),
    p.f(c, PA('M40 90 Q6 80 9 110 Q12 134 40 128Z')),
    p.f(c, body),
    clipIn(body, p.n(cream, R(30, 92, 80, 9), R(30, 106, 80, 4))),
    p.n(cream, star(70, 142, 13)),
    p.l(body),
    p.f(cream, R(31, 40, 78, 26, 8)),
    p.t(0.6, LN(48, 46, 48, 60), LN(62, 46, 62, 60), LN(78, 46, 78, 60), LN(92, 46, 92, 60)),
  ];
  return [
    p.f(woodL, R(4, 5, 226, 16, 7)),
    mitten(red), mirror(234, mitten(red)),
    p.f(woodD, C(70, 13, 6), C(164, 13, 6)),
  ];
});
def('hand_cream_shelf', 156, 182, (p) => {
  const tb = (x, y, c) => [
    p.f(white, R(x + 6, y - 12, 14, 12, 2)),
    p.f(c, PG(x + 3, y - 12, x + 23, y - 12, x + 27, y - 56, x - 1, y - 56)),
    p.f(c, R(x - 2, y - 64, 30, 9, 2)),
    p.n(cream, C(x + 13, y - 34, 7)),
  ];
  const jar = (x, y, c) => [p.f(white, R(x, y - 30, 42, 30, 6)), p.f(c, R(x - 2, y - 41, 46, 14, 4)), p.n(c, C(x + 21, y - 14, 6))];
  return [
    shelf2(p, 156),
    tb(22, 86, pink), tb(58, 86, green), jar(94, 86, blue),
    jar(20, 170, yellow), tb(74, 170, orange), tb(110, 170, purple),
  ];
});
def('handprint_frame', 146, 146, (p) => [ // 赤い手形の額（壁）
  p.f(woodL, R(3, 3, 140, 140, 6)),
  p.f(cream, R(16, 16, 114, 114, 2)),
  p.n(red, C(74, 90, 23)),
  p.lc(red, 2.3, LN(56, 72, 49, 48), LN(68, 66, 66, 36), LN(81, 66, 84, 37), LN(93, 72, 101, 49), LN(54, 96, 36, 82)),
  p.n(cream, C(74, 92, 6)),
  p.t(0.5, LN(96, 120, 120, 120)),
]);
def('small_piano', 260, 182, (p) => { // 小さなたて型ピアノ
  const seps = [], blacks = [];
  for (let i = 1; i < 14; i++) seps.push(LN(14 + i * 16.57, 100, 14 + i * 16.57, 124));
  [1, 2, 4, 5, 6, 8, 9, 11, 12, 13].forEach((i) => blacks.push(R(14 + i * 16.57 - 5, 98, 10, 16, 1)));
  return [
    p.f(dark, R(8, 8, 244, 171, 8)),
    p.f('#6b6b80', R(22, 28, 216, 56, 4)),
    p.f(cream, R(98, 36, 64, 40, 3)),
    p.t(0.6, LN(108, 48, 152, 48), LN(108, 57, 152, 57), LN(108, 66, 152, 66)),
    p.n(INK, C(120, 57, 4), C(138, 48, 4)),
    p.f('#6b6b80', R(22, 140, 216, 20, 3)),
    p.f(yellow, R(108, 164, 16, 13, 4), R(136, 164, 16, 13, 4)),
    p.f(black, R(3, 3, 254, 16, 6)),
    p.f(black, R(3, 92, 254, 40, 5)),
    p.f(white, R(14, 98, 232, 26, 2)),
    p.t(0.5, seps),
    p.n(INK, blacks),
  ];
});
def('glove_box', 130, 78, (p) => [ // 手袋が顔を出している箱
  tube(p, 'M24 40 V22', 9, white), tube(p, 'M37 40 V13', 9, white), tube(p, 'M50 40 V11', 9, white), tube(p, 'M63 40 V17', 9, white),
  tube(p, 'M76 40 V19', 9, yellow), tube(p, 'M89 40 V12', 9, yellow), tube(p, 'M102 40 V14', 9, yellow), tube(p, 'M113 40 V24', 8, yellow),
  p.f(pink, R(5, 36, 120, 39, 6)),
  p.f(cream, R(48, 46, 34, 20, 4)),
  p.n(pink, C(65, 58, 5)),
  p.lc(pink, 0.6, LN(60, 56, 59, 50), LN(64, 54, 64, 49), LN(68, 55, 69, 50)),
]);

// ================= 人形（黄色いマネキン） =================
def('full_mirror', 130, 286, (p) => [ // 脚のついた姿見
  tube(p, 'M32 246 L16 280', 7, wood), tube(p, 'M98 246 L114 280', 7, wood),
  p.f(woodL, R(14, 4, 102, 254, 42)),
  p.f(sky, R(27, 17, 76, 228, 32)),
  p.lc(white, 1.2, LN(44, 96, 78, 46), LN(44, 136, 88, 70), LN(60, 222, 88, 180)),
  p.f(yellow, C(65, 10, 6)),
]);
def('costume_rack', 260, 260, (p) => { // 車輪つきの衣装ラック
  const hook = (cx) => p.l(PA(`M${cx} 30 V20`));
  const g = (cx, len, sh = 14) => PA(`M${cx - 10} 30 H${cx + 10} L${cx + 26} ${30 + sh} V${len} H${cx - 26} V${30 + sh}Z`);
  return [
    p.f(gray, R(14, 14, 9, 226, 4), R(237, 14, 9, 226, 4)),
    p.f(gray, R(8, 234, 244, 9, 4)),
    p.f(dark, C(24, 250, 7), C(236, 250, 7)),
    hook(54), hook(105), hook(156), hook(206),
    p.f(purple, PA('M44 30 H64 L84 196 Q54 206 24 196Z')),
    p.n(yellow, star(54, 150, 10), star(44, 110, 6), star(66, 176, 6)),
    p.f(red, g(105, 178)),
    p.l(LN(105, 30, 105, 178)),
    p.n(yellow, C(97, 70, 4), C(97, 100, 4), C(97, 130, 4)),
    p.f(yellow, g(156, 124)),
    p.t(0.7, PL(146, 30, 156, 44, 166, 30)),
    p.n(orange, R(133, 76, 46, 10), R(133, 98, 46, 10)),
    p.l(g(156, 124)),
    p.f(navy, PA('M196 30 H216 L234 160 H178Z')),
    p.n(cream, C(196, 80, 4), C(214, 110, 4), C(198, 136, 4), C(212, 60, 3)),
    p.f(gray, R(8, 10, 244, 10, 5)),
  ];
});
def('display_stand', 156, 62, (p) => [ // 飾り窓でポーズをとるための低い台座
  p.f(woodL, R(18, 14, 120, 36, 4)),
  p.n(yellow, star(78, 32, 9), C(44, 32, 3.5), C(112, 32, 3.5)),
  p.f(wood, R(3, 46, 150, 13, 5)),
  p.f(red, R(8, 4, 140, 14, 5)),
]);
def('toy_gun_shelf', 208, 130, (p) => { // 丸っこいおもちゃの銃（水でっぽう）を並べた飾り棚（壁）
  const gun = (x, y, c, c2, flip) => {
    const a = [
      rot(p.fw(0.8, c2, R(x + 6, y - 24, 15, 22, 6)), 12, x + 13, y - 22),
      p.t(0.7, PA(`M${x + 22} ${y - 20} Q${x + 24} ${y - 9} ${x + 34} ${y - 20}`)),
      p.fw(0.8, orange, R(x + 56, y - 35, 10, 11, 4)),
      p.fw(0.8, c, PA(`M${x + 8} ${y - 38} H${x + 52} Q${x + 60} ${y - 38} ${x + 60} ${y - 30} Q${x + 60} ${y - 21} ${x + 52} ${y - 21} H${x + 8} Q${x} ${y - 21} ${x} ${y - 30} Q${x} ${y - 38} ${x + 8} ${y - 38}Z`)),
      p.n(cream, star(x + 40, y - 29.5, 5.5)),
      p.n(c2, C(x + 14, y - 29.5, 4), C(x + 26, y - 29.5, 4)),
    ];
    return flip ? G(a, `transform="translate(${2 * x + 66} 0) scale(-1 1)"`) : a;
  };
  return [
    p.f(wood, R(3, 3, 202, 124, 6)),
    p.f(woodD, R(14, 14, 180, 46, 2), R(14, 70, 180, 46, 2)),
    gun(24, 60, yellow, red, false), gun(116, 60, green, yellow, true),
    gun(24, 116, pink, white, false), gun(116, 116, sky, pink, true),
  ];
});
def('wax_shelf', 146, 182, (p) => { // つやを出すワックスの缶と布の棚
  const tin = (x, y, w, c) => [p.f(c, R(x, y - 24, w, 24, 5)), p.f(metal, R(x - 2, y - 32, w + 4, 12, 4)), p.n(cream, E(x + w / 2, y - 10, w / 4, 5))];
  return [
    shelf2(p, 146, yellow),
    tin(20, 86, 50, red), tin(24, 55, 42, orange),
    p.f(blue, R(86, 40, 32, 46, 6)), p.f(white, R(94, 26, 16, 16, 3)), p.n(cream, R(92, 54, 20, 18, 2)),
    p.f(white, R(20, 150, 50, 20, 6)), p.t(0.6, LN(26, 160, 64, 160)),
    tin(78, 170, 48, greenD),
    p.n(white, star(104, 122, 10, -90, 0.3), star(54, 132, 7, -90, 0.3)),
  ];
});

// ================= イエティ =================
def('ice_bed', 364, 94, (p) => [ // 氷の板に雪のまくらと毛皮
  p.f(sky, PG(10, 91, 4, 52, 20, 40, 344, 40, 360, 52, 354, 91)),
  p.f(ice, PG(4, 52, 20, 40, 344, 40, 360, 52)),
  p.lc(white, 1.2, LN(40, 64, 56, 82), LN(58, 62, 68, 74), LN(292, 64, 308, 82)),
  p.f(white, R(26, 12, 84, 34, 15)),
  p.f(cream, PA('M140 46 Q134 22 160 22 Q178 8 200 20 Q222 8 244 20 Q266 8 288 20 Q318 14 330 46Z')),
  p.t(0.7, PA('M166 34 Q172 40 180 34'), PA('M214 32 Q220 38 228 32'), PA('M262 34 Q268 40 276 34')),
]);
def('snowman', 130, 182, (p) => [
  tube(p, 'M22 114 L9 90', 4, woodD), tube(p, 'M108 114 L121 90', 4, woodD),
  p.f(white, C(65, 129, 50)),
  p.f(white, C(65, 58, 34)),
  p.f(red, R(84, 84, 15, 38, 5)),
  p.f(red, R(34, 80, 62, 15, 7)),
  p.f(blue, PG(44, 8, 86, 8, 92, 32, 38, 32)),
  p.n(INK, C(54, 52, 4.5), C(76, 52, 4.5), C(65, 120, 4), C(65, 140, 4), C(65, 160, 4)),
  p.t(0.7, PA('M53 68 Q65 77 77 68')),
  p.fw(0.7, orange, PG(64, 56, 64, 66, 86, 63)),
]);
def('dried_fish_pole', 234, 130, (p) => { // さおにつるした干し魚（壁）
  const fish = (cx, c) => [
    p.l(LN(cx, 20, cx, 32)),
    p.f(c, PG(cx - 13, 30, cx + 13, 30, cx, 52)),
    p.f(c, E(cx, 84, 15, 38)),
    p.t(0.6, PA(`M${cx - 11} 100 Q${cx} 92 ${cx + 11} 100`), LN(cx, 58, cx, 84)),
    p.n(INK, C(cx - 5, 109, 2.8)),
  ];
  return [
    p.f(woodD, R(4, 9, 226, 11, 5)),
    fish(40, '#c9b48a'), fish(92, '#9fb0b6'), fish(144, '#c9b48a'), fish(196, '#d6a078'),
  ];
});
def('snow_rug', 286, 42, (p) => [ // 雪の結晶もようの敷物
  p.f(blue, R(4, 7, 278, 32, 12)),
  p.lc(white, 0.7, flake(60, 23, 10), flake(143, 23, 10), flake(226, 23, 10)),
  p.n(white, C(102, 23, 3.5), C(184, 23, 3.5), C(24, 23, 3.5), C(262, 23, 3.5)),
]);
def('ice_block', 146, 130, (p) => [ // 魚が凍っている氷のかたまり
  p.f(sky, PG(10, 127, 5, 52, 36, 14, 114, 9, 141, 46, 136, 127)),
  p.f(ice, PG(5, 52, 36, 14, 114, 9, 141, 46, 98, 58, 42, 60)),
  p.t(0.7, LN(42, 60, 38, 127), LN(98, 58, 102, 127)),
  p.n('#7fa9bb', E(68, 96, 16, 8), PG(82, 96, 94, 88, 94, 104)),
  p.n(INK, C(60, 94, 2)),
  p.lc(white, 1.2, LN(18, 72, 28, 96), LN(112, 72, 122, 92)),
]);

// ================= 天狗 =================
def('geta_shelf', 182, 208, (p) => { // 一本歯の高下駄をしまう棚
  const geta = (x, y, c) => [
    p.f(woodL, R(x + 24, y - 46, 14, 46, 2)),
    tube(p, `M${x + 8} ${y - 56} L${x + 42} ${y - 70} L${x + 52} ${y - 56}`, 3.5, c),
    p.f(woodL, R(x, y - 58, 62, 13, 4)),
    p.t(0.5, LN(x + 24, y - 14, x + 38, y - 14)),
  ];
  return [
    p.f(wood, R(3, 3, 176, 202, 6)),
    p.f(woodD, R(16, 16, 150, 84, 2), R(16, 110, 150, 84, 2)),
    geta(22, 100, red), geta(96, 100, red),
    geta(22, 194, navy), geta(96, 194, navy),
  ];
});
def('fan_stand', 120, 156, (p) => { // 台に立てた羽うちわ
  const fe = [], ribs = [];
  for (const a of [-60, 60, -40, 40, -20, 20, 0]) {
    const t = a * Math.PI / 180, reach = 50 + 30 * Math.cos(t), s = Math.sin(t), c = Math.cos(t);
    fe.push(p.f(a % 40 === 0 ? green : '#7fae6e', E(60 + s * reach / 2, 92 - c * reach / 2, 10, reach / 2, a)));
    ribs.push(LN(60 + s * 14, 92 - c * 14, 60 + s * (reach - 12), 92 - c * (reach - 12)));
  }
  return [
    p.f(woodL, R(55, 92, 10, 36, 3)),
    fe, p.t(0.5, ribs),
    p.f(red, C(60, 94, 9)),
    p.f(wood, R(48, 122, 24, 22, 3)),
    p.f(woodD, R(22, 140, 76, 13, 5)),
  ];
});
def('training_scroll', 104, 260, (p) => [ // 「修行」と書いた掛け軸（字は筆の線で描く。壁）
  p.l(PL(30, 14, 52, 3, 74, 14)),
  p.f(greenD, R(12, 20, 80, 220, 2)),
  p.f(cream, R(22, 40, 60, 172, 1)),
  // 修
  p.t(0.9, LN(40, 52, 30, 70), LN(35, 64, 35, 114), LN(45, 62, 45, 108),
    LN(58, 50, 51, 66), LN(55, 58, 76, 58), LN(72, 58, 55, 82), LN(59, 66, 77, 84),
    LN(74, 90, 57, 98), LN(76, 100, 55, 110), LN(77, 110, 53, 122)),
  // 行
  p.t(0.9, LN(42, 136, 29, 150), LN(44, 150, 28, 168), LN(37, 162, 37, 202),
    LN(53, 144, 76, 144), LN(49, 160, 78, 160), PA('M66 160 V196 Q66 203 57 198')),
  p.f(woodD, R(4, 12, 96, 10, 5)),
  p.f(woodD, R(4, 236, 96, 12, 6)),
]);
def('pine_bonsai', 156, 156, (p) => [ // 曲がった幹の松の盆栽
  tube(p, 'M78 114 C68 92 106 88 94 62 C88 48 66 52 58 40', 9, woodD),
  tube(p, 'M96 76 Q106 72 112 66', 6, woodD),
  tube(p, 'M80 98 Q58 94 42 84', 6, woodD),
  p.u(greenD, C(32, 36, 16), C(54, 28, 18), C(76, 36, 15), R(32, 34, 44, 18, 6)),
  p.u(greenD, C(98, 66, 13), C(115, 60, 15), C(131, 68, 12), R(98, 64, 33, 15, 5)),
  p.u(greenD, C(24, 84, 11), C(40, 79, 13), R(24, 80, 20, 14, 5)),
  p.lc(green, 0.8, PA('M40 30 Q52 22 64 28'), PA('M104 60 Q114 54 124 60'), PA('M28 80 Q36 74 44 78')),
  p.f(navy, PG(34, 124, 122, 124, 112, 153, 44, 153)),
  p.f(navy, R(26, 112, 104, 14, 5)),
  p.lc(cream, 0.6, LN(48, 138, 108, 138)),
]);
def('tall_zabuton', 156, 130, (p) => { // 高く積んだ座布団（5枚）
  const out = [];
  [[14, 103, purple], [10, 79, red], [18, 55, navy], [12, 31, purple], [16, 7, yellow]].forEach(([x, y, c]) => {
    out.push(p.f(c, R(x, y, 128, 24, 11)));
    out.push(p.t(0.6, LN(x + 34, y + 12, x + 94, y + 12)));
    out.push(p.n(c === yellow ? red : yellow, C(x + 12, y + 12, 3.5), C(x + 116, y + 12, 3.5)));
  });
  return out;
});

// ================= モスマン =================
def('bulb_garland', 286, 94, (p) => { // ひもにつるした電球の飾り（壁）
  const out = [p.t(0.8, PA('M8 10 Q143 70 278 10'))];
  [0.1, 0.3, 0.5, 0.7, 0.9].forEach((t, i) => {
    const x = 8 + 270 * t, y = 10 + 120 * t * (1 - t);
    out.push(p.f([yellow, glow, orange, glow, yellow][i], C(x, y + 27, 17)));
    out.push(p.lc(white, 0.8, PA(`M${x - 9} ${y + 24} Q${x - 8} ${y + 17} ${x - 2} ${y + 15}`)));
    out.push(p.f(dark, R(x - 7, y - 1, 14, 13, 3)));
  });
  out.push(p.f(dark, C(8, 10, 5), C(278, 10, 5)));
  return out;
});
def('shade_lamp', 104, 234, (p) => { // 傘つきの電灯（ひもスイッチ付き）
  const shade = PG(30, 8, 74, 8, 98, 78, 6, 78);
  return [
    p.f(dark, R(22, 218, 60, 13, 6)),
    p.f(gray, R(48, 80, 8, 142, 3)),
    p.f(glow, PA('M38 78 Q38 98 52 98 Q66 98 66 78Z')),
    p.t(0.6, LN(78, 78, 78, 112)),
    p.fw(0.7, red, C(78, 116, 5)),
    p.f(yellow, shade),
    clipIn(shade, p.n('#c9a84a', R(0, 62, 104, 20))),
    p.l(shade),
  ];
});
def('cocoon_hammock', 286, 156, (p) => { // まゆの形のハンモック（壁）
  const body = E(143, 98, 116, 50);
  return [
    p.t(0.8, LN(10, 10, 34, 86), LN(276, 10, 252, 86)),
    p.f(dark, C(10, 10, 6), C(276, 10, 6)),
    p.f(cream, body),
    clipIn(body, p.lc('#cdbf9f', 0.8, PA('M20 92 Q143 136 266 92'), PA('M20 116 Q143 160 266 116'), PA('M60 40 Q110 110 80 160'), PA('M226 40 Q176 110 206 160'), PA('M143 80 V150'))),
    p.l(body),
    p.f('#8a7a66', E(143, 72, 62, 13)),
    p.f(white, R(100, 62, 44, 18, 9)),
    p.f(cream, C(33, 90, 9), C(253, 90, 9)),
  ];
});
def('red_glasses_stand', 94, 94, (p) => [ // 台に掛けた赤い丸眼鏡
  p.l(PA('M8 42 Q3 56 12 64'), PA('M86 42 Q91 56 82 64')),
  p.f(wood, PA('M36 82 L42 46 Q47 38 52 46 L58 82Z')),
  p.f(woodD, R(20, 78, 54, 13, 5)),
  tube(p, 'M40 34 Q47 27 54 34', 4, red),
  p.f(red, C(25, 36, 18), C(69, 36, 18)),
  p.fw(0.6, '#e59a8e', C(25, 36, 11), C(69, 36, 11)),
  p.lc(white, 0.7, LN(20, 37, 25, 30), LN(64, 37, 69, 30)),
]);
def('omen_calendar', 120, 146, (p) => { // 13日に赤いばつ印のついた不吉なカレンダー（壁）
  const page = R(6, 14, 108, 129, 4);
  const dots = [];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) dots.push(R(17 + i * 13, 116 + r * 11, 8, 6, 1));
  return [
    p.f(cream, page),
    clipIn(page, p.n(purple, R(0, 10, 120, 34))),
    p.l(page, LN(6, 44, 114, 44)),
    p.n(cream, C(40, 30, 4), C(60, 30, 4), C(80, 30, 4)),
    p.f(metal, R(28, 5, 9, 18, 3), R(83, 5, 9, 18, 3)),
    p.t(1.1, LN(42, 58, 42, 100), PA('M58 58 H78 L67 75 Q82 77 80 90 Q78 102 58 98')),
    p.n(gray, dots),
    p.lc(red, 0.9, LN(92, 112, 104, 126), LN(104, 112, 92, 126)),
  ];
});

// ================= メガ（重力ロボット） =================
def('charging_dock', 182, 234, (p) => [ // ロボットが乗って充電する台
  tube(p, 'M138 40 C176 44 172 180 158 208', 5, black),
  p.f(metal, R(18, 146, 26, 16, 4), R(138, 146, 26, 16, 4)),
  p.f(blue, R(40, 8, 102, 204, 10)),
  p.f(black, R(56, 24, 70, 44, 5)),
  p.lc(green, 0.7, R(68, 36, 40, 20, 3)),
  p.n(green, R(73, 41, 8, 10), R(84, 41, 8, 10), R(95, 41, 8, 10), R(110, 42, 4, 8)),
  p.f(yellow, PG(98, 84, 72, 126, 90, 126, 82, 162, 112, 114, 94, 114, 106, 84)),
  p.f(green, C(66, 186, 6)), p.f(red, C(86, 186, 6)), p.f(yellow, C(106, 186, 6)),
  p.f(dark, R(6, 206, 170, 25, 6)),
  p.f(metal, R(48, 200, 86, 11, 4)),
]);
def('tool_box', 156, 104, (p) => [
  tube(p, 'M52 30 V14 H104 V30', 6, dark),
  p.f(redD, R(8, 26, 140, 26, 6)),
  p.f(red, R(5, 46, 146, 55, 6)),
  p.f(metal, R(32, 38, 18, 20, 3), R(106, 38, 18, 20, 3)),
  p.f(cream, R(56, 64, 44, 22, 3)),
  p.t(0.7, LN(66, 75, 88, 75)),
  p.fw(0.7, metal, C(66, 75, 5), C(90, 75, 5)),
]);
def('weight_set', 208, 104, (p) => { // 大・中・小のおもり（分銅）
  const out = [];
  [[5, 1.4, dark], [95, 1.0, '#6b6b80'], [161, 0.7, gray]].forEach(([x, s, c], i) => {
    const y = 101;
    out.push(tube(p, `M${x + 20 * s} ${y - 50 * s} Q${x + 30 * s} ${y - 74 * s} ${x + 40 * s} ${y - 50 * s}`, 4, metal));
    out.push(p.f(c, PA(`M${x + 12 * s} ${y - 52 * s} H${x + 48 * s} Q${x + 54 * s} ${y - 52 * s} ${x + 55 * s} ${y - 44 * s} L${x + 60 * s} ${y} H${x} L${x + 5 * s} ${y - 44 * s} Q${x + 6 * s} ${y - 52 * s} ${x + 12 * s} ${y - 52 * s}Z`)));
    out.push(p.fw(0.7, cream, R(x + 16 * s, y - 36 * s, 28 * s, 16 * s, 3)));
    for (let k = 0; k < 3 - i; k++) out.push(p.n(INK, C(x + 30 * s + (k - (2 - i) / 2) * 8 * s, y - 28 * s, 2.6 * s)));
  });
  return out;
});
def('unit_chart', 146, 182, (p) => { // 長さ・重さ・時間・重力の単位の表（壁）
  const rows = [28, 64, 100, 136];
  const lines = rows.flatMap((y) => [LN(58, y + 9, 126, y + 9), LN(58, y + 20, 102, y + 20)]);
  const [a, b, c, d] = rows;
  return [
    p.f(cream, R(6, 8, 134, 166, 3)),
    p.t(0.6, lines),
    p.fw(0.6, yellow, R(14, a + 6, 34, 15, 2)),
    p.t(0.4, LN(21, a + 6, 21, a + 13), LN(28, a + 6, 28, a + 13), LN(35, a + 6, 35, a + 13), LN(42, a + 6, 42, a + 13)),
    p.fw(0.6, dark, PG(21, b + 4, 41, b + 4, 47, b + 26, 15, b + 26)),
    p.fw(0.6, white, C(31, c + 15, 13)),
    p.t(0.5, LN(31, c + 15, 31, c + 7), LN(31, c + 15, 37, c + 18)),
    p.lc(red, 1, LN(31, d + 2, 31, d + 24), PL(22, d + 15, 31, d + 25, 40, d + 15)),
    p.f(woodD, R(3, 3, 140, 10, 4), R(3, 169, 140, 10, 4)),
  ];
});
def('oil_shelf', 156, 182, (p) => {
  const can = (x, y, c) => [
    tube(p, `M${x + 18} ${y - 46} L${x + 38} ${y - 60}`, 3, metal),
    p.f(metal, PG(x + 4, y - 34, x + 32, y - 34, x + 23, y - 48, x + 13, y - 48)),
    p.f(c, R(x, y - 34, 36, 34, 5)),
    p.n(cream, drop(x + 18, y - 16)),
  ];
  const bottle = (x, y, c) => [p.f(dark, R(x + 7, y - 62, 10, 14, 2)), p.f(c, R(x, y - 50, 24, 50, 5)), p.n(cream, R(x + 4, y - 34, 16, 18, 2))];
  return [
    shelf2(p, 156),
    can(22, 86, red),
    p.f(blue, R(82, 38, 48, 48, 5)), p.t(0.6, LN(82, 52, 130, 52), LN(82, 72, 130, 72)), p.n(cream, drop(106, 63, 0.8)),
    bottle(22, 170, yellow), bottle(52, 170, green), can(90, 170, orange),
  ];
});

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
