/** Sea nettles and moon jellies: a striped bell that closes quickly and opens slowly, frilled arms and thin threads that trail after every beat. They look like
 *  glass without any blending: where the bell is clear the water behind it is worked out in the same program, so a cloud of them costs one pixel each, not ten.
 *  Football idea: rhythm; a sharp push, then a long easy release, like a one-touch passing circle. */
import {Group} from 'three';
import {build,col,ease,hash,herd,knocks,lifeMaterial,spread,through,type Life,type LifeOptions,type Patch,type V3,once,len} from './kit';
/** The bell from its crown over the rim and up inside (radius, height). */
const BELL=[[0,.350],[.10,.345],[.21,.318],[.32,.262],[.415,.175],[.475,.070],[.500,-.040],[.485,-.075],[.440,-.010],[.330,.110],[.180,.190],[0,.215]] as const;
export function jellyModel(){
 const N=BELL.length-1,p:Patch[]=[{part:0,S:(u,v)=>{const [r,y]=through(BELL,u),a=v*Math.PI*2,k=ease(.40,.50,r)*(1-ease(6.5,8.5,u)),f=Math.cos(a*8);return [Math.cos(a)*r*(1-.02*k*(1-f)),y+.030*k*(1-f)*(.2+.3*ease(3.5,6,u)),Math.sin(a)*r*(1-.02*k*(1-f))];},us:[0,1.5,3,4,5,6,7,8,9.5,N],vs:spread(0,1,32),fu:[0,2.5,5,6.5,N],fv:spread(0,1,8),skin:(u,v)=>[u<=6?through(BELL,u)[0]*2:u<7.1?1.1:-1,v*Math.PI*2,0]}];
 for(let i=0;i<4;i++){const b=(i+.5)*Math.PI/2,c=Math.cos(b),s=Math.sin(b);// the frilled arms round the mouth
  p.push({part:1,S:(u,v)=>{const w=(v-.5)*(.17*(1-u*.72))*(1+.4*Math.sin(u*9+i)),r=.055+.03*u,f=.045*Math.sin(u*30+i*2+v*2)*Math.abs(v-.5)*2*(1-.4*u);return [c*(r+f)-s*w,.17-1.15*u,s*(r+f)+c*w] as V3;},us:spread(0,1,12),vs:[0,.5,1],fu:[0,.45,1],fv:[0,1],skin:(u,v)=>[u,Math.abs(v-.5)*2,1.15*u],out:1});}
 for(let i=0;i<10;i++){const b=(i+.25)/10*Math.PI*2,l=1.35+.75*hash(i+3);p.push({part:2,S:(u,v)=>{const a=v*Math.PI*2,r=.0075*(1-u*.7);return [Math.cos(b)*.465+Math.cos(a)*r,-.03-l*u,Math.sin(b)*.465+Math.sin(a)*r];},/* many short pieces: they flow in curves (with 6 they were straight sticks with corners) */us:spread(0,1,11),vs:[0,1/3,2/3,1],to:[Math.cos(b)*.465,-.03,Math.sin(b)*.465],skin:u=>[u,0,l*u]});}
 return build(p);}
/** One beat (0..1): closes in a third of it, opens in the rest. The same sum in the program and here. */
const BEAT=(x:number)=>{x-=Math.floor(x);return x<.32?ease(0,.32,x):1-ease(.32,1,x);};
const POSE=/* glsl */`
// iA: beat, seed, lean x, lean z. iB: colours, glow, size of the beat, melt
float beat(float x){x=fract(x);return x<.32?smoothstep(0.,.32,x):1.-smoothstep(.32,1.,x);}
vec3 pose(vec3 p,vec4 s){float r=length(p.xz),A=iB.z;
 if(s.x<.5){float k=r*2.,c=beat(iA.x-.10*k)*A;p.xz*=1.-.34*c*k*k;p.y+=-.13*c*k*k*k+.045*c*(1.-k);p.y+=.012*sin(atan(p.z,p.x)*3.+uTime*.8+iA.y)*k*k;return p;}
 float d=s.w,c=beat(iA.x-.10-.22*d)*A,c0=beat(iA.x-.1)*A;
 if(s.x>1.5){/* a thread: what the rim does runs down it, later and softer the further down; two slow waves of its own on top of that, each thread's a little different */float g=atan(p.z,p.x),w=iA.y*6.+g*2.;vec2 o=vec2(cos(g),sin(g));
  p.xz*=(1.-.34*c*exp(-.8*d))*(1.-.42*smoothstep(0.,1.7,d));p.y+=-.13*c0+.13*(c0-c)*min(d,1.);
  float a=.135*pow(d,1.2),b=.04*smoothstep(.15,1.,d);p.xz-=o*.07*c*smoothstep(0.,.5,d)*exp(-.35*d);
  p.x+=a*sin(uTime*.95-d*2.3+w)+b*sin(uTime*1.55-d*4.9+w*1.7)-iA.z*d*d*.6;p.z+=a*cos(uTime*.8-d*2.0+w*1.3)+b*cos(uTime*1.35-d*4.4+w*2.1)-iA.w*d*d*.6;return p;}
 float w=iA.y*6.,a=.10*pow(d,1.25);p.y+=.11*(c0-c)*min(d,1.);p.x+=a*sin(uTime*.95-d*3.1+w)-iA.z*d*d*.6;p.z+=a*cos(uTime*.8-d*2.6+w*1.3)-iA.w*d*d*.6;return p;}`;
const PAINT=/* glsl */`
vec3 v=-V,back=waterTint(v);float kind=vB.x,glow=vB.y;
vec3 clearC=kind<.5?${col('#f7b765')}:kind<1.5?${col('#a9dcff')}:kind<2.5?${col('#ff9fc4')}:${col('#8df5e6')},dark=kind<.5?${col('#a53a12')}:kind<1.5?${col('#4f6fe0')}:kind<2.5?${col('#b02a78')}:${col('#1c8fb0')};
float fr=1.-abs(dot(n,V)),al;wet=0.;rim=0.;ao=1.;
if(part<.5){float r=S.y;
 if(r<0.||!gl_FrontFacing){a=mix(clearC,dark,.35);al=.55;}// inside the bell
 else{float ang=S.z*2.5465,f=abs(fract(ang)-.5)*2.,st;vec2 q=P.xz-v.xz*.10*(1.-r*.6);float rr=length(q)*2.;
  if(kind>.5&&kind<1.5){// a moon jelly: four rings glowing inside, fine canals
   float t=atan(q.y,q.x),pet=abs(rr-.46-.07*cos(t*4.)),ring=smoothstep(.085,.045,pet)*smoothstep(-.55,-.1,cos(t*4.))*1.15;st=ring;a=mix(clearC,dark,ring*.55);a+=vec3(.55,.35,.6)*ring*.5;a+=.25*lfLine(abs(sin(S.z*8.)),0.,.05)*smoothstep(.3,.9,r);al=.28+.66*min(ring,1.);}
  else{// a sea nettle: sixteen dark wedges from the crown to the rim, a freckle between
   st=smoothstep(1.-.62*r-.02,1.-.62*r+.10,f)*smoothstep(.14,.26,r);a=mix(clearC,dark,st*.92);a=mix(a,dark,lfDot(vec2(ang*1.5,r*9.),.16,.7)*.35);a=mix(a,dark,smoothstep(.13,.06,r)*.5);al=.34+.58*st;
   float in4=smoothstep(.30,.10,rr)*(.6+.4*cos(atan(q.y,q.x)*4.));a+=clearC*in4*.35;}
  al=mix(al,1.,smoothstep(.35,.95,fr)*.75);a+=clearC*smoothstep(.5,1.,fr)*.45;a=mix(a,clearC*1.25,smoothstep(.985,1.06,r)*.7);wet=.8;}
}else if(part<1.5){a=mix(mix(clearC,vec3(1.,.95,.9),.45),dark,S.z*.40*(.6+.4*sin(S.y*70.)));al=mix(.92,.35,S.y*S.y);a*=.8+.35*S.z;}
else{a=mix(dark,clearC,.45);al=mix(.95,.25,S.y);}
vec3 lit=max(uUp,uAhead);float dusk=1.-smoothstep(.05,.20,uUp.g);a=mix(a,a*.6+clearC*.62,dusk*.8);/* where little light comes they are the lamps */add=back*(1.-al)+a*al*(lit*.55+glow*(.30+.85*smoothstep(-6.,-24.,vP.y)+1.25*dusk))*(part<.5?1.:.8);a*=al*.62;`;
export type JellySpot=[x:number,y:number,z:number,size:number,kind:0|1|2|3];
/** No bell hangs in another one (owner, Dec 26 2026: animals of one group swam through each other); each sways a good half metre to every side. */
export const roomy=(s:JellySpot[])=>{for(let g=0;g<14;g++)for(let i=1;i<s.length;i++)for(let j=0;j<i;j++){const a=s[i],b=s[j],X=a[0]-b[0]||.01,Y=(a[1]-b[1])*.7,Z=a[2]-b[2],l=Math.sqrt(X*X+Y*Y+Z*Z),r=.62*(a[3]+b[3])+1.1;if(l<r){const k=(r-l)/l*.5;a[0]+=X*k;a[2]+=Z*k;b[0]-=X*k;b[2]-=Z*k;}}return s;};
export function createJellies(o:LifeOptions&{/** Where they hang (else a small cloud round `at`), size (radius .5 m at 1) and kind: 0 amber, 1 moon, 2 rose, 3 sea green. */spots?:readonly JellySpot[];/** How many may have the fine shape at once. */fine?:number}):Life&{settle(s:readonly JellySpot[]):void}{
 const tier=o.tier??0,at=o.at??[0,-6,0],seed=o.seed??1,spots:JellySpot[]=(o.spots??roomy(Array.from({length:o.n??6},(_,i):JellySpot=>[at[0]+(hash(seed+i*3)-.5)*9,at[1]+(hash(seed+i*3+1)-.4)*4,at[2]+(hash(seed+i*3+2)-.5)*9,.8+.7*hash(seed+i*7),(i%4) as 0|1|2|3]))).map(s=>[...s] as JellySpot);
 const n=spots.length,fine=tier>1?0:Math.min(n,o.fine??(tier?2:3)),mat=()=>{const m=lifeMaterial(o.U,{name:'jelly',pose:POSE,paint:PAINT,step:.01,side:2});m.uMelt.value=-1;return m;};
 /* both draws are the same animals: what bumped into one stays with it when it changes from one to the other */const K=knocks(n),built=once('jelly',jellyModel),H=herd({name:'jelly',knock:K,built:{near:built.near,far:built.near},material:mat(),n:Math.max(1,fine),U:o.U,floor:o.floor,tier:0,r:1.5}),F=herd({name:'jelly-far',floor:o.floor,knock:K,built:{near:built.far,far:built.far},material:mat(),n,U:o.U,tier:0,r:1.5});
 const root=new Group();root.name='life-jellies';root.add(F.mesh,H.mesh);H.mesh.visible=fine>0;
 const d=new Float32Array(n),order=Array.from({length:n},(_,i)=>i),lean=new Float32Array(n*2),off=new Float32Array(n*2);
 return {group:root,cost:{near:H.cost.near,far:F.cost.near,draws:2,kB:H.cost.kB},settle(s){s.forEach((q,i)=>{if(i<n)spots[i]=[...q] as JellySpot;});},dispose(){H.dispose();F.dispose();},update(t,dt,p){
  const c=o.U.uCam.value;for(let i=0;i<n;i++)d[i]=len(spots[i][0]-c.x,spots[i][1]-c.y,spots[i][2]-c.z);
  for(let i=1;i<n;i++){const v=order[i];let j=i-1;while(j>=0&&d[order[j]]>d[v]){order[j+1]=order[j];j--;}order[j+1]=v;}// nearest first; nearly sorted from frame to frame
  // the first ones too many for the fine shape set where it must have melted into the plain one
  const edge=Math.min(13,fine<n?d[order[fine]]:13),k=1-Math.exp(-dt*1.2);let f=0;
  for(let o1=0;o1<n;o1++){const i=order[o1],[x,y,z,s,kind]=spots[i],h=hash(i*1.7+seed),rate=.40+.16*h,b=t*rate/Math.sqrt(s)+h,near=o1<fine&&d[i]<edge;
   // a swimmer's push sends it gently aside
   const dx=x+off[i*2]-p.x,dz=z+off[i*2+1]-p.z,l=len(dx,y-p.y,dz),w=1-ease(.8,2.6,l);if(dt>0){off[i*2]+=(dx/Math.max(l,.2)*w*2.2-off[i*2]*(1-w))*k*(w>0?1:.25);off[i*2+1]+=(dz/Math.max(l,.2)*w*2.2-off[i*2+1]*(1-w))*k*(w>0?1:.25);}
   lean[i*2]=.16*Math.sin(t*.21+h*20)+.10*Math.sin(t*.47+h*9);lean[i*2+1]=.16*Math.cos(t*.18+h*31);
   const lag=BEAT(b-.12),X=x+off[i*2]+.6*Math.sin(t*.11+h*17),Y=Math.min(-.5,y+.55*Math.sin(t*.16+h*40)+.10*s*lag),Z=z+off[i*2+1]+.6*Math.cos(t*.09+h*23);
   const A=near?H:F,j=(near?f:o1-f)*4,hit=K.hit[i];A.who[j/4]=i;K.news[i]=0;A.put(j/4,X,Y,Z,lean[i*2+1],h*6.28,-lean[i*2],s);A.iA[j]=b%64;A.iA[j+1]=h;A.iA[j+2]=lean[i*2];A.iA[j+3]=lean[i*2+1];A.iB[j]=kind;/* touched it lights up and beats harder */A.iB[j+1]=.8+1.5*hit;A.iB[j+2]=1+.45*hit;A.iB[j+3]=near?ease(edge*.62,edge*.97,d[i]):0;if(near)f++;}
  H.mesh.count=f;F.mesh.count=n-f;if(n-f)F.show();if(f)H.show();H.mesh.visible=H.mesh.visible&&f>0;F.mesh.visible=F.mesh.visible&&n>f;H.material.uMelt.value=F.material.uMelt.value=-1;}};}
