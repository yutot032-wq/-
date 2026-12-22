import { FULL, W } from '../screen.js';
// 育成: 霊玉でレベルを上げる、好物をあげる、形態の解放、朧車の強化。
import { CONFIG, levelCost } from '../../data/config.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID, EVIDENCE_BY_ID } from '../../data/items.js';
import { SHORT, fill } from '../../data/text.js';
import { addEvidence, addItem, carInfo, formCheck, formDef, nextCar, ownedIds, unitDef, idkName } from '../state.js';
import { drawBadge, drawItem, drawRoleLabel, drawIdk, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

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
    const o = st.idk[id];
    const cost = levelCost(o.level);
    if (o.level >= G.maxLevel || st.orbs < cost) return;
    st.orbs -= cost;
    o.level++;
    this.game.sfx('level_up');
    this.game.save();
  }
  feed(id) {
    const st = this.game.state;
    const o = st.idk[id];
    const food = IDK_BY_ID[id].food;
    if (o.level >= G.maxLevel || (st.items[food] || 0) < G.foodPerLevel) return;
    addItem(st, food, -G.foodPerLevel);
    o.level++;
    this.game.toast(`${idkName(st, id)}は ${ITEM_BY_ID[food].name} に大よろこび。レベルが上がった！`);
    this.game.sfx('level_up');
    this.game.save();
  }
  changeForm(id) {
    const st = this.game.state;
    const chk = formCheck(st, id);
    if (!chk.ok) return;
    const def = IDK_BY_ID[id];
    const o = st.idk[id];
    if (chk.next === 3) {
      const req = def.forms[2].require;
      for (const [ev, n] of Object.entries(req.evidence)) addEvidence(st, ev, -n);
      addItem(st, def.food, -req.food);
    }
    o.form = chk.next;
    this.flash = 1.6;
    this.game.toast(fill(o.form >= 3 ? SHORT.form3 : SHORT.form2, { name: def.name })); // 形態変化の文（data/text.js）
    this.game.sfx('level_up');
    this.game.save();
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '育成');

    // 仲間の一覧
    const ids = ownedIds(st);
    // 仲間が増えたら、段の高さを詰めて画面に収める（15体で8段）
    const rowH = Math.min(104, Math.floor((650 - 72) / Math.ceil(ids.length / 2)));
    const tight = rowH < 100;
    ids.forEach((id, i) => {
      const d = IDK_BY_ID[id];
      const o = st.idk[id];
      const r = { x: 24 + (i % 2) * 200, y: 72 + Math.floor(i / 2) * rowH, w: 190, h: rowH - 6 };
      panel(ctx, r, { fill: this.focus === id ? '#463c60' : '#2a2438', stroke: this.focus === id ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      drawIdk(ctx, { id, form: o.form, name: idkName(st, id), color: d.color, x: r.x + 46, y: r.y + r.h / 2, r: Math.min(30, r.h * 0.34) });
      text(ctx, d.name, r.x + 88, r.y + (tight ? 22 : 28), { size: 16, maxW: r.w - 92 });
      text(ctx, `Lv${o.level}`, r.x + 88, r.y + (tight ? 48 : 56), { size: tight ? 18 : 20, color: '#9fe0ff' });
      if (o.count > 1) text(ctx, `×${o.count}`, tight ? r.x + 150 : r.x + 88, r.y + (tight ? 48 : 80), { size: 14, color: '#c9c0da', bold: false });
      if (formCheck(st, id).ok) drawBadge(ctx, r.x + r.w - 8, r.y + 8);
      ui.hit(r, () => { this.focus = id; }, `育成:${id}`);
    });

    // 朧車の強化（霊力の上限・回復、朧車の体力が伸びる）
    const cp = { x: 24, y: 596, w: 390, h: 108 };
    panel(ctx, cp, { fill: '#2a2438' });
    const car = carInfo(st);
    const nc = nextCar(st);
    text(ctx, `朧車 Lv${st.carLevel + 1}`, cp.x + 14, cp.y + 24, { size: 18, color: '#ffd35c' });
    text(ctx, `体力${car.hp}　霊力の上限${car.cap}　毎秒+${car.regen}`, cp.x + 14, cp.y + 50, { size: 14, bold: false, maxW: 362 });
    if (nc) {
      text(ctx, `次: 体力${nc.hp}・上限${nc.cap}・毎秒+${nc.regen}`, cp.x + 14, cp.y + 80, { size: 13, bold: false, color: '#c9c0da', maxW: 192 });
      ui.button(ctx, { x: cp.x + 216, y: cp.y + 62, w: 164, h: 40 }, `強化（霊玉${nc.cost}）`, () => {
        st.orbs -= nc.cost;
        st.carLevel++;
        game.toast(`朧車を強化した（霊力の上限 ${nc.cap}）`);
        game.sfx('ok');
        game.save();
      }, { size: 16, fill: '#2b5b78', enabled: st.orbs >= nc.cost, id: '朧車を強化' });
    } else text(ctx, 'これ以上は強化できない', cp.x + 14, cp.y + 80, { size: 14, bold: false, color: '#c9c0da' });

    const id = this.focus;
    if (!id || !st.idk[id]) return;
    const def = IDK_BY_ID[id];
    const o = st.idk[id];
    const u = unitDef(st, id);
    const p = { x: 440, y: 76, w: 816, h: 628 };
    panel(ctx, p, { fill: 'rgba(15,10,25,0.6)' });
    const big = 84 * (this.flash > 0 ? 1 + Math.sin(this.flash * 12) * 0.08 : 1);
    drawIdk(ctx, { id, form: o.form, name: u.name, color: def.color, x: p.x + 130, y: p.y + 140 + Math.sin(this.t * 2) * 4, r: big });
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

    // 形態の解放
    const q = { x: p.x + 30, y: p.y + 420, w: p.w - 60, h: 186 };
    panel(ctx, q, { fill: '#2a2438' });
    const chk = formCheck(st, id);
    text(ctx, '形態の解放', q.x + 20, q.y + 28, { size: 22, color: '#ffd35c' });
    if (o.form === 1) {
      text(ctx, `第2形態「${def.forms[1].name}」: レベル${G.form2Level}で解放（体力・攻撃 ×${G.form2Mul}。${def.forms[1].abilityText || '能力は変わらない'}）`, q.x + 20, q.y + 64, { size: 17, bold: false, maxW: q.w - 40 });
      text(ctx, def.forms[1].look, q.x + 20, q.y + 94, { size: 15, bold: false, color: '#c9c0da', maxW: q.w - 40 });
    } else if (o.form === 2) {
      const f3 = def.forms[2];
      text(ctx, `真の姿「${f3.name}」: ${f3.abilityText}`, q.x + 20, q.y + 60, { size: 16, bold: false, maxW: q.w - 40 });
      const need = (label, haveN, n, itemId, x, y) => {
        drawItem(ctx, itemId, x + 14, y, 13);
        text(ctx, `${label} ${haveN}/${n}`, x + 32, y, { size: 14, color: haveN >= n ? '#6fd08c' : '#ff9a8a', maxW: 140 });
      };
      Object.entries(f3.require.evidence).forEach(([ev, n], i) => need(EVIDENCE_BY_ID[ev].name, st.evidence[ev] || 0, n, ev, q.x + 20 + i * 180, q.y + 96));
      text(ctx, `Lv ${o.level}/${G.form3Level}`, q.x + 20, q.y + 128, { size: 15, color: o.level >= G.form3Level ? '#6fd08c' : '#ff9a8a' });
      need(food.name, have, f3.require.food, def.food, q.x + 110, q.y + 128);
      text(ctx, '証拠は、調査・腕試し・侵攻（とくに研究所）で取り返せる', q.x + 20, q.y + 162, { size: 13, bold: false, color: '#c9c0da', maxW: q.w - 340 });
    } else {
      text(ctx, `これが真の姿。${def.forms[2].look}。`, q.x + 20, q.y + 66, { size: 18, bold: false, maxW: q.w - 40 });
    }
    if (chk.next) {
      ui.button(ctx, { x: q.x + q.w - 300, y: q.y + 122, w: 280, h: 54 }, chk.ok ? '解放する！' : chk.reason, () => this.changeForm(id), { size: chk.ok ? 22 : 14, fill: '#b0503f', enabled: chk.ok, id: '形態変化' });
    }
  }
}
