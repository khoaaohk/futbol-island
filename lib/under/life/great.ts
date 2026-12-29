/** Three that breathe air like you, one program: the orca with its calf, the manatee that grazes the meadow, the sea lion that spins round you.
 *  Football idea, orca: a family that hunts as one line; everybody knows where the other is, and they turn together. Manatee: no hurry on the ball; head up between two touches.
 *  Sea lion: first touch and turn; it goes round you before you have looked. */
import {abreast,ashore,ball,BANK,bank,both,build,clamp,col,ease,fin,go,hash,herd,leaf,len,lifeMaterial,loft,mover,once,past,sound,TO,wake,wrap,yieldTo,type Life,type LifeOptions,type V3,ROW} from './kit';
import {bubbles,cruise,cruiser,limb,NOW,RISE,type Round} from './parts';
import {SEA} from './act';
import type {Swims} from './body';
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const ORCA=[[1.000,.004,.004,.004,1,-.030],[.985,.052,.036,.040,1,-.032],[.930,.102,.082,.078,1,-.026],[.840,.150,.134,.118,1,-.016],[.700,.198,.182,.162,1,-.004],[.500,.238,.226,.206,1,0],[.250,.254,.248,.230,1,0],[0,.242,.240,.222,1,0],[-.250,.200,.206,.190,1,0],[-.480,.140,.154,.142,1,.004],[-.680,.080,.104,.096,1,.008],[-.830,.042,.064,.060,1,.012],[-.940,.024,.034,.032,1,.014],[-.990,.006,.010,.010,1,.014]] as const;
const COW=[[.985,.010,.010,.010,1,-.118],[.972,.078,.066,.072,.86,-.118],[.925,.118,.094,.104,.88,-.112],[.855,.126,.106,.110,.92,-.092],[.770,.130,.120,.114,1,-.064],[.680,.146,.142,.134,1,-.038],[.560,.198,.200,.194,1,-.012],[.380,.272,.266,.258,1,0],[.140,.322,.312,.304,1,0],[-.100,.320,.306,.294,1,0],[-.320,.266,.254,.240,1,0],[-.510,.182,.172,.160,1,0],[-.650,.126,.106,.100,1,0],[-.760,.138,.068,.066,1,0],[-.880,.214,.046,.046,1,.002],[-1.010,.268,.032,.032,1,.004],[-1.110,.242,.023,.023,1,.006],[-1.185,.150,.014,.014,1,.008],[-1.210,.010,.004,.004,1,.008]] as const;
const SEAL=[[.930,.004,.004,.004,1,.070],[.920,.028,.022,.026,1,.068],[.885,.049,.042,.045,1,.070],[.830,.061,.059,.056,1,.076],[.770,.083,.089,.072,1,.079],[.700,.099,.109,.092,1,.071],[.610,.102,.110,.108,1,.050],[.490,.120,.122,.132,1,.023],[.340,.162,.154,.176,1,.003],[.160,.192,.174,.200,1,-.005],[-.060,.180,.163,.180,1,-.004],[-.290,.136,.128,.134,1,0],[-.510,.086,.086,.084,1,0],[-.680,.049,.050,.048,1,0],[-.760,.012,.020,.020,1,0]] as const;
const v3=(...l:number[][])=>l as V3[];
export function orcaModel(){const n=ORCA.length-1;return build([loft(0,ORCA,[0,1,1.6,2.3,3,3.7,4.4,5.2,6,7,8,9,10,11,12,n],18,[0,2,4,6,8,10,n],7),
 fin(3,v3([0,.225,.130],[0,.430,.040],[0,.620,-.050],[0,.770,-.128]),v3([0,.205,-.205],[0,.390,-.168],[0,.590,-.158],[0,.755,-.166]),[.034,.024,.014,.004],[1,0,0],8,8,{far:2}),
 ...both((_s,m)=>fin(4,v3([.185,-.105,.570],[.330,-.180,.545],[.455,-.262,.455],[.520,-.312,.330]).map(m),v3([.185,-.105,.345],[.315,-.180,.290],[.415,-.255,.245],[.500,-.312,.270]).map(m),[.044,.034,.024,.008],[0,1,0],7,8,{far:2})),
 ...both((_s,m)=>fin(6,v3([.008,.014,-.880],[.150,.014,-.985],[.300,.010,-1.095],[.410,.004,-1.215]).map(m),v3([.004,.014,-1.045],[.130,.014,-1.095],[.265,.010,-1.155],[.395,.004,-1.230]).map(m),[.026,.018,.012,.004],[0,1,0],6,8,{far:2})),
 ...both(s=>ball(2,[.146*s,-.012,.806],[.022,.030,.032],6,10,0,[.140*s,-.012,.80])),...bubbles(9,[0,.205,.62],.030,9)]);}
export function manateeModel(){const n=COW.length-1;return build([loft(0,COW,[0,1,1.6,2.3,3,3.8,4.6,5.4,6.2,7,8,9,10,11,12,13,14,15,16,17,n],16,[0,2,4,6,8,10,12,14,16,n],7),
 // the two soft pads of its lip
 ...both(s=>ball(3,[.056*s,-.146,.944],[.068,.066,.052],7,10,0,[.050*s,-.140,.930])),
 ...both((_s,m)=>fin(4,v3([.215,-.135,.520],[.335,-.245,.520],[.430,-.350,.455],[.462,-.430,.365]).map(m),v3([.215,-.135,.345],[.300,-.240,.330],[.366,-.345,.300],[.425,-.432,.318]).map(m),[.052,.044,.034,.014],[.68,.70,0],7,8,{far:2})),
 ...both(s=>ball(2,[.114*s,-.022,.806],[.018,.026,.027],6,10,0,[.108*s,-.022,.80])),
 // a mouthful of sea grass
 ...[-.045,-.012,.022,.050].map((x,i)=>leaf(10,v3([x,-.196,.940],[x*1.5+.02,-.235,1.000+.012*i],[x*2.2+.03,-.300,1.045]),v3([x+.014,-.196,.940],[x*1.5+.038,-.232,1.004+.012*i],[x*2.2+.034,-.300,1.046]),4,1,1)),
 ...bubbles(9,[0,.020,.960],.024,8)]);}
export function seaLionModel(){const n=SEAL.length-1;return build([loft(0,SEAL,[0,1,1.6,2.3,3,3.7,4.4,5.2,6,7,8,9,10,11,12,13,n],16,[0,2,4,6,8,10,12,n],7),
 ...both((_s,m)=>fin(4,v3([.125,-.070,.345],[.290,-.140,.290],[.450,-.200,.140],[.570,-.240,-.070]).map(m),v3([.125,-.070,.105],[.250,-.132,.080],[.385,-.190,-.005],[.550,-.240,-.125]).map(m),[.038,.028,.017,.005],[.3,.95,0],8,8,{far:2})),
 ...both((_s,m)=>fin(6,v3([.040,.004,-.660],[.098,.004,-.800],[.160,.004,-.935],[.196,.004,-1.050]).map(m),v3([.004,.004,-.690],[.020,.004,-.830],[.052,.004,-.965],[.120,.004,-1.075]).map(m),[.022,.018,.012,.004],[0,1,0],6,8,{far:1})),
 ...both(s=>limb(7,[[.076*s,.130,.690],[.103*s,.140,.650],[.111*s,.122,.608]],[[.012,.016],[.012,.018],[.002,.003]],3,5)),
 ...both(s=>ball(2,[.066*s,.116,.792],[.021,.031,.031],6,12,0,[.060*s,.112,.78])),
 // whiskers
 ...[0,1,2].flatMap(i=>both((_s,m)=>leaf(8,v3([.040,.056-.012*i,.883-.010*i],[.100,.040-.024*i,.870-.022*i],[.150,.010-.036*i,.832-.034*i]).map(m),v3([.040,.052-.012*i,.883-.010*i],[.100,.036-.024*i,.870-.022*i],[.150,.009-.036*i,.832-.034*i]).map(m),2,1,1))),
 ...bubbles(9,[0,.075,.950],.017,9)]);}
/** iA: beat, how hard, turn of the head, own number. iB: bend of the body in a turn (its tail follows round the bend; body.ts writes it), -, bubbles, nod (manatee: chewing). uSkin: 0 orca, 1 manatee, 2 sea lion. */
const HEAD='uniform float uSkin;';
const POSE=/* glsl */`${RISE}
vec3 pose(vec3 p,vec4 s){float A=iA.y,sx=sign(p.x);
 if(s.x>8.5&&s.x<9.5)return rise(p,s,iB.z,uSkin<.5?1.5:.95);
 if(uSkin<.5){float t=max(0.,.42-p.z),q=iA.x+p.z*1.75;
  if(s.x>3.5&&s.x<4.5){float k=s.w;p.y+=k*(.050*sin(iA.x*.5+.6)*A-.020);p.z-=k*k*.03;}
  p.y+=A*(.010*sin(iA.x)+.070*t*t*sin(q));if(s.x>5.5&&s.x<6.5){float k=max(0.,-.90-p.z);p.y+=A*(.030+.62*k)*.9*sin(q-1.0)+abs(p.x)*.10*A*sin(q-1.7);}
  p.x+=iB.x*.14*t*t;if(s.x>2.5&&s.x<3.5)p.x-=iB.x*.10*s.w*s.w;
  float h=max(0.,p.z-.36);p.x+=iA.z*h*h*.42;p.y+=iB.w*h*h*.42;
 }else if(uSkin<1.5){float t=max(0.,.10-p.z),q=iA.x+p.z*2.0,c=iB.w;
  if(s.x>9.5){float k=s.w;p.x+=k*.020*sin(uTime*5.+p.x*40.);p.y+=(.014*sin(uTime*7.)+.03*k)*c;p=mix(vec3(0.,-.150,.900),p,smoothstep(.0,.3,c));}
  if(s.x>2.5&&s.x<3.5){float e=sin(uTime*7.+sx*.9);p.x+=sx*c*.010*e;p.y+=c*.010*cos(uTime*7.+sx);p.z+=c*.006*e;}
  if(s.x>3.5&&s.x<4.5){float k=s.w;p.y+=k*(.030*sin(iA.x*.5+.8)-.02+.05*iB.x*sx);p.z+=k*(.045*sin(iA.x*.5)+c*.24);p.x-=sx*k*c*.20;p.y+=k*c*.07;}
  p.y+=A*(.008*sin(iA.x)+.125*t*t*sin(q));p.x+=iB.x*.16*t*t;float h=max(0.,p.z-.44);p.x+=iA.z*h*h*.62;p.y-=c*h*h*.20;
 }else{float t=max(0.,.20-p.z),q=iA.x+p.z*2.2;
  if(s.x>3.5&&s.x<4.5){float k=s.w,f=sin(iA.x-k*.9);p.y+=k*(.250*f*A+.04)+k*k*.06*f*A;p.z-=k*(.05+.10*cos(iA.x)*A);p.x-=sx*k*k*.06*abs(f);}
  p.y+=A*(.012*sin(iA.x+.6)+.050*t*t*sin(q-.4));if(s.x>5.5&&s.x<6.5){float k=s.w;p.y+=k*.060*sin(iA.x*1.0-2.2+sx*.35);p.x+=sx*k*k*.03;}
  p.x+=iB.x*.32*t*t;float h=max(0.,p.z-.30);p.x+=iA.z*h*h*.85;p.y+=iB.w*h*h*.80;
 }
 return p;}`;
const PAINT=/* glsl */`
float z=P.z,y=P.y,x=abs(P.x);
if(part>8.5&&part<9.5){float e=max(dot(n,V),0.);a=vec3(.30,.55,.62);add=mix(uUp*1.5+.25,uAhead*.6,smoothstep(.15,.65,e))*.85+vec3(.8)*smoothstep(.86,.95,dot(n,normalize(uSunDir+V)));wet=1.;rim=.9;}
else if(uSkin<.5){vec3 ink=${col('#16233b')},deep=${col('#0c1424')},white=${col('#fbf6ec')},sad=${col('#8ea3be')};wet=.95;rim=.62;ao=.80+.20*smoothstep(-.9,.2,M.y);
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0295,${col('#7a5334')},${col('#4d6485')});wet=1.;rim=0.;}
 else if(part<.5){float w=.007*sin(z*8.+1.),g=lfN(vec2(z*7.,y*9.)),q=.985-z,my=-.045-.24*q+.98*q*q;
  a=mix(ink,deep,smoothstep(.05,.22,y)*.75);a*=.90+.22*g;
  float line=mix(-.168,.035,smoothstep(-.10,-.50,z));line=mix(line,-.30,smoothstep(-.555,-.660,z));line=mix(line,my,smoothstep(.56,.74,z));float cut=smoothstep(-.012,.006,line+w*step(z,.7)-y);
  a=mix(a,white*(.94+.06*g),cut);
  vec2 e=vec2(z-.655,y-.066);e=vec2(e.x*.975+e.y*.222,e.y*.975-e.x*.222);float o=length(e/vec2(.118,.048*(1.+.35*e.x/.118)));a=mix(a,white,smoothstep(1.07,.95,o));
  float sd=smoothstep(.055,.105,y-.32*max(0.,z+.25)-.10*(z+.25)*(z+.25)*8.)*smoothstep(-.45,-.36,z+.10*y)*smoothstep(-.115,-.185,z-.25*y);a=mix(a,sad*(.85+.3*g),sd*.80);
  a=mix(a,deep*.6,lfLine(y,my,.0042)*smoothstep(.262,.245,q)*step(0.,q));a=mix(a,deep*.5,smoothstep(.020,.011,length(vec2(z-.62,x)))*step(.1,y));
 }else{a=mix(ink,deep,.45);a*=.92+.16*lfN(P.xz*14.);if(part>5.5){float e=smoothstep(.10,-.35,M.y)*smoothstep(1.,.80,S.w)*smoothstep(.02,.14,S.z)*smoothstep(.99,.86,S.z);a=mix(a,white,e*.92);}a=mix(a,ink*1.9,smoothstep(.07,.0,S.z)*.30);}
}else if(uSkin<1.5){vec3 skin=${col('#74604f')},dark=${col('#423732')},bel=${col('#c4a68a')},pink=${col('#d99a86')},moss=${col('#5c7434')},ink=${col('#2a2226')};wet=.35;rim=.42;ao=.72+.28*smoothstep(-.9,.3,M.y);
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0262,${col('#5a3a26')},${col('#7d6c60')});wet=1.;rim=0.;}
 else if(part>9.5){a=mix(${col('#2f9a4a')},${col('#b7e05a')},S.y);wet=.4;}
 else{float g=lfN(P.xz*9.+y*5.),f=lfN(vec2(z*52.,y*40.+P.x*44.)),c=lfN(P.xz*3.4+7.);
  a=mix(skin,dark,smoothstep(.02,.26,y)*.75);a=mix(a,bel,smoothstep(-.02,-.24,y)*.85);a*=.86+.22*g+.10*f;
  if(part<.5){a=mix(a,moss,smoothstep(.45,.70,c)*smoothstep(.10,.24,y)*.62*step(-.7,z));
   float wr=sin(z*92.+5.*sin(x*7.)+3.*y),nk=smoothstep(.74,.62,z)*smoothstep(.42,.54,z)+smoothstep(-.50,-.62,z)*smoothstep(-.80,-.70,z)*.7;a*=1.-.34*smoothstep(.55,.98,wr)*nk;
   a=mix(a,pink,smoothstep(.86,.95,z)*.62);a=mix(a,dark,smoothstep(.028,.012,abs(length(vec2(z-.806,y+.022))-.044))*step(.06,x)*.40);
   float no=length(vec2((x-.036)*1.5,(z-.958)*1.05+.55*(x-.036)));a=mix(a,ink,smoothstep(.020,.011,no)*step(-.10,y)*.92);a*=1.-.22*step(.5,fract(P.x*13.+.5))*smoothstep(-.80,-.95,z);}
  else if(part<3.5){a=mix(pink,bel,.35+.3*g);float d=lfDot(vec2(S.y,S.z)*62.,.24,.5);a=mix(a,ink,d*.62*step(.0,S.y+.03));a*=1.-.35*smoothstep(-.02,-.06,S.z);}
  else{float nl=smoothstep(.030,.018,length(vec2((fract(S.z*3.4)-.5)*.085,(S.w-.88)*.11)))*step(.12,S.z)*step(S.z,.92);a=mix(a,mix(bel,vec3(1.,.96,.9),.5),nl*.9*step(-.2,M.x*sign(P.x)));a*=1.-.18*smoothstep(.4,1.,sin(S.w*44.));}
 }
}else{vec3 fur=${col('#8a573a')},dark=${col('#4c2f27')},tan_=${col('#d9a472')},ink=${col('#1a1216')};wet=.80;rim=.50;ao=.78+.22*smoothstep(-.8,.3,M.y);y-=.044*smoothstep(.50,.76,z);z+=.010*smoothstep(.5,.8,z);
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0300,${col('#4a2c1c')},${col('#2b1a18')});wet=1.;rim=0.;}
 else if(part>7.5){a=mix(${col('#f4e4cc')},tan_,S.y);wet=.2;}
 else{float g=lfN(vec2(z*8.,y*13.+P.x*11.)),f=lfN(vec2(z*34.,y*96.+P.x*84.));a=mix(fur,dark,smoothstep(.0,.15,y)*.72);a=mix(a,tan_,smoothstep(.0,-.13,y)*.78);a*=.86+.18*g+.16*f;
  if(part<.5){float mz=smoothstep(.845,.885,z);a=mix(a,tan_*1.04,mz*.82*smoothstep(.075,.05,y));a=mix(a,tan_,smoothstep(.052,.034,length(vec2(z-.803,y-.074)))*step(.03,x)*.45);
   float no=smoothstep(.924,.930,z+.22*(y-.022));a=mix(a,ink,no);float q=.935-z,my=.006-.18*q+1.5*q*q;a=mix(a,ink,lfLine(y,my,.0030)*smoothstep(.115,.100,q)*step(.004,q)*.95);
   a=mix(a,ink,lfDot(vec2(z,y)*78.,.17,.4)*smoothstep(.835,.862,z)*smoothstep(.918,.905,z)*smoothstep(.030,.018,y)*step(.018,x)*.75);}
  else if(part>6.5){a=mix(fur,dark,.4);}
  else{a=mix(dark,ink,.35+.35*S.w);float r=abs(fract(S.z*4.6)-.5)*2.;a=mix(a,fur,.22*smoothstep(.6,1.,r));a=mix(a,fur,smoothstep(.22,.0,S.w)*.8);}
 }}
`;
/** What their bodies can do (body.ts). The orca is seven tonnes: everything it does takes its time; the manatee has never been in a hurry; the sea lion is all hips. */
const ORCA_SWIMS:Swims={cruise:1.75,push:2.4,brake:1.5,turn:.8,quick:1.7,climb:.5,nod:.42,lean:.8,most:.6,slip:.06,hold:1.5,bend:1.7,bent:1.2,bow:0,beat:7},COW_SWIMS:Swims={cruise:.6,push:1.2,brake:1,turn:.75,quick:1.8,climb:.5,nod:.5,lean:.45,most:.35,slip:.10,hold:1.4,bend:1.6,bent:1.1,bow:.3,beat:5},SEAL_SWIMS:Swims={cruise:2.2,push:5,brake:3,turn:1.7,quick:3,climb:.75,nod:1.15,lean:.40,most:.85,slip:.08,hold:2.1,bend:.62,bent:1.15,bow:0,beat:12};
/** A breath: up at a slant, over at the bright line, down again, all in one bow. up: 0 no, 1 on its way, 2 going down. How high it comes, how long until the next (s, and so much more by chance), where its nose is, how far down it goes at least (m). */
type Breath={top:number;again:number;more:number;nose:number;down:number};
const breathe=(c:{air:number;up:number},m:{x:number;y:number;z:number;yaw:number},b:Breath)=>{if(c.up===0&&c.air<0)c.up=1;else if(c.up===1&&(m.y>b.top||c.air<-26)){if(m.y>b.top-.4)SEA.bubbles?.(m.x+Math.sin(m.yaw)*b.nose,m.y+.2,m.z+Math.cos(m.yaw)*b.nose,4);c.up=2;c.air=b.again+b.more*hash(m.x+m.z);}else if(c.up===2&&m.y<b.down)c.up=0;};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'great',pose:POSE,paint:PAINT,head:HEAD,uniforms:{uSkin:{value:skin}},step:.007,side:2});
/** The orca and its calf: a wide calm round in deep open water; once it has seen you it rolls over beside you, white side up. Whales' rules: twenty metres off the Current, never near a beach (castThird.ts). */
export function createOrca(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[2,2,1][tier],at=o.at??[0,-8,0],size=o.scale??2.6,floor=o.floor??(()=>-1e3),seed=o.seed??1,turn=hash(seed*1.9)<.5?1:-1;
 const h=herd({name:'orca',built:once('orca',orcaModel),material:look(o,0),n,U:o.U,floor:o.floor,tier,r:1.15*size,from:15,to:22,swim:{...ORCA_SWIMS,sizes:Array.from({length:n},(_,i)=>i?.56:1),span:1.4,rocks:o.rocks,wide:1.15*size}}),P=h.P;
 const K:Round={R:o.range??17,speed:1.75,turn,size,low:.62*size,top:1.3,keep:5.4,see:21,rate:.40,lean:.6,wide:1.15*size,ahead:5,over:.55,sway:1.3};
 const all=Array.from({length:n},(_,i)=>({...cruiser(at,K.R,i,hash(seed)*6.283-turn*i*.16,seed+i*2.3,K.low,floor,turn),/* how far it has rolled over, 0..1 (its `roll` is the lean of go()) */over:0,rest:2+i*.9,big:i?.56:1}));/* it begins at her side, not in her wake */for(let i=1;i<n;i++){const m=all[0],c=all[i],a=m.yaw;c.x=m.x-Math.cos(a)*2.3*turn-Math.sin(a)*1.2;c.z=m.z+Math.sin(a)*2.3*turn-Math.cos(a)*1.2;c.yaw=a;}let heard=-9;const /** They breathe together. */lung={air:18+hash(seed*2.7)*20,up:0},air:Breath={top:-.75,again:44,more:24,nose:.62*size,down:Math.min(-3,at[1]+1)},AT:V3=[at[0],at[1],at[2]];
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;for(const c of all)if(c.over<=0)c.rest=Math.min(c.rest,.2+c.i*.7);},update(t,dt,p){NOW[0]=t;NOW[1]=dt;AT[0]=at[0];AT[1]=at[1];AT[2]=at[2];
  if(dt>0){lung.air-=dt;breathe(lung,all[0],air);K.top=lung.up===1?.45:1.3;if(lung.up===1){AT[1]=.4;all[0].pitch+=(.55-all[0].pitch)*(1-Math.exp(-dt*.5));}}
  for(let i=0;i<all.length;i++){const c=all[i];
   // the calf keeps to its mother's side as calves do, beside her back fin and before her flukes (beside her tail they swept over it at every turn), on the inside of her round: the shorter way, and her body is free for whoever comes
   if(i){const m=all[0],a=m.yaw,X=m.x-Math.cos(a)*2.3*turn-Math.sin(a)*1.2,Z=m.z+Math.sin(a)*2.3*turn-Math.cos(a)*1.2,e=(X-c.x)*Math.sin(a)+(Z-c.z)*Math.cos(a);TO[0]=X+Math.sin(a)*5;TO[1]=Math.min(-1.1,m.y+.25);TO[2]=Z+Math.cos(a)*5;TO[3]=K.speed*Math.max(.45,1+.35*Math.min(e,2));TO[4]=.9;TO[5]=.5;TO[6]=dt;go(c);yieldTo(c,p,2.2,dt);if(!h.busy(i)&&!h.busy(0))abreast(c,m,.42*size,.8*size,dt,1);bank(o,c);ashore(c,dt);sound(c,floor,3);if(c.y<c.fy+.9)c.y+=(c.fy+.9-c.y)*(1-Math.exp(-dt*4));if(c.y>-.9)c.y=-.9;c.d=all[0].d;c.look+=(m.look*.6-c.look)*(1-Math.exp(-dt));}
   else cruise(c,K,o,AT,p,floor);
   const hit=h.hit[i];if(h.news[i]){/* it answers with a slow turn right round */h.news[i]=0;if(c.over<=0)c.over=.03;}
   if(c.over>0){c.over+=dt/(hit>0?2.4:3.4);if(c.over>=1){c.over=0;c.rest=15+hash(t+c.s)*10;}}else if((c.rest-=dt)<0&&(c.d<11||t-heard<6))c.over=.001;
   const r=c.over,go_=r>0?r*r*(3-2*r):0;c.amp+=((.72+.22*Math.sin(t*.21+c.s))*(r>0?.55:1)+.4*hit-c.amp)*(1-Math.exp(-dt*(1.5+6*hit)));c.q=(c.q+dt*((i?2.7:1.95)+2.6*hit))%12.56637061436;
   P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=0;P[4]=c.yaw;P[5]=go_*6.28318530718*turn;P[6]=size*c.big;h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=hash(c.s);h.iB[j+2]=Math.max(hit,r>0?Math.sin(r*3.14159):0);h.iB[j+3]=c.nod;}
  h.show();}};}
/** The manatee: head down in the grass, chewing; now and then up for air. Come near and it lifts its head, and after a while it lies on its back. */
export function createManatee(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-4,0],R=o.range??4.5,size=o.scale??1.42,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'manatee',built:once('manatee',manateeModel),material:look(o,1),n,U:o.U,floor:o.floor,tier,r:1.15*size,from:10,to:16,swim:{...COW_SWIMS,rocks:o.rocks,wide:.62*size,low:.2*size}}),P=h.P,wide=.62*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*2)*6.283;return {m:wake(mover(at[0]+Math.cos(a)*R*.6,at[1],at[2]+Math.sin(a)*R*.6,a),floor,.5*size),tx:at[0],tz:at[2],left:4+hash(seed+i)*5,mood:0,q:i*2,amp:.6,eat:0,look:0,lie:0,flip:0,rest:6,air:22+hash(seed+i*3)*14,up:0,s:seed+i*3.1};});let heard=-9;const air:Breath={top:-.62,again:34,more:18,nose:.9*size,down:-1.6};
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;for(const c of all){c.rest=Math.min(c.rest,1.2);c.mood=0;c.left=4;}},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz),near=1-ease(3.4,7,d),hit=h.hit[i];sound(m,floor,.8);if(h.news[i]){/* up comes its head: who was that? */h.news[i]=0;c.mood=0;c.left=3.5;}
   // 0 on its way to the next patch, 1 head down in the grass
   c.left-=dt;if(dt>0){c.air-=dt;air.down=Math.max(-1.6,m.fy+1.2*size);breathe(c,m,air);}const up=c.up===1;if(c.left<0){if(c.mood===0){c.mood=1;c.left=9+hash(t+c.s)*7;}else{c.mood=0;c.left=7;const a=hash(t*1.7+c.s)*6.283,r=R*Math.sqrt(hash(t*2.3+c.s));c.tx=at[0]+Math.cos(a)*r;c.tz=at[2]+Math.sin(a)*r;}}
   const called=t-heard<9,eat=c.mood===1&&!up&&near<.75&&!called&&c.lie<=0;c.eat+=((eat?1:0)-c.eat)*(1-Math.exp(-dt*(1.2+10*hit)));let tx=c.tx,tz=c.tz,v=.55;if(called&&d>3.6){tx=p.x;tz=p.z;v=1.1;}else if(len(tx-m.x,tz-m.z)<1.3){if(c.mood===0)c.left=Math.min(c.left,.1);v=.06;}
   if(up){/* on along its way, up at a slant */tx=m.x+Math.sin(m.yaw)*3;tz=m.z+Math.cos(m.yaw)*3;v=.85;}if(c.lie>0)v=.05;const low=m.fy+(.40-.03*c.eat)*size,ty=up?-.4:Math.min(-.55,Math.max(low+.04,m.fy+(eat?.42:.80)*size+near*.3));bank(o,m);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*14;tz+=BANK.z*wet*wet*14;}
   TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=eat?.05:v;TO[4]=.45;TO[5]=.25;TO[6]=dt;go(m);if(eat||c.lie>0||v<.1)m.y+=clamp(ty-m.y,-.35*dt,.35*dt);yieldTo(m,p,1.9,dt);ashore(m,dt);past(m,o.rocks,wide,dt);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*3));if(m.y<m.fy+.2*size)m.y=m.fy+.2*size;if(m.y>-.5)m.y=-.5;
   // on its back: once you have been beside it a little
   if(c.lie>0){c.lie+=dt/7.5;if(c.lie>=1){c.lie=0;c.rest=16+hash(t+c.s)*10;}}else if(near>.5&&!up&&(c.rest-=dt)<0)c.lie=.001;const k=c.lie,over=k>0?ease(0,.28,k)-ease(.72,1,k):0;
   c.look+=(clamp(wrap(Math.atan2(dx,dz)-m.yaw),-.8,.8)*near*(1-c.eat)*(1+.5*hit)-c.look)*(1-Math.exp(-dt*(1.6+8*hit)));c.amp+=((eat||c.lie>0?.22:.45+m.speed*.75)-c.amp)*(1-Math.exp(-dt));c.q=(c.q+dt*(1.1+m.speed*1.7))%12.56637061436;
   P[0]=m.x;P[1]=m.y;P[2]=m.z;P[3]=-.42*c.eat+.03*Math.sin(t*.6+c.s);P[4]=m.yaw;P[5]=over*3.14159-/* and it leans over to you */.42*hit*Math.sign(h.blow[i*ROW+8]);P[6]=size*(1-.22*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=hash(c.s);h.iB[j+2]=up&&m.y>-1.1?1:Math.max(hit,over>.5?.7:0);h.iB[j+3]=Math.max(c.eat,over*.75);}
  h.show();}};}
/** The sea lion: a playmate. Far off it loops about its bay and goes up for air; near you it goes round you, over and under, and rolls as it goes. */
export function createSeaLion(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-4,0],R=o.range??8,size=o.scale??1.05,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'sea-lion',built:once('sea-lion',seaLionModel),material:look(o,2),n,U:o.U,floor:o.floor,tier,r:1.0*size,from:9,to:14,swim:{...SEAL_SWIMS,rocks:o.rocks,wide:.7}}),P=h.P;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*2)*6.283;return {m:wake(mover(at[0]+Math.cos(a)*R,at[1],at[2]+Math.sin(a)*R*.8,-a),floor,.6),a,w:hash(seed+i)<.5?1:-1,q:i*2,amp:.8,look:0,nod:0,roll:0,spin:0,rest:3+i,air:16+hash(seed+i*3)*12,up:0,glad:0,s:seed+i*3.3};});let heard=-9;const air:Breath={top:-.45,again:24,more:16,nose:.8*size,down:-1.4};
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;for(const c of all)c.rest=Math.min(c.rest,.3);},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz),hx=p.x-at[0],hz=p.z-at[2],hit=h.hit[i],play=(1-ease(9,15,d))*(1-ease(R+8,R+14,len(hx,hz)));if(h.news[i]){/* right round it turns (kit.ts), then it plays on */h.news[i]=0;c.rest=Math.max(c.rest,3);}sound(m,floor,1.6);
   if(dt>0){if(play<.3||c.air>4)c.air-=dt;breathe(c,m,air);}const up=c.up===1;c.a+=dt*c.w*(play>.3?.95:1.9/R);
   // round you: a ring that tips over and back, so it comes by before you, over you and below you
   const e=c.a,r=2.9+.5*Math.sin(t*.37+c.s),X=p.x+Math.cos(e)*r,Z=p.z+Math.sin(e)*r,Y=p.y+.15+.55*Math.sin(e*1.0+t*.21+c.s),x=at[0]+Math.cos(e+c.w*.5)*R,z=at[2]+Math.sin(e+c.w*.5)*R*.8,y=at[1]+.9*Math.sin(t*.31+c.s);let tx=x+(X-x)*play,tz=z+(Z-z)*play,ty=y+(Y-y)*play;
   if(play>.3){/* always a little ahead of itself on the ring */const g=Math.atan2(m.z-p.z,m.x-p.x)+c.w*.85;tx=p.x+Math.cos(g)*r;tz=p.z+Math.sin(g)*r;c.a=g;}
   bank(o,m);const wet=BANK.wet;if(wet>0){tx+=BANK.x*wet*wet*16;tz+=BANK.z*wet*wet*16;}if(c.up){/* up at a slant and over, or down again */tx=m.x+Math.sin(m.yaw)*3;tz=m.z+Math.cos(m.yaw)*3;ty=up?m.y+Math.min(2,(.1-m.y)*1.6):m.y-1.8;}const low=m.fy+.5;ty=Math.min(-.2,Math.max(ty,low+.15));TO[0]=tx;TO[1]=ty;TO[2]=tz;TO[3]=play>.3?3.0+.7*Math.sin(t*.8+c.s):1.9;TO[4]=play>.3?2.3:1.1;TO[5]=.42;TO[6]=dt;go(m);yieldTo(m,p,1.7,dt);ashore(m,dt);past(m,o.rocks,.7,dt*2.5);if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*5));if(m.y<m.fy+.25)m.y=m.fy+.25;if(m.y>-.28)m.y=-.28;
   if(c.spin>0){c.spin+=dt/1.9;/* (a whole turn in less looked like a drill) */if(c.spin>=1){c.spin=0;c.rest=(play>.3?3.2:9)+hash(t+c.s)*4;}}else if((c.rest-=dt)<0)c.spin=.001;const k=c.spin,over=k>0?k*k*(3-2*k)*6.28318530718*c.w:0,see=1-ease(5,10,d),f=1-Math.exp(-dt*4);
   c.look+=(clamp(wrap(Math.atan2(dx,dz)-m.yaw),-1,1)*see-c.look)*f;c.nod+=(clamp(dy/Math.max(d,.6),-.6,.6)*see-c.nod)*f;c.amp+=((.55+m.speed*.16+.5*hit)-c.amp)*(1-Math.exp(-dt*(2+8*hit)));c.q=(c.q+dt*(1.9+m.speed*.85+6*hit))%6.28318530718;
   P[0]=m.x;P[1]=m.y;P[2]=m.z;P[3]=0;P[4]=m.yaw;P[5]=over;P[6]=size*(1-.12*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=c.look;h.iA[j+3]=hash(c.s);h.iB[j+2]=k>0||hit>.05?1:c.up&&m.y>-1?1:t-heard<2?.8:0;h.iB[j+3]=c.nod;}
  h.show();}};}
