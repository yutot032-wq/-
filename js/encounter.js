// 遭遇の演出のえらび方。結果（色違い・本物・待ち伏せ・何も出ない）は先に決まっていて、ここでは「どの段階を強い演出にするか」だけを決める。
// 割合は data/shiny.js の ENCOUNTER。強い演出ほど、本物や色違いである割合が高くなる。金色の影は、色違いのときだけ。
import { ENCOUNTER } from '../data/shiny.js';

// rumor: { truth: 'real' | 'ambush' | 'nothing', shiny } → { kind, kehai, oto, kage, gold }（true が「強い演出」）
export function pickStaging(rumor, rng = Math.random) {
  const kind = rumor.truth === 'real' ? (rumor.shiny ? 'shiny' : 'real') : rumor.truth;
  const S = ENCOUNTER.strong;
  const roll = (k) => rng() < S[k][kind];
  const st = { kind, kehai: roll('kehai'), oto: roll('oto'), kage: roll('kage'), gold: roll('gold') };
  if (st.gold) st.kage = true;
  return st;
}
