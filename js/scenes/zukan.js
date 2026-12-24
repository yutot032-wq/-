import { FULL, W } from '../screen.js';
// 図鑑: IDKと人間の記録。未発見は黒いシルエット。
import { CONFIG } from '../../data/config.js';
import { TRIALS } from '../../data/trials.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { ACTIVE_NAMES, zukanEntry, zukanItems, zukanPercent } from '../state.js';
import { HUMANS } from '../../data/enemies.js';
import { drawBar, drawHuman, drawRoleLabel, drawIdk, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';
import { titleList } from '../titles.js';
import { TITLES } from '../../data/titles.js';

const H = CONFIG.screen.h;

export class ZukanScene {
  constructor(game, args = {}) {
    this.game = game;
    this.t = 0;
    this.open = null;
    this.tab = args.tab || 'idk'; // 'idk' | 'human' | 'title'
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#1d2430';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '図鑑');
    const total = Math.round(IDKS.reduce((s, y) => s + zukanPercent(st, y.id), 0) / IDKS.length);
    text(ctx, this.tab === 'title' ? `称号 ${Object.keys(st.titles || {}).length} / ${TITLES.length}` : `全体の解明度 ${total}%`, 300, 31, { size: 20, color: '#ffd35c' });
    ui.button(ctx, { x: 520, y: 9, w: 150, h: 42 }, 'IDK', () => { this.tab = 'idk'; }, { size: 20, fill: this.tab === 'idk' ? '#b0503f' : '#3d3552', id: '図鑑IDK' });
    ui.button(ctx, { x: 680, y: 9, w: 150, h: 42 }, '人間', () => { this.tab = 'human'; this.open = null; }, { size: 20, fill: this.tab === 'human' ? '#b0503f' : '#3d3552', id: '図鑑人間' });
    ui.button(ctx, { x: 840, y: 9, w: 150, h: 42 }, '称号', () => { this.tab = 'title'; this.open = null; }, { size: 20, fill: this.tab === 'title' ? '#b0503f' : '#3d3552', id: '図鑑称号' });
    if (this.tab === 'human') { this.drawHumans(ctx); return; }
    if (this.tab === 'title') { this.drawTitles(ctx); return; }

    IDKS.forEach((y, i) => {
      const z = zukanEntry(st, y.id);
      const o = st.idk[y.id];
      const r = { x: 30 + (i % 5) * 246, y: 70 + Math.floor(i / 5) * 215, w: 236, h: 207 }; // 5列×3段（15体）
      panel(ctx, r, { fill: z.seen ? '#2f3a4a' : '#20262e' });
      drawIdk(ctx, { id: y.id, form: o ? o.form : 1, name: y.name, color: y.color, x: r.x + r.w / 2, y: r.y + 70 + (z.seen ? Math.sin(this.t * 2 + i) * 3 : 0), r: 46, silhouette: !z.seen });
      text(ctx, z.seen ? y.name : '？？？', r.x + r.w / 2, r.y + 142, { size: 20, align: 'center', color: z.seen ? '#f4efe6' : '#6a7480', maxW: r.w - 12 });
      const pct = zukanPercent(st, y.id);
      drawBar(ctx, r.x + 30, r.y + 164, r.w - 60, 10, pct / 100, '#6fc3e8');
      text(ctx, `解明度 ${pct}%`, r.x + r.w / 2, r.y + 188, { size: 16, align: 'center', color: '#bfeaff' });
      if (o) text(ctx, '仲間', r.x + r.w - 12, r.y + 18, { size: 15, align: 'right', color: '#6fd08c' });
      if (z.seen) ui.hit(r, () => { this.open = y.id; }, `図鑑:${y.id}`);
    });
    if (this.open) this.drawDetail(ctx, this.open);
  }

  // 称号の一覧（取ったものは名前が出る。まだのものは条件だけ）
  drawTitles(ctx) {
    const list = titleList(this.game.state);
    const rows = Math.ceil(list.length / 3);
    const rh = Math.min(60, Math.floor((H - 76) / rows));
    list.forEach((t, i) => {
      const r = { x: 24 + (i % 3) * 412, y: 68 + Math.floor(i / 3) * rh, w: 404, h: rh - 5 };
      panel(ctx, r, { fill: t.done ? '#3a3420' : '#20262e', stroke: t.done ? '#ffd35c' : 'rgba(255,255,255,0.18)', radius: 8 });
      text(ctx, t.done ? '★' : '・', r.x + 18, r.y + r.h / 2, { size: t.done ? 20 : 18, align: 'center', color: t.done ? '#ffd35c' : '#6a7480' });
      text(ctx, t.done ? t.name : '？？？', r.x + 36, r.y + r.h * 0.32, { size: 16, color: t.done ? '#ffe9a0' : '#6a7480', maxW: 250 });
      text(ctx, t.cond, r.x + 36, r.y + r.h * 0.72, { size: 12, bold: false, color: t.done ? '#c9c0da' : '#d8e0e8', maxW: r.w - 44 });
      text(ctx, t.done ? `霊玉+${t.orbs}` : `${t.cur} / ${t.goal}`, r.x + r.w - 10, r.y + r.h * 0.32, { size: 13, align: 'right', color: t.done ? '#8fb8d0' : '#bfeaff', bold: false });
    });
  }

  // 人間の記録（出会うと載る。未発見は黒い影）
  drawHumans(ctx) {
    const st = this.game.state;
    HUMANS.forEach((h, i) => {
      const seen = st.humans[h.id] != null;
      const r = { x: 24 + (i % 7) * 177, y: 80 + Math.floor(i / 7) * 314, w: 169, h: 304 };
      panel(ctx, r, { fill: seen ? '#2f3a4a' : '#20262e', stroke: h.boss ? '#b0503f' : 'rgba(255,255,255,0.25)' });
      drawHuman(ctx, { id: h.id, name: h.name, color: h.color, x: r.x + r.w / 2, y: r.y + 80, r: 44, silhouette: !seen });
      text(ctx, seen ? h.name : '？？？', r.x + r.w / 2, r.y + 150, { size: 18, align: 'center', color: seen ? '#f4efe6' : '#6a7480', maxW: r.w - 8 });
      if (!seen) return;
      if (h.boss) text(ctx, 'ボス', r.x + r.w - 10, r.y + 16, { size: 14, align: 'right', color: '#ff9a8a' });
      drawRoleLabel(ctx, h.role, r.x + 44, r.y + 178, 15);
      wrapText(ctx, h.desc, r.x + 12, r.y + 208, r.w - 24, 19, { size: 13, color: '#d8e0e8' });
      text(ctx, `追い払った数 ${st.humans[h.id]}`, r.x + r.w / 2, r.y + 284, { size: 14, align: 'center', color: '#bfeaff' });
    });
  }

  drawDetail(ctx, id) {
    const st = this.game.state;
    const y = IDK_BY_ID[id];
    const z = zukanEntry(st, id);
    const o = st.idk[id];
    ui.block(ctx, 0.8);
    const p = { x: 60, y: 40, w: W - 120, h: H - 80 };
    panel(ctx, p, { fill: '#2a3340' });
    ui.button(ctx, { x: p.x + p.w - 150, y: p.y + 16, w: 130, h: 50 }, 'とじる', () => { this.open = null; }, { size: 20 });

    // 形態
    y.forms.forEach((f, i) => {
      const known = i === 0 || (o && o.form >= i + 1);
      const x = p.x + 82 + i * 122; // 4つ並べる（第4形態＝存在進化。未到達は黒い影）
      drawIdk(ctx, { id, form: i + 1, name: f.name, color: y.color, x, y: p.y + 110, r: 46, silhouette: !known });
      text(ctx, known ? f.name : '？？？', x, p.y + 186, { size: 13, align: 'center', color: known ? (i === 3 ? '#ffd35c' : '#f4efe6') : '#6a7480', maxW: 118 });
      text(ctx, i === 3 ? '存在進化' : i === 2 ? '真の姿' : `第${i + 1}形態`, x, p.y + 206, { size: 12, align: 'center', color: i === 3 ? '#c9a84a' : '#8fa0b0', bold: false });
    });
    text(ctx, y.name, p.x + 560, p.y + 50, { size: 34 });
    text(ctx, y.lineage, p.x + 900, p.y + 54, { size: 18, color: '#c9c0da', bold: false });
    drawRoleLabel(ctx, y.role, p.x + 560, p.y + 92, 18);
    text(ctx, `解明度 ${zukanPercent(st, id)}%`, p.x + 700, p.y + 92, { size: 20, color: '#bfeaff' });
    wrapText(ctx, o ? y.description : '（仲間にすると、くわしいことがわかる）', p.x + 560, p.y + 132, 520, 26, { size: 17, color: '#d8e0e8' });

    // ルール
    text(ctx, '敵として出会ったときのルール', p.x + 40, p.y + 252, { size: 20, color: '#ffd35c' });
    TRIALS[id].rules.forEach((r, i) => {
      const yy = p.y + 290 + i * 34;
      text(ctx, RULE_KIND_NAMES[r.kind], p.x + 40, yy, { size: 18, color: '#9fe0ff' });
      text(ctx, z.rules[i] ? r.text : '？？？（現場を調べるとわかる）', p.x + 120, yy, { size: 18, bold: false, color: z.rules[i] ? '#f4efe6' : '#8fa0b0', maxW: 560 });
    });
    text(ctx, `勝った回数 ${z.wins}　仲間にした回数 ${z.befriended}　現場: ${TRIALS[id].site.name}`, p.x + 40, p.y + 400, { size: 16, bold: false, color: '#c9c0da' });

    // 住民として
    text(ctx, '住民として', p.x + 40, p.y + 446, { size: 20, color: '#ffd35c' });
    if (o) {
      text(ctx, `活動: ${ACTIVE_NAMES[y.active]}　住みたい場所: ${y.wish.text}　お気に入り: ${y.hangout.text}　好物: ${ITEM_BY_ID[y.food].name}`, p.x + 40, p.y + 482, { size: 18, bold: false, maxW: 680 });
      text(ctx, `味方のときの固有能力: ${y.abilityText}`, p.x + 40, p.y + 516, { size: 17, bold: false, color: '#d8e0e8', maxW: 680 });
    } else {
      text(ctx, '（仲間にすると、住みたがる場所や好物がわかる）', p.x + 40, p.y + 482, { size: 18, bold: false, color: '#8fa0b0' });
    }

    // 解明度の内訳
    const q = { x: p.x + 760, y: p.y + 240, w: 370, h: 340 };
    panel(ctx, q, { fill: 'rgba(15,10,25,0.5)' });
    text(ctx, '解明度の内訳', q.x + 20, q.y + 30, { size: 18, color: '#ffd35c' });
    zukanItems(st, id).forEach((it, i) => {
      text(ctx, it.done ? '○' : '・', q.x + 30, q.y + 66 + i * 33, { size: 20, align: 'center', color: it.done ? '#6fd08c' : '#6a7480' });
      text(ctx, it.label, q.x + 56, q.y + 66 + i * 33, { size: 18, bold: false, color: it.done ? '#f4efe6' : '#8fa0b0' });
    });
  }
}
