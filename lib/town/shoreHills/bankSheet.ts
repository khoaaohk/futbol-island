// THE BANK AS ONE SEES IT (Dec 30 2026). The island's base (fields.ts: the sand ribbon `continuous-sandy-shore`, the lawn, the foundation) is in
// no ready-made piece and stays flat; with nothing over it the player walked up to 2.3 m in the air over the knolls and the bank. This sheet lies
// over it wherever the bank rises: sand and grass in one, the cove's own mesh and program (skinMaterial.ts), no draw more. The flat base stays below,
// out of sight. Cutting the old meshes instead cost 11,974 triangles, because their corners lie anywhere; these corners lie where the ground bends
// (scripts/bake-cove-bank.cjs picks them, bankSheet.data.ts): run it again when cove.ts, the rails, the shore or the skin's border change.
import {INTERIOR_GRASS,ISLAND_SHORE,insidePolygon,ringDistance,smooth} from './deps';
import {bankAt,bankNormal,corner,crestGrass,deepOnSkin,delaunay,DROP} from './ground';
import type {P2,Shell} from './loft';
import {POINTS} from './bankSheet.data';
/** Its rim lies this much under the old flat ground, and comes up through it where the bank is about EDGE high. */
const DIP=.07,EDGE=.11;
/** Paths over the bank and beside the knolls (x0, x1, z0, z1) lie only 2 cm over the sand: the sheet keeps under them. */
const PAVED=[[-66,-53.5,103,117],[-105,-91,111,129],[29,48,91,99],[33,42,104,111],[40,49,113,131]] as const;
export const paved=(x:number,z:number)=>PAVED.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
/** Drawn height. */
export const sheetY=(x:number,z:number)=>{const b=bankAt(x,z);return b-DROP-DIP*(1-smooth(b/EDGE))-(paved(x,z)?.025:0);};
/** Metres into the grass: the lawn behind the rails, the belt along the bank's crest. */
export const sheetGrass=(x:number,z:number)=>{const d=ringDistance(INTERIOR_GRASS,x,z);return Math.max(-9,Math.min(9,Math.max(insidePolygon(INTERIOR_GRASS,x,z)?d:-d,crestGrass(x,z))));};
/** A triangle is kept when there is bank under it, and not where the headland's skin covers it. */
const wanted=(q:readonly P2[])=>{const deep=q.every(p=>deepOnSkin(p.x,p.z));if(deep)return false;for(const [a,b,c] of [[1,0,0],[0,1,0],[0,0,1],[1/3,1/3,1/3],[.5,.5,0],[0,.5,.5],[.5,0,.5]])if(bankAt(q[0].x*a+q[1].x*b+q[2].x*c,q[0].z*a+q[1].z*b+q[2].z*c)>.02)return true;return false;};
/** Corner numbers, facing up. */
export function sheetFaces(P:readonly P2[]):number[]{const T=delaunay(P),out:number[]=[];for(let t=0;t<T.length;t+=3){const a=T[t];let b=T[t+1],c=T[t+2];const A=P[a],B=P[b],C=P[c],s=(B.z-A.z)*(C.x-A.x)-(B.x-A.x)*(C.z-A.z);if(Math.abs(s)<.02||!wanted([A,B,C]))continue;if(s<0)[b,c]=[c,b];out.push(a,b,c);}return out;}
export function sheetPoints():P2[]{const s=atob(POINTS),out:P2[]=[];for(let i=0;i<s.length;i+=4){const n=(k:number)=>s.charCodeAt(i+k)|s.charCodeAt(i+k+1)<<8;out.push({x:n(0)/100-140,z:n(2)/100+80});}return out;}
export function layBank(out:Shell,P:readonly P2[]=sheetPoints()):Shell{const F=sheetFaces(P),base=out.pos.length/3,at=new Map<number,number>();
 for(const i of F){let k=at.get(i);if(k===undefined){at.set(i,k=base+at.size);const {x,z}=P[i];corner(out,x,sheetY(x,z),z,bankNormal(x,z),sheetGrass(x,z),ringDistance(ISLAND_SHORE,x,z));}out.index.push(k);}
 return out;}
