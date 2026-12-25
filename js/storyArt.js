// 紙芝居の絵を、コードで描く（街づくりの紙芝居: 段階が上がったときの4場面と、もう1つの結末の4場面）。
// assets/story に同じ名前の画像を置けば、そちらが使われる。絵柄は、ホーム画面の街なみと同じ（影絵の建物、窓の明かり、IDKの絵）。
import { IDK_BY_ID } from '../data/idk.js';
import { drawIdk, text } from './draw.js';

// 建物の列。lit = 窓に明かりがついている割合
function skyline(ctx, f, base, { n, min, vary, w, col, lit = 0, seed = 7, win = '#ffd35c' }) {
  const step = f.w / n;
  for (let i = 0; i < n; i++) {
    const h = min + (((i * seed * 37) % 97) / 97) * vary;
    const x = f.x + i * step;
    ctx.fillStyle = col;
    ctx.fillRect(x + 2, base - h, w, h);
    for (let wy = base - h + 12, k = 0; wy < base - 10; wy += 20, k++) for (let wx = x + 8, m = 0; wx < x + w - 8; wx += 14, m++) {
      if (((i * 7 + k * 5 + m * 3 + seed) % 10) / 10 >= lit) continue;
      ctx.fillStyle = win;
      ctx.fillRect(wx, wy, 7, 10);
    }
  }
}
const actor = (ctx, id, x, y, r, facing = 1, form = 1, sil = false) => drawIdk(ctx, { id, form, name: IDK_BY_ID[id].name, color: IDK_BY_ID[id].color, x, y: y - r * 1.3, r, facing, silhouette: sil });
const sky = (ctx, f, a, b) => { const g = ctx.createLinearGradient(0, f.y, 0, f.y + f.h); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(f.x, f.y, f.w, f.h); };
const ground = (ctx, f, y, col) => { ctx.fillStyle = col; ctx.fillRect(f.x, y, f.w, f.y + f.h - y); };
const stars = (ctx, f, n) => { ctx.fillStyle = '#ffffff'; for (let i = 0; i < n; i++) ctx.fillRect(f.x + ((i * 197.3) % f.w), f.y + 10 + ((i * 89.7) % (f.h * 0.5)), 2, 2); };
// 見なれない小さな生きもの（顔は描かない。小さく、頭が大きい影）
function small(ctx, x, y, s, col = '#f0e2d0') {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.arc(x, y - s * 1.5, s * 0.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.5, s * 0.42, s * 0.55, 0, 0, Math.PI * 2); ctx.fill();
}

const ART = {
  // 村: 店に「営業時間」の札
  city_1(ctx, f) {
    sky(ctx, f, '#9fcbe0', '#e8e2c8');
    const g = f.y + f.h - 90;
    skyline(ctx, f, g, { n: 9, min: 50, vary: 40, w: 84, col: '#b9a48c' });
    ground(ctx, f, g, '#9c9890');
    // 店と札
    ctx.fillStyle = '#c9b9a4'; ctx.fillRect(f.x + 330, g - 150, 240, 150);
    ctx.fillStyle = '#b5653c'; ctx.beginPath(); ctx.moveTo(f.x + 310, g - 150); ctx.lineTo(f.x + 450, g - 215); ctx.lineTo(f.x + 590, g - 150); ctx.fill();
    ctx.fillStyle = '#5a4030'; ctx.fillRect(f.x + 420, g - 80, 60, 80);
    ctx.fillStyle = '#f1e8d0'; ctx.fillRect(f.x + 356, g - 122, 120, 34);
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3; ctx.strokeRect(f.x + 356, g - 122, 120, 34);
    text(ctx, '営業時間', f.x + 416, g - 104, { size: 20, align: 'center', color: '#3a2a20' });
    actor(ctx, 'kappa', f.x + 640, g + 40, 46, -1);
    actor(ctx, 'zashiki', f.x + 250, g + 44, 40, 1);
  },
  // 町: 駅。みんな、同じ方へ歩く
  city_2(ctx, f) {
    sky(ctx, f, '#f0c79a', '#f4e6c8');
    const g = f.y + f.h - 90;
    skyline(ctx, f, g, { n: 8, min: 80, vary: 70, w: 96, col: '#a8937e', lit: 0.2, win: 'rgba(255,255,255,0.35)' });
    ground(ctx, f, g, '#8f8b86');
    ctx.fillStyle = '#d8d2c0'; ctx.fillRect(f.x + 560, g - 190, 300, 190);
    ctx.fillStyle = '#6f8f6a'; ctx.fillRect(f.x + 540, g - 210, 340, 28);
    ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.arc(f.x + 710, g - 150, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3a2a20'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x + 710, g - 150, 26, 0, Math.PI * 2); ctx.moveTo(f.x + 710, g - 150); ctx.lineTo(f.x + 710, g - 168); ctx.moveTo(f.x + 710, g - 150); ctx.lineTo(f.x + 722, g - 150); ctx.stroke();
    text(ctx, '駅', f.x + 710, g - 196, { size: 20, align: 'center', color: '#f4efe6' });
    ['jinmenken', 'suit_gaikotsu', 'hanako', 'kuchisake', 'bigfoot'].forEach((id, i) => actor(ctx, id, f.x + 90 + i * 100, g + 46, 38 + (id === 'bigfoot' ? 10 : 0), 1));
  },
  // 都市: 夜になっても、窓の明かりが消えない
  city_3(ctx, f) {
    sky(ctx, f, '#151a36', '#3a3458');
    stars(ctx, f, 14);
    const g = f.y + f.h - 80;
    skyline(ctx, f, g, { n: 10, min: 150, vary: 130, w: 80, col: '#1d1a30', lit: 0.85, seed: 11 });
    ground(ctx, f, g, '#3a3848');
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 8; i++) ctx.fillRect(f.x + 30 + i * 115, g + 36, 60, 6);
    actor(ctx, 'tsuchinoko', f.x + 450, g + 50, 46, 1);
    ctx.fillStyle = '#ffd35c'; ctx.fillRect(f.x + 510, g - 6, 44, 30);
  },
  // 大都市: 空が少しせまくなった。星は見えない
  city_4(ctx, f) {
    sky(ctx, f, '#2c2a44', '#4a4460');
    const g = f.y + f.h - 60;
    skyline(ctx, f, g, { n: 7, min: 250, vary: 90, w: 124, col: '#16142a', lit: 0.9, seed: 5 });
    skyline(ctx, f, g, { n: 11, min: 120, vary: 120, w: 70, col: '#221f3a', lit: 0.8, seed: 13, win: '#bfeaff' });
    ground(ctx, f, g, '#33313f');
    ctx.fillStyle = '#ff6a6a'; for (let i = 0; i < 7; i++) ctx.fillRect(f.x + 62 + i * (f.w / 7), f.y + 60 + ((i * 53) % 60), 6, 6);
    actor(ctx, 'nessie', f.x + 200, g + 40, 40, 1);
    actor(ctx, 'zashiki', f.x + 700, g + 42, 34, -1);
  },
  true_1(ctx, f) {
    ART.city_4(ctx, f);
    const g = f.y + f.h - 60;
    actor(ctx, 'kappa', f.x + 380, g + 44, 40, 1);
    actor(ctx, 'hanako', f.x + 480, g + 44, 36, -1);
    actor(ctx, 'jinmenken', f.x + 580, g + 46, 36, -1);
    ctx.fillStyle = '#bfeaff'; ctx.fillRect(f.x + 548, g + 6, 18, 26); // 小さな光る板
    ctx.fillStyle = 'rgba(191,234,255,0.3)'; ctx.beginPath(); ctx.arc(f.x + 557, g + 18, 34, 0, Math.PI * 2); ctx.fill();
  },
  // 資料館: 足あと、写真
  true_2(ctx, f) {
    sky(ctx, f, '#4a4456', '#6a6070');
    const g = f.y + f.h - 80;
    ground(ctx, f, g, '#3a3340');
    for (let i = 0; i < 3; i++) {
      const x = f.x + 150 + i * 240;
      ctx.fillStyle = '#e8e2d2'; ctx.fillRect(x, g - 200, 150, 110);
      ctx.strokeStyle = '#8a7a58'; ctx.lineWidth = 6; ctx.strokeRect(x, g - 200, 150, 110);
      ctx.fillStyle = '#5a4a3a'; ctx.fillRect(x + 55, g - 90, 40, 90);
      ctx.fillStyle = '#7a6a58';
      if (i === 0) for (const [dx, dy] of [[45, 30], [90, 60]]) { ctx.beginPath(); ctx.ellipse(x + dx, g - 200 + dy, 12, 20, 0.2, 0, Math.PI * 2); ctx.fill(); }
      if (i === 1) { ctx.fillStyle = '#9a9aa4'; ctx.fillRect(x + 30, g - 180, 90, 70); ctx.fillStyle = 'rgba(60,60,70,0.5)'; ctx.beginPath(); ctx.ellipse(x + 75, g - 142, 14, 28, 0, 0, Math.PI * 2); ctx.fill(); }
      if (i === 2) { ctx.strokeStyle = '#7a6a58'; ctx.lineWidth = 3; ctx.beginPath(); for (let k = 0; k < 12; k++) { ctx.moveTo(x + 24 + k * 9, g - 145 - ((k * 7) % 5) * 7); ctx.lineTo(x + 24 + k * 9, g - 145 + ((k * 7) % 5) * 7); } ctx.stroke(); }
    }
    actor(ctx, 'suit_gaikotsu', f.x + 110, g + 50, 40, 1);
    actor(ctx, 'bigfoot', f.x + 800, g + 54, 52, -1);
    actor(ctx, 'chupacabra', f.x + 520, g + 48, 36, 1);
  },
  // 街はずれで、見なれない小さな生きものが生まれた
  true_3(ctx, f) {
    sky(ctx, f, '#1b1a34', '#3a3550');
    const g = f.y + f.h - 100;
    skyline(ctx, f, g + 10, { n: 14, min: 30, vary: 60, w: 50, col: '#14122a', lit: 0.7, seed: 9 });
    ground(ctx, f, g, '#2f3a34');
    ctx.fillStyle = 'rgba(255,240,200,0.25)'; ctx.beginPath(); ctx.ellipse(f.x + 450, g + 50, 110, 26, 0, 0, Math.PI * 2); ctx.fill();
    small(ctx, f.x + 450, g + 62, 22);
    actor(ctx, 'kappa', f.x + 310, g + 66, 44, 1);
    actor(ctx, 'zashiki', f.x + 570, g + 64, 38, -1);
    actor(ctx, 'tsuchinoko', f.x + 680, g + 66, 40, -1);
    actor(ctx, 'jinmenken', f.x + 200, g + 68, 38, 1);
  },
  // むかしむかし、の、はじまり
  true_4(ctx, f) {
    sky(ctx, f, '#f0c79a', '#fbeed0');
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(f.x + f.w / 2, f.y + f.h - 120, 90, 0, Math.PI * 2); ctx.fill();
    const g = f.y + f.h - 110;
    ctx.fillStyle = '#5a7a58'; ctx.beginPath(); ctx.moveTo(f.x, f.y + f.h); ctx.quadraticCurveTo(f.x + f.w / 2, g - 40, f.x + f.w, f.y + f.h); ctx.fill();
    ['kappa', 'zashiki', 'jinmenken', 'hanako'].forEach((id, i) => actor(ctx, id, f.x + 250 + i * 90 + (i > 1 ? 120 : 0), g + 44 + Math.abs(i - 1.5) * 14, 36, i < 2 ? 1 : -1, 1, true));
    small(ctx, f.x + f.w / 2, g + 40, 18, '#14101c');
  },
};
// その絵を描けたら true（無ければ false を返し、紙芝居の画面が仮の枠を出す）
export function drawStoryArt(ctx, image, frame) {
  if (!ART[image]) return false;
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x, frame.y, frame.w, frame.h);
  ctx.clip();
  ART[image](ctx, frame);
  ctx.restore();
  return true;
}
