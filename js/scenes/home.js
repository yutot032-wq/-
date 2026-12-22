import { FULL, W } from '../screen.js';
// ホーム画面（拠点）。隠れ里の入口に朧車が停まっている。
import { CONFIG } from '../../data/config.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { CHAPTERS } from '../../data/stages.js';
import { IDK_LINES, TUTORIAL } from '../../data/text.js';
import { TIME_NAMES, formCheck, idkName, ownedIds, timeOfDay } from '../state.js';
import { pendingStock, tickTown } from '../townLogic.js';
import { allCleared, currentChapter, ensureRumors, nextHint } from '../progress.js';
import { TINT, drawCar, drawIdk, drawSky, panel, text, wrapText } from '../draw.js';
import { ui, drawDialog, drawOrbs } from '../ui.js';

const H = CONFIG.screen.h;
const GROUND = 560;

export class HomeScene {
  static layout = 'wide'; // 横幅いっぱいを使う
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.speech = null;
    this.speechT = 0;
    this.lineIndex = 0;
    tickTown(game.state);
    ensureRumors(game.state);
    this.refresh();
  }
  // ヒントとお知らせの印は、1秒に1回だけ調べる（毎フレーム調べ直さない）
  refresh() {
    const st = this.game.state;
    this.info = { hint: nextHint(st), stock: pendingStock(st) > 0, canForm: ownedIds(st).some((id) => formCheck(st, id).ok) };
    this.infoT = 1;
  }
  update(dt) {
    this.t += dt;
    if (this.speechT > 0) this.speechT -= dt;
    if ((this.infoT -= dt) <= 0) this.refresh();
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    const tod = timeOfDay();
    const done = allCleared(st);

    // 背景: 隠れ里の入口（人間がいなくなると、大都市になっている）
    drawSky(ctx, tod, FULL.x, 0, FULL.w, GROUND);
    const night = tod === 'night' || tod === 'evening';
    const count = (done ? 14 : 4 + Object.keys(st.invasion.cleared).length / 3) + Math.floor((W - 1280) / (done ? 30 : 52)); // 横に広い画面では、街なみも右へ延びる
    for (let i = 0; i < count; i++) {
      const h = (done ? 150 : 60) + ((i * 47) % (done ? 190 : 70));
      const x = 430 + i * (done ? 30 : 52);
      ctx.fillStyle = tod === 'night' ? '#141024' : '#3a3550';
      ctx.fillRect(x, GROUND - h, done ? 28 : 46, h);
      if (night) {
        ctx.fillStyle = '#ffd35c';
        ctx.fillRect(x + 6, GROUND - h + 16, 8, 10);
        ctx.fillRect(x + 16, GROUND - h + 44, 8, 10);
      }
    }
    ctx.fillStyle = '#5a4030';
    ctx.fillRect(440, GROUND - 190, 14, 190);
    ctx.fillRect(740, GROUND - 190, 14, 190);
    panel(ctx, { x: 430, y: GROUND - 230, w: 334, h: 56 }, { fill: '#e8dcc0', stroke: '#5a4030', radius: 8 });
    text(ctx, st.townName || (done ? CONFIG.title : '隠れ里'), 597, GROUND - 201, { size: 32, align: 'center', color: '#3a2a20', maxW: 320 });
    ctx.fillStyle = '#4a4458';
    ctx.fillRect(FULL.x, GROUND, FULL.w, H - GROUND);
    ctx.fillStyle = '#5a5468';
    ctx.fillRect(FULL.x, GROUND, FULL.w, 10);

    drawCar(ctx, 230, GROUND + 40, this.t, 1.3);
    // 編成の先頭のIDK
    const leadId = st.party[0];
    const lead = IDK_BY_ID[leadId];
    const lx = 400;
    const ly = GROUND + 4 + Math.sin(this.t * 2) * 3;
    drawIdk(ctx, { id: leadId, form: st.idk[leadId].form, name: idkName(st, leadId), color: lead.color, x: lx, y: ly, r: 44, facing: 1 });
    ui.hit({ x: lx - 55, y: ly - 60, w: 110, h: 120 }, () => {
      this.speech = IDK_LINES[leadId].home; // ホームでタップしたときの台詞（data/text.js）
      this.speechT = 3.5;
      game.sfx('tap');
    }, '先頭のIDK');
    if (TINT[tod]) {
      ctx.fillStyle = TINT[tod];
      ctx.fillRect(FULL.x, 0, FULL.w, H);
    }
    if (this.speechT > 0) {
      const r = { x: lx - 60, y: ly - 190, w: 380, h: 96 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
      wrapText(ctx, this.speech, r.x + 18, r.y + 30, r.w - 76, 30, { size: 20, color: '#1d1826' });
    }

    // 上部: 現在の章と霊玉
    ctx.fillStyle = 'rgba(15,10,25,0.75)';
    ctx.fillRect(FULL.x, 0, FULL.w, 60);
    const ch = currentChapter(st);
    text(ctx, done ? '人間のいなくなった世界' : `第${ch}章　${CHAPTERS[ch - 1].name}`, 20, 31, { size: 24 });
    text(ctx, `いまは${TIME_NAMES[tod]}`, W / 2, 31, { size: 20, align: 'center', color: '#c9c0da', bold: false });
    drawOrbs(ctx, st.orbs, W - 20, 31);

    // ボタン
    const { canForm, stock, hint: hintText } = this.info;
    const bx = W - 450; // ボタンは画面の右端から
    ui.button(ctx, { x: bx, y: 76, w: 420, h: 96 }, '仲間を探す', () => game.go('rumor'), { size: 38, fill: '#5a7a4a', badge: st.rumorsNew });
    ui.button(ctx, { x: bx, y: 184, w: 420, h: 96 }, '人間を攻める', () => game.go('map'), { size: 38, fill: '#b0503f', enabled: game.hasScene('map') });
    const small = [
      ['街', 'town', stock],
      ['編成', 'formation', false],
      ['育成', 'training', canForm],
      ['図鑑', 'zukan', false],
    ];
    small.forEach(([label, scene, badge], i) => {
      const r = { x: bx + (i % 2) * 215, y: 296 + Math.floor(i / 2) * 96, w: 205, h: 84 };
      ui.button(ctx, r, label, () => game.go(scene, { returnTo: 'home' }), { size: 30, fill: '#5a4a80', badge, enabled: game.hasScene(scene) });
    });
    ui.button(ctx, { x: bx + 215, y: 490, w: 205, h: 54 }, '設定', () => game.go('settings'), { size: 22 });

    // 次にやることの案内
    const hint = { x: 20, y: 640, w: 790, h: 64 };
    panel(ctx, hint, { fill: 'rgba(15,10,25,0.8)', radius: 10 });
    text(ctx, 'ヒント', hint.x + 16, hint.y + 32, { size: 16, color: '#ffd35c' });
    wrapText(ctx, hintText, hint.x + 78, hint.y + 22, hint.w - 92, 24, { size: 17 });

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
