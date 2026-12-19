// 結果画面。守れたルール、仲間化の成否、報酬を出して、ホームへ戻る。
import { CONFIG } from '../../data/config.js';
import { YOKAI_BY_ID } from '../../data/yokai.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { drawOrb, drawYokai, panel, text } from '../draw.js';
import { ui } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;

export class ResultScene {
  constructor(game, summary) {
    this.game = game;
    this.s = summary;
    this.t = 0;
    if (summary.kind === 'battle' && summary.joined) game.sfx('get');
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const s = this.s;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b1530');
    g.addColorStop(1, '#4a2f55');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    if (s.kind === 'nothing') {
      text(ctx, '調査結果: ガセだった', W / 2, 180, { size: 48, align: 'center' });
      text(ctx, 'なにも出なかった。まあ、そういう日もある。', W / 2, 260, { size: 24, align: 'center', color: '#c9c0da', bold: false });
      this.reward(ctx, s.orbs, 360);
    } else {
      const y = YOKAI_BY_ID[s.bossId];
      text(ctx, s.win ? '調査結果: 勝利！' : '調査結果: 敗北…', W / 2, 70, { size: 46, align: 'center', color: s.win ? '#ffd35c' : '#9fb0d8' });
      drawYokai(ctx, { id: y.id, name: y.name, color: y.color, x: 250, y: 280 + Math.sin(this.t * 2) * 5, r: 90, facing: 1 });
      text(ctx, y.name, 250, 400, { size: 26, align: 'center' });

      // 守れたルール
      const p = { x: 470, y: 130, w: 760, h: 190 };
      panel(ctx, p, { fill: 'rgba(15,10,25,0.6)' });
      text(ctx, 'ルール', p.x + 24, p.y + 30, { size: 20, color: '#ffd35c' });
      s.rules.forEach((r, i) => {
        const yy = p.y + 74 + i * 40;
        const ok = r.status === 'ok';
        text(ctx, ok ? '○' : '×', p.x + 36, yy, { size: 26, align: 'center', color: ok ? '#6fd08c' : '#ff6a6a' });
        text(ctx, RULE_KIND_NAMES[r.kind], p.x + 66, yy, { size: 18, color: '#9fe0ff' });
        text(ctx, r.known ? r.text : '？？？', p.x + 146, yy, { size: 18, bold: false, maxW: p.w - 170 });
      });

      // 仲間化
      const q = { x: 470, y: 340, w: 760, h: 100 };
      panel(ctx, q, { fill: s.joined ? 'rgba(90,140,90,0.5)' : 'rgba(15,10,25,0.6)' });
      let line = 'ルールを3つとも守って勝つと、かならず仲間になる。';
      let sub = '現場を調べてルールを知り、もう一度挑もう。';
      if (s.joined && s.duplicate) { line = `${y.name}が、もう1体仲間になった！`; sub = '同じ怪異が重なると、能力が少し上がる。'; }
      else if (s.joined) { line = `${y.name}が仲間になった！`; sub = '街に家や店を建てて、住まわせてあげよう。'; }
      else if (s.win) line = `${y.name}は、仲間にはならなかった…`;
      else { line = '車がぼろぼろだ。今日のところは帰ろう。'; sub = '仲間を育てたり、道具を用意したりして、また挑もう。'; }
      text(ctx, line, q.x + 24, q.y + 36, { size: 26, color: s.joined ? '#fff6d8' : '#f4efe6', maxW: q.w - 48 });
      text(ctx, sub, q.x + 24, q.y + 72, { size: 18, bold: false, color: '#d8d0e8', maxW: q.w - 48 });

      this.reward(ctx, s.orbs, 490);
      let x = W / 2 + 140;
      if (s.photo) { text(ctx, '証拠「写真」+1', x, 490, { size: 22, color: '#d0d0d8' }); x += 190; }
      if (s.rankUp) text(ctx, `調査員ランクが ${s.rankUp} に上がった！`, W / 2, 546, { size: 24, align: 'center', color: '#ffd35c' });
    }
    ui.button(ctx, { x: W / 2 - 170, y: 600, w: 340, h: 76 }, 'ホームへ', () => this.game.go('home'), { size: 28, fill: '#5a4a80' });
  }
  reward(ctx, orbs, y) {
    text(ctx, '報酬', W / 2 - 150, y, { size: 22, color: '#c9c0da' });
    drawOrb(ctx, W / 2 - 60, y, 14);
    text(ctx, `霊玉 +${orbs}`, W / 2 - 36, y, { size: 28, color: '#bfeaff' });
  }
}
