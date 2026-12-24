/** Dev only: this worktree's sea life laid into a game page that runs from another build (scripts/surf/creature-game.cjs), in place of that build's own animals, with that build's sea. */
import * as T from 'three';
import {SEA_SURF} from '../../lib/graphics/seaSurf';
import * as text from '../../lib/graphics/seaSurfText';
import {WATER_UNIFORMS} from '../../lib/graphics/waterSurface';
import * as kit from '../../lib/graphics/seaCreaturesKit';
import {CREATURES} from '../../lib/graphics/seaCreatures';
import {createOpenSeaLife} from '../../lib/graphics/openSeaLife';
import {createCaySharks} from '../../lib/graphics/caySharks';
import {createCayMantas} from '../../lib/graphics/cayMantas';
type Any=any;// eslint-disable-line @typescript-eslint/no-explicit-any
(window as Any).creatures=(F:Any)=>{
 const ocean=F.scene.getObjectByName('surrounding-ocean'),s={uniforms:{} as Any,vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};ocean.material.onBeforeCompile(s,F.renderer);
 const U=text.SEA_SURF_UNIFORMS as Any;for(const k of ['uSf','uSfSea','uSfRip'])U[k]=s.uniforms[k];(WATER_UNIFORMS as Any).uWaterTime=s.uniforms.uWaterTime;SEA_SURF.m=text;CREATURES.kit=kit;
 const old:Any[]=[];F.scene.traverse((o:Any)=>{if(/^(open-sea-|summit-whale-shark|island-mantas)/.test(o.name)&&o.parent===F.scene||/^(open-sea-.*-root|summit-whale-shark-root|island-mantas|open-sea-rays|zone-life|coral-cay-sharks)$/.test(o.name))old.push(o);});
 const before=old.map(o=>o.name),scene=new T.Group();scene.name='creature-lab';F.scene.add(scene);const life=createOpenSeaLife(scene as Any,{phone:innerWidth<700}),bay=createCayMantas(scene as Any,{phone:innerWidth<700}),sharks=createCaySharks(scene as Any,{phone:innerWidth<700});
 const f=new T.Frustum(),m=new T.Matrix4();let last=performance.now(),on=true;
 const tick=()=>{const now=performance.now(),dt=Math.min((now-last)/1000,.1);last=now;for(const o of old)o.traverse((c:Any)=>on?c.layers.disableAll():c.layers.enable(0));scene.visible=on;
  m.multiplyMatrices(F.camera.projectionMatrix,F.camera.matrixWorldInverse);f.setFromProjectionMatrix(m);const p=F.player.root.position;life.update(dt,false,f,p);bay.update(dt,false,f,p);sharks.update(dt,false,F.camera,p);requestAnimationFrame(tick);};tick();
 return {before,life,bay,sharks,kit,frustum:f,set on(v:boolean){on=v;}};
};
