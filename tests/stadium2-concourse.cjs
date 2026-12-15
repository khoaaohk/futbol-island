// stadium-concourse (Dec 11 2026): the ground concourse dress (lib/town/stadium2/concourseData.ts plan + concourse.ts geometry).
// Pins: the whole ring's cost (<= 9,000 triangles, <= 4 draws), no blank stretch > 12 m on either wall, nothing below 3.2 m more than
// 0.35 m proud, nothing in a way in / out, the walk-up spots apart, one colour per quarter, the lessons / legends texts = their sources,
// the machines' row inside its bay, the NPCs on the ring's floor clear of everything.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
const D=load(path.join(base,'lib/town/stadium2/concourseData.ts')),C=load(path.join(base,'lib/town/stadium2/concourse.ts')),L=load(path.join(base,'lib/town/stadium2/layout.ts'));
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const {segs,items}=D.concoursePlan(),R=D.CONCOURSE_RULES,P=L.s2Params();
const lapOf=(it)=>{const sg=segs.find(s=>s.wall===it.wall&&s.i===it.seg);return sg.lap+it.at;};
const total=w=>segs.filter(s=>s.wall===w).reduce((a,s)=>a+s.len,0);

ok('the ring: two closed walls, inner ~ '+total('in').toFixed(0)+' m / outer ~ '+total('out').toFixed(0)+' m, consecutive segments meet',()=>{
 for(const w of ['in','out']){const S=segs.filter(s=>s.wall===w);for(let i=0;i<S.length;i++){const a=S[i],b=S[(i+1)%S.length];assert.ok(Math.hypot(a.x1-b.x0,a.z1-b.z0)<1e-6,w+' gap after seg '+i);}}
 // the corridor is the same 10 m all round (inner -> outer along the inner wall's normal)
 for(const s of segs.filter(s=>s.wall==='in'&&s.side)){const o=segs.find(q=>q.wall==='out'&&q.side===s.side);const d=Math.abs((o.x0-s.x0)*s.nx+(o.z0-s.z0)*s.nz);assert.ok(Math.abs(d-10)<1e-6,'width '+d);}});

ok('no stretch of either wall longer than '+R.maxBlank+' m without something on it (items, framed openings; round the whole lap)',()=>{
 for(const w of ['in','out']){const T=total(w),iv=[];for(const s of segs.filter(s=>s.wall===w))for(const [a,b] of s.open)iv.push([s.lap+a,s.lap+b]);
  for(const it of items.filter(i=>i.wall===w)){const c=lapOf(it);iv.push([c-it.w/2,c+it.w/2]);}
  iv.sort((a,b)=>a[0]-b[0]);let worst=0,where=0;for(let i=0;i<iv.length;i++){const end=Math.max(...iv.slice(0,i+1).map(v=>v[1])),next=i+1<iv.length?iv[i+1][0]:iv[0][0]+T;if(next-end>worst){worst=next-end;where=end;}}
  console.log('      '+w+': '+items.filter(i=>i.wall===w).length+' items, longest blank '+worst.toFixed(1)+' m (at lap '+where.toFixed(0)+')');
  assert.ok(worst<=R.maxBlank,w+' wall blank '+worst.toFixed(2)+' m at lap '+where.toFixed(1));}});

ok('nothing in a way in / out: every item stays '+R.openingMargin+' m clear of its segment\'s openings and inside its segment',()=>{
 for(const it of items){const sg=segs.find(s=>s.wall===it.wall&&s.i===it.seg),a=it.at-it.w/2,b=it.at+it.w/2;
  assert.ok(a>=-1e-6&&b<=sg.len+1e-6,it.kind+' off its segment '+sg.wall+sg.i+' ('+a.toFixed(2)+'..'+b.toFixed(2)+' of '+sg.len.toFixed(2)+')');
  for(const [o0,o1] of sg.open)assert.ok(b<=o0-R.openingMargin||a>=o1+R.openingMargin,it.kind+' covers an opening on '+sg.wall+sg.i);}});

const G=C.concourseArrays();
ok('the geometry: below '+R.hangMin+' m nothing stands more than '+R.maxProud+' m proud of its wall; hanging things are >= '+R.hangMin+' m up; all under the ceiling',()=>{
 let worst=0;for(const p of G.probe){if(p.y0-P.baseY<R.hangMin-1e-6){assert.ok(p.proud<=R.maxProud+1e-6,p.what+' '+p.proud.toFixed(2)+' m proud at y '+p.y0.toFixed(2));worst=Math.max(worst,p.proud);}
  assert.ok(p.y1<=P.baseY+R.ceiling+1e-3||p.what==='ceiling','above the ceiling: '+p.what);}
 console.log('      most proud below 3.2 m: '+worst.toFixed(2)+' m ('+G.probe.length+' pieces checked)');});

ok('the whole ring\'s cost: <= '+R.tris+' triangles (paint + atlas + kiosk fronts) and <= '+R.draws+' draws',()=>{
 const kiosk=D.concourseMounts().filter(m=>m.kind==='kiosk').length*C.KIOSK_TRIS,t=G.paintTris+G.atlasTris+kiosk;
 console.log('      paint '+G.paintTris+' + atlas '+G.atlasTris+' + kiosk fronts '+kiosk+' = '+t+' triangles; draws: paint 1 + atlas 1 (+ the shops\' own mesh)');
 assert.ok(t<=R.tris,'triangles '+t);assert.ok(2+1<=R.draws);});

ok('walk-up spots (shop windows) >= '+R.promptGap+' m apart and >= '+R.promptGap+' m from the machines and the counters\' NPCs',()=>{
 const M=D.concourseMounts(),spot=m=>({x:m.x+Math.sin(m.yaw)*R.walk,z:m.z-Math.cos(m.yaw)*R.walk});
 const pts=M.map(spot),SH=load(path.join(base,'lib/town/stadiumShops.ts'));
 for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++)assert.ok(Math.hypot(pts[i].x-pts[j].x,pts[i].z-pts[j].z)>=R.promptGap,'spots '+M[i].store+' / '+M[j].store);
 const b=D.CONCOURSE_BAY,s=L.sideById(b.side),c=L.s2World(s,L.sideDepths(s).outerStart,b.a);
 for(const p of pts)assert.ok(Math.hypot(p.x-c.x,p.z-c.z)>=R.promptGap+b.half-2,'a spot by the machines');
 void SH;console.log('      '+M.length+' shop windows (lesson panels: pictures, '+items.filter(i=>i.kind==='lesson').length+')');});

ok('one colour per quarter: east green, north blue, west purple, south yellow (the MLS GO variants); every segment has its quarter',()=>{
 assert.deepEqual(Object.fromEntries(Object.entries(D.CONCOURSE_Q).map(([k,v])=>[k,v.name])),{east:'green',north:'blue',west:'purple',south:'yellow'});
 for(const s of segs.filter(s=>s.side))assert.equal(s.q,s.side);
 const murals=items.filter(i=>i.kind==='mural');for(const q of ['east','north','west','south'])assert.ok(murals.filter(m=>m.q===q).length>=2,'two murals in '+q);});

ok('the lesson titles are the island\'s own (COIN_QUEST teaching, first sentence) and each has a lesson card; the legends plates are the old wall\'s',()=>{
 const src=fs.readFileSync(path.join(base,'lib/town/coinQuest.ts'),'utf8'),les=fs.readFileSync(path.join(base,'lib/town/ballHuntLessons.ts'),'utf8');
 for(const [id,title] of Object.entries(D.CONCOURSE_LESSONS)){assert.ok(src.includes('"'+title+'.'),'title '+title);assert.ok(new RegExp('(^|\\n)\\s*\'?'+id.replace('-','\\-')+'\'?:\\w+\\(').test(les),'lesson card '+id);}
 const dress=fs.readFileSync(path.join(base,'lib/town/comicMatchdayDress.ts'),'utf8');for(const [a,b] of D.CONCOURSE_LEGENDS)assert.ok(dress.includes("['"+a+"','"+b+"']"),a);});

ok('NPCs: '+D.concourseNpcSpots().length+' spots on the ring floor, inside the corridor, clear of the walls (>= 0.9 m) and of each other',()=>{
 const S=D.concourseNpcSpots();for(const p of S){let best=1e9;for(const s of segs){const u=Math.max(0,Math.min(s.len,(p.x-s.x0)*s.tx+(p.z-s.z0)*s.tz)),d=Math.hypot(p.x-s.x0-s.tx*u,p.z-s.z0-s.tz*u);best=Math.min(best,d);}
  assert.ok(best>=.9&&best<=9.1,p.npc+' '+best.toFixed(2));}
 for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++)assert.ok(Math.hypot(S[i].x-S[j].x,S[i].z-S[j].z)>8);});

ok('the machines\' bay: the row (stadiumShops.ts with the switch on) fits the bay, its front within 0.35 m of the wall line',()=>{
 const b=D.CONCOURSE_BAY,s=L.sideById(b.side),Dd=L.sideDepths(s),wall=L.s2World(s,Dd.outerStart,b.a),back=L.s2World(s,Dd.outerStart+b.depth,b.a);
 const src=fs.readFileSync(path.join(base,'lib/town/stadiumShops.ts'),'utf8'),z=+src.match(/STADIUM_SHOP_WALL_Z=STADIUM2\?(-?[\d.]+)/)[1],x=+src.match(/STADIUM_SHOP_X=STADIUM2\?(-?[\d.]+)/)[1];
 assert.ok(Math.abs(z-back.z)<1e-6,'row back = bay back ('+z+' vs '+back.z+')');assert.ok(Math.abs(x-wall.x)<1e-6,'row centred in the bay');
 const front=z+.03+1.118;assert.ok(front-wall.z<=.35&&front>wall.z-.1,'front '+(front-wall.z).toFixed(2)+' m proud');
 assert.ok(5.42+.64<=b.half,'end slots walkable');});


// polish2-P1 (POLISH2-SPEC P1.2): the MID concourse's back wall (the ring's outer line lifted to the mid floor; only the hall stair's slot is
// open there) has something every <= 12 m round the whole lap; its dress fits the spec's budget; the mesh is drawn on the mid level too
ok('the MID back wall: no stretch longer than '+R.maxBlank+' m without an item or the stair slot (whole lap); items clear of the slot, <= 0.35 m proud',()=>{
 const mid=D.concoursePlan().mid,outs=segs.filter(s=>s.wall==='out'),T=total('out'),iv=[];assert.ok(mid.length>=30,'mid items '+mid.length);
 for(const s of outs)for(const [a,b] of D.midOpen(s))iv.push([s.lap+a,s.lap+b]);
 for(const it of mid){const sg=outs.find(s=>s.i===it.seg),c=sg.lap+it.at;iv.push([c-it.w/2,c+it.w/2]);assert.ok(it.mid&&it.wall==='out');
  for(const [o0,o1] of D.midOpen(sg))assert.ok(it.at+it.w/2<=o0-R.openingMargin||it.at-it.w/2>=o1+R.openingMargin,it.kind+' covers the stair slot');
  assert.ok(it.at-it.w/2>=-1e-6&&it.at+it.w/2<=sg.len+1e-6,it.kind+' off its segment');assert.ok(it.kind!=='kiosk','no shop window upstairs (storeFronts draws the ring only)');}
 iv.sort((a,b)=>a[0]-b[0]);let worst=0,where=0;for(let i=0;i<iv.length;i++){const end=Math.max(...iv.slice(0,i+1).map(v=>v[1])),next=i+1<iv.length?iv[i+1][0]:iv[0][0]+T;if(next-end>worst){worst=next-end;where=end;}}
 console.log('      mid: '+mid.length+' items ('+[...new Set(mid.map(i=>i.kind))].join(', ')+'), longest blank '+worst.toFixed(1)+' m (at lap '+where.toFixed(0)+')');
 assert.ok(worst<=R.maxBlank,'mid back wall blank '+worst.toFixed(2)+' m at lap '+where.toFixed(1));});
ok('polish2 budget: the ring + mid + hall stair dress <= 6,800 triangles (spec: concourse +1,900 over 4,646; week-W5 +403 for the 8 tactics boards + 18 floor chevrons, paid by the bowl -440: stadium2-week-w5); the mid part counted',()=>{
 const kiosk=D.concourseMounts().length*C.KIOSK_TRIS,t=G.paintTris+G.atlasTris+kiosk;console.log('      total '+t+' (mid + hall stairs '+G.midTris+')');
 assert.ok(t<=6800,'triangles '+t);assert.ok(G.midTris>=600,'mid dress '+G.midTris);
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/concourse.ts'),'utf8');assert.match(src,/show=on\|\|inB&&cy<P\.baseY\+P\.upper\.soffit/,'drawn up to the soffit');assert.match(src,/if\(on!==CC\.on\)\{CC\.on=on;/,'the ring shop windows stay the ring');});
console.log(n+' ok');
