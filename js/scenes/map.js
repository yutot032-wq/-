import { FULL, W } from '../screen.js';
// 侵攻の地図: 章とステージの選択。
import { CONFIG } from '../../data/config.js';
import { CHAPTERS, STAGES, SPECIAL_STAGES, nightStage, ushiStage } from '../../data/stages.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { allCleared, nightCleared, currentChapter, stageOpen } from '../progress.js';
import { idkName } from '../state.js';
import { drawHuman, drawIdk, drawOrb, drawRole, panel, text } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

import { FIT } from '../../data/fit.js';

const H = CONFIG.screen.h;

export class MapScene {
  constructor(game, args = {}) {
    this.game = game;
    this.t = 0;
    const st = game.state;
    this.chapter = args.chapter || currentChapter(st);
    this.night = !!args.night && allCleared(st);
    this.ushi = !!args.ushi && nightCleared(st); // 丑三つの侵攻（深夜をすべて落とすと開く）
    if (this.ushi) this.night = true;
    this.selected = null;
    // 章に初めて入るときは、短い紙芝居を先に見せる
    const key = `ch${currentChapter(st)}_start`;
    if (!st.story[key] && !allCleared(st)) game.go('story', { id: key, next: { scene: 'map' } });
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const cur = currentChapter(st);
    const done = allCleared(st);
    ctx.fillStyle = this.ushi ? '#1a0c14' : this.night ? '#101020' : '#26352e';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, this.ushi ? '丑三つの侵攻' : this.night ? '深夜の侵攻' : '人間を攻める');

    // 章の選択
    CHAPTERS.forEach((ch, i) => {
      const open = ch.n <= cur;
      const r = { x: 24 + i * 208, y: 76, w: 198, h: 64 };
      ui.button(ctx, r, open ? `第${ch.n}章 ${ch.name}` : `第${ch.n}章 ？？？`, () => { this.chapter = ch.n; this.selected = null; }, { size: 18, fill: this.chapter === ch.n ? '#b0503f' : '#3d3552', enabled: open, id: `章${ch.n}` });
    });
    if (done) {
      // 昼 → 深夜 → 丑三つ（深夜をすべて落としていれば）→ 昼 の順に切り替える
      const canUshi = nightCleared(st);
      const nextLabel = !this.night ? '深夜の侵攻へ' : !this.ushi && canUshi ? '丑三つの侵攻へ' : '昼の侵攻へ';
      ui.button(ctx, { x: W - 216, y: 76, w: 196, h: 64 }, nextLabel, () => {
        if (!this.night) this.night = true;
        else if (!this.ushi && canUshi) this.ushi = true;
        else { this.night = false; this.ushi = false; }
        this.selected = null;
      }, { size: 20, fill: nextLabel.startsWith('丑') ? '#7a2b4a' : '#2b3b78', id: '深夜切替' });
    }

    // ステージ（道でつなぐ）
    const stages = STAGES.filter((s) => s.chapter === this.chapter).map((s) => (this.ushi ? ushiStage(s) : this.night ? nightStage(s) : s));
    const pos = (i) => ({ x: 140 + i * 250, y: 300 + (i % 2 ? -50 : 40) });
    ctx.strokeStyle = '#c9b88a';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    stages.forEach((s, i) => { const p = pos(i); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
    ctx.stroke();
    const book = this.ushi ? st.invasion.ushi : this.night ? st.invasion.night : st.invasion.cleared;
    stages.forEach((s, i) => {
      const p = pos(i);
      const base = STAGES.find((b) => b.id === (s.baseId || s.id));
      const open = stageOpen(st, base, this.ushi ? 'ushi' : this.night);
      const cleared = !!book[base.id];
      const r = { x: p.x - 100, y: p.y - 60, w: 200, h: 120 };
      panel(ctx, r, { fill: cleared ? '#3d5048' : open ? '#5a4a80' : '#2a2438', stroke: this.selected === s.id ? '#ffd35c' : 'rgba(255,255,255,0.3)' });
      ctx.save();
      if (!open) ctx.globalAlpha = 0.45;
      text(ctx, `${s.chapter}-${s.index}`, r.x + 14, r.y + 22, { size: 16, color: '#c9c0da' });
      text(ctx, s.boss ? 'ボス' : '', r.x + r.w - 14, r.y + 22, { size: 16, align: 'right', color: '#ff9a8a' });
      text(ctx, s.name, p.x, p.y - 6, { size: 20, align: 'center', maxW: r.w - 16 });
      text(ctx, `目安 レベル${s.level}`, p.x, p.y + 22, { size: 15, align: 'center', bold: false, color: '#c9c0da' });
      text(ctx, cleared ? '落とした' : open ? '攻められる' : 'まだ行けない', p.x, p.y + 44, { size: 15, align: 'center', color: cleared ? '#6fd08c' : open ? '#ffd35c' : '#8a84a0' });
      ctx.restore();
      if (open) ui.hit(r, () => { this.selected = s.id; game.sfx('tap'); }, `ステージ${s.chapter}-${s.index}`);
    });
    text(ctx, this.night
      ? `${this.ushi ? '丑三つ' : '深夜'}に落とした拠点 ${Object.keys(book).length} / ${STAGES.length}　決まり: 同じ仲間は場に1体まで。同じ仲間を続けて出すと、再出撃が延びる${this.ushi ? '' : nightCleared(st) ? '' : '　（深夜をすべて落とすと、丑三つの侵攻が開く）'}`
      : `落とした拠点 ${Object.keys(st.invasion.cleared).length} / ${STAGES.length}　拠点を落とすと、土地を取り戻して隠れ里が広がる`, 30, 170, { size: 17, bold: false, color: '#d8d0e8', maxW: W - 60 - (done && !this.night ? 300 : 0) });
    // 特別ステージ（第5章クリア後。昼の地図に出る。何度でも挑めて、負けても何も失わない）
    if (done && !this.night) {
      SPECIAL_STAGES.forEach((s, i) => {
        const cleared = !!(st.invasion.special || {})[s.id];
        ui.button(ctx, { x: W - 300, y: 148 + i * 50, w: 280, h: 44 }, `${cleared ? '★' : '☆'} 特別: ${s.name}`, () => { this.selected = s.id; }, { size: 18, fill: this.selected === s.id ? '#b0503f' : '#6a3a78', id: `特別${s.id}` });
      });
    }

    const sel = stages.find((s) => s.id === this.selected) || (done && !this.night ? SPECIAL_STAGES.find((s) => s.id === this.selected) : null);
    if (sel) this.drawDetail(ctx, sel);
    else text(ctx, 'ステージをえらんでください', W / 2, 560, { size: 22, align: 'center', color: '#c9c0da', bold: false });
  }

  drawDetail(ctx, s) {
    const game = this.game;
    const st = game.state;
    const p = { x: 24, y: 440, w: W - 48, h: 262 };
    panel(ctx, p, { fill: 'rgba(15,10,25,0.9)' });
    text(ctx, `${s.name}`, p.x + 24, p.y + 34, { size: 28, maxW: 420 });
    text(ctx, `目安 レベル${s.level}　${s.fortName}を落とせば勝ち`, p.x + 24, p.y + 72, { size: 17, bold: false, color: '#c9c0da', maxW: 440 });
    if (s.special) {
      // だれが進化できるステージか
      const who = IDKS.filter((y) => y.forms[3] && y.forms[3].evolveBy && y.forms[3].evolveBy.stage === s.id).map((y) => y.name).join('・');
      text(ctx, `高難度。何度でも挑める（負けても何も失わない）。落とすと、${who}がレベル${CONFIG.growth.form4Level}以上で第4形態に進化できる`, p.x + 520, p.y + 160, { size: 13, bold: false, color: '#ffd35c', maxW: 690 });
    }
    drawOrb(ctx, p.x + 36, p.y + 108, 11);
    text(ctx, `報酬 霊玉 ${s.reward.orbs * (s.ushi ? CONFIG.rewards.ushiMul : s.night ? CONFIG.rewards.nightMul : 1)}（はじめて落とすと2倍）`, p.x + 54, p.y + 108, { size: 17, color: '#bfeaff', maxW: 400 });
    // 出てくる人間（会ったことのない相手は影）
    text(ctx, s.special ? '出てくる相手' : '出てくる人間', p.x + 24, p.y + 150, { size: 17, color: '#ffd35c' });
    const ids = [...new Set([...s.spawn.table.map((e) => e.id), ...(s.boss ? [s.boss] : [])])];
    ids.forEach((id, i) => {
      const e = ENEMY_BY_ID[id];
      const seen = s.special ? !!(st.invasion.special || {})[s.id] : st.humans[id] != null; // 特別ステージの相手は人間ではないので、クリアしたかどうかで見せる
      const x = p.x + 54 + i * 76;
      drawHuman(ctx, { id, name: e.name, color: e.color, x, y: p.y + 200, r: 22, silhouette: !seen });
      if (seen) drawRole(ctx, e.role, x - 22, p.y + 176, 7);
      text(ctx, seen ? e.name : '？？？', x, p.y + 240, { size: 12, align: 'center', bold: false, maxW: 74 });
    });
    // 出撃する仲間
    text(ctx, '出撃する仲間', p.x + 520, p.y + 34, { size: 17, color: '#ffd35c' });
    // ボスとの相性（data/fit.js の boss）: 得意な仲間は少し強く、苦手な仲間は少し弱くなる。昼のボス戦だけ
    const aff = (FIT.boss || {})[s.id] || null;
    if (aff) text(ctx, 'ボスとの相性あり（得意は少し強く、苦手は少し弱くなる）', p.x + 640, p.y + 35, { size: 13, bold: false, color: '#c9c0da', maxW: 560 });
    st.party.forEach((id, i) => {
      const d = IDK_BY_ID[id];
      drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: d.color, x: p.x + 554 + i * 78, y: p.y + 90, r: 30 });
      text(ctx, `Lv${st.idk[id].level}`, p.x + 554 + i * 78, p.y + 136, { size: 14, align: 'center', color: st.idk[id].level >= s.level - 2 ? '#c9c0da' : '#ff9a8a' });
      const m = aff && aff[id];
      if (m && m >= 1.05) text(ctx, '得意', p.x + 554 + i * 78, p.y + 154, { size: 13, align: 'center', color: '#6fd08c' });
      if (m && m <= 0.95) text(ctx, '苦手', p.x + 554 + i * 78, p.y + 154, { size: 13, align: 'center', color: '#ff9a8a' });
    });
    ui.button(ctx, { x: p.x + 520, y: p.y + 170, w: 230, h: 72 }, '編成を変える', () => game.go('formation', { returnTo: 'map', target: { mode: 'invasion', stageId: this.selected } }), { size: 22, fill: '#5a4a80' });
    ui.button(ctx, { x: p.x + 770, y: p.y + 170, w: 230, h: 72 }, '出撃', () => game.go('battle', { mode: 'invasion', stageId: s.id }), { size: 30, fill: '#b0503f' });
    ui.button(ctx, { x: p.x + 1020, y: p.y + 170, w: 190, h: 72 }, 'とじる', () => { this.selected = null; }, { size: 22 });
  }
}
