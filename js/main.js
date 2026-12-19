// 入口。画面の拡大縮小、タップ入力、画面の切り替えを受け持つ。
import { CONFIG } from '../data/config.js';
import { BattleScene } from './battleScene.js';
import { StageSelectScene } from './stageSelect.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const rotateNotice = document.getElementById('rotate');

let blocked = false; // 縦持ちの間は止める

function resize() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const touch = window.matchMedia('(pointer: coarse)').matches;
  blocked = touch && vh > vw;
  rotateNotice.style.display = blocked ? 'flex' : 'none';
  const scale = Math.min(vw / W, vh / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
  canvas.width = Math.floor(W * scale * dpr);
  canvas.height = Math.floor(H * scale * dpr);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();

const game = {
  scene: null,
  showStageSelect() { this.scene = new StageSelectScene(this); },
  startBattle(stage) { this.scene = new BattleScene(this, stage); },
};
game.showStageSelect();

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (blocked) return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  game.scene.onTap(x, y);
});
// スマホでの拡大・スクロール・長押しメニューを止める
for (const type of ['touchstart', 'touchmove', 'contextmenu', 'gesturestart', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!blocked) game.scene.update(dt);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  game.scene.draw(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
