import { FULL, W } from '../screen.js';
// タイトル画面。
import { CONFIG } from '../../data/config.js';
import { IDKS } from '../../data/idk.js';
import { hasSave, loadState, newState, restoredFrom } from '../state.js';

const stamp = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}時${String(d.getMinutes()).padStart(2, '0')}分`; };
import { drawSky, drawIdk, text } from '../draw.js';
import { ui, drawConfirm } from '../ui.js';
import { AWAY_MIN, lastSeenOf } from '../away.js';

const H = CONFIG.screen.h;

export class TitleScene {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.confirm = false;
  }
  update(dt) { this.t += dt; }
  start() {
    this.game.state = newState();
    this.game.save();
    this.game.go('story', { id: 'opening', next: { scene: 'home' } }); // 冒頭の紙芝居（飛ばせる）
  }
  draw(ctx) {
    const game = this.game;
    drawSky(ctx, 'night', FULL.x, 0, FULL.w, H);
    ctx.save();
    ctx.translate(Math.floor(FULL.x / 82) * 82, 0); // 街なみは、画面の左端から右端まで並べる
    // 街の影
    ctx.fillStyle = '#0d0a18';
    for (let i = 0; i < Math.ceil(FULL.w / 82) + 1; i++) {
      const h = 90 + ((i * 53) % 110);
      ctx.fillRect(i * 82, H - 150 - h, 70, h + 150);
      ctx.fillStyle = `rgba(255,211,92,${0.25 + 0.2 * Math.sin(this.t * 0.7 + i)})`;
      ctx.fillRect(i * 82 + 14, H - 130 - h + 20, 12, 14);
      ctx.fillRect(i * 82 + 40, H - 130 - h + 60, 12, 14);
      ctx.fillStyle = '#0d0a18';
    }
    ctx.restore();
    // IDKの影がのぞく
    IDKS.forEach((y, i) => {
      drawIdk(ctx, { id: y.id, name: y.name, color: y.color, x: 90 + i * 122, y: H - 60 + Math.sin(this.t * 1.5 + i) * 6, r: 34, silhouette: true });
    });
    text(ctx, CONFIG.title, W / 2, 170, { size: 96, align: 'center', color: '#f4efe6', outline: true });
    text(ctx, 'IDKだけの隠れ里を、大都市へ。', W / 2, 250, { size: 26, align: 'center', color: '#c9c0da', bold: false });

    const saved = hasSave();
    ui.button(ctx, { x: W / 2 - 170, y: 320, w: 340, h: 70 }, 'つづきから', () => {
      const s = loadState();
      if (s) {
        game.state = s;
        // 30分以上あけて開いたときは、ホームの前に「るすのあいだ」を出す
        const from = lastSeenOf(s);
        if (from && Date.now() - from >= AWAY_MIN) game.go('away', { from }); else game.go('home');
        // 読み込みに失敗して、控えから戻したとき
        if (restoredFrom) { game.toast(`セーブデータが読めなかったので、${restoredFrom.gen}つ前の控え（${stamp(restoredFrom.t)}）から戻しました`, 8); game.save(); }
      } else game.toast('セーブデータを読めませんでした');
    }, { size: 28, fill: '#5a4a80', enabled: saved });
    ui.button(ctx, { x: W / 2 - 170, y: 405, w: 340, h: 70 }, 'はじめる', () => {
      if (saved) this.confirm = true; else this.start();
    }, { size: 28 });
    ui.button(ctx, { x: W / 2 - 170, y: 490, w: 340, h: 70 }, '引き継ぎ', () => game.openTransfer(), { size: 28 });

    if (this.confirm) {
      drawConfirm(ctx, 'いまのセーブデータを消して、\n最初からはじめますか？', () => this.start(), () => { this.confirm = false; }, '最初からはじめる');
    }
  }
}
