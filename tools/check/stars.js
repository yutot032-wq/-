// 腕試しの星（★1〜3）と、結果画面の「もうすこし」の確認。
// 使い方: tools/check.sh stars.js
import { SCENARIOS, carAt, formAt } from '../sim.mjs';
import { TRIALS } from '../../data/trials.js';
import { TRIAL_PAR } from '../../data/trialPar.js';
import { IDKS } from '../../data/idk.js';
import { trialStars } from '../../js/state.js';
import { nearGoal } from '../../js/progress.js';
import { levelCost, CONFIG } from '../../data/config.js';
export default async function({g,ui,frames,tap,at,log,stop}){
  const ok=(name,c)=>{ log((c?'OK ':'NG ')+name); if(!c) throw new Error(name); };
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true;
  ok('目安の時間が全員ぶんある', IDKS.every(y=>TRIAL_PAR[y.id]>0) && Object.keys(TRIALS).every(id=>TRIAL_PAR[id]>0));
  const rumorOf=(id)=>({idkId:id,truth:'real',cred:3,danger:1,orbs:100,text:TRIALS[id].rumor,time:null,chapter:1});
  const play=(id,keep=true)=>{ const sc=g.scene,b=sc.battle,s={}; let n=0;
    while(!b.result && b.time<480){ sc.update(1/30); if(n++%6===0){ if(keep) SCENARIOS[id].play(b,s); } if(n%900===0) frames(1); }
    frames(40); return b; };
  Object.assign(st.items,{candy:9}); st.loadout=['candy'];
  // 目安の時間（data/trialPar.js）は「適正レベル+2・その章の半分まで強化した朧車」で測ってある（tools/sim.mjs の run）。同じ育ち具合にそろえる（追加仕様08: 強さの合わせ直し・朧車は項目ごとの強化）
  { const lv=TRIALS.zashiki.level+2; st.party=SCENARIOS.zashiki.ids.filter(id=>st.idk[id]); for(const id of st.party){ st.idk[id].level=lv; st.idk[id].form=formAt(lv); } st.car={...carAt(lv).levels}; log('そろえた育ち具合: Lv'+lv+' 編成 '+st.party.join(',')+' 朧車 '+JSON.stringify(st.car)); }
  ok('はじめは星なし', trialStars(st,'zashiki')===0);
  g.go('battle',{mode:'trial',rumor:rumorOf('zashiki'),bossId:'zashiki'}); frames(3);
  let b=play('zashiki'); tap('結果を見る'); frames(2);
  const s=g.scene.s; log('結果 '+JSON.stringify({win:s.win,joined:s.joined,stars:s.stars,before:s.starsBefore,time:Math.round(s.time),par:s.par,best:s.best,newBest:s.newBest}));
  ok('3つ守って目安の時間のうちに勝つと★3', s.joined && s.time<=s.par && s.stars===3 && trialStars(st,'zashiki')===3 && st.zukan.zashiki.best>0);
  ui.tapLabel('めくる'); frames(3);
  log('もうすこし: '+(g.scene.near?g.scene.near.text:'なし'));
  ok('結果画面に「もうすこし」が出る', !!g.scene.near);
  at('near');
  // 記録がおそいと★2。古いセーブ（best が無い）も★2
  st.zukan.zashiki.best=999; ok('おそい記録は★2', trialStars(st,'zashiki')===2);
  delete st.zukan.zashiki.best; ok('古いセーブ（記録なし）は★2', trialStars(st,'zashiki')===2);
  st.zukan.zashiki.befriended=0; ok('勝っただけは★1', trialStars(st,'zashiki')===1);
  st.zukan.zashiki.befriended=1;
  // おそく勝ったあとの案内
  const g1=nearGoal(st,{kind:'trial',win:true,joined:true,stars:2,bossId:'zashiki',time:40,par:30,rules:[]}); log('おそい勝ち → '+g1.text); ok('おそい勝ちは、★3までの秒数を出す', g1.text.includes('あと10秒'));
  // 進化できるときは、それがいちばん
  const id=st.party[0]; st.idk[id].level=CONFIG.growth.form2Level; st.idk[id].form=1;
  const g2=nearGoal(st,{kind:'invasion',win:true}); log('進化できる → '+g2.text); ok('進化できるときは育成へ', g2.scene==='training' && g2.args.focus===id);
  st.idk[id].form=2; st.orbs=levelCost(st.idk[id].level)+5;
  const g3=nearGoal(st,{kind:'invasion',win:true}); log('霊玉が足りる → '+g3.text); ok('レベルを上げられる', g3.scene==='training');
  st.orbs=levelCost(st.idk[id].level)-7; for(const p of st.party) if(p!==id){ st.idk[p].level=40; st.idk[p].form=2; }
  const g4=nearGoal(st,{kind:'invasion',win:true}); log('霊玉が少し足りない → '+g4.text); ok('あと霊玉7と出る', g4.text.includes('あと霊玉7'));
  g.go('training',{focus:id}); frames(2); ok('育成は、その仲間を開く', g.scene.focus===id);
  g.go('result',g.scene.game? {kind:'invasion',win:true,stageName:'確認',orbs:10,first:false}:{}); frames(2); ui.tapLabel('めくる'); frames(2);
  ok('侵攻の結果にも出る', !!g.scene.near && ui.labels().includes('ホームへ')); at('near2');
  g.go('zukan'); frames(3); at('zukan'); g.go('zukan'); frames(2); g.scene.open='zashiki'; frames(2); at('zukan2');
  log('done');
}
