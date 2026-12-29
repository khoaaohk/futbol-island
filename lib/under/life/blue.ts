/** Three of the open water, one program: a loose school of barracuda that hangs still and then turns as one, the sailfish that streaks by and raises its sail to brake, and the sunfish, a
 *  great slow disc that rows with its two tall fins and lies down on its side to take the sun.
 *  Football idea, barracuda: the back line steps up on one signal, nobody late. Sailfish: change of pace; walk, then go past at full speed. Sunfish: take the pace out of the game when your team needs a breath. */
import type {Swims} from './body';
import {ahead,ashore,aside,ball,BANK,bank,both,build,clamp,col,ease,fin,go,hash,herd,leaf,len,lifeMaterial,loft,mover,once,past,sound,through,TO,wake,wrap,yieldTo,type Life,type LifeOptions,type V3} from './kit';
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const CUDA=[[.530,.003,.003,.004,1,-.012],[.512,.013,.009,.012,1,-.012],[.450,.021,.019,.023,1,-.008],[.375,.032,.034,.036,1,-.004],[.285,.044,.050,.048,1,0],[.150,.053,.063,.058,1,0],[-.020,.055,.067,.062,1,0],[-.180,.045,.058,.053,1,0],[-.310,.028,.039,.036,1,0],[-.400,.015,.026,.025,1,0],[-.440,.004,.022,.022,1,0]] as const;
const SAIL=[[1.170,.002,.002,.002,1,.012],[.960,.0085,.008,.008,1,.012],[.780,.0160,.017,.015,1,.010],[.680,.034,.035,.032,1,.006],[.570,.057,.063,.064,1,.002],[.420,.078,.100,.100,1,0],[.200,.088,.121,.126,1,0],[-.060,.082,.114,.120,1,0],[-.310,.060,.088,.090,1,0],[-.530,.034,.054,.054,1,0],[-.690,.017,.033,.033,1,0],[-.745,.004,.028,.028,1,0]] as const;
const DISC=[[.712,.004,.010,.010,1,.004],[.704,.032,.034,.032,1,.004],[.680,.056,.070,.066,1,.004],[.640,.078,.128,.120,1,.004],[.575,.102,.205,.195,1,.003],[.480,.130,.292,.284,1,.001],[.340,.152,.372,.368,1,0],[.160,.163,.430,.430,1,0],[-.040,.158,.454,.454,1,0],[-.230,.126,.446,.446,1,0],[-.400,.084,.402,.402,1,0],[-.520,.044,.345,.345,1,0],[-.580,.012,.322,.322,1,0]] as const;
type E=[V3[],V3[]];
const pair=(e:E,part:number,nu:number)=>both((_s,m)=>leaf(part,e[0].map(m),e[1].map(m),nu,1,1));
export function barracudaModel(){const n=CUDA.length-1;return build([loft(0,CUDA,[0,1,2,2.7,3.4,4.2,5,6,7,8,9,n],12,[0,2,4,6,8,n],5),
 leaf(3,[[0,.018,-.425],[0,0,-.435],[0,-.018,-.425]],[[0,.150,-.640],[0,0,-.500],[0,-.150,-.640]],6,2,1,true),
 leaf(4,[[0,.062,.045],[0,.058,-.030],[0,.054,-.080]],[[0,.120,-.005],[0,.098,-.060],[0,.062,-.092]],3,1,1),leaf(4,[[0,.050,-.185],[0,.038,-.250],[0,.030,-.300]],[[0,.108,-.235],[0,.066,-.285],[0,.040,-.318]],3,1,1,true),leaf(4,[[0,-.048,-.185],[0,-.036,-.250],[0,-.028,-.300]],[[0,-.106,-.235],[0,-.062,-.285],[0,-.038,-.318]],3,1,1,true),
 ...pair([[[.045,-.010,.265],[.046,-.028,.258]],[[.085,-.028,.150],[.070,-.055,.165]]],5,2),...pair([[[.022,-.056,.150],[.024,-.060,.120]],[[.040,-.098,.085],[.034,-.090,.070]]],5,1)]);}
export function sailfishModel(){const n=SAIL.length-1;return build([loft(0,SAIL,[0,1,2,2.6,3.2,4,4.7,5.4,6.2,7,8,9,10,n],14,[0,2,3.4,5,7,9,n],6),
 loft(1,[[.850,.002,.002,.002,1,-.022],[.760,.010,.004,.011,1,-.020],[.660,.030,.008,.026,1,-.018]],[0,1,2],8,undefined,0),
 // the sail: a = share along, b = share of its height
 {...leaf(6,[[0,.090,.480],[0,.112,.340],[0,.118,.120],[0,.108,-.120],[0,.082,-.350]],[[0,.170,.470],[0,.400,.345],[0,.505,.080],[0,.430,-.200],[0,.130,-.420]],14,3,1,true),fu:[0,.33,.66,1]},
 fin(3,[[0,.014,-.690],[0,.130,-.770],[0,.290,-.905],[0,.400,-1.055]],[[0,-.004,-.760],[0,.085,-.835],[0,.245,-.960],[0,.392,-1.070]],[.016,.012,.007,.003],[1,0,0],6,6,{far:2}),fin(3,[[0,-.014,-.690],[0,-.130,-.770],[0,-.290,-.905],[0,-.400,-1.055]],[[0,.004,-.760],[0,-.085,-.835],[0,-.245,-.960],[0,-.392,-1.070]],[.016,.012,.007,.003],[1,0,0],6,6,{far:2}),
 leaf(4,[[0,.050,-.520],[0,.034,-.620]],[[0,.105,-.600],[0,.050,-.690]],2,1,1),leaf(4,[[0,-.086,-.330],[0,-.056,-.500]],[[0,-.180,-.420],[0,-.072,-.560]],3,1,1,true),
 ...pair([[[.072,-.030,.440],[.078,-.052,.425],[.076,-.070,.405]],[[.165,-.150,.020],[.158,-.150,.050],[.128,-.140,.150]]],5,2),...pair([[[.018,-.118,.360],[.022,-.119,.345]],[[.050,-.300,-.030],[.052,-.300,-.026]]],7,2),
 ...both(s=>ball(2,[.053*s,.022,.585],[.012,.027,.028],5,10))]);}
export function sunfishModel(){const n=DISC.length-1,edge=(v:number)=>-.690-.030*Math.cos(v*Math.PI*10)-.035*Math.sin(v*Math.PI);
 const up:[V3[],V3[]]=[[[0,.405,-.165],[0,.660,-.262],[0,.900,-.395],[0,1.060,-.530]],[[0,.330,-.545],[0,.570,-.560],[0,.830,-.588],[0,1.046,-.606]]],down=(l:V3[])=>l.map(q=>[0,-q[1],q[2]] as V3);
 return build([loft(0,DISC,[0,1,2,3,3.5,4,4.5,5,5.5,6,6.6,7.3,8,9,10,11,n],20,[0,2,4,5,6,8,10,n],8),
 fin(3,up[0],up[1],[.040,.028,.017,.006],[1,0,0],9,8,{far:2}),fin(4,down(up[0]),down(up[1]),[.040,.028,.017,.006],[1,0,0],9,8,{far:2}),
 {...leaf(6,[[0,.335,-.560],[0,0,-.565],[0,-.335,-.560]],[[0,.300,-.690],[0,0,-.700],[0,-.300,-.690]],16,2,1,true),S:(u,v)=>{const y=.330*(1-2*u);return [0,y*(1-.08*v),-.560+(edge(u)+.560)*v];},fu:[0,.5,1]},
 ...pair([[[.158,.040,.215],[.162,-.010,.225],[.158,-.060,.210]],[[.235,.085,.060],[.262,-.010,.030],[.228,-.100,.070]]],5,4),
 ...both(s=>ball(2,[.104*s,.088,.520],[.023,.044,.045],6,12)),...both(s=>ball(1,[.022*s,.004,.706],[.026,.030,.016],4,8,0,[0,.006,.700]))]);}
/** iA: beat, how hard, sail up 0..1 (sunfish: how far it lies down), own number. iB: bend in a turn. uSkin: 0 barracuda, 1 sailfish, 2 sunfish. */
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float A=iA.y;
 if(uSkin>1.5){float k=s.w;
  if(s.x>2.5&&s.x<4.5){float w=iA.x-k*.95;p.x+=(k*.07+k*k*.34)*A*sin(w);p.z-=k*k*.07*A*(1.-cos(w));}
  else if(s.x>5.5)p.x+=k*(.055*A*sin(iA.x*.5-1.2)+iB.x*.20);
  else if(s.x>4.5){float f=sin(uTime*4.6+iA.w*9.),x=sign(p.x);p.x+=x*k*(.035+.045*f);p.z+=k*.05*f;p.y+=k*.03*cos(uTime*4.6+iA.w*9.);}
  p.x-=.018*A*sin(iA.x)*(1.-abs(p.y));return p;}
 float sail=step(.5,uSkin),t=max(0.,mix(.34,.45,sail)-p.z),q=iA.x+p.z*mix(6.4,3.4,sail);
 if(s.x>5.5&&s.x<6.5){float e=p.z-.16,b=.121-(e>0.?.30:.15)*e*e,h=p.y-b,up=mix(.07,1.,iA.z);p.y=b+h*up;p.z-=h*(1.-up)*.75;p.x+=h*up*(.10*sin(uTime*2.6+p.z*7.+iA.w*6.)*(.4+.6*iA.z)-iB.x*.30);}
 if(s.x>4.5&&s.x<5.5){float x=sign(p.x);p.x+=x*s.w*(.010+.012*sin(uTime*1.7+iA.w*9.));p.y+=s.w*.02*sin(uTime*1.7+iA.w*9.);}
 if(s.x>6.5)p.x+=s.w*.03*sin(uTime*2.1+iA.w*7.+sign(p.x));
 p.x+=A*(mix(.0035,.006,sail)+mix(.105,.085,sail)*t*t)*sin(q)+iB.x*mix(.30,.16,sail)*t*t;
 if(s.x>2.5&&s.x<3.5)p.x+=A*mix(.030,.055,sail)*s.w*sin(q-1.1);
 return p;}`;
const PAINT=/* glsl */`
wet=.85;rim=.45;float px=fwidth(P.z)+fwidth(P.y);
if(uSkin<.5){vec3 back=${col('#3f5f78')},si=${col('#c3d3dd')},bel=${col('#f1ece4')},ink=${col('#1c2a3a')};
 if(part<.5){float w=P.y/max(.010,.066-.150*max(0.,abs(P.z)-.13));a=mix(bel,si,smoothstep(-.70,-.25,w));a=mix(a,back,smoothstep(.18,.92,w));
  float n0=P.z*25.+1.1*smoothstep(1.,-.1,w),bar=smoothstep(.30,.12,abs(fract(n0)-.5))*smoothstep(-.10,.22,w)*smoothstep(-.42,-.36,P.z)*smoothstep(.27,.20,P.z)*(1.-smoothstep(.25,.9,px*25.));a=mix(a,back*.72,bar*.62);
  float id=floor(P.z*13.+3.),bl=smoothstep(.0125,.0085,length(vec2(fract(P.z*13.)-.5,0.)*.052+vec2(0.,P.y+.024+.012*(lfH(vec2(id,3.))-.5)))*(.8+.5*lfH(vec2(id,1.))))*step(.45,lfH(vec2(id,7.+floor(iN*5.))))*step(P.z,.12)*step(-.40,P.z);a=mix(a,ink,bl*.9);
  vec2 sc=vec2(P.z*64.,P.y*64.);sc.x+=step(.5,fract(sc.y*.5))*.5;a*=1.-.12*smoothstep(.30,.5,length(fract(sc)-.5))*(1.-smoothstep(.5,1.3,fwidth(sc.x)))*step(P.z,.30);
  a=mix(a,si*1.12,smoothstep(.0045,.0015,abs(P.y-.004))*.45*step(P.z,.28));
  float q=.522-P.z,my=-.0105-.115*q+.10*q*q+.012*smoothstep(.125,.165,q);a=mix(a,ink,lfLine(P.y,my,.0016)*smoothstep(.168,.160,q)*.9);a=mix(a,back*.75,smoothstep(.0032,.0012,abs(P.z-.292+1.6*P.y*P.y*3.))*smoothstep(.040,.030,abs(P.y+.004))*.7);
  vec2 d=vec2(P.z-.392,P.y-.0035);if(length(d)<.0140){a=lfEye(d,.0132,${col('#d9cba6')},si);wet=1.;}
 }else if(part<3.5){a=mix(back,ink,.55*smoothstep(.15,.8,S.z));a=mix(a,bel,smoothstep(.80,.93,S.z)*smoothstep(.22,.10,min(S.y,1.-S.y))*.9);}
 else{a=part>4.5?mix(si,back,.35):mix(back,ink,.4*S.z);a*=.88+.2*step(.5,fract(S.y*9.));}
}else if(uSkin<1.5){vec3 deep=${col('#12357f')},blue=${col('#2f7fdc')},si=${col('#dcecf8')},ice=${col('#9fd8ff')},ink=${col('#0b1630')};
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0265,${col('#c9d6e4')},${col('#274b86')});wet=1.;rim=0.;}
 else if(part<1.5){float w=P.y/max(.010,.124-.30*max(0.,abs(P.z-.14)-.22)*.62);a=mix(si*1.02,mix(si,blue,.25),smoothstep(-.75,-.15,w));a=mix(a,blue,smoothstep(-.12,.28,w));a=mix(a,deep,smoothstep(.30,.72,w));
  float bz=P.z*15.,k=floor(bz),dots=smoothstep(.36,.20,length(vec2(fract(bz)-.5,(fract(P.y*46.+.5*mod(k,2.))-.5)*.72)))*smoothstep(-.92,-.70,w)*smoothstep(.66,.44,w)*smoothstep(-.60,-.52,P.z)*smoothstep(.44,.36,P.z);a=mix(a,ice,max(dots*(1.-smoothstep(.5,1.2,px*30.)),.30*smoothstep(.5,1.2,px*30.)*smoothstep(.28,.18,abs(fract(bz)-.5))*step(-.55,P.z)*step(P.z,.40)*step(abs(w),.7))*.85);
  a=mix(a,mix(deep,ink,.35),smoothstep(.62,.74,P.z)*(1.-.75*smoothstep(.004,-.012,P.y-.004)));float q=.70-P.z;a=mix(a,ink,lfLine(P.y,-.012-.10*q+.020*smoothstep(.10,.15,q),.0022)*step(-.10,q)*smoothstep(.155,.145,q)*step(part,.5)*.85);
  a=mix(a,deep*.7,smoothstep(.006,.0025,abs(P.z-.440+2.2*P.y*P.y))*smoothstep(.090,.070,abs(P.y+.006))*step(part,.5)*.65);
 }else if(part>5.5&&part<6.5){float r=abs(fract(S.y*17.)-.5)*2.;a=mix(${col('#2350c4')},${col('#4a3fb0')},S.z);a=mix(a,ink,lfDot(vec2(S.y*15.,S.z*6.),.22,.55)*.75);a*=.80+.34*smoothstep(.15,.0,1.-r);a=mix(a,ice,smoothstep(.93,.985,S.z)*.7);a+=uKey*vec3(.03,.09,.24)*(1.-S.z*.4)*exp(P.y*.1);wet=.35;ao=.7+.3*S.z;}
 else{float r=abs(fract(S.y*11.)-.5)*2.;a=mix(deep,ink,part<3.5?.35:.1);if(part>6.5)a=mix(ink,deep,.5);else a*=.86+.25*r;if(part>4.5&&part<5.5)a=mix(deep,blue,.35);}
}else{vec3 back=${col('#5f7c9c')},side=${col('#a9bfd0')},bel=${col('#f7f3ee')},rose=${col('#e6b9b4')},ink=${col('#2b3a50')};wet=.55;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0445,${col('#34465c')},${col('#8ea6b8')});wet=1.;rim=0.;}
 else if(part>.5&&part<1.5){vec2 d=vec2(P.x,P.y-.005);a=mix(rose,bel,smoothstep(.020,.034,length(d*vec2(.8,1.))));a=mix(a,vec3(.045,.02,.03),smoothstep(.019,.013,length(d*vec2(.85,1.05)))*step(.708,P.z));}
 else if(part<.5||part>5.5){float g=lfN(P.zy*5.2+iN*7.),f=lfN(P.zy*17.),w=P.y+.10*(g-.5)+.10*P.z;a=mix(bel,side,smoothstep(-.34,-.10,w));a=mix(a,back,smoothstep(.02,.34,w));
  vec3 c=lfCell(P.zy*vec2(6.2,7.4)+iN*3.);a=mix(a,mix(bel,side,.25),smoothstep(.40,.22,c.z)*step(.42,c.y)*.62*smoothstep(-.30,.02,w));a=mix(a,back*.86,smoothstep(.12,.02,c.x)*.18);a*=.92+.13*f;
  vec2 e=vec2(P.z-.520,P.y-.088);a=mix(a,side*1.15,smoothstep(.085,.050,length(e))*.8);a=mix(a,mix(back,ink,.5),smoothstep(.007,.003,abs(length(e*vec2(1.,1.1))-.068+.012*sin(atan(e.y,e.x)*2.+1.)))*.35);
  a=mix(a,ink,smoothstep(.014,.008,length(vec2(P.z-.262,(P.y-.012)*.42)))*step(.06,abs(P.x))*.65);a=mix(a,mix(rose,bel,.4),smoothstep(.62,.70,P.z)*.55);
  if(part>5.5){a=mix(mix(side,back,.6),bel,smoothstep(.78,.97,S.z)*.6);a*=.90+.12*step(.5,fract(S.y*12.));}}
 else{float r=abs(fract(S.z*8.)-.5)*2.;a=mix(back,mix(back,ink,.35),S.w);a=mix(a,side,.35*smoothstep(.55,1.,r)*(1.-S.w*.5));if(part>4.5)a=mix(side,back,S.z*.7);}}`;
const HEAD='uniform float uSkin;';
/** How they swim (body.ts). */
const CUDA_SWIMS:Swims={cruise:1,bow:.8,push:8,brake:3.5,turn:3,quick:4,climb:.45,nod:1.2,lean:.1,most:.4,slip:.15,hold:3.6,bend:.24,bent:1.1,beat:18},SAIL_SWIMS:Swims={cruise:2.3,bow:.9,push:7,brake:4.5,turn:1.5,quick:2.6,climb:.5,nod:.9,lean:.45,most:.7,slip:.06,hold:2,bend:1.1,bent:1.4,beat:17},SUN_SWIMS:Swims={cruise:.52,push:.7,brake:.6,turn:.5,quick:1.5,climb:.35,nod:.4,lean:.35,most:.25,whirl:2.4,slip:.12,hold:1.5,bend:2.6,bent:1.2,beat:7};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'blue',pose:POSE,paint:PAINT.replaceAll('iN','vA.w'),head:HEAD,uniforms:{uSkin:{value:skin}},step:.006,side:2});
/** Barracuda: they hang in the water, all with the same heading; on one signal they turn and shoot off together, a wave through the school. */
export function createBarracuda(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[11,8,5][tier],at=o.at??[0,-5,0],R=o.range??9,size=o.scale??1.3,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'barracuda',built:once('barracuda',barracudaModel),material:look(o,0),n,U:o.U,floor:o.floor,tier,r:.65*size,from:7,to:11,see:46,swim:{...CUDA_SWIMS,rocks:o.rocks,wide:.35*size,low:.5}}),P=h.P;
 // the school: middle, heading, speed; each fish: its place in it (x y z), its own heading, beat, roll, offset aside (x y z), when the turn reaches it, its size, the floor under it. Numbers are worked out here and not handed to small helpers: that would throw some away in every picture
 const N=15,F=new Float32Array(n*N);let yaw=hash(seed)*6.283,to=yaw,/* how the school lies: each turns where it is, the whole comes round slowly after */lay=yaw,since=9,rest=5,speed=.3,lastD=99,ask=0;const m={x:at[0]+R*.6,y:at[1],z:at[2],yaw,fx:1e9,fz:0,fy:-1e3};
 for(let i=0;i<n;i++){const j=i*N,a=i*2.39996+seed,v=1-2*(i+.5)/n,r=Math.sqrt(1-v*v),c=.55+.45*hash(i*1.7+seed);F[j]=Math.cos(a)*r*2.5*c;F[j+1]=v*1.05*c;F[j+2]=Math.sin(a)*r*2.0*c;F[j+3]=yaw;F[j+4]=i*1.3;F[j+9]=.16+.085*(F[j+2]+2)+.10*hash(i+seed);F[j+10]=size*(.80+.36*hash(i*3.1+seed));F[j+11]=floor(m.x+F[j]*Math.cos(yaw)+F[j+2]*Math.sin(yaw),m.z+F[j+2]*Math.cos(yaw)-F[j]*Math.sin(yaw));h.iA[i*4+3]=hash(i*5.3+seed);}
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(rest>.6)rest=.25;},update(t,dt,p){
  const dx=m.x-p.x,dy=m.y-p.y,dz=m.z-p.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(dt>0){since+=dt;rest-=dt;/* bumped into one of them the whole school swings round and streaks off */for(let i=0;i<n;i++)if(h.news[i]){h.news[i]=0;to=wrap(Math.atan2(dx,dz)+(hash(t)-.5)*.9);since=0;rest=7;}const hx=at[0]-m.x,hz=at[2]-m.z,close=d<3.8&&lastD>=3.8;lastD=d;
   if(rest<0||close&&since>1.6){to=wrap(close||d<4.6?Math.atan2(dx,dz)+(hash(t)-.5)*.8:hx*hx+hz*hz>R*R*.49?Math.atan2(hx,hz)+(hash(t)-.5)*1.1:yaw+(hash(t+1)<.5?-1:1)*(1.3+hash(t+2)*1.5));since=0;rest=7+hash(t+3)*7;}
   yaw=wrap(yaw+wrap(to-yaw)*(1-Math.exp(-dt*3.4)));lay=wrap(lay+clamp(wrap(yaw-lay)*.7,-.42,.42)*dt);const go=since<.35?.3:since<1.9?4.2:.30;speed+=(go-speed)*(1-Math.exp(-dt*(go>speed?3.2:1.3)));m.x+=Math.sin(yaw)*speed*dt;m.z+=Math.cos(yaw)*speed*dt;
   // at the bank of the Current they turn back, all at once
   bank(o,m);const wet=BANK.wet;if(wet>.55&&since>1.2&&Math.sin(to)*BANK.x+Math.cos(to)*BANK.z<.2){to=Math.atan2(BANK.x,BANK.z);since=0;rest=7;}ashore(m,dt);past(m,o.rocks,2,dt);
   /* over a rising floor they begin to climb before they are there */m.yaw=yaw;sound(m,floor,1+speed*1.1);const goal=Math.min(-1.5,Math.max(m.fy+1.5,at[1]+.8*Math.sin(t*.13+seed)));m.y+=(goal-m.y)*(1-Math.exp(-dt*(goal>m.y?1.7:.7)));/* two fish a picture (four when pictures are slow and the school is fast) ask how deep it is where they will be in a moment */const c=Math.cos(lay),s=Math.sin(lay),fx=m.x+Math.sin(yaw)*speed*.35,fz=m.z+Math.cos(yaw)*speed*.35;for(let k=speed>1&&dt>.022?-2:0;k<2;k++){ask=(ask+1)%n;const j=ask*N,ox=F[j]*c+F[j+2]*s,oz=F[j+2]*c-F[j]*s,g=floor(fx+ox,fz+oz),over=g+.9-m.y-F[j+1];F[j+11]=g;/* a wall on this side: the school gives way and turns back, all at once */if(over>.9){const l=Math.sqrt(ox*ox+oz*oz)+.3,q=(over>3?3:over)*.16;m.x-=ox/l*q;m.z-=oz/l*q;if(since>1.2){to=Math.atan2(-ox,-oz);since=0;rest=7;}}}}
  const c=Math.cos(lay),s=Math.sin(lay),turn=1-Math.exp(-dt*7),lean=1-Math.exp(-dt*5),give=1-Math.exp(-dt*3.5),most=6.5*dt,beat=dt*(2.6+speed*4.2),amp=Math.min(1.3,.35+speed*.24);
  for(let i=0;i<n;i++){const j=i*N;let g=0;
   // the turn runs through them from the front to the back
   if(since>F[j+9]){g=to-F[j+3];g=(g-6.28318530718*Math.round(g/6.28318530718))*turn;g=g>most?most:g<-most?-most:g;F[j+3]+=g;F[j+3]-=6.28318530718*Math.round(F[j+3]/6.28318530718);}
   let w=dt>0?g/dt*.10:0;w=w>.5?.5:w<-.5?-.5:w;F[j+5]+=(w-F[j+5])*lean;F[j+4]=(F[j+4]+beat)%6.28318530718;
   let X=m.x+F[j]*c+F[j+2]*s,Y=m.y+F[j+1]+.09*Math.sin(t*.7+i*2.1),Z=m.z+F[j+2]*c-F[j]*s;const ax=X+F[j+6]-p.x,ay=Y+F[j+7]-p.y,az=Z+F[j+8]-p.z,e=Math.sqrt(ax*ax+ay*ay+az*az)||1;
   // room for you: aside, and back to its place when you are through
   if(e<1.7){const f=(1.7-e)/e;F[j+6]+=ax*f*1.7*give;F[j+7]+=ay*f*give;F[j+8]+=az*f*1.7*give;}else{F[j+6]-=F[j+6]*give;F[j+7]-=F[j+7]*give;F[j+8]-=F[j+8]*give;}
   X+=F[j+6];Y+=F[j+7];Z+=F[j+8];/* and the start runs through them too: the front ones are off first, the others after them, and close up again */{const q=dt>0&&since<90&&F[j+12]!==0?1-Math.exp(-dt/(.06+F[j+9]*.8)):1;X=F[j+12]+=(X-F[j+12])*q;Y=F[j+13]+=(Y-F[j+13])*q;Z=F[j+14]+=(Z-F[j+14])*q;}const low=F[j+11]+.6;if(Y<low)Y=low;if(Y>-.4)Y=-.4;
   P[0]=X;P[1]=Y;P[2]=Z;P[3]=.05*Math.sin(t*.4+i);P[4]=F[j+3]+.05*Math.sin(t*.5+i*1.7);P[5]=0;P[6]=F[j+10];h.place(i);const q=i*4;h.iA[q]=F[j+4];h.iA[q+1]=amp;}
  h.show();}};}
/** The sailfish: long loops at a walk, then a streak past you, then the sail goes up and it brakes. */
export function createSailfish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-5,0],R=o.range??22,size=o.scale??1.2,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'sailfish',built:once('sailfish',sailfishModel),material:look(o,1),n,U:o.U,floor:o.floor,tier,r:1.25*size,from:12,to:18,swim:{...SAIL_SWIMS,rocks:o.rocks,wide:1.2,low:.9}}),P=h.P;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i)*6.283;return {m:wake(mover(at[0]+Math.cos(a)*R,at[1]-i*.8,at[2]+Math.sin(a)*R*.8,-a),floor,1.3),a,q:i*2,amp:.6,sail:.2,mood:0,left:3+i*2+hash(seed)*4,s:seed+i*3.7};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const c of all)if(c.mood===0)c.left=Math.min(c.left,.3);},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);
   // 0 it cruises, 1 it streaks past, 2 it brakes under full sail
   if((c.left-=dt)<0){if(c.mood===0){c.mood=1;c.left=3.4;}else if(c.mood===1){c.mood=2;c.left=4.5;}else{c.mood=0;c.left=8+hash(t+c.s)*8;}}
   c.a+=dt*(c.mood===1?6:1.9)/R;let tx=at[0]+Math.cos(c.a+.6)*R,tz=at[2]+Math.sin(c.a+.6)*R*.8,ty=at[1]+1.1*Math.sin(t*.17+c.s);
   if(c.mood===1&&len(p.x-at[0],p.z-at[2])<R*1.5){/* past you, not at you: four metres to one side, a little ahead */const l=len(dx,dz)||1,e=hash(c.s)<.5?1:-1;tx=p.x+dz/l*4.4*e+dx/l*9;tz=p.z-dx/l*4.4*e+dz/l*9;ty=p.y+.5;}
   const hit=h.hit[i],near=Math.max(hit,1-ease(1.8,3.6,d));h.news[i]=0;if(near>0){tx-=dx*near*8;tz-=dz*near*8;}
   bank(o,m);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*30;tz+=BANK.z*wet*wet*30;if(c.mood===1&&wet>.4){c.mood=2;c.left=3;}}sound(m,floor,5);const low=m.fy+1;ty=Math.min(-.9,Math.max(ty,low+.3));TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=(c.mood===1?8.6:c.mood===2?1.3:2.3)+3.2*hit;TO[4]=c.mood===1?1.1:.7;TO[5]=.55;TO[6]=dt;go(m);yieldTo(m,p,1.7,dt);ashore(m,dt);past(m,o.rocks,1.2,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*4));if(m.y>-.6)m.y=-.6;
   const up=hit>.1?1.15:c.mood===2?1:c.mood===1?0:d<7?.85:.16+.16*Math.sin(t*.4+c.s);c.sail+=(up-c.sail)*(1-Math.exp(-dt*(hit>.1?16:c.mood===1?6:2.6)));c.q=(c.q+dt*(2.4+m.speed*1.75))%6.28318530718;c.amp+=(clamp(.45+m.speed*.075,.4,1.1)-c.amp)*(1-Math.exp(-dt*2));
   P[0]=m.x;P[1]=m.y;P[2]=m.z;P[3]=0;P[4]=m.yaw;P[5]=0;P[6]=size;h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.sail;h.iA[j+3]=hash(c.s);}
  h.show();}};}
/** The sunfish: it rows along slowly, comes up to the light and lies down on its side for a while. */
export function createSunfish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-5,0],R=o.range??8,size=o.scale??1.4,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'sunfish',built:once('sunfish',sunfishModel),material:look(o,2),n,U:o.U,floor:o.floor,tier,r:1.05*size,from:11,to:17,swim:{...SUN_SWIMS,rocks:o.rocks,wide:1.3,low:1.1*size}}),P=h.P;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*2)*6.283;return {m:wake(mover(at[0]+Math.cos(a)*R,at[1]-i*.7,at[2]+Math.sin(a)*R*.8,-a),floor,1.4*size),a,q:i*1.7,amp:.8,lie:0,sun:18+hash(seed+i)*14,s:seed+i*2.9};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz);
   c.sun-=dt;if(c.sun<-11)c.sun=26+hash(t+c.s)*18;const bask=c.sun<0&&at[1]>-14;c.a+=dt*.52/R;let tx=at[0]+Math.cos(c.a+.7)*R,tz=at[2]+Math.sin(c.a+.7)*R*.8,ty=bask?-1.15:at[1]+.7*Math.sin(t*.10+c.s);
   const hit=h.hit[i],near=Math.max(hit,1-ease(1.6,3.2,d));h.news[i]=0;if(near>0){tx-=dx*near*4;tz-=dz*near*4;}
   bank(o,m);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*14;tz+=BANK.z*wet*wet*14;}sound(m,floor,2);const low=m.fy+1.2*size;ty=Math.min(-1.05,Math.max(ty,Math.min(-1.05,low+.2)));TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=bask?.22:.52+near*.5;TO[4]=.30;TO[5]=.25;TO[6]=dt;go(m);yieldTo(m,p,1.55,dt);ashore(m,dt);past(m,o.rocks,1.3,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*2));if(m.y>-1)m.y=-1;
   /* bumped into it leans over, broad side up, and rows itself upright again */c.lie+=((bask&&m.y>-2.2?1:.62*hit)-c.lie)*(1-Math.exp(-dt*(.7+7*hit)));const hi=clamp(1-(t-heard)/2.6,0,1);c.amp+=((bask?.28:.85+near*.3+.3*hit)-c.amp)*(1-Math.exp(-dt*(1+6*hit)));c.q=(c.q+dt*(1.35+near*.9+hi*2.2+4.5*hit))%12.56637061436;
   P[0]=m.x;P[1]=m.y;P[2]=m.z;P[3]=0;P[4]=m.yaw;P[5]=c.lie*1.28+.05*Math.sin(c.q);P[6]=size;h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.lie;h.iA[j+3]=hash(c.s);}
  h.show();}};}
