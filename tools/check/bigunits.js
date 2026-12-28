// 戦闘中のキャラの大きさ（data/config.js の battleView）: 味方10体と敵10体が入り乱れた場面を出す。見た目だけで、計算は変えない。
// 画像: tools/shot.sh <出力先> bigunits.js melee "&quiet=1" 1280,720（スマホは 844,390）。&stage=5-5 でボス戦、&trial=kappa で腕試し
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { CONFIG } from '../../data/config.js';
import { unitDef } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  const party=['jinmenken','kappa','bigfoot','kuchisake','zashiki']; for(const id of ['zashiki','ittan','bigfoot','kuchisake','hanako','jinmenken','kappa']) st.idk[id]={count:1,level:32,form:id==='bigfoot'?4:id==='kappa'?3:2}; st.car={regen:6,cap:6,body:6}; /* 追加仕様08: 朧車は項目ごとの強化 */ st.party=party;
  for(let i=0;i<40;i++){ frames(1); await new Promise(r=>setTimeout(r,10)); }
  if(q.get('trial')) g.go('battle',{mode:'trial',bossId:q.get('trial')}); else g.go('battle',{mode:'invasion',stageId:q.get('stage')||'3-3'});
  const s=g.scene, bb=s.battle; frames(3);
  const defs=party.map(id=>unitDef(st,id)); const enemies=['murabito','heishi','kidotai','robo','ryoken','kagakusha','ryoshi','kisha','heishi','murabito'];
  for(let i=0;i<10;i++){ const u=bb.makeUnit('ally',defs[i%5],{defId:defs[i%5].id}); u.x=430+((i*53)%230); u.hp=u.maxHp=u.maxHp*8; bb.units.push(u); }
  for(let i=0;i<10;i++){ const e=bb.makeEnemy(ENEMY_BY_ID[enemies[i]]); e.x=640+((i*47)%250); e.hp=e.maxHp=e.maxHp*60; bb.units.push(e); }
  for(let i=0;i<70;i++) s.update(1/60);
  const al=bb.units.filter(u=>u.alive&&u.side==='ally').length, en=bb.units.filter(u=>u.alive&&u.side==='enemy').length;
  log('場: 味方 '+al+'体 / 敵 '+en+'体　倍率 '+CONFIG.battleView.unitScale+'（拠点 '+CONFIG.battleView.baseScale+'）');
  // いちばん高い頭の位置が、上の表示（58点までの帯と、その下の印）に重ならないか
  let top=999; for(const u of bb.units){ if(!u.alive) continue; const big=u.isBoss?1.25:1; const h=(u.radius+u.radius*big*(u.form>=3?CONFIG.growth.form3Scale:1)+12+(u.flying?CONFIG.flyHeight+6:0))*CONFIG.battleView.unitScale; top=Math.min(top,CONFIG.lane.groundY+CONFIG.battleView.rowTop-h); }
  log('いちばん高い頭（体力の棒をふくむ）の高さ y='+Math.round(top)+'（上の帯は y=58 まで）'); if(top<96) throw new Error('頭が上の表示に重なる');
  frames(1); at('melee');
}
