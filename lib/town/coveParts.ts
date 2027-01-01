// What the cove's palms (covePalms.ts) and plants (covePlants.ts) have in common: the pieces their meshes are made of. In the cove's own download (?cove=1).
import type * as T from 'three';
import type {PropSpec} from '../graphics/propReactions';
/** Corners equal in every number kept once (world.ts `once`); returns where each went. */
export function weld(A:readonly (readonly [Float32Array,number])[],n:number){let size=64;while(size<n*2)size*=2;const tab=new Int32Array(size).fill(-1),at=new Uint32Array(n);let w=0;
 for(let i=0;i<n;i++){let h=0;for(const [a,s] of A)for(let q=i*s;q<i*s+s;q++)h=Math.imul(h^a[q]*8192,16777619);let k=(h^h>>>15)&size-1,j=tab[k];
  for(;j>=0;k=k+1&size-1,j=tab[k]){let same=true;for(const [a,s] of A)for(let q=0;same&&q<s;q++)same=a[i*s+q]===a[j*s+q];if(same)break;}
  if(j<0){tab[k]=j=w++;for(const [a,s] of A)for(let q=0;q<s;q++)a[j*s+q]=a[i*s+q];}at[i]=j;}return {at,left:w};}
/** The hubs of the boughs (wallArt.ts windBoughs: the uv slot, in steps of a quarter metre, in a box 8 m high) of a piece whose boughs stand at about height `y`, set right in two places:
 *  a number over 1e5 (a hub 6 to 8 m up, or just under 0) is read as cloth by the paint, which then leaves the leaf out: such a hub goes to 5.75 m or up to 8, whichever is near and keeps its tips in the box (at the wind's strength a metre is 5 cm of sway);
 *  a tip more than 4 m under its hub would swing as if it stood 4 m over it: it takes a hub a little lower. */
export function hubs(P:ArrayLike<number>,U:Float32Array,n:number,y:number){const own=(i:number)=>U[i*2+1]<-500&&U[i*2+1]%1!==0,step=(i:number)=>Math.floor(U[i*2]/4096),high=(k:number)=>k/4+8*Math.round((y-k/4)/8),low=new Map<number,number>();
 for(let i=0;i<n;i++)if(own(i))low.set(U[i*2],Math.min(low.get(U[i*2])??9,P[i*3+1]-high(step(i))));
 for(let i=0;i<n;i++)if(own(i)){const u=U[i*2],k=step(i),up=(32-k)/4;let to=k,h=high(k);if(u>1e5){if(up<=1&&low.get(u)!-up>-3.8){to=0;h+=up;}else{to=23;h-=(k-23)/4;}}
  const d=P[i*3+1]-h;if(d<-3.8){to-=Math.ceil((-3.8-d)*4);if(to<0)to=Math.min(23,to+32);}U[i*2]=u+(to-k)*4096;}}
export type Part={/** its place in the list above, -1 = no palm */palm:number;lod:number;A:[Float32Array,number][];idx:Uint32Array;n:number};
/** What rides along with the palms, in their meshes (covePlants.ts): its pieces (lod 1 from far, 2 from near, 0 always), the place its distance is measured from and its reach as a share of the lamps' (NEAR). */
export type More={cell:string;kind:PropSpec['kind'];parts:Part[];near:number;spot:{x:number;y:number;z:number};box:T.Box3;foot:{x:number;y:number;z:number};/** where the camera keeps out */record?:object};
