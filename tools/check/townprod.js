// 街と生産のつながり（追加仕様08 P2）: 生産の一覧から街へ（店をえらぶ・店員をえらぶ・建てる）、街の「生産」ボタン、店の看板、「建てる」の一覧、店の情報
// 平面の街で確かめる。?view=3d を付けると、立体の街で確かめる（CHROME_GL="--use-angle=metal" tools/check.sh "townprod.js&view=3d"）
// 止める場所: signs / focus / assign / panelTool / panelFood / chooser / panelYorozu / build1 / build2 / buildFood / buildArg / buildLocked
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { CONFIG } from '../../data/config.js';
import { ITEM_BY_ID } from '../../data/items.js';
import { TOWN_VIEW } from '../../data/townView.js';
import { newCell } from '../../js/state.js';
import { canPlace, production, sizeOf, townSize } from '../../js/townLogic.js';
import { BUILD_TABS, buildNote, buildTabOf } from '../../js/scenes/town.js';
import { FULL, W } from '../../js/screen.js';
export default async function({g,ui,frames,tap,at,log,q}){
  // 2026-12-15（火）の10時にする
  const Real=Date; const fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const need=(ok,msg)=>{ if(!ok) throw new Error(msg); };
  const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=20000; st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
  const view3=q.get('view')==='3d'; st.settings.townView=view3?'3d':'2d';
  const name=view3?'Town3DScene':'TownScene';
  for(const id of ['zashiki','hanako']) st.idk[id]={count:1,level:5,form:1};
  // 街: はじめの駄菓子屋（河童）とよろず屋（人面犬）に、店員のいない電気屋（道具の店）と、座敷わらしの茶屋（好物の店）を足す
  const cellOf=(x,y)=>st.town.cells.find(c=>c.x===x&&c.y===y);
  const candy=cellOf(5,4), yorozu=cellOf(8,4);
  need(candy&&candy.type==='candy_shop'&&yorozu&&BUILDING_BY_ID[yorozu.type].yorozu,'はじめの街に、駄菓子屋とよろず屋が無い');
  const denki=newCell(st,'denki',3,8,{product:'flashlight'}); const tea=newCell(st,'teahouse',6,8,{product:'mugicha'}); tea.worker='zashiki'; st.town.cells.push(denki,tea);
  for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; }
  const n=townSize(st);
  const open=async(args)=>{ g.go('town',args); need(g.scene.constructor.name===name,'街が開かない: '+g.scene.constructor.name); if(view3){ for(let i=0;i<300&&!g.scene.view;i++) await wait(20); need(g.scene.view,'立体の表示が始まらない'); frames(5); await wait(300); frames(5); } else frames(10); return g.scene; };
  const settle=async()=>{ frames(3); if(view3){ await wait(120); frames(3); } };
  const mid=(c)=>({x:c.x+sizeOf(c)/2,y:c.y+sizeOf(c)/2});
  const centered=(sc,p,tol=0.15)=>{ if(view3){ const c=sc.view.cam; return Math.abs(c.x-(p.x-n/2))<tol && Math.abs(c.z-(p.y-n/2))<tol; } const s=sc.toScreen(p.x,p.y); return Math.abs(s.x-W/2)<tol*sc.ts+1 && Math.abs(s.y-388)<tol*sc.ts+1; };
  // マスのまんなかをタップする
  const tapGrid=(sc,gx,gy)=>{ let p; if(view3){ p=sc.view.project(gx+0.5-n/2,0,gy+0.5-n/2,FULL.w,720); p.x+=FULL.x; } else { p=sc.toScreen(gx+0.5,gy+0.5); } sc.onTap(p.x,p.y); };
  const lastToast=()=>g.toasts.length?g.toasts[g.toasts.length-1].msg:'';

  // ---- 3. 看板: 顔の丸のとなりに、いま作っている品物の絵 ----
  let sc=await open();
  need(sc.selected===null&&sc.mode==='view'&&!sc.chooser,'何も指定しないのに、えらんでいる');
  sc.showAll(); await settle();
  const signs=()=>Object.fromEntries(sc.signs);
  { const s=signs(); log('看板: '+JSON.stringify(s));
    need(s[candy.uid]==='candy','駄菓子屋の看板が違う: '+s[candy.uid]); need(s[denki.uid]==='flashlight','電気屋の看板が違う: '+s[denki.uid]);
    need(s[tea.uid]==='mugicha','茶屋の看板が違う: '+s[tea.uid]); need(s[yorozu.uid]==='yorozu','よろず屋の看板が違う: '+s[yorozu.uid]);
    need(Object.keys(s).length===4,'看板の数が違う（家には出さない）: '+Object.keys(s).length); }
  if(view3){ sc.lookAt(6.5,7.5,true); await settle(); } else { sc.centerOn(6,6.5,1.5); frames(2); }
  at('signs');

  // ---- 5. 店の情報: 何を作るか・1店1品・在庫・次の1個まで（店員がいなくても、ゆっくり） ----
  sc.selected=denki; frames(2);
  { const i=sc.panelInfo; log('電気屋の情報: '+JSON.stringify(i)); need(/1店1品/.test(i.tag)&&i.tag.includes('懐中電灯'),'道具の店の説明が違う: '+i.tag);
    const slow=(CONFIG.town.noWorkerRate||0)>0; need(slow ? (i.slow&&/店員なし・ゆっくり/.test(i.left)&&/^次まで /.test(i.left)) : i.left==='店員がいない','店員のいない店の「次まで」が違う: '+i.left);
    const ls=ui.labels(); need(ls.includes('店員')&&ls.includes('受け取る')===false,'電気屋のボタンが違う: '+ls.join(',')); need(!ls.includes('作るもの'),'1店1品の店に「作るもの」が出ている'); }
  at('panelTool');
  denki.stock=production(denki).cap; frames(2); need(/^いっぱい/.test(sc.panelInfo.left),'在庫がいっぱいのときの表示が違う: '+sc.panelInfo.left); need(ui.labels().includes('受け取る'),'「受け取る」が出ない'); denki.stock=0;
  sc.selected=tea; frames(2);
  { const i=sc.panelInfo; log('茶屋の情報: '+JSON.stringify(i)); need(/好物の店/.test(i.tag)&&/3種類/.test(i.tag),'好物の店の説明が違う: '+i.tag); need(i.left&&!i.slow,'店員のいる店の「次まで」が出ない'); need(ui.labels().includes('作るもの'),'「作るもの」が無い'); }
  at('panelFood');
  // 作るものを変えると、看板が変わる（3種類まで）
  tap('作るもの'); frames(2);
  { const ls=ui.labels().filter(l=>l.startsWith('作る:')); need(ls.length===BUILDING_BY_ID.teahouse.products.length&&ls.length<=3,'作るものの数が違う '+ls.join(',')); }
  at('chooser');
  tap('作る:karasen'); await settle(); need(production(tea).id==='karasen'&&!sc.chooser,'作るものが変わらない');
  sc.selected=null; sc.showAll(); await settle();
  need(signs()[tea.uid]==='karasen','作るものを変えても、看板が変わらない: '+signs()[tea.uid]); log('看板: 茶屋を 麦茶 → '+ITEM_BY_ID.karasen.name+' に変えると、看板も変わる ok');
  // よろず屋: 「道具を買う」で、生産の一覧（道具）へ
  sc.selected=yorozu; frames(2); need(ui.labels().includes('道具を買う')&&!ui.labels().includes('受け取る'),'よろず屋のボタンが違う: '+ui.labels().join(','));
  if(view3){ sc.lookAt(mid(yorozu).x,mid(yorozu).y,true); await settle(); } else { sc.lookAt(mid(yorozu).x,mid(yorozu).y,true); frames(2); }
  at('panelYorozu');
  tap('道具を買う'); frames(3);
  need(g.scene.constructor.name==='ProduceScene'&&g.scene.tab==='tool'&&g.scene.returnTo==='town','「道具を買う」で、生産の一覧（道具）が開かない');
  { const before=st.items.camera||0; tap('買う:camera'); need((st.items.camera||0)===before+1,'よろず屋で買えない'); log('よろず屋: 「道具を買う」→ 生産の一覧（道具）→ カメラを1個買える ok'); }

  // ---- 2. 街の「生産」ボタン ----
  tap('街へ'); if(view3){ for(let i=0;i<300&&!g.scene.view;i++) await wait(20); } await settle(); sc=g.scene; need(sc.constructor.name===name,'「街へ」で街へ戻らない');
  { const r=ui.regions.find(x=>x.label==='生産'); need(r,'街に「生産」のボタンが無い'); need(r.rect.x>=0&&r.rect.x+r.rect.w<=W&&r.rect.y>=60,'「生産」のボタンが画面の外');
    for(const o of ui.regions){ if(o===r||!o.button) continue; const a=r.rect,b=o.rect; need(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'「生産」のボタンが、ほかのボタンに重なる: '+o.label); } }
  tap('生産'); frames(3); need(g.scene.constructor.name==='ProduceScene'&&g.scene.returnTo==='town','「生産」で、生産の一覧が開かない'); log('街の「生産」ボタン → 生産の一覧（街へ戻れる） ok');

  // ---- 1. 生産の一覧から: 店員のいない店 → その店をえらんで、店員をえらぶ窓 ----
  tap('生産:flashlight'); if(view3){ for(let i=0;i<300&&!g.scene.view;i++) await wait(20); } await settle(); sc=g.scene;
  need(sc.constructor.name===name,'行をタップしても街へ行かない'); need(sc.selected===denki&&sc.glow&&sc.glow.cell===denki,'えらんだ店が、えらばれて光っていない'); need(centered(sc,mid(denki)),'えらんだ店が、まんなかに来ていない');
  if(view3) need(sc.view.cam.dist<=TOWN_VIEW.focusDist+0.01,'立体: 視点が遠い '+sc.view.cam.dist); else need(sc.cam.zoom>=TOWN_VIEW.focusZoom-0.001,'平面: 拡大率が小さい '+sc.cam.zoom);
  need(sc.chooser==='worker','店員をえらぶ窓が開かない'); at('assign');
  tap('店員:hanako'); frames(2); need(denki.worker==='hanako'&&!sc.chooser,'店員を置けない'); log('生産の一覧 → 店員のいない電気屋 → 店員をえらぶ窓 → 花子さんを置く ok');
  // focus だけ: 店をえらんで光らせる（窓は開かない）
  sc=await open({focus:tea.uid,returnTo:'home'});
  need(sc.selected===tea&&sc.glow&&sc.glow.cell===tea&&!sc.chooser&&sc.mode==='view','focus: 店がえらばれていない'); need(centered(sc,mid(tea)),'focus: 店がまんなかに来ていない'); log('focus: 茶屋をえらんで、まんなかに光らせる ok');
  at('focus');
  sc=await open({focus:999999}); need(sc.selected===null&&sc.mode==='view','無い建物を指定したとき、ふつうに開かない');
  // 店員のいる店の行は、店員の窓を開かない
  g.go('produce',{returnTo:'town'}); frames(3); tap('生産:candy'); if(view3){ for(let i=0;i<300&&!g.scene.view;i++) await wait(20); } await settle(); sc=g.scene; need(sc.selected===candy&&!sc.chooser,'店員のいる店で、店員の窓が開いた');

  // ---- 1. 生産の一覧から: まだ無い店 → その店を建てる画面 ----
  g.go('produce',{returnTo:'town'}); frames(3); tap('生産:camera'); if(view3){ for(let i=0;i<300&&!g.scene.view;i++) await wait(20); } await settle(); sc=g.scene;
  need(sc.constructor.name===name&&sc.mode==='build'&&sc.buildType==='shashin','まだ無い店の行で、建てる画面にならない: '+sc.mode+' '+sc.buildType);
  need(sc.buildTab==='道具の店'&&ui.labels().includes('建物:shashin'),'建てる一覧に、えらんだ店が出ていない'); at('buildArg');
  { let spot=null; out: for(let y=8;y<n-2;y++) for(let x=1;x<n-2;x++) if(canPlace(st,BUILDING_BY_ID.shashin,x,y)){ spot={x,y}; break out; }
    need(spot,'置く場所が無い'); const before=st.town.cells.length; tapGrid(sc,spot.x,spot.y); frames(2); const c=st.town.cells.find(x=>x.type==='shashin');
    need(st.town.cells.length===before+1&&c,'場所をタップしても建たない'); need(production(c).id==='camera','建てた店の作るものが違う'); log('生産の一覧 → まだ無い写真館 → 建てる画面（写真館をえらんだ状態）→ 場所をタップで建つ（'+c.x+','+c.y+'） ok'); }
  tap('おわる'); frames(2);
  // まだ建てられない建物: 一覧はその建物のページを開き、理由を知らせる
  sc=await open({build:'cityhall'});
  need(sc.mode==='build'&&sc.buildTab==='施設'&&ui.labels().includes('建物:cityhall'),'建てられない建物の一覧が、その建物のページでない'); need(/市役所は、/.test(lastToast()),'建てられない理由を知らせていない: '+lastToast()); log('まだ建てられない市役所: 「'+lastToast()+'」'); at('buildLocked');
  tap('おわる'); frames(2);

  // ---- 4. 「建てる」の一覧: 分類ごとにページで送って、ぜんぶの建物にたどり着ける ----
  g.toasts.length=0; sc=await open(); tap('建てる'); frames(2); need(sc.mode==='build','「建てる」に入れない');
  const seen=new Set(); let pagesAll=0;
  for(const tabName of BUILD_TABS){
    tap('建てる:'+tabName); frames(2); const first=ui.labels().filter(l=>l.startsWith('建物:')).join();
    for(let k=0;k<12;k++){
      for(const r of ui.regions.filter(x=>x.label.startsWith('建物:'))){ const id=r.label.slice(3); need(buildTabOf(BUILDING_BY_ID[id])===tabName,'分類が違う: '+id); seen.add(id);
        need(r.rect.x>=0&&r.rect.x+r.rect.w<=W-150&&r.rect.y+r.rect.h<=720,'一覧の枠が、画面や「おわる」からはみ出す: '+id+' '+JSON.stringify(r.rect)); }
      pagesAll++; if(tabName==='道具の店'&&k===0) at('build1'); if(tabName==='道具の店'&&k===1) at('build2'); if(tabName==='好物の店'&&k===0){ tap('建物:teahouse'); frames(2); at('buildFood'); }
      if(!ui.labels().includes('▶')) break; tap('▶'); frames(2); if(ui.labels().filter(l=>l.startsWith('建物:')).join()===first) break;
    }
  }
  { const miss=BUILDINGS.filter(b=>!seen.has(b.id)).map(b=>b.id); need(!miss.length,'一覧に出てこない建物: '+miss.join(','));
    const shops=BUILDINGS.filter(b=>b.kind==='shop'); need(shops.length===33&&shops.every(b=>seen.has(b.id)),'店が33軒そろっていない: '+shops.length);
    const count=Object.fromEntries(BUILD_TABS.map(t=>[t,BUILDINGS.filter(b=>buildTabOf(b)===t).length]));
    log('建てる一覧: '+BUILDINGS.length+'種類（店'+shops.length+'軒）にたどり着ける。分類 '+JSON.stringify(count)+' / 1ページ '+sc.palettePer()+'個・ぜんぶで'+pagesAll+'ページ');
    // 店は、何を作るかを書く
    for(const b of shops){ const note=buildNote(b); for(const id of b.products) need(note.includes(ITEM_BY_ID[id].name),'説明に品物の名前が無い: '+b.id+' '+note); if(b.products.length===1&&ITEM_BY_ID[b.products[0]].tool) need(/1店1品/.test(note),'道具の店の説明に「1店1品」が無い: '+b.id); need(b.products.length<=3,'品物が3種類より多い: '+b.id); }
    need(/買える/.test(buildNote(BUILDING_BY_ID.workshop)),'よろず屋の説明が違う'); log('説明の例: 電気屋「'+buildNote(BUILDING_BY_ID.denki)+'」 茶屋「'+buildNote(BUILDING_BY_ID.teahouse)+'」 よろず屋「'+buildNote(BUILDING_BY_ID.workshop)+'」'); }
  tap('おわる'); frames(2); need(sc.mode==='view','「おわる」で戻らない');
  log(view3?'立体の街 ok':'平面の街 ok');
}
