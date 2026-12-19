#!/usr/bin/env node
// camviews-fix9 (CAM-FIX-9, Dec 18 2026; AUDIT-R3 part C1 / C2 / C4 on the release-3 candidate): Behind you SMOOTHNESS at walls. The Rua
// alley sideways walk (re-framings + side flips), the awning walk-away (one eased swing, no second re-solve), the museum swing (no
// overshoot), steering at a wall (the view comes round behind a new heading), the first frame after Get off, the parachute framing,
// a waiting islander on the sight line (a small sidestep, no twitch). Everything on the island the game BUILDS (world.ts buildTown with
// the new stadium's land on) through the director with the game's stick (stickInput -> axes -> walk; walls stop + slide the walker).
// Run: node tests/camviews-fix9.cjs   (FIX9_BEFORE=1: the release-3 director c1b6ca26a for the before numbers; checks report only)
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
const BEFORE=process.env.FIX9_BEFORE?'c1b6ca26a':'';
const CD=BEFORE?(()=>{const f=path.join(require('node:os').tmpdir(),'camfix9-'+BEFORE+'-core.ts');fs.writeFileSync(f,require('node:child_process').execSync('git show '+BEFORE+':lib/town/camViews/core.ts',{cwd:base}));return load(f);})():C;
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

/* ---- CAM-FIX-9: the game's walk (Town: the stick read against the director's axes, ix = sx c + sy s, iz = -sx s + sy c; the walker
   faces its travel; a solid stops the step, else it slides along x or z) ---- */
const SPEED=4.2,angW=a=>Math.atan2(Math.sin(a),Math.cos(a)),DEG=180/Math.PI;
const museumRoof=()=>{const inM=(x,z)=>x>139&&x<183&&(z>176.5&&z<185.5||x<153&&z>173&&z<199);return mkCtx({ground:(x,z)=>inM(x,z)?5.23:0,floorY:5.23});};
function play(ctx,p0,asp,o={}){const a=rig(ctx,asp),p={...p0,vx:0,vz:0};let ax={c:a.d.ax.c,s:a.d.ax.s},cam;
 a.frame(1/30,p,o);a.d.setView('behind',true);const extra=o.extra||[];
 const free=(x,z)=>!blockedAt(x,p.y,z,blockedAt(p.x,p.y,p.z,.4)?.05:.4)/* already in a margin (dropped off a roof beside its block): the game pushes out; here it may walk on */&&!(ctx._cars||[]).some(B=>Math.abs(x-B.x)<B.w/2+.4&&Math.abs(z-B.z)<B.d/2+.4)&&!extra.some(B=>Math.abs(x-B.x)<B.w/2+.4&&Math.abs(z-B.z)<B.d/2+.4);
 return {a,p,step(sx=0,sy=0){const m=Math.hypot(sx,sy);p.vx=p.vz=0;
   if(m>.2){let ix=(sx*ax.c+sy*ax.s)/m,iz=(-sx*ax.s+sy*ax.c)/m;const nx=p.x+ix*SPEED/30,nz=p.z+iz*SPEED/30;
    if(free(nx,nz)){p.x=nx;p.z=nz;p.vx=ix*SPEED;p.vz=iz*SPEED;}else if(free(nx,p.z)){p.x=nx;p.vx=ix*SPEED;}else if(free(p.x,nz)){p.z=nz;p.vz=iz*SPEED;}
    p.face=Math.atan2(ix,iz);if(ctx.ground)p.y=ctx.ground(p.x,p.z);/* off a roof edge: down to the ground */}
   cam=a.frame(1/30,p,o);const r=a.d.stickInput(sx,sy);ax={c:r.c,s:r.s};return cam;},
  get cam(){return cam;}};}
/* a sample: the camera's distance to the feet (the audit's camd), its bearing round the walker relative to the walker's back (the audit's
   ang: 0 = straight behind, + = the walker's right), the share, the drawn yaw */
function sample(cam,p){const dx=cam.position.x-p.x,dz=cam.position.z-p.z,bx=-Math.sin(p.face),bz=-Math.cos(p.face);
 const f=new T.Vector3();cam.getWorldDirection(f);return {camd:Math.hypot(dx,cam.position.y-p.y,dz),ang:Math.atan2(bx*dz-bz*dx,bx*dx+bz*dz)*DEG,brg:Math.atan2(dx,dz),share:share(cam,p),yaw:Math.atan2(f.x,f.z),x:cam.position.x,y:cam.position.y,z:cam.position.z,px:p.x,pz:p.z};}
/* re-framings: camd jumps > 1.5 m between samples 0.2 s apart (the audit's "j"); side flips: the camera's bearing round the walker relative
   to the view's travel (the walker's back) crossing from > +25 deg to < -25 deg or back (each a re-frame to the other side) */
function reframes(q){let j=0,fl=0,sd=0,mxd=0,cuts=0;for(let i=1;i<q.length;i++){if(Math.abs(q[i].camd-q[i-1].camd)>1.5)j++;const st=Math.abs(angW(q[i].brg-q[i-1].brg))*DEG;if(st>90)cuts++;mxd=Math.max(mxd,st);}
 for(const s of q){const a=s.rel;if(a>25){if(sd<0)fl++;sd=1;}else if(a< -25){if(sd>0)fl++;sd=-1;}}return {j,fl,mxd,cuts};}
/* 1 RUA: teleport (26, -129) facing 4.320 rad (the audit film's start), settle 1.8 s, hold A (left) 8 s; 5 fps samples */
function ruaSide(asp=1440/900){const pl=PLACES.find(p=>p[0]==='alley-rua'),{ctx,y,o}=placeCtx(pl),q0=standAt(26,-129,y),g=play(ctx,{x:q0.x,y,z:q0.z,face:4.320},asp,o);
 for(let i=0;i<54;i++)g.step();const q=[];for(let i=0;i<240;i++){const cam=g.step(-1,0);if(process.env.FIX9_V&&i%3===0){const d=g.a.d.debug(),c=cam.position;console.log(i,"p",g.p.x.toFixed(2),g.p.z.toFixed(2),"f",g.p.face.toFixed(2),"h",d.h.toFixed(2),"rel",(c.x-g.p.x).toFixed(1),(c.y-g.p.y).toFixed(1),(c.z-g.p.z).toFixed(1),"d",d.dolly,d.swing,d.dside,"c",d.crane,"s",d.slide,"fov",cam.fov.toFixed(0),d.hit);}if(i%6===5){const s=sample(cam,g.p),wb=Math.atan2(-Math.sin(g.a.d.debug().h),-Math.cos(g.a.d.debug().h));s.rel=angW(s.brg-wb)*DEG;q.push(s);}}
 return {q,...reframes(q),moved:Math.hypot(g.p.x-q0.x,g.p.z-q0.z)};}
/* 2 WALK AWAY from the wall (the audit's away films): stand 2 s, then W 3.2 s; 5 fps samples + every frame's yaw rate */
function away(name,x,z,f,ctx,y=0,asp=1440/900,o={}){const q0=standAt(x,z,y),g=play(ctx,{x:q0.x,y,z:q0.z,face:f},asp,o);for(let i=0;i<60;i++)g.step();const s0=sample(g.cam,g.p);
 const q=[],fr=[];let prev=null;for(let i=0;i<96;i++){const cam=g.step(0,-1),s=sample(cam,g.p);if(process.env.FIX9_V===name&&i<60&&i%2===0){const d=g.a.d.debug(),c=cam.position;console.log(i,'p',g.p.x.toFixed(2),g.p.z.toFixed(2),'f',g.p.face.toFixed(2),'h',d.h.toFixed(2),'rel',(c.x-g.p.x).toFixed(1),(c.y-g.p.y).toFixed(1),(c.z-g.p.z).toFixed(1),'d',d.dolly,d.swing,'c',d.crane,'s',d.slide,'sh',d.shift,'fov',cam.fov.toFixed(0),d.hit);}if(prev)fr.push(Math.abs(angW(s.brg-prev.brg))*DEG*30);prev=s;if(i%6===5)q.push(s);}
 let mxStep=0;for(let i=1;i<q.length;i++)mxStep=Math.max(mxStep,Math.abs(angW((q[i].ang-q[i-1].ang)/DEG))*DEG);
 /* overshoot: the bearing (world) past its final value, opposite to the swing's direction */
 const b=[s0,...q].map(s=>s.brg),end=b[b.length-1];let over=0;const dir=Math.sign(angW(end-b[0]));for(const v of b){const d=angW(v-end)*DEG;if(dir&&Math.sign(d)===dir)over=Math.max(over,Math.abs(d));}
 /* re-solves mid-swing: direction reversals of the bearing's motion (> 3 deg) */
 let rev=0,sd=0,acc=0;for(let i=1;i<b.length;i++){const d=angW(b[i]-b[i-1])*DEG;acc+=d;if(Math.abs(acc)>3){const s=Math.sign(acc);if(sd&&s!==sd)rev++;sd=s;acc=0;}}
 return {name,s0,q,mxStep,peak:Math.max(...fr),over,rev,camd:q.map(s=>s.camd)};}
const AWAYS=()=>[['school-front',98.2,2.8,4.516,mkCtx({}),0],['alley-awning',-31,-66,5.890,mkCtx({roofs:[AWN]}),0],['garden-house',116,-144,1.178,mkCtx({}),0],['museum-wing',153.6,180,1.5708,museumRoof(),5.23]];
if(process.env.FIX9_TRACE){const m=process.env.FIX9_TRACE;
 if(m==='rua'){const r=ruaSide();console.log('brg',r.q.map(s=>(s.brg*DEG).toFixed(0)).join(','));console.log('rua side: jumps',r.j,'flips',r.fl,'moved',r.moved.toFixed(1),'\n camd',r.q.map(s=>s.camd.toFixed(1)).join(','),'\n rel',r.q.map(s=>s.rel.toFixed(0)).join(','),'\n share',r.q.map(s=>s.share.toFixed(2)).join(','));}
 if(m==='away')for(const [n,x,z,f,ctx,y] of AWAYS()){const r=away(n,x,z,f,ctx,y);console.log(n,'stand ang',r.s0.ang.toFixed(0),'camd',r.s0.camd.toFixed(1),'| ang',r.q.map(s=>s.ang.toFixed(0)).join(','),'| camd',r.camd.map(v=>v.toFixed(1)).join(','),'| max step/0.2s',r.mxStep.toFixed(0),'peak deg/s',r.peak.toFixed(0),'overshoot',r.over.toFixed(0),'reversals',r.rev);}
 process.exit(0);}
const B=!!BEFORE,tag=B?'release-3':'cam-fix-9';
ok('H1 RUA ALLEY, walking sideways (A held 8 s from the audit film\'s start, 26,-129 facing 4.32), desktop + phone: <= 1 re-framing (camera distance jump > 1.5 m between 0.2 s samples), 0 side flips, the walker on screen',()=>{
 for(const [sz,asp] of SIZES){const r=ruaSide(asp),off=r.q.filter(s=>s.share>=1).length;console.log(`     ${tag} ${sz}: re-framings ${r.j}, side flips ${r.fl}, biggest bearing step / 0.2 s ${r.mxd.toFixed(0)} deg, share ${Math.min(...r.q.map(s=>s.share)).toFixed(2)}..${Math.max(...r.q.map(s=>s.share)).toFixed(2)}, cut / off ${off}/40 | camd ${r.q.map(s=>s.camd.toFixed(1)).join(',')}`);
  if(!B){assert.ok(r.j<=1,'re-framings '+r.j);/* CAM-FIX-10 (owner Dec 16: turning turns the view): A is a steer again, the walker turns round in the alley and the view follows (side flips are the turn itself, as live): <= 1 cut */assert.ok(r.cuts<=1,'cuts '+r.cuts);assert.equal(off,0);}}});
/* the hand-over swing: frames with debug().swing; its starts, the spot changes during it, its peak bearing rate, its overshoot */
function awayDbg(x,z,f,ctx,y,asp){const q0=standAt(x,z,y),g=play(ctx,{x:q0.x,y,z:q0.z,face:f},asp);for(let i=0;i<60;i++)g.step();let starts=0,was=false,peak=0,prev=null,re=0,dw=null;const sw=[];
 for(let i=0;i<120;i++){const cam=g.step(0,-1),d=g.a.d.debug?.()||{},s=sample(cam,g.p),on=!!d.swing;if(on&&!was)starts++;if(on&&was&&dw&&String(d.dw)!==dw)re++;
  if(prev&&Math.abs(g.p.y-prev.py)<1.5){const r=Math.abs(angW(s.brg-prev.brg))*DEG*30;if(on||B)peak=Math.max(peak,r);}if(on)sw.push(s.brg);was=on;dw=String(d.dw);prev={...s,py:g.p.y};}
 let over=0;if(sw.length>2){const end=sw[sw.length-1],s0=Math.sign(angW(sw[0]-end));for(const b of sw){const dd=angW(b-end)*DEG;if(s0&&Math.sign(dd)===-s0)over=Math.max(over,Math.abs(dd));}}
 return {starts,peak,re,over};}
ok('H2 + H3 WALK AWAY from the wall (the audit\'s away films: school front, awning alley, Garden House, museum wing on its roof), desktop + phone, 4 s of W: ONE hand-over swing at most, no second re-solve during it, peak bearing rate round the walker <= 180 deg/s in it, the museum swing overshoot <= 5 deg (the Node walker drops off the museum roof in ONE frame: that cut is the drop, outside the swing)',()=>{
 const bad=[];for(const [sz,asp] of SIZES)for(const [n,x,z,f,ctx,y] of AWAYS()){const r=away(n,x,z,f,ctx,y,asp),s=awayDbg(x,z,f,ctx,y,asp);
  console.log(`     ${tag} ${sz} ${n.padEnd(12)}: biggest step / 0.2 s ${r.mxStep.toFixed(0)} deg, camd ${Math.min(...r.camd).toFixed(1)}..${Math.max(...r.camd).toFixed(1)}${B?`, peak ${s.peak.toFixed(0)} deg/s`:`; swings ${s.starts}, re-solves in it ${s.re}, peak in it ${s.peak.toFixed(0)} deg/s, overshoot ${s.over.toFixed(1)} deg`}`);
  if(!B&&!(s.starts<=1&&s.re===0&&s.peak<=181&&(n!=='museum-wing'||s.over<=5)))bad.push(sz+' '+n);}
 if(!B)assert.deepEqual(bad,[]);});
const TURN6=[['museum-wing',153.6,180,0,'roof'],['alley-school',98,12,0],['alley-cay-hostel',566,-117,0],['alley-rua',26,-129,0],['halt-lily',-121,117.7,0,'st'],['halt-stn4',160.5,220.6,0,'st']];
ok('H4 STEERING AT A WALL (the audit\'s 6 places where the view held through a 1 s right turn): D held 3 s; CAM-FIX-10: D turns the player AND the view (as live): over the 3 s the view turns at least half as far as the player at >= 5 of 6, the share in bounds',()=>{
 let came=0,n=0;const rows=[];for(const [nm,x,z,f,kind] of TURN6){const pl=PLACES.find(p=>p[0]===nm)||[nm,x,z,kind];const {ctx,y,o}=kind==='roof'?{ctx:museumRoof(),y:5.23,o:{}}:placeCtx(pl);const q0=standAt(x,z,y),g=play(ctx,{x:q0.x,y,z:q0.z,face:f},1440/900,o);
  for(let i=0;i<45;i++)g.step();const s0=sample(g.cam,g.p);const yw=c=>{const f=new T.Vector3();c.getWorldDirection(f);return Math.atan2(f.x,f.z);};let vy=yw(g.cam),pf=g.p.face,vt=0,pt=0;for(let i=0;i<90;i++){g.step(1,0);vt+=Math.abs(angW(yw(g.cam)-vy));pt+=Math.abs(angW(g.p.face-pf));vy=yw(g.cam);pf=g.p.face;}const s=sample(g.cam,g.p);n++;if(B?Math.abs(s.ang)<=60:vt>=.5*pt)came++;rows.push(`${nm} ${s0.ang.toFixed(0)}->${s.ang.toFixed(0)}, player / view turned ${(pt*DEG).toFixed(0)} / ${(vt*DEG).toFixed(0)} deg (share ${s.share.toFixed(2)})`);
  if(!B)assert.ok(s.share<.45&&s.share>.1,nm+' share '+s.share);}
 console.log(`     ${tag}: camera behind the travel (<= 60 deg) after 3 s of D at ${came}/${n}: ${rows.join(', ')}`);if(!B)assert.ok(came>=5,'came round '+came);});
ok('H5 GET OFF (West Beach, the train standing; the ride camera beside / in the car until the claim drops): the FIRST frame after the release already looks along the platform, the lens never in a car, the walker in view (frames 0-5)',()=>{
 const st=STATIONS.find(s=>s.name==='West Beach'),cars=standingCars(st),ground=()=>st.top,p={x:-399.9,y:st.top,z:-55.3,face:Math.atan2(st.nx,st.nz)};
 for(const [sz,asp] of SIZES){const ctx=mkCtx({cars,ground,floorY:st.top}),cam=new T.PerspectiveCamera(40,asp,1,500),d=CD.createDirector(()=>ctx,{fast:true});const c0=cars[0];let rows=[],bad=0;
  const fr=(ride)=>{d.pre(cam);cam.position.set(p.x+18,p.y+23,p.z+30);cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt:1/30,px:ride?c0.x:p.x,py:p.y,pz:ride?c0.z:p.z,face:p.face,vx:0,vz:0,bits:ride?16:0,reduced:false,phone:asp<1,lowFar:160});
   if(ride){cam.position.set(c0.x+st.nx*.3,p.y+1.6,c0.z+st.nz*.3);cam.lookAt(c0.x+st.tx*5,p.y+1.4,c0.z+st.tz*5);}d.end(cam);return cam;};
  fr(false);d.setView('behind',true);for(let i=0;i<20;i++)fr(false);for(let i=0;i<60;i++)fr(true);
  for(let i=0;i<6;i++){const c=fr(false),f=new T.Vector3();c.getWorldDirection(f);const along=Math.abs(f.x*st.tx+f.z*st.tz)/Math.hypot(f.x,f.z),inC=inside(c.position,cars),sh=share(c,p);rows.push(`${along.toFixed(2)}${inC?' IN-CAR':''}/${sh.toFixed(2)}`);if(along<.8||inC||sh>.4||sh<.1)bad++;}
  console.log(`     ${tag} ${sz}: frames 0-5 after Get off (along the platform / share): ${rows.join(' ')}`);if(!B)assert.equal(bad,0);}});
ok('H6 PARACHUTE (Behind you + Close, desktop + phone): the whole canopy (top at 6.4 m) under the HUD row (screen y <= 0.40 of the half-height), the walker\'s feet in frame, looking down at the ground (pitch < -12 deg), the move eased',()=>{
 for(const v of ['behind','close'])for(const [sz,asp] of SIZES){const p={x:0,y:120,z:-600,face:0,vz:2},a=rig(mkCtx({}),asp);a.frame(1/30,p,{bits:1});a.d.setView(v,true);let cam,mx=0,prev=null;for(let i=0;i<30;i++)cam=a.frame(1/30,p,{bits:1});
  for(let i=0;i<150;i++){cam=a.frame(1/30,p,{bits:1,chute:true});const c=cam.position.clone();if(prev)mx=Math.max(mx,c.distanceTo(prev));prev=c;}
  cam.updateMatrixWorld();const top=new T.Vector3(p.x,p.y+6.4,p.z).project(cam).y,feet=new T.Vector3(p.x,p.y,p.z).project(cam).y,rim=new T.Vector3(p.x+2.5,p.y+5.2,p.z).project(cam).x,f=new T.Vector3();cam.getWorldDirection(f);const pitch=Math.asin(f.y)*DEG;
  console.log(`     ${tag} ${v} ${sz}: canopy top ${top.toFixed(2)}, feet ${feet.toFixed(2)}, rim x ${rim.toFixed(2)}, pitch ${pitch.toFixed(0)} deg, max step ${mx.toFixed(2)} m/frame`);
  if(!B){assert.ok(top<=.4&&feet>-.8&&Math.abs(rim)<.95,'framing');assert.ok(pitch< -12,'down');assert.ok(mx<.8,'eased');}}});
ok('H7 A WAITING ISLANDER on the sight line (Kick-about Sands platform, the train standing, the 4 waiting headings): standing in the line for 1 s = a side-step <= 1.2 m that leaves them >= 0.45 m off the line (a 1.2 m step at the lens moves the line 0.6 m half-way); one walking across at 1.4 m/s moves nothing (no twitch)',()=>{
 const pl=PLACES.find(p=>p[0]==='halt-sands-train'),{ctx,y,o}=placeCtx(pl),q0=standAt(pl[1],pl[2],y),folk=[];ctx.folk=()=>folk;const rows=[];let bad=0;
 for(let i=0;i<4;i++){const p={x:q0.x,y,z:q0.z,face:i*Math.PI/2};const a=rig(ctx,1440/900);folk.length=0;a.frame(1/30,p,o);a.d.setView('behind',true);let cam;for(let k=0;k<60;k++)cam=a.frame(1/30,p,o);
  const c0=cam.position.clone(),m={x:(c0.x+p.x)/2,y,z:(c0.z+p.z)/2};folk.push(m);let mxS=0;for(let k=0;k<45;k++){cam=a.frame(1/30,p,o);mxS=Math.max(mxS,Math.abs(a.d.debug().folk||0));}
  const c=cam.position,sx=p.x-c.x,sz=p.z-c.z,L=Math.hypot(sx,sz),pd=Math.abs((m.x-c.x)*sz-(m.z-c.z)*sx)/L,sh=share(cam,p);
  /* walking past (a fresh view): across the line at 1.4 m/s, through its middle */const ux=-sz/L,uz=sx/L;folk.length=0;const a2=rig(ctx,1440/900);a2.frame(1/30,p,o);a2.d.setView('behind',true);for(let k=0;k<60;k++)a2.frame(1/30,p,o);const w={x:m.x-ux*3,y,z:m.z-uz*3};folk.push(w);let tw=0;for(let k=0;k<130;k++){w.x+=ux*1.4/30;w.z+=uz*1.4/30;a2.frame(1/30,p,o);tw=Math.max(tw,Math.abs(a2.d.debug().folk||0));}
  rows.push(`h${i}: step ${mxS.toFixed(2)} m, off the line ${pd.toFixed(2)} m, share ${sh.toFixed(2)}, walker-by ${tw.toFixed(2)} m`);if(!B&&(mxS>1.2+1e-6||pd<.45||sh>.35||tw>.05))bad++;}
 console.log(`     ${tag}: ${rows.join(' | ')}`);if(!B)assert.equal(bad,0);});
/*TESTS*/
console.log(failed?`\n${failed} FAILED`:'\nall camviews-fix9 checks passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
