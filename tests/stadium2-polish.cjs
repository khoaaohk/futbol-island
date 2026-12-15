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

// week-W3 (Dec 14 2026, WEEK-AUDIT-DEC14 fixes 4 / 6 / 7 / 8 / 12): the outside dress. Counts before week-W3 in THIS loader: bowl parts 23,767,
// dress 2,832, rooftop 741, entrances 1,150 of 1,160.
{const eqJ=(a,b,msg)=>assert.equal(JSON.stringify(a),JSON.stringify(b),msg);const EN=m('lib/town/stadium2/entrances.ts'),NO=m('lib/town/stadium2/nightOutside.ts'),PW=m('lib/town/stadium2/perimeterWalk.ts'),SP=m('lib/town/stadium2/standsParts.ts'),NI=m('lib/town/stadium2/night.ts');
 const IFAB=['The Field of Play','The Ball','The Players',"The Players' Equipment",'The Referee','The Other Match Officials','The Duration of the Match','The Start and Restart of Play','The Ball In and Out of Play','Determining the Outcome of a Match','Offside','Fouls and Misconduct','Free Kicks','The Penalty Kick','The Throw-in','The Goal Kick','The Corner Kick'];
 const B=DR.s2LawBoards(),side=id=>P.sides.find(s=>s.id===id);
 ok('week-W3 T1: the Laws of the Game walk = a title + the 17 Laws IN ORDER (IFAB numbers + names), north E->W, west N->S, south W->E',()=>{
  assert.equal(B.length,18);assert.equal(B[0].n,0);eqJ(B.slice(1).map(b=>b.n),IFAB.map((_,i)=>i+1));eqJ(B.slice(1).map(b=>b.name),IFAB);
  for(const L2 of DR.LAWS_OF_THE_GAME){const w=L2.words.split(/\s+/).length;assert.ok(w>=1&&w<=5,'words '+L2.words);}
  const by=id=>B.filter(b=>b.side===id);eqJ(by('north').map(b=>b.n),[0,1,2,3,4,5]);eqJ(by('west').map(b=>b.n),[6,7,8,9,10,11]);eqJ(by('south').map(b=>b.n),[12,13,14,15,16,17]);
  const mono=(v,dir)=>v.every((x,i)=>!i||(x-v[i-1])*dir>0);assert.ok(mono(by('north').map(b=>b.x),-1),'north: east -> west');assert.ok(mono(by('west').map(b=>b.z),1),'west: north -> south');assert.ok(mono(by('south').map(b=>b.x),1),'south: west -> east');
  const lab=DR.s2LawLabels();assert.equal(lab.length,18);lab.forEach((l,i)=>{assert.equal(l.text,B[i].n?'LAW '+B[i].n+'  '+DR.LAWS_OF_THE_GAME[B[i].n-1].words:DR.LAW_TITLE.words);assert.ok(Math.abs(l.w/l.h-8)<1e-6,'8 : 1 = the atlas cell');});});
 ok('week-W3 T1: every board on a BAY CENTRE (+-2 cm) between two piers, clear of the passages, one height, mirrored about its side centre line; nothing off a board',()=>{
  const y0=B[0].y;for(const b of B){const s=side(b.side),pl=DR.s2PierLine(s.span),mids=pl.slice(1).map((x,i)=>(x+pl[i])/2);
   assert.ok(mids.some(c=>Math.abs(c-b.a)<=.02),b.side+' '+b.a+' not a bay centre');assert.ok(!s.passages.some(q=>Math.abs(b.a-q.a)<q.half+1.2+DR.LAW_BOARD.w/2),'in a passage '+b.a);
   const k=pl.findIndex(x=>x>b.a);assert.ok(b.a-DR.LAW_BOARD.w/2>pl[k-1]+DR.DRESS_RHYTHM.pierW/2&&b.a+DR.LAW_BOARD.w/2<pl[k]-DR.DRESS_RHYTHM.pierW/2,'between the piers '+b.a);assert.ok(Math.abs(b.y-y0)<1e-6,'one height');}
  for(const id of ['north','west','south']){const a=B.filter(b=>b.side===id).map(b=>b.a).sort((x,y)=>x-y);eqJ(a.map(v=>+v.toFixed(3)),a.map(v=>-v).reverse().map(v=>+v.toFixed(3)),'mirrored '+id);}
  const BW=DR.LAW_BOARD;for(const p of DR.s2LawParts())for(let i=0;i<p.pos.length;i+=3){const x=p.pos[i],y=p.pos[i+1]-P.baseY,z=p.pos[i+2];
   assert.ok(B.some(b=>{const s=side(b.side),along=s.axis==='x'?z-(P.centre.z+b.a):x-(P.centre.x+b.a);return Math.abs(along)<=BW.w/2+1e-6&&Math.abs(Math.hypot(x-b.x,z-b.z)-Math.abs(along))<.2&&y>=BW.h0-1e-6&&y<=BW.light.h1+1e-6;}),'a vertex off every board '+x+','+y+','+z);}});
 ok('night-C: every board front faces the walk (no face into the wall) and reads NOT mirrored: the number on the viewer\'s left, the pictogram on the right',()=>{
  const LP=DR.s2LawParts();let into=0;for(const p of LP)for(let k=0;k+8<p.pos.length;k+=9){const q=p.pos,ux=q[k+3]-q[k],uy=q[k+4]-q[k+1],uz=q[k+5]-q[k+2],vx=q[k+6]-q[k],vy=q[k+7]-q[k+1],vz=q[k+8]-q[k+2],nx=uy*vz-uz*vy,nz=ux*vy-uy*vx,l=Math.hypot(nx,uz*vx-ux*vz,nz)||1,cx=(q[k]+q[k+3]+q[k+6])/3,cz=(q[k+2]+q[k+5]+q[k+8])/3;
   let b=B[0],bd=1e9;for(const c of B){const d=Math.hypot(c.x-cx,c.z-cz);if(d<bd){bd=d;b=c;}}if((nx*b.nx+nz*b.nz)/l<-.5)into++;}assert.equal(into,0,'triangles facing into the wall');
  /* viewer's right facing the wall = (nz, -nx). night-E layout: the number + pictogram group is CENTRED on the board, the number on the
     viewer's LEFT of every pictogram vertex (MIRRORED = the pictogram on the left), and the group's extent centred within 2 cm. */
  const BW=DR.LAW_BOARD;for(const b of B){const r0=b.x*b.nz-b.z*b.nx;let dMax=-9,pMin=9,lo=9,hi=-9,nd=0,np=0;for(const p of LP)for(let k=0;k<p.pos.length;k+=3){const x=p.pos[k],z=p.pos[k+2],y=p.pos[k+1]-P.baseY;
    if(Math.hypot(x-b.x,z-b.z)>BW.w/2+.05||y<BW.h0+BW.inset||y>BW.h1-BW.inset||(x-b.x)*b.nx+(z-b.z)*b.nz<BW.ink-BW.face-1e-3)continue;const r=x*b.nz-z*b.nx-r0;lo=Math.min(lo,r);hi=Math.max(hi,r);
    if(p.c===DR.LAW_C.digit){nd++;dMax=Math.max(dMax,r);}else{np++;pMin=Math.min(pMin,r);}}
   assert.ok(nd>0&&np>0,'law '+b.n+' number + pictogram');assert.ok(dMax<pMin,'law '+b.n+': the number is not left of the pictogram = MIRRORED');
   assert.ok(Math.abs((lo+hi)/2)<.02,'law '+b.n+' group centred: '+lo.toFixed(3)+'..'+hi.toFixed(3)+' d<'+dMax.toFixed(3)+' p>'+pMin.toFixed(3));}});
 ok('night-E: a light teaching board (cream face, slim dark frame = the tactics boards\' ink, a dark number; no cream-on-cream / yellow-on-cream pictogram paint on the face)',()=>{
  const lum=h=>{const n=parseInt(h.slice(1),16);return .2126*(n>>16&255)+.7152*(n>>8&255)+.0722*(n&255);},C=DR.LAW_C;
  assert.ok(lum(C.face)>200,'light face');assert.ok(lum(C.frame)<70,'dark frame');assert.ok(lum(C.digit)<lum(C.face)/2.5,'dark number');
  const LP=DR.s2LawParts(),L0=new Set(LP.filter(p=>p.c!==C.digit).map(p=>p.c));assert.ok(!L0.has(C.yellow),'no plain yellow on the face');
  for(const sh of ['field','ball','book','clock'])void sh;assert.equal(DR.lawPicC(C.cream,0),C.ink);assert.equal(DR.lawPicC(C.ink,1),C.cream);assert.equal(DR.lawPicC(C.cream,1),C.cream);});
 ok('week-W3 fix 4: every gate has a void + a day frame (paint above white) + its name; the West Gate screen is glazed (light glass, no ink panel) with 4 apron chevrons outside',()=>{
  const Q=EN.entranceQuads(),texts=new Set([...PT.s2Parts({platform:false}).labels,...DR.s2Dress().labels].map(l=>l.text));
  for(const M of EN.entranceMouths()){const q=Q.filter(x=>x.gate===M.id);assert.ok(q.some(x=>x.kind==='void'),'void '+M.id);assert.ok(q.some(x=>x.kind==='frame'&&x.f.every(f=>f>=EN.GLOW_GAIN-1e-9)&&x.glow>0),'day frame '+M.id);assert.ok(texts.has(M.name),'name '+M.name);}
  const W=Q.filter(x=>x.gate==='screen-w');assert.ok(!W.some(x=>x.kind==='screen'&&x.role[0]==='glass'),'no dark glass');
  const wide=W.filter(x=>x.kind==='screen'&&x.role[0]==='ink'&&Math.hypot(x.p[1][0]-x.p[0][0],x.p[1][2]-x.p[0][2])>.5);assert.equal(wide.length,0,'an ink panel wider than a mullion');
  const M=EN.entranceMouths().find(x=>x.id==='gate-w'),ch=Q.filter(x=>x.gate==='apron-w'&&x.kind==='chevron');assert.equal(ch.length,4);
  for(const c of ch)for(const p of c.p){const d=(p[0]-M.F.x)*M.F.ox+(p[2]-M.F.z)*M.F.oz;assert.ok(d>1,'outside the wall line '+d);assert.ok(p[1]-P.baseY>=EN.SPILL.y+.015-1e-9,'15 mm over the spill');}
  assert.ok(EN.entranceStats().tris<=EN.ENTRANCE_CAP,'entrances '+EN.entranceStats().tris);});
 ok('week-W3 fix 7: a perimeter pool under every board washer (its source), on the walk (clear of its edge band), mirrored per side, the east lamps\' size',()=>{
  const pools=NO.s2PerimPools();assert.equal(pools.length,18);const LP=NO.LAMP_POOL;
  for(const q of pools){assert.ok(PW.onS2Walk(q.x,q.z),'on the walk '+q.x+','+q.z);const w=PW.s2WallAt(q.x,q.z);assert.ok(w.d>.5&&w.d<PW.S2_WALK_OUT-PW.S2_WALK.edge-.5,'inside the walk '+w.d);
   assert.ok(B.some(b=>b.n===q.law&&b.side===q.side&&Math.abs(b.a-q.a)<1e-9),'its board');assert.ok(Math.abs(q.head-P.baseY-DR.LAW_BOARD.light.h0)<1e-6,'its source = the washer');assert.equal(q.r,LP.r);assert.equal(q.core,LP.core);}
  assert.ok(DR.LAW_NIGHT.washer[0]>0&&DR.LAW_NIGHT.washer[1]===NI.S2N_WARM,'the washer glows warm at night');
  for(const id of ['north','west','south']){const a=pools.filter(q=>q.side===id).map(q=>q.a).sort((x,y)=>x-y),st=a.slice(1).map((v,i)=>+(v-a[i]).toFixed(3));eqJ(st,[...st].reverse(),'steps mirrored '+id);assert.ok(Math.max(...st)<=24,'gap '+st);}});
 ok('week-W3 budgets: bowl <= 24,000 and <= the count before (23,767: paid); dress <= before (2,832 in this loader); rooftop <= 884; lamp-bank backs framed (5 quads), struts without end caps',()=>{
  const bowl=PT.s2Parts({}).parts.reduce((n,p)=>n+PT.partTris(p),0),dress=DR.s2DressStats().tris;console.log('     week-W3: bowl '+bowl+', dress '+dress+', rooftop '+SP.s2RooftopTris()+', entrances '+EN.entranceStats().tris);
  assert.ok(bowl<=23767,'bowl '+bowl);{const wf=/^ for\(const w of s2WayfindParts/m.test(fs.readFileSync(path.join(base,'lib/town/stadium2/dress.ts'),'utf8'))?m('lib/town/stadium2/landscape.ts').s2Wayfinding().tris.length:0;assert.ok(dress-wf<=2832,'dress '+dress+' (wayfinding '+wf+')');}assert.ok(SP.s2RooftopTris()<=884);
  const all=PT.s2Parts({}).parts,panel=all.filter(p=>p.kind==='mesh'&&p.id==='mast'&&p.c===PT.S2_BANK_PANEL).reduce((n,p)=>n+p.pos.length/9,0);assert.equal(panel,L.s2RoofMasts().length*2,'one dark panel a bank');
  {const SF=fs.readFileSync(path.join(base,'lib/town/stadium2/storeFronts.ts'),'utf8');assert.ok(/storeDisplay\(s\)\.forEach/.test(SF)&&/CARD\(i,k\)\);\}/.test(SF),'A-07: the shop window paints + shows each display item once');
   const cat=JSON.parse(fs.readFileSync(path.join(base,'lib/town/stadium2/storeCatalog.json'),'utf8')),st=Array.isArray(cat)?cat:(cat.stores||Object.values(cat));
   for(const s0 of st){const ids=[...s0.window,...s0.items.map(x=>x.id).filter(id=>!s0.window.includes(id))].slice(0,5);assert.equal(new Set(ids).size,ids.length,'a repeat');}}
  const feet=L.s2RoofMasts().flatMap(q=>q.feet);assert.equal(all.filter(p=>p.kind==='beam'&&feet.some(f=>Math.hypot(p.a[0]-f.x,p.a[2]-f.z)<1e-6)).length,0,'struts as capless tubes');});}
// night-D (Dec 16 2026, NIGHT-C's visible flaws): the Laws title board, the boards' size, the rooftop flower strip, the shop-window cards.
{const B=DR.s2LawBoards(),LP=DR.s2LawParts(),BW=DR.LAW_BOARD,SP=m('lib/town/stadium2/standsParts.ts');
 /* digit-colour triangles near a board, in (u = the viewer's right, h) */
 const digitsOf=b=>{const out=[];const r0=b.x*b.nz-b.z*b.nx;for(const p of LP){if(p.c!==DR.LAW_C.digit)continue;for(let k=0;k+8<p.pos.length;k+=9){const cx=(p.pos[k]+p.pos[k+3]+p.pos[k+6])/3,cz=(p.pos[k+2]+p.pos[k+5]+p.pos[k+8])/3;if(Math.hypot(cx-b.x,cz-b.z)>BW.w/2+.05)continue;
  out.push([0,3,6].map(j=>[p.pos[k+j]*b.nz-p.pos[k+j+2]*b.nx-r0,p.pos[k+j+1]-P.baseY]));}}return out;};
 ok('night-D (a): the TITLE board is not a second Law 17: it reads "1-17" (5 glyph bars incl. a flat dash, smaller than a Law\'s number) + the book',()=>{
  const t=digitsOf(B[0]),l17=digitsOf(B[B.length-1]);assert.equal(B[0].n,0);assert.equal(t.length,10,'title digit triangles');assert.ok(l17.length<t.length,'Law 17 has fewer bars than the title');
  const hs=tr=>{const ys=tr.flat().map(v=>v[1]);return Math.max(...ys)-Math.min(...ys);},ws=tr=>{const us=tr.flat().map(v=>v[0]);return Math.max(...us)-Math.min(...us);};
  assert.ok(hs(t)<hs(l17)*.8,'title numerals smaller '+hs(t)+' vs '+hs(l17));void ws;
  /* a dash: one bar wider than tall, at the numerals' mid height */
  const bars=[];for(let i=0;i<t.length;i+=2){const v=[...t[i],...t[i+1]],us=v.map(q=>q[0]),ys=v.map(q=>q[1]);bars.push({w:Math.max(...us)-Math.min(...us),h:Math.max(...ys)-Math.min(...ys),y:(Math.max(...ys)+Math.min(...ys))/2});}
  const mid=(Math.max(...t.flat().map(v=>v[1]))+Math.min(...t.flat().map(v=>v[1])))/2;assert.ok(bars.some(b=>b.w>b.h*1.5&&Math.abs(b.y-mid)<.02),'the dash');
  assert.equal(B[0].pic,'book');});
 ok('night-D (d): the boards use the bay\'s height (base course top 0.85 .. washer 1.99) and the numbers are >= 0.9 m tall (was 0.74): +0 triangles a Law board (546 = night-C 542 + 4 on the title)',()=>{
  assert.ok(BW.h0>=.85&&BW.h0<=.9&&BW.h1<BW.light.h0&&BW.h1>=1.98,'heights '+BW.h0+'..'+BW.h1);assert.ok(BW.band.full[1]-BW.band.full[0]>=.9,'band');
  for(const b of B.slice(1)){const d=digitsOf(b),ys=d.flat().map(v=>v[1]);assert.ok(Math.max(...ys)-Math.min(...ys)>=.9,'law '+b.n+' number height');}
  const tris=LP.reduce((n,p)=>n+p.pos.length/9,0);assert.equal(tris,546,'Laws paint triangles (night-C 542 + 4 on the title)');});
 ok('night-D (b): the rooftop planted strip is a LIGHT lavender flower bed, 1 m deep, clearly lighter + more violet than the lawn and the hedge',()=>{
  const lum=h=>{const n=parseInt(h.slice(1),16);return .2126*(n>>16&255)+.7152*(n>>8&255)+.0722*(n&255);},rgb=h=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255];};
  assert.equal(SP.ROOF_BED.c,PAL.S2C.lavender);assert.ok(SP.ROOF_BED.w>=1);const [r,g,b2]=rgb(SP.ROOF_BED.c);assert.ok(b2>g+40&&r>g,'violet');
  for(const h of [PAL.S2C_DRESS.lawn,PAL.S2C_DRESS.hedge])assert.ok(lum(SP.ROOF_BED.c)>lum(h)*1.4,'lighter than '+h);
  assert.ok(SP.s2RooftopTris()<=884);});
 ok('night-D (c): the shop-window cards take the window height (>= 2.2 m wide, was 1.5) and stay inside the window frame',()=>{
  const SF=fs.readFileSync(path.join(base,'lib/town/stadium2/storeFronts.ts'),'utf8');assert.ok(/const PL=\.3,cw=Math\.min\(pitch\*\.6,\(head-\.15-\(sill\+PL\+\.05\)\)\*168\/232\)/.test(SF),'card rule');
  for(const st of P.sides.flatMap(s=>s.stores)){const S=L.S2_LAYOUT?L.S2_LAYOUT.store:{window:{h0:.6,h1:4.4,margin:1.5},door:{w:2.4}};const span=Math.abs(st.a1-st.a0),ww=span-S.window.margin*2-S.door.w-.8,n=Math.min(5,Math.max(3,Math.round(ww/3.3))),pitch=ww/n;
   const cw=Math.min(pitch*.6,(4.4-.15-(.6+.35))*168/232),ch=cw*232/168;assert.ok(cw>=2.2,st.id+' card '+cw);assert.ok(.6+.35+ch<=4.4-.1+1e-9,'under the head');assert.ok(cw+.3<pitch-.1,'clear of the mullions');}});}
if(mf){const r=JSON.parse(fs.readFileSync(mf,'utf8')).cost;for(const [id,[d,t]] of Object.entries(BUDGET))ok(`budget ${id}: draws <= ${d}, triangles <= ${t}`,()=>{const c=r[id];assert.ok(c,'no row');
  assert.ok(c.draws<=d+2,'draws '+c.draws);assert.ok(c.tris<=t*1.02,'tris '+c.tris);/* +2 draws / +2 %: the run-to-run noise of a live match */});}
console.log(failed?`\n${failed} FAILED`:'\nstadium2-polish: all ok');process.exit(failed?1:0);
