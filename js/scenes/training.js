import { EDGE, FULL, W } from '../screen.js';
// 育成: 霊玉でレベルを上げる、好物をあげる、形態の解放、朧車の強化。
// 画面の作り: 左に選んだIDKの大きな絵（画面の高さの6割以上）と形態の小さな絵、右に名前や数値とボタン、下に仲間の一覧（横に動かせる帯）。
import { shopOfItem } from '../../data/buildings.js';
import { CONFIG, levelCost } from '../../data/config.js';
import { STAGE_BY_ID } from '../../data/stages.js';
import { foodOf } from '../townLogic.js';
import { IDK_BY_ID, ROLES } from '../../data/idk.js';
import { LINEAGES } from '../../data/hints.js';
import { ROLE_ORDER, SORTS, SORT_NAMES, TIDY } from '../../data/tidyText.js';
import { cycle, favs, listView, sortedOwned, toggleFav } from '../party.js';
import { ITEM_BY_ID, EVIDENCE_BY_ID } from '../../data/items.js';
import { SHORT, fill } from '../../data/text.js';
import { shinyShort, spareKinds, toggleShiny, mark, addEvidence, addItem, buildUnit, carInfo, carTotal, evolve, formCheck, formDef, nextCar, spareCount, unitDef, idkName } from '../state.js';
import { drawBadge, drawBar, drawItem, drawRoleLabel, drawIdk, panel, text, wrapText, tintPanel } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const H = CONFIG.screen.h;
const G = CONFIG.growth;
const EVO_TIME = 3; // 存在進化の演出の長さ（秒）
const BIG_R = 168; // 大きな絵の半径（絵の高さは 2.6 倍 ＝ 437。画面の高さ 720 の 6割 ＝ 432 以上）
const PIC = { x: 16, y: 64, w: 640, h: 440 }; // 大きな絵の枠
const INFO = { x: 666, y: 64, w: 598, h: 534 }; // 名前・数値・ボタンの枠
const SLOT_W = 92; // 下の帯の、1枠の幅
const SLOT_GAP = 6;
const CTRL_W = 180; // 下の帯の左にある、並べ替え・絞り込みのボタンの幅

// 横に広い絵（data/idk.js の wide）は、幅 maxW に収まる大きさまで。ふつうの絵は r のまま
function fitR(def, r, maxW) {
  const wf = def.crowd ? 1.35 : Number(def.wide) || 1; // 何人も並んだ絵は、切りつめて描かれるので、そこまで広くない
  return Math.min(r, maxW / (2.6 * wf));
}
// 足りているものの印（緑の丸にチェック）。まだのものは、灰色の輪
function drawMark(ctx, x, y, done) {
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  if (done) {
    ctx.fillStyle = '#3f9a5c';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - 4.5, y);
    ctx.lineTo(x - 1, y + 3.5);
    ctx.lineTo(x + 5, y - 3.5);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#7a7390';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
// 画面いっぱいに、IDKの絵を大きく出す（育成・編成・図鑑で使う）。どこを押しても閉じる
export function drawBigIdk(ctx, { id, form = 1, shiny = false, silhouette = false, title = '', sub = '', t = 0 }, onClose) {
  const def = IDK_BY_ID[id];
  ui.block(ctx, 0.92);
  const r = fitR(def, 230, W - 80); // 絵の高さ 598（画面の高さの 8割）
  const foot = 648;
  drawIdk(ctx, { id, form, shiny, silhouette, wide: true, name: title, color: def.color, x: W / 2, y: foot - r * 1.3 + Math.sin(t * 2) * 3, r });
  if (title) text(ctx, title, W / 2, 678, { size: 26, align: 'center', outline: true, maxW: W - 420 });
  if (sub) text(ctx, sub, W / 2, 704, { size: 15, align: 'center', color: '#c9c0da', bold: false, maxW: W - 420 });
  text(ctx, 'タップでとじる', EDGE.r - 24, 30, { size: 16, align: 'right', color: '#8f88a8', bold: false });
  ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, onClose, '大きい絵をとじる', true);
}

export class TrainingScene {
  constructor(game, { focus = null } = {}) {
    this.game = game;
    this.t = 0;
    this.focus = focus && game.state.idk[focus] ? focus : game.state.party[0];
    this.flash = 0; // 形態変化の演出
    this.evo = null; // 存在進化の確認 { id, step }（2回押して決める）
    this.anim = null; // 存在進化の演出 { id, t }
    this.view = null; // 大きな絵で下見している形態（null なら、いまの形態）
    this.zoom = false; // 絵を画面いっぱいに見ているか
    this.car = false; // 朧車の強化の窓を開いているか
    this.units = false; // 同じ種類の内わけの窓を開いているか
    this.listN = 0; // 帯に出ている仲間の数（絞り込みで変わる）
    this.scroll = 0; // 下の帯を、横にどれだけ動かしたか
    this.stripW = W; // 帯の幅（描くときに決まる）
    this.show = this.focus; // この仲間が帯の中に見える所まで、帯を動かす
    this.draggable = true; // 帯を指で横に動かせるように（タップは、指を離したとき）
  }
  // 仲間をえらぶ（下見はやめて、いまの形態の絵にもどす）
  pick(id) {
    this.focus = id;
    this.view = null;
    this.flash = 0;
    this.show = id;
  }
  maxScroll() {
    const n = this.listN || sortedOwned(this.game.state).length;
    return Math.max(0, n * (SLOT_W + SLOT_GAP) + SLOT_GAP - this.stripW);
  }
  // 帯を横に動かす（指で引く・マウスのホイール）
  onDrag(dx, dy) {
    if (this.evo || this.anim || this.car || this.zoom || this.units) return;
    if (Math.abs(dx) < Math.abs(dy)) return;
    this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll - dx));
  }
  onZoom(f) {
    if (this.evo || this.anim || this.car || this.zoom || this.units || Math.abs(f - 1) < 0.05) return;
    this.scroll = Math.max(0, Math.min(this.maxScroll(), this.scroll + (f > 1 ? -1 : 1) * (SLOT_W + SLOT_GAP) * 2));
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
    this.view = null;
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
    this.view = null;
    this.anim = { id, t: 0 };
    this.game.sfx('level_up');
    this.game.save();
  }
  draw(ctx) {
    this.drawMain(ctx);
    if (this.car) this.drawCar(ctx);
    if (this.units) this.drawUnits(ctx);
    if (this.zoom) this.drawZoom(ctx);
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
  // 次の形態までに必要なもの（足りているものには done）
  needs(id) {
    const st = this.game.state;
    const def = IDK_BY_ID[id];
    const o = st.idk[id];
    const lv = (n) => ({ label: `レベル ${Math.min(o.level, n)}/${n}`, done: o.level >= n });
    if (o.form === 1) return [lv(G.form2Level)];
    if (o.form === 2) {
      const req = def.forms[2].require;
      const foodId = foodOf(st, id);
      const have = st.items[foodId] || 0;
      return [
        lv(G.form3Level),
        ...Object.entries(req.evidence).map(([ev, n]) => ({ label: `${EVIDENCE_BY_ID[ev].name} ${st.evidence[ev] || 0}/${n}`, item: ev, done: (st.evidence[ev] || 0) >= n })),
        { label: `${ITEM_BY_ID[foodId].name} ${have}/${req.food}`, item: foodId, done: have >= req.food },
      ];
    }
    if (o.form === 3 && def.forms[3]) {
      const by = def.forms[3].evolveBy; // 特別ステージで進化するIDK
      if (by) {
        const done = !!(st.invasion.special || {})[by.stage];
        return [lv(G.form4Level), { label: `特別ステージ「${STAGE_BY_ID[by.stage].name}」 ${done ? '落とした' : 'まだ落としていない'}`, done }];
      }
      return [lv(G.form4Level), { label: `同じ仲間 ${spareCount(o)}/${G.form4Need}体（進化で消える）`, done: spareCount(o) >= G.form4Need }];
    }
    return [];
  }
  // 朧車の強化の窓（霊力の上限・回復、朧車の体力が伸びる）
  drawCar(ctx) {
    const game = this.game;
    const st = game.state;
    ui.block(ctx, 0.8);
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => { this.car = false; }, '');
    const cp = { x: W / 2 - 300, y: 200, w: 600, h: 300 };
    panel(ctx, cp, { fill: '#2a2438', stroke: '#6fc3e8' });
    ui.hit(cp, () => {}, '');
    const car = carInfo(st);
    const nc = nextCar(st);
    text(ctx, `朧車の強化　Lv${st.carLevel + 1}`, cp.x + 30, cp.y + 44, { size: 28, color: '#ffd35c' });
    text(ctx, `いま: 体力${car.hp}　霊力の上限${car.cap}　毎秒+${car.regen}`, cp.x + 30, cp.y + 100, { size: 20, bold: false, maxW: cp.w - 60 });
    if (nc) {
      text(ctx, `次　: 体力${nc.hp}　霊力の上限${nc.cap}　毎秒+${nc.regen}`, cp.x + 30, cp.y + 140, { size: 20, color: '#9fe0ff', maxW: cp.w - 60 });
      ui.button(ctx, { x: cp.x + 30, y: cp.y + 208, w: 320, h: 62 }, `強化（霊玉${nc.cost}）`, () => {
        st.orbs -= nc.cost;
        st.carLevel++;
        game.toast(`朧車を強化した（霊力の上限 ${nc.cap}）`);
        game.sfx('ok');
        game.save();
      }, { size: 22, fill: '#2b5b78', enabled: st.orbs >= nc.cost, id: '朧車を強化' });
    } else text(ctx, 'これ以上は強化できない', cp.x + 30, cp.y + 140, { size: 20, bold: false, color: '#c9c0da' });
    ui.button(ctx, { x: cp.x + cp.w - 220, y: cp.y + 208, w: 190, h: 62 }, 'とじる', () => { this.car = false; }, { size: 22, id: '朧車をとじる' });
  }
  // 同じ種類の内わけの窓: 1枠にまとめた仲間を、1体ずつ見る（本人と、重なり＝素材。色違いが何体いるか）
  drawUnits(ctx) {
    const st = this.game.state;
    const id = this.focus;
    const o = st.idk[id];
    if (!o || !(o.count > 1)) { this.units = false; return; }
    const def = IDK_BY_ID[id];
    const put = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
    ui.block(ctx, 0.8);
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => { this.units = false; }, '');
    const r = { x: W / 2 - 360, y: 130, w: 720, h: 460 };
    panel(ctx, r, { fill: '#2a2438', stroke: '#ffd35c' });
    ui.hit(r, () => {}, '');
    text(ctx, put(TIDY.unitsTitle, { name: def.name, n: o.count }), r.x + 28, r.y + 38, { size: 24, color: '#ffd35c', maxW: r.w - 56 });
    // 本人
    const a = { x: r.x + 24, y: r.y + 70, w: 230, h: 300 };
    panel(ctx, a, { fill: '#1f2f26', stroke: '#6fd08c' });
    text(ctx, TIDY.unitsMain, a.x + a.w / 2, a.y + 22, { size: 14, align: 'center', color: '#6fd08c', maxW: a.w - 12 });
    drawIdk(ctx, { id, form: o.form, shiny: !!o.shinyOn, name: idkName(st, id), color: def.color, x: a.x + a.w / 2, y: a.y + 130, r: 62 });
    text(ctx, idkName(st, id), a.x + a.w / 2, a.y + 232, { size: 18, align: 'center', maxW: a.w - 16 });
    text(ctx, `Lv${o.level}　${o.form >= 4 ? '存在進化' : o.form === 3 ? '真の姿' : `第${o.form}形態`}`, a.x + a.w / 2, a.y + 258, { size: 15, align: 'center', color: '#9fe0ff' });
    text(ctx, o.shinyOn ? '色違い★の姿' : 'ふつうの姿', a.x + a.w / 2, a.y + 281, { size: 13, align: 'center', color: o.shinyOn ? '#ffd35c' : '#c9c0da', bold: false });
    // 重なり（素材）: 1体ずつ、小さな絵で（色違いは色違いの姿）。多いときは30体まで
    const b = { x: r.x + 266, y: r.y + 70, w: r.w - 290, h: 300 };
    panel(ctx, b, { fill: '#2f2a3e' });
    const k = spareKinds(o);
    const n = spareCount(o);
    text(ctx, put(TIDY.unitsSpare, { n }), b.x + 16, b.y + 22, { size: 16, color: '#ffb0a0' });
    text(ctx, put(TIDY.unitsKinds, { a: k.normal, b: k.shiny }), b.x + b.w - 14, b.y + 22, { size: 14, align: 'right', color: k.shiny ? '#ffd35c' : '#c9c0da', bold: false });
    const shown = Math.min(n, 30);
    for (let i = 0; i < shown; i++) {
      const x = b.x + 30 + (i % 10) * 41;
      const y = b.y + 80 + Math.floor(i / 10) * 74;
      const sh = i < k.shiny;
      drawIdk(ctx, { id, form: 1, shiny: sh, name: def.name, color: def.color, x, y, r: 16 });
      if (sh) text(ctx, '★', x + 12, y - 22, { size: 12, align: 'center', color: '#ffd35c', outline: true });
    }
    if (n > shown) text(ctx, `ほか ${n - shown}体`, b.x + b.w - 14, b.y + b.h - 16, { size: 14, align: 'right', color: '#c9c0da', bold: false });
    wrapText(ctx, put(TIDY.unitsNote, { n: G.dupMax }), r.x + 28, r.y + 394, r.w - 250, 21, { size: 14, color: '#c9c0da' });
    ui.button(ctx, { x: r.x + r.w - 200, y: r.y + r.h - 74, w: 176, h: 54 }, 'とじる', () => { this.units = false; }, { size: 20, id: '内わけをとじる' });
  }
  // 絵を画面いっぱいに見る
  drawZoom(ctx) {
    const st = this.game.state;
    const id = this.focus;
    const def = IDK_BY_ID[id];
    const o = st.idk[id];
    if (!o) { this.zoom = false; return; }
    const vf = Math.min(def.forms.length, this.view || o.form);
    const sil = vf > o.form;
    drawBigIdk(ctx, { id, form: vf, shiny: !!o.shinyOn && !sil, silhouette: sil, title: vf === o.form ? idkName(st, id) : vf <= o.form + 1 ? def.forms[vf - 1].name : '？？？', sub: vf === 4 ? '存在進化' : vf === 3 ? '真の姿' : `第${vf}形態`, t: this.t }, () => { this.zoom = false; });
  }
  // 仲間の一覧: 画面の下の、横に動かせる帯。同じ種類は1枠にまとめて、数を「×12」で出す
  drawStrip(ctx, ids) {
    const st = this.game.state;
    const B = { x: EDGE.l + 8, y: 604, w: EDGE.r - EDGE.l - 16, h: 112 }; // 帯ぜんたい
    const S = { x: B.x + CTRL_W, y: B.y, w: B.w - CTRL_W, h: B.h }; // 仲間の枠がならぶ所（左は、並べ替え・絞り込みのボタン）
    this.listN = ids.length;
    const step = SLOT_W + SLOT_GAP;
    if (S.w !== this.stripW) this.show = this.focus; // 画面の幅が変わったら（向きを変えたときなど）、えらんだ仲間を見える所へ
    this.stripW = S.w;
    const max = this.maxScroll();
    if (this.show) { // えらんだ仲間が帯の外（左右の送るボタンの下も）にいたら、見える所まで動かす
      const i = ids.indexOf(this.show);
      if (i >= 0) this.scroll = Math.max(i * step + step + SLOT_GAP + 38 - S.w, Math.min(this.scroll, i * step - 38));
      this.show = null;
    }
    this.scroll = Math.max(0, Math.min(max, this.scroll));
    panel(ctx, B, { fill: 'rgba(15,10,25,0.6)' });
    { // 並べ替えと絞り込み（押すたびに、次へ。えらんだ見方はおぼえておく）
      const view = listView(st);
      const set = (k, v) => { view[k] = v; this.scroll = 0; this.game.sfx('tap'); this.game.save(); };
      const mini = (i, cap, val, on, act, id) => {
        const r = { x: B.x + 5 + (i % 2) * 87, y: B.y + 5 + Math.floor(i / 2) * 51, w: 84, h: 48 };
        panel(ctx, r, { fill: on ? '#5a4a80' : '#3d3552', radius: 9 });
        text(ctx, cap, r.x + r.w / 2, r.y + 13, { size: 11, align: 'center', color: '#c9c0da', bold: false });
        text(ctx, val, r.x + r.w / 2, r.y + 32, { size: 14, align: 'center', color: on ? '#ffe9a0' : '#f4efe6', maxW: r.w - 6 });
        ui.hit(r, act, id, true);
      };
      mini(0, 'ならび', SORT_NAMES[view.sort], view.sort !== 'book', () => set('sort', SORTS[(SORTS.indexOf(view.sort) + 1) % SORTS.length]), '一覧のならび');
      mini(1, '役割', view.role ? ROLES[view.role].name : TIDY.filterAll, !!view.role, () => set('role', cycle(ROLE_ORDER, view.role)), '一覧の役割');
      mini(2, '系統', view.lineage || TIDY.filterAll, !!view.lineage, () => set('lineage', cycle(LINEAGES, view.lineage)), '一覧の系統');
      mini(3, 'お気に入り', view.favOnly ? TIDY.favOnly : TIDY.filterAll, view.favOnly, () => set('favOnly', !view.favOnly), '一覧のお気に入り');
    }
    if (!ids.length) wrapText(ctx, TIDY.listEmpty, S.x + 24, S.y + S.h / 2, S.w - 48, 22, { size: 16, color: '#8f88a8' });
    const fav = favs(st);
    ctx.save();
    ctx.beginPath();
    ctx.rect(S.x + 2, S.y, S.w - 4, S.h);
    ctx.clip();
    const hits = [];
    ids.forEach((id, i) => {
      const r = { x: S.x + SLOT_GAP + i * step - this.scroll, y: S.y + 5, w: SLOT_W, h: 96 };
      hits.push([id, r]);
      if (r.x + r.w < S.x || r.x > S.x + S.w) return; // 帯の外は描かない
      const d = IDK_BY_ID[id];
      const o = st.idk[id];
      const on = this.focus === id;
      // 形態に応じて、キャラクターの色で染める（えらんでいる仲間は黄色のふち。第4形態は金色のふちなので、内側に白いふちを足す）
      tintPanel(ctx, r, { id, form: o.form, shiny: !!o.shinyOn, fill: on ? '#463c60' : '#2a2438', stroke: on ? '#ffd35c' : 'rgba(255,255,255,0.25)', t: this.t || 0 });
      if (o.form >= 4 && on) panel(ctx, { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6 }, { fill: 'rgba(0,0,0,0)', stroke: '#ffffff', radius: 10 });
      drawIdk(ctx, { id, form: o.form, shiny: !!o.shinyOn, name: idkName(st, id), color: d.color, x: r.x + r.w / 2, y: r.y + 35, r: 25 });
      text(ctx, d.name, r.x + r.w / 2, r.y + 73, { size: 12, align: 'center', maxW: r.w - 8, outline: o.form >= 3 });
      text(ctx, `Lv${o.level}`, r.x + 7, r.y + 87, { size: 13, color: o.form >= 3 ? '#d6f3ff' : '#9fe0ff', outline: o.form >= 3 });
      if (o.count > 1) text(ctx, `×${o.count}`, r.x + r.w - 7, r.y + 87, { size: 13, align: 'right', color: '#ffd35c', outline: o.form >= 3 });
      if (fav[id]) text(ctx, '★', r.x + 6, r.y + 13, { size: 14, color: '#ffd35c', outline: true });
      if (formCheck(st, id).ok) drawBadge(ctx, r.x + r.w - 12, r.y + 12);
    });
    ctx.restore();
    // 押せる場所（帯の外にはみ出た分は、帯の中だけ。動作確認のために、見えていない仲間も名前で押せるようにしておく）
    for (const [id, r] of hits) {
      const x0 = Math.max(r.x, S.x);
      const x1 = Math.min(r.x + r.w, S.x + S.w);
      ui.hit(x1 > x0 ? { x: x0, y: r.y, w: x1 - x0, h: r.h } : { x: r.x < S.x ? FULL.x - 400 : FULL.x + FULL.w + 300, y: r.y, w: 1, h: 1 }, () => this.pick(id), `育成:${id}`);
    }
    if (max > 0) {
      // いまどのあたりを見ているか（細い線）と、左右へ送るボタン
      const bw = S.w - 24;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(S.x + 12, S.y + S.h - 7, bw, 3);
      ctx.fillStyle = '#ffd35c';
      ctx.fillRect(S.x + 12 + (bw * this.scroll) / (max + S.w), S.y + S.h - 7, (bw * S.w) / (max + S.w), 3);
      const page = Math.max(step, Math.floor((S.w - 80) / step) * step);
      if (this.scroll > 0) ui.button(ctx, { x: S.x + 2, y: S.y + 18, w: 34, h: 70 }, '◀', () => { this.scroll = Math.max(0, this.scroll - page); }, { size: 18, fill: 'rgba(20,14,34,0.92)', id: '帯を左へ' });
      if (this.scroll < max) ui.button(ctx, { x: S.x + S.w - 36, y: S.y + 18, w: 34, h: 70 }, '▶', () => { this.scroll = Math.min(max, this.scroll + page); }, { size: 18, fill: 'rgba(20,14,34,0.92)', id: '帯を右へ' });
    }
  }
  drawMain(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '育成');
    // 朧車の強化は、上のボタンから窓を開く
    ui.button(ctx, { x: 830, y: 9, w: 210, h: 42 }, (game.hasScene && game.hasScene('car')) ? `朧車の強化（${carTotal(st)}段）` : `朧車の強化（Lv${st.carLevel + 1}）`, () => { if (game.hasScene && game.hasScene('car')) game.go('car'); else this.car = true; }, { size: 17, fill: '#2b5b78', id: '朧車の強化' }); // 朧車の画面があれば、そちらへ（無ければ、この画面の窓）

    this.drawStrip(ctx, sortedOwned(st));

    const id = this.focus;
    if (!id || !st.idk[id]) return;
    const def = IDK_BY_ID[id];
    const o = st.idk[id];
    const u = unitDef(st, id);

    // ---- 左: 大きな絵（画面の高さの6割以上）。下の小さな絵を押すと、その形態の絵に切り替わる（下見だけ。形態は変わらない）
    const vf = Math.min(def.forms.length, this.view || o.form); // 見ている形態
    const sil = vf > o.form; // まだの形態は黒い影
    panel(ctx, PIC, { fill: 'rgba(15,10,25,0.6)' });
    const r0 = fitR(def, BIG_R, PIC.w - 24); // 横に広い絵は、枠の幅まで
    this.bigH = r0 * 2.6; // 絵の高さ（動作確認で見る）
    const big = r0 * (this.flash > 0 ? 1 + Math.sin(this.flash * 12) * 0.05 : 1);
    const cx = PIC.x + PIC.w / 2;
    const foot = PIC.y + PIC.h - 3;
    drawIdk(ctx, { id, form: vf, shiny: !!o.shinyOn && !sil, silhouette: sil, wide: true, name: u.name, color: def.color, x: cx, y: foot - big * 1.3 + Math.sin(this.t * 2) * 3, r: big });
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,240,180,${Math.min(0.8, this.flash)})`;
      ctx.beginPath();
      ctx.arc(cx, foot - r0 * 1.3, 240 * (1.6 - this.flash), 0, Math.PI * 2);
      ctx.fill();
    }
    ui.hit(PIC, () => { this.zoom = true; }, '絵を大きく');
    text(ctx, '絵をタップで、もっと大きく', PIC.x + PIC.w - 12, PIC.y + PIC.h - 14, { size: 13, align: 'right', color: '#8f88a8', bold: false });
    // 色違いを持っていれば、本人の姿を切り替えられる（見た目だけ）
    if (o.shiny > 0) {
      const only = o.shinyOn && o.shiny >= (o.count || 1);
      ui.button(ctx, { x: PIC.x + 10, y: PIC.y + 10, w: 172, h: 38 }, o.shinyOn ? (only ? '色違い★の姿' : '色違い★の姿（切替）') : 'ふつうの姿（切替）', () => { if (toggleShiny(st, id)) { game.sfx('tap'); game.save(); } }, { size: 14, fill: o.shinyOn ? '#8a6a2a' : '#3d3552', enabled: !only, id: '色違いの切り替え' });
      text(ctx, `色違い★ ${o.shiny}体`, PIC.x + 16, PIC.y + 64, { size: 14, color: '#ffd35c', outline: true });
    }
    // 同じ種類の数
    if (o.count > 1) {
      text(ctx, `×${o.count}`, PIC.x + PIC.w - 14, PIC.y + 30, { size: 30, align: 'right', color: '#ffd35c', outline: true });
      text(ctx, '同じ種類の数（タップで内わけ）', PIC.x + PIC.w - 14, PIC.y + 58, { size: 13, align: 'right', color: '#e4dcf2', outline: true });
      ui.hit({ x: PIC.x + PIC.w - 200, y: PIC.y + 6, w: 194, h: 64 }, () => { this.units = true; game.sfx('tap'); }, '同じ種類の内わけ', true);
    }

    // ---- 絵の下: 第1〜第4形態の小さな絵
    def.forms.forEach((f, i) => {
      const fm = i + 1;
      const known = fm <= o.form;
      const r = { x: PIC.x + i * 84, y: 508, w: 78, h: 90 };
      panel(ctx, r, { fill: vf === fm ? '#463c60' : '#2a2438', stroke: vf === fm ? '#ffd35c' : 'rgba(255,255,255,0.25)', radius: 10 });
      drawIdk(ctx, { id, form: fm, shiny: !!o.shinyOn && known, silhouette: !known, name: f.name, color: def.color, x: r.x + r.w / 2, y: r.y + 36, r: 25 });
      text(ctx, fm === 4 ? '存在進化' : fm === 3 ? '真の姿' : `第${fm}形態`, r.x + r.w / 2, r.y + 78, { size: 13, align: 'center', color: fm === o.form ? '#8ff0a8' : known ? '#f4efe6' : '#8f88a8' });
      if (fm === o.form) text(ctx, 'いま', r.x + 6, r.y + 12, { size: 12, color: '#8ff0a8', outline: true });
      ui.hit(r, () => { this.view = fm === o.form ? null : fm; }, `形態:${fm}`);
    });
    {
      const bx = PIC.x + def.forms.length * 84 + 8;
      const bw = PIC.x + PIC.w - bx;
      text(ctx, `${vf === 4 ? '存在進化' : vf === 3 ? '真の姿' : `第${vf}形態`}「${vf <= o.form + 1 ? def.forms[vf - 1].name : '？？？'}」${vf === o.form ? '' : '（下見）'}`, bx, 520, { size: 14, color: vf === o.form ? '#f4efe6' : '#ffd35c', maxW: bw });
      // 存在進化までの進み具合（レベルと、あと何体）
      if (o.form < 4 && def.forms[3]) {
        const need = Math.max(0, G.form4Need - spareCount(o));
        const by = def.forms[3].evolveBy; // 特別ステージで進化するIDK
        const byDone = by && !!(st.invasion.special || {})[by.stage];
        text(ctx, o.form < 3 ? '存在進化まで（まず真の姿に）' : '存在進化まで', bx, 545, { size: 13, color: '#ffd35c' });
        text(ctx, `レベル ${Math.min(o.level, G.form4Level)} / ${G.form4Level}`, bx, 566, { size: 13, bold: false, color: o.level >= G.form4Level ? '#6fd08c' : '#f4efe6' });
        drawBar(ctx, bx + 124, 561, bw - 130, 8, o.level / G.form4Level, '#6fc3e8');
        if (by) text(ctx, `「${STAGE_BY_ID[by.stage].name}」 ${byDone ? '落とした' : 'まだ'}`, bx, 586, { size: 13, bold: false, color: byDone ? '#6fd08c' : '#f4efe6', maxW: bw });
        else text(ctx, need ? `同じ仲間 あと${need}体` : '同じ仲間 そろった', bx, 586, { size: 13, bold: false, color: need ? '#f4efe6' : '#6fd08c' });
        if (!by) drawBar(ctx, bx + 124, 581, bw - 130, 8, spareCount(o) / G.form4Need, '#ffd35c');
      }
    }

    // ---- 右: 名前、形態、レベル、役割、固有能力、数値
    const p = INFO;
    panel(ctx, p, { fill: 'rgba(15,10,25,0.6)' });
    const ix = p.x + 20;
    const iw = p.w - 40;
    text(ctx, u.name, ix, p.y + 32, { size: 30, maxW: iw - 150 });
    { // お気に入りの印（一覧の絞り込みに使う）
      const on = !!favs(st)[id];
      ui.button(ctx, { x: p.x + p.w - 156, y: p.y + 10, w: 146, h: 40 }, on ? TIDY.favOn : TIDY.favOff, () => { toggleFav(st, id); game.sfx('tap'); game.save(); }, { size: 14, fill: on ? '#8a6a2a' : '#3d3552', id: 'お気に入り' });
    }
    drawRoleLabel(ctx, def.role, ix, p.y + 70, 18);
    text(ctx, `第${o.form}形態${o.form >= 4 ? `（存在進化）${def.forms[3].evolveBy ? '' : `　取り込んだ仲間のぶん 能力+${Math.round(G.dupBonus * G.dupMax * 100)}%`}` : o.count > 1 ? `　重なり ${o.count}体（能力+${Math.round(G.dupBonus * Math.min(G.dupMax, o.count - 1) * 100)}%）` : ''}`, ix + 130, p.y + 70, { size: 16, bold: false, color: '#c9c0da', maxW: iw - 130 });
    text(ctx, `レベル ${o.level} / ${G.maxLevel}`, ix, p.y + 106, { size: 26, color: '#9fe0ff' });
    text(ctx, `体力 ${u.hp}　攻撃 ${u.atk}`, ix + 236, p.y + 107, { size: 22, maxW: iw - 236 });
    text(ctx, `霊力 ${u.cost}　再出撃 ${u.redeploy}秒　攻撃間隔 ${u.interval}秒`, ix, p.y + 140, { size: 17, bold: false, color: '#c9c0da', maxW: iw });
    wrapText(ctx, `固有能力: ${u.abilityText}`, ix, p.y + 168, iw, 22, { size: 16, color: '#ffd35c' });

    // レベルを上げる
    const cost = levelCost(o.level);
    const maxed = o.level >= G.maxLevel;
    const bw2 = (iw - 10) / 2;
    ui.button(ctx, { x: ix, y: p.y + 232, w: bw2, h: 58 }, maxed ? 'レベルは最大' : `レベルを上げる（霊玉${cost}）`, () => this.levelUp(id), { size: 19, fill: '#2b5b78', enabled: !maxed && st.orbs >= cost, id: 'レベルを上げる' });
    // 好物をあげる
    const foodId = foodOf(st, id); // ドッペルゲンガーは、同居人と同じ好物
    const food = ITEM_BY_ID[foodId];
    const have = st.items[foodId] || 0;
    ui.button(ctx, { x: ix + bw2 + 10, y: p.y + 232, w: bw2, h: 58 }, `好物をあげる（${food.name}×${G.foodPerLevel}）`, () => this.feed(id), { size: 17, fill: '#5a6a3a', enabled: !maxed && have >= G.foodPerLevel, id: '好物をあげる' });
    drawItem(ctx, foodId, ix + 14, p.y + 308, 13);
    text(ctx, `${food.name}: ${have}個　あげると霊玉なしでレベル+1（${shopOfItem(food.id) ? `街の${shopOfItem(food.id).name}で作れる` : '街の店で作れる'}）`, ix + 34, p.y + 308, { size: 14, bold: false, color: '#c9c0da', maxW: iw - 34 });

    // 形態の解放: 次の形態と、そこまでに必要なもの（足りているものに印）
    const q = { x: p.x + 10, y: p.y + 326, w: p.w - 20, h: 200 };
    panel(ctx, q, { fill: '#2a2438' });
    const chk = formCheck(st, id);
    text(ctx, '形態の解放', q.x + 16, q.y + 22, { size: 19, color: '#ffd35c' });
    let desc = '';
    let hint = '';
    if (o.form === 1) {
      desc = `第2形態「${def.forms[1].name}」: レベル${G.form2Level}で解放（体力・攻撃 ×${G.form2Mul}。${def.forms[1].abilityText || '能力は変わらない'}）`;
      hint = def.forms[1].look;
    } else if (o.form === 2) {
      desc = `真の姿「${def.forms[2].name}」: ${def.forms[2].abilityText || def.abilityText}`;
      hint = '証拠は、調査・腕試し・侵攻（とくに研究所）で取り返せる';
    } else if (o.form === 3 && def.forms[3]) {
      desc = `存在進化「${def.forms[3].name}」: ${def.forms[3].abilityText}（体力・攻撃 ×${G.form4Mul}）`;
      hint = def.forms[3].evolveBy ? '特別ステージは、第5章を落とすと「人間を攻める」の地図に出る。何度でも挑める' : '同じ仲間は、腕試しでルール3つを守って勝つたびに1体増える';
    } else desc = o.form >= 4 ? `うわさではなくなった姿。${formDef(def, 4).look}。` : `これが真の姿。${def.forms[2].look}。`;
    if (chk.next) text(ctx, '必要なもの', q.x + 132, q.y + 23, { size: 13, color: '#c9c0da', bold: false });
    wrapText(ctx, desc, q.x + 16, q.y + 50, q.w - 32, 19, { size: chk.next ? 14 : 17, color: '#f4efe6' });
    const list = this.needs(id);
    list.forEach((n, i) => {
      const x = q.x + 16 + Math.floor(i / 3) * 184;
      const y = q.y + 112 + (i % 3) * 25;
      drawMark(ctx, x + 9, y, n.done);
      if (n.item) drawItem(ctx, n.item, x + 34, y, 11);
      text(ctx, n.label, x + (n.item ? 50 : 26), y + 1, { size: 14, color: n.done ? '#6fd08c' : '#ff9a8a', maxW: list.length > 3 ? (n.item ? 130 : 154) : 330 });
    });
    if (hint) wrapText(ctx, hint, q.x + 16, q.y + (list.length > 3 ? 184 : 172), list.length > 3 ? q.w - 32 : 350, 16, { size: 13, color: '#c9c0da' });
    if (chk.next) {
      ui.button(ctx, { x: q.x + q.w - 196, y: q.y + 100, w: 184, h: 58 }, chk.ok ? (chk.next === 4 ? '存在進化する' : '解放する！') : 'まだ足りない', () => this.changeForm(id), { size: chk.ok ? 21 : 17, fill: '#b0503f', enabled: chk.ok, id: '形態変化' });
    }
  }
}
