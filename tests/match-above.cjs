// What the surface shows is what stands below (?shore=1, ?cove=1, ?seamatch=1; Dec 31 2026), headless:
//  1. the lists made by scripts/bake-cove-reef.cjs are the ones its rule gives today (a stale list lost 52 corals once);
//  2. no plant stands in the open water of the strait (owner, Dec 31 2026: "there are trees in the water"): the mangroves above it keep to the cay's shore;
//  3. on the west coast something grows or a patch is painted under nearly every patch one sees from above.
// usage: FI_ISLAND=<packed island> node tests/match-above.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),{coveReef,westReef,moreReef}=require('../scripts/bake-cove-reef.cjs');
const cove=coveReef(),west=westReef(),{load}=west.S,name=l=>JSON.stringify([...l]);
assert.equal(name(load('lib/under/coveReef.ts').COVE_REEF),name(cove.rows.flat()),'node scripts/bake-cove-reef.cjs');
const W=load('lib/under/westReef.ts');assert.equal(name(W.WEST_REEF),name(west.rows.flat()),'node scripts/bake-cove-reef.cjs west');assert.equal(name(W.WEST_TURF),name(west.turf.flat()),'node scripts/bake-cove-reef.cjs west');
const more=[...load('lib/town/shoreHills/moreReef.data.ts').MORE,...load('lib/town/shoreWest/moreReef.data.ts').MORE],now=moreReef().flat(),rows=l=>{const o=[];for(let i=0;i<l.length;i+=7)o.push(l.slice(i,i+7).join());return o.sort();};
assert.deepEqual(rows(more),rows(now),'node scripts/bake-cove-reef.cjs more');

const {TREES}=load('lib/under/habitats.ts'),{CAY_MANGROVES}=load('lib/town/covePlants.ts'),{distanceToCayShore}=load('lib/town/coralCay.ts');
for(const [,x,z] of CAY_MANGROVES)assert(distanceToCayShore(x,z)<4,'a mangrove in open water at '+x+','+z+': '+distanceToCayShore(x,z).toFixed(1)+' m from the shore');

// 3. the finished pieces
const Ti=load('lib/under/tile.ts'),R=load('lib/under/seaRegions.ts'),K=load('lib/under/kinds.ts').KINDS,GROWN=new Set(['heap','bouquet','stag','table','tubes','fan','brain','lettuce','anemone','grass','turf','buds','kelp']);let seen=0,bare=0;
const read=new Map(),of=(i,j)=>{const k=i+'_'+j;if(!read.has(k)){const f=path.join(root,'public/under/west',k+'.bin');let l=null;if(fs.existsSync(f)){const b=fs.readFileSync(f),p=Ti.decodePiece(i,j,b.buffer.slice(b.byteOffset,b.byteOffset+b.length));l=[];for(let q=0;q<p.count;q++){const o=q*Ti.THING,d=K[p.things.getUint8(o)];if(d&&GROWN.has(d.id))l.push([p.x0+p.things.getUint16(o+4,true)/65535*R.PIECE,p.z0+p.things.getUint16(o+6,true)/65535*R.PIECE]);}}read.set(k,l);}return read.get(k);};
for(let i=0;i<W.WEST_TURF.length;i+=6){const x=W.WEST_TURF[i]/10,z=W.WEST_TURF[i+1]/10,q=R.pieceOf(x,z),l=of(q.i,q.j);if(!l)continue;seen++;if(!l.some(t=>Math.hypot(t[0]-x,t[1]-z)<Math.max(5,W.WEST_TURF[i+2]/10)))bare++;}
assert(seen>80,'patches looked at: '+seen);assert(bare<=seen*.12,bare+' of '+seen+' patches have nothing below');
console.log('ALL OK: '+cove.rows.length+' corals in the cove, '+west.rows.length+' in the west, '+more.length/7+' patches more, '+TREES.length+' trunks under water, '+bare+' of '+seen+' west patches bare');
