// NOTCH-WALK (Dec 22 2026, `&lag_notch=0` = the walk before it). On foot, between two things that stand closer together than the player is wide
// (two rocks, a post beside a machine, two boards), the slide round the one led into the other and back again: with the stick held the player shook
// to and fro by 3 to 6 cm a tick for as long as it was held (379 such notches on the live island, tests/walk-notches.cjs). Now the walker keeps its
// way round: it looks up to 3 m along the things on either side and goes the way that leads out. Where neither does and the old slide does not get on
// either, or it would turn back a third time, it rests (position and velocity still, so legs, ball and camera too) until the stick turns, the way
// ahead opens or something moves it.
// Only blocked steps on foot get here; it lives in rowSlide.ts's chunk (not in the first load).
import {insideObstacle,turnedGap,turned,SLIDE_KEEP,type Obstacle} from './simulation';
type P={x:number;z:number};type Hit=(x:number,z:number)=>boolean;type Met={x:number;z:number;wall:boolean};
/** What a walker does at the things in its way, by its velocity object. k: 0 nothing, 1 it goes round, 2 it rests. (x, z): the stick it began that
 *  under; (px, pz): the spot of its last blocked step; s: the side of the stick it goes round by (+1 = along (stick z, -stick x)); on: against the
 *  stick's lean. (bx, bz): where the way began, t: it chose the other side since, r: how often it turned back since, (mx, mz): its last step.
 *  clear: how much must be free ahead (m) for a rest to end; free: the stick was just turned out of a rest, the old slide has one step of its own. */
type Way={k:0|1|2;x:number;z:number;px:number;pz:number;s:number;on:boolean;bx:number;bz:number;t:boolean;r:number;mx:number;mz:number;clear:number;free:boolean};
const ways=new WeakMap<object,Way>();
/** A rest ends when the stick turns this far (8 degrees; a thumb trembles by about 4 either way); a way round against the stick's lean is kept while it
 *  stays within 25 (on the Summit the slope code turns the stick a little from tick to tick), one that follows the stick within 8. */
const REST=Math.cos(8*Math.PI/180),KEEP=Math.cos(25*Math.PI/180);
/** A way round: how steeply it may lead back against the stick (sin 58 degrees), how far back in all (m), how far it is looked at (m, in steps of
 *  LOOK), how much further on than here is a way out, the reach ahead that is read; it chooses the other side only within TURN of where it began. */
const BACK=.85,LOSE=.5,FAR=3,LOOK=.12,GAIN=.06,AHEAD=.15,TURN=1;
/** The lean along a thing from which the old slide follows the stick (simulation.ts slideAlong). */
const LEAN=.15;
const N={x:0,z:0};
/** A step slower than this (m/s) is no turning back (the hitches between the cells of a row). */
const SLOW=.45;
/** No side led out: the old slide has this step, after() keeps it only when it got on. */
let last=false;
/** The outward normal of a thing at (x, z) into N; false for a straight box (a wall: the normal of its face). */
function normal(o:Obstacle,x:number,z:number):boolean{
 if(o.turn){turnedGap(x,z,o);N.x=turned.nx;N.z=turned.nz;return true;}
 const dx=x-o.x,dz=z-o.z,r=Math.min(o.cornerRadius??0,o.w/2,o.d/2);
 if(r>0){const hx=o.w/2-r,hz=o.d/2-r,nx=dx-Math.max(-hx,Math.min(hx,dx)),nz=dz-Math.max(-hz,Math.min(hz,dz)),l=Math.hypot(nx,nz);if(l>1e-6){N.x=nx/l;N.z=nz/l;return true;}}
 const across=Math.abs(dx)-o.w/2>Math.abs(dz)-o.d/2;N.x=across?dx<0?-1:1:0;N.z=across?0:dz<0?-1:1;return false;
}
/** The things the walker's circle meets at the probes, as normals at (x, z). */
function meets(x:number,z:number,probes:readonly number[],obstacles:Obstacle[],radius:number):Met[]{
 const out:Met[]=[];
 for(const o of obstacles)for(let i=0;i<probes.length;i+=2)if(insideObstacle(probes[i],probes[i+1],o,radius)){const wall=!normal(o,x,z);out.push({x:N.x,z:N.z,wall});break;}
 return out;
}
/** The way along them on side s: along the one that lets the walker past the others. */
function along(ms:readonly P[],s:number):P|null{
 for(const m of ms){const ex=-m.z*s,ez=m.x*s;if(ms.every(q=>q===m||ex*q.x+ez*q.z>=-.02))return {x:ex,z:ez};}return null;
}
/** The way round on side s, along the things: its cost when it gets further on than here (GAIN), leaves nothing ahead, or is a long face that hardly
 *  leads back (LOSE over FAR): its length, what leads back counted three times more. Else Infinity. */
function leads(x:number,z:number,s:number,ix:number,iz:number,obstacles:Obstacle[],radius:number,hit:Hit):number{
 const x0=x,z0=z;let lost=0,way=0;for(let i=0;i<60&&way<FAR;i++){
  const probes=[x+ix*AHEAD,z+iz*AHEAD];let ms=meets(x,z,probes,obstacles,radius);if(!ms.length)return i>0&&!hit(probes[0],probes[1])?way+3*lost:Infinity;
  let e=along(ms,s),k=LOOK;if(!e)return Infinity;let nx=x+e.x*k,nz=z+e.z*k;
  if(hit(nx,nz)){probes.push(nx,nz);ms=meets(x,z,probes,obstacles,radius);e=along(ms,s);if(!e)return Infinity;k/=2;nx=x+e.x*k;nz=z+e.z*k;if(hit(nx,nz)){k/=2;nx=x+e.x*k;nz=z+e.z*k;if(hit(nx,nz))return Infinity;}}
  const a=e.x*ix+e.z*iz;if(a<-BACK||(lost-=Math.min(0,a)*k)>LOSE)return Infinity;way+=k;x=nx;z=nz;if((x-x0)*ix+(z-z0)*iz>GAIN)return way+3*lost;}
 return way<FAR?Infinity:way+3*lost;
}
const of=(v:object):Way=>{let w=ways.get(v);if(!w)ways.set(v,w={k:0,x:0,z:0,px:0,pz:0,s:1,on:false,bx:0,bz:0,t:false,r:0,mx:0,mz:0,clear:0,free:false});return w;};
/** The way it is on at (x, z), while that holds: the same stick, and not walked off from the things. */
const held=(v:object,ix:number,iz:number,x:number,z:number):Way|null=>{const w=ways.get(v);return w&&w.k===1&&ix*w.x+iz*w.z>(w.on||w.t||w.r?KEEP:REST)&&Math.hypot(x-w.px,z-w.pz)<.2?w:null;};
/** A blocked step went from (fx, fz) to (x, z) by side s; `had`: on the way it was on. 0.3 m further on than where that began, it begins anew. */
function keep(v:object,had:boolean,ix:number,iz:number,fx:number,fz:number,x:number,z:number,s:number,on:boolean){
 const w=of(v),anew=!had||(x-w.bx)*ix+(z-w.bz)*iz>.3,other=had&&s!==w.s&&on;if(anew){w.bx=fx;w.bz=fz;w.t=false;w.r=0;if(!had)w.mx=w.mz=0;}
 if(anew||other||!(on&&w.on||w.t||w.r)){w.x=ix;w.z=iz;}
 if(other)w.t=true;w.k=1;w.px=x;w.pz=z;w.s=s;w.on=on;
}
function stand(v:P,x:number,z:number,ix:number,iz:number,clear:number){const w=of(v);v.x=v.z=0;w.k=2;w.x=ix;w.z=iz;w.px=x;w.pz=z;w.clear=clear;return true;}
/** GROUND-4 (Dec 23 2026): a straight thing in the way catches the walker by its last SLIP m only (a crate's corner 2 cm into a 1 m gap stopped them for
 *  as long as the stick was held): they step past it to the nearer side, when that leaves the way ahead free, at the pace of a slide. Only where the
 *  old response gets nowhere; the middle of a wall still stops them (two look-ups). */
export const SLIP=.25;
function slip(p:P,v:P,tx:number,tz:number,h:number,top:number,was:number,ix:number,iz:number,hit:Hit):boolean{
 const sp=Math.hypot(v.x,v.z);if(!(h>0)||sp<1e-6||!hit(p.x+ix*.06,p.z+iz*.06))return false;
 const ox=hit(tx,p.z)?p.x:tx,oz=hit(ox,tz)?p.z:tz;if((ox-p.x)*ix+(oz-p.z)*iz>=.2*sp*h)return false;
 let best=Infinity,side=0;for(const s of [1,-1]){const ex=-iz*s,ez=ix*s;if(hit(p.x+ex*SLIP+ix*.3,p.z+ez*SLIP+iz*.3)&&hit(p.x+ex*SLIP*.5+ix*.3,p.z+ez*SLIP*.5+iz*.3))continue;
  for(let a=.03;a<Math.min(best,SLIP+.001);a+=.03){const x=p.x+ex*a,z=p.z+ez*a;if(hit(x,z))break;if(!hit(x+ix*.15,z+iz*.15)&&!hit(x+ix*.4,z+iz*.4)&&!hit(x+ix*.8,z+iz*.8)){best=a;side=s;break;}}}
 if(!side)return false;const u=Math.min(Math.max(sp,was),SLIDE_KEEP.walk*top),k=Math.min(best,u*h),x=p.x-iz*side*k,z=p.z+ix*side*k;if(k<1e-5||hit(x,z))return false;
 const past=k>=best;v.x=past?ix*u:-iz*side*u;v.z=past?iz*u:ix*side*u;p.x=x;p.z=z;return true;
}
export const notch={
 /** At rest and nothing changed: stay (the caller zeroes the velocity). */
 rest(p:P,v:object,ix:number,iz:number,hit:Hit):boolean{const w=ways.get(v);if(!w||w.k!==2)return false;
  const same=ix*w.x+iz*w.z>REST;if(same&&Math.hypot(p.x-w.px,p.z-w.pz)<.05)for(let a=AHEAD;a<w.clear+.01;a+=AHEAD)if(hit(p.x+ix*a,p.z+iz*a))return true;w.k=0;w.free=!same;return false;},
 /** A blocked step: true when it was taken (or the walker rests); false = the old slide. */
 step(p:P,v:P,tx:number,tz:number,h:number,obstacles:Obstacle[],radius:number,top:number,was:number,ix:number,iz:number,hit:Hit):boolean{
  const w=held(v,ix,iz,p.x,p.z),ms=meets(p.x,p.z,[tx,tz],obstacles,radius);if(!ms.length)return false;if(!w?.on&&ms.some(m=>m.wall))return slip(p,v,tx,tz,h,top,was,ix,iz,hit);// a straight wall: past its end when that is near, else the old response
  // One thing: the old slide, unless the walker goes round it against the stick's lean (or the old slide would turn it for that lean).
  if(ms.length===1){if(!w)return false;const a=(-ms[0].z*ix+ms[0].x*iz)*w.s;if(a>LEAN){w.on=false;return false;}if(!w.on&&a>-LEAN)return false;}
  const sp=Math.hypot(v.x,v.z),least=Math.min(Math.max(sp,was),SLIDE_KEEP.walk*top);
  const go=(s:number,on:boolean,tries=2):boolean=>{let m=ms;for(let i=0;i<tries;i++){const e=along(m,s);if(!e)return false;const a=e.x*ix+e.z*iz;if(a<-BACK)return false;const u=Math.max(least,e.x*v.x+e.z*v.z);
    for(const k of [1,.5,.25]){const x=p.x+e.x*u*h*k,z=p.z+e.z*u*h*k;if(!hit(x,z)){keep(v,!!w,ix,iz,p.x,p.z,x,z,s,on);v.x=e.x*u;v.z=e.z*u;p.x=x;p.z=z;return true;}}
    if(i<tries-1)m=meets(p.x,p.z,[tx,tz,p.x+e.x*u*h,p.z+e.z*u*h],obstacles,radius);}
   return false;};
  // Between two: a side of one that leads on the way the stick points is taken as it is.
  const either=!w||!w.t&&Math.hypot(p.x-w.bx,p.z-w.bz)<TURN;
  if(ms.length>1)for(const s of w?either?[w.s,-w.s]:[w.s]:[1,-1]){const e=along(ms,s);if(e&&e.x*ix+e.z*iz>.1&&go(s,false))return true;}
  if(w?.on&&go(w.s,true,1))return true;
  // The side it goes round by already, else (once) the shorter way.
  const look=(s:number)=>w&&s!==w.s&&!either?Infinity:leads(p.x,p.z,s,ix,iz,obstacles,radius,hit),l=look(1),r=look(-1),ok=(s:number)=>(s>0?l:r)<Infinity,first=w&&ok(w.s)?w.s:ok(1)&&(!ok(-1)||l<=r)?1:-1;
  for(const s of [first,-first])if(ok(s)&&go(s,true))return true;
  last=true;return false;},
 /** After the tick, from (fx, fz) with the velocity (wx, wz) (was: its length). shut: some of it was blocked, done: step() took it. The side the old
  *  slide went round by is kept. Where no side led out and the old slide did not get on (but for one
  *  step after the stick was turned), and the third time a walker would turn back under the same
 *  stick, it rests where it was. */
 after(p:P,v:P,fx:number,fz:number,wx:number,wz:number,was:number,ix:number,iz:number,shut:boolean,done:boolean){
  const w0=ways.get(v),tried=last,mx=p.x-fx,mz=p.z-fz,l=Math.hypot(mx,mz),free=!!w0?.free&&l>1e-4;last=false;if(tried&&w0)w0.free=false;
  if(tried&&!free&&mx*ix+mz*iz<=.5*l){p.x=fx;p.z=fz;stand(v,fx,fz,ix,iz,AHEAD);return;}
  if(!shut&&w0?.k!==1||w0?.k===2||l<1e-4)return;
  const w=done?w0!:held(v,ix,iz,fx,fz);if(!w&&!shut){w0!.k=0;return;}
  const slow=Math.hypot(v.x,v.z)<SLOW,back=slow?false:w&&(w.mx||w.mz)?mx*w.mx+mz*w.mz<0:was>.2&&mx*wx+mz*wz<-.2*l*was&&ix*wx+iz*wz>-.3*was;
  if(w&&back&&w.r>1){p.x=fx;p.z=fz;stand(v,fx,fz,ix,iz,3*AHEAD);return;}
  if(!done&&shut){const side=mx*iz-mz*ix;keep(v,!!w,ix,iz,fx,fz,p.x,p.z,Math.abs(side)>.15*l?Math.sign(side):w?w.s:1,false);}
  if(!slow){const n=of(v);n.mx=mx;n.mz=mz;if(back)n.r++;}},
 /** GROUND-CAM-3 (Dec 23 2026), on foot and on every ride, by the player's OWN stick (the Summit's slope code turns the one the step gets): a body
  *  that was thrown to and fro three times in half a second and got nowhere, with the stick held, rests where it is until the stick turns 8 degrees,
  *  the way ahead opens or something moves it. (A moped between a rock and a fence on the Summit shook 0.5 m a tick for as long as it was held.) */
 still(p:P,v:P,fx:number,fz:number,ix:number,iz:number,dt:number,hit:Hit){
  const l=Math.hypot(ix,iz);let q=shakes.get(v);if(l<.05){if(q)q.t=q.n=q.w=0;return;}ix/=l;iz/=l;if(!q)shakes.set(v,q={x:0,z:0,bx:fx,bz:fz,mx:0,mz:0,t:0,n:0,w:0,rest:false});
  const same=q.x*ix+q.z*iz>REST;
  if(q.rest){if(same&&Math.hypot(fx-q.bx,fz-q.bz)<.05&&(hit(fx+ix*.3,fz+iz*.3)||hit(fx+ix*.6,fz+iz*.6)||hit(fx+ix*1.3,fz+iz*1.3))){p.x=fx;p.z=fz;v.x=v.z=0;return;}q.rest=false;q.t=0;}
  if(!same||q.t<=0){q.x=ix;q.z=iz;q.bx=fx;q.bz=fz;q.t=.5;q.n=q.w=0;}
  const mx=p.x-fx,mz=p.z-fz,m=Math.hypot(mx,mz);if(m>dt*.3&&mx*q.mx+mz*q.mz<0)q.n++;q.mx=mx;q.mz=mz;q.w+=m;q.t-=dt;
  if(q.n>2&&Math.hypot(p.x-q.bx,p.z-q.bz)<.35*q.w&&(hit(fx+ix*.3,fz+iz*.3)||hit(fx+ix*.6,fz+iz*.6)||hit(fx+ix*1.3,fz+iz*1.3))){q.rest=true;q.bx=p.x=fx;q.bz=p.z=fz;v.x=v.z=0;}},
};
/** What still() saw of a body, by its velocity object: the stick, where the half second began, its last step, turns back, the way it went. */
const shakes=new WeakMap<object,{x:number;z:number;bx:number;bz:number;mx:number;mz:number;t:number;n:number;w:number;rest:boolean}>();
export type NotchImpl=typeof notch;
