#!/usr/bin/env node
// What grows on the green bank round the raised stadium (?shore=1): node scripts/bake-stadium-bank.cjs [--dry] [--plan=FILE] -> lib/town/shoreAll/bank.data.ts (1 s, light)
// Shapes: lib/town/shoreWest/tropic.ts, planted by lib/town/shoreAll/bankGreen.ts. The free lawn comes from shore-all/bank-keep.json (read from the built island: no way, wall, hedge,
// tree or lamp on it); heights are the game's own at planting. When the ground or the things on the bank change, that file has to be made again.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),base=path.join(__dirname,'..'),ts=require(base+'/node_modules/typescript'),cache=new Map();
const load=rel=>{const res=(from,s)=>{const b=s.startsWith('@/')?path.join(base,s.slice(2)):path.resolve(path.dirname(from),s);for(const e of ['.ts','.tsx','/index.ts',''])if(fs.existsSync(b+e)&&fs.statSync(b+e).isFile())return b+e;throw new Error('no '+s);},go=f=>{if(cache.has(f))return cache.get(f).exports;const m={exports:{}};cache.set(f,m);const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;new Function('exports','module','require',js)(m.exports,m,s=>s.startsWith('.')||s.startsWith('@/')?go(res(f,s)):require(require.resolve(s,{paths:[base]})));return m.exports;};return go(path.join(base,rel));};
globalThis.__fiStadium2Land=null;globalThis.__fiStadium2Land=load('lib/town/stadium2Land.ts');/* the rails as they run round the stadium */
const {sweepLine}=load('lib/town/palmSweep.ts'),R=load('lib/town/trainTrack.ts').TRACK,WY=load('lib/town/shoreAll/ways.ts'),PW=load('lib/town/stadium2/perimeterWalk.ts'),K=JSON.parse(fs.readFileSync(path.join(__dirname,'shore-all/bank-keep.json'),'utf8'));
const free=K.rows.map(r=>{const o=[];let v=0;for(const n of r){for(let i=0;i<n;i++)o.push(v);v=1-v;}return o;}),NX=free[0].length,NZ=free.length;
/** Metres from (x, z) to the nearest metre that is not bare lawn, at most 9. */
const room=(x,z)=>{const w=PW.s2WallAt(x,z);if(w.d<=PW.s2WalkOuter(w.s)+.5)return 0;/* the bowl and its ring walk */const i=Math.floor(x-K.x0),j=Math.floor(z-K.z0);let b=9;for(let q=-9;q<=9;q++)for(let p=-9;p<=9;p++){if(free[j+q]?.[i+p])continue;const u=Math.max(0,Math.abs(K.x0+i+p+.5-x)-.5),v=Math.max(0,Math.abs(K.z0+j+q+.5-z)-.5);b=Math.min(b,Math.hypot(u,v));}return b;};
const rail=(x,z)=>{let b=1e9;for(let i=0;i<R.n;i++)b=Math.min(b,(R.x[i]-x)**2+(R.z[i]-z)**2);return Math.sqrt(b);},RIDE=WY.rideWay(),ride=(x,z)=>Math.sqrt(RIDE.reduce((m,p)=>Math.min(m,(p[0]-x)**2+(p[1]-z)**2),1e9));
let seed=11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;},r1=v=>Math.round(v*10);
/** Metres from a crown to the nearest edge of a way: a frond is up to 4.4 m long and hangs 3 m under its hub. */
const over=(x,z)=>{const w=PW.s2WallAt(x,z);return Math.min(ride(x,z)-1.6,w.d-PW.s2WalkOuter(w.s),z>-98&&z<2?x+395.8:9);};
/** Kept low, for what one sees: the West Gate with the stadium's name from the beach and the station; Gate C from the ride way's bend. No palm, no tall shrub. */
const VIEWS=[[-400,-370,-86,-20],[-374,-353,40,72]],seen=(x,z)=>VIEWS.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
/** Open lawn to sit, land and kick a ball on: x, z, radius. */
const LAWNS=[[-363,99,6.5],[-388.5,80,4],[-342,97,5],[-358,70,4]],lawn=(x,z,r)=>LAWNS.some(([a,b,q])=>Math.hypot(x-a,z-b)<q+r);
/** Groups of coconut palms: x, z, how many, how wide, the shortest and the tallest trunk, the way the group leans (degrees, 0 = +x, 90 = +z). */
const GROUPS=[
 [-385.6,66,2,3,6.4,9.6,100],[-376.5,84,4,3.6,5.2,10,150],[-353,92.5,5,4.2,6.2,10.4,200],[-370,96.5,2,2.4,4.6,6.8,110],[-335,106,3,3.4,5.8,9.2,60],[-349,109.5,2,2.4,5,7.4,-60],[-318,107,3,3.2,6,9.8,20],[-333,89.5,1,0,8.8,8.8,215],[-347,86.5,1,0,9.6,9.6,-30],
 [-349,66.5,2,2,6.6,9,100],[-376.6,61.5,1,0,9.8,9.8,-60],[-380.5,52,2,2.2,6,8.6,120],
 [-392,-109,3,4.6,5.8,9.2,-80],[-391.6,-127,2,3.4,6.6,8.8,95],[-391.5,-145.5,3,3.8,5.4,8.8,60],[-391.8,-91.5,1,0,7.6,7.6,-95],[-391.6,-11.5,2,3,6.2,8.6,80],
 [-378.8,-119,1,0,7.2,7.2,170],[-379,8.5,2,2.6,5.6,7.8,160],[-380,-10.5,1,0,6.8,6.8,175]];
const palms=[],spots=[],put=[];
for(const [x,z,n,w,l0,l1,to] of GROUPS){let k=0;const len=Array.from({length:n},(_,i)=>n===1?l1:l0+(l1-l0)*((n-1-i)/(n-1)*.72+.28*rnd()));
 for(let t=0;t<900&&k<n;t++){const a=rnd()*6.283,d=w*Math.sqrt(rnd())*(n===1?0:1)+t*.003,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;if(room(u,v)<1.7||rail(u,v)<7||ride(u,v)<3.4||seen(u,v)||lawn(u,v,.5)||put.some(p=>p[2]>1&&Math.hypot(p[0]-u,p[1]-v)<2.7))continue;
  const L=len[k],out=n===1?to:to+(Math.atan2(v-z,u-x)*57.3-to-360*Math.round((Math.atan2(v-z,u-x)*57.3-to)/360))*.45+34*(rnd()-.5),foot=L>8.6?64+9*rnd():n>1&&k===n-1?50+6*rnd():56+14*rnd(),tip=79+8*rnd(),bow=(rnd()-.5)*56,o={length:L,foot,tip,bow:bow/100,...(foot<56?{hold:1.2}:{})},q=sweepLine(o).at(1),c=Math.cos(out/57.2958),s=Math.sin(out/57.2958),hx=u+c*q[0]-s*q[2],hz=v+s*q[0]+c*q[2];
  /* the crown: clear of wires and train, and over a head on wheels where a way runs under it */if(rail(hx,hz)<8.4||over(hx,hz)<4.5&&q[1]<8.6||seen(hx,hz)||hx>-374&&hz<44&&hz>-150||palms.some(p=>Math.hypot(p.hub[0]-hx,p.hub[1]-hz)<1.6&&Math.abs(p.hub[2]-q[1])<1.4))continue;
  palms.push({hub:[hx,hz,q[1]],row:[r1(u),r1(v),r1(L),Math.round(foot),Math.round(tip),Math.round((out+720)%360),Math.round(bow),3+Math.floor(rnd()*3),rnd()<.35?1:0,Math.round(93+12*rnd())]});put.push([u,v,1.5]);k++;}if(k<n)console.log('palms: only',k,'of',n,'at',x,z);}
/** One plant within `w` of (x, z). */
const add=(k,x,z,w,s,v,r,tall=0,a=rnd()*360,from=0)=>{for(let t=0;t<60;t++){const b=rnd()*6.283,d=w*(from+(1-from)*Math.sqrt(rnd())),u=x+Math.cos(b)*d,y=z+Math.sin(b)*d;if(room(u,y)<Math.min(r,1.3)*.8+.15||rail(u,y)<5.6+r*.5||ride(u,y)<1.9+r||tall>1.2&&seen(u,y)||lawn(u,y,.2)||put.some(p=>Math.hypot(p[0]-u,p[1]-y)<(p[2]>1?.45+r*.55:(p[2]+r)*.72)))continue;spots.push([k,r1(u),r1(y),Math.round(s*100),v,Math.round(a)]);put.push([u,y,Math.min(r,1)]);return true;}return false;};
/** Beds: x, z, how wide, how full, the petals (0 bougainvillea, 1 hibiscus, 2 lantana, 3 cream, 4 violet, 5 yellow), what stands tallest in it. */
const bed=(x,z,w,n,v,top)=>{if(top==='b')add('b',x,z,w*.5,2.4+.6*rnd(),0,1,2.6);if(top==='p')add('p',x,z,w*.6,1.2+.3*rnd(),0,.8,1.3);if(top==='r'||top==='b')add('r',x,z,w*.8,.95+.4*rnd(),v,1,1.1);if(top==='h')add('h',x,z,w*.7,.85+.25*rnd(),v,.95,1);
 for(let i=0;i<n;i++){const q=rnd();q<.36?add('f',x,z,w,.8+.55*rnd(),[0,1,4,5][Math.floor(rnd()*4)],.6):q<.58?add('m',x,z,w,.95+.5*rnd(),Math.floor(rnd()*3),.75):q<.84?add('g',x,z,w*1.25,.7+.45*rnd(),Math.floor(rnd()*6),.45):q<.93?add('d',x,z,w*1.3,.7+.35*rnd(),v||3,.7):add('a',x,z,w,.85+.2*rnd(),0,.7);}};
const TOP=['b','r','p','h','r','b','h'],FL=[1,0,5,2,4,0,1,3];GROUPS.forEach(([x,z,n,w],i)=>{const m=w+1.3;bed(x,z,m,n===1?3:3+n,FL[i%8],n===1?'':TOP[i%7]);if(i%3===0)add('n',x,z,m,.7,0,.4);if(i%4===1)add('l',x,z,m+1,1.9+.4*rnd(),0,.8);if(i%2===0){add('s',x,z,m,.42+.3*rnd(),0,.5);if(i%4===0)add('s',x,z,m,.3+.2*rnd(),0,.4);}});
/** Beds without a palm. */
for(const b of [[-390.5,58,2,4,0,'h'],[-381,75.5,1.8,3,5,'p'],[-362,88,2,4,1,'r'],[-357,104.5,2.2,4,4,'b'],[-343,103,2,3,2,'h'],[-327,98.5,2.2,4,0,'r'],[-340,81,1.8,3,1,'p'],[-326,114.5,2,3,5,'h'],[-309,114,2,3,0,'r'],[-359,62.5,1.6,3,3,'h'],[-377,60,1.6,3,2,'p'],[-342,63,1.5,3,0,'r'],
 [-368,65.5,2,4,1,'d'],[-387.4,27,1,3,1,'h'],[-383.5,41.5,1.2,3,4,''],[-391.5,-118,1.6,3,0,'r'],[-392,-99.5,1.4,3,1,'h'],[-390.6,-136,1.6,3,5,'p'],[-390.4,-79,1.2,3,2,'h'],[-391.6,-26,1.4,3,0,'h'],[-391.2,-3,1.2,3,5,'p'],[-389.6,12,1.2,2,4,'h'],[-389.4,-154,1.6,3,3,'r'],[-388.7,-66,.9,2,1,''],
 [-379,-133,1.3,2,1,'h'],[-379,-110,1.2,3,0,''],[-379,-92,1.3,2,5,'h'],[-378.6,-1.5,1.2,3,2,'h'],[-379,19,1.3,3,0,'r'],[-378.8,-19.5,1.1,2,1,'h'],[-371.5,34,1,2,2,''],[-373,46,1.2,3,4,'']])bed(...b);
/** Low things on the ledge between the hedge and the low wall, where it is wide enough. */
for(let z=-136;z<16;z+=3.4+4.5*rnd())if(z<-84||z>-22)add(rnd()<.45?'f':rnd()<.6?'d':'g',-384.3,z,.5,.6+.25*rnd(),[1,4,5][Math.floor(rnd()*3)],.45);
/** Loose tufts and flowers over the lawns, thick and thin. */
for(let t=0;t<330;t++){const x=-398+92*rnd(),z=10+110*rnd(),k=Math.sin(x*.21+z*.13)+Math.sin(z*.31-x*.09);if(k<.35||z>120-(x+398)*-.02)continue;const q=rnd();add(q<.62?'g':q<.86?'d':'f',x,z,.1,.55+.45*rnd(),q<.62?Math.floor(rnd()*6):[1,3,4,5][Math.floor(rnd()*4)],.5);}
for(let t=0;t<26;t++){const z=t%2?-158+76*rnd():-30+42*rnd();add(rnd()<.7?'g':'d',-391.8,z,1.8,.55+.4*rnd(),1+Math.floor(rnd()*4),.45);}
/* Khoa, Dec 31 2026: "make the palm trees lean more on the west side". Every foot stays; from foot to crown most leaned 15 to 30 degrees; the same evening, over West Beach: "slanted more and face towards the ocean more": 20 to 38, out to the sea (180) and a little apart from the others in their group. The crown keeps its own reach and two metres more from the train. Own dice: nothing else moves. */
{let q0=501;const r=()=>{q0=(q0*1103515245+12345)%2147483648;return q0/2147483648;};let left=0;for(const p of palms){const [x,z,L]=p.row.map(v=>v/10),old=p.row.slice(),mates=palms.filter(q=>q!==p&&Math.hypot(q.row[0]/10-x,q.row[1]/10-z)<8),mx=mates.reduce((a,q)=>a+q.row[0]/10,0)/(mates.length||1),mz=mates.reduce((a,q)=>a+q.row[1]/10,0)/(mates.length||1),f=Math.atan2(z-mz,x-mx),w=mates.length?.35:0,most=r()<.12?19:24+14*r(),far=Math.min(8.4,Math.min(3.6,1.55+L*.235)*.92+3.4);let ok=false;
  for(let t=0;t<240&&!ok;t++){const tilt=Math.max(12,most*(1-t/520)),tip=Math.round(82+6*r()),foot=Math.round((90-tilt-.444*tip)/.556),home=t<150?Math.atan2(w*Math.sin(f),-1+w*Math.cos(f)):old[5]/57.2958,to=home+(r()-.5)*.7*(1+t/70),bow=Math.round((r()-.5)*60),o={length:L,foot,tip,bow:bow/100,...(foot<56?{hold:1.2}:{})},line=sweepLine(o),c=Math.cos(to),n=Math.sin(to),at=u=>{const q=line.at(u);return [x+c*q[0]-n*q[2],z+n*q[0]+c*q[2],q[1]];},[hx,hz,hy]=at(1);
   if(rail(hx,hz)<far||over(hx,hz)<(hy>5.6?3:4.5)||seen(hx,hz)||hx>-374&&hz<44&&hz>-150||palms.some(q=>q!==p&&Math.hypot(q.hub[0]-hx,q.hub[1]-hz)<2.2&&Math.abs(q.hub[2]-hy)<1.8))continue;if([.2,.35,.5,.65,.8].some(u=>{const [a,b,h]=at(u);return h<3.2&&over(a,b)<1.2||room(a,b)<.3&&h<2.4;}))continue;
   p.hub=[hx,hz,hy];p.row.splice(3,4,foot,tip,Math.round((to*57.2958+720)%360),bow);ok=true;}if(!ok)left++;}console.log('leaned anew',palms.length-left,'as they were',left);}
/* two whose leaves lay over the ride way (tests/shore-clear-roads.cjs): a step off it, everything else stays where it stood */
for(const s of spots)if(['-3843,423','-3783,594'].includes(s[1]+','+s[2])){const x=s[1]/10,z=s[2]/10,p=RIDE.reduce((a,b)=>Math.hypot(b[0]-x,b[1]-z)<Math.hypot(a[0]-x,a[1]-z)?b:a),l=Math.hypot(x-p[0],z-p[1]);s[1]=r1(x+(x-p[0])/l*.6);s[2]=r1(z+(z-p[1])/l*.6);}
const kinds=[...new Set(spots.map(s=>s[0]))].filter(k=>k!=='n'/* no coconuts on the ground (Khoa, Dec 31 2026); still thrown, so the rest stays where it was */),by=kinds.map(k=>k+spots.filter(s=>s[0]===k).map(s=>s.slice(1).join(',')).join(';')).join('|');
const text=`// Written by scripts/bake-stadium-bank.cjs: what grows on the green bank round the raised stadium (?shore=1).
/** x, z, length (tenths of a metre), foot, tip, to (degrees), bow (hundredths), coconuts, dry fronds, crown (hundredths) */
export const BANK_PALMS='${palms.map(p=>p.row.join(',')).join(';')}';
/** a letter (shoreWest/tropic.ts grow), then x, z (tenths), size (hundredths), sort, turn (degrees) */
export const BANK_SPOTS='${by}';
`;
console.log(palms.length,'palms',palms.map(p=>p.row[2]/10).sort((a,b)=>a-b).join(' '),'|',spots.length,'plants',kinds.map(k=>k+spots.filter(s=>s[0]===k).length).join(' '),'| gzip',zlib.gzipSync(text).length);
const W=process.argv.find(a=>a.startsWith('--plan='));if(W)fs.writeFileSync(W.slice(7),JSON.stringify({palms:palms.map(p=>p.row),plants:spots.map(s=>[{f:0,g:0,m:0,a:1,p:1,r:4,h:4,b:1,d:2,v:3,n:2,l:2,s:2}[s[0]],s[1],s[2]]),rocks:spots.filter(s=>s[0]==='s').map(s=>[s[1],s[2]])}));
if(!process.argv.includes('--dry'))fs.writeFileSync(base+'/lib/town/shoreAll/bank.data.ts',text);
