// One ready-made piece onto the raised ground (drape.ts does the sums). three.js is handed in, so this file adds no import to any chunk.
// A piece keeps the form the pack brought it in (lag_vfmt, islandPackSmall.ts): colours as half floats on an 8 byte step, normals as signed
// bytes. The old corners keep their very bits; only the corners a cut adds are worked out, and written the same way. (Dec 30 2026: the first
// build took the half floats for whole numbers, 15360 for 1, so everything the bank touched was burnt white: the rail bed, kerbs, posts.)
import type * as THREE from 'three';
import {liftPiece,type Lift} from './drape';
type T3=Pick<typeof THREE,'BufferGeometry'|'BufferAttribute'|'InterleavedBuffer'|'InterleavedBufferAttribute'|'DataUtils'|'Vector3'>;
type Nums=Float32Array|Uint16Array|Int16Array|Uint8Array|Int8Array|Uint32Array|Int32Array;
type Flags={isFloat16BufferAttribute?:boolean;solo?:boolean};
type Attr=THREE.BufferAttribute|THREE.InterleavedBufferAttribute;
/** How a list is kept: `step` numbers from one corner to the next, `half` = raw half floats, `floats` = as they are (else whole numbers). */
type Form={array:Nums;size:number;step:number;offset:number;half:boolean;normalized:boolean;woven:boolean;solo:boolean};
const formOf=(a:Attr):Form=>{const w=a as THREE.InterleavedBufferAttribute;if(w.isInterleavedBufferAttribute){const d=w.data as THREE.InterleavedBuffer&Flags;return {array:d.array as Nums,size:w.itemSize,step:d.stride,offset:w.offset,half:!!d.isFloat16BufferAttribute,normalized:w.normalized,woven:true,solo:!!d.solo};}
 const b=a as THREE.BufferAttribute&Flags;return {array:b.array as Nums,size:b.itemSize,step:b.itemSize,offset:0,half:!!b.isFloat16BufferAttribute,normalized:b.normalized,woven:false,solo:false};};
export type LiftOptions={tol?:number;/** false = this triangle is gone (a rail the wider bank replaces) */keep?:(x:number,y:number,z:number)=>boolean;/** per-piece index starts, moved along with the cuts */starts?:readonly number[]};
export type LiftResult={geometry:THREE.BufferGeometry;added:number;moved:number;starts?:number[]};
/** The lifted copy, or null when nothing in it stands on raised ground. `matrix`: the mesh's world matrix. */
export function liftGeometry(T:T3,g:THREE.BufferGeometry,matrix:THREE.Matrix4,at:Lift,o:LiftOptions={}):LiftResult|null{
 const pa=g.getAttribute('position') as Attr|undefined;if(!pa||!pa.count)return null;const n=pa.count,world=new Float32Array(n*3),v=new T.Vector3(),pf=formOf(pa),num=(f:Form,i:number,c:number)=>{const q=f.array[i*f.step+f.offset+c];return f.half?T.DataUtils.fromHalfFloat(q):q;};
 for(let i=0;i<n;i++){if(pf.half)v.set(num(pf,i,0),num(pf,i,1),num(pf,i,2));else v.fromBufferAttribute(pa,i);v.applyMatrix4(matrix);world[i*3]=v.x;world[i*3+1]=v.y;world[i*3+2]=v.z;}
 const names=Object.keys(g.attributes).filter(k=>k!=='position'),forms=names.map(k=>formOf(g.attributes[k] as Attr)),data=forms.map(f=>{const s=f.size,out=new Float32Array(n*s);for(let i=0;i<n;i++)for(let c=0;c<s;c++)out[i*s+c]=num(f,i,c);return {array:out,size:s,whole:false};});
 const idx=g.index?g.index.array:Uint32Array.from({length:n},(_,i)=>i),count=g.index?g.index.count:n;
 const r=liftPiece({index:idx,count,pos:world,data},at,o.tol??.012,1.2,1,o.starts,o.keep);if(!r)return null;
 const inv=matrix.clone().invert(),m=r.pos.length/3,local=new Float32Array(m*3),ng=new T.BufferGeometry();for(let i=0;i<m;i++){v.set(r.pos[i*3],r.pos[i*3+1],r.pos[i*3+2]).applyMatrix4(inv);local[i*3]=v.x;local[i*3+1]=v.y;local[i*3+2]=v.z;}
 ng.setAttribute('position',new T.BufferAttribute(local,3));
 names.forEach((k,q)=>{const f=forms[q],d=r.data[q],s=f.size,step=f.woven&&!f.solo?s:f.step,out=new (f.array.constructor as new(n:number)=>Nums)(m*step),whole=!(out instanceof Float32Array);
  for(let i=0;i<n;i++)for(let c=0;c<step;c++)out[i*step+c]=f.array[i*f.step+f.offset+c];
  for(let i=n;i<m;i++)for(let c=0;c<s;c++){const w=d[i*s+c];out[i*step+c]=f.half?T.DataUtils.toHalfFloat(w):whole?Math.round(w):w;}
  if(step===s){const a=new T.BufferAttribute(out,s,f.normalized) as THREE.BufferAttribute&Flags;if(f.half)a.isFloat16BufferAttribute=true;ng.setAttribute(k,a);}
  else{const b=new T.InterleavedBuffer(out,step) as THREE.InterleavedBuffer&Flags;b.solo=true;if(f.half)b.isFloat16BufferAttribute=true;ng.setAttribute(k,new T.InterleavedBufferAttribute(b,s,0,f.normalized));}});
 // what looked up leans with the ground
 const na=ng.getAttribute('normal') as Attr|undefined;if(na&&!formOf(na).half)for(let i=0;i<m;i++){const ny=na.getY(i);if(ny<.5)continue;const x=r.pos[i*3],z=r.pos[i*3+2],lx=at(x+.5,z)-at(x-.5,z),lz=at(x,z+.5)-at(x,z-.5);if(!lx&&!lz)continue;const nx=na.getX(i)-lx*ny,nz=na.getZ(i)-lz*ny,l=Math.hypot(nx,ny,nz);na.setXYZ(i,nx/l,ny/l,nz/l);}
 ng.setIndex(new T.BufferAttribute(m>65535?new Uint32Array(r.index):new Uint16Array(r.index),1));ng.computeBoundingBox();ng.computeBoundingSphere();ng.userData=g.userData;ng.name=g.name;
 return {geometry:ng,added:(r.index.length-count)/3,moved:r.moved,starts:r.starts};}
