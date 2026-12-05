'use client';
import {useEffect,useRef} from 'react';
import * as T from 'three';
import {createPlayer} from '@/lib/graphics/libraryPlayer';
import * as beanSkin from '@/lib/graphics/libraryBeanSkin';
import * as looks from '@/lib/town/customizationLooks';
import * as beanLook from '@/lib/graphics/beanLook';
import * as beanCostumes from '@/lib/graphics/beanCostumes';
import {addStageLights,createFootShadows,type StageLights} from '@/lib/graphics/beanFormStage';
/**
 * /form-lab (dev only, lib/dev/labRoutes.ts): the skill-move viewer's stage (same lights, grass disc and shadows, from
 * lib/graphics/beanFormStage.ts) with one bean and nothing else, driven from scripts through `window.__formLab`
 * (bean-form sheets, the readability metric and the 30-character cost check; Nov 26 2026). Renders only when asked.
 */
export default function FormLab(){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=host.current;if(!el)return;
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setSize(1000,800);
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;el.appendChild(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color('#cfe3dc');
  const camera=new T.PerspectiveCamera(30,1000/800,.1,60);camera.position.set(3.4,1.5,4.2);camera.lookAt(0,.95,0);
  const grass=new T.Mesh(new T.CircleGeometry(2.6,64),new T.MeshLambertMaterial({color:'#7fae62'}));grass.rotation.x=-Math.PI/2;grass.position.y=-.012;scene.add(grass);
  const ring=new T.Mesh(new T.RingGeometry(2.45,2.6,64),new T.MeshLambertMaterial({color:'#93bd75'}));ring.rotation.x=-Math.PI/2;ring.position.y=-.01;scene.add(ring);
  const blobCanvas=document.createElement('canvas');blobCanvas.width=blobCanvas.height=64;{const g=blobCanvas.getContext('2d');if(g){const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(24,48,30,.42)');r.addColorStop(.6,'rgba(24,48,30,.16)');r.addColorStop(1,'rgba(24,48,30,0)');g.fillStyle=r;g.fillRect(0,0,64,64);}}
  const blobMat=new T.MeshBasicMaterial({map:new T.CanvasTexture(blobCanvas),transparent:true,depthWrite:false});
  const blob=new T.Mesh(new T.PlaneGeometry(1,1),blobMat);blob.rotation.x=-Math.PI/2;blob.position.y=-.004;blob.scale.set(.95,.75,1);blob.renderOrder=-1;scene.add(blob);
  const ball=new T.Mesh(new T.SphereGeometry(.19,24,16),new T.MeshStandardMaterial({color:'#f4f1e8',roughness:.8}));ball.visible=false;scene.add(ball);
  const rig=createPlayer('you','home');const look=looks.DEFAULT_CUSTOMIZATION;
  rig.setAppearance(look);rig.setBeanLook(looks.beanLookFor(look),looks.playerOutfit(look));rig.setShirtNumber(looks.MAIN_PLAYER_NUMBER);rig.setExpression('focused');scene.add(rig.root);
  let lights:StageLights|null=null,feet:ReturnType<typeof createFootShadows>|null=null;const crowd:ReturnType<typeof createPlayer>[]=[];
  const setForm=(on:boolean)=>{
   beanSkin.setBeanForm(on);
   if(lights){scene.remove(lights.hemi,lights.key);if(lights.rim)scene.remove(lights.rim);}
   lights=addStageLights(scene,on);feet?.dispose();feet=on?createFootShadows(scene,rig.root,lights.key.position):null;blobMat.opacity=on?.6:1;
  };
  setForm(beanSkin.beanFormOn());
  scene.onBeforeRender=()=>{blob.position.set(rig.root.position.x,-.004,rig.root.position.z);feet?.update();};
  const api={T,scene,camera,renderer,player:rig,ball,blob,looks,beanLook,beanSkin,beanCostumes,createPlayer,setForm,setKit:beanSkin.setBeanKit,
   /** n extra beans on a grid (individually drawn rigs: 4 draws each), posed once, for the cost check. */
   crowd(n:number){for(const r of crowd){r.root.removeFromParent();r.dispose();}crowd.length=0;
    for(let i=0;i<n;i++){const r=createPlayer('c'+i,i%2?'home':'away');r.root.position.set((i%6-2.5)*.9,0,-1-Math.floor(i/6)*.9);r.update(r.root.position.x,r.root.position.z,1/60,i*.37,false);scene.add(r.root);crowd.push(r);}},
   /** Mean ms per frame over `frames` renders, each forced to finish on the GPU. */
   cost(frames=120){const gl=renderer.getContext(),px=new Uint8Array(4);renderer.render(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const t0=performance.now();
    for(let i=0;i<frames;i++){renderer.render(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);}
    return {ms:(performance.now()-t0)/frames,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,programs:renderer.info.programs?.length??0};},
   render(){renderer.render(scene,camera);}};
  (window as unknown as {__formLab?:unknown}).__formLab=api;renderer.render(scene,camera);
  return ()=>{delete (window as unknown as {__formLab?:unknown}).__formLab;feet?.dispose();rig.dispose();renderer.dispose();renderer.domElement.remove();};
 },[]);
 return <div ref={host} style={{position:'fixed',inset:0,background:'#222'}}/>;
}
