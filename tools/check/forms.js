// 第2・第3形態の画像の見え方: 図鑑と育成
import { IDKS } from '../../data/idk.js';
import { zukanEntry } from '../../js/state.js';
export default async function({g,frames,tap,at}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog');
  const st=g.state; const f=Number(new URLSearchParams(location.search).get('form')||3);
  for(const y of IDKS){ st.idk[y.id]={count:1,level:30,form:f}; const z=zukanEntry(st,y.id); z.seen=true; z.befriended=1; }
  g.go('zukan'); frames(4); at('zukan');
}
