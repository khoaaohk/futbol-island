/**
 * The reefs of the plan (lib/graphics/reefPlan.ts: the coral you see from the air) as walls under water, and the small patch reefs near the
 * shores. Only the bake and the tests read this file; the game gets the ready heights (tile.ts).
 *
 *   the plan's reefs   they rise at the very edge that is painted on the sea; the lanes between them are canyons, never narrower than LANE
 *   a wall             bends evenly (BEND), so it is steep and still a soft piece of floor; steeper things (ledges, arches) are models
 *   the tops           two or three metres over the shallow gardens, up to nine over deeper ground, rolling, with low heads
 *   patch reefs        a low mound here and there on the sand, at no regular step
 */
import {reefLaneAt,reefPlanAt} from '../graphics/reefPlan';
import {BEACHES,OFFING} from './beachCast';
import {NOOKS,PLANNED} from './seaPlaces';
import {PIECE,PIECE_X0,PIECE_Z0,SURF_Z} from './seaRegions';

export const WALLS={/** Half the width of the narrowest canyon floor (m). */lane:3.4,/** How much a wall bends at most, a metre high and wide: tall ones (9 m), low ones (5 m). */bend:[.048,.092] as const,tall:[5,9] as const,/** From here (m off the shore) the reefs stand at their full height. */from:[40,58] as const,};
const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(i:number,j:number,s:number)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263)^Math.imul(s,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
/** > 0 where reef stands: the plan, but no canyon narrower than it should be. */
function edge(x:number,z:number){const m=reefPlanAt(x,z);if(m<-1.5)return m;const e=1.5,L=reefLaneAt(x,z),g=Math.hypot(reefLaneAt(x+e,z)-reefLaneAt(x-e,z),reefLaneAt(x,z+e)-reefLaneAt(x,z-e))/(2*e);return Math.min(m*4,L/Math.max(g,.004)-WALLS.lane);}
// ---- Metres to the edge of the reef, + inside (exact to a few centimetres), and the two walls that stand on it: a tile of 64 m at a time.
type Tile={d:Float32Array;tall:Float32Array;low:Float32Array};
const T=64,FAR=18,W=T+FAR*2,n1=W+1,tiles=new Map<string,Tile>();
/** An even bend up, an even bend down: 0 at the foot, 1 at the rim. */
const wall=(t:number)=>t<=0?0:t>=1?1:t<.5?2*t*t:1-2*(1-t)*(1-t);
/** The wall over the distances, and then no crest or gully in it bends more than `most`: where two walls meet the ridge is worn round, as in nature. */
function raise(s:Float32Array,most:number){const w=2/Math.sqrt(most),p=new Float32Array(s.length);for(let k=0;k<s.length;k++)p[k]=wall((s[k]+1)/w);
 for(let go=0;go<70;go++){let worst=0;for(let b=1;b<W;b++)for(let a=1;a<W;a++){const k=b*n1+a,x=p[k-1]+p[k+1]-2*p[k],z=p[k-n1]+p[k+n1]-2*p[k],m=most*.93;let e=0;if(Math.abs(x)>m)e+=x-Math.sign(x)*m;if(Math.abs(z)>m)e+=z-Math.sign(z)*m;if(e){p[k]+=e*.30;worst=Math.max(worst,Math.abs(e));}}if(worst<.003)break;}
 return p;}
function tile(i:number,j:number){const key=i+'_'+j;let q=tiles.get(key);if(q)return q;const x0=i*T-FAR,z0=j*T-FAR,n=n1,v=new Float32Array(n*n);for(let b=0;b<n;b++)for(let a=0;a<n;a++)v[b*n+a]=edge(x0+a,z0+b);
 const P:number[]=[];for(let b=0;b<n;b++)for(let a=0;a<n;a++){const p=v[b*n+a];if(a<W){const q=v[b*n+a+1];if(p>0!==q>0)P.push(a+p/(p-q),b);}if(b<W){const q=v[b*n+n+a];if(p>0!==q>0)P.push(a,b+p/(p-q));}}
 const d=new Float32Array(n*n).fill(FAR*FAR);for(let k=0;k<P.length;k+=2){const px=P[k],pz=P[k+1];for(let b=Math.max(0,Math.ceil(pz-FAR));b<=Math.min(W,pz+FAR);b++)for(let a=Math.max(0,Math.ceil(px-FAR));a<=Math.min(W,px+FAR);a++){const q=(a-px)**2+(b-pz)**2;if(q<d[b*n+a])d[b*n+a]=q;}}
 for(let k=0;k<d.length;k++)d[k]=Math.sqrt(d[k])*(v[k]>0?1:-1);
 q={d,tall:raise(d,WALLS.bend[0]),low:raise(d,WALLS.bend[1])};tiles.set(key,q);if(tiles.size>420)tiles.delete(tiles.keys().next().value!);return q;}
/** Metres inside the plan's reef (- = outside it), at most 18 either way. */
export function reefInside(x:number,z:number){const i=Math.floor(x/T),j=Math.floor(z/T),d=tile(i,j).d,u=x-i*T+FAR,v=z-j*T+FAR,a=Math.floor(u),b=Math.floor(v),p=u-a,q=v-b,k=b*n1+a;return(d[k]*(1-p)+d[k+1]*p)*(1-q)+(d[k+n1]*(1-p)+d[k+n1+1]*p)*q;}
/** 0 at the foot .. 1 on top, for a wall `H` metres high. Read as a smooth sheet (cubic B-spline), so no line of the raster shows. */
function wallAt(x:number,z:number,H:number){const i=Math.floor(x/T),j=Math.floor(z/T),t=tile(i,j),u=x-i*T+FAR,v=z-j*T+FAR,a=Math.floor(u),b=Math.floor(v),w=(f:number)=>[(1-f)**3/6,(3*f**3-6*f*f+4)/6,(-3*f**3+3*f*f+3*f+1)/6,f**3/6],X=w(u-a),Z=w(v-b),m=sm(WALLS.tall[0],WALLS.tall[1],H);let r=0;
 for(let e=0;e<4;e++)for(let c=0;c<4;c++){const k=(b+e-1)*n1+a+c-1;r+=X[c]*Z[e]*(t.low[k]+(t.tall[k]-t.low[k])*m);}return r;}
/** The big things that stand in open water keep sand round them. */
const clearing=(x:number,z:number)=>{let k=1;for(const m of PLANNED){const r=m.keep??(m.kind==='arch'||m.kind==='gate'?17:m.kind==='stack'?8:m.kind==='cave'?0:12)*(m.s??1);if(r<=0)continue;const d=Math.hypot(x-m.x,z-m.z);if(d<r+12)k=Math.min(k,sm(r*.8,r+12,d));}for(const n of NOOKS)if(n.kind==='crown'){const d=Math.hypot(x-n.x,z-n.z);if(d<20)k=Math.min(k,sm(8,20,d));}return k;};

// ---- Patch reefs: random places on the sand off the shores, no two steps between them alike.
export type Patch={x:number;z:number;/** half width */r:number;/** how high */up:number;seed:number};
let patches:Patch[]|null=null;
/** `depth` = metres of water before anything grew, `shore` = metres to the shore, `free` = nothing named lies here. */
export function patchReefs(depth:(x:number,z:number)=>number,shore:(x:number,z:number)=>number,free:(x:number,z:number,r:number)=>boolean):readonly Patch[]{if(patches)return patches;const l:Patch[]=[],
  add=(x:number,z:number,r:number,seed:number,gap:number)=>{if(l.some(p=>Math.hypot(p.x-x,p.z-z)<p.r+r+gap)||reefInside(x,z)>-(r+5)||!free(x,z,r))return false;/* its garden lies whole in one piece of the sea */const px=((x-PIECE_X0)%PIECE+PIECE)%PIECE,pz=((z-PIECE_Z0)%PIECE+PIECE)%PIECE;if(Math.min(px,pz,PIECE-px,PIECE-pz)<6.7)return false;const d=depth(x,z),at=[0,1.57,3.14,4.71].map(a=>depth(x+Math.cos(a)*r,z+Math.sin(a)*r));if(d<2.9||at.some(q=>q<2.3)||Math.max(...at)-Math.min(...at)>.55*r)return false;l.push({x,z,r,up:Math.min(1.5,.026*r*r+.25,(d-2.45)*.55),seed});return true;};
  // three beaches where the surf, a seam between pieces or a flat reef left no room: theirs are set by hand
  for(const [x,z,r,seed] of [[621.8,-306.4,4.3,31],[557.4,-306.2,4.5,118],[455.5,83.5,4.4,77]])l.push({x,z,r,up:.6,seed});
  // where a swimmer comes down off a beach there are two near by
  for(const [list,k] of [[BEACHES,0],[OFFING,1]] as const)for(let i=0;i<list.length;i+=2){const x=list[i],z=list[i+1],s=Math.round(x*3+z*7);if(reefInside(x,z)>-1)continue;let left=2-k;for(let n=0;n<34&&left>0;n++){const a=hash(s,n,5)*6.283,q=1.5+n*.34;if(add(x+Math.cos(a)*q,z+Math.sin(a)*q,(left>1||k?4.6:3.6)+2.0*hash(s,n,6),Math.floor(hash(s,n,7)*250)+k,1.2))left--;}}
  // and at random elsewhere: many tries, wide gaps of any size, thinning out to sea
  for(let n=0;n<7400;n++){const x=-730+1840*hash(n,1,41),z=-330+880*hash(n,2,42),d=shore(x,z);if(d<14||d>330)continue;const gap=6+26*hash(n,3,43)**1.6+d*.05;add(x,z,3.6+4.2*hash(n,4,44)**1.4,Math.floor(hash(n,5,45)*250),gap);}
  // the sea won on Dec 25 2026: the north off the surf, and 160 m more in the west, the south and the east; the further out and the deeper, the wider apart
  for(let n=0;n<9000;n++){const x=-880+2140*hash(n,1,46),z=-552+1254*hash(n,2,47);if(z>-330&&z<550&&x>-730&&x<1110)continue;const d=shore(x,z);if(d<40)continue;const y=depth(x,z);if(y>42&&hash(n,6,48)>.35)continue;add(x,z,4.0+4.4*hash(n,4,44)**1.3,Math.floor(hash(n,5,45)*250),9+34*hash(n,3,43)**1.5+Math.max(0,y-26)*.6);}
  return patches=l;}
const near=new Map<string,Patch[]>();
/** 0 .. 1: how much of a patch reef a point is, and which. */
export function patchAt(l:readonly Patch[],x:number,z:number):{k:number;p:Patch|null}{const i=Math.floor(x/20),j=Math.floor(z/20),key=i+'_'+j;let q=near.get(key);if(!q)near.set(key,q=l.filter(p=>Math.abs(p.x-i*20-10)<10+p.r*1.5&&Math.abs(p.z-j*20-10)<10+p.r*1.5));let k=0,b:Patch|null=null;for(const p of q){const a=Math.atan2(z-p.z,x-p.x),R=p.r*(1+.22*Math.sin(a*2+p.seed)+.13*Math.sin(a*3+p.seed*1.7)+.07*Math.sin(a*5+p.seed*.6)),t=1-Math.hypot(x-p.x,z-p.z)/R;if(t>k){k=t;b=p;}}return{k,p:b};}

/** What the reefs do to a floor `y` metres deep, `d` metres off the shore: how much higher it lies (m), and how much of it is reef (0..1). */
export function reefRise(x:number,z:number,y:number,d:number,roll:(x:number,z:number,size:number,seed:number)=>number,l:readonly Patch[],out:{up:number;reef:number}){out.up=0;out.reef=0;
 /* near the beach the reef lies flat on the sand; from 40 m out it stands up in walls *//* off the surf coast the plan has none that counts: towards it they run out over thirty metres */const kept=z>=SURF_Z?1:1-sm(SURF_Z,SURF_Z-14,z)*sm(-338,-306,x);if(d>12&&kept>0){const s=reefInside(x,z);if(s>-3){const open=clearing(x,z)*kept,k=sm(WALLS.from[0],WALLS.from[1],d)*open,deep=s>8?sm(8,14,s):0,/* how high it stands over the ground there: low heads in the shallow gardens, tall walls from 14 m on, never nearer to the water line than 2.7 m; its top rolls, with hollows in the wide ones */H=Math.max(0,Math.min(y-2.7,.5+2.2*sm(4.5,8,y)+4*sm(8,17,y)-.7*roll(x,z,15,301)*sm(6,12,y)-.3*roll(x,z,7,302)-deep*1.1*sm(.10,1,roll(x,z,13,303))*sm(6,12,y)))*k;if(H>.05)out.up=H*wallAt(x,z,H);out.reef=Math.max(0,Math.min(1,.5+s*.55))*Math.min(1,sm(12,20,d)*open*1.6);}}
 const q=patchAt(l,x,z);if(q.p&&q.k>0){out.up+=q.p.up*sm(0,1,q.k)*sm(12,15.5,d);out.reef=Math.max(out.reef,Math.min(1,q.k*3.2));}
 return out;}
