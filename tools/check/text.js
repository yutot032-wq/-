// 文章の確認: 紙芝居・IDKの台詞・人間のボスの台詞・短い文が出る場面を順に開く（文字が枠からはみ出さないかを画像で見るため）。
// 使い方: tools/check.sh text.js ／ 画像: tools/shot.sh <出力先> text.js <止める場所> "&quiet=1" <大きさ>
// 止める場所: story-<絵の名前>（全文が出た所）/ story-<絵の名前>-mid（2行目まで）/ home-<id> / enter-<id> / choice / reply0〜2
//   / join-<id> / fail-<id> / lose-trial / gase / enc0〜3 / encmiss / ambush / boss-enter-<章> / boss-defeat-<章> / lose
//   / land / work-<id> / closed / lunch / noworker / rumor / form2 / chat（街の吹き出し。立体は設定 &view=3d）
import { STORY, IDK_LINES, BOSS_LINES, FRIEND_LINES, OPENING_CHOICE } from '../../data/text.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { TRIALS } from '../../data/trials.js';
import { BUILDING_BY_ID } from '../../data/buildings.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const Real=Date; let fake=new Real(2026,11,15,10,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  const setTime=(d,h)=>{ fake=new Real(2026,11,d,h,0,0).getTime(); };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.battleTip=true;
  for(const y of IDKS) st.idk[y.id]=st.idk[y.id]||{count:1,level:5,form:1};

  // 1. 紙芝居（20場面）。1行ずつ出るので、途中と、全文が出た所で止まる
  let slides=0;
  for(const id of Object.keys(STORY)){
    g.go('story',{id,next:{scene:'home'}});
    for(const s of STORY[id]){
      slides++; frames(70); at('story-'+s.image+'-mid');
      const before=g.scene.i; tap('次へ'); if(g.scene.i!==before) throw new Error('1回目のタップで次の場面へ進んだ: '+s.image);
      at('story-'+s.image); tap('次へ');
    }
    if(g.scene.constructor.name!=='HomeScene') throw new Error('紙芝居のあとホームに戻らない: '+id);
  }
  log('紙芝居 '+slides+'場面');

  // 2. ホームでIDKをタップ
  for(const y of IDKS){ st.party=[y.id]; g.go('home'); frames(2); tap('先頭のIDK'); frames(3); if(g.scene.speech!==IDK_LINES[y.id].home) throw new Error('ホームの台詞がちがう: '+y.id); at('home-'+y.id); }
  log('ホームの台詞 '+IDKS.length+'体'); st.party=['jinmenken','kappa'];

  // 3. 腕試しの開始時（登場）と、口裂け女の問いかけ
  const rumorOf=(id,truth='real')=>({idkId:id,truth,cred:3,danger:1,orbs:100,text:TRIALS[id].rumor,time:null,chapter:1});
  for(const y of IDKS){
    g.go('battle',{mode:'trial',rumor:rumorOf(y.id),bossId:y.id}); frames(20);
    if(y.id==='kuchisake'){
      at('choice'); const n=Number(q.get('ans')||2); tap(OPENING_CHOICE.kuchisake.options[n]); frames(20);
      if(g.scene.speech?.text!==OPENING_CHOICE.kuchisake.replies[n]) throw new Error('問いかけへの返事が出ない');
      log('問いかけ「'+OPENING_CHOICE.kuchisake.options[n]+'」→ 作法 '+g.scene.battle.rules[2].status); at('reply'+n);
    } else if(g.scene.battle.choice&&g.scene.battle.choice.duel){ /* ハッピー: 問いかけのかわりに早撃ち勝負 */ g.scene.battle.answerChoice(0); g.scene.duel=null; frames(5); } else if(g.scene.battle.choice){ /* 雪女: 登場の台詞が、そのまま問いかけ */ const c=g.scene.battle.choice; if(c.question!==OPENING_CHOICE[y.id].question) throw new Error('問いかけがちがう: '+y.id); tap(c.options[0]); frames(20); if(g.scene.speech?.text!==c.replies[0]) throw new Error('問いかけへの返事が出ない: '+y.id); log(y.name+' 問いかけ「'+c.options[0]+'」→ 作法 '+g.scene.battle.rules[2].status);
    } else { if(g.scene.speech?.text!==IDK_LINES[y.id].enter) throw new Error('登場の台詞が出ない: '+y.id); at('enter-'+y.id); }
  }
  log('登場の台詞 OK');

  // 4. 腕試しの結果（仲間・不合格・敗北）とガセ
  const rules=(id)=>TRIALS[id].rules.map(r=>({kind:r.kind,text:r.text,status:'ok',known:true}));
  for(const y of IDKS){
    g.go('result',{kind:'trial',win:true,bossId:y.id,orbs:100,joined:true,duplicate:false,evidence:'photo',photo:false,rules:rules(y.id)}); frames(3); at('join-'+y.id);
    g.go('result',{kind:'trial',win:true,bossId:y.id,orbs:100,joined:false,duplicate:false,evidence:null,photo:false,rules:rules(y.id).map((r,i)=>i?r:{...r,status:'broken'})}); frames(3); at('fail-'+y.id);
  }
  g.go('result',{kind:'trial',win:true,bossId:'kappa',orbs:100,joined:true,duplicate:true,evidence:null,photo:false,rules:rules('kappa')}); frames(3); at('join-again');
  g.go('result',{kind:'trial',win:false,bossId:'kappa',orbs:10,joined:false,duplicate:false,evidence:null,photo:false,rules:rules('kappa')}); frames(3); at('lose-trial');
  g.go('result',{kind:'nothing',orbs:15}); frames(3); at('gase');
  g.go('result',{kind:'invasion',win:true,first:true,landGrew:true,stageName:'村のはずれ',orbs:100}); frames(3); at('land');
  g.go('result',{kind:'invasion',win:false,stageName:'村のはずれ',orbs:10}); frames(3); at('lose-invasion');
  g.go('result',{kind:'invasion',win:true,ambush:true,stageName:'待ち伏せ',orbs:100}); frames(3); at('ambush-win');

  // 5. 遭遇の4段階、途中で外れたとき、待ち伏せ
  const enc=(truth)=>{ g.go('investigate',{rumor:rumorOf('kappa',truth)}); frames(5); tap('スキップ'); tap('先へ進む'); };
  enc('real'); frames(12); at('enc0'); frames(45); at('enc1'); frames(45); at('enc2'); frames(60); at('enc3');
  enc('nothing'); frames(200); at('encmiss');
  enc('ambush'); frames(200); at('ambush');

  // 6. 人間のボスの登場と敗北（戦闘は止まらない）
  for(let ch=1;ch<=5;ch++){
    g.go('battle',{mode:'invasion',stageId:ch+'-5'}); const sc=g.scene,b=sc.battle; const id=b.bossDef.id;
    for(let i=0;i<600&&!b.bossSpawned;i++) sc.update(1/30);
    // 追加仕様08 5-3: ボスの登場（暗くなり、名前の帯が出て、歩いて入る）のあいだだけ、戦闘が止まる。時間で必ず終わり、タップで飛ばせる。台詞の帯そのものは戦闘を止めない
    if(!sc.show.intro) throw new Error('ボスの登場の演出が出ない: '+id);
    const t0=b.time; frames(20); if(sc.speech?.text!==BOSS_LINES[id].enter) throw new Error('ボスの登場の台詞が出ない: '+id);
    if(b.time!==t0) throw new Error('ボスの登場のあいだ、戦闘が止まっていない'); if(!ui.labels().includes('登場をとばす')) throw new Error('ボスの登場を飛ばせない'); at('boss-enter-'+ch);
    if(ch%2){ tap('登場をとばす'); if(sc.show.intro) throw new Error('タップしても登場が終わらない'); } // 奇数の章は飛ばす、偶数の章は終わるまで待つ
    else { let n=20; while(sc.show.intro&&n<90){ frames(1); n++; } if(sc.show.intro) throw new Error('ボスの登場が3秒たっても終わらない'); if(ch===2) log('ボスの登場の長さ 約'+(n/30).toFixed(1)+'秒（戦闘は止まる）'); }
    { const t1=b.time; frames(12); if(!(b.time>t1)) throw new Error('登場のあと（台詞のあいだ）戦闘が止まっている'); if(sc.speech&&sc.speech.text!==BOSS_LINES[id].enter) throw new Error('台詞が変わった'); }
    b.boss.hp=0; b.boss.alive=false; frames(20); if(sc.speech?.text!==BOSS_LINES[id].defeat) throw new Error('ボスの敗北の台詞が出ない: '+id); at('boss-defeat-'+ch);
    if(ch===1){ b.finish('lose'); frames(40); at('lose'); }
  }
  log('ボスの台詞 OK');

  // 7. 店の中: 働いている店員をタップ（仕事）、閉まっているとき
  const shop=st.town.cells.find(c=>BUILDING_BY_ID[c.type].kind==='shop');
  for(const y of IDKS){
    const life=IDK_BY_ID[y.id].life; let d=13; while(life.holidays.includes(new Real(2026,11,d).getDay())) d++;
    setTime(d,life.work[0][0]); for(const c of st.town.cells) if(c.worker===y.id) c.worker=null; shop.worker=y.id;
    g.go('interior',{uid:shop.uid}); frames(3); tap('話す:'+y.id); frames(3);
    if(g.scene.line!==IDK_LINES[y.id].work) throw new Error('仕事の台詞がちがう: '+y.id); at('work-'+y.id);
  }
  shop.worker='kappa'; setTime(15,23); g.go('interior',{uid:shop.uid}); frames(3); at('closed');
  setTime(15,13); g.go('interior',{uid:shop.uid}); frames(3); log('13時の河童 '+(g.scene.states.kappa?.act)); at('lunch');
  shop.worker=null; g.go('interior',{uid:shop.uid}); frames(3); at('noworker');
  log('店の台詞 OK');

  // 8. 噂掲示板の見出し、形態変化
  setTime(15,10); g.go('rumor'); frames(3); at('rumor');
  st.orbs+=50000; st.idk.kappa.level=10; g.go('training'); frames(2); tap('育成:kappa'); tap('形態変化'); frames(4); at('form2');

  // 9. 街の立ち話（いちばん長い台詞を出して、吹き出しの幅を見る）
  if(q.get('view')==='3d') st.settings.townView='3d';
  g.go('town'); for(let i=0;i<300&&g.scene.constructor.name==='Town3DScene'&&!g.scene.view;i++) await new Promise(r=>setTimeout(r,20)); frames(40);
  const ws=Object.values(g.scene.walkers); let n=0;
  const longest=(id)=>IDK_LINES[id].chat.slice().sort((a,b)=>b.length-a.length)[0];
  for(const w of ws){ w.say=longest(w.id); w.sayT=99; w.inside=false; n++; }
  g.scene.tick=-99; frames(3); log('街の吹き出し '+n+'体（'+g.scene.constructor.name+'）'); at('chat');
  // ふだんの立ち話は、そのIDKの台詞から出る
  const sc=g.scene; let ok=0;
  for(let t=0;t<200&&ws.length>1;t++){
    for(const w of ws){ w.sayT=0; w.moving=false; w.inside=false; w.act='free'; w.dest=null; w.x=ws[0].x; w.y=ws[0].y; }
    sc.chat();
    for(const w of ws) if(w.sayT>0){ if(!IDK_LINES[w.id].chat.includes(w.say)&&!FRIEND_LINES.includes(w.say)) throw new Error('立ち話が台詞でない: '+w.id+' '+w.say); ok++; }
  }
  log('立ち話 '+ok+'回');
}
