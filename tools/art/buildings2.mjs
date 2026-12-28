// 追加の店（追加仕様08の P2-2・P2-3、14軒）の絵を作る: art_src/building/shop_{id}.svg → assets/building/shop_{id}.png
// 使い方: node tools/art/buildings2.mjs [id ...]   （id を省くと、このファイルにある14軒ぜんぶ）
// 絵柄は前からある店の絵（shop_niku.png など）に合わせる: 512×512、正面から見た図、太い黒の輪郭線、くすんだ平塗り、
//   板壁に横の線、黄色い窓（#ffd74a。街の画面が、この黄色を夜の明かりとして見分ける）、下端は絵の下、左右は中央。
// 「何を売る店か」は、絵の看板と、店先や屋根の上の物で見せる（字は使わない）。
// このファイルで定義した id しか書き出さないので、前からある店の絵は変わらない。
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pen, rng, mix, R, C, E, PG, PL, PA, LN, G, TR, tube, star, clipIn, svgDoc, renderSheet } from './lib.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
const TMP = process.env.BLD_TMP || '/private/tmp/claude-501/-Users-yutotakemori/9683196e-1137-441b-b899-b6b060f5efc4/scratchpad/p2art/sheet';
const OLD = ['ame', 'dagashi', 'gofuku', 'niku', 'sakana', 'sakaya', 'shokudo', 'shugei', 'tokoya', 'yaoya']; // 前からある絵（書き出さない）
const S = 512;

// ---- ペン（P = 建物の輪郭、Q = 小さい物、M = 看板の絵） ----
const P = pen({ sw: 4.6 }), Q = pen({ sw: 3.2 }), M = pen({ sw: 3.2 });

// ---- 色 ----
const WIN = '#ffd74a'; // 窓の黄色（変えないこと）
const WOOD = '#8a6f5a', WOODD = '#6a5444', WOODL = '#b08a5c', OPEN = '#5a5048';
const CREAM = '#efe6d2', WHITE = '#f4f1e8', GLASS = '#dfeaea', METAL = '#b9c0c6', STONE = '#9a958a';
const RED = '#b8483e', BLUE = '#4f86b8', SKY = '#a9cddc', GREEN = '#6f9a62', LEAF = '#5f8a52', NAVY = '#2f3a5c';
const ORANGE = '#d9823c', FRIED = '#d8a04a', HONEY = '#d6a03c', BRASS = '#c9a24a', PINK = '#e3a0a8';

// ================= 建物の形 =================
// 板壁の横線（shape の内側だけ）。1段おきに、板のつぎ目の縦線
function planks(shape, x0, x1, y0, y1, step = 27, seed = 1) {
  const r = rng(seed), a = [];
  let i = 0;
  for (let y = y0; y < y1; y += step, i++) {
    a.push(LN(x0, y, x1, y));
    if (i % 2 === 0) { const jx = x0 + (x1 - x0) * (0.12 + 0.76 * r()); a.push(LN(jx, y, jx, y + step)); }
  }
  return clipIn(shape, P.t(0.42, a));
}
// 切妻（正面に三角の壁。肉屋・床屋と同じ形）。壁は x=76〜436、y=250〜496。看板は y=186〜272、店先は y=310 から下
function gable({ wall, roof, base = STONE, seed = 1, step = 27 }) {
  const shape = PG(76, 496, 76, 250, 256, 106, 436, 250, 436, 496);
  const lines = [];
  for (const t of [1 / 3, 2 / 3]) for (const k of [-1, 1]) lines.push(LN(256 + k * 9, 10 + 98 * t, 256 + k * (222 - 28 * t), 240 + 24 * t));
  return [
    P.f(wall, shape), planks(shape, 76, 436, 118, 490, step, seed),
    P.f(base, R(70, 482, 372, 18, 2)),
    P.f(roof, PG(256, 10, 478, 240, 450, 264, 256, 108, 62, 264, 34, 240)),
    P.t(0.5, lines),
    P.f(mix(roof, '#1d1826', 0.25), R(247, 7, 18, 106, 5)),
  ];
}
// 平入り（八百屋と同じ形。屋根が正面に大きく見える）。壁は x=50〜462、y=214〜496。看板は屋根の下端に重ねる
function eave({ wall, roof, base = STONE, seed = 1, kind = 'board' }) {
  const shape = R(50, 214, 412, 282);
  const rs = PG(74, 62, 438, 62, 496, 216, 16, 216), lines = [];
  const dark = mix(roof, '#1d1826', 0.25);
  if (kind === 'tile') { // 瓦: 横3段と縦線
    for (const t of [0.34, 0.67]) lines.push(LN(74 - 58 * t, 62 + 154 * t, 438 + 58 * t, 62 + 154 * t));
    for (let i = 1; i < 14; i++) lines.push(LN(74 + 364 * i / 14, 62, 16 + 480 * i / 14, 216));
  } else if (kind === 'thatch') { // かやぶき: 短い線をちらす
    const r = rng(seed * 7);
    for (let i = 0; i < 46; i++) { const t = 0.08 + r() * 0.84, u = 0.04 + r() * 0.92, x = 74 - 58 * t + (364 + 116 * t) * u, y = 62 + 154 * t; lines.push(LN(x, y, x + (u - 0.5) * 8, y + 17)); }
  } else for (let i = 1; i < 9; i++) lines.push(LN(74 + 364 * i / 9, 62, 16 + 480 * i / 9, 216));
  return [
    P.f(wall, shape), planks(shape, 50, 462, 240, 490, 27, seed),
    P.f(base, R(44, 482, 424, 18, 2)),
    P.f(roof, rs), clipIn(rs, P.t(0.5, lines)), P.l(rs),
    P.f(dark, R(66, 50, 380, 18, kind === 'thatch' ? 9 : 4)),
    P.f(dark, R(10, 208, 492, 15, 4)),
  ];
}
// 看板建築（正面が四角い壁。2階建て）。壁は x=64〜448、y=100〜496。屋根の上（y<82）に目印を立てる
function flat({ wall, trim, base = STONE, seed = 1, plank = true, brick = false }) {
  const shape = R(64, 100, 384, 396);
  const a = [];
  if (brick) { const r = rng(seed); for (let i = 0; i < 30; i++) { const x = 76 + r() * 330, y = 112 + Math.floor(r() * 26) * 14; a.push(R(x, y, 24, 9, 1)); } }
  return [
    P.f(wall, shape),
    plank ? planks(shape, 64, 448, 126, 490, 27, seed) : '',
    brick ? clipIn(shape, Q.n(mix(wall, '#1d1826', 0.16), a)) : '',
    P.f(base, R(58, 482, 396, 18, 2)),
    P.f(trim, R(64, 232, 384, 14)),
    P.f(trim, R(50, 80, 412, 26, 4)),
    P.t(0.5, LN(56, 93, 456, 93)),
  ];
}

// ================= 店先の部品 =================
// 黄色い窓（cols×rows に仕切る）
function win(x, y, w, h, cols = 2, rows = 1, frame = WOODD, sill = true) {
  const a = [];
  for (let i = 1; i < cols; i++) a.push(LN(x + w * i / cols, y, x + w * i / cols, y + h));
  for (let i = 1; i < rows; i++) a.push(LN(x, y + h * i / rows, x + w, y + h * i / rows));
  return [P.f(frame, R(x - 7, y - 7, w + 14, h + 14, 2)), Q.f(WIN, R(x, y, w, h)), Q.l(a), sill ? P.f(frame, R(x - 13, y + h + 5, w + 26, 11, 2)) : ''];
}
// 開いた入口（暗い）
const opening = (x, y, w, frame = WOODD) => [P.f(frame, R(x - 9, y - 9, w + 18, 496 - y + 9)), Q.f(OPEN, R(x, y, w, 496 - y))];
// 木の扉（上にガラス）
function door(x, y, w, c = WOOD, frame = WOODD) {
  const h = 496 - y;
  return [
    P.f(frame, R(x - 8, y - 8, w + 16, h + 8)), Q.f(c, R(x, y, w, h)),
    Q.f(WIN, R(x + w * 0.18, y + h * 0.09, w * 0.64, h * 0.4)), Q.t(0.7, LN(x + w / 2, y + h * 0.09, x + w / 2, y + h * 0.49)),
    Q.t(0.7, R(x + w * 0.18, y + h * 0.58, w * 0.64, h * 0.32)),
    Q.f(BRASS, C(x + w * 0.86, y + h * 0.54, 4.5)),
  ];
}
// のれん（n 枚。mark は1枚ごとの模様を描く関数）
function noren(x, y, w, h, c, n = 3, mark = null) {
  const pw = w / n, a = [];
  for (let i = 0; i < n; i++) a.push(Q.f(c, PG(x + i * pw + 1, y, x + (i + 1) * pw - 1, y, x + (i + 1) * pw - 1, y + h, x + i * pw + 1, y + h - (i % 2 ? 0 : 5))), mark ? mark(x + (i + 0.5) * pw, y + h * 0.52) : '');
  return [a, P.f(WOODD, R(x - 10, y - 8, w + 20, 9, 4))];
}
// ひさし。stripe に色を渡すと、しま模様
function awning(x0, x1, y, h, c, stripe = null, n = 9) {
  const shape = PG(x0 + 18, y, x1 - 18, y, x1, y + h, x0, y + h), a = [], l = [];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, top = (t) => x0 + 18 + (x1 - x0 - 36) * t, bot = (t) => x0 + (x1 - x0) * t;
    if (stripe && i % 2) a.push(PG(top(t0), y, top(t1), y, bot(t1), y + h, bot(t0), y + h));
    if (i) l.push(LN(top(t0), y, bot(t0), y + h));
  }
  return [P.f(c, shape), stripe ? clipIn(shape, Q.n(stripe, a)) : '', clipIn(shape, P.t(0.42, l)), P.l(shape)];
}
// しま模様の、波形のふち（ひさしの下）
function valance(x0, x1, y, c, stripe, n = 9) {
  const w = (x1 - x0) / n, a = [];
  for (let i = 0; i < n; i++) a.push(Q.f(i % 2 ? stripe : c, PA(`M${x0 + i * w} ${y}H${x0 + (i + 1) * w}V${y + 8}Q${x0 + (i + 0.5) * w} ${y + 22} ${x0 + i * w} ${y + 8}Z`)));
  return a;
}
// 額に入った看板の板
const board = (x, y, w, h, bg = CREAM, frame = WOODD) => [P.f(frame, R(x - 8, y - 8, w + 16, h + 16, 3)), Q.f(bg, R(x, y, w, h, 2))];
// 木の板だけの看板
const plank1 = (x, y, w, h, c = '#c9a878') => [P.f(c, R(x, y, w, h, 4)), Q.t(0.5, LN(x + 10, y + h * 0.3, x + w * 0.4, y + h * 0.3), LN(x + w * 0.55, y + h * 0.74, x + w - 12, y + h * 0.74))];
// 木箱（中身は fill の丸）。y は下端
function crate(x, y, w, h, fill, k = 3, c = WOODL) {
  const a = [], r = w / (k * 2 + 0.5);
  for (let i = 0; i < k - 1; i++) a.push(C(x + r * 2.25 + i * r * 2, y - h - r * 0.95, r));
  for (let i = 0; i < k; i++) a.push(C(x + r * 1.25 + i * r * 2, y - h - r * 0.1, r));
  return [Q.f(fill, a), P.f(c, R(x, y - h, w, h, 2)), Q.t(0.6, LN(x, y - h * 0.5, x + w, y - h * 0.5)), Q.n(WOODD, R(x + w * 0.36, y - h * 0.84, w * 0.28, 6, 3))];
}
// 台（脚つき）。y は天板の上
const table = (x, y, w, c = WOOD) => [P.f(WOODD, R(x + 8, y + 8, 9, 500 - y - 8), R(x + w - 17, y + 8, 9, 500 - y - 8)), P.f(c, R(x, y, w, 12, 3))];
// 屋根の上の目印を支える足
const posts = (x0, x1, y) => P.f('#6a6470', R(x0, y, 8, 82 - y), R(x1 - 8, y, 8, 82 - y));

// ================= 看板の絵（まんなかが原点。大きさは およそ ±45） =================
const at = (x, y, s, inner, rot = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${rot})">${[inner].flat(9).join('')}</g>`;
const steam = (x, y, c = '#8a8a90') => M.lc(c, 0.9, PA(`M${x - 9} ${y}q-7 -9 0 -17q7 -8 0 -16`), PA(`M${x + 9} ${y}q-7 -9 0 -17q7 -8 0 -16`));
const mBulb = () => [
  M.lc(BRASS, 1, LN(-42, -12, -32, -12), LN(42, -12, 32, -12), LN(-32, -40, -25, -33), LN(32, -40, 25, -33), LN(0, -52, 0, -42)),
  M.u('#f7eba8', C(0, -10, 23), PG(-13, 6, 13, 6, 10, 20, -10, 20)),
  M.lc(ORANGE, 0.8, PL(-7, 12, -4, -4, 0, 6, 4, -4, 7, 12)),
  M.f('#8f96a0', R(-11, 18, 22, 15, 3)), M.t(0.6, LN(-11, 25, 11, 25)),
];
const mFlash = () => [ // 懐中電灯（右を照らす）
  M.n('#f7eba8', PG(30, -16, 96, -44, 96, 44, 30, 16)),
  M.f('#55657a', R(-52, -11, 58, 22, 5)), M.f('#7c8a9c', PG(4, -12, 24, -22, 24, 22, 4, 12)),
  M.f('#f2e08a', R(24, -22, 8, 44, 3)), M.f(RED, R(-28, -16, 14, 7, 2)),
  M.t(0.6, LN(-40, -11, -40, 11), LN(-34, -11, -34, 11)),
];
const mCamera = () => [
  M.f('#4a4a58', R(-30, -35, 24, 14, 3)), M.f(CREAM, R(14, -32, 20, 11, 2)),
  M.f('#55556a', R(-44, -24, 88, 56, 8)), M.n('#8a8a98', R(-42.4, -10, 84.8, 7)),
  M.f('#d8d4c8', C(0, 6, 22)), M.f('#33405c', C(0, 6, 14)), M.n(SKY, C(-5, 1, 4.5)),
  M.f(RED, C(32, -14, 4)),
];
const mHorn = () => [ // 蓄音機のラッパと音の波
  M.f(BRASS, PG(-44, 12, -38, 24, 12, 32, 2, -30)),
  M.f('#dcbc66', E(8, 1, 12, 32, -10)), M.f('#8a6a30', E(9, 1, 6, 22, -10)),
  M.lc(BLUE, 1.1, PA('M30 -14 Q40 2 30 18'), PA('M42 -24 Q58 2 42 28'), PA('M55 -33 Q76 2 55 38')),
];
const mNote = (c = NAVY) => [M.f(c, E(-8, 12, 8, 6, -20)), M.lc('#1d1826', 1.1, PL(-1, 11, -1, -16, 12, -10))];
const mTofu = () => [
  M.f(BLUE, E(0, 18, 46, 13)), M.n(SKY, E(0, 16, 38, 8)),
  M.f(WHITE, PG(-28, -14, 0, -26, 28, -14, 0, -2)), M.f('#e6e2d4', PG(-28, -14, 0, -2, 0, 24, -28, 12)), M.f('#d2d0c4', PG(0, -2, 28, -14, 28, 12, 0, 24)),
];
const mLeaf = (c = LEAF) => [M.f(c, PA('M-24 0 Q0 -15 26 0 Q0 15 -24 0Z')), M.t(0.6, LN(-18, 0, 20, 0))];
const mDango = () => [ // 串だんご（三色）
  tube(M, 'M-48 32 L46 -31', 4, '#c9a878'),
  M.f('#8fae6a', C(-16, 11, 15)), M.f(WHITE, C(8, -5, 15)), M.f(PINK, C(31, -21, 15)),
];
const mTea = () => [ // 湯のみ
  steam(0, -26), M.f(WOODD, E(0, 23, 30, 7)),
  M.f('#7f9a8a', PA('M-21 -18 H21 L17 16 Q17 22 10 22 H-10 Q-17 22 -17 16Z')), M.f('#9a8f4a', E(0, -18, 21, 6)),
  M.lc(WHITE, 0.9, LN(-13, 0, 13, 0)),
];
const mCoffee = () => [ // コーヒーカップ
  steam(-2, -22), tube(M, 'M26 -6 Q46 -8 42 6 Q38 17 20 12', 5, WHITE),
  M.f('#c9b08a', E(0, 25, 40, 8)),
  M.f(WHITE, PA('M-27 -13 H27 Q27 24 0 24 Q-27 24 -27 -13Z')), M.f('#6a4632', E(0, -13, 27, 7)),
  M.lc(RED, 1, LN(-22, 3, 22, 3)),
];
const mMilk = () => [ // 牛乳びん
  M.f(WHITE, PA('M-10 -38 H10 V-24 Q21 -16 21 -2 V34 Q21 41 14 41 H-14 Q-21 41 -21 34 V-2 Q-21 -16 -10 -24Z')),
  M.n(BLUE, R(-19.4, 2, 38.8, 18)), M.n(WHITE, C(0, 11, 5.5)),
  M.f(BLUE, R(-12, -46, 24, 10, 3)),
];
const mCrystal = (c = BLUE, k = 1.5) => { // 氷の結晶
  const a = [];
  for (let i = 0; i < 6; i++) { const t = i * Math.PI / 3, cx = Math.sin(t), cy = -Math.cos(t), px = cy, py = -cx; a.push(LN(0, 0, cx * 34, cy * 34), LN(cx * 20, cy * 20, cx * 30 + px * 9, cy * 30 + py * 9), LN(cx * 20, cy * 20, cx * 30 - px * 9, cy * 30 - py * 9)); }
  return [M.lc(c, k, a), M.n(c, C(0, 0, 5))];
};
const mKaki = (c = ORANGE) => [M.f(c, PA('M0 -19 Q19 -15 16 7 Q11 25 0 25 Q-11 25 -16 7 Q-19 -15 0 -19Z')), M.f(WOODD, PG(-9, -19, 0, -24, 9, -19, 0, -13)), M.lc('#f0b070', 0.8, PA('M-8 -4 Q-10 6 -5 14'))];
const mKakigori = () => [ // かき氷
  M.u(WHITE, C(0, -14, 20), C(-14, -2, 14), C(14, -2, 14)), M.n(RED, PA('M-15 -22 Q0 -38 15 -22 Q10 -12 4 -16 Q0 -6 -5 -16 Q-10 -10 -15 -22Z')),
  M.f(SKY, PA('M-30 2 H30 Q26 24 8 26 V34 H16 V39 H-16 V34 H-8 V26 Q-26 24 -30 2Z')),
];
const mCroquette = () => [
  M.f(FRIED, E(0, 0, 42, 27, -8)), M.n('#b97f30', C(-18, -6, 3), C(-4, 8, 3), C(10, -10, 3), C(22, 4, 3), C(-24, 8, 2.5), C(4, -2, 2.5)),
  M.lc('#f0cc80', 0.9, PA('M-28 -10 Q-12 -22 6 -21')),
];
const mDrum = () => [ // 骨つき肉
  tube(M, 'M14 10 L36 26', 6, CREAM), M.f(CREAM, C(38, 22, 6), C(33, 30, 6)),
  M.f('#b56a48', E(-8, -4, 30, 21, 28)), M.lc('#d99a70', 0.9, PA('M-26 -10 Q-18 -22 -4 -22')),
];
const mApple = (c = '#c8463c') => [
  M.lc('#1d1826', 1.2, PA('M0 -18 Q2 -28 8 -31')), M.f(LEAF, PA('M4 -26 Q16 -38 28 -28 Q16 -20 4 -26Z')),
  M.u(c, C(-10, 3, 22), C(10, 3, 22)), M.n(mix(c, '#ffffff', 0.45), E(-16, -6, 5, 9, 20)),
];
const mHoney = () => [ // はちみつの壺
  M.f(HONEY, PA('M-18 -14 Q-30 -2 -26 18 Q-24 30 -14 30 H14 Q24 30 26 18 Q30 -2 18 -14Z')),
  M.f(CREAM, PA('M-22 -26 H22 L18 -12 H-18Z')), M.lc(RED, 1, LN(-19, -14, 19, -14)),
  M.n('#f0cc6a', PA('M-10 -12 Q-10 4 -5 4 Q0 4 0 -12Z')), M.f(CREAM, R(-12, 6, 24, 13, 2)),
];
const mCan = (label = RED, w = 44, h = 56) => [ // 缶
  M.f(METAL, R(-w / 2, -h / 2, w, h, 5)), M.n(label, R(-w / 2 + 1.6, -h / 2 + 12, w - 3.2, h - 24)),
  M.n(CREAM, E(0, 0, w * 0.26, h * 0.18)), M.t(0.6, LN(-w / 2, -h / 2 + 12, w / 2, -h / 2 + 12), LN(-w / 2, h / 2 - 12, w / 2, h / 2 - 12)),
  M.f('#d3d9de', E(0, -h / 2, w / 2, 6)),
];
const mBook = (c = '#4a6ea0') => [ // 開いた本
  M.f(c, PG(-46, -14, 0, -6, 46, -14, 46, 24, 0, 32, -46, 24)),
  M.f(CREAM, PG(-40, -20, 0, -10, 0, 26, -40, 16)), M.f(CREAM, PG(40, -20, 0, -10, 0, 26, 40, 16)),
  M.t(0.55, LN(-32, -8, -8, -2), LN(-32, 1, -8, 7), LN(-32, 10, -8, 16), LN(32, -8, 8, -2), LN(32, 1, 8, 7)),
  M.f(RED, PG(22, 8, 30, 6, 30, 30, 26, 25, 22, 32)),
];
// 立てた小さな本（背表紙）
const spines = (x, y, cols, w = 11, h = 34) => cols.map((c, i) => Q.fw(0.8, c, R(x + i * w, y - h + (i % 3) * 3, w, h - (i % 3) * 3, 1)));
// 牛乳びんの小さいもの（下端が y）
const bottle = (x, y, s = 0.5, cap = BLUE) => at(x, y - 41 * s, s, [M.f(WHITE, PA('M-10 -38 H10 V-24 Q21 -16 21 -2 V34 Q21 41 14 41 H-14 Q-21 41 -21 34 V-2 Q-21 -16 -10 -24Z')), M.f(cap, R(-12, -46, 24, 10, 3))]);
const can = (x, y, s, label) => at(x, y - 28 * s, s, mCan(label));

// ================= 14軒 =================
const D = {};

// ---- 電気屋: 屋根の上に大きな電球、看板に懐中電灯 ----
D.denki = () => [
  at(256, 50, 1.5, mBulb()),
  flat({ wall: '#d6cdbc', trim: '#3d4f78', seed: 3 }),
  board(124, 126, 264, 88, '#f2ecd8', '#3d4f78'), at(232, 170, 0.92, mFlash()),
  awning(56, 456, 252, 40, '#3d4f78', '#e2c263', 11),
  // 飾り窓（電球と懐中電灯がならぶ）
  win(92, 322, 166, 104, 1, 1), Q.f(WOODL, R(92, 404, 166, 8)),
  at(124, 388, 0.42, mBulb()), at(170, 388, 0.42, mBulb()),
  at(222, 392, 0.34, mFlash(), -90),
  P.f('#3d4f78', R(84, 440, 182, 42)), Q.t(0.6, LN(175, 440, 175, 482)),
  door(300, 322, 92, '#7a8aa0', '#3d4f78'),
  // 軒先の裸電球
  Q.l(LN(420, 292, 420, 318)), at(420, 338, 0.5, [M.u('#f7eba8', C(0, 0, 18)), M.f('#8f96a0', R(-9, -26, 18, 12, 2))]),
];

// ---- 写真館: 洋風の白い壁、カメラの看板、三脚の写真機、飾り窓に写真 ----
const photo = (x, y, w, h, c) => [Q.f(WOODD, R(x, y, w, h, 2)), Q.fw(0.7, c, R(x + 5, y + 5, w - 10, h - 10)), Q.n('#55556a', C(x + w / 2, y + h * 0.42, w * 0.15), PA(`M${x + w * 0.24} ${y + h - 5}Q${x + w / 2} ${y + h * 0.4} ${x + w * 0.76} ${y + h - 5}Z`))];
D.shashin = () => [
  gable({ wall: '#e4dac6', roof: '#5c5870', seed: 5 }),
  P.f('#5c5870', R(70, 286, 372, 14, 3)),
  board(162, 184, 188, 90, '#f2ecd8', '#5c5870'), at(256, 232, 0.92, mCamera()),
  // 飾り窓（額に入った写真）
  P.f('#5c5870', R(90, 316, 166, 120, 3)), Q.f(GLASS, R(98, 324, 150, 104)),
  photo(106, 334, 42, 54, '#e8dcc0'), photo(154, 344, 38, 46, '#d9c8b0'), photo(198, 332, 42, 56, '#e8dcc0'),
  Q.f(WOODL, R(98, 398, 150, 9)), Q.n(WIN, R(100, 409, 146, 17)),
  P.f('#5c5870', R(84, 440, 178, 42)),
  // 扉（丸いガラス）
  P.f('#5c5870', R(288, 314, 96, 182)), Q.f('#8a6f5a', R(296, 322, 80, 174)), Q.f(WIN, E(336, 376, 22, 32)), Q.f(BRASS, C(366, 430, 4.5)),
  Q.t(0.7, R(308, 438, 56, 44)),
  // 三脚の写真機
  P.t(0.9, LN(444, 392, 420, 504), LN(444, 392, 472, 504), LN(444, 392, 446, 504)),
  P.f('#3d3a44', PA('M446 352 Q486 356 492 404 Q474 392 456 396Z')),
  P.f('#8a5c40', R(416, 350, 50, 44, 4)), Q.f('#d8d4c8', C(418, 372, 13)), Q.f('#33405c', C(418, 372, 7)),
];

// ---- 楽器屋: ラッパと音の波の看板、店先に蓄音機、音符 ----
D.gakki = () => [
  gable({ wall: '#d3c8bc', roof: '#7a3f52', seed: 7 }),
  board(160, 186, 192, 86), at(244, 230, 0.95, mHorn()),
  awning(60, 452, 280, 34, '#7a3f52'),
  // 飾り窓（太鼓とギター）
  win(202, 330, 96, 100, 1, 1),
  Q.f('#b56a48', E(250, 398, 22, 26)), Q.f('#3d3a44', C(250, 396, 7)), Q.f(WOODD, R(246, 336, 8, 40, 2)),
  door(328, 322, 84),
  // 蓄音機（台の上の箱と、大きな金色のラッパ）
  table(84, 440, 104),
  P.f('#8a5c40', R(96, 400, 80, 40, 4)), Q.f('#3d3a44', E(136, 400, 30, 7)), Q.f(BRASS, C(184, 420, 5)),
  tube(P, 'M150 396 Q156 370 136 356', 7, BRASS),
  P.f(BRASS, PG(142, 366, 128, 350, 74, 330, 110, 284)), P.f('#dcbc66', E(92, 307, 15, 31, -34)), Q.f('#8a6a30', E(93, 308, 8, 21, -34)),
  at(50, 296, 0.7, mNote()), at(36, 348, 0.55, mNote('#7a3f52')),
];

// ---- 豆腐屋: 瓦屋根、白いのれん、水おけに白い豆腐、油あげの台 ----
const block = (x, y, w = 34, h = 20) => [Q.f(WHITE, PG(x, y, x + w, y, x + w + 8, y - 9, x + 8, y - 9)), Q.f('#e6e2d4', R(x, y, w, h)), Q.f('#d2d0c4', PG(x + w, y, x + w + 8, y - 9, x + w + 8, y + h - 9, x + w, y + h))];
D.tofu = () => [
  eave({ wall: '#d8d2c4', roof: '#6b7078', kind: 'tile', seed: 9 }),
  plank1(150, 160, 212, 92), at(256, 204, 1.05, mTofu()),
  // 入口と白いのれん（四角い豆腐の印）
  opening(286, 300, 140),
  noren(286, 300, 140, 74, WHITE, 3, (x, y) => Q.fw(0.8, NAVY, R(x - 11, y - 11, 22, 22, 2))),
  win(76, 286, 150, 60, 3, 1),
  // 水おけ（水の中に豆腐）
  P.f(WOODL, PG(60, 404, 256, 404, 246, 500, 70, 500)),
  Q.t(0.55, LN(100, 404, 104, 500), LN(140, 404, 142, 500), LN(180, 404, 178, 500), LN(218, 404, 214, 500)),
  P.f(WOODD, R(62, 430, 192, 9), R(66, 474, 184, 9)),
  P.f(SKY, E(158, 404, 98, 20)),
  block(90, 388), block(146, 380), block(196, 392, 30, 18), block(126, 402, 30, 14),
  // 油あげの台
  table(380, 440, 96), Q.f('#c9b08a', PG(384, 440, 472, 440, 462, 426, 394, 426)),
  Q.f(FRIED, R(396, 414, 34, 16, 4), R(424, 420, 36, 15, 4), R(408, 402, 36, 15, 4)), Q.lc('#b97f30', 0.8, LN(404, 421, 422, 421), LN(416, 409, 436, 409)),
];

// ---- だんご屋: 串だんごの看板、笹の葉、だんごの のぼり ----
D.dango = () => [
  gable({ wall: '#d6ccb8', roof: '#6f8f4e', seed: 11 }),
  board(160, 186, 192, 86), at(250, 232, 0.95, mDango()),
  at(326, 252, 0.7, mLeaf(), -30), at(184, 206, 0.7, mLeaf(), 150),
  awning(60, 452, 280, 34, '#8a6f5a'),
  // 入口と緑ののれん（だんごの印）
  opening(274, 322, 132),
  noren(274, 322, 132, 66, '#4f6f48', 3, (x, y) => Q.fw(0.8, WHITE, C(x, y, 9))),
  win(100, 326, 130, 58, 2, 1),
  // 店先の台（笹だんごと、皿の串だんご）
  table(88, 428, 166), P.f(RED, R(84, 424, 174, 12, 3)),
  ...[104, 134, 164].map((x) => [Q.f('#6f9a52', PA(`M${x} 424 Q${x - 4} 398 ${x + 13} 392 Q${x + 30} 398 ${x + 26} 424Z`)), Q.lc('#d8c890', 0.9, LN(x + 2, 410, x + 24, 410)), Q.t(0.5, LN(x + 13, 392, x + 13, 384))]),
  Q.f(WHITE, E(222, 420, 30, 7)), at(222, 408, 0.42, mDango(), 20),
  // のぼり
  P.f('#6a6470', R(452, 268, 6, 236)), P.f(WHITE, R(458, 274, 44, 128)), Q.f(PINK, C(480, 300, 13)), Q.f(WHITE, C(480, 334, 13)), Q.f('#8fae6a', C(480, 368, 13)),
  Q.t(0.9, LN(480, 286, 480, 392)),
];

// ---- 茶屋: かやぶき屋根、湯のみの看板、赤い野点傘と縁台 ----
D.teahouse = () => [
  eave({ wall: '#d8ccb4', roof: '#a88a52', kind: 'thatch', seed: 13 }),
  plank1(150, 160, 212, 92), at(256, 208, 1.1, mTea()),
  opening(84, 300, 128),
  noren(84, 300, 128, 70, '#8a4a3c', 3),
  win(250, 300, 70, 78, 2, 2),
  // 縁台（赤い布）と盆
  P.f(WOODD, R(306, 462, 10, 42), R(474, 462, 10, 42)), P.f(WOOD, R(292, 450, 204, 14, 3)),
  P.f(RED, PG(318, 446, 470, 446, 470, 472, 318, 472)), Q.lc('#8f372f', 1, LN(318, 464, 470, 464)),
  Q.f(WOODD, R(336, 436, 76, 9, 3)), Q.f('#7f9a8a', R(346, 416, 20, 21, 4)), Q.f(WHITE, E(390, 432, 18, 5)), Q.f(WHITE, C(382, 426, 6), C(392, 424, 6), C(400, 427, 6)),
  // 野点傘
  P.f(WOODD, R(434, 268, 7, 182)),
  P.f('#c0463c', PG(438, 244, 508, 300, 368, 300)), P.t(0.6, LN(438, 244, 404, 300), LN(438, 244, 438, 300), LN(438, 244, 472, 300)),
  P.f('#8f372f', R(366, 298, 144, 9, 4)), P.f(BRASS, C(438, 242, 5)),
];

// ---- 喫茶店: れんがの壁、屋根の上に大きなコーヒーカップ、しま模様のひさし ----
D.cafe = () => [
  posts(226, 286, 70),
  at(254, 48, 1.3, mCoffee()),
  flat({ wall: '#a8765e', trim: '#efe6d2', plank: false, brick: true, seed: 15 }),
  ...[112, 314].map((x) => [P.f(CREAM, PA(`M${x - 8} 222V152Q${x - 8} 114 ${x + 43} 114Q${x + 94} 114 ${x + 94} 152V222Z`)), Q.f(WIN, PA(`M${x} 214V152Q${x} 122 ${x + 43} 122Q${x + 86} 122 ${x + 86} 152V214Z`)), Q.l(LN(x + 43, 122, x + 43, 214), LN(x, 168, x + 86, 168))]),
  Q.f(CREAM, C(256, 170, 30)), at(256, 172, 0.5, mCoffee()),
  awning(50, 462, 250, 44, '#b8483e', CREAM, 11), valance(50, 462, 294, '#b8483e', CREAM, 11),
  win(92, 334, 160, 96, 2, 1, '#6a4632'),
  P.f('#6a4632', R(84, 444, 176, 38)),
  door(298, 330, 92, '#6f8a6a', '#6a4632'),
  // 立て看板（カップの絵）と鉢植え
  P.f(WOODD, PG(412, 504, 420, 412, 472, 412, 480, 504)), Q.f('#3d4a44', R(424, 420, 44, 56, 2)), at(446, 448, 0.36, mCoffee()),
  P.f('#b5694a', PG(52, 504, 46, 468, 86, 468, 80, 504)), P.u(LEAF, C(56, 452, 14), C(76, 450, 14), C(66, 436, 14)),
];

// ---- 牛乳屋: 白い壁と水色の屋根、牛乳びんの看板、びんの箱、牛乳缶 ----
D.milk_shop = () => [
  gable({ wall: '#efeadc', roof: '#6fa3c4', seed: 17 }),
  board(160, 184, 192, 90, '#dbeaf0', '#4f86b8'), at(232, 230, 0.86, mMilk()),
  // コップの牛乳
  at(292, 238, 0.86, [M.f(GLASS, PG(-17, -22, 17, -22, 13, 26, -13, 26)), M.n(WHITE, PG(-15.4, -10, 15.4, -10, 12, 24.4, -12, 24.4)), M.t(0.6, LN(-16, -10, 16, -10))]),
  awning(60, 452, 280, 36, WHITE, '#8fbcd6', 11),
  win(100, 332, 120, 66, 2, 1, '#4f86b8'),
  door(264, 324, 88, WHITE, '#4f86b8'),
  // びんの箱（2段）
  ...[0, 1, 2, 3].map((i) => bottle(96 + i * 34, 452, 0.56)),
  P.f('#8fbcd6', R(74, 428, 146, 36, 3)), Q.t(0.6, LN(74, 446, 220, 446)), Q.n(WHITE, R(126, 434, 42, 7, 3)),
  P.f(WOODL, R(68, 464, 158, 38, 3)), Q.t(0.6, LN(68, 483, 226, 483)),
  // 牛乳缶
  P.f(METAL, PA('M384 500 V414 Q384 396 398 390 V372 H442 V390 Q456 396 456 414 V500Z')), P.f('#d3d9de', R(392, 362, 56, 12, 5)),
  Q.t(0.6, LN(384, 420, 456, 420), LN(384, 484, 456, 484)), tube(Q, 'M384 432 Q366 446 384 462', 5, METAL), tube(Q, 'M456 432 Q474 446 456 462', 5, METAL),
  Q.n(BLUE, R(398, 440, 44, 26, 3)), Q.n(WHITE, C(420, 453, 7)),
];

// ---- 氷屋: 青い屋根、かき氷の看板、氷の結晶の旗、氷のかたまり、ラムネ ----
D.koori = () => [
  eave({ wall: '#d5d8d2', roof: '#3f6f9c', seed: 19 }),
  board(152, 160, 208, 92, '#eef4f4', '#3f6f9c'), at(256, 208, 1.1, mKakigori()),
  opening(280, 300, 140),
  noren(280, 300, 140, 60, '#3f6f9c', 3, (x, y) => at(x, y, 0.36, mCrystal(WHITE, 2.4))),
  // 氷の旗（白地に結晶、下に青い波）
  P.f(WOODD, R(74, 250, 112, 8, 4)),
  P.f(WHITE, R(84, 256, 92, 126)), Q.n(BLUE, PA('M85.6 356 q11.5 -12 23 0 t23 0 t23 0 t21 0 V380.4 H85.6Z')), at(130, 304, 1.1, mCrystal(RED, 1.7)),
  // 氷のかたまり（台の上）とのこぎり
  table(62, 452, 150),
  P.f('#cfe6ee', PG(84, 452, 84, 404, 104, 388, 196, 388, 196, 436, 176, 452)), Q.t(0.7, LN(84, 404, 176, 404), LN(176, 404, 176, 452), LN(176, 404, 196, 388)),
  Q.lc(WHITE, 1.2, LN(98, 416, 98, 440), LN(112, 414, 112, 428)),
  // ラムネのおけ
  ...[0, 1, 2].map((i) => [Q.f('#8fc4c0', R(398 + i * 24, 420, 16, 44, 6)), Q.f('#5f8fa6', R(400 + i * 24, 412, 12, 10, 3))]),
  P.f(WOODL, PG(380, 452, 486, 452, 478, 502, 388, 502)), P.f(WOODD, R(382, 468, 102, 8)), Q.n(WHITE, PG(388, 452, 402, 444, 414, 452), PG(440, 452, 452, 443, 468, 452)),
];

// ---- 乾物屋: こげ茶の屋根、軒先につるした干し柿、梅干しの壺、干し肉 ----
D.kanbutsu = () => [
  eave({ wall: '#cfc2a8', roof: '#5e4636', seed: 21 }),
  plank1(150, 160, 212, 92), at(222, 206, 1.25, mKaki()), at(286, 210, 1.05, mKaki('#c9702c')),
  opening(296, 316, 122),
  win(84, 372, 124, 52, 3, 1),
  // 軒先のさおと、つるした干し柿（5本）・干し肉（右）
  ...[76, 118, 160, 202, 244].map((x, i) => [Q.lc('#d8c890', 0.9, LN(x, 238, x, 340 - (i % 2) * 8)), ...[0, 1, 2].map((j) => at(x, 268 + j * 30 - (i % 2) * 8, 0.56, mKaki(j % 2 ? '#c9702c' : ORANGE)))]),
  ...[326, 362, 398].map((x, i) => [Q.lc('#d8c890', 0.9, LN(x, 238, x, 258)), Q.f(i % 2 ? '#8a4a3c' : '#9c5444', PA(`M${x - 10} 256 H${x + 10} L${x + 7} ${306 - i * 6} Q${x} ${314 - i * 6} ${x - 8} ${304 - i * 6}Z`))]),
  P.f(WOODD, R(52, 232, 408, 9, 4)),
  // 店先: 梅干しの壺と、麻のふくろ
  P.f('#8a5c40', PA('M88 502 Q70 470 84 446 H148 Q162 470 144 502Z')), P.f(CREAM, PG(80, 446, 152, 446, 146, 430, 86, 430)), Q.f('#b8483e', C(102, 430, 9), C(118, 426, 9), C(132, 431, 9)),
  P.f('#c9b08a', PA('M180 502 Q168 468 186 452 Q210 444 238 452 Q256 468 244 502Z')), Q.t(0.6, PA('M190 462 Q212 470 234 462')), Q.f('#8a7350', E(212, 452, 22, 6)),
];

// ---- 惣菜屋: 屋根の上にコロッケの看板、ガラスのケース、白いタイル ----
D.sozai = () => [
  posts(214, 298, 70),
  P.f('#c9623a', E(256, 46, 96, 42)), Q.f(CREAM, E(256, 46, 84, 32)), at(232, 46, 0.88, mCroquette()), at(302, 46, 0.6, mDrum()),
  flat({ wall: '#e6e0d2', trim: '#c9623a', seed: 23 }),
  win(100, 132, 104, 74, 2, 1), win(308, 132, 104, 74, 2, 1),
  Q.f('#c9623a', R(232, 124, 48, 92, 3)), at(256, 150, 0.4, mCroquette()), at(256, 190, 0.4, mCroquette()),
  awning(50, 462, 250, 42, '#c9623a', WHITE, 11),
  opening(304, 322, 104), noren(304, 322, 104, 54, '#c9623a', 3),
  win(96, 322, 150, 44, 3, 1, WOODD, false),
  // ガラスのケース（コロッケ・ささみ・肉）
  P.f(WOODL, R(70, 460, 210, 42, 3)), Q.t(0.6, LN(70, 480, 280, 480)),
  P.f(GLASS, PG(76, 460, 76, 404, 96, 388, 274, 388, 274, 460)), Q.t(0.7, LN(76, 404, 274, 404)),
  Q.f('#c9d2d2', R(82, 442, 186, 8)),
  Q.f(FRIED, E(106, 434, 17, 10), E(136, 436, 17, 10), E(120, 424, 17, 10)),
  Q.f('#e8c0b0', E(180, 436, 15, 7, -12), E(196, 430, 15, 7, -12)), Q.f('#8a4a3c', E(236, 434, 18, 10), E(250, 426, 14, 8)),
  Q.lc(WHITE, 1.2, LN(92, 412, 112, 394), LN(106, 414, 120, 400)),
];

// ---- 果物屋: りんごの看板、しまのひさし、りんごの箱、はちみつの壺 ----
D.fruit = () => [
  gable({ wall: '#d8cfbc', roof: '#c2933e', seed: 25 }),
  board(160, 184, 192, 90), at(256, 232, 1.2, mApple()),
  awning(56, 456, 278, 40, '#6f9a62', CREAM, 11),
  opening(280, 326, 126),
  win(104, 330, 116, 52, 2, 1),
  // りんごの箱（ななめに立てかけた箱が2つ）
  crate(62, 500, 100, 46, '#c8463c', 3), crate(168, 500, 100, 46, '#9cb84e', 3),
  crate(112, 446, 104, 42, '#c8463c', 3),
  // はちみつの壺の台
  table(372, 446, 112), at(402, 420, 0.86, mHoney()), at(452, 424, 0.72, mHoney()),
  Q.f(WOODD, R(424, 380, 5, 30, 2)), Q.f(HONEY, E(426, 380, 7, 9)),
];

// ---- 缶詰屋: 屋根の上に大きな缶、店先に積んだ缶、オイル缶 ----
D.kanzume = () => [
  at(256, 45, 1.3, [mCan(RED, 76, 56), M.f('#e2c263', star(0, 0, 12))]),
  flat({ wall: '#9fb4ae', trim: '#4f6f70', seed: 27 }),
  board(124, 124, 264, 92, '#eee8d4', '#4f6f70'),
  at(180, 172, 1.05, mCan(RED)), at(256, 172, 1.05, mCan('#4f86b8')), at(332, 172, 1.05, mCan('#6f9a62')),
  awning(56, 456, 252, 38, '#4f6f70'),
  win(232, 328, 84, 86, 2, 2),
  door(340, 324, 84, '#8a9a98', '#4f6f70'),
  // 積んだ缶（三角）
  ...[0, 1, 2].map((i) => can(92 + i * 50, 502, 0.92, [RED, '#4f86b8', '#6f9a62'][i])),
  ...[0, 1].map((i) => can(117 + i * 50, 450, 0.92, ['#e2c263', RED][i])),
  can(142, 398, 0.92, '#4f86b8'),
  // オイル缶（そそぎ口つき）
  P.f('#7c8a9c', R(444, 448, 46, 54, 5)), P.f('#7c8a9c', PG(456, 448, 462, 428, 474, 428, 480, 448)), tube(Q, 'M470 430 Q476 408 498 406', 5, '#9aa6b4'),
  Q.n('#e2c263', PA('M467 464 Q478 480 467 490 Q456 480 467 464Z')),
];

// ---- 雑貨屋: 本の看板、小物がならぶ出窓、店先の本 ----
D.zakka = () => [
  gable({ wall: '#e4dccb', roof: '#b8707e', seed: 29 }),
  board(160, 184, 192, 90), at(256, 226, 0.95, mBook()),
  // 扉（上にひさし）
  door(306, 330, 84, '#5f8a8a', WOODD), P.f('#b8707e', PG(292, 306, 404, 306, 414, 326, 282, 326)),
  // 出窓（小さな屋根つき。おはじき・ワックスの缶・本がならぶ）
  P.f(WOODD, R(78, 322, 196, 130, 3)), Q.f(WIN, R(88, 332, 176, 110)),
  Q.f(WOODL, R(88, 382, 176, 8)), Q.f(WOODL, R(88, 434, 176, 8)),
  Q.fw(0.8, '#6fa3c4', C(104, 372, 8)), Q.fw(0.8, RED, C(122, 374, 7)), Q.fw(0.8, '#8fae6a', C(113, 360, 7)), Q.fw(0.8, PINK, C(138, 373, 8)),
  Q.f(METAL, R(162, 360, 34, 22, 3)), Q.n(RED, R(163.6, 366, 30.8, 10)), Q.f('#d3d9de', E(179, 360, 17, 4)),
  spines(210, 382, ['#4a6ea0', RED, '#6f9a62', '#e2c263'], 12, 36),
  spines(96, 434, [RED, '#4a6ea0', '#8672a0'], 12, 36), Q.f('#7f9a8a', PA('M150 434 V414 Q150 404 162 404 Q174 404 174 414 V434Z')), Q.f(PINK, C(162, 400, 7)),
  Q.f(BRASS, C(204, 420, 13)), Q.n(WHITE, C(204, 420, 9)), Q.t(0.7, LN(204, 420, 204, 413), LN(204, 420, 209, 422)),
  spines(226, 434, ['#6f9a62', '#b8707e'], 12, 30),
  P.f('#b8707e', PG(84, 300, 268, 300, 284, 324, 68, 324)), P.f(WOODD, R(70, 452, 212, 12, 3)), P.f(WOODD, PG(86, 464, 266, 464, 256, 482, 96, 482)),
  // 店先の本の箱
  spines(420, 474, ['#4a6ea0', '#e2c263', RED, '#6f9a62'], 13, 40), P.f(WOODL, R(410, 468, 72, 34, 3)), Q.t(0.6, LN(410, 485, 482, 485)),
];

// ================= 書き出し =================
const args = process.argv.slice(2);
for (const id of args) if (!D[id]) throw new Error(`このファイルに絵の定義が無い: ${id}`);
const ids = args.length ? args : Object.keys(D);
for (const id of ids) if (OLD.includes(id)) throw new Error(`前からある絵は書き出さない: ${id}`);
mkdirSync(`${ROOT}/art_src/building`, { recursive: true });
const jobs = ids.map((id) => {
  const svg = `${ROOT}/art_src/building/shop_${id}.svg`;
  writeFileSync(svg, svgDoc(S, S, D[id]()));
  return { svg, out: `${ROOT}/assets/building/shop_${id}.png`, w: S, h: S };
});
console.log(`${await renderSheet(jobs, TMP)} 件を書き出した`);
