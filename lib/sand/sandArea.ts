/**
 * SAND-9 (Dec 21 2026, `lag_sand`, `&sand_engine=2`): which sand is on the screen. PURE (tests/sand-engine.cjs). Owner: "should be able to
 * build anywhere on the screen where there is sand". So the simulated rectangle is the sand that this screen can show in any of the four
 * views, and the camera is kept from showing sand beyond it (fitPose). Plot metres, as everywhere (x along the shore, z inland).
 */
import {sandCamera,type SandPose} from './sandCamera';
import {goalHome} from './sandSim';
import {sandGround,barGround,packShore,shoreGround,BAR_Z,BAR_HALF} from './sandPhysicsCore';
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
/** SAND-23 (owner: "at all angles the sand castle should be more centered"). A beach's views say only how to look (yaw, pitch, zoom); where to look
 * follows from its castle: centreView puts the middle of what is built (towers with their flags, walls) and of the whole with the goal in the middle
 * of the picture, on every screen. The buttons leave a free part that is even on all sides, so that is the picture's own middle. */
const C=(yaw:number,pitch:number,zoom:number)=>V(yaw,pitch,zoom,8,8.5);
/** Upright the sand covers what stands on the beach, so it may go on this far (m). */export const TALL_BACK=24;
/** Views 1 and 2 look over the castle at the sea: it stands this much (of the picture) up and away from it, for more water. */const LEAN=.06,/** ... and up of it; upright only up */UP=.08,TALL_UP=.1;
type Mark=readonly [number,number,number,boolean];const marks=new Map<string,Mark[]>();
/** The starting castle's outline: x, y, z, and whether it is the goal's. */
function castleMarks(id:string):Mark[]{let o=marks.get(id);if(o)return o;const s=sandSpot(id),pre=s?.preset,G=packShore(s?.shore),g=(x:number,z:number)=>s?.bar?barGround(x,z):shoreGround(G,x,z);o=[];
 for(const t of pre?.towers??[]){const y=g(t[0],t[1]);for(const u of [-.42,.42])for(const w of [-.42,.42])o.push([t[0]+u,y,t[1]+w,false],[t[0]+u*.7,y+1,t[1]+w*.7,false]);o.push([t[0],y+1.75,t[1],false]);}
 for(const w of pre?.walls??[])for(const i of [0,2] as const)for(const h of [0,.55])o.push([w[i],g(w[i],w[i+1] as number)+h,w[i+1] as number,false]);
 for(const x of [6.95,9.05])for(const h of [0,1.05]){const z=goalHome(!!s?.bar).z;o.push([x,g(x,z)+h,z,true]);};marks.set(id,o);return o;}
/** The middle of what is built; in views 3 and 4 a little of the whole with the goal too (at palm-coast it stands 4 m behind the walls, near the tools). */const mid=(own:number,all:number,goal:number)=>own*(.5-goal)+all*goal;
/** Dec 22: typed arrays on purpose. With plain ones the build's minifier took own[0]+own[1] for 9-9 = 0 (it did not see them change through `q`): every test passed and the game never centred. tests/sand-spots.cjs runs the minified code too. */const BOX=[9,-9,9,-9];
/** Slide a view (tx, tz) until that castle stands in the middle; `lean` = this part of the picture left (right for the mirror view) and `up` of it. */
export function centreView(p:SandPose,aspect:number,id:string,lean=0,up=lean):SandPose{const M=castleMarks(id),e:number[]=[],G=lean||up>0?0:.14,half=Math.tan(sandCamera(p,aspect,e)*Math.PI/360);
 for(let i=0;i<8;i++){sandCamera(p,aspect,e);const f=[e[3]-e[0],e[4]-e[1],e[5]-e[2]],L=Math.hypot(f[0],f[1],f[2]),l=Math.hypot(f[0],f[2]),X=f[0]/l,Z=f[2]/l,cp=l/L,sp=-f[1]/L,own=new Float64Array(BOX),all=new Float64Array(BOX);
  for(const [x,y,z,goal] of M){const a=x-e[0],b=y-e[1],c=z-e[2],n=a*X+c*Z,w=n*cp-b*sp,u=(c*X-a*Z)/w/half/aspect,v=(n*sp+b*cp)/w/half;for(const q of goal?[all]:[own,all]){q[0]=Math.min(q[0],u);q[1]=Math.max(q[1],u);q[2]=Math.min(q[2],v);q[3]=Math.max(q[3],v);}}
  const du=(mid(own[0]+own[1],all[0]+all[1],G)+Math.sign(p.yaw)*lean*2)*half*aspect*L,dv=(mid(own[2]+own[3],all[2]+all[3],G)-up*2)*half*L/sp;p.tx+=X*dv-Z*du;p.tz+=Z*dv+X*du;}
 return p;}
/** A phone or tablet held upright: castle, sand and sea only. 1 from the sea side, 2 its mirror, 3 from above, 4 from the land, the sea across the top. Found by _recovery-nov20/sandcam/solve2.cjs: run it again when a beach's castle or coast changes. */
const TALL_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[C(2.28,1.11,1.1),C(-2.14,1.03,1),C(0,1.2,1.2),C(.29,.88,1.05)],
 'north-east':[C(2.35,0.94,0.9),C(-2.77,1.03,1.1),C(0,1.2,1.47),C(0.3,0.77,0.9)],
 'palm-coast':[C(2.35,0.98,1),C(-2.35,0.94,0.9),C(0,1.2,1.24),C(0.5,0.88,1.1)],
 'south-east':[C(2.35,0.98,0.95),C(-2.35,0.98,0.95),C(0,1.2,1.1),C(0.42,0.88,0.82)],
 'coral-cay':[C(2.42,0.94,0.9),C(-2.7,0.94,1),C(0,1.2,1.19),C(0.41,0.7,0.74)],
 'summit':[C(2.49,1.03,1),C(-2.42,0.94,0.9),C(0,1.2,1.1),C(0.48,0.74,0.67)],
 'pond-beach':[C(2.49,0.98,1),C(-2.56,0.94,0.95),C(0,1.2,1.18),C(.37,.83,1.02)],
 'sandbar':[C(2.28,0.94,1),C(-2.28,0.94,1),C(0,1.2,0.91),C(0.78,1.07,1.1)],
};
/** A phone held sideways: low and wide, the buttons take almost half of it. */
const SIDE_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[C(2.64,1.45,1.47),C(-2.64,1.50,1.51),C(0,1.08,1.4),C(0.12,0.74,1.07)],
 'north-east':[C(1.98,1.4,1.17),C(-2.10,1.45,1.19),C(0,0.9,1.34),C(.12,.75,1.1)],
 'palm-coast':[C(2.34,1.5,1.63),C(-2.28,1.50,1.59),C(0.00,1.30,1.84),C(0.05,0.60,1.52)],
 'south-east':[C(2.04,1.35,1.13),C(-2.10,1.15,1.07),C(0.00,1.20,1.64),C(0.45,1.00,1.28)],
 'coral-cay':[C(1.98,1.50,1.03),C(-1.98,1.45,0.99),C(0.00,1.00,1.40),C(0.35,0.80,1.08)],
 'summit':[C(1.98,1.40,1.03),C(-1.92,1.50,1.15),C(0.00,1.15,1.56),C(0.05,0.80,1.40)],
 'pond-beach':[C(2.52,1.50,1.27),C(-2.52,1.50,1.27),C(0,1.03,1.5),C(.08,.78,1.2)],
 'sandbar':[C(1.82,1.00,1.40),C(-1.82,1.00,1.40),C(0,1.26,1.57),C(1.32,.93,1.42)],
};
/** Desktops, and tablets held sideways. 1 the beach at the top left and the sea right, 2 its mirror, 3 and 4 from the land. */
const WIDE_VIEWS:Record<string,readonly SandPose[]>={
 'north-west':[C(2.21,0.85,1.64),C(-2.14,0.85,1.71),C(0,1.06,1.4),C(0.34,0.7,1.03)],
 'north-east':[C(2.14,0.89,1.71),C(-2.14,0.89,1.71),C(0,1.05,1.67),C(.2,.72,1.04)],
 'palm-coast':[C(2.14,0.85,1.57),C(-2.14,0.8,1.5),C(0.00,1.20,1.68),C(0.45,0.95,1.48)],
 'south-east':[C(2.14,0.8,1.57),C(-2.14,0.8,1.57),C(0.00,1.20,1.64),C(0.40,0.80,1.12)],
 'coral-cay':[C(2.14,0.85,1.64),C(-2.14,0.85,1.64),C(0,1.06,1.47),C(0.44,0.7,0.99)],
 'summit':[C(2.21,0.89,1.64),C(-2.14,0.85,1.64),C(0.00,1.20,1.72),C(0.40,0.80,1.12)],
 'pond-beach':[C(2.14,0.89,1.71),C(-2.14,0.85,1.64),C(0,1,1.53),C(0.4,0.63,0.89)],
 'sandbar':[C(2.28,0.8,1.36),C(-2.28,0.8,1.36),C(0,1.2,1.78),C(0.8,0.95,1.39)],
};
/** A squarer screen of the same kind shows less to the sides: a little further off, so the sea stays in the picture. */
export const viewZoom=(aspect:number,touch:boolean)=>aspect<1?1+.95*Math.max(0,aspect-.462):1+.2*Math.max(0,(touch?2.16:1.8)-aspect);
let seenAt='',seenViews:readonly SandPose[]=[];
/** `id` = the beach (its own views), `touch` = a finger, not a mouse. */
export function viewsAt(aspect:number,bar=false,id='',touch=false):readonly SandPose[]{const own=(aspect<1?TALL_VIEWS:touch&&aspect>1.65?SIDE_VIEWS:WIDE_VIEWS)[id];if(!own)return (bar?BAR_VIEWS:PHYS_VIEWS)[aspect<1?'tall':'wide'];
 const side=aspect>1.65&&touch,key=id+aspect+touch;if(key!==seenAt){seenViews=own.map((v,n)=>centreView({...v,zoom:v.zoom*viewZoom(aspect,side)},aspect,id,n<2&&aspect>1?side?.035:LEAN:0/* upright it fills the width: the same room on both sides */,side?-.01/* the tools are nearer the foot than the buttons are deep */:n<2?aspect>1?UP:TALL_UP:0));seenAt=key;}return seenViews;}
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
 /* Dec 22 (owner: the opening view as tilted as in his picture, the castle in the middle): a low camera sees more beach. On wide screens the plot is 3 m wider each way, and behind it the picture may show 9 m of the island itself, which is drawn there */const wide=aspect>=1&&!(touch&&aspect>1.65),h=Math.min(8-X_MIN+(wide?3:0),Math.max(8-a,b-8)+.6),z1=bar?BAR_BACK:Math.min(back,d+.6);return {x0:8-h,z0:SEA_EDGE,w:h*2,d:z1-SEA_EDGE,look:wide&&!bar?Math.max(look,9):look,...(cut<SHORE_Z?{cut}:{}),...(bar?{bar}:{})};}
/** How far a pose looks past the simulated sand (m; 0 = not at all). `out` = by how much on each side: left, right, back. */
export function overlook(p:SandPose,aspect:number,area:SandBounds,out:number[]=[0,0,0]):number{const m=.35;out[0]=out[1]=out[2]=0;for(const [x,z] of sandSeen(p,aspect,area.bar,area.cut)){out[0]=Math.max(out[0],area.x0+m-x);out[1]=Math.max(out[1],x-(area.x0+area.w-m));out[2]=Math.max(out[2],z-(area.z0+area.d+(area.look||-m)));}return Math.max(out[0],out[1],out[2]);}
/** Bring a camera back until only simulated sand is in the picture: slide first, then nearer. Changes `p`. */
export function fitPose(p:SandPose,aspect:number,area:SandBounds){const o=[0,0,0];for(let i=0;i<70&&overlook(p,aspect,area,o)>.01;i++){
  if(i%3!==2){p.tx=Math.max(3.5,Math.min(12.5,p.tx+(o[0]-o[1])*.6));p.tz=Math.max(4.2,p.tz-o[2]*.6);}else p.zoom=Math.max(.4,p.zoom*.97);}}
/** Metres from a plot point to what stands on the island's beach (below 0 = inside it). */
export function obstacleField(spot:SandSpot,list:readonly SandObstacle[],area:SandBounds){const ix=-spot.sx,iz=-spot.sz,ax=iz,az=-ix,mid=spotToWorld(spot,area.x0+area.w/2,area.z0+area.d/2),far=Math.hypot(area.w,area.d)/2+2;
 const near=list.filter(o=>Math.hypot(o.x-mid.x,o.z-mid.z)<far+Math.hypot(o.w,o.d)/2).map(o=>{const r=Math.min(o.cornerRadius??0,o.w/2,o.d/2);return {x:o.x,z:o.z,a:o.w/2-r,b:o.d/2-r,r};});
 return {n:near.length,at(x:number,z:number){let best=99;const u=x-8,v=z-9.5,X=spot.x+ax*u+ix*v,Z=spot.z+az*u+iz*v;for(const o of near){const p=Math.abs(X-o.x)-o.a,q=Math.abs(Z-o.z)-o.b,d=Math.hypot(Math.max(p,0),Math.max(q,0))+Math.min(0,Math.max(p,q))-o.r;if(d<best)best=d;}return best;}};}
