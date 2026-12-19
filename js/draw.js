// 描画の共通部品。画像が無いときは仮の絵（色付きの図形＋名前の文字）を出す。
import { ROLES } from '../data/yokai.js';
import { ITEM_BY_ID, EVIDENCE_BY_ID } from '../data/items.js';

const cache = new Map();

// 画像を読み込む。まだ読めていない・ファイルが無い場合は null を返す。
export function getImage(path) {
  let e = cache.get(path);
  if (!e) {
    e = { img: null, ok: false };
    if (typeof Image !== 'undefined') {
      e.img = new Image();
      e.img.onload = () => { e.ok = true; };
      e.img.src = path;
    }
    cache.set(path, e);
  }
  return e.ok ? e.img : null;
}

// 画像を黒く塗りつぶしたもの（未発見の怪異用）
const silCache = new Map();
function silhouette(img, key) {
  let c = silCache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#0c0912';
    g.fillRect(0, 0, c.width, c.height);
    silCache.set(key, c);
  }
  return c;
}

export const FONT = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif';

export function font(ctx, px, bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${px}px ${FONT}`;
}

// 文字を1行描く。opts: size, color, align, bold, maxW, outline
export function text(ctx, str, x, y, { size = 20, color = '#f4efe6', align = 'left', bold = true, maxW, outline = false, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  font(ctx, size, bold);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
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
export function wrapText(ctx, str, x, y, maxW, lineH, opts = {}) {
  font(ctx, opts.size || 20, opts.bold ?? false);
  let line = '';
  for (const ch of str) {
    if (ch === '\n' || ctx.measureText(line + ch).width > maxW) {
      text(ctx, line, x, y, { bold: false, ...opts });
      y += lineH;
      line = ch === '\n' ? '' : ch;
    } else line += ch;
  }
  if (line) {
    text(ctx, line, x, y, { bold: false, ...opts });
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

// 怪異を1体描く。(x, y) は体の中心、r は半径、facing は 1=右向き / -1=左向き。
// form は形態番号。silhouette=true で黒塗り（未発見）。
export function drawYokai(ctx, { id, form = 1, name, color, x, y, r, facing = 1, silhouette: sil = false }) {
  let img = getImage(`assets/yokai/${id}_${form}.png`);
  let key = `${id}_${form}`;
  if (!img && form > 1) {
    img = getImage(`assets/yokai/${id}_1.png`);
    key = `${id}_1`;
  }
  if (img) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.drawImage(sil ? silhouette(img, key) : img, -r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    ctx.restore();
    return;
  }
  // 仮の絵
  if (form >= 2 && !sil) {
    // 形態が進むと、ふちが金色になり、ひとまわり立派になる
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.14, r * 1.19, 0, 0, Math.PI * 2);
    ctx.fillStyle = form >= 3 ? '#ffd35c' : 'rgba(255,211,92,0.55)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = sil ? '#0c0912' : color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = sil ? '#3a3350' : '#1d1826';
  ctx.stroke();
  if (sil) {
    text(ctx, '？', x, y, { size: Math.round(r * 0.9), align: 'center', color: '#3a3350' });
    return;
  }
  if (form >= 3) {
    // 真の姿の印（小さな冠）
    ctx.fillStyle = '#ffd35c';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.4, y - r * 1.0);
    ctx.lineTo(x - r * 0.4, y - r * 1.4);
    ctx.lineTo(x - r * 0.15, y - r * 1.15);
    ctx.lineTo(x, y - r * 1.45);
    ctx.lineTo(x + r * 0.15, y - r * 1.15);
    ctx.lineTo(x + r * 0.4, y - r * 1.4);
    ctx.lineTo(x + r * 0.4, y - r * 1.0);
    ctx.fill();
  }
  ctx.fillStyle = '#1d1826';
  const ex = x + facing * r * 0.35;
  ctx.beginPath();
  ctx.arc(ex - r * 0.22, y - r * 0.35, Math.max(2, r * 0.1), 0, Math.PI * 2);
  ctx.arc(ex + r * 0.22, y - r * 0.35, Math.max(2, r * 0.1), 0, Math.PI * 2);
  ctx.fill();
  const short = name.replace(/^(立派な|赤いコートの|素顔の)/, '');
  text(ctx, short.length > 3 ? short.slice(0, 2) : short, x, y + r * 0.35, { size: Math.max(11, Math.round(r * 0.5)), align: 'center', color: '#1d1826', maxW: r * 1.8 });
}

// 手下（怪異の影）。黒いもやに白い目。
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
  morning: ['#f6c9a0', '#bfe0f0', '#9fd0e8'],
  day: ['#7cc0ee', '#b8e0f8', '#dff2fb'],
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

// 調査車両
export function drawCar(ctx, x, groundY, t, scale = 1) {
  const img = getImage('assets/car/car.png');
  ctx.save();
  ctx.translate(x, groundY);
  ctx.scale(scale, scale);
  if (img) {
    ctx.drawImage(img, -90, -130, 180, 130);
  } else {
    ctx.fillStyle = '#e8dcc0';
    rr(ctx, -85, -100, 160, 78, 14);
    ctx.fill();
    ctx.fillStyle = '#c9523f';
    ctx.fillRect(-85, -58, 160, 14);
    ctx.fillStyle = '#9fd3e0';
    rr(ctx, 10, -90, 54, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#1d1826';
    ctx.beginPath();
    ctx.arc(-48, -18, 19, 0, Math.PI * 2);
    ctx.arc(42, -18, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, -100);
    ctx.lineTo(-52, -140);
    ctx.stroke();
    ctx.fillStyle = '#ffd35c';
    ctx.beginPath();
    ctx.arc(-52, -142, 6 + Math.sin(t * 4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
