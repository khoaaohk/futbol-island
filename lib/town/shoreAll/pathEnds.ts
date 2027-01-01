// Where a path runs out onto the beach (?shore=1; Khoa, Dec 31 2026: "Path needs to be cleaned up", "Fix the path going into the sand"). First its outline was cut in the
// geometry: a grey sheet of cardboard on the sand. Now the mesh is a plain strip, wider and longer than the path, and says at each corner how far that is from the path's side
// and from the lawn; pathSkin.ts paints paving, trodden sand and bare beach on it, each torn into the next. Pure numbers, no three.js; the callers (stadium2/sandTrails.ts,
// northGreen.ts) put it in a mesh of the trails' material.
type P2=readonly [number,number];
export type Soft={/** x, z of each corner */at:number[];/** aVerge, 3 a corner (pathSkin.ts) */verge:number[];index:number[]};
/** Metres past the lawn's edge where nothing of a path is left, and how far the strip goes past its sides. */
export const GONE=8.6,BESIDE=.75;
const ease=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};
/** The strip between a path's left and right edge (row by row), from `from` metres on. `lawn`: metres inside the lawn (less than 0: outside). `open`: it dies out at its
 *  end; else it stays trodden (`stay` metres past the lawn at most) up to what it meets. `inside`: metres inside another trodden place it runs into. */
export function softPath(L:readonly P2[],R:readonly P2[],from:number,open:boolean,lawn:(x:number,z:number)=>number,o:{stay?:number;/** it leads on somewhere: faintly trodden, as `hold` metres past the lawn, to 3 m from its end */hold?:number;/** metres inside the lawn, where `lawn` tells something else */grass?:(x:number,z:number)=>number;inside?:(x:number,z:number)=>number;step?:number}={}):Soft{
 const n=L.length,S=[0],M=L.map((l,i)=>[(l[0]+R[i][0])/2,(l[1]+R[i][1])/2] as P2);for(let i=1;i<n;i++)S.push(S[i-1]+Math.hypot(M[i][0]-M[i-1][0],M[i][1]-M[i-1][1]));
 let out=S[n-1];for(let i=0;i<n;i++)if(lawn(...M[i])<0){out=S[i];break;}
 const end=S[n-1],rows=Math.max(2,Math.round((end-from)/(o.step??1))),half=Math.hypot(L[0][0]-R[0][0],L[0][1]-R[0][1])/2,COL=[-1,-.5,0,.5,1],s:Soft={at:[],verge:[],index:[]};let k=0;
 for(let r=0;r<=rows;r++){const d=from+(end-from)*r/rows;while(k<n-2&&S[k+1]<d)k++;const t=Math.min(1,Math.max(0,(d-S[k])/(S[k+1]-S[k]||1))),p=[L,R].map(E=>[E[k][0]+(E[k+1][0]-E[k][0])*t,E[k][1]+(E[k+1][1]-E[k][1])*t]),mx=(p[0][0]+p[1][0])/2,mz=(p[0][1]+p[1][1])/2,h=Math.hypot(p[0][0]-mx,p[0][1]-mz)||1,past=d-out,hold=o.hold??0,along=!hold?past/Math.max(1,end-out)*GONE:past<hold?past:end-d>3?hold:hold+(GONE-hold)*(1-(end-d)/3),thin=open?1+.9*ease(.45,1,along/GONE):1;
  for(const c of COL){/* wider than the path only past the lawn's own torn rim (1 m): over it the strip's outer edge showed as a straight cut */const e=c<0?p[1]:p[0],b=Math.abs(c)<.9?BESIDE:BESIDE*ease(.9,2.3,-(o.grass??lawn)(e[0],e[1])),w=(h+b)/h,x=mx+(p[0][0]-mx)*c*w,z=mz+(p[0][1]-mz)*c*w,off=-lawn(x,z);let q=Math.abs(c)*(h+b)*thin+half-h;if(o.inside)q=Math.min(q,Math.max(0,half-o.inside(x,z)));
   /* on the lawn: the metres to its edge; past it soon the metres along the path, which all come to GONE at its end */const run=open?off>0&&along>off?off+(along-off)*ease(0,1.5,off):off:Math.min(off,o.stay??3.1);s.at.push(x,z);s.verge.push(q,-half,open&&r===rows?GONE:run);}
  if(r)for(let c=0;c<4;c++){const a=(r-1)*5+c,b=a+1,e=a+5,g=e+1;for(const f of (r+c)%2?[[a,e,b],[b,e,g]]:[[a,e,g],[a,g,b]]){const X=(i:number)=>s.at[f[i]*2],Z=(i:number)=>s.at[f[i]*2+1];/* faces up */if((Z(1)-Z(0))*(X(2)-X(0))-(X(1)-X(0))*(Z(2)-Z(0))<0)f.reverse();s.index.push(...f);}}}
 return s;}
/** Metres inside a four-cornered place (less than 0: outside), its sides `open[i]` (corner i to i + 1) alone counted. */
export function within(q:readonly P2[],open:readonly boolean[]):(x:number,z:number)=>number{let turn=0;q.forEach((a,i)=>{const b=q[(i+1)%q.length];turn+=a[0]*b[1]-b[0]*a[1];});const s=turn<0?-1:1;
 return (x,z)=>{let d=1e9;q.forEach((a,i)=>{const b=q[(i+1)%q.length],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,v=s*((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]))/l;if(open[i]||v<0)d=Math.min(d,v);});return d;};}
/** Left and right edge of a middle line, `half` wide on each side. */
export function edges(line:readonly P2[],half:number):{L:P2[];R:P2[]}{const L:P2[]=[],R:P2[]=[];line.forEach(([x,z],i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;L.push([x-dz/l*half,z+dx/l*half]);R.push([x+dz/l*half,z-dx/l*half]);});return {L,R};}
/** A footpath on the lawn, its two sides given row by row (not smooth yet): rounded, a little wider than it is walked (the lawn takes that back: pathGravel.ts), a course of stone
 *  `sill` m deep at each end. aVerge: x metres off the middle, y half the width, z 1 = the lawn takes the edge, -1 = the stone. */
export function greenPath(L:readonly P2[],R:readonly P2[],o:{sill?:number;beside?:number;step?:number}={}):Soft{
 const n=L.length,sill=o.sill??.55,b=o.beside??.35,S=[0],mid=(i:number):P2=>[(L[i][0]+R[i][0])/2,(L[i][1]+R[i][1])/2];for(let i=1;i<n;i++){const p=mid(i-1),q=mid(i);S.push(S[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1]));}
 const end=S[n-1],s:Soft={at:[],verge:[],index:[]},G=(E:readonly P2[],i:number)=>E[Math.min(n-1,Math.max(0,i))];
 const on=(E:readonly P2[],i:number,t:number):P2=>{const p=G(E,i-1),q=E[i],r=E[i+1],v=G(E,i+2),c=(k:0|1)=>{const h=S[i+1]-S[i],m0=i?(r[k]-p[k])/(S[i+1]-S[i-1])*h:r[k]-q[k],m1=i<n-2?(v[k]-q[k])/(S[i+2]-S[i])*h:r[k]-q[k],u=t*t,w=u*t;return (2*w-3*u+1)*q[k]+(w-2*u+t)*m0+(3*u-2*w)*r[k]+(w-u)*m1;};return [c(0),c(1)];};
 let k=0;const row=(d:number,stone:boolean)=>{while(k<n-2&&S[k+1]<d)k++;while(k>0&&S[k]>d)k--;const t=(d-S[k])/(S[k+1]-S[k]||1),l=on(L,k,t),r=on(R,k,t),mx=(l[0]+r[0])/2,mz=(l[1]+r[1])/2,h=Math.hypot(l[0]-mx,l[1]-mz)||1,w=stone?h:h+b;for(const c of [1,0,-1]){s.at.push(mx+(l[0]-mx)*c*w/h,mz+(l[1]-mz)*c*w/h);s.verge.push(c*w,w,stone?-1:1);}};
 const join=()=>{const e=s.at.length/2-6;for(const a of [e,e+1])for(const f of [[a,a+3,a+1],[a+1,a+3,a+4]]){const X=(i:number)=>s.at[f[i]*2],Z=(i:number)=>s.at[f[i]*2+1];if((Z(1)-Z(0))*(X(2)-X(0))-(X(1)-X(0))*(Z(2)-Z(0))<0)f.reverse();s.index.push(...f);}};
 const part=(a:number,z:number,stone:boolean)=>{const m=stone?1:Math.max(1,Math.round((z-a)/(o.step??.7)));for(let i=0;i<=m;i++){row(a+(z-a)*i/m,stone);if(i)join();}};
 part(0,sill,true);part(sill,end-sill,false);part(end-sill,end,true);return s;}
