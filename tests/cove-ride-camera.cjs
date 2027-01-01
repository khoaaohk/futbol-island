#!/usr/bin/env node
// RIDE-SOFT (Dec 30 2026, ?cove=1; lib/town/camViews/rideSoft.ts): the lens of Behind you on a bike at 20 m/s over the cove's four steepest places.
// Straight rides in 16 directions through each, over the real ground, with the real camera director (core.ts, oneArm.ts), phone 30 and desktop 60 fps,
// "before" = the same ride without the softening. The ground and the bike are the same in both. usage: node tests/cove-ride-camera.cjs [-v]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),T=require('three');
const base=path.resolve(__dirname,'..'),seen=new Map(),at=p=>[p+'.ts',p+'.tsx',p+'/index.ts',p].find(q=>fs.existsSync(q)&&fs.statSync(q).isFile());
function load(f){f=path.resolve(base,f);if(seen.has(f))return seen.get(f).exports;const m={exports:{}};seen.set(f,m);if(f.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(f,'utf8'));return m.exports;}
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText)(m.exports,m,id=>id.startsWith('@/')?load(at(path.join(base,id.slice(2)))):id.startsWith('.')?load(at(path.resolve(path.dirname(f),id))):require(id));return m.exports;}
load('lib/town/shoreHills/island.ts');const Cv=load('lib/town/shoreHills/index.ts');globalThis.__fiCove=Cv;
const V=load('lib/town/venues.ts'),C=load('lib/town/camViews/core.ts'),R=load('lib/town/rideSurfacePose.ts'),RS=load('lib/town/rideSlope.ts');
const Soft=load('lib/town/camViews/rideSoft.ts');
const S=load('lib/town/shoreline.ts'),E=load('lib/town/elevation.ts'),land=(x,z)=>E.insidePolygon(S.ISLAND_SHORE,x,z)||Cv.standsOnHeadland(x,z),G=(x,z)=>V.fieldSurfaceHeight(x,z);
/* one straight ride through (x,z) heading a, past the real director, with the bike's own springs (null: the way leaves the land) */
function ride(x0,z0,a,{fps=30,phone=true,view='behind',soft=false,speed=20,from=25,to=25}={}){const dt=1/fps,ctx={ground:G,soil:G,floor:()=>py},cam=new T.PerspectiveCamera(40,phone?390/844:1.6,.5,500),d=C.createDirector(()=>ctx,{fast:true,ctl:'a2',one:true,pull:true}),sx=Math.sin(a),sz=Math.cos(a);
 const sus=RS.createRideSuspension(),sm=soft?Soft.createRideSoft():null,out={height:0,pitch:0,roll:0};let py=0,cg=NaN;const Q=[],tgt=new T.Vector3();let s=-from,first=true;const pos=()=>[x0+sx*s,z0+sz*s];
 for(let i=0;i<fps*1.5||s<to;i++){const go=i>=fps*1.5;if(go)s+=speed*dt;const [x,z]=pos();if(!land(x,z))return null;R.rideSlopePose('bike',x,z,a,G,0,out);const su=sus.update(dt,out.height,out.pitch);py=Math.max(su.y,out.height-.02);
  let cy=py,so=0;if(sm)so=sm.update(dt,true,x,z,py,go?sx*speed:0,go?sz*speed:0,G);
  d.unlay(cam);d.pre(cam);if(!(Math.abs(cg-py)<=4))cg=py;cg+=(py-cg)*(1-Math.exp(-dt*6));tgt.set(x+(phone?16:18),23+cg+(phone?1:0),z+(phone?33:30));if(first){cam.position.copy(tgt);first=false;}else{cam.position.lerp(tgt,1-Math.exp(-dt*(phone?20:4)));if(phone){const lag=cam.position.distanceTo(tgt);if(lag>1.2)cam.position.lerp(tgt,1-1.2/lag);}}
  cam.lookAt(cam.position.x-16,cam.position.y-23,cam.position.z-33);
  d.post(cam,{dt,px:x,py,soft:so,pz:z,face:a,vx:0,vz:0,jv:go?speed:0,bits:0,reduced:false,phone,lowFar:150,camFar:300,ride:true,lift:0,alt:0});d.end(cam);if(i===0)d.setView(view,true);if(i===1)d.axesNow(0,-1);if(go)d.stickInput(0,-1);
  if(go){cam.updateMatrixWorld();const c=cam.position,f=cam.getWorldDirection(new T.Vector3()),n=y=>new T.Vector3(x,py+y,z).project(cam).y;Q.push({s,x,z,py,cy:py+so,y:c.y,pit:Math.asin(f.y)*57.3,clr:c.y-G(c.x,c.z),foot:n(0),head:n(1.7)});}}
 return Q;}

const meas=(Q,fps)=>{const k=Math.max(1,Math.round(.06*fps)),m={body:0,cam:0,kick:0,pitch:0,clear:9,foot:9,head:-9};for(let i=0;i<Q.length;i++){const q=Q[i];m.clear=Math.min(m.clear,q.clr);m.foot=Math.min(m.foot,q.foot);m.head=Math.max(m.head,q.head);if(i>=k){m.body=Math.max(m.body,Math.abs(q.py-Q[i-k].py));m.cam=Math.max(m.cam,Math.abs(q.y-Q[i-k].y));}if(i>=2*k)m.kick=Math.max(m.kick,Math.abs(q.y-2*Q[i-k].y+Q[i-2*k].y));if(i)m.pitch=Math.max(m.pitch,Math.abs(q.pit-Q[i-1].pit));}return m;};
/* the most the lens may move in 60 ms, and how much that may change from one 60 ms to the next (m) */
const PLACES=[[27,229,.42,.12],[4,210,.52,.26],[-4,214,.72,.28],[26,151,.22,.1]];let n=0;
for(const [phone,fps] of [[true,30],[false,60]])for(const [x,z,cam,kick] of PLACES){const w=[{},{}];let rides=0;for(let i=0;i<16;i++){const pair=[false,true].map(soft=>ride(x,z,i*Math.PI/8,{phone,fps,soft,from:16,to:14}));if(!pair[0])continue;rides++;assert.deepEqual(pair[1].map(q=>q.py),pair[0].map(q=>q.py),'the bike itself rides as before');
  pair.forEach((Q,s)=>{const m=meas(Q,fps);for(const c in m)w[s][c]=w[s][c]===undefined?m[c]:c==='clear'||c==='foot'?Math.min(w[s][c],m[c]):Math.max(w[s][c],m[c]);});}
 const [a,b]=w,at=`(${x},${z}) ${phone?'phone':'desktop'}`;console.log(`${at}: ${rides} ways; lens a 60 ms ${a.cam.toFixed(2)} -> ${b.cam.toFixed(2)} m, its change ${a.kick.toFixed(2)} -> ${b.kick.toFixed(2)}, look ${a.pitch.toFixed(2)} -> ${b.pitch.toFixed(2)} deg a picture, over the ground at least ${a.clear.toFixed(2)} -> ${b.clear.toFixed(2)} m`);
 assert(rides>=4);assert(b.cam<=cam&&b.cam<a.cam*.7,at+' height '+b.cam);assert(b.kick<=kick&&b.kick<a.kick*.5,at+' kick '+b.kick);assert(b.pitch<=a.pitch+.01,at+' look '+b.pitch);assert(b.clear>=.5,at+' clear of the ground '+b.clear);assert(b.foot>-1&&b.head<.6,at+' the player in the picture '+b.foot+' '+b.head);n+=7;}
/* level ground, and every place outside: nothing at all; a stop and a take-off let go without a jump */
{const s=Soft.createRideSoft(),flat=()=>1.2;for(let i=0;i<200;i++)assert.equal(s.update(1/60,true,i*.33,0,1.2,20,0,flat),0,'level street');
 const c=Soft.createRideSoft();for(let i=0;i<200;i++)assert.equal(c.update(1/60,false,i*.33,0,Math.sin(i*.1)*3,20,0,()=>{throw new Error('the ground was read off the cove');}),0,'outside the cove, on foot');
 const h=x=>Math.max(0,Math.min(6,(x-10)*.8)),j=Soft.createRideSoft();let x=0,o=0,most=0,y=0;for(let i=0;i<240;i++){const air=i>=50;x+=20/60;y=air?y+.05:h(x);const q=j.update(1/60,!air,x,0,y,20,0,h);if(i)most=Math.max(most,Math.abs(q-o));o=q;if(i===80)assert(Math.abs(o)<.15,'half a second after take-off it follows the bike: '+o);}assert.equal(o,0);assert(most<.35,'no step: '+most);n+=5;}
/* wiring: only with the cove's switch, on ground rides, not in the air or under water; without it the old numbers, bit for bit */
{const src=fs.readFileSync(path.join(base,'lib/town/camViews/index.ts'),'utf8'),K=load('lib/town/shoreHills/gate.ts').COVE_KEY;assert(src.includes(`(globalThis as {${K}?:Box4|null}).${K}?.COVE_BOX`)&&src.includes('if(!b||!soil)return 0;'),'index.ts asks for the cove');assert(/fr\.soft=rideLift\(dt,TRICK_RIDES\.has\([^;]*<TRICK_LIFT&&!\(fr\.bits&3\)\);/.test(src));for(const [x,z] of PLACES)assert(x>Cv.COVE_BOX.minX&&x<Cv.COVE_BOX.maxX&&z>Cv.COVE_BOX.minZ&&z<Cv.COVE_BOX.maxZ);
 assert(!/^import/m.test(fs.readFileSync(path.join(base,'lib/town/camViews/rideSoft.ts'),'utf8')),'nothing of it in the first download');n+=4;}
console.log('cove-ride-camera: ok,',n,'checks');
