import { FULL, W } from '../screen.js';
// 仲間のうわさの掲示板。
import { CONFIG } from '../../data/config.js';
import { TRIALS } from '../../data/trials.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { ensureRumors, refreshRumors } from '../progress.js';
import { TIME_NAMES, timeOfDay, idkName, zukanEntry } from '../state.js';
import { drawItem, drawOrb, drawStars, drawIdk, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';
import { SHORT } from '../../data/text.js';

const H = CONFIG.screen.h;

export class RumorScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.selected = null;
    ensureRumors(game.state);
    game.state.rumorsNew = false;
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#3a2f28';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    // 掲示板の板
    panel(ctx, { x: 30, y: 76, w: W - 60, h: 540 }, { fill: '#8a6a48', stroke: '#4a3424', radius: 10 });
    drawHeader(ctx, game, SHORT.rumorBoard);
    text(ctx, `いまは${TIME_NAMES[timeOfDay()]}`, 760, 31, { size: 18, color: '#c9c0da', bold: false });

    const rumors = st.rumors;
    rumors.forEach((r, i) => {
      const cw = rumors.length > 3 ? 284 : 376; // 郵便局があると4件になる
      const card = { x: 60 + i * (cw + 16), y: 100, w: cw, h: 492 };
      ctx.save();
      ctx.translate(card.x + card.w / 2, card.y);
      ctx.rotate((i - 1) * 0.012);
      ctx.translate(-card.x - card.w / 2, -card.y);
      panel(ctx, card, { fill: '#f1e8d0', stroke: '#b0a080', radius: 4 });
      ctx.fillStyle = '#c0443a';
      ctx.beginPath();
      ctx.arc(card.x + card.w / 2, card.y + 14, 9, 0, Math.PI * 2);
      ctx.fill();
      const seen = zukanEntry(st, r.idkId).seen;
      const y = IDK_BY_ID[r.idkId];
      ctx.fillStyle = '#4a4058';
      ctx.beginPath();
      ctx.arc(card.x + card.w / 2, card.y + 90, 62, 0, Math.PI * 2);
      ctx.fill();
      drawIdk(ctx, { id: y.id, name: y.name, color: y.color, x: card.x + card.w / 2, y: card.y + 90, r: 46, facing: -1, silhouette: !seen });
      text(ctx, seen ? `${y.name} のうわさ` : '正体不明のうわさ', card.x + card.w / 2, card.y + 160, { size: 22, align: 'center', color: '#3a2a20' });
      wrapText(ctx, r.text, card.x + 22, card.y + 200, card.w - 44, 28, { size: 18, color: '#3a2a20' });
      const ly = card.y + 322;
      text(ctx, '信憑度', card.x + 22, ly, { size: 18, color: '#5a4a38' });
      drawStars(ctx, r.cred, 3, card.x + 110, ly, 20, '#c08a1a');
      text(ctx, '危険度', card.x + 22, ly + 34, { size: 18, color: '#5a4a38' });
      drawStars(ctx, r.danger, 5, card.x + 110, ly + 34, 20, '#c0443a');
      text(ctx, '報酬', card.x + 22, ly + 68, { size: 18, color: '#5a4a38' });
      drawOrb(ctx, card.x + 122, ly + 67, 10);
      text(ctx, `${r.orbs}`, card.x + 140, ly + 68, { size: 20, color: '#2a5a80' });
      ctx.restore();
      ui.button(ctx, { x: card.x + 48, y: card.y + 414, w: card.w - 96, h: 60 }, 'この噂を調べる', () => { this.selected = r; }, { size: 22, fill: '#b0503f', id: `噂${i}` });
    });
    if (rumors.length < 3) {
      text(ctx, '調査が進むと、うわさが増えていきます', 60 + rumors.length * 392 + 188, 340, { size: 18, align: 'center', color: '#d8c8a8', bold: false, maxW: 360 });
    }

    text(ctx, '信憑度が低いうわさは、ガセ（何も出ない・人間の待ち伏せ）のことがある。そのかわり報酬は多め', 60, 650, { size: 17, color: '#d8c8a8', bold: false });
    const cost = CONFIG.rumor.refreshCost;
    ui.button(ctx, { x: 880, y: 630, w: 360, h: 60 }, `噂を集めなおす（霊玉${cost}）`, () => {
      st.orbs -= cost;
      refreshRumors(st);
      st.rumorsNew = false;
      game.save();
    }, { size: 20, enabled: st.orbs >= cost, id: '噂を集めなおす' });

    if (this.selected) this.drawDetail(ctx, this.selected);
  }

  // 出発前の確認
  drawDetail(ctx, r) {
    const game = this.game;
    const st = game.state;
    game.tip('item'); // はじめての「道具」の説明
    ui.block(ctx);
    const p = { x: 190, y: 70, w: 900, h: 590 };
    panel(ctx, p, { fill: '#2a2438' });
    const z = zukanEntry(st, r.idkId);
    const y = IDK_BY_ID[r.idkId];
    text(ctx, z.seen ? `${y.name} のうわさを調べに行く` : '正体不明のうわさを調べに行く', W / 2, p.y + 40, { size: 28, align: 'center' });
    text(ctx, `現場: ${TRIALS[r.idkId].site.name}`, W / 2, p.y + 78, { size: 20, align: 'center', color: '#c9c0da', bold: false });

    text(ctx, 'わかっているルール', p.x + 40, p.y + 125, { size: 20, color: '#ffd35c' });
    TRIALS[r.idkId].rules.forEach((rule, i) => {
      const yy = p.y + 162 + i * 34;
      text(ctx, RULE_KIND_NAMES[rule.kind], p.x + 40, yy, { size: 18, color: '#9fe0ff' });
      text(ctx, z.rules[i] ? rule.text : '？？？（現場を調べるとわかる）', p.x + 120, yy, { size: 18, bold: false, maxW: p.w - 170 });
    });

    text(ctx, '出撃する仲間', p.x + 40, p.y + 290, { size: 20, color: '#ffd35c' });
    st.party.forEach((id, i) => {
      const d = IDK_BY_ID[id];
      drawIdk(ctx, { id, form: st.idk[id].form, name: idkName(st, id), color: d.color, x: p.x + 80 + i * 84, y: p.y + 350, r: 32 });
    });
    text(ctx, '朧車に積む道具', p.x + 500, p.y + 290, { size: 20, color: '#ffd35c' });
    const tools = st.loadout.filter((id) => (st.items[id] || 0) > 0);
    tools.forEach((id, i) => {
      drawItem(ctx, id, p.x + 536 + i * 120, p.y + 345, 28);
      text(ctx, `${ITEM_BY_ID[id].name}`, p.x + 536 + i * 120, p.y + 390, { size: 14, align: 'center', bold: false, maxW: 110 });
      text(ctx, `×${Math.min(st.items[id], CONFIG.rules.itemCarry)}`, p.x + 536 + i * 120, p.y + 410, { size: 14, align: 'center', color: '#c9c0da', bold: false });
    });
    if (!tools.length) text(ctx, '（なにも積んでいない）', p.x + 500, p.y + 345, { size: 18, color: '#c9c0da', bold: false });

    ui.button(ctx, { x: p.x + 40, y: p.y + 480, w: 250, h: 74 }, 'やめる', () => { this.selected = null; }, { size: 24 });
    ui.button(ctx, { x: p.x + 325, y: p.y + 480, w: 250, h: 74 }, '編成を変える', () => game.go('formation', { returnTo: 'rumor' }), { size: 24, fill: '#5a4a80' });
    ui.button(ctx, { x: p.x + 610, y: p.y + 480, w: 250, h: 74 }, '出発', () => game.go('investigate', { rumor: r }), { size: 28, fill: '#b0503f' });
  }
}
