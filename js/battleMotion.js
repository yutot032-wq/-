// 戦闘の動き（追加仕様08 P5）。絵は1体につき1枚のままで、姿勢（ずれ・傾き・伸び縮み）をコードで付ける。見た目だけ。
// 攻撃は「ため → 一気に出る → 当たる → もどる」。役割で動きを変える（data/battleFx.js の MOTION）。
// 戦闘の計算では、攻撃した瞬間にダメージが入る（u.atkAnim が 0.28 になる）。そこで「ため」は、
// 次の攻撃までの残り時間（u.cd）が短くなったら先に始め、「出る・当たる・もどる」を u.atkAnim の間に見せる。
import { ENEMY_FX, IDK_FX, MOTION, ROLE_FX } from '../data/battleFx.js';

const ATK = 0.28; // u.atkAnim のはじめの値（js/battle.js）
const P = { dx: 0, dy: 0, rot: 0, spin: 0, sx: 1, sy: 1 }; // 使い回す（毎コマ作らない）
const out = (p) => 1 - (1 - p) * (1 - p);
const smooth = (p) => p * p * (3 - 2 * p);
// 出る(tin まで) → 当たって止まる(hold まで) → もどる
const env = (q, tin, hold) => (q < tin ? out(q / tin) : q < hold ? 1 : 1 - smooth((q - hold) / (1 - hold)));

// 歩き方: hop=はねる / stomp=のしのし / slide=すべる / float=ふわふわ浮く / roll=転がる
export function walkOf(u) {
  return u._walk ||= ((u.human || u.isMinion ? ENEMY_FX[u.defId] : IDK_FX[u.defId] || ENEMY_FX[u.defId]) || ROLE_FX[u.role] || ROLE_FX.fast).walk;
}

// 姿勢を返す: dx,dy=ずれ / rot=足もとを軸にした傾き / spin=体のまんなかを軸にした回転 / sx,sy=伸び縮み（足もとが軸）
// facing=向き（1=右）/ t=画面の時間 / o: { sway: 歩きの揺れを付けない（逆立ちの天邪鬼）, cheer: 勝って喜ぶ時間（秒。負=喜ばない）, air: 飛んでいる, light: 画質「軽い」 }
// 軽さ: 絵を傾けて描くのは、まっすぐ描くより重い。歩くときの傾きは「すべる」と「転がる」だけにし、画質「軽い」では攻撃のときだけ傾ける
export function pose(u, t, facing, o) {
  P.dx = 0; P.dy = 0; P.rot = 0; P.spin = 0; P.sx = 1; P.sy = 1;
  const m = MOTION[u.role] || MOTION.fast;
  const amp = u.isBoss ? 1.25 : 1;
  const walk = walkOf(u);
  const stopped = u.stun > 0;
  // ---- 歩く ----
  if (walk === 'float' && !o.air) { P.dy -= 3 + Math.sin(t * 3 + u.uid) * 4; P.dx += Math.sin(t * 1.7 + u.uid) * 2; } // 浮いているものは、止まっていても上下する
  if (u.moving && !stopped && !o.sway && !o.air) {
    const a = u.age;
    if (walk === 'hop') { const s = Math.abs(Math.sin(a * 9)); P.dy -= s * 7; const land = Math.max(0, 1 - s * 3.5) * 0.09; P.sy -= land; P.sx += land; }
    else if (walk === 'stomp') { const s = Math.abs(Math.sin(a * 5.5)); P.dy -= s * 3; P.dx += Math.sin(a * 5.5) * 2; const land = Math.max(0, 1 - s * 3.5) * 0.06; P.sy -= land; P.sx += land; }
    else if (walk === 'slide') { if (!o.light) P.rot += facing * 0.07; P.dy -= Math.sin(a * 4) * 1.2; P.sx += 0.03 * Math.sin(a * 8); }
    else if (walk === 'roll') { P.spin += facing * a * 7; P.dy -= Math.abs(Math.sin(a * 7)) * 2; }
  } else if (u.moving && !stopped && o.air && !o.light) P.rot += facing * 0.06; // 飛んでいるものは、前に傾いて進む
  // ---- 攻撃 ----
  if (u.atkAnim > 0) {
    const q = 1 - Math.min(1, u.atkAnim / ATK); // 0→1
    if (m.kind === 'heavy') { // 壁: 重くどっしり。踏みこんで、当たったら沈む
      const k = env(q, 0.3, 0.55);
      P.dx += facing * m.dist * amp * k; P.rot += facing * m.tilt * k;
      if (q < 0.3) P.dy -= Math.sin((q / 0.3) * Math.PI) * 6; else { const s = Math.max(0, 1 - (q - 0.3) / 0.3) * 0.1; P.sy -= s; P.sx += s * 0.8; }
    } else if (m.kind === 'quick') { // 速攻: 小さく速く、2度つく
      const k = Math.abs(Math.sin(q * Math.PI * 2)) * (1 - q * 0.35);
      P.dx += facing * m.dist * amp * k; P.rot += facing * m.tilt * k; P.sx += 0.06 * k; P.sy -= 0.03 * k;
    } else if (m.kind === 'swing') { // 火力: 後ろへ引いた姿勢から、大きく振りぬく
      const k = env(q, 0.22, 0.5);
      P.dx += facing * m.dist * amp * k; P.rot += facing * (q < 0.22 ? -m.lean + (m.tilt + m.lean) * out(q / 0.22) : m.tilt * k);
      P.sx += 0.12 * k; P.sy -= 0.05 * k;
    } else { // 遠距離: 撃った反動で、後ろへはねる
      const k = q < 0.15 ? q / 0.15 : 1 - smooth((q - 0.15) / 0.85);
      P.dx -= facing * m.dist * amp * k; P.rot -= facing * m.tilt * k; P.sy -= 0.05 * k; P.sx += 0.03 * k;
    }
  } else if (u.charging) { // 溜め技（漆黒ライオン）: 大きく後ろへ引いたまま、ふるえる
    P.dx -= facing * m.back * amp + Math.sin(t * 50) * 1.5; P.rot -= facing * m.lean; P.sy -= m.squash * 0.6; P.sx += m.squash * 0.4;
  } else if (!u.moving && !stopped && u.atk > 0 && u.cd > 0) {
    // ため: 次の攻撃の少し前から、体を後ろに引いて縮む（遠距離は、前へ構える）
    const wind = Math.min(m.wind, u.interval * 0.45);
    if (u.cd < wind) {
      const w = 1 - u.cd / wind, k = w * w;
      P.dx -= facing * m.back * amp * k; P.rot -= facing * m.lean * k; P.sy -= m.squash * k; P.sx += m.squash * 0.7 * k;
      if (m.kind === 'shoot') P.dx += Math.sin(t * 60) * 0.8 * k; // ねらいを定めて、小さくふるえる
    }
  }
  // ---- 当たった: のけぞる（攻撃された向きの反対へ傾く）----
  if (u.hitFlash > 0 && !u.stationary) { const h = u.hitFlash / 0.2; if (!o.light) P.rot -= facing * 0.15 * h; P.dx -= facing * (o.light ? 8 : 5) * h; }
  // ---- 勝った: 全員で跳ねて喜ぶ ----
  if (o.cheer >= 0) {
    const ph = o.cheer * 8 + u.uid * 1.7, s = Math.abs(Math.sin(ph));
    P.dy -= s * 22; P.rot += Math.sin(ph * 0.5) * 0.12;
    const land = Math.max(0, 1 - s * 3) * 0.14; P.sy += s * 0.08 - land; P.sx += land - s * 0.04;
  }
  return P;
}
