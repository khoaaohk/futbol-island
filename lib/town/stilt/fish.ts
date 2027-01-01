/** The fish under Nando's house: company, not decoration. A school goes round between the posts; part of it falls in beside and a little ahead of somebody who swims slowly, for a while, then turns back; quick strokes scatter it and it gathers again. Single ones live at a post,
 *  shy ones at the edge of the walk dart off when somebody comes. Pure numbers, no three.js (tests/stilt-house.cjs swims with them); look.ts draws them in one go. Nothing runs while the clear water is not shown. */
import {POSTS,WATER} from './plan';
export const FISH={school:26,stay:9,shy:14} as const,COUNT=FISH.school+FISH.stay+FISH.shy;
/** They keep under the surface and over the sand as it is drawn from the air. */
export const TOP=WATER-.38,LOW=-2.55;
const STAY=[[-10.3,-1],[-5,7.3],[1,7.2],[12.6,1],[13,7],[-6,-1.2],[4,-8.3],[4.6,2.6],[-9.8,8.8]] as const,EDGE=[[2.4,9.6],[5,10],[7.6,9.5],[17.4,7.4],[17.8,8.8],[14,13],[12.6,12.7],[-16.6,5.4],[-16.8,7.2],[-13.4,11.9],[-12.5,-5],[15.4,-6],[-6,-10.8],[3,-10.9]] as const;
export type Swimmer={u:number;v:number;/** the body's height */y:number;/** in the water; m/s; the way it goes (a unit) */swims:boolean;speed:number;du:number;dv:number;/** somebody near the water at all */here:boolean};
export type Eye={u:number;y:number;v:number};
/** The school's round: lanes between the posts, out under the edge of the walk and back. */
export const lane=(a:number)=>{const k=1+.17*Math.sin(3*a);return [1+12.2*k*Math.cos(a),-.2+8.3*k*Math.sin(a)] as const;};
export function createFish(seed=9){let q=seed,time=0;const r=()=>{q=q*16807%2147483647;return (q&0xffffff)/0x1000000;};
 const N=COUNT,x=new Float32Array(N),y=new Float32Array(N),z=new Float32Array(N),vx=new Float32Array(N),vz=new Float32Array(N),yaw=new Float32Array(N),size=new Float32Array(N),beat=new Float32Array(N),off=new Float32Array(N*3),fear=new Float32Array(N);let mate=0,rest=0,round=1.2;
 const kind=(i:number)=>i<FISH.school?0:i<FISH.school+FISH.stay?1:2,home=(i:number)=>kind(i)===1?STAY[i-FISH.school]:EDGE[i-FISH.school-FISH.stay];
 for(let i=0;i<N;i++){const k=kind(i);off.set([(r()-.5)*1.7,-1.05-r()*1.1,(r()-.5)*1.7],i*3);size[i]=k===0?.36+.14*r():k===1?.55+.16*r():.44+.18*r();const p=k?home(i):lane(round-(i/FISH.school)*.42);x[i]=p[0]+(k?0:off[i*3]);z[i]=p[1]+(k?0:off[i*3+2]);y[i]=off[i*3+1];}
 return {x,y,z,yaw,size,beat,kind,get mates(){return mate;},/** how many keep the swimmer company */
  step(dt:number,me:Swimmer,eye:Eye|null=null){time+=dt;round+=dt*.075;const slow=me.swims&&me.speed>.25&&me.speed<2.6,fast=me.swims&&me.speed>3.1,near=Math.hypot(me.u-1,me.v)<19;
   if(rest>0)rest-=dt;if(slow&&near&&rest<=0)mate+=dt;else if(mate>0){mate=0;rest=fast?3:1.5;}if(mate>14){mate=0;rest=7;}
   for(let i=0;i<N;i++){const k=kind(i),o=i*3;let tx:number,tz:number,ty=off[o+1]+.12*Math.sin(time*.8+i),sp:number;
    if(k===0){const with_=mate>.4+i*.12&&i%5<3;if(with_){/* beside and a little ahead, in two loose lines */const s=i%2?1:-1,row=(i>>1)%5,a=1.5-row*.55+.25*Math.sin(time*.6+i),b=s*(1.05+.28*(i%3)+.2*Math.sin(time*.9+i*2));tx=me.u+me.du*a-me.dv*b;tz=me.v+me.dv*a+me.du*b;ty=Math.min(TOP,me.y+.25-.18*(i%4));sp=Math.max(1.2,me.speed*1.25);}
     else{const p=lane(round-(i/FISH.school)*.42);tx=p[0]+off[o];tz=p[1]+off[o+2];sp=1.5;}}
    else{const h=home(i),a=time*(.3+.02*i)+i*2.1,w=k===1?.9:.75;tx=h[0]+Math.sin(a)*w;tz=h[1]+Math.sin(a*2)*w*.5;sp=k===1?.8:.7;}
    /* somebody comes: the shy ones go, the others only from quick strokes */const du=x[i]-me.u,dv=z[i]-me.v,d=Math.hypot(du,dv)||.01,reach=!me.here?0:k===2?(me.speed>.5?3.4:1.7):fast?3.2:k===1?.9:.55;
    if(d<reach)fear[i]=Math.max(fear[i],k===2?1.6:fast?1.3:.35);fear[i]-=dt;const flee=fear[i]>0;let wx=tx-x[i],wz=tz-z[i],wl=Math.hypot(wx,wz)||.01;const want=flee?(k===2||fast?4.6:1.6):Math.min(sp*(wl>3?1.7:1),wl*1.6+.12);
    if(flee&&d<6.5){wx=du/d+.35*Math.sin(i*2.4);wz=dv/d+.35*Math.cos(i*2.4);wl=Math.hypot(wx,wz)||.01;}wx=wx/wl*want;wz=wz/wl*want;
    /* round the posts */for(const p of POSTS){const a=x[i]-p.u,b=z[i]-p.v,m=a*a+b*b;if(m>1.1||m<1e-6)continue;const l=Math.sqrt(m),e=(1.05-l)*2.4*(.5+want),s=a*wz-b*wx>0?1:-1;wx+=a/l*e-b/l*e*s*.8;wz+=b/l*e+a/l*e*s*.8;}
    const g=1-Math.exp(-dt*(flee?9:3.2));vx[i]+=(wx-vx[i])*g;vz[i]+=(wz-vz[i])*g;x[i]+=vx[i]*dt;z[i]+=vz[i]*dt;y[i]+=((flee?Math.max(LOW,ty-.5):ty)-y[i])*(1-Math.exp(-dt*1.6));y[i]=Math.min(TOP,Math.max(LOW,y[i]));
    for(const p of POSTS){const a=x[i]-p.u,b=z[i]-p.v,m=p.r+.14+size[i]*.2,l=a*a+b*b;if(l<m*m){const s=Math.sqrt(l)||.01;x[i]=p.u+a/s*m;z[i]=p.v+b/s*m;}}
    if(eye&&eye.y<.2){const a=x[i]-eye.u,b=y[i]-eye.y,c=z[i]-eye.v,l=Math.hypot(a,b,c);if(l<.95){const s=(.95-l)/(l||.01);x[i]+=a*s;z[i]+=c*s;}}
    const v=Math.hypot(vx[i],vz[i]);if(v>.05){let t=Math.atan2(vz[i],vx[i])-yaw[i];t-=Math.round(t/6.28318)*6.28318;yaw[i]+=t*(1-Math.exp(-dt*(flee?12:5)));}beat[i]=(beat[i]+dt*(5+v*5))%6283.18;}}};}
export type Shoal=ReturnType<typeof createFish>;
