import { FULL, W } from '../screen.js';
// 育成: 霊玉でレベルを上げる、好物をあげる、形態の解放、朧車の強化。
import { shopOfItem } from '../../data/buildings.js';
import { CONFIG, levelCost } from '../../data/config.js';
import { STAGE_BY_ID } from '../../data/stages.js';
import { foodOf } from '../townLogic.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID, EVIDENCE_BY_ID } from '../../data/items.js';
import { SHORT, fill } from '../../data/text.js';
import { shinyShort, spareKinds, toggleShiny, mark, addEvidence, addItem, buildUnit, carInfo, evolve, formCheck, formDef, nextCar, ownedIds, spareCount, unitDef, idkName } from '../state.js';
import { drawBadge, drawBar, drawItem, drawRoleLabel, drawIdk, panel, text, wrapText, tintPanel } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const H = CONFIG.screen.h;
const G = CONFIG.growth;
const EVO_TIME = 3; // 存在進化の演出の長さ（秒）

export class TrainingScene {
  constructor(game, { focus = null } = {}) {
    this.game = game;
    this.t = 0;
    this.focus = focus && game.state.idk[focus] ? focus : game.state.party[0];
    this.flash = 0; // 形態変化の演出
    this.evo = null; // 存在進化の確認 { id, step }（2回押して決める）
    this.anim = null; // 存在進化の演出 { id, t }
  }
  update(dt) {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.anim && (this.anim.t += dt) >= EVO_TIME + 1.6) this.anim = null;
  }
  levelUp(id) {
    const st = this.game.state;
    const o = st.idk[id];
    const cost = levelCost(o.level);
    if (o.level >= G.maxLevel || st.orbs < cost) return;
    st.orbs -= cost;
    o.level++;
    mark(st, 'level');
    this.game.sfx('level_up');
    this.game.save();
  }
  feed(id) {
    const st = this.game.state;
    const o = st.idk[id];
    const food = foodOf(st, id);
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
    if (chk.next === 4 && def.forms[3].evolveBy) { this.doEvolve(id); return; } // 特別ステージで進化するIDKは、何も失わないので確認なし
    if (chk.next === 4) { this.evo = { id, step: 1 }; this.game.sfx('tap'); return; } // 存在進化は取り消せないので、確認を2回はさむ
    if (chk.next === 3) {
      const req = def.forms[2].require;
      for (const [ev, n] of Object.entries(req.evidence)) addEvidence(st, ev, -n);
      addItem(st, foodOf(st, id), -req.food);
    }
    o.form = chk.next;
    this.flash = 1.6;
    this.game.toast(fill(o.form >= 3 ? SHORT.form3 : SHORT.form2, { name: def.name })); // 形態変化の文（data/text.js）
    this.game.sfx('level_up');
    this.game.save();
  }
  // 存在進化を実行する（素材の仲間が消え、本人が第4形態になる）
  doEvolve(id) {
    const st = this.game.state;
    this.evo = null;
    if (!evolve(st, id, true)) return; // 色違いを素材にするときは、ここへ来る前に確認を1回多く出している
    this.anim = { id, t: 0 };
    this.game.sfx('level_up');
    this.game.save();
  }
  draw(ctx) {
    this.drawMain(ctx);
    if (this.evo) this.drawEvoConfirm(ctx);
    if (this.anim) this.drawEvoAnim(ctx);
  }
  // 確認の窓: 残るIDKと、いなくなる数をはっきり出す。1回目「進化させる」→ 2回目「本当に進化させる」
  drawEvoConfirm(ctx) {
    const game = this.game;
    const st = game.state;
    const { id, step } = this.evo;
    const def = IDK_BY_ID[id];
    const o = st.idk[id];
    const now = unitDef(st, id);
    const after = buildUnit(id, { ...o, form: 4, count: o.count - G.form4Need });
    ui.block(ctx, 0.82);
    const r = { x: W / 2 - 400, y: 96, w: 800, h: 540 };
    panel(ctx, r, { fill: '#2a2438', stroke: '#ffd35c' });
    text(ctx, '存在進化', W / 2, r.y + 40, { size: 30, align: 'center', color: '#ffd35c' });
    // 残るIDK
    const a = { x: r.x + 30, y: r.y + 76, w: 360, h: 250 };
    panel(ctx, a, { fill: '#1f2f26', stroke: '#6fd08c' });
    text(ctx, '残るIDK（進化する）', a.x + a.w / 2, a.y + 26, { size: 20, align: 'center', color: '#6fd08c' });
    drawIdk(ctx, { id, form: o.form, shiny: !!o.shinyOn, name: now.name, color: def.color, x: a.x + 84, y: a.y + 120, r: 56 });
    text(ctx, '→', a.x + 180, a.y + 120, { size: 34, align: 'center', color: '#ffd35c' });
    drawIdk(ctx, { id, form: 4, name: after.name, color: def.color, x: a.x + 276, y: a.y + 120, r: 56, silhouette: true });
    text(ctx, `${now.name}　Lv${o.level}`, a.x + a.w / 2, a.y + 204, { size: 18, align: 'center', maxW: a.w - 20 });
    text(ctx, 'レベル・家・店・編成はそのまま', a.x + a.w / 2, a.y + 230, { size: 14, align: 'center', bold: false, color: '#c9c0da' });
    // いなくなる数
    const b = { x: r.x + 410, y: r.y + 76, w: 360, h: 250 };
    panel(ctx, b, { fill: '#3a2226', stroke: '#ff9a8a' });
    text(ctx, 'いなくなる仲間（素材）', b.x + b.w / 2, b.y + 26, { size: 20, align: 'center', color: '#ff9a8a' });
    for (let i = 0; i < G.form4Need; i++) drawIdk(ctx, { id, form: 1, name: def.name, color: def.color, x: b.x + 36 + (i % 10) * 32, y: b.y + 76 + Math.floor(i / 10) * 44, r: 15, silhouette: true });
    text(ctx, `${def.name} ×${G.form4Need}体`, b.x + b.w / 2, b.y + 170, { size: 26, align: 'center', color: '#ffb0a0' });
    text(ctx, `同じ仲間の数: ${spareCount(o)}体 → ${spareCount(o) - G.form4Need}体`, b.x + b.w / 2, b.y + 204, { size: 16, align: 'center', bold: false });
    text(ctx, '家や店にいるのは残る本人だけ（素材は街にいない）', b.x + b.w / 2, b.y + 230, { size: 13, align: 'center', bold: false, color: '#c9c0da', maxW: b.w - 16 });
    text(ctx, `体力 ${now.hp} → ${after.hp}　攻撃 ${now.atk} → ${after.atk}`, W / 2, r.y + 356, { size: 20, align: 'center', color: '#9fe0ff' });
    wrapText(ctx, `「${after.name}」: ${after.abilityText}`, W / 2, r.y + 388, r.w - 80, 24, { size: 17, align: 'center', color: '#ffd35c' });
    text(ctx, step === 1 ? '取り消しはできません。' : 'もう一度押すと、進化します。取り消しはできません。', W / 2, r.y + 446, { size: 17, align: 'center', color: step === 1 ? '#c9c0da' : '#ff9a8a' });
    // 色違いを素材にしないと足りないとき: 自動では選ばないので、確認を1回多く出す
    const short = shinyShort(o);
    if (short > 0) text(ctx, `ふつうの個体が足りないため、色違い★を${short}体、素材にします（色違いは${spareKinds(o).shiny}体 → ${spareKinds(o).shiny - short}体）`, W / 2, r.y + 424, { size: 15, align: 'center', color: '#ffd35c', maxW: r.w - 40 });
    if (step === 1) ui.button(ctx, { x: r.x + 90, y: r.y + 468, w: 300, h: 56 }, '進化させる', () => { this.evo.step = short > 0 ? 1.5 : 2; game.sfx('tap'); }, { size: 22, fill: '#8a6a2a', id: '進化させる' });
    else if (step === 1.5) ui.button(ctx, { x: r.x + 90, y: r.y + 468, w: 300, h: 56 }, `色違い★${short}体も素材にする`, () => { this.evo.step = 2; game.sfx('tap'); }, { size: 18, fill: '#8a4a2a', id: '色違いも素材にする' });
    else ui.button(ctx, { x: r.x + 90, y: r.y + 468, w: 300, h: 56 }, `本当に進化させる（${G.form4Need}体が消える）`, () => this.doEvolve(id), { size: 18, fill: '#b0503f', id: '本当に進化させる' });
    ui.button(ctx, { x: r.x + 410, y: r.y + 468, w: 300, h: 56 }, 'やめる', () => { this.evo = null; }, { size: 22, id: '進化をやめる' });
  }
  // 進化の演出（約3秒。タップで飛ばせる）: 暗くなり、20体の影が1体に集まり、金の輪が広がって新しい姿が現れる
  drawEvoAnim(ctx) {
    const st = this.game.state;
    const { id, t } = this.anim;
    const def = IDK_BY_ID[id];
    const name = formDef(def, 4).name;
    const cx = W / 2;
    const cy = 330;
    ctx.fillStyle = `rgba(6,4,14,${Math.min(0.94, t * 3)})`;
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => { if (this.anim.t < EVO_TIME) this.anim.t = EVO_TIME; else this.anim = null; }, '演出を飛ばす', true);
    const gather = Math.min(1, t / 1.6); // 影が集まる
    if (gather < 1) {
      const e = gather * gather;
      for (let i = 0; i < (def.forms[3].evolveBy ? 0 : G.form4Need); i++) { // 特別ステージで進化する仲間は、重ねる仲間がいない
        const ang = (i / G.form4Need) * Math.PI * 2 + t * 1.5;
        const d = (1 - e) * (300 + (i % 3) * 60);
        ctx.globalAlpha = 0.9;
        drawIdk(ctx, { id, form: 1, name: def.name, color: def.color, x: cx + Math.cos(ang) * d, y: cy + Math.sin(ang) * d * 0.6, r: 26 * (1 - e * 0.5), silhouette: true });
      }
      ctx.globalAlpha = 1;
      drawIdk(ctx, { id, form: 3, shiny: !!st.idk[id].shinyOn, name: def.name, color: def.color, x: cx, y: cy, r: 80 });
    } else {
      const k = Math.min(1, (t - 1.6) / 1.4); // 金の輪が広がる
      for (let i = 0; i < 3; i++) {
        const rr = (k * 620 + i * 70) * (1 - i * 0.15);
        ctx.strokeStyle = `rgba(255,211,92,${Math.max(0, 0.9 - k * 0.8)})`;
        ctx.lineWidth = 10 - i * 3;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 260);
      glow.addColorStop(0, `rgba(255,236,160,${0.75 * (1 - k * 0.6)})`);
      glow.addColorStop(1, 'rgba(255,236,160,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 260, cy - 260, 520, 520);
      if (k < 0.25) {
        ctx.fillStyle = `rgba(255,250,230,${1 - k * 4})`;
        ctx.fillRect(FULL.x, 0, FULL.w, H);
      }
      drawIdk(ctx, { id, form: 4, shiny: !!st.idk[id].shinyOn, name, color: def.color, x: cx, y: cy + Math.sin(t * 2) * 4, r: 60 + 40 * Math.min(1, k * 2) });
      if (k > 0.35) {
        text(ctx, name, cx, cy + 190, { size: 40, align: 'center', color: '#ffd35c', outline: true });
        text(ctx, fill(SHORT.form4, { name: def.name }), cx, cy + 240, { size: 24, align: 'center' });
      }
    }
    text(ctx, t < EVO_TIME ? 'タップで飛ばす' : 'タップでとじる', cx, H - 40, { size: 16, align: 'center', color: '#8f88a8', bold: false });
  }
  drawMain(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '育成');

    // 仲間の一覧
    const ids = ownedIds(st);
    // 仲間が増えたら、段の高さを詰めて画面に収める（15体で8段）
    // 16体を超えたら3列にする（25体で9段）
    const cols = ids.length > 16 ? 3 : 2;
    const colW = 400 / cols;
    const rowH = Math.min(104, Math.floor((590 - 72) / Math.ceil(ids.length / cols))); // 下の「朧車の強化」に重ならない高さまで
    const tight = rowH < 100;
    ids.forEach((id, i) => {
      const d = IDK_BY_ID[id];
      const o = st.idk[id];
      const r = { x: 24 + (i % cols) * colW, y: 72 + Math.floor(i / cols) * rowH, w: colW - 10, h: rowH - 6 };
      // 形態に応じて、キャラクターの色で染める（えらんでいる仲間は黄色のふち。第4形態は金色のふちなので、外側に白いふちを足す）
      tintPanel(ctx, r, { id, form: o.form, shiny: !!o.shinyOn, fill: this.focus === id ? '#463c60' : '#2a2438', stroke: this.focus === id ? '#ffd35c' : 'rgba(255,255,255,0.25)', t: this.t || 0 });
      if (o.form >= 4 && this.focus === id) panel(ctx, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, { fill: 'rgba(0,0,0,0)', stroke: '#ffffff', radius: 14 });
      const ir = Math.min(cols === 3 ? 22 : 30, r.h * (rowH < 52 ? 0.42 : 0.34));
      const tx = cols === 3 ? r.x + 54 : r.x + 88;
      drawIdk(ctx, { id, form: o.form, shiny: !!o.shinyOn, name: idkName(st, id), color: d.color, x: cols === 3 ? r.x + 28 : r.x + 46, y: r.y + r.h / 2, r: ir });
      if (rowH < 52) { // 35体ぶんの細い行: 名前と Lv を、つめて2行に
        text(ctx, d.name, tx - 8, r.y + r.h / 2 - 8, { size: 12, maxW: r.x + r.w - tx + 4, outline: o.form >= 3 });
        text(ctx, `Lv${o.level}${o.count > 1 ? ` ×${o.count}` : ''}`, tx - 8, r.y + r.h / 2 + 8, { size: 12, color: o.form >= 3 ? '#d6f3ff' : '#9fe0ff', outline: o.form >= 3 });
      } else {
      text(ctx, d.name, tx, r.y + (tight ? 22 : 28), { size: cols === 3 ? 13 : 16, maxW: r.x + r.w - tx - 4, outline: o.form >= 3 });
      text(ctx, `Lv${o.level}`, tx, r.y + (tight ? 48 : 56), { size: cols === 3 ? 16 : tight ? 18 : 20, color: o.form >= 3 ? '#d6f3ff' : '#9fe0ff', outline: o.form >= 3 });
      if (o.count > 1) text(ctx, `×${o.count}`, tight ? r.x + r.w - 40 : tx, r.y + (tight ? 48 : 80), { size: 14, color: '#c9c0da', bold: false });
      }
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
    drawIdk(ctx, { id, form: o.form, shiny: !!o.shinyOn, name: u.name, color: def.color, x: p.x + 130, y: p.y + 140 + Math.sin(this.t * 2) * 4, r: big });
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,180,${Math.min(0.8, this.flash)})`;
      ctx.beginPath();
      ctx.arc(p.x + 130, p.y + 140, 130 * (1.6 - this.flash), 0, Math.PI * 2);
      ctx.fill();
    }
    // 存在進化までの進み具合（レベルと、あと何体）
    if (o.form < 4 && def.forms[3]) {
      const bx = p.x + 30;
      const need = Math.max(0, G.form4Need - spareCount(o));
      const by = def.forms[3].evolveBy; // 特別ステージで進化するIDK
      const byDone = by && !!(st.invasion.special || {})[by.stage];
      text(ctx, o.form < 3 ? '存在進化まで（まず真の姿に）' : '存在進化まで', bx, p.y + 240, { size: 13, color: '#ffd35c' });
      text(ctx, `レベル ${Math.min(o.level, G.form4Level)} / ${G.form4Level}`, bx, p.y + 259, { size: 13, bold: false, color: o.level >= G.form4Level ? '#6fd08c' : '#f4efe6' });
      drawBar(ctx, bx + 104, p.y + 254, 110, 8, o.level / G.form4Level, '#6fc3e8');
      if (by) text(ctx, `「${STAGE_BY_ID[by.stage].name}」 ${byDone ? '落とした' : 'まだ'}`, bx, p.y + 277, { size: 13, bold: false, color: byDone ? '#6fd08c' : '#f4efe6', maxW: 216 });
      else text(ctx, need ? `同じ仲間 あと${need}体` : '同じ仲間 そろった', bx, p.y + 277, { size: 13, bold: false, color: need ? '#f4efe6' : '#6fd08c' });
      if (!by) drawBar(ctx, bx + 104, p.y + 272, 110, 8, spareCount(o) / G.form4Need, '#ffd35c');
    }
    text(ctx, u.name, p.x + 260, p.y + 44, { size: 30, maxW: 530 });
    drawRoleLabel(ctx, def.role, p.x + 260, p.y + 84, 18);
    text(ctx, `第${o.form}形態${o.form >= 4 ? `（存在進化）${def.forms[3].evolveBy ? '' : `　取り込んだ仲間のぶん 能力+${Math.round(G.dupBonus * G.dupMax * 100)}%`}` : o.count > 1 ? `　重なり ${o.count}体（能力+${Math.round(G.dupBonus * Math.min(G.dupMax, o.count - 1) * 100)}%）` : ''}`, p.x + 380, p.y + 84, { size: 16, bold: false, color: '#c9c0da' });
    text(ctx, `レベル ${o.level} / ${G.maxLevel}`, p.x + 260, p.y + 126, { size: 26, color: '#9fe0ff' });
    text(ctx, `体力 ${u.hp}　攻撃 ${u.atk}`, p.x + 260, p.y + 166, { size: 22 });
    text(ctx, `霊力 ${u.cost}　再出撃 ${u.redeploy}秒　攻撃間隔 ${u.interval}秒`, p.x + 260, p.y + 198, { size: 17, bold: false, color: '#c9c0da' });
    wrapText(ctx, `固有能力: ${u.abilityText}`, p.x + 260, p.y + 232, 530, 24, { size: 17, color: '#ffd35c' });

    // 色違いを持っていれば、本人の姿を切り替えられる（見た目だけ）
    if (o.shiny > 0) {
      const only = o.shinyOn && o.shiny >= (o.count || 1);
      ui.button(ctx, { x: p.x + 30, y: p.y + 20, w: 200, h: 34 }, o.shinyOn ? (only ? '色違い★の姿' : '色違い★の姿（切り替え）') : 'ふつうの姿（切り替え）', () => { if (toggleShiny(st, id)) { game.sfx('tap'); game.save(); } }, { size: 13, fill: o.shinyOn ? '#8a6a2a' : '#3d3552', enabled: !only, id: '色違いの切り替え' });
      text(ctx, `色違い★ ${o.shiny}体`, p.x + 236, p.y + 64, { size: 13, color: '#ffd35c' });
    }
    // レベルを上げる
    const cost = levelCost(o.level);
    const maxed = o.level >= G.maxLevel;
    ui.button(ctx, { x: p.x + 30, y: p.y + 290, w: 370, h: 72 }, maxed ? 'レベルは最大' : `レベルを上げる（霊玉${cost}）`, () => this.levelUp(id), { size: 22, fill: '#2b5b78', enabled: !maxed && st.orbs >= cost, id: 'レベルを上げる' });
    // 好物をあげる
    const foodId = foodOf(st, id); // ドッペルゲンガーは、同居人と同じ好物
    const food = ITEM_BY_ID[foodId];
    const have = st.items[foodId] || 0;
    ui.button(ctx, { x: p.x + 416, y: p.y + 290, w: 370, h: 72 }, `好物をあげる（${food.name}×${G.foodPerLevel}）`, () => this.feed(id), { size: 20, fill: '#5a6a3a', enabled: !maxed && have >= G.foodPerLevel, id: '好物をあげる' });
    drawItem(ctx, foodId, p.x + 440, p.y + 392, 16);
    text(ctx, `${food.name}: ${have}個　あげると霊玉なしでレベル+1（${shopOfItem(food.id) ? `街の${shopOfItem(food.id).name}で作れる` : '街の店で作れる'}）`, p.x + 464, p.y + 392, { size: 14, bold: false, color: '#c9c0da', maxW: 330 });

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
      text(ctx, `真の姿「${f3.name}」: ${f3.abilityText || def.abilityText}`, q.x + 20, q.y + 60, { size: 16, bold: false, maxW: q.w - 40 });
      const need = (label, haveN, n, itemId, x, y) => {
        drawItem(ctx, itemId, x + 14, y, 13);
        text(ctx, `${label} ${haveN}/${n}`, x + 32, y, { size: 14, color: haveN >= n ? '#6fd08c' : '#ff9a8a', maxW: 140 });
      };
      Object.entries(f3.require.evidence).forEach(([ev, n], i) => need(EVIDENCE_BY_ID[ev].name, st.evidence[ev] || 0, n, ev, q.x + 20 + i * 180, q.y + 96));
      text(ctx, `Lv ${o.level}/${G.form3Level}`, q.x + 20, q.y + 128, { size: 15, color: o.level >= G.form3Level ? '#6fd08c' : '#ff9a8a' });
      need(food.name, have, f3.require.food, foodId, q.x + 110, q.y + 128);
      text(ctx, '証拠は、調査・腕試し・侵攻（とくに研究所）で取り返せる', q.x + 20, q.y + 162, { size: 13, bold: false, color: '#c9c0da', maxW: q.w - 340 });
    } else if (o.form === 3 && def.forms[3]) {
      const f4 = def.forms[3];
      text(ctx, `存在進化「${f4.name}」: ${f4.abilityText}（体力・攻撃 ×${G.form4Mul}）`, q.x + 20, q.y + 60, { size: 16, bold: false, maxW: q.w - 40 });
      text(ctx, `Lv ${o.level}/${G.form4Level}`, q.x + 20, q.y + 96, { size: 16, color: o.level >= G.form4Level ? '#6fd08c' : '#ff9a8a' });
      const by = f4.evolveBy;
      const byDone = by && !!(st.invasion.special || {})[by.stage];
      if (by) {
        text(ctx, `特別ステージ「${STAGE_BY_ID[by.stage].name}」 ${byDone ? '落とした' : 'まだ落としていない'}（同じ仲間は要らない）`, q.x + 130, q.y + 96, { size: 16, color: byDone ? '#6fd08c' : '#ff9a8a', maxW: q.w - 160 });
        text(ctx, '特別ステージは、第5章を落とすと「人間を攻める」の地図に出る。何度でも挑める', q.x + 20, q.y + 132, { size: 13, bold: false, color: '#c9c0da', maxW: q.w - 340 });
      } else {
      text(ctx, `同じ仲間 ${spareCount(o)}/${G.form4Need}体（本人とは別に。進化で消える）`, q.x + 130, q.y + 96, { size: 16, color: spareCount(o) >= G.form4Need ? '#6fd08c' : '#ff9a8a', maxW: q.w - 160 });
      text(ctx, '同じ仲間は、腕試しでルール3つを守って勝つたびに1体増える', q.x + 20, q.y + 132, { size: 13, bold: false, color: '#c9c0da', maxW: q.w - 340 });
      }
    } else {
      text(ctx, o.form >= 4 ? `うわさではなくなった姿。${formDef(def, 4).look}。` : `これが真の姿。${def.forms[2].look}。`, q.x + 20, q.y + 66, { size: 18, bold: false, maxW: q.w - 40 });
    }
    if (chk.next) {
      ui.button(ctx, { x: q.x + q.w - 300, y: q.y + 122, w: 280, h: 54 }, chk.ok ? (chk.next === 4 ? '存在進化する' : '解放する！') : chk.reason, () => this.changeForm(id), { size: chk.ok ? 22 : 14, fill: '#b0503f', enabled: chk.ok, id: '形態変化' });
    }
  }
}
