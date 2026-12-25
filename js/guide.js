// はじめの案内（押す場所を光らせる）と、はじめて出てくる仕組みの説明（最初の1回だけ）。
// どちらも、画面を描いたあとに上から重ねる（js/main.js）。文は data/text.js の GUIDE と TIPS。
// 案内は、進み具合から「いまの一歩」を決める（順番: 最初の戦闘 → 最初の腕試し → 家 → 店 → 生産の受け取り → レベル上げ）。
import { H, W, FULL } from './screen.js';
import { levelCost } from '../data/config.js';
import { IDK_BY_ID } from '../data/idk.js';
import { GUIDE, TIPS, TUTORIAL, fill } from '../data/text.js';
import { affinityOf, isHouse, isShop, pendingStock, sizeOf, vacancy } from './townLogic.js';
import { font, panel, rr, text, wrapText } from './draw.js';
import { ui } from './ui.js';
import { worksAt } from './city.js';

const STEPS = ['trial', 'house', 'shop', 'collect', 'level'];
const off = () => !!globalThis.__noGuide; // 動作確認のとき、案内を出さない

export function guideOn(state) {
  return !!state && !!state.guide && !state.guide.done && !off() && state.tutorial >= TUTORIAL.length;
}
const homeless = (st) => Object.keys(st.idk).find((id) => !st.town.cells.some((c) => c.residents.some((r) => r.id === id)));
const jobless = (st) => Object.keys(st.idk).find((id) => !st.town.cells.some((c) => worksAt(c, id)));

// いまの一歩。することが無ければ null。
function currentStep(st) {
  const f = st.guide.flags;
  if (!st.invasion.cleared['1-1']) return 'battle';
  if (!f.trial) return 'trial';
  if (!f.house && homeless(st)) return 'house';
  if (!f.shop && jobless(st) && st.town.cells.some(isShop)) return 'shop';
  if (!f.collect && pendingStock(st) > 0) return 'collect';
  const lead = st.idk[st.party[0]];
  if (!f.level && lead && st.orbs >= levelCost(lead.level)) return 'level';
  return null;
}

// 光らせる場所と、添える文。{ label（ボタンの名前）| cell（街の建物）, text, side }
export function guideHint(game) {
  const st = game.state;
  const sc = game.scene;
  const name = sc.constructor.name;
  const step = currentStep(st);
  if (!step) return null;
  const G = GUIDE[step];
  const town = name === 'TownScene' || name === 'Town3DScene';
  if (name === 'ResultScene') return { label: 'ホームへ', text: GUIDE.back };
  if (town && (sc.mode !== 'view' || (name === 'Town3DScene' && !sc.view))) return null;
  const leave = town && !sc.selected ? { label: 'ホーム', text: GUIDE.back } : null;
  if (step === 'battle') {
    if (name === 'HomeScene') return { label: '人間を攻める', text: G.home, side: 'left' };
    if (name === 'MapScene') return sc.selected ? { label: '出撃', text: G.go } : { label: 'ステージ1-1', text: G.pick };
    return leave;
  }
  if (step === 'trial') {
    if (name === 'HomeScene') return { label: '仲間を探す', text: G.home, side: 'left' };
    if (name === 'RumorScene') return sc.selected ? { label: '出発', text: G.go } : { label: '噂0', text: G.pick };
    if (name === 'InvestigateScene') {
      if (sc.phase === 'site') {
        const i = sc.spots.findIndex((s) => !s.done);
        return sc.picksLeft > 0 && i >= 0 ? { label: `場所${i}`, text: G.spot } : { label: '先へ進む', text: G.next };
      }
      if (sc.phase === 'encounter' && sc.step === 3) return { label: '戦う', text: G.fight };
    }
    return leave;
  }
  if (step === 'house' || step === 'shop') {
    const id = step === 'house' ? homeless(st) : jobless(st);
    const who = { name: IDK_BY_ID[id].name };
    if (name === 'HomeScene') return { label: '街', text: fill(G.home, who), side: 'left' };
    if (!town) return null;
    const cells = st.town.cells;
    if (step === 'house') {
      if (sc.chooser === 'owner') return { label: `住人:${id}`, text: fill(G.pick, who) };
      if (sc.selected && isHouse(sc.selected) && vacancy(sc.selected) > 0) return { label: '住人', text: G.btn };
      if (sc.selected) return null;
      const cell = cells.find((c) => isHouse(c) && vacancy(c) > 0);
      return cell ? { cell, text: G.cell } : { label: '建てる', text: G.build, side: 'left' };
    }
    if (sc.chooser === 'worker') return { label: `店員:${id}`, text: fill(G.pick, who) };
    if (sc.selected && isShop(sc.selected)) return { label: '店員', text: G.btn };
    if (sc.selected) return null;
    const cell = cells.find((c) => isShop(c) && affinityOf(id, c.type) === 'good') || cells.find((c) => isShop(c) && !c.worker) || cells.find(isShop);
    return { cell, text: G.cell };
  }
  if (step === 'collect') {
    if (name === 'HomeScene') return { label: '街', text: G.home, side: 'left' };
    if (town && !sc.selected) return { label: 'まとめて受け取る', text: G.btn, side: 'left' };
    return null;
  }
  if (step === 'level') {
    if (name === 'HomeScene') return { label: '育成', text: G.home, side: 'left' };
    if (name === 'TrainingScene') return { label: 'レベルを上げる', text: G.btn };
    return leave;
  }
  return null;
}

export function drawGuide(ctx, game, t) {
  const st = game.state;
  if (!guideOn(st) || game.tips.length) return;
  const f = st.guide.flags;
  // ひととおり済んだら（または第1章を越えたら）、案内は終わり
  if (STEPS.every((k) => f[k]) || st.invasion.cleared['1-5']) {
    st.guide.done = true;
    game.toast(GUIDE.done, 3.5);
    game.save();
    return;
  }
  const h = guideHint(game);
  if (!h) return;
  let rect = null;
  if (h.label) {
    let i = ui.regions.length - 1;
    while (i >= 0 && ui.regions[i].label !== h.label) i--;
    if (i < 0) return;
    // 上に窓（画面ぜんたいの下敷き）が重なっていれば、出さない
    for (let k = i + 1; k < ui.regions.length; k++) { const r = ui.regions[k].rect; if (!ui.regions[k].button && r.w >= FULL.w - 1 && r.h >= H - 1) return; }
    rect = ui.regions[i].rect;
  } else if (h.cell) {
    const s = sizeOf(h.cell);
    const p = game.scene.toScreen(h.cell.x + s / 2, h.cell.y + s / 2);
    if (!p) return;
    rect = { x: p.x - 46, y: p.y - 46, w: 92, h: 92 };
  }
  if (!rect) return;
  // 光る枠
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  ctx.save();
  ctx.shadowColor = '#ffe9a0';
  ctx.shadowBlur = 12 + pulse * 14;
  ctx.strokeStyle = `rgba(255,211,92,${0.7 + 0.3 * pulse})`;
  ctx.lineWidth = 5;
  rr(ctx, rect.x - 5 - pulse * 3, rect.y - 5 - pulse * 3, rect.w + 10 + pulse * 6, rect.h + 10 + pulse * 6, 14);
  ctx.stroke();
  ctx.restore();
  // 添える文と「やめる」
  font(ctx, 19);
  const tw = Math.min(520, ctx.measureText(h.text).width);
  const pw = tw + 36 + 96;
  const ph = 46;
  let px = rect.x + rect.w / 2 - pw / 2;
  let py = rect.y - ph - 16;
  if (h.side === 'left' && rect.x - pw - 18 > FULL.x + 8) { px = rect.x - pw - 18; py = rect.y + rect.h / 2 - ph / 2; }
  else if (py < 66) py = rect.y + rect.h + 16;
  px = Math.max(FULL.x + 10, Math.min(FULL.x + FULL.w - 10 - pw, px));
  py = Math.max(64, Math.min(H - ph - 6, py));
  panel(ctx, { x: px, y: py, w: pw, h: ph }, { fill: 'rgba(20,14,34,0.95)', stroke: '#ffd35c', radius: 23 });
  text(ctx, h.text, px + 20, py + ph / 2 + 1, { size: 19, maxW: tw });
  ui.button(ctx, { x: px + pw - 92, y: py + 6, w: 84, h: ph - 12 }, 'やめる', () => {
    st.guide.done = true;
    game.toast(GUIDE.skipped, 4);
    game.save();
  }, { size: 14, fill: '#3d3552', id: GUIDE.skip });
}

// ---- はじめて出てくる仕組みの説明 ----
export function queueTip(game, key) {
  const g = game.state && game.state.guide;
  if (!g || off() || g.tips.all || g.tips[key] || !TIPS[key] || game.tips.includes(key)) return;
  game.tips.push(key);
}
export function drawTip(ctx, game) {
  const key = game.tips[0];
  if (!key) return;
  const tip = TIPS[key];
  ui.block(ctx, 0.55);
  const r = { x: W / 2 - 430, y: 230, w: 860, h: 230 };
  panel(ctx, r, { fill: 'rgba(20,14,34,0.97)', stroke: '#ffd35c' });
  text(ctx, `はじめての「${tip.title}」`, r.x + 30, r.y + 38, { size: 22, color: '#ffd35c' });
  wrapText(ctx, tip.text, r.x + 30, r.y + 82, r.w - 60, 32, { size: 21 });
  text(ctx, '▼ タップでとじる', r.x + r.w - 24, r.y + r.h - 22, { size: 16, align: 'right', color: '#9fe0ff', bold: false });
  ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => {
    game.tips.shift();
    game.state.guide.tips[key] = true;
    game.sfx('tap');
    game.save();
  }, 'dialog');
}
