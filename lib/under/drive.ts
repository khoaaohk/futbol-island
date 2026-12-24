/**
 * The submarine as numbers: call it, climb in, drive, climb out. Pure (no three.js, no DOM, no clock).
 *   toggle()        swim -> it comes to you, you climb in -> you drive; and the other way round. Any moment is fine: a press while you
 *                   climb is kept and done right after.
 *   hold            drives where the nose looks; the same thumb as swimming, only heavier: it leans into turns and glides on
 *   air             never runs out in here, and your own breath is full again after a few seconds
 * It writes where "you" are into the swim's own state, so the eye, the fish and the finds need not know what you travel in.
 */
import {SWIM,type SwimInput,type SwimState} from './swim';
export const SUB={top:8.4,go:1.15,coast:.8,turn:1.3,turnEase:3.6,pitch:.8,pitchEase:2.5,lift:1.3,/** Its middle when it floats: the dome is out. */rest:-.62,/** Middle over the floor. */gap:1.14,hard:.98,body:1.1,fill:5,come:.8,board:.7,leave:1.0,/** Past this it does not drive over, it comes out of the blue. */far:38} as const;
export type SubMode='swim'|'in'|'sub'|'out';
export type SubState={mode:SubMode;/** It has been called at least once. */here:boolean;x:number;y:number;z:number;yaw:number;pitch:number;roll:number;yawV:number;speed:number;power:number;/** 0 shut .. 1 open. */hatch:number;/** The body on its way in or out. */body:{x:number;y:number;z:number;/** 0 swimming .. 1 seated. */seat:number;/** 0 flat .. 1 upright. */up:number};/** 0..1 how much something is in the way. */blocked:number};
export type SubPlace={floor(x:number,z:number):number;/** Push the point out of everything solid (writes p). */push(p:{x:number;y:number;z:number},r:number):void;limit:{x:number;z:number;rx:number;rz:number}};
export type SubEvent='sub-come'|'sub-in'|'sub-out'|'sub-tight'|'sub-bump';
/** Where the diver sits, over the middle of the hull. */
export const SEAT=.80;
type P3={x:number;y:number;z:number};
const smooth=(k:number)=>{k=Math.max(0,Math.min(1,k));return k*k*(3-2*k);},ease=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k)),turnTo=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),mix=(a:number,b:number,k:number)=>a+(b-a)*k;
/** From a (moving at v) to b (standing) in T seconds. */
const glide=(a:number,v:number,b:number,t:number,T:number)=>{const u=Math.min(1,t/T),q=u*u,c=q*u;return a*(2*c-3*q+1)+v*T*(c-2*q+u)+b*(3*q-2*c);};
export function createSubmarine(place:SubPlace,s:SwimState,on:(e:SubEvent)=>void=()=>{}){
 const h:SubState={mode:'swim',here:false,x:0,y:-99,z:0,yaw:0,pitch:0,roll:0,yawV:0,speed:0,power:0,hatch:0,body:{x:0,y:0,z:0,seat:0,up:0},blocked:0};
 const p:P3={x:0,y:0,z:0},q:P3={x:0,y:0,z:0},from:P3={x:0,y:0,z:0},v0:P3={x:0,y:0,z:0},A:P3={x:0,y:0,z:0},C:P3={x:0,y:0,z:0},to:P3={x:0,y:0,z:0},E:P3={x:0,y:0,z:0};
 let t=0,T1:number=SUB.come,yawIn=0,again=false,hit=false;
 /** The lowest its middle may be: room under the belly, the nose and the tail. */
 const low=(x:number,z:number,yaw:number)=>{const a=Math.sin(yaw)*1.15,b=Math.cos(yaw)*1.15;return Math.max(place.floor(x,z)+SUB.gap,place.floor(x+a,z+b)+SUB.gap-.28,place.floor(x-a,z-b)+SUB.gap-.28);};
 /** Out of everything solid, over the floor, under the water line. false = there is no room here. */
 const settle=(o:P3,yaw:number)=>{for(let k=0;k<6;k++){place.push(o,SUB.body);o.y=Math.min(SUB.rest,Math.max(o.y,place.floor(o.x,o.z)+SUB.hard));}
  if(place.floor(o.x,o.z)+SUB.hard>SUB.rest+.001)return false;q.x=o.x;q.y=o.y;q.z=o.z;place.push(q,SUB.body-.04);void yaw;return Math.hypot(q.x-o.x,q.y-o.y,q.z-o.z)<.02;};
 /** One step of the hull through the water. `i` null = nobody drives. */
 const move=(dt:number,i:SwimInput|null,brake:number)=>{const S=SUB,hold=!!i&&i.hold,ix=hold?Math.max(-1,Math.min(1,i!.x)):0,iy=hold?Math.max(-1,Math.min(1,i!.y)):0;
  h.yawV=ease(h.yawV,-ix*Math.abs(ix)**.35*S.turn,S.turnEase,dt);h.yaw+=h.yawV*dt;h.power=ease(h.power,hold?1:0,3,dt);
  h.pitch=ease(h.pitch,iy*S.pitch,hold?S.pitchEase:1.3,dt);h.roll=ease(h.roll,-h.yawV*.36*Math.min(1,.25+h.speed/5),3.4,dt);
  h.speed=hold?ease(h.speed,S.top*(1-.24*Math.abs(ix)),S.go,dt):h.speed*Math.exp(-dt*brake);
  const c=Math.cos(h.pitch);let vx=Math.sin(h.yaw)*c*h.speed,vz=Math.cos(h.yaw)*c*h.speed;const vy=Math.sin(h.pitch)*h.speed+iy*S.lift*(1-Math.min(1,h.speed/S.top));
  // the edge of this stretch: the way out closes softly and the nose comes round
  const L=place.limit,ex=(h.x-L.x)/L.rx,ez=(h.z-L.z)/L.rz,r=Math.hypot(ex,ez),edge=smooth((r-.86)/.13);
  if(edge>0){let nx=ex/L.rx,nz=ez/L.rz;const l=Math.hypot(nx,nz);nx/=l;nz/=l;const out=Math.max(0,vx*nx+vz*nz)*edge+1.6*edge*edge;vx-=nx*out;vz-=nz*out;if(h.speed>.5)h.yaw+=turnTo(h.yaw,Math.atan2(-nx,-nz))*Math.min(1,dt*edge*1.3);}
  const x0=h.x,y0=h.y,z0=h.z;p.x=x0+vx*dt;p.y=y0+vy*dt;p.z=z0+vz*dt;
  // too shallow ahead: along the shore, not onto it
  if(place.floor(p.x,p.z)+S.hard>S.rest){if(place.floor(x0,p.z)+S.hard<=S.rest)p.x=x0;else if(place.floor(p.x,z0)+S.hard<=S.rest)p.z=z0;else{p.x=x0;p.z=z0;}}
  const bx=p.x,by=p.y,bz=p.z;
  if(!settle(p,h.yaw)){p.x=x0;p.y=y0;p.z=z0;if(!settle(p,h.yaw)){p.x=x0;p.y=y0;p.z=z0;}}
  const px=p.x-bx,pz=p.z-bz,py=p.y-by,f=low(p.x,p.z,h.yaw);if(p.y<f&&f<S.rest)p.y=Math.min(S.rest,ease(p.y,f,9,dt));
  if(p.y<f+.05&&h.pitch<0)h.pitch=ease(h.pitch,0,5,dt);if(p.y>=S.rest-.02&&h.pitch>0)h.pitch=ease(h.pitch,0,6,dt);
  // something in the way: it loses way, and the nose slides off along it
  const want=Math.hypot(vx,vz)*dt,got=Math.hypot(p.x-x0,p.z-z0),stop=want>.004?Math.max(0,Math.min(1,1-got/want)):0;h.blocked=ease(h.blocked,stop,10,dt);
  if(stop>.08&&Math.hypot(px,pz)>1e-4){h.speed*=Math.exp(-dt*3.2*stop);const side=Math.cos(h.yaw)*px-Math.sin(h.yaw)*pz;h.yaw+=(side>=0?1:-1)*Math.min(1,.35+stop)*.9*dt;}
  if(stop>.45&&h.speed>3&&!hit){hit=true;on('sub-bump');}else if(stop<.1)hit=false;void py;
  h.x=p.x;h.y=p.y;h.z=p.z;s.vx=(h.x-x0)/dt;s.vy=(h.y-y0)/dt;s.vz=(h.z-z0)/dt;return edge;};
 /** Room for the hull near the swimmer: right under you, else a step to the side. */
 const spot=()=>{const f=Math.sin(s.yaw),g=Math.cos(s.yaw),lead=.35;for(const [a,b] of [[0,0],[2.2,0],[0,2.2],[0,-2.2],[-2.2,0],[3,3],[3,-3],[-3,3],[-3,-3],[5,0],[-5,0]]){to.x=s.x+s.vx*lead+f*a+g*b;to.z=s.z+s.vz*lead+g*a-f*b;to.y=s.atTop?SUB.rest:s.y-.9;const x=to.x,z=to.z,y=Math.max(to.y,place.floor(x,z)+SUB.gap),L=place.limit;
   if(Math.hypot((x-L.x)/L.rx,(z-L.z)/L.rz)>1)continue;to.y=Math.min(SUB.rest,Math.max(to.y,low(x,z,s.yaw)));if(settle(to,s.yaw)&&Math.hypot(to.x-x,to.z-z)<1.1&&Math.abs(to.y-Math.min(y,SUB.rest))<1.6)return true;}return false;};
 const call=(prefer:number)=>{if(!spot()){on('sub-tight');return;}
  from.x=s.x;from.y=s.y;from.z=s.z;v0.x=s.vx;v0.y=s.vy;v0.z=s.vz;yawIn=s.yaw;const fx=Math.sin(yawIn),fz=Math.cos(yawIn),d=h.here?Math.hypot(h.x-to.x,h.y-to.y,h.z-to.z):1e9;
  if(d<SUB.far){A.x=h.x;A.y=h.y;A.z=h.z;C.x=(A.x+to.x)/2;C.z=(A.z+to.z)/2;C.y=Math.min(SUB.rest,Math.max(A.y,to.y)+d*.12);if(d>4){C.x-=fx*2;C.z-=fz*2;}T1=SUB.come+Math.min(.9,d*.028);}
  else{ // from behind you, on the side with more room, a little deeper than you
   let best=1e9;for(const side of [prefer,-prefer]){let bad=0;const at=(k:number,o:P3)=>{const b=9.5*(1-k)-1.5*k*(1-k)*4,l=side*(5*(1-k)+2.6*k*(1-k));o.x=to.x-fx*b+fz*l;o.z=to.z-fz*b-fx*l;o.y=Math.min(SUB.rest,Math.max(to.y-1.2*(1-k),place.floor(o.x,o.z)+SUB.gap));};
    for(const k of [0,.25,.5,.75]){at(k,p);q.x=p.x;q.y=p.y;q.z=p.z;place.push(q,SUB.body);bad+=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)+Math.max(0,p.y-to.y-1)+Math.max(0,place.floor(p.x,p.z)+SUB.hard-SUB.rest)*9;}
    if(bad<best-.8){best=bad;at(0,A);C.x=to.x-fx*3.2+fz*side*2.3;C.z=to.z-fz*3.2-fx*side*2.3;C.y=to.y-.9;}}T1=SUB.come;h.yaw=yawIn;}
  h.body.x=s.x;h.body.y=s.y;h.body.z=s.z;h.body.seat=h.body.up=0;h.here=true;h.mode='in';h.speed=0;h.power=1;t=0;s.lifting=false;s.pitch*=.5;on('sub-come');};
 const leave=()=>{h.mode='out';t=0;h.body.seat=1;h.body.up=1;
  // out at the top; close under the water line or a roof: to the side with room
  let best=1e9;const fx=Math.sin(h.yaw),fz=Math.cos(h.yaw),stop=h.speed/3.4,X=h.x+fx*stop,Z=h.z+fz*stop,Y=h.y+Math.sin(h.pitch)*stop;
  for(const [u,f,r] of [[2.05,.75,0],[.75,.3,1.9],[.75,.3,-1.9],[.6,2.7,0],[.8,-2.6,0]]){p.x=X+fx*f+fz*r;p.z=Z+fz*f-fx*r;p.y=Y+u;const y=Math.min(SWIM.rest,p.y);let bad=(p.y-y)*1.4;p.y=y;q.x=p.x;q.y=p.y;q.z=p.z;place.push(q,SWIM.body);bad+=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)*2+Math.max(0,place.floor(p.x,p.z)+SWIM.floorGap-p.y)*2;if(bad<best-.15){best=bad;E.x=p.x-X;E.y=p.y-Y;E.z=p.z-Z;}}
  on('sub-out');};
 const start=(prefer:number)=>{if(h.mode==='swim')call(prefer);else leave();};
 return{state:h,
  /** The button. `prefer` = the side (1 left, -1 right) the eye is not on: it comes past there. */
  toggle(prefer=1){if(h.mode==='swim'||h.mode==='sub')start(prefer);
   else if(h.mode==='in'&&t<T1*.55&&h.body.y<SWIM.rest){h.mode='swim';s.x=h.body.x;s.y=h.body.y;s.z=h.body.z;s.speed=0;s.atTop=s.y>-.2;h.body.seat=h.body.up=0;h.speed=1.2;again=false;on('sub-out');}
   else again=!again;},
  /** Where the last press is taking you. */
  get goal():'swim'|'sub'{return (h.mode==='in'||h.mode==='sub')!==again?'sub':'swim';},
  /** Whom you are: true = the hull carries you (or you are climbing); the swim rests. */
  get busy(){return h.mode!=='swim';},
  step(dt:number,i:SwimInput){if(dt<=0)return;dt=Math.min(dt,.1);if(h.mode==='swim'){if(h.here){const a=s.vx,b=s.vy,c=s.vz;move(dt,null,1.4);s.vx=a;s.vy=b;s.vz=c;h.hatch=ease(h.hatch,0,4,dt);}return;}
   s.time+=dt;s.lifting=false;const B=h.body;
   if(h.mode==='sub'){const n=dt>.034?Math.ceil(dt/.034):1;for(let k=0;k<n;k++)s.edge=move(dt/n,i,SUB.coast);h.hatch=ease(h.hatch,0,6,dt);B.x=s.x=h.x;B.y=s.y=h.y;B.z=s.z=h.z;B.seat=B.up=1;s.yaw=h.yaw;s.pitch=h.pitch;s.yawV=h.yawV;s.roll=0;s.speed=h.speed;s.effort=h.power;}
   else if(h.mode==='in'){t+=dt;const x0=s.x,y0=s.y,z0=s.z,u=Math.min(1,t/T1),e=1-Math.pow(1-u,2.3),a=(1-e)*(1-e),b=2*e*(1-e),c=e*e,hx=h.x,hy=h.y,hz=h.z;
    p.x=a*A.x+b*C.x+c*to.x;p.y=a*A.y+b*C.y+c*to.y;p.z=a*A.z+b*C.z+c*to.z;if(u<1)for(let k=0;k<8;k++){place.push(p,SUB.body);p.y=Math.min(SUB.rest,Math.max(p.y,place.floor(p.x,p.z)+SUB.hard));}h.x=p.x;h.y=p.y;h.z=p.z;
    if(t>dt*1.5){const dx=h.x-hx,dz=h.z-hz,l=Math.hypot(dx,dz),k=smooth((u-.35)/.65);if(l>dt*.8){h.yaw+=turnTo(h.yaw,Math.atan2(dx,dz))*(1-Math.exp(-dt*12))*(1-k);h.pitch=ease(h.pitch,Math.max(-.5,Math.min(.5,Math.atan2(h.y-hy,l)))*(1-k),8,dt);}const w=turnTo(h.yaw,yawIn)*(1-Math.exp(-dt*(3+11*k)))*k;h.yaw+=w;h.roll=ease(h.roll,-w/dt*.10*(1-k),6,dt);h.speed=l/dt;}
    else{h.yaw=Math.atan2(C.x-A.x,C.z-A.z);}
    h.power=1-smooth((u-.4)/.6);const w=(t-T1)/SUB.board,k=smooth(w/.8),top=to.y+SEAT+1.5;h.hatch=smooth((u-.45)/.5)*(1-smooth((w-.72)/.28));
    B.x=glide(from.x,v0.x,to.x,t,T1);B.z=glide(from.z,v0.z,to.z,t,T1);B.y=mix(glide(from.y,v0.y,top,t,T1),to.y+SEAT,k);B.up=smooth(t/(T1*.8));B.seat=smooth(w*1.1);
    const T=T1+SUB.board*.7;s.x=B.x;s.y=mix(B.y,glide(from.y,v0.y,to.y,t,T),smooth((u-.5)/.5));s.z=B.z;if(s.y>SWIM.rest)s.y=SWIM.rest;
    s.vx=(s.x-x0)/dt;s.vy=(s.y-y0)/dt;s.vz=(s.z-z0)/dt;s.yawV=ease(s.yawV,0,5,dt);s.yaw+=turnTo(s.yaw,yawIn)*(1-Math.exp(-dt*6));s.pitch=ease(s.pitch,0,4,dt);s.roll=ease(s.roll,0,6,dt);s.speed=ease(s.speed,0,5,dt);s.effort=ease(s.effort,0,5,dt);
    if(w>=1){h.mode='sub';h.x=to.x;h.y=to.y;h.z=to.z;h.yaw=s.yaw;h.pitch=h.roll=h.speed=h.power=h.yawV=0;on('sub-in');if(again){again=false;leave();}}}
   else{t+=dt;move(dt,null,3.4);const u=t/SUB.leave,k=smooth((u-.16)/.84),x0=s.x,y0=s.y,z0=s.z;h.hatch=smooth(u/.26);
    B.x=h.x+E.x*k;B.z=h.z+E.z*k;B.y=h.y+mix(SEAT,E.y,k)+(E.y<1.6?.85*Math.sin(Math.PI*Math.min(1,k*1.05)):0);B.seat=1-smooth((u-.16)/.3);B.up=1-smooth((u-.55)/.45);const m=smooth(u);s.x=mix(h.x,B.x,m);s.y=Math.min(SWIM.rest,mix(h.y,B.y,m));s.z=mix(h.z,B.z,m);
    s.vx=(s.x-x0)/dt;s.vy=(s.y-y0)/dt;s.vz=(s.z-z0)/dt;s.yaw=h.yaw;s.yawV=ease(s.yawV,0,5,dt);s.pitch=ease(s.pitch,0,4,dt);s.speed=ease(s.speed,1.2,4,dt);s.effort=ease(s.effort,.3,3,dt);
    if(u>=1){h.mode='swim';s.speed=1.2;s.roll=0;B.seat=B.up=0;if(again){again=false;call(1);}}}
   s.breath=Math.min(1,s.breath+dt/SUB.fill);const w=h.mode==='sub'?1:h.mode==='in'?B.seat:1-smooth(t/SUB.leave),d=Math.max(0,-s.y);s.under=Math.max(0,Math.min(1,(d-mix(.12,.66,w))/.75));s.atTop=s.y>=mix(SWIM.rest-.04,SUB.rest-.04,w);},
  /** Seconds it takes from the press to the first metre driven. */
  get climb(){return T1+SUB.board;},
 };}
export type Submarine=ReturnType<typeof createSubmarine>;
