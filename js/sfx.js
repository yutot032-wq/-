// 効果音（ブラウザの音源で作る短い音。音声ファイルは使わない）。
let ac = null;
const last = {};

// [音の高さ(Hz) または その並び, 1音の長さ(秒), 波形]
const TONES = {
  tap: [660, 0.04, 'triangle'],
  deploy: [520, 0.07, 'square'],
  hit: [170, 0.04, 'square'],
  item: [[700, 900], 0.08, 'sine'],
  knock: [140, 0.06, 'square'],
  ok: [[660, 880], 0.11, 'triangle'],
  ng: [[300, 210], 0.18, 'sawtooth'],
  boss: [[150, 115], 0.28, 'sawtooth'],
  get: [[784, 988], 0.1, 'triangle'],
  win: [[523, 659, 784, 1047], 0.14, 'triangle'],
  lose: [[400, 300, 200], 0.22, 'triangle'],
};

// 最初のタップで音を出せるようにする（ブラウザの決まり）
export function sfxUnlock() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; }
  }
  if (ac && ac.state === 'suspended') ac.resume();
}

export function playSfx(name, volume) {
  const tone = TONES[name];
  if (!ac || !tone || volume <= 0) return;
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
