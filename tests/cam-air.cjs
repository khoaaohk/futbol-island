// GROUND-4 (Dec 23 2026; owner: "no camera kicks"): the camera in the air. 1. A parachute coming down 200 m over a hut: the hut was "a wall right behind the head"
// and the lens swung round (2.8 m and 6 deg in a frame). 2. Coming down over a slope the ground cut 2.4 m off the arm in one frame. Node: node tests/cam-air.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript'),T=req('three');
let bad=0;const ok=(n,f)=>{try{const s=f();console.log('ok   '+n+(s?' ('+s+')':''));}catch(e){bad++;console.log('FAIL '+n+'\n  '+String(e&&e.message||e).slice(0,400));}};
const V=vm.createContext({console,Math,Set,Map,WeakMap,Float64Array,Float32Array,URLSearchParams,location:{search:''}}),DEG=180/Math.PI;
const load=(f,ref)=>{const src=ref?require('node:child_process').execSync('git show '+ref+':'+f,{cwd:base,maxBuffer:1e8}).toString():fs.readFileSync(path.join(base,f),'utf8'),mod={exports:{}};
 vm.runInContext('(function(exports,module,require){'+ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText+'\n})',V)(mod.exports,mod,id=>{if(id==='./oneArm')return load('lib/town/camViews/oneArm.ts',ref);throw new Error('no import '+id);});return mod.exports;};
const C=load('lib/town/camViews/core.ts',process.env.REF||undefined);
/** fly: at(t) = the flyer's place; the largest step of the lens round the flyer in a frame (m, deg), the least height over the ground */
function fly({boxes=[],ground=()=>0,at,secs,phone,chute,dt=1/30}){const cam=new T.PerspectiveCamera(66,phone?390/844:1.6,1,2000);let fl=0;const ctx={obs:C.boxGrid(boxes),walls:C.boxGrid([]),roofs:C.boxGrid([]),ground,floor:()=>fl};
 const d=C.createDirector(()=>ctx,{fast:true,ctl:'c',one:true,pull:true});d.setView?.('behind');let L=null,m={step:0,turn:0,low:99,at:0};
 for(let i=0;i<secs/dt;i++){const t=i*dt,p=at(t);fl=ground(p.x,p.z);cam.position.set(p.x+16,p.y+24,p.z+33);cam.lookAt(p.x,p.y+1,p.z);
  d.pre?.(cam);d.post(cam,{dt,px:p.x,py:p.y,pz:p.z,face:0,vx:p.vx||0,vz:p.vz||0,bits:1,reduced:false,phone,lowFar:160,alt:p.y-fl,chute:!!chute&&t>=chute});
  const q={x:cam.position.x-p.x,y:cam.position.y-p.y,z:cam.position.z-p.z,a:Math.atan2(cam.position.x-p.x,cam.position.z-p.z)};
  if(L&&t>1.5){const s=Math.hypot(q.x-L.x,q.y-L.y,q.z-L.z),a=Math.abs(Math.atan2(Math.sin(q.a-L.a),Math.cos(q.a-L.a)))*DEG;if(s>m.step){m.step=s;m.at=t;}m.turn=Math.max(m.turn,a);m.low=Math.min(m.low,cam.position.y-ground(cam.position.x,cam.position.z));}
  m.len=Math.hypot(q.x,q.y-1.6,q.z);L=q;d.end(cam);}
 return m;}
const say=m=>`${m.step.toFixed(2)} m, ${m.turn.toFixed(1)} deg a frame`;
for(const phone of [true,false]){const n=phone?'phone':'desktop';
 ok(n+': a parachute 200 m over a hut: the lens as over open grass',()=>{const at=t=>({x:0,y:t<2?205+3*t*t:217-9*(t-2),z:0}),hut=[{x:0,z:-.5,w:6,d:6},{x:4,z:0,w:3,d:3,top:4}],a=fly({at,secs:7,phone,chute:2}),b=fly({at,secs:7,phone,chute:2,boxes:hut});assert.ok(Math.abs(a.step-b.step)<.02&&b.turn<1&&Math.abs(a.len-b.len)<.1&&b.len>15,'open '+say(a)+' | hut '+say(b));return say(b);});
 for(const [name,k] of [['a slope of 25 deg',.47],['a slope of 40 deg',.84]])ok(n+': coming down with '+name+' behind: no kick, never in the ground',()=>{const ground=(x,z)=>Math.max(0,-z)*k,at=t=>({x:0,y:Math.max(.1,22-6*t),z:0}),m=fly({ground,at,secs:5,phone});assert.ok(m.step<1&&m.turn<12,say(m)+' at '+m.at.toFixed(2));assert.ok(m.low>=.25,'lens '+m.low.toFixed(2)+' m over the ground');return say(m)+', lowest '+m.low.toFixed(2);});
 ok(n+': coming down in front of a ledge 8 m high',()=>{const ground=(x,z)=>z<-3?8:0,at=t=>({x:0,y:Math.max(.1,22-6*t),z:0}),m=fly({ground,at,secs:5,phone});assert.ok(m.low>=.25,'lens '+m.low.toFixed(2)+' over the ground');assert.ok(m.step<1.9,say(m));return say(m)+', lowest '+m.low.toFixed(2);});}
// 3. The camera button while Close stands raised over a building in the way: 4.4 m on the press, 6.1 m when the swing was over.
for(const phone of [true,false])for(const to of ['classic','behind'])ok((phone?'phone':'desktop')+': Close, raised over a house, to '+to+': starts and ends without a jump',()=>{const cam=new T.PerspectiveCamera(40,phone?390/844:1.6,1,500),house={x:6,z:12,w:9,d:9,floor:0,top:14},ctx={obs:C.boxGrid([]),walls:C.boxGrid([house]),roofs:C.boxGrid([]),ground:()=>0,floor:()=>0},d=C.createDirector(()=>ctx,{fast:true,ctl:'c',one:true,pull:true});
 const dt=1/30,st=[];let L=null,up=0;d.setView('close');for(let i=0;i<210;i++){if(i===120){up=L.y;d.setView(to);}cam.fov=40;cam.position.set(16,24.6,33);cam.lookAt(0,1.6,0);d.pre(cam);d.post(cam,{dt,px:0,py:0,pz:0,face:0,vx:0,vz:0,bits:0,reduced:false,phone,lowFar:160,alt:0});const q=cam.position.clone();if(L&&i>=119)st.push(q.distanceTo(L));L=q;d.end(cam);}
 assert.ok(up>17,'Close did not rise: '+up.toFixed(1));let j=0;for(let i=1;i<st.length;i++)j=Math.max(j,Math.abs(st[i]-st[i-1]));assert.ok(st[1]<.6&&j<1.6,`first frame ${st[1].toFixed(2)} m, the largest change of pace ${j.toFixed(2)} m a frame`);return `first ${st[1].toFixed(2)}, largest change of pace ${j.toFixed(2)} m a frame`;});
// 4. The sand castle's one-time hook on the scene put back the hook it remembered: the camera's own (the plane behind the player's back), put on in between, was gone
// for the rest of the visit, and railings and sills behind the player were drawn over them.
const hook=(ref)=>{const src=(ref?require('node:child_process').execSync('git show '+ref+':lib/sand/sandIsland.ts',{cwd:base,maxBuffer:1e8}).toString():fs.readFileSync(path.join(base,'lib/sand/sandIsland.ts'),'utf8')),a=src.indexOf('const warm=('),b=src.indexOf(' const ensure=',a);assert.ok(a>0&&b>a);
 const n={base:0,cam:0,made:0},scene={onBeforeRender(){n.base++;}},camera={},ports={scene,camera,renderer:{compileAsync(){n.made++;return {then(){}};}}},code=ts.transpileModule('let ready;'+src.slice(a,b)+';compiled({});',{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;new Function('ports','setTimeout','clearTimeout','T',code)(ports,()=>0,()=>{},T);
 const was=scene.onBeforeRender;scene.onBeforeRender=function(...x){was.apply(this,x);n.cam++;};for(let i=0;i<5;i++)scene.onBeforeRender(0,0,camera);return n;};
ok('the camera hook put on after the sand castle\'s one stays, and the castle is made once',()=>{const n=hook(process.env.REF);assert.equal(n.cam,5);assert.equal(n.base,5);assert.equal(n.made,1);});
process.exit(bad?1:0);
