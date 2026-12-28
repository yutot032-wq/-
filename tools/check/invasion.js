// 段階D: 侵攻。5章25ステージとボス、紙芝居、結末、深夜の侵攻まで通しで遊ぶ。
import { STAGES } from '../../data/stages.js';
import { autoPlay, carAt } from '../sim.mjs';
import { IDKS } from '../../data/idk.js';
import { townSize } from '../../js/townLogic.js';
import { currentChapter, allCleared } from '../../js/progress.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; log('town '+townSize(st)+' chapter '+currentChapter(st));
  tap('人間を攻める'); frames(3); at('chStory'); log('scene '+g.scene.constructor.name+' '+g.scene.id);
  while(g.scene.constructor.name==='StoryScene') tap('次へ'); frames(3); at('map'); // 1回目のタップで残りの行が出て、2回目で次へ
  const auto=(sc)=>{ const b=sc.battle; let n=0; while(!b.result && b.time<480){ sc.update(1/30); if(n++%6===0){ autoPlay(b); for(const it of b.items) b.useItem(it.id); } if(n%900===0) frames(1); if(stop==='battle-'+sc.stage.id && b.time>+(q.get('mid')||40)) at('battle-'+sc.stage.id); } frames(40); return b; };
  for(const s of STAGES){
    // 育てた仲間を用意（その章までに出会える仲間、ステージの目安+4レベル）
    const lv=s.level+4; for(const y of IDKS) if(y.rumorChapter<=s.chapter) st.idk[y.id]={count:1,level:lv,form:lv>=10?2:1};
    st.party=Object.keys(st.idk).sort((a,b)=>IDKS.find(y=>y.id===b).cost-IDKS.find(y=>y.id===a).cost).slice(0,4).concat(['kappa']).filter((v,i,a)=>a.indexOf(v)===i).slice(0,5);
    st.car={...carAt(lv).levels}; /* 朧車は、その章で上げられる段階の半分まで強化してある（追加仕様08: 項目ごとの強化。検証の道具と同じ育ち具合） */ st.items={camera:9,bone_meat:9,decoy:9}; st.loadout=['camera','bone_meat','decoy'];
    if(g.scene.constructor.name!=='MapScene'){ g.go('map'); frames(3); if(g.scene.constructor.name==='StoryScene'){ if(stop==='story-ch'+s.chapter) at('story-ch'+s.chapter); tap('とばす'); frames(2);} }
    tap('章'+s.chapter); tap('ステージ'+s.id); if(s.id==='2-3') at('detail'); tap('出撃'); frames(3);
    let b=auto(g.scene), tries=1;
    while(b.result!=='win' && tries<4){ tap('結果を見る'); tap('ホームへ'); for(const id of st.party) st.idk[id].level+=4; g.go('map'); frames(2); tap('章'+s.chapter); tap('ステージ'+s.id); tap('出撃'); frames(3); b=auto(g.scene); tries++; }
    tap('結果を見る'); if(stop==='result-'+s.id) at('result-'+s.id);
    const size=townSize(st);
    tap('ホームへ'); frames(2);
    let extra='';
    while(g.scene.constructor.name==='StoryScene'){ extra+=' ['+g.scene.id+']'; if(stop==='story-'+g.scene.id) at('story-'+g.scene.id); tap('とばす'); frames(2); }
    log(`${s.id} ${b.result} ${Math.round(b.time)}秒 挑戦${tries}回 土地${size} 霊玉${st.orbs}${extra}`);
  }
  log('allCleared '+allCleared(st)+' town '+townSize(st)+' humans '+Object.keys(st.humans).length+' rumors '+st.rumors.map(r=>r.idkId).join());
  frames(3); at('homeEnd');
  // 深夜の侵攻
  tap('人間を攻める'); frames(2); tap('深夜切替'); frames(2); at('nightMap'); tap('章1'); tap('ステージ1-1');
  for(const id of st.party) st.idk[id].level=40;
  tap('出撃'); frames(3); const nb=auto(g.scene); log('night 1-1 (Lv'+g.scene.stage.level+') '+nb.result+' '+Math.round(nb.time)+'秒'); tap('結果を見る'); at('nightResult'); tap('ホームへ');
  log('night cleared '+JSON.stringify(st.invasion.night));
}
