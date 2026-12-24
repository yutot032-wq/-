// 戦闘の手触りの重さ: IDK100体が入り乱れたとき（味方50・敵50を場に置いて殴り合わせる）の、1コマあたりの時間。画質ふつうと「軽い」。
// 使い方: tools/perf.sh feelperf.js（実時間で測る）
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { unitDef } from '../../js/state.js';
export default async function({g,ui,frames,tap,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; const q=new URLSearchParams(location.search); const at=()=>{};
  for(const id of ['zashiki','ittan','bigfoot','kuchisake','hanako']) st.idk[id]={count:1,level:12,form:2}; st.idk.jinmenken.level=12; st.idk.kappa.level=12; st.carLevel=3;
  for(let i=0;i<60;i++){ frames(1); await new Promise(r=>setTimeout(r,10)); } // 絵が読みこまれるのを待つ
  // 8. 重さ: IDK100体が入り乱れる（味方50・敵50を場に置いて、殴り合わせる）
  const melee=(quality)=>{ st.settings.quality3d=quality; st.party=['jinmenken','kappa','bigfoot','kuchisake','zashiki']; g.go('battle',{mode:'invasion',stageId:'3-3'}); const s=g.scene, bb=s.battle;
    const fill=()=>{ const defs=st.party.map(id=>unitDef(st,id)); while(bb.units.filter(u=>u.side==='ally').length<50){ const u=bb.makeUnit('ally',defs[bb.units.length%5],{defId:defs[bb.units.length%5].id}); u.x=300+Math.random()*320; u.hp=u.maxHp=u.maxHp*6; bb.units.push(u); }
      while(bb.units.filter(u=>u.side==='enemy').length<50){ const e=bb.makeEnemy(ENEMY_BY_ID[['murabito','heishi','kidotai','robo','ryoken'][bb.units.length%5]]); e.x=660+Math.random()*320; bb.units.push(e); } };
    fill(); for(let i=0;i<90;i++){ s.update(1/60); fill(); }
    let parts=0,nums=0; const n=240; const t0=performance.now(); for(let i=0;i<n;i++){ fill(); g.step(1/60); parts=Math.max(parts,s.parts.length); nums=Math.max(nums,s.nums.length); } const ms=(performance.now()-t0)/n;
    const t1=performance.now(); s.paused=true; for(let i=0;i<120;i++) g.step(1/60); const draw=(performance.now()-t1)/120; s.paused=false;
    return {ms,draw,parts,nums,units:bb.units.length,s}; };
  const a=melee('normal'); frames(1); if(q.get('stop')==='melee'){ at('melee'); }
  log('重さ（100体の乱戦・画質ふつう）: 1コマ '+a.ms.toFixed(2)+' ms（うち描くだけ '+a.draw.toFixed(2)+' ms）場のユニット '+a.units+' 粒 最大'+a.parts+'（上限140）数字 最大'+a.nums+'（上限26）');
  a.s.retreat(); frames(2); const l=melee('light');
  log('重さ（100体の乱戦・画質「軽い」）: 1コマ '+l.ms.toFixed(2)+' ms（うち描くだけ '+l.draw.toFixed(2)+' ms）粒 最大'+l.parts+'（上限40）数字 最大'+l.nums+'（上限10）');
  log('目安: 1コマ16.7ms以下なら毎秒60コマ。この計測は画面なしのブラウザ（GPUなし）なので、実機より遅く出る');
  st.settings.quality3d='normal'; l.s.retreat(); frames(2);
}
