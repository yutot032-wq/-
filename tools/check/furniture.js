// 家具の絵の確認: 家の部屋に家具を並べる。?set=0〜5 で並べる家具を切り替える（床8つ・壁4つずつ）。?h=時刻（既定15時。2 にすると寝ている）
// 例: tools/shot.sh out furniture.js room "&quiet=1&set=0"
import { FURNITURE } from '../../data/furniture.js';
export default async function({g,frames,tap,at,q,log}){
  const Real=Date; const fake=new Real(2026,11,15,Number(q.get('h')||15),0,0).getTime(); globalThis.Date=class extends Real{ constructor(...a){ if(a.length) super(...a); else super(fake); } static now(){ return fake; } };
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state;
  const house=st.town.cells.find(c=>c.type==='house'&&c.residents.length);
  const n=Number(q.get('set')||0);
  const floor=FURNITURE.filter(f=>f.place==='floor').slice(n*8,n*8+8), wall=FURNITURE.filter(f=>f.place==='wall').slice((n%4)*4,(n%4)*4+4);
  house.residents.length=1;
  house.residents[0].gifts=[...floor,...wall].map(f=>f.id);
  log('room '+house.residents[0].id+' '+house.residents[0].gifts.join(','));
  g.go('interior',{uid:house.uid}); for(let i=0;i<8;i++){ frames(5); await new Promise(r=>setTimeout(r,400)); } at('room'); // 絵の読み込みを待つ
  log('OK end');
}
