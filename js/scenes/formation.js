import { FULL, W } from '../screen.js';
// 編成: 出撃するIDK（最大5体）と、朧車に積む道具（最大3種）。
import { CONFIG } from '../../data/config.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { ITEMS, ITEM_BY_ID } from '../../data/items.js';
import { unitDef, idkName } from '../state.js';
import { drawItem, drawRoleLabel, drawIdk, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const H = CONFIG.screen.h;

export class FormationScene {
  constructor(game, args = {}) {
    this.game = game;
    this.returnTo = args.returnTo || 'home';
    this.focus = game.state.party[0];
    this.focusItem = null;
  }
  update() {}
  toggleYokai(id) {
    const st = this.game.state;
    this.focus = id;
    this.focusItem = null;
    const i = st.party.indexOf(id);
    if (i >= 0) {
      if (st.party.length > 1) st.party.splice(i, 1);
      else this.game.toast('出撃する仲間は、最低1体は必要です');
    } else if (st.party.length < CONFIG.partyMax) st.party.push(id);
    else this.game.toast(`出撃できるのは${CONFIG.partyMax}体までです`);
    this.game.save();
  }
  toggleItem(id) {
    const st = this.game.state;
    this.focusItem = id;
    const i = st.loadout.indexOf(id);
    if (i >= 0) st.loadout.splice(i, 1);
    else if (st.loadout.length < CONFIG.loadoutMax) st.loadout.push(id);
    else this.game.toast(`積める道具は${CONFIG.loadoutMax}種類までです`);
    this.game.save();
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '編成', this.returnTo === 'home' ? {} : { back: { label: 'もどる', act: () => game.go(this.returnTo) } });

    // 出撃メンバー
    text(ctx, `出撃する仲間（${st.party.length}/${CONFIG.partyMax}）　先頭のIDKはホームに立ちます`, 30, 92, { size: 20, color: '#ffd35c' });
    for (let i = 0; i < CONFIG.partyMax; i++) {
      const r = { x: 30 + i * 150, y: 112, w: 140, h: 120 };
      const id = st.party[i];
      panel(ctx, r, { fill: id ? '#463c60' : '#2a2438' });
      if (id) {
        const d = IDK_BY_ID[id];
        drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: d.color, x: r.x + r.w / 2, y: r.y + 48, r: 34 });
        text(ctx, d.name, r.x + r.w / 2, r.y + 100, { size: 16, align: 'center', maxW: r.w - 8 });
        ui.hit(r, () => this.toggleYokai(id), `外す:${id}`);
      } else text(ctx, '空き', r.x + r.w / 2, r.y + r.h / 2, { size: 18, align: 'center', color: '#6a6480', bold: false });
    }

    // 仲間の一覧
    text(ctx, '仲間（タップで出撃に入れる／外す）', 30, 262, { size: 20, color: '#ffd35c' });
    IDKS.forEach((d, i) => {
      const many = IDKS.length > 16; // 25体は 9列×3段（16体までは 8列×2段）
      const r = many ? { x: 30 + (i % 9) * 84, y: 278 + Math.floor(i / 9) * 90, w: 80, h: 86 } : { x: 30 + (i % 8) * 95, y: 282 + Math.floor(i / 8) * 130, w: 89, h: 120 };
      const owned = st.idk[d.id];
      const inParty = st.party.includes(d.id);
      panel(ctx, r, { fill: inParty ? '#3d5048' : '#2a2438', stroke: this.focus === d.id ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      drawIdk(ctx, { id: d.id, form: owned ? owned.form : 1, shiny: !!(owned && owned.shinyOn), name: owned ? idkName(st, d.id) : d.name, color: d.color, x: r.x + r.w / 2, y: r.y + (many ? 42 : 52), r: many ? 21 : 27, silhouette: !owned });
      if (owned) {
        text(ctx, `Lv${owned.level}`, r.x + 7, r.y + 14, { size: 13, color: '#c9c0da' });
        drawRoleLabel(ctx, d.role, r.x + 20, r.y + (many ? 74 : 104), many ? 12 : 13);
        if (inParty) text(ctx, '出撃', r.x + r.w - 6, r.y + 14, { size: 13, align: 'right', color: '#6fd08c' });
        ui.hit(r, () => this.toggleYokai(d.id), `仲間:${d.id}`);
      } else text(ctx, '？？？', r.x + r.w / 2, r.y + (many ? 74 : 104), { size: many ? 13 : 15, align: 'center', color: '#6a6480' });
    });

    // 道具
    const tx = 800;
    text(ctx, `朧車に積む道具（${st.loadout.length}/${CONFIG.loadoutMax}種類）`, tx, 92, { size: 20, color: '#ffd35c' });
    text(ctx, `1回の戦闘で、1種類につき${CONFIG.rules.itemCarry}個まで使える`, tx, 120, { size: 15, color: '#c9c0da', bold: false });
    const tools = ITEMS.filter((it) => it.tool);
    tools.forEach((it, i) => {
      const r = { x: tx + (i % 3) * 150, y: 140 + Math.floor(i / 3) * 112, w: 140, h: 102 };
      const n = st.items[it.id] || 0;
      const on = st.loadout.includes(it.id);
      panel(ctx, r, { fill: on ? '#3d5048' : '#2a2438', stroke: this.focusItem === it.id ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      ctx.save();
      if (!n) ctx.globalAlpha = 0.4;
      drawItem(ctx, it.id, r.x + 38, r.y + 40, 24);
      text(ctx, `×${n}`, r.x + 76, r.y + 40, { size: 20 });
      text(ctx, it.name, r.x + r.w / 2, r.y + 84, { size: 15, align: 'center', maxW: r.w - 8 });
      ctx.restore();
      if (on) text(ctx, '積む', r.x + r.w - 8, r.y + 14, { size: 14, align: 'right', color: '#6fd08c' });
      ui.hit(r, () => this.toggleItem(it.id), `道具:${it.id}`);
    });

    // 説明
    const box = { x: 30, y: 552, w: W - 60, h: 150 };
    panel(ctx, box, { fill: 'rgba(15,10,25,0.8)' });
    if (this.focusItem) {
      const it = ITEM_BY_ID[this.focusItem];
      text(ctx, it.name, box.x + 24, box.y + 34, { size: 24 });
      text(ctx, it.desc, box.x + 24, box.y + 76, { size: 20, bold: false, maxW: box.w - 48 });
      text(ctx, '道具は街の店で作れる。相手に合わない道具は、使っても効果がない。', box.x + 24, box.y + 114, { size: 16, bold: false, color: '#c9c0da' });
    } else if (this.focus && st.idk[this.focus]) {
      const u = unitDef(st, this.focus);
      text(ctx, `${u.name}　Lv${u.level}`, box.x + 24, box.y + 34, { size: 24 });
      drawRoleLabel(ctx, u.role, box.x + 420, box.y + 34, 18);
      text(ctx, `霊力 ${u.cost}　体力 ${u.hp}　攻撃 ${u.atk}　再出撃 ${u.redeploy}秒`, box.x + 24, box.y + 74, { size: 20, bold: false });
      wrapText(ctx, `固有能力: ${u.abilityText}`, box.x + 24, box.y + 110, box.w - 48, 26, { size: 18, color: '#ffd35c' });
    }
  }
}
