// x5-first-visit (Dec 15 2026, WEEK-AUDIT-2 section 5 + fixes 4 / 9 / 11 / 12): node tests/x5-first-visit.cjs
// 1 welcome cards: 5 cards, original per-field word limits plus the two mobile tips, the map + the stadium's name (brand switch) on them, no "MLS GO"; the toast
// 2 travel map: the opening pan (stadiumPan) on 390 x 844 / 375 x 667 frames holds the stadium pin + its short label AND the square's pin;
//   far east (Coral Cay) it still centres on the player; the pin is MAP_PLACES[5] at the arrival (y2: -197.6, -38.2)
// 3 NEW on the pin: one key, read by the map, written once by stadium2Area within 120 m (the arrival spot is inside that ring)
// 4 arrival frame: the follow camera's model (walkControl offset, Town lookAt): yaw-independent; what the first frame holds
// 5 tag / bubble clamp maths (npcTagFocus tagFit) + the near fade in islandNpcs; 6 globe see 1; 7 the ball spinner at 1x is unchanged
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8'),loaded=new Map();
const BASE_SHA='1a4aacda8',old=f=>cp.execFileSync('git',['-C',base,'show',BASE_SHA+':'+f],{encoding:'utf8'});
let LAND=null;
function load(file,src){if(!src)for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}const key=src?file+'#src':file;if(loaded.has(key))return loaded.get(key).exports;const mod={exports:{}};loaded.set(key,mod);
 const code=src??fs.readFileSync(file,'utf8');
 vm.runInNewContext(ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,...(file.endsWith('.tsx')?{jsx:ts.JsxEmit.ReactJSX}:{})}}).outputText,{exports:mod.exports,module:mod,Math,JSON,Set,Map,console,performance,globalThis:{__fiStadium2Land:LAND},require:id=>{
  if(id.startsWith('.')||id.startsWith('@/')){const t=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(file),id);if(id.endsWith('.json'))return require(t);return load(t);}
  const stub=new Proxy(function(){},{get:()=>stub,apply:()=>stub});return stub;}});return mod.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));loaded.clear();
let fails=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){fails++;console.log('FAIL '+n+'\n  '+String(e&&e.stack||e).split('\n').slice(0,4).join('\n  '));}};
const {STADIUM_NAME}=load(path.join(base,'lib/stadium/dripfc.ts'));

// 1 ------------------------------------------------------------------------------------------------------------------------------
const cards=src=>{const m=src.match(/const steps:Step\[\]=(\[[\s\S]*?\n\]);/);assert.ok(m,'steps array');return vm.runInNewContext(m[1],{COIN_QUEST:{length:129},STADIUM_NAME});};
const words=s=>(s||'').split(/\s+/).filter(w=>/[A-Za-z0-9]/.test(w)).length;
ok('1 welcome cards: 5, same ids, original word limits plus the mobile controls; the map + the Stadium named; no MLS GO; generic wording',()=>{
 const now=cards(read('components/IslandOnboarding.tsx')),was=cards(old('components/IslandOnboarding.tsx'));
 assert.equal(now.length,5);assert.equal(JSON.stringify(now.map(c=>c.id)),JSON.stringify(was.map(c=>c.id)));
 // Dec 19 (8905fe44d) added two control tips after the Dec 15 copy budget.
 // Require the exact tips, then count every other word against the original limit.
 const tips=new Map([
  ['earn','Look up before you receive: drag to look around.'],
  ['learn','(in Eye level, pick another view first)'],
 ]);
 for(const [i,card] of now.entries())for(const k of ['eyebrow','title','copy','note']){
  const tip=k==='copy'&&tips.get(card.id);
  if(tip)assert.ok(card.copy.includes(tip),card.id+' missing mobile instruction');
  const n=words(tip?card.copy.replace(tip,''):card[k]),limit=words(was[i][k]);
  assert.ok(n<=limit,card.id+'.'+k+': '+n+' > '+limit);
 }
 const all=now.map(c=>[c.copy,c.note].join(' ')).join(' ');assert.match(all,/\bopen the map\b/i);assert.ok(all.includes(STADIUM_NAME),'the switch name');
 assert.match(now.find(c=>c.id==='balls').copy,/the Stadium/);assert.match(now.find(c=>c.id==='earn').note,/watch or join a match/);assert.doesNotMatch(all,/MLS GO/);
 assert.match(read('components/IslandOnboarding.tsx'),/import \{STADIUM_NAME\} from '@\/lib\/stadium\/dripfc'/);
 assert.match(read('components/IslandJobs.tsx'),/detail:'Open the map: try the Stadium!'/,'the first toast on the square points to the map');});

// 2 ------------------------------------------------------------------------------------------------------------------------------
const S=load(path.join(base,'lib/town/simulation.ts')),ML=load(path.join(base,'lib/town/mapLayout.ts'));
const TM=read('components/IslandTravelMap.tsx'),panSrc=TM.match(/export const stadiumPan=([^\n]*?);\n/);
const stadiumPan=vm.runInNewContext('('+ts.transpileModule(panSrc[1],{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText.trim().replace(/;$/,'')+')');
const MAP_X=S.FLIGHT_BOUNDS.minX-8,/* the frame is filled by the islands and their own water (HOME_BOUNDS); the open sea round them is panned to */SEA_W=S.FLIGHT_BOUNDS.maxX-S.FLIGHT_BOUNDS.minX+16,MAP_W=S.HOME_BOUNDS.maxX-S.HOME_BOUNDS.minX+16,MAP_H=S.HOME_BOUNDS.maxZ-S.HOME_BOUNDS.minZ+16;
// frames: 390 x 844 measured on the live build (WebKit iPhone 13: the map region 346 x 480); 375 x 667 = the same chrome, 177 px shorter
const FRAMES={'390x844':{w:346,h:480},'375x667':{w:331,h:303}};
ok('2 travel map: the opening pan holds the stadium pin + short label and the square on both phones; far east unchanged; pin data',()=>{
 assert.equal(ML.MAP_PLACES[5].id,'stadium');assert.deepEqual([ML.MAP_PLACES[5].point.x,ML.MAP_PLACES[5].point.z],[LAND.S2_ARRIVAL.x,LAND.S2_ARRIVAL.z],'travel lands at the arrival (y2: the Main Entrance spot -197.6, -38.2)');const SX=LAND.S2_ARRIVAL.x;
 assert.match(TM,/const STAD=MAP_PLACES\[5\]\.point;/);assert.match(TM,/clamp\(stadiumPan\(\(position\.x-MAP_X\)\*scale,\(STAD\.x-MAP_X\)\*scale,size\.w\)/);
 const sq=ML.MAP_PLACES[0].point,start={x:103,z:-20};
 for(const [name,f] of Object.entries(FRAMES)){const scale=Math.max(f.w/MAP_W,f.h/MAP_H),CE=Math.min(S.FLIGHT_BOUNDS.maxX+8,1e9),maxX=Math.floor(SEA_W*scale-f.w);
  const px=(start.x-MAP_X)*scale,sx=(SX-MAP_X)*scale,pan=Math.round(Math.min(maxX,Math.max(0,stadiumPan(px,sx,f.w)))),old=Math.round(Math.min(maxX,Math.max(0,px-f.w/2)));
  const pin=sx-pan,square=(sq.x-MAP_X)*scale-pan,me=px-pan;void CE;
  assert.ok(pin>=41&&pin<=f.w-41,`${name}: stadium pin + "STADIUM" chip in view (pin at ${pin.toFixed(0)} of ${f.w})`);
  assert.ok(square>=0&&square<=f.w&&me>=0&&me<=f.w,`${name}: the square + the player in view (${square.toFixed(0)}, ${me.toFixed(0)})`);
  console.log(`     ${name}: scale ${scale.toFixed(3)}, pan ${old} -> ${pan}; stadium pin at ${pin.toFixed(0)} px (was ${(sx-old).toFixed(0)}), square ${square.toFixed(0)}, player ${me.toFixed(0)} of ${f.w}`);}
 const f=FRAMES['390x844'],scale=f.h/MAP_H,px=(588-MAP_X)*scale;assert.equal(stadiumPan(px,(SX-MAP_X)*scale,f.w),px-f.w/2,'Coral Cay: centred on the player as before');});

// 3 ------------------------------------------------------------------------------------------------------------------------------
ok('3 NEW on the stadium pin: one key (map reads, stadium2Area writes once within 120 m); the arrival spot is inside the ring',()=>{
 const key=TM.match(/export const STADIUM_SEEN_KEY='([^']+)'/)[1],area=read('lib/town/stadium2Area.ts');
 assert.ok(area.includes(`localStorage.setItem('${key}','1')`),'same key in stadium2Area');assert.match(area,/if\(!seenDone&&Math\.hypot\(s\.x-L\.S2_STADIUM\.x,s\.z-L\.S2_STADIUM\.z\)<120\)\{seenDone=true;/);
 assert.match(TM,/\{open&&!seen\(\)&&<b className=\{styles\.newPin\}/);assert.match(TM,/catch\{return true;\}/,'no storage = no badge (never stuck on)');
 assert.match(read('components/IslandTravelMap.module.css'),/\.newPin\{[^}]*pointer-events:none/);
 assert.ok(Math.hypot(LAND.S2_ARRIVAL.x-LAND.S2_STADIUM.x,LAND.S2_ARRIVAL.z-LAND.S2_STADIUM.z)<120,'map arrival clears NEW');});

// 4 ------------------------------------------------------------------------------------------------------------------------------
const proj=(P,Q,aspect)=>{const O=[16,23,33],C=[P[0]+O[0],P[1]+O[1],P[2]+O[2]],n=Math.hypot(...O),f=O.map(v=>-v/n),cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let r=cr(f,[0,1,0]);const rn=Math.hypot(...r);r=r.map(v=>v/rn);const u=cr(r,f),d=Q.map((v,i)=>v-C[i]),z=d[0]*f[0]+d[1]*f[1]+d[2]*f[2],t=Math.tan(20*Math.PI/180);
 return [(d[0]*r[0]+d[1]*r[1]+d[2]*r[2])/(z*t*aspect),(d[0]*u[0]+d[1]*u[1]+d[2]*u[2])/(z*t)];};
ok('4 arrival frame (y2-arrival, owner Dec 15: "move the arrival to the main entrance"): the follow camera ignores yaw (fixed offset 16 / 23 / 33, 40 deg fov); from the arrival the Main Entrance is in the middle 70 % on both phones; from round4-Q8\'s (-184, -95) it was off frame for EVERY yaw',()=>{
 const W=load(path.join(base,'lib/town/walkControl.ts')),o={x:0,z:0};W.walkCameraOffset(390/844,o);assert.equal(o.x+','+o.z,'16,33');
 assert.match(read('components/Town.tsx'),/lookAt\.set\(camera\.position\.x-16,camera\.position\.y-23,camera\.position\.z-33\)/,'the walk camera never turns');
 const A=[LAND.S2_ARRIVAL.x,4.2,LAND.S2_ARRIVAL.z],me=[-205,8,-53.5],Q8=[-184,4.2,-95];
 for(const asp of [390/844,375/667]){const [mx,my]=proj(A,me,asp);assert.ok(Math.abs(mx)<.7&&Math.abs(my)<.7,`the entrance in the middle 70 % from the arrival: ${mx.toFixed(2)}, ${my.toFixed(2)}`);
  const [qx]=proj(Q8,me,asp);assert.ok(Math.abs(qx)>1,'from the round4-Q8 spot the entrance was off frame: '+qx.toFixed(1));}
 assert.ok(Math.abs(LAND.S2_ARRIVAL.yaw-Math.atan2(-205-LAND.S2_ARRIVAL.x,-53.5-LAND.S2_ARRIVAL.z))<1e-9,'the walker faces the Main Entrance');});

// 5 ------------------------------------------------------------------------------------------------------------------------------
ok('5 tag / bubble clamp: <= 60 % of the screen width on a portrait phone at any distance; untouched at the island camera; near fade in islandNpcs',()=>{
 const {tagFit}=load(path.join(base,'lib/graphics/npcTagFocus.ts')),cam={fov:40,aspect:390/844},tanW=Math.tan(20*Math.PI/180)*cam.aspect;
 for(const [w,name] of [[3.5,'tag'],[3.6,'bubble']])for(const d of [2,5,10,17,25,43]){const k=tagFit(d,cam,w),frac=w*k/(2*d*tanW);assert.ok(frac<=.601/* tan(fov x .00873): pi / 360 to 0.04 % */,`${name} at ${d} m: ${frac.toFixed(2)}`);if(d>=25)assert.equal(k,1,name+' unchanged at '+d+' m');}
 assert.equal(tagFit(10,{fov:undefined,aspect:undefined},3.5),1,'no fov (ortho): unchanged');
 const N=read('lib/graphics/islandNpcs.ts');assert.match(N,/k=tagFit\(d,camera as T\.PerspectiveCamera,3\.5\)\/ps;a=Math\.max\(0,Math\.min\(1,d\/1\.5-1\)\);L\.scale\.set\(3\.5\*k,1\.094\*k,1\);L\.updateMatrix\(\);/);
 assert.match(N,/const want=\(camera&&tagOverPlayer\(shownTag,player,camera\)\?TAG_FADE:1\)\*a;/);
 assert.match(read('lib/graphics/chatterBubbles.ts'),/f = cam \? tagFit\(at\.distanceTo\(it\.s\.position\), cam, BASE\) : 1;/);assert.match(read('components/Town.tsx'),/chatterBubbles\.update\(active\?dt:0,reduced,camera\)/);});

// 6 ------------------------------------------------------------------------------------------------------------------------------
ok('6 globe: in the way it steps aside fully (see 1: no dotted letters / pills); clear = drawn; camera inside = gone',()=>{
 const G=load(path.join(base,'lib/town/stadium2/globe/globeView.ts'));assert.equal(G.GLOBE_VIEW.see,1);assert.equal([0,1,2].map(G.globeFadeTarget).join(),'0,1,1');
 const was=old('lib/town/stadium2/globe/globeView.ts');for(const k of ['inM:2','outM:3','segIn:1.5','segOut:2.5','rampS:.3'])assert.ok(was.includes(k)&&read('lib/town/stadium2/globe/globeView.ts').includes(k),k+' unchanged');});

// 7 ------------------------------------------------------------------------------------------------------------------------------
ok('7 ball spinner: 1x output identical to before (shelves / walls / thumbs), sharpen() swaps in the 2x skin; the panel sharpens its one ball',()=>{
 const B=load(path.join(base,'lib/shop/ball.ts')),p=B.PRESETS.find(q=>q.design.pattern.kind==='none');assert.ok(p,'a plain preset');
 const tmp=path.join(base,'.x5-itemArt-old.ts');fs.writeFileSync(tmp,old('lib/town/stadium2/itemArt.ts'));let O;try{O=load(tmp);}finally{fs.unlinkSync(tmp);}
 const N=load(path.join(base,'lib/town/stadium2/itemArt.ts')),ctx=()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(i){this.out=i.data;},beginPath(){},arc(){},stroke(){}});
 const a=O.createBallSpinner(p.id,120),b=N.createBallSpinner(p.id,120),ca=ctx(),cb=ctx();a.draw(ca,.7);b.draw(cb,.7);assert.deepEqual(Buffer.from(cb.out),Buffer.from(ca.out),'1x identical');
 b.sharpen();const c2=ctx();b.draw(c2,.7);let diff=0;for(let i=0;i<c2.out.length;i++)if(c2.out[i]!==ca.out[i])diff++;assert.ok(diff>0,'2x differs (finer edges)');
 const P=read('components/stadium2/StorePanel.tsx');assert.match(P,/const sharp=ball\?setTimeout\(\(\)=>\{if\(!alive\)return;ball\.sharpen\(\);render\(\);\},300\):0;/);assert.match(P,/return\(\)=>\{alive=false;clearTimeout\(sharp\);/);});

console.log(fails?`x5-first-visit: ${fails} FAILED`:'x5-first-visit: all ok');process.exit(fails?1:0);
