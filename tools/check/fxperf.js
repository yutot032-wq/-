// 攻撃の演出の重さ（追加仕様08 P4-6・P5）: 味方40体（40種類を1体ずつ・第4形態）と敵40体が入り乱れ、攻撃の絵が出ている状態の、1コマあたりの時間。
// 使い方: tools/perf.sh fxperf.js（実時間で測る。画質ふつう・「軽い」、演出 ふつう・はで）
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { IDKS } from '../../data/idk.js';
import { unitDef } from '../../js/state.js';
import { fxStats } from '../../js/battleFx.js';
export default async function({g,ui,frames,tap,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:4};
  const kinds=['murabito','heishi','kidotai','robo','ryoken','kisha','kagakusha','ryoshi'];
  const melee=async(quality,fx,warm)=>{ st.settings.quality3d=quality; st.settings.fx=fx; st.party=['jinmenken','kappa','bigfoot','kuchisake','zashiki']; g.go('battle',{mode:'invasion',stageId:'3-3'}); const s=g.scene, bb=s.battle; bb.spawnTimer=1e9;
    const defs=IDKS.map(y=>unitDef(st,y.id));
    const fill=()=>{ bb.spawnTimer=1e9; let k=0; while(bb.units.filter(u=>u.side==='ally'&&u.alive).length<40&&k<80){ const d=defs[(bb.uid+k++)%40]; if(d.ability&&d.ability.hidden) continue; const u=bb.makeUnit('ally',d,{defId:d.id}); u.x=300+Math.random()*320; u.hp=u.maxHp=u.maxHp*8; bb.units.push(u); }
      while(bb.units.filter(u=>u.side==='enemy'&&u.alive).length<40){ const e=bb.makeEnemy(ENEMY_BY_ID[kinds[bb.uid%8]]); e.x=660+Math.random()*320; e.hp=e.maxHp=e.maxHp*8; bb.units.push(e); } bb.units=bb.units.filter(u=>u.alive); };
    fill(); for(let i=0;i<90;i++){ s.update(1/60); fill(); }
    if(warm) for(let i=0;i<80;i++){ g.step(1/60); await new Promise(r=>setTimeout(r,10)); } // 絵が読みこまれ、作り置きが済むのを待つ
    const off=new URLSearchParams(location.search).get('off')||''; if(off.includes('p')) globalThis.__noPose=true; if(off.includes('e')) s.drawEffects=()=>{}; if(off.includes('u')) s.drawUnits=()=>{}; if(off.includes('f')) s.drawFeel=()=>{}; if(off.includes('b')) bb.update=()=>{}; // 内訳を見るとき: &off=e（演出を描かない）u（キャラを描かない）f（粒と数字を描かない）b（戦闘を進めない）
    const d0=fxStats.draws; let eff=0,worst=0; const n=300; const t0=performance.now(); for(let i=0;i<n;i++){ fill(); const a=performance.now(); g.step(1/60); worst=Math.max(worst,performance.now()-a); eff+=bb.effects.length; } const ms=(performance.now()-t0)/n;
    const res={ms,worst,eff:eff/n,draws:(fxStats.draws-d0)/n,units:bb.units.length};
    s.retreat(); frames(2); return res; };
  await melee('normal','normal',true);
  for(const [qy,fx] of [['normal','normal'],['normal','rich'],['normal','calm'],['light','normal']]){
    const a=await melee(qy,fx,false);
    log('重さ（味方40・敵40・攻撃の絵あり）画質 '+(qy==='light'?'軽い':'ふつう')+'・演出 '+fx+': 1コマ '+a.ms.toFixed(2)+' ms（いちばん長いコマ '+a.worst.toFixed(1)+' ms）出ている演出 平均'+a.eff.toFixed(1)+'個・うち攻撃の絵 '+a.draws.toFixed(1)+'個/コマ ユニット '+a.units);
  }
  log('目安: 1コマ16.7ms以下なら毎秒60コマ。この計測は画面なしのブラウザ（GPUなし）なので、実機より遅く出る');
  st.settings.quality3d='normal'; st.settings.fx='normal';
}
