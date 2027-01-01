/** The Community Garden's animals (?garden=1, Dec 31 2026): a cat, a rabbit, a hedgehog at dusk, a frog, a robin and sparrows. This file is all the first download knows of them:
 *  the animals themselves (./life) are fetched when somebody first comes within NEAR m of the garden. Without the switch (or with &animals=0): null, nothing is fetched or drawn. */
import type * as T from 'three';
import {gardenOn} from '../../garden/gate';
import type {GardenFrame,GardenLife,GardenOptions} from './life';
const NEAR=90;
export const gardenAnimalsWanted=()=>gardenOn()&&!/[?&]animals=0(&|$)/.test(window.location.search);
export function gardenAnimals(scene:T.Object3D,o:GardenOptions){if(!gardenAnimalsWanted())return null;let life:GardenLife|null=null,gone=false,busy=false,wait=0;
 const get=()=>{busy=true;import('./life').then(m=>{busy=false;if(!gone)life=m.createGardenLife(scene,o);},()=>{busy=false;wait=20;});};
 return {get life(){return life;},update(f:GardenFrame){if(life)life.update(f);else if(!busy&&(wait-=f.dt)<=0&&Math.hypot(f.x-209,f.z+14)<NEAR)get();},dispose(){gone=true;life?.dispose();life=null;}};}
