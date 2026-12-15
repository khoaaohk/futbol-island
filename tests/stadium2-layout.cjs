// stadium-S1 (Dec 10 2026): the new stadium's layout pins (lib/town/stadium2/layout.ts + parts.ts). One coordinate convention: every
// sign, frame, gate and store anchor is pinned in WORLD coordinates here (the Dec 9 sponsor card sat 4.2 m high because a base height
// was added twice). Also: the plan's heights, nothing below ground, the gates' openings clear, the fascia inside its frame, the store
// sign zones inside their bays, and the footprint against the land (Concept B numbers until _recovery-nov20/stadium/LAYOUT-CONTRACT.md).
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),S=load(path.join(base,'lib/town/simulation.ts'));
const eq=(a,b,m)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)),m);let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const P=L.s2Params();
ok('the contract (stadium2Land.ts v1): centre (-287.5, -53.5), 165 x 205 m, pitch 63 x 100, ground (baseY) 4.2 m',()=>{
 eq({...P.centre},{x:-287.5,z:-53.5});assert.equal(P.footprint.halfX*2,165);assert.equal(P.footprint.halfZ*2,205);eq({...P.pitch},{w:63,l:100});assert.equal(P.baseY,4.2);
 eq(L.s2Footprint(),{minX:-370,maxX:-205,minZ:-156,maxZ:49});});
ok('one height convention: baseY is added once (s2World / worldBox), local heights come out at baseY + h',()=>{
 for(const s of P.sides){assert.ok(near(L.s2World(s,10,3,0).y,P.baseY));assert.ok(near(L.s2World(s,10,3,7.5).y,P.baseY+7.5));
  const b=L.worldBox(s,1,2,3,4,0,5);assert.ok(near(b.y0,P.baseY)&&near(b.y1,P.baseY+5));}});
ok('the plan\'s heights (section 3): lower back row 7.0, concourse 7.5, upper front 14 -> back 25.2 (stadium-open: +3.5, was 10.5 -> 21.7, soffit 13.5 = 6 m clear over the mid concourse); stadium-shape: NO roof, the rim (outer block top) 26.1 (was 22.6) = 0.9 m over the back row',()=>{
 assert.ok(near(L.lowerRowTop(P.lower.rows-1),7));assert.equal(P.concourse.top,7.5);assert.equal(P.upper.frontY,14);assert.ok(near(L.upperRowTop(P.upper.rows-1),25.2));assert.ok(near(P.upper.soffit-P.concourse.top,6),'6 m clear over the mid concourse');
 assert.equal(P.roof,undefined,'no roof');assert.equal(P.outer.top,26.1);assert.ok(near(P.outer.top-L.upperRowTop(P.upper.rows-1),.9),'a 0.9 m rear wall over the back row');assert.equal(P.upper.overhang,6);assert.equal(P.concourse.width,6);
 for(const s of P.sides){const D=L.sideDepths(s);assert.ok(near(D.upperFront,D.lowerBack-6),'the upper deck hangs 6 m over the lower deck ('+s.id+')');assert.ok(D.outerStart<s.wall-10,'an outer block behind the decks ('+s.id+')');}});
ok('the six ways in (world, pinned): stadium-shape: Gates A-D in the corner stands\' middle facets (tunnel mouths, moved in from the old open-corner walls), the Main Entrance (east) and Gate W (the West station, contract); openings 10 / 12 / 10 m',()=>{
 const g=Object.fromEntries(L.s2Gates().map(q=>[q.id,q]));
 const want={'gate-a':[-218.42,-141.98,10],'gate-b':[-218.42,34.98,10],'gate-c':[-356.58,34.98,10],'gate-d':[-356.58,-141.98,10],main:[-205,-53.5,12],'gate-w':[-370,-53.5,10]};
 eq(Object.keys(g).sort(),Object.keys(want).sort());
 for(const [id,[x,z,w]] of Object.entries(want)){assert.ok(near(g[id].x,x,.01)&&near(g[id].z,z,.01)&&g[id].width===w,id+' at '+g[id].x+','+g[id].z+' w '+g[id].width);assert.ok(near(g[id].y,4.2));}
 for(const q of Object.values(g)){if(q.passage)continue;const c=L.cornerOf(q.x-q.outX*2,q.z-q.outZ*2);assert.ok(c&&c.sx===q.corner[0]&&c.sz===q.corner[1],q.id+' in its corner');assert.ok(Math.abs(L.cornerRing(c,q.x-q.outX*.5,q.z-q.outZ*.5).t-.5)<.02,q.id+' on the middle facet');assert.ok(!L.inS2Bowl(q.x+q.outX*.5,q.z+q.outZ*.5)&&L.inS2Bowl(q.x-q.outX*.5,q.z-q.outZ*.5),q.id+' on the rounded wall line');}});
ok('each gate opening is clear for a walker across its lane(s) (stadium-shape4: corner gates one 8.6 m lane; passages 3 lanes) and the wall either side is solid',()=>{
 const col=PT.s2Colliders();
 for(const g of L.s2Gates()){const s=P.sides.find(v=>v.id===g.side),lanes=g.passage?[0,-(g.width/2-1.2),g.width/2-1.2]:[0,-3.4,3.4];/* stadium-shape4: one 8.6 m lane between the turnstiles (against the posts) */
  for(const off of lanes)for(let t=-8;t<=8;t+=.25){const x=g.x+g.outX*t+g.alongX*off,z=g.z+g.outZ*t+g.alongZ*off;
   assert.ok(!col.some(o=>S.insideObstacle(x,z,o,.32)),g.id+' lane '+off+' blocked at t '+t);}
  if(!g.passage)for(const off of [g.width/2+.5,-(g.width/2+.5)]){const x=g.x+g.alongX*off-g.outX*.3,z=g.z+g.alongZ*off-g.outZ*.3;assert.ok(col.some(o=>S.insideObstacle(x,z,o,.05)),g.id+' post at '+off);}}});
ok('fascia: "DRIP FC Stadium" (26 x 4.4 m) sits inside its frame, over the main entrance, on the facade; partner frames under it',()=>{
 const f=L.s2Facade(),e=P.sides.find(v=>v.id==='east'),main=e.passages[0];
 assert.ok(near(f.sign.x,-205+.06)&&near(f.sign.z,-53.5)&&near(f.sign.y,4.2+15.2),'sign at '+JSON.stringify(f.sign));
 assert.ok(f.sign.y-f.sign.h/2>=f.frame.y-f.frame.h/2&&f.sign.y+f.sign.h/2<=f.frame.y+f.frame.h/2&&f.sign.w<=f.frame.w,'inside the frame');
 assert.ok(f.sign.y-f.sign.h/2>P.baseY+main.h+1,'above the entrance');
 for(const p of f.partners){assert.equal(p.label,'Store partner');assert.ok(p.y+p.h/2<f.frame.y-f.frame.h/2,'partner frame under the fascia');assert.ok(p.y-p.h/2>P.baseY+P.store.sign.h1,'over the store signs');}
 assert.ok(near(f.yaw,Math.PI/2),'faces the forecourt (east)');});
ok('store fronts (anchors for job S2): door + window inside the bay, sign zone above them, tag under the sign; Store 1 south, Store 2 north',()=>{
 const st=L.s2Stores();eq(st.map(s=>s.id),['store-1','store-2']);
 for(const s of st){const def=P.sides[0].stores.find(d=>d.id===s.id),lo=-53.5+Math.min(def.a0,def.a1),hi=-53.5+Math.max(def.a0,def.a1);
  for(const r of [s.door,s.window,s.sign])assert.ok(r.z-r.w/2>=lo-1e-6&&r.z+r.w/2<=hi+1e-6,s.id+' inside its bay');
  assert.ok(Math.abs(s.door.z-s.window.z)>=(s.door.w+s.window.w)/2,'door and window do not overlap');
  assert.ok(s.sign.y-s.sign.h/2>=Math.max(s.door.y+s.door.h/2,s.window.y+s.window.h/2),'sign zone above the door and window');
  assert.ok(near(s.door.x,-205-P.store.recess+.02),'on the recessed shop front');assert.ok(near(s.door.y-s.door.h/2,4.2),'door on the ground');}
 assert.ok(st[0].door.z>-53.5&&st[1].door.z<-53.5);
 for(const s of st){const band=s.id==='store-1'?[-33.5,-3.5]:[-103.5,-73.5];assert.ok(s.sign.z>band[0]&&s.sign.z<band[1],s.id+' faces its contract store band');}
 const pin=st.map(s=>[s.id,+s.door.x.toFixed(2),+s.door.z.toFixed(2),+s.sign.z.toFixed(2),+s.sign.w.toFixed(2)]);
 eq(pin,[['store-1',-206.48,-29.8,-19.5,25],['store-2',-206.48,-77.2,-87.5,25]]);});
ok('nothing below ground; every piece inside the footprint (+ the forecourt / platform when asked)',()=>{
 const {parts}=PT.s2Parts({platform:false}),f=L.s2Footprint();
 const xyz=p=>{if(p.kind==='mesh'){let y=1e9,x=0,z=0;for(let i=0;i<p.pos.length;i+=3){y=Math.min(y,p.pos[i+1]);x+=p.pos[i];z+=p.pos[i+2];}const n=p.pos.length/3;return {y,x:x/n,z:z/n};}if(p.kind==='obox')return {y:p.y0,x:p.x,z:p.z};return null;};
 for(const p of parts){const m=xyz(p);if(m){/* round4-merge: Q0's corner trench sills lie at baseY - .045 by design (4 cm over the pitch ring, under the turf; ROUND4-Q0 item 5) */const sill=/^trench-.*-sill$/.test(p.id||'');assert.ok(m.y>=P.baseY-(sill?.046:1e-6),'below ground: '+p.kind+' '+(p.id||''));assert.ok(m.x>=f.minX-1&&m.x<=f.maxX+1&&m.z>=f.minZ-1&&m.z<=f.maxZ+1,'outside the footprint');continue;}const y=p.kind==='box'?p.box.y0:p.kind==='beam'?Math.min(p.a[1],p.b[1]):p.y-p.h/2;assert.ok(y>=P.baseY-1e-6,'below ground: '+JSON.stringify(p).slice(0,120));
  const x=p.kind==='box'?p.box.x:p.kind==='beam'?p.a[0]:p.x,z=p.kind==='box'?p.box.z:p.kind==='beam'?p.a[2]:p.z;
  assert.ok(x>=f.minX-1&&x<=f.maxX+1&&z>=f.minZ-1&&z<=f.maxZ+1,'outside the footprint');}
 const plat=PT.s2Parts({platform:true}).parts.length-parts.length;assert.equal(plat,2,'the platform flag adds the platform + forecourt paving only');});
ok('the land (contract v1): the bowl inside the allowed area (growth 15 / 14 m), clear of the new west straight (x -399.7) and station; forecourt 60 x 100 m, 15 m east of the facade',()=>{
 const f=L.s2Footprint(),fc=L.s2Forecourt(),Land=load(path.join(base,'lib/town/stadium2Land.ts'));
 for(const [x,z] of [[f.minX,f.minZ],[f.minX,f.maxZ],[f.maxX,f.minZ],[f.maxX,f.maxZ]])assert.ok(Land.inS2Allowed(x,z),'corner '+x+','+z+' inside the allowed area');
 assert.ok(f.minX-(-399.7)>=29,'west wall '+f.minX+' vs the west straight');assert.ok(f.minX-(Land.S2_STATION_PIN.x+Land.S2_STATION_PIN.w/2)>=15,'clear of the station by a ring walk: '+(f.minX-(Land.S2_STATION_PIN.x+Land.S2_STATION_PIN.w/2)));
 assert.equal(fc.maxX-fc.minX,60);assert.equal(fc.maxZ-fc.minZ,100);assert.equal(fc.minX-f.maxX,15);
 const ar=Land.S2_ARRIVAL;assert.ok(ar.x>-205+2&&ar.x<fc.maxX&&ar.z>-53.5&&ar.z<fc.maxZ,'map arrival in front of the facade, south of the Main Entrance axis (y2-arrival: on its view line: tests/stadium2-arrival.cjs)');assert.ok(Math.hypot(ar.x-Land.S2_ARRIVAL_KEEP.x,ar.z-Land.S2_ARRIVAL_KEEP.z)<3,'y2-arrival: inside the keep ring');{const K=Land.S2_ARRIVAL_KEEP,cx=K.x+16,cz=K.z+33,a1=Math.atan2(-16,-33),a2=Math.atan2(-205-cx,-53.5-cz);assert.ok(Math.abs(a1-a2)<5*Math.PI/180,'stadium-fix2: the old arrival (its keep ring) on the Main Entrance view line');}
 const c=path.join(base,'..','_recovery-nov20','stadium','LAYOUT-CONTRACT.md');if(fs.existsSync(c))console.log('     (contract present: align S2_PARAMS with it)');});
ok('presence list (switch on only): both decks on every side, the rim ring, the four corner stands, six gates, both stores, the fascia',()=>{
 const ids=L.s2PresenceParts().map(p=>p.id);assert.equal(ids.length,21);assert.ok(ids.includes('gate-w'),'the West Gate');for(const id of ['upper-deck-east','rim-west','corner-ne','corner-sw','gate-a','main','store-1','store-2','fascia'])assert.ok(ids.includes(id),id);});
ok('parametric: moving the centre / base moves every gate, store and collider with it (no second copy of a number)',()=>{
 const before={g:L.s2Gates(),c:PT.s2Colliders(),s:L.s2Stores()};L.s2Configure({centre:{x:P.centre.x+40,z:P.centre.z+10},baseY:5});
 const after={g:L.s2Gates(),c:PT.s2Colliders(),s:L.s2Stores()};L.s2Configure(null);
 before.g.forEach((g,i)=>{assert.ok(near(after.g[i].x-g.x,40)&&near(after.g[i].z-g.z,10)&&near(after.g[i].y-g.y,.8));});
 before.c.forEach((c,i)=>assert.ok(near(after.c[i].x-c.x,40)&&near(after.c[i].z-c.z,10)));before.s.forEach((s,i)=>assert.ok(near(after.s[i].sign.y-s.sign.y,.8)));});
ok('F3 budget caps (layout data): fixed / crowd / OUTSIDE triangles, draws, geometry memory, one atlas, nothing see-through',()=>{
 const {parts,labels}=PT.s2Parts({platform:true}),B=P.budget,tri=PT.partTris;let fixed=0,crowd=0,outside=0,verts=0;const groups=new Set();
 for(const p of parts){const t=tri(p);verts+=t*3;groups.add(p.group);if(p.kind==='card')crowd+=t;else fixed+=t;if(p.group==='outer'||(p.group!=='inner'&&!p.far))outside+=t;}
 const geoMB=verts*9*4/1048576+labels.length*4*8*4/1048576;// position + normal + colour floats per vertex (non-indexed); labels: 4 verts x (pos,nrm,uv)
 console.log('     tris fixed '+fixed+' crowd '+crowd+' outside '+outside+'; draws '+(groups.size+1)+'; geometry '+geoMB.toFixed(2)+' MB');
 assert.ok(fixed<=B.fixedTris&&crowd<=B.crowdTris&&outside<=B.outsideTris,'triangles over the caps');assert.ok(groups.size+1<=B.draws,'draws '+(groups.size+1));assert.ok(geoMB<=B.geometryMB,'geometry MB');
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8');assert.ok(!/transparent\s*:\s*true|opacity\s*:/.test(src),'no blended material in the stadium');
 assert.equal((src.match(/new T\.CanvasTexture|new T\.Texture\(/g)||[]).length,1,'one atlas (the labels), 512 x 512 = 1 MB');assert.ok(/castShadow=false/.test(src),'F4: no live shadow casters');assert.ok(/const tex=new T\.CanvasTexture\(canvas\)/.test(src)&&/withBand\(img=>\{if\(img\)\{paint\(img\);tex\.needsUpdate=true;\}releaseAfterUpload\(tex\);\}\)/.test(src),'R6: the label canvas is released after upload (stadium-shape3: once the MLS GO band is painted in, or the picture failed)');
 assert.ok(!/raycast|needsUpdate\s*=\s*true|getContext\('webgl/.test(src.replace(/tex\.needsUpdate/g,'')),'R7/M6: no raycasts, re-colours or a second context on stadium meshes');});
console.log('stadium2-layout: '+n+' ok');
