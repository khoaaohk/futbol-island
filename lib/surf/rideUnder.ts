/**
 * What hangs in the water is seen through it. The sea is one solid skin with the reef painted on it, so legs and arms
 * would end at the surface. Here they are drawn a second time, only the part below the surface, and MOVED ALONG THE LINE OF SIGHT up to just
 * over the skin: on the screen every point stays where it is, for the depth test it lies on the water. So the water does not hide it, the dry
 * part of the body and the board still do, and so does a wall of water standing in between. Tinted by the depth, swaying, gone at 1.2 m.
 * Draws: legs, the friends' legs, after a fall the body; the board needs none, its deck is dry; none when nothing is under water. Shadows and rings go into the wash's own mesh.
 */
import * as T from 'three';
import {beanFarGeometry,type BeanMaterial} from '../graphics/beanSkin';
import {updateRigMatrices} from '../graphics/playerBatch';
import {floatOn} from './rideFloat';
import type {Sea} from './waveShape';
import type {Friends} from './rideFriends';
import type {Mates} from './rideMates';
import type {RideSim} from './rideSim';
import type {createSurfer} from './rideSurfer';
import type {SurfWorld} from './surfWorld';
type State=RideSim['state'];

const VERTEX=`{vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;vec4 pl=wetPlane[gl_InstanceID],on=wetBoard[gl_InstanceID],to=wetNose[gl_InstanceID];vWetK=wetK[gl_InstanceID];
#else
vec4 pl=wetPlane[0],on=wetBoard[0],to=wetNose[0];vWetK=wetK[0];
#endif
wp=modelMatrix*wp;float d=dot(pl.xyz,wp.xyz)-pl.w,c=dot(pl.xyz,cameraPosition)-pl.w;vWet=-d;vWetP=wp.xyz;
if(d<0.){// water bends the light: what is below looks nearer to the surface, and it sways
 float k=min(-d*4.,1.)*.018;wp.xyz+=/* no lift towards the surface: the water stands back from the boards (surfWave.ts), the leg itself would show beside its picture */vec3(sin(wp.y*13.+wetTime*2.7+wp.z*3.),0.,sin(wp.y*11.-wetTime*2.3+wp.x*3.))*k*.6;}
if(d<.03&&c>.1){float s0=(c-.03)/(c-d),far=max(1.-s0,0.)*distance(cameraPosition,wp.xyz),h=.018+.03*exp(-1.5*far);wp.xyz=cameraPosition+(wp.xyz-cameraPosition)*((c-h)/(c-d));}
{vec3 b=wp.xyz-on.xyz;vWetB=on.w>.5?vec2(dot(b,to.xyz),dot(b,cross(pl.xyz,to.xyz))):vec2(9.);}// where the line of sight meets the water, seen from the board: along it, across it
mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;}`;
const PIXEL=`{if(vWet<-.004||vWetK<.01)discard;
 // the board lies on the water between you and what hangs below it: its deck is as low as the skin, so the depth test alone let a foot lie on top (owner, Dec 23)
 {float u=vWetB.x/2.16+.5;if(u>0.&&u<1.&&abs(vWetB.y)<.345*pow(clamp(sin(3.14159*pow(u*.93+.07,.86)),0.,1.),.52))discard;}
 float d=max(vWet,0.);
 float net=sin(vWetP.x*9.+1.7*sin(vWetP.z*7.+wetTime*1.3)+wetTime)*sin(vWetP.z*10.+1.5*sin(vWetP.x*8.-wetTime*1.1)-wetTime*.8);
 outgoingLight*=mix(vec3(1.),vec3(.62,.93,.96),min(1.,.35+d*2.));outgoingLight+=wetSun*smoothstep(.45,.95,abs(net))*.10*exp(-d*2.);
 outgoingLight=mix(outgoingLight,wetTone,1.-exp(-.20-d*2.6));
 outgoingLight=mix(outgoingLight,wetFoam,(1.-smoothstep(.0,.05,d))*.42);
 diffuseColor.a*=vWetK*(1.-smoothstep(.12,1.0,d))*.92;}`;
type Uniforms={wetPlane:{value:T.Vector4[]};/** the board on that water: its middle (w = 1 it is there), its nose */wetBoard:{value:T.Vector4[]};wetNose:{value:T.Vector4[]};wetK:{value:number[]};wetTime:{value:number};wetTone:{value:T.Color};wetSun:{value:T.Color};wetFoam:{value:T.Color}};
/** Any of three's lit materials, or the bean's: the same look, seen through the water. */
function wetSkin<M extends T.MeshStandardMaterial>(from:M,U:Uniforms,count:number):M{
 const m=from.clone() as M,before=m.onBeforeCompile,key=m.customProgramCacheKey();m.transparent=true;m.depthWrite=true;m.name=from.name+'-wet';
 m.onBeforeCompile=(s,r)=>{before.call(m,s,r);Object.assign(s.uniforms,U);const pars=`uniform vec4 wetPlane[${count}];uniform vec4 wetBoard[${count}],wetNose[${count}];uniform float wetK[${count}],wetTime;varying float vWet,vWetK;varying vec3 vWetP;varying vec2 vWetB;\n`;
  s.vertexShader=pars+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+VERTEX);
  s.fragmentShader=pars.replace(/uniform vec4.*?;uniform vec4.*?;uniform float wetK\[\d+\],wetTime;/,'uniform float wetTime;uniform vec3 wetTone,wetSun,wetFoam;')+s.fragmentShader.replace('#include <opaque_fragment>',PIXEL+'\n#include <opaque_fragment>');};
 m.customProgramCacheKey=()=>key+'-wet'+count;return m;}

const PLANES=3;/* two friends and you */
/** Where the light from the reef leaves the water for this lens: straight down `deep` metres under (x, y, z). Out: the place on the surface. */
export function throughWater(x:number,y:number,z:number,deep:number,lens:{x:number;y:number;z:number},out:{x:number;z:number}){
 const up=Math.max(.2,lens.y-y),dx=lens.x-x,dz=lens.z-z,l=Math.hypot(dx,dz)||1e-6;let q=deep*.7;/* metres towards the lens: the angle in the water follows the one in the air (n = 1.33) */
 for(let i=0;i<4;i++){const a=(l-q)/up,s=.752*a/Math.hypot(1,a);q+=(Math.min(l,deep*s/Math.sqrt(1-s*s))-q)*.7;}
 out.x=x+dx/l*q;out.z=z+dz/l*q;return out;}

export function createUnder(world:SurfWorld,surfer:ReturnType<typeof createSurfer>,rigRoot:T.Object3D,friends:Friends,seaNow?:()=>Sea){
 let sea:Record<string,{value:unknown}>={};world.scene.traverse(m=>{const u=((m as T.Mesh).material as T.ShaderMaterial|undefined)?.uniforms;if(u?.uShallow&&u.uBig)sea=u;});
 const tone=new T.Color(),far=new T.Color(),shared={wetTime:{value:0},wetTone:{value:tone},wetSun:{value:(sea.uSunCol?.value as T.Color)??new T.Color()},wetFoam:{value:(sea.uFoam?.value as T.Color)??new T.Color()}};
 const uniforms=(n:number):Uniforms=>({...shared,wetPlane:{value:Array.from({length:n},()=>new T.Vector4(0,1,0,0))},wetBoard:{value:Array.from({length:n},()=>new T.Vector4())},wetNose:{value:Array.from({length:n},()=>new T.Vector4(1,0,0,0))},wetK:{value:new Array(n).fill(0)}});
 const mine=uniforms(1),theirs=uniforms(PLANES),made:T.Mesh[]=[],own:T.Material[]=[];
 const again=(of:T.Object3D|undefined)=>{if(!of)return null;const from=of as T.Mesh,mat=wetSkin(from.material as T.MeshStandardMaterial,mine,1),m=new T.Mesh(beanFarGeometry(from.geometry)??from.geometry,mat);m.name=from.name+'-wet';m.matrixAutoUpdate=false;m.matrix.copy(from.matrix);m.frustumCulled=false;m.renderOrder=14;m.visible=false;from.parent!.add(m);made.push(m);own.push(mat);return m;};
 const limbs=again(rigRoot.getObjectByName('bean-limbs')),body=again(rigRoot.getObjectByName('bean-body'));
 /* the friends: the batch's own rows and places, once more */let crew:{from:T.InstancedMesh;mesh:T.InstancedMesh}[]=[];
 const friendsLegs=()=>{for(const o of friends.root.children){const from=o as T.InstancedMesh;if(!from.isInstancedMesh||(from.material as BeanMaterial).beanKind!=='limbs'||crew.some(c=>c.from===from))continue;
   const mat=wetSkin(from.material as BeanMaterial,theirs,PLANES);mat.setBeanData((from.material as BeanMaterial).beanUniforms.beanData.value!,(from.material as BeanMaterial).beanUniforms.beanDyn.value!);const mesh=new T.InstancedMesh(beanFarGeometry((friends.crew[0].rig.root.getObjectByName('bean-limbs') as T.Mesh).geometry)??from.geometry,mat,1);mesh.instanceMatrix=from.instanceMatrix;mesh.name='surf-friends-wet';mesh.frustumCulled=false;mesh.renderOrder=14;mesh.visible=false;crew.push({from,mesh});own.push(mat);}
  for(const c of crew)if(!c.mesh.parent)world.scene.add(c.mesh);};
 /** 1 on the open sea .. 0 while a wave lifts you: there the water is thick, no leg and no shade is seen through it (they stood on the crest, owner Dec 23). Only the place decides, so it comes and goes as softly as the wave. */
 const calm_=(at:{y:number},n:{y:number})=>(1-T.MathUtils.smoothstep(at.y,.45,1.25))*T.MathUtils.smoothstep(n.y,.93,.985);
 const knee=new T.Vector3(),ankle=new T.Vector3(),spot={x:0,z:0},flat={pos:{x:0,y:0,z:0},normal:{x:0,y:1,z:0},nose:{x:1,y:0,z:0}},ripe=[0,.5,.2,.8,.4,.9];let k=0,clock=0;
 const DEEP=()=>(sea.uBig?.value as T.Vector4|undefined)?.x??1.5;
 type Joints=typeof surfer.pose.joints;
 /** Where a leg goes into the water: a small ring that comes and goes. */
 const legs=(J:Joints,at:{x:number;y:number;z:number},n:{x:number;y:number;z:number},on:number,slot:number,dt:number)=>{for(let i=0;i<2;i++){J.knee[i].getWorldPosition(knee);J.ankle[i].getWorldPosition(ankle);const h=(p:T.Vector3)=>(p.x-at.x)*n.x+(p.y-at.y)*n.y+(p.z-at.z)*n.z,a=h(knee),b=h(ankle);
   if(on<.05||a<=0||b>=0){surfer.wash.ring(slot+i,0,0,0,0,0);continue;}knee.lerp(ankle,a/(a-b));surfer.wash.ring(slot+i,knee.x,knee.y,knee.z,on,clock+i*.6+slot*.37,n);
   ripe[slot+i]-=dt;if(ripe[slot+i]<0){ripe[slot+i]=1.5+.3*i+.2*slot;world.ripple(knee.x,knee.z,.16*on);}}};
 /* Waiting, you are drawn in the friends' own draws: body and legs of all three in two, the legs under water in one. `with_` stands in for the rig there: its body and limbs, nothing else. */
 const with_=new T.Group(),source=[rigRoot.getObjectByName('bean-body') as T.Mesh,rigRoot.getObjectByName('bean-limbs') as T.Mesh],stand=source.map(m=>{const c=new T.Mesh(m.geometry,m.material);c.matrixAutoUpdate=false;c.userData.beanData=m.userData.beanData;with_.add(c);return c;}),back=new T.Matrix4();with_.matrixAutoUpdate=false;with_.userData.beanSync=()=>(rigRoot.userData.beanSync as()=>void)();let joined=false;
 return{
  /** Call before the friends are drawn. The stand-in, or null: then you are drawn by yourself. */
  together(S:State,M:Mates,eyes:boolean){joined=(S.phase==='sit'||S.phase==='paddle')&&!eyes&&world.tier<2&&M.all.some(m=>m.seen>0);for(const m of source)m.layers.mask=joined?0:1;if(!joined)return null;updateRigMatrices(rigRoot);with_.matrix.copy(rigRoot.matrixWorld);back.copy(rigRoot.matrixWorld).invert();stand.forEach((c,i)=>{c.geometry=source[i].geometry;c.material=source[i].material;c.visible=source[i].visible;c.matrix.multiplyMatrices(back,source[i].matrixWorld);});return with_;},
  update(S:State,M:Mates,dt:number,lens:T.Vector3){
   clock=(clock+dt)%600;shared.wetTime.value=clock;/* what is under water fades into the water it is seen through: the flat sea's (surfLight.ts isleWater), not the wave's */const c=sea.uIsle?.value as T.Vector3[]|undefined;if(c)tone.setRGB(c[0].x,c[0].y,c[0].z).lerp(far.setRGB(c[1].x,c[1].y,c[1].z),.35).multiplyScalar(.8);
   // down in the water: while you wait and paddle, after a fall up to the waist; on a slope that is the slope's own plane
   const N=S.normal,P=S.pos,want=(S.phase==='sit'||S.phase==='paddle'||S.phase==='back'||S.phase==='kickout'&&S.pt>.6)&&N.y>.8?1:0;k=S.phase==='duck'?0:Math.max(0,Math.min(1,k+(want?dt*4:-dt*7)));
   const p=mine.wetPlane.value[0];p.set(N.x,N.y,N.z,N.x*P.x+N.y*P.y+N.z*P.z);const k_=S.phase==='back'?k:k*calm_(P,N);mine.wetK.value[0]=k_;mine.wetBoard.value[0].set(P.x,P.y,P.z,S.phase==='back'?0:1);mine.wetNose.value[0].set(S.nose.x,S.nose.y,S.nose.z,0);const on=k_>.01;
   if(limbs)limbs.visible=on&&!joined;if(body)body.visible=on&&S.phase==='back'&&S.pt<1.3;
   const deep=DEEP(),shade=(slot:number,x:number,y:number,z:number,fx:number,fz:number,on_:number,n:{x:number;y:number;z:number})=>{if(on_<.02){surfer.wash.shade(slot,0,0,0,1,0,0);return;}throughWater(x,y,z,deep,lens,spot);
    // it lies metres nearer to you than the board: on the water that is THERE (on the board's own slope, drawn out that far, it cut through the sea as a hard grey plate or stood in the sky behind the crest)
    // `w`: from the board's own slope to the open sea, over one H at the edge of the wave. It was a switch: the shade under you went out in one picture as the wave had gone by, and came on again in one as the next one neared (owner, Dec 27 2026: "a small glitch at times")
    const H=S.spec.H,e=spot.x<0?4:4.4,w=seaNow?T.MathUtils.smoothstep(Math.abs(spot.x)/H,e,e+1):0;let top=y-(n.x*(spot.x-x)+n.z*(spot.z-z))/n.y;
    if(w>0){flat.pos.x=spot.x;flat.pos.y=0;flat.pos.z=spot.z;flat.nose.x=fx;flat.nose.z=fz;floatOn(flat,S,seaNow!());const f=flat.normal;top+=(flat.pos.y+.02-top)*w;f.x=n.x+(f.x-n.x)*w;f.y=n.y+(f.y-n.y)*w;f.z=n.z+(f.z-n.z)*w;const l=Math.hypot(f.x,f.y,f.z);f.x/=l;f.y/=l;f.z/=l;}
    on_*=Math.min(1,2.2/deep)/* deep water keeps it faint */*(w+(1-w)*T.MathUtils.smoothstep(n.y,.955,.995));if(on_<.02){surfer.wash.shade(slot,0,0,0,1,0,0);return;}surfer.wash.shade(slot,spot.x,top,spot.z,fx,fz,on_,w>0?flat.normal:n);};
   shade(0,P.x,P.y,P.z,S.nose.x,S.nose.z,k_,N);legs(surfer.pose.joints,P,N,S.phase==='sit'||S.phase==='kickout'?k_:0,0,dt);
   let any=false;const full=world.tier<2;let row=0;for(let i=0;i<PLANES-1;i++){const m=M.all[i],w=m.seen>0&&(m.phase==='sit'||m.phase==='paddle')&&m.normal.y>.8&&S.phase!=='duck'?m.seen*calm_(m.pos,m.normal):0;
    if(m.seen>0){theirs.wetPlane.value[row].set(m.normal.x,m.normal.y,m.normal.z,m.normal.x*m.pos.x+m.normal.y*m.pos.y+m.normal.z*m.pos.z);theirs.wetBoard.value[row].set(m.pos.x,m.pos.y,m.pos.z,1);theirs.wetNose.value[row].set(m.nose.x,m.nose.y,m.nose.z,0);theirs.wetK.value[row]=w;row++;}
    const near=w>0&&Math.hypot(m.pos.x-lens.x,m.pos.z-lens.z)<22;if(near)any=true;shade(1+i,m.pos.x,m.pos.y,m.pos.z,m.nose.x,m.nose.z,near?w:0,m.normal);legs(friends.crew[i].pose.joints,m.pos,m.normal,full&&near&&m.phase==='sit'?w:0,2+i*2,dt);}
   if(joined){theirs.wetPlane.value[row].copy(p);theirs.wetBoard.value[row].copy(mine.wetBoard.value[0]);theirs.wetNose.value[row].copy(mine.wetNose.value[0]);theirs.wetK.value[row]=k_;any=any||on;}
   if(full&&any)friendsLegs();for(const q of crew){q.mesh.count=q.from.count;q.mesh.visible=full&&any&&q.from.visible&&q.from.count>0;}
   surfer.wash.flush();},
  dispose(){for(const m of made)m.removeFromParent();for(const q of crew)q.mesh.removeFromParent();crew=[];for(const m of own)m.dispose();}};
}
