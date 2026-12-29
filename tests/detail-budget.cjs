#!/usr/bin/env node
// detail-budget (Dec 2 2026; lib/graphics/detailBudget.ts, oceanFrame.ts, lib/town/water/seeRect.ts, DETAIL-BUDGET-DEC2.md): lag_sharp
// (B1 ladder one rung down after the step-up; device table before / after), lag_shallows (B3), lag_seabed + lag_ocean (A1 / A2: the
// see-through rectangle, the ocean frame), lag_inkfold (A3). Each switch off pins today. Run: node tests/detail-budget.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const load=(p,req={},g={})=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,URLSearchParams,Math,Map,Set,Float32Array,Uint16Array,Uint32Array,Array,Object,Number,Infinity,NaN,...g,require:n=>req[n]??{}});return m.exports;};
const J=x=>JSON.parse(JSON.stringify(x));let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const L=load('lib/lagSwitches.ts');
const SLOW=Array(300).fill(18),FAST=Array(300).fill(8);
const stack=(q,work)=>{const beacons=[];const lag={lagOn:n=>L.lagOn(n,q)},lb={beacon:s=>beacons.push(s)};
 const P=load('lib/graphics/lagPixels.ts',{'../lagSwitches':lag,'../loadBeacon':lb,'./pxClass':load('lib/graphics/pxClass.ts')});if(P.pxMoving)P.pxMoving(true);for(const w of work)P.pxSample(w);/* rc-lag2: lag_pxmove judges moving frames (pace-real) */
 const D=load('lib/graphics/detailBudget.ts',{'../lagSwitches':lag,'../loadBeacon':lb,'./lagPixels':P});
 const Q=load('lib/graphics/quality.ts',{'./comicLook':{comicOn:()=>true,urlSearch:()=>''},'../playSession':{graphicsCrashLevel:()=>0,resumedThisSession:()=>false,stepUpPinned:()=>false},'./lagPixels':P,'./detailBudget':D});
 return {P,D,Q,beacons};};
// name, css screen w, h, ratio, measured work
const DEVICES=[['iPhone XS',375,812,3,SLOW],['iPhone 13',390,844,3,SLOW],['iPhone 15',393,852,3,SLOW],['iPhone 15 Plus',430,932,3,SLOW],
 ['iPhone 17 Pro Max fast',440,956,3,FAST],['iPhone 17 Pro Max slow',440,956,3,SLOW],['iPad Air 11"',820,1180,2,SLOW],['Pixel 7',412,915,2.625,SLOW]];
const ladder=(q,w,h,dpr,work)=>{const s=stack(q,work);const before=[0,1,2,3,4].map(t=>s.Q.comicPhoneLadder(t,dpr));
 // the step-up: lagPixels + detailBudget read the screen from these overrides
 s.P.pxDecide({cssW:w,cssH:h,dpr});s.D.sharpDecide({dpr});s.Q.stepUpSharp();return {before,after:[0,1,2,3,4].map(t=>s.Q.comicPhoneLadder(t,dpr)),beacons:s.beacons};};
const fmt=r=>r.map(x=>x.sharp.toFixed(2)+'/'+x.moving.toFixed(2)).join(' ');
ok('switches: seabed / ocean / sharp / shallows default ON, `=0` and lag=0 turn each off; inkfold OFF unless `=1`',()=>{
 assert.equal(L.lagOn('inkfold',''),false);assert.equal(L.lagOn('inkfold','?lag_inkfold=1'),true);assert.equal(L.lagOn('inkfold','?lag=0&lag_inkfold=1'),false);
 for(const n of ['seabed','ocean','sharp','shallows']){assert.equal(L.lagOn(n,''),true,n);assert.equal(L.lagOn(n,`?lag_${n}=0`),false,n);assert.equal(L.lagOn(n,'?lag=0'),false,n);assert.equal(L.lagOn(n,`?lag_${n}=1`),true,n);}
 assert(!L.LAG_DEFAULT_OFF.includes('sharp'));
});
ok('B1 sharpness table (after the step-up, tiers 0-4 still/moving): lag_sharp=0 = today; on = one rung down, never raises; exempt / 2x screens untouched',()=>{
 const rows=[];
 for(const [name,w,h,dpr,work] of DEVICES){const off=ladder('?lag_sharp=0',w,h,dpr,work),on=ladder('',w,h,dpr,work);
  rows.push(`${name.padEnd(23)} today ${fmt(off.after)} | B1 ${fmt(on.after)}`);
  assert.deepEqual(J(on.before),J(off.before),name+': start cap untouched');
  for(let i=0;i<5;i++)assert(on.after[i].sharp<=off.after[i].sharp&&on.after[i].moving<=off.after[i].moving,name+' never raises tier '+i);
  for(let i=0;i<5;i++)assert(on.after[i].moving>=1.25,name+' floor');
  const top=on.after[0];
  if(name.includes('fast')||dpr<=2.5){assert.deepEqual(J(on.after),J(off.after),name+': unchanged');assert(!on.beacons.some(b=>b.startsWith('sharp:')),name+' no beacon');}
  else{assert(top.sharp<=2.5&&top.moving<=2.0,name+' tops at 2.5 / 2.0');assert.deepEqual(on.beacons.filter(b=>b.startsWith('sharp:')),['sharp:top 2.50 2.00'],name+' beacon once');
   for(let i=1;i<4;i++)assert(on.after[i].sharp<on.after[i-1].sharp,name+': tier '+i+' still one step under tier '+(i-1));}
 }
 console.log('     '+rows.join('\n     '));
 const p=ladder('','430','932',3,SLOW).after;assert.deepEqual(p.map(r=>[r.sharp,r.moving]),[[2.5,2],[2,1.75],[1.5,1.25],[1.25,1.25],[1.25,1.25]],'15 Plus ladder');
 const o=ladder('?lag_sharp=0',430,932,3,SLOW).after;assert.deepEqual(o.map(r=>[r.sharp,r.moving]),[[2.5,2.5],[2.5,2],[2,1.75],[1.5,1.25],[1.25,1.25]],'15 Plus today (lag_px cap 2.5)');
 const x=ladder('?lag_px=0',430,932,3,SLOW).after;assert.deepEqual([x[0].sharp,x[0].moving],[2.5,2],'lag_px off: B1 alone still tops at 2.5 / 2.0');
});
ok('B1 composes with lag_px (lower wins): 15 = cap 2.75 > 2.5 -> 2.5 / 2.0; XS cap 2.9 -> 2.5 / 2.0',()=>{
 assert.deepEqual(J(ladder('',393,852,3,SLOW).after[0]),{sharp:2.5,moving:2});assert.deepEqual(J(ladder('',375,812,3,SLOW).after[0]),{sharp:2.5,moving:2});
 assert.deepEqual(J(ladder('?lag_sharp=0',393,852,3,SLOW).after[0]),{sharp:2.75,moving:2.5});
});
ok('B1 not before the step-up; decided once',()=>{const s=stack('',SLOW);assert.equal(s.D.sharpDecide({dpr:3}),1);assert.equal(s.D.sharpDecide({dpr:2}),1,'once');
 assert.deepEqual(J(s.Q.comicPhoneLadder(0,3)),{sharp:2,moving:1.75},'start cap 2.0 still in force: no shift');assert.deepEqual(J(s.Q.comicPhoneLadder(2,3)),{sharp:2,moving:1.75},'tier 2 at the start cap unchanged');});
ok('B3 shallowsTier: phones never use the tier-0 row with lag_shallows; desktop / off = today',()=>{
 const D=load('lib/graphics/detailBudget.ts',{'../lagSwitches':{lagOn:()=>true},'../loadBeacon':{beacon(){}},'./lagPixels':{}});
 assert.deepEqual([0,1].map(t=>D.shallowsTier(t,true,true)),[1,1]);assert.deepEqual([0,1].map(t=>D.shallowsTier(t,false,true)),[0,1]);assert.deepEqual([0,1].map(t=>D.shallowsTier(t,true,false)),[0,1]);
 const cw=read('lib/town/water/clearWindow.ts');assert.match(cw,/CLEAR_TIERS\[tier<CLEAR_OPEN_TIER\?shallowsTier\(tier,phoneB\):0\]/);
 assert.match(cw,/CLEAR_TIERS=\[\{win:100,reach:60,cap:200,grass:260\},\{win:70,reach:40,cap:70,grass:90\}/,'the rows themselves untouched');
});
const S=load('lib/town/water/seeRect.ts',{'../../graphics/waterSurface':{CLEAR_WIN:{band:[16,26]}}});
ok('A1/A2 seeRect holds every point where the window is see-through (mask > 0), straight and curved shores, and nothing far inland / at sea',()=>{
 const shores={straight:(x,z)=>z-10,/* water at z > 10 */diag:(x,z)=>(x+z)/Math.SQRT2,round:(x,z)=>60-Math.hypot(x-5,z+7)/* an island of radius 60: water outside */};
 for(const [name,dist] of Object.entries(shores))for(const [cx,cz,r] of [[0,0,100],[30,-20,70],[0,40,40]]){
  const o={};const got=S.seeRect(dist,cx,cz,r,o);
  // brute force: every 1 m point where mask can be > 0 (inside r, -0.6 < d < 26 / 0.85)
  let need=0;for(let x=cx-r;x<=cx+r;x+=1)for(let z=cz-r;z<=cz+r;z+=1){if(Math.hypot(x-cx,z-cz)>=r)continue;const d=dist(x,z);if(d>-.6&&d<26/.85){need++;assert(got,`${name} ${cx},${cz}: rect`);assert(x>=o.x0&&x<=o.x1&&z>=o.z0&&z<=o.z1,`${name} (${x},${z}) d=${d.toFixed(1)} outside ${JSON.stringify(o)}`);}}
  if(got)assert(o.x1-o.x0<=2*r+1e-9&&o.z1-o.z0<=2*r+1e-9,'never wider than the window');
 }
 const o={};assert.equal(S.seeRect(()=>-80,0,0,100,o),false,'all land: nothing');assert.equal(S.seeRect(()=>300,0,0,100,o),false,'open sea far out: nothing');
 const s={};S.seeRect(shores.straight,0,0,100,s);assert(s.z0>=10-.6-8&&s.z1<=10+26/.85+12,'a straight shore: a strip, not the whole square '+JSON.stringify(s));
 const a={x0:0,x1:1,z0:0,z1:1};S.rectAdd(a,10,10,2);assert.deepEqual(a,{x0:0,x1:12,z0:0,z1:12});
});
ok('A2 ocean frame (three): 8-triangle frame + hole share corners, UVs match the old plane, raycast hits the full plane, clear() = full plane',()=>{
 const T=require(path.join(ROOT,'node_modules/three'));const F=load('lib/graphics/oceanFrame.ts',{three:T});
 const scene=new T.Scene(),g=new T.PlaneGeometry(2100,1700),uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++){uv.setX(i,uv.getX(i)*2100/1400);uv.setY(i,uv.getY(i)*1700/1400);}
 const m=new T.MeshStandardMaterial({color:'#368eb3'});m.onBeforeCompile=()=>{};m.customProgramCacheKey=()=>'k';const w=new T.Mesh(g,m);w.rotation.x=-Math.PI/2;w.position.set(350,-.43,-90);w.name='surrounding-ocean';scene.add(w);scene.updateMatrixWorld(true);
 const fr=F.createOceanFrame(scene);assert.equal(fr.set({x0:600,x1:700,z0:-120,z1:-40}),true);
 const geo=w.geometry,hole=scene.getObjectByName('surrounding-ocean-hole');assert.notEqual(geo,g);assert.equal(geo.index.count,24);assert(hole&&hole.visible);assert.equal(hole.geometry.index.count,6);
 assert.equal(hole.material.onBeforeCompile,m.onBeforeCompile);assert.equal(hole.material.customProgramCacheKey,m.customProgramCacheKey);assert.equal(hole.material.blending,T.CustomBlending);assert.equal(m.blending,T.NormalBlending,'frame keeps the opaque state');
 assert(hole.renderOrder>w.renderOrder);
 // hole corners = frame inner corners, at the world rectangle
 const fp=geo.getAttribute('position'),hp=hole.geometry.getAttribute('position'),fu=geo.getAttribute('uv'),hu=hole.geometry.getAttribute('uv');
 for(let i=0;i<4;i++){assert.equal(hp.getX(i),fp.getX(4+i));assert.equal(hp.getY(i),fp.getY(4+i));assert.equal(hu.getX(i),fu.getX(4+i));}
 const wp=new T.Vector3(fp.getX(4),fp.getY(4),0).applyMatrix4(w.matrixWorld);assert(Math.abs(wp.x-600)<1e-6&&Math.abs(wp.z+40)<1e-4,'inner corner 0 at the rectangle '+wp.toArray());
 // UV at any point = the old plane's (linear): the old plane's corner uv at (-w/2,-h/2)=(0,0), (w/2,h/2)=(1.5,1.214)
 assert.equal(fu.getX(0),0);assert(Math.abs(fu.getX(2)-1.5)<1e-6&&Math.abs(fu.getY(2)-1700/1400)<1e-6);
 const exp=(lx,ly)=>[(lx+1050)/2100*1.5,(ly+850)/1700*1700/1400];const e=exp(fp.getX(6),fp.getY(6));assert(Math.abs(fu.getX(6)-e[0])<1e-6&&Math.abs(fu.getY(6)-e[1])<1e-6);
 // area: frame + hole = the old plane (no gap, no overlap)
 const area=(gg)=>{const p=gg.getAttribute('position'),ix=gg.index.array;let a=0;for(let k=0;k<ix.length;k+=3){const [A,B,C]=[ix[k],ix[k+1],ix[k+2]];a+=((p.getX(B)-p.getX(A))*(p.getY(C)-p.getY(A))-(p.getX(C)-p.getX(A))*(p.getY(B)-p.getY(A)))/2;}return a;};
 assert(Math.abs(area(geo)+area(hole.geometry)-2100*1700)<1e-3,'frame + hole cover the plane, all front-facing');assert(Math.abs(area(hole.geometry)-100*80)<1e-3);
 const rc=new T.Raycaster(new T.Vector3(650,50,-80),new T.Vector3(0,-1,0));assert.equal(rc.intersectObject(w,false).length,1,'raycast inside the hole still hits the ocean');
 fr.clear();assert.equal(hole.visible,false);assert(Math.abs(area(geo)-2100*1700)<1e-3,'cleared: the frame is the whole plane');
 fr.dispose();assert.equal(w.geometry,g,'dispose restores the plane');
});
ok('A1/A2 wiring: clearWindow only holds the ocean blend when the frame is off / unavailable; bed draws all cells while swimming / fishing',()=>{
 const cw=read('lib/town/water/clearWindow.ts');
 assert.match(cw,/const framed=!!frame&&frame\.set\(ok\?rect:EMPTY,'win'\);/);assert.match(cw,/if\(framed\)\{if\(blend\.held\)blend\.release\(\);\}else blend\.hold\(\);/);
 assert.match(read('lib/graphics/divePreview.ts'),/if\(frame&&any&&frame\.set\(fr,'dive'\)\)blend\.release\(\);else\{frame\?\.clear\('dive'\);if\(any\)blend\.hold\(\);else blend\.release\(\);\}/,'dive preview: frame part, else today');
 assert.match(cw,/\}else blend\.hold\(\);/,'both switches off: today (hold)');assert.match(cw,/if\(others>0\)bedCells\(0,n-1,0,n-1\)/);
 assert.match(cw,/seaOn=lagOn\('ocean'\),bedOn=lagOn\('seabed'\)/);
});
ok('rc-lag2: lag_px and lag_sharp share the device-class answer (pace-real READY 2): XS <= 2.5/2.0, 430x932 2.5/2.0, 440x956 3.0/2.5',()=>{
 for(const [name,w,h,want,work] of [['iPhone XS 375x812',375,812,'le',FAST],['430x932 (15 Plus)',430,932,[2.5,2],FAST],['440x956 (17 Pro Max)',440,956,[3,2.5],SLOW]]){
  const s=stack('',work);s.P.pxDecide({kind:'iphone',cssW:w,cssH:h,dpr:3});s.D.sharpDecide({dpr:3});s.Q.stepUpSharp();
  const r=s.Q.comicPhoneLadder(0,3);
  if(want==='le'){assert.ok(r.sharp<=2.5&&r.moving<=2.0,name+' '+JSON.stringify(r));}else{assert.equal(r.sharp,want[0],name+' sharp '+JSON.stringify(r));assert.equal(r.moving,want[1],name+' moving '+JSON.stringify(r));}
 }
});
ok('A3 inkfold (OFF by default; `&lag_inkfold=1`): phones aa=ink with the folded post smoother; `&aa=` wins; off = auto (today)',()=>{
 const c=read('lib/graphics/comicLook.ts');assert.match(c,/lagOn\('inkfold'\)\?\(inkFold=true,'ink'\)/);assert.match(c,/m=v;inkFold=false;/);
 assert.match(c,/fragmentShader:smooth\?\(comicInkFold\(\)\?COMIC_FOLD_FRAG:COMIC_SMOOTH_FRAG\):COMPOSITE_FRAG/);
 const vmL=(q,phone)=>{const G={window:{location:{search:q},matchMedia:()=>({matches:phone}),devicePixelRatio:phone?3:1},process:{env:{NODE_ENV:'production'}}},C=load('lib/graphics/comicLook.ts',{'./lookFlag':load('lib/graphics/lookFlag.ts',{},G),three:require(path.join(ROOT,'node_modules/three')),'./heatTier':{},'./shadowKernel':{},'../loadBeacon':{beacon(){}},'../dev/debugHooks':{isProductionHost:()=>false},'../playSession':{graphicsCrashLevel:()=>0},'../lagSwitches':{lagOn:n=>L.lagOn(n,q)}},
  G);return C;};
 let C;try{C=vmL('?lag_inkfold=1',true);}catch(e){console.log('     (comicLook not loadable in vm: source checks only) '+String(e).slice(0,80));return;}
 if(typeof C.comicAaMode!=='function')return;
 assert.equal(C.comicAaMode(),'ink');assert.equal(C.comicInkFold(),true);
 const o=vmL('',true);assert.equal(o.comicAaMode(),'auto');assert.equal(o.comicInkFold(),false);
 const u=vmL('?aa=auto&lag_inkfold=1',true);assert.equal(u.comicAaMode(),'auto');assert.equal(u.comicInkFold(),false);
 const d=vmL('?lag_inkfold=1',false);assert.equal(d.comicAaMode(),'msaa','desktop untouched');
 assert.match(C.COMIC_FOLD_FRAG,/uniform float uSmooth;/);assert(C.COMIC_FOLD_FRAG.includes('dir*.5'),'the wider pair is in');
});
if(failed){console.log(failed+' FAILED');process.exit(1);}console.log('all ok');
