// 通し確認: 新規開始 → 冒頭 → 最初の戦闘 → 噂 → 調査 → 腕試し → 仲間化 → 街 → 家と店の割り当て → 生産 → 育成 → 形態変化 → 侵攻
// → セーブ・読み込み・引き継ぎコード → 時刻（朝・昼・夕・夜・休日）→ 閉じて24時間後の生産。
// 使い方: tools/check.sh full.js ／ 画像: tools/shot.sh <出力先> full.js <止める場所> "&quiet=1&h=22"（h=時刻、d=日。15日が火曜、20日が日曜）
import { SCENARIOS, autoPlay } from '../sim.mjs';
import { exportCode, importCode, loadState, timeOfDay, unitDef } from '../../js/state.js';
import { activityAt, cellAt, homeOf, jobOf, mood, production, tickTown } from '../../js/townLogic.js';
import { IDKS } from '../../data/idk.js';
export default async function({g,ui,frames,tap,at,log,q}){
  // 時計を自由に動かせるようにする（2026-12-15 は火曜）
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime(); // 通しの間は火曜10時。最後の画面だけ、?d=日&h=時 の時刻にする
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const setTime=(d,h,m=0)=>{ fake=new Real(2026,11,d,h,m,0).getTime(); };
  const auto=(play)=>{ const sc=g.scene,b=sc.battle,s={}; let n=0; while(!b.result && b.time<480){ sc.update(1/30); if(n++%6===0) play(b,s); if(n%900===0) frames(1); if(b.time>30) at('battle'); } frames(40); return b; };
  // 立体の街は用意に少し時間がかかるので、開いたら待つ（平面なら何もしない）
  const ready=async()=>{ for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(5); };
  const tapCell=(x,y)=>{ const sc=g.scene; const p=sc.toScreen(x+0.5,y+0.5); frames(1); if(!ui.tap(p.x,p.y)) sc.onTap(p.x,p.y); frames(1); };

  // 1. 新規開始 → 冒頭の紙芝居 → 案内 → ホーム
  at('title'); tap('はじめる'); frames(3); at('opening'); let pages=0; while(g.scene.constructor.name==='StoryScene'){ tap('次へ'); pages++; }
  log('冒頭の紙芝居 '+pages/2+'枚（1枚につきタップ2回: 残りの行を出す→次へ）'); at('tutorial'); for(let i=0;i<7;i++) tap('dialog'); frames(2); at('home');
  const st=g.state; log('はじめの仲間 '+Object.keys(st.idk).join()+' 霊玉 '+st.orbs);

  // 2. 最初の戦闘（1-1。人面犬と河童だけ）
  tap('人間を攻める'); frames(3); at('chapterStory'); if(g.scene.constructor.name==='StoryScene') tap('とばす'); frames(2); at('map');
  let tries=0, b;
  do { tap('章1'); tap('ステージ1-1'); at('stageDetail'); tap('出撃'); frames(3); if(tries===0){ at('battleTip'); for(let i=0;i<4;i++) tap('dialog'); }
    b=auto((bb)=>autoPlay(bb)); tries++; tap('結果を見る'); at('result'); tap('ホームへ'); frames(2); if(b.result!=='win'){ tap('人間を攻める'); frames(2); } } while(b.result!=='win' && tries<5);
  log('最初の戦闘 1-1 '+b.result+'（'+tries+'回目）霊玉 '+st.orbs+' 落とした拠点 '+Object.keys(st.invasion.cleared).join());

  // 3. 噂 → 調査 → 腕試し → 仲間化（座敷わらし）
  tap('仲間を探す'); frames(2); at('rumor');
  let ri=st.rumors.findIndex(r=>r.idkId==='zashiki'&&r.truth==='real');
  if(ri<0){ ri=0; Object.assign(st.rumors[0],{idkId:'zashiki',truth:'real'}); log('（座敷わらしの本当の噂が無かったので、1件目を差し替えた）'); }
  log('噂 '+st.rumors.map(r=>r.idkId+':'+r.truth).join(' ')); tap('噂'+ri); at('rumorDetail'); tap('出発'); frames(5); tap('スキップ'); at('investigate');
  tap('場所0'); tap('場所2'); tap('場所4'); log('調べてわかったルール '+JSON.stringify(st.zukan.zashiki?.rules)); tap('先へ進む');
  for(let i=0;i<4;i++){ frames(30); if(ui.labels().includes('スキップ')) tap('スキップ'); } frames(30); at('encounter'); tap('戦う'); frames(3);
  st.items.candy=Math.max(3,st.items.candy||0); st.loadout=['candy']; g.scene.battle.items=g.scene.battle.items.length?g.scene.battle.items:g.scene.battle.items;
  b=auto(SCENARIOS.zashiki.play); log('腕試し 座敷わらし '+b.result+' ルール '+b.rules.map(r=>r.status).join()+' 仲間化 '+b.befriend);
  tap('結果を見る'); at('trialResult'); tap('ホームへ'); frames(2); log('仲間 '+Object.keys(st.idk).join());
  if(!st.idk.zashiki){ st.idk.zashiki={count:1,level:1,form:1}; log('（仲間にできなかったので、確認のために加えた）'); }

  // 4. 街 → 家と店の割り当て → 生産
  for(const c of st.town.cells) c.last=fake;
  tap('街'); await ready(); frames(40); at('town');
  tapCell(1,5); tap('住人'); frames(1); at('houseChooser'); tap('住人:zashiki'); frames(1); tap('とじる');
  tapCell(6,5); tap('店員'); frames(1); at('workerChooser'); tap('店員:zashiki'); tap('とじる');
  log('家 '+homeOf(st,'zashiki').type+'（'+homeOf(st,'zashiki').residents.map(r=>r.id).join('・')+'）店 '+jobOf(st,'zashiki').type+' 機嫌 '+mood(st,'zashiki').level);
  const shop=cellAt(st,5,4); shop.stock=0; shop.progress=0; shop.last=fake;
  setTime(15,10,30); tickTown(st); log('勤務中の30分で '+production(shop).name+' '+shop.stock+'個'); frames(3); at('townStock');
  tapCell(6,5); tap('中に入る'); frames(3); at('shop'); tap('街へ'); await ready(); frames(3); tapCell(1,5); tap('中に入る'); frames(3); at('house'); tap('くわしく'); frames(2); at('houseDetail'); tap('とじる'); tap('街へ'); await ready(); frames(3);
  tap('まとめて受け取る'); log('受け取ったあとのお菓子 '+(st.items.candy||0)); tap('建てる'); frames(2); at('build'); tap('おわる'); tap('ホーム'); frames(2);

  // 5. 育成 → 形態変化（霊玉は確認のために足す）
  st.orbs+=50000; tap('育成'); frames(2); at('training'); tap('育成:kappa'); const hp0=unitDef(st,'kappa').hp;
  for(let i=0;i<9;i++) tap('レベルを上げる'); tap('形態変化'); frames(4); at('form2');
  log('河童 Lv'+st.idk.kappa.level+' 体力 '+hp0+'→'+unitDef(st,'kappa').hp+' 第'+st.idk.kappa.form+'形態「'+unitDef(st,'kappa').name+'」'); tap('ホーム'); frames(2);
  tap('編成'); frames(2); at('formation'); tap('ホーム'); tap('図鑑'); frames(2); at('zukan'); tap('ホーム'); frames(2);

  // 6. 侵攻のつづき（1-2）
  tap('人間を攻める'); frames(2); tap('章1'); tap('ステージ1-2'); tap('出撃'); frames(3); b=auto((bb)=>autoPlay(bb));
  log('侵攻 1-2 '+b.result+' '+Math.round(b.time)+'秒'); tap('結果を見る'); tap('ホームへ'); frames(2);

  // 7. セーブ、読み込み、引き継ぎコード
  g.save(); const loaded=loadState(); log('セーブと読み込み '+(JSON.stringify(loaded)===JSON.stringify(JSON.parse(JSON.stringify(st)))));
  const code=exportCode(st); log('引き継ぎコード '+code.slice(0,12)+'…（'+code.length+'文字）書き出して読み込むと同じ '+(JSON.stringify(importCode(code))===JSON.stringify(loaded)));
  tap('設定'); frames(2); at('settings'); tap('ホーム'); frames(2);

  // 8. 時刻を変えた状態（朝・昼・夕・夜・休日）
  for(const [name,d,h] of [['朝',15,7],['昼',15,12],['夕',15,17],['夜',15,22],['休日（日曜の昼）',20,12]]){ setTime(d,h); log(name+': 時間帯 '+timeOfDay()+' / '+['jinmenken','kappa','zashiki'].map(id=>id+':'+activityAt(id,!!jobOf(st,id),new Date())).join(' ')); }
  // 9. 閉じて24時間後に開いた場合の生産（火曜10時 → 水曜10時。座敷わらしの勤務は1日4時間）
  setTime(15,10); for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; } g.save();
  setTime(16,10); const re=loadState(); tickTown(re); const sh=re.town.cells.find(c=>c.type==='candy_shop'); log('24時間後に開くと '+production(sh).name+' '+sh.stock+'個（上限 '+production(sh).cap+'）');
  setTime(Number(q.get('d')||15),Number(q.get('h')||10)); g.go('home'); frames(3); at('homeEnd'); tap('街'); await ready(); frames(90); at('townEnd');
  log('仲間 '+IDKS.filter(y=>st.idk[y.id]).map(y=>y.name+'Lv'+st.idk[y.id].level).join(' ')+' 霊玉 '+st.orbs);
}
