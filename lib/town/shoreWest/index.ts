// THE WEST CLIFFS (?shore=1; owner, Dec 30 2026: "yes build the cliffs"): North Head, the arm with the Crossbar arch, South Head, the Nutmeg islet, stacks, the hidden beach and West Beach.
// Everything the game asks of them. One thing says where the ground is: the drawn triangles (mesh.ts). Heights here are the ones one walks at.
//
// THE ARCH. Under the Crossbar there is water, on it there is grass: at one (x, z) two answers. `level(h)` keeps the height of the one player this page has (Town tells it each step, on foot and in the air),
// and over water the rock is ground only for who is up there (not more than STEP below it). So land, floor, landing, ball and depth all agree without any of them knowing about arches: for a swimmer, an animal
// or a boat there is only sea, for a walker on top only grass. The same rule serves every overhang.
import {bankShare} from '../../under/homeBank';
import {heightField,type Field} from '../shoreHills/field';
import {DROP,westParts} from './mesh';
import {LINES} from './mesh.data';
import {FLOOR} from './floor.data';
import {stairAt} from './stairs';
type P={x:number;z:number};
const pts=(l:readonly number[]):P[]=>{const o:P[]=[];for(let i=0;i<l.length;i+=2)o.push({x:l[i]/10,z:l[i+1]/10});return o;};
type Ring={p:P[];rock:boolean[];x0:number;x1:number;z0:number;z1:number};
const ring=(p:P[],rock='')=>({p,rock:p.map((_,i)=>rock[i]==='1'),x0:Math.min(...p.map(q=>q.x)),x1:Math.max(...p.map(q=>q.x)),z0:Math.min(...p.map(q=>q.z)),z1:Math.max(...p.map(q=>q.z))});
/** The new land at the water line, its beaches, its green, the main island's water line there. */
export const LAND:readonly Ring[]=LINES.LAND.map(r=>ring(pts(r.p),r.rock)),SAND:readonly Ring[]=LINES.SAND.map(r=>ring(pts(r))),GREEN=LINES.GREEN.map(pts),COAST=pts(LINES.COAST);
export const WEST_BOX={minX:-512,maxX:-350,minZ:-272,maxZ:146} as const;
const inBox=(x:number,z:number)=>x>WEST_BOX.minX&&x<WEST_BOX.maxX&&z>WEST_BOX.minZ&&z<WEST_BOX.maxZ;
const within=(r:Ring,x:number,z:number)=>{if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)return false;let c=false;const p=r.p;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)c=!c;}return c;};
/** Metres to a line (squared inside), with the side it is nearest to; rings further off than `best` are passed over. */
function near(rings:readonly Ring[],x:number,z:number,best=1e9){let d=best*best,rock=false;for(const r of rings){const bx=Math.max(r.x0-x,0,x-r.x1),bz=Math.max(r.z0-z,0,z-r.z1);if(bx*bx+bz*bz>=d)continue;const p=r.p;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1))),q=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;if(q<d){d=q;rock=r.rock[i]&&r.rock[j];}}}return {d:Math.sqrt(d),rock};}
export const onNewLand=(x:number,z:number)=>inBox(x,z)&&LAND.some(r=>within(r,x,z));
export const newLandDistance=(x:number,z:number)=>onNewLand(x,z)?0:near(LAND,x,z).d;
/** Metres to the new beaches; the rock goes straight down into today's sea, so depth and floor follow the sand alone. */
export const sandDistance=(x:number,z:number,d=1e9)=>SAND.some(r=>within(r,x,z))?0:near(SAND,x,z,d).d;

// ------------------------------------------------------------------------------------------------ heights
/** Where a walk begins: West Beach, the two ways up, the hidden beach, the islet's top. What cannot be walked to from there is a ledge: nobody stands on it. */
export const STARTS:readonly P[]=[{x:-424,z:-60},{x:-430,z:-20},{x:-414,z:-125.5},{x:-400,z:131},{x:-437,z:-195},{x:-476,z:94}];
export const LOOKOUTS={north:{x:-430,z:-231},crossbar:{x:-461.5,z:-66},south:{x:-430.5,z:103}} as const;
const STEP=.5;let walk:Field|null=null,all:Field[]|null=null,under:{x0:number;z0:number;nx:number;h:Float32Array}|null=null;
const shells=()=>westParts().map(p=>({pos:p.pos,index:p.index}));
const field=():Field=>walk??=(()=>{const f=westParts().map((p,i)=>heightField(p,{step:STEP,standable:.5,climb:1.3,from:STARTS.filter(q=>(q.z<-10)===(i===0))}));
 return {box:{minX:WEST_BOX.minX,maxX:WEST_BOX.maxX,minZ:WEST_BOX.minZ,maxZ:WEST_BOX.maxZ},at(x,z){const a=f[0].at(x,z),b=f[1].at(x,z);return (a===a?b===b?Math.max(a,b):a:b)+DROP;}};})();
/** The highest rock or grass over a place, stood on or not; NaN beside it. */
export function topAt(x:number,z:number){if(!inBox(x,z))return NaN;all??=shells().map(s=>heightField(s,{step:STEP,standable:0,climb:99}));let t=NaN;for(const f of all){const v=f.at(x,z);if(v===v&&!(t>=v))t=v;}return t+DROP;}
/** The Crossbar's underside (the lowest face that looks down) near the arch; NaN elsewhere. */
export function ceilingAt(x:number,z:number){const X0=-480,Z0=-92,N=64;if(x<X0||x>X0+N*STEP||z<Z0||z>Z0+N*2*STEP)return NaN;
 under??=(()=>{const h=new Float32Array(N*N*2).fill(NaN);for(const {pos:P,index:I} of shells())for(let t=0;t<I.length;t+=3){const [a,b,c]=[I[t]*3,I[t+1]*3,I[t+2]*3],ax=P[a],az=P[a+2],ar=(P[b]-ax)*(P[c+2]-az)-(P[b+2]-az)*(P[c]-ax);if(ar<=1e-6||ax<X0-9||ax>X0+N*STEP+9||az<Z0-9||az>Z0+N+9)continue;/* looks down */
   for(let j=Math.max(0,Math.ceil((Math.min(az,P[b+2],P[c+2])-Z0)/STEP));j<=Math.min(N*2-1,(Math.max(az,P[b+2],P[c+2])-Z0)/STEP);j++)for(let i=Math.max(0,Math.ceil((Math.min(ax,P[b],P[c])-X0)/STEP));i<=Math.min(N-1,(Math.max(ax,P[b],P[c])-X0)/STEP);i++){const x=X0+i*STEP,z=Z0+j*STEP,u=((x-ax)*(P[c+2]-az)-(z-az)*(P[c]-ax))/ar,v=((P[b]-ax)*(z-az)-(P[b+2]-az)*(x-ax))/ar;if(u<0||v<0||u+v>1)continue;const y=P[a+1]+(P[b+1]-P[a+1])*u+(P[c+1]-P[a+1])*v,k=j*N+i;if(!(h[k]<=y))h[k]=y;}}
  return {x0:X0,z0:Z0,nx:N,h};})();const i=Math.min(N-1,Math.round((x-X0)/STEP)),j=Math.min(N*2-1,Math.round((z-Z0)/STEP));return under.h[j*N+i]+DROP;}
/** How far under the rock's top one may be and still count as up there (a step, a fall that is nearly over). */
const STEP_BELOW=3.2;
let high=0;
/** The player's height, told each step (join.ts). */
export const level=(h:number)=>{high=h;};
/** Ground over open water (the arch, an overhang) is there only for who is on it or over it. */
/** The wooden stairs out of the hidden beach (stairs.ts) are there for who is on them, over them or before their low end; who walks far below them walks on the sand. Two metres: a side one cannot step up is a wall, not a way through. */
const steps=(x:number,z:number)=>{const s=stairAt(x,z);return s===s&&high>=s-2?s:NaN;};
const overSea=(x:number,z:number,h:number)=>h>2.5&&high<h-STEP_BELOW&&!onNewLand(x,z);
/** What the cliffs add to the flat ground at (x, z): THE height: walkers, wheels, ball, camera, landing. */
export function westGround(x:number,z:number){if(!inBox(x,z))return 0;const s=steps(x,z);if(s===s)return s;const h=field().at(x,z);return !(h>0)||overSea(x,z,h)?0:h;}
/** The same for another body than the player (the ball), by its OWN height `h`: the player may stand on the arch while the ball floats under it. undefined where there is only one answer. */
export function groundFor(x:number,z:number,h:number){if(!inBox(x,z))return undefined;const old=high;high=h;const g=westGround(x,z);high=old;return g;}
/** Where a plant's foot stands (as drawn), whoever asks: the arch's grass too. Beside the cliffs the flat beach. */
export function grassAt(x:number,z:number){const h=inBox(x,z)?field().at(x,z):0;return (h>0?h:0)-DROP;}
/** Dry ground one can stand on. */
export function stands(x:number,z:number){if(!inBox(x,z))return false;if(steps(x,z)>0)return true;const h=field().at(x,z);return h>-.12&&!overSea(x,z,h)&&(h>2.5||onNewLand(x,z));}
export const REGION={id:'west-cliffs'/* not 'west': the stadium's terrace has that name, and a second region of one name is dropped */,spec:{id:'west-cliffs',box:{...WEST_BOX},depth:()=>0,profile:()=>0},ground:westGround,slope:(x:number,z:number)=>Math.hypot(westGround(x+1,z)-westGround(x-1,z),westGround(x,z+1)-westGround(x,z-1))/2,peak:()=>22.6,padLevel:()=>0};
/** As land (landableDecks.ts); floating: the depth of the water beside it comes from `shelfLand`. */
export const deck=()=>{const B=WEST_BOX;return {id:'west-cliffs',x:(B.minX+B.maxX)/2,z:(B.minZ+B.maxZ)/2,w:B.maxX-B.minX,d:B.maxZ-B.minZ,yaw:0,height:0,floating:true,contains:stands,distance:newLandDistance,heightAt:westGround};};
/** Metres to the shore for the depth of the water, from today's `d`. */
export const shelfLand=(x:number,z:number,d:number)=>inBox(x,z)?stands(x,z)?0:Math.min(d,sandDistance(x,z,d)):d;
/** The sea floor's distance to the shore, and how much of its depth is left close to a rock's foot (0 at the rock, 1 from FOOT m): see floorShare. */
const FOOT=9;
/** (A beach's slope reaches some thirty metres out; from there on the floor is today's.) */
export const floorDistance=(x:number,z:number,v:number)=>{if(!nearBox(x,z))return v;const s=sandDistance(x,z,v+1),o=Math.max(0,s-12);return Math.min(v,s+.12*o*o);};
/** Where the sea floor is a new one (scripts/bake-under.cjs, FI_COVE=west); outside it every piece keeps the shipped floor. */
export const floorLimit=(x:number,z:number)=>bankShare(x,z)>0/* the bank under the house on stilts */||nearBox(x,z)&&(newLandDistance(x,z)<FOOT+2||sandDistance(x,z)<34||onNewLand(x,z));
export const floorSteps=(i:number,j:number):number|undefined=>FLOOR[i+'_'+j];
const nearBox=(x:number,z:number)=>x>WEST_BOX.minX-30&&x<WEST_BOX.maxX&&z>WEST_BOX.minZ-30&&z<WEST_BOX.maxZ+30;
const ease=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
/** The rock goes on under water (lib/under/westWall.ts): at its foot the floor lies as an apron of half the depth, further out as before, and behind the wall it rises, out of sight, to the top. Beside a beach there is none of it. */
export const floorShare=(x:number,z:number)=>{if(!nearBox(x,z))return 1;const n=near(LAND,x,z,FOOT);if(onNewLand(x,z))return .5*(1-ease((n.d-1.6)/3));if(n.d>=FOOT)return 1;const s=.5+.5*ease(n.d/FOOT);return 1+(s-1)*ease(sandDistance(x,z,8)/7);};
/** Under water: out of the rock, r metres clear of it (writes p, island metres). The arch, the channel and the gaps between the stacks are open. */
export function clearRock(p:P,r:number){if(!nearBox(p.x,p.z))return false;const inside=onNewLand(p.x,p.z);let d=inside?1e9:r*r,qx=0,qz=0,hit=false,rock=false;for(const l of LAND){if(p.x<l.x0-r||p.x>l.x1+r||p.z<l.z0-r||p.z>l.z1+r)continue;for(let i=0,j=l.p.length-1;i<l.p.length;j=i++){const a=l.p[j],b=l.p[i],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))),x=a.x+t*dx,z=a.z+t*dz,q=(p.x-x)**2+(p.z-z)**2;if(q<d){d=q;qx=x;qz=z;hit=true;rock=l.rock[i];}}}
 if(!hit||!rock)return false;const e=Math.sqrt(d);if(e<1e-4)return false;const k=(inside?-r:r)/e;p.x=qx+(p.x-qx)*k;p.z=qz+(p.z-qz)*k;
 /* in a crack narrower than oneself one wall would push into the other: out to the nearest open water */if(newLandDistance(p.x,p.z)<r*.45)for(let t=.5;t<6;t+=.5)for(let a=0;a<16;a++){const x=p.x+Math.cos(a*Math.PI/8)*t,z=p.z+Math.sin(a*Math.PI/8)*t;if(!onNewLand(x,z)&&newLandDistance(x,z)>=r){p.x=x;p.z=z;return true;}}return true;}

// ------------------------------------------------------------------------------------------------ rock
const inRock=(x:number,z:number)=>onNewLand(x,z)&&!stands(x,z);
/** Metres to a rock's foot, 0 inside it, 99 where a beach is nearer. */
export const rockDistance=(x:number,z:number,d=4)=>{if(!nearBox(x,z)||sandDistance(x,z,3)<2.5)return 99;const n=near(LAND,x,z,d);return onNewLand(x,z)?0:n.rock?n.d:99;};
/** Nobody swims into the rock or climbs it from the water (half a metre in front of it). */
export function swimWallAt(x:number,z:number){if(!inBox(x,z))return false;if(inRock(x,z))return true;const n=near(LAND,x,z,.5);return n.rock&&n.d<.5&&!(stands(x,z)&&field().at(x,z)<1.2);}
/** Who comes down over a rock face slides off to the nearest open spot. */
export function offRock(p:P,dt:number){if(!inBox(p.x,p.z)||!inRock(p.x,p.z))return false;let best=14,bx=0,bz=0;for(let a=0;a<16;a++){const c=Math.cos(a*Math.PI/8),s=Math.sin(a*Math.PI/8);for(let t=.25;t<best;t+=.25)if(!swimWallAt(p.x+c*t,p.z+s*t)){best=t;bx=c;bz=s;break;}}
 const go=Math.min(best+.3,Math.max(9*dt,.05));p.x+=bx*go;p.z+=bz*go;return true;}
/** Rock in the way of something in the air at height y: under the arch is free. */
export function solidAt(x:number,z:number,y:number){const t=topAt(x,z);if(!(t>y+.25))return false;const c=ceilingAt(x,z);if(c===c&&y<c-.3&&!onNewLand(x,z))return false;/* beside a leaning face: only what is over the sea and lower than the rock's belly */return onNewLand(x,z)||y>Math.max(2,t-6);}
/** Firm turf underfoot. */
export const firm=(x:number,z:number)=>westGround(x,z)>.7;
/** The mesh covers this place: no stones, weed or shells of the flat beach there. */
export const covers=(x:number,z:number)=>inBox(x,z)&&topAt(x,z)===topAt(x,z);
/** The main island's coast with the new one in it (maps). */
export function withWest<Q extends P>(S:readonly Q[]):P[]{const k=(p:P)=>{let b=1e9,o=0;S.forEach((q,i)=>{const d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<b){b=d;o=i;}});return o;},a=k(COAST[0]),d=k(COAST[COAST.length-1]),n=S.length,runs=[1,-1].map(u=>{const o:P[]=[];for(let i=(d+u+n)%n;i!==a;i=(i+u+n)%n)o.push(S[i]);return o;});return [...COAST,...(runs[0].length>runs[1].length?runs[0]:runs[1])];}
export const islands=()=>LAND.filter(r=>r.rock.every(Boolean)).map(r=>r.p);

// ------------------------------------------------------------------------------------------------ the water line
export type FootPoint={/** on the water line, island metres */x:number;z:number;/** out to sea, unit */nx:number;nz:number;/** metres of water STAND_OFF m in front of the stone */depth:number;/** what lies before it: the open sea; other rock within 22 m (the channel, under the arch, between the stacks); the hidden beach's bay; a beach within 6 m */lies:'sea'|'channel'|'hidden'|'beach';/** which closed line it belongs to, and metres along it */body:number;along:number};
const STAND_OFF=2.5,HIDDEN={x:-437,z:-194.5,r:22};
/** The rock's foot all round, a point about every `gap` metres, for what breaks there (waves, spray). Worked out from LAND when asked, nothing to load: keep what comes back. `depth` = lib/under/seaFloor.ts seaDepthAt. */
export function footLine(depth:(x:number,z:number)=>number,gap=2.5):FootPoint[]{const out:FootPoint[]=[];LAND.forEach((l,body)=>{const p=l.p,n=p.length;let area=0;for(let i=0;i<n;i++){const a=p[i],b=p[(i+1)%n];area+=a.x*b.z-b.x*a.z;}const side=area>0?1:-1,len=p.map((a,i)=>Math.hypot(p[(i+1)%n].x-a.x,p[(i+1)%n].z-a.z)),whole=len.reduce((a,b)=>a+b,0),count=Math.max(3,Math.round(whole/gap));
 const at=(s:number)=>{s=((s%whole)+whole)%whole;let i=0;while(i<n-1&&s>len[i])s-=len[i++];const a=p[i],b=p[(i+1)%n],t=s/(len[i]||1);return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,rock:l.rock[(i+1)%n]&&l.rock[i]};};
 for(let k=0;k<count;k++){const along=k*whole/count,q=at(along);if(!q.rock)continue;/* across three metres of the line, so that a corner looks out over both its sides */const a=at(along-1.5),b=at(along+1.5),h=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/h*side,nz=-(b.x-a.x)/h*side,x=q.x+nx*STAND_OFF,z=q.z+nz*STAND_OFF;
  let lies:FootPoint['lies']='sea';if(sandDistance(x,z,8)<6)lies='beach';if(Math.hypot(q.x-HIDDEN.x,q.z-HIDDEN.z)<HIDDEN.r)lies='hidden';else if(lies==='sea')for(let r=3;r<=22&&lies==='sea';r+=1.5)if(onNewLand(q.x+nx*r,q.z+nz*r))lies='channel';
  out.push({x:q.x,z:q.z,nx,nz,depth:onNewLand(x,z)?0:depth(x,z),lies,body,along});}});return out;}
