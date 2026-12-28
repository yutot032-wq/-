// 戦闘の作り替え（追加仕様08 P4）: 何体でも出せる・場の上限・提灯・朧車の強化・戦場のカメラ・まとめ表示。
// 止める場所: start / crowd（味方40体・敵40体が入り乱れた所）/ all（全体を見る）
import { IDKS } from '../../data/idk.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { CONFIG } from '../../data/config.js';
import { carInfo, carStats, carUpgrade, carUpBlock, loadState, saveState } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,q,log}){
  const ok=(n,c)=>{ log((c?'OK ':'NG ')+n); if(!c) throw new Error(n); };
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true; st.orbs=1e6;
  // 朧車の強化: 古いセーブ（carLevel）の移し替え、章ごとの上限
  ok('強化0の朧車: 場の上限20・提灯0', carInfo(st).fieldMax===20 && carInfo(st).lanterns===0);
  ok('第1章のあいだは2段階まで', carUpgrade(st,'crew',1) && carUpgrade(st,'crew',1) && carUpBlock(st,'crew',1)==='chapter' && carInfo(st).fieldMax===24);
  { const old=JSON.parse(JSON.stringify(st)); delete old.car; old.carLevel=3; saveState(old); const s2=loadState(); ok('古いセーブの朧車は、新しい項目へ移る（弱くならない）', s2.car.regen===6 && s2.car.cap===6 && s2.car.body===6 && carInfo(s2).hp>=1700 && carInfo(s2).cap>=900); saveState(st); }
  // 朧車の画面: ホームから開けて、強化できる
  g.go('home'); frames(3); tap('朧車'); frames(3); ok('ホームから朧車の画面へ', g.scene.constructor.name==='CarScene');
  const r0=st.car.regen||0; tap('強化:regen'); ok('霊玉を払って1段階上がる', (st.car.regen||0)===r0+1);
  st.car=Object.fromEntries(CONFIG.carUp.items.map(it=>[it.id,7])); frames(3); at('car');
  for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:3};
  st.car=Object.fromEntries(CONFIG.carUp.items.map(it=>[it.id,10]));
  ok('強化を上げ切ると、場の上限40・提灯4', carInfo(st).fieldMax===40 && carInfo(st).lanterns===4);
  st.party=['kappa','jinmenken','hanako','bigfoot','tengu'];
  g.go('battle',{mode:'invasion',stageId:'3-3'}); frames(3);
  const s=g.scene,b=s.battle; b.spawnTimer=999;
  ok('提灯は4つ灯って始まる', b.lantern===4);
  const e0=b.energyCap; b.energy=9999; tap('提灯'); ok('提灯を灯すと上限が上がる', b.lantern===5 && b.energyCap>e0);
  at('start');
  // 同じ仲間を何体でも
  for(let i=0;i<8;i++){ b.energy=9999; b.cooldowns={}; b.deploy('kappa'); }
  ok('同じ仲間を8体出せる', b.allyCount('kappa')===8);
  for(let i=0;i<60;i++){ b.energy=9999; b.cooldowns={}; b.deploy(st.party[i%5]); }
  ok('場の上限で止まる（40体）', b.allyCount()===40 && b.deployBlock('kappa')==='full');
  const foe=(id,x)=>{ const e=b.makeEnemy(ENEMY_BY_ID[id]); e.x=x; b.units.push(e); };
  const kinds=['murabito','heishi','kidotai','ryoken','kisha','robo','kagakusha','ryoshi'];
  for(let i=0;i<40;i++) foe(kinds[i%kinds.length], 760+(i*37)%520);
  for(let i=0;i<Number(q.get('secs')||6)*30;i++){ b.spawnTimer=999; b.energy=9999; s.update(1/30); }
  for(let i=0;i<8;i++){ frames(1); await new Promise(r=>setTimeout(r,80)); }
  log(`味方 ${b.units.filter(u=>u.side==='ally'&&u.alive).length} 敵 ${b.units.filter(u=>u.side==='enemy'&&u.alive).length} カメラ ${Math.round(s.cam.cx)} ×${s.cam.zoom.toFixed(2)}`);
  at('crowd');
  tap('全体を見る'); for(let i=0;i<40;i++) frames(1); ok('全体を見ると、戦場ぜんぶが入る', Math.abs(s.cam.zoom-s.minZoom())<0.02); at('all');
  s.onDrag(-200); ok('ドラッグで動かすと、自分で動かす見方になる', s.cam.mode==='free');
  tap('前線を見る'); for(let i=0;i<60;i++) frames(1); ok('前線を見るに戻せる', s.cam.mode==='front' && s.cam.zoom>0.97);
  // 敵の側の上限
  b.spawnTimer=0; const n0=b.enemyCount(); for(let i=0;i<40;i++) foe('murabito',1400); b.spawnTimer=0; b.update(1/30); ok('敵がいっぱいのあいだは、新しい敵は出ない', b.enemyCount()===n0+40);
  log('done');
}
