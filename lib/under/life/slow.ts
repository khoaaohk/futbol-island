/** Three that hardly move from their place, one program: sea slugs in bright skirts, the giant clam that opens and closes, sea urchins that point at you.
 *  Football idea, sea slug: the skirt move; the body stays, everything around it dances. Giant clam: the back line; closes when somebody comes, opens when they are gone. Sea urchin: all face the ball, all the time. */
import {ball,both,build,clamp,col,ease,hash,herd,leaf,lifeMaterial,loft,once,ROW,spread,wrap,type Life,type LifeOptions,type Patch,type V3} from './kit';
import {TOSS} from './toss';
import {bubbles,edge,FOOTBALL,limb,RISE} from './parts';
/** Slug: z, half width, height over the axis, depth under it. The skirt goes round it. */
const SLUG=[[.320,.004,.004,.004,1,.044],[.312,.032,.026,.024,1,.044],[.270,.056,.054,.038,1,.044],[.180,.074,.078,.042,1,.046],[.060,.086,.090,.044,1,.048],[-.080,.086,.090,.044,1,.048],[-.200,.068,.072,.042,1,.046],[-.300,.038,.040,.034,1,.042],[-.372,.006,.008,.008,1,.036]] as const;
export function seaSlugModel(){const n=SLUG.length-1,w=(k:number)=>{const c=Math.cos(k),s=Math.sin(k);return [s*(.066+.012*c),-.030+c*.330] as const;};
 const skirt:Patch={part:3,S:(u,v)=>{const k=v*Math.PI*2,[x,z]=w(k),c=Math.cos(k),s=Math.sin(k),r=.145*u*(1-.30*Math.max(0,c));return [x+s*r,.030-.016*u+.026*u*u*Math.sin(k*11),z+c*r*.85];},us:[0,.33,.67,1],vs:spread(0,1,66),fu:[0,1],fv:spread(0,1,12),skin:(u,v)=>[u,v,u],out:-1};
 const plume=Array.from({length:8},(_,i):Patch=>{const a=(i+.5)*Math.PI/4,x=Math.sin(a),z=Math.cos(a),at:V3=[x*.018,.118,-.205+z*.018],e:V3=[-z,0,x],W=[.007,.016,.012,.019,.011,.002],L=(k:number)=>W.map((q,j)=>{const u=j/5;return [at[0]+x*(.075*u+.035*u*u)+e[0]*q*k,at[1]+.135*u-.050*u*u*u,at[2]+z*(.075*u+.035*u*u)+e[2]*q*k] as V3;});return {...leaf(5,L(1),L(-1),5,1,1),skin:(u,v)=>[u+i*2,v,u]};});
 return build([loft(1,SLUG,[0,1,1.6,2.3,3,3.7,4.4,5,5.6,6.3,7,n],14,[0,2,4,6,n],6),skirt,...plume,
 ...both((_s,m)=>limb(4,[m([.034,.105,.225]),m([.046,.160,.240]),m([.060,.215,.232])],[[.013,.013],[.017,.017],[.005,.005]],6,7,undefined,{skin:(u,v)=>[u,v,u]})),...both((_s,m)=>limb(4,[m([.026,.050,.295]),m([.056,.046,.345]),m([.082,.052,.372])],[[.013,.010],[.010,.008],[.002,.002]],4,6,undefined,{skin:(u,v)=>[u,v,u*.4]})),
 ...both(s=>ball(2,[.044*s,.092,.262],[.0115,.0135,.0135],5,10,0,[.03*s,.09,.25]))]);}
/** Clam. The two halves turn about the hinge (y = 0): flex = -1 the one, +1 the other, between them the soft body. Built half open. */
const HALF=.16,SHUT=-.330,WIDE=.250,FOLD=10;
const lipR=(k:number)=>.570*(1-.12*Math.abs(Math.sin(k)))*(1+.095*Math.cos(k*FOLD));
/** On a half: u from the hinge to the lip, k the angle in the half's own plane (0 = up), out: metres from the shell to the outside. */
const shellAt=(u:number,k:number,side:number,out=0):V3=>{const r=lipR(k)*u,fold=.052*u*Math.cos(k*FOLD),b=.285*Math.sin(Math.min(1,u*1.02)*2.35)*(1-.50*Math.abs(Math.sin(k))**1.6)+fold+out,x=Math.sin(k)*r*1.20,y=Math.cos(k)*r+.030,z=side*b,c=Math.cos(HALF),s=Math.sin(HALF);return [x,y*c-b*s,side*(b*c+y*s)];};
export function giantClamModel(){const K=1.36,p:Patch[]=[];
 for(const side of [1,-1]){p.push({part:0,S:(u,v)=>shellAt(u,(v*2-1)*K,side),us:[.04,.20,.38,.56,.72,.86,.95,1],vs:spread(0,1,46),fu:[.04,.45,.8,1],fv:spread(0,1,13),skin:(u,v)=>[u,v,side],out:side>0?-1:1});
  // the soft lip that lies over the shell's edge
  p.push({part:3,S:(u,v)=>{const k=(v*2-1)*K,q=shellAt(.985,k,side),w=[[-.125,-.140],[-.050,-.060],[.030,.004],[.048,.060],[.006,.100]],i=Math.min(3,Math.floor(u*4)),t=u*4-i,a=w[i],b=w[i+1],o=a[0]+(b[0]-a[0])*t,r=a[1]+(b[1]-a[1])*t,ed=1-.75*Math.abs(v*2-1)**5,wav=.018*Math.sin(v*62)*u;return [q[0]+Math.sin(k)*o*.9*ed,q[1]+Math.cos(k)*o*ed+wav,q[2]+side*(r+wav*.6)*ed];},us:[0,.25,.5,.75,1],vs:spread(0,1,46),fu:[0,.5,1],fv:spread(0,1,12),skin:(u,v)=>[u,v,side],out:side>0?1:-1});}
 // the body between them, sunk in the middle; flex goes from the one half to the other
 p.push({part:4,S:(u,v)=>{const s=u*2-1,k=(v*2-1)*K*.92,a=shellAt(.86,k,1),b=shellAt(.86,k,-1),t=u;return [a[0],(a[1]*t+b[1]*(1-t))-.115*(1-s*s)*(1-.6*Math.abs(v*2-1)),/* its edge a little inside the shell, or it shows through the folds */(a[2]-.055)*t+(b[2]+.055)*(1-t)];},us:spread(0,1,6),vs:spread(0,1,18),fu:[0,.5,1],fv:spread(0,1,6),skin:(u,v)=>[u,v,u*2-1],out:1});
 // its two openings, the pearl
 p.push(limb(6,[[.245,.300,0],[.255,.390,0],[.268,.450,0]],[[.058,.044],[.044,.036],[.050,.040]],4,10,undefined,{to:[.25,.25,0],ref:[0,0,1],skin:(u,v)=>[u,v,0]}),{...ball(2,[-.050,.440,0],[.080,.080,.080],9,14,0,[-.05,.3,0]),fu:undefined,fv:undefined,skin:()=>[0,0,0]} as Patch,...bubbles(9,[0,.520,0],.020,9));return build(p);}
export function seaUrchinModel(){const p:Patch[]=[ball(1,[0,.105,0],[.108,.088,.108],8,16,0)];p[0]={...p[0],fu:[0,.3,.55,.8,1],fv:spread(0,1,8),to:undefined,skin:(u,v)=>[u,v,0]};const N=92;
 for(let i=0;i<N;i++){const y=1-1.50*(i+.5)/N,r=Math.sqrt(Math.max(0,1-y*y)),a=i*2.39996,d:V3=[Math.cos(a)*r,y,Math.sin(a)*r],L=(.150+.075*hash(i*1.7))*(y<-.1?.75:1),b:V3=[d[0]*.100,.105+d[1]*.080,d[2]*.100],e:V3=[b[0]+d[0]*L,b[1]+d[1]*L,b[2]+d[2]*L],q:V3=Math.abs(y)>.8?[1,0,0]:[0,1,0],sk=(u:number,v:number):[number,number,number]=>[u,v,u];
  const s=limb(3,[b,[(b[0]+e[0])/2,(b[1]+e[1])/2,(b[2]+e[2])/2],e],[[.0095,.0095],[.0075,.0075],[.0008,.0008]],2,3,i%3===0?[1,3]:undefined,{ref:q,to:b,skin:sk});p.push(s);}
 return build(p);}
/** iA: slug: crawl, how hard the skirt goes, lifted off, own number; clam: how far open (radians a half), breath, bubbles, own number; urchin: -, stir, -, own number. iB: slug: bend, -, -, colours; urchin: which way you are (x y z in its own frame), how near; clam: -. uSkin: 0 slug, 1 clam, 2 urchin. */
const POSE=/* glsl */`${RISE}
vec3 pose(vec3 p,vec4 s){float w=iA.w*20.,sx=sign(p.x);
 if(s.x>8.5)return rise(p,s,iA.z,1.1);
 if(uSkin<.5){float up=iA.z,A=iA.y;
  if(s.x>2.5&&s.x<3.5){float k=s.z*6.28318,u=s.w,f=k*3.-uTime*(1.5+3.2*up)+w;p.y+=u*(.012+.105*A)*sin(f)+u*u*(.010+.03*A)*sin(k*7.+uTime*2.+w)+u*.030*up;p.xz*=1.+u*(.10*A*cos(f)-.04*up);p.y=max(p.y,mix(.004,-1.,min(1.,up*4.)));}
  else if(s.x>3.5&&s.x<4.5){p.x+=s.w*.018*sin(uTime*1.3+w+sx);p.z+=s.w*.020*sin(uTime*1.1+w);}
  else if(s.x>4.5&&s.x<5.5){float o=1.+.16*sin(uTime*1.2+w)*s.w;p.xz=vec2(p.x*o,(p.z+.205)*o-.205);p.y+=s.w*.012*sin(uTime*1.7+w+floor(s.y*.5));}
  float t=p.z;p.y+=(.006+.060*up)*sin(uTime*(1.6+1.6*up)+p.z*7.+w)*step(.02,p.y)*(.3+up);p.x+=iB.x*.30*(t*t-.05)+.010*sin(iA.x+p.z*8.);
 }else if(uSkin<1.5){float a=(mix(${SHUT.toFixed(3)},${WIDE.toFixed(3)},iA.x)-${HALF.toFixed(3)})*s.w,c=cos(a),n=sin(a);
  if(s.x>2.5&&s.x<3.5){float k=s.z*40.;p.z+=s.w*s.y*.012*sin(uTime*1.3+k*.5+w);p.y+=s.y*.012*sin(uTime*1.6+k*.7+w);float sq=1.-smoothstep(.35,.02,iA.x)*.70*s.y;p.z=mix(s.w*.02,p.z,sq);p.y-=smoothstep(.35,.02,iA.x)*.09*s.y;}
  else if(s.x>3.5&&s.x<4.5)p.y+=.012*sin(uTime*1.1+s.z*9.+w);
  else if(s.x>1.5&&s.x<2.5)p.y-=.20*smoothstep(.55,.15,iA.x);
  else if(s.x>5.5&&s.x<6.5){float o=1.+.10*sin(uTime*1.5+w)*s.y;p.xz=vec2((p.x-.25)*o+.25,p.z*o)*vec2(1.,mix(.35,1.,smoothstep(.10,.55,iA.x)));p.y-=.12*smoothstep(.55,.15,iA.x);}
  p.yz=vec2(p.y*c-p.z*n,p.z*c+p.y*n);
 }else if(s.x>2.5){float u=s.w;vec3 d=normalize(p-vec3(0.,.105,0.)),to=iB.xyz;float f=max(0.,dot(d,to));vec3 e=to-d*dot(d,to);p+=e*u*u*.105*iB.w*(.35+.65*f);float g=atan(d.x,d.z);p+=vec3(cos(g),0.,-sin(g))*u*u*(.012*sin(uTime*1.1+g*2.+w)+.055*iA.y*sin(uTime*7.-g*2.));p.y+=u*u*.010*sin(uTime*1.5+g*3.+w);p.y=max(p.y,.004);}
 return p;}`;
const PAINT=/* glsl */`
float z=P.z,y=P.y,sx=sign(P.x);wet=.6;rim=.40;
if(part>8.5){float e=max(dot(n,V),0.);a=vec3(.30,.55,.62);add=mix(uUp*1.5+.25,uAhead*.6,smoothstep(.15,.65,e))*.85+vec3(.8)*smoothstep(.86,.95,dot(n,normalize(uSunDir+V)));wet=1.;rim=.9;}
else if(uSkin<.5){float c=vB.w;vec3 bod=c<.5?${col('#ff3f8e')}:c<1.5?${col('#2447e8')}:${col('#fff4e6')},edg=c<.5?${col('#ffd23c')}:c<1.5?${col('#ffc916')}:${col('#ff6a1f')},spo=c<.5?${col('#fff3f6')}:c<1.5?${col('#8fd8ff')}:${col('#ff7d2a')},org=c<.5?${col('#ffb52e')}:c<1.5?${col('#ff7a1f')}:${col('#7a3fe0')},ink=${col('#241a3a')};
 if(part>1.5&&part<2.5){a=lfEye(S.yz,.0130,${col('#8fe0ff')},bod);wet=1.;rim=0.;}
 else if(part<1.5){float g=lfN(vec2(z*30.,P.x*40.));a=bod*(.90+.18*g);vec2 q=vec2(z,P.x)*vec2(17.,19.);if(c<.5)a=mix(a,spo,smoothstep(.030,.018,abs(P.x+.012*sin(z*26.)))*step(.06,y)*.9);else if(c<1.5){a=mix(a,ink,smoothstep(.012,.007,abs(abs(P.x)-.036-.004*sin(z*30.)))*.9);a=mix(a,edg,smoothstep(.010,.005,abs(abs(P.x)-.056))*step(.05,y)*.95);}else a=mix(a,spo,lfDot(q,.27,.45)*step(.05,y));
  a=mix(a,spo,lfDot(q*1.9+7.,.13,.6)*.5*step(c,1.5));float my=.050+3.*P.x*P.x;a=mix(a,ink,lfLine(y,my,.0030)*smoothstep(.026,.018,abs(P.x))*step(.28,z)*.9);}
 else if(part<3.5){float u=S.y,r=.5+.5*sin(S.z*69.115);a=bod*(.80+.35*r*u);a=mix(a,spo,smoothstep(.42,.20,abs(u-.42))*lfDot(vec2(S.z*44.,u*3.2),.26,.35)*.9);float e=smoothstep(.70,.78,u);a=mix(a,c<1.5&&c>.5?ink:spo,smoothstep(.62,.68,u)*(1.-e)*.8);a=mix(a,edg,e);a+=a*uKey*.10;}
 else{a=mix(org,edg,part<4.5?smoothstep(.1,.9,S.y)*.6:fract(S.y*.5)*1.4);if(part<4.5){float r=abs(fract(S.y*8.)-.5)*2.;a*=.78+.30*r;}else a=mix(a,spo,smoothstep(.55,.95,fract(S.y*.5)*2.)*.55);a+=a*uKey*.2;}
}else if(uSkin<1.5){vec3 she=${col('#dccaa6')},old=${col('#7d6640')},cor=${col('#d9708f')},blu=${col('#1f3df0')},vio=${col('#8a2be8')},cya=${col('#2ff0ff')},gol=${col('#e8c43a')},ink=${col('#160f38')};
 if(part>1.5&&part<2.5){vec3 q=normalize(P-vec3(-.050,.440,0.));vec2 f=sewn(q);float e=max(dot(n,V),0.);a=mix(${col('#e6d3dc')},mix(${col('#f29fd0')},${col('#86c8f2')},smoothstep(.2,.9,e)),.40)*.92;a=mix(a,${col('#3b4b9a')},f.y*.85);a=mix(a,${col('#5d5480')},smoothstep(.024,.010,f.x)*.8);wet=1.;rim=.6;}
 else if(part<.5){if(!gl_FrontFacing){a=mix(she,vec3(1.),.5);}else{float g=lfN(vec2(S.y*9.,S.z*30.)),r=.5+.5*cos((S.z*2.-1.)*1.42*6.5);a=mix(old,she,.35+.55*r);a*=.78+.30*g;float ring=abs(fract(S.y*8.+.06*sin(S.z*70.))-.5)*2.;a*=.82+.24*smoothstep(.0,.45,ring);a=mix(a,cor,smoothstep(.45,.75,lfN(vec2(S.y*4.+3.,S.z*11.)))*.55);a=mix(a,${col('#6f9f4a')},smoothstep(.56,.80,lfN(vec2(S.y*5.,S.z*16.+9.)))*.50);a=mix(a,vec3(.98,.93,.84),smoothstep(.90,.97,S.y)*.7);}wet=.15;rim=.2;}
 else{float u=part<3.5?S.y:part<4.5?abs(S.y*2.-1.):.8,k=part<5.5?S.z:S.z*.2+.6,g=lfN(vec2(u*5.+w0,k*22.)),h=lfN(vec2(u*11.,k*60.));
  a=mix(blu,vio,smoothstep(.25,.75,g));if(part<3.5){float st=.5+.5*sin(k*150.+5.*g);a=mix(a,cya,smoothstep(.62,.95,st)*smoothstep(.10,.45,u)*.55);a=mix(a,ink,smoothstep(.35,.0,u)*.45);float eg=smoothstep(.80,.92,u);a=mix(a,gol,eg*.75);a=mix(a,ink,lfDot(vec2(k*56.,u*4.+.5),.24,.3)*smoothstep(.72,.80,u)*.9);}
  else if(part<4.5)a=mix(a,cya,smoothstep(.55,.85,h)*.35);else a=mix(vio,gol,smoothstep(.55,1.,S.y));
  float sp=part<5.5?lfDot(part<3.5?vec2(k*64.,u*5.):vec2(k*26.,S.y*7.),.20,.5):0.;a=mix(a,cya,sp*.95);add=cya*sp*(.32+.14*sin(uTime*1.7+k*20.))+a*.07;wet=.9;}
}else{float c=vA.w*3.;vec3 b=c<1.?${col('#7d2bd6')}:c<2.?${col('#e02a4a')}:${col('#1f2f86')},t=c<1.?${col('#ff9df2')}:c<2.?${col('#ffd08a')}:${col('#7fe4ff')},ink=${col('#140d22')};
 if(part<1.5){float r=abs(fract(S.z*5.)-.5)*2.;a=mix(b*.55,b,r);a=mix(a,t,lfDot(vec2(S.z*30.,S.y*9.),.20,.2)*.75);a=mix(a,ink,smoothstep(.62,.9,S.y)*.6);}
 else{float u=S.y,q=abs(fract(u*3.2)-.5)*2.;a=mix(b*.75,b*1.15,u);a=mix(a,t,smoothstep(.48,.98,u)*.85);a=mix(a,mix(b,t,.6),smoothstep(.55,.9,q)*.35);add=t*.10*smoothstep(.75,1.,u);}
 wet=.8;}`.replaceAll('w0','vA.w*7.');
const look=(o:LifeOptions,skin:number)=>lifeMaterial(o.U,{name:'slow',pose:POSE,paint:PAINT,head:/* glsl */`uniform float uSkin;${FOOTBALL}`,uniforms:{uSkin:{value:skin}},step:.004,side:2});
/** Sea slugs, three, each in its own colours: they creep; come close, or let the ring pass, and one after the other lets go of the floor and dances. */
export function createSeaSlug(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[3,2,1][tier],at=o.at??[0,-4,0],R=o.range??1.1,size=o.scale??1,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'sea-slug',built:once('sea-slug',seaSlugModel),material:look(o,0),n,U:o.U,tier,r:.42*size,from:4.5,to:7,see:28,firm:true}),P=h.P;
 const all=Array.from({length:n},(_,i)=>{const a=hash(seed+i)*6.283,r=i?.75:.15,x=at[0]+Math.cos(a)*r,z=at[2]+Math.sin(a)*r;return {x,z,a:hash(seed+i*2.1)*6.283,turn:0,fx:1e9,fz:0,gy:0,dance:0,rest:1.4+i*1.6,up:0,wait:-1,s:seed+i*2.3};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(let i=0;i<all.length;i++)if(all[i].dance<=0)all[i].wait=.05+i*.55;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],dx=p.x-c.x,dy=p.y-c.gy-.3,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz),hit=h.hit[i];if(c.wait>0&&(c.wait-=dt)<=0)c.dance=.001;if(h.news[i]){/* off the floor, with its skirt in waves */h.news[i]=0;if(c.dance<=0||c.dance>.5)c.dance=.06;}
   if(c.dance>0){c.dance+=dt/(hit>0?3.6:5.6);if(c.dance>=1){c.dance=0;c.rest=8+hash(t+c.s)*9;}}else if(d<3.2&&(c.rest-=dt)<0)c.dance=.001;const k=c.dance,to=k>0?ease(0,.22,k)*(1-ease(.66,1,k)):0;c.up+=(Math.max(to,hit*.9)-c.up)*(1-Math.exp(-dt*(5+5*hit)));
   // creeps in a slow bend, back when it has gone far enough
   const X=at[0]-c.x,Z=at[2]-c.z,far=Math.sqrt(X*X+Z*Z),g=far>R?clamp(wrap(Math.atan2(X,Z)-c.a),-1,1)*.5:.28*Math.sin(t*.13+c.s*3);c.turn+=(g-c.turn)*(1-Math.exp(-dt));c.a+=c.turn*dt*(1+2.5*c.up);const v=(.045+.10*c.up)*dt;c.x+=Math.sin(c.a)*v;c.z+=Math.cos(c.a)*v;
   const fx=c.x-c.fx,fz=c.z-c.fz;if(fx*fx+fz*fz>.0009){const y=floor(c.x,c.z);if(c.fx>1e8)c.gy=y;else c.gy+=(y-c.gy)*.7;c.fx=c.x;c.fz=c.z;}
   for(let j=0;j<all.length;j++)if(j!==i){const b=all[j],X=c.x-b.x,Z=c.z-b.z,e=X*X+Z*Z;if(e<.42&&e>1e-6){const q=(.65-Math.sqrt(e))*dt*1.4/Math.sqrt(e);c.x+=X*q;c.z+=Z*q;}}
   P[0]=c.x;P[1]=c.gy+c.up*(.62+.09*Math.sin(t*2.1+c.s));P[2]=c.z;P[3]=c.up*.16*Math.sin(t*1.6+c.s);P[4]=c.a;P[5]=c.up*.20*Math.sin(t*1.3+c.s);P[6]=size*(1-.10*i);h.place(i);const j=i*4;h.iA[j]=(t*2)%6.28318530718;h.iA[j+1]=.10+.90*c.up;h.iA[j+2]=c.up;h.iA[j+3]=hash(c.s);h.iB[j]=c.turn;h.iB[j+3]=(i+Math.floor(hash(seed*1.3)*3))%3;}
  h.show();}};}
/** The giant clam: breathes with its lip; come near and it closes in three little jerks, wait and it opens wide and shows its pearl. The ring makes it clap. */
export function createGiantClam(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??1,at=o.at??[0,-4,0],size=o.scale??1.12,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'giant-clam',built:once('giant-clam',giantClamModel),material:look(o,1),n,U:o.U,tier,r:.7*size,from:6,to:9,see:42,firm:true}),P=h.P,all=Array.from({length:n},(_,i)=>{const a=hash(seed+i*2)*6.283,x=at[0]+(i?Math.cos(a)*2.2:0),z=at[2]+(i?Math.sin(a)*2.2:0);return {x,z,y:floor(x,z),yaw:hash(seed*2+i)*6.283,open:.8,shut:0,was:99,puff:0,clap:0,s:seed+i*1.9,/** A ball: seconds since it came (minus = none). */has:-1};});
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(){for(const c of all)c.clap=2.4;},update(t,dt,p){
  for(let i=0;i<all.length;i++){const c=all[i],dx=p.x-c.x,dy=p.y-c.y-.4,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<1.75&&c.was>=1.75){c.shut=2.6;c.puff=1;}if(h.news[i]===2){/* a ball falls in */c.has=0;c.shut=0;c.clap=0;h.news[i]=0;}if(h.news[i]){/* shut, at once */h.news[i]=0;c.shut=1.95;c.puff=1;c.clap=0;}c.was=d;c.shut-=dt;c.clap=Math.max(0,c.clap-dt);
   let to=.82+.07*Math.sin(t*.7+c.s)+.11*(1-ease(3,7,d));if(c.shut>0){const q=2.6-c.shut;to=q<.16?.55:q<.42?.48:q<.58?.26:q<.85?.22:.02;}if(c.clap>0){const q=(2.4-c.clap)%.8;to=q<.34?.04:.95;if(q<.1&&c.clap>.3)c.puff=1;}
   if(c.has>=0){/* wide open for it, then its lips are round the ball, it has a taste, and with a push out it goes (toss.ts) */const q=c.has,go=TOSS['giant-clam'].hold!;c.has+=dt;to=q<.2?.98:q<go-.14?.34+.10*Math.sin(q*17):1;if(q<go-.14&&c.has>=go-.14)c.puff=1;if(q>go+.7)c.has=-1;}
   c.open+=(to-c.open)*(1-Math.exp(-dt*(to<c.open?13:c.has>=0?17:c.clap>0?9:1.5)));c.puff=Math.max(0,c.puff-dt/1.7);
   P[0]=c.x;P[1]=c.y-.115*size;P[2]=c.z;P[3]=0;P[4]=c.yaw;P[5]=0;P[6]=size*(1-.25*i);h.place(i);const j=i*4;h.iA[j]=c.open;h.iA[j+1]=0;h.iA[j+2]=c.puff;h.iA[j+3]=hash(c.s);}
  h.show();}};}
/** Sea urchins, five in three colours: they creep a hand's breadth a minute; all their spines lean over to you, and the ring runs round them as a wave. */
export function createSeaUrchin(o:LifeOptions&{range?:number}):Life{
 const tier=o.tier??0,n=o.n??[5,4,2][tier],at=o.at??[0,-4,0],R=o.range??1.15,size=o.scale??1,floor=o.floor??(()=>-1e3),seed=o.seed??1;
 const h=herd({name:'sea-urchin',built:once('sea-urchin',seaUrchinModel),material:look(o,2),n,U:o.U,tier,r:.32*size,from:4,to:6.5,see:28,firm:true}),P=h.P,all=Array.from({length:n},(_,i)=>{const a=i*2.39996+seed,r=R*Math.sqrt((i+.3)/n),x=at[0]+Math.cos(a)*r,z=at[2]+Math.sin(a)*r;return {x,z,y:floor(x,z),yaw:hash(seed+i)*6.283,k:0,/** All its spines lean to the ball that sprang off it, and after it: so long still (s). */ball:0,big:.80+.45*hash(seed*3+i),c:((i+.5)/3%1)*.94+.03,s:seed+i*1.7};});let heard=-9;
 return {group:h.mesh,cost:h.cost,dispose:h.dispose,hear(t){heard=t;},update(t,dt,p){const e=t-heard,w=e<3.4?ease(0,.3,e)*(1-ease(2,3.4,e)):0;
  for(let i=0;i<all.length;i++){const c=all[i];let dx=p.x-c.x,dy=p.y-c.y-.1,dz=p.z-c.z,d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;const hit=h.hit[i];let near=1-ease(1.8,4.5,d);if(h.news[i]===2)c.ball=2.8;h.news[i]=0;
   if(c.ball>0){/* where it sprang off first, then to you: that is where it goes */c.ball-=dt;near=1.3*ease(0,.5,c.ball);const e=ease(2.3,1.5,c.ball),l=i*ROW,q=h.blow;dx=dx/d*e-q[l+12]*(1-e);dy=dy/d*e-q[l+13]*(1-e);dz=dz/d*e-q[l+14]*(1-e);d=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;}
   c.k+=(near-c.k)*(1-Math.exp(-dt*(2.2+10*hit)));const x=c.x+.05*Math.sin(t*.05+c.s*3),z=c.z+.05*Math.cos(t*.043+c.s*2),S=Math.sin(c.yaw),C=Math.cos(c.yaw);
   P[0]=x;P[1]=c.y+.012*size;P[2]=z;P[3]=0;P[4]=c.yaw;P[5]=0;P[6]=size*c.big;h.place(i);const j=i*4;h.iA[j]=0;/* all its spines stir */h.iA[j+1]=Math.max(w,hit);h.iA[j+2]=0;h.iA[j+3]=c.c;h.iB[j]=(dx*C-dz*S)/d;h.iB[j+1]=dy/d;h.iB[j+2]=(dx*S+dz*C)/d;h.iB[j+3]=c.k*(.85+.15*Math.sin(t*3+c.s));}
  h.show();}};}
