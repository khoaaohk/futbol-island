#!/usr/bin/env node
// N1 night core (Dec 12 2026; _recovery-nov20/stadium/NIGHT-SPEC.md sections 2-3 + N1): the bowl's glow marks from ONE rule.
// Pins: the S2N table is two-decimal (no weight in the comic-dusk band); the stand gradient (front >= 2 x top) and the pitch falloff
// (centre >= 1.25 x corner); EVERY bowl triangle (all parts + dress, built as mount.ts builds them) that stands indoors has w >= the
// lowest indoor level, no outward face above 6 m glows, the 8 indoor spots are indoors and the stands / pitch / rim are not; the wing
// walls never out-glow the stand beside them; the concourse's strips glow warm above its walls; the uv costs <= 0.7 MB; the two-seat
// upper cards: +0 triangles, a card never on a free seat; stadiumNight.ts with the switch OFF = byte-identical shader + key.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript'),crypto=require('crypto');
const base=path.resolve(__dirname,'..');
function loader(landFile){const cache=new Map();let LAND=null;
 function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
  vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
 if(landFile)LAND=load(landFile);return load;}
const on=loader(path.join(base,'lib/town/stadium2Land.ts')),off=loader(null);
const N=on(path.join(base,'lib/town/stadium2/night.ts')),NP=on(path.join(base,'lib/town/stadium2/nightPaint.ts')),L=on(path.join(base,'lib/town/stadium2/layout.ts'));
const PA=on(path.join(base,'lib/town/stadium2/parts.ts')),DR=on(path.join(base,'lib/town/stadium2/dress.ts')),PAL=on(path.join(base,'lib/town/stadium2/palette.ts')),SP=on(path.join(base,'lib/town/stadium2/standsParts.ts'));
const T=require(require.resolve('three',{paths:[base]}));
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const P=L.s2Params(),B=P.baseY,C=P.centre,S2N=N.S2N;
const two=w=>Math.abs(w*100-Math.round(w*100))<1e-4;/* Float32 uv */

ok('S2N: every glow weight is two-decimal (fract(w x 100) never in the comic-dusk band .25-.75)',()=>{
 const ws=[S2N.indoor.wall,S2N.indoor.floor,S2N.indoor.ceiling,S2N.strip,S2N.counter,S2N.sign,S2N.turfMid,S2N.turfEdge,S2N.stand.front,S2N.wash.w,S2N.window.lit,S2N.window.dim,S2N.label,S2N.ringSign,S2N.vip,S2N.crown,S2N.globe.water,S2N.globe.kiosk,S2N.mainSpill.soffit,S2N.mainSpill.edge,S2N.turfStripe];
 for(const w of ws)assert.ok(two(w),'weight '+w);for(let h=-1;h<=27;h+=.1)assert.ok(two(N.s2StandW(h)),'stand '+h);});

ok('stands: front row '+N.s2StandW(.5)+' / top of lower tier '+N.s2StandW(7.5)+' / upper front '+N.s2StandW(14)+' / top row '+N.s2StandW(25.2)+': front >= 2 x top, monotonic',()=>{
 assert.ok(N.s2StandW(.5)>=2*N.s2StandW(25.2)&&N.s2StandW(.5)>=.3);let last=9;for(let h=0;h<=26;h+=.5){const w=N.s2StandW(h);assert.ok(w<=last+1e-9,'h '+h);last=w;}
 assert.ok(N.s2StandW(7.5)>N.s2StandW(14),'the lower tier is lit above the upper tier');});

ok('pitch: centre '+N.s2TurfShare(0,0)+' / touchline '+N.s2TurfShare(31.5,0).toFixed(2)+' / corner '+N.s2TurfShare(31.5,50).toFixed(2)+': centre >= 1.25 x corner',()=>{
 assert.ok(N.s2TurfShare(0,0)>=1.25*N.s2TurfShare(31.5,50));assert.ok(N.s2TurfShare(0,0)<1,'not washed out (the old flat 1.0)');
 const SN=on(path.join(base,'lib/town/stadiumNight.ts'));assert.equal(JSON.stringify([SN.S2_PITCH.mid,SN.S2_PITCH.edge,SN.S2_PITCH.stripe,...SN.S2_PITCH.fall,...SN.S2_PITCH.half]),JSON.stringify([S2N.turfMid,S2N.turfEdge,S2N.turfStripe,...S2N.turfFall,...S2N.turfHalf]),'stadiumNight.ts mirrors S2N');
 /* round3-R2: the corner guard relaxed (NIGHT-MERGE next step: stripes .52): a corner stripe keeps >= .15 of its colour, and a stripe always reads darker than the turf beside it */
 assert.ok(S2N.turfEdge*S2N.turfStripe>=.15,'a stripe at the corner keeps >= .15');assert.ok(S2N.turfStripe>=.8&&S2N.turfStripe<=1,'the stripes keep the day\'s sign (lighter than the turf: measured .64 flat, .52 inverted)');});

// build every bowl piece the way mount.ts pieceGeometry() does (non-indexed, world placed) and mark it
function geo(p){let g;
 if(p.kind==='box'){const b=p.box;g=new T.BoxGeometry(b.w,b.y1-b.y0,b.d).toNonIndexed();g.translate(b.x,(b.y0+b.y1)/2,b.z);}
 else if(p.kind==='mesh'){g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p.pos,3));g.computeVertexNormals();}
 else if(p.kind==='obox'){g=new T.BoxGeometry(p.w,p.y1-p.y0,p.d).toNonIndexed();g.rotateY(p.yaw);g.translate(p.x,(p.y0+p.y1)/2,p.z);}
 else if(p.kind==='beam'){const a=new T.Vector3(...p.a),b=new T.Vector3(...p.b),len=a.distanceTo(b);g=new T.BoxGeometry(p.t,p.t,len).toNonIndexed();const m=new T.Matrix4().lookAt(a,b,new T.Vector3(0,1,0));m.setPosition(a.clone().add(b).multiplyScalar(.5));g.applyMatrix4(m);}
 else{g=new T.PlaneGeometry(p.w,p.h).toNonIndexed();g.rotateY(p.yaw);g.translate(p.x,p.y,p.z);}
 return g;}
const {parts}=PA.s2Parts({platform:false});{const d=DR.s2Dress();parts.push(...d.parts);}
let verts=0,tris=0,indoorTris=0,lowIndoor=[],outHigh=[],notTwo=0,lit=0;const t0=Date.now();
let markMs=0;for(const p of parts){const g=geo(p),pos=g.getAttribute("position").array,nor=g.getAttribute("normal").array,tone=PAL.s2Tone(p.c,p.kind,p.id),t1=performance.now(),uv=NP.s2NightUV(pos,nor,p.kind,tone);markMs+=performance.now()-t1;verts+=pos.length/3;
 for(let t=0;t<pos.length/9;t++){tris++;const cx=(pos[t*9]+pos[t*9+3]+pos[t*9+6])/3,cy=(pos[t*9+1]+pos[t*9+4]+pos[t*9+7])/3,cz=(pos[t*9+2]+pos[t*9+5]+pos[t*9+8])/3,w=uv[t*6],nx=nor[t*9],nz=nor[t*9+2];
  if(!two(w))notTwo++;if(w>0)lit++;
  const outward=nx*(cx-C.x)+nz*(cz-C.z)>0&&!L.inS2Bowl(cx,cz,.2);
  if(!outward&&NP.s2Indoor(cx,cy,cz)&&w<S2N.indoor.floor-1e-4)lowIndoor.push(p.kind+' '+tone+' @'+cx.toFixed(1)+','+(cy-B).toFixed(1)+','+cz.toFixed(1)+' w '+w);
  if(outward&&Math.min(pos[t*9+1],pos[t*9+4],pos[t*9+7])-B>6&&w>0&&!(S2N.crown>0&&Math.abs(w-S2N.crown)<1e-4&&Math.min(pos[t*9+1],pos[t*9+4],pos[t*9+7])-B>=P.outer.top-.15)/* round3-R2: the crown's lit line (D1) */)outHigh.push(p.kind+' @'+cx.toFixed(1)+','+(cy-B).toFixed(1)+','+cz.toFixed(1));}}
const ms=Date.now()-t0;
ok('every bowl triangle ('+tris+', '+lit+' lit) indoors has w >= '+S2N.indoor.floor+'; no outward face above 6 m glows; all weights two-decimal ('+markMs.toFixed(0)+' ms to mark of '+ms+' ms)',()=>{
 assert.equal(lowIndoor.length,0,lowIndoor.slice(0,5).join(' | '));assert.equal(outHigh.length,0,outHigh.slice(0,5).join(' | '));assert.equal(notTwo,0);});
ok('the uv costs '+(verts*8/1048576).toFixed(2)+' MB of GPU memory (<= 0.7 MB; Float32 x 2 a vertex)',()=>assert.ok(verts*8/1048576<=.7));

const E=L.sideById('east'),Nn=L.sideById('north'),D=L.sideDepths(E),LB=P.lower.rows*P.lower.rowDepth,w=(s,d,a,h)=>L.s2World(s,d,a,h);
const spots={'ring east':w(E,E.inner+LB+5,20,3),'ring north':w(Nn,Nn.inner+LB+5,10,3),'ring floor':w(E,E.inner+LB+5,-20,.05),'ring ceiling':w(E,E.inner+LB+5,30,6.9),
 'mid concourse':w(E,E.inner+LB+2,20,9),'mid ceiling':w(E,E.inner+LB+2,-20,P.upper.soffit),'Main passage under the deck':w(E,E.inner+4,0,2),'Main Entrance hall':w(E,D.outerStart+2,0,3)};
ok('8 indoor spots are indoors: '+Object.keys(spots).join(', '),()=>{for(const [k,p] of Object.entries(spots))assert.ok(NP.s2Indoor(p.x,p.y,p.z),k);});
ok('the pitch, a front row, a top row, the rooftop and the plaza are NOT indoors',()=>{
 for(const [k,p] of Object.entries({pitch:{x:C.x,y:B,z:C.z},'front row':w(E,E.inner+.5,20,.6),'top row':w(E,D.upperFront+14,20,24),rooftop:w(E,D.upperFront+18,20,P.outer.top+.1),plaza:w(E,E.wall+6,20,0)}))assert.ok(!NP.s2Indoor(p.x,p.y,p.z),k);});

// the rule on single faces (the pixel tests' analytic halves): an indoor wall >= the ceiling strip? no: strip > ceiling > wall; wing wall <= stand
const face=(x,y,z,nx,ny,nz,kind='box',tone='#d9d0bc')=>{const pos=[x,y,z,x+.01,y,z,x,y+.01,z],nor=[nx,ny,nz,nx,ny,nz,nx,ny,nz];return NP.s2NightUV(pos,nor,kind,tone);};
ok('indoors: ceiling strip (warm '+S2N.strip+') > ceiling ('+S2N.indoor.ceiling+') >= wall ('+S2N.indoor.wall+') >= floor ('+S2N.indoor.floor+'); a strip is warm-flagged',()=>{
 const s=spots['ring ceiling'],st=face(s.x,s.y,s.z,0,-1,0,'box',PAL.S2C.lamp),ce=face(s.x,s.y,s.z,0,-1,0),wa=face(s.x,s.y-3,s.z,-1,0,0),fl=face(s.x,B+.05,s.z,0,1,0);
 assert.ok(st[0]>ce[0]&&ce[0]>=wa[0]&&wa[0]>=fl[0]&&fl[0]>0,[st[0],ce[0],wa[0],fl[0]].join(' '));assert.equal(st[1],N.S2N_WARM);assert.equal(wa[1],N.S2N_OWN);});
ok('a wing wall (pitch-facing, at the passage mouth) glows no more than the stand row beside it',()=>{
 const p=w(E,E.inner+2,E.passages[0].half+.2,1.2),q=w(E,E.inner+2,E.passages[0].half+4,1.2),wing=face(p.x,p.y,p.z,-1,0,0),stand=face(q.x,q.y,q.z,0,1,0);
 assert.ok(wing[0]<=Math.max(stand[0],S2N.indoor.wall)+1e-9,wing[0]+' vs '+stand[0]);});
ok('the outer facade: a foot wash (warm, <= '+S2N.wash.w+') under '+S2N.wash.top+' m, nothing above',()=>{
 const p=w(E,E.wall+.01,20,1),q=w(E,E.wall+.01,20,12),a=face(p.x,p.y,p.z,1,0,0),b=face(q.x,q.y,q.z,1,0,0);assert.ok(a[0]>0&&a[0]<=S2N.wash.w&&a[1]===N.S2N_WARM);assert.equal(b[0],0);});

ok('the concourse: every vertex marked (indoors), its light strips warm '+S2N.strip+', its stalls at the counter level',()=>{
 const CC=on(path.join(base,'lib/town/stadium2/concourse.ts')),A=CC.concourseArrays(),uv=A.paint.uv;assert.equal(uv.length,A.paint.pos.length/3*2);
 let strips=0,counters=0;for(let i=0;i<uv.length;i+=2){assert.ok(uv[i]>=S2N.indoor.floor-1e-4,'vertex '+i/2+' w '+uv[i]);assert.ok(two(uv[i]));if(Math.abs(uv[i]-S2N.strip)<1e-4){strips++;assert.equal(uv[i+1],N.S2N_WARM);}if(Math.abs(uv[i]-S2N.counter)<1e-4)counters++;}
 assert.ok(strips>100&&counters>50,strips+' strip / '+counters+' counter vertices');});

ok('upper tier: two-seat cards (+0 triangles: one card part per pair), never on a free seat, apparent fill ~.145',()=>{
 const cards=SP.s2StandCards().filter(c=>c.w),SS=on(path.join(base,'lib/town/stadium2/standsSeats.ts'));let seats=0,carded=0;
 SS.s2EachSeat((x,z,yaw,h,c,kind)=>{if(kind!=='upper')return;seats++;if(c)carded++;});
 assert.ok(cards.length>100,'cards '+cards.length);assert.equal(carded,cards.length*2,'every pair covers exactly two carded seats');
 const fill=carded/seats;console.log('      upper straight seats '+seats+', two-seat cards '+cards.length+', fill '+fill.toFixed(3));assert.ok(fill>.12&&fill<.17,'fill '+fill);
 const r=SP.upperPairs(10,k=>k===1||k===2||k===8);assert.equal(JSON.stringify(r.cards),"[[1,2],[8,7]]");});

// stadiumNight.ts, switch OFF: the shader source + cache key the live island compiles are byte-identical to before N1
function shaderOf(SN,gain,onGrass){const m={onBeforeCompile(){},customProgramCacheKey(){return 'base';}};SN.patchStadiumNight(m,gain,onGrass);
 const s={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <emissivemap_fragment>'};m.onBeforeCompile(s,null);
 return crypto.createHash('sha256').update(s.vertexShader+'\n----\n'+s.fragmentShader+'\n----\n'+m.customProgramCacheKey()).digest('hex').slice(0,16);}
const OFF_HASH={paint:'1b9caea37a2b619d',turf:'d5c98ba2ecadddd7'};// = the source before N1 (git 6f295ed1b), switch off
ok('stadiumNight.ts switch OFF: shader + key hash identical to before (paint '+OFF_HASH.paint+', turf '+OFF_HASH.turf+'); ON: the graded-pitch source, same key',()=>{
 const SO=off(path.join(base,'lib/town/stadiumNight.ts')),SN=on(path.join(base,'lib/town/stadiumNight.ts'));
 assert.equal(shaderOf(SO,.3,.2),OFF_HASH.paint);assert.equal(shaderOf(SO,.2,.2),OFF_HASH.turf);
 const m={onBeforeCompile(){},customProgramCacheKey(){return 'base';}};SN.patchStadiumNight(m,.2,.2);assert.ok(/-lights$/.test(m.customProgramCacheKey()),'ON keeps the key (the switch-on bake matches materials by it)');assert.equal(SN.S2_PITCH_ON,true);assert.equal(SO.S2_PITCH_ON,false);
 assert.notEqual(shaderOf(SN,.2,.2),OFF_HASH.turf);});
console.log(n+' passed');
ok('s2InBowlFast = inS2Bowl (20,000 points round the bowl, margins 0 / .2)',()=>{let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let i=0;i<20000;i++){const x=C.x+(r()-.5)*140,z=C.z+(r()-.5)*180;for(const m of [0,.2])assert.equal(NP.s2InBowlFast(x,z,m),L.inS2Bowl(x,z,m),x+','+z+' m '+m);}});

// ---- round3-R2 (ROUND3-SPEC R2: bowl paint + night finish) ----
ok('R2 upper-tier seats: the green roles on the upper rows\' tops only (sides + corners), never a riser, an aisle / step or a lower row; one switch',()=>{
 const {S2C,S2C_SEAT_UP:U,S2_UPPER_TIER_FROM:FROM}=PAL,rim=P.outer.top;assert.equal(typeof PAL.S2_UPPER_SEATS_GREEN,'boolean');
 assert.ok(FROM>L.lowerRowTop(P.lower.rows-1)+1&&FROM<=P.upper.soffit+1e-9&&FROM<L.upperRowTop(0),'the threshold sits between the tiers');
 if(!PAL.S2_UPPER_SEATS_GREEN)return;let up=0,low=0;
 for(const p of PA.s2Parts({platform:true}).parts){if(p.kind!=='mesh'||!['#d8cfbd','#cec4af'].includes(p.c))continue;const pos=p.pos;
  for(let t=0;t+8<pos.length;t+=9){const a=[pos[t],pos[t+1],pos[t+2]],b=[pos[t+3],pos[t+4],pos[t+5]],c=[pos[t+6],pos[t+7],pos[t+8]],e1=b.map((v,i)=>v-a[i]),e2=c.map((v,i)=>v-a[i]),n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],l=Math.hypot(...n)||1,ny=Math.abs(n[1]/l),h=Math.min(a[1],b[1],c[1])-B;
   const r=PAL.s2Face(PAL.s2Tone(p.c,'mesh'),ny,h,rim,false);
   if(ny>.7&&h>=FROM){assert.ok(r===U.seatUpA||r===U.seatUpB,'an upper row top not green at h '+h.toFixed(2));up++;}
   else{assert.ok(r!==U.seatUpA&&r!==U.seatUpB,'green off the upper row tops (ny '+ny.toFixed(2)+' h '+h.toFixed(2)+')');if(ny>.7)low++;}}}
 for(const t of [S2C.treadA,S2C.treadB,S2C.paving,S2C.riser])assert.ok(![U.seatUpA,U.seatUpB].includes(PAL.s2Face(t,1,20,rim,false)),'aisles / steps stay');
 console.log('     upper row-top triangles green '+up+', lower / other seat tops kept '+low);assert.ok(up>500&&low>200);});
ok('R2 night: crown '+S2N.crown+' (D1: a lit line; 0 = off), windows lit '+S2N.window.lit+' / sill '+S2N.window.litLow+' / dim '+S2N.window.dim+', pitch '+S2N.turfMid+' / '+S2N.turfEdge,()=>{
 assert.ok(S2N.window.dim<=.06&&S2N.window.litLow<S2N.window.lit&&S2N.window.lit>=.9,'graded lit panes, near-dark dim panes');
 const rim=P.outer.top,s=L.sideById('east'),y0=B+rim-.1,y1=B+rim+.6,w=s.wall+.01,v=(a,y)=>{const q=L.s2World(s,w,a,y-B);return [q.x,y,q.z];};
 const pos=new Float32Array([...v(-2,y0),...v(2,y0),...v(2,y1)]),nx=s.axis==='x'?s.out:0,nz=s.axis==='z'?s.out:0,nor=new Float32Array([nx,0,nz,nx,0,nz,nx,0,nz]);
 const uv=NP.s2NightUV(pos,nor,'box',PAL.S2C.trim);assert.equal(+uv[0].toFixed(2),S2N.crown,'the crown face carries S2N.crown');if(S2N.crown>0)assert.equal(uv[1],N.S2N_OWN);
 const low=new Float32Array([...v(-2,B+12),...v(2,B+12),...v(2,B+13)]),u2=NP.s2NightUV(low,nor,'box',PAL.S2C.trim);assert.equal(u2[0],0,'trim lower on the facade stays unlit');});
ok('R2 West Gate glazed screen: <= 44 triangles, the mesh <= ENTRANCE_CAP, two doorways >= 2.3 m clear to >= 2.3 m, both faces, warm lit graded glass',()=>{
 const E=on(path.join(base,'lib/town/stadium2/entrances.ts')),Q=E.entranceQuads().filter(q=>q.gate==='screen-w'),st=E.entranceStats();if(!E.S2_WEST_SCREEN)return;
 assert.ok(Q.length*2<=44,'screen triangles '+Q.length*2);assert.ok(st.tris<=E.ENTRANCE_CAP&&E.ENTRANCE_CAP<=1160,'entrance mesh '+st.tris);
 const M=E.entranceMouths().find(m=>m.id==='gate-w'),F=M.F,S=E.WEST_SCREEN,loc=p=>({d:(p[0]-F.x)*F.ox+(p[2]-F.z)*F.oz,a:(p[0]-F.x)*F.ax+(p[2]-F.z)*F.az,y:p[1]-P.baseY});
 /* the two lanes: nothing of the screen in a -4.6..-2 / 2..4.6 below the clear height */
 for(const q of Q)for(let i=0;i<4;i++){const c=loc(q.p[i]);assert.ok(Math.abs(c.d-S.d)<=S.proud+1e-6,'on the screen plane');}
 for(const sg of [-1,1]){const lo=sg>0?S.panel:-S.door,hi=sg>0?S.door:-S.panel;assert.ok(hi-lo>=2.3&&S.clear>=2.3,'lane '+(hi-lo));
  for(const q of Q){const cs=q.p.map(loc),a0=Math.min(...cs.map(c=>c.a)),a1=Math.max(...cs.map(c=>c.a)),y0=Math.min(...cs.map(c=>c.y));
   assert.ok(!(a0<hi-1e-6&&a1>lo+1e-6&&y0<S.clear-1e-6),'a '+q.kind+' piece in the doorway '+a0.toFixed(2)+'..'+a1.toFixed(2)+' from y '+y0.toFixed(2));}}
 const out=Q.filter(q=>q.n[0]*F.ox+q.n[2]*F.oz>0).length,inn=Q.filter(q=>q.n[0]*F.ox+q.n[2]*F.oz<0).length;assert.equal(out,inn,'both faces');
 const G0=E.WEST_OPEN?E.WEST_OPEN.glass:'glass'/* week-W3: the light glass role by day (fix 4); the centre panel is glazed too, unlit */,glass=Q.filter(q=>q.role.every(r=>r===G0)&&q.flag===E.GLOW_WARM_FLAG);assert.equal(glass.length,2);for(const q of glass){assert.equal(q.flag,E.GLOW_WARM_FLAG);assert.ok(Math.max(...q.g)===S2N.window.lit&&Math.min(...q.g)===S2N.window.litLow,'graded');}
 assert.ok(Q.some(q=>q.role.every(r=>r==='brand')&&q.glow===E.GLOW_NIGHT),'a lit frame');});
ok('R2 bank backs: the 8 banks\' frame slabs show the wall colour on their back faces (+0 triangles), the lens side + struts stay dark',()=>{
 const m=PA.s2Parts({platform:true}).parts.filter(p=>p.id==='mast'&&p.kind==='mesh'),by=Object.fromEntries(m.map(p=>[p.c,p.pos.length/9]));
 assert.equal(by[PAL.S2C.wall],8*8,'week-W3: the back framed: 4 border quads (wall colour) a bank');assert.equal(by[PA.S2_BANK_PANEL],8*2,'week-W3: one dark inset panel a bank');assert.ok(by['#53605f']>=8*8,'the dark frame keeps its other faces');});
console.log('R2 extra checks passed');
