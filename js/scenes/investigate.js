import { FULL, W } from '../screen.js';
// 調査: 地図で現場へ移動 → 現場を3か所調べる → 遭遇演出 → 戦闘へ。
import { CONFIG } from '../../data/config.js';
import { TRIALS } from '../../data/trials.js';
import { MISS_TEXTS, SHORT } from '../../data/text.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { EVIDENCE_BY_ID } from '../../data/items.js';
import { RULE_KIND_NAMES } from '../rules.js';
import { applyNothingResult, rollEvidence } from '../progress.js';
import { addEvidence, zukanEntry } from '../state.js';
import { drawCar, drawHuman, drawIdk, drawItem, panel, text, wrapText } from '../draw.js';
import { ui } from '../ui.js';
import { pickStaging } from '../encounter.js';
import { CITY } from '../../data/city.js';
import { HUMAN_RUMOR } from '../../data/cityText.js';
import { humanRumorDone } from '../city.js';
import { dayKey } from '../daily.js';
import { bump } from '../state.js';

const H = CONFIG.screen.h;
const INV = CONFIG.investigate;
const TRAVEL_TIME = 2.6;
const STEP_TIME = 1.1; // 遭遇の1段階の長さ（秒）

export class InvestigateScene {
  // args: { rumor }
  constructor(game, { rumor }) {
    this.game = game;
    this.rumor = rumor;
    // 「人間を見た」うわさ: 立場を入れ替えた調査。戦闘は無く、影はすぐ消える。本当にいるのかは、はっきりさせない
    this.human = !!rumor.human;
    this.site = this.human ? HUMAN_RUMOR.site : TRIALS[rumor.idkId].site;
    this.actualId = !this.human && rumor.truth === 'real' ? rumor.idkId : null; // ガセ（何も出ない・人間の待ち伏せ）なら null
    this.phase = 'travel';
    this.t = 0;
    this.picksLeft = INV.picks;
    this.lastFound = null;
    this.step = 0;
    this.stepT = 0;
    // ガセ（何も出ない）は、物音か影のところで終わる
    this.failAt = this.human ? 2 : rumor.truth === 'nothing' ? 1 + Math.floor(Math.random() * 2) : -1; // 人間のうわさは、影のところで終わる
    // 遭遇の演出: 結果（本物・ガセ・色違い）は、うわさができたときに決まっている。ここでは、それに合わせて演出の強さをえらぶ（data/shiny.js の表）
    this.staging = this.human ? { kind: 'human', kehai: true, oto: false, kage: false, gold: false } : pickStaging(rumor);
    this.humanEnd = HUMAN_RUMOR.ends[Math.floor(Math.random() * HUMAN_RUMOR.ends.length)];
    this.canSkip = (game.state.stats.encounters || 0) >= 1; // 早送りは、2回目から
    this.counted = false;

    // 5か所のうち3か所が当たり（ルールの痕跡）
    const contents = this.actualId ? [0, 1, 2, null, null] : [null, null, null, null, null];
    for (let i = contents.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [contents[i], contents[j]] = [contents[j], contents[i]];
    }
    this.spots = this.site.spots.map((name, i) => ({ name, rule: contents[i], done: false, result: null }));
    // 人間のうわさ: 場所ごとに、見つかるもの（足あと・写真・録音）を先に決めておく
    if (this.human) for (const sp of this.spots) sp.find = Math.random() < CITY.humanRumor.findChance ? ['foot', 'photo', 'voice'][Math.floor(Math.random() * 3)] : null;
  }

  update(dt) {
    this.t += dt;
    if (this.phase === 'travel' && this.t >= TRAVEL_TIME) this.toSite();
    if (this.phase === 'encounter') {
      this.stepT += dt;
      if (this.stepT >= STEP_TIME && this.step < 3 && this.step !== this.failAt) this.nextStep();
    }
  }
  toSite() {
    this.phase = 'site';
    this.t = 0;
  }
  nextStep() {
    this.step++;
    this.stepT = 0;
    if (this.step === 3 && !this.counted) { this.counted = true; bump(this.game.state, 'encounters'); }
    if (this.step === 3) this.game.sfx('boss');
  }

  examine(spot) {
    if (spot.done || this.picksLeft <= 0) return;
    const st = this.game.state;
    spot.done = true;
    this.picksLeft--;
    const res = { lines: [], evidence: null, orbs: 0, hit: spot.rule != null };
    if (this.human) {
      // 集めるものは、人間の証拠（state.humanRumor.ev に数える）
      const h = (st.humanRumor ||= { count: 0, day: '', ev: {} });
      res.hit = !!spot.find;
      if (spot.find) {
        h.ev[spot.find] = (h.ev[spot.find] || 0) + 1;
        res.lines.push(HUMAN_RUMOR.finds[spot.find].text);
        res.rule = `【${HUMAN_RUMOR.finds[spot.find].name}】を持ち帰った`;
        res.find = spot.find;
        this.game.sfx('ok');
      } else { res.lines.push(HUMAN_RUMOR.miss[Math.floor(Math.random() * HUMAN_RUMOR.miss.length)]); this.game.sfx('tap'); }
      spot.result = res;
      this.lastFound = spot;
      return;
    }
    if (res.hit) {
      const rule = TRIALS[this.actualId].rules[spot.rule];
      zukanEntry(st, this.actualId).rules[spot.rule] = true;
      res.lines.push(rule.trace);
      res.rule = `【${RULE_KIND_NAMES[rule.kind]}】${rule.text}`;
      if (Math.random() < INV.evidenceChanceHit) res.evidence = rollEvidence();
      this.game.sfx('ok');
    } else {
      res.lines.push(MISS_TEXTS[Math.floor(Math.random() * MISS_TEXTS.length)]);
      if (Math.random() < INV.evidenceChanceMiss) res.evidence = rollEvidence();
      else if (Math.random() < 0.5) res.orbs = INV.missOrbs[0] + Math.floor(Math.random() * (INV.missOrbs[1] - INV.missOrbs[0] + 1));
      this.game.sfx('tap');
    }
    if (res.evidence) { addEvidence(st, res.evidence, 1); this.game.tip('evidence'); }
    st.orbs += res.orbs;
    spot.result = res;
    this.lastFound = spot;
  }

  draw(ctx) {
    if (this.phase === 'travel') this.drawTravel(ctx);
    else if (this.phase === 'site') this.drawSite(ctx);
    else this.drawEncounter(ctx);
    ui.button(ctx, { x: W - 136, y: 12, w: 120, h: 44 }, 'ホーム', () => this.game.go('home'), { size: 20, fill: '#5a4a80' });
  }

  drawTravel(ctx) {
    ctx.fillStyle = '#26352e';
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    // 地図
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y < H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const pts = [[170, 520], [420, 470], [560, 300], [820, 340], [1080, 210]];
    ctx.strokeStyle = '#c9b88a';
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    text(ctx, '隠れ里', pts[0][0], pts[0][1] + 50, { size: 20, align: 'center' });
    panel(ctx, { x: pts[0][0] - 30, y: pts[0][1] - 26, w: 60, h: 46 }, { fill: '#5a4a80' });
    // 現場の印
    const [ex, ey] = pts[pts.length - 1];
    ctx.fillStyle = '#c0443a';
    ctx.beginPath();
    ctx.arc(ex, ey - 30, 20 + Math.sin(this.t * 5) * 3, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '？', ex, ey - 29, { size: 24, align: 'center' });
    text(ctx, this.site.name, ex, ey + 30, { size: 24, align: 'center', outline: true });
    // 車
    const p = Math.min(1, this.t / TRAVEL_TIME) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(p));
    const f = p - i;
    const cx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
    const cy = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    drawCar(ctx, cx, cy + 14 + Math.sin(this.t * 20) * 1.5, this.t, 0.5);
    text(ctx, `${this.site.name}へ向かっています…`, W / 2, 80, { size: 30, align: 'center', outline: true });
    text(ctx, 'タップで先へ', W / 2, H - 40, { size: 18, align: 'center', color: '#c9c0da', bold: false });
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => this.toSite(), 'スキップ');
  }

  drawSite(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1b1530');
    g.addColorStop(1, '#3a2f45');
    ctx.fillStyle = g;
    ctx.fillRect(FULL.x, 0, FULL.w, H);
    text(ctx, `現場: ${this.site.name}`, 40, 44, { size: 30 });
    text(ctx, this.picksLeft > 0 ? `あやしい場所が5か所。あと${this.picksLeft}か所だけ調べられる。` : '調べ終わった。', 40, 90, { size: 20, color: '#c9c0da', bold: false });

    this.spots.forEach((s, i) => {
      const r = { x: 34 + i * 244, y: 130, w: 232, h: 300 };
      const can = !s.done && this.picksLeft > 0;
      panel(ctx, r, { fill: s.done ? (s.result.hit ? '#3d5048' : '#2a2438') : '#463c60', stroke: this.lastFound === s ? '#ffd35c' : 'rgba(255,255,255,0.25)' });
      text(ctx, s.name, r.x + r.w / 2, r.y + 36, { size: 22, align: 'center', maxW: r.w - 16 });
      if (!s.done) {
        text(ctx, '？', r.x + r.w / 2, r.y + 140, { size: 90, align: 'center', color: can ? '#9fe0ff' : '#5a5470' });
        if (can) text(ctx, 'タップで調べる', r.x + r.w / 2, r.y + 260, { size: 17, align: 'center', color: '#9fe0ff', bold: false });
        if (can) ui.hit(r, () => this.examine(s), `場所${i}`);
      } else {
        text(ctx, s.result.find ? `見つけた（${HUMAN_RUMOR.finds[s.result.find].name}）` : s.result.hit ? `痕跡あり！（${RULE_KIND_NAMES[TRIALS[this.actualId].rules[s.rule].kind]}）` : 'はずれ', r.x + r.w / 2, r.y + 80, { size: 20, align: 'center', color: s.result.hit ? '#ffd35c' : '#8a84a0' });
        let y = r.y + 120;
        if (s.result.evidence) {
          drawItem(ctx, s.result.evidence, r.x + r.w / 2, y + 20, 22);
          text(ctx, `証拠「${EVIDENCE_BY_ID[s.result.evidence].name}」`, r.x + r.w / 2, y + 62, { size: 16, align: 'center', maxW: r.w - 16 });
          y += 90;
        }
        if (s.result.orbs) text(ctx, `霊玉 +${s.result.orbs}`, r.x + r.w / 2, y + 10, { size: 18, align: 'center', color: '#bfeaff' });
        if (this.lastFound !== s) ui.hit(r, () => { this.lastFound = s; }, '');
      }
    });

    // 調べた結果の文
    const box = { x: 34, y: 450, w: W - 68, h: 150 };
    panel(ctx, box, { fill: 'rgba(15,10,25,0.8)' });
    if (this.lastFound) {
      const res = this.lastFound.result;
      let y = wrapText(ctx, `${this.lastFound.name}: ${res.lines[0]}`, box.x + 24, box.y + 34, box.w - 48, 30, { size: 20 });
      if (res.rule) text(ctx, res.rule, box.x + 24, y + 12, { size: 22, color: '#ffd35c', maxW: box.w - 48 });
    } else {
      text(ctx, this.human ? HUMAN_RUMOR.note : '当たりの場所では、相手のルールがひとつわかる。証拠が見つかることもある。', box.x + 24, box.y + 40, { size: 20, bold: false, color: '#c9c0da' });
    }
    ui.button(ctx, { x: W - 354, y: 620, w: 320, h: 76 }, this.picksLeft > 0 ? '調べずに先へ進む' : '先へ進む', () => {
      this.phase = 'encounter';
      this.step = 0;
      this.stepT = 0;
      this.game.save();
    }, { size: 24, fill: this.picksLeft > 0 ? '#3d3552' : '#b0503f', id: '先へ進む' });
  }

  drawEncounter(ctx) {
    const game = this.game;
    const sg = this.staging;
    const p = this.stepT / STEP_TIME;
    const failed = this.step === this.failAt && this.stepT >= STEP_TIME;
    if (failed && !this.counted) { this.counted = true; bump(game.state, 'encounters'); }
    ctx.save();
    // 物音が大きいときは、画面が小さく揺れる
    if (this.step === 1 && sg.oto && !failed && game.state.settings.shake !== false) ctx.translate(Math.sin(this.t * 60) * 3 * (1 - Math.min(1, p)), 0);
    ctx.fillStyle = '#0b0810';
    ctx.fillRect(FULL.x - 10, 0, FULL.w + 20, H);
    // 霧（気配が濃いときは、濃く明るい霧がゆっくり脈打つ）
    const thick = sg.kehai;
    for (let i = 0; i < (thick ? 8 : 5); i++) {
      ctx.fillStyle = thick ? `rgba(170,150,220,${0.07 + 0.02 * this.step + 0.02 * Math.sin(this.t * 2 + i)})` : `rgba(120,100,160,${0.05 + 0.02 * this.step})`;
      ctx.beginPath();
      ctx.ellipse(W / 2 + Math.sin(this.t * 0.5 + i * 2) * 260, 380 + i * 30 - (thick ? 60 : 0), thick ? 480 : 420, thick ? 80 : 60, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (this.step === 0 && thick) {
      for (let i = 0; i < 3; i++) {
        const k = ((this.t * 0.6 + i / 3) % 1);
        ctx.strokeStyle = `rgba(200,180,255,${0.35 * (1 - k)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(W / 2, 400, 80 + k * 360, 20 + k * 90, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (this.step === 1 && !failed) {
      // 物音: 草が揺れる（大きいときは、草が多く、大きく揺れる）
      const big = sg.oto;
      ctx.strokeStyle = '#3a5a40';
      ctx.lineWidth = big ? 7 : 5;
      const n = big ? 17 : 9;
      for (let i = 0; i < n; i++) {
        const x = W / 2 - (n - 1) * 15 + i * 30;
        const sway = Math.sin(this.t * (big ? 30 : 22) + i) * (big ? 1.9 : 1);
        ctx.beginPath();
        ctx.moveTo(x, 470);
        ctx.quadraticCurveTo(x + sway * 14, 430, x + sway * 22, big ? 372 : 395);
        ctx.stroke();
      }
    }
    const ambush = this.rumor.truth === 'ambush';
    const y = this.human ? null : IDK_BY_ID[this.rumor.idkId];
    if (this.human && this.step === 2 && this.stepT < 0.55) {
      // 人間のうわさ: 小さな影が横切って、すぐ消える
      ctx.globalAlpha = 1 - this.stepT / 0.55;
      drawHuman(ctx, { id: 'murabito', name: '', x: W * 0.62 + this.stepT * 260, y: 392, r: 44, facing: 1, silhouette: true });
      ctx.globalAlpha = 1;
    }
    if (!this.human && this.step === 2 && !failed) {
      const x = -140 + Math.min(1, p) * (W + 280);
      const r = sg.kage ? 124 : 80;
      if (sg.gold) {
        // 金色に光る影（色違いのときだけ出る）
        const g = ctx.createRadialGradient(x, 370, 10, x, 370, r * 2.1);
        g.addColorStop(0, 'rgba(255,220,110,0.75)');
        g.addColorStop(0.5, 'rgba(255,200,80,0.3)');
        g.addColorStop(1, 'rgba(255,200,80,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r * 2.2, 370 - r * 2.2, r * 4.4, r * 4.4);
        for (let i = 0; i < 7; i++) {
          const a = this.t * 3 + i * 0.9;
          text(ctx, '✦', x + Math.cos(a) * r * (1.1 + 0.2 * Math.sin(a * 2)), 370 + Math.sin(a * 1.3) * r, { size: 18 + (i % 3) * 6, align: 'center', color: '#ffe9a0' });
        }
      }
      drawIdk(ctx, { id: y.id, name: y.name, color: y.color, x, y: sg.kage ? 350 : 380, r, facing: 1, silhouette: true });
    }
    if (this.step === 3) {
      const s = Math.min(1, p * 2.5);
      if (ambush) for (let i = -1; i <= 1; i++) drawHuman(ctx, { id: 'ryoshi', name: '人間', color: '#6a8a5a', x: W / 2 + i * 150, y: 370 - Math.sin(this.t * 2 + i) * 6, r: 40 + 40 * s, facing: -1 });
      else {
        if (this.rumor.shiny) {
          const g = ctx.createRadialGradient(W / 2, 360, 10, W / 2, 360, 260);
          g.addColorStop(0, `rgba(255,220,110,${0.45 + 0.15 * Math.sin(this.t * 4)})`);
          g.addColorStop(1, 'rgba(255,200,80,0)');
          ctx.fillStyle = g;
          ctx.fillRect(W / 2 - 270, 90, 540, 540);
        }
        drawIdk(ctx, { id: y.id, shiny: !!this.rumor.shiny, name: y.name, color: y.color, x: W / 2, y: 360 - Math.sin(this.t * 2) * 6, r: 60 + 60 * s, facing: -1, wide: true });
      }
    }
    ctx.restore();

    let msg = SHORT.encounter[this.step]; // 遭遇の4段階（data/text.js）
    const strong = [sg.kehai, sg.oto, sg.gold ? 'gold' : sg.kage][this.step];
    if (strong && this.step < 3) msg = strong === 'gold' ? SHORT.encounterGold : SHORT.encounterStrong[this.step];
    if (failed) msg = this.human ? this.humanEnd : SHORT.encounterMiss;
    text(ctx, msg, W / 2, 130, { size: 40, align: 'center', outline: true, color: this.step === 3 ? '#ffb0a0' : '#f4efe6' });
    (this.human ? ['気配', '物音', '影'] : ['気配', '物音', '影', '出現']).forEach((label, i) => {
      text(ctx, label, W / 2 - 180 + i * 120, 600, { size: 20, align: 'center', color: i <= this.step ? '#ffd35c' : '#4a4460' });
    });

    if (failed) {
      ui.button(ctx, { x: W / 2 - 160, y: 640, w: 320, h: 64 }, '帰る', () => {
        if (this.human) {
          // 人間のうわさ: 報酬は無い。3回調べると、人間資料館を建てられるようになる
          const opened = humanRumorDone(game.state, dayKey());
          game.toast(HUMAN_RUMOR.back, 5);
          if (opened) game.toast(HUMAN_RUMOR.opened, 6);
          game.save();
          game.go('home');
          return;
        }
        const summary = applyNothingResult(game.state, this.rumor);
        game.save();
        game.go('result', summary);
      }, { size: 26, fill: '#5a4a80' });
    } else if (this.step === 3) {
      // 4段階目: 相手の名前（待ち伏せなら、人間だったこと）を少し遅れて出す
      if (this.stepT > 0.4) text(ctx, ambush ? SHORT.ambush : this.rumor.shiny ? `${y.name}★　${SHORT.shinyAppear}` : y.name, W / 2, 196, { size: 26, align: 'center', color: '#f4efe6', outline: true });
      if (this.stepT > 0.6) {
        ui.button(ctx, { x: W / 2 - 160, y: 640, w: 320, h: 64 }, '戦う', () => {
          if (ambush) { game.go('battle', { mode: 'invasion', stageId: `ambush-${this.rumor.chapter}` }); return; }
          zukanEntry(game.state, this.actualId).seen = true;
          game.go('battle', { mode: 'trial', rumor: this.rumor, bossId: this.actualId });
        }, { size: 28, fill: '#b0503f' });
      }
    } else if (this.canSkip) {
      // 2回目からは、タップで早送りできる
      ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => { if (this.step !== this.failAt) this.nextStep(); else this.stepT = STEP_TIME; }, 'スキップ');
      text(ctx, 'タップで早送り', W / 2, 676, { size: 15, align: 'center', color: '#6a6480', bold: false });
    }
  }
}
