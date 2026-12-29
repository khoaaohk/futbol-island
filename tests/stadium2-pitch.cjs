// stadium-fix1 (Dec 10 2026): ONE pitch, sized and centred inside the new bowl (the air picture's "second pitch" was the real pitch's
// south-east corner seen through the open corner: tests/stadium2-layout.cjs "Gates A-D in the open corners"). With lag_stadium2 on:
//  - the old builder's kept pitch-level pieces (stadiumWorld.ts keep0..keep1: turf, ring, boards, dugouts, technical areas) are centred on
//    the new centre and lie inside the bowl's inner rectangle (the stand fronts: east / west 40 m, north / south 57.5 m);
//  - the new bowl's own parts carry no pitch: no turf / stripe colour, no ground-level piece on the playing area;
//  - each stand's lower deck is continuous along its span except at its passages (Main Entrance, West Gate), and its outer block too
//    (plus the store recesses), so nothing at ground level shows "under" a stand but the passages.
// usage: node tests/stadium2-pitch.cjs
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..');
function graph(on){const cache=new Map();let LAND=null;
 function load(file){for(const c of [file,file+'.ts',file+'.tsx'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Map,Set,
   require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});
  return m.exports;}
 const Land=load(path.join(base,'lib/town/stadium2Land'));if(on)LAND=Land;
 return {Land,load:f=>load(path.join(base,'lib/town',f))};}
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const {Land,load}=graph(true),W=load('westParkLayout'),Q=load('stadiumSeats'),N=load('stadiumNpcs'),L=load('stadium2/layout'),PT=load('stadium2/parts');
const P=L.s2Params(),side=id=>P.sides.find(s=>s.id===id),C=P.centre;
const inner={minX:C.x-side('east').inner,maxX:C.x+side('east').inner,minZ:C.z-side('north').inner,maxZ:C.z+side('north').inner};
const inside=(r,what,e=1e-6)=>assert.ok(r.minX>=inner.minX-e&&r.maxX<=inner.maxX+e&&r.minZ>=inner.minZ-e&&r.maxZ<=inner.maxZ+e,
 what+' '+JSON.stringify(r)+' is not inside the bowl opening '+JSON.stringify(inner));
const rect=(x,z,w,d)=>({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
ok('one centre: the old builder\'s pitch (STADIUM) = the new bowl\'s centre = the contract; pitch 63 x 100, long side north-south',()=>{
 assert.equal(W.STADIUM2,true);assert.equal(W.STADIUM.x,Land.S2_STADIUM.x);assert.equal(W.STADIUM.z,Land.S2_STADIUM.z);
 assert.equal(C.x,W.STADIUM.x);assert.equal(C.z,W.STADIUM.z);assert.equal(W.STADIUM.pitchW,P.pitch.w);assert.equal(W.STADIUM.pitchL,P.pitch.l);
 assert.ok(P.pitch.l>P.pitch.w&&side('north').inner>side('east').inner,'the long axis runs north-south in both');});
ok('the kept pitch-level pieces lie inside the bowl opening (turf + run-off, the pitch ring, the boards, dugouts, technical areas)',()=>{
 const S=W.STADIUM;inside(rect(S.x,S.z,S.pitchW+8,S.pitchL+8),'turf');inside(rect(S.x,S.z,W.PITCH_RING.w,W.PITCH_RING.d),'pitch ring');
 for(const b of Q.stadiumSponsorLayout([]).boards){const sideB=Math.abs(Math.sin(b.yaw))>.5;inside(rect(S.x+b.x,S.z+b.z,sideB?.3:b.w,sideB?b.w:.3),'board');}
 for(const d of N.DUGOUTS)inside(rect(d.x,d.z,d.w,d.d),'dugout');
 for(const a of N.TECH_AREAS)inside({minX:Math.min(a.x0,a.x1),maxX:Math.max(a.x0,a.x1),minZ:Math.min(a.z0,a.z1),maxZ:Math.max(a.z0,a.z1)},'technical area');});
ok('no second pitch: the new bowl\'s parts have no turf / stripe / line colour and no ground-level piece on the playing area',()=>{
 const {parts}=PT.s2Parts({platform:false}),TURF=['#7ba476','#83b07e','#5cb47a','#62c082','#56a872'/* the pitch green since Dec 28 2026 (pitchPaint.ts) and its stripes */,'#f4f1e6'],S=W.STADIUM,pitch=rect(S.x,S.z,S.pitchW+8,S.pitchL+8);
 for(const p of parts){if(p.kind!=='box')continue;const b=p.box,r=rect(b.x,b.z,b.w,b.d);
  assert.ok(!TURF.includes(p.c.toLowerCase())||b.y0>P.baseY+1,'a pitch-coloured ground piece '+p.c+' '+JSON.stringify(b));
  const over=r.maxX>pitch.minX+1e-6&&r.minX<pitch.maxX-1e-6&&r.maxZ>pitch.minZ+1e-6&&r.minZ<pitch.maxZ-1e-6;
  assert.ok(!over,'a bowl part on the playing area: '+p.group+' '+p.c+' '+JSON.stringify(b));}});
ok('each stand is continuous along its span except at its passages: front row of the lower deck and the outer block\'s ground floor',()=>{
 const {parts}=PT.s2Parts({platform:false});
 for(const s of P.sides){const along=s.axis==='x'?'z':'x',cuts=s.passages.map(p=>[p.a-p.half,p.a+p.half]),stores=s.stores.map(t=>[Math.min(t.a0,t.a1),Math.max(t.a0,t.a1)]);
  const cover=(test,allow,triTest)=>{const iv=[];for(const p of parts){if(p.kind==='mesh'&&triTest){for(let i=0;i<p.pos.length;i+=9){const v=[0,1,2].map(k=>({x:p.pos[i+k*3],y:p.pos[i+k*3+1],z:p.pos[i+k*3+2]}));if(!triTest(v))continue;
     const al=v.map(q=>(along==='z'?q.z-C.z:q.x-C.x));iv.push([Math.min(...al),Math.max(...al)]);}continue;}
    if(p.kind!=='box'||!test(p))continue;const b=p.box,c=(along==='z'?b.z:b.x)-(along==='z'?C.z:C.x),h=(along==='z'?b.d:b.w)/2;iv.push([c-h,c+h]);}
   for(const r of iv){r[0]=Math.max(r[0],-s.span);r[1]=Math.min(r[1],s.span);}/* stadium-shape: pieces past the stand ends are the corners */iv.splice(0,iv.length,...iv.filter(r=>r[1]>r[0]));iv.sort((a,b)=>a[0]-b[0]);const gaps=[];let at=-s.span;for(const [a0,a1] of iv){if(a0>at+1e-3)gaps.push([at,a0]);at=Math.max(at,a1);}if(at<s.span-1e-3)gaps.push([at,s.span]);
   for(const g of gaps)assert.ok(allow.some(([c0,c1])=>g[0]>=c0-1e-3&&g[1]<=c1+1e-3),s.id+': a hole along the stand at '+g.map(v=>v.toFixed(1)).join('..')+' (not a passage)');};
  const dOf=b=>s.axis==='x'?Math.abs(b.x-C.x):Math.abs(b.z-C.z);
  /* stadium-shape: the rows are faces now (parts.ts sq/row): the first row's tread triangles */
  /* stadium-shape3: the corner vomitories' trench cuts the first rows' ends (<= 6 m in from each end; the trench pin below proves nothing is drawn in it) */
  cover(()=>false,[...cuts,...PT.rowCornerCut(s,s.inner,s.inner+1)],/* stadium-shape4: the corner passages' cuts (8 m), exactly */v=>v.every(q=>Math.abs(q.y-(P.baseY+.5))<1e-6&&dOf(q)>=s.inner-1e-6&&dOf(q)<=s.inner+1+1e-6)&&v.every(q=>Math.abs((along==='z'?q.z-C.z:q.x-C.x))<=s.span+1e-6));// the first row
  cover(p=>p.group==='outer'&&p.box.y0<=P.baseY+1e-6&&p.box.y1>=P.baseY+P.concourse.top-1e-6&&dOf(p.box)>s.inner+P.lower.rows,[...cuts,...stores]);}});
ok('the facade: no empty "Store partner" frames (stadium-fix1); the Drip FC sign fills the frame over the Main Entrance',()=>{
 const f=L.s2Facade();assert.equal(f.partners.length,0);assert.ok(f.sign.w>=20&&f.sign.h>=4,'sign '+f.sign.w+' x '+f.sign.h);
 assert.ok(!PT.s2Parts({}).labels.some(l=>l.text==='Store partner'),'no "Store partner" label on the facade');});
ok('stadium-fix5: the lower-deck cards copy the crowd\'s seat table (stadiumSeats STANDS + stadiumCrowd key) and never stand on a seat the crowd can fill; the lower deck reads fuller than the upper',()=>{
 const CR=load('stadiumCrowd'),T=PT.S2_CROWD_TABLE;assert.equal(T.maxFill,CR.CROWD_MAX_FILL);assert.equal(T.rows,Q.ROWS);assert.equal(T.pitch,Q.SEAT_PITCH);assert.equal(T.aisle,Q.AISLE_WIDTH);assert.equal(T.seatDepth,Q.SEAT_DEPTH);
 assert.equal(JSON.stringify(T.stands.map(s=>[s.id,s.axis,s.out,s.inner,s.from,s.to,[...s.aisles].join(),s.gap?[...s.gap].join():null])),JSON.stringify(Q.STANDS.map(s=>[s.id,s.axis,s.out,s.inner,s.from,s.to,[...s.aisles].join(),s.gap?[...s.gap].join():null])));
 const fans=CR.crowdSeats(true),key=f=>Math.round(f.x*100)+':'+Math.round(f.z*100),taken=new Set(fans.map(key)),cards=PT.s2LowerCards();
 for(const c of cards)assert.ok(!taken.has(key(c)),'a card on a crowd seat at '+c.x.toFixed(2)+','+c.z.toFixed(2));
 const seats=Q.seatCount(),share=cards.length/seats;console.log('     lower cards '+cards.length+' / '+seats+' seats = '+(share*100).toFixed(0)+' % (+ the crowd 22-36 %); crowd-able seats '+fans.length);
 assert.ok(share>=.3&&share<=.5,'lower card share '+share);
 const near=cards.filter(c=>fans.some(f=>Math.abs(f.x-c.x)+Math.abs(f.z-c.z)<.55));assert.equal(near.length,0,'a card closer than one seat to a fan');});
ok('stadium-shape3: nothing drawn across a corner vomitory trench (rows, corner faces, cards, crowd seats): the drawn stand matches its cut colliders (sibling camera job, Dec 11)',()=>{
 const P=L.s2Params(),K=P.corner,C=P.centre,inTrench=(x,y,z)=>{const h=y-P.baseY;if(h<.3||h>K.vomCeil-.1)return false;
  return L.s2Corners().some(q=>L.inCornerCorridor(q,x,z,K.vomHalf-.1)&&(x-C.x-q.sx*38)*q.sx>-12&&(z-C.z-q.sz*56)*q.sz>-12);};
 const {parts}=PT.s2Parts({}),bad=[];const N=24;
 for(const p of parts){if(p.kind==='card'){if(inTrench(p.x,p.y,p.z))bad.push(['card',p.x.toFixed(1),p.z.toFixed(1)]);continue;}if(p.kind!=='mesh'||p.id==='portal-arrow')continue;/* stadium-shape4: the portal's arrows hang under the slab (6.05 .. 6.85 m) */
  for(let i=0;i<p.pos.length;i+=9){const A=p.pos;let hit=false;for(let a=1;a<N&&!hit;a++)for(let b=1;a+b<N;b++){const w0=a/N,w1=b/N,w2=1-w0-w1;
    if(inTrench(A[i]*w0+A[i+3]*w1+A[i+6]*w2,A[i+1]*w0+A[i+4]*w1+A[i+7]*w2,A[i+2]*w0+A[i+5]*w1+A[i+8]*w2)){hit=true;break;}}if(hit)bad.push([p.id||p.kind,(A[i]).toFixed(1),(A[i+2]).toFixed(1)]);}}
 assert.equal(bad.length,0,'drawn pieces across a corner trench: '+JSON.stringify(bad.slice(0,6)));
 const fans=load('stadiumCrowd').crowdSeats(true).filter(f=>inTrench(f.x,(f.y??P.baseY+1),f.z));assert.equal(fans.length,0,'crowd seats in a corner trench: '+fans.length);});
ok('stadium-shape4: the corner passages are >= 7 m wide for their whole length (ground ring -> pitch): no lower-deck collider, drawn row face or crowd seat within 3.5 m of the axis; the first-load crowd rule\'s axis = layout; the first-load floodlight banks (stadiumSeats MASTS) = layout s2RoofMasts',()=>{
 const P=L.s2Params(),C=P.centre;for(const q of L.s2Corners()){const A=L.cornerAxis(q);assert.ok(Math.abs(Math.abs(A.x-C.x)-69.08)<.01&&Math.abs(Math.abs(A.z-C.z)-88.48)<.01&&Math.abs(Math.abs(A.tx)-.6914)<1e-3&&Math.abs(Math.abs(A.tz)-.7225)<1e-3,'stadiumCrowd.ts axis numbers');}
 assert.ok(P.corner.vomHalf>=3.5+.3&&P.corner.vomCeil>=4.5-1e-9&&P.corner.vomCeil<L.lowerRowTop(P.lower.rows-1),'stadium-fix9 (owner C): 8 m between the side walls; the rows over 4.5 m are restored over the passage (a tunnel through a solid stand, >= 4.5 m clear) [was: 8 m between the side walls, every lower row cut');
 const cols=PT.s2Colliders(),near=[];for(const q of L.s2Corners()){const A=L.cornerAxis(q);for(let d=-60;d<=0;d+=.5)for(let t=-3.5;t<=3.5;t+=.5){const x=A.x+A.nx*d+A.tx*t,z=A.z+A.nz*d+A.tz*t;
  if(Math.abs(x-C.x)<38-1&&Math.abs(z-C.z)<56-1)continue;/* on the pitch side: past the stands */if(!L.inS2Bowl(x,z,.5))continue;
  for(const c of cols)if(Math.abs(x-c.x)<c.w/2&&Math.abs(z-c.z)<c.d/2&&!/turnstile|outer-corner/.test(c.id))near.push([q.id,c.id,+x.toFixed(1),+z.toFixed(1)]);}}
 assert.equal(near.length,0,'colliders in a corner passage: '+JSON.stringify(near.slice(0,5)));
 /* night-n4: 8 banks, each two lens grids (MASTS lists 16 = both halves of every bank) */
 const Q2=load('stadiumSeats'),M=L.s2RoofMasts();assert.equal(M.length,8);assert.equal(Q2.MASTS.length,16);
 for(const m of M)for(const h of m.lenses){const f=Q2.MASTS.find(k=>Math.hypot(k.x-h.x,k.z-h.z)<.05);assert.ok(f&&Math.abs(f.y-(m.hy-P.baseY))<.05&&Math.cos(Math.atan2(-f.sx,-f.sz)-m.yaw)>1-1e-6&&Math.abs(f.t-L.S2_ROOF_MAST.tilt)<1e-9,'MASTS = s2RoofMasts '+m.id);}
 assert.ok(['east','west','north','south','ne','se','sw','nw'].every(id=>L.s2RooftopZones().find(z=>z.id===id).mastKeepOut.length===16),'every rooftop zone lists the 16 bank strut feet as keep-outs');});
console.log(`stadium2-pitch: ${n} ok`);
