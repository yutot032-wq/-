// 育成: 霊玉でレベルを上げる、好物をあげる、形態変化。
import { CONFIG, levelCost } from '../../data/config.js';
import { YOKAI_BY_ID } from '../../data/yokai.js';
import { ITEM_BY_ID, EVIDENCE_BY_ID } from '../../data/items.js';
import { addEvidence, addItem, formCheck, formDef, ownedIds, unitDef, yokaiName } from '../state.js';
import { drawBadge, drawItem, drawRoleLabel, drawYokai, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const G = CONFIG.growth;

export class TrainingScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.focus = game.state.party[0];
    this.flash = 0; // 形態変化の演出
  }
  update(dt) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
  }
  levelUp(id) {
    const st = this.game.state;
    const o = st.yokai[id];
    const cost = levelCost(o.level);
    if (o.level >= G.maxLevel || st.orbs < cost) return;
    st.orbs -= cost;
    o.level++;
    this.game.sfx('ok');
    this.game.save();
  }
  feed(id) {
    const st = this.game.state;
    const o = st.yokai[id];
    const food = YOKAI_BY_ID[id].food;
    if (o.level >= G.maxLevel || (st.items[food] || 0) < G.foodPerLevel) return;
    addItem(st, food, -G.foodPerLevel);
    o.level++;
    this.game.toast(`${yokaiName(st, id)}は ${ITEM_BY_ID[food].name} に大よろこび。レベルが上がった！`);
    this.game.sfx('get');
    this.game.save();
  }
  changeForm(id) {
    const st = this.game.state;
    const chk = formCheck(st, id);
    if (!chk.ok) return;
    const def = YOKAI_BY_ID[id];
    const o = st.yokai[id];
    if (chk.next === 3) {
      const req = def.forms[2].require;
      for (const [ev, n] of Object.entries(req.evidence)) addEvidence(st, ev, -n);
      addItem(st, def.food, -req.food);
    }
    o.form = chk.next;
    this.flash = 1.6;
    this.game.toast(`${def.name}が「${formDef(def, o.form).name}」になった！`);
    this.game.sfx('win');
    this.game.save();
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(0, 0, W, H);
    drawHeader(ctx, game, '育成');

    // 仲間の一覧
    const ids = ownedIds(st);
    ids.forEach((id, i) => {
      const d = YOKAI_BY_ID[id];
      const o = st.yokai[id];
      const r = { x: 24 + (i % 2) * 200, y: 76 + Math.floor(i / 2) * 126, w: 190, h: 116 };
      panel(ctx, r, { fill: this.focus === id ? '#463c60' : '#2a2438', stroke: this.focus === id ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      drawYokai(ctx, { id, form: o.form, name: yokaiName(st, id), color: d.color, x: r.x + 50, y: r.y + 52, r: 34 });
      text(ctx, d.name, r.x + 96, r.y + 36, { size: 16, maxW: r.w - 100 });
      text(ctx, `Lv${o.level}`, r.x + 96, r.y + 66, { size: 20, color: '#9fe0ff' });
      if (o.count > 1) text(ctx, `×${o.count}`, r.x + 96, r.y + 94, { size: 15, color: '#c9c0da', bold: false });
      if (formCheck(st, id).ok) drawBadge(ctx, r.x + r.w - 8, r.y + 8);
      ui.hit(r, () => { this.focus = id; }, `育成:${id}`);
    });

    const id = this.focus;
    if (!id || !st.yokai[id]) return;
    const def = YOKAI_BY_ID[id];
    const o = st.yokai[id];
    const u = unitDef(st, id);
    const p = { x: 440, y: 76, w: 816, h: 628 };
    panel(ctx, p, { fill: 'rgba(15,10,25,0.6)' });
    const big = 84 * (this.flash > 0 ? 1 + Math.sin(this.flash * 12) * 0.08 : 1);
    drawYokai(ctx, { id, form: o.form, name: u.name, color: def.color, x: p.x + 130, y: p.y + 140 + Math.sin(this.t * 2) * 4, r: big });
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,180,${Math.min(0.8, this.flash)})`;
      ctx.beginPath();
      ctx.arc(p.x + 130, p.y + 140, 130 * (1.6 - this.flash), 0, Math.PI * 2);
      ctx.fill();
    }
    text(ctx, u.name, p.x + 260, p.y + 44, { size: 30, maxW: 530 });
    drawRoleLabel(ctx, def.role, p.x + 260, p.y + 84, 18);
    text(ctx, `第${o.form}形態${o.count > 1 ? `　重なり ${o.count}体（能力+${Math.round(G.dupBonus * Math.min(G.dupMax, o.count - 1) * 100)}%）` : ''}`, p.x + 380, p.y + 84, { size: 16, bold: false, color: '#c9c0da' });
    text(ctx, `レベル ${o.level} / ${G.maxLevel}`, p.x + 260, p.y + 126, { size: 26, color: '#9fe0ff' });
    text(ctx, `体力 ${u.hp}　攻撃 ${u.atk}`, p.x + 260, p.y + 166, { size: 22 });
    text(ctx, `霊力 ${u.cost}　再出撃 ${u.redeploy}秒　攻撃間隔 ${u.interval}秒`, p.x + 260, p.y + 198, { size: 17, bold: false, color: '#c9c0da' });
    wrapText(ctx, `固有能力: ${u.abilityText}`, p.x + 260, p.y + 232, 530, 24, { size: 17, color: '#ffd35c' });

    // レベルを上げる
    const cost = levelCost(o.level);
    const maxed = o.level >= G.maxLevel;
    ui.button(ctx, { x: p.x + 30, y: p.y + 290, w: 370, h: 72 }, maxed ? 'レベルは最大' : `レベルを上げる（霊玉${cost}）`, () => this.levelUp(id), { size: 22, fill: '#2b5b78', enabled: !maxed && st.orbs >= cost, id: 'レベルを上げる' });
    // 好物をあげる
    const food = ITEM_BY_ID[def.food];
    const have = st.items[def.food] || 0;
    ui.button(ctx, { x: p.x + 416, y: p.y + 290, w: 370, h: 72 }, `好物をあげる（${food.name}×${G.foodPerLevel}）`, () => this.feed(id), { size: 20, fill: '#5a6a3a', enabled: !maxed && have >= G.foodPerLevel, id: '好物をあげる' });
    drawItem(ctx, def.food, p.x + 440, p.y + 392, 16);
    text(ctx, `${food.name}: ${have}個　あげると霊玉なしでレベル+1（街の店で作れる）`, p.x + 464, p.y + 392, { size: 14, bold: false, color: '#c9c0da', maxW: 330 });

    // 形態変化
    const q = { x: p.x + 30, y: p.y + 420, w: p.w - 60, h: 186 };
    panel(ctx, q, { fill: '#2a2438' });
    const chk = formCheck(st, id);
    text(ctx, '形態変化', q.x + 20, q.y + 30, { size: 22, color: '#ffd35c' });
    if (o.form === 1) {
      text(ctx, `第2形態「${def.forms[1].name}」: レベル${G.form2Level}でなれる（体力・攻撃 ×${G.form2Mul}）`, q.x + 20, q.y + 70, { size: 18, bold: false, maxW: q.w - 40 });
    } else if (o.form === 2 && def.forms[2]) {
      const f3 = def.forms[2];
      text(ctx, `真の姿「${f3.name}」: ${f3.abilityText}`, q.x + 20, q.y + 66, { size: 17, bold: false, maxW: q.w - 40 });
      let x = q.x + 20;
      const need = (label, haveN, n, itemId) => {
        drawItem(ctx, itemId, x + 16, q.y + 108, 15);
        text(ctx, `${label} ${haveN}/${n}`, x + 38, q.y + 108, { size: 16, color: haveN >= n ? '#6fd08c' : '#ff9a8a' });
        x += 190;
      };
      text(ctx, `Lv ${o.level}/${G.form3Level}`, x, q.y + 108, { size: 16, color: o.level >= G.form3Level ? '#6fd08c' : '#ff9a8a' });
      x += 110;
      for (const [ev, n] of Object.entries(f3.require.evidence)) need(EVIDENCE_BY_ID[ev].name, st.evidence[ev] || 0, n, ev);
      need(food.name, have, f3.require.food, def.food);
    } else if (o.form === 2) {
      text(ctx, '真の姿は、まだ見つかっていない（公開後に追加予定）。', q.x + 20, q.y + 70, { size: 18, bold: false, color: '#c9c0da' });
    } else {
      text(ctx, 'これが真の姿。', q.x + 20, q.y + 70, { size: 18, bold: false });
    }
    if (chk.next) {
      ui.button(ctx, { x: q.x + q.w - 300, y: q.y + 122, w: 280, h: 54 }, chk.ok ? '形態変化する！' : chk.reason, () => this.changeForm(id), { size: chk.ok ? 22 : 15, fill: '#b0503f', enabled: chk.ok, id: '形態変化' });
    }
    // 持っている証拠
    text(ctx, '持っている証拠: ' + (Object.entries(st.evidence).filter(([, n]) => n > 0).map(([ev, n]) => `${EVIDENCE_BY_ID[ev].name}×${n}`).join('　') || 'なし'), q.x + 20, q.y + 150, { size: 14, bold: false, color: '#c9c0da', maxW: q.w - 340 });
  }
}
