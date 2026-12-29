// Polish round (Nov 14 2026): source contracts for the last overnight-QA leftovers.
const fs=require('fs'),assert=require('assert'),read=p=>fs.readFileSync(p,'utf8');
let n=0;const ok=(name,fn)=>{fn();n++;};
ok('map: the name layer is drawn after "You", so the You dot never covers a place name',()=>{const m=read('components/IslandOverview.tsx');
 assert.match(m,/const labelsTop=useMemo\(\(\)=> <>/);
 assert.match(m,/\{labelsTop\}(?:\{friends!==undefined&&<(?:Player|Friend)MapDots [^>]*\/>\}){2}\{you\}<\/svg>;/,'owner Dec 19 2026: the You marker is drawn last, above every name (Dec 29 2026: and above the other people, who stand above the names too)');
 const terrainEnd=m.indexOf('],[roads,buildings,onSelect,localMap]);'.slice(1)),top=m.indexOf('className="map-labels-top"');assert.ok(top>terrainEnd,'the layer is out of the terrain memo');});
ok('keyboard: Tab goes top row (Paths, friends, Settings, pocket) before the bottom controls, by DOM order',()=>{const t=read('components/Town.tsx');
 const scene=t.indexOf('<div className="town-scene" ref={host}/>'),settings=t.indexOf('<IslandSettings '),jobs=t.indexOf('<IslandJobs '),mini=t.indexOf('<aside className={\'town-minimap\''),travel=t.indexOf('<div className="travel-actions"');
 assert.ok(scene>0&&scene<settings,'the canvas comes before the HUD (a click on the island starts Tab at the top)');
 assert.ok(settings<jobs&&jobs<mini&&mini<travel,'top row, then the map, then the travel controls');
 assert.doesNotMatch(t,/tabIndex=\{[1-9]/,'no positive tabindex');
 const s=read('components/IslandSettings.tsx'),nav=s.slice(s.indexOf('data-hud-triggers'),s.indexOf('</nav>'));
 assert.ok(nav.indexOf('aria-label={`Paths')<nav.indexOf('aria-label="Settings"'),'Paths (left) before Settings (right) in the DOM');
 const css=read('components/IslandSettings.module.css');assert.doesNotMatch(css,/\.triggers button:first-child\{order/);assert.match(css,/\.triggers button:last-child\{margin-left:auto;\}/);});
ok('school roof: rails close the slot between each flight and the roof it climbs to',()=>{const w=read('lib/town/world.ts');
 assert.match(w,/const inner=x-side\*width\/2,roofEnd=receivingEdge-side\*\.15,slot=Math\.abs\(roofEnd-inner\);/);
 assert.match(w,/schoolRoofRail\(\(inner\+roofEnd\)\/2,start,slot,false,top\);/);assert.match(w,/const openTo=base<10\?-66\.5:-68\.75;/);
 // The numbers: wing → garden flight (west): stair x 338.8, width 2.6, wing edge 341 → a 0.9 m slot (QA); top flight 1.05 m; ground 0.35 (no rail).
 const schoolX=365,slot=(off,edge)=>{const x=schoolX-off,inner=x+1.3,end=schoolX-edge+.15;return +Math.abs(end-inner).toFixed(2);};
 assert.equal(slot(26.2,24),1.05);assert.equal(slot(14.2,12),1.05);assert.ok(slot(37.5,36)<=.4);
 assert.equal(-61.9-9.2/2,-66.5,'the wing end rail starts at -66.5');assert.equal(-63.025-11.45/2,-68.75,'the main roof end rail starts at -68.75');});
ok('offline: a chunk prefetch failure (JS or CSS) is marked handled only while offline',()=>{
 const ts=require('typescript');require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,f);
 const {isOfflineChunkNoise:q}=require('../lib/retryImport.ts');
 const css=Object.assign(new Error('Loading CSS chunk 4521 failed.\n(error: http://x/_next/static/css/a.css)'),{code:'CSS_CHUNK_LOAD_FAILED'});
 assert.equal(q(css,false),true);assert.equal(q(css,true),false,'online: left alone');
 assert.equal(q(new Error('Loading CSS chunk 12 failed.'),false),true);
 assert.equal(q(Object.assign(new Error('Loading chunk 12 failed.\n(error: http://x/a.js)'),{name:'ChunkLoadError'}),false),true,'JS chunks too');assert.equal(q(new Error('Loading chunk 12 failed.'),true),false);assert.equal(q(new Error('Failed to fetch'),false),false,'not every offline error');assert.equal(q('Loading CSS chunk 1 failed',false),false);assert.equal(q(new TypeError('x'),false),false);
 const n=read('components/NetSaveNotice.tsx');assert.match(n,/if\(isOfflineChunkNoise\(ev\.reason,navigator\.onLine!==false\)\)ev\.preventDefault\(\);/);
 assert.match(read('components/ErrorBeacon.tsx'),/onRejection=\(ev:PromiseRejectionEvent\)=>\{if\(ev\.defaultPrevented\)return;/);});
console.log(`qa-polish-nov14: ${n} groups passed`);
