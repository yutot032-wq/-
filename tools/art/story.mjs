// 紙芝居20件を作る。使い方: node tools/art/story.mjs [id ...]（id を省くと全部）
// 出力: art_src/story/{id}.svg と assets/story/{id}.png（1800×840。ゲームでは 900×420 の枠に出る。文章は画像に入れない）。
// 背景はコードで描き、登場人物は今ある絵（assets/idk, assets/human, assets/building, assets/car）を <image> で置く。
// tools/art/bbox.json は、それぞれの絵の「大きさと、絵が描かれている範囲」（足もとをそろえるために使う。python3 の PIL で作った）。
// 画像を読み込むので、ゲームのフォルダで python3 -m http.server 8000 を動かしておくこと。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { R, C, E, PG, PL, PA, LN, mix, rng, pens, hills, mountains, cloud, smoke, tree, pine, bamboo, bush, rock, grass, house, building, fence, pole, wires, lamp, flag, toro, star, svgDoc, save, shot } from './lib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const BB = JSON.parse(readFileSync(join(HERE, 'bbox.json'), 'utf8'));
const W = 1800, H = 840;
const K = 1.5; // 線の太さの倍率（半分の大きさで表示されるため）
const full = (fill) => `<rect x="0" y="0" width="${W}" height="${H}" fill="${fill}"/>`;
const band = (fill, y, h, o = 1) => `<rect x="0" y="${y}" width="${W}" height="${h}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ''}/>`;
const op = (inner, o) => `<g opacity="${o}">${inner}</g>`;

// 今ある絵を置く。x=足もとの中心、y=足もと、h=絵の見えている部分の高さ。flip で左右を逆に（人間の絵は右向き）
function put(key, x, y, h, o = {}) {
  const [w0, h0, l, t, r, b] = BB[key];
  const k = h / (b - t);
  const tr = `translate(${x} ${y})${o.rot ? ` rotate(${o.rot})` : ''}${o.flip ? ' scale(-1 1)' : ''}`;
  const sh = o.shadow === false ? '' : `<ellipse cx="${x}" cy="${y - 2}" rx="${((r - l) * k * 0.36).toFixed(1)}" ry="${Math.max(6, h * 0.035).toFixed(1)}" fill="#1d1826" opacity="0.2"/>`;
  return `${sh}<g transform="${tr}"${o.opacity ? ` opacity="${o.opacity}"` : ''}${o.filter ? ` style="filter:${o.filter}"` : ''}><image href="../../assets/${key}.png" x="${(-((l + r) / 2) * k).toFixed(1)}" y="${(-b * k).toFixed(1)}" width="${(w0 * k).toFixed(1)}" height="${(h0 * k).toFixed(1)}"/></g>`;
}
const idk = (id, x, y, h, o) => put(`idk/${id}`, x, y, h, o);
const hum = (id, x, y, h, o) => put(`human/${id}`, x, y, h, o);
const bld = (id, x, y, h, o) => put(`building/${id}`, x, y, h, { shadow: false, ...o });
// 朧車（絵があればそれを使い、無ければ簡単に描く）
function car(P, x, y, h, o = {}) {
  if (BB['car/car']) return put('car/car', x, y, h, o);
  const k = h / 150, q = (v) => v * k;
  let s = P.f('#3a3048', R(x - q(80), y - q(140), q(150), q(96), q(10))) + P.f('#6a4a3a', R(x - q(90), y - q(150), q(170), q(16), q(4))) + P.f('#b0503f', R(x - q(80), y - q(60), q(150), q(10)));
  s += P.f('#e8e0d0', E(x - q(5), y - q(92), q(48), q(32))) + P.n('#1d1826', C(x + q(8), y - q(98), q(5)), C(x + q(28), y - q(98), q(5)), R(x + q(4), y - q(80), q(28), q(4)));
  for (const wx of [x - q(56), x + q(50)]) s += P.f('#8a6a50', C(wx, y - q(28), q(28))) + P.f('#5a4638', C(wx, y - q(28), q(8))) + P.l(LN(wx - q(26), y - q(28), wx + q(26), y - q(28)), LN(wx, y - q(54), wx, y - q(2)));
  return s;
}

// ---- 小物 ----
const stars = (P, seed, count, col = '#d8d8c8', y1 = 380) => { const r = rng(seed); const a = []; for (let i = 0; i < count; i++) a.push(C(r() * W, 20 + r() * y1, 2 + r() * 2.4)); return P.n(col, a); };
const tufts = (P, seed, fill, y0, y1, count = 14) => { const r = rng(seed); let s = ''; for (let i = 0; i < count; i++) s += grass(P, r() * W, y0 + r() * (y1 - y0), 1.4 + r() * 0.8, fill); return s; };
const flowers = (P, seed, y0, y1, count = 16) => { const r = rng(seed); let s = ''; for (let i = 0; i < count; i++) { const x = r() * W, y = y0 + r() * (y1 - y0); s += P.fw(0.5, ['#d8c070', '#c98a80', '#dcd4c4'][i % 3], C(x, y, 7), C(x + 12, y + 4, 6)) + P.fw(0.5, '#6f8a55', C(x + 6, y + 9, 4)); } return s; };
const birds = (P, pts) => P.l(pts.map(([x, y, s]) => PA(`M${x - 16 * s} ${y - 6 * s}Q${x - 8 * s} ${y - 12 * s} ${x} ${y}Q${x + 8 * s} ${y - 12 * s} ${x + 16 * s} ${y - 6 * s}`)));
const flame = (P, x, y, s, fill = '#d89a50') => P.f(fill, PA(`M${x - 18 * s} ${y}Q${x - 30 * s} ${y - 30 * s} ${x - 8 * s} ${y - 50 * s}Q${x - 6 * s} ${y - 30 * s} ${x + 2 * s} ${y - 40 * s}Q${x + 2 * s} ${y - 66 * s} ${x + 10 * s} ${y - 74 * s}Q${x + 34 * s} ${y - 36 * s} ${x + 18 * s} ${y}Z`));
// 人魂（おぼろな火）
const hitodama = (P, x, y, s, fill = '#a9cde0') => P.f(fill, PA(`M${x} ${y}Q${x - 26 * s} ${y - 4 * s} ${x - 22 * s} ${y - 28 * s}Q${x - 16 * s} ${y - 50 * s} ${x + 14 * s} ${y - 62 * s}Q${x + 4 * s} ${y - 44 * s} ${x + 20 * s} ${y - 30 * s}Q${x + 28 * s} ${y - 6 * s} ${x} ${y}Z`));
const dust = (P, x, y, s, fill = '#d8d0b8') => P.u(fill, C(x, y, 16 * s), C(x + 22 * s, y - 6 * s, 20 * s), C(x + 48 * s, y + 2 * s, 14 * s));
const paper = (P, x, y, s, rot, fill = '#dcd6c4') => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${P.f(fill, R(-36, -48, 72, 96, 3)) + P.n('#4a4652', R(-28, -40, 56, 12)) + P.n('#8a8690', R(-28, -20, 26, 22)) + P.t(0.5, LN(4, -18, 28, -18), LN(4, -8, 28, -8), LN(4, 2, 28, 2), LN(-28, 14, 28, 14), LN(-28, 24, 28, 24), LN(-28, 34, 18, 34))}</g>`;
const lanternString = (P, y, sag, cols = ['#b05a50', '#dcc88a']) => {
  let s = '', n = 0;
  for (let x0 = -100; x0 < W; x0 += 500) {
    s += P.t(0.6, PA(`M${x0} ${y}Q${x0 + 250} ${y + sag * 2} ${x0 + 500} ${y}`));
    for (let i = 1; i < 6; i++) { const t = i / 6, x = x0 + 500 * t, yy = y + sag * 2 * 2 * t * (1 - t); s += P.f(cols[n++ % 2], R(x - 17, yy + 6, 34, 46, 15)) + P.f('#4a4652', R(x - 9, yy + 2, 18, 7), R(x - 9, yy + 50, 18, 6)); }
  }
  return s;
};
const tower = (P, x, y, w, h, roof, wall) => P.f(wall, R(x - w / 2, y - h, w, h)) + P.f(roof, PG(x - w / 2 - 8, y - h, x, y - h - w * 1.3, x + w / 2 + 8, y - h)) + P.f('#3f3a50', R(x - w * 0.14, y - h + w * 0.3, w * 0.28, w * 0.5, w * 0.14));
// 人間の砦（戦闘画面の砦と同じ形）
const fort = (P, x, y, w, h, wall = '#6a6570') => {
  let s = P.f(wall, R(x - w / 2, y - h, w, h));
  const a = []; for (let i = 0; i < 5; i++) a.push(R(x - w / 2 + (i * w) / 4.5, y - h - h * 0.1, w / 9, h * 0.1 + 2));
  return s + P.f(wall, a) + P.f('#2f2a36', PA(`M${x - w * 0.16} ${y}L${x - w * 0.16} ${y - h * 0.3}A${w * 0.16} ${w * 0.16} 0 0 1 ${x + w * 0.16} ${y - h * 0.3}L${x + w * 0.16} ${y}Z`)) + P.t(0.5, LN(x - w / 2, y - h * 0.62, x + w / 2, y - h * 0.62), LN(x - w / 2, y - h * 0.3, x - w * 0.16, y - h * 0.3), LN(x + w * 0.16, y - h * 0.3, x + w / 2, y - h * 0.3));
};

// ---- 背景の型 ----
const GY = 600;
// 里山（空・山・丘）。地面は grassGround で描く
function meadow(S, o) {
  const { far, mid } = S, seed = o.seed || 3;
  let s = full(o.sky) + (o.band ? band(o.band, 340, GY - 340) : '');
  if (o.night) s += far.f('#e8e0b8', C(o.moonX || 1400, 170, 80)) + stars(far, seed, 50);
  else s += cloud(far, 320, 130, 2, o.cloud || '#dfe6e0') + cloud(far, 1050, 200, 1.5, o.cloud || '#dfe6e0') + cloud(far, 1560, 110, 1.3, o.cloud || '#dfe6e0');
  s += mountains(far, W, 500, 270, seed, GY, o.mount || '#6f8f82', null, 360);
  s += far.f(o.hillFar || '#7a9a72', hills(W, 500, 40, seed + 1, GY));
  s += mid.f(o.hill || '#8aa56c', hills(W, 550, 26, seed + 2, GY + 10));
  return s;
}
function grassGround(S, fill = '#93aa6c', front = '#7f9a5f', seed = 5, tuft = '#6a8a50') {
  return band(fill, GY, H - GY) + S.near.l(LN(0, GY, W, GY)) + band(front, 790, 50) + S.near.t(0.6, LN(0, 790, W, 790)) + tufts(S.near, seed, tuft, 800, 836, 12) + tufts(S.mid, seed + 1, tuft, GY + 14, GY + 40, 8);
}
// 商店の並ぶ町
function townBack(S, sky, o = {}) {
  const { far, mid, near } = S;
  let s = full(sky) + band(o.band || '#b6bfca', 320, 280);
  s += cloud(far, 300, 110, 1.8, o.cloud || '#d9dde4') + cloud(far, 1300, 150, 2, o.cloud || '#d9dde4');
  const r = rng(8);
  for (let x = -20; x < W; ) { const w = 110 + r() * 100, h = 240 + r() * 220; s += building(far, x, GY, w, h, { wall: '#7f879c', win: sky, rows: Math.round(h / 54), cols: 3, seed: x }); x += w + r() * 20; }
  const shops = [['#b9a78a', '#9a4f48'], ['#a9b0a0', '#4f6f8a'], ['#b5a590', '#5f7f5a'], ['#aaa3a8', '#b58a4a'], ['#b9a78a', '#7a5f8a'], ['#a9b0a0', '#9a4f48']];
  let x = -60;
  shops.forEach(([wall, aw], i) => {
    const w = 300 + (i % 3) * 40, h = 250 + ((i * 37) % 80);
    s += mid.f(wall, R(x, GY - h, w, h)) + mid.f(mix(wall, '#555555', 0.3), R(x - 6, GY - h - 16, w + 12, 20));
    s += mid.f('#7f8aa0', R(x + 20, GY - h + 30, 54, 54), R(x + w - 74, GY - h + 30, 54, 54));
    s += mid.f('#d9d0b8', R(x + w / 2 - 64, GY - h + 34, 128, 48, 6)) + mid.f(aw, C(x + w / 2, GY - h + 58, 14));
    s += mid.f(aw, PG(x + 12, GY - 136, x + w - 12, GY - 136, x + w + 6, GY - 100, x - 6, GY - 100));
    for (let k = 1; k < 6; k++) s += mid.t(0.5, LN(x + 12 + ((w - 24) * k) / 6, GY - 136, x - 6 + ((w + 12) * k) / 6, GY - 100));
    s += mid.f(o.lit || '#d6c27a', R(x + 30, GY - 88, w * 0.42, 88)) + mid.f('#6a5a50', R(x + w * 0.62, GY - 90, w * 0.24, 90));
    x += w + 10;
  });
  for (const px of [330, 1010, 1690]) s += `<g transform="translate(${px} ${GY}) scale(1.5) translate(${-px} ${-GY})">${pole(mid, px, GY, 270)}</g>`;
  s += wires(mid, [[-40, 240], [279, 214], [959, 214], [1639, 214], [1840, 230]], 30) + wires(mid, [[-40, 262], [381, 214], [1061, 214], [1741, 214], [1840, 252]], 40);
  s += band('#84858f', GY, H - GY) + band('#a9a69c', GY, 22) + near.l(LN(0, GY, W, GY), LN(0, GY + 22, W, GY + 22));
  for (let k = 0; k < 14; k++) s += near.t(0.5, LN(k * 140 + 40, GY, k * 140 + 40, GY + 22));
  for (let k = 0; k < 7; k++) s += near.f('#b5b5ac', R(k * 280 + 40, 800, 150, 14));
  return s;
}
// 研究所の部屋。door: 'closed' / 'open'
function labRoom(S, door = 'closed') {
  const { far, mid, near } = S;
  let s = full('#a3b4b0') + band('#8fa3a0', 0, 80) + mid.l(LN(0, 80, W, 80));
  for (const x of [360, 900, 1440]) s += mid.l(LN(x, 0, x, 30)) + mid.f('#dcd8c0', PG(x - 70, 56, x - 46, 30, x + 46, 30, x + 70, 56));
  s += band('#8f9a98', GY - 36, 36) + mid.l(LN(0, GY - 36, W, GY - 36));
  // たな（びんとファイル）
  s += mid.f('#8a7358', R(60, 150, 360, GY - 150)) + mid.f('#b9ae98', R(78, 168, 324, GY - 186));
  for (const y of [300, 440]) s += mid.f('#8a7358', R(78, y, 324, 14));
  const jar = (x, y, c) => mid.f('#c4d8d0', R(x - 26, y - 84, 52, 84, 10)) + mid.f('#8a8f98', R(x - 20, y - 96, 40, 14, 4)) + mid.f(c, E(x, y - 30, 16, 22));
  s += jar(130, 300, '#8fa56a') + jar(200, 300, '#b58a6a') + jar(270, 300, '#7a8fa5') + jar(350, 300, '#c9b070');
  ['#7a8fa5', '#a8605a', '#8fa56a', '#c9b070', '#7a8fa5', '#8a7fa0', '#a8605a'].forEach((c, i) => { s += mid.f(c, R(96 + i * 42, 340, 36, 100)) + mid.f('#dcd6c4', R(104 + i * 42, 356, 20, 26)); });
  s += jar(150, 564, '#8a7fa0') + jar(240, 564, '#8fa56a') + mid.f('#b59a70', R(290, 496, 96, 68)) + mid.t(0.5, LN(290, 516, 386, 516));
  // かべの写真（首の長い影・大きな足あと・ぼやけた人かげ）と、赤いひも
  const frame = (x, y, w, h, bg) => mid.f('#5a5560', R(x - 8, y - 8, w + 16, h + 16)) + mid.f(bg, R(x, y, w, h));
  s += frame(500, 150, 250, 180, '#b9c4c4') + mid.n('#8fa5a8', R(500, 268, 250, 62)) + mid.n('#4a4f5a', PA('M600 290Q596 220 620 196Q650 180 664 200Q640 204 634 230Q630 262 650 290Z'), E(700, 286, 30, 10));
  s += frame(820, 130, 190, 220, '#c9bfa0') + mid.n('#6a5a4a', E(915, 262, 46, 70), C(880, 176, 12), C(904, 166, 13), C(930, 166, 13), C(954, 178, 12));
  s += frame(1080, 160, 230, 170, '#a9b0a0') + mid.n('#5a6052', PA('M1180 320Q1160 250 1184 214Q1176 190 1196 182Q1218 186 1212 212Q1240 244 1226 320Z')) + mid.n('#8a9080', C(1120, 300, 20), C(1280, 290, 26));
  s += mid.lc('#a8504a', 0.8, PL(625, 150, 915, 110, 1195, 160), LN(915, 110, 915, 130)) + mid.f('#a8504a', C(625, 150, 8), C(915, 110, 8), C(1195, 160, 8));
  s += mid.f('#dcd6c4', R(1340, 200, 90, 110)) + mid.t(0.5, LN(1352, 222, 1418, 222), LN(1352, 242, 1418, 242), LN(1352, 262, 1400, 262));
  // 非常口
  s += mid.f('#5f9a70', R(1520, 150, 160, 50, 6)) + mid.n('#e6eee4', R(1540, 162, 34, 26), PG(1600, 175, 1640, 175, 1640, 165, 1664, 178, 1640, 191, 1640, 181, 1600, 181));
  if (door === 'open') s += mid.f('#d0dcc8', R(1500, 220, 200, GY - 220)) + mid.n('#b5c8b0', PG(1500, GY - 60, 1700, GY - 100, 1700, GY, 1500, GY));
  else s += mid.f('#8f9a98', R(1500, 220, 200, GY - 220)) + mid.f('#b9c8c8', R(1560, 260, 80, 90)) + mid.f('#5a5560', R(1520, 410, 14, 40, 5));
  // ゆか
  s += band('#919a98', GY, H - GY) + near.l(LN(0, GY, W, GY));
  for (const y of [650, 720]) s += near.t(0.4, LN(0, y, W, y));
  for (let x = -200; x < W + 300; x += 180) s += near.t(0.4, LN(x, GY, x - (900 - x) * 0.25 - 0, H));
  return s;
}
// 研究所の机（足あとの型・毛のびん・録音機）
function labTable(S, x, y) {
  const { near } = S;
  let s = near.f('#7a8580', R(x + 30, y, 22, 170), R(x + 600, y, 22, 170)) + near.f('#b5bdb9', R(x, y - 24, 650, 30, 6));
  s += near.f('#d8d2c0', R(x + 40, y - 56, 170, 32, 6)) + near.n('#a59a84', E(x + 120, y - 40, 44, 10), C(x + 172, y - 44, 5), C(x + 180, y - 38, 5));
  s += near.f('#c4d8d0', R(x + 260, y - 110, 64, 86, 12)) + near.f('#8a8f98', R(x + 266, y - 124, 52, 16, 4)) + near.l(PA(`M${x + 276} ${y - 40}q10 -40 16 -10t14 -6`));
  s += near.f('#6a6570', R(x + 380, y - 104, 220, 80, 8)) + near.f('#b9b5a5', C(x + 436, y - 66, 26), C(x + 544, y - 66, 26)) + near.f('#4a4652', C(x + 436, y - 66, 7), C(x + 544, y - 66, 7));
  return s;
}
// 基地（空・山・格納庫・管制塔・滑走路）
function baseBack(S, sky, o = {}) {
  const { far, mid, near } = S;
  let s = full(sky) + band(o.band || '#bdb59c', 340, 260);
  if (o.sun) s += far.f('#e8c070', C(o.sun, 430, 100));
  s += cloud(far, 420, 140, 2, o.cloud || '#d6d0ba') + cloud(far, 1250, 110, 1.6, o.cloud || '#d6d0ba');
  s += mountains(far, W, 520, 250, 31, GY, o.mount || '#8a7f66', null, 340);
  s += (o.behind || '') + far.f(o.hillFar || '#8f8a68', hills(W, 520, 36, 33, GY));
  for (const [x, w] of [[60, 460], [560, 400]]) {
    s += mid.f('#75805c', PA(`M${x} ${GY}L${x} ${GY - 110}A${w / 2} 140 0 0 1 ${x + w} ${GY - 110}L${x + w} ${GY}Z`));
    s += mid.f('#5a6058', PA(`M${x + w * 0.2} ${GY}L${x + w * 0.2} ${GY - 96}A${w * 0.3} 80 0 0 1 ${x + w * 0.8} ${GY - 96}L${x + w * 0.8} ${GY}Z`));
    s += mid.f('#c9c0a0', C(x + w / 2, GY - 204, 18));
  }
  s += mid.f('#9a947f', R(1120, GY - 330, 66, 330)) + mid.f('#7f8f95', PG(1084, GY - 404, 1222, GY - 404, 1206, GY - 330, 1100, GY - 330)) + mid.f('#75805c', R(1074, GY - 422, 158, 20)) + mid.l(LN(1153, GY - 422, 1153, GY - 480)) + mid.f('#b06058', C(1153, GY - 484, 8));
  s += mid.f('#9a947f', R(1320, GY - 140, 230, 140)) + mid.f('#6a7078', R(1344, GY - 110, 46, 38), R(1412, GY - 110, 46, 38), R(1480, GY - 110, 46, 38)) + mid.f('#7f7a68', R(1310, GY - 156, 250, 18));
  if (o.flag !== false) s += flag(mid, 1040, GY, 300, '#a8504a', 80);
  const posts = []; for (let x = 20; x <= W; x += 130) posts.push(R(x - 5, GY - 76, 10, 80));
  s += mid.t(0.5, LN(0, GY - 66, W, GY - 66), LN(0, GY - 44, W, GY - 44), LN(0, GY - 22, W, GY - 22)) + mid.f('#6a6a62', posts);
  s += band(o.ground || '#878980', GY, H - GY) + band(o.edge || '#9c9a84', GY, 18) + near.l(LN(0, GY, W, GY));
  for (let k = 0; k < 7; k++) s += near.f('#c4b87a', R(k * 290 + 40, 796, 170, 14));
  return s;
}
// 都（空・丘の上の城・城壁・石畳）
function capitalBack(S, sky, o = {}) {
  const { far, mid, near } = S;
  let s = full(sky) + band(o.band1 || '#bda8b6', 280, 160) + band(o.band2 || '#c9b0a8', 440, 160);
  if (o.sun) s += far.f(o.sunCol || '#f0d8a0', C(o.sun, o.sunY || 470, 110));
  s += cloud(far, 280, 150, 1.8, o.cloud || '#d9c9d0') + cloud(far, 1520, 120, 1.6, o.cloud || '#d9c9d0');
  s += far.f(o.hill || '#7a6f95', hills(W, 500, 50, 51, GY));
  const cx = o.castleX || 900, wl = o.wallFar || '#8f86a5';
  s += far.f(wl, R(cx - 230, GY - 330, 460, 240));
  for (let x = cx - 230; x < cx + 230; x += 46) s += far.f(wl, R(x, GY - 350, 26, 22));
  s += tower(far, cx - 200, GY - 90, 86, 330, '#5f5a8a', wl) + tower(far, cx + 200, GY - 90, 86, 330, '#5f5a8a', wl) + tower(far, cx, GY - 90, 130, 420, '#8a5060', mix(wl, '#ffffff', 0.08)) + tower(far, cx - 100, GY - 90, 58, 370, '#5f5a8a', wl) + tower(far, cx + 100, GY - 90, 58, 370, '#5f5a8a', wl);
  if (o.flags !== false) s += flag(far, cx, GY - 678, 60, '#a8504a', 54);
  if (o.wall !== false) {
    s += mid.f('#9a8fa0', R(-10, GY - 150, W + 20, 150));
    const cren = []; for (let x = -10; x < W; x += 62) cren.push(R(x, GY - 174, 36, 26));
    s += mid.f('#9a8fa0', cren) + mid.t(0.5, LN(0, GY - 100, W, GY - 100), LN(0, GY - 50, W, GY - 50));
    for (let x = 40; x < W; x += 170) s += mid.t(0.5, LN(x, GY - 150, x, GY - 100), LN(x + 85, GY - 100, x + 85, GY - 50), LN(x, GY - 50, x, GY));
    for (const x of o.towers || [170, 560, 1240, 1630]) {
      s += tower(mid, x, GY, 120, 300, x % 340 ? '#5f6a95' : '#95505c', '#a79aa8');
      if (o.flags !== false) s += mid.f('#a8504a', PG(x - 22, GY - 210, x + 22, GY - 210, x + 22, GY - 110, x, GY - 130, x - 22, GY - 110)) + mid.f('#d0b05a', C(x, GY - 174, 10));
    }
    s += mid.f('#a79aa8', R(cx - 100, GY - 240, 200, 240)) + mid.f('#5a4a52', PA(`M${cx - 62} ${GY}L${cx - 62} ${GY - 110}A62 62 0 0 1 ${cx + 62} ${GY - 110}L${cx + 62} ${GY}Z`));
    for (let x = cx - 100; x < cx + 100; x += 44) s += mid.f('#a79aa8', R(x, GY - 264, 28, 26));
  }
  s += band(o.ground || '#978f9c', GY, H - GY) + band(o.edge || '#aaa2ac', GY, 18) + near.l(LN(0, GY, W, GY));
  for (let row = 0; row < 4; row++) { const y = GY + 18 + row * 56; s += near.t(0.4, LN(0, y, W, y)); for (let x = (row % 2) * 90; x < W; x += 180) s += near.t(0.4, LN(x, y, x - 14, y + 56)); }
  return s;
}
// 玉座の間
function throneRoom(S) {
  const { far, mid, near } = S;
  const TY = 620;
  let s = full('#8f84a0') + band('#7a7090', 0, 70) + mid.l(LN(0, 70, W, 70));
  // 窓
  for (const x of [300, 1500]) s += mid.f('#b9a8b8', PA(`M${x - 70} 470L${x - 70} 200A70 70 0 0 1 ${x + 70} 200L${x + 70} 470Z`)) + mid.t(0.6, LN(x, 130, x, 470), LN(x - 70, 300, x + 70, 300));
  // 旗
  for (const x of [560, 1240]) s += mid.f('#a8504a', PG(x - 60, 110, x + 60, 110, x + 60, 440, x, 400, x - 60, 440)) + mid.f('#d0b05a', star(x, 240, 34)) + mid.f('#6a5a50', R(x - 72, 98, 144, 16, 6));
  // 柱
  for (const x of [120, 440, 1360, 1680]) s += mid.f('#b5adbd', R(x - 36, 110, 72, TY - 110)) + mid.f('#a59dad', R(x - 52, 80, 104, 34, 6), R(x - 52, TY - 34, 104, 34, 6)) + mid.t(0.5, LN(x - 12, 114, x - 12, TY - 34), LN(x + 12, 114, x + 12, TY - 34));
  // ゆか、じゅうたん、段
  s += band('#9a8f9f', TY, H - TY) + near.l(LN(0, TY, W, TY));
  for (const y of [680, 760]) s += near.t(0.4, LN(0, y, W, y));
  for (let x = -300; x < W + 400; x += 200) s += near.t(0.4, LN(x, TY, x - (900 - x) * 0.3, H));
  s += near.f('#a8504a', PG(760, TY, 1040, TY, 1200, H + 10, 600, H + 10)) + near.lc('#d0b05a', 0.9, LN(784, TY + 4, 640, H), LN(1016, TY + 4, 1160, H));
  s += near.f('#a59dad', R(560, TY - 30, 680, 34, 4)) + near.f('#b5adbd', R(630, TY - 60, 540, 32, 4));
  s += near.n('#a8504a', R(770, TY - 59, 260, 30), R(764, TY - 29, 272, 32));
  // 玉座
  s += near.f('#d0b05a', PA(`M770 ${TY - 60}L770 250Q900 130 1030 250L1030 ${TY - 60}Z`)) + near.f('#6a5a8a', PA(`M796 ${TY - 60}L796 262Q900 170 1004 262L1004 ${TY - 60}Z`));
  s += near.f('#d0b05a', C(900, 176, 22), R(750, 400, 44, TY - 460, 8), R(1006, 400, 44, TY - 460, 8)) + near.f('#a8504a', C(900, 176, 9));
  return s;
}
const scepter = (P, x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">${P.f('#6a6570', R(-150, -8, 280, 16, 8)) + P.f('#5a5560', C(150, 0, 26)) + P.f('#7f9ab5', C(150, 0, 11)) + P.f('#5a5560', R(-164, -12, 22, 24, 6))}</g>`;

// ---------------- 場面 ----------------
const SCENES = {
  // 大昔。助け合って、のんびり暮らしていた
  opening_1() {
    const sky = '#a9c0c2', S = pens(sky, K), { mid, near } = S;
    let s = meadow(S, { sky, band: '#b7cbc3' });
    s += tree(mid, 1480, 596, 1.9) + tree(mid, 1680, 600, 1.5, { leaf: '#6a8a58' }) + pine(mid, 760, 596, 1.3) + bush(mid, 980, 600, 1.2);
    s += grassGround(S) + flowers(near, 7, 630, 780, 14);
    s += tree(near, 240, 660, 3.3, { leaf: '#5f8256' });
    s += near.f('#82adb2', E(1420, 706, 330, 70));
    s += idk('nessie_1', 1470, 716, 330, { shadow: false }) + near.lc('#c4dcd8', 0.9, PA('M1300 720q20 -8 40 0t40 0'), PA('M1500 740q20 -8 40 0t40 0'), PA('M1180 700q16 -6 32 0t32 0'), PA('M1620 706q16 -6 32 0t32 0'));
    s += idk('ittan_1', 1030, 330, 230, { rot: -8, shadow: false });
    s += idk('bigfoot_1', 400, 720, 360) + idk('zashiki_1', 890, 706, 250) + idk('kappa_1', 660, 740, 290) + idk('jinmenken_1', 1090, 760, 220) + idk('tsuchinoko_1', 180, 790, 150);
    return s;
  },
  // 人間が生まれた。ほんのわずか。困っている人間を助けてやった
  opening_2() {
    const sky = '#a9c0c2', S = pens(sky, K), { mid, near } = S;
    let s = meadow(S, { sky, band: '#b7cbc3', seed: 14 });
    s += tree(mid, 180, 596, 1.8) + tree(mid, 420, 600, 1.3, { leaf: '#6a8a58' }) + bush(mid, 700, 600, 1.2);
    s += grassGround(S, undefined, undefined, 15) + flowers(near, 17, 640, 780, 8);
    s += house(near, 1500, 640, 380, 270, { kind: 'thatch', roof: '#8a7a5a', wall: '#b7a98c' });
    s += hum('murabito', 1650, 668, 210, { flip: true });
    s += idk('bigfoot_1', 330, 740, 380) + idk('zashiki_1', 620, 716, 250);
    // たき火
    s += near.f('#7a6450', R(1120, 742, 110, 20, 8)) + near.f('#8a7358', PG(1136, 760, 1150, 734, 1216, 756, 1206, 770)) + flame(near, 1172, 742, 1.2);
    // 野菜のかご
    s += near.u('#8fa56a', C(1010, 700, 20), C(1040, 694, 22), C(1070, 702, 18)) + near.f('#b08a5a', C(1040, 690, 12)) + near.f('#b59a70', PG(978, 704, 1100, 704, 1086, 766, 992, 766)) + near.t(0.5, LN(984, 726, 1094, 726), LN(988, 746, 1090, 746));
    s += idk('kappa_1', 860, 750, 300) + hum('murabito', 1330, 752, 300, { flip: true });
    return s;
  },
  // 助け合って生きていきたい。平和な時が長くつづいた
  opening_3() {
    const sky = '#b0c2bc', S = pens(sky, K), { mid, near } = S;
    let s = meadow(S, { sky, band: '#c0ccb8', seed: 24, cloud: '#e0e6dc' });
    s += house(mid, 250, 600, 330, 230, { kind: 'thatch', roof: '#8a7a5a', wall: '#b7a98c' }) + house(mid, 660, 600, 280, 200, { kind: 'tile', roof: '#6a6570', wall: '#b5a586' }) + house(mid, 1080, 600, 340, 240, { kind: 'thatch', roof: '#7f7258', wall: '#b0a286' }) + house(mid, 1520, 600, 300, 210, { kind: 'gable', roof: '#8a5a50', wall: '#b7a98c' });
    s += tree(mid, 460, 600, 1.4) + tree(mid, 870, 600, 1.2) + tree(mid, 1310, 600, 1.4, { leaf: '#6a8a58' }) + tree(mid, 1740, 600, 1.5);
    s += lanternString(mid, 150, 34);
    s += grassGround(S, '#a89c78', '#7f9a5f', 25);
    s += hum('murabito', 1330, 716, 270) + idk('zashiki_1', 1010, 712, 240) + hum('murabito', 520, 712, 260, { flip: true });
    s += hum('murabito', 250, 758, 300) + idk('kappa_1', 760, 760, 300) + idk('jinmenken_1', 1170, 776, 220) + idk('kuchisake_1', 1560, 764, 290) + hum('ryoken', 1740, 780, 190, { flip: true });
    return s;
  },
  // ぜんぶ演技だった。人間は裏切り、戦争を起こした
  opening_4() {
    const sky = '#a87a72', S = pens(sky, K), { far, mid, near } = S;
    let s = full(sky) + band('#b88c72', 340, 260);
    s += cloud(far, 300, 150, 2.4, '#6a5a64') + cloud(far, 1000, 110, 2, '#6a5a64') + cloud(far, 1560, 190, 2.2, '#6a5a64');
    s += mountains(far, W, 520, 240, 44, GY, '#7a5a60', null, 380) + mid.f('#8a6a5a', hills(W, 548, 24, 45, GY + 10));
    for (const [x, w, h] of [[980, 260, 180], [1300, 300, 210], [1620, 250, 170]]) s += house(mid, x, 598, w, h, { kind: 'thatch', roof: '#5f4f50', wall: '#7a6660', win: '#d89a50', door: '#4a3f44' }) + flame(mid, x - 40, 598 - h * 0.86, 1.6) + flame(mid, x + 50, 598 - h * 0.9, 1.2) + smoke(far, x, 598 - h - 60, 2, '#5a4f58', 3);
    s += band('#94806a', GY, H - GY) + near.l(LN(0, GY, W, GY)) + band('#84725f', 790, 50) + near.t(0.6, LN(0, 790, W, 790));
    s += flag(near, 380, 640, 470, '#a8504a', 130) + flag(near, 820, 630, 400, '#a8504a', 110);
    // ちぎれたちょうちん（平和だったころのなごり）
    s += near.t(0.6, PA('M1010 790q40 -30 90 -6')) + near.f('#b05a50', `<g transform="rotate(70 1040 790)">${R(1023, 770, 34, 46, 15)}</g>`) + near.f('#dcc88a', `<g transform="rotate(-30 1120 800)">${R(1103, 780, 34, 46, 15)}</g>`);
    s += hum('heishi', 230, 716, 300) + hum('kidotai', 640, 720, 300) + hum('ryoshi', 100, 780, 300) + hum('boss_shogun', 470, 770, 360) + hum('heishi', 860, 776, 320);
    s += idk('ittan_1', 1540, 330, 210, { rot: 12, shadow: false }) + idk('zashiki_1', 1480, 724, 240) + idk('kappa_1', 1260, 766, 290) + idk('jinmenken_1', 1660, 784, 210);
    s += dust(near, 1040, 720, 1.2, '#c4b49a');
    return s;
  },
  // IDKは敗れ、散り散りになった。世界は人間のものになった
  opening_5() {
    const sky = '#8f8aa5', S = pens(sky, K), { far, mid, near } = S;
    let s = capitalBack(S, sky, { band1: '#a092a8', band2: '#b39aa0', castleX: 1250, towers: [760, 1040, 1480, 1740], cloud: '#b0a8bc', ground: '#8a8494', edge: '#9a94a2' });
    for (const x of [640, 900, 1150, 1360, 1610]) s += flag(mid, x, GY - 150, 130, '#a8504a', 70);
    // 手前の暗い丘（去っていくIDK）
    s += near.f('#6f7f64', PA(`M-20 ${H + 10}L-20 470Q260 430 520 560Q700 660 860 ${H + 10}Z`)) + tree(near, 110, 500, 2.2, { leaf: '#566f58', trunk: '#5a4a44' }) + bush(near, 420, 540, 1.6, '#5f7a5a');
    s += idk('ittan_1', 360, 330, 170, { rot: -14, shadow: false }) + idk('jinmenken_1', 250, 640, 170) + idk('kappa_1', 440, 700, 210) + idk('tsuchinoko_1', 130, 720, 120) + idk('zashiki_1', 610, 790, 190);
    return s;
  },
  // はずれの隠れ里で、一台の朧車が目を覚ます。そばには人面犬と河童
  opening_6() {
    const sky = '#5f6a8a', S = pens(sky, K), { far, mid, near } = S;
    let s = meadow(S, { sky, band: '#6c7694', night: true, seed: 64, mount: '#3f4f70', hillFar: '#4f6a68', hill: '#5f7a62', moonX: 1380 });
    // 鳥居と石どうろう
    s += mid.f('#9a5a50', R(1480, 380, 22, 220), R(1650, 380, 22, 220), R(1450, 400, 252, 18)) + mid.f('#7a4a48', PG(1430, 356, 1722, 356, 1712, 384, 1440, 384));
    s += toro(mid, 1320, 600, 1.7) + pine(mid, 1100, 600, 1.4, { leaf: '#3f5f56' });
    s += `<g transform="translate(0 ${GY}) scale(2.1) translate(0 ${-GY})">${bamboo(pens(sky, K / 2.1).mid, 50, 600, 230, { seed: 5, count: 4, stalk: '#6f8a5a', leaf: '#587a52' }) + bamboo(pens(sky, K / 2.1).mid, 190, 600, 190, { seed: 6, count: 3, stalk: '#6f8a5a', leaf: '#587a52' })}</g>`;
    s += band('#6f8562', GY, H - GY) + near.l(LN(0, GY, W, GY)) + band('#5f7558', 790, 50) + near.t(0.6, LN(0, 790, W, 790)) + tufts(near, 65, '#4f6a4f', 800, 836, 12);
    s += `<rect x="-40" y="560" width="800" height="34" rx="17" fill="#c9d0d8" opacity="0.35"/><rect x="900" y="580" width="1000" height="30" rx="15" fill="#c9d0d8" opacity="0.3"/>`;
    s += hitodama(near, 420, 380, 1.2) + hitodama(near, 1010, 300, 1) + hitodama(near, 1250, 440, 0.8);
    s += car(near, 700, 760, 400) + idk('jinmenken_1', 1090, 776, 220) + idk('kappa_1', 1340, 770, 300);
    return s;
  },
  // 第1章 はずれの村。猟友会が幅をきかせている
  ch1() {
    const sky = '#a9c0c2', S = pens(sky, K), { mid, near } = S;
    let s = meadow(S, { sky, band: '#b7cbc3', seed: 34 });
    s += house(mid, 620, 600, 320, 220, { kind: 'thatch', roof: '#8a7a5a', wall: '#b7a98c' }) + house(mid, 1100, 600, 380, 260, { kind: 'thatch', roof: '#8a7a5a', wall: '#b7a98c' }) + house(mid, 1560, 600, 300, 200, { kind: 'thatch', roof: '#7f7258', wall: '#b0a286' });
    s += tree(mid, 860, 600, 1.3) + tree(mid, 1350, 600, 1.5, { leaf: '#6a8a58' }) + smoke(S.far, 1100, 310, 1.6, '#dfe6e0');
    s += band('#a89470', GY, H - GY) + band('#8aa565', GY, 16) + near.l(LN(0, GY, W, GY)) + band('#7f9a5f', 790, 50) + near.t(0.6, LN(0, 790, W, 790)) + tufts(near, 35, '#6a8a50', 800, 836, 12);
    s += fence(near, 480, 640, 1340, 74, '#8f7a5c', 84);
    // 立て札
    s += near.f('#8a7358', R(1694, 560, 14, 110)) + near.f('#c9b890', R(1630, 520, 142, 76, 5)) + near.n('#4a4652', C(1701, 546, 14)) + near.lc('#a8504a', 1.4, LN(1676, 534, 1726, 582));
    s += hum('ryoshi', 800, 730, 280, { flip: true }) + hum('ryoshi', 1330, 736, 290, { flip: true }) + hum('boss_ryoyukai', 1060, 770, 350, { flip: true }) + hum('ryoken', 1540, 780, 210, { flip: true });
    // しげみにかくれる人面犬と河童
    s += idk('kappa_1', 330, 800, 280, { shadow: false }) + idk('jinmenken_1', 120, 800, 220, { shadow: false });
    s += bush(near, 230, 850, 3.6, '#6f9058') + bush(near, 30, 850, 2.6, '#62855a') + bush(near, 440, 850, 2, '#62855a');
    return s;
  },
  // 会長は猟犬を置いて逃げた。静かな里山にもどり、最初の家が建つ
  ch1_end() {
    const sky = '#b0c2bc', S = pens(sky, K), { far, mid, near } = S;
    let s = meadow(S, { sky, band: '#c0ccb8', seed: 39, cloud: '#e0e6dc' });
    s += tree(mid, 120, 600, 1.7) + tree(mid, 1000, 600, 1.4, { leaf: '#6a8a58' }) + pine(mid, 1180, 600, 1.2);
    // 逃げていく会長（遠く）
    s += dust(mid, 1500, 560, 1.1) + dust(mid, 1590, 566, 0.8) + hum('boss_ryoyukai', 1700, 586, 120, { shadow: false });
    s += band('#93aa6c', GY, H - GY) + near.l(LN(0, GY, W, GY)) + near.f('#a89470', PA(`M760 ${H + 10}Q1000 700 1500 640Q1700 616 1810 612L1810 660Q1500 700 1240 ${H + 10}Z`)) + band('#7f9a5f', 800, 40) + tufts(near, 40, '#6a8a50', 806, 836, 10) + flowers(near, 41, 640, 760, 8);
    s += bld('house_old', 470, 690, 400) + tree(near, 110, 700, 2.4, { leaf: '#5f8256' });
    s += idk('zashiki_1', 800, 740, 240) + idk('kappa_1', 280, 780, 280) + idk('jinmenken_1', 1000, 790, 210);
    s += hum('ryoken', 1360, 770, 210);
    return s;
  },
  // 第2章 町。盾を持った機動隊と、なんでも撮りたがる記者たち
  ch2() {
    const sky = '#a9b3c4', S = pens(sky, K), { near } = S;
    let s = townBack(S, sky);
    s += near.f('#e8dc9a', star(560, 470, 46, -80, 0.4)) + near.f('#e8dc9a', star(1010, 420, 30, -70, 0.4));
    s += hum('kidotai', 1220, 730, 310, { flip: true }) + hum('kidotai', 1640, 736, 310, { flip: true }) + hum('kisha', 880, 750, 290, { flip: true });
    s += hum('kidotai', 1430, 790, 340, { flip: true }) + hum('kisha', 400, 780, 310);
    return s;
  },
  // 署長は盾を放り出し、号外だけが風に舞った
  ch2_end() {
    const sky = '#b5a8b0', S = pens(sky, K), { near } = S;
    let s = townBack(S, sky, { band: '#c9b4a8', cloud: '#d9c8c8' });
    // 放り出された盾
    s += `<g transform="translate(1380 770) rotate(-78)">${near.f('#4a4a54', R(-70, -120, 140, 240, 20)) + near.f('#5f7a9a', R(-70, -30, 140, 34)) + near.f('#8a8a94', R(-20, -90, 40, 40, 8))}</g>`;
    s += paper(near, 300, 300, 1.1, -24) + paper(near, 620, 180, 0.9, 18) + paper(near, 980, 330, 1.2, -8) + paper(near, 1290, 200, 1, 30) + paper(near, 1600, 380, 1.1, -34) + paper(near, 1520, 120, 0.8, 12) + paper(near, 160, 560, 0.9, 40);
    s += idk('hanako_1', 520, 740, 250) + idk('kuchisake_1', 800, 760, 290) + idk('jinmenken_1', 1090, 790, 220);
    s += paper(near, 1010, 800, 0.9, 82);
    return s;
  },
  // 第3章 研究所。写真、足跡、抜け毛、録音
  ch3() {
    const S = pens('#a3b4b0', K);
    let s = labRoom(S);
    s += hum('kagakusha', 1560, 730, 280, { flip: true });
    s += labTable(S, 560, 610);
    s += hum('kagakusha', 420, 780, 320) + hum('boss_kenkyu', 1330, 790, 370, { flip: true });
    return s;
  },
  // 所長は「学会に報告する」と言い残して、非常口から出ていった
  ch3_end() {
    const S = pens('#a3b4b0', K), { mid, near } = S;
    let s = labRoom(S, 'open');
    s += hum('boss_kenkyu', 1610, 596, 250, { shadow: false });
    s += mid.f('#8f9a98', PG(1700, 220, 1760, 250, 1760, 640, 1700, GY)) + mid.f('#5a5560', R(1716, 420, 12, 40, 5));
    s += labTable(S, 520, 610);
    s += paper(near, 1240, 760, 0.9, 70, '#e0dccc') + paper(near, 1420, 700, 0.8, -60, '#e0dccc') + paper(near, 1120, 690, 0.7, 20, '#e0dccc') + paper(near, 1560, 790, 0.9, 100, '#e0dccc');
    s += idk('chupacabra_1', 330, 770, 300) + idk('tsuchinoko_1', 120, 800, 170) + idk('kappa_1', 930, 800, 280);
    return s;
  },
  // 第4章 基地。兵士と捕獲ロボ。山のほうから、大きな足音の噂
  ch4() {
    const sky = '#b0aa92', S = pens(sky, K), { far } = S;
    const behind = `<g opacity="0.42">${put('idk/bigfoot_1', 800, 700, 520, { shadow: false, filter: 'grayscale(1) brightness(1.5)' })}</g>`;
    let s = baseBack(S, sky, { behind });
    s += hum('heishi', 700, 716, 280, { flip: true }) + hum('heishi', 940, 716, 280, { flip: true }) + hum('heishi', 1180, 716, 280, { flip: true }) + hum('robo', 1470, 730, 330, { flip: true });
    s += hum('heishi', 820, 790, 300, { flip: true }) + hum('heishi', 1070, 790, 300, { flip: true }) + hum('robo', 1660, 800, 360, { flip: true }) + hum('boss_shogun', 320, 790, 380);
    return s;
  },
  // 将軍はほんとうに撤退した。滑走路は一反木綿のいい散歩道になった
  ch4_end() {
    const sky = '#c49a80', S = pens(sky, K), { near } = S;
    let s = baseBack(S, sky, { band: '#d4ae84', cloud: '#dcb69a', sun: 1500, mount: '#8a6a66', hillFar: '#94785f', flag: false, ground: '#8d8280', edge: '#a39690' });
    // 吹き流し
    s += near.f('#6a6470', R(1640, 330, 10, 300)) + near.f('#c9803a', PG(1650, 334, 1770, 352, 1770, 384, 1650, 374)) + near.n('#dcd6c4', PG(1690, 340, 1726, 346, 1726, 381, 1690, 377));
    // 置いていった帽子
    s += near.f('#4a4a54', PA('M250 770Q250 720 320 716Q396 716 400 770Z')) + near.f('#3a3a44', PA('M236 770L430 770Q440 786 400 786L260 786Q236 786 236 770Z')) + near.f('#d0b05a', C(322, 744, 10));
    s += idk('bigfoot_1', 1360, 730, 330) + idk('ittan_1', 820, 640, 380, { rot: -6, shadow: false });
    s += `<ellipse cx="820" cy="770" rx="110" ry="14" fill="#1d1826" opacity="0.2"/>`;
    return s;
  },
  // 第5章 人間の都。最初に裏切った者の末裔が、王として座っている
  ch5() {
    const S = pens('#8f84a0', K);
    let s = throneRoom(S);
    s += hum('boss_ou', 900, 596, 330);
    s += hum('heishi', 560, 730, 300) + hum('heishi', 1240, 730, 300, { flip: true }) + hum('kidotai', 280, 790, 330) + hum('kidotai', 1520, 790, 330, { flip: true });
    return s;
  },
  // 王は王笏を置いた。煙のように薄くなり、消えていった
  ch5_end() {
    const S = pens('#8f84a0', K), { near } = S;
    let s = throneRoom(S);
    s += hum('boss_ou', 900, 596, 330, { opacity: 0.3, shadow: false });
    s += op(smoke(near, 880, 520, 2.2, '#dcd6e0', 4) + smoke(near, 980, 470, 1.6, '#dcd6e0', 3) + near.u('#dcd6e0', C(800, 590, 26), C(840, 600, 20), C(990, 596, 24), C(950, 606, 18)), 0.85);
    s += scepter(near, 900, 700, -8);
    s += idk('zashiki_1', 1330, 760, 240) + idk('kappa_1', 330, 790, 290) + idk('jinmenken_1', 570, 800, 210) + idk('bigfoot_1', 1560, 800, 370);
    return s;
  },
  // 人間は世界からいなくなった。空っぽの都と、やけに静かな朝
  ending_1() {
    const sky = '#b9bcc0', S = pens(sky, K), { far, mid, near } = S;
    let s = capitalBack(S, sky, { band1: '#cdc4b8', band2: '#dccfb0', sun: 370, sunY: 300, sunCol: '#f4e4b0', cloud: '#dcdcd8', flags: false, hill: '#8f8aa0', wallFar: '#a39cb0', ground: '#a59f9c', edge: '#b5afaa' });
    s += op(smoke(far, 300, 380, 2, '#e4e2dc', 4) + smoke(far, 1420, 330, 1.8, '#e4e2dc', 4) + smoke(far, 1120, 250, 1.4, '#e4e2dc', 3), 0.9);
    s += birds(mid, [[700, 220, 1.6], [780, 180, 1.2], [860, 240, 1.3]]);
    // 置いていかれた物（王冠・かぶと・旗）
    s += near.f('#d0b05a', PG(820, 760, 812, 706, 846, 730, 880, 696, 914, 730, 948, 706, 940, 760)) + near.f('#7f9ab5', C(880, 742, 8));
    s += near.f('#4a4a54', PA('M1300 740Q1300 680 1360 680Q1420 680 1420 740Z')) + near.f('#3a3a44', R(1290, 736, 140, 14, 6));
    s += near.f('#6a6470', `<g transform="rotate(8 300 780)">${R(170, 776, 330, 9, 4)}</g>`) + near.f('#a8504a', PG(180, 770, 300, 760, 320, 800, 200, 806));
    return s;
  },
  // 家が建ち、店が並び、夜には窓という窓に明かりがともる
  ending_2() {
    const sky = '#56608a', S = pens(sky, K), { far, mid, near } = S;
    let s = full(sky) + band('#626c92', 330, 300) + far.f('#e8e0b8', C(1480, 150, 76)) + stars(far, 201, 60, '#d8d8c8', 330);
    s += far.f('#3f4f70', hills(W, 470, 60, 202, 640)) + mid.f('#4f6a62', hills(W, 540, 20, 203, 640));
    s += tree(mid, 60, 640, 2) + tree(mid, 1760, 640, 1.8);
    s += bld('house_normal', 200, 646, 330) + bld('shop_dagashi', 560, 646, 330) + bld('shop_shokudo', 930, 646, 370) + bld('fac_sento', 1320, 646, 400) + bld('house_laundry', 1670, 646, 350);
    s += band('#7c7e90', 640, H - 640) + band('#8c8e9c', 640, 16) + near.l(LN(0, 640, W, 640));
    for (const y of [700, 770]) s += near.t(0.35, LN(0, y, W, y));
    s += lanternString(near, 60, 30, ['#c06a58', '#e6d08a']);
    s += bld('obj_lamp', 390, 700, 300) + bld('obj_lamp', 1130, 700, 300);
    s += idk('ittan_1', 1160, 250, 190, { rot: 8, shadow: false });
    s += idk('hanako_1', 1500, 760, 230) + idk('zashiki_2', 330, 770, 230) + idk('kappa_2', 720, 790, 280) + idk('kuchisake_1', 1010, 800, 280) + idk('tsuchinoko_1', 1300, 810, 160);
    return s;
  },
  // その街はこう呼ばれている。──未確認大都市
  ending_3() {
    const sky = '#a9a8c4', S = pens(sky, K), { far, mid, near } = S;
    let s = full(sky) + band('#c0b4c4', 230, 150) + band('#d8c4b4', 380, 140) + far.f('#f0dca8', C(1380, 330, 90));
    s += cloud(far, 300, 110, 1.8, '#d8d4e0') + cloud(far, 1100, 80, 1.5, '#d8d4e0');
    // 奥: 高い建物
    const r = rng(301);
    for (let x = -20; x < W; ) { const w = 80 + r() * 90, h = 180 + r() * 250; s += building(far, x, 520, w, h, { wall: '#7f7f9c', win: '#a9a8c4', lit: '#e8d48a', litRate: 0.35, rows: Math.round(h / 46), cols: 3, seed: x, cap: '#6a6a88' }); x += w + r() * 16; }
    s += tower(far, 880, 520, 70, 380, '#8a5060', '#8f8fb0') + flag(far, 880, 49, 50, '#d0b05a', 44);
    // 中: 街なみ（今ある建物の絵を並べる）
    const row1 = ['fac_eiga', 'shop_gofuku', 'fac_shiyakusho', 'shop_ame', 'fac_kojo', 'shop_tokoya', 'school', 'shop_niku', 'fac_eki', 'shop_sakana', 'fac_yubin'];
    s += band(mix('#8fa070', sky, 0.4), 500, 60);
    row1.forEach((b, i) => { s += bld(b, 60 + i * 170, 520, 170, { opacity: 0.72 }); });
    s += band(mix('#8fa070', sky, 0.2), 520, 130) + mid.t(0.5, LN(0, 520, W, 520));
    const row2 = ['house_normal', 'shop_dagashi', 'fac_sento', 'shop_shokudo', 'house_laundry', 'shop_sakaya', 'fac_seizai', 'shop_yaoya', 'house_old', 'kobo'];
    row2.forEach((b, i) => { s += bld(b, 100 + i * 185, 612, 205); });
    for (const x of [8, 380, 760, 1120, 1500, 1780]) s += bld('obj_tree', x, 618, 150);
    // 手前: 丘の上で、みんなで
    s += near.f('#86a064', PA(`M-20 ${H + 10}L-20 660Q450 590 900 610Q1350 590 1820 660L1820 ${H + 10}Z`)) + tufts(near, 302, '#6a8a50', 806, 836, 10) + flowers(near, 303, 650, 700, 8);
    s += car(near, 250, 790, 300);
    const g = [['bigfoot_1', 520, 772, 250], ['nessie_1', 1640, 780, 250], ['kuchisake_1', 720, 776, 220], ['hanako_1', 1420, 780, 190], ['chupacabra_1', 1240, 776, 220], ['ittan_1', 1070, 600, 180], ['kappa_1', 900, 800, 220], ['zashiki_1', 1080, 806, 185], ['jinmenken_1', 610, 820, 160], ['tsuchinoko_1', 1330, 824, 120]];
    for (const [id, x, y, h] of g) s += idk(id, x, y, h, id === 'ittan_1' ? { shadow: false, rot: -6 } : undefined);
    return s;
  },
  // 深夜になると、消えたはずの人間の影が、もういちど砦に立つという噂
  ending_4() {
    const sky = '#454e70', S = pens(sky, K), { far, mid, near } = S;
    let s = full(sky) + band('#505a7c', 340, 300) + far.f('#e8e0b8', C(1150, 250, 150)) + stars(far, 401, 70, '#c8c8c0', 420);
    s += cloud(far, 420, 160, 2.2, '#5f6a8c') + cloud(far, 1560, 120, 1.8, '#5f6a8c');
    s += mountains(far, W, 520, 220, 402, 640, '#333c5c', null, 380) + mid.f('#3f5058', hills(W, 560, 24, 403, 640));
    s += pine(mid, 260, 640, 1.8, { leaf: '#3a5550', trunk: '#4a4048' }) + pine(mid, 470, 640, 1.3, { leaf: '#3a5550', trunk: '#4a4048' }) + pine(mid, 1700, 640, 1.6, { leaf: '#3a5550', trunk: '#4a4048' });
    // 砦と、その上に立つ影
    const sh = { filter: 'brightness(0)', opacity: 0.62, shadow: false };
    s += hum('heishi', 980, 318, 150, { ...sh, flip: true }) + hum('boss_ou', 1150, 318, 170, { ...sh, flip: true }) + hum('kidotai', 1320, 318, 150, sh);
    s += fort(near, 1150, 640, 520, 300, '#5f5a6c') + flag(near, 1370, 312, 130, '#8a4a48', 70);
    s += band('#4f5f5a', 640, H - 640) + near.l(LN(0, 640, W, 640)) + band('#45544f', 790, 50) + near.t(0.6, LN(0, 790, W, 790)) + tufts(near, 404, '#3a4f48', 800, 836, 12);
    s += hum('ryoshi', 760, 700, 200, sh) + hum('heishi', 1560, 706, 210, { ...sh, flip: true });
    s += `<rect x="500" y="610" width="1400" height="36" rx="18" fill="#aab4c8" opacity="0.28"/><rect x="-60" y="690" width="900" height="30" rx="15" fill="#aab4c8" opacity="0.22"/>`;
    s += hitodama(near, 620, 470, 1) + hitodama(near, 1640, 520, 0.8);
    s += idk('jinmenken_1', 420, 800, 210) + idk('zashiki_1', 200, 790, 240);
    return s;
  },
};

const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SCENES);
for (const id of ids) {
  save(join(ROOT, 'art_src', 'story', `${id}.svg`), svgDoc(W, H, SCENES[id]()));
  await shot(`http://localhost:8000/art_src/story/${id}.svg`, join(ROOT, 'assets', 'story', `${id}.png`), W, H);
  console.log('story', id);
}
