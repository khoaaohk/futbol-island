import {HOME,LOFT,SEAT,STAIR,STAIR_HOLE,WELL,heightOf,roofY,stairY,step,type Walker} from './homeLayout';
import type {Space} from './homeSpace';
/**
 * Nando's home: where the camera may be. PURE: tests/home-camera.cjs asks it at every metre of the three floors and the stair, in eight directions, in all three views.
 *  1. The eye looks at the player from the side the player's finger chose (yaw, pitch) and from as far as the view asks (`reach`).
 *  2. It never stands in or behind a wall, a floor, the stair or the thatch (the house's own measures), nor in anything that is drawn (homeSpace.ts). Nothing of the house lies between it and the player.
 *  3. Where the wished side has no room (the player's back is at a wall), it takes the nearest side that has.
 *  4. Posts, lamps, furniture, cloths and leaves may come between: those are cut away before the lens (homeCut.ts).
 */
export const VIEWS=['behind','corner','close'] as const;
export type HomeView=typeof VIEWS[number];
export const VIEW_NAME:Record<HomeView,string>={behind:'Behind you',corner:'Whole room',close:'Close up'};
/** pitch the view begins with, how far it likes to stand, field of view (wide, upright). */
export const VIEW:Record<HomeView,{pitch:number;reach:number;tall:number;fov:number;tallFov:number}>={behind:{pitch:.16,reach:4.4,tall:4.9,fov:54,tallFov:66},corner:{pitch:.62,reach:8.6,tall:8.6,fov:56,tallFov:70},close:{pitch:.12,reach:1.9,tall:2.3,fov:52,tallFov:62}};
export const PITCH=[-.28,1.15] as const;
export const ZOOM=[.5,1.6] as const;
/** The point of the player the eye turns round, over the feet. */
export const HEAD=1.35;
export type Spot={x:number;feet:number;z:number};
export type Aim={yaw:number;pitch:number;reach:number};
export type Shift={yaw:number;pitch:number;d:number};
export const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
const WALL=.3,X=HOME.hw-WALL,Z=HOME.hd-WALL,[,U,LO]=HOME.floors,NEAREST=.55;
const inWell=(x:number,z:number)=>x>WELL.minX+.2&&z<WELL.maxZ-.2||x>STAIR_HOLE.minX+.1&&z>STAIR_HOLE.minZ-.4&&z<STAIR_HOLE.maxZ-.15;
const inLoft=(x:number,z:number)=>Math.abs(x)<LOFT.maxX+.2&&z>LOFT.minZ-.2;
/** The house itself: no eye there and no view through it. */
export function shell(x:number,y:number,z:number):boolean{
 if(Math.abs(x)>X||Math.abs(z)>Z||y<.3||y>roofY(x)-.42)return true;
 if(y>U-.42&&y<U+.28&&!inWell(x,z))return true;if(y>LO-.45&&y<LO+.28&&inLoft(x,z))return true;
 return x>STAIR.x-STAIR.half-.15&&z>STAIR.z0-.1&&z<STAIR.z1+.1&&Math.abs(y-stairY(z))<.34;}
/** The player's own place on the edge over the water lies outside the walls: the eye turns round the point just inside. */
export const pivot=(p:Spot):[number,number,number]=>[Math.min(X-.01,Math.max(-X+.01,p.x)),Math.min(roofY(p.x)-.45,p.feet+HEAD),Math.min(Z-.01,Math.max(-Z+.01,p.z))];
/** How far the eye can stand that way, up to `want` (0 = nowhere). */
export function room(space:Space,c:readonly [number,number,number],yaw:number,pitch:number,want:number):number{
 const h=Math.cos(pitch),dx=-Math.sin(yaw)*h,dy=Math.sin(pitch),dz=-Math.cos(yaw)*h;let best=0;
 for(let i=3;i*.05<=want+.001;i++){const t=i*.05,x=c[0]+dx*t,y=c[1]+dy*t,z=c[2]+dz*t;if(shell(x,y,z))break;if(t>=NEAREST&&!(i&1)&&!space.by(x,y,z))best=t;}return best;}
/** Is the body in sight too, not only the head: no floor's edge between the eye and the player's middle. */
const body=(c:readonly [number,number,number],yaw:number,pitch:number,d:number)=>{const h=Math.cos(pitch),dx=-Math.sin(yaw)*h*d,dy=Math.sin(pitch)*d,dz=-Math.cos(yaw)*h*d,n=Math.ceil(d/.08);for(let i=3;i<n;i++){const q=i/n;if(shell(c[0]+dx*q,c[1]-.55+(dy+.55)*q,c[2]+dz*q))return false;}return true;};
const NEAR_K=.4,YAWS=[0,.18,-.18,.36,-.36,.56,-.56,.8,-.8,1.05,-1.05,1.35,-1.35,1.7,-1.7,2.1,-2.1,2.6,-2.6],PITCHES=[0,.2,-.2,.42,-.42,.68,-.6];
const NONE:readonly Spot[]=[];
/** Nothing of the house between a place and the player's head. */
function inSight(c:readonly [number,number,number],x:number,y:number,z:number):boolean{const dx=x-c[0],dy=y-c[1],dz=z-c[2],l=Math.hypot(dx,dy,dz)||1;for(let t=.15;t<l;t+=.07)if(shell(c[0]+dx*t/l,c[1]+dy*t/l,c[2]+dz*t/l))return false;return true;}
/** Where a walker who goes on like this will be after .45, .9 and 1.35 s: the eye sets out before a floor or the stair comes between. */
const AHEAD:Spot[]=[{x:0,feet:0,z:0},{x:0,feet:0,z:0},{x:0,feet:0,z:0}],go1:Walker={x:0,z:0,level:0,stair:false};
export function ahead(w:Walker,vx:number,vz:number):readonly Spot[]{if(Math.hypot(vx,vz)<.5)return NONE;Object.assign(go1,w);for(let i=0;i<9;i++){/* on the stair one goes on up or down */step(go1,go1.stair?0:vx*.15,go1.stair?(Math.abs(vz)<.3?0:Math.sign(vz)*.36):vz*.15);if(i%3===2){const a=AHEAD[(i-2)/3];a.x=go1.x;a.z=go1.z;a.feet=heightOf(go1);}}return AHEAD;}
/** The side nearest to the wished one that has room. `was` = where it stands now (it stays there unless another is clearly better); `other` = Nando, who is not to be stood in front of. */
export function find(space:Space,p:Spot,aim:Aim,was:Shift|null,other:Spot|null,out:Shift,/** where the eye is: a side close to it is better than a far one */eye?:{x:number;y:number;z:number}|null,/** where the player will be in a moment: a place that loses them then is a bad one now */soon:readonly Spot[]=NONE):Shift{
 const c=pivot(p);let cost=Infinity;const good=Math.min(aim.reach,aim.reach>6?6.5:aim.reach>2.5?2.9:1.5);
 for(const a of YAWS)for(const b of PITCHES){const pitch=Math.min(PITCH[1],Math.max(PITCH[0],aim.pitch+b)),base=Math.abs(a)*.9+Math.abs(pitch-aim.pitch)*.7+(was?.12*Math.min(1.5,Math.abs(a-was.yaw)+Math.abs(pitch-aim.pitch-was.pitch)):0);if(base>=cost)continue;
  const d=room(space,c,aim.yaw+a,pitch,aim.reach);if(!d)continue;let k=base+Math.max(0,good-d)/good*2.1+Math.max(0,1.25-d)*6+(aim.reach-d)/aim.reach*.15;
  if(other&&Math.abs(other.feet-p.feet)<1){const h=Math.cos(pitch),dx=-Math.sin(aim.yaw+a)*h,dz=-Math.cos(aim.yaw+a)*h,ox=other.x-c[0],oz=other.z-c[2],l=Math.hypot(dx,dz)||1,t=(ox*dx+oz*dz)/l,side=Math.abs(ox*dz-oz*dx)/l;if(t>0&&t<d*h+.35&&side<.55&&c[1]+Math.sin(pitch)*t/l<other.feet+1.95)k+=1.6;}
  if(eye){const h=Math.cos(pitch)*d;k+=NEAR_K*Math.min(5,Math.hypot(c[0]-Math.sin(aim.yaw+a)*h-eye.x,(c[1]+Math.sin(pitch)*d-eye.y)*1.3,c[2]-Math.cos(aim.yaw+a)*h-eye.z));}if(k<cost&&!body(c,aim.yaw+a,pitch,d))k+=1.2;if(soon.length&&k<cost){const h=Math.cos(pitch)*d,x=c[0]-Math.sin(aim.yaw+a)*h,y=c[1]+Math.sin(pitch)*d,z=c[2]-Math.cos(aim.yaw+a)*h;for(let i=0;i<soon.length&&k<cost;i++)if(!inSight(pivot(soon[i]),x,y,z))k+=1.1-.25*i;}if(k<cost){cost=k;out.yaw=a;out.pitch=pitch-aim.pitch;out.d=d;}}
 if(cost===Infinity){out.yaw=0;out.pitch=.6;out.d=NEAREST;}return out;}
/** The whole-room view looks for its own corner: the side with the longest free sight of the player, the fewest things in it and no floor right under the lens. */
export function corner(space:Space,p:Spot,aim:Aim){const c=pivot(p);let top=-Infinity,yaw=aim.yaw,pitch=aim.pitch;
 for(let i=0;i<16;i++)for(const q of [.28,.42,.56]){const a=aim.yaw+i*Math.PI/8,d=room(space,c,a,q,aim.reach);if(d<1.5||!body(c,a,q,d))continue;const h=Math.cos(q),dx=-Math.sin(a)*h,dz=-Math.cos(a)*h;let n=0;for(let t=.6;t<d;t+=.15)if(space.on(c[0]+dx*t,c[1]-.4+(Math.sin(q)+.4/d)*t,c[2]+dz*t))n++;
  const x=c[0]+dx*d,y=c[1]+Math.sin(q)*d,z=c[2]+dz*d,k=Math.min(d,6.2)-n*.3-(y-p.feet>2.9&&[.9,1.5,2.1,2.7].some(s=>y-s>p.feet+.5&&shell(x+(c[0]-x)*.12,y-s,z+(c[2]-z)*.12))?2.2:0)-Math.abs(wrap(a-aim.yaw))*.12;if(k>top){top=k;yaw=a;pitch=q;}}
 aim.yaw=wrap(yaw);aim.pitch=pitch;}
/** The eye for a side and a distance: always on a free place of that line. */
export function eyeAt(space:Space,p:Spot,yaw:number,pitch:number,d:number,out:{x:number;y:number;z:number}){
 const c=pivot(p),t=room(space,c,yaw,pitch,Math.max(NEAREST+.1,d))||NEAREST,h=Math.cos(pitch);out.x=c[0]-Math.sin(yaw)*h*t;out.y=c[1]+Math.sin(pitch)*t;out.z=c[2]-Math.cos(yaw)*h*t;return t;}
/** SITTING at the edge: the eye stands beside the player, out over the water, so that one sees them on the boards with the legs over the edge, and the sea before them. A finger turns it round them, also back into the room. */
export const SIT={yaw:1.3,pitch:.1,reach:3.1,tall:3.9,/** how far the lens points past the player, out to sea */out:.62,tallOut:.25} as const;
export function sitEye(space:Space,yaw:number,pitch:number,want:number,out:{x:number;y:number;z:number}){const h=Math.cos(pitch),dx=-Math.sin(yaw)*h,dy=Math.sin(pitch),dz=-Math.cos(yaw)*h,x0=SEAT.x,y0=.72,z0=SEAT.edge-.12;let best=NEAREST;
 for(let t=.3;t<=want+.001;t+=.05){const x=x0+dx*t,y=y0+dy*t,z=z0+dz*t;/* the sea lies at -2.1, the walk at -.1 */if(y<.3||space.by(x,y,z)||z>-Z&&shell(x,y,z))break;if(t>NEAREST)best=t;}
 out.x=x0+dx*best;out.y=y0+dy*best;out.z=z0+dz*best;return best;}
/** The close look at a thing (its card is open): from `b` (the yaw the thing faces) and `d` metres, a little beside, above or nearer when something stands there; nothing between the lens and the thing. */
export function look(space:Space,at:readonly [number,number,number],half:number,b:number,d:number,up:number,out:{x:number;y:number;z:number;yaw:number}):boolean{
 for(const k of [1,.85,.7,1.15])for(const u of [up,up+.25*d,up+.5*d])for(const a of [0,.2,-.2,.42,-.42,.66,-.66,.9,-.9]){const nx=Math.sin(b+a),nz=Math.cos(b+a),x=at[0]+nx*d*k,y=at[1]+u*k,z=at[2]+nz*d*k;if(shell(x,y,z)||space.by(x,y,z))continue;
  let free=true;const l=Math.hypot(x-at[0],y-at[1],z-at[2]);for(let t=.1;t<l-half-.25;t+=.1){const q=t/l;if(space.on(x+(at[0]-x)*q,y+(at[1]-y)*q,z+(at[2]-z)*q)){free=false;break;}}if(!free)continue;out.x=x;out.y=y;out.z=z;out.yaw=b+a;return true;}
 return false;}
/** The eye in time: it glides to the side `find` names, never faster than SPEED, and every place on its way is a free one with the player in sight. Where a post, a lamp or a wall's end stands in the straight way, it goes round it (`way`, a search over quarter metres). Only where no free way leads on and the player would be lost it cuts over, as a film does. */
const SPEED=7.5,HASTE=14,PUSH=34,GRID=.25,NODES=420;
export function createRig(space:Space){
 const goal:Shift={yaw:0,pitch:0,d:0},now:Shift={yaw:0,pitch:0,d:0},raw={x:0,y:0,z:0},eye={x:0,y:0,z:0},last={x:0,y:0,z:0};let fresh=true,turn=0,lost=0,trip=0,speed=0,path:[number,number,number][]=[],pause=0,at:readonly [number,number,number]=[0,0,0],held:{x:number;y:number;z:number}|null=null;
 /** A free place, and the player in sight from it. */
 const good=(c:readonly [number,number,number],x:number,y:number,z:number)=>{if(shell(x,y,z)||space.by(x,y,z))return false;const dx=x-c[0],dy=y-c[1],dz=z-c[2],l=Math.hypot(dx,dy,dz);if(l<NEAREST-.02)return false;for(let t=.04;t<l;t+=.017)if(shell(c[0]+dx*t/l,c[1]+dy*t/l,c[2]+dz*t/l))return false;return true;};
 /** On this line, the free place nearest to `d`. */
 const along=(c:readonly [number,number,number],yaw:number,pitch:number,d:number)=>{const h=Math.cos(pitch),dx=-Math.sin(yaw)*h,dy=Math.sin(pitch),dz=-Math.cos(yaw)*h;let best=0,off=Infinity;for(let i=3;i*.05<d+.8;i++){const t=i*.05,x=c[0]+dx*t,y=c[1]+dy*t,z=c[2]+dz*t;if(shell(x,y,z))break;if(t>=NEAREST&&Math.abs(t-d)<off&&!space.by(x,y,z)){off=Math.abs(t-d);best=t;}}if(!best)return false;raw.x=c[0]+dx*best;raw.y=c[1]+dy*best;raw.z=c[2]+dz*best;return true;};
 /** All of a straight way is free. */
 const clear=(c:readonly [number,number,number],x:number,y:number,z:number)=>{const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z,n=Math.ceil(Math.hypot(dx,dy,dz)/.1);for(let i=1;i<=n;i++)if(!good(c,eye.x+dx*i/n,eye.y+dy*i/n,eye.z+dz*i/n))return false;return true;};
 /** The way round what stands there: from the eye over free quarter metres to the wished place, or to the best place that can be reached. */
 const way=(c:readonly [number,number,number]):[number,number,number][]=>{type Q={i:number;j:number;k:number;g:number;f:number;from:Q|null;done:boolean};const open:Q[]=[],seen=new Map<number,Q|null>(),key=(i:number,j:number,k:number)=>(i+64)*16384+(j+64)*128+k+64,X=(i:number)=>eye.x+i*GRID,Y=(j:number)=>eye.y+j*GRID,ZZ=(k:number)=>eye.z+k*GRID,left=(i:number,j:number,k:number)=>Math.hypot(X(i)-raw.x,Y(j)-raw.y,ZZ(k)-raw.z);
  const first:Q={i:0,j:0,k:0,g:0,f:left(0,0,0),from:null,done:false};open.push(first);seen.set(key(0,0,0),first);let best=first,bl=first.f,n=0;
  while(open.length&&n++<NODES){let m=0;for(let i=1;i<open.length;i++)if(open[i].f<open[m].f)m=i;const q=open[m];open[m]=open[open.length-1];open.pop();if(q.done)continue;q.done=true;const l=left(q.i,q.j,q.k);if(l<bl){bl=l;best=q;}if(l<GRID*.9)break;
   for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let d=-1;d<2;d++){if(!a&&!b&&!d)continue;const i=q.i+a,j=q.j+b,k=q.k+d;if(Math.max(Math.abs(i),Math.abs(j),Math.abs(k))>44)continue;const id=key(i,j,k),g=q.g+Math.hypot(a,b,d)*GRID,old=seen.get(id);if(old===null||old&&(old.done||old.g<=g))continue;if(!old&&!good(c,X(i),Y(j),ZZ(k))){seen.set(id,null);continue;}const r:Q={i,j,k,g,f:g+left(i,j,k)*1.15,from:q,done:false};seen.set(id,r);open.push(r);}}
  const out:[number,number,number][]=[];if(bl>left(0,0,0)-.2)return out;for(let q:Q|null=best;q&&q.from;q=q.from)out.push([X(q.i),Y(q.j),ZZ(q.k)]);return out.reverse();};
 return {eye,now,
  /** The side one really looks from: the stick is read in this one. */
  seen:()=>Math.atan2(at[0]-eye.x,at[2]-eye.z),
  /** The next step begins anew (a visit begins, another floor by the ladder). */
  cut(){fresh=true;},
  /** The next step begins with the eye here, if it is a good place (the greeting). */
  put(x:number,y:number,z:number){held={x,y,z};},
  /** A finger takes over: the side one sees becomes the wished one. */
  rebase(aim:Aim){const l=Math.hypot(at[0]-eye.x,eye.y-at[1],at[2]-eye.z)||1;aim.yaw=Math.atan2(at[0]-eye.x,at[2]-eye.z);aim.pitch=Math.min(PITCH[1],Math.max(PITCH[0],Math.asin((eye.y-at[1])/l)));now.yaw=now.pitch=goal.yaw=goal.pitch=0;now.d=l;path=[];},
  step(dt:number,p:Spot,aim:Aim,other:Spot|null,/** the eye stays where it is as long as it sees the player well from there (the whole-room view) */still=false,soon:readonly Spot[]=NONE){const c=pivot(p);at=c;if(held){const h=held;held=null;if(!shell(h.x,h.y,h.z)&&!space.by(h.x,h.y,h.z)){Object.assign(eye,h);fresh=false;last.x=p.x;last.y=p.feet;last.z=p.z;}}
   /* the whole-room view stands still; when a floor or a wall is about to hide the player it travels to its next corner */
   if(!still)trip=0;else if(fresh)corner(space,p,aim);else if(trip<=0){const dx=c[0]-eye.x,dy=eye.y-c[1],dz=c[2]-eye.z,l=Math.hypot(dx,dy,dz);
    if(l>1.9&&l<9.5&&good(c,eye.x,eye.y,eye.z)&&!(soon.length>1&&!inSight(pivot(soon[1]),eye.x,eye.y,eye.z))){now.yaw=goal.yaw=wrap(Math.atan2(dx,dz)-aim.yaw);now.pitch=goal.pitch=Math.asin(dy/l)-aim.pitch;now.d=goal.d=l;last.x=p.x;last.y=p.feet;last.z=p.z;speed=0;path=[];return eye;}corner(space,soon.length>1?soon[1]:p,aim);trip=3;}
   else trip-=dt;
   if(fresh||!(turn++%2))find(space,p,aim,fresh?null:goal,other,goal,fresh?null:eye,soon);
   const over=()=>{find(space,p,aim,null,other,goal,fresh?null:eye,soon);Object.assign(now,goal);eyeAt(space,p,aim.yaw+now.yaw,aim.pitch+now.pitch,now.d,eye);/* looked at finely: a cut too ends where the player is in sight */for(let d=now.d;!good(c,eye.x,eye.y,eye.z);){d-=.1;if(d<=NEAREST){eyeAt(space,p,aim.yaw+now.yaw,aim.pitch+now.pitch,now.d,eye);break;}eyeAt(space,p,aim.yaw+now.yaw,aim.pitch+now.pitch,d,eye);}lost=0;speed=0;path=[];};
   if(fresh)over();else{const k=1-Math.exp(-dt*6);now.yaw=wrap(now.yaw+wrap(goal.yaw-now.yaw)*k);now.pitch+=(goal.pitch-now.pitch)*k;now.d+=(goal.d-now.d)*(1-Math.exp(-dt*(goal.d<now.d?9:3.5)));pause=Math.max(0,pause-dt);
    const mx=p.x-last.x,my=p.feet-last.y,mz=p.z-last.z,walk=Math.hypot(mx,my,mz),s=1-Math.exp(-dt*9),to=along(c,aim.yaw+now.yaw,aim.pitch+now.pitch,now.d),top=Math.min(SPEED*dt,speed+PUSH*dt*dt);
    /* one picture's way towards a place: with the player's own step, as far as SPEED lets it */const go=(x:number,y:number,z:number,a:number,cap:number)=>{const X=eye.x+mx*a,Y=eye.y+my*a,ZZ=eye.z+mz*a,dx=x-X,dy=y-Y,dz=z-ZZ,l=Math.hypot(dx,dy,dz)||1,m=Math.min(l,cap)/l,nx=X+dx*m,ny=Y+dy*m,nz=ZZ+dz*m;if(!good(c,nx,ny,nz))return false;speed=Math.min(l,cap);eye.x=nx;eye.y=ny;eye.z=nz;return true;};
    const gap=to?Math.hypot(raw.x-eye.x,raw.y-eye.y,raw.z-eye.z):0;let done=false;if(trip>0&&gap<.3)trip=0;
    if(path.length){/* on a way round something */while(path.length>1&&clear(c,...path[1]))path.shift();if(Math.hypot(path[0][0]-eye.x,path[0][1]-eye.y,path[0][2]-eye.z)<.12)path.shift();if(to&&gap<1.2&&clear(c,raw.x,raw.y,raw.z))path=[];if(path.length){done=go(...path[0],0,top);if(!done)path=[];}}
    if(!done&&to){const cap=Math.min(top,Math.max(gap*s,.004));done=go(raw.x,raw.y,raw.z,1,cap)||go(raw.x,raw.y,raw.z,0,cap)||go(raw.x,raw.y,raw.z,1,cap*.4);/* it stands before something: look for a way round */
     if((!done||gap>.9&&!clear(c,raw.x,raw.y,raw.z))&&pause<=0){pause=.3;path=way(c);}if(!done&&path.length)done=go(...path[0],0,top);}
    if(!done)done=go(eye.x+mx,eye.y+my,eye.z+mz,0,walk+.001)||good(c,eye.x,eye.y,eye.z);
    if(!done){/* the player is about to be lost: the nearest free place from which they are in sight, at most HASTE away */let b=Infinity,bx=0,by=0,bz=0;const R=HASTE*dt;for(const r of [.3,.6,1])for(let i=0;i<26;i++){const q=i<8?0:i<16?.7:i<24?-.7:i===24?1.57:-1.57,a=i*Math.PI/4,h=Math.cos(q)*r*R,x=eye.x+Math.cos(a)*h,y=eye.y+Math.sin(q)*r*R,z=eye.z+Math.sin(a)*h;if(!good(c,x,y,z))continue;let k2=(to?Math.hypot(raw.x-x,raw.y-y,raw.z-z):0)+r*.3;for(const q2 of soon)if(!inSight(pivot(q2),x,y,z))k2+=.5;if(k2<b){b=k2;bx=x;by=y;bz=z;}}
     if(b<Infinity){eye.x=bx;eye.y=by;eye.z=bz;done=true;path=[];pause=0;}}
    if(!done)over();else{/* far from where it wants to be for long: then a cut is kinder than a strange view */lost=gap>2.2&&Math.hypot(eye.x-c[0],eye.y-c[1],eye.z-c[2])<1.1?lost+dt:0;if(lost>2.5)over();}}
   last.x=p.x;last.y=p.feet;last.z=p.z;fresh=false;return eye;}};}
/** On the stair one is seen from the open hall: the only side from which no floor comes between, from the first step to the last. */
export const STAIR_YAW=0;
export type Rig=ReturnType<typeof createRig>;
