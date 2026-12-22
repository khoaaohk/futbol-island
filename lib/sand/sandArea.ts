/**
 * SAND-9 (Dec 21 2026, `lag_sand`, `&sand_engine=2`): which sand is on the screen. PURE (tests/sand-engine.cjs). Owner: "should be able to
 * build anywhere on the screen where there is sand". So the simulated rectangle is the sand that this screen can show in any of the four
 * views, and the camera is kept from showing sand beyond it (fitPose). Plot metres, as everywhere (x along the shore, z inland).
 */
import {sandCamera,type SandPose} from './sandCamera';
import {sandGround,BAR_Z,BAR_HALF} from './sandPhysicsCore';
import type {SandBounds,SandObstacle} from './sandEngine';
import {spotToWorld,sandSpot,type SandSpot} from './sandSpots';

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
/** SAND-16 (owner: "for the mobile view, only focus on the sand castle part"; sand top left, sea lower right, waves from the right, as in his
 * reference): a phone held upright, each beach its own four: 1 from the sea side like the desktop's, 2 its mirror, 3 from above, 4 from the land,
 * the sea across the top. Each shows the whole castle clear of the buttons and a good quarter of sea (tests/sand-spots.cjs), on no more sand than
 * the old shared four. Found by _recovery-nov20/sand16/solve.cjs: run it again when a beach's castle or coast changes. */
export const PHONE_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[V(2.36,1.06,.95,11.2,5.72),V(-2.36,1.06,.94,4.88,5.9),V(0,1.25,.91,8,7.6),V(.55,1.02,1.05,7.5,8.4)],
 'north-east':[V(2.36,1.06,.89,10.97,5.4),V(-2.36,.98,.95,4.3,4.25),V(0,1.25,1.02,8,7.2),V(.52,1.02,1.07,7.5,7.4)],
 'palm-coast':[V(2.36,.98,.96,11.85,3.8),V(-2.36,1.06,.99,5.58,4.51),V(0,1.25,1.26,8,7.26),V(.62,1.02,1.1,8.2,6.6)],
 'south-east':[V(2.36,1.06,.9,10.67,5.25),V(-2.36,1.06,.9,5.33,5.25),V(0,1.25,.93,8,7.25),V(.5,1.02,.89,7.48,7.48)],
 'coral-cay':[V(2.36,1.06,.87,10.3,5.6),V(-2.36,.98,.95,4.46,4.23),V(0,1.25,.91,8.3,7.4),V(.58,1.02,1.02,7.26,7.2)],
 'summit':[V(2.36,.98,.89,11.2,4.28),V(-2.36,.98,.85,5.2,4.9),V(0,1.25,.94,7.83,7.2),V(.66,1.02,.99,7.56,6.9)],
 'pond-beach':[V(2.36,1.06,1.01,11.35,4.25),V(-2.36,1.06,1.03,4.84,3.95),V(0,1.25,.95,8,7.44),V(.5,1.02,1.02,7.37,7.17)],
 'sandbar':[V(2.28,1.06,.96,11,7.33),V(-2.28,1.06,.96,5.08,7.42),V(0,1.25,.88,8,9.59),V(.7,1.02,1.01,8.89,11.05)],
};
/** ... and held sideways: the same four; its picture is low and wide, the buttons take a third of it (sand16/solvel.cjs). */
export const SIDE_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[V(2.05,.95,1.11,8.45,6.47),V(-2.05,.95,1.13,7.52,6.26),V(0,1.2,1.58,8,8.02),V(.55,.9,1.37,11.1,7.52)],
 'north-east':[V(2.05,.95,1.18,9.3,5.62),V(-2.05,.95,1.15,6.65,5.94),V(0,1.2,1.59,8,7.89),V(.68,.9,1.38,11,7.05)],
 'palm-coast':[V(2.3,.95,1.22,8.4,4.27),V(-2.3,.95,1.24,7.62,4.14),V(0,1.2,1.51,8.3,7.8),V(.62,.9,1.35,10.78,5.89)],
 'south-east':[V(2.05,.95,1.14,9.4,5.1),V(-2.05,.95,1.1,6.7,5.4),V(0,1.2,1.49,8,7.82),V(.5,.8,1.17,10.17,6.94)],
 'coral-cay':[V(2.05,.95,.99,8.75,5.51),V(-2.15,.95,.96,7.6,5.85),V(0,1.2,1.6,8,7.52),V(.58,.9,1.25,9.52,7.2)],
 'summit':[V(2.05,.95,1.12,8.6,5.6),V(-2.05,.95,1.12,7.5,5.5),V(0,1.2,1.59,8,7.65),V(.66,.9,1.34,10.5,6.3)],
 'pond-beach':[V(2.05,1,1.1,7.7,5.55),V(-2.05,1,1.1,8.25,5.55),V(0,1.2,1.6,8,7.59),V(.5,.9,1.39,11.35,6.07)],
 'sandbar':[V(2.15,.95,1.31,8.7,7.42),V(-2.15,.95,1.25,7.63,8.1),V(0,1.2,1.55,8,9.6),V(.8,.9,1.31,9.9,9.6)],
};
/** Wide screens share PHYS_VIEWS but for a beach whose castle would leave the picture there: pond-beach's back line stood over the top edge; at coral-cay the corals lay just outside. */
const WIDE_VIEWS:Record<string,readonly SandPose[]>={'coral-cay':[V(2.15,.95,1.26,9.5,6.05),V(-2.15,.95,1.26,6.5,6.05),...PHYS_VIEWS.wide.slice(2)],'pond-beach':[V(2.1,1,1.24,8,5.6),V(-2.1,1,1.24,8,5.6),...PHYS_VIEWS.wide.slice(2)]};
/** `id` = the beach (its own phone views), `touch` = a finger, not a mouse. */
export const viewsAt=(aspect:number,bar=false,id='',touch=false)=>aspect<1?PHONE_VIEWS[id]??(bar?BAR_VIEWS:PHYS_VIEWS).tall:touch&&SIDE_VIEWS[id]||WIDE_VIEWS[id]||(bar?BAR_VIEWS:PHYS_VIEWS).wide;
/** Sand starts here (m from the plot's zero line): below it is sea. The sea edge of the simulation; the widest it may get along the shore. */
export const SHORE_Z=2,SEA_EDGE=-2,X_MIN=-7,X_MAX=23;
/** The corners of the sand a pose shows (the picture's outline on the beach, cut at the shoreline): x, z pairs. */
export function sandSeen(p:SandPose,aspect:number,bar=false,low=SHORE_Z):[number,number][]{const e:number[]=[],fov=sandCamera(p,aspect,e),half=Math.tan(fov*Math.PI/360),F=[e[3]-e[0],e[4]-e[1],e[5]-e[2]],L=Math.hypot(F[0],F[1],F[2]);for(let i=0;i<3;i++)F[i]/=L;
 const l=Math.hypot(F[0],F[2]),R=[-F[2]/l,0,F[0]/l],U=[R[1]*F[2]-R[2]*F[1],R[2]*F[0]-R[0]*F[2],R[0]*F[1]-R[1]*F[0]],q:[number,number][]=[];
 for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const d=[0,1,2].map(i=>F[i]+R[i]*a*half*aspect+U[i]*b*half),y=sandGround(8,12),t=Math.min(300,d[1]<-1e-3?(y-e[1])/d[1]:300);q.push([e[0]+d[0]*t,e[2]+d[2]*t]);}
 const out:[number,number][]=[];for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];if(a[1]>=low)out.push(a);if((a[1]>=low)!==(b[1]>=low)){const k=(low-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*k,low]);}}
 if(!bar)return out;/* SAND-13: ... and at the other sea */const T=BAR_Z+BAR_HALF+.8,cut:[number,number][]=[];for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];if(a[1]<=T)cut.push(a);if((a[1]<=T)!==(b[1]<=T)){const k=(T-a[1])/(b[1]-a[1]);cut.push([a[0]+(b[0]-a[0])*k,T]);}}return cut;}
/** The rectangle to simulate: all the sand the four views show, as far inland as this spot's beach goes. */
export function areaFor(aspect:number,back:number,look=0,bar=false,id='',touch=false):SandBounds{/* SAND-16: a coast that bulges out shows its wet sand further down: the plot's end lay in the picture at palm-coast */let a=2,b=14,d=13;const cut=SHORE_Z+.45*Math.min(0,...(id&&sandSpot(id)?.shore?.lobes||[]).map(l=>l[0]));for(const p of viewsAt(aspect,bar,id,touch))for(const [x,z] of sandSeen(p,aspect,bar,cut)){a=Math.min(a,x);b=Math.max(b,x);d=Math.max(d,z);}
 // the views are each other's mirror: so is the plot (the pair 1 and 2 needs it anyway)
 const h=Math.min(8-X_MIN,Math.max(8-a,b-8)+.6),z1=bar?BAR_BACK:Math.min(back,d+.6);return {x0:8-h,z0:SEA_EDGE,w:h*2,d:z1-SEA_EDGE,look,...(cut<SHORE_Z?{cut}:{}),...(bar?{bar}:{})};}
/** How far a pose looks past the simulated sand (m; 0 = not at all). `out` = by how much on each side: left, right, back. */
export function overlook(p:SandPose,aspect:number,area:SandBounds,out:number[]=[0,0,0]):number{const m=.35;out[0]=out[1]=out[2]=0;for(const [x,z] of sandSeen(p,aspect,area.bar,area.cut)){out[0]=Math.max(out[0],area.x0+m-x);out[1]=Math.max(out[1],x-(area.x0+area.w-m));out[2]=Math.max(out[2],z-(area.z0+area.d+(area.look||-m)));}return Math.max(out[0],out[1],out[2]);}
/** Bring a camera back until only simulated sand is in the picture: slide first, then nearer. Changes `p`. */
export function fitPose(p:SandPose,aspect:number,area:SandBounds){const o=[0,0,0];for(let i=0;i<70&&overlook(p,aspect,area,o)>.01;i++){
  if(i%3!==2){p.tx=Math.max(3.5,Math.min(12.5,p.tx+(o[0]-o[1])*.6));p.tz=Math.max(4.2,p.tz-o[2]*.6);}else p.zoom=Math.max(.4,p.zoom*.97);}}
/** Metres from a plot point to what stands on the island's beach (below 0 = inside it). */
export function obstacleField(spot:SandSpot,list:readonly SandObstacle[],area:SandBounds){const ix=-spot.sx,iz=-spot.sz,ax=iz,az=-ix,mid=spotToWorld(spot,area.x0+area.w/2,area.z0+area.d/2),far=Math.hypot(area.w,area.d)/2+2;
 const near=list.filter(o=>Math.hypot(o.x-mid.x,o.z-mid.z)<far+Math.hypot(o.w,o.d)/2).map(o=>{const r=Math.min(o.cornerRadius??0,o.w/2,o.d/2);return {x:o.x,z:o.z,a:o.w/2-r,b:o.d/2-r,r};});
 return {n:near.length,at(x:number,z:number){let best=99;const u=x-8,v=z-9.5,X=spot.x+ax*u+ix*v,Z=spot.z+az*u+iz*v;for(const o of near){const p=Math.abs(X-o.x)-o.a,q=Math.abs(Z-o.z)-o.b,d=Math.hypot(Math.max(p,0),Math.max(q,0))+Math.min(0,Math.max(p,q))-o.r;if(d<best)best=d;}return best;}};}
