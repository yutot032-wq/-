// 季節と行事の飾りを、街の上に描く（平面の街・立体の街の両方で使う）。記念の家具の絵もここ。
// at(wx, wy) は、マスの位置 → 画面の位置 { x, y, k=1マスの大きさ }（画面の外なら null でよい）。
// 軽くするための決まり: 飾る場所は、置いてある物が変わったときだけ数え直す。数にも上限をつける。
import { H, FULL } from './screen.js';
import { BUILDING_BY_ID } from '../data/buildings.js';
import { dirOf, doorOf, isHouse, sizeOf } from './townLogic.js';
import { text } from './draw.js';

const MAX = { door: 24, tree: 14, stall: 6, light: 30 };
const LIGHT_COLORS = ['#ff6b6b', '#ffd35c', '#7dff9a', '#7fc8ff', '#f4a8ff'];
const rnd = (i, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

function spots(sc) {
  if (sc._season && sc._season.rev === sc.rev && sc._season.len === sc.game.state.town.cells.length) return sc._season;
  const cells = sc.game.state.town.cells;
  const doors = cells.filter(isHouse).slice(0, MAX.door).map((c) => { const d = doorOf(c), v = dirOf(c); return { x: d.x + v.x * 0.35, y: d.y + v.y * 0.35, px: -v.y, py: v.x }; });
  const trees = cells.filter((c) => c.type === 'tree' || c.type === 'forest').slice(0, MAX.tree).map((c) => ({ x: c.x + sizeOf(c) / 2, y: c.y + sizeOf(c) + 0.25 }));
  const roads = cells.filter((c) => c.type === 'road');
  const step = Math.max(4, Math.floor(roads.length / MAX.stall));
  const stalls = roads.filter((_, i) => i % step === 2).slice(0, MAX.stall).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
  const lights = cells.filter((c) => { const d = BUILDING_BY_ID[c.type]; return d.kind !== 'ground' && (d.size || 1) >= 2; }).slice(0, MAX.light).map((c) => ({ x: c.x, y: c.y + sizeOf(c), w: sizeOf(c) }));
  return (sc._season = { rev: sc.rev, len: cells.length, doors, trees, stalls, lights });
}

// ---- 小さな絵（k = 1マスの大きさ）----
const line = (ctx, c, w) => { ctx.strokeStyle = c; ctx.lineWidth = w; };
function kadomatsu(ctx, x, y, k) {
  ctx.fillStyle = '#b08a5a'; ctx.fillRect(x - k * 0.1, y - k * 0.14, k * 0.2, k * 0.14);
  ctx.fillStyle = '#5f9a6a';
  for (const [dx, h] of [[-0.06, 0.42], [0, 0.52], [0.06, 0.36]]) ctx.fillRect(x + dx * k - k * 0.025, y - k * 0.14 - h * k, k * 0.05, h * k);
  ctx.fillStyle = '#c0443a'; ctx.fillRect(x - k * 0.1, y - k * 0.1, k * 0.2, k * 0.03);
}
function pumpkin(ctx, x, y, k, lit) {
  const r = k * 0.17;
  ctx.fillStyle = '#e8943a'; ctx.beginPath(); ctx.ellipse(x, y - r * 0.8, r, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  line(ctx, '#1d1826', Math.max(1, k * 0.03)); ctx.stroke();
  ctx.fillStyle = '#4a8a5a'; ctx.fillRect(x - r * 0.12, y - r * 1.9, r * 0.24, r * 0.4);
  ctx.fillStyle = lit ? '#ffe9a0' : '#3a2416';
  ctx.beginPath(); ctx.moveTo(x - r * 0.55, y - r * 0.9); ctx.lineTo(x - r * 0.2, y - r * 0.9); ctx.lineTo(x - r * 0.38, y - r * 1.25); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + r * 0.55, y - r * 0.9); ctx.lineTo(x + r * 0.2, y - r * 0.9); ctx.lineTo(x + r * 0.38, y - r * 1.25); ctx.fill();
  ctx.fillRect(x - r * 0.45, y - r * 0.6, r * 0.9, r * 0.16);
}
function dango(ctx, x, y, k) {
  ctx.fillStyle = '#b08a5a'; ctx.fillRect(x - k * 0.16, y - k * 0.08, k * 0.32, k * 0.08);
  ctx.fillStyle = '#f4efe6'; line(ctx, '#1d1826', Math.max(1, k * 0.025));
  for (const [dx, dy] of [[-0.09, 0.13], [0, 0.13], [0.09, 0.13], [-0.045, 0.2], [0.045, 0.2], [0, 0.27]]) { ctx.beginPath(); ctx.arc(x + dx * k, y - dy * k, k * 0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
}
function susuki(ctx, x, y, k, t) {
  line(ctx, '#d8c890', Math.max(1.5, k * 0.04));
  for (let i = 0; i < 3; i++) { const sway = Math.sin(t * 1.3 + i) * k * 0.04; ctx.beginPath(); ctx.moveTo(x + (i - 1) * k * 0.05, y); ctx.quadraticCurveTo(x + (i - 1) * k * 0.1, y - k * 0.3, x + (i - 1) * k * 0.16 + sway, y - k * 0.55); ctx.stroke(); }
}
function stall(ctx, x, y, k, lit) {
  const w = k * 0.9, h = k * 0.6;
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(x - w / 2, y - h * 0.45, w, h * 0.45);
  ctx.fillStyle = '#3a2a20'; ctx.fillRect(x - w / 2, y - h, w * 0.06, h); ctx.fillRect(x + w / 2 - w * 0.06, y - h, w * 0.06, h);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f4efe6' : '#c0443a'; ctx.fillRect(x - w * 0.56 + i * w * 0.187, y - h * 1.25, w * 0.19, h * 0.3); }
  for (let i = 0; i < 3; i++) { ctx.fillStyle = lit ? '#ffb45c' : '#d8644a'; ctx.beginPath(); ctx.ellipse(x - w * 0.3 + i * w * 0.3, y - h * 0.8, k * 0.06, k * 0.08, 0, 0, Math.PI * 2); ctx.fill(); }
}

export function drawSeason(ctx, sc, at, { tod, now }) {
  const fest = sc.fest ? sc.fest.id : null;
  const season = sc.season || 'summer';
  const S = spots(sc);
  const t = sc.t || 0;
  const night = tod === 'night' || tod === 'evening';
  const each = (list, fn) => { for (let i = 0; i < list.length; i++) { const p = at(list[i].x, list[i].y); if (p && p.y > 64 && p.y < H + 20) fn(p, list[i], i); } };
  if (fest === 'newyear') each(S.doors, (p, d) => { const q = at(d.x + d.px * 0.45, d.y + d.py * 0.45), r = at(d.x - d.px * 0.45, d.y - d.py * 0.45); if (q) kadomatsu(ctx, q.x, q.y, p.k); if (r) kadomatsu(ctx, r.x, r.y, p.k); });
  if (fest === 'setsubun') each(S.doors, (p, d, i) => { ctx.fillStyle = '#d8c08a'; for (let j = 0; j < 7; j++) { ctx.beginPath(); ctx.arc(p.x + (rnd(i, j) - 0.5) * p.k * 0.9, p.y + (rnd(j, i + 3) - 0.3) * p.k * 0.5, Math.max(1.5, p.k * 0.035), 0, Math.PI * 2); ctx.fill(); } });
  if (fest === 'hanami') each(S.trees, (p, d, i) => { ctx.fillStyle = i % 2 ? '#5f8fc0' : '#c0564a'; ctx.fillRect(p.x - p.k * 0.4, p.y - p.k * 0.12, p.k * 0.8, p.k * 0.3); ctx.fillStyle = '#f4efe6'; ctx.fillRect(p.x - p.k * 0.1, p.y - p.k * 0.05, p.k * 0.2, p.k * 0.1); });
  if (fest === 'matsuri') {
    each(S.stalls, (p) => stall(ctx, p.x, p.y, p.k, night));
    if (night) for (let i = 0; i < 3; i++) { // 花火
      const ph = ((t * 0.35 + i * 0.37) % 1), cx = FULL.x + FULL.w * (0.2 + 0.3 * i + rnd(Math.floor(t * 0.35 + i * 0.37), i) * 0.1), cy = 110 + rnd(i, Math.floor(t * 0.35 + i * 0.37)) * 70;
      ctx.globalAlpha = Math.max(0, 1 - ph); ctx.fillStyle = LIGHT_COLORS[(i + Math.floor(t * 0.35 + i * 0.37)) % 5];
      for (let j = 0; j < 14; j++) { const a = (j / 14) * Math.PI * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * ph * 60, cy + Math.sin(a) * ph * 60 + ph * ph * 16, 3, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
  }
  if (fest === 'tsukimi') {
    each(S.doors, (p, d) => { dango(ctx, p.x, p.y, p.k); const q = at(d.x + d.px * 0.5, d.y + d.py * 0.5); if (q) susuki(ctx, q.x, q.y, p.k, t); });
    if (night) { ctx.fillStyle = '#fff4c0'; ctx.beginPath(); ctx.arc(FULL.x + FULL.w - 330, 118, 30, 0, Math.PI * 2); ctx.fill(); }
  }
  if (fest === 'halloween') each(S.doors, (p) => pumpkin(ctx, p.x, p.y, p.k, night));
  if (fest === 'yearend') each(S.lights, (p, d, i) => { const q = at(d.x + d.w, d.y); if (!q) return; for (let j = 0; j <= 6; j++) { const on = night ? (Math.floor(t * 2) + j + i) % 3 !== 0 : true; ctx.globalAlpha = on ? 1 : 0.35; ctx.fillStyle = LIGHT_COLORS[(j + i) % 5]; ctx.beginPath(); ctx.arc(p.x + (q.x - p.x) * (j / 6), p.y + (q.y - p.y) * (j / 6) - p.k * 0.32 - Math.sin((j / 6) * Math.PI) * -p.k * 0.08, Math.max(2, p.k * 0.055), 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; });
  // 夏: セミ（昼の間、木のそばに鳴き声）
  if (season === 'summer' && fest !== 'tsuyu' && !night && S.trees.length) { const i = Math.floor(t / 3) % S.trees.length; const p = at(S.trees[i].x, S.trees[i].y - 1.2); if (p && p.y > 70 && (t % 3) < 1.8) text(ctx, 'ミーン', p.x, p.y, { size: 13, align: 'center', color: '#f4efe6', outline: true, bold: false }); }
  // 空から降るもの: 雨（梅雨）・雪（冬）・花びら（花見）・落ち葉（秋）
  const fall = fest === 'tsuyu' ? 'rain' : fest === 'hanami' ? 'petal' : season === 'winter' ? 'snow' : season === 'autumn' ? 'leaf' : null;
  if (!fall) return;
  const x0 = FULL.x, w = FULL.w, top = 62, hh = H - top;
  const count = { rain: 70, snow: 46, petal: 26, leaf: 12 }[fall];
  if (fall === 'rain') { line(ctx, 'rgba(190,215,235,0.55)', 1.5); ctx.beginPath(); }
  for (let i = 0; i < count; i++) {
    const sp = fall === 'rain' ? 1.6 + rnd(i, 2) * 0.6 : 0.08 + rnd(i, 2) * 0.08;
    const ph = (rnd(i, 1) + t * sp) % 1;
    const x = x0 + ((rnd(i, 3) * w + (fall === 'rain' ? -ph * 40 : Math.sin(t * 0.8 + i) * 18)) + w) % w;
    const y = top + ph * hh;
    if (fall === 'rain') { ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 14); }
    else if (fall === 'snow') { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x, y, 1.6 + rnd(i, 5) * 1.6, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.fillStyle = fall === 'petal' ? 'rgba(255,205,220,0.9)' : i % 2 ? 'rgba(214,120,60,0.9)' : 'rgba(224,180,70,0.9)'; ctx.beginPath(); ctx.ellipse(x, y, 4, 2.4, t * 1.5 + i, 0, Math.PI * 2); ctx.fill(); }
  }
  if (fall === 'rain') ctx.stroke();
}

// ---- 行事の記念の家具（家の中に置く）。(cx, bottom) は足元の中心、w・h は大きさ ----
export function drawSouvenir(ctx, id, cx, bottom, w, h) {
  const k = Math.max(w, h);
  ctx.save();
  line(ctx, '#1d1826', 2);
  const ball = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
  if (id === 'ev_kagamimochi') {
    ctx.fillStyle = '#b08a5a'; ctx.fillRect(cx - w * 0.45, bottom - h * 0.18, w * 0.9, h * 0.18); ctx.strokeRect(cx - w * 0.45, bottom - h * 0.18, w * 0.9, h * 0.18);
    ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.ellipse(cx, bottom - h * 0.34, w * 0.38, h * 0.18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, bottom - h * 0.6, w * 0.27, h * 0.15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ball(cx, bottom - h * 0.84, w * 0.13, '#e8943a');
  } else if (id === 'ev_oni_mask') {
    ctx.fillStyle = '#c0443a'; ctx.beginPath(); ctx.ellipse(cx, bottom - h * 0.42, w * 0.42, h * 0.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f1e8d0'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * w * 0.3, bottom - h * 0.72); ctx.lineTo(cx + s * w * 0.2, bottom - h); ctx.lineTo(cx + s * w * 0.1, bottom - h * 0.78); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#1d1826'; ctx.fillRect(cx - w * 0.25, bottom - h * 0.52, w * 0.16, h * 0.07); ctx.fillRect(cx + w * 0.09, bottom - h * 0.52, w * 0.16, h * 0.07);
    ctx.fillStyle = '#f4efe6'; ctx.fillRect(cx - w * 0.2, bottom - h * 0.28, w * 0.4, h * 0.09); ctx.strokeRect(cx - w * 0.2, bottom - h * 0.28, w * 0.4, h * 0.09);
  } else if (id === 'ev_sakura_bonsai') {
    ctx.fillStyle = '#6a7a9a'; ctx.fillRect(cx - w * 0.35, bottom - h * 0.2, w * 0.7, h * 0.2); ctx.strokeRect(cx - w * 0.35, bottom - h * 0.2, w * 0.7, h * 0.2);
    line(ctx, '#5c4230', 5); ctx.beginPath(); ctx.moveTo(cx, bottom - h * 0.2); ctx.quadraticCurveTo(cx - w * 0.2, bottom - h * 0.45, cx + w * 0.05, bottom - h * 0.62); ctx.stroke(); line(ctx, '#1d1826', 2);
    for (const [dx, dy, r] of [[-0.14, 0.66, 0.2], [0.14, 0.7, 0.22], [0, 0.84, 0.2]]) ball(cx + dx * w, bottom - dy * h, r * w, '#f0b8c8');
  } else if (id === 'ev_teruteru') {
    line(ctx, '#8a7a68', 2); ctx.beginPath(); ctx.moveTo(cx, bottom - h); ctx.lineTo(cx, bottom - h * 0.8); ctx.stroke(); line(ctx, '#1d1826', 2);
    ctx.fillStyle = '#f4efe6'; ctx.beginPath(); ctx.moveTo(cx - w * 0.16, bottom - h * 0.5); ctx.lineTo(cx - w * 0.42, bottom); ctx.lineTo(cx + w * 0.42, bottom); ctx.lineTo(cx + w * 0.16, bottom - h * 0.5); ctx.fill(); ctx.stroke();
    ball(cx, bottom - h * 0.62, w * 0.3, '#f4efe6');
    ctx.fillStyle = '#1d1826'; ctx.fillRect(cx - w * 0.16, bottom - h * 0.66, 3, 3); ctx.fillRect(cx + w * 0.1, bottom - h * 0.66, 3, 3);
  } else if (id === 'ev_kingyo') {
    ctx.fillStyle = 'rgba(159,208,232,0.75)'; ctx.beginPath(); ctx.ellipse(cx, bottom - h * 0.45, w * 0.45, h * 0.45, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e8644a'; ctx.beginPath(); ctx.ellipse(cx - w * 0.05, bottom - h * 0.4, w * 0.14, h * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + w * 0.07, bottom - h * 0.4); ctx.lineTo(cx + w * 0.2, bottom - h * 0.52); ctx.lineTo(cx + w * 0.2, bottom - h * 0.28); ctx.fill();
    ctx.fillStyle = '#6a8ab0'; ctx.fillRect(cx - w * 0.3, bottom - h * 0.95, w * 0.6, h * 0.1); ctx.strokeRect(cx - w * 0.3, bottom - h * 0.95, w * 0.6, h * 0.1);
  } else if (id === 'ev_dango') dango(ctx, cx, bottom, k * 1.7);
  else if (id === 'ev_pumpkin') pumpkin(ctx, cx, bottom, k * 2.6, true);
  else if (id === 'ev_lights') {
    ctx.fillStyle = '#5c4230'; ctx.fillRect(cx - w * 0.08, bottom - h * 0.16, w * 0.16, h * 0.16);
    ctx.fillStyle = '#4a8a5a'; ctx.beginPath(); ctx.moveTo(cx, bottom - h); ctx.lineTo(cx - w * 0.46, bottom - h * 0.14); ctx.lineTo(cx + w * 0.46, bottom - h * 0.14); ctx.closePath(); ctx.fill(); ctx.stroke();
    [[0, 0.8], [-0.12, 0.6], [0.14, 0.55], [-0.24, 0.36], [0.02, 0.38], [0.26, 0.3], [-0.3, 0.2], [0.1, 0.2]].forEach(([dx, dy], i) => { ctx.fillStyle = LIGHT_COLORS[i % 5]; ctx.beginPath(); ctx.arc(cx + dx * w, bottom - dy * h, 3.5, 0, Math.PI * 2); ctx.fill(); });
  }
  ctx.restore();
}
