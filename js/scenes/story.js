import { FULL, W } from '../screen.js';
// 紙芝居（文章＋1枚絵の枠）。タップで次へ。飛ばせる。
import { CONFIG } from '../../data/config.js';
import { STORY } from '../../data/story.js';
import { getImage, panel, text, wrapText } from '../draw.js';
import { ui } from '../ui.js';

const H = CONFIG.screen.h;

export class StoryScene {
  // args: { id（data/story.js の STORY のキー）, next: { scene, args } }
  constructor(game, { id, next = { scene: 'home' } }) {
    this.game = game;
    this.id = id;
    this.next = next;
    this.slides = STORY[id] || [];
    this.i = 0;
    this.t = 0;
    if (!this.slides.length) this.finish();
  }
  update(dt) { this.t += dt; }
  finish() {
    const game = this.game;
    if (game.state) {
      game.state.story[this.id] = true;
      game.save();
    }
    game.go(this.next.scene, this.next.args);
  }
  advance() {
    this.i++;
    this.t = 0;
    if (this.i >= this.slides.length) this.finish();
  }
  draw(ctx) {
    const s = this.slides[Math.min(this.i, this.slides.length - 1)];
    if (!s) return;
    ctx.fillStyle = '#0b0810';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    // 1枚絵の枠
    const frame = { x: 190, y: 40, w: 900, h: 420 };
    const img = getImage(`assets/story/${s.image}.png`);
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.t * 2);
    if (img) ctx.drawImage(img, frame.x, frame.y, frame.w, frame.h);
    else {
      const g = ctx.createLinearGradient(0, frame.y, 0, frame.y + frame.h);
      g.addColorStop(0, '#2a2140');
      g.addColorStop(1, '#6a4a5a');
      ctx.fillStyle = g;
      ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
      ctx.fillStyle = 'rgba(15,10,25,0.6)';
      for (let i = 0; i < 9; i++) {
        const h = 60 + ((i * 71 + this.id.length * 13) % 150);
        ctx.fillRect(frame.x + 30 + i * 96, frame.y + frame.h - h, 70, h);
      }
      ctx.fillStyle = '#f3e3b0';
      ctx.beginPath();
      ctx.arc(frame.x + frame.w - 130, frame.y + 100, 44, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, `（絵の枠: ${s.image}）`, frame.x + frame.w / 2, frame.y + 30, { size: 16, align: 'center', color: 'rgba(255,255,255,0.4)', bold: false });
    }
    ctx.restore();
    ctx.strokeStyle = '#8a7a58';
    ctx.lineWidth = 6;
    ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);

    const box = { x: 120, y: 490, w: 1040, h: 170 };
    panel(ctx, box, { fill: 'rgba(20,14,34,0.95)' });
    wrapText(ctx, s.text, box.x + 34, box.y + 44, box.w - 68, 36, { size: 24 });
    text(ctx, `${this.i + 1} / ${this.slides.length}　▼ タップで次へ`, box.x + box.w - 24, box.y + box.h - 22, { size: 16, align: 'right', color: '#9fe0ff', bold: false });
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => this.advance(), '次へ');
    ui.button(ctx, { x: W - 160, y: 16, w: 140, h: 48 }, 'とばす', () => this.finish(), { size: 20 });
  }
}
