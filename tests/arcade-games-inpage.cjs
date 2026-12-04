// Arcade games in the island page (Dec 2 2026, _recovery-nov20/ARCADE-GAMES-INPAGE-HANDOFF.md). Pins: the switch `game_inpage`
// (DEFAULT OFF = every cabinet navigates to /arcade?game=<id> as today), the game host's state machine (load -> enter -> leave; double
// tap; cancel during the load; failure -> the caller's fallback navigation; shared chunk), the island stand-in renderer (the game's
// render state + viewport only for its own calls, the island's put back, nothing of the island disposed), the stage hook (no host = its
// own WebGLRenderer, unchanged), and that the in-page games are the SAME components / factories as the /arcade page.
// usage: node tests/arcade-games-inpage.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,f);
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
const G=require('../lib/arcade/gameHost.ts');
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 // 1. The switch: DEFAULT ON for the four converted games (owner, Dec 2 2026); `=0` / `=off` = today's navigation; allow-list only.
 assert.deepEqual([...G.GAME_INPAGE_DEFAULT],[...G.GAME_INPAGE_ALLOW],'on for everyone (push 11, Dec 4 2026): all 15 converted games');
 for(const q of ['','?look=comic','?room_inpage=1','?game_inpage='])for(const id of ['tennis','kitrush','snake','airhockey'])
  assert.equal(G.gameInpageOn(id,q),true,`default on (${q||'no query'}): ${id} opens in the island page`);
 for(const q of ['','?look=comic','?game_inpage=1'])for(const id of ['pinball','zoo','runner'])assert.equal(G.gameInpageOn(id,q),id!=='zoo',`push 11: ${id} in-page by default; zoo (not converted) navigates as today`);
 for(const q of ['?game_inpage=0','?game_inpage=off','?look=comic&game_inpage=0'])for(const id of ['tennis','kitrush','snake','airhockey','pinball','footgolf'])
  assert.equal(G.gameInpageOn(id,q),false,`switch off (${q}): ${id} navigates as today`);
 assert.match(read('lib/arcade/gameHost.ts'),/if\(v===null\|\|v===''\)return new Set\(GAME_INPAGE_DEFAULT\);/,'no query = the default list (rollback: GAME_INPAGE_DEFAULT=[])');
 assert.deepEqual([...G.GAME_INPAGE_ALLOW],['tennis','kitrush','snake','airhockey','lineup','trophydrop','keepyuppy','pinball','runner','rollball','flickit','popup','footgolf','ballblaster','puzzle'],'first batch: Futbol Tennis + three 2D games; second batch (Dec 4): three more 2D games + pinball, runner; PART 2: the own-view 3D games');
 // Dec 4 2026 (ARCADE-INPAGE2-DEC4.md): the second batch ships DARK: not in the default, on only when the URL names it
 // push 11 (Dec 4 2026, RC-LAG14-DEC4.md): the second batch moved into the default after the real iPhone XS run; DARK is empty
 assert.deepEqual([...G.GAME_INPAGE_DARK],[],'nothing dark in push 11');
 for(const id of ['lineup','trophydrop','keepyuppy','pinball','runner','rollball','flickit','popup','footgolf','ballblaster','puzzle']){assert.equal(G.GAME_INPAGE_DEFAULT.includes(id),true,'push 11: '+id+' in the default');
  for(const q of ['','?look=comic','?game_inpage=','?game_inpage=%2B'+id,'?game_inpage=+'+id,'?game_inpage=1','?game_inpage='+id])assert.equal(G.gameInpageOn(id,q),true,'on: '+id+' '+q);
  for(const q of ['?game_inpage=0','?game_inpage=off','?game_inpage=-'+id,'?game_inpage=tennis'])assert.equal(G.gameInpageOn(id,q),false,'off / own page: '+id+' '+q);}
 for(const id of G.GAME_INPAGE_DEFAULT)assert.equal(G.gameInpageOn(id,'?game_inpage=+lineup'),true,'+list keeps the default: '+id);
 assert.equal(G.gameInpageOn('tennis','?game_inpage=-tennis'),false,'-list: tennis back to its page');assert.equal(G.gameInpageOn('kitrush','?game_inpage=-tennis'),true,'-list keeps the rest');
 assert.equal(G.gameInpageOn('zoo','?game_inpage=+zoo'),false,'+ never turns on an unconverted game');
 for(const id of G.GAME_INPAGE_ALLOW)assert.equal(G.gameInpageOn(id,'?game_inpage=1'),true,'=1: '+id+' in-page');
 for(const id of ['zoo','puzzles'])assert.equal(G.gameInpageOn(id,'?game_inpage=1'),false,'not converted / unknown: '+id+' keeps its page');
 {const css=read('components/arcade/GameLayer.module.css');for(const id of ['flickit','popup','footgolf','ballblaster','rollball'])assert.ok(css.includes(`[data-${id}-stage]`),id+': its stage colour is see-through over the island canvas in the layer');
  assert.match(css,/:not\(\[data-phase="menu"\]\) \[data-rollball-stage\]/,'Roll It In draws nothing on its menu: the stage colour stays there (as on its page)');}
 for(const id of G.GAME_INPAGE_ALLOW)if(G.GAME_RENDER[id]==='island3d')assert.match(read('lib/arcade/gameWarm.ts'),new RegExp('\\n '+id+':\\(\\)=>'),'3D in-page game '+id+': its programs warmed ahead (gameWarm FACTORIES)');
 assert.equal(G.gameInpageOn('tennis','?game_inpage=tennis,snake'),true);assert.equal(G.gameInpageOn('snake','?game_inpage=tennis,snake'),true);
 assert.equal(G.gameInpageOn('kitrush','?game_inpage=tennis,snake'),false,'a comma list names the games');
 assert.equal(G.gameInpageOn('zoo','?game_inpage=zoo'),false,'off the allow-list never turns on');
 assert.equal(G.gameFailForced('?game_fail=1'),true);assert.equal(G.gameFailForced(''),false);
 assert.equal(G.GAME_RENDER.tennis,'island3d');for(const id of ['kitrush','snake','airhockey'])assert.equal(G.GAME_RENDER[id],'2d');

 // 2. The host state machine.
 {let resolve;const calls={tennis:0},phases=[],fallbacks=[];
  const h=G.createGameHost({tennis:()=>{calls.tennis++;return new Promise(r=>{resolve=r;});},snake:()=>Promise.resolve({default:'S'}),kitrush:()=>Promise.reject(new Error('net'))},{onPhase:(p,id)=>phases.push(p+':'+id),onFallback:(id,why)=>fallbacks.push(id+':'+why)});
  h.prefetch('tennis');h.prefetch('tennis');assert.equal(calls.tennis,1,'prefetch is idempotent (one chunk download)');
  const e1=h.enter('tennis');assert.equal(h.phase,'loading','not loaded yet: loading (the cabinet cue, no full-screen loader)');
  assert.equal(await h.enter('tennis'),null,'double tap while loading is ignored');assert.equal(h.stats.ignored,1);
  resolve({default:'T'});assert.equal(await e1,'playing');assert.equal(h.phase,'playing');assert.equal(calls.tennis,1,'the tap reused the prefetched chunk');
  assert.equal(await h.enter('snake'),null,'a tap while a game plays is ignored');
  assert.equal(h.leave(),true);assert.equal(h.phase,'ready','Back: idle with code warm');assert.equal(h.leave(),false,'leave twice = no-op');
  assert.equal(await h.enter('tennis'),'playing','second start: code already in, playing at once');assert.equal(calls.tennis,1);h.leave();
  // failure -> fallback once, back to idle, the chunk is retried on the next tap
  assert.equal(await h.enter('kitrush'),null);assert.deepEqual(fallbacks,['kitrush:load:net'],'a failed load calls the fallback (today\'s navigation) once');
  assert.equal(h.phase,'idle');assert.equal(h.stats.fallbacks,1);
  // no def -> fallback too
  assert.equal(await h.enter('airhockey'),null);assert.equal(fallbacks.length,2);
  // fail() after mount
  await h.enter('snake');h.fail('draw');assert.equal(h.phase,'idle');assert.equal(fallbacks.at(-1),'snake:draw');
  assert.ok(phases.includes('loading:tennis')&&phases.includes('playing:tennis'));
  h.dispose();assert.equal(await h.enter('snake'),null,'disposed: nothing starts');}
 // cancel during the load: the late chunk never mounts
 {let resolve;const h=G.createGameHost({tennis:()=>new Promise(r=>{resolve=r;})});
  const e=h.enter('tennis');assert.equal(h.cancel(),true);assert.equal(h.phase,'idle');resolve({});assert.equal(await e,null,'cancelled: no playing');assert.equal(h.phase,'idle');
  assert.equal(h.isLoaded('tennis'),true,'the code stays for the next tap');assert.equal(await h.enter('tennis'),'playing');assert.equal(h.cancel(),false,'cancel only acts while loading');}

 // 3. The island stand-in renderer (fake island renderer + canvases: state save / restore, viewport on the game canvas, no island dispose).
 {global.document={createElement:()=>({getBoundingClientRect:()=>({left:0,top:0,right:390,bottom:844,width:390,height:844})})};
  const T=require('three');const {islandGameRenderer,islandGameRendererCount}=require('../lib/arcade/islandGameRenderer.ts');
  const log=[];const vp=new T.Vector4(0,0,390,844),sc=new T.Vector4(0,0,390,844);let scissor=false,target=null,cc=new T.Color('#123456'),ca=1;
  const islandCanvas={clientWidth:390,getBoundingClientRect:()=>({left:0,top:0,right:390,bottom:844,width:390,height:844})};
  const real={domElement:islandCanvas,shadowMap:{enabled:true,type:2,autoUpdate:true,needsUpdate:false},toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.3,outputColorSpace:T.SRGBColorSpace,autoClear:false,
   info:{render:{calls:0}},render(s,c){log.push(['render',this.toneMapping,this.toneMappingExposure,this.shadowMap.enabled,vp.toArray().join(','),scissor,target]);},compile(){log.push(['compile']);},clear(){log.push(['clear',vp.toArray().join(',')]);},
   getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},getViewport:v=>v.copy(vp),setViewport(x,y,w,h){if(x.isVector4)vp.copy(x);else vp.set(x,y,w,h);},getScissor:v=>v.copy(sc),setScissor(x,y,w,h){if(x.isVector4)sc.copy(x);else sc.set(x,y,w,h);},
   getScissorTest:()=>scissor,setScissorTest:v=>{scissor=v;},getClearColor:c=>c.copy(cc),setClearColor:(c,a)=>{cc=new T.Color(c);if(a!==undefined)ca=a;},getClearAlpha:()=>ca,
   getSize:v=>v.set(390,844),getDrawingBufferSize:v=>v.set(585,1266),getPixelRatio:()=>1.5,dispose(){log.push(['ISLAND DISPOSED']);},forceContextLoss(){log.push(['ISLAND LOST']);},renderLists:{dispose(){log.push(['LISTS']);}}};
  const gameCanvas={getBoundingClientRect:()=>({left:0,top:100,right:390,bottom:844,width:390,height:744})};
  const r=islandGameRenderer(real,{canvas:gameCanvas,antialias:true});assert.equal(islandGameRendererCount(),1);
  r.setPixelRatio(3);r.setSize(390,744,false);r.toneMapping=T.NoToneMapping;r.toneMappingExposure=1;r.shadowMap.enabled=true;r.setClearColor('#ffffff',1);
  assert.equal(real.toneMapping,T.ACESFilmicToneMapping,'setting the game\'s tone mapping never touches the island renderer');
  assert.equal(r.getPixelRatio(),1.5,'pixel ratio = what the island really draws');const db=r.getDrawingBufferSize(new T.Vector2());assert.deepEqual([db.x,db.y],[585,1116]);
  assert.equal(r.domElement,gameCanvas);
  r.render(new T.Scene(),new T.PerspectiveCamera());const [,tone,exp,sh,v,sci,tg]=log.at(-1);
  assert.equal(tone,T.NoToneMapping);assert.equal(exp,1);assert.equal(sh,true);assert.equal(v,'0,0,390,744','viewport = the game canvas rect (y from the bottom)');assert.equal(sci,true);assert.equal(tg,null,'drawn to the island canvas');
  assert.equal(real.toneMapping,T.ACESFilmicToneMapping);assert.equal(real.toneMappingExposure,1.3);assert.equal(real.shadowMap.enabled,true);assert.equal(real.autoClear,false);
  assert.equal(vp.toArray().join(','),'0,0,390,844','island viewport put back');assert.equal(scissor,false,'island scissor test put back');assert.equal(cc.getHexString(),'123456','island clear colour put back');
  assert.equal(r.islandFrames,1);
  const rt={isWebGLRenderTarget:true};r.setRenderTarget(rt);r.render(new T.Scene(),new T.PerspectiveCamera());assert.equal(log.at(-1)[6],rt,'a game render target is honoured');assert.equal(target,null,'island target put back');assert.equal(r.islandFrames,1);r.setRenderTarget(null);
  r.dispose();r.forceContextLoss();r.renderLists.dispose();assert.ok(!log.some(l=>/ISLAND|LISTS/.test(l[0])),'dispose / context loss / lists never reach the island renderer');assert.equal(islandGameRendererCount(),0);
  r.render(new T.Scene(),new T.PerspectiveCamera());assert.equal(log.filter(l=>l[0]==='render').length,2,'no draw after dispose');}

 // 4. Source pins: the stage hook, the room hooks, the same components as the /arcade page.
 const stage=read('lib/arcade/arcadeStage.ts');
 assert.match(stage,/const renderer=hostRenderer\?hostRenderer\(params\):new T\.WebGLRenderer\(params\);/,'stage: no host (the /arcade page) = its own WebGLRenderer, same params');
 assert.match(stage,/params=\{canvas,antialias:look\.renderer\.antialias,powerPreference:look\.renderer\.powerPreference\}/);
 const room=read('components/ArcadeRoom.tsx');
 assert.match(room,/if\(hosted\)\{if\(gameOpensInpageNow\(id\)\)\{inpageStart\.start\(id\);return;\}[^]*?leave\(`\/arcade\?game=\$\{id\}`\);return;\}/,'hosted Play: in-page only when the switch names the game, else today\'s navigation');
 assert.match(room,/useInpageGameStart\(id=>setGame\(id\),id=>leave\(`\/arcade\?game=\$\{id\}`\),\(\)=>hosted\?\.renderer\)/,'a failed load falls back to today\'s navigation');
 // first-start warm (Dec 2): tennis' programs compiled ahead on idle frames; Play before it is done = the cabinet ring, then the game
 const warm=read('lib/arcade/gameWarm.ts'),layerW=read('components/arcade/GameLayer.tsx'),stand=read('lib/arcade/islandGameRenderer.ts');
 assert.match(warm,/tennis:\(\)=>import\('\.\/games\/tennisGame'\)/,'the warm builds the REAL tennis scene (its own factory)');
 assert.match(warm,/createProgWarm\(stand!/,'compiled through the island stand-in with progWarm (KHR polling / paced, never a sync link)');
 assert.doesNotMatch(warm,/\.dispose\(\)\s*;?\s*\/\/ materials|stage\.dispose|game\.dispose/,'the throwaway scene is never disposed (that would release the programs)');
 assert.match(layerW,/if\(!gameFailForced\(\)&&!gameWarmReady\(id\)\)\{[^]*?setPending\(\{id,pill:false\}\)[^]*?waitGameWarm\(id\)\.then/,'Play before the warm = the ring, then the game');
 assert.match(layerW,/setGameWarmPaused\(true\)/,'no warm slices while a game is up');
 assert.match(room,/cancelGameWarm\(\);\};/,'the warm is cancelled when the room leaves');
 assert.match(stand,/plainCompile\(real\)\(scene,camera,targetScene/,'the stand-in compiles with the plain chunks and the target scene (lights)');
 assert.match(room,/if\(!hosted\)history\.replaceState\(null,'',keepLook\('\/arcade'\)\)/,'in-page Back never rewrites the island URL; the page keeps its own');
 assert.match(room,/\{game&&hosted&&gameOpensInpage\(game\)\?<GameLayer /,'the layer only in the hosted room');
 assert.match(room,/useEffect\(\(\)=>trackArcadeGame\(game&&arcadeAnalyticsId\(game\)\),\[game\]\)/,'one play counted per launch in both modes (same game state)');
 const layer=read('components/arcade/GameLayer.tsx');
 for(const [id,comp] of [['tennis','TennisGame3D'],['kitrush','KitRushGame'],['snake','SquadSnakeGame'],['airhockey','AirFutbolGame']]){
  assert.ok(layer.includes(`${id}:()=>import('../games/${comp}')`),id+': in-page loads the same component');assert.ok(room.includes(`import('./games/${comp}')`),id+': the /arcade page loads it too');}
 assert.match(read('components/games/TennisGame3D.tsx'),/create=\{createTennisGame\}/,'tennis: the same game factory (lib/arcade/games/tennisGame.ts) in both modes');
 assert.match(layer,/setGameRendererHost\(p=>\{const r=islandGameRenderer\(renderer,p\);[^]*setGameRendererHost\(null\)/,'the stage factory points at the island only while the 3D game is mounted');
 assert.match(layer,/scene\?\.deactivate\(\)/,'the room sleeps while a game runs');assert.match(layer,/if\(back\)setTimeout\(\(\)=>scene\?\.resume\(\),0\)/,'and resumes only on the game\'s own Back (not when the room itself leaves)');
 assert.ok(!/ArcadeGameLoading|ArcadeLoading/.test(layer),'no loading screen component in the in-page path');
 // swipe-back (verify Dec 2): the game owns one history entry on top of the room's; popping it closes the game only
 assert.match(layer,/pushState\(\{\.\.\.\(window\.history\.state\?\?\{\}\),fiGame:1\}/,'the game pushes its own entry (keeps the room\'s fiRoom state under it)');
 assert.match(layer,/const exitEv=\(\)=>\{backed\.current=true;\};window\.addEventListener\(ARCADE_EXIT_EVENT,exitEv\)/,'the shared exit event (RotateLock Back) wakes the room too');
 assert.match(layer,/const on=\(\)=>\{if\(!pushed\|\|st\(\)\?\.fiGame===1\)return;[^;]*;[^;]*;backed\.current=true;exitRef\.current\(\);/,'Back / swipe pops it = the game\'s own Back (room resumes)');
 assert.match(read('components/rooms/RoomLayer.tsx'),/if\(\(window\.history\.state as \{fiRoom\?:number\}\|null\)\?\.fiRoom===1\)return;/,'RoomLayer ignores a pop that lands on a room-state entry (the game\'s pop)');
 const scene=read('lib/arcade/arcadeRoomScene.ts');assert.match(scene,/resume\(\)\{if\(!hosted\|\|disposed\)return;applyRoomState\(\);listen\(true\);covered=false;/,'resume = activate without the door arrival');
 assert.match(scene,/resume\(\)\{[^}]*promptId=null;/,'resume re-announces the cabinet prompt (Play shows again after Back)');
 assert.ok(!/arrive\(\)/.test(scene.slice(scene.indexOf('resume(){'),scene.indexOf('resume(){')+120)),'resume keeps the player where they stood');
 // Saves / coins: the games write the same module stores the island HUD reads (one page = one wallet store).
 assert.match(read('lib/arcade/arcadeWallet.ts'),/useSyncExternalStore\(subscribe,read/,'the wallet is one in-memory store: in-page coins reach the room + island HUD without a reload');
 // 9. Session cap (Dec 2 2026): after GAME_INPAGE_SESSION_CAP in-page opens the host answers "use today's path".
 {const fresh=()=>{delete require.cache[require.resolve('../lib/arcade/gameHost.ts')];return require('../lib/arcade/gameHost.ts');};
  const open=async(M,h,id)=>{assert.equal(await h.enter(id),'playing');h.leave();};
  let M=fresh();assert.equal(M.GAME_INPAGE_SESSION_CAP,24,'Dec 4: raised 6 -> 24 (ARCADE-INPAGE2-DEC4.md)');const CAP=M.GAME_INPAGE_SESSION_CAP;assert.equal(M.gameInpageOpens(),0,'a fresh module starts at 0');
  const defs={tennis:()=>Promise.resolve({}),snake:()=>Promise.resolve({}),kitrush:()=>Promise.reject(new Error('x'))};let h=M.createGameHost(defs),caps=[];
  assert.equal(M.gameInpageCapAt(''),CAP);assert.equal(M.gameInpageCapAt('?game_inpage_cap=2'),2);assert.equal(M.gameInpageCapAt('?game_inpage_cap=0'),0);assert.equal(M.gameInpageCapAt('?game_inpage_cap=zz'),CAP);
  h.prefetch('tennis');h.prefetch('kitrush');assert.equal(M.gameInpageOpens(),0,'prefetch / warm-up never counts');
  assert.equal(await h.enter('kitrush'),null);assert.equal(M.gameInpageOpens(),0,'a failed load (fallback) does not count');
  for(let i=1;i<=CAP;i++){assert.equal(M.gameInpageOpenAllowed('tennis','',n=>caps.push(n)),true,'open '+i+' in-page');await open(M,h,i%2?'tennis':'snake');assert.equal(M.gameInpageOpens(),i);}
  assert.equal(M.gameInpageOpenAllowed('tennis','',n=>caps.push(n)),false,'open CAP+1: today\'s path');
  assert.equal(M.gameInpageOpenAllowed('snake','',n=>caps.push(n)),false);assert.deepEqual(caps,[CAP],'the cap beacon fires once');
  assert.equal(M.gameInpageOpens(),CAP,'fallbacks do not count');
  assert.equal(M.gameInpageOpenAllowed('tennis','?game_inpage_cap=0'),true,'cap=0: no cap');assert.equal(M.gameInpageOpenAllowed('tennis','?game_inpage_cap=40'),true,'override raises it');
  assert.equal(M.gameInpageOpenAllowed('tennis','?game_inpage_cap=3'),false,'override lowers it');
  assert.equal(M.gameInpageOpenAllowed('tennis','?game_inpage=0&game_inpage_cap=0'),false,'game_inpage=0 still means today everywhere');
  M=fresh();assert.equal(M.gameInpageOpens(),0,'a new module instance (page load) resets');assert.equal(M.gameInpageOpenAllowed('tennis',''),true);
  M=fresh();assert.equal(M.gameInpageOpenAllowed('zoo',''),false,'not converted: fallback, never counted');
  assert.match(read('components/arcade/GameLayer.tsx'),/beacon\(`game:cap \$\{n\}`\)/);assert.match(read('components/ArcadeRoom.tsx'),/gameOpensInpageNow\(id\)\)\{inpageStart/);}
 { // rc-lag11 (Dec 4 2026, merge with mu-return): lib/carryQuery.ts carries game_inpage through every page hop, its +id,id form included
  const C=require('../lib/carryQuery.ts');
  for(const src of ['?game_inpage=+lineup,pinball','?game_inpage=%2Blineup%2Cpinball','?beacon=1&game_inpage=+lineup,pinball']){
   const hop1=C.carryQuery('/arcade?game=lineup',src),hop2=C.carryQuery('/play?from=arcade',hop1.slice(hop1.indexOf('?')));
   for(const u of [hop1,hop2]){const q=u.slice(u.indexOf('?'));for(const id of ['lineup','pinball','tennis','kitrush','snake','airhockey'])assert.equal(G.gameInpageOn(id,q),true,'carried +list: '+id+' via '+u);assert.equal(G.gameInpageOn('runner',q),true,'push 11: runner is in the default, carried +list keeps it: '+u);}}
  const one=C.carryQuery('/play','?game_inpage=1');assert.equal(G.gameInpageOn('puzzle',one.slice(5)),true,'game_inpage=1 carried');
  assert.equal(C.carryQuery('/play?game_inpage=0','?game_inpage=1'),'/play?game_inpage=0','a hop that sets game_inpage keeps its own');}
 console.log('PASS arcade games in-page: default ON (all 15 games, push 11) + =0 off pinned, first-start warm, host state machine, island stand-in renderer, stage hook, same components');
})().catch(e=>{console.error(e);process.exit(1);});
