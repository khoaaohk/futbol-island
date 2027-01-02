// WALKING IN THE CAVE, and its camera (?cave=1). The contract is the Summit tunnel's (lib/town/tunnelWalk.ts): while one is in, the headland above with its palms does not count, the floor is the plan's and the walls hold.
// In the pool the island's own swimming has the body (the cave answers as water there, ./land.ts); this keeps `active`, so that the lens stays in the hall. Nothing here is made per step.
//
// THE LENS. It takes the heading the chosen view has and puts its own arm behind the player: 6.5 m back, 2.6 m up, always on a free line to the player. Where a wall stands close behind, the arm swings round the player to the side that is open (at rest up to
// some 100 degrees, and always round by the open side, never through the wall) and comes back as room opens; it does not climb over the head (Jan 1 2027). The chosen view's own heading is never touched. The stick means what the PICTURE shows when it is pushed (`steer`):
// held still, it keeps that way while the lens swings, and only as it goes back behind the player comes back slowly with it. It writes only the DRAWN pose (Town puts the other one back before the next step, `back`), so no other camera ever sees it: they cannot fight.
import type {CaveOne,CamLike} from './gate';
import {archU,archV,hallQ,PLAN,THROAT} from './cavePlan';
import {BLOCKS,blocked,HALF,HALL,hallDome,SIDE,throatMid,throatTop,throatU,throatWide} from './shape';
import {caveGround,WALK} from './land';
type P={x:number;z:number};type V={x:number;y:number;z:number};
/** v where one is taken in (the rock's foot sticks out to -1.5), and where one is out again; u: as wide as the arch less the body. */
export const ENTER={v:-2,out:-2.6,u:4.7,side:SIDE} as const;
/** The arm (m), what the lens keeps off rock, ground and water, the eye's height over the feet, the way over the sand on which it takes the picture (v), and how short an arm may get before it goes up a little, how steep at most (rad); the room a side must have to be looked from, and what of it is enough on the way there; how fast the swing catches up (1/s, at most rad/s); how fast a held stick comes round after the picture (rad/s); how fast it comes in and goes out over the sand (m/s). */
export const LENS={back:6.5,up:2.6,eye:1.1,wall:.45,floor:.4,from:-11,full:-2.2,least:3.6,steep:.82,need:4.1,pass:2.6,ease:4.5,turn:2.6,bend:.5,run:48} as const;
const WATER=-.43,{P:POOL,L}=PLAN.nodes,LR=L.half*.88;
const ease=(t:number)=>{t=t<0?0:t>1?1:t;return t*t*(3-2*t);};
export type Ground={/** top of the rock as drawn, NaN beside it */top(x:number,z:number):number;/** the island's sand, walk height */sand(x:number,z:number):number;/** a ride or the jetpack at the arch */say?():void};
export function createCaveWalk(hub:CaveOne,G:Ground):NonNullable<CaveOne['dry']>&{/** the lens's own arm, for the tests */readonly arm:{on:boolean;known:boolean}}{
 const state={active:false,height:0,k:0};
 /** A body's half width, off what stands in the hall. */const BODY=.3;const inL=(x:number,z:number)=>Math.hypot(x-L.x,z-L.z)<L.half+1.5;
 const leave=()=>{state.active=false;hub.here=false;};
 let said=-1e9;
 function tryEnter(p:P,height:number,ride:string){if(state.active)return false;const zone=hub.here?PLAN.zone(p.x,p.z):null;
  if(zone){/* up out of the water, in the pool or the Dressing Room */state.active=true;state.height=caveGround(p.x,p.z);state.k=1;return true;}
  const u=archU(p.x,p.z),v=archV(p.x,p.z);if(v<ENTER.v||v>4||Math.abs(u)>ENTER.u||height>2.5)return false;
  if(ride!=='walk'){const t=Date.now();if(t-said>2e4){said=t;G.say?.();}return false;}
  state.active=true;hub.here=true;state.height=height;return true;}
 /** The nearest place inside: hall, throat or Dressing Room. Writes it to `to`, false = was inside. */
 const to={x:0,z:0};
 function held(x:number,z:number){if(inL(x,z)){const d=Math.hypot(x-L.x,z-L.z);if(d<=LR)return false;to.x=L.x+(x-L.x)*LR/d;to.z=L.z+(z-L.z)*LR/d;return true;}
  /* round what stands in the hall first (shape.ts BLOCKS), then in from the wall */let X=x,Z=z,moved=false;const b=blocked(x,z,BODY);if(b>=0){const B=BLOCKS[b],dx=x-B[0],dz=z-B[1],d=Math.sqrt(dx*dx+dz*dz)||1e-3,k=(B[2]+BODY+.002)/d;X=B[0]+dx*k;Z=B[1]+dz*k;moved=true;}
  const q=hallQ(X,Z),v=archV(X,Z),tv=v>THROAT.to?THROAT.to:v,m=throatMid(tv),w=ENTER.side*throatWide(tv),u=archU(X,Z),tu=u>m+w?m+w:u<m-w?m-w:u;if(q<=HALL.walk||tv===v&&tu===u){to.x=X;to.z=Z;return moved;}
  /* to the hall, square to its wall (the wall is uneven: a few steps down the slope of q), or to the throat's side */let hx=X,hz=Z;for(let i=0;i<5;i++){const h=hallQ(hx,hz),f=h-HALL.walk+.0005;if(f<=0)break;const gx=(hallQ(hx+.02,hz)-h)/.02,gz=(hallQ(hx,hz+.02)-h)/.02,g=gx*gx+gz*gz||1;hx-=gx*f/g;hz-=gz*f/g;}
  if(hallQ(hx,hz)>HALL.walk){const k=HALL.walk*.999/hallQ(hx,hz);hx=HALL.x+(hx-HALL.x)*k;hz=HALL.z+(hz-HALL.z)*k;}const A=PLAN.arch,tx=A.x+tu*A.ax+tv*A.ix,tz=A.z+tu*A.az+tv*A.iz;if(Math.hypot(X-hx,Z-hz)<Math.hypot(X-tx,Z-tz)){to.x=hx;to.z=hz;}else{to.x=tx;to.z=tz;}return true;}
 function constrain(p:P,v:P,dt:number){const a=archV(p.x,p.z),u=Math.abs(archU(p.x,p.z)),l=inL(p.x,p.z);
  if(!l&&(a<ENTER.out||a<-1.2&&u>ENTER.u+.15||hallQ(p.x,p.z)>1.5&&(a>THROAT.to+3||u>ENTER.u+3))){leave();return 'exit' as const;}
  if(!(a<-1.2&&!l)&&held(p.x,p.z)){const nx=to.x-p.x,nz=to.z-p.z,d=Math.hypot(nx,nz);p.x=to.x;p.z=to.z;if(d>1e-6){const n=(v.x*nx+v.z*nz)/d;if(n<0){v.x-=nx/d*n;v.z-=nz/d*n;}}}
  let want=caveGround(p.x,p.z);if(want!==want)want=G.sand(p.x,p.z);else if(a<THROAT.from+.6&&!l){const s=G.sand(p.x,p.z);if(s>want&&s<want+.6)want=s;}
  state.height+=(want-state.height)*(1-Math.exp(-dt*14));return 'in' as const;}
 // ------------------------------------------------------------------------------------------------ the lens
 /** The roof of arch and throat at u, and d to both sides of it. */const tops=(u:number,v:number,d:number)=>Math.min(throatTop(u,v),throatTop(u-d,v),throatTop(u+d,v));
 /** Room for the lens there? In the hall, the throat, the Dressing Room, or outside over the beach. */
 function open(x:number,y:number,z:number){const zone=PLAN.zone(x,z),w=LENS.wall;
  if(zone){if(zone==='hall'||zone==='pool'||zone==='throat'){const q=hallQ(x,z),u=archU(x,z),v=archV(x,z),hall=q<HALL.walk+.02&&y<hallDome(x,z)+WATER-w-.25,tr=v<=THROAT.to&&v>=THROAT.from&&Math.abs(throatU(u,v))<HALF-w&&y<tops(u,v,w*.6)+WATER-w;if(!hall&&!tr)return false;/* (the stones in the hall are lower than the line to the player's head: they never pull the lens in) */}
   else if(Math.hypot(x-L.x,z-L.z)>L.half-w||y>PLAN.hallRoof(x,z)+WATER-w)return false;
   const g=PLAN.ground(x,z)+WATER;return y>(g<WATER?WATER:g)+LENS.floor;}
  const v=archV(x,z),u=archU(x,z);if(v>-.3&&Math.abs(u)<40&&v<60)return false;const t=G.top(x,z);if(t===t&&y<t+w&&!(Math.abs(u)<PLAN.arch.half-w&&v>-4&&y<tops(u,0,w*.6)+WATER-w))return false;return y>Math.max(WATER,G.sand(x,z)-.1)+LENS.floor;}
 const head={x:0,y:0,z:0},FEEL=[-.16,.16],AHEAD=[.1,.2,.3];
 /** Free metres from the player's head, back along the heading (hx, hz = the way the view looks) and up at `e` (rad), at most `far`. */
 function room(hx:number,hz:number,e:number,far:number){const c=Math.cos(e),s=Math.sin(e);let d=0;for(;;){const n=Math.min(far,d+(d<8?.3:1.2));if(!open(head.x-hx*c*n,head.y+s*n,head.z-hz*c*n)){/* just before it */let a=d,b=n;for(let i=0;i<4;i++){const m=(a+b)/2;if(open(head.x-hx*c*m,head.y+s*m,head.z-hz*c*m))a=m;else b=m;}return a;}d=n;if(d>=far)return far;}}
 const LEN=Math.hypot(LENS.back,LENS.up-LENS.eye),TILT=Math.atan2(LENS.up-LENS.eye,LENS.back),arm={tilt:TILT,len:LEN,far:0,on:false,/** the drawn heading less the view's (rad), what of it is still to come, how fast that goes, the side it lies on */swing:0,late:0,rate:0,aim:0,side:0,next:0,was:0,known:false};
 /* the room all round the player, by the way from the player to the lens (rad; 0 = east, pi/2 = south): a few rays a picture, in turn */const RAYS=24,RAY=Math.PI*2/RAYS,ring=new Float64Array(RAYS),wrap=(a:number)=>{a%=Math.PI*2;return a>Math.PI?a-Math.PI*2:a<-Math.PI?a+Math.PI*2:a;};
 const feel=(k:number)=>{ring[k]=room(-Math.cos(k*RAY),-Math.sin(k*RAY),TILT,LEN);},at=(a:number)=>{let k=a/RAY;k-=Math.floor(k/RAYS)*RAYS;const i=Math.floor(k)%RAYS,f=k-Math.floor(k);return ring[i]*(1-f)+ring[(i+1)%RAYS]*f;},/* with what stands a little to both sides */round=(a:number)=>Math.min(at(a-.15),at(a),at(a+.15),at(a-.34)+1.5,at(a+.34)+1.5);
 /** From `a` on to one side: how far to the first place with room enough; 9 = none within half a turn. */
 const first=(a:number,s:number)=>{let was=round(a);const d=RAY/3;for(let t=d;t<3.15;t+=d){const r=round(a+s*t);if(r>=LENS.need)return t-d*Math.max(0,Math.min(1,(r-LENS.need)/((r-was)||1)));was=r;}return 9;};
 /** The least room on the way from a, `by` rad round. */const least=(a:number,by:number)=>{let m=99;const n=Math.ceil(Math.abs(by)/RAY*2);for(let i=1;i<n;i++)m=Math.min(m,round(a+by*i/n));return m;};
 /** How far the lens stands round the player from straight behind (`a`). */
 function swing(a:number,dt:number,calm:boolean){if(!arm.known||!arm.on||calm){arm.known=true;for(let k=0;k<RAYS;k++)feel(k);}else{/* where it stands and where it goes, then one after the other */const k=Math.round((a+arm.swing)/RAY);for(let i=-1;i<2;i++)feel((((k+i)%RAYS)+RAYS)%RAYS);for(let i=0;i<4;i++){arm.next=(arm.next+7)%RAYS;feel(arm.next);}}
  let want=0;if(round(a)<LENS.need){const l=first(a,-1),r=first(a,1);/* the side it is on, until the other is clearly nearer */const s=arm.side<0?l>r+.25?1:-1:arm.side>0?r>l+.25?-1:1:l<r?-1:1;want=s<0?(l>8?0:-l):r>8?0:r;arm.side=want?s:0;}else if(Math.abs(arm.swing)<.1)arm.side=0;
  if(!arm.on||calm){arm.swing=want;arm.late=arm.rate=0;arm.aim=a+want;return;}
  /* small moves of the aim go straight on (as the player turns, the lens stands still); a leap is caught up softly, round by the side that has room */const aim=a+want,d=wrap(aim-arm.aim),cap=5*dt;arm.aim=aim;const go=Math.abs(d)<.35?Math.max(-cap,Math.min(cap,d)):0,left=wrap(d-go);arm.late-=left;
  if(Math.abs(left)>.35||Math.abs(arm.late)>6.3){const q=wrap(-arm.late),o=q>0?q-Math.PI*2:q+Math.PI*2,here=aim-q,x=Math.min(LENS.pass,least(here,q)),y=Math.min(LENS.pass,least(here,o));arm.late=-(y>x+.3?o:q);}
  /* critically damped, with a top speed */const w=LENS.ease;arm.rate+=(-w*w*arm.late-2*w*arm.rate)*dt;arm.rate=Math.max(-LENS.turn,Math.min(LENS.turn,arm.rate));arm.late+=arm.rate*dt;if(Math.abs(arm.late)<1e-4&&Math.abs(arm.rate)<1e-3)arm.late=arm.rate=0;arm.swing=want+arm.late;}
 /** `cam`, `look` come in as the other camera's lens and a point before it, and go out as the cave's. false = the cave has no say here. */
 function chase(x:number,y:number,z:number,_yaw:number,dt:number,calm:boolean,cam:V,look:V){
  const v=archV(x,z),u=Math.abs(archU(x,z)),near=state.active?1:y<2.5&&v<2?ease((v-LENS.from)/(LENS.full-LENS.from))*ease((ENTER.u+2.5-u)/2.5):0,step=dt/.6;
  state.k=calm&&state.active?1:near>state.k?Math.min(near,state.k+step):Math.max(near,state.k-step);if(state.k<=0&&(!arm.on||arm.len>arm.far-.8||calm||Math.abs(x+437)>30||Math.abs(z+200)>30)){/* (the far view is not back yet: a moment more) */arm.on=false;return false;}
  const zone=hub.here?PLAN.zone(x,z):null;head.x=x;head.z=z;head.y=Math.max(y,zone==='pool'||zone==='water'?WATER-.35:y)+LENS.eye;
  let hx=look.x-cam.x,hz=look.z-cam.z;const ox=cam.x-head.x,oy=cam.y-head.y,oz=cam.z-head.z,far=Math.hypot(ox,oy,oz);arm.far=far;{const l=Math.hypot(hx,hz);if(l<1e-4){hx=-ox;hz=-oz;}const m=Math.hypot(hx,hz)||1;hx/=m;hz/=m;}
  if(far<1.6)/* out of one's own eyes: that view stays; only never in the rock */return clampCam(cam);
  /* round to where there is room */const back=Math.atan2(-hz,-hx);if(state.k>.02&&hub.here)swing(back,dt,calm);else{arm.known=false;arm.late*=.9;arm.swing=arm.late;arm.rate=0;arm.side=0;arm.aim=back;}
  const vx=hx,vz=hz;{const t=arm.swing*state.k,c=Math.cos(t),s=Math.sin(t);hx=vx*c-vz*s;hz=vx*s+vz*c;}
  /* the steepness that has room */let tilt=TILT,free=room(hx,hz,tilt,LEN);if(free<LENS.least)for(let i=1;i<=4;i++){const e=TILT+(LENS.steep-TILT)*i/4,r=room(hx,hz,e,LEN);if(r>free+.05){free=r;tilt=e;}if(free>=LENS.least)break;}
  const a=arm.on&&!calm?1-Math.exp(-dt*9):1;const fresh=!arm.on&&state.k>=1;if(!arm.on)arm.len=far;arm.on=true;arm.tilt+=(tilt-arm.tilt)*a;
  const flat=Math.hypot(ox,oz),tilt0=Math.atan2(oy,flat),w=state.k,e=tilt0+(arm.tilt-tilt0)*w,want=far+(LEN-far)*w;
  /* sideways the other view may stand off the line through the player: that share goes with it */const sx=ox+vx*flat,sz=oz+vz*flat;
  const most=room(hx,hz,e,want);if(fresh)/* up out of the water: there at once */arm.len=most;/* a corner that is about to come between: felt a little to both sides, and the arm draws in before it is there */let soon=most;if(state.active&&state.k>=1&&!calm){/* ... and where it will stand in a moment, if it goes round */const b=Math.atan2(-hz,-hx),r=wrap(b-arm.was)/Math.max(dt,.004);arm.was=b;for(const b of FEEL)soon=Math.min(soon,.6+1.1*room(hx-hz*b,hz+hx*b,e,want));soon=Math.max(soon,Math.min(most,LENS.least));if(arm.known)for(const t of AHEAD)soon=Math.min(soon,Math.max(LENS.pass,.3+at(b+r*t)));}
  /* in the cave never past the rock; on the way over the sand it comes in softly (the cliff by the stairs is in the way of the far view anyhow), and out the quicker the more the other view has the picture */if(most<arm.len)arm.len=state.active&&state.k>=1||calm?most:arm.len-Math.min((arm.len-most)*(1-Math.exp(-dt*9)),LENS.run*dt);else if(soon<arm.len)arm.len-=(arm.len-soon)*(1-Math.exp(-dt*11));else arm.len+=calm?most-arm.len:Math.min((soon-arm.len)*(1-Math.exp(-dt*3.5/(w+.03))),LENS.run*dt);const l=Math.max(.35,arm.len),c=Math.cos(e),s=Math.sin(e);
  cam.x=head.x-hx*c*l;cam.y=head.y+s*l;cam.z=head.z-hz*c*l;if(w<1){const X=cam.x+sx*(1-w),Z=cam.z+sz*(1-w);if(open(X,cam.y,Z)){cam.x=X;cam.z=Z;}}
  look.x=head.x;look.y=head.y;look.z=head.z;return true;}
 /** A lens in the rock goes to the player's side of it. */
 function clampCam(c:V){if(!state.active||open(c.x,c.y,c.z))return false;const x=c.x-head.x,y=c.y-head.y,z=c.z-head.z;let t=1;for(let i=0;i<12;i++){t-=.08;if(open(head.x+x*t,head.y+y*t,head.z+z*t))break;}c.x=head.x+x*t;c.y=head.y+y*t;c.z=head.z+z*t;return true;}
 const was={on:false,x:0,y:0,z:0,a:0,b:0,c:0,d:1,X:0,Y:0,Z:0},cam={x:0,y:0,z:0},look={x:0,y:0,z:0};
 /** Only if nobody has moved it since (coming up out of the sea puts it somewhere new: isleRoom.ts `surface`). */
 function back(c:CamLike){if(!was.on)return;was.on=false;const p=c.position;if(p.x===was.X&&p.y===was.Y&&p.z===was.Z){p.set(was.x,was.y,was.z);c.quaternion.set(was.a,was.b,was.c,was.d);}}
 function lens(c:CamLike,x:number,y:number,z:number,yaw:number,dt:number,calm:boolean){if(!state.active&&state.k<=0&&!arm.on&&(x>-425||x<-452||z<-212||z>-183))return;const p=c.position,q=c.quaternion;cam.x=p.x;cam.y=p.y;cam.z=p.z;/* the way it looks: -z turned */look.x=p.x-2*(q.x*q.z+q.w*q.y);look.y=p.y-2*(q.y*q.z-q.w*q.x);look.z=p.z-1+2*(q.x*q.x+q.y*q.y);
  const px=p.x,py=p.y,pz=p.z;if(!chase(x,y,z,yaw,dt,calm,cam,look))return;was.on=true;was.x=px;was.y=py;was.z=pz;was.a=q.x;was.b=q.y;was.c=q.z;was.d=q.w;p.set(cam.x,cam.y,cam.z);if(look.x===head.x&&look.z===head.z)c.lookAt(look.x,look.y,look.z);was.X=p.x;was.Y=p.y;was.Z=p.z;}
 /* ---- the stick */const hand={turn:0,at:0,on:false,coming:false};
 /** The stick (sx right, sy down) by the picture: turns the world move `o` by what the lens has swung. Pushed, it takes the swing as it is; held still it goes straight on, and only as the lens goes back behind the player it comes back slowly with it; pushed another way, it takes the picture's again, quickly. */
 function steer(sx:number,sy:number,dt:number,o:{x:number;z:number}){const goal=arm.on&&hub.here?wrap(arm.swing*state.k):0,l=sx*sx+sy*sy;if(l<.0025){hand.on=false;hand.turn=goal;return;}
  const a=Math.atan2(sx,-sy);if(!hand.on){hand.on=true;hand.coming=false;hand.at=a;}else if(Math.abs(wrap(a-hand.at))>.5){hand.coming=true;hand.at=a;}
  const d=wrap(goal-hand.turn),m=(hand.coming?5:goal===0&&!hub.here?2:LENS.bend)*dt,keep=!hand.coming&&goal!==0&&!(goal*hand.turn>=0&&Math.abs(goal)<Math.abs(hand.turn));if(!keep&&Math.abs(d)<=m){hand.turn=goal;hand.coming=false;}else if(!keep)hand.turn=wrap(hand.turn+Math.sign(d)*m);
  if(hand.turn===0)return;const c=Math.cos(hand.turn),s=Math.sin(hand.turn),x=o.x,z=o.z;o.x=x*c-z*s;o.z=x*s+z*c;}
 /** Carried off (the map, a friend's call, the jetpack), or out at sea: not inside any more. `sea`: the big sea has the player (until the water line is off the glass). It says `here` while they are under the rock: out by the mouth in the north shore one has left, and up in the
  *  pool or the Dressing Room one is in at once, while the sea is still being taken off: what is drawn behind it is the hall. Answers true when one has left by water. */
 function watch(x:number,z:number,sea:boolean){if(!hub.here){if(!state.active)return false;leave();state.k=0;arm.on=was.on=false;return true;}const zone=PLAN.zone(x,z);if(zone){if(!state.active)tryEnter({x,z},0,'walk');return false;}if(sea)return false;if(!state.active||archV(x,z)<ENTER.out||hallQ(x,z)>1.5&&Math.abs(archU(x,z))>ENTER.u+3)leave();return false;}
 return {state,arm,tryEnter,constrain,chase,clampCam,back,lens,steer,watch,dispose(){leave();state.k=0;}};}
export {POOL,WALK};
