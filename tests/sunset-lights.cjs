// Lights are a night thing (owner Dec 9 2026: "for the sunset mode, we should not show the lights to save on rendering this and
// heat"; lib/graphics/sunsetLights.ts).   usage: node tests/sunset-lights.cjs
// 1. Pure rule: Sunset follows Day for the artificial lights; `&sunsetlights=1` restores the old dusk state; Day / Night untouched.
// 2. The comic island (?look=comic) at each time of day: every light effect world.updateTrafficSignals drives is 0 / hidden at
//    Sunset and on at Night: ground glow pools (comic-glow-spots), lantern pools + halos, lamp pools, the dusk emission of bulbs /
//    lamp glass / shop windows (COMIC_DUSK), the lantern dusk share (LANTERN_DUSK), window glow, lamp lenses, sign glow, the arcade
//    neon's halo. With `&sunsetlights=1` Sunset shows the old dusk lights again.
// 3. Source pins: the train's carriage lights (trainRunning litFactor) and the car lamps (streetTraffic setTimeOfDay) follow it.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const run=async(search)=>{const {L,world,scene}=await loadIslandWorld(base,{search});
  const SL=L('lib/graphics/sunsetLights.ts'),MG=L('lib/graphics/machineNightGlow.ts');
  const g=n=>scene.getObjectByName(n);
  const read=()=>{const mats=new Set();scene.traverse(o=>{if(o.material&&!Array.isArray(o.material))mats.add(o.material);});
   const windowGlow=Math.max(0,...[...mats].filter(m=>m.vertexColors&&m.emissive&&/^(ffd294|ffc176)$/.test(m.emissive.getHexString())).map(m=>m.emissiveIntensity));
   const shown=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true;};
   const spots=g('comic-glow-spots'),lanterns=g('night-lantern-pools'),pools=g('night-light-pools');
   return {spots:!!spots&&spots.children.length>0&&shown(spots),lanterns:!!lanterns&&shown(lanterns),pools:!!pools&&shown(pools),comicDusk:MG.COMIC_DUSK.value,lanternDusk:MG.LANTERN_DUSK.value,windowGlow};};
  const out={};for(const t of ['day','sunset','night','sunset']){world.updateTrafficSignals(t);out[t]=read();}
  return {SL,out,spotCount:g('comic-glow-spots')?.children.length??0};};
 const a=await run('?look=comic');
 // 1. pure rule
 const {duskLightsFor,lightModeFor}=a.SL;
 assert.equal(lightModeFor('sunset',false),'day');assert.equal(lightModeFor('sunset',true),'sunset');
 for(const m of ['day','night'])for(const e of [false,true]){assert.equal(lightModeFor(m,e),m);assert.equal(duskLightsFor(m,e),false);}
 assert.equal(duskLightsFor('sunset',false),false);assert.equal(duskLightsFor('sunset',true),true);
 assert.equal(a.SL.sunsetLightsOn(),false,'default: the switch is off');
 // 2. the comic island
 assert.ok(a.spotCount>0,'the comic island has ground glow spots');
 const off={spots:false,lanterns:false,pools:false,comicDusk:0,lanternDusk:0,windowGlow:0};
 assert.deepEqual(a.out.sunset,off,'Sunset: every light effect 0 / hidden');
 assert.deepEqual(a.out.day,off,'Day: every light effect 0 / hidden');
 assert.deepEqual(a.out.sunset,a.out.day,'Sunset lights = Day lights');
 const n=a.out.night;assert.ok(n.spots&&n.lanterns&&n.pools,'Night: pools, lanterns and glow spots shown');assert.ok(n.windowGlow>1,'Night: windows lit');
 assert.equal(n.comicDusk,0);assert.equal(n.lanternDusk,0);// at night the glow runs on the night factor (STADIUM_NIGHT), not the dusk shares
 const b=await run('?look=comic&sunsetlights=1');
 assert.equal(b.SL.sunsetLightsOn(),true);
 assert.deepEqual(b.out.sunset,{spots:true,lanterns:true,pools:false,comicDusk:.9,lanternDusk:b.out.sunset.lanternDusk,windowGlow:.26},'escape: the old dusk lights');
 assert.ok(b.out.sunset.lanternDusk>0,'escape: lanterns lit at dusk');
 assert.deepEqual(b.out.night,a.out.night,'Night identical with or without the switch');assert.deepEqual(b.out.day,a.out.day,'Day identical');
 // 3. source pins
 const tr=fs.readFileSync(path.join(base,'lib/town/trainRunning.ts'),'utf8'),st=fs.readFileSync(path.join(base,'lib/graphics/streetTraffic.ts'),'utf8'),w=fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8');
 assert.ok(/return duskOn&&sunsetLightsOn\(\)\?Math\.max\(night,DUSK_LIT\):night;/.test(tr),'train carriage lights: dusk share only with the switch');
 assert.ok(/function setTimeOfDay\(mode0:string\)\{const mode=lightMode\(mode0\);/.test(st),'car lamps follow lightMode');
 assert.ok(/dusk=duskLights\(mode\)/.test(w)&&/arcadeNeonMode=lightMode\(mode\)/.test(w),'world lights follow the rule');
 console.log('sunset-lights ok: Sunset lights = Day (0 / hidden), Night on, escape restores; spots',a.spotCount);
})().catch(e=>{console.error(e);process.exit(1);});
