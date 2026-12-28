// 生産をわかりやすく（追加仕様08 P2）: 道具箱、1店1品、好物の店は3種類まで、店員なしでもゆっくり作る、開店時の在庫、よろず屋、生産の一覧、古いセーブの移し替え。
// 止める場所: list（道具の一覧）/ food（好物の一覧）
import { ITEMS } from '../../data/items.js';
import { BUILDINGS, BUILDING_BY_ID } from '../../data/buildings.js';
import { IDKS } from '../../data/idk.js';
import { CONFIG } from '../../data/config.js';
import { loadState, newCell, saveState } from '../../js/state.js';
import { buyTool, productionList, shopTypeOf, tickTown } from '../../js/townLogic.js';
export default async function({g,ui,frames,tap,at,log}){
  const ok=(n,c)=>{ log((c?'OK ':'NG ')+n); if(!c) throw new Error(n); };
  tap('はじめる'); frames(3); tap('次へ'); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state;
  const tools=ITEMS.filter(i=>i.tool);
  ok('はじめての道具箱: すべての道具を3個ずつ', tools.every(i=>st.items[i.id]===3) && tools.length===11);
  ok('道具は1店1品', tools.every(i=>{ const s=shopTypeOf(i.id); return s && s.products.length===1; }));
  ok('どの品物も、作る店がちょうど1つ', ITEMS.every(i=>BUILDINGS.filter(b=>(b.products||[]).includes(i.id)).length===1));
  ok('好物の店は3種類まで', BUILDINGS.every(b=>(b.products||[]).length<=3));
  ok('どのIDKの好物も、作る店がある', IDKS.every(y=>y.copyLife||shopTypeOf(y.food)));
  ok('道具は1個3分', tools.every(i=>i.time===180));
  // 新しく建てた店は、在庫が半分。店員がいなくても、ゆっくり作る
  st.town.bought=6; const now=Date.now();
  const c=newCell(st,'denki',20,20); st.town.cells.push(c);
  ok('新しい店は、在庫が半分入って開店する', c.stock===BUILDING_BY_ID.denki.cap/2);
  c.stock=0; c.last=now-3600*1000; tickTown(st,now);
  log('店員なしで1時間: '+c.stock+'個'); ok('店員がいなくても、ゆっくり作る（得意な店員の3分の1より少し遅い）', c.stock>=3 && c.stock<=6);
  // よろず屋: 霊玉で道具を買う
  const keep=st.town.cells; st.town.cells=keep.filter(x=>x.type!=='workshop'); st.orbs=500; ok('よろず屋が無いと買えない', !buyTool(st,'camera')); st.town.cells=keep;
  if(!st.town.cells.some(x=>x.type==='workshop')) st.town.cells.push(newCell(st,'workshop',24,20)); st.orbs=500; const n0=st.items.camera; ok('よろず屋で、道具を1個買える', buyTool(st,'camera') && st.items.camera===n0+1 && st.orbs===500-CONFIG.town.yorozuPrice);
  ok('好物は買えない', !buyTool(st,'onigiri'));
  // 一覧
  const rows=productionList(st); ok('一覧に、すべての道具と好物が出る', rows.length===ITEMS.length);
  g.go('produce'); frames(3); at('list');
  ok('ぜんぶ受け取る', ui.labels().includes('ぜんぶ受け取る')); const pend=st.town.cells.reduce((s,x)=>s+(x.stock||0),0); const own=Object.values(st.items).reduce((s,v)=>s+v,0); tap('ぜんぶ受け取る'); ok('在庫が、持ち物へ移る', Object.values(st.items).reduce((s,v)=>s+v,0)===own+pend && pend>0);
  tap('生産の好物'); frames(2); at('food');
  // 古いセーブ: 作らなくなった品物の在庫は持ち物へ、道具は空の種類にだけ3個
  { const old=JSON.parse(JSON.stringify(st)); delete old.toolbox; delete old.news; old.items={candy:7};
    old.town.cells.push({uid:9001,type:'workshop',x:30,y:30,rot:0,residents:[],worker:null,product:'camera',stock:5,progress:0,last:now});
    old.town.cells.push({uid:9002,type:'greengrocer',x:34,y:30,rot:0,residents:[],worker:null,product:'apple',stock:4,progress:0,last:now});
    old.town.cells.push({uid:9003,type:'diner',x:38,y:30,rot:0,residents:[],worker:null,product:null,stock:6,progress:0,last:now});
    saveState(old); const s2=loadState();
    const f=(u)=>s2.town.cells.find(x=>x.uid===u);
    ok('古いセーブ: 工房のカメラの在庫は、持ち物へ', s2.items.camera===5 && f(9001).stock===0);
    ok('古いセーブ: 八百屋のりんごの在庫は持ち物へ。八百屋は、きゅうりを作る', s2.items.apple===4 && f(9002).product==='cucumber');
    ok('古いセーブ: 食堂の小豆飯の在庫は、そのまま', f(9003).stock===6);
    ok('古いセーブ: 持っている道具はそのまま、空の種類にだけ3個', s2.items.candy===7 && s2.items.sonic===3 && s2.toolbox===true);
    ok('古いセーブ: お知らせが1つ入る', s2.news.includes('shops08'));
    saveState(st); }
  log('done');
}
