import * as T from 'three';
import {lagOn} from '../lagSwitches';
import {createStaticTransforms} from './staticTransforms';
/** With a resting root: once in so many pictures everything is placed again. */
export const EVERY=30;
/** Skip hidden groups only during the renderer's scene refresh, never explicit rig/bounds updates.
 * lag_static / lag_shvis / lag_cull (lib/graphics/staticTransforms.ts): static subtrees are not walked unless something in them changed. */
export function createHiddenTransformGate(scene:T.Scene,renderer?:T.WebGLRenderer){
 const originalScene=scene.updateMatrixWorld,entries:{node:T.Object3D;original:T.Object3D['updateMatrixWorld'];own:boolean}[]=[];
 let updating=false,enabled=true;const stats={skipped:0};const gated=new WeakSet<T.Object3D>();
 scene.traverse(node=>{if(node===scene||!node.isObject3D||!(node instanceof T.Group))return;const original=node.updateMatrixWorld,own=Object.prototype.hasOwnProperty.call(node,'updateMatrixWorld');let slept=false;entries.push({node,original,own});gated.add(node);node.updateMatrixWorld=function(force){if(updating&&enabled&&!this.visible){slept=true;stats.skipped++;return;}const refresh=force||slept;slept=false;original.call(this,refresh);};});
 const q=typeof window!=='undefined'?window.location.search:'',prune=lagOn('static'),shvis=lagOn('shvis'),cull=lagOn('cull');
 const statics=(prune||shvis||cull)&&originalScene===T.Object3D.prototype.updateMatrixWorld?createStaticTransforms(scene,{prune,shvis,cull,renderer,check:/[?&]lag_static_check=1/.test(q),isGated:o=>enabled&&gated.has(o)}):null;
 if(statics&&typeof window!=='undefined')(window as unknown as {__lagStatic?:unknown}).__lagStatic=statics;
 /* lag_rootrest (Dec 27 2026): three's scene says in every picture that it moved itself, and so every thing under it is placed again, the 1,000 still pieces of the island too. The root never moves: it rests now, and only
    what says that it moved (whatever updates itself, or matrixWorldNeedsUpdate after a place written by hand) is placed again, with all under it. Once in EVERY pictures the whole walk as before: a thing that forgets to say
    so would be late by a second, never wrong for good. */
 const rest=lagOn('rootrest');let pics=0;if(rest){scene.matrixAutoUpdate=false;scene.updateMatrix();}
 scene.updateMatrixWorld=function(force){stats.skipped=0;if(rest&&++pics%EVERY===0)force=true;updating=true;try{if(statics)statics.walk(force,originalScene);else originalScene.call(this,force);}finally{updating=false;}};
 return {stats,statics,setEnabled(value:boolean){enabled=value;statics?.replan();},dispose(){statics?.dispose();scene.updateMatrixWorld=originalScene;if(rest)scene.matrixAutoUpdate=true;for(const {node,original,own} of entries){if(own)node.updateMatrixWorld=original;else delete (node as Partial<T.Object3D>).updateMatrixWorld;}}};
}
