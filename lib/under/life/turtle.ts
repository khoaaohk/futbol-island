/** A green sea turtle, 1.3 m from beak to tail: a few slow wing beats of the front flippers, then a long glide; it looks at you as it passes.
 *  Football idea (AGENTS.md): it saves its strength between strokes, as a midfielder walks when the ball is far and bursts when it counts. */
import type {Swims} from './body';
import {aside,ball,both,build,clamp,col,ease,fin,hash,herd,lifeMaterial,loft,mover,square,steer,wrap,type Life,type LifeOptions,type Mover,type V3,once,len} from './kit';
// z, half width, height of the dome, depth of the belly plate, squareness, axis
const SHELL=[[.545,.012,.008,.008,1],[.515,.15,.04,.045,.96],[.42,.30,.115,.085,.94],[.27,.405,.180,.105,.93],[.07,.445,.218,.110,.93],[-.13,.422,.212,.108,.93],[-.31,.352,.170,.098,.94],[-.45,.240,.110,.078,.95],[-.555,.105,.05,.045,.97],[-.60,.012,.008,.008,1]] as const;
const HEAD=[[.36,.105,.075,.085,1,-.015],[.50,.092,.078,.082,1,.0],[.62,.094,.088,.080,1,.022],[.72,.112,.108,.086,.95,.038],[.81,.112,.106,.086,.93,.040],[.885,.090,.082,.078,.92,.034],[.94,.056,.046,.064,.92,.022],[.968,.022,.016,.036,1,.006],[.972,.002,.002,.004,1,-.004]] as const;
/** How far out on the shell a point lies: 0 its crown .. 1 its rim. */
const W=(z:number)=>{let i=0;while(i<SHELL.length-2&&SHELL[i+1][0]>z)i++;const a=SHELL[i],b=SHELL[i+1];return a[1]+(b[1]-a[1])*clamp((a[0]-z)/(a[0]-b[0]),0,1);};
const rim=(x:number,z:number)=>{const X=Math.abs(x),Z=z+.03;let lo=.02,hi=1.3;for(let i=0;i<24;i++){const m=(lo+hi)/2,q=Z/m-.03;if(q>.545||q<-.60||X/m>W(q))lo=m;else hi=m;}return Math.min(1,hi);};
export function turtleModel(){
 const shell=loft(0,SHELL,[0,.35,1,1.6,2.3,3,3.7,4.4,5.1,5.8,6.5,7.2,8,8.6,9],24,[0,1,2.5,4.5,6.5,8,9],10,{shape:(p,co)=>{if(co>0)p[1]=p[1]*(.62+.38*co**.6);/* the rim flares */},skin:(_u,_v,p)=>[rim(p[0],p[2]),Math.atan2(Math.abs(p[0]),p[2]+.03),0]});
 const F:V3[]=[[.27,-.02,.43],[.50,-.025,.515],[.77,-.03,.44],[.98,-.035,.22],[1.09,-.04,-.05]],B:V3[]=[[.27,-.02,.20],[.48,-.025,.255],[.69,-.03,.19],[.885,-.035,.04],[1.075,-.04,-.07]];
 const f:V3[]=[[.17,-.03,-.40],[.31,-.035,-.52],[.385,-.04,-.69],[.33,-.04,-.84]],b:V3[]=[[.07,-.03,-.50],[.16,-.035,-.61],[.215,-.04,-.74],[.31,-.04,-.845]];
 return build([shell,loft(1,HEAD,[0,1,1.7,2.3,3,3.5,4,4.5,5,5.6,6.2,7,8],14,[0,1.5,3,4.5,6,8],6),
  ...both((_s,m)=>fin(3,F.map(m),B.map(m),[.05,.036,.026,.018,.008],[0,1,0],12,10,{far:3})),...both((_s,m)=>fin(4,f.map(m),b.map(m),[.032,.022,.014,.006],[0,1,0],6,8,{far:1})),
  loft(1,[[-.53,.04,.03,.03,1,-.03],[-.62,.026,.02,.02,1,-.035],[-.70,.004,.004,.004,1,-.04]],[0,1,2],6,undefined,0),
  ...both(s=>square(ball(2,[.092*s,.066,.800],[.030,.034,.036],6,10)))]);}
export const TURTLE={stroke:2.35,look:.55} as const;
const POSE=/* glsl */`
// iA: beat, how hard it beats, head turn, head nod. iB: turn, body bend, drawn in under the shell (bumped into)
vec3 pose(vec3 p,vec4 s){
 if(s.x>2.5&&s.x<3.5){float x=sign(p.x),k=s.w,T=iB.z,A=iA.y*(1.-T),G=1.-A;vec3 o=vec3(.25-.05*T,-.02,.32),d=(vec3(p.x*x,p.yz)-vec3(.25,-.02,.32))*(1.-.34*T);
  float q=iA.x-k*.85,f=A*.78*sin(q)*(.62+.5*k)-.10-.20*G*k-.10*G,w=-A*.80*cos(q)*(.30+.70*k)+.10*G,sw=A*.30*sin(iA.x+1.5)+.42*G+iB.x*x*.35*(1.-T)+.88*T;
  float c=cos(w),i=sin(w),m=-.55*k*k*.8;d=vec3(d.x,d.y*c-(d.z-m)*i,d.y*i+(d.z-m)*c+m);// the blade turns: front edge down on the way down
  c=cos(sw);i=sin(sw);d=vec3(d.x*c+d.z*i,d.y,d.z*c-d.x*i);c=cos(f);i=sin(f);d=vec3(d.x*c-d.y*i,d.x*i+d.y*c,d.z);d+=o;return vec3(d.x*x,d.yz);}
 if(s.x>3.5){float x=sign(p.x),k=s.w;p.y+=k*(.10*iA.y*sin(iA.x+2.2)-.02+.04*sin(uTime*.9+x));p.x+=k*(iB.x*.22+x*.03*sin(uTime*.7));p.z+=.20*iB.z*k;p.x*=1.-.42*iB.z*k;return p;}
 if(s.x>.5&&p.z>.30){float T=iB.z*smoothstep(.30,.44,p.z);p.z=mix(p.z,.36+(p.z-.36)*.42,T);p.xy*=1.-.14*T;p.y-=.012*T;float k=smoothstep(.38,.78,p.z);vec3 d=p-vec3(0.,0.,.40);float a=iA.z*k,c=cos(a),i=sin(a);d=vec3(d.x*c+d.z*i,d.y,d.z*c-d.x*i);a=iA.w*k;c=cos(a);i=sin(a);d=vec3(d.x,d.y*c+d.z*i,d.z*c-d.y*i);p=d+vec3(0.,0.,.40);}
 return p;}`;
const PLATES:readonly [number,number][]=[[0,.385],[0,.175],[0,-.050],[0,-.270],[0,-.455],[.235,.275],[.285,.065],[.270,-.155],[.185,-.350]];
const PAINT=/* glsl */`
vec3 pale=${col('#ead49a')},cream=${col('#f6e2ae')};
if(part<.5){
 if(M.y>-.12&&P.y>-.004){// the shell: five plates down the middle, four a side, the row round the rim; each with sun rays from its hind corner
  vec2 q=vec2(abs(P.x),P.z),c=vec2(0.);float d1=9.,d2=9.,id=0.;
  ${PLATES.map((p,i)=>`{vec2 e=q-vec2(${p[0].toFixed(3)},${p[1].toFixed(3)});e.x*=${p[0]?'1.':'.86'};float d=length(e);if(d<d1){d2=d1;d1=d;c=e;id=${i}.;}else d2=min(d2,d);}`).join('')}
  float hem=smoothstep(.845,.860,S.y),px=fwidth(P.x)+fwidth(P.z),seam=d2-d1;float k=S.z*3.82,mi=floor(k);
  float ms=min(fract(k),1.-fract(k))/3.82*.40;seam=mix(seam*.62,min(ms,abs(S.y-.852)*.42),hem);seam=mix(min(seam,abs(S.y-.852)*.42),seam,hem);
  vec2 r=mix(c+vec2(0.,.085),vec2(fract(k)-.5,(S.y-.80)*1.6)*.5,hem);id=mix(id,mi+20.,hem);
  float an=atan(r.x,r.y),ray=lfN(vec2(an*5.5+id*3.7,length(r)*5.)),fine=lfN(vec2(an*17.+id,length(r)*9.));
  vec3 dark=${col('#3d2a17')},gold=${col('#c8792c')},olive=${col('#6a5a2c')};
  a=mix(dark,olive,.35+.45*lfH(vec2(id,2.)));a=mix(a,gold,smoothstep(.40,.78,ray*.66+fine*.40)*.95);
  a*=.90+.20*smoothstep(.0,.05,seam);a=mix(a*.62,a,smoothstep(.003,.020,seam));a=mix(a,pale*.92,smoothstep(.0050+px*.7,.0015,seam)*(1.-smoothstep(.02,.05,px)*.6));
  a=mix(a,a*vec3(.72,.95,.72),smoothstep(.5,1.,lfN(P.xz*7.))*.5);wet=.55;ao=.80+.20*smoothstep(.0,.05,P.y);
 }else{// the belly plates
  a=cream;float s=min(abs(P.x),min(abs(abs(P.x)-.20),min(abs(P.z-.30),min(abs(P.z-.10),min(abs(P.z+.10),abs(P.z+.31))))));a=mix(a,${col('#c99a55')},smoothstep(.012,.004,s)*.6);a=mix(a,a*vec3(.93,.80,.55),smoothstep(.80,1.,S.y)*.6);wet=.1;}
}else if(part>1.5&&part<2.5){a=lfEye(S.yz,.031,${col('#6b4a22')},${col('#4d5636')});wet=.9;rim=0.;}
else{// skin: dark plates with pale lines between, big ones on the crown and along the front edge of the flippers, small ones inside
 bool head=part<1.5;vec2 q=head?vec2(P.z*13.,atan(P.x,P.y+.02)*2.0):vec2(S.y*mix(9.,15.,S.z),S.z*3.4+S.y*1.2);float neck=head?smoothstep(.66,.56,P.z):0.;if(head)q=mix(q,q*vec2(1.7,1.5),step(.5,neck));
 vec3 c=lfCell(q+(head?vec2(0.,3.):vec2(part*3.)));float px=fwidth(q.x)+fwidth(q.y);
 vec3 plate=mix(${col('#5d5230')},${col('#7f7a42')},c.y);plate=mix(plate,${col('#3f3a22')},smoothstep(.45,.0,c.z)*.45);
 float line=smoothstep(.115+px*.5,.035,c.x)*(1.-smoothstep(.7,1.6,px));a=mix(plate,pale,line*.92);
 float low=head?smoothstep(.10,-.45,M.y):smoothstep(.15,-.25,M.y);a=mix(a,mix(cream,${col('#8b7f4c')},(head?0.:smoothstep(.25,.95,S.w)*.55)+line*.18),low);
 if(head){a=mix(a,mix(a*.55+.25*pale,${col('#8a7338')},.4),smoothstep(.885,.925,P.z)*.8);// the horn of the beak, the mouth, the nostrils
  float my=-.012+.16*(.95-P.z)*(.95-P.z)*4.*.25+.010*smoothstep(.90,.79,P.z);a=mix(a,vec3(.035,.026,.012),lfLine(P.y,my,.0045)*smoothstep(.785,.80,P.z)*step(.004,abs(P.x))*.9);a=mix(a,vec3(.02),smoothstep(.009,.004,length(vec2(abs(P.x)-.018,P.y-.052)))*step(.9,P.z));}
 wet=.35;}`;
/** How it swims (body.ts): it rows itself round slowly, on its long glides it hardly turns. */
const TURTLE_SWIMS:Swims={cruise:.75,push:1.1,brake:.7,turn:.75,quick:1.7,climb:.45,nod:.55,lean:.5,most:.45,slip:.08,hold:1.5,bend:1.4,bent:1.2,beat:6};
export function createTurtle(o:LifeOptions&{/** Half size of the round it swims (m). */range?:number;/** Something else moves it (the Current): sets where it is and how it lies, gives its size (1 = its own, below 0 = it swims by itself). */carry?:(i:number,t:number,dt:number,m:Mover)=>number}):Life{
 const n=o.n??1,tier=o.tier??0,at=o.at??[0,-4,0],R=o.range??9,size=o.scale??1.05,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'turtle',built:once('turtle',turtleModel),material:lifeMaterial(o.U,{name:'turtle',pose:POSE,paint:PAINT,step:.006}),n,U:o.U,floor:o.floor,tier,r:1.1*size,/* (what the Current carries does not swim) */swim:o.carry?undefined:{...TURTLE_SWIMS,rocks:o.rocks,wide:.9*size,low:.6}});
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*3)*6.283;return {m:mover(at[0]+Math.cos(a)*R*.8,at[1],at[2]+Math.sin(a)*R*.8,a+Math.PI),a,q:0,amp:1,left:3+i,look:0,nod:0,up:0,wait:0,s:seed+i};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i];const m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);
   // strokes, then a glide; the beat ends where the flippers lie level, so nothing jumps
   if(c.wait>0){c.wait-=dt;if(c.wait<=0)c.left=2+Math.floor(hash(t+c.s)*3);}else{c.q+=dt*TURTLE.stroke*(d<2.2?1.35:1);if(c.q>6.2832){c.q-=6.2832;if(--c.left<=0)c.wait=2.2+hash(t*.7+c.s)*2.4;}}
   const hit=h.hit[i];if(h.news[i]){/* in go head and flippers, and it glides on */h.news[i]=0;c.wait=Math.max(c.wait,1.9);}
   c.amp+=((c.wait>0?.10:1)-c.amp)*(1-Math.exp(-dt*(c.wait>0?1.5+9*hit:2.6)));
   // round its home, a little up and down; gently round a swimmer who is in the way
   const own=o.carry?o.carry(i,t,dt,m):-1;if(own<0){c.a+=dt*.55/R;let tx=at[0]+Math.cos(c.a*2.0+c.s)*R,tz=at[2]+Math.sin(c.a*2.0+c.s)*R*.8,ty=at[1]+Math.sin(t*.11+c.s)*1.1;
   const near=1-ease(1.4,3.4,d);if(near>0){const w=near*5/Math.max(d,.3);tx-=dx*w;tz-=dz*w;ty+=near*1.2;}
   const low=floor(m.x,m.z)+.7;ty=Math.min(-.7,Math.max(ty,low+.2));
   const push=.42+.42*c.amp*(.6+.4*Math.max(0,-Math.cos(c.q)));steer(m,tx,ty,tz,push*size,.42,.75,dt);aside(m,dx,dy,dz,d,1.2,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*3));}
   const see=(1-ease(3.5,8,d))*TURTLE.look,b=wrap(Math.atan2(dx,dz)-m.yaw),k=1-Math.exp(-dt*2);c.look+=((Math.abs(b)<2.2?clamp(b,-1,1)*see:0)-c.look)*k;c.nod+=(clamp(dy/Math.max(d,.5),-1,1)*see*.8-m.pitch*.3-c.nod)*k;c.up=.03*c.amp*Math.sin(c.q+.6);
   const free=!o.carry;h.put(i,m.x,m.y-c.up,m.z,(free?0:m.pitch)+.05*c.amp*Math.sin(c.q+1.9),m.yaw,free?0:m.roll,own<0?size:size*own);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=c.nod;if(o.carry)h.iB[j]=m.turn;h.iB[j+2]=Math.min(1,hit*1.15);}
  h.show();}};}
