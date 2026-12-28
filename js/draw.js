// 描画の共通部品。画像が無いときは仮の絵（色付きの図形＋名前の文字）を出す。
import { IDK_BY_ID, ROLES } from '../data/idk.js';
import { SHINY } from '../data/shiny.js';
import { CHAR_COLOR } from '../data/charColor.js';
import { ITEM_BY_ID, EVIDENCE_BY_ID } from '../data/items.js';

const cache = new Map();

// 画像を読み込む。まだ読めていない・ファイルが無い場合は null を返す。
export function getImage(path) {
  let e = cache.get(path);
  if (!e) {
    e = { img: null, ok: false };
    if (typeof Image !== 'undefined') {
      e.img = new Image();
      // 読みこんだら、先に絵を広げておく（はじめて描く瞬間に広げると、携帯では一瞬止まる）
      e.img.onload = () => { const done = () => { e.ok = true; }; if (e.img.decode) e.img.decode().then(done, done); else done(); };
      e.img.src = path;
    }
    cache.set(path, e);
  }
  return e.ok ? e.img : null;
}

// 画像の外側に細い縁取りを付けたもの（一度作ったら使い回す）。
// dark=true は未発見用: 中を黒く塗りつぶし、縁取りはうすい色にする。
const OUTLINE_RATIO = 0.022; // 縁取りの太さ（画像の幅に対する割合）
const outlineCache = new Map();
// edge=縁取りの色 / ghost=true で足元を半透明にする（幽霊らしく）
// glow=色 で、外側にぼんやりした光を付ける（作り置きの絵に焼きこむ。毎コマぼかすと携帯で重い）
function outlined(img, key, dark = false, { edge: edgeColor = '#ffffff', ghost = false, ratio = OUTLINE_RATIO, white = false, glow = null } = {}) {
  const ck = `${key}:${white ? 'w' : dark ? 'd' : 'n'}${glow || ''}`; // white … 形ぜんたいを白く塗ったもの（命中の一瞬の光）
  let o = outlineCache.get(ck);
  if (!o) {
    const t = Math.max(1, Math.round(img.width * ratio));
    const blur = glow ? Math.round(img.width * 0.07) : 0;
    const pad = t + 2 + blur * 2;
    // 画像の形を1色で塗ったもの
    const tint = (color) => {
      const m = document.createElement('canvas');
      m.width = img.width;
      m.height = img.height;
      const g = m.getContext('2d');
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = color;
      g.fillRect(0, 0, m.width, m.height);
      return m;
    };
    const edge = tint(dark ? '#4a4266' : edgeColor);
    const c = document.createElement('canvas');
    c.width = img.width + pad * 2;
    c.height = img.height + pad * 2;
    const g = c.getContext('2d');
    if (blur && !white) { g.save(); g.shadowColor = glow; g.shadowBlur = blur; g.drawImage(edge, pad, pad); g.drawImage(edge, pad, pad); g.restore(); }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.drawImage(edge, pad + Math.cos(a) * t, pad + Math.sin(a) * t);
    }
    const body = white ? tint('#ffffff') : dark ? tint('#0c0912') : img;
    g.drawImage(body, pad, pad);
    // 途中で使った絵は、すぐにメモリを返す（携帯は、絵のメモリが少ない）
    edge.width = edge.height = 0;
    if (body !== img) body.width = body.height = 0;
    if (ghost && !dark) {
      // 下から3割を、下へ行くほど透けさせる
      const fade = g.createLinearGradient(0, c.height * 0.68, 0, c.height);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(0,0,0,0.8)');
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = fade;
      g.fillRect(0, c.height * 0.68, c.width, c.height * 0.32);
      g.globalCompositeOperation = 'source-over';
    }
    o = { canvas: c, pad };
    outlineCache.set(ck, o);
  }
  return o;
}

// 縁取りつきの画像を、表示する大きさに近い大きさまで縮めたもの（64・128・256…の段階で作り置き）。
// 500px 四方の絵を毎回小さく描くより速く、縮小もきれいになる。
// いまの拡大率（回転していても正しく出す。横向きに寝かせたときに絵が粗くならないように）
function scaleOf(ctx) {
  const m = ctx.getTransform();
  return Math.hypot(m.a, m.b);
}
function shrunk(o, px) {
  let size = 64;
  while (size < px && size < o.canvas.width) size *= 2;
  if (size >= o.canvas.width) return o.canvas;
  o.small ||= {};
  let c = o.small[size];
  if (!c) {
    c = o.small[size] = document.createElement('canvas');
    c.width = size;
    c.height = Math.round((size * o.canvas.height) / o.canvas.width);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(o.canvas, 0, 0, c.width, c.height);
  }
  return c;
}

// ---- 色違い（data/shiny.js）: いまの絵の色を変えた絵を作る。一度作ったら使い回す ----
// 白・灰色・黒（輪郭線）と肌の色は変えない。第1・第2形態は差し色だけを決まった色に、第3・第4形態は全体の色相を回す。
const shinyCache = new Map();
export function shinyCanvas(img, id, form) {
  const key = `${id}_${form}_${img.width}`;
  let c = shinyCache.get(key);
  if (c) return c;
  const def = SHINY.colors[IDK_BY_ID[id]?.art || id] || SHINY.colors[id] || { hue: 200, shift: 150 };
  c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  const rotate = form >= 3 || def.rotate12;
  const tint = (def.tint || []).includes(form);
  const darkBody = (def.dark || []).includes(form); // 差し色の無い絵: 灰色の所に、うすく色をのせる
  const toRgb = (nh, s, l) => {
    const cc = (1 - Math.abs(2 * l - 1)) * s;
    const x = cc * (1 - Math.abs(((nh / 60) % 2) - 1));
    const m = l - cc / 2;
    const [r2, g2, b2] = nh < 60 ? [cc, x, 0] : nh < 120 ? [x, cc, 0] : nh < 180 ? [0, cc, x] : nh < 240 ? [0, x, cc] : nh < 300 ? [x, 0, cc] : [cc, 0, x];
    return [Math.round((r2 + m) * 255), Math.round((g2 + m) * 255), Math.round((b2 + m) * 255)];
  };
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) continue;
    const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
    const max = Math.max(r, gr, b), min = Math.min(r, gr, b);
    const l = (max + min) / 2;
    const dlt = max - min;
    const s = dlt < 0.001 ? 0 : dlt / (1 - Math.abs(2 * l - 1) || 1);
    if (s < 0.2 || dlt < 0.06 || l < 0.13 || l > 0.93) {
      // 白・灰色・黒は変えない。ただし差し色の無い絵は、中くらいの灰色（模様や影）に色をのせる
      if (tint && l > 0.3 && l < 0.84 && s < 0.2) [d[i], d[i + 1], d[i + 2]] = toRgb(def.hue, 0.42, l);
      else if (darkBody && l < 0.13) [d[i], d[i + 1], d[i + 2]] = toRgb(def.hue, 0.55, 0.19); // 体がまっ黒な絵（ドッペルゲンガー）は、黒い所を暗い色に
      continue;
    }
    let h = max === r ? ((gr - b) / dlt) % 6 : max === gr ? (b - r) / dlt + 2 : (r - gr) / dlt + 4;
    h = (h * 60 + 360) % 360;
    if (!def.noSkin && h >= 10 && h <= 38 && l >= 0.6) continue; // 肌の色は変えない
    if (def.only && (h < def.only[0] || h > def.only[1])) continue; // 決まった色合いの所だけ変える（ポンダ: 紫の所だけ。笹やキノコは変えない）
    [d[i], d[i + 1], d[i + 2]] = toRgb((rotate ? h + def.shift : def.hue) % 360, s, l);
  }
  g.putImageData(data, 0, 0);
  shinyCache.set(key, c);
  return c;
}

const FONT = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif';

// 文字の指定は作り置きする（毎回つくると、1フレームに何百回も文字列を組み立てることになる）
const fontCache = new Map();
// 文字の大きさ（設定の「文字の大きさ：ふつう／大きい」）。大きいときは、どの文字も少し大きく描く（枠からはみ出さないよう、上げ幅は小さめ）
let textScale = 1;
export function setTextScale(v) { textScale = v; }
export function font(ctx, px, bold = true) {
  if (textScale !== 1) px = Math.round(px * textScale);
  const key = bold ? px : -px;
  let f = fontCache.get(key);
  if (!f) fontCache.set(key, (f = `${bold ? 'bold ' : ''}${px}px ${FONT}`));
  ctx.font = f;
}

// 文字を1行描く。opts: size, color, align, bold, maxW, outline, alpha
export function text(ctx, str, x, y, { size = 20, color = '#f4efe6', align = 'left', bold = true, maxW, outline = false, alpha = 1 } = {}) {
  font(ctx, size, bold);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (!outline && alpha === 1) {
    // ふつうの文字（大半はこれ）は、状態の保存と復元をはぶいて速く描く
    ctx.fillStyle = color;
    ctx.fillText(str, x, y, maxW);
    return;
  }
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (outline) {
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(15,10,25,0.85)';
    ctx.strokeText(str, x, y, maxW);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y, maxW);
  ctx.restore();
}

// 幅に合わせて折り返して描く。次の行の y を返す。
// 折り返しの位置は一度計算したらおぼえておく（同じ文を毎フレーム1文字ずつ測り直さない）。
const wrapCache = new Map();
function wrapLines(ctx, str, maxW, size, bold) {
  const key = `${size}|${bold}|${maxW}|${str}`;
  let lines = wrapCache.get(key);
  if (lines) return lines;
  font(ctx, size, bold);
  lines = [];
  let line = '';
  for (const ch of str) {
    // 行の頭に句読点やとじ括弧が来ないようにする
    if (ch === '\n' || (ctx.measureText(line + ch).width > maxW && !'、。）」！？…'.includes(ch))) {
      lines.push(line);
      line = ch === '\n' ? '' : ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  if (wrapCache.size > 400) wrapCache.clear();
  wrapCache.set(key, lines);
  return lines;
}
export function wrapText(ctx, str, x, y, maxW, lineH, opts = {}) {
  const o = { bold: false, ...opts };
  for (const line of wrapLines(ctx, str, maxW, o.size || 20, o.bold)) {
    text(ctx, line, x, y, o);
    y += lineH;
  }
  return y;
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, r, { fill = '#2a2438', stroke = 'rgba(255,255,255,0.25)', radius = 12, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  rr(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

// ---- キャラクターの色で枠を染める（戦闘の出撃ボタン・編成・育成） ----
const hexRgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixRgb = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
function rgbHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d < 0.001 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d < 0.001 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r, g, b].map((v) => Math.round((v + m) * 255));
}
// そのIDKのキャラクターの色（[r,g,b]）。色違いは、色違いの色合い（data/shiny.js の hue）に置きかえる
export function charRgb(id, shiny = false) {
  const base = hexRgb(CHAR_COLOR[id] || IDK_BY_ID[id]?.color || '#8a80a8');
  const sh = shiny && SHINY.colors[id];
  if (!sh) return base;
  const [, s, l] = rgbHsl(base);
  return hslRgb(sh.hue % 360, Math.max(0.55, s), Math.min(0.62, Math.max(0.45, l)));
}
export const charColor = (id, shiny = false) => `rgb(${charRgb(id, shiny).join(',')})`;
// 形態に応じて染めた枠を描く。第1形態はそのまま / 第2形態はうっすら / 第3形態ははっきり / 第4形態は第3＋金色のふちが、ゆっくり光る。
// fill … 染める前の地の色（#rrggbb）。dim … 暗くしている状態（霊力が足りない・再出撃待ち）。それでも何形態かがわかる程度に色を残す。
// 返す値: 上に書く文字に、ふちを付けたほうがよいか
export function tintPanel(ctx, r, { id, form = 1, shiny = false, fill = '#2a2438', stroke = 'rgba(255,255,255,0.25)', radius = 12, dim = false, t = 0 } = {}) {
  const k = form >= 3 ? (dim ? 0.3 : 0.6) : form === 2 ? (dim ? 0.12 : 0.22) : 0;
  let rgb = hexRgb(fill);
  if (k) {
    rgb = mixRgb(rgb, charRgb(id, shiny), k);
    // 明るい色のキャラでも白い字が沈まないよう、明るすぎる地は少し落とす
    const lum = (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) / 255;
    if (lum > 0.5) rgb = rgb.map((v) => Math.round(v * (0.5 / lum)));
  }
  const gold = form >= 4;
  if (gold) {
    // 金色のふちが、ゆっくり光る（暗くしているときは、光らせずに、うすい金色のふちだけ残す）
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.7);
    ctx.save();
    // 外側の光は、うすい線を重ねて出す（ぼかしは携帯で重いので使わない）
    if (!dim) for (let i = 3; i >= 1; i--) { rr(ctx, r.x - i * 2, r.y - i * 2, r.w + i * 4, r.h + i * 4, radius + i * 2); ctx.strokeStyle = `rgba(255,211,92,${(0.1 + pulse * 0.14) * (4 - i) / 3})`; ctx.lineWidth = 4; ctx.stroke(); }
    rr(ctx, r.x, r.y, r.w, r.h, radius);
    ctx.fillStyle = `rgb(${rgb.join(',')})`;
    ctx.fill();
    ctx.restore();
    ctx.save();
    rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, Math.max(2, radius - 1));
    ctx.strokeStyle = dim ? 'rgba(255,211,92,0.45)' : `rgb(255,${Math.round(205 + pulse * 30)},${Math.round(80 + pulse * 70)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  } else panel(ctx, r, { fill: `rgb(${rgb.join(',')})`, stroke, radius });
  return form >= 3 && !dim;
}
// 役割のしるし（枠の隅に置く小さな丸。背景の色とぶつからないよう、暗い丸の上に役割の絵をのせる）
export function drawRoleBadge(ctx, role, x, y, r = 11) {
  ctx.save();
  ctx.fillStyle = 'rgba(20,14,34,0.88)';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  drawRole(ctx, role, x, y, r * 0.62);
}

export function inRect(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function drawButton(ctx, r, label, { fill = '#3d3552', color = '#f4efe6', size = 22, enabled = true, badge = false } = {}) {
  ctx.save();
  if (!enabled) ctx.globalAlpha = 0.45;
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, { size, color, align: 'center', maxW: r.w - 12 });
  ctx.restore();
  if (badge) drawBadge(ctx, r.x + r.w - 6, r.y + 6);
}

// お知らせの印（赤い丸に「！」）
export function drawBadge(ctx, x, y) {
  ctx.fillStyle = '#ff5a5a';
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '！', x, y + 1, { size: 16, align: 'center', color: '#fff' });
}

export function drawBar(ctx, x, y, w, h, ratio, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}

export function drawStars(ctx, n, max, x, y, size = 18, color = '#ffd35c') {
  for (let i = 0; i < max; i++) {
    text(ctx, i < n ? '★' : '☆', x + i * (size + 2), y, { size, color: i < n ? color : '#6a6480' });
  }
}

// IDKを1体描く。(x, y) は体の中心、r は半径、facing は 1=右向き / -1=左向き。
// form は形態番号。silhouette=true で黒塗り（未発見）。
// 仮の絵の色の決まり: 第1・第2形態は白黒＋差し色1色。第3形態は多色＋光の縁取り。
// 絵の一部を作り変えたもの（作り置き）。dark=黒っぽく（ドッペルゲンガーが化けている間）/ inv=色を反転（狂ったハッピー）
const variantCache = new Map();
function variantCanvas(img, key, kind) {
  const ck = `${key}:${kind}`;
  let c = variantCache.get(ck);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  if (kind === 'dark') { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,10,30,0.74)'; g.fillRect(0, 0, c.width, c.height); }
  else { g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0); }
  variantCache.set(ck, c);
  return c;
}
// 絵の中で、実際に描かれている範囲（透明でない所）。何人も並んだ絵（小さいおじさん）を1人ずつに切り分けるのに使う
const boxCache = new Map();
function contentBox(img, key) {
  let b = boxCache.get(key);
  if (b) return b;
  const N = 96;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data;
  let x0 = N, y0 = N, x1 = -1, y1 = -1;
  for (let yy = 0; yy < N; yy++) for (let xx = 0; xx < N; xx++) if (d[(yy * N + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
  if (x1 < 0) { x0 = y0 = 0; x1 = y1 = N - 1; }
  b = { x: (x0 / N) * img.width, y: (y0 / N) * img.height, w: ((x1 - x0 + 1) / N) * img.width, h: ((y1 - y0 + 1) / N) * img.height };
  boxCache.set(key, b);
  return b;
}
// 地面から浮かせる高さ（半径に対する割合）。形態ごとに決まっていれば、それを使う（ハッピーは第3・第4形態だけ浮く）
export function floatOf(id, form = 1) {
  const def = IDK_BY_ID[id];
  if (!def) return 0;
  return def.forms?.[Math.min(form, def.forms.length) - 1]?.float ?? def.float ?? 0;
}
// crowd: [何人目, 全員の数] … 何人も並んだ絵から、1人ぶんだけを切り出して描く（戦闘の小さいおじさん）
// dark … 黒っぽく描く（ドッペルゲンガーが化けている間）/ invert … 色を反転 / night … 夜の姿（二宮金次郎像は台座を隠す。data/idk.js の base）
export function drawIdk(ctx, { id, form = 1, name, color, x, y, r, facing = 1, silhouette: sil = false, flash = 0, shiny = false, air = false, wide = false, crowd = null, dark: dk = false, invert = false, night = false }) {
  if (air && floatOf(id, form)) y -= r * floatOf(id, form); // 空を飛ぶIDK（data/idk.js の float）は、戦闘と街で地面から浮かせる
  const art = IDK_BY_ID[id]?.art || id; // 絵のファイル名（ほかのIDKの絵を借りるときは data/idk.js の art）
  let img = getImage(`assets/idk/${art}_${form}.png`);
  let key = `${art}_${form}`;
  if (!img && form > 1) {
    img = getImage(`assets/idk/${art}_1.png`);
    key = `${art}_1`;
  }
  // 色違い: 色を変えた絵を使う（黒い影のときは、ふつうと同じ）
  if (img && shiny && !sil) { img = shinyCanvas(img, id, form); key += '_s'; }
  if (img && invert && !sil) { img = variantCanvas(img, key, 'inv'); key += '_inv'; }
  if (img && dk && !sil) { img = variantCanvas(img, key, 'dark'); key += '_dk'; }
  if (img) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    // まっ黒な体（ドッペルゲンガー）は、外側に明るい光をまとわせる
    const glow = (dk || IDK_BY_ID[id]?.glow) && !sil ? (dk ? '#b8a8ff' : '#dfe8ff') : null;
    if (crowd) {
      const o = outlined(img, key, sil, { glow });
      const cb = contentBox(img, key);
      const top = Math.max(cb.y, cb.y + cb.h - img.height * 0.54); // 後ろの飾り（第4形態の金の輪）は入れず、人のいる高さだけ
      const bx = { x: cb.x, y: top, w: cb.w, h: cb.y + cb.h - top };
      const inPic = IDK_BY_ID[id]?.crowd?.[Math.min(form, 4) - 1] || crowd[1]; // 絵に並んでいる人数
      const sw = bx.w / inPic;
      const k = (r * 2.6 * 0.95) / bx.h;
      const m = sw * 0.1; // となりの人と少し重なっているので、少しだけ広く切る
      const sx = Math.max(0, bx.x + sw * (crowd[0] % inPic) - m + o.pad);
      const cw = sw + m * 2;
      const args = [sx, bx.y, cw, bx.h + o.pad * 2, (-cw * k) / 2, (-bx.h * k) / 2 - o.pad * k, cw * k, (bx.h + o.pad * 2) * k];
      ctx.drawImage(o.canvas, ...args);
      if (flash > 0) { ctx.globalAlpha *= Math.min(1, flash); ctx.drawImage(outlined(img, key, false, { white: true, glow }).canvas, ...args); }
      ctx.restore();
      return;
    }
    // 何人も並んだ絵（小さいおじさん）を大きく見せる所では、絵の余白を切りつめて、足元をそろえて描く
    if (wide && IDK_BY_ID[id]?.crowd) {
      const o = outlined(img, key, sil, { glow });
      const bx = contentBox(img, key);
      const k = (r * 2.6 * 0.78) / bx.h;
      const args = [bx.x, bx.y, bx.w + o.pad * 2, bx.h + o.pad * 2, (-bx.w * k) / 2 - o.pad * k, r * 1.3 - bx.h * k - o.pad * k, (bx.w + o.pad * 2) * k, (bx.h + o.pad * 2) * k];
      ctx.drawImage(o.canvas, ...args);
      if (flash > 0) { ctx.globalAlpha *= Math.min(1, flash); ctx.drawImage(outlined(img, key, false, { white: true, glow }).canvas, ...args); }
      ctx.restore();
      return;
    }
    const base = night ? IDK_BY_ID[id]?.base : null; // 夜の二宮金次郎像: 台座を隠して、そのぶん下げる
    if (base) {
      const hh = r * 2.6;
      ctx.translate(0, hh * base.drop);
      ctx.beginPath();
      ctx.rect(-hh, -hh, hh * 2, hh + hh * (base.cut - 0.5));
      ctx.clip();
    }
    // 暗い色の部分（毛・黒髪など）が暗い背景に沈まないよう、外側に細い白い縁取りを付けて描く
    const o = outlined(img, key, sil, { ghost: !!IDK_BY_ID[id]?.ghost, glow });
    // 正方形の絵は、今までどおり一辺 2.6r。横長の絵は、ふつうは 2.6r の枠に収める（一覧の小さいマス用）。
    // wide=true（戦闘・街・家・大きく見せる所）のときは、高さをそろえたまま横へ広げる（幅は 2.6r × data/idk.js の wide まで）。足元は同じ高さにそろえる
    const asp = img.width / img.height;
    const dw = r * 2.6 * (asp > 1 ? Math.min(asp, (wide && Number(IDK_BY_ID[id]?.wide)) || 1) : asp);
    const k = dw / img.width;
    const w = o.canvas.width * k;
    const left = -dw / 2 - o.pad * k;
    const top = (wide ? r * 1.3 - img.height * k : -img.height * k / 2) - o.pad * k;
    ctx.drawImage(shrunk(o, w * scaleOf(ctx)), left, top, w, o.canvas.height * k);
    if (flash > 0) { // 命中の一瞬、白く光る
      const wo = outlined(img, key, false, { white: true, glow });
      ctx.globalAlpha *= Math.min(1, flash);
      ctx.drawImage(shrunk(wo, w * scaleOf(ctx)), left, top, w, o.canvas.height * k);
    }
    ctx.restore();
    return;
  }
  // ---- 仮の絵（画像がまだ無いIDK）: 役割ごとの形を、そのIDKの色で塗り、名前を書く。形態が上がるほど大きく、飾りが増える ----
  // 形: 壁=角の丸い四角 / 速攻=右を向いたしずく / 火力=とがった六角 / 遠距離=ひし形。妖怪っずは、大きさのちがう4つの丸
  const def = IDK_BY_ID[id];
  const role = def?.role || 'power';
  const k = sil ? 1 : 1 + (Math.min(form, 4) - 1) * 0.05;
  const R0 = r * k;
  const path = () => {
    ctx.beginPath();
    if (id === 'yokaiz') {
      [[-0.62, 0.42, 0.36], [-0.18, 0.3, 0.46], [0.3, 0.16, 0.56], [0.74, -0.02, 0.68]].forEach(([dx, dy, s]) => { ctx.moveTo(x + (dx + s * 0.62) * R0 * 0.8, y + dy * R0); ctx.arc(x + dx * R0 * 0.8, y + dy * R0, s * R0 * 0.62, 0, Math.PI * 2); });
    } else if (role === 'wall') rr(ctx, x - R0 * 0.92, y - R0, R0 * 1.84, R0 * 2, R0 * 0.3);
    else if (role === 'fast') { ctx.moveTo(x + facing * R0 * 1.1, y); ctx.quadraticCurveTo(x, y - R0 * 1.1, x - facing * R0 * 1.0, y - R0 * 0.2); ctx.quadraticCurveTo(x - facing * R0 * 0.7, y + R0 * 0.9, x, y + R0 * 0.8); ctx.quadraticCurveTo(x + facing * R0 * 0.8, y + R0 * 0.7, x + facing * R0 * 1.1, y); }
    else if (role === 'ranged') { ctx.moveTo(x, y - R0 * 1.1); ctx.lineTo(x + R0 * 0.9, y); ctx.lineTo(x, y + R0 * 1.0); ctx.lineTo(x - R0 * 0.9, y); ctx.closePath(); }
    else { for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI * 2; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R0 * (i % 2 ? 0.92 : 1.08), y + Math.sin(a) * R0 * 1.04); } ctx.closePath(); }
  };
  ctx.save();
  if (form >= 3 && !sil) { ctx.shadowColor = form >= 4 ? '#ffd35c' : '#fff2a8'; ctx.shadowBlur = r * (form >= 4 ? 1.0 : 0.6); }
  path();
  ctx.fillStyle = sil ? '#0c0912' : shiny ? shinyColor(color) : color;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = sil ? '#3a3350' : '#1d1826';
  path();
  ctx.stroke();
  if (sil) {
    text(ctx, '？', x, y, { size: Math.round(r * 0.9), align: 'center', color: '#3a3350' });
    return;
  }
  // 形態の印: 第2=白い帯 / 第3=冠 / 第4=金の輪
  if (form >= 2) { ctx.save(); path(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x - R0 * 1.3, y + R0 * 0.42, R0 * 2.6, R0 * 0.22); ctx.restore(); }
  if (form >= 3) {
    ctx.fillStyle = '#ffd35c'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.4, y - R0 * 1.0); ctx.lineTo(x - r * 0.4, y - R0 * 1.4); ctx.lineTo(x - r * 0.15, y - R0 * 1.15); ctx.lineTo(x, y - R0 * 1.45); ctx.lineTo(x + r * 0.15, y - R0 * 1.15); ctx.lineTo(x + r * 0.4, y - R0 * 1.4); ctx.lineTo(x + r * 0.4, y - R0 * 1.0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (form >= 4) { ctx.strokeStyle = '#ffd35c'; ctx.lineWidth = Math.max(2, r * 0.09); ctx.beginPath(); ctx.ellipse(x, y - R0 * 1.62, r * 0.5, r * 0.14, 0, 0, Math.PI * 2); ctx.stroke(); }
  if (flash > 0) { ctx.save(); ctx.globalAlpha *= Math.min(1, flash); path(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.restore(); }
  // 目と名前
  ctx.fillStyle = '#1d1826';
  const ex = x + facing * r * 0.3;
  ctx.beginPath();
  ctx.arc(ex - r * 0.2, y - r * 0.38, Math.max(2, r * 0.09), 0, Math.PI * 2);
  ctx.arc(ex + r * 0.2, y - r * 0.38, Math.max(2, r * 0.09), 0, Math.PI * 2);
  ctx.fill();
  const base = (def?.name || name || '').replace('スカイフィッシュ', '空魚').replace('妖怪っず', '妖怪ず');
  const dark = luma(color) < 110;
  text(ctx, base.length > 4 ? base.slice(0, 3) : base, x, y + r * 0.22, { size: Math.max(10, Math.round(r * (base.length >= 4 ? 0.36 : 0.44))), align: 'center', color: dark ? '#f4efe6' : '#1d1826', maxW: r * 1.9 });
}
// 仮の絵の色: 明るさ（0〜255）と、色違いの色（色相を半周まわす）
function luma(c) { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]; }
function shinyColor(c) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return `rgb(${b},${r},${g})`; }

// 人間を1体描く。画像は assets/human/{id}.png（置けばいつでも差し替わる）。
// 仮の絵の決まり: 中間のグレー基調、角ばった形、目は細い横線、差し色は全員共通のくすんだ青。
const HUMAN_ACCENT = '#5a7a9a';
export function drawHuman(ctx, { id, name, color = '#8a9098', x, y, r, facing = -1, silhouette: sil = false, flash = 0 }) {
  const img = getImage(`assets/human/${id}.png`);
  if (img) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    // 縦横の比を保ったまま、枠（r×2.6 の正方形）に収める。足元をそろえる。
    // 暗い灰色の人間が暗い背景に沈まないよう、外側に細い明るい縁取りを付ける
    const o = outlined(img, `h_${id}`, sil, { edge: '#cfd6e6', ratio: 0.011 });
    const k = (r * 2.6) / Math.max(img.width, img.height);
    const w = o.canvas.width * k;
    const h = o.canvas.height * k;
    ctx.drawImage(shrunk(o, w * scaleOf(ctx)), -w / 2, r * 1.3 - h + o.pad * k, w, h);
    if (flash > 0) {
      const wo = outlined(img, `h_${id}`, false, { white: true, ratio: 0.011 });
      ctx.globalAlpha *= Math.min(1, flash);
      ctx.drawImage(shrunk(wo, w * scaleOf(ctx)), -w / 2, r * 1.3 - h + o.pad * k, w, h);
    }
    ctx.restore();
    return;
  }
  ctx.lineWidth = 3;
  ctx.strokeStyle = sil ? '#3a3350' : '#1d1826';
  ctx.fillStyle = sil ? '#0c0912' : color;
  ctx.fillRect(x - r * 0.8, y - r * 0.4, r * 1.6, r * 1.4); // 角ばった体
  ctx.strokeRect(x - r * 0.8, y - r * 0.4, r * 1.6, r * 1.4);
  ctx.fillStyle = sil ? '#0c0912' : '#b0b4ba';
  ctx.fillRect(x - r * 0.5, y - r * 1.15, r, r * 0.8); // 角ばった頭
  ctx.strokeRect(x - r * 0.5, y - r * 1.15, r, r * 0.8);
  if (sil) {
    text(ctx, '？', x, y + r * 0.3, { size: Math.round(r * 0.8), align: 'center', color: '#3a3350' });
    return;
  }
  ctx.fillStyle = HUMAN_ACCENT; // 差し色（共通のくすんだ青）
  ctx.fillRect(x - r * 0.8, y - r * 0.4, r * 1.6, r * 0.28);
  ctx.strokeStyle = '#1d1826'; // 目は細い横線
  ctx.lineWidth = Math.max(1.5, r * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - r * 0.32 + facing * r * 0.08, y - r * 0.8);
  ctx.lineTo(x - r * 0.08 + facing * r * 0.08, y - r * 0.8);
  ctx.moveTo(x + r * 0.08 + facing * r * 0.08, y - r * 0.8);
  ctx.lineTo(x + r * 0.32 + facing * r * 0.08, y - r * 0.8);
  ctx.stroke();
  text(ctx, name.length > 3 ? name.slice(0, 2) : name, x, y + r * 0.45, { size: Math.max(10, Math.round(r * 0.42)), align: 'center', color: '#1d1826', maxW: r * 1.5 });
}

// 手下（IDKの影）。黒いもやに白い目。
export function drawShadow(ctx, x, y, r, t) {
  ctx.fillStyle = '#231d30';
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3 + t * 4) * 0.08;
    const px = x + Math.cos(a) * r * wob;
    const py = y + Math.sin(a) * r * 1.05 * wob;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f1ecd9';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.5, y - r * 0.2, r * 0.14, r * 0.2, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.05, y - r * 0.2, r * 0.14, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

// 役割の印。色とアイコンは役割ごとに固定（壁=青の盾、速攻=黄の矢、火力=赤の星、遠距離=緑の的）。
export function drawRole(ctx, role, x, y, r = 12) {
  const c = ROLES[role].color;
  ctx.save();
  ctx.fillStyle = c;
  ctx.strokeStyle = '#1d1826';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (role === 'wall') {
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y - r);
    ctx.lineTo(x + r, y + r * 0.2);
    ctx.quadraticCurveTo(x + r, y + r, x, y + r * 1.15);
    ctx.quadraticCurveTo(x - r, y + r, x - r, y + r * 0.2);
    ctx.closePath();
  } else if (role === 'fast') {
    ctx.moveTo(x - r, y - r * 0.9);
    ctx.lineTo(x, y);
    ctx.lineTo(x - r, y + r * 0.9);
    ctx.closePath();
    ctx.moveTo(x, y - r * 0.9);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r * 0.9);
    ctx.closePath();
  } else if (role === 'power') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 ? r * 0.5 : r * 1.15;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
  } else {
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  if (role === 'ranged') {
    ctx.fillStyle = '#1d1826';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
// 役割の印＋役割名
export function drawRoleLabel(ctx, role, x, y, size = 15) {
  drawRole(ctx, role, x + size * 0.6, y, size * 0.6);
  text(ctx, ROLES[role].name, x + size * 1.5, y + 1, { size, color: ROLES[role].color });
}

// 道具・好物・証拠の絵
export function drawItem(ctx, id, x, y, r = 24) {
  const def = ITEM_BY_ID[id] || EVIDENCE_BY_ID[id];
  const img = getImage(`assets/item/${id}.png`);
  if (img) {
    ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    return;
  }
  rr(ctx, x - r, y - r, r * 2, r * 2, r * 0.35);
  ctx.fillStyle = def.color;
  ctx.fill();
  ctx.strokeStyle = '#1d1826';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, def.name.slice(0, 2), x, y + 1, { size: Math.round(r * 0.62), align: 'center', color: '#1d1826', maxW: r * 1.8 });
}

// 霊玉の印
export function drawOrb(ctx, x, y, r = 11) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  g.addColorStop(0, '#e8fbff');
  g.addColorStop(1, '#58b8e8');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// 時間帯ごとの空の色
export const SKY = {
  // 白基調のキャラクターが埋もれないよう、朝と昼も中間の明るさにしてある
  morning: ['#b87a5a', '#6f98b8', '#5f88a8'],
  day: ['#2f6fa8', '#4f8fc0', '#6fa8cc'],
  evening: ['#2b1f4a', '#a0506a', '#f0a060'],
  night: ['#0d0a1c', '#1b1838', '#3a2f55'],
};
export function drawSky(ctx, tod, x, y, w, h) {
  const c = SKY[tod];
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, c[0]);
  g.addColorStop(0.6, c[1]);
  g.addColorStop(1, c[2]);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}
// 時間帯ごとに全体へかける色（夜は暗い）
export const TINT = {
  morning: 'rgba(255,200,150,0.10)',
  day: null,
  evening: 'rgba(255,120,60,0.18)',
  night: 'rgba(10,10,50,0.50)',
};

// 朧車（おぼろぐるま）。顔のついた牛車の妖怪。
// up … 朧車の強化の合計（0〜70）。上げるほど、見た目が少しずつ立派になる（屋根の飾り → 提灯が増える → 金の縁と旗）。絵そのものは変えず、上にコードで描き足す
export function drawCar(ctx, x, groundY, t, scale = 1, up = 0) {
  const img = getImage('assets/car/car.png');
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);
  if (img) {
    ctx.drawImage(img, -90, -130, 180, 130);
    if (up > 0) {
      const ink = '#1d1826';
      ctx.save();
      ctx.translate(4, 24); // 絵の屋根の高さに合わせる
      ctx.lineWidth = 2; ctx.strokeStyle = ink;
      // 屋根の飾り（合計10から）と、金の縁（40から）
      if (up >= 10) { ctx.fillStyle = up >= 40 ? '#ffd35c' : '#c0443a'; ctx.beginPath(); ctx.moveTo(-18, -128); ctx.lineTo(-10, -146); ctx.lineTo(-2, -128); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-10, -148, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      if (up >= 40) { ctx.strokeStyle = '#ffd35c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-74, -122); ctx.lineTo(54, -122); ctx.stroke(); ctx.strokeStyle = ink; ctx.lineWidth = 2; }
      // 提灯（合計5ごとに1つ、8つまで。屋根の下に並んで、ゆれる）
      const n = Math.min(8, Math.floor(up / 5));
      for (let i = 0; i < n; i++) {
        const lx = -66 + i * 17, sw = Math.sin(t * 2 + i) * 1.5;
        ctx.beginPath(); ctx.moveTo(lx, -112); ctx.lineTo(lx + sw, -104); ctx.stroke();
        ctx.fillStyle = '#ffb84a'; ctx.beginPath(); ctx.ellipse(lx + sw, -97, 5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      // 旗（合計55から）
      if (up >= 55) { ctx.beginPath(); ctx.moveTo(50, -124); ctx.lineTo(50, -168); ctx.stroke(); ctx.fillStyle = '#c0443a'; ctx.beginPath(); ctx.moveTo(50, -168); ctx.lineTo(78 + Math.sin(t * 3) * 3, -160); ctx.lineTo(50, -150); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    }
  } else {
    // 屋形
    ctx.fillStyle = '#3a3048';
    rr(ctx, -70, -118, 130, 84, 10);
    ctx.fill();
    ctx.fillStyle = '#6a4a3a';
    ctx.fillRect(-78, -124, 146, 12);
    ctx.fillStyle = '#b0503f';
    ctx.fillRect(-70, -52, 130, 8);
    // 顔
    ctx.fillStyle = '#e8e0d0';
    ctx.beginPath();
    ctx.ellipse(-5, -78, 44, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1826';
    ctx.beginPath();
    ctx.arc(6, -84, 5, 0, Math.PI * 2);
    ctx.arc(26, -84, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(4, -68, 26, 4);
    // 車輪
    for (const wx of [-50, 44]) {
      ctx.strokeStyle = '#1d1826';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(wx, -26, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = t * 0.6 + (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(wx - Math.cos(a) * 22, -26 - Math.sin(a) * 22);
        ctx.lineTo(wx + Math.cos(a) * 22, -26 + Math.sin(a) * 22);
        ctx.stroke();
      }
    }
    // おぼろな火
    ctx.fillStyle = `rgba(160,200,255,${0.5 + 0.3 * Math.sin(t * 4)})`;
    ctx.beginPath();
    ctx.arc(-74, -140 + Math.sin(t * 3) * 4, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// クラーケンの触手（街の池から出ている姿）。戦闘の触手と同じ絵柄で、コードで描く。x, y … 水面の中心。s … 大きさ（マス1つぶんの幅）。t … 時間（ゆらゆら）
export function drawTentacles(ctx, x, y, s, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(230,245,250,0.7)';
  ctx.lineWidth = Math.max(1, s * 0.03);
  for (const [dx, k] of [[-0.2, 0], [0.22, 1.7]]) { ctx.beginPath(); ctx.ellipse(dx * s, 0, s * (0.17 + 0.03 * Math.sin(t * 2 + k)), s * 0.055, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (const [dx, h, ph, dir] of [[-0.2, 0.62, 0, 1], [0.22, 0.48, 1.7, -1]]) {
    const sw = Math.sin(t * 1.6 + ph) * 0.08 * s;
    const path = () => { ctx.beginPath(); ctx.moveTo(dx * s, 0); ctx.bezierCurveTo((dx - 0.14 * dir) * s, -h * s * 0.5, (dx + 0.2 * dir) * s + sw, -h * s * 0.8, (dx + 0.1 * dir) * s + sw * 1.6, -h * s); ctx.stroke(); };
    ctx.strokeStyle = '#1d1826'; ctx.lineWidth = s * 0.17; path();
    ctx.strokeStyle = '#5a9aa8'; ctx.lineWidth = s * 0.12; path();
    ctx.fillStyle = '#d8ecec';
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc((dx - 0.02 * dir + i * 0.025 * dir) * s, -h * s * i * 0.22, s * 0.026, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}
// 立体の街に貼る、触手の絵（止まった絵）
let tentacleArt = null;
export function tentacleCanvas() {
  if (tentacleArt) return tentacleArt;
  tentacleArt = document.createElement('canvas');
  tentacleArt.width = tentacleArt.height = 256;
  drawTentacles(tentacleArt.getContext('2d'), 128, 236, 250, 0.4);
  return tentacleArt;
}
