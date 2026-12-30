/** The seven dive spots seen from the island, made from the sea that lies below them (owner, Dec 29 2026: "The dive spots don't match with what's underwater"). They were drawn from the plan
 *  of the old dive rooms: a flat dark hull, brown and violet stones, an arch six metres off. Now the plan is lib/town/water/shoalPlan.ts, which scripts/under/shoal-plan.cjs reads out of the
 *  sea's own files: the same ship, arch, goal, corals, stones and crates in the same places, sizes, turns and colours, and the same ground. It comes with the lazy reef (reefTropical.ts);
 *  without it (`lag=0`, a failed download) divePreview.ts draws the old plan as before.
 *  Same draws, material and light as before, and no more triangles (ROOM). What is too small to be drawn from up here is a tone of the ground (the script lays it in).
 *  DEPTH: from the air the floor lies as shallow as it always did (.3 + .55 of the true depth: bright, soft). As the lens comes down to the water it sinks to where it really is (`aSink`,
 *  read by reefTropical.ts SHOAL_V), so at the crossing the sea's own picture comes in over the same things in the same places. */
import * as T from 'three';
import {diveBlobR,type DiveSpot} from '../town/water/diveSpots';
import {diveLayout} from '../town/water/diveLayout';
import {SHOAL_PLAN} from '../town/water/shoalPlan';
import {UNDER_SURFACE_Y,WATER_Y} from './waterTokens';
/** The shelf: rings round the middle, as far as divePreview.ts has it, and the corners of each ring (few where they lie close together: what is saved there makes the corals round). */
export const GRID={rings:10,reach:1.3,skirt:2.6,skirtDepth:10} as const,SEGS=[1,11,22,22,22,44,44,44,44,44,44] as const;
const FROM=SEGS.map((_,i)=>SEGS.slice(0,i).reduce<number>((a,b)=>a+b,0)),corner=(r:number,s:number)=>FROM[r]+(s%SEGS[r]+SEGS[r])%SEGS[r];
/** Metres the plan's numbers span; metres a step of depth; what counts as plain sand for the shoal's paint. */
export const SPAN=64,STEP=.12,SAND=[.79,.75,.59] as const;
export const KIND=['rock','heap','bouquet','stag','table','tubes','fan','brain','lettuce','anemone','kelp','crate','grass'] as const;
type Kind=(typeof KIND)[number];
/** Triangles of each (tests/dive-match.cjs counts them), and what a spot may have in all: what it had on Dec 29 2026, over and under the water. */
export const TRIS:Readonly<Record<string,number>>={rock:24,heap:60,bouquet:44,stag:15,table:14,tubes:30,fan:5,brain:21,lettuce:13,anemone:15,kelp:12,crate:10,grass:3};
export const ROOM:Readonly<Record<string,number>>={'captains-cup':2458,'pauls-grotto':2204,'kelp-trawler':2333,'ray-meadow':2208,'moon-arch':2031,'ball-crate':2243,'turtle-pool':2024};
export const shelfTris=()=>{let t=SEGS[1]+SEGS[GRID.rings]*2;for(let r=1;r<GRID.rings;r++)t+=SEGS[r]+SEGS[r+1];return t;};
type V=[number,number,number];
export type Part={/** 0 = a round window: its middle, and a point its radius away the way it looks. */nu:number;nv:number;c:V;/** Metres from the spot; y over the water. */p:V[]};
const sm=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},TAU=Math.PI*2;
const val=(s:string,i:number)=>{const c=s.charCodeAt(i);return c>92?c-41:c-40;},two=(s:string,i:number,lo:number,span:number)=>(val(s,i)*86+val(s,i+1))/7395*span+lo,at=(s:string,i:number)=>two(s,i,-SPAN/2,SPAN),high=(s:string,i:number)=>two(s,i,-14,24);
const tones=(s:string)=>Array.from({length:s.length/6},(_,i)=>{const c=new T.Color('#'+s.slice(i*6,i*6+6));return[c.r,c.g,c.b] as V;});
function partsOf(id:string):Part[]{const q=SHOAL_PLAN[id],s=q.parts,l:Part[]=[],c=tones(q.tones);for(let i=0;i<s.length;){const nu=val(s,i),nv=val(s,i+1),k=c[val(s,i+2)],p:V[]=[];i+=3;for(let n=nu?(nu+1)*(nv+1):2;n--;i+=6)p.push([at(s,i),high(s,i+2),at(s,i+4)]);l.push({nu,nv,c:k,p});}return l;}
/** The parts as triangles (nine numbers and a colour each), cut in two along the water: `low` metres over it the lower part ends, `up` the upper one begins. */
export function cutParts(l:readonly Part[],low=0,up=-.12){const out={under:[] as {t:number[];c:V}[],over:[] as {t:number[];c:V}[]};
 const clip=(t:V[],y:number,e:1|-1)=>{const o:V[]=[];for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],p=(a[1]-y)*e,q=(b[1]-y)*e;if(p>=0)o.push(a);if(p>=0!==q>=0){const k=p/(p-q);o.push([a[0]+(b[0]-a[0])*k,y,a[2]+(b[2]-a[2])*k]);}}return o;};
 const round=({c,p:[m,q]}:Part)=>{const n=[q[0]-m[0],q[1]-m[1],q[2]-m[2]],r=Math.hypot(...n),h=Math.hypot(n[0],n[2])||1,a=[-n[2]/h*r,0,n[0]/h*r],b=[(a[1]*n[2]-a[2]*n[1])/r,(a[2]*n[0]-a[0]*n[2])/r,(a[0]*n[1]-a[1]*n[0])/r],P=Array.from({length:6},(_,i)=>{const u=Math.cos(i*TAU/6),v=Math.sin(i*TAU/6);return[0,1,2].map(k=>m[k]+a[k]*u+b[k]*v) as V;});return[1,2,3,4].map(i=>({t:[P[0],P[i],P[i+1]],c}));};
 for(const g of l)if(!g.nu)for(const {t,c} of round(g))for(const [to,y,e] of [[out.under,low,-1],[out.over,up,1]] as const){const o=clip(t,y,e);for(let k=2;k<o.length;k++)to.push({t:[...o[0],...o[k-1],...o[k]],c});}
 for(const g of l)if(g.nu)for(let j=0;j<g.nv;j++)for(let i=0;i<g.nu;i++){const w=g.nu+1,a=g.p[j*w+i],b=g.p[j*w+i+1],c=g.p[(j+1)*w+i+1],d=g.p[(j+1)*w+i];
  for(const t of [[a,b,c],[a,c,d]]){const n=[(t[1][1]-t[0][1])*(t[2][2]-t[0][2])-(t[1][2]-t[0][2])*(t[2][1]-t[0][1]),(t[1][2]-t[0][2])*(t[2][0]-t[0][0])-(t[1][0]-t[0][0])*(t[2][2]-t[0][2]),(t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0])];if(Math.hypot(...n)<2e-3)continue;
   for(const [to,y,e] of [[out.under,low,-1],[out.over,up,1]] as const){const o=clip(t as V[],y,e);for(let k=2;k<o.length;k++)to.push({t:[...o[0],...o[k-1],...o[k]],c:g.c});}}}
 return out;}
export const partTris=(l:readonly Part[])=>{const c=cutParts(l);return c.under.length+c.over.length;};

/** Paul's old pitch: small pale corals grow along its lines (lib/under/place.ts lays them the same way); each is one light speck from up here. Metres from the spot. */
export function pitchDots(spot:DiveSpot):[number,number][]{const L=diveLayout(spot),p=L.pitch,k=L.scale,o:[number,number][]=[];if(!p)return o;
 for(const [a,b] of p.lines){const n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)*k/.52));for(let q=0;q<=n;q++)o.push([(a.x+(b.x-a.x)*q/n)*k,(a.z+(b.z-a.z)*q/n)*k]);}
 for(let q=0,n=Math.round(p.circle*k*TAU/.52);q<n;q++){const a=q/n*TAU;o.push([(p.cx+Math.cos(a)*p.circle)*k,(p.cz+Math.sin(a)*p.circle)*k]);}return o;}
/** Paul's goal and all else that stays under water stands on the floor as the corals do; a ship or an arch that stands out of it lies where it lies. */
const dry=(l:readonly Part[])=>l.some(g=>g.p.some(p=>p[1]>-.2));
const ring=(n:number,r:number,y:number,cx=0,cz=0,a0=.3):V[]=>Array.from({length:n},(_,i)=>[cx+Math.cos(i/n*TAU+a0)*r,y,cz+Math.sin(i/n*TAU+a0)*r]);
const PALE:V=[1,.93,.74],STONE:V=[.30,.22,.33],STONE2:V=[.52,.37,.52],LILAC:V=[.72,.50,.70],DEEP:V=[.05,.06,.12],WOOD:V=[.46,.19,.06],PLANK:V=[.20,.08,.03],KELP:V=[.11,.46,.25];
const mix=(a:V,b:V,k:number):V=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],by=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k],lit=(a:V):V=>mix(a,[1,.93,.86],.26);
type Tri=(a:V,b:V,c:V,A:V,B:V,C:V)=>void;
/** Round a hub: a fan of triangles from a ring to a point, and a band between two rings. */
const cap=(t:Tri,r:V[],p:V,R:V,P:V)=>{for(let i=0;i<r.length;i++)t(r[(i+1)%r.length],r[i],p,R,R,P);},band=(t:Tri,a:V[],b:V[],A:V,B:V)=>{for(let i=0,n=a.length;i<n;i++){const j=(i+1)%n;t(a[j],a[i],b[i],A,A,B);t(a[j],b[i],b[j],A,B,B);}};
/** A head, a stone: `e` = the colour of what it stands on. Its foot has that colour and goes over into its own: through the water nothing ends in a corner. */
const dome=(t:Tri,x:number,y:number,z:number,r:number,h:number,n:number,e:V,A:V,B:V)=>{const a=ring(n,r*1.16,y,x,z),b=ring(n,r*.80,y+h*.66,x,z,.3+Math.PI/n);band(t,a,b,e,A);cap(t,b,[x,y+h,z],A,B);};
/** One of each kind at size 1, standing at 0 (kit.ts has them in full): `a`, `b` its two colours, `h` metres tall for a stalk, `e` the ground's colour. */
const MAKE:Record<Kind,(t:Tri,a:V,b:V,h:number,e:V)=>void>={
 rock:(t,a,b,_,e)=>dome(t,0,-.10,0,1.06,.80,8,e,by(mix(a,LILAC,.42),.86),mix(mix(a,b,.5),LILAC,.46)),
 heap:(t,a,b,_,e)=>{const top=mix(STONE2,a,.22);dome(t,0,-.05,0,1.02,.84,8,e,mix(STONE,a,.18),top);dome(t,.42,.50,.30,.44,.50,6,top,by(a,.86),lit(a));dome(t,-.34,.56,-.16,.42,.66,6,top,by(b,.86),lit(b));},
 bouquet:(t,a,b,_,e)=>{dome(t,0,-.10,0,1.04,.62,8,e,STONE,STONE2);cap(t,ring(8,.68,.90,-.10,.10),[-.10,.50,.10],lit(a),by(a,.62));cap(t,ring(6,.42,.68,.50,-.34),[.50,.36,-.34],lit(b),by(b,.62));cap(t,ring(6,.36,.34,-.60,-.42),[-.60,.84,-.42],STONE2,lit(b));},
 stag:(t,a)=>{for(let i=0;i<5;i++){const q=i*2.4,o=i?.58:.05,x=Math.cos(q)*.16*Math.min(1,i),z=Math.sin(q)*.16*Math.min(1,i);cap(t,ring(3,.21,0,x,z,q),[Math.cos(q)*o,i?.72+.10*(i%2):1,Math.sin(q)*o],by(a,.78),lit(a));}},
 table:(t,a,b,_,e)=>{cap(t,ring(8,1.04,.56),[0,.47,0],mix(lit(a),e,.42),a);cap(t,ring(6,.70,.36,.42,.26),[.42,.29,.26],mix(lit(b),e,.42),b);},
 tubes:(t,a)=>{for(const [x,z,h] of [[0,0,1],[.26,.12,.80],[-.12,.25,.66]] as const){const r=ring(4,.17,h,x,z),q:V[]=ring(4,.12,-.04,x,z);band(t,q,r,by(a,.70),lit(a));t(r[2],r[1],r[0],DEEP,DEEP,DEEP);t(r[3],r[2],r[0],DEEP,DEEP,DEEP);}},
 /* lace, as much hole as coral: the ground shows through it, most at its edge */
 fan:(t,a,_,__,e)=>{const A=mix(a,e,.40),E=mix(lit(a),e,.66);let was:V|null=null;for(let i=0;i<=5;i++){const u=i/5-.5,q=u*3.2,p:V=[Math.sin(q)*.76,.16+Math.max(0,Math.cos(q)*.62+.38)*1.10,.55*u*u*1.6];if(was)t(was,p,[0,.10,0],E,E,A);was=p;}},
 brain:(t,a,_,__,e)=>dome(t,0,-.08,0,.74,.60,7,e,by(a,.84),lit(a)),
 lettuce:(t,a,b,_,e)=>{cap(t,ring(8,.94,.55),[0,.06,0],mix(lit(a),e,.36),by(a,.66));cap(t,ring(5,.48,.60),[0,.20,0],lit(b),by(b,.62));},
 anemone:(t,a,b,_,e)=>dome(t,0,0,0,.54,.74,5,e,by(b,.85),lit(a)),
 /* a stalk, blades along it, a tuft at the top: flat enough to be seen from over the water, narrow enough not to be a star */
 kelp:(t,a,b,h)=>{t([-.09,0,0],[.09,0,0],[0,h,.10],by(b,.7),by(b,.7),a);const leaf=(q:number,y:number,l:number,w:number,rise:number,c:V)=>{const x=Math.cos(q),z=Math.sin(q);t([-z*w+x*.05,y-.05,x*w+z*.05],[z*w+x*.05,y+.05,-x*w+z*.05],[x*l,y+rise,z*l],c,c,lit(a));};for(let i=0;i<6;i++)leaf(i*2.4+h,h*(.26+.115*i),.62-.05*(i%3),.09,.20,b);for(let i=0;i<5;i++)leaf(i*1.257+h*3,h-.05-.05*(i%2),.30+.13*((i*3)%5)/4,.065,-.05+.05*(i%3),a);},
 grass:(t,a,b)=>{for(let i=0;i<3;i++){const q=i*2.1+.4,x=Math.cos(q),z=Math.sin(q);t([x*.10-z*.13,0,z*.10+x*.13],[x*.10+z*.13,0,z*.10-x*.13],[x*.42,.62+.12*i,z*.42],by(b,.95),by(b,.95),lit(lit(a)));}},
 crate:t=>{const b=ring(4,.64,0,0,0,Math.PI/4),r=ring(4,.64,.88,0,0,Math.PI/4);band(t,b,r,PLANK,WOOD);const c=mix(WOOD,[.9,.62,.36],.35);t(r[2],r[1],r[0],c,c,c);t(r[3],r[2],r[0],c,c,c);},
};
/** How tall each is at size 1: under the lifted floor there is less water over it, and none may stand out of it. */
const TALL:Record<Kind,number>={rock:.7,heap:1.4,bouquet:.95,stag:1,table:.6,tubes:1,fan:1.3,brain:.55,lettuce:.65,anemone:.78,kelp:1,crate:.9,grass:.8};
/** Deeper than this no floor is drawn: there lies the island's own sea bed (reefTropical.ts REEF.floor), and it would cover it. */
const DEEPEST=4.1;

/** One spot's floor and all that stands on it, under the water. `bedAt` as in divePreview.ts, `rim` = its previewDepth, `smooth` = comicReef.ts smoothNormals. */
export function buildSeaShoal(spot:DiveSpot,bedAt:((x:number,z:number)=>number)|undefined,rim:(t:number)=>number,smooth:(p:ArrayLike<number>,k?:number)=>Float32Array):T.BufferGeometry|null{
 const plan=SHOAL_PLAN[spot.id];if(!plan)return null;const P:number[]=[],C:number[]=[],S:number[]=[],{rings,reach}=GRID,segs=SEGS[rings],c=tones(plan.tones),earth=tones(plan.ground);
 /** How deep the floor is drawn from the air and what it sinks by; D = the true depth there. */
 const lie=(x:number,z:number,D:number)=>{const t=Math.hypot(x,z)/Math.max(1,diveBlobR(spot,Math.atan2(z,x))),b=bedAt?bedAt(x+spot.x,z+spot.z):Infinity,wet=Number.isFinite(b),o=wet?Math.min(1,Math.max(0,(t-.95)/.2)):0,p=.3+D*.55,d=p+(rim(t)-p)*sm(.7,1.05,t),lie_=wet?Math.min(d,b-.15)*(1-o)+(b+.4)*o:d;return{d:lie_,down:Math.max(0,Math.min(D,DEEPEST,wet?b-.15:DEEPEST)-lie_)*(1-sm(.95,1.12,t))};};
 const push=(x:number,y:number,z:number,k:readonly number[],down:number)=>{P.push(x+spot.x,UNDER_SURFACE_Y+y,z+spot.z);C.push(k[0],k[1],k[2]);S.push(down);};
 // 1. the shelf, and the skirt that sinks into the deep
 type G=[number,number,number,V,number];const rows:G[][]=[];
 for(let r=0,q=0;r<=rings;r++){const row:G[]=[];for(let s=0;s<SEGS[r];s++,q++){const a=s/SEGS[r]*TAU,R=diveBlobR(spot,a)*r/rings*reach,x=Math.cos(a)*R,z=Math.sin(a)*R,l=lie(x,z,val(plan.floor,q)*STEP),k=earth[val(plan.paint,q)];row.push([x,-l.d,z,mix(k,SAND as unknown as V,sm(.98,1.2,r/rings*reach)),l.down]);}rows.push(row);}
 {const row:G[]=[];for(let s=0;s<segs;s++){const a=s/segs*TAU,R=diveBlobR(spot,a)*GRID.skirt,x=Math.cos(a)*R,z=Math.sin(a)*R,b=bedAt?bedAt(x+spot.x,z+spot.z):Infinity;row.push([x,-Math.max(GRID.skirtDepth,Number.isFinite(b)?b+.4:0),z,SAND as unknown as V,0]);}rows.push(row);}
 const put=(g:G)=>push(g[0],g[1],g[2],g[3],g[4]);for(let r=1;r<rows.length;r++){const O=rows[r],I=rows[r-1],k=O.length/I.length,at=(l:G[],i:number)=>l[i%l.length];for(let s=0;s<O.length;s++){put(at(I,Math.floor((s+1)/k)));put(at(O,s+1));put(O[s]);}if(r>1)for(let i=0;i<I.length;i++){put(I[i]);put(at(I,i+1));put(at(O,k===2?2*i+1:i));}}
 // 2. what stands on it
 const thin:number[]=[];/* from corner .. to corner: leaves and lace, which the light goes through */
 /** Between the shelf's corners: the true depth, and the ground's colour (what a stone's foot goes over into). */
 const between=(x:number,z:number):[number,number,number,number,number,number]=>{const a=(Math.atan2(z,x)/TAU+1)%1,r=Math.min(rings,Math.hypot(x,z)/diveBlobR(spot,Math.atan2(z,x))/reach*rings),i=Math.min(rings-1,Math.floor(r)),q=a*SEGS[i],o=a*SEGS[i+1];return[corner(i,Math.floor(q)),corner(i,Math.floor(q)+1),q%1,corner(i+1,Math.floor(o)),corner(i+1,Math.floor(o)+1),o%1];},frac=(x:number,z:number)=>{const r=Math.min(rings,Math.hypot(x,z)/diveBlobR(spot,Math.atan2(z,x))/reach*rings);return r-Math.min(rings-1,Math.floor(r));};
 const depth=(x:number,z:number)=>{const [a,b,u,d,e,w]=between(x,z),v=(q:number)=>val(plan.floor,q)*STEP,m=v(a)+(v(b)-v(a))*u,n=v(d)+(v(e)-v(d))*w;return m+(n-m)*frac(x,z);},tone=(x:number,z:number)=>{const [a,b,u,d,e,w]=between(x,z),v=(q:number)=>earth[val(plan.paint,q)];return mix(mix(v(a),v(b),u),mix(v(d),v(e),w),frac(x,z));};
 pitchDots(spot).forEach(([x,z],i)=>{const l=lie(x,z,depth(x,z)),r=.17+.06*((i*7)%5)/4;for(let q=0;q<3;q++){const w=-q*2.094+i*2.4;push(x+Math.cos(w)*r,-l.d+(q?.08:.20),z+Math.sin(w)*r,PALE,l.down);}});
 for(let i=0,s=plan.things;i<s.length;i+=12){const kind=KIND[val(s,i)],x=at(s,i+1),z=at(s,i+3),D=-high(s,i+5),yaw=val(s,i+7)/85*TAU,k=val(s,i+8)/85*2.6,D0=UNDER_SURFACE_Y-WATER_Y+D,h=Math.min(val(s,i+9)/6/Math.max(.1,k),kind==='kelp'?(D0-.5)/Math.max(.1,k):99)/* its tuft stays under the surface */,a=kind==='kelp'?KELP:c[val(s,i+10)],b=kind==='kelp'?by(KELP,.8):c[val(s,i+11)],from=P.length/3,l=lie(x,z,D),tall=(kind==='kelp'?h:TALL[kind])*k,fit=(d:number)=>Math.min(1,Math.max(.15,(d-.35)/tall)),q=fit(l.d),w=fit(l.d+l.down)/* under the surface with the lens high and with the lens at the water: over deep ground the foot sinks to 4.1 m only */,n=Math.cos(yaw),m=Math.sin(yaw);
  const v=(p:V,o:V)=>push(x+(p[0]*n+p[2]*m)*k,-l.d+p[1]*k*q,z+(-p[0]*m+p[2]*n)*k,o,l.down+p[1]*k*(q-w));MAKE[kind]((A,B,E,o,o2,o3)=>{v(A,o);v(B,o2);v(E,o3);},a,b,h,tone(x,z));if(/fan|kelp|grass/.test(kind))thin.push(from,P.length/3);}
 // 3. the wreck, the arch or the goal, as far as it is under water
 const parts=partsOf(spot.id),out=dry(parts),g=parts.flatMap(o=>o.p),mx=g.reduce((o,p)=>o+p[0],0)/Math.max(1,g.length),mz=g.reduce((o,p)=>o+p[2],0)/Math.max(1,g.length),foot=g.length?depth(mx,mz):0,l=out||!g.length?null:lie(mx,mz,foot);
 const low=l?Math.min(1,(l.d-.35)/Math.max(.1,...g.map(p=>p[1]+foot))):1;for(const {t,c:k} of cutParts(parts).under)for(let i=0;i<9;i+=3){const h=t[i+1]+foot;push(t[i],l?h*low-l.d:t[i+1]+WATER_Y-UNDER_SURFACE_Y,t[i+2],k,l?l.down+h*(low-1):0);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('color',new T.BufferAttribute(Uint8Array.from(C,v=>Math.max(0,Math.min(255,Math.round(v*255)))),3,true));const N=smooth(P,.2);for(let i=0;i<thin.length;i+=2)for(let q=thin[i];q<thin[i+1];q++){N[q*3]*=.3;N[q*3+1]=1;N[q*3+2]*=.3;}
 geo.setAttribute('normal',new T.BufferAttribute(Int8Array.from(N,v=>Math.round(v*127)),3,true));geo.setAttribute('aSink',new T.Float32BufferAttribute(S,1));geo.computeBoundingSphere();return geo;
}
/** The island's warm sun turns the arch's violet rock brown; below, the water keeps it violet. This gives the crown the arch's colour back. */
const VIOLET:V=[.80,.90,1.35];
/** What of the spot's wreck or arch stands out of the water (diveWreckTop.ts); null = nothing does. Its foot is dark where the swell wets it. */
export function seaShoalTop(spot:DiveSpot):T.BufferGeometry|null{
 const parts=SHOAL_PLAN[spot.id]?partsOf(spot.id):[];if(!dry(parts))return null;const P:number[]=[],C:number[]=[],tint=spot.id==='moon-arch'?VIOLET:[1,1,1];
 for(const {t,c} of cutParts(parts).over)for(let i=0;i<9;i+=3){const y=t[i+1],k=.62+.38*sm(.10,.55,y);P.push(t[i]+spot.x,y+WATER_Y,t[i+2]+spot.z);C.push(c[0]*k*tint[0],c[1]*k*tint[1],c[2]*k*tint[2]);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
/** The far decal's tone at the blob's fraction t and angle a: the turquoise it had, leaning to the ground that lies there. false = no plan. */
export function seaShoalTone(spot:DiveSpot,t:number,a:number,out:T.Color):boolean{const p=SHOAL_PLAN[spot.id];if(!p)return false;const r=Math.min(GRID.rings,Math.round(t/GRID.reach*GRID.rings)),q=corner(r,Math.round(a/TAU*SEGS[r])),i=val(p.paint,q)*6,c=new T.Color('#'+p.ground.slice(i,i+6));
 const bare=Math.min(1,(Math.abs(c.r/SAND[0]-c.g/SAND[1])+Math.abs(c.b/SAND[2]-c.g/SAND[1]))*1.2);out.lerp(c,.10+.34*bare);return true;}
