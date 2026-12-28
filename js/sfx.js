// 音。効果音（短い電子音は音源で作る。攻撃・レベルアップ・仲間化は音声ファイル）と音楽。
// 設定は data/audio.js。音量は state.settings の sfx / music（0〜1）と、それぞれの消音。
import { ATTACK_SE, ATTACK_SE_FORM, BGM, BGM_FADE, SE, SE_RULES } from '../data/audio.js';

let ac = null;
const last = {};

// ---- 音源で作る短い音: [音の高さ(Hz) または その並び, 1音の長さ(秒), 波形] ----
const TONES = {
  tap: [660, 0.04, 'triangle'],
  deploy: [520, 0.07, 'square'],
  item: [[700, 900], 0.08, 'sine'],
  knock: [140, 0.06, 'square'],
  ok: [[660, 880], 0.11, 'triangle'],
  ng: [[300, 210], 0.18, 'sawtooth'],
  boss: [[150, 115], 0.28, 'sawtooth'],
  get: [[784, 988], 0.1, 'triangle'],
  win: [[523, 659, 784, 1047], 0.14, 'triangle'],
  lose: [[400, 300, 200], 0.22, 'triangle'],
};

// ---- 音声ファイルの効果音 ----
const buffers = {}; // 名前 → 読み込んだ音
let loading = false;
let voices = 0; // いま鳴っている数
function loadSamples() {
  if (loading || !ac) return;
  loading = true;
  for (const [name, def] of Object.entries(SE)) {
    fetch(def.file).then((r) => r.arrayBuffer()).then((data) => ac.decodeAudioData(data)).then((buf) => { buffers[name] = buf; }).catch(() => {});
  }
}
function playSample(name, volume) {
  const buf = buffers[name];
  if (!buf) return;
  const now = ac.currentTime;
  const prev = last[name] ?? -9;
  if (now - prev < SE_RULES.minGap || voices >= SE_RULES.maxVoices) return; // 重ねすぎない
  last[name] = now;
  const src = ac.createBufferSource();
  src.buffer = buf;
  // 同じ音が続くときは、高さをわずかに変えて単調にならないようにする
  if (now - prev < SE_RULES.varyWithin) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * SE_RULES.vary;
  const gain = ac.createGain();
  gain.gain.value = SE[name].gain * volume;
  src.connect(gain).connect(ac.destination);
  voices++;
  src.onended = () => { voices--; };
  src.start();
}

// ---- 音楽 ----
// 曲は必要になったときに読み込む（audio 要素で流しながら読む）。音量は音の通り道（GainNode）で変える。
const music = { want: null, level: 1, volume: 0.5, tracks: {}, cur: null, paused: false };
function track(name) {
  let t = music.tracks[name];
  if (!t) {
    const el = new Audio();
    el.src = BGM[name].file;
    el.preload = 'auto';
    el.crossOrigin = 'anonymous';
    const gain = ac.createGain();
    gain.gain.value = 0;
    ac.createMediaElementSource(el).connect(gain).connect(ac.destination);
    t = music.tracks[name] = { name, el, gain };
  }
  return t;
}
function fadeTo(t, v, sec = BGM_FADE) {
  const now = ac.currentTime;
  t.gain.gain.cancelScheduledValues(now);
  t.gain.gain.setValueAtTime(t.gain.gain.value, now);
  t.gain.gain.linearRampToValueAtTime(v, now + sec);
}
const targetGain = (name) => BGM[name].gain * music.level * music.volume;
function applyMusic() {
  if (!ac || music.paused) return;
  const want = music.volume > 0 ? music.want : null;
  const cur = music.cur;
  if (cur && cur.name !== want) {
    // 1秒ほどかけて小さくしてから止める
    fadeTo(cur, 0);
    const old = cur;
    setTimeout(() => { if (music.cur !== old) old.el.pause(); }, BGM_FADE * 1000 + 60);
    music.cur = null;
  }
  if (!want) return;
  const t = track(want);
  if (music.cur !== t) {
    // 同じ曲が続く画面では最初からやり直さない（止めていた曲は続きから）
    music.cur = t;
    t.el.play().catch(() => {});
  }
  fadeTo(t, targetGain(want), music.cur === t && t.gain.gain.value > 0 ? 0.4 : BGM_FADE);
}
// 画面が変わったとき: その画面の曲（無ければ null）と、大きさの倍率
export function setMusic(name, level = 1) {
  music.want = name;
  music.level = level;
  applyMusic();
}
export function setMusicVolume(v) {
  if (music.volume === v) return;
  music.volume = v;
  applyMusic();
}
// 毎フレーム: 曲の終わりの無音の手前で、最初に戻して繰り返す
export function tickMusic() {
  const t = music.cur;
  if (t && t.el.currentTime >= BGM[t.name].loopEnd) t.el.currentTime = 0;
}
// 別のタブに切り替えた・スマホを閉じたときは止め、戻ったら続きから流す
export function pauseAudio(hidden) {
  music.paused = hidden;
  if (!ac) return;
  if (hidden) {
    for (const t of Object.values(music.tracks)) t.el.pause();
    ac.suspend();
  } else {
    ac.resume();
    if (music.cur) { const t = music.cur; music.cur = null; t.gain.gain.value = 0; applyMusic(); }
  }
}

// 最初のタップで音を出せるようにする（ブラウザの決まり）。音楽もここから鳴り始める
export function sfxUnlock() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; }
    if (ac) { loadSamples(); applyMusic(); }
  }
  if (ac && ac.state === 'suspended' && !music.paused) ac.resume();
  if (ac && music.cur && music.cur.el.paused && !music.paused) music.cur.el.play().catch(() => {});
}

// 効果音を鳴らす。name は TONES の名前、SE の名前、または「attack:キャラのid」
export function playSfx(name, volume) {
  if (!ac || volume <= 0) return;
  if (name.startsWith('attack:')) { const [id, form] = name.slice(7).split(':'); name = ATTACK_SE_FORM[id]?.[form] || ATTACK_SE[id] || 'melee_hit'; } // 「attack:id:形態」。形態で音が変わるIDKもいる
  if (SE[name]) { playSample(name, volume); return; }
  const tone = TONES[name];
  if (!tone) return;
  const now = ac.currentTime;
  if (now - (last[name] || -1) < 0.07) return; // 同じ音を重ねすぎない
  last[name] = now;
  const [freqs, len, type] = tone;
  (Array.isArray(freqs) ? freqs : [freqs]).forEach((f, i) => {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = f;
    const t0 = now + i * len;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.18 * volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + len + 0.02);
  });
}

// いまの音のようす（動作確認用）
export function audioState() {
  const t = music.cur;
  return { ctx: ac ? ac.state : 'なし', samples: Object.keys(buffers).length, track: t ? t.name : null, time: t ? +t.el.currentTime.toFixed(2) : 0, playing: t ? !t.el.paused : false, gain: t ? +t.gain.gain.value.toFixed(3) : 0, voices };
}
