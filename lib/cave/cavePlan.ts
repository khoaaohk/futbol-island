// THE SEA CAVE'S PLAN (Jan 1 2027): where its floor, roof and walls are, as plain sums: walking, swimming, the camera, the meshes and the tests all ask here. Pure: no three.js, no clock, nothing made per call.
// Island metres, x east, z south; heights are w = metres over the water line (island y = w - .43 = local y under water).
//
// WET: points with a floor, a roof and a half width, joined by ways; between two points all three run softly. Where ways meet the widest counts: the smallest q for the walls, the highest roof, the lowest floor.
// DRY: the throat behind the arch (u along the cliff, v into the rock), the hall (an oval) with the pool in it, and the sand ledge of the Dressing Room (L).
import type {CaveNode,CavePlan,NodeId,Zone} from './types';
import {archTop,hallDome,HALF,hallQ,PILLARS,poolInset,poolToward,poolWiden,throatTop,throatU,widen} from './shape';
export {archTop,HALL,hallQ,poolRadius,SIDE,throatTop,throatU} from './shape';
const N=(id:NodeId,x:number,z:number,floor:number,roof:number,half:number):CaveNode=>({id,x,z,floor,roof,half});
const nodes:Record<NodeId,CaveNode>={
 P:N('P',-428,-226,-7.5,0,6),T1:N('T1',-420,-213,-9.5,-4.6,3),A:N('A',-407,-200,-13,-3.6,13),T2:N('T2',-396,-182,-11.5,-6,3),B:N('B',-384,-165,-17,-4.6,13),T3:N('T3',-368,-171,-13,-7.5,3),C:N('C',-351,-184,-12,-5,11),
 T4:N('T4',-359,-203,-11,-6,3),D:N('D',-375,-216,-12,-4.8,10),T5:N('T5',-391,-229,-9.5,-4.4,3),G:N('G',-402,-238,-8.5,-3.2,4),E:N('E',-407.6,-246.6,-6.4,-2.1,3),O:N('O',-402.5,-254,-7.6,0,4),
 L1:N('L1',-412,-187,-7,-2.4,2.8),L:N('L',-416,-178,-4,4.6,5.5),S:N('S',-384,-148,-13,-7,5),K:N('K',-414,-237,-7.5,-3.6,2.2)};
const main:readonly NodeId[]=['P','T1','A','T2','B','T3','C','T4','D','T5','G','E','O'];
const edges:readonly (readonly [NodeId,NodeId])[]=[...main.slice(1).map((b,i)=>[main[i],b] as const),['A','L1'],['L1','L'],['B','S'],['P','K'],['K','G']];
const OPEN=99,{P,L,E,O}=nodes;
type Edge={a:CaveNode;b:CaveNode;dx:number;dz:number;len:number};
const E1:readonly Edge[]=edges.map(([p,q])=>{const a=nodes[p],b=nodes[q],dx=b.x-a.x,dz=b.z-a.z;return {a,b,dx,dz,len:Math.hypot(dx,dz)};});
const soft=(t:number)=>{t=t<0?0:t>1?1:t;return t*t*(3-2*t);};
const X0=-445,X1=-337,Z0=-262,Z1=-140;
const box=(x:number,z:number)=>x>X0&&x<X1&&z>Z0&&z<Z1;
/** The exit: metres out to sea from the mouth in the cliff (below 0 = still in the rock). */
const OL=Math.hypot(O.x-E.x,O.z-E.z),OX=(O.x-E.x)/OL,OZ=(O.z-E.z)/OL;
export const pastMouth=(x:number,z:number)=>(x-E.x)*OX+(z-E.z)*OZ;
/** From here on outwards it is the sea's: no roof, no wall of ours. */
const SEA=1.2;const atSea=(x:number,z:number)=>{const u=pastMouth(x,z);return u>SEA&&Math.abs((x-E.x)*OZ-(z-E.z)*OX)<14&&u<16;};
/** A way's half width at (x, z): the plan's, wider where the rock is eaten out (shape.ts). */const wide=(x:number,z:number)=>{const p=poolWiden(x,z,P.half);return p===0?widen(x,z):p;};
/** 0 .. at a pillar's skin 1 and over: as q. */const pillar=(x:number,z:number)=>{let m=0;for(let i=0;i<PILLARS.length;i++){const b=PILLARS[i],X=x-b[0],Z=z-b[1],d=X*X+Z*Z;if(d<16){const k=1+(b[2]-Math.sqrt(d))*.5;if(k>m)m=k;}}return m;};
// Asked some thousand times a picture, so nothing is made in here: no Math.hypot (it makes a list of its numbers at every call), and the inner sums hand their numbers on in one row (a number that is returned or passed on is a thing of its own, too).
const far2=(a:number,b:number)=>Math.sqrt(a*a+b*b);
/** in: 0 x, 1 z; out: 2 floor, 3 roof (level); 4 q, 5 how far along its way 0..1, 6 metres from its middle, 7 its half width there (seek) */const R=new Float64Array(8);
/** The nearest of the ways to a place (the one it lies deepest in); -1 = far from all. */
function seek():number{const x=R[0],z=R[1];R[4]=9;let w=-1;if(!box(x,z))return w;const more=wide(x,z);for(let i=0;i<E1.length;i++){const e=E1[i];let t=((x-e.a.x)*e.dx+(z-e.a.z)*e.dz)/(e.len*e.len);t=t<0?0:t>1?1:t;const d=far2(x-e.a.x-e.dx*t,z-e.a.z-e.dz*t),half=e.a.half+(e.b.half-e.a.half)*(t*t*(3-2*t))+more,q=d/half;if(q<R[4]){w=i;R[4]=q;R[5]=t;R[6]=d;R[7]=half;}}return w;}
const place=(e:Edge,x:number,z:number)=>{const t=((x-e.a.x)*e.dx+(z-e.a.z)*e.dz)/(e.len*e.len);return t<0?0:t>1?1:t;};
const q=(x:number,z:number)=>{R[0]=x;R[1]=z;seek();const p=pillar(x,z);return p>R[4]?p:R[4];};
/** The Dressing Room's sand: from its water (north) up to the dry ledge. */
const LEDGE=.9,LZ=-178,RAMP=3.2;const ledge=(z:number)=>L.floor+(LEDGE-L.floor)*soft((z-LZ+RAMP)/RAMP);
/** Where that slope comes out of the water. */
export const LEDGE_SHORE=(()=>{let a=LZ-RAMP,b=LZ;for(let i=0;i<40;i++){const m=(a+b)/2;if(ledge(m)<0)a=m;else b=m;}return a;})();
const nearL=(x:number,z:number)=>far2(x-L.x,z-L.z);
/** what: 1 floor, 2 roof, 3 both. NaN outside. */
function level(what:number){const x=R[0],z=R[1],f0=(what&1)>0;let roof=(what&2)>0,f=NaN,r=NaN,in_=9;R[2]=NaN;R[3]=NaN;R[4]=9;if(!box(x,z))return;if(roof&&(far2(x-P.x,z-P.z)<poolToward(x,z)||nearL(x,z)<L.half||atSea(x,z))){r=OPEN;roof=false;}
 const more=f0||roof?wide(x,z):0,lift=more>0?more*.8:0;if(f0||roof)for(let i=0;i<E1.length;i++){const e=E1[i];let t=((x-e.a.x)*e.dx+(z-e.a.z)*e.dz)/(e.len*e.len);t=t<0?0:t>1?1:t;const s=t*t*(3-2*t),k=far2(x-e.a.x-e.dx*t,z-e.a.z-e.dz*t)/(e.a.half+(e.b.half-e.a.half)*s+more);if(k<in_)in_=k;if(k>=1)continue;const g=e.a.floor+(e.b.floor-e.a.floor)*s;
  if(f0){const v=g+1.2*k*k*k*k;if(!(f<=v))f=v;}if(roof){const v=g+(e.a.roof+(e.b.roof-e.a.roof)*s+lift-g)*Math.pow(1-Math.pow(k,2.5),.42);if(!(r>=v))r=v;}}
 R[2]=f===f&&z>LZ-RAMP&&nearL(x,z)<L.half?Math.max(f,ledge(z)):f;R[3]=r;R[4]=in_;}
function floorAt(x:number,z:number){R[0]=x;R[1]=z;level(1);return R[2];}
function roofAt(x:number,z:number){R[0]=x;R[1]=z;level(2);return R[3];}
/** Floor and roof in one question, for a ball of r at this height: -1 = no room, 1 = wide open round it, 0 = just room here (ask beside it, too). */
function room(x:number,y:number,z:number,r:number){R[0]=x;R[1]=z;level(3);const a=y-R[2],b=R[3]-y;return !(a>=r&&b>=r)?-1:a>r+.5&&b>r+1&&R[4]<.7?1:0;}
/** Back inside: sideways to the way one is nearest to, then between floor and roof; where it is too low for r, further in. In the open sea before the exit it does nothing: there the sea's own rules hold. */
function hold(p:{x:number;y:number;z:number},r:number){if(atSea(p.x,p.z))return false;let moved=false;for(let i=0;i<PILLARS.length;i++){const b=PILLARS[i],X=p.x-b[0],Z=p.z-b[1],d=far2(X,Z),q=b[2]+r;if(d<q-1e-6){const k=d>1e-4?q/d:0;p.x=b[0]+(k?X*k:q);p.z=b[1]+Z*k;moved=true;}}R[0]=p.x;R[1]=p.z;const w=seek();if(w<0)return moved;const e=E1[w],t=R[5],half=R[7],cx=e.a.x+e.dx*t,cz=e.a.z+e.dz*t;let d=R[6],most=Math.max(half*.25,half-r);
 for(let n=0;n<14;n++){if(d>most){const k=most/(d||1);p.x=cx+(p.x-cx)*k;p.z=cz+(p.z-cz)*k;d=most;moved=true;}R[0]=p.x;R[1]=p.z;level(3);const f=R[2],c=R[3];
  if(f===f&&c-f>=2*r||d<.05){const lo=f+r,hi=c-r,y=lo>hi?(f+c)/2:p.y<lo?lo:p.y>hi?hi:p.y;if(y!==p.y){p.y=y;moved=true;}return moved;}most=d*.88;}
 return moved;}
/** (the walls are wider here than there: where one was moved to, one is asked again) */function keepIn(p:{x:number;y:number;z:number},r:number){if(!hold(p,r))return false;for(let n=0;n<6;n++){const x=p.x,y=p.y,z=p.z;if(!hold(p,r)||Math.abs(p.x-x)+Math.abs(p.y-y)+Math.abs(p.z-z)<.002)break;}return true;}

// ------------------------------------------------------------------------------------------------ the dry part
/** The arch: its middle on the wall, a along the cliff, i into the rock. */
const AL=Math.hypot(.93,.366),arch={x:-437.5,z:-202.7,ax:.93/AL,az:.366/AL,ix:.366/AL,iz:-.93/AL,half:HALF,high:8} as const;
/** The throat: from before the wall to where the hall's roof is as high as its own. */
export const THROAT={from:-1.5,to:13,ground:.9} as const;
export const archU=(x:number,z:number)=>(x-arch.x)*arch.ax+(z-arch.z)*arch.az;
export const archV=(x:number,z:number)=>(x-arch.x)*arch.ix+(z-arch.z)*arch.iz;
/** Where the cave's floor comes up out of the beach's sand (v = THROAT.from): the sand is higher toward the stairs. */
export const frontGround=(u:number)=>Math.max(.33,.73+.075*u);
/** Metres from the pool's rim, outward. */const poolD=(x:number,z:number)=>-poolInset(x,z);
const inThroat=(x:number,z:number)=>{const v=archV(x,z);return v>=THROAT.from&&v<=THROAT.to&&Math.abs(throatU(archU(x,z),v))<arch.half;};
function zone(x:number,z:number):Zone{if(!box(x,z))return null;if(poolD(x,z)<0)return 'pool';if(hallQ(x,z)<1)return 'hall';if(inThroat(x,z))return 'throat';return nearL(x,z)<L.half?z>LEDGE_SHORE?'ledge':'water':null;}
/** The ground one stands on; over the pool and L's water the bottom. NaN where there is none. */
function ground(x:number,z:number){const k=zone(x,z);if(!k)return NaN;if(k==='pool'||k==='water'||k==='ledge')return floorAt(x,z);const hall=.15+.85*soft(Math.max(0,poolD(x,z))/6);const v=archV(x,z);if(k==='throat'&&v<4){const f=frontGround(archU(x,z));return f+(THROAT.ground-f)*soft((v-THROAT.from)/5.5);}return THROAT.ground+(hall-THROAT.ground)*soft((v-8)/5);}
function hallRoof(x:number,z:number){const k=zone(x,z);if(!k)return NaN;if(k==='ledge'||k==='water')return L.roof*Math.pow(Math.max(0,1-Math.pow(nearL(x,z)/L.half,2.5)),.42);
 const dome=hallDome(x,z),a=inThroat(x,z)?throatTop(archU(x,z),archV(x,z)):NaN;return dome===dome?a===a?Math.max(dome,a):dome:a;}
function inset(x:number,z:number){if(!box(x,z))return 0;const d=poolInset(x,z);if(d>0)return d;const l=nearL(x,z);return l<L.half&&z<LEDGE_SHORE?Math.min(L.half-l,LEDGE_SHORE-z):0;}

// ------------------------------------------------------------------------------------------------ the way through
const mainE=main.slice(1).map((_,i)=>E1[i]),run=[0];for(const e of mainE)run.push(run[run.length-1]+e.len);
/** Metres of the whole main way. */
export const WAY_LENGTH=run[run.length-1];
function along(x:number,z:number){let best=1e9,s=0;for(let i=0;i<mainE.length;i++){const e=mainE[i],t=place(e,x,z),d=(x-e.a.x-e.dx*t)**2+(z-e.a.z-e.dz*t)**2;if(d<best){best=d;s=run[i]+e.len*t;}}return s/WAY_LENGTH;}
function at(t:number){const s=Math.max(0,Math.min(1,t))*WAY_LENGTH;let i=0;while(i<mainE.length-1&&run[i+1]<s)i++;const e=mainE[i],k=(s-run[i])/e.len,m=soft(k);return {x:e.a.x+e.dx*k,z:e.a.z+e.dz*k,y:(e.a.floor+(e.b.floor-e.a.floor)*m+Math.min(0,e.a.roof)+(Math.min(0,e.b.roof)-Math.min(0,e.a.roof))*m)/2};}
type Out='P'|'L'|'E';const OUTS:readonly Out[]=['P','L','E'],far=Object.fromEntries(OUTS.map(o=>{const d=Object.fromEntries(Object.keys(nodes).map(k=>[k,1e9])) as Record<NodeId,number>;d[o]=0;for(let n=0;n<17;n++)for(const e of E1){d[e.a.id]=Math.min(d[e.a.id],d[e.b.id]+e.len);d[e.b.id]=Math.min(d[e.b.id],d[e.a.id]+e.len);}return [o,d];})) as Record<Out,Record<NodeId,number>>;
/** Along the ways to the nearest opening; the aim is a little ahead on the way, so that one is led back to its middle too. */
function wayOut(x:number,z:number){R[0]=x;R[1]=z;const w=seek();if(w<0){const d=Math.hypot(P.x-x,P.z-z)||1;return {x:(P.x-x)/d,z:(P.z-z)/d,to:'P' as Out};}const e=E1[w],t=R[5];let to:Out='P',best=1e9,toB=false;
 for(const o of OUTS){const a=e.len*t+far[o][e.a.id],b=e.len*(1-t)+far[o][e.b.id];if(Math.min(a,b)<best){best=Math.min(a,b);to=o;toB=b<a;}}
 let ax:number,az:number;if(best<.01){/* at the opening itself: E leads on out to sea, the others up */ax=to==='E'?O.x:nodes[to].x;az=to==='E'?O.z:nodes[to].z;}else{let left=Math.min(3.5,best),at:CaveNode=toB?e.b:e.a,s=toB?e.len*(1-t):e.len*t,px=e.a.x+e.dx*t,pz=e.a.z+e.dz*t;
  for(let n=0;n<8;n++){if(left<=s){const k=left/(s||1);px+=(at.x-px)*k;pz+=(at.z-pz)*k;break;}left-=s;px=at.x;pz=at.z;if(at.id===to)break;let next:CaveNode=at,nl=0,low=1e9;for(const g of E1){const o=g.a===at?g.b:g.b===at?g.a:null;if(o&&g.len+far[to][o.id]<low){low=g.len+far[to][o.id];next=o;nl=g.len;}}at=next;s=nl;}
  ax=px;az=pz;}
 const d=Math.hypot(ax-x,az-z);return d<1e-6?{x:0,z:0,to}:{x:(ax-x)/d,z:(az-z)/d,to};}
/** Air comes out of the floor here. */
const springs=[{x:-407,z:-194},{x:-384,z:-158},{x:-351,z:-190},{x:-375,z:-210},{x:-384,z:-148}] as const;
export const PLAN:CavePlan={nodes,edges,main,q,floorAt,roofAt,room,keepIn,zone,ground,hallRoof,inset,along,at,wayOut,arch,springs};
