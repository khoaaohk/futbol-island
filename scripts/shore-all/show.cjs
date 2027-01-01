// node show.cjs x0 x1 z0 z1 [step] : heights (dm, total) and what stands there, as text. After: node scripts/bake-shore-all.cjs --dry
const log=console.log;console.log=()=>{};process.argv.push('--dry');const P=require('../bake-shore-all.cjs');console.log=log;const [a,b,c,d,s=2]=process.argv.slice(2).filter(v=>v!=='--dry').map(Number);
const ch=[' ','.','p','s','f','B','w'];process.stdout.write('      ');for(let x=a;x<=b;x+=s)process.stdout.write(String(x).padStart(5));console.log();
for(let z=c;z<=d;z+=s){let l=String(z).padStart(5)+' ';for(let x=a;x<=b;x+=s){const i=P.idx(x+.5,z+.5);l+=((P.isl[i]?Math.round((P.out[i]+P.today[i])*100)/10:'~')+(P.foot[i]?'_':ch[P.room[i]])).padStart(5);}console.log(l);}
