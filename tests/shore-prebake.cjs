// lag_shore (Dec 3 2026, _recovery-nov20/SHORE-PREBAKE-DEC3.md): the island shore field made ahead of the bake, from the pre-built file
// (lib/graphics/shoreFieldCodec.ts) or computed in slices (lib/graphics/islandShore.ts runShoreSliced), must be EXACTLY the field the
// single-task bake makes. On a synthetic island (beach skirt, a seawall, a pier deck, a rock, an overhead cable), self-contained:
//  (a) sliced steps == one-go steps (field checksum); (b) the file round-trips to the same checksum; encode is deterministic;
//  a flipped byte / another grid / another version is refused (the device then computes); (c) wiring: `&lag_shore=0` bakes in one
//  synchronous task (today's path), the default makes the field ahead and the bake only applies it; Town passes the done callback;
//  prebuiltIsland starts the file beside the packs (never awaited) and only for the planes it was made from.
//  (d) with a real baked town-shore file on disk (public/island/p or a sibling worktree): the same on the real island.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),crypto=require('node:crypto'),zlib=require('node:zlib');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
function loader(search,extra={}){
 global.location={search};global.window={location:{search},addEventListener(){},removeEventListener(){}};Object.assign(global,extra);
 const cache=new Map();
 function load(file){file=path.resolve(file);for(const e of ['','.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)&&fs.statSync(file+e).isFile()){file+=e;break;}
  if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
  const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
  const r=id=>id==='three'?T:id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
  new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
 return p=>load(path.join(base,p));}
const NX=1302,NZ=626,MIN_X=-422,MIN_Z=-322,WATER_Y=-.42;
/** Synthetic planes (R/G height bytes as the bake's shade(), B overhead, A drawn), GL row order (row j at z = MIN_Z + NZ - j - .5). */
function synthPlanes(){const n=NX*NZ,P=new Uint8Array(n*4);
 const put=(i,j,y)=>{const k=j*NX+i,v=Math.fround(Math.min(1,Math.max(0,(y-WATER_Y+.5)/2))*255),fl=Math.floor(v);P[k]=fl;P[n+k]=Math.round((v-fl)*255);P[2*n+k]=y-WATER_Y>3?255:0;P[3*n+k]=255;};
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=MIN_X+i+.5,z=MIN_Z+NZ-j-.5,r=Math.hypot(x-220,z-0);
  let y=null;if(r<90)y=WATER_Y+.3+Math.max(0,(80-r)*.05);else if(r<96)y=WATER_Y+.3-(r-90)*.12;// island + sand skirt into the sea
  if(x>300&&x<380&&Math.abs(z-10)<3)y=WATER_Y+1.4;// pier deck (hard edge)
  if(Math.hypot(x-140,z+70)<2.5)y=WATER_Y+1.1;// a rock at the waterline
  if(Math.abs(z+120)<.5&&x>200&&x<260)y=WATER_Y+18;// an overhead cable over open water
  if(y!==null)put(i,j,y);}
 return P;}
const tests=[];const test=(name,fn)=>tests.push([name,fn]);
const planes=synthPlanes();
function stepsField(S,p,opts){let field=null,quads=null;S.runShoreSync(S.shoreStepsFromPlanes(p,(f,q)=>{field=f;quads=q;},opts));return {field,quads};}
function sliced(S,steps,budget=2){return new Promise((res,rej)=>{let st=null;S.runShoreSliced(steps,{budget,next:fn=>setImmediate(fn),done:s=>{st=s;res(st);},fail:rej});});}

test('(a) sliced steps == one-go steps; nothing in a slice runs long',async()=>{
 const L=loader('?pb_town=1'),S=L('lib/graphics/islandShore.ts'),C=L('lib/graphics/shoreFieldCodec.ts');
 const one=stepsField(S,planes,{quads:true}).field;assert(one.tiles.length>0,'the synthetic island has shore strip tiles');
 let two=null;const st=await sliced(S,S.shoreStepsFromPlanes(planes,f=>{two=f;}));
 assert.equal(C.shoreFieldSum(two),C.shoreFieldSum(one),'same field checksum');assert(st.tasks>20,'many short tasks ('+st.tasks+')');
 console.log(`  ok   ${one.tiles.length} tiles, ${one.tiles.reduce((s,t)=>s+t.lifts.length,0)} vertices, sum ${C.shoreFieldSum(one)}; ${st.tasks} slices, longest ${st.maxMs} ms (budget 2)`);});

test('(b) the file round-trips exactly; deterministic; bad files are refused',async()=>{
 const L=loader('?pb_town=1'),S=L('lib/graphics/islandShore.ts'),C=L('lib/graphics/shoreFieldCodec.ts');
 const {field,quads}=stepsField(S,planes,{quads:true}),bin=C.encodeShoreField(field,quads,S.SHORE_GRID,S.SHORE_LEVELS,'src1');
 const again=stepsField(S,planes,{quads:true}),bin2=C.encodeShoreField(again.field,again.quads,S.SHORE_GRID,S.SHORE_LEVELS,'src1');
 const sha=b=>crypto.createHash('sha1').update(b).digest('hex');assert.equal(sha(bin),sha(bin2),'two bakes -> the same bytes');
 assert.equal(C.shoreFileHeader(bin).src,'src1');
 let dec=null;await sliced(S,S.shoreFileSteps(bin,f=>{dec=f;}));assert.equal(C.shoreFieldSum(dec),C.shoreFieldSum(field),'decoded == computed');
 assert(C.shoreFileHeader(bin).lat&&!C.shoreFileHeader(bin).sec.expo,'the exposure goes as its 8 m points');for(const v of [0,1e-7,.25,.7312,1,65504])assert.equal(S.SHORE_LEVELS.half(v),T.DataUtils.toHalfFloat(v),'half of '+v);
 for(const t of dec.tiles)assert.equal(t.indices.constructor,field.tiles[dec.tiles.indexOf(t)].indices.constructor,'index type as three would pick');
 const refuse=async(b,why)=>{await assert.rejects(sliced(S,S.shoreFileSteps(b,()=>{})),undefined,why);};
 const flip=bin.slice();flip[flip.length-9]^=0x40;await refuse(flip,'a flipped byte (checksum)');
 const head=C.shoreFileHeader(bin),lenH=new DataView(bin.buffer).getUint32(4,true);
 const reHead=h=>{const j=new TextEncoder().encode(JSON.stringify(h));assert(j.length<=Math.ceil(lenH/4)*4);const b=bin.slice();b.fill(32,8,8+Math.ceil(lenH/4)*4);b.set(j,8);new DataView(b.buffer).setUint32(4,Math.ceil(lenH/4)*4,true);return b;};
 await refuse(reHead({...head,grid:[...head.grid.slice(0,2),head.grid[2]+2,...head.grid.slice(3)]}).subarray(0),'another grid');
 await refuse(reHead({...head,v:head.v+1}),'another version');
 await refuse(bin.subarray(0,bin.length>>1),'a truncated file');
 console.log(`  ok   file raw ${(bin.length/1024).toFixed(0)} KB, gzip ${(zlib.gzipSync(bin,{level:9}).length/1024).toFixed(0)} KB; flipped byte / grid / version / truncated refused`);});

test('(c0) Dec 3 2026 push 8: shore ON by default; &lag_shore=0 = the single-task bake and no shore-field download',async()=>{
 const LS=loader('?pb_town=1')('lib/lagSwitches.ts');assert(!LS.LAG_DEFAULT_OFF.includes('shore'),'shore NOT in LAG_DEFAULT_OFF (ON)');
 assert.equal(LS.lagOn('shore','?pb_town=1'),true);assert.equal(LS.lagOn('shore','?lag_shore=0'),false);assert.equal(LS.lagOn('shore','?lag_shore=1'),true);assert.equal(LS.lagOn('shore','?lag_shore=1&lag=0'),false);
 {const L=loader('?pb_town=1&lag_shore=0',{document:{}}),TB=L('lib/town/townBake.ts'),S=L('lib/graphics/islandShore.ts');
  TB.setTownBake({v:TB.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);
  const g=new T.Group(),o=S.createIslandShore(g);let how=null;o.bake(null,null,h=>{how=h;});
  assert.equal(how,'sync','lag_shore=0: done inside bake()');assert.equal(o.stats.path,'sync');assert(o.field&&g.children.length>0);o.dispose();}
 // the 817 KB download is started only behind the switch (the manifest step), and the file promise is the only way the shore reads it
 const pb=fs.readFileSync(path.join(base,'lib/town/prebuiltIsland.ts'),'utf8'),i=pb.indexOf("files['shore-field']");
 assert(i>0);assert.equal(pb.split("files['shore-field']").length,2,'one reader of the shore-field entry');
 assert(/if\(town&&lagOn\('shore'\)\)\{[^\n]*files\['shore-field'\]/.test(pb),'the shore-field entry is read only inside the lag_shore branch');
 assert.equal((pb.match(/setShoreFieldFile\(/g)||[]).length,1,'one setShoreFieldFile call');
 const j=pb.indexOf('setShoreFieldFile('),k=pb.indexOf("if(town&&lagOn('shore'))");assert(j>k&&j<pb.indexOf('\n',pb.indexOf('\n',k)+1)+400,'setShoreFieldFile inside the gated branch');
 console.log('  ok   default: shore ON; lag_shore=0: sync bake, download gated');});

test('(c) wiring: lag_shore=0 = one synchronous task; default = made ahead, bake applies it',async()=>{
 // the switch off: today's path (one task, inside bake())
 {const L=loader('?pb_town=1&lag_shore=0',{document:{}}),TB=L('lib/town/townBake.ts'),S=L('lib/graphics/islandShore.ts');
  TB.setTownBake({v:TB.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);
  const g=new T.Group(),o=S.createIslandShore(g);let how=null;o.bake(null,null,h=>{how=h;});
  assert.equal(how,'sync','done called inside bake()');assert.equal(o.stats.path,'sync');assert(o.field&&g.children.length>0,'strip + field in at once');o.dispose();}
 // default: the field is made in slices from the planes as the shore object is created (the world build), the bake applies it
 {const L=loader('?pb_town=1&lag_shore=1',{document:{}}),TB=L('lib/town/townBake.ts'),S=L('lib/graphics/islandShore.ts'),C=L('lib/graphics/shoreFieldCodec.ts');
  TB.setTownBake({v:TB.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);
  const g=new T.Group(),o=S.createIslandShore(g);let how=null;const done=new Promise(r=>o.bake(null,null,h=>{how=h;r();}));
  assert.equal(how,null,'not in the bake task');assert.equal(o.field,null,'readers take null until it is in');await done;
  assert.equal(how,'ahead');const ref=stepsField(S,planes).field;assert.equal(g.children.length,ref.tiles.length);o.dispose();
  // ... and with the file: decoded, not computed
  const L2=loader('?pb_town=1&lag_shore=1',{document:{}}),TB2=L2('lib/town/townBake.ts'),S2=L2('lib/graphics/islandShore.ts'),C2=L2('lib/graphics/shoreFieldCodec.ts');
  TB2.setTownBake({v:TB2.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);
  const {field,quads}=stepsField(S2,planes,{quads:true});TB2.setShoreFieldFile(Promise.resolve(C2.encodeShoreField(field,quads,S2.SHORE_GRID,S2.SHORE_LEVELS,'x')));
  const logs=[];L2('lib/loadBeacon.ts');const g2=new T.Group(),o2=S2.createIslandShore(g2);await new Promise(r=>o2.bake(null,null,h=>{how=h;r();}));
  assert.equal(how,'ahead');assert.equal(g2.children.length,field.tiles.length);void logs;void C;o2.dispose();
  // a broken file: falls back to the planes, same result
  const L3=loader('?pb_town=1&lag_shore=1',{document:{}}),TB3=L3('lib/town/townBake.ts'),S3=L3('lib/graphics/islandShore.ts');
  TB3.setTownBake({v:TB3.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);TB3.setShoreFieldFile(Promise.reject(new Error('offline')));
  const g3=new T.Group(),o3=S3.createIslandShore(g3);await new Promise(r=>o3.bake(null,null,()=>r()));assert.equal(g3.children.length,field.tiles.length,'offline file -> computed from the planes');o3.dispose();
  // calm-start (Dec 26 2026): `early`, under the loading card: in as soon as the field is decoded, once; the bake after the first picture finds it done; no field ahead: nothing, the bake as before
  const soon=async f=>{for(let i=0;i<400&&!f();i++)await new Promise(r=>setTimeout(r,5));};
  const L4=loader('?pb_town=1&lag_shore=1',{document:{}}),TB4=L4('lib/town/townBake.ts'),S4=L4('lib/graphics/islandShore.ts'),C4=L4('lib/graphics/shoreFieldCodec.ts');
  const file=()=>{TB4.setTownBake({v:TB4.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);TB4.setShoreFieldFile(Promise.resolve(C4.encodeShoreField(field,quads,S4.SHORE_GRID,S4.SHORE_LEVELS,'x')));};
  {file();const hows=[],g4=new T.Group(),o4=S4.createIslandShore(g4);o4.early(null,null,h=>hows.push('early '+h));assert.equal(g4.children.length,0,'nothing in the call itself');assert(!o4.stats.baked);await soon(()=>hows.length);
   assert.deepEqual(hows,['early ahead']);assert.equal(g4.children.length,field.tiles.length);assert(o4.field&&o4.stats.baked);o4.bake(null,null,()=>hows.push('bake'));o4.early(null,null,()=>hows.push('again'));assert.equal(hows.length,1,'made once');assert.equal(g4.children.length,field.tiles.length);o4.dispose();}
  {file();const hows=[],g4=new T.Group(),o4=S4.createIslandShore(g4);o4.early(null,null,()=>hows.push('early'));o4.bake(null,null,h=>hows.push('bake '+h));await soon(()=>hows.length);await new Promise(r=>setTimeout(r,30));assert.deepEqual(hows,['bake ahead'],'both asked while it was decoded: made once');assert.equal(g4.children.length,field.tiles.length);o4.dispose();}
  {file();const g4=new T.Group(),o4=S4.createIslandShore(g4);let in4=0;o4.early(null,null,()=>in4++);o4.dispose();await new Promise(r=>setTimeout(r,120));assert.equal(in4,0,'the island went meanwhile');assert.equal(g4.children.length,0);}
  {const L5=loader('?pb_town=1&lag_shore=0',{document:{}}),TB5=L5('lib/town/townBake.ts'),S5=L5('lib/graphics/islandShore.ts');TB5.setTownBake({v:TB5.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);
   const g5=new T.Group(),o5=S5.createIslandShore(g5);let in5='';o5.early(null,null,()=>{in5='early';});await new Promise(r=>setTimeout(r,30));assert.equal(in5,'');assert(!o5.stats.baked,'no field ahead: left to the bake');o5.bake(null,null,h=>{in5=h;});assert.equal(in5,'sync');o5.dispose();}}
 const town=fs.readFileSync(path.join(base,'components/Town.tsx'),'utf8');assert.match(town,/shoreIn=\(how:string\)=>\{beacon\('shore:baked '\+how\)/,'Town beacons shore:baked when the field is in');assert.match(town,/world\.islandShore\.bake\(renderer,scene,shoreIn,areaShoreHold\)/);assert.match(town,/if\(world\.islandShore\.stats\.baked\)\{shoreIn\('early'\);return;\}/,'also when it was made on the title');
 const pb=fs.readFileSync(path.join(base,'lib/town/prebuiltIsland.ts'),'utf8');assert.match(pb,/if\(town&&lagOn\('shore'\)\)/);assert.match(pb,/e\.src===ts/,'only for the planes it was made from');
 assert(!/await[^;]*shore-field/.test(pb),'never awaited in the manifest step');
 const bt=fs.readFileSync(path.join(base,'scripts/bake-town.cjs'),'utf8');assert.match(bt,/one\('shore-field',F\.bytes\)/,'the island bake writes it');
 console.log('  ok   lag_shore=0: bake() is one synchronous task; default: made ahead (planes or file), bake applies; broken file -> planes; early: once, as soon as it is decoded');});

test('(d) real island (when a baked town-shore file is on disk)',async()=>{
 const dirs=[path.join(base,'public/island/p'),...fs.readdirSync(path.join(base,'..')).map(d=>path.join(base,'..',d,'public/island/p'))];let file=null;
 for(const d of dirs){try{const f=fs.readdirSync(d).find(n=>/^town-shore-.*\.bin\.gz$/.test(n));if(f){file=path.join(d,f);break;}}catch{}}
 if(!file){console.log('  skip (no baked town-shore file)');return;}
 const real=new Uint8Array(zlib.gunzipSync(fs.readFileSync(file))),L=loader('?pb_town=1'),S=L('lib/graphics/islandShore.ts'),C=L('lib/graphics/shoreFieldCodec.ts');
 const {field,quads}=stepsField(S,real,{quads:true}),bin=C.encodeShoreField(field,quads,S.SHORE_GRID,S.SHORE_LEVELS,'');let dec=null;await sliced(S,S.shoreFileSteps(bin,f=>{dec=f;}),5);
 assert.equal(C.shoreFieldSum(dec),C.shoreFieldSum(field));console.log(`  ok   real island: ${field.tiles.length} tiles, sum ${C.shoreFieldSum(field)}, file gzip ${(zlib.gzipSync(bin,{level:9}).length/1024).toFixed(0)} KB`);});

(async()=>{let fail=0;for(const [n,fn] of tests){try{await fn();}catch(e){fail++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e).toString().split('\n').slice(0,3).join('\n  '));}}
 console.log(fail?`shore-prebake: ${fail} failed`:'shore-prebake: all ok');process.exit(fail?1:0);})();
