// 追加仕様08 P1-2（育成画面のキャラを大きく）: 大きな絵が画面の高さの6割以上か、形態の小さな絵で下見が切り替わるか、
// 下の帯が横に動いてえらべるか、今までの機能（レベル・好物・形態の解放・存在進化・色違い・朧車の強化）が残っているか。編成と図鑑の「大きく見る」も。
// 止める場所: f1（第1形態）/ f4（第4形態）/ count（同じ種類が何体も）/ preview（下見）/ f2 / f3 / wide（横に広い絵）/ zoom / car / formation / formbig / zukanbig
import { IDKS } from '../../data/idk.js';
import { CONFIG } from '../../data/config.js';
export default async function({g,ui,frames,tap,at,q,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.battleTip=true; const H=CONFIG.screen.h;
  const ok=(name,v)=>{ log((v?'ok ':'FAIL ')+name); if(!v) throw new Error(name); };
  const wait=async(n=6)=>{ for(let i=0;i<n;i++){ frames(3); await new Promise(r=>setTimeout(r,60)); } }; // 絵が読みこまれるのを待つ
  for(const y of IDKS){ st.idk[y.id]={count:1,level:12,form:2}; st.zukan[y.id]={seen:true,rules:[true,true,true],wins:1,befriended:1}; st.items[y.food]=20; }
  st.evidence={photo:9,footprint:3,hair:8,recording:0,tail:1};
  st.idk.kappa={count:1,level:5,form:1}; st.idk.kuchisake={count:24,level:42,form:4}; st.idk.hanako={count:12,level:40,form:3,shiny:2,shinyOn:false}; st.idk.zashiki={count:25,level:40,form:3};
  st.party=['kappa','kuchisake','hanako'];
  // 1. 大きな絵は、画面の高さの6割以上
  g.go('training',{focus:'kappa'}); await wait(); let s=g.scene;
  log(`大きな絵の高さ ${Math.round(s.bigH)} / 画面 ${H}（${Math.round(s.bigH/H*100)}%）`); ok('大きな絵は画面の高さの6割以上', s.bigH>=H*0.6);
  { // 実際に描かれた絵の高さを、画面の点から数える（絵の枠の中で、背景と色が違う行）
    const c=document.getElementById('game'), k=c.height/H, x0=Math.round((c.width/k-1280)/2*k); const d=c.getContext('2d').getImageData(x0+Math.round(120*k),Math.round(64*k),Math.round(430*k),Math.round(440*k));
    let top=-1,bot=-1; for(let y=0;y<d.height;y++){ let n=0; for(let x=0;x<d.width;x+=2){ const i=(y*d.width+x)*4; if(d.data[i]+d.data[i+1]+d.data[i+2]>150) n++; } if(n>4){ if(top<0) top=y; bot=y; } }
    log(`画面の点で数えた絵の高さ ${Math.round((bot-top)/k)}（${Math.round((bot-top)/k/H*100)}%）`); }
  at('f1');
  // 2. 形態の小さな絵で、大きな絵が切り替わる（下見だけ。形態は変わらない）
  ok('形態の小さな絵が4つ', [1,2,3,4].every(n=>ui.labels().includes('形態:'+n)));
  tap('形態:3'); ok('下見が第3形態になる', s.view===3&&st.idk.kappa.form===1); await wait(3); at('preview');
  tap('形態:1'); ok('いまの形態を押すと、もどる', s.view===null);
  tap('形態:4'); tap('育成:hanako'); ok('仲間を変えると下見は消える', s.view===null&&s.focus==='hanako');
  // 3. 下の帯: 同じ種類は1枠、横に動かせて、えらべる
  const slots=ui.labels().filter(l=>l.startsWith('育成:')); ok('帯の枠は1種類に1つ（'+slots.length+'枠）', slots.length===IDKS.length&&new Set(slots).size===slots.length);
  ok('帯は画面の幅より長い', s.maxScroll()>0);
  s.scroll=0; s.onDrag(-300,4); frames(1); ok('指で引くと横に動く', s.scroll===300); s.onDrag(3,-200); ok('たての動きでは動かない', s.scroll===300);
  s.onDrag(99999,0); ok('左の端で止まる', s.scroll===0); s.onDrag(-99999,0); frames(1); ok('右の端で止まる', s.scroll===s.maxScroll());
  tap('帯を左へ'); ok('ボタンでも送れる', s.scroll<s.maxScroll()); s.scroll=0; frames(1);
  const last=IDKS[IDKS.length-1].id; tap('育成:'+last); frames(2); ok('えらんだ仲間が見える所まで帯が動く', s.focus===last&&s.scroll>0);
  s.scroll=0; frames(1); { const r=ui.regions.find(x=>x.label==='育成:'+IDKS[2].id).rect; ui.tap(r.x+r.w/2,r.y+r.h/2); } frames(1); ok('帯の3枠めを押すと、その仲間になる', s.focus===IDKS[2].id);
  // 4. 今までの機能
  tap('育成:kappa'); const lv=st.idk.kappa.level; tap('レベルを上げる'); ok('レベルを上げる', st.idk.kappa.level===lv+1);
  tap('好物をあげる'); ok('好物をあげる', st.idk.kappa.level===lv+2);
  st.idk.kappa.level=10; frames(1); tap('形態変化'); ok('形態の解放（第2形態）', st.idk.kappa.form===2); frames(100); await wait(2); at('f2');
  st.idk.kappa.level=30; st.evidence={photo:9,footprint:9,hair:9,recording:9,tail:2}; frames(100); at('f2ok'); tap('形態変化'); ok('形態の解放（真の姿）', st.idk.kappa.form===3); frames(100); await wait(2); at('f3');
  tap('育成:hanako'); frames(100); await wait(2); at('count'); ok('色違いの切り替え', ui.labels().includes('色違いの切り替え')); tap('色違いの切り替え'); ok('色違いの姿になる', st.idk.hanako.shinyOn===true); tap('色違いの切り替え');
  tap('育成:zashiki'); tap('形態変化'); ok('存在進化の確認が出る', ui.labels().includes('進化させる')&&st.idk.zashiki.form===3); tap('進化させる'); tap('本当に進化させる'); ok('存在進化', st.idk.zashiki.form===4&&st.idk.zashiki.count===5);
  ui.tapLabel('演出を飛ばす'); frames(1); ui.tapLabel('演出を飛ばす'); frames(2); ok('演出が閉じる', !s.anim);
  tap('育成:kuchisake'); frames(100); await wait(2); at('f4');
  // 朧車の強化は「朧車」の画面へ移った（追加仕様08 P4-4）。育成のボタンから開けて、項目を1段階上げられる
  tap('朧車の強化'); frames(2); ok('育成のボタンから、朧車の画面が開く', g.scene.constructor.name==='CarScene'); at('car'); { const cl=st.car.regen||0, orbs=st.orbs; tap('強化:regen'); ok('朧車の強化（項目を1段階）', st.car.regen===cl+1&&st.orbs<orbs); }
  g.go('training',{focus:'kuchisake'}); await wait(2); s=g.scene; ok('育成にもどれる', s.focus==='kuchisake'&&!s.car);
  tap('絵を大きく'); await wait(2); ok('絵を画面いっぱいに', ui.labels().includes('大きい絵をとじる')); at('zoom'); tap('大きい絵をとじる'); ok('大きい絵が閉じる', !s.zoom);
  for(const id of ['sky_fish','ojisan']){ if(!st.idk[id]) continue; tap('育成:'+id); await wait(2); log(`横に広い絵 ${id}: 高さ ${Math.round(s.bigH)}`); if(q.get('pick')===id||(!q.get('pick')&&id==='sky_fish')) at('wide'); }
  // 5. 全員を順に開いても、止まらない
  for(const y of IDKS){ tap('育成:'+y.id); for(let f=1;f<=y.forms.length;f++) tap('形態:'+f); } ok('全員を開ける', true);
  ok('育成は、指定した仲間を開く', (g.go('training',{focus:'hanako'}), frames(2), g.scene.focus==='hanako'));
  // 6. 編成と図鑑でも、大きく見られる
  g.go('formation'); frames(3); at('formation'); tap('大きく見る'); await wait(2); ok('編成: 大きく見る', ui.labels().includes('大きい絵をとじる')); at('formbig'); tap('大きい絵をとじる'); ok('編成: 閉じる', !g.scene.big);
  g.go('zukan'); frames(3); tap('図鑑:kuchisake'); frames(2); at('zukan'); tap('図鑑の絵:4'); await wait(2); ok('図鑑: 絵を大きく', ui.labels().includes('大きい絵をとじる')); at('zukanbig'); tap('大きい絵をとじる'); ok('図鑑: 閉じる', !g.scene.big);
  tap('図鑑の絵:1'); tap('大きい絵をとじる'); tap('言い伝え'); frames(1); tap('図鑑の絵:2'); ok('言い伝えの画面でも大きく見られる', !!g.scene.big); tap('大きい絵をとじる'); tap('とじる');
}
