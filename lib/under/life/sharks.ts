/** Two calm sharks, one program: the blacktip reef shark, 1.7 m, that walks its beat along the reef, and the scalloped hammerhead, 2.6 m, that travels the open blue in a small group. They go
 *  round, look at you with one eye, and go on; nobody is chased. Never in the Current: castMore.ts keeps their rounds off it.
 *  Football idea, reef shark: the holding midfielder walks the same small round in front of the defence and is always there. Hammerhead: eyes far out on both sides, so look left and right before the ball comes. */
import type {Swims} from './body';
import {abreast,ashore,ball,BANK,bank,both,build,clamp,col,ease,fin,go,hash,herd,leaf,len,lifeMaterial,loft,mover,once,past,sound,spread,through,TO,wake,wrap,yieldTo,type Life,type LifeOptions,type Patch,type V3} from './kit';
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const REEF=[[.905,.003,.003,.003,1,-.006],[.892,.046,.020,.020,1,-.006],[.845,.086,.043,.040,1,-.006],[.765,.116,.070,.058,1,-.005],[.640,.138,.098,.082,1,-.002],[.460,.150,.126,.110,1,0],[.220,.150,.142,.130,1,0],[-.060,.130,.130,.120,1,0],[-.320,.092,.098,.088,1,.004],[-.540,.056,.064,.056,1,.012],[-.700,.034,.042,.037,1,.022],[-.800,.022,.036,.032,1,.030],[-.850,.006,.010,.010,1,.034]] as const;
const HAMMER=[[.700,.003,.003,.003,1,.004],[.690,.080,.036,.034,1,.004],[.640,.112,.062,.056,1,.002],[.540,.134,.094,.082,1,0],[.400,.146,.124,.108,1,0],[.180,.148,.148,.126,1,0],[-.080,.128,.134,.118,1,0],[-.330,.092,.100,.088,1,.004],[-.550,.056,.066,.056,1,.012],[-.710,.034,.044,.038,1,.022],[-.810,.022,.036,.032,1,.030],[-.860,.006,.010,.010,1,.034]] as const;
/** The hammer, from its middle outwards: x, front edge, back edge, height over and under the middle, how high the middle lies. */
const WING=[[0,.862,.600,.034,.032,.002],[.045,.876,.602,.036,.032,.003],[.110,.866,.632,.034,.030,.005],[.190,.848,.672,.032,.028,.008],[.265,.818,.690,.031,.027,.011],[.325,.788,.690,.031,.027,.013],[.352,.764,.704,.022,.020,.014],[.360,.742,.726,.004,.004,.014]] as const;
const pec=(m:(p:V3)=>V3,z:number,k:number)=>fin(4,([[.105,-.060,.375+z],[.225,-.110,.300+z],[.360*k,-.160,.155+z],[.462*k,-.196,.000+z]] as V3[]).map(m),([[.105,-.060,.165+z],[.205,-.100,.120+z],[.325*k,-.148,.045+z],[.452*k,-.194,-.030+z]] as V3[]).map(m),[.030,.022,.013,.004],[0,1,0],7,8,{far:2});
const pelvic=(m:(p:V3)=>V3)=>fin(5,([[.050,-.082,-.300],[.100,-.112,-.360],[.120,-.126,-.430]] as V3[]).map(m),([[.045,-.076,-.410],[.080,-.100,-.440],[.115,-.124,-.446]] as V3[]).map(m),[.016,.010,.003],[0,1,0],3,6,{far:false});
/** Tail: a long upper lobe, a short lower one, one leaf each. */
const TAIL=(up:number)=>[fin(6,[[0,.050,-.770],[0,.150,-.880],[0,.270*up,-1.010],[0,.372*up,-1.150]],[[0,.000,-.845],[0,.082,-.945],[0,.205*up,-1.075],[0,.360*up,-1.162]],[.020,.014,.009,.003],[1,0,0],7,8,{far:2}),fin(7,[[0,-.004,-.790],[0,-.100,-.868],[0,-.200,-.965]],[[0,.028,-.870],[0,-.048,-.930],[0,-.192,-.978]],[.017,.012,.003],[1,0,0],5,8,{far:1})];
const small=(z:number,h:number,y:number,part=5)=>fin(part,[[0,y,z],[0,y+h*.62,z-.050],[0,y+h,z-.115]],[[0,y*.85,z-.100],[0,y+h*.46,z-.112],[0,y+h*.94,z-.136]],[.012,.008,.003],[1,0,0],3,6,{far:false});
export function reefSharkModel(){const n=REEF.length-1;return build([loft(0,REEF,[0,1,1.6,2.2,2.8,3.4,4,4.7,5.4,6.1,6.8,7.5,8.2,9,10,11,n],16,[0,2,4,6,8,10,n],7),
 fin(3,[[0,.125,.180],[0,.245,.095],[0,.350,-.015],[0,.408,-.125]],[[0,.118,-.085],[0,.200,-.092],[0,.305,-.110],[0,.398,-.146]],[.024,.017,.010,.003],[1,0,0],7,8,{far:1}),
 small(-.500,.075,.060),small(-.480,-.080,-.052),...both((_s,m)=>pec(m,0,1)),...both((_s,m)=>pelvic(m)),...TAIL(1),
 ...both(s=>ball(2,[.107*s,.022,.690],[.024,.034,.035],6,10))]);}
export function hammerheadModel(){const n=HAMMER.length-1,X=WING.map(r=>r[0]),row=(x:number)=>{let i=0;while(i<X.length-2&&X[i+1]<x)i++;return through(WING,i+(x-X[i])/(X[i+1]-X[i]));},us=[.045,.080,.120,.170,.215,.265,.305,.335,.352,.360],side=[...us].reverse().map(v=>-v),fu=[.110,.265,.360];
 const wing:Patch={part:1,S:(u,v)=>{const x=Math.min(.36,Math.abs(u)),r=row(x),w=v*Math.PI*2,c=.5-.5*Math.cos(w),up=Math.sin(w)>=0,h=1.72*Math.pow(c,.42)*Math.pow(1-c,.42);return [u,r[5]+(up?h*r[3]:-h*r[4]),r[1]+(r[2]-r[1])*c];},us:[...side,0,...us],vs:spread(0,1,12),fu:[...[...fu].reverse().map(v=>-v),0,...fu],fv:spread(0,1,4),skin:(u,_v,p)=>[p[2],Math.abs(u),0]};
 return build([loft(0,HAMMER,[0,1,1.6,2.3,3,3.7,4.4,5.1,5.8,6.5,7.2,8,9,10,n],16,[0,2,4,6,8,n],7),wing,
 fin(3,[[0,.130,.250],[0,.280,.170],[0,.430,.060],[0,.540,-.060]],[[0,.125,.000],[0,.235,-.005],[0,.385,-.022],[0,.528,-.082]],[.026,.019,.011,.003],[1,0,0],8,8,{far:1}),
 small(-.470,.085,.066),small(-.450,-.090,-.056),...both((_s,m)=>pec(m,-.03,.92)),...both((_s,m)=>pelvic(m)),...TAIL(1.10),
 ...both(s=>ball(2,[.352*s,.014,.742],[.020,.027,.028],6,10))]);}
/** How such bodies swim (body.ts). */
const SWIMS:Record<'reef-shark'|'hammerhead',Swims>={'reef-shark':{cruise:1.05,push:2.2,brake:1.3,turn:1,quick:2.2,climb:.5,nod:.6,lean:.5,most:.5,slip:.06,hold:1.8,bend:2.1,bent:1.5,beat:10,pace:.6},hammerhead:{cruise:1.35,push:2.2,brake:1.3,turn:.85,quick:1.9,climb:.45,nod:.5,lean:.55,most:.5,slip:.06,hold:1.7,bend:2.3,bent:1.5,beat:9,pace:.6}};
/** iA: beat, how hard, turn of the head, nod. iB: bend of the body in a turn. */
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float A=iA.y,t=max(0.,.62-p.z),q=iA.x+p.z*2.7;
 if(s.x>3.5&&s.x<4.5){float x=sign(p.x),k=s.w;p.y+=k*(.030*sin(iA.x*.5+.6)*A-.030)+k*k*x*iB.x*.10;p.z-=k*k*.03;}
 /* its back follows the way it turns: nose and tail to the inside */p.x+=A*(.012+.074*t*t)*sin(q)+iB.x*.115*t*t;
 if(s.x>5.5)p.x+=A*.060*s.w*sin(q-1.1);
 if(p.z>.30){float k=p.z-.30;p.x+=iA.z*k*k*.95-A*.020*k*sin(iA.x+.9);p.y+=iA.w*k*k*.8;}
 return p;}`;
/** uSkin: 0 = the reef shark, 1 = the hammerhead. */
const PAINT=/* glsl */`
float ham=uSkin;vec3 back=mix(${col('#5c6f86')},${col('#51708c')},ham),flank=mix(${col('#9db0c0')},${col('#8fb0c4')},ham),bel=${col('#fbf6ee')},ink=${col('#141a26')};wet=.70;rim=.45;
if(part>1.5&&part<2.5){a=lfEye(S.yz,mix(.0335,.0285,ham),mix(${col('#5b6f80')},${col('#b9a27c')},ham),mix(back,flank,.6));wet=1.;rim=0.;}
else if(part<1.5){float z=P.z,w=.010*sin(z*13.+1.)+.012*sin(z*5.3),g=lfN(vec2(z*9.,P.y*14.+P.x*3.)),f=lfN(vec2(z*46.,P.y*52.+P.x*40.));
 float line=part<.5?-.030+w-.020*smoothstep(.35,.85,z)+.035*smoothstep(-.2,-.7,z):.004,hi=P.y-line,wedge=(1.-ham)*step(part,.5)*smoothstep(.050,.0,abs(P.y-.012-.055*smoothstep(-.42,.30,z)*.6)-.014*smoothstep(.40,-.10,z))*smoothstep(.34,.10,z)*smoothstep(-.62,-.30,z);
 a=mix(bel,flank,part<.5?smoothstep(-.012,.020,hi):smoothstep(-.06,.16,M.y));a=mix(a,back,part<.5?smoothstep(.012,.085,hi):smoothstep(.10,.70,M.y));a=mix(a,back*.80,smoothstep(.10,.15,P.y)*.7);a=mix(a,bel,wedge*.62);a*=.93+.10*g+.06*f;
 if(part<.5){float gz=mix(.470,.440,ham),on=smoothstep(-.070,-.052,P.y)*smoothstep(.052,.034,P.y)*step(.05,abs(P.x));for(int i=0;i<5;i++){float e=P.z-gz+float(i)*.036+.42*P.y*P.y*4.-.010*sin(P.y*20.);a=mix(a,back*.34,smoothstep(.0052,.0022,abs(e))*on*.85);a=mix(a,flank*1.12,smoothstep(.013,.007,abs(e+.010))*on*.30);}}
 float mz=mix(.800,.655,ham),q=mz-z,my=mix(-.053,-.049,ham)+.44*q*q+.018*smoothstep(.10,.17,q),on=smoothstep(.200,.182,q)*step(0.,q)*step(P.y,.0);vec3 G=vec3(0.,1.,.88*q);G-=M*dot(M,G);if(part<.5)a=mix(a,back*.20,lfLine((P.y-my)/max(length(G),.10),0.,.0036)*on*.95);
 a=mix(a,ink,smoothstep(.0085,.0045,length(vec2(P.z-mix(.852,.9,ham),(abs(P.x)-.042)*.8)))*step(P.y,-.004)*step(part,.5)*(1.-ham)*.8);
 if(part>.5){a=mix(a,back*.55,smoothstep(.010,.004,abs(S.z-.300-.14*(z-.80)))*smoothstep(.76,.80,z)*step(abs(M.y),.75)*.55);a=mix(a,mix(flank,bel,.35),smoothstep(.55,.95,M.z)*.35);}
}else{float u=S.w,c=S.z,g=lfN(vec2(S.y*22.,c*7.));a=mix(back,flank,part>3.5&&part<5.5?.15+.35*c:.12);if(part>3.5&&part<5.5)a=mix(a,bel,smoothstep(.15,-.35,M.y)*.92);a*=.93+.12*g;
 float edge=part<3.5?.70:part<4.5?.82:part<5.5?.55:part<6.5?.84:.52,e=u+(part>5.5&&part<6.5?.30*smoothstep(.72,1.,c)*smoothstep(.10,.5,u):.05*sin(c*4.))-.02,tip=smoothstep(edge-.012,edge+.012,e)*(1.-ham),pale=smoothstep(edge-.17,edge-.04,e)*(1.-ham);
 a=mix(a,bel,pale*.80);a=mix(a,ink,tip*.96);a=mix(a,back*.62,ham*smoothstep(.70,1.,u)*.6);a=mix(a,a*1.15,smoothstep(.06,.0,c)*.5);}`;
const KIND={'reef-shark':{model:reefSharkModel,skin:0,size:1.12,R:10,speed:1.05,keep:3.0,n:[1,1,1],beat:2.3},hammerhead:{model:hammerheadModel,skin:1,size:1.5,R:16,speed:1.35,keep:3.8,n:[3,2,1],beat:1.75}} as const;
export type SharkKind=keyof typeof KIND;
export type SharkOptions=LifeOptions&{kind:SharkKind;/** Half size of the round they swim (m). */range?:number};
export function createSharks(o:SharkOptions):Life{
 const k_=KIND[o.kind],tier=o.tier??0,n=o.n??k_.n[tier],at=o.at??[0,-5,0],R=o.range??k_.R,size=(o.scale??1)*k_.size,floor=o.floor??(()=>-1e3),seed=o.seed??1,turnTo=hash(seed*1.9)<.5?1:-1;
 const h=herd({name:o.kind,built:once(o.kind,k_.model),material:lifeMaterial(o.U,{name:'sharks',pose:POSE,paint:PAINT,head:'uniform float uSkin;',uniforms:{uSkin:{value:k_.skin}},step:.007}),n,U:o.U,floor:o.floor,tier,r:1.1*size,from:12,to:18,swim:{...SWIMS[o.kind],rocks:o.rocks,wide:1.2*size,low:.55*size}}),P=h.P,near_=k_.keep*.55,wide=1.2*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed)*6.283-turnTo*i*.30;return {m:wake(mover(at[0]+Math.cos(a)*R,at[1]-i*.5,at[2]+Math.sin(a)*R*.82,-a+(turnTo>0?0:Math.PI)),floor,.8*size),a,q:i*2.1,amp:.7,look:0,nod:0,s:seed+i*2.3};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);
   // a wide round, always the same way about; is somebody near, the round is laid round them, a good way off
   const near=(1-ease(9,17,d))*.55,cx=at[0]+(p.x-at[0])*near,cz=at[2]+(p.z-at[2])*near,r=R*(1-near)+Math.max(6.5,R*.6)*near-i*1.5;c.a+=turnTo*dt*k_.speed/Math.max(4,R);
   let tx=cx+Math.cos(c.a+turnTo*.55)*r,tz=cz+Math.sin(c.a+turnTo*.55)*r*.82,ty=at[1]+.9*Math.sin(t*.12+c.s)-i*.6;const hit=h.hit[i],shy=Math.max(hit,1-ease(k_.keep*.6,k_.keep*1.5,d));h.news[i]=0;/* bumped into it turns off, without haste and without a bite */if(shy>0){const w=shy*6/Math.max(d,.4);tx-=dx*w;tz-=dz*w;ty-=dy*shy*.3;}
   bank(o,m);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*22;tz+=BANK.z*wet*wet*22;}sound(m,floor,3.2);const low=m.fy+.55*size;ty=Math.min(-.75,Math.max(ty,low+.25));TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=k_.speed*(1+.5*shy+.8*hit);TO[4]=.46+.6*hit;TO[5]=.55;TO[6]=dt;go(m);yieldTo(m,p,near_,dt);for(let k=0;k<i;k++)abreast(m,all[k].m,.74*size,.9*size,dt);ashore(m,dt);past(m,o.rocks,wide,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*3));if(m.y>-.55)m.y=-.55;
   const see=1-ease(5,11,d),k=1-Math.exp(-dt*1.6),hi=clamp(1-(t-heard)/2.4,0,1);c.look+=(clamp(wrap(Math.atan2(dx,dz)-m.yaw),-.7,.7)*see-c.look)*k;c.nod+=(clamp(dy/Math.max(d,.5),-.5,.5)*see*.7-c.nod)*k;
   c.amp+=((.62+.30*Math.sin(t*.23+c.s)+shy*.5+.35*hit)-c.amp)*(1-Math.exp(-dt*(1.2+7*hit)));c.q=(c.q+dt*(k_.beat+shy*1.6+5*hit))%12.56637061436;
   P[0]=m.x;P[1]=m.y;P[2]=m.z;P[3]=0;P[4]=m.yaw;P[5]=Math.sin(hi*9.4)*hi*.28;P[6]=size*(1-.07*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=c.nod;}
  h.show();}};}
