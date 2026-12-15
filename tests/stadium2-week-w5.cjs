// week-W5 INSIDE DRESS (Dec 14 2026; WEEK-AUDIT-DEC14 fix 9 / T3, fix 11, wayfinding): the mid concourse's 8 TACTICS BOARDS (one per blank
// face of the 4 vomitory stair cores: centred, one size + height, 8 different ideas in the teaching order round the lap, nothing off a
// board), the ring's sun-shadow RECEIVERS off while the camera is in the ring (on again in the stands / mid / pitch side), the floor
// chevrons at every way in / out, the atlas rows, and the triangle trade (concourse + vs the bowl's buried faces -).
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
const D=load(path.join(base,'lib/town/stadium2/concourseData.ts')),C=load(path.join(base,'lib/town/stadium2/concourse.ts')),L=load(path.join(base,'lib/town/stadium2/layout.ts')),Pt=load(path.join(base,'lib/town/stadium2/parts.ts'));
const T=require(require.resolve('three',{paths:[base]}));
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const P=L.s2Params(),A=C.concourseArrays(),TB=D.TACTIC_BOARD,TAC=D.CONCOURSE_TACTICS;
/** the order the audit's list asks for (week-W5 brief): shape, then keep it, move it, win it back */
const ORDER=['shape','triangles','width','depth','switch','overlap','thirdman','press'];
// base counts (fix-3 46485985b): bowl parts 23,767; ring + mid concourse dress 6,362 (paint 5,318 + atlas 736 + kiosks 308)
const BOWL0=23767,CC0=6362;

ok('8 tactics boards: one per blank face of the 4 vomitory cores (the landing END + the SIDE over the walkway), centred +-2 cm, one height',()=>{
 const B=A.tactics;assert.equal(B.length,8);const cores=new Map();
 for(const s of P.sides){const F=L.deckFrame(s);for(const v of F.voms){const id=s.id+(v.dir>0?'+':'-'),eF=v.ae+v.dir*.03,dF=v.d1+.075;
  const end=L.s2World(s,(v.d0+v.d1)/2,eF,F.mid),side=L.s2World(s,dF,(v.at+v.ae)/2,F.mid);cores.set(id,{end,side});}}
 assert.equal(cores.size,4,'four vomitory cores');
 for(const b of B){const c=cores.get(b.core);assert.ok(c,'board on a core '+b.core);const w=c[b.face];assert.ok(Math.hypot(b.x-w.x,b.z-w.z)<=.02,b.id+' off centre by '+Math.hypot(b.x-w.x,b.z-w.z).toFixed(3));
  assert.ok(Math.abs(b.y-(P.baseY+P.concourse.top))<1e-6,'one height: the mid floor');}
 assert.equal(new Set(B.map(b=>b.core+b.face)).size,8,'no face twice');});

ok('8 different ideas, in the teaching order round the lap ('+ORDER.join(' > ')+'), each with 5-7 players and 2-3 arrows',()=>{
 assert.equal(TAC.map(t=>t.id).join(),ORDER.join());const B=A.tactics;for(let k=1;k<B.length;k++)assert.ok(B[k].lap>B[k-1].lap,'lap order');assert.equal(B.map(b=>b.id).join(),ORDER.join());
 for(const t of TAC){assert.ok(t.dots.length>=5&&t.dots.length<=7,t.id+' players '+t.dots.length);assert.ok(t.arrows.length>=2&&t.arrows.length<=3,t.id+' arrows');
  assert.ok(t.title.length<=16&&t.tip.split(' ').length<=8,t.id+' words short');for(const [u,v] of t.dots)assert.ok(Math.abs(u)<=.95&&Math.abs(v)<=.9,t.id+' dot on the pitch');
  for(const [u0,v0,u1,v1] of t.arrows)for(const [u,v] of [[u0,v0],[u1,v1]])assert.ok(Math.abs(u)<=.95&&Math.abs(v)<=.9,t.id+' arrow on the pitch');}
 assert.equal(new Set(TAC.map(t=>t.title)).size,8);});

ok('nothing off a board: every board triangle lies inside its frame (w '+TB.w+' m, '+TB.y0+'-'+TB.y1+' m over the mid floor, <= 6 cm proud)',()=>{
 const p=A.paint.pos;let seen=0;
 for(const b of A.tactics){const rx=b.nz,rz=-b.nx;for(let i=0;i<p.length;i+=9){const pts=[0,1,2].map(k=>{const x=p[i+k*3]-b.x,y=p[i+k*3+1]-b.y,z=p[i+k*3+2]-b.z;return {u:x*rx+z*rz,y,o:x*b.nx+z*b.nz};});
  if(!pts.every(q=>q.o>.005&&q.o<.08&&Math.abs(q.u)<1.6&&q.y>TB.y0-.05&&q.y<TB.y1+.3))continue;seen++;
  for(const q of pts){assert.ok(Math.abs(q.u)<=TB.w/2+1e-6,b.id+' x '+q.u.toFixed(3));assert.ok(q.y>=TB.y0-1e-6&&q.y<=TB.y1+1e-6,b.id+' y '+q.y.toFixed(3));}}}
 assert.ok(seen>=8*40,'board triangles found '+seen);});

ok('the boards\' words: 8 atlas cells of 256 x 64 in the rows under the old layout (S2_TACTIC_WORDS), one per idea, inside the canvas',()=>{
 assert.equal(C.S2_TACTIC_WORDS,true);const R=TAC.map((_,k)=>C.tacticRect(k));for(const r of R){assert.ok(r[1]>=1024&&r[1]+r[3]<=1152&&r[0]+r[2]<=1024);}
 assert.equal(new Set(R.map(r=>r.join(','))).size,8);
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/concourse.ts'),'utf8');assert.match(src,/AH=S2_TACTIC_WORDS\?1152:1024/);assert.match(src,/CONCOURSE_TACTICS\.forEach\(\(_,k\)=>paintTactic\(ctx,k\)\)/);});

ok('fix 11: in the ring the enclosed receivers take NO sun shadow; in the stands, on the mid concourse and at pitch side they do',()=>{
 const town=new T.Group(),paint=new T.MeshLambertMaterial(),mk=n=>{const m=new T.Mesh(new T.BufferGeometry(),paint);m.name=n;m.receiveShadow=true;town.add(m);return m;};
 const rec=C.S2_RING_RECEIVERS.filter(n=>n!=='stadium2-concourse').map(mk),other=mk('stadium2-pitch-other');
 const cc=C.mountConcourse({town,paint,labels:null,withBand:()=>{}}),all=[cc.meshes[0],...rec],e=L.sideById('east'),Dp=L.sideDepths(e),mid=(Dp.lowerBack+Dp.outerStart)/2;
 const cam=(d,a,h)=>{const w=L.s2World(e,d,a,h);cc.update(w.x,w.y,w.z);};
 cam(mid,-40,3.9);assert.ok(all.every(m=>m.receiveShadow===false),'ring: receivers off');assert.equal(other.receiveShadow,true,'not a ring mesh: untouched');
 cam(mid,-40,P.concourse.top+3.9);assert.ok(all.every(m=>m.receiveShadow===true),'mid concourse: on');
 cam(mid,40,3.9);assert.ok(all.every(m=>m.receiveShadow===false),'ring again');
 cam(e.inner+8,20,6);assert.ok(all.every(m=>m.receiveShadow===true),'lower stand: on');
 cam(e.inner+6,0,2.5);assert.ok(all.every(m=>m.receiveShadow===false),'the Main Entrance passage under the lower stand: off');
 cam(e.inner+6,0,9);assert.ok(all.every(m=>m.receiveShadow===true),'over the passage (the stand): on');
 cam(mid,-20,3.9);cam(e.inner-3,0,2);assert.ok(all.every(m=>m.receiveShadow===true),'pitch side: on');
 const src=fs.readFileSync(path.join(base,'lib/town/stadium2/concourse.ts'),'utf8');assert.match(src,/if\(sh!==shaded\)\{shaded=sh;ringShadow\(sh\);\}/,'flipped only on a change (never per frame)');cc.dispose();});

ok('wayfinding: a floor chevron at every way in / out of the ring (14) and at the foot of every mid vomitory flight (4)',()=>{
 const ring=A.chevrons.filter(c=>c.level==='ring'),mid=A.chevrons.filter(c=>c.level==='mid');assert.equal(ring.length,14);assert.equal(mid.length,4);
 const ids=new Set();for(const sg of D.concoursePlan().segs)sg.openId.forEach(id=>ids.add(sg.wall+':'+id));assert.equal(ids.size,14,'one per opening');});

ok('the trade: the concourse + is paid by the bowl (capless stair posts, parapet / core / hall-landing boxes as seen faces); bowl <= '+BOWL0+', bowl + ring dress <= the base',()=>{
 const {parts}=Pt.s2Parts({platform:false}),bowl=parts.reduce((s,p)=>s+(p.kind==='box'||p.kind==='obox'||p.kind==='beam'?12:p.kind==='mesh'?p.pos.length/9:2),0);
 const cc=A.paintTris+A.atlasTris+D.concourseMounts().length*C.KIOSK_TRIS;console.log('      bowl parts '+bowl+' ('+(bowl-BOWL0)+'), ring + mid dress '+cc+' (+'+(cc-CC0)+'), net '+(bowl-BOWL0+cc-CC0));
 assert.ok(bowl<=BOWL0-440,'bowl '+bowl);assert.ok(cc<=CC0+403,'concourse '+cc);assert.ok(bowl+cc<=BOWL0+CC0,'net');});

ok('branding: no "MLS GO" in the boards\' words or anything week-W5 added to the strings',()=>{
 for(const t of TAC)for(const w of [t.title,t.tip])assert.ok(!/MLS|GO STADIUM/i.test(w),w);});
console.log(n+' ok');
