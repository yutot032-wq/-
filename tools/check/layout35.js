// 品物の多い店（食堂は7つ）の「作るものをえらぶ」「店の品物」と、住人の多い家（4〜6体）の表示が、画面や右のボタンからはみ出さないことを確かめる。
// 止める場所: chooser / goods / house
import { BUILDINGS } from '../../data/buildings.js';
import { newCell } from '../../js/state.js';
import { townFacts } from '../../js/townLogic.js';
import { IDKS } from '../../data/idk.js';
export default async function({g,ui,frames,tap,at,q,log,stop}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; st.orbs=99999; st.town.bought=6; st.settings.townView='2d';
  for(const y of IDKS){ st.idk[y.id]={count:1,level:8,form:1}; }
  const big=[...BUILDINGS].filter(b=>b.products).sort((a,b)=>b.products.length-a.products.length)[0];
  log(`いちばん品物の多い店: ${big.name} ${big.products.length}個`);
  const shop=newCell(st,big.id,10,10); st.town.cells.push(shop);
  const house=newCell(st,'house',14,14,{residents:['kappa','jinmenken','zashiki','kyubi','happy','ojisan'].map(id=>({id,movedIn:Date.now()-9e8,gifts:[]}))}); house.stage=3; st.town.cells.push(house); townFacts(st);
  g.go('town'); frames(5);
  const sc=g.scene; sc.selected=shop; sc.chooser='product'; frames(3);
  const rects=ui.labels().filter(l=>l.startsWith('作る:')); log('作るものの行 '+rects.length);
  if(rects.length!==big.products.length) throw new Error('品物の行が足りない');
  for(const id of big.products){ sc.selected=shop; sc.chooser='product'; frames(2); tap('作る:'+id); frames(2); if((shop.product||big.products[0])!==id) throw new Error('えらべない: '+id); }
  log('どの品物もえらべる ok');
  sc.selected=shop; sc.chooser='product'; frames(2); at('chooser'); sc.chooser=null;
  sc.selected=house; frames(3); at('house');
  log('OK end');
}
