import { FULL, W } from '../screen.js';
// 設定: 音量、街の表示（平面／立体）、引き継ぎコード、データの消去。
import { CONFIG } from '../../data/config.js';
import { deleteSave, listBackups, restoreBackup } from '../state.js';
import { drawBar, panel, text } from '../draw.js';
import { ui, drawConfirm, drawHeader } from '../ui.js';
import { stamp } from '../timefmt.js';
import { FX_MODES } from '../../data/battleFx.js';

const H = CONFIG.screen.h;

export class SettingsScene {
  constructor(game) {
    this.game = game;
    this.confirm = false;
    this.backups = null; // 控えの一覧（開いているあいだ）
    this.restore = null; // 戻そうとしている控え
  }
  update() {}
  // 控えの一覧。えらぶと確認が出て、戻す（いまのデータは、1つ前の控えとして残る）
  drawBackups(ctx) {
    const game = this.game;
    ui.block(ctx);
    const p = { x: W / 2 - 400, y: 130, w: 800, h: 460 };
    panel(ctx, p, { fill: '#2a2438' });
    text(ctx, '控えから戻す', p.x + 30, p.y + 38, { size: 26, color: '#ffd35c' });
    text(ctx, '自動保存の控えを3つまで残しています（10分以上あいたときに1つ取る）。戻すと、いまのデータは「1つ前」の控えになります。', p.x + 30, p.y + 74, { size: 15, bold: false, color: '#c9c0da', maxW: p.w - 60 });
    this.backups.forEach((b, i) => {
      const r = { x: p.x + 30, y: p.y + 100 + i * 90, w: p.w - 60, h: 80 };
      panel(ctx, r, { fill: '#3a3350' });
      text(ctx, `${b.gen}つ前`, r.x + 20, r.y + 28, { size: 20, color: '#9fe0ff' });
      text(ctx, stamp(b.t), r.x + 110, r.y + 28, { size: 20 });
      text(ctx, `霊玉 ${b.orbs}　仲間 ${b.friends}体　落とした拠点 ${b.cleared}`, r.x + 20, r.y + 58, { size: 16, bold: false, color: '#c9c0da' });
      ui.button(ctx, { x: r.x + r.w - 170, y: r.y + 14, w: 150, h: 52 }, '戻す', () => { this.restore = b; }, { size: 20, fill: '#7a5a2a', id: `控え${b.gen}` });
    });
    if (!this.backups.length) text(ctx, 'まだ、控えがありません', W / 2, p.y + 220, { size: 20, align: 'center', color: '#c9c0da', bold: false });
    ui.button(ctx, { x: p.x + p.w - 230, y: p.y + p.h - 74, w: 200, h: 56 }, 'とじる', () => { this.backups = null; }, { size: 20, id: '控えをとじる' });
    if (this.restore) {
      const b = this.restore;
      drawConfirm(ctx, `${b.gen}つ前の控え（${stamp(b.t)}）に戻します。\nよいですか？`, () => {
        const st = restoreBackup(b.gen, game.state);
        this.restore = null;
        this.backups = null;
        if (!st) { game.toast('この控えは読めませんでした'); return; }
        game.state = st;
        game.go('home');
        game.toast(`${b.gen}つ前の控え（${stamp(b.t)}）に戻しました`, 4);
      }, () => { this.restore = null; }, '戻す');
    }
  }
  draw(ctx) {
    const game = this.game;
    const st = game.state;
    ctx.fillStyle = '#221c30';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    drawHeader(ctx, game, '設定');
    ui.button(ctx, { x: 520, y: 9, w: 200, h: 42 }, 'あそびかた', () => game.go('howto'), { size: 20, fill: '#b0503f' });
    // 画面の揺れ（戦闘で、大型の攻撃・ボスの登場・砦が落ちる瞬間に小さく揺れる）
    const shake = st.settings.shake !== false;
    ui.button(ctx, { x: 730, y: 9, w: 230, h: 42 }, `画面の揺れ: ${shake ? 'あり' : 'なし'}`, () => { st.settings.shake = !shake; game.save(); game.sfx('ok'); }, { size: 18, fill: shake ? '#5a4a80' : '#3d3552', id: '画面の揺れ' });
    // 演出（戦闘の見せ場の強さ）: はで ／ ふつう ／ ひかえめ（ひかえめでは、顔の帯と画面の白い光を出さない）。押すたびに切り替わる
    const fxNow = FX_MODES[st.settings.fx] ? st.settings.fx : 'normal';
    ui.button(ctx, { x: 968, y: 9, w: 166, h: 42 }, `演出: ${FX_MODES[fxNow].name}`, () => { const order = ['normal', 'rich', 'calm']; st.settings.fx = order[(order.indexOf(fxNow) + 1) % 3]; game.save(); game.sfx('ok'); }, { size: 17, fill: fxNow === 'calm' ? '#3d3552' : fxNow === 'rich' ? '#7a4a8a' : '#5a4a80', id: '演出' });

    // 街で、IDKの名前をいつも頭の上に出すか（古いセーブには無い設定なので、true のときだけ「する」）
    const names = st.settings.townNames === true;
    ui.button(ctx, { x: 240, y: 9, w: 270, h: 42 }, `名前をいつも表示: ${names ? 'する' : 'しない'}`, () => { st.settings.townNames = !names; game.save(); game.sfx('ok'); }, { size: 18, fill: names ? '#5a4a80' : '#3d3552', id: '名前をいつも表示' });

    // 音量: 音楽と効果音を別々に。消音もそれぞれ別
    const p = { x: 240, y: 68, w: 800, h: 128 };
    panel(ctx, p);
    const S = st.settings;
    const row = (label, y, key, muteKey, id) => {
      const v = S[key];
      const mute = !!S[muteKey];
      const set = (to) => { S[key] = Math.max(0, Math.min(1, Math.round(to * 10) / 10)); S[muteKey] = false; game.save(); game.sfx('ok'); };
      text(ctx, label, p.x + 24, y + 27, { size: 21 });
      text(ctx, mute || v <= 0 ? '消音' : `${Math.round(v * 100)}%`, p.x + 232, y + 27, { size: 19, align: 'right', color: mute || v <= 0 ? '#ff9a8a' : '#9fe0ff' });
      ui.button(ctx, { x: p.x + 250, y: y + 2, w: 70, h: 50 }, '−', () => set(v - 0.1), { size: 30, id: `${id}−` });
      drawBar(ctx, p.x + 334, y + 18, 220, 18, mute ? 0 : v, '#6fc3e8');
      ui.button(ctx, { x: p.x + 568, y: y + 2, w: 70, h: 50 }, '＋', () => set(v + 0.1), { size: 30, id: `${id}＋` });
      ui.button(ctx, { x: p.x + 654, y: y + 2, w: 126, h: 50 }, mute ? '消音を解く' : '消音', () => { S[muteKey] = !mute; game.save(); game.sfx('ok'); }, { size: 18, fill: mute ? '#7a3a3a' : '#3d3552', id: `${id}消音` });
    };
    row('音楽の音量', p.y + 8, 'music', 'musicMute', '音楽');
    row('効果音の音量', p.y + 68, 'volume', 'sfxMute', '音量');

    // 街の表示: 平面（これまでの街）／立体（試作）。いつでも切り替えられる
    const m = { x: 240, y: 202, w: 800, h: 118 };
    panel(ctx, m);
    const view = st.settings.townView === '3d' ? '3d' : '2d';
    const light = st.settings.quality3d === 'light';
    text(ctx, '街の表示', m.x + 30, m.y + 30, { size: 22 });
    const setView = (to) => { st.settings.townView = to; st.settings.townViewAuto = false; game.save(); game.sfx('ok'); };
    ui.button(ctx, { x: m.x + 30, y: m.y + 50, w: 150, h: 54 }, '平面', () => setView('2d'), { size: 22, fill: view === '2d' ? '#5a4a80' : '#3d3552', id: '街の表示:平面' });
    ui.button(ctx, { x: m.x + 190, y: m.y + 50, w: 150, h: 54 }, '立体', () => setView('3d'), { size: 22, fill: view === '3d' ? '#5a4a80' : '#3d3552', id: '街の表示:立体' });
    // 立体の画質: 軽い（輪郭線と細かい飾りを省く）／ふつう
    text(ctx, '立体の画質', m.x + 420, m.y + 30, { size: 22 });
    const setQ = (to) => { st.settings.quality3d = to; game.save(); game.sfx('ok'); };
    ui.button(ctx, { x: m.x + 420, y: m.y + 50, w: 150, h: 54 }, '軽い', () => setQ('light'), { size: 22, fill: light ? '#5a4a80' : '#3d3552', id: '画質:軽い' });
    ui.button(ctx, { x: m.x + 580, y: m.y + 50, w: 150, h: 54 }, 'ふつう', () => setQ('normal'), { size: 22, fill: !light ? '#5a4a80' : '#3d3552', id: '画質:ふつう' });
    if (st.settings.townViewAuto) text(ctx, 'この端末では立体が使えないため、平面にしています', m.x + 30, m.y + 12, { size: 13, bold: false, color: '#ff9a8a' });

    const q = { x: 240, y: 330, w: 800, h: 150 };
    panel(ctx, q);
    text(ctx, '引き継ぎコード', q.x + 30, q.y + 34, { size: 24 });
    text(ctx, 'セーブデータを文字にして書き出し、別の端末やブラウザで読み込めます。', q.x + 30, q.y + 68, { size: 17, bold: false, color: '#c9c0da', maxW: q.w - 60 });
    ui.button(ctx, { x: q.x + 30, y: q.y + 88, w: 360, h: 52 }, '引き継ぎコードを開く', () => game.openTransfer(), { size: 22, fill: '#5a4a80' });
    // セーブの控え（3世代）から、えらんで戻す
    ui.button(ctx, { x: q.x + 410, y: q.y + 88, w: 360, h: 52 }, '控えから戻す', () => { game.save(); this.backups = listBackups(); }, { size: 22, id: '控えから戻す' });

    const r = { x: 240, y: 490, w: 800, h: 118 };
    panel(ctx, r);
    text(ctx, 'データを消す', r.x + 30, r.y + 36, { size: 24 });
    text(ctx, 'セーブデータを消して、タイトルに戻ります。元には戻せません。', r.x + 30, r.y + 76, { size: 17, bold: false, color: '#c9c0da' });
    ui.button(ctx, { x: r.x + 560, y: r.y + 32, w: 210, h: 56 }, 'データを消す', () => { this.confirm = true; }, { size: 20, fill: '#7a3a3a' });

    // 画面を広く使うための案内と、全画面のボタン（全画面に切り替えられる端末だけ）
    text(ctx, 'ゲームは自動で保存されます。', 240, 632, { size: 16, color: '#c9c0da', bold: false });
    text(ctx, 'スマホでは、ブラウザの「ホーム画面に追加」から開くと画面を広く使えます。', 240, 660, { size: 16, color: '#ffd35c', bold: false, maxW: 560 });
    // 文字の大きさ: ふつう ／ 大きい
    { const big = !!st.settings.bigText; ui.button(ctx, { x: 1050, y: 620, w: 200, h: 60 }, `文字: ${big ? '大きい' : 'ふつう'}`, () => { st.settings.bigText = !big; game.save(); game.sfx('ok'); }, { size: 20, fill: big ? '#5a4a80' : '#3d3552', id: '文字の大きさ' }); }
    const el = document.documentElement;
    const canFull = !!(document.fullscreenEnabled && el.requestFullscreen);
    if (canFull) {
      const on = !!document.fullscreenElement;
      ui.button(ctx, { x: 820, y: 620, w: 220, h: 60 }, on ? '全画面をやめる' : '全画面にする', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => game.toast('この端末では全画面にできませんでした'));
      }, { size: 20, fill: '#5a4a80', id: '全画面' });
    }

    if (this.backups) this.drawBackups(ctx);
    if (this.confirm) {
      drawConfirm(ctx, 'セーブデータを消します。\n本当によいですか？', () => {
        deleteSave();
        game.state = null;
        game.go('title');
      }, () => { this.confirm = false; }, '消す');
    }
  }
}
