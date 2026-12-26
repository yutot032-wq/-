// 光の見た目の確認（ぼかしをやめたあと）: ドッペルゲンガーの外側の光、第4形態の足元の輪、金色の札。
// 使い方: tools/shot.sh <出力先> glow.js battle
import { IDKS } from '../../data/idk.js';
import { STAGES } from '../../data/stages.js';
export default async function({g,ui,frames,tap,at,log}){
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true;
  for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:4};
  for(const s of STAGES) st.invasion.cleared[s.id]=true;
  st.party=['doppel','jinmenken','kappa','happy','kyubi'];
  g.go('battle',{mode:'invasion',stageId:'1-1'}); const b=g.scene.battle;
  for(let i=0;i<20;i++){ frames(1); await new Promise(r=>setTimeout(r,50)); }
  log('作り置きの残り '+g.scene.warm.length);
  for(const id of st.party){ b.energy=99999; b.deploy(id); for(let i=0;i<12;i++) g.scene.update(1/30); }
  for(let i=0;i<30;i++){ frames(1); await new Promise(r=>setTimeout(r,50)); } log('作り置きの残り（あと） '+g.scene.warm.length+' '+g.scene.warm.map(w=>w.path).join(' ')); at('battle');
  g.go('formation'); for(let i=0;i<10;i++){ frames(1); await new Promise(r=>setTimeout(r,50)); } at('formation');
  log('done');
}
