/**
 * The great ones of the open blue: whale shark, humpback, a pair of mantas. Shapes, marks and swimming are those of the animals you meet at the surface (lib/graphics/seaCreaturesKit.ts),
 * so it is the same whale from above and from below; only the light is this world's. They are moments, not wallpaper: one comes out of the haze, goes by beside you and is gone.
 * Football idea: watch the big striker's run early, then you know where it ends.
 */
import * as T from 'three';
import {CREATURE_TEXT as K,geometry,humpbackModel,mantaModel,putting,sink,whaleSharkModel,type Patch} from '../../graphics/seaCreaturesKit';
import {FINISH,WATER_GLSL,type WaterUniforms} from '../water';
import {jolt,knocks,known,ROUND_YOU,ROW,YOU_THERE,type Tier} from './kit';
export type GiantKind='whale-shark'|'humpback'|'manta';
export const GIANTS:readonly GiantKind[]=['whale-shark','manta','humpback'];
/** What their shapes are called in the file of the ready ones (ready.ts). */export const GREAT='great-';
const OF={'whale-shark':['shark','varying vec3 vCrT;',''],humpback:['hump','varying float vCrUnder;','vCrUnder=normal.y<0.?1.:0.;'],manta:['manta','varying vec3 vCrT;varying float vCrUp;','vCrUp=normal.y;']} as const;
export function giantMaterial(U:WaterUniforms,kind:GiantKind){
 const [k,vary,more]=OF[kind],many=kind==='manta',lid=K.lid[k],gloss=k==='shark'?'.14':k==='hump'?'.12':'.05';
 return new T.ShaderMaterial({name:'life-'+kind,uniforms:{...U,uCr:{value:new T.Vector4()},uBeat:{value:new T.Vector4(0,1,0,0)},uYou:YOU_THERE},vertexShader:/* glsl */`uniform vec4 uCr,uBeat;${ROUND_YOU}${K.head}${vary}${many?'attribute float aPhase;':''}varying vec3 vP;
void main(){vec3 transformed=position;${K[k]}${more}
 vec4 w=vec4(transformed,1.);float o=modelMatrix[3].y;
 #ifdef USE_INSTANCING
 w=instanceMatrix*w;o+=instanceMatrix[3].y;
 #endif
 w=modelMatrix*w;w.xyz=roundYou(w.xyz,o);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;${many?'if(crGone)gl_Position=vec4(2.,2.,2.,1.);':''}}`,
 fragmentShader:WATER_GLSL(2)+/* glsl */`uniform vec4 uCr;varying vec3 vP;varying vec4 vCrS;varying vec3 vCrP,vCrN;varying float vCrM;${vary}
${K.help}
void main(){vec4 S=vCrS;vec3 P=vCrP,n=normalize(vCrN),V=normalize(uCam-vP),col=vec3(.5);float part=S.x;
${k==='shark'?K.sharkPaint:k==='hump'?K.humpPaint:K.mantaPaint}
 if(part>1.5&&part<2.5)col=crEye(S.yz,${gloss},${lid});
 vec3 l=lightUp(col,n,vP,1.)+col*uUp*.22;float nv=max(dot(n,V),0.);l+=(uUp*.7+uAhead*.4)*.30*pow(1.-nv,3.)*(.35+.65*max(n.y,0.));
 vec3 h=normalize(uSunDir+V);l+=uKey*.10*pow(max(dot(n,h),0.),18.)*exp(vP.y*.05);
 // so big that you make it out further than a coral: first a shape in the blue, then its marks
 vec3 v=vP-uCam;float w=length(v);vec3 keep=exp(-max(0.,w-4.)*vec3(.050,.027,.023)*.72)*(1.-smoothstep(50.,82.,w));vec3 c=mix(waterTint(v/w),l,keep)+(uGlow*.75+.08)*sunRays(v);
 gl_FragColor=vec4(c,1.);${FINISH}}`});}
type Shapes={near:T.BufferGeometry;far:T.BufferGeometry};
/** Its shape, a few rows a step: a whole whale in one picture was a hitch of 6 ms. */
export function* greatShapes(kind:GiantKind):Generator<void,Shapes>{const ready=known(GREAT+kind);if(ready)return ready;let P:Patch[]=[],S=new T.Sphere();const hold=(p:Patch[],s:T.Sphere)=>{P=p;S=s;return null as never;};
 if(kind==='manta'){mantaModel(hold);yield;const o=sink();for(const q of P)if(q.fu&&q.fv)yield* putting(o,q,q.fu,q.fv,false,10);for(const q of P)yield* putting(o,q,q.us,q.vs,true,0);yield;const g=geometry(o,S);return{near:g,far:g};}
 if(kind==='humpback')humpbackModel(hold);else whaleSharkModel(hold);yield;const n=sink(),f=sink();for(const q of P){yield* putting(n,q,q.us,q.vs,true,0);if(q.fu&&q.fv)yield* putting(f,q,q.fu,q.fv,false,0);}yield;const near=geometry(n,S);yield;return{near,far:geometry(f,S)};}
export function* giantSteps(U:WaterUniforms,kind:GiantKind,tier:Tier):Generator<void,Giant>{const s=yield* greatShapes(kind);yield;return createGiant(U,kind,tier,s);}
/** One pass: where it swims in from and what it does. */
function createGiant(U:WaterUniforms,kind:GiantKind,tier:Tier,{near,far}:Shapes){
 const m=giantMaterial(U,kind),many=kind==='manta',kill:{dispose():void}[]=[m];let mesh:T.Mesh;
 if(many){near.setAttribute('aPhase',new T.InstancedBufferAttribute(new Float32Array([0,2.1]),1));const i=new T.InstancedMesh(near,m,tier>1?1:2);i.boundingSphere=new T.Sphere(new T.Vector3(),9);mesh=i;kill.push(i);}else mesh=new T.Mesh(near,m);
 for(const g of new Set([near,far])){if(!many)g.boundingSphere=new T.Sphere(new T.Vector3(),9);kill.push(g);}mesh.name='life-'+kind;mesh.visible=false;mesh.matrixAutoUpdate=false;/* you can bump into it (bump.ts): x y z, nose down, yaw, roll, size, squash */const rows=many?(mesh as T.InstancedMesh).count:1,K_=knocks(rows),P=new Float64Array(8);Object.assign(mesh,{knock:K_,who:Int16Array.from({length:rows},(_,i)=>i)});
 const M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),at=new T.Vector3(),one=new T.Vector3(1,1,1),speed=many?3.4:kind==='humpback'?3.3:2.9,size=many?1.35:1,gap=many?3.4:8.5;
 /** How it turns `s` seconds after it set off (rad/s): in one long bow past you, then slowly back; `bow` = its sharpest, `calm` = so long that takes (s). */const bow=many?.085:.045,calm=many?14:22,bent=(s:number)=>turn+side*bow*Math.sin(Math.PI*s/calm);let since=0,bank=0;let x=0,y=0,z=0,yaw=0,turn=0,left=0,seed=0,beat=0,lift=0,pitch=0,side=1;/** How far each has turned to you after a touch: in two soft steps, for whoever is as long as a bus turns slowly. */const eased=new Float32Array(2*(many?8:1)),/** So fast it goes aside (m/s, + = to its left), wanted and real; the ground under its way, seen and followed; how high it was. */G=new Float64Array(5);const cr=m.uniforms.uCr.value as T.Vector4,be=m.uniforms.uBeat.value as T.Vector4;
 return{kind,mesh,get on(){return left>0;},get place(){return{x,y,z};},
  /** It comes from ahead, out of the haze on one side, and crosses in front of you to the other. */
  start(who:{x:number;y:number;z:number;yaw:number},s:number){side=s;const c=Math.cos(who.yaw),n=Math.sin(who.yaw),a=many?9:16,b=many?25:36;x=who.x+n*a+c*side*b;z=who.z+c*a-n*side*b;yaw=who.yaw-side*(Math.PI/2+(many?.35:.22));turn=side*(many?.012:.006);y=Math.min(many?-2:-4.6,who.y+(many?.7:1.3));left=many?26:42;since=0;bank=0;lift=0;beat=0;pitch=0;G.fill(0);G[4]=NaN;eased.fill(0);seed+=1.7;},
  /** Whether its whole way, as far as you can see it, is free (looked at once a second, before anybody sees it). */
  free(ok:(x:number,z:number)=>boolean){let X=x,Z=z,a=yaw;for(let i=0;i<=left;i++){if(!ok(X,Z))return false;a+=bent(since+i);X+=Math.sin(a)*speed;Z+=Math.cos(a)*speed;}return true;},
  frame(dt:number,t:number,who:{x:number;y:number;z:number},floor:(x:number,z:number)=>number|null){if(left<=0){mesh.visible=false;return;}left-=dt;const c=U.uCam.value,far_=Math.hypot(x-c.x,y-c.y,z-c.z);if(far_>86&&left<30)left=0;
   since+=dt;const now=bent(since);yaw+=now*dt;const fx=Math.sin(yaw),fz=Math.cos(yaw);x+=fx*speed*dt;z+=fz*speed*dt;
   /* Whoever is in its way it goes round while there is still room; who comes up to its side may touch it: then it is solid and hardly moves (bump.ts). The lens it leaves a little more.
      It bends its whole way aside, nose first, and slowly, as one does who is as long as a bus (Dec 27 2026: it was pushed aside at three metres a second from one picture to the next, looking straight on) */
   let want=0;for(let i=0;i<2;i++){const p=i?c:who,dx=x-p.x,dz=z-p.z,d=Math.sqrt(dx*dx+dz*dz)||1,across=dx*fz-dz*fx,along=-(dx*fx+dz*fz),k=Math.max(0,1-Math.abs(across)/gap)*Math.max(0,1-Math.max(0,along-6)/20)*Math.max(0,Math.min(1,i?(along+9)/6:(along-1)/5))*(i?.6:1);want+=(across>=0?1:-1)*(k*(many?4:3.4)+(i?Math.max(0,gap*.35-d)*.8:0));}
   {const e=1-Math.exp(-dt*(many?1.35:1)),was=G[1];G[0]+=(want-G[0])*e;G[1]+=(G[0]-G[1])*e;x+=fz*G[1]*dt;z-=fx*G[1]*dt;/* it leans into its bow */{const lean=-(now+(dt>0?(G[1]-was)/dt/speed:0))*(many?3.6:3),most=many?.6:.3;bank+=(Math.max(-most,Math.min(most,lean))-bank)*(1-Math.exp(-dt*(many?1.5:1)));}}
   let need=0;for(let a=-9;a<28;a+=9){const f=floor(x+fx*a,z+fz*a);if(f!==null)need=Math.max(need,Math.min(many?-1.4:-3,f+(many?2:3.6))-y);}G[2]+=(need-G[2])*(1-Math.exp(-dt*(need>G[2]?2:.6)));lift+=(G[2]-lift)*(1-Math.exp(-dt*2));
   const Y=y+lift+.4*Math.sin(t*.4+seed);/* its nose goes up and down as its way does */if(dt>0){const v=G[4]===G[4]?(Y-G[4])/dt:0;pitch+=(Math.max(-.3,Math.min(.3,Math.atan2(v,speed)))-pitch)*(1-Math.exp(-dt*1.6));G[4]=Y;}beat+=dt*(kind==='humpback'?1.15:1.5);const head=yaw+Math.atan2(G[1],speed);
   const d=Math.hypot(x-c.x,Y-c.y,z-c.z);let felt=0;const step=dt>.1?.1:dt;
   /** Where the k-th is, and what it does when you touch it: the side you touched comes up slowly, so that an eye looks at you, and it swims on. */
   const lay=(k:number)=>{const T_=t%600,ph=k*2.1;K_.beat[k]=many?T_*1.55+ph+.35*Math.sin(T_*.47+ph):beat%6283.18;P[3]=-pitch;P[4]=head;P[5]=bank;P[7]=0;if(K_.live[k]){jolt(K_,k,P,t,1);}{const h=K_.live[k]?K_.hit[k]*(K_.row[k*ROW+8]<0?1:-1):0,j=k*2,a=1-Math.exp(-step*(many?7:3.2));eased[j]+=(h-eased[j])*a;eased[j+1]+=(eased[j]-eased[j+1])*a;const f=eased[j+1];P[5]+=(many?.62:.30)*f*(K_.calm?.4:1);if(many)P[1]+=.35*(f<0?-f:f);felt=f;}at.set(P[0],P[1],P[2]);e.set(P[5],P[4]-Math.PI/2,-P[3]);q.setFromEuler(e);};
   if(many){const i=mesh as T.InstancedMesh;for(let k=0;k<i.count;k++){P[0]=x-fx*3.6*k+fz*2.8*k*side;P[1]=Y-.9*k+.3*Math.sin(t*.5+k*2);P[2]=z-fz*3.6*k-fx*2.8*k*side;lay(k);i.setMatrixAt(k,M.compose(at,q,one.setScalar(size*(1-.14*k))));}i.instanceMatrix.needsUpdate=true;i.boundingSphere!.center.set(x,Y,z);cr.set(t%600,0,0,tier>1?1:0);}
   else{P[0]=x;P[1]=Y;P[2]=z;lay(0);mesh.matrix.compose(at,q,one.setScalar(size));mesh.matrixWorldNeedsUpdate=true;be.set(beat%6283.18,.85,turn*1.2-/* its head turns a little to you */felt*.035,0);const k=tier>1?1:Math.max(0,Math.min(1,(d-46)/18));cr.set(t%600,0,t*.55,k);mesh.geometry=k>=1?far:near;}
   mesh.visible=true;},
  /** Pictures: here and now. */
  stop(){left=0;mesh.visible=false;},
  dispose(){kill.forEach(k=>k.dispose());}};}
export type Giant=ReturnType<typeof createGiant>;
