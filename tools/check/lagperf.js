// 携帯で「たまに重くなる」原因の計測: 第4形態だらけの戦闘の1コマ、はじめて出るキャラの1コマ目、保存の時間。
// 使い方: tools/perf.sh lagperf.js
import { IDKS } from '../../data/idk.js';
import { STAGES } from '../../data/stages.js';
export default async function({g,ui,frames,tap,log}){
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=1e6;
  for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:4};
  for(const s of STAGES) st.invasion.cleared[s.id]=true;
  const stat=(label,n,fn)=>{ let max=0,sum=0,sp=[]; for(let i=0;i<n;i++){ const t0=performance.now(); fn(); const d=performance.now()-t0; sum+=d; if(d>max) max=d; if(d>8) sp.push(i+':'+d.toFixed(0)); } log(label.padEnd(26,'　')+'平均 '+(sum/n).toFixed(2)+' ms　最大 '+max.toFixed(1)+' ms　8ms超 '+sp.join(' ')); };
  if(new URLSearchParams(location.search).get('noblur')||window.__noblur){ Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{set(){},get(){return 0}}); log('（ぼかし無し）'); }
  const step=()=>g.step(1/60);
  { let max=0,sum=0; for(let i=0;i<20;i++){ const t0=performance.now(); g.save(); const d=performance.now()-t0; sum+=d; max=Math.max(max,d);} log('保存1回'.padEnd(26,'　')+'平均 '+(sum/20).toFixed(2)+' ms　最大 '+max.toFixed(1)+' ms'); }
  st.party=['jinmenken','kappa','zashiki','hanako','bigfoot','doppel','happy','kyubi'].slice(0,8);
  g.go('battle',{mode:'invasion',stageId:'5-4'}); const b=g.scene.battle;
  for(let i=0;i<10;i++){ step(); await wait(60); }
  // はじめて出るキャラの1コマ目（絵の作り置きが走る）
  b.energy=99999; const ids=b.deck?b.deck.map(d=>d.id):st.party;
  let worst=0, worstId='';
  for(const id of st.party){ b.energy=99999; try{ b.deploy(id); }catch(e){ log('deploy? '+e.message); } const t0=performance.now(); step(); const d=performance.now()-t0; if(d>worst){worst=d;worstId=id;} await wait(30); }
  log('はじめて出した1コマ目'.padEnd(26,'　')+'最大 '+worst.toFixed(1)+' ms（'+worstId+'）');
  for(let k=0;k<3;k++) for(const id of st.party){ b.energy=99999; b.cool&&(b.cool={}); try{ b.deploy(id); }catch(e){} }
  for(let i=0;i<60;i++){ g.scene.update(1/30); }
  log('戦闘中のユニット '+b.units.length+'（味方 '+b.units.filter(u=>u.side==='ally'&&u.alive).length+'）');
  g.scene.paused=true; for(let i=0;i<10;i++){ step(); await wait(30); }
  stat('戦闘（第4形態・描画）',200,step); g.scene.paused=false;
  g.go('formation'); for(let i=0;i<10;i++){ step(); await wait(60); } stat('編成（全員第4形態）',200,step);
  g.go('training'); for(let i=0;i<10;i++){ step(); await wait(60); } stat('育成（全員第4形態）',200,step);
}
