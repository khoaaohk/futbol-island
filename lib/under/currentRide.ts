/**
 * Riding the Current (currentLine.ts): pure numbers, no three.js, nothing thrown away. You swim into a mouth or through the wall and it takes you in one soft movement: your
 * place and your speed run on, only the pull grows. Inside you steer over the whole width; Up, or pushing on against the wall, lets you out, and the way you have carries you on
 * until your own strokes take over. LOCAL metres (stretch.ts ORIGIN); u = to the right of the way, v = up, both from the middle of the tunnel.
 */
import {CURRENT,nearest,POOLS,RING_N,theRing} from './currentLine';
import {ORIGIN} from './stretch';
export const RIDE={/** How fast the pull builds up, how hard it is then (1/s). */grip:1.9,pull:1.35,/** Across the tunnel (m/s), how fast that answers. */side:5.4,up:4.8,ease:4.2,/** Leaning on the wall this long (s) lets you out. */push:.42,/** Out through the wall (m/s), what the still water takes of your way (1/s). */out:5.2,drag:.92,/** The last metres of a stream it lets go: down to this speed. */calm:52,last:9,/** With this much room to the wall you are in (m). */in:.35,/** Before a mouth the water draws you in: from so far off (m), so fast (m/s). */reach:16,draw:7.5} as const;
export type RideInput={x:number;y:number;hold:boolean;rise?:number;boost?:boolean};
/** Anything that can ride: the swimmer's own state, the submarine's. */
export type RideBody={x:number;y:number;z:number;yaw:number;pitch:number;roll:number;speed:number;yawV:number};
export type RidePlace={floor(x:number,z:number):number;push(p:{x:number;y:number;z:number},r:number):void;/** 1 = the end of the sea; which way out is. */edge?(x:number,z:number,o:{q:number;nx:number;nz:number}):{q:number;nx:number;nz:number}};
export type RideEvent='in'|'out'|'pool';
/** A place in the ring: metres along, to the right, up; from the middle; the radius there, its bend, how strong the stream is. */
export type RideSpot={s:number;u:number;v:number;off:number;wide:number;bend:number;flow:number};
export type RideState=RideSpot&{/** 0 = free, 1 = it carries you, 2 = you glide out. */mode:0|1|2;/** Speed along, to the right, up (m/s). */ds:number;du:number;dv:number;/** 0..1: how firmly it has you. */grip:number;/** Metres to the end of this stream; which one it is (-1 = none). */left:number;stream:number;boost:number};
const soft=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},turn=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function createRide(place:RidePlace,on:(e:RideEvent)=>void=()=>{},calm=false){
 const R=theRing(),L=R.length,N=RING_N,r:RideState={mode:0,s:0,u:0,v:0,ds:0,du:0,dv:0,grip:0,bend:0,left:0,stream:-1,off:99,wide:CURRENT.r,flow:0,boost:0};
 /** The frame at a point of the ring: place, way, right, up (written, never made anew). */
 const f={x:0,y:0,z:0,tx:0,ty:0,tz:1,sx:-1,sz:0,ux:0,uy:1,uz:0,wide:0,flow:0,bend:0};
 const at=(s:number)=>{const q=(s%L+L)%L/R.step,i=Math.min(N-1,Math.floor(q)),k=q-i,j=(i+1)&(N-1),a=i*3,b=j*3,P=R.at,D=R.to,k2=k*k,k3=k2*k,h0=2*k3-3*k2+1,h1=k3-2*k2+k,h2=3*k2-2*k3,h3=k3-k2,m=R.step;
  f.x=P[a]*h0+D[a]*h1*m+P[b]*h2+D[b]*h3*m-ORIGIN.x;f.y=P[a+1]*h0+D[a+1]*h1*m+P[b+1]*h2+D[b+1]*h3*m;f.z=P[a+2]*h0+D[a+2]*h1*m+P[b+2]*h2+D[b+2]*h3*m-ORIGIN.z;
  let x=D[a]+(D[b]-D[a])*k,y=D[a+1]+(D[b+1]-D[a+1])*k,z=D[a+2]+(D[b+2]-D[a+2])*k;const l=1/Math.sqrt(x*x+y*y+z*z);x*=l;y*=l;z*=l;f.tx=x;f.ty=y;f.tz=z;const e=1/Math.sqrt(x*x+z*z);f.sx=-z*e;f.sz=x*e;f.ux=-f.sz*y;f.uy=f.sz*x-f.sx*z;f.uz=f.sx*y;
  f.wide=R.wide[i]+(R.wide[j]-R.wide[i])*k;f.flow=R.flow[i]+(R.flow[j]-R.flow[i])*k;
  /* over some 15 m, so it swells and fades */const g=((i-3+N)&(N-1))*3,w=((i+3)&(N-1))*3;f.bend=(D[g]*D[w+2]-D[g+2]*D[w])/(6*m);return f;};
 /** Metres from s to the end of its stream, and which stream that is. */
 const ends=(s:number)=>{let m=1e9,n=-1;for(let i=0;i<POOLS.length;i++){const d=((POOLS[i]-CURRENT.pool-s)%L+L)%L;if(d<m){m=d;n=i;}}r.left=m;return m>L-2*CURRENT.pool-1?-1:n;};
 /** How far from the middle you may be, so big. */const lim_=(size:number)=>Math.max(1.2,f.wide*.9-size);
 let vx=0,vy=0,vz=0,ox=0,oy=0,oz=0,lean=0,left=0,slack=0,shy=false,draw=0;const p={x:0,y:0,z:0},rim={q:0,nx:0,nz:0};
 /** Where a point lies in the ring (written into `o`). */
 const locate=(x:number,y:number,z:number,o:RideSpot)=>{const k=nearest(R,x+ORIGIN.x,y,z+ORIGIN.z);let s=k*R.step;for(let i=0;i<2;i++){at(s);s+=(x-f.x)*f.tx+(y-f.y)*f.ty+(z-f.z)*f.tz;}at(s);const a=x-f.x,b=y-f.y,c=z-f.z;o.s=(s%L+L)%L;o.u=a*f.sx+c*f.sz;o.v=a*f.ux+b*f.uy+c*f.uz;o.off=Math.sqrt(o.u*o.u+o.v*o.v);o.wide=f.wide;o.bend=f.bend;o.flow=f.flow;return o;},find=(x:number,y:number,z:number)=>locate(x,y,z,r);
 const leave=(how:'up'|'wall'|'end')=>{at(r.s);vx=f.tx*r.ds+f.sx*r.du+f.ux*r.dv;vy=f.ty*r.ds+f.uy*r.dv;vz=f.tz*r.ds+f.sz*r.du+f.uz*r.dv;const l=Math.max(.01,r.off);
  if(how==='end')ox=oy=oz=0;else if(how==='up'){ox=f.ux;oy=f.uy;oz=f.uz;}else{ox=(f.sx*r.u+f.ux*r.v)/l;oy=f.uy*r.v/l;oz=(f.sz*r.u+f.uz*r.v)/l;/* beside the bed the ground stands up: over it */const g=place.floor(f.x+ox*(r.wide+4),f.z+oz*(r.wide+4))-f.y;if(g>-2.5){oy+=Math.min(3,.6+(g+2.5)*.4);const m=1/Math.sqrt(ox*ox+oy*oy+oz*oz);ox*=m;oy*=m;oz*=m;}}
  r.mode=2;left=0;shy=true;on(how==='end'?'pool':'out');};
 const turnBody=(b:RideBody,x:number,y:number,z:number,k:number,dt:number)=>{const yaw=Math.atan2(x,z),was=b.yaw,e=1-Math.exp(-dt*k),m=2.4*dt;b.yaw+=Math.max(-m,Math.min(m,turn(b.yaw,yaw)*e));b.yawV=dt>0?turn(was,b.yaw)/dt:0;b.pitch+=(Math.atan2(y,Math.sqrt(x*x+z*z))-b.pitch)*e;};
 /** One step. true = it moves you now (the swim and the submarine rest); `size` = how big you are (m), `own` = the speed your own way of travelling can hold. */
 function step(dt:number,i:RideInput,b:RideBody,size=.5,own=4.3,may=true):boolean{if(dt<=0)return r.mode>0;let rest=dt;
  if(r.mode===0){find(b.x,b.y,b.z);r.grip=Math.max(0,r.grip-dt*2);r.boost=0;if(shy&&(r.off>r.wide+.6||f.flow<.4))shy=false;r.stream=-1;
   /* a mouth ahead of you draws you in, the nearer the stronger; look or swim away from it and it lets you be */{let q=1e9;for(const o of POOLS){const d=((o+CURRENT.pool+2-r.s)%L+L*1.5)%L-L/2;if(d>-3&&d<q)q=d;}const see=Math.sin(b.yaw)*f.tx+Math.cos(b.yaw)*f.tz,want=may&&!shy&&(i.rise??0)<=0?soft(RIDE.reach,2,q)*soft(9,4.5,r.off)*soft(.1,.6,see):0;draw+=(want-draw)*(1-Math.exp(-dt*2.6));if(draw>.002){const a=RIDE.draw*draw*dt,c=1.1*draw*dt,X=b.x+f.tx*a-(f.sx*r.u+f.ux*r.v)*c,Y=b.y+f.ty*a-f.uy*r.v*c,Z=b.z+f.tz*a-(f.sz*r.u+f.uz*r.v)*c;b.x=X;b.z=Z;b.y=Math.max(Y,Math.min(b.y,place.floor(X,Z)+size+.3));}}
   if(!may||shy||f.flow<.55||r.off>r.wide-RIDE.in-.4*(size-.5))return false;
   /* it takes you as you are: your place, your speed, only seen along its way */const c=Math.cos(b.pitch),x=Math.sin(b.yaw)*c*b.speed,y=Math.sin(b.pitch)*b.speed,z=Math.cos(b.yaw)*c*b.speed;r.ds=x*f.tx+y*f.ty+z*f.tz;r.du=x*f.sx+z*f.sz;r.dv=x*f.ux+y*f.uy+z*f.uz;r.ds+=RIDE.draw*draw;draw=0;r.mode=1;r.grip=0;lean=0;slack=Math.max(0,r.off-lim_(size));on('in');}
  if(r.mode===1){const x=i.hold?Math.max(-1,Math.min(1,i.x)):0,y=Math.max(-1,Math.min(1,(i.hold?i.y:0)*.9+Math.min(0,i.rise??0))),n=Math.max(1,Math.ceil(dt/.02)),h=dt/n;if((i.rise??0)>0&&r.grip>.12)leave('up');
   for(let q=0;q<n&&r.mode===1;q++){rest-=h;r.grip+=(1-r.grip)*(1-Math.exp(-h*RIDE.grip));r.boost+=((i.boost?1:0)-r.boost)*(1-Math.exp(-h*(i.boost?3:1.2)));r.stream=ends(r.s);
    const go=(CURRENT.speed+(CURRENT.rush-CURRENT.speed)*r.boost)*(RIDE.last/CURRENT.speed+(1-RIDE.last/CURRENT.speed)*soft(0,RIDE.calm,r.left));r.ds+=(go-r.ds)*(1-Math.exp(-h*RIDE.pull*(r.ds>go?2:1)*r.grip));
    at(r.s);r.wide=f.wide;r.bend+=(f.bend-r.bend)*(1-Math.exp(-h*5));
    /* let alone you lie a little on the outside of the bend, as in a bob run */const lane=calm?0:Math.max(-1.2,Math.min(1.2,-f.bend*r.ds*r.ds*.16)),lim=lim_(size)+(slack*=Math.exp(-h*1.3)),o=Math.sqrt(r.u*r.u+r.v*r.v),a=o>.05?r.u/o:0,c=o>.05?r.v/o:0,most=(lim-o)*3.4;let to=x?x*RIDE.side:(lane-r.u)*.8*r.grip,tv=y?y*RIDE.up:(-.1-r.v)*.6*r.grip;
    /* the wall bears you: the nearer it is the slower you come, so there is no stop at it */const wish=to*a+tv*c;if(wish>most){to+=a*(most-wish);tv+=c*(most-wish);}const e=1-Math.exp(-h*RIDE.ease);r.du+=(to-r.du)*e;r.dv+=(tv-r.dv)*e;const w=r.du*a+r.dv*c;if(w>most&&w>0){const k=(w-Math.max(0,most))*(1-Math.exp(-h*18));r.du-=a*k;r.dv-=c*k;}
    /* leaning on it lets you out; down there is only the ground */{const deep=r.v>-.55*o||place.floor(f.x,f.z)<f.y-f.wide-3.5;lean=(x||y)&&o>lim-.45&&(x*a+y*c)>.55&&deep?lean+h:Math.max(0,lean-h*2);}
    const u=r.u+r.du*h,v=r.v+r.dv*h;
    r.u=u;r.v=v;r.off=Math.sqrt(u*u+v*v);r.s=(r.s+r.ds*h/* a bend is shorter on its inside */+L)%L;if(lean>RIDE.push){lean=0;leave('wall');}else if(r.left<r.ds*h+.05)leave('end');}
   at(r.s);b.x=f.x+f.sx*r.u+f.ux*r.v;b.y=f.y+f.uy*r.v;b.z=f.z+f.sz*r.u+f.uz*r.v;turnBody(b,f.tx*Math.max(4,r.ds)+f.sx*r.du*.7+f.ux*r.dv*.7,f.ty*Math.max(4,r.ds)+f.uy*r.dv*.7,f.tz*Math.max(4,r.ds)+f.sz*r.du*.7+f.uz*r.dv*.7,1.2+3.4*r.grip,dt);
   b.roll+=((calm?0:Math.max(-.75,Math.min(.75,r.du*.075+r.bend*r.ds*r.ds*.045)))-b.roll)*(1-Math.exp(-dt*3));b.speed=Math.sqrt(r.ds*r.ds+r.du*r.du+r.dv*r.dv);if(r.mode===1)return true;}
  // gliding out: the way you have, the push through the wall, the still water's drag; the water beside the stream still runs round the bend with it
  {const n=Math.max(1,Math.ceil(rest/.02)),h=Math.max(0,rest)/n;r.grip=Math.max(0,r.grip-dt*1.4);r.boost=0;for(let q=0;q<n;q++){left+=h;const w=vx*ox+vy*oy+vz*oz,k=left<.9&&w<RIDE.out?Math.min(RIDE.out-w,13*h):0;vx+=ox*k;vy+=oy*k;vz+=oz*k;const v=Math.sqrt(vx*vx+vy*vy+vz*vz),d=v>own*.8?Math.exp(-h*RIDE.drag*(.45+.55*soft(0,.4,left)+.5*soft(1,2.5,left))):1;vx*=d;vy*=d;vz*=d;
    at(r.s);const tx=f.tx,tz=f.tz;r.s=(r.s+(vx*f.tx+vy*f.ty+vz*f.tz)*h+L)%L;at(r.s);/* the thumb already turns you a little */const a=/* thumb and bend together never whirl you round */Math.max(-1.2*h,Math.min(1.2*h,(i.hold?-i.x*.9*h*soft(0,.6,left):0)+/* on the inside of a bend the way round is short: no faster than in the stream */Math.max(-.55*h,Math.min(.55*h,Math.atan2(tz*f.tx-tx*f.tz,tx*f.tx+tz*f.tz)))*soft(r.wide+13,r.wide+4,r.off)));if(a){const c=Math.cos(a),s=Math.sin(a),X=vx*c+vz*s;vz=vz*c-vx*s;vx=X;}
    /* the ground ahead lifts you in time, a wall takes the way you have towards it; the bright ceiling takes your way up */const t=.5,X1=b.x+vx*t,Z1=b.z+vz*t,g=Math.max(place.floor(b.x,b.z),place.floor(b.x+vx*t*.5,b.z+vz*t*.5),place.floor(X1,Z1))+size+.5-b.y;if(g>0)vy+=(Math.min(8,g*2.6)-vy)*(1-Math.exp(-h*7));
    if(g>1.6){let gx=place.floor(X1+1,Z1)-place.floor(X1-1,Z1),gz=place.floor(X1,Z1+1)-place.floor(X1,Z1-1);const l=Math.sqrt(gx*gx+gz*gz);if(l>.05){gx/=l;gz/=l;const w=vx*gx+vz*gz;if(w>0){const k=w*(1-Math.exp(-h*Math.min(4.5,(g-1.6)*1.3)));vx-=gx*k;vz-=gz*k;}}}
    const roof=-.55-size*.6-b.y;if(vy>0&&roof<vy*.5)vy+=(Math.max(0,roof*2)-vy)*Math.min(1,h*8);
    if(place.edge){const E=place.edge(b.x,b.z,rim),k=soft(.935,.985,E.q)*Math.min(1,h*4);if(k>0){const w=Math.max(0,vx*E.nx+vz*E.nz)+4*k;vx-=E.nx*w*k;vz-=E.nz*w*k;}}
    p.x=b.x+vx*h;p.y=b.y+vy*h;p.z=b.z+vz*h;const X=p.x,Y=p.y,Z=p.z;place.push(p,size);if(p.x!==X||p.y!==Y||p.z!==Z){/* along what is in the way, not into it */const a=p.x-X,c=p.y-Y,e=p.z-Z,m=1/Math.max(1e-6,Math.sqrt(a*a+c*c+e*e)),w=Math.min(0,(vx*a+vy*c+vz*e)*m);vx-=a*m*w;vy-=c*m*w;vz-=e*m*w;}
    /* over the ground: it bears you up, softly (a little into a steep slope rather than up it at a stroke) */const low=place.floor(p.x,p.z)+size*.8+.35-p.y;if(low>0)vy+=(Math.min(8,low*7)-vy)*(1-Math.exp(-h*7));if(p.y>-.42)p.y=-.42;b.x=p.x;b.y=p.y;b.z=p.z;}
   find(b.x,b.y,b.z);r.stream=-1;r.left=0;turnBody(b,vx,vy,vz,4.6+2*left,dt);b.roll*=Math.exp(-dt*2.4);b.speed=Math.sqrt(vx*vx+vy*vy+vz*vz);r.ds=b.speed;/* yours again once you are slow enough for your own strokes and look the way you go: nothing jumps */if(left>.7&&b.speed<own*1.12&&(Math.abs(Math.atan2(vy,Math.sqrt(vx*vx+vz*vz))-b.pitch)<.12||b.speed<1)||left>3.6)r.mode=0;return true;}}
 return{state:r,ring:R,at,frame:f,step,locate,/** Metres from s to the end of its stream, and back to its beginning (over 1e4 = no stream there). */mouths(s:number,o:{on:number;back:number}){o.on=1e5;o.back=1e5;for(const p of POOLS){o.on=Math.min(o.on,((p-CURRENT.pool-s)%L+L)%L);o.back=Math.min(o.back,((s-p-CURRENT.pool)%L+L)%L);}/* in a pool */if(o.on>L-2*CURRENT.pool-2&&o.back>L-2*CURRENT.pool-2)o.on=o.back=1e5;return o;},/** Let go at once (you go up to the island, or are put somewhere else). */
  put(s:number,u=0,v=0){r.s=(s%L+L)%L;r.u=u;r.v=v;r.off=Math.sqrt(u*u+v*v);r.ds=CURRENT.speed;r.du=r.dv=0;r.grip=1;r.mode=1;slack=lean=0;ends(r.s);r.wide=at(r.s).wide;r.bend=f.bend;},
  drop(){r.mode=0;r.grip=0;shy=true;lean=0;},/** After a drop it may take you along again where you are (you changed what you ride). */again(){shy=false;},/** The way it lets you go (tests, another way of travelling is asked for). */
  leave(){if(r.mode===1)leave('up');}};}
export type Ride=ReturnType<typeof createRide>;
