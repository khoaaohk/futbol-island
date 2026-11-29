import * as T from 'three';
import {comicFx,fxMaterial,fxQuad,fxStep} from './comicFx';
/** One arrival burst, driven by the island frame loop. No input lock. */
/** `duration` (s): 3.5 for the character; the live-match ball's quick goal reset (lib/town/ballReset.ts) plays a short one. */
export function createCharacterArrival(scene:T.Object3D,duration=3.5){
 const root=new T.Group();root.name='character-teleport-arrival';scene.add(root);
 // Comic look: two drawn rings (the gold one rises and breaks into dashes) and twinkles; the translucent beam is not drawn.
 const fx=comicFx(),teal=fx?fxMaterial({color:0x84e9cf,opacity:0,cut:.02,name:'comic-fx-arrival'}):new T.MeshBasicMaterial({color:0x84e9cf,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),gold=fx?fxMaterial({color:0xffe39b,opacity:0,dash:.3,dashN:8,cut:.08,name:'comic-fx-arrival'}):new T.MeshBasicMaterial({color:0xffe39b,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 const sparkMat=fx?fxMaterial({color:0xffe39b,opacity:0,billboard:true,cut:.08,name:'comic-fx-arrival-spark'}):gold;
 const ringGeo:T.BufferGeometry=fx?fxQuad('ring',1.06):new T.RingGeometry(.9,1,32),beamGeo=new T.CylinderGeometry(.65,1,4,12,1,true),sparkGeo:T.BufferGeometry=fx?fxQuad('twinkle',.17):new T.OctahedronGeometry(.065,0);
 const rings=[teal,gold].map((m,i)=>{const ring=new T.Mesh(ringGeo,m);ring.rotation.x=-Math.PI/2;ring.position.y=.04+i*.04;root.add(ring);return ring;});
 const beam=new T.Mesh(beamGeo,teal);beam.position.y=2;root.add(beam);
 const sparks=Array.from({length:12},(_,i)=>{const s=new T.Mesh(sparkGeo,sparkMat);root.add(s);return s;});if(fx)beam.visible=false;
 let age=0;
 function update(dt:number,x:number,y:number,z:number,reduced:boolean,visible:boolean){
  age=Math.min(duration,age+Math.max(0,Math.min(.05,dt)));const t=age/duration;root.visible=visible&&t<1&&!reduced;
  if(!root.visible)return 1;
  root.position.set(x,y,z);const fade=Math.sin(t*Math.PI)*(1-t);teal.opacity=fade*.24;gold.opacity=fade*.9;if(fx)sparkMat.opacity=fade*.9;
  rings[0].scale.setScalar(.65+t*1.8);rings[1].scale.setScalar(.55+t*1.35);rings[1].position.y=.1+t*2.5;
  beam.scale.set(1-t*.35,1,1-t*.35);
  sparks.forEach((s,i)=>{const a=i*Math.PI/6+t*.7,r=.55+t*.75;s.position.set(Math.cos(a)*r,.25+(i%4)*.55+t*1.5,Math.sin(a)*r);s.rotation.y=t*2;s.scale.setScalar(fx?(1-t*.6)*(Math.floor(fxStep(age)*12+i)%2?.6:1):1-t*.6);});
  const u=Math.min(1,t/.6);return .12+.88*(1-Math.pow(1-u,3));
 }
 return {root,update,restart(){age=0;root.visible=false;},getState:()=>({age,done:age>=duration}),dispose(){root.removeFromParent();ringGeo.dispose();beamGeo.dispose();sparkGeo.dispose();teal.dispose();gold.dispose();if(fx)sparkMat.dispose();}};
}
