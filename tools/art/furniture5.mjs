// 追加の家具（追加仕様07のIDK 5体ぶん・24個）の絵を作る: art_src/furniture/{id}.svg → assets/furniture/{id}.png
// 使い方: node tools/art/furniture5.mjs [id ...]   （id を省くと、このファイルにある24個ぜんぶ）
// 絵柄・大きさの決まりは tools/art/furniture.mjs と同じ（data/furniture.js の w:h の2.6倍、線の太さ5、左右中央・下端そろえ）。
// このファイルで定義した id しか書き出さないので、前からある家具の絵は変わらない（漆黒ライオンのつめとぎ柱 scratch_post は前からあるので、ここでは描かない）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FURNITURE } from '../../data/furniture.js';
import { pen, R, C, E, PG, PA, LN, G, tube, star, clipIn, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.FURN_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/art07/furn5';

// ---- 色（furniture.mjs と同じ、くすんだ色） ----
const wood = '#a87c55', woodD = '#7a5638', woodL = '#c9a070', cream = '#efe6d2', white = '#f2efe6';
const red = '#b8483e', redD = '#8f372f', blue = '#5f8fa6', sky = '#a9cddc', green = '#6f9a62', greenD = '#3f6650';
const yellow = '#e2c263', gray = '#9aa0a8', dark = '#55556a', purple = '#8672a0', pink = '#d99aa6', navy = '#3f4f80';
const straw = '#d6bf72', metal = '#b9c0c6', orange = '#d98a45', terra = '#b5694a';
const black = '#3d3a44', glow = '#f4e6a8', glass = '#e4eeee', stone = '#b4b8bc';
const purpleD = '#6a5884', shell = '#e8b8b0', shellD = '#c88f8c', jelly = '#bfe0b4';
const INK = '#1d1826';

const D = {}; // id → { w, h, sw, draw }
const def = (id, w, h, draw) => { D[id] = { w, h, sw: 5, draw }; };
const op = (inner, o) => G(inner, `opacity="${o}"`);
const rot = (inner, deg, x, y) => G(inner, `transform="rotate(${deg} ${x} ${y})"`);
const mirror = (W, inner) => G(inner, `transform="translate(${W} 0) scale(-1 1)"`);
// 細長い葉（x,y が付け根。l=長さ、w=幅の半分、a=向き）
const leaf = (x, y, l, w, a) => G(PA(`M${x} ${y} Q${x + l / 2} ${y - w} ${x + l} ${y} Q${x + l / 2} ${y + w} ${x} ${y}Z`), `transform="rotate(${a} ${x} ${y})"`);
// 当て布（ぬい目つき）
const patch = (p, x, y, w, h, c) => [p.fw(0.6, c, R(x, y, w, h, 2)), p.lc(cream, 0.4, LN(x + 4, y + 4, x + w - 4, y + 4), LN(x + 4, y + h - 4, x + w - 4, y + h - 4))];

// ================= バニーマン（うさぎの着ぐるみ。つぎはぎ） =================
def('sewing_box', 146, 130, (p) => [ // 裁縫箱（取っ手と、針山）
  tube(p, 'M22 44 Q50 6 78 44', 7, woodD),
  p.f(red, PA('M96 46 Q96 20 116 20 Q136 20 136 46Z')),
  p.t(0.5, LN(108, 26, 102, 10), LN(118, 24, 120, 8), LN(127, 28, 134, 14)),
  p.n(yellow, C(102, 9, 3.5)), p.n(white, C(120, 7, 3.5)), p.n(blue, C(134, 13, 3.5)),
  p.f(wood, R(8, 54, 130, 72, 6)),
  p.f(woodL, R(4, 42, 138, 16, 5)),
  p.f(woodL, R(18, 68, 110, 22, 3), R(18, 96, 110, 22, 3)),
  p.fw(0.7, yellow, C(73, 79, 4.5), C(73, 107, 4.5)),
]);
def('carrot_pillow', 234, 94, (p) => [ // にんじんの抱きまくら
  p.f(green, PA('M66 40 Q32 4 8 16 Q20 36 52 46Z'), PA('M66 54 Q32 90 8 78 Q20 58 52 48Z')),
  p.f(green, PA('M64 47 Q26 34 5 47 Q26 60 64 47Z')),
  p.f(orange, PA('M54 47 C54 4 130 14 226 42 Q231 47 226 52 C130 80 54 90 54 47Z')),
  p.lc('#b06a2e', 0.7, PA('M84 22 Q90 30 86 38'), PA('M112 56 Q118 64 114 72'), PA('M140 28 Q145 35 142 42'), PA('M168 50 Q172 56 170 62'), PA('M196 38 Q199 43 197 48')),
  op(p.n('#ffffff', R(74, 24, 40, 6, 3)), 0.35),
]);
def('patch_basket', 156, 130, (p) => [ // つぎはぎ布のかご
  p.f(red, PA('M24 58 Q28 22 62 26 L72 58Z')),
  p.f(blue, PA('M58 58 Q64 10 102 16 L106 58Z')),
  p.f(yellow, PA('M98 58 Q104 26 134 32 L136 58Z')),
  patch(p, 72, 28, 20, 18, pink),
  p.n(cream, C(40, 42, 3), C(52, 36, 3), C(48, 50, 3)),
  p.t(0.5, LN(112, 40, 124, 52), LN(124, 40, 112, 52)),
  p.f(straw, PA('M16 62 H140 L128 122 Q127 127 121 127 H35 Q29 127 28 122Z')),
  p.lc('#b09a54', 0.6, LN(22, 82, 134, 82), LN(25, 100, 131, 100), LN(48, 66, 52, 124), LN(78, 66, 78, 124), LN(108, 66, 104, 124)),
  patch(p, 86, 86, 30, 26, purple),
  p.f(woodL, R(8, 52, 140, 16, 7)),
]);
def('tunnel_photo', 156, 130, (p) => { // トンネルの写真（壁）
  const pic = R(16, 24, 124, 90, 2);
  return [
    p.f(woodD, R(4, 12, 148, 114, 5)),
    p.n(sky, pic),
    clipIn(pic, [
      p.n(greenD, PA('M10 120 V62 Q40 34 78 40 Q120 30 150 60 V120Z')),
      p.fw(0.7, stone, PA('M38 116 V78 A40 40 0 0 1 118 78 V116Z')),
      p.fw(0.7, black, PA('M52 116 V80 A26 26 0 0 1 104 80 V116Z')),
      p.n(glow, C(78, 96, 5)),
      p.n(gray, PG(66, 116, 90, 116, 81, 103, 75, 103)),
    ]),
    p.t(0.7, pic),
    p.f(metal, C(78, 9, 4)),
  ];
});
def('kigurumi_hanger', 156, 286, (p) => [ // 着ぐるみ掛け（うさぎの着ぐるみが、だらりと掛かっている）
  p.f(wood, R(36, 268, 84, 14, 6)),
  p.f(woodD, R(73, 12, 10, 258, 3)),
  p.f(woodD, C(78, 13, 8)),
  tube(p, 'M46 136 Q22 164 28 206', 18, white), tube(p, 'M110 136 Q134 164 128 206', 18, white),
  p.f(white, R(44, 208, 28, 48, 12), R(84, 208, 28, 48, 12)),
  p.f(white, PA('M44 126 Q78 112 112 126 L120 216 Q78 230 36 216Z')),
  p.t(0.5, LN(78, 124, 78, 222)),
  patch(p, 50, 150, 22, 22, blue), patch(p, 88, 180, 20, 18, yellow),
  p.f(white, R(46, 24, 22, 66, 11), R(88, 24, 22, 66, 11)),
  p.n(pink, R(53, 32, 8, 40, 4), R(95, 32, 8, 40, 4)),
  p.f(white, E(78, 94, 46, 34)),
  patch(p, 96, 68, 18, 16, pink),
  p.n(INK, E(62, 92, 6, 8), E(94, 92, 6, 8)),
  p.t(0.5, PA('M68 110 Q78 116 88 110'), LN(72, 108, 72, 114), LN(78, 110, 78, 116), LN(84, 108, 84, 114)),
]);

// ================= ポンダ（紫のパンダ。毒・笹・キノコ・昼寝） =================
def('sasa_pot', 130, 234, (p) => [ // 笹の鉢
  tube(p, 'M50 170 Q46 110 38 56', 6, green), tube(p, 'M80 170 Q86 120 94 68', 6, green), tube(p, 'M65 170 V34', 7, green),
  p.t(0.5, LN(60, 76, 70, 76), LN(60, 124, 70, 124), LN(43, 104, 51, 103), LN(83, 118, 91, 119)),
  p.fw(0.8, greenD, leaf(38, 56, 30, 7, -160), leaf(38, 56, 30, 7, 150), leaf(94, 68, 30, 7, -20), leaf(94, 68, 30, 7, 30), leaf(65, 100, 34, 7, -40), leaf(65, 100, 34, 7, -140)),
  p.fw(0.8, green, leaf(38, 56, 30, 7, -100), leaf(94, 68, 30, 7, -80), leaf(65, 34, 46, 8, -35), leaf(65, 34, 46, 8, -145), leaf(65, 34, 28, 7, -90)),
  p.f(terra, PA('M34 178 H96 L88 230 H42Z')),
  p.f(terra, R(28, 164, 74, 17, 5)),
]);
def('mushroom_chair', 146, 156, (p) => { // キノコの椅子（かさに座る。わきに小さなキノコ）
  const cap = PA('M8 78 Q8 10 73 10 Q138 10 138 78 Q138 90 124 90 H22 Q8 90 8 78Z');
  return [
    p.f(cream, R(114, 126, 12, 26, 4)),
    p.f(red, PA('M102 130 Q102 108 120 108 Q138 108 138 130Z')),
    p.f(cream, PA('M48 88 H98 L106 142 Q106 152 96 152 H50 Q40 152 40 142Z')),
    p.t(0.5, LN(60, 96, 58, 110), LN(73, 96, 73, 110), LN(86, 96, 88, 110)),
    p.n(purple, cap),
    clipIn(cap, [p.n(purpleD, R(0, 72, 146, 20)), p.n(cream, C(44, 44, 11), C(88, 34, 8), C(110, 60, 10), C(70, 64, 6), C(22, 70, 6))]),
    p.l(cap),
  ];
});
def('nap_hammock', 312, 156, (p) => { // 昼寝のハンモック（壁）
  const cloth = PA('M36 60 Q156 120 276 60 Q250 150 156 150 Q62 150 36 60Z');
  return [
    p.l(LN(14, 14, 36, 60), LN(298, 14, 276, 60)),
    p.t(0.6, LN(14, 14, 62, 84), LN(298, 14, 250, 84)),
    p.n(green, cloth),
    clipIn(cloth, p.n(purple, R(92, 40, 22, 120), R(145, 40, 22, 120), R(198, 40, 22, 120))),
    p.l(cloth),
    p.f(cream, E(84, 88, 28, 14, 22)),
    p.fw(0.6, cream, C(110, 34, 6), C(126, 22, 8), C(148, 12, 9)),
    p.f(metal, C(14, 14, 8), C(298, 14, 8)),
  ];
});
def('bubble_jar', 104, 156, (p) => { // あぶくの瓶（紫の毒が、ぶくぶく）
  const jar = R(12, 52, 80, 100, 18);
  return [
    p.fw(0.6, '#cdbfe0', C(52, 22, 10), C(30, 12, 7), C(78, 10, 6)),
    p.n(glass, jar),
    clipIn(jar, [p.n(purple, R(0, 84, 104, 80)), p.n(purpleD, R(74, 84, 30, 80)), p.n('#cdbfe0', C(30, 98, 6), C(48, 90, 4), C(70, 100, 5), C(26, 138, 4), C(78, 132, 4)), op(p.n('#ffffff', R(22, 62, 6, 20, 3)), 0.8)]),
    p.l(jar), p.t(0.6, LN(12, 84, 92, 84)),
    p.f(glass, R(26, 38, 52, 16, 6)),
    p.fw(0.7, cream, R(34, 102, 36, 30, 3)),
    p.n(purpleD, PA('M52 108 Q60 120 52 126 Q44 120 52 108Z')),
  ];
});
def('purple_zabuton', 156, 62, (p) => [ // 紫の座ぶとん
  p.fw(0.7, yellow, C(11, 52, 6), C(145, 52, 6), C(11, 20, 6), C(145, 20, 6)),
  p.f(purple, R(8, 12, 140, 46, 16)),
  p.lc(purpleD, 0.7, PA('M22 35 Q50 28 72 35'), PA('M84 35 Q106 28 134 35'), PA('M78 20 Q74 28 78 30'), PA('M78 40 Q82 48 78 52')),
  p.fw(0.7, yellow, C(78, 35, 6)),
]);

// ================= クリティカル人魚（海・どくろ・運だめし） =================
def('shell_bed', 364, 182, (p) => [ // 貝がらのベッド（上の貝がらが、頭の板）
  p.f(shell, PA('M182 136 L38 104 Q30 56 78 40 Q104 10 150 18 Q182 4 214 18 Q260 10 286 40 Q334 56 326 104Z')),
  p.lc(shellD, 0.7, LN(182, 136, 78, 40), LN(182, 136, 150, 18), LN(182, 136, 214, 18), LN(182, 136, 286, 40)),
  p.f(cream, R(50, 98, 264, 44, 18)),
  p.f(white, R(64, 82, 64, 28, 12)),
  p.f(greenD, R(134, 92, 180, 46, 16)),
  p.n(white, C(160, 110, 5), C(196, 104, 5), C(232, 110, 5), C(268, 104, 5)),
  p.f('#f2cfc6', PA('M10 134 Q182 120 354 134 Q348 176 182 178 Q16 176 10 134Z')),
  p.lc(shellD, 0.7, LN(182, 174, 62, 135), LN(182, 174, 122, 131), LN(182, 174, 182, 129), LN(182, 174, 242, 131), LN(182, 174, 302, 135)),
]);
def('skull_lamp', 104, 182, (p) => [ // どくろのランプ（目の奥が光る）
  p.f(metal, R(48, 60, 8, 40, 2)),
  p.f(greenD, PA('M20 64 L34 8 H70 L84 64Z')),
  p.n(glow, PA('M25.5 52 H78.5 L80.7 61.5 H23.3Z')),
  p.t(0.6, LN(23, 52, 81, 52)),
  p.f(white, PA('M18 130 Q18 96 52 96 Q86 96 86 130 Q86 148 74 152 V168 H30 V152 Q18 148 18 130Z')),
  p.n(INK, C(38, 128, 9), C(66, 128, 9), PG(52, 138, 47, 147, 57, 147)),
  p.n(glow, C(38, 128, 4), C(66, 128, 4)),
  p.t(0.5, LN(41, 154, 41, 168), LN(52, 154, 52, 168), LN(63, 154, 63, 168)),
  p.f(black, R(16, 166, 72, 13, 5)),
]);
def('dice_table', 208, 156, (p) => [ // サイコロの卓（サイコロ2つと、つぼ）
  p.f(woodD, R(22, 78, 14, 75, 3), R(172, 78, 14, 75, 3)),
  p.f(wood, R(14, 72, 180, 16, 4)),
  p.f(white, R(38, 24, 38, 38, 7)),
  p.n(INK, C(48, 34, 3.5), C(66, 34, 3.5), C(57, 43, 3.5), C(48, 52, 3.5), C(66, 52, 3.5)),
  rot([p.f(white, R(86, 30, 32, 32, 6)), p.n(red, C(102, 46, 6))], 12, 102, 62),
  p.f(terra, PA('M134 62 L140 16 H174 L180 62Z')),
  p.t(0.6, LN(138.5, 28, 175.5, 28), LN(135.5, 50, 178.5, 50)),
  p.f(woodL, R(4, 60, 200, 18, 8)),
  p.n(greenD, R(16, 64, 176, 6, 3)),
]);
def('pearl_mirror', 146, 182, (p) => { // 真珠の鏡（ふちに真珠。てっぺんに貝がら。壁）
  const pearls = [];
  for (let i = 0; i < 14; i++) { const a = (i + 0.5) * Math.PI * 2 / 14; pearls.push(C(73 + Math.sin(a) * 52, 104 - Math.cos(a) * 64, 6)); }
  const mir = E(73, 104, 42, 54);
  return [
    p.f(yellow, E(73, 104, 62, 74)),
    p.n(sky, mir),
    clipIn(mir, op(p.n('#ffffff', PG(40, 110, 76, 50, 90, 50, 54, 110), PG(66, 128, 98, 74, 104, 74, 72, 128)), 0.55)),
    p.t(0.7, mir),
    p.fw(0.6, white, pearls),
    p.f(shell, PA('M73 44 L46 28 Q46 8 73 6 Q100 8 100 28Z')),
    p.lc(shellD, 0.6, LN(73, 42, 58, 14), LN(73, 42, 73, 9), LN(73, 42, 88, 14)),
  ];
});
def('bone_spear_rack', 260, 130, (p) => { // 骨のやり掛け（骨のやりが2本。壁）
  const spear = (y) => [
    p.f(cream, R(20, y - 5, 186, 10, 4)),
    p.u(cream, C(16, y - 6, 7), C(16, y + 6, 7)),
    p.f(white, PG(196, y - 14, 252, y, 196, y + 14)),
    p.fw(0.7, red, R(186, y - 8, 12, 16, 3)),
  ];
  return [
    p.f(woodD, R(44, 6, 18, 118, 4), R(198, 6, 18, 118, 4)),
    spear(38), mirror(260, spear(88)),
    p.f(wood, R(38, 44, 30, 10, 4), R(192, 44, 30, 10, 4), R(38, 94, 30, 10, 4), R(192, 94, 30, 10, 4)),
  ];
});

// ================= 宇宙人（グレイ型・円盤・光線銃） =================
def('ufo_bed', 364, 156, (p) => { // 円盤の形のベッド（丸いふたの中に、ふとん）
  const dome = PA('M92 86 Q92 12 182 12 Q272 12 272 86Z');
  return [
    p.l(LN(92, 120, 66, 146), LN(272, 120, 298, 146)),
    p.f(dark, R(50, 142, 32, 10, 5), R(282, 142, 32, 10, 5)),
    p.f(dark, PA('M128 122 H236 L226 144 H138Z')),
    p.n(glow, R(150, 133, 64, 6, 3)),
    p.n(glass, dome),
    clipIn(dome, [
      p.f(white, R(112, 46, 54, 28, 11)),
      p.f(green, PA('M148 90 Q148 40 190 40 H232 Q258 40 258 90Z')),
      p.n(glow, star(204, 60, 9)),
      op(p.n('#ffffff', PA('M112 70 Q118 34 160 24 L166 30 Q128 42 122 72Z')), 0.7),
    ]),
    p.l(dome),
    p.f(metal, E(182, 104, 176, 26)),
    p.fw(0.6, yellow, C(46, 103, 7), C(100, 111, 7), C(154, 115, 7), C(210, 115, 7), C(264, 111, 7), C(318, 103, 7)),
  ];
});
def('telescope', 182, 234, (p) => [ // 望遠鏡（三脚つき）
  p.fw(0.6, yellow, star(34, 38, 14)), p.fw(0.5, yellow, star(70, 14, 7)),
  tube(p, 'M88 122 L32 226', 8, woodD), tube(p, 'M88 122 L150 226', 8, woodD), tube(p, 'M88 122 V226', 8, wood),
  rot([
    p.f(dark, R(10, 102, 24, 20, 4)),
    p.f(navy, R(28, 94, 130, 36, 6)),
    p.f(yellow, R(148, 88, 22, 48, 5), R(58, 94, 12, 36)),
  ], -35, 88, 112),
  p.f(metal, C(88, 118, 11)),
]);
def('star_map', 234, 156, (p) => { // 星図（星座と、輪のある星。壁）
  const pts = [[36, 104], [62, 70], [96, 84], [124, 50], [150, 96]];
  return [
    p.f(navy, R(10, 14, 214, 128, 3)),
    p.lc('#5a6a9a', 0.4, E(117, 78, 86, 46), LN(117, 20, 117, 136), LN(16, 78, 218, 78)),
    p.lc(cream, 0.5, `<polyline points="${pts.flat().join(' ')}"/>`),
    p.n(glow, pts.map(([x, y]) => C(x, y, 4.5))),
    p.n(glow, star(60, 36, 8), star(200, 116, 7), C(90, 122, 2.5), C(160, 34, 2.5), C(30, 52, 2.5), C(140, 124, 2.5), C(206, 30, 2.5)),
    p.fw(0.6, orange, C(184, 66, 13)),
    p.lc(cream, 0.6, PA('M172 60 Q160 70 166 76 Q176 82 198 70 Q208 62 204 56 Q200 52 194 54')),
    p.f(woodD, R(3, 6, 228, 12, 6), R(3, 138, 228, 12, 6)),
  ];
});
def('specimen_capsule', 130, 234, (p) => { // 標本のカプセル（中に、地球の花が浮かぶ）
  const tubeG = R(24, 30, 82, 164, 4);
  return [
    p.n(jelly, tubeG),
    clipIn(tubeG, [
      p.n('#a4cfa0', R(84, 30, 30, 170)),
      p.lc(greenD, 0.8, PA('M65 112 Q60 138 66 160')),
      p.fw(0.6, green, leaf(64, 140, 20, 6, 150), leaf(65, 148, 18, 6, 20)),
      p.fw(0.6, white, C(65, 86, 9), C(65, 118, 9), C(49, 102, 9), C(81, 102, 9), C(54, 91, 9), C(76, 91, 9), C(54, 113, 9), C(76, 113, 9)),
      p.fw(0.6, yellow, C(65, 102, 9)),
      p.n('#e4f4e0', C(44, 62, 5), C(86, 52, 3.5), C(40, 172, 4), C(88, 150, 5), C(82, 180, 3)),
      op(p.n('#ffffff', R(32, 44, 7, 130, 3.5)), 0.7),
    ]),
    p.l(tubeG),
    p.f(metal, R(16, 6, 98, 28, 8)),
    p.n(dark, R(36, 15, 58, 6, 3)),
    p.f(dark, R(10, 190, 110, 40, 6)),
    p.n(red, C(34, 210, 6)), p.n(yellow, C(54, 210, 6)), p.n(sky, R(72, 203, 34, 14, 3)),
  ];
});
def('dish_antenna', 182, 208, (p) => [ // パラボラアンテナ（電波が出ている）
  p.lc(yellow, 0.7, PA('M124 19 A24 24 0 0 1 142 37'), PA('M127 4.5 A40 40 0 0 1 156 30')),
  p.f(dark, R(54, 190, 74, 15, 6)),
  p.f(metal, R(84, 124, 14, 68, 3)),
  G([
    p.f(gray, PA('M-70 0 Q-62 54 0 58 Q62 54 70 0Z')),
    p.f(white, E(0, 0, 70, 20)),
    p.l(LN(0, 2, 0, -44)),
    p.f(red, C(0, -48, 7)),
  ], 'transform="translate(91 84) rotate(35)"'),
  p.f(dark, C(91, 128, 9)),
]);

// ================= 漆黒ライオン（黒い炎のたてがみ。王様。じつは猫っぽい） =================
def('black_fireplace', 260, 208, (p) => [ // 黒い炎の暖炉
  p.f(stone, R(10, 30, 240, 174, 5)),
  p.t(0.5, LN(10, 76, 62, 76), LN(198, 76, 250, 76), LN(10, 120, 62, 120), LN(198, 120, 250, 120), LN(10, 162, 62, 162), LN(198, 162, 250, 162), LN(36, 34, 36, 76), LN(224, 76, 224, 120), LN(36, 120, 36, 162), LN(224, 162, 224, 204), LN(100, 34, 100, 62), LN(160, 34, 160, 62)),
  p.f('#77708c', PA('M62 204 V112 Q62 68 130 68 Q198 68 198 112 V204Z')),
  tube(p, 'M92 194 H168', 12, woodD), tube(p, 'M104 180 L160 190', 11, wood),
  p.f('#2b2733', PA('M130 190 C94 190 82 164 94 140 C98 150 106 152 108 144 C104 122 116 102 130 88 C128 110 144 116 148 132 C152 124 152 118 150 112 C172 130 180 160 166 176 C158 186 146 190 130 190Z')),
  p.n(purple, PA('M130 184 C112 184 106 168 114 154 C118 160 122 158 124 150 C126 140 130 132 136 126 C136 140 146 146 148 158 C152 170 144 184 130 184Z')),
  p.n('#cdbfe0', PA('M130 180 C122 180 120 172 124 166 Q128 160 130 152 Q138 164 138 172 C138 178 134 180 130 180Z')),
  p.n('#2b2733', C(88, 118, 4), C(170, 100, 3.5), C(108, 92, 3)),
  p.f(woodD, R(3, 14, 254, 22, 6)),
]);
def('lion_throne', 182, 286, (p) => [ // 王座（背もたれが王冠の形）
  p.f(woodD, R(26, 232, 20, 50, 4), R(136, 232, 20, 50, 4)),
  p.f(yellow, PA('M30 64 V226 H152 V64 L134 32 L113 58 L91 8 L69 58 L48 32Z')),
  p.f(redD, R(46, 76, 90, 104, 8)),
  p.n(yellow, E(91, 136, 15, 12), C(72, 116, 7), C(85, 106, 7), C(98, 106, 7), C(111, 116, 7)),
  p.n(red, C(91, 36, 6)),
  p.f(yellow, R(18, 200, 146, 40, 6)),
  p.n('#c9a84c', R(28, 216, 126, 8, 4)),
  p.f(red, R(26, 176, 130, 30, 12)),
  p.f(yellow, R(8, 146, 30, 62, 10), R(144, 146, 30, 62, 10)),
  p.n(red, C(23, 160, 5), C(159, 160, 5)),
]);
def('crown_cushion', 156, 130, (p) => [ // 王冠の座ぶとん（赤い座ぶとんに、王冠）
  p.fw(0.7, yellow, C(12, 114, 7), C(144, 114, 7)),
  p.f(red, R(8, 72, 140, 54, 20)),
  p.lc(redD, 0.7, PA('M26 100 Q78 114 130 100')),
  p.f(yellow, PA('M42 82 L34 30 L58 52 L78 16 L98 52 L122 30 L114 82Z')),
  p.n('#c9a84c', R(44.5, 66, 67, 10)),
  p.t(0.6, LN(41, 66, 115, 66)),
  p.n(red, C(78, 50, 6)), p.n(blue, C(56, 60, 4), C(100, 60, 4)),
  p.fw(0.7, white, C(34, 28, 5), C(78, 13, 5), C(122, 28, 5)),
]);
def('sunny_rug', 312, 62, (p) => { // 日なたの敷物（おひさまの模様）
  const rays = [];
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rays.push(LN(156 + Math.cos(a) * 44, 36 + Math.sin(a) * 9, 156 + Math.cos(a) * 62, 36 + Math.sin(a) * 12.5)); }
  return [
    p.t(0.6, LN(10, 28, 4, 24), LN(7, 36, 3, 36), LN(10, 44, 4, 48), LN(302, 28, 308, 24), LN(305, 36, 309, 36), LN(302, 44, 308, 48)),
    p.f(straw, E(156, 36, 148, 22)),
    p.lc(orange, 0.8, E(156, 36, 124, 16)),
    p.lc(orange, 0.7, rays),
    p.fw(0.7, orange, E(156, 36, 34, 7)),
    op(p.n('#ffffff', PA('M214 18 L262 22 L226 54 L170 56Z')), 0.3),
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
