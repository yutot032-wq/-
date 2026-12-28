// 街の見やすさ（追加仕様08 P1-3）: IDKの大きさ・開いたときの視点・建物の上の顔・タップの吹き出し・「さがす」・夜の明るさ・家の中（1部屋ずつ）・店の中（生産のようす）
// 平面の街で確かめる。?view=3d を付けると、立体の街で確かめる（CHROME_GL="--use-angle=metal" tools/check.sh "townview.js&view=3d"）
// 止める場所: start / talk / names / find / findCell / glow / glowIdk / night / house / house2 / shop / shopFull
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { CONFIG } from '../../data/config.js';
import { ACTIVITY_NAMES } from '../../data/schedule.js';
import { DOING, TOWN_IDK_SCALE, TOWN_VIEW } from '../../data/townView.js';
import { loadState, newCell } from '../../js/state.js';
import { homeOf, mood, moveIn, production, sizeOf, townSize } from '../../js/townLogic.js';
import { FULL, W } from '../../js/screen.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  // 時計を自由に動かせるようにする（2026-12-15 は火曜）
  const Real=Date; let fake=new Real(2026,11,15,Number(q.get('h')||10),0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const setTime=(h,m=0)=>{ fake=new Real(2026,11,15,h,m,0).getTime(); };
  const need=(ok,msg)=>{ if(!ok) throw new Error(msg); };
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=20000; st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
  const view3=q.get('view')==='3d'; st.settings.townView=view3?'3d':'2d';
  need(TOWN_IDK_SCALE===1.4,'IDKの大きさが1.4倍でない: '+TOWN_IDK_SCALE);
  need(st.settings.townNames!==true,'「名前をいつも表示」が、はじめから入っている');
  // 街: 人面犬の家に、座敷わらしと花子さんを同居させる。空き家と、店員のいない店を1軒ずつ足す
  const cellOf=(x,y)=>st.town.cells.find(c=>c.x===x&&c.y===y);
  const home=cellOf(2,4), candy=cellOf(5,4);
  for(const id of ['zashiki','hanako']){ st.idk[id]={count:1,level:5,form:1}; moveIn(st,home,id); }
  const empty=newCell(st,'old_house',0,8); const noWorker=newCell(st,'greengrocer',3,8,{product:BUILDING_BY_ID.greengrocer.products[0]}); st.town.cells.push(empty,noWorker);
  for(const c of st.town.cells) c.last=fake;
  const n=townSize(st);
  const open=async()=>{ g.go('town'); if(view3){ need(g.scene.constructor.name==='Town3DScene','立体の街が開かない'); for(let i=0;i<300&&!g.scene.view;i++) await wait(20); need(g.scene.view,'立体の表示が始まらない'); frames(5); await wait(300); frames(5); } else frames(10); return g.scene; };
  const mid=(c)=>({x:c.x+sizeOf(c)/2,y:c.y+sizeOf(c)/2});
  // 視点のまんなかに、その場所（マス）が来ているか
  const centered=(sc,p,tol=0.15)=>{ if(view3){ const c=sc.view.cam; return Math.abs(c.x-(p.x-n/2))<tol && Math.abs(c.z-(p.y-n/2))<tol; } const s=sc.toScreen(p.x,p.y); return Math.abs(s.x-W/2)<tol*sc.ts+1 && Math.abs(s.y-388)<tol*sc.ts+1; };
  // IDKの、画面での場所（足元と、背の高さ）
  const spot=(sc,id)=>{ const w=sc.walkers[id]; if(view3){ const f=sc.view.project(w.x-n/2,0,w.y-n/2,FULL.w,720), h=sc.view.project(w.x-n/2,0.62*TOWN_IDK_SCALE,w.y-n/2,FULL.w,720); return {x:f.x+FULL.x,y:f.y,h:f.y-h.y}; } const s=sc.toScreen(w.x,w.y); return {x:s.x,y:s.y,h:0.3*TOWN_IDK_SCALE*sc.ts*2.6}; };
  const outside=(sc)=>Object.keys(sc.walkers).filter(id=>sc.visible(sc.walkers[id]));

  // 2. 開いたとき: 自分の家（編成の先頭の人面犬の家）がまんなか。街ぜんたいより近い
  let sc=await open();
  need(sc.homeCell()===home && homeOf(st,st.party[0])===home,'自分の家が、編成の先頭の家でない');
  need(centered(sc,mid(home)),'開いたとき、自分の家がまんなかにない');
  if(view3) need(sc.view.cam.dist<=TOWN_VIEW.startDist+0.01,'立体: 開いたときの視点が遠い '+sc.view.cam.dist); else need(sc.cam.zoom>=TOWN_VIEW.startZoom-0.001,'平面: 開いたときの拡大率が小さい '+sc.cam.zoom);
  { const p0=st.party; st.party=['nessie',...p0]; const first=sc.homeCell(); st.party=p0; const keep=st.town.cells; st.town.cells=keep.filter(c=>BUILDING_BY_ID[c.type].kind!=='house'); const none=sc.homeCell(); st.town.cells=keep;
    need(first===st.town.cells.find(c=>BUILDING_BY_ID[c.type].kind==='house') && none===null,'家の無いときの始まり方が違う'); }
  log(`開いたとき: 自分の家（${home.type} ${home.x},${home.y}）がまんなか ${view3?'視点までの長さ '+sc.view.cam.dist.toFixed(1):'拡大率 '+sc.cam.zoom.toFixed(2)} / 先頭に家が無ければ最初の家・家が無ければ街ぜんたい ok`);
  at('start');

  // 3. 建物の上の顔: 家2軒と店2軒に顔、空き家と店員のいない店に「空き」
  if(view3){ sc.resetView(true); frames(3); await wait(100); frames(2); }
  const faces=()=>({...sc.faceStat});
  { const f=faces(); log('建物の上の印: 顔 '+f.face+' 空き '+f.empty+' / 同居の家の「+n」 '+(home.residents.length-1)); need(f.face===4&&f.empty===2,'顔の丸の数が違う '+JSON.stringify(f)); }
  if(view3){ sc.resetView(true); sc.startView(); frames(3); }

  // 1・4. IDKは1.4倍。タップすると、名前・今していること・機嫌の吹き出し
  let out=outside(sc); for(let h=10;h<34&&!out.length;h++){ setTime(h%24); sc.tick=1; frames(40); out=outside(sc); }
  need(out.length,'外にいるIDKがいない');
  const who=out[0]; { const w=sc.walkers[who]; sc.lookAt(w.x,w.y,true); frames(2); if(view3){ await wait(100); frames(2); } }
  const hitAt=(k)=>{ const p=spot(sc,who); return sc.walkerAt(p.x,p.y-p.h*k); };
  need(hitAt(0.5)===who,'IDKをタップしても当たらない');
  need(hitAt(0.9)===who && hitAt(1/TOWN_IDK_SCALE*0.98+0.08)===who,'IDKが1.4倍の大きさになっていない');
  if(view3){ const { IDK_H }=await import('../../js/town3d/view.js'); const s=sc.view.sprites.get(who); need(Math.abs(IDK_H-0.62*TOWN_IDK_SCALE)<1e-9 && s && s.scale.y>=IDK_H*0.7,'立体: IDKの絵が1.4倍でない'); log('立体: IDKの背の高さ '+IDK_H.toFixed(3)+'マス（これまで0.62）'); }
  { const p=spot(sc,who); frames(1); if(!ui.tap(p.x,p.y-p.h*0.5)) sc.onTap(p.x,p.y-p.h*0.5); frames(2); }
  need(sc.talk&&sc.talk.id===who,'IDKをタップしても吹き出しが出ない');
  { const words=[...Object.values(ACTIVITY_NAMES),...Object.values(DOING)]; const d=sc.doing(who); const m=sc.talk.mood; need(words.includes(d),'今していることの言葉が違う: '+d); need(m.level===mood(st,who).level&&m.max>0,'機嫌が違う');
    log(`吹き出し: ${who} / いま: ${d} / 機嫌 ${m.level}/${m.max}`); }
  at('talk');
  { sc.onTap(-500,-500); frames(1); need(!sc.talk,'ほかの所をタップしても、吹き出しが消えない'); }
  // 設定「名前をいつも表示」
  g.go('settings'); frames(2); tap('名前をいつも表示'); need(st.settings.townNames===true,'設定が入らない'); g.save(); need(loadState().settings.townNames===true,'設定がセーブに残らない'); frames(2); at('settings');
  sc=await open(); { const w=sc.walkers[who]; if(w) sc.lookAt(w.x,w.y,true); } frames(5); if(view3){ await wait(100); frames(2); } log('名前をいつも表示: 入れて街を描ける ok'); at('names');
  st.settings.townNames=false;

  // 5. 「さがす」: 一覧からえらぶと、視点が動いて光る
  tap('さがす'); frames(2); need(sc.findOpen,'「さがす」が開かない');
  { const ls=ui.labels(); for(const id of ['jinmenken','kappa','zashiki','hanako']) need(ls.includes('さがす:idk:'+id),'一覧にIDKがいない: '+id); }
  at('find');
  tap('さがす:建物'); frames(2); { const ls=ui.labels().filter(l=>l.startsWith('さがす:cell:')); need(ls.length===6,'一覧の建物の数が違う '+ls.length); }
  at('findCell');
  tap('さがす:cell:'+empty.uid); frames(60); if(view3){ await wait(100); frames(2); }
  need(!sc.findOpen && sc.glow && sc.glow.cell===empty,'えらんだ建物が光らない'); need(centered(sc,mid(empty)),'えらんだ建物へ、視点が動かない');
  log('さがす（建物）: 空き家へ視点が動いて光る ok'); at('glow');
  frames(Math.ceil(TOWN_VIEW.glowTime*30)); need(!sc.glow,'光ったままになっている');
  // 建物の中にいるIDK（店で働いている河童）: その建物が光り、吹き出しが出る
  setTime(10); sc.tick=1; frames(40);
  tap('さがす'); frames(1); need(sc.findTab==='cell','「さがす」が、前に見ていた側を覚えていない'); tap('さがす:IDK'); frames(1); tap('さがす:idk:kappa'); frames(60); if(view3){ await wait(100); frames(2); }
  { const s=sc.glowSpot(); need(s&&s.cell===candy&&centered(sc,mid(candy)),'店の中にいるIDKをえらんでも、その店へ動かない'); need(sc.talk&&sc.talk.id==='kappa','えらんだIDKの吹き出しが出ない'); log('さがす（IDK）: 河童（'+sc.doing('kappa')+'）のいる駄菓子屋へ動いて光る ok'); }
  at('glowIdk');
  // 外にいるIDK: 本人の場所へ動く
  out=outside(sc); if(out.length){ tap('さがす'); frames(1); tap('さがす:idk:'+out[0]); frames(2); const w=sc.walkers[out[0]]; const to={x:w.x,y:w.y}; frames(60); need(centered(sc,to,1.5),'外にいるIDKへ、視点が動かない'); log('さがす（外にいるIDK）: '+out[0]+' へ動く ok'); }
  frames(Math.ceil(TOWN_VIEW.glowTime*30)+200); sc.onTap(-500,-500); frames(1);

  // 6. 夜: えらんだ建物は暗くしない
  setTime(23); sc.tick=1; frames(40); sc.lookAt(mid(empty).x,mid(empty).y-1.5,true); frames(3); if(view3){ await wait(100); frames(2); }
  if(view3){
    sc.selected=null; frames(2); const off=sc.view.spotLight.intensity; sc.selected=empty; frames(2); const on=sc.view.spotLight.intensity;
    const dark=new (sc.view.spriteTint.constructor)('#7e88b8'); need(off===0&&on>0,'立体: 夜に、えらんだ建物を照らしていない'); need(sc.view.spriteTint.r>dark.r+0.05,'立体: 夜のIDKが暗いまま');
    log('立体の夜: えらんだ建物を照らす明かり '+on+' / IDKの絵の明るさ '+sc.view.spriteTint.r.toFixed(2)+'（これまで '+dark.r.toFixed(2)+'）');
  } else {
    const cv=document.getElementById('game'); const k=cv.height/720; const cx=cv.getContext('2d');
    const lum=(c)=>{ const s=sizeOf(c)*sc.ts, p=sc.toScreen(c.x,c.y); const d=cx.getImageData(Math.round((p.x+s*0.2+FULL.x*-1)*k),Math.round((p.y+s*0.25)*k),Math.round(s*0.6*k),Math.round(s*0.6*k)).data; let t=0; for(let i=0;i<d.length;i+=4) t+=d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11; return t/(d.length/4); };
    sc.selected=null; frames(2); const off=lum(empty); sc.selected=empty; frames(2); const on=lum(empty);
    need(on>off*1.2,'平面: 夜に、えらんだ建物が明るくならない '+off.toFixed(1)+'→'+on.toFixed(1)); log('平面の夜: えらんだ建物の明るさ '+off.toFixed(0)+' → '+on.toFixed(0));
  }
  at('night'); sc.selected=null;
  if(view3){ log('立体の街 ok'); return; }

  // 7. 家の中: 1部屋ずつ大きく。左右のボタン・横になぞる・下の帯で、となりの部屋へ
  setTime(10); g.go('interior',{uid:home.uid}); frames(3); sc=g.scene;
  const ids=home.residents.map(r=>r.id);
  { const ls=ui.labels(); need(sc.room===0&&sc.sel===ids[0],'はじめの部屋が違う'); need(ls.filter(l=>l.startsWith('部屋:')).length===1,'部屋が1つずつになっていない'); need(ls.includes('部屋▶')&&ls.includes('部屋◀'),'左右のボタンが無い'); }
  at('house');
  tap('部屋▶'); frames(4); at('houseSlide'); frames(16); need(sc.room===1&&sc.sel===ids[1]&&sc.slideT===0,'右のボタンで、となりの部屋へ行かない');
  need(ui.labels().filter(l=>l.startsWith('部屋:')).join()==='部屋:'+ids[1],'見えている部屋が違う');
  tap('部屋▶'); frames(20); tap('部屋▶'); frames(20); need(sc.room===0,'端まで行ったあと、最初の部屋へ回らない');
  tap('部屋◀'); frames(20); need(sc.room===2,'左のボタンで、となりの部屋へ行かない');
  sc.onDrag(-40); sc.onDrag(-40); frames(20); need(sc.room===0,'横になぞっても、となりの部屋へ行かない'); sc.onDrag(90); frames(20); need(sc.room===2,'右へなぞっても、前の部屋へ行かない');
  tap('住人:'+ids[1]); frames(20); need(sc.room===1,'下の帯から、部屋を切り替えられない');
  log('家の中: 1部屋ずつ（'+ids.length+'部屋）。左右のボタン・横になぞる・下の帯で切り替え ok');
  // 住人の絵: 部屋にいる時刻をさがして、大きさを確かめる（これまでは、3部屋並べて高さ128点ほど）
  { let found=null; for(let h=0;h<24&&!found;h++){ setTime(h); g.go('interior',{uid:home.uid}); frames(3); sc=g.scene; for(const id of ids){ if(found) break; if(id!==sc.sel){ tap('住人:'+id); frames(20); } const r=ui.regions.find(x=>x.label==='話す:'+id); if(r) found={id,h,size:r.rect.h}; } }
    need(found,'部屋で起きている住人が見つからない'); need(found.size>=280,'住人の絵が小さい '+found.size); log(`家の中の住人: ${found.id}（${found.h}時）の絵の高さ ${Math.round(found.size)}点`); }
  at('house2');
  // 空き家は、空の1部屋（ボタンなし）
  g.go('interior',{uid:empty.uid}); frames(3); need(!ui.labels().includes('部屋▶'),'空き家に、左右のボタンが出ている'); at('houseEmpty');

  // 8. 店の中: 「この店で作っている物」「在庫」「次ができるまで」
  setTime(10); for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; }
  g.go('interior',{uid:candy.uid}); frames(3); sc=g.scene;
  const P=production(candy);
  { const i=sc.shopInfo; need(i&&i.name===P.name&&i.stock===0&&i.cap===P.cap,'店の中の生産のようすが違う '+JSON.stringify(i)); need(/^あと /.test(i.left),'「次ができるまで」が出ていない: '+i.left); log(`店の中: 作っている物 ${i.name} / 在庫 ${i.stock}/${i.cap} / 次ができるまで「${i.left}」`); }
  candy.stock=1; frames(2);
  at('shop');
  { const before=candy.progress; fake+=6000; frames(40); need(candy.progress>before||candy.stock>1,'店の中を見ている間、生産が進まない'); log('見ている間も進む: 進み '+before.toFixed(1)+' → '+candy.progress.toFixed(1)+'（在庫 '+candy.stock+'）「'+sc.shopInfo.left+'」'); }
  candy.stock=P.cap; frames(2); need(sc.shopInfo.left==='いっぱい','在庫がいっぱいのときの表示が違う: '+sc.shopInfo.left); at('shopFull');
  candy.stock=0; setTime(3); frames(40); need(sc.shopInfo.left==='勤務時間に作る','勤務時間外の表示が違う: '+sc.shopInfo.left);
  g.go('interior',{uid:noWorker.uid}); frames(3); { const i=g.scene.shopInfo; const slow=(CONFIG.town.noWorkerRate||0)>0; /* 店員がいない店も、ゆっくり作る（data/config.js の noWorkerRate）。0なら「店員がいない」 */
    need(slow ? (i.slow&&(/^あと /.test(i.left)||i.left==='いっぱい')) : i.left==='店員がいない','店員のいない店の表示が違う: '+JSON.stringify(i)); log('店の中: いっぱい / 勤務時間に作る / 店員のいない店「'+i.left+'」'+(i.slow?'（ゆっくり作る）':'')+' ok'); }
  at('shopNoWorker');
}
