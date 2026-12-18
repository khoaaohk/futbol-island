import * as T from 'three';
import {packWeld,type PackChunk} from './islandPacks';

/**
 * three.js adapter for the island pack loader (lib/town/islandPacks.ts): a pack chunk -> BufferGeometry whose attributes and index
 * are VIEWS on the pack's buffer (no copy). Bounds come from the bake (no compute on the device). `f16` attributes stay Uint16Array
 * views flagged `isFloat16BufferAttribute` (T.Float16BufferAttribute would copy), as the spike did. After the GPU upload, freeing
 * the geometry's arrays (freeAtUpload.ts) plus `release(packId)` on the stream lets the pack's buffer go.
 * WELD-1 (lag_weld): `m` = the slot's chunk meta (prebuiltIsland fillSlot): weld; none: expand.
 */
export function chunkToGeometry(c:PackChunk,m?:unknown):T.BufferGeometry{
 if(c.w)c=packWeld.f!(c,m);/* WELD-1 (lag_weld): weld with the slot's meta, else expand (islandPackWeld.ts) */
 const g=new T.BufferGeometry();
 for(const name in c.attributes){const a=c.attributes[name];const attr=new T.BufferAttribute(a.array as unknown as T.TypedArray,a.itemSize,a.normalized);
  if(a.type==='f16')(attr as T.BufferAttribute&{isFloat16BufferAttribute:boolean}).isFloat16BufferAttribute=true;
  g.setAttribute(name,attr);}
 if(c.index)g.setIndex(new T.BufferAttribute(c.index.array,1));
 if(c.drawRange)g.setDrawRange(c.drawRange.start,c.drawRange.count);
 if(c.groups)for(const gr of c.groups)g.addGroup(gr.start,gr.count,gr.materialIndex??0);
 const [cx,cy,cz,r]=c.sphere,b=c.box;
 g.boundingSphere=new T.Sphere(new T.Vector3(cx,cy,cz),r);
 g.boundingBox=new T.Box3(new T.Vector3(b[0],b[1],b[2]),new T.Vector3(b[3],b[4],b[5]));
 g.name='island-pack-'+c.key;
 return g;
}
