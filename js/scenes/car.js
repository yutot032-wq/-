import { FULL, W } from '../screen.js';
// 朧車の強化（追加仕様08 P4-4）。霊玉を払って、7つの項目を1段階ずつ上げる。ずっと残る。
// 数値は data/config.js の carUp。章の進みに合わせて、上げられる段階に上限がある。強化するたびに、朧車の見た目が少し立派になる。
import { CONFIG } from '../../data/config.js';
import { carCap, carInfo, carStats, carTotal, carUpBlock, carUpgrade, mark } from '../state.js';
import { currentChapter } from '../progress.js';
import { drawCar, drawOrb, panel, text } from '../draw.js';
import { ui, drawHeader } from '../ui.js';

const H = CONFIG.screen.h;
const UP = CONFIG.carUp;
// その項目の、いまの値と次の値を、読める形にする
const show = {
  regen: (s) => `毎秒 ${s.regen}`,
  cap: (s) => `${s.cap}`,
  lantern: (s) => `${s.lanterns}つ`,
  crew: (s) => `${s.fieldMax}体`,
  body: (s) => `${s.hp}`,
  reward: (s) => `${Math.round(s.rewardMul * 100)}%`,
  redeploy: (s) => `${Math.round((1 - s.redeployMul) * 100)}%短い`,
};

export class CarScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.flash = 0; // 強化した瞬間の光
    game.tip('car'); // はじめての「朧車の強化」の説明
  }
  update(dt) { this.t += dt; if (this.flash > 0) this.flash -= dt; }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '朧車');
    const chapter = currentChapter(st);
    const cap = carCap(chapter);
    const now = carInfo(st);
    // 左: 朧車の絵と、いまの数値
    const p = { x: 24, y: 76, w: 430, h: 624 };
    panel(ctx, p, { fill: '#2a2438' });
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,236,160,${Math.min(0.5, this.flash)})`; ctx.fillRect(p.x, p.y, p.w, p.h); }
    drawCar(ctx, p.x + p.w / 2 + 10, p.y + 300, this.t, 1.9, carTotal(st));
    text(ctx, `強化の合計 ${carTotal(st)} / ${UP.items.length * UP.max}`, p.x + p.w / 2, p.y + 340, { size: 20, align: 'center', color: '#ffd35c' });
    const rows = [['体力', now.hp], ['霊力の上限', now.cap], ['霊力の回復', `毎秒 ${now.regen}`], ['場の上限', `${now.fieldMax}体`], ['はじめから灯っている提灯', `${now.lanterns}つ`]];
    rows.forEach(([k, v], i) => {
      text(ctx, k, p.x + 30, p.y + 386 + i * 34, { size: 18, bold: false, color: '#c9c0da' });
      text(ctx, `${v}`, p.x + p.w - 30, p.y + 386 + i * 34, { size: 20, align: 'right' });
    });
    text(ctx, chapter < 5 ? `いまは第${chapter}章: どの項目も ${cap}段階まで。章が進むと、さらに上げられる` : 'どの項目も、最後の段階まで上げられる', p.x + p.w / 2, p.y + 580, { size: 15, align: 'center', bold: false, color: '#9fe0ff', maxW: p.w - 30 });
    // 右: 7つの項目
    UP.items.forEach((it, i) => {
      const r = { x: 474, y: 76 + i * 89, w: 782, h: 82 };
      const lv = st.car[it.id] || 0;
      const block = carUpBlock(st, it.id, chapter);
      panel(ctx, r, { fill: '#2a2438', stroke: block ? 'rgba(255,255,255,0.2)' : 'rgba(255,211,92,0.6)' });
      text(ctx, it.name, r.x + 20, r.y + 26, { size: 22 });
      text(ctx, it.text, r.x + 20, r.y + 58, { size: 15, bold: false, color: '#c9c0da', maxW: 330 });
      // 段階の印（上げられる段階までは明るい枠、その先は暗い枠）
      for (let k = 0; k < UP.max; k++) {
        ctx.fillStyle = k < lv ? '#ffb84a' : k < cap ? '#4a4258' : '#2f2a3c';
        ctx.fillRect(r.x + 190 + k * 17, r.y + 16, 13, 18);
      }
      const next = lv < UP.max ? carStats({ ...st.car, [it.id]: lv + 1 }) : null;
      text(ctx, next ? `${show[it.id](now)} → ${show[it.id](next)}` : `${show[it.id](now)}（最大）`, r.x + 480, r.y + 41, { size: 18, align: 'center', color: next ? '#9fe0ff' : '#ffd35c', maxW: 210 });
      const label = block === 'max' ? '最大' : block === 'chapter' ? `第${Math.min(5, chapter + 1)}章から` : `強化（霊玉${UP.cost(lv)}）`;
      ui.button(ctx, { x: r.x + r.w - 196, y: r.y + 14, w: 182, h: 54 }, label, () => {
        if (!carUpgrade(st, it.id, chapter)) return;
        mark(st, 'car');
        this.flash = 0.6;
        game.sfx('level_up');
        game.save();
      }, { size: 17, fill: '#2b5b78', enabled: !block, id: `強化:${it.id}` });
    });
  }
}
