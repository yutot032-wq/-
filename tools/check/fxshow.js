// 攻撃の動きと演出（追加仕様08 P5）: 40体それぞれの攻撃の絵、人間の敵とボスの攻撃の絵、見せ場、設定「演出」。
// 止める場所（画像用）: crit（超ダメージ）/ telegraph（漆黒ライオンの溜めの範囲）/ slam（大技）/ cutin（顔の帯）/ boss（ボスの登場）/ fort（砦が落ちて喜ぶ）/ multi（まとめて倒した）/ mix（入り乱れた所）/ settings
// 1体だけ見る: &only=kappa&form=3 のあと stop=one
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { ENEMY_BY_ID } from '../../data/enemies.js';
import { STAGES } from '../../data/stages.js';
import { CONFIG } from '../../data/config.js';
import { IDK_FX, ENEMY_FX, FX_MODES } from '../../data/battleFx.js';
import { PARTS, fxStats } from '../../js/battleFx.js';
import { walkOf } from '../../js/battleMotion.js';
export default async function({g,ui,frames,tap,at,q,log,stop}){
  const ok=(n,c)=>{ log((c?'OK ':'NG ')+n); if(!c) throw new Error(n); };
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true; st.orbs=1e6;
  st.car=Object.fromEntries(CONFIG.carUp.items.map(it=>[it.id,10]));
  if(q.get('fx')) st.settings.fx=q.get('fx');
  if(q.get('light')) st.settings.quality3d='light';
  // 表: 40体ぜんぶに攻撃の絵と歩き方があり、部品の名前がまちがっていない
  const bad=[]; for(const [id,d] of [...Object.entries(IDK_FX),...Object.entries(ENEMY_FX)]) for(const k of ['fx','f3','f4']) for(const s of d[k]||[]) if(!PARTS[s[0]]) bad.push(id+':'+s[0]);
  ok('表の部品はぜんぶある（'+Object.keys(PARTS).length+'種類）'+bad.join(), !bad.length);
  ok('40体ぜんぶに、攻撃の絵と歩き方がある', IDKS.length===40 && IDKS.every(y=>IDK_FX[y.id] && IDK_FX[y.id].fx.length && ['hop','stomp','slide','float','roll'].includes(IDK_FX[y.id].walk)));
  ok('人間の敵・ボス・影にも、攻撃の絵がある', Object.keys(ENEMY_BY_ID).every(id=>ENEMY_FX[id]));
  ok('歩き方は5種類とも使っている', ['hop','stomp','slide','float','roll'].every(w=>IDKS.some(y=>IDK_FX[y.id].walk===w)));
  // 戦闘を1つ開く（敵は自分で置く）
  const open=(party,forms,stage='1-1')=>{ for(const y of IDKS) st.idk[y.id]={count:1,level:30,form:1}; party.forEach((id,i)=>{ st.idk[id].form=forms[i]??forms[0]; }); st.party=party; g.go('battle',{mode:'invasion',stageId:stage}); frames(2); const s=g.scene; s.battle.spawnTimer=1e9; return s; };
  const foe=(b,id,x,tough=true)=>{ const e=b.makeEnemy(ENEMY_BY_ID[id]); e.x=x; if(tough){ e.hp=e.maxHp=1e6; e.atk=1; } b.units.push(e); return e; };
  const dep=(b,id)=>{ b.energy=1e6; b.cooldowns={}; b.deploy(id); return b.units.filter(u=>u.side==='ally'&&u.defId===id).pop(); };
  // 画像を撮る前に、絵が読みこまれるのを待つ（待つあいだ、場面は進めない。ブラウザが自分で回しているコマでも進まないようにする）
  const settle=async()=>{ if(stop==='end') return; const sc=g.scene; sc.update=()=>{}; for(let i=0;i<30;i++){ g.step(0); await new Promise(r=>setTimeout(r,80)); } delete sc.update; };
  const shot=async(name)=>{ if(stop!==name) return; await settle(); g.scene.update=()=>{}; at(name); }; // 止めた所のまま写す
  const run=(s,sec,cond)=>{ for(let i=0;i<sec*30;i++){ s.battle.spawnTimer=1e9; s.battle.energy=1e6; frames(1); if(cond&&cond()) return true; } return !cond; };
  // 1. 40体それぞれ: 敵に向かって出し、攻撃の絵が描かれることを確かめる（形態は2と4。形態で絵が変わるものがある）
  const only=q.get('only');
  const miss=[]; let walks=0;
  const quick=!['end','one'].includes(stop); // 画像を撮るときは、40体の確認を飛ばす
  for(const y of IDKS){
    if(quick||(only&&only!==y.id)) continue;
    for(const form of only?[Number(q.get('form')||3)]:[2,4]){
      const s=open([y.id],[form]), b=s.battle; const n0=fxStats.byId[y.id]||0;
      const u=dep(b,y.id); if(!u){ miss.push(y.id+form+':出せない'); continue; }
      foe(b,'kidotai',u.x+150); foe(b,'murabito',u.x+190); foe(b,'heishi',u.x+230);
      if(walkOf(u)) walks++;
      if(only) await settle();
      const hit=run(s,only?Number(q.get('secs')||2):9,()=>!only&&(fxStats.byId[y.id]||0)>n0+3);
      if(only) run(s,8,()=>b.effects.some(e=>e.type==='atk'&&e.by===y.id&&1-e.t/e.max>Number(q.get('p')||0.2)));
      if(!hit) miss.push(y.id+form);
      if(only){ await settle(); g.scene.update=()=>{}; log(y.id+' 形態'+form+' 攻撃の絵 '+((fxStats.byId[y.id]||0)-n0)+'回 歩き方 '+walkOf(u)); at('one'); }
    }
  }
  ok('40体ぜんぶ（形態2・4）で、その子の攻撃の絵が描かれた '+miss.join(), !miss.length);
  log('攻撃の絵を描いた回数 '+fxStats.draws+' / 使った部品 '+Object.keys(fxStats.parts).length+'種類');
  if(!only&&!quick){
    // 2. 人間の敵・ボス・影: 壁に向かって攻撃させる
    const s=open(['kappa'],[3]), b=s.battle; const ids=Object.keys(ENEMY_BY_ID);
    for(let i=0;i<6;i++){ const k=dep(b,'kappa'); k.hp=k.maxHp=1e6; k.x=400+i*10; }
    ids.forEach((id,i)=>{ const e=foe(b,id,470+i*7,false); e.hp=e.maxHp=1e6; e.atk=1; });
    run(s,8);
    const none=ids.filter(id=>!fxStats.byId[id]);
    ok('人間の敵・ボス・影の攻撃の絵が描かれた '+none.join(), !none.length);
  }
  // 3. 超ダメージ: 画面が一瞬白くなり、大きな数字と「！」が出る。ひかえめでは、白くならない
  {
    const s=open(['akachibi','kappa'],[4,3]), b=s.battle; const u=dep(b,'akachibi'); u.ab={...u.ab,crit:{...u.ab.crit,chance:1}}; u.hp=u.maxHp=1e6;
    foe(b,'kidotai',u.x+150); foe(b,'heishi',u.x+200); const f0=fxStats.flashes;
    const got=run(s,8,()=>s.nums.some(n=>n.crit&&n.t>0.8)&&s.show.flash>0.08);
    ok('超ダメージで、画面が白くなり、大きな数字が出る', got && fxStats.flashes>f0);
    await shot('crit');
    const n1=fxStats.flashes; run(s,2); ok('白い光は、続けては出ない（0.8秒に1回まで）', fxStats.flashes-n1<=3);
    st.settings.fx='calm'; const s2=open(['akachibi'],[4]), b2=s2.battle; const u2=dep(b2,'akachibi'); u2.ab={...u2.ab,crit:{...u2.ab.crit,chance:1}}; u2.hp=u2.maxHp=1e6; foe(b2,'kidotai',u2.x+150);
    const f1=fxStats.flashes, c1=fxStats.cuts; run(s2,4); b2.fx.push({k:'cut',what:'revive',id:'kappa',form:3,side:'ally',x:300,r:40}); s2.feel(0);
    ok('ひかえめ: 白い光も顔の帯も出ない（数字は出る）', fxStats.flashes===f1 && fxStats.cuts===c1 && s2.show.flash<=0 && !s2.show.cuts.length);
    st.settings.fx=q.get('fx')||'normal';
  }
  // 4. 漆黒ライオンの大技: 溜めている間、当たる範囲が地面に出る → たたきつける → 顔の帯
  {
    const s=open(['lion','kappa'],[4,3]), b=s.battle; const u=dep(b,'lion'); u.hp=u.maxHp=1e6;
    for(let i=0;i<5;i++) foe(b,['kidotai','heishi','murabito'][i%3],u.x+140+i*34);
    const t0=fxStats.telegraphs;
    ok('溜めはじめる', run(s,10,()=>u.charging&&u.charge<u.ab.charge.time*0.45));
    ok('溜めている間、範囲が地面に出る', fxStats.telegraphs>t0); await shot('telegraph');
    ok('大技で、顔の帯がすべりこむ', run(s,6,()=>s.show.cuts.some(c=>c.what==='slam'&&c.t>0.12))); await shot('slam');
    run(s,0.1); await shot('cutin');
    const c0=fxStats.cuts; run(s,6); ok('同じ帯は、10秒に1回まで', fxStats.cuts===c0);
  }
  // 5. ボスの登場: 暗くなり、名前の帯が出て、歩いて入ってくる。その間は戦闘が止まり、時間で終わる。タップで飛ばせる。倍速なら短い
  {
    const stage=STAGES.find(x=>x.boss&&ENEMY_BY_ID[x.boss]&&!ENEMY_BY_ID[x.boss].stationary)||STAGES.find(x=>x.boss);
    const s=open(['kappa','tengu','hanako'],[3,3,3],stage.id), b=s.battle; dep(b,'kappa'); dep(b,'tengu'); run(s,1.5);
    b.spawnBoss(); frames(1); ok('ボスが出ると、登場の演出が始まる（'+b.boss.name+'）', !!s.show.intro);
    const t0=b.time; for(let i=0;i<22;i++) frames(1); ok('登場のあいだ、戦闘は止まっている', b.time===t0 && !!s.show.intro); await shot('boss');
    let n=0; while(s.show.intro&&n<200){ frames(1); n++; } ok('登場は、時間で終わる（'+((n+23)/30).toFixed(2)+'秒）', !s.show.intro && (n+23)/30<=2.05);
    const t1=b.time; run(s,0.5); ok('終わると、戦闘が進む', b.time>t1);
    s.show.startIntro(b.bossDef,true); frames(2); tap('登場をとばす'); ok('タップで飛ばせる', !s.show.intro);
    s.speed=3; s.show.startIntro(b.bossDef,true); n=0; while(s.show.intro&&n<200){ frames(1); n++; } ok('3倍速では短い（'+(n/30).toFixed(2)+'秒）', n/30<0.7); s.speed=1;
  }
  // 6. まとめて倒した: 「3体まとめて！」
  {
    const s=open(['tengu','kappa'],[4,3]), b=s.battle; const u=dep(b,'tengu'); run(s,0.6);
    const es=[0,1,2,3].map(i=>foe(b,'murabito',u.x+200+i*30,false)); run(s,0.1);
    for(const e of es) b.damage(e,1e6,u); const m0=fxStats.multi; s.update(1/30);
    ok('4体をまとめて倒すと、「4体まとめて！」が出る', fxStats.multi===m0+1 && s.show.multi[0].n===4);
    for(let i=0;i<5;i++) frames(1); await shot('multi');
  }
  // 7. 砦が落ちる: ゆっくり → 破片が飛び、仲間が全員はねて喜ぶ
  {
    const s=open(['kappa','jinmenken','hanako','bigfoot','tengu'],[3,3,3,3,3]), b=s.battle;
    for(const id of st.party) for(let i=0;i<3;i++) dep(b,id); run(s,7);
    b.units.filter(u=>u.side==='ally').forEach((u,i)=>{ u.x=b.nest.x-130-i*22; }); for(let i=0;i<40;i++) frames(1); await settle(); // 砦の前まで進んだ所から
    b.cooldowns={}; b.nest.hp=1; b.damage(b.nest,5,b.units.find(u=>u.side==='ally'));
    for(let i=0;i<20;i++) frames(1);
    ok('砦が落ちると、破片が飛ぶ', s.fell && s.parts.filter(p=>p.kind==='bit').length>=20); await shot('fort');
  }
  // 8. 入り乱れた所（いろいろな攻撃の絵が重なる）
  {
    const party=['lion','yukionna','nessie','hand','kyubi']; const s=open(party,[3,4,4,4,4],'3-3'), b=s.battle;
    for(let i=0;i<20;i++) dep(b,party[i%5]);
    const kinds=['murabito','heishi','kidotai','ryoken','kisha','robo','kagakusha','ryoshi'];
    for(let i=0;i<24;i++){ const e=foe(b,kinds[i%8],700+(i*37)%400,false); e.hp=e.maxHp=e.maxHp*6; }
    run(s,2); await settle(); run(s,Number(q.get('secs')||2)); run(s,8,()=>b.effects.filter(e=>e.type==='atk'&&e.t/e.max>0.35).length>=Number(q.get('many')||9)); await shot('mix'); // 攻撃の絵がたくさん出ている所
  }
  // 9. 設定「演出」: はで／ふつう／ひかえめ。古いセーブ（設定に無い）は、ふつう
  delete st.settings.fx; g.go('settings'); frames(2);
  ok('設定に「演出」がある（古いセーブは、ふつう）', ui.labels().includes('演出'));
  tap('演出'); ok('押すと、はで', st.settings.fx==='rich'); tap('演出'); ok('もう一度で、ひかえめ', st.settings.fx==='calm'); await shot('settings'); tap('演出'); ok('もう一度で、ふつうに戻る', st.settings.fx==='normal');
  ok('演出の名前', FX_MODES.rich.name==='はで' && FX_MODES.normal.name==='ふつう' && FX_MODES.calm.name==='ひかえめ');
  log('見せ場: 白い光 '+fxStats.flashes+' 顔の帯 '+fxStats.cuts+' 前ぶれ '+fxStats.telegraphs+' まとめて '+fxStats.multi+' 登場 '+fxStats.intros);
  log('done');
}
