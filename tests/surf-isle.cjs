// SURF-ISLE (?surf=1, Dec 23 2026): the switch, the sea to z -560, the deck, the download's trigger, the sums of the camera move.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),vm=require('node:vm');
const ROOT=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
/** A fresh island: `on` = the page came with ?surf=1. */
function world(on){const cache=new Map(),box=vm.createContext({console,URLSearchParams,performance,setTimeout,clearTimeout,Math});
 const load=rel=>{const base=path.join(ROOT,rel),file=[base,base+'.ts',base+'.tsx'].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInContext(`(function(exports,module,require){${js}\n})`,box)(m.exports,m,id=>id.startsWith('.')?load(path.relative(ROOT,path.resolve(path.dirname(file),id))):id.startsWith('@/')?load(id.slice(2)):require(id));return m.exports;};
 if(on)box.__fiSurf=load('lib/surf/islandArea.tsx');return{load};}
let n=0;const ok=(name,f)=>{f();n++;if(process.argv.includes('-v'))console.log('ok',name);};
const off=world(false),on=world(true),A=on.load('lib/surf/islandArea.tsx'),S0=off.load('lib/town/simulation.ts'),S1=on.load('lib/town/simulation.ts');

ok('off: the world ends where it did',()=>{assert.equal(S0.FLIGHT_BOUNDS.minZ,-318);assert(S0.flightBlocked(80,-430));assert.equal(off.load('lib/surf/islandSwitch.ts').surfArea(),undefined);});
ok('on: only the north edge moves, by the number the maps use',()=>{const a=S0.FLIGHT_BOUNDS,b=S1.FLIGHT_BOUNDS;assert.equal(b.minZ,-560);assert.equal(a.minZ-b.minZ,A.SURF_NORTH);assert.deepEqual([a.minX,a.maxX,a.maxZ],[b.minX,b.maxX,b.maxZ]);
 for(let x=-340;x<=800;x+=20)assert(!S1.flightBlocked(x,-450),'open sea at '+x);assert(S1.flightBlocked(80,-561));});
ok('the relay takes positions up there as it is',()=>{const m=/minZ:\s*(-?\d+)/.exec(read('multiplayer/protocol/limits.ts'));assert(m&&+m[1]/10<A.SURF_MIN_Z-10,'relay limit '+m?.[1]);});
ok('the deck: walkable, land for a landing, its floor at .76, swimmable round it, nothing solid where you arrive or surf',()=>{
 const D=on.load('lib/town/landableDecks.ts'),L=on.load('lib/town/landmass.ts'),W=on.load('lib/town/water/waterDepth.ts'),P=A.POINT;D.registerLandableDeck({id:'surf-point',x:P.x,z:P.z,w:P.w,d:P.d,yaw:0,height:P.y,floating:true});
 assert(L.onLand(P.x,P.z));assert.equal(D.landableDeckHeight(P.x+3,P.z-2),.76);assert(!S1.blocked(P.x,P.z,[]));assert(L.distanceToLand(P.x,P.z+7+50)<=W.SWIM_RANGE);
 assert(W.canSplashDown(P.x,P.z-12),'a miss lands in the water');assert(W.waterDepthAt(P.x,P.z+8)>1,'deep beside the deck');
 const src=read('lib/surf/islandLook.ts'),block=/export const SOLID[^=]*=\[([\s\S]*?)\];/.exec(src)[1].replace(/-HZ/g,'-7').replace(/\bHZ/g,'7').replace(/\bHX/g,'10').replace(/SPOTS\.ball\.x/g,'-6.2').replace(/SPOTS\.ball\.z/g,'2.6'),solid=vm.runInNewContext('['+block+']');assert(solid.length>=7);
 const obs=solid.map(s=>({x:P.x+s.x,z:P.z+s.z,w:s.w,d:s.d,...(s.r?{cornerRadius:s.r}:{})}));for(const [x,z] of [[A.POINT_ARRIVAL.x,A.POINT_ARRIVAL.z],[P.x+1,P.z-5.5],[P.x+1,P.z-6.6],[P.x+7.6,P.z+5.3],[P.x-6.2,P.z+2.6]])assert(!S1.blocked(x,z,obs),`free at ${x}, ${z}`);
 assert(!S1.blocked(A.BEACH_ARRIVAL.x,A.BEACH_ARRIVAL.z,[]),'the way home ends on the beach');});
ok('far from everything that lives in the north',()=>{const {DIVE_SPOTS}=on.load('lib/town/water/diveSpots.ts');for(const d of DIVE_SPOTS)assert(Math.hypot(d.surface.x-A.POINT.x,d.surface.z-A.POINT.z)>120,d.id);});
ok('the download: never on the beach, on the coast or going home; half a second north over the sea is enough',()=>{const {createSurfTrigger}=on.load('lib/surf/islandTrigger.ts'),fly=(x0,z0,vx,vz,land,s=4)=>{const f=createSurfTrigger();for(let t=0;t<=s;t+=.25)if(f(x0+vx*t,z0+vz*t,.25,land))return t;return null;};
 assert.equal(fly(80,-230,0,-3,true),null,'walking on the beach');assert.equal(fly(0,-280,34,0,false),null,'along the coast');assert.equal(fly(80,-262,0,-4.8,false),null,'swimming');assert.equal(fly(300,-500,0,34,false),null,'going home');
 const t=fly(80,-262,0,-34,false);assert(t!==null&&t<=.8,'at cruise: '+t);assert(168/34-t>4,'four seconds and more before the deck');assert.equal(fly(80,-400,0,0,false),0,'near the deck, however you came');});
ok('analytics: up there is "sea" and no heat-map square (the database knows neither yet)',()=>{const P=on.load('lib/analytics/islandPlaces.ts'),I=on.load('lib/analytics/islandIds.ts');for(const [x,z] of [[80,-430],[0,-330],[700,-500]]){assert.equal(P.placeAt(x,z),'sea');assert.equal(I.cellOf(x,z),-1);}assert.equal(I.CELL_COUNT,1891);});
ok('camera move: there and back is the same point, and the ride looks where the island looked',()=>{const M=on.load('lib/surf/islandSeam.ts'),me={x:12,y:.4,z:340},st={x:82,z:-446},p={x:98,y:23,z:-397},a={},b={};for(const turn of [0,1.1,-2.6]){M.toRide(p,me,st,turn,a);M.toIsland(a,me,st,turn,b);for(const k of 'xyz')assert(Math.abs(b[k]-p[k])<1e-9);}
 const turn=M.turnFor(M.yawOf(-1,.2),M.yawOf(-16,-33));M.toIsland({x:me.x-10,y:0,z:me.z+2},me,st,turn,a);assert(Math.abs(M.turnFor(M.yawOf(a.x-st.x,a.z-st.z),M.yawOf(-16,-33)))<1e-6);assert.equal(M.ease(0),0);assert.equal(M.ease(1),1);});
ok('sharpness: the water's own rule (1.5 at most on phones), old and warm ones less; one step down only when a third of the pictures come late',()=>{const M=on.load('lib/surf/islandSeam.ts');assert.equal(M.firstRatio(true,false,0,3,3),1.5);assert.equal(M.firstRatio(true,true,0,3,2),1.4);assert.equal(M.firstRatio(true,false,3,3,2),1.25);
 const g=M.lateGuard(33.3);let hit=0;for(let i=0;i<600;i++)if(g(33+(i%9===0?33:0)))hit++;assert.equal(hit,0);for(let i=0;i<160;i++)if(g(i%2?67:33))hit++;assert.equal(hit,1);});
ok('the break lies right: waves roll south to North Beach, the ride looks west, the island on the shore side',()=>{const M=on.load('lib/surf/islandSeam.ts'),V=on.load('lib/surf/islandView.ts').VIEW,me={x:3,y:0,z:50},st={x:82,z:-446},o={};
 M.toIsland({x:me.x+10,y:0,z:me.z},me,st,M.SEAM.turn,o);assert(Math.abs(o.x-st.x)<1e-6&&Math.abs(o.z-st.z-10)<1e-6,'the shore side is south');M.toIsland({x:me.x,y:0,z:me.z+10},me,st,M.SEAM.turn,o);assert(Math.abs(o.x-st.x+10)<1e-6,'the crest runs west');
 // the two pictures join and hold the whole north coast
 assert.equal(V.at[1]-V.at[0],V.span);const b=(x,z)=>Math.atan2(z-st.z,-(x-st.x))*180/Math.PI;for(const p of [[-300,-190],[80,-214],[400,-190]]){const a=b(...p);assert(a>V.at[0]-V.span/2&&a<V.at[1]+V.span/2,p+': '+a);}});
ok('time of day: all three have a surf light, a switch works both ways, and the horizon is the island\'s own',()=>{const N=on.load('lib/surf/islandNight.ts');for(const t of ['day','sunset','night']){N.skyFor(t);assert.deepEqual([...N.horizonShift(t,t)],[1,1,1]);assert(N.RIM[t]);}const T=require('three'),s=new T.Scene(),l=new T.DirectionalLight('#fff1d2',2.3);s.add(l);N.dimLamps(s,'night');assert(l.intensity<1.3);N.dimLamps(s,'day');assert.equal(l.intensity,2.3);assert.equal(l.color.getHexString(),'fff1d2');});
ok('off = nothing asked for: every surf file sits behind the switch',()=>{const g=read('components/root/gameLoader.ts');assert(/\[\?&\]surf=1/.test(g)&&g.includes("then(surfEnter)"));const sw=read('lib/surf/islandSwitch.ts');assert(!/^import (?!type)/m.test(sw),'the first download holds only the switch');
 assert(/if\(surfArea\(\)\)void import\('\.\.\/surf\/islandPlace'\)/.test(read('lib/town/sandLazy.ts')));
 const eager=/from '[^']*surf\/(?!islandSwitch)/;for(const f of ['components/Town.tsx','components/IslandOverview.tsx','components/IslandTravelMap.tsx','components/root/gameLoader.ts','lib/town/sandLazy.ts','lib/town/simulation.ts'])assert(!eager.test(read(f)),f);
 assert(!/^import(?! type)[^;]*islandRoom/m.test(read('lib/surf/islandPlace.ts')),'the game itself comes on the way there');});
console.log(`surf-isle: ${n} checks`);
