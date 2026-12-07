const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const base=process.cwd(),T=require('three'),ts=require('typescript');
(async()=>{
 const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
 const cache=new Map(),gradient={addColorStop(){}};const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
 function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,console,Math,performance,Float32Array,window:{matchMedia:()=>({matches:false})},document:{createElement:()=>({getContext:()=>ctx})},require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):id.startsWith('.')?load(path.resolve(path.dirname(file),id+'.ts')):require(id)});return m.exports;}
 const world=load(base+'/lib/town/world.ts').buildTown(new T.Scene()),{stepPlayer}=load(base+'/lib/town/simulation.ts');
 const lights=world.assets.filter(a=>a.kind==='field-light');assert.equal(lights.length,22);// 20 venue / rooftop masts + the 2 Summit Isle masts (summitIsleWorld.ts, added 2026-10-13 in cbea093dc; 0.4 m poles on terrain, not .75 pedestals)
 for(const light of lights){const summit=light.w===.4,roof=!summit&&light.baseY>1,list=roof?world.roofObstacles:world.obstacles,size=summit?.4:.75,body=list.find(o=>o.x===light.x&&o.z===light.z&&o.w===size&&o.d===size);assert(body,'collision matches visible pedestal');if(roof){assert(body.floor===light.baseY&&body.top>body.floor+7);assert(!world.obstacles.some(o=>o===body),'no rooftop pole in ground grid');}
  for(const mode of ['walk','bike','moped'])for(const axis of ['x','z'])for(const sign of [-1,1]){const p={x:light.x,z:light.z},v={x:0,z:0};p[axis]-=sign*3;const input={x:axis==='x'?sign:0,z:axis==='z'?sign:0,sprint:true};const rad=mode==='walk'?.32:.8,hb=size/2;let slid=false;for(let i=0;i<120;i++){stepPlayer(p,v,input,1/30,[body],mode);
   // never inside the pole's footprint (+ the body radius): distance from the point to the box
   assert(Math.hypot(Math.max(Math.abs(p.x-light.x)-hb,0),Math.max(Math.abs(p.z-light.z)-hb,0))>=rad-.06,'cannot enter the pole '+mode);if((p[axis]-light[axis])*sign>0)slid=true;}
   // A ride head-on slides ROUND a collider (since 2026-10-13, 'still stuck', simulation.ts slideRound) so it may end past it, never through it.
   // A walker too since PLAY-SNAGS2 (Dec 7 2026): a pole this small (SMALL_BOX) is slid round dead-on; it ends beside or past it, never inside (asserted above).
   }
 }
 world.dispose();console.log('PASS all 22 field lights: 240 walking/bike/moped approaches, rooftop height separation');
})().catch(e=>{console.error(e);process.exit(1)});
