// 追加仕様08（大型アップデート）の前のセーブが、そのまま読めて、遊べるか。
// 1. 追加仕様03より前のコードで作ったセーブ（old_save_v02.json） 2. 大型アップデートの直前の形のセーブ（newState から新しい項目を外したもの）
// それぞれ: 読める／道具・店・編成・朧車が正しく移る（js/state.js の normalize）／主な画面（ホーム・街・生産・朧車・編成・育成・図鑑・うわさ・地図・戦闘）が止まらずに開く。
// 使い方: tools/check.sh oldsave08.js
import { newState, newCell, loadState, saveState, carInfo, carStats, carTotal } from '../../js/state.js';
import * as S from '../../js/state.js';
import { canPlace } from '../../js/townLogic.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { ITEMS } from '../../data/items.js';
import { IDK_BY_ID } from '../../data/idk.js';
import { CONFIG } from '../../data/config.js';
import { autoPlay } from '../sim.mjs';
export default async function({g,ui,frames,tap,at,log,q}){
  const KEY='mikakunin-daitoshi-save-v2';
  const ok=(name,v)=>{ log((v?'ok ':'NG ')+name); if(!v) throw new Error(name); };
  const TOOLS=ITEMS.filter(it=>it.tool).map(it=>it.id), EACH=CONFIG.town.toolboxEach;
  const NEW_KEYS=['car','toolbox','news','revealed','revealedIn','fav','listView','parties'], NEW_SET=['battleSpeed','fx','townNames'];
  ok('道具は何種類かある（'+TOOLS.length+'種類）', TOOLS.length>3);

  // 「つづきから」で読みこんで、主な画面を順に開く。どれかが例外を出せば、この確認は FAIL になる
  const openAll=(name)=>{
    g.go('title'); frames(2); ok(name+': 「つづきから」が押せる', ui.labels().includes('つづきから')); tap('つづきから'); frames(3);
    if(g.scene.constructor.name==='AwayScene'){ tap('るすをとじる'); frames(2); }
    ok(name+': ホームが開く', g.scene.constructor.name==='HomeScene'); frames(20);
    const st=g.state; st.battleTip=true; st.settings.townView='2d'; // 立体の街は town3d.js で確かめる（ここは画面の作りだけ）
    ok(name+': お知らせ（店が新しくなった）は、ホームで一度だけ出て消える', st.news.length===0 && g.toasts.some(t=>/店が新しくなりました/.test(t.msg)));
    const want={town:'TownScene',produce:'ProduceScene',car:'CarScene',formation:'FormationScene',training:'TrainingScene',zukan:'ZukanScene',rumor:'RumorScene',map:'MapScene'};
    const seen=[];
    for(const [sc,cls] of Object.entries(want)){
      g.go(sc); frames(6);
      if(g.scene.constructor.name==='StoryScene'){ tap('とばす'); frames(3); } // 章のはじめの紙芝居
      ok(name+': '+sc+' が開く（'+g.scene.constructor.name+'）', g.scene.constructor.name===cls); frames(20); seen.push(sc);
      if(sc==='produce'){ if(ui.labels().includes('生産の好物')){ tap('生産の好物'); frames(3); } }
      if(sc==='car'){ ok(name+': 朧車の画面で、まだ上げていない項目（提灯）を強化できる', ui.labels().includes('強化:lantern')); const o=st.orbs; tap('強化:lantern'); ok(name+': 提灯が1段階上がり、霊玉が減る', st.car.lantern===1 && st.orbs<o); }
      if(sc==='training'){ const id=st.party[0]; g.go('training',{focus:id}); frames(6); ok(name+': 育成が編成の先頭を開く', g.scene.focus===id); }
      if(sc==='zukan'){ const id=st.party[0]; if(ui.labels().includes('図鑑:'+id)){ tap('図鑑:'+id); frames(4); tap('とじる'); } }
      if(stopAt===name+'-'+sc) at(stopAt);
    }
    // 戦闘を1回（1-1 を自動で。勝ち負けは問わない。決着まで止まらないこと）
    g.go('battle',{mode:'invasion',stageId:'1-1'}); frames(3); ok(name+': 戦闘が開く', g.scene.constructor.name==='BattleScene');
    const sc=g.scene,b=sc.battle; let n=0; while(!b.result&&b.time<240){ sc.update(1/30); if(n++%6===0) autoPlay(b); if(n%300===0) frames(1); }
    ok(name+': 戦闘が決着まで進む（'+b.result+' '+Math.round(b.time)+'秒・場の上限 '+b.fieldMax+'）', !!b.result && b.fieldMax===carInfo(st).fieldMax);
    frames(40); tap('結果を見る'); frames(3); ok(name+': 結果の画面', g.scene.constructor.name==='ResultScene'); ui.tapLabel('めくる'); frames(3); tap('ホームへ'); frames(3);
    while(g.scene.constructor.name==='StoryScene'){ tap('とばす'); frames(2); }
    ok(name+': ホームへ戻る', g.scene.constructor.name==='HomeScene');
    g.save(); const again=loadState(); ok(name+': 保存し直して、もう一度読める（道具箱は二重に配らない）', !!again && again.toolbox===true && TOOLS.every(id=>again.items[id]===g.state.items[id]) && !again.news.includes('shops08'));
    log(name+': 開いた画面 home,'+seen.join(',')+',battle,result');
  };
  const stopAt=q.get('stop')||'';

  // ---- 1. old_save_v02.json（追加仕様03より前。全クリア・15体が第3形態・朧車 carLevel 0） ----
  {
    const raw=await (await fetch('tools/check/old_save_v02.json')).text(); const old=JSON.parse(raw);
    ok('v02: 新しい項目を持っていない', NEW_KEYS.every(k=>!(k in old)) && NEW_SET.every(k=>!(k in old.settings)));
    localStorage.clear(); localStorage.setItem(KEY,raw); const s=loadState();
    ok('v02: 読める', !!s && s.orbs===old.orbs && S.restoredFrom===null);
    ok('v02: 仲間と編成はそのまま', Object.keys(s.idk).length===Object.keys(old.idk).length && JSON.stringify(s.party)===JSON.stringify(old.party));
    ok('v02: 持っていた道具・好物はそのまま、持っていない道具にだけ'+EACH+'個', s.toolbox===true && s.items.cucumber===2 && s.items.bone_meat===2 && TOOLS.every(id=>s.items[id]===((old.items[id]||0)>0?old.items[id]:EACH)));
    ok('v02: 朧車は強化なし（carLevel 0）', carTotal(s)===0 && JSON.stringify(carInfo(s))===JSON.stringify(carStats({})));
    ok('v02: 設定に新しい項目が入る', s.settings.battleSpeed===1 && s.settings.fx==='normal' && s.settings.townNames===false && s.settings.townView===old.settings.townView);
    ok('v02: お知らせが1つ入る', s.news.length===1 && s.news[0]==='shops08');
    const shops=s.town.cells.filter(c=>BUILDING_BY_ID[c.type].kind==='shop');
    ok('v02: 店が作る品物は、どれもいまの店の品（'+shops.map(c=>c.type+'='+c.product).join(' ')+'）', shops.every(c=>{ const p=BUILDING_BY_ID[c.type].products||[]; return p.length?p.includes(c.product):c.product==null; }));
    ok('v02: 建物の数はそのまま', s.town.cells.length===old.town.cells.length);
    ok('v02: 案内と初回の説明は済み', s.guide.done===true && s.guide.tips.all===true);
    openAll('v02');
  }

  // ---- 2. 大型アップデートの直前の形（新しい項目が無い。朧車は carLevel、店は前の割り当て） ----
  {
    const old=JSON.parse(JSON.stringify(newState())); const now=Date.now();
    for(const k of NEW_KEYS) delete old[k]; for(const k of NEW_SET) delete old.settings[k];
    old.carLevel=3; old.orbs=2468; old.items={candy:7,camera:1};
    for(const id of ['zashiki','hanako']) old.idk[id]={count:1,level:8,form:1};
    old.party=['kappa','no_such_idk','nessie','zashiki','jinmenken']; // 無いid・持っていない仲間がまざっている
    // 前の割り当ての店: 工房（いまのよろず屋）がカメラを5個、八百屋がりんごを4個、食堂が品物をえらばずに小豆飯を6個
    const ws=old.town.cells.find(c=>c.type==='workshop'); ok('pre08: はじめの街に工房（よろず屋）がある', !!ws); Object.assign(ws,{product:'camera',stock:5,progress:0.5});
    const put=(type,extra)=>{ const def=BUILDING_BY_ID[type]; for(let y=0;y<40;y++) for(let x=0;x<40;x++) if(canPlace(old,def,x,y)){ const c=newCell(old,type,x,y); Object.assign(c,extra); old.town.cells.push(c); return c; } throw new Error('置き場が無い: '+type); };
    const gg=put('greengrocer',{product:'apple',stock:4}), dn=put('diner',{product:null,stock:6}), bt=put('butcher',{product:'bone_meat',stock:9,worker:'zashiki'});
    const candy=old.town.cells.find(c=>c.type==='candy_shop'); const candyStock=candy.stock, candyWorker=candy.worker;
    ok('pre08: 前の形になっている', NEW_KEYS.every(k=>!(k in old)) && NEW_SET.every(k=>!(k in old.settings)));
    localStorage.clear(); localStorage.setItem(KEY,JSON.stringify(old)); const s=loadState(); const f=(c)=>s.town.cells.find(x=>x.uid===c.uid);
    ok('pre08: 読める', !!s && s.orbs===2468 && S.restoredFrom===null);
    // 道具
    ok('pre08: 工房のカメラ5個は持ち物へ（1+5=6）。よろず屋は何も作らない', s.items.camera===6 && f(ws).stock===0 && f(ws).product==null && f(ws).progress===0);
    ok('pre08: 持っていた物はそのまま、持っていない道具にだけ'+EACH+'個', s.items.candy===7 && TOOLS.every(id=>s.items[id]===(id==='candy'?7:id==='camera'?6:EACH)) && s.toolbox===true);
    // 店
    ok('pre08: 八百屋のりんご4個は持ち物へ。八百屋は、きゅうりを作る', s.items.apple===4 && f(gg).product==='cucumber' && f(gg).stock===0);
    ok('pre08: 食堂（品物をえらんでいない＝小豆飯）は、在庫も品物もそのまま', f(dn).stock===6 && f(dn).product==null);
    ok('pre08: 肉屋（前と同じ品）は、在庫・店員もそのまま', f(bt).stock===9 && f(bt).product==='bone_meat' && f(bt).worker==='zashiki');
    ok('pre08: 駄菓子屋はそのまま', f(candy).stock===candyStock && f(candy).worker===candyWorker && f(candy).product==='candy');
    ok('pre08: 建物は減らない', s.town.cells.length===old.town.cells.length);
    ok('pre08: 品物は何も失わない（店の在庫＋持ち物の合計が、配った道具のぶんだけ増える）', (()=>{ const sum=(st)=>Object.values(st.items).reduce((a,v)=>a+v,0)+st.town.cells.reduce((a,c)=>a+(c.stock||0),0); const given=TOOLS.filter(id=>id!=='candy'&&id!=='camera').length*EACH; return sum(s)===sum(old)+given; })());
    // 編成
    ok('pre08: 編成は、持っている仲間だけが順のまま残る（'+s.party.join(',')+'）', JSON.stringify(s.party)===JSON.stringify(['kappa','zashiki','jinmenken']) && s.party.every(id=>IDK_BY_ID[id]&&s.idk[id]));
    { const e=JSON.parse(JSON.stringify(old)); e.party=['no_such_idk']; localStorage.setItem(KEY,JSON.stringify(e)); const s3=loadState(); ok('pre08: 編成が空になるときは、持っている仲間を1体入れる', s3.party.length===1 && !!s3.idk[s3.party[0]]); localStorage.setItem(KEY,JSON.stringify(old)); }
    // 朧車
    const car=carInfo(s), base=carStats({});
    ok('pre08: 朧車 carLevel 3 → 霊力のわき・うつわ・車体が6段階ずつ（ほかは0）', JSON.stringify(s.car)===JSON.stringify({regen:6,cap:6,body:6}) && carTotal(s)===18);
    ok('pre08: 朧車は前より弱くならない（体力 '+base.hp+'→'+car.hp+' 霊力の上限 '+base.cap+'→'+car.cap+' 回復 '+base.regen+'→'+car.regen+'）', car.hp>base.hp && car.cap>base.cap && car.regen>base.regen && car.fieldMax===base.fieldMax);
    { const e=JSON.parse(JSON.stringify(old)); e.carLevel=9; localStorage.setItem(KEY,JSON.stringify(e)); const s3=loadState(); ok('pre08: おかしな carLevel は上限（4→8段階）で止まる', s3.car.regen===8 && s3.car.body===8); delete e.carLevel; localStorage.setItem(KEY,JSON.stringify(e)); ok('pre08: carLevel が無ければ強化なし', carTotal(loadState())===0); localStorage.setItem(KEY,JSON.stringify(old)); }
    // 設定・お知らせ・そのほか
    ok('pre08: 設定に新しい項目が入り、前の設定は残る', s.settings.battleSpeed===1 && s.settings.fx==='normal' && s.settings.townNames===false && s.settings.volume===old.settings.volume && s.settings.shake===old.settings.shake);
    ok('pre08: お知らせが1つ入る', s.news.length===1 && s.news[0]==='shops08');
    ok('pre08: はじめの案内の進みは、そのまま', JSON.stringify(s.guide)===JSON.stringify(old.guide));
    openAll('pre08');
    const st=g.state;
    ok('pre08: 開いたあと、うわさの解放（revealed）が作られていて、持っている仲間をふくむ', Array.isArray(st.revealed) && Object.keys(st.idk).every(id=>st.revealed.includes(id)));
    ok('pre08: 開いたあとも、編成は持っている仲間だけ', st.party.length>0 && st.party.every(id=>st.idk[id]));
  }
  log('done');
}
