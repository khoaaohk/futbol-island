// stadium-S1b (Dec 10 2026, INTEGRATION-CHECKLIST row Z1): ONE switched stadium origin (westParkLayout.ts STADIUM / STADIUM_GATE /
// STADIUM_ARRIVAL / inStadiumFootprint, read once at load behind stadium2On()).
//  1. IMPORTER PIN: every module that imports one of those names (from westParkLayout or the westPark re-export) is listed below with
//     how it follows the switch; a NEW importer fails this test until it is added here (and its switch-on behaviour decided).
//  2. OFF (no flag): the numbers are today's, byte for byte.
//  3. ON (stadium2Land.forceStadium2(true) before any island module): the venue, arrival, seats, screen, heat area, explore tick,
//     stadium-area NPC parking, pocket bridges, hunt balls and shops follow the rulings.
// usage: node tests/stadium2-origin.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..');
const NAMES=['STADIUM','STADIUM_GATE','STADIUM_ARRIVAL','inStadiumFootprint'];
// importer -> how it follows the switch (S = reads the switched value; O = keeps the old park frame on purpose; F = fixed by S1b code)
const IMPORTERS={
 'app/admin/IslandHeatmap.tsx':'S (admin heatmap draws the bowl where it is)',
 'components/IslandMapComic.tsx':'S (map bowl + gate); apron stays the park frame',
 'components/IslandOverview.tsx':'S (map bowl, arrival pin)',
 'components/Town.tsx':'S (arrival yaw, F8 prepare centre)',
 'lib/analytics/islandPlaces.ts':'S (stadium place = new footprint)',
 'lib/audio/stadiumSound.ts':'S (bowl distance, chant sides)',
 'lib/graphics/groundTint.ts':'F (plaza tint on STADIUM_OLD; pitch tint switched)',
 'lib/graphics/stadiumMedia.ts':'S (camera heads / viewing extras)',
 'lib/town/exploreZones.ts':'S (Visit the stadium tick)',
 'lib/town/fieldLighting.ts':'S (floodlight pool on the new pitch)',
 'lib/town/mapLayout.ts':'F (pin = S2 arrival; WEST BEACH / PLAZA labels on STADIUM_OLD.z)',
 'lib/town/stadium2/cast.ts':'F (lazy: parks the cast for the new bowl at mount)',
 'lib/town/stadium2/flight.ts':'F (lazy: new-bowl flight solids, lift envelope, roof ceiling)',
 'lib/town/stadiumBalls.ts':'F (13 balls hidden with the switch, ids/state kept)',
 'lib/town/stadiumComic.ts':'S (bowl dress: built then removed with the old stands)',
 'lib/town/stadiumCrowd.ts':'S (crowd on the switched seat table, F7 view gate)',
 'lib/town/stadiumFeed.ts':'S (screen feed)',
 'lib/town/stadiumFlight.ts':'F (new-bowl solids, lift envelope, roof ceiling)',
 'lib/town/stadiumLag.ts':'S (heat / pixel area)',
 'lib/town/stadiumLights.ts':'S (built then removed with the switch: masts / lamps)',
 'lib/town/stadiumMood.ts':'S',
 'lib/town/stadiumNight.ts':'S',
 'lib/town/stadiumNpcs.ts':'F (cast off the walkable ground parked on the forecourt)',
 'lib/town/stadiumOrchard.ts':'S (switched footprint keeps the two clusters off the new pitch)',
 'lib/town/stadiumScreen.ts':'S (screen hung from the south roof)',
 'lib/town/stadiumScreenFrame.ts':'S',
 'lib/town/stadiumSeats.ts':'F (14-row lower deck seat table, screen)',
 'lib/town/stadiumShops.ts':'F (machines on the forecourt south edge)',
 'lib/town/stadiumSit.ts':'S (crowd + screen + feed; Sit stays off with the switch)',
 'lib/town/stadiumWorld.ts':'F (pitch-level pieces kept at the new centre; stands removed)',
 'lib/town/trainPassengers.ts':'S (fans wave near the new bowl)',
 'lib/town/venues.ts':'S (STADIUM_VENUE on the new pitch: the live match)',
 'lib/town/westPark.ts':'F (apron: only its east half with the switch; trees off the new footprint)',
 'lib/town/world.ts':'S (stadium batch cell)',
};
// 1. importer pin
const files=[];(function walk(d){for(const e of fs.readdirSync(path.join(base,d),{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory()){if(!/node_modules|^\.|\.next/.test(e.name))walk(p);}else if(/\.(ts|tsx)$/.test(e.name))files.push(p);}})('lib');
for(const d of ['components','app'])(function walk(d){for(const e of fs.readdirSync(path.join(base,d),{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(/\.(ts|tsx)$/.test(e.name))files.push(p);}})(d);
const found=[];
for(const f of files){if(/westParkLayout\.ts$/.test(f))continue;const src=fs.readFileSync(path.join(base,f),'utf8');
 for(const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'([^']*)'/g)){if(!/westParkLayout'?$|\/westPark$/.test(m[2]))continue;
  const names=m[1].split(',').map(s=>s.trim().split(/\s+as\s+/)[0]);if(names.some(n=>NAMES.includes(n))){found.push(f.split(path.sep).join('/'));break;}}}
const listed=Object.keys(IMPORTERS);
const extra=found.filter(f=>!listed.includes(f)),gone=listed.filter(f=>!found.includes(f));
assert.deepEqual(extra,[],'new STADIUM importer(s) not handled for lag_stadium2: '+extra.join(', '));
assert.deepEqual(gone,[],'listed importer(s) no longer import STADIUM (update the list): '+gone.join(', '));
// 2 + 3: OFF then ON, each in a fresh module graph
function graph(on){const cache=new Map();let LAND=null;
 function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
   require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
  return m.exports;}
 const Land=load(path.join(base,'lib/town/stadium2Land'));if(on)LAND=Land;/* stadium-join: the land numbers handed over, as gameLoader does */
 return {Land,load:f=>load(path.join(base,'lib/town',f))};}
let n=0;const ok=(c,m)=>{assert.ok(c,m);n++;};
{const {load}=graph(false),W=load('westParkLayout'),V=load('venues'),Q=load('stadiumSeats'),LG=load('stadiumLag'),PB=load('pocketBridges'),B=load('stadiumBalls'),SH=load('stadiumShops');
 ok(W.STADIUM2===false&&JSON.stringify(W.STADIUM)==='{"x":-205,"z":-30,"bowlW":124,"bowlL":164,"pitchW":63,"pitchL":100}','OFF: STADIUM today');
 ok(JSON.stringify(W.STADIUM_GATE)==='{"x":-143,"z":-30,"halfWidth":7}'&&W.STADIUM_ARRIVAL.x===-135&&W.STADIUM_ARRIVAL.z===-30,'OFF: gate + arrival today');
 ok(V.STADIUM_VENUE.x===-205&&V.STADIUM_VENUE.z===-30&&Q.ROWS===10&&Q.ROW_DEPTH===1.3&&Q.SCREEN.y>16&&Q.SCREEN.y<17,'OFF: venue, rows, screen today');
 ok(LG.inBowl(-205,-30)&&B.STADIUM_BALL_SPOTS[0].wall&&SH.STADIUM_SHOP_X===-205,'OFF: heat area, balls, shops today');
 ok(PB.pocketBridgesNow()===null||PB.pocketBridgesNow().length===522,'OFF: every pocket bridge');}/* GROUND-FIX (Dec 22 2026): 383 -> 524 (522 since bug round B, Dec 23: one tree and its two bridges gone), generated again for the corrected boxes (gen-pocket-bridges.cjs; checked by obstacle-pockets.cjs) */
{const {Land,load}=graph(true),W=load('westParkLayout'),V=load('venues'),Q=load('stadiumSeats'),LG=load('stadiumLag'),EZ=load('exploreZones'),B=load('stadiumBalls'),SH=load('stadiumShops'),N=load('stadiumNpcs'),PB=load('pocketBridges'),CA=load('stadium2/cast');CA.parkStadium2Cast();
 ok(W.STADIUM2===true&&W.STADIUM.x===Land.S2_STADIUM.x&&W.STADIUM.z===Land.S2_STADIUM.z&&W.STADIUM.bowlW===165&&W.STADIUM.bowlL===205,'ON: STADIUM = contract centre / bowl');
 ok(W.STADIUM_GATE.x===-205&&W.STADIUM_GATE.z===-53.5&&W.STADIUM_ARRIVAL.x===Land.S2_ARRIVAL.x&&W.STADIUM_ARRIVAL.z===Land.S2_ARRIVAL.z,'ON: gate = Main Entrance, arrival = S2_ARRIVAL');
 ok(W.BOWL_RING.x===-205&&W.STADIUM_PLAZA.minZ===-75.5&&W.STADIUM_PLAZA.maxZ===-31.5&&W.BOWL_APRON.z===-53.5&&W.PLAZA_ROAD.minZ===-64.5,'ON: the plaza + apron sit on the entrance axis (stadium-plaza), the old ring stays');
 ok(V.STADIUM_VENUE.x===-287.5&&V.STADIUM_VENUE.z===-53.5&&V.STADIUM_VENUE.width===63&&V.STADIUM_VENUE.length===100,'ON: the live match is on the new pitch');
 ok(Q.ROWS===14&&Q.ROW_DEPTH===1&&Q.STANDS.find(s=>s.id==='west').gap[1]===5,'ON: the seat table is the new lower deck (West Gate gap)');
 ok(LG.inBowl(-287.5,-53.5)&&LG.inBowl(-370,-53.5)&&!LG.inBowl(-60,-30),'ON: heat area at the new pitch + West Gate, not in town');
 ok(EZ&&W.inStadiumFootprint(-300,-53.5,-4)&&!W.inStadiumFootprint(-160,-53.5,-4),'ON: explore tick at the far side of the pitch, not on the forecourt');
 ok(B.STADIUM_BALL_IDS.length===13&&B.STADIUM_BALL_SPOTS.every(s=>s.loose&&!s.wall&&s.x<-140),'ON: the 13 hunt balls moved to the new stadium world (ids kept; release-ballhunt, tests/stadium2-hunt.cjs)');
 const sx=SH.stadiumVendingSpot();ok(sx.z>-136&&sx.z<-135&&sx.x>-281&&sx.x<-269,'ON: vending in the north ring\'s machines bay (stadium-concourse) ('+sx.x+','+sx.z+')');
 ok(CA.S2_NPC_PARKED.length>0&&CA.S2_NPC_PARKED.includes('stadium-guide-beatrix')&&CA.S2_NPC_PARKED.length<=CA.S2_NPC_PARK.length,'ON: '+CA.S2_NPC_PARKED.length+' cast parked on '+CA.S2_NPC_PARK.length+' forecourt spots');
 for(const [id,r] of Object.entries(N.STADIUM_NPC_ROUTES))for(const p of r)ok(CA.s2NpcGroundOk(p.x,p.z)||/^stadium-greeter-/.test(id)&&(fc=>p.x>-205+1&&p.x<fc.minX&&p.z>-53.5-12&&p.z<-53.5+12)(load('stadium2/layout').s2Forecourt())/* merge-b: stadium-entrances2's greeters stand beside the Main frame on its apron (between the east wall x -205 and the forecourt), +-12 m of the Main axis */||CA.S2_NPC_RING.includes(id)/* stadium-concourse: in the ground ring (tests/stadium2-concourse.cjs checks the spots) */,'ON: route '+id+' on walkable ground');
 const rows=PB.pocketBridgesNow(),S2L=load('stadium2/layout');ok(rows===null||rows.length>0&&typeof S2L.s2Bridges==='function'&&!/layout\.s2Bridges\(B\)/.test(fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8')),'ON: the switch-on rows (pocketBridges.s2.data.ts, regenerated from the joined world: stadium-join), no old-bowl filter at the bridge step');}
console.log('stadium2-origin: '+n+' ok ('+found.length+' importers pinned)');
