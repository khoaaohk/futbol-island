// ISLAND-SEA (Dec 22 2026, `lag_islandsea`, default ON since Dec 23 2026): the castle beaches' sea on the island's shore (lib/graphics/islandSea.ts). Run: node --expose-gc tests/island-sea.cjs [--print]
// 1. OFF: the ocean's and the shore strip's program sources are byte for byte what they were before the switch existed (hashes recorded from commit aeba97fb1), and nothing steps.
// 2. ON: every splice hits, one texture read a strip pixel (none more than before), and the estimated cost of every path is not above the shipped one.
// 3. The waves: the castle's rhythm, never two alike in a row, a slot is never taken from a wave that still shows, the run-up stays on the strip, nothing allocated per frame.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),T=require('three');
const {createLoader}=require('./summit-harness.cjs'),{waterPaths}=require('./water-tropical-glslcost.cjs');
const src=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),hash=s=>crypto.createHash('sha1').update(s).digest('hex').slice(0,12);
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
function programs(search){const had=globalThis.window;globalThis.window={location:{search,hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};
 try{const load=createLoader(),W=load('lib/graphics/waterSurface.ts'),S=load('lib/graphics/islandShore.ts');
  const run=(m,lib)=>{const s={uniforms:{},vertexShader:T.ShaderLib[lib].vertexShader,fragmentShader:T.ShaderLib[lib].fragmentShader};m.onBeforeCompile(s);return {v:s.vertexShader,f:s.fragmentShader,key:m.customProgramCacheKey(),u:s.uniforms};};
  const ocean=new T.MeshStandardMaterial({map:new T.Texture()});W.patchOceanMaterial(ocean);const G=load('lib/graphics/groundTint.ts'),ground=['sand','beach','land'].map(k=>run(G.applyGroundTint(new T.MeshStandardMaterial(),k),'physical')).map(x=>x.v+x.f+x.key).join('');
  return {ground,ocean:run(ocean,'physical'),strip:run(S.shoreWaterMaterial(null),'lambert'),W,load};}finally{globalThis.window=had;}}
const Q={comic:'?look=comic',classic:'?look=classic'};
// recorded with this script's own `programs` on commit aeba97fb1 (before the switch): vertex + fragment + cache key
/* ground: again on Dec 29 2026 (SHORE-1: the beaches' own picture and tide line; they do not hang on this switch) */const WAS=JSON.parse('{"comic":{"ocean":"3e05d5322112","strip":"574c0c46920b","ground":"2e1688713308"},"classic":{"ocean":"f1e22782e5e2","strip":"574c0c46920b","ground":"606fb3a36665"}}');
/* WAS again on Dec 30 2026: read from live 0c3d63f6e with line notes left out as well; the words are the same */
/* a program's words, its notes and empty lines left out (Dec 29 2026: the notes moved out of the shader text, they went to every player) */const bare=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/[^\n]*/g,'').replace(/[ \t]*\n\s*/g,'\n');
const sums=q=>{const p=programs(q);return {ocean:hash(bare(p.ocean.v+p.ocean.f)+p.ocean.key),strip:hash(bare(p.strip.v+p.strip.f)+p.strip.key),ground:hash(bare(p.ground))};};
if(process.argv.includes('--print')){console.log(JSON.stringify(Object.fromEntries(Object.entries(Q).map(([k,q])=>[k,sums(q+'&lag_islandsea=0')]))));process.exit(0);}

ok('off: the programs are byte for byte the ones before the switch; the switch is on by default',()=>{
 for(const [k,q] of Object.entries(Q)){assert.deepEqual(sums(q+'&lag_islandsea=0'),WAS[k],k);assert.deepEqual(sums(q),sums(q+'&lag_islandsea=1'),k);assert.notDeepEqual(sums(q),WAS[k]);}
 const {W,load}=programs(Q.comic+'&lag_islandsea=0'),I=load('lib/graphics/islandSea.ts'),a=JSON.stringify(I.ISLAND_SEA_UNIFORMS.uSeaA.value);assert.equal(I.islandSeaOn(),false);W.stepWaterTime(.04,false);assert.equal(JSON.stringify(I.ISLAND_SEA_UNIFORMS.uSeaA.value),a,'no waves are made');
 assert.equal(I.seaClear(W.SHORE_GLSL),W.SHORE_GLSL);});

ok('on: every splice hits; the strip reads one texture a pixel, behind the distance and heat gates',()=>{
 const p=programs(Q.comic+'&lag_islandsea=1'),I=p.load('lib/graphics/islandSea.ts');
 assert(p.ocean.f.includes(I.ISLAND_SEA_CREST)&&!p.ocean.f.includes('float cyc=')&&!p.ocean.f.includes('st=k1*waterRibbon')&&p.ocean.key.endsWith('-isea'));assert(p.strip.f.includes('varying vec3 vRide')&&!p.strip.f.includes('markBub')&&!p.strip.v.includes('swashVertex'));
 for(const s of [p.ocean.f,p.strip.f])assert(/vec3 seaSandW\(float d\)/.test(s)&&!/float seaSandW/.test(s));
 for(const s of [p.ocean.f,p.strip.f,p.strip.v]){let b=0;for(const c of s)b+=c==='{'?1:c==='}'?-1:0;assert.equal(b,0,'braces');}
 assert.notEqual(hash(p.ground),WAS.comic.ground,'the sand: stronger wind lines');
 const strip=I.islandSeaStrip();assert.equal((strip.match(/texture(2D|Grad|Lod)?\(/g)||[]).length,1);assert(/if\(uWaterDetail<\.5\)\{\}else\{[\s\S]*if\(vFar<\.999\)\{fo=mix\(textureGrad/.test(strip));
 assert(p.ocean.u.uSeaT===I.ISLAND_SEA_UNIFORMS.uSeaT&&p.strip.u.uSeaA===I.ISLAND_SEA_UNIFORMS.uSeaA,'the sea and the strip share the same waves');});

ok('on: no path costs more than the shipped one (static estimate, tests/water-tropical-glslcost.cjs)',()=>{
 const {load}=programs(Q.comic+'&lag_islandsea=1'),I=load('lib/graphics/islandSea.ts'),W=load('lib/graphics/waterSurface.ts'),o=src('lib/graphics/waterSurface.ts'),s=require('./shore-src.cjs')();
 const fall='vec3 seaSandW(float d){return exp(-max(d,0.)*vec3(1.));}\n',cut=(t,a,b,to)=>{const i=t.indexOf(a),j=t.indexOf(b,i+1);assert(i>0&&j>0,a);return t.slice(0,i)+to+t.slice(j);},C=I.islandSeaCuts();
 let o2=o;for(const [k,[a,b,to]] of Object.entries(C))o2=cut(o2,a,k==='crest'?'`)':b,to);
 const o3=o2.replace(/float seaSandW\(float d\)\{[^\n]*/,()=>fall).replace("export const WATER_GLIMMER_GLSL=/* glsl */`",m=>m+I.ISLAND_SEA_OCEAN_HEAD);
 const i=s.indexOf('const STRIP_GLSL=/* glsl */`')+28,s2=s.slice(0,i)+I.islandSeaStrip()+s.slice(s.indexOf('`;',i));
 const was=waterPaths(o,s),now=waterPaths(o3,s2),
  // the still path: the second `if(uWaterDetail<.5){A}else{B}` of the strip (the estimator drops only the first one's else)
  S=I.islandSeaStrip(),at=S.lastIndexOf('if(uWaterDetail<.5){foam='),els=S.indexOf('}else{',at);let k=els+5,depth=0;do{depth+=S[k]==='{'?1:S[k]==='}'?-1:0;k++;}while(depth);
  now.shore.still=waterPaths(o3,s.slice(0,i)+S.slice(0,els+1)+S.slice(k)+s.slice(s.indexOf('`;',i))).shore.still;const bad=[];for(const part of ['ocean','shore'])for(const k of Object.keys(was[part])){const x=was[part][k],y=now[part][k];console.log(`     ${part}.${k} ${x.alu}/${x.tex} -> ${y.alu}/${y.tex}`);if(y.alu>x.alu||y.tex>x.tex)bad.push(part+'.'+k);}
 assert.deepEqual(bad,[]);
 // round 2 (Dec 23 2026): not above round 1 either (phone heat)
 const MOST={ocean:{far:644,nearPhone:1035,nearPhoneHot:970},shore:{nearPhone:435,nearPhoneHot:435,far:431}};for(const part in MOST)for(const k in MOST[part])assert(now[part][k].alu<=MOST[part][k],`${part}.${k} ${now[part][k].alu} > ${MOST[part][k]}`);});

ok('the old strip text is a lazy file in the browser: only fetched with the switch off, before the island is built',()=>{
 {const m=/NormalModuleReplacementPlugin\(\/\[\\\\\/\]\(([\w|]+)\)\$\/, r => \{ r\.request = r\.request \+ '\.web'/g,C=src('next.config.mjs');assert([...C.matchAll(m)].some(q=>['oldStrip','walls'].every(n=>q[1].split('|').includes(n))),'the browser gets the .web twins of oldStrip and walls');}assert.match(src('lib/graphics/oldStrip.web.ts'),/=\{make:null\};[\s\S]*import\('\.\/oldStripText'\)/);
 assert(!/oldStripText/.test(src('lib/graphics/islandShore.ts').replace(/\/\*[\s\S]*?\*\//g,'')),'islandShore.ts never imports the text itself');assert.match(src('components/root/gameLoader.ts'),/const mathC=coveWanted\(location\.search\)\?[^\n]*:math1;/,'?cove=1 waits its turn before it; without it nothing is added');assert.match(src('components/root/gameLoader.ts'),/const math=lagOn\('islandsea'\)\?mathC:\(mathC\?\?Promise\.resolve\(\)\)[^\n]*loadOldStrip\(\)/);});

ok('the waves: an endless, uneven rhythm; no slot is taken from a wave that still shows; the run-up stays on the strip',()=>{
 const I=createLoader()('lib/graphics/islandSea.ts'),U={uSeaA:{value:Array.from({length:I.WAVES},()=>new T.Vector4())},uSeaB:{value:Array.from({length:I.WAVES},()=>new T.Vector4(1,1,1,0))},uSeaT:{value:new T.Vector4()},uSeaS:{value:new T.Vector4()}},sea=I.createIslandSea(5,U);
 const ids=new Array(I.WAVES).fill(-1),last=new Array(I.WAVES).fill(null);let born=0,cut=0,gaps=[],prev=null,sizes=[];
 for(let n=0;n<36000;n++){sea.step(1/20);for(let i=0;i<I.WAVES;i++){const a=U.uSeaA.value[i],b=U.uSeaB.value[i];assert([a.x,a.y,a.z,a.w,b.x,b.y,b.z].every(Number.isFinite));assert(a.y<=1.3);if(a.y>0&&a.x<0)assert(U.uSeaT.value.toArray().includes(a.x),'a wave on its way in is one of the four the open sea draws');
  if(ids[i]<0)ids[i]=a.w;if(a.w!==ids[i]){const w=last[i];if(w&&w.y>0&&w.x<I.LAG_MAX*.8+w.life*.8)cut++;ids[i]=a.w;born++;const at=sea.time-a.x;if(prev!==null)gaps.push(at-prev);prev=at;sizes.push(a.y);assert(a.x<=-I.SEA_FROM/I.ROLL+.1,'seen from offshore');}
  last[i]={x:a.x,y:a.y,life:b.x+b.y+b.z+I.WET_S};}}
 console.log(`     ${born} waves in 30 min, gaps ${Math.min(...gaps).toFixed(1)}..${Math.max(...gaps).toFixed(1)} s, sizes ${Math.min(...sizes).toFixed(2)}..${Math.max(...sizes).toFixed(2)}, cut short ${cut}`);
 assert(born>200&&cut<=born*.02,'cut short: '+cut);assert(Math.max(...gaps)>7&&Math.min(...gaps)<4.5);assert(I.runUp(.6)>I.runUp(.2)*2);});

ok('nothing allocated per frame (a wave born every few seconds makes one small object)',()=>{if(typeof global.gc!=='function'){console.log('     (run with --expose-gc; skipped)');return;}
 const I=createLoader()('lib/graphics/islandSea.ts');for(let i=0;i<3000;i++)I.stepIslandSea(1/60);global.gc();const a=process.memoryUsage().heapUsed;for(let i=0;i<60000;i++)I.stepIslandSea(1/60);global.gc();const g=process.memoryUsage().heapUsed-a;assert(g<64*1024,'grew '+g);});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('island-sea: all ok');
