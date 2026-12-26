// 追加の家具（追加仕様06のIDK 10体ぶん・49個）の絵を作る: art_src/furniture/{id}.svg → assets/furniture/{id}.png
// 使い方: node tools/art/furniture4.mjs [id ...]   （id を省くと、このファイルにある49個ぜんぶ）
// 絵柄・大きさの決まりは tools/art/furniture.mjs と同じ（data/furniture.js の w:h の2.6倍、線の太さ5、左右中央・下端そろえ）。
// このファイルで定義した id しか書き出さないので、前からある家具の絵は変わらない（すっぱいの梅干しの壺 umeboshi_jar はここでは描かない）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FURNITURE } from '../../data/furniture.js';
import { pen, R, C, E, PG, PA, LN, G, tube, star, ring, clipIn, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.FURN_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/agentA/furn4';

// ---- 色（furniture.mjs と同じ、くすんだ色） ----
const wood = '#a87c55', woodD = '#7a5638', woodL = '#c9a070', cream = '#efe6d2', white = '#f2efe6';
const red = '#b8483e', redD = '#8f372f', blue = '#5f8fa6', sky = '#a9cddc', green = '#6f9a62', greenD = '#3f6650';
const yellow = '#e2c263', gray = '#9aa0a8', dark = '#55556a', purple = '#8672a0', pink = '#d99aa6', navy = '#3f4f80';
const straw = '#d6bf72', metal = '#b9c0c6', orange = '#d98a45', terra = '#b5694a';
const black = '#3d3a44', glow = '#f4e6a8', glass = '#e4eeee', stone = '#b4b8bc', fried = '#e0a440';
const INK = '#1d1826';

const D = {}; // id → { w, h, sw, draw }
const def = (id, w, h, draw) => { D[id] = { w, h, sw: 5, draw }; };
const mirror = (W, inner) => G(inner, `transform="translate(${W} 0) scale(-1 1)"`);
// 2段の棚のわく（物を置く下端は y=86 と y=170）
const shelf2 = (p, W, c = wood) => [p.f(c, R(3, 3, W - 6, 176, 6)), p.f(woodD, R(14, 14, W - 28, 72, 2), R(14, 98, W - 28, 72, 2))];
// 小さな魚（煮干し）
const fish = (p, x, y, c = metal) => p.fw(0.5, c, PG(x + 7, y, x + 14, y - 4, x + 14, y + 4), PA(`M${x - 10} ${y} Q${x} ${y - 6} ${x + 8} ${y} Q${x} ${y + 6} ${x - 10} ${y}Z`));

// ================= 小さいおじさん（とても小さい5人） =================
def('tiny_futons', 312, 62, (p) => { // ちいさな布団が5組ならぶ
  const cols = [blue, red, green, yellow, purple];
  return cols.map((c, i) => {
    const x = 6 + i * 61;
    return [
      p.f(cream, R(x, 36, 56, 23, 7)),
      p.f(white, R(x + 3, 24, 18, 16, 6)),
      p.f(c, R(x + 18, 28, 38, 28, 7)),
      p.t(0.6, LN(x + 26, 34, x + 26, 50)),
    ];
  });
});
def('mini_chabudai', 156, 78, (p) => [ // ちいさなちゃぶ台。湯のみが5つ
  p.f(woodD, R(28, 32, 12, 43, 3), R(116, 32, 12, 43, 3)),
  [30, 52, 73, 94, 115].map((x, i) => p.fw(0.7, [sky, cream, sky, cream, sky][i], R(x, 5, 12, 14, 3))),
  p.f(woodL, R(4, 18, 148, 16, 8)),
]);
def('lunch_box_shelf', 156, 182, (p) => [ // 弁当箱の棚
  shelf2(p, 156),
  p.f(metal, R(22, 58, 54, 28, 6)), p.t(0.6, LN(22, 68, 76, 68)), p.n(red, C(49, 77, 4)),
  p.f(blue, R(88, 50, 46, 36, 6)), p.fw(0.7, blue, PG(111, 50, 98, 36, 108, 40), PG(111, 50, 124, 36, 114, 40)), p.n(cream, C(100, 70, 3), C(122, 70, 3), C(111, 62, 3), C(111, 78, 3)),
  p.f(yellow, R(22, 142, 52, 28, 6)), p.f(metal, R(27, 118, 42, 26, 6)), p.t(0.6, LN(27, 128, 69, 128)),
  p.f(green, R(94, 114, 26, 56, 7)), p.f(white, R(96, 104, 22, 13, 4)), p.t(0.6, LN(94, 130, 120, 130)),
]);
def('helmet_rack', 234, 94, (p) => { // 板に掛けたヘルメットが3つ（壁）
  const helmet = (x, c) => [
    p.l(LN(x + 30, 13, x + 30, 28)),
    p.f(c, PA(`M${x} 66 Q${x} 26 ${x + 30} 26 Q${x + 60} 26 ${x + 60} 66Z`)),
    p.t(0.7, LN(x + 30, 28, x + 30, 62)),
    p.f(c, R(x - 7, 62, 74, 12, 6)),
    p.n(green, R(x + 24, 46, 12, 8, 1)),
  ];
  return [helmet(16, yellow), helmet(87, white), helmet(158, yellow), p.f(woodD, R(3, 3, 228, 11, 5))];
});
def('matchbox_drawer', 130, 130, (p) => { // マッチ箱を積んだ、たんす
  const out = [];
  [[red, blue], [yellow, red], [blue, yellow]].forEach((row, r) => row.forEach((c, k) => {
    const x = 6 + k * 60, y = 8 + r * 40, pull = r === 1 && k === 0 ? 5 : 0;
    out.push(p.f(c, R(x, y, 58, 38, 3)));
    out.push(p.fw(0.7, cream, R(x + 7, y + 7 + pull, 44, 24, 2)));
    out.push(p.n(INK, C(x + 29, y + 19 + pull, 3.2)));
  }));
  return out;
});

// ================= 天邪鬼（なんでも、あべこべ） =================
def('upside_clock', 130, 130, (p) => { // さかさまに掛けた時計（しるしの赤い三角が下にある。壁）
  const ticks = [];
  for (let a = 0; a < 360; a += 30) { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180); ticks.push(LN(65 + c * 38, 65 + s * 38, 65 + c * 45, 65 + s * 45)); }
  return [
    p.f(wood, C(65, 65, 61)),
    p.f(cream, C(65, 65, 50)),
    p.t(0.5, ticks),
    p.n(red, PG(65, 104, 57, 90, 73, 90)),
    p.l(LN(65, 65, 65, 92), LN(65, 65, 86, 52)),
    p.f(red, C(65, 65, 6)),
  ];
});
def('ceiling_chair', 130, 182, (p) => [ // 天井に付けた、さかさまのいす（壁）
  p.f(wood, R(22, 84, 10, 92, 3), R(98, 84, 10, 92, 3)),
  p.f(woodL, R(30, 126, 70, 40, 6)),
  p.t(0.6, LN(52, 134, 52, 158), LN(78, 134, 78, 158)),
  p.f(wood, R(26, 14, 10, 62, 3), R(94, 14, 10, 62, 3)),
  p.f(woodD, R(36, 40, 58, 7, 2)),
  p.f(red, R(22, 84, 86, 11, 5)),
  p.f(wood, R(16, 72, 98, 14, 5)),
  p.f(woodD, R(3, 3, 124, 13, 4)),
]);
def('reverse_calendar', 120, 146, (p) => { // とじ目が下にある、さかさまのカレンダー（壁）
  const dots = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) dots.push(R(20 + c * 17, 22 + r * 20, 11, 11, 2));
  return [
    p.f(cream, R(8, 6, 104, 126, 3)),
    p.n('#cfc6b2', dots),
    p.lc(red, 0.9, C(59.5, 67.5, 11)),
    p.f(red, R(8, 106, 104, 26, 3)),
    p.n(cream, C(34, 119, 4.5), C(60, 119, 4.5), C(86, 119, 4.5)),
    p.l(LN(60, 132, 60, 138)),
    p.f(metal, C(60, 139, 4.5)),
  ];
});
def('keep_out_sign', 130, 182, (p) => { // 立入禁止の札（黄色と黒のしま）
  const board = R(8, 8, 114, 72, 6);
  const stripes = [];
  for (let x = -60; x < 140; x += 30) stripes.push(PG(x, 84, x + 14, 84, x + 90, 4, x + 76, 4));
  return [
    p.f(woodD, R(58, 78, 14, 92, 3)),
    p.f(wood, R(32, 166, 66, 13, 5)),
    p.n(yellow, board), clipIn(board, p.n(black, stripes)), p.l(board),
    p.f(white, R(24, 24, 82, 40, 5)),
    p.lc(red, 1.4, LN(52, 33, 78, 55), LN(78, 33, 52, 55)),
  ];
});
def('left_geta_box', 182, 156, (p) => { // 左足の下駄だけが、ならぶ下駄箱
  const geta = (x, y, c) => [
    p.fw(0.8, woodD, R(x + 6, y + 8, 8, 13, 1), R(x + 26, y + 8, 8, 13, 1)),
    p.fw(0.8, woodL, R(x, y, 42, 9, 3)),
    p.lc(c, 1, PA(`M${x + 6} ${y} Q${x + 18} ${y - 15} ${x + 30} ${y}`)),
  ];
  return [
    p.f(wood, R(3, 8, 176, 145, 6)),
    p.f(woodD, R(14, 20, 154, 58, 2), R(14, 88, 154, 54, 2)),
    geta(22, 56, red), geta(70, 56, blue), geta(118, 56, red),
    geta(22, 120, blue), geta(70, 120, red), geta(118, 120, blue),
  ];
});

// ================= 二宮金次郎像 =================
def('stone_pedestal', 182, 104, (p) => [ // 石の台座（上は、あいている）
  p.f(gray, R(34, 6, 114, 30, 4)),
  p.f(stone, R(20, 34, 142, 42, 4)),
  p.f(gray, R(3, 74, 176, 27, 4)),
  p.f(yellow, R(62, 44, 58, 20, 3)),
  p.t(0.5, LN(72, 51, 110, 51), LN(72, 58, 100, 58)),
  p.t(0.6, PL0(140, 36, 146, 48, 142, 58), PL0(30, 78, 38, 88)),
  p.n(green, E(34, 36, 12, 5), E(150, 76, 14, 5)),
]);
def('book_tower', 130, 234, (p) => { // 高く積んだ本
  const cols = [red, blue, yellow, green, purple, navy, orange, blue, red, green];
  const off = [0, 8, -6, 4, -8, 6, -2, 8, -4, 2], wid = [104, 92, 98, 86, 96, 84, 92, 80, 88, 70];
  return cols.map((c, i) => {
    const w = wid[i], x = 65 - w / 2 + off[i], y = 210 - i * 21;
    return [p.f(c, R(x, y, w, 21, 3)), p.fw(0.6, cream, R(x + w - 20, y + 5, 17, 11, 1)), p.t(0.6, LN(x + 12, y, x + 12, y + 21))];
  });
});
def('firewood_carrier', 156, 208, (p) => { // 薪をのせた背負子
  const logs = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) logs.push([45 + c * 22, 62 + r * 22]);
  return [
    tube(p, 'M22 60 Q2 100 22 140', 8, blue), tube(p, 'M134 60 Q154 100 134 140', 8, blue),
    p.f(wood, R(22, 10, 11, 194, 3), R(123, 10, 11, 194, 3)),
    p.f(woodD, R(22, 24, 112, 9, 3)),
    logs.map(([x, y]) => [p.fw(0.8, woodL, C(x, y, 11)), p.t(0.4, C(x, y, 5))]),
    p.lc(straw, 1, LN(34, 73, 122, 73), LN(34, 117, 122, 117)),
    p.f(woodD, R(14, 140, 128, 13, 4)),
    p.f(woodD, R(22, 176, 112, 8, 3)),
  ];
});
def('reading_lamp', 104, 208, (p) => [ // 読書灯（小さな本の台つき）
  p.f(dark, R(20, 192, 64, 13, 6)),
  p.f(metal, R(48, 58, 8, 136, 3)),
  p.f(red, R(30, 102, 10, 20, 2)), p.f(blue, R(41, 98, 10, 24, 2)),
  p.f(wood, R(24, 120, 56, 9, 3)),
  p.l(LN(72, 62, 72, 82)), p.f(yellow, C(72, 86, 4.5)),
  p.f(glow, PG(26, 62, 78, 62, 74, 72, 30, 72)),
  p.f(yellow, PG(14, 62, 90, 62, 72, 10, 32, 10)),
]);
def('school_desk', 208, 156, (p) => [ // 学校の机（本が開いたまま）
  p.f(metal, R(22, 84, 10, 68, 3), R(176, 84, 10, 68, 3)),
  p.f(metal, R(22, 126, 164, 8, 3)),
  p.f(wood, R(16, 54, 176, 32, 3)),
  p.f(woodD, R(28, 62, 152, 16, 2)),
  p.fw(0.8, cream, PG(62, 40, 104, 36, 104, 16, 62, 20), PG(146, 40, 104, 36, 104, 16, 146, 20)),
  p.t(0.4, LN(70, 26, 96, 24), LN(70, 33, 96, 31), LN(112, 24, 138, 26), LN(112, 31, 138, 33)),
  tube(p, 'M158 36 L184 30', 4, yellow),
  p.f(woodL, R(6, 40, 196, 16, 4)),
]);

// ================= すっぱい（木の人形の教官） =================
def('straw_dummy', 130, 260, (p) => { // けいこ用の巻きわら（柱にわらを巻いたもの）
  const roll = R(28, 16, 74, 150, 10);
  const lines = [];
  for (let x = 38; x < 100; x += 11) lines.push(LN(x, 26, x, 160));
  return [
    p.f(woodD, R(58, 160, 14, 86, 3)),
    p.f(wood, R(24, 240, 82, 16, 5)),
    p.n(straw, roll), clipIn(roll, p.lc('#b89f56', 0.5, lines)), p.l(roll),
    p.f(woodD, R(24, 40, 82, 9, 3), R(24, 128, 82, 9, 3)),
    p.fw(0.8, white, C(65, 88, 22)), p.n(red, C(65, 88, 13)), p.n(white, C(65, 88, 5)),
    p.f('#e8d898', E(65, 16, 37, 9)),
  ];
});
def('knife_block', 104, 130, (p) => [ // ナイフ立て（木のけいこ用ナイフ）
  p.f(dark, R(26, 18, 13, 40, 4)), p.f(red, R(46, 6, 13, 52, 4)), p.f(dark, R(66, 22, 13, 36, 4)),
  p.n(metal, C(32.5, 30, 2.5), C(52.5, 20, 2.5), C(72.5, 34, 2.5)),
  p.f(wood, PA('M12 126 L22 54 H84 L92 126Z')),
  p.t(0.6, LN(28, 66, 40, 66), LN(47, 66, 59, 66), LN(66, 66, 78, 66)),
  p.lc(woodD, 0.6, LN(30, 92, 76, 92), LN(26, 108, 80, 108)),
]);
def('camp_cot', 338, 104, (p) => [ // 野営の寝台（たたんだ毛布とまくら）
  tube(p, 'M44 54 L96 98', 7, metal), tube(p, 'M96 54 L44 98', 7, metal),
  tube(p, 'M242 54 L294 98', 7, metal), tube(p, 'M294 54 L242 98', 7, metal),
  p.f(straw, R(20, 12, 66, 28, 13)), p.t(0.7, LN(40, 12, 40, 40), LN(66, 12, 66, 40)), p.t(0.5, C(26, 26, 6)),
  p.f(cream, R(248, 20, 60, 20, 9)),
  p.f(green, R(6, 38, 326, 18, 7)),
  p.t(0.6, LN(120, 38, 120, 56), LN(218, 38, 218, 56)),
]);
def('medal_frame', 156, 130, (p) => { // 勲章を3つ入れた額（壁）
  const medal = (x, c) => [p.fw(0.8, c, PG(x - 9, 24, x + 9, 24, x + 9, 60, x, 68, x - 9, 60)), p.n(white, R(x - 2, 24, 4, 38)), p.fw(0.8, yellow, C(x, 82, 14)), p.n(cream, star(x, 82, 8))];
  return [
    p.f(wood, R(3, 3, 150, 124, 5)),
    p.f(navy, R(14, 14, 128, 102, 2)),
    medal(44, red), medal(78, blue), medal(112, green),
  ];
});

// ================= 土蜘蛛 =================
def('web_hammock', 312, 156, (p) => { // くもの巣で編んだハンモック（壁）
  const net = PA('M12 16 Q156 110 300 16 Q156 286 12 16Z');
  const lines = [];
  for (let x = 36; x <= 276; x += 30) lines.push(LN(x, 0, 156 + (x - 156) * 0.35, 160));
  return [
    p.n(cream, net),
    clipIn(net, p.lc(gray, 0.5, lines, PA('M12 16 Q156 160 300 16'), PA('M12 16 Q156 206 300 16'), PA('M12 16 Q156 250 300 16'))),
    p.l(net),
    p.f(pink, E(110, 82, 28, 13, 24)),
    p.f(woodD, C(12, 14, 9), C(300, 14, 9)),
  ];
});
def('thread_spools', 156, 130, (p) => { // 糸巻きの山
  const spool = (x, y, c) => [p.f(c, R(x + 4, y + 7, 36, 28, 3)), p.lc(INK, 0.3, LN(x + 6, y + 16, x + 38, y + 14), LN(x + 6, y + 25, x + 38, y + 23)), p.f(woodL, R(x, y, 44, 9, 3), R(x, y + 33, 44, 9, 3))];
  return [
    p.lc(red, 0.8, PA('M144 124 Q152 96 138 86')),
    spool(56, 3, yellow),
    spool(32, 44, blue), spool(80, 44, white),
    spool(8, 86, red), spool(56, 86, green), spool(104, 86, purple),
  ];
});
def('cocoon_lantern', 94, 182, (p) => { // まゆの形のちょうちん（壁）
  const body = E(47, 92, 36, 60);
  return [
    p.l(LN(47, 3, 47, 32), LN(47, 152, 47, 170)),
    p.n(cream, body),
    clipIn(body, [p.n(glow, E(47, 100, 20, 34)), p.lc('#cfc6b2', 0.6, PA('M6 60 Q47 84 88 56'), PA('M6 88 Q47 112 88 84'), PA('M6 116 Q47 140 88 112'), PA('M10 40 Q47 58 84 36'))]),
    p.l(body),
    p.f(woodD, R(35, 28, 24, 9, 3)),
    p.f(yellow, C(47, 173, 5.5)),
  ];
});
def('eight_slippers', 286, 52, (p) => { // 8足ならんだスリッパ
  const out = [];
  for (let i = 0; i < 8; i++) {
    const x = 5 + i * 35, c = i % 2 ? purple : pink;
    out.push(p.fw(0.8, cream, R(x, 30, 30, 19, 9)));
    out.push(p.fw(0.8, c, PA(`M${x} 40 Q${x} 10 ${x + 15} 10 Q${x + 30} 10 ${x + 30} 40Z`)));
    out.push(p.n(cream, C(x + 15, 24, 3.5)));
  }
  return out;
});
def('small_loom', 234, 208, (p) => { // 小さな機織り機
  const warp = [];
  for (let x = 42; x <= 192; x += 10) warp.push(LN(x, 28, x, 150));
  const cloth = R(34, 108, 166, 44, 2);
  return [
    p.f(woodD, R(40, 176, 154, 10, 4)),
    p.lc(cream, 0.4, warp),
    p.n(red, cloth), clipIn(cloth, p.n(cream, R(34, 118, 166, 5), R(34, 134, 166, 5))), p.l(cloth),
    p.f(woodL, R(26, 78, 182, 11, 4)),
    p.fw(0.7, yellow, E(150, 100, 22, 6)),
    p.f(woodL, R(22, 150, 190, 14, 6)),
    p.f(wood, R(14, 20, 14, 180, 3), R(206, 20, 14, 180, 3)),
    p.f(wood, R(6, 12, 222, 15, 5)),
    p.f(woodD, R(6, 194, 30, 11, 3), R(198, 194, 30, 11, 3)),
  ];
});

// ================= 九尾の狐 =================
def('fox_shrine', 182, 234, (p) => { // 小さなお稲荷さん（石の狐が2ひき）
  const fox = (x) => [p.fw(0.7, white, PA(`M${x} 188 V164 L${x + 4} 150 L${x + 9} 161 L${x + 14} 150 L${x + 18} 164 V188Z`)), p.n(red, R(x + 3, 170, 12, 6, 2)), p.n(INK, C(x + 6, 164, 1.6), C(x + 12, 164, 1.6))];
  return [
    p.f(gray, R(18, 206, 146, 25, 4)),
    p.f(stone, R(32, 186, 118, 22, 4)),
    p.f(red, R(46, 98, 90, 90, 3)),
    p.f(cream, R(62, 116, 58, 60, 2)),
    p.t(0.6, LN(91, 116, 91, 176), LN(62, 136, 120, 136), LN(62, 156, 120, 156)),
    tube(p, 'M48 106 Q91 124 134 106', 6, straw),
    p.fw(0.6, white, PG(68, 116, 76, 116, 72, 130), PG(87, 120, 95, 120, 91, 134), PG(106, 116, 114, 116, 110, 130)),
    p.f(dark, PG(8, 102, 91, 36, 174, 102)),
    p.f(yellow, R(68, 26, 46, 13, 5)),
    fox(24), fox(140),
  ];
});
def('tail_brush_stand', 104, 156, (p) => [ // 尾の手入れのブラシ立て
  p.f(woodD, R(26, 52, 12, 52, 3)), p.f(yellow, R(16, 22, 32, 32, 8)), p.t(0.5, LN(24, 26, 24, 50), LN(32, 26, 32, 50), LN(40, 26, 40, 50)),
  p.f(wood, R(47, 42, 10, 60, 3)), p.f(cream, E(52, 24, 17, 21)),
  p.f(red, R(64, 34, 24, 66, 4)), p.t(0.5, LN(70, 34, 70, 56), LN(76, 34, 76, 56), LN(82, 34, 82, 56)),
  p.f(orange, R(22, 94, 60, 59, 9)),
  p.n(white, R(24.5, 110, 55, 14)),
  p.t(0.6, LN(22, 110, 82, 110), LN(22, 124, 82, 124)),
]);
def('aburaage_offering', 130, 104, (p) => { // 三方にのせた、油あげのお供え
  const dots = (x, y, w) => { const a = []; for (let k = 8; k < w - 4; k += 12) a.push(C(x + k, y + (k % 24 ? 7 : 12), 2.2)); return a; };
  return [
    p.f(woodL, R(38, 62, 54, 39, 3)),
    p.fw(0.8, woodD, C(65, 82, 9)),
    p.f(fried, R(34, 20, 62, 22, 6)), p.n('#b87420', dots(34, 20, 62)),
    p.f(fried, R(44, 4, 46, 19, 6)), p.n('#b87420', dots(44, 4, 46)),
    p.fw(0.8, white, PG(20, 50, 110, 50, 100, 40, 30, 40)),
    p.f(woodL, R(8, 48, 114, 16, 3)),
  ];
});
def('fox_mask_wall', 130, 130, (p) => { // 狐のお面（壁）
  const face = PA('M65 124 C40 112 14 86 18 46 L10 6 L46 26 Q65 20 84 26 L120 6 L112 46 C116 86 90 112 65 124Z');
  const half = [p.n(red, PG(19, 18, 40, 30, 24, 42)), p.n(INK, PA('M30 60 Q44 48 56 62 Q42 64 30 60Z')), p.lc(red, 0.7, PA('M28 52 Q42 40 58 54'), LN(20, 76, 38, 80), LN(24, 88, 40, 88))];
  return [
    p.n(white, face),
    half, mirror(130, half),
    p.n(red, PA('M65 30 Q72 42 65 54 Q58 42 65 30Z')),
    p.n(INK, PG(58, 100, 72, 100, 65, 110)),
    p.t(0.6, PA('M65 110 V116'), PA('M54 114 Q60 120 65 116 Q70 120 76 114')),
    p.l(face),
  ];
});
def('red_torii', 234, 234, (p) => [ // 赤い鳥居
  p.f(red, R(46, 58, 20, 160, 4), R(168, 58, 20, 160, 4)),
  p.f(black, R(38, 212, 36, 19, 4), R(160, 212, 36, 19, 4)),
  p.f(red, R(24, 88, 186, 16, 3)),
  p.f(red, PA('M16 42 Q117 58 218 42 L214 62 Q117 76 20 62Z')),
  p.f(black, PA('M4 20 Q117 40 230 20 L226 42 Q117 60 8 42Z')),
  p.f(yellow, R(104, 60, 26, 30, 3)),
  p.t(0.5, LN(111, 68, 123, 68), LN(111, 75, 123, 75), LN(111, 82, 123, 82)),
]);

// ================= がしゃどくろ =================
def('bone_bed', 390, 130, (p) => { // 大きな骨で組んだ寝台
  const boneV = (x, y1, y2) => p.u(cream, R(x - 8, y1, 16, y2 - y1), C(x - 8, y1, 10), C(x + 8, y1, 10), C(x - 8, y2, 10), C(x + 8, y2, 10));
  return [
    boneV(26, 18, 112), boneV(364, 52, 112),
    p.f(white, R(48, 44, 76, 26, 11)),
    p.f(purple, R(40, 62, 310, 34, 11)),
    p.t(0.7, LN(150, 62, 150, 96)),
    p.n(cream, star(210, 79, 9), star(270, 79, 9), star(326, 79, 9)),
    p.u(cream, R(40, 96, 310, 14), C(40, 96, 9), C(40, 110, 9), C(350, 96, 9), C(350, 110, 9)),
  ];
});
def('milk_crate', 156, 130, (p) => { // 牛乳びんの入った木箱
  const bottle = (x) => [p.f(glass, R(x, 22, 22, 44, 6)), p.n(white, R(x + 2.5, 32, 17, 34)), p.f(purple, R(x - 1, 13, 24, 11, 3))];
  return [
    bottle(18), bottle(51), bottle(84), bottle(117),
    p.f(woodL, R(6, 56, 144, 24, 4), R(6, 80, 144, 24, 4)),
    p.f(wood, R(6, 104, 144, 23, 4)),
    p.f(woodD, R(6, 56, 12, 71, 3), R(138, 56, 12, 71, 3)),
    p.fw(0.7, white, R(56, 64, 44, 30, 3)),
    p.n(blue, E(78, 79, 13, 8)),
  ];
});
def('skull_cushion', 146, 130, (p) => { // どくろの形のクッション（つぎはぎ付き）
  const head = PA('M73 6 C112 6 140 32 140 66 C140 86 130 98 116 104 V118 Q116 126 108 126 H38 Q30 126 30 118 V104 C16 98 6 86 6 66 C6 32 34 6 73 6Z');
  return [
    p.n(white, head),
    clipIn(head, p.n(pink, PG(96, 0, 146, 0, 146, 40, 112, 30))),
    p.l(head),
    p.lc(INK, 0.5, LN(98, 12, 110, 28), LN(110, 28, 134, 34)),
    p.fw(0.8, dark, E(48, 64, 15, 17), E(98, 64, 15, 17)),
    p.n(dark, PG(73, 82, 66, 94, 80, 94)),
    p.t(0.7, LN(54, 108, 54, 126), LN(73, 108, 73, 126), LN(92, 108, 92, 126)),
  ];
});
def('xray_frame', 130, 182, (p) => { // レントゲン写真の額（あばら骨。壁）
  const film = R(14, 14, 102, 154, 2);
  const ribs = [];
  for (let y = 46; y <= 118; y += 18) ribs.push(PA(`M65 ${y} Q28 ${y - 6} 30 ${y + 16}`), PA(`M65 ${y} Q102 ${y - 6} 100 ${y + 16}`));
  return [
    p.f(metal, R(3, 3, 124, 176, 5)),
    p.n(navy, film),
    clipIn(film, [p.lc('#cfe6ee', 1.5, LN(65, 30, 65, 146)), p.lc('#cfe6ee', 1, ribs), p.n('#cfe6ee', E(65, 150, 26, 9))]),
    p.l(film),
    p.f(yellow, R(52, 6, 26, 9, 3)),
  ];
});
def('niboshi_shelf', 156, 182, (p) => { // 煮干しの棚
  const jar = R(22, 38, 50, 48, 9);
  return [
    shelf2(p, 156),
    p.n(glass, jar), clipIn(jar, [fish(p, 40, 54), fish(p, 54, 66), fish(p, 38, 76), fish(p, 58, 50)]), p.l(jar),
    p.f(red, R(26, 28, 42, 12, 3)),
    p.f(straw, PA('M84 68 H136 L130 86 H90Z')), fish(p, 102, 62), fish(p, 120, 64), fish(p, 110, 56),
    p.f(cream, R(22, 116, 46, 54, 6)), fish(p, 46, 146, blue), p.t(0.6, LN(22, 128, 68, 128)),
    p.f(glass, R(82, 126, 38, 44, 8)), p.n(metal, R(84.5, 144, 33, 23.5, 5)), p.f(blue, R(84, 118, 34, 11, 3)),
    p.l(R(82, 126, 38, 44, 8)),
  ];
});

// ================= クラーケン =================
def('floor_hole', 260, 52, (p) => [ // 床の穴（奥で、目がひとつ光る）
  p.f(woodD, PA('M6 30 Q10 8 60 8 L74 3 L90 8 H176 L190 4 L204 8 Q250 8 254 30 Q250 49 200 49 H60 Q10 49 6 30Z')),
  p.f(INK, E(130, 29, 104, 14)),
  p.n(blue, E(130, 36, 70, 5)),
  p.n(white, E(130, 28, 11, 6)),
  p.n(INK, C(130, 28, 3.2)),
]);
def('sucker_hooks', 208, 104, (p) => { // 吸盤で付けるフック（壁）
  const hook = (x) => [tube(p, `M${x} 26 V62 Q${x} 82 ${x + 13} 82 Q${x + 26} 82 ${x + 26} 66`, 6, metal), p.f(pink, C(x, 19, 11)), p.fw(0.6, '#c47f8c', C(x, 19, 5))];
  return [p.f(blue, R(3, 6, 202, 26, 12)), hook(24), hook(74), hook(124), hook(174)];
});
def('kelp_rack', 234, 156, (p) => { // さおに干した昆布（壁）
  const strip = (x, L, c) => {
    const s = PA(`M${x} 14 H${x + 34} Q${x + 42} ${14 + L * 0.33} ${x + 33} ${14 + L * 0.66} Q${x + 28} ${14 + L * 0.9} ${x + 30} ${14 + L} H${x + 5} Q${x - 4} ${14 + L * 0.66} ${x + 5} ${14 + L * 0.33} Q${x + 8} ${14 + L * 0.15} ${x} 14Z`);
    return [p.f(c, s), p.lc(green, 0.5, PA(`M${x + 17} 22 Q${x + 24} ${14 + L * 0.4} ${x + 18} ${6 + L}`)), p.fw(0.7, woodL, R(x + 12, 3, 10, 20, 2))];
  };
  return [
    p.f(woodD, R(3, 6, 228, 11, 5)),
    strip(14, 128, greenD), strip(57, 100, '#34503a'), strip(100, 136, greenD), strip(143, 92, '#34503a'), strip(186, 120, greenD),
  ];
});
def('porthole', 146, 146, (p) => { // 船の丸窓（壁）。外は水の中
  const g = C(73, 73, 46);
  const bolts = [];
  for (let a = 0; a < 360; a += 45) bolts.push(C(73 + Math.cos(a * Math.PI / 180) * 57, 73 + Math.sin(a * Math.PI / 180) * 57, 4));
  return [
    p.f(metal, C(73, 73, 68)),
    p.n(sky, g),
    clipIn(g, [
      p.n(blue, PA('M20 70 Q40 60 60 70 Q80 80 100 70 Q112 64 126 70 V130 H20Z')),
      p.fw(0.5, orange, PG(96, 92, 106, 86, 106, 98), PA('M70 92 Q84 82 98 92 Q84 102 70 92Z')),
      p.lc(white, 0.5, C(52, 98, 4), C(60, 84, 3)),
      p.lc(white, 1, LN(46, 54, 62, 40)),
    ]),
    p.l(g),
    p.n(dark, bolts),
    p.f(dark, R(136, 62, 8, 22, 3)),
  ];
});
def('sunken_chest', 208, 146, (p) => [ // 海の底にあった宝箱（貝と海草つき）
  p.f(wood, PA('M10 74 V50 Q10 14 46 14 H162 Q198 14 198 50 V74Z')),
  p.f(woodD, R(10, 72, 188, 71, 6)),
  p.f(yellow, R(38, 15, 15, 127, 2), R(155, 15, 15, 127, 2)),
  p.f(yellow, R(10, 66, 188, 10, 3)),
  p.f(yellow, R(91, 60, 26, 28, 5)), p.n(INK, C(104, 71, 4), R(102.5, 72, 3, 9)),
  p.fw(0.6, cream, C(72, 36, 6), C(84, 46, 4.5), C(134, 120, 6), C(124, 130, 4)),
  p.lc(greenD, 1.4, PA('M22 20 Q30 44 20 64 Q14 84 26 104')),
  p.fw(0.7, orange, star(176, 116, 15)),
]);

// ================= ドッペルゲンガー =================
def('facing_mirrors', 260, 260, (p) => { // 向かい合わせに立てた2枚の鏡
  const one = [
    p.f(woodD, R(10, 242, 96, 15, 5)),
    p.f(purple, PG(14, 26, 100, 48, 100, 234, 14, 250)),
    p.f(sky, PG(26, 46, 88, 62, 88, 220, 26, 230)),
    p.lc(white, 0.7, PG(37, 68, 78, 79, 78, 201, 37, 208)),
    p.lc(white, 0.5, PG(47, 90, 68, 96, 68, 182, 47, 186)),
    p.lc(white, 0.4, PG(54, 110, 61, 112, 61, 164, 54, 166)),
  ];
  return [one, mirror(260, one), p.fw(0.6, glow, PA('M130 150 Q138 132 130 118 Q122 132 130 150Z')), p.f(cream, R(124, 150, 12, 96, 3)), p.f(yellow, R(112, 244, 36, 13, 5))];
});
def('shadow_coat_rack', 130, 286, (p) => [ // 影のようなコートと帽子を掛けたコート掛け
  p.f(woodD, R(28, 268, 74, 15, 6)),
  p.f(dark, R(60, 28, 10, 242, 3)),
  tube(p, 'M65 52 Q38 52 34 36', 6, dark), tube(p, 'M65 52 Q92 52 96 36', 6, dark),
  p.f(dark, C(65, 22, 11)),
  p.f(black, PA('M20 50 Q34 40 50 50 L60 176 Q38 190 12 176Z')),
  p.n(white, C(28, 84, 4.5), C(42, 86, 4.5)),
  p.t(0.5, LN(36, 110, 38, 170)),
  p.f(black, PA('M82 44 Q82 20 98 20 Q114 20 114 44Z')), p.f(black, R(72, 40, 52, 10, 5)),
]);
def('someone_portrait', 146, 182, (p) => { // だれかの肖像画（まっ黒な影に、白い目。壁）
  const cv = R(16, 16, 114, 150, 2);
  return [
    p.f(yellow, R(3, 3, 140, 176, 6)),
    p.n(purple, cv),
    clipIn(cv, [p.n('#9a88b4', E(73, 84, 50, 56)), p.n(INK, PA('M38 170 V112 Q38 38 73 38 Q108 38 108 112 V170Z'), E(36, 128, 9, 16, 14), E(110, 128, 9, 16, -14)), p.n(white, C(61, 78, 7), C(85, 78, 7))]),
    p.l(cv),
  ];
});
def('twin_chairs', 260, 156, (p) => { // そっくりな椅子が2つ
  const chair = (x) => [
    p.f(woodD, R(x + 8, 122, 80, 7, 2)),
    p.f(wood, R(x, 8, 10, 145, 3), R(x + 86, 8, 10, 145, 3)),
    p.f(woodL, R(x + 6, 16, 84, 42, 6)),
    p.n(INK, C(x + 38, 37, 4), C(x + 58, 37, 4)),
    p.f(purple, R(x - 4, 82, 104, 15, 6)),
  ];
  return [chair(14), chair(150)];
});
def('black_candle', 78, 130, (p) => [ // 黒いろうそく（火は青むらさき）
  p.l(LN(39, 36, 39, 46)),
  p.fw(0.7, purple, PA('M39 6 Q54 26 39 40 Q24 26 39 6Z')),
  p.n(sky, PA('M39 20 Q46 30 39 37 Q32 30 39 20Z')),
  p.f(black, PA('M26 46 H52 V112 H26Z')),
  p.fw(0.7, black, PA('M26 46 H52 V58 Q46 64 44 56 Q40 70 34 58 Q30 62 26 56Z')),
  p.lc('#6a6676', 0.5, LN(32, 70, 32, 104)),
  p.f(yellow, R(8, 110, 62, 16, 7)),
]);

// ================= ハッピー（カウボーイ） =================
def('saddle_stand', 208, 182, (p) => [ // 台にのせた鞍
  tube(p, 'M44 100 L22 174', 9, wood), tube(p, 'M62 100 L82 174', 9, wood),
  tube(p, 'M146 100 L126 174', 9, wood), tube(p, 'M164 100 L186 174', 9, wood),
  p.f(woodD, R(24, 88, 160, 16, 6)),
  p.f(red, R(34, 78, 140, 13, 5)),
  p.n(yellow, R(52, 80.5, 8, 8), R(100, 80.5, 8, 8), R(148, 80.5, 8, 8)),
  p.l(LN(104, 126, 104, 146)), p.f(metal, ring(104, 158, 13, 13, 6.5, 6.5)),
  p.f(terra, PA('M38 80 Q42 44 78 50 Q106 56 130 44 Q140 16 160 26 Q170 36 162 54 Q172 66 170 80Z')),
  p.f('#8f4f38', PA('M72 78 H138 L132 124 Q104 134 78 124Z')),
  p.n(yellow, C(88, 90, 3.5), C(122, 90, 3.5)),
  p.t(0.6, PA('M56 62 Q84 72 116 62')),
]);
def('cactus_pot', 120, 208, (p) => [ // サボテンの鉢（てっぺんに花）
  tube(p, 'M46 104 H28 V72', 16, green), tube(p, 'M74 118 H94 V84', 16, green),
  p.f(green, R(44, 28, 32, 122, 16)),
  p.lc(greenD, 0.6, LN(60, 42, 60, 138), LN(50, 60, 46, 56), LN(70, 80, 74, 76), LN(50, 100, 46, 96), LN(70, 126, 74, 122), LN(28, 80, 24, 76), LN(94, 94, 98, 90)),
  p.f(pink, C(60, 20, 10)), p.n(yellow, C(60, 20, 4)),
  p.f(terra, PA('M30 152 H90 L82 205 H38Z')),
  p.f(terra, R(24, 140, 72, 17, 5)),
]);
def('wanted_poster', 130, 172, (p) => { // 手配書（似顔絵は、帽子だけ。壁）
  const box = R(26, 44, 78, 72, 2);
  return [
    p.f(cream, PA('M6 6 H124 V160 L112 166 L98 158 L82 166 L64 158 L46 166 L30 158 L16 166 L6 160Z')),
    p.n(black, R(26, 22, 78, 12, 2)),
    p.n(straw, box),
    clipIn(box, [p.n(white, C(65, 100, 22)), p.n(INK, C(57, 98, 3), C(73, 98, 3))]),
    p.fw(0.7, woodD, PA('M47 84 Q47 56 65 56 Q83 56 83 84Z')), p.fw(0.7, woodD, E(65, 84, 32, 7)),
    p.t(0.7, box),
    p.n(red, R(30, 126, 70, 9, 2)), p.n(black, R(44, 142, 42, 7, 2)),
    p.f(metal, C(65, 12, 4.5)),
  ];
});
def('bean_can_tower', 182, 156, (p) => { // 三角に積んだ豆の缶
  const can = (x, y) => [p.f(metal, R(x, y, 50, 46, 5)), p.n(red, R(x + 2.5, y + 10, 45, 26)), p.n(cream, E(x + 25, y + 23, 13, 9)), p.n(orange, E(x + 21, y + 22, 4.5, 3, -20), E(x + 29, y + 24, 4.5, 3, 20)), p.t(0.6, LN(x, y + 10, x + 50, y + 10), LN(x, y + 36, x + 50, y + 36))];
  return [can(13, 107), can(66, 107), can(119, 107), can(40, 61), can(92, 61), can(66, 15)];
});
def('horseshoe_wall', 130, 130, (p) => [ // 蹄鉄の飾り（壁）
  tube(p, 'M32 26 V68 A33 33 0 0 0 98 68 V26', 22, metal),
  p.n(INK, C(32, 38, 3.5), C(32, 62, 3.5), C(98, 38, 3.5), C(98, 62, 3.5), C(42, 90, 3.5), C(88, 90, 3.5), C(65, 101, 3.5)),
  p.fw(0.7, yellow, star(65, 56, 14)),
]);

// 折れ線（色を持たない図形）
function PL0(...pts) { return `<polyline points="${pts.join(' ')}"/>`; }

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
