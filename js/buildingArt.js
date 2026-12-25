// 街に置くものの絵。建物・置き物は assets/building の画像（下端そろえ）、道・土・池・線路はコードで描く。
// 画像の窓と明かり（黄色 #FFD84A 付近）は、時間帯と中に誰かいるかで色を変える。
import { BUILDING_BY_ID } from '../data/buildings.js';
import { getImage, text } from './draw.js';

// 色を暗くする（'#rrggbb' → 'rgb(...)'）
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
}

// ================= 画像の窓の色を変えたもの =================
// mode: 'day'=昼（窓はうすい水色）/ 'lit'=夕方（元の絵のまま。窓は黄色）/ 'night'=夜で明かりあり（建物は暗く、窓と街灯だけ明るい）/ 'dark'=夜で明かりなし（窓も暗い）
// 黄色の判定は厳しめ（看板などは光らせない）。一度作ったら使い回す。
const VARIANT_SIZE = 256; // 作り置きする大きさ（元の絵は512。街ではこれで足りる）
const variants = new Map();
const isWindow = (r, g, b) => r > 222 && g > 180 && g < 238 && b > 30 && b < 122 && r - g > 12;
const isWindowEdge = (r, g, b) => r > 170 && g > 140 && b < 150 && r - b > 60 && r >= g; // 窓のふちの、混ざった黄色
// 季節の見た目（街の画面が、端末の日付から入れる）: spring=うす桃色の木 / sakura=桜 / summer=濃い緑 / autumn=赤と黄 / winter=雪
let seasonLook = 'summer';
export const setSeasonLook = (look) => { seasonLook = look || 'summer'; };
export const seasonLookNow = () => seasonLook;
export const buildingImage = (name, mode) => tintedImage(`assets/building/${name}.png`, mode, VARIANT_SIZE, seasonLook);
// 季節に合わせて、絵の色を変える（木の葉の色。冬は、どの絵にも上のほうへうっすら雪）
function seasonPaint(g, c, path, look) {
  const leafy = /obj_tree|obj_grass/.test(path);
  if (!(leafy && look !== 'summer') && look !== 'winter') return;
  const im = g.getImageData(0, 0, c.width, c.height);
  const d = im.data;
  const w = c.width, h = c.height;
  if (leafy) {
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i], gr = d[i + 1], b = d[i + 2];
      if (!(gr > r * 1.04 && gr > b * 1.04)) continue; // 緑の所（葉）だけ
      const l = (r + gr + b) / 3;
      if (look === 'spring' || look === 'sakura') { const k = look === 'sakura' ? 1 : 0.8; d[i] = Math.min(255, l * 1.5 + 70 * k); d[i + 1] = Math.min(255, l * 1.15 + 34); d[i + 2] = Math.min(255, l * 1.25 + 52); }
      else if (look === 'autumn') { const yel = ((i / 4) % w) > w * 0.5 === (Math.floor(i / 4 / w) > h * 0.45); d[i] = Math.min(255, l * 1.7 + 40); d[i + 1] = Math.min(255, l * (yel ? 1.35 : 0.75) + (yel ? 20 : 0)); d[i + 2] = l * 0.45; }
      else if (look === 'winter') { d[i] = l * 0.9 + 40; d[i + 1] = l * 0.9 + 44; d[i + 2] = l * 0.9 + 46; }
    }
  }
  if (look === 'winter') {
    // 上から見えている面に、うっすら雪（列ごとに、いちばん上の点から少し下までを白くする）
    const cap = Math.max(2, Math.round(h * 0.055));
    for (let x = 0; x < w; x++) {
      let y = 0;
      while (y < h && d[(y * w + x) * 4 + 3] < 128) y++;
      for (let k = 0; k < cap && y + k < h; k++) {
        const i = ((y + k) * w + x) * 4;
        if (d[i + 3] < 128) break;
        const a = 0.85 * (1 - k / cap);
        d[i] += (244 - d[i]) * a; d[i + 1] += (246 - d[i + 1]) * a; d[i + 2] += (250 - d[i + 2]) * a;
      }
    }
  }
  g.putImageData(im, 0, 0);
}
// 内装の絵などにも使う。maxSize は作り置きする横幅の上限。
export function tintedImage(path, mode, maxSize, look = '') {
  const img = getImage(path);
  if (!img) return null;
  const key = `${path}:${mode}:${look}`;
  let c = variants.get(key);
  if (c) return c;
  const size = Math.min(maxSize, img.width);
  c = document.createElement('canvas');
  c.width = size;
  c.height = Math.round((size * img.height) / img.width);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  if (look) { try { seasonPaint(g, c, path, look); } catch (e) { /* 中身を読めない環境では、元の絵のまま */ } }
  if (mode !== 'lit') {
    try {
      const im = g.getImageData(0, 0, c.width, c.height);
      const d = im.data;
      const w = c.width;
      const h = c.height;
      const night = mode !== 'day';
      // 窓の点をさがす。窓のふち（となりの色と混ざった、うすい黄色）も、窓の点のすぐそばにあるものだけ窓として扱う
      const win = new Uint8Array(w * h);
      for (let k = 0; k < w * h; k++) if (d[k * 4 + 3] && isWindow(d[k * 4], d[k * 4 + 1], d[k * 4 + 2])) win[k] = 1;
      const edge = [];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const k = y * w + x;
          if (win[k] || !d[k * 4 + 3] || !isWindowEdge(d[k * 4], d[k * 4 + 1], d[k * 4 + 2])) continue;
          if (win[k - 1] === 1 || win[k + 1] === 1 || win[k - w] === 1 || win[k + w] === 1) edge.push(k);
        }
      }
      for (const k of edge) win[k] = 2;
      for (let k = 0; k < w * h; k++) {
        const i = k * 4;
        if (!d[i + 3]) continue;
        if (win[k]) {
          if (mode === 'day') { d[i] = 190; d[i + 1] = 222; d[i + 2] = 236; } // 昼の窓: うすい水色
          else if (mode === 'dark') { d[i] = 38; d[i + 1] = 42; d[i + 2] = 66; } // 留守・就寝中: 暗い窓
        } else if (night) {
          d[i] *= 0.4; d[i + 1] *= 0.43; d[i + 2] *= 0.62; // 夜: 建物を暗く、少し青く
        }
      }
      g.putImageData(im, 0, 0);
    } catch (e) {
      // 画像の中身を読めない環境（ファイルを直接開いたときなど）では、元の絵のまま使う
    }
  }
  variants.set(key, c);
  return c;
}

// ================= 建物・置き物 =================
// (x, y) は占める範囲の左上、ts は1マスの大きさ（画面の点）。絵は占める範囲の下端・左右中央にそろえる。
export function drawBuilding(ctx, def, x, y, ts, { mode = 'day', alpha = 1 } = {}) {
  const span = (def.size || 1) * ts;
  const faded = alpha !== 1;
  if (faded) {
    ctx.save();
    ctx.globalAlpha *= alpha;
  }
  if (def.kind === 'ground') drawGround(ctx, def.id, x, y, ts, {});
  else {
    const parts = typeof def.img === 'string' ? [[def.img, def.scale || 1.1, (1 - (def.scale || 1.1)) / 2, 1 - (def.scale || 1.1)]] : def.img;
    const imgs = parts && parts.map((p) => buildingImage(p[0], mode));
    if (imgs && imgs.every(Boolean)) {
      parts.forEach(([, s, ox, oy], i) => ctx.drawImage(imgs[i], x + ox * span, y + oy * span, s * span, s * span * (imgs[i].height / imgs[i].width)));
    } else drawBox(ctx, def, x, y, span, mode);
  }
  if (faded) ctx.restore();
}
// 画像が無いものの仮の絵（正面から見た箱と屋根）
function drawBox(ctx, def, x, y, span, mode) {
  const k = mode === 'night' || mode === 'dark' ? 0.45 : 1;
  const wall = { x: x + span * 0.08, y: y + span * 0.38, w: span * 0.84, h: span * 0.62 };
  ctx.fillStyle = shade(def.color, 0.8 * k);
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  ctx.fillStyle = shade(def.color, 0.55 * k);
  ctx.beginPath();
  ctx.moveTo(x, wall.y + 2);
  ctx.lineTo(x + span / 2, y + span * 0.06);
  ctx.lineTo(x + span, wall.y + 2);
  ctx.fill();
  ctx.fillStyle = mode === 'day' ? '#bedeec' : mode === 'dark' ? '#262a42' : '#ffd84a';
  ctx.fillRect(wall.x + wall.w * 0.12, wall.y + wall.h * 0.25, wall.w * 0.22, wall.h * 0.3);
  ctx.fillRect(wall.x + wall.w * 0.66, wall.y + wall.h * 0.25, wall.w * 0.22, wall.h * 0.3);
  ctx.fillStyle = shade(def.color, 0.4 * k);
  ctx.fillRect(wall.x + wall.w * 0.42, wall.y + wall.h * 0.5, wall.w * 0.16, wall.h * 0.5);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
  if (span >= 44) text(ctx, def.name, x + span / 2, wall.y + wall.h * 0.12, { size: Math.max(9, Math.round(span * 0.13)), align: 'center', color: '#fff', outline: true, maxW: wall.w });
}

// ================= 地面（道・土・池・線路） =================
// くすんだ色。同じ種類のマスがとなりにあると、つながって見える。nb = { u, d, l, r }（上・下・左・右に同じ種類があるか）
const G = BUILDING_BY_ID;
export const LAND_COLORS = ['#6c8a5e', '#688659']; // 草地（何も置いていない地面）。白いキャラクターが見える、くすんだ緑
// 季節ごとの草地の色（冬は、うっすら雪）
export const LAND_SEASON = { spring: ['#78966a', '#749264'], sakura: ['#78966a', '#749264'], summer: LAND_COLORS, autumn: ['#8a8a5c', '#868658'], winter: ['#c2ccc9', '#bec8c5'] };
// 外側の角だけ丸めた四角（となりに同じ種類がある側は、まっすぐつなぐ）
function blob(g, x, y, w, h, nb, r) {
  const tl = !nb.u && !nb.l ? r : 0;
  const tr = !nb.u && !nb.r ? r : 0;
  const br = !nb.d && !nb.r ? r : 0;
  const bl = !nb.d && !nb.l ? r : 0;
  g.beginPath();
  g.moveTo(x + tl, y);
  g.lineTo(x + w - tr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + tr);
  g.lineTo(x + w, y + h - br);
  g.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  g.lineTo(x + bl, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - bl);
  g.lineTo(x, y + tl);
  g.quadraticCurveTo(x, y, x + tl, y);
  g.closePath();
}
// 同じ種類がない側にだけ、ふちの線を引く
function edges(g, x, y, ts, nb, color, w) {
  g.strokeStyle = color;
  g.lineWidth = w;
  g.beginPath();
  if (!nb.u) { g.moveTo(x, y + w / 2); g.lineTo(x + ts, y + w / 2); }
  if (!nb.d) { g.moveTo(x, y + ts - w / 2); g.lineTo(x + ts, y + ts - w / 2); }
  if (!nb.l) { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + ts); }
  if (!nb.r) { g.moveTo(x + ts - w / 2, y); g.lineTo(x + ts - w / 2, y + ts); }
  g.stroke();
}
// 道の見た目は、街の段階で変わる: 隠れ里=土の道 / 村=石畳 / 町=舗装路 / 都市・大都市=白線のある道路
export const ROAD_STYLE = ['#a48e6c', '#9c9890', null, '#77757a', '#6c6a70'];
export function drawGround(g, type, x, y, ts, nb, lv = 2) {
  const color = (type === 'road' && ROAD_STYLE[lv]) || G[type].color;
  if (type === 'road') {
    g.fillStyle = color;
    g.fillRect(x, y, ts + 0.5, ts + 0.5);
    edges(g, x, y, ts, nb, shade(color, lv >= 3 ? 1.5 : 0.78), Math.max(1.5, ts * (lv >= 3 ? 0.04 : 0.06)));
    if (lv === 0) { // 土の道: 小石がまばらにあるだけ
      g.fillStyle = shade(color, 0.84);
      for (const [px, py] of [[0.2, 0.3], [0.62, 0.22], [0.45, 0.7], [0.8, 0.62]]) g.fillRect(x + ts * px, y + ts * py, Math.max(1, ts * 0.07), Math.max(1, ts * 0.05));
      return;
    }
    if (lv === 1) { // 石畳: 石の継ぎ目
      g.strokeStyle = shade(color, 0.8);
      g.lineWidth = Math.max(1, ts * 0.03);
      g.beginPath();
      g.moveTo(x, y + ts / 2); g.lineTo(x + ts, y + ts / 2);
      g.moveTo(x + ts * 0.3, y); g.lineTo(x + ts * 0.3, y + ts / 2);
      g.moveTo(x + ts * 0.7, y + ts / 2); g.lineTo(x + ts * 0.7, y + ts);
      g.stroke();
      return;
    }
    // まんなかの点線（つながっている向きに）。都市からは、はっきりした白線
    g.fillStyle = lv >= 3 ? 'rgba(255,255,255,0.92)' : 'rgba(235,230,215,0.55)';
    const horiz = nb.l || nb.r || !(nb.u || nb.d);
    const vert = nb.u || nb.d;
    const t = Math.max(1, ts * 0.05);
    if (horiz) g.fillRect(x + ts * 0.3, y + ts / 2 - t / 2, ts * 0.4, t);
    if (vert) g.fillRect(x + ts / 2 - t / 2, y + ts * 0.3, t, ts * 0.4);
  } else if (type === 'soil') {
    blob(g, x, y, ts + 0.5, ts + 0.5, nb, ts * 0.3);
    g.fillStyle = color;
    g.fill();
    g.fillStyle = shade(color, 0.86);
    for (const [px, py] of [[0.25, 0.3], [0.65, 0.2], [0.5, 0.65], [0.8, 0.75], [0.2, 0.8]]) g.fillRect(x + ts * px, y + ts * py, Math.max(1, ts * 0.06), Math.max(1, ts * 0.06));
  } else if (type === 'pond') {
    const ice = seasonLook === 'winter'; // 冬は、池に氷
    blob(g, x, y, ts + 0.5, ts + 0.5, nb, ts * 0.38);
    g.fillStyle = shade(color, 0.8); // 岸
    g.fill();
    // 水面は、つながっている側へは岸を作らずに伸ばす
    const m = ts * 0.08;
    const x0 = x + (nb.l ? 0 : m);
    const y0 = y + (nb.u ? 0 : m);
    blob(g, x0, y0, x + ts + 0.5 - (nb.r ? 0 : m) - x0, y + ts + 0.5 - (nb.d ? 0 : m) - y0, nb, ts * 0.3);
    g.fillStyle = ice ? '#cfe4ec' : color;
    g.fill();
    // さざ波（マスごとに位置を変えて、つなぎ目を目立たせない）
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = Math.max(1, ts * 0.04);
    const k = ((x * 7 + y * 13) % 5) / 5;
    g.beginPath();
    g.moveTo(x + ts * (0.2 + k * 0.3), y + ts * (0.35 + k * 0.3));
    g.lineTo(x + ts * (0.45 + k * 0.3), y + ts * (0.35 + k * 0.3));
    g.stroke();
  } else if (type === 'rail') {
    const vert = (nb.u || nb.d) && !(nb.l || nb.r);
    const both = (nb.u || nb.d) && (nb.l || nb.r);
    const track = (v) => {
      g.save();
      if (v) { g.translate(x + ts, y); g.rotate(Math.PI / 2); } else g.translate(x, y);
      g.fillStyle = color; // 砂利
      g.fillRect(0, ts * 0.2, ts + 0.5, ts * 0.6);
      g.fillStyle = '#5c4a3a'; // まくら木
      for (let i = 0; i < 4; i++) g.fillRect(ts * (0.06 + i * 0.25), ts * 0.26, ts * 0.12, ts * 0.48);
      g.fillStyle = '#b4b0a8'; // レール
      g.fillRect(0, ts * 0.33, ts + 0.5, Math.max(1.5, ts * 0.06));
      g.fillRect(0, ts * 0.61, ts + 0.5, Math.max(1.5, ts * 0.06));
      g.restore();
    };
    if (both || !vert) track(false);
    if (both || vert) track(true);
  }
}
