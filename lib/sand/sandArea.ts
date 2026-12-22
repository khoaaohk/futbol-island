/**
 * SAND-9 (Dec 21 2026, `lag_sand`, `&sand_engine=2`): which sand is on the screen. PURE (tests/sand-engine.cjs). Owner: "should be able to
 * build anywhere on the screen where there is sand". So the simulated rectangle is the sand that this screen can show in any of the four
 * views, and the camera is kept from showing sand beyond it (fitPose). Plot metres, as everywhere (x along the shore, z inland).
 */
import {sandCamera,type SandPose} from './sandCamera';
import {sandGround,BAR_Z,BAR_HALF} from './sandPhysicsCore';
import type {SandBounds,SandObstacle} from './sandEngine';
import {spotToWorld,type SandSpot} from './sandSpots';

const V=(yaw:number,pitch:number,zoom:number,tx:number,tz:number):SandPose=>({yaw,pitch,zoom,tx,tz});
/** The four views of sandCamera.ts, a little steeper and closer: a low camera shows 30 m of beach, more than a phone can simulate. */
export const PHYS_VIEWS:Record<'wide'|'tall',readonly SandPose[]>={
 wide:[V(2.15,.95,1.26,8.8,5.9),V(-2.15,.95,1.26,7.2,5.9),V(Math.PI,1.15,1.35,8,6.8),V(.25,.62,1.15,8,7.4)],
 /* owner, Dec 21: on a phone only the castle */tall:[V(2.35,1.05,.88,9.2,7),V(-2.35,1.05,.88,6.8,7),V(Math.PI,1.2,.9,8,7),V(.35,.8,.95,7.5,7)]};
/** SAND-13: the sandbar's four views: both seas are in every one of them */
export const BAR_VIEWS:Record<'wide'|'tall',readonly SandPose[]>={
 wide:[V(2.2,.86,1.62,8,9.6),V(-2.2,.86,1.62,8,9.6),V(Math.PI,1.2,1.62,8,9.5),V(1.2,.7,1.5,8,9.4)],
 tall:[V(2.35,1.05,1.12,8,9.6),V(-2.35,1.05,1.12,8,9.6),V(Math.PI,1.2,1.15,8,9.5),V(1.35,.85,1.05,8,9.4)]};
/** ... and its depth: the crest in the middle, the same sea on both sides */
export const BAR_BACK=2*BAR_Z+2;
/** SAND-16 (owner: "for the mobile view, only focus on the sand castle part"): a phone held upright, each beach its own four: 1 from the land side,
 * the sea across the top right, the shore from top left to lower right; 2 its mirror; 3 from above; 4 from the sea. Each shows the whole
 * castle clear of the buttons and a good quarter of sea (tests/sand-spots.cjs), on no more sand than the old shared four. Found by
 * _recovery-nov20/sand16/solve.cjs: run it again when a beach's castle or coast changes. */
export const PHONE_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[V(.55,1.02,1.05,7.5,8.4),V(-.55,1.02,1.06,8.5,8.33),V(0,1.25,.91,8,7.6),V(2.35,1.02,.93,11.36,5.68)],
 'north-east':[V(.58,1.02,1.09,7.46,7.4),V(-.58,1.02,.97,8.7,8.05),V(0,1.25,1.02,8,7.2),V(2.35,1.02,.88,11.61,5.7)],
 'palm-coast':[V(.62,1.02,1.1,8.2,6.6),V(-.62,1.02,1.1,7.87,6.53),V(0,1.25,1.26,8,7.26),V(2.35,1.02,.92,11.24,3.72)],
 'south-east':[V(.5,1.02,.89,7.48,7.48),V(-.5,1.02,.88,8.52,7.48),V(0,1.25,.93,8,7.25),V(2.35,1.02,.83,11.48,5.29)],
 'coral-cay':[V(.58,1.02,1.02,7.26,7.2),V(-.58,1.02,.86,8.52,7.55),V(0,1.25,.91,8.3,7.4),V(2.35,1.02,.78,10.98,5.55)],
 'summit':[V(.66,1.02,.99,7.56,6.9),V(-.66,1.02,1.03,8.2,6.9),V(0,1.25,.94,8,7.2),V(2.35,1.02,.9,11.22,4.4)],
 'pond-beach':[V(.5,1.02,1.13,7.47,7.53),V(-.5,1.02,1.1,8.55,7.7),V(0,1.25,.97,8,7.55),V(2.35,1.02,1.03,11.7,4.4)],
 'sandbar':[V(.7,1.02,1.01,8.89,11.05),V(-.7,1.02,1.01,7.17,10.97),V(0,1.25,.88,8,9.59),V(2.35,1.02,.93,11.02,7.01)],
};
/** ... and held sideways: its picture is low and wide, the buttons take a third of it. The same side of the castle as upright, so a turn of the phone
 * does not turn the beach (sand16/solvel.cjs). */
export const SIDE_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[V(.55,.9,1.34,10.7,8.7),V(-.55,.9,1.36,5.1,7.84),V(0,1.2,1.58,8,8.02),V(2.15,1.1,1.23,7.52,6.66)],
 'north-east':[V(.68,.9,1.38,11.08,7.54),V(-.68,.9,1.35,5.35,7.09),V(0,1.2,1.59,8,7.89),V(2.15,1,1.27,8.25,5.08)],
 'palm-coast':[V(.62,1,1.49,11,5.68),V(-.62,1,1.49,5.03,6.37),V(0,1.2,1.51,8.3,7.8),V(2.15,1,1.28,8.33,4.8)],
 'south-east':[V(.5,.9,1.33,10.55,6.79),V(-.5,.9,1.33,5.45,6.73),V(0,1.2,1.49,8,7.82),V(2.15,1,1.15,8.72,5.72)],
 'coral-cay':[V(.58,.8,1.18,10.28,7.69),V(-.58,.9,1.36,5,7.22),V(0,1.2,1.6,8,7.52),V(2.15,1,1.07,7.9,5.1)],
 'summit':[V(.66,.9,1.36,10.8,6.73),V(-.66,.9,1.36,5.25,6.54),V(0,1.2,1.59,8,7.65),V(2.15,1,1.07,7.93,5.1)],
 'pond-beach':[V(.5,.9,1.38,11.25,7.67),V(-.5,.9,1.35,5.25,7.76),V(0,1.2,1.59,8,7.99),V(2.15,1.35,1.19,6,5.1)],
 'sandbar':[V(.8,.9,1.29,9.58,10.2),V(-.8,.9,1.29,6.25,10.2),V(0,1.2,1.55,8,9.6),V(2.15,1,1.47,8,8.1)],
};
/** Wide screens share PHYS_VIEWS but for a beach whose castle would leave the picture there: pond-beach's back line stood over the top edge. */
const WIDE_VIEWS:Record<string,readonly SandPose[]>={'pond-beach':[V(2.15,1.15,1.25,7,4.8),V(-2.15,1.15,1.25,9,4.8),...PHYS_VIEWS.wide.slice(2)]};
/** `id` = the beach (its own phone views), `touch` = a finger, not a mouse. */
export const viewsAt=(aspect:number,bar=false,id='',touch=false)=>aspect<1?PHONE_VIEWS[id]??(bar?BAR_VIEWS:PHYS_VIEWS).tall:touch&&SIDE_VIEWS[id]||WIDE_VIEWS[id]||(bar?BAR_VIEWS:PHYS_VIEWS).wide;
/** Sand starts here (m from the plot's zero line): below it is sea. The sea edge of the simulation; the widest it may get along the shore. */
export const SHORE_Z=2,SEA_EDGE=-2,X_MIN=-7,X_MAX=23;
/** The corners of the sand a pose shows (the picture's outline on the beach, cut at the shoreline): x, z pairs. */
export function sandSeen(p:SandPose,aspect:number,bar=false):[number,number][]{const e:number[]=[],fov=sandCamera(p,aspect,e),half=Math.tan(fov*Math.PI/360),F=[e[3]-e[0],e[4]-e[1],e[5]-e[2]],L=Math.hypot(F[0],F[1],F[2]);for(let i=0;i<3;i++)F[i]/=L;
 const l=Math.hypot(F[0],F[2]),R=[-F[2]/l,0,F[0]/l],U=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]],q:[number,number][]=[];
 for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const d=[0,1,2].map(i=>F[i]+R[i]*a*half*aspect+U[i]*b*half),y=sandGround(8,12),t=Math.min(300,d[1]<-1e-3?(y-e[1])/d[1]:300);q.push([e[0]+d[0]*t,e[2]+d[2]*t]);}
 const out:[number,number][]=[];for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];if(a[1]>=SHORE_Z)out.push(a);if((a[1]>=SHORE_Z)!==(b[1]>=SHORE_Z)){const k=(SHORE_Z-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*k,SHORE_Z]);}}
 if(!bar)return out;/* SAND-13: ... and at the other sea */const T=BAR_Z+BAR_HALF+.8,cut:[number,number][]=[];for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];if(a[1]<=T)cut.push(a);if((a[1]<=T)!==(b[1]<=T)){const k=(T-a[1])/(b[1]-a[1]);cut.push([a[0]+(b[0]-a[0])*k,T]);}}return cut;}
/** The rectangle to simulate: all the sand the four views show, as far inland as this spot's beach goes. */
export function areaFor(aspect:number,back:number,look=0,bar=false,id='',touch=false):SandBounds{let a=2,b=14,d=13;for(const p of viewsAt(aspect,bar,id,touch))for(const [x,z] of sandSeen(p,aspect,bar)){a=Math.min(a,x);b=Math.max(b,x);d=Math.max(d,z);}
 // the views are each other's mirror: so is the plot (the pair 1 and 2 needs it anyway)
 const h=Math.min(8-X_MIN,Math.max(8-a,b-8)+.6),z1=bar?BAR_BACK:Math.min(back,d+.6);return {x0:8-h,z0:SEA_EDGE,w:h*2,d:z1-SEA_EDGE,look,...(bar?{bar}:{})};}
/** How far a pose looks past the simulated sand (m; 0 = not at all). `out` = by how much on each side: left, right, back. */
export function overlook(p:SandPose,aspect:number,area:SandBounds,out:number[]=[0,0,0]):number{const m=.35;out[0]=out[1]=out[2]=0;for(const [x,z] of sandSeen(p,aspect,area.bar)){out[0]=Math.max(out[0],area.x0+m-x);out[1]=Math.max(out[1],x-(area.x0+area.w-m));out[2]=Math.max(out[2],z-(area.z0+area.d+(area.look||-m)));}return Math.max(out[0],out[1],out[2]);}
/** Bring a camera back until only simulated sand is in the picture: slide first, then nearer. Changes `p`. */
export function fitPose(p:SandPose,aspect:number,area:SandBounds){const o=[0,0,0];for(let i=0;i<70&&overlook(p,aspect,area,o)>.01;i++){
  if(i%3!==2){p.tx=Math.max(3.5,Math.min(12.5,p.tx+(o[0]-o[1])*.6));p.tz=Math.max(4.2,p.tz-o[2]*.6);}else p.zoom=Math.max(.4,p.zoom*.97);}}
/** Metres from a plot point to what stands on the island's beach (below 0 = inside it). */
export function obstacleField(spot:SandSpot,list:readonly SandObstacle[],area:SandBounds){const ix=-spot.sx,iz=-spot.sz,ax=iz,az=-ix,mid=spotToWorld(spot,area.x0+area.w/2,area.z0+area.d/2),far=Math.hypot(area.w,area.d)/2+2;
 const near=list.filter(o=>Math.hypot(o.x-mid.x,o.z-mid.z)<far+Math.hypot(o.w,o.d)/2).map(o=>{const r=Math.min(o.cornerRadius??0,o.w/2,o.d/2);return {x:o.x,z:o.z,a:o.w/2-r,b:o.d/2-r,r};});
 return {n:near.length,at(x:number,z:number){let best=99;const u=x-8,v=z-9.5,X=spot.x+ax*u+ix*v,Z=spot.z+az*u+iz*v;for(const o of near){const p=Math.abs(X-o.x)-o.a,q=Math.abs(Z-o.z)-o.b,d=Math.hypot(Math.max(p,0),Math.max(q,0))+Math.min(0,Math.max(p,q))-o.r;if(d<best)best=d;}return best;}};}
