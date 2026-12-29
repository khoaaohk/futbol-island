/**
 * Y5 (owner shot 199, Dec 15 2026), lag_stadium2 only: the Beach Kitchen square vs the Island Line through it. Its 33 m paving
 * (world.ts beachKitchenSquare: columns of BK_ROWS + 2 vertices, path colour fading to the sand) ran under the track (the deck is
 * 6.6 m). Outside the 'beach-kitchen-square' deck's column the paving now stops BK_RAIL_GAP north of the track bed (XING_FOOT 2 m off
 * the line's centre; negative: tucked under the ballast's toe, so no grass sliver shows): its rows fold onto that line (same triangles,
 * the folded ones have no area). In the column it runs on over the deck to the sand, its sides feathering to the sand's colour south of
 * the line over BK_FEATHER m. The default world keeps the old square (changing it changes the DEFAULT bake: owner's OK needed).
 *
 * RC-49 (first-load JS at its cap): Y5 did this inline in world.ts (first-load); it now rewrites the built square in the lazy bowl
 * chunk (mount.ts s2Begin().cut, which runs after the square is built and before the town is batched / baked): +0 first-load bytes.
 */
import * as T from 'three';
import {TRAIN_CROSSINGS,trackAt,trackNearest} from '../trainTrack';
import {SAND_COLOR} from '../../graphics/groundTint';
import {groundPaint} from '../groundPaint';

export const BK_RAIL_GAP=-.1,BK_FEATHER=1.2;
/** world.ts beachKitchenSquare: the fade rows after the north edge + the paved line (a column holds BK_ROWS + 2 vertices). */
const BK_ROWS=8,PATH_C=groundPaint('#eddfbb');

/** Folds / re-tints the built square in place (no-op when it is missing or has another layout). Returns the columns changed. */
export function s2BkSquareCut(town:T.Object3D):number{
 const m=town.getObjectByName('beach-kitchen-square') as T.Mesh|undefined,c=TRAIN_CROSSINGS.find(q=>q.id==='beach-kitchen-square');if(!m||!m.isMesh||!c)return 0;
 const g=m.geometry,P=g.attributes.position as T.BufferAttribute,C=g.attributes.color as T.BufferAttribute,per=BK_ROWS+2;if(!P||!C||P.count%per)return 0;
 if(!P.array.length)return 0;/* Dec 28 2026: on the ready-made island the shape's numbers were let go before this runs (propReactions.ts); the cut square lies in the packs */
 const d=trackAt(c.s),half=c.width/2,lineZ=(x:number)=>{const t=trackNearest(x,d.z+(x-d.x)*d.tz/(d.tx||1));return t?trackAt(t.s).z:d.z;};
 const pathC=new T.Color(PATH_C),sandC=new T.Color(SAND_COLOR),col=new T.Color(),cx=m.position.x,cz=m.position.z,dy=P.getY(per-1)/* the fade's last row is all sand: (BK_SQUARE.sandY - y) x 1 (no import of beachKitchenSquare.ts here: it kept that module out of the first-load world chunk's concatenation, +B gzip) */;let changed=0;
 for(let n=0;n<P.count/per;n++){const x=P.getX(n*per)+cx,lz=lineZ(x),u=Math.abs((x-d.x)*d.tx+(lz-d.z)*d.tz),side=Math.max(0,Math.min(1,(u-half+BK_FEATHER)/BK_FEATHER));if(side<=0)continue;changed++;
  const z0=lz-2-BK_RAIL_GAP;
  for(let r=0;r<per;r++){const i=n*per+r;let z=P.getZ(i)+cz;if(side>=1)z=Math.min(z,z0);
   const k=r<2?0:(r-1)/BK_ROWS,s=Math.max(k*k*(3-2*k),z>lz?Math.min(1,side*1.15):0);col.copy(pathC).lerp(sandC,s);
   P.setXYZ(i,P.getX(i),dy*s,z-cz);C.setXYZ(i,col.r,col.g,col.b);}}
 if(changed){P.needsUpdate=true;C.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();}
 return changed;}
