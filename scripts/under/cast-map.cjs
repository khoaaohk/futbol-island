// Draws the letter maps and the row beside the Current of lib/under/castMore.ts: node scripts/under/cast-map.cjs [write] ; dev only. Run it again when the floor, the Current or the places change.
// Each square of open sea is offered the kinds that can live in it (depth, slope, the Current, the beaches); it takes the one whose own kind is farthest away.
process.chdir(require('node:path').resolve(__dirname,'../..'));require(process.cwd()+'/tests/stadium-land.cjs');
const fs=require('node:fs'),{load}=require('../surf/bundle.cjs'),F=load('lib/under/seaFloor.ts'),L=load('lib/town/landmass.ts'),R=load('lib/under/currentLine.ts'),S=load('lib/under/seaRegions.ts'),H=load('lib/under/seaPieces.ts'),B=load('lib/under/beachCast.ts'),M=load('lib/under/castMore.ts'),C=load('lib/under/castList.ts');
const FILE='lib/under/castMore.ts',I0=-13,I1=17,J0=-9,J1=9,deep=(x,z)=>F.seaDepthAt(x,z),inside=(x,z,m=14)=>Math.abs(x-S.SEA_EDGE.x)<S.SEA_EDGE.rx-m&&Math.abs(z-S.SEA_EDGE.z)<S.SEA_EDGE.rz-m&&H.hasPiece(Math.floor((x-S.PIECE_X0)/S.PIECE),Math.floor((z-S.PIECE_Z0)/S.PIECE));
/** Shallowest and deepest water within r metres; null = land in it or out of the sea. */
const round=(x,z,r)=>{let lo=1e9,hi=0;for(let q=0;q<=3;q++)for(let k=0;k<(q?12:1);k++){const X=x+Math.cos(k*.5236)*r*q/3,Z=z+Math.sin(k*.5236)*r*q/3;if(L.onLand(X,Z)||!inside(X,Z,4))return null;const d=deep(X,Z);lo=Math.min(lo,d);hi=Math.max(hi,d);}return {lo,hi};};
const beach=(x,z)=>{let d=1e9;for(let i=0;i<B.BEACHES.length;i+=2)d=Math.min(d,Math.hypot(B.BEACHES[i]-x,B.BEACHES[i+1]-z));return d;};
// letter: [kind, how far its round goes, may it live here (depth at home, shallowest and deepest round it, metres to the Current, to the nearest beach)]
const OPEN={r:['reef-shark',10,(d,w,s,b)=>w.lo>4.5&&d>7.5&&s>24&&b>110],h:['hammerhead',14,(d,w,s,b)=>w.lo>8&&d>15&&s>31&&b>150],s:['sunfish',8,(d,w,s)=>w.lo>6.6&&s>22],f:['sailfish',19,(d,w,s,b)=>w.lo>7&&d>10&&s>35&&b>70],b:['barracuda',7,(d,w,s)=>w.lo>3.6&&d>5.5&&s>20]};
const flat=(w,m)=>w.hi-w.lo<m,LOW={c:['cuttlefish',2,(d,w)=>d>3&&d<26&&flat(w,2.6)],p:['puffer',2,(d,w)=>d>3&&d<22&&flat(w,2.6)],l:['lobster',2,(d,w)=>d>3&&d<34&&flat(w,2.2)],i:['lionfish',3,(d,w)=>d>3&&d<34&&flat(w,3)],'*':['starfish',3,(d,w)=>d>2.6&&d<34&&flat(w,2.4)],n:['nautilus',3,(d,w)=>d>18&&w.lo>12],a:['angler',2,(d,w)=>d>27&&w.lo>22]};
const all=[...M.MORE.filter(e=>!e.id.startsWith('beside')),...M.SHORE_MORE].map(e=>({k:e.kind,x:e.x,z:e.z})),far=(k,x,z)=>{let d=400;for(const e of all)if(e.k===k)d=Math.min(d,Math.hypot(e.x-x,e.z-z));return d;},crowd=(x,z,r)=>all.filter(e=>Math.hypot(e.x-x,e.z-z)<r).length;
// ---- beside the Current: one about every 125 m, on the side with room, its depth the Current's own
const ring=R.theRing(),n=ring.at.length/3,K=['barracuda','reef-shark','sunfish','sailfish','hammerhead'],OFF=[21,26,23,37,33],REACH=[5,9,6,17,13],beside=[];
for(let q=0,last=-1;q<43;q++){let best=null;for(let e=-8;e<=8;e+=4){const i=((Math.round(q*n/43)+e)%n+n)%n,o=i*3,x=ring.at[o],y=ring.at[o+1],z=ring.at[o+2],tx=ring.to[o],tz=ring.to[o+2],l=Math.hypot(tx,tz);
 for(const side of [1,-1])for(let k=0;k<5;k++){if(k===last)continue;const X=x+tz/l*OFF[k]*side,Z=z-tx/l*OFF[k]*side;if(R.offStream(X,Z)<OFF[k]-3)continue;const w=round(X,Z,REACH[k]+2);if(!w||(k===1||k===4)&&beach(X,Z)<100)continue;const down=Math.max(k===2?4.2:3,Math.min(-y-.5,k===3?9:14,w.lo-2.6));if(w.lo<down+2.2||Math.abs(down+y)>9)continue;const v=Math.min(300,far(K[k],X,Z))-Math.abs(down+y)*6-crowd(X,Z,40)*30;if(!best||v>best.v)best={v,k,x:Math.round(X),z:Math.round(Z),down:Math.round(down*10)/10};}}
 if(!best){last=-1;continue;}last=best.k;beside.push(best.x,best.z,best.down,best.k);all.push({k:K[best.k],x:best.x,z:best.z});}
// ---- the squares
const near=(x,z,r)=>[...C.CAST].some(c=>Math.hypot(c.x-x,c.z-z)<r),grid=(T,low,share)=>{const g=[],G={};const list=[];for(let j=J0;j<=J1;j++)for(let i=I0;i<=I1;i++)list.push([i,j]);
 // not from the corner on, or every row would begin alike
 list.sort((a,b)=>M.homeIn(a[0]+40,a[1]-17,0).x%62-M.homeIn(b[0]+40,b[1]-17,0).x%62);
 for(const [i,j] of list){const {x,z}=M.homeIn(i,j,low);G[i+','+j]='.';if(!inside(x,z)||L.onLand(x,z))continue;const d=deep(x,z);if(!(d>2.6)||near(x,z,low?22:26))continue;if(crowd(x,z,low?26:34)>=share)continue;const s=R.offStream(x,z),b=beach(x,z);let best=null;
  for(const [c,[k,reach,may]] of Object.entries(T)){const w=round(x,z,reach+1.5);if(!w||!may(d,w,s,b))continue;const q=far(k,x,z);if(q<(low?70:95))continue;const v=q+(k==='angler'||k==='nautilus'?60:0)+(k==='hammerhead'||k==='sailfish'?40:0);if(!best||v>best.v)best={v,c,k};}
  if(best){G[i+','+j]=best.c;all.push({k:best.k,x,z});}}
 for(let j=J0;j<=J1;j++){let r='';for(let i=I0;i<=I1;i++)r+=G[i+','+j];g.push(r);}return g;};
const open=grid(OPEN,0,2),low=grid(LOW,1,2),count={};for(const e of all)count[e.k]=(count[e.k]||0)+1;
console.log(open.join('\n')+'\n\n'+low.join('\n'));console.log('beside the Current',beside.length/4,'; homes in all',JSON.stringify(count));
if(process.argv.includes('write')){let s=fs.readFileSync(FILE,'utf8');s=s.replace(/const BESIDE:readonly number\[\]=\[[^\]]*\];/,'const BESIDE:readonly number[]=['+beside.join(',')+'];').replace(/open:\[[^\]]*\]( as readonly string\[\])?/,'open:['+open.map(r=>"'"+r+"'").join(',\n  ')+'] as readonly string[]').replace(/low:\[[^\]]*\]( as readonly string\[\])?/,'low:['+low.map(r=>"'"+r+"'").join(',\n  ')+'] as readonly string[]');fs.writeFileSync(FILE,s);console.log('written');}
