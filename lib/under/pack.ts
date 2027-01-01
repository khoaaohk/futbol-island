/** The backpack from the island (lib/graphics/backpack.ts), folded, as one light mesh in the player's own kit colours: the same model, without what
 *  it carries for flying. The swimmer wears it, and what carries you under water comes out of it: it is one thing. */
import * as T from 'three';
import {BACKPACK_ROLE,createBackpack,type BackpackKit} from '../graphics/backpack';
/** In the water it lies flatter against the back, as on the island. */
const TUCK=.82;
export type Pack={/** Pack first, then the straps; both in the pack's own frame (its middle; -z = away from your back). */geometry:T.BufferGeometry;/** Corners that are the pack itself: the rest is straps. */body:number;at:T.Vector3};
export function foldedPack(rig:T.Object3D,kit:BackpackKit):Pack|null{const b=createBackpack();if(!b.attach(rig)){b.dispose();return null;}b.setKit(kit);
 const g=b.mesh.geometry,r=b.roles,n=r.length,R=BACKPACK_ROLE;/* first the pack, then its flying gear (left out), then the straps */let body=0;while(body<n&&r[body]!==R.metal)body++;let strap=n;while(strap>body&&r[strap-1]===R.strap)strap--;
 const pos:number[]=[],nor:number[]=[],col:number[]=[],P=g.getAttribute('position'),N=g.getAttribute('normal'),C=g.getAttribute('color');
 for(let i=0;i<n;i++){if(i>=body&&i<strap)continue;const z=P.getZ(i);pos.push(P.getX(i),P.getY(i),i<body?.065+(z-.065)*TUCK:z);nor.push(N.getX(i),N.getY(i),N.getZ(i));/* the pocket and its ball patch in the pack's own colour: on a back that lies in the water they looked at you like a face in a diving mask (Jan 1 2027) */const c=i<body&&(r[i]===R.white||r[i]===R.black||r[i]===R.trim&&P.getY(i)<.06)?0:i;col.push(C.getX(c),C.getY(c),C.getZ(c));}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('normal',new T.Float32BufferAttribute(nor,3));o.setAttribute('color',new T.Float32BufferAttribute(col,3));
 const at=b.root.position.clone();b.dispose();return{geometry:o,body,at};}
