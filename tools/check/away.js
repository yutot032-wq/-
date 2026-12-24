// るすのあいだ: 30分以上あけて開くと出る、最大5行、生産は本当の数、住民の出来事はその時刻の時間割どおり、同じ文が続かない、行から店や家へ、霊玉や品物を足さない、にっき20件、以前のセーブ。
// 画像: tools/shot.sh <出力先> away.js <止める場所> "&quiet=1"（away / diary）
import { AWAY_MIN, buildAway, keepDiary, lastSeenOf } from '../../js/away.js';
import * as AW from '../../data/away.js';
import { IDKS, IDK_BY_ID } from '../../data/idk.js';
import { activityAt, cellAt, moveIn, assignWorker, tickTown, jobOf, homeOf } from '../../js/townLogic.js';
import { loadState, newCell, newState } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log,q}){
  const KEY='mikakunin-daitoshi-save-v2';
  const Real=Date; let fake=new Real(2026,11,15,9,0,0).getTime();
  globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  // 1. 文の数（80種類以上。15体ぶん）
  let n=AW.AWAY_MADE.length+2+AW.AWAY_QUIET.length+AW.AWAY_MEET.length+AW.AWAY_HOUSE.length+AW.AWAY_HOUSE_SLEEP.length+AW.AWAY_LUNCH.length+AW.AWAY_VISIT.length; for(const v of Object.values(AW.AWAY_PLACE)) n+=v.length; for(const v of Object.values(AW.AWAY_FRIENDS)) n+=v.length; n+=Object.keys(AW.AWAY_SOLO).length*3;
  log('文の数 '+n+'種類（場所 '+Object.keys(AW.AWAY_PLACE).length+'か所・相性の良い組み合わせ '+Object.keys(AW.AWAY_FRIENDS).length+'組・ひとりの様子 '+IDKS.filter(y=>AW.AWAY_SOLO[y.id]?.work&&AW.AWAY_SOLO[y.id]?.sleep&&AW.AWAY_SOLO[y.id]?.rest).length+'体ぶん）');
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  // 住民を増やす（相性の良い組み合わせをふくむ）
  for(const id of ['zashiki','hanako','nessie','kuchisake','turbo_baba','yumeotoko']) st.idk[id]={count:1,level:5,form:1};
  const put=(type,x,y,extra)=>{ const c=newCell(st,type,x,y,extra); st.town.cells.push(c); return c; };
  st.town.bought=3; const h3=put('house',0,9), sch=put('school',4,9), din=put('diner',8,9,{product:'azuki_rice'}); put('bench',11,9); put('swing',12,9);
  moveIn(st,cellAt(st,0,4),'zashiki'); moveIn(st,cellAt(st,2,4),'kuchisake'); moveIn(st,h3,'hanako'); moveIn(st,h3,'nessie'); moveIn(st,h3,'turbo_baba'); moveIn(st,cellAt(st,2,4),'yumeotoko'); assignWorker(st,din,'hanako',fake);
  for(const c of st.town.cells){ c.last=fake; c.stock=0; c.progress=0; }
  g.save(); log('最後に遊んでいた時刻を覚える '+(st.lastSeen===fake));
  // 2. 20分では出ない。8時間あけると出る
  fake+=20*60000; g.go('title'); frames(2); tap('つづきから'); frames(2); log('20分ぶり → '+g.scene.constructor.name);
  g.save(); const orbs0=g.state.orbs, items0=JSON.stringify(g.state.items); const stock0=g.state.town.cells.map(c=>c.stock||0).reduce((a,b)=>a+b,0);
  const t0=fake; fake+=8*3600000; g.go('title'); frames(2); tap('つづきから'); frames(30);
  const sc=g.scene, s2=g.state, rep=sc.report; log('8時間ぶり → '+sc.constructor.name+' '+rep.lines.length+'行（上限5）'); for(const l of rep.lines) log('  ・'+l.text+(l.uid!=null?' →'+s2.town.cells.find(c=>c.uid===l.uid).type:''));
  // 生産は本当の数
  const made=s2.town.cells.filter(c=>c.stock>0).map(c=>c.type+'='+c.stock).join(' '); log('店にたまった数（本当の数）'+made+' / 報告で霊玉や品物は増えない '+(s2.orbs===orbs0&&JSON.stringify(s2.items)===items0));
  at('away');
  // 行をタップすると、その店や家へ
  const li=rep.lines.findIndex(l=>l.uid!=null); tap('るす:'+li); frames(3); log('行をタップ → '+g.scene.constructor.name+'（'+(g.scene.cell?g.scene.cell.type:'')+'）'); g.go('home'); frames(2);
  // 3. 出来事は、その時刻の時間割どおり（寝ていた・働いていた・休んでいた）。何度も作って確かめる
  let checked=0, wrong=0, kinds={}, seq=[], repeat=0;
  for(let i=0;i<60;i++){ const from=t0+i*3*3600000, to=from+(1+i%9)*3600000; for(const c of s2.town.cells) c.last=from; const r=buildAway(s2,from,to); keepDiary(s2,r);
    for(const l of r.lines){ const k=l.key.split(':')[0].replace(/\d+$/,''); kinds[k]=(kinds[k]||0)+1; if(l.key.startsWith('solo:')){ const [,id,kind]=l.key.split(':'); checked++; /* その人が、留守の間のどこかでその状態だったか */ let ok=false; for(let t=from;t<=to;t+=600000){ const a=activityAt(id,!!jobOf(s2,id),new Real(t)); if((kind==='sleep'&&a==='sleep')||(kind==='work'&&a==='work')||(kind==='rest'&&a!=='sleep'&&a!=='work')) ok=true; } if(!ok) wrong++; } }
    const keys=r.lines.map(l=>l.key).filter(k=>!k.startsWith('made')&&k!=='full'&&k!=='more'); if(seq.length&&keys.some(k=>seq[seq.length-1].includes(k))) repeat++; seq.push(keys); }
  log('60回ぶん作った: 出来事の種類 '+JSON.stringify(kinds)); log('ひとりの様子 '+checked+'件のうち、時間割と合わないもの '+wrong+' / 前の回と同じ文が出た回数 '+repeat);
  // 4. にっきは20件まで。図鑑から読める
  log('にっき '+s2.diary.length+'件（上限20）'); tap('図鑑'); frames(2); tap('図鑑にっき'); frames(2); at('diary'); tap('にっき次'); frames(1); log('図鑑のにっき: ページ送り '+(g.scene.page===1)); tap('ホーム'); frames(2);
  // 5. 以前のセーブ（lastSeen も diary も無い）: 街の時間を最後に進めた時刻から数える
  const old=JSON.parse(JSON.stringify(newState())); delete old.lastSeen; delete old.diary; for(const c of old.town.cells) c.last=fake-3*3600000; localStorage.setItem(KEY,JSON.stringify(old)); const r3=loadState();
  log('以前のセーブ: 読める '+!!r3+' 留守の長さ '+Math.round((fake-lastSeenOf(r3))/3600000)+'時間 → 出る '+(fake-lastSeenOf(r3)>=AWAY_MIN));
}
