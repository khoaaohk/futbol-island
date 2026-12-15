/** X3-load N3 (Dec 15 2026): the fast, bit-identical segDistance for the switch-on build (see below). No imports: stadium2Land.ts re-exports it. */
type P=readonly [number,number];
/* X3-load (N3, Dec 15 2026): segDistance ran ~250k times in the ON build (7 trails x the same points: tree / lamp / border / prop
 * placement; 228 ms self on a desktop CPU in the page profile). Each polyline gets (once, by identity) a box tree over its segments
 * (heap order, runs of <= 4 at the leaves, box k at sB[4k..4k+3], sB[0] = segment count); boxes farther than the best so far are
 * skipped, the nearer child first, and Math.hypot runs only where it can win. Same expressions on the same doubles: BIT-IDENTICAL to the
 * old plain loop (tests/x3-segdistance.cjs: every real call of the ON + OFF builds + dense grids), ~30x faster on the ON build's calls.
 * Lives in the switch-on land chunk (stadium2Land re-exports it; not first-load JS); westParkLayout.segDistance hands over to it when
 * the switch is on. Switch off keeps the plain loop (7k calls, cheap). */
const segIx=new WeakMap<readonly P[],Float64Array>();let sB=new Float64Array(0),sP:readonly P[]=[],sx=0,sz=0,sBest=0;
const sMk=(k:number,lo:number,hi:number)=>{let x0=1/0,z0=1/0,x1=-1/0,z1=-1/0;for(let i=lo;i<=hi;i++){const [x,z]=sP[i];x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
 sB[4*k]=x0;sB[4*k+1]=z0;sB[4*k+2]=x1;sB[4*k+3]=z1;if(hi-lo>4){const m=lo+hi>>1;sMk(2*k,lo,m);sMk(2*k+1,m,hi);}};
const sD2=(k:number)=>{const ex=Math.max(0,sB[4*k]-sx,sx-sB[4*k+2]),ez=Math.max(0,sB[4*k+1]-sz,sz-sB[4*k+3]);return ex*ex+ez*ez;};
const sGo=(k:number,lo:number,hi:number):void=>{let l=sBest+1e-6;if(sD2(k)>l*l)return;
 if(hi-lo>4){const m=lo+hi>>1;if(sD2(2*k)<=sD2(2*k+1)){sGo(2*k,lo,m);sGo(2*k+1,m,hi);}else{sGo(2*k+1,m,hi);sGo(2*k,lo,m);}return;}
 for(let i=lo;i<hi;i++){const [ax,az]=sP[i],[bx,bz]=sP[i+1],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((sx-ax)*dx+(sz-az)*dz)/(dx*dx+dz*dz||1))),ex=sx-ax-t*dx,ez=sz-az-t*dz;l=sBest+1e-6;if(ex*ex+ez*ez<=l*l)sBest=Math.min(sBest,Math.hypot(ex,ez));}};
export const s2SegDist=(x:number,z:number,pts:readonly P[])=>{const n=pts.length-1;if(n<1)return 1/0;let B=segIx.get(pts);sP=pts;
 if(!B||B[0]!==n){sB=B=new Float64Array(16*n+8);B[0]=n;sMk(1,0,n);segIx.set(pts,B);}sB=B;sx=x;sz=z;sBest=1/0;sGo(1,0,n);return sBest;};
