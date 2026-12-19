#!/usr/bin/env node
// camviews-fix10 (CAM-FIX-10, Dec 18 2026; AUDIT-R4 'for your ruling' 1 + MINOR 1 / 4 on the release-4 candidate): the owner's rule (Dec 16)
// 'when walking and riding, turning should also turn the view like the flying'. J1 turning on the spot (D held 9 s) at the audit's 9 spin
// places + 10 open places: the player turns 360+ everywhere, the view turns with them in the open; J2 reset view after an in-place heading
// change: behind wherever the arm behind the facing is clear; J3 straight walks past corners / posts (22 wall places + the lamp post, 5
// headings): no swing over 50 deg once behind, never held off behind > 1 s; J4 the Rua alley film framing (walker in the middle 60 %, no
// near box over 30 % of the frame). Same Node island + game stick as camviews-fix9. FIX10_REF=<sha> runs another director (40c814dbd = the
// release-4 candidate, 3db3d8ddf = live) for the before numbers (report only); FIX10_ONLY=123 picks checks; FIX10_ALL=1 prints every row;
// FIX10_TRACE=name,faceDeg,sx,sy,frames[,settle] prints the director's state (FIX10_WALLREL=1: face relative to the nearest wall's back).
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
const BEFORE=process.env.FIX10_REF||'';
const CD=BEFORE?(()=>{const f=path.join(require('node:os').tmpdir(),'camfix10-'+BEFORE+'-core.ts');fs.writeFileSync(f,require('node:child_process').execSync('git show '+BEFORE+':lib/town/camViews/core.ts',{cwd:base}));return load(f);})():C;
function rig(ctx,aspect){const cam=new T.PerspectiveCamera(40,aspect,1,500),d=CD.createDirector(()=>ctx,{fast:true,...(process.env.FIX10_CTL?{ctl:process.env.FIX10_CTL}:{})});let first=true;const tgt=new T.Vector3();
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
function reframes(q){let j=0,fl=0,sd=0,mxd=0;for(let i=1;i<q.length;i++){if(Math.abs(q[i].camd-q[i-1].camd)>1.5)j++;mxd=Math.max(mxd,Math.abs(angW(q[i].brg-q[i-1].brg))*DEG);}
 for(const s of q){const a=s.rel;if(a>25){if(sd<0)fl++;sd=1;}else if(a< -25){if(sd>0)fl++;sd=-1;}}return {j,fl,mxd};}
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
/* ---- CAM-FIX-10 (AUDIT-R4 "for your ruling" 1 + MINOR 1 / 4): turning on the spot turns the view again; reset view; straight walks ---- */
const B=!!BEFORE,tag=B?'ref '+BEFORE:'cam-fix-10',ALL=!!process.env.FIX10_ALL;
const camYaw=cam=>{const f=new T.Vector3();cam.getWorldDirection(f);return Math.atan2(f.x,f.z);};
const LAMP=['lamp',-23,-63.5];
/* the audit's 9 spin places (clib.js spin: teleported facing w[3] + PI) + 10 open places */
const SPIN9=[['school-front',98.2,2.8,-.4],['museum-wing',153.6,180,0,'roof'],['alley-rua',26,-129,0],['alley-school',98,12,0],['halt-lily',-121,117.7,0,'st'],['alley-cay-hostel',566,-117,0],['street-konbini',69,-51.5,0],['field-7v7-arrival',11,-47.3,0],['halt-west',-400.6,-52.8,0,'st']];
const OPEN10=[['town-square',100.7,-22,0],['stadium-plaza',-160,-84,0],['stadium-plaza-2',-103,-53,0],['stadium-plaza-3',-140,-70,0],['beach-north',-48,-203,0],['field',11,-30,0],['street-mid',40,-51.5,0],['park-lawn',150,-60,0],['pier',290,98,0],['car-park',23,58,0]];
function ctxFor(pl){const [nm,x,z,f,kind]=pl;if(kind==='roof')return {ctx:museumRoof(),y:5.23,o:{}};const P0=PLACES.find(p=>p[0]===nm);return placeCtx(P0||[nm,x,z,kind]);}
/* hold D (turn right) 9 s from standing (after a reset view): degrees the PLAYER turned (facing, summed) + degrees the VIEW turned (drawn yaw, summed); s360 = time to a full player turn */
function spin(pl,asp=1440/900){const {ctx,y,o}=ctxFor(pl),q0=standAt(pl[1],pl[2],y),g=play(ctx,{x:q0.x,y,z:q0.z,face:pl[3]+Math.PI},asp,o);for(let i=0;i<10;i++)g.step();g.a.d.resetOrbit();for(let i=0;i<50;i++)g.step();
 let pf=g.p.face,vy=camYaw(g.cam),pd=0,vd=0,s360=NaN,off=0;for(let i=0;i<270;i++){const cam=g.step(1,0);pd+=Math.abs(angW(g.p.face-pf));vd+=Math.abs(angW(camYaw(cam)-vy));pf=g.p.face;vy=camYaw(cam);if(pd>=2*Math.PI&&s360!==s360)s360=(i+1)/30;if(i%6===5&&share(cam,g.p)>=1)off++;}
 return {pd:pd*DEG,vd:vd*DEG,s360,off};}
/* reset view: stand, turn the facing on the spot (the cost harness's in-place teleport) to 4 headings, reset, 1.5 s: is the camera behind (|ang| < 25)?
   blocked = the plain arm behind that facing is short (a wall within 5 m behind the player): there the best valid spot nearest behind is fine */
function resets(pl,asp=1440/900){const {ctx,y,o}=ctxFor(pl),q0=standAt(pl[1],pl[2],y),g=play(ctx,{x:q0.x,y,z:q0.z,face:pl[3]},asp,o);for(let i=0;i<60;i++)g.step();const r=[];
 for(let k=0;k<4;k++){g.p.face=pl[3]+k*Math.PI/2;for(let i=0;i<20;i++)g.step();g.a.d.resetOrbit();for(let i=0;i<45;i++)g.step();const s=sample(g.cam,g.p);
  const bx=-Math.sin(g.p.face),bz=-Math.cos(g.p.face);let free=7;for(let t=.3;t<7;t+=.1)if(blockedAt(g.p.x+bx*t,y+1.2,g.p.z+bz*t,.05)||blockedAt(g.p.x+bx*t,y+.2,g.p.z+bz*t,.05)){free=t;break;}
  const L={x:g.p.x+bx*C.BEHIND.back,y:y+C.BEHIND.up,z:g.p.z+bz*C.BEHIND.back},arm=C.armFree(g.p.x,y,g.p.z,L,ctx)*Math.hypot(C.BEHIND.back,C.BEHIND.up-C.ARM.pivot);/* + a roof edge / the ground */
  r.push({ang:s.ang,share:s.share,blocked:free<5||arm<5,behind:Math.abs(s.ang)<25});}return r;}
/* a straight walk (W) from a standing view: per 0.2 s the camera's bearing round the walker's back; after the view first is behind (|ang| < 25):
   its peak |ang|, the longest stretch off behind (s), the biggest 0.2 s step, the walker sliding (moved < 60 % of free walking) */
function walk(pl,face,asp=1440/900,secs=5){const {ctx,y,o}=ctxFor(pl),q0=standAt(pl[1],pl[2],y),g=play(ctx,{x:q0.x,y,z:q0.z,face},asp,o);for(let i=0;i<60;i++)g.step();
 const q=[];let p0={x:g.p.x,z:g.p.z};for(let i=0;i<secs*30;i++){const cam=g.step(0,-1);if(i%6===5){const s=sample(cam,g.p);s.mv=Math.hypot(g.p.x-p0.x,g.p.z-p0.z);p0={x:g.p.x,z:g.p.z};q.push(s);}}
 const moved=q.reduce((a,s)=>a+s.mv,0);const after=[];for(let i=0;i<45;i++){const cam=g.step();if(i%6===5)after.push(sample(cam,g.p));}
 let tb=-1;for(let i=0;i<q.length;i++)if(Math.abs(q[i].ang)<25){tb=i;break;}let peak=0,hold=0,run=0,step=0,slideHold=0;
 if(tb>=0)for(let i=tb+1;i<q.length;i++){const a=Math.abs(q[i].ang);peak=Math.max(peak,a);step=Math.max(step,Math.abs(angW((q[i].ang-q[i-1].ang)/DEG))*DEG);if(a>=35/* a near-behind dolly spot (0.5 rad round) is behind */){run+=.2;if(q[i].mv<.6*SPEED*.2)slideHold=Math.max(slideHold,run);else hold=Math.max(hold,run);}else run=0;}
 return {tb:tb<0?NaN:(tb+1)*.2,peak,hold,slideHold,step,moved,stopAng:Math.abs(after[after.length-1].ang),start:q.length?q[0].ang:0};}
/* the worst standing heading (the biggest side / front view of 8) */
function worstFace(pl,asp){const {ctx,y,o}=ctxFor(pl),q0=standAt(pl[1],pl[2],y);let best=0,bf=0;for(let k=0;k<8;k++){const f=k*Math.PI/4,g=play(ctx,{x:q0.x,y,z:q0.z,face:f},asp,o);for(let i=0;i<45;i++)g.step();const a=Math.abs(sample(g.cam,g.p).ang);if(a>best){best=a;bf=f;}}return bf;}
if(process.env.FIX10_TRACE){const [nm,fd,sx,sy,n,st]=process.env.FIX10_TRACE.split(',');const pl=[...PLACES,LAMP,...SPIN9,...OPEN10].find(p=>p[0]===nm);const {ctx,y,o}=ctxFor(pl);const q0=standAt(pl[1],pl[2],y);
 let f=+fd*Math.PI/180;if(process.env.FIX10_WALLREL){f+=wallDir(q0.x,y,q0.z).dir+Math.PI;}const g=play(ctx,{x:q0.x,y,z:q0.z,face:f},+process.env.FIX10_ASP||1440/900,o);for(let i=0;i<(+st||60);i++)g.step();
 for(let i=0;i<+n;i++){const cam=g.step(+sx,+sy);if(i%3===0&&!process.env.FIX10_OFF||share(cam,g.p)>=1){const d=g.a.d.debug(),s=sample(cam,g.p);console.log(i,'p',g.p.x.toFixed(1),g.p.z.toFixed(1),'f',(g.p.face*DEG).toFixed(0),'h',(d.h*DEG).toFixed(0),'ang',s.ang.toFixed(0),'camd',s.camd.toFixed(1),'sh',s.share.toFixed(2),'d',d.dolly,d.swing,'tk',d.tk,'why',d.why,'ho',d.ho,'c',d.crane,'s',d.slide,'shift',d.shift,'fov',cam.fov.toFixed(0),d.hit);}}process.exit(0);}
const WALKS=()=>[...PLACES.filter(p=>p[3]!=='train').map(p=>[p[0],p[1],p[2],0,p[3]==='roof'?'roof':p[3],p[4]]),[...LAMP,0]];
if(!process.env.FIX10_ONLY||process.env.FIX10_ONLY.includes('1'))ok('J1 TURNING ON THE SPOT (D held 9 s after a reset view) at the audit\'s 9 spin places + 10 open places, desktop + phone: the PLAYER turns a full 360 deg everywhere; at open places the VIEW turns with them (>= 300 deg)',()=>{
 const bad=[];for(const [sz,asp] of SIZES){const rows=[];for(const pl of [...SPIN9,...OPEN10]){const r=spin(pl,asp),open=OPEN10.includes(pl);rows.push(`${pl[0]} ${r.pd.toFixed(0)}/${r.vd.toFixed(0)}${r.off?' off'+r.off:''}`);
  if(r.pd<360||open&&r.vd<300||r.off>2)bad.push(sz+' '+pl[0]+' '+r.pd.toFixed(0)+'/'+r.vd.toFixed(0));}
  console.log(`     ${tag} ${sz} player/view deg in 9 s: ${rows.join(', ')}`);}
 if(!B)assert.deepEqual(bad,[]);});
if(!process.env.FIX10_ONLY||process.env.FIX10_ONLY.includes('2'))ok('J2 RESET VIEW after turning on the spot (4 headings, the cost harness\'s in-place teleport + reset, 1.5 s): behind the player wherever the arm behind the facing is clear; elsewhere the player on screen at a normal size',()=>{
 const bad=[];for(const [sz,asp] of SIZES){let yes=0,n=0,bl=0;const rows=[];for(const pl of [...SPIN9,...OPEN10]){const r=resets(pl,asp);for(const s of r){if(s.blocked){bl++;if(s.share>=1||s.share>.42)bad.push(sz+' '+pl[0]+' blocked share '+s.share.toFixed(2));continue;}n++;if(s.behind)yes++;else bad.push(sz+' '+pl[0]+' ang '+s.ang.toFixed(0));}rows.push(pl[0]+' '+r.map(s=>(s.blocked?'b':'')+s.ang.toFixed(0)).join('/'));}
  console.log(`     ${tag} ${sz}: behind ${yes}/${n} clear headings (+${bl} with a wall behind) | ${ALL?rows.join(', '):''}`);}
 if(!B)assert.deepEqual(bad,[]);});
if(!process.env.FIX10_ONLY||process.env.FIX10_ONLY.includes('3'))ok('J3 STRAIGHT WALKS (W 5 s from the worst standing heading + the 4 compass headings at the 22 wall places + the lamp post), desktop + phone: once behind, no swing over 50 deg, never off behind (>= 35 deg) for more than 1 s while walking freely, behind (|ang| < 30) 1.5 s after stopping unless the walker slid along a wall',()=>{
 const bad=[];for(const [sz,asp] of SIZES){let n=0,pk=0,ho=0,sl=0;const rows=[];for(const pl of WALKS()){const fs=[worstFace(pl,asp),0,Math.PI/2,Math.PI,-Math.PI/2];for(const f of fs){const r=walk(pl,f,asp);if(r.moved<4)continue;n++;pk=Math.max(pk,r.peak);ho=Math.max(ho,r.hold);sl=Math.max(sl,r.slideHold);
   const free=r.slideHold===0;if(r.peak>50&&r.hold>0||r.hold>1.01||free&&r.stopAng>=30&&r.moved>12){bad.push(`${sz} ${pl[0]} f${(f*DEG).toFixed(0)} peak ${r.peak.toFixed(0)} hold ${r.hold.toFixed(1)} stop ${r.stopAng.toFixed(0)}`);}
   if(ALL)rows.push(`${pl[0]} f${(f*DEG).toFixed(0)}: behind ${r.tb.toFixed(1)}s peak ${r.peak.toFixed(0)} hold ${r.hold.toFixed(1)} slide ${r.slideHold.toFixed(1)} stop ${r.stopAng.toFixed(0)} mv ${r.moved.toFixed(0)}`);}}
  console.log(`     ${tag} ${sz}: ${n} walks, peak after behind ${pk.toFixed(0)} deg, longest off-behind (free walking) ${ho.toFixed(1)} s, (sliding along a wall) ${sl.toFixed(1)} s${ALL?'\n       '+rows.join('\n       '):''}`);}
 if(bad.length)console.log('       '+bad.join('\n       '));if(!B)assert.deepEqual(bad,[]);});
/* (f) framing: the walker's screen x (0..1) and the biggest share of the frame one box covers when it is NEARER than the walker (a 12 x 20 ray grid) */
function framing(cam,p,ctx){cam.updateMatrixWorld();const v=new T.Vector3(p.x,p.y+.9,p.z).project(cam),px=(v.x+1)/2;const cnt=new Map();let n=0;const o=cam.position,dir=new T.Vector3(),camd=o.distanceTo(new T.Vector3(p.x,p.y+.9,p.z));
 for(let i=0;i<12;i++)for(let j=0;j<20;j++){dir.set(-1+(i+.5)/6,-1+(j+.5)/10,.5).unproject(cam).sub(o).normalize();n++;const L=camd,ex=o.x+dir.x*L,ey=o.y+dir.y*L,ez=o.z+dir.z*L;let best=1,bb=null;
  for(const B of ctx.walls.query((o.x+ex)/2,(o.z+ez)/2,L/2+2)){if(C.pole(B))continue;const t=C.segEntry(o.x,o.y,o.z,ex,ey,ez,B,0,B.floor??-50,B.top??(p.y+2.4));if(t<best){best=t;bb=B;}}if(bb)cnt.set(bb,(cnt.get(bb)||0)+1);}
 let mx=0;for(const c of cnt.values())mx=Math.max(mx,c/n);return {px,cover:mx};}
function ruaFilm(asp){const pl=PLACES.find(p=>p[0]==='alley-rua'),{ctx,y,o}=placeCtx(pl),q0=standAt(26,-129,y),g=play(ctx,{x:q0.x,y,z:q0.z,face:4.320},asp,o);for(let i=0;i<54;i++)g.step();const q=[];
 for(let i=0;i<240;i++){const cam=g.step(-1,0);if(i%6===5)q.push(framing(cam,g.p,ctx));}return q;}
if(!process.env.FIX10_ONLY||process.env.FIX10_ONLY.includes('4'))ok('J4 RUA ALLEY film (A held 8 s from the audit film\'s start), phone portrait + desktop: the walker within the middle 60 % of the width and no single box nearer than the walker over 30 % of the frame in >= 90 % of the 0.2 s samples',()=>{
 const bad=[];for(const [sz,asp] of SIZES){const q=ruaFilm(asp),okN=q.filter(s=>s.px>=.2&&s.px<=.8&&s.cover<=.3).length;
  console.log(`     ${tag} ${sz}: framed ${okN}/${q.length}, walker x ${Math.min(...q.map(s=>s.px)).toFixed(2)}..${Math.max(...q.map(s=>s.px)).toFixed(2)}, biggest near box ${Math.max(...q.map(s=>s.cover)).toFixed(2)} (first 2 s: ${q.slice(0,10).map(s=>s.cover.toFixed(2)).join(',')})`);
  if(okN<.9*q.length)bad.push(sz+' '+okN);}if(!B)assert.deepEqual(bad,[]);});
/*TESTS*/
console.log(failed?`\n${failed} FAILED`:'\nall camviews-fix10 checks passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
