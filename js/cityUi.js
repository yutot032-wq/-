// にんげん度の目盛り（ホームと街の画面に出す小さな表示）と、その説明。
import { CITY } from '../data/city.js';
import { HUMAN_GAUGE } from '../data/cityText.js';
import { STAGE_NAMES } from './city.js';
import { panel, text } from './draw.js';
import { ui } from './ui.js';

// human = js/city.js の humanity(state) の結果。タップすると onTap
export function drawHumanGauge(ctx, human, x, y, w, onTap) {
  const r = { x, y, w, h: 30 };
  panel(ctx, r, { fill: 'rgba(15,10,25,0.78)', stroke: 'rgba(255,255,255,0.3)', radius: 15 });
  text(ctx, HUMAN_GAUGE.name, x + 12, y + 16, { size: 13, color: '#c9c0da' });
  const bx = x + 84;
  const bw = w - 84 - 96;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(bx, y + 11, bw, 8);
  const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  g.addColorStop(0, '#6fd08c');
  g.addColorStop(0.6, '#ffd35c');
  g.addColorStop(1, '#ff8a6a');
  ctx.fillStyle = g;
  ctx.fillRect(bx, y + 11, (bw * human.score) / 100, 8);
  // 段階の境目
  ctx.fillStyle = 'rgba(20,14,34,0.9)';
  for (const s of CITY.human.stages.slice(1)) ctx.fillRect(bx + (bw * s) / 100 - 1, y + 9, 2, 12);
  text(ctx, `${human.score}`, bx + bw + 8, y + 16, { size: 15, color: '#fff6d8' });
  text(ctx, STAGE_NAMES[human.stage], x + w - 10, y + 16, { size: 14, align: 'right', color: '#ffd35c' });
  if (onTap) ui.hit(r, onTap, 'にんげん度', true);
}
// 目盛りをタップしたときの説明（お知らせの帯に出す文）
export function humanLines(human) {
  const next = CITY.human.stages[human.stage + 1];
  return [
    HUMAN_GAUGE.desc,
    `いま ${human.score}「${STAGE_NAMES[human.stage]}」: ${HUMAN_GAUGE.life[human.stage]}${next ? `（${next}で「${STAGE_NAMES[human.stage + 1]}」）` : ''}`,
    `${HUMAN_GAUGE.up}　${HUMAN_GAUGE.down}`,
  ];
}
