/** Four that take their time, one program: the grouper that comes up like a curious dog and yawns, the boxfish that turns on the spot, the trumpetfish that hangs like a stick,
 *  and a pair of leafy sea dragons that sway like weed.
 *  Football idea, grouper: the keeper; big, calm, always where the play comes to. Boxfish: turn on the ball in the tightest space. Trumpetfish: hide your run, stand still among the others, then go.
 *  Sea dragons: mirror your partner; whoever moves with the other never loses them. */
import type {Swims} from './body';
import {apart,ball,both,build,col,ease,hash,herd,leaf,lifeMaterial,loft,once,tube,type Life,type LifeOptions,type Patch,type V3} from './kit';
import {bubbles,edge,flip,idler,limb,NOW,RISE,stay,type Stay} from './parts';
const v3=(...l:number[][])=>l as V3[];
const sides=(part:number,A:V3[],B:V3[],nu:number,nv:number,far=false):Patch[]=>[leaf(part,A,B,nu,nv,1,far),leaf(part,flip(A),flip(B),nu,nv,1,far)];
/** An arc of a round fin in the plane x = 0: middle (y, z), reach up, reach back, from one angle to the other. */
const arc=(n:number,y:number,z:number,h:number,l:number,a:number,b:number,x=0):V3[]=>edge(n,u=>{const k=a+(b-a)*u;return [x,y+Math.sin(k)*h,z-Math.cos(k)*l];});
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const GROUPER=[[.556,.058,.020,.032,1,-.040],[.552,.084,.044,.066,1,-.042],[.515,.110,.078,.096,1,-.034],[.445,.126,.112,.120,1,-.020],[.340,.146,.150,.150,1,-.006],[.200,.160,.182,.178,1,0],[.030,.156,.192,.186,1,0],[-.140,.132,.172,.164,1,0],[-.290,.096,.130,.124,1,0],[-.410,.058,.088,.084,1,0],[-.500,.030,.066,.064,1,0],[-.545,.008,.058,.058,1,0]] as const;
const GULP=[[.556,.058,.020,.032,1,-.040],[.546,.050,.003,.004,1,-.040],[.470,.056,.004,.006,1,-.040],[.380,.040,.004,.006,1,-.034],[.330,.003,.001,.001,1,-.030]] as const;
const BOX=[[.288,.002,.002,.002,1,-.030],[.300,.013,.011,.011,1,-.030],[.299,.034,.029,.029,1,-.030],[.284,.043,.037,.037,1,-.030],[.262,.041,.037,.037,.95,-.028],[.234,.078,.078,.074,.64,-.012],[.198,.122,.132,.120,.46,0],[.120,.146,.158,.146,.40,0],[-.040,.152,.164,.152,.40,0],[-.160,.138,.148,.136,.44,0],[-.216,.082,.088,.082,.58,0],[-.246,.036,.040,.038,.85,0],[-.310,.022,.029,.029,1,0],[-.332,.004,.022,.022,1,0]] as const;
const STICK=[[.706,.003,.013,.013,1,0],[.700,.021,.031,.034,1,0],[.682,.020,.029,.031,1,0],[.640,.015,.022,.024,1,0],[.540,.015,.022,.023,1,0],[.440,.022,.029,.031,1,0],[.350,.038,.049,.048,1,0],[.250,.045,.057,.055,1,0],[.080,.050,.062,.062,1,0],[-.160,.050,.064,.064,1,0],[-.340,.041,.055,.055,1,0],[-.460,.025,.036,.036,1,0],[-.540,.013,.022,.022,1,0],[-.562,.003,.017,.017,1,0]] as const;
export function grouperModel(){const n=GROUPER.length-1,lip=(z:number)=>ease(.36,.55,z),/* the lower lip goes further than the upper */chin=(p:V3,co:number)=>{if(co<0)p[2]+=.030*ease(.40,.55,p[2])*-co;},spikes=(k:number)=>edge(k,(u,i)=>{const z=.215-.44*u;return [0,.178-.10*Math.max(0,u-.45)+(.050+.060*Math.sin(Math.min(1,u*1.3)*2.4))*(i%2?.62:1),z-.055];});
 return build([loft(0,GROUPER,[0,1,1.6,2.3,3,3.8,4.6,5.5,6.4,7.3,8,9,n],18,[0,2,4,6,8,10,n],7,{flex:lip,shape:chin}),loft(1,GULP,[0,1,2,3,4],18,undefined,0,{flex:lip,shape:chin,to:[0,-.04,.5]}),
 leaf(3,edge(12,u=>[0,.168-.10*Math.max(0,u-.45),.215-.44*u]),spikes(12),12,1,1,true),leaf(3,v3([0,.118,-.235],[0,.086,-.330],[0,.060,-.415]),v3([0,.196,-.290],[0,.205,-.400],[0,.122,-.486]),6,2,1,true),leaf(3,v3([0,-.128,-.200],[0,-.090,-.310],[0,-.060,-.405]),v3([0,-.206,-.290],[0,-.206,-.385],[0,-.120,-.476]),6,2,1,true),
 leaf(5,edge(9,u=>[0,.056-.112*u,-.520]),arc(9,0,-.560,.172,.200,1.32,-1.32),9,2,1,true),
 ...sides(4,edge(7,u=>[.136-.012*u,-.020-.080*u,.215-.020*u]),edge(7,u=>[.215+.045*Math.sin(u*3.1),.050-.230*u,.120-.085*Math.sin(u*3.1)]),7,2,true),
 ...sides(6,v3([.050,-.165,.190],[.050,-.172,.130]),v3([.085,-.250,.110],[.070,-.236,.055]),3,1),
 ...both(s=>ball(2,[.112*s,.066,.395],[.030,.040,.040],6,12,0,[.106*s,.066,.385]))]);}
export function boxfishModel(){const n=BOX.length-1;return build([loft(0,BOX,[0,1,2,3,4,4.6,5.2,6,7,8,9,9.6,10.4,11,12,n],20,[0,4,6,8,9,n],9),
 ...sides(4,edge(5,u=>[.146,.022-.070*u,.080]),edge(5,u=>[.225+.030*Math.sin(u*3.1),.070-.150*u,.030-.030*Math.sin(u*3.1)]),5,1,true),
 leaf(3,v3([0,.150,-.125],[0,.092,-.200]),v3([0,.226,-.215],[0,.156,-.268]),4,1),leaf(3,v3([0,-.138,-.130],[0,-.086,-.200]),v3([0,-.212,-.215],[0,-.146,-.266]),4,1),
 leaf(5,edge(6,u=>[0,.028-.056*u,-.318]),arc(6,0,-.332,.105,.132,1.15,-1.15),6,1,1,true),...both(s=>ball(2,[.128*s,.052,.158],[.028,.044,.044],6,12,0,[.120*s,.052,.15])),...bubbles(9,[0,-.030,.325],.016,8)]);}
export function trumpetfishModel(){const n=STICK.length-1;return build([loft(0,STICK,[0,1,2,3,4,5,5.6,6.3,7,8,9,10,11,12,n],12,[0,2,4,6,8,10,n],5),
 leaf(3,edge(6,u=>[0,.046-.026*u,-.330-.125*u]),edge(6,u=>[0,.052+.105*Math.sin(.35+u*2.5),-.385-.110*u]),6,1,1,true),leaf(3,edge(6,u=>[0,-.046+.026*u,-.330-.125*u]),edge(6,u=>[0,-.052-.105*Math.sin(.35+u*2.5),-.385-.110*u]),6,1,1,true),
 leaf(5,edge(6,u=>[0,.018-.036*u,-.548]),arc(6,0,-.560,.082,.122,1.2,-1.2),6,1,1,true),...sides(4,v3([.036,.014,.232],[.036,-.022,.226]),v3([.098,.040,.182],[.110,.000,.172],[.096,-.036,.184]),4,1),
 // the little free spines of its back
 ...[0,1,2,3,4,5,6].map(i=>leaf(6,v3([0,.050,.090-.055*i],[0,.050,.068-.055*i]),v3([0,.086,.066-.055*i],[0,.078,.052-.055*i]),1,1)),
 // a barbel under the chin
 limb(6,v3([0,-.022,.690],[0,-.050,.684],[0,-.078,.664]),[[.004,.004],[.004,.004],[.002,.002]],3,4),...both(s=>ball(2,[.036*s,.016,.338],[.012,.0275,.0275],6,12,0,[.034*s,.016,.33]))]);}
/** One leaf of its dress: a stalk that bends, wider and narrower by turns like a cut leaf; `to` = where it ends, `w` = how wide, `e` = the way its flat lies. */
const frond=(at:V3,mid:V3,to:V3,w:number,e:V3,id:number):Patch=>{const W=[.10,.16,.80,.42,1,.46,.74,.05],P=[at,mid,to],line=(s:number)=>edge(7,(u,i)=>{const q=bez(P,u);return [0,1,2].map(k=>q[k]+e[k]*w*W[i]*s) as V3;});return {...leaf(7,line(1),line(-1),7,2,1,false),fu:[0,.55,1],fv:[0,1],to:undefined,skin:(u,v)=>[u+Math.floor(id)*2,v,u]};};
const bez=(P:V3[],u:number):V3=>[0,1,2].map(k=>P[0][k]*(1-u)*(1-u)+2*P[1][k]*u*(1-u)+P[2][k]*u*u) as V3;
const DRAGON=[[.010,.560,.004,.004],[.012,.552,.018,.019],[.018,.520,.015,.017],[.036,.430,.011,.013],[.058,.340,.016,.020],[.084,.272,.040,.049],[.084,.222,.040,.049],[.044,.172,.027,.032],[.018,.122,.032,.038],[.036,.050,.054,.066],[.066,-.030,.062,.076],[.060,-.115,.050,.061],[.022,-.195,.033,.039],[-.028,-.275,.024,.027],[-.066,-.365,.018,.019],[-.080,-.455,.013,.014],[-.062,-.535,.008,.008],[-.022,-.585,.003,.003]] as const;
export function seaDragonModel(){const n=DRAGON.length-1,p:Patch[]=[tube(0,DRAGON,[0,1,2,3,4,4.6,5.3,6,6.7,7.4,8.2,9,10,11,12,13,14,15,16,n],10,[0,2,4,5.5,7,10,12,14,16,n],5),...both(s=>ball(2,[.036*s,.092,.268],[.012,.0215,.0215],5,10,0,[.034*s,.09,.265]))];let id=0;
 const one=(at:V3,mid:V3,to:V3,w:number,e:V3)=>p.push(frond(at,mid,to,w,e,id++));
 // crown, cheeks, back, belly, tail
 one([0,.128,.250],[0,.205,.262],[0,.285,.205],.046,[0,.35,.94]);
 for(const s of [1,-1]){one([.022*s,.040,.250],[.055*s,-.030,.262],[.085*s,-.100,.215],.036,[.2*s,.3,.93]);one([.020*s,.090,.150],[.085*s,.155,.150],[.150*s,.225,.085],.042,[-.3*s,.4,.86]);one([.040*s,.120,.000],[.120*s,.215,-.010],[.180*s,.320,-.095],.056,[-.3*s,.35,.89]);one([.042*s,-.005,.010],[.120*s,-.090,.010],[.180*s,-.195,-.070],.056,[.3*s,.35,.89]);one([.018*s,.020,-.235],[.080*s,.090,-.260],[.130*s,.170,-.345],.044,[-.3*s,.45,.84]);}
 one([0,.140,-.060],[0,.250,-.080],[0,.350,-.180],.058,[0,.35,.94]);one([0,-.032,-.020],[0,-.130,-.030],[0,-.245,-.110],.056,[0,-.35,.94]);one([0,.060,-.190],[0,.140,-.215],[0,.215,-.310],.046,[0,.45,.89]);one([0,-.050,-.300],[0,-.120,-.325],[0,-.190,-.405],.044,[0,-.45,.89]);one([0,-.052,-.385],[0,.030,-.420],[0,.095,-.505],.042,[0,.5,.86]);one([0,-.020,-.585],[0,.020,-.630],[0,.085,-.665],.036,[0,.6,.8]);
 p.push(leaf(3,v3([0,.108,-.095],[0,.060,-.180]),v3([0,.158,-.140],[0,.112,-.225]),5,1),...sides(4,v3([.030,.070,.190],[.030,.040,.180]),v3([.072,.096,.160],[.076,.050,.150]),3,1));return build(p);}
/** The sea dragon's leaves have a faint light of their own (`add`): at night it stood unseen in the kelp. iA: beat, how hard, turn of the head, own number. iB: bend of the body in a turn, the act (mouth open, bubbles), shade, nod. uSkin: 0 grouper, 1 boxfish, 2 trumpetfish, 3 sea dragon. */
const POSE=/* glsl */`${RISE}
vec3 pose(vec3 p,vec4 s){float A=iA.y,sx=sign(p.x),w=iA.w*21.;
 if(s.x>8.5)return rise(p,s,iB.y,.8);
 if(uSkin<.5){float t=max(0.,.06-p.z),q=iA.x+p.z*3.2;
  if(s.x<1.5){float f=cos(3.14159*s.y/max(s.y+s.z,.0001)),o=iB.y*s.w+.05*s.w*(.5+.5*sin(uTime*1.7+w));p.y+=o*(f>0.?.052*f:.128*f);p.x*=1.+o*.34;p.z+=o*(.034-.03*abs(f));}
  if(s.x>3.5&&s.x<4.5){float k=s.w,f=sin(uTime*2.3+w-s.y*1.6);p.x+=sx*k*(.020+.045*f);p.z+=k*.040*f;}
  else if(s.x>5.5&&s.x<6.5)p.x+=s.w*.02*sin(uTime*1.7+w);
  else if(s.x>2.5&&s.x<3.5)p.x+=s.w*.014*sin(uTime*2.6+p.z*14.+w);
  p.x+=A*(.010*sin(q)+.34*t*t*sin(q));if(s.x>4.5&&s.x<5.5)p.x+=A*.075*s.w*sin(q-1.);
  p.x+=iB.x*.26*t*t;float h=max(0.,p.z-.14);p.x+=iA.z*h*h*.50;p.y+=iB.w*h*h*.45;
 }else if(uSkin<1.5){float f=sin(uTime*17.+w+s.y*3.);if(s.x>3.5&&s.x<4.5){p.z+=s.w*.040*f;p.x-=sx*s.w*.018*(1.+f);}else if(s.x>2.5&&s.x<3.5)p.x+=s.w*.045*sin(uTime*15.+w+step(0.,p.y)*1.5);
  float t=max(0.,-.20-p.z);p.x+=A*(t*.60*sin(iA.x)+(s.x>4.5&&s.x<5.5?s.w*.05*sin(iA.x-.8):0.))+iB.x*t*.55;p.y+=.006*sin(uTime*1.4+w);
 }else if(uSkin<2.5){float t=max(0.,.20-p.z),f=sin(uTime*11.+w+p.z*26.);if(s.x>2.5&&s.x<3.5)p.x+=s.w*.022*f;else if(s.x>3.5&&s.x<4.5){p.z+=s.w*.020*sin(uTime*9.+w);p.x-=sx*s.w*.012*sin(uTime*9.+w);}
  p.x+=A*.11*t*t*sin(iA.x+p.z*3.)+iB.x*.10*t*t;if(s.x>4.5&&s.x<5.5)p.x+=A*.03*s.w*sin(iA.x-1.8);p.x+=.010*sin(uTime*.9+w)*p.z;
 }else{if(s.x>6.5){float k=s.w*s.w,o=floor(s.y*.5)*1.7,f=uTime*1.25+w;p.x+=k*(.052*sin(f+o)+.020*sin(uTime*2.9+o*2.));p.z+=k*.040*sin(f*.83+o+1.);p.y+=k*.026*sin(f*.7+o*1.3);p+=k*vec3(-iB.x*.10,.0,.0);}
  else if(s.x>2.5&&s.x<4.5){float f=sin(uTime*21.+w+s.y*7.);if(s.x<3.5)p.x+=s.w*.018*f;else p.z+=s.w*.014*f;}
  float t=max(0.,-.05-p.z),h=max(0.,p.z-.14);p.y+=.12*t*t*sin(uTime*.8+w)+t*t*iB.y*.55;p.x+=.13*t*t*sin(uTime*.7+w+1.)+iB.x*.30*t*t;p.x+=iA.z*h*h*.95;p.y+=(iB.w*.8-iB.y*.75+.05*sin(uTime*.9+w))*h*h;}
 return p;}`;
const PAINT=/* glsl */`
float z=P.z,y=P.y,sx=sign(P.x);wet=.55;rim=.40;
if(part>8.5){float e=max(dot(n,V),0.);a=vec3(.30,.55,.62);add=mix(uUp*1.5+.25,uAhead*.6,smoothstep(.15,.65,e))*.85+vec3(.8)*smoothstep(.86,.95,dot(n,normalize(uSunDir+V)));wet=1.;rim=.9;}
else if(uSkin<.5){vec3 tan_=${col('#cb9f62')},bro=${col('#46291a')},bel=${col('#f0d9b0')},ink=${col('#241510')},lip=${col('#c98f6a')};
 float g=lfN(vec2(z*9.,y*10.+sx*3.)),f=lfN(vec2(z*42.,y*46.)),dk=vB.z;
 if(part>.5&&part<1.5){a=mix(${col('#c4534f')},${col('#3a0d18')},smoothstep(.52,.38,z));a=mix(a,ink,smoothstep(.553,.548,z)*smoothstep(.535,.545,z));a=mix(a,lip,smoothstep(.548,.554,z));wet=.8;}
 else if(part>1.5&&part<2.5){a=lfEye(S.yz,.0390,${col('#e8b04a')},bro);wet=1.;rim=0.;}
 else{vec2 q=part<.5?vec2(z*7.6+sx*2.,y*7.8)+.45*(vec2(lfN(vec2(z*8.,y*8.)),lfN(vec2(z*8.+4.,y*8.+9.)))-.5):vec2(z*7.,y*7.+3.);vec3 c=lfCell(q);float bl=smoothstep(.50,.40,c.z+.16*lfN(q*3.))*step(.16,c.y),sm=lfDot(vec2(z,y)*vec2(24.,24.)+sx*2.,.16,.5)*(1.-bl);
  a=mix(bel,tan_,smoothstep(-.17,-.02,y));a=mix(a,mix(tan_,bro,.45),smoothstep(.06,.19,y)*.6);if(part>2.5)a=mix(tan_,bro,.25+.2*S.z);
  a=mix(a,bro,bl*.90*smoothstep(-.19,-.08,y));a=mix(a,bro,sm*.5*smoothstep(-.15,-.04,y));a=mix(a,mix(bro,tan_,.18+.35*bl),dk*.55);a*=.86+.20*g+.10*f;
  if(part<.5){vec2 d=vec2(z-.395,y-.066);float r=length(d),an=atan(d.y,d.x);a=mix(a,bro,smoothstep(.80,.96,cos(an*7.+.4))*smoothstep(.040,.046,r)*smoothstep(.115,.075,r)*.8);
   float lp=smoothstep(.500,.528,z);a=mix(a,lip,lp*.75);float my=-.040+.30*max(0.,.50-z)*max(0.,.50-z)*8.;a=mix(a,ink,lfLine(y,my,.0050)*smoothstep(.405,.425,z)*smoothstep(.535,.50,z)*.9*step(.02,abs(P.x)));
   float ge=z-.205+.55*y*y*3.;a=mix(a,ink,smoothstep(.0075,.003,abs(ge))*smoothstep(.145,.115,abs(y+.01))*.60);a=mix(a,a*1.25,smoothstep(.020,.008,abs(ge-.011))*smoothstep(.145,.115,abs(y+.01))*.5);}
  else{float rr=abs(fract(S.y*(part<3.5?12.:part<5.5?13.:9.))-.5)*2.;a*=.80+.34*smoothstep(.2,.9,rr);if(part>3.5)a=mix(a,bel,smoothstep(.86,.96,S.z)*.7);else a=mix(a,ink,smoothstep(.80,.98,S.z)*.45);}
 }
}else if(uSkin<1.5){vec3 sun=${col('#ffc800')},pale=${col('#ffe98a')},wh=${col('#f3fbff')},ink=${col('#15131a')},gr=${col('#e58f00')};wet=.45;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0435,${col('#5cc4d8')},sun);wet=1.;rim=0.;}
 else if(part<.5){a=mix(sun,gr,smoothstep(.09,.16,y)*.35);a=mix(a,pale,smoothstep(-.07,-.15,y)*.8);float e=max(abs(M.x),abs(M.y));a=mix(a,pale,smoothstep(.90,.72,e)*.5*step(-.2,z)*step(z,.2));a*=.95+.10*lfN(vec2(z,y)*60.+P.x*30.);
  vec2 q=(abs(M.x)>abs(M.y)?vec2(z,y+sx*1.7):vec2(z,P.x+5.))*vec2(12.4,12.4);float on=smoothstep(.25,.215,z)*smoothstep(-.33,-.29,z)*(1.-smoothstep(.0,1.,abs(M.z)*1.25-.25));float so=step(.45,on);a=mix(a,wh,lfDot(q,.33*on,.45)*so*.9);a=mix(a,ink,lfDot(q,.215*on,.45)*so);
  float mo=length(vec2(P.x,y+.030)),fr=smoothstep(.22,.50,M.z)*step(z,.262);a=mix(a,gr,fr*.62*smoothstep(.135,.045,mo));a=mix(a,pale,fr*.40*smoothstep(.02,.10,y));fr*=smoothstep(.058,.072,mo);a=mix(a,wh,lfDot(vec2(P.x,y)*23.,.27,.45)*fr*.55);a=mix(a,ink,lfDot(vec2(P.x,y)*23.,.165,.45)*fr);
  float lp=smoothstep(.258,.272,z);a=mix(a,${col('#ff7a62')},lp*.9);a=mix(a,ink,smoothstep(.0165,.0125,length(vec2(P.x*.9,(y+.030)*1.1)))*step(.280,z));
  a=mix(a,gr*.8,smoothstep(.005,.002,abs(z-.098+.35*(y+.01)*(y+.01)*3.))*smoothstep(.060,.045,abs(y+.01))*step(.12,abs(P.x))*.75);
 }else{float r=abs(fract(S.y*7.)-.5)*2.;a=mix(sun,pale,.25+.5*r);a=mix(a,gr,smoothstep(.85,.97,S.z)*.6);if(part>4.5)a=mix(a,ink,lfDot(S.yz*vec2(7.,3.6),.20,.3));a+=a*uKey*.20;wet=.2;}
}else if(uSkin<2.5){vec3 sun=${col('#ffcf14')},gold=${col('#e39a00')},wh=${col('#fff6cf')},blu=${col('#7fd4e8')},ink=${col('#1a1720')};wet=.5;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0270,${col('#ff8b2b')},gold);wet=1.;rim=0.;}
 else if(part<.5){float h=max(.018,mix(.028,.063,smoothstep(.45,.24,z)));a=mix(sun,gold,smoothstep(.15,.95,y/h)*.70);a=mix(a,wh,smoothstep(-.25,-.95,y/h)*.75);a*=.93+.12*lfN(vec2(z*30.,y*60.));
  a=mix(a,blu,lfLine(y/h,.18+.10*sin(z*30.),.075)*smoothstep(.31,.27,z)*.75);a=mix(a,gold*.75,smoothstep(.72,.95,sin(z*44.+1.))*smoothstep(.30,.24,z)*.30);
  a=mix(a,${col('#ff9d86')},smoothstep(.655,.690,z)*.75);a=mix(a,ink,lfLine(y,.000,.0022)*smoothstep(.640,.660,z)*.8);a=mix(a,ink,lfDot(vec2(z,y)*vec2(26.,30.),.17,.6)*smoothstep(-.18,-.34,z)*.75);a=mix(a,gold*.6,smoothstep(.004,.0015,abs(z-.252+2.*y*y))*smoothstep(.040,.030,abs(y))*.7);
 }else{float r=abs(fract(S.y*8.)-.5)*2.;a=mix(gold,sun,.45+.55*r);if(part>2.5&&part<3.5)a=mix(a,ink,smoothstep(.30,.12,S.z)*.75);if(part>4.5&&part<5.5){a=mix(a,ink,smoothstep(.30,.24,abs(S.z-.50))*smoothstep(.34,.26,abs(abs(S.y-.5)-.24)*2.4)*.95);}if(part>5.5)a=mix(gold,ink,.25);}
}else{vec3 gold=${col('#d9b23a')},oli=${col('#7d7a22')},ora=${col('#f58a3a')},vio=${col('#7a4fd8')},wh=${col('#fff2c2')},ink=${col('#1d1a22')},ros=${col('#ff6f7d')};wet=.35;
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0210,${col('#ffd65a')},oli);wet=1.;rim=0.;}
 else if(part<.5){float t=S.y,c=S.z;a=mix(oli,gold,smoothstep(.05,.55,c));a=mix(a,ora,smoothstep(.62,1.,c)*.45);float ring=abs(fract(t*46.)-.5)*2.;a*=.84+.24*smoothstep(.15,.8,ring);
  float br=smoothstep(.72,.86,sin(t*46.*3.14159))*smoothstep(.40,.46,t)*smoothstep(.74,.66,t);a=mix(a,vio,br*.90);a=mix(a,wh,lfDot(vec2(t*62.,c*5.),.19,.4)*smoothstep(.16,.28,t)*.85);
  a=mix(a,wh,smoothstep(.022,.010,abs(t-.335))*.35);a=mix(a,ora,smoothstep(.10,.03,t)*.6);a=mix(a,ink,smoothstep(.006,.002,abs(t-.050))*step(.35,c)*.7);
 }else if(part>6.5){float u=fract(S.y*.5)*2.,c=abs(S.z-.5)*2.;a=mix(oli,gold,smoothstep(.05,.45,u));a=mix(a,ora,smoothstep(.45,.80,u));a=mix(a,ros,smoothstep(.80,1.,u)*.6);a=mix(a,wh,smoothstep(.16,.04,c)*.45*smoothstep(1.,.7,u));a=mix(a,oli*.75,smoothstep(.70,1.,c)*.55);a=mix(a,ink,lfDot(vec2(u*9.,S.z*3.),.16,.5)*.45);a+=a*uKey*.22;}
 else{a=mix(gold,wh,.5+.3*sin(S.y*40.));a+=a*uKey*.3;wet=.1;}
 if(part<1.5||part>2.5){add=a*(part>6.5?.20:.12);rim=.5;}
}`;
/** How they swim (body.ts): the grouper like a heavy dog, the other three with their fins, any way they like. */
const DOG_SWIMS:Swims={cruise:.9,push:2,brake:1.3,turn:1.2,quick:2.4,climb:.5,nod:.8,lean:.2,most:.25,slip:.15,hold:2.2,bend:1.5,bent:1.3,beat:9},BOX_SWIMS:Swims={cruise:.42,push:2,turn:11,quick:5.8,climb:.3,nod:1.4,lean:.02,most:.1,hover:.42,hold:3.2,bend:.12,bent:.8,beat:14},STALK_SWIMS:Swims={cruise:1.2,bow:.5,push:7,brake:4,turn:2.6,quick:3.6,climb:.4,nod:4,lean:.1,most:.2,hover:.3,hold:2.6,bend:.6,bent:1.2,beat:14},WEED_SWIMS:Swims={cruise:.3,push:.6,turn:1.4,quick:2.4,climb:.12,nod:1.2,lean:.12,most:.15,hover:.5,hold:2.4,bend:.8,bent:.8,beat:9};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'still',pose:POSE,paint:PAINT.replaceAll('tan_','tn'),head:'uniform float uSkin;',uniforms:{uSkin:{value:skin}},step:.006,side:2});
/** The grouper: comes over like a curious dog, stands beside you, changes its shade and has to yawn. */
export function createGrouper(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,at=o.at??[0,-5,0],size=o.scale??1.72,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'grouper',built:once('grouper',grouperModel),material:look(o,0),n:1,U:o.U,floor:o.floor,tier,r:.75*size,from:9,to:13.5,swim:{...DOG_SWIMS,rocks:o.rocks,wide:.6*size,low:.40*size}}),P=h.P,K:Stay={R:o.range??3,tall:.8,speed:.95,rate:.75,lean:.3,low:.42*size,top:.8,keep:2.3,see:12,wide:.6*size,ahead:1.6,rest:7,fond:.9},c=idler(at,K.R,seed,K.low,floor);let yawn=0,rest=2.5,shade=.2;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(yawn<=0)yawn=.001;rest=6;},update(t,dt,p){NOW[0]=t;NOW[1]=dt;stay(c,K,o,at,p,floor);const hit=h.hit[0];if(h.news[0]){/* its mouth falls open, and it goes dark */h.news[0]=0;if(yawn<=0)yawn=.03;}
  if(yawn>0){yawn+=dt/(hit>0?1.8:2.9);if(yawn>=1){yawn=0;rest=8+hash(t)*7;}}else if(c.near>.35&&(rest-=dt)<0)yawn=.001;const y=yawn>0?ease(0,.38,yawn)*(1-ease(.62,1,yawn)):0;/* (dark for as long as it sulks) */shade+=((h.busy(0)?.9:hit>0?.15+.8*hit:c.near>.5?.15+.7*(.5+.5*Math.sin(t*.55+c.s)):.15)-shade)*(1-Math.exp(-dt*(.9+9*hit)));
  c.amp+=((.30+c.speed*.65)-c.amp)*(1-Math.exp(-dt*1.6));c.q=(c.q+dt*(1.7+c.speed*2.6))%6.28318530718;
  P[0]=c.x;P[1]=c.y+.03*Math.sin(t*.8+c.s);P[2]=c.z;P[3]=y*.16;P[4]=c.yaw;P[5]=0;P[6]=size;h.place(0);h.iA[0]=c.q;h.iA[1]=c.amp;h.iA[2]=c.look*(1-y);h.iA[3]=hash(c.s);h.iB[1]=y;h.iB[2]=shade;h.iB[3]=c.nod;h.show();}};}
/** The boxfish: two or three about one spot; turns once about itself on the spot and blows you a bubble. */
export function createBoxfish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[2,2,1][tier],at=o.at??[0,-4,0],size=o.scale??.98,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'boxfish',built:once('boxfish',boxfishModel),material:look(o,1),n,U:o.U,floor:o.floor,tier,r:.42*size,from:5.5,to:8.5,see:36,swim:{...BOX_SWIMS,span:.24*size,rocks:o.rocks,wide:.34*size,low:.30*size}}),P=h.P,K:Stay={R:o.range??1.9,tall:.7,speed:.42,rate:1.7,lean:.1,low:.34*size,top:.6,keep:1.15,see:7,wide:.34*size,ahead:.5,rest:4.5,fond:.75};
 const all=Array.from({length:n},(_,i)=>({c:idler([at[0]+(i?Math.cos(i*2.4)*1.2:0),at[1]+i*.25,at[2]+(i?Math.sin(i*2.4)*1.2:0)],K.R,seed+i*3.7,K.low,floor),spin:0,rest:1.5+i*1.1,w:i%2?-1:1,home:[at[0]+(i?Math.cos(i*2.4)*1.1:0),at[1]+i*.25,at[2]+(i?Math.sin(i*2.4)*1.1:0)] as V3}));
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const f of all){if(f.spin<=0)f.rest=.1+hash(f.c.s)*.7;}},update(t,dt,p){NOW[0]=t;NOW[1]=dt;
  for(let i=0;i<all.length;i++){const f=all[i],c=f.c;f.home[0]=at[0]+(i?Math.cos(i*2.4)*1.1:0);f.home[1]=at[1]+i*.25;f.home[2]=at[2]+(i?Math.sin(i*2.4)*1.1:0);stay(c,K,o,f.home,p,floor);for(let k=0;k<i;k++)apart(c,all[k].c,.85*size,dt);const hit=h.hit[i];if(h.news[i]){/* round and round like a top */h.news[i]=0;if(f.spin<=0)f.spin=.05;}
   if(f.spin>0){f.spin+=dt/(hit>0?1.4:2.4);if(f.spin>=1){f.spin=0;f.rest=6+hash(t+c.s)*7;f.w=-f.w;}}else if((f.rest<1||c.near>.3)&&/* on the spot, not on its way */c.speed<.3){if((f.rest-=dt)<0)f.spin=.001;}
   const k=f.spin,e=k>0?ease(0,.62,k):0,kiss=k>.55?Math.sin((k-.55)/.45*3.14159):0;c.amp+=((.25+c.speed*1.5+.7*hit)-c.amp)*(1-Math.exp(-dt*(2+8*hit)));c.q=(c.q+dt*(3+c.speed*6+12*hit))%6.28318530718;
   P[0]=c.x;P[1]=c.y+.035*Math.sin(t*1.5+c.s)+.10*Math.sin(e*3.14159);P[2]=c.z;P[3]=c.nod*.35;P[4]=c.yaw+c.look*.6+e*6.28318530718*f.w;P[5]=.06*Math.sin(t*1.9+c.s)+Math.sin(e*3.14159)*.22*f.w;P[6]=size*(1-.16*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=0;h.iA[j+3]=hash(c.s);h.iB[j+1]=kiss;h.iB[j+2]=0;h.iB[j+3]=0;}
  h.show();}};}
/** The trumpetfish: hangs head down among the corals like one more stalk; then it tips level, is a fish, shoots a little way, and is a stalk again. */
export function createTrumpetfish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[2,2,1][tier],at=o.at??[0,-4,0],size=o.scale??1.12,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'trumpetfish',built:once('trumpetfish',trumpetfishModel),material:look(o,2),n,U:o.U,floor:o.floor,tier,r:.72*size,from:7,to:10.5,see:44,swim:{...STALK_SWIMS,rocks:o.rocks,wide:.30*size,low:.38*size}}),P=h.P,K:Stay={R:o.range??2.4,tall:.5,speed:.16,rate:.7,lean:.1,low:.78*size,top:.75,keep:1.5,see:8,wide:.30*size,ahead:.6,rest:10,fond:0},G:Stay={...K,speed:1.7,rate:1.8,low:.40*size};
 const all=Array.from({length:n},(_,i)=>({c:idler([at[0]+i*.8,at[1],at[2]+i*.7],K.R,seed+i*3.1,K.low,floor),flat:0,act:0,rest:3+i*2.3,home:[at[0]+i*.8,at[1],at[2]+i*.7] as V3}));
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const f of all){if(f.act<=0)f.rest=.05+hash(f.c.s)*.6;}},update(t,dt,p){NOW[0]=t;NOW[1]=dt;
  for(let i=0;i<all.length;i++){const f=all[i],c=f.c;f.home[0]=at[0]+i*.8;f.home[1]=at[1];f.home[2]=at[2]+i*.7;
   const hit=h.hit[i];if(h.news[i]){/* the stalk is a fish after all, and shoots away */h.news[i]=0;f.act=1.7;c.left=-1;}
   if(f.act>0){f.act-=dt;if(f.act<=0)f.rest=7+hash(t+c.s)*8;}else if((c.near>.35||f.rest<.7)&&(f.rest-=dt)<0){f.act=2.6;c.left=-1;}
   const go=f.act>0?1:0;stay(c,go?G:K,o,f.home,p,floor);f.flat+=(go-f.flat)*(1-Math.exp(-dt*(3.2+9*hit)));const k=f.flat;
   c.amp+=((.22+c.speed*.55+.6*hit)-c.amp)*(1-Math.exp(-dt*(3+8*hit)));c.q=(c.q+dt*(1.4+c.speed*5+9*hit))%6.28318530718;
   P[0]=c.x+.05*Math.sin(t*.7+c.s)*(1-k);P[1]=c.y+.04*Math.sin(t*.9+c.s);P[2]=c.z;P[3]=(-1.22+.09*Math.sin(t*.8+c.s))*(1-k);P[4]=c.yaw;P[5]=.10*Math.sin(t*.6+c.s)*(1-k);P[6]=size*(1-.14*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=c.amp;h.iA[j+2]=0;h.iA[j+3]=hash(c.s);h.iB[j+1]=0;h.iB[j+2]=0;h.iB[j+3]=0;}
  h.show();}};}
/** Two sea dragons, each the other's mirror: they sway like weed, bow to one another and go once about their middle. */
export function createSeaDragon(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[2,2,1][tier],at=o.at??[0,-4,0],size=o.scale??.95,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'sea-dragon',built:once('sea-dragon',seaDragonModel),material:look(o,3),n,U:o.U,floor:o.floor,tier,r:.62*size,from:6,to:9,see:36,swim:{...WEED_SWIMS,low:.40*size}}),P=h.P,K:Stay={R:o.range??1.6,tall:.4,speed:.13,rate:.3,lean:0,low:.42*size,top:.75,keep:1.7,see:7,wide:1.0*size,ahead:.5,rest:12,fond:.25},c=idler(at,K.R,seed,K.low,floor);let a=hash(seed)*6.283,bow=0,rest=2.5,w=1;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(bow<=0)bow=.001;},update(t,dt,p){NOW[0]=t;NOW[1]=dt;stay(c,K,o,at,p,floor);let hit=0;for(let i=0;i<n;i++){if(h.hit[i]>hit)hit=h.hit[i];if(h.news[i]){/* they duck, both of them, and go round each other */h.news[i]=0;if(bow<=0||bow>.4)bow=.03;}}
  if(bow>0){bow+=dt/(hit>0?2.6:6);if(bow>=1){bow=0;rest=7+hash(t)*8;w=-w;}}else if(c.near>.3&&(rest-=dt)<0)bow=.001;const nod=bow>0?Math.sin(Math.min(1,bow/.36)*3.14159):0,round=bow>.30?Math.sin((bow-.30)/.70*3.14159):0;a+=dt*w*(.10+.44*round);
  const gap=(n>1?.62:0)*size+.07*Math.sin(t*.5);for(let i=0;i<n;i++){const b=a+i*3.14159,x=c.x+Math.cos(b)*gap,z=c.z+Math.sin(b)*gap;
   P[0]=x;P[1]=c.y+.05*Math.sin(t*.8);P[2]=z;P[3]=.10+.07*Math.sin(t*.8+.8);P[4]=Math.atan2(c.x-x,c.z-z)-w*.55*round;P[5]=(i?-1:1)*.06*Math.sin(t*.7);P[6]=size*(i?.93:1);if(n<2)P[4]=a;h.place(i);const j=i*4;h.iA[j]=0;h.iA[j+1]=.5;h.iA[j+2]=0;h.iA[j+3]=hash(seed);h.iB[j+1]=nod;h.iB[j+2]=0;h.iB[j+3]=0;}
  h.show();}};}
