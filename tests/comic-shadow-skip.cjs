// Comic look, water-heavy places: shadow map every 2nd frame (Nov 28 2026, owner "go with the beach savings"; lib/graphics/shadowSkip.ts).
// Pins: the place rule, the switch, the fast-mover / match / lesson exceptions, the heat cadence, the Town wiring, and that the shadow
// wrappers do no work on a frame that reuses the map. Run: node tests/comic-shadow-skip.cjs
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const store=new Map(),localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};let heatTier=null;
const load=(path,search,extra={})=>{const m={exports:{}};const window=search===null?undefined:{location:{search},matchMedia:()=>({matches:true})};
 vm.runInNewContext(ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,Math,URLSearchParams,window,process,localStorage,...extra,
  require:n=>n==='./comicLook'?load('lib/graphics/comicLook.ts',search):n==='./lookFlag'?load('lib/graphics/lookFlag.ts',search):n==='./heatTier'?(heatTier=heatTier||load('lib/graphics/heatTier.ts',null)):n==='three'?require('three'):n==='../lagSwitches'?{lagOn:()=>false}/* stadium lag switches (islandHeat stadres / stadheat): off here, tests/stadium-lag.cjs covers them */:n==='../town/stadiumLag'?{stadiumResLimit:()=>Infinity}:n==='./nightLight'?{nightLightOn:()=>false,NIGHT_UNIFORMS:{}}:{}});
 return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const loadSkip=search=>load('lib/graphics/shadowSkip.ts',search);
const still={phone:true,x:705.5,z:-82.8,blocked:false,speed:0,turn:0,ball:0,trainNear:false};

ok('1. switch: comic only; &shadowskip=0 off, =1 forced, none = the place rule',()=>{
 assert.equal(loadSkip('').shadowSkipMode(),'off','shipped look: never');
 assert.equal(loadSkip('?shadowskip=1').shadowSkipMode(),'off','the flag alone does nothing without the comic look');
 assert.equal(loadSkip('?look=comic').shadowSkipMode(),'auto');
 assert.equal(loadSkip('?look=comic&shadowskip=0').shadowSkipMode(),'off');
 assert.equal(loadSkip('?look=comic&shadowskip=1').shadowSkipMode(),'force');
 assert.equal(loadSkip(null).shadowSkipMode(),'off','no window (server render)');});

ok('2. places: the measured water-heavy spots are in, town / park / plaza are out; phones only by default',()=>{
 const S=loadSkip('?look=comic');
 for(const [x,z,id] of [[705.5,-82.8,'nutmeg-cove'],[701.5,-83.5,'nutmeg-cove'],[12,-214,'kick-about-sands'],[26,-221,'kick-about-sands'],[-14,-219,'kick-about-sands'],[335.5,68,'east-jetty'],[616,101,'summit-nw']])
  assert.equal(S.inShadowSkipPlace(x,z),id,`${x},${z}`);
 for(const [x,z] of [[70,6],[112,-74],[11,-58],[-112,80],[-178,108],[214,202],[-56,-30]])assert.equal(S.inShadowSkipPlace(x,z),null,`${x},${z} is not water-heavy`);
 assert.equal(S.shadowSkipWanted('auto',still),true);
 assert.equal(S.shadowSkipWanted('auto',{...still,phone:false}),false,'desktop: off by default');
 assert.equal(S.shadowSkipWanted('force',{...still,phone:false,x:70,z:6}),true,'forced: everywhere, desktop too');
 assert.equal(S.shadowSkipWanted('auto',{...still,x:70,z:6}),false);
 assert.equal(S.shadowSkipWanted('off',still),false);});

ok('3. every frame while something the eye follows moves fast, and in lessons / joined matches',()=>{
 const S=loadSkip('?look=comic'),L=S.SHADOW_SKIP_LIMITS;
 assert(L.speed<3.7,'walking at full pace (travelModes walk 3.7 m/s) refreshes every frame');assert(L.speed>=1.5,'a slow stroll may skip');
 for(const mode of ['auto','force']){
  assert.equal(S.shadowSkipWanted(mode,{...still,blocked:true}),false,`${mode}: lesson / live match`);
  assert.equal(S.shadowSkipWanted(mode,{...still,speed:3.7}),false,`${mode}: walking`);
  assert.equal(S.shadowSkipWanted(mode,{...still,speed:34}),false,`${mode}: flying`);
  assert.equal(S.shadowSkipWanted(mode,{...still,turn:.05}),false,`${mode}: camera pan`);
  assert.equal(S.shadowSkipWanted(mode,{...still,ball:12}),false,`${mode}: a kicked ball`);
  assert.equal(S.shadowSkipWanted(mode,{...still,trainNear:true}),false,`${mode}: a moving train near`);
  assert.equal(S.shadowSkipWanted(mode,{...still,speed:1}),true,`${mode}: idle sway / slow steps still skip`);}});

ok('4. heat cadence: setSkip = every 2nd frame, a switch draws that frame, focus / rest / tiers keep theirs',()=>{
 const {createIslandHeat}=load('lib/graphics/islandHeat.ts',null,{document:undefined});
 const renderer={shadowMap:{autoUpdate:true,needsUpdate:false}},sun={shadow:{mapSize:{x:1024,set(){}},map:null}};
 const heat=createIslandHeat({renderer,sun,resolution:{setLimit(){}},npcs:{setDrawDistance(){}},traffic:{cars:[],rider:{index:-1}},governed:true});
 assert.equal(heat.skipping,false);heat.setSkip(true);assert.equal(renderer.shadowMap.autoUpdate,false);assert.equal(renderer.shadowMap.needsUpdate,true,'the switch frame draws');
 let n=0;for(let i=0;i<10;i++){renderer.shadowMap.needsUpdate=false;heat.beforeRender({x:0,z:0});if(renderer.shadowMap.needsUpdate)n++;}assert.equal(n,5,'half rate');
 renderer.shadowMap.needsUpdate=false;heat.setSkip(false);assert.equal(renderer.shadowMap.autoUpdate,true,'every frame again');assert.equal(renderer.shadowMap.needsUpdate,true);
 heat.setRest(true);heat.setSkip(true);heat.setSkip(false);assert.equal(renderer.shadowMap.autoUpdate,false,'rest keeps its half rate');heat.setRest(false);assert.equal(renderer.shadowMap.autoUpdate,true);
 heat.dispose();});

ok('5. Town wiring: decided every frame right before the cadence, from the comic mode, the place, speeds, lessons and live games',()=>{
 const town=read('components/Town.tsx');
 assert(town.includes("heat.setSkip(shadowSkipWanted(shadowSkipMode(),{phone:quality.phone,x:location.x,z:location.z,blocked:Boolean(learning)||liveJoin.joined||liveKnockout.joined,speed,turn,"),'the rule inputs');
 const i=town.indexOf('heat.setSkip(shadowSkipWanted('),j=town.indexOf('heat.beforeRender(location,');assert(i>0&&j>i&&j-i<1500,'set just before heat.beforeRender (same frame), before the cosmetic bump / tumble poses');
 assert(/__fi2\.shadowSkip=\{get on\(\)\{return heat\.skipping;\}/.test(town),'play-test hook');});

ok('6. a reused-map frame: shadowVisibility and staticShadowBatches do no work; three keeps the drawn map\'s matrix',()=>{
 for(const f of ['lib/graphics/shadowVisibility.ts','lib/graphics/staticShadowBatches.ts'])assert(read(f).includes('this.enabled===false||(this.autoUpdate===false&&this.needsUpdate===false)'),f);
 assert(read('lib/graphics/npcShadowBatch.ts').includes('(!this.autoUpdate&&!this.needsUpdate))return original.call'),'npc batch already skips');
 const sm=read('node_modules/three/src/renderers/webgl/WebGLShadowMap.js');
 assert(sm.includes('if ( scope.autoUpdate === false && scope.needsUpdate === false ) return;'),'three r169: a reused map skips the whole pass');
 assert(/shadow\.updateMatrices\( light, vp \)/.test(sm),'the sampling matrix is only written when the map is drawn (stays matched to it)');
 const lights=read('node_modules/three/src/renderers/webgl/WebGLLights.js');assert(lights.includes('state.directionalShadowMatrix[ directionalLength ] = light.shadow.matrix;'));});

if(failed){console.log(`${failed} failed`);process.exit(1);}console.log('comic-shadow-skip: all ok');
