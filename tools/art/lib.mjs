// 絵をコードで作るための共通の部品（背景・紙芝居用）。依存ライブラリ無し。
// 絵柄: 均一な太さの黒い輪郭線（#1d1826）、陰影のない平塗り、丸みのある単純な形、くすんだ色。
// 使い方: const P = pen({ sw: 2.5, fade: 0.3, sky }) で「層のペン」を作り、P.f(色, 図形...) で輪郭線つきの図形を描く。
//   fade が大きいほど空の色に近づく（奥の層ほど薄くする）。図形は R/C/E/PG/PA などの関数で作る（色を持たないSVGの部品）。
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { dirname } from 'node:path';

export const INK = '#1d1826';
export const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const n = (v) => Math.round(v * 10) / 10;

// 毎回同じ絵になる乱数
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// 明るさ（0〜255）
export const luma = (c) => { const [r, g, b] = rgb(c); return 0.299 * r + 0.587 * g + 0.114 * b; };

// ---- 色を持たない図形 ----
export const R = (x, y, w, h, r = 0) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ''}/>`;
export const C = (x, y, r) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
export const E = (x, y, rx, ry, rot = 0) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}"${rot ? ` transform="rotate(${rot} ${n(x)} ${n(y)})"` : ''}/>`;
export const PG = (...p) => `<polygon points="${p.flat(9).map(n).join(' ')}"/>`;
export const PL = (...p) => `<polyline points="${p.flat(9).map(n).join(' ')}"/>`;
export const PA = (d) => `<path d="${d}"/>`;
export const LN = (x1, y1, x2, y2) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
export const G = (inner, attr = '') => `<g ${attr}>${[inner].flat(9).join('')}</g>`;
export const TR = (inner, x, y, s = 1, flip = false) => `<g transform="translate(${n(x)} ${n(y)}) scale(${flip ? -s : s} ${s})">${[inner].flat(9).join('')}</g>`;

// ---- 層のペン ----
export function pen({ sw = 3, fade = 0, sky = '#ffffff', inkFade = fade * 0.85 } = {}) {
  const ink = mix(INK, sky, inkFade);
  const c = (col) => (fade ? mix(col, sky, fade) : col);
  const J = (s) => s.flat(9).join('');
  const st = (w) => `stroke="${ink}" stroke-width="${n(w)}" stroke-linejoin="round" stroke-linecap="round"`;
  return {
    sw, ink, c, fade, sky,
    f: (fill, ...s) => `<g fill="${c(fill)}" ${st(sw)}>${J(s)}</g>`, // 輪郭線つき
    fw: (k, fill, ...s) => `<g fill="${c(fill)}" ${st(sw * k)}>${J(s)}</g>`, // 輪郭線の太さを変える（小さい物用）
    n: (fill, ...s) => `<g fill="${c(fill)}">${J(s)}</g>`, // 輪郭線なし（模様など）
    l: (...s) => `<g fill="none" ${st(sw)}>${J(s)}</g>`, // 線だけ
    t: (k, ...s) => `<g fill="none" ${st(sw * k)}>${J(s)}</g>`, // 太さを変えた線
    lc: (col, k, ...s) => `<g fill="none" stroke="${c(col)}" stroke-width="${n(sw * k)}" stroke-linejoin="round" stroke-linecap="round">${J(s)}</g>`, // 色つきの線
    // 重なった図形をひとかたまりにして、外側だけに輪郭線を付ける
    u: (fill, ...s) => `<g fill="${ink}" ${st(sw * 2)}>${J(s)}</g><g fill="${c(fill)}">${J(s)}</g>`,
  };
}
// 奥・中・手前の3本のペン（k は線の太さの倍率）
export function pens(sky, k = 1) {
  return {
    far: pen({ sw: 1.3 * k, fade: 0.6, sky }),
    mid: pen({ sw: 2 * k, fade: 0.28, sky }),
    near: pen({ sw: 2.6 * k, fade: 0, sky }),
  };
}

// ---- 地形・空 ----
// なだらかな丘の形（下は bottom まで塗る）
export function hills(w, y, amp, seed, bottom, step = 16) {
  const r = rng(seed);
  const a = [r() * 6, r() * 6, r() * 6], k = [0.003 + r() * 0.003, 0.009 + r() * 0.005, 0.021 + r() * 0.01];
  let d = `M-20 ${n(bottom)}`;
  for (let x = -20; x <= w + 20; x += step) {
    const yy = y - amp * (0.6 * Math.sin(k[0] * x + a[0]) + 0.3 * Math.sin(k[1] * x + a[1]) + 0.1 * Math.sin(k[2] * x + a[2]));
    d += `L${n(x)} ${n(yy)}`;
  }
  return PA(`${d}L${w + 20} ${n(bottom)}Z`);
}
// とがった山なみ。snow に色を渡すと雪をかぶせる
export function mountains(P, w, y, amp, seed, bottom, fill, snow = null, pw = 220) {
  const r = rng(seed);
  const pts = [[-60, y]], peaks = [];
  let x = -60;
  while (x < w + 60) {
    const ww = pw * (0.6 + r() * 0.8), ph = amp * (0.55 + r() * 0.45), px = x + ww * (0.4 + r() * 0.2);
    const L = pts[pts.length - 1];
    x += ww;
    const Rt = [x, y - amp * r() * 0.25];
    pts.push([px, y - ph], Rt);
    peaks.push([L, [px, y - ph], Rt]);
  }
  let s = P.f(fill, PG(pts, w + 60, bottom, -60, bottom));
  if (snow) {
    for (const [L, p, Rt] of peaks) {
      const t = 0.3, a = [p[0] + (L[0] - p[0]) * t, p[1] + (L[1] - p[1]) * t], b = [p[0] + (Rt[0] - p[0]) * t, p[1] + (Rt[1] - p[1]) * t];
      const m = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      const z = (b[0] - a[0]) * 0.12;
      s += P.f(snow, PG(a, p, b, m(0.75)[0], m(0.75)[1] - z, m(0.5)[0], m(0.5)[1] + z * 0.4, m(0.25)[0], m(0.25)[1] - z));
    }
  }
  return s;
}
export function cloud(P, x, y, s, fill) {
  return P.u(fill, E(x, y, 62 * s, 20 * s), E(x - 38 * s, y + 6 * s, 40 * s, 15 * s), E(x + 46 * s, y + 5 * s, 44 * s, 16 * s), E(x + 4 * s, y - 13 * s, 36 * s, 19 * s));
}
// もくもくした煙（下から上へ大きくなる）
export function smoke(P, x, y, s, fill, count = 3) {
  const a = [];
  for (let i = 0; i < count; i++) a.push(C(x + (i % 2 ? 10 : -6) * s * (i + 1) * 0.5, y - i * 22 * s, (10 + i * 6) * s));
  return P.u(fill, a);
}

// ---- 草木・石 ----
export function tree(P, x, y, s, o = {}) {
  const { leaf = '#5f7f56', trunk = '#6a5444' } = o;
  return P.f(trunk, PG(x - 9 * s, y, x - 6 * s, y - 60 * s, x + 6 * s, y - 60 * s, x + 9 * s, y))
    + P.u(leaf, C(x, y - 96 * s, 40 * s), C(x - 32 * s, y - 76 * s, 28 * s), C(x + 32 * s, y - 76 * s, 28 * s), C(x - 16 * s, y - 116 * s, 26 * s), C(x + 20 * s, y - 112 * s, 24 * s));
}
export function pine(P, x, y, s, o = {}) {
  const { leaf = '#4f6f5a', trunk = '#6a5444' } = o;
  return P.f(trunk, R(x - 6 * s, y - 34 * s, 12 * s, 34 * s))
    + P.u(leaf, PG(x - 44 * s, y - 28 * s, x, y - 96 * s, x + 44 * s, y - 28 * s), PG(x - 34 * s, y - 66 * s, x, y - 128 * s, x + 34 * s, y - 66 * s), PG(x - 24 * s, y - 104 * s, x, y - 158 * s, x + 24 * s, y - 104 * s));
}
export function bamboo(P, x, y, h, o = {}) {
  const { stalk = '#7f9a5a', leaf = '#6a8a52', count = 4, seed = 1 } = o;
  const r = rng(seed * 77 + Math.round(x));
  let s = '';
  const tops = [];
  for (let i = 0; i < count; i++) {
    const bx = x + (i - count / 2) * 22 + r() * 8, hh = h * (0.8 + r() * 0.25), lean = (r() - 0.5) * 24;
    s += P.f(stalk, PG(bx - 4, y, bx - 3 + lean, y - hh, bx + 3 + lean, y - hh, bx + 4, y));
    for (let j = 1; j < 5; j++) s += P.t(0.6, LN(bx - 4 + lean * j / 5, y - hh * j / 5, bx + 4 + lean * j / 5, y - hh * j / 5));
    tops.push(E(bx + lean, y - hh, 30, 16, -20), E(bx + lean + 18, y - hh + 22, 26, 13, 25), E(bx + lean - 20, y - hh + 26, 26, 13, -30));
  }
  return s + P.u(leaf, tops);
}
export function bush(P, x, y, s, fill = '#6a8a5a') {
  return P.f(fill, PA(`M${n(x - 42 * s)} ${n(y)}C${n(x - 54 * s)} ${n(y - 30 * s)} ${n(x - 28 * s)} ${n(y - 46 * s)} ${n(x - 12 * s)} ${n(y - 36 * s)}C${n(x - 4 * s)} ${n(y - 60 * s)} ${n(x + 28 * s)} ${n(y - 54 * s)} ${n(x + 22 * s)} ${n(y - 32 * s)}C${n(x + 46 * s)} ${n(y - 40 * s)} ${n(x + 54 * s)} ${n(y - 10 * s)} ${n(x + 42 * s)} ${n(y)}Z`));
}
export function rock(P, x, y, s, fill = '#8a8a88') {
  return P.f(fill, PA(`M${n(x - 32 * s)} ${n(y)}L${n(x - 26 * s)} ${n(y - 18 * s)}Q${n(x - 12 * s)} ${n(y - 36 * s)} ${n(x + 8 * s)} ${n(y - 30 * s)}L${n(x + 26 * s)} ${n(y - 16 * s)}L${n(x + 34 * s)} ${n(y)}Z`));
}
export function grass(P, x, y, s, fill = '#6f8a55') {
  return P.fw(0.55, fill, PG(x - 14 * s, y, x - 12 * s, y - 13 * s, x - 6 * s, y - 4 * s, x, y - 20 * s, x + 6 * s, y - 4 * s, x + 12 * s, y - 12 * s, x + 14 * s, y));
}
// 葦（がま）のしげみ
export function reeds(P, x, y, s, o = {}) {
  const { fill = '#7a8f58', head = '#6a4f3a', count = 5, seed = 3 } = o;
  const r = rng(seed * 31 + Math.round(x));
  let out = '';
  for (let i = 0; i < count; i++) {
    const bx = x + (i - count / 2) * 15 * s, h = (50 + r() * 40) * s, lean = (r() - 0.5) * 20 * s;
    out += P.fw(0.6, fill, PG(bx - 5 * s, y, bx + lean, y - h, bx + 5 * s, y));
    if (i % 2 === 0) out += P.fw(0.6, head, R(bx + lean * 0.9 - 4.5 * s, y - h - 4 * s, 9 * s, 24 * s, 4.5 * s));
  }
  return out;
}

// ---- 建物・道具 ----
// 家。x は中心、y は地面。kind: 'thatch'（かやぶき）/ 'tile'（かわら）/ 'gable'（三角屋根）
export function house(P, x, y, w, h, o = {}) {
  const { wall = '#b5a586', roof = '#5f5a66', door = '#6a5440', win = '#d6bb6a', kind = 'tile', chimney = false } = o;
  const wh = h * 0.5, e = w * 0.1, L = x - w / 2, top = y - h;
  let s = '';
  if (chimney) s += P.f(mix(wall, '#555555', 0.4), R(x + w * 0.2, top + h * 0.05, w * 0.1, h * 0.3));
  s += P.f(wall, R(L, y - wh, w, wh));
  s += P.f(door, R(x - w * 0.08, y - wh * 0.64, w * 0.16, wh * 0.64));
  for (const wx of [L + w * 0.1, L + w * 0.7]) {
    s += P.f(win, R(wx, y - wh * 0.72, w * 0.2, wh * 0.38));
    s += P.t(0.6, LN(wx + w * 0.1, y - wh * 0.72, wx + w * 0.1, y - wh * 0.34), LN(wx, y - wh * 0.53, wx + w * 0.2, y - wh * 0.53));
  }
  if (kind === 'thatch') {
    s += P.f(roof, PA(`M${n(L - e)} ${n(y - wh)}Q${n(L + w * 0.06)} ${n(top + h * 0.04)} ${n(L + w * 0.3)} ${n(top)}L${n(L + w * 0.7)} ${n(top)}Q${n(L + w * 0.94)} ${n(top + h * 0.04)} ${n(L + w + e)} ${n(y - wh)}Z`));
    s += P.f(mix(roof, '#3a3030', 0.35), R(L + w * 0.26, top - h * 0.05, w * 0.48, h * 0.08, h * 0.03));
  } else if (kind === 'gable') {
    s += P.f(roof, PG(L - e, y - wh, x, top, L + w + e, y - wh));
  } else {
    s += P.f(roof, PG(L - e, y - wh, L + w * 0.18, top, L + w * 0.82, top, L + w + e, y - wh));
    s += P.t(0.6, LN(L + w * 0.05, y - wh - (h - wh) * 0.5, L + w * 0.95, y - wh - (h - wh) * 0.5));
  }
  return s;
}
// 四角い建物。x は左、y は地面。窓を rows×cols で並べる
export function building(P, x, y, w, h, o = {}) {
  const { wall = '#9a9aa5', win = '#6f7a90', lit = '#d6bb6a', litRate = 0, rows = 3, cols = 3, seed = 1, cap = null, base = null } = o;
  const r = rng(seed * 131 + Math.round(x));
  let s = P.f(wall, R(x, y - h, w, h));
  if (cap) s += P.f(cap, R(x - w * 0.03, y - h - h * 0.04, w * 1.06, Math.max(6, h * 0.05)));
  const mx = w * 0.12, my = h * 0.1, cw = (w - mx * 2) / cols, ch = (h * (base ? 0.72 : 0.86) - my) / rows;
  const a = [], b = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) (r() < litRate ? b : a).push(R(x + mx + j * cw + cw * 0.18, y - h + my + i * ch + ch * 0.15, cw * 0.64, ch * 0.6));
  s += P.f(win, a) + (b.length ? P.f(lit, b) : '');
  if (base) s += P.f(base, R(x, y - h * 0.2, w, h * 0.2));
  return s;
}
// 木の柵。x は左、y は地面
export function fence(P, x, y, w, h, fill = '#8a7358', gap = 44) {
  let s = P.f(fill, R(x, y - h * 0.78, w, h * 0.14), R(x, y - h * 0.4, w, h * 0.14));
  const a = [];
  for (let px = x; px <= x + w + 0.1; px += gap) a.push(R(px - 4, y - h, 8, h, 2));
  return s + P.f(fill, a);
}
// 電柱。y は地面
export function pole(P, x, y, h, fill = '#77706a') {
  return P.f(fill, R(x - 5, y - h, 10, h), R(x - 34, y - h + 16, 68, 6), R(x - 26, y - h + 36, 52, 6))
    + P.f('#b9b9b0', R(x - 31, y - h + 8, 6, 8), R(x + 25, y - h + 8, 6, 8), R(x - 4, y - h - 8, 8, 8));
}
// たるんだ電線（点を順につなぐ）
export function wires(P, pts, sag = 18) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    d += `M${n(x1)} ${n(y1)}Q${n((x1 + x2) / 2)} ${n((y1 + y2) / 2 + sag)} ${n(x2)} ${n(y2)}`;
  }
  return P.t(0.55, PA(d));
}
// 街灯。y は地面
export function lamp(P, x, y, h, o = {}) {
  const { fill = '#4f4f5a', light = '#e0c878' } = o;
  return P.f(fill, R(x - 4, y - h, 8, h), R(x - 9, y - 10, 18, 10, 2))
    + P.f(light, PG(x - 12, y - h, x - 8, y - h - 22, x + 8, y - h - 22, x + 12, y - h))
    + P.f(fill, PG(x - 15, y - h - 22, x, y - h - 34, x + 15, y - h - 22));
}
// 旗。y は地面（さおの根元）
export function flag(P, x, y, h, fill = '#a8504a', w = 46, dir = 1) {
  return P.f('#6a6470', R(x - 2.5, y - h, 5, h))
    + P.f(fill, PG(x + 2.5 * dir, y - h + 2, x + (w + 2.5) * dir, y - h + 2 + w * 0.22, x + 2.5 * dir, y - h + 2 + w * 0.5));
}
// 石どうろう
export function toro(P, x, y, s, fill = '#9a9a94', light = '#d6bb6a') {
  return P.f(fill, R(x - 14 * s, y - 8 * s, 28 * s, 8 * s), R(x - 6 * s, y - 40 * s, 12 * s, 32 * s), R(x - 14 * s, y - 62 * s, 28 * s, 22 * s))
    + P.f(light, R(x - 7 * s, y - 57 * s, 14 * s, 12 * s))
    + P.f(fill, PG(x - 24 * s, y - 62 * s, x, y - 82 * s, x + 24 * s, y - 62 * s), C(x, y - 84 * s, 5 * s));
}

// ---- 書き出し ----
export function svgDoc(w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${[body].flat(9).join('')}</svg>\n`;
}
export function save(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}
// ヘッドレスのChromeで url を w×h の画像にする
export function shot(url, out, w, h) {
  mkdirSync(dirname(out), { recursive: true });
  return new Promise((ok, ng) => {
    execFile(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--window-size=${w},${h}`, '--virtual-time-budget=5000', `--screenshot=${out}`, url], (e) => (e ? ng(e) : ok(out)));
  });
}

// ---- 家具用の追加（tools/art/furniture.mjs） ----
// 太さのある線（ひも・腕木・取っ手など）。d はパス。輪郭線つき
export function tube(P, d, width, fill) {
  const a = 'fill="none" stroke-linejoin="round" stroke-linecap="round"';
  return `<path d="${d}" ${a} stroke="${P.ink}" stroke-width="${n(width + P.sw * 2)}"/><path d="${d}" ${a} stroke="${P.c(fill)}" stroke-width="${n(width)}"/>`;
}
// 星・歯車・輪（穴あき）の形
export function star(x, y, r, rot = -90, k = 0.45) {
  const p = [];
  for (let i = 0; i < 10; i++) { const a = (rot + i * 36) * Math.PI / 180, rr = i % 2 ? r * k : r; p.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  return PG(p);
}
export function gear(x, y, r, teeth = 8, k = 0.8) {
  const p = [], st = 360 / teeth;
  for (let i = 0; i < teeth; i++) for (const [da, rr] of [[-0.22, r], [0.22, r], [0.3, r * k], [0.7, r * k]]) { const a = (i + da) * st * Math.PI / 180; p.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  return PG(p);
}
export const ring = (x, y, rx, ry, ix, iy, dy = 0) => `<path fill-rule="evenodd" d="M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(rx * 2)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-rx * 2)} 0ZM${n(x - ix)} ${n(y + dy)}a${n(ix)} ${n(iy)} 0 1 0 ${n(ix * 2)} 0a${n(ix)} ${n(iy)} 0 1 0 ${n(-ix * 2)} 0Z"/>`;
// shape（色を持たない図形）の内側だけに inner を描く
let clipN = 0;
export function clipIn(shape, inner) {
  const id = `cl${++clipN}`;
  return `<clipPath id="${id}">${shape}</clipPath><g clip-path="url(#${id})">${[inner].flat(9).join('')}</g>`;
}
// たくさんのSVGを、透過PNGにまとめて書き出す。jobs: [{ svg: SVGファイルの絶対パス, out: PNGの絶対パス, w, h }]
// 1枚の透明なページに並べてヘッドレスChromeで撮り、python3 の PIL で切り分ける（1枚ずつ起動するより速い）。
export async function renderSheet(jobs, tmp, pageW = 1600, pageH = 1200) {
  const { execFileSync } = await import('node:child_process');
  mkdirSync(tmp, { recursive: true });
  const pages = [[]];
  let x = 0, y = 0, rowH = 0;
  for (const j of jobs) {
    if (x + j.w > pageW) { x = 0; y += rowH + 4; rowH = 0; }
    if (y + j.h > pageH) { pages.push([]); x = 0; y = 0; rowH = 0; }
    pages[pages.length - 1].push({ ...j, x, y });
    x += j.w + 4;
    rowH = Math.max(rowH, j.h);
  }
  const cuts = [];
  for (let i = 0; i < pages.length; i++) {
    const html = `${tmp}/sheet${i}.html`, png = `${tmp}/sheet${i}.png`;
    writeFileSync(html, `<!DOCTYPE html><html><body style="margin:0;background:transparent">${pages[i].map((j) => `<img src="file://${encodeURI(j.svg)}" style="position:absolute;left:${j.x}px;top:${j.y}px;width:${j.w}px;height:${j.h}px">`).join('')}</body></html>`);
    await new Promise((ok, ng) => execFile(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--default-background-color=00000000', `--window-size=${pageW},${pageH}`, `--screenshot=${png}`, `file://${html}`], (e) => (e ? ng(e) : ok())));
    for (const j of pages[i]) cuts.push([png, j.x, j.y, j.w, j.h, j.out]);
  }
  writeFileSync(`${tmp}/cuts.json`, JSON.stringify(cuts));
  execFileSync('python3', ['-c', `
import json, os
from PIL import Image
cache = {}
for png, x, y, w, h, out in json.load(open(${JSON.stringify(`${tmp}/cuts.json`)})):
    im = cache.get(png) or Image.open(png).convert('RGBA')
    cache[png] = im
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.crop((x, y, x + w, y + h)).save(out)
`]);
  return jobs.length;
}
