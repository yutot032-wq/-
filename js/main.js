import { H, PAD, SCREEN, W, BASE_W, MAX_W, setLayout, setScreen } from './screen.js';
// 入口。画面の拡大縮小、入力、画面の切り替え、自動保存を受け持つ。
import { exportCode, importCode, saveState } from './state.js';
import { pauseAudio, playSfx, setMusic, setMusicVolume, sfxUnlock, tickMusic } from './sfx.js';
import { SCENE_BGM } from '../data/audio.js';
import { panel, setTextScale, text } from './draw.js';
import { ui } from './ui.js';
import { SCENES } from './scenes/index.js';
import { drawGuide, drawTip, queueTip } from './guide.js';
import { checkTitles } from './titles.js';
import { AWAY_MIN } from './away.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const rotateNotice = document.getElementById('rotate');

let blocked = false; // 縦持ちの間は止める
// 描く細かさ（1=端末なり）。コマ落ちが続いたら自動で下げて、描く点の数を減らす（携帯で重くなったときの逃げ道。js/main.js の frame）
let fine = 1;

// 端末の安全な範囲（カメラの切り欠きや角の丸みを避けた内側）までの余白。CSS の env() を、見えない箱の余白から読む。
// 確認用: 住所に ?safe=44 を付けると、左右に44ピクセルの切り欠きがあるものとして動く。
const safeBox = document.getElementById('safe');
const safeTest = Number(new URLSearchParams(location.search).get('safe') || 0);
function safeInsets() {
  const cs = safeBox ? getComputedStyle(safeBox) : null;
  const px = (v) => (cs ? parseFloat(cs[v]) || 0 : 0);
  return { l: Math.max(px('paddingLeft'), safeTest), r: Math.max(px('paddingRight'), safeTest), t: px('paddingTop'), b: px('paddingBottom') };
}
// 画面の大きさを決める。高さ720を基準に、横幅を画面の形に合わせて広げる（1280〜1680）。
// 16:9 より縦長の画面では、今までどおり全体が収まるように縮める。
function resize() {
  const vv = window.visualViewport;
  const vw = Math.round(vv ? vv.width : window.innerWidth);
  const vh = Math.round(vv ? vv.height : window.innerHeight);
  const touch = window.matchMedia('(pointer: coarse)').matches;
  blocked = touch && vh > vw;
  rotateNotice.style.display = blocked ? 'flex' : 'none';
  const s = safeInsets();
  const ah = Math.max(1, vh - s.t - s.b); // 上下の安全な範囲の内側の高さ
  const w = Math.max(BASE_W, Math.min(MAX_W, Math.round((H * vw) / ah)));
  const scale = Math.min(vw / w, ah / H);
  const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2) * fine);
  canvas.style.width = `${Math.floor(w * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.width = Math.floor(w * scale * dpr);
  canvas.height = Math.floor(H * scale * dpr);
  setScreen(w, { l: s.l / scale, r: s.r / scale }, scale, touch);
  window.scrollTo(0, 0); // ブラウザの帯が出入りしても、画面がずれたままにならないようにする
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
document.addEventListener('fullscreenchange', resize);
resize();

const game = {
  state: null,
  scene: null,
  toasts: [],
  tips: [], // これから出す、初回の説明（js/guide.js）
  tip(key) { queueTip(this, key); },
  hasScene(name) { return !!SCENES[name]; },
  goCount: 0,
  go(name, args) {
    // 画面を作っている途中で別の画面へ移ることがある（章の最初の紙芝居など）。そのときは後から呼ばれたほうを残す。
    const mine = ++this.goCount;
    // 街は、設定の「街の表示」が立体なら立体の画面を開く
    if (name === 'town' && this.state && this.state.settings.townView === '3d') name = 'town3d';
    const old = this.scene;
    setLayout(SCENES[name].layout || 'center'); // 画面を作る前に、その画面の横幅の使い方に切り替える
    const scene = new SCENES[name](this, args || {});
    if (mine === this.goCount) this.scene = scene;
    if (old && old !== this.scene) old.leave?.();
    // 画面ごとの音楽（同じ曲が続く画面では、最初からやり直さない）
    if (mine === this.goCount) { const m = SCENE_BGM[name]; setMusic(m ? m[0] : null, m ? m[1] : 1); } // 立体の街は、離れるときに描画用のメモリを返す
  },
  toast(msg, t = 2.4) {
    this.toasts.push({ msg, t });
    if (this.toasts.length > 3) this.toasts.shift();
  },
  save() {
    // 称号: 条件を満たしていたら、ここで取る（保存のたびに確かめる）
    const got = checkTitles(this.state);
    if (got.length > 2) this.toast(`称号を${got.length}個もらった（霊玉+${got.reduce((s, t) => s + t.orbs, 0)}）。図鑑の「称号」で見られる`, 4);
    else for (const t of got) this.toast(`称号「${t.name}」をもらった（霊玉+${t.orbs}）`, 3.5);
    if (got.length) this.sfx('get');
    if (this.state && this.scene && this.scene.constructor.name !== 'TitleScene') this.state.lastSeen = Date.now(); // 最後に遊んでいた時刻（るすのあいだ）
    saveState(this.state);
  },
  sfx(name) { const s = this.state ? this.state.settings : null; playSfx(name, s ? (s.sfxMute ? 0 : s.volume) : 0.5); },
  openTransfer() { openTransfer(); },
};
window.__game = game;
window.__ui = ui;
game.go('title');

// ---- 入力 ----
// ふつうの画面は押した瞬間に反応する。街のように動かせる画面（scene.draggable）は、
// 指を離したときに「動かしていなければタップ」とみなす。
const pointers = new Map();
let moved = false;
let pinchDist = 0;
let pinchAngle = 0;
let pinchY = 0;

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((e.clientX - rect.left) / rect.width) * SCREEN.w - PAD.l, y: ((e.clientY - rect.top) / rect.height) * H };
}
function doTap(p) {
  if (!ui.tap(p.x, p.y)) game.scene.onTap?.(p.x, p.y);
  else game.sfx('tap');
}
let hold = null; // 長押しの見張り（動かさずに0.45秒押しつづけると、画面の onHold が呼ばれる。そのときは、離してもタップにしない）
let downScene = null; // 押しはじめたときの画面。押している間に画面が変わったら、離したときのタップは出さない（1回の押しで2度押されるのを防ぐ）
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sfxUnlock();
  if (blocked) return;
  const p = toLogical(e);
  pointers.set(e.pointerId, { ...p, sx: p.x, sy: p.y });
  if (pointers.size === 1) { moved = false; downScene = game.scene; hold = { x: p.x, y: p.y, t: performance.now(), done: false }; }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
    pinchY = (a.y + b.y) / 2;
    moved = true;
  }
  if (!game.scene.draggable) doTap(p);
});
canvas.addEventListener('pointermove', (e) => {
  const prev = pointers.get(e.pointerId);
  // マウスを動かしているだけのとき（押していない）: カーソルの下の場所を知らせる（立体の街の、置く場所の下見）
  if (!prev && !blocked && e.pointerType === 'mouse' && pointers.size === 0 && game.scene.onHover) { const h = toLogical(e); game.scene.onHover(h.x, h.y); }
  if (!prev || blocked || !game.scene.draggable) return;
  const p = toLogical(e);
  if (pointers.size === 1) {
    if (Math.hypot(p.x - prev.sx, p.y - prev.sy) > 10) moved = true;
    // 右ボタンか Shift を押しながらのドラッグは「回転」（立体の街で使う）
    if (moved) game.scene.onDrag?.(p.x - prev.x, p.y - prev.y, { rotate: e.shiftKey || (e.buttons & 2) !== 0 });
  }
  prev.x = p.x;
  prev.y = p.y;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinchDist > 0 && d > 0) game.scene.onZoom?.(d / pinchDist, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinchDist = d;
    // 2本指のひねり（回転）と、2本指をそろえて上下（傾き）。立体の街で使う
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    let da = ang - pinchAngle;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) < 0.5) game.scene.onTwist?.(da);
    pinchAngle = ang;
    const my = (a.y + b.y) / 2;
    game.scene.onTilt?.(my - pinchY);
    pinchY = my;
  }
});
function pointerEnd(e) {
  const prev = pointers.get(e.pointerId);
  if (!prev) return;
  pointers.delete(e.pointerId);
  if (e.type === 'pointerup' && !blocked && game.scene.draggable && game.scene === downScene && !moved && pointers.size === 0) doTap(toLogical(e));
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (blocked) return;
  const p = toLogical(e);
  game.scene.onZoom?.(e.deltaY < 0 ? 1.1 : 1 / 1.1, p.x, p.y);
}, { passive: false });
// スマホでの拡大・スクロール・長押しメニューを止める（引き継ぎコードの窓の中は除く）
for (const type of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart', 'dblclick']) {
  document.addEventListener(type, (e) => { if (!e.target.closest || !e.target.closest('#transfer')) e.preventDefault(); }, { passive: false });
}

// ---- 引き継ぎコードの窓（文字の入力が要るので、ここだけHTMLで出す） ----
const tr = {
  box: document.getElementById('transfer'),
  area: document.getElementById('transfer-code'),
  msg: document.getElementById('transfer-msg'),
};
function openTransfer() {
  tr.box.style.display = 'flex';
  tr.area.value = '';
  tr.msg.textContent = game.state ? '「書き出す」でいまのデータのコードが出ます。' : '別の端末で書き出したコードを貼り付けて「読み込む」を押してください。';
  document.getElementById('transfer-export').style.display = game.state ? '' : 'none';
  document.getElementById('transfer-copy').style.display = game.state ? '' : 'none';
}
document.getElementById('transfer-export').addEventListener('click', () => {
  tr.area.value = exportCode(game.state);
  tr.msg.textContent = 'コードを書き出しました。コピーして、別の端末で読み込んでください。';
});
document.getElementById('transfer-copy').addEventListener('click', async () => {
  tr.area.select();
  try {
    await navigator.clipboard.writeText(tr.area.value);
    tr.msg.textContent = 'コピーしました。';
  } catch {
    tr.msg.textContent = 'コピーできませんでした。コードを長押しして、手でコピーしてください。';
  }
});
document.getElementById('transfer-import').addEventListener('click', () => {
  const loaded = importCode(tr.area.value);
  if (!loaded) {
    tr.msg.textContent = 'コードを読めませんでした。全部コピーできているか確かめてください。';
    return;
  }
  game.state = loaded;
  game.save();
  tr.box.style.display = 'none';
  game.go('home');
  game.toast('データを引き継ぎました');
});
document.getElementById('transfer-close').addEventListener('click', () => { tr.box.style.display = 'none'; });

// ---- 自動保存 ----
setInterval(() => game.save(), 10000);
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { game.save(); hiddenAt = Date.now(); }
  // 閉じずに裏へ回していたときも、30分以上あいてホームに戻ってきたら「るすのあいだ」を出す
  else if (hiddenAt && game.state && Date.now() - hiddenAt >= AWAY_MIN && game.scene.constructor.name === 'HomeScene') game.go('away', { from: hiddenAt });
  pauseAudio(document.hidden);
});
window.addEventListener('pagehide', () => game.save());

// ---- 毎フレーム ----
let last = performance.now();
let guideT = 0;
// コマ落ちの見張り: 直近120コマのうち、40ミリ秒より長くかかったコマ（毎秒25コマ未満）が4分の1を超えたら、描く細かさを1段下げる。
// 省電力で毎秒30コマに抑えられている端末（1コマ33ミリ秒）は数えない。裏に回っていた間の長い空きも数えない。
const watch = { n: 0, slow: 0 };
function watchFrame(ms) {
  if (ms > 400 || document.hidden) { watch.n = watch.slow = 0; return; }
  watch.n++;
  if (ms > 40) watch.slow++;
  if (watch.n < 120) return;
  const bad = watch.slow / watch.n > 0.25;
  watch.n = watch.slow = 0;
  if (bad && Math.min(window.devicePixelRatio || 1, 2) * fine > 1) { fine *= 0.75; resize(); }
}
function frame(now) {
  if (hold && !hold.done && pointers.size === 1 && !moved && now - hold.t > 450 && game.scene === downScene && game.scene.onHold) { hold.done = true; if (game.scene.onHold(hold.x, hold.y)) moved = true; }
  watchFrame(now - last);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  requestAnimationFrame(frame);
}
function step(dt) {
  if (!blocked) game.scene.update(dt);
  { const s = game.state ? game.state.settings : null; setMusicVolume(s ? (s.musicMute ? 0 : s.music) : 0.5); tickMusic(); }
  setLayout(game.scene.constructor.layout || 'center');
  setTextScale(game.state && game.state.settings.bigText ? 1.12 : 1); // 設定の「文字の大きさ」
  ctx.setTransform(canvas.width / SCREEN.w, 0, 0, canvas.height / H, 0, 0);
  ctx.fillStyle = '#17121f';
  ctx.fillRect(0, 0, SCREEN.w, H);
  ctx.translate(PAD.l, 0); // (0, 0) を「中身の左上」にする
  ui.begin();
  game.scene.draw(ctx);
  guideT += dt;
  drawGuide(ctx, game, guideT); // はじめの案内（押す場所を光らせる）
  drawTip(ctx, game); // 初回の説明
  // 画面上に出る短いお知らせ
  game.toasts = game.toasts.filter((t) => (t.t -= dt) > 0);
  game.toasts.forEach((t, i) => {
    ctx.save();
    ctx.globalAlpha = Math.min(1, t.t * 2);
    panel(ctx, { x: W / 2 - 330, y: 104 + i * 56, w: 660, h: 46 }, { fill: 'rgba(15,10,25,0.92)', stroke: '#ffd35c', radius: 23 });
    text(ctx, t.msg, W / 2, 128 + i * 56, { size: 20, align: 'center', maxW: 620 });
    ctx.restore();
  });
}
game.step = step; // 動作確認用
requestAnimationFrame(frame);
