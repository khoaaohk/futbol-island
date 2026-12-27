// The one known difference between the island of the device build / the snapshot and the image-mode fallback (Dec 22 2026, measured with
// groundingStats.feet: 955 feet in both, 923 equal, these 32 of another size). CONTACT-1 seats feet on the drawn ground (elevationDrape.ts
// footOnDrawn, settleThings.ts); image mode takes its chunks from the pack and skips that step, so grounding.ts measures these planters, palms and
// one two-legged board as they stood before it: their soft contact shade is up to 0.3 m wider (the board's lies under both legs). Everybody with the
// snapshot has the device build's shades. Seating in the fallback too would cost a phone seconds for that. Nothing else may differ.
const FEET=[[109,-129],[108,-88.5],[210,-86],[187,-51],[226.5,-50],[226.5,-40],[60,-44],[60,-24],[113,-30],[63,-49],[75,34],[78,-29],[216,202],[-70,55],[516.83,-179.42],[531.8,-176.6],[585.74,-117.44],[577.92,-249.17],[661.99,-242.16],[593.53,-68.2],[555.43,-76.16],[524.96,-205.26],[604.01,-208.82],[531.17,-118.08],[625.97,-172.83],[646.17,-146.07],[-124,-45],[-124,-15],[-110.7,29.9],[-168.55,-192.86],[-148.08,-188.72],[-311.97,-123.82],[111,-46.8]/* Dec 23 2026: the arcade planter that reaches the paving since look-fixes-2; its shade is 4 cm off in image mode */];
const isShade=x=>x.startsWith('Mesh,island-grounding,'),counts=(l,referenced)=>{const s=l.filter(isShade).map(x=>x.split(',').slice(-3,-1).map(Number));return {tiles:s.length,vertices:referenced??s[0]?.[0],indices:s.reduce((a,b)=>a+b[1],0)};};
/** Object lists (tests/prebuilt-image.cjs `objList`) of a seated island and of image mode: '' when only those shades differ, else what is wrong. */
// Shared arrays have one vertex count for the entire mesh. For compact snapshots, snap-load
// supplies the number of vertices referenced across tiles for each side of the comparison.
exports.seatDifference=(seated,image,referenced)=>{const a=counts(seated,referenced?.seated),b=counts(image,referenced?.image);
 if(a.tiles!==b.tiles)return `shade tiles ${a.tiles} vs ${b.tiles}`;if(b.vertices-a.vertices!==24||b.indices-a.indices!==120)return `shades: ${b.vertices-a.vertices} vertices and ${b.indices-a.indices} indices more in image mode (known: 24 and 120)`;
 const rest=l=>l.filter(x=>!isShade(x)).sort(),ra=rest(seated),rb=rest(image);if(ra.length!==rb.length)return `${ra.length} vs ${rb.length} other objects`;const i=ra.findIndex((x,k)=>x!==rb[k]);return i<0?'':`other object: ${ra[i].slice(0,120)} vs ${rb[i].slice(0,120)}`;};
/** The feet themselves (groundingStats.feet of both): only the 33 above differ, each by a foot in the same place (the board: the leg against its middle). */
exports.feetDifference=(seated,image)=>{const key=f=>[f.kind,f.x,f.z,f.hw,f.hd,!!f.round,f.base??'',f.yaw??''].map(v=>typeof v==='number'?v.toFixed(3):v).join(),off=(l,m)=>{const n=new Map();for(const f of m)n.set(key(f),(n.get(key(f))??0)+1);return l.filter(f=>{const c=n.get(key(f))??0;if(c)n.set(key(f),c-1);return !c;});};
 if(seated.length!==image.length)return `${seated.length} vs ${image.length} feet`;const known=(f,r)=>FEET.some(([x,z])=>Math.hypot(f.x-x,f.z-z)<r);
 const a=off(seated,image),b=off(image,seated),bad=[...a.filter(f=>!known(f,.02)),...b.filter(f=>!known(f,f.kind==='post'?3.4:.15))];
 return bad.length||a.length>FEET.length?`${a.length} feet differ, new: ${bad.slice(0,4).map(f=>f.kind+' '+f.x.toFixed(2)+','+f.z.toFixed(2)).join(' | ')}`:'';};
