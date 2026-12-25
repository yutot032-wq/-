// C. にんげん度と街の段階: 点数、5つの段階、営業時間の延びと機嫌、道と夜の見た目、紙芝居（各1回）、段階ごとの立ち話・るすのあいだ・おねがい、
//    「人間みたいだね」、「人間を見た」うわさ → 人間資料館 → もう1つの結末、称号、以前のセーブ。
// 画像: tools/shot.sh <出力先> citystage.js <止める場所> "&quiet=1&lv=3&h=22"（town / home / story / board / site / shadow / museum / true1〜true4）。立体は "&view=3d"
import { CITY } from '../../data/city.js';
import { AWAY_CITY, CITY_CHAT, CITY_STORY, HUMAN_RUMOR, LIKE_HUMANS, MUSEUM, REQUEST_CITY } from '../../data/cityText.js';
import { cityStage, cityStoryDue, humanity, humanRumorOpen, trueEndDue, STAGE_NAMES } from '../../js/city.js';
import { activityAt, dutySeconds, mood, townFacts, moveIn, unlockText, cellAt } from '../../js/townLogic.js';
import { buildAway } from '../../js/away.js';
import { tickRequests, requestList, requestLine } from '../../js/requests.js';
import { checkTitles } from '../../js/titles.js';
import { loadState, newCell, newState } from '../../js/state.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
import { IDKS } from '../../data/idk.js';
import { HUMANS } from '../../data/enemies.js';
import { STAGES } from '../../data/stages.js';
// 段階ごとの街を作る（lv = 0〜4）
let BASE = null;
export function makeTown(st, lv) {
  BASE ||= JSON.stringify(st.town.cells.filter((c) => ['house', 'candy_shop', 'workshop', 'pond', 'tree'].includes(c.type))); // はじめの街の建物だけ残して、作り直す
  st.town.cells = JSON.parse(BASE);
  st.town.bought = 10;
  const put = (t, x, y, e = {}) => { const c = newCell(st, t, x, y, e); st.town.cells.push(c); return c; };
  if (lv === 0) { for (let x = 0; x < 12; x++) put('soil', x, 6); return; }
  for (let x = 0; x < 44; x++) { put('road', x, 6); if (lv >= 2) put('road', x, 12); if (lv >= 3) put('road', x, 18); }
  const shops = ['butcher', 'greengrocer', 'diner', 'liquor', 'craft', 'barber', 'fish_shop', 'kimono', 'ame_shop'];
  shops.slice(0, lv === 1 ? 5 : 9).forEach((t, i) => put(t, 12 + i * 3, 4, { worker: ['zashiki', 'hanako', 'ittan', 'kuchisake', 'tsuchinoko', 'chupacabra', 'bigfoot', 'nessie', 'turbo_baba'][i], product: BUILDING_BY_ID[t].products[0] }));
  for (let i = 0; i < (lv === 1 ? 4 : 8); i++) put('house', 12 + i * 3, 8);
  put('sawmill', 0, 8); if (lv === 1) { put('tailor', 3, 8); put('post', 6, 8); }
  if (lv >= 2) { put('tailor', 3, 8); put('post', 6, 8); put('station', 0, 13, { worker: 'suit_gaikotsu' }); for (let x = 3; x < 20; x++) put('rail', x, 15); put('bathhouse', 22, 13); }
  if (lv >= 3) { put('factory', 28, 13); put('cinema', 32, 13); put('cityhall', 36, 13); for (let i = 0; i < 8; i++) put('house', 12 + i * 3, 19); for (const c of st.town.cells) if (BUILDING_BY_ID[c.type].kind === 'shop' && !BUILDING_BY_ID[c.type].facility) c.stage = 2; }
  if (lv >= 4) for (const c of st.town.cells) { const d = BUILDING_BY_ID[c.type]; if (d.kind === 'house' || (d.kind === 'shop' && !d.facility)) c.stage = 3; }
}
export default async function({g,ui,frames,tap,at,log,q,stop}){
  const Real=Date; let fake=new Real(2026,11,15,Number(q.get('h')||12),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  globalThis.__noCityStory=false;
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true; st.settings.townView=q.get('view')||'2d'; st.orbs=99999; st.stats.encounters=3;
  st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]}; for(const y of IDKS) st.idk[y.id]={count:1,level:20,form:2};
  const ready=async()=>{ for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(20); };
  // 1. 段階ごとの街: にんげん度、勤務時間、機嫌
  const want=Number(q.get('lv')||-1);
  for(let lv=0;lv<=4;lv++){ makeTown(st,lv); const h=humanity(st), f=townFacts(st);
    const work=dutySeconds('kappa',new Real(2026,11,15,0,0).getTime(),new Real(2026,11,16,0,0).getTime())/3600; const m=mood(st,'kappa',f);
    log(STAGE_NAMES[lv]+'の街: にんげん度 '+h.score+' → '+STAGE_NAMES[h.stage]+' / 河童の勤務 '+work.toFixed(1)+'時間（21時は '+activityAt('kappa',true,new Real(2026,11,15,18,30))+'）機嫌 '+m.level+'/'+m.max+' いそがしい '+m.items.filter(i=>i.bad&&i.ok).length);
    if(h.stage!==lv) log('  ※ 思った段階にならない'); if(lv===want) break; }
  if(want<0){ makeTown(st,3); }
  // 木を植え、道を土に戻すと下がる
  if(want<0){ const s0=humanity(st).score; for(let i=0;i<30;i++) st.town.cells.push(newCell(st,'forest',i%10*2+50,30+Math.floor(i/10)*2)); const s1=humanity(st).score; for(const c of st.town.cells) if(c.type==='road') c.type='soil'; log('森を30置く '+s0+'→'+s1+' / 道を土に戻す → '+humanity(st).score+'（'+STAGE_NAMES[cityStage(st)]+'）下げることもできる'); makeTown(st,3); }
  // 2. 紙芝居: 段階が上がると、各1回
  const due=[]; let d; while((d=cityStoryDue(st))){ due.push(d); st.story[d]=true; } log('紙芝居（街の段階 '+STAGE_NAMES[cityStage(st)]+' まで）: '+due.join(' → ')+' / もう出ない '+(cityStoryDue(st)===null));
  if(stop==='story'){ g.go('story',{id:q.get('id')||'city_3',next:{scene:'home'}}); for(let i=0;i<Number(q.get('slide')||0)*2;i++) tap('次へ'); for(let i=0;i<60;i++) frames(2); at('story'); }
  if(want<0){ delete st.story.city_3; g.go('home'); frames(3); log('ホームに入ると紙芝居 '+g.scene.constructor.name+'（'+g.scene.id+'）'); tap('とばす'); frames(2); log('見たあと '+g.scene.constructor.name); }
  // 3. 文章: 段階ごとに30種類以上
  for(const s of [1,2,3,4]) if(want<0) log(STAGE_NAMES[s]+'の文: 立ち話 '+Object.keys(CITY_CHAT[s]).length+' るすのあいだ '+AWAY_CITY[s].length+' おねがい '+Object.keys(REQUEST_CITY[s]).length+' = '+(Object.keys(CITY_CHAT[s]).length+AWAY_CITY[s].length+Object.keys(REQUEST_CITY[s]).length));
  // 住民を家に入れる
  const houses=st.town.cells.filter(c=>c.type==='house'); IDKS.forEach((y,i)=>moveIn(st,houses[i%houses.length],y.id));
  if(want<0){
    let x=5; const rng=()=>{ x=(x*1664525+1013904223)>>>0; return x/4294967296; }; const seen=new Set(); for(let i=0;i<40;i++){ for(const c of st.town.cells) c.last=fake-5*3600000; const r=buildAway(st,fake-5*3600000-i*3600000,fake-i*1000,rng); for(const l of r.lines) if(l.key.startsWith('city')) seen.add(l.text); st.diary=[]; }
    log('るすのあいだに出た都市の文 '+seen.size+'種類。例: '+[...seen][0]);
    const lines=new Set(); for(let i=0;i<300;i++){ st.requests={day:'',made:0,orbs:0,nextAt:0,list:[]}; tickRequests(st,fake,rng); for(const r of requestList(st)) if(r.line) lines.add(requestLine(r)); } st.requests={day:'',made:0,orbs:0,nextAt:Infinity,list:[]};
    log('おねがいに出た都市の文 '+lines.size+'種類。例: '+[...lines][0]);
  }
  // 4. 街の画面: 目盛り、道、立ち話、「人間みたいだね」
  for(const c of st.town.cells) c.last=fake;
  tap('街'); await ready(); frames(30); const sc=g.scene; log('街の画面: 目盛り '+ui.labels().includes('にんげん度')+' 段階 '+sc.facts.city);
  if(want<0){ tap('にんげん度'); frames(1); log('目盛りの説明: '+g.toasts[0].msg); g.toasts.length=0;
    const ws=Object.values(sc.walkers).filter(w=>!(w.inside&&!w.moving)); if(ws.length>=2){ ws[1].x=ws[0].x+0.5; ws[1].y=ws[0].y; ws[0].moving=ws[1].moving=false; ws[0].inside=ws[1].inside=false; ws[0].act=ws[1].act='free'; const R=Math.random; Math.random=()=>0.1; sc.chat(); Math.random=R; log('人間みたいだね: 「'+ws.map(w=>w.say).find(s=>s===LIKE_HUMANS)+'」 段階ごとに1回 '+JSON.stringify(st.cityTalk)); for(let i=0;i<90;i++) sc.update(1/30); log('そのあと、みんなが黙る: '+Object.values(sc.walkers).filter(w=>w.say==='……').length+'体'); }
    else log('（外にいる住民が2体いないので、立ち話は確かめられなかった）'); }
  frames(3); at('town');
  if(want>=0){ g.go('home'); frames(3); if(g.scene.constructor.name==='StoryScene') tap('とばす'); frames(3); at('home'); return; }
  // 5. 「人間を見た」うわさ: 第5章クリア後、かつ都市から
  g.go('home'); frames(2); if(g.scene.constructor.name==='StoryScene') tap('とばす'); frames(2);
  log('人間のうわさ: クリア前 '+humanRumorOpen(st,false,'d')+' / クリア後・都市 '+(()=>{ for(const s of STAGES) st.invasion.cleared[s.id]=true; return humanRumorOpen(st,true,'d'); })()+' / 資料館は '+unlockText(st,BUILDING_BY_ID.museum));
  tap('仲間を探す'); frames(3); log('掲示板に出る '+ui.labels().includes('人間のうわさ')); at('board');
  for(let k=0;k<3;k++){ if(g.scene.constructor.name!=='RumorScene'){ tap('仲間を探す'); frames(2); } tap('人間のうわさ'); frames(3); tap('スキップ'); frames(2); if(k===0) at('site');
    tap('場所0'); tap('場所1'); tap('場所2'); if(k===0){ frames(1); at('found'); } tap('先へ進む'); frames(2); for(let i=0;i<3;i++){ if(ui.labels().includes('スキップ')) tap('スキップ'); frames(2); }
    if(k===0&&stop==='shadow'){ g.scene.step=2; g.scene.stepT=0.2; frames(1); at('shadow'); }
    for(let i=0;i<50;i++) frames(1); const msg=g.scene.humanEnd; const labels=ui.labels(); tap('帰る'); frames(2);
    log((k+1)+'回目: 終わりの文「'+msg+'」戦うボタンは無い '+!labels.includes('戦う')+' → '+g.scene.constructor.name+' 証拠 '+JSON.stringify(st.humanRumor.ev)); }
  log('3回調べた: 資料館を建てられる '+(unlockText(st,BUILDING_BY_ID.museum)===null)+' / お知らせ '+g.toasts.map(t=>t.msg).join(' ／ ')+' / 同じ日はもう出ない '+!humanRumorOpen(st,true,(()=>{ const dd=new Date(); return dd.getFullYear()+'-'+String(dd.getMonth()+1).padStart(2,'0')+'-'+String(dd.getDate()).padStart(2,'0'); })()));
  // 6. 人間資料館
  const mu=newCell(st,'museum',40,8); st.town.cells.push(mu); g.go('interior',{uid:mu.uid}); for(let i=0;i<30;i++){ frames(2); await new Promise(r=>setTimeout(r,20)); }
  tap('展示:heishi'); frames(2); log('資料館: 展示 '+HUMANS.filter(h=>MUSEUM.humans[h.id]).length+' / '+HUMANS.length+'体 兵士の説明「'+MUSEUM.humans.heishi+'」'); at('museum');
  // 7. もう1つの結末: 大都市で、資料館が建っている
  log('結末: 都市では '+trueEndDue(st)); makeTown(st,4); st.town.cells.push(mu); const hs=st.town.cells.filter(c=>c.type==='house'); IDKS.forEach((y,i)=>moveIn(st,hs[i%hs.length],y.id)); for(const k of [1,2,3,4]) st.story['city_'+k]=true;
  log('大都市（にんげん度 '+humanity(st).score+'）では '+trueEndDue(st)); g.go('home'); frames(3); log('ホームに入ると '+g.scene.constructor.name+'（'+g.scene.id+'・'+g.scene.slides.length+'場面）');
  for(let i=0;i<4;i++){ for(let k=0;k<40;k++) frames(2); at('true'+(i+1)); if(!g.scene.allShown()) tap('次へ'); tap('次へ'); } frames(3);
  globalThis.__noTitles=false; const got=checkTitles(st).map(t=>t.name); log('見たあと '+g.scene.constructor.name+' もう出ない '+!trueEndDue(st)+' 称号 '+got.filter(n=>/むかし|大都市/.test(n)).join('・'));
  // 8. セーブ、以前のセーブ
  g.save(); const re=loadState(); log('セーブと読み込み '+(JSON.stringify(re.humanRumor)===JSON.stringify(st.humanRumor)&&!!re.story.true_end));
  const old=JSON.parse(JSON.stringify(newState())); delete old.humanRumor; delete old.cityTalk; localStorage.setItem('mikakunin-daitoshi-save-v2',JSON.stringify(old)); const r2=loadState(); log('以前のセーブ: 読める '+!!r2+' にんげん度 '+humanity(r2).score+'（'+STAGE_NAMES[cityStage(r2)]+'。いまの街から計算）');
}
