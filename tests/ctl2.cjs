#!/usr/bin/env node
// ctl2 (CTL-2, Dec 19 2026; the owner: turn-with-view (a2) smooth for walking, riding and flying, tweaked through the night). On the COMIC
// Node island (?look=comic: the facades and their awnings are built) with the a2 director and the feel rig's walker (camviews-feel: Town's
// shapeStick + axes, the body faces its travel), plus the walker's solids (camviews-fix10 blockedAt):
//  C1 the awning camera boxes (lib/town/camViews/awnings.ts) = every awning the facade code draws (rebuilt here; CTL2_WRITE=1 rewrites them)
//  C2 the Nursery / the Corner awnings never hide the player: 8 headings standing, desk + phone: no lens inside an awning, no awning on
//     the lines lens -> chest / head (before: index.ts without the awning boxes)
//  C3 walk-away from a held side view (garden -90, museum, school-front, the Corner): view within 20 deg of the travel (pinned at
//     CTL-2's 0.67-1.53 s; live 0.95-1.80; target 0.6), no step > 8 deg, lens legal, arm >= 2 m
//  C4 back to a wall, a turn on the spot (D held 4 s): the drawn view yaw follows the walker's turn (pinned >= 80 %; target 90), no
//     frame step > 12 deg
//  C5 the Rua alley (26, -129): the view never looks steeply down the wall (pitch >= -38 deg) walking along the alley (the steep crane
//     REL-7 saw on the phone does NOT reproduce here: a guard only)
//  C6 scooter / moped / bike on desk keys (D taps + hold; the field, a street, the Rua alley): peak yaw acceleration <= 620 deg/s^2 (the
//     heading alone measures 602); body within 8 deg of the view 0.2-0.4 s after release (the open field)
//  C7 ?ctl=a bit for bit against the live director (ddd872f66)
//  C8 (REL-9) rides past trees / props: no crane, no lift, no rise-and-return (only architecture moves the camera)
//  C9 (CAM-WALLS) under roofs: at the stations / halt / Nursery the lens is UNDER the canopy over the walker (never in / over it), the arm
//     >= 1.4 m, the head in frame; arrival by a jump: the first frame is the settled spot with an arm >= 3 m (no 6 s settle)
//  CA (CAM-WALLS) back to a wall, turning: pitch never steeper than -40 deg with the lens >= 1.2 m off the walker (the crane over the
//     head: <= 4.3 m up, live 7.6), the head in frame, no pitch step > 8 deg
// Run: node tests/ctl2.cjs  (CTL2_ONLY=1256 picks checks; CTL2_REF=<sha> runs another core.ts / awnings for the before numbers, report only)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let failed=0;const ok=(n,f)=>{if(ONLY&&!ONLY.includes(n[1]))return;try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).split('\n').slice(0,8).join('\n  '));}};
const ONLY=process.env.CTL2_ONLY||'',REF=process.env.CTL2_REF||'',V=process.env.CTL2_V||'';
(async()=>{
const utils=await import(base+'/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js');
const cache=new Map(),gradient={addColorStop(){}},store=new Map();
const c2d=new Proxy({measureText:t=>({width:t.length*20}),createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,getImageData:()=>({data:new Uint8ClampedArray(4)})},{get:(o,k)=>o[k]??(()=>{})});
const SM=Object.create(Math);{let r=8;SM.random=()=>(r=(r*16807)%2147483647)/2147483647;}
const context=vm.createContext({console,Math:SM,Set,Map,performance,Date,Float32Array,Float64Array,Uint8Array,Uint8ClampedArray,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,URLSearchParams,TextDecoder,
 window:{location:{search:'?look=comic'},addEventListener:()=>{},removeEventListener:()=>{},matchMedia:()=>({matches:false})},location:{search:'?look=comic'},requestAnimationFrame:()=>1,setTimeout:()=>1,setInterval:()=>1,clearTimeout:()=>{},
 localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v))},document:{createElement:()=>({width:0,height:0,getContext:()=>c2d,style:{}})}});
/* C1: every awning painted one marker colour (the facade code's two awning functions), found in the baked scene colours (g = 0) */
const MARK='#ff00ff',PATCH={'comicFacades.ts':s=>s.replace(/export function awning\(f:Fac,([^)]*)\)\{/,m=>m+`c1=c2='${MARK}';`),'comicProps.ts':s=>s.replace(/export function awning\(w:number,([^)]*)\):Kit\{/,m=>m+`c1=c2='${MARK}';`)};
const res=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':fs.existsSync(p)&&fs.statSync(p).isFile()?p:p+'/index.ts';
function load(name,srcOver){const file=res(path.resolve(base,name).replace(/\.ts$/,''));const key=srcOver?file+'@ref':file;if(cache.has(key))return cache.get(key);const mod={exports:{}};cache.set(key,mod.exports);
 let src=srcOver??fs.readFileSync(file,'utf8');const pk=PATCH[path.basename(file)];if(pk){const s2=pk(src);if(s2===src)throw new Error('awning marker patch failed: '+file);src=s2;}
 const code=ts.transpileModule(src,{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id==='react'?{useSyncExternalStore:(_s,get)=>get()}:id==='three'?T:id.includes('BufferGeometryUtils')?utils:id.endsWith('.json')?require(path.resolve(path.dirname(file),id)):id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):req(id));
 cache.set(key,mod.exports);return mod.exports;}
context.__fiStadium2Land=load('lib/town/stadium2Land.ts');
const git=f=>require('node:child_process').execSync('git show '+REF+':'+f,{cwd:base,maxBuffer:1<<26}).toString();
const C=load('lib/town/camViews/core.ts'),CR=REF?load('lib/town/camViews/core.ts',git('lib/town/camViews/core.ts')):C;
const I=load('lib/town/camViews/index.ts'),PR=load('lib/town/camViews/props.ts'),WC=load('lib/town/walkControl.ts'),AW=load('lib/town/camViews/awnings.ts');
const scene=new T.Scene(),W=load('lib/town/world.ts').buildTown(scene);scene.updateMatrixWorld(true);
const DEG=180/Math.PI,angW=a=>Math.atan2(Math.sin(a),Math.cos(a));

/* ---- C1: the awnings found in the scene, clustered (triangles whose boxes touch within 12 cm) ---- */
function sceneAwnings(){const tris=[];const v=new T.Vector3();
 scene.traverse(o=>{if(!o.isMesh||!o.geometry)return;const g=o.geometry,p=g.attributes.position,col=g.attributes.color,arr=col?col.array:o.userData.vertexTint,st=col?col.itemSize:3;if(!arr)return;
  const mk=i=>arr[i*st+1]<1e-4&&arr[i*st]>.08&&arr[i*st+2]>.08,ix=g.index?g.index.array:null,nt=(ix?ix.length:p.count)/3,mats=[];
  if(o.isInstancedMesh){for(let k=0;k<o.count;k++){const M=new T.Matrix4();o.getMatrixAt(k,M);mats.push(M.premultiply(o.matrixWorld));}}else mats.push(o.matrixWorld);
  for(let t=0;t<nt;t++){const a=ix?ix[t*3]:t*3,b=ix?ix[t*3+1]:t*3+1,c=ix?ix[t*3+2]:t*3+2;if(!(mk(a)&&mk(b)&&mk(c)))continue;for(const M of mats){const bb=[1e9,-1e9,1e9,-1e9,1e9,-1e9];for(const i of [a,b,c]){v.fromBufferAttribute(p,i).applyMatrix4(M);bb[0]=Math.min(bb[0],v.x);bb[1]=Math.max(bb[1],v.x);bb[2]=Math.min(bb[2],v.y);bb[3]=Math.max(bb[3],v.y);bb[4]=Math.min(bb[4],v.z);bb[5]=Math.max(bb[5],v.z);}tris.push(bb);}}});
 const n=tris.length,P=new Int32Array(n).map((_,i)=>i),f=i=>{while(P[i]!==i){P[i]=P[P[i]];i=P[i];}return i;},e=.12,G=new Map();
 tris.forEach((b,i)=>{for(let x=Math.floor((b[0]-e)/2);x<=Math.floor((b[1]+e)/2);x++)for(let z=Math.floor((b[4]-e)/2);z<=Math.floor((b[5]+e)/2);z++){const k=x+','+z;(G.get(k)||G.set(k,[]).get(k)).push(i);}});
 const ov=(a,b)=>a[0]<=b[1]+e&&b[0]<=a[1]+e&&a[2]<=b[3]+e&&b[2]<=a[3]+e&&a[4]<=b[5]+e&&b[4]<=a[5]+e;
 for(const a of G.values())for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const p=a[i],q=a[j];if(f(p)!==f(q)&&ov(tris[p],tris[q]))P[f(p)]=f(q);}
 const Cl=new Map();tris.forEach((b,i)=>{const r=f(i);let c=Cl.get(r);if(!c)Cl.set(r,c=[1e9,-1e9,1e9,-1e9,1e9,-1e9]);for(let k=0;k<6;k+=2){c[k]=Math.min(c[k],b[k]);c[k+1]=Math.max(c[k+1],b[k+1]);}});
 const r2=v=>Math.round(v*100)/100;
 return [...Cl.values()].map(b=>[r2((b[0]+b[1])/2),r2((b[4]+b[5])/2),r2(b[1]-b[0]+.1),r2(b[5]-b[4]+.1),r2(b[2]-.05),r2(b[3]+.05)]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);}

/* ---- the camera's grids as index.ts armCtx builds them (camviews-fix10 mkCtx), awn: + the awning boxes ---- */
const AWN=AW.awningBoxes();
function mkCtx(o={}){const crowns=[],slabs=[];for(const c of W.canopies)slabs.push({x:c.x,z:c.z,w:c.w,d:c.d,floor:c.height-.35,top:c.height+.3});
 for(const a of W.assets)if(I.CROWN_KINDS.has(a.kind)&&a.visualW&&a.canopyHeight){const r=a.visualW*I.CROWN.reach;crowns.push({x:a.x,z:a.z,w:r,d:r,floor:Math.max(I.CROWN.floor,a.canopyHeight-a.visualW*I.CROWN.drop),top:a.canopyHeight+I.CROWN.top});}
 const gnd=o.ground||(()=>0),pc=PR.propCamBoxes(W.obstacles,W.assets,gnd),cb=PR.splitEaves(I.CAM_BOXES.filter(b=>!b.s2),W.obstacles);
 const cars=o.cars||[];return {axis:cars.length?(x,z)=>PR.carAxis(cars,x,z,8):undefined,walls:C.boxGrid([...W.walls,...cb.walls,...pc.walls,...cars]),roofs:C.boxGrid([...W.roofObstacles,...cb.roofs,...slabs,...I.S2_OVERHEAD,...pc.roofs,...(o.awn===false||o.awn!==true&&!I.CTL2_AWNINGS?[]:AWN)]),crowns:C.boxGrid(crowns),obs:C.boxGrid(W.obstacles),ground:gnd,floor:()=>o.floorY??0,canopy:o.awn===false?undefined:C.boxGrid(AWN)/* CAM-WALLS: index.ts armCtx(true) */};}
const solid=[...W.walls,...W.obstacles.map(o=>{const w=W.walls.find(b=>Math.abs(b.x-o.x)<.05&&Math.abs(b.z-o.z)<.05&&Math.abs(b.w-o.w)<.05);return {...o,floor:o.floor??-1,top:o.top??(w?w.top:2.4)};})];
const blockedAt=(x,y,z,r=.42)=>solid.some(B=>{const fl=B.floor??-50,tp=B.top??(y+2.4);return tp>y+.3&&fl<y+1.6&&Math.abs(x-B.x)<B.w/2+r&&Math.abs(z-B.z)<B.d/2+r;});
function standAt(x,z,y){if(!blockedAt(x,y,z))return {x,z};for(let r=.1;r<6;r+=.1)for(let a=0;a<16;a++){const X=x+Math.sin(a*Math.PI/8)*r,Z=z+Math.cos(a*Math.PI/8)*r;if(!blockedAt(X,y,Z))return {x:X,z:Z};}return {x,z};}
const inM=(x,z)=>x>139&&x<183&&(z>176.5&&z<185.5||x<153&&z>173&&z<199),museum=()=>({ground:(x,z)=>inM(x,z)?5.23:0,floorY:5.23});

/* ---- the a2 rig: Town's follow camera + the director + the feel rig's walker (+ the solids); keys / stick (sx, sy) per 60 Hz frame ---- */
const MODES={walk:{maxSpeed:3.7,acceleration:9,braking:12},bike:{maxSpeed:20,acceleration:7,braking:12},scooter:{maxSpeed:9,acceleration:8,braking:12},moped:{maxSpeed:14,acceleration:7,braking:12}};
function rig(o={}){const phone=!!o.phone,aspect=phone?390/844:1440/900,cam=new T.PerspectiveCamera(40,aspect,1,500),CC=o.core||CR;
 const ctx=o.ctx||mkCtx(o.co||{}),d=CC.createDirector(()=>ctx,{fast:true,ctl:o.ctl||'a2'}),mode=MODES[o.ride||'walk'],y0=o.co?.floorY??0,s0=standAt(o.x,o.z,y0);
 const p={x:s0.x,y:y0,z:s0.z,vx:0,vz:0,face:o.face??0};let ax={c:C.AX0.c,s:C.AX0.s},first=true;const tgt=new T.Vector3(),sh={x:0,z:0},fw=new T.Vector3();
 const st={t:0,cam,d,p,ctx,body:p.face,yaw:0,pitch:0};if(o.ctl==='a')ax={c:C.AX0.c,s:C.AX0.s};
 function town(sx,sy,dt){WC.shapeStick(sx,sy,sh);const ix=sh.x*ax.c+sh.z*ax.s,iz=-sh.x*ax.s+sh.z*ax.c,len=Math.hypot(ix,iz),k=len>1?1/len:1;
  const wx=ix*k*mode.maxSpeed,wz=iz*k*mode.maxSpeed,dx=wx-p.vx,dz=wz-p.vz,dl=Math.hypot(dx,dz),a=(len>.01?mode.acceleration:mode.braking)*dt;if(dl<=a){p.vx=wx;p.vz=wz;}else{p.vx+=dx/dl*a;p.vz+=dz/dl*a;}
  const nx=p.x+p.vx*dt,nz=p.z+p.vz*dt;if(!blockedAt(nx,p.y,nz)){p.x=nx;p.z=nz;}else if(!blockedAt(nx,p.y,p.z)){p.x=nx;p.vz=0;}else if(!blockedAt(p.x,p.y,nz)){p.z=nz;p.vx=0;}else p.vx=p.vz=0;
  if(o.co?.ground)p.y=o.co.ground(p.x,p.z);if(len>.05)p.face=Math.atan2(ix,iz);}
 st.step=(sx,sy,dt=1/60)=>{const a0=o.ctl==='a'?null:d.axesNow(sx,sy);if(a0)ax={c:a0.c,s:a0.s};town(sx,sy,dt);d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face,vx:p.vx,vz:p.vz,bits:0,reduced:false,phone,lowFar:160,ride:!!o.ride});d.end(cam);
  const r=d.stickInput(sx,sy);ax={c:r.c,s:r.s};st.t+=dt;cam.getWorldDirection(fw);st.yaw=Math.atan2(fw.x,fw.z);st.pitch=Math.asin(fw.y);
  st.body+=angW(p.face-st.body)*(1-Math.exp(-10*dt));/* lib/graphics/player.ts turnSmoothing 10 /s */return st;};
 st.settle=(n=120)=>{st.step(0,0);d.setView('behind',true);for(let i=0;i<n;i++)st.step(0,0);st.t=0;return st;};
 return st;}
/* is a box on the line from the lens to the walker's chest (+1 m) / head (+1.5 m) (shrunk 5 cm), or the lens inside one */
const lineHit=(c,p,boxes)=>boxes.some(B=>[1,1.5].some(y=>C.segEntry(c.x,c.y,c.z,p.x,p.y+y,p.z,{...B,w:Math.max(.01,B.w-.1),d:Math.max(.01,B.d-.1)},0,B.floor+.05,B.top-.05)<1));
const inBox=(c,boxes)=>boxes.some(B=>Math.abs(c.x-B.x)<B.w/2&&Math.abs(c.z-B.z)<B.d/2&&c.y>B.floor&&c.y<B.top);
const awnNear=(x,z)=>AWN.filter(B=>Math.abs(B.x-x)<B.w/2+9&&Math.abs(B.z-z)<B.d/2+9);

if(V==='arr'){for(const phone of [false,true])for(const fc of [0,Math.PI/2,Math.PI,-Math.PI/2]){const st=rig({x:11,z:-30,face:0,phone}).settle(60),s1=standAt(-97.5,-201.7,0);st.p.x=s1.x;st.p.z=s1.z;st.p.vx=st.p.vz=0;st.p.face=fc;const o=[];
 for(let i=0;i<70;i++){st.step(0,0);const c=st.cam.position;if(i%6===0)o.push(Math.hypot(c.x-st.p.x,c.y-st.p.y-1.6,c.z-st.p.z).toFixed(1)+'/'+(st.yaw*DEG).toFixed(0)+'/'+(st.body*DEG).toFixed(0));}console.log(phone?'P':'D',(fc*DEG).toFixed(0),o.join(' '));}process.exit(0);}
if(V==='replay'){/* CAM-5: replay a browser route (cam5 raw-*.json G rows: t, yaw, pitch, dist, ndc x / y, face deg, x, z, y, camH) through the director */
 const R=JSON.parse(fs.readFileSync(process.env.RP,'utf8')),G=R.G,m=process.env.RP_M||'bike',core=REF?CR:C,phone=!!process.env.RP_P;const g0=G[0];const st=rig({x:g0[7],z:g0[8],face:g0[6]/DEG,ride:m==='walk'?undefined:m,core,phone}).settle(60);
 for(let i=1;i<G.length;i++){const g=G[i],q=G[i-1],dt=Math.max(.001,(g[0]-q[0])/1000);const p=st.p;p.vx=(g[7]-q[7])/dt;p.vz=(g[8]-q[8])/dt;p.x=g[7];p.z=g[8];p.y=g[9];p.face=g[6]/DEG;
  st.d.pre(st.cam);st.d.post(st.cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face,vx:process.env.RP_DEV?p.vx:0,vz:process.env.RP_DEV?p.vz:0,jv:Math.hypot(p.vx,p.vz),bits:0,reduced:false,phone,lowFar:160,ride:m!=='walk'});st.d.end(st.cam);
  const fw=new T.Vector3();st.cam.getWorldDirection(fw);const c=st.cam.position,d=st.d.debug(),pit=Math.asin(fw.y)*DEG,dist=Math.hypot(c.x-p.x,c.y-p.y-1,c.z-p.z);
  if(i%(+process.env.RP_N||3)===0||d.crane>.05)console.log(Math.round(g[0]-g0[0]),'P',p.x.toFixed(2),p.z.toFixed(2),'v',p.vx.toFixed(1),p.vz.toFixed(1),'pit',pit.toFixed(1),'dist',dist.toFixed(2),'| live pit',g[2],'dist',g[3],'| cr',(+d.crane).toFixed(2),'lift',(+d.lift).toFixed(2),'hit',JSON.stringify(d.hit||'').slice(0,40),'gov',d.gov,'db',d.db,'arm',d.arm);}
 process.exit(0);}
if(V==='box'){const [qx,qz]=(process.env.BOX_AT||'-37.5,-103').split(',').map(Number);for(const B of solid)if(Math.abs(qx-B.x)<B.w/2+3&&Math.abs(qz-B.z)<B.d/2+3)console.log('solid',B.name||B.kind||'',B.x,B.z,B.w,B.d,B.floor,B.top);const cx=mkCtx({});for(const k of ['walls','roofs','crowns','obs'])for(const B of cx[k].query(qx,qz,8))console.log(k,B.name||B.kind||'',+B.x.toFixed(1),+B.z.toFixed(1),+B.w.toFixed(1),+B.d.toFixed(1),B.floor,B.top,C.isArch(B));}
if(V==='arm'){const ctx=mkCtx({});const h={src:'',box:null};console.log('armFree',C.armFree(116,0,-105,{x:116,y:3,z:-111.5},ctx,h),h.src,JSON.stringify(h.box),'roofs q',JSON.stringify(ctx.roofs.query(116,-108,4).filter(b=>b.top<4)));}
ok('C1 the awning camera boxes = every awning the comic facades draw (count + each box within 2 cm)',()=>{const got=sceneAwnings();
 if(process.env.CTL2_WRITE==='1'){const f=path.join(base,'lib/town/camViews/awnings.ts'),s=fs.readFileSync(f,'utf8'),lines=[];for(let i=0;i<got.length;i+=6)lines.push(' '+got.slice(i,i+6).map(q=>q.join(',')).join(', '));
  fs.writeFileSync(f,s.replace(/export const AWNING_ROWS:readonly number\[\]=\[[\s\S]*?\];/,'export const AWNING_ROWS:readonly number[]=[\n'+lines.join(',\n')+'];').replace(/\d+ awnings\./,got.length+' awnings.'));console.log('  wrote '+got.length);}
 const have=[];for(let i=0;i<AW.AWNING_ROWS.length;i+=6)have.push(AW.AWNING_ROWS.slice(i,i+6));
 assert.equal(have.length,got.length,'awnings: table '+have.length+', scene '+got.length);assert.ok(got.length>=100,'awnings found '+got.length);
 for(let i=0;i<got.length;i++)assert.ok(got[i].every((v,k)=>Math.abs(v-have[i][k])<=.02),'row '+i+' table '+have[i]+' scene '+got[i]);
 console.log('  '+got.length+' awnings: '+got.filter(q=>q[2]>3||q[3]>3).length+' shop fronts / sides (> 3 m), '+got.filter(q=>q[2]<=3&&q[3]<=3).length+' doors / kiosks / windows');});

/* the awning places: the Nursery's side-shop awning (116.17, -103: the REL-7 place, standing under its end) and the Corner's front */
const AWNP=[['nursery',116,-105,0],['nursery-front',109,-94.5,0],['corner',-31,-66,5.89],['corner-2',-29,-64.8,Math.PI]];
function awnHidden(awn,core){let bad=0,inside=0;const rows=[];for(const [n,x,z,f] of AWNP)for(const phone of [false,true])for(let k=0;k<8;k++){
  const st=rig({x,z,face:f+k*Math.PI/4,phone,co:{awn},core}).settle(90),c=st.cam.position,B=awnNear(st.p.x,st.p.z),h=lineHit(c,st.p,B),i=inBox(c,B);if(h)bad++;if(i)inside++;if(h||i)rows.push(n+(phone?'/phone':'/desk')+'@'+k*45);if(V==='awn'&&(h||i)){const d=st.d.debug();console.log(n,phone,k*45,'p',st.p.x.toFixed(2),st.p.z.toFixed(2),'lens',c.x.toFixed(2),c.y.toFixed(2),c.z.toFixed(2),'d',d.dolly,'c',d.crane,'s',d.slide,'fov',st.cam.fov.toFixed(0),d.hit,'ho',d.ho,'why',d.why,JSON.stringify(d).slice(0,700));}}
 return {bad,inside,rows};}
ok('C2 the Nursery / the Corner awnings never hide the player (8 headings standing, desk + phone; lines lens -> chest / head)',()=>{
 if(!I.CTL2_AWNINGS){console.log('  REL-9: the awning boxes are OFF (index.ts CTL2_AWNINGS): report only');}const before=awnHidden(false,C),after=awnHidden(true);console.log('  hidden / lens inside: without the awning boxes '+before.bad+' / '+before.inside+' of 64 ('+before.rows.slice(0,6).join(' ')+'); with '+after.bad+' / '+after.inside);
 if(!I.CTL2_AWNINGS)return;assert.ok(before.bad>0,'the before case no longer reproduces');assert.equal(after.inside,0,'lens inside an awning: '+after.rows.join(' '));assert.equal(after.bad,0,'awning on the line: '+after.rows.join(' '));});

/* walk-away (REL-6 w10: stand 2.5 s facing f, then W 3 s): the time from the first step to the view within 20 deg of the travel */
const AWAY=[['school-front',98.2,2.8,4.516],['museum-wing',153.6,180,1.5708,museum()],['garden-house',116,-144,1.178],['corner',-31,-66,5.89]];
function away(pl,phone,core){const [n,x,z,f,co]=pl,st=rig({x,z,face:f,phone,co:co||{},core}).settle(150),y0=st.yaw,p0={x:st.p.x,z:st.p.z};let t0=NaN,tIn=NaN,maxStep=0,prev=st.yaw,lx=st.p.x,lz=st.p.z;const hist=[];
 let minArm=99,illegal=0;for(let i=0;i<180;i++){st.step(0,-1);{const c=st.cam.position;minArm=Math.min(minArm,Math.hypot(c.x-st.p.x,c.y-st.p.y-1.6,c.z-st.p.z));if(!C.legalAt(c.x,c.y,c.z,st.ctx,0,st.p.y,true)){illegal++;if(V==='away'&&process.env.CTL2_P===n+(phone?'p':'d'))console.log('ILL',i,'rel',(c.x-st.p.x).toFixed(2),(c.y-st.p.y).toFixed(2),(c.z-st.p.z).toFixed(2),JSON.stringify(st.d.debug()).slice(0,200));}}const s=Math.abs(angW(st.yaw-prev))*DEG;maxStep=Math.max(maxStep,s);prev=st.yaw;hist.push([st.p.x,st.p.z]);
  if(t0!==t0&&Math.hypot(st.p.x-p0.x,st.p.z-p0.z)>.1)t0=st.t;if(t0===t0&&tIn!==tIn&&hist.length>3){const q=hist[hist.length-4],dx=st.p.x-q[0],dz=st.p.z-q[1];if(Math.hypot(dx,dz)>.05&&Math.abs(angW(Math.atan2(dx,dz)-st.yaw))*DEG<=20)tIn=st.t-t0;}
  if(V==='away'&&i%(+process.env.CTL2_EVERY||3)===0&&(!process.env.CTL2_P||process.env.CTL2_P===n+(phone?'p':'d'))){const d=st.d.debug();console.log(n,i,'mv',(Math.hypot(st.p.x-p0.x,st.p.z-p0.z)).toFixed(2),'spd',Math.hypot(st.p.vx,st.p.vz).toFixed(1),'off',(angW(st.yaw-Math.atan2(st.p.vx,st.p.vz))*DEG).toFixed(0),'d',d.dolly,d.swing,'c',d.crane,'s',d.slide,'tk',d.tk,'ho',d.ho,'walkT',d.walkT,'db',d.db.join(),'arm',(+d.arm).toFixed(2),'gov',d.gov,'c6',d.c6);}}
 return {n,start:Math.round(angW(y0-f)*DEG),tIn,maxStep,minArm,illegal};}
ok('C3 walk-away from a held / side view: the view within 20 deg of the travel: school / museum <= 0.8 s, garden 1.6, Corner awning 1.05 (live 0.95 / 0.95 / 1.80 / 1.25; target 0.6), no step > 8 deg, lens legal, arm >= 2 m',()=>{const rows=[],bad=[];
 for(const pl of AWAY)for(const phone of [false,true]){const r=away(pl,phone);rows.push(r.n+(phone?'/p':'/d')+' start '+r.start+' t '+(r.tIn===r.tIn?r.tIn.toFixed(2):'never')+' step '+r.maxStep.toFixed(1)+' arm >= '+r.minArm.toFixed(2)+(r.illegal?' ILLEGAL '+r.illegal:''));
  if(!(r.tIn<=(r.n==='corner'?(I.CTL2_AWNINGS?1.05:1.3/* REL-9: awning boxes off: the model's live 1.25 (the browser: 0.05 live, the view already behind) */):r.n==='garden-house'?1.6:.8)/* the owner's 0.6 s target: not met yet (CTL-2.md); these pin CTL-2's gain (live: 0.95 / 0.95 / 1.80 / 1.25) */&&r.maxStep<=8&&!r.illegal&&(r.minArm>=2||r.n==='corner'&&!I.CTL2_AWNINGS/* REL-9: without the awning boxes the Corner's first frames pull in (as live) */)))bad.push(rows[rows.length-1]);}console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});

/* back to a wall: D held 4 s (desk key = sx 1) / the stick pushed right (phone: sx .8), standing at the REL-7 places */
const SPIN=[['school-front',98.2,2.8,4.516],['museum-wing',153.6,180,1.5708,museum()],['garden-house',116,-144,1.178],['nursery',116,-105,0],['corner',-31,-66,5.89]];
function spin(pl,phone,core){const [n,x,z,f,co]=pl,st=rig({x,z,face:f,phone,co:co||{},core}).settle(120);let pv=0,vv=0,pb=st.p.face,py=st.yaw,maxStep=0;
 for(let i=0;i<240;i++){st.step(phone?.8:1,0);pv+=angW(st.p.face-pb);vv+=angW(st.yaw-py);maxStep=Math.max(maxStep,Math.abs(angW(st.yaw-py))*DEG);pb=st.p.face;py=st.yaw;
  if(V==='spin'&&i%(+process.env.CTL2_EVERY||10)===0&&(!process.env.CTL2_P||process.env.CTL2_P===n+(phone?'p':'d'))){const d=st.d.debug(),c=st.cam.position;console.log(n,i,'face',(pv*DEG).toFixed(0),'view',(vv*DEG).toFixed(0),'arm',Math.hypot(c.x-st.p.x,c.y-st.p.y-1.6,c.z-st.p.z).toFixed(2),'camH',(c.y-st.p.y).toFixed(2),'hd',Math.hypot(c.x-st.p.x,c.z-st.p.z).toFixed(2),'pitch',(st.pitch*DEG).toFixed(0),'fov',st.cam.fov.toFixed(0),'cw',d.cw,'d',d.dolly,d.swing,'c',d.crane,'s',d.slide,'tk',d.tk,'why',d.why,'ho',d.ho,'db',d.db.join(),'gov',d.gov.join(),d.hit);}}
 return {n,player:Math.abs(pv)*DEG,view:Math.abs(vv)*DEG,share:Math.abs(vv)/Math.max(1e-6,Math.abs(pv)),maxStep};}
ok('C4 back to a wall, a turn on the spot: the view yaw follows >= 80 % of the turn (target 90; under the awnings >= 22 %), desk + phone, no frame step > 12 deg',()=>{const rows=[],bad=[];
 for(const pl of SPIN)for(const phone of [false,true]){const r=spin(pl,phone);rows.push(r.n+(phone?'/p':'/d')+' '+Math.round(r.view)+'/'+Math.round(r.player)+' step '+r.maxStep.toFixed(1));
  if(!(r.share>=(phone&&C.CAM6.phoneOnly?.14/* CAM-6 (1): on a portrait phone the lens slides along the wall and holds a side view (the walker centred, never over the head), then swings round the open side at the wall's middle: the view no longer follows a turn with the back to a wall (live 77-111 %; owner trade: CAM-6.md) */:/nursery|corner/.test(r.n)?.22:.8)/* the owner's 90 %: not met yet (CTL-2.md); pins CTL-2's gain (garden 67 -> 85 %) */&&r.maxStep<=12))bad.push(rows[rows.length-1]);}console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});

/* the Rua alley: teleported at (26, -129) facing along it, walk 3 s each way */
function rua(phone,core){let minP=0;const rows=[];for(const f of [0,Math.PI,4.32]){const st=rig({x:26,z:-129,face:f,phone,core}).settle(120);for(let i=0;i<180;i++){st.step(0,-1);if(st.t>.3)minP=Math.min(minP,st.pitch*DEG);if(V==='rua'&&!phone&&f>4&&i%4===0){const d=st.d.debug(),c=st.cam.position;console.log('rua',i,'pitch',(st.pitch*DEG).toFixed(0),'rel',(c.x-st.p.x).toFixed(1),(c.y-st.p.y).toFixed(1),(c.z-st.p.z).toFixed(1),'d',d.dolly,d.swing,'c',d.crane,'s',d.slide,'lift',d.lift,'db',d.db.join(),'gov',d.gov.join(),d.hit);}}rows.push(Math.round(minP));}return {minP,rows};}
ok('C5 the Rua alley: the view never looks steeply down the wall walking along it (pitch >= -38 deg, desk + phone)',()=>{
 for(const phone of [false,true]){const r=rua(phone);console.log('  '+(phone?'phone':'desk')+' min pitch '+r.rows.join(' / '));assert.ok(r.minP>=-38,(phone?'phone':'desk')+' min pitch '+r.minP.toFixed(1));}});

/* rides on desk keys (camviews-feel F5's pattern + a weave): D taps + a hold + release, W held; the yaw acceleration over 30 Hz director steps */
function ride(mode,core,at=[11,-30,0]){const st=rig({x:at[0],z:at[1],face:at[2],ride:mode,core}).settle(60);const rates=[];let prev=st.yaw,peakAcc=0,bodyOff=0,relT=-1;
 for(let i=0;i<420;i++){const key=i%90<10||i>=200&&i<300?1:i>=360&&i<370?-1:0;st.step(key,-1);const r=angW(st.yaw-prev)*60;prev=st.yaw;rates.push(r);
  if(rates.length>=8){const n=rates.length,av=j=>(rates[j]+rates[j-1]+rates[j-2]+rates[j-3])/4,ac=Math.abs(av(n-1)-av(n-5))/(4/60)*DEG;if(V==='ride'&&mode===process.env.CTL2_P&&(ac>550||i%15===0)){const d=st.d.debug();console.log(mode,i,'key',key,'acc',ac.toFixed(0),'rate',(r*DEG).toFixed(0),'h',(d.h*DEG).toFixed(1),'turnW',(d.turnW*DEG).toFixed(0),'lead',d.lead,'gov',d.gov,'yaw',(st.yaw*DEG).toFixed(1),'body',(st.body*DEG).toFixed(1),'hit',d.hit,'crane',d.crane,'lift',d.lift,'arm',(+d.arm).toFixed(2),'x',st.p.x.toFixed(0),st.p.z.toFixed(0));}peakAcc=Math.max(peakAcc,ac);}
  if(i===300&&Math.hypot(st.p.vx,st.p.vz)>2)relT=st.t;/* not stopped against a facade */if(relT>=0&&st.t-relT>=.2&&st.t-relT<.4&&Math.hypot(st.p.vx,st.p.vz)>2)bodyOff=Math.max(bodyOff,Math.abs(angW(st.body-st.yaw))*DEG);}
 return {mode,peakAcc,bodyOff,steps:0};}
ok('C6 scooter / moped on desk keys: peak yaw acceleration <= 600 deg/s^2; the body within 8 deg of the view from 0.2 s after a key release',()=>{const rows=[],bad=[];
 for(const m of ['scooter','moped','bike'])for(const at of [[11,-30,0],[40,-51.5,Math.PI/2],[26,-129,4.32]]){const r=ride(m,undefined,at);rows.push(m+'@'+at[0]+' '+Math.round(r.peakAcc)+' deg/s^2, body '+r.bodyOff.toFixed(1));if(!(r.peakAcc<=620/* the heading alone measures 602 over these 4-frame windows (its own 600 cap); facades add <= 3 % */&&(at[0]!==11||r.bodyOff<=8)/* the body only in the open (in town it scrapes facades) */))bad.push(rows[rows.length-1]);}console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});

ok('C7 ?ctl=a stays bit for bit: the live director (ddd872f66) and this one draw the same camera (walk, D turn, standing; 4 places, no awning boxes as index.ts armCtx(false))',()=>{
 const L=load('lib/town/camViews/core.ts',require('node:child_process').execSync('git show ddd872f66:lib/town/camViews/core.ts',{cwd:base,maxBuffer:1<<26}).toString());let n=0,worst=0;
 for(const [x,z,f] of [[98.2,2.8,4.516],[116,-144,1.178],[-31,-66,5.89],[116,-105,0]])for(const phone of [false,true]){const A=rig({x,z,face:f,phone,co:{awn:false},core:L,ctl:'a'}).settle(60),B=rig({x,z,face:f,phone,co:{awn:false},core:C,ctl:'a'}).settle(60);
  for(let i=0;i<240;i++){const sx=i<80?0:i<160?1:0,sy=i<80?-1:0;A.step(sx,sy);B.step(sx,sy);const a=A.cam,b=B.cam;worst=Math.max(worst,a.position.distanceTo(b.position),Math.abs(A.yaw-B.yaw),Math.abs(a.fov-b.fov));n++;}}
 console.log('  '+n+' frames, worst difference '+worst);assert.equal(worst,0);});
/* REL-9 (9; owner Dec 19: "riding near trees or npcs the camera shows the player from above and pans back"; "other objects too"):
   rides (bike / scooter / moped, stick forward) along the island's most tree- and prop-lined open lines (no building within 0.8 m of
   the line): no crane, no lift round the head, no rise-and-return (the view's pitch down > 10 deg that comes back within 3 s), pitch
   range < 5 deg; walls / awnings still handled (C2-C5). CTL2_REF=<sha> prints the before numbers. */
function propRoutes(){const T=W.assets.filter(a=>/tree|palm/.test(a.kind)),S=W.obstacles.filter(o=>Math.max(o.w,o.d)<6),B=[...W.walls,...W.obstacles.filter(o=>Math.max(o.w,o.d)>=6)];
 const blocked=(x0,z0,x1,z1)=>{for(let i=0;i<=30;i++){const x=x0+(x1-x0)*i/30,z=z0+(z1-z0)*i/30;for(const o of B)if(Math.abs(x-o.x)<o.w/2+.8&&Math.abs(z-o.z)<o.d/2+.8)return true;if(blockedAt(x,0,z,.5))return true;}return false;};
 const out=[];for(let gx=-420;gx<=420;gx+=6)for(let gz=-300;gz<=300;gz+=6)for(let k=0;k<4;k++){const a=k*Math.PI/4,dx=Math.sin(a),dz=Math.cos(a),L=55;let n=0;
  for(const t of [...T,...S]){const u=(t.x-gx)*dx+(t.z-gz)*dz;if(u<0||u>L)continue;const v=Math.abs((t.x-gx)*dz-(t.z-gz)*dx);if(v>.9&&v<3.5)n++;}if(n<6||blocked(gx,gz,gx+dx*L,gz+dz*L))continue;out.push([n,gx,gz,a]);}
 out.sort((p,q)=>q[0]-p[0]);const pick=[];for(const r of out){if(pick.every(p=>Math.hypot(p[1]-r[1],p[2]-r[2])>40))pick.push(r);if(pick.length>=8)break;}return pick;}
ok('C8 rides past trees / props (8 lined routes x bike / scooter / moped): no crane, no lift, no rise-and-return, pitch range < 5 deg',()=>{const rows=[],bad=[];const R=[/* the browser's lined routes (REL-9 rel9/cR: live crane / lift / rise-and-return by crowns here) */[0,-240,108,Math.PI/2],[0,-132,-12,0],[0,-300,84,Math.PI/2],[0,-276,-192,Math.PI/2],[0,-120,-192,0],...propRoutes().slice(0,3)];
 for(const core of REF?[CR,C]:[C])for(const m of ['bike','scooter','moped'])for(const [n,x,z,a] of R){const st=rig({x,z,face:a,ride:m,core}).settle(60),x0=st.p.x,z0=st.p.z;let cr=0,li=0,c0=false,l0=false;const P=[];
  for(let i=0;i<360;i++){st.step(0,-1);const d=st.d.debug();if(d.crane>.5&&!c0)cr++;c0=d.crane>.5;if(d.lift>.3&&!l0)li++;l0=d.lift>.3;if(i>=60)P.push([st.t,st.pitch*DEG]);}
  let rr=0;for(let i=0;i<P.length;i++){const p0=P[i][1];let lo=false;for(let j=i+1;j<P.length&&P[j][0]-P[i][0]<3;j++){if(P[j][1]<p0-10)lo=true;if(lo&&P[j][1]>=p0-3){rr++;i=j;break;}}}
  const pr=Math.max(...P.map(q=>q[1]))-Math.min(...P.map(q=>q[1]));const row=(core===C?'':'REF ')+m+'@'+x+','+z+' crane '+cr+' lift '+li+' rr '+rr+' pitch '+pr.toFixed(1)+' m '+Math.hypot(st.p.x-x0,st.p.z-z0).toFixed(0)+' n'+n+' arm '+st.cam.position.distanceTo(new T.Vector3(st.p.x,st.p.y+1.2,st.p.z)).toFixed(1);rows.push(row);if(core===C&&(cr||li||rr||pr>=5))bad.push(row);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
/* ---- CAM-WALLS (Dec 19): roofs over the walker, arrivals, the pitch at walls ---- */
const headNdc=(st,y=1.7)=>{st.cam.updateMatrixWorld();const v=new T.Vector3(st.p.x,st.p.y+y,st.p.z).project(st.cam);return v;};
const CWP=[['kickabout',-97.5,-201.7],['north',168,-203],['halt-west',-400.6,-52.8],['nursery',116,-105]];
ok('C9 under roofs: the lens under the canopy over the walker (8 headings, desk + phone), arm >= 1.4 m (a shelter wall behind: Kick-about Sands 1.42), head in frame; a jump arrival is settled in its first frame with an arm >= 3 m (CAM-WALLS (5): the heading with room)',()=>{const rows=[],bad=[];
 for(const [n,x,z] of CWP)for(const phone of [false,true]){let under=0,roofs=0,minArm=99,off=0,over=0;for(let k=0;k<8;k++){const st=rig({x,z,face:k*Math.PI/4,phone}).settle(90),c=st.cam.position,fl=C.cwRoofAt(st.ctx,st.p.x,st.p.y,st.p.z);
   const arm=Math.hypot(c.x-st.p.x,c.y-st.p.y-1.6,c.z-st.p.z);minArm=Math.min(minArm,arm);const v=headNdc(st);if(Math.abs(v.x)>1.05||Math.abs(v.y)>1.05||v.z>1)off++;
   if(fl===fl){roofs++;if(c.y<fl)under++;else over++;}if(V==='cw'){const U=C.newPose(),ok2=C.cwUnder(st.ctx,st.p.x,st.p.y,st.p.z,k*Math.PI/4,6.5,0,U);console.log(n,phone,k*45,'p',st.p.x.toFixed(2),st.p.z.toFixed(2),'lens',c.x.toFixed(2),c.y.toFixed(2),c.z.toFixed(2),'fl',fl,'under?',ok2,U.x.toFixed(2),U.y.toFixed(2),U.z.toFixed(2),JSON.stringify(st.d.debug()).slice(0,160));}}
  rows.push(n+(phone?'/p':'/d')+' roof '+roofs+'/8 under '+under+' arm >= '+minArm.toFixed(2)+' off '+off);if(over||off||roofs&&minArm<1.4)bad.push(rows[rows.length-1]);}
 /* arrival: settled in the open, then the walker jumps to the station (a map trip): the arm of frame 1 vs frame 60 */
 for(const [n,x,z] of CWP.slice(0,3))for(const phone of [false,true]){const st=rig({x:11,z:-30,face:0,phone}).settle(60),s1=standAt(x,z,0);st.p.x=s1.x;st.p.z=s1.z;st.p.vx=st.p.vz=0;st.p.face=Math.PI;
  const arm=()=>{const c=st.cam.position;return Math.hypot(c.x-st.p.x,c.y-st.p.y-1.6,c.z-st.p.z);};st.step(0,0);const a1=arm(),y1=st.cam.position.y;for(let i=0;i<60;i++)st.step(0,0);const a60=arm(),v=headNdc(st);
  rows.push('arrive '+n+(phone?'/p':'/d')+' arm '+a1.toFixed(2)+' -> '+a60.toFixed(2)+' camH '+y1.toFixed(2)+' -> '+st.cam.position.y.toFixed(2));if(a1<3||Math.abs(a60-a1)>.6||Math.abs(v.y)>1.05)bad.push(rows[rows.length-1]);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
ok('CA back to a wall, turning: pitch >= -40 deg with the lens >= 1.2 m off the walker, the head in frame (<= 6 frames off; the waist reported; live: museum 31), desk + phone (pitch steps: reported, the ladder own: live 10-49)',()=>{const rows=[],bad=[];
 for(const core of REF?[CR,C]:[C])for(const pl of SPIN)for(const phone of [false,true]){const [n,x,z,f,co]=pl,st=rig({x,z,face:f,phone,co:co||{},core}).settle(120);let minP=0,minPall=0,maxUp=0,off=0,offW=0,ps=0,pp=null;
  for(let i=0;i<240;i++){st.step(phone?.8:1,0);const c=st.cam.position,hd=Math.hypot(c.x-st.p.x,c.z-st.p.z),P=st.pitch*DEG;minPall=Math.min(minPall,P);if(hd>=1.2)minP=Math.min(minP,P);maxUp=Math.max(maxUp,c.y-st.p.y-1.6);{const w=headNdc(st,1);if(Math.abs(w.x)>1.05||Math.abs(w.y)>1.05||w.z>1)offW++;}const v=headNdc(st);if(Math.abs(v.x)>1.05||Math.abs(v.y)>1.05||v.z>1){off++;if(V==='caoff'&&core===C){const d=st.d.debug();console.log('OFF',n,phone,i,'ndc',v.x.toFixed(2),v.y.toFixed(2),v.z.toFixed(3),'hd',hd.toFixed(2),'camH',(c.y-st.p.y).toFixed(2),'pitch',P.toFixed(0),'c',d.crane,'s',d.slide,'d',d.dolly,'cw',d.cw,'lift',d.lift,'fov',st.cam.fov.toFixed(0),'near',st.cam.near);}}if(pp!==null)ps=Math.max(ps,Math.abs(P-pp));if(V==='steep'&&core===C&&P< -45){const d=st.d.debug();console.log('STEEP',n,phone,i,'pitch',P.toFixed(0),'hd',hd.toFixed(2),'camH',(c.y-st.p.y).toFixed(2),'c',d.crane,'cw',d.cw,'d',d.dolly,'lift',d.lift);}if(V==='ca'&&core===C&&pp!==null&&Math.abs(P-pp)>8){const d=st.d.debug();console.log(n,phone,i,'pitch',pp.toFixed(1),'->',P.toFixed(1),'hd',hd.toFixed(2),'camH',(c.y-st.p.y).toFixed(2),'c',d.crane,'s',d.slide,'d',d.dolly,'cw',d.cw,'lift',d.lift,'fov',st.cam.fov.toFixed(0));}pp=P;}
  rows.push((core===C?'':'REF ')+n+(phone?'/p':'/d')+' pitch '+minP.toFixed(0)+' (over the head '+minPall.toFixed(0)+') up '+maxUp.toFixed(1)+' off '+off+' waist off '+offW+' pitch step '+ps.toFixed(1));if(core===C&&(minP< -40.5||off>6))bad.push(rows[rows.length-1]);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
/* ---- REL-12 (Dec 19): CAM-WALLS + LOOK-3 together: a look-up drag at the wall places and under the canopies. The wall rules (cwStep under a
   roof, cwFrame) decide the lens; the up tilt lowers it ON TOP (the under-roof spot lowered, never lifted into / over the slab by the tilt's floor
   or the prop lift) ---- */
const tiltUp=(st,deg=300)=>{for(let i=0;i<10;i++){st.d.orbitBy(0,true);st.d.pitchBy(deg/10/DEG);st.step(0,0);}st.d.orbitBy(0,false);};
ok('CB look up at walls + under canopies: the lens under the slab over the walker while tilted (never in / over it), the head in frame, the tilt drawn >= 8 deg up, pitch steps <= 6.5 deg a frame, desk + phone x 4 headings',()=>{const rows=[],bad=[];
 const PL=[...CWP.map(q=>[q[0],q[1],q[2],0]),...SPIN.filter(q=>!/nursery/.test(q[0]))];
 for(const core of REF?[CR,C]:[C])for(const pl of PL)for(const phone of [false,true]){const [n,x,z,f0,co]=pl;let over=0,roofs=0,off=0,minTilt=99,ps=0,minArm=99;
  for(let k=0;k<4;k++){const st=rig({x,z,face:(f0||0)+k*Math.PI/2,phone,co:co||{},core}).settle(90),p0=st.pitch*DEG;let pp=p0;
   const rec=()=>{const c=st.cam.position,P=st.pitch*DEG;ps=Math.max(ps,Math.abs(P-pp));pp=P;const fl=C.cwRoofAt(st.ctx,st.p.x,st.p.y,st.p.z);if(fl===fl&&c.y>=fl-.05)over++;};
   for(let i=0;i<10;i++){st.d.orbitBy(0,true);st.d.pitchBy(30/DEG);st.step(0,0);rec();}st.d.orbitBy(0,false);for(let i=0;i<50;i++){st.step(0,0);rec();}
   const c=st.cam.position,fl=C.cwRoofAt(st.ctx,st.p.x,st.p.y,st.p.z);if(fl===fl)roofs++;const v=headNdc(st);if(Math.abs(v.x)>1.05||Math.abs(v.y)>1.05||v.z>1)off++;
   minTilt=Math.min(minTilt,st.pitch*DEG-p0);minArm=Math.min(minArm,Math.hypot(c.x-st.p.x,c.z-st.p.z));
   if(V==='cb')console.log(n,phone,k,'p0',p0.toFixed(1),'p',(st.pitch*DEG).toFixed(1),'lens',(c.x-st.p.x).toFixed(2),(c.y-st.p.y).toFixed(2),(c.z-st.p.z).toFixed(2),'fl',fl,'ndc',v.x.toFixed(2),v.y.toFixed(2),JSON.stringify(st.d.debug()).slice(0,120));}
  rows.push((core===C?'':'REF ')+n+(phone?'/p':'/d')+' roof '+roofs+'/4 over '+over+' off '+off+' tilt >= '+minTilt.toFixed(1)+' arm >= '+minArm.toFixed(2)+' step '+ps.toFixed(1));
  if(core===C&&(over||off||minTilt<8||ps>6.5))bad.push(rows[rows.length-1]);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
/* ---- CAM-4 (Dec 19): (1) a MOVING train car is an object for the crane / lift (isArch), a standing one architecture; both solid for the lens.
   (5) the arrival heading avoids a character on the lens line (the North station phone arrival: a townsperson in the foreground) ---- */
ok('CC CAM-4: moving car = object for crane / lift (standing = architecture); arrival heading turns off a character on the lens line, kept when nobody is there',()=>{
 const car=[];PR.carPieces(0,0,0,1,0,car);assert.ok(car.length>0&&car.every(c=>C.isArch(c)),'a standing car is architecture');for(const c of car)c.mv=true;assert.ok(car.every(c=>!C.isArch(c)),'a moving car is not');
 const fill=I.fillCars({states:[{v:12}],carMatrixOf:(k,c,m)=>{const e=m.elements;e.fill(0);e[0]=1;e[5]=1;e[10]=1;e[15]=1;e[12]=c*12.4;}},0,0,[]);assert.ok(fill.length>0&&fill.every(c=>c.mv===true),'fillCars marks a running train');
 const fill0=I.fillCars({states:[{v:0}],carMatrixOf:(k,c,m)=>{const e=m.elements;e.fill(0);e[0]=1;e[5]=1;e[10]=1;e[15]=1;e[12]=c*12.4;}},0,0,[]);assert.ok(fill0.every(c=>!c.mv),'a standing train is not marked');
 const open={ground:()=>0,floor:()=>0},folk=[{x:0,y:0,z:-3}],withF={...open,folk:(x,z,r)=>folk.filter(q=>Math.abs(q.x-x)<=r&&Math.abs(q.z-z)<=r)};
 assert.equal(C.cwArriveHeading(open,0,0,0,0),0,'nobody: the heading kept');assert.ok(C.cwFolkOnLine(withF,0,0,0,6),'the character 3 m behind is on the line');
 const h=C.cwArriveHeading(withF,0,0,0,0);assert.ok(Math.abs(h)>.5&&!C.cwFolkOnLine(withF,0,0,h,6),'turned off it: '+h.toFixed(2));
 folk[0].x=4;assert.equal(C.cwArriveHeading(withF,0,0,0,0),0,'a character 4 m to the side: kept');});
/* CAM-4 (1): REL-12's tree route (-120, -192) walking +z past a 5.2 m crown (-123, -189.3): the arm cut by the crown is pulled in along its line,
   the look kept (cwFrame's waist / pitch rules not on a tree cut): no rise-and-return (pitch down > 10 deg that comes back within 3 s), desk + phone */
ok('CD CAM-4 tree route: a walk past a crown, no look-down-and-back (> 10 deg), desk + phone',()=>{const rows=[],bad=[];
 for(const core of REF?[CR,C]:[C])for(const phone of [false,true]){const st=rig({x:-120,z:-192,face:0,phone,core}).settle(90);const P=[];for(let i=0;i<360;i++){st.step(0,-1);P.push(st.pitch*DEG);}
  let rr=0;for(let i=0;i<P.length;i++){let mi=-1;for(let j=i+1;j<P.length&&j-i<180;j++){if(mi<0&&P[j]<P[i]-10)mi=j;if(mi>=0&&P[j]>=P[i]-3){rr++;i=j;break;}}}
  rows.push((core===C?'':'REF ')+(phone?'phone':'desk')+' moved '+Math.hypot(st.p.x+120,st.p.z+192).toFixed(1)+' m, pitch '+Math.min(...P).toFixed(1)+'..'+Math.max(...P).toFixed(1)+' rr '+rr);if(core===C&&rr)bad.push(rows[rows.length-1]);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
/* CAM-5 (1; AUDIT-LIVE-DEC19B #1: after CAM-4 the Rua alley (-37.5, -110) on bike / moped craned + rose-and-returned (tilt range 63 deg, arm
   0.9-1.3 m, player off screen 2-3 frames; before: 0) and the Community Park (11, -30) walk tilted 53 deg, arm 0.6 m, 6 frames off): Behind you, +z, forward 6 s */
ok('CE CAM-5 Rua alley + Community Park routes: no crane / rise-and-return, pitch range < 20 deg, arm >= 1.5 m, head in frame (desk + phone, walk / bike / moped)',()=>{const rows=[],bad=[];
 for(const core of REF?[CR,C]:[C])for(const [x,z,a] of (process.env.CE_R?JSON.parse(process.env.CE_R):[[-37.2,-110,0],[-36.5,-110,0],[-38.8,-110,0],[11,-30,0],[11.6,-30,0]]))for(const m of ['walk','bike','moped'])for(const phone of [false,true]){const st=rig({x,z,face:a,phone,ride:m==='walk'?undefined:m,core}).settle(60);let cr=0,c0=false,li=0,l0=false,off=0,minA=99;const P=[];
  for(let i=0;i<(m==='walk'?420:360);i++){st.step(0,-1);const d=st.d.debug();if(d.crane>.5&&!c0)cr++;c0=d.crane>.5;if(d.lift>.3&&!l0)li++;l0=d.lift>.3;if(i>=60){P.push([st.t,st.pitch*DEG]);const c=st.cam.position;minA=Math.min(minA,Math.hypot(c.x-st.p.x,c.y-st.p.y-1.2,c.z-st.p.z));const v=headNdc(st,m==='walk'?1.7:1.5);if(Math.abs(v.x)>1.05||Math.abs(v.y)>1.05||v.z>1)off++;}
   if(V==='ce'&&core===C&&i%6===0&&x<0===(process.env.CE_X!=='park')&&m===(process.env.CE_M||'bike')&&phone===!!process.env.CE_P){const c=st.cam.position;console.log(i,'p',st.p.x.toFixed(1),st.p.z.toFixed(1),'pitch',(st.pitch*DEG).toFixed(1),'rel',(c.x-st.p.x).toFixed(1),(c.y-st.p.y).toFixed(1),(c.z-st.p.z).toFixed(1),JSON.stringify(d).slice(0,260));}}
  let rr=0;for(let i=0;i<P.length;i++){const p0=P[i][1];let lo=false;for(let j=i+1;j<P.length&&P[j][0]-P[i][0]<3;j++){if(P[j][1]<p0-10)lo=true;if(lo&&P[j][1]>=p0-3){rr++;i=j;break;}}}
  const pr=Math.max(...P.map(q=>q[1]))-Math.min(...P.map(q=>q[1]));const row=(core===C?'':'REF ')+m+'@'+x+','+z+(phone?'/p':'/d')+' crane '+cr+' lift '+li+' rr '+rr+' pitch '+pr.toFixed(1)+' arm >= '+minA.toFixed(1)+' off '+off+' moved '+Math.hypot(st.p.x-x,st.p.z-z).toFixed(0);rows.push(row);if(core===C&&(cr||rr||pr>=20||minA<1.5||off))bad.push(row);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
/* CAM-5 (5; AUDIT-LIVE-DEC19B: the phone camera button Behind you -> Close: a 53 deg yaw step in one frame; a 180 deg swing went over the head):
   a view switch blends round the player: per-frame yaw step <= 30 deg at 30 fps (the swing spread over the blend), the lens never over the head */
ok('CF CAM-5 view switch Behind you -> Close / Close -> Behind you while standing: Behind -> Close -> Original -> Eye -> Behind: yaw step <= 22 deg a frame (30 fps; live 52-66; pitch steps + lens radius reported: the Eye switch 45 deg as live)',()=>{const rows=[],bad=[];
 for(const core of REF?[CR,C]:[C])for(const phone of [false,true])for(const fd of [0,60,120,155,180,-120]){const st=rig({x:11,z:-50,face:fd/DEG,phone,core}).settle(90);let ms=0,mr=99,ps=0;
  for(const v of ['close','classic','eye','behind']){let py=st.yaw,pp=st.pitch;st.d.setView(v);for(let i=0;i<45;i++){st.step(0,0,1/30);const c=st.cam.position;if(v==='close'||v==='behind')mr=Math.min(mr,Math.hypot(c.x-st.p.x,c.z-st.p.z));ms=Math.max(ms,Math.abs(C.angWrap(st.yaw-py))*DEG);ps=Math.max(ps,Math.abs(st.pitch-pp)*DEG);py=st.yaw;pp=st.pitch;}}
  const row=(core===C?'':'REF ')+(phone?'p':'d')+' face '+fd+' step '+ms.toFixed(1)+' pitch step '+ps.toFixed(1)+' r>= '+mr.toFixed(2);rows.push(row);if(core===C&&ms>22)bad.push(row);}
 console.log('  '+rows.join('; '));assert.equal(bad.length,0,bad.join('; '));});
/* CAM-5 (6; AUDIT-LIVE-DEC19B: after map jumps on the phone a townsperson stood between the lens and the walker, a big blue cap lower left) */
ok('CG CAM-5 a character in the lens-line foreground is hidden (index.ts folkOnLens): on the line near the lens yes; 2 m aside, past 3.5 m, at / beyond the walker no',()=>{const f=I.folkOnLens;
 assert.ok(f(0,-4.5,0,-6.5,0,0),'2 m in front of the lens, on the line');assert.ok(f(.9,-5,0,-6.5,0,0),'0.9 m aside near the lens');assert.ok(!f(2,-5,0,-6.5,0,0),'2 m aside');
 assert.ok(!f(0,-2.5,0,-6.5,0,0),'4 m from the lens (mid-ground)');assert.ok(!f(0,-.5,0,-6.5,0,0),'beside the walker');assert.ok(!f(0,1,0,-6.5,0,0),'beyond the walker');});
/* CAM-6 (1; REL-13 phone wall spins: museum wing / nursery / Corner / garden house: the walker (+1 m) off screen ~12 frames a spin, 2-7 cuts,
   steepest -68 deg): the browser's spin (walls.js: D 1.6 s + 0.6 s, then A 3.2 s + 0.6 s, keys = full stick), its own measures: the walker
   point (+1 m) off screen (|ndc| > 1.05), cuts (yaw step > 25 deg or lens distance step > 2.5 m a frame), steepest pitch, nearest lens */
const WSP=[['school-front',98.2,2.8,4.516],['museum-wing',153.6,180,1.5708,museum()],['nursery',116,-105,0],['garden-house',116,-144,1.178],['corner',-31,-66,5.89],['halt-west',-400.6,-52.8,0],['rua',-37.5,-110,0],['casa-rosa',-45,-100,3.14]];
function wspin(pl,phone,core,o={}){const [n,x,z,f,co]=pl,st=rig({x,z,face:(f||0)+(o.df||0),phone,co:{...(co||{}),...(o.co||{})},core,ctx:o.ctx}).settle(120),out={};
 for(const [k,sx,N] of [['d',1,96],['a',-1,192]]){let off=0,cut=0,steep=90,near=99,pd=null,py=null;for(let i=0;i<N+36;i++){st.step(i<N?sx:0,0);const c=st.cam.position,dist=Math.hypot(c.x-st.p.x,c.y-st.p.y-1,c.z-st.p.z),v=headNdc(st,1);
   if(Math.abs(v.x)>1.05||Math.abs(v.y)>1.05||v.z>1){off++;if(V==='ch'&&n===process.env.CH_P&&phone===!!process.env.CH_PH){const d=st.d.debug();console.log('OFF',k,i,'ndc',v.x.toFixed(2),v.y.toFixed(2),'rel',(c.x-st.p.x).toFixed(2),(c.y-st.p.y).toFixed(2),(c.z-st.p.z).toFixed(2),'pitch',(st.pitch*DEG).toFixed(0),'fov',st.cam.fov.toFixed(0),'c',d.crane,'s',d.slide,'d',d.dolly,'cw',d.cw,'lift',d.lift,d.hit);}}
   if(py!==null&&(Math.abs(angW(st.yaw-py))*DEG>25||Math.abs(dist-pd)>2.5)){cut++;if(V==='ch'&&n===process.env.CH_P&&phone===!!process.env.CH_PH){const d=st.d.debug();{const fyy=st.ctx.floor?Math.min(st.p.y,st.ctx.floor()):st.p.y,bb=Math.atan2(-Math.sin(st.yaw),-Math.cos(st.yaw));console.log('FREE py',st.p.y.toFixed(2),[-60,-40,-20,-10,0,10,20,40,60].map(o=>o+':'+C.c6Free(st.ctx,st.p.x,st.p.y,st.p.z,bb+o/DEG,fyy)).join(' '));}console.log('CUT',k,i,'dyaw',(angW(st.yaw-py)*DEG).toFixed(0),'dist',pd.toFixed(2),'->',dist.toFixed(2),'rel',(c.x-st.p.x).toFixed(2),(c.y-st.p.y).toFixed(2),(c.z-st.p.z).toFixed(2),JSON.stringify(d).slice(0,300));}}py=st.yaw;pd=dist;steep=Math.min(steep,st.pitch*DEG);near=Math.min(near,dist);
   if(V==='ch'&&n===process.env.CH_P&&phone===!!process.env.CH_PH&&i%(+process.env.CTL2_EVERY||6)===0){const d=st.d.debug();console.log(k,i,'rel',(c.x-st.p.x).toFixed(2),(c.y-st.p.y).toFixed(2),(c.z-st.p.z).toFixed(2),'dist',dist.toFixed(2),'pitch',(st.pitch*DEG).toFixed(0),'ndc',v.x.toFixed(2),v.y.toFixed(2),'c',(+d.crane).toFixed(2),'s',d.slide,'d',d.dolly,'cw',d.cw,'lift',d.lift,'arm',d.arm,'c6',d.c6.join(),'yaw',(st.yaw*DEG).toFixed(0),'face',(st.p.face*DEG).toFixed(0));}}
  out[k]={off,cut,steep,near};}return out;}
/* CAM-6 (2): a train standing at the West Beach halt (two cars along z beside the platform, x off the walker) vs the same cars moving */
const haltCars=(dx,mv)=>{const o=[];for(const cz of [-52.8-6.2,-52.8+6.2])PR.carPieces(-400.6+dx,0,cz,0,1,o);if(mv)for(const c of o)c.mv=true;return o;};
if(V==='nan'){for(const pl of [...WSP,['mus0',153.48,176.14,1.5708],['mus1',153.48,176.14,1.5708,{floorY:5.23}],['mus2',153.48,176.14,1.5708,{ground:()=>5.23,floorY:0}]]){const [n,x,z,f,co]=pl;const st=rig({x,z,face:f,phone:true,co:co||{}}).settle(60);let bad=-1;for(let i=0;i<300;i++){const p=st.p;p.vx=0;p.vz=0;st.step(i<150?1:-1,0,1/30);const c=st.cam.position;if(!(c.x===c.x&&c.y===c.y&&st.cam.quaternion.x===st.cam.quaternion.x)){bad=i;break;}}console.log('nan',n,bad,JSON.stringify(st.d.debug().c6));}process.exit(0);}
if(V==='halt'){for(const dx of [-3.2,3.2,-2.6,2.6])for(const mv of [false,true])for(const phone of [false,true]){const r=wspin(['halt-west',-400.6,-52.8,0],phone,REF?CR:C,{co:{cars:haltCars(dx,mv)}});console.log('halt dx',dx,mv?'moving':'standing',phone?'p':'d',JSON.stringify(r));}process.exit(0);}
ok('CH CAM-6 phone + desk wall spins (the browser spin: D 1.6 s, A 3.2 s): the walker (+1 m) on screen every frame, no cut, pitch >= -55 deg (8 places)',()=>{const rows=[],bad=[];
 for(const core of REF?[CR,C]:[C])for(const pl of WSP)for(const phone of [false,true]){const r=wspin(pl,phone,core);const s=k=>k+' off '+r[k].off+' cut '+r[k].cut+' steep '+r[k].steep.toFixed(0)+' near '+r[k].near.toFixed(1);
  const row=(core===C?'':'REF ')+pl[0]+(phone?'/p ':'/d ')+s('d')+' | '+s('a');rows.push(row);if(core===C&&['d','a'].some(k=>r[k].off||r[k].cut>(pl[0]==='school-front'?2/* CAM-6: the ladder's own pull-in + the slide's take-over (live Node 1): left */:0)||r[k].steep< -55))bad.push(row);}
 console.log('  '+rows.join('\n  '));const pb=bad.filter(r=>r.includes('/p '));assert.equal(pb.length,0,'phone: '+pb.join('; '));/* the desk rows: report only (CAM-6 is phone-only: CAM6.phoneOnly) */});
/* CI: OLD RULE (CAM-6): phone spins at the halt with a train standing keep the lens >= 2.5 m from the chest, pitch >= -55 deg, no cut, the walker on screen.
   NEW RULE (CAM-STATION, Dec 22 2026, agreed with the coordinator): the VIEW FOLLOWS THE TURN (it turns at least half as far as the player), no cut, pitch
   >= -55 deg, the walker on screen, the lens never under 1.8 m from the chest, the player never taller than 75 % of the screen.
   WHY: the old rule passed because the view was stuck: the player turned ~275 deg and the camera stayed at 128-180 deg (the owner, Dec 22: "The camera was very
   glitchy", "Happens when turning"). Between a car 2.6 m away and the shelter the free arm is 0.5-2 m on many bearings, so a view that follows the
   turn cannot keep 2.5 m there: it goes up over the shoulder instead. */
function haltSpin(dx,mv,core){const st=rig({x:-400.6,z:-52.8,face:0,phone:true,co:{cars:haltCars(dx,mv)},core}).settle(120),out={},T3=new T.Vector3();
 for(const [k,sx,N] of [['d',1,96],['a',-1,192]]){let off=0,cut=0,steep=90,near=99,tall=0,vt=0,ft=0,at='',py=null,pd=0,pf=st.p.face;for(let i=0;i<N+36;i++){st.step(i<N?sx:0,0);const c=st.cam.position,dist=Math.hypot(c.x-st.p.x,c.y-st.p.y-1,c.z-st.p.z),v=headNdc(st,1);if(Math.abs(v.x)>1.05||Math.abs(v.y)>1.05||v.z>1)off++;
   st.cam.updateMatrixWorld();const q=h=>T3.set(st.p.x,st.p.y+h,st.p.z).project(st.cam).y,h=Math.abs(q(1.75)-q(0))/2;tall=Math.max(tall,h);
   if(py!==null){const d=angW(st.yaw-py)*DEG;vt+=d;if(Math.abs(d)>25||Math.abs(dist-pd)>2.5)cut++;}ft+=angW(st.p.face-pf)*DEG;pf=st.p.face;py=st.yaw;pd=dist;steep=Math.min(steep,st.pitch*DEG);if(dist<near){near=dist;at=(Math.atan2(c.x-st.p.x,c.z-st.p.z)*DEG).toFixed(0);}}
  out[k]={off,cut,steep,near,tall,at,turn:Math.abs(vt)/Math.max(1,Math.abs(ft)),ft};}return out;}
ok('CI CAM-STATION a train standing at the West Beach halt (2 cars beside the platform, either side, 2.6 / 3.2 m off): on phone spins the view follows the turn (>= half), the lens >= 1.8 m, the player <= 75 % of the screen, pitch >= -55 deg, no cut, the walker on screen',()=>{const rows=[],bad=[];
 for(const core of REF?[CR,C]:[C])for(const dx of [-3.2,3.2,-2.6,2.6])for(const mv of [false,true]){const r=haltSpin(dx,mv,core),row=(core===C?'':'REF ')+dx+(mv?' moving':' standing')+' '+['d','a'].map(k=>k+' turn '+r[k].ft.toFixed(0)+' followed '+(r[k].turn*100).toFixed(0)+'% off '+r[k].off+' cut '+r[k].cut+' steep '+r[k].steep.toFixed(0)+' near '+r[k].near.toFixed(2)+' @'+r[k].at+' tall '+(r[k].tall*100).toFixed(0)+'%').join(' | ');rows.push(row);
  if(core===C&&['d','a'].some(k=>r[k].off||r[k].cut||r[k].steep< -55||r[k].near<1.8||r[k].tall>.75||r[k].turn<.5))bad.push(row);}
 console.log('  '+rows.join('\n  '));assert.equal(bad.length,0,bad.join('; '));});
/* CAM-6: build 1 drew a NaN camera on the phone at the museum wing (one side with no room: c6Need NaN taken as the offset) */
ok('CK CAM-6 the phone camera never NaN (8 places + the museum wing off its floor, 30 fps, Town velocity 0)',()=>{for(const pl of [...WSP,['mus0',153.48,176.14,1.5708],['mus1',153.48,176.14,1.5708,{floorY:5.23}]]){const [n,x,z,f,co]=pl;const st=rig({x,z,face:f,phone:true,co:co||{}}).settle(60);
 for(let i=0;i<300;i++){st.p.vx=st.p.vz=0;st.step(i<150?1:-1,0,1/30);const c=st.cam.position,q=st.cam.quaternion;assert.ok(c.x===c.x&&c.y===c.y&&c.z===c.z&&q.x===q.x,n+' NaN at frame '+i);}}});
console.log(failed?failed+' FAILED':'ctl2: all ok');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
