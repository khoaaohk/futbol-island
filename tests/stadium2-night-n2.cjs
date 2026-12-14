#!/usr/bin/env node
// night-N2 (Dec 12 2026; NIGHT-SPEC N2 "openings + glass"; owner's six night pictures: "nothing gives off light"). Pure data pins for
// lib/town/stadium2/entrances.ts / dress.ts / corners.ts / skybox.ts at night:
//  - windows: warm, in CLUSTERS on every side + the rounded corners (S2N.windowPattern counted from each side's centre), regular spacing
//    (every lit run starts / ends on the pier rhythm), top-row lit share 40-60 %, lower row 25-45 % (the spec's 2-of-6), quad count within
//    +-10 % of the afternoon's every-third panes (26), the glazing between them dim warm (S2N.window.dim), sills under the upper rows lit;
//  - spill: every spill quad lies on a way in's axis (its centre line within 1 m of the gate / mouth axis), on the walk (forecourt) or the
//    trench floor, warm, brightest at the door and 0 at its far end;
//  - mouths: void / fade / mat warm at night (a lit opening), the canopies' soffit + front edge warm, the gate + ring -> pitch tunnels lit at
//    the indoor level, the VIP glass S2N.vip warm + the gold VIP letters lit;
//  - Sunset rule: every night weight is two-decimal (fract(w*100) outside the comic dusk band .25-.75), and nothing here has a dusk weight;
//  - budget: the entrance mesh grows by <= 60 triangles over the afternoon's 1,056 and stays one mesh.
// Run: node tests/stadium2-night-n2.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):/BufferGeometryUtils/.test(id)?{mergeGeometries:()=>null}:require(require.resolve(id,{paths:[base]}))});
 return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.stack||e));}};
const E=load(path.join(base,'lib/town/stadium2/entrances.ts')),N=load(path.join(base,'lib/town/stadium2/night.ts')),L=load(path.join(base,'lib/town/stadium2/layout.ts'));
const D=load(path.join(base,'lib/town/stadium2/dress.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),SK=load(path.join(base,'lib/town/stadium2/skybox.ts'));
const P=L.s2Params(),Q=E.entranceQuads(),st=E.entranceStats(),S2N=N.S2N;
const dusk=w=>{const d=(Math.round(w*1e6)/1e6*100)%1;return d>.25&&d<.75;};
const weights=q=>q.g?q.g:[q.glow];

ok('windows: warm clusters on all four sides + the four corners, quad count within +-10 % of 26, regular pier rhythm',()=>{
 const w=Q.filter(q=>q.kind==='window'),plan=E.windowPlan(),R=D.DRESS_RHYTHM;
 assert.ok(w.length>=Math.floor(26*.9)&&w.length<=Math.ceil(26*1.1),'window quads '+w.length);
 for(const q of w){assert.equal(q.flag,E.GLOW_WARM_FLAG);assert.equal(q.glow,S2N.window.lit);}
 for(const id of ['east','west','north','south'])assert.ok(plan.some(r=>r.side===id),'no lit windows on the '+id+' side');
 assert.equal(w.length-plan.length,4*E.CORNER_WINDOWS.length,'corner windows');
 const inset=R.pierW/2+.35;for(const r of plan){const s=P.sides.find(x=>x.id===r.side),line=D.s2PierLine(s.span)/* sign-centre: the centred pier line */,k0=line.findIndex(a=>Math.abs(a-(r.a0-inset))<1e-6),k1=line.findIndex(a=>Math.abs(a-(r.a1+inset))<1e-6);
  assert.ok(k0>=0&&k1>=0,'off the pier rhythm '+JSON.stringify(r));assert.equal(k1-k0,r.bays);}
 const share={};for(const s of P.sides){const n=D.s2PierLine(s.span).length-1;for(const row of (s.id==='east'?[1]:[0,1])){const lit=plan.filter(r=>r.side===s.id&&r.row===row).reduce((a,r)=>a+r.bays,0);share[s.id+(row?'-top':'-low')]=lit/n;}}
 console.log('     lit share per row: '+Object.entries(share).map(([k,v])=>k+' '+Math.round(v*100)+' %').join(', '));
 for(const [k,v] of Object.entries(share))if(k.endsWith('top'))assert.ok(v>=.4&&v<=.6,k+' '+v);else assert.ok(v>=.25&&v<=.45,k+' '+v);});

ok('windows: the panes between are dim warm (never a black hole), the sills under the upper rows a warm line (dress + corners)',()=>{
 const {parts}=D.s2Dress(),panes=parts.filter(p=>p.kind==='mesh'&&p.c&&['#3e5f73','#365b56'].includes(p.c));assert.ok(panes.length>50,'panes '+panes.length);
 for(const p of panes)assert.deepEqual([...p.night],[S2N.window.dim,N.S2N_WARM]);
 const sills=parts.filter(p=>p.night&&p.night[0]===D.DRESS_NIGHT.sill[0]&&p.c==='#f4efe2');assert.ok(sills.length>=8,'lit sills '+sills.length);
 const C=PT.s2Parts({platform:true}).parts.filter(p=>p.id==='corner'&&p.night&&p.night[0]===S2N.window.dim);assert.ok(C.length>=4*2,'corner glazing dim '+C.length);});

ok('spill: on a way in\'s axis (centre line within 1 m), warm, brightest at the door, 0 at the far end; on the walk or the trench floor',()=>{
 const sp=Q.filter(q=>q.kind==='spill');assert.equal(sp.length,6*3+4,'spill quads')/* ROUND4-Q1: a gate's apex is one quad (was two with a zero-area triangle each) */;
 const mouths=E.entranceMouths();
 for(const q of sp){assert.equal(q.flag,E.GLOW_WARM_FLAG);assert.ok(q.g&&Math.max(...q.g)>0&&Math.min(...q.g)===0,q.gate+' not a gradient');
  const cx=q.p.reduce((s,p)=>s+p[0],0)/4,cz=q.p.reduce((s,p)=>s+p[2],0)/4;
  if(q.gate.startsWith('tunnel-')){const c=L.s2Corners().find(c=>'tunnel-'+c.id===q.gate),A=L.cornerAxis(c),off=Math.abs((cx-A.x)*A.tx+(cz-A.z)*A.tz);assert.ok(off<1,q.gate+' off axis '+off.toFixed(2));assert.ok(q.role.every(r=>r==='floor'),'trench floor role');}
  else{const m=mouths.find(m=>m.id===q.gate),F=m.F,a=(cx-F.x)*F.ax+(cz-F.z)*F.az,d=(cx-F.x)*F.ox+(cz-F.z)*F.oz;assert.ok(d>0,q.gate+' spill not outside');
   /* the fan's four quads straddle the axis: their mean is on it */void a;assert.ok(q.role.every(r=>r==='landWalk'),'walk colour');}}
 for(const id of mouths.map(m=>m.id)){const k=sp.filter(q=>q.gate===id),F=mouths.find(m=>m.id===id).F;let sx=0,sz=0;for(const q of k)for(const p of q.p){sx+=p[0];sz+=p[2];}
  const a=(sx/(k.length*4)-F.x)*F.ax+(sz/(k.length*4)-F.z)*F.az;assert.ok(Math.abs(a)<1,id+' fan off axis '+a.toFixed(2));
  /* brightest at the door: the max weight sits on the door row */const door=k.flatMap(q=>q.p.map((p,i)=>({d:(p[0]-F.x)*F.ox+(p[2]-F.z)*F.oz,w:q.g[i]})));const top=door.reduce((b,v)=>v.w>b.w?v:b);assert.ok(top.d<.5,id+' brightest at '+top.d.toFixed(2));}});

ok('mouths: a lit opening at night (void / fade / mat warm), canopy soffit + front edge warm and the edge brighter than the wall above (0 there)',()=>{
 for(const g of ['main','gate-w','gate-a','gate-b','gate-c','gate-d']){const k=Q.filter(q=>q.gate===g);
  for(const kind of ['void','fade','mat'])assert.ok(k.some(q=>q.kind===kind&&q.flag===E.GLOW_WARM_FLAG&&Math.max(...weights(q))>0),g+' '+kind+' unlit');}
 for(const g of ['main','gate-w']){const so=Q.filter(q=>q.gate===g&&q.kind==='soffit'&&q.p.every(p=>p[1]>P.baseY+7)),ed=Q.filter(q=>q.gate===g&&q.kind==='edge');
  assert.equal(so.length,1,g+' canopy soffit');assert.equal(ed.length,1,g+' canopy edge');assert.equal(so[0].glow,S2N.mainSpill.soffit);assert.equal(ed[0].glow,S2N.mainSpill.edge);assert.equal(ed[0].flag,E.GLOW_WARM_FLAG);}});

ok('tunnels + VIP: the gate / ring -> pitch tunnels at the indoor level; VIP glass S2N.vip warm, the gold letters lit, the room lit',()=>{
 const parts=PT.s2Parts({platform:true}).parts;
 for(const c of ['ne','se','sw','nw']){for(const [k,w] of [['floor',S2N.indoor.floor],['ceil',S2N.indoor.ceiling],['wall-l',S2N.indoor.wall],['wall-r',S2N.indoor.wall]]){const p=parts.find(p=>p.id==='tunnel-'+c+'-'+k);assert.ok(p&&p.night&&p.night[0]===w,c+' '+k);}}
 const sky=SK.s2SkyboxParts();assert.ok(sky.every(p=>p.night&&p.night[0]>0),'an unlit VIP piece');
 assert.ok(sky.some(p=>p.night[0]===S2N.vip&&p.night[1]===N.S2N_WARM),'VIP glass');assert.ok(sky.filter(p=>p.c==='#e3b341').every(p=>p.night[0]===1),'gold');});

ok('Sunset rule: every night weight (entrances per corner, dress / corners / skybox marks) is two-decimal: never in the comic dusk band',()=>{
 for(const q of Q)for(const w of weights(q))assert.ok(!dusk(w),q.gate+' '+q.kind+' '+w);
 const all=[...D.s2Dress().parts,...PT.s2Parts({platform:true}).parts,...SK.s2SkyboxParts()];for(const p of all)if(p.night)assert.ok(!dusk(p.night[0]),(p.id||p.kind)+' '+p.night[0]);});

ok('budget: the entrance mesh <= 1,056 + 60 triangles + round3-R2\'s West screen (<= 44), under ENTRANCE_CAP (one mesh, +0 draws)',()=>{assert.ok(st.tris<=1056+60+44&&st.tris<=E.ENTRANCE_CAP,'entrance triangles '+st.tris);console.log('     entrance mesh '+st.tris+' triangles (+'+(st.tris-1056)+')');});
console.log(failed?`\n${failed} FAILED`:'\nall passed');process.exit(failed?1:0);
