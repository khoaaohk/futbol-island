/** A small page for the island's ocean shader alone (dev only, no Next build): the real ocean material, sky, lamps and haze, a straight beach to the south and the surf deck. node scripts/surf/sea-lab.cjs */
import * as T from 'three';
import {createSkyDome} from '../../lib/graphics/skyDome';
import {attachHorizonHaze} from '../../lib/graphics/horizonHaze';
import {createIslandLighting,ISLAND_SUN_POSITION} from '../../lib/graphics/islandLighting';
import {installComicLook} from '../../lib/graphics/comicLook';
import {SEA_SURF,seaSurfWanted} from '../../lib/graphics/seaSurf';
import * as text from '../../lib/graphics/seaSurfText';
import {patchOceanMaterial,SEA_WATER_LOOK,setIsleField,setSkySeaGlow,setSunGlitter,setWaterDetail,setWaterNight,stepWaterTime} from '../../lib/graphics/waterSurface';
import {createWaterRipples} from '../../lib/graphics/waterRipples';
import {shoreWaterMaterial} from '../../lib/graphics/islandShore';
import {islandSeaFoam} from '../../lib/graphics/islandSea';
const on=seaSurfWanted(location.search);if(on)SEA_SURF.m=text;
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.debug.onShaderError=(gl,p,v,f)=>{const bad=(s:WebGLShader)=>{const log=gl.getShaderInfoLog(s)||'';const src=(gl.getShaderSource(s)||'').split('\n');const n=+(/ERROR: \d+:(\d+)/.exec(log)?.[1]??0);return log.slice(0,300)+' >> '+(src[n-1]??'').slice(0,300);};console.error('SHADER',bad(v),bad(f));};
R.setPixelRatio(devicePixelRatio);R.setSize(innerWidth,innerHeight);document.body.appendChild(R.domElement);R.outputColorSpace=T.SRGBColorSpace;installComicLook(R);
const scene=new T.Scene();scene.background=new T.Color('#ffc48a');attachHorizonHaze(scene);const cam=new T.PerspectiveCamera(40,innerWidth/innerHeight,1,500);cam.layers.enable(1);
const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();sun.position.set(...(ISLAND_SUN_POSITION as unknown as [number,number,number]));scene.add(hemi,sun);const light=createIslandLighting(scene,hemi,sun,R),sky=createSkyDome(scene.background as T.Color);scene.add(sky.mesh);setSkySeaGlow(sky.glow);
const mat=new T.MeshStandardMaterial({...SEA_WATER_LOOK,map:createWaterRipples().texture});patchOceanMaterial(mat);const sea=new T.Mesh(new T.PlaneGeometry(2100,2300),mat);sea.rotation.x=-Math.PI/2;sea.position.set(350,-.43,-390);scene.add(sea);
// the beach: a straight coast at z = -300, sand to the south, the field's two noises made up
{const X=600,Z=200,d=new Uint16Array(X*Z*4),h=T.DataUtils.toHalfFloat,no=(x:number,z:number,k:number)=>.5+.25*Math.sin(x*k+1.7*Math.sin(z*k*.8))+.25*Math.sin(z*k*1.2+1.7*Math.sin(x*k*.7));for(let j=0;j<Z;j++)for(let i=0;i<X;i++){const x=-220+i,z=-420+j,o=(j*X+i)*4;d[o]=h(Math.max(-6,Math.min(40,-300-z)));d[o+1]=h(no(x,z,.45));d[o+2]=h(no(x+50,z,1.25));d[o+3]=h(1);}
 const t=new T.DataTexture(d,X,Z,T.RGBAFormat,T.HalfFloatType);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;setIsleField(t,new T.Vector4(-220,-420,X,Z));}
const sand=new T.Mesh(new T.PlaneGeometry(700,120,1,1),new T.MeshLambertMaterial({color:'#e9cf97'}));sand.rotation.x=-Math.PI/2-.02;sand.position.set(80,.75,-240);scene.add(sand);
{const g=new T.PlaneGeometry(240,8,240,16),p=g.getAttribute('position'),n=p.count,A=(f:(d:number)=>number)=>{const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=f(p.getY(i));return new T.BufferAttribute(a,1);};for(let i=0;i<n;i++){const d=p.getY(i);p.setXYZ(i,p.getX(i),d<0?-d*.02+.02:0,-d);}g.computeVertexNormals();
 g.setAttribute('lift',A(d=>Math.max(0,-d*.02)));g.setAttribute('shore',A(d=>d));g.setAttribute('vis',A(d=>d));g.setAttribute('open',A(()=>0));g.setAttribute('beach',A(()=>1));const m=new T.Mesh(g,shoreWaterMaterial(null));m.position.set(80,-.42,-300);m.renderOrder=.5;m.name='strip';scene.add(m);}
const deck=new T.Mesh(new T.BoxGeometry(20,1.2,14),new T.MeshLambertMaterial({color:'#dba76c'}));deck.position.set(80,.16,-430);scene.add(deck);if(on)text.SEA_SURF_UNIFORMS.uSfAt.value.set(80,-430,10,7);
islandSeaFoam(R);if(on)text.paintSeaSurf(R);setWaterDetail(innerWidth<600?1:2);setSunGlitter(1);
(window as unknown as {lab:unknown}).lab={T,R,scene,text,look(mode:'day'|'sunset'|'night',p:number[],q:number[],secs=6,fov=40){setWaterNight(mode);light.update(mode,1,true);cam.fov=fov;cam.updateProjectionMatrix();cam.position.set(p[0],p[1],p[2]);cam.lookAt(q[0],q[1],q[2]);cam.updateMatrixWorld();sky.update(cam,mode,1,false);for(let i=0;i<secs*20;i++)stepWaterTime(.05,false);for(let i=0;i<20;i++)text.stepSeaSurf(.3);R.render(scene,cam);return R.info.render.calls;}};
