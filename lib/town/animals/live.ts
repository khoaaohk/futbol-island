/** The live animals of the island (index.ts tells when). `addAnimals` is for whoever has more of them: the garden's, for one. */
import type * as T from 'three';
import {createAnimals,type AnimalOptions,type Herd} from './life';
import {islandHerds} from './places';
export {createAnimals,KINDS,MODES} from './life';export type {Herd,Kind,AnimalFrame,AnimalOptions} from './life';
let live:ReturnType<typeof createAnimals>|null=null;const wanted=new Map<Herd,(()=>void)|null>();
/** Animals of another part of the island, in the same pool (a kind that is there already costs no draw more). The answer takes them out again. */
export function addAnimals(h:Herd){wanted.set(h,live?live.add(h):null);return ()=>{wanted.get(h)?.();wanted.delete(h);};}
export function startAnimals(scene:T.Object3D,o:AnimalOptions={}){const A=live=createAnimals(scene,o);for(const h of islandHerds())A.add(h);for(const h of wanted.keys())wanted.set(h,A.add(h));
 return {...A,dispose(){A.dispose();if(live===A){live=null;for(const h of wanted.keys())wanted.set(h,null);}}};}
