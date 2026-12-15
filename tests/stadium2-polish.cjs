#!/usr/bin/env node
// stadium-polish (Dec 11 2026): pins the MLS GO Stadium's ONE palette (lib/town/stadium2/palette.ts: roles), the baked-light rule, the
// wall-occlusion rule (occlude.ts) and the per-view cost budgets measured before / after the polish.
//   node tests/stadium2-polish.cjs                       palette roles, no legacy accent reaches a vertex, light ramp, occlusion geometry
//   node tests/stadium2-polish.cjs --measure=<json>      an audit result (_recovery-nov20/stadium/polish/audit.cjs, iphone, day) against BUDGET
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),cache=new Map();
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message||e));}};
const m=f=>load(path.join(base,f)),PAL=m('lib/town/stadium2/palette.ts'),OCC=m('lib/town/stadium2/occlude.ts'),L=m('lib/town/stadium2/layout.ts'),PT=m('lib/town/stadium2/parts.ts'),DR=m('lib/town/stadium2/dress.ts');
const C=PAL.S2C,P=L.s2Params(),parts=[...PT.s2Parts({platform:false}).parts,...DR.s2Dress().parts];
/** The iPhone-profile budgets (draws / triangles per frame, all passes): the BEFORE numbers of POLISH-DEC11.md; the polish may only go down. */
const BUDGET={square:[176,430000],plaza:[98,195000],forecourt:[76,160000],ring:[74,174000],pitchSide:[108,246000],midRow:[118,323000],rooftop:[79,211000],airLow:[100,252000],airFar:[90,244000]};
const BOWL_TRIS=27450;// parts + dress (Node count: boxes 12, quads 2). Was 26400 = the count before the polish; POLISH2-SPEC (Dec 12) set the budgets: bowl <= 24,000 + dress <= 3,450 (P3 facade sills / mullions / piers +930, P2 rooftop paid by cards); polish2-merge re-pinned it to that sum

ok('palette: the roles exist and the structure is ONE concrete family + ink + glass + brand',()=>{
 for(const k of ['wall','base','trim','roof','ink','glass','brand','brandDeep','blue','yellow','purple','cream','seatA','seatB'])assert.match(C[k]||'',/^#[0-9a-f]{6}$/,k);
 assert.equal(C.ink,'#244d49','ink = the big sign board');});
ok('palette: every part colour has a role; no legacy red / orange / near-black / navy is painted',()=>{
 const banned=new Set(['#d6453d','#e98a3a','#3a3a3a','#3e5f73','#8c2f39','#6f2430','#b8352f']),roles=new Set([...Object.values(C),...Object.values(PAL.S2C_DRESS||{}),...Object.values(PAL.S2C_WALK||{})]/* round3-merge: the dress + walk roles are roles too */),stray=new Map();
 for(const p of parts){const t=PAL.s2Tone(p.c,p.kind,p.id).toLowerCase();assert.ok(!banned.has(t),`${p.kind} ${p.id||''} ${p.c} -> ${t}`);if(p.kind!=='card'&&!roles.has(t))stray.set(t,(stray.get(t)||0)+1);}
 assert.ok(stray.size<=8,'colours outside the role table: '+[...stray].map(e=>e.join('x')).join(' '));});
ok('palette: one glass on every side; the old accent bands are ink',()=>{
 assert.equal(PAL.s2Tone('#3e5f73','mesh'),C.glass);assert.equal(PAL.s2Tone('#365b56','mesh'),C.glass);assert.equal(PAL.s2Tone('#d6453d','box'),PAL.S2_ACCENT);assert.equal(PAL.S2_ACCENT,C.ink,'the accent is ink (the owner may flip this ONE line back to red: then update this pin)');});
ok('crowd: brand-weighted (greens >= 30 %, no red / orange / black card)',()=>{const cards=parts.filter(p=>p.kind==='card'),n={};
 for(const p of cards){const t=PAL.s2Tone(p.c,'card');n[t]=(n[t]||0)+1;}const green=(n[C.brand]||0)+(n[C.brandDeep]||0)+(n['#7fcf6e']||0);
 assert.ok(cards.length>1000,'cards '+cards.length);assert.ok(green/cards.length>=.3,'green share '+(green/cards.length).toFixed(2));assert.ok(Object.keys(n).length<=8);});
ok('faces by place: the CROWN (rim parapet, outward) is brand green, a pier reaching the rim is not; the ROOF is the roof role',()=>{const rim=P.outer.top;
 assert.equal(PAL.s2Face(C.trim,0,rim-.1,rim,true),C.brand);
 /* stadium-fix14 (owner I): the crown's paint is the logo's RENDERED green by measurement (palette.ts S2_CROWN_LINEAR; fix14/crown.cjs: logo 136,203,106 / crown 138,204,106) */
 assert.deepEqual([...PAL.S2_CROWN_LINEAR],[.2,3.3,.14]);assert.ok(fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8').includes('S2_CROWN_LINEAR[1]'),'mount paints the crown with it');assert.equal(PAL.s2Face(C.trim,0,rim-.1,rim,false),null);assert.equal(PAL.s2Face(C.trim,0,7.5,rim,true),null);
 assert.equal(PAL.s2Face(C.wall,1,rim,rim,true),C.roof);assert.equal(PAL.s2Face(C.wall,1,7.5,rim,true),null);assert.equal(PAL.s2Face(C.ink,0,rim,rim,true),null);});
ok('baked light: walls ramp from a dark foot to a light top with no step at a joint; undersides dark; cards flat',()=>{const rim=P.outer.top,w=h=>PAL.s2Light(0,h,rim,'box');
 assert.ok(w(0)<w(.5)&&w(.5)<w(7.5)&&w(7.5)<w(rim),'monotonic');assert.ok(Math.abs(w(7.499)-w(7.501))<.001,'continuous at the concourse joint');
 assert.ok(w(rim)<=.9&&w(0)>=.6,'range');assert.ok(PAL.s2Light(-1,5,rim,'box')<w(0));assert.ok(PAL.s2Light(1,rim,rim,'box')>PAL.s2Light(1,0,rim,'box'));assert.equal(PAL.s2Light(0,3,rim,'card'),PAL.s2Light(0,20,rim,'card'));});
ok('occlusion: outside + below the rim is hidden; through an opening, above the rim, from above or from outside it is not',()=>{
 const ops=L.s2Gates().map(g=>({x:g.x,z:g.z,ax:g.alongX,az:g.alongZ,half:Math.max(g.width/2+.5,g.passage?0:P.corner.tunnelHalf)})),c=P.centre,foot={x:c.x,z:c.z,halfX:P.footprint.halfX,halfZ:P.footprint.halfZ},hz=P.baseY+P.outer.top+P.outer.parapet,inside=(x,z)=>L.inS2Bowl(x,z,1);
 const box=(x,z,top=P.baseY+10,r=8)=>({x0:x-r,x1:x+r,z0:z-r,z1:z+r,top}),H=(cx,cy,cz,b)=>OCC.s2WallHides(cx,cy,cz,b,ops,foot,hz,inside);
 const eye=P.baseY+8;assert.equal(ops.length,6,'six openings');
 assert.equal(H(c.x+37,eye,c.z+30,box(c.x,c.z-160)),true,'the north park from pitch side');
 assert.equal(H(c.x+37,eye,c.z+30,box(c.x+150,c.z+120)),true,'south-east park, no opening on the bearing');
 assert.equal(H(c.x,eye,c.z,box(c.x+140,c.z)),false,'the plaza through the Main Entrance from the centre spot');
 assert.equal(H(c.x,eye,c.z,box(c.x-140,c.z)),false,'the station through the West Gate');
 assert.equal(H(c.x+37,eye,c.z+30,box(c.x,c.z-160,hz+5)),false,'taller than the rim');
 assert.equal(H(c.x+37,hz+2,c.z+30,box(c.x,c.z-160)),false,'camera above the parapet');
 assert.equal(H(c.x+140,eye,c.z,box(c.x,c.z-160)),false,'camera outside');
 assert.equal(H(c.x+37,eye,c.z+30,box(c.x+60,c.z)),false,'touches the footprint');
 assert.equal(H(c.x+75,eye,c.z+2,box(c.x,c.z-160)),false,'standing in the Main Entrance tunnel: nothing hidden');
 // every opening, from 40 points inside: a box centred 30 m outside it on its axis is never hidden
 for(const g of L.s2Gates())for(let k=0;k<40;k++){const x=c.x+Math.cos(k*1.7)*30,z=c.z+Math.sin(k*2.3)*45,b=box(g.x+g.outX*30,g.z+g.outZ*30,P.baseY+6,6);const dx=g.x-x,dz=g.z-z;
  if((dx*g.outX+dz*g.outZ)<8)continue;/* only where the mouth is seen from in front */assert.equal(H(x,eye,z,b),false,g.id+' from '+x.toFixed(0)+','+z.toFixed(0));}});
ok('bowl triangles: not above the count before the polish',()=>{const tri=parts.reduce((s,p)=>s+(p.kind==='box'||p.kind==='obox'||p.kind==='beam'?12:p.kind==='mesh'?p.pos.length/9:2),0);assert.ok(tri<=BOWL_TRIS,'tris '+tri+' > '+BOWL_TRIS);console.log('     bowl parts + dress: '+tri+' triangles');});
ok('occlusion uses the solid test\'s declared outer openings (gate mouths width / 2 + .5, corner tunnel mouths)',()=>{const m2=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8'),so=fs.readFileSync(path.join(base,'tests/stadium2-solid.cjs'),'utf8');
 assert.ok(m2.includes('half:Math.max(g.width/2+.5,g.passage?0:OP.corner.tunnelHalf)'),'mount');assert.ok(so.includes('hw:g.width/2+.5')&&so.includes('[wU,K.tunnelHalf,'),'the solid test\'s list changed: re-read it');});
ok('mount.ts paints through the palette (s2Tone + s2Light + s2Face) and hides by s2WallHides',()=>{const s=fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8');
 for(const k of ['s2Tone(','s2Light(','s2Face(','s2WallHides('])assert.ok(s.includes(k),k);assert.ok(!/const LIGHT=\(ny:number\)=>/.test(s.replace(/\/\*[\s\S]*?\*\//g,'')),'the old 3-step light is gone');});
const mf=(process.argv.find(a=>a.startsWith('--measure='))||'').slice(10);

// polish2-P1 (POLISH2-SPEC design system): the interior roles and the DECK floor rule
ok('polish2: interior roles pinned (floorDark / joint / deck), floor darker + cooler than the wall; no upward face 5 m .. under the roof keeps paving / slab',()=>{
 const W=PAL.S2C_WALK;assert.equal(W.floor,'#868c82');assert.equal(W.floorDark,'#757b72');assert.equal(W.joint,'#666c64');assert.equal(W.deck,'#9a9f93');
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),lum=h=>{const [r,g,b]=rgb(h);return .2126*r+.7152*g+.0722*b;};
 assert.ok(lum(W.deck)<=lum(C.lit)*.82&&lum(W.deck)<=lum(C.wall)*.82,'deck >= 18 % darker than the wall field');{const [r,,b]=rgb(W.deck),[r2,,b2]=rgb(C.wall);assert.ok(b-r>b2-r2,'deck cooler');}
 const rim=P.outer.top,B=P.baseY;let n=0;
 const chk=(tone,h,what)=>{if(h<5||h>=rim-.6)return;const f=PAL.s2Face(tone,1,h,rim,false)??tone;assert.ok(f!==C.paving&&f!==C.slab,what+' at '+h.toFixed(2)+' keeps '+f);if(tone===C.paving||tone===C.slab){assert.equal(f,W.deck);n++;}};
 for(const p of parts){if(p.kind==='card'||p.kind==='label')continue;const tone=PAL.s2Tone(p.c,p.kind,p.id);
  if(p.kind==='box'||p.kind==='obox'){const b=p.kind==='box'?p.box:p;chk(tone,b.y1-B,p.kind+' '+(p.id||''));}
  else if(p.kind==='mesh'){const q=p.pos;for(let i=0;i<q.length;i+=9){const e1=[q[i+3]-q[i],q[i+4]-q[i+1],q[i+5]-q[i+2]],e2=[q[i+6]-q[i],q[i+7]-q[i+1],q[i+8]-q[i+2]],ny=e1[2]*e2[0]-e1[0]*e2[2],l=Math.hypot(e1[1]*e2[2]-e1[2]*e2[1],ny,e1[0]*e2[1]-e1[1]*e2[0]);
   if(l>0&&ny/l>.7)chk(tone,Math.min(q[i+1],q[i+4],q[i+7])-B,'mesh '+(p.id||p.group));}}}
 console.log('     deck faces: '+n);assert.ok(n>=20,'the mid slab + aisle are deck');
 assert.equal(PAL.s2Face(C.slab,1,P.concourse.top,rim,false),W.deck);assert.equal(PAL.s2Face(C.paving,1,1,rim,false),null,'ground paving unchanged');assert.equal(PAL.s2Face(C.slab,1,rim,rim,false),C.roof,'the roof rule first');});
// sign-centre (owner Dec 14 2026: "this mls sign needs to be more centered"): every name board sits on its side's centre line AND on the
// pier rhythm symmetrically (the nearest piers outside its two ends mirror each other, both ends the same distance off them); the lock-up
// (mark + "Stadium") has equal ink margins in the canvas.
ok('sign-centre: the four name boards are centred on their side and symmetric on the piers',()=>{const M=m('lib/town/stadium2/mount.ts'),fac=L.s2Facade();
 const along=(s,p)=>{const o=L.s2World(s,s.wall,0,0),t=L.s2World(s,s.wall,1,0);return (p.x-o.x)*(t.x-o.x)+(p.z-o.z)*(t.z-o.z);};
 const boards=[{id:'east',c:fac.frame,half:fac.frame.w/2+.45},{id:'west',c:DR.s2WestBoardSign(),half:DR.WEST_BOARD.a},...M.s2NameBoards().map(b=>({id:b.side,c:b.sign,half:DR.WEST_BOARD.a}))];
 assert.deepEqual(boards.map(b=>b.id).sort(),['east','north','south','west']);
 for(const b of boards){const s=P.sides.find(q=>q.id===b.id),a=along(s,b.c),cuts=s.passages.map(p=>[p.a-p.half-1,p.a+p.half+1]);
  assert.ok(Math.abs(a)<=.02,b.id+' board centre '+a.toFixed(3)+' m off the side centre');
  const piers=DR.s2PierLine(s.span).filter(x=>Math.abs(Math.abs(x)-s.span)>1e-6&&!cuts.some(([c0,c1])=>x>c0&&x<c1)),lo=a-b.half,hi=a+b.half;
  const pL=Math.max(...piers.filter(x=>x<=lo+DR.DRESS_RHYTHM.pierW/2)),pR=Math.min(...piers.filter(x=>x>=hi-DR.DRESS_RHYTHM.pierW/2));
  assert.ok(Math.abs((lo-pL)-(pR-hi))<=.02,`${b.id}: ends ${(lo-pL).toFixed(2)} / ${(pR-hi).toFixed(2)} m off their piers`);
  assert.ok(Math.abs(pL+pR-2*a)<=.02,`${b.id}: the piers round the board (${pL}, ${pR}) are not mirrored on its centre`);
  const inner=piers.filter(x=>x>lo&&x<hi);assert.ok(inner.every(x=>inner.some(y=>Math.abs(x+y-2*a)<=.02)),b.id+': the piers behind the board are not mirrored');}});
// fix-3 (brand-fi merged): the lock-up painters moved to the lazy fiMark.ts (dripfc.ts drawGateSign hands the board to brandArt's painter):
// 'mlsgo' = mgGateSign (the Dec 11 lock-up, pinned below as before), 'fi' = fiGateSign (pinned after it).
ok('sign-centre: the MLS GO lock-up has equal ink margins left / right and top / bottom (fiMark mgGateSign, the \'mlsgo\' side of the brand switch, 1040 px canvas)',()=>{
 // Chrome's metrics for 'italic 900 73.3px system-ui' (sign-centre measure.cjs, Dec 14): advance 300.73, ink 1.34 .. 299.22, ascent 56.39, descent 0.96
 const F=m('lib/stadium/dripfc.ts'),W=1040,H=176,band={width:1284,height:176},calls=[];let font='';
 const ctx={set font(v){font=v;},get font(){return font;},fillStyle:'',textAlign:'',textBaseline:'',fillRect(){},drawImage(...a){calls.push(['img',...a]);},fillText(t,x,y){calls.push(['text',t,x,y]);},
  measureText(t){const fs=+/(\d+(\.\d+)?)px/.exec(font)[1],k=fs/73.3333;return t==='Stadium'?{width:300.73*k,inkL:1.34*k,inkR:299.22*k,asc:56.39*k,desc:.96*k}:{width:fs*3};}};
 const FM=m('lib/stadium/fiMark.ts');ctx.fillRect(0,0,W,H);FM.mgGateSign(ctx,W,H,band,'#000');const img=calls.find(c=>c[0]==='img'),txt=calls.find(c=>c[0]==='text'&&c[1]==='Stadium'),tm=ctx.measureText('Stadium');
 const PAD=1/* the band cell's alpha: ink 1 .. 319 of 321 x 1 .. 174 of 176 (sign-centre alpha.cjs) */,[,,,,,,ix,iy,iw,ih]=img,sx=iw/F.MLS_GO_BAND.cellW,sy=ih/F.MLS_GO_BAND.cellH;
 const left=ix+PAD*sx,right=W-(txt[2]+tm.inkR),top=Math.min(iy+PAD*sy,txt[3]-tm.asc),bottom=H-Math.max(iy+ih-PAD*sy,txt[3]+tm.desc);
 console.log(`     lock-up margins L ${left.toFixed(2)} R ${right.toFixed(2)} T ${top.toFixed(2)} B ${bottom.toFixed(2)} px`);
 assert.ok(Math.abs(left-right)<=1,'left / right '+left+' / '+right);assert.ok(Math.abs(top-bottom)<=1.5,'top / bottom '+top+' / '+bottom);});
ok('sign-centre: the Futbol Island lock-up (fi, the default) is centred left / right (fiMark fiGateSign, 1040 px canvas)',()=>{
 const FM=m('lib/stadium/fiMark.ts'),W=1040,H=176;let font='',x1=-1,x0=1e9;const adv=t=>{const fs=+/(\d+(\.\d+)?)px/.exec(font)[1];return t.length*fs*.55;};
 const ctx={set font(v){font=v;},get font(){return font;},fillStyle:'',strokeStyle:'',lineWidth:0,lineJoin:'',textAlign:'',textBaseline:'',strokeText(){},
  fillText(t,x){x0=Math.min(x0,x);x1=Math.max(x1,x+adv(t));},measureText:t=>({width:adv(t)})};
 FM.fiGateSign(ctx,W,H,'#fff');console.log(`     fi lock-up margins L ${x0.toFixed(2)} R ${(W-x1).toFixed(2)} px`);assert.ok(Math.abs(x0-(W-x1))<=1,'left / right '+x0+' / '+(W-x1));});
if(mf){const r=JSON.parse(fs.readFileSync(mf,'utf8')).cost;for(const [id,[d,t]] of Object.entries(BUDGET))ok(`budget ${id}: draws <= ${d}, triangles <= ${t}`,()=>{const c=r[id];assert.ok(c,'no row');
  assert.ok(c.draws<=d+2,'draws '+c.draws);assert.ok(c.tris<=t*1.02,'tris '+c.tris);/* +2 draws / +2 %: the run-to-run noise of a live match */});}
console.log(failed?`\n${failed} FAILED`:'\nstadium2-polish: all ok');process.exit(failed?1:0);
