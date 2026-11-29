'use client';
import {comicPreview,VENDING_COMIC_STATS} from '@/lib/graphics/vendingComic';
import {comicPreviewOn,comicCutoutInk} from '@/lib/graphics/comicPreviewLook';
import {useEffect,useState} from 'react';
import * as T from 'three';
import {createPlayer} from '@/lib/graphics/player';
import {attachBeanCostumes} from '@/lib/graphics/beanCostumes';
import {COIN_REWARD_ID} from '@/lib/town/coinQuest';
import {CLUB_COSTUMES} from '@/lib/town/costumes';
import {beanLookFor,playerOutfit,MAIN_PLAYER_NUMBER,type CharacterCustomization} from '@/lib/town/customization';

// One temporary context, one snapshot per frame. Nothing animates after capture.
// Bean rigs wear the bean costumes (hood over the player's own face, onesie pattern, tail and wings).
const previewCostumes=[{id:COIN_REWARD_ID},...CLUB_COSTUMES];
let cacheKey='',cache:Record<string,string>={};
/** `comic` (the vending machine under `?look=comic` only): drawn through the look's shading path (vendingComic.comicPreview); cached apart. */
/** Default under `?look=comic` (backpack, costume collection; lib/graphics/comicPreviewLook.ts): `'ink'` = that path plus the
 *  silhouette inked in 2D on each snapshot (no render pass). */
export function useCostumePreviews(open:boolean,value:CharacterCustomization,comic:boolean|'ink'=comicPreviewOn()?'ink':false){
 const key=[value.character,value.face,value.body,value.clothing,JSON.stringify(beanLookFor(value)),...(comic?[comic==='ink'?'comic-ink':'comic']:[])].join(':');
 const [result,setResult]=useState<Record<string,string>>({});
 useEffect(()=>{
  if(!open)return;
  if(cacheKey===key&&Object.keys(cache).length===previewCostumes.length){setResult(cache);return;}
  setResult({});
  let renderer:T.WebGLRenderer|undefined,rig:ReturnType<typeof createPlayer>|undefined,frame=0,disposed=false;
  const clean=()=>{if(disposed)return;disposed=true;cancelAnimationFrame(frame);rig?.dispose();renderer?.dispose();renderer?.forceContextLoss();};
  try{
   renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
   renderer.setSize(320,280);renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,320/280,.1,20);
   camera.position.set(1.3,1.55,3.85);camera.lookAt(0,1.05,0);
   const hemi=new T.HemisphereLight('#fff3da','#71817a',2.7);scene.add(hemi);const sun=new T.DirectionalLight('#fff0db',3);sun.position.set(-3,5,4);scene.add(sun);
   const cp=comic?comicPreview(renderer,scene):null;if(cp)hemi.visible=sun.visible=false;
   rig=attachBeanCostumes(createPlayer('costume-preview','home'));rig.setShirtNumber(MAIN_PLAYER_NUMBER);rig.setBeanLook(beanLookFor(value),playerOutfit(value));rig.setExpression('neutral');scene.add(rig.root);
   const snapshots:Record<string,string>={};let index=0;
   const bounds=new T.Box3(),size=new T.Vector3(),center=new T.Vector3(),viewDirection=new T.Vector3(1.3,.47,3.85).normalize();
   const draw=()=>{
    if(disposed)return;
    try{
     const item=previewCostumes[index++];
     rig!.setAppearance({...value,costume:item.id});rig!.update(0,0,0,0,true,{facing:0});
     // Fit the complete mascot, including oversized heads, ears and antlers.
     // Visible, camera-layer meshes only: the hidden classic body and the hair under the hood don't count.
     // Bean skin meshes carry loose rest-pose bounds, so frame a bean rig from its feet to the top of its costume parts.
     bounds.makeEmpty();rig!.root.updateWorldMatrix(true,true);let bean=false;
     rig!.root.traverseVisible(o=>{if(!(o instanceof T.Mesh)||!o.layers.test(camera.layers))return;if(o.userData.beanPart){bean=true;return;}bounds.expandByObject(o);});
     if(bean){const top=Math.max(bounds.isEmpty()?0:bounds.max.y,1.8),half=Math.max(.42,bounds.isEmpty()?0:Math.max(-bounds.min.x,bounds.max.x));bounds.set(new T.Vector3(-half,0,-.3),new T.Vector3(half,top,.3));}
     bounds.getSize(size);bounds.getCenter(center);
     const distance=Math.max(size.y,size.x/camera.aspect)/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)))*1.12+size.z*.5;
     camera.position.copy(center).addScaledVector(viewDirection,distance);camera.lookAt(center);
     if(cp){if(cp.render(camera))VENDING_COMIC_STATS.costumes++;}else renderer!.render(scene,camera);
     if(comic==='ink'){const k=comicCutoutInk(renderer!.domElement,320,280,150);snapshots[item.id]=k.toDataURL('image/png');k.width=k.height=1;}else snapshots[item.id]=renderer!.domElement.toDataURL('image/png');
     if(index%3===0||index===previewCostumes.length)setResult({...snapshots});
     if(index<previewCostumes.length)frame=requestAnimationFrame(draw);
     else{cacheKey=key;cache=snapshots;clean();}
    }catch{clean();}
   };
   frame=requestAnimationFrame(draw);
  }catch{clean();}
  return clean;
  // Only the underlying appearance changes these snapshots, not equipped gear.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[open,key]);
 return result;
}
