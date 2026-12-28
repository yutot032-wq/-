// 敵を倒すと霊力がもらえる: 量は敵ごと（data/enemies.js の soul）、ボスは対象外、霊力の上限は超えない、「霊力増加」は掛けない、1回の戦闘の合計に上限、演出（＋数字と粒）。
// 画像: tools/shot.sh <出力先> killenergy.js soul "&quiet=1"
import { ENEMY_BY_ID, HUMANS, MINIONS } from '../../data/enemies.js';
import { CONFIG } from '../../data/config.js';
import { HOWTO } from '../../data/text.js';
import { unitDef } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  for(const id of ['zashiki','bigfoot','kuchisake','jinmenken','kappa']) st.idk[id]={count:1,level:20,form:2}; st.car={regen:6,cap:6,body:6}; /* 朧車（前の作りの3段階にあたる。追加仕様08: 項目ごとの強化） */ st.party=['jinmenken','kappa','bigfoot','kuchisake','zashiki'];
  // 0. データ: ボス以外の敵はみな soul を持ち、ボスは持たない
  const all=[...Object.values(MINIONS),...HUMANS]; const noSoul=all.filter(e=>!e.boss&&!e.soul).map(e=>e.name), bossSoul=all.filter(e=>e.boss&&e.soul).map(e=>e.name);
  log('もらえる量: '+all.filter(e=>e.soul).map(e=>e.name+e.soul).join(' ')); if(noSoul.length||bossSoul.length) throw new Error('soul の抜け: '+noSoul+' / ボス: '+bossSoul);
  const start=(args)=>{ g.go('battle',args); frames(2); return g.scene; };
  const kill=(bb,u)=>{ const e0=bb.energy; u.hp=1; bb.damage?bb.damage(u,9999,null):null; return bb.energy-e0; };
  let s=start({mode:'invasion',stageId:'2-3'}), bb=s.battle;
  const hurt=(u)=>{ const f=['dealDamage','damage','hurt','applyDamage'].find(k=>typeof bb[k]==='function'); if(!f) throw new Error('ダメージの関数が見つからない'); const e0=bb.energy; bb[f](u,1e9,{rangeKey:'far',side:'none'}); return Math.round((bb.energy-e0)*100)/100; };
  const spawn=(id,extra={})=>{ const e=bb.makeEnemy(ENEMY_BY_ID[id],extra); e.x=700; bb.units.push(e); return e; };
  // 1. 倒すと、その場でもらえる（敵ごとの量）
  bb.energy=100; const got=['murabito','kidotai','heishi','robo'].map(id=>id+'+'+hurt(spawn(id))); log('倒す: '+got.join(' ')+' → 霊力 '+bb.energy); if(bb.energy!==100+6+20+25+50) throw new Error('量がちがう');
  // 2. 霊力増加（座敷わらし）がいても、倒してもらう分には掛からない
  const z=bb.makeUnit('ally',unitDef(st,'zashiki'),{defId:'zashiki'}); z.x=300; bb.units.push(z); const mul=bb.regenMul; const g2=hurt(spawn('heishi')); log('霊力増加 ×'+mul+' の間に兵士を倒す: +'+g2); if(!(mul>1)||g2!==25) throw new Error('霊力増加が掛かっている');
  // 3. 霊力の上限は超えない
  bb.energy=bb.energyCap-10; const g3=hurt(spawn('robo')); log('上限まであと10で捕獲ロボ（50）を倒す: +'+g3+' → '+bb.energy+' / '+bb.energyCap); if(g3!==10||bb.energy>bb.energyCap) throw new Error('上限を超えた');
  // 4. 1回の戦闘の合計に上限（湧く敵で稼ぎ続けられない）
  bb.energy=0; let n=0; while(bb.killEnergy<CONFIG.killEnergy.capPerBattle&&n<500){ bb.energy=0; hurt(spawn('robo')); n++; } bb.energy=0; const g4=hurt(spawn('robo')); log('合計の上限 '+CONFIG.killEnergy.capPerBattle+': '+n+'体めで届き、そのあとは +'+g4+'（合計 '+bb.killEnergy+'）'); if(g4!==0||bb.killEnergy!==CONFIG.killEnergy.capPerBattle) throw new Error('合計の上限');
  s.retreat(); frames(3);
  // 5. ボスは対象外（侵攻のボス・腕試しの相手）。腕試しの手下はもらえる
  s=start({mode:'invasion',stageId:'1-5'}); bb=s.battle; for(let i=0;i<400&&!bb.boss;i++) bb.update(1/8); bb.energy=0; const kb=bb.killEnergy; const gb=hurt(bb.boss); log('侵攻のボス（'+bb.boss.name+'）を倒す: +'+gb+'（合計の増え '+(bb.killEnergy-kb)+'）'); if(bb.killEnergy!==kb) throw new Error('ボスでもらえた'); frames(2); if(g.scene===s) s.retreat(); frames(3);
  g.go('home'); frames(2); s=start({mode:'trial',bossId:'kappa'}); bb=s.battle; bb.energy=0; const gm=hurt(spawn('kage_mid')); log('腕試しの手下（影）を倒す: +'+gm); if(gm!==18) throw new Error('手下'); for(let i=0;i<600&&!bb.boss;i++) bb.update(1/8); const k2=bb.killEnergy; bb.energy=0; hurt(bb.boss); log('腕試しの相手（'+bb.boss.name+'）を倒す: 合計の増え '+(bb.killEnergy-k2)+' 決着 '+bb.result); if(bb.killEnergy!==k2) throw new Error('腕試しの相手でもらえた');
  g.go('home'); frames(2); // （うわさ無しで始めた腕試しなので、結果の画面へは進めない）
  // 6. 演出: 倒した場所から「＋」の数字と、霊力の表示へ飛ぶ粒
  s=start({mode:'invasion',stageId:'2-3'}); bb=s.battle; for(const [id,x] of [['robo',760],['heishi',620],['murabito',500]]){ const e=spawn(id); e.x=x; hurt(e); } s.update(1/60); const nums=s.nums.filter(n=>n.soul).map(n=>'＋'+n.n), parts=s.parts.filter(p=>p.soul).length; log('演出: 数字 '+nums.join(' ')+' / 霊力の粒 '+parts+'個'); if(nums.length!==3||!parts) throw new Error('演出が出ない');
  for(let i=0;i<14;i++) s.update(1/60); frames(1); at('soul'); for(let i=0;i<120;i++) s.update(1/60); log('粒は霊力の表示に届いて消える: 残り '+s.parts.filter(p=>p.soul).length); if(s.parts.some(p=>p.soul)) throw new Error('粒が残る');
  log('あそびかた: '+HOWTO[0].lines.find(l=>l.includes('敵を倒すと'))); s.retreat(); frames(3);
}
