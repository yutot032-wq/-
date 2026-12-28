import { buyTool, hasYorozu } from '../townLogic.js';
import { trialStars } from '../state.js';
import { FULL, W } from '../screen.js';
// 仲間のうわさの掲示板。
import { CONFIG } from '../../data/config.js';
import { TRIALS } from '../../data/trials.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { allCleared, applyNothingResult, ensureRumors, evolveLeft, recommendRumor, refreshRumors } from '../progress.js';
import { ROLES } from '../../data/idk.js';
import { TIME_NAMES, timeOfDay, idkName, zukanEntry } from '../state.js';
import { drawHuman, drawItem, drawOrb, drawStars, drawIdk, panel, text, wrapText } from '../draw.js';
import { ui, drawHeader } from '../ui.js';
import { DAILY, SHORT } from '../../data/text.js';
import { dailyRumor } from '../daily.js';
import { humanRumorOpen, refreshMul } from '../city.js';
import { HUMAN_RUMOR } from '../../data/cityText.js';
import { dayKey } from '../daily.js';

const H = CONFIG.screen.h;

export class RumorScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.selected = null;
    ensureRumors(game.state);
    game.state.rumorsNew = false;
    this.daily = dailyRumor(game.state); // 今日のうわさ（1日1件）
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

    // 今日のうわさ（いちばん上。日付で切り替わる）
    {
      const d = this.daily;
      const done = st.daily && st.daily.done;
      const y = IDK_BY_ID[d.idkId];
      const humanOpen = humanRumorOpen(st, allCleared(st), dayKey()); // 「人間を見た」うわさが出ているときは、上の段を半分ずつ使う
      const b = { x: 54, y: 84, w: humanOpen ? (W - 108) / 2 - 6 : W - 108, h: 66 };
      if (humanOpen) {
        const hb = { x: b.x + b.w + 12, y: b.y, w: b.w, h: b.h };
        panel(ctx, hb, { fill: '#d8e0c8', stroke: '#5a7a48', radius: 6 });
        ctx.fillStyle = '#3f5f42';
        ctx.fillRect(hb.x, hb.y, 10, hb.h);
        drawHuman(ctx, { id: 'murabito', name: '', x: hb.x + 46, y: hb.y + hb.h / 2 - 2, r: 21, facing: 1, silhouette: true });
        text(ctx, HUMAN_RUMOR.title, hb.x + 80, hb.y + 20, { size: 17, color: '#3f5f42' });
        text(ctx, HUMAN_RUMOR.rumor, hb.x + 80, hb.y + 46, { size: 15, bold: false, color: '#3a2a20', maxW: hb.w - 290 });
        ui.button(ctx, { x: hb.x + hb.w - 196, y: hb.y + 8, w: 184, h: 50 }, '調べに行く', () => game.go('investigate', { rumor: { human: true, truth: 'human', idkId: null } }), { size: 20, fill: '#5a7a48', id: '人間のうわさ' });
      }
      panel(ctx, b, { fill: done ? '#cfc4a8' : '#f6e7b4', stroke: '#b07a1a', radius: 6 });
      ctx.fillStyle = '#c0443a';
      ctx.fillRect(b.x, b.y, 10, b.h);
      drawIdk(ctx, { id: y.id, form: st.idk[y.id].form, shiny: !!st.idk[y.id].shinyOn, name: y.name, color: y.color, x: b.x + 52, y: b.y + b.h / 2, r: 25, facing: 1 });
      text(ctx, DAILY.title, b.x + 90, b.y + 20, { size: 17, color: '#a0401f' });
      if (!humanOpen) text(ctx, done ? DAILY.done : `条件: ${DAILY.conds[d.cond].name}`, b.x + 218, b.y + 20, { size: 16, color: done ? '#5a4a38' : '#7a2b2b', maxW: 420 });
      // 上の段を半分ずつ使っているときは、長い文のかわりに、その日の条件だけを出す
      if (humanOpen) text(ctx, done ? DAILY.done : `条件: ${DAILY.conds[d.cond].name}`, b.x + 90, b.y + 46, { size: 15, color: done ? '#5a4a38' : '#7a2b2b', maxW: b.w - (done ? 110 : 400) });
      else text(ctx, done ? DAILY.doneSub : d.text, b.x + 90, b.y + 46, { size: 16, bold: false, color: '#3a2a20', maxW: b.w - 400 });
      if (!done) {
        drawOrb(ctx, b.x + b.w - 286, b.y + 33, 10);
        text(ctx, `${d.orbs}`, b.x + b.w - 270, b.y + 34, { size: 19, color: '#2a5a80' });
        ui.button(ctx, { x: b.x + b.w - 196, y: b.y + 8, w: 184, h: 50 }, '見に行く', () => { this.daily = dailyRumor(st); this.selected = this.daily; }, { size: 21, fill: '#b0503f', id: '今日のうわさ' });
      }
    }

    const rumors = st.rumors;
    const rec0 = recommendRumor(st);
    rumors.forEach((r, i) => {
      const rec = rec0;
      const cw = rumors.length > 3 ? 284 : 376; // 郵便局があると4件になる
      const card = { x: 60 + i * (cw + 16), y: 160, w: cw, h: 440 };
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
      ctx.arc(card.x + card.w / 2, card.y + 82, 56, 0, Math.PI * 2);
      ctx.fill();
      drawIdk(ctx, { id: y.id, name: y.name, color: y.color, x: card.x + card.w / 2, y: card.y + 82, r: 42, facing: -1, silhouette: !seen });
      text(ctx, seen ? `${y.name} のうわさ` : '正体不明のうわさ', card.x + card.w / 2, card.y + 156, { size: 22, align: 'center', color: '#3a2a20' });
      // 役割の色・系統と、「まだ仲間にしていない」「あと何体で存在進化」（会ったことのある相手だけ）
      if (seen) {
        const own = st.idk[r.idkId];
        const left = evolveLeft(st, r.idkId);
        ctx.fillStyle = ROLES[y.role].color; ctx.fillRect(card.x + 4, card.y + 4, card.w - 8, 7);
        text(ctx, `${ROLES[y.role].name}・${y.lineage}　${own ? (left > 0 ? `あと${left}体で存在進化` : '仲間') : 'まだ仲間にしていない'}`, card.x + card.w / 2, card.y + 178, { size: 14, align: 'center', color: own ? '#5a4a38' : '#a0401f', maxW: card.w - 24 });
      }
      if (i === 0 && rec && rec.id === r.idkId) { // おすすめの札
        ctx.fillStyle = '#c0443a'; ctx.fillRect(card.x + 8, card.y + 26, 86, 26);
        text(ctx, 'おすすめ', card.x + 51, card.y + 40, { size: 16, align: 'center', color: '#fff6d8' });
      }
      { const n = trialStars(st, r.idkId); if (n) text(ctx, '★'.repeat(n) + '☆'.repeat(3 - n), card.x + card.w - 16, card.y + 26, { size: 18, align: 'right', color: n === 3 ? '#c08a1a' : '#8a7a58' }); } // 腕試しの星の記録
      wrapText(ctx, r.text, card.x + 22, card.y + 204, card.w - 44, 25, { size: 17, color: '#3a2a20' });
      const ly = card.y + 284;
      text(ctx, '信憑度', card.x + 22, ly, { size: 18, color: '#5a4a38' });
      drawStars(ctx, r.cred, 3, card.x + 110, ly, 20, '#c08a1a');
      text(ctx, '危険度', card.x + 22, ly + 30, { size: 18, color: '#5a4a38' });
      drawStars(ctx, r.danger, 5, card.x + 110, ly + 30, 20, '#c0443a');
      text(ctx, '報酬', card.x + 22, ly + 60, { size: 18, color: '#5a4a38' });
      drawOrb(ctx, card.x + 122, ly + 59, 10);
      text(ctx, `${r.orbs}`, card.x + 140, ly + 60, { size: 20, color: '#2a5a80' });
      ctx.restore();
      ui.button(ctx, { x: card.x + 48, y: card.y + 370, w: card.w - 96, h: 56 }, 'この噂を調べる', () => { this.selected = r; }, { size: 22, fill: '#b0503f', id: `噂${i}` });
    });
    if (rumors.length < 3) {
      text(ctx, '調査が進むと、うわさが増えていきます', 60 + rumors.length * 392 + 188, 380, { size: 18, align: 'center', color: '#d8c8a8', bold: false, maxW: 360 });
    }

    // おすすめ（1件）と、その理由。いちばん左の札が、おすすめのうわさ
    const rec = rec0;
    if (rec) text(ctx, `おすすめ: ${rec.reason}`, 60, 634, { size: 19, color: '#ffd35c', maxW: 800 });
    else text(ctx, '信憑度が低いうわさは、ガセのことがある。そのかわり報酬は多め', 60, 634, { size: 16, color: '#d8c8a8', bold: false, maxW: 800 });
    // 絞り込み: 合ううわさが出やすくなる（次に集めなおしたときから）
    const chips = [[null, 'ぜんぶ'], ['wall', '壁'], ['fast', '速攻'], ['power', '火力'], ['ranged', '遠距離'], ['new', 'まだ仲間でない'], ['evolve', '存在進化に必要']];
    let cx = 60;
    for (const [f, label] of chips) {
      const w = 26 + label.length * 17;
      const on = (st.rumorFilter || null) === f;
      ui.button(ctx, { x: cx, y: 656, w, h: 38 }, label, () => { st.rumorFilter = f; game.save(); }, { size: 15, fill: on ? '#b0503f' : '#4a3f38', id: `絞り込み:${f || 'all'}` });
      cx += w + 8;
    }
    const cost = Math.round(CONFIG.rumor.refreshCost * refreshMul(st)); // 郵便局を増築していると半分
    ui.button(ctx, { x: 880, y: 630, w: 360, h: 60 }, `噂を集めなおす（霊玉${cost}）`, () => {
      st.orbs -= cost;
      refreshRumors(st);
      st.rumorsNew = false;
      game.save();
    }, { size: 20, enabled: st.orbs >= cost, id: '噂を集めなおす' });

    if (this.selected) this.drawDetail(ctx, this.selected);
  }

  // 調査を省いて、すぐ始める。うわさがガセなら、その結果になる（何も出ない／人間の待ち伏せ）
  quick(r) {
    const game = this.game;
    const st = game.state;
    if (r.truth === 'real') {
      zukanEntry(st, r.idkId).seen = true;
      game.go('battle', { mode: 'trial', rumor: r, bossId: r.idkId });
    } else if (r.truth === 'ambush') game.go('battle', { mode: 'invasion', stageId: `ambush-${r.chapter}` });
    else {
      const summary = applyNothingResult(st, r);
      game.save();
      game.go('result', summary);
    }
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
    const cond = r.daily ? DAILY.conds[r.cond] : null;
    text(ctx, r.daily ? `${DAILY.title}: ${y.name}と、もう一度` : z.seen ? `${y.name} のうわさを調べに行く` : '正体不明のうわさを調べに行く', W / 2, p.y + 40, { size: 28, align: 'center' });
    if (cond) text(ctx, `今日の条件: ${cond.text}`, W / 2, p.y + 78, { size: 21, align: 'center', color: '#ff9a8a' });
    else text(ctx, `現場: ${TRIALS[r.idkId].site.name}`, W / 2, p.y + 78, { size: 20, align: 'center', color: '#c9c0da', bold: false });
    if (cond) {
      text(ctx, `${DAILY.note}（相手の強さは、手持ちに合わせてレベル${r.level}）`, W / 2, p.y + 440, { size: 16, align: 'center', bold: false, color: '#c9c0da', maxW: p.w - 60 });
      if (r.cond === 'fastOnly' && !st.party.some((id) => IDK_BY_ID[id].role === 'fast')) text(ctx, DAILY.noFast, p.x + 200, p.y + 290, { size: 16, color: '#ff9a8a' });
    }

    text(ctx, 'わかっているルール', p.x + 40, p.y + 125, { size: 20, color: '#ffd35c' });
    TRIALS[r.idkId].rules.forEach((rule, i) => {
      const yy = p.y + 162 + i * 34;
      text(ctx, RULE_KIND_NAMES[rule.kind], p.x + 40, yy, { size: 18, color: '#9fe0ff' });
      text(ctx, z.rules[i] ? rule.text : r.daily ? '？？？（ふだんのうわさで、現場を調べるとわかる）' : '？？？（現場を調べるとわかる）', p.x + 120, yy, { size: 18, bold: false, maxW: p.w - 170 });
    });

    // 開示ずみのルールで使う道具: 持っている数と、積んでいるか。足りなければ「つくる店へ」「よろず屋で買う」
    if (r.cond !== 'noItems') {
      const need = [...new Set(TRIALS[r.idkId].rules.filter((rule, i) => z.rules[i] && rule.item).map((rule) => rule.item))];
      need.slice(0, 2).forEach((id, k) => {
        const yy = p.y + 262;
        const x0 = p.x + 40 + k * 420;
        const own = st.items[id] || 0;
        const loaded = st.loadout.includes(id);
        drawItem(ctx, id, x0 + 16, yy, 15);
        text(ctx, `${ITEM_BY_ID[id].name} ×${own}`, x0 + 40, yy, { size: 16, color: own ? '#f4efe6' : '#ff9a8a' });
        if (own && loaded) text(ctx, '積んである', x0 + 170, yy, { size: 14, bold: false, color: '#6fd08c' });
        else if (own) ui.button(ctx, { x: x0 + 166, y: yy - 16, w: 110, h: 32 }, '積みに行く', () => game.go('formation', { returnTo: 'rumor', target: { mode: 'trial', bossId: r.idkId } }), { size: 14, fill: '#2b5b78', id: `積む:${id}` });
        else {
          ui.button(ctx, { x: x0 + 166, y: yy - 16, w: 110, h: 32 }, 'つくる店へ', () => game.go('produce', { tab: 'tool' }), { size: 14, fill: '#2b5b78', id: `つくる:${id}` });
          if (hasYorozu(st)) ui.button(ctx, { x: x0 + 282, y: yy - 16, w: 124, h: 32 }, `買う（${CONFIG.town.yorozuPrice}）`, () => { if (buyTool(st, id)) { game.sfx('get'); game.save(); } }, { size: 14, fill: '#6a4a22', enabled: st.orbs >= CONFIG.town.yorozuPrice, id: `よろず屋:${id}` });
        }
      });
    }
    text(ctx, '出撃する仲間', p.x + 40, p.y + 290, { size: 20, color: '#ffd35c' });
    st.party.forEach((id, i) => {
      const d = IDK_BY_ID[id];
      drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: d.color, x: p.x + 80 + i * 84, y: p.y + 350, r: 32 });
    });
    text(ctx, '朧車に積む道具', p.x + 500, p.y + 290, { size: 20, color: '#ffd35c' });
    const tools = r.cond === 'noItems' ? [] : st.loadout.filter((id) => (st.items[id] || 0) > 0);
    tools.forEach((id, i) => {
      drawItem(ctx, id, p.x + 536 + i * 120, p.y + 345, 28);
      text(ctx, `${ITEM_BY_ID[id].name}`, p.x + 536 + i * 120, p.y + 390, { size: 14, align: 'center', bold: false, maxW: 110 });
      text(ctx, `×${Math.min(st.items[id], CONFIG.rules.itemCarry)}`, p.x + 536 + i * 120, p.y + 410, { size: 14, align: 'center', color: '#c9c0da', bold: false });
    });
    if (!tools.length) text(ctx, r.cond === 'noItems' ? '（今日は使えない）' : '（なにも積んでいない）', p.x + 500, p.y + 345, { size: 18, color: '#c9c0da', bold: false });

    // 3回仲間にした相手は、調査を省いてすぐ腕試しができる（ルールは3つとも開示済み）
    const quick = !r.daily && z.befriended >= CONFIG.rumor.quickAfter;
    if (quick) {
      z.rules = [true, true, true];
      text(ctx, `${y.name}は、もう${z.befriended}回仲間にした。調査を省いて、すぐ腕試しができる（ルールは3つともわかっている）`, W / 2, p.y + 440, { size: 16, align: 'center', bold: false, color: '#9fe0ff', maxW: p.w - 60 });
      ui.button(ctx, { x: p.x + 40, y: p.y + 480, w: 190, h: 74 }, 'やめる', () => { this.selected = null; }, { size: 22 });
      ui.button(ctx, { x: p.x + 244, y: p.y + 480, w: 190, h: 74 }, '編成を変える', () => game.go('formation', { returnTo: 'rumor', target: { mode: 'trial', bossId: r.idkId } }), { size: 20, fill: '#5a4a80' });
      ui.button(ctx, { x: p.x + 448, y: p.y + 480, w: 190, h: 74 }, '調べに行く', () => game.go('investigate', { rumor: r }), { size: 22, fill: '#7a5a48', id: '出発' });
      ui.button(ctx, { x: p.x + 652, y: p.y + 480, w: 208, h: 74 }, 'すぐ腕試し', () => this.quick(r), { size: 24, fill: '#b0503f' });
      return;
    }
    ui.button(ctx, { x: p.x + 40, y: p.y + 480, w: 250, h: 74 }, 'やめる', () => { this.selected = null; }, { size: 24 });
    ui.button(ctx, { x: p.x + 325, y: p.y + 480, w: 250, h: 74 }, '編成を変える', () => game.go('formation', { returnTo: 'rumor', target: { mode: 'trial', bossId: r.idkId } }), { size: 24, fill: '#5a4a80' });
    ui.button(ctx, { x: p.x + 610, y: p.y + 480, w: 250, h: 74 }, '出発', () => {
      if (r.daily) game.go('battle', { mode: 'trial', rumor: r, bossId: r.idkId }); // 今日のうわさは、調査なしですぐ腕試し
      else game.go('investigate', { rumor: r });
    }, { size: 28, fill: '#b0503f' });
  }
}
