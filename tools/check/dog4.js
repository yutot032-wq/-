// 第4形態の人面犬（狛犬・1回で3体）を出したときの見え方と、出撃ボタンの様子を確かめる。止める場所: d1 / d2 / d3 / walk
import { IDKS } from '../../data/idk.js';
export default async function({g,ui,frames,tap,at,q,log}){
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true; st.orbs=1e6;
  for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:4};
  st.party=['kappa','jinmenken','hanako','bigfoot','tengu'];
  g.go('battle',{mode:'invasion',stageId:'3-3'}); frames(3);
  const s=g.scene,b=s.battle; b.spawnTimer=999; b.energy=9999;
  for(let i=0;i<20;i++){ frames(1); await new Promise(r=>setTimeout(r,60)); }
  const info=()=>`場 ${b.allyCount()}/${b.fieldMax} 犬 ${b.allyCount('jinmenken')} 再出撃 ${(b.cooldownMax.jinmenken||0).toFixed(1)}秒 block=${b.deployBlock('jinmenken')} x=[${b.units.filter(u=>u.defId==='jinmenken'&&u.alive).map(u=>Math.round(u.x)+':'+u.yOff.toFixed(1)).join(' ')}]`;
  const step=async(n)=>{ for(let i=0;i<n;i++){ b.spawnTimer=999; b.energy=9999; s.update(1/30); } for(let i=0;i<4;i++){ frames(1); await new Promise(r=>setTimeout(r,60)); } };
  b.deploy('jinmenken'); await step(2); log('1回目 '+info()); at('d1');
  await step(20); log('20コマ後 '+info()); at('walk');
  b.cooldowns={}; b.deploy('jinmenken'); await step(2); log('2回目 '+info()); at('d2');
  b.cooldowns={}; b.deploy('jinmenken'); await step(2); log('3回目 '+info()); at('d3');
  for(let k=0;k<5;k++){ b.cooldowns={}; b.deploy('jinmenken'); } await step(2); log('8回目まで '+info()); b.cooldowns={}; log('上限ちかく block='+b.deployBlock('jinmenken')+' kappa='+b.deployBlock('kappa'));
  at('d8');
  log('done');
}
