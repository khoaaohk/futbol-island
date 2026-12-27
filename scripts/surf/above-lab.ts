/** The sea creatures as they are seen from above the water, in the game's own sea (dev only): run by scripts/surf/above-lab.cjs, which needs no browser. `D` = metres offshore, the same everywhere. */
import * as T from 'three';
import {createSkyDome} from '../../lib/graphics/skyDome';
import {attachHorizonHaze} from '../../lib/graphics/horizonHaze';
import {createIslandLighting,ISLAND_SUN_POSITION} from '../../lib/graphics/islandLighting';
import {installComicLook} from '../../lib/graphics/comicLook';
import {SEA_SURF} from '../../lib/graphics/seaSurf';
import * as text from '../../lib/graphics/seaSurfText';
import {paintSeaPictures} from '../../lib/graphics/seaSurfPaint';
import {paintSea} from '../../lib/surf/surfPaint';
import {createSeaSwell} from '../../lib/graphics/seaSwell';
import {CLEAR_WIN_UNIFORMS,SWIM_CLEAR_UNIFORMS,patchOceanMaterial,SEA_WATER_LOOK,setIsleField,setSkySeaGlow,setSunGlitter,setWaterDetail,setWaterNight,stepWaterTime,WATER_UNIFORMS} from '../../lib/graphics/waterSurface';
import {createWaterRipples} from '../../lib/graphics/waterRipples';
import {islandSeaFoam} from '../../lib/graphics/islandSea';
import * as kit from '../../lib/graphics/seaCreaturesKit';
import {CREATURES} from '../../lib/graphics/seaCreatures';
import {createWhaleShark} from '../../lib/graphics/whaleShark';
import {createCaySharks} from '../../lib/graphics/caySharks';
import {createZoneLife} from '../../lib/graphics/zoneLife';
import {createCayMantas} from '../../lib/graphics/cayMantas';
import {RAY_SPECIES} from '../../lib/town/seaLifeAreas';
type Any=any;// eslint-disable-line
const G=globalThis as Any;SEA_SURF.m=text;if(G.LAB_OLD)CREATURES.wait=Promise.resolve();else CREATURES.kit=kit;
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);installComicLook(R);
const scene=new T.Scene(),sky0=new T.Color('#ffc48a');scene.background=sky0;attachHorizonHaze(scene);const cam=new T.PerspectiveCamera(40,innerWidth/innerHeight,1,500);
const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();sun.position.set(...(ISLAND_SUN_POSITION as unknown as [number,number,number]));scene.add(hemi,sun);const light=createIslandLighting(scene,hemi,sun,R),sky=createSkyDome(sky0);scene.add(sky.mesh);setSkySeaGlow(sky.glow);
const mat=new T.MeshStandardMaterial({...SEA_WATER_LOOK,map:createWaterRipples().texture});patchOceanMaterial(mat);const sea=new T.Mesh(new T.PlaneGeometry(2100,2300),mat);sea.name='surrounding-ocean';sea.renderOrder=.4;sea.rotation.x=-Math.PI/2;sea.position.set(350,-.43,-390);scene.add(sea);
let D=400;const maps=new Map<number,T.DataTexture>();
/** the same distance from the shore everywhere, or a shore along x: D metres at z = -400, one metre less for each metre nearer to z = 0 */
const field=(d:number,slope=false)=>{D=d;const k=slope?-d:d;let t=maps.get(k);if(!t){const n=slope?256:4,a=new Uint16Array(n*n*4),h=T.DataUtils.toHalfFloat;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4,z=-720+(y+.5)/n*800;a[i]=h(slope?d-(z+400):d);a[i+1]=h(.5);a[i+2]=h(.5);a[i+3]=h(1);}t=new T.DataTexture(a,n,n,T.RGBAFormat,T.HalfFloatType);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;maps.set(k,t);}setIsleField(t,new T.Vector4(-420,-720,800,800));};
field(400);islandSeaFoam(R);setWaterDetail(2);setSunGlitter(1);
let swell:ReturnType<typeof createSeaSwell>|null=null;
const loop=(rx:number,rz:number,cx=0,cz=-400)=>({id:'lab',speed:.8,points:Array.from({length:96},(_,i)=>({x:cx+Math.cos(i/96*Math.PI*2)*rx,z:cz+Math.sin(i/96*Math.PI*2)*rz}))});
type One={kind:string;mesh:T.Object3D;step:(dt:number)=>void;at:()=>T.Matrix4;raw:Any;dispose:()=>void};
const all=()=>{const f=new T.Frustum();f.intersectsSphere=()=>true;return f;},list:One[]=[];
const clear=()=>{for(const o of list.splice(0))o.dispose();swell?.dispose();swell=null;/* it looks for the animals once */};
function add(kind:string,cx=0,cz=-400,start=.1){const at=new T.Matrix4();let o:One;
 if(kind==='manta'||kind==='eagle-ray'||kind==='stingray'){const y=RAY_SPECIES[kind==='manta'?'manta':kind==='stingray'?'sting':'eagle'],L={...loop(14,8,cx,cz),speed:y.speed,scale:y.scale,tint:kind==='manta'?undefined:y.tint,island:'lab',id:'lab'+list.length},m=createCayMantas(scene,{phone:false,groups:[{island:'lab',loops:[L]}] as Any,name:'lab'}),r=m.islands[0];r.under.frustumCulled=false;r.next=1e9;o={kind,mesh:m.root,raw:m,step:dt=>{m.update(dt,false,all(),{x:cx,z:cz});r.under.updateMatrixWorld();},at:()=>{r.under.getMatrixAt(0,at);return at;},dispose:()=>m.dispose()};}
 else if(kind==='reef-shark'){const c=createCaySharks(scene,{loops:[{...loop(16,9,cx,cz),speed:1.5,region:'causeway'}] as never}),r=c.regions[0];r.bodies.frustumCulled=false;o={kind,mesh:c.root,raw:c,step:dt=>{const cm=cam.clone();cm.position.set(cx,60,cz+1);cm.lookAt(cx,0,cz);cm.updateMatrixWorld();c.update(dt,false,cm,{x:cx,z:cz});},at:()=>{r.bodies.getMatrixAt(0,at);return at;},dispose:()=>c.dispose()};}
 else if(kind==='turtle'||kind==='fish'||kind==='jelly'){const z=createZoneLife(scene),q=z.tracks.find(t=>t.loop.kind===kind)!.loop.points[0];o={kind,mesh:z.meshes[kind],raw:z,step:dt=>z.update(dt,false,q),at:()=>{z.meshes[kind].getMatrixAt(0,at);return at;},dispose:()=>z.dispose()};}
 else{const w=createWhaleShark(scene,{loop:loop(40,14,cx,cz),id:'lab'+list.length,kind:kind as 'humpback',start});w.mesh.frustumCulled=false;o={kind,mesh:w.mesh,raw:w,step:dt=>w.update(dt,false,all(),{x:cx,z:cz}),at:()=>w.mesh.matrix,dispose:()=>w.dispose()};}
 list.push(o);return o;}
const tick=(dt:number)=>{G.LAB_NOW+=dt*1000;stepWaterTime(dt,false);for(const o of list)o.step(dt);};
/** eye and target in animal i's own frame, heights over the water; shade = nothing else but the picture is drawn */
function look(time:'day'|'sunset'|'night',eye:number[],to:number[],fov=40,i=0,world=false){
 setWaterNight(time);light.update(time as 'day',1,true);if(!swell&&G.SWELL_PX){swell=createSeaSwell({ocean:sea as Any,water:WATER_UNIFORMS as Any,surf:text.SEA_SURF_UNIFORMS as Any,coords:text.swellVert(),distance:()=>D,pixels:G.SWELL_PX,phone:false} as Any);scene.add(swell.mesh);}
 for(let k=0;k<120;k++)text.stepSeaSurf(1/30);
 const m=new T.Matrix4().copy(list[i].at()),p=new T.Vector3().setFromMatrixPosition(m),yaw=world?0:new T.Euler().setFromRotationMatrix(m,'YXZ').y,q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),W=(v:number[])=>new T.Vector3(...(v as [number,number,number])).applyQuaternion(q).add(new T.Vector3(p.x,-.43,p.z));
 cam.fov=fov;cam.updateProjectionMatrix();cam.position.copy(W(eye));cam.lookAt(W(to));cam.updateMatrixWorld();sky.update(cam,time as 'day',1,false);scene.updateMatrixWorld();
 for(let k=0;k<40;k++){G.LAB_NOW+=100;swell?.mesh.onBeforeRender(R,scene,cam as Any,null as Any,null as Any,null as Any);}
 R.info.reset();R.render(scene,cam);return [R.info.render.calls,R.info.render.triangles];}
G.lab={T,R,scene,cam,sea,swell:()=>swell,field,add,clear,look,list,tick,step(s:number){for(let i=0;i<s*30;i++)tick(1/30);},swim:(x:number,z:number,s:number)=>{SWIM_CLEAR_UNIFORMS.uSwimClear.value=s;SWIM_CLEAR_UNIFORMS.uSwimXZ.value.set(x,z);},clearWin:(x:number,z:number,w:number,r:number)=>CLEAR_WIN_UNIFORMS.uClearWin.value.set(x,z,w,r),/** the sea's four pictures, painted at once (the game takes turns) */async paint(){const q=paintSeaPictures(R),p=paintSea(R),U=text.SEA_SURF_UNIFORMS;await q.softly();await p.softly();U.uSfSea.value=q.swell;text.FROTH.value=q.foam;U.uSfRip.value=p.ripple;U.uSfBed.value=p.bed;},seaPic:()=>text.SEA_SURF_UNIFORMS.uSfSea.value,sf:(i:number)=>(text.SEA_SURF_UNIFORMS.uSf.value as unknown as T.Vector3[])[i].toArray().map(v=>+v.toFixed(3)),kit};
