import { TRIAL_PAR } from '../../data/trialPar.js';
import { clock, trialStars } from '../state.js';
import { FULL, W } from '../screen.js';
// 図鑑: IDKと人間の記録。未発見は黒いシルエット。
import { CONFIG } from '../../data/config.js';
import { TRIALS } from '../../data/trials.js';
import { IDKS, IDK_BY_ID, ROLES } from '../../data/idk.js';
import { IDK_HINTS, LINEAGES } from '../../data/hints.js';
import { ROLE_ORDER, TIDY } from '../../data/tidyText.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { ACTIVE_NAMES, zukanEntry, zukanItems, zukanPercent } from '../state.js';
import { HUMANS } from '../../data/enemies.js';
import { drawBar, drawHuman, drawRoleBadge, drawRoleLabel, drawIdk, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';
import { drawBigIdk } from './training.js';
import { titleList } from '../titles.js';
import { TITLES } from '../../data/titles.js';
import { HUMAN_LORE, LORE, LORE_STEPS } from '../../data/lore.js';
import { SHINY } from '../../data/shiny.js';
import { spanText, stamp } from '../timefmt.js';

const H = CONFIG.screen.h;

export class ZukanScene {
  constructor(game, args = {}) {
    this.game = game;
    this.t = 0;
    this.open = null;
    this.tab = args.tab || 'idk'; // 'idk' | 'book'（なかま手帳）| 'human' | 'title' | 'diary'
    this.bookScroll = 0; // なかま手帳を、たてにどれだけ動かしたか
    this.bookMax = 0;
    this.draggable = true; // なかま手帳を指でたてに動かせるように（タップは、指を離したとき）
    this.lore = false; // IDKのくわしい画面で、言い伝えを読んでいるか
    this.openHuman = null; // くわしく見ている人間
    this.big = null; // IDKのくわしい画面で、画面いっぱいに大きく見ている絵 { form, shiny, silhouette, title, sub }
  }
  update(dt) { this.t += dt; }
  // なかま手帳を、たてに動かす（指で引く・マウスのホイール）
  onDrag(dx, dy) {
    if (this.tab !== 'book' || this.open || Math.abs(dy) < Math.abs(dx)) return;
    this.bookScroll = Math.max(0, Math.min(this.bookMax, this.bookScroll - dy));
  }
  onZoom(f) {
    if (this.tab !== 'book' || this.open || Math.abs(f - 1) < 0.05) return;
    this.bookScroll = Math.max(0, Math.min(this.bookMax, this.bookScroll + (f > 1 ? -1 : 1) * 110));
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#1d2430';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '図鑑');
    const total = Math.round(IDKS.reduce((s, y) => s + zukanPercent(st, y.id), 0) / IDKS.length);
    text(ctx, this.tab === 'diary' ? `にっき ${(st.diary || []).length}件` : this.tab === 'title' ? `称号 ${Object.keys(st.titles || {}).length} / ${TITLES.length}` : `全体の解明度 ${total}%`, 296, 31, { size: 19, color: '#ffd35c', maxW: 186 });
    const tabBtn = (x, w, label, tab, id) => ui.button(ctx, { x, y: 9, w, h: 42 }, label, () => { this.tab = tab; if (tab !== 'idk' && tab !== 'book') this.open = null; this.page = 0; }, { size: 18, fill: this.tab === tab ? '#b0503f' : '#3d3552', id });
    tabBtn(490, 100, 'IDK', 'idk', '図鑑IDK');
    tabBtn(596, 150, TIDY.bookTab, 'book', '図鑑なかま手帳');
    tabBtn(752, 110, '人間', 'human', '図鑑人間');
    tabBtn(868, 110, '称号', 'title', '図鑑称号');
    tabBtn(984, 110, 'にっき', 'diary', '図鑑にっき');
    if (this.tab === 'diary') { this.drawDiary(ctx); return; }
    if (this.tab === 'human') { this.drawHumans(ctx); return; }
    if (this.tab === 'title') { this.drawTitles(ctx); return; }
    if (this.tab === 'book') {
      this.drawBook(ctx);
      if (this.open) this.drawDetail(ctx, this.open);
      if (this.open && this.big) drawBigIdk(ctx, { id: this.open, ...this.big, t: this.t }, () => { this.big = null; });
      return;
    }

    IDKS.forEach((y, i) => {
      const z = zukanEntry(st, y.id);
      const o = st.idk[y.id];
      const many = IDKS.length > 15; // 25体は 7列×4段（15体までは 5列×3段）
      const lots = IDKS.length > 28; // 35体は 9列×4段
      const r = IDKS.length > 36 ? { x: 22 + (i % 10) * 123.8, y: 66 + Math.floor(i / 10) * 162, w: 119, h: 156 } /* 40体は 10列×4段 */ : lots ? { x: 24 + (i % 9) * 137.4, y: 66 + Math.floor(i / 9) * 162, w: 132, h: 156 } : many ? { x: 26 + (i % 7) * 176, y: 66 + Math.floor(i / 7) * 162, w: 170, h: 156 } : { x: 30 + (i % 5) * 246, y: 70 + Math.floor(i / 5) * 215, w: 236, h: 207 };
      const k = many ? 0.74 : 1;
      panel(ctx, r, { fill: z.seen ? '#2f3a4a' : '#20262e' });
      drawIdk(ctx, { id: y.id, form: o ? o.form : 1, shiny: !!(o && o.shinyOn), name: y.name, color: y.color, x: r.x + r.w / 2, y: r.y + (many ? 62 : 70) + (z.seen ? Math.sin(this.t * 2 + i) * 3 : 0), r: many ? 34 : 46, silhouette: !z.seen });
      text(ctx, z.seen ? y.name : '？？？', r.x + r.w / 2, r.y + (many ? 112 : 142), { size: many ? 16 : 20, align: 'center', color: z.seen ? '#f4efe6' : '#6a7480', maxW: r.w - 12 });
      const pct = zukanPercent(st, y.id);
      drawBar(ctx, r.x + 30 * k, r.y + (many ? 126 : 164), r.w - 60 * k, many ? 7 : 10, pct / 100, '#6fc3e8');
      text(ctx, `解明度 ${pct}%`, r.x + r.w / 2, r.y + (many ? 144 : 188), { size: many ? 13 : 16, align: 'center', color: '#bfeaff' });
      { // 右上: 仲間のしるしと、腕試しの星
        const n = trialStars(st, y.id);
        const stars = n ? '★'.repeat(n) + '☆'.repeat(3 - n) : '';
        const sz = many ? 12 : 15;
        if (stars) text(ctx, stars, r.x + r.w - 8, r.y + (many ? 15 : 18), { size: sz, align: 'right', color: n === 3 ? '#ffd35c' : '#c9b87a' });
        if (o) text(ctx, '仲間', r.x + r.w - 8 - (stars ? sz * 3 + 6 : 0), r.y + (many ? 15 : 18), { size: sz, align: 'right', color: '#6fd08c' });
      }
      if (z.shiny) text(ctx, lots ? '色違' : '★色違い', r.x + 6, r.y + (many ? 15 : 18), { size: many ? 12 : 14, color: '#ffd35c' });
      if (z.seen) ui.hit(r, () => { this.open = y.id; this.lore = false; this.big = null; }, `図鑑:${y.id}`);
    });
    if (this.open) this.drawDetail(ctx, this.open);
    if (this.open && this.big) drawBigIdk(ctx, { id: this.open, ...this.big, t: this.t }, () => { this.big = null; });
  }

  // なかま手帳（追加仕様08 P3-2）: 40体を、役割ごと・系統ごとにまとめて見る。1体ごとに「どんなときに強いか」を1行。
  // まだ会っていないIDKは、影と「第何章でうわさが出るか」だけ。会ったことのあるIDKは、押すとくわしい画面が開く
  drawBook(ctx) {
    const game = this.game;
    const st = game.state;
    const view = (st.listView ||= {});
    const by = view.book === 'lineage' ? 'lineage' : 'role';
    const pick = (v) => { view.book = v; this.bookScroll = 0; game.sfx('tap'); game.save(); };
    ui.button(ctx, { x: 24, y: 66, w: 150, h: 38 }, TIDY.bookByRole, () => pick('role'), { size: 17, fill: by === 'role' ? '#5a4a80' : '#3d3552', id: '手帳:役割ごと' });
    ui.button(ctx, { x: 182, y: 66, w: 150, h: 38 }, TIDY.bookByLineage, () => pick('lineage'), { size: 17, fill: by === 'lineage' ? '#5a4a80' : '#3d3552', id: '手帳:系統ごと' });
    text(ctx, TIDY.bookNote, 348, 86, { size: 14, color: '#8fa0b0', bold: false, maxW: 560 });
    const met = IDKS.filter((y) => zukanEntry(st, y.id).seen).length;
    text(ctx, `会った仲間 ${met} / ${IDKS.length}`, W - 70, 86, { size: 15, align: 'right', color: '#bfeaff' });
    // まとまりごとに、見出しと札（3列）を上から並べる
    const A = { x: 24, y: 110, w: W - 84, h: H - 116 }; // 札を置く範囲（右はしは、送るボタン）
    const cw = A.w / 3;
    const ch = 70;
    const groups = (by === 'role' ? ROLE_ORDER : LINEAGES).map((g) => ({ g, list: IDKS.filter((y) => (by === 'role' ? y.role : y.lineage) === g) })).filter((x) => x.list.length);
    const rows = []; // { y, head } か { y, cards }
    let yy = 0;
    for (const { g, list } of groups) {
      rows.push({ y: yy, g, n: list.length, got: list.filter((y) => st.idk[y.id]).length });
      yy += 36;
      for (let i = 0; i < list.length; i += 3) { rows.push({ y: yy, cards: list.slice(i, i + 3) }); yy += ch + 4; }
      yy += 8;
    }
    this.bookMax = Math.max(0, yy - A.h);
    this.bookScroll = Math.max(0, Math.min(this.bookMax, this.bookScroll));
    ctx.save();
    ctx.beginPath();
    ctx.rect(FULL.x, A.y, FULL.w, A.h);
    ctx.clip();
    for (const row of rows) {
      const y0 = A.y + row.y - this.bookScroll;
      if (y0 > A.y + A.h || y0 + ch < A.y) continue;
      if (!row.cards) { // 見出し（役割の色）
        const col = by === 'role' ? ROLES[row.g].color : '#8a7ab0';
        panel(ctx, { x: A.x, y: y0, w: A.w, h: 30 }, { fill: col, stroke: 'rgba(0,0,0,0)', radius: 8, alpha: 0.32 });
        ctx.fillStyle = col;
        ctx.fillRect(A.x, y0, 8, 30);
        if (by === 'role') drawRoleLabel(ctx, row.g, A.x + 18, y0 + 15, 18);
        else text(ctx, row.g, A.x + 20, y0 + 16, { size: 18 });
        text(ctx, `${row.n}体（仲間 ${row.got}）`, A.x + 150, y0 + 16, { size: 14, color: '#e4dcf2', bold: false });
        continue;
      }
      row.cards.forEach((y, k) => {
        const r = { x: A.x + k * cw, y: y0, w: cw - 6, h: ch };
        const seen = zukanEntry(st, y.id).seen;
        const o = st.idk[y.id];
        panel(ctx, r, { fill: seen ? '#2f3a4a' : '#20262e', stroke: o ? 'rgba(111,208,140,0.6)' : 'rgba(255,255,255,0.2)', radius: 10 });
        drawIdk(ctx, { id: y.id, form: o ? o.form : 1, shiny: !!(o && o.shinyOn), name: y.name, color: y.color, x: r.x + 36, y: r.y + 33, r: 23, silhouette: !seen });
        const tx = r.x + 72;
        if (!seen) { // 影と、うわさの出る章だけ
          text(ctx, '？？？', tx, r.y + 22, { size: 17, color: '#6a7480' });
          const n = y.rumorChapter;
          text(ctx, n === 0 ? TIDY.bookUnseenFirst : n >= 6 ? TIDY.bookUnseenLast : TIDY.bookUnseen.replace('{n}', n), tx, r.y + 48, { size: 14, color: '#8fa0b0', bold: false, maxW: r.w - 80 });
          return;
        }
        text(ctx, y.name, tx + 26, r.y + 18, { size: 17, maxW: r.w - 190 });
        drawRoleBadge(ctx, y.role, tx + 10, r.y + 18, 10);
        text(ctx, o ? (o.count > 1 ? `仲間 ×${o.count}` : '仲間') : by === 'role' ? y.lineage : ROLES[y.role].name, r.x + r.w - 8, r.y + 18, { size: 12, align: 'right', color: o ? '#6fd08c' : '#8fa0b0', bold: !!o });
        wrapText(ctx, IDK_HINTS[y.id] || '', tx, r.y + 40, r.w - 80, 17, { size: 13, color: '#d8e0e8' });
        const top = Math.max(r.y, A.y);
        const bot = Math.min(r.y + r.h, A.y + A.h);
        if (bot - top > 12) ui.hit({ x: r.x, y: top, w: r.w, h: bot - top }, () => { this.open = y.id; this.lore = false; this.big = null; game.sfx('tap'); }, `手帳:${y.id}`);
      });
    }
    ctx.restore();
    if (this.bookMax > 0) { // 送るボタンと、いまどのあたりを見ているか
      const bx = W - 52;
      const page = A.h - ch - 40;
      ui.button(ctx, { x: bx, y: A.y, w: 44, h: 64 }, '▲', () => { this.bookScroll = Math.max(0, this.bookScroll - page); }, { size: 18, enabled: this.bookScroll > 0, id: '手帳を上へ' });
      ui.button(ctx, { x: bx, y: A.y + A.h - 64, w: 44, h: 64 }, '▼', () => { this.bookScroll = Math.min(this.bookMax, this.bookScroll + page); }, { size: 18, enabled: this.bookScroll < this.bookMax, id: '手帳を下へ' });
      const th = A.h - 148;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(bx + 20, A.y + 74, 4, th);
      ctx.fillStyle = '#ffd35c';
      ctx.fillRect(bx + 20, A.y + 74 + (th * this.bookScroll) / (this.bookMax + A.h), 4, (th * A.h) / (this.bookMax + A.h));
    }
  }

  // にっき: 「るすのあいだ」の報告を、新しい順に20件まで読める
  drawDiary(ctx) {
    const list = this.game.state.diary || [];
    const per = 3;
    const pages = Math.max(1, Math.ceil(list.length / per));
    this.page = Math.min(this.page || 0, pages - 1);
    if (!list.length) text(ctx, 'まだ、なにも書かれていない。しばらく留守にすると、ここに残る', W / 2, 340, { size: 20, align: 'center', color: '#8fa0b0', bold: false });
    list.slice(this.page * per, this.page * per + per).forEach((d, i) => {
      const r = { x: 40, y: 72 + i * 196, w: W - 80, h: 188 };
      panel(ctx, r, { fill: '#f1e8d0', stroke: '#b0a080', radius: 6 });
      text(ctx, `${stamp(d.to)}　${spanText(d.to - d.from)}ぶりに戻った`, r.x + 20, r.y + 22, { size: 16, color: '#a0401f' });
      d.lines.forEach((line, k) => text(ctx, `・${line}`, r.x + 20, r.y + 52 + k * 27, { size: 16, bold: false, color: '#3a2a20', maxW: r.w - 40 }));
    });
    if (pages > 1) {
      ui.button(ctx, { x: W / 2 - 190, y: 664, w: 120, h: 46 }, '◀ 新しい', () => { this.page = Math.max(0, this.page - 1); }, { size: 16, enabled: this.page > 0, id: 'にっき前' });
      text(ctx, `${this.page + 1} / ${pages}`, W / 2, 688, { size: 16, align: 'center' });
      ui.button(ctx, { x: W / 2 + 70, y: 664, w: 120, h: 46 }, '古い ▶', () => { this.page = Math.min(pages - 1, this.page + 1); }, { size: 16, enabled: this.page < pages - 1, id: 'にっき次' });
    }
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

  // 言い伝え（data/lore.js）。解明に応じて、少しずつ読める（出会う → 仲間にする → 真の姿 → 存在進化）
  drawLore(ctx, p, y, z, o) {
    const lore = LORE[y.id];
    const open = [z.seen, !!o, !!o && o.form >= 3, !!o && o.form >= 4];
    text(ctx, '言い伝え', p.x + 40, p.y + 252, { size: 20, color: '#ffd35c' });
    let yy = p.y + 290;
    lore.legend.forEach((line, i) => {
      text(ctx, open[i] ? '◆' : '◇', p.x + 48, yy, { size: 14, align: 'center', color: open[i] ? '#ffd35c' : '#6a7480' });
      yy = wrapText(ctx, open[i] ? line : `（${LORE_STEPS[i]}）`, p.x + 66, yy, 640, 26, { size: 17, color: open[i] ? '#f4efe6' : '#6a7480' }) + 12;
    });
    const q = { x: p.x + 760, y: p.y + 240, w: 370, h: 340 };
    panel(ctx, q, { fill: 'rgba(15,10,25,0.5)' });
    text(ctx, '姿が変わると', q.x + 20, q.y + 30, { size: 18, color: '#ffd35c' });
    let qy = q.y + 66;
    lore.forms.forEach((line, i) => {
      const known = !!o && o.form >= i + 2;
      text(ctx, known ? y.forms[i + 1].name : '？？？', q.x + 20, qy, { size: 16, color: known ? (i === 2 ? '#ffd35c' : '#bfeaff') : '#6a7480', maxW: q.w - 40 });
      qy = wrapText(ctx, known ? line : `（${i === 0 ? '第2形態' : i === 1 ? '真の姿' : '存在進化'}を見ると読める）`, q.x + 20, qy + 26, q.w - 40, 23, { size: 15, color: known ? '#f4efe6' : '#6a7480' }) + 16;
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
      ui.hit(r, () => { this.openHuman = h.id; this.game.sfx('tap'); }, `図鑑人:${h.id}`);
    });
    if (this.openHuman) this.drawHumanDetail(ctx, HUMANS.find((h) => h.id === this.openHuman));
  }
  // 人間のくわしい画面: 戦い方と、IDKの側から見た短い説明
  drawHumanDetail(ctx, h) {
    const st = this.game.state;
    ui.block(ctx, 0.8);
    const p = { x: W / 2 - 430, y: 130, w: 860, h: 460 };
    panel(ctx, p, { fill: '#2a3340', stroke: h.boss ? '#b0503f' : 'rgba(255,255,255,0.25)' });
    drawHuman(ctx, { id: h.id, name: h.name, color: h.color, x: p.x + 150, y: p.y + 190 + Math.sin(this.t * 2) * 3, r: 100 });
    text(ctx, h.name, p.x + 300, p.y + 50, { size: 32 });
    drawRoleLabel(ctx, h.role, p.x + 300, p.y + 92, 18);
    if (h.boss) text(ctx, `ボス（${h.type}）`, p.x + 420, p.y + 92, { size: 18, color: '#ff9a8a' });
    text(ctx, '戦い方', p.x + 300, p.y + 136, { size: 17, color: '#ffd35c' });
    let y = wrapText(ctx, h.desc, p.x + 300, p.y + 166, p.w - 340, 26, { size: 17, color: '#d8e0e8' });
    text(ctx, 'IDKから見ると', p.x + 300, y + 22, { size: 17, color: '#ffd35c' });
    wrapText(ctx, HUMAN_LORE[h.id] || '', p.x + 300, y + 52, p.w - 340, 28, { size: 18, color: '#f4efe6' });
    text(ctx, `追い払った数 ${st.humans[h.id]}`, p.x + 150, p.y + 350, { size: 17, align: 'center', color: '#bfeaff' });
    ui.button(ctx, { x: p.x + p.w - 190, y: p.y + p.h - 74, w: 160, h: 54 }, 'とじる', () => { this.openHuman = null; }, { size: 20, id: '人間をとじる' });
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
    ui.button(ctx, { x: p.x + p.w - 150, y: p.y + 74, w: 130, h: 50 }, this.lore ? 'きろく' : '言い伝え', () => { this.lore = !this.lore; this.game.sfx('tap'); }, { size: 19, fill: '#8a6a2a', id: '言い伝え' });

    // 形態
    y.forms.forEach((f, i) => {
      const known = i === 0 || (o && o.form >= i + 1);
      const x = p.x + 82 + i * 122; // 4つ並べる（第4形態＝存在進化。未到達は黒い影）
      drawIdk(ctx, { id, form: i + 1, name: f.name, color: y.color, x, y: p.y + 110, r: 46, silhouette: !known });
      text(ctx, known ? f.name : '？？？', x, p.y + 186, { size: 13, align: 'center', color: known ? (i === 3 ? '#ffd35c' : '#f4efe6') : '#6a7480', maxW: 118 });
      text(ctx, i === 3 ? '存在進化' : i === 2 ? '真の姿' : `第${i + 1}形態`, x, p.y + 206, { size: 12, align: 'center', color: i === 3 ? '#c9a84a' : '#8fa0b0', bold: false });
      // 絵を押すと、画面いっぱいに大きく見られる（まだの形態は黒い影のまま）
      ui.hit({ x: x - 58, y: p.y + 48, w: 116, h: 168 }, () => { this.big = { form: i + 1, silhouette: !known, title: known ? f.name : '？？？', sub: i === 3 ? '存在進化' : i === 2 ? '真の姿' : `第${i + 1}形態` }; this.game.sfx('tap'); }, `図鑑の絵:${i + 1}`);
    });
    text(ctx, '絵をタップで、大きく見られる', p.x + 40, p.y + 228, { size: 13, color: '#8fa0b0', bold: false });
    // 色違いの欄（仲間にしたことがあれば、その姿が見られる。まだなら影）
    {
      const sx = p.x + 1010;
      const got = !!z.shiny;
      drawIdk(ctx, { id, form: o ? o.form : 1, shiny: true, name: y.name, color: y.color, x: sx, y: p.y + 176, r: 30, silhouette: !got });
      text(ctx, got ? `★色違い（${SHINY.colors[id].name}）` : '★色違い ？？？', sx + 40, p.y + 166, { size: 14, color: got ? '#ffd35c' : '#6a7480' });
      text(ctx, got ? (o && o.shiny ? `いま ${o.shiny}体` : '見つけた') : 'まだ見つけていない', sx + 40, p.y + 188, { size: 12, bold: false, color: '#8fa0b0' });
      if (got) ui.hit({ x: sx - 36, y: p.y + 140, w: 72, h: 72 }, () => { this.big = { form: o ? o.form : 1, shiny: true, title: `${y.name}（★色違い・${SHINY.colors[id].name}）`, sub: '' }; this.game.sfx('tap'); }, '図鑑の絵:色違い');
    }
    text(ctx, y.name, p.x + 560, p.y + 50, { size: 34 });
    text(ctx, y.lineage, p.x + 900, p.y + 54, { size: 18, color: '#c9c0da', bold: false });
    drawRoleLabel(ctx, y.role, p.x + 560, p.y + 92, 18);
    text(ctx, `解明度 ${zukanPercent(st, id)}%`, p.x + 700, p.y + 92, { size: 20, color: '#bfeaff' });
    wrapText(ctx, o ? y.description : '（仲間にすると、くわしいことがわかる）', p.x + 560, p.y + 132, 520, 26, { size: 17, color: '#d8e0e8' });

    if (this.lore) { this.drawLore(ctx, p, y, z, o); return; }
    // ルール
    text(ctx, '敵として出会ったときのルール', p.x + 40, p.y + 252, { size: 20, color: '#ffd35c' });
    TRIALS[id].rules.forEach((r, i) => {
      const yy = p.y + 290 + i * 34;
      text(ctx, RULE_KIND_NAMES[r.kind], p.x + 40, yy, { size: 18, color: '#9fe0ff' });
      text(ctx, z.rules[i] ? r.text : '？？？（現場を調べるとわかる）', p.x + 120, yy, { size: 18, bold: false, color: z.rules[i] ? '#f4efe6' : '#8fa0b0', maxW: 560 });
    });
    { const n = trialStars(st, id);
      text(ctx, `腕試しの星 ${'★'.repeat(n)}${'☆'.repeat(3 - n)}　${z.best != null ? `いちばん速い記録 ${clock(z.best)}　` : ''}★3は ${clock(TRIAL_PAR[id])} まで　勝ち ${z.wins}回　仲間 ${z.befriended}回　現場: ${TRIALS[id].site.name}`, p.x + 40, p.y + 400, { size: 16, bold: false, color: n === 3 ? '#ffe9a0' : '#c9c0da', maxW: 680 }); }

    // 住民として
    text(ctx, '住民として', p.x + 40, p.y + 446, { size: 20, color: '#ffd35c' });
    if (o) {
      text(ctx, `活動: ${ACTIVE_NAMES[y.active]}　住みたい場所: ${y.wish.text}　お気に入り: ${y.hangout.text}　好物: ${y.copyLife ? '同居人と同じもの' : ITEM_BY_ID[y.food].name}`, p.x + 40, p.y + 482, { size: 18, bold: false, maxW: 680 });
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
