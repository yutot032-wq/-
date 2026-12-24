import { FULL, W } from '../screen.js';
// るすのあいだ: 30分以上あけてゲームを開いたとき、ホームに入る前に出す報告（最大5行。タップで閉じる）。
// 行をタップすると、その店や家へ行く。中身は js/away.js が、実際に起きたことをもとに作る。
import { CONFIG } from '../../data/config.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { buildAway, keepDiary } from '../away.js';
import { panel, text, wrapText } from '../draw.js';
import { ui } from '../ui.js';

const H = CONFIG.screen.h;
export const spanText = (ms) => { const m = Math.floor(ms / 60000); const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60); return d ? `${d}日と${h}時間` : h ? `${h}時間${m % 60 ? `${m % 60}分` : ''}` : `${m}分`; };

export class AwayScene {
  static layout = 'wide';
  // args: { from }（いつから留守だったか）
  constructor(game, { from }) {
    this.game = game;
    this.t = 0;
    this.report = buildAway(game.state, from, Date.now());
    keepDiary(game.state, this.report);
    game.save();
  }
  update(dt) { this.t += dt; }
  // その行の店や家へ行く（中に入れる建物は中へ。それ以外は街へ）
  open(line) {
    const game = this.game;
    const cell = game.state.town.cells.find((c) => c.uid === line.uid);
    const def = cell && BUILDING_BY_ID[cell.type];
    if (def && (def.kind === 'house' || def.kind === 'shop' || def.enter)) game.go('interior', { uid: cell.uid });
    else game.go('town');
  }
  draw(ctx) {
    const game = this.game;
    const r = this.report;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#15112a');
    g.addColorStop(1, '#3a2f55');
    ctx.fillStyle = g;
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => game.go('home'), 'るすをとじる'); // どこをタップしても閉じる
    const p = { x: W / 2 - 500, y: 60, w: 1000, h: 600 };
    panel(ctx, p, { fill: '#f1e8d0', stroke: '#b0a080', radius: 8 });
    text(ctx, 'るすのあいだ', p.x + 40, p.y + 46, { size: 32, color: '#3a2a20' });
    text(ctx, `${spanText(r.to - r.from)}ぶり`, p.x + p.w - 40, p.y + 48, { size: 18, align: 'right', color: '#7a6a58', bold: false });
    ctx.fillStyle = '#c0443a';
    ctx.fillRect(p.x + 40, p.y + 72, p.w - 80, 2);
    r.lines.forEach((line, i) => {
      const a = Math.max(0, Math.min(1, (this.t - 0.15 - i * 0.22) / 0.3)); // 1行ずつ、少し間をおいて出る
      const row = { x: p.x + 30, y: p.y + 92 + i * 84, w: p.w - 60, h: 76 };
      ctx.save();
      ctx.globalAlpha = a;
      if (line.uid != null) panel(ctx, row, { fill: 'rgba(255,255,255,0.45)', stroke: 'rgba(120,100,70,0.35)', radius: 8 });
      text(ctx, '・', row.x + 18, row.y + 28, { size: 20, color: '#c0443a', align: 'center' });
      wrapText(ctx, line.text, row.x + 36, row.y + 28, row.w - (line.uid != null ? 150 : 50), 28, { size: 20, color: '#3a2a20' });
      if (line.uid != null) text(ctx, '見に行く ›', row.x + row.w - 16, row.y + row.h / 2, { size: 16, align: 'right', color: '#a0401f' });
      ctx.restore();
      if (line.uid != null && a >= 1) ui.hit(row, () => this.open(line), `るす:${i}`, true);
    });
    text(ctx, 'タップでとじる（図鑑の「にっき」で、あとから読める）', W / 2, p.y + p.h - 28, { size: 16, align: 'center', color: '#7a6a58', bold: false });
  }
}
