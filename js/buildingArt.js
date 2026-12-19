// 街に置くものの絵（仮の絵と、画像 assets/building/{id}.png）。
import { CONFIG } from '../data/config.js';
import { getImage, text } from './draw.js';

const T = CONFIG.town;

// 色を暗く（f<1）・明るく（f>1）する
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
export function diamond(ctx, cx, top, hw, hh) {
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + hw, top + hh);
  ctx.lineTo(cx, top + hh * 2);
  ctx.lineTo(cx - hw, top + hh);
  ctx.closePath();
}

const GROUND_UNDER = { grass: '#5fae5a', park: '#9ad08a', pasture: '#c8b070', forest: '#3f7d4a' }; // 小さい絵の下に塗る地面の色
// 街に置くものを1つ描く。(cx, top) はマスのひし形の上の角。lit=true で窓に明かり。
export function drawBuilding(ctx, def, cx, top, z, { lit = false, alpha = 1 } = {}) {
  const hw = (T.tileW / 2) * z;
  const hh = (T.tileH / 2) * z;
  const faded = alpha !== 1;
  if (faded) {
    ctx.save();
    ctx.globalAlpha *= alpha;
  }
  // 絵がある設置物（data/buildings.js の img）。絵は左右中央・下端そろえの正方形。
  const parts = typeof def.img === 'string' ? [[def.img, 1]] : def.img;
  if (parts && parts.every((p) => getImage(`assets/building/${p[0]}.png`))) {
    if (parts[0][1] < 1) {
      // 小さい絵を並べるものは、先に地面を塗る
      diamond(ctx, cx, top, hw, hh);
      ctx.fillStyle = GROUND_UNDER[def.id] || '#6aa860';
      ctx.fill();
    }
    for (const [name, s, ox = 0, oy = 0] of parts) {
      const img = getImage(`assets/building/${name}.png`);
      const w = hw * 2 * s;
      ctx.drawImage(img, cx + ox * hw - w / 2, top + hh * (1 + s * 0.9 + oy) - w, w, w);
    }
    if (faded) ctx.restore();
    return;
  }
  if (def.kind === 'ground') {
    diamond(ctx, cx, top, hw, hh);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.strokeStyle = shade(def.color, 0.75);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (def.id === 'pond') {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, top + hh, hw * 0.45, hh * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (def.id === 'grass') {
      ctx.strokeStyle = shade(def.color, 0.65);
      ctx.lineWidth = 2 * z;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * hw * 0.22, top + hh * 1.15);
        ctx.lineTo(cx + i * hw * 0.22 + 3 * z, top + hh * 0.7);
        ctx.stroke();
      }
    } else if (def.id === 'rail') {
      ctx.strokeStyle = '#d8d0c0';
      ctx.lineWidth = 2 * z;
      for (const o of [-0.18, 0.18]) {
        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.5 + o * hw, top + hh * 0.5 - o * hh);
        ctx.lineTo(cx + hw * 0.5 + o * hw, top + hh * 1.5 - o * hh);
        ctx.stroke();
      }
    } else if (def.id === 'road') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx, top + hh, hw * 0.12, hh * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (faded) ctx.restore();
    return;
  }
  const h = def.height * z;
  if (def.id === 'tree' || def.id === 'forest') {
    const many = def.id === 'forest' ? [-0.3, 0.3, 0] : [0];
    for (const o of many) {
      ctx.fillStyle = '#6a4a30';
      ctx.fillRect(cx + o * hw - 4 * z, top + hh - h * 0.3, 8 * z, h * 0.3 + hh * 0.2);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(cx + o * hw, top + hh - h * (o ? 0.55 : 0.7), hw * (many.length > 1 ? 0.32 : 0.42), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = shade(def.color, 0.7);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (faded) ctx.restore();
    return;
  }
  // 箱型の仮の絵
  const iw = hw * 0.78;
  const ih = hh * 0.78;
  const cy = top + hh;
  ctx.fillStyle = shade(def.color, 0.72);
  ctx.beginPath();
  ctx.moveTo(cx - iw, cy);
  ctx.lineTo(cx, cy + ih);
  ctx.lineTo(cx, cy + ih - h);
  ctx.lineTo(cx - iw, cy - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(def.color, 0.55);
  ctx.beginPath();
  ctx.moveTo(cx + iw, cy);
  ctx.lineTo(cx, cy + ih);
  ctx.lineTo(cx, cy + ih - h);
  ctx.lineTo(cx + iw, cy - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = def.color;
  diamond(ctx, cx, cy - ih - h, iw, ih);
  ctx.fill();
  ctx.strokeStyle = shade(def.color, 0.45);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (def.kind === 'house' || def.kind === 'shop' || def.id === 'school') {
    ctx.fillStyle = lit ? '#ffd35c' : 'rgba(20,16,30,0.55)';
    const ww = iw * 0.28;
    const wh = Math.min(h * 0.32, 14 * z);
    ctx.fillRect(cx - iw * 0.7, cy - h * 0.62 + ih * 0.3, ww, wh);
    ctx.fillRect(cx + iw * 0.42, cy - h * 0.62 + ih * 0.3, ww, wh);
  }
  if (z >= 0.5) text(ctx, def.name, cx, cy - ih - h + ih, { size: Math.max(9, Math.round(12 * z)), align: 'center', color: '#1d1826', maxW: iw * 1.7 }); // 小さすぎて読めないときは描かない
  if (faded) ctx.restore();
}
