// 図鑑: 怪異ごとの解明度。未発見は黒いシルエット。
import { CONFIG } from '../../data/config.js';
import { BOSSES } from '../../data/bosses.js';
import { YOKAI, YOKAI_BY_ID } from '../../data/yokai.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { ACTIVE_NAMES, zukanEntry, zukanItems, zukanPercent } from '../state.js';
import { drawBar, drawRoleLabel, drawYokai, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;

export class ZukanScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.open = null;
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#1d2430';
    ctx.fillRect(0, 0, W, H);
    drawHeader(ctx, game, '図鑑');
    const total = Math.round(YOKAI.reduce((s, y) => s + zukanPercent(st, y.id), 0) / YOKAI.length);
    text(ctx, `全体の解明度 ${total}%`, 420, 31, { size: 20, color: '#ffd35c' });

    YOKAI.forEach((y, i) => {
      const z = zukanEntry(st, y.id);
      const o = st.yokai[y.id];
      const r = { x: 30 + (i % 5) * 246, y: 84 + Math.floor(i / 5) * 312, w: 236, h: 300 };
      panel(ctx, r, { fill: z.seen ? '#2f3a4a' : '#20262e' });
      drawYokai(ctx, { id: y.id, form: o ? o.form : 1, name: y.name, color: y.color, x: r.x + r.w / 2, y: r.y + 104 + (z.seen ? Math.sin(this.t * 2 + i) * 3 : 0), r: 66, silhouette: !z.seen });
      text(ctx, z.seen ? y.name : '？？？', r.x + r.w / 2, r.y + 204, { size: 22, align: 'center', color: z.seen ? '#f4efe6' : '#6a7480' });
      const pct = zukanPercent(st, y.id);
      drawBar(ctx, r.x + 30, r.y + 236, r.w - 60, 12, pct / 100, '#6fc3e8');
      text(ctx, `解明度 ${pct}%`, r.x + r.w / 2, r.y + 270, { size: 17, align: 'center', color: '#bfeaff' });
      if (o) text(ctx, '仲間', r.x + r.w - 12, r.y + 18, { size: 15, align: 'right', color: '#6fd08c' });
      if (z.seen) ui.hit(r, () => { this.open = y.id; }, `図鑑:${y.id}`);
    });
    if (this.open) this.drawDetail(ctx, this.open);
  }

  drawDetail(ctx, id) {
    const st = this.game.state;
    const y = YOKAI_BY_ID[id];
    const z = zukanEntry(st, id);
    const o = st.yokai[id];
    ui.block(ctx, 0.8);
    const p = { x: 60, y: 40, w: W - 120, h: H - 80 };
    panel(ctx, p, { fill: '#2a3340' });
    ui.button(ctx, { x: p.x + p.w - 150, y: p.y + 16, w: 130, h: 50 }, 'とじる', () => { this.open = null; }, { size: 20 });

    // 形態
    y.forms.forEach((f, i) => {
      const known = i === 0 || (o && o.form >= i + 1);
      const x = p.x + 100 + i * 150;
      drawYokai(ctx, { id, form: i + 1, name: f.name, color: y.color, x, y: p.y + 110, r: 54, silhouette: !known });
      text(ctx, known ? f.name : '？？？', x, p.y + 186, { size: 14, align: 'center', color: known ? '#f4efe6' : '#6a7480', maxW: 144 });
      text(ctx, i === 2 ? '真の姿' : `第${i + 1}形態`, x, p.y + 206, { size: 12, align: 'center', color: '#8fa0b0', bold: false });
    });
    text(ctx, y.name, p.x + 560, p.y + 50, { size: 34 });
    drawRoleLabel(ctx, y.role, p.x + 560, p.y + 92, 18);
    text(ctx, `解明度 ${zukanPercent(st, id)}%`, p.x + 700, p.y + 92, { size: 20, color: '#bfeaff' });
    wrapText(ctx, o ? y.description : '（仲間にすると、くわしいことがわかる）', p.x + 560, p.y + 132, 520, 26, { size: 17, color: '#d8e0e8' });

    // ルール
    text(ctx, '敵として出会ったときのルール', p.x + 40, p.y + 252, { size: 20, color: '#ffd35c' });
    BOSSES[id].rules.forEach((r, i) => {
      const yy = p.y + 290 + i * 34;
      text(ctx, RULE_KIND_NAMES[r.kind], p.x + 40, yy, { size: 18, color: '#9fe0ff' });
      text(ctx, z.rules[i] ? r.text : '？？？（現場を調べるとわかる）', p.x + 120, yy, { size: 18, bold: false, color: z.rules[i] ? '#f4efe6' : '#8fa0b0', maxW: 560 });
    });
    text(ctx, `勝った回数 ${z.wins}　仲間にした回数 ${z.befriended}　現場: ${BOSSES[id].site.name}`, p.x + 40, p.y + 400, { size: 16, bold: false, color: '#c9c0da' });

    // 住民として
    text(ctx, '住民として', p.x + 40, p.y + 446, { size: 20, color: '#ffd35c' });
    if (o) {
      text(ctx, `活動する時間: ${ACTIVE_NAMES[y.active]}　住みたがる場所: ${y.wish.text}　好物: ${ITEM_BY_ID[y.food].name}`, p.x + 40, p.y + 482, { size: 18, bold: false, maxW: 680 });
      text(ctx, `味方のときの固有能力: ${y.abilityText}`, p.x + 40, p.y + 516, { size: 17, bold: false, color: '#d8e0e8', maxW: 680 });
    } else {
      text(ctx, '（仲間にすると、住みたがる場所や好物がわかる）', p.x + 40, p.y + 482, { size: 18, bold: false, color: '#8fa0b0' });
    }

    // 解明度の内訳
    const q = { x: p.x + 760, y: p.y + 240, w: 370, h: 340 };
    panel(ctx, q, { fill: 'rgba(15,10,25,0.5)' });
    text(ctx, '解明度の内訳', q.x + 20, q.y + 30, { size: 18, color: '#ffd35c' });
    zukanItems(st, id).forEach((it, i) => {
      text(ctx, it.done ? '○' : '・', q.x + 30, q.y + 70 + i * 36, { size: 20, align: 'center', color: it.done ? '#6fd08c' : '#6a7480' });
      text(ctx, it.label, q.x + 56, q.y + 70 + i * 36, { size: 18, bold: false, color: it.done ? '#f4efe6' : '#8fa0b0' });
    });
  }
}
