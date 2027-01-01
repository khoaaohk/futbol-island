/**
 * What the small animals do (Dec 30 2026; owner: "any animals added should move", "if not, remove them"). One pool for the island: `add(herd)` puts a
 * group somewhere, `update(frame)` lives it. A herd says WHERE (`free`, `floor`, places, perches) and WHICH kind; the way it lives is the kind's (KINDS).
 *  - On foot: the step cycle runs on the way made, so a foot on the ground stands still; a walk ends only when both feet are beside each other.
 *  - Nobody walks where `free` says no, into a solid of the island, into another one or into a person; two never want the same spot.
 *  - In the air: speed and turning are limited, a landing is one smooth curve that ends at walking pace on a free spot.
 * Cost: one draw a kind that is near (LOOKS), 64 bytes an animal and picture. Stepped every picture within 40 m and on the screen, 8 times a second
 * further off, not at all beyond `DRAW` or out of sight. No objects are made while it runs.
 */
import * as T from 'three';
import {animalMaterial,birdShape,crabShape,DUCK,GULL,PIGEON,SONGBIRD,type BirdSpec,type Look} from './shape';
const {sin,cos,hypot,min,max,abs,PI,floor,atan2,exp}=Math,TAU=PI*2;
export type Kind='pigeon'|'gull'|'duck'|'songbird'|'crab';
type Way={/** m/s on foot, in a hurry, in the air */walk:number;run:number;fly:number;/** how wide (m, radius) */r:number;size:number;/** flees from a walker, from something fast (m) */shy:number;fear:number;/** a flock circles before it lands; or straight to another place */flock:boolean;perches:boolean;swims:boolean;hops:boolean;beat:number;turn:number;/** how often: look, peck, preen, walk, stretch */acts:readonly number[]};
export const KINDS:Record<Kind,Way>={
 pigeon:{walk:.34,run:.80,fly:6.2,r:.17,size:1,shy:1.7,fear:4.2,flock:true,perches:false,swims:false,hops:false,beat:6.2,turn:2.4,acts:[2,5,1.6,7,.5]},
 gull:{walk:.3,run:.7,fly:6.8,r:.2,size:1.08,shy:3.4,fear:7,flock:true,perches:true,swims:false,hops:false,beat:2.9,turn:2,acts:[6,0,4,0,1.4]},
 duck:{walk:.24,run:.75,fly:4,r:.24,size:1.12,shy:2.2,fear:4,flock:false,perches:false,swims:true,hops:false,beat:7,turn:1.5,acts:[2,2.6,2,7,.8]},
 songbird:{walk:.5,run:.8,fly:4.6,r:.10,size:1.25,shy:3.2,fear:5.5,flock:false,perches:true,swims:false,hops:true,beat:8.4,turn:5,acts:[4,4,1.4,6,.4]},
 crab:{walk:.42,run:1.35,fly:0,r:.24,size:1.15,shy:2.6,fear:4.5,flock:false,perches:false,swims:false,hops:false,beat:0,turn:.7,acts:[2,3,0,5,3]}};
const NECK=['#5d8a74','#8b6796'];
export const LOOKS:Record<Kind,{spec:BirdSpec|null;web?:boolean;look:Look;eyes?:string}>={
 // blue bar, chequer, white, red, pale: slots back, belly, neck, head, beak, leg, wing, bar, tip, tail, shine, shine
 pigeon:{spec:PIGEON,look:{bars:1,tip:.74,ring:[0,0,0,0,0],eye:'#e2782f',shadow:1,paint:[
  ['#8d98ab','#a3acbb','#66758c','#5f6d84','#54505a','#d8705c','#a7b1c0','#40444f','#565d6c','#77839a','#3f9a78','#9464ad'],['#69748a','#838da0','#4f5c72','#4a566c','#494650','#cf6656','#77839a','#383c47','#454b59','#5b667c','#37896c','#86589f'],
  ['#f2ede2','#faf6ec','#e9e2d8','#f6f1e7','#d9a78f','#dd7a68','#f7f2e8','#d6cdc2','#e3dcd2','#efe8dd','#d8e2d2','#e4d3e2'],['#a7745c','#bd937b','#8d5a4b','#87594a','#7d5b50','#d46c58','#b98a72','#7b4a3d','#8a6152','#9d6d58','#6f8a68','#a0607f'],
  ['#b9bdc6','#cdd0d6','#8a93a4','#848da0','#5b5862','#d8705c','#cdd1d8','#6a6e7a','#8b909c','#a4aab6','#58a386','#a078b4']]}},
 gull:{spec:GULL,look:{bars:0,tip:.76,eye:'#e8c65a',shadow:1,paint:[['#fbf8f0','#ffffff','#fbf8f0','#ffffff','#f1b63c','#eb9a62','#a6b1bd','#3a3e48','#34373f','#fdfaf2','#fbf8f0','#fbf8f0']]}},
 duck:{spec:DUCK,web:true,look:{bars:0,tip:.80,ring:[1,0,0],eye:'#2a2018',shadow:1,paint:[
  ['#b8b0a2','#cfc8ba','#6d4433','#27785a','#e7bd45','#ec8a3c','#a39a8c','#3f5fa0','#6a5d50','#f1ebdf','#2c9268','#28618c'],['#94704d','#b08c64','#8a6847','#9a7854','#c98a4a','#ec8a3c','#84623f','#6b4d33','#5f452f','#a58460','#9a7854','#9a7854'],
  ['#fbf7ec','#ffffff','#f8f3e8','#fdfaf0','#f0a23c','#ec8a3c','#f6f1e5','#e4ddd0','#ece6da','#fdfaf2','#fdfaf0','#fdfaf0']]}},
 songbird:{spec:SONGBIRD,look:{bars:0,tip:.62,eye:'#2a2018',shadow:1,paint:[['#7f95b8','#f5d35e','#f3d262','#4f86c6','#45434e','#5e5a68','#6d9cd0','#e8eef4','#3f6596','#5b8cc6','#f3d262','#f3d262'],['#8d7a5e','#f3ead8','#e8823e','#e58a48','#4c4540','#75584a','#9a8464','#6b573f','#6a573f','#7d694c','#e8823e','#e8823e'],['#a9b45c','#f4e08a','#eed76a','#8f9d4a','#544c40','#7c6552','#9aa552','#55603a','#5c6838','#7f8b45','#eed76a','#eed76a']]}},
 crab:{spec:null,look:{bars:0,tip:2,eye:'#f7f3e8',shadow:1,paint:[['#e2714f','#f6d3b0','#e2714f','#e2714f','#e2714f','#c85a3e','#e2714f','#f4dcc6','#fff','#fff','#fff','#fff'],['#e88a45','#f8dcb4','#e88a45','#e88a45','#e88a45','#c96d30','#e88a45','#f7e2c8','#fff','#fff','#fff','#fff'],['#d2504c','#f3cdb2','#d2504c','#d2504c','#d2504c','#a93a40','#d2504c','#f2d3c4','#fff','#fff','#fff','#fff']]}}};
const CRAB_STEP={step:.16,lift:.03,shadow:.22,neck:[0,0] as const};
export type Solid={x:number;z:number;w:number;d:number;top?:number;floor?:number;over?:number};
export type Herd={kind:Kind;/** the first ones: x, z, yaw, which of the kind's looks */start:readonly (readonly number[])[];/** places the group likes: walks stay within `roam` m of one, a flock lands at another */spots:readonly (readonly [number,number])[];roam:number;
 /** ground they may stand on (water for ducks), and its height as drawn. Solids of the island are kept off apart from this. */free:(x:number,z:number)=>boolean;floor:(x:number,z:number)=>number;/** box round all of it: x0, x1, z0, z1 */box:readonly [number,number,number,number];
 /** tops to sit on: x, y, z. A few more than there are birds. */perches?:readonly (readonly [number,number,number])[];/** where a flock circles: x, z, radius, height over the floor */air?:readonly [number,number,number,number];/** trees and roofs in the way of a flight: x, z, radius, top */tall?:readonly (readonly [number,number,number,number])[];wet?:(x:number,z:number)=>boolean};
export type AnimalFrame={dt:number;x:number;y:number;z:number;speed:number;/** the ball, when there is one */ball?:{x:number;y:number;z:number}|null;camera:T.Camera;night:boolean;reduced:boolean;tier:number};
export type AnimalOptions={phone?:boolean;/** the island's own lists of solids */solids?:readonly (readonly Solid[])[];/** people: whoever stands or walks there */people?:readonly {position:{x:number;y:number;z:number}}[];/** where the sun stands (its shadow falls the other way) */sun?:{x:number;y:number;z:number};compile?:(o:T.Object3D)=>unknown};
/** Stepped every picture up to NEAR m, slower to DRAW m (phone, desktop), nothing further. */
export const NEAR=40,DRAW=[62,85] as const,FAR_STEP=1/8,CELL=.25;
const STAND=0,PECK=1,PREEN=2,WALK=3,STRETCH=4,HOP=5,LEAP=6,FLY=7,LAND=8,TIP=9,TURN=10;export const MODES=['stand','peck','preen','walk','stretch','hop','leap','fly','land','tip','turn'] as const;
const F=44,X=0,Y=1,Z=2,YAW=3,M=4,TT=5,DUR=6,TX=7,TZ=8,PH=9,AMT=10,OPEN=11,AMP=12,BEAT=13,HP=14,HY=15,PITCH=16,ROLL=17,LOW=18,KAP=19,VX=20,VY=21,VZ=22,X0=23,Y0=24,Z0=25,U0=26,V0=27,W0=28,TY=29,U1=30,V1=31,W1=32,SPOT=33,PERCH=34,WAIT=35,FAST=36,HW=37,END=38,DROP=39,DIR=40,JAW=41,NEXT=42,GLIDE=43;
type Live={h:Herd;w:Way;n:number;all:number;A:Float64Array;look:Uint8Array;grid:Uint8Array|null;nx:number;nz:number;cx:number;cy:number;cz:number;rad:number;acc:number;awake:boolean;d:number;seen:boolean;busy:number;spot:number;turnAt:number;ask:number;ball:number[]};
type Pool={kind:Kind;mesh:T.Mesh;a:T.InstancedBufferAttribute[];cap:number};
/** How deep a duck lies in the water. */
const DRAFT=.085;
const KEEP=new Float64Array(7);const near=(a:number,b:number)=>{let d=(a-b)%TAU;if(d>PI)d-=TAU;else if(d<-PI)d+=TAU;return d;},ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
export function createAnimals(scene:T.Object3D,o:AnimalOptions={}){
 const phone=!!o.phone,draw=DRAW[phone?0:1],uNow={value:0},uFall={value:new T.Vector3(.5,.42,.3)},pools=new Map<Kind,Pool>(),list:Pool[]=[],herds:Live[]=[],frustum=new T.Frustum(),pm=new T.Matrix4(),ball=new T.Sphere(),sun=o.sun??{x:-.6,y:1,z:-.4};
 /* chance; the ball's place and speed: in an array, so a new number is no new object */const B=new Float64Array([20261230,0,0,0]);let had=false;const rnd=()=>{B[0]=(B[0]*16807)%2147483647;return (B[0]-1)/2147483646;};
 const stats={drawn:0,stepped:0,draws:0,flying:0};
 function pool(kind:Kind,need:number){let p=pools.get(kind);if(p&&p.cap>=need)return p;const L=LOOKS[kind],cap=need,old=p;let g:T.InstancedBufferGeometry,m:T.Material;
  if(old){g=old.mesh.geometry as T.InstancedBufferGeometry;m=old.mesh.material as T.Material;g.dispose();}else{g=L.spec?birdShape(phone?{...L.spec,sides:6}:L.spec,L.web):crabShape();m=animalMaterial({uNow,uFall},L.spec??CRAB_STEP,L.look);}
  const a=['iA','iB','iC','iD'].map(k=>{const q=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);q.setUsage(T.DynamicDrawUsage);g.setAttribute(k,q);return q;});g.instanceCount=0;
  const mesh=old?.mesh??new T.Mesh(g,m);mesh.name='animals-'+kind;/* placed by the shader: not the content gate's business (camViews/content.ts), it sleeps by itself */mesh.userData.landmark=true;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.renderOrder=2;if(!old){mesh.visible=false;scene.add(mesh);o.compile?.(mesh);}
  p={kind,mesh,a,cap};pools.set(kind,p);const was=list.findIndex(l=>l.kind===kind);if(was<0)list.push(p);else list[was]=p;return p;}
 // ------------------------------------------------------------------ ground
 function ground(L:Live){const [x0,x1,z0,z1]=L.h.box,nx=L.nx=Math.ceil((x1-x0)/CELL),nz=L.nz=Math.ceil((z1-z0)/CELL),G=L.grid=new Uint8Array(nx*nz);for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)G[j*nx+i]=L.h.free(x0+(i+.5)*CELL,z0+(j+.5)*CELL)?1:0;
  const pad=L.w.r+.12;for(const l of o.solids??[])for(const s of l){const w=s.w/2+pad,d=s.d/2+pad;if(s.x+w<x0||s.x-w>x1||s.z+d<z0||s.z-d>z1)continue;const y=L.h.floor(s.x,s.z);if((s.floor??-99)>y+.6||(s.top??99)<y+.02)continue;
   for(let j=max(0,floor((s.z-d-z0)/CELL));j<=min(nz-1,floor((s.z+d-z0)/CELL));j++)for(let i=max(0,floor((s.x-w-x0)/CELL));i<=min(nx-1,floor((s.x+w-x0)/CELL));i++)G[j*nx+i]=0;}}
 const free=(L:Live,x:number,z:number)=>{const b=L.h.box,i=floor((x-b[0])/CELL),j=floor((z-b[2])/CELL);return i>=0&&j>=0&&i<L.nx&&j<L.nz&&L.grid![j*L.nx+i]===1;};
 const clear=(L:Live,x:number,z:number,tx:number,tz:number)=>{const d=hypot(tx-x,tz-z),n=Math.ceil(d/.2);for(let k=1;k<=n;k++)if(!free(L,x+(tx-x)*k/n,z+(tz-z)*k/n))return false;return true;};
 /** Nobody of the herd stands, lands or goes within `r` m of (x, z). */
 const alone=(L:Live,i:number,x:number,z:number,r:number)=>{const A=L.A;for(let k=0;k<L.n;k++){if(k===i)continue;const q=k*F,m=A[q+M];if(m!==FLY&&m!==LAND&&m!==LEAP&&(A[q+X]-x)**2+(A[q+Z]-z)**2<r*r)return false;if((m===WALK||m===HOP||m===LAND||m===TURN)&&A[q+PERCH]<0&&(A[q+TX]-x)**2+(A[q+TZ]-z)**2<r*r)return false;}
  if(o.people)for(let k=0;k<o.people.length;k++){const p=o.people[k].position;if((p.x-x)**2+(p.z-z)**2<(r+.45)**2)return false;}return true;};
 const at=(L:Live,x:number,z:number)=>L.h.floor(x,z)-(L.w.swims&&L.h.wet?.(x,z)?DRAFT:0);
 // ------------------------------------------------------------------ what next
 const set=(A:Float64Array,q:number,m:number,dur:number)=>{A[q+M]=m;A[q+TT]=0;A[q+DUR]=dur;};
 function walkTo(L:Live,i:number,tx:number,tz:number,fast:boolean){const A=L.A,q=i*F;A[q+TX]=tx;A[q+TZ]=tz;A[q+FAST]=fast?1:0;A[q+END]=-1;const n=abs(near(atan2(tx-A[q+X],tz-A[q+Z]),A[q+YAW]));/* turns on the spot first, on small steps */if(n>.6&&L.h.kind!=='crab'&&!L.w.hops)set(A,q,TURN,0);else if(A[q+M]!==WALK)set(A,q,WALK,0);if(L.h.kind==='crab')A[q+DIR]=(tx-A[q+X])*cos(A[q+YAW])-(tz-A[q+Z])*sin(A[q+YAW])>=0?1:-1;}
 function stroll(L:Live,i:number){const A=L.A,q=i*F,s=L.h.spots[A[q+SPOT]]??L.h.spots[0],crab=L.h.kind==='crab',x=A[q+X],z=A[q+Z],far=hypot(x-s[0],z-s[1])>L.h.roam;
  for(let k=0;k<9;k++){const d=(crab?.4:L.w.hops?.24:.7)+rnd()*(crab?1.3:L.w.swims?3.2:1.9);let a=A[q+YAW]+(rnd()-.5)*(k<5?2.2:5.5);if(crab)a=A[q+YAW]+(rnd()<.5?1:-1)*PI/2;else if(far)a=atan2(s[0]-x,s[1]-z)+(rnd()-.5)*(.8+k*.3);
   const tx=x+sin(a)*d,tz=z+cos(a)*d;if((far?hypot(tx-s[0],tz-s[1])<hypot(x-s[0],z-s[1]):hypot(tx-s[0],tz-s[1])<L.h.roam)&&clear(L,x,z,tx,tz)&&alone(L,i,tx,tz,L.w.r*2+.22)&&(L.w.hops||alone(L,i,x+sin(a)*.27,z+cos(a)*.27,L.w.r*2+.06))){walkTo(L,i,tx,tz,false);return true;}}return false;}
 function next(L:Live,i:number,f:AnimalFrame){const A=L.A,q=i*F,w=L.w,c=w.acts,up=A[q+PERCH]>=0,wet=w.swims&&!!L.h.wet?.(A[q+X],A[q+Z]);let r=rnd()*(c[0]+(up?0:c[1])+c[2]+(up?0:c[3]*(f.night?.45:1))+c[4]);
  if(up&&w.flock&&rnd()<.05&&!f.reduced){leave(L,i,A[q+X]-sin(A[q+YAW]),A[q+Z]-cos(A[q+YAW]),0);return;}if(up&&w.hops&&rnd()<.13||w.hops&&!up&&rnd()<.05){if(flit(L,i,up))return;}
  if((r-=c[0])<0){set(A,q,STAND,1+rnd()*2.2*(f.night?2:1));return;}if(!up&&(r-=c[1])<0){if(wet)set(A,q,TIP,2.2+rnd()*2);else set(A,q,PECK,1.2+rnd()*2.6);return;}
  if((r-=c[2])<0){set(A,q,PREEN,2.4+rnd()*2.4);A[q+HW]=rnd()<.5?-1:1;return;}if((r-=c[4])<0){set(A,q,STRETCH,1.5+rnd()*.5);return;}
  if(up||!stroll(L,i))set(A,q,STAND,.6+rnd()*1.4);}
 // ------------------------------------------------------------------ into the air and down again
 const sitting=(L:Live,k:number)=>{for(let j=0;j<L.n;j++)if(L.A[j*F+PERCH]===k)return true;return false;};
 function leave(L:Live,i:number,fx:number,fz:number,wait:number){const A=L.A,q=i*F,m=A[q+M];if(m===LEAP||m===FLY||m===LAND&&A[q+TT]<A[q+DUR]*.7)return;let dx=A[q+X]-fx,dz=A[q+Z]-fz;const d=hypot(dx,dz)||1,a=atan2(dx/d,dz/d)+(rnd()-.5)*.9;dx=sin(a);dz=cos(a);
  A[q+U0]=dx;A[q+W0]=dz;A[q+WAIT]=wait;set(A,q,LEAP,wait+.10);A[q+TX]=A[q+X];A[q+TZ]=A[q+Z];A[q+GLIDE]=5.5+rnd()*4;}
 function curve(A:Float64Array,q:number,u:number,k:number){const u2=u*u,u3=u2*u,d=A[q+DUR],a=2*u3-3*u2+1,b=(u3-2*u2+u)*d,c=3*u2-2*u3,e=(u3-u2)*d;return a*A[q+X0+k]+b*A[q+U0+k]+c*(k===0?A[q+TX]:k===1?A[q+TY]:A[q+TZ])+e*A[q+U1+k];}
 const blocked=(L:Live,x:number,y:number,z:number,y0:number)=>{const t=L.h.tall;if(t)for(let k=0;k<t.length;k++)if(y<y0+t[k][3]&&(x-t[k][0])**2+(z-t[k][1])**2<t[k][2]**2)return true;return false;};
 /** The curve down to (tx, ty, tz), if it is a good one: in the air all the way, round no trunk, through no roof. */
 function down(L:Live,i:number,tx:number,ty:number,tz:number,perch:number,speed:number,arc=0){const A=L.A,q=i*F,x=A[q+X],y=A[q+Y],z=A[q+Z],d=hypot(tx-x,ty-y,tz-z),dh=hypot(tx-x,tz-z)||1,g=at(L,tx,tz),keep=KEEP;keep[0]=A[q+TX];keep[1]=A[q+TY];keep[2]=A[q+TZ];keep[3]=A[q+DUR];keep[4]=A[q+U0];keep[5]=A[q+V0];keep[6]=A[q+W0];
  A[q+X0]=x;A[q+Y0]=y;A[q+Z0]=z;A[q+U0]=A[q+VX];A[q+V0]=A[q+VY]+arc;A[q+W0]=A[q+VZ];A[q+TX]=tx;A[q+TY]=ty;A[q+TZ]=tz;const e=perch>=0?.05:L.w.walk*L.w.size;A[q+U1]=(tx-x)/dh*e;A[q+V1]=-.35;A[q+W1]=(tz-z)/dh*e;A[q+DUR]=max(arc?.55:1.5,d/speed*1.25);
  let ok=true;for(let k=1;k<12&&ok;k++){const u=k/12,X_=curve(A,q,u,0),Y_=curve(A,q,u,1),Z_=curve(A,q,u,2);if(Y_<g+(u<.85?.16:.03)&&perch<0||perch>=0&&Y_<ty-1.2||blocked(L,X_,Y_,Z_,g))ok=false;}
  if(!ok){A[q+TX]=keep[0];A[q+TY]=keep[1];A[q+TZ]=keep[2];A[q+DUR]=keep[3];A[q+U0]=keep[4];A[q+V0]=keep[5];A[q+W0]=keep[6];return false;}A[q+M]=LAND;A[q+TT]=0;A[q+PERCH]=perch;return true;}
 function land(L:Live,i:number,f:AnimalFrame){const A=L.A,q=i*F,x=A[q+X],z=A[q+Z],far=(X_:number,Z_:number)=>hypot(X_-f.x,Z_-f.z);
  if(L.w.perches&&L.h.perches){const P=L.h.perches,s=floor(rnd()*P.length);for(let k=0;k<P.length;k++){const j=(s+k)%P.length,p=P[j];if(sitting(L,j)||far(p[0],p[2])<L.w.fear+3||A[q+VX]*(p[0]-x)+A[q+VZ]*(p[2]-z)<0)continue;if(down(L,i,p[0],p[1],p[2],j,5.4))return true;}return false;}
  const s=L.h.spots[L.spot]??L.h.spots[0];for(let k=0;k<5;k++){const a=rnd()*TAU,r=Math.sqrt(rnd())*(1+L.n*.16),tx=s[0]+sin(a)*r,tz=s[1]+cos(a)*r;if(A[q+VX]*(tx-x)+A[q+VZ]*(tz-z)<0||!free(L,tx,tz)||far(tx,tz)<L.w.fear||!alone(L,i,tx,tz,L.w.r*2+.5))continue;
   /* room for the last steps */const d=hypot(tx-x,tz-z)||1;if(!free(L,tx+(tx-x)/d*.4,tz+(tz-z)/d*.4))continue;if(down(L,i,tx,at(L,tx,tz),tz,-1,5)){A[q+SPOT]=L.spot;return true;}}return false;}
 /** A little bird's own short flight: from its perch to the ground or back, or to another place. */
 function flit(L:Live,i:number,toGround:boolean,from?:AnimalFrame){const A=L.A,q=i*F,P=L.h.perches??[],x=A[q+X],z=A[q+Z],was=A[q+PERCH];let best=-1,bd=1e9;
  if(!toGround){for(let k=0;k<P.length;k++){if(sitting(L,k))continue;const d=hypot(P[k][0]-x,P[k][2]-z)+rnd()*3-(from?hypot(P[k][0]-from.x,P[k][2]-from.z)*1.5:0);if(d<bd){bd=d;best=k;}}if(best<0)return false;
   {const p=P[best],d=hypot(p[0]-x,p[2]-z)||1;A[q+VX]=(p[0]-x)/d*1.6;A[q+VZ]=(p[2]-z)/d*1.6;A[q+VY]=1.4;if(!down(L,i,p[0],p[1],p[2],best,L.w.fly,1.2))return false;}return true;}
  for(let k=0;k<8;k++){const s=L.h.spots[floor(rnd()*L.h.spots.length)],a=rnd()*TAU,r=Math.sqrt(rnd())*L.h.roam*.8,tx=s[0]+sin(a)*r,tz=s[1]+cos(a)*r;if(hypot(tx-x,tz-z)>14||!free(L,tx,tz)||!alone(L,i,tx,tz,.45))continue;const d=hypot(tx-x,tz-z)||1;A[q+VX]=(tx-x)/d*1.3;A[q+VZ]=(tz-z)/d*1.3;A[q+VY]=.8;A[q+PERCH]=-1;if(down(L,i,tx,at(L,tx,tz),tz,-1,L.w.fly*.8,.8))return true;A[q+PERCH]=was;}return false;}
 // ------------------------------------------------------------------ fright
 function scare(L:Live,f:AnimalFrame){const A=L.A,w=L.w;let bolt=-1,sx=f.x,sz=f.z;const fast=f.speed>2.9,ahead=min(1.6,f.speed*.16);
  for(let i=0;i<L.n;i++){const q=i*F,m=A[q+M],air=m===FLY||m===LEAP;if(air)continue;const dx=A[q+X]-f.x,dz=A[q+Z]-f.z,dy=A[q+Y]-f.y,d=abs(dy)<3.5?hypot(dx,dz):99,k=B[3]>2.2?hypot(A[q+X]-B[1],A[q+Z]-B[2]):99;
   if(m===LAND){if(w.flock&&d<2.2&&A[q+TT]<A[q+DUR]*.6&&!f.reduced){/* somebody stands where it wants to come down */A[q+M]=FLY;A[q+TT]=0;A[q+PERCH]=-1;A[q+GLIDE]=2.5;}continue;}
   const run=fast&&d<w.fear+ahead||k<1.9||d<.62;
   if(run||L.w.perches&&d<w.shy){if(w.flock||w.hops){bolt=i;if(k<1.9){sx=B[1];sz=B[2];}}else aside(L,i,k<1.9?B[1]:f.x,k<1.9?B[2]:f.z,true);continue;}
   if(d<w.shy&&f.speed>.25&&!(m===WALK&&A[q+FAST])&&m!==HOP&&!(m===TURN&&A[q+FAST])){if(A[q+WAIT]<=0){aside(L,i,f.x,f.z,false);A[q+WAIT]=.35+rnd()*.5;}}}
  if(bolt<0)return;const q=bolt*F;
  if(!w.flock){/* one short flight, then it waits and looks, unless somebody really comes at it */if(A[q+WAIT]>0&&hypot(A[q+X]-sx,A[q+Z]-sz)>1.1)return;if(!flit(L,bolt,false,f))flit(L,bolt,true,f);A[q+WAIT]=3+rnd()*2;return;}
  if(f.reduced){aside(L,bolt,sx,sz,true);return;}
  /* the fright goes through the flock */for(let i=0;i<L.n;i++){const p=i*F;if(i!==bolt&&(w.perches||hypot(A[p+X]-A[q+X],A[p+Z]-A[q+Z])>5.5))continue;if(A[p+M]===FLY||A[p+M]===LEAP||A[p+M]===LAND)continue;leave(L,i,sx,sz,min(.32,hypot(A[p+X]-sx,A[p+Z]-sz)*.045)+rnd()*.10);}
  /* down again at the place that is furthest from whoever came */let b=-1,bd=-1;for(let k=0;k<L.h.spots.length;k++){const s=L.h.spots[k],d=min(hypot(s[0]-f.x,s[1]-f.z),24)+rnd()*7;if(d>bd){bd=d;b=k;}}L.spot=b;}
 function aside(L:Live,i:number,fx:number,fz:number,hard:boolean){const A=L.A,q=i*F,x=A[q+X],z=A[q+Z],a0=atan2(x-fx,z-fz),crab=L.h.kind==='crab';if(A[q+PERCH]>=0)return;
  if(!crab&&!L.w.swims&&hypot(x-fx,z-fz)<1.15&&A[q+M]!==WALK&&A[q+M]!==TURN)for(let k=0;k<6;k++){const a=a0+(k&1?1:-1)*k*.28,d=.34+rnd()*.14,tx=x+sin(a)*d,tz=z+cos(a)*d;if(free(L,tx,tz)&&alone(L,i,tx,tz,L.w.r*2+.1)){A[q+X0]=x;A[q+Z0]=z;A[q+TX]=tx;A[q+TZ]=tz;A[q+VX]=near(a,A[q+YAW]);set(A,q,HOP,.34);A[q+U0]=A[q+YAW];return;}}
  for(let k=0;k<10;k++){let a=a0+(k&1?1:-1)*k*.26;const d=(hard?1.7:1.1)+rnd()*.7;if(crab)a=abs(near(a0,A[q+YAW]+PI/2))<PI/2===(k<5)?A[q+YAW]+PI/2:A[q+YAW]-PI/2;const l=crab?d*(1-k%5*.16):d,tx=x+sin(a)*l,tz=z+cos(a)*l;if(clear(L,x,z,tx,tz)&&alone(L,i,tx,tz,L.w.r*2+.12)&&alone(L,i,x+sin(a)*.3,z+cos(a)*.3,L.w.r*2+.06)){walkTo(L,i,tx,tz,true);return;}}}
 // ------------------------------------------------------------------ one animal, one step
 function toward(A:Float64Array,k:number,v:number,r:number,dt:number){A[k]+=(v-A[k])*(1-exp(-r*dt));}
 function step(L:Live,i:number,dt:number,f:AnimalFrame){const A=L.A,q=i*F,w=L.w,h=L.h,sz=w.size,crab=h.kind==='crab',spec=LOOKS[h.kind].spec,cycle=(spec?.step??CRAB_STEP.step)*sz;let m=A[q+M];A[q+TT]+=dt;A[q+WAIT]-=dt;const t=A[q+TT];let open=0,amp=0,peck=0,look=0,pitch=0,roll=0,low=0,amt=0,quick=9;const wet=w.swims&&!!h.wet?.(A[q+X],A[q+Z]);
  if(m<=PREEN||m===STRETCH||m===TIP){const u=t/A[q+DUR];if(A[q+NEXT]<=0){A[q+NEXT]=.5+rnd()*1.6;if(!crab)A[q+DIR]=(rnd()-.5)*2.3;/* another way to look */}A[q+NEXT]-=dt;look=crab?0:A[q+DIR];
   if(m===STAND){peck=-.06;if(crab){/* never quite still: the claws feel about */peck=.10+.09*sin(t*2.3+i);A[q+JAW]=.18+.18*sin(t*3.1);}if(f.night&&!crab){low=.55;look*=.4;peck=.12;}}
   else if(m===PECK){if(crab){/* feeds: small claws to the mouth, by turns */A[q+JAW]=max(0,sin(t*7+i));peck=.25+.2*sin(t*3.5+i);}else{const b=.62,k=(t+i*.17)%b/b;peck=k<.30?1.55*ease(k/.30):k<.42?1.55:1.55-1.25*ease((k-.42)/.3);if(u>.92)peck=0;look*=.12;pitch=-.34*min(1,t*5)*(u>.9?0:1);quick=22;}}
   else if(m===PREEN){const s=A[q+HW];look=2.25*s;peck=.55+.16*sin(t*13)*(sin(t*2.1)>-.2?1:0);pitch=.05;if(u<.06||u>.92){look=0;peck=0;}quick=7;}
   else if(m===STRETCH){if(crab){peck=1;A[q+JAW]=.5+.5*sin(t*9);}else{const s=sin(PI*min(1,u));open=.92*ease(s*1.6);amp=.75*ease(s*1.6);pitch=.30*s;peck=-.18*s;quick=10;}}
   else if(m===TIP){/* a duck looks under water */const s=ease(min(1,t/.45))*ease((A[q+DUR]-t)/.4);pitch=-1.12*s;peck=.5*s;amt=1;A[q+PH]+=dt*1.7;quick=12;look=.12*sin(t*3);}
   if(wet&&m!==TIP){const c=sin(uNow.value*.33+i*2.1)*.05;A[q+X]+=c*dt;A[q+PH]+=dt*.35;amt=.6;}
   if(t>=A[q+DUR]){if(crab)A[q+JAW]=0;next(L,i,f);}}
  else if(m===WALK){const dx=A[q+TX]-A[q+X],dz=A[q+TZ]-A[q+Z],d=hypot(dx,dz),v0=(A[q+FAST]?w.run:w.walk)*sz*(crab?.6+.4*(sin(i*3+floor(t*1.5)*2)+1)/2:1);let v=v0;amt=1;
   if(w.hops&&!wet){/* hop by hop */const c=.26,hop=.115*sz*(A[q+FAST]?1.7:1),k=t%c,on=k<.15;let n=near(atan2(dx,dz),A[q+YAW]);n=max(-w.turn*dt,min(w.turn*dt,n));if(on){A[q+YAW]+=n*2.4;v=hop/.15;const s=min(d,v*dt),X_=A[q+X]+sin(A[q+YAW])*s,Z_=A[q+Z]+cos(A[q+YAW])*s;if(free(L,X_,Z_)&&alone(L,i,X_,Z_,w.r*2)){A[q+X]=X_;A[q+Z]=Z_;}else A[q+TT]+=99;A[q+HW]=sin(PI*k/.15)*.045*sz;}else A[q+HW]=0;amt=0;pitch=on?.16:0;A[q+PH]=.25;A[q+DROP]=A[q+HW];
    if(!on&&(d<.10||t>9)){A[q+HW]=0;next(L,i,f);}}
   else{let turn=0;if(crab){A[q+YAW]+=max(-.25*dt,min(.25*dt,near(atan2(-dz*A[q+DIR],dx*A[q+DIR]),A[q+YAW])));}else{const n=near(atan2(dx,dz),A[q+YAW]);turn=max(-1,min(1,n*2.2))*w.turn*(wet?1.1:1)*(A[q+FAST]?1.5:1);/* a sharp turn is a slow, tight arc */if(abs(n)>1)v*=.62;A[q+YAW]+=turn*dt;}
    A[q+KAP]+=((v>.01?turn*cycle/v:0)-A[q+KAP])*(1-exp(-10*dt));A[q+VX]+=(v-A[q+VX])*(1-exp(-(wet?2.2:12)*dt));v=A[q+VX];
    const a=crab?A[q+YAW]+A[q+DIR]*PI/2:A[q+YAW],mv=v*dt,X_=A[q+X]+sin(a)*mv,Z_=A[q+Z]+cos(a)*mv;let halt=A[q+END]>=0;
    if(!halt&&(d<.12+cycle*.5||abs(near(atan2(dx,dz),a))>2.2&&d<.5||t>(wet?14:11)||!free(L,X_+sin(a)*.16,Z_+cos(a)*.16)||!alone(L,i,X_+sin(a)*(cycle*.5+.05),Z_+cos(a)*(cycle*.5+.05),w.r*2+.06))){/* on to the next moment both feet are side by side */A[q+END]=(floor(A[q+PH]*2-.5)+1)/2+.25;if(A[q+END]-A[q+PH]>.5)A[q+END]-=.5;halt=true;}
    const p1=A[q+PH]+mv/cycle;if(wet){A[q+PH]+=dt*(.8+v*1.4);if(halt){A[q+END]=-1;A[q+VX]*=.5;if(free(L,X_,Z_)){A[q+X]=X_;A[q+Z]=Z_;}next(L,i,f);}else if(free(L,X_,Z_)){A[q+X]=X_;A[q+Z]=Z_;}else next(L,i,f);if(A[q+FAST]){open=.62;amp=.7;pitch=.12;}}
    else if(halt&&p1>=A[q+END]){const s=max(0,(A[q+END]-A[q+PH])*cycle);A[q+X]+=sin(a)*s;A[q+Z]+=cos(a)*s;A[q+PH]=A[q+END];A[q+END]=-1;A[q+KAP]=0;A[q+VX]=0;amt=0;next(L,i,f);}
    else{A[q+X]=X_;A[q+Z]=Z_;A[q+PH]=p1;}look=0;}}
  else if(m===TURN){const n=near(atan2(A[q+TX]-A[q+X],A[q+TZ]-A[q+Z]),A[q+YAW]),v=(A[q+FAST]?7:3.1)*(wet?.6:1),c=A[q+FAST]?3.4:2,s=max(-v*dt,min(v*dt,n));amt=1;A[q+YAW]+=s;A[q+KAP]=s/dt/c;const p0=A[q+PH];A[q+PH]=p0+c*dt;look=max(-.7,min(.7,n))*.6;
   if(abs(n)<.05&&(wet||floor(A[q+PH]*2-.5)!==floor(p0*2-.5))){if(!wet)A[q+PH]=floor(A[q+PH]*2-.5)/2+.25;A[q+KAP]=0;A[q+VX]=0;set(A,q,WALK,0);}}
  else if(m===HOP){const u=min(1,t/A[q+DUR]);A[q+X]=A[q+X0]+(A[q+TX]-A[q+X0])*u;A[q+Z]=A[q+Z0]+(A[q+TZ]-A[q+Z0])*u;A[q+YAW]=A[q+U0]+max(-1.1,min(1.1,A[q+VX]))*ease(u);A[q+HW]=sin(PI*u)*.13;A[q+DROP]=A[q+HW];open=u<.78?.85:.1;amp=.9;pitch=.12;quick=26;A[q+PH]=.25;if(u>=1){A[q+HW]=0;A[q+DROP]=0;A[q+VX]=0;next(L,i,f);}}
  else if(m===LEAP){low=1;quick=24;if(t<A[q+DUR]-.1)low=0;if(A[q+END]>=0||A[q+KAP]!==0){A[q+KAP]=0;A[q+END]=-1;}
   if(t>=A[q+DUR]){A[q+VX]=A[q+U0]*1.7;A[q+VZ]=A[q+W0]*1.7;A[q+VY]=2.9;A[q+PERCH]=-1;set(A,q,FLY,0);}}
  else if(m===FLY){fly(L,i,dt,f);open=1;if(A[q+OPEN]>.9)A[q+PH]=.25;/* the feet are away */const vh=hypot(A[q+VX],A[q+VZ]),up=A[q+VY]>.5||t<1.1,glide=!up&&sin(t*(h.kind==='gull'?.8:1.5)+i*1.7)>(h.kind==='gull'?-.35:.25);amp=glide?.03:up?1.05:.72;const Y_=atan2(A[q+VX],A[q+VZ]),n=near(Y_,A[q+YAW]);A[q+YAW]+=max(-9*dt,min(9*dt,n*(1-exp(-7*dt))));roll=max(-.75,min(.75,A[q+KAP]));pitch=max(-.5,min(.62,A[q+VY]/(vh+1.6)*.62));peck=pitch*.55;quick=t<.35?22:7;}
  else if(m===LAND){const u=min(1,t/A[q+DUR]),e=.02,x1=curve(A,q,u,0),y1=curve(A,q,u,1),z1=curve(A,q,u,2),dx=curve(A,q,min(1,u+e),0)-curve(A,q,max(0,u-e),0),dz=curve(A,q,min(1,u+e),2)-curve(A,q,max(0,u-e),2),left=(1-u)*A[q+DUR],per=(min(1,u+e)-max(0,u-e))*A[q+DUR];
   A[q+X]=x1;A[q+Y]=y1;A[q+Z]=z1;A[q+VX]=dx/per;A[q+VZ]=dz/per;A[q+VY]=(curve(A,q,min(1,u+e),1)-curve(A,q,max(0,u-e),1))/per;if(dx*dx+dz*dz>1e-8){const n=near(atan2(dx,dz),A[q+YAW]);A[q+YAW]+=max(-9*dt,min(9*dt,n*(1-exp(-7*dt))));roll=max(-.6,min(.6,n*1.6));}
   open=left<.07?.3:1;const brake=ease(1-left/.75);amp=left<.75?1:A[q+VY]>.2?.9:.10;pitch=.52*brake-.10*(1-brake);peck=.35*brake;quick=left<.12?20:8;
   if(u>=1){A[q+X]=A[q+TX];A[q+Y]=A[q+TY];A[q+Z]=A[q+TZ];A[q+KAP]=0;A[q+PH]=.25;A[q+END]=-1;if(A[q+PERCH]>=0||w.hops){A[q+VX]=0;set(A,q,STAND,.8+rnd());}else{/* the last bit on foot */const a=A[q+YAW],T_=.34;A[q+VX]=w.walk*sz;set(A,q,WALK,0);A[q+FAST]=0;A[q+TX]=A[q+X]+sin(a)*T_;A[q+TZ]=A[q+Z]+cos(a)*T_;}}}
  m=A[q+M];const air=m===FLY||m===LAND;
  if(!air){if(A[q+PERCH]>=0){const p=h.perches![A[q+PERCH]];A[q+Y]=p[1];}else{const y=at(L,A[q+X],A[q+Z]),s=y-A[q+Y];A[q+Y]=w.swims?A[q+Y]+max(-.9*dt,min(.9*dt,s)):y;}}
  toward(A,q+OPEN,open,open>A[q+OPEN]?max(quick,16):13,dt);A[q+AMT]+=(amt-A[q+AMT])*(1-exp(-14*dt));toward(A,q+AMP,amp,9,dt);if(A[q+OPEN]>.03)A[q+BEAT]=(A[q+BEAT]+dt*w.beat*TAU*(m===FLY&&t<.8||m===LAND?1.12:1))%(TAU*64);
  if(crab){toward(A,q+HP,peck,6,dt);if(m===WALK)toward(A,q+JAW,0,8,dt);}else{toward(A,q+HP,peck,quick,dt);toward(A,q+HY,look,m===PREEN?7:11,dt);}toward(A,q+PITCH,pitch,min(quick,16),dt);toward(A,q+ROLL,roll,5,dt);toward(A,q+LOW,low,m===LEAP?26:5,dt);}
 function fly(L:Live,i:number,dt:number,f:AnimalFrame){const A=L.A,q=i*F,w=L.w,c=L.h.air??[A[q+X],A[q+Z],9,8],t=A[q+TT],g=at(L,c[0],c[1]),x=A[q+X],y=A[q+Y],z=A[q+Z],R=c[2]+sin(i*2.4)*1.7,H=g+c[3]+sin(i*1.7+t*.7)*.8;
  /* round the middle, all the same way; each a little apart from the next */const a=atan2(x-c[0],z-c[1]),d=hypot(x-c[0],z-c[1]),out=max(-.9,min(.9,(R-d)*.28)),s=min(w.fly,1.9+t*4.4);let ux=cos(a)+sin(a)*out,uz=-sin(a)+cos(a)*out;const l=hypot(ux,uz)||1;ux/=l;uz/=l;
  const first=max(0,1-t/.9);/* first straight away from the fright */let wx=(ux*(1-first)+A[q+U0]*first)*s,wz=(uz*(1-first)+A[q+W0]*first)*s,wy=max(-1.6,min(t<.7?3.4:2.6,(H-y)*1.1));
  for(let k=0;k<L.n;k++){if(k===i)continue;const p=k*F;if(A[p+M]!==FLY&&A[p+M]!==LAND)continue;const dx=x-A[p+X],dy=y-A[p+Y],dz=z-A[p+Z],e=dx*dx+dy*dy+dz*dz;if(e<1.7&&e>1e-6){const r=Math.sqrt(e),u=(1.3-r)/r*3.4;wx+=dx*u;wy+=dy*u*.8;wz+=dz*u;}}
  {const dx=x-f.x,dy=y-f.y-1,dz=z-f.z,e=dx*dx+dy*dy+dz*dz;if(e<9){const r=Math.sqrt(e)||1,u=(3-r)/r*4;wx+=dx*u;wz+=dz*u;wy+=abs(dy)*u*.4;}}
  const tl=L.h.tall;if(tl)for(let k=0;k<tl.length;k++){const p=tl[k],dx=x-p[0],dz=z-p[1],r=hypot(dx,dz)||1;if(y<g+p[3]+.5&&r<p[2]+1.4){const u=(p[2]+1.4-r)*4/r;wx+=dx*u;wz+=dz*u;wy=max(wy,1.6);}}
  const lim=(t<.6?16:7.5)*dt,ax=wx-A[q+VX],ay=wy-A[q+VY],az=wz-A[q+VZ],al=hypot(ax,ay,az)||1,k=min(1,lim/al)*min(1,.25+al*.5);const v=hypot(A[q+VX],A[q+VZ])||1,side=(A[q+VZ]*ax-A[q+VX]*az)/v;A[q+KAP]+=(max(-1,min(1,-side*.16))-A[q+KAP])*(1-exp(-4*dt));
  A[q+VX]+=ax*k;A[q+VY]+=ay*k;A[q+VZ]+=az*k;A[q+X]+=A[q+VX]*dt;A[q+Y]+=A[q+VY]*dt;A[q+Z]+=A[q+VZ]*dt;if(A[q+Y]<g+.02&&t>.2)A[q+Y]=g+.02;
  if(t>A[q+GLIDE]&&t>1.6&&y>g+2){A[q+KAP]*=.9;if(land(L,i,f)){A[q+KAP]=0;}else A[q+GLIDE]=t+.35+rnd()*.3;}}
 // ------------------------------------------------------------------ the picture
 function write(p:Pool,L:Live,to:number){const A=L.A,a=p.a[0].array as Float32Array,b=p.a[1].array as Float32Array,c=p.a[2].array as Float32Array,d=p.a[3].array as Float32Array,kind=L.h.kind,crab=kind==='crab',sz=L.w.size;for(let i=0;i<L.n;i++){const q=i*F;ball.center.set(A[q+X],A[q+Y],A[q+Z]);ball.radius=1.4+(L.d+16)*.09;/* the camera is last picture's: room for a fast turn */if(!frustum.intersectsSphere(ball))continue;const k=to++*4,m=A[q+M],air=m===FLY||m===LAND,wet=L.w.swims&&!air&&!!L.h.wet?.(A[q+X],A[q+Z]),up=m===HOP||L.w.hops&&m===WALK?A[q+HW]:0;
   a[k]=A[q+X];a[k+1]=A[q+Y]+up;a[k+2]=A[q+Z];a[k+3]=A[q+YAW];b[k]=A[q+PH]%64;b[k+1]=A[q+AMT];b[k+2]=crab?0:A[q+OPEN];b[k+3]=floor(A[q+AMP]*100)+min(.9999,A[q+BEAT]/TAU%1);
   c[k]=crab?max(0,A[q+HP]):A[q+HP];c[k+1]=crab?A[q+JAW]:A[q+HY];c[k+2]=crab?0:A[q+PITCH];c[k+3]=crab?A[q+DIR]:air?A[q+ROLL]:A[q+KAP]*(1-A[q+OPEN]);
   d[k]=L.look[i]+(m===TURN?.35:0)/* small steps */;d[k+1]=sz*(1+((i*37)%11-5)*.012);d[k+2]=wet?-(DRAFT+.012):A[q+PERCH]>=0&&!air?99:air?max(0,A[q+Y]-at(L,A[q+X],A[q+Z])):up;d[k+3]=A[q+LOW];}
  return to;}
 return {
  stats,herds:herds as readonly Live[],pools,
  /** A group of animals. The answer takes it out again. */
  add(h:Herd){const w=KINDS[h.kind],all=h.start.length,n=all,b=h.box,A=new Float64Array(all*F),L:Live={h,w,n,all,A,look:new Uint8Array(all),grid:null,nx:0,nz:0,cx:(b[0]+b[1])/2,cz:(b[2]+b[3])/2,cy:h.floor((b[0]+b[1])/2,(b[2]+b[3])/2),rad:hypot(b[1]-b[0],b[3]-b[2])/2+2,acc:0,awake:false,d:1e9,seen:false,busy:0,spot:0,turnAt:0,ask:0,ball:[]};
   h.start.forEach((s,i)=>{const q=i*F;A[q+X]=s[0];A[q+Z]=s[1];A[q+YAW]=s[2];L.look[i]=s[3]??0;A[q+PERCH]=-1;A[q+PH]=.25;A[q+END]=-1;A[q+DIR]=1;A[q+BEAT]=i;A[q+M]=STAND;A[q+DUR]=.3+(i*.77)%2.6;let bd=1e9;h.spots.forEach((p,k)=>{const d=hypot(p[0]-s[0],p[1]-s[1]);if(d<bd){bd=d;A[q+SPOT]=k;}});
    if(w.perches)h.perches?.forEach((p,k)=>{if(abs(p[0]-s[0])<.02&&abs(p[2]-s[1])<.02&&A[q+PERCH]<0)A[q+PERCH]=k;});A[q+Y]=A[q+PERCH]>=0?h.perches![A[q+PERCH]][1]:at(L,s[0],s[1]);});
   herds.push(L);let need=0;for(const l of herds)if(l.h.kind===h.kind)need+=l.all;pool(h.kind,need);return ()=>{const k=herds.indexOf(L);if(k>=0)herds.splice(k,1);};},
  update(f:AnimalFrame){const dt=min(.05,max(0,f.dt));if(f.ball&&dt>0){B[3]=had?hypot(f.ball.x-B[1],f.ball.z-B[2])/dt:0;if(B[3]>60)B[3]=0;B[1]=f.ball.x;B[2]=f.ball.z;had=true;}else if(!f.ball){had=false;B[3]=0;}
   uNow.value=(uNow.value+dt)%3600;{const k=max(.35,sun.y),e=f.night?.10:.44;uFall.value.set(-sun.x/k,e,-sun.z/k);}
   stats.drawn=stats.stepped=stats.draws=stats.flying=0;let cam=false;for(let k=0;k<list.length;k++)list[k].mesh.visible=false;
   for(let k=0;k<herds.length;k++){const L=herds[k],b=L.h.box;L.d=hypot(max(b[0]-f.x,0,f.x-b[1]),max(b[2]-f.z,0,f.z-b[3]));L.seen=false;if(L.d>draw)continue;if(!L.grid){ground(L);/* whoever stands in something steps beside it, before it is seen */for(let i=0;i<L.n;i++){const q=i*F;if(L.A[q+PERCH]>=0||free(L,L.A[q+X],L.A[q+Z])&&alone(L,i,L.A[q+X],L.A[q+Z],L.w.r*2))continue;for(let s=1;s<160;s++){const a=s*2.4,r=.10*Math.sqrt(s)*2,x=L.h.start[i][0]+sin(a)*r,z=L.h.start[i][1]+cos(a)*r;if(free(L,x,z)&&alone(L,i,x,z,L.w.r*2+.04)){L.A[q+X]=x;L.A[q+Z]=z;L.A[q+Y]=at(L,x,z);break;}}}}
    if(!cam){cam=true;f.camera.updateMatrixWorld();pm.multiplyMatrices(f.camera.projectionMatrix,f.camera.matrixWorldInverse);frustum.setFromProjectionMatrix(pm);}
    ball.center.set(L.cx,L.cy+4,L.cz);ball.radius=L.rad;const seen=L.seen=frustum.intersectsSphere(ball);
    /* a hot phone has fewer of them: they go and come only while nobody looks */const want=Math.ceil(L.all*(f.tier>=3?.4:f.tier>=2?.6:phone&&L.all>9?.6:1));if(want!==L.n&&(!seen||L.d>30||!L.awake)){for(let i=L.n;i<want;i++){const q=i*F;L.A[q+M]=STAND;L.A[q+TT]=0;L.A[q+OPEN]=0;}L.n=want;}
    L.awake=true;if(!seen&&L.d>7)continue;let s=dt;if(L.d>NEAR||f.tier>=3&&L.d>14){L.acc+=dt;if(L.acc<FAR_STEP)s=0;else{s=min(.13,L.acc);L.acc=0;}}
    if(s>0){L.ask-=s;if(L.ask<=0||L.d<9){scare(L,f);L.ask=.1;}for(let i=0;i<L.n;i++){step(L,i,s,f);if(L.A[i*F+M]===FLY)stats.flying++;}stats.stepped+=L.n;}}
   for(let j=0;j<list.length;j++){const p=list[j];let n=0;for(let k=0;k<herds.length;k++){const L=herds[k];if(L.h.kind===p.kind&&L.seen&&L.d<=draw)n=write(p,L,n);}(p.mesh.geometry as T.InstancedBufferGeometry).instanceCount=n;p.mesh.visible=n>0;if(n){for(let k=0;k<4;k++)p.a[k].needsUpdate=true;stats.draws++;stats.drawn+=n;}}},
  dispose(){for(const p of pools.values()){p.mesh.removeFromParent();p.mesh.geometry.dispose();(p.mesh.material as T.Material).dispose();}pools.clear();list.length=0;herds.length=0;}};}
export type Animals=ReturnType<typeof createAnimals>;
