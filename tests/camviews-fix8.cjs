#!/usr/bin/env node
// camviews-fix8 (CAM-FIX-8, Dec 18 2026; AUDIT-R2 top item 3 + part 6): Behind you with the BACK TO A WALL. The audit's 21 wall / alley /
// station / umbrella places x 8 headings + 20 random back-to-wall spots on town facades (seeded), desktop 1440x900 + phone 390x844, against
// the island the game BUILDS (world.ts buildTown, the new stadium's land on). Checks: the walker's share of the screen height 0.12..0.35
// (phone <= 0.40), the lens never inside a wall box, no pumping (arm change < 0.5 m/s) over a 5 s stand + a 5 s walk along + away.
// Run: node tests/camviews-fix8.cjs   (FIX8_LIST=1 prints every place / heading)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,6).join('\n  '));}};
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const cache=new Map(),gradient={addColorStop(){}},store=new Map();
const c2d=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{})});
/* a seeded Math.random inside the island build (decor placement): the same island + the same random spots on every run */
const SM=Object.create(Math);{let r=8;SM.random=()=>(r=(r*16807)%2147483647)/2147483647;}
const context=vm.createContext({console,Math:SM,Set,Map,performance,Date,Float32Array,Float64Array,Uint8Array,Uint8ClampedArray,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,URLSearchParams,TextDecoder,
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
/* FIX8_BEFORE=rel2 | fix7: the director of the LIVE release (rel-2 41251f8db) or of CAM-FIX-7 (2d9329fed) (core.ts is standalone) for the before numbers; the checks then report only */
const BEFORE={rel2:'41251f8db',fix7:'2d9329fed'}[process.env.FIX8_BEFORE||''];
const CD=BEFORE?(()=>{const f=path.join(require('node:os').tmpdir(),'camfix8-'+BEFORE+'-core.ts');fs.writeFileSync(f,require('node:child_process').execSync('git show '+BEFORE+':lib/town/camViews/core.ts',{cwd:base}));return load(f);})():C;
function rig(ctx,aspect){const cam=new T.PerspectiveCamera(40,aspect,1,500),d=CD.createDirector(()=>ctx,{fast:true});let first=true;const tgt=new T.Vector3();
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
function standingCars(st,shift=0){const s0=st.s+shift+(TS.CAR_LENGTH+TS.CAR_GAP)/2+TS.CAR_LENGTH/2;
 const Tr={states:[{}],carMatrixOf(k,c,out){const sc=s0-c*(TS.CAR_LENGTH+TS.CAR_GAP)-TS.CAR_LENGTH/2,a=TT.trackAt(sc+CM.BOGIE_HALF),b=TT.trackAt(sc-CM.BOGIE_HALF),ya=TT.bedAt(L.profile,sc+CM.BOGIE_HALF)+CM.RAIL_TOP,yb=TT.bedAt(L.profile,sc-CM.BOGIE_HALF)+CM.RAIL_TOP;
  const z=new T.Vector3(a.x-b.x,ya-yb,a.z-b.z).normalize(),y=new T.Vector3(0,1,0),x=new T.Vector3().crossVectors(y,z).normalize();y.crossVectors(z,x);out.makeBasis(x,y,z);out.setPosition((a.x+b.x)/2,(ya+yb)/2,(a.z+b.z)/2);return out;}};
 const c=TT.trackAt(st.s);return I.fillCars(Tr,c.x,c.z,[]);}
const STATIONS=TT.TRAIN_STATIONS.map(s=>{const c=TT.trackAt(s.s),n=TT.leftNormal(c.tx,c.tz),top=TT.bedAt(L.profile,s.s)+TT.STATION_PLATFORM_Y;return {...s,cx:c.x,cz:c.z,tx:c.tx,tz:c.tz,nx:n.x*s.side,nz:n.z*s.side,top};});
const P=(st,u,v)=>({x:st.cx+st.tx*u+st.nx*v,z:st.cz+st.tz*u+st.nz*v});
const SIZES=[['desk',1440/900],['phone',390/844]];

/* ---- CAM-FIX-8 places ---- */
const AWN={x:-29,z:-66.5+.64,w:9.9,d:1.28,floor:3.3,top:3.95};/* THE CORNER's comic awning (as camviews-fix7 F7) */
const roofG=(x,z)=>Math.abs(x-135)<12&&Math.abs(z-13)<10?17.23:0;
/* the audit's places (auditr2/cmd/walllib.js W + the Kick-about Sands wait), [name, x, z, ground, extra] */
const near=(x,z)=>STATIONS.reduce((m,s)=>{const d=Math.hypot(s.cx-x,s.cz-z);return d<m.d?{d,s}:m;},{d:1e9,s:null});
const PLACES=[['school-front',98.2,2.8],['museum-wing',153.6,180],['museum-coin',155,188],['wall-garden-house',116,-144],['wall-nursery',116,-105],['wall-library',218,-123],['wall-beach',-22,108],['wall-stadium-E',-183,-110],
 ['alley-awning',-31,-66,0,{roofs:[AWN]}],['alley-school',98,12],['alley-cay-hostel',566,-117],['alley-rua',26,-129],['stairs-stadium-main',-196,-53.5],['stairs-garage',5.9,52],
 ['halt-lily',-121,117.7,'st'],['halt-stn4',160.5,220.6,'st'],['halt-west',-400.6,-52.8,'st'],['umbrella-1',599,-252],['umbrella-2',-13,-228],['umbrella-3',662,-75],['roof-school',135,13,'roof'],['halt-sands-train',-99.5,-201.7,'train']];
/* obstacles carry no height: a ground-level prop (2.4 m) unless a walls box has the same footprint (its top) */
const solidBoxes=[...W.walls,...W.obstacles.map(o=>{const w=W.walls.find(b=>Math.abs(b.x-o.x)<.05&&Math.abs(b.z-o.z)<.05&&Math.abs(b.w-o.w)<.05);return {...o,floor:o.floor??-1,top:o.top??(w?w.top:2.4)};})];
const blockedAt=(x,y,z,r=.42)=>solidBoxes.some(B=>{const fl=B.floor??-50,tp=B.top??(y+2.4);return tp>y+.3&&fl<y+1.6&&Math.abs(x-B.x)<B.w/2+r&&Math.abs(z-B.z)<B.d/2+r;});
/* the game pushes the walker out of solids: the nearest free spot (spiral) */
function standAt(x,z,y){if(!blockedAt(x,y,z))return {x,z};for(let r=.1;r<6;r+=.1)for(let a=0;a<16;a++){const X=x+Math.sin(a*Math.PI/8)*r,Z=z+Math.cos(a*Math.PI/8)*r;if(!blockedAt(X,y,Z))return {x:X,z:Z};}return {x,z};}
/* the nearest wall direction (the back of a back-to-wall stand) */
function wallDir(x,y,z){let best=1e9,dir=0;for(let a=0;a<32;a++){const h=a*Math.PI/16,sx=Math.sin(h),sz=Math.cos(h);for(let t=.1;t<6;t+=.1)if(blockedAt(x+sx*t,y,z+sz*t,.05)){if(t<best){best=t;dir=h;}break;}}return {dir,d:best};}
function placeCtx(pl){const [n,x,z,kind,extra]=pl;let y=0,ground=()=>0,o={...(extra||{})};
 if(kind==='st'||kind==='train'){const s=near(x,z).s;y=s.top;ground=()=>s.top;o.floorY=s.top;if(kind==='train')o.cars=standingCars(s);}
 if(kind==='roof'){y=17.23;ground=roofG;o.floorY=17.23;}
 o.ground=ground;return {ctx:mkCtx(o),y,o};}
/* seeded random back-to-wall spots on town facades (walls grid boxes >= 4 m long, >= 3 m tall) */
function randomSpots(n,seed=8){let s=seed;const rnd=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;const out=[];const big=W.walls.filter(b=>(b.top??0)>=3&&(b.floor??0)<.5&&Math.max(b.w,b.d)>=4&&Math.min(b.w,b.d)>=1/* a facade, not a see-through fence */&&Math.abs(b.x)<700&&Math.abs(b.z)<400);
 for(let k=0;k<4000&&out.length<n;k++){const b=big[Math.floor(rnd()*big.length)],f=Math.floor(rnd()*4),u=rnd()-.5;let x,z,face;
  if(f<2){const sg=f?1:-1;x=b.x+sg*(b.w/2+.45);z=b.z+u*(b.d-1);face=Math.atan2(sg,0);}else{const sg=f===3?1:-1;z=b.z+sg*(b.d/2+.45);x=b.x+u*(b.w-1);face=Math.atan2(0,sg);}
  if(blockedAt(x,0,z,.4))continue;/* room in front to walk 2 m */if(blockedAt(x+Math.sin(face)*2,0,z+Math.cos(face)*2,.4))continue;if(out.some(p=>Math.hypot(p[1]-x,p[2]-z)<15))continue;
  out.push(['rnd'+out.length+'@'+x.toFixed(1)+','+z.toFixed(1),x,z,0,null,face]);}return out;}
/* pumping = the arm going in and out: direction reversals of >= `h` m (a walk away from a wall grows the arm once: no reversal) */
function reversals(a,h=.5){let n=0,dir=0,hi=a[0],lo=a[0];for(const v of a){if(dir===0){hi=Math.max(hi,v);lo=Math.min(lo,v);if(v>lo+h){dir=1;hi=v;}else if(v<hi-h){dir=-1;lo=v;}}else if(dir>0){if(v>hi)hi=v;else if(v<hi-h){n++;dir=-1;lo=v;}}else{if(v<lo)lo=v;else if(v>lo+h){n++;dir=1;hi=v;}}}return n;}
const rate1s=a=>{let m=0;for(let i=30;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-a[i-30]));return m;};
const armOf=(cam,p)=>Math.hypot(cam.position.x-p.x,cam.position.y-(p.y+1.6),cam.position.z-p.z);
/* one place x heading x size: settle 1.5 s, then 5 s standing (share each 0.5 s, pumping), the lens legal + the walker seen */
function standRun(ctx,p,asp,o){const a=rig(ctx,asp);a.frame(1/30,p,o);a.d.setView('behind',true);let cam,mxS=0,mnS=9,ins=0,hid=0,pump=0;const arms=[];
 for(let i=0;i<45+150;i++){cam=a.frame(1/30,p,o);if(i<45)continue;arms.push(armOf(cam,p));if(i%15===0){const s=share(cam,p);mxS=Math.max(mxS,s);mnS=Math.min(mnS,s);const c=cam.position;
  if(!C.legalAt(c.x,c.y,c.z,ctx,0,p.y,true))ins++;const all=[...W.walls.filter(b=>!C.seeThrough(b)),...(o?.roofs||[]),...(ctx._cars||[])];if(hit(c,p,all,1)&&hit(c,p,all,1.6)){hid++;if(process.env.DBG&&i===45)console.log('   HID by',all.filter(B=>hit(c,p,[B],1)||hit(c,p,[B],1.6)).map(B=>(B.name||'')+'@'+B.x.toFixed(1)+','+B.z.toFixed(1)+' '+B.w.toFixed(1)+'x'+B.d.toFixed(1)+' '+B.floor+'..'+B.top).join(' | '),'lens',c.x.toFixed(1),c.y.toFixed(1),c.z.toFixed(1));}}}
 for(let i=30;i<arms.length;i++)pump=Math.max(pump,Math.abs(arms[i]-arms[i-30]));let tv=0;for(let i=1;i<arms.length;i++)tv+=Math.abs(arms[i]-arms[i-1]);
 return {mxS,mnS,ins,hid,pump,tv,dbg:a.d.debug(),cam};}
/* walk 5 s at 4 m/s along heading `face` (the walker stops at solids), from a settled stand facing it */
function walkRun(ctx,p0,face,asp,o){const p={...p0,face},a=rig(ctx,asp);a.frame(1/30,p,o);a.d.setView('behind',true);for(let i=0;i<60;i++)a.frame(1/30,p,o);let mxS=0,mnS=9,ins=0,pump=0;const arms=[];
 const vx=Math.sin(face)*4,vz=Math.cos(face)*4;for(let i=0;i<150;i++){const nx=p.x+vx/30,nz=p.z+vz/30;let mv=!blockedAt(nx,p.y,nz,.4)&&!(ctx._cars||[]).some(B=>Math.abs(nx-B.x)<B.w/2+.4&&Math.abs(nz-B.z)<B.d/2+.4);if(mv){p.x=nx;p.z=nz;}const cam=a.frame(1/30,{...p,vx:mv?vx:0,vz:mv?vz:0},o);
  arms.push(armOf(cam,p));if(i%10===0&&i>=15){const s=share(cam,p);mxS=Math.max(mxS,s);mnS=Math.min(mnS,s);const c=cam.position;if(!C.legalAt(c.x,c.y,c.z,ctx,0,p.y,true))ins++;}}
 pump=reversals(arms);if(process.env.FIX8_ARMS)console.log('arms',arms.filter((_,i)=>i%5===0).map(v=>v.toFixed(2)).join(' '));return {mxS,mnS,ins,pump,rate:rate1s(arms.slice(15))};}
function survey(list,heads=8){const rows=[];for(const pl of list){const {ctx,y,o}=placeCtx(pl),q=standAt(pl[1],pl[2],y),wd=wallDir(q.x,y,q.z);
  for(const [sz,asp] of SIZES){const per=[];for(let i=0;i<heads;i++){const face=pl[5]!=null?pl[5]+(heads===1?0:(i-(heads>>1))*Math.PI/4/2):wd.dir+Math.PI+i*Math.PI/4;/* i 0 = back to the nearest wall */
   const p={x:q.x,y,z:q.z,face},r=standRun(ctx,p,asp,o);per.push({i,face,...r});}
   const walks=[];if(process.env.FIX8_WALK!=='0'){const bk=wd.d<9?wd.dir:(pl[5]!=null?pl[5]+Math.PI:0);for(const [nm,fc] of [['along+',bk+Math.PI/2],['along-',bk-Math.PI/2],['away',bk+Math.PI]])walks.push({nm,...walkRun(ctx,{x:q.x,y,z:q.z},fc,asp,o)});}
   rows.push({n:pl[0],sz,x:q.x,z:q.z,wall:wd.d,per,walks});}}return rows;}
if(process.env.FIX8_SURVEY){const rows=survey(process.env.FIX8_RND?randomSpots(20):process.env.FIX8_ONLY?PLACES.filter(p=>process.env.FIX8_ONLY.split(',').includes(p[0])):PLACES,process.env.FIX8_RND?3:8);for(const r of rows){const w=r.per.reduce((m,q)=>q.mxS>m.mxS?q:m);const bad=r.per.filter(q=>q.mxS>(r.sz==='phone'?.4:.35)||q.mnS<.12||q.ins||q.hid||q.pump>.5);
  const wb=r.walks.filter(q=>q.mxS>(r.sz==='phone'?.4:.35)||q.mnS<.12||q.ins||q.pump>0);
  const nb=bad.length+wb.length;if(!nb&&!process.env.FIX8_LIST)continue;console.log(r.n.padEnd(20),r.sz.padEnd(5),'walk bad',wb.length+'/'+r.walks.length,wb.map(q=>`${q.nm}:${q.mxS.toFixed(2)}/${q.mnS.toFixed(2)}${q.ins?' IN'+q.ins:''} R${q.pump} r${q.rate.toFixed(1)}`).join(' '),'wall',r.wall.toFixed(1),'worst',w.mxS.toFixed(2),'h'+w.i,'bad',bad.length+'/8',bad.map(q=>`h${q.i}:${q.mxS.toFixed(2)}/${q.mnS.toFixed(2)}${q.ins?' IN':''}${q.hid?' HID':''}${q.pump>.5?' P'+q.pump.toFixed(1):''} c${q.dbg.crane}s${q.dbg.slide}`).join(' '));}
 process.exit(0);}
if(process.env.FIX8_GEO){const [x,z,y]=process.env.FIX8_GEO.split(',').map(Number);const R=+(process.env.FIX8_R||4),show=(n,a)=>{for(const B of a)if(Math.abs(B.x-x)<B.w/2+R&&Math.abs(B.z-z)<B.d/2+R)console.log(n,(B.name||''),'x',(B.x-B.w/2).toFixed(2),(B.x+B.w/2).toFixed(2),'z',(B.z-B.d/2).toFixed(2),(B.z+B.d/2).toFixed(2),'fl',B.floor,'top',B.top);};
 show('wall',W.walls);show('obs',W.obstacles);show('roof',W.roofObstacles);show('cam',I.CAM_BOXES);const {ctx}=placeCtx(['g',x,z,0]);for(const [n,g] of [['Gwall',ctx.walls],['Groof',ctx.roofs],['Gcrown',ctx.crowns],['Gobs',ctx.obs]])show(n,g.query(x,z,R+2));console.log('stand',standAt(x,z,y||0),'wallDir',wallDir(x,y||0,z));process.exit(0);}
if(process.env.FIX8_ALLEY){const wall={x:-5.3,z:0,w:10,d:200,floor:0,top:9};const ctx={walls:C.boxGrid([wall,{x:6.7,z:0,w:10,d:200,floor:0,top:9}]),ground:()=>0};const a=rig(ctx,390/844),dir=.15,p={x:.7,y:0,z:-40,face:dir};a.frame(1/30,p);a.d.setView('behind',true);a.frame(1/30,p);
 for(let i=0;i<150;i++){p.x+=Math.sin(dir)*3.6/30;p.z+=Math.cos(dir)*3.6/30;const cam=a.frame(1/30,{...p,vx:Math.sin(dir)*3.6,vz:Math.cos(dir)*3.6});if(i%6===0){const d=a.d.debug(),c=cam.position;console.log(i,'p',p.x.toFixed(2),'arm',armOf(cam,p).toFixed(2),'sh',share(cam,p).toFixed(2),'rel',(c.x-p.x).toFixed(2),(c.y-p.y).toFixed(2),(c.z-p.z).toFixed(2),'c',d.crane,'d',d.dolly,'fov',cam.fov.toFixed(0),d.hit);}}process.exit(0);}
if(process.env.FIX8_ROOF){const inM=(x,z)=>x>139&&x<183&&(z>176.5&&z<185.5||x<153&&z>173&&z<199);const g=(x,z)=>inM(x,z)?5.23:0;const ctx=mkCtx({ground:g,floorY:5.23});
 for(const before of [0,1]){}for(const [sz,asp] of SIZES)for(let i=0;i<4;i++){const p={x:153.6,y:5.23,z:180,face:i*Math.PI/2},r=standRun(ctx,p,asp,{});const c=r.cam.position;console.log(sz,'f',(i*Math.PI/2).toFixed(2),'share',r.mxS.toFixed(2),r.mnS.toFixed(2),'ins',r.ins,'rel',(c.x-p.x).toFixed(1),(c.y-p.y).toFixed(1),(c.z-p.z).toFixed(1),JSON.stringify([r.dbg.crane,r.dbg.dolly,r.dbg.slide,r.dbg.hit,r.dbg.arm,r.dbg.shoulder,r.dbg.lift]));}process.exit(0);}
if(process.env.FIX8_TRACE){/* name,mode(h<i>|along+|along-|away),size */const [nm,md,sz]=process.env.FIX8_TRACE.split(':');const pl=[...PLACES,...randomSpots(20)].find(p=>p[0].startsWith(nm));const {ctx,y,o}=placeCtx(pl),q=process.env.FIX8_RAW?{x:pl[1],z:pl[2]}:standAt(pl[1],pl[2],y),wd=wallDir(q.x,y,q.z);
 const asp=sz==='phone'?390/844:1440/900,bk=wd.d<9?wd.dir:(pl[5]!=null?pl[5]+Math.PI:0);const walk=!md.startsWith('h'),face=walk?bk+({'along+':Math.PI/2,'along-':-Math.PI/2,away:Math.PI})[md]:pl[5]!=null?pl[5]+(+md.slice(1)-1)*Math.PI/8:wd.dir+Math.PI+(+md.slice(1))*Math.PI/4;
 const p={x:q.x,y,z:q.z,face},a=rig(ctx,asp);a.frame(1/30,p,o);a.d.setView('behind',true);const vx=walk?Math.sin(face)*4:0,vz=walk?Math.cos(face)*4:0;
 for(let i=0;i<(walk?30:0)+195;i++){let mv=false;if(walk&&i>=30){const nx=p.x+vx/30,nz=p.z+vz/30;mv=!blockedAt(nx,p.y,nz,.4);if(mv){p.x=nx;p.z=nz;}}const cam=a.frame(1/30,{...p,vx:mv?vx:0,vz:mv?vz:0},o);
  if(i%3===0){const d=a.d.debug(),c=cam.position;console.log(String(i).padStart(3),'p',p.x.toFixed(1),p.z.toFixed(1),'arm',armOf(cam,p).toFixed(2),'sh',share(cam,p).toFixed(2),'rel',(c.x-p.x).toFixed(1),(c.y-p.y).toFixed(1),(c.z-p.z).toFixed(1),'fov',cam.fov.toFixed(0),'c',d.crane,'s',d.slide,'d',d.dolly,'sh',d.shift,'lift',d.lift,d.hit);}}process.exit(0);}

const CAP={desk:.35,phone:.40},MIN=.12;
const badStand=(q,sz)=>q.mxS>CAP[sz]||q.mnS<MIN||q.ins>0||q.hid>0||q.pump>=.5;
const badWalk=(q,sz,one=0)=>q.mxS>CAP[sz]||q.mnS<MIN||q.ins>0||q.pump>one;/* G3 allows ONE in-and-out (a tree crown sweeping through the arm as the walker passes); pumping = in-out-in */
const fmt=q=>`${q.mxS.toFixed(2)}${q.mnS<MIN?' small '+q.mnS.toFixed(2):''}${q.ins?' IN':''}${q.hid?' HID':''}${q.pump>=.5?' pump '+q.pump.toFixed(2):''}`;
let G1rows=null;
ok('G1 the audit\'s 21 wall / alley / station / umbrella / roof places (+ the museum coin spot) x 8 headings (h0 = back to the nearest wall), desktop + phone: the walker '+MIN+'..'+CAP.desk+' of the screen height (phone <= '+CAP.phone+'), the lens never in a box, the walker seen, standing 5 s: the arm moves < 0.5 m in any second',()=>{
 G1rows=survey(PLACES);const table={};let bad=[];
 for(const r of G1rows){const w=r.per.reduce((m,q)=>q.mxS>m.mxS?q:m);(table[r.n]=table[r.n]||{})[r.sz]=w.mxS.toFixed(2)+'@h'+w.i;for(const q of r.per)if(badStand(q,r.sz))bad.push(`${r.n} ${r.sz} h${q.i}: ${fmt(q)}`);}
 for(const [n,t] of Object.entries(table))console.log(`     ${n.padEnd(20)} worst share desk ${t.desk}  phone ${t.phone}`);
 if(bad.length)console.log('     BAD '+bad.length+'/'+(G1rows.length*8)+':\n       '+bad.join('\n       '));if(!BEFORE)assert.equal(bad.length,0);});
ok('G2 the same places, 5 s walks ALONG the wall (both ways) and AWAY from it, desktop + phone: share bounds, the lens never in a box, no pumping (no in-and-out of the arm by >= 0.5 m)',()=>{
 const bad=[];for(const r of G1rows)for(const q of r.walks)if(badWalk(q,r.sz))bad.push(`${r.n} ${r.sz} ${q.nm}: ${fmt(q)} reversals ${q.pump} max ${q.rate.toFixed(2)} m/s`);
 console.log(`     walks ${G1rows.length*3}, bad ${bad.length}`+(bad.length?':\n       '+bad.join('\n       '):''));if(!BEFORE)assert.equal(bad.length,0);});
ok('G3 20 seeded random back-to-wall spots on town facades (walls boxes >= 4 m long, >= 1 m thick, >= 3 m tall) x 3 headings (back square, +-22 deg) + the 3 walks, desktop + phone: the same bounds (a walk may dip ONCE: no in-out-in)',()=>{
 const rows=survey(randomSpots(20),3),bad=[],singles=[];let n=0;for(const r of rows){for(const q of r.per){n++;if(badStand(q,r.sz))bad.push(`${r.n} ${r.sz} h${q.i}: ${fmt(q)}`);}for(const q of r.walks){n++;if(q.pump===1)singles.push(r.n+' '+r.sz+' '+q.nm);if(badWalk(q,r.sz,1))bad.push(`${r.n} ${r.sz} ${q.nm}: ${fmt(q)} reversals ${q.pump}`);}}
 const mx=Math.max(...rows.flatMap(r=>r.per.map(q=>q.mxS)));console.log(`     spots ${rows.length/2}, runs ${n}, worst standing share ${mx.toFixed(2)}, single dips (one in-out >= 0.5 m) ${singles.length}${singles.length?' ('+singles.join(', ')+')':''}, bad ${bad.length}`+(bad.length?':\n       '+bad.join('\n       '):''));if(!BEFORE)assert.equal(bad.length,0);});
ok('G4 the audit\'s museum BLANK (153.6, 180, inside the HISTORY MUSEUM footprint: the test teleport stands the walker ON its roof at 5.23 m; facing east the West Wing\'s height-less obstacle is taken as a 2.4 m wall over that roof right behind: arm 0.03 m, lens 0.2 m off the head = white): on the roof and (a respawn) at ground level inside the block, 8 headings: the lens never inside a box, the walker 0.12..0.35 on the roof',()=>{
 const inM=(x,z)=>x>139&&x<183&&(z>176.5&&z<185.5||x<153&&z>173&&z<199),roof=mkCtx({ground:(x,z)=>inM(x,z)?5.23:0,floorY:5.23}),gnd=mkCtx({});let ins=0,big=0,n=0,mx=0;
 for(const [sz,asp] of SIZES)for(let i=0;i<8;i++){const r=standRun(roof,{x:153.6,y:5.23,z:180,face:i*Math.PI/4},asp,{});ins+=r.ins;n++;mx=Math.max(mx,r.mxS);if(r.mxS>CAP[sz]||r.mnS<MIN)big++;const g=standRun(gnd,{x:153.6,y:0,z:180,face:i*Math.PI/4},asp);ins+=g.ins;}
 console.log(`     on the roof: share worst ${mx.toFixed(2)}, out of bounds ${big}/${n}; lens-inside samples (roof + ground) ${ins} / ${n*2*11}`);if(!BEFORE){assert.equal(ins,0);assert.equal(big,0);}});
ok('G5 the ladder: back square to a facade with room in front = the DOLLY (3/4 front-side view, no crane); under the station 4 eaves (a 4.3 m arm) = the WIDE lens (fov over the base, <= WIDE.max), the crane off',()=>{if(BEFORE)return;
 const r=standRun(mkCtx({}),{x:116,y:0,z:-144,face:wallDir(116,0,-144).dir+Math.PI},1440/900);assert.ok(r.dbg.dolly>.9&&r.dbg.crane===0,'library/garden: dolly '+JSON.stringify([r.dbg.dolly,r.dbg.crane]));
 const pl=PLACES.find(p=>p[0]==='halt-stn4'),{ctx,y}=placeCtx(pl),q=standAt(pl[1],pl[2],y),e=standRun(ctx,{x:q.x,y,z:q.z,face:wallDir(q.x,y,q.z).dir+Math.PI+2*Math.PI/4},1440/900);
 console.log(`     garden house: dolly ${r.dbg.dolly}, crane ${r.dbg.crane}; station 4 eaves: fov ${e.cam.fov.toFixed(1)} (base ${C.BEHIND.fov}), share ${e.mxS.toFixed(2)}, crane ${e.dbg.crane}`);
 assert.ok(e.cam.fov>C.BEHIND.fov+.5&&e.cam.fov<=C.WIDE.max+1e-6&&e.dbg.crane===0&&e.mxS<=CAP.desk);});
console.log(failed?`\n${failed} FAILED`:'\nall camviews-fix8 checks passed');process.exit(failed?1:0);
/*END*/
})().catch(e=>{console.error(e);process.exit(1);});
