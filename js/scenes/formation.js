import { FULL, W } from '../screen.js';
// 編成: 出撃するIDK（最大5体）と、朧車に積む道具（最大3種）。
// 追加仕様08 P3: 仲間の一覧は持っている仲間だけ（同じ種類は1枠で「×12」）。並べ替え・絞り込み・お気に入り、「おすすめ」編成、編成の保存（3つ）。
import { CONFIG } from '../../data/config.js';
import { IDK_BY_ID, ROLES } from '../../data/idk.js';
import { ITEMS, ITEM_BY_ID } from '../../data/items.js';
import { STAGES } from '../../data/stages.js';
import { TRIALS } from '../../data/trials.js';
import { LINEAGES } from '../../data/hints.js';
import { ROLE_ORDER, SORTS, SORT_NAMES, TIDY } from '../../data/tidyText.js';
import { unitDef, idkName } from '../state.js';
import { nextStep, recommendRumor } from '../progress.js';
import { autoParty, cycle, favs, listView, loadParty, saveParty, savedParties, sortedOwned, targetName, toggleFav } from '../party.js';
import { drawItem, drawRoleLabel, drawIdk, panel, text, wrapText, tintPanel, drawRoleBadge } from '../draw.js';
import { ui, drawHeader } from '../ui.js';
import { drawBigIdk } from './training.js';

const H = CONFIG.screen.h;
const put = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => (k in o ? o[k] : m));
const sameTarget = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);

// これから挑みそうな相手の候補（先頭が、いちばんありそうな相手）。最後は「相手を決めない」
function targetList(st, first) {
  const list = [];
  const push = (t) => { if (t && !list.some((x) => sameTarget(x, t))) list.push(t); };
  const stage = STAGES.find((s) => !st.invasion.cleared[s.id]);
  const stageT = stage ? { mode: 'invasion', stageId: stage.id } : null;
  if (first && (first.mode === 'trial' ? TRIALS[first.bossId] : first.stageId)) push(first);
  const ns = nextStep(st); // 「つぎにやること」が侵攻なら次のステージ、うわさなら、おすすめのIDK
  const rec = recommendRumor(st);
  if (ns.scene === 'map') push(stageT);
  else if ((ns.scene === 'rumor' || ns.scene === 'formation') && rec) push({ mode: 'trial', bossId: rec.id });
  for (const r of st.rumors || []) if (r && TRIALS[r.idkId]) push({ mode: 'trial', bossId: r.idkId }); // いま掲示板に出ているうわさ
  push(stageT);
  list.push(null);
  return list;
}

export class FormationScene {
  constructor(game, args = {}) {
    this.game = game;
    this.returnTo = args.returnTo || 'home';
    this.focus = game.state.party[0];
    this.focusItem = null;
    this.big = null; // 画面いっぱいに大きく見ているIDK
    this.targets = targetList(game.state, args.target || null);
    this.target = this.targets[0]; // おすすめ編成の相手 { mode: 'trial', bossId } | { mode: 'invasion', stageId } | null
    this.reason = ''; // おすすめ編成の理由（1行）
    listView(game.state);
    savedParties(game.state);
  }
  // おすすめ: 相手に合わせて、持っている仲間から自動で組む
  auto() {
    const st = this.game.state;
    const res = autoParty(st, this.target);
    if (!res) return;
    st.party = res.ids;
    st.loadout = res.loadout;
    this.reason = res.reason;
    this.focus = res.ids[0];
    this.focusItem = null;
    this.game.sfx('ok');
    this.game.save();
  }
  nextTarget() {
    const i = this.targets.findIndex((t) => sameTarget(t, this.target));
    this.target = this.targets[(i + 1) % this.targets.length];
    this.reason = '';
    this.game.sfx('tap');
  }
  store(i) {
    saveParty(this.game.state, i);
    this.game.toast(put(TIDY.saved, { n: i + 1 }));
    this.game.sfx('ok');
    this.game.save();
  }
  recall(i) {
    const st = this.game.state;
    const res = loadParty(st, i);
    this.game.toast(put(res === 'none' ? TIDY.loadNone : res === 'drop' ? TIDY.loadedDrop : TIDY.loaded, { n: i + 1 }));
    if (res === 'none') return;
    this.focus = st.party[0];
    this.focusItem = null;
    this.reason = '';
    this.game.sfx('ok');
    this.game.save();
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
    text(ctx, `出撃する仲間（${st.party.length}/${CONFIG.partyMax}）　先頭のIDKはホームに立ちます`, 30, 78, { size: 17, color: '#ffd35c' });
    for (let i = 0; i < CONFIG.partyMax; i++) {
      const r = { x: 30 + i * 126, y: 92, w: 120, h: 100 };
      const id = st.party[i];
      if (id) tintPanel(ctx, r, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, fill: '#463c60', t: performance.now() / 1000 }); else panel(ctx, r, { fill: '#2a2438' });
      if (id) {
        const d = IDK_BY_ID[id];
        drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: d.color, x: r.x + r.w / 2, y: r.y + 40, r: 29 });
        text(ctx, d.name, r.x + r.w / 2, r.y + 86, { size: 15, align: 'center', maxW: r.w - 8, outline: st.idk[id].form >= 3 });
        drawRoleBadge(ctx, d.role, r.x + r.w - 15, r.y + 15, 11);
        if (st.idk[id].count > 1) text(ctx, `×${st.idk[id].count}`, r.x + 7, r.y + 14, { size: 13, color: '#ffd35c', outline: true });
        ui.hit(r, () => this.toggleYokai(id), `外す:${id}`);
      } else text(ctx, '空き', r.x + r.w / 2, r.y + r.h / 2, { size: 18, align: 'center', color: '#6a6480', bold: false });
    }
    // おすすめ編成: 相手（押すと変わる）に合わせて自動で組む。理由を1行、下に出す
    ui.button(ctx, { x: 664, y: 92, w: 126, h: 48 }, TIDY.auto, () => this.auto(), { size: 20, fill: '#8a6a2a', id: 'おすすめ' });
    {
      const r = { x: 664, y: 146, w: 126, h: 46 };
      panel(ctx, r, { fill: '#3d3552', radius: 10 });
      text(ctx, this.targets.length > 1 ? '相手（押すと変わる）' : '相手', r.x + r.w / 2, r.y + 13, { size: 11, align: 'center', color: '#c9c0da', bold: false, maxW: r.w - 8 });
      text(ctx, targetName(this.target), r.x + r.w / 2, r.y + 31, { size: 14, align: 'center', color: '#ffe9a0', maxW: r.w - 8 });
      if (this.targets.length > 1) ui.hit(r, () => this.nextTarget(), '相手を変える', true);
    }
    text(ctx, this.reason || TIDY.autoHint, 30, 207, { size: 14, color: this.reason ? '#bfeaff' : '#8f88a8', bold: !!this.reason, maxW: 760 });

    // 仲間の一覧（持っている仲間だけ。同じ種類は1枠）と、並べ替え・絞り込み
    const view = listView(st);
    const fav = favs(st);
    const set = (k, v) => { view[k] = v; game.sfx('tap'); game.save(); };
    ui.button(ctx, { x: 30, y: 220, w: 168, h: 32 }, `ならび: ${SORT_NAMES[view.sort]}`, () => set('sort', SORTS[(SORTS.indexOf(view.sort) + 1) % SORTS.length]), { size: 14, id: '一覧のならび' });
    ui.button(ctx, { x: 204, y: 220, w: 130, h: 32 }, `役割: ${view.role ? ROLES[view.role].name : TIDY.filterAll}`, () => set('role', cycle(ROLE_ORDER, view.role)), { size: 14, fill: view.role ? '#5a4a80' : '#3d3552', id: '一覧の役割' });
    ui.button(ctx, { x: 340, y: 220, w: 170, h: 32 }, `系統: ${view.lineage || TIDY.filterAll}`, () => set('lineage', cycle(LINEAGES, view.lineage)), { size: 14, fill: view.lineage ? '#5a4a80' : '#3d3552', id: '一覧の系統' });
    ui.button(ctx, { x: 516, y: 220, w: 84, h: 32 }, TIDY.favOnly, () => set('favOnly', !view.favOnly), { size: 14, fill: view.favOnly ? '#8a6a2a' : '#3d3552', id: '一覧のお気に入り' });
    text(ctx, 'タップで出撃に入れる／外す', 790, 237, { size: 13, align: 'right', color: '#c9c0da', bold: false, maxW: 182 });
    const ids = sortedOwned(st, view);
    if (!ids.length) text(ctx, TIDY.listEmpty, 410, 400, { size: 17, align: 'center', color: '#8f88a8', bold: false });
    const cols = Math.min(14, Math.max(8, Math.ceil(ids.length / 3))); // 3段。24体までは8列、40体で14列
    const cw = 760 / cols;
    ids.forEach((id, i) => {
      const d = IDK_BY_ID[id];
      const r = { x: 30 + (i % cols) * cw, y: 258 + Math.floor(i / cols) * 96, w: cw - 3, h: 92 };
      const wide = r.w >= 76;
      const owned = st.idk[id];
      const inParty = st.party.includes(id);
      // 仲間の枠は、形態に応じてキャラクターの色で染める。出撃に入っている仲間は、ふちを緑にする（えらんでいる仲間は黄色、第4形態は白）
      tintPanel(ctx, r, { id, form: owned.form, shiny: !!owned.shinyOn, fill: inParty ? '#3d5048' : '#2a2438', stroke: this.focus === id ? '#ffd35c' : inParty ? '#6fd08c' : 'rgba(255,255,255,0.25)', t: performance.now() / 1000 });
      if (owned.form >= 4 && this.focus === id) panel(ctx, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, { fill: 'rgba(0,0,0,0)', stroke: '#ffffff', radius: 14 });
      drawIdk(ctx, { id, form: owned.form, shiny: !!owned.shinyOn, name: idkName(st, id), color: d.color, x: r.x + r.w / 2, y: r.y + 45, r: wide ? 24 : 21 });
      const ol = owned.form >= 3;
      text(ctx, `Lv${owned.level}`, r.x + 6, r.y + 13, { size: 13, color: ol ? '#f4efe6' : '#c9c0da', outline: ol });
      if (fav[id]) text(ctx, '★', r.x + r.w - 5, r.y + 13, { size: 13, align: 'right', color: '#ffd35c', outline: true });
      if (owned.count > 1) text(ctx, `×${owned.count}`, r.x + r.w - 5, r.y + 30, { size: 12, align: 'right', color: '#ffd35c', outline: true });
      drawRoleBadge(ctx, d.role, r.x + 14, r.y + r.h - 13, 9);
      if (wide) text(ctx, ROLES[d.role].name, r.x + 27, r.y + r.h - 12, { size: 12, color: '#e4dcf2', outline: ol });
      if (inParty) text(ctx, '出撃', r.x + r.w - 5, r.y + r.h - 12, { size: 13, align: 'right', color: '#8ff0a8', outline: true });
      ui.hit(r, () => this.toggleYokai(id), `仲間:${id}`);
    });

    // 道具
    const tx = 800;
    text(ctx, `朧車に積む道具（${st.loadout.length}/${CONFIG.loadoutMax}種類）`, tx, 92, { size: 20, color: '#ffd35c' });
    text(ctx, `1回の戦闘で、1種類につき${CONFIG.rules.itemCarry}個まで使える`, tx, 120, { size: 15, color: '#c9c0da', bold: false });
    const tools = ITEMS.filter((it) => it.tool);
    tools.forEach((it, i) => {
      const wide = tools.length <= 9; // 10種類からは4列に（説明の枠に重ならないように）
      const r = wide ? { x: tx + (i % 3) * 150, y: 140 + Math.floor(i / 3) * 112, w: 140, h: 102 } : { x: tx + (i % 4) * 113, y: 140 + Math.floor(i / 4) * 112, w: 107, h: 102 };
      const n = st.items[it.id] || 0;
      const on = st.loadout.includes(it.id);
      panel(ctx, r, { fill: on ? '#3d5048' : '#2a2438', stroke: this.focusItem === it.id ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      ctx.save();
      if (!n) ctx.globalAlpha = 0.4;
      drawItem(ctx, it.id, r.x + (wide ? 38 : 30), r.y + 40, wide ? 24 : 21);
      text(ctx, `×${n}`, r.x + (wide ? 76 : 60), r.y + 40, { size: wide ? 20 : 18 });
      text(ctx, it.name, r.x + r.w / 2, r.y + 84, { size: 15, align: 'center', maxW: r.w - 8 });
      ctx.restore();
      if (on) text(ctx, '積む', r.x + r.w - 8, r.y + 14, { size: 14, align: 'right', color: '#6fd08c' });
      ui.hit(r, () => this.toggleItem(it.id), `道具:${it.id}`);
    });

    // 編成の保存（3つまで）: 保存と呼び出し。呼び出すとき、いまは無い仲間・道具は外す
    savedParties(st).forEach((p, i) => {
      const r = { x: tx + i * 151, y: 482, w: 146, h: 64 };
      panel(ctx, r, { fill: '#2a2438', radius: 10 });
      text(ctx, put(TIDY.saveSlot, { n: i + 1 }), r.x + 8, r.y + 14, { size: 13, color: p ? '#ffd35c' : '#8f88a8' });
      if (p) p.ids.slice(0, CONFIG.partyMax).forEach((id, k) => { if (IDK_BY_ID[id]) drawIdk(ctx, { id, form: st.idk[id] ? st.idk[id].form : 1, shiny: !!(st.idk[id] && st.idk[id].shinyOn), name: IDK_BY_ID[id].name, color: IDK_BY_ID[id].color, x: r.x + 62 + k * 18, y: r.y + 14, r: 8, silhouette: !st.idk[id] }); });
      else text(ctx, TIDY.saveEmpty, r.x + r.w - 8, r.y + 14, { size: 12, align: 'right', color: '#6a6480', bold: false });
      ui.button(ctx, { x: r.x + 4, y: r.y + 28, w: 62, h: 32 }, TIDY.save, () => this.store(i), { size: 14, id: `保存:${i + 1}` });
      ui.button(ctx, { x: r.x + 70, y: r.y + 28, w: 72, h: 32 }, TIDY.load, () => this.recall(i), { size: 14, fill: '#2b5b78', enabled: !!p, id: `呼び出す:${i + 1}` });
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
      wrapText(ctx, `固有能力: ${u.abilityText}`, box.x + 24, box.y + 110, box.w - 290, 26, { size: 18, color: '#ffd35c' });
      // えらんだ仲間の絵を、画面いっぱいに大きく見る
      const id = this.focus;
      drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: u.name, color: IDK_BY_ID[id].color, x: box.x + box.w - 236, y: box.y + 44, r: 28 });
      ui.button(ctx, { x: box.x + box.w - 196, y: box.y + 16, w: 176, h: 56 }, '大きく見る', () => { this.big = id; }, { size: 20, fill: '#5a4a80', id: '大きく見る' });
      ui.button(ctx, { x: box.x + box.w - 196, y: box.y + 84, w: 176, h: 50 }, fav[id] ? TIDY.favOn : TIDY.favOff, () => { toggleFav(st, id); game.sfx('tap'); game.save(); }, { size: 15, fill: fav[id] ? '#8a6a2a' : '#3d3552', id: 'お気に入り' });
    }
    if (this.big && st.idk[this.big]) {
      const o = st.idk[this.big];
      drawBigIdk(ctx, { id: this.big, form: o.form, shiny: !!o.shinyOn, title: `${idkName(st, this.big)}　Lv${o.level}`, sub: IDK_BY_ID[this.big].forms[o.form - 1]?.look || '', t: performance.now() / 1000 }, () => { this.big = null; });
    }
  }
}
