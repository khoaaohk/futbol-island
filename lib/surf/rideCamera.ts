/**
 * The surf cameras. One path, driven by where the rider is, not by a timer: waiting (looks out to sea over the surfer's shoulder), chase
 * (behind and on the open side, the wall ahead), and, as the breaking part comes over the rider, a slide in under the lip to the tunnel
 * view, always aimed at the bright exit. It goes in and out through the mouth, never through water: `clear` checks every frame against waveAt.
 * Pure maths (no three.js), so node can test it: water, jumps, exit on screen.
 */
import {nearestT,sideView,stageOf,waveAt,wavePoint,waveSpeed} from './waveShape';
import type {RideSim} from './rideSim';
type State=RideSim['state'];
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v,mix=(a:number,b:number,k:number)=>a+(b-a)*k,ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
export const CAMERA={/** Nearest the lens may come to water (m). */clear:.42,/** Fastest swing (rad/s) and slide (m/s, seen from the surfer). */swing:3.1,slide:16} as const;
/** x of the middle of the way out, y, and the place along the crest where the mouth stands open. */
export const EXIT={x:.62,y:.5,D:-.75} as const;
/** Inside the tunnel the lens rides close behind the surfer, however big the wave: metres behind, metres from the feet towards the middle of the tube. */
export const INSIDE={behind:[4.9,4.3],over:1.5} as const;/* [upright, on its side] */
/** The four views the camera button steps through. */
export const VIEWS=['behind','side','close','eyes'] as const;export type RideViewName=typeof VIEWS[number];
/** Waiting for a wave: height of the lens, metres over a passing swell, fastest climb (m/s, more on a big wave) and how softly it begins (m/s2); look down at the sea by this much (rad). */
const WAIT={up:2.05,dry:.95,speed:3.2,ease:8,look:-.067} as const;
/** From the chase to waiting and back: one slow turn. Seconds down after a ride, seconds up while you paddle in and once you are caught; it begins this long before the wave (s). */
const TURN={down:4,up:3.4,late:1.9,from:3.6} as const;
/** The surfer's room in the picture, -1..1 from its middle: under the writing at the top, above the buttons. */
const ROOM={top:[.6,.7],foot:[.74,.78]} as const;

const EYE=.55,EDGE=.86,OPEN=.938;
/** In a jump. [upright, on its side]: the surfer's height as a part of the picture's; opening of the lens; how far round to the open side it stands (0 = behind you), per view; the highest place of your middle and the lowest of the ring (1 = edge), per view; least and most look down (rad). */
const JUMP={size:[.225,.27],side:[.222,.3],near:[.275,.34],fov:[76,60],fovNear:[80,66],turn:[[.12,.5],[.42,1.05],[.1,.35]],/* [behind, side, close] */head:[.24,.16,.13],ring:[.24,.6,.56],low:.1,high:[1.05,.68]/* [behind, side] */} as const;
/** The soft lens: fastest way round you and fastest look besides (rad/s), in your own eyes, nearer (m/s), wider (deg/s); how softly it begins (rad/s2). */
const SOFT={round:.75,look:.4,eyes:1.6,slide:15,fov:45,start:3.2} as const;
/** The way out from under the lip: the edge at least so high (m); the lens so far behind it, and no lower than this. */
const MOUTH={edge:59.5/96/* t of its lowest point */,high:1.15,off:.75,low:.6} as const;
/** The lens as it is shown: how fast its speed beside you, its speed along with you (m/s2) and its turning (rad/s2) may change, how soon what is missing has melted away (1/s), and how far off the water it stays meanwhile (m). */
const EVEN={hard:60,hit:90,fly:200/* off the lip it goes up with you */,melt:9,turn:42,settle:13,calm:13,rest:6/* the same two between two waves */,most:4.6/* rad/s */,dry:.32} as const;
const k0=(dt:number,r:number)=>1-Math.exp(-dt*r);
/** Goes exactly where it is told while that place moves softly, and glides there when it does not. Three numbers at once. */
export function follower(hard_:number,melt_:number){
 const at=[0,0,0],was=[0,0,0],v=[0,0,0],c=[0,0,0],d=[0,0,0],to=[0,0,0];let known=0;
 return{at,/** This is where it is now, standing still. */set(x:number,y:number,z:number){at[0]=was[0]=x;at[1]=was[1]=y;at[2]=was[2]=z;for(let i=0;i<3;i++)v[i]=c[i]=0;known=1;},
  /** Moved aside (off the water): it goes on from there. */
  push(x:number,y:number,z:number){at[0]+=x;at[1]+=y;at[2]+=z;},
  /** `most`: never faster than this. `hard`, `melt`: if other than usual. */
  step(x:number,y:number,z:number,dt:number,most=1e9,hard=hard_,melt=melt_){if(!known){this.set(x,y,z);return;}if(dt<=0)return;to[0]=x;to[1]=y;to[2]=z;let a=0;for(let i=0;i<3;i++){d[i]=(to[i]-was[i])/dt-v[i];a+=d[i]*d[i];}
   a=Math.sqrt(a);const q=known>1&&a>hard*dt?hard*dt/a:1,E=Math.exp(-melt*dt);known=2;let m=0;for(let i=0;i<3;i++){v[i]+=d[i]*q;was[i]=to[i];const e=to[i]-at[i]-v[i]*dt,k=melt*e-c[i];d[i]=(to[i]-(e+k*dt)*E-at[i])/dt;m+=d[i]*d[i];c[i]=(c[i]+melt*k*dt)*E;}
   m=Math.sqrt(m);const f=m>most?most/m:1;for(let i=0;i<3;i++){at[i]+=d[i]*f*dt;if(f<1)c[i]=d[i]*f-v[i];}}};
}
/** `sea`: height of the open sea's own swells at a place now (0 = a calm sea); the waiting lens rides on it. */
export function createRideCamera(sea:(x:number,z:number,S:State)=>number=()=>0){
 const w=wavePoint(),view=[0,0,0,0];
 const C={x:0,y:3,z:0,/** Where it looks. */lx:0,ly:0,lz:1,fov:64,/** Lean of the picture (rad), a little, with the turn. */roll:0,/** 0..1 how far inside. */inside:0,first:0,cut:true};
 let pz=0,stray=0,D=2,ride=0,ox=6,oy=2.2,oz=0,dx=-1,dy=0,dz=0,s=.5,wide=0,pitch=WAIT.look as number,float_=WAIT.up as number,carry=0,up=0,far_=0/* a big wave is waited for from further off */,waveNo=1,started=false,view_=0,sideK=0,closeK=0,eyesK=0,calm=0,spun=0,crest=0,mid_=0,grip=0,seen_=-99,middle=1/* 1 = waiting or paddling: you stay near the middle of the picture while the lens comes round */,rideV=0,hands=9,eh=1,own_=0/* your own eyes: 0 along the board, 1 where the ride goes */,phase='',tall_=false,breath=0,fly=0,aw=0,foamy=0,hx_=0,hy_=0,hz_=0,fallSide=1,fallAir=false,over=0/* 0..1 upside down: the lens goes lower and straight behind, so the board does not hide you */,gx_=0,gy_=0,gz_=0,fit=0,lift=0,near=0,snap_=false,rx=0,ry=0,rz=0;
 /** Highest water near x at this D, as a soft hill: the lens starts to climb before the wave is there. */
 const hill=(De:number,x:number,S:State,over:number,steep=.8)=>{let top=-9;const H=S.spec.H;for(let k=0;k<=26;k++){sideView(De,k/26,S.spec,view);top=Math.max(top,view[1]*H+over-steep*Math.abs(x-view[0]*H));}return Math.max(top,.55);};
 /** The look's height angle, moved only as far as the surfer needs to be whole in the picture. */
 const inRoom=(have:number,S:State,slack=0)=>{if(C.first>.02||S.phase==='fall'||S.phase==='back')return have;const i=tall_?0:1,h=Math.tan(C.fov*Math.PI/360),n=S.normal,hx=S.pos.x+n.x*1.3-C.x,hy=S.pos.y+n.y*1.3+.12-C.y,hz=S.pos.z+n.z*1.3-C.z,d=Math.hypot(hx,hz),end=(q:number)=>Math.atan2(S.pos.y+S.nose.y*q-.05-C.y,Math.hypot(S.pos.x+S.nose.x*q-C.x,S.pos.z+S.nose.z*q-C.z));
  const low=Math.atan2(Math.max(hy,S.pos.y+.2-C.y),d)-Math.atan((ROOM.top[i]+slack)*h),high=Math.min(end(.95),end(-.95))+Math.atan((ROOM.foot[i]+slack)*h);const to=have<low?low:have>high?Math.max(low,high):have;return S.phase==='sit'||S.phase==='paddle'||S.phase==='kickout'||S.phase==='lift'?have+(to-have)*Math.min(1,ease(ride)*1.5)*grip/* comes and goes with the turn and with the hands in the water: no jolt */:to;};
 /**
  * Waiting, the lens floats with the swell. The wave is known long before, so its height at the lens is read AHEAD in time: the highest line
  * that stays `dry` over the water and never moves faster than `v` nor turns harder than 8 m/s2. One gentle rise and fall, no springs, nothing to add up.
  */
 const swell=(x:number,De:number,S:State)=>{const H=S.spec.H,c=waveSpeed(H),v=WAIT.speed*Math.cbrt(Math.max(1,H/2.8)),soft=v/WAIT.ease,at=Math.max(1.15,De),k=4*WAIT.ease/(v*v);let top=-9;
  for(let i=0;i<=48;i++){sideView(at,i/48,S.spec,view);const crest=view[0]*H,q=(d:number)=>Math.sqrt(d*d/(c*c)+soft*soft);/* one plateau: from lifting the surfer to coming under the lens */top=Math.max(top,view[1]*H+WAIT.dry-v*(q(x-crest)+q(S.pos.x-crest)-Math.abs(x-S.pos.x)/c-1.2*soft)/2);}
  return WAIT.up+Math.log1p(Math.exp(Math.min(40,k*(top-WAIT.up))))/k;};
/**
  * A jump. The lens flies along near you: as close as makes you `size` of the picture's height, only as high above you as it takes to have you AND the place
  * where you come down in the picture. (gx_, gy_, gz_) = the way from your middle to that place.
  */
 const jump_={x:0,y:0,z:0,fov:60,head:.2,ring:.4};
 const beside=(S:State,wS:number,wC:number,aspect:number)=>{const i=tall_?0:1,dir=S.spec.dir,size=mix(mix(JUMP.size[i],JUMP.side[i],wS),JUMP.near[i],wC),fov=mix(JUMP.fov[i],JUMP.fovNear[i],wC)+(tall_?17*wS:0),h=Math.tan(fov*Math.PI/360),b=mix(mix(JUMP.turn[0][i],JUMP.turn[1][i],wS),JUMP.turn[2][i],wC)*(1-.85*over*(1-wS)*(tall_?0:1))+(tall_?.36*(1-wS)*(S.phase==='air'?ease((S.airU-.45)/.35):1):0)/* upright: at first behind you, seen from the ring; coming down round to the open side, away from the wall */,ax=Math.sin(b),az=-dir*Math.cos(b),head=mix(mix(JUMP.head[0],JUMP.head[1],wS),JUMP.head[2],wC),ring=mix(mix(JUMP.ring[0],JUMP.ring[1],wS),JUMP.ring[2],wC)+.22*over*Math.max(wS,wC),room=Math.atan(head*h)+Math.atan(ring*h);jump_.head=head;jump_.ring=ring;
  const far=(e:number)=>1.3*mix(Math.cos(e),.4+.6*Math.cos(e),wS)/(2*size*h),tooWide=(e:number)=>{const d=far(e),c=Math.cos(e)*d;return-e-Math.atan2(gy_-Math.sin(e)*d,Math.max(.4,c-gx_*ax-gz_*az))-room;};
  let lo=JUMP.low as number,hi=mix(JUMP.high[0],JUMP.high[1],wS);if(tooWide(lo)<=0)hi=lo;else if(tooWide(hi)>=0)lo=hi;else for(let k=0;k<9;k++){const m=(lo+hi)/2;if(tooWide(m)>0)lo=m;else hi=m;}
  const e=(lo+hi)/2,d=far(e);jump_.x=ax*Math.cos(e)*d;jump_.y=Math.sin(e)*d;jump_.z=az*Math.cos(e)*d;jump_.fov=fov;void aspect;};
 /**
  * The soft lens of a jump, a landing, a fall and the way out of the tunnel. All above says where the lens would like to be; this moves it there from
  * where the view IS: round you, nearer, wider, each with a soft start and end and never faster than SOFT. It is told from your middle, so you never leave
  * the picture. In the tunnel and in your own eyes only the look is held: there the place is given.
  */
 let hard_=false,under=false,held=0,rising=0;/* the lens is under the lip; it is held there; it was so far inside a picture ago */let nod=0/* rad/s: how fast your own eyes follow the nose down */,wx_=0,wy_=0,wz_=0,stuck=0,hand_=0/* s: taken over from the soft lens, still gentle */;let since_=0,free_=1,roomY=9,roomP=9/* how far beside the middle you may be: closes in softly from where you were */,asked=false,out_=0/* s since the tunnel */,on_soft=0/* 0 off, 1 round you, 2 look only */,rest=0;const Q={az:[0,0],el:[0,0],d:[0,0],yaw:[0,0],pit:[0,0],fov:[0,0]},turnOf=(a:number)=>a-Math.round(a/6.28318531)*6.28318531;
 const go_=(q:number[],want:number,most:number,hard:number,dt:number,round=false,quick=5)=>{const e=round?turnOf(want-q[0]):want-q[0],v=Math.sign(e)*Math.min(most,Math.abs(e)*Math.min(24,quick*free_),Math.sqrt(1.3*hard*Math.abs(e)));q[1]+=clamp(v-q[1],-hard*dt,hard*dt);q[0]+=q[1]*dt;return Math.abs(e);};
 const soft=(S:State,dt:number,aspect:number,cut:boolean)=>{const P=S.pos,mx=P.x,my=P.y+.65,mz=P.z,flying=S.phase==='air'||S.phase==='fall'||S.phase==='ride'&&!S.inTunnel&&out_>0;out_=S.inTunnel?1.2:Math.max(0,out_-dt);
  if(cut||S.phase==='back'||snap_&&(on_soft===2||C.first>.02)){on_soft=0;left_.k=0;last_.ok=false;return;}
  if(S.phase==='kickout'||S.phase==='sit'||S.phase==='paddle'){/* from here the lens between two waves has it: it goes on from this very place and look */
   if(on_soft&&last_.ok){const sy=Q.yaw[1]+(on_soft===1?Q.az[1]:0),sp=Q.pit[1]-(on_soft===1?Q.el[1]:0),y_=Math.atan2(last_.lx,last_.lz)+sy*dt,p_=clamp(Math.asin(clamp(last_.ly,-1,1))+sp*dt,-1.4,1.4),c_=Math.cos(p_);spun=Math.min(1.5,Math.hypot(sy,sp));if(on_soft===1){ox=last_.x;oy=last_.y+.65;oz=last_.z;C.x=P.x+ox;C.y=P.y+oy;C.z=P.z+oz;lift=0;rx=ox;ry=oy;rz=oz;}dx=Math.sin(y_)*c_;dy=Math.sin(p_);dz=Math.cos(y_)*c_;/* the look goes on turning: it stood still for one picture (Dec 27 2026) */if(dt>0){wx_=(dx-last_.lx)/dt;wy_=(dy-last_.ly)/dt;wz_=(dz-last_.lz)/dt;}C.lx=C.x+dx;C.ly=C.y+dy;C.lz=C.z+dz;C.fov=last_.fov;C.cut=false;}if(on_soft===1)hand_=1.8;on_soft=0;left_.k=0;
   if(S.phase==='kickout'&&last_.ok&&!C.cut){/* over the back: never nods faster than this */const l=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1),x=(C.lx-C.x)*l,z=(C.lz-C.z)*l,have=Math.asin(clamp((C.ly-C.y)*l,-1,1)),was=Math.asin(clamp(last_.ly,-1,1)),m=mix(.66,1.2,C.first)*dt,a=was+clamp(have-was,-m,m);if(a!==have){const c=Math.cos(a)/(Math.hypot(x,z)||1);C.lx=C.x+x*c;C.ly=C.y+Math.sin(a);C.lz=C.z+z*c;}}
   keepLast(mx,my,mz);return;}
  if(S.phase==='fall'&&C.first>.02){/* thrown out of your own eyes: the fall has its own lens, it goes on from the look you had */if(on_soft&&last_.ok){dx=last_.lx;dy=last_.ly;dz=last_.lz;C.lx=C.x+dx;C.ly=C.y+dy;C.lz=C.z+dz;}on_soft=0;keepLast(mx,my,mz);return;}
  // what is left of the way when the place is given again: it fades, it never jumps
  if(left_.k>.01){left_.k*=Math.exp(-dt*3.2);}else left_.k=0;
  const in_=C.inside>rising;rising=C.inside;const mode=C.first>.5||S.phase!=='air'&&C.inside>(on_soft===1&&!in_?.5:.12)?2:1;/* on the way in the place is given sooner: under the lip there is no more room to go round you */if(!flying&&!on_soft){keepLast(mx,my,mz);return;}
  if(on_soft!==mode){const o=last_;if(!o.ok)keepLast(mx,my,mz);const lx=o.lx,ly=o.ly,lz=o.lz,yaw=Math.atan2(lx,lz),pit=Math.asin(clamp(ly,-1,1));
   if(mode===1){const h=Math.hypot(o.x,o.z);Q.az[0]=Math.atan2(o.x,o.z);Q.el[0]=Math.atan2(o.y,h);Q.d[0]=Math.hypot(h,o.y);Q.az[1]=Q.el[1]=Q.d[1]=0;Q.yaw[0]=turnOf(yaw-Q.az[0]-Math.PI);Q.pit[0]=pit+Q.el[0];}else{Q.yaw[0]=yaw;Q.pit[0]=pit;if(on_soft===1&&C.first>.5){left_.k=1;left_.x=mx+o.x-C.x;left_.y=my+o.y-C.y;left_.z=mz+o.z-C.z;}else if(on_soft===1&&!dryWay(S,mx+o.x-S.pos.x,my+o.y-S.pos.y,mz+o.z-S.pos.z,C.x-S.pos.x,C.y-S.pos.y,C.z-S.pos.z))hard_=true;/* else the lens glides there by itself (even) */}Q.yaw[1]=Q.pit[1]=0;Q.fov[0]=o.fov;Q.fov[1]=0;on_soft=mode;rest=0;roomY=roomP=9;}
  since_=flying?0:since_+dt*(S.inTunnel?3:1);free_=Math.min(5,1+5*Math.max(0,since_-.35));/* some time after, it lets go more and more, until the usual lens has it again */
  let cutNow=false,e=0;const ll=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1),yaw=Math.atan2(C.lx-C.x,C.lz-C.z),pit=Math.asin(clamp((C.ly-C.y)*ll,-1,1));
  if(mode===1){const x=C.x-mx,y=C.y-my,z=C.z-mz,h=Math.hypot(x,z),az=Math.atan2(x,z),el=Math.atan2(y,h),d=Math.hypot(h,y),gx=C.x,gy=C.y,gz=C.z;
   const tall=aspect<.8,ea=Math.abs(turnOf(az-Q.az[0]))*Math.cos(Q.el[0])+.02,ee=Math.abs(el-Q.el[0])+.02,l_=Math.hypot(ea,ee),most=SOFT.round+.2*(tall?1:1-.4*ease(sideK));/* one speed for both ways, shared out */
   e+=go_(Q.az,az,Math.max(.4,ea/l_)*most/Math.max(.55,Math.cos(Q.el[0])),SOFT.start+(tall?2:1),dt,true)+go_(Q.el,el,Math.max(.4,ee/l_)*most+.85*ease((.02-Q.el[0])/.25)/* from under you, out of the tunnel's mouth, up sooner */*(el>Q.el[0]?1:0),SOFT.start+2.5,dt,false,7)+go_(Q.d,d,SOFT.slide,26,dt)*.1;
   e+=go_(Q.yaw,turnOf(yaw-az-Math.PI),SOFT.look+(aspect<.8?.22:0),aspect<.8?2.4:1.6,dt,true)+go_(Q.pit,pit+el,SOFT.look+.25,2.6,dt,false,7);go_(Q.fov,C.fov,SOFT.fov,90,dt);
   // whole in the picture: the look may lie only so far beside you as there is room for board and arms at this distance
   const t=Math.tan(Q.fov[0]*Math.PI/360),dd=Math.max(1.5,Q.d[0]),side=Math.max(0,Math.atan(t*aspect*.96)-Math.atan((aspect<.8?mix(.95,mix(.7,.52,ease(sideK)),ease((S.airU-mix(.18,.3,ease(sideK)))/.16)):1.1)/dd)),up=Math.max(.02,Math.atan(t*.74)-Math.atan(.7/dd));roomY=Math.max(side,Math.min(roomY,Math.abs(Q.yaw[0]))-.5*dt);roomP=Math.max(up,Math.min(roomP,Math.abs(Q.pit[0]))-.5*dt);Q.yaw[0]=clamp(Q.yaw[0],-roomY,roomY);Q.pit[0]=clamp(Q.pit[0],-roomP,roomP);
   const c=Math.cos(Q.el[0])*Q.d[0];C.x=mx+Math.sin(Q.az[0])*c;C.y=my+Math.sin(Q.el[0])*Q.d[0];C.z=mz+Math.cos(Q.az[0])*c;
   // dry
   let push=0;const De=S.D+S.spec.dir*(C.z-P.z)/S.spec.H;for(let i=0;i<3;i++){const tt=nearestT(De,C.x,C.y,S.spec,.02,1);waveAt(De,tt,S.waveTime,S.spec,w);const n=1/(Math.hypot(w.normal.x,w.normal.y)||1),vx=w.normal.x*n,vy=w.normal.y*n,a=(C.x-w.pos.x)*vx+(C.y-w.pos.y)*vy;if(a<CAMERA.clear){C.x+=vx*(CAMERA.clear-a);C.y+=vy*(CAMERA.clear-a);push=1;}else break;}
   stuck=push&&Q.el[0]<-.2&&el>.1&&S.phase==='air'?stuck+dt:0;if(stuck>.2){/* the lip hangs between you and the lens: no dry way, one clean change of picture */stuck=0;push=0;cutNow=!dryWay(S,C.x-P.x,C.y-P.y,C.z-P.z,gx-P.x,gy-P.y,gz-P.z);Q.az=[az,0];Q.el=[el,0];Q.d=[d,0];Q.yaw=[turnOf(yaw-az-Math.PI),0];Q.pit=[pit+el,0];C.x=gx;C.y=gy;C.z=gz;}
   if(push){const x_=C.x-mx,y_=C.y-my,z_=C.z-mz,h_=Math.hypot(x_,z_);Q.az[0]=Math.atan2(x_,z_);Q.el[0]=Math.atan2(y_,h_);Q.d[0]=Math.hypot(h_,y_);}
   const Y=Q.az[0]+Math.PI+Q.yaw[0],p_=Q.pit[0]-Q.el[0],cp=Math.cos(p_);C.lx=C.x+Math.sin(Y)*cp;C.ly=C.y+Math.sin(p_);C.lz=C.z+Math.cos(Y)*cp;}
  else{let hard=hard_;hard_=false;if(left_.k>0){const q=left_.k,rx_=C.x,ry_=C.y,rz_=C.z;C.x+=left_.x*q;C.y+=left_.y*q;C.z+=left_.z*q;const De=S.D+S.spec.dir*(C.z-P.z)/S.spec.H,tt=nearestT(De,C.x,C.y,S.spec,.02,1);waveAt(De,tt,S.waveTime,S.spec,w);const n=1/(Math.hypot(w.normal.x,w.normal.y)||1),vx=w.normal.x*n,vy=w.normal.y*n,a=(C.x-w.pos.x)*vx+(C.y-w.pos.y)*vy;if(a<CAMERA.clear){if(C.first<.5){/* water lies between: no dry way into the tunnel, a clean cut */C.x=rx_;C.y=ry_;C.z=rz_;left_.k=0;hard=true;Q.yaw[0]=yaw;Q.pit[0]=pit;Q.fov[0]=C.fov;Q.yaw[1]=Q.pit[1]=Q.fov[1]=0;}else{C.x+=vx*(CAMERA.clear-a);C.y+=vy*(CAMERA.clear-a);}}}
   const most=(S.phase==='fall'?1.7:SOFT.eyes)*Math.min(free_,1.1+1.5*ease((since_-.15)/.9)),ey=Math.abs(turnOf(yaw-Q.yaw[0]))*Math.cos(Q.pit[0])+.02,ep=Math.abs(pit-Q.pit[0])+.02,el_=Math.hypot(ey,ep);e+=go_(Q.yaw,yaw,Math.max(.35,ey/el_)*most/Math.max(.6,Math.cos(Q.pit[0])),16*free_,dt,true,9)+go_(Q.pit,pit,Math.max(.35,ep/el_)*most,16*free_,dt,false,9);cutNow=hard;go_(Q.fov,C.fov,SOFT.fov,90,dt);const c=Math.cos(Q.pit[0]);C.lx=C.x+Math.sin(Q.yaw[0])*c;C.ly=C.y+Math.sin(Q.pit[0]);C.lz=C.z+Math.cos(Q.yaw[0])*c;}
  C.fov=Q.fov[0];C.cut=cutNow;snap_=false;keepLast(mx,my,mz);rest=!flying&&e<.03&&left_.k===0?rest+dt:0;if(rest>.1)on_soft=0;};
 const left_={k:0,x:0,y:0,z:0},last_={ok:false,x:0,y:0,z:0,lx:0,ly:0,lz:0,fov:60},keepLast=(mx:number,my:number,mz:number)=>{const l=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1);last_.ok=true;last_.x=C.x-mx;last_.y=C.y-my;last_.z=C.z-mz;last_.lx=(C.lx-C.x)*l;last_.ly=(C.ly-C.y)*l;last_.lz=(C.lz-C.z)*l;last_.fov=C.fov;};
 /**
  * No hop of the lens is ever seen. It must be under the lip's edge or outside of it, close to you or far, and where one place ends and the next begins it hopped, up to .9 m in one picture, on nearly every way into the
  * tunnel and out of it (Dec 27 2026). All the rules above say where the lens belongs and where it looks (`own`); shown is a lens that does just that while it is a soft movement, and glides there when it is not. It keeps
  * looking at the same spot beside you, so you stay where you are in the picture. In your own eyes only the look is held: there the place is given.
  */
 /** From one place beside you straight to the other: never through water? */
 const dryWay=(S:State,ax:number,ay:number,az:number,bx:number,by:number,bz:number)=>{for(let i=1;i<9;i++){const u=i/9,x=S.pos.x+ax+(bx-ax)*u,y=S.pos.y+ay+(by-ay)*u,De=S.D+S.spec.dir*(az+(bz-az)*u)/S.spec.H,t=nearestT(De,x,y,S.spec,.02,1);waveAt(De,t,S.waveTime,S.spec,near_);const n=1/(Math.hypot(near_.normal.x,near_.normal.y)||1);if(((x-near_.pos.x)*near_.normal.x+(y-near_.pos.y)*near_.normal.y)*n<.08)return false;}return true;};
 let rest_=false;const own={ok:false,x:0,y:0,z:0,lx:0,ly:0,lz:0},stand=follower(EVEN.hard,EVEN.melt),you=follower(EVEN.hit,EVEN.melt),gaze=follower(EVEN.turn,EVEN.settle),near_=wavePoint();
 const even=(S:State,dt:number)=>{own.ok=true;own.x=C.x;own.y=C.y;own.z=C.z;own.lx=C.lx;own.ly=C.ly;own.lz=C.lz;let l=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1);const fx=(C.lx-C.x)*l,fy=(C.ly-C.y)*l,fz=(C.lz-C.z)*l,P=S.pos,ex=C.x-P.x,ey=C.y-P.y,ez=C.z-P.z;
  const waits=S.phase==='sit'||S.phase==='paddle';if(!waits)rest_=false;const given=S.phase==='duck'/* under the wave its own lens has you (duckCamera.ts): here only the look is held */;
  if(C.cut||S.phase==='back'||rest_/* waiting, the lens has a soft way of its own (swell): nothing is held as soon as what was left of the ride has melted */){rest_=waits;stand.set(ex,ey,ez);you.set(P.x+S.seaX,P.y,P.z);gaze.set(fx,fy,fz);return;}
  if(given){stand.set(ex,ey,ez);you.set(P.x+S.seaX,P.y,P.z);}else{stand.step(ex,ey,ez,dt);you.step(P.x+S.seaX,P.y,P.z,dt,1e9,S.phase==='air'?EVEN.fly:EVEN.hit);}/* you hit the water: the lens goes on for a moment, so the landing has weight */
  const keep=1-C.first,ax=(stand.at[0]-ex)*keep,ay=(stand.at[1]-ey)*keep,az=(stand.at[2]-ez)*keep;let X=C.x+ax+(you.at[0]-P.x-S.seaX)*keep,Y=C.y+ay+(you.at[1]-P.y)*keep;const Z=C.z+az+(you.at[2]-P.z)*keep;let gx=fx,gy=fy,gz=fz;
  if(Math.hypot(X-C.x,Y-C.y,Z-C.z)>.004){const De=S.D+S.spec.dir*(Z-P.z)/S.spec.H;
   for(let i=0;i<3;i++){const t=nearestT(De,X,Y,S.spec,.02,1);waveAt(De,t,S.waveTime,S.spec,near_);const n=1/(Math.hypot(near_.normal.x,near_.normal.y)||1),nx=near_.normal.x*n,ny=near_.normal.y*n,d=EVEN.dry-(X-near_.pos.x)*nx-(Y-near_.pos.y)*ny;if(d>0){X+=nx*d;Y+=ny*d;stand.push(nx*d,ny*d,0);}else break;}
   const L=Math.max(1.5,Math.hypot(P.x-C.x,P.y+.65-C.y,P.z-C.z));gx=fx*L-ax;gy=fy*L-ay;gz=fz*L-az;l=1/(Math.hypot(gx,gy,gz)||1);gx*=l;gy*=l;gz*=l;}
  const part=S.phase,fresh=S.pt<1.25&&(part==='fall'||part==='kickout'||part==='lift'||part==='popup'||part==='duck')||part==='ride'&&S.rideTime<1.9;const over_=part==='kickout'||waits/* over the back and out: the slow turn between two waves */;gaze.step(gx,gy,gz,dt,over_?mix(.7,1.25,C.first):fresh?part==='fall'&&sideK>.5?1.7/* from the side you are thrown past under the lens: it turns with you, or the end of the fall is out of the picture */:mix(1.0,1.5,C.first):EVEN.most/* from one part to the next the look comes round, it does not whip */,over_?EVEN.calm:EVEN.turn,over_?EVEN.rest:EVEN.settle);if(waits&&Math.hypot(X-C.x,Y-C.y,Z-C.z)<.002&&Math.hypot(gaze.at[0]-fx,gaze.at[1]-fy,gaze.at[2]-fz)<.0004)rest_=true;C.x=X;C.y=Y;C.z=Z;const g=gaze.at;l=1/(Math.hypot(g[0],g[1],g[2])||1);C.lx=X+g[0]*l;C.ly=Y+g[1]*l;C.lz=Z+g[2]*l;};
 return{view:C,
  /** 0 behind, 1 side, 2 close and low, 3 your own eyes. The lens glides there; between the side and the others inside the tunnel it cuts, there is no dry way round the surfer. */
  setView(n:number){view_=n;},
  /** The mouth lets you go: the picture opens and steps back for a moment. */
  breathe(k:number){breath=Math.max(breath,k);},
  update(S:State,dt:number,aspect:number,reduced:boolean){
   const H=S.spec.H,dir=S.spec.dir,tall=aspect<.8,P=S.pos;tall_=tall;dt=Math.min(dt,.05);if(own.ok){C.x=own.x;C.y=own.y;C.z=own.z;C.lx=own.lx;C.ly=own.ly;C.lz=own.lz;}
   const cut=!started||phase!=='back'&&S.phase==='back';phase=S.phase;
     hands=S.phase==='paddle'?0:hands+dt;const on=S.phase==='ride'||S.phase==='air'||S.phase==='popup'||S.phase==='lift'||S.phase==='fall'||hands<.7/* a thumb that taps is one paddling */&&(S.phase==='paddle'||S.phase==='sit')&&S.eta<TURN.from+(rideV>0?1:0)&&S.eta>-.1&&!S.letGo;
   {const calm_=S.phase==='sit'||S.phase==='paddle';grip+=((S.phase==='sit'||S.phase==='paddle'&&(S.letGo||S.eta<-.1)?0:1)-grip)*k0(dt,calm_?2.2:6);middle+=((calm_?1:0)-middle)*k0(dt,2);}
   breath=Math.max(0,breath-dt/1.5);fly+=((S.phase==='air'?1:0)-fly)*k0(dt,4.5);
   // A big wave is seen from far behind and low down at its foot, so it stands over you; a small one from close by.
   const big=ease((H-2.8)/5.4),wide1=reduced?0:ease(Math.min(1,breath*1.6));
   far_+=(big-far_)*k0(dt,.9);
   // Which view: weights that glide in half a second. A fall is seen from outside in every view.
   {const out=S.phase==='fall'||S.phase==='back',jump=cut||C.inside>.12&&(view_===1)!==(sideK>.5)&&!out,go=(v:number,on_:boolean,t=.5)=>jump?(on_?1:0):clamp(v+(on_?dt:-dt)/t,0,1);snap_=asked=jump;
    calm=out?4:Math.max(0,calm-dt);const t=calm>0?3.9/* after a fall the lens comes back to your view slowly */:.5;sideK=go(sideK,view_===1&&!out,t);closeK=go(closeK,view_===2&&!out,t);eyesK=go(eyesK,view_===3&&!out,t);}
   const wS=ease(sideK),wC=ease(closeK),wE=ease(eyesK);C.first=wE;
   rideV=cut?0:rideV+((on?1/(S.phase==='paddle'||S.phase==='sit'?TURN.up:TURN.late):-1/TURN.down)-rideV)*k0(dt,5);ride=cut?0:clamp(ride+rideV*dt,0,1);/* turned back half way it slows down first */
   const k=(r:number)=>cut?1:1-Math.exp(-dt*r);
   D+=(S.D-D)*k(on?16:20);s+=(clamp(S.s,0,.9)-s)*k(4);
   // How far in under the lip: only the place decides, so the way in and the way out are the same line.
   const tube=on&&S.spec.hollow>=.6&&S.phase!=='fall';
   const into=tube?ease((.42-D)/.66):S.phase==='fall'?C.inside:0;C.inside=cut?0:into;
   // The middle of the tube seen from the feet: the lens hangs a little way along that line, so you see over the shoulder to the light.
   const qx=(.1615*H-P.x)*(tall?-.12:.7),qy=.462*H-P.y,qk=Math.min(1,INSIDE.over/(Math.hypot(qx,qy)||1)),side_=tall?0:1;
   const close=tube?ease((.6-D)/.7):into,deep=ease((-.15-D)/1.5),r=S.phase==='air'&&wE<.5?1:ease(ride);
   // From the surfer: waiting | chase | tunnel.
   const deeper=ease((-.75-D)/1.05),low=ease(close*1.7);const back=(1-.42*wC)*((tall?6.1:5.4)+(tall?5.6:4.6)*big+(tall?3.2:2.4)*fly*(1-into));let ex=mix(mix((tall?6.6:6.2)+3*far_,mix((tall?4.9:5.2)+2.1*big-P.x*.4,3.4+1.6*big-P.x,close),r),mix(Math.max(.42*(H/2.6),Math.min(2,P.x*.6+.55))-P.x,qx*qk,deep),into),ey=mix(mix(2.45+.3*s-P.y*.5,1.9-P.y*mix(.5,.78,big),Math.max(big,.8*fly)),mix(qy,qy*qk,deep),low);
   const gap=mix(clamp((1-.3*wC*(1-close))*(Math.min(D,S.D+(S.D-D)*1.6)+mix(.94,.6,big))*H,Math.min(2.5,.8*H),back),INSIDE.behind[side_]*(1-.3*wC),deeper),room=(S.D+1.62+S.spec.tunnelLen)*H,open_=.9*wide1*(1-into);let ez=-dir*mix(1.3,into>0?Math.max(.9,Math.min(Math.max(gap,mix(tall?6.4:3.8,INSIDE.behind[side_],deeper)*ease(into*1.7-.2)),into>.5?room:gap)):Math.min(gap+open_+(tall?1.5:.4)*S.watch.k*(1-into),Math.max(gap,(S.D+mix(.95,.62+.5*ease((S.D-.45)/.5)*S.watch.k,big))*H)/* never back to where the lip comes down */),r);
   if(wC>0){const o=wC*(1-into);ex=mix(ex,mix(4.1+.8*far_,Math.max(1.2,ex*.62),r),o);ey=mix(ey,mix(.95,.62+.2*big-P.y*.12,r),o);}
   let inTube=0;if(wS>0){// from the side: waiting, along the line of surfers with the sea coming in from one side; riding, from the open water, the whole wall behind the surfer; in the tunnel, from the mouth
    const far=(tall?7.2:6.2)+(tall?3.4:2.6)*big+2.6*fly,tube_=inTube=tube?ease((.5-S.D)/.95):0/* in there: from the middle of the tube a few steps ahead, so no wall stands between lens and board */,front=mix(Math.min(S.D+(tall?5.6:6.2)/H,Math.max(.72,S.D+4.2/H)),S.D+(tall?3.9:3.3)/H,tube_),in_=ease((.75-S.D)/.55)*(tube||S.phase==='fall'?1:0),mid=ease((.72-front)/.7);
    const sx=mix(mix(2.6,far-Math.min(P.x,3)*.45,r),mix(mix(.9*H+1.2,.2*H,mid)-P.x,Math.min(.56*H-P.x,tall?3.9:3.4),tube_),in_),sy=mix(mix(1.35,1+.18*H*big-P.y*.5,r),mix(mix(.42*H,.44*H,mid)-P.y,clamp(.43*H-P.y,-.2,.9),tube_),in_),sz=dir*mix(mix(tall?-6.6:-5.9,1.6+.8*big,r),(front-S.D)*H,in_);
    ex=mix(ex,sx,wS);ey=mix(ey,sy,wS);ez=mix(ez,sz,wS);}
   // Flying: near you.
   const pure=S.phase==='air'&&wE<.5&&!cut/* the goal itself: the soft lens makes the way there */;aw=cut?0:pure?1:clamp(aw+(S.phase==='air'?dt/.47:S.phase==='fall'?-dt/.5:-dt/1.3),0,1);over+=((S.phase==='air'&&S.air.over>.12?1:0)-over)*k0(dt,9);const wA=ease(aw)*(1-wE),mx=P.x+S.normal.x*.65,my=P.y+S.normal.y*.65,mz=P.z+S.normal.z*.65;
   if(S.phase==='air'){gx_=S.landing.x-mx;gy_=S.landing.y-my;gz_=S.landing.z-mz;}else{const q=1-k0(dt,4);gx_*=q;gy_*=q;gz_*=q;}
   if(wA>0){beside(S,wS,wC,aspect);ex=mix(ex,jump_.x+mx-P.x,wA);ey=mix(ey,jump_.y+my-P.y,wA);ez=mix(ez,jump_.z+mz-P.z,wA);}
   // Looking at: the horizon behind the surfer | the wall ahead | the exit.
   const lz=dir*(EXIT.D-S.D)*H;
   let ax=mix(mix(-13,mix(-.7-P.x*.3,-.05,close),r),mix(mix(.05,-P.x-(tall?.5:.2),deep),EXIT.x*H-P.x,C.first),into),ay=mix(mix(.75,.95,r),mix(.75,EXIT.y*H-P.y,deep),into),az=dir*mix(mix(tall?2.3:.8,mix(tall?4.2:4.6,1.2,close),r),mix(1.2,Math.max(5,Math.abs(lz)+3),deep),into);
   if(wS>0){ax=mix(ax,mix(-.4,-P.x*.12,r),wS);ay=mix(ay,mix(.75,.55+.1*H*big*(1-into),r),wS);az=mix(az,dir*(mix(tall?1.2:2.4,tall?.3:1.1,r)*(1-.8*into)-(tall?1.15:.7)*inTube)/* in there it looks a little past you, into the round of the tunnel */,wS);}
   // Out in front of the wave, or falling: look at the surfer first.
   stray+=((S.phase==='fall'?1:Math.max(ease((.12-S.s)/.35)*close,.8*S.foamNear*into))-stray)*k(8);let tx0=mix(ax,S.phase==='fall'?0:-P.x*.2,stray);const ty0=mix(ay,S.phase==='fall'?.35:.7,stray);let tz0=mix(az,dir*.5,stray*.9);const w0=S.watch.k*(1-into)*(1-stray)*r*(1-.7*wS);tx0=mix(tx0,(S.watch.x-P.x)*.5+(tall?.5:-.2),w0*.9);tz0=mix(tz0,S.watch.z*.5,w0*.9);
   mid_=cut?0:clamp(mid_+(S.phase==='kickout'?dt/1.5:-dt/3),0,1);if(tall)tz0=mix(tz0,Math.sign(dir)*Math.min(Math.abs(tz0),1.6),ease(mid_)*(1-wS)*(1-stray));/* upright: over the back you come to the middle, there is no wall ahead to look at any more */
   const q=snap_||pure?1:k(into>0&&into<1?45:mix(14,22,wA));let nx=ox+(ex-ox)*q,ny=oy+(ey-oy)*q,nz=oz+(ez-oz)*q;
   if(!cut&&!snap_&&!pure){const m=Math.hypot(nx-ox,ny-oy,nz-oz),most=(hand_>0?6:CAMERA.slide+6*wA)*dt;hand_=Math.max(0,hand_-dt);if(m>most){const f=most/m;nx=ox+(nx-ox)*f;ny=oy+(ny-oy)*f;nz=oz+(nz-oz)*f;}}
   ox=nx;oy=ny;oz=nz;
   let x=P.x+ox,y=P.y+oy;let z=P.z+oz,De=S.D+dir*oz/H;
   // Never in the water: over the hill outside, in the middle of the tunnel inside.
   {const need=Math.max(0,mix(hill(De,x,S,.75)-14*close,wA>0?hill(De,x,S,.8,2.2):0,wA)-y);lift=cut||pure?need:need>lift?Math.min(need,lift+24*dt):Math.max(need,lift-(on&&S.phase!=='paddle'?20:7)*dt);y+=lift;}// waiting: down again softly, also when that wave has gone

   // Paddling into a wave the lens still floats up with it; only once you stand it sinks to its place behind you.
   up=cut?0:S.phase==='sit'||S.phase==='duck'/* DUCK hook */||S.phase==='paddle'||S.phase==='kickout'?Math.max(0,up-dt/2.6):Math.min(1,up+dt/1.22);const u=pure?1:ease(up);
   if(u<1){const h=swell(x,De,S)+sea(x,z,S);if(S.waveNo!==waveNo||cut){carry=cut?0:float_-h;waveNo=S.waveNo;}/* the next wave takes over without a step */carry*=Math.exp(-dt*.9);float_=cut?h:float_+(h+carry-float_)*k(30);y=mix(float_,y,u);}
   // Out over the back: the lens climbs with you and looks over the crest, so the wave never stands between you.
   {const on_=S.phase==='kickout'&&S.pt>.15&&P.x>-1.1*H?1:0;crest=cut?0:clamp(crest+(on_?dt/1.3:-dt/(2.9+.22*H)),0,1);const q=ease(crest);if(q>0&&wE<1)y+=Math.max(0,.98*H+2.4-y)*q*(1-wE)*(1-wS*.5);}
   // A broken wave rolls through under you: the lens goes up and closer, so that you, the sea and the next wave are seen, not the back of the white water.
   {const on_=S.duck.guest&&(S.phase==='sit'||S.phase==='paddle')&&S.x<4*H&&S.x>-3.2*H?1:0;foamy=cut?on_:clamp(foamy+(on_?dt/1:-dt/1.4),0,1);const q=ease(foamy);if(q>0){const n=tall?.72:1;y+=(tall?1.75-.4*wC:.75)*q;x=mix(x,P.x+(x-P.x)*n,q);z=mix(z,P.z+(z-P.z)*n,q);}}
   y=Math.max(y,.4);
   own_=clamp(own_+(S.phase==='sit'||S.phase==='paddle'||S.phase==='kickout'?-dt/2.2:dt/.7),0,1);
   if(wE>0){// the surfer's own eyes: over the front foot, the nose of the board and the hand in the lower part of the picture. A flip turns the board, never the world.
    const want=S.phase==='sit'?1.02:S.phase==='paddle'||S.phase==='lift'?.72:S.phase==='popup'?mix(.75,1.27,ease(S.pt/.3)):1.27-.46*S.tube;eh+=(want-eh)*k(S.phase==='popup'?18:6);
    const a=mix(.6,.4,into);let ux=S.normal.x*a,uy=S.normal.y*a+1-a;const m=eh/(Math.hypot(ux,uy)||1);ux*=m;uy*=m;x=mix(x,P.x+ux+S.nose.x*.1*r,wE);y=mix(y,P.y+(S.phase==='sit'||S.phase==='paddle'||S.phase==='duck'?S.foamUp:0)+uy+S.nose.y*.1*r+.5*fly*Math.abs(Math.sin(S.air.flip/2)),wE);z=mix(z,P.z+S.nose.z*.1*r-dir*(tall?EYE:.2)*into,wE);/* in the tunnel a step back from the way out: board and exit fit into a narrow picture together */if(S.phase==='air'){/* you lean out over the side to see where you come down: the board is not in the way */const q=ease((S.airU-.2)/.3)*Math.min(1,(1-S.airU)/.2)*wE;x+=.62*q;y+=.1*q;}De=S.D+dir*(z-P.z)/H;}
   // A fall: the lens eases back and up over the open sea and shows all of it from outside; from inside the tunnel it only gives way towards the mouth.
   if(S.phase!=='fall'){const l=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1);hx_=(C.lx-C.x)*l;hy_=(C.ly-C.y)*l;hz_=(C.lz-C.z)*l;}
   if(S.phase!=='fall')fallAir=S.phase==='air';if(S.phase!=='fall')fallSide=wA>.3&&(P.z-z)*dir>0?-1:1;// out of a jump it stays on its side of you: crossing over your head would whirl the picture round
   if(S.phase==='fall'&&!cut){const g=(pz-C.z)*dir,calm_=wE>0&&fallAir?1.7*ease(S.pt/.14):ease(S.pt/.5);if(C.inside>.12){x=C.x;y=C.y;const want=wS>.5?Math.min(g,-3.2)/* from the side it stands ahead of you, towards the mouth, and stays there: on its way to behind you it went right through you, and most of the fall was out of the picture (Dec 29 2026) */:Math.max(g,Math.min(4,room));z=P.z-dir*(g+(want-g)*k(5*ease(S.pt/.3)));/* it starts softly: from your own eyes it leapt off with 28 cm in the first picture (Dec 28 2026) */}
    else{const far=(tall?5.6:5)+.35*H,fx=C.x-P.x,fy=C.y-P.y,fz=-g*dir;x=P.x+fx+(far*.8-fx)*k(5*calm_);y=P.y+fy+(1.3+far*.2-fy)*k(5*calm_);z=P.z+fz+(dir*far*.45*fallSide-fz)*k(5*calm_);}De=S.D+dir*(z-P.z)/H;}
   C.z=z;pz=P.z;
   // Into the tunnel and out of it the lens goes through the mouth, under the lip's edge: where the falling lip closes the way it stays on its side, further along until it is in, under it until it is out
   // (on a small wave every third way in or out was a cut, Dec 27 2026).
   {const T=S.spec.tunnelLen,edge=()=>waveAt(De,MOUTH.edge,S.waveTime,S.spec,w).pos;if(S.phase==='ride'&&wE<.5&&wS<.5&&stageOf(De,T)>1.9){let e=edge(),ex=e.x,ey=e.y;
     if(!under&&into>0&&ey<MOUTH.high&&x>ex-MOUTH.off){for(let k=0;k<40&&ey<MOUTH.high;k++){De+=.03;e=edge();ex=e.x;ey=e.y;}z=P.z+dir*(De-S.D)*H;oz=z-P.z;}
     if(under&&ey<MOUTH.high&&x>ex-MOUTH.off)held=1;else held=Math.max(0,held-dt/.28);x+=(Math.min(x,ex-MOUTH.off)-x)*ease(held);
     y=Math.min(y,Math.max(MOUTH.low,ey-.45+1.3*Math.max(0,Math.abs(x-ex)-.5)));under=x<ex&&(under||into>.05);C.z=z;}else{under=false;held=0;}}
   for(let i=0;i<3;i++){const t=nearestT(De,x,y,S.spec,.02,1);waveAt(De,t,S.waveTime,S.spec,w);const n=1/(Math.hypot(w.normal.x,w.normal.y)||1),vx=w.normal.x*n,vy=w.normal.y*n,away=(x-w.pos.x)*vx+(y-w.pos.y)*vy;
    if(away<CAMERA.clear){x+=vx*(CAMERA.clear-away);y+=vy*(CAMERA.clear-away);}else break;}
   C.x=x;C.y=y;
   {const a=x-P.x,b=y-P.y,c=C.z-P.z;if(!cut&&!snap_&&!pure&&S.phase!=='fall'&&Math.hypot(a-rx,b-ry,c-rz)>.9&&!dryWay(S,rx,ry,rz,a,b,c))snap_=true;/* no dry way there: a clean cut */rx=a;ry=b;rz=c;}
   let tx=P.x+tx0-C.x,ty=P.y+ty0-C.y,tz=P.z+tz0-C.z;const l=1/(Math.hypot(tx,ty,tz)||1);tx*=l;ty*=l;tz*=l;
   if(wE>0){const n=S.nose,a=.72*(1-into)+.45*into,ride_=ease(own_);let vx=n.x*mix(1,a,ride_),vz=n.z*mix(1,a,ride_)+dir*(1-a)*ride_;if(into>0){const gx=EXIT.x*H-C.x,gz=dir*Math.max(4,(EXIT.D-S.D)*H),g=1/Math.hypot(gx,gz);vx=mix(vx,gx*g,into);vz=mix(vz,gz*g,into);}// the nose of the board stays in the lower part of the picture, wherever it points
    const h=Math.tan(C.fov*Math.PI/360),bx=P.x+n.x*.95-C.x,by=P.y+n.y*.95+.06-C.y,bz=P.z+n.z*.95-C.z,yn=Math.atan2(bx,bz),pn=Math.atan2(by,Math.hypot(bx,bz)),wide_=Math.atan(mix(.5,EDGE,into)*h*aspect);let d=Math.atan2(vx,vz)-yn;d-=Math.round(d/6.2832)*6.2832;let off=clamp(d,-wide_,wide_);if(into>0&&deep>0){/* the board points into the wall: deep inside the way out stays in the picture, the nose may leave it */let e=Math.atan2(EXIT.x*H-C.x,dir*Math.max(4,(EXIT.D-S.D)*H))-yn;e-=Math.round(e/6.2832)*6.2832;const room_=Math.atan(.84*h*aspect);off=mix(off,clamp(off,e-room_,e+room_),Math.min(1,deep*2.5)*into);}const yaw0=yn+off,pe=Math.atan(Math.tan(pn)/Math.cos(off)),p0=clamp(clamp(n.y*.3,-.22,.2)-(tall?.24:.2),pe+Math.atan(.36*h),pe+Math.atan(mix(.78,1,into)*h));// a jump: a turn swings the world gently to and fro, a flip looks up and over, and before you come down you look for the ring
    const j=ease(aw),lx_=P.x+gx_+S.normal.x*.65-C.x,ly_=P.y+gy_+S.normal.y*.65-C.y,lz_=P.z+gz_+S.normal.z*.65-C.z,early=S.phase==='air'?ease(S.pt/.1)*Math.min(1,(1-S.airU)/.12):0/* the look sinks at once: nose of the board and landing place lie low */,down=S.phase==='air'?ease((S.airU-.05)/.3)*Math.min(1,(1-S.airU)/.12):0;let dr=Math.atan2(lx_,lz_)-yaw0;dr-=Math.round(dr/6.2832)*6.2832;
    const yaw=yaw0+j*(.3*(1-down)*Math.sin(S.air.spin)+.35*down*clamp(dr,-.8,.8)),p=mix(p0-.24*early,Math.max(-.8,Math.min(p0-.16*early,Math.atan2(ly_,Math.hypot(lx_,lz_))+Math.atan(.66*h))),Math.max(down,early))+.2*j*Math.sin(Math.abs(S.air.flip)/2)*(1-down*.8),c=Math.cos(p);tx=mix(tx,Math.sin(yaw)*c,wE);ty=mix(ty,Math.sin(p),wE);tz=mix(tz,Math.cos(yaw)*c,wE);const e=1/(Math.hypot(tx,ty,tz)||1);tx*=e;ty*=e;tz*=e;}
   // Waiting: the horizon keeps almost still, it only gives way as far as the surfer needs to stay in the lower half of the picture.
   if(r<1&&wE<1){const keep=ty,f=Math.hypot(tx,tz)||1,h=Math.tan(C.fov*Math.PI/360),a=Math.atan2(P.y+.45-C.y,Math.hypot(P.x-C.x,P.z-C.z)),low=a-Math.atan(.02*h),high=Math.atan2(P.y-C.y,Math.hypot(P.x-C.x,P.z-C.z))+Math.atan((tall?.62:.74)*h);{const go=(clamp(WAIT.look,Math.min(low,high),high)-pitch)*k(7),most=S.phase==='sit'||S.phase==='paddle'&&(S.letGo||S.eta>1.75||S.eta<-.1)/* paddling between waves */?.345*Math.cbrt(Math.max(1,S.spec.H/2.8))*dt:9;pitch+=clamp(go,-most,most);}/* a giant that lifts you: the look follows, never faster than this */const c=mix(mix(pitch,Math.atan2(ty,f),r),Math.atan2(keep,f),wE),m=Math.cos(c)/f;tx*=m;tz*=m;ty=Math.sin(c);}else pitch=Math.asin(clamp(ty,-1,1));
   // Whatever happens, the surfer stays in the picture: the look turns only as far away from them as the picture is wide.
   {const i_=into*(1-wS),sx=P.x-C.x,sz=P.z-C.z,a=Math.atan2(tz*sx-tx*sz,tx*sx+tz*sz),most=Math.atan(Math.tan(C.fov*Math.PI/360)*aspect*mix(mix(mix(tall?.5+.12*S.watch.k:.7,.62,close),.25,middle*(1-wS))*(1-.4*fly)*(1-.5*stray*(S.phase==='fall'?1:0)),1,i_))-i_*Math.atan(mix(tall?1:1.05,.4+.8*Math.abs(S.nose.x*sz-S.nose.z*sx)/(Math.hypot(sx,sz)||1)/* as much room as the board needs, lengthwise or across */,deep)/Math.hypot(sx,sz)),q=(Math.abs(a)>most?a-Math.sign(a)*most:0)*Math.max(0,1-C.first);if(q){const c=Math.cos(q),n=Math.sin(q),nx=tx*c+tz*n;tz=tz*c-tx*n;tx=nx;}}
   // Upright the picture is narrow: the whole board from nose to tail, too (on a small wave its tail lay on the edge for seconds next to the tunnel, Dec 28 2026).
   if(tall&&S.phase==='ride'&&deep<1&&wE<1){const half=Math.atan(Math.tan(C.fov*Math.PI/360)*aspect*.96),end=(e:number)=>{const x=P.x+S.nose.x*e-C.x,z=P.z+S.nose.z*e-C.z;return Math.atan2(tz*x-tx*z,tx*x+tz*z);},a=end(.97),b=end(-.97),lo=Math.max(a,b)-half,hi=Math.min(a,b)+half,q=(lo>hi?(lo+hi)/2:clamp(0,lo,hi))*(1-deep)*(1-wE);if(q){const c=Math.cos(q),n=Math.sin(q),nx=tx*c+tz*n;tz=tz*c-tx*n;tx=nx;}}
   // While you fly, the place where you come down stays in the picture, above the help line and the button.
   let tight=0;if(fly>.02&&S.phase==='air'&&wE<.5&&wA<.01){const L=S.landing,f=Math.hypot(tx,tz)||1,far=((L.x-C.x)*tx+(L.z-C.z)*tz)/f;if(far>1){const hx=P.x+S.normal.x*1.3-C.x,hz=P.z+S.normal.z*1.3-C.z,tallest=Math.atan2(Math.max(P.y+.2,P.y+S.normal.y*1.3+.12)-C.y,Math.hypot(hx,hz))-Math.atan2(L.y-C.y,far);/* head and landing both in: the lens opens for it */tight=clamp(Math.atan(Math.tan(Math.max(0,tallest))/(ROOM.top[side_]+.38))*114.6-(tall?66:50)-wide-7*wide1,0,24);const want=Math.atan2(L.y-C.y,far)+Math.atan((tall?.25:.35)*Math.tan(C.fov*Math.PI/360)),have=Math.atan2(ty,f);if(have>want){const a=have+(want-have)*ease(fly*1.4),c=Math.cos(a)/f;tx*=c;tz*=c;ty=Math.sin(a);}}}
   if(wA>0){// you a little above the middle, the ring over the buttons; sideways both, you first
    const h=Math.tan(C.fov*Math.PI/360),hx=mx-C.x,hz=mz-C.z,hd=Math.hypot(hx,hz)||1,qx=mx+gx_-C.x,qz=mz+gz_-C.z,you=Math.atan2(my-C.y,hd),f=Math.max(.5,(qx*hx+qz*hz)/hd),ring=Math.atan2(my+gy_-C.y,f),off=Math.atan2(qx*hz-qz*hx,Math.max(.5,qx*hx+qz*hz))/* + = clockwise seen from above ... */;
    const soon=S.phase==='air'?ease(S.pt/.3):1,way=S.phase==='air'?1-ease((S.airU-.4)/.2):0/* the lens is still on its way to you: the ring first *//* you first, then the ring as well */,calm_=you-Math.atan(.12*h),p=mix(calm_,Math.max(Math.min(calm_,ring+Math.atan((jump_.ring-.27*way)*h)),you-Math.atan((jump_.head+.48*way)*h)),soon),side=Math.atan((tall?.5:.66)*h*Math.min(aspect,1.7)),turn=clamp(Math.sign(off)*Math.max(0,Math.abs(off)-side)*soon,-Math.atan((tall?.5:.42)*h*aspect),Math.atan((tall?.5:.42)*h*aspect)),yaw=Math.atan2(hx,hz)+turn,c=Math.cos(p),jx=Math.sin(yaw)*c,jz=Math.cos(yaw)*c;tx=mix(tx,jx,wA);ty=mix(ty,Math.sin(p),wA);tz=mix(tz,jz,wA);const l1=1/(Math.hypot(tx,ty,tz)||1);tx*=l1;ty*=l1;tz*=l1;}
   // And up and down: the head stays under the writing, the board above the buttons, wherever a jump goes.
   {const f=Math.hypot(tx,tz)||1,have=Math.atan2(ty,f),a=inRoom(have,S);if(a!==have){const c=Math.cos(a)/f;tx*=c;tz*=c;ty=Math.sin(a);}}
   // In the tunnel of a giant, upright, surfer and way out stand too far apart for the picture: the lens opens for both.
   if(tall&&deep>.05&&S.phase==='ride'){const gx=EXIT.x*H-C.x,gz=P.z+dir*(EXIT.D-S.D)*H-C.z,e=Math.abs(Math.atan2(gz*dx-gx*dz,gx*dx+gz*dz))/* against what is really seen, not against where the look wants to go */;const base=(C.fov-fit)/114.6,x_=Math.tan(Math.min(e,1.2))/(Math.tan(base)*aspect)/* 1 = at the edge */;if(x_>OPEN)tight=Math.max(tight,ease((-1.6-S.D)/.3)*(1-wE)*(1-wS)*Math.min(1,(x_-OPEN)/.04)*clamp((Math.atan(Math.tan(base)*x_/.947)-base)*114.6,0,16));}
   // A fall seen from your own eyes begins with the lens in your head: it looks on ahead until it has backed off far enough to see you, never straight down at empty water.
   if(S.phase==='fall'&&!cut){const near_=1-ease((Math.hypot(P.x-C.x,P.y+.3-C.y,P.z-C.z)-1)/1.3);if(near_>0){const q=k(3);hx_+=(0-hx_)*q;hy_+=(-.22-hy_)*q;hz_+=(dir*.975-hz_)*q;/* from where you were looking */tx=mix(tx,hx_,near_);ty=mix(ty,hy_,near_);tz=mix(tz,hz_,near_);const l2=1/(Math.hypot(tx,ty,tz)||1);tx*=l2;ty*=l2;tz*=l2;}}
   fit+=(tight-fit)*k(tight>fit?(deep>.5?18:9):deep>.5?5:3);
   let used=0;if(cut||snap_||pure){dx=tx;dy=ty;dz=tz;}else{const free=S.phase==='sit'||S.phase==='paddle'||S.phase==='kickout',g=k(wE>.5?(free?6.1:S.phase==='fall'?12:18):S.phase==='fall'?18:mix(mix(mix(9+9*close,16,middle*(1-wE)),20,wS),24,wA));let vx=dx+(tx-dx)*g,vy=dy+(ty-dy)*g,vz=dz+(tz-dz)*g;const m=1/(Math.hypot(vx,vy,vz)||1);vx*=m;vy*=m;vz*=m;
    const turn=Math.acos(clamp(vx*dx+vy*dy+vz*dz,-1,1)),full=Math.min(S.phase==='fall'?9:4.4,CAMERA.swing+1.3*wE+.8*wS+(S.phase==='fall'?2.6:0)),slow=mix(1.02,1.5,wE),scene=S.phase==='kickout'||S.phase==='lift'||S.phase==='popup'||S.phase==='ride'&&into<=0?1-ease((S.phase==='ride'?S.rideTime-1.4:0)/1.4)/* the first hard turn on your feet: 168 deg/s in your own eyes with .8 s (Dec 27 2026) */:S.phase==='fall'&&wE>.5&&!fallAir?1-ease((S.pt-.7)/.6)/* thrown out of your own eyes: the head comes round, it is not whipped */:0,most=(free&&wE>.5?Math.min(1.5,spun+6.2*dt/* the head starts softly */):Math.min(full,mix(full,Math.min(slow,spun+6.2*dt),scene)))/* from one scene to the next the look comes round, it does not whip */*dt;spun=Math.min(turn,most)/Math.max(1e-4,dt);if(turn>most){const f=most/turn;vx=dx+(vx-dx)*f;vy=dy+(vy-dy)*f;vz=dz+(vz-dz)*f;const e=1/Math.hypot(vx,vy,vz);vx*=e;vy*=e;vz*=e;}
    if(dt>0){// waiting in your own eyes the head starts, stops and changes its way softly (rad/s of the look, held together as one)
     let ax=(vx-dx)/dt,ay=(vy-dy)/dt,az_=(vz-dz)/dt;if(free&&wE>.5){const w=Math.min(1,most/dt/(Math.hypot(wx_,wy_,wz_)||1)),bx=ax-wx_*w,by=ay-wy_*w,bz=az_-wz_*w,b=Math.hypot(bx,by,bz),q=Math.min(1,12*dt/(b||1));ax=wx_*w+bx*q;ay=wy_*w+by*q;az_=wz_*w+bz*q;vx=dx+ax*dt;vy=dy+ay*dt;vz=dz+az_*dt;const e=1/Math.hypot(vx,vy,vz);vx*=e;vy*=e;vz*=e;}wx_=ax;wy_=ay;wz_=az_;}
    used=free&&wE>.5?Math.acos(clamp(vx*dx+vy*dy+vz*dz,-1,1)):Math.min(turn,most);dx=vx;dy=vy;dz=vz;}
   {const f=Math.hypot(dx,dz)||1,have=Math.atan2(dy,f),a=inRoom(have,S,.07);if(a!==have&&!cut){const m=Math.min(CAMERA.swing*dt,Math.max(0,4.4*dt-used))/* both turns together: never a jerk */,c0=have+clamp(a-have,-m,m),c=Math.cos(c0)/f;dx*=c;dz*=c;dy=Math.sin(c0);}}
   if((S.phase==='sit'||S.phase==='paddle'&&(S.letGo||S.eta<-.1))&&wE<.5&&!cut&&!snap_&&seen_>-9){/* a wave lifts you while the lens is still close: the look follows you up softly */const f=Math.hypot(dx,dz)||1,m=.33*Math.cbrt(Math.max(1,H/2.8))*dt,have=Math.atan2(dy,f),c0=seen_+clamp(have-seen_,-m,m),c=Math.cos(c0)/f;dx*=c;dz*=c;dy=Math.sin(c0);}
   seen_=Math.atan2(dy,Math.hypot(dx,dz)||1);
   if(wE>.5&&!cut&&!snap_&&S.phase!=='air'&&S.phase!=='fall'&&S.phase!=='back'){// your own eyes follow the nose of the board down before it leaves the picture at the foot
    const n=S.nose,bx=P.x+n.x*.9-C.x,by=P.y+n.y*.9+.05-C.y,bz=P.z+n.z*.9-C.z,f=Math.hypot(dx,dz)||1,along=Math.max(.2,(bx*dx+bz*dz)/f),have=Math.atan2(dy,f),h_=Math.tan(C.fov*Math.PI/360),want=Math.max(Math.atan2(by,along)+Math.atan(.97*h_),into>.5?Math.atan2(EXIT.y*H-C.y,Math.max(1,Math.abs(EXIT.D-S.D)*H))-Math.atan(.93*h_):-9/* the way out stays in as well */);if(have>want){const top=S.phase==='ride'?mix(mix(1.8,.6,ease(aw)),Math.max(.25,1.45-used/dt)/* up on your feet: both turns share one speed (168 deg/s together, Dec 27 2026) */,1-ease((S.rideTime-1.2)/.8)):S.phase==='popup'||S.phase==='duck'?.2:Math.max(0,Math.min(.45,1.2-used/dt))/* a wave tips the board under you */;nod=Math.min(top,nod+14*dt);const c0=have-Math.min(have-want,nod*dt),c=Math.cos(c0)/f;dx*=c;dz*=c;dy=Math.sin(c0);}else nod=0;}else nod=0;
   C.lx=C.x+dx;C.ly=C.y+dy;C.lz=C.z+dz;
   wide+=((reduced?0:clamp((S.v/S.spec.peelSpeed-1)*7,0,5)+into*5)-wide)*k(2.4);
   // Where the way in under the lip is narrow the lens comes close: then it opens, so board and bean fit.
   near+=((on&&wE<.5?clamp((4-Math.hypot(P.x-C.x,P.y+.6-C.y,P.z-C.z))/1.6,0,1)*(1-.6*deep):0)-near)*k(7);C.fov=mix((tall?66+8*deep*(1-wS):50+4*wS)+wide+7*wide1+(tall?15:10)*near+fit+9*wC*(1-.5*into),(tall?88+9*into:76)+wide*.5*(1-into),wE);if(wA>0)C.fov=mix(C.fov,jump_.fov,wA);{const want=reduced||C.first>.1||wS>.1?0:clamp(-S.thRate*.028*dir,-.09,.09)*(1-into)*(S.phase==='ride'?1:0);C.roll+=clamp((want+wE*ease(aw)*.1*Math.sin(S.air.spin)-C.roll)*k(3.2),-.35*dt,.35*dt);if(cut)C.roll=0;}C.cut=cut||snap_;soft(S,dt,aspect,cut||asked);even(S,dt);started=true;
  },
 };
}
