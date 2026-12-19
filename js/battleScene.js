// 戦闘画面（描画と操作）。
import { CONFIG } from '../data/config.js';
import { YOKAI } from '../data/yokai.js';
import { Battle } from './battle.js';
import { drawBar, drawButton, drawShadow, drawYokai, font, getImage, inRect, rr } from './draw.js';

const W = CONFIG.screen.w;
const H = CONFIG.screen.h;
const L = CONFIG.lane;

// 画面の配置
const SPEED_BTN = { x: 1096, y: 8, w: 84, h: 42 };
const PAUSE_BTN = { x: 1188, y: 8, w: 84, h: 42 };
const PANEL_Y = 528;
const UPGRADE_BTN = { x: 14, y: 632, w: 190, h: 76 };
const DEPLOY = { x: 216, y: 534, w: 204, h: 86, gap: 8, cols: 5 };

function deployRect(i) {
  const col = i % DEPLOY.cols;
  const row = Math.floor(i / DEPLOY.cols);
  return { x: DEPLOY.x + col * (DEPLOY.w + DEPLOY.gap), y: DEPLOY.y + row * (DEPLOY.h + DEPLOY.gap), w: DEPLOY.w, h: DEPLOY.h };
}
function overlayRect(i, n) {
  const w = 260;
  const gap = 24;
  const total = n * w + (n - 1) * gap;
  return { x: (W - total) / 2 + i * (w + gap), y: 430, w, h: 70 };
}

export class BattleScene {
  constructor(game, stage) {
    this.game = game;
    this.stage = stage;
    this.battle = new Battle(stage);
    this.speed = 1;
    this.paused = false;
    this.t = 0;
    this.resultDelay = 0;
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: 60 + Math.random() * 220, s: Math.random() * 1.6 + 0.4 }));
  }

  update(dt) {
    this.t += dt;
    if (this.paused) return;
    for (let i = 0; i < this.speed; i++) this.battle.update(dt);
    if (this.battle.result) this.resultDelay += dt;
  }

  overlayButtons() {
    if (this.battle.result && this.resultDelay > 0.8) {
      return [
        { label: 'もういちど', act: () => this.game.startBattle(this.stage) },
        { label: 'ステージ選択へ', act: () => this.game.showStageSelect() },
      ];
    }
    if (this.paused) {
      return [
        { label: 'つづける', act: () => { this.paused = false; } },
        { label: 'やりなおす', act: () => this.game.startBattle(this.stage) },
        { label: 'ステージ選択へ', act: () => this.game.showStageSelect() },
      ];
    }
    return null;
  }

  onTap(x, y) {
    const ov = this.overlayButtons();
    if (ov) {
      ov.forEach((b, i) => { if (inRect(overlayRect(i, ov.length), x, y)) b.act(); });
      return;
    }
    if (this.battle.result) return;
    if (inRect(PAUSE_BTN, x, y)) { this.paused = true; return; }
    if (inRect(SPEED_BTN, x, y)) { this.speed = this.speed === 1 ? 2 : 1; return; }
    if (inRect(UPGRADE_BTN, x, y)) { this.battle.upgradeEnergy(); return; }
    YOKAI.forEach((def, i) => { if (inRect(deployRect(i), x, y)) this.battle.deploy(def.id); });
  }

  // ---------------- 描画 ----------------
  draw(ctx) {
    this.drawBackground(ctx);
    this.drawBases(ctx);
    this.drawUnits(ctx);
    this.drawEffects(ctx);
    this.drawTopBar(ctx);
    this.drawPanel(ctx);
    this.drawOverlay(ctx);
  }

  drawBackground(ctx) {
    const bg = getImage(`assets/bg/${this.stage.id}.png`);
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
    // 月
    ctx.fillStyle = '#f3e3b0';
    ctx.beginPath();
    ctx.arc(980, 130, 46, 0, Math.PI * 2);
    ctx.fill();
    // 遠くの山と電柱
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
    // 地面
    ctx.fillStyle = '#2f2a3d';
    ctx.fillRect(0, L.groundY, W, PANEL_Y - L.groundY);
    ctx.fillStyle = '#3b354b';
    ctx.fillRect(0, L.groundY, W, 8);
  }

  drawBases(ctx) {
    const b = this.battle;
    // 調査車両
    const car = b.car;
    const cy = L.groundY;
    ctx.save();
    if (car.hitFlash > 0) ctx.translate(Math.sin(this.t * 90) * 3, 0);
    const carImg = getImage('assets/car/car.png');
    if (carImg) {
      ctx.drawImage(carImg, car.x - 90, cy - 130, 180, 130);
    } else {
      ctx.fillStyle = '#e8dcc0';
      rr(ctx, car.x - 85, cy - 100, 160, 78, 14);
      ctx.fill();
      ctx.fillStyle = '#c9523f';
      ctx.fillRect(car.x - 85, cy - 58, 160, 14);
      ctx.fillStyle = '#9fd3e0';
      rr(ctx, car.x + 10, cy - 90, 54, 30, 6);
      ctx.fill();
      ctx.fillStyle = '#1d1826';
      ctx.beginPath();
      ctx.arc(car.x - 48, cy - 18, 19, 0, Math.PI * 2);
      ctx.arc(car.x + 42, cy - 18, 19, 0, Math.PI * 2);
      ctx.fill();
      // 屋根のアンテナ
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(car.x - 40, cy - 100);
      ctx.lineTo(car.x - 52, cy - 140);
      ctx.stroke();
      ctx.fillStyle = '#ffd35c';
      ctx.beginPath();
      ctx.arc(car.x - 52, cy - 142, 6 + Math.sin(this.t * 4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawBar(ctx, car.x - 70, cy - 172, 140, 10, car.hp / car.maxHp, '#6fd08c');
    this.label(ctx, `調査車両 ${Math.ceil(car.hp)}`, car.x, cy - 186, 16);

    // 巣
    const nest = b.nest;
    ctx.save();
    if (nest.hitFlash > 0) ctx.translate(Math.sin(this.t * 90) * 3, 0);
    ctx.globalAlpha = nest.alive ? 1 : 0.35;
    ctx.fillStyle = '#17121f';
    ctx.beginPath();
    ctx.moveTo(nest.x - 95, cy);
    ctx.quadraticCurveTo(nest.x - 80, cy - 150, nest.x, cy - 160);
    ctx.quadraticCurveTo(nest.x + 85, cy - 150, nest.x + 95, cy);
    ctx.fill();
    ctx.fillStyle = '#07050b';
    ctx.beginPath();
    ctx.ellipse(nest.x - 10, cy - 45, 38, 45, 0, Math.PI, 0);
    ctx.lineTo(nest.x + 28, cy);
    ctx.lineTo(nest.x - 48, cy);
    ctx.fill();
    if (nest.alive) {
      ctx.fillStyle = `rgba(255,120,90,${0.6 + 0.4 * Math.sin(this.t * 3)})`;
      ctx.beginPath();
      ctx.arc(nest.x - 24, cy - 60, 5, 0, Math.PI * 2);
      ctx.arc(nest.x + 2, cy - 60, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    drawBar(ctx, nest.x - 70, cy - 182, 140, 10, nest.hp / nest.maxHp, '#b07be0');
    this.label(ctx, nest.alive ? `巣 ${Math.ceil(nest.hp)}` : '巣（壊れた）', nest.x, cy - 196, 16);
  }

  drawUnits(ctx) {
    const units = [...this.battle.units].sort((a, b) => a.yOff - b.yOff);
    for (const u of units) {
      const facing = u.side === 'ally' ? 1 : -1;
      let y = L.groundY + u.yOff - u.radius;
      if (u.flying) y -= CONFIG.flyHeight + Math.sin(this.t * 3 + u.uid) * 6;
      else if (u.moving) y -= Math.abs(Math.sin(u.age * 9)) * 4; // 歩行時の上下の揺れ
      const atkP = Math.max(0, u.atkAnim) / 0.28;
      if (u.ab.hop && atkP > 0) y -= Math.sin(atkP * Math.PI) * 46;

      // 影
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(u.x, L.groundY + u.yOff + 2, u.radius * 0.8, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (u.hitFlash > 0 && Math.floor(this.t * 30) % 2 === 0) ctx.globalAlpha = 0.35; // 被弾時の点滅
      ctx.translate(u.x + facing * atkP * 8, y);
      ctx.rotate(facing * atkP * 0.28); // 攻撃時の前傾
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
      else drawYokai(ctx, { id: u.defId, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * (u.isBoss ? 1.25 : 1), facing });
      if (u.stun > 0) {
        ctx.strokeStyle = '#f4efe6';
        ctx.lineWidth = 5;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(0, i * u.radius * 0.45, u.radius * 1.05, 5, 0.15, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      const top = y - u.radius * (u.isBoss ? 1.25 : 1) - 12;
      if (u.hp < u.maxHp || u.isBoss) {
        drawBar(ctx, u.x - u.radius, top, u.radius * 2, 5, u.hp / u.maxHp, u.side === 'ally' ? '#6fd08c' : '#e0607e');
      }
      if (u.dry) this.label(ctx, '乾', u.x + u.radius, top - 6, 14, '#ffd35c');
      if (u.isBoss) this.label(ctx, u.name, u.x, top - 14, 18, '#ffb0a0');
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
      this.label(ctx, t.text, t.x, t.y, t.big ? 34 : 18, t.big ? '#ffb0a0' : '#fff6d8', Math.min(1, t.t / (t.max * 0.4)));
    }
  }

  label(ctx, text, x, y, size, color = '#f4efe6', alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    font(ctx, size);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15,10,25,0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawTopBar(ctx) {
    const b = this.battle;
    ctx.fillStyle = 'rgba(15,10,25,0.7)';
    ctx.fillRect(0, 0, W, 58);
    ctx.fillStyle = '#f4efe6';
    font(ctx, 22);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.stage.name, 18, 30);
    const sec = Math.floor(b.time);
    font(ctx, 20, false);
    ctx.fillText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, 250, 30);
    ctx.textAlign = 'center';
    font(ctx, 20);
    ctx.fillStyle = b.bossSpawned ? '#ffb0a0' : '#f3e3b0';
    ctx.fillText(b.bossStatusText(), 660, 30);
    drawButton(ctx, SPEED_BTN, this.speed === 1 ? '速さ×1' : '速さ×2', { size: 18, fill: this.speed === 2 ? '#7a4a8a' : '#3d3552' });
    drawButton(ctx, PAUSE_BTN, '一時停止', { size: 18 });
    if (b.boss && b.boss.alive) {
      drawBar(ctx, 390, 66, 500, 12, b.boss.hp / b.boss.maxHp, '#e0607e');
      this.label(ctx, `${b.boss.name}  ${Math.ceil(b.boss.hp)} / ${b.boss.maxHp}`, 640, 92, 16);
    }
  }

  drawPanel(ctx) {
    const b = this.battle;
    ctx.fillStyle = '#17121f';
    ctx.fillRect(0, PANEL_Y, W, H - PANEL_Y);

    // 霊力
    const info = b.energyInfo;
    ctx.fillStyle = '#9fe0ff';
    font(ctx, 18);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('霊力', 16, 550);
    font(ctx, 26);
    ctx.fillStyle = '#f4efe6';
    ctx.fillText(`${Math.floor(b.energy)}`, 16, 580);
    font(ctx, 16, false);
    ctx.fillStyle = '#b8b0c8';
    ctx.fillText(`/ ${info.cap}`, 90, 583);
    const mul = b.regenMul;
    ctx.fillStyle = mul > 1 ? '#ffd35c' : '#b8b0c8';
    ctx.fillText(`毎秒 +${Math.round(info.regen * mul * 10) / 10}`, 16, 606);
    drawBar(ctx, 16, 618, 186, 7, b.energy / info.cap, '#6fc3e8');

    const next = b.nextEnergyLevel;
    if (next) {
      const ok = b.energy >= next.cost;
      rr(ctx, UPGRADE_BTN.x, UPGRADE_BTN.y, UPGRADE_BTN.w, UPGRADE_BTN.h, 10);
      ctx.save();
      if (!ok) ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#2b5b78';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#f4efe6';
      ctx.textAlign = 'center';
      font(ctx, 18);
      ctx.fillText(`霊力を強化（${next.cost}）`, UPGRADE_BTN.x + UPGRADE_BTN.w / 2, UPGRADE_BTN.y + 26, UPGRADE_BTN.w - 10);
      font(ctx, 15, false);
      ctx.fillText(`上限${next.cap}・毎秒+${next.regen}`, UPGRADE_BTN.x + UPGRADE_BTN.w / 2, UPGRADE_BTN.y + 54, UPGRADE_BTN.w - 10);
      ctx.restore();
    } else {
      drawButton(ctx, UPGRADE_BTN, '霊力は最大まで強化', { size: 16, enabled: false });
    }

    // 出撃ボタン
    YOKAI.forEach((def, i) => {
      const r = deployRect(i);
      const block = b.deployBlock(def.id);
      rr(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fillStyle = block ? '#2a2438' : '#463c60';
      ctx.fill();
      ctx.strokeStyle = block ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      if (block) ctx.globalAlpha = 0.5;
      drawYokai(ctx, { id: def.id, name: def.name, color: def.color, x: r.x + 42, y: r.y + r.h / 2, r: 30, facing: 1 });
      ctx.fillStyle = '#f4efe6';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      font(ctx, 20);
      ctx.fillText(def.name, r.x + 80, r.y + 24, r.w - 86);
      font(ctx, 14, false);
      ctx.fillStyle = '#c9c0da';
      ctx.fillText(def.role, r.x + 80, r.y + 46, r.w - 86);
      font(ctx, 18);
      ctx.fillStyle = b.energy >= def.cost ? '#9fe0ff' : '#e08a8a';
      ctx.fillText(`霊力 ${def.cost}`, r.x + 80, r.y + 68, r.w - 86);
      ctx.restore();

      const cd = b.cooldowns[def.id] || 0;
      if (cd > 0) {
        ctx.save();
        rr(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.clip();
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(r.x, r.y, r.w * (cd / def.redeploy), r.h);
        ctx.restore();
        this.label(ctx, `あと${Math.ceil(cd)}秒`, r.x + 42, r.y + r.h / 2, 17, '#ffd35c');
      } else if (block === 'unique') {
        this.label(ctx, '出撃中', r.x + 42, r.y + r.h / 2, 17, '#ffd35c');
      }
    });
  }

  drawOverlay(ctx) {
    const ov = this.overlayButtons();
    const b = this.battle;
    if (!ov && !b.result) return;
    ctx.fillStyle = `rgba(10,6,18,${b.result ? Math.min(0.72, this.resultDelay) : 0.72})`;
    ctx.fillRect(0, 0, W, H);
    if (!ov) return;
    if (b.result) {
      const win = b.result === 'win';
      this.label(ctx, win ? '勝利！' : '敗北…', W / 2, 220, 72, win ? '#ffd35c' : '#9fb0d8');
      this.label(ctx, win
        ? `${this.stage.boss.name}は、しぶしぶ負けを認めたようだ。`
        : '車がぼろぼろだ。今日のところは帰ろう。', W / 2, 310, 26);
      const sec = Math.floor(b.time);
      this.label(ctx, `かかった時間 ${Math.floor(sec / 60)}分${sec % 60}秒　倒した手下 ${b.kills}体`, W / 2, 365, 20, '#c9c0da');
    } else {
      this.label(ctx, '一時停止中', W / 2, 260, 56);
    }
    ov.forEach((btn, i) => drawButton(ctx, overlayRect(i, ov.length), btn.label, { size: 24, fill: '#5a4a80' }));
  }
}
