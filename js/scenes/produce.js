import { FULL, W } from '../screen.js';
// 生産の一覧（追加仕様08 P2-4）。すべての道具と好物について、どの店で作るか・店員・相性・在庫・次の1個まで・状態を1行ずつ出す。
// 行をタップすると、その店へ行く（店が無ければ建てる画面へ、店員がいなければ割り当ての画面へ）。「ぜんぶ受け取る」で、すべての店の在庫をまとめて受け取る。
// よろず屋（もとの朧車の工房）が建っていれば、道具は霊玉でその場で買える。
import { CONFIG } from '../../data/config.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { AFFINITY_NAMES } from '../../data/schedule.js';
import { buyTool, collectAll, hasYorozu, pendingStock, productionList, tickTown } from '../townLogic.js';
import { idkName } from '../state.js';
import { drawIdk, drawItem, panel, text } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const H = CONFIG.screen.h;
const ROW = 62;
const TOP = 128;
const STATE = {
  making: ['作っている', '#6fd08c'], other: ['別の品を作っている', '#c9c0da'], noworker: ['ゆっくり作っている', '#ffd35c'],
  noshop: ['まだ店が無い', '#ff9a8a'], rest: ['店員は休み', '#9fb0d8'], full: ['在庫がいっぱい', '#ffd35c'],
};
const AFF_COLOR = { good: '#6fd08c', normal: '#c9c0da', bad: '#ff9a8a' };
const clock = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)}時間${Math.floor((sec % 3600) / 60)}分` : sec >= 60 ? `${Math.floor(sec / 60)}分${Math.floor(sec % 60)}秒` : `${Math.ceil(sec)}秒`);

export class ProduceScene {
  // args: { returnTo: 'home' | 'town', tab: 'tool' | 'food' }
  constructor(game, { returnTo = 'home', tab = 'tool' } = {}) {
    this.game = game;
    this.returnTo = returnTo;
    this.tab = tab;
    this.scroll = 0;
    this.draggable = true;
    this.t = 0;
    this.tick = 0;
    game.tip('produce'); // はじめての「生産」の説明
    tickTown(game.state);
    this.rows = productionList(game.state);
  }
  update(dt) {
    this.t += dt;
    if ((this.tick += dt) >= 1) { this.tick = 0; tickTown(this.game.state); this.rows = productionList(this.game.state); }
  }
  list() { return this.rows.filter((r) => (this.tab === 'tool' ? r.item.tool : !r.item.tool)); }
  maxScroll() { return Math.max(0, this.list().length * ROW - (H - TOP - 12)); }
  onDrag(dx, dy) { this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll - dy)); }
  onZoom(f) { this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll + (f < 1 ? 90 : -90))); } // ホイールでも送れる
  // その行の店へ行く。店が無ければ建てる画面へ、店員がいなければ割り当ての画面へ
  open(r) {
    const g = this.game;
    if (!r.cell) g.go('town', { build: r.shop.id, returnTo: this.returnTo });
    else g.go('town', { focus: r.cell.uid, assign: !r.worker, returnTo: this.returnTo });
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    const rows = this.list();
    const yorozu = hasYorozu(st);
    // 行（上の帯の下に切り抜いて描く）
    ctx.save();
    ctx.beginPath(); ctx.rect(FULL.x, TOP, FULL.w, H - TOP); ctx.clip();
    rows.forEach((r, i) => {
      const y = TOP + i * ROW - this.scroll;
      if (y < TOP - ROW || y > H) return;
      const b = { x: 20, y: y + 3, w: W - 40, h: ROW - 6 };
      panel(ctx, b, { fill: '#2a2438', stroke: 'rgba(255,255,255,0.16)', radius: 10 });
      drawItem(ctx, r.item.id, b.x + 32, b.y + b.h / 2, 21);
      text(ctx, r.item.name, b.x + 64, b.y + 20, { size: 19, maxW: 190 });
      text(ctx, `持っている数 ${r.own}`, b.x + 64, b.y + 42, { size: 14, bold: false, color: '#c9c0da' });
      // 店
      text(ctx, r.shop.name, b.x + 270, b.y + 20, { size: 18, color: r.cell ? '#f4efe6' : '#ff9a8a', maxW: 150 });
      text(ctx, r.cell ? (r.state === 'other' ? 'いまは別の品' : '') : `建てる（霊玉${r.shop.cost}）`, b.x + 270, b.y + 42, { size: 13, bold: false, color: '#c9c0da' });
      // 店員と相性
      if (r.worker) {
        drawIdk(ctx, { id: r.worker, form: st.idk[r.worker] ? st.idk[r.worker].form : 1, shiny: !!(st.idk[r.worker] && st.idk[r.worker].shinyOn), name: IDK_BY_ID[r.worker].name, color: IDK_BY_ID[r.worker].color, x: b.x + 452, y: b.y + b.h / 2, r: 18 });
        text(ctx, idkName(st, r.worker), b.x + 478, b.y + 20, { size: 15, maxW: 130 });
        text(ctx, `相性: ${AFFINITY_NAMES[r.affinity]}`, b.x + 478, b.y + 42, { size: 13, bold: false, color: AFF_COLOR[r.affinity] });
      } else if (r.cell) text(ctx, '店員なし', b.x + 452, b.y + b.h / 2, { size: 15, bold: false, color: '#ffd35c' });
      // 在庫と、次の1個まで
      if (r.cell && r.state !== 'other') {
        text(ctx, `在庫 ${r.stock} / ${r.cap}`, b.x + 640, b.y + 20, { size: 17, color: r.stock > 0 ? '#ffe9a0' : '#f4efe6' });
        text(ctx, r.left != null ? `次の1個まで ${clock(r.left)}` : r.state === 'full' ? '受け取ると、また作る' : '', b.x + 640, b.y + 42, { size: 13, bold: false, color: '#c9c0da' });
      }
      const [label, color] = STATE[r.state];
      text(ctx, label, b.x + 820, b.y + b.h / 2, { size: 14, color, maxW: r.item.tool && yorozu ? 130 : 220 });
      // 行のどこをタップしても、その店へ（よろず屋の「買う」ボタンは別）
      if (y + ROW > TOP + 8) ui.hit({ x: b.x, y: Math.max(TOP, b.y), w: b.w - (r.item.tool && yorozu ? 190 : 0), h: b.h }, () => this.open(r), `生産:${r.item.id}`);
      text(ctx, r.cell ? (r.worker ? '店へ ›' : '店員を置く ›') : '建てる ›', b.x + b.w - (r.item.tool && yorozu ? 206 : 16), b.y + b.h / 2, { size: 15, align: 'right', color: '#9fe0ff' });
      if (r.item.tool && yorozu && y > TOP - 10) {
        ui.button(ctx, { x: b.x + b.w - 186, y: b.y + 7, w: 176, h: b.h - 14 }, `買う（霊玉${CONFIG.town.yorozuPrice}）`, () => { if (buyTool(st, r.item.id)) { game.sfx('get'); game.toast(`よろず屋で ${r.item.name} を1個買った`); this.rows = productionList(st); game.save(); } }, { size: 15, fill: '#6a4a22', enabled: st.orbs >= CONFIG.town.yorozuPrice, id: `買う:${r.item.id}` });
      }
    });
    ctx.restore();
    // 上の帯
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 60, FULL.w, TOP - 60);
    drawHeader(ctx, game, '生産', this.returnTo === 'town' ? { back: { label: '街へ', act: () => game.go('town') } } : {});
    ui.button(ctx, { x: 20, y: 70, w: 170, h: 48 }, '道具', () => { this.tab = 'tool'; this.scroll = 0; }, { size: 20, fill: this.tab === 'tool' ? '#b0503f' : '#3d3552', id: '生産の道具' });
    ui.button(ctx, { x: 200, y: 70, w: 170, h: 48 }, '好物', () => { this.tab = 'food'; this.scroll = 0; }, { size: 20, fill: this.tab === 'food' ? '#b0503f' : '#3d3552', id: '生産の好物' });
    text(ctx, this.tab === 'tool' ? (yorozu ? '道具は1つの店で1種類。よろず屋があるので、霊玉でも買える' : '道具は1つの店で1種類。店員を置くと速く、いなくてもゆっくりできる') : '好物の店は、3種類までのうち1つをえらんで作る（店をタップしてえらぶ）', 390, 94, { size: 15, bold: false, color: '#c9c0da', maxW: W - 390 - 300 });
    const pend = pendingStock(st);
    ui.button(ctx, { x: W - 280, y: 70, w: 260, h: 48 }, pend ? `ぜんぶ受け取る（${pend}個）` : '受け取る物は無い', () => {
      const got = collectAll(st);
      const names = Object.entries(got).map(([n, c]) => `${n}×${c}`);
      if (names.length) { game.sfx('get'); game.toast(`受け取った: ${names.slice(0, 4).join('、')}${names.length > 4 ? ' ほか' : ''}`, 3.5); }
      this.rows = productionList(st);
      game.save();
    }, { size: 18, fill: '#2b5b78', enabled: pend > 0, id: 'ぜんぶ受け取る' });
  }
}
