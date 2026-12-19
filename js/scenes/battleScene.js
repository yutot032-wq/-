// 戦闘画面（描画と操作）。
import { CONFIG } from '../../data/config.js';
import { BOSSES } from '../../data/bosses.js';
import { YOKAI_BY_ID } from '../../data/yokai.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { Battle } from '../battle.js';
import { RULE_KIND_NAMES, ruleDetail } from '../rules.js';
import { applyBattleResult } from '../progress.js';
import { carHp, unitDef, zukanEntry } from '../state.js';
import { drawBar, drawCar, drawItem, drawRoleLabel, drawShadow, drawYokai, font, getImage, panel, rr, text } from '../draw.js';
import { ui } from '../ui.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const L = CONFIG.lane;

const SPEED_BTN = { x: 1096, y: 8, w: 84, h: 42 };
const PAUSE_BTN = { x: 1188, y: 8, w: 84, h: 42 };
const PANEL_Y = 528;
const UPGRADE_BTN = { x: 14, y: 632, w: 190, h: 76 };
const SLOT = { x: 216, y: 534, w: 204, h: 86, gap: 8 };
const slotRect = (col, row) => ({ x: SLOT.x + col * (SLOT.w + SLOT.gap), y: SLOT.y + row * (SLOT.h + SLOT.gap), w: SLOT.w, h: SLOT.h });
const KIND_COLORS = { weak: '#9fe0ff', taboo: '#ff9a8a', manner: '#ffd35c' };
const STUN_MARKS = { sleep: 'Zzz…', happy: '♪', distract: '夢中', flinch: 'ひるみ', wrap: '' };

export class BattleScene {
  // args: { rumor, bossId }
  constructor(game, { rumor, bossId }) {
    this.game = game;
    this.rumor = rumor;
    this.bossId = bossId;
    this.stage = BOSSES[bossId];
    const st = game.state;
    this.known = zukanEntry(st, bossId).rules;
    this.battle = new Battle({
      stage: this.stage, bossId,
      party: st.party.map((id) => unitDef(st, id)),
      items: st.loadout.filter((id) => (st.items[id] || 0) > 0).map((id) => ({ id, count: Math.min(st.items[id], CONFIG.itemCarry) })),
      carHp: carHp(st),
    });
    this.speed = 1;
    this.paused = false;
    this.t = 0;
    this.resultDelay = 0;
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: 60 + Math.random() * 220, s: Math.random() * 1.6 + 0.4 }));
  }

  update(dt) {
    this.t += dt;
    if (this.paused) return;
    const b = this.battle;
    for (let i = 0; i < this.speed; i++) b.update(dt);
    for (const s of b.sounds.splice(0)) this.game.sfx(s);
    if (b.result) this.resultDelay += dt;
  }

  finish() {
    const summary = applyBattleResult(this.game.state, this.battle, this.rumor);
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
    this.drawRules(ctx);
    this.drawPanel(ctx);
    this.drawOverlay(ctx);
  }

  drawBackground(ctx) {
    const bg = getImage(`assets/bg/${this.bossId}.png`);
    if (bg) {
      ctx.drawImage(bg, 0, 0, W, PANEL_Y);
      return;
    }
    const g = ctx.createLinearGradient(0, 0, 0, L.groundY);
    g.addColorStop(0, '#1b1530');
    g.addColorStop(0.6, '#4a2f55');
    g.addColorStop(1, '#b0604f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, L.groundY);
    ctx.fillStyle = '#f4efe6';
    for (const s of this.stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(this.t * 1.5 + s.x);
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f3e3b0';
    ctx.beginPath();
    ctx.arc(980, 130, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#231a33';
    ctx.beginPath();
    ctx.moveTo(0, L.groundY);
    for (let x = 0; x <= W; x += 80) ctx.lineTo(x, L.groundY - 70 - 40 * Math.sin(x * 0.011) - 25 * Math.sin(x * 0.027 + 1));
    ctx.lineTo(W, L.groundY);
    ctx.fill();
    for (let x = 260; x < W - 200; x += 290) {
      ctx.fillRect(x, L.groundY - 190, 7, 190);
      ctx.fillRect(x - 26, L.groundY - 176, 59, 5);
    }
    ctx.fillStyle = '#2f2a3d';
    ctx.fillRect(0, L.groundY, W, PANEL_Y - L.groundY);
    ctx.fillStyle = '#3b354b';
    ctx.fillRect(0, L.groundY, W, 8);
  }

  drawBases(ctx) {
    const b = this.battle;
    const cy = L.groundY;
    const car = b.car;
    drawCar(ctx, car.x + (car.hitFlash > 0 ? Math.sin(this.t * 90) * 3 : 0), cy, this.t);
    drawBar(ctx, car.x - 70, cy - 172, 140, 10, car.hp / car.maxHp, '#6fd08c');
    text(ctx, `調査車両 ${Math.ceil(car.hp)}`, car.x, cy - 186, { size: 16, align: 'center', outline: true });

    const nest = b.nest;
    const nx = nest.x + (nest.hitFlash > 0 ? Math.sin(this.t * 90) * 3 : 0);
    ctx.save();
    ctx.globalAlpha = nest.alive ? 1 : 0.35;
    if (this.stage.boss.submerge) {
      // 湖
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
      // トイレの扉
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
      // 座敷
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
    const name = this.stage.nestName;
    if (b.escort) {
      text(ctx, `${name}（ここまで届ける）`, nest.x - 10, cy - 196, { size: 16, align: 'center', outline: true });
    } else {
      drawBar(ctx, nest.x - 70, cy - 182, 140, 10, nest.hp / nest.maxHp, '#b07be0');
      text(ctx, nest.alive ? `${name} ${Math.ceil(nest.hp)}` : `${name}（壊れた）`, nest.x, cy - 196, { size: 16, align: 'center', outline: true });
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
      const atkP = Math.max(0, u.atkAnim) / 0.28;
      if (u.ab.hop && atkP > 0) y -= Math.sin(atkP * Math.PI) * 46;

      if (u.state === 'submerged') {
        // 潜っている: 水面の波と目だけ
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

      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(u.x, L.groundY + u.yOff + 2, u.radius * 0.8, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (u.hitFlash > 0 && Math.floor(this.t * 30) % 2 === 0) ctx.globalAlpha = 0.35; // 被弾時の点滅
      ctx.translate(u.x + facing * atkP * 8, y);
      ctx.rotate(facing * atkP * 0.28); // 攻撃時の前傾
      if (u.stunKind === 'sleep') ctx.scale(1 + Math.sin(this.t * 2) * 0.04, 1 - Math.sin(this.t * 2) * 0.04); // 睡眠時の伸縮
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
      else drawYokai(ctx, { id: u.defId, form: u.form, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing });
      if (u.stunKind === 'wrap') {
        ctx.strokeStyle = '#f4efe6';
        ctx.lineWidth = 5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(0, i * u.radius * 0.45, u.radius * 1.05, 5, 0.15, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      const top = y - u.radius * big - 12;
      if (u.hp < u.maxHp || u.isBoss) {
        drawBar(ctx, u.x - u.radius, top, u.radius * 2, 5, u.hp / u.maxHp, u.side === 'ally' ? '#6fd08c' : '#e0607e');
      }
      if (u.dry) text(ctx, '乾', u.x + u.radius, top - 6, { size: 14, align: 'center', color: '#ffd35c', outline: true });
      if (u.isBoss) text(ctx, u.name, u.x, top - 14, { size: 18, align: 'center', color: '#ffb0a0', outline: true });
      if (u.isBoss && u.state === 'surfaced') text(ctx, `あと${Math.max(0, Math.ceil(u.stateTimer))}秒で潜る`, u.x, top - 38, { size: 16, align: 'center', color: '#9fe0ff', outline: true });
      if (u.stun > 0 && STUN_MARKS[u.stunKind]) {
        text(ctx, STUN_MARKS[u.stunKind], u.x + u.radius * 0.6, top - (u.isBoss ? 38 : 12), { size: 18, align: 'center', color: '#fff6d8', outline: true });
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
      } else if (e.type === 'poof') {
        ctx.fillStyle = `rgba(220,210,235,${0.6 * (1 - p)})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y - p * 20, e.r * (0.6 + p), 0, Math.PI * 2);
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
        ctx.fillStyle = '#f0a6c8';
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
    ctx.fillRect(0, 0, W, 58);
    text(ctx, this.stage.site.name, 18, 30, { size: 22, maxW: 220 });
    const sec = Math.floor(b.time);
    text(ctx, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, 250, 30, { size: 20, bold: false });
    text(ctx, b.bossStatusText(), 680, 30, { size: 20, align: 'center', color: b.bossSpawned ? '#ffb0a0' : '#f3e3b0', maxW: 720 });
    ui.button(ctx, SPEED_BTN, this.speed === 1 ? '速さ×1' : '速さ×2', () => { this.speed = this.speed === 1 ? 2 : 1; }, { size: 18, fill: this.speed === 2 ? '#7a4a8a' : '#3d3552', id: '速さ' });
    ui.button(ctx, PAUSE_BTN, '一時停止', () => { this.paused = true; }, { size: 18 });
    if (b.bossActive()) {
      drawBar(ctx, 480, 66, 500, 12, b.boss.hp / b.boss.maxHp, '#e0607e');
      text(ctx, `${b.boss.name}  ${Math.ceil(b.boss.hp)} / ${b.boss.maxHp}`, 730, 92, { size: 16, align: 'center', outline: true });
    }
  }

  // ルール3つの達成状況（常時表示）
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
    ctx.fillRect(0, PANEL_Y, W, H - PANEL_Y);

    // 霊力
    const info = b.energyInfo;
    text(ctx, '霊力', 16, 550, { size: 18, color: '#9fe0ff' });
    text(ctx, `${Math.floor(b.energy)}`, 16, 580, { size: 26 });
    text(ctx, `/ ${info.cap}`, 90, 583, { size: 16, bold: false, color: '#b8b0c8' });
    const mul = b.regenMul;
    text(ctx, `毎秒 +${Math.round(info.regen * mul * 10) / 10}`, 16, 606, { size: 16, bold: false, color: mul > 1 ? '#ffd35c' : '#b8b0c8' });
    drawBar(ctx, 16, 618, 186, 7, b.energy / info.cap, '#6fc3e8');
    const next = b.nextEnergyLevel;
    if (next) {
      const ok = b.energy >= next.cost;
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.5;
      panel(ctx, UPGRADE_BTN, { fill: '#2b5b78', stroke: 'rgba(255,255,255,0.3)', radius: 10 });
      text(ctx, `霊力を強化（${next.cost}）`, UPGRADE_BTN.x + UPGRADE_BTN.w / 2, UPGRADE_BTN.y + 26, { size: 18, align: 'center', maxW: UPGRADE_BTN.w - 10 });
      text(ctx, `上限${next.cap}・毎秒+${next.regen}`, UPGRADE_BTN.x + UPGRADE_BTN.w / 2, UPGRADE_BTN.y + 54, { size: 15, align: 'center', bold: false, maxW: UPGRADE_BTN.w - 10 });
      ctx.restore();
      ui.hit(UPGRADE_BTN, () => b.upgradeEnergy(), '霊力を強化');
    } else {
      ui.button(ctx, UPGRADE_BTN, '霊力は最大まで強化', () => {}, { size: 16, enabled: false });
    }

    // 出撃ボタン
    b.party.forEach((def, i) => {
      const r = slotRect(i, 0);
      const block = b.deployBlock(def.id);
      panel(ctx, r, { fill: block ? '#2a2438' : '#463c60', stroke: block ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.45)', radius: 10 });
      ctx.save();
      if (block) ctx.globalAlpha = 0.5;
      drawYokai(ctx, { id: def.id, form: def.form, name: def.name, color: def.color, x: r.x + 42, y: r.y + r.h / 2, r: 30, facing: 1 });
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
        ctx.fillRect(r.x, r.y, r.w * (cd / def.redeploy), r.h);
        ctx.restore();
        text(ctx, `あと${Math.ceil(cd)}秒`, r.x + 42, r.y + r.h / 2, { size: 17, align: 'center', color: '#ffd35c', outline: true });
      } else if (block === 'unique') {
        text(ctx, '出撃中', r.x + 42, r.y + r.h / 2, { size: 17, align: 'center', color: '#ffd35c', outline: true });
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

    // 道具
    b.items.forEach((it, i) => {
      const r = slotRect(i + 1, 1);
      const def = ITEM_BY_ID[it.id];
      const ok = it.count > 0 && b.bossActive();
      panel(ctx, r, { fill: ok ? '#3d5048' : '#2a2438', stroke: ok ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.12)', radius: 10 });
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.5;
      drawItem(ctx, it.id, r.x + 42, r.y + r.h / 2, 26);
      text(ctx, def.name, r.x + 80, r.y + 28, { size: 19, maxW: r.w - 86 });
      text(ctx, `のこり ${it.count}`, r.x + 80, r.y + 60, { size: 17, bold: false, color: '#c9c0da' });
      ctx.restore();
      ui.hit(r, () => b.useItem(it.id), `道具:${it.id}`);
    });

    // 扉をたたく／呼ぶ（花子さん）
    if (this.stage.special?.knock && !b.bossSpawned) {
      const r = slotRect(4, 1);
      const can = b.canKnock();
      const half = (r.w - 8) / 2;
      ui.button(ctx, { x: r.x, y: r.y, w: half, h: r.h }, `ノック`, () => b.knock(), { size: 22, enabled: can, fill: '#7a5a48' });
      ui.button(ctx, { x: r.x + half + 8, y: r.y, w: half, h: r.h }, '呼ぶ', () => b.call(), { size: 22, enabled: can, fill: '#7a4a8a' });
    }
  }

  drawOverlay(ctx) {
    const b = this.battle;
    // 開戦時の問いかけ
    if (b.choice) {
      ui.block(ctx, 0.6);
      const boss = YOKAI_BY_ID[this.bossId];
      drawYokai(ctx, { id: boss.id, name: boss.name, color: boss.color, x: W / 2, y: 190, r: 70, facing: -1 });
      text(ctx, b.choice.question, W / 2, 310, { size: 40, align: 'center', outline: true });
      b.choice.options.forEach((opt, i) => {
        ui.button(ctx, { x: W / 2 - 480 + i * 330, y: 380, w: 300, h: 80 }, opt, () => b.answerChoice(i), { size: 24, fill: '#5a4a80' });
      });
      return;
    }
    if (b.result) {
      ctx.fillStyle = `rgba(10,6,18,${Math.min(0.72, this.resultDelay)})`;
      ctx.fillRect(0, 0, W, H);
      if (this.resultDelay < 0.8) return;
      ui.hit({ x: 0, y: 0, w: W, h: H }, () => {}, '');
      const win = b.result === 'win';
      text(ctx, win ? '勝利！' : '敗北…', W / 2, 250, { size: 72, align: 'center', color: win ? '#ffd35c' : '#9fb0d8', outline: true });
      ui.button(ctx, { x: W / 2 - 150, y: 400, w: 300, h: 76 }, '結果を見る', () => this.finish(), { size: 26, fill: '#5a4a80' });
      return;
    }
    if (this.paused) {
      ui.block(ctx);
      text(ctx, '一時停止中', W / 2, 250, { size: 56, align: 'center' });
      ui.button(ctx, { x: W / 2 - 290, y: 400, w: 270, h: 76 }, 'つづける', () => { this.paused = false; }, { size: 24, fill: '#5a4a80' });
      ui.button(ctx, { x: W / 2 + 20, y: 400, w: 270, h: 76 }, 'あきらめて帰る', () => { this.paused = false; b.finish('lose'); }, { size: 24 });
    }
  }
}
