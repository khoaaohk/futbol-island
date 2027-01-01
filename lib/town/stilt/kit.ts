/** The builder of the house on stilts: one list of corners, two lists of triangles (what one sees from anywhere, and the small things for whoever stands near). Pure arrays, no three.js (tests/stilt-house.cjs).
 *  A corner carries: place, normal, colour (linear, the baked sun and shade in it) and two times four numbers for the shader (look.ts): T = metres along and across the grain, what it is made of, how much it glows;
 *  M = how far it moves, its own time, how it moves, and a direction or a boat's number. */
import {BED,FLOORS,HOUSE,ROOFS,SOLIDS,WATER} from './plan';
export type V3=[number,number,number];export type C3=readonly [number,number,number];
export const rgb=(h:string):C3=>{const f=(i:number)=>{const c=parseInt(h.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;};return [f(1),f(3),f(5)];};
export const mix=(a:C3,b:C3,k:number):C3=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
/** What a corner is made of (T.z). */
export const PLAIN=0,WOOD=1,STRAW=2,GLOW=3,LEAF=4,CLOTH=5,ROCK=8;
/** How it moves (M.z): cloth hung from its upper edge, leaves, a boat on the swell, a pennant on a string, a thing hanging on a cord. */
export const STILL=0,HUNG=1,LEAVES=2,BOAT=3,PENNANT=4,SWING=5,SMOKE=6,/** a flag on its pole: M.x how far from the pole, M.y how high, 0..1 */FLAG=7;
/** Where the kitchen's pipe ends: its smoke goes up from there. */
export const PIPE=[4.05,8.35,5.1] as const;
export type Move=[w:number,seed:number,kind:number,more:number];const REST:Move=[0,0,0,0];
export const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a:V3,b:V3,k=1):V3=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=(a:V3)=>Math.hypot(a[0],a[1],a[2]),unit=(a:V3):V3=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
export const lerp3=(a:V3,b:V3,k:number):V3=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
/** The way to the sun (the island's one bearing, WSW; between the day's and the evening's height): what the roofs, walls and decks keep in their shade is painted in once, there is no shadow picture. */
const SUN=unit([-288,190,198]);
const slabs=[...FLOORS.map(f=>({r:f.r,y:()=>f.y})),...ROOFS];
/** 1 = in the sun, 0 = in the shade of the house. */
export function sunAt(p:V3,own=.32){for(let s=own;s<13;s+=s<3?.3:.55){const u=p[0]+SUN[0]*s,y=p[1]+SUN[1]*s,v=p[2]+SUN[2]*s;if(y>11.7)return 1;
 for(const b of SOLIDS)if(b.w>1&&b.d>.9&&Math.abs(u-b.u)<b.w/2&&Math.abs(v-b.v)<b.d/2&&y>b.floor&&y<b.top)return 0;
 for(const f of slabs){const r=f.r;if(u>r[0]&&u<r[1]&&v>r[2]&&v<r[3]){const q=f.y(u,v)-y;if(q>0&&q<SUN[1]*.36)return 0;}}}return 1;}
/** How open the sky is over a place: 1 free, less under a roof or a deck. */
export function skyAt(p:V3){let k=1;for(const f of slabs){const r=f.r;if(p[0]>r[0]&&p[0]<r[1]&&p[2]>r[2]&&p[2]<r[3]){const d=f.y(p[0],p[2])-p[1];if(d>.12&&d<4.5)k=Math.min(k,.52+.09*d);}}return k;}
/** The light in the open room: it comes in from the sunset and from the open sea, and is less the deeper one looks in, and under the floors upstairs. Never a dark hole. */
export function roomLight(p:V3){const d=Math.min(p[0]-HOUSE[0],p[0]<0?p[2]-HOUSE[2]:9),y=p[1],over=y<4.6&&(p[2]>2.6||p[0]>1.1)?.74:y>7.4?.88:1;return Math.max(.36,1.14-.098*Math.max(0,d))*over;}
export function createKit(seed=7){
 const pos:number[]=[],nor:number[]=[],col:number[]=[],T:number[]=[],M:number[]=[],main:number[]=[],fine:number[]=[],main2:number[]=[],fine2:number[]=[];let s=seed,to=main,inside=false,small=false,around=false,su=0,sv=0;const pick=()=>{to=around?small?fine2:main2:small?fine:main;};
 const K={pos,nor,col,T,M,/** the house itself: what the room draws in its own way */main,fine,/** and what stands round it: the room shows this very thing outside its openings */main2,fine2,
  /** what follows belongs to the house's body or to what is round it */part(p:'body'|'around'){around=p==='around';pick();},
  /** what follows keeps its numbers and stands so far off them */shift(u:number,v:number){su=u;sv=v;},get off():V3{return [su,0,sv];},get n(){return pos.length/3;},
  /** 0..1, always the same row */r(){s=(s*16807)%2147483647;return (s&0xffffff)/0x1000000;},j(k:number){return (K.r()-.5)*2*k;},
  /** what follows is small: only for whoever is near */small(f:()=>void){const o=small;small=true;pick();f();small=o;pick();},
  /** what follows stands in the open room: the evening comes in from two sides, it is never a dark hole */room(f:()=>void){inside=true;f();inside=false;},
  /** a tone a little off, as no two boards are */tone(c:C3,k=.12):C3{const q=1+K.j(k*.6),w=K.j(k*.3);return [c[0]*q*(1+w),c[1]*q,c[2]*q*(1-w)];},
  v(p:V3,n:V3,c:C3,t:readonly [number,number,number,number]=[0,0,0,0],m:Move=REST){pos.push(p[0]+su,p[1],p[2]+sv);nor.push(...n);col.push(...c);T.push(...t);M.push(...m);return pos.length/3-1;},
  tri(a:number,b:number,c:number){to.push(a,b,c);},quad(a:number,b:number,c:number,d:number){to.push(a,b,c,a,c,d);},
  /** the light of a place, painted into its colour */lit(c:C3,p:V3,n?:V3):C3{if(su||sv)p=[p[0]+su,p[1],p[2]+sv];if(inside){const q=roomLight(p)*(n&&n[1]<-.5?.8:1);return [c[0]*q*1.04,c[1]*q*.97,c[2]*q*.9];}const u=n&&n[1]<-.5?.62:1,k=(sunAt(p)?1:.56)*skyAt(p)*u;return [c[0]*k*(k<1?.86:1),c[1]*k*(k<1?1.02:1),c[2]*Math.min(1,k*(k<1?1.18:1))];},
  /** a flat piece from corners in a row (counter clockwise from outside) */face(p:V3[],c:C3,o:{t?:number;glow?:number;m?:Move;along?:V3;lit?:boolean}={}){const n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0]))),al=unit(o.along??sub(p[1],p[0])),ac=cross(n,al),g=K.r()*40,mid=p.reduce<V3>((a,q)=>add(a,q,1/p.length),[0,0,0]),C=o.lit===false?c:K.lit(c,add(mid,n,.05),n),b=K.n;
   for(const q of p){const d=sub(q,p[0]);K.v(q,n,C,[g+d[0]*al[0]+d[1]*al[1]+d[2]*al[2],g+d[0]*ac[0]+d[1]*ac[1]+d[2]*ac[2],o.t??PLAIN,o.glow??0],o.m);}for(let i=1;i+1<p.length;i++)K.tri(b,b+i,b+i+1);},
  /** a beam or a board from a to b: w across, h thick (along `up`). `ends`: with its two ends; `skip`: no underside. The sun is asked for at both ends. */
  beam(a:V3,b:V3,w:number,h:number,c:C3,o:{t?:number;up?:V3;ends?:boolean;skip?:boolean;m?:Move;c2?:C3;lit?:boolean;taper?:number;/** no long edges: a board among boards */flat?:boolean}={}){const d=unit(sub(b,a)),up0=o.up??(Math.abs(d[1])>.9?[0,0,1] as V3:[0,1,0] as V3),sd=unit(cross(d,up0)),up=cross(sd,d),L=len(sub(b,a)),g=K.r()*40,t=o.t??WOOD,k2=o.taper??1,c2=o.c2??c;
   const la=o.lit===false?c:K.lit(c,add(lerp3(a,b,.06),up,h/2+.06)),lb=o.lit===false?c2:K.lit(c2,add(lerp3(a,b,.94),up,h/2+.06));
   const side=(n:V3,x:V3,hn:number,hx:number)=>{const i=K.n,f=n[1]<-.5?.55:1,A:C3=[la[0]*f,la[1]*f,la[2]*f],B:C3=[lb[0]*f,lb[1]*f,lb[2]*f];for(const [q,e,z] of [[a,-1,0],[b,-1,1],[b,1,1],[a,1,0]] as const){const k=z?k2:1;K.v(add(add(q,n,hn*k),x,hx*k*e),n,z?B:A,[g+z*L,g*.7+e*hx,t,0],o.m);}K.quad(i,i+1,i+2,i+3);};
   side(up,sd,h/2,w/2);if(!o.skip)side([-up[0],-up[1],-up[2]],[-sd[0],-sd[1],-sd[2]],h/2,w/2);if(!o.flat){side(sd,[-up[0],-up[1],-up[2]],w/2,h/2);side([-sd[0],-sd[1],-sd[2]],up,w/2,h/2);}
   if(o.ends)for(const [q,e,C,k] of [[a,-1,la,1],[b,1,lb,k2]] as const){const i=K.n,n:V3=[d[0]*e,d[1]*e,d[2]*e];for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])K.v(add(add(q,sd,x*e*w/2*k),up,y*h/2*k),n,[C[0]*.86,C[1]*.8,C[2]*.76],[g,g+x*w/2,t,0],o.m);K.quad(i,i+1,i+2,i+3);}},
  /** a cord: one narrow strip */cord(a:V3,b:V3,r:number,c:C3,m?:Move){const d=unit(sub(b,a)),x=unit(cross(d,Math.abs(d[1])>.8?[.5,0,.86]:[0,1,0])),i=K.n;for(const [p,e] of [[a,-1],[b,-1],[b,1],[a,1]] as const)K.v(add(p,x,e*r),unit(cross(x,d)),c,[0,0,PLAIN,0],m);K.quad(i,i+1,i+2,i+3);},
  /** a round pole through some places; own colour at each */pole(p:V3[],r:number[],c:C3[],o:{n?:number;t?:number;m?:Move;cap?:boolean;lit?:boolean}={}){const N=o.n??5,b=K.n,g=K.r()*30;let run=0;const d=unit(sub(p[p.length-1],p[0])),x0=unit(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),y0=cross(x0,d);
   p.forEach((q,i)=>{if(i)run+=len(sub(q,p[i-1]));const C=o.lit===false?c[i]:K.lit(c[i],q);for(let k=0;k<=N;k++){const a=k/N*Math.PI*2,n:V3=add([x0[0]*Math.cos(a),x0[1]*Math.cos(a),x0[2]*Math.cos(a)],y0,Math.sin(a));K.v(add(q,n,r[i]),n,C,[g+run,k/N*r[0]*6.3,o.t??WOOD,0],o.m);}});
   for(let i=0;i+1<p.length;i++)for(let k=0;k<N;k++){const a=b+i*(N+1)+k;K.quad(a,a+N+1,a+N+2,a+1);}
   if(o.cap){const q=p[p.length-1],i=K.n,l=p.length-1;for(let k=0;k<N;k++){const j=(b+l*(N+1)+k)*3;K.v([pos[j]-su,pos[j+1],pos[j+2]-sv],d,K.lit(c[l],add(q,d,.1)),[0,0,0,0],o.m);}for(let k=1;k+1<N;k++)K.tri(i,i+k,i+k+1);}},
  /** a ball, an egg, a cushion */egg(p:V3,r:V3,c:C3,o:{n?:number;k?:number;c2?:C3;t?:number;glow?:number;m?:Move;lit?:boolean;from?:number}={}){const big=Math.max(...r),N=Math.min(o.n??7,big<.12?5:big<.18?6:9),R=Math.min(o.k??5,big<.12?3:big<.18?4:9),b=K.n,L=o.lit===false?[1,1,1]:K.lit([1,1,1],add(p,[0,r[1]+.1,0])),f0=o.from??0;
   for(let i=0;i<=R;i++){const f=(f0+(1-f0)*i/R)*Math.PI,y=-Math.cos(f),q=Math.sin(f),C=mix(c,o.c2??c,i/R),k=(o.lit===false?1:.72+.28*(i/R));for(let j=0;j<=N;j++){const a=j/N*Math.PI*2,n:V3=[Math.cos(a)*q,y,Math.sin(a)*q];K.v([p[0]+n[0]*r[0],p[1]+n[1]*r[1],p[2]+n[2]*r[2]],unit([n[0]/r[0],n[1]/r[1],n[2]/r[2]]),[C[0]*L[0]*k,C[1]*L[1]*k,C[2]*L[2]*k],[j/N*r[0]*6,i/R*r[1]*3,o.t??PLAIN,o.glow??0],o.m);}}
   for(let i=0;i<R;i++)for(let j=0;j<N;j++){const a=b+i*(N+1)+j;if(i||f0)K.tri(a,a+N+2,a+1);if(i<R-1)K.tri(a,a+N+1,a+N+2);}},
  /** a turned thing (a pot, a barrel, a cup, a lantern): [height, radius] from below */turned(p:V3,l:readonly (readonly [number,number,C3])[],o:{n?:number;t?:number;glow?:number;m?:Move;lit?:boolean}={}){const N=Math.min(o.n??8,l.reduce((a,q)=>Math.max(a,q[1]),0)<.14?5:l.reduce((a,q)=>Math.max(a,q[1]),0)<.3?7:12),b=K.n,L=o.lit===false?[1,1,1]:K.lit([1,1,1],add(p,[0,l[l.length-1][0]+.1,0]));
   l.forEach(([y,r,c],i)=>{const q=l[Math.min(l.length-1,i+1)],w=l[Math.max(0,i-1)],dy=q[0]-w[0],dr=q[1]-w[1];for(let j=0;j<=N;j++){const a=j/N*Math.PI*2,n=unit([Math.cos(a)*dy,-dr,Math.sin(a)*dy]);K.v([p[0]+Math.cos(a)*r,p[1]+y,p[2]+Math.sin(a)*r],n,[c[0]*L[0],c[1]*L[1],c[2]*L[2]],[j/N*r*6,y,o.t??PLAIN,o.glow??0],o.m);}});
   for(let i=0;i+1<l.length;i++)for(let j=0;j<N;j++){const a=b+i*(N+1)+j;K.quad(a,a+N+1,a+N+2,a+1);}},
  /** a cloth: a net of corners over s, t in 0..1 (t = 1 at the edge it hangs from) */sheet(P:(s:number,t:number)=>V3,nu:number,nv:number,C:(s:number,t:number)=>C3,o:{m?:(s:number,t:number)=>Move;t?:number;lit?:boolean}={}){const b=K.n,e=.02;for(let i=0;i<=nv;i++)for(let j=0;j<=nu;j++){const x=j/nu,y=i/nv,p=P(x,y),n=unit(cross(sub(P(x+e,y),P(x-e,y)),sub(P(x,y+e),P(x,y-e)))),c=C(x,y);K.v(p,n,o.lit===false?c:K.lit(c,add(p,n,.1)),[x*3,y*3,o.t??CLOTH,0],o.m?.(x,y));}
   for(let i=0;i<nv;i++)for(let j=0;j<nu;j++){const a=b+i*(nu+1)+j;K.quad(a,a+1,a+nu+2,a+nu+1);}},
  /** flat shapes on a cloth: triangles in the cloth's own s, t */on(P:(s:number,t:number)=>V3,l:readonly (readonly [number,number])[][],c:C3,o:{m?:(s:number,t:number)=>Move;off?:number}={}){const e=.02,all:[number,number][]=[];for(const poly of l){const b=K.n;for(const [x,y] of poly){const p=P(x,y),n=unit(cross(sub(P(x+e,y),P(x-e,y)),sub(P(x,y+e),P(x,y-e)))),q=add(p,n,o.off??.014);K.v(q,n,K.lit(c,add(p,n,.1)),[0,0,PLAIN,0],o.m?.(x,y));}all.push([b,poly.length]);}/* the last piece first: so lod.ts takes a whole sign for one thing, a ball never loses some of its patches */for(const [b,k] of all.reverse())for(let i=1;i+1<k;i++)K.tri(b,b+i,b+i+1);},
  /** a football: the twelve dark patches are where a ball has them */ball(p:V3,r:number,o:{m?:Move;white?:C3;dark?:C3;old?:number}={}){const f=(1+Math.sqrt(5))/2,V:V3[]=[[-1,f,0],[1,f,0],[-1,-f,0],[1,-f,0],[0,-1,f],[0,1,f],[0,-1,-f],[0,1,-f],[f,0,-1],[f,0,1],[-f,0,-1],[-f,0,1]].map(q=>unit(q as V3)),F=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];
   const L=K.lit([1,1,1],add(p,[0,r+.1,0])),W=o.white??[.86,.82,.74],D=o.dark??[.05,.07,.12],put=(q:V3,c:C3)=>{const n=unit(q);return K.v(add(p,n,r),n,[c[0]*L[0],c[1]*L[1],c[2]*L[2]],[0,0,0,0],o.m);};
   for(let i=0;i<60;i+=3){const t=[V[F[i]],V[F[i+1]],V[F[i+2]]],h:V3[]=[];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3],x=lerp3(a,b,.33),y=lerp3(a,c,.33);K.tri(put(a,D),put(x,D),put(y,D));h.push(y,x);}const q=h.map(z=>put(z,W));for(let k=1;k<5;k++)K.tri(q[0],q[k],q[k+1]);}},
 };return K;}
export type Kit=ReturnType<typeof createKit>;
/** Wood that stands in the sea: silver over the water, a pale crust of barnacles at the line, weed under it, dark at the foot. */
const DRY=rgb('#8d7259'),CRUST=rgb('#c9c3ae'),WEED=rgb('#5d7a4c'),DEEP=rgb('#4d5a50');
export const wet=(y:number,dry:C3=DRY):C3=>y>WATER+.35?dry:y>WATER-.05?mix(CRUST,dry,(y-WATER+.05)/.4):y>WATER-.7?mix(WEED,CRUST,(y-WATER+.7)/.65):mix(DEEP,WEED,Math.max(0,(y-BED)/(WATER-.7-BED)));
/** Strokes for the numbers on shirts, boats and doors, in a box one wide and one high. */
const loop=(x:number,y:number,rx:number,ry:number,n:number)=>Array.from({length:n+1},(_,i)=>[x+Math.cos(i/n*6.2832)*rx,y+Math.sin(i/n*6.2832)*ry] as const);
const DIGIT:Record<string,readonly (readonly [number,number])[][]>={'0':[[[.5,1],[.86,.82],[.9,.5],[.86,.18],[.5,0],[.14,.18],[.1,.5],[.14,.82],[.5,1]]],'1':[[[.22,.78],[.58,1],[.58,0]]],'7':[[[.1,1],[.9,1],[.4,0]]],'9':[[[.84,.62],[.6,.44],[.26,.5],[.12,.74],[.3,.96],[.66,.98],[.86,.78],[.8,.34],[.46,0]]],'4':[[[.72,0],[.72,1],[.08,.3],[.95,.3]]],'5':[[[.86,1],[.2,1],[.16,.58],[.6,.62],[.88,.34],[.6,.02],[.12,.08]]],'3':[[[.12,.94],[.6,1],[.84,.76],[.44,.54],[.88,.28],[.58,0],[.1,.08]]],'8':[loop(.5,.76,.27,.22,10),loop(.5,.28,.36,.27,12)]};
/** A number as flat pieces: middle, size, in s, t. */
export function number(n:string,cx:number,cy:number,w:number,h:number,bold=n==='8'?.155:.2){const out:(readonly [number,number])[][]=[],W=w/n.length;[...n].forEach((ch,k)=>{const x0=cx-w/2+k*W+W*.07,ww=W*.86,y0=cy-h/2;for(const l of DIGIT[ch]??[])for(let i=0;i+1<l.length;i++){const a=[x0+l[i][0]*ww,y0+l[i][1]*h],b=[x0+l[i+1][0]*ww,y0+l[i+1][1]*h],kx=ww,ky=h,dx=(b[0]-a[0])/kx,dy=(b[1]-a[1])/ky,L=Math.hypot(dx,dy)||1,nx=-dy/L*bold/2*kx*(h/ww>1?1:h/ww),ny=dx/L*bold/2*ky*(ww/h>1?1:ww/h),ex=dx/L*bold*.36*kx,ey=dy/L*bold*.36*ky*(ww/h);out.push([[a[0]-ex-nx,a[1]-ey-ny],[b[0]+ex-nx,b[1]+ey-ny],[b[0]+ex+nx,b[1]+ey+ny],[a[0]-ex+nx,a[1]-ey+ny]]);}});return out;}
const ring=(cx:number,cy:number,rx:number,ry:number,n:number,a0=0):(readonly [number,number])[]=>Array.from({length:n},(_,i)=>{const a=a0+i/n*Math.PI*2;return [cx+Math.cos(a)*rx,cy+Math.sin(a)*ry] as const;});
/** Our own signs for banners: a ball (white disc, dark patches), a star, waves, a fish. `kx` = how much wider the cloth is than high. */
export const signs={disc:(cx:number,cy:number,r:number,kx:number)=>[ring(cx,cy,r/kx,r,14)],
 patches:(cx:number,cy:number,r:number,kx:number)=>[ring(cx,cy,r*.34/kx,r*.34,5,Math.PI/2),...Array.from({length:5},(_,i)=>{const a=Math.PI/2+i/5*Math.PI*2,p=(d:number,o:number)=>[cx+Math.cos(a+o)*r*d/kx,cy+Math.sin(a+o)*r*d] as const;return [p(.99,-.27),p(.99,0),p(.99,.27),p(.74,.16),p(.74,-.16)];})],
 star:(cx:number,cy:number,r:number,kx:number)=>Array.from({length:5},(_,i)=>{const a=Math.PI/2+i/5*Math.PI*2,p=(d:number,o:number)=>[cx+Math.cos(a+o)*r*d/kx,cy+Math.sin(a+o)*r*d] as const;return [[cx,cy] as const,p(.42,-.628),p(1,0),p(.42,.628)];}),
 waves:(cy:number,h:number,n=5,a=.04,s0=.06,s1=.94)=>Array.from({length:n*2},(_,i)=>{const x0=s0+(s1-s0)*i/(n*2),x1=s0+(s1-s0)*(i+1)/(n*2),y0=cy+(i%2?a:-a),y1=cy+(i%2?-a:a);return [[x0,y0-h/2],[x1,y1-h/2],[x1,y1+h/2],[x0,y0+h/2]] as const;}).map(q=>[...q]),
 fish:(cx:number,cy:number,r:number,kx:number)=>[ring(cx,cy,r/kx,r*.52,10),[[cx+r*.8/kx,cy],[cx+r*1.5/kx,cy-r*.5],[cx+r*1.5/kx,cy+r*.5]] as (readonly [number,number])[]],
 eye:(cx:number,cy:number,r:number,kx:number)=>[ring(cx-r*.55/kx,cy+r*.1,r*.11/kx,r*.11,6)]};
/** How thick a post is drawn: the house's own trunks a good deal stouter than the walk's, the corner ones most, so that one sees from far off what it all stands on. (What stops a swimmer: plan.ts inPost, with room to spare.) */
export const stout=(p:{u:number;v:number;r:number})=>p.r>.135?p.r*(Math.abs(p.u-1.2)>8||p.v<-4||p.v>3.5?1.42:1.15):p.r*1.15;
/** Cross braces between the trunks of the outer rows, over a swimmer's head: u0, v0, u1, v1, height at each end. */
export const CROSS:readonly (readonly [number,number,number,number,number,number])[]=(()=>{const o:[number,number,number,number,number,number][]=[];for(const [v,a0,w] of [[-5.05,-4.2,2.78],[7.05,-6.2,3.18]])for(const i of [0,3]){const a=a0+w*i,b=a+w;o.push([a,v+.12,b,v+.12,.30,1.42],[a,v-.12,b,v-.12,1.42,.30]);}for(const u of [-6.2,9.7])o.push([u+.12,1.75,u+.12,4.95,.30,1.42],[u-.12,1.75,u-.12,4.95,1.42,.30]);return o;})();
