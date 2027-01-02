/** A small page to look at the sea cave without the island (dev only, no Next build): the hall, the Dressing Room, the cliff with its arch, in the island's own comic look (ink, tone mapping, the sea's colours of the hour). node scripts/cave/cave-lab.cjs */
import * as T from 'three';
import {PLAN} from '../../lib/cave/cavePlan';
import {cutCliff} from '../../lib/cave/clipArch';
import {setCave} from '../../lib/cave/gate';
import {makeHall} from '../../lib/cave/hall';
import {westMeshes,withRock} from '../../lib/town/shoreWest/look';
import {skinMaterial} from '../../lib/town/shoreHills/skinMaterial';
import {applyGroundTint,BEACH_WET,COMIC_GROUND,comicSandGlsl,SAND_TILE} from '../../lib/graphics/groundTint';
import {comicGrassToneGlsl,comicGroundTile,comicTileBias,comicTileUv} from '../../lib/graphics/comicGround';
import {sandPicture} from '../../lib/graphics/sandPicture';
import {installComicLook} from '../../lib/graphics/comicLook';
import {SEA_SURF} from '../../lib/graphics/seaSurf';
import {setCharacterStyle} from '../../lib/graphics/characterStyle';
import {createPlayer} from '../../lib/graphics/player';
import {DEFAULT_BEAN_LOOK} from '../../lib/graphics/beanLook';
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,_p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'',src=(gl.getShaderSource(s)||'').split('\n'),n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,400);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);R.outputColorSpace=T.SRGBColorSpace;R.shadowMap.enabled=true;document.body.appendChild(R.domElement);document.body.style.margin='0';installComicLook(R);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,innerWidth/innerHeight,.1,600),hemi=new T.HemisphereLight('#ffe0aa','#9b785c',2),sun=new T.DirectionalLight('#ffc477',3);scene.add(hemi,sun,sun.target);sun.target.position.set(-437,0,-202);sun.position.set(-437-28.8,25,-202+19.8);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:120});sun.shadow.mapSize.set(2048,2048);
let hall:{group:T.Object3D;update(t:number,far:boolean):void}|null=null,t=20;
const lab={T,R,scene,cam,async ready(o:{cliff?:boolean;phone?:boolean;hour?:string;bed?:boolean}={}){setCave({plan:PLAN,here:false,dry:null,wet:null,cut:cutCliff,land:()=>undefined,reach:()=>undefined});SEA_SURF.m=await import('../../lib/graphics/seaSurfText');const S=SEA_SURF.m;S.setSeaSurf(o.hour??'day');for(let i=0;i<400;i++)S.stepSeaSurf(.1);SAND_TILE.value??=null;await sandPicture();
  const night=o.hour==='night',dusk=o.hour==='sunset';if(night){sun.intensity=1;sun.color.set('#9fc4ff');hemi.intensity=.8;hemi.color.set('#8fb0ff');}scene.background=new T.Color(night?'#16264d':dusk?'#f2a06a':'#8fd0ee');
  if(o.bed){/* the swimmer's square of seabed (graphics/swimClear.ts), as it lay in the pool before mount.ts hid it */const b=new T.Mesh(new T.PlaneGeometry(27,27).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#368eb3'}));b.position.set(-429,-.43-1.05,-223.5);b.rotation.y=.5;scene.add(b);}
  if(o.cliff!==false){const mat=withRock(skinMaterial(T,{applyGroundTint,comicSandGlsl,SAND_TILE,COMIC_GROUND,BEACH_WET,comicGrassToneGlsl,comicTileUv,comicTileBias,comicGroundTile} as never) as never);for(const m of westMeshes(T,mat as never))scene.add(m);/* the sea ends at the cliff: under the hall it would lie over the pool's bottom */const sea=new T.Mesh(new T.PlaneGeometry(400,304).rotateX(-Math.PI/2).translate(-437,-.44,-52),new T.MeshBasicMaterial({color:'#2fb6c4'}));scene.add(sea);}
  const g=makeHall(T,PLAN,!!o.phone);let r,worst=0;do{const a=performance.now();r=g.next();worst=Math.max(worst,performance.now()-a);}while(!r.done);console.log("longest bite",worst.toFixed(1));hall=r.value;scene.add(hall.group);
  setCharacterStyle('bean');const rig=createPlayer('you','home',true,true);rig.setBeanLook({...DEFAULT_BEAN_LOOK,build:'regular',headwear:'none'} as never,{kind:'kit',shirt:'#edb957',shirt2:'#fff4cd',shorts:'#26453e',socks:'#edb957',boots:'#27342f',number:10} as never);scene.add(rig.root);this.rig=rig.root;return true;},rig:null as T.Object3D|null,
 /** eye, target (island x, w, z), where the player stands (x, z, yaw), seconds on, zone: 'ledge' | 'far' | '' */
 look(eye:number[],to:number[],fov:number,me:number[]|null,sec=0,zone='',call=-1){t+=sec;cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(eye[0],eye[1]-.43,eye[2]);cam.lookAt(to[0],to[1]-.43,to[2]);cam.updateMatrixWorld();const h=hall!;h.group.userData.ledge=zone==='ledge';const only=zone.startsWith('only:')?zone.slice(5):'';h.update(t,zone==='far');if(call>=0){(h.group.userData.call as()=>void)();h.update(t+call,false);}
  const rig=this.rig!;rig.visible=!!me;if(me){const g=PLAN.ground(me[0],me[1]);rig.position.set(me[0],(g===g?Math.max(g,-.9):.6)-.43,me[1]);rig.rotation.y=me[2]??0;}
  if(only)for(const m of h.group.children)m.visible=m.name.endsWith(only);R.render(scene,cam);R.render(scene,cam);h.group.visible=true;const i=R.info.render;const tri=(h.group.children as T.Mesh[]).filter(m=>m.visible).map(m=>(m.geometry.index?.count??0)/3);return {draws:tri.length,tris:tri.reduce((a,b)=>a+b,0),all:i.triangles};}};
(window as unknown as {lab:unknown}).lab=lab;
