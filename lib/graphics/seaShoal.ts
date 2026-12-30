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
/** The shelf's corners, as divePreview.ts has them; metres the plan's numbers span; metres a step of depth; what counts as plain sand for the shoal's paint. */
export const GRID={rings:10,segs:44,reach:1.3,skirt:2.6,skirtDepth:10} as const,SPAN=64,STEP=.12,SAND=[.79,.75,.59] as const;
export const KIND=['rock','heap','bouquet','stag','table','tubes','fan','brain','lettuce','anemone','kelp','crate','grass'] as const;
type Kind=(typeof KIND)[number];
/** Triangles of each (tests/dive-match.cjs counts them), and what a spot may have in all: what it had on Dec 29 2026, over and under the water. */
export const TRIS:Readonly<Record<string,number>>={rock:18,heap:50,bouquet:39,stag:15,table:14,tubes:30,fan:5,brain:18,lettuce:13,anemone:15,kelp:9,crate:10,grass:3};
export const ROOM:Readonly<Record<string,number>>={'captains-cup':2458,'pauls-grotto':2204,'kelp-trawler':2333,'ray-meadow':2208,'moon-arch':2031,'ball-crate':2243,'turtle-pool':2024};
export const shelfTris=()=>GRID.segs*(2*GRID.rings-1)+GRID.segs*2;
type V=[number,number,number];
export type Part={nu:number;nv:number;c:V;/** Metres from the spot; y over the water. */p:V[]};
const sm=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},TAU=Math.PI*2;
const val=(s:string,i:number)=>{const c=s.charCodeAt(i);return c>92?c-41:c-40;},two=(s:string,i:number,lo:number,span:number)=>(val(s,i)*86+val(s,i+1))/7395*span+lo,at=(s:string,i:number)=>two(s,i,-SPAN/2,SPAN),high=(s:string,i:number)=>two(s,i,-14,24);
const tones=(s:string)=>Array.from({length:s.length/6},(_,i)=>{const c=new T.Color('#'+s.slice(i*6,i*6+6));return[c.r,c.g,c.b] as V;});
function partsOf(id:string):Part[]{const q=SHOAL_PLAN[id],s=q.parts,l:Part[]=[],c=tones(q.tones);for(let i=0;i<s.length;){const nu=val(s,i),nv=val(s,i+1),k=c[val(s,i+2)],p:V[]=[];i+=3;for(let n=(nu+1)*(nv+1);n--;i+=6)p.push([at(s,i),high(s,i+2),at(s,i+4)]);l.push({nu,nv,c:k,p});}return l;}
/** The parts as triangles (nine numbers and a colour each), cut in two along the water: `low` metres over it the lower part ends, `up` the upper one begins. */
export function cutParts(l:readonly Part[],low=0,up=-.12){const out={under:[] as {t:number[];c:V}[],over:[] as {t:number[];c:V}[]};
 const clip=(t:V[],y:number,e:1|-1)=>{const o:V[]=[];for(let i=0;i<3;i++){const a=t[i],b=t[(i+1)%3],p=(a[1]-y)*e,q=(b[1]-y)*e;if(p>=0)o.push(a);if(p>=0!==q>=0){const k=p/(p-q);o.push([a[0]+(b[0]-a[0])*k,y,a[2]+(b[2]-a[2])*k]);}}return o;};
 for(const g of l)for(let j=0;j<g.nv;j++)for(let i=0;i<g.nu;i++){const w=g.nu+1,a=g.p[j*w+i],b=g.p[j*w+i+1],c=g.p[(j+1)*w+i+1],d=g.p[(j+1)*w+i];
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
const PALE:V=[1,.93,.74],STONE:V=[.17,.18,.30],STONE2:V=[.24,.26,.37],DEEP:V=[.05,.06,.12],WOOD:V=[.46,.19,.06],PLANK:V=[.20,.08,.03];
const mix=(a:V,b:V,k:number):V=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],by=(a:V,k:number):V=>[a[0]*k,a[1]*k,a[2]*k],lit=(a:V):V=>mix(a,[1,.93,.86],.26);
type Tri=(a:V,b:V,c:V,A:V,B:V,C:V)=>void;
/** Round a hub: a fan of triangles from a ring to a point, and a band between two rings. */
const cap=(t:Tri,r:V[],p:V,R:V,P:V)=>{for(let i=0;i<r.length;i++)t(r[(i+1)%r.length],r[i],p,R,R,P);},band=(t:Tri,a:V[],b:V[],A:V,B:V)=>{for(let i=0,n=a.length;i<n;i++){const j=(i+1)%n;t(a[j],a[i],b[i],A,A,B);t(a[j],b[i],b[j],A,B,B);}};
const dome=(t:Tri,x:number,y:number,z:number,r:number,h:number,n:number,A:V,B:V)=>{const a=ring(n,r,y,x,z),b=ring(n,r*.74,y+h*.68,x,z,.3+Math.PI/n);band(t,a,b,A,mix(A,B,.6));cap(t,b,[x,y+h,z],mix(A,B,.6),B);};
/** One of each kind at size 1, standing at 0 (kit.ts has them in full): `a`, `b` its two colours, `h` metres tall for a stalk. */
const MAKE:Record<Kind,(t:Tri,a:V,b:V,h:number)=>void>={
 rock:(t,a,b)=>dome(t,0,-.12,0,1.06,.80,6,by(a,.72),mix(a,b,.45)),
 heap:(t,a,b)=>{const rim=ring(7,.94,.46);band(t,ring(7,.62,-.05),rim,by(STONE,.7),STONE);cap(t,rim,[.05,.80,0],STONE,STONE2);dome(t,.42,.58,.30,.43,.46,6,by(a,.7),lit(a));cap(t,ring(5,.40,.70,-.34,-.14),[-.34,1.36,-.14],by(b,.75),lit(b));cap(t,ring(3,.24,.72,.36,-.44),[.36,1.18,-.44],by(a,.8),lit(a));cap(t,ring(3,.32,.72,-.52,.44),[-.52,.98,.44],by(a,.8),lit(a));},
 bouquet:(t,a,b)=>{dome(t,0,-.10,0,1.06,.62,7,by(STONE,.7),STONE2);cap(t,ring(7,.68,.90,-.10,.10),[-.10,.50,.10],lit(a),by(a,.62));cap(t,ring(5,.42,.68,.50,-.34),[.50,.36,-.34],lit(b),by(b,.62));cap(t,ring(6,.34,.30,-.62,-.44),[-.62,.94,-.44],by(b,.75),lit(b));},
 stag:(t,a)=>{for(let i=0;i<5;i++){const q=i*2.4,o=i?.58:.05,x=Math.cos(q)*.16*Math.min(1,i),z=Math.sin(q)*.16*Math.min(1,i);cap(t,ring(3,.21,0,x,z,q),[Math.cos(q)*o,i?.72+.10*(i%2):1,Math.sin(q)*o],by(a,.78),lit(a));}},
 table:(t,a,b)=>{cap(t,ring(8,1,.56),[0,.47,0],lit(a),a);cap(t,ring(6,.66,.36,.42,.26),[.42,.29,.26],lit(b),b);},
 tubes:(t,a)=>{for(const [x,z,h] of [[0,0,1],[.26,.12,.80],[-.12,.25,.66]] as const){const r=ring(4,.17,h,x,z),q:V[]=ring(4,.12,-.04,x,z);band(t,q,r,by(a,.70),lit(a));t(r[2],r[1],r[0],DEEP,DEEP,DEEP);t(r[3],r[2],r[0],DEEP,DEEP,DEEP);}},
 fan:(t,a)=>{let was:V|null=null;for(let i=0;i<=5;i++){const u=i/5-.5,q=u*3.2,p:V=[Math.sin(q)*.76,.16+Math.max(0,Math.cos(q)*.62+.38)*1.10,.55*u*u*1.6];if(was)t(was,p,[0,.10,0],lit(a),lit(a),by(a,.72));was=p;}},
 brain:(t,a)=>dome(t,0,-.08,0,.76,.60,6,by(a,.72),lit(a)),
 lettuce:(t,a,b)=>{cap(t,ring(8,.90,.55),[0,.06,0],lit(a),by(a,.60));cap(t,ring(5,.48,.60),[0,.20,0],lit(b),by(b,.62));},
 anemone:(t,a,b)=>dome(t,0,0,0,.56,.74,5,by(b,.75),lit(a)),
 kelp:(t,a,b,h)=>{const w=.10;t([-w,0,0],[w,0,0],[0,h,.12],by(b,.7),by(b,.7),a);for(let i=0;i<5;i++){const q=i*2.4,y=h*(.28+.15*i);t([0,y-.12,0],[0,y+.14,0],[Math.cos(q)*.95,y+.34,Math.sin(q)*.95],b,a,lit(a));}for(let i=0;i<3;i++){const q=i*2.1+.5;t([0,h-.06,-.12],[.10,h-.06,.12],[Math.cos(q)*1.25,h+.02,Math.sin(q)*1.25],a,a,lit(a));}},
 grass:(t,a,b)=>{for(let i=0;i<3;i++){const q=i*2.1+.4,x=Math.cos(q),z=Math.sin(q);t([x*.10-z*.13,0,z*.10+x*.13],[x*.10+z*.13,0,z*.10-x*.13],[x*.42,.62+.12*i,z*.42],by(b,.75),by(b,.75),lit(a));}},
 crate:t=>{const b=ring(4,.64,0,0,0,Math.PI/4),r=ring(4,.64,.88,0,0,Math.PI/4);band(t,b,r,PLANK,WOOD);const c=mix(WOOD,[.9,.62,.36],.35);t(r[2],r[1],r[0],c,c,c);t(r[3],r[2],r[0],c,c,c);},
};
/** How tall each is at size 1: under the lifted floor there is less water over it, and none may stand out of it. */
const TALL:Record<Kind,number>={rock:.7,heap:1.4,bouquet:.95,stag:1,table:.6,tubes:1,fan:1.3,brain:.55,lettuce:.65,anemone:.78,kelp:1,crate:.9,grass:.8};
/** Deeper than this no floor is drawn: there lies the island's own sea bed (reefTropical.ts REEF.floor), and it would cover it. */
const DEEPEST=4.1;

/** One spot's floor and all that stands on it, under the water. `bedAt` as in divePreview.ts, `rim` = its previewDepth, `smooth` = comicReef.ts smoothNormals. */
export function buildSeaShoal(spot:DiveSpot,bedAt:((x:number,z:number)=>number)|undefined,rim:(t:number)=>number,smooth:(p:ArrayLike<number>,k?:number)=>Float32Array):T.BufferGeometry|null{
 const plan=SHOAL_PLAN[spot.id];if(!plan)return null;const P:number[]=[],C:number[]=[],S:number[]=[],{rings,segs,reach}=GRID,c=tones(plan.tones),earth=tones(plan.ground);
 /** How deep the floor is drawn from the air and what it sinks by; D = the true depth there. */
 const lie=(x:number,z:number,D:number)=>{const t=Math.hypot(x,z)/Math.max(1,diveBlobR(spot,Math.atan2(z,x))),b=bedAt?bedAt(x+spot.x,z+spot.z):Infinity,wet=Number.isFinite(b),o=wet?Math.min(1,Math.max(0,(t-.95)/.2)):0,p=.3+D*.55,d=p+(rim(t)-p)*sm(.7,1.05,t),lie_=wet?Math.min(d,b-.15)*(1-o)+(b+.4)*o:d;return{d:lie_,down:Math.max(0,Math.min(D,DEEPEST,wet?b-.15:DEEPEST)-lie_)*(1-sm(.95,1.12,t))};};
 const push=(x:number,y:number,z:number,k:readonly number[],down:number)=>{P.push(x+spot.x,UNDER_SURFACE_Y+y,z+spot.z);C.push(k[0],k[1],k[2]);S.push(down);};
 // 1. the shelf, and the skirt that sinks into the deep
 type G=[number,number,number,V,number];const rows:G[][]=[];
 for(let r=0,q=0;r<=rings;r++){const row:G[]=[];for(let s=0;s<(r?segs:1);s++,q++){const a=s/segs*TAU,R=diveBlobR(spot,a)*r/rings*reach,x=Math.cos(a)*R,z=Math.sin(a)*R,l=lie(x,z,val(plan.floor,q)*STEP),k=earth[val(plan.paint,q)];row.push([x,-l.d,z,mix(k,SAND as unknown as V,sm(.98,1.2,r/rings*reach)),l.down]);}rows.push(row);}
 {const row:G[]=[];for(let s=0;s<segs;s++){const a=s/segs*TAU,R=diveBlobR(spot,a)*GRID.skirt,x=Math.cos(a)*R,z=Math.sin(a)*R,b=bedAt?bedAt(x+spot.x,z+spot.z):Infinity;row.push([x,-Math.max(GRID.skirtDepth,Number.isFinite(b)?b+.4:0),z,SAND as unknown as V,0]);}rows.push(row);}
 const put=(g:G)=>push(g[0],g[1],g[2],g[3],g[4]);for(let r=1;r<rows.length;r++)for(let s=0;s<segs;s++){const n=(s+1)%segs,a=rows[r][s],b=rows[r][n];if(r===1){put(rows[0][0]);put(b);put(a);continue;}const e=rows[r-1][s],d=rows[r-1][n];put(e);put(d);put(a);put(d);put(b);put(a);}
 // 2. what stands on it
 /** The true depth between the shelf's corners. */
 const depth=(x:number,z:number)=>{const a=(Math.atan2(z,x)/TAU+1)%1*segs,r=Math.min(rings,Math.hypot(x,z)/diveBlobR(spot,Math.atan2(z,x))/reach*rings),i=Math.floor(r),s=Math.floor(a),v=(r:number,s:number)=>val(plan.floor,r<=0?0:1+(Math.min(rings,r)-1)*segs+s%segs)*STEP,m=(r:number)=>v(r,s)+(v(r,s+1)-v(r,s))*(a-s);return m(i)+(m(i+1)-m(i))*(r-i);};
 pitchDots(spot).forEach(([x,z],i)=>{const l=lie(x,z,depth(x,z)),r=.17+.06*((i*7)%5)/4;for(let q=0;q<3;q++){const w=-q*2.094+i*2.4;push(x+Math.cos(w)*r,-l.d+(q?.08:.20),z+Math.sin(w)*r,PALE,l.down);}});
 for(let i=0,s=plan.things;i<s.length;i+=12){const kind=KIND[val(s,i)],x=at(s,i+1),z=at(s,i+3),D=-high(s,i+5),yaw=val(s,i+7)/85*TAU,k=val(s,i+8)/85*2.6,h=val(s,i+9)/6/Math.max(.1,k),a=c[val(s,i+10)],b=c[val(s,i+11)],l=lie(x,z,D),tall=(kind==='kelp'?h:TALL[kind])*k,q=Math.min(1,Math.max(.15,(l.d-.35)/tall)),n=Math.cos(yaw),m=Math.sin(yaw);
  const v=(p:V,o:V)=>push(x+(p[0]*n+p[2]*m)*k,-l.d+p[1]*k*q,z+(-p[0]*m+p[2]*n)*k,o,l.down+p[1]*k*(q-1));MAKE[kind]((A,B,E,o,o2,o3)=>{v(A,o);v(B,o2);v(E,o3);},a,b,h);}
 // 3. the wreck, the arch or the goal, as far as it is under water
 const parts=partsOf(spot.id),out=dry(parts),g=parts.flatMap(o=>o.p),mx=g.reduce((o,p)=>o+p[0],0)/Math.max(1,g.length),mz=g.reduce((o,p)=>o+p[2],0)/Math.max(1,g.length),foot=g.length?depth(mx,mz):0,l=out||!g.length?null:lie(mx,mz,foot);
 const low=l?Math.min(1,(l.d-.35)/Math.max(.1,...g.map(p=>p[1]+foot))):1;for(const {t,c:k} of cutParts(parts).under)for(let i=0;i<9;i+=3){const h=t[i+1]+foot;push(t[i],l?h*low-l.d:t[i+1]+WATER_Y-UNDER_SURFACE_Y,t[i+2],k,l?l.down+h*(low-1):0);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(P,3));geo.setAttribute('color',new T.BufferAttribute(Uint8Array.from(C,v=>Math.max(0,Math.min(255,Math.round(v*255)))),3,true));geo.setAttribute('normal',new T.BufferAttribute(Int8Array.from(smooth(P,.2),v=>Math.round(v*127)),3,true));geo.setAttribute('aSink',new T.Float32BufferAttribute(S,1));geo.computeBoundingSphere();return geo;
}
/** What of the spot's wreck or arch stands out of the water (diveWreckTop.ts); null = nothing does. Its foot is dark where the swell wets it. */
export function seaShoalTop(spot:DiveSpot):T.BufferGeometry|null{
 const parts=SHOAL_PLAN[spot.id]?partsOf(spot.id):[];if(!dry(parts))return null;const P:number[]=[],C:number[]=[];
 for(const {t,c} of cutParts(parts).over)for(let i=0;i<9;i+=3){const y=t[i+1],k=.62+.38*sm(.10,.55,y);P.push(t[i]+spot.x,y+WATER_Y,t[i+2]+spot.z);C.push(c[0]*k,c[1]*k,c[2]*k);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
/** The far decal's tone at the blob's fraction t and angle a: the turquoise it had, leaning to the ground that lies there. false = no plan. */
export function seaShoalTone(spot:DiveSpot,t:number,a:number,out:T.Color):boolean{const p=SHOAL_PLAN[spot.id];if(!p)return false;const r=Math.min(GRID.rings,Math.round(t/GRID.reach*GRID.rings)),q=r?1+(r-1)*GRID.segs+Math.round(a/TAU*GRID.segs)%GRID.segs:0,i=val(p.paint,q)*6,c=new T.Color('#'+p.ground.slice(i,i+6));
 const bare=Math.min(1,(Math.abs(c.r/SAND[0]-c.g/SAND[1])+Math.abs(c.b/SAND[2]-c.g/SAND[1]))*1.2);out.lerp(c,.10+.34*bare);return true;}
