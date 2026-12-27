/** Two that live on the floor and have a trick, one program: the hermit crab whose house is half an old football, and the mantis shrimp with the fastest punch of the sea.
 *  Football idea, hermit crab: shield the ball; everything of you between it and the others, and out again as soon as they are gone. Mantis shrimp: the shot without a run-up; look, look, hit. */
import {apart,ball,both,build,clamp,col,ease,hash,herd,leaf,lifeMaterial,loft,once,round,spread,wrap,type Life,type LifeOptions,type Patch,type V3} from './kit';
import {TOSS} from './toss';
import {edge,flip,FOOTBALL,limb} from './parts';
const v3=(...l:number[][])=>l as V3[];
/** Which way the ball's opening looks, where its middle lies, how big it is. */
const D:V3=[0,-.400,.9165],C:V3=[0,.225,-.075],RB=.212,CUT=.76;
const onBall=(k:number,v:number,r:number):V3=>{const a=v*Math.PI*2,s=Math.sin(k),c=Math.cos(k),up:V3=[0,D[2],-D[1]],q=[0,1,2].map(i=>D[i]*c+(i===0?Math.sin(a)*s:0)+up[i]*Math.cos(a)*s) as V3,flat=q[1]>.55?1-.16*(q[1]-.55):1;return [C[0]+q[0]*r,C[1]+q[1]*r*flat,C[2]+q[2]*r];};
export function hermitCrabModel(){
 // the ball: from its edge round to the back, and a little way in again
 const K=[[CUT+.55,.118],[CUT+.20,.170],[CUT+.02,.190],[CUT,.203],[CUT+.05,RB],[CUT+.35,RB],[CUT+.75,RB],[CUT+1.15,RB],[CUT+1.55,RB],[CUT+1.95,RB],[Math.PI,RB]],n=K.length-1;
 const house:Patch={part:0,S:(u,v)=>{const i=Math.min(n-1,Math.floor(u)),t=u-i;return onBall(K[i][0]+(K[i+1][0]-K[i][0])*t,v,K[i][1]+(K[i+1][1]-K[i][1])*t);},us:[0,1,2,3,4,4.6,5,5.5,6,6.5,7,7.5,8,8.5,9,9.5,n],vs:spread(0,1,24),fu:[3,5,7,9,n],fv:spread(0,1,9),skin:(u)=>[u,0,0]};
 const leg=(i:number,s:1|-1,a:V3,b:V3,c:V3,d:V3):Patch=>{const m=(p:V3):V3=>[p[0]*s,p[1],p[2]];return limb(5,[m(a),m(b),m(c),m(d)],[[.018,.018],[.017,.020],[.015,.016],[.013,.013],[.003,.003]],8,6,[3,3],{to:[0,.12,.10],skin:(u,v)=>[u+i*2,v,u]});};
 const claw=(s:1|-1,k:number):Patch[]=>{const m=(p:V3):V3=>[p[0]*s,p[1],p[2]],e:V3=[.150,.095,.250];return [limb(6,[m([.050,.105,.120]),m([.115,.125,.165]),m([.150,.110,.215]),m(e)],[[.020,.020],[.024,.024],[.024,.024],[.020,.020]],5,7,undefined,{to:[0,.12,.10],skin:(u,v)=>[u+(s<0?2:0),v,u]}),
  {...ball(7,m([e[0]-.004,e[1]-.002,e[2]+.042*k]),[.046*k,.039*k,.060*k],7,10,0),fu:[0,.25,.5,.75,1],fv:spread(0,1,5),to:undefined,skin:(u,v)=>[u,v,s<0?2:0]} as Patch,
  limb(8,[m([e[0]+.020*k,e[1]+.004,e[2]+.075*k]),m([e[0]+.024*k,e[1]+.004,e[2]+.110*k]),m([e[0]-.004*k,e[1]+.002,e[2]+.146*k])],[[.021*k,.023*k],[.016*k,.018*k],[.003,.003]],5,7,undefined,{to:m(e),skin:(u,v)=>[u,v,s<0?2:0]}),
  limb(9,[m([e[0]-.032*k,e[1]+.004,e[2]+.070*k]),m([e[0]-.040*k,e[1]+.004,e[2]+.105*k]),m([e[0]-.016*k,e[1]+.002,e[2]+.140*k])],[[.016*k,.018*k],[.012*k,.014*k],[.003,.003]],5,7,undefined,{to:m(e),skin:(u,v)=>[u,v,s<0?2:0]})];};
 return build([house,loft(1,[[.205,.006,.006,.006,1,.112],[.198,.034,.030,.026,.9,.112],[.170,.056,.046,.040,.9,.114],[.110,.068,.056,.050,1,.122],[.040,.070,.058,.052,1,.140],[-.040,.060,.050,.046,1,.160],[-.080,.010,.010,.010,1,.170]],[0,1,2,3,4,5,6],12,[0,2,4,6],5),
 ...claw(1,1.30),...claw(-1,.92),...[1,-1].flatMap(s=>[leg(s>0?0:1,s as 1|-1,[.055,.095,.115],[.165,.165,.150],[.240,.090,.215],[.262,.000,.250]),leg(s>0?2:3,s as 1|-1,[.060,.095,.070],[.190,.170,.070],[.272,.090,.095],[.300,.000,.110])]),
 // stalks with an eye on each, feelers, mouth feet
 ...both((s,m)=>limb(10,[m([.022,.140,.165]),m([.031,.185,.180]),m([.036,.222,.186])],[[.010,.010],[.009,.009],[.011,.011]],3,6,[1,3],{skin:(u,v)=>[u,v,.4]})),...both(s=>{const at:V3=[.037*s,.240,.188];return {...round(ball(2,at,[.026,.031,.026],7,12)),skin:(_u,_v,p:V3)=>[(p[0]-at[0])*-s*.45+(p[2]-at[2])*.89,p[1]-at[1],0]} as Patch;}),
 ...both((s,m)=>limb(11,[m([.012,.130,.192]),m([.060,.200,.290]),m([.150,.255,.360]),m([.235,.245,.390])],[[.0055,.0055],[.0045,.0045],[.0035,.0035],[.0015,.0015]],7,4,undefined,{to:[0,.13,.15],skin:(u,v)=>[u,v,u]})),...both((s,m)=>limb(11,[m([.012,.090,.195]),m([.020,.064,.220]),m([.014,.044,.214])],[[.008,.008],[.007,.007],[.002,.002]],3,5,undefined,{to:[0,.1,.15],skin:(u,v)=>[u,v,0]}))]);}
/** Mantis shrimp: z, half width, height over the axis, depth under it, squareness, height of the axis. */
const BODY=[[.300,.006,.006,.006,1,.128],[.292,.032,.024,.022,.9,.126],[.250,.048,.040,.034,.9,.122],[.170,.060,.050,.042,.9,.118],[.080,.066,.052,.044,.9,.112],[.000,.068,.050,.042,.85,.104],[-.100,.072,.048,.040,.8,.096],[-.200,.074,.046,.038,.8,.088],[-.290,.068,.040,.034,.8,.080],[-.350,.050,.030,.026,.85,.074],[-.372,.008,.008,.008,1,.072]] as const;
export function mantisShrimpModel(){const n=BODY.length-1,p:Patch[]=[loft(1,BODY,[0,1,1.6,2.3,3,3.5,4,4.5,5,5.5,6,6.5,7,7.5,8,9,n],14,[0,2,4,6,8,n],7)];
 // the tail: a plate and two oars a side
 p.push({...leaf(3,edge(6,u=>[.046-.092*u,.082,-.345]),edge(6,(u,i)=>[.066-.132*u,.070+(i%2?.012:0),-.450-.020*Math.sin(u*3.14159)]),6,2,1,true)});
 for(const s of [1,-1])for(const k of [0,1]){const q=(l:V3[])=>s>0?l:flip(l);p.push(leaf(4,q(edge(5,u=>[.050+.012*k,.074-.014*k,-.318+.012*k-.050*u])),q(edge(5,u=>[.150-.095*u+.048*k*Math.sin(u*3.1),.058-.020*k,-.350-.135*u-.012*k+.045*k*(1-u)])),5,1,1,true));}
 // the striking arms: folded under the head, a round fist at the end
 for(const s of [1,-1] as const){const m=(q:V3):V3=>[q[0]*s,q[1],q[2]];p.push(limb(7,[m([.042,.104,.150]),m([.086,.072,.130]),m([.098,.044,.200]),m([.076,.050,.262])],[[.016,.018],[.022,.028],[.020,.030],[.014,.018]],7,7,[3,3],{to:[0,.1,.18],skin:(u,v)=>[u,v,u*u]}),{...ball(8,m([.072,.056,.292]),[.026,.031,.040],7,10,0),fu:[0,.33,.66,1],fv:spread(0,1,4),to:undefined,skin:()=>[1,0,1]} as Patch);
  // blue paddles beside its feelers, the feelers
  p.push(leaf(12,[m([.020,.116,.270]),m([.050,.118,.290]),m([.080,.120,.305])],[m([.040,.106,.345]),m([.078,.112,.375]),m([.112,.120,.350])],4,1),limb(11,[m([.014,.134,.285]),m([.045,.215,.350]),m([.110,.275,.395]),m([.185,.290,.405])],[[.005,.005],[.0045,.0045],[.0035,.0035],[.0015,.0015]],6,4,undefined,{to:[0,.12,.25],skin:(u,v)=>[u,v,u]}),limb(11,[m([.018,.128,.288]),m([.075,.170,.360]),m([.150,.185,.430]),m([.215,.165,.470])],[[.005,.005],[.0045,.0045],[.0035,.0035],[.0015,.0015]],6,4,undefined,{to:[0,.12,.25],skin:(u,v)=>[u,v,u]}));
  // stalk and eye
  p.push(limb(10,[m([.024,.142,.262]),m([.038,.176,.286]),m([.046,.200,.300])],[[.012,.012],[.010,.010],[.012,.012]],3,7,[1,3],{skin:(u,v)=>[u,v,.5]}));const at:V3=[.050*s,.222,.306];p.push({...round(ball(2,at,[.034,.030,.030],7,12)),skin:(_u,_v,q:V3)=>[(q[0]-at[0])*-s*.55+(q[2]-at[2])*.83,q[1]-at[1],0]});
  for(let i=0;i<3;i++)p.push(limb(5,[m([.052,.086,.080-.055*i]),m([.110,.108,.085-.060*i]),m([.140,.050,.095-.066*i]),m([.152,.000,.100-.070*i])],[[.009,.009],[.009,.009],[.007,.007],[.002,.002]],6,5,[2,3],{to:[0,.08,.06],skin:(u,v)=>[u+(i*2+(s>0?0:1))*2,v,u]}));
  for(let i=0;i<4;i++)p.push(leaf(6,[m([.030,.066-.006*i,-.040-.075*i]),m([.062,.066-.006*i,-.050-.075*i])],[m([.030,.018,-.070-.075*i]),m([.070,.020,-.080-.075*i])],1,1));}
 // the bang: a ring of bubbles that opens where the fist arrives
 p.push({part:13,S:(u,v)=>{const a=u*Math.PI*2,b=v*Math.PI*2;return [Math.sin(a)*(1+.16*Math.cos(b)),Math.cos(a)*(1+.16*Math.cos(b)),.16*Math.sin(b)];},us:spread(0,1,18),vs:spread(0,1,5),to:[0,0,0],skin:(u,v)=>[u,v,0]});return build(p);}
/** iA: walk, how fast, act (hermit crab: how far it has pulled in; mantis shrimp: reared up), own number. iB: feelers / snap, the fist's way out, the bang (below 0: none), where it looks. uSkin: 0 hermit crab, 1 mantis shrimp. */
const POSE=/* glsl */`
vec3 turnX(vec3 p,vec3 c,float a){vec2 q=p.yz-c.yz;float s=sin(a),k=cos(a);return vec3(p.x,c.y+q.x*k-q.y*s,c.z+q.x*s+q.y*k);}
vec3 pose(vec3 p,vec4 s){float A=iA.y,w=iA.w*20.,sx=sign(p.x),in_=iA.z;
 if(uSkin<.5){
  if(s.x>4.5&&s.x<5.5){float i=floor(s.y*.5),u=s.w,f=iA.x+mod(i,2.)*3.14159+floor(i*.5)*1.6,k=smoothstep(.25,1.,u)*A;p.y+=max(0.,sin(f))*.055*k;p.z-=cos(f)*.041*k;p.x+=sx*.010*u*sin(uTime*.8+w+i);}
  if(s.x>5.5&&s.x<9.5){vec3 h=vec3(sx*.150,.095,.250);float side=s.x<6.5?step(1.5,s.y):step(1.,s.w),u=s.x<6.5?s.w:1.,sn=max(0.,sin(uTime*3.1+w+side*2.2));sn=pow(sn,6.);if(s.x>7.5){float o=(s.x<8.5?-.12:.46)*(sn+iB.x);vec2 q=p.xz-h.xz-vec2(0.,.055);float c=cos(o*sx),n=sin(o*sx);p.xz=h.xz+vec2(0.,.055)+vec2(q.x*c-q.y*n,q.x*n+q.y*c);}p.y+=u*(.016*sin(uTime*1.1+w+side*2.)+.10*iB.x*(1.-side*.4));p.z+=u*.012*sin(uTime*.9+w+side);}
  if(s.x>10.5){float u=s.w*s.w;p.x+=u*.050*sin(uTime*2.1+w+sx*1.3);p.y+=u*.045*sin(uTime*2.7+w+sx);p.z+=u*.03*sin(uTime*1.6+w);}
  bool e=s.x>9.5&&s.x<10.5||s.x>1.5&&s.x<2.5;float bob=.006*sin(iA.x*2.)*A;
  if(s.x>.5){if(e){float u=s.x<3.?1.:s.y;p.x+=u*iB.w*.022;p.y+=u*.008*sin(uTime*1.3+w+sx);}
   vec3 c=vec3(0.,.150,-.02);if(e)p+=in_*vec3(sx*.006,-.070,-.106);else p=c+(p-c)*mix(1.,.02,in_*in_*(3.-2.*in_));}
  float a=.05*sin(iA.x)*A;p.xy=vec2(p.x-a*p.y,p.y+a*p.x);p.y+=bob;if(s.x<.5||in_>.01){p=mix(p,turnX(p,vec3(0.,.0,-.02),.33),in_);p.y-=in_*.012;}
 }else{float r=in_;
  if(s.x>12.5){float b=iB.z,k=b<0.?0.:.022+.125*sqrt(b);p=vec3(0.,.138,.520+.10*max(0.,b))+p*k*vec3(1.,1.,1.2*(1.-.6*b));return turnX(p,vec3(0.,.09,-.05),-r*.66);}
  if(s.x>4.5&&s.x<5.5){float i=floor(s.y*.5),u=s.w,f=iA.x+i*1.05*1.6+mod(i,2.)*3.14159,k=smoothstep(.2,1.,u)*A;p.y+=max(0.,sin(f))*.034*k;p.z-=cos(f)*.040*k;}
  else if(s.x>5.5&&s.x<6.5)p.z+=s.w*.022*sin(uTime*6.+p.z*22.+w);
  else if(s.x>10.5&&s.x<11.5){float u=s.w*s.w;p.x+=u*.05*sin(uTime*2.2+w+sx);p.y+=u*.05*sin(uTime*2.9+w+sx*1.5+p.z*4.);}
  else if(s.x>11.5)p.y+=s.w*.02*sin(uTime*3.+w+sx);
  else if(s.x>2.5&&s.x<4.5)p.y+=s.w*(.010*sin(uTime*1.7+w)+.03*r);
  if(s.x>6.5&&s.x<8.5){float o=iB.y*s.w;p.z+=o*.190;p.y+=o*.085;p.x-=sx*o*.050;}
  if(s.x>9.5&&s.x<10.5||s.x>1.5&&s.x<2.5){float u=s.x<3.?1.:s.y;p.x+=u*(iB.w*.03+.010*sin(uTime*1.7+w+sx*2.));p.z+=u*.014*sin(uTime*1.2+w*2.+sx*1.4);p.y+=u*.008*sin(uTime*2.3+w+sx*3.);}
  p.y+=.007*sin(uTime*1.4+w+p.z*6.)*step(.02,p.y)+.006*A*sin(iA.x*2.+p.z*9.)*step(.05,p.y);
  if(p.z>-.05&&(s.x<4.5||s.x>5.5)){float k=smoothstep(-.05,.18,p.z);p=mix(p,turnX(p,vec3(0.,.09,-.05),-r*.66),k);}
 }
 return p;}`.replaceAll('in_','inn');
const PAINT=/* glsl */`
float z=P.z,y=P.y,sx=sign(P.x);wet=.45;rim=.35;
if(part<.5){vec3 q=normalize(P-vec3(0.,.225,-.075));vec3 lea=${col('#f3ead6')},blk=${col('#26252e')},old=${col('#b99b6a')},moss=${col('#5f9a4e')};if(S.y<3.5){a=mix(${col('#5a4530')},${col('#120d10')},smoothstep(3.,1.,S.y));wet=.1;}
 else{vec2 f=sewn(q);float g=lfN(q.xz*9.+q.y*7.),h=lfN(q.xy*24.+q.z*19.);a=mix(lea,blk,f.y);a=mix(a,mix(old,blk*1.8,f.y),smoothstep(.45,.85,g)*.55);a*=.88+.20*h;a=mix(a,blk*.6,smoothstep(.016,.006,f.x)*.85);a=mix(a,a*1.18,smoothstep(.050,.022,f.x)*smoothstep(.014,.022,f.x)*.6);
  a=mix(a,lea*.75,f.y*smoothstep(.62,.80,h)*.35);a=mix(a,moss,smoothstep(.52,.78,lfN(q.xz*5.+2.))*smoothstep(.35,.85,q.y)*.70);a=mix(a,${col('#e8d2c4')},lfDot(q.xy*9.+3.,.17,.8)*smoothstep(.1,-.3,q.z)*.75);a=mix(a,old*.7,smoothstep(4.4,3.9,S.y)*.7);}
}else if(uSkin<.5){vec3 red=${col('#f0532a')},dar=${col('#a4281e')},cre=${col('#ffe2b8')},blu=${col('#4fc3e8')},ink=${col('#26100f')};float g=lfN(vec2(z*46.,y*46.+P.x*30.));
 if(part<2.5&&part>1.5){a=lfEye(S.yz,.0305,${col('#59d08a')},red);wet=1.;rim=0.;}
 else if(part<1.5){a=mix(red,dar,smoothstep(.13,.18,y)*.55);a=mix(a,cre,smoothstep(.105,.080,y)*.7);a*=.86+.22*g;a=mix(a,cre,lfDot(vec2(P.x,z)*52.,.16,.6)*.75);float my=.104+3.2*P.x*P.x;a=mix(a,ink,lfLine(y,my,.0030)*smoothstep(.034,.026,abs(P.x))*step(.17,z)*.9);}
 else{float u=part<5.5?fract(S.y*.5)*2.:part<6.5?fract(S.y*.5)*2.:S.y;a=mix(red,dar,.15);if(part<5.5){a=mix(a,cre,smoothstep(.10,.04,abs(u-.34))*.85+smoothstep(.09,.03,abs(u-.68))*.85);a=mix(a,ink,smoothstep(.86,.97,u));a=mix(a,blu,smoothstep(.05,.02,abs(u-.51))*.7);}
  else if(part<7.5){a=mix(a,cre,lfDot(P.xz*46.+y*20.,.19,.6)*.90);a=mix(a,cre,smoothstep(.090,.065,y)*.5);}else if(part<9.5){a=mix(red,cre,smoothstep(.25,.65,u)*.85);a=mix(a,ink,smoothstep(.86,.97,u)*.8);}else if(part<10.5)a=mix(red,blu,.55);else a=mix(red,cre,.3+.4*step(.5,fract(u*9.)));
  a*=.88+.20*g;}
}else{vec3 gre=${col('#17a06a')},tea=${col('#0d6f78')},blu=${col('#2b62ff')},red=${col('#ff4326')},ora=${col('#ff9a2e')},cre=${col('#fff0cf')},ink=${col('#10231f')},lil=${col('#c79bff')};float g=lfN(vec2(z*40.,y*50.+P.x*30.));wet=.8;
 if(part>1.5&&part<2.5){vec2 d=S.yz;a=lfEye(d*vec2(.90,1.02),.0300,lil,${col('#ff7a8a')});wet=1.;rim=0.;}
 else if(part>12.5){float b=vB.z;a=vec3(.8,.95,1.);add=mix(vec3(1.4,1.25,.75),uUp*1.4+.35,smoothstep(.0,.35,b))*(1.-b)*(.45+.55*step(.45,fract(S.y*18.+.25)));wet=1.;rim=1.;}
 else if(part<1.5){float t=fract((z+.02)*11.),seg=smoothstep(.16,.02,t)+smoothstep(.93,1.,t),bk=step(z,.075);a=mix(gre,tea,smoothstep(.02,.055,y-.095)*.35+.15*g);a=mix(a,${col('#c9e86a')},smoothstep(.040,.062,abs(P.x))*.45*smoothstep(.06,.10,y));a=mix(a,red,seg*bk*.90);a=mix(a,ora,smoothstep(.30,.16,t)*smoothstep(.12,.18,t)*bk*.55);a=mix(a,cre,smoothstep(.088,.062,y)*.75);
  a=mix(a,cre,lfDot(vec2(P.x,z)*34.,.24,.5)*(1.-bk)*step(.10,y)*.90);a=mix(a,ink,lfDot(vec2(P.x,z)*34.,.12,.5)*(1.-bk)*step(.10,y));a=mix(a,blu,smoothstep(.235,.290,z)*.55);float my=.116+2.6*P.x*P.x;a=mix(a,ink,lfLine(y,my,.0026)*smoothstep(.026,.019,abs(P.x))*step(.27,z));}
 else if(part<4.5){a=part<3.5?mix(gre,blu,smoothstep(.2,.9,S.z)):mix(blu,tea,.3);a=mix(a,red,smoothstep(.66,.90,S.z)*.95);a=mix(a,ink,smoothstep(.30,.10,abs(S.z-.62)*4.)*.35);a=mix(a,cre,lfDot(S.yz*vec2(6.,4.),.17,.4)*.6);a+=a*uKey*.15;}
 else if(part<5.5){float u=fract(S.y*.5)*2.;a=mix(ora,red,step(.5,fract(u*3.5)));a=mix(a,cre,smoothstep(.85,.95,u));}
 else if(part<6.5)a=mix(red,ora,S.z);
 else if(part<7.5){a=mix(gre,ora,smoothstep(.45,.70,S.y));a=mix(a,cre,lfDot(vec2(S.y*13.,S.z*6.),.18,.4)*.8);}
 else if(part<8.5){a=mix(ora,red,smoothstep(.04,.075,y+.4*(z-.29)));a=mix(a,cre,smoothstep(.018,.008,length(vec2(z-.318,y-.074)))*.8);}
 else if(part<10.5)a=mix(gre,blu,S.y);else if(part<11.5)a=mix(red,cre,step(.5,fract(S.y*8.))*.6);else{a=mix(blu,${col('#46d6ff')},S.z);a=mix(a,red,smoothstep(.70,.92,S.z)*.9);a+=a*uKey*.2;}
 if(part<12.5)a*=.92+.14*g;}
`;
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'house',pose:POSE,paint:PAINT,head:/* glsl */`uniform float uSkin;${FOOTBALL}`,uniforms:{uSkin:{value:skin}},step:.004,side:2});
/** One that walks its patch of floor: from place to place, stands, looks. */
type Walker={x:number;z:number;y:number;yaw:number;tx:number;tz:number;left:number;q:number;v:number;s:number;fx:number;fz:number;gy:number};
function walk(c:Walker,k:{R:number;speed:number;rate:number;stand:number},o:LifeOptions,at:V3,t:number,dt:number,floor:(x:number,z:number)=>number,hold:boolean){
 c.left-=dt;if(c.left<0){const a=hash(t*1.7+c.s)*6.283,r=k.R*Math.sqrt(hash(t*2.3+c.s));c.tx=at[0]+Math.cos(a)*r;c.tz=at[2]+Math.sin(a)*r;c.left=k.stand*(.8+hash(t+c.s))+Math.sqrt((c.tx-c.x)*(c.tx-c.x)+(c.tz-c.z)*(c.tz-c.z))/k.speed;if(o.rocks)for(let i=0;i<o.rocks.length;i+=4){const dx=c.tx-o.rocks[i],dz=c.tz-o.rocks[i+2];if(dx*dx+dz*dz<(o.rocks[i+3]+.4)*(o.rocks[i+3]+.4)){c.tx=c.x;c.tz=c.z;}}}
 const X=c.tx-c.x,Z=c.tz-c.z,l=Math.sqrt(X*X+Z*Z),go=hold||l<.12?0:k.speed;c.v+=(go-c.v)*(1-Math.exp(-dt*6));if(go>0){const g=wrap(Math.atan2(X,Z)-c.yaw),m=k.rate*dt;c.yaw+=clamp(g,-m,m);}
 c.x+=Math.sin(c.yaw)*c.v*dt;c.z+=Math.cos(c.yaw)*c.v*dt;const fx=c.x-c.fx,fz=c.z-c.fz;if(fx*fx+fz*fz>.0009){c.fx=c.x;c.fz=c.z;c.gy=floor(c.x,c.z);}c.y+=(c.gy-c.y)*(1-Math.exp(-dt*12));/* 34 rad a metre: a foot on the floor goes back as fast as the body goes on */c.q=(c.q+dt*c.v*34)%6.28318530718;}
const walker=(at:V3,s:number,floor:(x:number,z:number)=>number,r:number):Walker=>{const a=hash(s)*6.283,x=at[0]+Math.cos(a)*r,z=at[2]+Math.sin(a)*r,y=floor(x,z);return {x,z,y,gy:y,yaw:hash(s*3)*6.283,tx:x,tz:z,left:1+hash(s*2)*2,q:hash(s)*6,v:0,s,fx:x,fz:z};};
/** Hermit crabs, two or three: walk about under their half footballs; come close and in they go, two eyes look out, and by and by they come again. */
export function createHermitCrab(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[3,2,1][tier],at=o.at??[0,-4,0],size=o.scale??1.12,floor=o.floor??(()=>-1e3),seed=o.seed??1,K={R:o.range??1.5,speed:.16,rate:1.8,stand:3.5};
 const h=herd({name:'hermit-crab',built:once('hermit-crab',hermitCrabModel),material:look(o,0),n,U:o.U,tier,r:.42*size,from:5,to:7.5,see:30,firm:true}),P=h.P,all=Array.from({length:n},(_,i)=>({...walker(at,seed+i*2.7,floor,i?1.1:.2),in_:0,hide:0,was:99,wave:0,look:0,/** Seconds since a ball came. */ball:9}));
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const c of all)c.hide=1.6+hash(c.s)*1.2;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],dx=p.x-c.x,dy=p.y-c.y-.2,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);const hit=h.hit[i];if(d<1.5&&c.was>=1.5)c.hide=2.2;if(h.news[i]){/* bang, the door is shut; a ball: only for a moment, then the big claw pushes it (toss.ts) */const pass=h.news[i]===2;h.news[i]=0;c.hide=pass?TOSS['hermit-crab'].hold!-.36:2.6;c.ball=pass?0:9;}c.ball+=dt;c.was=d;c.hide-=dt;const inn=c.hide>0?1:0;c.in_+=(inn-c.in_)*(1-Math.exp(-dt*(inn?9+16*hit:c.ball<2?9:1.7)));
   // out again: it lifts its big claw
   if(c.hide<=0&&c.hide>-dt*1.5&&dt>0)c.wave=1;c.wave=Math.max(0,c.wave-dt/2.6);walk(c,K,o,at,t,dt,floor,c.in_>.15||c.wave>.1);for(let k=0;k<i;k++)apart(c,all[k],.95*size,dt*.2);const w=c.wave>0?Math.sin(c.wave*3.14159)*(.7+.3*Math.sin(t*9)):0;c.look+=(clamp(wrap(Math.atan2(dx,dz)-c.yaw),-1,1)*(1-ease(3,6,d))-c.look)*(1-Math.exp(-dt*3));
   P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=0;P[4]=c.yaw;P[5]=0;P[6]=size*(1-.13*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=Math.min(1,c.v/K.speed);h.iA[j+2]=c.in_;h.iA[j+3]=hash(c.s);h.iB[j]=w*.9;h.iB[j+1]=0;h.iB[j+2]=0;h.iB[j+3]=c.look;}
  h.show();}};}
/** The mantis shrimp: about its hole; looks at you with one eye and then the other, rears up and punches, twice, too fast to see: a flash and a ring of bubbles. */
export function createMantisShrimp(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-5,0],size=o.scale??1.15,floor=o.floor??(()=>-1e3),seed=o.seed??1,K={R:o.range??1.3,speed:.42,rate:2.6,stand:3};
 const h=herd({name:'mantis-shrimp',built:once('mantis-shrimp',mantisShrimpModel),material:look(o,1),n,U:o.U,tier,r:.48*size,from:5,to:7.5,see:30,firm:true}),P=h.P,all=Array.from({length:n},(_,i)=>({...walker(at,seed+i*2.7,floor,i?.9:.2),act:0,rest:1.5,look:0,up:0}));
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const c of all)if(c.act<=0)c.act=.001;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],dx=p.x-c.x,dy=p.y-c.y-.2,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz),near=1-ease(2.6,5,d),hit=h.hit[i];if(h.news[i]){/* up it rears, and boxes the water */h.news[i]=0;if(c.act<=0||c.act>2)c.act=.45;}if(c.act>0){c.act+=dt;if(c.act>3.4){c.act=0;c.rest=5+hash(t+c.s)*5;}}else if(near>.3&&(c.rest-=dt)<0)c.act=.001;
   const a=c.act,rear=a>0?ease(0,.55,a)*(1-ease(2.7,3.4,a)):0;let fist=0,bang=-1;for(let k=0;k<2;k++){const e=a-1.1-k*.62;if(a>0&&e>0&&e<.6){fist=e<.05?e/.05:e<.12?1:Math.max(0,1-(e-.12)/.25);if(e>.04)bang=Math.min(1,(e-.04)/.5);if(bang>=1)bang=-1;}}
   walk(c,K,o,at,t,dt,floor,a>0||near>.6);const g=wrap(Math.atan2(dx,dz)-c.yaw);if(near>.3||a>0)c.yaw+=clamp(g,-1.6*dt,1.6*dt)*Math.max(near,a>0?.4:0);c.look+=(clamp(g,-1,1)*near-c.look)*(1-Math.exp(-dt*4));c.up+=(Math.max(rear,hit)-c.up)*(1-Math.exp(-dt*(9+9*hit)));
   P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=0;P[4]=c.yaw;P[5]=0;P[6]=size*(1-.12*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=Math.min(1,c.v/K.speed);h.iA[j+2]=c.up;h.iA[j+3]=hash(c.s);h.iB[j]=0;h.iB[j+1]=fist;h.iB[j+2]=bang;h.iB[j+3]=c.look;}
  h.show();}};}
