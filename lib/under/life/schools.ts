/** Three that go in company, one program: tuna that never stop, blue tang that play dead when you come close, flying fish that leave the water one after the other and glide.
 *  Football idea, tuna: the whole line runs at one speed; whoever wants the ball is already moving. Blue tang: the dummy; lie still, let them go by, up again. Flying fish: the long
 *  pass over the press: a run-up, out of the crowd, down again where there is room. */
import type {Swims} from './body';
import {bank,BANK,build,clamp,col,ease,fin,hash,herd,leaf,len,lifeMaterial,loft,once,past,wrap,yieldTo,type Life,type LifeOptions,type Patch,type V3,room,ROOM} from './kit';
import {edge,flip} from './parts';
/** z, half width, height over the axis, depth under it, squareness, height of the axis. */
const TUNA=[[.606,.003,.005,.005,1,-.010],[.590,.021,.020,.022,1,-.010],[.535,.049,.052,.054,1,-.006],[.440,.078,.092,.092,1,-.002],[.310,.103,.130,.128,1,0],[.140,.115,.148,.144,1,0],[-.040,.108,.138,.134,1,0],[-.200,.083,.106,.104,1,0],[-.340,.050,.066,.066,1,0],[-.450,.024,.034,.034,1,0],[-.520,.018,.015,.015,1,0],[-.560,.005,.018,.018,1,0]] as const;
const TANG=[[.500,.004,.010,.010,1,-.026],[.486,.022,.034,.034,1,-.026],[.430,.050,.104,.092,1,-.010],[.320,.074,.190,.168,1,0],[.140,.088,.242,.222,1,0],[-.060,.083,.242,.226,1,0],[-.240,.058,.180,.172,1,0],[-.360,.030,.096,.094,1,0],[-.430,.013,.058,.058,1,0]] as const;
const WINGS=[[.500,.004,.007,.007,1,.004],[.486,.022,.023,.025,1,.003],[.420,.047,.052,.050,1,0],[.280,.066,.080,.072,1,0],[.080,.068,.084,.076,1,0],[-.140,.053,.067,.061,1,0],[-.320,.030,.040,.038,1,0],[-.430,.012,.026,.026,1,0]] as const;
const v3=(...l:number[][])=>l as V3[],up=(l:V3[])=>l.map(q=>[q[0],-q[1],q[2]] as V3);
const sides=(part:number,A:V3[],B:V3[],nu:number,nv:number,far=false):Patch[]=>[leaf(part,A,B,nu,nv,1,far),leaf(part,flip(A),flip(B),nu,nv,1,far)];
export function tunaModel(){const n=TUNA.length-1,F=v3([0,.004,-.532],[0,.105,-.604],[0,.205,-.700],[0,.274,-.812]),G=v3([0,-.006,-.586],[0,.078,-.660],[0,.182,-.744],[0,.266,-.824]),S=v3([0,.126,-.030],[0,.212,-.105],[0,.288,-.215],[0,.338,-.345]),Q=v3([0,.112,-.125],[0,.178,-.168],[0,.252,-.252],[0,.330,-.352]),p:Patch[]=[loft(0,TUNA,[0,1,2,3,4,4.7,5.4,6.2,7,8,9,10,n],14,[0,2,4,6,8,n],6),
 fin(3,F,G,[.012,.009,.006,.002],[1,0,0],5,6,{far:1}),fin(3,up(F),up(G),[.012,.009,.006,.002],[1,0,0],5,6,{far:1}),
 leaf(4,v3([0,.138,.190],[0,.146,.090],[0,.140,-.010]),v3([0,.232,.130],[0,.196,.030],[0,.146,-.030]),4,1,1),{...leaf(5,S,Q,5,1,1,true)},{...leaf(5,up(S),up(Q),5,1,1,true)},
 ...sides(6,v3([.098,-.010,.265],[.104,-.030,.255]),v3([.232,-.092,-.070],[.226,-.092,-.080]),4,1)];
 // the finlets: six over, six under the tail
 for(let i=0;i<6;i++){const z=-.215-.052*i,h=.100-.0155*i;for(const e of [1,-1])p.push(leaf(7,v3([0,h*e,z+.010],[0,(h-.010)*e,z-.026]),v3([0,(h+.036)*e,z-.040],[0,(h+.006)*e,z-.050]),1,1,1));}
 return build(p);}
export function blueTangModel(){const n=TANG.length-1;return build([loft(0,TANG,[0,1,1.5,2,2.5,3,3.5,4,4.5,5,5.8,6.6,7.3,n],14,[0,2,4,6,n],5),
 leaf(3,v3([0,.058,-.418],[0,0,-.432],[0,-.058,-.418]),v3([0,.168,-.668],[0,.070,-.612],[0,-.070,-.612],[0,-.168,-.668]),6,2,1,true),
 leaf(4,v3([0,.170,.318],[0,.232,.110],[0,.212,-.120],[0,.098,-.350]),v3([0,.206,.306],[0,.300,.090],[0,.306,-.170],[0,.146,-.412]),12,1,1,true),leaf(4,v3([0,-.212,.060],[0,-.214,-.100],[0,-.098,-.350]),v3([0,-.244,.036],[0,-.300,-.140],[0,-.140,-.410]),10,1,1,true),
 ...sides(6,edge(8,u=>[.076+.004*Math.sin(u*3.1),.034-.068*u,.250-.014*u]),edge(8,u=>[.150+.070*Math.sin(.35+u*2.5),.088-.185*u,.096-.076*Math.sin(.35+u*2.5)]),8,1),leaf(8,v3([.012,-.176,.170],[.012,-.190,.120]),v3([.030,-.262,.080],[.022,-.244,.050]),2,1,1),leaf(8,v3([-.012,-.176,.170],[-.012,-.190,.120]),v3([-.030,-.262,.080],[-.022,-.244,.050]),2,1,1)]);}
export function flyingFishModel(){const n=WINGS.length-1;return build([loft(0,WINGS,[0,1,2,2.6,3.3,4,5,6,n],10,[0,2,4,6,n],/* six: with five an edge ran through the middle of its eye */6),
 leaf(3,v3([0,.026,-.418],[0,0,-.428],[0,-.026,-.418]),v3([0,.140,-.628],[0,-.012,-.498],[0,-.212,-.716]),6,2,1,true),
 leaf(4,v3([0,.050,-.180],[0,.034,-.330]),v3([0,.112,-.250],[0,.050,-.372]),3,1,1),leaf(4,v3([0,-.046,-.200],[0,-.032,-.330]),v3([0,-.096,-.262],[0,-.046,-.368]),3,1,1),
 // the wings: a wide fan each, and a small pair behind
 ...sides(6,v3([.060,.040,.255],[.062,.034,.190],[.058,.026,.110]),v3([.560,.070,.215],[.640,.064,.090],[.580,.050,-.040],[.440,.038,-.135],[.270,.030,-.180]),10,3,true),
 ...sides(8,v3([.036,-.044,-.050],[.030,-.040,-.140]),v3([.262,-.056,-.120],[.236,-.056,-.215],[.120,-.050,-.262]),5,1),
 // where it breaks the water: a crown of drops and a ring of foam, drawn at the spot itself
 {part:12,S:(u,v)=>{const a=v*Math.PI*2;return [Math.cos(a),u,Math.sin(a)];},us:[0,1],vs:Array.from({length:19},(_,i)=>i/18),to:[0,0,0],skin:(u,v)=>[u,v,0],out:1},{part:13,S:(u,v)=>{const a=v*Math.PI*2,r=.55+.45*u;return [Math.cos(a)*r,0,Math.sin(a)*r];},us:[0,1],vs:Array.from({length:19},(_,i)=>i/18),to:[0,0,0],skin:(u,v)=>[u,v,0],out:-1}]);}
/** iA: beat, how hard, - (flying fish: wings open 0..1), own number. iB: bend in a turn; flying fish: where it broke the water last (x, y, z in the sea) and how long ago (0..1, 1 = over). uSkin: 0 tuna, 1 blue tang, 2 flying fish. */
const HEAD='uniform float uSkin;';
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float A=iA.y,sx=sign(p.x),fly=step(1.5,uSkin),t=max(0.,mix(.10,.36,step(.5,uSkin)*(1.-fly)+fly*.8)-p.z),q=iA.x+p.z*mix(3.6,4.6,step(.5,uSkin));
 if(s.x>11.5)return p;
 if(fly>.5){float o=iA.z;
  if(s.x>5.5&&s.x<6.5){float d=max(0.,abs(p.x)-.060);p.x=sx*(.060+d*mix(.09,1.,o));p.z-=d*(1.-o)*.86;p.y+=d*(1.-o)*-.05+d*d*o*(.34+.16*sin(uTime*19.+iA.w*9.));}
  else if(s.x>7.5&&s.x<8.5){float d=max(0.,abs(p.x)-.034);p.x=sx*(.034+d*mix(.12,1.,o));p.z-=d*(1.-o)*.80;p.y+=d*o*.10;}
  p.x+=A*.55*t*t*sin(q);if(s.x>2.5&&s.x<3.5)p.x+=A*.07*s.w*sin(q-1.);return p;}
 if(s.x>5.5&&s.x<6.5){float tang=step(.5,uSkin),f=sin(uTime*7.5+iA.w*20.);p.x+=sx*s.w*(tang*(.03-.07*max(0.,f))+(1.-tang)*.015*sin(uTime*1.3+iA.w*9.));p.y+=s.w*tang*.085*f;p.z+=s.w*tang*.05*f;}
 else if(s.x>3.5&&s.x<4.5)p.x+=s.w*.014*sin(uTime*6.+p.z*20.+iA.w*9.);
 p.x+=A*mix(.42,.17,step(.5,uSkin))*t*t*sin(q)+iB.x*mix(.10,.16,step(.5,uSkin))*(p.z-.1)*(p.z-.1);
 if(s.x>2.5&&s.x<3.5)p.x+=A*mix(.085,.055,step(.5,uSkin))*s.w*sin(q-1.05);
 return p;}`;
/** Out of the water it is still to be seen from below: drawn as if it lay in the water's skin, a little unsteady; the crown and the ring stand where it went through. */
const WORLD=/* glsl */`if(uSkin>1.5){if(aSkin.x>11.5){float k=iB.w,on=step(k,.999);vec3 c=vec3(iB.x,0.,iB.z);if(aSkin.x<12.5){float a=aSkin.z*113.1,h=sin(3.1416*min(1.,k*1.25))*(.20+.16*fract(sin(floor(aSkin.z*18.+.5)*7.7)*43.7));w.xyz=c+vec3(position.x*(.07+.24*k+.10*k*position.y),position.y*h*step(k,.8),position.z*(.07+.24*k+.10*k*position.y))*on;vN=vec3(position.x,.4,position.z);}
 else{w.xyz=c+vec3(position.x*(.10+1.15*k),-.03,position.z*(.10+1.15*k))*on;vN=vec3(0.,-1.,0.);}}
 else if(w.y>0.&&uCam.y<0.)w.xz+=vec2(sin(uTime*7.+w.z*7.),cos(uTime*6.+w.x*7.))*.030*smoothstep(0.,.5,w.y);}`;
const CLIP=/* glsl */`if(uSkin>1.5&&w.y>-.02&&uCam.y<-.06){vec3 e=w.xyz-uCam;gl_Position=projectionMatrix*viewMatrix*vec4(uCam+e*((-.04-uCam.y)/e.y),1.);}`;
const PAINT=/* glsl */`
float z=P.z,y=P.y,px=fwidth(z)+fwidth(y);wet=.9;rim=.5;
if(uSkin<.5){vec3 night=${col('#0f2350')},blue=${col('#2f6fd0')},si=${col('#e6eff5')},bel=${col('#fdf8ef')},sun=${col('#ffc414')},ink=${col('#0a1530')};
 if(part<.5){float h=.150*sqrt(max(.03,1.-pow(abs(z-.14)/.62,2.2))),w=y/h;a=mix(bel,si,smoothstep(-.8,-.2,w));a=mix(a,blue,smoothstep(.10,.34,w));a=mix(a,night,smoothstep(.34,.72,w));
  a=mix(a,sun,smoothstep(.13,.05,abs(w-.20+.05*sin(z*9.)))*smoothstep(-.52,-.30,z)*smoothstep(.40,.28,z)*.85);
  float r=fract(z*17.+.35*y*17.),l=smoothstep(.16,.07,abs(r-.5))*smoothstep(-.06,-.26,w)*step(-.95,w)*smoothstep(-.42,-.34,z)*smoothstep(.26,.18,z)*(1.-smoothstep(.3,1.,px*17.));a=mix(a,mix(blue,si,.35),l*.40*step(.3,fract(y*22.+floor(z*17.)*.5)));
  a*=.95+.10*lfN(vec2(z*40.,y*70.));float q=.606-z,my=-.016-.20*q+.9*q*q;a=mix(a,ink,lfLine(y,my,.0030)*smoothstep(.128,.112,q)*.9);a=mix(a,night,smoothstep(.0055,.002,abs(z-.352+1.5*y*y))*smoothstep(.092,.070,abs(y+.004))*.75);
  vec2 d=vec2(z-.488,y-.012);if(length(d)<.0290){a=lfEye(d,.0255,${col('#ffe9a8')},si);wet=1.;}
 }else if(part<3.5){a=mix(night,blue,.25+.35*S.z);a=mix(a,sun,smoothstep(.55,1.,S.w)*.35);}
 else if(part>6.5||part>4.5&&part<5.5){a=mix(sun,${col('#ff9d0a')},smoothstep(.0,.35,1.-S.w)*.6);a+=a*uKey*.18;if(part>6.5)a=mix(a,ink,smoothstep(.80,.98,S.z)*.7);}
 else a=part>5.5?mix(night,blue,.4):mix(blue,si,.3+.2*step(.5,fract(S.y*8.)));
}else if(uSkin<1.5){vec3 blue=${col('#1a4cf0')},sky=${col('#3f8cff')},ink=${col('#0a0d26')},sun=${col('#ffd117')};wet=.7;rim=.4;
 float r=abs(fract(S.y*15.)-.5)*2.;
 if(part<.5){a=mix(blue,sky,smoothstep(.02,-.17,y)*.55);a=mix(a,sky,smoothstep(.30,.46,z)*.45);a*=.92+.14*lfN(vec2(z,y)*34.);
  float o=length(vec2(z+.070,y-.078)/vec2(.392,.176*(1.-.30*smoothstep(.0,.30,z)))),hole=length(vec2(z-.040,y-.030+.16*(z-.04))/vec2(.170,.070)),pal=smoothstep(1.03,.96,o)*smoothstep(.94,1.05,hole);
  pal=max(pal,smoothstep(.040,.026,abs(y-.165+.34*(z-.05)*(z-.05)*2.4))*smoothstep(.33,.29,z)*smoothstep(-.30,-.2,z));a=mix(a,ink,pal);
  float ye=smoothstep(.010,-.010,z+.330-1.35*abs(y));a=mix(a,sun,ye);
  float q=.5-z;a=mix(a,ink,lfLine(y,-.030-.32*q+2.4*q*q,.0036)*smoothstep(.080,.066,q)*.85);a=mix(a,ink,smoothstep(.0060,.0025,abs(z-.255+1.1*y*y))*smoothstep(.15,.11,abs(y))*.40);
  vec2 d=vec2(z-.352,y-.066);if(length(d)<.0440){a=lfEye(d,.0390,${col('#ffce63')},blue);wet=1.;}
 }else if(part<3.5){a=mix(sun,${col('#ffac0c')},r*.45);a=mix(a,ink,smoothstep(.10,.02,min(S.y,1.-S.y))*.95);a+=a*uKey*.14;}
 else if(part<4.5){a=mix(blue,sky,.35*r);a=mix(a,ink,smoothstep(.72,.90,S.z));}
 else{a=part>7.5?mix(blue,sun,.6*S.z):mix(mix(blue,sky,.5),sun,smoothstep(.47,.53,S.z+.03*sin(S.y*50.)));a*=.88+.2*r;}
}else{vec3 blue=${col('#1f56d8')},deep=${col('#152f86')},teal=${col('#27b6c9')},si=${col('#edf5f8')},ice=${col('#bfeaff')},ink=${col('#0c1430')};
 if(part>11.5){a=vec3(.95);add=vec3(.42,.52,.55)*(uUp+.25);wet=0.;rim=.2;if(part>12.5){float f=.5+.5*sin(S.z*75.+iK*9.);a=mix(uUp,vec3(1.),.6+.4*f);add*=.6*(1.-S.y*.6);}}
 else if(part<.5){a=mix(si,blue,smoothstep(-.012,.030,y));a=mix(a,deep,smoothstep(.030,.070,y));a=mix(a,teal,smoothstep(.014,.004,abs(y-.014))*.75);a*=.94+.12*lfN(vec2(z*50.,y*80.));vec2 sc=vec2(z*38.,y*38.);sc.x+=step(.5,fract(sc.y*.5))*.5;a*=1.-.14*smoothstep(.30,.5,length(fract(sc)-.5))*(1.-smoothstep(.5,1.3,fwidth(sc.x)))*step(z,.27);
  float q=.5-z;a=mix(a,ink,lfLine(y,.000-.20*q+1.6*q*q,.0036)*smoothstep(.078,.066,q)*.8);a=mix(a,deep,smoothstep(.006,.0025,abs(z-.262+1.6*y*y))*smoothstep(.062,.045,abs(y))*.55);
  vec2 d=vec2(z-.376,y-.014);if(length(d)<.0400){a=lfEye(d,.0355,${col('#e9f3ff')},si);wet=1.;}
 }else if(part>5.5){float n0=part<7.?10.:6.,r=abs(fract(S.y*n0)-.5)*2.;a=mix(${col('#3d78f2')},${col('#1b3fae')},smoothstep(.15,.95,S.z));a=mix(a,ice,smoothstep(.30,.10,1.-r)*.75);a=mix(a,ink,lfDot(vec2(S.y*n0+.5,S.z*5.),.24,.4)*.55);a=mix(a,ice,smoothstep(.88,.97,S.z)*.85);a+=a*uKey*.30;wet=.35;}
 else{float r=abs(fract(S.y*9.)-.5)*2.;a=mix(blue,ice,.25+.35*r);}
}`;
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'schools',pose:POSE,paint:PAINT.replaceAll('iK','vB.w'),head:HEAD,world:WORLD,clip:CLIP,uniforms:{uSkin:{value:skin}},step:.007,side:2});
/** speed: m/s; slot: the school's half size (side, height, length); flee: from here on they part before you. */
type Band={name:string;model:()=>ReturnType<typeof tunaModel>;skin:number;n:readonly [number,number,number];size:number;R:number;speed:number;slot:V3;flee:number;from:number;see:number;beat:number;amp:number;rush:number;low:number;dead:boolean;/** Its body (body.ts). */swim:Swims};
const TUNAS:Band={name:'tuna',model:tunaModel,skin:0,n:[7,5,3],size:1.42,R:12,speed:2.6,slot:[2.5,.8,2.6],flee:3.2,from:9,see:62,beat:5.2,amp:.75,rush:1.5,low:1.1,dead:false,swim:{cruise:2.6,bow:.9,push:6.4,brake:3.5,turn:1.9,quick:3.2,climb:.5,nod:1.1,lean:.32,most:.6,slip:.14,hold:3,bend:.45,bent:1.5,beat:18,span:.36}};
const TANGS:Band={name:'blue-tang',model:blueTangModel,skin:1,n:[8,6,3],size:.50,R:3.2,speed:.62,slot:[1.15,.62,.95],flee:1.7,from:5.5,see:34,beat:3.6,amp:.7,rush:.5,low:.30,dead:true,swim:{cruise:.62,push:4.5,brake:3,turn:3,quick:4.5,climb:.6,nod:2,lean:.2,most:.35,whirl:4.2,slip:.13,hold:3.6,bend:.45,bent:1.5,beat:15}};
const HERE={x:0,y:0,z:0},SPOT={x:0,z:0};
/** A company on its round: each has its own place in it and its own momentum; they part before you and close again. Tuna put on speed together when the ring reaches them; the tang all lie down on their side and play dead, then pop up again. */
function band(o:LifeOptions&{range?:number},k:Band):Life{
 const tier=o.tier??0,n=o.n??k.n[tier],at=o.at??[0,-5,0],R=o.range??k.R,size=o.scale??k.size,floor=o.floor??(()=>-1e3),seed=o.seed??1,turn=hash(seed*2.3)<.5?1:-1;
 const h=herd({name:k.name,floor:o.floor,built:once(k.name,k.model),material:look(o,k.skin),n,U:o.U,tier,r:.72*size,from:k.from,to:k.from*1.5,see:k.see,swim:{...k.swim,rocks:o.rocks,wide:.6*size,low:k.low*.85},/* the school parts before the lens by itself (`fear`): pushed aside once more it would end up in a stone */firm:true}),P=h.P,c0=o.U.uCam.value,small=.8+size*.9;
 // per fish: place x y z, speed x y z, yaw, bend, beat, own place in the company x y z, pitch, how dead it plays, floor: asked at x z, what it heard, own number
 const N=18,F=new Float32Array(n*N);let a=hash(seed)*6.283,dash=0,rest=3,act=-1,was=99;
 for(let i=0;i<n;i++){const j=i*N,b=i*2.39996+seed,y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),c=Math.cbrt(.30+.70*hash(i*1.3+seed));F[j+9]=Math.cos(b)*r*k.slot[0]*c;F[j+10]=y*k.slot[1]*c;F[j+11]=Math.sin(b)*r*k.slot[2]*c;const X=at[0]+Math.cos(a)*R,Z=at[2]+Math.sin(a)*R*.78;F[j]=X+F[j+9];F[j+2]=Z+F[j+11];F[j+1]=Math.min(-.6,Math.max(at[1]+F[j+10],floor(F[j],F[j+2])+k.low*1.3));F[j+6]=-a+(turn>0?0:Math.PI);F[j+8]=hash(i)*6.28;F[j+14]=1e9;F[j+17]=hash(i*5.1+seed);
  // nobody wakes in a stone (they stand where they woke until you are near)
  HERE.x=F[j];HERE.y=F[j+1];HERE.z=F[j+2];for(let q=0;q<4;q++)past(HERE,o.rocks,size*.62,1);F[j]=HERE.x;F[j+1]=Math.min(-.6,Math.max(HERE.y,floor(HERE.x,HERE.z)+k.low));F[j+2]=HERE.z;}
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){if(k.dead){if(act<0)act=0;}else dash=2.6;},update(t,dt,p){
  if(dt>0){/* bumped into one of them: tuna put on speed together, the tang play dead */for(let i=0;i<n;i++)if(h.news[i]){h.news[i]=0;if(!k.dead)dash=2.6;else if(act<0)act=.05;}
   dash=Math.max(0,dash-dt);a+=turn*dt*k.speed*(1+k.rush*Math.min(1,dash))/Math.max(R,1);if(a>6.28318530718)a-=6.28318530718;else if(a<-6.28318530718)a+=6.28318530718;if(act>=0){act+=dt;if(act>5.2){act=-1;rest=9+hash(t)*8;}}else rest-=dt;}
  let cx=at[0]+Math.cos(a)*R,cz=at[2]+Math.sin(a)*R*.78;const cy=at[1]+Math.sin(a*1.7+seed)*.6,gx=-Math.sin(a)*turn,gz=Math.cos(a)*.78*turn,gl=Math.sqrt(gx*gx+gz*gz)||1,fx=gx/gl,fz=gz/gl,ax=cx-c0.x,ay=cy-c0.y,az=cz-c0.z;
  // out of sight: they stand still and nothing is worked out
  if(ax*ax+ay*ay+az*az>(k.see+R)*(k.see+R)&&dt>0){h.mesh.visible=false;return;}
  SPOT.x=cx;SPOT.z=cz;bank(o,SPOT);if(BANK.wet>0){const q=Math.max(0,BANK.over+k.slot[0])+BANK.wet*3.6/* (they swing wider than their middle does) */;cx+=BANK.x*q;cz+=BANK.z*q;}
  const ux=p.x-cx,uy=p.y-cy,uz=p.z-cz,D=Math.sqrt(ux*ux+uy*uy+uz*uz);if(k.dead){if(act<0&&rest<0&&D<3&&was>=3)act=0;was=D;}
  const lx=c0.x-p.x,ly=c0.y-p.y,lz=c0.z-p.z,l2=lx*lx+ly*ly+lz*lz,lens=l2>.01&&l2<81,quick=1+k.rush*Math.min(1,dash),stony=!!o.rocks?.length,own2=(.65+size*.35)**2;
  for(let i=0;i<n;i++){const j=i*N,s=F[j+17],ox=F[j+9],oy=F[j+10],oz=F[j+11];
   if(dt>0){const tx=cx+fx*oz+fz*ox+.2*k.slot[1]*Math.sin(t*.6+i*1.9),tz=cz+fz*oz-fx*ox+.2*k.slot[1]*Math.cos(t*.55+i*1.3);let ty=cy+oy+.15*k.slot[1]*Math.sin(t*.5+i*2.7);
    // a tang goes down now and then to pick at the stone
    if(k.dead){const v=Math.sin(t*.33+i*2.2);if(v>.78&&F[j+16]>-900)ty+=(F[j+16]+.26-ty)*Math.min(1,(v-.78)*7)*(ty-F[j+16]<5?1:0);}
    // playing dead: over on its side it goes, one after the other
    const w=act-.05-.55*s;let dead=act<0?0:w<0?0:w<.35?w/.35:w<3.2+.7*s?1:0;dead=F[j+13]+(dead-F[j+13])*(1-Math.exp(-dt*(dead>F[j+13]?7:4)));F[j+13]=dead;
    let vx=(tx-F[j])*1.1+fx*k.speed*quick,vy=Math.min(k.speed*.6,Math.max(-k.speed*.6,(ty-F[j+1])*1.1)),vz=(tz-F[j+2])*1.1+fz*k.speed*quick;const m=lens?Math.min(1,Math.max(0,((F[j]-p.x)*lx+(F[j+1]-p.y)*ly+(F[j+2]-p.z)*lz)/l2)):0,dx=F[j]-p.x-lx*m,dy=F[j+1]-p.y-ly*m,dz=F[j+2]-p.z-lz*m,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,u=Math.min(1,Math.max(0,(d-k.flee*.4)/(k.flee*.6))),fear=(1-u*u*(3-2*u))*(1-.75*dead);
    if(fear>0){const q=fear*(k.dead?3.4:6)/d;vx+=dx*q;vy+=dy*q*.7;vz+=dz*q;}vx*=1-.92*dead;vz*=1-.92*dead;vy=vy*(1-.9*dead)-.10*dead;
    const lim=k.speed*quick*2+fear*3,v=Math.sqrt(vx*vx+vy*vy+vz*vz);if(v>lim){const q=lim/v;vx*=q;vy*=q;vz*=q;}
    const e=1-Math.exp(-dt*(2+fear*5));F[j+3]+=(vx-F[j+3])*e;F[j+4]+=(vy-F[j+4])*e;F[j+5]+=(vz-F[j+5])*e;HERE.x=F[j]+F[j+3]*dt;HERE.y=Math.min(-.45,F[j+1]+F[j+4]*dt);HERE.z=F[j+2]+F[j+5]*dt;if(stony)past(HERE,o.rocks,size*.62,dt*2.5);/* and nobody swims into you (asked only when it is so near: numbers handed over are thrown away) */const hx=p.x-HERE.x,hy=p.y-HERE.y,hz=p.z-HERE.z;if(hx*hx+hy*hy+hz*hz<own2)yieldTo(HERE,p,.65+size*.35,dt*2);F[j]=HERE.x;F[j+1]=HERE.y;F[j+2]=HERE.z;ROOM[0]=.76*size;ROOM[1]=dt;room(F,N,n,i);
    const bx=F[j]-F[j+14],bz=F[j+2]-F[j+15];if(bx*bx+bz*bz>(F[j+1]-F[j+16]<1?.0036:.03)){F[j+14]=F[j];F[j+15]=F[j+2];F[j+16]=floor(F[j],F[j+2]);}const low=F[j+16]+k.low;if(F[j+1]<low)F[j+1]+=(low-F[j+1])*Math.min(1,dt*9);
    const flat=Math.sqrt(F[j+3]*F[j+3]+F[j+5]*F[j+5]);if(flat>.08&&dead<.5){let g=Math.atan2(F[j+3],F[j+5])-F[j+6];g=(g-6.28318530718*Math.round(g/6.28318530718))*(1-Math.exp(-dt*(3.4+fear*6)));const most=5*dt;g=g>most?most:g<-most?-most:g;F[j+6]+=g;F[j+6]-=6.28318530718*Math.round(F[j+6]/6.28318530718);F[j+7]+=(Math.min(1.5,Math.max(-1.5,g/dt*.45))-F[j+7])*(1-Math.exp(-dt*5));}else F[j+7]*=Math.exp(-dt*4);
    F[j+12]+=(Math.min(.6,Math.max(-.8,Math.atan2(F[j+4],Math.max(flat,.35))))-F[j+12])*(1-Math.exp(-dt*3));F[j+8]=(F[j+8]+dt*(k.beat*(.55+.45*flat/k.speed))*(1-.9*dead))%6.28318530718;}
   const D=F[j+13];P[0]=F[j];P[1]=F[j+1];P[2]=F[j+2];P[3]=0;P[4]=F[j+6];P[5]=D*(s>.5?1.42:-1.42)+D*.10*Math.sin(t*2.1+i);const gx=F[j]-c0.x,gy=F[j+1]-c0.y,gz=F[j+2]-c0.z,g=Math.sqrt(gx*gx+gy*gy+gz*gz);P[6]=size*(.84+.32*s)*(g<small?.15+.85*ease(small*.35,small*.85,g):1);h.place(i);const q=i*4;h.iA[q]=F[j+8];h.iA[q+1]=k.amp*(1-.9*D)*(.8+.35*Math.min(1,dash));h.iA[q+3]=s;}
  h.show();}};}
export const createTuna=(o:LifeOptions&{range?:number}):Life=>band(o,TUNAS);
export const createBlueTang=(o:LifeOptions&{range?:number}):Life=>band(o,TANGS);
/** Flying fish: close under the surface on a wide round; every now and then, and when the ring reaches them, they put on speed, spread their wings and leave the water one after the other. */
const RUN=1.05,GLIDE=2.5,SINK=1.5,FLYER:Swims={cruise:1.7,push:9,brake:4.5,turn:2.2,quick:3.6,climb:.9,nod:2.5,lean:.25,most:.4,slip:.25,hold:6,bend:0,beat:26,low:.3};
export function createFlyingFish(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[7,5,3][tier],at=o.at??[0,-1.4,0],R=o.range??13,size=o.scale??.66,floor=o.floor??(()=>-1e3),seed=o.seed??1,turn=hash(seed*2.7)<.5?1:-1;
 const h=herd({name:'flying-fish',built:once('flying-fish',flyingFishModel),material:look(o,2),n,U:o.U,floor:o.floor,tier,r:.75*size,from:6,to:9.5,see:46,air:true,swim:FLYER}),P=h.P;
 // per fish: its place on the round, offset aside, offset in depth, since when it runs up (below 0: waits), beat, wings, where it broke the water x z, how long ago, height, pitch, own number, pushed aside x z, the floor: asked at x z, heard
 const N=17,F=new Float32Array(n*N);let next=2+hash(seed)*4;const a0=hash(seed+3)*6.283;for(let i=0;i<n;i++){const j=i*N;F[j]=a0-turn*((i+1)>>1)*.72/R-turn*i*.12/R;F[j+1]=(i%2?1:-1)*((i+1)>>1)*.62+(hash(i+seed)-.5)*.2;F[j+2]=-.16*(i%3);F[j+3]=-99;F[j+4]=i*1.7;F[j+8]=1;F[j+9]=-1.2;F[j+11]=hash(i*3.7+seed);F[j+14]=1e9;}
 const go_=(late:number)=>{next=11+hash(seed+late)*7;for(let i=0;i<n;i++)F[i*N+3]=-(((i+1)>>1)*.30+i*.06);};
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){if(F[3]<-50)go_(t);},update(t,dt,p){
  if(dt>0){/* bumped into one of them, all of them run up and fly */for(let i=0;i<n;i++)if(h.news[i]){h.news[i]=0;if(F[3]<-50){go_(t);/* the touched one first, the others after it */for(let k=0;k<n;k++){const a=F[k*N+14]-F[i*N+14],b=F[k*N+15]-F[i*N+15];F[k*N+3]=-.02-.13*Math.sqrt(a*a+b*b);}}}if((next-=dt)<0&&F[3]<-50)go_(t);}
  for(let i=0;i<n;i++){const j=i*N,s=F[j+11];let f=F[j+3],v=1.7,y=-1.05+F[j+2]+.10*Math.sin(t*.9+i*1.7),pitch=0,wing=0;
   if(f>-50){if(dt>0)F[j+3]=f+=dt;if(f>=0){const T_=GLIDE+.35*s;
     if(f<RUN){const u=f/RUN,q=u*u;v=1.7+4.7*u;y+=(-.02-y)*q;pitch=.34*u;}
     else if(f<RUN+T_){const u=(f-RUN)/T_,top=1.05+.55*s;v=6.4-1.2*u;y=top*4*u*(1-u);pitch=.30*(1-2*u);wing=u<.12?u/.12:u>.90?(1-u)/.10:1;}
     else if(f<RUN+T_+SINK){const u=(f-RUN-T_)/SINK,q=u*(2-u);v=5.2-3.5*q;y=y*q-.02*(1-q);pitch=-.34*(1-u);}
     else F[j+3]=-99;
     const over=F[j+9]>0;if(y>0!==over&&dt>0){F[j+8]=0;}}}
   if(h.hit[i]>wing)wing=h.hit[i];if(dt>0){F[j]+=turn*dt*v/R;F[j+4]=(F[j+4]+dt*(2.4+v*3.4)*(y>0?.15:1))%6.28318530718;F[j+5]+=(wing-F[j+5])*(1-Math.exp(-dt*14));F[j+8]=Math.min(1,F[j+8]+dt/1.15);F[j+10]+=(pitch-F[j+10])*(1-Math.exp(-dt*9));}
   const a=F[j],ca=Math.cos(a),sa=Math.sin(a),r=R+F[j+1];let X=at[0]+ca*r,Z=at[2]+sa*r*.80;const hx=-sa*turn,hz=ca*.80*turn;
   // room for you, and back
   if(dt>0){const ax=X+F[j+12]-p.x,az=Z+F[j+13]-p.z,ay=y-p.y,e=Math.sqrt(ax*ax+ay*ay+az*az)||1,g=1-Math.exp(-dt*3);if(e<1.7){const q=(1.7-e)/e*1.6*g;F[j+12]+=ax*q;F[j+13]+=az*q;}else{F[j+12]-=F[j+12]*g*.4;F[j+13]-=F[j+13]*g*.4;}}
   X+=F[j+12];Z+=F[j+13];const bx=X-F[j+14],bz=Z-F[j+15];if(bx*bx+bz*bz>.04){F[j+14]=X;F[j+15]=Z;F[j+16]=floor(X,Z);}const low=F[j+16]+.35;if(y<low)y=Math.min(low,-.15);F[j+9]=y;if(F[j+8]===0){F[j+6]=X;F[j+7]=Z;}
   P[0]=X;P[1]=y;P[2]=Z;P[3]=0;P[4]=Math.atan2(hx,hz);P[5]=0;P[6]=size*(.86+.28*s);h.place(i);const q=i*4;h.iA[q]=F[j+4];h.iA[q+1]=y>0?.12:Math.min(1.1,.42+v*.12);h.iA[q+2]=F[j+5];h.iA[q+3]=s;h.iB[q]=F[j+6];h.iB[q+1]=0;h.iB[q+2]=F[j+7];h.iB[q+3]=F[j+8];}
  h.show();}};}
