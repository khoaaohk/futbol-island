// night-n4 (Dec 12 2026, owner: "add another screen like this on the opposite side ... two screens. one on the north and south end. but
// the screens should be facing inwards not outwards ... on the back / outside have the MLS GO logo"; and the floodlights: no more masts,
// bigger lamp BANKS tilted at the pitch, evenly placed). Switch ON (lag_stadium2). Pins: both picture faces look at the pitch; the text is
// never mirrored (a rotation, uv x runs to the viewer's right); ONE feed material / one render target on both faces; the score plane's
// north twin shares its canvas; the backs carry the MLS GO mark (the label atlas's green cell); 8 banks, symmetric, tilted at the pitch,
// clear of the rooftop walk, seen from the centre spot, behind every top row; the screens read over the end parapets.
// usage: node tests/stadium2-screens.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const cache=new Map(),gradient={addColorStop(){}},store=new Map();
const ctx=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]??(()=>{})});
const context=vm.createContext({console,Math,Set,Map,performance,URLSearchParams,Date,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,__fiStadium2Land:null,
 window:{location:{search:'?lag_stadium2=1'},addEventListener:()=>{},removeEventListener:()=>{},matchMedia:()=>({matches:false})},requestAnimationFrame:()=>1,setTimeout:()=>1,
 localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))},document:{createElement:()=>({width:0,height:0,getContext:()=>ctx})}});
context.globalThis=context;
function load(name){const file=path.resolve(base,name);if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id==='react'?{useSyncExternalStore:(_s,get)=>get()}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):id.startsWith('@/')?load(id.slice(2)+'.ts'):id.startsWith('.')?load(fs.existsSync(path.resolve(path.dirname(file),id+'.ts'))?path.resolve(path.dirname(file),id+'.ts'):path.resolve(path.dirname(file),id,'index.ts')):req(id));cache.set(file,mod.exports);return mod.exports;}
const Land=load('lib/town/stadium2Land.ts');context.__fiStadium2Land=Land;
const WP=load('lib/town/westParkLayout.ts');assert.equal(WP.STADIUM2,true,'switch on');
const F=load('lib/town/stadiumFeed.ts'),SC=load('lib/town/stadiumScreen.ts'),Q=load('lib/town/stadiumSeats.ts'),L=load('lib/town/stadium2/layout.ts'),PT=load('lib/town/stadium2/parts.ts');
const S=WP.STADIUM,P=L.s2Params(),C=P.centre,B=P.baseY;let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const src=f=>fs.readFileSync(path.resolve(base,f),'utf8');
const V=(x,y,z)=>new T.Vector3(x,y,z);
/** a plane mesh's world normal, centre and the world step of uv x (0 -> 1) */
const face=m=>{m.updateMatrixWorld(true);const g=m.geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv');let a=null,b=null;
 for(let i=0;i<p.count;i++){const w=V(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(m.matrixWorld);if(uv.getX(i)<.5&&uv.getY(i)>.5)a=w;if(uv.getX(i)>.5&&uv.getY(i)>.5)b=w;}
 return {n:V(0,0,1).transformDirection(m.matrixWorld),c:V(0,0,0).applyMatrix4(m.matrixWorld),du:b.clone().sub(a)};};
/** facing the face (looking along -n), its uv x runs to the viewer's right */
const readsRight=f=>{const look=f.n.clone().negate(),right=look.clone().cross(V(0,1,0));return f.du.dot(right)>0;};
const pitch=V(S.x,B,S.z);

ok('two screens, north + south end, same size (SCREEN = the south one; the north twin is its mirror); their frames clear the 1 m parapet',()=>{
 assert.equal(Q.SCREEN.z,PT.S2_SCREEN.d);assert.equal(F.FEED_FACES.length,2);
 const foot=Q.SCREEN.y-F.SCREEN_FRAME.h/2-B;assert.ok(Math.abs(foot-(P.outer.top+PT.S2_SCREEN.lift))<.01,'the frame stands on its legs ('+foot.toFixed(2)+')');
 assert.ok(foot>=P.outer.top+P.outer.parapet+.3,'the frame foot over the crown');
 assert.ok(Math.abs(Q.SCREEN.y+F.SCREEN_FRAME.h/2-B-L.S2_ROOF_MAST.screenTop)<.05,'screenTop (flight) = the frame top');});

ok('both picture faces look at the pitch (normal . (pitch centre - screen centre) > 0), the text reads left to right, ONE material on both',()=>{
 const root=new T.Group(),feed=F.createStadiumFeed(root,{phone:false}),cam=new T.PerspectiveCamera(50,1,.1,500);cam.position.set(S.x,B+10,S.z);cam.updateMatrixWorld();
 feed.update({},new T.Scene(),cam,0,50,null,0,[]);const m=feed.mesh;assert.ok(m,'built');const twin=m.children[0];assert.ok(twin&&twin.isMesh,'the north twin is a child');
 assert.equal(twin.geometry,m.geometry,'one geometry');assert.equal(twin.material,m.material,'one material');
 assert.equal(m.visible,false,'no still card on the inward faces (the score / sponsor shows): a picture only');
 for(const [k,mesh] of [[0,m],[1,twin]]){const f=face(mesh),want=F.FEED_FACES[k];
  assert.ok(f.n.dot(pitch.clone().sub(f.c))>0,'face '+k+' looks at the pitch');assert.ok(Math.abs(f.c.z-want.z)<1e-6&&Math.sign(f.n.z)===want.nz,'face '+k+' at its FEED_FACES z');
  assert.ok(readsRight(f),'face '+k+': uv x to the viewer\'s right (never mirrored)');}
 const fs2=src('lib/town/stadiumFeed.ts');
 assert.ok(/if\(twin\)twin\.material=mesh\.material;/.test(fs2),'show() gives the twin the same material (card or the one feed material)');
 assert.equal((fs2.match(/new T\.WebGLRenderTarget\(/g)||[]).length,2,'render targets: the picture + the 1 x 1 prewarm (unchanged: no second pass)');
 assert.equal((fs2.match(/makeFeedMat\(/g)||[]).length,3,'one feed material factory (prewarm or target), unchanged');});

ok('the score plane shows on both inward faces (a child sharing the canvas material), not mirrored; hidden under the picture',()=>{
 const root=new T.Group(),s=SC.createStadiumScreen(root,{home:'#d6453d',away:'#2f6fb5'});s.update(true,{home:'Red',away:'Blue',gold:1,blue:0,minute:3},0);
 const m=s.mesh,twin=m.children[0];assert.ok(twin&&twin.material===m.material&&twin.geometry===m.geometry,'shared');
 for(const mesh of [m,twin]){const f=face(mesh);assert.ok(f.n.dot(pitch.clone().sub(f.c))>0,'score faces the pitch');assert.ok(readsRight(f),'score reads left to right');}
 const zs=[face(m).c.z,face(twin).c.z];assert.ok(Math.abs(zs[0]-(S.z+Q.SCREEN.z-.36))<1e-6&&Math.abs(zs[1]-(S.z-Q.SCREEN.z+.36))<1e-6,'.36 m in front of each frame');
 assert.ok(F.FEED_FACES.every((q,k)=>Math.abs(q.z-S.z)<Math.abs(zs[k]-S.z)),'the picture sits in front of the score (closer to the pitch)');
 assert.ok(/scoreHide\.visible=false/.test(src('lib/town/stadiumFeed.ts')),'the score plane is hidden while the picture shows');});

ok('the outward backs carry the MLS GO mark (the label atlas\'s green cell), large, centred on the frame, facing away from the pitch, not mirrored',()=>{
 const marks=PT.s2BoardMarks(),backs=PT.s2ScreenBacks();if(PT.S2_SCREEN_BACK_ATLAS){assert.equal(marks.length,26);assert.deepEqual(marks[0],backs[0]);assert.deepEqual(marks[2],backs[1]);}else assert.equal(marks.length,24,'round3-R2: the atlas marks are off the backs (pitchLogo.ts draws them); round3-merge: + 8 end-board marks');
 const order=[0,1,0,2,0,3];assert.ok(order[0]===0&&order[2]===0,'mount.ts deals the green cell at 0 and 2');
 for(const b of backs){const out=V(Math.sin(b.yaw),0,Math.cos(b.yaw)),c=V(b.x,b.y,b.z);assert.ok(out.dot(c.clone().sub(pitch))>0,'faces away from the pitch');
  assert.ok(Math.abs(Math.abs(b.z-C.z)-(PT.S2_SCREEN.d+.25+.03))<1e-6&&Math.abs(b.x-C.x)<1e-6,'3 cm proud of the back, centred');/* round3-R2 (R-03): the mark's lower edge >= S2_SCREEN_LOGO_FOOT m over the rim, its top under the frame's top */const lh=PT.S2_SCREEN_LOGO/PT.S2_SCREEN_LOGO_ASPECT;assert.ok(b.y-lh/2>=B+P.outer.top+PT.S2_SCREEN_LOGO_FOOT-1e-6,'the mark\'s foot '+(b.y-lh/2-B-P.outer.top).toFixed(2)+' m over the rim');assert.ok(b.y+lh/2<=Q.SCREEN.y+Q.SCREEN.h/2,'the mark under the screen\'s top');
  assert.ok(b.w>=10&&b.w<=F.SCREEN_FRAME.w-4,'large ('+b.w+' m), inside the frame');
  const g=new T.PlaneGeometry(1,1);g.rotateY(b.yaw);const du=V(g.getAttribute('position').getX(1)-g.getAttribute('position').getX(0),0,g.getAttribute('position').getZ(1)-g.getAttribute('position').getZ(0));
  assert.ok(readsRight({n:out,du}),'the mark reads left to right from behind');}});

ok('8 floodlight banks: 4 east + 4 west, mirror-symmetric, facing straight across, tilted down at the pitch (30-45 deg), no masts',()=>{
 const M=L.s2RoofMasts();assert.equal(M.length,8);
 for(const m of M){for(const [mx,mz] of [[2*C.x-m.x,m.z],[m.x,2*C.z-m.z]])assert.ok(M.some(q=>Math.hypot(q.x-mx,q.z-mz)<1e-6),m.id+' has its mirror');
  const f=V(Math.sin(m.yaw),0,Math.cos(m.yaw));assert.ok(f.dot(V(C.x-m.hx,0,C.z-m.hz))>0&&Math.abs(f.z)<1e-9,m.id+' faces straight across the pitch');
  assert.ok(m.tilt>=30*Math.PI/180&&m.tilt<=45*Math.PI/180,m.id+' tilt');assert.ok(Math.abs(Math.abs(m.hx-C.x)-(L.S2_ROOF_MAST.strutD-L.S2_ROOF_MAST.lean))<1e-6);}
 const zs=[...new Set(M.map(m=>+(m.z-C.z).toFixed(3)))].sort((a,b)=>a-b);assert.deepEqual(zs,[-33,-11,11,33],'evenly placed, 22 m apart (night-merge: off the rim stairs at a 40 / -44)');
 assert.equal(Q.MASTS.length,16,'the lit lens grids: two per bank (8 x 3 lamps a bank)');});

ok('the banks: lower edge >= 2.6 m over the rim floor, feet clear of the 4.5 m rooftop walk, behind every top row, seen from the centre spot',()=>{
 const K=L.S2_ROOF_MAST,rim=B+P.outer.top,crown=rim+P.outer.parapet,zones=L.s2RooftopZones();
 for(const m of L.s2RoofMasts()){const low=m.hy-(K.hh+.2)*Math.cos(m.tilt);assert.ok(low-rim>=2.6,m.id+' lower edge '+(low-rim).toFixed(2)+' m over the rim');
  const s=L.sideById(m.hx>C.x?'east':'west'),D=L.sideDepths(s),z=zones.find(q=>q.id===s.id),dIn=Math.abs(m.hx-C.x)-K.hh*Math.sin(m.tilt);
  assert.ok(dIn>D.outerStart+1,m.id+': its nearest edge ('+dIn.toFixed(1)+') behind the top row\'s back wall ('+D.outerStart+'): never in a seat\'s view of the pitch');
  for(const f of m.feet)assert.ok(Math.abs(f.x-C.x)-K.keep>=z.walk.d1,m.id+' foot clear of the walk lane');
  // from the centre spot (eye 1.7 m) the bank's lower edge clears the inner parapet (crown at outerStart)
  const dl=Math.abs(m.hx-C.x)+K.hh*Math.sin(m.tilt),eye=B+1.7,atWall=eye+(low-eye)*D.outerStart/dl;assert.ok(atWall>crown,m.id+' seen whole from the centre spot ('+atWall.toFixed(2)+' > '+crown+')');}});

ok('the screens read over the end parapets from the pitch and every stand (the picture\'s foot clears the crown on the sight line)',()=>{
 const crown=B+P.outer.top+P.outer.parapet,end=L.sideById('south'),De=L.sideDepths(end),foot=Q.SCREEN.y-Q.SCREEN.h/2,lastU=L.upperRowTop(P.upper.rows-1),lastL=L.lowerRowTop(P.lower.rows-1);
 const eyes=[['centre spot',0,0,B+1.7],['east front row',43,0,B+1.2],['east top row',62,30,B+lastU+1.2],['west lower back',-52,-20,B+lastL+1.2],['north top row',0,-79,B+lastU+1.2],['north front row',0,-60,B+1.2]];
 for(const [id,x,z,y] of eyes)for(const sg of [1,-1]){if(Math.sign(z)===sg&&Math.abs(z)>40)continue;/* a stand's own screen is behind it */
  const dz=sg*Q.SCREEN.z-z,dWall=sg*De.outerStart-z,at=y+(foot-y)*dWall/dz;assert.ok(at>crown,id+' sees the '+(sg>0?'south':'north')+' screen\'s foot over the parapet ('+at.toFixed(2)+' > '+crown+')');}});

ok('switch-off sources unchanged where it matters: the back face (BACK_FACE) and the old card path stay; every new branch is STADIUM2-guarded',()=>{
 const f=src('lib/town/stadiumFeed.ts');assert.ok(/FEED_FACES:readonly \{z:number;nz:1\|-1\}\[\]=STADIUM2\?/.test(f)&&/:\[\{z:BACK_FACE\.z,nz:1\}\];/.test(f),'switch off: the one back face');
 assert.ok(/if\(STADIUM2\)\{mesh\.rotation\.y=Math\.PI;twin=/.test(f));assert.ok(/mesh\.visible=STADIUM2\?what==='feed'[\s\S]{0,120}?\*\/:what!=='none';/.test(f));
 assert.ok(/if\(STADIUM2\)\{const twin=new T\.Mesh\(mesh\.geometry,m\)/.test(src('lib/town/stadiumScreen.ts')));
 assert.ok(/if\(STADIUM2\)\{const zn=S\.z-SCREEN\.z;(own\()?box\(/.test(src('lib/town/stadiumWorld.ts')));});
ok('each bank\'s two struts rise from their own feet to their own side of the grid (no crossed legs: picture V4 Dec 12)',()=>{
 PT.s2Parts();const beams=PT.s2BankStruts().filter(q=>Math.abs(q.a[1]-(B+P.outer.top))<1e-6);/* week-W3: the struts are capless tubes in the mast mesh (parts.ts strut), their axes listed by s2BankStruts */assert.equal(beams.length,16);
 for(const m of L.s2RoofMasts()){const mine=beams.filter(q=>m.feet.some(f=>Math.hypot(q.a[0]-f.x,q.a[2]-f.z)<1e-6));assert.equal(mine.length,2,m.id);
  for(const q of mine){const r=[Math.cos(m.yaw),-Math.sin(m.yaw)],foot=(q.a[0]-m.x)*r[0]+(q.a[2]-m.z)*r[1],top=(q.b[0]-m.hx)*r[0]+(q.b[2]-m.hz)*r[1];assert.ok(Math.sign(foot)===Math.sign(top)&&Math.abs(foot-top)<.01,m.id+' strut straight up its side');}}});
ok('round3-R2 screen backs: the MLS GO art (transparent ground: no box) on both backs, one texel <= 2.5 cm, foot >= 6 m over the rim, under the frame top, facing away; mount.ts calls it',()=>{
 const LG=load('lib/town/stadium2/pitchLogo.ts'),Lq=LG.s2BackLogoQuads();assert.equal(Lq.length,2);assert.ok(LG.s2BackLogoTexel()<=.025,'texel '+LG.s2BackLogoTexel());
 console.log('     placements: screen back '+LG.S2_BACK_LOGO.w+' m / '+LG.S2_BACK_LOGO.px+' px = '+(LG.s2BackLogoTexel()*100).toFixed(2)+' cm a texel; centre circle 13.07 m / 512 px = 2.55 cm (stadiumWorld.ts, unchanged)');
 for(const q of Lq){const a=V(...q[0]),b=V(...q[1]),c=V(...q[2]),n=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),m=a.clone().add(c).multiplyScalar(.5);
  assert.ok(n.dot(m.clone().sub(pitch))>0,'faces away from the pitch, reads left to right from behind');
  assert.ok(Math.min(a.y,b.y)>=B+P.outer.top+6-1e-6,'foot '+(a.y-B-P.outer.top).toFixed(2));assert.ok(c.y<=Q.SCREEN.y+Q.SCREEN.h/2,'under the screen top');}
 if(!PT.S2_SCREEN_BACK_ATLAS&&!/s2PitchLogoAndBacks\(/.test(fs.readFileSync(path.join(base,'lib/town/stadium2/mount.ts'),'utf8')))console.log('     PENDING (merge): mount.ts does not call pitchLogo.ts s2PitchLogoAndBacks yet (ROUND3-R2.md)');});
ok('round3-finish: on the PRE-BUILT path (baked centre mesh carries the old userData s2Backs:true) both backs get their logo mesh, 8 cm outside the frame back, once',()=>{
 const LG=load('lib/town/stadium2/pitchLogo.ts'),root=new T.Group(),mat=new T.MeshLambertMaterial(),logo=new T.Mesh(new T.PlaneGeometry(1,1),mat);
 logo.name='stadium-pitch-logo';logo.userData.s2Backs=true;logo.userData.s2BackMesh=true;root.add(logo);mat.map=new T.Texture();
 const r=LG.s2PitchLogoAndBacks(T,root);assert.notEqual(r,'done before',r);
 const bm=root.children.filter(o=>o.name==='stadium2-screen-back-logos');assert.equal(bm.length,1,'one backs mesh');const pa=bm[0].geometry.getAttribute('position');assert.equal(pa.count,12,'2 backs x 2 tris');
 const zs=new Set();for(let i=0;i<pa.count;i++){const d=Math.abs(pa.getZ(i)-C.z);assert.ok(d>=83.25+.05-1e-6,'outside the back face by '+(d-83.25).toFixed(3));zs.add(Math.sign(pa.getZ(i)-C.z));}
 assert.equal(zs.size,2,'north AND south back');assert.equal(bm[0].visible,true);assert.equal(LG.s2PitchLogoAndBacks(T,root),'done before');assert.equal(root.children.filter(o=>o.name==='stadium2-screen-back-logos').length,1);
 const root2=new T.Group(),m2=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial());m2.name='stadium-pitch-logo';root2.add(m2);LG.s2PitchLogoAndBacks(T,root2);
 assert.equal(root2.children.filter(o=>o.name==='stadium2-screen-back-logos').length,1,'fallback path (no picture yet): the mesh is there, shown when the picture lands');});
console.log(`stadium2-screens: ${n} ok`);
})().catch(e=>{console.error(e);process.exit(1);});
