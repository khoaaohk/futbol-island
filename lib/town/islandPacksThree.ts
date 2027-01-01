import * as T from 'three';
import {packWeld,type PackChunk} from './islandPacks';
/* ?animals=1 hands its fold over on the global (animals/gate.ts), so that this file needs no import more */const animalsCut=(g:T.BufferGeometry,b:readonly number[]|{center:T.Vector3;radius:number}|null|undefined)=>{(globalThis as {__fiAnimals?:{cut(g:T.BufferGeometry,b:unknown):number}|null}).__fiAnimals?.cut(g,b);};

/**
 * three.js adapter for the island pack loader (lib/town/islandPacks.ts): a pack chunk -> BufferGeometry whose attributes and index
 * are VIEWS on the pack's buffer (no copy). Bounds come from the bake (no compute on the device). `f16` attributes stay Uint16Array
 * views flagged `isFloat16BufferAttribute` (T.Float16BufferAttribute would copy), as the spike did. After the GPU upload, freeing
 * the geometry's arrays (freeAtUpload.ts) plus `release(packId)` on the stream lets the pack's buffer go.
 * WELD-1 (lag_weld): `m` = the slot's chunk meta (prebuiltIsland fillSlot): weld; none: expand.
 */
/** AUDIT20-FIX item 8 (owner Dec 20: "remove the stray flags on the ramp"): the town square's Kick Wall bunting (comicPlazaDress.ts
 *  lines 'bunting' 60.6..66.4, z -20.55, 2.95 m) hangs over the roof-finale landing ramp (rideRamps.ts, x 60-68) since the wall went
 *  (Nov 28). It is baked: without a new island version its triangles (all three corners inside this box: x0,x1,y0,y1,z0,z1) are
 *  folded to a point as a chunk becomes a geometry (every path: slots, snap leftovers, backdrop). Empty = nothing cut. */
export const STRAY={n:0};(globalThis as {__fiPbStray?:unknown}).__fiPbStray=STRAY;/* folded triangles (probe) */
export const STRAY_CUT:readonly (readonly number[])[]=[[60.7,66.3,1.7,3.25,-20.95,-20.15]];
function strayCut(g:T.BufferGeometry,box:readonly number[]){const P=g.getAttribute('position') as T.BufferAttribute|undefined;if(!P)return 0;let n=0;
 /* a pack's f16 positions arrive as raw halves (islandPacksThree: isFloat16BufferAttribute): read them through fromHalfFloat */const h=!!(P as {isFloat16BufferAttribute?:boolean}).isFloat16BufferAttribute,rd=(v:number,c:number)=>{const r=c===0?P.getX(v):c===1?P.getY(v):P.getZ(v);return h?T.DataUtils.fromHalfFloat(r):r;};
 for(const b of STRAY_CUT){if(box[3]<b[0]||box[0]>b[1]||box[4]<b[2]||box[1]>b[3]||box[5]<b[4]||box[2]>b[5])continue;
  const I=g.index,cnt=I?I.count:P.count,inB=(v:number)=>{const x=rd(v,0),y=rd(v,1),z=rd(v,2);return x>b[0]&&x<b[1]&&y>b[2]&&y<b[3]&&z>b[4]&&z<b[5];};
  for(let t=0;t+2<cnt;t+=3){const a=I?I.getX(t):t,c=I?I.getX(t+1):t+1,d=I?I.getX(t+2):t+2;if(!inB(a)||!inB(c)||!inB(d))continue;n++;
   if(I){I.setX(t+1,a);I.setX(t+2,a);}else{P.setXYZ(c,P.getX(a),P.getY(a),P.getZ(a));P.setXYZ(d,P.getX(a),P.getY(a),P.getZ(a));}}}
 return n;}
export function chunkToGeometry(c:PackChunk,m?:unknown):T.BufferGeometry{
 if(c.w)c=packWeld.f!(c,m);/* WELD-1 (lag_weld): weld with the slot's meta, else expand (islandPackWeld.ts) */if(packWeld.u&&(!m||(m as {neon?:unknown}).neon))c=packWeld.u(c);/* lag_vfmt: a reader of the lists gets floats (the fishing backdrop, the arcade neon) */
 const g=new T.BufferGeometry();
 for(const name in c.attributes){const a=c.attributes[name];if(a.step){const b=new T.InterleavedBuffer(a.array as unknown as T.TypedArray,a.step) as T.InterleavedBuffer&{isFloat16BufferAttribute?:boolean;solo?:boolean};b.solo=true;if(a.type==='f16')b.isFloat16BufferAttribute=true;g.setAttribute(name,new T.InterleavedBufferAttribute(b,a.itemSize,0,a.normalized));continue;}
  const attr=new T.BufferAttribute(a.array as unknown as T.TypedArray,a.itemSize,a.normalized);
  if(a.type==='f16')(attr as T.BufferAttribute&{isFloat16BufferAttribute:boolean}).isFloat16BufferAttribute=true;
  g.setAttribute(name,attr);}
 if(c.index)g.setIndex(new T.BufferAttribute(c.index.array,1));
 if(c.drawRange)g.setDrawRange(c.drawRange.start,c.drawRange.count);
 if(c.groups)for(const gr of c.groups)g.addGroup(gr.start,gr.count,gr.materialIndex??0);
 const [cx,cy,cz,r]=c.sphere,b=c.box;
 g.boundingSphere=new T.Sphere(new T.Vector3(cx,cy,cz),r);
 g.boundingBox=new T.Box3(new T.Vector3(b[0],b[1],b[2]),new T.Vector3(b[3],b[4],b[5]));
 g.name='island-pack-'+c.key;
 animalsCut(g,c.box);/* ?animals=1: the still animals (animals/index.ts) */
 if(STRAY_CUT.length&&c.box)STRAY.n+=strayCut(g,c.box);return g;
}
/** SEO-REL-21 (AUDIT20-FIX 8 parity): the SAME cut on the device-built island (lib/town/world.ts merge: the fallback / ?prebuilt=0),
 *  so both paths draw identical chunks (tests/prebuilt-image.cjs). The bakes set `__fiBakeKeepStray` (scripts/bake-island.cjs,
 *  bake-island-data.cjs): the bake records the UNCUT chunk (bake ids unchanged) and chunkToGeometry cuts it at load, as here.
 *  The box is the merged geometry's sphere bounds (a superset of the bake's box: same triangles, a few more chunks scanned). */
export function strayCutMerged(g:T.BufferGeometry){if(!(globalThis as {__fiBakeKeepStray?:boolean}).__fiBakeKeepStray)animalsCut(g,g.boundingSphere);if(!STRAY_CUT.length||(globalThis as {__fiBakeKeepStray?:boolean}).__fiBakeKeepStray)return;
 const s=g.boundingSphere;if(!s)return;const {x,y,z}=s.center,r=s.radius;STRAY.n+=strayCut(g,[x-r,y-r,z-r,x+r,y+r,z+r]);}
