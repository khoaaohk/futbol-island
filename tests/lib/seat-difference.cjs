// The one known difference between the island of the device build / the snapshot and the image-mode fallback (Dec 22 2026, measured with
// groundingStats.feet: 955 feet in both, 923 equal, these 32 of another size). CONTACT-1 seats feet on the drawn ground (elevationDrape.ts
// footOnDrawn, settleThings.ts); image mode takes its chunks from the pack and skips that step, so grounding.ts measures these planters, palms and
// one two-legged board as they stood before it: their soft contact shade is up to 0.3 m wider (the board's lies under both legs). Everybody with the
// snapshot has the device build's shades. Seating in the fallback too would cost a phone seconds for that. Nothing else may differ.
// Dec 30 2026: measured again after release-9: 1,038 of 1,044 feet are equal, five of the new palms differ by up to 7 cm; of the 33 spots of Dec 22 only the board is left.
const FEET=[[-110.7,29.9],[663.11,-185.73],[594.09,-126.94],[659.9,-96.09],[589.09,-107.48],[530.5,-94.07]];
const isShade=x=>x.startsWith('Mesh,island-grounding,'),counts=(l,referenced)=>{const s=l.filter(isShade).map(x=>x.split(',').slice(-3,-1).map(Number));return {tiles:s.length,vertices:referenced??s[0]?.[0],indices:s.reduce((a,b)=>a+b[1],0)};};
/** Object lists (tests/prebuilt-image.cjs `objList`) of a seated island and of image mode: '' when only those shades differ, else what is wrong. */
// Shared arrays have one vertex count for the entire mesh. For compact snapshots, snap-load
// supplies the number of vertices referenced across tiles for each side of the comparison.
exports.seatDifference=(seated,image,referenced)=>{const a=counts(seated,referenced?.seated),b=counts(image,referenced?.image);
 if(a.tiles!==b.tiles)return `shade tiles ${a.tiles} vs ${b.tiles}`;if(b.vertices-a.vertices!==24||b.indices-a.indices!==120)return `shades: ${b.vertices-a.vertices} vertices and ${b.indices-a.indices} indices more in image mode (known: 24 and 120)`;
 const rest=l=>l.filter(x=>!isShade(x)).sort(),ra=rest(seated),rb=rest(image);if(ra.length!==rb.length)return `${ra.length} vs ${rb.length} other objects`;const i=ra.findIndex((x,k)=>x!==rb[k]);return i<0?'':`other object: ${ra[i].slice(0,120)} vs ${rb[i].slice(0,120)}`;};
/** The feet themselves (groundingStats.feet of both): only the ones above differ, each by a foot in the same place (the board: the leg against its middle). */
exports.feetDifference=(seated,image)=>{const key=f=>[f.kind,f.x,f.z,f.hw,f.hd,!!f.round,f.base??'',f.yaw??''].map(v=>typeof v==='number'?v.toFixed(3):v).join(),off=(l,m)=>{const n=new Map();for(const f of m)n.set(key(f),(n.get(key(f))??0)+1);return l.filter(f=>{const c=n.get(key(f))??0;if(c)n.set(key(f),c-1);return !c;});};
 if(seated.length!==image.length)return `${seated.length} vs ${image.length} feet`;const known=(f,r)=>FEET.some(([x,z])=>Math.hypot(f.x-x,f.z-z)<r);
 const a=off(seated,image),b=off(image,seated),bad=[...a.filter(f=>!known(f,.02)),...b.filter(f=>!known(f,f.kind==='post'?3.4:.15))];
 return bad.length||a.length>FEET.length?`${a.length} feet differ, new: ${bad.slice(0,4).map(f=>f.kind+' '+f.x.toFixed(2)+','+f.z.toFixed(2)).join(' | ')}`:'';};
