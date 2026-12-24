import { FULL, W } from '../screen.js';
// 戦闘画面（描画と操作）。腕試しと侵攻の両方で使う。
import { CONFIG } from '../../data/config.js';
import { TRIALS } from '../../data/trials.js';
import { stageById } from '../../data/stages.js';
import { IDK_BY_ID, ROLES } from '../../data/idk.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { BATTLE_TIPS, BOSS_LINES, DAILY, IDK_LINES, SHORT, quote } from '../../data/text.js';
import { dailyStage } from '../daily.js';
import { Battle } from '../battle.js';
import { RULE_KIND_NAMES, ruleDetail } from '../rules.js';
import { applyInvasionResult, applyTrialResult } from '../progress.js';
import { carInfo, unitDef, zukanEntry } from '../state.js';
import { drawBar, drawCar, drawHuman, drawIdk, drawItem, drawRole, drawRoleLabel, drawShadow, getImage, panel, rr, text, wrapText } from '../draw.js';
import { ui } from '../ui.js';

const H = CONFIG.screen.h;
const L = CONFIG.lane;
const R = CONFIG.rules;

const SPEED_BTN = { x: 1096, y: 8, w: 84, h: 42 };
const PAUSE_BTN = { x: 1188, y: 8, w: 84, h: 42 };
const HOME_BTN = { x: 1004, y: 8, w: 84, h: 42 };
const PANEL_Y = 528;
const SLOT = { x: 216, y: 534, w: 204, h: 86, gap: 8 };
const slotRect = (col, row) => ({ x: SLOT.x + col * (SLOT.w + SLOT.gap), y: SLOT.y + row * (SLOT.h + SLOT.gap), w: SLOT.w, h: SLOT.h });
const KIND_COLORS = { weak: '#9fe0ff', taboo: '#ff9a8a', manner: '#ffd35c' };
const STUN_MARKS = { sleep: 'Zzz…', dream: 'Zzz…', happy: '♪', distract: '夢中', flinch: 'ひるみ', wrap: '' };
const BLOCK_TEXT = { same: `場に${R.sameMax}体まで`, full: '場がいっぱい', role: '今日は出せない' };
// 背景の色（画像 assets/bg/{id}.png が無いとき）: [空の上, 空の下, 地面]
const BG = {
  trial: ['#1b1530', '#b0604f', '#2f2a3d'],
  village: ['#2a3a5a', '#d8a070', '#4a5a3a'],
  town: ['#30304a', '#c88a70', '#4a4a52'],
  lab: ['#1a2a3a', '#6a9aa8', '#3a444a'],
  base: ['#2a2a2a', '#a08a60', '#4a4638'],
  capital: ['#2a1a3a', '#d8b060', '#4a3a4a'],
};

export class BattleScene {
  // args: 腕試し { mode: 'trial', rumor, bossId } / 侵攻 { mode: 'invasion', stageId }
  constructor(game, { mode = 'trial', rumor = null, bossId = null, stageId = null }) {
    this.game = game;
    this.mode = mode;
    this.rumor = rumor;
    this.bossId = bossId;
    const st = game.state;
    // 今日のうわさ: 相手の強さを手持ちに合わせ、その日だけの条件を付ける
    const daily = rumor && rumor.daily ? dailyStage(rumor.idkId, rumor.cond, rumor.level) : null;
    this.dailyCond = daily ? DAILY.conds[rumor.cond] : null;
    this.stage = mode === 'trial' ? (daily ? daily.stage : TRIALS[bossId]) : stageById(stageId);
    this.title = daily ? `${DAILY.title}: ${this.stage.site.name}` : mode === 'trial' ? `腕試し: ${this.stage.site.name}` : this.stage.name;
    this.known = mode === 'trial' ? zukanEntry(st, bossId).rules : [];
    this.battle = new Battle({
      mode, stage: this.stage, bossId,
      party: st.party.map((id) => unitDef(st, id)),
      items: daily && daily.noItems ? [] : st.loadout.filter((id) => (st.items[id] || 0) > 0).map((id) => ({ id, count: Math.min(st.items[id], R.itemCarry) })),
      car: carInfo(st),
      mods: daily ? daily.mods : {},
    });
    this.speed = 1;
    this.paused = false;
    this.tip = st.battleTip ? null : 0; // 最初の戦闘だけ、出撃ボタンと霊力の説明を出す（その間は止まる）
    this.t = 0;
    this.resultDelay = 0;
    // 台詞の帯（画面の上のほうに短く出る。戦闘は止めない）: 腕試しの相手の「登場」、問いかけへの返事、人間のボスの登場・敗北
    this.speech = null; // { id, name, color, human, text, t }
    this.bossSeen = false;
    this.bossGone = false;
    if (mode === 'trial' && !this.battle.choice) this.speak(IDK_BY_ID[bossId], IDK_LINES[bossId]?.enter);
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: 60 + Math.random() * 220, s: Math.random() * 1.6 + 0.4 }));
  }

  update(dt) {
    this.t += dt;
    if (this.paused || this.tip != null) return;
    const b = this.battle;
    for (let i = 0; i < this.speed; i++) b.update(dt);
    for (const s of b.sounds.splice(0)) this.game.sfx(s);
    if (b.result) this.resultDelay += dt;
    // 人間のボスが現れたとき・倒したときの台詞（data/text.js の BOSS_LINES）
    if (!this.bossSeen && b.bossSpawned) {
      this.bossSeen = true;
      if (!b.trial) this.speak(b.bossDef, BOSS_LINES[b.bossDef.id]?.enter, true);
    }
    if (this.bossSeen && !this.bossGone && b.boss && !b.boss.alive) {
      this.bossGone = true;
      if (!b.trial) this.speak(b.bossDef, BOSS_LINES[b.bossDef.id]?.defeat, true);
    }
    if (this.speech && !b.choice && (this.speech.t -= dt) <= 0) this.speech = null;
  }
  // 台詞の帯を出す。who は data/idk.js か data/enemies.js の1体ぶん
  speak(who, line, human = false) {
    if (line) this.speech = { id: who.id, name: who.name, color: who.color, human, text: line, t: 4.5 };
  }

  // 撤退してホームへ（1タップで戻れる。失うのは使った道具だけ。報酬は出ない）
  retreat() {
    const b = this.battle;
    b.retreated = true;
    b.finish('lose');
    const st = this.game.state;
    if (this.mode === 'trial') applyTrialResult(st, b, this.rumor); else applyInvasionResult(st, b, this.stage);
    this.game.save();
    this.game.toast('撤退した。使った道具だけがなくなった');
    this.game.go('home');
  }

  finish() {
    const st = this.game.state;
    const summary = this.mode === 'trial' ? applyTrialResult(st, this.battle, this.rumor) : applyInvasionResult(st, this.battle, this.stage);
    // 結果画面の「もう一度」: 侵攻はいつでも。腕試しは、3回仲間にした相手だけ（調査を省ける相手）。今日のうわさは、まだ勝っていないあいだ
    if (this.mode === 'invasion') { if (!this.stage.ambush) summary.again = { mode: 'invasion', stageId: this.stage.id }; }
    else if (this.rumor.daily ? !(st.daily && st.daily.done) : zukanEntry(st, this.bossId).befriended >= CONFIG.rumor.quickAfter) summary.again = { mode: 'trial', rumor: this.rumor, bossId: this.bossId };
    this.game.save();
    this.game.go('result', summary);
  }

  // ---------------- 描画 ----------------
  draw(ctx) {
    const b = this.battle;
    this.drawBackground(ctx);
    this.drawBases(ctx);
    if (b.order === 'hold') this.drawHoldLine(ctx);
    this.drawUnits(ctx);
    this.drawEffects(ctx);
    this.drawTopBar(ctx);
    if (b.trial) this.drawRules(ctx);
    this.drawPanel(ctx);
    if (this.speech && !b.choice && this.tip == null) this.drawSpeech(ctx);
    this.drawOverlay(ctx);
  }

  // 台詞の帯: 顔・名前・台詞。腕試しでは左上のルールの表をよけて右へ寄せる
  drawSpeech(ctx) {
    const s = this.speech;
    const r = this.battle.trial ? { x: 472, y: 106, w: 796, h: 52 } : { x: W / 2 - 400, y: 106, w: 800, h: 52 };
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, s.t * 2, (4.5 - s.t) * 4));
    panel(ctx, r, { fill: 'rgba(244,239,230,0.96)', stroke: '#1d1826', radius: 26 });
    const face = { id: s.id, name: s.name, color: s.color, x: r.x + 30, y: r.y + r.h / 2, r: 19, facing: 1 };
    if (s.human) drawHuman(ctx, face); else drawIdk(ctx, face);
    text(ctx, `${s.name}${quote(s.text)}`, r.x + 60, r.y + r.h / 2 + 1, { size: 22, color: '#1d1826', maxW: r.w - 80 });
    ctx.restore();
  }

  drawBackground(ctx) {
    const key = this.mode === 'trial' ? this.bossId : this.stage.bg;
    const bg = getImage(`assets/bg/${key}.png`);
    if (bg) {
      ctx.drawImage(bg, 0, 0, W, PANEL_Y);
      // 横に広い画面では、戦場は中央のまま、背景だけを左右へ延ばす（絵を裏返してつなぐと、つなぎ目が目立たない）
      const pad = -FULL.x;
      if (pad > 0) {
        const sw = Math.min(bg.width, (pad / W) * bg.width);
        ctx.save();
        ctx.scale(-1, 1);
        ctx.drawImage(bg, 0, 0, sw, bg.height, 0, 0, pad, PANEL_Y); // 左側（左端を裏返す）
        ctx.drawImage(bg, bg.width - sw, 0, sw, bg.height, -W - pad, 0, pad, PANEL_Y); // 右側（右端を裏返す）
        ctx.restore();
      }
      return;
    }
    const c = BG[this.mode === 'trial' ? 'trial' : this.stage.bg] || BG.trial;
    const g = ctx.createLinearGradient(0, 0, 0, L.groundY);
    g.addColorStop(0, c[0]);
    g.addColorStop(1, c[1]);
    ctx.fillStyle = g;
    ctx.fillRect(FULL.x, 0, FULL.w, L.groundY);
    ctx.fillStyle = '#f4efe6';
    for (const s of this.stars) {
      ctx.globalAlpha = 0.3 + 0.25 * Math.sin(this.t * 1.5 + s.x);
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f3e3b0';
    ctx.beginPath();
    ctx.arc(980, 130, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,14,34,0.45)'; // 遠くの山（キャラクターが沈まないよう、濃くしすぎない）
    ctx.beginPath();
    ctx.moveTo(0, L.groundY);
    for (let x = 0; x <= W; x += 80) ctx.lineTo(x, L.groundY - 70 - 40 * Math.sin(x * 0.011) - 25 * Math.sin(x * 0.027 + 1));
    ctx.lineTo(W, L.groundY);
    ctx.fill();
    ctx.fillStyle = c[2];
    ctx.fillRect(FULL.x, L.groundY, FULL.w, PANEL_Y - L.groundY);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(FULL.x, L.groundY, FULL.w, 8);
  }

  drawBases(ctx) {
    const b = this.battle;
    const cy = L.groundY;
    const car = b.car;
    drawCar(ctx, car.x + (car.hitFlash > 0 ? Math.sin(this.t * 90) * 3 : 0), cy, this.t);
    drawBar(ctx, car.x - 70, cy - 172, 140, 10, car.hp / car.maxHp, '#6fd08c');
    text(ctx, `朧車 ${Math.ceil(car.hp)}`, car.x, cy - 186, { size: 16, align: 'center', outline: true });

    const nest = b.nest;
    const nx = nest.x + (nest.hitFlash > 0 ? Math.sin(this.t * 90) * 3 : 0);
    ctx.save();
    ctx.globalAlpha = nest.alive ? 1 : 0.35;
    if (!b.trial) {
      // 人間の砦
      ctx.fillStyle = '#5a5560';
      ctx.fillRect(nx - 60, cy - 150, 120, 150);
      ctx.fillStyle = '#45404c';
      for (let i = 0; i < 4; i++) ctx.fillRect(nx - 60 + i * 34, cy - 166, 20, 18);
      ctx.fillStyle = '#2a2530';
      rr(ctx, nx - 22, cy - 60, 44, 60, 6);
      ctx.fill();
      ctx.fillStyle = '#c0443a';
      ctx.fillRect(nx + 20, cy - 206, 4, 42);
      ctx.fillRect(nx + 24, cy - 206, 30, 18);
    } else if (this.stage.boss.submerge) {
      ctx.fillStyle = '#1d4a6a';
      ctx.beginPath();
      ctx.ellipse(nx - 70, cy + 14, 250, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,220,255,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(nx - 70 + Math.sin(this.t + i * 2) * 40, cy + 8 + i * 8, 60 + i * 30, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (this.stage.special?.knock) {
      ctx.fillStyle = '#3a3048';
      ctx.fillRect(nx - 70, cy - 170, 140, 170);
      ctx.fillStyle = '#7a5a48';
      rr(ctx, nx - 48, cy - 140, 96, 140, 6);
      ctx.fill();
      ctx.fillStyle = '#e8c23a';
      ctx.beginPath();
      ctx.arc(nx - 30, cy - 66, 6, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '3', nx, cy - 112, { size: 26, align: 'center', color: '#2a2030' });
    } else if (b.escort) {
      ctx.fillStyle = '#4a3a30';
      ctx.beginPath();
      ctx.moveTo(nx - 110, cy - 110);
      ctx.lineTo(nx, cy - 175);
      ctx.lineTo(nx + 110, cy - 110);
      ctx.fill();
      ctx.fillStyle = '#c9b88a';
      ctx.fillRect(nx - 85, cy - 110, 170, 110);
      ctx.fillStyle = '#8a9a5a';
      ctx.fillRect(nx - 85, cy - 22, 170, 22);
      ctx.fillStyle = '#b04a4a';
      rr(ctx, nx - 26, cy - 34, 52, 14, 4);
      ctx.fill();
    } else {
      ctx.fillStyle = '#17121f';
      ctx.beginPath();
      ctx.moveTo(nx - 95, cy);
      ctx.quadraticCurveTo(nx - 80, cy - 150, nx, cy - 160);
      ctx.quadraticCurveTo(nx + 85, cy - 150, nx + 95, cy);
      ctx.fill();
      ctx.fillStyle = '#07050b';
      ctx.beginPath();
      ctx.ellipse(nx - 10, cy - 45, 38, 45, 0, Math.PI, 0);
      ctx.lineTo(nx + 28, cy);
      ctx.lineTo(nx - 48, cy);
      ctx.fill();
      if (nest.alive) {
        ctx.fillStyle = `rgba(255,120,90,${0.6 + 0.4 * Math.sin(this.t * 3)})`;
        ctx.beginPath();
        ctx.arc(nx - 24, cy - 60, 5, 0, Math.PI * 2);
        ctx.arc(nx + 2, cy - 60, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    const name = b.nestName;
    const ty = b.trial ? cy - 196 : cy - 226;
    if (b.escort) {
      text(ctx, `${name}（ここまで届ける）`, nest.x - 10, ty, { size: 16, align: 'center', outline: true });
    } else {
      drawBar(ctx, nest.x - 70, ty + 14, 140, 10, nest.hp / nest.maxHp, '#b07be0');
      text(ctx, nest.alive ? `${name} ${Math.ceil(nest.hp)}` : `${name}（落ちた）`, nest.x - 10, ty, { size: 16, align: 'center', outline: true, maxW: 230 });
    }
  }

  drawHoldLine(ctx) {
    const x = this.battle.frontX + 34;
    ctx.save();
    ctx.strokeStyle = 'rgba(159,224,255,0.6)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(x, L.groundY - 120);
    ctx.lineTo(x, L.groundY + 60);
    ctx.stroke();
    ctx.restore();
    text(ctx, '待て', x, L.groundY - 134, { size: 18, align: 'center', color: '#9fe0ff', outline: true });
  }

  drawUnits(ctx) {
    const units = [...this.battle.units].sort((a, b) => a.yOff - b.yOff);
    for (const u of units) {
      const facing = u.side === 'ally' ? 1 : -1;
      const big = u.isBoss ? 1.25 : 1;
      let y = L.groundY + u.yOff - u.radius;
      if (u.flying) y -= CONFIG.flyHeight + Math.sin(this.t * 3 + u.uid) * 6;
      else if (u.moving) y -= Math.abs(Math.sin(u.age * 9)) * 4; // 歩行時の上下の揺れ
      // 第4形態（存在進化）: 足元に金色の輪を1つ
      if (u.form >= 4 && u.side === 'ally') {
        const gy = L.groundY + u.yOff;
        const rw = u.radius * 1.25;
        ctx.save();
        ctx.globalAlpha = (u.down > 0 ? 0.35 : 0.75) + Math.sin(this.t * 4 + u.uid) * 0.15;
        ctx.strokeStyle = '#ffd35c';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#ffe9a0';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(u.x, gy, rw, rw * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const atkP = Math.max(0, u.atkAnim) / 0.28;
      if (u.ab.hop && atkP > 0) y -= Math.sin(atkP * Math.PI) * 46;

      if (u.state === 'submerged') {
        ctx.strokeStyle = 'rgba(160,220,255,0.8)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 2; i++) {
          ctx.beginPath();
          ctx.ellipse(u.x, L.groundY + 6, 40 + i * 26 + Math.sin(this.t * 2) * 6, 7 + i * 3, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#f1ecd9';
        ctx.beginPath();
        ctx.arc(u.x - 10, L.groundY - 2, 4, 0, Math.PI * 2);
        ctx.arc(u.x + 10, L.groundY - 2, 4, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, `${u.name}（潜っている）`, u.x, L.groundY - 40, { size: 16, align: 'center', color: '#9fe0ff', outline: true });
        continue;
      }

      if (u.down > 0) {
        // 倒れて、立ち上がるのを待っている（横になって半透明。敵は素通りする）
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.translate(u.x, L.groundY + u.yOff - u.radius * 0.45);
        ctx.rotate(-facing * Math.PI / 2);
        drawIdk(ctx, { id: u.defId, form: u.form, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing });
        ctx.restore();
        text(ctx, `あと${Math.max(1, Math.ceil(u.down))}秒で立ち上がる`, u.x, L.groundY + u.yOff - u.radius * 1.5, { size: 15, align: 'center', color: '#b8f0c8', outline: true });
        continue;
      }

      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(u.x, L.groundY + u.yOff + 2, u.radius * 0.8, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (u.hitFlash > 0 && Math.floor(this.t * 30) % 2 === 0) ctx.globalAlpha = 0.35; // 被弾時の点滅
      ctx.translate(u.x + facing * atkP * 8, y);
      ctx.rotate(facing * atkP * 0.28); // 攻撃時の前傾
      if (u.stunKind === 'sleep' || u.stunKind === 'dream') ctx.scale(1 + Math.sin(this.t * 2) * 0.04, 1 - Math.sin(this.t * 2) * 0.04); // 睡眠時の伸縮
      if (u.dashing && u.moving) {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 3;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(-facing * (u.radius + 6), i * 12);
          ctx.lineTo(-facing * (u.radius + 40), i * 12);
          ctx.stroke();
        }
      }
      if (u.isMinion) drawShadow(ctx, 0, 0, u.radius, this.t + u.uid);
      else if (u.human) drawHuman(ctx, { id: u.defId, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing });
      else drawIdk(ctx, { id: u.defId, form: u.form, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big * (u.form >= 3 ? CONFIG.growth.form3Scale : 1), facing }); // 第3形態は一回り大きく見せる（当たり判定は変えない）
      if (u.stun > 0) {
        // 足止め中のしるし
        ctx.strokeStyle = '#f4efe6';
        ctx.lineWidth = 4;
        for (let i = -1; i <= 1; i += 2) {
          ctx.beginPath();
          ctx.ellipse(0, i * u.radius * 0.4, u.radius * 1.05, 5, 0.15, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      const top = y - u.radius * big - 12;
      // 役割のしるし（色とアイコン）
      if (u.role) drawRole(ctx, u.role, u.x - u.radius - 2, top + 2, 6);
      if (u.hp < u.maxHp || u.isBoss) {
        drawBar(ctx, u.x - u.radius + 8, top, u.radius * 2 - 8, 5, u.hp / u.maxHp, u.side === 'ally' ? '#6fd08c' : '#e0607e');
      }
      if (u.ramp > 0) text(ctx, `炎+${Math.round(u.ramp * 100)}%`, u.x + u.radius, top - 6, { size: 13, align: 'center', color: '#9dff6a', outline: true });
      if (u.dry) text(ctx, '乾', u.x + u.radius, top - 6, { size: 14, align: 'center', color: '#ffd35c', outline: true });
      if (u.isBoss) text(ctx, u.name, u.x, top - 14, { size: 18, align: 'center', color: '#ffb0a0', outline: true });
      if (u.isBoss && u.state === 'surfaced') text(ctx, `あと${Math.max(0, Math.ceil(u.stateTimer))}秒で潜る`, u.x, top - 38, { size: 16, align: 'center', color: '#9fe0ff', outline: true });
      if (u.stun > 0 && STUN_MARKS[u.stunKind]) {
        text(ctx, STUN_MARKS[u.stunKind], u.x + u.radius * 0.6, top - (u.isBoss ? 60 : 12), { size: 18, align: 'center', color: '#fff6d8', outline: true });
      }
    }
  }

  drawEffects(ctx) {
    const b = this.battle;
    for (const e of b.effects) {
      const p = 1 - e.t / e.max; // 0→1
      if (e.type === 'hit') {
        ctx.strokeStyle = `rgba(255,240,170,${1 - p})`;
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(e.x + Math.cos(a) * (6 + p * 10), e.y + Math.sin(a) * (6 + p * 10));
          ctx.lineTo(e.x + Math.cos(a) * (12 + p * 20), e.y + Math.sin(a) * (12 + p * 20));
          ctx.stroke();
        }
      } else if (e.type === 'fall') {
        // 倒された人間: ぱたりと横に倒れ、少しして消える（流血や傷は描かない）
        const tip = Math.min(1, p * 4);
        ctx.save();
        ctx.globalAlpha = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
        ctx.translate(e.x, L.groundY - e.r * (1 - tip * 0.6));
        ctx.rotate((-Math.PI / 2) * tip);
        drawHuman(ctx, { id: e.defId, name: e.name, color: e.color, x: 0, y: 0, r: e.r, facing: -1 });
        ctx.restore();
      } else if (e.type === 'poof') {
        // 倒れた者は、煙になって消える
        ctx.fillStyle = `rgba(220,210,235,${0.6 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y - p * 20, e.r * (0.6 + p), 0, Math.PI * 2);
        ctx.arc(e.x - e.r * 0.6, e.y - p * 34, e.r * (0.3 + p * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (e.type === 'shock') {
        ctx.strokeStyle = `rgba(255,220,140,${1 - p})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(e.x, L.groundY, e.r * p, 14 * p, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.type === 'ball') {
        const x = e.x + (e.x2 - e.x) * p;
        const y = L.groundY - 40 - Math.sin(p * Math.PI) * 70;
        ctx.fillStyle = '#f0e0c8';
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1d1826';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (e.type === 'hand') {
        const h = Math.sin(Math.min(1, p * 1.4) * Math.PI) * 60;
        ctx.strokeStyle = '#f1e6ea';
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, L.groundY + 4);
        ctx.lineTo(e.x + 4, L.groundY - h);
        ctx.stroke();
        ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.moveTo(e.x + 4, L.groundY - h);
          ctx.lineTo(e.x + 4 + i * 6, L.groundY - h - 14);
          ctx.stroke();
        }
        ctx.lineCap = 'butt';
      }
    }
    for (const t of b.texts) {
      text(ctx, t.text, t.x, t.y, { size: t.big ? 32 : 18, align: 'center', color: t.big ? '#ffb0a0' : '#fff6d8', outline: true, alpha: Math.min(1, t.t / (t.max * 0.4)) });
    }
  }

  drawTopBar(ctx) {
    const b = this.battle;
    ctx.fillStyle = 'rgba(15,10,25,0.7)';
    ctx.fillRect(FULL.x, 0, FULL.w, 58);
    text(ctx, this.title, 18, 22, { size: 20, maxW: 300 });
    const sec = Math.floor(b.time);
    const left = Math.max(0, b.enrageAfter - sec);
    text(ctx, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, 18, 44, { size: 16, bold: false });
    text(ctx, b.enraged ? '敵が強化中' : `敵の強化まで ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, 70, 44, { size: 14, bold: false, color: left < 60 ? '#ff9a8a' : '#c9c0da' });
    text(ctx, b.statusText(), 660, 30, { size: 18, align: 'center', color: b.bossSpawned || b.enraged ? '#ffb0a0' : '#f3e3b0', maxW: 640 });
    ui.button(ctx, HOME_BTN, 'ホーム', () => this.retreat(), { size: 18, fill: '#5a4a80' });
    ui.button(ctx, SPEED_BTN, `速さ×${this.speed}`, () => { this.speed = (this.speed % 3) + 1; }, { size: 18, fill: this.speed === 3 ? '#a04a6a' : this.speed === 2 ? '#7a4a8a' : '#3d3552', id: '速さ' }); // 1倍 → 2倍 → 3倍 → 1倍
    ui.button(ctx, PAUSE_BTN, '一時停止', () => { this.paused = true; }, { size: 18 });
    if (this.dailyCond) {
      panel(ctx, { x: 990, y: 62, w: 282, h: 30 }, { fill: 'rgba(60,20,30,0.85)', stroke: '#ff9a8a', radius: 15 });
      text(ctx, `今日の条件: ${this.dailyCond.name}`, 1131, 78, { size: 15, align: 'center', color: '#ffd0c8', maxW: 262 });
    }
    if (b.bossActive()) {
      drawBar(ctx, 480, 66, 500, 12, b.boss.hp / b.boss.maxHp, '#e0607e');
      text(ctx, `${b.boss.name}  ${Math.ceil(b.boss.hp)} / ${b.boss.maxHp}`, 730, 92, { size: 16, align: 'center', outline: true });
    }
  }

  // ルール3つの達成状況（腕試しのあいだ常時表示）
  drawRules(ctx) {
    const b = this.battle;
    const r = { x: 8, y: 64, w: 452, h: 96 };
    panel(ctx, r, { fill: 'rgba(15,10,25,0.72)', radius: 8 });
    b.rules.forEach((rule, i) => {
      const y = r.y + 18 + i * 30;
      text(ctx, RULE_KIND_NAMES[rule.kind], r.x + 10, y, { size: 16, color: KIND_COLORS[rule.kind] });
      const known = this.known[i];
      const detail = known ? ruleDetail(rule, b) : '';
      text(ctx, known ? rule.text : '？？？', r.x + 70, y, { size: 16, bold: false, maxW: detail ? 250 : 330 });
      if (detail) text(ctx, detail, r.x + r.w - 40, y, { size: 14, align: 'right', color: '#c9c0da', bold: false });
      const mark = rule.status === 'ok' ? '○' : rule.status === 'broken' ? '×' : '…';
      const color = rule.status === 'ok' ? '#6fd08c' : rule.status === 'broken' ? '#ff6a6a' : '#b8b0c8';
      text(ctx, mark, r.x + r.w - 20, y, { size: 20, align: 'center', color });
    });
  }

  drawPanel(ctx) {
    const b = this.battle;
    ctx.fillStyle = '#17121f';
    ctx.fillRect(FULL.x, PANEL_Y, FULL.w, H - PANEL_Y);

    // 霊力
    const cap = b.energyCap;
    text(ctx, '霊力', 16, 552, { size: 18, color: '#9fe0ff' });
    text(ctx, `${Math.floor(b.energy)}`, 16, 584, { size: 28 });
    text(ctx, `/ ${cap}`, 96, 587, { size: 16, bold: false, color: '#b8b0c8' });
    const mul = b.regenMul;
    text(ctx, `毎秒 +${Math.round(b.carInfo.regen * mul * 10) / 10}`, 16, 612, { size: 16, bold: false, color: mul > 1 ? '#ffd35c' : mul < 1 ? '#ff9a8a' : '#b8b0c8' });
    drawBar(ctx, 16, 626, 186, 8, b.energy / cap, '#6fc3e8');
    const n = b.allyCount();
    text(ctx, `場の仲間 ${n} / ${b.fieldMax}`, 16, 660, { size: 17, color: n >= b.fieldMax ? '#ff9a8a' : '#f4efe6' });
    text(ctx, `同じIDKは${this.battle.stage.sameMax ?? R.sameMax}体まで`, 16, 686, { size: 13, bold: false, color: '#b8b0c8' });

    // 出撃ボタン（役割の色で縁取る）
    b.party.forEach((def, i) => {
      const r = slotRect(i, 0);
      const block = b.deployBlock(def.id);
      panel(ctx, r, { fill: block ? '#2a2438' : '#463c60', stroke: block ? 'rgba(255,255,255,0.12)' : ROLES[def.role].color, radius: 10 });
      ctx.save();
      if (block) ctx.globalAlpha = 0.5;
      drawIdk(ctx, { id: def.id, form: def.form, name: def.name, color: def.color, x: r.x + 42, y: r.y + r.h / 2, r: 30, facing: 1 });
      text(ctx, def.name, r.x + 80, r.y + 22, { size: 19, maxW: r.w - 86 });
      drawRoleLabel(ctx, def.role, r.x + 80, r.y + 46, 14);
      text(ctx, `霊力 ${def.cost}`, r.x + 80, r.y + 68, { size: 18, color: b.energy >= def.cost ? '#9fe0ff' : '#e08a8a' });
      ctx.restore();
      const cd = b.cooldowns[def.id] || 0;
      if (cd > 0) {
        ctx.save();
        rr(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.clip();
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(r.x, r.y, r.w * (cd / (b.cooldownMax[def.id] || def.redeploy)), r.h);
        ctx.restore();
        text(ctx, `あと${Math.ceil(cd)}秒`, r.x + 42, r.y + r.h / 2, { size: 17, align: 'center', color: '#ffd35c', outline: true });
      } else if (BLOCK_TEXT[block]) {
        text(ctx, BLOCK_TEXT[block], r.x + 42, r.y + r.h / 2, { size: 13, align: 'center', color: '#ffd35c', outline: true });
      }
      ui.hit(r, () => b.deploy(def.id), `出撃:${def.id}`);
    });

    // 進め／待て
    const or = slotRect(0, 1);
    const hold = b.order === 'hold';
    panel(ctx, or, { fill: hold ? '#2b5b78' : '#5a4a30', stroke: 'rgba(255,255,255,0.45)', radius: 10 });
    text(ctx, hold ? '待て' : '進め', or.x + or.w / 2, or.y + 30, { size: 26, align: 'center' });
    text(ctx, hold ? '仲間は手前で止まる' : '仲間は前へ進む', or.x + or.w / 2, or.y + 62, { size: 15, align: 'center', bold: false, color: '#d8d0e8' });
    ui.hit(or, () => b.toggleOrder(), '進め待て');

    // 道具（使ったあと10秒は使えない）
    b.items.forEach((it, i) => {
      const r = slotRect(i + 1, 1);
      const def = ITEM_BY_ID[it.id];
      const ok = !b.itemBlock(it.id);
      panel(ctx, r, { fill: ok ? '#3d5048' : '#2a2438', stroke: ok ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)', radius: 10 });
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.5;
      drawItem(ctx, it.id, r.x + 42, r.y + r.h / 2, 26);
      text(ctx, def.name, r.x + 80, r.y + 28, { size: 19, maxW: r.w - 86 });
      text(ctx, `のこり ${it.count}`, r.x + 80, r.y + 60, { size: 17, bold: false, color: '#c9c0da' });
      ctx.restore();
      if (it.cd > 0 && it.count > 0) text(ctx, `あと${Math.ceil(it.cd)}秒`, r.x + 42, r.y + r.h / 2, { size: 17, align: 'center', color: '#ffd35c', outline: true });
      ui.hit(r, () => b.useItem(it.id), `道具:${it.id}`);
    });

    // 扉をたたく／呼ぶ（花子さん）
    if (b.trial && this.stage.special?.knock && !b.bossSpawned) {
      const r = slotRect(4, 1);
      const can = b.canKnock();
      const half = (r.w - 8) / 2;
      ui.button(ctx, { x: r.x, y: r.y, w: half, h: r.h }, 'ノック', () => b.knockDoor(), { size: 22, enabled: can, fill: '#7a5a48' });
      ui.button(ctx, { x: r.x + half + 8, y: r.y, w: half, h: r.h }, '呼ぶ', () => b.call(), { size: 22, enabled: can, fill: '#7a4a8a' });
    }
  }

  // 最初の戦闘の説明: 説明している場所を光らせ、下に文章を出す。タップで次へ。
  drawTip(ctx) {
    const tip = BATTLE_TIPS[this.tip];
    const area = { deploy: { x: 210, y: 528, w: 1066, h: 98 }, energy: { x: 6, y: 532, w: 204, h: 104 }, field: { x: 20, y: 200, w: W - 40, h: 300 } }[tip.area];
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,18,0.72)';
    ctx.beginPath();
    ctx.rect(FULL.x, 0, FULL.w, H);
    ctx.rect(area.x, area.y, area.w, area.h);
    ctx.fill('evenodd');
    ctx.strokeStyle = `rgba(255,211,92,${0.7 + 0.3 * Math.sin(this.t * 5)})`;
    ctx.lineWidth = 5;
    ctx.strokeRect(area.x, area.y, area.w, area.h);
    ctx.restore();
    const r = { x: 160, y: tip.area === 'field' ? 40 : 250, w: 960, h: 170 };
    panel(ctx, r, { fill: 'rgba(20,14,34,0.96)' });
    text(ctx, `戦いの説明 ${this.tip + 1}/${BATTLE_TIPS.length}`, r.x + 26, r.y + 30, { size: 18, color: '#ffd35c' });
    wrapText(ctx, tip.text, r.x + 26, r.y + 68, r.w - 52, 32, { size: 22 });
    text(ctx, '▼ タップで次へ', r.x + r.w - 24, r.y + r.h - 22, { size: 16, align: 'right', color: '#9fe0ff', bold: false });
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => {
      this.tip++;
      this.game.sfx('tap');
      if (this.tip >= BATTLE_TIPS.length) {
        this.tip = null;
        this.game.state.battleTip = true;
        this.game.save();
      }
    }, 'dialog');
  }

  drawOverlay(ctx) {
    const b = this.battle;
    if (this.tip != null && !b.choice) { this.drawTip(ctx); return; }
    // 開戦時の問いかけ
    if (b.choice) {
      ui.block(ctx, 0.6);
      const boss = IDK_BY_ID[this.bossId];
      drawIdk(ctx, { id: boss.id, name: boss.name, color: boss.color, x: W / 2, y: 190, r: 70, facing: -1 });
      text(ctx, quote(b.choice.question), W / 2, 310, { size: 40, align: 'center', outline: true });
      b.choice.options.forEach((opt, i) => {
        ui.button(ctx, { x: W / 2 - 480 + i * 330, y: 380, w: 300, h: 80 }, opt, () => {
          const reply = b.choice.replies?.[i]; // えらんだ答えごとの返事（戦闘の中身は変わらない）
          b.answerChoice(i);
          this.speak(boss, reply);
        }, { size: 26, fill: '#5a4a80' });
      });
      return;
    }
    if (b.result) {
      ctx.fillStyle = `rgba(10,6,18,${Math.min(0.72, this.resultDelay)})`;
      ctx.fillRect(FULL.x, 0, FULL.w, H);
      if (this.resultDelay < 0.8) return;
      ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => {}, '');
      const win = b.result === 'win';
      text(ctx, win ? '勝利！' : '敗北…', W / 2, 250, { size: 72, align: 'center', color: win ? '#ffd35c' : '#9fb0d8', outline: true });
      if (!win) {
        text(ctx, SHORT.lose, W / 2, 318, { size: 26, align: 'center', outline: true });
        text(ctx, '失ったのは、使った道具だけ。仲間も霊玉も減らない。', W / 2, 358, { size: 18, align: 'center', bold: false, color: '#c9c0da' });
      }
      ui.button(ctx, { x: W / 2 - 150, y: 400, w: 300, h: 76 }, '結果を見る', () => this.finish(), { size: 26, fill: '#5a4a80' });
      return;
    }
    if (this.paused) {
      ui.block(ctx);
      text(ctx, '一時停止中', W / 2, 250, { size: 56, align: 'center' });
      ui.button(ctx, { x: W / 2 - 290, y: 400, w: 270, h: 76 }, 'つづける', () => { this.paused = false; }, { size: 24, fill: '#5a4a80' });
      ui.button(ctx, { x: W / 2 + 20, y: 400, w: 270, h: 76 }, '撤退してホームへ', () => this.retreat(), { size: 24 });
    }
  }
}
