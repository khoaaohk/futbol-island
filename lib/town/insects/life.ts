// Butterflies and bees by day, fireflies by night, for every place on the island that has flowers or a shady thicket: ONE pool, two draws at most, whatever the number of places.
//   const insects=createInsects(scene,{solids});insects.add({flowers:[...],glow:[...]});  each picture: insects.update(frame);  insects.dispose();
// What each butterfly wants next is decided here on a few numbers (Float32Arrays, nothing made per picture); wings, legs, the fireflies' curves and pulses are the shader's (shape.ts).
// They answer the player (REACT, Dec 31 2026): whoever runs or rides through sends the group up in a burst, a kicked ball too, and they come back one by one; whoever walks slowly passes; whoever stands still among
// the flowers gets a guest that circles and settles on the head (crown.ts) or the ball. Fireflies part, close again behind, and gather round one who rests (shape.ts AROUND).
// They sleep (no work, no draw) when no place lies within NEAR metres or none is in sight.
import * as T from 'three';
import {BEE,KINDS} from './kinds';
import {crown,worn} from './crown';
import {BEES,FLIES,GLOWS,SLOTS,bugsGeometry,bugsMaterial,glowGeometry,glowMaterial,newGlow,newPose,setPose,sheet} from './shape';
const {PI,abs,atan2,ceil,cos,floor,max,min,round,sign,sin,sqrt}=Math,/* Math.hypot makes garbage (300 bytes a call in V8), this does not */hypot=(a:number,b:number,c=0)=>sqrt(a*a+b*b+c*c);
export type Box={x0:number;x1:number;y0:number;y1:number;z0:number;z1:number};
/** A group of flowers. x, y, z its middle on the ground, r how far round it they circle; `on`: blossoms [x, y, z, radius], y where the feet stand. kinds: numbers into KINDS (all, if left out).
 *  box: a room they never leave (the glass, a hand's width inside). hive: where the bees come from. ground: how high the ground is (else y). */
export type Flowers={x:number;y:number;z:number;r:number;on:readonly (readonly [number,number,number,number])[];flies?:number;bees?:number;kinds?:readonly number[];box?:Box;hive?:{x:number;y:number;z:number};/** the blossoms are big bowls on one round bush this wide (the cliffs) */bush?:number;/** metres from which they are seen, if fewer than NEAR (behind glass) */reach?:number;ground?:(x:number,z:number)=>number};
/** Where fireflies rise: middle on the ground, radius, height of the glow; n of them. */
export type Glow={x:number;y:number;z:number;r:number;h:number;n?:number;box?:Box;ground?:(x:number,z:number)=>number};
export type Places={flowers?:readonly Flowers[];glow?:readonly Glow[]};
/** What stands in the way (a trunk): round, from `low` up to `top`. */
export type Solid={x:number;z:number;r:number;top:number;low?:number};
export type InsectFrame={dt:number;/** the player's feet */x:number;y:number;z:number;speed:number;camera:T.Camera;/** the picture's height in points */height:number;night:boolean;reduced:boolean;/** the player's figure (its head is looked up while a guest comes) and the ball */me?:T.Object3D|null;ball?:{x:number;y:number;z:number}|null;/** heat tier: from 2 on half as many */tier:number};
export type InsectOptions={/** what stands within r metres of a place; asked once a place, when one comes near */solids?:(x:number,z:number,r:number)=>readonly Solid[];/** pixels a wing on the painted sheet: 128, or 64 on a weak phone */cell?:number;/** false: no picture is painted (tests) */paint?:boolean;/** makes the programs before the first draw */compile?:(o:T.Object3D)=>unknown};
export const NEAR=45,DUSK=10;
const FULL=37,TAU=PI*2,OFF=0,FLY=1,LAND=2,SIT=3,FLEE=4,DANCE=5,HOVER=6,HOME=7,BURST=8,COME=9,PERCH=10;
/** Metres a second: from here on someone runs (a full stick is 3.7, a sprint 6); under this one stands; seconds of rest before a guest comes. */
const RUN=2.4,REST=.3,WAIT=1.7;
const step=(a:number,b:number,x:number)=>{const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t);},turn=(a:number)=>atan2(sin(a),cos(a));
type Spot={x:number;y:number;z:number};/** Metres to a place; up and down counts less. */const far=(p:Spot,f:InsectFrame)=>hypot(p.x-f.x,p.z-f.z,(p.y-f.y)*.7),clip=(v:number,a:number,b:number)=>max(a,min(b,v));
type Bloom=Flowers&{up:number;upAt:number;seen:Solid[]|null;live:number;used:Int8Array;solidAsked:boolean};type Lamp=Glow&{live:number};
export function createInsects(scene:T.Object3D,o:InsectOptions={}){
 const {g,parts,index}=bugsGeometry(),level=new Int8Array(SLOTS).fill(-1)/* how fine each is drawn now: -1 not */,P=newPose(),uBug={uP:{value:P},uPx:{value:new T.Vector2(.001,0)},uSheet:{value:null as T.Texture|null}},uGlow=newGlow(),mat=bugsMaterial(uBug),glowMat=glowMaterial(uGlow);
 const bugs=new T.Mesh(g,mat),glow=new T.Mesh(glowGeometry(),glowMat);bugs.name='insects';glow.name='insects-glow';for(const m of [bugs,glow]){m.frustumCulled=false;m.visible=false;m.renderOrder=m===bugs?6:7;m.matrixAutoUpdate=false;/* their places are the shader's: the sphere of these corners is a metre round the island's middle, so the low views' content gate (camViews/content.ts) took them for a small thing there and left them out of the picture further than ~130 m from it. They sleep by themselves */m.userData.landmark=true;scene.add(m);}
 const paint=o.paint===false?null:sheet(o.cell??128);let ready=o.paint===false,compiling=false;
 const blooms:Bloom[]=[],lamps:Lamp[]=[];
 // ---- a slot's numbers
 const F=()=>new Float32Array(SLOTS),I=()=>new Int16Array(SLOTS).fill(-1),x=F(),y=F(),z=F(),vx=F(),vy=F(),vz=F(),tx=F(),ty=F(),tz=F(),yaw=F(),pitch=F(),roll=F(),clock=F(),phase=F(),gl=F(),glT=F(),sitting=F(),life=F(),wing=F(),lead=F(),q=F(),lx=F(),ly=F(),lz=F(),due=F().fill(9)/* seconds until the fright reaches it */,big=F()/* 0..1: a guest, or one in the burst, is drawn larger, so that a phone shows it */,went=F().fill(-9)/* when it last burst up */,ox=F(),oy=F(),oz=F(),lap=F(),guest=new Uint8Array(SLOTS)/* 1 to the head, 2 to the ball, 3 only round */,soar=F(),bend=F(),cup=F(),face=F(),mode=new Uint8Array(SLOTS),kind=new Uint8Array(SLOTS),place=I(),seat=I(),mate=I(),left=I();
 const now=new Float64Array(1)/* this picture's seconds (a number handed to a function would be garbage) */,dice=new Int32Array([20261]);let t=0,night=-1,look=0,shownFlies=0,shownBees=0,danceIn=6,asleep=true;const R=()=>(dice[0]=(dice[0]*16807)%2147483647)/2147483647;
 /** Two who can frighten them, the player and the ball: x, y, z, their smoothed speed vector, speed, known. */const who=new Float64Array(16),/* the crown, or the ball; how far what is worn stands up */top=new Float32Array(4),lens=new Float32Array(6),/* seconds at rest, until the next guest, still at x, z; 1 while a guest's place holds */calm=new Float64Array(5);calm[1]=1;
 const frustum=new T.Frustum(),pm=new T.Matrix4(),ball=new T.Sphere(),near:Bloom[]=[],lit:Lamp[]=[];
 const groundAt=(p:Flowers|Glow,a:number,b:number)=>p.ground?p.ground(a,b):p.y;
 /** Under the glass they are the big ones of a butterfly house. */const ROOM=1.5,s0=(k:number)=>KINDS[kind[k]].span*(place[k]>=0&&blooms[place[k]].box?ROOM:1);
 const size=(k:number)=>k<FLIES?s0(k):.043;
 const unseat=(k:number)=>{if(seat[k]>=0&&place[k]>=0)blooms[place[k]].used[seat[k]]=0;seat[k]=-1;};
 /** The next point in the air: round the flowers, over them, inside the room, not at the player's. */
 function roam(k:number,p:Bloom,f:InsectFrame){const s=KINDS[kind[k]]??KINDS[0];for(let i=0;i<5;i++){const a=R()*TAU,d=p.box?1:sqrt(R())*(p.r+.9);if(p.box){/* in a room two of three keep the visitor company, 2 to 7 m off */const b=p.box,by=k%3>0,e=2+5*R();tx[k]=clip(by?f.x+cos(a)*e:b.x0+.4+R()*(b.x1-b.x0-.8),b.x0+.4,b.x1-.4);tz[k]=clip(by?f.z+sin(a)*e:b.z0+.4+R()*(b.z1-b.z0-.8),b.z0+.4,b.z1-.4);}else{tx[k]=p.x+cos(a)*d;tz[k]=p.z+sin(a)*d;}
   let top=-1e9;for(let j=0;j<p.on.length;j++){const w=p.on[j];if(hypot(w[0]-tx[k],w[2]-tz[k])<1.6)top=max(top,w[1]);}if(top<-1e8)top=groundAt(p,tx[k],tz[k])+.45;
   ty[k]=top+s.low+R()*(s.high-s.low);if(hypot(tx[k]-f.x,tz[k]-f.z)>1.7)return;}}
 /** A free blossom that is not at the player's feet. */
 function choose(k:number,p:Bloom,f:InsectFrame){const n=p.on.length;if(!n)return false;let i=floor(R()*n);if(p.box&&k%3>0)/* of five flowers the one nearest to the visitor */for(let j=0,b=1e9;j<5;j++){const e=floor(R()*n),w=p.on[e],d=abs(hypot(w[0]-f.x,w[2]-f.z)-3);if(!p.used[e]&&d<b){b=d;i=e;}}for(let j=0;j<n;j++,i=(i+1)%n){const w=p.on[i];if(p.used[i]||hypot(w[0]-f.x,w[2]-f.z)<(who[6]>.5?2.4:1.4))continue;unseat(k);seat[k]=i;p.used[i]=1;const h=size(k)*(k<FLIES?.13:.36);cup[k]=0;if(p.bush){/* big blossoms look out from their bush, the low ones most: one stands on the stamens, head up, its back to the open */const dx=w[0]-p.x,dz=w[2]-p.z,d=hypot(dx,dz)||1,c=cup[k]=clip(.44+(d/p.bush-.62)*1.44,.2,1),out=h+w[3]*.3;face[k]=atan2(-dx,-dz)+(R()-.5)*.5;lx[k]=w[0]+dx/d*sin(c)*out;ly[k]=w[1]+cos(c)*out;lz[k]=w[2]+dz/d*sin(c)*out;}
   else{const a=R()*TAU,r=w[3]*.3*R();lx[k]=w[0]+cos(a)*r;lz[k]=w[2]+sin(a)*r;ly[k]=w[1]+h;}return true;}return false;}
 function begin(k:number,i:number,f:InsectFrame,want:number){const p=blooms[i],ks=p.kinds;place[k]=i;p.live++;due[k]=9;guest[k]=big[k]=0;kind[k]=k<FLIES?(ks?ks[want%ks.length]:(want+i)%KINDS.length):BEE;q[k]=.12+.5*((k*7)%11)/11;life[k]=0;vx[k]=vy[k]=vz[k]=0;yaw[k]=R()*TAU;phase[k]=R()*TAU;gl[k]=0;glT[k]=R();mate[k]=-1;left[k]=2+floor(R()*4);seat[k]=-1;roll[k]=pitch[k]=0;
  /* every second one is found sitting, the others in the air */if(choose(k,p,f)&&(want%2===0||f.reduced)){x[k]=lx[k];y[k]=ly[k];z[k]=lz[k];mode[k]=SIT;sitting[k]=1;clock[k]=1+R()*(k<FLIES?KINDS[kind[k]].sit:2);wing[k]=1;}
  else{unseat(k);roam(k,p,f);x[k]=tx[k];y[k]=ty[k];z[k]=tz[k];roam(k,p,f);mode[k]=FLY;sitting[k]=0;clock[k]=2+R()*5;}}
 function end(k:number){unseat(k);const p=place[k];if(p>=0)blooms[p].live--;const m=mate[k];if(m>=0){mate[m]=-1;if(mode[m]===DANCE)mode[m]=FLY;}mate[k]=-1;guest[k]=0;place[k]=-1;mode[k]=OFF;life[k]=0;setPose(P,k,0,-999,0,0,0,0,0,0,0,0,0,0);}
 /** Which places are awake: the nearest three groups of flowers and two thickets within reach. Twice a second. */
 function nearest<P extends Spot>(out:P[],from:P[],n:number,f:InsectFrame){out.length=0;for(;n>0;n--){let best:P|null=null,bd=NEAR;for(const p of from){const d=far(p,f);if(d<bd&&d<((p as {reach?:number}).reach??NEAR)&&!out.includes(p)){bd=d;best=p;}}if(best)out.push(best);}}
 function assign(f:InsectFrame){const weak=f.tier>=2?.5:1;
  nearest(near,blooms,3,f);
  if(night<.9){let fl=0,be=0;for(const p of near){const i=blooms.indexOf(p);let a=min(FLIES-fl,ceil((p.flies??6)*weak)),b=min(BEES-be,ceil((p.bees??2)*weak));fl+=a;be+=b;
    for(let k=0;k<SLOTS;k++)if(place[k]===i){if(k<FLIES)a--;else b--;if((k<FLIES?a:b)<0&&life[k]>0)q[k]=-9;/* one too many now: it goes */}
    for(let k=0;k<SLOTS;k++){if(mode[k]!==OFF)continue;if(k<FLIES?a>0:b>0){const w=k<FLIES?a--:b--;begin(k,i,f,w-1);}}}}
  nearest(lit,lamps,2,f);
  /* a half of the fireflies belongs to a thicket until it has gone dark */for(let h=0;h<2;h++){const cur=half[h];if(cur&&lit.includes(cur))continue;if(uGlow.uShow.value[h]>.01)continue;const next=lit.find(p=>half[0]!==p&&half[1]!==p)??null;half[h]=next;if(next){anchor(h,next,weak);const b=next.box;uGlow.uRoom.value.set(b?[b.x0,b.x1,b.z0,b.z1]:[0,0,0,0],h*4);}}}
 const half:(Lamp|null)[]=[null,null];
 function anchor(h:number,p:Lamp,weak:number){const A=uGlow.uA.value,n=min(GLOWS/2,round((p.n??16)*weak)),solid=o.solids?.(p.x,p.z,p.r+1.5);for(let j=0;j<GLOWS/2;j++){const c=(h*GLOWS/2+j)*4;if(j>=n){A[c+1]=-999;A[c+3]=0;continue;}
   let X=0,Y=0,Z=0,reach=0;for(let e=0;e<8;e++){const a=(j*2.399963+R()*.5),d=p.r*sqrt((j+.4+R()*.4)/n);reach=.7+R()*.7;X=p.x+cos(a)*d;Z=p.z+sin(a)*d;if(p.box){const b=p.box;X=b.x0+.1+(b.x1-b.x0-.2)*R();Z=b.z0+.1+(b.z1-b.z0-.2)*R();reach=min(reach,min((b.x1-b.x0),(b.z1-b.z0))/2-.12);X=clip(X,b.x0+reach+.1,b.x1-reach-.1);Z=clip(Z,b.z0+reach+.1,b.z1-reach-.1);}
    /* the highest ground it may drift over, and no trunk in its round */let top=-1e9;for(let m=0;m<5;m++)top=max(top,groundAt(p,X+(m===1?reach:m===2?-reach:0),Z+(m===3?reach:m===4?-reach:0)));const up=reach*.36;Y=top+up+.2+R()*max(0,p.h-.5);if(p.box)Y=clip(Y,p.box.y0+up+.1,p.box.y1-up-.1);
    if(top>p.y+1.6&&!p.box||solid?.some(s=>Y-up<s.top&&Y+up>(s.low??-1e9)&&hypot(s.x-X,s.z-Z)<s.r+reach+.08)){reach=0;continue;}break;}
   A[c]=X;A[c+1]=reach?Y:-999;A[c+2]=Z;A[c+3]=reach;}}
 /** Off, away from whoever comes. */
 function flee(k:number,f:InsectFrame){const dx=x[k]-f.x,dz=z[k]-f.z,d=hypot(dx,dz)||1,p=blooms[place[k]];unseat(k);mode[k]=FLEE;clock[k]=1.5+R()*.8;const a=(R()-.5)*1.4,c=cos(a),s=sin(a),ux=(dx*c-dz*s)/d,uz=(dx*s+dz*c)/d;tx[k]=x[k]+ux*3.4;tz[k]=z[k]+uz*3.4;ty[k]=y[k]+.9+R()*.9;if(k>=FLIES)ty[k]=y[k]+.5+R()*.4;vy[k]+=.5;const m=mate[k];if(m>=0){mate[m]=mate[k]=-1;if(mode[m]===DANCE)mode[m]=FLY;}if(p.box){tx[k]=clip(tx[k],p.box.x0+.3,p.box.x1-.3);tz[k]=clip(tz[k],p.box.z0+.3,p.box.z1-.3);}}
 /** Where the player and the ball go: from their places alone, so it holds for every ride, the train, a fall and the jetpack. A leap (a teleport, a seat, the ball's return) is no speed. */
 function track(f:InsectFrame){const dt=max(.004,min(.25,f.dt));if(f.dt<=0)return;for(let r=0;r<2;r++){const s=r?f.ball:f,o=r*8;if(!s||r===0&&f.me?.visible===false){who[o+6]=who[o+7]=0;continue;}const dx=s.x-who[o],dy=s.y-who[o+1],dz=s.z-who[o+2];
   if(!who[o+7]||dx*dx+dy*dy+dz*dz>max(4,dt*dt*2500)){who[o+3]=who[o+4]=who[o+5]=0;who[o+7]=1;if(!r){calm[0]=0;held[1]=1;}}else{const w=min(1,dt*10);who[o+3]+=(dx/dt-who[o+3])*w;who[o+4]+=(dy/dt-who[o+4])*w;who[o+5]+=(dz/dt-who[o+5])*w;}
   who[o]=s.x;who[o+1]=s.y;who[o+2]=s.z;who[o+6]=sqrt(who[o+3]*who[o+3]+who[o+4]*who[o+4]+who[o+5]*who[o+5]);}
  if(!f.ball||hypot(who[8]-f.x,who[10]-f.z)<1.7)who[14]=0;/* at the feet it is no danger of its own */
  /* rest: the same spot, whatever the feet do */if(who[6]<REST&&who[7]&&hypot(f.x-calm[2],f.z-calm[3])<.14)calm[0]+=dt;else{calm[0]=0;calm[2]=f.x;calm[3]=f.z;calm[1]=max(calm[1],1);}calm[1]-=dt;}
 /** The fireflies' numbers: place, wake, rest (shape.ts AROUND). After a leap they let go where one was, then answer at the new place. */
 const held=new Float64Array([0,1,0,0,0,0,0])/* how far they answer, 1 = letting go, how near they came, how far round, metres ahead (smoothed twice: a stumble is no swerve) */;
 function follow(f:InsectFrame){const dt=now[0],{uMe,uTail,uGo,uRest,uWake}=uGlow,M=uMe.value,A=uTail.value,G=uGo.value,Q=uRest.value;
  if(f.me?.visible===false)held[1]=1;if(held[1]){held[0]-=dt/.4;if(held[0]<=0){held[0]=0;if(f.me?.visible!==false){held[1]=0;M.x=A.x=f.x;M.y=A.y=f.y+.8;M.z=A.z=f.z;}}}else{held[0]=min(1,held[0]+dt/.6);const w=min(1,dt*14);M.x+=(f.x-M.x)*w;M.y+=(f.y+.8-M.y)*w;M.z+=(f.z-M.z)*w;}
  const w=min(1,dt/.7);A.x+=(M.x-A.x)*w;A.y+=(M.y-A.y)*w;A.z+=(M.z-A.z)*w;let l=hypot(M.x-A.x,M.y-A.y,M.z-A.z);if(l>6){const c=1-6/l;A.x+=(M.x-A.x)*c;A.y+=(M.y-A.y)*c;A.z+=(M.z-A.z)*c;}A.w=held[0]*held[0]*(3-2*held[0]);
  if(!held[1]){const c=min(.24,2.2/(who[6]+.01));const v=min(1,dt*9);for(let i=0;i<3;i++)held[4+i]+=(who[3+i]*c-held[4+i])*v;G.x=M.x+held[4];G.y=M.y+held[5];G.z=M.z+held[6];}l=hypot(G.x-A.x,G.y-A.y,G.z-A.z);G.w=step(.5,2.4,l);
  const stay=calm[0]>1&&!held[1]&&(held[2]<=0||hypot(Q.x-f.x,Q.z-f.z)<.3);if(stay&&held[2]<=0){Q.x=f.x;Q.y=f.y+.8;Q.z=f.z;held[3]=0;}held[2]=max(0,min(1,held[2]+(stay?dt/4.5:-dt/1.7)));if(held[2]>0)held[3]+=dt*.5*held[2];Q.w=held[2]*held[2]*(3-2*held[2]);uWake.value.set(held[3],f.reduced?0:1);}
 /** Up and away: to its own side of the way someone comes, the alarm goes on to its neighbours. */
 function burst(k:number,r:number,tell:boolean){const o=r*8,p=blooms[place[k]],S=max(.01,hypot(who[o+3],who[o+5])),ex=who[o+3]/S,ez=who[o+5]/S,dx=x[k]-who[o],dz=z[k]-who[o+2],d=hypot(dx,dz)||1,c=ex*dz-ez*dx,side=c<0||c===0&&k%2?-1:1,m=mate[k];
  if(m>=0){mate[m]=mate[k]=-1;if(mode[m]===DANCE)mode[m]=FLY;}unseat(k);guest[k]=0;
  /* more up than out: on an upright phone hardly two metres to either side are in the picture */let ux=-ez*side*.75+dx/d*.6+(R()-.5)*.5,uz=ex*side*.75+dz/d*.6+(R()-.5)*.5;const l=hypot(ux,uz)||1,v=1.9+R()*.9;ux/=l;uz/=l;tx[k]=ux*v;tz[k]=uz*v;ty[k]=2.2+R()*.9;
  if(t-p.upAt>3||t<p.upAt)p.up=0;p.upAt=went[k]=t;bend[k]*=.5;mode[k]=BURST;clock[k]=.75+R()*.35;due[k]=9;soar[k]=0;left[k]=p.up++;/* its turn to come back */
  if(tell)for(let j=0;j<FLIES;j++)if(place[j]===place[k]&&j!==k&&mode[j]!==BURST&&mode[j]!==OFF&&abs(t-went[j])>4){const e=hypot(x[j]-x[k],y[j]-y[k],z[j]-z[k]);if(e<4.5)due[j]=min(due[j],.08+e*.17+R()*.08);}}
 /** Whoever comes near: runs, rides, is kicked; or only walks. True: this one is off. */
 function scare(k:number,f:InsectFrame){const dt=now[0],b=k>=FLIES;if(due[k]<9){due[k]-=dt;if(due[k]<=0){burst(k,who[14]>who[6]?1:0,false);return true;}}
  for(let r=0;r<2;r++){const o=r*8,S=who[o+6];if(!who[o+7]||r&&S<RUN)continue;const dx=x[k]-who[o],dz=z[k]-who[o+2],dy=y[k]-who[o+1],d=sqrt(dx*dx+dz*dz);if(d>9||dy<-1.2||dy>3.4)continue;
   if(S>=RUN&&!f.reduced&&!b){const e=1/(sqrt(who[o+3]*who[o+3]+who[o+5]*who[o+5])||1),ahead=(dx*who[o+3]+dz*who[o+5])*e,side=abs(dx*who[o+5]-dz*who[o+3])*e;if(ahead>-1&&side<2.1&&d<min(7,1.6+.26*S)||d<1.5){burst(k,r,true);return true;}continue;}
   if(r)continue;/* slow, a bee, or reduced motion: it makes way, no more */const near=b&&S>=RUN?min(3.2,1.2+S*.2):S>REST?1.2:.8;if(d<near&&mode[k]!==FLEE&&mode[k]!==HOME&&!guest[k]&&dy>-1&&dy<2.7){lead[k]+=dt;if(lead[k]*(1+S*.5)>d*.13){flee(k,f);return true;}}else if(d>near)lead[k]=0;}
  return false;}
 /** Someone rests among the flowers: the nearest one or two come. */
 function invite(f:InsectFrame){if(f.reduced||night>.1||f.tier>=3||!f.me||calm[0]<WAIT||calm[1]>0)return;const c=f.camera.matrixWorld.elements;if(hypot(c[12]-f.x,c[14]-f.z)<1.7/* the eye is at the head */)return;
  let have=0;for(let k=0;k<FLIES;k++)if(guest[k])have++;if(have)return;top[3]=worn(f.me);if(!crown(f.me,top[3],top))return;
  for(let n=0;n<2;n++){let best=-1,bd=5.5;for(let k=0;k<FLIES;k++){if(guest[k]||life[k]<1||q[k]<0||mode[k]!==SIT&&mode[k]!==FLY||place[k]<0||!near.includes(blooms[place[k]]))continue;const d=hypot(x[k]-f.x,(y[k]-top[1])*.6,z[k]-f.z)+(mode[k]===SIT?0:.8);if(d<bd){bd=d;best=k;}}
   if(best<0)break;const k=best,B=blooms[place[k]].box;/* no room for a round under the glass */if(B&&(f.x-B.x0<1.3||B.x1-f.x<1.3||f.z-B.z0<1.3||B.z1-f.z<1.3||top[1]+.6>B.y1))return;
   unseat(k);if(mode[k]===SIT)vy[k]=.4;/* the first to the head, or to the ball if it lies still at the feet; the second only looks */guest[k]=n?3:f.ball&&hypot(f.ball.x-f.x,f.ball.z-f.z)<1.3&&f.ball.y-f.y<.5&&R()<.12/* seldom: from behind the body hides it */?2:1;mode[k]=COME;clock[k]=14;lap[k]=-1;face[k]=R()<.5?-1:1;}
  calm[1]=16+R()*9;}
 /** The place a guest settles on, once a picture. False: it is gone, or it left with a jerk. */
 function host(f:InsectFrame){const X=top[0],Y=top[1],Z=top[2];if(!f.me||!crown(f.me,top[3],top))return false;return calm[0]>0&&hypot(top[0]-X,top[1]-Y,top[2]-Z)<max(.05,now[0]*2.2);}
 function visit(k:number,f:InsectFrame){const dt=now[0],s=KINDS[kind[k]],G=guest[k],m=mode[k],ball=G===2&&f.ball?f.ball:null,h=size(k)*(1+.5*big[k])*.13;clock[k]-=dt;
  if(m===PERCH){const Y=(ball?ball.y+.19:top[1])+h;const w=max(0,1-dt*5);ox[k]*=w;oy[k]*=w;oz[k]*=w;x[k]=(ball?ball.x:top[0])+ox[k];y[k]=Y+oy[k];z[k]=(ball?ball.z:top[2])+oz[k];vx[k]=vy[k]=vz[k]=0;/* a little across to the eye: its wings are seen as they open */yaw[k]=turn(yaw[k]+turn(atan2(x[k]-lens[0],z[k]-lens[2])+.8-yaw[k])*min(1,dt*1.2));sitting[k]=min(1,sitting[k]+dt*2);pitch[k]+=(.12-pitch[k])*min(1,dt*4);roll[k]*=1-min(1,dt*5);if(clock[k]<=0){guest[k]=0;mode[k]=FLY;clock[k]=2.5+R()*2;vy[k]=.35;gl[k]=0;roam(k,blooms[place[k]],f);}return;}
  sitting[k]=max(0,sitting[k]-dt*5);const dx=x[k]-f.x,dz=z[k]-f.z,d=hypot(dx,dz)||1,ringR=ball?1.15:.95,ringY=ball?f.y+.7:top[1]+.3+(G===3?.22:0);
  if(m===LAND){/* first over it, then down */const X=ball?ball.x:top[0],Y=(ball?ball.y+.19:top[1])+h,Z=ball?ball.z:top[2],ax=X-x[k],ay=Y-y[k],az=Z-z[k],e=hypot(ax,az),up=min(.24,e*.8),c=max(1,hypot(ax,ay,az)/.42);vx[k]+=(ax/c*20-vx[k]*8.6)*dt;vy[k]+=((ay+up)/c*20-vy[k]*8.6)*dt;vz[k]+=(az/c*20-vz[k]*8.6)*dt;if(e<.012&&abs(ay)<.014){mode[k]=PERCH;clock[k]=6+R()*4;ox[k]=-ax;oy[k]=-ay;oz[k]=-az;}}
  else{/* to the ring, then round: over the brow, never before the face */let a=atan2(dx,dz);const on=d<ringR+.45&&abs(y[k]-ringY)<.4;if(on||lap[k]>=0){if(lap[k]<0)lap[k]=0;const w=1.75*face[k];lap[k]+=abs(w)*dt;a+=w*.22;}
   const rise=(y[k]<ringY-.45&&d<ringR+.9)?.55:0/* from below: up outside first */,X=f.x+sin(a)*(ringR+rise),Z=f.z+cos(a)*(ringR+rise),Y=ringY+.05*sin(t*2.9+k),ax=X-x[k],ay=Y-y[k],az=Z-z[k],e=hypot(ax,ay,az)||1,v=min(2.1,e*4.2)/e,j=e>1?s.nervous*.6:.12,w=min(1,dt*5);
   vx[k]+=(ax*v+sin(t*5.3+k*5)*j-vx[k])*w;vy[k]+=(ay*v+sin(t*4.3+k)*j*.7-vy[k])*w;vz[k]+=(az*v+cos(t*4.7+k*3)*j-vz[k])*w;
   if(lap[k]>(G===3?9.5:G===2?5:6.6)&&(!ball||abs(turn(atan2(dx,dz)-atan2(ball.x-f.x,ball.z-f.z)))<.6)||clock[k]<=0){if(G===3||clock[k]<=0){guest[k]=0;mode[k]=FLY;clock[k]=1+R()*2;roam(k,blooms[place[k]],f);}else mode[k]=LAND;}}}
 function next(k:number,p:Bloom,f:InsectFrame){if(k>=FLIES){if(p.hive&&left[k]<=0){mode[k]=HOME;tx[k]=p.hive.x;ty[k]=p.hive.y;tz[k]=p.hive.z;return;}if(choose(k,p,f)){mode[k]=FLY;clock[k]=9;tx[k]=lx[k];ty[k]=ly[k]+.22;tz[k]=lz[k];}else{roam(k,p,f);mode[k]=FLY;clock[k]=2;}return;}
  mode[k]=FLY;roam(k,p,f);}
 /** Two in a dance: held to the round, and to each other. */
 function waltz(k:number){const o=mate[k];if(o<0)return;const n=min(1,now[0]*9),a=t*4.2+(k<o?0:PI),ax=tx[k]-x[k],ay=ty[k]-y[k],az=tz[k]-z[k],c=min(4.5,2.2/(hypot(ax,ay,az)||1));vx[k]+=(ax*c-sin(a)*.8-vx[k])*n;vz[k]+=(az*c+cos(a)*.8-vz[k])*n;vy[k]+=(ay*c*.8+.12-vy[k])*n;}
 /** Out of trunks, and not through the player. */
 function keepOff(k:number,p:Bloom,f:InsectFrame){const dt=now[0],wide=size(k)+.02;
  if(p.seen)for(let i=0;i<p.seen.length;i++){const s0=p.seen[i];if(y[k]>s0.top+.1||y[k]<(s0.low??-1e9)-.1)continue;const ax=x[k]-s0.x,az=z[k]-s0.z,d=hypot(ax,az)||1,R1=s0.r+wide;if(d<R1){const r=min(R1,d+dt*3.5);x[k]=s0.x+ax/d*r;z[k]=s0.z+az/d*r;vx[k]-=az/d*.9*dt*8;vz[k]+=ax/d*.9*dt*8;}}
  const h=y[k]-f.y;if(!(guest[k]&&mode[k]===LAND)&&h>-.3&&h<(guest[k]?top[1]-f.y+.08:2.35)){/* a soft wall round the body, and a hard one it hardly ever meets */const ax=x[k]-f.x,az=z[k]-f.z,d=hypot(ax,az)||1;if(d<1.05){const ux=ax/d,uz=az/d,v=vx[k]*ux+vz[k]*uz,to=(.95-d)*5+min(4,max(0,who[3]*ux+who[5]*uz));if(v<to){const a=(to-v)*min(1,dt*10);vx[k]+=ux*a;vz[k]+=uz*a;}if(d<.6){const r=min(.6,d+dt*min(3.5,(.6-d)*14));x[k]=f.x+ux*r;z[k]=f.z+uz*r;}}}
  /* nor right before the lens */const ax=x[k]-lens[0],ay=y[k]-lens[1],az=z[k]-lens[2],d2=ax*ax+ay*ay+az*az;if(d2<1.44){const d=sqrt(d2)||1,c=(1.2-d)*26*dt;vx[k]+=ax/d*c;vy[k]+=(ay/d+.5)*c;vz[k]+=az/d*c;}}
 /** On a flower. */
 function rest(k:number,p:Bloom,f:InsectFrame,dusk:boolean){const dt=now[0],b=k>=FLIES,s=KINDS[b?6:kind[k]],n1=k*1.7;
  clock[k]-=dt;sitting[k]=min(1,sitting[k]+dt*2.6);vx[k]=vy[k]=vz[k]=0;x[k]=lx[k];y[k]=ly[k];z[k]=lz[k];if(cup[k]>0)yaw[k]=turn(yaw[k]+turn(face[k]-yaw[k])*min(1,dt*3.5));pitch[k]+=((cup[k]||.12)-pitch[k])*min(1,dt*4);roll[k]*=1-min(1,dt*5);
   if(b&&!p.bush){/* it turns on the blossom as it feeds */yaw[k]+=sin(t*1.3+n1)*dt*1.1;const w=p.on[seat[k]];if(w){const a=t*.5+n1;lx[k]+=(w[0]+cos(a)*w[3]*.35-lx[k])*dt*1.6;lz[k]+=(w[2]+sin(a)*w[3]*.35-lz[k])*dt*1.6;}}
   if(clock[k]<=0&&!dusk&&!f.reduced){unseat(k);left[k]--;clock[k]=b?9:4+R()*6;if(b)next(k,p,f);else{mode[k]=FLY;roam(k,p,f);vy[k]=.7;gl[k]=0;glT[k]=1;}if(b&&left[k]<0)left[k]=2+floor(R()*4);vy[k]=max(vy[k],.35);}
}
 function fly(k:number,f:InsectFrame){const dt=now[0];const p=blooms[place[k]],b=k>=FLIES,s=KINDS[b?6:kind[k]],m=mode[k],n1=k*1.7;
  // the player and the ball (above)
  if(guest[k]&&(!calm[4]||guest[k]===2&&who[14]>.4))/* the first step: off */burst(k,0,false);else if(m!==BURST)scare(k,f);
  // dusk: each at its own time to its flower, and there it goes out
  const dusk=night>q[k]||q[k]<0;if(dusk&&guest[k]){guest[k]=0;mode[k]=FLY;}if(dusk){const e=mode[k];if(e!==SIT&&e!==LAND&&e!==FLEE&&e!==BURST&&seat[k]<0){if(choose(k,p,f))mode[k]=LAND;}else if(e===FLY&&seat[k]>=0)mode[k]=LAND;}
  const solid=dusk?(mode[k]===SIT||night>q[k]+.2||q[k]<0?0:1):1;life[k]+=(solid>life[k]?1:-1)*min(abs(solid-life[k]),dt/1.3);if(life[k]<=0&&dusk){end(k);return;}
  if(mode[k]===SIT){rest(k,p,f,dusk);return;}
  if(guest[k]){visit(k,f);if(mode[k]===PERCH)return;}else{sitting[k]=max(0,sitting[k]-dt*5);clock[k]-=dt;
  if(mode[k]===BURST){/* up, soon spent; then it waits for its turn over the flowers */const a=min(1,clock[k]*2.2),w=min(1,dt*9);vx[k]+=(tx[k]*a+sin(t*7+n1)*.3-vx[k])*w;vz[k]+=(tz[k]*a+cos(t*6+n1*3)*.3-vz[k])*w;vy[k]+=(ty[k]*a-vy[k])*w;if(clock[k]<=0){const turn_=left[k];left[k]=2+floor(R()*4);mode[k]=FLY;clock[k]=.1+turn_*.5+R()*.3;roam(k,p,f);}}
  else if(mode[k]===LAND){// a spring that comes to rest on the flower
   const K=b?34:20,C=b?11:8.6,ax=lx[k]-x[k],ay=ly[k]-y[k],az=lz[k]-z[k],h=hypot(ax,az),lift=min(.22,h*.55)/* first over it, then down */;const l=hypot(ax,ay,az),cap=max(1,l/(b?.5:.5+.4*min(1,max(0,l-1)/1.5)))/* from high up it comes down faster */;vx[k]+=(ax/cap*K-vx[k]*C)*dt;vy[k]+=((ay+lift)/cap*K-vy[k]*C)*dt;vz[k]+=(az/cap*K-vz[k]*C)*dt;
   if(h<.006&&abs(ay)<.008){mode[k]=SIT;clock[k]=b?1.4+R()*2.4:s.sit*(.6+R()*.9);left[k]--;}}
  else{let sp=b?1.35:s.speed,nv=b?.12:s.nervous;const M=mode[k];
   if(M===DANCE){const o2=mate[k];if(o2<0||clock[k]<=0){if(o2>=0){mate[o2]=-1;mode[o2]=FLY;roam(o2,p,f);}mate[k]=-1;mode[k]=FLY;roam(k,p,f);}else{/* two round each other, slowly up */const a=t*4.2+(k<o2?0:PI),r=.2+.05*sin(t*2.1),cx=(x[k]+x[o2])/2,cz=(z[k]+z[o2])/2;tx[k]=cx+cos(a)*r+(p.x-cx)*.1;tz[k]=cz+sin(a)*r+(p.z-cz)*.1;ty[k]=(y[k]+y[o2])/2+.12;}}
   if(M===FLEE)sp*=1.35;
   const ax=tx[k]-x[k],ay=ty[k]-y[k],az=tz[k]-z[k],d=hypot(ax,ay,az),v=sp*min(1,.25+d/(b?.5:.7)),j=nv*sp,e=1/(d||1),side=(sin(t*3.1+n1*3)+sin(t*5.3+n1*5)*.7)*j*.8,up=(sin(t*4.3+n1)+sin(t*2.3+n1*2)*.8)*j*.42,h=hypot(ax,az)||1;
   const w=min(1,dt*(b?5:3.2)),gv=-gl[k]*.22;/* a glide loses height */if(M===DANCE)waltz(k);else{vx[k]+=(ax*e*v-az/h*side-vx[k])*w;vz[k]+=(az*e*v+ax/h*side-vz[k])*w;vy[k]+=(ay*e*v+up+gv-vy[k])*w;}
   if(M===HOVER){if(clock[k]<=0)mode[k]=LAND;}
   else if(M===HOME){if(d<.1){life[k]=max(0,life[k]-dt*4);if(life[k]<=.02){/* in the hive: out again after a while */left[k]=3+floor(R()*4);clock[k]=0;life[k]=0;mode[k]=FLY;x[k]=tx[k];y[k]=ty[k];z[k]=tz[k];next(k,p,f);}}}
   else if(M!==DANCE&&(d<(b?.16:.3)||clock[k]<=0)){if(M===FLEE){if(clock[k]<=0){clock[k]=3+R()*4;next(k,p,f);}}
    else if(b&&seat[k]>=0&&d<.2){mode[k]=HOVER;clock[k]=.5+R()*.8;}
    else if(!b&&clock[k]<=0){if(choose(k,p,f)){mode[k]=LAND;}else{clock[k]=2+R()*3;roam(k,p,f);}}else next(k,p,f);}}}
  // never into anything: the ground, a trunk, the player, the glass
  const wide=size(k)+.02;/* half its span */x[k]+=vx[k]*dt;y[k]+=vy[k]*dt;z[k]+=vz[k]*dt;
  if(mode[k]!==LAND){if(((look+k)&3)===0||f.dt===0){const g0=groundAt(p,x[k]+vx[k]*.12,z[k]+vz[k]*.12)+.22;if(y[k]<g0)vy[k]+=min(3,(g0-y[k])*9);const up=g0-.2-y[k];if(up>0){if(f.dt===0)y[k]=g0-.2;else{/* a deck's edge ahead: it stops before it and climbs over; it was put on top in one picture (Jan 1 2027) */if(up>.3){vx[k]*=-.35;vz[k]*=-.35;}y[k]+=min(up,.03);}}}}
  keepOff(k,p,f);
  const B=p.box;if(B){x[k]=max(B.x0+wide,min(B.x1-wide,x[k]));y[k]=max(B.y0+wide,min(B.y1-wide,y[k]));z[k]=max(B.z0+wide,min(B.z1-wide,z[k]));}
  // it looks where it flies, leans into the turn
  const sv=hypot(vx[k],vz[k]);if(sv>.12&&!(mode[k]===LAND&&hypot((guest[k]?top[0]:lx[k])-x[k],(guest[k]?top[2]:lz[k])-z[k])<.05)){const want=turn(atan2(vx[k],vz[k])-yaw[k]),r=want*min(1,dt*7);yaw[k]=turn(yaw[k]+r);roll[k]+=(max(-.6,min(.6,-r/max(dt,.001)*.12))-roll[k])*min(1,dt*6);}else roll[k]*=1-min(1,dt*5);
  pitch[k]+=((b?.1:.3)+max(-.4,min(.5,vy[k]*.35))-pitch[k])*min(1,dt*5);}
 /** Writes its numbers for the shader (shape.ts setPose, here without a call: twelve numbers handed over would be garbage). */
 function pose(k:number,f:InsectFrame){const dt=now[0];const p=blooms[place[k]],w=(1-step(FULL,NEAR,far(p,f)));
  if(k>=FLIES){const ph=t*(f.reduced?0:61)+k,sit=sitting[k];let hover=mode[k]===SIT?0:sin(t*3.7+k)*.012;hover*=1-sit;const o0=k*12;P[o0]=x[k];P[o0+1]=y[k]+hover;P[o0+2]=z[k];P[o0+3]=.043*(.35+.65*w)*(w>0?1:0);P[o0+4]=yaw[k];P[o0+5]=pitch[k];P[o0+6]=roll[k];P[o0+7]=life[k]*w;P[o0+8]=(1-sit)*(.45+.75*sin(ph))+sit*.12;P[o0+9]=0;P[o0+10]=sit;P[o0+11]=BEE;return;}
  const s=KINDS[kind[k]],sit=sitting[k],flying=mode[k]!==SIT&&mode[k]!==PERCH,busy=mode[k]===FLEE||mode[k]===BURST||mode[k]===LAND||mode[k]===DANCE;
  // beats in bursts, then a glide on open wings
  glT[k]-=dt;if(glT[k]<=0){soar[k]=soar[k]||busy||R()>s.glide*1.5?0:1;glT[k]=soar[k]?.35+R()*1.5*s.glide:.6+R()*1.4;}if(busy)soar[k]=0;
  gl[k]+=(soar[k]-gl[k])*min(1,dt*7);const hz=s.hz*(mode[k]===BURST?1.4:mode[k]===FLEE?1.25:mode[k]===LAND?1.1:1)*(vy[k]>.3?1.1:1);if(flying)phase[k]=(phase[k]+dt*hz*TAU)%TAU;
  const a=phase[k]+.4*sin(phase[k]),down=mode[k]===LAND&&!guest[k]?max(0,1-hypot(lx[k]-x[k],ly[k]-y[k],lz[k]-z[k])/.45):0/* over the flower the wings stay up */,beat=.36+.42*down+s.amp*(1-.35*down)*sin(a),still=.3+.05*sin(t*2.3+k),air=beat+(still-beat)*gl[k];
  /* on the flower: slowly open, slowly shut, now and then held; the swallowtail trembles as it drinks */const o1=t*TAU/(s.breath*(f.reduced?1.8:1))+k*2.1,b0=sin(o1+.7*sin(o1*.37)),op=step(-.75,.8,b0)*(cup[k]>0?.58:1)/* over a bowl the wings stay half up */,rest=s.shut+(s.open-s.shut)*op+(kind[k]===2&&!f.reduced?.09*sin(t*31+k):0);
  const ang=air+(rest-air)*sit*sit*(3-2*sit),rate=dt>0?(ang-wing[k])/dt:0;wing[k]=ang;const lag=max(-1,min(1,rate/(s.hz*TAU*s.amp||1)));bend[k]+=(lag-bend[k])*min(1,dt*30);
  const bob=-sin(a)*(1-gl[k])*(1-sit)*min(.03,.1/s.hz);const o0=k*12;P[o0]=x[k];P[o0+1]=y[k]+bob;P[o0+2]=z[k];big[k]+=((guest[k]?1:mode[k]===BURST?.7:0)-big[k])*min(1,dt*2);P[o0+3]=s0(k)*(1+.5*big[k])*(.35+.65*w)*(w>0?1:0);P[o0+4]=yaw[k];P[o0+5]=pitch[k]+(1-sit)*(1-gl[k])*.1*cos(a);P[o0+6]=roll[k];P[o0+7]=life[k]*w;P[o0+8]=ang;P[o0+9]=bend[k]*(1-sit*.6);P[o0+10]=sit;P[o0+11]=kind[k];}
 function dance(p:Bloom,i:number){let a=-1;if(abs(t-p.upAt)<10)return false;/* first home, after a fright */for(let k=0;k<FLIES;k++)if(place[k]===i&&mode[k]===FLY&&life[k]>=1&&mate[k]<0&&seat[k]<0){if(a<0){a=k;continue;}if(hypot(x[a]-x[k],y[a]-y[k],z[a]-z[k])<1.7){mate[a]=k;mate[k]=a;mode[a]=mode[k]=DANCE;clock[a]=clock[k]=4.2+R()*2;return true;}}return false;}
 const inSight=(f:InsectFrame)=>{pm.multiplyMatrices(f.camera.projectionMatrix,f.camera.matrixWorldInverse);frustum.setFromProjectionMatrix(pm);for(const p of near){ball.center.set(p.x,p.y+1.2,p.z);ball.radius=p.r+3.5;if(frustum.intersectsSphere(ball))return true;}for(const p of half)if(p){ball.center.set(p.x,p.y+1.2,p.z);ball.radius=p.r+3;if(frustum.intersectsSphere(ball))return true;}return false;};
 const api={bugs,glow,
  /** More places; what comes back takes them out again. */
  add(l:Places){const a=(l.flowers??[]).map(p=>({...p,seen:null,up:0,upAt:-9,live:0,used:new Int8Array(p.on.length),solidAsked:false})),b=(l.glow??[]).map(p=>({...p,live:0}));blooms.push(...a);lamps.push(...b);look=0;
   return ()=>{for(const p of a){const i=blooms.indexOf(p);if(i<0)continue;for(let k=0;k<SLOTS;k++)if(place[k]===i)end(k);/* the others keep their numbers */blooms[i]={...p,on:[],flies:0,bees:0,x:1e9};}for(const p of b){const i=lamps.indexOf(p);if(i>=0)lamps.splice(i,1);for(const h of [0,1])if(half[h]===p){half[h]=null;uGlow.uShow.value[h]=0;}}};},
  update(f:InsectFrame){const dt=min(.05,max(0,f.dt));if(night<0)night=f.night?1:0;const was=night;night=f.night?min(1,night+f.dt/DUSK):max(0,night-f.dt/DUSK);
   if(look--<=0||was!==night&&(was===1||was===0)){look=30;assign(f);}
   if(near.length||lit.length)track(f);else who[7]=who[15]=0;
   let any=false;for(let k=0;k<SLOTS;k++)if(mode[k]!==OFF){any=true;const p=blooms[place[k]];if(!near.includes(p)){/* its place is out of reach: it is too small to be seen by now */if(hypot(p.x-f.x,p.z-f.z)>NEAR)end(k);else q[k]=-9;}}
   const lamp=night>.3&&(half[0]!==null||half[1]!==null);asleep=!any&&!lamp;if(asleep||!inSight(f)){bugs.visible=glow.visible=false;asleep=true;return;}
   if(!ready){if(paint){const e=paint.next();if(!e.done){bugs.visible=glow.visible=false;return;}if(e.value)/* asked again while the program is built: a finished painter answers nothing */uBug.uSheet.value=e.value;}if(o.compile&&!compiling){compiling=true;const on=()=>{ready=true;};Promise.all([o.compile(bugs),o.compile(glow)]).then(on,on);return;}if(compiling&&o.compile&&!ready)return;ready=true;}
   t=(t+dt)%3600;
   for(const p of near)if(!p.solidAsked){p.solidAsked=true;const l=o.solids?.(p.x,p.z,p.r+2.5);p.seen=l?.length?[...l]:null;}
   now[0]=dt;if(any){const c=f.camera.matrixWorld.elements;for(let i=0;i<3;i++)lens[i]=c[12+i]-c[8+i]*.45;invite(f);let g=0;for(let k=0;k<FLIES;k++)if(guest[k])g=1;calm[4]=g&&host(f)?1:0;danceIn-=dt;if(danceIn<=0){danceIn=7+R()*9;if(!f.reduced&&night<.1)for(const p of near)if(dance(p,blooms.indexOf(p)))break;}
    for(let k=0;k<SLOTS;k++)if(mode[k]!==OFF)fly(k,f);shownFlies=shownBees=0;for(let k=0;k<SLOTS;k++)if(mode[k]!==OFF){pose(k,f);if(k<FLIES)shownFlies=k+1;else shownBees=k-FLIES+1;}}
   else shownFlies=shownBees=0;
   /* legs and feelers from near, bare wings from afar: a quarter of the faces for most of them */{let same=true;const c=f.camera.matrixWorld.elements,lens=(f.camera as T.PerspectiveCamera).projectionMatrix.elements[5]*f.height/1400;for(let k=0;k<SLOTS;k++){let l=-1;if(mode[k]!==OFF&&P[k*12+3]>0){const d=hypot(x[k]-c[12],y[k]-c[13],z[k]-c[14])/max(.4,lens)/(k<FLIES?s0(k)/.13:.5),o1=level[k];l=d<(o1===0?4.6:4)?0:d<(o1===0||o1===1?9:8)?1:2;}if(l!==level[k]){level[k]=l;same=false;}}
    if(!same){const A=index.array as Uint16Array;let n=0;for(let k=0;k<SLOTS;k++)if(level[k]>=0){const q=parts[k][level[k]];A.set(q,n);n+=q.length;}index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true;g.setDrawRange(0,n);}bugs.visible=g.drawRange.count>0;}
   const proj=(f.camera as T.PerspectiveCamera).projectionMatrix.elements[5]*f.height/2/* points a metre at one metre */;uBug.uPx.value.x=.5/proj;
   glow.visible=lamp;if(lamp||uGlow.uShow.value[0]+uGlow.uShow.value[1]>0){uGlow.uT.value=t;uGlow.uNight.value=step(0,1,(night-.35)/.65);uGlow.uCalm.value=f.reduced?.35:1;follow(f);uGlow.uMe.value.w=1/proj;
    for(const h of [0,1]){const p=half[h],S=uGlow.uShow.value;if(!p){S[h]=0;continue;}const d=far(p,f),want=lit.includes(p)?1-step(FULL,NEAR,d):0;S[h]+=sign(want-S[h])*min(abs(want-S[h]),dt*1.2);if(S[h]<=0&&!lit.includes(p))half[h]=null;}}},
  /** For checks: what each one does. */
  peek(){return {t,night,asleep,flies:shownFlies,bees:shownBees,triangles:bugs.visible?g.drawRange.count/3:0,glowing:glow.visible,mode,kind,place,x,y,z,life,sitting,wing,uA:uGlow.uA.value,show:uGlow.uShow.value,guest,calm,who,top,vx,vy,vz,glow:uGlow,pose:P,half,mate};},
  dispose(){for(const m of [bugs,glow]){m.removeFromParent();m.geometry.dispose();}mat.dispose();glowMat.dispose();uBug.uSheet.value?.dispose();}};
 for(let k=0;k<SLOTS;k++)setPose(P,k,0,-999,0,0,0,0,0,0,0,0,0,0);return api;}
export type Insects=ReturnType<typeof createInsects>;
