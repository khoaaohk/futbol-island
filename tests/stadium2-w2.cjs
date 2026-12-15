#!/usr/bin/env node
// week-W2 (Dec 14 2026, WEEK-AUDIT-DEC14 O1 / O7 / O2 / O3): load + draw work of the new stadium, pinned in Node.
//  O1 the bowl's meshes after the first frame for a far start (s2DeferWanted, s2Slicer, mountStadium2__steps = mountStadium2), the
//     approach / map / train / near-start paths finish it before a frame is drawn (source pins: the frame loop calls them before render);
//  O2 the switch-on pointer read once a page, the gate's failure answers unchanged;
//  O3 the inside trim: each family hidden only while the view is inside and the camera under the rim, restored over the rim / outside;
//     inside drawn set (and so shadow casters) is a subset of the outside one;
//  O5 the release keeper balanced over 3 simulated visits (no double make / drop, nothing used after it is let go).
// usage: node tests/stadium2-w2.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
const box={console,Math,performance,setTimeout,clearTimeout,URLSearchParams,Float32Array,Uint16Array,Uint32Array,Int32Array,Uint8Array,Int8Array,Int16Array,Array,Object,Map,Set,WeakMap,Promise,Error,JSON,Number,String,Symbol};
function load(file,sandbox){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}const key=file+(sandbox?'#own':'');if(cache.has(key))return cache.get(key).exports;const m={exports:{}};cache.set(key,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const ctx=sandbox?Object.assign(sandbox,{module:m,exports:m.exports,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))}):{...box,module:m,exports:m.exports,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))};
 vm.runInNewContext(out,ctx);return m.exports;}
let failed=0;const tests=[];const ok=(n,f)=>tests.push([n,f]);
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const M=load(path.join(base,'lib/town/stadium2/mount.ts')),T=require(require.resolve('three',{paths:[base]})),Land=load(path.join(base,'lib/town/stadium2Land.ts'));
const SQUARE={x:103,z:-20},ARRIVAL=Land.S2_ARRIVAL;

// ---------------- O1 ----------------
ok('O1 defer rule: far start (the square) deferred; near start, plaza arrival, inside, `from=`, Node / bake: today\'s path',()=>{
 assert.ok(M.s2WallDist(SQUARE.x,SQUARE.z)>M.S2_DEFER_FAR_M,'square '+M.s2WallDist(SQUARE.x,SQUARE.z).toFixed(0));
 assert.equal(M.s2DeferWanted(SQUARE,'',true),true);
 assert.equal(M.s2DeferWanted(SQUARE,'',false),false,'no browser (bake / Node) = sync');
 assert.equal(M.s2DeferWanted(SQUARE,'?from=stadium',true),false,'a from= return starts where it says');
 assert.equal(M.s2DeferWanted(ARRIVAL,'',true),false,'resume on the plaza (s2SpotGuard moves an inside spot here)');
 assert.equal(M.s2DeferWanted({x:-287.5,z:-53.5},'',true),false,'inside the bowl');
 assert.equal(M.s2DeferWanted({x:-125,z:-50},'',true),false,'east square (80 m) = near');
 assert.equal(M.s2DeferWanted(null,'',true),false);
 assert.ok(M.S2_MOUNT_NOW_M<M.S2_DEFER_FAR_M,'the approach trigger lies inside the defer ring');});
ok('O1 the generator builds exactly what mountStadium2 builds',()=>{
 const paint=new T.MeshStandardMaterial(),a=M.mountStadium2({paintMaterial:paint,platform:false});const g=M.mountStadium2__steps({paintMaterial:paint,platform:false});let r,n=0;while(!(r=g.next()).done)n++;const b=r.value;
 assert.ok(n>20,'yields '+n);assert.deepEqual(b.stats,a.stats);assert.equal(b.meshes.length,a.meshes.length);
 for(let i=0;i<a.meshes.length;i++){assert.equal(b.meshes[i].name,a.meshes[i].name);const pa=a.meshes[i].geometry.getAttribute('position').array,pb=b.meshes[i].geometry.getAttribute('position').array;assert.equal(pb.length,pa.length);for(let k=0;k<pa.length;k+=97)assert.equal(pb[k],pa[k]);}
 assert.equal(b.colliders.length,a.colliders.length,'colliders (lazy getter) unchanged');});
ok('O1 slicer: mocked clock -> every slice stops at the budget; finish() drains; done once',()=>{
 let t=0,steps=0;function* gen(){for(let i=0;i<100;i++){t+=1;steps++;yield;}}const s=M.s2Slicer(gen(),()=>t,8);let k=0;
 while(!s.slice())k++;assert.ok(k>=10&&k<=13,'slices '+k);assert.ok(s.stats().longest<=8,'longest '+s.stats().longest);assert.equal(steps,100);assert.equal(s.finish(),true);
 const s2=M.s2Slicer(gen(),()=>t,8);s2.slice();assert.equal(s2.finish(),true);assert.equal(s2.done,true);});
ok('O1 slicer on the real build (Node clock): many slices; report the longest indivisible step',()=>{
 const g=M.mountStadium2__steps({paintMaterial:new T.MeshStandardMaterial(),platform:false}),s=M.s2Slicer(g);let k=1;while(!s.slice())k++;const st=s.stats();
 console.log('     real build: '+st.slices+' slices of <= '+M.S2_SLICE_MS+' ms + the longest step; longest slice '+st.longest.toFixed(1)+' ms (s2Parts is one step: parts.ts)');
 assert.ok(st.slices>=8,'slices '+st.slices);});
ok('O1 source pins: world.ts hands the paint map + baked data (no new bytes there); s2World paths',()=>{
 const w=read('lib/town/world.ts'),m=read('lib/town/stadium2/mount.ts');
 assert.match(w,/s2m\.s2World\(town,paintMaterials,textures,materials,stadiumGateSign,stadiumRoofs,obstacles,beacon,bakedData\)/);
 assert.doesNotMatch(w,/\[\.\.\.paintMaterials\.values\(\)\]\[0\],textures,materials,stadiumGateSign/);
 assert.match(m,/if\(!deferred\)run\.finish\(\);/,'near start: built in the world build as before');
 assert.match(m,/if\(!real\)\{if\(Math\.min\(s2WallDist\(px,pz\),s2WallDist\(cx,cz\)\)<S2_MOUNT_NOW_M\)finish\('near'\)/,'approach: in the frame (roof update runs before render)');
 assert.match(m,/prepareStep:\(r,c,sc\)=>\{finish\('ask'\);/,'map / train ask: built at once');
 assert.match(m,/\{if\(!all&&m\.pending\?\.\(\)\)return;/,'near warm without an ask does not force it');
 assert.match(m,/if\(!\(S2_BAKED_COLLIDERS&&baked\)\)\{for\(const c of s2Colliders\(\)\)obstacles\.push/,'colliders before the grids (device build / bake)');
 const town=read('components/Town.tsx'),iR=town.indexOf('world.stadiumRoofs.update('),iP=town.indexOf('h.prepTick(renderer,camera,scene'),iD=town.indexOf('try{renderer.render(scene,camera);}');
 assert.ok(iR>0&&iP>iR&&iD>iP,'roof update and prepTick run before the frame\'s render');});
ok('O1b the switch-on bake carries the bowl\'s colliders (skipped on the pre-built path only)',()=>{
 const ptr=path.join(base,'public/island/current-s2.json');let dir=null;try{const j=JSON.parse(fs.readFileSync(ptr,'utf8'));dir=path.join(base,'public/island',j.comic,'packs/gameplay.json');}catch{}
 if(!dir||!fs.existsSync(dir)){console.log('     (no local s2 bake: checked on comics2-d4d21eebce by week-w2/check-colliders.cjs: 419 / 419)');return;}
 const f=JSON.parse(fs.readFileSync(dir,'utf8')).fields.obstacles,P=load(path.join(base,'lib/town/stadium2/parts.ts'));let miss=0;
 for(const c of [...P.s2Colliders(),...M.S2_STORE_BOXES]){let hit=false;for(let i=0;i<f.n&&!hit;i++)hit=Math.abs(f.cols.x[i]-c.x)<1e-3&&Math.abs(f.cols.z[i]-c.z)<1e-3&&Math.abs(f.cols.w[i]-c.w)<1e-3&&Math.abs(f.cols.d[i]-c.d)<1e-3;if(!hit)miss++;}
 assert.equal(miss,0);});

// ---------------- O2 ----------------
ok('O2 pointer fetched once a page (gate + other readers); failure answers unchanged',async()=>{
 const run=async(resp)=>{const sb={...box,location:{search:''},window:undefined};let n=0;sb.fetch=async u=>{n++;if(resp==='throw')throw new Error('x');return resp;};
  const L=load(path.join(base,'lib/town/stadium2Land.ts'),sb);cache.delete(path.join(base,'lib/town/stadium2Land.ts')+'#own');
  const g=await L.stadium2BakeGate(L.s2PointerFetch,'comic','');const c=()=>{};await L.s2Pointer().catch(c);await L.s2Pointer().catch(c);await L.s2PointerFetch('/island/current-s2.json').catch(c);return {g,n,off:!!sb.__fiStadium2Off};};
 const good=await run({ok:true,json:async()=>({comic:'comics2-abc'})});assert.equal(good.n,1);assert.equal(good.g.on,true);assert.equal(good.off,false);
 const miss=await run({ok:false,json:async()=>null});assert.equal(miss.n,1);assert.deepEqual([miss.g.on,miss.g.why,miss.off],[false,'no pointer',true]);
 const thr=await run('throw');assert.equal(thr.n,1);assert.deepEqual([thr.g.on,thr.g.why,thr.off],[false,'fetch failed',true]);
 const bad=await run({ok:true,json:async()=>{throw new Error('bad');}});assert.deepEqual([bad.g.on,bad.g.why,bad.off],[false,'fetch failed',true]);
 const nolook=await run({ok:true,json:async()=>({classic:'x'})});assert.deepEqual([nolook.g.on,nolook.g.why],[false,'no comic bake']);
 assert.match(read('lib/town/stadium2Land.ts'),/stadium2BakeGate\(S2_PTR_SHARE\?s2PointerFetch:/);});

// ---------------- O3 ----------------
const P2=load(path.join(base,'lib/town/stadium2/layout.ts')).s2Params(),HORIZON=P2.baseY+P2.outer.top+P2.outer.parapet;
function scene(){const sc=new T.Scene(),g=new T.BoxGeometry(1,1,1),mk=(n,x,z,parent)=>{const m=new T.Mesh(g,new T.MeshStandardMaterial());m.name=n;m.position.set(x,1,z);m.castShadow=true;m.updateMatrixWorld(true);(parent||sc).add(m);return m;};
 const trains=new T.Group();trains.name='island-line-trains';sc.add(trains);
 const fam={shore:mk('island-shore-water',-300,0),sandy:mk('continuous-sandy-shore',-260,10),found:mk('curved-island-foundation',-250,-80),train:mk('train-a',-320,-90,trains),
  west9:mk('island-chunk--9:-1:Mat:abc:true',-340,-25),west10:mk('island-chunk--10:-2:Mat:abc:false',-345,-50),
  keepGrass:mk('interior-island-grass',-300,-10),keepGround:mk('island-grounding',-250,-60),keepW8:mk('island-chunk--8:-1:Mat:abc:true',-360,-25),keepCat:mk('train-catenary',-300,-100),bowl:mk('stadium2-inner',-287.5,-53.5),player:mk('player',-240,-33)};
 return {sc,fam,chunks:[fam.west9,fam.west10,fam.keepW8]};}
ok('O3 family rule (A/B picked): trimmed vs kept',()=>{
 for(const [n,p] of [['island-shore-water',''],['continuous-sandy-shore',''],['curved-island-foundation',''],['island-chunk--9:-2:X:y:true',''],['island-chunk--11:0:X',''] ])assert.equal(M.s2InsideTrimmed(n,p),true,n);
 for(const [n,p] of [['interior-island-grass','interior-island-grass-tiles'],['island-grounding',''],['train-catenary','train-tunnel'],['island-chunk--8:-1:X:y:true',''],['island-chunk--6:-2:X',''],['decals-main-island-tufts','decals-main-island'],['decals-main-island-stones','decals-main-island'],['stadium2-inner',''],['player',''],['train-a','island-line-trains']])assert.equal(M.s2InsideTrimmed(n,p),false,n);});
ok('O3 inside + camera under the rim: trimmed hidden; over the rim / outside / leaving: restored; inside set (and shadow casters) subset of outside',()=>{
 const {sc,fam,chunks}=scene();const all=Object.values(fam),vis=()=>new Set(all.filter(m=>m.visible)),cast=()=>new Set(all.filter(m=>m.visible&&m.castShadow));
 let view='outside';M._s2Test.setView(()=>view);const step=M.f1Setup(chunks,{x:-287.5,z:-53.5},()=>{});const cam=M._s2Test.cam;
 Object.assign(cam,{x:-240,y:P2.baseY+9,z:-33,px:-240,py:P2.baseY+4,pz:-33});step();const out=vis(),outC=cast();assert.equal(out.size,all.length);
 view='inside';step();const inn=vis();for(const k of ['shore','sandy','found','west9','west10'])assert.equal(fam[k].visible,false,k+' hidden inside');
 for(const k of ['keepGrass','keepGround','keepW8','keepCat','bowl','player','train'])assert.equal(fam[k].visible,true,k+' kept');
 for(const m of inn)assert.ok(out.has(m),'inside drawn set is a subset');for(const m of cast())assert.ok(outC.has(m),'inside casters subset');
 cam.y=HORIZON+.5;step();for(const k of ['shore','sandy','west9'])assert.equal(fam[k].visible,true,k+' back over the rim (upper tiers looking over)');
 cam.y=P2.baseY+9;step();assert.equal(fam.shore.visible,false);view='outside';step();assert.equal(vis().size,all.length,'leaving restores all');
 view='inside';step();view='air';step();assert.equal(vis().size,all.length,'air view restores all');M._s2Test.setView(()=>'away');});
ok('O3 the A/B evidence (week-w2/ab-*.json, if present): 0 changed px for every trimmed family except west9 <= 1 px',()=>{
 for(const e of ['chrome','webkit']){const f=path.join(base,'../_recovery-nov20/stadium/week-w2/ab-'+e+'.json');if(!fs.existsSync(f))continue;const j=JSON.parse(fs.readFileSync(f,'utf8'));
  for(const [v,row] of Object.entries(j)){if(!row.shore)continue;assert.equal(row.shore[1]+row.sandy[1],0,e+' '+v+' shore + sandy');assert.ok(row.west9[1]<=1,e+' '+v+' west9 '+row.west9[1]);}}});

// ---------------- O5 ----------------
ok('O5 keeper: 3 simulated visits square -> seat -> square: makes / drops balanced, never double, nothing used after drop',()=>{
 let held=null,makes=0,drops=0,uses=0,pending=[];const k=M.s2Keeper(()=>!!held,()=>{assert.equal(held,null,'no double make');held={alive:true};makes++;},()=>{assert.ok(held&&held.alive,'no double drop');held.alive=false;held=null;drops++;});
 const later=f=>pending.push(f),flush=()=>{const p=pending;pending=[];for(const f of p)f();},use=()=>{if(held){assert.ok(held.alive,'use after drop');uses++;}};
 const walk=[308,290,262,240,200,150,60,0,0,60,150,240,250,262,300,308];
 for(let v=0;v<3;v++)for(const d of walk){k(d,later);k(d,later);use();if(d%2===0)flush();}flush();
 assert.equal(makes,3);assert.equal(drops,3);assert.equal(held,null,'let go at the square');assert.ok(uses>0);
 assert.ok(M.S2_RELEASE_M>=260&&M.S2_RELEASE_HYST>0);});
ok('O5 source pins: concourse + store fronts go through the keeper / the distance rule; the bowl itself is never let go',()=>{
 const m=read('lib/town/stadium2/mount.ts');assert.match(m,/if\(S2_RELEASE\)ccKeep\(s2WallDist\(px,pz\)\)/);assert.match(m,/else if\(s&&d>S2_RELEASE_M\)\{s\.dispose\(\);s=null;/);
 assert.match(m,/if\(!S2_RELEASE\)void import\('\.\/storeFronts'\)\.then\(sfMount\)/);assert.doesNotMatch(m,/real\.dispose\(\);real=null/);});
ok('night-A: the first idle slice waits for the player to stand still (or 240 m from the wall); later slices never wait; near = at once',()=>{
 const m=read('lib/town/stadium2/mount.ts');assert.match(m,/export const S2_DEFER_STILL=true;/);assert.match(m,/export const S2_DEFER_STILL_MS=500;/);assert.match(m,/export const S2_DEFER_FORCE_M=240;/);
 assert.match(m,/const go=!S2_DEFER_STILL\|\|st\(\)\.slices>0\|\|t-stillT>=S2_DEFER_STILL_MS\|\|Math\.min\(s2WallDist\(px,pz\),s2WallDist\(cx,cz\)\)<S2_DEFER_FORCE_M;/);
 assert.match(m,/<S2_MOUNT_NOW_M\)finish\('near'\)/);assert.ok(240>150+60,'force distance leaves >= 60 m for the ~0.6 s of slices before the near mount');});

(async()=>{for(const [n,f] of tests){try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e).toString().split('\n').slice(0,3).join('\n  '));}}
 console.log(failed?failed+' failed':'all ok');process.exit(failed?1:0);})();
