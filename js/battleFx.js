// 戦闘の攻撃の絵と見せ場（追加仕様08 P5）。見た目だけ。戦闘の計算（js/battle.js）は変えない。
// ・PARTS …… コードで描く部品（斬った跡の弧、衝撃の輪、つめの3本線、弾、炎、氷、雷 など）
// ・drawEffect … 戦闘が積んだ演出（battle.effects）を、キャラごとの表（data/battleFx.js）に従って描く
// ・Show …… 見せ場（超ダメージの白い光、顔の帯、ボスの登場、まとめて倒した、砦が落ちる）
// 軽さの決まり（README「携帯での軽さ」）: ぼかし（shadowBlur）と、毎コマのグラデーション作りは使わない。光は、うすい色を重ねて出す。
import { CONFIG } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { CUT_NAMES, ENEMY_FX, FX_MODES, IDK_FX, ROLE_FX, SHOW } from '../data/battleFx.js';
import { charColor, drawIdk, text } from './draw.js';
import { FULL, W } from './screen.js';

const L = CONFIG.lane;
const VIEW = CONFIG.battleView;
const VS = VIEW.unitScale;
const TAU = Math.PI * 2;
const footY = (yOff) => L.groundY + VIEW.rowTop + (((yOff || 0) + 9) / 18) * (VIEW.rowBottom - VIEW.rowTop); // 足もとの高さ（js/scenes/battleScene.js の rowOf と同じ）
const out = (p) => 1 - (1 - p) * (1 - p); // 速く出て、ゆっくり止まる

// 動作確認用の数（tools/check/fxshow.js が見る）: 描いた回数を、キャラごと・部品ごとに数える
export const fxStats = { draws: 0, byId: {}, parts: {}, cuts: 0, flashes: 0, telegraphs: 0, multi: 0, intros: 0 };

// いま描いている攻撃の絵の持ちもの（部品が読む）
const G = { e: null, dir: 1, seed: 0, q: 1, a: 1, x1: 0, y1: 0, x2: 0, y2: 0, g1: 0, g2: 0, r1: 0, r2: 0, px: 0, py: 0 };
const rnd = (i) => { const v = Math.sin(G.seed * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); }; // 攻撃ごとに決まった乱数（毎コマ同じ値になる）
const fade = (ctx, a) => { ctx.globalAlpha = G.a * (a < 0 ? 0 : a > 1 ? 1 : a); };
function rrPath(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
}
function starPath(ctx, x, y, r, rot, pts = 5) {
  for (let i = 0; i < pts * 2; i++) { const a = rot + (i * Math.PI) / pts, rr = i % 2 ? r * 0.45 : r; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
  ctx.closePath();
}
function dots(ctx, n, fn) { ctx.beginPath(); for (let i = 0; i < n; i++) { const d = fn(i); ctx.moveTo(d[0] + d[2], d[1]); ctx.arc(d[0], d[1], d[2], 0, TAU); } }
const D = [0, 0, 0];
const dot = (x, y, r) => { D[0] = x; D[1] = y; D[2] = r; return D; };

// ---------------- 部品 ----------------
// どれも (ctx, x, y, p, s, o): x,y=場所 / p=0→1の進み / s=大きさ / o=細かい指定（色など）
export const PARTS = {
  // 斬った跡の弧
  slash(ctx, x, y, p, s, o) {
    const d = G.dir, k = out(Math.min(1, p * 2.2));
    const a0 = o.up ? 0.9 : -1.15, a1 = a0 + (o.up ? -2.2 : 2.3) * k;
    ctx.save(); ctx.translate(x - d * s * 0.35, y); ctx.scale(d, 1); if (o.rot) ctx.rotate(o.rot);
    fade(ctx, (1 - p) * 1.3); ctx.fillStyle = o.c || '#fff6d8';
    ctx.beginPath(); ctx.arc(0, 0, s, a0, a1, !!o.up); ctx.arc(-s * 0.28, 0, s * 0.86, a1, a0, !o.up); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = o.c2 || '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, s, a0, a1, !!o.up); ctx.stroke();
    ctx.restore();
  },
  // 打った衝撃の輪（flat: 地面に寝た輪）
  ring(ctx, x, y, p, s, o) {
    const r = s * (0.25 + 0.75 * out(p));
    fade(ctx, 1 - p); ctx.strokeStyle = o.c || '#ffe9a0'; ctx.lineWidth = (o.w || 6) * (1 - p) + 1.5;
    ctx.beginPath(); ctx.ellipse(x, y, r, o.flat ? Math.max(4, r * 0.28) : r, 0, 0, TAU); ctx.stroke();
    if (!o.flat && !o.plain) {
      ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + G.seed; ctx.moveTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); ctx.lineTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5); }
      ctx.stroke();
    }
  },
  // 範囲攻撃の大きな絵: とどく範囲ぜんたいが光り、輪が広がって、土けむりが立つ（s=範囲の半径）
  area(ctx, x, y, p, s, o) {
    const r = s, ry = Math.max(12, r * 0.2), k = 0.35 + 0.65 * out(p);
    fade(ctx, (1 - p) * 0.38); ctx.fillStyle = o.c || '#ffdc8c'; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.fill();
    fade(ctx, 1 - p); ctx.strokeStyle = o.c2 || '#fff2c0'; ctx.lineWidth = 5 * (1 - p) + 2; ctx.beginPath(); ctx.ellipse(x, y, r * k, ry * k, 0, 0, TAU); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.stroke();
    const n = G.q < 1 ? 3 : 6;
    fade(ctx, (1 - p) * 0.7); ctx.fillStyle = '#ebe1cd';
    dots(ctx, n, (i) => { const a = (i / n) * TAU + G.seed; return dot(x + Math.cos(a) * r * k, y + Math.sin(a) * ry * k - out(p) * 14, 5 + p * 7); }); ctx.fill();
  },
  // つめの3本線
  claws(ctx, x, y, p, s, o) {
    const d = G.dir, k = Math.min(1, p * 3);
    fade(ctx, (1 - p) * 1.4); ctx.strokeStyle = o.c || '#ffffff'; ctx.lineCap = 'round'; ctx.lineWidth = o.w || 4;
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) { const x0 = x + d * (-s * 0.3 + i * s * 0.34), y0 = y - s * 0.7 + Math.abs(i) * s * 0.12; ctx.moveTo(x0, y0); ctx.lineTo(x0 + d * s * 0.5 * k, y0 + s * 1.3 * k); }
    ctx.stroke(); ctx.lineCap = 'butt';
  },
  // 弾（うしろに尾を引く。line: 黒い縁取り）
  ball(ctx, x, y, p, s, o) {
    const r = s * 0.3;
    fade(ctx, 0.4); ctx.strokeStyle = o.c || '#ffe9a0'; ctx.lineWidth = r * 1.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(G.px, G.py); ctx.lineTo(x, y); ctx.stroke(); ctx.lineCap = 'butt';
    fade(ctx, 1); ctx.fillStyle = o.c || '#ffe9a0'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (o.line) { ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5; ctx.stroke(); }
    ctx.fillStyle = o.c2 || '#ffffff'; ctx.beginPath(); ctx.arc(x - r * 0.22, y - r * 0.22, r * 0.48, 0, TAU); ctx.fill();
  },
  // 炎（色を変えると、青い炎・緑の炎・黒い炎になる。edge: 縁の色）
  flame(ctx, x, y, p, s, o) {
    const n = o.n || 3;
    fade(ctx, p < 0.15 ? p / 0.15 : (1 - p) * 1.5);
    for (let pass = 0; pass < 2; pass++) {
      const k = pass ? 0.55 : 1;
      ctx.fillStyle = pass ? o.c2 || '#ffe37a' : o.c || '#ff7a3a';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const bx = x + (i - (n - 1) / 2) * s * 0.42, h = s * k * (0.9 + 0.35 * Math.sin(p * 14 + i * 2.1 + G.seed)), w = s * 0.26 * k, by = y + s * 0.35;
        ctx.moveTo(bx, by - h); ctx.quadraticCurveTo(bx + w * 1.6, by - h * 0.35, bx + w, by); ctx.quadraticCurveTo(bx, by + w * 0.6, bx - w, by); ctx.quadraticCurveTo(bx - w * 1.6, by - h * 0.35, bx, by - h);
      }
      ctx.fill();
      if (!pass && o.edge) { ctx.strokeStyle = o.edge; ctx.lineWidth = 2; ctx.stroke(); }
    }
  },
  // 狐火（1つぶんの小さな炎。尾の数だけ飛ぶ）
  foxfire(ctx, x, y, p, s, o) { PARTS.flame(ctx, x, y, 0.3 + p * 0.3, s, { n: 1, c: '#ff9a3a', c2: '#fff0a0' }); },
  // 氷のかけら
  ice(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 3 : o.n || 5, k = out(p);
    fade(ctx, (1 - p) * 1.5); ctx.fillStyle = o.c || '#dff6ff'; ctx.strokeStyle = o.c2 || '#6ab8e8'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.7 + (rnd(i) - 0.5) * 0.3, d0 = s * (0.2 + 0.8 * k), l = s * 0.5, w = s * 0.14;
      const ux = Math.cos(a), uy = Math.sin(a), cx = x + ux * d0, cy = y + uy * d0;
      ctx.moveTo(cx + ux * l, cy + uy * l); ctx.lineTo(cx - uy * w, cy + ux * w); ctx.lineTo(cx - ux * l * 0.5, cy - uy * l * 0.5); ctx.lineTo(cx + uy * w, cy - ux * w); ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
  },
  // 氷の柱（地面から立つ）
  icepillar(ctx, x, y, p, s, o) {
    const h = s * 2.6 * Math.min(1, p * 3.5), w = s * 0.55;
    fade(ctx, (1 - p) * 1.7); ctx.fillStyle = 'rgba(200,238,255,0.85)'; ctx.strokeStyle = '#6ab8e8'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.6, y - h * 0.8); ctx.lineTo(x, y - h); ctx.lineTo(x + w * 0.7, y - h * 0.7); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - w * 0.1, y - h * 0.9); ctx.lineTo(x + w * 0.2, y - 2); ctx.stroke();
  },
  // 雷（line: 自分から相手へ。無ければ、上から落ちる）
  bolt(ctx, x, y, p, s, o) {
    let x1, y1, x2, y2;
    if (o.line) { x1 = G.x1; y1 = G.y1; x2 = G.x2; y2 = G.y2; } else { x1 = x + (rnd(1) - 0.5) * s; y1 = y - s * 3.4; x2 = x; y2 = y; }
    const f = Math.floor(p * 5), n = 6;
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let i = 1; i < n; i++) { const k = i / n, j = (rnd(i + f * 7) - 0.5) * s * 0.8; if (o.line) ctx.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k + j); else ctx.lineTo(x1 + (x2 - x1) * k + j, y1 + (y2 - y1) * k); }
    ctx.lineTo(x2, y2);
    fade(ctx, (1 - p) * 0.5); ctx.strokeStyle = o.c || '#ffe23a'; ctx.lineWidth = 9; ctx.stroke();
    fade(ctx, (1 - p) * 1.6); ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
  },
  // 水しぶき
  splash(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 4 : 7;
    fade(ctx, (1 - p) * 1.5); ctx.fillStyle = o.c || '#9fe0ff';
    dots(ctx, n, (i) => { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.42, v = s * (1.2 + rnd(i) * 0.8); return dot(x + Math.cos(a) * v * p, y + Math.sin(a) * v * p + s * 1.6 * p * p, 3 + rnd(i + 9) * 3); }); ctx.fill();
    ctx.strokeStyle = o.c2 || '#e8f8ff'; ctx.lineWidth = 3 * (1 - p) + 1; ctx.beginPath(); ctx.ellipse(x, y + s * 0.1, s * 0.9 * out(p) + 1, s * 0.22 * out(p) + 1, 0, Math.PI, TAU); ctx.stroke();
  },
  // 大波（ネッシー）: 範囲のはしからはしへ、波が走る
  tidal(ctx, x, y, p, s, o) {
    const d = G.dir, R = G.e.rad || 80, h = s * 1.7 * Math.sin(Math.min(1, p * 1.3) * Math.PI) + 4, x0 = x - d * R, adv = d * R * 2 * out(p);
    fade(ctx, (1 - p) * 1.3 + 0.15); ctx.fillStyle = o.c || 'rgba(110,190,240,0.78)';
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.quadraticCurveTo(x0 + adv * 0.6, y - h * 0.3, x0 + adv * 0.85, y - h); ctx.quadraticCurveTo(x0 + adv * 1.1, y - h * 1.05, x0 + adv * 1.06, y - h * 0.55); ctx.quadraticCurveTo(x0 + adv * 0.95, y - h * 0.5, x0 + adv, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#eaf8ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 + adv * 0.55, y - h * 0.42); ctx.quadraticCurveTo(x0 + adv * 0.8, y - h * 0.9, x0 + adv * 0.85, y - h); ctx.quadraticCurveTo(x0 + adv * 1.1, y - h * 1.05, x0 + adv * 1.06, y - h * 0.55); ctx.stroke();
  },
  // 風の渦
  swirl(ctx, x, y, p, s, o) {
    const sp = 0.5 + 0.5 * out(p);
    fade(ctx, (1 - p) * 1.4); ctx.strokeStyle = o.c || 'rgba(225,255,240,0.92)'; ctx.lineWidth = o.w || 3; ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      for (let j = 0; j <= 8; j++) { const a = p * 9 + k * Math.PI + j * 0.5, r = s * sp * (j / 8); const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r * 0.7 - (o.rise ? (8 - j) * s * 0.07 * p : 0); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  },
  // 毒の泡（色を変えると、眠りの泡）
  bubbles(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 3 : o.n || 5;
    fade(ctx, (1 - p) * 1.5); ctx.fillStyle = o.c || 'rgba(176,122,232,0.72)'; ctx.strokeStyle = o.c2 || '#3a2458'; ctx.lineWidth = 1.5;
    dots(ctx, n, (i) => dot(x + (rnd(i) - 0.5) * s * 1.4 + Math.sin(p * 8 + i) * 3, y + s * 0.4 - (0.3 + rnd(i + 5)) * s * 1.3 * p, (3 + rnd(i + 3) * 5) * (0.6 + p * 0.6)));
    ctx.fill(); ctx.stroke();
  },
  // 骨（回りながら飛ぶ）
  bone(ctx, x, y, p, s, o) {
    const a = p * 12 * G.dir, c = Math.cos(a) * s * 0.5, sn = Math.sin(a) * s * 0.5, r = s * 0.14, py = y - s * 1.2 * Math.sin(p * Math.PI);
    fade(ctx, (1 - p) * 2); ctx.lineCap = 'round'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = s * 0.2 + 3;
    ctx.beginPath(); ctx.moveTo(x - c, py - sn); ctx.lineTo(x + c, py + sn); ctx.stroke();
    ctx.strokeStyle = o.c || '#f1ecd9'; ctx.lineWidth = s * 0.2; ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = o.c || '#f1ecd9';
    ctx.beginPath(); for (const e of [-1, 1]) { ctx.moveTo(x + e * c, py + e * sn); ctx.arc(x + e * c - sn * 0.25, py + e * sn + c * 0.25, r, 0, TAU); ctx.arc(x + e * c + sn * 0.25, py + e * sn - c * 0.25, r, 0, TAU); } ctx.fill();
  },
  // 糸（自分から相手へのびる）
  thread(ctx, x, y, p, s, o) {
    const k = Math.min(1, p * 2.5), x2 = G.x1 + (G.x2 - G.x1) * k, y2 = G.y1 + (G.y2 - G.y1) * k;
    fade(ctx, (1 - p) * 1.7); ctx.strokeStyle = o.c || '#f4f4ff'; ctx.lineWidth = o.w || 2.5;
    ctx.beginPath(); ctx.moveTo(G.x1, G.y1); ctx.quadraticCurveTo((G.x1 + x2) / 2, (G.y1 + y2) / 2 + s * (0.8 - 0.6 * k), x2, y2); ctx.stroke();
  },
  // 巣（相手にからむ）
  web(ctx, x, y, p, s, o) {
    const k = out(Math.min(1, p * 2)) * s;
    fade(ctx, (1 - p) * 1.6); ctx.strokeStyle = o.c || '#f4f4ff'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    for (const rr of [0.45, 0.85]) for (let i = 0; i <= 6; i++) { const a = (i / 6) * TAU, px = x + Math.cos(a) * k * rr, py = y + Math.sin(a) * k * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke();
  },
  // 光線（from: 'hat' で、頭の上から出る）
  beam(ctx, x, y, p, s, o) {
    const w = (o.w || 8) * (1 - p) + 2, y1 = o.from === 'hat' ? G.y1 - G.r1 * 1.25 : G.y1;
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(G.x1, y1); ctx.lineTo(G.x2, G.y2);
    fade(ctx, (1 - p) * 0.4); ctx.strokeStyle = o.c || '#9dffb0'; ctx.lineWidth = w + 12; ctx.stroke();
    fade(ctx, (1 - p) * 1.3); ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w * 0.35; ctx.stroke(); ctx.lineCap = 'butt';
  },
  // すり抜ける光の線（スカイフィッシュ）: 相手をつきぬけて、うしろまで走る
  lightline(ctx, x, y, p, s, o) {
    const xa = G.x1, xb = G.x2 + G.dir * s * 3.2, k = out(Math.min(1, p * 2.2)), hx = xa + (xb - xa) * k, tx = xa + (xb - xa) * Math.max(0, k - 0.5);
    const ya = G.y1 + (G.y2 - G.y1) * Math.max(0, k - 0.5), yb = G.y1 + (G.y2 - G.y1) * Math.min(1, k * 1.2);
    ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ya); ctx.lineTo(hx, yb);
    fade(ctx, (1 - p) * 0.5); ctx.strokeStyle = o.c || '#bff4ff'; ctx.lineWidth = 14; ctx.stroke();
    fade(ctx, (1 - p) * 1.5); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineCap = 'butt';
  },
  // 星
  star(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? Math.min(2, o.n || 3) : o.n || 3;
    fade(ctx, (1 - p) * 1.6); ctx.fillStyle = o.c || '#ffe46a';
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.9 + (rnd(i) - 0.5) * 0.4, d0 = s * (0.3 + out(p) * 0.8); starPath(ctx, x + Math.cos(a) * d0, y + Math.sin(a) * d0, s * 0.28, p * 4 + i); }
    ctx.fill(); ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.2; ctx.stroke();
  },
  // 音の波
  wave(ctx, x, y, p, s, o) {
    const base = G.dir > 0 ? 0 : Math.PI;
    ctx.strokeStyle = o.c || '#fff6d8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const k = p * 1.4 - i * 0.2; if (k <= 0 || k > 1) continue; fade(ctx, 1 - k); ctx.beginPath(); ctx.arc(x, y, s * (0.3 + k * 1.1), base - 0.7, base + 0.7); ctx.stroke(); }
    ctx.lineCap = 'butt';
  },
  // 岩（地面からはじける）
  rock(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 2 : o.n || 4;
    fade(ctx, (1 - p) * 1.7); ctx.fillStyle = o.c || '#8a7a6a'; ctx.strokeStyle = '#2a2028'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.55, v = s * (1.4 + rnd(i)), px = x + Math.cos(a) * v * p, py = y + Math.sin(a) * v * p + s * 2.2 * p * p, r = s * (0.14 + rnd(i + 4) * 0.14), ro = p * 6 + i;
      for (let j = 0; j < 5; j++) { const b = ro + (j / 5) * TAU, rr = r * (0.75 + ((j * 7 + i) % 3) * 0.15); if (j) ctx.lineTo(px + Math.cos(b) * rr, py + Math.sin(b) * rr); else ctx.moveTo(px + Math.cos(b) * rr, py + Math.sin(b) * rr); }
      ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
  },
  // 花びら（色を変えると、鱗粉や葉）
  petals(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 3 : o.n || 6;
    fade(ctx, (1 - p) * 1.6); ctx.fillStyle = o.c || '#ffb8d0';
    ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + G.seed, d0 = s * (0.2 + out(p) * 0.9), px = x + Math.cos(a) * d0 + Math.sin(p * 6 + i) * 4, py = y + Math.sin(a) * d0 * 0.7 + p * s * 0.4; ctx.moveTo(px, py); ctx.ellipse(px, py, s * 0.17, s * 0.08, a + p * 5, 0, TAU); }
    ctx.fill();
  },
  // 札（card: 名刺）
  paper(ctx, x, y, p, s, o) {
    const w = s * (o.card ? 0.5 : 0.34), h = s * (o.card ? 0.3 : 0.62);
    ctx.save(); ctx.translate(x, y); ctx.rotate(p * 10 * G.dir);
    fade(ctx, 1); ctx.fillStyle = o.c || '#fbf6e6'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5;
    ctx.fillRect(-w / 2, -h / 2, w, h); ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = o.c2 || '#c0443a';
    if (o.card) ctx.fillRect(-w * 0.3, -h * 0.1, w * 0.6, h * 0.16); else { ctx.fillRect(-w * 0.12, -h * 0.38, w * 0.24, h * 0.76); ctx.fillRect(-w * 0.3, -h * 0.2, w * 0.6, h * 0.08); }
    ctx.restore();
  },
  // かみつきの歯形（上下の歯が閉じる）
  teeth(ctx, x, y, p, s, o) {
    const k = Math.min(1, p * 3.5), gap = s * 0.75 * (1 - k), w = s * 0.95, n = 4;
    fade(ctx, (1 - p) * 1.9); ctx.fillStyle = o.c || '#ffffff'; ctx.strokeStyle = o.c2 || '#1d1826'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const e of [-1, 1]) { const by = y + e * (gap + s * 0.42); ctx.moveTo(x - w / 2, by); for (let i = 0; i < n; i++) { ctx.lineTo(x - w / 2 + ((i + 0.5) * w) / n, by - e * s * 0.42); ctx.lineTo(x - w / 2 + ((i + 1) * w) / n, by); } ctx.closePath(); }
    ctx.fill(); ctx.stroke();
  },
  // 赤い牙の跡（2本の牙が刺さり、跡が残る）
  fangs(ctx, x, y, p, s, o) {
    const k = Math.min(1, p * 3.5);
    fade(ctx, (1 - p) * 1.9); ctx.fillStyle = o.c || '#e83a4a'; ctx.strokeStyle = '#4a0a14'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const e of [-1, 1]) { const fx = x + e * s * 0.28, top = y - s * 1.1 + k * s * 0.6; ctx.moveTo(fx - s * 0.15, top); ctx.lineTo(fx + s * 0.15, top); ctx.lineTo(fx - e * s * 0.04, top + s * 0.78); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    if (p > 0.28) { dots(ctx, 2, (i) => dot(x + (i ? 1 : -1) * s * 0.28, y + s * 0.3, 3 + p * 5)); ctx.fill(); }
  },
  // 大きなハサミ（2枚の刃が閉じる）
  scissors(ctx, x, y, p, s, o) {
    const d = G.dir, ang = 0.75 * (1 - Math.min(1, p * 3));
    fade(ctx, (1 - p) * 1.7);
    ctx.save(); ctx.translate(x - d * s * 0.7, y); ctx.scale(d, 1);
    for (const e of [-1, 1]) {
      ctx.save(); ctx.rotate(e * ang);
      ctx.fillStyle = o.c || '#e8e8f0'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -e * 3); ctx.lineTo(s * 1.6, 0); ctx.lineTo(0, e * s * 0.22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = o.c2 || '#c0443a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(-s * 0.24, e * s * 0.22, s * 0.17, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  },
  // 大きな足あと（地面に押される）
  foot(ctx, x, y, p, s, o) {
    const k = p < 0.2 ? 1.6 - p * 3 : 1;
    fade(ctx, (1 - p) * 1.6);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k * 0.45);
    ctx.fillStyle = o.c || 'rgba(50,34,26,0.82)';
    ctx.beginPath(); ctx.ellipse(0, s * 0.15, s * 0.42, s * 0.7, 0, 0, TAU);
    for (let i = 0; i < 4; i++) { const tx = (i - 1.5) * s * 0.25, ty = -s * 0.78 + Math.abs(i - 1.5) * s * 0.08; ctx.moveTo(tx + s * 0.12, ty); ctx.arc(tx, ty, s * 0.12, 0, TAU); }
    ctx.fill(); ctx.restore();
  },
  // 巨大な手が上から落ちる（色を変えると、骨の手）
  bighand(ctx, x, y, p, s, o) {
    const k = Math.min(1, p / 0.3), drop = (1 - k * k) * s * 5, sq = p >= 0.3 ? Math.max(0, 0.5 - p) * 0.7 : 0;
    fade(ctx, p < 0.6 ? 1 : (1 - p) * 2.5);
    ctx.save(); ctx.translate(x, y - drop); ctx.scale(1 + sq, 1 - sq);
    ctx.fillStyle = o.c || '#f1e6ea'; ctx.strokeStyle = o.c2 || '#1d1826'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) rrPath(ctx, -s * 0.62 + i * s * 0.32, -s * 1.5 + Math.abs(i - 1.5) * s * 0.12, s * 0.27, s * 0.85, s * 0.12);
    rrPath(ctx, s * 0.5, -s * 0.78, s * 0.55, s * 0.27, s * 0.12);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); rrPath(ctx, -s * 0.66, -s * 0.8, s * 1.32, s * 0.8, s * 0.2); ctx.fill(); ctx.stroke();
    ctx.restore();
  },
  // 地面から出る白い手（花子さん）
  ghand(ctx, x, y, p, s, o) {
    const h = Math.sin(Math.min(1, p * 1.4) * Math.PI) * s * 2.6;
    fade(ctx, 1); ctx.strokeStyle = o.c || '#f1e6ea'; ctx.lineCap = 'round'; ctx.lineWidth = s * 0.34;
    ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.quadraticCurveTo(x - s * 0.4, y - h * 0.5, x + 4, y - h); ctx.stroke();
    ctx.lineWidth = s * 0.15; ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(x + 4, y - h); ctx.lineTo(x + 4 + i * s * 0.22, y - h - s * 0.55 + Math.abs(i) * s * 0.08); }
    ctx.stroke(); ctx.lineCap = 'butt';
  },
  // 羊（夢の男）: 相手の頭の上をはねる
  sheep(ctx, x, y, p, s, o) {
    const hop = Math.abs(Math.sin(p * Math.PI * 2)) * s * 0.5, px = x + (p - 0.5) * s * 1.2 * G.dir, py = y - s * 1.3 - hop;
    fade(ctx, p < 0.15 ? p / 0.15 : (1 - p) * 2); ctx.fillStyle = '#fbfbff'; ctx.strokeStyle = '#5a5a7a'; ctx.lineWidth = 3;
    dots(ctx, 5, (i) => { const a = (i / 5) * TAU; return dot(px + Math.cos(a) * s * 0.22, py + Math.sin(a) * s * 0.14, s * 0.2); }); ctx.stroke(); ctx.fill();
    ctx.fillStyle = '#3a3048'; ctx.beginPath(); ctx.arc(px + G.dir * s * 0.36, py - s * 0.02, s * 0.13, 0, TAU); ctx.fill();
  },
  // うちわ（天狗）
  fan(ctx, x, y, p, s, o) {
    const d = G.dir, a = -1.0 + 2.0 * out(Math.min(1, p * 2.2));
    fade(ctx, (1 - p) * 1.7);
    ctx.save(); ctx.translate(x + d * s * 0.9, y + s * 0.2); ctx.scale(d, 1); ctx.rotate(a);
    ctx.fillStyle = o.c || '#4aa860'; ctx.strokeStyle = '#1d3a24'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) { const b = -Math.PI / 2 + i * 0.32; ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(b - 0.22) * s * 0.7, Math.sin(b - 0.22) * s * 0.7, Math.cos(b) * s * 1.25, Math.sin(b) * s * 1.25); ctx.quadraticCurveTo(Math.cos(b + 0.22) * s * 0.7, Math.sin(b + 0.22) * s * 0.7, 0, 0); }
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, s * 0.55); ctx.stroke();
    ctx.restore();
  },
  // 重力の輪（メガ）: 地面がへこみ、輪がちぢむ
  gravity(ctx, x, y, p, s, o) {
    fade(ctx, (1 - p) * 0.55); ctx.fillStyle = '#1e1032'; ctx.beginPath(); ctx.ellipse(x, y + 4, s * 1.1, s * 0.26, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = o.c || '#b48af0'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) { const k = 1 - ((p * 1.5 + i / 3) % 1); fade(ctx, (1 - p) * (1.1 - k) * 1.6); ctx.beginPath(); ctx.ellipse(x, y + 4, s * 1.5 * k + 4, s * 0.36 * k + 1, 0, 0, TAU); ctx.stroke(); }
    fade(ctx, 1 - p); ctx.beginPath();
    for (let i = -1; i <= 1; i++) { const ax = x + i * s * 0.6, ay = y - s * 1.7 + p * s * 1.1; ctx.moveTo(ax, ay - s * 0.5); ctx.lineTo(ax, ay); ctx.moveTo(ax - 6, ay - 7); ctx.lineTo(ax, ay); ctx.lineTo(ax + 6, ay - 7); }
    ctx.stroke();
  },
  // 振り下ろす道具（kind: book=本 / club=金棒 / axe=斧 / kine=杵 / hoe=くわ / knife=刃）
  weapon(ctx, x, y, p, s, o) {
    const d = G.dir, a = -1.5 + 2.4 * out(Math.min(1, p * 2.6)), len = s * 1.5, k = o.kind;
    fade(ctx, p < 0.55 ? 1 : (1 - p) * 2.2);
    ctx.save(); ctx.translate(x - d * s * 0.9, y + s * 0.5); ctx.scale(d, 1); ctx.rotate(a);
    ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5;
    if (k !== 'book') { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-3, -len, 6, len); ctx.strokeRect(-3, -len, 6, len); }
    ctx.fillStyle = o.c || '#8a8a94';
    ctx.beginPath();
    if (k === 'book') ctx.rect(-s * 0.4, -len - s * 0.1, s * 0.8, s * 0.58);
    else if (k === 'club') { ctx.moveTo(-s * 0.12, -len * 0.4); ctx.lineTo(-s * 0.26, -len - s * 0.25); ctx.lineTo(s * 0.26, -len - s * 0.25); ctx.lineTo(s * 0.12, -len * 0.4); ctx.closePath(); }
    else if (k === 'axe') { ctx.moveTo(0, -len * 0.7); ctx.quadraticCurveTo(s * 0.8, -len * 0.6, s * 0.62, -len * 1.14); ctx.lineTo(0, -len * 0.98); ctx.closePath(); }
    else if (k === 'kine') ctx.rect(-s * 0.55, -len - s * 0.2, s * 1.1, s * 0.44);
    else if (k === 'hoe') ctx.rect(0, -len, s * 0.55, s * 0.18);
    else { ctx.moveTo(-s * 0.08, -len * 0.3); ctx.lineTo(0, -len * 1.2); ctx.lineTo(s * 0.1, -len * 0.3); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
    if (k === 'book') { ctx.fillStyle = '#f4efe0'; ctx.fillRect(-s * 0.34, -len + s * 0.36, s * 0.68, s * 0.08); }
    if (k === 'club') { ctx.fillStyle = '#e8c23a'; dots(ctx, 4, (i) => dot((i % 2 ? 1 : -1) * s * 0.1, -len * (0.55 + i * 0.13), s * 0.05)); ctx.fill(); }
    ctx.restore();
  },
  // 大きな煙（爆弾）
  smoke(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 3 : 6;
    fade(ctx, (1 - p) * 0.85); ctx.fillStyle = o.c || '#cfc8d8';
    dots(ctx, n, (i) => { const a = (i / n) * TAU + G.seed, d0 = s * 0.7 * out(p); return dot(x + Math.cos(a) * d0, y + Math.sin(a) * d0 * 0.6 - p * s * 0.5, s * (0.3 + 0.3 * out(p))); }); ctx.fill();
    if (o.core && p < 0.5) { fade(ctx, 1 - p * 2); ctx.fillStyle = o.core; ctx.beginPath(); ctx.arc(x, y, s * 0.7 * (1 - p), 0, TAU); ctx.fill(); }
  },
  // 貝がら
  shell(ctx, x, y, p, s, o) {
    const r = s * 0.38;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p * 8 * G.dir);
    fade(ctx, 1); ctx.fillStyle = o.c || '#ffc8d8'; ctx.strokeStyle = '#8a4a5a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, r, Math.PI, TAU); ctx.lineTo(0, r * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(0, r * 0.8); ctx.lineTo(Math.sin(i * 0.6) * r, -Math.cos(i * 0.6) * r); } ctx.stroke();
    ctx.restore();
  },
  // 骨のやり
  spear(ctx, x, y, p, s, o) {
    const a = G.px === x && G.py === y ? (G.dir > 0 ? 0 : Math.PI) : Math.atan2(y - G.py, x - G.px);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    fade(ctx, 1); ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-s * 1.4, 0); ctx.lineTo(0, 0); ctx.stroke();
    ctx.strokeStyle = o.c || '#f1ecd9'; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = o.c || '#f1ecd9'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(s * 0.45, 0); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  },
  // 光の柱（宇宙人の連れ去り）: 空から地面まで
  pillar(ctx, x, y, p, s, o) {
    const top = 70, w = s, al = p < 0.15 ? p / 0.15 : (1 - p) * 1.3;
    ctx.fillStyle = o.c || '#c8ffbe';
    fade(ctx, al * 0.28); ctx.beginPath(); ctx.moveTo(x - w * 0.4, top); ctx.lineTo(x + w * 0.4, top); ctx.lineTo(x + w * 1.3, y); ctx.lineTo(x - w * 1.3, y); ctx.closePath(); ctx.fill();
    fade(ctx, al * 0.42); ctx.beginPath(); ctx.moveTo(x - w * 0.2, top); ctx.lineTo(x + w * 0.2, top); ctx.lineTo(x + w * 0.75, y); ctx.lineTo(x - w * 0.75, y); ctx.closePath(); ctx.fill();
    fade(ctx, al); ctx.strokeStyle = o.c || '#c8ffbe'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const k = (p * 2 + i / 3) % 1; ctx.beginPath(); ctx.ellipse(x, y - (y - top) * k, w * (1.3 - k * 0.9), w * 0.25 * (1.1 - k * 0.7), 0, 0, TAU); ctx.stroke(); }
  },
  // 残像（うしろに、うすい影と線が残る）
  after(ctx, x, y, p, s, o) {
    const d = G.dir;
    ctx.fillStyle = o.c || 'rgba(255,255,255,0.5)';
    for (let i = 1; i <= 3; i++) { fade(ctx, (1 - p) * (0.6 - i * 0.14)); ctx.beginPath(); ctx.ellipse(x - d * i * s * 0.6 * (0.4 + p), y, s * 0.5, s * 0.85, 0, 0, TAU); ctx.fill(); }
    fade(ctx, 1 - p); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(x - d * s * 0.6, y + i * s * 0.4); ctx.lineTo(x - d * s * (1.9 + p), y + i * s * 0.4); } ctx.stroke();
  },
  // 土けむり
  dust(ctx, x, y, p, s, o) {
    const d = G.dir, n = G.q < 1 ? 2 : 4;
    fade(ctx, (1 - p) * 0.8); ctx.fillStyle = o.c || '#d8ccb4';
    dots(ctx, n, (i) => dot(x - d * (i * s * 0.4 + p * s * 0.8) + (i % 2 ? d * s * 0.5 : 0), y - 2 - p * s * 0.3 * ((i % 2) + 1), s * (0.16 + p * 0.2))); ctx.fill();
  },
  // 張り手（開いた手のひら）
  palm(ctx, x, y, p, s, o) {
    const d = G.dir, k = p < 0.25 ? 0.6 + p * 2.4 : 1.2 - (p - 0.25) * 0.2;
    fade(ctx, (1 - p) * 1.8);
    ctx.save(); ctx.translate(x - d * s * 0.5 * (1 - Math.min(1, p * 4)), y); ctx.scale(k * d, k);
    ctx.fillStyle = o.c || '#7ac86a';
    ctx.beginPath(); ctx.ellipse(0, s * 0.15, s * 0.36, s * 0.4, 0, 0, TAU);
    for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.38, fx = Math.cos(a) * s * 0.55, fy = s * 0.1 + Math.sin(a) * s * 0.55; ctx.moveTo(fx, fy); ctx.ellipse(fx, fy, s * 0.09, s * 0.22, a + Math.PI / 2, 0, TAU); }
    ctx.moveTo(-s * 0.4, s * 0.1); ctx.ellipse(-s * 0.42, s * 0.1, s * 0.09, s * 0.2, -0.9, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, s * 0.15, s * 0.2, 0.4, 2.2); ctx.stroke();
    ctx.restore();
  },
  // こぶし（うしろに勢いの線）
  fist(ctx, x, y, p, s, o) {
    const d = G.dir, px = x - d * s * 0.9 * (1 - out(Math.min(1, p * 4)));
    fade(ctx, (1 - p) * 1.8); ctx.fillStyle = o.c || '#f0d8b8'; ctx.strokeStyle = o.c2 || '#1d1826'; ctx.lineWidth = 2;
    ctx.beginPath(); rrPath(ctx, px - s * 0.38, y - s * 0.34, s * 0.76, s * 0.68, s * 0.2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); for (let i = 1; i <= 3; i++) { ctx.moveTo(px + d * s * 0.05, y - s * 0.34 + i * s * 0.17); ctx.lineTo(px + d * s * 0.36, y - s * 0.34 + i * s * 0.17); } ctx.stroke();
    ctx.strokeStyle = o.c || '#f0d8b8'; ctx.lineWidth = 3;
    ctx.beginPath(); for (let i = -1; i <= 1; i++) { ctx.moveTo(px - d * s * 0.5, y + i * s * 0.25); ctx.lineTo(px - d * s * (1.0 + 0.6 * (1 - p)), y + i * s * 0.25); } ctx.stroke();
  },
  // ぽかぽか（小さな星が、次々にはじける）
  poka(ctx, x, y, p, s, o) {
    const n = o.n || 5;
    ctx.fillStyle = o.c || '#fff2a0'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.2;
    for (let i = 0; i < n; i++) {
      const k = p * 1.7 - i * (0.7 / n);
      if (k <= 0 || k >= 1) continue;
      fade(ctx, (1 - k) * 1.5); ctx.beginPath(); starPath(ctx, x + (rnd(i) - 0.5) * s * 1.7, y + (rnd(i + 7) - 0.5) * s * 1.5, s * (0.22 + k * 0.36), i, 4); ctx.fill(); ctx.stroke();
    }
  },
  // 布（一反木綿）: 波うちながらのびて、相手に巻きつく
  cloth(ctx, x, y, p, s, o) {
    const k = Math.min(1, p * 2.5), x1 = G.x1, y1 = G.y1, x2 = x1 + (G.x2 - x1) * k, y2 = y1 + (G.y2 - y1) * k, m = 6;
    fade(ctx, (1 - p) * 1.6); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (let j = 1; j <= m; j++) { const t = j / m; ctx.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + Math.sin(t * 9 + p * 20) * s * 0.24); }
    ctx.strokeStyle = '#1d1826'; ctx.lineWidth = s * 0.3 + 3; ctx.stroke(); ctx.strokeStyle = o.c || '#fbfbf4'; ctx.lineWidth = s * 0.3; ctx.stroke();
    if (k >= 1) { ctx.lineWidth = s * 0.16; for (const e of [-0.35, 0.3]) { ctx.beginPath(); ctx.ellipse(G.x2, G.y2 + e * s, s * 0.8, s * 0.2, 0.15, 0, TAU); ctx.stroke(); } }
    ctx.lineCap = 'butt';
  },
  // 影がのびる（ドッペルゲンガー）: 地面をはって、相手の足もとで立ち上がる
  shadow(ctx, x, y, p, s, o) {
    const k = out(Math.min(1, p * 2.2)), d = G.dir, x1 = G.x1, x2 = x1 + (G.x2 - x1) * k, gy = G.g2, g1 = G.g1;
    fade(ctx, (1 - p) * 1.2 + 0.1); ctx.fillStyle = o.c || 'rgba(20,12,34,0.88)';
    ctx.beginPath(); ctx.moveTo(x1, g1 - 4); ctx.quadraticCurveTo((x1 + x2) / 2, gy - 14, x2 - d * s * 0.5, gy - 6);
    ctx.lineTo(x2 - d * s * 0.3, gy - s * 1.1 * k); ctx.lineTo(x2 - d * s * 0.12, gy - 8); ctx.lineTo(x2 + d * s * 0.12, gy - s * 1.6 * k); ctx.lineTo(x2 + d * s * 0.3, gy - 6); ctx.lineTo(x2 + d * s * 0.5, gy - s * 1.0 * k); ctx.lineTo(x2 + d * s * 0.6, gy + 4);
    ctx.quadraticCurveTo((x1 + x2) / 2, gy + 14, x1, g1 + 6); ctx.closePath(); ctx.fill();
  },
  // 吹雪（雪女）: 自分から相手へ、雪が流れる
  blizzard(ctx, x, y, p, s, o) {
    const n = G.q < 1 ? 6 : 12, d = G.dir, len = Math.abs(G.x2 - G.x1) + s;
    fade(ctx, (1 - p) * 1.5); ctx.fillStyle = o.c || '#f4fbff';
    dots(ctx, n, (i) => { const k = (rnd(i) + p * 1.2) % 1; return dot(G.x1 + d * len * k, G.y1 + (G.y2 - G.y1) * k + (rnd(i + 3) - 0.5) * s * 1.6 + Math.sin(p * 10 + i) * 4, 1.5 + rnd(i + 5) * 3); }); ctx.fill();
    ctx.strokeStyle = 'rgba(220,244,255,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let i = 0; i < 3; i++) { const yy = G.y1 + (i - 1) * s * 0.6, k = (p * 1.5 + i * 0.3) % 1; ctx.moveTo(G.x1 + d * len * k, yy); ctx.lineTo(G.x1 + d * len * Math.min(1, k + 0.25), yy + (G.y2 - G.y1) * 0.25); } ctx.stroke();
  },
  // 4人でとびかかる（妖怪っずの4発目）: 4色の線が、相手に集まる
  gang(ctx, x, y, p, s, o) {
    const d = G.dir, cs = ['#ff6a5a', '#6ab8ff', '#7ad86a', '#ffd35c'], k = out(Math.min(1, p * 2.4));
    ctx.lineCap = 'round'; ctx.lineWidth = 7; fade(ctx, (1 - p) * 1.6);
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 0.5, sx0 = x - d * Math.cos(a) * s * 2.6, sy0 = y - s * 1.4 + Math.sin(a) * s * 2.2, k0 = Math.max(0, k - 0.4);
      ctx.strokeStyle = cs[i]; ctx.beginPath(); ctx.moveTo(sx0 + (x - sx0) * k0, sy0 + (y - sy0) * k0); ctx.lineTo(sx0 + (x - sx0) * k, sy0 + (y - sy0) * k); ctx.stroke();
    }
    ctx.lineCap = 'butt';
  },
  // とびこえた跡（バニーマン）: 相手の頭の上を越える点線
  arcover(ctx, x, y, p, s, o) {
    fade(ctx, 1 - p); ctx.strokeStyle = o.c || 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.ellipse(x, y - s * 0.2, s * 1.4, s * 1.7, 0, Math.PI, TAU); ctx.stroke(); ctx.setLineDash([]);
  },
  // 網（広がりながら飛ぶ）
  net(ctx, x, y, p, s, o) {
    const r = s * (0.2 + 0.5 * p);
    fade(ctx, 1); ctx.strokeStyle = o.c || '#e8e0c8'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    for (const i of [-0.45, 0.45]) { ctx.moveTo(x - r * 0.89, y + i * r); ctx.lineTo(x + r * 0.89, y + i * r); ctx.moveTo(x + i * r, y - r * 0.89); ctx.lineTo(x + i * r, y + r * 0.89); }
    ctx.stroke();
  },
  // 閃光（カメラ）
  flashb(ctx, x, y, p, s, o) {
    const r = s * (0.4 + out(p) * 1.0);
    fade(ctx, (1 - p) * 1.2); ctx.fillStyle = o.c || '#ffffff'; ctx.beginPath(); starPath(ctx, x, y, r, 0, 4); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, TAU); ctx.fill();
  },
  // 盾で押す
  shield(ctx, x, y, p, s, o) {
    const d = G.dir, px = x - d * s * 0.9 * (1 - out(Math.min(1, p * 4)));
    fade(ctx, (1 - p) * 1.8); ctx.fillStyle = o.c || '#5a78a8'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 2;
    ctx.beginPath(); rrPath(ctx, px - s * 0.22, y - s * 0.7, s * 0.44, s * 1.4, s * 0.12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#dfe8f4'; ctx.fillRect(px - s * 0.14, y - s * 0.12, s * 0.28, s * 0.14);
  },
  // 笹の葉（まわりながら散る）
  leaf(ctx, x, y, p, s, o) {
    fade(ctx, (1 - p) * 1.7); ctx.fillStyle = o.c || '#6ac85a'; ctx.strokeStyle = '#1d3a24'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = p * 7 + (i * TAU) / 3, d0 = s * 0.3 * out(p), cx = x + Math.cos(a) * d0, cy = y + Math.sin(a) * d0, ux = Math.cos(a), uy = Math.sin(a), l = s * 0.9, w = s * 0.2;
      ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + ux * l * 0.5 - uy * w, cy + uy * l * 0.5 + ux * w, cx + ux * l, cy + uy * l); ctx.quadraticCurveTo(cx + ux * l * 0.5 + uy * w, cy + uy * l * 0.5 - ux * w, cx, cy);
    }
    ctx.fill(); ctx.stroke();
  },
};

// ---------------- キャラごとの攻撃の絵 ----------------
function lookup(e) { return IDK_FX[e.by] || ENEMY_FX[e.by] || ROLE_FX[e.role] || ROLE_FX.fast; }
// 出す条件（data/battleFx.js の when）
function cond(e, w) {
  switch (w) {
    case 'a0': return !(e.alt ?? e.n % 2);
    case 'a1': return !!(e.alt ?? e.n % 2);
    case 's0': case 's1': case 's2': case 's3': return (e.step >= 0 ? e.step : e.n % 4) === Number(w[1]);
    case 'big': return !!e.big;
    case 'flurry': return !!e.flurry;
    case 'behind': return !!e.behind;
    case 'dive': return !!e.dive;
    case 'slam': return !!e.slam;
    case 'noslam': return !e.slam;
    case 'crit': return !!e.crit;
    case 'night': return e.form >= 4 && !e.still;
    case 'day': return !(e.form >= 4 && !e.still);
    case 'full': return !!e.full;
    default: return true;
  }
}
// 演出の持ちもの: { light: 画質「軽い」, mode: 'rich'|'normal'|'calm' }
function setup(env) {
  const m = FX_MODES[env && env.mode] || FX_MODES.normal;
  G.q = env && env.light ? 0.5 : 1;
  G.a = 1;
  return m.size;
}
function drawAttack(ctx, e, env) {
  const size = setup(env) * (e.boss ? 1.25 : 1);
  const P = 1 - e.t / e.max;
  const def = lookup(e);
  const steps = (e.form >= 4 && def.f4) || (e.form >= 3 && def.f3) || def.fx;
  const dir = e.x2 === e.x ? (e.side === 'ally' ? 1 : -1) : e.x2 > e.x ? 1 : -1;
  G.e = e; G.dir = dir;
  G.seed = e.seed ??= (e.x * 7.31 + e.x2 * 3.17 + (e.n || 0)) % 97;
  G.r1 = Math.min(e.r, 60) * VS; G.r2 = Math.min(e.r2, 60) * VS;
  G.g1 = footY(e.yo); G.g2 = footY(e.yo2);
  const cy1 = G.g1 - G.r1 - (e.fly ? CONFIG.flyHeight * VS : 0), cy2 = G.g2 - G.r2 - (e.fly2 ? CONFIG.flyHeight * VS : 0);
  G.x1 = e.x + dir * G.r1 * 0.6; G.y1 = cy1; G.x2 = e.x2 - dir * Math.min(G.r2 * 0.3, 16); G.y2 = cy2;
  fxStats.draws++; fxStats.byId[e.by] = (fxStats.byId[e.by] || 0) + 1;
  for (let i = 0; i < steps.length; i++) {
    const st = steps[i], o = st[2];
    if (o.when && !cond(e, o.when)) continue;
    if (o.x && G.q < 1) continue; // 画質「軽い」では、飾りの部品を省く
    const t0 = o.t0 || 0, t1 = o.t1 || 1;
    if (P < t0 || P > t1) continue;
    const p = (P - t0) / (t1 - t0), s = (o.s || 30) * size, part = PARTS[st[0]], at = st[1];
    let x = G.x2, y = G.y2;
    if (at === 'hit') { x = e.x2; y = cy2; }
    else if (at === 'self') { x = e.x; y = cy1; }
    else if (at === 'gnd') { x = e.x2; y = G.g2; }
    else if (at === 'gself') { x = e.x; y = G.g1; }
    else if (at === 'drop') { x = e.x2; y = G.g2 - s * 0.3 - (1 - p * p) * 250; }
    G.px = x; G.py = y;
    if (at === 'fly') {
      // 自分から相手へ飛ぶ（n: 続けて何発か。狐火は、尾の数だけ）
      const n = st[0] === 'foxfire' ? Math.max(1, Math.min(9, e.tails || 1)) : o.n || 1, gap = n > 1 ? Math.min(o.gap || 0.12, 0.6 / n) : 0, arc = o.arc || 0;
      for (let j = 0; j < n; j++) {
        const k = (p - j * gap) / (1 - (n - 1) * gap);
        if (k < 0 || k > 1) continue;
        const k0 = Math.max(0, k - 0.16), off = (j - (n - 1) / 2) * (o.sp ?? (n > 2 ? 8 : 0));
        G.px = G.x1 + (G.x2 - G.x1) * k0; G.py = G.y1 + (G.y2 - G.y1) * k0 - Math.sin(k0 * Math.PI) * arc + off;
        part(ctx, G.x1 + (G.x2 - G.x1) * k, G.y1 + (G.y2 - G.y1) * k - Math.sin(k * Math.PI) * arc + off, k, s, o);
      }
    } else part(ctx, x, y, p, s, o);
    fxStats.parts[st[0]] = (fxStats.parts[st[0]] || 0) + 1;
  }
  ctx.globalAlpha = 1;
}

// 1コマの演出を描きはじめる前に呼ぶ。攻撃の絵が多すぎるときは、古いものから省く（画質「軽い」では14個まで、ふつうは48個まで）
let skip = 0;
export function beginEffects(effects, env) {
  let n = 0;
  for (const e of effects) if (e.type === 'atk') n++;
  skip = Math.max(0, n - (env && env.light ? 14 : 48));
}
// 戦闘が積んだ演出を1つ描く。描いたら true（true のときは、これまでの絵は描かない）
export function drawEffect(ctx, e, env) {
  const t = e.type;
  if (t === 'atk') { if (skip > 0) skip--; else drawAttack(ctx, e, env); return true; }
  if (t === 'hit' || t === 'hand') return true; // 命中の光と白い手は、キャラごとの攻撃の絵が受け持つ
  const p = 1 - e.t / e.max;
  if (t === 'shock') { // 範囲攻撃: 範囲がわかる大きな絵
    setup(env); G.seed = e.x % 7; G.e = e;
    PARTS.area(ctx, e.x, L.groundY + 22, p, e.r, e.dark ? { c: '#7a4ac8', c2: '#d8c0ff' } : {});
    ctx.globalAlpha = 1;
    return true;
  }
  if (t === 'ball') {
    if (e.by) return true; // ふつうの攻撃の弾は、キャラごとの攻撃の絵が受け持つ
    setup(env); G.dir = e.x2 > e.x ? 1 : -1;
    const k0 = Math.max(0, p - 0.16), yy = (k) => L.groundY - 40 * VS - Math.sin(k * Math.PI) * 70;
    G.px = e.x + (e.x2 - e.x) * k0; G.py = yy(k0);
    PARTS.ball(ctx, e.x + (e.x2 - e.x) * p, yy(p), p, 30, { c: '#f0e0c8', line: 1 });
    ctx.globalAlpha = 1;
    return true;
  }
  if (t === 'abduct') { // 連れ去り: 吸い上げる光の柱が、元いた所と、戻された所に立つ
    setup(env);
    PARTS.pillar(ctx, e.x, L.groundY + 24, 0.15 + p * 0.85, 30, {});
    PARTS.pillar(ctx, e.x2, L.groundY + 24, p, 30, {});
    ctx.globalAlpha = 1;
    return true;
  }
  return false;
}

// 範囲攻撃の前ぶれ: 当たる直前に、地面に範囲を薄く示す（漆黒ライオンの溜め・まわりへの攻撃・範囲攻撃）
const TELE_T = 0.35;
function teleEllipse(ctx, x, rx, k, ally, t) {
  const y = L.groundY + 22, ry = Math.max(12, rx * 0.2);
  ctx.fillStyle = ally ? '#ffd35c' : '#ff6a5a';
  ctx.globalAlpha = 0.1 + 0.16 * k + 0.04 * Math.sin(t * 14);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.22 + 0.2 * k; // だんだん満ちていく（満ちたら当たる）
  ctx.beginPath(); ctx.ellipse(x, y, rx * k, ry * k, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.5 + 0.4 * k; ctx.strokeStyle = ally ? '#fff2c0' : '#ffd0c8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
  fxStats.telegraphs++;
}
export function drawTelegraphs(ctx, b, t) {
  for (const u of b.units) {
    if (!u.alive || u.down > 0) continue;
    const ab = u.ab, dir = u.side === 'ally' ? 1 : -1, ally = u.side === 'ally';
    if (u.charging && ab.charge) { // 溜めている間: 前方の範囲
      const r = ab.charge.radius;
      teleEllipse(ctx, u.x + (dir * (r - 40)) / 2, (r + 40) / 2, 1 - Math.max(0, u.charge) / ab.charge.time, ally, t);
      continue;
    }
    if (u.moving || u.stun > 0 || !(u.cd > 0 && u.cd < TELE_T) || !(u.atk > 0)) continue;
    const k = 1 - u.cd / TELE_T;
    if (ab.selfSplash) { teleEllipse(ctx, u.x, ab.selfSplash, k, ally, t); continue; }
    const r = ab.splashRadius || (u.hidden ? 34 : 0);
    if (!r) continue;
    // いちばん近い相手の足もと（そこを中心に当たる）
    let near = null, best = 1e9;
    for (const o of b.units) { if (!o.alive || o.side === u.side || o.hidden || o.down > 0) continue; const g = Math.abs(o.x - u.x) - o.radius; if (g < best) { best = g; near = o; } }
    if (near && best <= u.range + 12) teleEllipse(ctx, near.x, r, k, ally, t);
  }
}

// 超ダメージの数字: うしろに光の線、大きな数字と「！」
export function drawCritNum(ctx, n) {
  const a = Math.min(1, n.t / 0.25), pop = n.t > 0.8 ? 1 + (n.t - 0.8) * 4 : 1, y = n.y - 10;
  if (n.t > 0.55) {
    const k = (1 - n.t) / 0.45, r = 26 + k * 34;
    ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = '#fff2a0'; ctx.lineWidth = 4;
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU + 0.3; ctx.moveTo(n.x + Math.cos(an) * r * 0.55, y + Math.sin(an) * r * 0.55); ctx.lineTo(n.x + Math.cos(an) * r, y + Math.sin(an) * r); } ctx.stroke();
    ctx.globalAlpha = 1;
  }
  text(ctx, `${n.n}！`, n.x, y, { size: Math.round(40 * pop), align: 'center', color: '#ff7a3a', outline: true, alpha: a });
}

// ---------------- 見せ場 ----------------
export class Show {
  constructor({ mode = 'normal', light = false } = {}) {
    this.mode = FX_MODES[mode] ? mode : 'normal';
    this.m = FX_MODES[this.mode];
    this.light = light;
    this.clock = 0; // 実時間（倍速に関係なく進む）
    this.flash = 0; this.flashGap = 0; // 超ダメージの白い光
    this.cuts = []; this.cutAt = {}; // 顔の帯と、帯ごとの「前に出した時刻」
    this.multi = []; // 「3体まとめて！」
    this.intro = null; // ボスの登場 { t, dur, name, id, human }
  }
  get env() { return this._env ||= { light: this.light, mode: this.mode }; }
  update(dt, speed = 1) {
    this.clock += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.flashGap > 0) this.flashGap -= dt;
    const k = 1 + (speed - 1) * 0.5; // 倍速のときは、演出を短くする
    for (const c of this.cuts) c.t += dt * k;
    if (this.cuts.length && this.cuts[0].t > SHOW.cutT[0] + SHOW.cutT[1] + SHOW.cutT[2]) this.cuts.shift();
    for (const m of this.multi) m.t -= dt * k;
    if (this.multi.length && this.multi[0].t <= 0) this.multi.shift();
    if (this.intro && (this.intro.t += dt * speed) >= this.intro.dur) this.intro = null;
  }
  // 超ダメージ: 画面が一瞬白くなる（ひかえめでは出さない。続けては光らせない）。光らせたら true（音を変える合図）
  crit() {
    if (this.flashGap > 0) return false;
    this.flashGap = SHOW.flashGap;
    if (this.m.flash > 0) { this.flash = SHOW.flashT; fxStats.flashes++; }
    return true;
  }
  // 顔の帯: 第3・第4形態の固有能力が出たとき。同じ帯は10秒に1回まで（ひかえめでは出さない）
  cut(e) {
    if (!this.m.cut || !(e.form >= 3) || !IDK_BY_ID[e.id] || !CUT_NAMES[e.what]) return false;
    const key = `${e.side}:${e.id}:${e.what}`;
    if (this.clock - (this.cutAt[key] ?? -99) < SHOW.cutGap || this.cuts.length >= 2) return false;
    this.cutAt[key] = this.clock;
    this.cuts.push({ id: e.id, form: e.form, side: e.side, shiny: !!e.shiny, what: e.what, t: 0 });
    fxStats.cuts++;
    return true;
  }
  // まとめて倒した（x,y は画面の位置）
  multiKill(n, x, y) { if (this.multi.length < 3) this.multi.push({ n, x, y, t: 1.1 }); fxStats.multi++; }
  // ボスの登場: 画面が暗くなり、名前の帯が出て、ボスが歩いて入ってくる。その間、戦闘は止まる（時間で必ず終わる。タップで飛ばせる）
  startIntro(def, human) { this.intro = { t: 0, dur: SHOW.introT, name: def.name, type: def.type, id: def.id, human }; fxStats.intros++; }
  blocking() { return !!this.intro; }
  skip() { this.intro = null; }
  // 登場のあいだ、ボスを横にずらして描く量（歩いて入ってくる）
  introShift() { const i = this.intro; if (!i) return 0; const p = Math.min(1, i.t / (i.dur * 0.7)); return (1 - p) * (1 - p) * 300; }

  // 戦場の上に重ねる（ボタンや文字より下）: 白い光
  drawFlash(ctx, h) {
    if (this.flash <= 0) return;
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.min(1, this.flash / SHOW.flashT) * this.m.flash;
    ctx.fillRect(FULL.x, 0, FULL.w, h); ctx.globalAlpha = 1;
  }
  // 画面の上に重ねる: 「3体まとめて！」・顔の帯・ボスの登場
  drawHud(ctx, { bossX = null, bossY = 0, ui = null, h = 528 } = {}) {
    for (const m of this.multi) {
      const p = 1.1 - m.t, pop = p < 0.12 ? 0.6 + p * 5 : 1.2 - Math.min(0.2, (p - 0.12) * 2);
      text(ctx, `${m.n}体まとめて！`, m.x, m.y - p * 30, { size: Math.round(26 * pop), align: 'center', color: '#ffe46a', outline: true, alpha: Math.min(1, m.t * 3) });
    }
    this.cuts.forEach((c, i) => this.drawCut(ctx, c, i));
    const it = this.intro;
    if (it) {
      const p = it.t / it.dur, a = Math.min(1, p * 6, (1 - p) * 5);
      // 暗くする（ボスの所だけ、明るく残す）
      ctx.save();
      ctx.globalAlpha = 0.62 * a; ctx.fillStyle = '#07040c';
      ctx.beginPath(); ctx.rect(FULL.x, 0, FULL.w, h);
      if (bossX != null) ctx.ellipse(bossX, bossY, 150, 170, 0, 0, TAU);
      ctx.fill('evenodd');
      // 名前の帯
      const by = 150, slide = (1 - out(Math.min(1, p * 5))) * 500 - Math.max(0, p - 0.85) * 3000;
      ctx.globalAlpha = a; ctx.fillStyle = 'rgba(12,6,18,0.92)';
      ctx.beginPath(); ctx.moveTo(FULL.x, by - 46); ctx.lineTo(FULL.x + FULL.w, by - 60); ctx.lineTo(FULL.x + FULL.w, by + 46); ctx.lineTo(FULL.x, by + 60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c0443a'; ctx.fillRect(FULL.x, by - 62, FULL.w, 5); ctx.fillRect(FULL.x, by + 56, FULL.w, 5);
      ctx.restore();
      text(ctx, it.type ? `ボス登場（${it.type}）` : 'ボス登場', W / 2 - slide, by - 26, { size: 22, align: 'center', color: '#ff9a8a', alpha: a });
      text(ctx, it.name, W / 2 + slide, by + 14, { size: 50, align: 'center', color: '#fff6d8', outline: true, alpha: a, maxW: 900 });
      text(ctx, 'タップでとばす', W / 2, h - 26, { size: 20, align: 'center', color: '#c9c0da', alpha: a * 0.9, outline: true });
      if (ui) ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: 720 }, () => this.skip(), '登場をとばす');
    }
  }
  // 顔の帯: 画面の端から、すべりこんで止まり、出ていく（味方は左から、敵は右から）
  drawCut(ctx, c, i) {
    const [tin, hold, tout] = SHOW.cutT;
    const ally = c.side === 'ally', bw = 470, bh = 92, y = 172 + i * 102;
    let off = 0, a = 1;
    if (c.t < tin) off = (1 - out(c.t / tin)) * (bw + 40);
    else if (c.t > tin + hold) { const k = (c.t - tin - hold) / tout; off = -k * 60; a = 1 - k; }
    const x0 = ally ? FULL.x - off : FULL.x + FULL.w - bw + off; // 帯の左端
    const lean = 26;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = 'rgba(14,8,22,0.9)';
    ctx.beginPath();
    if (ally) { ctx.moveTo(x0, y); ctx.lineTo(x0 + bw, y); ctx.lineTo(x0 + bw - lean, y + bh); ctx.lineTo(x0, y + bh); }
    else { ctx.moveTo(x0 + lean, y); ctx.lineTo(x0 + bw, y); ctx.lineTo(x0 + bw, y + bh); ctx.lineTo(x0, y + bh); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = charColor(c.id, c.shiny);
    ctx.fillRect(ally ? x0 : x0 + lean, y, bw - lean, 6); ctx.fillRect(ally ? x0 : x0 + 4, y + bh - 6, bw - lean, 6);
    // 勢いの線
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let k = 0; k < 4; k++) { const ly = y + 16 + k * 20, lx = x0 + ((c.t * 900 + k * 130) % (bw - 80)); ctx.moveTo(lx, ly); ctx.lineTo(lx + 60, ly); }
    ctx.stroke();
    const fx = ally ? x0 + 62 : x0 + bw - 62, tx = ally ? x0 + 122 : x0 + bw - 122;
    drawIdk(ctx, { id: c.id, form: c.form, shiny: c.shiny, name: IDK_BY_ID[c.id].name, color: IDK_BY_ID[c.id].color, x: fx, y: y + bh / 2 + 2, r: 38, facing: ally ? 1 : -1 });
    text(ctx, IDK_BY_ID[c.id].name, tx, y + 30, { size: 20, align: ally ? 'left' : 'right', color: '#e8e0f4', maxW: 300 });
    text(ctx, CUT_NAMES[c.what], tx, y + 64, { size: 32, align: ally ? 'left' : 'right', color: '#ffd35c', outline: true, maxW: 320 });
    ctx.restore();
  }
}
