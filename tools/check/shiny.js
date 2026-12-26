// 色違い: 15体×4形態の一覧（確認用の画像）、腕試しで色違いのまま仲間になる、能力は同じ、名前の星、姿の切り替え、存在進化の素材の決まり、図鑑、称号、以前のセーブ。
// 画像: tools/shot.sh <出力先> shiny.js <止める場所> "&quiet=1"（sheet / sheet2 / gold / appear / battle / result / zukan / training）
//   一覧は tools/shot.sh docs shiny.js sheet "&quiet=1" 1280,720 色違い一覧_1 （sheet2 が後半。sheet3・sheet4 が追加仕様05の10体）
import { IDKS } from '../../data/idk.js';
import { SHINY } from '../../data/shiny.js';
import { drawIdk, getImage, shinyCanvas, text } from '../../js/draw.js';
import { buildUnit, evolve, idkName, loadState, newState, shinyShort, spareKinds, toggleShiny, unitDef } from '../../js/state.js';
import { checkTitles } from '../../js/titles.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.stats.encounters=3;
  // 絵が読みこまれるのを待つ
  for(const y of IDKS) for(let f=1;f<=4;f++) getImage(`assets/idk/${y.id}_${f}.png`);
  for(let i=0;i<200&&!IDKS.every(y=>[1,2,3,4].every(f=>getImage(`assets/idk/${y.id}_${f}.png`)));i++) await new Promise(r=>setTimeout(r,20));
  // 1. 一覧（左がふつう、右が色違い）。ピンクやマゼンタに寄りすぎていないかも数える
  const sheet=(from,to)=>{ const c=document.createElement('canvas'); c.width=2560; c.height=1440; const ctx=c.getContext('2d'); ctx.setTransform(2,0,0,2,0,0); setTimeout(()=>{ document.body.innerHTML='<img style="width:100vw;height:100vh;display:block" src="'+c.toDataURL()+'">'; },0); ctx.fillStyle='#2a2438'; ctx.fillRect(0,0,1280,720);
    IDKS.slice(from,to).forEach((y,i)=>{ const row=Math.floor(i/2), col=i%2, x0=14+col*636, y0=6+row*178;
      text(ctx,`${y.name}（${SHINY.colors[y.id].name}）`,x0,y0+12,{size:15,color:'#ffd35c'});
      for(let f=1;f<=4;f++){ const x=x0+38+(f-1)*152; drawIdk(ctx,{id:y.id,form:f,name:y.name,color:y.color,x,y:y0+64,r:28}); text(ctx,'→',x+38,y0+64,{size:14,align:'center',color:'#8a84a0'}); drawIdk(ctx,{id:y.id,form:f,shiny:true,name:y.name,color:y.color,x:x+76,y:y0+64,r:28}); text(ctx,f===4?'存在進化':f===3?'真の姿':`第${f}形態`,x+38,y0+108,{size:11,align:'center',color:'#c9c0da',bold:false}); }
      for(let f=1;f<=4;f++){ const x=x0+38+(f-1)*152; drawIdk(ctx,{id:y.id,form:f,shiny:true,name:y.name,color:y.color,x:x+38,y:y0+140,r:14,silhouette:false}); } }); };
  let worst=['',0], changed=[];
  for(const y of IDKS) for(let f=1;f<=4;f++){ const img=getImage(`assets/idk/${y.id}_${f}.png`); if(!img) continue; /* 絵がまだ無いIDK（追加仕様05）は、仮の絵なので調べない */ const a=document.createElement('canvas'); a.width=img.width; a.height=img.height; const ga=a.getContext('2d'); ga.drawImage(img,0,0); const d0=ga.getImageData(0,0,a.width,a.height).data; const d1=shinyCanvas(img,y.id,f).getContext('2d').getImageData(0,0,a.width,a.height).data;
    let diff=0,pink=0,solid=0; for(let i=0;i<d0.length;i+=4){ if(d0[i+3]<8) continue; solid++; if(d0[i]!==d1[i]||d0[i+1]!==d1[i+1]||d0[i+2]!==d1[i+2]){ diff++; const r=d1[i]/255,gg=d1[i+1]/255,b=d1[i+2]/255,mx=Math.max(r,gg,b),mn=Math.min(r,gg,b); let h=mx===r?((gg-b)/(mx-mn))%6:mx===gg?(b-r)/(mx-mn)+2:(r-gg)/(mx-mn)+4; h=(h*60+360)%360; if(h>285&&h<345) pink++; } }
    changed.push(diff/solid); if(diff&&pink/solid>worst[1]) worst=[y.name+'の第'+f+'形態',pink/solid]; if(diff/solid<0.004) log('（色がほとんど変わらない: '+y.name+' 第'+f+'形態 '+(diff/solid*100).toFixed(2)+'%）'); }
  log('色違いの絵 '+changed.length+'枚（15体×4形態）。色が変わった所の割合 '+(Math.min(...changed)*100).toFixed(1)+'〜'+(Math.max(...changed)*100).toFixed(0)+'% / ピンク・マゼンタ（色相285〜345）がいちばん多い絵: '+worst[0]+' '+(worst[1]*100).toFixed(1)+'%');
  if(stop==='sheet'){ sheet(0,8); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true}; } if(stop==='sheet3'){ sheet(15,20); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true}; } if(stop==='sheet4'){ sheet(20,25); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true}; } if(stop==='sheet5'){ sheet(25,30); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true}; } if(stop==='sheet6'){ sheet(30,35); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true}; } if(stop==='sheet2'){ sheet(8,15); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true}; }
  // 2. 色違いのうわさ → 金色の影 → 色違いが出る → 腕試し → 色違いのまま仲間
  tap('仲間を探す'); frames(2); Object.assign(st.rumors[0],{idkId:'zashiki',truth:'real',shiny:true}); tap('噂0'); tap('出発'); frames(3); tap('スキップ'); frames(2); tap('先へ進む'); frames(2);
  g.scene.staging={kind:'shiny',kehai:true,oto:true,kage:true,gold:true}; g.scene.step=2; g.scene.stepT=0.45; frames(1); at('gold'); g.scene.nextStep(); for(let i=0;i<30;i++) g.scene.update(1/30); frames(1); at('appear');
  tap('戦う'); frames(3); const b=g.scene.battle; log('腕試し: 相手が色違い '+b.bossShiny+' 名前 '+b.boss.name+' / ふつうの相手と同じ強さ '+(b.boss.maxHp===Math.round(b.stage.boss.hp*b.scale)));
  for(let i=0;i<20;i++) g.scene.update(1/30); frames(1); at('battle');
  for(const r of b.rules) r.status='ok'; b.result='win'; b.befriend=true; tap('結果を見る'); frames(2);
  log('仲間になった: '+JSON.stringify(st.idk.zashiki)+' 図鑑の色違い '+st.zukan.zashiki.shiny+' 名前 '+idkName(st,'zashiki')+' / めくる札 '+g.scene.cards.map(c=>c.kind+(c.rare?'(めずらしい)':'')).join(' → '));
  log('めくり終わるまでボタンは出ない '+!ui.labels().includes('ホームへ')); for(let i=0;i<20;i++) g.scene.update(1/30); frames(1); if(stop==='result'){ for(let i=0;i<40;i++) g.scene.update(1/30); frames(1); at('result'); }
  tap('めくる'); frames(1); log('タップでまとめて見る → ボタン '+ui.labels().includes('ホームへ')); tap('ホームへ'); frames(2);
  // 3. 能力は同じ
  const a1=unitDef(st,'zashiki'), a2=buildUnit('zashiki',{count:1,level:1,form:1}); log('能力は同じ: 体力 '+a1.hp+'='+a2.hp+' 攻撃 '+a1.atk+'='+a2.atk+' 霊力 '+a1.cost+'='+a2.cost+' 能力 '+(JSON.stringify(a1.ability)===JSON.stringify(a2.ability)));
  // 4. 姿の切り替え（ふつうの個体もいるとき）
  log('色違い1体だけのときは切り替えられない '+!toggleShiny(st,'zashiki')); st.idk.zashiki.count=3; log('ふつうの個体もいれば切り替えられる '+toggleShiny(st,'zashiki')+' → '+idkName(st,'zashiki')); toggleShiny(st,'zashiki');
  tap('図鑑'); frames(2); tap('図鑑:zashiki'); frames(3); at('zukan'); tap('とじる'); tap('ホーム'); frames(2);
  // 5. 存在進化の素材: 自動では色違いを選ばない
  st.orbs=1e6; st.idk.zashiki={count:25,level:40,form:3,shiny:3,shinyOn:true}; let k=spareKinds(st.idk.zashiki);
  log('素材（25体・色違い3体・本人は色違い）: ふつう '+k.normal+' 色違い '+k.shiny+' 足りない数 '+shinyShort(st.idk.zashiki)); const c1=JSON.parse(JSON.stringify(st.idk.zashiki)); evolve(st,'zashiki'); const o1=st.idk.zashiki;
  log('ふつうが足りるとき: 進化 '+(o1.form===4)+' 色違いは減らない '+(o1.shiny===c1.shiny)+' 進化後も色違い '+o1.shinyOn+' 名前 '+idkName(st,'zashiki'));
  st.idk.kappa={count:22,level:40,form:3,shiny:4,shinyOn:true}; log('ふつうが足りないとき（22体・色違い4体）: 足りない '+shinyShort(st.idk.kappa)+' 自動では進化しない '+!evolve(st,'kappa')+' 第'+st.idk.kappa.form+'形態');
  tap('育成'); frames(2); tap('育成:kappa'); frames(2); at('training'); tap('形態変化'); frames(1); tap('進化させる'); frames(1); log('確認が1回多い '+ui.labels().includes('色違いも素材にする')); tap('色違いも素材にする'); frames(1); tap('本当に進化させる'); frames(3);
  log('確認して進化: 第'+st.idk.kappa.form+'形態 のこり '+st.idk.kappa.count+'体 色違い '+st.idk.kappa.shiny+'体 本人は色違いのまま '+st.idk.kappa.shinyOn); tap('演出を飛ばす'); tap('演出を飛ばす'); frames(2);
  // 6. 称号、セーブ、以前のセーブ
  globalThis.__noTitles=false; const got=checkTitles(st).map(t=>t.name); log('称号 '+got.filter(n=>n.includes('色違い')).join()+' / 色違い5種は '+['a','b','c','d'].map((x,i)=>IDKS[i+3].id).map(id=>{ st.zukan[id]={seen:true,rules:[false,false,false],wins:0,befriended:1,shiny:true}; return id; }).length+'種足すと → '+checkTitles(st).map(t=>t.name).join());
  g.save(); const re=loadState(); log('セーブと読み込み '+(JSON.stringify(re.idk.kappa)===JSON.stringify(st.idk.kappa)));
  const old=JSON.parse(JSON.stringify(newState())); localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const r2=loadState(); log('以前のセーブ（色違いの項目なし）: 読める '+!!r2+' 色違いではない '+(idkName(r2,'kappa')==='河童'));
}
