// でたらめ操作: 35体ぜんぶを仲間にした状態で、出ているボタンを無作為に押し続け、途中で止まらない（エラーが出ない）ことを確かめる。
// 使い方: tools/check.sh monkey.js（&seed=数字 で押し方を変える、&n=回数、&view=3d は CHROME_GL="--use-angle=metal" を付ける）
import { IDKS } from '../../data/idk.js';
import { ITEMS, EVIDENCE } from '../../data/items.js';
import { newCell } from '../../js/state.js';
export default async function({g,ui,frames,tap,log,q}){
  let seed=Number(q.get('seed')||1); const rnd=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=500000; st.battleTip=true; st.town.bought=6; st.settings.townView=q.get('view')||'2d';
  IDKS.forEach((y,i)=>{ st.idk[y.id]={count:1,level:10+(i*7)%40,form:1+(i+seed)%4,shiny:i%3===0,shinyOn:i%3===0}; if(!st.town.cells.some(c=>c.residents&&c.residents.some(r=>r.id===y.id))) st.town.cells.push(newCell(st,'house',1+(i%8)*3,14+Math.floor(i/8)*3,{residents:[{id:y.id,movedIn:Date.now()-9*86400000,gifts:[]}]})); });
  for(const it of ITEMS) st.items[it.id]=20;
  for(const e of EVIDENCE) st.evidence[e.id]=50;
  for(const ch of [1,2,3,4,5]) for(const n of [1,2,3,4,5]) st.invasion.cleared[ch+'-'+n]=true;
  st.party=IDKS.slice(seed%20,seed%20+5).map(y=>y.id);
  const skip=/消|引き継|コード|書き出|読み込|はじめから|リセット|フルスクリーン|全画面/;
  const N=Number(q.get('n')||2500); const seen={}; let taps=0, last='';
  const homeLabels=['仲間を探す','人間を攻める','街','編成','育成','図鑑','設定'];
  for(let i=0;i<N;i++){
    frames(1+Math.floor(rnd()*4), 1/30);
    if(i%7===0) await new Promise(r=>setTimeout(r,0));
    const name=g.scene.constructor.name; seen[name]=(seen[name]||0)+1;
    const ls=ui.labels().filter(l=>!skip.test(l));
    // ときどき、ホームへ戻って別の画面へ行く（同じ画面に居続けない）
    if(rnd()<0.04||!ls.length){ g.go('home'); frames(2); const l=homeLabels[Math.floor(rnd()*homeLabels.length)]; if(ui.labels().includes(l)){ last='home>'+l; ui.tapLabel(l); taps++; } continue; }
    const l=ls[Math.floor(rnd()*ls.length)]; last=name+'>'+l;
    try{ ui.tapLabel(l); taps++; }catch(e){ throw new Error('押したら止まった: '+last+' / '+(e.stack||e)); }
    if(name==='BattleScene'&&rnd()<0.5) frames(30,1/30);
  }
  frames(5);
  log('押した回数 '+taps+'　通った画面: '+Object.entries(seen).map(([k,v])=>k.replace('Scene','')+' '+v).join(' / '));
  if(document.getElementById('log').textContent.match(/ERR|REJ/)) throw new Error('途中でエラーが出た');
}
