/** The garden's butterflies when neither the cove nor the raised town is on (they start the pool themselves, shoreHills/index.ts `insects`): the same pool, fetched a moment after the game has begun (GREENHOUSE, Dec 31 2026). */
import type * as T from 'three';
type Solids=readonly (readonly {x:number;z:number;w:number;d:number}[])[];
export function gardenInsects(scene:T.Scene,renderer:T.WebGLRenderer,camera:T.Camera,lists:Solids,phone:boolean){let I:ReturnType<typeof import('../insects')['startInsects']>|null=null,wait=2.5,gone=false;
 return {update(f:Omit<import('../insects').InsectFrame,'camera'>){if(I)I.update({...f,camera});else if(wait>0&&(wait-=f.dt)<=0)void import('../insects').then(m=>{if(!gone)I=m.startInsects(scene,{lists,cell:phone?96:128,compile:o=>renderer.compileAsync(o,camera,scene)});}).catch(()=>{wait=20;});},dispose(){gone=true;I?.dispose();I=null;}};}
