/**
 * What the Community Garden's animals do all day (?garden=1, Dec 31 2026; owner: "animals for the garden", "any animals added should move").
 *  - The cat walks the gravel ways, sits, washes, stretches, sleeps curled up in the shade, and follows a rolling ball with its eyes and head.
 *  - The rabbit hops, nibbles grass (never the crops), sits up to look, and bolts for cover when somebody runs.
 *  - The hedgehog comes out at dusk, trundles and sniffs along the beds, and curls up when one comes near.
 *  - The frog breathes beside the bird bath and leaps from stone to stone. A robin and sparrows (../life.ts lives for them) hop, peck and fly to the fence posts.
 * Every foot that stands is nailed to its place in the world until it steps (rig.ts finds the knees), so nothing slides; bodies lie on the slope of the lawn.
 * One mesh, one draw, at most BUDGET triangles; asleep beyond SLEEP m or out of view. No objects are made while it runs.
 */
import * as T from 'three';
import {BIRDS,bird,cat,frog,hedgehog,rabbit,type Body,type Kind} from './bodies';
import {Rig,clamp,ease,near} from './rig';
import {createGround,footing,lawn} from './ground';
import {createAnimals,MODES as BIRD_MODES,type AnimalFrame,type AnimalOptions,type Herd} from '../life';
import {BIRD_BATH} from '../../garden/gardenLife';
import {gardenLift} from '../../garden/lift';
import {lateLift} from '../../elevation';
const {sin,cos,hypot,min,max,abs,PI,floor,atan2,exp}=Math;
export const SLEEP=45,BUDGET=3000;
export type GardenFrame=AnimalFrame&{/** sunset or night: the hedgehog is about */dusk?:boolean};
export type GardenOptions=AnimalOptions&{/** a short line over the cat */say?:(text:string,x:number,y:number,z:number)=>void};
// ------------------------------------------------------------------ the numbers of a pose (they glide, each at its own pace)
/** height of the hips; how far hips, middle, chest, neck, head look down; bend to the side; neck and head to the side; head over; tail up, curl, wrap; ears back; eyes open;
 *  hind and fore feet forward of their place; fore and hind legs folded under; paw to the mouth; body forward; hedgehog's ball */
const Y=0,HP=1,MP=2,CP=3,NP=4,DP=5,BEND=6,NY=7,DY=8,DR=9,TP=10,TC=11,TW=12,EAR=13,EYE=14,HF=15,FF=16,TF=17,TH=18,PAW=19,ZS=20,CURL=21,NQ=22;
const PACE=[5,5,5,5,6,7,4,7,8,5,4,4,2.6,9,16,5,5,5,5,7,5,8];
export const MODES=['stand','walk','sit','wash','stretch','sleep','watch','nibble','upright','hop','bolt','sniff','curl','leap','home'] as const;type Mode=typeof MODES[number];
type Gait={stride:number;duty:number;trot:number;trotDuty:number;trotAt:number;lift:number;turn:number;bob:number};
const GAIT:Record<string,Gait>={cat:{stride:.42,duty:.62,trot:.62,trotDuty:.46,trotAt:1.1,lift:.045,turn:2.6,bob:.006},hedgehog:{stride:.145,duty:.58,trot:.22,trotDuty:.5,trotAt:.42,lift:.012,turn:3,bob:.003},rabbit:{stride:.2,duty:.6,trot:.2,trotDuty:.6,trotAt:9,lift:.02,turn:4,bob:0},frog:{stride:.1,duty:.6,trot:.1,trotDuty:.6,trotAt:9,lift:.016,turn:5,bob:0}};
/** When a foot leaves in the cycle: fore left, fore right, hind left, hind right. */
const WALK=[.25,.75,0,.5],TROT=[0,.5,.5,0];
const f8=8,PX=0,PY=1,PZ=2,SX=3,SY=4,SZ=5,GO=6,HEEL=7;
class Beast{
 rig:Rig;x=0;y=0;z=0;yaw=0;v=0;w=0;ph=0;mode:Mode='stand';t=0;dur=1;tx=0;tz=0;wx=0;wz=0;look=0;then:Mode='stand';wait=0;age=0;blink=2;ear=0;earT=1;lx=0;ly=0;lz=0;watch=0;still=0;shown=true;seen=false;cool=0;pace=0;spot=0;turned=0;miss=new Float64Array(4);pushX=0;pushZ=0;first=0;index=0;count=0;tris=0;
 Q=new Float64Array(NQ);G=new Float64Array(NQ);feet:Float64Array;field:Uint16Array|null=null;
 /** a hop: how far through, how long, how far, how high, from where, which way */u=0;T=0;D=0;H=0;x0=0;z0=0;yaw0=0;yaw1=0;ease=0;chain=0;up=0;
 constructor(readonly kind:Kind,readonly body:Body,readonly id:number){this.rig=new Rig(body);this.feet=new Float64Array(body.legs.length*f8);this.Q[EYE]=this.G[EYE]=1;for(let i=0;i<body.legs.length;i++)this.feet[i*f8+GO]=-1;}
}
/** Where they like to be. x, z. Each is moved to the nearest free spot. */
const CAT_SHADE=[[190.9,3.3],[228.6,1.6],[197.2,-26.6],[187.9,-32]] as const,CAT_SEAT=[[205.8,-12.2],[208.6,-9.4],[207.6,-22.4],[213.2,-11.4],[198.6,-22.6],[195.4,-11.2],[207.2,1.8]] as const;
const HARE=[[197.2,-27.4],[196.9,-17.6],[200.6,-22.6],[217.2,-27.6],[196.8,-6.4],[189.6,-22.6],[217.1,-16.2]] as const,COVER=[[228.9,-32.4],[188,-32.2],[230.2,-18.2],[228.6,2.4],[187.6,2.6]] as const;
const HOG=[[227,-22.6],[221.4,-22.5],[214,-22.5],[217,-27.4],[227.3,-28.6],[217,-15.6],[226.8,-11.4]] as const,HOME=[230.6,-24.3] as const,POND=[[215.2,-22.6],[217,-20.7],[218.9,-22.4],[216.9,-24.6],[213.4,-22.3]] as const;
/** Tops for the birds: the bath's rim, posts of the low fences. x, z, height over the lawn's zero. */
const POSTS:readonly (readonly [number,number,number])[]=[[217.40,-22.36,BIRD_BATH.rim],[216.66,-22.24,BIRD_BATH.rim],[217.08,-22.93,BIRD_BATH.rim],[186.7,-30.5,.92],[186.7,-28,.92],[186.7,-25.5,.92],[189.5,-34.4,.92],[192,-34.4,.92],[209.5,-34.4,.92],[212,-34.4,.92],[219.5,-34.4,.92],[222,-34.4,.92],[224.5,-34.4,.92],[186.7,-8.3,.92],[186.7,-3.7,.92]];
/** What the cat teaches when somebody dribbles or passes in front of it. Short: the bubble holds about 26 letters. */
export const CAT_LINES=['Eyes on the ball!','Watch it onto your foot','Head still, eyes on it'] as const;
export function createGardenLife(scene:T.Object3D,o:GardenOptions={}){
 let seed=20261231;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;},V2=new Float64Array(2),V3=new Float64Array(3),W3=new Float64Array(3);
 const G=createGround(o.solids??[],o.people),sun=o.sun??{x:-.6,y:1,z:-.4};
 // ---- the bodies, one after the other in one skin
 const beasts:Beast[]=[new Beast('cat',cat(),0),new Beast('rabbit',rabbit(),1),new Beast('frog',frog(),2),new Beast('hedgehog',hedgehog(),3),new Beast('bird',bird(BIRDS.robin),0),new Beast('bird',bird(BIRDS.cock),1),new Beast('bird',bird(BIRDS.hen),2),new Beast('bird',bird(BIRDS.hen),3)],[puss,hare,toad,hog]=beasts;
 let corners=0,bones=0,faces=0;for(const b of beasts){b.first=bones;b.index=faces;b.count=b.body.ix.length;b.tris=b.body.tris;bones+=b.rig.n;corners+=b.body.p.length/3;faces+=b.count;}
 const pos=new Float32Array(corners*3),nor=new Float32Array(corners*3),col=new Float32Array(corners*4),bi=new Uint8Array(corners*4),bw=new Float32Array(corners*4),all=new Uint16Array(faces),shades:number[]=[];{let c=0;for(const b of beasts){const B=b.body,n=B.p.length/3,sh=B.names.shade;pos.set(B.p,c*3);nor.set(B.n,c*3);col.set(B.c,c*4);for(let i=0;i<n;i++){bi[(c+i)*4]=b.first+B.b[i*2];bi[(c+i)*4+1]=b.first+B.b[i*2+1];bw[(c+i)*4]=B.w[i*2];bw[(c+i)*4+1]=B.w[i*2+1];if(B.b[i*2]===sh&&B.c[i*4+3]===1)shades.push(c+i);}for(let i=0;i<b.count;i++)all[b.index+i]=B.ix[i]+c;c+=n;}}
 const geo=new T.BufferGeometry(),tint=new T.BufferAttribute(col,4),index=new T.BufferAttribute(new Uint16Array(faces),1);geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));geo.setAttribute('color',tint);geo.setAttribute('skinIndex',new T.BufferAttribute(bi,4));geo.setAttribute('skinWeight',new T.BufferAttribute(bw,4));geo.setIndex(index);geo.setDrawRange(0,0);
 const paint=new T.MeshLambertMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,forceSinglePass:true});paint.name='garden-animals';/* as ../shape.ts: what is drawn over the picture leaves its own alpha alone */paint.blending=T.CustomBlending;paint.blendEquation=T.AddEquation;paint.blendSrc=T.SrcAlphaFactor;paint.blendDst=T.OneMinusSrcAlphaFactor;paint.blendSrcAlpha=T.ZeroFactor;paint.blendDstAlpha=T.OneFactor;
 const mesh=new T.SkinnedMesh(geo,paint),skeleton=new T.Skeleton(Array.from({length:bones},()=>new T.Bone()));mesh.name='garden-animals';mesh.bind(skeleton,new T.Matrix4());/* the rig writes the bones itself */skeleton.update=()=>{};skeleton.computeBoneTexture();
 mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.renderOrder=2;mesh.visible=false;mesh.raycast=()=>{};mesh.boundingSphere=new T.Sphere(new T.Vector3(209,lawn(209,-14)+.5,-14),40);geo.boundingSphere=mesh.boundingSphere;
 let ready=!o.compile,gone=false;scene.add(mesh);if(o.compile)Promise.resolve(o.compile(mesh)).then(()=>{ready=true;},()=>{ready=true;});
 const out=skeleton.boneMatrices as Float32Array;
 // ---- the birds live in the island's own way; only their picture is drawn here
 const spots:[number,number][]=[[215.4,-20.4],[219.2,-24.6],[197,-29],[190.4,-22.6],[213,-22.5],[222.6,-22.4]],away=new T.Object3D(),herd:Herd={kind:'songbird',start:[[218.8,-20.6,.6,0],[214.6,-21.6,2,1],[215.3,-20.9,4,2],[214.9,-23.1,1,2]],spots,roam:2.2,box:[185,229.5,-35.5,5.5],free:(x,z)=>x<229.4&&G.free(x,z),floor:(x,z)=>footing(x,z)-.004,perches:POSTS.map(p=>[p[0],p[2]+gardenLift(lateLift,p[0],p[1]),p[1]] as const)};
 const flock=createAnimals(away,{solids:o.solids,people:o.people});flock.add(herd);const FL=flock.herds[0].A,birdsAt=beasts.slice(4);
 // ------------------------------------------------------------------ feet
 const S2=(b:Beast)=>b.body.size;
 /** Where foot i belongs when the animal stands at (x, z, yaw); into V2. */
 const home=(b:Beast,i:number,x:number,z:number,yaw:number)=>{const j=b.rig.legs[i].j,h=b.rig.legs[i].hind,ax=j[9]*(h?1:1-.25*b.Q[TF]),az=j[11]+(h?b.Q[HF]:b.Q[FF])*S2(b),s=sin(yaw),c=cos(yaw);V2[0]=x+c*ax+s*az;V2[1]=z-s*ax+c*az;};
 const plant=(b:Beast,i:number,x:number,z:number)=>{const F=b.feet,q=i*f8;F[q+PX]=x;F[q+PZ]=z;F[q+PY]=footing(x,z);F[q+GO]=-1;F[q+HEEL]=0;};
 const settle=(b:Beast)=>{for(let i=0;i<b.rig.legs.length;i++){home(b,i,b.x,b.z,b.yaw);plant(b,i,V2[0],V2[1]);}};
 const lift=(b:Beast,i:number)=>{const F=b.feet,q=i*f8;F[q+SX]=F[q+PX];F[q+SY]=F[q+PY];F[q+SZ]=F[q+PZ];F[q+GO]=0;};
 function gait(b:Beast,dt:number){const g=GAIT[b.kind],F=b.feet,n=b.rig.legs.length,v=b.v,go=v>.02,fast=v>g.trotAt,stride=(fast?g.trot:g.stride)*(go&&!fast?.72+.28*min(1,v/(g.trotAt*.45)):1),duty=fast?g.trotDuty:g.duty,O=fast?TROT:WALK,dp=v*dt/stride;b.ph=(b.ph+dp)%64;let air=0,worst=-1,we=.013*S2(b);for(let i=0;i<n;i++)if(F[i*f8+GO]>=0)air++;
  for(let i=0;i<n;i++){const q=i*f8;let p=F[q+GO];if(p<0){home(b,i,b.x,b.z,b.yaw);const ex=F[q+PX]-V2[0],ez=F[q+PZ]-V2[1],e=hypot(ex,ez),u=(b.ph+O[i])%1;
     if(go?u>=duty&&u<duty+(1-duty)*.5||e>stride*duty*.5+.012*S2(b)&&air<2||e>stride*duty*.5+.035*S2(b)||b.miss[i]>.004:b.miss[i]>.004){lift(b,i);air++;p=0;}else{if(!go&&e>we){we=e;worst=i;}/* the heel comes up while the foot falls behind */const back=-(ex*sin(b.yaw)+ez*cos(b.yaw))/(stride*duty*.5);F[q+HEEL]=go?.62*max(0,back)**2:F[q+HEEL]*exp(-9*dt);continue;}}
   p+=go?max(dp/(1-duty),dt/.5):dt/.17;const left=go?(1-min(1,p))*(1-duty)*stride/v:0,half=go?duty*stride/2:0,a1=b.yaw+b.w*left,a2=b.yaw+b.w*left*.5,x=b.x+sin(a2)*v*left,z=b.z+cos(a2)*v*left;home(b,i,x,z,a1);const hw=a1+(go?b.w*half/v*.5:0),tx=V2[0]+sin(hw)*half,tz=V2[1]+cos(hw)*half;
   if(p>=1){plant(b,i,tx,tz);continue;}F[q+GO]=p;const s=ease(p),y=footing(tx,tz);F[q+PX]=F[q+SX]+(tx-F[q+SX])*s;F[q+PZ]=F[q+SZ]+(tz-F[q+SZ])*s;F[q+PY]=F[q+SY]+(y-F[q+SY])*s+sin(PI*p)*g.lift*S2(b)*(go?1:.6);F[q+HEEL]=(go?1:.45)*sin(PI*min(1,p*1.25))*.85;}
  if(!go&&!air&&worst>=0&&b.Q[TF]<.5)lift(b,worst);}
 // ------------------------------------------------------------------ ways
 const set=(b:Beast,m:Mode,dur:number)=>{b.mode=m;b.t=0;b.dur=dur;};
 function go(b:Beast,x:number,z:number,then:Mode,pace:number,ax=0,az=0,ar=0){if(!G.nearest(x,z,V2))return false;const tx=V2[0],tz=V2[1];b.field??=new Uint16Array(G.NX*G.NZ);if(!G.route(b.field,b.x,b.z,tx,tz,ax,az,ar))return false;b.tx=tx;b.tz=tz;b.then=then;b.pace=pace;b.look=0;return true;}
 /** One of the places, not the one it is at, not where the player stands. */
 function pick(b:Beast,L:readonly (readonly [number,number])[],f:GardenFrame,far=2){for(let k=0;k<8;k++){const s=L[floor(rnd()*L.length)];if(hypot(s[0]-b.x,s[1]-b.z)>1.2&&hypot(s[0]-f.x,s[1]-f.z)>far&&!G.crowd(s[0],s[1],1))return s;}return null;}
 /** Along the way: turns, speeds up, slows before the end. True when it is there. */
 function steer(b:Beast,dt:number){const g=GAIT[b.kind];b.look-=dt;if(b.look<=0){b.look=.22;const p=G.ahead(b.field!,b.x,b.z,b.tx,b.tz);b.wx=p[0];b.wz=p[1];}const dx=b.wx-b.x,dz=b.wz-b.z,d=hypot(b.tx-b.x,b.tz-b.z),n=near(atan2(dx,dz),b.yaw);
  let v=b.pace*(1-.72*min(1,abs(n)/1.1))*min(1,.25+d/(b.pace*.8));/* somebody is in the way: it waits */const s=sin(b.yaw),c=cos(b.yaw);if(G.crowd(b.x+s*.55,b.z+c*.55,.5)){v=0;b.wait+=dt;}else b.wait=0;const wx=b.x+s*(b.v*dt+.12),wz=b.z+c*(b.v*dt+.12);if(!G.free(wx,wz)&&abs(n)>.12)v=min(v,.06*b.pace);
  b.v+=clamp(v-b.v,-3.4*dt,1.7*dt);const w=clamp(n*4.2,-g.turn,g.turn)*min(1,.35+b.v/(b.pace*.5));b.w+=(w-b.w)*(1-exp(-9*dt));b.yaw+=b.w*dt;const nx=b.x+sin(b.yaw)*b.v*dt,nz=b.z+cos(b.yaw)*b.v*dt;if(G.free(nx,nz)||!G.free(b.x,b.z)){b.x=nx;b.z=nz;}else{b.v*=.5;b.look=0;b.yaw+=clamp(n,-1,1)*3*dt;}
  return d<.13||b.wait>2.5||b.t>40;}
 const halt=(b:Beast,dt:number)=>{b.v=max(0,b.v-2.6*dt);if(b.v>0){const nx=b.x+sin(b.yaw)*b.v*dt,nz=b.z+cos(b.yaw)*b.v*dt;if(G.free(nx,nz)){b.x=nx;b.z=nz;}else b.v=0;}b.w*=exp(-10*dt);b.yaw+=b.w*dt;};
 /** Head and neck to a point of the world. Turns the body if it is too far round. */
 function gaze(b:Beast,x:number,y:number,z:number,dt:number,may=true){const dx=x-b.x,dz=z-b.z,n=near(atan2(dx,dz),b.yaw),a=clamp(n,-1.75,1.75)-b.Q[BEND]*.5;b.G[NY]=a*.45;b.G[DY]=a*.55;const hy=b.y+b.body.pivots[b.body.names.head*3+1]+b.Q[Y]*S2(b);b.G[DP]=clamp(-atan2(y-hy,max(.25,hypot(dx,dz)-.2)),-.85,.75);if(may&&abs(n)>1.15)b.turned+=dt;else if(abs(n)<.25)b.turned=0;if(may&&b.turned>.35)b.yaw+=clamp(n*2.4,-1.9,1.9)*dt;}
 // ------------------------------------------------------------------ poses: what the numbers glide to
 function rest(b:Beast){const g=b.G;for(let i=0;i<NQ;i++)g[i]=0;g[EYE]=1;}
 function sitting(g:Float64Array){g[Y]=-.142;g[HP]=-.80;g[MP]=-.94;g[CP]=-.76;g[NP]=-.34;g[DP]=0;g[HF]=.088;g[FF]=-.055;g[ZS]=.012;g[TP]=-.9;g[TC]=.3;g[TW]=.46;}
 // ------------------------------------------------------------------ the cat
 let told=0,line=0,ballStill=9,ballV=0,bx=0,bz=0,hadBall=false;
 function nextCat(b:Beast,f:GardenFrame){const r=rnd();if(b.mode==='sleep'){set(b,'stretch',3.4);return;}const lazy=f.night?.2:f.dusk?.12:.36;
  if(r<lazy){const s=pick(b,CAT_SHADE,f,1);if(s&&go(b,s[0],s[1],'sleep',.52)){set(b,'walk',60);return;}}if(r<.62){const s=pick(b,CAT_SEAT,f,1.4);if(s&&go(b,s[0],s[1],rnd()<.5?'sit':'wash',.52)){set(b,'walk',60);return;}}
  if(r<.80&&b.mode!=='wash')set(b,'wash',8+rnd()*4);else if(r<.86)set(b,'stretch',3.4);else set(b,'sit',5+rnd()*6);}
 function catStep(b:Beast,dt:number,f:GardenFrame){const g=b.G,d=hypot(f.x-b.x,f.z-b.z);rest(b);g[TP]=.35;g[TC]=.06;
  /* the ball: it cannot leave it alone */const bd=f.ball?hypot(bx-b.x,bz-b.z):99,rolls=f.ball&&bd<11&&ballStill<2.2&&abs(f.ball.y-b.y)<5;
  if(b.mode!=='watch'&&rolls&&(b.mode!=='sleep'||bd<3.6)&&b.cool<=0){b.watch=0;set(b,'watch',99);}
  /* out of the way of feet and of a hard ball */const hard=f.ball&&bd<1.7&&ballV>3.2,near_=d<.62&&abs(f.y-b.y)<2.5||d<2.1&&f.speed>4.2;if((hard||near_)&&!(b.mode==='walk'&&b.pace>1)&&b.cool<=0){const ax=hard?bx:f.x,az=hard?bz:f.z,a=atan2(b.x-ax,b.z-az);b.cool=.7;for(let k=0;k<7;k++){const q=a+(k&1?1:-1)*k*.38;if(go(b,b.x+sin(q)*2.4,b.z+cos(q)*2.4,'sit',1.75)&&hypot(b.tx-ax,b.tz-az)>1.6){set(b,'walk',8);break;}}}
  const m=b.mode;if(m==='walk'){g[Y]=-.012;g[TP]=.72;g[TC]=.14;g[NP]=-.05;g[DP]=.04+.03*sin(b.ph*12.57);g[TW]=.05*sin(b.age*1.7);if(b.pace>1){g[EAR]=.5;g[TP]=.1;g[TC]=0;g[NP]=.2;}if(b.Q[TF]>.3){b.t=0;return;}if(steer(b,dt)){set(b,b.then,b.then==='sleep'?24+rnd()*22:b.then==='wash'?8+rnd()*4:5+rnd()*6);b.wait=0;}return;}
  halt(b,dt);if(b.v>.12)return;
  if(m==='sit'||m==='watch'){sitting(g);const near2=d<5&&abs(f.y-b.y)<3;if(m==='watch'){gaze(b,bx,f.ball?f.ball.y+.1:b.y,bz,dt);g[EAR]=-.25;g[TW]=.42+.10*sin(b.age*3.1);b.watch+=ballV>.35?dt:0;
     if(b.watch>2.4&&told<=0&&d<9&&o.say){told=150;o.say(CAT_LINES[line++%CAT_LINES.length],b.x,b.y+.95,b.z);}if(!rolls){b.cool=1.5;set(b,'sit',3+rnd()*3);}return;}
   if(near2)gaze(b,f.x,f.y+1.1,f.z,dt,false);else{/* looks about: here a while, there a while */b.wait-=dt;if(b.wait<=0){b.wait=1+rnd()*2.4;b.lx=(rnd()-.5)*2.1;b.ly=(rnd()-.6)*.4;}g[NY]=b.lx*.45;g[DY]=b.lx*.55;g[DP]=b.ly;}}
  else if(m==='wash'){sitting(g);const u=b.t%4.2,wipe=u>2.5;if(b.t<b.dur-.6&&b.t>.5){g[PAW]=1;g[NY]=-.18;g[NP]=-.12;if(!wipe){/* licks the paw */g[DP]=.42+.13*sin(b.t*11);g[DY]=-.12;g[EYE]=.5;b.up=0;}else{/* and wipes it over the ear */const s=.5+.5*sin((u-2.5)*7.2);g[DP]=.62-.1*s;g[DY]=-.35+.2*s;g[DR]=.25;b.up=s;g[EYE]=.12;}}}
  else if(m==='stretch'){const u=b.t/b.dur,a=ease(min(1,u*4))*ease(min(1,(.56-u)*7)),c=ease((u-.52)*7)*ease((1-u)*7);/* chest down, rump up; then the back arched */g[Y]=.006*a-.006*c;g[HP]=.42*a+.10*c;g[MP]=.46*a+.34*c;g[CP]=.52*a+.30*c;g[NP]=-.25*a+.3*c;g[DP]=-.32*a+.35*c;g[FF]=.105*a;g[ZS]=-.040*a;g[TP]=.9*a+.6*c;g[TC]=.22;g[EYE]=1-.95*max(a,c);g[EAR]=.4*a;}
  else if(m==='sleep'){g[Y]=-.140;g[BEND]=1.55;g[HP]=.02;g[MP]=.05;g[CP]=.20;g[NP]=.80;g[DP]=.34;g[NY]=.75;g[DY]=.55;g[DR]=.35;g[TP]=-.75;g[TC]=.2;g[TW]=.52;g[TF]=1;g[TH]=1;g[EYE]=.06;g[EAR]=d<4?-.1:.1;if(d<2.2&&f.speed>1){g[EYE]=.55;g[DP]=.25;}}
  if(b.t>=b.dur)nextCat(b,f);}
 // ------------------------------------------------------------------ hops: the rabbit's and the frog's
 function hop(b:Beast,D:number,T_:number,H:number,yaw:number,e:number){b.u=0;b.D=D;b.T=T_;b.H=H;b.x0=b.x;b.z0=b.z;b.yaw0=b.yaw;b.yaw1=b.yaw+clamp(near(yaw,b.yaw),-.9,.9);b.ease=e;b.up=1;}
 /** One picture of a hop. The hind feet push until .34, the fore feet land at .78 for a short stand, the hind feet swing past them and land last. True at its end. */
 function hopping(b:Beast,dt:number){const leap=b.kind==='frog',F=b.feet;b.u=min(1,b.u+dt/b.T);const u=b.u,e=b.ease,way=(k:number)=>e===0?ease(k):e===1?k*k*(2-k):e===2?k:1-(1-k)*(1-k)*(1+k),k=way(u),dir=b.yaw1,s=sin(dir),c=cos(dir);b.x=b.x0+s*b.D*k;b.z=b.z0+c*b.D*k;b.yaw=b.yaw0+near(b.yaw1,b.yaw0)*ease(u/.7);const a=(u-.18)/(leap?.66:.62),air=a>0&&a<1?sin(PI*a):0;b.pushX=air*b.H;
  for(let i=0;i<4;i++){const h=b.rig.legs[i].hind,q=i*f8,side=b.rig.legs[i].side*.02,l0=h?.34:0,l1=(h?.93:leap?.86:.78)+side;if(F[q+GO]<0){if(u>=l0&&u<l1&&b.up)lift(b,i);else{if(h)F[q+HEEL]=u<.34?1.15*ease(u/.34):F[q+HEEL]*exp(-16*dt);continue;}}
   const p=clamp((u-l0)/(l1-l0),0,1),m=b.D*(way(1)+(h?.10:-.12)*(e===2||e===1?1:.35));home(b,i,b.x0+s*m,b.z0+c*m,b.yaw1);if(p>=1){plant(b,i,V2[0],V2[1]);continue;}F[q+GO]=p;/* the rabbit's hind feet trail behind it off the ground, then come through folded, high under the belly */const trail=h&&!leap,g=trail?ease((p-.2)/.8):ease(p),y=footing(V2[0],V2[1]);F[q+PX]=F[q+SX]+(V2[0]-F[q+SX])*g;F[q+PZ]=F[q+SZ]+(V2[1]-F[q+SZ])*g;F[q+PY]=F[q+SY]+(y-F[q+SY])*g+sin(PI*(trail?Math.pow(p,.75):p))*(trail?.072:h?.035:.045)*S2(b)+b.pushX*(h?.9:.85);F[q+HEEL]=h?1.15+(leap?1.05:.55)*ease(p/.22)-(leap?2.2:1.7)*ease((p-.30)/.48):.5*sin(PI*p);}
  if(u>=1){b.up=0;b.pushX=0;for(let i=0;i<4;i++){const q=i*f8;if(F[q+GO]>=0)plant(b,i,F[q+PX],F[q+PZ]);}return true;}return false;}
 function aimHop(b:Beast){const p=G.ahead(b.field!,b.x,b.z,b.tx,b.tz);b.wx=p[0];b.wz=p[1];return atan2(b.wx-b.x,b.wz-b.z);}
 // ------------------------------------------------------------------ the rabbit
 function nextHare(b:Beast,f:GardenFrame){const r=rnd();if(r<.44){set(b,'nibble',3+rnd()*5);return;}if(r<.60){set(b,'upright',2.5+rnd()*2.5);return;}if(r<.70){set(b,'wash',3+rnd()*2);return;}if(r<.93){const far=rnd()<.35,s=far?pick(b,HARE,f,6):null,a=rnd()*6.28,d=.6+rnd()*1.6;if(s?go(b,s[0],s[1],'nibble',0):go(b,b.x+sin(a)*d,b.z+cos(a)*d,'nibble',0)){b.chain=0;b.wait=0;set(b,'hop',60);return;}}set(b,'stand',1+rnd()*2);}
 function hareStep(b:Beast,dt:number,f:GardenFrame){const g=b.G,d=abs(f.y-b.y)<3.5?hypot(f.x-b.x,f.z-b.z):99,bd=f.ball?hypot(bx-b.x,bz-b.z):99;rest(b);b.v=0;
  const run=d<5.2&&f.speed>2.9||d<1.5||bd<2.2&&ballV>2.4;
  if(run&&b.mode!=='bolt'&&b.cool<=0){let best=-1,bs=-1e9;for(let k=0;k<COVER.length;k++){const c=COVER[k],away=hypot(c[0]-f.x,c[1]-f.z),t=hypot(c[0]-b.x,c[1]-b.z);/* not towards whoever comes */const q=((c[0]-b.x)*(b.x-f.x)+(c[1]-b.z)*(b.z-f.z))/(t*max(.3,d)+.01);const v=min(away,16)+q*7-t*.25-(t<2?8:0);if(v>bs){bs=v;best=k;}}
   if(best>=0&&(go(b,COVER[best][0],COVER[best][1],'upright',1,f.x,f.z,min(2.2,d*.7))||go(b,COVER[best][0],COVER[best][1],'upright',1))){if(!b.up)b.chain=0;b.wait=0;set(b,'bolt',30);b.cool=2.5;}}
  const m=b.mode;if(m==='hop'||m==='bolt'){const fast=m==='bolt'&&!f.reduced;g[EAR]=fast?1.05:.35;if(!b.up){b.wait-=dt;const l=hypot(b.tx-b.x,b.tz-b.z);if(l<(fast?.3:.12)||b.t>b.dur){b.chain=0;set(b,b.then,2.4+rnd()*2.6);return;}
     if(b.wait<=0){const a=aimHop(b),turn=abs(near(a,b.yaw)),D=min(fast?.78:.30,max(.08,min(l,hypot(b.wx-b.x,b.wz-b.z)+.1)))*(turn>.9?.35:turn>.45?.65:1),yaw=b.yaw+clamp(near(a,b.yaw),-.9,.9);let q=D;while(q>.05&&!G.clear(b.x,b.z,b.x+sin(yaw)*q,b.z+cos(yaw)*q))q*=.6;if(G.crowd(b.x+sin(yaw)*(q+.3),b.z+cos(yaw)*(q+.3),.5)){b.wait=.5;return;}const last=l-q<(fast?.35:.14);hop(b,q,fast?.27:.40,(fast?.075:.045)*S2(b)*min(1,.4+q/.4),a,!fast?0:b.chain===0?(last?0:1):last?3:2);b.chain++;}}
   if(b.up){const u=b.u,A=min(1,b.D/.8);g[HP]=-(.10+.36*A)*sin(6.283*u)+.05;g[CP]=-(.06+.30*A)*sin(6.283*u-.35);g[MP]=(g[HP]+g[CP])/2-.10*cos(6.283*u);g[NP]=-.12*A;g[DP]=.02;g[Y]=.012*A*cos(6.283*u);for(let i=HP;i<=DP;i++)b.Q[i]+=(g[i]-b.Q[i])*(1-exp(-20*dt));if(hopping(b,dt)){b.wait=fast?0:.10+rnd()*(rnd()<.25?1.1:.22);}}return;}
  if(d<4.6&&f.speed>.4&&m!=='upright'&&b.cool<=0){set(b,'upright',2.2+rnd()*1.5);b.cool=3;}
  if(m==='nibble'){g[HP]=.10;g[MP]=.16;g[CP]=.24;g[NP]=.62;g[DP]=.50+.045*sin(b.t*15);g[EAR]=.25;g[NY]=.22*sin(b.t*.9);g[FF]=.012;if(b.t%2.9>2.2){/* chews with its head up */g[NP]=.1;g[DP]=.06+.05*sin(b.t*17);g[CP]=.05;}}
  else if(m==='upright'){const s=ease(b.t*3)*ease((b.dur-b.t)*3);g[Y]=-.012*s;g[HP]=-.92*s;g[MP]=-1.10*s;g[CP]=-1.12*s;g[NP]=-.62*s;g[DP]=-.02;g[TF]=s;g[EAR]=-.18;if(d<9)gaze(b,f.x,f.y+1,f.z,dt,false);else{g[NY]=.5*sin(b.t*1.1);g[DY]=g[NY]*.6;}g[DP]=.03*sin(b.t*14);}
  else if(m==='wash'){const s=ease(b.t*3)*ease((b.dur-b.t)*3);g[HP]=-.62*s;g[MP]=-.72*s;g[CP]=-.66*s;g[NP]=-.05*s;g[DP]=.62*s+.12*sin(b.t*13);g[TF]=s;g[PAW]=s;b.up=0;g[EYE]=1-.7*s;g[EAR]=.4;}
  else{g[EAR]=.12;g[NY]=.35*sin(b.t*.8+b.age);g[DP]=.02*sin(b.t*15);}
  gait(b,dt);if(b.t>=b.dur)nextHare(b,f);}
 // ------------------------------------------------------------------ the frog
 /** A bird stands on the way of a leap, or where it ends. */
 const birdAt=(x:number,z:number,tx:number,tz:number)=>{for(let i=0;i<beasts.length;i++){const o=beasts[i];if(o.kind!=='bird'||!o.shown)continue;const k=clamp(((o.x-x)*(tx-x)+(o.z-z)*(tz-z))/((tx-x)**2+(tz-z)**2+1e-6),0,1);if(hypot(x+(tx-x)*k-o.x,z+(tz-z)*k-o.z)<.3)return true;}return false;};
 function toadStep(b:Beast,dt:number,f:GardenFrame){const g=b.G,d=abs(f.y-b.y)<3?hypot(f.x-b.x,f.z-b.z):99,bd=f.ball?hypot(bx-b.x,bz-b.z):99;rest(b);b.v=0;
  if(b.up){const u=b.u;g[HP]=-.50*sin(6.283*min(1,u*1.05))*(u<.5?1.1:.55);g[CP]=g[HP];g[DP]=g[HP];g[EYE]=u>.25&&u<.6?.35:1;for(let i=HP;i<=DP;i++)b.Q[i]+=(g[i]-b.Q[i])*(1-exp(-22*dt));if(hopping(b,dt)){g[Y]=-.006;set(b,'stand',b.chain>0?.35+rnd()*.5:3+rnd()*7);b.chain--;}return;}
  const scared=b.cool<=0&&(d<1.35||d<2.6&&f.speed>3||bd<1.5&&ballV>1.5),due=b.t>=b.dur;gait(b,dt);g[DP]=0;
  if(scared||due){let tx=0,tz=0,ok=false;const s=POND[floor(rnd()*POND.length)],a0=scared?atan2(b.x-f.x,b.z-f.z):atan2(s[0]-b.x,s[1]-b.z);if(!scared&&hypot(s[0]-b.x,s[1]-b.z)<.3){set(b,'stand',2+rnd()*3);b.lx=(rnd()-.5)*1.6;return;}
   for(let k=0;k<9&&!ok;k++){const a=a0+(k&1?1:-1)*k*.4,D=(scared?.62:.40)*(.8+rnd()*.35);tx=b.x+sin(a)*D;tz=b.z+cos(a)*D;ok=G.clear(b.x,b.z,tx,tz)&&hypot(tx-f.x,tz-f.z)>.7&&!G.crowd(tx,tz,.6)&&!birdAt(b.x,b.z,tx,tz)&&hypot(tx-217,tz+22.5)<7;}
   if(!ok){set(b,'stand',.6);return;}const yaw=atan2(tx-b.x,tz-b.z),n=near(yaw,b.yaw);if(abs(n)>.85){/* turns first, on its own feet */b.yaw+=clamp(n,-1,1)*min(1,7*dt);b.t=b.dur+1;if(!scared)return;}b.cool=scared?.12:0;if(scared&&b.chain<1)b.chain=1+floor(rnd()*2);hop(b,hypot(tx-b.x,tz-b.z),scared?.44:.50,(scared?.095:.065)*S2(b),yaw,0);b.mode='leap';b.t=0;}
  else{/* looks after what goes by */if(d<4)gaze(b,f.x,f.y+.6,f.z,dt,false);b.G[NY]=0;b.G[DY]=clamp(b.G[DY],-.25,.25);b.G[DP]=clamp(b.G[DP],-.2,.1);}}
 // ------------------------------------------------------------------ the hedgehog
 function hogStep(b:Beast,dt:number,f:GardenFrame){const g=b.G,d=abs(f.y-b.y)<3?hypot(f.x-b.x,f.z-b.z):99,bd=f.ball?hypot(bx-b.x,bz-b.z):99;rest(b);
  if((d<1.15||d<1.9&&f.speed>.5||d<3.4&&f.speed>3||bd<1.2&&ballV>.8)&&b.mode!=='curl'){set(b,'curl',3);b.v=0;}
  const m=b.mode;if(m==='curl'){g[CURL]=1;g[EYE]=.1;b.v=0;b.w=0;if(d<2.3||bd<1)b.t=0;/* a foot or a ball that touches it rolls it aside */for(const k of [0,1]){const X=k?bx:f.x,Z=k?bz:f.z,q=k?bd:d,R=k?.34:.44;if(q<R&&q>1e-3&&b.Q[CURL]>.6){const s=min(R-q,2.2*dt),dx=(b.x-X)/q*s,dz=(b.z-Z)/q*s;if(G.free(b.x+dx,b.z+dz)){b.x+=dx;b.z+=dz;const c=cos(b.yaw),n=sin(b.yaw);b.pushZ+=(n*dx+c*dz)/.095;b.pushX-=(c*dx-n*dz)/.095;}}}
   if(b.t>b.dur){b.pushX=near(b.pushX,0)*exp(-6*dt);b.pushZ=near(b.pushZ,0)*exp(-6*dt);g[CURL]=0;if(b.Q[CURL]>.3)settle(b);/* its feet find their places while they are still hidden */else if(b.Q[CURL]<.02){b.pushX=b.pushZ=0;set(b,'sniff',1.6);}}return;}
  if(m==='walk'){g[NP]=g[DP]=.12+.10*sin(b.age*5.1);g[DY]=.16*sin(b.age*3.3);if(steer(b,dt)){b.wait=0;set(b,b.then,b.then==='home'?9:2+rnd()*2.4);}return;}
  halt(b,dt);if(m==='home'){g[Y]=-.012;g[EYE]=.1;g[CURL]=.6;if(f.dusk)set(b,'sniff',2);return;}
  /* sniffs: the nose goes along the ground, then up into the air */g[DP]=b.t%3>2.1?-.38+.06*sin(b.age*21):.34+.05*sin(b.age*19);g[DY]=.5*sin(b.age*2.2);if(b.t>=b.dur){const s=!f.dusk?HOME:pick(b,HOG,f,3);if(s&&go(b,s[0],s[1],f.dusk?'sniff':'home',.26))set(b,'walk',60);else set(b,'sniff',2);}}
 // ------------------------------------------------------------------ the numbers become bones
 function glide(b:Beast,dt:number){const Q=b.Q,g=b.G;/* a waking cat uncurls first, then gets up on its feet */if(b.kind==='cat'&&g[BEND]===0&&Q[BEND]>.6){g[TF]=g[TH]=1;g[Y]=-.13;g[HP]=g[MP]=g[CP]=0;}b.blink-=dt;if(b.blink<0)b.blink=b.kind==='frog'?2+rnd()*3:1.6+rnd()*4.5;const e=b.blink<.13?.08:1;for(let i=0;i<NQ;i++)Q[i]+=(min(i===EYE?e:9,g[i])-Q[i])*(1-exp(-PACE[i]*(b.mode==='sleep'||b.mode==='stretch'||b.kind==='cat'&&i<=CP?.62:1)*dt));b.earT-=dt;if(b.earT<0){b.earT=.8+rnd()*3.4;b.ear=1;}b.ear=max(0,b.ear-dt*3.2);}
 const toHere=(b:Beast,x:number,y:number,z:number)=>{const dx=x-b.x,dz=z-b.z,s=sin(b.yaw),c=cos(b.yaw);V3[0]=c*dx-s*dz;V3[1]=y-b.y;V3[2]=s*dx+c*dz;};
 function pose(b:Beast){const R=b.rig,N=b.body.names,P=b.body.pivots,Q=b.Q,k=S2(b),s=sin(b.yaw),c=cos(b.yaw),cat_=b.kind==='cat',har=b.kind==='rabbit',hogg=b.kind==='hedgehog',toad_=b.kind==='frog';
  /* the lawn under hips and chest, under left and right */const hz=P[N.hips*3+2],cz=N.chest!==undefined?P[N.chest*3+2]:P[N.head*3+2],gH=lawn(b.x+s*hz,b.z+c*hz)+.004-b.y,gC=lawn(b.x+s*cz,b.z+c*cz)+.004-b.y,tilt=atan2(gH-gC,cz-hz),wide=.08*k,lean=atan2(lawn(b.x+c*wide,b.z-s*wide)-lawn(b.x-c*wide,b.z+s*wide),wide*2);
  const g=GAIT[b.kind],go_=min(1,b.v/.25),w2=b.ph*2*PI,bob=go_*g.bob*k*sin(w2*2+.6),br=1+.018*sin(b.age*(b.mode==='sleep'?1.5:har?5.2:2.6)),up=b.up?b.pushX:0;
  if(hogg){const q=Q[CURL],hop_=b.mode==='curl'||b.mode==='home'?1:0,rad=.0625*k,y0=P[N.hips*3+1]+Q[Y]*k+gH+bob,wad=go_*.10*sin(w2);const inv=1-q;R.root(N.hips,0,y0*inv+(rad+gH)*q,hz*inv+hz*.3*q,go_*.08*sin(w2)*inv,(tilt+.02*sin(w2*2)*go_)*inv+hop_*b.pushZ*q+.18*q,(lean+wad)*inv+hop_*b.pushX*q,(1+.05*q)*br,(1+.24*q)*br,1-.17*q);
   R.link(N.head,N.hips,Q[DY]*inv,tilt+Q[DP]*inv+1.9*q,lean*.5,1-.5*q,1-.5*q,1-.5*q);if(q>.01){/* the face goes into the ball */const m=R.m,o=N.head*12;m[o+7]-=.012*k*q;m[o+11]-=.062*k*q;}R.rider(N.eyes,N.head,0,0,0,1,Q[EYE],1);}
  else if(toad_){const pit=tilt+Q[HP];R.root(N.hips,0,P[N.hips*3+1]+Q[Y]*k+gH+up,hz,0,pit,lean);R.link(N.head,N.hips,Q[DY],pit*.8+Q[DP],lean);const th=.80+.42*(.5+.5*sin(b.age*7.4))*(b.up?.3:1);R.rider(N.throat,N.head,0,0,0,.92+.12*th,th,1);R.rider(N.eyes,N.head,0,0,0,1,Q[EYE],1);}
  else{const B=Q[BEND],sway=go_*.055*sin(w2),roll=lean+go_*.03*sin(w2+.8);R.root(N.hips,0,P[N.hips*3+1]+Q[Y]*k+gH+bob+up,hz+Q[ZS]*k,-B*.5+sway,tilt+Q[HP],roll);R.link(N.mid,N.hips,0,tilt+Q[MP],lean,br,br,1);R.link(N.chest,N.mid,B*.5-sway,tilt+Q[CP],lean-go_*.03*sin(w2+.8),br,br,1);
   const a=B*.5+Q[NY];R.link(N.neck,N.chest,a,tilt*.4+Q[NP],lean*.4);R.link(N.head,N.neck,a+Q[DY],Q[DP],Q[DR],1,1,1);R.rider(N.eyes,N.head,0,0,0,1,max(.06,Q[EYE]),1);
   for(const sd of [1,-1]){const tw=(sd>0)===(floor(b.age*.7)%2===0)?sin(b.ear*9)*.22*b.ear:0;/* back, and a little out */R.rider(sd>0?N.earL:N.earR,N.head,har?sd*.12*Q[EAR]:sd*(.35*Q[EAR]+tw),har?-Q[EAR]*.95+tw:-Q[EAR]*.35,har?-sd*(.10+tw*.5):0);}
   if(har)R.rider(N.tail,N.hips,0,.12*sin(b.age*2)-.1,0);
   else{let par=N.hips,yaw=PI-B*.5+PI;const base=tilt+0;for(let i=0;i<5;i++){const t=N.tail0+i,len=(i<4?.050:.030)*k;R.at(par,P[t*3],P[t*3+1],P[t*3+2],W3);yaw+=Q[TW]*(i===0?.7:1)*(b.mode==='walk'||b.mode==='stand'?1:-1)+.05*sin(b.age*1.9-i*.9)*(b.mode==='sleep'?.2:1);let p=base+Q[TP]+Q[TC]*i;/* it lies on the ground, never in it */const least=gH+.016*k-W3[1],q=clamp(least/len,-1,1);if(sin(p)<q)p=Math.asin(q);R.link(t,par,yaw,p,0);par=t;}}}
  // legs
  const F=b.feet;for(let i=0;i<R.legs.length;i++){const L=R.legs[i],q=i*f8,j=L.j;toHere(b,F[q+PX],F[q+PY],F[q+PZ]);let x=V3[0],y=V3[1],z=V3[2],heel=F[q+HEEL],kk=1,yaw=0;const tuck=L.hind?Q[TH]:Q[TF];/* the cat sits on its hocks: the whole hind foot lies down */if(cat_&&L.hind)heel-=.61*clamp((-Q[HP]-.2)/.55,0,1);
   if(tuck>.01){if(cat_&&!L.hind||cat_&&L.hind){/* folded under the body, paws inwards */R.at(L.parent,j[9]*.62,j[7]*.9,j[11]+(L.hind?.045:.02)*k,W3);W3[1]=max(gH+.008*k,min(W3[1],gH+.02*k));}else/* the rabbit's paws hang before its chest */R.at(L.parent,j[9]*.62,j[1]-.062*k,j[5]+.052*k,W3);x+=(W3[0]-x)*tuck;y+=(W3[1]-y)*tuck;z+=(W3[2]-z)*tuck;heel=heel*(1-tuck)+(cat_?.1:.9)*tuck;yaw=cat_?(L.hind?-1:1)*Q[BEND]*.5*tuck:0;}
   if(Q[PAW]>.01&&!L.hind&&(har||L.side<0)){/* paw to the mouth, or up over the ear */const e=P[N.head*3+1],h=P[N.head*3+2],over=cat_?b.up:.5+.5*sin(b.t*9+(L.side>0?1.2:0));if(cat_)R.at(N.head,-(.020+.030*over)*k,e-(.004-.040*over)*k,h+(.112-.048*over)*k,W3);else R.at(N.head,L.side*(.012+.016*over)*k,e-(.012-.030*over)*k,h+(.082-.03*over)*k,W3);const a=ease(Q[PAW]);x+=(W3[0]-x)*a;y+=(W3[1]-y)*a;z+=(W3[2]-z)*a;heel=heel*(1-a)-.5*a;}
   if(hogg)kk=1-max(0,(Q[CURL]-.05)/.95);else if(cat_)kk=1-ease((tuck-.45)/.5);/* asleep, its legs are under its fur */const fly=F[q+GO];R.hang=.05*k;R.strict=har&&L.hind&&b.up>0&&fly>=0?min(1,fly*5,(1-fly)*12):0;R.leg(i,x,y,z,heel,yaw,kk);b.miss[i]=tuck>.02||Q[PAW]>.02||kk<1?0:hypot(L.foot[0]-x,L.foot[1]-y,L.foot[2]-z);}
  // the shade under it: on the ground, along the slope, a little away from the sun
  const sl=hypot(sun.x,sun.z)||1,h=(cat_?.05:hogg||toad_?.018:.035)*k+up*.5,lx=-sun.x/sl*h,lz=-sun.z/sl*h,ax=c*lx-s*lz,az=s*lx+c*lz,sm=b.mode==='sleep'?.72:1,grow=1-min(.4,up*1.4);R.root(N.shade,ax,(gH+gC)/2+.010,az+(cat_&&Q[HP]<-.3?-.05*k:0),0,tilt,lean,(cat_&&b.mode==='sleep'?1.35:1)*grow,1,sm*(1+.0*k)*grow*(Q[HP]<-.4?.72:1));}
 // ------------------------------------------------------------------ a bird's numbers (../life.ts) become bones
 function poseBird(b:Beast){const q=b.id*44,A=FL,R=b.rig,N=b.body.names,P=b.body.pivots,open=clamp(A[q+11],0,1),peck=A[q+14],pit=A[q+16],mode=BIRD_MODES[A[q+4]],air=mode==='fly'||mode==='land',up=mode==='hop'||mode==='walk'?A[q+37]:0,ground=A[q+34]<0&&!air,low=A[q+18],hip=P[N.hips*3+1];b.x=A[q];b.z=A[q+2];b.y=ground?max(A[q+1],footing(b.x,b.z))+up:A[q+1]+up;b.yaw=A[q+3];
  const lean=air?A[q+17]:0,br=1+.016*sin(b.age*2.4+b.id);R.root(N.hips,0,hip*(1-low*.5),P[N.hips*3+2],0,-pit,lean,br,br,1);R.link(N.head,N.hips,A[q+15],-pit*.6+peck,lean*.4);const w=ease(open*1.6),flap=.16+A[q+12]*sin(A[q+13]);
  R.rider(N.fold,N.hips,0,0,0,max(.02,1-w),max(.02,1-w),max(.02,1-w*.8));for(const s of [1,-1])R.rider(s>0?N.wingL:N.wingR,N.hips,s*(1-w)*1.2,0,s*flap,max(.02,w),max(.02,w),max(.02,w));R.rider(N.tail,N.hips,0,-.10*sin(b.age*3.1+b.id)*(mode==='stand'?1:0)-(air?.15:0),0,1+open*.9,1,1);
  for(const s of [1,-1])R.link(s>0?N.legL:N.legR,N.hips,0,air?1.25*open:up>0?.35:0,0,1,air?.7:1-low*.45,1);const g=ground?up:air?max(0,b.y-footing(b.x,b.z)):99,k=g>4?.001:1+g*.12;R.root(N.shade,0,-g+.009,0,0,0,0,k,1,k);}
 // ------------------------------------------------------------------ day, dusk, night: who is about
 const frustum=new T.Frustum(),pm=new T.Matrix4(),ball=new T.Sphere(),stats={drawn:0,tris:0,stepped:0};let shown=-1,shadeAt=-1,started=false,mask=0;
 const wants=(b:Beast,i:number,f:GardenFrame)=>b.kind==='hedgehog'?!!f.dusk||b.mode!=='home':b.kind==='bird'?b.id<(f.night?1:f.dusk?2:f.tier>=2?2:4):true;
 function start(f:GardenFrame){started=true;const put=(b:Beast,x:number,z:number,yaw:number,m:Mode,d:number)=>{G.nearest(x,z,V2);b.x=V2[0];b.z=V2[1];b.yaw=yaw;b.y=lawn(b.x,b.z)+.004;set(b,m,d);settle(b);};put(puss,205.9,-12.4,.5,'sit',5);put(hare,197.2,-24.6,.3,'nibble',5);put(toad,217,-20.7,2.6,'stand',3);put(hog,f.dusk?227:HOME[0],f.dusk?-22.6:HOME[1],-1.6,f.dusk?'sniff':'home',2);for(const b of beasts)b.shown=wants(b,0,f);}
 return {mesh,stats,beasts,flock,ground:G,modes:MODES,
  update(f:GardenFrame){const dt=min(.05,max(0,f.dt)),away_=hypot(max(184-f.x,0,f.x-235),max(-37-f.z,0,f.z-8));if(gone||!ready||away_>SLEEP){mesh.visible=false;stats.drawn=stats.tris=stats.stepped=0;return;}if(!started)start(f);
   if(f.ball&&dt>0){const v=hadBall?hypot(f.ball.x-bx,f.ball.z-bz)/dt:0;ballV+=((v>45?0:v)-ballV)*(1-exp(-10*dt));bx=f.ball.x;bz=f.ball.z;hadBall=true;ballStill=ballV>.25?0:ballStill+dt;}else if(!f.ball){hadBall=false;ballV=0;ballStill=9;}told-=dt;
   f.camera.updateMatrixWorld();pm.multiplyMatrices(f.camera.projectionMatrix,f.camera.matrixWorldInverse);frustum.setFromProjectionMatrix(pm);flock.update(f);
   stats.drawn=stats.tris=stats.stepped=0;let m=0,sum=0;for(let i=0;i<beasts.length;i++)if(beasts[i].shown)sum+=beasts[i].tris;
   for(let i=0;i<beasts.length;i++){const b=beasts[i],bird_=b.kind==='bird';if(bird_){b.x=FL[b.id*44];b.y=FL[b.id*44+1];b.z=FL[b.id*44+2];}ball.center.set(b.x,b.y+.2,b.z);const d=hypot(b.x-f.x,b.z-f.z);ball.radius=.6+d*.05;b.seen=frustum.intersectsSphere(ball);
    /* nobody comes or goes while one looks */const want=wants(b,i,f);if(want!==b.shown&&(!b.seen||d>34)&&(!want||sum+b.tris<=BUDGET)){b.shown=want;sum+=want?b.tris:-b.tris;}
    if(!b.shown||!b.seen&&d>9)continue;b.age+=dt;if(!bird_){b.t+=dt;b.cool-=dt;stats.stepped++;
      if(b.kind==='cat'){catStep(b,dt,f);if(b.Q[TF]<.6)gait(b,dt);}else if(b.kind==='rabbit')hareStep(b,dt,f);else if(b.kind==='frog')toadStep(b,dt,f);else{hogStep(b,dt,f);if(b.Q[CURL]<.3)gait(b,dt);}
      b.y=lawn(b.x,b.z)+.004;glide(b,dt);/* feet that were folded away stand up where they belong */if(b.Q[TF]>.9){for(let k=0;k<4;k++)if(b.rig.legs[k].hind?b.Q[TH]>.9:true){home(b,k,b.x,b.z,b.yaw);plant(b,k,V2[0],V2[1]);}}}
    if(!b.seen)continue;if(bird_)poseBird(b);else pose(b);b.rig.write(out,b.first,b.x,b.y,b.z,b.yaw);m|=1<<i;stats.drawn++;stats.tris+=b.tris;}
   if(m!==mask){mask=m;let n=0;const I=index.array as Uint16Array;for(let i=0;i<beasts.length;i++)if(m&1<<i){const b=beasts[i];for(let k=0;k<b.count;k++)I[n++]=all[b.index+k];}geo.setDrawRange(0,n);index.clearUpdateRanges();index.addUpdateRange(0,n);index.needsUpdate=true;shown=n;}
   const sh=f.night?.16:f.dusk?.34:.46;if(sh!==shadeAt){shadeAt=sh;for(const v of shades)col[v*4+3]=sh;tint.needsUpdate=true;}
   mesh.visible=shown>0&&m!==0;if(mesh.visible)skeleton.boneTexture!.needsUpdate=true;},
  /** Looks: put one somewhere, doing something (pictures, tests). */
  put(i:number,x:number,z:number,yaw:number,mode:Mode,dur=99){const b=beasts[i];if(!started){started=true;for(const q of beasts)settle(q);}b.x=x;b.z=z;b.yaw=yaw;b.v=0;b.up=0;b.pushX=b.pushZ=0;b.y=lawn(x,z)+.004;b.shown=true;set(b,mode,dur);settle(b);},
  send(i:number,x:number,z:number,then:Mode,pace:number){const b=beasts[i];b.cool=0;b.chain=0;b.wait=0;if(!go(b,x,z,then,pace))return false;set(b,b.kind==='rabbit'?pace>1?'bolt':'hop':'walk',60);return true;},
  dispose(){gone=true;mesh.removeFromParent();geo.dispose();paint.dispose();skeleton.dispose();flock.dispose();}};}
export type GardenLife=ReturnType<typeof createGardenLife>;
