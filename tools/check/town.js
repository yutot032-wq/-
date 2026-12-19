// 街: 設置物の移動・撤去、土地の購入、家と店、1日の生活、勤務時間だけの生産、機嫌、家具、セーブ
import { exportCode, importCode, loadState } from '../../js/state.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { cellAt, townSize, landCost, furnitureOf, productionRate, mood, activityOf, affinityOf, unlockText, dutySeconds, homeOf, jobOf, tickTown, wishOk, roomOf, vacancy, moveIn } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log,q,stop}){
  // 時計を自由に動かせるようにする（2026-12-15 は火曜）
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const setTime=(d,h,m=0)=>{ fake=new Real(2026,11,d,h,m,0).getTime(); };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); g.state.battleTip=true;
  const st=g.state; st.orbs=20000; st.idk.zashiki={count:1,level:5,form:1};
  for(const c of st.town.cells) c.last=fake;
  tap('街'); frames(40); at('town');
  let sc=g.scene; const tapCell=(x,y)=>{ sc=g.scene; const p=sc.toScreen(x,y); frames(1); if(!ui.tap(p.x,p.y+12*sc.cam.zoom)) sc.onTap(p.x,p.y+12*sc.cam.zoom); frames(1); };
  const acts=()=>['jinmenken','kappa','zashiki'].map(id=>id+':'+activityOf(st,id)).join(' ');
  log('火曜10時 '+acts()+' / 家 '+st.town.cells.filter(c=>c.residents.length).map(c=>c.type+'='+c.residents.map(r=>r.id).join('+')).join()+' / 店 '+st.town.cells.filter(c=>c.worker).map(c=>c.type+'='+c.worker).join());
  // 1. すべての設置物を移動・撤去できる
  const kinds=[['grass',5,5],['tree',0,0],['road',5,3],['pond',3,1],['park',5,4]];
  for(const [type,x,y] of kinds){ tapCell(x,y); if(g.scene.selected?.type!==type) throw new Error('選べない: '+type); tap('移動'); tapCell(4,5); const moved=cellAt(st,4,5)?.type===type; tapCell(4,5); tap('撤去'); log(type+' 移動 '+moved+' 撤去 '+!cellAt(st,4,5)); }
  // 建物（背の高い絵の上の方をタップしても選べる）
  { sc=g.scene; const p=sc.toScreen(4,2); sc.onTap(p.x,p.y-30); frames(1); log('工房を絵の上の方で選ぶ '+(sc.selected?.type==='workshop')); tap('移動'); tapCell(4,0); log('工房 移動 '+(cellAt(st,4,0)?.type==='workshop')); }
  tapCell(4,0); tap('撤去'); frames(1); at('confirm'); log('店員のいる店は確認が出る '+ui.labels().includes('撤去する')); tap('やめる'); tap('とじる');
  // 2. 土地の購入
  const c0=landCost(st); tap('土地を買う'); const c1=landCost(st); tap('土地を買う'); log(`土地 ${townSize(st)}マス 値段 ${c0}→${c1}→${landCost(st)}`); frames(2); at('land');
  // 3. 家と店: 座敷わらしに古い家と、得意な駄菓子屋の仕事を与える
  tap('建てる'); tap('▶'); tap('建物:old_house'); tapCell(6,2); tap('▶'); tap('建物:greengrocer'); tapCell(5,2); tap('おわる');
  tapCell(6,2); tap('住人'); frames(1); at('ownerChooser'); tap('住人:zashiki'); frames(1); log('割り当て画面の空き '+vacancy(cellAt(st,6,2))); tap('とじる');
  tapCell(2,2); tap('店員'); frames(1); at('workerChooser'); tap('店員:zashiki'); tap('とじる');
  tapCell(5,2); log('働き手のいない店 '+(g.scene.selected.worker===null)); tap('店員'); tap('店員:kappa'); tap('とじる');
  log('相性 '+['zashiki','kappa','jinmenken'].map(id=>id+':'+affinityOf(id,'candy_shop')).join(' ')+' / 製材所 '+unlockText(st,BUILDING_BY_ID.sawmill)+' 銭湯 '+unlockText(st,BUILDING_BY_ID.bathhouse)); log('zashiki 家 '+homeOf(st,'zashiki').type+' 店 '+jobOf(st,'zashiki').type+' / kappa 店 '+jobOf(st,'kappa').type+' 家 '+homeOf(st,'kappa').type+' / 住みたい場所 '+wishOk(st,homeOf(st,'zashiki'),'zashiki'));
  log('機嫌 zashiki '+JSON.stringify(mood(st,'zashiki').items.map(i=>i.ok?1:0))+' 速さ 駄菓子屋 '+productionRate(st,cellAt(st,2,2)).toFixed(2)+' 八百屋 '+productionRate(st,cellAt(st,5,2)).toFixed(2));
  // 4. 1日の生活: 時刻を進めると行き先が変わり、歩いて移動する
  const where=()=>Object.entries(g.scene.walkers).map(([id,w])=>`${id}:${w.act}${w.inside&&!w.moving?'(中)':w.moving?'(歩)':'(外)'}`).join(' ');
  g.scene.tick=1; frames(60); log('10時 '+where()); at('work');
  setTime(15,12,10); g.scene.tick=1; frames(3); log('12時10分 '+where()); frames(200); at('lunch');
  setTime(15,17,30); g.scene.tick=1; frames(3); log('17時半 '+where()); frames(90); at('walking'); for(let i=0;i<40;i++) frames(30); log('着いたあと '+where()+' 吹き出し '+Object.values(g.scene.walkers).some(w=>w.sayT>0)); at('free');
  setTime(15,23,0); g.scene.tick=1; frames(400); log('23時 '+where()); at('night');
  setTime(16,10,0); log('水曜10時（河童の休日） '+acts());
  // 5. 生産は勤務時間だけ。閉じていた間のぶんも時間割と休日から計算する
  const reset=()=>{ for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; } };
  setTime(15,10,0); reset(); setTime(15,10,20); tickTown(st); const s1=cellAt(st,2,2).stock;
  setTime(15,22,0); reset(); setTime(16,6,0); tickTown(st); const s2=cellAt(st,2,2).stock;
  log(`駄菓子屋: 勤務中の20分で ${s1}個 / 夜22時〜翌朝6時で ${s2}個 / 1日の勤務 ${dutySeconds('zashiki', new Real(2026,11,15,0,0).getTime(), new Real(2026,11,16,0,0).getTime())/3600}時間`);
  for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; } setTime(18,9,0); tickTown(st); log('3日後 八百屋 '+cellAt(st,5,2).stock+'（河童は水曜が休み）');
  setTime(18,10,0); g.scene.tick=1; frames(3); at('stock');
  { sc=g.scene; const before=st.items.cucumber||0; frames(1); ui.tapLabel('受け取る:greengrocer'); frames(1); log('店をタップして受け取る きゅうり '+before+'→'+st.items.cucumber); }
  // 7. 家具は住んだ日数で1つずつ
  const oh=cellAt(st,6,2); const zr=roomOf(oh,'zashiki'); log('住んで0日の家具 '+furnitureOf(zr).floor.length); zr.movedIn-=3*86400000; log('住んで3日の家具 '+furnitureOf(zr).floor.map(f=>f.id).join());
  // 家の中・店の中
  setTime(18,10,0); tapCell(2,2); tap('中に入る'); frames(3); at('shopWork');
  setTime(18,12,20); g.go('interior',{uid:cellAt(st,2,2).uid}); frames(3); at('shopLunch');
  setTime(18,2,0); g.go('interior',{uid:cellAt(st,6,2).uid}); frames(3); at('houseSleep');
  setTime(18,10,0); g.go('interior',{uid:cellAt(st,6,2).uid}); frames(3); at('houseAway'); tap('家具を贈る'); tap('家具:plant'); log('贈った家具 '+JSON.stringify(zr.gifts));
  // 8. 1軒に3体まで同居。部屋は住人ごと。相性の良い組み合わせ（座敷わらしと花子さん）だけ、両者の機嫌が上がる
  st.idk.hanako={count:1,level:5,form:1}; st.idk.ittan={count:1,level:5,form:1}; st.idk.tsuchinoko={count:1,level:5,form:1};
  const mv=(id)=>mood(st,id).level; const co=(id)=>mood(st,id).items.find(i=>i.label.startsWith('同居')).ok;
  const zBefore=mv('zashiki'); setTime(18,10,0); g.go('town'); frames(5); tapCell(6,2); tap('住人'); frames(1);
  tap('住人:ittan'); frames(1); const zWithOther=mv('zashiki'); log('相性の無い同居: 座敷わらしの機嫌 '+zBefore+'→'+zWithOther+' 同居の条件 '+co('zashiki')+'/'+co('ittan'));
  tap('住人:hanako'); frames(1); at('ownerChooserFull'); log('花子さんと同居: 座敷わらし 同居 '+co('zashiki')+' 花子さん 同居 '+co('hanako')+' 一反木綿 同居 '+co('ittan')+' / 空き '+vacancy(oh)+' / 住人 '+oh.residents.map(r=>r.id).join());
  log('4体目はえらべない '+!ui.labels().includes('住人:tsuchinoko')+' / moveIn '+moveIn(st,oh,'tsuchinoko')+' / 河童は元の家のまま '+homeOf(st,'kappa').type);
  tap('とじる'); frames(2); at('housePanel3');
  setTime(18,2,0); g.go('interior',{uid:oh.uid}); frames(3); at('house3Sleep');
  setTime(18,19,0); roomOf(oh,'hanako').movedIn-=5*86400000; g.go('interior',{uid:oh.uid}); frames(3); tap('住人:hanako'); frames(2); at('house3Evening');
  tap('家具を贈る'); frames(1); at('gift3'); tap('家具:plant'); log('花子さんに贈った家具 花子 '+JSON.stringify(roomOf(oh,'hanako').gifts)+' 座敷 '+JSON.stringify(zr.gifts)+' / 部屋ごとの家具 '+oh.residents.map(r=>r.id+':'+furnitureOf(r).floor.length+'+'+furnitureOf(r).wall.length).join(' '));
  // 引っ越すと家具は持っていく。出ると家に残り、次の住人の部屋へ
  g.go('town'); frames(5); tapCell(0,2); tap('住人'); frames(1); tap('住人:hanako'); frames(1); log('引っ越し: 花子さんの家 '+homeOf(st,'hanako').type+' 家具 '+JSON.stringify(roomOf(homeOf(st,'hanako'),'hanako').gifts)+' 古い家 '+oh.residents.map(r=>r.id).join()+' 同居 '+co('zashiki')); tap('住人:hanako'); frames(1); log('出たあと 家に残る '+JSON.stringify(cellAt(st,0,2).gifts)+' 家なし '+!homeOf(st,'hanako')); tap('住人:hanako'); frames(1); log('入り直し '+JSON.stringify(roomOf(cellAt(st,0,2),'hanako').gifts)+' 家の残り '+cellAt(st,0,2).gifts); at('house2Chooser'); tap('とじる');
  g.go('interior',{uid:cellAt(st,0,2).uid}); frames(3); at('house2');
  g.go('interior',{uid:cellAt(st,4,0).uid}); frames(3); at('shopClosed'); tap('ホーム');
  // セーブと引き継ぎコード
  g.save(); const loaded=loadState(); log('save ok '+(loaded && loaded.town.cells.length===st.town.cells.length && loaded.town.bought===2));
  const code=exportCode(st); log('code roundtrip '+(JSON.stringify(importCode(code))===JSON.stringify(loadState())));
  // 以前のセーブ（店の「持ち主」）の読み替え
  const old=JSON.parse(JSON.stringify(st)); const shop=old.town.cells.find(c=>c.type==='candy_shop'); shop.owner=shop.worker; delete shop.worker; const mig=importCode(exportCode(old)); const oc=old.town.cells.find(c=>c.type==='old_house'); oc.owner='zashiki'; oc.movedIn=123; oc.gifts=['plant']; delete oc.residents; const mig2=importCode(exportCode(old)).town.cells.find(c=>c.type==='old_house');
  log('旧セーブの読み替え '+(mig.town.cells.find(c=>c.type==='candy_shop').worker==='zashiki')+' / 家の持ち主→住人 '+JSON.stringify(mig2.residents)+' owner '+('owner' in mig2));
}
