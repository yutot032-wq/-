// 音の確認（実時間で動かす）: node tools/realtime.mjs "http://localhost:8000/tools/check/index.html?script=audio.js" --autoplay-policy=no-user-gesture-required
// 音が耳に聞こえるかは確かめられない。曲が進んでいるか・切り替わるか・効果音が読み込めているか、を数字で見る。
import { audioState, playSfx } from '../../js/sfx.js';
export default async function({g,frames,tap,log}){
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms)); const run=async(ms)=>{ for(let t=0;t<ms;t+=100){ frames(1); await wait(100); } };
  const show=(label)=>{ const s=audioState(); log(label.padEnd(14,'　')+JSON.stringify(s)); return s; };
  show('タップ前');
  document.getElementById('game').dispatchEvent(new PointerEvent('pointerdown',{pointerId:1,clientX:5,clientY:5,bubbles:true})); document.getElementById('game').dispatchEvent(new PointerEvent('pointerup',{pointerId:1,clientX:5,clientY:5,bubbles:true}));
  await run(2500); let s=show('最初のタップ後'); if(s.track!=='town'||!s.playing||s.time<=0) throw new Error('街の曲が鳴り始めない'); if(s.samples!==6) throw new Error('効果音が読み込めていない: '+s.samples);
  tap('はじめる'); frames(2); await run(1500); s=show('紙芝居'); if(s.track!=='town'||s.gain>0.05) throw new Error('紙芝居で小さくならない');
  tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); await run(1500); s=show('ホーム'); const t0=s.time; if(s.gain<0.1) throw new Error('ホームで元の大きさに戻らない');
  g.go('formation'); await run(1200); s=show('編成'); if(s.time<t0) throw new Error('同じ曲なのに最初からやり直している');
  g.go('battle',{mode:'invasion',stageId:'1-1'}); await run(2500); s=show('戦闘'); if(s.track!=='battle'||!s.playing) throw new Error('戦闘の曲に切り替わらない');
  for(const n of ['attack:hanako','attack:ryoshi','attack:kuchisake','attack:kappa','level_up','recruit']) playSfx(n,0.5); s=show('効果音6つ'); if(s.voices<5) throw new Error('効果音が鳴らない: '+s.voices);
  for(let i=0;i<20;i++) playSfx('attack:kappa',0.5); s=show('同じ音を20回'); if(s.voices>6) throw new Error('重ねすぎ');
  g.state.settings.musicMute=true; await run(1500); s=show('音楽を消音'); if(s.playing&&s.gain>0.01) throw new Error('消音にならない');
  g.state.settings.musicMute=false; await run(1500); s=show('消音を解く'); if(!s.playing||s.track!=='battle') throw new Error('消音から戻らない');
  log('OK end');
}
