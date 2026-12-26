// A railway bridge is no shore (Dec 26 2026). Run: node tests/shore-bridge.cjs
// The island's top-down raster sees the bridge decks as land 1.5 m over the water. The clean-up (islandShore.ts clearTrainLine) takes them out again, but it asked "is this land?" with the bridge decks among the
// land, so it left out exactly the cells it was made for: a beach with wet sand, foam and a hard straight rim lay on the open water under every bridge (owner's fault list: 376, 240).
const assert=require('node:assert/strict'),{createLoader}=require('./summit-harness.cjs');
globalThis.window={location:{search:'?look=comic',hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
const load=createLoader();globalThis.__fiStadium2Land=load('lib/town/stadium2Land.ts');
const S=load('lib/graphics/islandShore.ts'),L=load('lib/town/trainLayout.ts'),{TRACK}=load('lib/town/trainTrack.ts'),{TrackKind}=load('lib/town/trainTrack.ts'),{deckContains}=load('lib/town/landableDecks.ts'),{onFixedLand}=load('lib/town/landmass.ts');
const {MIN_X,MIN_Z,NX,NZ}=S.SHORE_GRID,n=NX*NZ,planes=new Uint8Array(n*4),decks=L.trestleDecks(),plan=L.trainLayout();
let deck=0;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=MIN_X+i+.5,z=MIN_Z+j+.5;if(!decks.some(d=>deckContains(d,x,z)))continue;deck++;const p=(NZ-1-j)*NX+i;planes[p]=255;planes[3*n+p]=255;}
assert(deck>600,'the raster holds the decks: '+deck);
const lift=S.shoreLiftSync(planes),foot=new Set();for(let k=0;k<plan.columns.length;k+=2)foot.add(Math.floor(plan.columns[k+1]-MIN_Z)*NX+Math.floor(plan.columns[k]-MIN_X));
const kinds=plan.profile.kind;let sea=0,left=[];for(let i=0;i<TRACK.n;i++){if(kinds[i]!==TrackKind.Sea)continue;sea++;for(const v of [-2,-1,0,1,2]){const x=TRACK.x[i]+TRACK.tz[i]*v,z=TRACK.z[i]-TRACK.tx[i]*v,c=Math.floor(z-MIN_Z)*NX+Math.floor(x-MIN_X);if(onFixedLand(x,z)||foot.has(c))continue;if(lift[c]>-.4)left.push([x|0,z|0]);}}
assert(sea>100,'rows over the sea: '+sea);assert.equal(left.length,0,`${left.length} places under the bridges still count as land, the first at ${left[0]}`);
let feet=0;for(const c of foot)if(lift[c]>0)feet++;assert(feet>20,'each pier keeps its ring of foam: '+feet);
console.log(`shore-bridge: ok (${sea} rows over the sea are water, ${feet} pier feet)`);process.exit(0);
