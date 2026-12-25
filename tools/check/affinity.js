// ボスとの相性: 昼のボス戦でだけ、仲間ごとに体力と攻撃へ小さな補正がかかる。出撃前の画面に、得意・苦手が出る。深夜・丑三つ・ふつうのステージには無い。
// 画像: tools/shot.sh <出力先> affinity.js detail "&quiet=1"
import { FIT } from '../../data/fit.js';
import { STAGES } from '../../data/stages.js';
import { unitDef } from '../../js/state.js';
export default async function({g,ui,frames,tap,at,log}){
  tap('はじめる'); frames(2); tap('とばす'); for(let i=0;i<7;i++) tap('dialog'); const st=g.state; st.battleTip=true;
  for(const s of STAGES) st.invasion.cleared[s.id]=true; for(const id of ['zashiki','nessie','ittan','hanako']) st.idk[id]={count:1,level:32,form:2};
  st.party=['zashiki','nessie','ittan','hanako','kappa']; st.story={ch1_start:1,ch2_start:1,ch3_start:1,ch4_start:1,ch5_start:1};
  log('相性のあるボス戦 '+Object.keys(FIT.boss).join()+' / 倍率の幅 '+Object.entries(FIT.boss).map(([k,v])=>k+': '+Math.min(...Object.values(v))+'〜'+Math.max(...Object.values(v))).join(' '));
  const seen=()=>{ const out=[]; const ctx=document.getElementById('game').getContext('2d'); const f=ctx.fillText; ctx.fillText=function(s,...a){ out.push(String(s)); return f.call(this,s,...a); }; frames(1); ctx.fillText=f; return out; };
  g.go('map',{chapter:5}); frames(2); tap('ステージ5-5'); frames(2); const t=seen(); log('5-5の出撃前: 得意 '+t.filter(s=>s==='得意').length+'体 苦手 '+t.filter(s=>s==='苦手').length+'体 説明あり '+t.some(s=>s.includes('ボスとの相性'))); at('detail');
  tap('出撃'); frames(3); let b=g.scene.battle; const d=(id)=>b.partyById[id].hp+'/'+unitDef(st,id).hp;
  log('5-5の戦闘: 座敷わらしの体力 '+d('zashiki')+'（×'+FIT.boss['5-5'].zashiki+'） ネッシー '+d('nessie')+'（×'+FIT.boss['5-5'].nessie+'）'); g.scene.retreat(); frames(2);
  g.go('map',{chapter:5}); frames(2); tap('ステージ5-4'); frames(2); log('5-4（ボス戦でない）: 相性の表示なし '+!seen().some(s=>s==='得意'||s==='苦手')); tap('出撃'); frames(3); b=g.scene.battle; log('5-4の戦闘: 座敷わらしの体力 '+d('zashiki')+' そのまま'); g.scene.retreat(); frames(2);
  g.go('battle',{mode:'invasion',stageId:'N5-5'}); frames(3); b=g.scene.battle; log('深夜の5-5: 座敷わらしの体力 '+d('zashiki')+' そのまま（相性は昼のボス戦だけ）'); g.scene.retreat(); frames(2);
}
