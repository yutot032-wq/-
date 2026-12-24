// 戦闘の手触り（見た目だけの演出）: 出撃・命中・撃破・一瞬の停止・霊玉の粒・揺れ・霊力のボタン・決着・ルールの印。
// 画像: tools/shot.sh <出力先> feel.js <止める場所> "&quiet=1"（deploy / hit / kill / slow / fall / winmarks / crack）
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { unitDef } from '../../js/state.js';
import { autoPlay } from '../sim.mjs';
export default async function({g,ui,frames,tap,at,log,q}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  for(const id of ['zashiki','ittan','bigfoot','kuchisake','hanako']) st.idk[id]={count:1,level:12,form:2}; st.idk.jinmenken.level=12; st.idk.kappa.level=12;
  st.party=['jinmenken','kappa','bigfoot','kuchisake','zashiki']; st.carLevel=3;
  const run=(sc,cond,max=4000)=>{ let n=0; while(!cond()&&n<max){ sc.update(1/60); if(n%12===0&&!sc.battle.result) autoPlay(sc.battle); n++; } frames(1); return n<max; };
  // 1. 出撃: ボタンが沈み、縮んでから伸びて飛び出す
  g.go('battle',{mode:'invasion',stageId:'1-3'}); frames(2); let sc=g.scene, b=sc.battle;
  for(let i=0;i<120;i++) sc.update(1/60); tap('出撃:kappa'); log('出撃: ボタンが沈む '+(sc.slotPress.kappa>0)+' / 出たばかりの仲間 '+b.units.filter(u=>u.side==='ally'&&u.age<0.3).length+'体'); for(let i=0;i<5;i++) sc.update(1/60); frames(1); at('deploy');
  // 2. 命中: 白く光り、数字が飛ぶ
  log('命中: '+run(sc,()=>sc.nums.length>=2&&b.units.some(u=>u.hitFlash>0.12))+' 飛んでいる数字 '+sc.nums.length+' 白く光っている '+b.units.filter(u=>u.hitFlash>0).length+'体'); at('hit');
  // 3. 撃破: 一瞬止まり、霊玉の粒が飛び散って所持数へ吸い込まれ、数字が跳ねる
  let stops=0, lastFreeze=0, maxParts=0, pops=0, t=0, stopT=[]; const orbs0=st.orbs;
  for(let i=0;i<60*40&&!b.result;i++){ const f0=sc.freeze; sc.update(1/60); if(i%12===0) autoPlay(b); if(sc.freeze>0&&f0<=0){ stops++; stopT.push(i/60); } maxParts=Math.max(maxParts,sc.parts.length); if(sc.orbPop>0.2) pops++; if(q.get('stop')==='kill'&&sc.parts.filter(p=>p.kind==='orb').length>=4){ frames(1); at('kill'); } }
  const gaps=stopT.slice(1).map((x,i)=>x-stopT[i]);
  log('撃破: 倒した数 '+b.kills+' 一瞬の停止 '+stops+'回（いちばん短い間隔 '+(gaps.length?Math.min(...gaps).toFixed(2):'-')+'秒。上限は0.35秒に1回）粒のいちばん多いとき '+maxParts+' 所持数が跳ねた '+(pops>0)+' 戦闘中に霊玉は増えない '+(st.orbs===orbs0));
  // 倍速のときは、止まる時間が短い
  sc.speed=3; sc.freezeGap=0; b.fx.push({k:'kill',x:600,r:20,side:'enemy'}); sc.feel(0); log('3倍速のときの停止 '+sc.freeze.toFixed(3)+'秒（等速は0.050秒）'); sc.speed=1; sc.freeze=0;
  // 4. 揺れ: 大型の攻撃・ボスの登場・砦が落ちる瞬間だけ。設定でなしにできる
  sc.shake=0; b.fx.push({k:'dmg',x:600,r:20,n:10,side:'enemy'}); sc.feel(0); const s1=sc.shake; b.fx.push({k:'dmg',x:600,r:20,n:10,side:'enemy',heavy:true}); sc.feel(0);
  log('揺れ: ふつうの攻撃 '+s1+' 大型の攻撃 '+sc.shake+' / 設定「画面の揺れ」 '+(st.settings.shake!==false?'あり':'なし')+'（なしのとき、戦場は動かない: '+(()=>{ sc.shakeOn=false; const ok=!(sc.shakeOn&&sc.shake>0.4); sc.shakeOn=true; return ok; })()+'）');
  // 5. 霊力: 出撃できる額がたまった瞬間に跳ねる。満タンで脈打つ
  b.energy=0; frames(2); b.energy=b.energyCap; frames(1); log('霊力: たまった瞬間に跳ねるボタン '+Object.values(sc.slotPop).filter(v=>v>0).length+'個');
  // 6. 決着: ゆっくり → 崩れる → 仲間が跳ねる
  b.nest.hp=1; b.damage(b.nest,5,b.units.find(u=>u.side==='ally')||b.car); const e0=b.effects.length; sc.update(1/60); frames(1);
  log('決着: 結果 '+b.result+' ゆっくりの間 '+(sc.endT<0.5)+' すぐには結果を出さない '+!ui.labels().includes('結果を見る')); for(let i=0;i<12;i++) sc.update(1/60); frames(1); at('slow');
  for(let i=0;i<30;i++) sc.update(1/60); frames(1); log('崩れる: '+sc.fell+' 揺れ '+(sc.shake>0)+' がれき '+sc.parts.filter(p=>p.kind==='bit').length); at('fall');
  tap('結果を見る'); frames(2); tap('ホームへ'); frames(2);
  // 7. 腕試し: 破った瞬間に印が割れる／3つ守って勝つと、印が順に光る
  g.go('battle',{mode:'trial',rumor:{idkId:'zashiki',orbs:90,truth:'real'},bossId:'zashiki'}); frames(3); sc=g.scene; b=sc.battle; sc.known=[true,true,true]; frames(2);
  b.deploy('bigfoot'); b.energy=999; b.deploy('bigfoot'); frames(1); sc.update(1/60); frames(1); log('ルール: 禁じ手を破る → '+b.rules.map(r=>r.status).join()+' 印が割れている '+sc.ruleFx.some(r=>r&&r.crack>0)); for(let i=0;i<8;i++) sc.update(1/60); frames(1); at('crack');
  sc.retreat(); frames(2);
  g.go('battle',{mode:'trial',rumor:{idkId:'zashiki',orbs:90,truth:'real'},bossId:'zashiki'}); frames(3); sc=g.scene; b=sc.battle; sc.known=[true,true,true];
  for(const r of b.rules) r.status='ok'; b.result='win'; b.befriend=true; for(let i=0;i<60*2.3;i++) sc.update(1/60); frames(1); log('3つ守って勝つ: 順に光った印 '+(sc.ruleLit||[]).filter(Boolean).length+' まだ結果は押せない '+!ui.labels().includes('結果を見る')); at('winmarks');
  for(let i=0;i<60*1.2;i++) sc.update(1/60); frames(1); log('光り終わると押せる '+ui.labels().includes('結果を見る')); sc.retreat(); frames(2);
  // 重さ（IDK100体の乱戦）は、実時間で測る tools/perf.sh feelperf.js で見る
}
