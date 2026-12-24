/** A small page to look at the sea creatures (dev only, no Next build): the real models and programs, dry (in the air, plain light), under water beside them, or in the real ocean. node scripts/surf/creature-lab.cjs */
import * as T from 'three';
import {createSkyDome} from '../../lib/graphics/skyDome';
import {attachHorizonHaze} from '../../lib/graphics/horizonHaze';
import {createIslandLighting,ISLAND_SUN_POSITION} from '../../lib/graphics/islandLighting';
import {installComicLook} from '../../lib/graphics/comicLook';
import {SEA_SURF} from '../../lib/graphics/seaSurf';
import * as text from '../../lib/graphics/seaSurfText';
import {patchOceanMaterial,SEA_WATER_LOOK,setIsleField,setSkySeaGlow,setSunGlitter,setWaterDetail,setWaterNight,stepWaterTime} from '../../lib/graphics/waterSurface';
import {createWaterRipples} from '../../lib/graphics/waterRipples';
import {islandSeaFoam} from '../../lib/graphics/islandSea';
import * as kit from '../../lib/graphics/seaCreaturesKit';
import {CREATURES} from '../../lib/graphics/seaCreatures';
import {createWhaleShark} from '../../lib/graphics/whaleShark';
import {createCaySharks} from '../../lib/graphics/caySharks';
import {createZoneLife} from '../../lib/graphics/zoneLife';
import {createCayMantas} from '../../lib/graphics/cayMantas';
const old=/[?&]old=1/.test(location.search);SEA_SURF.m=text;if(old)CREATURES.wait=Promise.resolve();else CREATURES.kit=kit;
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'';const src=(gl.getShaderSource(s)||'').split('\n');const n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,300);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);installComicLook(R);
const scene=new T.Scene(),sky0=new T.Color('#ffc48a');scene.background=sky0;attachHorizonHaze(scene);const cam=new T.PerspectiveCamera(40,innerWidth/innerHeight,.3,500);
const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();sun.position.set(...(ISLAND_SUN_POSITION as unknown as [number,number,number]));scene.add(hemi,sun);const light=createIslandLighting(scene,hemi,sun,R),sky=createSkyDome(sky0);scene.add(sky.mesh);setSkySeaGlow(sky.glow);
const mat=new T.MeshStandardMaterial({...SEA_WATER_LOOK,map:createWaterRipples().texture});patchOceanMaterial(mat);const sea=new T.Mesh(new T.PlaneGeometry(2100,2300),mat);sea.rotation.x=-Math.PI/2;sea.position.set(350,-.43,-390);scene.add(sea);
{const d=new Uint16Array(4*4*4),h=T.DataUtils.toHalfFloat;for(let i=0;i<16;i++){d[i*4]=h(40);d[i*4+1]=h(.5);d[i*4+2]=h(.5);d[i*4+3]=h(1);}const t=new T.DataTexture(d,4,4,T.RGBAFormat,T.HalfFloatType);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;setIsleField(t,new T.Vector4(-220,-720,800,800));}
islandSeaFoam(R);text.paintSeaSurf(R);setWaterDetail(innerWidth<600?1:2);setSunGlitter(1);
const loop=(rx:number,rz:number)=>({id:'lab',speed:.8,points:Array.from({length:96},(_,i)=>({x:Math.cos(i/96*Math.PI*2)*rx,z:-400+Math.sin(i/96*Math.PI*2)*rz}))});
type Lab={mesh:T.Object3D;step:(dt:number)=>void;at:()=>T.Matrix4;tris:()=>number;raw?:unknown;dispose:()=>void};
const frustum=new T.Frustum(),all=()=>{const m=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);return frustum.setFromProjectionMatrix(m);};
let cur:Lab|null=null,mode='day';
function make(kind:'whale-shark'|'humpback'|'manta'|'reef-shark'|'turtle'|'fish'|'jelly'):Lab{
 cur?.dispose();const at=new T.Matrix4();
 if(kind==='manta'){const L={...loop(14,8),speed:1.35,island:'lab'},m=createCayMantas(scene,{phone:false,groups:[{island:'lab',loops:[L]}],name:'lab'}),r=m.islands[0];r.under.frustumCulled=false;r.next=1e9;
  return cur={mesh:m.root,raw:m,step:dt=>{{const f=all();f.intersectsSphere=()=>true;m.update(dt,false,f,{x:0,z:-400});};r.under.updateMatrixWorld();},at:()=>{r.under.getMatrixAt(0,at);return at;},tris:()=>0,dispose:()=>m.dispose()};}
 if(kind==='reef-shark'){const c=createCaySharks(scene,{loops:[{...loop(16,9),speed:1.5,region:'causeway'}] as never}),r=c.regions[0];r.bodies.frustumCulled=false;return cur={mesh:c.root,raw:c,step:dt=>{const cm=cam.clone();cm.position.set(0,60,-399);cm.lookAt(0,0,-400);cm.updateMatrixWorld();c.update(dt,false,cm,{x:0,z:-400});},at:()=>{r.bodies.getMatrixAt(0,at);return at;},tris:()=>0,dispose:()=>c.dispose()};}
 if(kind==='turtle'||kind==='fish'||kind==='jelly'){const z=createZoneLife(scene),q=z.tracks.find(t=>t.loop.kind===kind)!.loop.points[0];return cur={mesh:z.meshes[kind],raw:z,step:dt=>z.update(dt,false,q),at:()=>{z.meshes[kind].getMatrixAt(0,at);return at;},tris:()=>0,dispose:()=>z.dispose()};}
 const w=createWhaleShark(scene,{loop:loop(40,14),id:'lab',kind,start:.1});w.mesh.frustumCulled=false;return cur={mesh:w.mesh,raw:w,step:dt=>{const f=all();f.intersectsSphere=()=>true;w.update(dt,false,f,{x:0,z:-400});},at:()=>w.mesh.matrix,tris:()=>(w.mesh.geometry.index?.count??w.mesh.geometry.getAttribute('position').count)/3,dispose:()=>w.dispose()};
}
/** eye and target in the animal's own frame (metres); how: dry | swim | sea; lift moves the animal up out of the water for the dry view */
function look(how:'dry'|'swim'|'sea',time:'day'|'sunset'|'night',eye:number[],to:number[],fov=40){
 if(time!==mode||!cur){mode=time;}setWaterNight(mode);light.update(mode as 'day',1,true);for(let i=0;i<60;i++)stepWaterTime(.1,false);
 const m=new T.Matrix4().copy(cur!.at()),p=new T.Vector3().setFromMatrixPosition(m),yaw=new T.Euler().setFromRotationMatrix(m,'YXZ').y,q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),W=(v:number[])=>new T.Vector3(...(v as [number,number,number])).applyQuaternion(q).add(how==='sea'?new T.Vector3(p.x,-.43,p.z):p);
 cam.fov=fov;cam.updateProjectionMatrix();const off=how==='dry'?40:0;cur!.mesh.parent!.position.y=off;cur!.mesh.parent!.updateMatrixWorld(true);cam.position.copy(W(eye));cam.position.y+=off;const t=W(to);t.y+=off;cam.lookAt(t);if(how==='swim')cam.position.y=Math.min(cam.position.y,-.6);cam.updateMatrixWorld();
 sea.visible=how==='sea';sky.mesh.visible=how==='sea';const u=text.SEA_SURF_UNIFORMS.uSf.value;scene.background=how==='sea'?sky0:how==='dry'?new T.Color('#8fb4c6'):new T.Color().setRGB(u[1].x*.8,u[1].y*.8,u[1].z*.85);
 sky.update(cam,mode as 'day',1,false);R.render(scene,cam);if(how==='dry'){cur!.mesh.parent!.position.y=0;cur!.mesh.parent!.updateMatrixWorld(true);}
 return R.info.render.triangles;}
(window as unknown as {lab:unknown}).lab={T,R,scene,cam,make,look,step(s:number){for(let i=0;i<s*30;i++)cur!.step(1/30);},get cur(){return cur;},kit};
