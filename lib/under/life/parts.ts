/** What the third cast's bodies and minds share (third.ts brings it): limbs, bubbles, a wide round. Nothing of it is in the sea's first file. */
import {ashore,BANK,bank,ball,clamp,ease,go,hash,len,mover,past,sound,spread,through,TO,wake,wrap,yieldTo,type LifeOptions,type Mover,type Patch,type Skin,type V3,type Who} from './kit';
/** A limb along a bent line: points, half width and half height at each. a = share along, b = share round, flex = share along. `ref`: which way its height faces. */
export const limb=(part:number,pts:V3[],r:readonly (readonly [number,number])[],nu:number,nv:number,far?:[number,number],o:{skin?:Skin;ref?:V3;to?:V3;us?:number[]}={}):Patch=>{const n=pts.length-1,R=o.ref??[0,1,0],S=(u:number,v:number):V3=>{const c=through(pts,u*n),a=through(pts,Math.max(0,u-.02)*n),b=through(pts,Math.min(1,u+.02)*n),[w,h]=through(r,u*(r.length-1)),t=[0,1,2].map(i=>b[i]-a[i]),l=len(t[0],t[1],t[2])||1,x=t[0]/l,y=t[1]/l,z=t[2]/l;let s:V3=[R[1]*z-R[2]*y,R[2]*x-R[0]*z,R[0]*y-R[1]*x];const q=len(s[0],s[1],s[2])||1;s=[s[0]/q,s[1]/q,s[2]/q];const u_:V3=[y*s[2]-z*s[1],z*s[0]-x*s[2],x*s[1]-y*s[0]],k=v*Math.PI*2,C=Math.cos(k)*h,D=Math.sin(k)*w;return [0,1,2].map(i=>c[i]+u_[i]*C+s[i]*D) as V3;};
 return {part,S,us:o.us??spread(0,1,nu),vs:spread(0,1,nv),...(far?{fu:spread(0,1,far[0]),fv:spread(0,1,far[1])}:{to:o.to??pts[0]}),skin:o.skin??((u,v)=>[u,v,u])};};
/** Bubbles: n small balls in one spot (a = number of the bubble), gone from afar; the program lets them rise. */
export const bubbles=(part:number,at:V3,r:number,n:number):Patch[]=>Array.from({length:n},(_,i)=>({...ball(part,at,[r,r,r],3,5,0,at),skin:()=>[i,at[1],at[2]] as [number,number,number]}));
export const flip=(q:V3[]):V3[]=>q.map(p=>[-p[0],p[1],p[2]] as V3);
/** One who goes a wide round. */
export type Cruiser=Mover&{a:number;q:number;amp:number;look:number;nod:number;s:number;i:number;/** 0..1: how near you are (its own measure). */near:number;d:number};
export const cruiser=(at:V3,R:number,i:number,a:number,s:number,low:number,floor:(x:number,z:number)=>number,turn:number):Cruiser=>({...wake(mover(at[0]+Math.cos(a)*R,at[1]-i*.6,at[2]+Math.sin(a)*R*.82,-a+(turn>0?0:Math.PI)),floor,low),a,q:i*2.1,amp:.7,look:0,nod:0,s,i,near:0,d:99});
/** size: metres for one of the model's; R: half its round; low: room it wants over the floor, top: under the surface; keep: how near it comes to you; see: from here on it notices you. */
export type Round={R:number;speed:number;turn:number;size:number;low:number;top:number;keep:number;see:number;rate:number;lean:number;wide:number;/** The floor so far ahead of its nose counts. */ahead:number;/** How far its round comes over to you, 0..1. */over:number;/** Metres it goes up and down. */sway:number};
/** Seconds since the last picture and the time, for those below (numbers handed over would be thrown away in every picture). */
export const NOW=new Float64Array(2);
/** One step of a wide round, always the same way about. Is somebody near, the round is laid round them, a good way off; never through them, the floor, stone or the Current. */
export function cruise(c:Cruiser,k:Round,o:LifeOptions,at:V3,p:Who,floor:(x:number,z:number)=>number){const t=NOW[0],dt=NOW[1],dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz),near=(1-ease(k.see*.55,k.see,d)),n_=near*k.over;c.d=d;c.near=near;
 const r=k.R*(1-n_)+Math.max(k.keep*2.1,k.R*.6)*n_-c.i*1.4,cx=at[0]+(p.x-at[0])*n_,cz=at[2]+(p.z-at[2])*n_;c.a+=k.turn*dt*k.speed/Math.max(4,k.R);const a=c.a+k.turn*.55;let tx=cx+Math.cos(a)*r,tz=cz+Math.sin(a)*r*.82,ty=at[1]+k.sway*Math.sin(t*.12+c.s)-c.i*.6;
 const shy=1-ease(k.keep*.6,k.keep*1.5,d);if(shy>0){const w=shy*6/Math.max(d,.4);tx-=dx*w;tz-=dz*w;ty-=dy*shy*.3;}
 bank(o,c);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*24;tz+=BANK.z*wet*wet*24;}sound(c,floor,k.ahead);const low=c.fy+k.low;ty=Math.min(-k.top,Math.max(ty,low+.25));
 TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=k.speed*(1+.5*shy);TO[4]=k.rate;TO[5]=k.lean;TO[6]=dt;go(c);yieldTo(c,p,k.keep*.62,dt);ashore(c,dt);past(c,o.rocks,k.wide,dt);if(c.y<low)c.y+=(low-c.y)*(1-Math.exp(-dt*3));/* along a wall it has to rise as fast as the wall does */if(c.y<c.fy+k.low*.5)c.y=c.fy+k.low*.5;if(c.y>-k.top)c.y=-k.top;
 const see=1-ease(k.see*.35,k.see*.75,d),e=1-Math.exp(-dt*1.6);c.look+=(clamp(wrap(Math.atan2(dx,dz)-c.yaw),-.7,.7)*see-c.look)*e;c.nod+=(clamp(dy/Math.max(d,.5),-.5,.5)*see*.7-c.nod)*e;}
/** One who stays about its spot: goes slowly from place to place, stands, looks; the curious come over. */
export type Idler=Mover&{tx:number;ty:number;tz:number;left:number;q:number;amp:number;look:number;nod:number;s:number;near:number;d:number;/** Metres still to go. */far:number};
export const idler=(at:V3,R:number,s:number,low:number,floor:(x:number,z:number)=>number):Idler=>{const a=hash(s*1.7)*6.283;return {...wake(mover(at[0]+Math.cos(a)*R*.4,at[1],at[2]+Math.sin(a)*R*.4,hash(s*2.9)*6.283),floor,low),tx:at[0],ty:at[1],tz:at[2],left:1+hash(s)*3,q:hash(s*3.3)*6,amp:.5,look:0,nod:0,s,near:0,d:99,far:0};};
/** R: how far from its spot; tall: metres up and down; rest: seconds at a place; fond: how much it likes to come over (0..1); the others as in Round. */
export type Stay={R:number;tall:number;speed:number;rate:number;lean:number;low:number;top:number;keep:number;see:number;wide:number;ahead:number;rest:number;fond:number};
export function stay(c:Idler,k:Stay,o:LifeOptions,at:V3,p:Who,floor:(x:number,z:number)=>number){const t=NOW[0],dt=NOW[1],dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);c.d=d;c.near=1-ease(k.see*.45,k.see,d);
 c.left-=dt;if(c.left<0){c.left=k.rest*(.7+.9*hash(t*1.3+c.s));const a=hash(t*1.7+c.s)*6.283,r=k.R*Math.sqrt(hash(t*2.3+c.s));c.tx=at[0]+Math.cos(a)*r;c.tz=at[2]+Math.sin(a)*r;c.ty=at[1]+(hash(t*3.1+c.s)-.5)*k.tall;}
 let tx=c.tx,ty=c.ty,tz=c.tz;const hx=p.x-at[0],hz=p.z-at[2],over=k.fond*c.near*(1-ease(k.R+6,k.R+11,Math.sqrt(hx*hx+hz*hz)));
 // over to your near side, not nearer than it likes
 if(over>0){const q=k.keep*1.3/Math.max(d,.3);tx+=(p.x-dx*q-tx)*over;ty+=(p.y-.15-dy*q*.5-ty)*over;tz+=(p.z-dz*q-tz)*over;}
 const shy=1-ease(k.keep*.55,k.keep,d);if(shy>0){const w=shy*3/Math.max(d,.3);tx-=dx*w;tz-=dz*w;ty-=dy*shy*.4;}
 bank(o,c);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*14;tz+=BANK.z*wet*wet*14;}sound(c,floor,k.ahead);const low=c.fy+k.low;ty=Math.min(-k.top,Math.max(ty,low+.08));
 const X=tx-c.x,Z=tz-c.z,l=Math.sqrt(X*X+Z*Z);c.far=l;let v=l<.3?0:k.speed*Math.min(1,l*.8)*(1+shy);if(v===0&&c.near>.2){tx=p.x;tz=p.z;}else if(v===0){tx=c.x+Math.sin(c.yaw)*2;tz=c.z+Math.cos(c.yaw)*2;}
 TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=v<.02?.02:v;TO[4]=k.rate;TO[5]=k.lean;TO[6]=dt;go(c);const up=ty-c.y,most=k.speed*.5*dt;c.y+=up>most?most:up<-most?-most:up;yieldTo(c,p,k.keep*.6,dt);ashore(c,dt);past(c,o.rocks,k.wide,dt);if(c.y<low)c.y+=(low-c.y)*(1-Math.exp(-dt*4));if(c.y<c.fy+k.low*.5)c.y=c.fy+k.low*.5;if(c.y>-k.top)c.y=-k.top;
 const e=1-Math.exp(-dt*2);c.look+=(clamp(wrap(Math.atan2(dx,dz)-c.yaw),-.8,.8)*c.near-c.look)*e;c.nod+=(clamp(dy/Math.max(d,.5),-.5,.5)*c.near-c.nod)*e;}
/** A row of points as a fin's edge: from z0 to z1, height by a rule. */
export const edge=(n:number,f:(u:number,i:number)=>V3):V3[]=>Array.from({length:n+1},(_,i)=>f(i/n,i));
/** GLSL: small balls that leave a spot and rise. s.y = number, (0, s.z, s.w) = the spot on the still body; k = how many are out. */
export const RISE=/* glsl */`vec3 rise(vec3 p,vec4 s,float k,float high){float f=fract(s.y*.618+uTime*.45),g=k*smoothstep(0.,.10,f)*smoothstep(1.,.80,f)*(.45+.55*fract(s.y*.377));vec3 c=vec3(0.,s.z,s.w);return c+(p-c)*g+vec3(.10*f*sin(s.y*2.4+f*9.),f*high,.10*f*cos(s.y*3.7+f*7.)-.16*f);}`;
/** An eye that looks between ahead and aside: turn = 0 straight ahead .. PI/2 to the side. a = metres towards the front of its disc, b = metres up. */
export const eye=(part:number,at:V3,r:V3,turn:number,side:1|-1,nu=6,nv=12,to?:V3):Patch=>{const p=ball(part,at,r,nu,nv,0,to),x=Math.cos(turn)*side,z=Math.sin(turn);return {...p,skin:(_u,_v,q)=>[(q[0]-at[0])*-x+(q[2]-at[2])*z,q[1]-at[1],0]};};
/** A body turned about its upright axis: rows [height, radius], `shape` bends the ring (angle 0 = ahead, so that `v` runs over the left side first). */
export const turned=(part:number,rows:readonly (readonly number[])[],us:number[],nv:number,fu:number[]|undefined,fnv:number,o:{shape?:(p:V3,u:number,k:number)=>void;skin?:Skin;to?:V3;out?:1|-1}={}):Patch=>({part,S:(u,v)=>{const [y,r]=through(rows,u),k=v*Math.PI*2,p:V3=[Math.sin(k)*r,y,Math.cos(k)*r];o.shape?.(p,u,k);return p;},us,vs:spread(0,1,nv),...(fu?{fu,fv:spread(0,1,fnv)}:{to:o.to??[0,rows[0][0],0]}),skin:o.skin??((u,v)=>[u/(rows.length-1),v,0]),...(o.out?{out:o.out}:{})});
const PENT=(()=>{const f=1.618034,l=1/Math.sqrt(1+f*f);return [[0,1,f],[0,-1,f],[1,f,0],[-1,f,0],[f,0,1],[f,0,-1]].map(v=>v.map(k=>(k*l).toFixed(4)));})();
const HEX=(()=>{const f=1.618034,g=1/f,l=1/Math.sqrt(3);return [[1,1,1],[-1,1,1],[1,-1,1],[1,1,-1],[0,g,f],[0,-g,f],[g,f,0],[-g,f,0],[f,0,g],[f,0,-g]].map(v=>v.map(k=>(k*l).toFixed(4)));})();
/** GLSL: the sewn football: x = how far from the seam (0 = on it), y = 1 on a five-cornered patch. */
export const FOOTBALL=/* glsl */`vec2 sewn(vec3 q){float a=0.,b=0.,k=0.,d;${PENT.map(v=>`d=abs(dot(q,vec3(${v})))*.9742;if(d>a){b=a;a=d;k=1.;}else if(d>b)b=d;`).join('')}${HEX.map(v=>`d=abs(dot(q,vec3(${v})));if(d>a){b=a;a=d;k=0.;}else if(d>b)b=d;`).join('')}return vec2(a-b,k);}`;
