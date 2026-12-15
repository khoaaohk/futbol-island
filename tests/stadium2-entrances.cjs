#!/usr/bin/env node
// stadium-entrances (Dec 12 2026; owner: the Main Entrance's doorway was a flat tan panel "blends in with the ground too much, maybe have it
// glow like the building hover glow so users know you can enter"; and "for the club shop and matchday signs, can we have them protrude out
// more"). Pins lib/town/stadium2/entrances.ts + the shop signs (storeFronts.ts STORE_SIGN):
//  - each of the six mouths (Main Entrance, West Gate, Gates A-D) has a dark interior (floor, walls, ceiling) darker than the forecourt by a
//    set contrast, a threshold mat + line, chevrons pointing in, and a glow frame (bright paint + the machine-glow night mark);
//  - the two shop doors carry the same language; hierarchy (main > west > corners);
//  - palette roles only; <= 700 triangles, ONE mesh on the bowl's own paint (+1 draw, 0 materials / textures / programs, nothing per frame);
//  - nothing stands in a way in (every piece is floor <= 10 cm, or on a wall / above the opening's clear height);
//  - the shop signs: box sign past the facade line, a tilted name board, a blade at each end; all >= 5 m up; their triangles counted.
// Run: node tests/stadium2-entrances.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map(),T=require(require.resolve('three',{paths:[base]}));
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):/BufferGeometryUtils/.test(id)?{mergeGeometries:()=>null}:require(require.resolve(id,{paths:[base]}))});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const E=load(path.join(base,'lib/town/stadium2/entrances.ts')),PAL=load(path.join(base,'lib/town/stadium2/palette.ts')),L=load(path.join(base,'lib/town/stadium2/layout.ts'));
const P=L.s2Params(),Q=E.entranceQuads(),st=E.entranceStats(),mouths=E.entranceMouths();
const lin=hex=>{const c=new T.Color(hex);return [c.r,c.g,c.b];},lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
/** the forecourt's paving as the bowl paints a floor (palette paving x s2Light's top factor) */
const PAVE=lum(lin(PAL.S2C.paving))*PAL.s2Light(1,0,P.outer.top,'box');
/** contrast set: the mouth's mean interior luminance <= 35 % of the paving in front (a void, not a panel) */
const CONTRAST=.35;
const STORE_FRONT_TRIS_BEFORE=1256;/* measured at 946c1f553 (_recovery-nov20/stadium/entrances/count-old.cjs) */
const GATES=['main','gate-w','gate-a','gate-b','gate-c','gate-d'],DOORS=['door-store-1','door-store-2'];
console.log(`     ${st.quads} quads, ${st.tris} triangles: `+Object.entries(st.byGate).map(([k,v])=>k+' '+v).join(', '));
ok('six mouths + two shop doors, each with a void, a threshold mat + line, chevrons and a glow frame',()=>{
 assert.equal(JSON.stringify(mouths.map(m=>m.id).sort()),JSON.stringify([...GATES].sort()));
 for(const g of GATES){const k=new Set(Q.filter(q=>q.gate===g).map(q=>q.kind));for(const want of ['void','mat','line','chevron','frame'])assert.ok(k.has(want),g+' has no '+want);}
 for(const g of DOORS){const k=new Set(Q.filter(q=>q.gate===g).map(q=>q.kind));for(const want of ['mat','line','chevron','frame'])assert.ok(k.has(want),g+' has no '+want);}});
const meanLum=qs=>{let s=0,n=0;for(const q of qs)for(let i=0;i<4;i++){s+=lum(lin(PAL.S2C[q.role[i]]).map(v=>v*q.f[i]));n++;}return s/n;};
ok(`every mouth's interior (floor / walls / ceiling) and mat are darker than the forecourt paving by the set contrast (<= ${CONTRAST*100} %)`,()=>{
 for(const g of GATES){const v=meanLum(Q.filter(q=>q.gate===g&&q.kind==='void')),m=meanLum(Q.filter(q=>q.gate===g&&q.kind==='mat'));
  console.log(`     ${g}: interior ${(v/PAVE*100).toFixed(1)} % of the paving, mat ${(m/PAVE*100).toFixed(1)} %`);
  assert.ok(v<=PAVE*CONTRAST,g+' interior '+v);assert.ok(m<=PAVE*CONTRAST,g+' mat '+m);}});
ok('the glow pieces: brighter than lit white stone by day (paint gain > 1) and marked for the night glow (uv = weight, flag 1000 / 2000)',()=>{
 const glow=Q.filter(q=>['line','chevron','frame','soffit'].includes(q.kind));assert.ok(glow.length>0);
 for(const q of glow){const dayShade=q.kind==='soffit'&&q.gate==='gate-w';/* night-N2: the West canopy's soffit keeps the dress soffit's own day shade */assert.ok(q.glow>0&&(q.flag===E.GLOW_FLAG||q.flag===E.GLOW_WARM_FLAG),q.gate+' '+q.kind+' unmarked');if(!dayShade)assert.ok(Math.min(...q.f)>1,q.gate+' '+q.kind+' not above white');
  const dk=(q.glow*100)%1;assert.ok(!(dk>.25&&dk<.75),'weight '+q.glow+' falls in the comic dusk band (Sunset rule)');}
 /* night-N2: the dark pieces stay dark BY DAY (their paint); at night they glow WARM at the mouth level (a lit opening, never a black hole) */
 for(const q of Q.filter(q=>q.kind==='void'||q.kind==='mat')){assert.equal(q.flag,E.GLOW_WARM_FLAG,'a dark piece not warm at night');assert.ok(q.glow>0&&q.glow<=Math.max(E.MOUTH_NIGHT.wall,E.MOUTH_NIGHT.ceil)+1e-9,q.gate+' '+q.kind+' '+q.glow);}});
ok('hierarchy: the Main Entrance has the widest mat, the most chevrons and the lit canopy; West Gate second; corner gates smaller',()=>{
 const M=Object.fromEntries(mouths.map(m=>[m.id,m])),ch=g=>Q.filter(q=>q.gate===g&&q.kind==='chevron').length;
 assert.ok(M.main.mat.half>M['gate-w'].mat.half&&M['gate-w'].mat.half>M['gate-a'].mat.half-.01,'mat widths');
 assert.ok(ch('main')>ch('gate-w')&&ch('gate-w')>=ch('gate-a'),'chevrons');assert.ok(M.main.mat.d>M['gate-w'].mat.d&&M['gate-w'].mat.d>M['gate-a'].mat.d,'mat depths');
 assert.ok(Q.some(q=>q.gate==='main'&&q.kind==='soffit'),'canopy soffit');});
ok('palette roles only (every corner colour is an S2C role, or the walk-in floor role added at the end of palette.ts)',()=>{for(const q of Q)for(const r of q.role)assert.ok(r in PAL.S2C||r in PAL.S2C_WALK||(r==='landWalk'&&q.kind==='spill'),'not a role: '+r);});
ok('the walk-in rule inside: the ring floor + the four ring -> pitch tunnels in the floor role, clearly darker / cooler than the wall; ink skirting on both tunnel walls; a green ring-side portal',()=>{
 const wall=lum(lin(PAL.S2C.wall))*PAL.s2Light(0,3,P.outer.top,'box'),floor=lum(lin(PAL.S2C_WALK.floor));console.log(`     floor ${(floor/wall*100).toFixed(0)} % of the lit wall (baked, mid height)`);assert.ok(floor<=wall*.7,'floor vs wall');
 assert.ok(Q.filter(q=>q.gate==='ring'&&q.kind==='floor').length>=20,'ring floor');
 for(const c of ['ne','se','sw','nw']){const k=Q.filter(q=>q.gate==='tunnel-'+c);for(const want of ['skirting','frame'])assert.ok(k.some(q=>q.kind===want),c+' '+want);}
 /* merge-b: the tunnel + trench FLOOR is corners.ts's own piece now painted in the floor role (no overlay: no 5 mm z-fight); walls in the wall role */
 const CS=fs.readFileSync(path.join(base,'lib/town/stadium2/corners.ts'),'utf8');assert.match(CS,/TUN_FLOOR=S2C_WALK\.floor,TUN_WALL=S2C\.wall/);for(const id of ['trench','tunnel'])assert.match(CS,new RegExp("piece\\('"+id+"-'\\+q\\.id\\+'-floor',TUN_FLOOR"));
 for(const id of ['main','gate-w'])for(const want of ['floor','skirting'])assert.ok(Q.some(q=>q.gate==='passage-'+id&&q.kind===want),'passage '+id+' '+want);});
ok('corner gate frames: posts floor -> header, header top == the opening top (the tunnel ceiling) +- 2 cm, no floating 4.4 m header left',()=>{
 const slab=P.concourse.top-P.concourse.thick;for(const m of mouths.filter(m=>m.rank===2)){const ys=Q.filter(q=>q.gate===m.id&&q.kind==='gateframe').flatMap(q=>q.p.map(v=>v[1]-P.baseY));
  assert.ok(Math.abs(Math.max(...ys)-slab)<=.02,m.id+' header top '+Math.max(...ys)+' vs opening '+slab);assert.ok(Math.min(...ys)<=.001,m.id+' posts reach the floor');
  assert.ok(m.portal.top>=slab-E.GATE_HEADER_D-1e-9,m.id+' clearance');}
 const PT=load(path.join(base,'lib/town/stadium2/parts.ts')),D=load(path.join(base,'lib/town/stadium2/dress.ts')),all=[...PT.s2Parts({platform:false}).parts,...D.s2Dress().parts];
 const old=all.filter(E.isOldGateFrame);assert.equal(old.length,12,'the 4 gates x (2 posts + header) dropped: '+old.length);
 assert.ok(/isOldGateFrame\(parts\[k\]/.test(fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8')),'mount.ts drops them');});
ok('every threshold stays inside the wall line (outside is stadium-ground\'s paving)',()=>{for(const m of mouths){const F=m.F;for(const q of Q.filter(q=>q.gate===m.id&&['mat','line','chevron'].includes(q.kind)))for(const p of q.p){const d=(p[0]-F.x)*F.ox+(p[2]-F.z)*F.oz;assert.ok(d<=.001,m.id+' '+q.kind+' at d '+d.toFixed(2));}}});
ok(`budget: <= ${E.ENTRANCE_CAP} triangles, ONE mesh on the bowl's paint with the glow mark in uv (+1 draw, 0 materials)`,()=>{
 assert.ok(st.tris<=E.ENTRANCE_CAP,'triangles '+st.tris);
 const paint=new T.MeshStandardMaterial(),mesh=E.buildEntrances(T,paint);assert.ok(mesh&&mesh.material===paint,'the bowl paint');
 const g=mesh.geometry;assert.equal(g.getAttribute('position').count,st.tris*3);assert.ok(g.getAttribute('uv')&&g.getAttribute('color')&&g.getAttribute('normal'));
 assert.equal(mesh.castShadow,false);
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/entrances.ts'),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
 for(const bad of [/new T\.\w*Material\b/,/Texture\s*\(/,/ShaderMaterial/,/onBeforeCompile/,/transparent/,/opacity/,/new T\.\w*Light\b/,/requestAnimationFrame/,/setInterval/,/setTimeout/,/onBeforeRender/])assert.ok(!bad.test(src),'entrances.ts: '+bad);
 const mount=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8');assert.ok(/buildEntrances(__steps)?\(T,o\.paintMaterial\)/.test(mount),'mount.ts hook (w2b: the sliced generator)');});
ok('nothing stands in a way in: every non-floor piece inside a mouth\'s lane is on a wall plane or above the opening\'s clear height',()=>{
 for(const m of mouths){const F=m.F;for(const q of Q.filter(q=>q.gate===m.id))for(const p of q.p){const dx=p[0]-F.x,dz=p[2]-F.z,d=dx*F.ox+dz*F.oz,a=dx*F.ax+dz*F.az,y=p[1]-P.baseY;
   if(y<=.1)continue;/* floor skins */const inLane=Math.abs(a)<m.half-.1&&d>-m.depth&&d<m.mat.d;if(!inLane)continue;
   assert.ok(y>=Math.min(m.lintel,4.4)-.05,`${m.id} ${q.kind} vertex at a ${a.toFixed(2)} d ${d.toFixed(2)} y ${y.toFixed(2)} is in the lane`);}}
 for(const q of Q.filter(q=>q.gate.startsWith('door-')))for(const p of q.p)assert.ok(p[1]-P.baseY<=.1||q.kind==='frame','door piece off the floor');});
// shop signs
let SF,CAT;try{SF=load(path.join(base,'lib/town/stadium2/storeFronts.ts'));CAT=load(path.join(base,'lib/town/stadium2/storeCatalog.ts'));}catch(e){console.log('FAIL load storeFronts: '+e.message);failed++;}
if(SF)ok('shop signs: box sign past the facade line, a tilted name board, a blade at each end (name on both faces), all >= 5 m up; triangles counted',()=>{
 const S=SF.STORE_SIGN;assert.ok(S.box>=.15&&S.out>=.6&&S.out<=.95+1e-9&&S.tilt>=8&&S.tilt<=25,'sign reach / tilt');assert.ok(S.blade.y>=5,'blade height');
 let tris=0,before=0;SF.contractMounts().forEach((m,i)=>{const gs=SF.buildFront(m,CAT.storeById(m.store),i,{get:()=>0});
  for(const g of gs){const n=(g.index?g.index.count:g.getAttribute('position').count)/3;tris+=n;}});
 /* the fronts at 946c1f553 (before the projecting signs): STORE_FRONT_TRIS_BEFORE, measured with this same count */
 const SHOP_SIGN_ADDED=tris-STORE_FRONT_TRIS_BEFORE;
 console.log(`     store fronts: ${tris} triangles in all; the new signs add ${SHOP_SIGN_ADDED} (entrances ${st.tris} + signs ${SHOP_SIGN_ADDED} = ${st.tris+SHOP_SIGN_ADDED} <= 1,400)`);
 assert.ok(st.tris+SHOP_SIGN_ADDED<=1400,'entrances + signs + ring over 1,400');void before;});

// polish2-P1: the mouths' first walls are a dark GREEN wall (ink x .75), faded to the wall over the next metres; the passage + tunnel walls
// carry panel joints (no blank run > 4.5 m) and a cap band; the ring floor is slabs; the hall stair's side ends the dado at the slot
ok('polish2: mouth walls ink x .75 (no near-black stop), a fade to the wall; joints + cap band on every passage and tunnel wall; ring slabs; dado ends at the hall stair',()=>{
 for(const g of GATES){const v=Q.filter(q=>q.gate===g&&q.kind==='void'&&Math.abs(q.n[1])<.5);assert.ok(v.length>=2,g);for(const q of v)for(let i=0;i<4;i++)assert.ok(q.role[i]!=='inkDeep'&&q.f[i]>=.7,g+' wall stop '+q.role[i]+' x '+q.f[i]);
  assert.ok(Q.some(q=>q.gate===g&&q.kind==='fade'&&q.role.includes('wall')),g+' fade');assert.equal(Q.filter(q=>q.gate===g&&q.kind==='band').length,2,g+' cap bands');assert.ok(Q.filter(q=>q.gate===g&&q.kind==='panel').length>=2,g+' joints');}
 for(const c of ['ne','se','sw','nw']){const k=Q.filter(q=>q.gate==='tunnel-'+c);assert.equal(k.filter(q=>q.kind==='band').length,2,c+' band');assert.ok(k.filter(q=>q.kind==='panel').length>=2,c+' joints');
  assert.ok(k.filter(q=>q.kind==='joint').length>=3,c+' floor joints');assert.ok(k.some(q=>q.kind==='soffit'),c+' light strip');}
 const ring=Q.filter(q=>q.gate==='ring'&&q.kind==='floor');assert.ok(ring.length>=100,'slabs '+ring.length);assert.ok(ring.some(q=>q.f[0]<1)&&ring.some(q=>q.f[0]===1),'two tones');
 for(const id of ['main','gate-w']){const m=mouths.find(x=>x.id===id),sk=Q.filter(q=>q.gate===id&&q.kind==='skirting'),ds=sk.map(q=>Math.min(...q.p.map(p=>(p[0]-m.F.x)*m.F.ox+(p[2]-m.F.z)*m.F.oz)));
  assert.ok(Math.max(...ds)>-m.depth+3,id+': one wall\'s dado ends at the stair slot ('+ds.map(d=>d.toFixed(1)).join(' / ')+')');}
 if(E.S2_NIGHT_WINDOWS){const w=Q.filter(q=>q.kind==='window');assert.ok(w.length>=20&&w.length<=30,'windows '+w.length);for(const q of w){assert.equal(q.flag,E.GLOW_WARM_FLAG);const dk=(q.glow*100)%1;assert.ok(!(dk>.25&&dk<.75),'dusk band');assert.ok(q.role.every(r=>r==='glass'),'day = the glass');}}});
console.log(failed?`\n${failed} FAILED`:'\nall passed');process.exit(failed?1:0);
