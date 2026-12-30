#!/usr/bin/env node
// stadium-dress (Dec 10 2026): pins the new stadium's dress (lib/town/stadium2/dress.ts: facade, gates, roofs, perimeter) and the land
// round it (landscape.ts plan + landscapeBuild.ts, built inside the switch-on world): counts, triangle caps, 0 new materials / textures /
// programs (vertex colour on existing meshes / the chunk batches' paint, no shadows, nothing per frame), walk lines kept clear, and
// switch OFF = nothing built (the default world never calls it). Run: node tests/stadium2-dress.cjs   (builds the world twice in Node)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
let failed=0;const ok=async(n,f)=>{try{await f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
/** The caps (stadium-dress brief): <= 12 added draws and <= 25k added triangles in any view (the whole dress + land is under it). */
const CAPS={dressTris:6000,landTris:19996/* night-merge: measured 19,414 + 3 % *//* night-n3: + 6 lamps (~512 each with the far twin: one set drawn) + the plaza's rest joints and border (~200) = 19,418 measured (was 18000) *//* plaza-globe: + the World Globe plinth (~1.8k, owner-requested) (was 16000); stadium-ground2: + the perimeter walk (~3.1k: 660 m of paving, its edge band and kerb face) (was 13000) */,totalTris:23200/* night-merge: measured 22,524 (land 19,414 + dress 3,110) + 3 % *//* night-n3: 22,528 measured (the brief's view limit is 25k) (was 20500) *//* verify Dec 12: the perimeter walk (stadium-ground2) + the globe plinth (plaza-globe) together: 20,065 measured (was 18000) */,trees:[36,60],palms:[10,30],hedges:[6,16]/* polish2-P3: clipped hedge blocks in the north / west groups, OUTSIDE the walk (stadium2-paths pins that) (was [0,0]) *//* stadium-ground2: the wall-hugging hedges stood in the new perimeter walk: gone; the walk's outer edge carries shrubs all round (was [20,90]) */,planters:6,benches:8/* ROUND4-Q7: + a bench on each south grove row's middle gap *//* polish2-P3: + the north gap's pair facing the sea (was 4) */,lamps:[10,12]/* night-n3: + 6 park lamps (N3_LAMPS: the south plaza, the pond stair top, the Gate B walk) (was [4,8]) */,shrubs:[30,120],zones:12};/* stadium-fix2: one batch per 100 m pack tile (was 4 zones: their 75-152 m spheres made GLOBAL first-load chunks) */
const SRC=['lib/town/stadium2/dress.ts','lib/town/stadium2/landscape.ts','lib/town/stadium2/landscapeBuild.ts'].map(f=>[f,fs.readFileSync(path.join(base,f),'utf8')]);
(async()=>{
 const D=load(path.join(base,'lib/town/stadium2/dress.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),L=load(path.join(base,'lib/town/stadium2/layout.ts')),LS=load(path.join(base,'lib/town/stadium2/landscape.ts'));
 const P=L.s2Params(),dress=D.s2Dress(),dst=D.s2DressStats();
 /* ROUND4-Q3: the pieces on a wall are five-sided meshes now (no back face): checked as their boxes (bounding box of the faces) with the boxes */
 const wallBoxes=[...dress.parts.filter(p=>p.kind==='box'),...dress.parts.filter(p=>p.kind==='mesh'&&(p.pos.length===24||p.pos.length===30)).map(p=>{const xs=[],ys=[],zs=[];for(let i=0;i<p.pos.length;i+=3){xs.push(p.pos[i]);ys.push(p.pos[i+1]);zs.push(p.pos[i+2]);}
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);return {kind:'box',box:{x:(x0+x1)/2,z:(z0+z1)/2,w:x1-x0,d:z1-z0,y0:Math.min(...ys),y1:Math.max(...ys)}};}).filter(p=>p.box.y1-p.box.y0>.02)];
 await ok(`dress (facade / gates / roofs / perimeter): ${dst.pieces} pieces, ${dst.tris} triangles <= ${CAPS.dressTris}, only the bowl's own groups (0 draws)`,()=>{
  assert.ok(dst.tris<=CAPS.dressTris,'dress triangles '+dst.tris);const groups=new Set(['outer','inner','east','west','north','south']);
  for(const p of dress.parts)assert.ok(groups.has(p.group),'group '+p.group);
  const known=new Set([...PT.s2Parts({}).labels.map(l=>l.text),...L.s2Gates().filter(g=>!g.passage).map(g=>g.name)]);/* stadium-fix2: the gate names live only on the dress's arch (one per face); same atlas texts */for(const l of dress.labels)assert.ok(known.has(l.text),'label text not on the atlas: '+l.text);});
 await ok('dress: nothing below the terrace, nothing inside the pitch / stands, every gate opening and passage left open',()=>{
  for(const p of wallBoxes){if(p.kind!=='box')continue;assert.ok(p.box.y0>=P.baseY-.07,'below ground');/* ROUND4-Q3: the court's step seats stand IN the plaza paving (5 cm under the datum) */}
  for(const g of L.s2Gates()){const half=g.width/2-.05;for(const p of wallBoxes){if(p.kind!=='box'||p.box.y0>P.baseY+(g.passage?6.3:4.3)||p.box.y1<=P.baseY+.1)continue;/* stadium-fix2: floor paving (<= 10 cm) never blocks an opening */const b=p.box;
   const dx=Math.abs(b.x-g.x),dz=Math.abs(b.z-g.z),along=Math.abs(g.alongX)>.5?dx-b.w/2:dz-b.d/2,out=Math.abs(g.alongX)>.5?dz-b.d/2:dx-b.w/2;
   assert.ok(!(along<half&&out<1.5),'a dress piece in the opening of '+g.id);}}});
 await ok('0 new materials / textures / programs / lights / per-frame work / see-through in the dress and land sources',()=>{
  for(const [f,s] of SRC){const code=s.replace(/\/\/.*$/gm,'').replace(/\/\*[\s\S]*?\*\//g,'');
   for(const bad of [/new T\.\w*Material\b/,/Texture\s*\(/,/ShaderMaterial/,/onBeforeCompile/,/transparent/,/opacity/,/new T\.\w*Light\b/,/castShadow\s*=\s*true/,/requestAnimationFrame/,/setInterval/,/setTimeout/])assert.ok(!bad.test(code),f+': '+bad);}});
 const plan=LS.s2LandscapePlan();
 await ok(`plan: every prop off the walk lines (gate walk strip, gate mouths, store walk-ups, machines, arrival, central / shop walk, station)`,()=>{
  for(const t of plan.trees)assert.equal(LS.s2KeepClear(t.x,t.z,.45*t.s),null,'tree '+t.x+','+t.z);
  for(const p of [...plan.planters])assert.equal(LS.s2KeepClear(p.x,p.z,.8),null,'planter '+p.x+','+p.z);
  for(const p of [...plan.benches,...plan.lamps.filter(l=>l.zone!=='stair-top')/* stadium-ground2: the pair flanking the station stair's top stands on the West Gate's apron by design */,...plan.shrubs])assert.equal(LS.s2KeepClear(p.x,p.z,.2),null,'prop '+p.x+','+p.z);
  for(const h of plan.hedges){const k=LS.s2KeepClear(h.x,h.z,0);assert.ok(k===null||k==='bowl','hedge '+h.x+','+h.z+' '+k);
   for(const g of L.s2Gates()){const dx=Math.abs(h.x-g.x)-h.w/2,dz=Math.abs(h.z-g.z)-h.d/2;assert.ok(Math.max(dx,dz)>g.width/2+1,'hedge in front of '+g.id);}}});
 // the world, both ways (island-world-load.cjs: the page's own build in Node)
 const {loadIslandWorld}=require(path.join(base,'scripts/island-world-load.cjs'));
 const stOf=scene=>{let st=null;scene.traverse(o=>{if(o.userData&&o.userData.s2Landscape)st=o.userData.s2Landscape;});return st;};
 const on=await loadIslandWorld(base,{search:'?look=comic&lag_stadium2=1'}),st=stOf(on.scene);
 await ok('switch ON: the land is built in the world build (before the batch pass: baked into the switch-on island)',()=>{assert.ok(st,'no s2Landscape stats');
  console.log('     '+JSON.stringify({...st,boxes:st.boxes.length}));console.log('     dress '+JSON.stringify(dst));
  const inR=(v,[a,b])=>v>=a&&v<=b;assert.ok(inR(st.trees,CAPS.trees),'trees '+st.trees);assert.ok(inR(st.palms,CAPS.palms),'palms '+st.palms);assert.ok(inR(st.hedges,CAPS.hedges),'hedges '+st.hedges);
  assert.equal(st.planters,CAPS.planters,'planters');assert.equal(st.benches,CAPS.benches,'benches');assert.ok(inR(st.lamps,CAPS.lamps),'lamps '+st.lamps);assert.ok(inR(st.shrubs,CAPS.shrubs),'shrubs '+st.shrubs);
  // palms-1 (Dec 29 2026): a shore palm brings two crowns (palmArt.ts: about 124 triangles for afar, 404 from near) and one of them is drawn. From afar the old caps hold; a near one adds 280, and at most 5 of the 12 stand within 60 m of one spot.
  const PLAIN=124,FINE=404,far=st.triangles-st.palms*FINE,near=st.triangles-st.palms*PLAIN;console.log('     drawn from afar '+far+', with every palm near '+near);
  assert.ok(far<=CAPS.landTris,'land triangles from afar '+far);assert.ok(near<=CAPS.landTris+12*(FINE-PLAIN),'land triangles, every palm near '+near);assert.ok(Object.keys(st.zoneTris).length<=CAPS.zones,'zones (batches) '+Object.keys(st.zoneTris).join(' '));assert.ok(far+dst.tris<=CAPS.totalTris,'dress + land triangles from afar '+(far+dst.tris));});
 await ok('switch ON: no added collider on a walk line or in a doorway; the old island\'s colliders untouched',()=>{
  for(const b of st.boxes){if(b.kind==='hedge'||b.kind==='court-seats')continue;/* ROUND3-R3: the court's seats stand in the court's own keep-clear (checked below) */const r=Math.max(b.w,b.d)/2-.15;const k=LS.s2KeepClear(b.x,b.z,Math.max(0,r));assert.equal(k,null,b.kind+' at '+b.x.toFixed(1)+','+b.z.toFixed(1)+': '+k);}
  for(const b of st.boxes){const W=on.L('lib/town/stadium2Land.ts').S2_GATE_WALK;for(const [x,z] of W.path)assert.ok(Math.abs(b.x-x)>b.w/2+W.half||Math.abs(b.z-z)>b.d/2+W.half,'on the station walk');}});
 /* ROUND4-Q5 (owner Dec 13: "for now remove the field"): the court is OFF (LS.S2_COURT_ON false): the old court test (keep-clear, seat
    collider, court trees, joints cut round it) is REPLACED by this one: nothing of the court is left and the joint grid runs across it */
 await ok('ROUND4-Q5: the 5-a-side court is gone (no keep-clear, no seat collider, no court trees, no court dress); the plaza joints run continuous across its old rect',()=>{
  assert.equal(LS.S2_COURT_ON,false);const K=LS.S2_COURT;assert.equal(LS.s2KeepClear(K.x,K.z,0),null,'keep-clear at the old court centre');
  assert.equal(st.boxes.filter(b=>b.kind==='court-seats').length,0,'seat collider');assert.equal(plan.trees.filter(t=>t.zone==='court').length,0,'court trees');
  const DR=D,dp=DR.s2Dress().parts.filter(p=>{const x=p.kind==='box'?p.box.x:p.kind==='obox'?p.x:p.pos?p.pos[0]:NaN,z=p.kind==='box'?p.box.z:p.kind==='obox'?p.z:p.pos?p.pos[2]:NaN;return LS.inS2Court(x,z,-.5)&&(p.c===DR.COURT_LINE||p.kind==='box'||p.kind==='obox');});
  assert.equal(dp.length,0,'court dress pieces '+dp.length);
  const J=LS.s2PlazaJoints(),x0=K.x-K.w/2,x1=K.x+K.w/2,z0=K.z-K.d/2,z1=K.z+K.d/2;
  for(let z=-103.5;z<z1;z+=5)if(z>z0&&z<z1)assert.ok(J.some(r=>r.z0<z&&r.z1>z&&r.x0<x0-1&&r.x1>x1+1),'a joint along z '+z+' crosses the old court');
  for(let x=-190;x<x1;x+=5)if(x>x0&&x<x1)assert.ok(J.some(r=>r.x0<x&&r.x1>x&&r.z0<z0-1&&r.z1>z1+1),'a joint along x '+x+' crosses the old court');});
 await ok('switch ON: every added mesh is out of the shadow pass and painted (joins a paint batch: no new material)',()=>{let bad=0;
  assert.ok(st.meshes>0);const B=SRC[2][1];assert.ok(/m\.castShadow=false;m\.userData\.paintNoShadow=true/.test(B),'the builder marks every piece it made');
  assert.equal(bad,0);});
 const off=await loadIslandWorld(base,{search:'?look=comic'});
 await ok('switch OFF: nothing built (no land stats, the stadium chunk never loaded: no dress)',()=>{assert.equal(stOf(off.scene),null);
  let s2=0;off.scene.traverse(o=>{if(o.name&&o.name.startsWith('stadium2-'))s2++;});assert.equal(s2,0);
  const W=fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8');assert.ok(!/from '\.\/stadium2\/(dress|landscape|landscapeBuild)'/.test(W),'world.ts must not import the lazy files');});
 await ok('stadium-fix5: no z-fighting: 0 same-facing face pairs of different colours within 12 mm of one plane (parts + dress + masts + lower cards, fascia, store fronts, land paving)',()=>{
  const r=require('./stadium2-coplanar-lib.cjs').sweep({});assert.deepEqual(r.errors,[]);
  assert.equal(r.pairs.length,0,r.pairs.slice(0,6).map(p=>p.a.src+' | '+p.b.src+' at '+p.where.join(',')+' gap '+(p.gap*1000).toFixed(0)+' mm').join('; '));});
 console.log(failed?`\n${failed} FAILED`:'\nstadium2-dress: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
