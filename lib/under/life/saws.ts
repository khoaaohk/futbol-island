/** Two long flat-out swimmers, one program: the tiger shark on its wide round and the sawfish that goes low over the sand and sweeps its saw. Both calm, both keep their distance.
 *  Football idea, tiger shark: scan before you play; it looks at you once with each eye as it goes by, and has seen everything. Sawfish: a wide, low sweep wins the ball without a foul. */
import {ball,both,build,clamp,col,fin,hash,herd,lifeMaterial,loft,once,spread,through,type Life,type LifeOptions,type Patch,type V3} from './kit';
import type {Swims} from './body';
import {cruise,cruiser,NOW,type Round} from './parts';
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const TIGER=[[.900,.004,.004,.004,1,-.010],[.891,.080,.032,.034,.86,-.010],[.845,.130,.062,.062,.86,-.008],[.765,.164,.094,.090,.92,-.004],[.640,.184,.126,.120,1,0],[.460,.188,.154,.146,1,0],[.220,.176,.168,.158,1,0],[-.060,.144,.148,.136,1,0],[-.320,.098,.106,.096,1,.004],[-.540,.058,.068,.060,1,.012],[-.700,.036,.044,.039,1,.022],[-.800,.023,.037,.033,1,.030],[-.850,.006,.010,.010,1,.034]] as const;
const SAW=[[.670,.030,.012,.011,1,-.018],[.640,.050,.020,.016,1,-.017],[.560,.104,.042,.030,1,-.012],[.450,.166,.070,.046,1,-.006],[.310,.200,.094,.058,1,0],[.130,.190,.106,.064,1,0],[-.080,.150,.104,.064,1,0],[-.300,.108,.090,.058,1,.004],[-.520,.072,.068,.048,1,.010],[-.710,.044,.048,.038,1,.018],[-.840,.026,.036,.030,1,.026],[-.900,.006,.010,.010,1,.030]] as const;
const v3=(...l:number[][])=>l as V3[];
const TAIL=(z:number,up:number,low:number)=>[fin(6,v3([0,.050,-.770+z],[0,.155,-.880+z],[0,.280*up,-1.010+z],[0,.385*up,-1.150+z]),v3([0,.000,-.850+z],[0,.080,-.955+z],[0,.205*up,-1.085+z],[0,.372*up,-1.166+z]),[.021,.015,.010,.003],[1,0,0],7,8,{far:2}),fin(7,v3([0,-.004,-.790+z],[0,-.110*low,-.870+z],[0,-.215*low,-.965+z]),v3([0,.028,-.870+z],[0,-.052*low,-.936+z],[0,-.206*low,-.980+z]),[.017,.012,.003],[1,0,0],5,8,{far:1})];
export function tigerSharkModel(){const n=TIGER.length-1;return build([loft(0,TIGER,[0,1,1.5,2,2.5,3,3.6,4.2,5,5.8,6.5,7.2,8,9,10,11,n],18,[0,2,4,6,8,10,n],7),
 fin(3,v3([0,.150,.200],[0,.270,.110],[0,.375,-.005],[0,.440,-.120]),v3([0,.140,-.085],[0,.220,-.092],[0,.325,-.108],[0,.428,-.142]),[.026,.019,.012,.004],[1,0,0],7,8,{far:1}),
 fin(5,v3([0,.066,-.500],[0,.112,-.550],[0,.140,-.612]),v3([0,.056,-.606],[0,.094,-.618],[0,.134,-.636]),[.012,.008,.003],[1,0,0],3,6,{far:false}),fin(5,v3([0,-.058,-.500],[0,-.108,-.560],[0,-.134,-.622]),v3([0,-.048,-.600],[0,-.090,-.618],[0,-.128,-.642]),[.012,.008,.003],[1,0,0],3,6,{far:false}),
 ...both((_s,m)=>fin(4,v3([.135,-.075,.400],[.270,-.130,.320],[.415,-.186,.165],[.520,-.226,.005]).map(m),v3([.135,-.075,.165],[.250,-.122,.120],[.380,-.176,.045],[.508,-.224,-.032]).map(m),[.036,.027,.016,.005],[0,1,0],7,8,{far:2})),
 ...both((_s,m)=>fin(5,v3([.058,-.090,-.280],[.112,-.122,-.345],[.136,-.138,-.420]).map(m),v3([.050,-.084,-.400],[.092,-.110,-.430],[.130,-.136,-.440]).map(m),[.018,.012,.004],[0,1,0],3,6,{far:false})),
 ...TAIL(0,1.08,1),...both(s=>ball(2,[.146*s,.040,.708],[.028,.040,.041],6,12,0,[.140*s,.040,.70]))]);}
/** The saw: a flat blade whose edge goes in and out, thirteen teeth a side. */
const TEETH=13;
export function sawfishModel(){const n=SAW.length-1,us:number[]=[];for(let i=0;i<TEETH;i++)us.push((i+.02)/TEETH,(i+.42)/TEETH);us.push(.985,1);
 const blade=(u:number)=>(.062-.018*u)*(u>.95?Math.sqrt(Math.max(0,1-((u-.95)/.05)**2)):1),tooth=(u:number)=>{const f=u*TEETH%1;return u>.97?0:.056*(1-.25*u)*(f<.42?f/.42:(1-f)/.58);};
 const S=(u:number,v:number):V3=>{const a=v*Math.PI*2,c=Math.cos(a);return [c*(blade(u)+tooth(u)*Math.abs(c)),-.018+.0125*(1-.4*u)*Math.sin(a),.655+.570*u];};
 const saw:Patch={part:8,S,us,vs:[0,.125,.25,.375,.5,.75,1],fu:[0,1],fv:[0,.25,.5,.75,1],skin:(u,_v,p)=>[u,Math.abs(p[0])-blade(u),0]};
 return build([loft(0,SAW,[0,1,1.6,2.3,3,3.7,4.4,5.2,6,7,8,9,10,n],16,[0,2,4,6,8,n],7),saw,
 fin(3,v3([0,.086,-.150],[0,.180,-.215],[0,.262,-.310]),v3([0,.074,-.330],[0,.150,-.330],[0,.254,-.340]),[.020,.013,.004],[1,0,0],5,8,{far:1}),fin(3,v3([0,.050,-.520],[0,.136,-.580],[0,.210,-.668]),v3([0,.038,-.680],[0,.108,-.684],[0,.202,-.694]),[.018,.012,.004],[1,0,0],5,8,{far:1}),
 ...both((_s,m)=>fin(4,v3([.130,-.018,.480],[.290,-.028,.340],[.440,-.036,.180],[.520,-.040,.060]).map(m),v3([.130,-.018,.020],[.270,-.028,-.010],[.410,-.036,-.005],[.510,-.040,.030]).map(m),[.034,.024,.015,.005],[0,1,0],7,8,{far:2})),
 ...both((_s,m)=>fin(5,v3([.085,-.020,-.200],[.180,-.030,-.280],[.226,-.034,-.360]).map(m),v3([.075,-.020,-.400],[.150,-.030,-.408],[.216,-.034,-.385]).map(m),[.020,.014,.004],[0,1,0],4,6,{far:1})),
 ...TAIL(-.05,.96,.42),...both(s=>ball(2,[.128*s,.036,.500],[.026,.030,.034],6,10,0,[.120*s,.03,.49]))]);}
/** iA: beat, how hard, turn of the head, nod. iB: bend of the body in a turn, tiger shark: how far the light has run over its bars (below 0: none); sawfish: how the saw is swung. */
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float A=iA.y,t=max(0.,.62-p.z),q=iA.x+p.z*2.6,saw=uSkin;
 if(s.x>3.5&&s.x<4.5){float x=sign(p.x),k=s.w;p.y+=mix(k*(.030*sin(iA.x*.5+.6)*A-.030),k*k*(.10*sin(iA.x*1.0-p.z*5.)*A+.02),saw)+k*k*x*iB.x*.10;p.z-=k*k*.03;}
 /* its back follows the way it turns: nose and tail to the inside */p.x+=A*(.012+.074*t*t)*sin(q)+iB.x*.115*t*t;
 if(s.x>5.5&&s.x<7.5)p.x+=A*.060*s.w*sin(q-1.1);
 float k=max(0.,p.z-mix(.30,.36,saw));p.x+=iA.z*k*k*mix(.95,.52,saw)-A*.020*k*sin(iA.x+.9);p.y+=iA.w*k*k*mix(.80,.70,saw);
 if(saw>.5){float a=iB.y*smoothstep(.34,.80,p.z),c=cos(a),n=sin(a);vec2 h=vec2(p.x,p.z-.40);p.xz=vec2(h.x*c+h.y*n,h.y*c-h.x*n+.40);}
 return p;}`;
const PAINT=/* glsl */`
float z=P.z,y=P.y;wet=.62;rim=.28;
if(uSkin<.5){vec3 back=${col('#264a5e')},flank=${col('#6f979e')},bel=${col('#fdf4e4')},ink=${col('#142433')};
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0400,${col('#c8a24e')},back);wet=1.;rim=0.;}
 else{float g=lfN(vec2(z*8.,y*11.+P.x*3.)),f=lfN(vec2(z*44.,y*50.+P.x*40.)),bars=0.;
  if(part<.5){float w=.010*sin(z*13.+1.)+.012*sin(z*5.3),line=-.038+w-.012*smoothstep(.35,.85,z)+.035*smoothstep(-.2,-.7,z),hi=y-line;
   a=mix(bel,flank,smoothstep(-.016,.030,hi));a=mix(a,back,smoothstep(.025,.125,hi)*.92);ao=.80+.20*smoothstep(-.9,.2,M.y);
   float s=z*66.+5.*lfN(vec2(z*7.,y*8.+3.))+1.2*sin(y*24.),b=sin(s),th=mix(.10,.72,smoothstep(.09,-.02,hi))+.30*(lfN(vec2(z*23.,y*30.))-.5);bars=smoothstep(th,th+.26,b)*smoothstep(-.012,.030,hi)*smoothstep(.62,.46,z);
   a=mix(a,back*.72,smoothstep(.62,.80,z)*smoothstep(.0,.07,hi)*.45);a=mix(a,ink,bars*.86);a*=.92+.12*g+.06*f;
   float gz=.500,on=smoothstep(-.085,-.062,y)*smoothstep(.058,.038,y)*step(.05,abs(P.x));for(int i=0;i<5;i++){float e=z-gz+float(i)*.036+.42*y*y*4.-.010*sin(y*20.);a=mix(a,ink,smoothstep(.0055,.0024,abs(e))*on*.80);a=mix(a,flank*1.15,smoothstep(.014,.007,abs(e+.011))*on*.30);}
   float q=.812-z,my=-.056+.50*q*q+.020*smoothstep(.09,.16,q),m=smoothstep(.205,.186,q)*step(0.,q)*step(y,.0);vec3 G=vec3(0.,1.,q);G-=M*dot(M,G);a=mix(a,ink,lfLine((y-my)/max(length(G),.10),0.,.0040)*m*.95);
   a=mix(a,ink,smoothstep(.0095,.005,length(vec2(z-.862,(abs(P.x)-.066)*.8)))*step(y,.004)*.85);
  }else{float u=S.w,c=S.z;a=mix(back,flank,part>3.5&&part<5.5?.20+.35*c:.18);bars=part>5.5||part<3.5?smoothstep(.30,.62,sin(z*66.+y*22.+4.*g))*smoothstep(.85,.45,u):0.;a=mix(a,ink,bars*.55);if(part>3.5&&part<4.5)a=mix(a,bel,smoothstep(.15,-.35,M.y)*.94);a*=.92+.14*g;a=mix(a,ink,smoothstep(.72,1.,u)*.35);a=mix(a,a*1.18,smoothstep(.06,.0,c)*.5);}
  float at=mix(1.05,-1.2,vB.y),e=(z-at)*5.;add=vec3(.10,.62,.60)*exp(-e*e)*(.12+bars)*step(0.,vB.y);
 }
}else{vec3 back=${col('#7a5c2e')},dark=${col('#3f3018')},bel=${col('#fbf0d8')},gold=${col('#e2b856')},ink=${col('#1d1a1c')};wet=.45;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0325,${col('#e2b651')},dark);wet=1.;rim=0.;}
 else if(part>7.5){a=mix(back,dark,.35+.25*S.y);a*=.88+.2*lfN(vec2(z*40.,P.x*70.));a=mix(a,gold,lfLine(abs(P.x),.020,.0045)*.75);a=mix(a,dark,smoothstep(-.012,-.004,S.z)*.7);a=mix(a,vec3(1.,.97,.88),smoothstep(-.001,.005,S.z));a=mix(a,mix(bel,gold,.3),smoothstep(-.1,-.6,M.y)*.8);}
 else{float g=lfN(P.xz*vec2(12.,8.)),f=lfN(P.xz*46.),c=lfN(P.xz*vec2(5.,4.)+3.);a=mix(back,dark,smoothstep(.35,.75,c)*.55);a*=.86+.20*g+.12*f;a=mix(a,gold,lfDot(P.xz*vec2(15.,13.),.17,.7)*.55*smoothstep(.2,.7,M.y));
  a=mix(a,bel,part<.5?smoothstep(.006,-.030,y+.012*sin(z*11.)):smoothstep(.15,-.30,M.y));
  if(part>2.5){a=mix(a,gold,smoothstep(.70,1.,S.w)*.55);a=mix(a,gold,smoothstep(.86,.98,S.z)*.5);}
  else{a=mix(a,ink,smoothstep(.013,.006,length(vec2((z-.438)*.8,abs(P.x)-.118)))*step(.02,y)*.8);float e=abs(z-.462-.30*x_*x_*2.);a=mix(a,dark,lfLine(e,0.,.0045)*step(y,-.02)*step(x_,.085)*.9);for(int i=0;i<5;i++)a=mix(a,dark,smoothstep(.0055,.002,abs(z-.365+float(i)*.030))*smoothstep(.040,.030,abs(x_-.110))*step(y,-.02)*.75);}
 }}`.replaceAll('x_','abs(P.x)');
/** How such bodies swim (body.ts). */
const TIGER_SWIMS:Swims={cruise:1.3,push:2,brake:1.1,turn:.7,quick:1.6,climb:.45,nod:.42,lean:.6,most:.45,slip:.06,hold:1.5,bend:2.5,bent:1.4,beat:8,pace:.6},SAW_SWIMS:Swims={cruise:.85,push:1.8,brake:1.1,turn:.75,quick:1.7,climb:.4,nod:.45,lean:.35,most:.3,slip:.06,hold:1.6,bend:2.3,bent:1.3,beat:8,pace:.6};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'saws',pose:POSE,paint:PAINT,head:'uniform float uSkin;',uniforms:{uSkin:{value:skin}},step:.007});
/** The tiger shark: alone, a very wide round; a light runs over its bars when it has seen you or the ring has reached it. */
export function createTigerShark(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,at=o.at??[0,-7,0],size=o.scale??1.72,floor=o.floor??(()=>-1e3),seed=o.seed??1,turn=hash(seed*1.9)<.5?1:-1;
 const h=herd({name:'tiger-shark',built:once('tiger-shark',tigerSharkModel),material:look(o,0),n:1,U:o.U,floor:o.floor,tier,r:1.1*size,from:13,to:19,swim:{...TIGER_SWIMS,rocks:o.rocks,wide:1.15*size,low:.5*size}}),P=h.P,K:Round={R:o.range??15,speed:1.3,turn,size,low:.55*size,top:.9,keep:3.9,see:19,rate:.42,lean:.55,wide:1.15*size,ahead:4,over:.72,sway:1},c=cruiser(at,K.R,0,hash(seed)*6.283,seed,K.low,floor,turn);let run=-1,rest=3;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(run<0)run=0;},update(t,dt,p){NOW[0]=t;NOW[1]=dt;cruise(c,K,o,at,p,floor);const hit=h.hit[0];if(h.news[0]){/* light runs over its bars and it turns off, in no hurry */h.news[0]=0;run=.12;}
  if(run>=0){run+=dt/2.1;if(run>1){run=-1;rest=9+hash(t)*8;}}else if((rest-=dt)<0&&c.d<9)run=0;
  c.amp+=((.60+.28*Math.sin(t*.23+c.s))+.4*hit-c.amp)*(1-Math.exp(-dt*(1.2+6*hit)));c.q=(c.q+dt*(1.75+3.5*hit))%12.56637061436;
  P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=0;P[4]=c.yaw;P[5]=run>=0?Math.sin(run*6.283)*.22:0;P[6]=size;h.place(0);h.iA[0]=c.q;h.iA[1]=c.amp;h.iA[2]=c.look;h.iA[3]=c.nod;h.iB[1]=run;h.show();}};}
/** The sawfish: low over the sand, the saw going slowly from side to side; the ring makes it lift the saw like a salute. */
export function createSawfish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,at=o.at??[0,-7,0],size=o.scale??1.62,floor=o.floor??(()=>-1e3),seed=o.seed??1,turn=hash(seed*1.9)<.5?1:-1;
 const h=herd({name:'sawfish',built:once('sawfish',sawfishModel),material:look(o,1),n:1,U:o.U,floor:o.floor,tier,r:1.2*size,from:12,to:18,swim:{...SAW_SWIMS,rocks:o.rocks,wide:1.1*size,low:.26*size}}),P=h.P,K:Round={R:o.range??9,speed:.85,turn,size,low:.26*size,top:.9,keep:3.4,see:14,rate:.42,lean:.25,wide:1.1*size,ahead:3,over:.45,sway:.25},c=cruiser(at,K.R,0,hash(seed)*6.283,seed,K.low,floor,turn);let act=0,rest=3,lift=0,heard=-9,sw=0;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){NOW[0]=t;NOW[1]=dt;cruise(c,K,o,at,p,floor);const hit=h.hit[0];if(h.news[0]){/* up with the saw, like a salute */h.news[0]=0;act=.05;}
  // quick wide sweeps, now and then, and when you are beside it
  if(act>0){act+=dt/3.2;if(act>1){act=0;rest=7+hash(t)*7;}}else if((rest-=dt)<0)act=.001;const w=act>0?Math.sin(act*3.14159):0,to=.16*Math.sin(t*.8+c.s)+w*.52*Math.sin(act*18.85);sw+=(to-sw)*(1-Math.exp(-dt*8));const up=clamp(1-Math.abs(t-heard-1.6)/1.6,0,1);lift+=(Math.max(up,hit)-lift)*(1-Math.exp(-dt*(3+12*hit)));
  c.amp+=((.62+.22*Math.sin(t*.27+c.s))+.4*hit-c.amp)*(1-Math.exp(-dt*(1.2+6*hit)));c.q=(c.q+dt*(1.9+3.5*hit))%12.56637061436;
  P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=lift*.16;P[4]=c.yaw;P[5]=lift*.18*Math.sin(t*7);P[6]=size;h.place(0);h.iA[0]=c.q;h.iA[1]=c.amp;h.iA[2]=c.look*.6;h.iA[3]=c.nod*.4+lift*.75;h.iB[1]=sw*(1-lift);h.show();}};}
