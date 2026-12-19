// 段階B: 特殊なボスの戦闘画面と、ガセの流れ
import { SCENARIOS } from './tools/sim.mjs';
import { BOSSES } from './data/bosses.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); for(let i=0;i<5;i++) tap('dialog');
  const st=g.state;
  for(const id of Object.keys(BOSSES)){ st.yokai[id]={count:1,level:12,form:2}; }
  Object.assign(st.items,{candy:5,pomade:5,flashlight:5,sonic:5,camera:5,sake:5,decoy:5,bone_meat:5,cucumber:5});
  const rumorOf=(id,truth='real')=>({yokaiId:id,actualId:id,truth,cred:3,danger:1,orbs:100,text:BOSSES[id].rumor,time:null});
  // ガセ
  g.go('investigate',{rumor:rumorOf('zashiki','nothing')}); frames(5); tap('スキップ'); tap('場所0'); tap('場所1'); tap('場所2'); tap('先へ進む');
  for(let i=0;i<6 && !ui.labels().includes('帰る');i++){ frames(50); if(ui.labels().includes('スキップ')) tap('スキップ'); }
  frames(60); at('gase'); tap('帰る'); at('gaseResult'); tap('ホームへ');
  for(const id of Object.keys(BOSSES)){
    const sc0=SCENARIOS[id];
    st.party=sc0.ids.slice(0,5); st.loadout=sc0.items.slice(0,3);
    for(let i=0;i<3;i++) st.zukan[id]={seen:true,rules:[true,true,true],wins:0,befriended:0};
    g.go('battle',{rumor:rumorOf(id),bossId:id}); frames(3);
    if(id==='kuchisake') at('choice');
    const sc=g.scene,b=sc.battle,s={}; let n=0; const mid=+(q.get('mid')||40);
    while(!b.result && b.time<700){ sc.update(1/30); if(n++%6===0) sc0.play(b,s); if(n%300===0) frames(1); if(stop===id && b.time>mid) at(id); }
    frames(40);
    log(id.padEnd(10)+' '+b.result+' befriend '+b.befriend+' '+b.rules.map(r=>r.status).join()+' t='+Math.round(b.time));
    tap('結果を見る'); if(stop===id+'R') at(id+'R'); tap('ホームへ');
  }
  log('owned '+Object.entries(st.yokai).map(([k,v])=>k+'x'+v.count).join(' ')+' orbs '+st.orbs+' progress '+st.progress+' ev '+JSON.stringify(st.evidence));
}
