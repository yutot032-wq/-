// 段階A用のステージ選択画面（試作用。後の段階で噂掲示板に置き換える）。
import { CONFIG } from '../data/config.js';
import { STAGES } from '../data/stages.js';
import { YOKAI_BY_ID } from '../data/yokai.js';
import { drawYokai, font, inRect, rr } from './draw.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;

function cardRect(i) {
  const w = 380;
  const gap = 30;
  const total = STAGES.length * w + (STAGES.length - 1) * gap;
  return { x: (W - total) / 2 + i * (w + gap), y: 190, w, h: 430 };
}

function triggerText(t) {
  if (t.type === 'time') return `開戦から${t.seconds}秒でボス出現`;
  if (t.type === 'nestHp') return `巣の体力を${Math.round(t.ratio * 100)}%まで減らすとボス出現`;
  if (t.type === 'kills') return `手下を${t.count}体倒すとボス出現`;
  return '';
}

// 長い文を幅に合わせて折り返す
function wrapText(ctx, text, x, y, maxW, lineH) {
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW) {
      ctx.fillText(line, x, y);
      y += lineH;
      line = ch;
    } else line += ch;
  }
  ctx.fillText(line, x, y);
  return y + lineH;
}

export class StageSelectScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
  }
  update(dt) { this.t += dt; }
  onTap(x, y) {
    STAGES.forEach((s, i) => { if (inRect(cardRect(i), x, y)) this.game.startBattle(s); });
  }
  draw(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b1530');
    g.addColorStop(1, '#4a2f55');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#f4efe6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    font(ctx, 44);
    ctx.fillText('怪異ゲーム（仮）　戦闘の試作', W / 2, 80);
    font(ctx, 22, false);
    ctx.fillStyle = '#c9c0da';
    ctx.fillText('調べに行くうわさを選んでください', W / 2, 140);

    STAGES.forEach((s, i) => {
      const r = cardRect(i);
      rr(ctx, r.x, r.y, r.w, r.h, 16);
      ctx.fillStyle = '#2a2438';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const boss = YOKAI_BY_ID[s.boss.yokaiId];
      drawYokai(ctx, { id: boss.id, name: boss.name, color: boss.color, x: r.x + r.w / 2, y: r.y + 95 + Math.sin(this.t * 2 + i) * 4, r: 52, facing: -1 });

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f4efe6';
      font(ctx, 28);
      ctx.fillText(s.name, r.x + r.w / 2, r.y + 190, r.w - 30);
      font(ctx, 20);
      ctx.fillStyle = '#ffd35c';
      ctx.fillText(`むずかしさ: ${s.difficulty}`, r.x + r.w / 2, r.y + 228);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#e6dff0';
      font(ctx, 18, false);
      let y = wrapText(ctx, s.description, r.x + 24, r.y + 270, r.w - 48, 26);
      ctx.fillStyle = '#ffb0a0';
      y = wrapText(ctx, `ボス: ${s.boss.name}`, r.x + 24, y + 8, r.w - 48, 26);
      ctx.fillStyle = '#c9c0da';
      wrapText(ctx, triggerText(s.bossTrigger), r.x + 24, y, r.w - 48, 26);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#9fe0ff';
      font(ctx, 20);
      ctx.fillText('タップして出発', r.x + r.w / 2, r.y + r.h - 28);
    });
  }
}
