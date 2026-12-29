import { IDK_HINTS } from '../../data/hints.js';
import { FX_MODES } from '../../data/battleFx.js';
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
import { carInfo, carTotal, unitDef, zukanEntry } from '../state.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { drawOrb, drawBar, drawCar, drawHuman, drawIdk, drawItem, drawRole, drawShadow, getImage, panel, rr, text, wrapText, tintPanel, drawRoleBadge } from '../draw.js';
import { ui } from '../ui.js';
// 攻撃の動きと演出（追加仕様08 P5）: 攻撃の絵・見せ場は js/battleFx.js、姿勢は js/battleMotion.js。どちらも見た目だけ
import { Show, beginEffects, drawCritNum, drawEffect, drawTelegraphs } from '../battleFx.js';
import { pose } from '../battleMotion.js';
import { SHOW } from '../../data/battleFx.js';

const H = CONFIG.screen.h;
const L = CONFIG.lane;
const R = CONFIG.rules;

const SPEED_BTN = { x: 1096, y: 8, w: 84, h: 42 };
const PAUSE_BTN = { x: 1188, y: 8, w: 84, h: 42 };
const HOME_BTN = { x: 1004, y: 8, w: 84, h: 42 };
const PANEL_Y = 528;
const VIEW = CONFIG.battleView;
const VS = VIEW.unitScale; // キャラを描く倍率（見た目だけ）
const BS = VIEW.baseScale; // 朧車と拠点を描く倍率
// 足元の高さ（見た目だけ）: 戦闘が持つ小さなずれ（-9〜9）を、上下に広げて並べる。同じ場所に重なっても見分けられる
const rowOf = (u) => VIEW.rowTop + ((u.yOff + 9) / 18) * (VIEW.rowBottom - VIEW.rowTop);
const liftY = (y) => L.groundY - (L.groundY - y) * VS; // 地面からの高さを、キャラの倍率に合わせる
// ---- 手触りの演出（見た目だけ。戦闘の計算は js/battle.js で、ここからは変えない）----
const ENERGY_POS = { x: 44, y: 584 }; // 左下の、霊力の数字（倒してもらった霊力の粒が飛んでいく先）
const ORB_POS = { x: 948, y: 29 }; // 上の帯の、霊玉の所持数（撃破で飛び散った粒が吸い込まれる先）
const FEEL = {
  hitStop: 0.05, // 強い一撃・撃破で、全体の動きを止める秒数（倍速のときは、その分だけ短くなる）
  hitStopGap: 0.35, // 止めたあと、この秒数は止めない（混戦で止まり続けないように）
  parts: 140, partsLight: 40, // 粒の数の上限（画質「軽い」では少なく）
  nums: 26, numsLight: 10, // 飛ぶ数字の数の上限
  orbs: 6, orbsLight: 3, // 敵を1体倒したときに飛び散る霊玉の粒
  endSlow: 0.5, // 決着の瞬間、ゆっくりになる秒数
};
const SLOT = { x: 216, y: 534, w: 204, h: 86, gap: 8 };
const slotRect = (col, row) => ({ x: SLOT.x + col * (SLOT.w + SLOT.gap), y: SLOT.y + row * (SLOT.h + SLOT.gap), w: SLOT.w, h: SLOT.h });
const KIND_COLORS = { weak: '#9fe0ff', taboo: '#ff9a8a', manner: '#ffd35c' };
const STUN_MARKS = { sleep: 'Zzz…', dream: 'Zzz…', happy: '♪', distract: '夢中', flinch: 'ひるみ', wrap: '', freeze: 'カチコチ' };
const BLOCK_TEXT = { same: '場に1体まで', full: 'いっぱい', role: '今日は出せない' };
const WORLD_W = L.worldW; // 戦場ぜんたいの横幅（画面には、このうちの一部が映る。左右に動かせて、拡大縮小もできる）
const ZOOM_MAX = 1.3;
const CAM_BTN = { x: 1096, y: 62, w: 176, h: 34 };
const LANTERN_BTN = { x: 8, y: 640, w: 196, h: 72 };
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
      mode, stage: this.stage, bossId, bossShiny: !!(rumor && rumor.shiny),
      party: st.party.map((id) => unitDef(st, id)),
      items: daily && daily.noItems ? [] : st.loadout.filter((id) => (st.items[id] || 0) > 0).map((id) => ({ id, count: Math.min(st.items[id], R.itemCarry) })),
      car: carInfo(st),
      mods: daily ? daily.mods : {},
    });
    this.speed = [1, 2, 3].includes(st.settings.battleSpeed) ? st.settings.battleSpeed : 1; // 倍速は覚えておく（次の戦闘も、ゲームを開き直した後も同じ）
    this.paused = false;
    // 手触りの演出の持ちもの
    this.light = st.settings.quality3d === 'light';
    this.shakeOn = st.settings.shake !== false; // 設定の「画面の揺れ」
    this.show = new Show({ mode: st.settings.fx, light: this.light }); // 見せ場（P5）: 白い光・顔の帯・ボスの登場・まとめて倒した。設定の「演出」で強さが変わる
    this.poseOpt = { sway: false, cheer: -1, air: false, light: this.light }; // 姿勢を決めるときの指定（使い回す）
    this.parts = []; // 粒（霊玉・かけら）
    this.nums = []; // 飛ぶ数字
    this.freeze = 0; // 動きを止めている残り秒数
    this.freezeGap = 0;
    this.shake = 0; // 画面の揺れの大きさ
    this.orbPop = 0; // 所持数の数字が跳ねる
    this.energyPop = 0; // 霊力の数字が跳ねる（倒してもらった霊力の粒が届いたとき）
    this.slotPress = {}; // 出撃ボタンが沈む
    this.slotPop = {}; // 出撃できるようになった瞬間に跳ねる
    this.slotReady = {};
    this.ruleFx = []; // 腕試しのルールの印 { status, crack }
    this.endT = 0; // 決着してからの秒数
    this.fell = false; // 砦（朧車）が崩れる演出を出したか
    this.tip = st.battleTip ? null : 0; // 最初の戦闘だけ、出撃ボタンと霊力の説明を出す（その間は止まる）
    this.t = 0;
    this.resultDelay = 0;
    // 戦場のカメラ: cx=画面のまんなかに映る戦場の位置 / zoom=拡大率 / mode: front=前線を自動で追う・all=全体を見る・free=自分で動かした（しばらく触らないと、前線を追うのに戻る）
    this.info = null; // 長押しで出した説明（IDKの id）
    if (mode === 'invasion' && this.stage.index >= 3) game.tip('lantern'); // 提灯の説明は、3つ目のステージ（1-3）あたりで初めて出す
    this.draggable = true;
    this.cam = { cx: 0, zoom: 1, mode: 'front', idle: 0 };
    this.clampCam();
    // 台詞の帯（画面の上のほうに短く出る。戦闘は止めない）: 腕試しの相手の「登場」、問いかけへの返事、人間のボスの登場・敗北
    this.speech = null; // { id, name, color, human, text, t }
    this.bossSeen = false;
    this.bossGone = false;
    if (mode === 'trial' && !this.battle.choice) this.speak(IDK_BY_ID[bossId], IDK_LINES[bossId]?.enter);
    this.stars = Array.from({ length: 40 }, () => ({ x: Math.random() * W, y: 60 + Math.random() * 220, s: Math.random() * 1.6 + 0.4 }));
    // 絵の作り置き（縁取り・命中の白い光）を、戦いの最初の数コマで1体ずつ済ませておく。
    // 敵や仲間がはじめて出た瞬間に作ると、携帯ではそのたびに一瞬止まる
    this.warm = [];
    for (const d of this.battle.party) if (d) this.warm.push({ path: `assets/idk/${IDK_BY_ID[d.id]?.art || d.id}_${d.form}.png`, draw: (c) => drawIdk(c, { id: d.id, form: d.form, shiny: d.shiny, x: 0, y: 0, r: CONFIG.size[d.size] || 40, flash: 1, wide: true, crowd: d.ability?.squad ? [0, d.ability.spawnCount || 5] : null }) });
    const seen = new Set();
    for (const m of JSON.stringify(this.stage).match(/"[a-z0-9_]+"/g) || []) {
      const id = m.slice(1, -1);
      if (seen.has(id) || !ENEMY_BY_ID[id]) continue;
      seen.add(id);
      const e = ENEMY_BY_ID[id];
      if (e.idkArt) this.warm.push({ path: `assets/idk/${e.idkArt.id}_${e.idkArt.form}.png`, draw: (c) => drawIdk(c, { id: e.idkArt.id, form: e.idkArt.form, invert: e.idkArt.invert, x: 0, y: 0, r: 60, flash: 1, wide: true }) });
      else this.warm.push({ path: `assets/human/${id}.png`, draw: (c) => drawHuman(c, { id, x: 0, y: 0, r: CONFIG.size[e.size] || 40, flash: 1 }) });
    }
    if (mode === 'trial') this.warm.push({ path: `assets/idk/${IDK_BY_ID[bossId]?.art || bossId}_1.png`, draw: (c) => drawIdk(c, { id: bossId, shiny: !!(rumor && rumor.shiny), x: 0, y: 0, r: CONFIG.size[IDK_BY_ID[bossId].size] || 60, flash: 1, wide: true }) });
    for (const w of this.warm) { getImage(w.path); w.tries = 0; }
  }
  // 作り置きを1コマに1体ぶんだけ進める（絵がまだ読めていないものは、あとに回す）
  warmOne(ctx) {
    for (let i = 0; i < this.warm.length; i++) {
      const w = this.warm[i];
      if (!getImage(w.path)) { if (++w.tries > 600) this.warm.splice(i--, 1); continue; }
      this.warm.splice(i, 1);
      ctx.save();
      ctx.globalAlpha = 0; // 画面には出さない
      try { w.draw(ctx); } catch { /* 作り置きに失敗しても、戦いは続ける */ }
      ctx.restore();
      return;
    }
  }

  // ---- カメラ ----
  minZoom() { return Math.min(1, FULL.w / WORLD_W); }
  clampCam() {
    const c = this.cam;
    c.zoom = Math.max(this.minZoom(), Math.min(ZOOM_MAX, c.zoom));
    const half = FULL.w / 2 / c.zoom;
    const off = (W / 2 - (FULL.x + FULL.w / 2)) / c.zoom; // 中身のまんなかと、画面のまんなかのずれ（横に広い画面）
    c.cx = half * 2 >= WORLD_W ? WORLD_W / 2 + off : Math.max(half + off, Math.min(WORLD_W - half + off, c.cx));
  }
  sx(x) { return W / 2 + (x - this.cam.cx) * this.cam.zoom; } // 戦場の位置 → 画面の位置
  // 前線（いちばん前の仲間と、いちばん手前の敵のあいだ）を追う
  followCam(dt) {
    const c = this.cam;
    const b = this.battle;
    if (this.show.intro && b.boss) { c.zoom += (1 - c.zoom) * Math.min(1, dt * 6); c.cx += (b.boss.x - 160 - c.cx) * Math.min(1, dt * 6); this.clampCam(); return; } // ボスの登場（P5）: そのあいだは、ボスを映す
    if (c.mode === 'free' && (c.idle += dt) > 6) c.mode = 'front';
    if (c.mode === 'all') { c.zoom += (this.minZoom() - c.zoom) * Math.min(1, dt * 6); this.clampCam(); return; }
    if (c.mode !== 'front') return;
    let ally = b.car.x, foe = b.nest.x;
    for (const u of b.units) { if (!u.alive || u.hidden) continue; if (u.side === 'ally') { if (u.x > ally) ally = u.x; } else if (u.x < foe) foe = u.x; }
    const want = Math.min(ally + 260, Math.max(ally, foe - 200)); // 仲間の先頭と、その先の敵が入る所
    c.zoom += (1 - c.zoom) * Math.min(1, dt * 6);
    c.cx += (want - c.cx) * Math.min(1, dt * 2.2);
    this.clampCam();
  }
  // 出撃ボタンの長押し: そのIDKの説明（役割、能力、何体出しても効果が重ならないか）を出す。どこかをタップすると閉じる
  onHold(x, y) {
    const b = this.battle;
    if (this.paused || b.result) return false;
    for (let i = 0; i < b.party.length; i++) {
      const r = slotRect(i, 0);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { this.info = b.party[i].id; this.game.sfx('tap'); return true; }
    }
    return false;
  }
  drawInfo(ctx) {
    const def = this.battle.partyById[this.info];
    if (!def) { this.info = null; return; }
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => { this.info = null; }, '説明をとじる', true);
    const p = { x: W / 2 - 380, y: 150, w: 760, h: 330 };
    panel(ctx, p, { fill: 'rgba(30,24,46,0.97)', stroke: ROLES[def.role].color });
    drawIdk(ctx, { id: def.id, form: def.form, shiny: def.shiny, name: def.name, color: def.color, x: p.x + 100, y: p.y + 120, r: 64 });
    text(ctx, def.name, p.x + 200, p.y + 40, { size: 28, maxW: 380 });
    drawRoleBadge(ctx, def.role, p.x + 610, p.y + 40, 13);
    text(ctx, ROLES[def.role].name, p.x + 630, p.y + 41, { size: 20, color: ROLES[def.role].color });
    text(ctx, `霊力 ${def.cost}　体力 ${def.hp}　攻撃 ${def.atk}　再出撃 ${def.redeploy}秒`, p.x + 200, p.y + 80, { size: 17, bold: false, color: '#c9c0da', maxW: 530 });
    const y1 = wrapText(ctx, def.abilityText || '', p.x + 200, p.y + 116, 530, 25, { size: 18, color: '#ffd35c' });
    const ab = def.ability || {};
    const solo = ab.energyRegenMul || ab.energyCapAdd ? '霊力増加は、何体出しても1体ぶん' : ab.slowAura || ab.hasteAura ? '鈍足と加速は、何体出しても重ならない' : ab.auraHeal ? 'まわりの回復は、何体出しても重ならない' : ab.poison ? '毒は、同じ敵に1つだけ（何体で攻撃しても重ならない）' : ab.statue || ab.hidden ? '場に出せるのは1体まで' : null;
    text(ctx, solo ? `※ ${solo}` : '何体でも出せる。場に同じ仲間が多いほど、次に出せるまでが長くなる', p.x + 200, Math.max(y1 + 18, p.y + 216), { size: 16, color: solo ? '#ff9a8a' : '#9fe0ff', maxW: 530 });
    text(ctx, IDK_HINTS[def.id] || '', p.x + 40, p.y + 268, { size: 17, bold: false, maxW: p.w - 80 });
    text(ctx, 'タップでとじる', W / 2, p.y + 304, { size: 14, align: 'center', bold: false, color: '#8f88a8' });
  }
  onDrag(dx) { const c = this.cam; if (this.battle.result) return; c.cx -= dx / c.zoom; c.mode = 'free'; c.idle = 0; this.clampCam(); }
  onZoom(f, x) { const c = this.cam; if (this.battle.result) return; const wx = c.cx + (x - W / 2) / c.zoom; c.zoom *= f; this.clampCam(); c.cx = wx - (x - W / 2) / c.zoom; c.mode = 'free'; c.idle = 0; this.clampCam(); }
  update(dt) {
    this.t += dt;
    this.followCam(dt);
    if (this.paused || this.tip != null) return;
    const b = this.battle;
    // 見せ場（P5）の時計を進める。ボスの登場のあいだは、戦闘を止める（時間で必ず終わる。倍速なら短い。タップで飛ばせる）
    this.show.update(dt, this.speed);
    if (this.show.blocking()) return;
    // 強い一撃・撃破の直後は、ごく短く全体の動きを止める
    if (this.freeze > 0) { this.freeze -= dt; return; }
    if (this.freezeGap > 0) this.freezeGap -= dt;
    // 決着の瞬間は、少しのあいだゆっくり
    const slow = b.result && this.endT < FEEL.endSlow ? 0.25 : 1;
    for (let i = 0; i < this.speed; i++) b.update(dt * slow);
    for (const s of b.sounds.splice(0)) this.game.sfx(s);
    this.feel(dt * slow);
    if (b.result) {
      this.endT += dt;
      if (!this.fell && this.endT >= FEEL.endSlow) { this.fell = true; this.collapse(); }
    }
    if (b.result) this.resultDelay += dt;
    // 人間のボスが現れたとき・倒したときの台詞（data/text.js の BOSS_LINES）
    if (!this.bossSeen && b.bossSpawned) {
      this.bossSeen = true;
      if (b.time > 0.5) this.shake = Math.max(this.shake, 7); // ボスの登場で、小さく揺れる
      if (b.time > 0.5 && !b.trial && b.boss && !b.result) this.show.startIntro(b.bossDef, true); // ボスの登場（P5）: 暗くなり、名前の帯が出て、歩いて入ってくる
      if (!b.trial) this.speak(b.bossDef, BOSS_LINES[b.bossDef.id]?.enter, true);
    }
    if (this.bossSeen && !this.bossGone && b.boss && !b.boss.alive) {
      this.bossGone = true;
      if (!b.trial) this.speak(b.bossDef, BOSS_LINES[b.bossDef.id]?.defeat, true);
    }
    if (this.speech && !b.choice && (this.speech.t -= dt) <= 0) this.speech = null;
    // 早撃ち勝負（ハッピーの腕試し）: 合図までの時間は毎回ちがう。合図から window 秒を過ぎたら負け
    if (b.choice && b.choice.duel && this.tip == null) {
      this.duel ||= { t: 0, at: 1.6 + Math.random() * 2.4 };
      this.duel.t += dt;
      if (this.duel.t > this.duel.at + b.choice.window) this.endDuel(false, '遅い遅い！ おれの勝ちだ！');
    }
  }
  // ---- 手触りの演出: 戦闘から届いた出来事（b.fx）を、粒・数字・揺れ・一瞬の停止に変える ----
  feel(dt) {
    const b = this.battle;
    const maxParts = this.light ? FEEL.partsLight : FEEL.parts;
    const maxNums = this.light ? FEEL.numsLight : FEEL.nums;
    let stop = false;
    let multiN = 0, multiX = 0, multiY = 0; // まとめて倒した数（P5）
    const part0 = this.parts.length;
    for (const e0 of b.fx.splice(0)) {
      if (e0.k === 'cut') { this.show.cut(e0); continue; } // 顔の帯（P5）
      const e = { ...e0, x: this.sx(e0.x) }; // 粒と数字は、画面の位置で動かす（カメラの外で描く）
      const er = e.r * (e.base ? BS : VS) * this.cam.zoom; // 見た目の大きさ
      const top = L.groundY - er * 2 - 10;
      if (e.k === 'dmg') {
        if (this.nums.length >= maxNums) this.nums.shift();
        this.nums.push({ x: e.x + (Math.random() - 0.5) * e.r, y: top, n: Math.max(1, Math.round(e.n)), t: e.crit ? 1.0 : 0.6, big: e.strong || e.heavy, crit: e.crit, ally: e.side === 'ally', poison: e.poison });
        if (e.crit) { stop = true; this.shake = Math.max(this.shake, 4); if (this.show.crit()) this.game.sfx(SHOW.critSe); } // 超ダメージ: 大きな数字と、小さな揺れ。画面が一瞬白くなり、音も変わる（P5）
        if (e.strong) stop = true;
        if (e.heavy) this.shake = Math.max(this.shake, e.base ? 4 : 5); // 大型の攻撃で、小さく揺れる
      } else if (e.k === 'soul') {
        // 倒した場所から小さな「＋15」が浮き、霊力の粒が左下の霊力の表示へ飛んでいく
        if (this.nums.length >= maxNums) this.nums.shift();
        this.nums.push({ x: e.x, y: top - 16, n: e.n, t: 0.9, soul: true });
        const n = this.light ? 1 : Math.min(4, 1 + Math.floor(e.n / 15));
        for (let i = 0; i < n && this.parts.length < maxParts; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
          const v = 110 + Math.random() * 120;
          this.parts.push({ kind: 'orb', soul: true, to: ENERGY_POS, x: e.x, y: L.groundY - er, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, hold: 0.22 + Math.random() * 0.16, r: 3 + Math.random() * 1.5 });
        }
      } else if (e.k === 'kill') {
        if (!e.base) stop = true;
        if (e.side === 'enemy' && !e.base) { multiN++; multiX += e.x; multiY = Math.min(multiY || top, top); }
        // はじけるかけら
        const bits = this.light ? 4 : 8;
        for (let i = 0; i < bits && this.parts.length < maxParts; i++) {
          const a = (i / bits) * Math.PI * 2 + Math.random();
          const v = 90 + Math.random() * 120;
          this.parts.push({ kind: 'bit', x: e.x, y: L.groundY - er, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0.45, max: 0.45, r: 3 + Math.random() * 3, color: e.side === 'enemy' ? '#e8e0f4' : '#bfeaff' });
        }
        // 敵を倒すと、霊玉の粒が飛び散ってから、所持数へ吸い込まれる
        if (e.side === 'enemy' && !e.base) {
          const n = (this.light ? FEEL.orbsLight : FEEL.orbs) + (e.boss ? 6 : 0);
          for (let i = 0; i < n && this.parts.length < maxParts; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
            const v = 140 + Math.random() * 160;
            this.parts.push({ kind: 'orb', x: e.x, y: L.groundY - er, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, hold: 0.28 + Math.random() * 0.2, r: 4 + Math.random() * 2 });
          }
        }
      }
    }
    // まとめて倒した（P5）: 小さく「3体まとめて！」と出し、もらえる霊力の粒を、ひとかたまりにして飛ばす
    if (multiN >= SHOW.multi) {
      const mx = multiX / multiN;
      this.show.multiKill(multiN, Math.max(FULL.x + 120, Math.min(FULL.x + FULL.w - 120, mx)), Math.max(150, multiY - 34));
      for (let i = part0; i < this.parts.length; i++) { const p = this.parts[i]; if (p.soul) { p.hold = 0.34; p.vx = (mx - p.x) * 3; p.vy = -150; p.r += 1; } }
    }
    if (stop && this.freezeGap <= 0) {
      this.freeze = FEEL.hitStop / this.speed;
      this.freezeGap = FEEL.hitStopGap;
    }
    // 粒を動かす
    for (const p of this.parts) {
      if (p.kind === 'orb') {
        p.t += dt;
        if (p.t < p.hold) { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 3 * dt; }
        else {
          // 所持数へ向かって、だんだん速く
          const to = p.to || ORB_POS;
          const dx = to.x - p.x;
          const dy = to.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          const sp = 500 + (p.t - p.hold) * 2600;
          if (d < sp * dt + 6) { p.dead = true; if (p.soul) this.energyPop = 0.22; else this.orbPop = 0.22; }
          else { p.x += (dx / d) * sp * dt; p.y += (dy / d) * sp * dt; }
        }
      } else {
        p.t -= dt;
        p.vy += 520 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.t <= 0) p.dead = true;
      }
    }
    this.parts = this.parts.filter((p) => !p.dead);
    for (const n of this.nums) { n.t -= dt; n.y -= 46 * dt; }
    this.nums = this.nums.filter((n) => n.t > 0);
    for (const u of b.units) if (u.knockT > 0) u.knockT -= dt;
    if (this.shake > 0) this.shake = this.shake < 0.4 ? 0 : this.shake * Math.pow(0.0015, dt);
    if (this.orbPop > 0) this.orbPop -= dt;
    if (this.energyPop > 0) this.energyPop -= dt;
    for (const k in this.slotPress) if (this.slotPress[k] > 0) this.slotPress[k] -= dt;
    for (const k in this.slotPop) if (this.slotPop[k] > 0) this.slotPop[k] -= dt;
    for (const r of this.ruleFx) if (r && r.crack > 0) r.crack -= dt;
  }
  // 決着: 砦（負けたときは朧車）が崩れる。大きめに揺れ、がれきが飛ぶ
  collapse() {
    const b = this.battle;
    const win = b.result === 'win';
    const x = this.sx(win ? b.nest.x : b.car.x);
    if (b.retreated) return;
    this.shake = Math.max(this.shake, 11);
    const n = this.light ? 12 : this.show.mode === 'rich' ? 44 : 34; // 破片が飛ぶ（P5 で増やした）
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const v = 160 + Math.random() * 260;
      this.parts.push({ kind: 'bit', x: x + (Math.random() - 0.5) * 80, y: L.groundY - 40 - Math.random() * 90, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.9, max: 0.9, r: 4 + Math.random() * (i % 3 ? 6 : 14), color: win ? (i % 4 ? '#8a8494' : '#5a5560') : (i % 4 ? '#7a5a48' : '#e8c23a') });
    }
  }

  // 台詞の帯を出す。who は data/idk.js か data/enemies.js の1体ぶん
  speak(who, line, human = false) {
    if (line) this.speech = { id: who.id, name: who.name, color: who.color, human, text: line, t: 4.5, shiny: !human && !!(this.rumor && this.rumor.shiny) && who.id === this.bossId };
  }

  // 撤退してホームへ（1タップで戻れる。失うのは使った道具だけ。報酬は出ない）
  retreat() {
    const b = this.battle;
    if (b.result) return; // 決着がついたあとは撤退できない（勝ちの報酬が消えないように）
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
    if (this.warm.length) this.warmOne(ctx);
    // 画面の揺れ（戦場だけ。ボタンや文字は揺らさない）
    const sh = this.shakeOn && this.shake > 0.4 ? this.shake : 0;
    ctx.save();
    if (sh) ctx.translate((Math.random() - 0.5) * 2 * sh, (Math.random() - 0.5) * 2 * sh);
    // 戦場はカメラごしに描く（地面の高さを軸に拡大縮小する）
    ctx.beginPath(); ctx.rect(FULL.x, 0, FULL.w, PANEL_Y); ctx.clip();
    ctx.translate(W / 2, L.groundY);
    ctx.scale(this.cam.zoom, this.cam.zoom);
    ctx.translate(-this.cam.cx, -L.groundY);
    this.drawBackground(ctx);
    this.drawBases(ctx);
    if (b.order === 'hold') this.drawHoldLine(ctx);
    drawTelegraphs(ctx, b, this.t); // 範囲攻撃の前ぶれ（P5）: 当たる直前に、地面に範囲を薄く示す
    this.drawUnits(ctx);
    this.drawEffects(ctx);
    ctx.restore();
    this.show.drawFlash(ctx, PANEL_Y); // 超ダメージの白い光（P5）
    this.drawTopBar(ctx);
    this.drawFeel(ctx);
    if (b.trial) this.drawRules(ctx);
    this.drawPanel(ctx);
    if (this.speech && !b.choice && this.tip == null) this.drawSpeech(ctx);
    this.drawOverlay(ctx);
    if (this.info) this.drawInfo(ctx);
    // 見せ場（P5）: 「3体まとめて！」・顔の帯・ボスの登場。説明や一時停止が出ているあいだは出さない
    if (this.tip == null && !this.paused && !b.choice) this.show.drawHud(ctx, { bossX: b.boss ? this.sx(b.boss.x) : null, bossY: L.groundY - 70 * this.cam.zoom, ui, h: PANEL_Y });
  }

  // 粒と、飛ぶ数字（戦場とボタンの上に重ねる。霊玉の粒は、上の帯の所持数まで飛ぶ）
  drawFeel(ctx) {
    for (const p of this.parts) {
      if (p.kind === 'orb') {
        ctx.fillStyle = p.soul ? 'rgba(170,150,255,0.35)' : 'rgba(191,234,255,0.35)';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.soul ? '#cfc4ff' : '#dff6ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = Math.max(0, p.t / p.max);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
        ctx.globalAlpha = 1;
      }
    }
    for (const n of this.nums) {
      if (n.soul) { text(ctx, `＋${n.n}`, n.x, n.y, { size: 13, align: 'center', color: '#b9a8ff', outline: true, alpha: Math.min(1, n.t / 0.3) }); continue; } // 倒してもらった霊力（小さく）
      const a = Math.min(1, n.t / 0.25);
      if (n.crit) { drawCritNum(ctx, n); continue; } // 超ダメージは、大きな数字と「！」（P5: js/battleFx.js）
      const pop = n.t > 0.5 ? 1 + (n.t - 0.5) * 4 : 1; // 出た瞬間だけ少し大きい
      text(ctx, `${n.n}`, n.x, n.y, { size: Math.round((n.big ? 20 : 14) * pop), align: 'center', color: n.poison ? '#c08af0' : n.ally ? '#ff9a8a' : n.big ? '#ffd35c' : '#fff6d8', outline: true, alpha: a }); // 毒のダメージは紫
    }
  }

  // 台詞の帯: 顔・名前・台詞。腕試しでは左上のルールの表をよけて右へ寄せる
  drawSpeech(ctx) {
    const s = this.speech;
    const r = this.battle.trial ? { x: 472, y: 106, w: 796, h: 52 } : { x: W / 2 - 400, y: 106, w: 800, h: 52 };
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, s.t * 2, (4.5 - s.t) * 4));
    panel(ctx, r, { fill: 'rgba(244,239,230,0.96)', stroke: '#1d1826', radius: 26 });
    const face = { id: s.id, name: s.name, color: s.color, x: r.x + 30, y: r.y + r.h / 2, r: 19, facing: 1, shiny: s.shiny };
    if (s.human) drawHuman(ctx, face); else drawIdk(ctx, face);
    text(ctx, `${s.name}${quote(s.text)}`, r.x + 60, r.y + r.h / 2 + 1, { size: 22, color: '#1d1826', maxW: r.w - 80 });
    ctx.restore();
  }

  drawBackground(ctx) {
    const key = this.mode === 'trial' ? this.bossId : this.stage.bg;
    const bg = getImage(`assets/bg/${key}.png`);
    if (bg) {
      // 戦場は画面より横に長いので、絵を裏返しながら横につなぐ（つなぎ目が目立たない）
      const bw = 1280;
      const from = this.cam.cx - (W / 2 - FULL.x) / this.cam.zoom, to = from + FULL.w / this.cam.zoom;
      for (let k = Math.floor(from / bw); k * bw < to; k++) {
        ctx.save();
        if (k % 2) { ctx.translate((k + 1) * bw, 0); ctx.scale(-1, 1); } else ctx.translate(k * bw, 0);
        ctx.drawImage(bg, 0, 0, bw + 1, PANEL_Y);
        ctx.restore();
      }
      return;
    }
    const c = BG[this.mode === 'trial' ? 'trial' : this.stage.bg] || BG.trial;
    const g = ctx.createLinearGradient(0, 0, 0, L.groundY);
    g.addColorStop(0, c[0]);
    g.addColorStop(1, c[1]);
    ctx.fillStyle = g;
    ctx.fillRect(-WORLD_W, 0, WORLD_W * 3, L.groundY);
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
    // 決着: 体力が0になった側は、ゆっくりの間は白くまたたき、そのあと沈んで崩れる
    const ended = !!b.result && !b.retreated;
    const fall = ended ? Math.max(0, Math.min(1, (this.endT - FEEL.endSlow) / 0.45)) : 0;
    const carDown = ended && b.result === 'lose';
    ctx.save();
    ctx.translate(car.x, cy); ctx.scale(BS, BS); ctx.translate(-car.x, -cy); // 朧車を、キャラとつり合う大きさに（足元は地面のまま）
    ctx.save();
    if (carDown) { ctx.translate(car.x, cy); ctx.rotate(-fall * 0.22); ctx.translate(-car.x, -cy + fall * 26); ctx.globalAlpha = 1 - fall * 0.5; }
    drawCar(ctx, car.x + (car.hitFlash > 0 || (carDown && !fall) ? Math.sin(this.t * 90) * 3 : 0), cy, this.t, 1, carTotal(this.game.state));
    ctx.restore();
    drawBar(ctx, car.x - 70, cy - 172, 140, 10, car.hp / car.maxHp, '#6fd08c');
    text(ctx, `朧車 ${Math.ceil(car.hp)}`, car.x, cy - 186, { size: 16, align: 'center', outline: true });
    ctx.restore();

    const nest = b.nest;
    const nx = nest.x + (nest.hitFlash > 0 ? Math.sin(this.t * 90) * 3 : 0);
    ctx.save();
    ctx.translate(nest.x, cy); ctx.scale(BS, BS); ctx.translate(-nest.x, -cy); // 拠点も同じ倍率
    ctx.save();
    const nestDown = ended && b.result === 'win' && !nest.alive;
    ctx.globalAlpha = nest.alive ? 1 : nestDown ? 1 - fall * 0.65 : 0.35;
    if (nestDown) ctx.translate(fall ? 0 : Math.sin(this.t * 90) * 3, fall * 34);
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
    ctx.restore();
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
    const b = this.battle;
    for (const w of b.webs) this.drawWeb(ctx, w);
    // 前線の位置（体力の棒は、前線の近くにいるものだけに出す）
    let allyFront = b.car.x, foeFront = b.nest.x;
    for (const u of b.units) { if (!u.alive || u.hidden) continue; if (u.side === 'ally') { if (u.x > allyFront) allyFront = u.x; } else if (u.x < foeFront) foeFront = u.x; }
    // 同じ種類が同じ場所に重なったら、まとめて1体に描いて「×6」と数を出す
    const groups = [];
    const seen = new Map();
    for (const u of b.units) {
      if (!u.alive) continue;
      const lone = u.isBoss || u.hidden || u.crowd || u.down > 0 || u.charging || u.stun > 0; // ボス・組・倒れている・止められているものは、まとめない
      const key = lone ? null : `${u.side}:${u.defId}:${u.form}:${u.mimic ? u.mimic.id : ''}:${u.flying ? 1 : 0}:${Math.round(u.x / 16)}`;
      const g = key && seen.get(key);
      if (g) { g.n++; if (u.hp / u.maxHp < g.u.hp / g.u.maxHp) g.u = u; continue; } // 体力の棒は、いちばん減っているものを出す
      const ng = { u, n: 1, alpha: 1, faces: null };
      if (key) seen.set(key, ng);
      groups.push(ng);
    }
    // 同じ種類のまとまりが隣り合って「×2」「×3」の字が重なるときは、数を足して、いちばん前の1つにだけ出す
    const labeled = groups.filter((g) => !g.u.isBoss && !g.u.hidden && !g.u.crowd).sort((a, c) => (a.u.side === 'ally' ? c.u.x - a.u.x : a.u.x - c.u.x));
    const heads = [];
    for (const g of labeled) {
      g.label = g.n;
      const h = heads.find((k) => k.u.side === g.u.side && k.u.defId === g.u.defId && k.u.form === g.u.form && !k.u.flying === !g.u.flying && Math.abs(k.lastX - g.u.x) < 46);
      if (h) { h.label += g.n; h.lastX = g.u.x; g.label = 0; } else { g.lastX = g.u.x; heads.push(g); }
    }
    // 奥の段から描く（手前＝下にいるものを、後から描く）
    groups.sort((a, c) => a.u.yOff - c.u.yOff);
    // 違う種類が重なって隠れるとき: 手前のキャラを少し透かし、隠れている種類の小さな顔を、その場所の上に並べる
    for (let i = 0; i < groups.length; i++) {
      const a = groups[i].u;
      if (a.hidden || a.flying) continue;
      for (let j = i + 1; j < groups.length; j++) {
        const f = groups[j].u;
        if (f.hidden || f.flying || f.yOff - a.yOff < 2) continue;
        const dx = Math.abs(f.x - a.x);
        const reach = (f.radius * (f.isBoss ? 1.25 : 1) + a.radius * 0.4) * VS * 0.8;
        if (dx > reach) continue;
        groups[j].alpha = Math.min(groups[j].alpha, 0.62);
        if (dx < reach * 0.45 && a.radius <= f.radius && !a.isBoss) (groups[j].faces ||= []).push(a);
      }
    }
    for (const g of groups) {
      const u = g.u;
      u._bar = u.isBoss || (u.side === 'ally' ? u.x > allyFront - 240 : u.x < foeFront + 240);
      const vs = VS * (0.92 + 0.04 * (u.row ?? 2)); // 手前の段ほど、少し大きく描く
      // 見た目だけ大きくする: 足元（地面の上の点）を軸に、まるごと拡大する。計算上の位置や大きさ（u.x・u.radius）は変えない
      ctx.save();
      if (g.alpha < 1) ctx.globalAlpha = g.alpha;
      ctx.translate(u.x, L.groundY + rowOf(u));
      ctx.scale(vs, vs);
      ctx.translate(-u.x, -(L.groundY + u.yOff));
      this.drawUnit(ctx, b, u);
      ctx.restore();
      const topY = L.groundY + rowOf(u) - u.radius * 2 * vs * (u.isBoss ? 1.25 : 1) - (u.flying ? CONFIG.flyHeight * vs : 0) - 26;
      if ((g.label ?? g.n) > 1) text(ctx, `×${g.label ?? g.n}`, u.x + u.radius * 0.6, topY + 6, { size: 17, align: 'center', color: u.side === 'ally' ? '#fff6d8' : '#ffd0c8', outline: true });
      if (g.faces) {
        const uniq = [...new Map(g.faces.map((f) => [f.side + f.defId, f])).values()].slice(0, 4);
        uniq.forEach((f, k) => {
          const fx = u.x - (uniq.length - 1) * 11 + k * 22, fy = topY - 14;
          ctx.fillStyle = f.side === 'ally' ? 'rgba(20,40,60,0.85)' : 'rgba(60,20,30,0.85)'; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(fx, fy, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (f.human) drawHuman(ctx, { id: f.defId, name: f.name, color: f.color, x: fx, y: fy - 9, r: 8, facing: -1 });
          else if (!f.isMinion) drawIdk(ctx, { id: f.mimic ? f.mimic.id : f.defId, form: f.form, shiny: f.shiny, name: f.name, color: f.color, x: fx, y: fy, r: 8, facing: f.side === 'ally' ? 1 : -1 });
          else { ctx.fillStyle = '#2b2438'; ctx.beginPath(); ctx.arc(fx, fy, 6, 0, Math.PI * 2); ctx.fill(); }
        });
      }
    }
  }
  // 土蜘蛛の巣（地面に張った糸。コードで描く）
  drawWeb(ctx, w) {
    const y = L.groundY + 14;
    ctx.save();
    ctx.translate(w.x, y);
    ctx.scale(1, 0.34);
    ctx.strokeStyle = w.side === 'ally' ? 'rgba(240,240,255,0.85)' : 'rgba(255,200,210,0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44); ctx.stroke(); }
    for (const rad of [14, 28, 42]) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2; const a0 = ((i - 0.5) / 8) * Math.PI * 2; if (i === 0) ctx.moveTo(rad, 0); else ctx.quadraticCurveTo(Math.cos(a0) * rad * 0.8, Math.sin(a0) * rad * 0.8, Math.cos(a) * rad, Math.sin(a) * rad); }
      ctx.stroke();
    }
    ctx.restore();
  }
  // クラーケン: 本体は朧車の下の穴（絵を小さく、車の足もとに）。帰るまでの残り時間を出す
  drawHole(ctx, u) {
    const y = L.groundY + 8;
    drawIdk(ctx, { id: u.defId, form: u.form, shiny: u.shiny, name: u.name, color: u.color, x: u.x - 6, y: y + Math.sin(this.t * 2) * 2, r: 22, facing: 1 });
    const life = u.ab.hidden.life;
    drawBar(ctx, u.x - 40, y - 44, 68, 5, Math.max(0, u.life / life), '#7fd0d0');
    text(ctx, `あと${Math.max(0, Math.ceil(u.life))}秒`, u.x - 6, y - 56, { size: 13, align: 'center', color: '#bfeaff', outline: true });
  }
  drawUnit(ctx, b, u) {
    if (u.hidden) { this.drawHole(ctx, u); return; }
    {
      const facing = u.ab.leap && !u.moving && u.face ? u.face : u.side === 'ally' ? 1 : -1; // 背後に降りたバニーマンは、ふり向いて攻撃する
      const big = (u.isBoss ? 1.25 : 1) * (u.grown ? Math.min(1.6, 1 + u.grown * 0.03) : 1); // がしゃどくろは、大きくなった分だけ大きく描く（当たり判定は変えない）
      const fdef = !u.human && IDK_BY_ID[u.defId] ? IDK_BY_ID[u.defId].forms[Math.min(u.form, 4) - 1] : null;
      const sway = !!(fdef && fdef.sway); // 逆立ちで歩く天邪鬼（第3・第4形態）は、歩くときの揺れが左右
      let y = L.groundY + u.yOff - u.radius;
      if (u.flying) y -= CONFIG.flyHeight + Math.sin(this.t * 3 + u.uid) * 6;
      // 歩くときの揺れ・攻撃の動き・のけぞり・喜ぶ動きは、姿勢としてまとめて決める（P5: js/battleMotion.js。歩き方は種類ごと）
      const po = this.poseOpt;
      po.sway = sway; po.air = !!u.flying; po.cheer = b.result === 'win' && u.side === 'ally' && this.endT > FEEL.endSlow ? this.endT - FEEL.endSlow : -1;
      const ps = pose(u, this.t, facing, po);
      const psRot = ps.rot, psSpin = ps.spin, psDx = ps.dx + (u.isBoss && u === b.boss ? this.show.introShift() : 0); // ボスの登場のあいだは、歩いて入ってくる
      y += ps.dy;
      // 第4形態（存在進化）: 足元に金色の輪を1つ
      if (u.form >= 4 && u.side === 'ally') {
        const gy = L.groundY + u.yOff;
        const rw = u.radius * 1.25;
        ctx.save();
        ctx.globalAlpha = (u.down > 0 ? 0.35 : 0.75) + Math.sin(this.t * 4 + u.uid) * 0.15;
        // 光は、太くてうすい線を下に重ねて出す（ぼかしは携帯で重い）
        ctx.beginPath();
        ctx.ellipse(u.x, gy, rw, rw * 0.28, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,233,160,0.3)';
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#ffd35c';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }
      const atkP = Math.max(0, u.atkAnim) / 0.28;
      if (u.ab.hop && atkP > 0) y -= Math.sin(atkP * Math.PI) * 46;
      // 手触り: つぶれ・伸び（足もとを軸に）と、位置のずれ。どれも見た目だけ
      let sx = ps.sx;
      let sy = ps.sy;
      let ox = sway && u.moving ? Math.sin(u.age * 9) * 5 : 0;
      if (u.crowd) ox -= (u.crowd[0] - (u.crowd[1] - 1) / 2) * 9 * facing; // 小さいおじさんは、同じ所に重ならないよう少しずつずらして描く
      const hit = Math.max(0, u.hitFlash) / 0.2; // 命中: 少しつぶれて戻る
      if (hit > 0) { sy *= 1 - 0.16 * hit; sx *= 1 + 0.1 * hit; }
      if (u.age < 0.32 && !u.isBoss) { // 出撃: 縮んでから伸びて、勢いよく飛び出す
        const p = u.age / 0.32;
        const k = 0.3 * Math.sin((p * 1.5 - 0.5) * Math.PI) * (1 - p);
        sy *= 1 + k;
        sx *= 1 - k * 0.6;
        ox = -facing * (1 - p) * (1 - p) * 46;
      }
      if (u.knockT > 0) { // 吹き飛ばし: 伸びて飛び、着地でつぶれる
        const p = u.knockT / 0.4;
        if (p > 0.3) { sx *= 1.22; sy *= 0.82; y -= Math.sin(((1 - p) / 0.7) * Math.PI) * 18; }
        else { sy *= 1 - 0.24 * (p / 0.3); sx *= 1 + 0.18 * (p / 0.3); }
      }
      // 勝利: 仲間が全員、跳ねて喜ぶ（姿勢の中で決めている）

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
        return;
      }

      if (u.down > 0) {
        // 倒れて、立ち上がるのを待っている（横になって半透明。敵は素通りする）
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.translate(u.x, L.groundY + u.yOff - u.radius * 0.45);
        ctx.rotate(-facing * Math.PI / 2);
        drawIdk(ctx, { id: u.defId, form: u.form, shiny: u.shiny, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing, wide: true });
        ctx.restore();
        text(ctx, `あと${Math.max(1, Math.ceil(u.down))}秒で立ち上がる`, u.x, L.groundY + u.yOff - u.radius * 1.5, { size: 15, align: 'center', color: '#b8f0c8', outline: true });
        return;
      }

      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(u.x, L.groundY + u.yOff + 2, u.radius * 0.8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // 鈍足の印: 足元に重り ／ 加速の印: 足元に風（どちらも見た目だけ）
      if (u.slow > 0) {
        const wx = u.x - u.radius * 0.7, wy = L.groundY + u.yOff + 3, ws = u.slow >= 0.3 ? 9 : 7;
        ctx.fillStyle = '#3a3a52'; ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(wx - ws, wy); ctx.lineTo(wx - ws * 0.6, wy - ws * 1.2); ctx.lineTo(wx + ws * 0.6, wy - ws * 1.2); ctx.lineTo(wx + ws, wy); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(wx, wy - ws * 1.35, ws * 0.3, 0, Math.PI * 2); ctx.stroke();
        text(ctx, '重', wx, wy - ws * 0.5, { size: Math.round(ws * 1.1), align: 'center', color: '#c9c0da', bold: false });
      }
      if (u.haste > 0) {
        ctx.strokeStyle = 'rgba(190,240,255,0.85)'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const ph = (this.t * 2.2 + i * 0.33 + u.uid * 0.1) % 1;
          const wx = u.x - (u.side === 'ally' ? 1 : -1) * (u.radius * (0.2 + ph * 1.3)), wy = L.groundY + u.yOff - 2 - i * 5;
          ctx.globalAlpha = 1 - ph;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx - 8, wy - 5, wx - 16, wy); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // 毒沼（ポンダの第4形態）: 毒がとどく範囲を、足もとの輪で見せる
      if (u.ab.poison && u.ab.poison.swamp && !u.isBoss) {
        const gy = L.groundY + u.yOff + 4, rw = u.ab.poison.swamp;
        ctx.save();
        ctx.globalAlpha = 0.3 + Math.sin(this.t * 2 + u.uid) * 0.06;
        ctx.fillStyle = '#8a5ac8';
        ctx.beginPath(); ctx.ellipse(u.x, gy, rw, rw * 0.16, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = '#b48af0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(u.x, gy, rw, rw * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      // 毒を受けている印: 頭の上に、紫の泡がのぼる
      if (u.poisonT > 0) {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const ph = (this.t * 0.9 + i / 3 + u.uid * 0.37) % 1;
          ctx.globalAlpha = 0.85 * (1 - ph);
          ctx.fillStyle = '#b07ae8'; ctx.strokeStyle = '#3a2458'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(u.x + (i - 1) * 9 + Math.sin(this.t * 3 + i) * 2, y - u.radius * 1.25 - ph * 20, 3.5 + i, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
      // 溜めている黒い炎（漆黒ライオン）: 頭の上で、だんだん大きくなる
      if (u.charging && u.ab.charge) {
        const k = 1 - Math.max(0, u.charge) / u.ab.charge.time;
        const cy = y - u.radius * 2.1, cr = 8 + k * 26;
        ctx.save();
        ctx.fillStyle = 'rgba(160,110,230,0.35)'; ctx.beginPath(); ctx.arc(u.x, cy, cr + 7 + Math.sin(this.t * 20) * 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1424'; ctx.strokeStyle = '#b48af0'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(u.x, cy, cr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(u.x + ox + psDx, y);
      // 姿勢（P5）: 足もとを軸に、傾いて伸び縮みする（ため → 一気に出る → 当たる → もどる）。転がる歩き方は、体のまんなかを軸に回る
      if (psRot || sx !== 1 || sy !== 1) { ctx.translate(0, u.radius); if (psRot) ctx.rotate(psRot); ctx.scale(sx, sy); ctx.translate(0, -u.radius); }
      if (psSpin) ctx.rotate(psSpin);
      const flash = hit * 0.85; // 命中の一瞬、白く光る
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
      if (u.isMinion) {
        drawShadow(ctx, 0, 0, u.radius, this.t + u.uid);
        if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.8})`; ctx.beginPath(); ctx.arc(0, 0, u.radius, 0, Math.PI * 2); ctx.fill(); }
      } else if (u.human) drawHuman(ctx, { id: u.defId, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing, flash });
      else if (ENEMY_BY_ID[u.defId]?.idkArt) { const a = ENEMY_BY_ID[u.defId].idkArt; drawIdk(ctx, { id: a.id, form: a.form, invert: a.invert, name: u.name, color: u.color, x: 0, y: -u.radius * 0.5 - Math.sin(this.t * 3) * 5, r: u.radius * 0.9, facing, flash, wide: true }); } // 特別ステージのボス（IDKの絵を借りる）
      else if (u.mimic) drawIdk(ctx, { id: u.mimic.id, form: u.mimic.form, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing, flash, air: true, wide: true, dark: true }); // ドッペルゲンガーが化けている間は、相手の絵を黒っぽく
      else if (u.crowd) drawIdk(ctx, { id: u.defId, form: u.form, shiny: u.shiny, name: u.name, color: u.color, x: 0, y: 0, r: u.radius * big, facing, flash, crowd: u.crowd }); // 小さいおじさんは、絵を1人ずつに切り分けて描く
      else {
        const fd = IDK_BY_ID[u.defId]?.forms?.[u.form - 1];
        // 溜めている間だけ、その形態の絵（両手を上げた姿）。歩いている間は、1つ前の形態の絵（漆黒ライオンの第4形態。金の輪は足もとに出る）
        const artForm = fd && fd.chargeArt && !u.charging ? u.form - 1 : u.form;
        const as = (fd && fd.artScale) || 1; // 絵に大きな飾り（満月）が入っている形態は、体の大きさがそろうように大きく描く
        drawIdk(ctx, { id: u.defId, form: artForm, shiny: u.shiny, name: u.name, color: u.color, x: 0, y: -u.radius * big * (as - 1) * 1.3, r: u.radius * big * as * (u.form >= 3 ? CONFIG.growth.form3Scale : 1), facing, flash, air: !u.flying, wide: true, night: !u.stationary && !!IDK_BY_ID[u.defId]?.base });
      } // 第3形態は一回り大きく見せる（当たり判定は変えない）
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
      if ((u.hp < u.maxHp || u.isBoss) && u._bar !== false) { // 体力の棒は、前線にいるものだけ
        drawBar(ctx, u.x - u.radius + 8, top, u.radius * 2 - 8, 5, u.hp / u.maxHp, u.side === 'ally' ? '#6fd08c' : '#e0607e');
      }
      if (u.ramp > 0) text(ctx, `炎+${Math.round(u.ramp * 100)}%`, u.x + u.radius, top - 6, { size: 13, align: 'center', color: '#9dff6a', outline: true });
      if (u.dry) text(ctx, '乾', u.x + u.radius, top - 6, { size: 14, align: 'center', color: '#ffd35c', outline: true });
      if (u.ab.tails && u.tails > 0) text(ctx, `尾${u.tails}`, u.x + u.radius, top - (u.isBoss ? 38 : 6), { size: 14, align: 'center', color: '#ffc46a', outline: true }); // 九尾の狐: 今の尾の数
      if (u.grown > 0) text(ctx, `+${u.grown}`, u.x + u.radius, top - 6, { size: 14, align: 'center', color: '#e8e0d0', outline: true }); // がしゃどくろ: 大きくなった回数
      if (u.isBoss && u.state === 'unmasked') text(ctx, `正体が写っている（あと${Math.max(0, Math.ceil(u.stateTimer))}秒）`, u.x, top - 38, { size: 16, align: 'center', color: '#d8c8ff', outline: true });
      if (u.isBoss) text(ctx, u.name, u.x, top - 14, { size: 18, align: 'center', color: '#ffb0a0', outline: true });
      if (u.isBoss && u.state === 'surfaced') text(ctx, `あと${Math.max(0, Math.ceil(u.stateTimer))}秒で潜る`, u.x, top - 38, { size: 16, align: 'center', color: '#9fe0ff', outline: true });
      if (u.stun > 0 && u.stunKind === 'freeze') { ctx.fillStyle = 'rgba(170,220,245,0.45)'; ctx.strokeStyle = 'rgba(220,245,255,0.9)'; ctx.lineWidth = 2; rr(ctx, u.x - u.radius * 0.95, y - u.radius * 1.05, u.radius * 1.9, u.radius * 2.1, 6); ctx.fill(); ctx.stroke(); } // 凍っている: 氷のかたまり
      if (u.stun > 0) { // 足止め: 頭の上で、小さな印がまわる
        for (let i = 0; i < 2; i++) {
          const a = this.t * 5 + i * Math.PI + u.uid;
          text(ctx, '✦', u.x + Math.cos(a) * u.radius * 0.55, top - 4 + Math.sin(a) * 4, { size: 15, align: 'center', color: '#ffe9a0', outline: true });
        }
      }
      if (u.stun > 0 && STUN_MARKS[u.stunKind]) {
        text(ctx, STUN_MARKS[u.stunKind], u.x + u.radius * 0.6, top - (u.isBoss ? 60 : 12), { size: 18, align: 'center', color: '#fff6d8', outline: true });
      }
    }
  }

  drawEffects(ctx) {
    const b = this.battle;
    beginEffects(b.effects, this.show.env); // 攻撃の絵が多すぎるときは、古いものから省く（P5）
    for (const e of b.effects) {
      if (drawEffect(ctx, e, this.show.env)) continue; // 攻撃の絵（P5）: キャラごとの絵・範囲攻撃の大きな絵は js/battleFx.js が描く
      const p = 1 - e.t / e.max; // 0→1
      const grow = e.type === 'hit' || e.type === 'fall' || e.type === 'poof'; // キャラに付く演出は、キャラと同じ倍率で描く
      if (grow) { ctx.save(); ctx.translate(e.x, L.groundY); ctx.scale(VS, VS); ctx.translate(-e.x, -L.groundY); }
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
      } else if (e.type === 'tentacle') {
        // クラーケンの触手: 敵の足元から出て、たたいて引っこむ（コードで描く）
        const up = Math.sin(Math.min(1, p * 1.4) * Math.PI);
        const h = 70 * up;
        ctx.save();
        ctx.translate(e.x - 14, L.groundY + 16);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(0, 2, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#1d1826'; ctx.lineWidth = 17;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-16, -h * 0.5, 22, -h * 0.8, 12 + up * 10, -h); ctx.stroke();
        ctx.strokeStyle = '#5a9aa8'; ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-16, -h * 0.5, 22, -h * 0.8, 12 + up * 10, -h); ctx.stroke();
        ctx.fillStyle = '#d8ecec';
        for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(-2 + i * 3, -h * i * 0.24, 2.6, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      } else if (e.type === 'abduct') {
        // 連れ去り（宇宙人）: 吸い上げる光の柱が、元いた所と、戻された所に立つ
        ctx.save();
        for (const [bx, al] of [[e.x, 1 - p], [e.x2, Math.min(1, p * 2) * (1 - p)]]) {
          const g = ctx.createLinearGradient(0, 70, 0, L.groundY);
          g.addColorStop(0, `rgba(200,255,190,${0.75 * al})`);
          g.addColorStop(1, `rgba(200,255,190,${0.12 * al})`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(bx - 10, 70); ctx.lineTo(bx + 10, 70); ctx.lineTo(bx + 34, L.groundY); ctx.lineTo(bx - 34, L.groundY); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else if (e.type === 'beam') {
        // 小人の光線銃
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.beginPath(); ctx.moveTo(e.x, L.groundY - 120); ctx.lineTo(e.x2, L.groundY - 40);
        ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(216,255,224,0.3)'; ctx.lineWidth = 10 * (1 - p) + 18; ctx.stroke();
        ctx.strokeStyle = '#9dffb0'; ctx.lineWidth = 10 * (1 - p) + 2; ctx.stroke();
        ctx.restore();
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
      if (grow) ctx.restore();
    }
    for (const t of b.texts) {
      text(ctx, t.text, t.x, liftY(t.y), { size: t.big ? 32 : 18, align: 'center', color: t.big ? '#ffb0a0' : '#fff6d8', outline: true, alpha: Math.min(1, t.t / (t.max * 0.4)) });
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
    text(ctx, b.statusText(), 600, 30, { size: 18, align: 'center', color: b.bossSpawned || b.enraged ? '#ffb0a0' : '#f3e3b0', maxW: 560 });
    // 霊玉の所持数（撃破の粒が吸い込まれるたびに、小さく跳ねる。増えるのは結果のとき）
    const pop = this.orbPop > 0 ? Math.sin((this.orbPop / 0.22) * Math.PI) : 0;
    drawOrb(ctx, ORB_POS.x - 22, ORB_POS.y - pop * 3, 9 + pop * 3);
    text(ctx, `${this.game.state.orbs}`, ORB_POS.x - 8, ORB_POS.y + 1 - pop * 4, { size: 17 + Math.round(pop * 4), color: '#bfeaff', maxW: 58 });
    ui.button(ctx, HOME_BTN, 'ホーム', () => this.retreat(), { size: 18, fill: '#5a4a80' });
    ui.button(ctx, SPEED_BTN, `速さ×${this.speed}`, () => { this.speed = (this.speed % 3) + 1; this.game.state.settings.battleSpeed = this.speed; this.game.save(); }, { size: 18, fill: this.speed === 3 ? '#a04a6a' : this.speed === 2 ? '#7a4a8a' : '#3d3552', id: '速さ' }); // 1倍 → 2倍 → 3倍 → 1倍
    ui.button(ctx, PAUSE_BTN, 'ひとやすみ', () => { this.paused = true; }, { size: 16, id: '一時停止' });
    // 戦場の見方: 前線を追う ／ 全体を見る（ドラッグで左右に動かせる。ピンチ・ホイールで拡大縮小）
    if (!this.dailyCond) {
      const half = (CAM_BTN.w - 6) / 2;
      const m = this.cam.mode;
      ui.button(ctx, { x: CAM_BTN.x, y: CAM_BTN.y, w: half, h: CAM_BTN.h }, '前線', () => { this.cam.mode = 'front'; }, { size: 15, fill: m === 'front' ? '#2b5b78' : '#3d3552', id: '前線を見る' });
      ui.button(ctx, { x: CAM_BTN.x + half + 6, y: CAM_BTN.y, w: half, h: CAM_BTN.h }, '全体', () => { this.cam.mode = m === 'all' ? 'front' : 'all'; }, { size: 15, fill: m === 'all' ? '#2b5b78' : '#3d3552', id: '全体を見る' });
    }
    this.drawAllyStrip(ctx);
    if (this.dailyCond) {
      panel(ctx, { x: 990, y: 62, w: 282, h: 30 }, { fill: 'rgba(60,20,30,0.85)', stroke: '#ff9a8a', radius: 15 });
      text(ctx, `今日の条件: ${this.dailyCond.name}`, 1131, 78, { size: 15, align: 'center', color: '#ffd0c8', maxW: 262 });
    }
    if (b.bossActive()) {
      drawBar(ctx, 480, 66, 500, 12, b.boss.hp / b.boss.maxHp, '#e0607e');
      text(ctx, `${b.boss.name}  ${Math.ceil(b.boss.hp)} / ${b.boss.maxHp}`, 730, 92, { size: 16, align: 'center', outline: true });
    }
  }

  // 場にいる味方を、種類ごとに「顔＋数」で並べた帯。左端に「いま 14／20」
  drawAllyStrip(ctx) {
    const b = this.battle;
    const n = b.allyCount();
    const x0 = b.trial ? 480 : 16;
    const y = b.bossActive() ? 116 : 78;
    const full = n >= b.fieldMax;
    panel(ctx, { x: x0, y: y - 15, w: 112, h: 30 }, { fill: full ? 'rgba(90,30,30,0.85)' : 'rgba(15,10,25,0.7)', stroke: full ? '#ff9a8a' : 'rgba(255,255,255,0.3)', radius: 15 });
    text(ctx, `いま ${n}／${b.fieldMax}`, x0 + 56, y + 1, { size: 16, align: 'center', color: full ? '#ffb0a8' : '#f4efe6' });
    const kinds = new Map(); // 種類 → { def, n }
    const squads = new Set();
    for (const u of b.units) {
      if (!u.alive || u.side !== 'ally') continue;
      if (u.squad) { if (squads.has(u.squad)) continue; squads.add(u.squad); }
      const k = kinds.get(u.defId); if (k) k.n++; else kinds.set(u.defId, { u, n: 1 });
    }
    let x = x0 + 124;
    for (const [id, k] of kinds) {
      if (x > (b.trial ? 1040 : 1060)) break;
      ctx.fillStyle = 'rgba(15,10,25,0.7)'; ctx.beginPath(); ctx.arc(x + 14, y, 15, 0, Math.PI * 2); ctx.fill();
      drawIdk(ctx, { id: k.u.mimic ? 'doppel' : id, form: k.u.form, shiny: k.u.shiny, name: k.u.name, color: k.u.color, x: x + 14, y, r: 11, facing: 1 });
      text(ctx, `×${k.n}`, x + 30, y + 1, { size: 15, color: '#f4efe6', outline: true });
      x += 30 + 12 + String(k.n).length * 10;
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
      // 守れている間は印が静かに光り、破った瞬間は印が割れる
      const fx = (this.ruleFx[i] ||= { status: rule.status, crack: 0, old: mark });
      if (fx.status !== rule.status) { if (rule.status === 'broken') fx.crack = 0.5; else fx.old = mark; fx.status = rule.status; }
      const mx = r.x + r.w - 20;
      if (rule.status !== 'broken') {
        const g = ctx.createRadialGradient(mx, y, 1, mx, y, 15);
        g.addColorStop(0, `rgba(${rule.status === 'ok' ? '111,208,140' : '255,233,160'},${0.3 + 0.18 * Math.sin(this.t * 2.4 + i)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(mx - 15, y - 15, 30, 30);
      }
      if (fx.crack > 0) {
        // 割れる: それまでの印が左右に分かれて落ちる
        const p = 1 - fx.crack / 0.5;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(side < 0 ? mx - 16 : mx, y - 16, 16, 32);
          ctx.clip();
          ctx.translate(side * p * 9, p * p * 14);
          ctx.rotate(side * p * 0.5);
          text(ctx, fx.old, mx, y, { size: 20, align: 'center', color: '#ffe9a0', alpha: 1 - p });
          ctx.restore();
        }
        if (p > 0.4) text(ctx, mark, mx, y, { size: Math.round(20 + (1 - p) * 14), align: 'center', color });
      } else text(ctx, mark, mx, y, { size: 20, align: 'center', color });
    });
  }

  drawPanel(ctx) {
    const b = this.battle;
    ctx.fillStyle = '#17121f';
    ctx.fillRect(FULL.x, PANEL_Y, FULL.w, H - PANEL_Y);

    // 霊力
    const cap = b.energyCap;
    text(ctx, '霊力', 16, 552, { size: 18, color: '#9fe0ff' });
    const full = b.energy >= cap; // 満タンのときは、ゆっくり脈打つ
    const beat = full ? 0.5 + 0.5 * Math.sin(this.t * 2.6) : 0;
    text(ctx, `${Math.floor(b.energy)}`, 16, 584, { size: 28 + Math.round(beat * 3) + Math.round(Math.max(0, this.energyPop) * 22), color: full ? `rgb(${Math.round(244 - beat * 85)},${Math.round(239 - beat * 15)},${Math.round(230 + beat * 25)})` : '#f4efe6' });
    text(ctx, `/ ${cap}`, 96, 587, { size: 16, bold: false, color: '#b8b0c8' });
    const mul = b.regenMul;
    text(ctx, `毎秒 +${Math.round(b.carInfo.regen * mul * 10) / 10}`, 16, 612, { size: 16, bold: false, color: mul > 1 ? '#ffd35c' : mul < 1 ? '#ff9a8a' : '#b8b0c8' });
    // 倒してもらった霊力の合計（1回の戦闘の上限に届いたら、色を変えて知らせる）
    if (b.killEnergy > 0) { const done = b.killEnergy >= CONFIG.killEnergy.capPerBattle; text(ctx, done ? `倒して +${Math.round(b.killEnergy)}（上限）` : `倒して +${Math.round(b.killEnergy)}`, 202, 612, { size: 13, bold: false, align: 'right', color: done ? '#ff9a8a' : '#b9a8ff' }); }
    drawBar(ctx, 16, 626, 186, 8, b.energy / cap, '#6fc3e8');
    // 提灯: 霊力を払うと1つ灯り、この戦闘のあいだ、霊力の回復と上限が上がる（8つまで）
    {
      const lc = b.lanternCost();
      const can = lc != null && b.energy >= lc && !b.result;
      const r = LANTERN_BTN;
      panel(ctx, r, { fill: can ? '#6a4a22' : '#2a2438', stroke: can ? '#ffd35c' : 'rgba(255,255,255,0.2)', radius: 10 });
      for (let i = 0; i < CONFIG.lantern.max; i++) { // 灯っている数だけ、小さな提灯が光る
        const lx = r.x + 16 + i * 23, ly = r.y + 18, on = i < b.lantern;
        ctx.fillStyle = on ? '#ffb84a' : '#4a4258'; ctx.strokeStyle = on ? '#fff0b8' : '#6a6480'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(lx, ly, 7, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      text(ctx, lc == null ? '提灯は、ぜんぶ灯った' : `提灯を灯す　霊力 ${lc}`, r.x + r.w / 2, r.y + 44, { size: 16, align: 'center', color: can ? '#fff6d8' : lc == null ? '#ffd35c' : '#9a92aa' });
      text(ctx, '霊力の回復と上限が上がる', r.x + r.w / 2, r.y + 62, { size: 11, align: 'center', bold: false, color: '#c9c0da' });
      ui.hit(r, () => { if (b.lightLantern()) this.energyPop = 0.22; }, '提灯');
    }

    // 出撃ボタン（役割の色で縁取る）
    b.party.forEach((def, i) => {
      const r0 = slotRect(i, 0);
      const block = b.deployBlock(def.id);
      // 出撃できる額がたまった瞬間に、小さく跳ねて光る。押した瞬間は沈む
      if (!block && this.slotReady[def.id] === false) this.slotPop[def.id] = 0.34;
      this.slotReady[def.id] = !block;
      const popT = Math.max(0, this.slotPop[def.id] || 0) / 0.34;
      const pop = popT > 0 ? Math.sin(popT * Math.PI) : 0;
      const press = Math.max(0, this.slotPress[def.id] || 0) / 0.14;
      const r = { x: r0.x - pop * 4 + press * 2, y: r0.y - pop * 7 + press * 5, w: r0.w + pop * 8 - press * 4, h: r0.h + pop * 6 - press * 4 };
      // 形態に応じて、キャラクターの色で染める（第1形態は今までの色。役割は、隅の小さなしるしで示す）
      const edge = tintPanel(ctx, r, { id: def.id, form: def.form, shiny: def.shiny, fill: press > 0 ? '#322a48' : block ? '#2a2438' : '#463c60', stroke: block ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.5)', radius: 10, dim: !!block, t: this.t });
      if (pop > 0) { ctx.save(); ctx.globalAlpha = pop * 0.5; panel(ctx, r, { fill: '#fff6d8', stroke: '#ffe9a0', radius: 10 }); ctx.restore(); }
      ctx.save();
      if (block) ctx.globalAlpha = 0.5;
      drawIdk(ctx, { id: def.id, form: def.form, shiny: def.shiny, name: def.name, color: def.color, x: r.x + 42, y: r.y + r.h / 2, r: 30, facing: 1 });
      const ol = edge || def.form >= 3; // はっきり染めた枠の上では、文字にふちを付ける
      text(ctx, def.name, r.x + 80, r.y + 22, { size: 19, maxW: r.w - 116, outline: ol });
      text(ctx, ROLES[def.role].name, r.x + 80, r.y + 45, { size: 14, color: '#e4dcf2', outline: ol });
      text(ctx, `霊力 ${def.cost}`, r.x + 80, r.y + 68, { size: 18, color: b.energy >= def.cost ? (def.form >= 3 ? '#d6f3ff' : '#9fe0ff') : '#ffb0a8', outline: ol });
      ctx.restore();
      drawRoleBadge(ctx, def.role, r.x + r.w - 15, r.y + 15, 11);
      // 昼と夜で別のキャラになるIDK（二宮金次郎像）: いまが昼の姿か夜の姿かを、役割のしるしの下に出す
      if (IDK_BY_ID[def.id].night) text(ctx, def.nightForm ? '☾夜' : '☀昼', r.x + r.w - 20, r.y + 40, { size: 13, align: 'center', color: def.nightForm ? '#bfd0ff' : '#ffe08a', outline: true });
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
      ui.hit(r0, () => { if (b.deploy(def.id)) this.slotPress[def.id] = 0.14; }, `出撃:${def.id}`);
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

  endDuel(win, line) {
    const b = this.battle;
    if (!b.choice) return;
    b.answerChoice(win ? 0 : 1);
    this.duel = null;
    this.game.sfx(win ? 'ok' : 'ng');
    this.speak(IDK_BY_ID[this.bossId], line);
  }
  // 早撃ち勝負: 「合図を待て」のあいだに押すと負け（フライング）。「撃て！」が出てから window 秒以内に画面を押すと勝ち
  drawDuel(ctx) {
    const b = this.battle;
    const d = this.duel || { t: 0, at: 9 };
    const go = d.t >= d.at;
    ui.block(ctx, go ? 0.35 : 0.65);
    const boss = IDK_BY_ID[this.bossId];
    drawIdk(ctx, { id: boss.id, shiny: !!(this.rumor && this.rumor.shiny), name: boss.name, color: boss.color, x: W / 2, y: 200, r: 80, facing: -1, wide: true });
    text(ctx, b.choice.prompt, W / 2, 330, { size: 24, align: 'center', color: '#e4dcf2', outline: true });
    if (go) {
      const left = Math.max(0, 1 - (d.t - d.at) / b.choice.window);
      text(ctx, '撃て！', W / 2, 430, { size: 96, align: 'center', color: '#ffd35c', outline: true });
      drawBar(ctx, W / 2 - 200, 500, 400, 12, left, '#ffd35c');
    } else {
      text(ctx, '合図を待て…', W / 2, 430, { size: 54, align: 'center', color: '#c9c0da', outline: true });
      text(ctx, '（合図の前に押すと負け）', W / 2, 500, { size: 20, align: 'center', color: '#9a90b0', bold: false });
    }
    ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => {
      if (d.t < 0.4) return; // 画面に入った直後の押しまちがいは数えない
      if (go) this.endDuel(true, 'ヒャッハー！ 速いな、あんた！');
      else this.endDuel(false, 'おっと、フライングだ。おれの勝ち！');
    }, 'dialog');
  }

  drawOverlay(ctx) {
    const b = this.battle;
    if (this.tip != null) { // 説明が残っているときは、問いかけや早撃ちより先に説明を出す（止まったままにならないように）
      this.drawTip(ctx); return; }
    // 開戦時の早撃ち勝負
    if (b.choice && b.choice.duel) { this.drawDuel(ctx); return; }
    // 開戦時の問いかけ
    if (b.choice) {
      ui.block(ctx, 0.6);
      const boss = IDK_BY_ID[this.bossId];
      drawIdk(ctx, { id: boss.id, shiny: !!(this.rumor && this.rumor.shiny), name: boss.name, color: boss.color, x: W / 2, y: 190, r: 70, facing: -1, wide: true });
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
      // 決着の瞬間（ゆっくり → 崩れる）を見せてから、暗くして結果を出す
      const rd = this.resultDelay - (b.retreated ? 0 : 1.0);
      if (rd <= 0) { ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => {}, ''); return; }
      ctx.fillStyle = `rgba(10,6,18,${Math.min(0.72, rd)})`;
      ctx.fillRect(FULL.x, 0, FULL.w, H);
      ui.hit({ x: FULL.x, y: 0, w: FULL.w, h: H }, () => {}, ''); // 暗くなりはじめたら、下のボタン（ホーム・一時停止）は押せない
      if (rd < 0.8) return;
      const win = b.result === 'win';
      text(ctx, win ? '勝利！' : '敗北…', W / 2, 250, { size: 72, align: 'center', color: win ? '#ffd35c' : '#9fb0d8', outline: true });
      if (!win) {
        text(ctx, SHORT.lose, W / 2, 318, { size: 26, align: 'center', outline: true });
        text(ctx, '失ったのは、使った道具だけ。仲間も霊玉も減らない。', W / 2, 358, { size: 18, align: 'center', bold: false, color: '#c9c0da' });
      }
      // ルールを3つとも守って勝ったときは、印が1つずつ順に光ってから、仲間になる
      let wait = 0;
      if (win && b.trial && b.befriend) {
        b.rules.forEach((rule, i) => {
          const at = 0.9 + i * 0.4;
          const p = Math.max(0, Math.min(1, (rd - at) / 0.3));
          const x = W / 2 - 150 + i * 150;
          if (p > 0 && !this.ruleLit?.[i]) { (this.ruleLit ||= [])[i] = true; this.game.sfx('ok'); }
          const g = ctx.createRadialGradient(x, 326, 2, x, 326, 44);
          g.addColorStop(0, `rgba(111,208,140,${0.55 * p})`);
          g.addColorStop(1, 'rgba(111,208,140,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - 44, 282, 88, 88);
          text(ctx, '○', x, 322, { size: Math.round(30 + (1 - p) * 16), align: 'center', color: p > 0 ? '#6fd08c' : '#5a5470' });
          text(ctx, RULE_KIND_NAMES[rule.kind], x, 356, { size: 15, align: 'center', color: p > 0 ? '#d8f5e0' : '#6a6480' });
        });
        wait = 0.9 + 3 * 0.4 + 0.2;
        if (rd > wait) text(ctx, 'ルールを3つとも守った。仲間になる', W / 2, 392, { size: 20, align: 'center', color: '#fff6d8', outline: true });
      }
      if (rd > wait) ui.button(ctx, { x: W / 2 - 150, y: win && b.trial && b.befriend ? 420 : 400, w: 300, h: 76 }, '結果を見る', () => this.finish(), { size: 26, fill: '#5a4a80' });
      return;
    }
    if (this.paused) {
      // ひとやすみ: 止める・やり直す・あきらめる・設定（倍速・演出・音量）
      ui.block(ctx);
      const st = this.game.state;
      const S = st.settings;
      const p = { x: W / 2 - 330, y: 150, w: 660, h: 420 };
      panel(ctx, p, { fill: '#2a2438', stroke: '#ffd35c' });
      text(ctx, 'ひとやすみ', W / 2, p.y + 44, { size: 36, align: 'center' });
      ui.button(ctx, { x: p.x + 30, y: p.y + 84, w: 190, h: 70 }, 'つづける', () => { this.paused = false; }, { size: 24, fill: '#5a4a80' });
      ui.button(ctx, { x: p.x + 235, y: p.y + 84, w: 190, h: 70 }, 'やり直す', () => this.game.go('battle', { mode: this.mode, rumor: this.rumor, bossId: this.bossId, stageId: this.mode === 'invasion' ? this.stage.id : null }), { size: 24, fill: '#2b5b78', id: 'やり直す' });
      ui.button(ctx, { x: p.x + 440, y: p.y + 84, w: 190, h: 70 }, 'あきらめる', () => this.retreat(), { size: 24, fill: '#7a3a3a', id: '撤退してホームへ' });
      text(ctx, 'あきらめると、なくなるのは使った道具だけ。やり直しは、道具も元に戻る', W / 2, p.y + 176, { size: 14, align: 'center', bold: false, color: '#c9c0da', maxW: p.w - 40 });
      const setSpeed = () => { this.speed = (this.speed % 3) + 1; S.battleSpeed = this.speed; this.game.save(); };
      ui.button(ctx, { x: p.x + 30, y: p.y + 204, w: 290, h: 54 }, `速さ: ×${this.speed}`, setSpeed, { size: 20, id: 'ひとやすみの速さ' });
      const fxNow = FX_MODES[S.fx] ? S.fx : 'normal';
      ui.button(ctx, { x: p.x + 340, y: p.y + 204, w: 290, h: 54 }, `演出: ${FX_MODES[fxNow].name}`, () => { const o = ['normal', 'rich', 'calm']; S.fx = o[(o.indexOf(fxNow) + 1) % 3]; this.game.save(); }, { size: 20, id: 'ひとやすみの演出' });
      [['効果音', 'volume', 'sfxMute'], ['音楽', 'music', 'musicMute']].forEach(([label, key, mute], i) => {
        const yy = p.y + 280 + i * 62;
        text(ctx, `${label} ${S[mute] ? '消音' : Math.round(S[key] * 10)}`, p.x + 40, yy + 26, { size: 20 });
        const set = (v) => { S[key] = Math.max(0, Math.min(1, Math.round(v * 10) / 10)); S[mute] = false; this.game.save(); this.game.sfx('ok'); };
        ui.button(ctx, { x: p.x + 220, y: yy, w: 90, h: 52 }, '−', () => set(S[key] - 0.1), { size: 28, id: `ひとやすみ${key}−` });
        ui.button(ctx, { x: p.x + 320, y: yy, w: 90, h: 52 }, '＋', () => set(S[key] + 0.1), { size: 28, id: `ひとやすみ${key}＋` });
        ui.button(ctx, { x: p.x + 430, y: yy, w: 200, h: 52 }, S[mute] ? '消音を解く' : '消音', () => { S[mute] = !S[mute]; this.game.save(); }, { size: 18, fill: S[mute] ? '#7a3a3a' : '#3d3552', id: `ひとやすみ${key}消音` });
      });
    }
  }
}
