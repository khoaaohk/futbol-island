import * as T from 'three';
import {createDivePreview} from '@/lib/graphics/divePreview';import {underMaterial} from './water/clearWindow';
/**
 * lag_fv3 pre2 (Dec 7 2026, lib/graphics/firstVisit3.ts): the dive preview kinds Town marks `nbPreissue` (components/Town.tsx: the shoal
 * meshes with clearWin.shoalMaterial(), the tells, the far shoal decal) made on the TITLE through their real factories, so the load
 * warm compiles them during the title + download (fv2's `pre` compiled them at the prime's start: XS prime 1 +1-1.4 s). Detached
 * objects (the warm keeps nothing in the island scene); the shoal material gets the window's uniform NAMES (values do not change the
 * program).
 */
export function fv3DiveRecipe():T.Object3D[]{
 const sc=new T.Scene();
 const u={uWaterNoise:{value:null},uUwShallow:{value:new T.Vector3()},uUwDeep:{value:new T.Vector3()},uUwClear:{value:0},uUwFloor:{value:0},uFishK:{value:0}};
 const dp=createDivePreview(sc,undefined,underMaterial('shoal',u as unknown as Record<string,T.IUniform>));
 const out:T.Object3D[]=[...dp.meshes.slice(0,1),...dp.tellMeshes.slice(0,1),dp.decal];
 for(const o of out){o.removeFromParent();o.updateMatrixWorld(true);}
 return out;
}
