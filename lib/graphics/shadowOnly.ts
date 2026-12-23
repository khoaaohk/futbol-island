import type {Object3D} from 'three';
/** Things that exist only for the sun: never drawn on screen, visible while the shadow map is drawn (Town's shadow render, beside the
 *  train's shells). For big shapes whose own meshes do not cast (their shading is baked) but whose shadow on the ground is missed. */
const only=new Set<Object3D>();
export function addShadowOnly(o:Object3D){o.visible=false;only.add(o);return ()=>{only.delete(o);o.visible=false;};}
/** Around every render of the shadow map: on before, off after. */
export function shadowOnlyPass(on:boolean){for(const o of only)o.visible=on;}
export const shadowOnlyCount=()=>only.size;
