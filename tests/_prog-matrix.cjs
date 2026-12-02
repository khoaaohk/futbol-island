// prog-bg: runs tests/_prog.cjs over profiles x dwells x runs for one or more servers, sequentially (one browser at a time), and prints
// one line per run + medians. usage: node tests/_prog-matrix.cjs <outDir> <label=url> [label=url ...]   env: RUNS=2 WALK=0 CASES=wi0,wi6,cp0,cp6,wd0,wd6
const {execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const [outDir,...servers]=process.argv.slice(2);fs.mkdirSync(outDir,{recursive:true});
const RUNS=+(process.env.RUNS||2),WALK=process.env.WALK||'0';
const CASES={wi0:['webkit','iphone','',0],wi6:['webkit','iphone','',6],cp0:['chrome','pixel','',0],cp6:['chrome','pixel','',6],wd0:['webkit','desk','prebuilt=1',0],wd6:['webkit','desk','prebuilt=1',6]};
const want=(process.env.CASES||Object.keys(CASES).join(',')).split(',');
const rows=[];
for(const c of want)for(let i=1;i<=RUNS;i++)for(const s of servers){const i0=s.indexOf('='),label=s.slice(0,i0),url=s.slice(i0+1);const [eng,prof,q,dw]=CASES[c];
 const [b0,bq]=url.split('?'),qs=[bq,q].filter(Boolean).join('&'),u=b0+'/play'+(qs?'?'+qs:'');const out=path.join(outDir,`${label}-${c}-${i}.json`);
 try{const line=execFileSync(process.execPath,[path.join(__dirname,'_prog.cjs'),eng,u,String(dw),out],{env:{...process.env,FL_PROFILE:prof,WALK},encoding:'utf8',timeout:240000}).trim().split('\n').pop();
  const r=JSON.parse(line);const P=r.phases;
  const row={label,case:c,run:i,f0:r.frame0,ctl:r.ctl,progs:r.programs,title:P.title.n,play:P.play.n,after:P.after.n,blockPlay:P.play.block,worstPlay:P.play.syncWorst,blockAfter:P.after.block,hitch16:P.after.hitch16,worstAfter:P.after.syncWorst,gate:r.linkGate,err:(r.errors||[]).length};
  rows.push(row);console.log(JSON.stringify(row));}catch(e){console.log(JSON.stringify({label,case:c,run:i,fail:String(e.message||e).slice(0,160)}));}}
const med=a=>{const b=a.filter(x=>typeof x==='number').sort((x,y)=>x-y);return b.length?b[Math.floor((b.length-1)/2)]:null;};
for(const c of want)for(const s of servers){const label=s.split('=')[0];const rs=rows.filter(r=>r.case===c&&r.label===label);
 console.log(`MED ${label} ${c} f0 ${rs.map(r=>r.f0).join('/')} title ${med(rs.map(r=>r.title))} play ${med(rs.map(r=>r.play))} after ${med(rs.map(r=>r.after))} blockPlay ${med(rs.map(r=>r.blockPlay))} worstPlay ${med(rs.map(r=>r.worstPlay))} gate ${rs.map(r=>r.gate).join(' / ')}`);}
fs.writeFileSync(path.join(outDir,'rows.json'),JSON.stringify(rows,null,1));
