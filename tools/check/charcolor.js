// キャラクターの色（data/charColor.js）と、形態に応じた枠の染め方の確認。
// 画像: tools/shot.sh <出力先> charcolor.js <止める場所> "&quiet=1" [大きさ]
//   sheet … 色見本（25体ぶん。ふつうの色と色違いの色、第1〜第4形態の枠）
//   battle … 戦闘の出撃ボタン（第1〜第4形態と、色違いの第3形態）。&dim=1 で霊力が足りない状態、&set=2 で別の5体
//   formation / training … 編成・育成の枠
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { CHAR_COLOR } from '../../data/charColor.js';
import { SHINY } from '../../data/shiny.js';
import { charColor, charRgb, drawIdk, drawRoleBadge, text, tintPanel } from '../../js/draw.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.orbs=99999;
  const none=IDKS.filter(y=>!/^#[0-9a-f]{6}$/.test(CHAR_COLOR[y.id]||'')).map(y=>y.id); log('色が決まっていないIDK: '+(none.join(',')||'なし')); if(none.length) throw new Error('色が無い');
  // 色違いは、色違いの色合いになる
  const hue=([r,gg,b])=>{ const mx=Math.max(r,gg,b), mn=Math.min(r,gg,b), d=mx-mn; if(!d) return 0; const h=mx===r?((gg-b)/d+6)%6:mx===gg?(b-r)/d+2:(r-gg)/d+4; return Math.round(h*60); };
  const bad=IDKS.filter(y=>{ const d=Math.abs(hue(charRgb(y.id,true))-SHINY.colors[y.id].hue%360); return Math.min(d,360-d)>3; }).map(y=>y.id); log('色違いの色合いが合わないIDK: '+(bad.join(',')||'なし')); if(bad.length) throw new Error('色違い');
  IDKS.forEach((y,i)=>{ st.idk[y.id]={count:1,level:30,form:1+(i%4)}; });
  if(stop==='sheet'){
    const c=document.createElement('canvas'); c.width=2560; c.height=1440; const ctx=c.getContext('2d'); ctx.setTransform(2,0,0,2,0,0);
    for(let k=0;k<40;k++){ frames(1); await new Promise(r=>setTimeout(r,25)); }
    ctx.fillStyle='#1d1826'; ctx.fillRect(0,0,1280,720);
    text(ctx,'キャラクターの色（data/charColor.js）　左から: 絵・色見本・色の番号・色違いの色・第1〜第4形態の枠',16,18,{size:15,color:'#ffd35c'});
    IDKS.forEach((y,i)=>{ const col=i<13?0:1, row=i<13?i:i-13; const x=12+col*636, yy=36+row*52;
      drawIdk(ctx,{id:y.id,form:1,name:y.name,color:y.color,x:x+22,y:yy+24,r:17});
      text(ctx,y.name,x+48,yy+16,{size:14,maxW:104}); text(ctx,CHAR_COLOR[y.id],x+48,yy+36,{size:13,bold:false,color:'#c9c0da'});
      ctx.fillStyle=CHAR_COLOR[y.id]; ctx.fillRect(x+158,yy+4,58,40); ctx.fillStyle=charColor(y.id,true); ctx.fillRect(x+222,yy+4,34,40);
      text(ctx,'色違い',x+239,yy+50,{size:8,align:'center',bold:false,color:'#9a92b0'});
      for(let f=1;f<=4;f++){ const r={x:x+266+(f-1)*90,y:yy+3,w:84,h:42}; const ol=tintPanel(ctx,r,{id:y.id,form:f,fill:'#463c60',stroke:'rgba(255,255,255,0.5)',radius:8,t:0.9}); text(ctx,`第${f}形態`,r.x+8,r.y+14,{size:12,outline:ol}); text(ctx,'霊力 '+y.cost,r.x+8,r.y+31,{size:12,color:f>=3?'#d6f3ff':'#9fe0ff',outline:ol}); drawRoleBadge(ctx,y.role,r.x+r.w-11,r.y+11,7.5); }
    });
    document.body.innerHTML='<img style="width:100vw;height:100vh;display:block">'; document.body.firstChild.src=c.toDataURL(); await new Promise(r=>setTimeout(r,400)); document.title='STOP'; throw {stop:true};
  }
  const sets={1:['kappa','akachibi','tengu','mega','doll'],2:['jinmenken','yukionna','yokaiz','sky_fish','turbo_baba'],3:['ittan','yeti','hand','mothman','bigfoot']};
  const party=sets[q.get('set')||1]; party.forEach((id,i)=>{ st.idk[id]={count:1,level:30,form:Math.min(4,i+1),shiny:i===4,shinyOn:i===4}; if(i===4) st.idk[id].form=3; }); st.party=party;
  for(let i=0;i<40;i++){ frames(1); await new Promise(r=>setTimeout(r,15)); }
  g.go('formation'); frames(4); at('formation');
  g.go('training'); frames(4); at('training');
  g.go('battle',{mode:'invasion',stageId:'1-2'}); const s=g.scene, b=s.battle; frames(3);
  if(q.get('dim')){ b.energy=30; b.deploy(party[0]); b.energy=20; } else { b.energy=b.energyCap; b.deploy(party[1]); b.energy=b.energyCap; }
  b.spawnTimer=1e9; for(let i=0;i<45;i++){ if(!q.get('dim')) b.energy=b.energyCap; frames(1); }
  const labels=ui.labels().filter(l=>l.startsWith('出撃:')).length; log('出撃ボタン '+labels+'個'); if(labels!==5) throw new Error('ボタン');
  at('battle');
}
