// The detailed sea creatures (lib/graphics/seaCreatures.ts, seaCreaturesKit.ts; Dec 23 2026, switch sea_surf).
// 1 switch off: the animals are the ones they were (geometry, material, movement), the kit is never asked for. 2 sizes and shapes (metres, closed
// surfaces, normals that point out). 3 triangles: near, far, by heat tier and distance; draws as before. 4 the near mesh lies on the far one when it is
// exchanged. 5 no jumps: whales and mantas over several minutes, step by step. 6 the kit stays out of the first download.
//    usage: node tests/sea-creatures.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
(async()=>{
 const utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 const loader=(search,asked=[])=>{const cache=new Map(),storage={getItem:()=>null,setItem(){},removeItem(){}};
  const sandbox={console:{log(){},warn(){},error:console.error,info(){}},Math,URLSearchParams,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,WeakSet,Date,JSON,Array,Object,Promise,Number,String,Symbol,Error,
   window:{matchMedia:()=>({matches:false}),location:{search},localStorage:storage,addEventListener(){},devicePixelRatio:1},location:{search},localStorage:storage,navigator:{userAgent:'node'},document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({data:new Uint8ClampedArray(4),addColorStop(){}})}),style:{}}),addEventListener(){}},setTimeout,clearTimeout,queueMicrotask,process:{env:{}}};
  const resolve=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);};
  const load=file=>{asked.push(path.basename(file));if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
   const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,jsx:ts.JsxEmit.React}}).outputText;
   vm.runInNewContext(out,{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
  return rel=>load(path.join(base,rel));};
 let checks=0;const ok=(name,fn)=>{fn();checks++;console.log('ok   '+name);};
 const askedOff=[],OFF=loader('?look=comic',askedOff),ON=loader('?look=comic&sea_surf=1');
 ON('lib/graphics/seaSurf.ts').SEA_SURF.m=ON('lib/graphics/seaSurfText.ts');const K=ON('lib/graphics/seaCreaturesKit.ts');ON('lib/graphics/seaCreatures.ts').CREATURES.kit=K;
 const heat=ON('lib/graphics/heatTier.ts'),every={intersectsSphere:()=>true},tris=g=>(Number.isFinite(g.drawRange.count)?g.drawRange.count:(g.index?g.index.count:g.getAttribute('position').count))/3;
 const loop={id:'t',speed:.8,points:Array.from({length:96},(_,i)=>({x:Math.cos(i/96*Math.PI*2)*40,z:Math.sin(i/96*Math.PI*2)*14}))};

 ok('switch off: the old whales and mantas, and nobody asks for the kit',()=>{
  const W=OFF('lib/graphics/whaleShark.ts');for(const kind of ['whale-shark','humpback']){const w=W.createWhaleShark(new T.Scene(),{loop,kind});assert.equal(w.actor,null);assert.match(w.mesh.material.customProgramCacheKey(),/-3d-comic$/);assert.equal(w.mesh.geometry.index,null);
   // the old depth, second by second
   const D=w.mesh,dep=kind==='humpback'?OFF('lib/graphics/humpback.ts').HUMP_DEPTH:W.WHALE_DEPTH;for(let i=0;i<200;i++){w.update(.05,false,every,{x:0,z:0});const want=-.43-dep.backTop-(dep.mean+dep.bob*Math.sin(w.state.clock*dep.rate));assert.ok(Math.abs(D.position.y-want)<1e-9);}}
  const m=OFF('lib/graphics/cayMantas.ts').createCayMantas(new T.Scene(),{phone:false});for(const r of m.islands)assert.equal(tris(r.under.geometry),92);
  assert.ok(!askedOff.includes('seaCreaturesKit.ts'));});

 ok("the title's stand-in for the humpback: the real one's program and corners, a name of the first-draw list, nothing to see",()=>{
  const p=K.humpbackProgram(),r=ON('lib/graphics/whaleShark.ts').createWhaleShark(new T.Scene(),{loop,kind:'humpback',name:'open-sea-humpback-main-south'}).mesh,rm=[r.material].flat()[0];
  const lay=g=>Object.entries(g.attributes).map(([n,a])=>[n,a.array.constructor.name,a.itemSize,a.normalized].join()).sort().join(' '),text=m=>{const s={uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader};m.onBeforeCompile(s);return s.vertexShader+s.fragmentShader;};
  assert.equal(lay(p.geometry),lay(r.geometry));assert.ok(lay(p.geometry).includes('aSkin'));assert.equal(p.material.customProgramCacheKey(),rm.customProgramCacheKey());assert.equal(text(p.material),text(rm));
  for(const k of Object.keys(rm))if(!/^(?:uuid|id|name|version|userData|color|depthFunc|_listeners|onBeforeCompile|customProgramCacheKey)$/.test(k))assert.deepEqual(p.material[k],rm[k],k);
  assert.equal(p.geometry.getAttribute('position').count,0);assert.match(p.name,ON('lib/graphics/loadWarm.ts').FD_KIT);});

 const closed=g=>{const p=g.getAttribute('position'),n=g.getAttribute('normal'),i=g.index.array;let v=0,out=0,all=0;const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),m=new T.Vector3(),q=new T.Vector3();for(let k=0;k<i.length;k+=3){a.fromBufferAttribute(p,i[k]);b.fromBufferAttribute(p,i[k+1]);c.fromBufferAttribute(p,i[k+2]);v+=a.dot(m.crossVectors(b,c))/6;const f=b.clone().sub(a).cross(c.clone().sub(a));q.fromBufferAttribute(n,i[k]).add(new T.Vector3().fromBufferAttribute(n,i[k+1])).add(new T.Vector3().fromBufferAttribute(n,i[k+2]));all++;if(f.dot(q)>=0)out++;}return {v,share:out/all};};
 ok('shapes: sizes in metres, closed, facing out',()=>{
  const box=g=>{const b=new T.Box3().setFromBufferAttribute(g.getAttribute('position'));return b.getSize(new T.Vector3());};
  const s=K.whaleModel('whale-shark'),h=K.whaleModel('humpback'),m=K.mantaModel(),k=K.reefSharkModel();const S=box(s.near),H=box(h.near),M=box(m.geometry);
  assert.ok(S.x>12.5&&S.x<14,'whale shark '+S.x);assert.ok(S.z>7&&S.z<9);assert.ok(H.x>13.5&&H.x<15,'humpback '+H.x);assert.ok(H.z>9&&H.z<11,'flippers '+H.z);assert.ok(Math.abs(M.z-4.6)<.1,'manta '+M.z);
  for(const g of [s.near,s.far,h.near,h.far,m.geometry,k.geometry]){const c=closed(g);assert.ok(c.v>0);assert.ok(c.share>.97,'faces and normals agree: '+c.share);for(const n of ['position','normal','aFar','aSkin'])assert.ok(g.getAttribute(n).array.every(Number.isFinite),n);}});

 ok('triangles: near <= +4k a whale, far never above the old ones; weak heat tiers get the far ones',()=>{
  const old={'whale-shark':OFF('lib/graphics/whaleShark.ts').whaleSharkGeometry(),humpback:OFF('lib/graphics/humpback.ts').humpbackGeometry()};
  for(const k of ['whale-shark','humpback']){const m=K.whaleModel(k);assert.ok(tris(m.near)<=3300,k+' near '+tris(m.near));assert.ok(tris(m.far)<=tris(old[k]),k+' far '+tris(m.far)+' old '+tris(old[k]));}
  const m=K.mantaModel();assert.ok(m.far/3<=92);assert.ok((m.all-m.far)/3<=1300);
  // one whale and a pair of mantas on a phone: at most 6 000 more than before
  assert.ok(Math.max(tris(K.whaleModel('whale-shark').near),tris(K.whaleModel('humpback').near))+2*m.all/3-300-2*92<=6000);
  const scene=new T.Scene(),c=ON('lib/graphics/cayMantas.ts').createCayMantas(scene,{phone:true}),r=c.islands[0],at=r.tracks[0].loop.points[0];
  c.update(.03,false,every,at);assert.equal(tris(r.under.geometry),m.all/3);
  heat.forceHeatTier(3);c.update(.03,false,every,at);assert.equal(tris(r.under.geometry),m.far/3);heat.forceHeatTier(0);c.update(.03,false,every,{x:at.x+140,z:at.z});assert.equal(tris(r.under.geometry),m.far/3,'a school far off');
  const w=ON('lib/graphics/whaleShark.ts').createWhaleShark(new T.Scene(),{loop,id:'t'}),cam=new T.PerspectiveCamera(),see=d=>{cam.position.copy(w.mesh.position).setY(d);cam.updateMatrixWorld();w.mesh.updateMatrixWorld(true);w.mesh.onBeforeRender(null,null,cam);return w.mesh.geometry;};
  w.update(.03,false,every,{x:0,z:0});assert.equal(see(20),K.whaleModel('whale-shark').near);assert.equal(w.actor.uniforms.uCr.value.w,0);assert.equal(see(90),K.whaleModel('whale-shark').far);assert.equal(w.actor.uniforms.uCr.value.w,1);heat.forceHeatTier(2);assert.equal(see(20),K.whaleModel('whale-shark').far);heat.forceHeatTier(null);
  let draws=0;c.root.traverse(o=>{if(o.isMesh)draws++;});let was=0;OFF('lib/graphics/cayMantas.ts').createCayMantas(new T.Scene(),{phone:true}).root.traverse(o=>{if(o.isMesh)was++;});assert.equal(draws,was,'the same draws');});

 ok('reef sharks: body and fins in one draw, six on the causeway for at most 3 000 triangles more; far ones no more than before; the swimmers\' circle still reads their places',()=>{
  const on=ON('lib/graphics/caySharks.ts').createCaySharks(new T.Scene(),{phone:true}),off=OFF('lib/graphics/caySharks.ts').createCaySharks(new T.Scene(),{phone:true}),a=on.regions[0],b=off.regions[0],m=K.schoolOf('reef-shark').model,old=tris(b.fins.geometry)+tris(b.bodies.geometry);
  assert.equal(a.fins.visible,false);assert.equal(b.fins.visible,true);assert.ok(m.far/3<=old,'far '+m.far/3+' old '+old);assert.ok(6*(m.all/3-old)<=3000,'near '+m.all/3+' old '+old);
  const p=a.tracks[0].loop.points[0],cam=new T.PerspectiveCamera(60,1,.1,900);cam.position.set(p.x,60,p.z+1);cam.lookAt(p.x,0,p.z);cam.updateMatrixWorld();
  const walk=S=>{const out={x:0,z:0},was={x:0,z:0};let worst=0,turn=0,yaw=null;for(let i=0;i<3000;i++){S.update(1/30,false,cam,p);S.schools.at(0,0,out);const e=S.regions[0].bodies.instanceMatrix.array,y=Math.atan2(-e[2],e[0]);if(i){worst=Math.max(worst,Math.hypot(out.x-was.x,out.z-was.z));turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(y-yaw),Math.cos(y-yaw))));}yaw=y;Object.assign(was,out);}assert.ok(S.stats.updated>0);return {worst,turn};};
  const n=walk(on),o=walk(off);assert.ok(n.worst<.12,'moves '+n.worst+' m a step, before '+o.worst);assert.ok(n.turn<.05&&n.turn<=o.turn,'turns '+n.turn+' rad a step, before '+o.turn);console.log('     a shark: '+n.worst.toFixed(3)+' m, '+n.turn.toFixed(3)+' rad a step at most (before '+o.worst.toFixed(3)+' m, '+o.turn.toFixed(3)+')');});

 ok('a whale and the six sharks of the causeway in one view: under + 6 000 triangles; the blow is one see-through card, drawn only while it hangs in the air',()=>{
  const old={shark:tris(OFF('lib/graphics/whaleShark.ts').whaleSharkGeometry()),hump:tris(OFF('lib/graphics/humpback.ts').humpbackGeometry())},r=K.schoolOf('reef-shark').model.all/3-(()=>{const b=OFF('lib/graphics/caySharks.ts').createCaySharks(new T.Scene(),{phone:true}).regions[0];return tris(b.fins.geometry)+tris(b.bodies.geometry);})();
  const a=tris(K.whaleModel('whale-shark').near)-old.shark+6*r,b=tris(K.whaleModel('humpback').near)+2-old.hump+6*r;console.log('     + '+a+' with a whale shark, + '+b+' with a humpback');assert.ok(Math.max(a,b)<6000);
  const w=ON('lib/graphics/whaleShark.ts').createWhaleShark(new T.Scene(),{loop,id:'t',kind:'humpback'}),mist=w.mesh.getObjectByName('humpback-blow');w.actor.t=0;let on=0;for(let i=0;i<30*62;i++){w.update(1/30,false,every,{x:0,z:0});if(mist.visible)on++;}assert.ok(on/30>6&&on/30<7.2,'in the air '+on/30+' s of 62');assert.ok(!mist.material.depthWrite&&mist.material.transparent);w.dispose();});

 ok('mantas: near a swimmer they go higher and lean over to them, now and then; far from one they do as before',()=>{
  const c=ON('lib/graphics/cayMantas.ts').createCayMantas(new T.Scene(),{phone:true}),r=c.islands[0],m=new T.Matrix4(),go=near=>{let up=0,lean=0,n=0;const tr=r.tracks[0],p={x:0,z:0};for(let i=0;i<30*60;i++){const a=tr.loop.points[tr.k-1];p.x=a.x+(near?3:60);p.z=a.z;c.update(1/30,false,every,p);if(i>300){r.under.getMatrixAt(0,m);if(m.determinant()<1e-6)continue;up+=m.elements[13];n++;lean=Math.max(lean,Math.abs(tr.tilt));}}return {up:up/n,lean};};
  const far=go(false),near=go(true);assert.ok(near.up-far.up>.25,'higher by '+(near.up-far.up).toFixed(2));assert.ok(near.lean>.3&&near.lean<.7,'leans '+near.lean);assert.ok(far.lean<.02);});

 ok('the exchange: every melted near point lies on the far mesh',()=>{
  for(const k of ['whale-shark','humpback']){const m=K.whaleModel(k),a=m.near.getAttribute('aFar'),s=m.near.getAttribute('aSkin'),b=new T.Box3().setFromBufferAttribute(m.far.getAttribute('position')).expandByScalar(.02),f=m.far.getAttribute('position');const q=new T.Vector3(),e=new T.Vector3();let worst=0;
   for(let i=0;i<a.count;i++){q.fromBufferAttribute(a,i);assert.ok(b.containsPoint(q));}
   // and each far corner is some near vertex's target
   for(let i=0;i<f.count;i++){q.fromBufferAttribute(f,i);let d=1e9;for(let j=0;j<a.count;j++)d=Math.min(d,e.fromBufferAttribute(a,j).distanceTo(q));worst=Math.max(worst,d);}assert.ok(worst<.06,k+' '+worst);}});

 ok('no jumps: six minutes of each whale and of a school, 30 steps a second',()=>{
  for(const kind of ['whale-shark','humpback']){const w=ON('lib/graphics/whaleShark.ts').createWhaleShark(new T.Scene(),{loop,id:'t',kind});w.update(.03,false,every,{x:0,z:0});const p=w.mesh.position.clone(),q=w.mesh.quaternion.clone();let step=0,turn=0,top=-9,low=9,splash=0,blow=0,bend=w.actor.uniforms.uBeat.value.clone(),jerk=0;
   for(let i=0;i<30*360;i++){w.update(1/30,false,every,{x:0,z:0});step=Math.max(step,w.mesh.position.distanceTo(p));turn=Math.max(turn,w.mesh.quaternion.angleTo(q));const b=w.actor.uniforms.uBeat.value;jerk=Math.max(jerk,Math.abs(b.y-bend.y),Math.abs(b.z-bend.z)*10,Math.abs(b.w-bend.w)*10);bend.copy(b);p.copy(w.mesh.position);q.copy(w.mesh.quaternion);top=Math.max(top,-.43-w.actor.pose.depth);low=Math.min(low,-.43-w.actor.pose.depth);if(w.actor.pose.splash)splash++;if(w.actor.pose.blow)blow++;}
   assert.ok(step<.12,kind+' moves '+step.toFixed(3)+' m a step');assert.ok(turn<.02,kind+' turns '+turn.toFixed(4)+' rad a step');assert.ok(jerk<.05,kind+' bends '+jerk);
   assert.ok(top>-.3,kind+' comes up');if(kind==='humpback'){assert.ok(blow>=12&&splash>=4,'blows '+blow+' dives '+splash);assert.ok(low<-4);}
   // under a rider: level, its back at the seat, whatever it was doing
   w.friend.ridden=true;for(let i=0;i<90;i++)w.update(1/30,false,every,{x:0,z:0});assert.ok(Math.abs(w.mesh.position.y+.43+(kind==='humpback'?.86:1.02)+.15)<.01,kind+' carries its rider');assert.ok(Math.abs(w.actor.pose.pitch)<.02);w.friend.ridden=false;}
  const c=ON('lib/graphics/cayMantas.ts').createCayMantas(new T.Scene(),{phone:true}),r=c.islands[0],a=r.tracks[0].loop.points[0],m=new T.Matrix4(),pos=r.tracks.map(()=>new T.Vector3()),now=new T.Vector3();let worst=0,events=0;c.update(.03,false,every,a);
  const at=i=>{r.under.getMatrixAt(i,m);if(m.determinant()<1e-6){r.surface.getMatrixAt(0,m);events++;}return now.setFromMatrixPosition(m);};r.tracks.forEach((_,i)=>pos[i].copy(at(i)));
  for(let i=0;i<30*360;i++){c.update(1/30,false,every,a);for(let k=0;k<r.active;k++){at(k);worst=Math.max(worst,now.distanceTo(pos[k]));pos[k].copy(now);}}assert.ok(events>60,'it came up');assert.ok(worst<.36,'a manta moves '+worst.toFixed(3)+' m a step at most');});

 ok('the kit is a lazy piece: only seaCreatures.ts asks for it, with import()',()=>{
  const seen=[];const walk=d=>{for(const f of fs.readdirSync(path.join(base,d),{withFileTypes:true})){const p=d+'/'+f.name;if(f.isDirectory())walk(p);else if(/\.tsx?$/.test(f.name)){const s=fs.readFileSync(path.join(base,p),'utf8');for(const m of s.matchAll(/^.*seaCreaturesKit['"].*$/gm))if(!/^\s*import type /.test(m[0])&&!/typeof import/.test(m[0]))seen.push(p+': '+m[0].slice(0,80));}}};['lib','components','app'].forEach(walk);
  // the big sea's three great swimmers use the same models; that file (lib/under/life/giants.ts) is itself only asked for with import()
  const giants=seen.findIndex(x=>/lib\/under\/life\/giants\.ts: /.test(x));if(giants>=0){seen.splice(giants,1);for(const f of fs.readdirSync(path.join(base,'lib/under'),{recursive:true}))if(/\.ts$/.test(f))for(const m of fs.readFileSync(path.join(base,'lib/under',f),'utf8').matchAll(/^.*['"][^'"]*\/giants['"].*$/gm))assert.ok(/^\s*import type /.test(m[0])||/import\(/.test(m[0]),f+': '+m[0].slice(0,80));}
  assert.equal(seen.length,1,seen.join('\n'));assert.match(seen[0],/seaCreatures\.ts: .*import\(/);assert.ok(!/seaCreatures/.test(fs.readFileSync(path.join(base,'components/root/gameLoader.ts'),'utf8')));});
 console.log(`sea-creatures: ${checks} checks ok; whale shark ${tris(K.whaleModel('whale-shark').near)} / ${tris(K.whaleModel('whale-shark').far)} triangles, humpback ${tris(K.whaleModel('humpback').near)} / ${tris(K.whaleModel('humpback').far)}, reef shark ${(K.reefSharkModel().all-K.reefSharkModel().far)/3} / ${K.reefSharkModel().far/3}, manta ${(K.mantaModel().all-K.mantaModel().far)/3} / ${K.mantaModel().far/3}`);
})().catch(e=>{console.error(e);process.exit(1);});
