/** The backpack from the island (lib/graphics/backpack.ts), folded, as one light mesh in the player's own kit colours: the same model, without its
 *  jet parts, flames and morph (`jets` = the same pack WITH them: the water jetpack). The swimmer wears it, and what carries you under water comes out of it: it is one thing. */
import * as T from 'three';
import {BACKPACK_ROLE,createBackpack,type BackpackKit} from '../graphics/backpack';
/** In the water it lies flatter against the back, as on the island. */
const TUCK=.82;
export type Pack={/** Pack first, then the straps; both in the pack's own frame (its middle; -z = away from your back). */geometry:T.BufferGeometry;/** Corners that are the pack itself: the rest is straps. */body:number;at:T.Vector3;/** The whole pack with its tanks; morph 0 = tanks out, morph 1 = water shoots out of them. */jets:T.BufferGeometry};
/** Where the water leaves the tanks, in the pack's frame. */
export const NOZZLES:readonly (readonly [number,number,number])[]=[[-.235,-.33,-.02],[.235,-.33,-.02]];
/** The island's own tanks sliding out of the pack, a little larger for the water, and a cone of white water under each. */
function withJets(g:T.BufferGeometry,jet:number,strap:number){const n=g.getAttribute('position').count,m=g.morphAttributes,P=g.getAttribute('position'),N=g.getAttribute('normal'),C=g.getAttribute('color'),Q=m.position[0],M=m.normal[0],pos:number[]=[],nor:number[]=[],col:number[]=[],out:number[]=[],on:number[]=[],go:number[]=[];
 for(let i=0;i<n;i++){const J=i>=jet&&i<strap,z=P.getZ(i),x=Q.getX(i),s=x<0?-1:1,pk=i<jet;pos.push(P.getX(i),P.getY(i),pk?.065+(z-.065)*TUCK:z);nor.push(N.getX(i),N.getY(i),N.getZ(i));col.push(C.getX(i),C.getY(i),C.getZ(i));
  const a=J?[s*.235+(x-s*.205)*1.32,Q.getY(i)*1.42,-.02+(Q.getZ(i)+.015)*1.32]:[x,Q.getY(i),pk?.065+(Q.getZ(i)-.065)*TUCK:Q.getZ(i)];out.push(...a);go.push(pos[i*3],pos[i*3+1],pos[i*3+2]);on.push(M.getX(i),M.getY(i),M.getZ(i));}
 const cone=new T.ConeGeometry(.074,.56,9,1,true).toNonIndexed();cone.rotateX(Math.PI);cone.translate(0,-.28,0);const c=cone.getAttribute('position'),cn=cone.getAttribute('normal'),W=new T.Color('#f4feff'),TIP=new T.Color('#6fd3e6'),mixed=new T.Color();
 for(const [x,y,z] of NOZZLES)for(let i=0;i<c.count;i++){pos.push(x*.25,-.04,0);out.push(x,y,z);go.push(x*.25+c.getX(i),-.04+c.getY(i),c.getZ(i));for(const o of [nor,on])o.push(cn.getX(i),cn.getY(i),cn.getZ(i));mixed.copy(W).lerp(TIP,-c.getY(i)/.56);col.push(mixed.r,mixed.g,mixed.b);}cone.dispose();
 const o=new T.BufferGeometry(),f=(a:number[])=>new T.Float32BufferAttribute(a,3);o.setAttribute('position',f(pos));o.setAttribute('normal',f(nor));o.setAttribute('color',f(col));o.morphAttributes.position=[f(out),f(go)];o.morphAttributes.normal=[f(on),f(nor)];return o;}
export function foldedPack(rig:T.Object3D,kit:BackpackKit):Pack|null{const b=createBackpack();if(!b.attach(rig)){b.dispose();return null;}b.setKit(kit);
 const g=b.mesh.geometry,r=b.roles,n=r.length,R=BACKPACK_ROLE;let jet=0;while(jet<n&&r[jet]!==R.metal)jet++;let strap=n;while(strap>jet&&r[strap-1]===R.strap)strap--;
 const pos:number[]=[],nor:number[]=[],col:number[]=[],P=g.getAttribute('position'),N=g.getAttribute('normal'),C=g.getAttribute('color');
 for(let i=0;i<n;i++){if(i>=jet&&i<strap)continue;const z=P.getZ(i);pos.push(P.getX(i),P.getY(i),i<jet?.065+(z-.065)*TUCK:z);nor.push(N.getX(i),N.getY(i),N.getZ(i));col.push(C.getX(i),C.getY(i),C.getZ(i));}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('normal',new T.Float32BufferAttribute(nor,3));o.setAttribute('color',new T.Float32BufferAttribute(col,3));
 const jets=withJets(g,jet,strap),at=b.root.position.clone();b.dispose();return{geometry:o,body:jet,at,jets};}
