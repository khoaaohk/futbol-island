/**
 * THE ANIMALS' SHAPES, READY MADE (Dec 26 2026, round 26). Working them out on the phone (a smooth surface asked some fifteen times a corner, 39,000 corners)
 * was the largest part of making the sea, and the way down waits for it. scripts/bake-animals.cjs works them out once with the same code and writes them into one
 * file, public/under/animals-<hash>.bin, named by its content and kept for a year. It is asked for with the sea's other files. A shape that is not in it, or all
 * of them when it does not come in time, is made here as before (`ahead` in kit.ts): nobody waits long for a file.
 *
 * THE FILE, gzip: how long the list is (u32), the list (JSON), then 26 planes with a byte for every corner of all shapes, then 2 with a byte for every corner of
 * all triangles. Two planes make one number: place (x, y, z), the place on the coarse shape, the direction of the light, and what the paint reads (`aSkin`).
 * Written down is only how far a number lies from what its three neighbours in the grid of its patch say: small numbers, and a third of the bytes.
 * A place is as fine as 2^-12 m, a quarter of a millimetre (the great ones: half a millimetre), so at most half of that off; triangles, parts and the light of
 * all but the great ones are exact.
 */
import * as T from 'three';
import {keep} from './kit';
import {READY} from './readyFile';
/** One mesh: the grids of its patches (rows, columns, rows, columns ...) and how many numbers its triangles have. */type Mesh_=[grids:number[],index:number];
export type List={/** Corners and triangle numbers of all together. */n:number;i:number;/** `fine`: a metre in steps, as a power of two; `soft`: its light is not kept in bytes; `tell`: how fine the three numbers of the paint are; no second mesh = near and far are the same. */s:[name:string,fine:number,soft:0|1,tell:number[],near:Mesh_,far:Mesh_|0][]};
/** So long (ms) it is waited for once the first animal is to be made. */const WAIT=2500;let there=false;
/** Asked for with the sea's other files. null = this browser cannot, it did not come, or its shapes are there already (a second dive). */
export const readyFile=async(base:string):Promise<ArrayBuffer|null>=>{if(there||typeof DecompressionStream!=='function')return null;const r=await fetch(base+READY,{priority:'low'});return r.ok&&r.body?new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():null;};
/** What came by then is unpacked, a bite at a time; the rest is made as before. */
export async function takeReady(file:Promise<ArrayBuffer|null>,chew:(w:Generator<void,void>)=>Promise<void>){try{const b=await Promise.race([file,new Promise<null>(ok=>{setTimeout(ok,WAIT,null);})]);if(b)await chew(unpack(b));}catch(e){console.warn(e);}}
/** Whole numbers of one mesh, one plane after the other (none is larger). */let V=new Int16Array(2048);
/** Three neighbours say where a corner should be (the one before, the row before, the one before in it); the file says how far off that is. Sums run round at 16 bits by themselves. */
function read(D:Uint8Array,L:number,N:number,grids:number[],out:Float32Array|Int8Array,wide:number,o:number,step:number){const v=V,H=L+N;let k=0,first=0,b=0;
 for(let q=0;q<grids.length;q+=2){const w=grids[q+1],start=k,row=k+w,end=k+w*grids[q];for(b=first;k<row;k++){const z=D[L+k]|D[H+k]<<8;b+=(z>>>1)^-(z&1);v[k]=b;}
  while(k<end){let z=D[L+k]|D[H+k]<<8;v[k]=v[k-w]+((z>>>1)^-(z&1));k++;for(const e=k+w-1;k<e;k++){z=D[L+k]|D[H+k]<<8;v[k]=v[k-1]+v[k-w]-v[k-w-1]+((z>>>1)^-(z&1));}}first=v[start];}
 for(let i=0,j=o;i<k;i++,j+=wide)out[j]=v[i]*step;}
/** (Loops stand in functions of their own: in one that pauses the engine does not make them fast.) */
function triangles(D:Uint8Array,L:number,I:number,count:number){const X=new Uint16Array(count),H=L+I;let was=0;for(let k=0;k<count;k++){const z=D[L+k]|D[H+k]<<8;was+=(z>>>1)^-(z&1);X[k]=was;}return X;}
/** A shape in a few steps: from now on `once`, `ahead` and the great ones find it. */
export function* unpack(file:ArrayBuffer):Generator<void,void>{
 const D=new Uint8Array(file),l=new DataView(file).getUint32(0,true),list=JSON.parse(new TextDecoder().decode(D.subarray(4,4+l))) as List,N=list.n,I=list.i,A=4+l;let c=0,t=0;yield;
 function* mesh([grids,count]:Mesh_,fine:number,soft:0|1,tell:number[],far:boolean):Generator<void,T.BufferGeometry>{let n=0;for(let g=0;g<grids.length;g+=2)n+=grids[g]*grids[g+1];if(V.length<n)V=new Int16Array(n);
  const u=2**-fine,at=(p:number)=>A+2*p*N+c,P=new Float32Array(n*3),F=far?P:new Float32Array(n*3),S=new Float32Array(n*4),M=soft?new Float32Array(n*3):new Int8Array(n*4),g=new T.BufferGeometry();
  for(let a=0;a<3;a++){read(D,at(a),N,grids,P,3,a,u);if(!far)read(D,at(3+a),N,grids,F,3,a,u);read(D,at(6+a),N,grids,M,soft?3:4,a,soft?2**-11:1);read(D,at(10+a),N,grids,S,4,1+a,2**-tell[a]);yield;}read(D,at(9),N,grids,S,4,0,1);
  const X=triangles(D,A+26*N+t,I,count);c+=n;t+=count;
  const place=new T.BufferAttribute(P,3);g.setAttribute('position',place);g.setAttribute('normal',new T.BufferAttribute(M,soft?3:4,!soft));g.setAttribute('aFar',far?place:new T.BufferAttribute(F,3));g.setAttribute('aSkin',new T.BufferAttribute(S,4));g.setIndex(new T.BufferAttribute(X,1));yield;return g;}
 for(const [name,fine,soft,tell,near,far] of list.s){const a=yield* mesh(near,fine,soft,tell,false),b=far?yield* mesh(far,fine,soft,tell,true):a;keep(name,{near:a,far:b});}there=true;}
