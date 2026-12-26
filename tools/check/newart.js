// 新しい10体の絵（assets/idk/{id}_1〜4.png）の確認: 戦闘に10体を並べる。妖怪っずは絵の幅どおり、スカイフィッシュは浮く。
// 画像: tools/shot.sh <出力先> newart.js battle "&quiet=1&form=1"（form=1〜4、&shiny=1 で色違い）。街は town（平面）、town3d は CHROME_GL="--use-angle=metal" を付ける
import { IDK_BY_ID } from '../../data/idk.js';
import { getImage } from '../../js/draw.js';
import { unitDef, newCell } from '../../js/state.js';
const NEW=['akachibi','sky_fish','yokaiz','yukionna','hand','doll','yeti','tengu','mothman','mega'];
export default async function({g,ui,frames,tap,at,log,q,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  const form=Number(q.get('form')||1), shiny=!!q.get('shiny');
  for(const id of NEW) st.idk[id]={count:1,level:20,form,shiny,shinyOn:shiny}; st.party=NEW.slice(0,5);
  for(const id of NEW) for(let f=1;f<=4;f++) getImage(`assets/idk/${id}_${f}.png`);
  for(let i=0;i<60;i++){ frames(1); await new Promise(r=>setTimeout(r,20)); }
  let n=0; for(const id of NEW) for(let f=1;f<=4;f++) if(getImage(`assets/idk/${id}_${f}.png`)) n++;
  log('読み込めた絵: '+n+' / 40'); if(n!==40) throw new Error('絵が足りない');
  const wide=(id,f)=>{ const im=getImage(`assets/idk/${id}_${f}.png`); return Math.round(im.width/im.height*100)/100; };
  log('妖怪っずの絵の横÷縦: '+[1,2,3,4].map(f=>wide('yokaiz',f)).join(' / ')+'　スカイフィッシュ: '+[1,2,3,4].map(f=>wide('sky_fish',f)).join(' / '));
  if(!(IDK_BY_ID.yokaiz.wide>1)||!(IDK_BY_ID.sky_fish.float>0)) throw new Error('wide / float');
  if(stop==='town'||stop==='town3d'){
    st.town.bought=6; st.settings.townView=stop==='town3d'?'3d':'2d';
    NEW.forEach((id,i)=>{ st.town.cells.push(newCell(st,'house',2+(i%7)*4,18+Math.floor(i/7)*4,{residents:[{id,movedIn:Date.now()-12*86400000,gifts:[]}]})); });
    g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20));
    const s=g.scene; for(let i=0;i<4;i++){ frames(10); await new Promise(r=>setTimeout(r,150)); }
    // 10体を、空き地に2列で立たせる
    const place=()=>{ let k=0; for(const id of NEW){ const w=s.walkers[id]; if(!w) continue; Object.assign(w,{x:7+(k%5)*2.2,y:11+Math.floor(k/5)*2.4,inside:false,moving:false,face:1,face3:1}); k++; } return k; };
    log('街に立たせた数: '+place());
    if(s.view&&s.view.cam) Object.assign(s.view.cam,{x:-0.6,z:0.6,dist:11,pitch:0.42,yaw:0}); else if(s.cam){ s.cam.zoom=1.3; s.cam.x=0.6*48*1.3; s.cam.y=-0.3*48*1.3; }
    s.update=()=>{}; place(); for(let i=0;i<4;i++){ frames(1); await new Promise(r=>setTimeout(r,200)); }
    at(stop);
  }
  g.go('battle',{mode:'invasion',stageId:'3-3'}); const s=g.scene, bb=s.battle; frames(3);
  NEW.forEach((id,i)=>{ const d=unitDef(st,id); const u=bb.makeUnit('ally',d,{defId:d.id}); u.x=250+i*88; u.hp=u.maxHp=u.maxHp*50; u.cd=99; u.speed=0; if(u.diving!==undefined) u.diving=false; bb.units.push(u); });
  for(let i=0;i<20;i++) s.update(1/60);
  frames(1); at('battle');
}
