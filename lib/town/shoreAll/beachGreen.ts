// The green on the long beach below the Lily Pond (?shore=1; Khoa, Dec 31 2026: "for this stretch of sand, have more of these greenery along the stretch and have it random and not look like a pattern").
// "These" are the mats round the sand castle there (lib/sand/sandDress.ts 'lawn', SAND-22), which stay as they are. This continues them from the crossing by the station to the far bend of the rails: the same ragged low
// mats with holes of sand, soft at the edge, single tufts running out beyond it, small pale flowers.
//   where     `HEARTS`: places a plant once took hold. Their sizes are heavy-tailed (a few of 8 to 11 m, most of one or two), they stand in loose companies with long bare stretches between, more and larger towards the lawn.
//             What one sees is not the heart but noise held up by it (the castle's own rule): no two outlines are alike. From the lawn itself some tongues creep out.
//   drawn     two meshes, two draws: a flat see-through sheet on a coarse grid whose ragged edge is made in the fragment, and the blades. The blades are one index list per TILE in three steps (one, two, all blades of a tuft),
//             put together again only when a tile changes its step (tick, 4 times a second from sandIsland.ts). Flowers, clover and creepers are in the nearest step alone.
// Nothing here is solid. Nothing grows on a way, by the castle's own green, where a find or a cast may be, or nearer to the sea than SEA[0].
import * as T from 'three';
import {ISLAND_SHORE,INTERIOR_GRASS} from '../shoreline';
import {TRAIN_CROSSINGS,trackAt,trackNearest} from '../trainTrack';
import {BEACH_ZONES,zoneCandidates} from '../beachcombing';
import {SAND_SPOTS} from '../../sand/sandSpots';
import {dressMaterial,dressSteps,lawnAt,turfTone,type DressItem} from '../../sand/sandDress';
export const REACH_X=[-324,-101] as const,/** metres from the sea: nothing below the first, all of it from the second on */SEA=[6,10.2] as const,SEED=161;
const cl=(v:number)=>v<0?0:v>1?1:v,ease=(a:number,b:number,v:number)=>{const k=cl((v-a)/(b-a));return k*k*(3-2*k);},mix=(a:number,b:number,k:number)=>a+(b-a)*k;
const dice=(seed:number)=>()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const grain=(x:number,z:number)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,a=f*f*(3-2*f),b=g*g*(3-2*g),h=(p:number,q:number)=>{let k=Math.imul(p,374761393)+Math.imul(q,668265263)|0;k=Math.imul(k^k>>>13,1274126177);return ((k^k>>>16)>>>0)/4294967296;};return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b;};
/** Uneven at every size, no direction, no rhythm: the castle's own, each size turned another way (the lattice under them showed in straight sides). */
const wild=(x:number,z:number)=>{const X=x+1.5*grain(x*.6+31,z*.6),Z=z+1.5*grain(x*.6,z*.6+17);return .54*grain((X*.8+Z*.6)*.42,(Z*.8-X*.6)*.42)+.29*grain((X*.39-Z*.92)*1.05+9,(X*.92+Z*.39)*1.05)+.17*grain((X*.92+Z*.39)*2.6,(Z*.92-X*.39)*2.6+5);};
type P={x:number;z:number};
/** Metres to an outline, its part along this beach. */
function line(ring:readonly P[]):(x:number,z:number)=>{d:number;/** x and z of the nearest place */px:number;pz:number;/** towards +z of the line */out:boolean}{const n=ring.length,S:[P,P][]=[];ring.forEach((a,i)=>{const b=ring[(i+1)%n];if(Math.max(a.x,b.x)>-360&&Math.min(a.x,b.x)<-66&&Math.min(a.z,b.z)>78)S.push([a,b]);});
 return (x,z)=>{let m=1e9,px=0,pz=0,out=false;for(const [a,b] of S){const dx=b.x-a.x,dz=b.z-a.z,t=cl(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)),X=a.x+t*dx,Z=a.z+t*dz,d=(x-X)**2+(z-Z)**2;if(d<m){m=d;px=X;pz=Z;out=((x-a.x)*dz-(z-a.z)*dx)*(dx<0?1:-1)>0;}}return {d:Math.sqrt(m),px,pz,out};};}
const shoreAt=line(ISLAND_SHORE),lawnLine=line(INTERIOR_GRASS);
/** Metres to the water's edge; metres from the lawn (less than 0: on it). */
export const seaDist=(x:number,z:number)=>{const s=shoreAt(x,z);return s.out?-s.d:s.d;};
export const lawnDist=(x:number,z:number)=>{const s=lawnLine(x,z);return s.out?s.d:-s.d;};
/** The two footpaths over the rails go on across the sand to the water: from the crossing straight to the nearest sea. */
export const LANES=TRAIN_CROSSINGS.map(c=>trackAt(c.s)).filter(p=>p.z>90&&p.x<-90&&p.x>-340).map(p=>{const s=shoreAt(p.x,p.z);return {x:p.x,z:p.z,tx:s.px,tz:s.pz};});
const laneDist=(x:number,z:number)=>{let m=1e9;for(const l of LANES){const dx=l.tx-l.x,dz=l.tz-l.z,t=cl(((x-l.x)*dx+(z-l.z)*dz)/(dx*dx+dz*dz));m=Math.min(m,Math.hypot(x-l.x-t*dx,z-l.z-t*dz));}return m;};
const CASTLE=SAND_SPOTS.find(s=>s.id==='pond-beach')!;
/** In the castle's own metres (sandSpots.ts spotToWorld, turned round). */
const plot=(x:number,z:number)=>{const s=CASTLE,u=x-s.x,v=z-s.z,ix=-s.sx,iz=-s.sz;return [8+u*iz-v*ix,9.5+u*ix+v*iz];};
/** Where a day's find may lie: a hole of sand in the green, no two alike. */
let finds:P[]|null=null;const findAt=(x:number,z:number)=>{let m=9;for(const c of finds??=zoneCandidates(BEACH_ZONES.find(q=>q.id==='south-beach')!).filter(c=>c.x>REACH_X[0]-3&&c.x<REACH_X[1]+3&&seaDist(c.x,c.z)>SEA[0]-1.5))m=Math.min(m,Math.hypot(x-c.x,z-c.z));return m;};
/** 0 where something else has its place, 1 where all is free. */
export function free(x:number,z:number):number{const [u,v]=plot(x,z),own=Math.max(0,Math.abs(u-8)-13.2-2.6*grain(v*.4,71));/* the castle's plot, its own green and what lies round it */
 if(own<=0&&v<27)return 0;const near=lawnAt(u,v);if(near>-.05)return 0;const rail=lawnDist(x,z)<4?trackNearest(x,z,6)?.d??9:9;if(rail<3.7)return 0;return Math.min(ease(3.7,5,rail),cl((-.05-near)*2.5),v<27?cl(own/3):1,ease(2.9,5.6,laneDist(x,z)+1.8*(grain(x*.5,z*.5+40)-.5)),ease(.8,1.5,findAt(x,z)-.6*grain(x*1.3+7,z*1.3)));}
export type Heart={x:number;z:number;/** half its length and width */l:number;w:number;/** turn */a:number;/** how closed */k:number};
/** Where it took hold. Companies of plants round a few larger ones; the stretches between them are drawn from a long-tailed law, so there is no usual distance. */
export function hearts(seed=SEED):Heart[]{const r=dice(seed),o:Heart[]=[];
 // a place so far from the lawn (0 at its edge .. 1 at the sea) at x
 const at=(x:number,f:number):P=>{let z=112;const sea=ISLAND_SHORE.reduce((m,p)=>Math.abs(p.x-x)<Math.abs(m.x-x)&&p.z>100?p:m,{x:1e9,z:0});for(z=sea.z;z>100&&lawnDist(x,z)>0;z-=.5);return {x,z:mix(z,sea.z,f)};};
 const put=(x:number,f:number,l:number,k:number,round=.62)=>{const p=at(x,f);o.push({x:p.x,z:p.z,l,w:l*(round-.24+.4*r()),a:(r()-.5)*1.7+(r()<.25?1.5:0),k});};
 let x=REACH_X[1]-1-6*r();
 while(x>REACH_X[0]){const u=r(),size=u<.2?3:u<.55?2:u<.8?1:0;/* a big company, a middling one, a few small ones, a lone tuft or two */
  const L=size===3?6.6+4.5*r():size===2?3.4+2.8*r():size===1?1.5+1.3*r():.7+.5*r(),f=size===3?.16+.24*r():size===2?.05+.45*r():.05+.5*r()*r()+.08*r();
  put(x-L*.7,f,L,size===3?1.02+.14*r():.78+.36*r());
  const more=size===3?3+Math.floor(4*r()):size===2?1+Math.floor(4*r()):Math.floor(2.6*r());for(let i=0;i<more;i++){const far=L*(.7+1.5*r()*r()+.5*r()),g=r()<.5?-1:1;put(x-L*.7+g*far,cl(f+(r()-.45)*.42),(.6+.35*L*r()*r()+.9*r()),.7+.42*r());}
  /* the way to the next: mostly short, now and then long */x-=L*1.5+3+7*r()+(r()<.36?9+15*r():0);}
 return o.filter(h=>h.x>REACH_X[0]&&h.x<REACH_X[1]);}
let H:Heart[]|null=null;
/** How thick it stands: under 0 bare sand (single tufts down to -.45), 1 = closed. */
export function thick(x:number,z:number,list:readonly Heart[]=H??=hearts()):number{if(x<REACH_X[0]-4||x>REACH_X[1]+4)return -2;const sea=seaDist(x,z);if(sea<SEA[0])return -2;const lawn=lawnDist(x,z);if(lawn<-2.5)return -2;const fr=free(x,z);if(fr<=0)return -2;
 const wx=x+2.6*(grain(x*.31+7,z*.31)-.5)+1.1*(grain(x*.9,z*.9+3)-.5),wz=z+2.6*(grain(x*.31,z*.31+19)-.5)+1.1*(grain(x*.9+5,z*.9)-.5);let env=0;
 for(const h of list){const dx=wx-h.x,dz=wz-h.z;if(dx*dx+dz*dz>h.l*h.l*3)continue;const c=Math.cos(h.a),s=Math.sin(h.a),q=Math.hypot((dx*c+dz*s)/h.l,(dz*c-dx*s)/h.w),e=h.k*(q<.45?1:1-(q-.45)/.85);if(e>env)env=e;}
 /* out of the lawn: tongues of every length, on less than half of its edge */const tx=x+7*(grain(z*.22+9,x*.05)-.5)+2.4*(grain(z*.7,x*.3+4)-.5),reach=(6+14*grain(x*.31+20,z*.37))*Math.max(0,grain(tx*.043+40,2)*.72+grain(tx*.13,8)*.28-.5)/.5,tongue=1.02*cl((reach-Math.max(0,lawn))/5.5);env=Math.max(env,tongue);
 const ends=ease(REACH_X[0],REACH_X[0]+9,x+4*grain(z*.3,5))*ease(-REACH_X[1],-REACH_X[1]+5,-x),tide=ease(SEA[0],SEA[1],sea+2.6*(grain(x*.23,51)-.5));
 return Math.min(1,(wild(x+53,z+9)-.90+.60*env*tide*ends-.62*Math.max(0,grain((x+z)*.27+70,(z-x)*.23)-.56))*2.9-(1-fr)*1.2-.5*(1-Math.min(1,env*4)));}
/** How fresh: 0 dry and olive .. 1 a full green; it changes slowly along the beach and a little from tuft to tuft. */
export const fresh=(x:number,z:number)=>cl(.5+1.5*(grain(x*.075+11,z*.09)-.5)+.5*(grain(x*.4,z*.4+31)-.5));
export type Tuft={x:number;z:number;d:number;/** height */s:number;/** turn */a:number;/** its own chance */q:number};
export const TILE=13,TILES=Math.ceil((REACH_X[1]-REACH_X[0])/TILE),tileOf=(x:number)=>Math.max(0,Math.min(TILES-1,Math.floor((REACH_X[1]-x)/TILE)));
export type Plan={tufts:Tuft[];/** what sandDress.ts draws: small things near the eye */small:DressItem[];/** ... and taller grass and driftwood, always there */tall:DressItem[];hearts:Heart[]};
export const plan=(phone=false,seed=SEED):Plan=>{const g=planSteps(phone,seed);for(;;){const r=g.next();if(r.done)return r.value;}};
export function* planSteps(phone=false,seed=SEED):Generator<void,Plan>{const r=dice(seed*977+5),list=hearts(seed),tufts:Tuft[]=[],small:DressItem[]=[],tall:DressItem[]=[],many=phone?.6:1;
 const item=(k:DressItem['k'],x:number,z:number,s:number,to=small,a=r()*6.283)=>{to.push({k,x,z,s,a,q:r()});};
 // tries by the square metre, only where the heart's noise lets something stand
 for(let X=REACH_X[1];X>REACH_X[0];X-=1){yield;for(let z=96;z<158;z++){const m=thick(X-.5,z+.5,list);if(m<-1.1)continue;for(let i=0;i<11;i++){const x=X-r(),zz=z+r(),k=r(),t=r(),q=r(),d=thick(x,zz,list);if(d<-.5||lawnDist(x,zz)<-.7)continue;
   const p=(d<0?.40*(1+d/.5)**2.2:d<.35?.46:.46-.30*cl((d-.35)/.4));
   if(k<p){if(q<=many||d<-.2&&q<.8){const high=wild(x*.8+40,zz*.8);tufts.push({x,z:zz,d,s:.13+.30*high*high+(d<.2?.09*t*t:.02*t),a:r()*6.283,q:r()});}}
   else if(d>.04&&k>.9){if(k>.955){if(grain(x*.5+60,zz*.5)>.56&&t<.8*many)item('daisy',x,zz,.085+.045*t);}else if(t<.4*many&&grain(x*.4+3,zz*.4)>.42)item('clover',x,zz,.07+.06*t);}}}}
 // strays out on the bare sand: a few to a company, fewer towards the sea
 for(let i=0;i<9000;i++){if(i%300===0)yield;const x=mix(REACH_X[1]-3,REACH_X[0]+3,r()),z=mix(112,157,r()),t=r(),u=r(),w=grain(x*.17+90,z*.21);if(w<.57||t>(w-.5)*.42)continue;const sea=seaDist(x,z),lawn=lawnDist(x,z);if(sea<SEA[0]+.6||lawn<0||u>.25+.75*sea/(sea+lawn)||free(x,z)<1||thick(x,z,list)>-.5)continue;tufts.push({x,z,d:-.4,s:.11+.2*r()*r(),a:r()*6.283,q:r()});}
 // here and there a stand of taller grass, in the larger mats and by the lawn; a runner of the creeper with its flowers going out from a mat; two pieces of driftwood
 for(const h of list){yield;if(h.l>2.2&&r()<.5){const a=r()*6.283,cx=h.x+Math.cos(a)*h.l*.55*r(),cz=h.z+Math.sin(a)*h.w*.6*r(),n=2+Math.floor(r()*r()*9);for(let i=0;i<n;i++){const b=r()*6.283,e=.25+1.5*r()*r()+.5*r(),x=cx+Math.cos(b)*e*1.3,z=cz+Math.sin(b)*e;if(thick(x,z,list)>-.35)item('reed',x,z,.3+.34*r()*r()+.1*r(),tall);}}
  if(h.l>1.2&&r()<.3){let a=r()*6.283,x=h.x+Math.cos(a)*h.l*.6,z=h.z+Math.sin(a)*h.w*.6,t=0;const n=7+Math.floor(r()*13);for(let i=0;i<n;i++){t=t*.8+(r()-.5)*.44;a+=t;const l=.16+.15*r();if(seaDist(x,z)<SEA[0]+1.2||free(x,z)<.9||lawnDist(x,z)<.3)break;small.push({k:'stem',x,z,s:l+.02,a,q:r()});x+=Math.cos(a)*l;z+=Math.sin(a)*l;const old=1-i/n;if(r()>.24){const b=a+(i&1?1:-1)*(1+.6*r());small.push({k:'leafy',x:x+Math.cos(b)*.05,z:z+Math.sin(b)*.05,s:(.1+.13*old)*(.7+.6*r()),a:b,q:r()});}if(old>.2&&i>1&&r()<.13)item('flower',x+(r()-.5)*.16,z+(r()-.5)*.16,.12+.05*r());}}}
 const wood=list.filter(h=>h.l>2.4&&h.l<6&&free(h.x,h.z)===1);for(let i=0;i<2&&wood.length;i++){const h=wood.splice(Math.floor(r()*wood.length),1)[0];item('twig',h.x+h.l*.35,h.z+h.w*.3,1.1+.6*r(),tall);}
 return {tufts,small,tall,hearts:list};}
/** The drawn sand there, from the lawn to the sea. */
export const SAND_Y=-.105;
const srgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),C={root:srgb('#a59a5c'),lawn:srgb('#5fae45'),tip:srgb('#8fd05c'),leaf:srgb('#4c9446'),straw:srgb('#d9cf8a')},blend=(a:readonly number[],b:readonly number[],k:number)=>a.map((v,i)=>v+(b[i]-v)*k);
/** sandDress.ts inSun: a colour of the building view as the island's light must have it. */
const col=new T.Color(),inSun=(c:readonly number[])=>{col.setRGB(c[0],c[1],c[2],T.SRGBColorSpace);const r=col.r**1.38,g=col.g**1.38,b=col.b**1.38,k=g>r?1:0;return [r*(1-.1*k),g,b+.09*k*(g-b)];};
export const GRID=.62;
/** The green ground: place, colour, and in the colour's fourth number how thick it stands. */
export function* sheetSteps(list:readonly Heart[]):Generator<void,T.BufferGeometry>{const P:number[]=[],K:number[]=[],I:number[]=[],nx=Math.ceil((REACH_X[1]+3-REACH_X[0]+3)/GRID),nz=Math.ceil(60/GRID),x0=REACH_X[0]-3,z0=98,D=new Float32Array(nx*nz),id=new Int32Array(nx*nz).fill(-1);
 for(let i=0;i<nx;i++){if(i%5===0)yield;for(let j=0;j<nz;j++)D[i*nz+j]=thick(x0+i*GRID,z0+j*GRID,list);}
 const v=(i:number,j:number)=>{const c=i*nz+j;if(id[c]>=0)return id[c];const x=x0+i*GRID,z=z0+j*GRID,d=D[c],t=turfTone(cl((d-.02)/.5)),f=fresh(x,z);P.push(x,SAND_Y+.012,z);const [r,g,b]=inSun([t[0]*mix(1.07,.93,f),t[1]*mix(1.02,.99,f),t[2]*mix(.98,1.0,f)]);K.push(r,g,b,Math.max(-1,d));return id[c]=P.length/3-1;};
 for(let i=0;i<nx-1;i++)for(let j=0;j<nz-1;j++){const c=i*nz+j;if(Math.max(D[c],D[c+1],D[c+nz],D[c+nz+1])<-.12)continue;const a=v(i,j),b=v(i,j+1),e=v(i+1,j),f=v(i+1,j+1);if((i+j)&1)I.push(a,b,e,e,b,f);else I.push(a,b,f,a,f,e);}
 const g=new T.BufferGeometry(),n=P.length/3,N=new Int8Array(n*4);for(let i=0;i<n;i++)N[i*4+1]=127;g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,4,true));g.setAttribute('color',new T.Float32BufferAttribute(K,4));g.setIndex(I);g.computeBoundingSphere();return g;}
export type Blades={geo:T.BufferGeometry;/** index lists: [tile][step] (0 = all, 1 = two blades a tuft, 2 = one) */lists:Uint16Array[][]};
export function* bladeSteps(p:Plan):Generator<void,Blades>{const P:number[]=[],N:number[]=[],K:number[]=[],L:number[][][]=Array.from({length:TILES},()=>[[],[],[]]);
 for(const [k,t] of p.tufts.entries()){if(k%40===0)yield;const R=dice(Math.floor(t.q*1e8)+17),d=cl(t.d*1.6+.35),f=fresh(t.x,t.z),n=4+Math.floor(t.q*4),wind=(R()-.5)*.5,wx=Math.cos(t.a)*wind,wz=Math.sin(t.a)*wind,out=lawnDist(t.x,t.z),dip=out<8.6?.12:.03/* the sand steps down 8 cm towards the lawn */,T1=L[tileOf(t.x)];
  for(let i=0;i<n;i++){const b=t.a+i*2.4+R()*.7,h=t.s*(.55+.75*R())*(i?1:1.12),o=.03+.3*t.s*R(),x=t.x+Math.cos(b)*o,z=t.z+Math.sin(b)*o,w=(.012+.045*t.s)*(i<2?1.18:.96),l=h*(.25+.65*R()),lo=inSun(blend(blend(C.root,C.lawn,.45+.45*d*mix(.7,1.05,f)),C.leaf,R()*.5*d)),hi=inSun(blend(blend(C.straw,C.tip,cl(.35+.6*d+.25*(f-.5))),C.lawn,R()*.45*d)),c=P.length/3;
   P.push(x-Math.sin(b)*w,SAND_Y-dip,z+Math.cos(b)*w,x+Math.sin(b)*w,SAND_Y-dip,z-Math.cos(b)*w,x+Math.cos(b)*l+wx*h,SAND_Y+h,z+Math.sin(b)*l+wz*h);for(let e=0;e<3;e++)N.push(0,.95,.2);K.push(...lo,...lo,...hi);
   T1[0].push(c,c+1,c+2);if(i<2)T1[1].push(c,c+1,c+2);if(!i)T1[2].push(c,c+1,c+2);}}
 /* the rest in the castle's own words */for(const [items,steps] of [[p.tall,3],[p.small,1]] as const)for(let t=0;t<TILES;t++){const mine=items.filter(i=>tileOf(i.x)===t);if(!mine.length)continue;const g=yield* dressSteps(mine,(x,z)=>SAND_Y-(lawnDist(x,z)<8.6?.06:0),true) as Generator<void,T.BufferGeometry|null>;if(!g)continue;const at=P.length/3,a=g.attributes,n=a.position.count;for(let i=0;i<n*3;i++){P.push(a.position.array[i]);N.push(a.normal.array[i]);K.push(a.color.array[i]);}g.dispose();for(let s=0;s<steps;s++)for(let i=0;i<n;i++)L[t][s].push(at+i);}
 const n=P.length/3;if(n>65535)throw new Error('beach green: '+n+' corners');const g=new T.BufferGeometry(),q=new Int8Array(n*4);for(let i=0;i<n;i++)for(let e=0;e<3;e++)q[i*4+e]=Math.round(N[i*3+e]*127);g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(q,4,true));g.setAttribute('color',new T.Float32BufferAttribute(K,3));
 const lists=L.map(t=>t.map(l=>Uint16Array.from(l)));g.setIndex(new T.BufferAttribute(new Uint16Array(lists.reduce((s,t)=>s+t[0].length,0)),1).setUsage(T.DynamicDrawUsage));g.setDrawRange(0,0);g.computeBoundingSphere();return {geo:g,lists};}
/** Metres from the eye where a tile goes down a step (and 6 % farther out where it comes back). */
export const STEP={wide:[40,95],phone:[26,62]} as const;
/** The sheet's own edge: what the coarse grid says, torn by two sizes of noise as the grass itself is; then as see-through as the castle's green ground. */
export function sheetMaterial():T.MeshLambertMaterial{const m=dressMaterial(true),first=m.onBeforeCompile;m.name='beach-green';m.onBeforeCompile=(s,r)=>{first.call(m,s,r);const cut=(k:'vertexShader'|'fragmentShader',a:string,b:string)=>{const o=s[k].replace(a,()=>b);if(o===s[k])throw new Error('beach green: '+a);s[k]=o;};
  cut('vertexShader','#include <common>','#include <common>\nvarying vec2 vGreen;');cut('vertexShader','#include <begin_vertex>','#include <begin_vertex>\nvGreen=position.xz;');
  cut('fragmentShader','#include <common>',`#include <common>
varying vec2 vGreen;
float gHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float gNoise(vec2 p){vec2 i=floor(p),f=p-i;f*=f*(3.-2.*f);return mix(mix(gHash(i),gHash(i+vec2(1,0)),f.x),mix(gHash(i+vec2(0,1)),gHash(i+vec2(1,1)),f.x),f.y);}`);
  cut('fragmentShader','#include <color_fragment>',`float gd=vColor.a,ga=0.;diffuseColor.rgb*=vColor.rgb;
if(gd>-.14){float n1=gNoise(vGreen*2.3+vGreen.yx*.37),n2=gNoise(vGreen*7.1);ga=clamp((gd+(n1-.5)*.34+(n2-.5)*.20-.03)*2.5,0.,1.);diffuseColor.rgb*=.95+.10*n1;}
diffuseColor.a*=min(1.,ga*1.35)*.74;`);};m.customProgramCacheKey=()=>'sand-dress-beach-green';return m;}
export type BeachGreen={group:T.Group;tick(eye:T.Vector3):void;faces():number;dispose():void};
/** `steps`: runs a job a little at a time (null = not wanted any more). */
export async function beachGreen(phone:boolean,steps:<R>(g:Generator<void,R>)=>Promise<R|null>):Promise<BeachGreen|null>{
 const p=await steps(planSteps(phone));if(!p)return null;const sheet=await steps(sheetSteps(p.hearts));if(!sheet)return null;const b=await steps(bladeSteps(p));if(!b){sheet.dispose();return null;}
 const group=new T.Group(),mats=[sheetMaterial(),dressMaterial()],a=new T.Mesh(sheet,mats[0]),c=new T.Mesh(b.geo,mats[1]),index=b.geo.index!,at=new Int8Array(TILES).fill(-1),mid=Array.from({length:TILES},(_,t)=>{const x=REACH_X[1]-(t+.5)*TILE,s=shoreAt(x,150);return [x,s.pz-11];}),R=STEP[phone?'phone':'wide'];
 group.name='beach-green';a.name='beach-green-sheet';c.name='beach-green-blades';for(const m of [a,c]){m.matrixAutoUpdate=false;m.receiveShadow=true;group.add(m);}
 return {group,faces:()=>b.geo.drawRange.count/3+sheet.index!.count/3,tick(e){let changed=false;for(let t=0;t<TILES;t++){const d=Math.hypot(Math.max(0,Math.abs(mid[t][0]-e.x)-TILE/2),Math.max(0,Math.abs(mid[t][1]-e.z)-7),e.y),k=at[t],s=d<R[0]*(k===0?1.06:1)?0:d<R[1]*(k>=0&&k<2?1.06:1)?1:2;if(s!==k){at[t]=s;changed=true;}}
   if(!changed)return;let w=0;const o=index.array as Uint16Array;for(let t=0;t<TILES;t++){const l=b.lists[t][at[t]];o.set(l,w);w+=l.length;}b.geo.setDrawRange(0,w);index.clearUpdateRanges();index.addUpdateRange(0,w);index.needsUpdate=true;},
  dispose(){group.removeFromParent();sheet.dispose();b.geo.dispose();for(const m of mats)m.dispose();}};}
