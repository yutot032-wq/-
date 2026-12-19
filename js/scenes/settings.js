// 設定: 音量、引き継ぎコード、データの消去。
import { CONFIG } from '../../data/config.js';
import { deleteSave } from '../state.js';
import { drawBar, panel, text } from '../draw.js';
import { ui, drawConfirm, drawHeader } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;

export class SettingsScene {
  constructor(game) {
    this.game = game;
    this.confirm = false;
  }
  update() {}
  setVolume(v) {
    const st = this.game.state;
    st.settings.volume = Math.max(0, Math.min(1, Math.round(v * 10) / 10));
    this.game.save();
    this.game.sfx('ok');
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(0, 0, W, H);
    drawHeader(ctx, game, '設定');

    const p = { x: 240, y: 110, w: 800, h: 130 };
    panel(ctx, p);
    const v = st.settings.volume;
    text(ctx, '効果音の音量', p.x + 30, p.y + 40, { size: 24 });
    text(ctx, v > 0 ? `${Math.round(v * 100)}%` : '消音', p.x + 30, p.y + 86, { size: 22, color: '#9fe0ff' });
    ui.button(ctx, { x: p.x + 300, y: p.y + 34, w: 80, h: 64 }, '−', () => this.setVolume(v - 0.1), { size: 34, id: '音量−' });
    drawBar(ctx, p.x + 400, p.y + 56, 260, 20, v, '#6fc3e8');
    ui.button(ctx, { x: p.x + 680, y: p.y + 34, w: 80, h: 64 }, '＋', () => this.setVolume(v + 0.1), { size: 34, id: '音量＋' });

    const q = { x: 240, y: 265, w: 800, h: 170 };
    panel(ctx, q);
    text(ctx, '引き継ぎコード', q.x + 30, q.y + 40, { size: 24 });
    text(ctx, 'セーブデータを文字にして書き出し、別の端末やブラウザで読み込めます。', q.x + 30, q.y + 80, { size: 17, bold: false, color: '#c9c0da', maxW: q.w - 60 });
    ui.button(ctx, { x: q.x + 30, y: q.y + 104, w: 360, h: 52 }, '引き継ぎコードを開く', () => game.openTransfer(), { size: 22, fill: '#5a4a80' });

    const r = { x: 240, y: 460, w: 800, h: 130 };
    panel(ctx, r);
    text(ctx, 'データを消す', r.x + 30, r.y + 40, { size: 24 });
    text(ctx, 'セーブデータを消して、タイトルに戻ります。元には戻せません。', r.x + 30, r.y + 80, { size: 17, bold: false, color: '#c9c0da' });
    ui.button(ctx, { x: r.x + 560, y: r.y + 38, w: 210, h: 56 }, 'データを消す', () => { this.confirm = true; }, { size: 20, fill: '#7a3a3a' });

    text(ctx, 'ゲームは自動で保存されます。', W / 2, 640, { size: 18, align: 'center', color: '#c9c0da', bold: false });

    if (this.confirm) {
      drawConfirm(ctx, 'セーブデータを消します。\n本当によいですか？', () => {
        deleteSave();
        game.state = null;
        game.go('title');
      }, () => { this.confirm = false; }, '消す');
    }
  }
}
