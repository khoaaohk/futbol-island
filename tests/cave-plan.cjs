#!/usr/bin/env node
// The sea cave's plan (?shore=1&cave=1, lib/cave/cavePlan.ts). Jan 1 2027. usage: node tests/cave-plan.cjs [-v]
const assert=require('node:assert/strict'),{loader}=require('../scripts/west/load.cjs'),V=process.argv.includes('-v'),say=(...a)=>V&&console.log(...a);
const L=loader({search:'?look=comic&lag_stadium2=1&shore=1&cave=1',cove:true}),W=L('lib/town/shoreWest/index.ts'),M=L('lib/cave/cavePlan.ts'),G=L('lib/cave/gate.ts'),C=M.PLAN,N=C.nodes,DROP=.43;
// the switch
for(const [q,on] of [['?cave=1',false],['?shore=1',false],['?shore=1&cave=1',true],['?cave=1&shore=1',true],['?shore=1&cove=1',false],['?shore=1&cave=10',false],['?shore=1&cave=0',false],['?shore=1&cave=1&lag=0',false]])assert.equal(G.caveWanted(q),on,q);
assert.equal(G.cave(),undefined);assert.equal(G.caveHere(),false);
// rock over every roof: wet ways and the hall, half a metre grid
let least=99,where='',leastHall=99,hw='';for(let x=-446;x<-338;x+=.5)for(let z=-250;z<-140;z+=.5){const t=W.topAt(x,z);const top=(t===t?t:0)+DROP;/* beside the cliffs: the flat sand of the island, w .43 */
 const r=C.roofAt(x,z);if(r<90&&M.pastMouth(x,z)<-4&&top-r<least){least=top-r;where=[x,z,r.toFixed(1),top.toFixed(1)].join(' ');}
 const k=C.zone(x,z);if(k&&!(k==='throat'&&M.archV(x,z)<5)){const o=C.hallRoof(x,z);if(top-o<leastHall){leastHall=top-o;hw=[k,x,z,o.toFixed(1),top.toFixed(1)].join(' ');}}}
say('least rock over the wet ways',least.toFixed(1),'at',where,'| over hall, throat, ledge',leastHall.toFixed(1),'at',hw);assert.ok(least>=3,'thin roof '+where);assert.ok(leastHall>=2.5,'thin roof '+hw);
// the way
say('main way',M.WAY_LENGTH.toFixed(0),'m');assert.ok(M.WAY_LENGTH>200&&M.WAY_LENGTH<240);
for(let i=0;i<=400;i++){const p=C.at(i/400);assert.ok(C.q(p.x,p.z)<1);assert.ok(p.y>C.floorAt(p.x,p.z)&&p.y<C.roofAt(p.x,p.z),'the way leaves the water at '+i/400);assert.ok(Math.abs(C.along(p.x,p.z)-i/400)<.004);}
// two places far apart on the ways (over 30 m to swim) have 2.5 m of rock between their walls
const ids=Object.keys(N),D=Object.fromEntries(ids.map(a=>[a,Object.fromEntries(ids.map(b=>[b,a===b?0:1e9]))])),len=([a,b])=>Math.hypot(N[a].x-N[b].x,N[a].z-N[b].z);for(const e of C.edges)D[e[0]][e[1]]=D[e[1]][e[0]]=len(e);for(const k of ids)for(const a of ids)for(const b of ids)D[a][b]=Math.min(D[a][b],D[a][k]+D[k][b]);
let gap=99,gw='';const pt=(e,t)=>{const a=N[e[0]],b=N[e[1]],s=t*t*(3-2*t);return [a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,a.half+(b.half-a.half)*s];};
C.edges.forEach((e,i)=>C.edges.forEach((f,j)=>{if(j<=i)return;for(let s=0;s<=1;s+=.05)for(let t=0;t<=1;t+=.05){const swim=Math.min(...[0,1].flatMap(u=>[0,1].map(v=>len(e)*Math.abs(s-u)+D[e[u]][f[v]]+len(f)*Math.abs(t-v))));if(swim<30)continue;const a=pt(e,s),b=pt(f,t),d=Math.hypot(a[0]-b[0],a[1]-b[1])-a[2]-b[2];if(d<gap){gap=d;gw=e.join('')+' / '+f.join('');}}}));say('two ways nearest',gap.toFixed(1),gw);assert.ok(gap>=2.5,'ways too near: '+gw+' '+gap.toFixed(2));
// air: along the main way, pool and sea counted as air
const air=[0,...C.springs.slice(0,4).map(s=>C.along(s.x,s.z)*M.WAY_LENGTH).sort((a,b)=>a-b),C.along(N.E.x,N.E.z)*M.WAY_LENGTH];let long=0;for(let i=1;i<air.length;i++)long=Math.max(long,air[i]-air[i-1]);say('air at',air.map(a=>a.toFixed(0)).join(' '),'longest without',long.toFixed(0));assert.ok(long<=56);for(const s of C.springs)assert.ok(C.q(s.x,s.z)<.8);
// keepIn: two thousand places in and round the ways end inside, clear of roof and floor, and stay there
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;let n=0,stuck=0;while(n<2000){const p={x:-444+rnd()*105,y:-20+rnd()*22,z:-250+rnd()*108},q0=C.q(p.x,p.z);if(q0>1.6||M.pastMouth(p.x,p.z)>1.2)continue;n++;C.keepIn(p,.6);const f=C.floorAt(p.x,p.z),r=C.roofAt(p.x,p.z);assert.ok(C.q(p.x,p.z)<1,'outside at '+[p.x,p.z]);assert.ok(p.y>=f+.55&&p.y<=r-.55,'in the rock at '+[p.x,p.y,p.z,f,r]);const o={...p};C.keepIn(p,.6);if(Math.hypot(p.x-o.x,p.y-o.y,p.z-o.z)>.02)stuck++;}say('places that move again when held twice',stuck);assert.ok(stuck<40);
{const p={x:-402.5,y:-1,z:-254};assert.equal(C.keepIn(p,.6),false,'the sea before the exit is free');const c={x:N.A.x,y:-8,z:N.A.z};assert.equal(C.keepIn(c,.6),false,'the middle of a hall is free');}
// following wayOut from anywhere leads to an opening
let steps=0;for(let i=0;i<400;i++){const t=rnd(),e=C.edges[Math.floor(rnd()*C.edges.length)],[x,z,h]=pt(e,t),p={x:x+(rnd()-.5)*h,y:-8,z:z+(rnd()-.5)*h};if(C.q(p.x,p.z)>=.95||M.pastMouth(p.x,p.z)>0)continue;let k=0;for(;k<700;k++){const w=C.wayOut(p.x,p.z),o=N[w.to];if(Math.hypot(o.x-p.x,o.z-p.z)<1.5)break;p.x+=w.x*.25;p.z+=w.z*.25;C.keepIn(p,.5);}assert.ok(k<700,'no way out from '+[x,z]);steps=Math.max(steps,k);}say('longest way out',(steps*.25).toFixed(0),'m');
// dry: one piece, no step in the ground, head room where one walks
let jump=0,low=99;for(let x=-446;x<-412;x+=.25)for(let z=-240;z<-200;z+=.25){const k=C.zone(x,z);if(k!=='hall'&&k!=='throat')continue;const g=C.ground(x,z);for(const [a,b] of [[.25,0],[0,.25]]){const m=C.zone(x+a,z+b);if(m==='hall'||m==='throat')jump=Math.max(jump,Math.abs(C.ground(x+a,z+b)-g));}if(k==='hall'?M.hallQ(x,z)<.9:Math.abs(M.throatU(M.archU(x,z),M.archV(x,z)))<M.SIDE)low=Math.min(low,C.hallRoof(x,z)-g);}
say('largest step in a quarter metre',jump.toFixed(2),'lowest head room',low.toFixed(1));assert.ok(jump<.12);assert.ok(low>2,'low roof '+low);
for(const [x,z,k] of [[-437.5,-202.7,'throat'],[-428,-226,'pool'],[-440,-228,'hall'],[-416,-176,'ledge'],[-416,-181,'water'],[-437,-195,null],[-407,-200,null]])assert.equal(C.zone(x,z),k,[x,z]+'');
assert.ok(Math.abs(C.inset(-428,-226)-M.poolRadius(0))<1.5&&C.inset(-437,-226)===0&&C.inset(-416,-181)>1&&C.inset(-416,-176)===0);
// natural outlines (Khoa, Jan 1 2027: not perfectly round): nothing in them is a circle's arc, and yet there is room
{const S=L('lib/cave/shape.ts'),dev=(f,n)=>{const v=Array.from({length:n},(_,i)=>f(i/n*Math.PI*2)),m=v.reduce((a,b)=>a+b)/n;return [Math.min(...v)/m,Math.max(...v)/m];},[a,b]=dev(S.poolRadius,360),[c,d]=dev(S.lobe,360);say('pool radius / mean',a.toFixed(2),b.toFixed(2),'| hall',c.toFixed(2),d.toFixed(2));assert.ok(a<.86&&b>1.12&&c<.92&&d>1.06);
 let side=0;for(let u=.5;u<5;u+=.25)side=Math.max(side,Math.abs(S.archTop(u)-S.archTop(-u)));assert.ok(side>1.5,'the arch is the same on both sides');
 /* a way of 1.6 m at least between the pool and where the wall holds, all round */let way=99,at='';for(let k=0;k<720;k++){const t=k/360*Math.PI,c=Math.cos(t),s=Math.sin(t),r=S.poolRadius(t);let q=r;while(M.hallQ(S.POOL.x+c*q,S.POOL.z+s*q)<.9)q+=.05;if(q-r<way){way=q-r;at=t.toFixed(2);}}say('narrowest way round the pool',way.toFixed(1),'at',at);assert.ok(way>1.6);
 /* and past each block too, on one side */for(const [x,z,r] of S.BLOCKS){if(M.hallQ(x,z)>.85)continue;/* the lantern's shelf stands at the wall */const t=Math.atan2(z-S.POOL.z,x-S.POOL.x),d=Math.hypot(x-S.POOL.x,z-S.POOL.z);let q=d+r;while(M.hallQ(S.POOL.x+Math.cos(t)*q,S.POOL.z+Math.sin(t)*q)<.9)q+=.05;say('past the block',x,z,(q-d-r).toFixed(1));assert.ok(q-d-r>1.5,'no way past the block');assert.ok(M.hallQ(x,z)<.9);}
 for(const [x,z,r] of S.PILLARS){assert.ok(C.q(x,z)>1);for(let i=0;i<=400;i++){const p=C.at(i/400);assert.ok(Math.hypot(p.x-x,p.z-z)>r+2.2,'a pillar in the way');}}}
console.log('cave-plan: ok');
