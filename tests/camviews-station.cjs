#!/usr/bin/env node
// camviews-station (CAM-STATION, Dec 22 2026; the owner on a phone: "walking around the stations ... The camera was very glitchy", "Happens when turning").
// The drawn frames (60 fps) of a player turning at all 7 stations / halts, with and without a standing train, phone portrait: spin, curve, finger turn, weave;
// and that nothing changed away from the railway, nor on desktop. CAMST_REF=1 runs the release's core.ts (05db9e717) instead: it fails (the before numbers).
// Uses the Node island + rig of tests/camviews-fix10.cjs.
const fs=require('node:fs'),path=require('node:path'),M=require('node:module');
const t=fs.readFileSync(path.join(__dirname,'camviews-fix10.cjs'),'utf8').split('\n'),n=t.findIndex(l=>l.startsWith('if(process.env.FIX10_TRACE)'));
const body=String.raw`
const {createRooftopTravel}=load('lib/town/rooftopTravel.ts');
const mkRoof=()=>createRooftopTravel([...W.buildings,...W.walkSurfaces],W.obstacles,()=>undefined,W.roofObstacles,(x,z,from)=>TL.trainWalkHeight(x,z,from),W.landingExclusions,W.canopies);
let RTP=null;try{RTP=mkRoof();}catch(e){console.log('no roof',e.message);}
const surf=(x,z,from)=>RTP.surface(x,z,from);
/* the camera ctx as index.ts armCtx with the game's walkable surface; st.y = the walker's floor */
function ctxReal(o={}){const G={from:1,floor:0};const onS=(x,z,y)=>W.canopies.some(c=>Math.abs(c.height-y)<.6&&Math.abs(x-c.x)<=c.w/2&&Math.abs(z-c.z)<=c.d/2);
 const c=mkCtx({...o,ground:(x,z)=>Math.max(0,surf(x,z,-Infinity))});c.ground=(x,z)=>{let y=surf(x,z,G.from);if(y>G.floor+.8&&onS(x,z,y))y=G.floor;return y;};c.floor=()=>G.floor;c.canopy=C.boxGrid(load('lib/town/camViews/awnings.ts').awningBoxes());/* the comic look's awnings, as index.ts armCtx: four stations have one, 1.7 m over the platform */c.folk=()=>[];c.vehicle=()=>false;c.G=G;return c;}
/* the production frame: vx = vz = 0 (__fi2.velocity is dev-only), jv = Town's speed; ctl a2 (the game default) */
function game(ctx,p0,asp,o={}){const cam=new T.PerspectiveCamera(40,asp,1,500),d=(o.CD||CD).createDirector(()=>ctx.cur?ctx.cur():ctx,{fast:true,ctl:'a2'});const p={face:0,...p0},tgt=new T.Vector3();let first=true,ax={c:d.ax.c,s:d.ax.s};const dt=o.dt||1/60,phone=asp<1;
 const solid=o.solid||((x,z)=>{const y=p.y;return ctx.obsAll.query(x,z,.45).some(B=>{const fl=B.floor??-1,tp=B.top??(y+2.4);return tp>y+.3&&fl<y+1.6&&Math.abs(x-B.x)<B.w/2+.35&&Math.abs(z-B.z)<B.d/2+.35;});});
 const draw=(sp)=>{if(o.fixY===undefined){ctx.G.from=p.y+1;ctx.G.floor=surf(p.x,p.z,ctx.G.from);}d.pre(cam);tgt.set(p.x+18,p.y+23,p.z+30);if(first){cam.position.copy(tgt);first=false;}else cam.position.lerp(tgt,1-Math.exp(-dt*4));cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:p.face,vx:0,vz:0,jv:sp,bits:0,reduced:false,phone,lowFar:160});d.end(cam);};
 if(o.fixY===undefined)p.y=surf(p.x,p.z,p.y+.6);draw(0);d.setView('behind',true);
 return {cam,d,p,step(sx=0,sy=0,drag=0){let sp=0;const m=Math.hypot(sx,sy);if(m>.12){const mm=Math.max(1,m);let ix=(sx*ax.c+sy*ax.s)/mm,iz=(-sx*ax.s+sy*ax.c)/mm;const V=SPEED*dt,nx=p.x+ix*V,nz=p.z+iz*V;const st=solid(p.x,p.z);
    if(st||!solid(nx,nz)){p.x=nx;p.z=nz;}else if(!solid(nx,p.z))p.x=nx;else if(!solid(p.x,nz))p.z=nz;sp=SPEED*Math.hypot(ix,iz);if(Math.hypot(ix,iz)>.01)p.face=Math.atan2(ix,iz);p.y=o.fixY??Math.max(surf(p.x,p.z,p.y+.6),p.y-6*dt);}
   else{const f=d.faceNow&&d.faceNow();if(f!==undefined)p.face=f;}
   if(drag)d.orbitBy(drag,true);else if(o.dragging)d.orbitBy(0,false);
   draw(sp);const r=d.stickInput(sx,sy);ax={c:r.c,s:r.s};return cam;}};}
const solidIdx=(extra=[],cars=[])=>C.boxGrid([...W.walls,...W.obstacles,...extra,...cars]);
/* per frame: lens relative to the walker. jump = the change not explained by the rigid turn (view heading h) : |rel_t - R(dh) rel_t-1| */
function rec(g,q){const c=g.cam.position,p=g.p,D=g.d.debug();const f=new T.Vector3();g.cam.getWorldDirection(f);const s=share(g.cam,p);
 q.push({out:chestOut(g.cam,p),x:c.x-p.x,y:c.y-p.y,z:c.z-p.z,h:D.h,yaw:Math.atan2(f.x,f.z),pit:Math.asin(f.y),px:p.x,py:p.y,pz:p.z,L:Math.hypot(c.x-p.x,c.y-p.y-1.6,c.z-p.z),share:s,D,cx:c.x,cy:c.y,cz:c.z,face:p.face});}
/* measured on what is DRAWN: pop = the arm's length in one frame; kick = the change of the view's turn rate in one frame (deg/s per frame); rev = frames the view turns AGAINST a held turn; pump = in-out swings > 0.5 m; lag = heading - view */
function measure(q,dt=1/60,want=0){const r={pop:0,popN:0,kick:0,kickN:0,step:0,rev:0,revDeg:0,stall:0,pump:0,lag:0,off:0,minL:99,n18:0,near:99,maxShare:0,at:-1,ty:0,vk:0,vkN:0};let ext=q[0].L,dir=0,pw=null,pv=null;
 for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],dy=angW(b.yaw-a.yaw)*DEG,dL=b.L-a.L;r.step=Math.max(r.step,Math.abs(dy));if(Math.abs(dL)>r.pop){r.pop=Math.abs(dL);r.at=i;}if(Math.abs(dL)>.3)r.popN++;
  if(pw!==null){const k=Math.abs(dy-pw);r.kick=Math.max(r.kick,k);if(k>2)r.kickN++;}pw=dy;
  if(want&&dy*want<-.15){r.rev++;r.revDeg+=Math.abs(dy);}if(want&&i>30&&Math.abs(dy)<.3)r.stall++;
  const v=[b.x-a.x,b.y-a.y,b.z-a.z];if(pv){const k=Math.hypot(v[0]-pv[0],v[1]-pv[1],v[2]-pv[2]);r.vk=Math.max(r.vk,k);if(k>.25)r.vkN++;}pv=v;
  if(dir>=0&&b.L<ext-.5){if(dir>0)r.pump++;dir=-1;ext=b.L;}else if(dir<=0&&b.L>ext+.5){if(dir<0)r.pump++;dir=1;ext=b.L;}else if(dir>0?b.L>ext:dir<0?b.L<ext:false)ext=b.L;
  r.lag=Math.max(r.lag,Math.abs(angW(b.yaw-b.h))*DEG);r.minL=Math.min(r.minL,b.L);{const nc=Math.hypot(b.x,b.y-1,b.z);r.near=Math.min(r.near??99,nc);if(nc<1.795)r.n18=(r.n18||0)+1;}r.maxShare=Math.max(r.maxShare,b.share);if(b.out)r.off++;}
 return r;}
const chestOut=(cam,p)=>{cam.updateMatrixWorld();const v=new T.Vector3(p.x,p.y+1.35,p.z).project(cam);return Math.abs(v.x)>.98||Math.abs(v.y)>.98||v.z>1;};


const REFC=(()=>{const f=path.join(base,'lib/town/camViews/core.ts'),code=ts.transpileModule(require('node:child_process').execSync('git show 05db9e717:lib/town/camViews/core.ts',{cwd:base,maxBuffer:1<<26}).toString(),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,mod={exports:{}};
 vm.runInContext('(function(exports,module,require){'+code+'\n})',context)(mod.exports,mod,id=>id==='three'?T:id.startsWith('.')?load(path.resolve(path.dirname(f),id)):req(id));assert.ok(!mod.exports.stationCam&&C.stationCam,'the release and the new camera are two different files');return mod.exports;})(),OLD=process.env.CAMST_REF==='1';
const ACTS={spin:[()=>[1,0,0],-1],curve:[()=>[.7,-.7,0],-1],finger:[()=>[0,0,.03],-1],weave:[i=>Math.floor(i/40)%2?[.8,-.6,0]:[-.8,-.6,0],0]};
const free=(ctx,q,y)=>!ctx.obsAll.query(q.x,q.z,.45).some(B=>(B.top??9)>y+.3&&(B.floor??-1)<y+1.6&&Math.abs(q.x-B.x)<B.w/2+.35&&Math.abs(q.z-B.z)<B.d/2+.35);
for(const st of STATIONS)ok('ST '+st.id+': turning on a phone, no train / a train standing: the view never kicks, never leaves the player, follows the turn',()=>{const T={kickN:0,kick:0,pop:0,rev:0,off:0,near:99,steep:90,tall:0,n:0,slow:1};
 for(const train of [0,1]){const cars=train?standingCars(st):[],ctx=ctxReal({cars});ctx.obsAll=solidIdx([],cars);
  for(const [u,v] of [[0,3.6],[8,5],[-8,2.8],[8,2.4]]){const q=P(st,u,v),y=surf(q.x,q.z,st.top+.6);if(!free(ctx,q,y))continue;
   for(const an in ACTS){const [f,w]=ACTS[an],g=game(ctx,{x:q.x,z:q.z,y,face:Math.atan2(st.tx,st.tz)+.4},390/844,{CD:OLD?REFC:C,dragging:an==='finger'}),Q=[];for(let i=0;i<60;i++)g.step();for(let i=0;i<160;i++){g.step(...f(i));rec(g,Q);}
    const m=measure(Q,1/60,w);let vy=0,vh=0;for(let i=1;i<Q.length;i++){vy+=angW(Q[i].yaw-Q[i-1].yaw);vh+=angW(Q[i].h-Q[i-1].h);T.steep=Math.min(T.steep,Q[i].pit*DEG);}if(w)T.slow=Math.min(T.slow,vy/vh);T.kickN+=m.kickN;T.kick=Math.max(T.kick,m.kick);T.pop=Math.max(T.pop,m.pop);T.rev+=m.rev;T.off+=m.off;T.near=Math.min(T.near,m.near);T.n+=Q.length;}}}
 console.log('     '+T.n+' frames: kicks > 2 deg '+T.kickN+' (max '+T.kick.toFixed(1)+'), biggest arm step '+T.pop.toFixed(2)+' m, against the turn '+T.rev+', chest off screen '+T.off+', nearest '+T.near.toFixed(2)+' m, steepest '+T.steep.toFixed(0)+' deg, least followed '+(T.slow*100).toFixed(0)+' %');
 assert.ok(T.n>2000);assert.ok(T.kickN<=2&&T.kick<=2.5,'kicks');assert.equal(T.off,0,'off screen');assert.ok(T.pop<=3,'arm step '+T.pop);assert.ok(T.near>=1.2,'near '+T.near);assert.ok(T.steep>=-55,'steep '+T.steep);assert.ok(T.slow>=.5,'followed '+T.slow);assert.ok(T.rev<=T.n*.06,'against '+T.rev);});
/* everywhere else: the release's camera to the bit */
for(const asp of [390/844,1440/900])ok('ELSEWHERE '+(asp<1?'phone':'desktop')+': away from the railway the lens is the release\'s (0 m difference)',()=>{let n=0,worst=0;for(const pl of [...PLACES.filter(p=>!['st','train'].includes(p[3])),...OPEN10].slice(0,14)){const {ctx,y}=ctxFor(pl),q0=standAt(pl[1],pl[2],y);ctx.G={from:y+1,floor:y};ctx.floor=()=>y;ctx.obsAll={query:()=>[]};
 if(ctx.obs.query(q0.x,q0.z,22).some(o=>o.train))continue;const A=[REFC,C].map(CDv=>game(ctx,{x:q0.x,z:q0.z,y,face:1},asp,{CD:CDv,fixY:y,solid:(x,z)=>blockedAt(x,y,z,.4)}));for(let i=0;i<130;i++){const v=i<30?[0,0]:i<80?[1,0]:[-.7,-.7],a=A[0].step(...v),b=A[1].step(...v);worst=Math.max(worst,a.position.distanceTo(b.position));n++;}}
 console.log('     '+n+' frames, worst '+worst);assert.ok(n>800);assert.equal(worst,0);});
/* desktop at a station: unchanged too (the station camera is phone portrait) */
ok('DESKTOP at the stations: the release\'s camera',()=>{let worst=0;for(const st of STATIONS.slice(0,3)){const ctx=ctxReal({cars:[]});ctx.obsAll=solidIdx();const q=P(st,8,5),A=[REFC,C].map(CDv=>game(ctx,{x:q.x,z:q.z,face:1},1.6,{CD:CDv}));for(let i=0;i<100;i++)worst=Math.max(worst,A[0].step(1,0).position.distanceTo(A[1].step(1,0).position));}assert.equal(worst,0);});
console.log(failed?'\n'+failed+' FAILED'  :'\nall camviews-station checks passed');process.exit(failed?1:0);
})().catch(e=>{console.error(e);process.exit(1);});`;
process.env.FIX10_CTL='a2';const m=new M(__filename);m.filename=__filename;m.paths=M._nodeModulePaths(__dirname);m._compile(t.slice(1,n).join('\n')+body,__filename);
