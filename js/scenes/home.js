import { FULL, W } from '../screen.js';
// ホーム画面（拠点）。隠れ里の入口に朧車が停まっている。
import { CONFIG } from '../../data/config.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { CHAPTERS } from '../../data/stages.js';
import { IDK_LINES, SOON, TUTORIAL } from '../../data/text.js';
import { TIME_NAMES, formCheck, idkName, ownedIds, timeOfDay, carTotal } from '../state.js';
import { pendingStock, tickTown } from '../townLogic.js';
import { allCleared, currentChapter, ensureRumors, nextStep } from '../progress.js';
import { TINT, drawBadge, drawCar, drawIdk, drawSky, panel, text, wrapText } from '../draw.js';
import { ui, drawDialog, drawOrbs } from '../ui.js';
import { dailyOpen } from '../daily.js';
import { requestList } from '../requests.js';
import { nearestTitle } from '../titles.js';
import { upcoming } from '../upcoming.js';
import { cityStoryDue, humanity, trueEndDue } from '../city.js';
import { drawHumanGauge, humanLines } from '../cityUi.js';

const H = CONFIG.screen.h;
const GROUND = 560;
// ただよう光の玉の絵（1回だけ作る）
let glow = null;
function glowSprite() {
  if (glow) return glow;
  glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  const g = glow.getContext('2d');
  const pg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  pg.addColorStop(0, 'rgba(191,234,255,1)');
  pg.addColorStop(1, 'rgba(191,234,255,0)');
  g.fillStyle = pg;
  g.fillRect(0, 0, 64, 64);
  return glow;
}

export class HomeScene {
  static layout = 'wide'; // 横幅いっぱいを使う
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.speech = null;
    this.speechT = 0;
    // まだ見せていないお知らせ（古いセーブを読んだあとに一度だけ）
    if (game.state.news && game.state.news.length) {
      if (game.state.news.includes('shops08')) game.toast('店が新しくなりました。道具は1つの店で1種類。足りない店は「街」の「建てる」から。くわしくは「生産」で', 8);
      game.state.news = [];
    }
    tickTown(game.state);
    ensureRumors(game.state);
    this.refresh();
    // 街の段階が上がっていたら、その紙芝居を先に見せる（各1回）。もう1つの結末も、ここで出る
    const due = cityStoryDue(game.state) || (trueEndDue(game.state) ? 'true_end' : null);
    if (due && game.state.tutorial >= TUTORIAL.length) game.go('story', { id: due, next: { scene: 'home' } });
  }
  // ヒントとお知らせの印は、1秒に1回だけ調べる（毎フレーム調べ直さない）
  refresh() {
    const st = this.game.state;
    // 「このあと」と「もうすこし」は、先まで調べるので20秒に1回でよい
    if (!this.slow || (this.slowT -= 1) <= 0) { this.slow = { soon: upcoming(st), near: nearestTitle(st) }; this.slowT = 20; }
    this.info = { human: humanity(st), ...this.slow, daily: dailyOpen(st), next: nextStep(st), stock: pendingStock(st) > 0 || requestList(st).length > 0, canForm: ownedIds(st).some((id) => formCheck(st, id).ok) };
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
    const t = this.t;
    const night = tod === 'night' || tod === 'evening';
    const X0 = FULL.x;
    const FW = FULL.w;

    // ---- 背景（空・山・街なみ・地面・門）は、1枚の絵に描いておき、毎秒15回だけ描き直す ----
    // 星のまたたきや雲の流れはゆっくりなので、毎フレーム描き直さなくても見た目は変わらない（ここが、ホームでいちばん重かった）
    {
      const cw = ctx.canvas.width;
      const ch = ctx.canvas.height;
      const key = `${cw}x${ch}|${this.info.human.stage >= 4}|${X0}|${FW}|${tod}|${done}|${st.townName || ''}|${Object.keys(st.invasion.cleared).length}`;
      if (!this.back || this.backKey !== key || t - this.backT >= 1 / 15) {
        if (!this.back) this.back = document.createElement('canvas');
        if (this.back.width !== cw || this.back.height !== ch) { this.back.width = cw; this.back.height = ch; }
        const g = this.back.getContext('2d');
        const k = ch / H;
        g.setTransform(k, 0, 0, k, -X0 * k, 0);
        this.paintBack(g, { st, tod, done, t, night, X0, FW, big: this.info.human.stage >= 4 });
        this.backKey = key;
        this.backT = t;
      }
      ctx.drawImage(this.back, X0, 0, FW, H);
    }

    // ---- 朧車と、編成の仲間たち（先頭をタップすると話す）----
    const shadow = (x, y, w) => { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, Math.PI * 2); ctx.fill(); };
    shadow(230, GROUND + 44, 120);
    drawCar(ctx, 230, GROUND + 40, t, 1.3, carTotal(this.game.state));
    const party = st.party.filter((id) => id && st.idk[id]);
    const leadId = party[0];
    const lx = 400;
    let ly = GROUND + 4;
    for (let i = party.length - 1; i >= 0; i--) {
      const id = party[i];
      const r = i ? 34 : 44;
      const x = lx + i * 82;
      const y = GROUND + (i ? -6 : 4) + Math.sin(t * 2 + i * 1.3) * 3;
      if (!i) ly = y;
      shadow(x, GROUND + (i ? 34 : 54), r * 0.9);
      drawIdk(ctx, { id, form: st.idk[id].form, shiny: !!st.idk[id].shinyOn, name: idkName(st, id), color: IDK_BY_ID[id].color, x, y, r, facing: 1, wide: !i }); // 先頭だけ、横長の絵を広げて見せる
    }
    ui.hit({ x: lx - 55, y: ly - 60, w: 110, h: 120 }, () => {
      const hl = IDK_LINES[leadId]; // ホームでタップしたときの台詞（data/text.js）。形態ごとの言い方があれば、そちら（メガ → ギガ → テラ → ペタ）
      this.speech = (hl.homeForms && hl.homeForms[(game.state.idk[leadId]?.form || 1) - 1]) || hl.home;
      this.speechT = 3.5;
      game.sfx('tap');
    }, '先頭のIDK');

    // ---- ただよう霊玉の光と、足もとの霧 ----
    for (let i = 0; i < 16; i++) {
      const life = ((t * (0.05 + (i % 4) * 0.012) + i * 0.173) % 1);
      const px = X0 + ((i * 263.7) % FW) + Math.sin(t * 0.7 + i) * 24;
      const py = H - 30 - life * 520;
      const a = Math.sin(life * Math.PI) * (night ? 0.8 : 0.45);
      const pr = 3 + (i % 3) * 1.5;
      // 光の玉は、1回だけ作った絵を、濃さを変えて貼る（毎回ぼかしを作らない）
      ctx.globalAlpha = Math.max(0, a);
      ctx.drawImage(glowSprite(), px - pr * 5, py - pr * 5, pr * 10, pr * 10);
      ctx.globalAlpha = 1;
    }
    // 足もとの霧・時間帯の色・ふちの暗がりは変わらないので、1枚の絵に作り置きして貼る（半分の大きさで足りる）
    {
      const key = `${X0}|${FW}|${tod}`;
      if (this.veilKey !== key) {
        this.veil ||= document.createElement('canvas');
        this.veil.width = Math.ceil(FW / 2);
        this.veil.height = H / 2;
        const g = this.veil.getContext('2d');
        g.setTransform(0.5, 0, 0, 0.5, -X0 * 0.5, 0);
        g.clearRect(X0, 0, FW, H);
        this.paintVeil(g, { tod, night, X0, FW });
        this.veilKey = key;
      }
      ctx.drawImage(this.veil, X0, 0, FW, H);
    }

    if (this.speechT > 0) {
      const r = { x: lx - 60, y: ly - 190, w: 380, h: 96 };
      panel(ctx, r, { fill: '#f4efe6', stroke: '#1d1826' });
      ctx.fillStyle = '#f4efe6';
      ctx.beginPath(); ctx.moveTo(lx - 6, r.y + r.h - 2); ctx.lineTo(lx + 22, r.y + r.h - 2); ctx.lineTo(lx + 4, r.y + r.h + 18); ctx.fill();
      wrapText(ctx, this.speech, r.x + 18, r.y + 30, r.w - 36, 30, { size: 20, color: '#1d1826' });
    }

    // ---- 上の帯: 章・時間帯・霊玉 ----
    const hb = ctx.createLinearGradient(0, 0, 0, 64);
    hb.addColorStop(0, 'rgba(12,8,24,0.92)');
    hb.addColorStop(1, 'rgba(12,8,24,0.55)');
    ctx.fillStyle = hb;
    ctx.fillRect(X0, 0, FW, 60);
    ctx.fillStyle = 'rgba(255,211,92,0.55)';
    ctx.fillRect(X0, 59, FW, 2);
    const ch = currentChapter(st);
    ctx.fillStyle = '#ffd35c';
    ctx.fillRect(20, 14, 5, 34);
    text(ctx, done ? '人間のいなくなった世界' : `第${ch}章　${CHAPTERS[ch - 1].name}`, 36, 31, { size: 24 });
    text(ctx, `いまは${TIME_NAMES[tod]}`, W / 2, 31, { size: 20, align: 'center', color: '#c9c0da', bold: false });
    drawOrbs(ctx, st.orbs, W - 20, 31);

    // ---- ボタン ----
    const { canForm, stock, next, daily, near, soon } = this.info;
    const bx = W - 450; // ボタンは画面の右端から
    this.fancy(ctx, { x: bx, y: 76, w: 420, h: 100 }, '仲間を探す', '風のうわさをたどる', ['#6f9a52', '#35542c'], () => game.go('rumor'), { size: 36, badge: st.rumorsNew || daily });
    this.fancy(ctx, { x: bx, y: 186, w: 420, h: 100 }, '人間を攻める', '暮らしを返してもらいに', ['#c95a44', '#6a2622'], () => game.go('map'), { size: 36, enabled: game.hasScene('map') });
    const small = [
      ['街', 'town', false, '暮らす'],
      ['編成', 'formation', false, '出す仲間'],
      ['育成', 'training', canForm, '強くする'],
      ['図鑑', 'zukan', false, '記録'],
      ['朧車', 'car', false, '強化する'],
      ['生産', 'produce', stock, '道具と好物'],
    ];
    small.forEach(([label, scene, badge, sub], i) => {
      const r = { x: bx + (i % 2) * 215, y: 296 + Math.floor(i / 2) * 82, w: 205, h: 74 };
      this.fancy(ctx, r, label, sub, ['#6a58a0', '#352a5a'], () => game.go(scene, { returnTo: 'home' }), { size: 28, badge, enabled: game.hasScene(scene) });
    });
    ui.button(ctx, { x: bx + 215, y: 548, w: 205, h: 50 }, '設定', () => game.go('settings'), { size: 22, fill: 'rgba(40,32,62,0.85)' });

    // つぎにやること（1行だけ。タップすると、その画面へ行く）
    const hint = { x: 20, y: 640, w: 790, h: 64 };
    panel(ctx, hint, { fill: 'rgba(15,10,25,0.86)', stroke: 'rgba(255,211,92,0.6)', radius: 10 });
    ctx.fillStyle = '#ffd35c';
    ctx.fillRect(hint.x + 8, hint.y + 12, 4, hint.h - 24);
    text(ctx, 'つぎにやること', hint.x + 22, hint.y + 19, { size: 14, color: '#ffd35c' });
    text(ctx, next.text, hint.x + 22, hint.y + 43, { size: 21, maxW: hint.w - 76 });
    text(ctx, '›', hint.x + hint.w - 26, hint.y + hint.h / 2, { size: 36, align: 'center', color: `rgba(255,225,150,${0.6 + 0.4 * Math.sin(t * 3)})` });
    ui.hit(hint, () => game.go(next.scene, next.args), 'つぎにやること', true);

    // このあと（近いうちに起きることを、近い順に3件まで）
    {
      const sp = { x: 20, y: 72, w: 470, h: 40 + Math.max(1, soon.length) * 27 };
      panel(ctx, sp, { fill: 'rgba(15,10,25,0.72)', stroke: 'rgba(191,234,255,0.35)', radius: 10 });
      text(ctx, SOON.title, sp.x + 16, sp.y + 20, { size: 14, color: '#9fe0ff' });
      if (!soon.length) text(ctx, SOON.none, sp.x + 16, sp.y + 48, { size: 16, bold: false, color: '#c9c0da', maxW: sp.w - 30 });
      soon.forEach((e, i) => {
        text(ctx, '・', sp.x + 20, sp.y + 48 + i * 27, { size: 16, align: 'center', color: '#9fe0ff' });
        text(ctx, e.text, sp.x + 32, sp.y + 48 + i * 27, { size: 16, bold: false, maxW: sp.w - 46 });
      });
    }

    // にんげん度（街が、どれだけ人間の街に似てきたか）
    drawHumanGauge(ctx, this.info.human, W / 2 - 170, 66, 340, () => { for (const l of humanLines(this.info.human)) game.toast(l, 6); });

    // もうすこし（いちばん近い称号を1つ。タップで称号の一覧へ）
    if (near) {
      const nr = { x: bx, y: 640, w: 420, h: 64 };
      panel(ctx, nr, { fill: 'rgba(15,10,25,0.86)', stroke: 'rgba(255,211,92,0.4)', radius: 10 });
      text(ctx, 'もうすこし', nr.x + 16, nr.y + 19, { size: 14, color: '#ffd35c' });
      text(ctx, `${near.cur} / ${near.goal}`, nr.x + nr.w - 14, nr.y + 19, { size: 14, align: 'right', color: '#bfeaff' });
      text(ctx, near.cond, nr.x + 16, nr.y + 44, { size: 16, bold: false, maxW: nr.w - 30 });
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.fillRect(nr.x + 100, nr.y + 16, 230, 6);
      ctx.fillStyle = '#ffd35c';
      ctx.fillRect(nr.x + 100, nr.y + 16, 230 * Math.min(1, near.cur / near.goal), 6);
      ui.hit(nr, () => game.go('zukan', { tab: 'title' }), 'もうすこし', true);
    }

    if (st.tutorial < TUTORIAL.length) {
      ui.block(ctx, 0.45);
      drawDialog(ctx, '案内', TUTORIAL[st.tutorial], () => {
        st.tutorial++;
        game.sfx('tap');
        if (st.tutorial >= TUTORIAL.length) game.save();
      });
    }
  }
  // 足もとの霧、時間帯の色、画面のふちの暗がり（まんなかを引き立てる）
  paintVeil(ctx, { tod, night, X0, FW }) {
    const fog = ctx.createLinearGradient(0, GROUND - 70, 0, GROUND + 50);
    fog.addColorStop(0, 'rgba(200,190,230,0)');
    fog.addColorStop(0.6, `rgba(200,190,230,${night ? 0.16 : 0.1})`);
    fog.addColorStop(1, 'rgba(200,190,230,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(X0, GROUND - 70, FW, 120);
    if (TINT[tod]) {
      ctx.fillStyle = TINT[tod];
      ctx.fillRect(X0, 0, FW, H);
    }
    // 画面のふちを少し暗くして、まんなかを引き立てる
    const vg = ctx.createRadialGradient(X0 + FW / 2, H * 0.5, H * 0.45, X0 + FW / 2, H * 0.5, FW * 0.75);
    vg.addColorStop(0, 'rgba(8,5,18,0)');
    vg.addColorStop(1, 'rgba(8,5,18,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(X0, 0, FW, H);
  }
  // 背景を描く（空・星・月か日・雲・山・街なみ・地面・門とちょうちん）
  paintBack(ctx, { st, tod, done, t, night, X0, FW, big }) {
    // ---- 空: 星、月（昼は日）、流れる雲 ----
    drawSky(ctx, tod, X0, 0, FW, GROUND);
    if (night && !big) { // 大都市では、星は見えない
      for (let i = 0; i < 70; i++) {
        const sx = X0 + ((i * 197.3) % FW);
        const sy = 66 + ((i * 89.7) % 300);
        ctx.globalAlpha = (tod === 'night' ? 0.85 : 0.4) * (0.45 + 0.55 * Math.sin(t * (0.8 + (i % 5) * 0.3) + i));
        ctx.fillStyle = i % 7 ? '#ffffff' : '#bfeaff';
        ctx.fillRect(sx, sy, i % 4 ? 2 : 3, i % 4 ? 2 : 3);
      }
      ctx.globalAlpha = 1;
    }
    const orb = { x: X0 + FW * 0.2, y: tod === 'day' ? 130 : tod === 'night' ? 150 : 250, r: 46 };
    const oc = tod === 'night' ? '255,244,214' : tod === 'evening' ? '255,170,110' : '255,236,180';
    const glow = ctx.createRadialGradient(orb.x, orb.y, orb.r * 0.4, orb.x, orb.y, orb.r * 4.5);
    glow.addColorStop(0, `rgba(${oc},0.55)`);
    glow.addColorStop(1, `rgba(${oc},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(orb.x - orb.r * 5, orb.y - orb.r * 5, orb.r * 10, orb.r * 10);
    ctx.fillStyle = `rgb(${oc})`;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
    ctx.fill();
    if (tod === 'night') { // 月のもよう
      ctx.fillStyle = 'rgba(200,180,150,0.35)';
      for (const [dx, dy, r] of [[-14, -10, 9], [12, 8, 12], [-6, 18, 6]]) { ctx.beginPath(); ctx.arc(orb.x + dx, orb.y + dy, r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = tod === 'night' ? 'rgba(90,80,130,0.35)' : tod === 'evening' ? 'rgba(255,190,150,0.3)' : 'rgba(255,255,255,0.3)';
    for (let i = 0; i < 5; i++) {
      const cx = X0 + ((i * 331 + t * (6 + i * 2)) % (FW + 400)) - 200;
      const cy = 110 + i * 46;
      for (const [dx, w, h] of [[0, 150, 20], [50, 110, 30], [-40, 90, 14]]) { ctx.beginPath(); ctx.ellipse(cx + dx, cy, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill(); }
    }

    // ---- 遠くの山と、街なみ（2列。人間がいなくなると大都市になる）----
    ctx.fillStyle = tod === 'night' ? '#191530' : tod === 'evening' ? '#4a3058' : '#4d6f8c';
    ctx.beginPath();
    ctx.moveTo(X0, GROUND);
    for (let x = 0; x <= FW + 40; x += 40) ctx.lineTo(X0 + x, GROUND - 150 - Math.sin(x * 0.006 + 1) * 60 - Math.sin(x * 0.019) * 26);
    ctx.lineTo(X0 + FW, GROUND);
    ctx.fill();
    const grown = done ? 1 : Math.min(1, Object.keys(st.invasion.cleared).length / 25);
    const rows = [
      { step: 44, w: 40, base: 50 + grown * 90, vary: 60 + grown * 130, col: tod === 'night' ? '#15112a' : tod === 'evening' ? '#3a2848' : '#3f5570', seed: 31, win: 0.35 },
      { step: 58, w: 52, base: 36 + grown * 60, vary: 50 + grown * 110, col: tod === 'night' ? '#0f0c1e' : tod === 'evening' ? '#2a1e38' : '#2f3f58', seed: 47, win: 0.6 },
    ];
    for (const row of rows) {
      for (let i = 0, x = X0 - 10; x < X0 + FW; i++, x += row.step) {
        const h = row.base + ((i * row.seed) % 97) / 97 * row.vary;
        ctx.fillStyle = row.col;
        ctx.fillRect(x, GROUND - h, row.w, h);
        if (i % 3 === 0) { // 屋根
          ctx.beginPath();
          ctx.moveTo(x - 5, GROUND - h);
          ctx.lineTo(x + row.w / 2, GROUND - h - 16);
          ctx.lineTo(x + row.w + 5, GROUND - h);
          ctx.fill();
        }
        // 窓（夜はまたたく）
        for (let wy = GROUND - h + 14, k = 0; wy < GROUND - 14; wy += 24, k++) {
          for (let wx = x + 7, m = 0; wx < x + row.w - 10; wx += 15, m++) {
            const on = ((i * 7 + k * 5 + m * 3) % 10) / 10 < row.win;
            if (!on) continue;
            ctx.fillStyle = night ? `rgba(255,211,92,${0.55 + 0.35 * Math.sin(t * 1.3 + i * 2 + k + m)})` : 'rgba(255,255,255,0.13)';
            ctx.fillRect(wx, wy, 8, 11);
          }
        }
      }
    }

    // ---- 地面: 石だたみと、手前へ延びる道 ----
    const gg = ctx.createLinearGradient(0, GROUND, 0, H);
    gg.addColorStop(0, tod === 'night' ? '#3a3350' : '#5a5270');
    gg.addColorStop(1, tod === 'night' ? '#191426' : '#2c2640');
    ctx.fillStyle = gg;
    ctx.fillRect(X0, GROUND, FW, H - GROUND);
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      const y = GROUND + i * i * 7;
      ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(X0 + FW, y); ctx.stroke();
    }
    for (let i = -12; i <= 24; i++) {
      ctx.beginPath(); ctx.moveTo(597 + i * 70, GROUND); ctx.lineTo(597 + i * 190, H); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(X0, GROUND, FW, 3);

    // ---- 里の門（鳥居の形）と、ちょうちん ----
    const gx = 597;
    const gTop = GROUND - 250;
    ctx.fillStyle = '#a8402f';
    for (const px of [gx - 150, gx + 132]) {
      ctx.fillRect(px, gTop + 26, 18, 224);
      ctx.fillStyle = '#2a1e22';
      ctx.fillRect(px - 5, GROUND - 16, 28, 16);
      ctx.fillStyle = '#a8402f';
    }
    ctx.fillRect(gx - 176, gTop + 70, 352, 14);
    ctx.fillStyle = '#2a1e22';
    ctx.beginPath();
    ctx.moveTo(gx - 210, gTop + 4);
    ctx.quadraticCurveTo(gx, gTop + 26, gx + 210, gTop + 4);
    ctx.lineTo(gx + 196, gTop + 30);
    ctx.quadraticCurveTo(gx, gTop + 46, gx - 196, gTop + 30);
    ctx.fill();
    ctx.fillStyle = '#c24c38';
    ctx.fillRect(gx - 190, gTop + 30, 380, 12);
    panel(ctx, { x: gx - 150, y: gTop + 92, w: 300, h: 54 }, { fill: '#efe3c4', stroke: '#5a4030', radius: 6 });
    text(ctx, st.townName || (done ? CONFIG.title : '隠れ里'), gx, gTop + 120, { size: 30, align: 'center', color: '#3a2a20', maxW: 284 });
    for (const [lxn, ph] of [[gx - 172, 0], [gx + 172, 1.7]]) {
      const sway = Math.sin(t * 1.4 + ph) * 3;
      const ly0 = gTop + 84;
      ctx.strokeStyle = '#2a1e22';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(lxn, ly0); ctx.lineTo(lxn + sway, ly0 + 18); ctx.stroke();
      const lg = ctx.createRadialGradient(lxn + sway, ly0 + 40, 4, lxn + sway, ly0 + 40, night ? 90 : 50);
      lg.addColorStop(0, `rgba(255,170,80,${night ? 0.55 : 0.25})`);
      lg.addColorStop(1, 'rgba(255,170,80,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(lxn - 100, ly0 - 60, 200, 200);
      ctx.fillStyle = '#e8603a';
      ctx.beginPath(); ctx.ellipse(lxn + sway, ly0 + 40, 17, 23, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd35c';
      ctx.beginPath(); ctx.ellipse(lxn + sway, ly0 + 40, 9, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2a1e22';
      ctx.fillRect(lxn + sway - 10, ly0 + 15, 20, 5);
      ctx.fillRect(lxn + sway - 10, ly0 + 60, 20, 5);
    }
  }
  // ホーム画面のボタン: 上から下へ色が変わる地に、金のふち・左の帯・小さな添え書き
  fancy(ctx, r, label, sub, [c1, c2], act, { size = 30, badge = false, enabled = true } = {}) {
    ctx.save();
    if (!enabled) ctx.globalAlpha = 0.45;
    const path = (x, y, w, h, rad) => {
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    };
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    path(r.x + 3, r.y + 6, r.w, r.h, 14);
    ctx.fill();
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    path(r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.fillRect(r.x, r.y, r.w, r.h * 0.42);
    ctx.fillStyle = '#ffd35c';
    ctx.fillRect(r.x, r.y, 8, r.h);
    // 流れる光
    const sx = r.x + ((this.t * 140 + r.y * 3) % (r.w + 700)) - 120;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.moveTo(sx, r.y); ctx.lineTo(sx + 46, r.y); ctx.lineTo(sx + 16, r.y + r.h); ctx.lineTo(sx - 30, r.y + r.h);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,225,150,0.75)';
    ctx.lineWidth = 2;
    path(r.x, r.y, r.w, r.h, 14);
    ctx.stroke();
    const big = r.h > 90;
    text(ctx, label, r.x + 26, r.y + r.h / 2 - (big ? 12 : 10), { size, outline: true, maxW: r.w - 70 });
    text(ctx, sub, r.x + 28, r.y + r.h - (big ? 22 : 17), { size: big ? 17 : 14, bold: false, color: 'rgba(255,240,210,0.85)', maxW: r.w - 70 });
    text(ctx, '›', r.x + r.w - 26, r.y + r.h / 2, { size: big ? 44 : 32, align: 'center', color: 'rgba(255,225,150,0.9)' });
    ctx.restore();
    if (badge) drawBadge(ctx, r.x + r.w - 6, r.y + 6);
    if (enabled) ui.hit(r, act, label, true);
  }
}
