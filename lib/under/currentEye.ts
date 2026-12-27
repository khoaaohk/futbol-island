/**
 * The lens in the Current. The sea's own eye (eye.ts) follows a swimmer round rocks and over the sand; in the tunnel the lens hangs on the way itself: so many metres back along
 * the stream, never outside its wall, and it looks along it. The camera button keeps its four names; here they are: behind you, close, from the side, looking ahead. Getting in and out the picture
 * glides from one lens to the other with the one movement of the ride (`grip`, currentRide.ts): it has no clock of its own, and its width does not swell and shrink on the way.
 */
import * as T from 'three';
import type {EyeView} from './isleViews';
import {glide,swell,type Ride,type Soft,type Swell} from './currentRide';
/** `turn` = round you (rad, plus = the lens to your right), `dist` = metres off, `up` = over you, `me` = how much it looks at you and not along the way, `on` = how far ahead it looks, `fov` and that of a phone held upright. */
type Seat={turn:number;dist:number;up:number;me:number;on:number;fov:number;tall:number};
export const SEATS:Record<EyeView,Seat>={behind:{turn:0,dist:5.6,up:1.20,me:.20,on:8,fov:72,tall:82},close:{turn:0,dist:3.2,up:.72,me:.16,on:8,fov:72,tall:82},classic:{turn:1.28,dist:3.5,up:.30,me:.92,on:7,fov:68,tall:87},eye:{turn:0,dist:-.7,up:.10,me:0,on:9,fov:80,tall:88}};
/** How far the lens keeps from the wall (m). */
export const OFF_WALL=.72;
const soft=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},/** Never past `lim`, and no edge on the way there: near it, it gives more and more. */within=(o:number,lim:number)=>{const s=lim*.1;return lim-s*Math.log(1+Math.exp(Math.min(40,(lim-o)/s)));};
export function createCurrentEye(camera:T.PerspectiveCamera,ride:Ride){
 const at=new T.Vector3(),look=new T.Vector3(),up=new T.Vector3(),me=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),r=ride.state,now:Seat={...SEATS.behind},f=ride.frame;const bank:Soft={x:0,v:0},swing:Swell={x:0,v:0,a:0};let w=0,/** The share at which the lens goes through the wall (0 = it does not: it goes out with you). */through=0,u=0,v=0,turned=0,tilted=0,side=1,first=true,/** The width of the sea's own lens (it sets it only when it changes), and what was made of it here. */base=0,mine=-1;
 const back=()=>{w=through=0;first=true;if(mine>=0&&camera.fov===mine){camera.fov=base;camera.updateProjectionMatrix();}mine=-1;};
 const E=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k));
 return{/** 0 = the sea's own eye .. 1 = the tunnel's. */get share(){return w;},/** At this share it passes the wall: the wall is gone by then (from far behind, "Original", that is much sooner than from near). */get through(){return through;},cut:back,/** At once, all of it (pictures and tests). */set(k:number){w=k;first=true;},
  /** After the sea's own eye has set the camera. `tilt`, `turn` = where the look-round finger points; `big` = in the submarine. true = the lens is (partly) here. */
  frame(dt:number,view:EyeView,x:number,y:number,z:number,turn:number,tilt:number,big:number,upright:number,reduced:boolean){
   w=r.grip;if(r.mode!==1&&w<.0001){back();return false;}if(r.mode===1&&w>.9999)w=1;
   const S=SEATS[view],c=first?99:4.2;/* from the side: the side with more room */if(r.u>1.3)side=-1;else if(r.u<-1.3)side=1;/* it swings over to the other side, from rest to rest */if(first){swing.x=S.turn*side;swing.v=swing.a=0;}now.turn=swell(swing,S.turn*side,3.9,dt);now.dist=E(now.dist,S.dist*(1+.42*big*(S.dist>0?1:0)),c,dt);now.up=E(now.up,S.up+.35*big,c,dt);now.me=E(now.me,S.me,c,dt);now.on=E(now.on,S.on,c,dt);now.fov=E(now.fov,S.fov+(S.tall-S.fov)*upright,c,dt);
   u=E(u,r.u,first?99:7,dt);v=E(v,r.v,first?99:7,dt);turned=E(turned,turn,first?99:9,dt);tilted=E(tilted,tilt,first?99:9,dt);
   const g=reduced?0:Math.max(-.40,Math.min(.40,r.bend*r.ds*r.ds*.040+(r.u-u)*.05));if(first){bank.x=g;bank.v=0;}glide(bank,g,3.4,dt);first=false;
   const a=now.turn+turned,tip=Math.max(-.9,Math.min(.9,tilted)),flat=now.dist*Math.cos(tip),s=r.s-flat*Math.cos(a);let pu=u+flat*Math.sin(a),pv=v+now.up-now.dist*Math.sin(tip);ride.at(s);const lim=Math.max(.6,f.wide*.93-OFF_WALL),o=Math.sqrt(pu*pu+pv*pv);if(o>.05){const k=within(o,lim)/o;pu*=k;pv*=k;}
   at.set(f.x+f.sx*pu+f.ux*pv,f.y+f.uy*pv,f.z+f.sz*pu+f.uz*pv);const own=soft((1.6-now.dist)/2),aside=soft(Math.abs(turned)/1.1)*(1-own);me.set(x,y+.12+.2*big,z);ride.at(r.s+now.on*Math.cos(a));{/* from the side on a phone held upright: the middle of you, not your head, so that the fins stay in the picture */const b=.55*upright*Math.abs(Math.sin(now.turn));me.x-=f.tx*b;me.y-=f.ty*b;me.z-=f.tz*b;}look.set(f.x+(f.sx*u+f.ux*v)*.45,f.y+f.uy*v*.45,f.z+(f.sz*u+f.uz*v)*.45);look.y+=Math.sin(tip)*now.on*.8;look.lerp(me,now.me+(1-now.me)*aside);
   if(own>0){/* out of your own eyes: it turns on the spot */ride.at(s);const c=Math.cos(turned)*now.on,q=-Math.sin(turned)*now.on;me.set(at.x+f.tx*c+f.sx*q,at.y+f.ty*c+Math.sin(tip)*now.on,at.z+f.tz*c+f.sz*q);/* little by little: in a bend the way ahead is not where your nose points */if(Math.abs(turned)<.6)me.lerp(look,1-soft(Math.abs(turned)/.6));look.lerp(me,own);}
   ride.at(r.s);const b=bank.x;if(reduced)up.set(0,1,0);else up.set(f.ux*Math.cos(b)+f.sx*Math.sin(b),f.uy*Math.cos(b),f.uz*Math.cos(b)+f.sz*Math.sin(b));m.lookAt(at,look,up);q.setFromRotationMatrix(m);
   {const e=camera.position,a=(at.x-f.x)*f.sx+(at.z-f.z)*f.sz,b=(at.x-f.x)*f.ux+(at.y-f.y)*f.uy+(at.z-f.z)*f.uz,c=(e.x-f.x)*f.sx+(e.z-f.z)*f.sz,d=(e.x-f.x)*f.ux+(e.y-f.y)*f.uy+(e.z-f.z)*f.uz,p=a-c,o=b-d,n=p*p+o*o,h=c*p+d*o,k=c*c+d*d-f.wide*f.wide,g=h*h-n*k;through=k<=0||n<1e-6||g<=0?0:Math.max(0,Math.min(1,(-h-Math.sqrt(g))/n));}
   camera.position.lerp(at,w);camera.quaternion.slerp(q,w);if(camera.fov!==mine)base=camera.fov;mine=base+((reduced?base:now.fov)-base)*w;camera.fov=mine;camera.updateProjectionMatrix();return true;}};}
export type CurrentEye=ReturnType<typeof createCurrentEye>;
