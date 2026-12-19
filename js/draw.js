// 描画の共通部品。画像が無いときは仮の絵（色付きの図形＋名前の文字）を出す。
const cache = new Map();

// 画像を読み込む。まだ読めていない・ファイルが無い場合は null を返す。
export function getImage(path) {
  let e = cache.get(path);
  if (!e) {
    e = { img: new Image(), ok: false };
    e.img.onload = () => { e.ok = true; };
    e.img.src = path;
    cache.set(path, e);
  }
  return e.ok ? e.img : null;
}

export const FONT = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif';

export function font(ctx, px, bold = true) {
  ctx.font = `${bold ? 'bold ' : ''}${px}px ${FONT}`;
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

export function inRect(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function drawButton(ctx, r, label, { fill = '#3d3552', text = '#f4efe6', size = 22, enabled = true } = {}) {
  ctx.save();
  if (!enabled) ctx.globalAlpha = 0.45;
  rr(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = text;
  font(ctx, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1, r.w - 12);
  ctx.restore();
}

export function drawBar(ctx, x, y, w, h, ratio, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
}

// 怪異を1体描く。(x, y) は体の中心、r は半径、facing は 1=右向き / -1=左向き。
export function drawYokai(ctx, { id, form = 1, name, color, x, y, r, facing = 1 }) {
  const img = getImage(`assets/yokai/${id}_${form}.png`);
  if (img) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.drawImage(img, -r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    ctx.restore();
    return;
  }
  // 仮の絵
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#1d1826';
  ctx.stroke();
  // 目（向いている側に寄せる）
  ctx.fillStyle = '#1d1826';
  const ex = x + facing * r * 0.35;
  ctx.beginPath();
  ctx.arc(ex - r * 0.22, y - r * 0.35, Math.max(2, r * 0.1), 0, Math.PI * 2);
  ctx.arc(ex + r * 0.22, y - r * 0.35, Math.max(2, r * 0.1), 0, Math.PI * 2);
  ctx.fill();
  // 名前の文字
  font(ctx, Math.max(11, Math.round(r * 0.5)));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.length > 3 ? name.slice(0, 2) : name, x, y + r * 0.35, r * 1.8);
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
