#!/usr/bin/env node
// smart-s12 (Dec 17 2026, _recovery-nov20/SMART-BUILD.md S1 + S2): lib/town/camViews/smart.ts (dark lag_boxcull / lag_freeze).
//  1. switches: smartOn / rowSlide.smartWanted = lagOn (default OFF, =1 on, lag=0 off); with no switch rowSlide never fetches the chunk
//     for them and the camera-views path is today's (source + behaviour)
//  2. box test = three's Frustum.intersectsBox (random boxes / cameras), never hides a box an exact SAT test says intersects
//  3. the REAL bake (FI_BAKE_SRC, default ../camp0-wt): meta boxes contain every vertex; 10k random cameras: zero false culls; draws
//     saved vs spheres for the phone low view (Behind you) and Original (the design's model: 47.3 -> 41.3, 60.7 -> 48.5)
//  4. shadow pass: everything the box cull hid is visible again when shadowMap.render runs; things others hid stay untouched
//  5. freeze: every transform write form found in the island code thaws a frozen node; 2,000-node graph x 300 frames with random movers
//     = the world matrices of an unfrozen twin, bit-equal; clones of frozen nodes move; the dev check catches a write that bypasses traps
// Run: node tests/smart-s12.cjs   (FI_S12_CAMS=10000 cameras by default; set FI_BAKE_SRC to a worktree with public/island)
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),T=require('three');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={},extra={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
 {module:m,exports:m.exports,URLSearchParams,Math,WeakMap,WeakSet,Map,Set,Float64Array,Object,Array,Infinity,Number,console,setTimeout,performance,Promise,
  require:id=>{if(id in req)return req[id];throw new Error('unexpected import '+id);},...extra});return m.exports;};
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const S=load('lib/town/camViews/smart.ts');
let seed=12;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};

ok('1a switches: smartOn / smartWanted = lagOn (default OFF), lag=0 wins',()=>{
 const L=load('lib/lagSwitches.ts',{'./graphics/pxClass':{strongIphonePage:()=>false,xsClassPage:()=>false}});
 const R=load('lib/town/rowSlide.ts',{'./simulation':{insideObstacle:()=>false,setRowSlide:()=>{},SLIDE_KEEP:0},'./notchWalk':{notch:{}},'./railKerb':{kerbHold:()=>false,besideDeck:()=>false},'./movingCover':{movingCover:()=>false},'../graphics/npcTagFocus':{tagCover:{}},'../lagSwitches':{lagOn:()=>true}});
 for(const q of ['','?lag_boxcull=1','?lag_freeze=1','?lag_boxcull=0','?lag_freeze=1&lag=0','?lag_boxcull=2','?lag_boxcull=1&lag_freeze=1','?lag_camviews=1','?lag_boxcull=true'])
  for(const n of ['boxcull','freeze']){assert.equal(S.smartOn(n,q),L.lagOn(n,q),n+' '+q);}
 /* REL-8: boxcull ON by default */for(const q of ['?lag_boxcull=0','?lag=0&lag_freeze=1','?lag=0','?lag_camviews=1&lag_boxcull=0'])assert.equal(R.smartWanted(q),false,q);
 for(const q of ['','?lag_camviews=1','?lag_boxcull=1','?lag_freeze=1','?lag_boxcull=0&lag_freeze=1','?lag_camviews=1&lag_freeze=1'])assert.equal(R.smartWanted(q),true,q);
 assert.ok(!L.LAG_DEFAULT_OFF.includes('boxcull')&&L.LAG_DEFAULT_OFF.includes('freeze'));
});

ok('1b switches off = today: rowSlide fetches the chunk only for camviews / the two switches; bootSmart does nothing without them; one importer',()=>{
 /* REL-2 (LIVE-1: camviews ON for everyone): a plain /play boots the views; ?lag_camviews=0 does not *//* REL-8: boxcull ON by default: the smart boot runs for everyone unless ?lag_boxcull=0 */for(const [q,want] of [['',['boot','smart']],['?lag_camviews=0',['smart']],['?lag_camviews=0&lag_boxcull=0',[]],['?lag_camviews=1',['boot','smart']],['?lag_boxcull=0',['boot']],['?lag_freeze=1',['boot','smart']],['?lag_camviews=0&lag_freeze=1',['smart']],['?lag_boxcull=1&lag_camviews=1',['boot','smart']],['?lag=0&lag_boxcull=1',[]]]){
  const calls=[];const store=new Map();
  const R=load('lib/town/rowSlide.ts',{'./simulation':{insideObstacle:()=>false,setRowSlide:()=>{},SLIDE_KEEP:0},'./notchWalk':{notch:{}},'./railKerb':{kerbHold:()=>false,besideDeck:()=>false},'./movingCover':{movingCover:()=>false},'../graphics/npcTagFocus':{tagCover:{}},'../lagSwitches':{lagOn:()=>true},'./camViews/index':{boot:()=>calls.push('boot'),bootSmart:()=>calls.push('smart')}},
   {location:{search:q},sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}});
  R.installRowSlide({});setTimeout(()=>{try{assert.deepEqual(calls,want,q);}catch(e){failed++;console.log('FAIL 1b '+q+' '+e.message);}},0);}
 // source: the smart module is imported only by the camera chunk; Town / first-load modules never name it
 const hits=[];const walk=d=>{for(const f of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory()){if(!/node_modules|^\./.test(f.name))walk(p);}else if(/\.(ts|tsx)$/.test(f.name)&&/(import|from)\s*\(?\s*'[^']*(camViews\/smart|\.\/smart)'/.test(read(p)))hits.push(p);}};
 walk('lib');walk('components');walk('app');assert.deepEqual(hits,['lib/town/camViews/index.ts']);
 assert.ok(!/bootSmart|smart\.ts/.test(read('components/Town.tsx')),'Town untouched');
 const B=load('lib/town/camViews/smart.ts');let touched=false;B.bootSmart.call(null);assert.equal(touched,false);// no window in node: returns at once
 // with a window but no switch: returns before reading __fi2
 const C=load('lib/town/camViews/smart.ts',{},{window:{get __fi2(){touched=true;return undefined;}},location:{search:'?lag_camviews=1&lag_boxcull=0',hostname:'localhost'}});C.bootSmart();assert.equal(touched,false);
});

/* ---------- 2. the box test ---------- */
const camAt=(x,y,z,lx,ly,lz,fov,aspect,near,far)=>{const c=new T.PerspectiveCamera(fov,aspect,near,far);c.position.set(x,y,z);c.lookAt(lx,ly,lz);c.updateMatrixWorld(true);return c;};
const planesOf=c=>S.framePlanes(S.mul4(c.projectionMatrix.elements,c.matrixWorldInverse.elements,new Float64Array(16)),new Float64Array(24));
/** exact separating-axis test: AABB vs the frustum's convex hull (8 corners) */
function corners(c){const inv=new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).invert(),out=[];for(let i=0;i<8;i++)out.push(new T.Vector3(i&1?1:-1,i&2?1:-1,i&4?1:-1).applyMatrix4(inv));return out;}
function satIntersects(b,F){const bx=[b[0],b[1],b[2],b[3],b[4],b[5]],BC=[];for(let i=0;i<8;i++)BC.push([i&1?bx[3]:bx[0],i&2?bx[4]:bx[1],i&4?bx[5]:bx[2]]);
 const fc=F.map(v=>[v.x,v.y,v.z]),sub=(a,c)=>[a[0]-c[0],a[1]-c[1],a[2]-c[2]],cross=(a,c)=>[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];
 const fe=[sub(fc[1],fc[0]),sub(fc[2],fc[0]),sub(fc[4],fc[0]),sub(fc[5],fc[1]),sub(fc[6],fc[2]),sub(fc[7],fc[3]),sub(fc[3],fc[2]),sub(fc[7],fc[6]),sub(fc[3],fc[1]),sub(fc[7],fc[5])];
 const faces=[[0,1,2],[4,6,5],[0,4,1],[2,3,6],[0,2,4],[1,5,3]].map(([a,c,d])=>cross(sub(fc[c],fc[a]),sub(fc[d],fc[a])));
 const axes=[[1,0,0],[0,1,0],[0,0,1],...faces];for(const e of fe)for(const a of [[1,0,0],[0,1,0],[0,0,1]])axes.push(cross(a,e));
 for(const ax of axes){const L=Math.hypot(...ax);if(L<1e-9)continue;let a0=Infinity,a1=-Infinity,c0=Infinity,c1=-Infinity;
  for(const p of BC){const d=p[0]*ax[0]+p[1]*ax[1]+p[2]*ax[2];a0=Math.min(a0,d);a1=Math.max(a1,d);}for(const p of fc){const d=p[0]*ax[0]+p[1]*ax[1]+p[2]*ax[2];c0=Math.min(c0,d);c1=Math.max(c1,d);}
  if(a1<c0-1e-7*L||c1<a0-1e-7*L)return false;}return true;}

ok('2 box test = three Frustum.intersectsBox (20k random box x camera pairs); no culled box intersects (exact SAT)',()=>{
 const fr=new T.Frustum(),box=new T.Box3(),B=new Float64Array(6);let n=0,culled=0,diff=0,falseCull=0;
 for(let k=0;k<400;k++){const c=camAt(rnd()*200-100,rnd()*60,rnd()*200-100,rnd()*200-100,rnd()*10,rnd()*200-100,30+rnd()*50,.4+rnd()*1.6,.5,100+rnd()*900);
  fr.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));const P=planesOf(c),F=corners(c);
  for(let j=0;j<50;j++){const x=rnd()*600-300,y=rnd()*40-5,z=rnd()*600-300,w=rnd()*50,h=rnd()*20,d=rnd()*50;B.set([x,y,z,x+w,y+h,z+d]);box.min.set(x,y,z);box.max.set(x+w,y+h,z+d);
   const out=S.boxOutside(P,B,0);n++;if(out)culled++;if(out===fr.intersectsBox(box))diff++;if(out&&satIntersects(B,F))falseCull++;}}
 assert.equal(falseCull,0);assert.ok(diff<=2,'differs from three '+diff);console.log('     pairs '+n+', culled '+culled+', differs from three '+diff+', false culls 0');
});

/* ---------- 3. the real bake ---------- */
const bakeSrc=[process.env.FI_BAKE_SRC,path.resolve(ROOT,'..','camp0-wt'),path.resolve(ROOT,'.claude/worktrees/camp0-wt')].find(p=>p&&fs.existsSync(path.join(p,'public/island/current.json')));
const libP=[path.resolve(ROOT,'..','_recovery-nov20/smartbuild/lib.cjs'),path.resolve(ROOT,'.claude/worktrees/_recovery-nov20/smartbuild/lib.cjs')].find(p=>fs.existsSync(p));
if(!bakeSrc||!libP)console.log('skip 3 (no bake: set FI_BAKE_SRC)');else ok('3 real bake: meta boxes exact; random cameras: zero false culls; draws vs spheres',()=>{
 process.env.FI_BAKE_SRC=bakeSrc;const L=require(libP),geo=process.env.FI_S12_GEO!=='0',Bk=L.loadBake({geometry:geo});const meta=Bk.meta.chunks;
 // (a) exactness: every decoded vertex inside its batch's meta box (the runtime's geometry.boundingBox on the pre-built path)
 let checked=0,worst=0;if(geo){const byKey=new Map(meta.map(m=>[m.key,m]));for(const [key,c] of Bk.chunks){const m=byKey.get(key);if(!m)continue;const p=c.attributes.position.array,b=m.box;
  for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++){const o=Math.max(b[k]-p[i+k],p[i+k]-b[k+3],0);if(o>worst)worst=o;}checked++;}
  assert.ok(worst<1e-3,'a vertex outside its box by '+worst);}
 const PAD=process.env.FI_S12_PAD!==undefined?+process.env.FI_S12_PAD:S.BOX_PAD,N=meta.length,B=new Float64Array(N*6),Bp=new Float64Array(N*6),SP=meta.map(m=>m.sphere);const I=new Float64Array(16);I[0]=I[5]=I[10]=I[15]=1;
 meta.forEach((m,i)=>{const v=m.box,mn={x:v[0],y:v[1],z:v[2]},mx={x:v[3],y:v[4],z:v[5]};S.worldBox(mn,mx,I,0,B,i*6);S.worldBox(mn,mx,I,PAD,Bp,i*6);});
 const roads=L.rows(Bk.gameplay.fields.roads),pt=()=>{const r=roads[Math.floor(rnd()*roads.length)];return [r.x+(rnd()-.5)*r.w,r.z+(rnd()-.5)*r.d];};
 const fr=new T.Frustum(),sph=new T.Sphere(),M=new T.Matrix4();const CAMS=+(process.env.FI_S12_CAMS||10000);
 const acc={low:{s:[],b:[],ts:0,tb:0},orig:{s:[],b:[],ts:0,tb:0}};let falseCull=0,culls=0,sat=0;const tri=meta.map(m=>{const c=Bk.chunks.get(m.key);return c?(c.index?c.index.array.length:c.count)/3:0;});
 for(let k=0;k<CAMS;k++){const [x,z]=pt(),a=rnd()*Math.PI*2,kind=k%4;let c,D=Infinity,acc1=null;
  if(kind===0){/* Behind you, phone portrait: 6.5 m back, 3 up, fov 66, content distance 130 m */c=camAt(x-Math.sin(a)*6.5,3,z-Math.cos(a)*6.5,x+Math.sin(a)*1.5,1.5,z+Math.cos(a)*1.5,66,390/844,1,1000);D=130;acc1=acc.low;}
  else if(kind===1){/* Original: Town's offset (18, 23, 30), fov 40, far 500, phone portrait */c=camAt(x+18,23,z+30,x,0,z,40,390/844,1,500);acc1=acc.orig;}
  else if(kind===2)c=camAt(x,10+rnd()*80,z,x+Math.sin(a)*50,rnd()*20,z+Math.cos(a)*50,40+rnd()*30,.45+rnd()*1.8,.5,600+rnd()*1400);/* flying */
  else c=camAt(x,1+rnd()*6,z,x+Math.sin(a)*20,(rnd()-.5)*30,z+Math.cos(a)*20,40+rnd()*30,.45+rnd()*1.8,.3,200+rnd()*1000);/* eye level, any pitch */
  const P=planesOf(c);fr.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));let F=null;let ns=0,nb=0,ts2=0,tb2=0;
  for(let i=0;i<N;i++){const s=SP[i];if(D<Infinity&&Math.hypot(s[0]-c.position.x,s[1]-c.position.y,s[2]-c.position.z)-s[3]>D)continue;/* the content gate */
   sph.center.set(s[0],s[1],s[2]);sph.radius=s[3];if(!fr.intersectsSphere(sph))continue;/* three culls it today */ns++;ts2+=tri[i];
   if(S.boxOutside(P,Bp,i*6)){culls++;if(sat<60000||k%16===0){F=F||corners(c);sat++;if(satIntersects(B.subarray(i*6,i*6+6),F))falseCull++;}}else{nb++;tb2+=tri[i];}}
  if(acc1){acc1.s.push(ns);acc1.b.push(nb);acc1.ts+=ts2;acc1.tb+=tb2;}}
 assert.equal(falseCull,0,'false culls');
 const mean=a=>a.reduce((s,v)=>s+v,0)/a.length,p90=a=>[...a].sort((p,q)=>p-q)[Math.floor(a.length*.9)];
 console.log('     bake '+Bk.id+': '+N+' batches'+(geo?', '+checked+' boxes checked against their vertices (worst overshoot '+worst.toExponential(1)+' m)':'')+'; '+CAMS+' cameras, '+culls+' box culls, '+sat+' SAT-checked, 0 false');
 for(const [n,a,model] of [['phone Behind you (130 m)',acc.low,'47.3 -> 41.3'],['Original (phone)',acc.orig,'60.7 -> 48.5']])
  console.log('     '+n+': sphere '+mean(a.s).toFixed(1)+' (p90 '+p90(a.s)+') -> box+'+PAD+' m '+mean(a.b).toFixed(1)+' (p90 '+p90(a.b)+'), '+(geo?'triangles -'+(100*(1-a.tb/Math.max(1,a.ts))).toFixed(0)+' %':'(triangles: FI_S12_GEO=1)')+'; design model '+model);
});

/* ---------- 4. shadow pass untouched ---------- */
ok('4 culled batches are visible again for the shadow pass + after the render; others\' hides untouched; rescans on new batches',()=>{
 const scene=new T.Scene(),mk=(name,x,z,cast=true)=>{const g=new T.BoxGeometry(4,4,4);g.translate(x,2,z);const m=new T.Mesh(g,new T.MeshBasicMaterial());m.name=name;m.castShadow=cast;scene.add(m);return m;};
 const ahead=mk('island-chunk-0:0:A',0,-30),behind=mk('island-chunk-0:0:B',0,40),side=mk('island-chunk-0:1:C',80,-5),gated=mk('island-chunk-0:2:D',0,60),other=mk('prop-x',0,70);gated.visible=false;
 const flat=mk('island-chunk-1:1:F',0,0);flat.geometry=new T.PlaneGeometry(100,100).rotateX(-Math.PI/2).translate(30,0,-80);flat.geometry.computeBoundingSphere();
 scene.updateMatrixWorld(true);const cam=camAt(0,3,0,0,2,-10,50,1,.5,500);
 let inShadow=null;const sm={render(){inShadow=scene.children.filter(o=>o.visible).map(o=>o.name).sort();}};
 const C=S.createBoxCull(scene,sm);C.scan();assert.equal(C.stats.batches,5);
 const before=scene.children.filter(o=>o.visible).map(o=>o.name).sort();
 scene.onBeforeRender(null,scene,cam);
 assert.equal(ahead.visible,true);assert.equal(behind.visible,false);assert.equal(behind.userData.viewGated,true);assert.equal(side.visible,false);assert.equal(gated.visible,false);
 sm.render();assert.deepEqual(inShadow,before,'shadow pass sees today\'s set');assert.equal(behind.userData.viewGated,false);
 scene.onBeforeRender(null,scene,cam);scene.onAfterRender(null,scene,cam);assert.deepEqual(scene.children.filter(o=>o.visible).map(o=>o.name).sort(),before);
 assert.equal(gated.visible,false,'a hide by someone else is never undone');
 // three's sphere test alone: the 100 m plane's sphere reaches the view; its box (y 0) is in view too -> drawn
 scene.onBeforeRender(null,scene,cam);assert.equal(flat.visible,true);scene.onAfterRender(null,scene,cam);
 const late=mk('island-chunk-5:5:L',0,-50);late.updateMatrixWorld();const t0=C.stats.scans;
 const realNow=performance.now;performance.now=()=>realNow.call(performance)+5000;try{scene.onBeforeRender(null,scene,cam);}finally{performance.now=realNow;}
 assert.equal(C.stats.scans,t0+1);assert.equal(C.stats.batches,6);scene.onAfterRender(null,scene,cam);
 C.dispose();assert.equal(sm.render.name,'render');
});

/* ---------- 5. freeze ---------- */
const WRITES={/* every transform write form in the island code (grep inventory, SMART-S12.md) */
 'position.set':o=>o.position.set(1,2,3),'position.x=':o=>{o.position.x+=1;},'position.y=':o=>{o.position.y=4;},'position.copy':o=>o.position.copy(new T.Vector3(5,1,2)),
 'position.lerp':o=>o.position.lerp(new T.Vector3(9,9,9),.5),'position.add':o=>o.position.add(new T.Vector3(1,0,0)),'position.addScaledVector':o=>o.position.addScaledVector(new T.Vector3(0,1,0),2),
 'position.setY':o=>o.position.setY(7),'position.fromArray':o=>o.position.fromArray([1,1,1]),'scale.setScalar':o=>o.scale.setScalar(2),'scale.set':o=>o.scale.set(1,2,1),'scale.y=':o=>{o.scale.y=.5;},
 'rotation.y=':o=>{o.rotation.y=1;},'rotation.set':o=>o.rotation.set(.1,.2,.3),'rotation.copy':o=>o.rotation.copy(new T.Euler(0,1,0)),'quaternion.set':o=>o.quaternion.set(0,0,0,1).normalize().set(0,.6,0,.8),
 'quaternion.copy':o=>o.quaternion.copy(new T.Quaternion(0,.6,0,.8)),'quaternion.slerp':o=>o.quaternion.slerp(new T.Quaternion(0,1,0,0),.3),'quaternion.setFromAxisAngle':o=>o.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),1),
 'quaternion.multiply':o=>o.quaternion.multiply(new T.Quaternion(0,.6,0,.8)),'lookAt':o=>o.lookAt(5,1,5),'applyMatrix4':o=>o.applyMatrix4(new T.Matrix4().makeTranslation(1,0,0)),
 'applyQuaternion':o=>o.applyQuaternion(new T.Quaternion(0,.6,0,.8)),'rotateY':o=>o.rotateY(.5),'translateX':o=>o.translateX(2),'rotateOnAxis':o=>o.rotateOnAxis(new T.Vector3(1,0,0),.2),'setRotationFromEuler':o=>o.setRotationFromEuler(new T.Euler(0,2,0))};

ok('5a every write form thaws a frozen node; the drawn matrix follows; dispose restores',()=>{
 for(const [name,w] of Object.entries(WRITES)){const scene=new T.Scene(),g=new T.Group(),o=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial());g.add(o);scene.add(g);o.position.set(3,0,1);o.name='prop';
  const twin=o.clone();const F=S.createFreeze(scene);F.freeze(o);assert.equal(o.matrixAutoUpdate,false);w(o);w(twin);
  assert.equal(o.matrixAutoUpdate,true,name+' thaws');scene.updateMatrixWorld(true);twin.updateMatrixWorld(true);
  assert.ok(o.matrix.elements.every((v,k)=>v===twin.matrix.elements[k]),name+' matrix');/* === : a plain clone already differs by -0 */F.freeze(o);assert.equal(o.matrixAutoUpdate,true,'a mover never freezes again');F.dispose();}
});

ok('5b 2,000-node graph x 300 frames, random movers (some only after 100 frames), re-parenting, clones: world matrices = an unfrozen twin, bit-equal',()=>{
 const build=()=>{seed=99;const scene=new T.Scene(),all=[];for(let r=0;r<20;r++){const g=new T.Group();g.name='root-'+r;g.position.set(rnd()*100,0,rnd()*100);g.rotation.y=rnd()*6;scene.add(g);all.push(g);
   for(let i=0;i<99;i++){const p=all[all.length-1-Math.floor(rnd()*Math.min(5,all.length-1))];const o=i%3?new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial()):new T.Group();o.name='n'+r+'-'+i;o.position.set(rnd()*4,rnd()*2,rnd()*4);o.rotation.set(0,rnd()*6,0);o.scale.setScalar(.5+rnd());(rnd()<.8?g:p).add(o);all.push(o);}}
  return {scene,all};};
 const A=build(),Bt=build(),F=S.createFreeze(A.scene,{log:()=>{}});seed=5;const moves=[];for(let i=0;i<120;i++)moves.push({i:Math.floor(rnd()*A.all.length),from:Math.floor(rnd()*250),f:Object.keys(WRITES)[Math.floor(rnd()*Object.keys(WRITES).length)]});
 const clock={t:0};const realNow=performance.now;performance.now=()=>clock.t;
 try{for(let f=0;f<300;f++){clock.t=f*100;if(f%20===0)F.scan(clock.t,true);
   for(const m of moves)if(f>=m.from&&(f-m.from)%7===0){WRITES[m.f](A.all[m.i]);WRITES[m.f](Bt.all[m.i]);}
   if(f===150){/* re-parent a frozen subtree, then a pack-style evict + re-mount */const a=A.all[30],b=Bt.all[30];A.all[1].add(a);Bt.all[1].add(b);A.scene.remove(A.all[200]);Bt.scene.remove(Bt.all[200]);A.scene.add(A.all[200]);Bt.scene.add(Bt.all[200]);}
   if(f===200){const c=A.all[50].clone(),d=Bt.all[50].clone();A.scene.add(c);Bt.scene.add(d);c.position.x+=3;d.position.x+=3;A.all.push(c);Bt.all.push(d);}
   A.scene.updateMatrixWorld();Bt.scene.updateMatrixWorld();
   for(let i=0;i<A.all.length;i++){const a=A.all[i].matrixWorld.elements,b=Bt.all[i].matrixWorld.elements;for(let k=0;k<16;k++)if(a[k]!==b[k])throw new Error('frame '+f+' node '+A.all[i].name+' differs');}}}
 finally{performance.now=realNow;}
 F.check();assert.equal(F.stats.mismatches,0);assert.ok(F.stats.frozen>1000,'frozen '+F.stats.frozen);
 console.log('     frozen '+F.stats.frozen+' of '+A.all.length+', thawed by writes '+F.stats.thawed+', scans '+F.stats.scans+', dev check mismatches 0');
});

ok('5c skips: cameras, lights, bones, skinned meshes, sprites, rig / player roots; already non-auto nodes untouched; nodes that moved between scans',()=>{
 const scene=new T.Scene(),add=(o,n)=>{o.name=n;scene.add(o);return o;};
 const cam=add(new T.PerspectiveCamera(),'cam'),light=add(new T.DirectionalLight(),'sun'),bone=add(new T.Bone(),'b'),spr=add(new T.Sprite(),'tag'),rig=add(new T.Group(),'island-townsfolk'),kid=new T.Group();rig.add(kid);
 const still=add(new T.Group(),'bench'),non=add(new T.Mesh(),'baked');non.matrixAutoUpdate=false;const mover=add(new T.Group(),'gate');
 const F=S.createFreeze(scene,{log:()=>{}});F.scan(0,true);mover.position.x=1;F.scan(3000,true);
 for(const o of [cam,light,bone,spr,rig,kid,mover])assert.equal(o.matrixAutoUpdate,true,o.name);assert.equal(still.matrixAutoUpdate,false);assert.equal(non.matrixAutoUpdate,false);assert.ok(!F.frozen().has(non));
});

ok('5d dev check catches a write that bypasses the traps (private Euler fields) and thaws it',()=>{
 const scene=new T.Scene(),o=new T.Group();o.name='sneaky';scene.add(o);const logs=[];const F=S.createFreeze(scene,{dev:true,log:m=>logs.push(m)});F.freeze(o);
 o.rotation._y=1;o.quaternion._y=.5;o.quaternion._w=Math.sqrt(.75);/* no callback */F.check();assert.equal(F.stats.mismatches,1);assert.equal(o.matrixAutoUpdate,true);assert.ok(logs.some(l=>/frozen moved sneaky/.test(l)));
});

ok('5e source: no island code writes a rotation / quaternion private field (the one form the traps cannot see)',()=>{
 const bad=[];const walk=d=>{for(const f of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory())walk(p);else if(/\.(ts|tsx)$/.test(f.name)){const s=read(p);if(/\.(rotation|quaternion|position|scale)\._?[xyzw]\s*=\s*[^=]/.test(s)&&/\.(rotation|quaternion)\._[xyzw]\s*[-+*/]?=[^=]/.test(s))bad.push(p);}}};
 walk('lib/town');walk('lib/graphics');walk('components');assert.deepEqual(bad,[]);
});

setTimeout(()=>{console.log(failed?'smart-s12: '+failed+' FAILED':'smart-s12: ok');process.exit(failed?1:0);},50);
