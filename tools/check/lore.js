// 図鑑の読み物: IDK15体の言い伝え（4つの文が、出会う → 仲間 → 真の姿 → 存在進化 で1つずつ読める）と形態への一言、人間13体の説明。
// 画像: tools/shot.sh <出力先> lore.js <止める場所> "&quiet=1&id=kappa"（lore1 / lore4 / human）
import { LORE, HUMAN_LORE } from '../../data/lore.js';
import { IDKS } from '../../data/idk.js';
import { HUMANS } from '../../data/enemies.js';
export default async function({g,ui,frames,tap,at,log,q}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; const id=q.get('id')||'kappa';
  const bad=IDKS.filter(y=>!(LORE[y.id]&&LORE[y.id].legend.length===4&&LORE[y.id].forms.length===3)).map(y=>y.id);
  log('言い伝え '+(IDKS.length-bad.length)+' / '+IDKS.length+'体（4つの文と、形態への一言3つ）'+(bad.length?' 足りない: '+bad.join():''));
  const len=IDKS.map(y=>LORE[y.id].legend.join('').length); log('言い伝えの長さ '+Math.min(...len)+'〜'+Math.max(...len)+'文字');
  log('人間の説明 '+HUMANS.filter(h=>HUMAN_LORE[h.id]).length+' / '+HUMANS.length+'体');
  // 画面に出ている文字を拾う
  const seen=()=>{ const out=[]; const ctx=document.getElementById('game').getContext('2d'); const f=ctx.fillText; ctx.fillText=function(s,...a){ out.push(String(s)); return f.call(this,s,...a); }; frames(1); ctx.fillText=f; return out.join(''); };
  const count=()=>{ const s=seen(); return LORE[id].legend.filter(l=>s.includes(l.slice(0,8))).length+' / 一言 '+LORE[id].forms.filter(l=>s.includes(l.slice(0,6))).length; };
  if(!st.idk[id]){ st.zukan[id]={seen:true,rules:[false,false,false],wins:0,befriended:0}; }
  tap('図鑑'); frames(2); tap('図鑑:'+id); frames(2); tap('言い伝え'); frames(2);
  if(!st.idk[id]) log('出会っただけ: 読める文 '+count()); else log('仲間（第1形態）: 読める文 '+count()); at('lore1');
  st.idk[id]={count:1,level:1,form:1}; log('仲間にした: '+count());
  st.idk[id].form=2; log('第2形態: '+count()); st.idk[id].form=3; log('真の姿: '+count()); st.idk[id].form=4; log('存在進化: '+count()); frames(2); at('lore4');
  tap('言い伝え'); frames(2); log('「きろく」に戻せる '+ui.labels().includes('言い伝え')); tap('とじる');
  // 人間
  st.humans.murabito=12; st.humans.boss_ou=1; tap('図鑑人間'); frames(2); tap('図鑑人:boss_ou'); frames(2); log('人間のくわしい画面に説明 '+seen().includes(HUMAN_LORE.boss_ou.slice(0,8))); at('human'); tap('人間をとじる');
}
