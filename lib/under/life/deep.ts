/** Three of the deep, one program: the giant squid that opens its arms like a flower, the dumbo octopus that flies with its ears, the oarfish that hangs upright like a silver ribbon.
 *  Football idea, giant squid: ten arms, one plan; the whole team spreads wide with the ball and closes up without it. Dumbo: short strokes, no hurry, always balanced on the turn.
 *  Oarfish: stand tall; head up, long back, and only the edge of you works. */
import type {Swims} from './body';
import {apart,both,build,col,ease,fin,hash,herd,leaf,lifeMaterial,loft,once,spread,type Life,type LifeOptions,type Patch,type V3} from './kit';
import {cruise,cruiser,edge,eye,flip,idler,limb,NOW,stay,turned,type Round,type Stay} from './parts';
const v3=(...l:number[][])=>l as V3[];
/** Squid: z, half width, height over the axis, depth under it. The mantle's edge turns in before the head begins. */
const MANTLE=[[1.150,.004,.004,.004,1,0],[1.132,.026,.024,.024,1,0],[1.050,.066,.062,.062,1,0],[.900,.118,.112,.112,1,0],[.700,.168,.160,.160,1,0],[.450,.202,.192,.192,1,0],[.200,.212,.202,.202,1,0],[.030,.206,.196,.196,1,0],[-.038,.196,.186,.186,1,0],[-.050,.150,.142,.142,1,0],[-.066,.126,.118,.118,1,0],[-.120,.136,.128,.128,1,0],[-.195,.150,.138,.138,1,0],[-.270,.126,.118,.118,1,0],[-.330,.098,.094,.094,1,0],[-.356,.030,.030,.030,1,0]] as const;
const ROOT=-.325,ARM=.88,LONG=1.62;
/** One arm, straight back from the head; `pose` bends it. a = share along + 2 x its number, b = share round (0 = away from the middle). */
const arm=(i:number):Patch=>{const a=(i+.5)*Math.PI/4,c=Math.cos(a),s=Math.sin(a);return limb(4,[[c*.074,s*.074,ROOT],[c*.074,s*.074,ROOT-ARM/3],[c*.074,s*.074,ROOT-ARM*2/3],[c*.074,s*.074,ROOT-ARM]],[[.040,.036],[.034,.030],[.021,.019],[.003,.003]],10,6,[4,3],{ref:[c,s,0],skin:(u,v)=>[u+i*2,v,u]});};
const tentacle=(i:number):Patch=>{const c=i?-1:1;return limb(5,[[c*.046,0,ROOT],[c*.046,0,ROOT-LONG/3],[c*.046,0,ROOT-LONG*2/3],[c*.046,0,ROOT-LONG]],[[.017,.017],[.013,.013],[.013,.013],[.012,.012],[.013,.013],[.044,.020],[.030,.014],[.003,.003]],14,5,[5,3],{ref:[c,0,0],skin:(u,v)=>[u+i*2,v,u]});};
export function giantSquidModel(){const n=MANTLE.length-1;return build([loft(0,MANTLE,[0,1,2,3,4,5,6,7,8,8.6,9.4,10.4,11.4,12.2,13,14,n],18,[0,2,4,6,8,10,12,14,n],8),
 ...both((_s,m)=>fin(3,v3([.012,.010,1.135],[.180,.010,1.050],[.340,.010,.930],[.452,.010,.780]).map(m),v3([.090,.010,.560],[.215,.010,.575],[.345,.010,.650],[.440,.010,.752]).map(m),[.020,.016,.011,.004],[0,1,0],9,8,{far:2})),
 ...Array.from({length:8},(_,i)=>arm(i)),tentacle(0),tentacle(1),...both(s=>eye(2,[.128*s,.012,-.190],[.034,.066,.066],Math.PI/2,s,7,14,[.12*s,.01,-.19])),
 // the funnel under its chin
 limb(6,v3([0,-.110,-.030],[0,-.150,-.090],[0,-.158,-.160]),[[.050,.036],[.040,.034],[.034,.030]],4,8,undefined,{ref:[0,0,1]})]);}
const BELL=[[.420,.004],[.414,.052],[.385,.112],[.325,.166],[.240,.198],[.140,.204],[.050,.186],[-.010,.170],[-.050,.172],[-.105,.200],[-.170,.246],[-.235,.292],[-.285,.322],[-.305,.326],[-.292,.300],[-.200,.190],[-.120,.060],[-.110,.004]] as const;
export function dumboModel(){const n=BELL.length-1,sk=(y:number)=>ease(-.03,-.30,y),shape=(p:V3,u:number,k:number)=>{const e=ease(8,13,u)*(1-ease(13.2,16,u)),c=Math.cos(k*8);p[0]*=1+e*.13*c;p[2]*=(1+e*.13*c)*.96;p[1]-=e*.055*c;if(u<7){const g=ease(0,3,u)*(1-ease(5,7,u));p[2]+=.012*g;}};
 return build([turned(0,BELL,[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,n],24,[0,2,4,6,8,10,13,15,n],8,{shape,skin:(u,v,p)=>[u,v,sk(p[1])]}),
 ...both((_s,m)=>({...leaf(3,edge(6,u=>[.176-.010*Math.sin(u*3.1),.318-.160*u,-.012-.020*u]).map(m),edge(6,u=>[.355+.150*Math.sin(u*3.14159),.480-.330*u,-.060-.050*Math.sin(u*3.1)]).map(m),8,4,1,true),fu:[0,.5,1]})),
 ...both(s=>eye(2,[.118*s,.082,.152],[.040,.046,.034],.80,s,7,14,[.11*s,.08,.14])),limb(6,v3([0,.010,.150],[0,.004,.188],[0,.004,.204]),[[.030,.026],[.025,.022],[.018,.016]],4,10,undefined,{})]);}
const OAR=[[2.640,.006,.030,.030,1,.010],[2.632,.026,.050,.056,1,.008],[2.580,.046,.088,.100,1,.004],[2.480,.064,.140,.144,1,0],[2.330,.074,.176,.172,1,0],[2.050,.074,.190,.186,1,0],[1.500,.066,.190,.186,1,0],[.600,.058,.180,.176,1,0],[-.500,.048,.152,.148,1,0],[-1.600,.034,.112,.110,1,0],[-2.600,.020,.062,.062,1,0],[-3.200,.009,.026,.026,1,0],[-3.420,.003,.006,.006,1,0]] as const;
const top=(z:number)=>z>1.5?.188:.188-.150*ease(1.5,-3.3,z);
export function oarfishModel(){const n=OAR.length-1,N=46,z0=2.40,z1=-3.25,p:Patch[]=[loft(0,OAR,[0,1,2,3,3.7,4.4,5,5.5,6,6.35,6.7,7,7.35,7.7,8,8.35,8.7,9,9.4,9.8,10.3,11,n],12,[0,2,4,5,6,7,8,9,10,11,n],5),
 {...leaf(3,edge(N,u=>[0,top(z0+(z1-z0)*u)-.012,z0+(z1-z0)*u]),edge(N,(u,i)=>{const z=z0+(z1-z0)*u;return [0,top(z)+(.165-.08*u)*(i%2?1:.80),z-.05];}),N,1,1),fu:spread(0,1,14),fv:[0,1],to:undefined},...both(s=>eye(2,[.054*s,.030,2.500],[.018,.046,.046],Math.PI/2,s,6,12,[.05*s,.03,2.49]))];
 // the crown: seven long rays, a flag at the end of each; the two oars at its throat
 for(let i=0;i<7;i++){const a=.55+.17*i,L=.98-.085*Math.abs(i-2),y=Math.sin(a+.25)*L,z=Math.cos(a+.25)*L,r=[0,.150,2.450-.030*i],q:V3[]=[r as V3,[0,r[1]+y*.38,r[2]+z*.45],[0,r[1]+y*.74,r[2]+z*.70-.05],[0,r[1]+y,r[2]+z*.72-.16]];p.push({...leaf(4,q.map((v,k)=>[0,v[1],v[2]+[.014,.009,.010,.004][k]] as V3),q.map((v,k)=>[0,v[1],v[2]-[.014,.009,.012,.004][k]] as V3),5,1,1),skin:(u,v)=>[u+i*2,v,u]});
  const e=q[3],d=q[2];p.push({...leaf(4,[d,[0,(d[1]+e[1])/2+.05,(d[2]+e[2])/2+.055],e],[d,[0,(d[1]+e[1])/2-.02,(d[2]+e[2])/2-.075],e],4,1,1,false),skin:(u,v)=>[.74+.25*u+i*2,v,.74+.26*u]});}
 for(const s of [1,-1]){const A:V3[]=[[.035*s,-.165,2.300],[.120*s,-.420,2.120],[.170*s,-.720,1.700],[.180*s,-.900,1.180]],w=[.012,.008,.008,.010];p.push({...leaf(5,A.map((v,k)=>[v[0],v[1]+w[k],v[2]+w[k]] as V3),A.map((v,k)=>[v[0],v[1]-w[k],v[2]-w[k]] as V3),7,1),skin:(u,v)=>[u,v,u]});p.push({...leaf(5,v3([.180*s,-.900,1.190],[.182*s,-.850,1.080],[.182*s,-.900,.900],[.180*s,-.960,.860]),v3([.180*s,-.900,1.190],[.182*s,-.985,1.110],[.182*s,-1.030,.950],[.180*s,-.960,.860]),5,1),skin:(u,v)=>[1+u,v,1]});}
 return build(p);}
/** iA: beat, how hard, turn of the head, own number. iB: bend of the body in a turn, the act (arms open, ears, crown), light that runs along it (below 0: none), nod. uSkin: 0 squid, 1 dumbo, 2 oarfish. */
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float A=iA.y,w=iA.w*20.,sx=sign(p.x);
 if(uSkin<.5){
  if(s.x>3.5&&s.x<5.5){float lng=step(4.5,s.x),i=floor(s.y*.5),u=s.y-2.*i,an=lng>.5?i*3.14159:(i+.5)*.785398,L=mix(${ARM.toFixed(3)},${LONG.toFixed(3)},lng),r0=mix(.074,.046,lng);vec2 e=vec2(cos(an),sin(an)),f=vec2(-e.y,e.x);float d=dot(p.xy,e)-r0,c=dot(p.xy,f);
   float o=iB.y,k=mix(.30+.24*sin(uTime*.8+i*2.4+w)+.16*sin(iA.x)*A+o*2.15,.10+.18*sin(uTime*.6+i*3.+w)+o*1.1,lng),th=k*u,m=abs(k)<.02?.02:k;
   float r=r0+L*(1.-cos(m*u))/m,q=L*sin(m*u)/m;p.xy=e*(r+d*cos(th))+f*(c+u*u*(.085+.10*o)*sin(uTime*.9+i*1.7+w-u*2.2));p.z=${ROOT.toFixed(3)}-q+d*sin(th);p.x+=iB.x*.30*u*u;p.y+=.05*u*u*sin(uTime*.55+w);return p;}
  float b=1.+.030*A*sin(iA.x)*smoothstep(-.05,.10,p.z)*smoothstep(1.1,.5,p.z);if(s.x<.5)p.xy*=b;
  if(s.x>2.5&&s.x<3.5){float k=s.w;p.y+=k*(.115*sin(uTime*2.6+w-p.z*5.2-k)*(.5+A));}
  if(p.z>.2){float h=p.z-.2;p.x+=iB.x*h*h*.10;}
 }else if(uSkin<1.5){float k=s.w,o=iB.y,f=sin(iA.x);
  if(s.x<.5){float a=1.+k*(.13*sin(iA.x-1.3-k*.9)+.30*o);p.xz*=a;p.y+=k*(.035*sin(iA.x-.8)+.10*o);float g=atan(p.x,p.z);p.y+=k*k*.016*sin(uTime*1.9+g*3.+w);}
  else if(s.x>2.5&&s.x<3.5){float e=s.w,q=(f*.72+.02)*(.50+.45*A)*e*1.05,X=abs(p.x)-.172;p.x=sx*(.172+X*cos(q));p.y+=X*sin(q)+e*e*.05*sin(iA.x-1.4);p.z-=e*.05*cos(iA.x);}
  if(s.x<3.5||s.x>5.5){p.y+=.012*sin(iA.x+.4);}
 }else{
  if(s.x>3.5&&s.x<4.5){float i=floor(s.y*.5),u=s.w,o=iB.y;vec2 h=vec2(p.y-.150,p.z-2.40);float a=(i-2.6)*.13*o*u+(.10+.05*o)*u*sin(uTime*1.3+i*.7+w)-.20*(1.-o)*u,c=cos(a),n=sin(a);h=vec2(h.x*c-h.y*n,h.x*n+h.y*c);p.y=.150+h.x;p.z=2.40+h.y;p.x+=u*u*(.10*sin(uTime*1.1+i*.9+w)+(i-3.)*.055*o);}
  else if(s.x>4.5&&s.x<5.5){float u=s.w;p.x+=sx*u*u*(.10+.42*iB.y+.07*sin(uTime*.9+w+sx));p.y+=u*u*.10*sin(uTime*.7+sx+w);p.z+=u*u*.42*iB.y;}
  float t=clamp((2.4-p.z)/5.6,0.,1.);if(s.x>2.5&&s.x<3.5)p.x+=s.w*(.050+.030*A)*sin(uTime*5.2+p.z*7.6+w);
  p.x+=(.30+.14*t)*smoothstep(0.,.42,t)*A*sin(iA.x+p.z*1.9)+iB.x*.5*t*t+iA.z*.10*smoothstep(1.9,2.6,p.z);p.y+=.21*t*A*sin(iA.x*.6+p.z*.8+1.);
 }
 return p;}`;
const PAINT=/* glsl */`
float z=P.z,y=P.y;wet=.65;rim=.45;float run=vB.z;
if(uSkin<.5){vec3 red=${col('#d2452c')},deep=${col('#7a1c33')},pale=${col('#ffc09a')},ink=${col('#2a0d1c')},gold=${col('#ffb347')};float g=lfN(vec2(z*9.,atan(P.x,y)*2.5)),f=lfN(vec2(z*60.,atan(P.x,y)*14.));
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0645,${col('#58d6cf')},mix(red,pale,.35));wet=1.;rim=0.;add=vec3(.03,.16,.17)*smoothstep(.062,.03,length(S.yz))*smoothstep(.036,.044,length(S.yz));}
 else{a=mix(red,deep,smoothstep(.05,.20,y)*.75);a=mix(a,pale,smoothstep(-.02,-.19,y)*.80);a*=.80+.30*g+.14*f;a=mix(a,deep,lfDot(vec2(z*30.,atan(P.x,y)*7.),.21,.6)*.40);
  float sp=lfDot(vec2(z*17.+.5,atan(P.x,y)*4.5),.13,.6);
  if(part<.5){a=mix(a,ink,smoothstep(.014,.0,abs(z+.052))*.75);a=mix(a,pale,smoothstep(.020,.006,abs(z+.018))*.45);a=mix(a,deep,smoothstep(-.29,-.35,z)*.6);}
  else if(part<3.5){a=mix(red,pale,.20+.45*smoothstep(.5,1.,S.w));a*=.82+.25*g;a=mix(a,deep,smoothstep(.10,.0,S.z)*.5);sp=lfDot(P.xz*20.,.14,.6);}
  else if(part<5.5){float i=floor(S.y*.5),u=S.y-2.*i,in_=smoothstep(.27,.38,abs(fract(S.z+.5)-.5)<.0?0.:.5-abs(S.z-.5));a=mix(red,deep,.25+.35*u);a=mix(a,pale,in_*.92);float su=smoothstep(.34,.22,abs(fract(u*(part<4.5?18.:30.))-.5))*smoothstep(.40,.44,.5-abs(S.z-.5));a=mix(a,mix(vec3(1.),pale,.2),su*in_);a=mix(a,deep,su*in_*smoothstep(.17,.10,abs(fract(u*(part<4.5?18.:30.))-.5))*.6);if(part>4.5)a=mix(a,pale,smoothstep(.70,.80,u)*.6);sp=0.;}
  float at=mix(1.3,-2.0,run),e=(z-at)*2.6,lit=.16+.10*sin(uTime*1.1+z*4.+vA.w*9.)+1.7*exp(-e*e)*step(0.,run);add=(vec3(.10,.62,.75)*sp*1.3+vec3(.42,.12,.05)*.22)*lit;}
}else if(uSkin<1.5){vec3 cor=${col('#ff8674')},ros=${col('#d8466a')},cre=${col('#ffe3cb')},ink=${col('#3a1430')};float g=lfN(vec2(S.z*22.,S.y*1.6+3.));wet=.5;rim=.55;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0475,${col('#8a4fd0')},cor);wet=1.;rim=0.;}
 else if(part<.5){float un=smoothstep(13.1,13.9,S.y);a=mix(cor,cre,smoothstep(-.02,-.30,y)*.62);a=mix(a,mix(cor,ros,.6),smoothstep(.22,.42,y)*.55);a*=.90+.18*g;
  float an=S.z*8.,rib=abs(fract(an+.5)-.5)*2.;a=mix(a,ros,smoothstep(.30,.0,rib)*smoothstep(-.02,-.12,y)*.50*(1.-un));a=mix(a,cre,smoothstep(12.3,13.,S.y)*(1.-un)*.75);
  a=mix(a,mix(ros,ink,.25),un*.85);a=mix(a,cre,un*smoothstep(.20,.10,rib)*smoothstep(.36,.20,abs(fract(S.y*3.2)-.5))*.95);
  vec2 ch=vec2(abs(P.x)-.150,y-.018);a=mix(a,ros,smoothstep(.052,.014,length(ch))*smoothstep(-.03,.07,z)*.62);a=mix(a,cre,lfDot(vec2(S.z*17.,y*20.),.17,.6)*smoothstep(.12,.24,y)*.60);
  
 }else if(part<3.5){float u=S.z;a=mix(cor,cre,smoothstep(.15,.75,u)*.60);a=mix(a,ros,smoothstep(.88,1.,u)*.75);float r=abs(fract(S.y*7.)-.5)*2.;a*=.88+.18*r;a=mix(a,mix(ros,cre,.35),smoothstep(.55,.15,length(vec2((S.y-.5)*1.9,(u-.42)*1.7)))*.55);a+=a*uKey*.2;}
 else{a=mix(cor,ros,.45);a=mix(a,ink,smoothstep(.90,.985,S.y));}
 if(part<1.5||part>2.5)add=a*(.10+.05*sin(uTime*1.3+vA.w*9.))+vec3(.30,.75,.80)*step(0.,run)*exp(-pow((y-mix(.55,-.45,run))*7.,2.))*.35;
}else{vec3 si=${col('#dfeaf2')},ste=${col('#7fa0bb')},blu=${col('#1f57c9')},red=${col('#ff2f3c')},ora=${col('#ff7a45')},ink=${col('#101a33')};wet=1.;rim=.6;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0450,${col('#ffe27a')},si);wet=1.;rim=0.;}
 else if(part<.5){float h=mix(.034,.185,smoothstep(-3.3,.3,z)),v=y/h;a=mix(si,ste,smoothstep(.35,.95,abs(v))*.65);a*=.90+.16*lfN(vec2(z*26.,y*30.));a=mix(a,vec3(1.),smoothstep(.35,.0,abs(v-.10))*.35);
  float k=z*7.5+y*2.6,d=abs(fract(k)-.5),on=smoothstep(2.25,2.05,z)*smoothstep(-3.0,-2.4,z);a=mix(a,blu,smoothstep(.15,.09,d+.06*abs(v))*smoothstep(.86,.62,abs(v))*on*.90*step(.18,lfH(vec2(floor(k),3.))));a=mix(a,ink,lfDot(vec2(z*15.,y*17.),.13,.7)*on*.75);
  a=mix(a,blu,smoothstep(2.30,2.52,z)*.30);float q=2.64-z,my=-.010-.28*q+.9*q*q;a=mix(a,ink,lfLine(y,my,.0065)*smoothstep(.125,.105,q)*.9);a=mix(a,ste*.6,smoothstep(.012,.005,abs(z-2.36+1.1*y*y))*smoothstep(.15,.12,abs(y))*.8);
  float at=mix(2.9,-3.8,run),e=(z-at)*1.5;add=vec3(.12,.55,.95)*(.10+smoothstep(.15,.09,d))*exp(-e*e)*step(0.,run)*1.1+a*.06;
 }else{float u=part<3.5?S.z:S.w;a=mix(red,ora,part<3.5?.25+.45*step(.5,fract(S.y*23.)):.20+.25*u);if(part<3.5)a=mix(a,ora*1.1,smoothstep(.75,1.,u)*.5);else a=mix(a,mix(ora,vec3(1.,.9,.8),.35),smoothstep(.72,.80,u)*.55);add=a*.17+a*step(0.,run)*exp(-pow((z-mix(2.9,-3.8,run))*1.5,2.))*.4;wet=.3;}
}`.replaceAll('in_','inn');
/** How they swim (body.ts): the squid mantle first, a long slow thing; the dumbo on its ears, any way; the oarfish hangs upright. */
const SQUID_SWIMS:Swims={cruise:.85,push:3,brake:1,turn:.5,quick:1.4,climb:.4,nod:.35,lean:.25,most:.25,whirl:3,slip:.08,hold:1.4,bend:2,bent:1.2,beat:8},EAR_SWIMS:Swims={cruise:.4,push:3,turn:4.9,quick:3.6,climb:0,nod:.8,lean:.01,most:.05,hover:1.8,hold:3.4,bend:0,beat:10},RIBBON_SWIMS:Swims={cruise:.3,push:1,turn:.4,quick:1.1,climb:0,nod:.5,lean:0,most:.05,hover:2,hold:1.6,bend:1,bent:1,beat:6};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'deep',pose:POSE,paint:PAINT,head:'uniform float uSkin;',uniforms:{uSkin:{value:skin}},step:.008,side:2});
/** The giant squid: alone in the deep, a slow round, mantle first; it opens its ten arms like a flower and a wave of small lamps runs through it. */
export function createGiantSquid(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,at=o.at??[0,-40,0],size=o.scale??1.95,floor=o.floor??(()=>-1e3),seed=o.seed??1,turn=hash(seed*1.9)<.5?1:-1;
 const h=herd({name:'giant-squid',built:once('giant-squid',giantSquidModel),material:look(o,0),n:1,U:o.U,floor:o.floor,tier,r:1.5*size,from:15,to:22,swim:{...SQUID_SWIMS,rocks:o.rocks,wide:1.2*size,low:.70*size}}),P=h.P,K:Round={R:o.range??10,speed:.85,turn,size,low:.75*size,top:9,keep:5.2,see:19,rate:.30,lean:.25,wide:1.2*size,ahead:4,over:.45,sway:.9},c=cruiser(at,K.R,0,hash(seed)*6.283,seed,K.low,floor,turn);let open=0,rest=3,run=-1;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(open<=0){open=.001;run=0;}},update(t,dt,p){NOW[0]=t;NOW[1]=dt;cruise(c,K,o,at,p,floor);const hit=h.hit[0];if(h.news[0]){/* its arms fly open, light runs along them, and it is off behind a cloud (bump.ts) */h.news[0]=0;if(open<=0)open=.03;run=0;}
  if(open>0){open+=dt/(hit>0?3.0:6.4);if(open>=1){open=0;rest=8+hash(t)*8;}}else if(c.d<12&&(rest-=dt)<0){open=.001;run=0;}if(run>=0){run+=dt/2.8;if(run>1)run=-1;}const w=open>0?ease(0,.34,open)*(1-ease(.62,1,open)):0;
  c.amp+=((.75-.35*w)+.6*hit-c.amp)*(1-Math.exp(-dt*(1+7*hit)));c.q=(c.q+dt*(1.7+5*hit))%6.28318530718;P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=.05*Math.sin(t*.5);P[4]=c.yaw;P[5]=.05*Math.sin(t*.43);P[6]=size;h.place(0);
  h.iA[0]=c.q;h.iA[1]=c.amp;h.iA[2]=0;h.iA[3]=hash(c.s);h.iB[1]=w;h.iB[2]=run;h.iB[3]=0;h.show();}};}
/** Dumbos: two over the sea bed, up and down on their ears; near you, or when the ring comes, one flaps faster, rises and turns once about itself with its skirt spread. */
export function createDumbo(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[2,2,1][tier],at=o.at??[0,-34,0],size=o.scale??1.15,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'dumbo',built:once('dumbo',dumboModel),material:look(o,1),n,U:o.U,floor:o.floor,tier,r:.5*size,from:7,to:10.5,see:40,swim:{...EAR_SWIMS,rocks:o.rocks,wide:.45*size,low:.5*size}}),P=h.P,K:Stay={R:o.range??2.2,tall:1,speed:.40,rate:1.1,lean:.1,low:.55*size,top:3,keep:1.6,see:9,wide:.45*size,ahead:.6,rest:6,fond:.7};
 const all=Array.from({length:n},(_,i)=>({c:idler([at[0]+i*1.3,at[1]+i*.4,at[2]+i*1.1],K.R,seed+i*3.3,K.low,floor),up:0,rest:1.5+i*1.7,w:i%2?-1:1,home:[at[0]+i*1.3,at[1]+i*.4,at[2]+i*1.1] as V3}));
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const f of all)if(f.up<=0)f.rest=.1+hash(f.c.s)*.8;},update(t,dt,p){NOW[0]=t;NOW[1]=dt;
  for(let i=0;i<all.length;i++){const f=all[i],c=f.c;f.home[0]=at[0]+i*1.3;f.home[1]=at[1]+i*.4;f.home[2]=at[2]+i*1.1;stay(c,K,o,f.home,p,floor);for(let k=0;k<i;k++)apart(c,all[k].c,1.05*size,dt);const hit=h.hit[i];if(h.news[i]){/* up and round it goes on its ears */h.news[i]=0;if(f.up<=0)f.up=.05;}
   if(f.up>0){f.up+=dt/(hit>0?2.6:4.2);if(f.up>=1){f.up=0;f.rest=6+hash(t+c.s)*7;f.w=-f.w;}}else if((c.near>.3||f.rest<.95)&&(f.rest-=dt)<0)f.up=.001;const k=f.up,l=k>0?Math.sin(k*3.14159):0,e=ease(.10,.85,k);
   c.amp+=((.45+.55*l+c.speed*.4+.35*hit)-c.amp)*(1-Math.exp(-dt*(3+8*hit)));c.q=(c.q+dt*(2.3+3.6*l+5*hit))%6.28318530718;P[0]=c.x;P[1]=c.y+.06*Math.sin(c.q-1.2)+.42*l;P[2]=c.z;P[3]=-.10*c.speed+c.nod*.25;P[4]=c.yaw+c.look*.6+e*6.28318530718*f.w;P[5]=.07*Math.sin(t*.8+c.s);P[6]=size*(1-.2*i);h.place(i);
   const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=0;h.iA[j+3]=hash(c.s);h.iB[j]=0;h.iB[j+1]=l;h.iB[j+2]=k>0?k*1.4>1?-1:k*1.4:-1;h.iB[j+3]=0;}
  h.show();}};}
/** The oarfish: stands upright in the deep, head up; only the red seam of its back works. When it has seen you the crown spreads and a blue light runs down its whole length. */
export function createOarfish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,at=o.at??[0,-36,0],size=o.scale??1,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'oarfish',built:once('oarfish',oarfishModel),material:look(o,2),n:1,U:o.U,floor:o.floor,tier,r:2.6*size,from:13,to:19,swim:{...RIBBON_SWIMS,rocks:o.rocks,wide:.8*size,low:3.6*size}}),P=h.P,K:Stay={R:o.range??3.2,tall:1.2,speed:.22,rate:.28,lean:0,low:3.75*size,top:6,keep:2.4,see:14,wide:.8*size,ahead:.5,rest:11,fond:0},c=idler(at,K.R,seed,K.low,floor);let act=0,rest=2.5,run=-1;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(act<=0){act=.001;run=0;}},update(t,dt,p){NOW[0]=t;NOW[1]=dt;stay(c,K,o,at,p,floor);const hit=h.hit[0];if(h.news[0]){/* the crown goes up and blue light runs down all its length */h.news[0]=0;if(act<=0)act=.06;run=0;}
  if(act>0){act+=dt/(hit>0?3.4:5.2);if(act>=1){act=0;rest=7+hash(t)*8;}}else if(c.near>.25&&(rest-=dt)<0){act=.001;run=0;}if(run>=0){run+=dt/2.6;if(run>1)run=-1;}const w=act>0?ease(0,.22,act)*(1-ease(.72,1,act)):0;
  c.amp+=((.62+.2*Math.sin(t*.2+c.s)+.35*w+.5*hit)-c.amp)*(1-Math.exp(-dt*(1+6*hit)));c.q=(c.q+dt*1.15)%62.8318530718;P[0]=c.x;P[1]=c.y+.10*Math.sin(t*.4+c.s);P[2]=c.z;P[3]=1.5+.07*Math.sin(t*.33+c.s);P[4]=c.yaw+.9;P[5]=0;P[6]=size;h.place(0);
  h.iA[0]=c.q;h.iA[1]=c.amp;h.iA[2]=c.look;h.iA[3]=hash(c.s);h.iB[1]=w;h.iB[2]=run;h.iB[3]=0;h.show();}};}
