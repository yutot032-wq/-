// 段階C: タイトル→紙芝居→ホーム→噂→調査→遭遇→腕試し→結果→ホーム。全10体の腕試しと、ガセ・待ち伏せ。
import { SCENARIOS, formAt, chapterAt } from '../sim.mjs';
import { TRIALS } from '../../data/trials.js';
import { CONFIG } from '../../data/config.js';
import { carCap } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  at('title'); tap('はじめる'); frames(3); at('story'); tap('次へ'); tap('とばす');
  at('tutorial'); for(let i=0;i<7;i++) tap('dialog'); at('home');
  tap('先頭のIDK'); frames(3);
  tap('編成'); at('formation'); tap('ホーム'); tap('設定'); tap('ホーム');
  tap('仲間を探す'); at('rumor'); log('rumors '+g.state.rumors.map(r=>r.idkId+':'+r.cred+':'+r.truth).join(' '));
  tap('噂0'); at('detail'); tap('出発'); frames(5); tap('スキップ'); tap('場所0'); tap('場所2'); tap('場所4'); at('site'); tap('先へ進む');
  for(let i=0;i<4;i++){ frames(30); if(ui.labels().includes('スキップ')) tap('スキップ'); } frames(30); at('encounter');
  tap('戦う'); frames(3); at('battleTip'); log('最初の戦闘の説明 '+(g.scene.tip===0)); for(let i=0;i<5;i++) tap('dialog'); log('説明のあと '+(g.scene.tip===null && g.state.battleTip)); at('battle0');
  const play=(id)=>{ const sc=g.scene,b=sc.battle,s={}; let n=0; const mid=+(q.get('mid')||25);
    while(!b.result && b.time<480){ sc.update(1/30); if(n++%6===0) SCENARIOS[id].play(b,s); if(n%900===0) frames(1); if(stop==='battle-'+id && b.time>mid) at('battle-'+id); }
    frames(40); return b; };
  let b=play('zashiki'); log('zashiki(Lv1) '+b.result+' befriend '+b.befriend+' '+b.rules.map(r=>r.status).join()+' t='+Math.round(b.time));
  tap('結果を見る'); at('result'); tap('ホームへ'); at('home2');
  log('owned '+Object.keys(g.state.idk).join()+' orbs '+g.state.orbs);
  // 残りの腕試しを、育てた状態で直接はじめる
  const st=g.state;
  const rumorOf=(id,truth='real')=>({idkId:id,truth,cred:3,danger:1,orbs:100,text:TRIALS[id].rumor,time:null,chapter:1});
  // 手順（tools/sim.mjs の SCENARIOS）と同じ条件にそろえる: 適正レベル+2、形態はレベルなり、朧車はその章までに上げられる段階の半分。昼と夜で相手が変わる腕試し（二宮金次郎像）は、夜のぶんも遊ぶ
  let joined=0, total=0;
  for(const key of Object.keys(SCENARIOS)){
    const sc0=SCENARIOS[key]; const id=sc0.trial||key;
    globalThis.__hour = sc0.night ? 0 : 12; // 端末の時刻に左右されないよう、昼（12時）か夜（0時）に決める
    const lv=TRIALS[id].level+2;
    for(const y of sc0.ids) st.idk[y]={count:1,level:lv,form:formAt(lv)};
    st.party=sc0.ids.slice(0,5); st.loadout=sc0.items.slice(0,3);
    Object.assign(st.items,{candy:9,pomade:9,flashlight:9,sonic:9,camera:9,sake:9,decoy:9,bone_meat:9,cucumber:9,aburaage:9,sasa_dango:9}); // 道具は毎回そろえ直す（使うと減るので）
    st.car=Object.fromEntries(CONFIG.carUp.items.map((it)=>[it.id,Math.round(carCap(chapterAt(lv))*0.5)]));
    st.zukan[id]={seen:true,rules:[true,true,true],wins:0,befriended:0};
    g.go('battle',{mode:'trial',rumor:rumorOf(id),bossId:id}); frames(3);
    if(id==='kuchisake') at('choice');
    b=play(key); total++; if(b.befriend) joined++;
    log(key.padEnd(10)+' Lv'+lv+' '+b.result+' befriend '+b.befriend+' '+b.rules.map(r=>r.status).join()+' t='+Math.round(b.time));
    tap('結果を見る'); if(stop==='result-'+key) at('result-'+key); tap('ホームへ');
  }
  globalThis.__hour = 12;
  log('腕試し 仲間化 '+joined+'/'+total);
  // ガセ（何も出ない）と、人間の待ち伏せ
  g.go('investigate',{rumor:rumorOf('zashiki','nothing')}); frames(5); tap('スキップ'); tap('場所0'); tap('場所1'); tap('場所2'); tap('先へ進む');
  for(let i=0;i<8 && !ui.labels().includes('帰る');i++){ frames(50); if(ui.labels().includes('スキップ')) tap('スキップ'); }
  frames(60); tap('帰る'); at('gase'); tap('ホームへ');
  g.go('investigate',{rumor:rumorOf('zashiki','ambush')}); frames(5); tap('スキップ'); tap('先へ進む');
  for(let i=0;i<4;i++){ frames(30); if(ui.labels().includes('スキップ')) tap('スキップ'); } frames(40); at('ambush');
  tap('戦う'); frames(3); { const sc=g.scene,bb=sc.battle; let n=0; while(!bb.result && bb.time<480){ sc.update(1/30); if(n++%6===0) for(const p of bb.party) bb.deploy(p.id); } frames(40); log('ambush '+bb.mode+' '+bb.result); }
  tap('結果を見る'); at('ambushResult'); tap('ホームへ');
  log('owned '+Object.entries(st.idk).map(([k,v])=>k+'x'+v.count).join(' ')+' humans '+JSON.stringify(st.humans)+' ev '+JSON.stringify(st.evidence));
}
