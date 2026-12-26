/**
 * The Current: fast streams along the outer rim of the sea, together one ring round all the islands (owner, Dec 25 2026: "a jet stream ... player can hop on like a train",
 * "the under water stream like in the movie Finding Nemo", "on the outer rim of the map"). Pure data and arithmetic, no three.js: the bake (seaFloor.ts, place.ts), the ride, the
 * look and the maps all read this one line. ISLAND metres, y from the water line down.
 * One soft closed curve, the way the water runs: east along the north, over the Open Blue, in between the stone towers, south past the Cleaning Station, west past the Deep Vents
 * and the Night Garden, north between the sea mounts and in past the Starfish Flats (moved out with the rim on Dec 25 2026: 6.3 km, before 5.35). Five calm pools cut it
 * into five streams; from the end of one you see the mouth of the next.
 */
/** The curve's own points: x, z in metres, how deep its middle lies in decimetres. Laid with under/habitats/band.py, heights.py and lay.cjs; tests/under-current.cjs checks it against the real floor. */
export const POINTS:readonly number[]=[-318,-477,45,-270,-501,118,-219,-507,119,-166,-502,129,-121,-475,69,-76,-450,118,-37,-414,87,10,-391,91,59,-374,74,112,-374,76,160,-395,77,204,-422,92,246,-454,120,295,-472,116,348,-475,109,398,-459,115,448,-448,48,501,-441,182,550,-461,242,596,-482,224,647,-497,233,699,-497,228,749,-483,231,801,-474,230,853,-479,230,904,-481,230,956,-485,230,1008,-480,230,1060,-484,230,1111,-484,230,1165,-481,231,1208,-447,228,1217,-393,233,1213,-342,224,1204,-290,223,1208,-238,106,1218,-187,139,1215,-135,109,1205,-84,194,1208,-32,238,1216,19,226,1216,72,232,1206,123,229,1204,175,230,1210,226,232,1217,278,226,1213,330,236,1205,381,151,1210,433,217,1215,485,192,1214,537,132,1203,588,236,1175,633,226,1128,658,218,1076,665,199,1024,667,169,972,661,214,920,665,206,869,669,243,817,669,185,765,663,198,713,661,145,661,666,130,610,670,180,558,669,198,506,663,238,454,661,226,402,666,226,351,670,145,299,670,103,247,666,124,195,664,157,143,668,97,91,669,127,40,665,206,-12,659,214,-64,662,216,-116,668,232,-168,669,226,-219,665,176,-271,659,213,-323,662,241,-375,668,181,-426,670,225,-478,665,230,-530,659,232,-582,662,211,-633,668,169,-685,670,223,-737,659,207,-784,636,204,-819,596,259,-834,545,143,-841,494,150,-835,442,129,-830,390,149,-831,338,248,-838,287,223,-842,235,141,-837,183,236,-831,132,226,-831,80,232,-838,28,229,-842,-24,230,-838,-75,230,-830,-127,229,-831,-179,175,-834,-231,239,-818,-282,227,-785,-323,230,-736,-345,234,-684,-344,215,-632,-339,222,-580,-338,52,-529,-340,110,-476,-345,61,-432,-374,76,-403,-418,169,-361,-450,156];
/** Middles of the calm pools, metres along the ring: under The Point, by the lone sea mount in the east, off the Deep Vents, off the Night Garden, between the two sea mounts in the west. */
export const POOLS:readonly number[]=[439,1922,2995,3803,5294];
export const CURRENT={
 /** Radius of the tunnel, and of its mouths; a mouth narrows over so many metres. */r:4.5,mouth:5.8,flare:15,
 /** Half a pool (m): from here to there you drift by yourself. */pool:20,
 /** m/s: twice the train (lib/town/trainSchedule.ts CRUISE = 12), and with Boost. */speed:24,rush:28,
 /** Water that is left under it (m). */under:1.6} as const;
/** The stream weaves (owner, Dec 25 2026: "the tunnel shape inside needs to bend more"): from the soft line it swings to the left and right and dives and rises. Waves a round,
 *  how far it swings (m), how deep it dives (m); it runs straight at the pools (measured along the soft line: `at`), and swings less where the line itself bends hard already. */
export const WEAVE={waves:[42,20],swing:[11,3.5],dive:1.6,dives:34,at:[430,1875,2925,3705,5160],calm:30,over:60,tight:1/54,/* and all of it a little inwards, off the sea's edge (m) */in:6} as const;
const SEGS=POINTS.length/3;
/** Samples of the ring, evenly spaced (a power of two: the way round is a mask). */
export const RING_N=2048;
export type Ring={/** Length all round, metres between two samples. */length:number;step:number;/** x, y, z a sample. */at:Float32Array;/** The way the water goes there (unit). */to:Float32Array;/** Radius of the tunnel, 0..1 how strong the stream is (0 in the pools). */wide:Float32Array;flow:Float32Array};
const soft=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Metres from the middle of the nearest pool, along a ring of length L. */
export function toPool(s:number,L:number){let d=1e9;for(const p of POOLS){const q=Math.abs(((s-p)%L+L*1.5)%L-L/2);if(q<d)d=q;}return d;}
/** Lays the weave on the soft line (x, y, z a point; l = metres along it) and measures it again. */
function weave(p:Float64Array,l:Float64Array,M:number){const L=l[M],W=Math.PI*2/L,q=new Float64Array(M*2),amp=new Float64Array(M);
 for(let i=0;i<M;i++){const a=((i-9+M)%M)*3,b=i*3,c=((i+9)%M)*3,x0=p[b]-p[a],z0=p[b+2]-p[a+2],x1=p[c]-p[b],z1=p[c+2]-p[b+2],d=Math.sqrt(x1*x1+z1*z1);let s=1e9;for(const o of WEAVE.at){const v=Math.abs(((l[i]-o)%L+L*1.5)%L-L/2);if(v<s)s=v;}
  const own=Math.abs(Math.atan2(x0*z1-z0*x1,x0*x1+z0*z1))/d,k=(WEAVE.waves[0]*W)**2*WEAVE.swing[0]+(WEAVE.waves[1]*W)**2*WEAVE.swing[1];amp[i]=soft(WEAVE.calm,WEAVE.over,s)*Math.max(.05,Math.min(1,(WEAVE.tight-own)/k));q[i*2]=-(z0+z1);q[i*2+1]=x0+x1;}
 for(let r=0;r<3;r++){const was=amp.slice(),w=7;let sum=0;for(let i=-w;i<=w;i++)sum+=was[(i+M)%M];for(let i=0;i<M;i++){amp[i]=sum/(2*w+1);sum+=was[(i+w+1)%M]-was[(i-w+M)%M];}}
 for(let i=0;i<M;i++){const a=i*3,s=l[i]*W,u=q[i*2],v=q[i*2+1],h=Math.sqrt(u*u+v*v),m=amp[i]*(WEAVE.in+WEAVE.swing[0]*Math.sin(WEAVE.waves[0]*s)+WEAVE.swing[1]*Math.sin(WEAVE.waves[1]*s+1.7));p[a]+=u/h*m;p[a+2]+=v/h*m;/* by the surf deck the floor lies level, no room to dive */p[a+1]-=amp[i]*WEAVE.dive*Math.max(soft(-290,-210,p[a+2]),soft(110,200,Math.abs(p[a]-85)))*(.5-.5*Math.cos(WEAVE.dives*s+.8));}
 for(let i=0;i<M;i++){const a=i*3,b=(i+1)%M*3;l[i+1]=l[i]+Math.sqrt((p[b]-p[a])**2+(p[b+1]-p[a+1])**2+(p[b+2]-p[a+2])**2);}}
let kept:Ring|null=null;
/** The ring, worked out once (about a millisecond). */
export function theRing():Ring{if(kept)return kept;
 const F=24,M=SEGS*F,p=new Float64Array(M*3),l=new Float64Array(M+1),n=RING_N,W:number[]=[];for(let k=0;k<F;k++){const t=k/F;W.push((1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6);}
 for(let i=0;i<SEGS;i++){const A=(i-1+SEGS)%SEGS*3,B=i*3,C=(i+1)%SEGS*3,D=(i+2)%SEGS*3;for(let k=0;k<F;k++){const w=k*4,o=(i*F+k)*3;for(let e=0;e<3;e++)p[o+(e===0?0:e===1?2:1)]=(W[w]*POINTS[A+e]+W[w+1]*POINTS[B+e]+W[w+2]*POINTS[C+e]+W[w+3]*POINTS[D+e])*(e===2?-.1:1);}}
 for(let i=0;i<M;i++){const a=i*3,b=(i+1)%M*3;l[i+1]=l[i]+Math.sqrt((p[b]-p[a])**2+(p[b+1]-p[a+1])**2+(p[b+2]-p[a+2])**2);}
 weave(p,l,M);
 const length=l[M],step=length/n,at=new Float32Array(n*3),to=new Float32Array(n*3),wide=new Float32Array(n),flow=new Float32Array(n);
 for(let i=0,k=0;i<n;i++){const s=i*step;while(l[k+1]<s)k++;const f=(s-l[k])/(l[k+1]-l[k]),a=k*3,b=(k+1)%M*3;for(let e=0;e<3;e++)at[i*3+e]=p[a+e]+(p[b+e]-p[a+e])*f;}
 for(let i=0;i<n;i++){const a=((i-1+n)%n)*3,b=(i+1)%n*3,x=at[b]-at[a],y=at[b+1]-at[a+1],z=at[b+2]-at[a+2],q=1/Math.sqrt(x*x+y*y+z*z);to[i*3]=x*q;to[i*3+1]=y*q;to[i*3+2]=z*q;
  const d=toPool(i*step,length)-CURRENT.pool;wide[i]=CURRENT.r+(CURRENT.mouth-CURRENT.r)*(1-soft(0,CURRENT.flare,d));flow[i]=soft(-1,4,d);}
 return kept={length,step,at,to,wide,flow};}
/** The streams as simple lines for both maps (an SVG path each, from the corner x0, z0): one soft line, and arrows the way it runs: `size` metres long, one in the middle or one every so many metres. */
export function streamLines(x0:number,z0:number,size:number,every=0):{line:string;arrow:string}[]{const R=theRing(),n=RING_N,at=(s:number)=>(Math.round(s/R.step)&(n-1))*3;return POOLS.map((p,k)=>{const a=p+CURRENT.pool,b=(k+1<POOLS.length?POOLS[k+1]:POOLS[0]+R.length)-CURRENT.pool;let line='',arrow='';for(let s=a;;s=Math.min(b,s+12)){const i=at(s);line+=(line?'L':'M')+(R.at[i]-x0).toFixed(1)+' '+(R.at[i+2]-z0).toFixed(1);if(s>=b)break;}
 const m=every?Math.max(1,Math.round((b-a)/every)):1;for(let q=0;q<m;q++){const i=at(a+(b-a)*(q+.5)/m),x=R.at[i]-x0,z=R.at[i+2]-z0,l=Math.sqrt(R.to[i]**2+R.to[i+2]**2),u=R.to[i]/l*size*.5,v=R.to[i+2]/l*size*.5;arrow+=`M${(x-u-v*1.1).toFixed(1)} ${(z-v+u*1.1).toFixed(1)}L${(x+u*.7).toFixed(1)} ${(z+v*.7).toFixed(1)}L${(x-u+v*1.1).toFixed(1)} ${(z-v-u*1.1).toFixed(1)}`;}return{line,arrow};});}
/** The sample of the ring nearest to a point (level = seen from above only). */
export function nearest(R:Ring,x:number,y:number,z:number,level=false){const n=RING_N,a=R.at,w=level?0:1;let best=1e18,k=0;const d=(i:number)=>{const o=i*3,u=a[o]-x,v=(a[o+1]-y)*w,q=a[o+2]-z;return u*u+v*v+q*q;};
 for(let i=0;i<n;i+=8){const q=d(i);if(q<best){best=q;k=i;}}for(let i=k-7,m=k+7;i<=m;i++){const j=i&(n-1),q=d(j);if(q<best){best=q;k=j;}}return k;}
const spot={d:0,y:0,wide:0,flow:0};
/** How far an island point is from the middle of the stream, seen from above (m). */
export const offStream=(x:number,z:number)=>over(x,z).d;
/** The stream seen from above: how far off it is here, how deep its middle and how wide, run on between two samples (from one to the next they would be steps in the sand). */
function over(x:number,z:number){const R=theRing(),n=RING_N,k=nearest(R,x,0,z,true),o=k*3,h=Math.sqrt(R.to[o]**2+R.to[o+2]**2),f=((x-R.at[o])*R.to[o]+(z-R.at[o+2])*R.to[o+2])/h/h/R.step,i=f<0?(k-1+n)&(n-1):k,j=(i+1)&(n-1),t=Math.max(0,Math.min(1,f<0?1+f:f)),a=i*3,b=j*3,m=(p:number,q:number)=>p+(q-p)*t,u=x-m(R.at[a],R.at[b]),w=z-m(R.at[a+2],R.at[b+2]);spot.d=Math.sqrt(u*u+w*w);spot.y=m(R.at[a+1],R.at[b+1]);spot.wide=m(R.wide[i],R.wide[j]);spot.flow=m(R.flow[i],R.flow[j]);return spot;}
/** The bed it has worn into the ground: metres of water that must be here (0 = leaves the floor as it is). Level under the tunnel, banks beside it. For the bake only. */
export function bedAt(x:number,z:number,bend=0){const o=over(x,z);if(o.d>30)return 0;const half=o.wide+1.4+bend,need=-o.y+o.wide+CURRENT.under,q=Math.max(0,o.d-half);return need-(q<4?q*q*.17:2.72+(q-4)*1.36);}
/** What it dug out lies beside it as low sand banks (0..1), so the shallow gardens stay as shallow as they were. For the bake only. */
export function bankAt(x:number,z:number){const o=over(x,z);return o.flow<.5?0:soft(.5,.95,o.flow)*soft(10,14,o.d)*(1-soft(29,37,o.d));}
/** Metres from the floor's depth up to the underside of the stream over it: how high a plant may grow here (99 = no stream). For the bake only. */
export function roomUnder(x:number,z:number,depth:number){const o=over(x,z),r=o.wide+.6;return o.d>r||o.flow<.05?99:depth+o.y-Math.sqrt(r*r-o.d*o.d);}
