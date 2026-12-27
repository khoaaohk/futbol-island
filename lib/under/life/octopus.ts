/** A reef octopus: eight arms that feel their way over the sand, skin that changes colour in a wave from mantle to arm tips, slit eyes; too close and it flashes pale and jets away, mantle first, arms trailing, then sinks like an open umbrella.
 *  A ball it catches with its front arms, has a look at you and throws it back (toss.ts).
 *  Football idea: change your look to lose your marker; and leave before the tackle comes. */
import type {Swims} from './body';
import {ball,both,build,clamp,col,ease,hash,herd,lifeMaterial,spread,wrap,through,type Life,type LifeOptions,type Patch,type V3,once,len} from './kit';
import {escape} from './act';
import {TOSS} from './toss';
const L=.66,ARM=(s:number)=>.040*Math.pow(1-s,.85)+.0045;
/** The sack of the body: middle (y, z), half width, half height; it leans back over the arms. */
const SACK=[[.115,.035,.070,.060],[.185,.020,.082,.078],[.245,-.030,.090,.082],[.300,-.105,.128,.112],[.345,-.205,.150,.132],[.355,-.310,.130,.116],[.335,-.390,.075,.070],[.325,-.418,.004,.004]] as const;
export function octopusModel(){
 const p:Patch[]=[],ring=(u:number,v:number):V3=>{const r=through(SACK,u),e=.02,a=through(SACK,Math.max(0,u-e)),b=through(SACK,Math.min(SACK.length-1,u+e)),y=b[0]-a[0],z=b[1]-a[1],l=len(y,z)||1,w=v*Math.PI*2,c=Math.cos(w),s=Math.sin(w);return [s*r[2],r[0]-z/l*c*r[3],r[1]+y/l*c*r[3]];};
 // v = 0 lies on top of the leaning sack
 p.push({part:0,S:ring,us:[0,.7,1.4,2,2.5,3,3.5,4,4.5,5,5.5,6,6.5,7],vs:spread(0,1,16),fu:[0,2,3.5,5,7],fv:spread(0,1,6),skin:(u,v,q)=>[u/7,Math.min(v,1-v)*2,0]});
 for(let i=0;i<8;i++)p.push({part:5,S:(u,v)=>{const r=ARM(u),a=v*Math.PI*2-Math.PI/2;return [Math.cos(a)*r,Math.sin(a)*r,u*L];},us:[0,.07,.14,.22,.30,.38,.46,.54,.62,.70,.78,.86,.93,1],vs:spread(0,1,6),fu:[0,.3,.65,1],fv:[0,1/3,2/3,1],skin:(u,v)=>[u*L,(v>.5?v-1:v)*Math.PI*2*ARM(u),i]});
 p.push({part:6,S:(u,v)=>{const a=v*Math.PI*2,r=.045+u*.235;return [Math.cos(a)*r,.13,Math.sin(a)*r];},us:spread(0,1,3),vs:spread(0,1,32),skin:u=>[u*.2,.03,0],to:[0,.13,0],out:-1});
 p.push(...both(s=>ball(1,[.060*s,.262,.028],[.036,.034,.038],5,8,0,[.05*s,.23,.02])),...both(s=>ball(2,[.078*s,.268,.036],[.024,.026,.027],5,10,0,[.05*s,.23,.02])));
 return build(p);}
const POSE=/* glsl */`
// iA: step, jet 0..1, breath of the jet, how far it is off the sand. iB: colour from, to, how far the change has run, a ball in its arms
// round a ball before its face: the two in front from below, the next two over its sides; the others stand as ever
vec3 hug(float i,float s){float d=i<1.5?1.:-1.,front=step(.5,i)*step(i,2.5),q=(i+.5)*.7854;vec3 B=vec3(0.,.26,.40),e=normalize(mix(vec3(d,.42,0.),vec3(d*.62,-1.,0.),front)),a=vec3(cos(q)*.05,.115,sin(q)*.05);float R=.182,o=.95+max(0.,s-.34)*${(L).toFixed(2)}/R;vec3 w=B+R*(e*sin(o)-vec3(0.,0.,cos(o)));return s<.34?mix(a,w,smoothstep(0.,1.,s/.34))+e*.10*sin(3.1416*clamp(s/.34,0.,1.)):w;}
vec3 arm(float i,float s){float J=iA.y,A=iA.w,q=(i+.5)*.7854,w=uTime*1.15+i*2.1;
 float th=q+(.34*sin(s*4.4-w)+.20*sin(s*7.-w*1.7))*s*(1.-.4*A)+s*s*s*1.25*sin(i*2.4+uTime*.23),r=.050+${L.toFixed(2)}*(s*.95-.12*s*s)*(1.-.12*A);
 float st=max(0.,sin(iA.x-i*2.356))*(1.-A);float y=.130*(1.-smoothstep(0.,.40,s))+.020+st*.085*sin(3.1416*min(1.,s*1.1))+.11*smoothstep(.70,1.,s)*(.5+.5*sin(w*.7))+A*(-.16*s+.10*s*s+.05*sin(s*5.-w*2.));
 vec3 c=vec3(cos(th)*r,y,sin(th)*r);
 vec3 j=vec3(cos(q)*(.045+.030*sin(3.1416*s)+.02*s),.105+sin(q)*(.040+.025*sin(3.1416*s))-.10*s+.030*s*sin(s*6.-uTime*7.+i),.05+s*${(L*1.06).toFixed(3)});c=mix(c,j,J);return i<3.5&&iB.w>.001?mix(c,hug(i,s),iB.w):c;}
vec3 pose(vec3 p,vec4 s){
 if(s.x>4.5&&s.x<5.5){float k=clamp(p.z/${L.toFixed(2)},0.,1.);vec3 c=arm(s.w,k),d=normalize(arm(s.w,min(k+.03,1.03))-arm(s.w,k-.03)),x=normalize(cross(vec3(0.,1.,0.),d)+vec3(1e-4,0.,0.)),y=cross(d,x);return c+x*p.x+y*p.y;}
 if(s.x>5.5){float r=length(p.xz),k=clamp((r-.045)/.235,0.,1.),th=atan(p.z,p.x),gap=.5+.5*cos(th*8.),e=k*(1.-.42*gap*k),ss=e*.34;vec2 u=vec2(cos(th),sin(th));
  vec3 c=vec3(u.x*(.050+e*.215),.130*(1.-smoothstep(0.,.40,ss))+.022+.012*gap+iA.w*(-.16*ss),u.y*(.050+e*.215)),j=vec3(u.x*(.05+.03*k),.105+u.y*(.045+.02*k)-.03*k,.05+k*.20);return mix(c,j,iA.y)+vec3(0.,(.13-p.y)*-1.,0.);}
 float b=1.+(.045*sin(uTime*1.5)*(1.-iA.y)-.20*iA.z)*smoothstep(-.06,-.22,p.z);p.x*=b;p.y=.32+(p.y-.32)*b;p.z*=1.+.16*iA.y*smoothstep(-.03,-.3,p.z);
 return p;}`;
const PAINT=/* glsl */`
wet=.6;rim=.4;bool army=part>4.5;
if(part>1.5&&part<2.5){// a gold eye with a lying slit
 vec2 d=S.yz/.0265;a=mix(${col('#e8b64a')},${col('#a8641e')},smoothstep(.2,.9,length(d)));float slit=smoothstep(.20,.12,abs(d.y+.10*d.x*d.x))*smoothstep(.72,.62,abs(d.x));a=mix(a,vec3(.006),slit);a=mix(a,vec3(.03,.012,.01),smoothstep(.84,.95,length(d)));a=mix(a,vec3(1.6),smoothstep(.20,.12,length(d-vec2(.22,.42))));wet=1.;rim=0.;
}else{
 float run=army?.45+S.y*.8:S.y*.42;vec2 q=army?vec2(S.y*13.+S.w*7.,S.z*22.):vec2(S.z*5.2,S.y*8.5+.3);if(part<1.5&&part>.5)q=P.xz*14.;
 vec3 c=lfCell(q);float nz=lfN(q*2.7),fine=lfN(q*8.);
 vec3 d0[5],p0[5];d0[0]=${col('#a5341f')};p0[0]=${col('#f3a06c')};d0[1]=${col('#a3834f')};p0[1]=${col('#f0dcae')};d0[2]=${col('#4b2f86')};p0[2]=${col('#c994e6')};d0[3]=${col('#14606a')};p0[3]=${col('#8fe0c0')};d0[4]=${col('#a79c92')};p0[4]=${col('#e6ded4')};
 vec3 d1=vec3(0.),p1=d1,d2=d1,p2=d1;for(int i=0;i<5;i++){float f=float(i);float u=step(abs(vB.x-f),.5),v=step(abs(vB.y-f),.5);d1+=d0[i]*u;p1+=p0[i]*u;d2+=d0[i]*v;p2+=p0[i]*v;}
 float ch=smoothstep(-.10,.10,vB.z*1.5-.15-run-(c.y-.5)*.35-(nz-.5)*.2);vec3 dk=mix(d1,d2,ch),pl=mix(p1,p2,ch);
 float net=smoothstep(.30,.04,c.x),spot=smoothstep(.34,.12,c.z)*step(.45,c.y);a=mix(dk,mix(dk,pl,.38),smoothstep(.25,.8,nz));a=mix(a,dk*.55,net*.55);a=mix(a,pl,spot*.75);vec3 g=lfCell(q*4.3);a=mix(a,mix(dk*.8,pl,g.y),.20*smoothstep(.02,.25,g.x));a*=.84+.30*fine;
 a+=pl*.35*smoothstep(.10,.0,abs(ch-.5))*step(.01,vB.z)*step(vB.z,.99);
 n=normalize(n+(vec3(lfN(q*3.+.1),lfN(q*3.+5.),lfN(q*3.+9.))-.5)*.35*(1.-smoothstep(1.5,5.,far)));
 if(army&&part<5.5){float r=.040*pow(max(0.,1.-S.y/${L.toFixed(2)}),.85)+.0045,x=S.z/r,under=smoothstep(1.15,.90,abs(x));// pale below, two rows of suckers
  a=mix(a,mix(mix(dk,pl,.75),vec3(.90,.66,.56),.45),under);float sz=max(.010,r*.62);vec2 g=vec2(fract(S.y/sz+step(0.,x)*.5)-.5,(abs(x)-.48)*1.15);float l=length(g);float px=fwidth(S.y)/sz;a=mix(a,mix(vec3(.45,.20,.18),vec3(1.,.93,.86),smoothstep(.16,.24,l)),smoothstep(.42,.34,l)*under*(1.-smoothstep(.4,1.,px)));ao=mix(1.,.8,under);}
 if(part>5.5){a=mix(a,mix(dk,pl,.25),.5);if(!gl_FrontFacing)a=mix(mix(dk,pl,.6),vec3(.80,.52,.45),.4);}
}`;
/** It goes any way on its arms and by its breath, mantle first (body.ts). */
const OCTO_SWIMS:Swims={cruise:.5,push:12,brake:5,turn:5,quick:5,climb:0,nod:2,lean:0,most:.1,hover:7,hold:6,bend:0,beat:12};
export function createOctopus(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-6,0],R=o.range??4,size=o.scale??1.5,floor=o.floor??(()=>at[1]),seed=o.seed??1;
 const h=herd({name:'octopus',firm:true,floor:o.floor,built:once('octopus',octopusModel),material:lifeMaterial(o.U,{name:'octopus',pose:POSE,paint:PAINT,step:.004,side:2}),n,U:o.U,tier,r:.8*size,from:7,to:11,see:40,swim:{...OCTO_SWIMS,rocks:o.rocks,wide:.36*size,low:-.03}});
 const all=Array.from({length:n},(_,i)=>{const x=at[0]+(hash(seed+i*5)-.5)*R,z=at[2]+(hash(seed+i*5+2)-.5)*R;return {x,z,y:floor(x,z),yaw:hash(seed+i)*6.28,step:0,go:0,jet:0,run:-1,puff:0,air:0,vx:0,vy:0,vz:0,tx:x,tz:z,wait:2,from:i%4,to:i%4,ch:1,next:3+i,tilt:0,calm:0,k:i,/** Seconds it still has the ball; how far its arms are round it. */has:-1,arms:0};});
 const paint=(c:typeof all[number],to:number)=>{if(to===c.to)return;c.from=c.to;c.to=to;c.ch=0;};
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i];const dx=c.x-p.x,dz=c.z-p.z,d=len(dx,p.y-c.y-.3,dz),low=floor(c.x,c.z);
   if(dt>0){c.ch=Math.min(1,c.ch+dt*(c.run>=0?2.6:.7));c.next-=dt;c.calm-=dt;
    const hurt=h.news[i]===1;if(h.news[i]===2){/* a pass: it stays, arms round the ball, turns to you, another colour */c.has=TOSS.octopus.hold!;c.run=-1;c.calm=9;c.tx=c.x;c.tz=c.z;c.wait=4;c.next=5;paint(c,(c.to+1)%4);}h.news[i]=0;c.has-=dt;const got=c.has>.1;c.arms+=((got?1:0)-c.arms)*(1-Math.exp(-dt*(got?10:18)));/* touched again on its way: a new push, another colour */if(c.run<0&&(hurt||d<1.9&&c.calm<0)||hurt&&c.run>.5){// away: mantle first, so it looks at you as it goes
     const again=hurt&&c.calm>0;c.run=0;c.calm=9;paint(c,again?2:4);const l=len(dx,dz)||1,ax=dx/l+(at[0]-c.x)*.25,az=dz/l+(at[2]-c.z)*.25,a=hurt?escape(h.mesh.knock,i,c.x,c.y+.4,c.z,.5*size,ax,az):Math.atan2(ax,az),v=again?4.4:3.4;c.vx=Math.sin(a)*v;c.vz=Math.cos(a)*v;c.vy=again?1.9:1.5;}
    if(c.run>=0){c.run+=dt;const pulse=Math.max(0,Math.sin(c.run*6.5));c.puff=pulse*(c.run<1.7?1:0);const jet=c.run<1.75?1:0;c.jet+=(jet-c.jet)*(1-Math.exp(-dt*(jet?9:3)));c.air+=((c.y>low+.12?1:0)-c.air)*(1-Math.exp(-dt*4));
     const drag=Math.exp(-dt*(jet?.35:1.5));c.vx=c.vx*drag;c.vz=c.vz*drag;c.vy+=((jet?.9:-.55)-c.vy)*(1-Math.exp(-dt*1.6));c.x+=c.vx*dt*(jet?.6+.8*pulse:1);c.z+=c.vz*dt*(jet?.6+.8*pulse:1);c.y=Math.min(-.6,c.y+c.vy*dt);
     const v=len(c.vx,c.vz);if(v>.4)c.yaw+=clamp(wrap(Math.atan2(-c.vx,-c.vz)-c.yaw)*(1-Math.exp(-dt*9)),-dt*8,dt*8);c.tilt+=((jet?-.25:0)-c.tilt)*(1-Math.exp(-dt*3));
     if(c.run>1&&c.run<1.2)paint(c,2);if(c.y<=low&&c.run>1.75){c.y=low;c.run=-1;c.wait=3.6;c.tx=c.x;c.tz=c.z;c.next=2.5;}}
    else{/* safe again it turns round and has a look at you */if(c.calm>2.4&&d<(got?30:14))c.yaw+=clamp(wrap(Math.atan2(-dx,-dz)-c.yaw)*(1-Math.exp(-dt*(got?6:3))),-dt*(got?4.5:2.6),dt*(got?4.5:2.6));c.jet*=Math.exp(-dt*4);c.air*=Math.exp(-dt*4);/* the throw: its mantle pushes once, it leans back and forth again */c.puff=c.has>-.3&&c.has<.1?1:0;c.tilt+=((got?-.20:c.has>-.25?.22:0)-c.tilt)*(1-Math.exp(-dt*(c.has>-.25?9:3)));c.y+=(low-c.y)*(1-Math.exp(-dt*6));
     if(c.next<0){c.next=6+hash(t+i)*6;const near=d<5;paint(c,near?[0,2,3][Math.floor(hash(t*1.3+i)*3)]:[1,0,3][Math.floor(hash(t*1.7+i)*3)]);}
     const gx=c.tx-c.x,gz=c.tz-c.z,l=len(gx,gz);if(l<.15){c.go*=Math.exp(-dt*3);if((c.wait-=dt)<0){c.wait=2+hash(t*.9+i)*4;const a=hash(t*2.1+i)*6.28,r=R*Math.sqrt(hash(t*3.3+i));c.tx=at[0]+Math.cos(a)*r;c.tz=at[2]+Math.sin(a)*r;}}
     else{c.go+=(1-c.go)*(1-Math.exp(-dt*2));const v=.30*c.go*(.75+.35*Math.sin(c.step));c.x+=gx/l*v*dt;c.z+=gz/l*v*dt;c.yaw+=wrap(Math.atan2(gx,gz)-c.yaw)*(1-Math.exp(-dt*1.4));}
     c.step+=dt*(.5+3.2*c.go);}}
   h.put(i,c.x,c.y+.02*size,c.z,c.tilt,c.yaw,0,size);const j=i*4;h.iA[j]=c.step;h.iA[j+1]=ease(0,1,clamp(c.jet,0,1));h.iA[j+2]=c.puff;h.iA[j+3]=c.air;h.iB[j]=c.from;h.iB[j+1]=c.to;h.iB[j+2]=c.ch;h.iB[j+3]=c.arms;}
  h.show();}};}
