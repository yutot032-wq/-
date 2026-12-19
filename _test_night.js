// 夜の見た目の確認（時刻を夜にして街とホームを出す）
export default async function({g,ui,frames,tap,at,log,q,stop}){
  Date.prototype.getHours=()=>22;
  tap('はじめる'); for(let i=0;i<5;i++) tap('dialog');
  const st=g.state; st.town.cells.find(c=>c.type==='house').owner='jinmenken';
  frames(3); at('homeNight');
  tap('街'); frames(3); at('townNight');
  const sc=g.scene; const p=sc.toScreen(4,3); sc.onTap(p.x,p.y+12); frames(1); tap('中に入る'); frames(3); at('interiorNight');
}
