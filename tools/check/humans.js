// 人間の画像の見え方: 図鑑（人間）と、戦闘中
import { HUMANS } from '../../data/enemies.js';
export default async function({g,frames,tap,at,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; for(const h of HUMANS) st.humans[h.id]=1;
  g.go('zukan'); frames(2); tap('図鑑人間'); frames(3); at('zukan');
  st.idk.hanako={count:1,level:40,form:3}; st.idk.kappa.form=2; st.party=['jinmenken','kappa','hanako'];
  for(const id of st.party) st.idk[id].level=40;
  g.go('battle',{mode:'invasion',stageId:'5-5'}); frames(3); const sc=g.scene;
  for(let i=0;i<900;i++){ sc.update(1/30); if(i%40===0) for(const id of st.party) sc.battle.deploy(id); } frames(2); at('battle');
}
