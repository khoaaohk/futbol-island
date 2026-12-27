/** Two that live on the floor, one program: the reef lobster with its long feelers, that walks forward and leaves backward, and starfish in six colours, a handful to a draw.
 *  Football idea, lobster: back-pedal with your face to the ball; only when it gets tight, one quick burst to get away. Starfish: five arms, one body, like a five-a-side team that opens out and closes together. */
import {aside,ball,build,clamp,col,ease,glance,go,hash,herd,len,lifeMaterial,loft,once,past,spread,through,wrap,type Life,type LifeOptions,type Patch,type V3} from './kit';
/** z, half width, height over the axis, depth under it, squareness, height of the axis: the shield, then the tail. */
const SHIELD=[[.176,.003,.004,.004,1,.098],[.150,.012,.010,.012,1,.092],[.118,.030,.026,.028,1,.080],[.075,.043,.040,.038,1,.074],[.020,.050,.049,.042,1,.071],[-.040,.051,.050,.042,1,.070],[-.085,.046,.045,.038,1,.069],[-.108,.034,.034,.030,1,.068]] as const;
const TAIL=[[-.088,.040,.040,.032,1,.068],[-.110,.044,.043,.034,1,.067],[-.150,.043,.042,.033,1,.064],[-.195,.040,.039,.031,1,.059],[-.240,.036,.035,.028,1,.053],[-.280,.031,.030,.024,1,.046],[-.306,.022,.020,.018,1,.041],[-.312,.006,.008,.008,1,.040]] as const;
/** A limb along a bent line: points, half width and half height at each. a = share along, b = share round, flex = share along. */
const limb=(part:number,pts:V3[],r:readonly (readonly [number,number])[],nu:number,nv:number,far?:[number,number]):Patch=>{const n=pts.length-1,S=(u:number,v:number):V3=>{const c=through(pts,u*n),a=through(pts,Math.max(0,u-.02)*n),b=through(pts,Math.min(1,u+.02)*n),[w,h]=through(r,u*n),t=[0,1,2].map(i=>b[i]-a[i]),l=len(t[0],t[1],t[2])||1,x=t[0]/l,y=t[1]/l,z=t[2]/l,q=len(x,z)||1,s:V3=[z/q,0,-x/q],o:V3=[y*s[2],z*s[0]-x*s[2],-y*s[0]],k=v*Math.PI*2,C=Math.cos(k)*h,D=Math.sin(k)*w;return [0,1,2].map(i=>c[i]+o[i]*C+s[i]*D) as V3;};
 return {part,S,us:spread(0,1,nu),vs:spread(0,1,nv),...(far?{fu:spread(0,1,far[0]),fv:spread(0,1,far[1])}:{to:pts[0]}),skin:(u,v)=>[u,v,u]};};
export function lobsterModel(){const n=SHIELD.length-1,m=TAIL.length-1,p:Patch[]=[loft(0,SHIELD,[0,1,1.7,2.4,3.1,3.8,4.5,5.2,6,n],12,[0,2,4,n],6),
  // five rings that lap over each other
  loft(1,TAIL,spread(0,m,16),10,[0,2,4,6,m],5,{shape:(q,co)=>{const f=((-.100-q[2])/.040);if(f>0&&f<5){const g=f-Math.floor(f),k=1+.085*(1-g)*(1-.4*g);q[0]*=k;if(co>0)q[1]=.060+(q[1]-.060)*k;}}}),
  // the tail fan: five leaves
  {part:2,S:(u,v)=>{const r=u*5,f=r-Math.floor(r),lobe=Math.sqrt(Math.max(0,1-(2*f-1)**2)),a=(u-.5)*2.5,L=.030+(.066+.018*(1-Math.abs(u-.5)*2))*(.42+.58*lobe),l=.012+L*v;return [Math.sin(a)*l,.042-.006*v-.010*Math.abs(a)*v+.003*lobe,-.296-Math.cos(a)*l];},us:spread(0,1,20),vs:[0,.5,1],fu:[0,.5,1],fv:[0,1],skin:(u,v)=>[u,v,v],out:1}];
 for(const s of [1,-1]){const x=(q:V3[])=>q.map(([a,b,c])=>[a*s,b,c] as V3);
  // the arm of the claw, the claw, its finger; part 10 / 11 = left, right
  const c=s>0?10:11,big=s>0?1.08:.94;
  p.push(limb(c,x([[.034,.060,.080],[.078,.066,.112],[.104,.062,.160],[.100,.060,.196]]),[[.012,.012],[.013,.013],[.015,.014],[.017,.015]],4,5,[2,3]));
  p.push({...limb(c,x([[.100,.060,.186],[.104,.062,.222],[.098,.062,.268],[.084,.060,.312],[.070,.057,.346]]),[[.014,.013],[.034*big,.024*big],[.033*big,.022*big],[.017*big,.013*big],[.002,.002]],7,8,[4,4]),skin:(u,v)=>[1+u,v,1]});
  p.push({...limb(c+2,x([[.122,.062,.236],[.142,.062,.272],[.134,.061,.312],[.108,.058,.346]]),[[.010,.010],[.0165*big,.013*big],[.0125*big,.010*big],[.0015,.0015]],5,5),to:[.104*s,.060,.262] as V3,skin:(u,v)=>[1.3+.7*u,v,1]});
  // four walking legs, two joints each: part 20..27
  for(let i=0;i<4;i++){const z=.052-.036*i,o=[.052,.014,-.026,-.066][i];p.push(limb(20+i+(s<0?4:0),x([[.030,.050,z],[.086,.078,z+o*.5],[.122,.046,z+o*.9],[.140,.000,z+o*1.15]]),[[.0075,.0075],[.0062,.0062],[.0048,.0048],[.0012,.0012]],5,3,i%3?undefined:[2,3]));}
  // the long feelers, and a short pair
  p.push(limb(s>0?14:15,x([[.018,.092,.146],[.050,.128,.215],[.105,.190,.270],[.175,.232,.262],[.250,.244,.200],[.318,.236,.108]]),[[.0062,.0062],[.0050,.0050],[.0038,.0038],[.0030,.0030],[.0022,.0022],[.0008,.0008]],11,3,[4,2]));
  p.push(limb(s>0?16:17,x([[.010,.096,.158],[.020,.112,.205],[.030,.140,.236]]),[[.0034,.0034],[.0026,.0026],[.0008,.0008]],3,3));
  p.push(limb(3,x([[.018,.098,.122],[.026,.112,.128],[.031,.121,.131]]),[[.0062,.0062],[.0055,.0055],[.0060,.0060]],2,5,[1,3]),{...ball(4,[.033*s,.128,.133],[.0155,.0165,.0160],6,10,0,[.026*s,.108,.124]),vs:s>0?spread(-.5,.5,10):spread(0,1,10),...glance([.033*s,.128,.133],[.0155,.0165,.0160],s>0?1:-1,-.5*s,.87)});}
 return build(p);}
/** The star: a round middle and five arms, puffed up like a cushion. a = metres out, b = 0 on the ridge of an arm .. 1 in the notch, flex = share of the arm. */
export function starfishModel(){const step=Math.PI*2/5,out=.150,notch=.047,edge=(d:number)=>{/* straight from tip to notch, with a round tip */const c=Math.cos(d),s=Math.abs(Math.sin(d)),h=step/2,x=notch*Math.cos(h),y=notch*Math.sin(h),line=(out*1.14)*y/(y*c+((out*1.14)-x)*s);return Math.min(line,.128*c+Math.sqrt(Math.max(1e-5,.0215**2-(.128*s)**2)));};
 const W:number[]=[];for(let i=0;i<5;i++)for(const d of [0,.030,.085,.165,.300,.480,.628,.777,.957,1.092,1.172,1.227])W.push((i*step+d)/(Math.PI*2));W.push(1);
 const S=(u:number,v:number):V3=>{const a=v*Math.PI*2,i=Math.round(a/step),d=a-i*step,R=(()=>{const c=Math.cos(d),s=Math.abs(Math.sin(d)),inside=(.0215/.128)**2-s*s,line=edge(d);return inside>0?Math.max(line,.128*c+.128*Math.sqrt(inside)):line;})(),r=R*Math.sin(u*Math.PI/2)**.92,ridge=Math.exp(-((r*Math.sin(d))**2)/.00026),h=(.036*Math.exp(-r*r/.0040)+.026*(.45+.55*ridge)*(1-(r/.165)**2*.45))*Math.sqrt(Math.max(0,1-u**5));return [Math.sin(a)*r,h+.001,Math.cos(a)*r];};
 return build([{part:6,S:(u,v)=>{const q=S(1,v);return [q[0]*u*.985,.0012+.004*(1-u),q[2]*u*.985];},us:[0,.48,.79,1],vs:W.filter((_v,i)=>i%2===0),to:[0,.002,0],skin:(_u,v,p)=>{const a=v*Math.PI*2,d=a-Math.round(a/step)*step,r=len(p[0],p[2]);return [r,Math.abs(r*Math.sin(d))/.026,clamp((r*Math.cos(d)-.045)/(out-.045),0,1)];},out:-1},
  {part:5,S,us:[0,.30,.56,.78,.93,1],vs:W,fu:[0,.5,1],fv:spread(0,1,10),skin:(_u,v,p)=>{const a=v*Math.PI*2,d=a-Math.round(a/step)*step,r=len(p[0],p[2]);return [r,Math.abs(r*Math.sin(d))/.026,clamp((r*Math.cos(d)-.045)/(out-.045),0,1)];},out:1}]);}
/** Lobster, iA: step, how hard, tail tucked 0..1, own number; iB: claws up, feelers aside. Starfish, iA: slow breath, how far the tips curl, one arm up 0..1, colour; iB: which arm, all of them curled up (bumped into). uSkin: 0 lobster, 1 starfish. */
const HEAD='uniform float uSkin;';
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float ph=iA.w*6.283,sx=sign(p.x);
 if(uSkin>.5){float a=atan(p.x,p.z),i=floor(a/1.2566+.5),f=s.w*s.w,up=1.-smoothstep(.3,.6,abs(mod(i-iB.x+7.5,5.)-2.5));p.y+=f*(iA.y*(.5+.5*sin(iA.x+i*2.3+ph))*.022+iA.z*up*(.062+.018*sin(uTime*5.)));p.xz*=1.-f*iA.z*up*.14;p.y+=f*f*iB.y*.105;p.xz*=1.-f*iB.y*.42;p.x+=f*cos(a)*.010*sin(iA.x*.7+i*1.7);p.z-=f*sin(a)*.010*sin(iA.x*.7+i*1.7);return p;}
 float A=iA.y,k=iA.z;
 if((s.x>.5&&s.x<2.5)){float b=max(0.,-.100-p.z),c=k*4.6+.35*(1.-k)*sin(uTime*.8+ph)*.4,g=min(b,.30)*c;vec2 o=vec2(.055,-.100);float r=p.y-(.068-.10*b);float t=g,cs=cos(t),sn=sin(t);float w=c*c>1e-4?(1.-cs)/max(c,1e-3)*sign(c):0.,l=abs(c)>1e-2?sn/c:b;p.y=o.x+.013-w-.10*b*(1.-k)+r*cs;p.z=o.y-l-r*sn;if(s.x>1.5)p.x*=1.+.12*k;}
 else if(s.x>9.5&&s.x<13.5){float f=clamp(s.y,0.,1.),up=iB.x;p.y+=f*(.060*up+.010*sin(uTime*1.3+ph+sx)*(.4+up));p.x+=sx*f*(.016*up);if(s.x>11.5){float g=s.y-1.3;p.x+=sx*g*(.012+.016*sin(uTime*2.2+ph+sx*1.4)*(.3+up));}p.y+=A*.004*sin(iA.x+sx);}
 else if(s.x>13.5&&s.x<17.5){float f=s.w*s.w;p.x+=f*(.090*iB.y+.050*sin(uTime*.9+ph+sx*.8));p.y+=f*.040*sin(uTime*1.3+ph+sx*1.9);p.z+=f*(.060*sin(uTime*.7+ph+sx*2.4)+.050*iB.x);}
 else if(s.x>19.5){float i=s.x-20.,q=iA.x+(mod(i,2.)<.5?0.:3.1416)+(i>3.5?1.57:0.),f=smoothstep(.1,1.,s.y);p.z+=f*A*.032*sin(q);p.y+=f*A*.020*max(0.,cos(q));p.y+=k*f*.030;p.x-=sx*k*f*.050;}
 if(s.x<4.5||s.x>9.5&&s.x<19.5)p.y+=.004*sin(uTime*1.5+ph)+A*.0025*sin(iA.x*2.);
 return p;}`;
const PAINT=/* glsl */`
wet=.45;rim=.3;
if(uSkin>.5){float c=floor(vA.w*6.),r=S.y,b=S.z,g=lfN(P.xz*95.),f=lfN(P.xz*230.);
 vec3 A=c<.5?${col('#d8443c')}:c<1.5?${col('#6f4fc4')}:c<2.5?${col('#f08a3c')}:c<3.5?${col('#d9548f')}:c<4.5?${col('#2f86c9')}:${col('#e8c9b4')},B=c<.5?${col('#ffb59a')}:c<1.5?${col('#d9b8ff')}:c<2.5?${col('#ffe0b0')}:c<3.5?${col('#ffd0dc')}:c<4.5?${col('#a8e4ff')}:${col('#d8443c')};
 a=A*(.66+.34*g+.14*f);float q=r*78.,row=smoothstep(.34,.20,length(vec2(fract(q)-.5,(b-.10)*1.7)))*step(.030,r)*step(r,.141),two=smoothstep(.32,.18,length(vec2(fract(q*.8+.5)-.5,(b-.62)*1.6)))*step(.040,r),w=smoothstep(.5,1.3,fwidth(q));a=mix(a,B,mix(max(row,two*.8),.22,w)*.9);
 a=mix(a,B,smoothstep(.030,.006,r)*.30+smoothstep(.0080,.0060,length(P.xz-vec2(.012,.010)))*.8);a=mix(a,A*.45,smoothstep(.55,1.25,b)*.55*smoothstep(.02,.05,r));if(part>5.5){a=mix(B*.80,A,.55);a=mix(a,A*.40,smoothstep(.16,.06,b)*.8*step(.02,r));a=mix(a,B,smoothstep(.36,.22,length(vec2(fract(r*150.)-.5,(b-.36)*2.4)))*.85);}ao=part>5.5?.8:.50+.50*smoothstep(0.,.018,P.y);wet=.22;}
else{vec3 red=${col('#c2351f')},wine=${col('#6a141f')},cream=${col('#ecd2ba')},coral=${col('#f07a4c')},lilac=${col('#7a4fb0')},ink=${col('#16101e')};
 if(part>3.5&&part<4.5){vec3 q=P-vec3(sign(P.x)*.033,.128,.133),ax=normalize(vec3(sign(P.x)*.72,.10,.68)),s=normalize(cross(vec3(0.,1.,0.),ax));a=lfEye(vec2(dot(q,s),dot(q,cross(ax,s))),.0158,${col('#7fd8e8')},red);wet=1.;rim=0.;}
 else{float g=lfN(P.xz*60.+P.y*40.),f=lfN(P.zx*170.);a=mix(red*1.05,wine,.35*g);a*=.90+.16*f;
  if(part<1.5){a=mix(a,wine,smoothstep(.2,.95,M.y)*.42);a=mix(cream,a,smoothstep(.028,.058,P.y+.012*g));vec2 q=vec2(P.z,P.x+P.y*.4)*46.;a=mix(a,cream,lfDot(q,.19,.55)*.88*step(.045,P.y));
   if(part<.5){a=mix(a,wine*.6,smoothstep(.0045,.0015,abs(P.z+.012+.9*P.x*P.x*6.))*step(.06,P.y)*.8);a=mix(a,mix(coral,cream,.3),smoothstep(.09,.13,P.z)*.45);
    float my=.066+3.6*P.x*P.x;a=mix(a,ink,lfLine(P.y,my,.0016)*smoothstep(.100,.112,P.z)*smoothstep(.024,.018,abs(P.x))*.9);}
   else{float r=(-.100-P.z)/.040,e=fract(r);a=mix(a,wine*.55,smoothstep(.16,.02,e)*step(0.,r)*step(r,5.)*.75);a=mix(a,coral,smoothstep(.80,.98,e)*step(0.,r)*.40);}}
  else if(part<2.5){float r=abs(fract(S.y*5.)-.5)*2.;a=mix(a,wine*.7,smoothstep(.80,1.,r)*.8);a=mix(a,cream,smoothstep(.78,.94,S.z)*.85);a=mix(a,wine,.30*(1.-S.z));}
  else if(part>9.5&&part<13.5){a=mix(a,wine,smoothstep(.2,.95,M.y)*.30);a=mix(a,cream,lfDot(vec2(S.y*9.,S.z*7.),.17,.5)*.75);a=mix(a,mix(coral,cream,.45),smoothstep(1.62,1.95,S.y)*.85);a=mix(a,cream,smoothstep(.1,-.6,M.y)*.45);a=mix(a,wine*.6,smoothstep(.05,.0,abs(S.y-1.04))*.6);}
  else if(part>19.5){a=mix(mix(red,coral,.35),cream,smoothstep(.30,.42,abs(fract(S.y*4.)-.5))*.85);a=mix(a,lilac,smoothstep(.75,1.,S.y)*.6);}
  else if(part>13.5){a=mix(coral,cream,step(.62,fract(S.y*9.))*.75);wet=.2;}
  ao=.60+.40*smoothstep(.0,.05,P.y);}
}`;
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'bottom',pose:POSE,paint:PAINT,head:HEAD,uniforms:{uSkin:{value:skin}},step:.003,side:2});
const HERE={x:0,y:0,z:0};
/** The lobster: potters about its patch; you come near, it lifts its claws and backs away facing you, and at the last it claps its tail and is two metres further. */
export function createLobsters(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-6,0],R=o.range??1.7,size=o.scale??1.75,floor=o.floor??(()=>at[1]),seed=o.seed??1;
 const h=herd({name:'lobster',firm:true,built:once('lobster',lobsterModel),material:look(o,0),n,U:o.U,tier,r:.40*size,from:6,to:10,see:28}),P=h.P,wide=.36*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*3)*6.283,x=at[0]+Math.sin(a)*R*.5*i,z=at[2]+Math.cos(a)*R*.5*i;return {x,z,yaw:hash(seed+i*7)*6.283,tx:x,tz:z,wait:1+i,v:0,vx:0,vz:0,clap:0,rest:0,tuck:.12,up:0,feel:0,q:0,lift:0,y:floor(x,z),fx:0,fz:0,ax:1e9,az:0,aw:0,s:seed+i*4.1};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],dx=p.x-c.x,dz=p.z-c.z,d=len(dx,p.y-c.y-.25,dz),l=len(dx,dz)||1,hi=clamp(1-(t-heard)/2.6,0,1),near=1-ease(1.8,3.4,d),hit=h.hit[i];let go=0,turnTo=c.yaw,rate=0;
   if(dt>0){if(h.news[i]){/* claws up, one clap of the tail, and off backwards */h.news[i]=0;c.clap=.62;c.rest=2.6;c.vx=-dx/l*3.4;c.vz=-dz/l*3.4;}const hx=at[0]-c.x,hz=at[2]-c.z,home=len(hx,hz);c.rest-=dt;
    if(c.clap>0){c.clap-=dt;}
    else if(d<1.35&&c.rest<0){/* one clap: away from you, or round towards home when it is already far out */c.clap=.62;c.rest=2.6;let ax=-dx/l,az=-dz/l;if(home>R*1.5){ax+=hx/home*1.5;az+=hz/home*1.5;const q=len(ax,az)||1;ax/=q;az/=q;}c.vx=ax*3.1;c.vz=az*3.1;}
    else if(near>.25){turnTo=Math.atan2(dx,dz);rate=2.6;go=home<R*1.9?-.42*ease(.25,.8,near):0;}
    else{const gx=c.tx-c.x,gz=c.tz-c.z,g=len(gx,gz);if(g>.15&&c.wait<=0){turnTo=Math.atan2(gx,gz);rate=1.8;go=.24*Math.max(0,Math.cos(wrap(turnTo-c.yaw)));}else{c.wait-=dt;if(g<=.15&&c.wait<=0){const a=hash(t*1.3+c.s)*6.283,r=R*Math.sqrt(hash(t*2.7+c.s));c.tx=at[0]+Math.sin(a)*r;c.tz=at[2]+Math.cos(a)*r;c.wait=.01;}}if(g<=.15&&c.v>.02)c.wait=1.5+hash(t*.7+c.s)*4;}
    if(rate)c.yaw=wrap(c.yaw+clamp(wrap(turnTo-c.yaw)*(1-Math.exp(-dt*rate*1.6)),-rate*dt,rate*dt));c.v+=(go-c.v)*(1-Math.exp(-dt*6));const drag=Math.exp(-dt*2.6);c.vx*=drag;c.vz*=drag;if(Math.abs(c.vx)+Math.abs(c.vz)<.02)c.vx=c.vz=0;
    c.x+=(Math.sin(c.yaw)*c.v+c.vx)*dt;c.z+=(Math.cos(c.yaw)*c.v+c.vz)*dt;HERE.x=c.x;HERE.y=c.y+.2;HERE.z=c.z;past(HERE,o.rocks,wide,dt);c.x=HERE.x;c.z=HERE.z;/* 28 rad a metre: a foot on the floor goes back as fast as the body goes on */c.q=(c.q+dt*c.v*28)%6283.18530718;
    c.tuck+=((c.clap>0?.55+.45*Math.sin((.62-c.clap)*20):.10)-c.tuck)*(1-Math.exp(-dt*(c.clap>0?18:5)));c.lift+=((c.clap>0?.16:0)-c.lift)*(1-Math.exp(-dt*(c.clap>0?7:4)));c.up+=(Math.max(near,1.3*hit,hi*(.5+.5*Math.sin(hi*20)))-c.up)*(1-Math.exp(-dt*(4+14*hit)));c.feel+=(clamp(wrap(Math.atan2(dx,dz)-c.yaw),-1,1)*(1-ease(3,6,d))-c.feel)*(1-Math.exp(-dt*3));}
   if(Math.abs(c.x-c.ax)+Math.abs(c.z-c.az)+Math.abs(c.yaw-c.aw)*.25>.01){c.ax=c.x;c.az=c.z;c.aw=c.yaw;const a=Math.cos(c.yaw)*.25,b=Math.sin(c.yaw)*.25;c.y=floor(c.x,c.z);c.fx=(floor(c.x+a,c.z-b)-floor(c.x-a,c.z+b))/.5;c.fz=(floor(c.x+b,c.z+a)-floor(c.x-b,c.z-a))/.5;}
   P[0]=c.x;P[1]=c.y+c.lift;P[2]=c.z;P[3]=Math.atan(clamp(c.fz,-1.2,1.2))-c.lift*1.1;P[4]=c.yaw;P[5]=Math.atan(clamp(c.fx,-1.2,1.2));P[6]=size*(1-.14*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=clamp(Math.abs(c.v)*4,0,1);h.iA[j+2]=c.tuck;h.iA[j+3]=hash(c.s);h.iB[j]=c.up;h.iB[j+1]=c.feel;}
  h.show();}};}
/** Starfish on the sand: they creep so slowly that you only see it when you come back; swim close and one lifts an arm. spots = where each one lies (x, z). */
export type StarOptions=LifeOptions&{range?:number;spots?:[number,number][]};
export function createStarfish(o:StarOptions):Life{
 const tier=o.tier??0,n=o.spots?.length??o.n??[7,6,4][tier],at=o.at??[0,-6,0],R=o.range??3.2,size=o.scale??2.7,floor=o.floor??(()=>at[1]),seed=o.seed??1;
 const h=herd({name:'starfish',firm:true,built:once('starfish',starfishModel),material:look(o,1),n,U:o.U,tier,r:.17*size,from:5.5,to:9,see:30}),P=h.P;
 const all=Array.from({length:n},(_,i)=>{const a=i*2.39996+seed,r=R*Math.sqrt((i+.5)/n),q=o.spots?.[i];return {x:q?q[0]:at[0]+Math.cos(a)*r,z:q?q[1]:at[2]+Math.sin(a)*r,yaw:hash(seed+i*5)*6.283,size:size*(.68+.55*hash(seed+i*9)),tone:(Math.floor(hash(seed*1.7)*6)+i)%6,hi:0,arm:0,y:0,p:0,r:0,ax:1e9,s:seed+i*2.9};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],w=t*.05+c.s,x=c.x+.16*Math.sin(w),z=c.z+.16*Math.cos(w*.8),dx=p.x-x,dz=p.z-z,d=len(dx,p.y-c.y-.3,dz),near=Math.max(1-ease(1.2,2.6,d),t-heard<2.4?.5+.5*Math.sin((t-heard)*5+i):0);
   if(Math.abs(x-c.ax)>.004||c.ax>1e8){c.ax=x;const e=.14;c.y=floor(x,z);const sx=(floor(x+e,z)-floor(x-e,z))/(2*e),sz=(floor(x,z+e)-floor(x,z-e))/(2*e),a=Math.cos(c.yaw),b=Math.sin(c.yaw);c.p=Math.atan(clamp(sx*b+sz*a,-1.4,1.4));c.r=Math.atan(clamp(sx*a-sz*b,-1.4,1.4));}
   if(c.hi<.05)c.arm=((Math.round(wrap(Math.atan2(dx,dz)-c.yaw)/1.2566371)%5)+5)%5;c.hi+=(near-c.hi)*(1-Math.exp(-dt*2.2));
   P[0]=x;P[1]=c.y;P[2]=z;P[3]=c.p;P[4]=c.yaw;P[5]=c.r;P[6]=c.size;h.place(i);const j=i*4;h.iA[j]=t*.45%6283;h.iA[j+1]=.35+.65*hash(c.s);h.iA[j+2]=c.hi;h.iA[j+3]=(c.tone+.5)/6;h.iB[j]=c.arm;h.iB[j+1]=h.hit[i];h.news[i]=0;}
  h.show();}};}
