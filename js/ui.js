// 画面の共通UI。描くのと同時に「押せる場所」を登録し、タップされたら上にあるものから反応する。
import { CONFIG } from '../data/config.js';
import { drawButton, drawOrb, font, inRect, panel, text, wrapText } from './draw.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;

export const ui = {
  regions: [],
  begin() { this.regions = []; },
  // 押せる場所を登録する
  hit(rect, act, label = '') { this.regions.push({ rect, act, label }); },
  tap(x, y) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      const r = this.regions[i];
      if (inRect(r.rect, x, y)) { r.act(x, y); return true; }
    }
    return false;
  },
  // 名前で押す（動作確認用）
  tapLabel(label) {
    for (let i = this.regions.length - 1; i >= 0; i--) {
      if (this.regions[i].label === label) { this.regions[i].act(); return true; }
    }
    return false;
  },
  labels() { return this.regions.map((r) => r.label).filter(Boolean); },
  button(ctx, rect, label, act, opts = {}) {
    drawButton(ctx, rect, label, opts);
    if (opts.enabled !== false) this.hit(rect, act, opts.id || label);
  },
  // これより下にあるボタンを押せなくする（重ねて出す窓の下敷き）
  block(ctx, alpha = 0.7) {
    ctx.fillStyle = `rgba(10,6,18,${alpha})`;
    ctx.fillRect(0, 0, W, H);
    this.hit({ x: 0, y: 0, w: W, h: H }, () => {}, '');
  },
};

// 画面上部の帯: ホームへ戻るボタン、画面名、霊玉
export function drawHeader(ctx, game, title, { home = true, back = null } = {}) {
  ctx.fillStyle = 'rgba(15,10,25,0.82)';
  ctx.fillRect(0, 0, W, 60);
  let x = 12;
  if (home) {
    ui.button(ctx, { x, y: 9, w: 120, h: 42 }, 'ホーム', () => game.go('home'), { size: 20, fill: '#5a4a80' });
    x += 132;
  }
  if (back) {
    ui.button(ctx, { x, y: 9, w: 120, h: 42 }, back.label || 'もどる', back.act, { size: 20 });
    x += 132;
  }
  text(ctx, title, x + 8, 31, { size: 26 });
  drawOrbs(ctx, game.state.orbs, W - 20, 31);
}
export function drawOrbs(ctx, n, right, y) {
  const s = `${n}`;
  text(ctx, s, right, y, { size: 24, align: 'right', color: '#bfeaff' });
  font(ctx, 24);
  const w = ctx.measureText(s).width;
  drawOrb(ctx, right - w - 22, y - 1, 11);
  text(ctx, '霊玉', right - w - 40, y, { size: 16, align: 'right', color: '#8fb8d0', bold: false });
}

// 下に出る会話の窓。タップで act。
export function drawDialog(ctx, speaker, body, act) {
  ui.hit({ x: 0, y: 0, w: W, h: H }, act, 'dialog');
  const r = { x: 140, y: 500, w: 1000, h: 190 };
  panel(ctx, r, { fill: 'rgba(20,14,34,0.94)' });
  if (speaker) text(ctx, speaker, r.x + 28, r.y + 30, { size: 22, color: '#ffd35c' });
  wrapText(ctx, body, r.x + 28, r.y + (speaker ? 68 : 40), r.w - 56, 32, { size: 22 });
  text(ctx, '▼ タップで次へ', r.x + r.w - 24, r.y + r.h - 22, { size: 16, align: 'right', color: '#9fe0ff', bold: false });
}

// 確認の窓（はい／いいえ）
export function drawConfirm(ctx, message, onYes, onNo, yes = 'はい', no = 'やめる') {
  ui.block(ctx);
  const r = { x: 340, y: 230, w: 600, h: 250 };
  panel(ctx, r, { fill: '#2a2438' });
  wrapText(ctx, message, W / 2, r.y + 60, r.w - 60, 34, { size: 24, align: 'center' });
  ui.button(ctx, { x: r.x + 50, y: r.y + 160, w: 230, h: 60 }, yes, onYes, { fill: '#5a4a80' });
  ui.button(ctx, { x: r.x + 320, y: r.y + 160, w: 230, h: 60 }, no, onNo);
}
