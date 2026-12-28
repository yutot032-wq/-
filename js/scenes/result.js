import { FULL, W } from '../screen.js';
// 結果画面。腕試しでは守れたルールと仲間化の成否、侵攻では取り戻したものを出す。
import { CONFIG } from '../../data/config.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { EVIDENCE_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { IDK_LINES, SHORT, fill } from '../../data/text.js';
import { townSize } from '../townLogic.js';
import { drawItem, drawOrb, drawIdk, drawStars, panel, text, wrapText } from '../draw.js';
import { nearGoal } from '../progress.js';
import { clock } from '../state.js';
import { ui } from '../ui.js';

const H = CONFIG.screen.h;

export class ResultScene {
  constructor(game, summary) {
    this.game = game;
    this.s = summary;
    this.t = 0;
    if (summary.evidence || summary.photo) game.tip('evidence'); // はじめての「証拠」の説明
    // 報酬は、1つずつ順にめくって見せる。めずらしい物（尾ひれ・色違い）は、めくる前に一瞬の間と光を入れる。タップで全部まとめて見られる
    this.cards = [{ kind: 'orbs' }];
    if (summary.evidence) this.cards.push({ kind: 'ev', id: summary.evidence, rare: summary.evidence === 'tail' });
    if (summary.photo) this.cards.push({ kind: 'ev', id: 'photo' });
    if (summary.gotShiny) this.cards.push({ kind: 'shiny', rare: true });
    let at = 0.5;
    for (const c of this.cards) { if (c.rare) at += 0.55; c.at = at; at += 0.45; }
    this.doneAt = at + 0.2;
    this.revealAll = false;
    // 「もうすこし」: いちばん近い目標を1つだけ見せる（章の終わりの紙芝居の前には出さない）
    this.near = summary.chapterDone ? null : nearGoal(game.state, summary);
    if (summary.kind === 'trial' && summary.stars > summary.starsBefore && summary.stars === 3) game.sfx('get');
    if (summary.joined) game.sfx('recruit');
    else if (summary.kind === 'invasion' && summary.first) game.sfx('get');
  }
  update(dt) { this.t += dt; }
  // 章の終わりや結末では、紙芝居をはさんでからホームへ
  next() {
    const s = this.s;
    if (s.kind === 'invasion' && s.chapterDone && this.game.hasScene('story')) {
      this.game.go('story', { id: `ch${s.chapterDone}_end`, next: s.ending ? { scene: 'story', args: { id: 'ending', next: { scene: 'home' } } } : { scene: 'home' } });
    } else this.game.go('home');
  }
  draw(ctx) {
    const s = this.s;
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => { this.revealAll = true; }, 'めくる'); // タップで、全部まとめて見る
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b1530');
    g.addColorStop(1, '#4a2f55');
    ctx.fillStyle = g;
    ctx.fillRect(FULL.x, 0, FULL.w, H);

    if (s.kind === 'nothing') {
      text(ctx, SHORT.rumorFalse, W / 2, 200, { size: 44, align: 'center', maxW: W - 120 });
      this.drawCards(ctx, 360);
    } else if (s.kind === 'invasion') {
      text(ctx, s.win ? `${s.stageName}を落とした！` : `${s.stageName}: 敗北…`, W / 2, 110, { size: 46, align: 'center', color: s.win ? '#ffd35c' : '#9fb0d8', maxW: W - 80 });
      const q = { x: 240, y: 190, w: 800, h: 190 };
      panel(ctx, q, { fill: s.win ? 'rgba(90,140,90,0.4)' : 'rgba(15,10,25,0.6)' });
      let line = SHORT.lose;
      let sub = '失ったのは、使った道具だけ。育成でレベルを上げるか、仲間を増やして、また攻めよう。';
      if (s.win && s.ambush) { line = SHORT.ambushWin; sub = SHORT.ambushWinSub; }
      else if (s.win && s.first && s.landGrew) { line = SHORT.land; sub = `隠れ里が ${townSize(this.game.state)}×${townSize(this.game.state)} マスに広がった。`; }
      else if (s.win && s.first) { line = SHORT.humansFled; sub = SHORT.humansFledSub; }
      else if (s.win) { line = SHORT.humansFled; sub = s.ushi ? '丑三つの侵攻は、何度でも挑める。' : s.night ? '深夜の侵攻は、何度でも挑める。' : '一度落とした場所も、何度でも攻められる。'; }
      text(ctx, line, q.x + 30, q.y + 56, { size: 32, maxW: q.w - 60 });
      text(ctx, sub, q.x + 30, q.y + 110, { size: 20, bold: false, color: '#d8d0e8', maxW: q.w - 60 });
      if (s.chapterDone) text(ctx, `第${s.chapterDone}章をすべて落とした！ 新しいうわさが届く。`, q.x + 30, q.y + 154, { size: 20, color: '#ffd35c', maxW: q.w - 60 });
      this.drawCards(ctx, 470, s.first ? '（はじめて落とした分は2倍）' : '');
    } else {
      const y = IDK_BY_ID[s.bossId];
      text(ctx, `${s.daily ? '今日のうわさ' : '腕試し'}: ${s.win ? '勝利！' : '敗北…'}`, W / 2, 70, { size: 46, align: 'center', color: s.win ? '#ffd35c' : '#9fb0d8' });
      drawIdk(ctx, { id: y.id, shiny: !!s.shiny, name: y.name, color: y.color, x: 250, y: 280 + Math.sin(this.t * 2) * 5, r: 90, facing: 1, wide: true });
      text(ctx, y.name, 250, 400, { size: 26, align: 'center' });
      // 相手のひとこと: ルール3つを守って勝てば「仲間」、ルールを破って勝てば「不合格」の台詞（data/text.js）
      const say = !s.win ? '' : s.joined ? IDK_LINES[y.id].join : IDK_LINES[y.id].fail;
      if (say) {
        const sb = { x: 50, y: 428, w: 400, h: 84 };
        panel(ctx, sb, { fill: '#f4efe6', stroke: '#1d1826' });
        wrapText(ctx, say, sb.x + 18, sb.y + 28, sb.w - 76, 30, { size: 20, color: '#1d1826' });
      }

      // 守れたルール
      const p = { x: 470, y: 130, w: 760, h: 190 };
      panel(ctx, p, { fill: 'rgba(15,10,25,0.6)' });
      text(ctx, 'ルール', p.x + 24, p.y + 30, { size: 20, color: '#ffd35c' });
      // 星の記録（今日のうわさは数えない）: ★1=勝った / ★2=3つ守って勝った / ★3=3つ守って、目安の時間のうちに勝った
      if (!s.daily) {
        drawStars(ctx, s.stars, 3, p.x + p.w - 96, p.y + 30, 22);
        const up = s.stars > s.starsBefore;
        const note = s.win && s.joined ? `${clock(s.time)}${s.newBest ? '（新記録）' : ''}　★3は ${clock(s.par)} まで` : s.best != null ? `いちばん速い記録 ${clock(s.best)}` : '';
        if (note) text(ctx, note, p.x + p.w - 110, p.y + 30, { size: 16, align: 'right', bold: false, color: up || s.newBest ? '#ffe9a0' : '#c9c0da', maxW: 420 });
      }
      s.rules.forEach((r, i) => {
        const yy = p.y + 74 + i * 40;
        const ok = r.status === 'ok';
        text(ctx, ok ? '○' : '×', p.x + 36, yy, { size: 26, align: 'center', color: ok ? '#6fd08c' : '#ff6a6a' });
        text(ctx, RULE_KIND_NAMES[r.kind], p.x + 66, yy, { size: 18, color: '#9fe0ff' });
        text(ctx, r.known ? r.text : '？？？', p.x + 146, yy, { size: 18, bold: false, maxW: p.w - 170 });
      });

      // 仲間化
      const q = { x: 470, y: 340, w: 760, h: 100 };
      panel(ctx, q, { fill: s.joined ? 'rgba(90,140,90,0.5)' : 'rgba(15,10,25,0.6)' });
      let line = fill(SHORT.notJoined, { name: y.name });
      let sub = 'ルールを3つとも守って勝つと、認められてかならず仲間になる。';
      if (s.joined && s.duplicate) { line = fill(SHORT.joinedAgain, { name: y.name }); sub = '同じIDKが重なると、能力が少し上がる。'; }
      else if (s.joined) { line = fill(SHORT.joined, { name: y.name }); sub = '街に家を建てて住まわせ、店で働いてもらおう。'; }
      if (s.gotShiny && this.allDone()) { line = fill(SHORT.joinedShiny, { name: y.name }); sub = '色違いは、見た目だけがちがう。育成の画面で、姿を切り替えられる。'; }
      else if (!s.win) { line = SHORT.lose; sub = '失ったのは、使った道具だけ。仲間を育てたり道具を用意したりして、また挑もう。'; }
      text(ctx, line, q.x + 24, q.y + 36, { size: 24, color: s.joined ? '#fff6d8' : '#f4efe6', maxW: q.w - 48 });
      text(ctx, sub, q.x + 24, q.y + 72, { size: 18, bold: false, color: '#d8d0e8', maxW: q.w - 48 });

      this.drawCards(ctx, 520, '', 850, 760); // 左の吹き出しをよけて、右に寄せる
    }
    // 「もう一度」: 同じ戦いを、すぐやり直す（章の終わりの紙芝居があるときは出さない）
    if (!this.allDone()) { text(ctx, 'タップで、まとめて見る', W / 2, 652, { size: 16, align: 'center', color: '#8f88a8', bold: false }); return; }
    const again = s.again && !s.chapterDone ? s.again : null;
    if (this.near) {
      const n = this.near;
      const q = { x: W / 2 - 440, y: 562, w: 880, h: 40 };
      panel(ctx, q, { fill: 'rgba(255,211,92,0.14)', stroke: 'rgba(255,211,92,0.6)', radius: 20 });
      text(ctx, 'もうすこし', q.x + 20, q.y + 21, { size: 15, color: '#ffd35c' });
      text(ctx, n.text, q.x + 112, q.y + 21, { size: 18, maxW: q.w - 130 - (n.button ? 150 : 0) });
      if (n.button) ui.button(ctx, { x: q.x + q.w - 150, y: q.y + 3, w: 144, h: 34 }, n.button, () => this.game.go(n.scene, n.args), { size: 16, fill: '#2b5b78', id: 'もうすこし' });
    }
    // 負けたときは、理由の手がかりを1行（「もうすこし」の上）
    if (!s.win && s.hint) text(ctx, s.hint, W / 2, 546, { size: 18, align: 'center', color: '#ffb0a0', maxW: W - 120 });
    // ボタン: つぎのステージ ／ もう一度 ／ 街へ ／ ホームへ（章の終わりの紙芝居があるときは、ホームへだけ）
    const btns = [];
    if (s.nextStage && !s.chapterDone) btns.push(['つぎのステージ', () => this.game.go('battle', { mode: 'invasion', stageId: s.nextStage }), '#6f9a52', 'つぎのステージ']);
    if (again) btns.push(['もう一度', () => this.game.go('battle', again), '#b0503f', 'もう一度']);
    if (!s.chapterDone) btns.push(['街へ', () => this.game.go('town'), '#2b5b78', '街へ']);
    btns.push(['ホームへ', () => this.next(), '#5a4a80', 'ホームへ']);
    const bw = Math.min(300, Math.floor((W - 80 - (btns.length - 1) * 14) / btns.length));
    const bx0 = W / 2 - (btns.length * (bw + 14) - 14) / 2;
    btns.forEach(([label, act, fill, id], k) => ui.button(ctx, { x: bx0 + k * (bw + 14), y: 610, w: bw, h: 76 }, label, act, { size: 26, fill, id }));
  }
  allDone() { return this.revealAll || this.t >= this.doneAt; }
  // 報酬の札を横に並べ、順にめくる
  drawCards(ctx, y, note = '', mid = W / 2, maxW = 1100) {
    const s = this.s;
    const n = this.cards.length;
    const cw = Math.min(250, Math.floor((maxW - 14 * (n - 1)) / n));
    const x0 = mid - (n * (cw + 14) - 14) / 2;
    this.cards.forEach((c, i) => {
      const p = this.revealAll ? 1 : Math.max(0, Math.min(1, (this.t - c.at) / 0.26));
      const r = { x: x0 + i * (cw + 14), y: y - 34, w: cw, h: 68 };
      const cx = r.x + cw / 2;
      if (p > 0 && !c.shown) { c.shown = true; if (!this.revealAll) this.game.sfx(c.rare ? 'get' : 'tap'); }
      // めずらしい物は、めくる前に札がふるえて光がたまり、めくった瞬間に光が広がる
      const wait = c.rare && !this.revealAll ? Math.max(0, Math.min(1, (this.t - (c.at - 0.55)) / 0.55)) : 0;
      if (c.rare && (wait > 0 || p > 0)) {
        const k = p > 0 ? 1 + (1 - p) * 0.8 : wait;
        const g = ctx.createRadialGradient(cx, y, 6, cx, y, 150 * k);
        g.addColorStop(0, `rgba(255,225,130,${0.55 * (p > 0 ? 1 : wait)})`);
        g.addColorStop(1, 'rgba(255,225,130,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - 170, y - 150, 340, 300);
      }
      ctx.save();
      ctx.translate(cx + (wait > 0 && p <= 0 ? Math.sin(this.t * 70) * 3 * wait : 0), y);
      ctx.scale(Math.max(0.03, Math.abs(1 - 2 * p)), 1); // 札が裏から表へ返る
      ctx.translate(-cx, -y);
      if (p < 0.5) {
        panel(ctx, r, { fill: c.rare ? '#4a3a20' : '#2a2438', stroke: c.rare ? '#ffd35c' : 'rgba(255,255,255,0.3)', radius: 10 });
        text(ctx, '？', cx, y + 1, { size: 30, align: 'center', color: c.rare ? '#ffd35c' : '#6a6480' });
      } else {
        panel(ctx, r, { fill: c.rare ? '#5a4a22' : 'rgba(15,10,25,0.75)', stroke: c.rare ? '#ffd35c' : 'rgba(255,255,255,0.35)', radius: 10 });
        if (c.kind === 'orbs') {
          drawOrb(ctx, r.x + 34, y, 14);
          text(ctx, `霊玉 +${s.orbs}`, r.x + 58, y - (note ? 9 : 0), { size: 26, color: '#bfeaff', maxW: cw - 66 });
          if (note) text(ctx, note, r.x + 58, y + 18, { size: 12, bold: false, color: '#c9c0da', maxW: cw - 66 });
        } else if (c.kind === 'ev') {
          drawItem(ctx, c.id, r.x + 34, y, 18);
          text(ctx, `証拠「${EVIDENCE_BY_ID[c.id].name}」`, r.x + 60, y - 9, { size: 18, color: c.rare ? '#ffe9a0' : '#f4efe6', maxW: cw - 68 });
          text(ctx, c.rare ? 'めずらしい。真の姿に要る' : '取り返した', r.x + 60, y + 16, { size: 13, bold: false, color: '#c9c0da', maxW: cw - 68 });
        } else {
          text(ctx, '★', r.x + 34, y, { size: 30, align: 'center', color: '#ffd35c' });
          text(ctx, '色違い', r.x + 60, y - 9, { size: 22, color: '#ffe9a0' });
          text(ctx, 'そのままの色で、仲間になった', r.x + 60, y + 16, { size: 12, bold: false, color: '#c9c0da', maxW: cw - 68 });
        }
      }
      ctx.restore();
    });
  }
}
