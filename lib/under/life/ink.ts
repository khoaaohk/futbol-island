/** Two soft ones, one program: the cuttlefish that looks at you and sends ripples of colour over its skin, and the nautilus of the deep that jets along shell first.
 *  Football idea, cuttlefish: the feint. Its skin says one thing and it goes the other way; show, then change. Nautilus: drop back with your face to the ball, step by step, never with your back to it. */
import type {Swims} from './body';
import {apart,ball,both,build,clamp,col,ease,hash,herd,leaf,len,lifeMaterial,loft,mover,once,past,sound,spread,through,wake,wrap,yieldTo,type Life,type LifeOptions,type Patch,type V3} from './kit';
import {TOSS} from './toss';
/** z, half width, height over the axis, depth under it, squareness, height of the axis: head, neck, cloak. */
const CUTTLE=[[.262,.012,.014,.014,1,-.004],[.250,.036,.030,.030,1,-.003],[.218,.062,.047,.044,1,0],[.172,.074,.056,.050,1,.002],[.132,.070,.052,.048,1,.002],[.104,.076,.053,.050,1,.002],[.088,.106,.068,.060,1,.002],[.030,.128,.080,.068,1,.003],[-.060,.138,.086,.072,1,.003],[-.160,.126,.077,.064,1,.002],[-.250,.092,.056,.048,1,0],[-.315,.046,.032,.028,1,0],[-.340,.006,.010,.010,1,0]] as const;
const HOOD=[[.198,.010,.014,.014,1,-.138],[.186,.046,.044,.046,1,-.140],[.150,.074,.074,.070,1,-.145],[.095,.094,.096,.088,1,-.154],[.040,.100,.106,.094,1,-.166],[-.020,.092,.100,.088,1,-.180]] as const;
/** A soft arm along a bent line: points, half width and half height at each. a = share along, b = share round, flex = share along. */
const arm=(part:number,pts:V3[],r:[number,number][],nu:number,nv:number,far=false):Patch=>{const n=pts.length-1,S=(u:number,v:number):V3=>{const c=through(pts,u*n),a=through(pts,Math.max(0,u-.02)*n),b=through(pts,Math.min(1,u+.02)*n),[w,h]=through(r,u*n),t=[0,1,2].map(i=>b[i]-a[i]),l=len(t[0],t[1],t[2])||1,x=t[0]/l,y=t[1]/l,z=t[2]/l,q=len(x,z)||1,s:V3=[z/q,0,-x/q],o:V3=[y*s[2],z*s[0]-x*s[2],-y*s[0]],k=v*Math.PI*2,C=Math.cos(k)*h,D=Math.sin(k)*w;return [0,1,2].map(i=>c[i]+o[i]*C+s[i]*D) as V3;};
 return {part,S,us:spread(0,1,nu),vs:spread(0,1,nv),...(far?{fu:[0,.5,1],fv:spread(0,1,3)}:{to:pts[0]}),skin:(u,v)=>[u,v,u]};};
export function cuttlefishModel(){const n=CUTTLE.length-1,side=(f:number)=>[.070,.020,-.050,-.130,-.210,-.280,-.325].map(z=>{let i=0;while(i<n-1&&CUTTLE[i+1][0]>z)i++;const k=(z-CUTTLE[i][0])/(CUTTLE[i+1][0]-CUTTLE[i][0]),w=CUTTLE[i][1]+(CUTTLE[i+1][1]-CUTTLE[i][1])*k;return [w*.94+f*(.070+.020*Math.sin((.070-z)*7.5)),-.006,z-f*(z<-.26?.050:.012)] as V3;});
 // eight arms held together in front, the two upper ones a little longer; part 20.. counts them
 const arms:Patch[]=[];for(let i=0;i<8;i++){const s=i%2?-1:1,r=Math.floor(i/2),a=[.95,.30,-.35,-1.05][r],x=Math.cos(a)*.040*s,y=Math.sin(a)*.030-.004,L=[1,.92,.94,1.02][r];arms.push(arm(20+i,[[x*.8,y*.8,.228],[x*1.25,y*1.2-.002,.300],[x*1.35,y*1.25-.018,.300+.085*L],[x*1.05,y*1.0-.044,.300+.145*L],[x*.75,y*.8-.058,.300+.196*L]],[[.017,.016],[.0165,.0155],[.0135,.012],[.0085,.0075],[.0018,.0018]],7,6,r===0||r===3));}
 return build([loft(0,CUTTLE,[0,1,2,3,4,5,6,6.6,7.4,8.2,9,10,11,n],18,[0,2,3,5,7,9,11,n],7),
 ...both((_s,m)=>({...leaf(3,side(0).map(m),side(1).map(m),20,2,1,true),fu:spread(0,1,5)})),...arms,
 ...both(s=>ball(2,[.064*s,.022,.176],[.022,.034,.035],6,12,0,[.060*s,.018,.172]))]);}
/** The shell: a coil in the plane x = 0, three times as wide after each turn. t = angle back from the lip. */
const LIP=-75*Math.PI/180,R0=.300,coil=(t:number)=>R0*3**(-t/(Math.PI*2));
export function nautilusModel(){const shell:Patch={part:30,S:(u,v)=>{const t=u,a=LIP-t,R=coil(t),w=v*Math.PI*2,c=Math.cos(w),s=Math.sin(w),r=R*(.590+.410*Math.sign(c)*Math.abs(c)**.94),x=R*.430*Math.sign(s)*Math.abs(s)**.88*(1-.12*c);return [x,Math.sin(a)*r,Math.cos(a)*r];},
  us:[...spread(0,Math.PI*2,24),...spread(Math.PI*2,Math.PI*3.1,5).slice(1)],vs:spread(0,1,16),fu:spread(0,Math.PI*2,8),fv:spread(0,1,6),skin:(u,v)=>[u,Math.min(v,1-v)*2,0]};
 const n=HOOD.length-1,arms:Patch[]=[];for(let i=0;i<16;i++){const a=i*2.39996,k=Math.sqrt((i+.6)/16),x=Math.cos(a)*.046*k,y=Math.sin(a)*.046*k-.144,L=.13+.06*hash(i*3.3),o=.6+k*.9;arms.push(arm(20+i,[[x*.8,y*.98,.176],[x*1.2+x*o*.5,y-.004+(y+.144)*o*.5,.176+L*.45],[x*1.4+x*o*1.3,y-.024+(y+.144)*o*1.1,.176+L]],[[.0085,.0085],[.0070,.0070],[.0022,.0022]],4,4));}
 return build([shell,ball(31,[0,.004,.004],[.030,.052,.052],4,8),loft(0,HOOD,[0,1,2,3,4,n],14,[0,1,3,n],6),...arms,...both(s=>ball(2,[.080*s,-.128,.108],[.021,.031,.032],6,12,0,[.076*s,-.130,.104]))]);}
/** iA: beat of the skirt (nautilus: of the arms), how hard, how lively the skin is 0..1, own number. iB: bend, upper arms raised (nautilus: arms spread), white flash. uSkin: 0 cuttlefish, 1 nautilus. */
const HEAD='uniform float uSkin;';
const POSE=/* glsl */`
vec3 pose(vec3 p,vec4 s){float A=iA.y,ph=iA.w*6.283,sx=sign(p.x);
 if(uSkin<.5){
  if(s.x>2.5&&s.x<3.5)p.y+=s.w*A*.030*sin(iA.x+p.z*21.)+s.w*.006;
  else if(s.x>19.5){float i=s.x-20.,up=step(i,1.5),f=s.w*s.w;p.y+=f*(.120*iB.y*up+.012*sin(uTime*1.6+i*1.3+ph));p.x+=f*(.012*sin(uTime*1.2+i*2.1+ph)+(mod(i,2.)<.5?1.:-1.)*(.030*iB.y*up+.012));p.z-=f*iB.y*up*.050;}
  else if(s.x<.5){float b=.5+.5*sin(uTime*1.9+ph),k=smoothstep(.09,.0,p.z)*smoothstep(-.34,-.1,p.z);p.xy*=1.+.030*b*k;}
  float h=p.z-.10;if(h>0.)p.x+=iB.x*h*h*1.1;else p.x+=iB.x*h*h*.7;
 }else if(s.x>19.5&&s.x<29.5+7.){float i=s.x-20.;if(s.x<36.&&s.x>19.5){float f=s.w*s.w;vec2 c=p.xy-vec2(0.,-.144);p.xy+=c*f*(iB.y*1.1-.25)+f*vec2(sin(uTime*1.3+i*1.9+ph),cos(uTime*1.1+i*2.7+ph))*.012*A;p.z-=f*iB.y*.030;}}
 return p;}`;
/* Cuttlefish: bands that travel forward over the back, quicker and brighter when somebody is close. Nautilus: flames over the older part, from the navel outwards; the new wall by the lip stays white. */
const PAINT=/* glsl */`
wet=.45;rim=.35;float k=vA.z,sd=sign(P.x);
if(uSkin<.5){vec3 cream=${col('#d9b3a8')},rose=${col('#c26a8a')},wine=${col('#5a1c4c')},violet=${col('#6a4cc0')},cyan=${col('#3cc4da')};
 if(part>1.5&&part<2.5){vec3 q=P-vec3(sd*.064,.022,.176);vec2 d=q.zy/.0335;float l=length(d),w=.17*cos(d.x*6.4)-.06,pu=smoothstep(.17,.11,abs(d.y-w))*smoothstep(.74,.66,abs(d.x));a=mix(${col('#fff0d8')},${col('#ffc58a')},smoothstep(.3,.85,l));a=mix(a,vec3(.006,.008,.02),pu);a=mix(a,wine*.5,smoothstep(.80,.88,l));
  a=mix(a,mix(rose,wine,.35),max(smoothstep(.93,1.,l),smoothstep(.34,.42,d.y-.10*abs(d.x))));a=mix(a,vec3(1.6),smoothstep(.17,.10,length(d-vec2(.30,.06))));wet=1.;rim=0.;}
 else{float g=lfN(P.xz*24.),f=lfN(P.xz*70.),up=part<.5?smoothstep(-.030,.020,P.y):1.,z=P.z,x=abs(P.x);
  float sp=.9+2.4*k,q=z*54.-uTime*sp*2.4+2.6*cos(x*17.)+1.3*g+vA.w*20.,w=fwidth(z)*54.,band=mix(smoothstep(-.22,.22,sin(q)),.5,smoothstep(1.2,2.6,w)),thin=mix(smoothstep(.55,.85,sin(q+2.6)),.2,smoothstep(1.,2.2,w));
  vec3 lead=mix(rose,mix(violet,cyan,.5+.5*sin(uTime*1.7+z*9.)),k*.60);a=mix(lead,wine,band*(.66+.28*k));a=mix(a,cream,thin*(1.-band)*.75);a*=.80+.26*g+.10*f;
  a=mix(a,cream,lfDot(P.xz*30.+vA.w*20.,.16,.7)*.60*step(part,.5)*step(z,.08));a*=1.-.30*smoothstep(.2,.9,M.y);
  if(part<.5){a=mix(cream*.96,a,up);a=mix(a,wine*.8,smoothstep(.010,.003,abs(z-.092+.5*x*x))*up*.55);a=mix(a,mix(rose,wine,.35),smoothstep(.13,.20,z)*up*.55);}
  else if(part<3.5){a=mix(a,wine,.25*step(.5,fract(S.y*30.)));a=mix(a,cyan,smoothstep(.20,.05,S.z)*.75);a=mix(a,cream,smoothstep(.72,.95,S.z)*.75);add+=cyan*smoothstep(.22,.04,S.z)*(.10+.22*k);}
  else{float bn=smoothstep(.22,.46,abs(fract(S.y*3.4-uTime*sp*.25)-.5));a=mix(mix(rose,cream,.30),wine,bn*.42+.30*(1.-S.y));a=mix(a,cream,smoothstep(.25,.05,abs(S.z-.5))*.65);a=mix(a,cyan,k*.25*(1.-bn));}
  a=mix(a,mix(cream,vec3(1.),.42)*(.66+.34*g+.22*(1.-band)+.10*f),clamp(vB.z,0.,1.)*.80);}
}else{vec3 pearl=${col('#e8dccf')},rust=${col('#bf3a29')},deep=${col('#741b28')},peach=${col('#eea585')},skin=${col('#dc8d72')};
 if(part>1.5&&part<2.5){vec3 q=P-vec3(sd*.080,-.128,.108);a=lfEye(q.zy,.0305,${col('#ffd9a0')},${col('#b5523f')});wet=1.;rim=0.;}
 else if(part>30.5)a=mix(deep,rust,.3);
 else if(part>29.5){float t=S.y,b=S.z,R=.300*exp(-t*.17485),g=lfN(vec2(t*9.,b*7.)),ln=lfN(vec2(t*46.,b*3.));wet=1.;rim=.6;
  float old=smoothstep(.75,1.75,t+.35*g),fl=sin(t*8.6+3.4*b*b+1.1*g),wd=mix(.15,-.55,smoothstep(.0,.55,b));float s=smoothstep(wd,wd+.30,fl)*old*(1.-smoothstep(.93,1.,b)*.6);
  a=pearl*(.92+.10*ln);a=mix(a,peach,.22*g*old);a=mix(a,mix(rust,deep,smoothstep(.3,.9,fl)*.55),s*.92);a*=1.-.05*smoothstep(.4,.6,abs(fract(t*15.)-.5));
  ao=mix(1.,.45,smoothstep(.55,.95,b));a=mix(a,mix(pearl,${col('#ffd5ea')},.5),smoothstep(.35,.0,t)*.35);add+=a*vec3(.05,.09,.12)*pow(1.-max(dot(n,V),0.),2.);}
 else if(part>19.5){a=mix(skin,pearl,.35+.45*S.z);a=mix(a,rust,step(.55,fract(S.y*7.))*.35);wet=.5;}
 else{float g=lfN(P.xz*34.),w=lfCell(P.xz*30.).x;a=mix(skin,rust,smoothstep(-.10,-.05,P.y)*(.55+.35*g));a=mix(a,pearl,smoothstep(.16,.04,w)*.35*smoothstep(-.12,-.06,P.y));a=mix(a,pearl,smoothstep(-.15,-.20,P.y)*.5);}
}`;
/** They go by their breath, face or shell first, any way (body.ts): a push, a glide. */
const CUTTLE_SWIMS:Swims={cruise:.6,push:7,brake:2,turn:1.7,quick:2.4,climb:0,nod:.8,lean:.16,most:.2,hover:5,hold:3,bend:.48,bent:.8,beat:22},SHELL_SWIMS:Swims={cruise:.4,push:3,turn:.9,quick:1.4,climb:0,nod:2,lean:.05,most:.1,hover:2,hold:3,bend:0,beat:1e3};
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'ink',pose:POSE,paint:PAINT,head:HEAD,uniforms:{uSkin:{value:skin}},step:.005,side:2});
/** The cuttlefish: hangs over the sand, turns its face to you and gives way backwards; the bands on its skin run faster the nearer you are. */
export function createCuttlefish(o:LifeOptions):Life{
 const tier=o.tier??0,n=o.n??[2,1,1][tier],at=o.at??[0,-5,0],size=o.scale??1.6,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'cuttlefish',built:once('cuttlefish',cuttlefishModel),material:look(o,0),n,U:o.U,floor:o.floor,tier,r:.55*size,from:8,to:12.5,see:46,swim:{...CUTTLE_SWIMS,rocks:o.rocks,wide:.5*size,low:.27*size}}),P=h.P,wide=.5*size,gap=1.05*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*2.7)*6.283;return {m:wake(mover(at[0]+Math.cos(a)*(.5+i),at[1]+i*.2,at[2]+Math.sin(a)*(.5+i),a),floor,.4*size),vx:0,vy:0,vz:0,turn:0,wild:0,up:0,flash:0,q:i*2.2,gx:0,gz:0,next:hash(seed+i)*3,s:seed+i*6.1,/** Seconds it still has a ball. */has:-1};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],m=c.m,dx=p.x-m.x,dy=p.y-m.y,dz=p.z-m.z,d=len(dx,dy,dz),near=1-ease(3,7,d),hi=clamp(1-(t-heard)/2.8,0,1),hit=h.hit[i];
   if(h.news[i]){/* a jet backwards, bands of light running over it, a puff of ink (bump.ts) */const q=len(dx,dz)||1;heard=t;if(h.news[i]===2)/* a pass: it takes it in its arms, all lights on */c.has=TOSS.cuttlefish.hold!;else{c.vx-=dx/q*2.8;c.vz-=dz/q*2.8;c.vy+=.7;}h.news[i]=0;}
   if(c.has>0&&(c.has-=dt)<=0){/* and blows it back to you: that pushes it off a little */const q=len(dx,dz)||1;c.vx-=dx/q*1.3;c.vz-=dz/q*1.3;}
   if((c.next-=dt)<0){c.next=4+hash(t+c.s)*5;const a=hash(t*1.3+c.s)*6.283,r=.4+hash(t*1.9+c.s)*1.7;c.gx=Math.cos(a)*r;c.gz=Math.sin(a)*r;}
   // it wants to be where it was going; you come closer than two metres and a half, and it backs off with its face to you
   sound(m,floor);const l=len(dx,dz)||1,f=Math.max(0,2.7-d),wx=clamp((at[0]+c.gx-m.x)*.5,-.4,.4)*(1-Math.min(1,f*2))-dx/l*Math.min(1.7,f*1.6),wz=clamp((at[2]+c.gz-m.z)*.5,-.4,.4)*(1-Math.min(1,f*2))-dz/l*Math.min(1.7,f*1.6),low=m.fy+.30*size,ty=Math.min(-.6,Math.max(at[1]+.12*Math.sin(t*.5+c.s),low+.1)),k=1-Math.exp(-dt*2.4);
   c.vx+=(wx-c.vx)*k;c.vz+=(wz-c.vz)*k;c.vy+=(clamp((ty-m.y)*.9,-.5,.5)-c.vy)*k;m.x+=c.vx*dt;m.z+=c.vz*dt;m.y+=c.vy*dt;if(m.y<low)m.y+=(low-m.y)*(1-Math.exp(-dt*5));if(m.y>-.5)m.y=-.5;past(m,o.rocks,wide,dt);if(i)apart(m,all[i-1].m,gap,dt);
   const v=len(c.vx,c.vz),to=near>.06?Math.atan2(dx,dz):v>.12?Math.atan2(c.vx,c.vz):m.yaw,g=clamp(wrap(to-m.yaw)*(1-Math.exp(-dt*2)),-1.7*dt,1.7*dt);m.yaw=wrap(m.yaw+g);c.turn+=((dt>0?clamp(g/dt*.6,-1,1):0)-c.turn)*(1-Math.exp(-dt*4));
   c.wild+=(Math.max(near,hi,1.2*hit)-c.wild)*(1-Math.exp(-dt*(1.8+14*hit)));c.up+=(Math.max(c.has>0?1.25:1.2*hit,ease(.45,.95,near)*(.75+.25*Math.sin(t*1.4+c.s)))-c.up)*(1-Math.exp(-dt*(1.6+14*hit)));c.flash+=((hi>0?Math.max(0,Math.sin(hi*19)):0)-c.flash)*(1-Math.exp(-dt*12));c.q=(c.q-dt*(3.6+v*5)*(c.vx*Math.sin(m.yaw)+c.vz*Math.cos(m.yaw)<-.1?-1:1))%6.28318530718;
   P[0]=m.x;P[1]=m.y+.025*Math.sin(t*1.1+c.s);P[2]=m.z;P[3]=-.05+.05*Math.sin(t*.7+c.s)+clamp(-dy*.06*near,-.2,.2);P[4]=m.yaw;P[5]=0;P[6]=size*(1-.12*i);h.place(i);const j=i*4;h.iA[j]=c.q;h.iA[j+1]=.75+Math.min(.5,v*.5);h.iA[j+2]=c.wild;h.iA[j+3]=hash(c.s);h.iB[j+1]=c.up;h.iB[j+2]=c.flash;}
  h.show();}};}
/** The nautilus: a push, a glide, a rock; shell first, so it sees where it has been. Near you it drops back with its face to you. */
export function createNautilus(o:LifeOptions):Life{
 const tier=o.tier??0,n=o.n??[3,2,1][tier],at=o.at??[0,-5,0],size=o.scale??1.9,floor=o.floor??(()=>-1e3),seed=o.seed??1,R=2.6;
 const h=herd({name:'nautilus',built:once('nautilus',nautilusModel),material:look(o,1),n,U:o.U,floor:o.floor,tier,r:.36*size,from:8,to:12.5,see:46,swim:{...SHELL_SWIMS,rocks:o.rocks,wide:.4*size,low:.40*size}}),P=h.P,wide=.4*size,gap=.95*size;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*1.9)*6.283;return {x:at[0]+Math.cos(a)*(1+i*.7),y:at[1]+(i-1)*.8,z:at[2]+Math.sin(a)*(1+i*.7),yaw:a,vx:0,vy:0,vz:0,rock:0,spin:0,beat:hash(seed+i*4)*2,open:.4,a,s:seed+i*3.9,fx:1e9,fz:0,fy:-1e3};});let heard=-9;for(const c of all){const y=floor(c.x,c.z)+.6*size;if(c.y<y)c.y=Math.min(-1,y);}
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,d=len(dx,dy,dz),near=1-ease(2.4,5,d),hi=clamp(1-(t-heard)/3,0,1),hit=h.hit[i];if(h.news[i]){/* in it goes, and the shell rocks like a buoy */h.news[i]=0;c.spin+=3.2;}
   c.a+=dt*.10;let gx=at[0]+Math.cos(c.a+i*2.1)*R-c.x,gz=at[2]+Math.sin(c.a+i*2.1)*R-c.z;if(near>0){gx-=dx*near*3;gz-=dz*near*3;}const l=len(gx,gz)||1,gy=Math.min(-1,at[1]+(i-1)*.8+.6*Math.sin(t*.16+c.s))-c.y;
   // its face looks back along the way it goes
   const to=near>.3?Math.atan2(dx,dz):Math.atan2(-gx,-gz),g=clamp(wrap(to-c.yaw)*(1-Math.exp(-dt*.9)),-.8*dt,.8*dt);c.yaw=wrap(c.yaw+g);
   if((c.beat-=dt)<0){c.beat=1.5+hash(t+c.s)*.9-near*.5;const push=(.62+.35*near)*Math.min(1,l*.7);c.vx+=gx/l*push;c.vz+=gz/l*push;c.vy+=clamp(gy*.6,-.4,.4);c.spin-=.9;}
   const drag=Math.exp(-dt*1.15);c.vx*=drag;c.vy*=drag;c.vz*=drag;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;sound(c,floor);const low=c.fy+.42*size;if(c.y<low)c.y+=(low-c.y)*(1-Math.exp(-dt*4));if(c.y>-1)c.y=-1;
   c.spin+=(-c.rock*14-c.spin*1.5)*dt;c.rock+=c.spin*dt;c.open+=((.35+.25*Math.sin(t*.7+c.s)+.5*hi+.25*near)*(1-hit)-.25*hit-c.open)*(1-Math.exp(-dt*(2+14*hit)));yieldTo(c,p,1.35,dt);past(c,o.rocks,wide,dt);for(let j=0;j<i;j++)apart(c,all[j],gap,dt);
   P[0]=c.x;P[1]=c.y;P[2]=c.z;P[3]=c.rock*.5;P[4]=c.yaw;P[5]=.05*Math.sin(t*.9+c.s);P[6]=size*(1-.13*i);h.place(i);const j=i*4;h.iA[j]=t;h.iA[j+1]=1;h.iA[j+2]=near;h.iA[j+3]=hash(c.s);h.iB[j+1]=c.open;}
  h.show();}};}
