import * as T from 'three';
import {memOn} from './vertexPack';
import {isSharedRigGeometry} from './rigGeometryCache';
/** Merge rigid parts sharing a material without changing normals, UVs or shading. */
/** Merges same-material rigid meshes under `parent`; returns the merged geometries it owns. `removed` (optional) collects the source
 *  meshes' own geometries, now out of the tree, so a caller that owns them can let them go (QA Nov 14 2026, memory). */
/** `share` (mem_rigshare, lib/graphics/rigGeometryCache.ts): when every part's geometry is a shared one (userData.rigShareKey), the merged
 *  geometry is acquired under a key made of the exact source keys and part matrices (bit-identical input = bit-identical output) and
 *  is the same object for every rig built the same way; the caller releases it (releaseOrDispose) instead of disposing it. */
export function batchRigidMeshes(parent:T.Group,removed?:T.BufferGeometry[],share?:(key:string,make:()=>T.BufferGeometry,deps?:readonly string[])=>T.BufferGeometry){
 const buckets=new Map<T.Material,T.Mesh[]>(),owned:T.BufferGeometry[]=[];parent.updateMatrixWorld(true);
 for(const child of parent.children)if(child instanceof T.Mesh&&!Array.isArray(child.material)){const parts=buckets.get(child.material)??[];parts.push(child);buckets.set(child.material,parts);}
 const direct=memOn('kit'),v=new T.Vector3(),nm=new T.Matrix3();
 for(const [material,parts] of buckets){if(parts.length<2)continue;
  // mem_kit (Nov 30 2026, memory lane C part 2): plain Float32 parts are written straight into arrays sized up front (no toNonIndexed /
  // clone copy, no JS number arrays): the same Float32 values as the copy path (transform in doubles, stored once as Float32).
  const plain=direct&&parts.every(p=>{const g=p.geometry,a=g.getAttribute('position') as T.BufferAttribute,n=g.getAttribute('normal') as T.BufferAttribute|undefined;return a?.isBufferAttribute&&n?.isBufferAttribute&&a.array instanceof Float32Array&&n.array instanceof Float32Array&&!a.normalized&&!n.normalized&&!(g.index as (T.BufferAttribute&{isInterleavedBufferAttribute?:boolean})|null)?.isInterleavedBufferAttribute;});
  for(const part of parts)part.updateMatrix();
  const keys=share?parts.map(p=>isSharedRigGeometry(p.geometry)?p.geometry.userData.rigShareKey:null):[];// a clone shares userData (three copy()): ask the cache
  const shareKey=share&&keys.every(k=>typeof k==='string')?'merge'+(plain?':p':':c')+'|'+parts.map((p,i)=>keys[i]+'@'+p.matrix.elements.join(',')).join('|'):null;
  const build=():T.BufferGeometry=>{let g:T.BufferGeometry;
  if(plain){let V=0;for(const part of parts){const pg=part.geometry;V+=pg.index?pg.index.count:pg.getAttribute('position').count;}
   const P=new Float32Array(V*3),N=new Float32Array(V*3),U=new Float32Array(V*2);let o=0;
   for(const part of parts){const pg=part.geometry,p=pg.getAttribute('position'),n=pg.getAttribute('normal'),uv=pg.getAttribute('uv'),idx=pg.index,m=part.matrix;nm.getNormalMatrix(m);
    const c=idx?idx.count:p.count;
    for(let j=0;j<c;j++,o++){const i=idx?idx.getX(j):j;v.fromBufferAttribute(p,i).applyMatrix4(m);P[o*3]=v.x;P[o*3+1]=v.y;P[o*3+2]=v.z;
     v.fromBufferAttribute(n,i).applyNormalMatrix(nm);N[o*3]=v.x;N[o*3+1]=v.y;N[o*3+2]=v.z;if(uv){U[o*2]=uv.getX(i);U[o*2+1]=uv.getY(i);}}}
   g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('uv',new T.BufferAttribute(U,2));}
  else{const positions:number[]=[],normals:number[]=[],uvs:number[]=[];
  for(const part of parts){const g=(part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone()).applyMatrix4(part.matrix);const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('uv');
   for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n.getX(i),n.getY(i),n.getZ(i));uvs.push(uv?.getX(i)??0,uv?.getY(i)??0);}g.dispose();}
  g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));}
  g.computeBoundingSphere();return g;};
  const g=shareKey?share!(shareKey,build,keys as string[]):build();
  for(const part of parts){part.removeFromParent();removed?.push(part.geometry);}
  owned.push(g);const mesh=new T.Mesh(g,material);mesh.castShadow=parts.some(p=>p.castShadow);mesh.receiveShadow=parts.some(p=>p.receiveShadow);mesh.matrixAutoUpdate=false;parent.add(mesh);
 }
 return owned;
}
