// node tests/under-dispose.cjs
// Exercise the island's real time on shore and the dive page's teardown without a renderer.
const assert = require('node:assert/strict');
const {getEventListeners} = require('node:events');
const {createLoader} = require('./summit-harness.cjs');
const noop = () => {};
const shell = () => Object.assign(new EventTarget(), {
  querySelector: () => new EventTarget(), style:{setProperty:noop}, setAttribute:noop, replaceChildren:noop,
});
const win = new EventTarget();
Object.assign(globalThis, {window:win, location:{search:''}, matchMedia:()=>({matches:false}),
  addEventListener:win.addEventListener.bind(win), removeEventListener:win.removeEventListener.bind(win)});

let current, baseCalls=0, shores=0, seaFile=async()=>new ArrayBuffer(0);
const load = createLoader({
  underWorld:{createUnderWorld:async()=>current},
  sound:{createUnderSound:()=>({prepare:noop,dispose:noop})},
  hud:{createHud:()=>({dispose:noop}),createBar:()=>noop},
  saves:{BALL_IDS:[],readKept:()=>({places:[],balls:[]})},
  seaMapView:{createSeaMapView:()=>({base(){baseCalls++;return [noop];}, shores(){shores++;}})},
  seaChart:{createChart:()=>({dispose:noop}),seaFile:()=>seaFile()},
  bookDoor:{createDoor:()=>({dispose:noop})},
  diveWatch:{diveLog:()=>({stop:noop})},
});
const {mountUnder} = load('lib/under/page.ts');
function mount() {
  const root=shell(), world=current={pieces:new Map(), addDiver:async()=>{},warm:async()=>{},
    bite:async f=>f(),watch:noop,disposals:0,dispose(){this.disposals++;}};
  const page=mountUnder(root,{isle:{canvas:{},on:{},hour:'day',had:[]}});
  return {root,world,page};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function visits() {
  let timer, water, active, wet=true;
  const store={get:()=>({inWater:wet}),subscribe(f){water=f;return noop;}};
  const island=createLoader({
    waterHud:{waterStore:store},heatTier:{batterySaverOn:()=>false},seaDays:{islandDay:noop},
    retryImport:{retryImport:f=>f()},isleSeam:{seaHere:()=>true},haptics:{},diveSpots:{},
    isleRoom:{createUnderRoom(){active=mount();return {inside:false,dispose:active.page.dispose};}},
  })('lib/under/isle.ts');
  const save=setTimeout, clear=clearTimeout;
  try {
    globalThis.setTimeout=(fn,delay)=>timer={fn,delay};
    globalThis.clearTimeout=id=>{if(id===timer)timer=null;};
    const unmount=island.mountUnder({sea:{at:{x:349,z:222},probe:{}}},{});
    await settle();
    assert.equal(await active.page.world,active.world);
    assert.equal(win.__under,active.world);
    assert.equal(shores,1,'an active dive receives its map');
    wet=false; water();
    assert.equal(timer.delay,25000);
    wet=true; water();
    assert.equal(timer,null,'a short trip ashore keeps the existing room ready');
    assert.equal(win.__under,active.world);
    wet=false; water(); timer.fn();
    assert.equal(active.world.disposals,1);
    assert(!('__under' in win),'the global inspection handle still owns the disposed sea');
    for(const name of ['contextmenu','touchmove'])assert.equal(getEventListeners(active.root,name).length,0);
    wet=true; water(); await settle();
    assert.equal(win.__under,active.world);
    unmount();
    assert(!('__under' in win),'leaving the island releases the new room too');
  } finally { globalThis.setTimeout=save;globalThis.clearTimeout=clear; }
}
async function races() {
  let ready;
  const before=baseCalls;
  seaFile=()=>new Promise(resolve=>{ready=resolve;});
  const first=mount();
  assert.equal(await first.page.world,first.world);
  first.page.dispose();
  ready(new ArrayBuffer(0));await settle();
  assert.equal(baseCalls,before,'late chart data may not allocate canvases for a discarded room');
  seaFile=async()=>new ArrayBuffer(0);
  const painting=mount();
  let finish, jobs=0;
  painting.world.bite=f=>new Promise(resolve=>{jobs++;finish=()=>{f();resolve();};});
  await painting.page.world;
  painting.page.dispose();finish();await settle();
  assert.equal(jobs,1,'no more chart jobs scheduled after disposal');
  const older=mount(); await older.page.world;
  const newer=mount(); await newer.page.world;
  older.page.dispose();
  older.page.dispose();
  assert.equal(older.world.disposals,1,'a repeated teardown only disposes the world once');
  assert.equal(win.__under,newer.world,'an old teardown cannot erase the current room');
  const pending=mount();pending.page.dispose();
  assert.equal(await pending.page.world,null);
  assert.equal(pending.world.disposals,1);
  assert.equal(win.__under,newer.world,'a cancelled load cannot replace the current room');
  newer.page.dispose();
  assert(!('__under' in win));
}
let passed=false;
process.on('exit',()=>{if(!passed)process.exitCode=1;});
visits().then(races).then(()=>{passed=true;console.log('under-dispose passed');}).catch(console.error);
