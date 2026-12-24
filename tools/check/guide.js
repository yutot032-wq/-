// はじめの案内: 新規開始から、光っている場所だけを押していって、最初の戦闘 → 腕試し → 家 → 店 → 受け取り → レベル上げ まで進めるかを確かめる。
// 「つぎにやること」、初回の説明、あそびかた、案内をやめる、以前のセーブでは案内が出ないこと、も見る。
// 画像: tools/shot.sh <出力先> guide.js <止める場所> "&quiet=1"（home1 / map / rumor / site / town / chooser / training / tip / howto / next）
import { SCENARIOS, autoPlay } from '../sim.mjs';
import { guideHint, guideOn } from '../../js/guide.js';
import { nextStep } from '../../js/progress.js';
import { loadState, newState } from '../../js/state.js';
import { HOWTO, TIPS } from '../../data/text.js';
export default async function({g,ui,frames,tap,at,log,q}){
  globalThis.__noGuide=false;
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime(); // 火曜10時（店員が働いている時刻）
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const auto=(play)=>{ const sc=g.scene,b=sc.battle,s={}; let n=0; while(!b.result && b.time<480){ sc.update(1/30); if(n++%6===0) play(b,s); if(n%900===0) frames(1); } frames(40); return b; };
  const ready=async()=>{ for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(5); };
  tap('はじめる'); frames(2); tap('とばす'); frames(2);
  log('案内の前（はじめの話の途中）は光らない '+(!guideOn(g.state)));
  for(let i=0;i<7;i++) tap('dialog'); frames(2);
  const st=g.state; st.settings.townView='2d';
  const seen=[]; const tips=[];
  // 光っている場所を押す（建物なら、その場所をタップ）
  const follow=()=>{ frames(2); const h=guideHint(g); if(!h) return null; if(!seen.includes(h.text)) seen.push(h.text);
    if(h.label) tap(h.label); else { const s=2, p=g.scene.toScreen(h.cell.x+s/2,h.cell.y+s/2); if(!ui.tap(p.x,p.y)) g.scene.onTap(p.x,p.y); frames(1); } return h; };
  const closeTips=()=>{ while(g.tips.length){ tips.push(g.tips[0]); tap('dialog'); } };
  log('つぎにやること（はじめ） '+nextStep(st).text); at('home1');
  // 1. 最初の戦闘
  follow(); frames(3); if(g.scene.constructor.name==='StoryScene') tap('とばす'); frames(2); at('map'); follow(); follow(); frames(3);
  for(let i=0;i<5;i++) tap('dialog'); let b=auto((bb)=>autoPlay(bb)); if(b.result!=='win'){ b.finish('win'); } tap('結果を見る'); frames(2);
  follow(); frames(2); log('最初の戦闘のあと: つぎにやること '+nextStep(st).text);
  // 2. 最初の腕試し
  follow(); frames(2); Object.assign(st.rumors[0],{idkId:'zashiki',truth:'real'}); at('rumor'); follow(); frames(1); closeTips(); follow(); frames(5); tap('スキップ'); frames(2); at('site');
  for(let i=0;i<4;i++){ follow(); closeTips(); }
  for(let i=0;i<4;i++){ frames(30); if(ui.labels().includes('スキップ')) tap('スキップ'); } frames(30); follow(); frames(3);
  st.items.candy=3; b=auto(SCENARIOS.zashiki.play); if(!st.idk.zashiki&&!b.befriend){ b.befriend=true; b.result='win'; }
  tap('結果を見る'); frames(2); closeTips(); follow(); frames(2);
  log('腕試しのあと: 仲間 '+Object.keys(st.idk).join()+' / つぎにやること '+nextStep(st).text);
  // 3. 家
  for(const c of st.town.cells){ c.last=fake; }
  follow(); await ready(); frames(10); at('town'); follow(); closeTips(); follow(); frames(1); at('chooser'); follow(); tap('とじる'); tap('とじる');
  log('家: 座敷わらしの家 '+(st.town.cells.find(c=>c.residents.some(r=>r.id==='zashiki'))?.type)+' / つぎにやること '+nextStep(st).text);
  // 4. 店
  follow(); closeTips(); follow(); frames(1); follow(); closeTips(); tap('とじる');
  log('店: 座敷わらしの店 '+(st.town.cells.find(c=>c.worker==='zashiki')?.type));
  // 5. 受け取り（30分たったことにする）
  fake+=1800000*4; frames(40); const h5=follow(); log('受け取り: 光った場所 '+(h5&&h5.label)+' お菓子 '+(st.items.candy||0));
  // 6. レベル上げ
  st.orbs=Math.max(st.orbs,200); follow(); frames(2); follow(); frames(2); at('training'); follow(); frames(3);
  log('レベル上げ: '+st.party[0]+' Lv'+st.idk[st.party[0]].level);
  frames(3); log('案内が終わった '+st.guide.done+' / 済んだ一歩 '+Object.keys(st.guide.flags).join());
  log('光った文 '+seen.length+'種類: '+seen.join(' / '));
  log('初回の説明 '+tips.join()+'（全'+Object.keys(TIPS).length+'種類。出たものは '+Object.keys(st.guide.tips).join()+'）');
  // 「つぎにやること」をタップすると、その画面へ行く
  tap('ホーム'); frames(2); const n=nextStep(st); at('next'); tap('つぎにやること'); frames(2); await ready(); log('つぎにやること「'+n.text+'」→ '+g.scene.constructor.name);
  // あそびかた
  g.go('home'); frames(2); tap('設定'); frames(2); tap('あそびかた'); frames(2); for(let i=0;i<HOWTO.length;i++){ tap('あそびかた:'+i); frames(20); if(Number(q.get('page')||0)===i) at('howto'); }
  log('あそびかた '+HOWTO.map(h=>h.title).join('・')); tap('もどる'); frames(2); log('もどる → '+g.scene.constructor.name);
  // 案内をやめる
  g.state=newState(); g.state.tutorial=99; g.go('home'); frames(3); const has=ui.labels().includes('案内をやめる'); tap('案内をやめる'); frames(2);
  log('案内をやめる: ボタンあり '+has+' → やめたあと '+(g.state.guide.done&&!ui.labels().includes('案内をやめる')));
  // 以前のセーブ（guide の無いデータ）は、案内も初回の説明も出ない
  const old=JSON.parse(JSON.stringify(newState())); delete old.guide; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const re=loadState();
  log('以前のセーブ: 案内は済み '+re.guide.done+' 初回の説明は出ない '+!!re.guide.tips.all);
}
