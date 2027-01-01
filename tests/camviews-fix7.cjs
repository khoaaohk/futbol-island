#!/usr/bin/env node
// camviews-fix7 (CAM-FIX-7, Dec 18 2026; faults from the pre-release audit AUDIT-R2): Behind you at the station platforms with a train
// standing (the walker filled the screen: shelter + canopy behind, the train in front), after "Get off" at West Beach (the lens looked
// through the standing train), the (-31, -66) alley under THE CORNER's awning, the High School roof's vending machine (135, 8), a lamp
// post, the COMMUNITY GARDEN board (207, 5.5) and the parachute. Everything against the island the game BUILDS (world.ts buildTown with
// the new stadium's land on, ~15 s) and the trains' own track (trainTrack.ts trackAt / leftNormal, trainLayout bed heights).
// Run: node tests/camviews-fix7.cjs   (FIX7_BEFORE=1 also prints the numbers with the CAM-FIX-7 boxes / rules taken away)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,6).join('\n  '));}};
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const cache=new Map(),gradient={addColorStop(){}},store=new Map();
const c2d=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{})});
const context=vm.createContext({console,Math,Set,Map,performance,Date,Float32Array,Float64Array,Uint8Array,Uint8ClampedArray,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,URLSearchParams,TextDecoder,
 window:{addEventListener:()=>{},removeEventListener:()=>{},matchMedia:()=>({matches:false})},location:{search:''},requestAnimationFrame:()=>1,setTimeout:()=>1,setInterval:()=>1,clearTimeout:()=>{},
 localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))},document:{createElement:()=>({width:0,height:0,getContext:()=>c2d,style:{}})}});
const res=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':fs.existsSync(p)&&fs.statSync(p).isFile()?p:p+'/index.ts';
function load(name){const file=res(path.resolve(base,name).replace(/\.ts$/,''));if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id==='react'?{useSyncExternalStore:(_s,get)=>get()}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id));
 cache.set(file,mod.exports);return mod.exports;}
context.__fiStadium2Land=load('lib/town/stadium2Land.ts');/* the live island: the new stadium's land (West Beach at the stadium, the halts) */
const TT=load('lib/town/trainTrack.ts'),TL=load('lib/town/trainLayout.ts'),C=load('lib/town/camViews/core.ts'),I=load('lib/town/camViews/index.ts'),PR=load('lib/town/camViews/props.ts');
const CM=load('lib/town/trainCarModel.ts'),TS=load('lib/town/trainSchedule.ts'),VC=load('lib/town/vendingCatalog.ts');
const W=load('lib/town/world.ts').buildTown(new T.Scene());const L=TL.trainLayout();
const src=f=>fs.readFileSync(path.join(base,f),'utf8');

/* the camera's grids as index.ts armCtx builds them (pinned in F1), + the cars (index.ts fillCars) + the awning when asked */
function mkCtx(o={}){const crowns=[],slabs=[];for(const c of W.canopies)slabs.push({x:c.x,z:c.z,w:c.w,d:c.d,floor:c.height-.35,top:c.height+.3});
 for(const a of W.assets)if(I.CROWN_KINDS.has(a.kind)&&a.visualW&&a.canopyHeight){const r=a.visualW*I.CROWN.reach;crowns.push({x:a.x,z:a.z,w:r,d:r,floor:Math.max(I.CROWN.floor,a.canopyHeight-a.visualW*I.CROWN.drop),top:a.canopyHeight+I.CROWN.top});}
 const gnd=o.ground||(()=>0),fix=!o.before,pc=PR.propCamBoxes(W.obstacles,W.assets,gnd);/* CAM-FIX-6's boxes are in both */
 const vend=fix&&o.vend?PR.vendingCamBoxes(o.vend):[],cams0=I.CAM_BOXES.filter(b=>!b.s2&&(fix||b.name!=='garden-sign')),cb=fix?PR.splitEaves(cams0,W.obstacles):{walls:cams0,roofs:[]},cams=cb.walls;
 const walls=C.boxGrid([...W.walls,...vend,...cams,...pc.walls]),cars=fix?o.cars||[]:[];
 return {walls:{query(x,z,r){const out=walls.query(x,z,r);for(const c of cars)if(Math.abs(c.x-x)<=c.w/2+r&&Math.abs(c.z-z)<=c.d/2+r)out.push(c);return out;}},
  roofs:C.boxGrid([...W.roofObstacles,...cb.roofs,...slabs,...I.S2_OVERHEAD,...pc.roofs,...(o.roofs||[])]),crowns:C.boxGrid(crowns),obs:C.boxGrid([...W.obstacles,...(o.obs||[])]),ground:gnd,floor:()=>o.floorY??0,
  axis:fix&&cars.length?(x,z)=>PR.carAxis(cars,x,z,C.GET_OFF.r):undefined,_cars:cars};}
/* Town's follow + the director (the CAM-FIX-5 rig); desktop 1440x900 or phone portrait */
function rig(ctx,aspect){const cam=new T.PerspectiveCamera(40,aspect,1,500),d=C.createDirector(()=>ctx,{fast:true});let first=true;const tgt=new T.Vector3();
 return {cam,d,frame(dt,p,o={}){d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face??0,vx:p.vx??0,vz:p.vz??0,bits:o.bits??0,reduced:false,phone:aspect<1,lowFar:160,chute:o.chute});d.end(cam);return cam;}};}
const share=(cam,p)=>{cam.updateMatrixWorld();const a=new T.Vector3(p.x,p.y,p.z).project(cam),b=new T.Vector3(p.x,p.y+1.8,p.z).project(cam);
 if(Math.abs(a.x)>1||b.y>1||a.y< -1||a.z>1)return 1;/* cut by an edge = fills it */return Math.abs(b.y-a.y)/2;};
const hit=(c,p,boxes,y)=>boxes.some(B=>{const fl=B.floor??-50,tp=B.top??(p.y+2.4);return C.segEntry(c.x,c.y,c.z,p.x,p.y+y,p.z,{...B,w:Math.max(.01,B.w-.1),d:Math.max(.01,B.d-.1)},0,fl+.05,tp-.05)<1;});
const inside=(c,boxes)=>boxes.some(B=>Math.abs(c.x-B.x)<B.w/2&&Math.abs(c.z-B.z)<B.d/2&&c.y>(B.floor??-50)&&c.y<(B.top??99));
/* settle `n` frames standing at p in Behind you; returns the camera */
function settle(ctx,p,aspect,n=45,o){const a=rig(ctx,aspect);a.frame(1/30,p,o);a.d.setView('behind',true);let cam;for(let i=0;i<n;i++)cam=a.frame(1/30,p,o);return {cam,a};}
/* a train standing at a station: its two cars centred on the stop (car pitch CAR_LENGTH + CAR_GAP), through index.ts fillCars with the
   train system's matrix contract (carMatrixOf: makeBasis(x, y, z axes) + setPosition at the rail top between the bogies) */
function standingCars(st,shift=0,join=false){const s0=st.s+shift+(TS.CAR_LENGTH+TS.CAR_GAP)/2+TS.CAR_LENGTH/2;
 const Tr={states:[{}],carMatrixOf(k,c,out){const sc=s0-c*(TS.CAR_LENGTH+TS.CAR_GAP)-TS.CAR_LENGTH/2,a=TT.trackAt(sc+CM.BOGIE_HALF),b=TT.trackAt(sc-CM.BOGIE_HALF),ya=TT.bedAt(L.profile,sc+CM.BOGIE_HALF)+CM.RAIL_TOP,yb=TT.bedAt(L.profile,sc-CM.BOGIE_HALF)+CM.RAIL_TOP;
  const z=new T.Vector3(a.x-b.x,ya-yb,a.z-b.z).normalize(),y=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(y,z).normalize();y.crossVectors(z,x);out.makeBasis(x,y,z);out.setPosition((a.x+b.x)/2,(ya+yb)/2,(a.z+b.z)/2);return out;}};
 const c=TT.trackAt(st.s);return I.fillCars(Tr,c.x,c.z,[],-1,join);}
const STATIONS=TT.TRAIN_STATIONS.map(s=>{const c=TT.trackAt(s.s),n=TT.leftNormal(c.tx,c.tz),top=TT.bedAt(L.profile,s.s)+TT.STATION_PLATFORM_Y;return {...s,cx:c.x,cz:c.z,tx:c.tx,tz:c.tz,nx:n.x*s.side,nz:n.z*s.side,top};});
const P=(st,u,v)=>({x:st.cx+st.tx*u+st.nx*v,z:st.cz+st.tz*u+st.nz*v});
const SIZES=[['desk',1440/900],['phone',390/844]];

ok('F1 the copied numbers and the grids match their sources (car size, the walls grid wrap, vending + garden board, chute flag)',()=>{
 assert.equal(PR.CAR_CAM.half,CM.HALF_W);assert.ok(Math.abs(PR.CAR_CAM.top-(CM.ROOF_TOP+.1))<1e-9);assert.equal(PR.CAR_CAM.len,TS.CAR_LENGTH);assert.equal(PR.CAR_CAM.gap,TS.CAR_GAP);assert.equal(TS.TRAIN_CARS,2,'fillCars lays 2 cars a train');
 const s=src('lib/town/camViews/index.ts');assert.ok(/ctx=\{walls:(?:withSand\()?withCars\(boxGrid\(\[\.\.\.\(w\.walls\?\?\[\]\)\.filter\(seen\)(?:\/\*[^*]*\*\/)?,\.\.\.vendingCamBoxes\(vend\),\.\.\.cb\.walls,/.test(s)/* Dec 22 2026: .filter(seen) = colliders marked noCam (boards, lamps, pots) are solid for the player only */&&s.includes('const cb=splitEaves(risen(CAM_BOXES.filter(b=>!(b.s2&&s2Land())))')/* risen(): on the raised town with ?shore=1 */&&s.includes('roofs:boxGrid([...(w.roofObstacles??[]).filter(seen),...cb.roofs,'),'walls = island walls + vending + CAM_BOXES houses (+ cars); eaves = roofs');
 assert.ok(/if\(trainNear\)fillCars\(T as never,P\.x,P\.z,CARS,[^;]*roofRide\?\.k\?\?-1,oneOnly\);else CARS\.length=0;/.test(s),'cars only while a train is near (AUDIT20-FIX 5: not the train under the feet; ONE-ARM: the two cars joined with the single arm only)');
 assert.ok(/sign\('COMMUNITY GARDEN',13,1\.1,207,2\.5,5\.5,/.test(src('lib/town/world.ts')),'the garden board is where CAM_BOXES has it');
 const gb=I.CAM_BOXES.find(b=>b.name==='garden-sign');assert.ok(gb&&gb.x===207&&gb.z===5.5&&gb.w>=13&&gb.floor<=1.95&&gb.top>=3.05);
 assert.ok(/fr\.chute=\(F as \{jetActions\?/.test(s)&&/jetActions/.test(src('components/Town.tsx')),'the parachute phase read from __fi2.jetActions');
 assert.ok(!/from '\.\.\/(trainCarModel|trainSchedule|vendingCatalog|trainTrack)'/.test(s+src('lib/town/camViews/core.ts')+src('lib/town/camViews/props.ts')),'no first-load module imported by the views chunk');});

ok('F2 carPieces: every slice inside the real car volume + 0.2 m, the car covered end to end, any heading; carAxis = the car axis',()=>{
 for(const yaw of [0,.3,Math.PI/4,1.2,Math.PI/2,2.5]){const ux=Math.sin(yaw),uz=Math.cos(yaw),out=PR.carPieces(10,1,-5,ux,uz,[])??[];const arr=[];PR.carPieces(10,1,-5,ux,uz,arr);
  for(let t=-6;t<=6;t+=.5)for(const v of [-1.35,0,1.35]){const x=10+ux*t-uz*v,z=-5+uz*t+ux*v;assert.ok(arr.some(b=>Math.abs(x-b.x)<=b.w/2+1e-6&&Math.abs(z-b.z)<=b.d/2+1e-6),'covered '+yaw+' '+t+' '+v);}
  for(const b of arr)for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]]){const x=b.x+sx*b.w/2-10,z=b.z+sz*b.d/2+5,across=Math.abs(-uz*x+ux*z);assert.ok(across<=1.4+.21,'slice corner '+across.toFixed(2));}
  const a=PR.carAxis(arr,10+uz*3,-5-ux*3,8);assert.ok(a&&Math.abs(a.x*ux+a.z*uz)>.999);}});

ok('F2b (Dec 22 2026, single arm) the two cars of a standing train are one closed body: no line across the coupling is free, at every station; without it (camera as it was) there is a window',()=>{
 const hit=(B,x0,z0,x1,z1)=>{for(let i=0;i<=60;i++){const x=x0+(x1-x0)*i/60,z=z0+(z1-z0)*i/60;if(B.some(b=>Math.abs(b.x-x)<b.w/2&&Math.abs(b.z-z)<b.d/2))return true;}return false;};let open0=0;
 for(const st of STATIONS)for(const shift of [0,2.5,-3.1]){const A=standingCars(st,shift),B=standingCars(st,shift,true);assert.equal(B.length,A.length+1,'one piece more');const j=B[B.length-1],l=Math.hypot(j.ux,j.uz),nx=-j.uz/l,nz=j.ux/l;assert(Math.hypot(j.w,j.d)<4.2,'as wide as a car, not longer than the gap: '+j.w.toFixed(1)+' x '+j.d.toFixed(1));
  for(let k=-.3;k<=.3;k+=.05){const x=j.x+j.ux*k,z=j.z+j.uz*k,q=[x+nx*4,z+nz*4,x-nx*4,z-nz*4];assert(hit(B,...q),st.name+': closed');if(!hit(A,...q))open0++;}}
 assert(open0>10,'the window was there: '+open0);});
ok('F2c (Dec 22 2026, single arm) the crowns of the trees on the hills are where they are drawn (72 of them stood up to 50 m too high, and the slim ones began 1.5 m too high: one hid the player at the Summit light)',()=>{
 const S=load('lib/town/summitIsleWorld.ts').SUMMIT_TREE_SITES;let n=0,low=0,wide=0,at='';for(const a of W.assets){if(a.baseY===undefined||!a.visualW||a.kind!=='tree')continue;const t=S.find(t=>Math.abs(t.x-a.x)<.02&&Math.abs(t.z-a.z)<.02);if(!t||!t.rig)continue;
  const b=I.hillCrown(a.kind,a.x,a.z,a.w/a.visualW,a.visualW,a.baseY,a.canopyHeight),c=t.rig.crown,e=b.floor-(c.y-c.ry),q=b.w/2/(c.rx+Math.hypot(c.x-a.x,c.z-a.z));n++;assert(b.floor>a.baseY+.4&&b.top<a.canopyHeight+.5&&b.floor<b.top-1,'between the ground and its top');if(Math.abs(e)>Math.abs(low)){low=e;at=(t.form||'round')+' '+a.x.toFixed(0)+','+a.z.toFixed(0);}wide=Math.max(wide,q,1/q);}
 assert(n>=70,'trees: '+n);assert(Math.abs(low)<1.2,'the leaves begin where the camera thinks: off by '+low.toFixed(2)+' m, '+at);assert(wide<2.1,'as wide: '+wide.toFixed(2));const s=src('lib/town/camViews/index.ts');assert(/hillTrees=oneWanted\(\)/.test(s)&&/if\(hillTrees&&a\.baseY!==undefined\)/.test(s),'only with the single arm');console.log('     '+n+' trees, the leaves begin within '+Math.abs(low).toFixed(2)+' m ('+at+'), width within '+wide.toFixed(2)+' x');});
ok('F3 STATION PLATFORMS with a train standing, all '+STATIONS.length+' stations (Summit Isle reported apart) x 6 spots x 8 headings, desktop + phone: the walker <= 0.35 of the screen height, seen (no car / wall / board between), the lens never inside a car or a box',()=>{
 const rows=[];let worst=0;
 for(const before of process.env.FIX7_BEFORE?[true,false]:[false])for(const [sz,asp] of SIZES){let n=0,big=0,hid=0,ins=0,shs=[];const sum={n:0,big:0,hid:0};
  for(const st of STATIONS){const cars=standingCars(st),ground=()=>st.top,ctx=mkCtx({cars,ground,floorY:st.top,before});const real=[...cars,...PR.propCamBoxes(W.obstacles,W.assets,ground).walls,...PR.propCamBoxes(W.obstacles,W.assets,ground).roofs];
   for(const u of [-7,0,6])for(const v of [2.3,3.3]){const q=P(st,u,v);for(let i=0;i<8;i++){const p={x:q.x,y:st.top,z:q.z,face:Math.atan2(-st.nx,-st.nz)+i*Math.PI/4};/* i 0 = facing the train */
    const {cam}=settle(ctx,p,asp);const c=cam.position,sh=share(cam,p),hd=hit(c,p,real,1)&&hit(c,p,real,1.5);if(st.name==='Summit Isle'){sum.n++;if(sh>.35)sum.big++;if(hd)sum.hid++;}else{n++;shs.push(sh);if(sh>.35)big++;if(hd)hid++;}if(inside(c,cars)||!C.legalAt(c.x,c.y,c.z,ctx,0,st.top,true)){if(st.name==='Summit Isle'&&!inside(c,cars))sum.ins=(sum.ins||0)+1;else ins++;if(process.env.DBG)console.log('    INS',before,sz,st.name,u,v,i,'lens rel',(c.x-p.x).toFixed(2),(c.y-p.y).toFixed(2),(c.z-p.z).toFixed(2),'car',inside(c,cars));}
    if(!before&&(sh>.35||inside(c,cars))&&process.env.DBG)console.log('   ',st.name,u,v,i,'share',sh.toFixed(2),'lens rel',(c.x-p.x).toFixed(1),(c.y-p.y).toFixed(1),(c.z-p.z).toFixed(1));}}}
  shs.sort((a,b)=>a-b);const med=shs[shs.length>>1];{const r=`${before?'before':'after '} ${sz}: share > 0.35 ${big}/${n} (median ${med.toFixed(2)}, max ${shs[shs.length-1].toFixed(2)}), hidden ${hid}, lens in a car / box ${ins}; Summit Isle (its rotated house's axis box covers the platform: no legal spot) share > 0.35 ${sum.big}/${sum.n}, hidden ${sum.hid}, lens in a box ${sum.ins||0} (never in a car)`;rows.push(r);if(process.env.FIX7_BEFORE)console.log('   > '+r);}
  if(!before){worst=Math.max(worst,big);assert.equal(ins,0,sz+' lens inside a car / box');assert.ok(big<=Math.ceil(n*.03),sz+' share > 0.35: '+big+'/'+n);assert.ok(hid<=Math.ceil(n*.03),sz+' hidden '+hid+'/'+n);}}
 for(const r of rows)console.log('     '+r);});

ok('F4 the Kick-about Sands wait (audit 200-0016: the walker 1.0 of the screen, arm 0.21): facing the standing train, back to the shelter: share <= 0.30, steady (no step > 2 cm over 3 s standing), the train\'s side in view',()=>{
 const st=STATIONS.find(s=>s.name==='Kick-about Sands'),cars=standingCars(st),ground=()=>st.top;const p={x:-99.5,y:st.top,z:-201.7,face:Math.atan2(-st.nx,-st.nz)};
 for(const before of process.env.FIX7_BEFORE?[true,false]:[false])for(const [sz,asp] of SIZES){const ctx=mkCtx({cars,ground,floorY:st.top,before}),{cam,a}=settle(ctx,p,asp);const sh=share(cam,p),c0=cam.position.clone();let mx=0,prev=c0.clone();
  for(let i=0;i<90;i++){const c=a.frame(1/30,p).position;mx=Math.max(mx,c.distanceTo(prev));prev=c.clone();}
  cam.updateMatrixWorld();const v0=cars.map(b=>new T.Vector3(b.x,b.top-1.5,b.z).project(cam)),v=v0.find(q=>Math.abs(q.x)<1&&Math.abs(q.y)<1&&q.z<1)||v0[0];if(process.env.DBG){cam.updateMatrixWorld();const nb=cars.reduce((m,b)=>Math.hypot(b.x-p.x,b.z-p.z)<Math.hypot(m.x-p.x,m.z-p.z)?b:m);console.log('    nearest car piece',nb.x.toFixed(1),nb.z.toFixed(1),nb.floor.toFixed(2),nb.top.toFixed(2),'player',p.x,p.z,p.y.toFixed(2),'proj',new T.Vector3(nb.x,nb.top-1.5,nb.z).project(cam).toArray().map(x=>x.toFixed(2)).join(','));}
  console.log(`     ${before?'before':'after '} ${sz}: share ${sh.toFixed(2)}, lens ${c0.distanceTo(new T.Vector3(p.x,p.y+1.6,p.z)).toFixed(1)} m from the head (${(c0.x-p.x).toFixed(1)}, ${(c0.y-p.y).toFixed(1)}, ${(c0.z-p.z).toFixed(1)}), max step ${(mx*100).toFixed(1)} cm, a car in view ${Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1}`);
  if(!before){assert.ok(sh<=.30,sz+' share '+sh.toFixed(2));assert.ok(mx<.02,'steady '+mx);assert.ok(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1,'the train in view');}}});

ok('F5 GET OFF at West Beach (audit 200-0028 / 230-0033: the walker steps off facing away from the track; the lens 6.5 m "behind" = through the standing train): the view turns along the platform, the lens never in / behind a car, the walker seen, 3 s',()=>{
 const st=STATIONS.find(s=>s.name==='West Beach'),cars=standingCars(st),ground=()=>st.top;const p={x:-399.9,y:st.top,z:-55.3,face:Math.atan2(st.nx,st.nz)/* away from the track */};
 for(const before of process.env.FIX7_BEFORE?[true,false]:[false])for(const [sz,asp] of SIZES){const ctx=mkCtx({cars,ground,floorY:st.top,before}),a=rig(ctx,asp);a.frame(1/30,p);a.d.setView('behind',true);
  a.d.claim('train');for(let i=0;i<30;i++)a.frame(1/30,p);a.d.release('train');let bad=0,hidden=0,inCar=0,yawOff=0,cam;
  for(let i=0;i<90;i++){cam=a.frame(1/30,p);if(i<12)continue;const c=cam.position;if(inside(c,cars))inCar++;if(hit(c,p,cars,1)&&hit(c,p,cars,1.5))hidden++;if(share(cam,p)>.35)bad++;}
  const f=new T.Vector3();cam.getWorldDirection(f);yawOff=Math.abs(f.x*st.tx+f.z*st.tz)/Math.hypot(f.x,f.z);
  console.log(`     ${before?'before':'after '} ${sz}: frames with the lens in a car ${inCar}/78, the walker behind a car ${hidden}/78, share > 0.35 ${bad}/78; view along the platform ${yawOff.toFixed(2)} (1 = along)`);
  if(!before){assert.equal(inCar,0);assert.equal(hidden,0);assert.ok(bad===0,'share');assert.ok(yawOff>.9,'faces along the platform '+yawOff.toFixed(2));}}});

ok('F6 a train PASSING the walker on a platform (North): no frame with the lens inside a car, the walker behind a car in <= 2 % of frames (8 headings, the train at 8 m/s)',()=>{
 const st=STATIONS.find(s=>s.name==='North'),ground=()=>st.top,q=P(st,0,2.3);let inCar=0,hidden=0,n=0;
 for(let i=0;i<8;i++){const p={x:q.x,y:st.top,z:q.z,face:Math.atan2(-st.nx,-st.nz)+i*Math.PI/4};const cars=[];const ctx=mkCtx({cars,ground,floorY:st.top}),a=rig(ctx,390/844);a.frame(1/30,p);a.d.setView('behind',true);
  for(let k=0;k<30;k++)a.frame(1/30,p);for(let k=0;k<330;k++){cars.length=0;cars.push(...standingCars(st,-45+k*8/30));const c=a.frame(1/30,p).position;n++;if(inside(c,cars))inCar++;if(hit(c,p,cars,1)&&hit(c,p,cars,1.5))hidden++;}}
 console.log(`     frames ${n}: lens in a car ${inCar}, the walker behind a car ${hidden}`);assert.equal(inCar,0);assert.ok(hidden<=n*.02,'hidden '+hidden);});

/* THE CORNER's shop awning over the alley's south side (comicFacades.ts shop: awning 1.28 m out at the first-floor line, 0.52 drop): drawn
   in the browser's comic dress; in the roofs grid there as a canopy (the LIVE-1 smoke: the crane stopped) */
const AWN={x:-29,z:-66.5+.64,w:9.9,d:1.28,floor:3.3,top:3.95};
ok('F7 the (-31, -66) alley under THE CORNER\'s awning, 3 spots x 8 headings, desktop + phone: the walker <= 0.35, seen, the lens under the awning (never in it)',()=>{
 const rows=[];for(const before of process.env.FIX7_BEFORE?[true,false]:[false])for(const awn of [true,false])for(const [sz,asp] of SIZES){const ctx=mkCtx({roofs:awn?[AWN]:[],before});let big=0,hid=0,ins=0,n=0,mx=0;
  for(const [x,z] of [[-31,-66],[-28,-65.6],[-31,-64]])for(let i=0;i<8;i++){const p={x,y:0,z,face:i*Math.PI/4},{cam}=settle(ctx,p,asp),c=cam.position,sh=share(cam,p);n++;mx=Math.max(mx,sh);if(sh>.35)big++;
   if(hit(c,p,[...W.walls,AWN],1)&&hit(c,p,[...W.walls,AWN],1.5))hid++;if(!C.legalAt(c.x,c.y,c.z,ctx))ins++;if(!before&&sh>.35&&process.env.DBG)console.log('   alley',x,z,i,sh.toFixed(2),(c.x-x).toFixed(1),c.y.toFixed(1),(c.z-z).toFixed(1));}
  {const r=`${before?'before':'after '} ${awn?'awning':'no awning'} ${sz}: share > 0.35 ${big}/${n} (max ${mx.toFixed(2)}), hidden ${hid}, lens in a box ${ins}`;rows.push(r);if(process.env.FIX7_BEFORE)console.log('   > '+r);}
  if(!before){assert.equal(ins,0);assert.ok(big<=1,sz+' share > 0.35 '+big);assert.equal(hid,0);}}
 for(const r of rows)console.log('     '+r);});

ok('F8 the High School roof (135, 17.23): the purple book machine (vendingCatalog \'market\' at (135, 8)) gets its real volume; 8 headings at 4 spots on the roof: the walker seen, share <= 0.35',()=>{
 const m=VC.VENDING_MACHINES.find(v=>v.x===135&&v.z===8);assert.ok(m&&m.y>17,'the roof machine');const s=1.3,hw=VC.VENDING_SIZE.w*s/2,hd=VC.VENDING_SIZE.d*s/2;
 const vend=[{box:{min:{x:m.x-hw,y:m.y,z:m.z-hd},max:{x:m.x+hw,y:m.y+VC.VENDING_SIZE.h*s,z:m.z+hd}}}],real=PR.vendingCamBoxes(vend);
 const roofG=(x,z)=>Math.abs(x-135)<12&&Math.abs(z-13)<10?17.23:0,rows=[];
 for(const before of process.env.FIX7_BEFORE?[true,false]:[false])for(const [sz,asp] of SIZES){const ctx=mkCtx({vend,ground:roofG,floorY:17.23,before});let hid=0,big=0,n=0;
  for(const [x,z] of [[135,13],[134.6,9.3+1.6],[136,11.5],[133,12]])for(let i=0;i<8;i++){const p={x,y:17.23,z,face:i*Math.PI/4},{cam}=settle(ctx,p,asp),c=cam.position;n++;if(hit(c,p,real,1)&&hit(c,p,real,1.5))hid++;if(share(cam,p)>.35){big++;if(process.env.DBG&&!before)console.log('    roof',sz,x,z,i,share(cam,p).toFixed(2),(c.x-x).toFixed(1),(c.y-17.23).toFixed(1),(c.z-z).toFixed(1));}}
  {const r=`${before?'before':'after '} ${sz}: the walker behind the machine ${hid}/${n}, share > 0.35 ${big}/${n}`;rows.push(r);if(process.env.FIX7_BEFORE)console.log('   > '+r);}if(!before){assert.equal(hid,0);assert.ok(big<=1,'share '+big);}}
 for(const r of rows)console.log('     '+r);});

ok('F9 a lamp post between the lens and the walker (the street lamp at (-23, -65.67), 0.38 m): the lens shifts sideways <= 1.2 m and the walker is seen; open ground unchanged',()=>{
 const lamp=W.obstacles.find(o=>Math.abs(o.x+23)<.01&&Math.abs(o.z+65.67)<.01);assert.ok(lamp,'the lamp post obstacle');let before=0,after=0,maxS=0,n=0;
 for(const [d,yaw] of [[3,Math.PI/2],[4,Math.PI/2],[2.5,Math.PI/2+.1],[3.5,Math.PI/2-.08]]){const p={x:lamp.x+Math.sin(yaw)*d,y:0,z:lamp.z+Math.cos(yaw)*d,face:yaw};
  const post=[{x:lamp.x,z:lamp.z,w:lamp.w,d:lamp.d,floor:0,top:3.5}];for(const b of [true,false]){const {cam}=settle(mkCtx({before:b}),p,390/844),c=cam.position;const h=hit(c,p,post,1);if(process.env.DBG)console.log('    lamp',b,d,(c.x-p.x).toFixed(2),(c.y-p.y).toFixed(2),(c.z-p.z).toFixed(2),h);if(b)before+=h?1:0;else{after+=h?1:0;n++;
   const lat=Math.abs((c.x-p.x)*Math.cos(yaw)-(c.z-p.z)*Math.sin(yaw));maxS=Math.max(maxS,lat);}}}
 console.log(`     the chest behind the post: before ${before}/${n}, after ${after}/${n}; sideways shift max ${maxS.toFixed(2)} m`);assert.equal(after,0);assert.ok(maxS<=1.25);
 const {cam}=settle(mkCtx({}),{x:60,y:0,z:-120,face:0},390/844);assert.ok(Math.abs(cam.position.x-60)<.01,'open ground: no shift');});

ok('F10 the COMMUNITY GARDEN board (207, 5.5) (audit 220-0038: the board filled the screen): 8 headings at 5 spots by the gate: the walker seen, share <= 0.35',()=>{
 const gb=I.CAM_BOXES.find(b=>b.name==='garden-sign');let rows=[];
 for(const before of process.env.FIX7_BEFORE?[true,false]:[false]){let hid=0,big=0,n=0;for(const [x,z] of [[206.4,.3],[207,4],[204.8,2.5],[208.4,2.3],[207,7.5]])for(let i=0;i<8;i++){const p={x,y:0,z,face:i*Math.PI/4},{cam}=settle(mkCtx({before}),p,1440/900),c=cam.position;n++;if(hit(c,p,[gb],1)&&hit(c,p,[gb],1.5)||inside(c,[gb]))hid++;if(share(cam,p)>.35)big++;}
  {const r=`${before?'before':'after '}: the walker behind the board ${hid}/${n}, share > 0.35 ${big}/${n}`;rows.push(r);if(process.env.FIX7_BEFORE)console.log('   > '+r);}if(!before){assert.equal(hid,0);assert.ok(big<=2,'share '+big);}}
 for(const r of rows)console.log('     '+r);});

ok('F11 PARACHUTE (audit 250-*: the canopy above the top edge, sea + sky): Behind you under the canopy frames the canopy top (parachute.ts dome to 6.4 m) AND the walker, looking down (the ground below in the lower half); eased in, back after',()=>{
 for(const [sz,asp] of SIZES){const p={x:0,y:120,z:-600,face:0,vz:2},a=rig(mkCtx({}),asp);a.frame(1/30,p,{bits:1});a.d.setView('behind',true);let cam,mx=0,prev=null;
  for(let i=0;i<30;i++)cam=a.frame(1/30,p,{bits:1});const top0=new T.Vector3(p.x,p.y+6.4,p.z).project(cam).y;
  for(let i=0;i<150;i++){cam=a.frame(1/30,p,{bits:1,chute:true});const c=cam.position.clone();if(prev)mx=Math.max(mx,c.distanceTo(prev));prev=c;}
  cam.updateMatrixWorld();const top=new T.Vector3(p.x,p.y+6.4,p.z).project(cam),me=new T.Vector3(p.x,p.y+.9,p.z).project(cam),f=new T.Vector3();cam.getWorldDirection(f);const pitch=Math.asin(f.y)*180/Math.PI;
  console.log(`     ${sz}: canopy top on screen y ${top0.toFixed(2)} (jetpack pose) -> ${top.y.toFixed(2)} (1 = top edge), walker ${me.y.toFixed(2)}, pitch ${pitch.toFixed(0)} deg, max step ${mx.toFixed(2)} m/frame`);
  assert.ok(top.y<.95&&top.y>-1,'canopy in frame');assert.ok(me.y>-.9&&me.y<.9,'walker in frame');assert.ok(pitch< -12,'looking down at the ground');assert.ok(mx<.6,'eased');}});

console.log(failed?`\n${failed} FAILED`:'\nall camviews-fix7 checks passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
