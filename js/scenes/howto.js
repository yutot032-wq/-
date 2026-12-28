import { FULL } from '../screen.js';
// あそびかた（設定から開く）。戦闘、腕試しのルール、街、育成、形態、存在進化を、短い文と画面の絵で説明する。
// 文は data/text.js の HOWTO。絵は assets/howto/{image}.png（tools/shots_howto.sh で撮り直せる）。
import { CONFIG } from '../../data/config.js';
import { HOWTO } from '../../data/text.js';
import { getImage, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const H = CONFIG.screen.h;

export class HowtoScene {
  constructor(game, args = {}) {
    this.game = game;
    this.page = args.page || 0;
  }
  update() {}
  draw(ctx) {
    const game = this.game;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, 'あそびかた', { back: { act: () => game.go('settings') } });
    HOWTO.forEach((h, i) => {
      ui.button(ctx, { x: 24, y: 76 + i * (HOWTO.length > 7 ? 64 : 74), w: 226, h: HOWTO.length > 7 ? 56 : 64 }, h.title, () => { this.page = i; }, { size: 22, fill: this.page === i ? '#b0503f' : '#3d3552', id: `あそびかた:${i}` });
    });
    const h = HOWTO[this.page];
    // 画面の絵
    const pic = { x: 270 + (986 - 544) / 2, y: 76, w: 544, h: 306 };
    panel(ctx, { x: pic.x - 6, y: pic.y - 6, w: pic.w + 12, h: pic.h + 12 }, { fill: '#17121f', stroke: 'rgba(255,211,92,0.5)', radius: 8 });
    const img = getImage(`assets/howto/${h.image}.png`);
    if (img) ctx.drawImage(img, pic.x, pic.y, pic.w, pic.h);
    else text(ctx, '（絵を読みこんでいます）', pic.x + pic.w / 2, pic.y + pic.h / 2, { size: 18, align: 'center', color: '#8a84a0', bold: false });
    // 文
    const p = { x: 270, y: 396, w: 986, h: 308 };
    panel(ctx, p, { fill: 'rgba(15,10,25,0.6)' });
    const small = h.lines.length > 5; // 行の多いページは、字を少し小さくして収める
    const size = small ? 16 : 18;
    let y = p.y + (small ? 22 : 28);
    for (const line of h.lines) {
      text(ctx, '・', p.x + 16, y, { size, color: '#ffd35c' });
      y = wrapText(ctx, line, p.x + 40, y, p.w - 64, small ? 21 : 25, { size }) + (small ? 3 : 6);
    }
  }
}
