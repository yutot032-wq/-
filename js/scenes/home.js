// ホーム画面（拠点）。
import { CONFIG } from '../../data/config.js';
import { YOKAI_BY_ID } from '../../data/yokai.js';
import { TIME_NAMES, formCheck, ownedIds, rankOf, timeOfDay, yokaiName } from '../state.js';
import { pendingStock, tickTown } from '../townLogic.js';
import { ensureRumors, nextHint } from '../progress.js';
import { TINT, drawBar, drawCar, drawSky, drawYokai, panel, text, wrapText } from '../draw.js';
import { ui, drawDialog, drawOrbs } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const GROUND = 560;

// はじめて遊ぶときの案内
const TUTORIAL = [
  'ようこそ、未確認大都市へ。ここは、怪異だけが住む（予定の）街です。いまのところ、ほぼ空き地です。',
  'あなたは調査員。うわさを調べて怪異に会い、戦って、仲間にします。仲間になった怪異は、この街の住民になります。',
  '怪異にはそれぞれ3つのルール（弱点・禁じ手・作法）があります。3つとも守って勝つと、かならず仲間になります。',
  'ルールは、現場を調べるとわかります。知らないままでも戦えますが、仲間にできるかは運まかせです。何度でも挑めます。',
  '戦闘では、霊力がたまったら下のボタンで仲間を出します。「進め／待て」で、仲間を前へ出すか手前で待たせるかを切り替えられます。車に積んだ道具は、ボスが出てから使えます。',
  '最初の仲間は、人面犬と河童。まずは「調査に出る」から、うわさを選んでみましょう。',
];

export class HomeScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.speech = null;
    this.speechT = 0;
    this.lineIndex = 0;
    tickTown(game.state);
    ensureRumors(game.state);
  }
  update(dt) {
    this.t += dt;
    if (this.speechT > 0) this.speechT -= dt;
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const tod = timeOfDay();

    // 背景: 街の入口
    drawSky(ctx, tod, 0, 0, W, GROUND);
    ctx.fillStyle = tod === 'night' ? '#141024' : '#3a3550';
    for (let i = 0; i < 7; i++) {
      const h = 80 + ((i * 47) % 90);
      const x = 430 + i * 52;
      ctx.fillRect(x, GROUND - h, 46, h);
      if (tod === 'night' || tod === 'evening') {
        ctx.fillStyle = '#ffd35c';
        ctx.fillRect(x + 8, GROUND - h + 16, 10, 12);
        ctx.fillRect(x + 26, GROUND - h + 44, 10, 12);
        ctx.fillStyle = tod === 'night' ? '#141024' : '#3a3550';
      }
    }
    // 入口の看板
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(440, GROUND - 190, 14, 190);
    ctx.fillRect(740, GROUND - 190, 14, 190);
    panel(ctx, { x: 430, y: GROUND - 230, w: 334, h: 56 }, { fill: '#e8dcc0', stroke: '#5a4030', radius: 8 });
    text(ctx, CONFIG.title, 597, GROUND - 201, { size: 32, align: 'center', color: '#3a2a20' });
    ctx.fillStyle = '#4a4458';
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#5a5468';
    ctx.fillRect(0, GROUND, W, 10);

    drawCar(ctx, 230, GROUND + 40, this.t, 1.3);
    // 編成の先頭の怪異
    const leadId = st.party[0];
    const lead = YOKAI_BY_ID[leadId];
    const lx = 400;
    const ly = GROUND + 4 + Math.sin(this.t * 2) * 3;
    drawYokai(ctx, { id: leadId, form: st.yokai[leadId].form, name: yokaiName(st, leadId), color: lead.color, x: lx, y: ly, r: 44, facing: 1 });
    ui.hit({ x: lx - 55, y: ly - 60, w: 110, h: 120 }, () => {
      this.speech = lead.lines[this.lineIndex++ % lead.lines.length];
      this.speechT = 3.5;
      game.sfx('tap');
    }, '先頭の怪異');
    if (TINT[tod]) {
      ctx.fillStyle = TINT[tod];
      ctx.fillRect(0, 0, W, H);
    }
    if (this.speechT > 0) {
      const r = { x: lx - 60, y: ly - 190, w: 380, h: 96 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
      wrapText(ctx, this.speech, r.x + 18, r.y + 30, r.w - 36, 30, { size: 20, color: '#1d1826' });
    }

    // 上部: ランクと霊玉
    ctx.fillStyle = 'rgba(15,10,25,0.75)';
    ctx.fillRect(0, 0, W, 60);
    const rank = rankOf(st);
    text(ctx, `調査員ランク ${rank}`, 20, 31, { size: 24 });
    drawBar(ctx, 220, 26, 160, 10, (st.rankExp % CONFIG.rank.expPerRank) / CONFIG.rank.expPerRank, '#ffd35c');
    text(ctx, `いまは${TIME_NAMES[tod]}`, 640, 31, { size: 20, align: 'center', color: '#c9c0da', bold: false });
    drawOrbs(ctx, st.orbs, W - 20, 31);

    // ボタン
    const canForm = ownedIds(st).some((id) => formCheck(st, id).ok);
    const bx = 830;
    ui.button(ctx, { x: bx, y: 90, w: 420, h: 130 }, '調査に出る', () => game.go('rumor'), { size: 44, fill: '#b0503f', badge: st.rumorsNew });
    const small = [
      ['街', 'town', pendingStock(st) > 0],
      ['編成', 'formation', false],
      ['育成', 'training', canForm],
      ['図鑑', 'zukan', false],
    ];
    small.forEach(([label, scene, badge], i) => {
      const r = { x: bx + (i % 2) * 215, y: 240 + Math.floor(i / 2) * 105, w: 205, h: 92 };
      ui.button(ctx, r, label, () => game.go(scene, { returnTo: 'home' }), { size: 32, fill: '#5a4a80', badge, enabled: game.hasScene(scene) });
    });
    ui.button(ctx, { x: bx + 215, y: 455, w: 205, h: 60 }, '設定', () => game.go('settings'), { size: 24, enabled: game.hasScene('settings') });

    // 次にやることの案内
    const hint = { x: 20, y: 640, w: 790, h: 64 };
    panel(ctx, hint, { fill: 'rgba(15,10,25,0.8)', radius: 10 });
    text(ctx, 'ヒント', hint.x + 16, hint.y + 32, { size: 16, color: '#ffd35c' });
    wrapText(ctx, nextHint(st), hint.x + 78, hint.y + 22, hint.w - 92, 24, { size: 17 });

    if (st.tutorial < TUTORIAL.length) {
      ui.block(ctx, 0.45);
      drawDialog(ctx, '案内', TUTORIAL[st.tutorial], () => {
        st.tutorial++;
        game.sfx('tap');
        if (st.tutorial >= TUTORIAL.length) game.save();
      });
    }
  }
}
