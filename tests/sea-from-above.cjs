// The sea creatures seen from above the water (Dec 26 2026, owner: "it still looks like they are flat and just floating"; lib/graphics/seaCreaturesKit.ts, seaSwell.ts, switch sea_surf).
// 1 calm water over every animal near the surface: the lifted sheet cut slices out of the rays, the sharks, fish and jellies, or hid them. 2 they are laid over the finished sea and let through by it, in the
// hour's own colours (it was one fixed teal at every hour: green animals on a purple sea). 3 they come out of the haze and go back into it. 4 the foam ring of a whale and the shadow of a school are parts of the
// animal's own mesh. 5 one program for each kind, as before. 6 a whale that fills a swimmer's picture hides the sea it covers: the sea there is not worked out a second time (Dec 27 2026).
//    usage: node tests/sea-from-above.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
(async()=>{
 const utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 const clock={t:1e5},perf={now:()=>clock.t+=.02},search='?look=comic&sea_surf=1',storage={getItem:()=>null,setItem(){},removeItem(){}},cache=new Map();
 const sandbox={console:{log(){},warn(){},error:console.error,info(){}},Math,URLSearchParams,performance:perf,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,WeakSet,Date,JSON,Array,Object,Promise,Number,String,Symbol,Error,
  window:{matchMedia:()=>({matches:false}),location:{search},localStorage:storage,addEventListener(){},devicePixelRatio:1},location:{search},localStorage:storage,navigator:{userAgent:'node'},document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({data:new Uint8ClampedArray(4),addColorStop(){}})}),style:{}}),addEventListener(){}},setTimeout,clearTimeout,queueMicrotask,process:{env:{}}};
 const resolve=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);};
 const load=file=>{if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,jsx:ts.JsxEmit.React}}).outputText;
  vm.runInNewContext(out,{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
 const G=n=>load(path.join(base,'lib/graphics',n+'.ts'));let checks=0,bad=0;const ok=(name,fn)=>{try{fn();checks++;console.log('ok   '+name);}catch(e){bad++;console.log('FAIL '+name+'\n     '+String(e.message).split('\n')[0]);}};
 const X=G('seaSurfText');G('seaSurf').SEA_SURF.m=X;const K=G('seaCreaturesKit');G('seaCreatures').CREATURES.kit=K;
 const every={intersectsSphere:()=>true},scene=new T.Scene(),ocean=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial());ocean.name='surrounding-ocean';ocean.renderOrder=.4;scene.add(ocean);
 const sharks=G('caySharks').createCaySharks(scene,{phone:true}),mantas=G('cayMantas').createCayMantas(scene,{phone:true}),open=G('openSeaLife').createOpenSeaLife(scene,{phone:true}),cam=new T.PerspectiveCamera(60,.6,1,500);
 const {distanceToLand}=load(path.join(base,'lib/town/landmass.ts')),far=new Map(),off=(x,z)=>{/* the game reads a table; the coast itself is slow */const k=Math.round(x)*1e4+Math.round(z);let d=far.get(k);if(d===undefined)far.set(k,d=distanceToLand(Math.round(x),Math.round(z)));return d;},step=(dt,p)=>{sharks.update(dt,false,cam,p);mantas.update(dt,false,every,p,cam);open.update(dt,false,every,p);scene.updateMatrixWorld(true);};
 const look=(x,z)=>{cam.position.set(x,5,z+15);cam.lookAt(x,0,z);cam.updateMatrixWorld(true);};

 ok('no wave cuts into an animal: the sea lies flat over every kind, wherever it is on its way and wherever the open sea rises',()=>{
  const swell=o=>G('seaSwell').createSeaSwell({ocean:o,water:{uWaterTime:{value:3},uWaterDetail:{value:1},uSunGlitter:{value:1},uIsleTex:{value:null},uIsleBox:{value:new T.Vector4(-700,-900,2000,1700)}},surf:{uSfSea:{value:null},uSfAt:{value:new T.Vector4(0,0,0,0)}},coords:X.swellVert(),distance:off,pixels:new Uint8Array(512*512*4).fill(230),phone:true});
  const bare=new T.Mesh(ocean.geometry,ocean.material);new T.Scene().add(bare);const sea=swell(ocean),none=swell(bare),seen={},e=new T.Matrix4();
  // every way, at six places along it (the short ones of the small animals: twenty): whatever swims there then
  const L=load(path.join(base,'lib/town/seaLifeAreas.ts')),ways=[...L.OPEN_SEA_WHALE_LOOPS,...L.OPEN_SEA_RAY_GROUPS.flatMap(g=>g.loops),...sharks.regions.flatMap(r=>r.tracks.map(t=>t.loop)),...open.zoneLife.tracks.map(t=>t.loop)];
  look(0,0);for(const s of [sea,none])for(let i=0;i<30;i++){clock.t+=200;s.mesh.onBeforeRender(null,null,cam);}// it rises
  for(const w of ways)for(let n=0,N=/turtle|fish|jelly/.test(w.kind)?20:6;n<N;n++){const p=w.points[Math.floor(n*w.points.length/N)];look(p.x,p.z);for(let i=0;i<2;i++)step(.4,p);
   const at=[];scene.traverse(o=>{if(!o.isMesh||!o.visible||!/whale|humpback|manta-s|shark-bod|zone-life|^open-sea-/.test(o.name)||/bed-shadow|-blow/.test(o.name))return;for(let q=o.parent;q;q=q.parent)if(!q.visible)return;
    if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,e);if(Math.abs(e.determinant())>1e-9)at.push([o.name.replace(/-(causeway|summit|main|jetty|cay|ray|kelp|ball).*$/,''),e.elements[12],e.elements[14]]);}else at.push([/humpback/.test(o.name)?'humpback':'whale-shark',o.matrixWorld.elements[12],o.matrixWorld.elements[14]]);});
   for(const s of [sea,none])for(let i=0;i<2;i++){clock.t+=200;s.mesh.onBeforeRender(null,null,cam);}
   for(const [k,x,z] of at){if(Math.hypot(x-p.x,z-p.z)>45)continue;const was=none.height(x,z);if(was<.03)continue;const h=sea.height(x,z);assert.ok(h<=.02/* they are drawn 12 cm in front of the line */,`${k}: ${h.toFixed(2)} m of water stands over it at ${x.toFixed(0)}, ${z.toFixed(0)}`);seen[k]=(seen[k]||0)+1;}}
  console.log('     '+Object.entries(seen).map(([k,n])=>k+' '+n).join(', '));for(const k of ['whale-shark','humpback','manta-shadows','shark-bodies','zone-life-fish','zone-life-jelly']/* the turtles keep to the calm water of a dive spot */)assert.ok(seen[k]>=5,k+' was not seen in the swell: '+seen[k]);
  // and the sea still rises beside them
  let up=0;for(let a=0;a<40;a++)if(sea.height(cam.position.x+Math.cos(a)*30,cam.position.z-15+Math.sin(a)*30)>.1)up++;assert.ok(up>8,'waves beside them '+up);sea.dispose();none.dispose();});

 const stock=()=>({uniforms:{},vertexShader:T.ShaderLib.basic.vertexShader,fragmentShader:T.ShaderLib.basic.fragmentShader}),built=m=>{const s=stock();m.onBeforeCompile(s,null);return s;};
 const kinds={};for(const k of ['whale-shark','humpback','manta','reef-shark'])kinds[k]=K.creatureMaterial(k,K.creatureUniforms());for(const [k,m] of Object.entries(open.zoneLife.meshes))kinds[k]=m.material;

 ok('they are laid over the finished sea and let through by it: after every sheet of water, before what is see-through, none of them a second time',()=>{
  for(const [k,m] of Object.entries(kinds)){built(m);assert.equal(m.blending,T.CustomBlending,k+' covers the sea up');assert.deepEqual([m.blendSrc,m.blendDst,m.blendSrcAlpha,m.blendDstAlpha],[T.OneFactor,T.OneMinusSrcAlphaFactor,T.ZeroFactor,T.OneFactor],k);assert.ok(!m.transparent&&m.depthWrite&&m.depthTest,k+': one layer, in the row of the solid things');}
  scene.traverse(o=>{if(o.isMesh&&/manta-s|shark-bod|zone-life|whale|humpback/.test(o.name)&&!/shadow|blow/.test(o.name))assert.ok(o.renderOrder>=1,o.name+' is drawn after the sea and the crests');});});

 ok('the hour lies on them, not one teal for every hour: the water\'s colour, light and mirror are the sea\'s own numbers',()=>{
  for(const [k,m] of Object.entries(kinds)){const s=built(m),f=s.fragmentShader,atCorners=/whale|hump/.test(k)&&f.includes('vec3 low=vCrLow,hue=vCrHue')&&/vec3 k=smoothstep\(vec3\(5\.,30\.,225\.\),vec3\(26\.,120\.,320\.\),vec3\(D\)\),low=mix\(mix\(mix\(uSf\[21\],uSf\[2\],k\.x\),uSf\[1\],k\.y\),uSf\[0\],k\.z\);vCrHue=low\//.test(s.vertexShader)&&/vCrLow=low;/.test(s.vertexShader)/* a whale has the water's colour from its corners */;
   assert.ok(!f.includes('VEIL_COLOR*'),k+' still has the fixed teal');for(const n of [0,1,2,4,5,6,12,13,17,19])assert.ok(f.includes(`uSf[${n}]`)||n===2&&atCorners,`${k} does not read uSf[${n}]`);assert.ok(/exp\(-path\*/.test(f),k+': deeper is weaker');}
  for(const k in kinds){const u=built(kinds[k]).uniforms;assert.equal(u.uSf,X.SEA_SURF_UNIFORMS.uSf,k+': the very numbers of the sea, no copy');}});

 ok('the sums of the sea\'s own light are the ones repeated over an animal: whoever changes one changes the other (seaSurfText.ts SURF_BASE / SURF_OVER, seaCreaturesKit.ts surfaceOver / SEA_OUT)',()=>{
  const sea=fs.readFileSync(path.join(base,'lib/graphics/seaSurfText.ts'),'utf8'),f=built(kinds.humpback).fragmentShader;
  for(const [name,a,b] of [['the shaded face','shade=smoothstep(.02,-.14,face)','shade=smoothstep(.02,-.14,face)'],['the lit crest','gleam=smoothstep(0.0600,0.3200,sunny+.5*face+.125*sfH)','gleam=smoothstep(.06,.32,'],['the lean of the wave','face=dot(sfW+sfR*.6,sfV.xz)','face=dot(w2+r*.6,V.xz)'],
   ['the mirror','fr=min((.03+.55*fr)*(uSf[22].x+uSf[22].y*gleam-.3*shade),.5);c=mix(c,mix(uSf[19],uSf[5],.5*el),fr);c+=uSf[17]*(gleam*.26)','fr=clamp((.03+.55*fl*fl*fl)*(uSf[22].x+uSf[22].y*gleam-.3*shade),0.,.5)'],['the sky on it','c=mix(c,mix(uSf[19],uSf[5],.5*el),fr)','c=mix(c,mix(uSf[19],uSf[5],.5*el),fr*inw);c+=uSf[17]*(gleam*.26*inw)'],
   ['the air','c=mix(c,uSf[13],(1.-exp(-sfL*uSf[12].y))*(.12+.65*fl))','c=mix(c,uSf[13],(1.-exp(-l*uSf[12].y))*(.12+.65*(1.-el)))'],['the ripples by a low lens','wade=pxS<.038&&d>10.&&cameraPosition.y<9.','wade=px<.038&&vSeaK.x>10.&&cameraPosition.y<9.']]){assert.ok(sea.includes(a),`${name} changed in the sea: change it over the animals too`);assert.ok(f.includes(b),`${name} is not the sea's over the animals`);}
  // round a swimmer they stand solid (no coral shows through a shark) only where the sea lets one see the ground: in deep water a whale stays in the water, and what WATER shows of the swimmer's legs is not painted over
  const w=load(path.join(base,'lib/graphics/waterSurface.ts')),src=fs.readFileSync(path.join(base,'lib/graphics/waterSurface.ts'),'utf8'),C=w.SWIM_CLEAR,n=v=>{const t=String(v);return t.includes('.')?t:t+'.';};
  assert.ok(src.includes(',uSwimDive),smoothstep(7.,20.,d));\n return 1.-m*(1.-a);}'),'the clear disc changed its way out to the deep: change it over the animals too');
  for(const k of ['humpback','reef-shark'])assert.ok(built(kinds[k]).vertexShader.includes(`uSwimClear*(1.-smoothstep(${n(C.radius-C.edge)},${n(C.radius)},distance(vlW.xz,uSwimXZ)))*(1.-smoothstep(7.,20.,vSeaK.x))`),k+': solid round a swimmer in deep water too');});

 ok('never popping: a whale comes out of the haze and goes back into it over two and a half seconds, and is drawn until nothing of it is left',()=>{
  const loop={points:Array.from({length:96},(_,i)=>({x:Math.cos(i/96*Math.PI*2)*40,z:Math.sin(i/96*Math.PI*2)*14})),speed:.8},w=G('whaleShark').createWhaleShark(new T.Scene(),{loop,id:'t'}),y=()=>w.actor.uniforms.uCr.value.y,go=()=>w.update(1/30,false,every,{x:0,z:0});
  for(let i=0;i<120;i++)go();assert.equal(y(),1);w.state.enabled=false;let last=1,n=0;while(w.mesh.parent.visible&&n<200){go();n++;assert.ok(y()<=last+1e-9&&last-y()<.03,'a jump of '+(last-y()));last=y();}assert.ok(n>70&&n<80,'gone after '+(n/30).toFixed(2)+' s');assert.ok(last<1e-6);
  w.state.enabled=true;n=0;while(y()<1&&n<200){go();n++;assert.ok(w.mesh.parent.visible&&y()-last<.03);last=y();}assert.ok(n>70&&n<80,'there after '+(n/30).toFixed(2)+' s');w.dispose();});

 ok('foam round a back that breaks the surface and a shadow under a school are part of the animal: no mesh and no program of their own, near and far',()=>{
  const part=(g,p)=>{const a=g.getAttribute('aSkin'),i=g.index.array;let n=0;for(let k=0;k<i.length;k+=3)if(Math.floor(a.getX(i[k]))===p)n++;return n;};
  for(const k of ['whale-shark','humpback']){const m=K.whaleModel(k);assert.ok(part(m.near,9)>=100&&part(m.near,9)<=160,k+' near '+part(m.near,9));assert.ok(part(m.far,9)>=12&&part(m.far,9)<=40,k+' far '+part(m.far,9));}
  for(const k of ['manta','reef-shark']){const m=K.schoolOf(k).model,a=m.geometry.getAttribute('aSkin'),i=m.geometry.index.array,at=[8,18].map(p=>[...Array(i.length).keys()].filter(n=>a.getX(i[n])===p));assert.deepEqual(at.map(q=>q.length),[6,6],k+': two triangles near, two far');assert.ok(at[1].every(n=>n<m.far)&&at[0].every(n=>n>=m.far),k+': each with its own body');
   assert.equal([...i].filter(n=>a.getX(n)===9).length,k==='manta'?0:6,k+': the water round a shark\'s back fin, two triangles, near only');}});

 // from the jetpack the whale shark, up for eight seconds of its round, lay ON the sea (Dec 26 2026, seen in the real game at 45 m): a third of a metre of dry back, no line where the water cuts it, and a dark hole in its head
 ok('a whale that is up lies in the water, not on it: little of its back is dry, foam where the surface cuts it, dry skin covers what is under it',()=>{
  const a=K.whaleActor('whale-shark',1,new T.Mesh(),.9,.1);let out=-9;for(let t=0;t<44;t+=.1){a.step(.1,0,1,1,0,false);out=Math.max(out,-a.pose.depth);}a.dispose();assert.ok(out>.08&&out<.26,'its back comes '+out.toFixed(2)+' m out');
  for(const k of ['whale-shark','humpback']){const g=K.whaleModel(k),s=built(kinds[k]);let n=0;for(const shape of [g.near,g.far]){const q=shape.getAttribute('aSkin');for(let i=0;i<q.count;i++)if(q.getX(i)===9){n++;assert.ok(q.getW(i)>=.6&&q.getW(i)<=1,k+': the band knows how square the body is; a round cut hid the foam inside it');}}assert.ok(n>40);
   assert.match(s.fragmentShader,/abs\(VEIL_SEA-vVeilY\)[\s\S]{0,260}textureLod\(uSeaFoam/,k+': foam on its skin along the line');}
  for(const [k,m] of Object.entries(kinds))if(!m.isMeshLambertMaterial)assert.match(built(m).vertexShader,/else if\(cameraPosition\.y>VEIL_SEA\+\.005\)\{vec4 q=[^;]*SEA_DEPTH_NEAR/,k+': dry skin comes as far toward the eye as what is under water, or the inside of the mouth shows through the head');});

 // in the real game no whale was to be seen after the first seconds (Dec 27 2026): the camera views leave out far things by where they were last drawn, and one that was never drawn stood at 0, 0 for them, for good
 ok('a whale nobody has seen yet is drawn where it swims, also by the views that leave out far things',()=>{
  const sc=new T.Scene(),w=G('whaleShark').createWhaleShark(sc,{loop:{points:Array.from({length:32},(_,i)=>({x:Math.cos(i/16*Math.PI)*30,z:-540+Math.sin(i/16*Math.PI)*8})),speed:.8},id:'t'}),gate=G('hiddenTransformGate').createHiddenTransformGate(sc),far=load(path.join(base,'lib/town/camViews/content.ts')).createContentGate({inStadium:()=>false,bowl:()=>null}),eye=new T.PerspectiveCamera(60,1,.1,3000);let drawn=false;
  const frame=(x,z)=>{clock.t+=33;eye.position.set(x,15,z);eye.updateMatrixWorld();w.update(1/30,false,every,{x,z});far.frame(sc,eye,true,220,3000,1/30);const back=far.before(sc,eye);assert.ok(back,'the view did not draw');drawn=w.root.visible;sc.updateMatrixWorld();back();};
  for(let i=0;i<150;i++)frame(0,0);assert.equal(drawn,false,'half a kilometre away it needs no drawing');for(let i=0;i<60;i++)frame(0,-500);const e=w.mesh.matrixWorld.elements;
  assert.ok(drawn,'left out as a far thing, 40 m from the eye');assert.ok(Math.hypot(e[12]-w.mesh.position.x,e[14]-w.mesh.position.z)<.1,`it swims at ${w.mesh.position.x.toFixed(0)}, ${w.mesh.position.z.toFixed(0)} and is drawn at ${e[12].toFixed(0)}, ${e[14].toFixed(0)}`);gate.dispose();w.dispose();});

 // zoomed in (Dec 27 2026): the room for a soft edge made sticks with a cut end of tails and fins, most of all on the small rays, and pulled the flat faces of a jelly apart; the soft edge ate holes into the wings
 ok('thin parts stay thin and whole: only bodies get room for a soft edge, a fin keeps half its colour to its rim, a ray\'s tail fades out, nothing cracks',()=>{
  const room=s=>/min\(vlD\*\.10,([^;]*?)\);/.exec(s.vertexShader.replace(/\*\(flat8\?0\.:1\.\)/g,''))[1],grow=(s,part,size)=>new Function('vCrS','crSize','step','return '+room(s))({x:part},size,(a,b)=>b<a?0:1);
  for(const k of ['whale-shark','humpback','manta','reef-shark']){const s=built(kinds[k]);for(const part of [1,6,7])assert.equal(grow(s,part,1),0,`${k}: part ${part} grows`);for(const size of [1,.62,.5])assert.ok(grow(s,0,size)>0&&(k!=='manta'||grow(s,0,size)<=.05*size),k+': its body has no room, or too much for its size');
   const fin=/part>5\.5\)\{float r=min\(S\.z,1\.-S\.z\);edge=mix\(1\.,smoothstep\(\.0,\.10,k\)\*\((\.\d+)\+/.exec(s.fragmentShader);assert.ok(fin&&+fin[1]>=.5,k+': a fin is gone at its rim');}
  const s=built(kinds.manta),rim=/\(1\.-(\.\d+)\*m\*smoothstep\((\.\d+)\*m,/.exec(s.fragmentShader);assert.match(s.vertexShader,/crSize=length\(instanceMatrix\[0\]\.xyz\)/);assert.ok(rim&&+rim[1]<=.5&&+rim[2]<=.12,'the edge of a wing keeps half its colour, over a hand of its width');
  assert.match(s.fragmentShader,/P\.x<-1\.\)edge\*=mix\(1\.,smoothstep\(-2\.86,-1\.\d+,P\.x\),min\(dw\*4\.,1\.\)\)/,'the whip fades out toward its end, only under water');
  const z=open.zoneLife.meshes.jelly;assert.equal(+room(built(z.material)),0,'flat faces with a normal each: any room is a crack');});

 ok('a turtle that comes up to breathe lies in the sea, not on it: its head and the top of its shell are out, its belly is not; froth where the water cuts the shell',()=>{
  const Z=open.zoneLife,g=Z.meshes.turtle.geometry,m=new T.Matrix4(),v=new T.Vector3(),tr=Z.tracks.find(t=>t.loop.kind==='turtle'),p=tr.loop.points[0],pos=g.attributes.position;let top=null;
  for(let i=0;i<700;i++){Z.update(1/30,false,p);Z.meshes.turtle.getMatrixAt(0,m);if(!top||m.elements[13]>top.elements[13])top=m.clone();}
  let hi=-9,lo=9,shell=0,dry=0,head=-9;for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);const x=v.x,z=Math.abs(v.z);v.applyMatrix4(top);const y=v.y+.43;if(z<.3){hi=Math.max(hi,y);lo=Math.min(lo,y);if(x>-.3){shell++;if(y>0)dry++;}else head=Math.max(head,y);}}
  assert.ok(hi>.04&&hi<.16,'the top of the shell is a hand out of the water: '+hi.toFixed(2));assert.ok(lo<-.1,'its belly is under the line: '+lo.toFixed(2));assert.ok(head>.03,'its head is out: '+head.toFixed(2));assert.ok(dry/shell<.7,'most of its shell is not dry');
  const f=built(Z.meshes.turtle.material).fragmentShader,w=/q=smoothstep\((\.?\d*\.?\d+),0\.,h\+/.exec(f);assert.ok(w&&+w[1]<=.04,'the line of froth is thin: a hand of it painted the whole shell white');assert.match(f,/c=mix\(c,uSf\[7\],q\)/);});

 // Dec 27 2026: for a swimmer belly and tail were cut off in one hard line: a wave of two centimetres at the rim of the calm water stood in front of them, the line of sight is that low
 ok('a wave between a swimmer and a body does not cut it: every kind knows the sea\'s own waves and is put where the line of sight goes into them, never far in front; behind much wave it fades',()=>{
  const W=G('seaSwell'),sheet=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial());sheet.material.onBeforeCompile=()=>{};const grid=W.createSeaSwell({ocean:sheet,water:{uWaterTime:{value:3},uWaterDetail:{value:1},uIsleTex:{value:null},uIsleBox:{value:new T.Vector4(-700,-900,2000,1700)}},surf:{uSfSea:{value:null},uSfAt:{value:new T.Vector4()}},coords:X.swellVert(),distance:()=>200,pixels:new Uint8Array(512*512*4),phone:true}),gs={uniforms:{},vertexShader:'void main() {\n#include <project_vertex>\n}',fragmentShader:'void main() {}'};
  grid.mesh.material.onBeforeCompile(gs,null);
  for(const [k,m] of Object.entries(kinds)){const s=built(m),v=s.vertexShader;assert.equal(v.split('vec2 swellAt(vec2 p)').length,2,k+': the sea\'s own waves, once');assert.ok(v.indexOf('uniform float uVeilTime')<v.indexOf('vec2 swellAt(vec2 p)')&&!/uWaterTime/.test(v),k+': one clock');
   for(const u of ['uSwAt','uSwCalm','uSwYou','uSwTip'])assert.equal(s.uniforms[u].value,gs.uniforms[u].value,`${k}: ${u} is the grid's own`);
   const n=/r=(\.\d+);vec2 to=.*?i<(\d);.*?smoothstep\((\.\d+),1\.,swellAt\(.*?\)\.x\/r\)\);r\*=(\.\d+);\}R=R\*(\d\.\d+)\+(\.\d+);vSeaK\.z\*=1\.-smoothstep\((\.\d+),(\d)\.,/.exec(v);assert.ok(n,k+': the search is gone');const [,top,count,from,by,more,plus]=n.map(Number);
   const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
   for(let h=.004;h<.6;h*=1.07){let R=0,r=top;for(let i=0;i<count;i++){R=Math.max(R,r*sm(from,1,h/r));r*=by;}R=R*more+plus;assert.ok(R>=h,`${k}: a wave of ${h.toFixed(3)} m stands in front of it (${R.toFixed(3)})`);assert.ok(R<h*2+.03,`${k}: too far in front of a wave of ${h.toFixed(3)} m (${R.toFixed(3)})`);}}
  grid.dispose();});

 // Dec 27 2026, in the real game: a hole in the snout of a shark and a humpback that came towards the player (the end of the body was open by 3 cm, the room for a soft edge made it 15 to 36), and of a shark
 // seen from in front or behind no more than fins and a haze: the soft edge went by the angle of the skin, and along a body seen lengthwise all of it turns away
 ok('a body is closed at both ends, with its room for a soft edge too, and seen from in front or behind it is as whole as from the side',()=>{
  const open=(g,part,room)=>{const p=g.getAttribute('position'),n=g.getAttribute('normal'),q=g.getAttribute('aSkin'),i=g.index.array,ids=new Map(),edges=new Map();let some=0;
   const id=v=>{const k=[0,1,2].map(c=>Math.round((p.getComponent(v,c)+n.getComponent(v,c)*room)*2e3)).join();if(!ids.has(k))ids.set(k,ids.size);return ids.get(k);};
   for(let t=0;t<i.length;t+=3){if(q.getX(i[t])!==part)continue;some++;const w=[0,1,2].map(c=>id(i[t+c]));for(let c=0;c<3;c++){const e=[w[c],w[(c+1)%3]].sort((x,y)=>x-y).join();if(w[c]!==w[(c+1)%3])edges.set(e,(edges.get(e)||0)+1);}}
   assert.ok(some>40,'no body found');return [...edges.values()].filter(c=>c===1).length;};
  for(const k of ['whale-shark','humpback']){const m=K.whaleModel(k);assert.deepEqual([open(m.near,0,.16),open(m.far,0,.16)],[0,0],k+': open edges near, far');}
  const g=K.schoolOf('reef-shark').model.geometry;assert.deepEqual([open(g,0,.05),open(g,10,.05)],[0,0],'reef-shark: open edges near, far');
  const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},num='(\\.?\\d*\\.?\\d+)';
  for(const [k,long,wide] of [['whale-shark',6,1.5],['humpback',6.3,1.3],['reef-shark',2.6,.48]]){const f=built(kinds[k]).fragmentShader,n=new RegExp(`max\\(smoothstep\\(\\.0,${num}\\+${num}\\*m,k\\)\\*smoothstep\\(0\\.,${num},k0\\),smoothstep\\(\\.0,${num}\\+${num}\\*m,rim\\)\\*smoothstep\\(0\\.,${num},k0\\)\\)`).exec(f);assert.ok(n,k+': the rim in metres is gone');const [,A,B,C,D,E,F]=n.map(Number);
   // an egg of its measures, 12 and 90 degrees from its long axis, two metres down: how much of what is seen has more than half its colour
   const share=(deg,metres)=>{const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180),N=60,R=Math.hypot(long*s,wide*c),k0=(u,v)=>{/* the point of the egg under u (across), v (up) */const M=1/long**2,W=1/wide**2,a=c*c*M+s*s*W,b=u*s*c*(W-M),d=u*u*(s*s*M+c*c*W)+v*v*W-1,q=b*b-a*d;if(q<0)return -1;const w=(b+Math.sqrt(q))/a,x=(w*c+u*s)*M,z=(w*s-u*c)*W,y=v*W;return (x*c+z*s)/Math.hypot(x,y,z);};
    let all=0,seen=0;for(let i=-N;i<=N;i++)for(let j=-N;j<=N;j++){const u=i/N*R,v=j/N*wide,h=1e-4,a=k0(u,v);if(a<0)continue;const gx=(a-Math.max(0,k0(u-Math.sign(u)*h,v)))/h,gy=(a-Math.max(0,k0(u,v-Math.sign(v)*h)))/h,rim=a/Math.max(2*Math.hypot(gx,gy),1e-6);all++;if(Math.max(sm(0,A+B,a)*sm(0,C,a),metres?sm(0,D+E,rim)*sm(0,F,a):0)>.5)seen++;}return seen/all;};
   const side=share(90,true),front=share(12,true);console.log(`     ${k}: ${Math.round(side*100)} % of it from the side, ${Math.round(front*100)} % from in front (by the angle alone ${Math.round(share(12,false)*100)} %)`);assert.ok(side>.75&&front>.7,`${k}: ${side.toFixed(2)} / ${front.toFixed(2)}`);}});

 // Dec 27 2026: two dive spots had a stand-in of their own from the days before the real animals: a turtle that went up and down like a lift, dry and olive at sunset, and a ray cut out of three flat triangles
 ok('no cut-outs among them: a dive spot draws no turtle and no ray of its own where the real ones swim; the gold fish of the shallows is not olive in evening water, and blue leads in it at night',()=>{
  const on=load(path.join(base,'lib/town/water/reefSwitch.ts')).REEF_ON,R=load(path.join(base,'lib/town/water/reefTropical.ts')),P=G('divePreview'),L=load(path.join(base,'lib/town/seaLifeAreas.ts')),spots=load(path.join(base,'lib/town/water/diveSpots.ts')).DIVE_SPOTS,was=on.m;on.m=R;
  const own=[...spots].map(d=>[d.id,P.buildDiveTells(d).getAttribute('position').count]).filter(q=>q[1]).map(q=>q[0]);on.m=was;assert.deepEqual(own.filter(id=>/turtle|ray/.test(id)),[]);assert.equal(own.length,1,'the footballs of the ball crates stay: '+own);
  const near=(id,loops)=>{const d=spots.find(q=>q.id===id);return loops.filter(l=>l.points.some(q=>Math.hypot(q.x-d.x,q.z-d.z)<30)).length;};
  assert.ok(near('turtle-pool',open.zoneLife.tracks.map(t=>t.loop).filter(l=>l.kind==='turtle'))>=1,'a real turtle at Turtle Pool');assert.ok(near('ray-meadow',L.OPEN_SEA_RAY_GROUPS.flatMap(g=>g.loops))>=1,'real rays at Ray Meadow');
  const s={uniforms:{},fragmentShader:T.ShaderLib.lambert.fragmentShader};R.reefLife(s);const n=/outgoingLight\.b=max\(outgoingLight\.b,mix\(outgoingLight\.b,min\(outgoingLight\.r,outgoingLight\.g\),(\S+?)\*smoothstep\((\S+?),(\S+?),uSf\[12\]\.x\)\)\);outgoingLight=mix\(outgoingLight,dot\(outgoingLight,vec3\((\S+?)\)\)\*vec3\((\S+?)\),(\S+?)\*smoothstep\((\S+?),(\S+?),uSf\[12\]\.x\)\);/.exec(s.fragmentShader);assert.ok(n,'the evening and the night of the small fish are gone');
  const v=t=>t.split(',').map(Number),sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},U=X.SEA_SURF_UNIFORMS.uSf.value,said=[];
  for(const hour of ['day','sunset','night']){X.setSeaSurf(hour);X.stepSeaSurf(99);const late=U[12].x;for(const c of ['#f0c43c','#ef8f3a'])for(const deep of [.4,1.5]){const o=new T.Color(c).toArray().map((q,i)=>{const k=Math.exp(-[.2,.035,.022][i]*deep);return q*U[10].getComponent(i)*(.8+.3*U[6].getComponent(i))*k+U[1].getComponent(i)*(1-k)*.5;});
    o[2]=Math.max(o[2],o[2]+(Math.min(o[0],o[1])-o[2])*n[1]*sm(+n[2],+n[3],late));const lum=v(n[4]).reduce((a,w,i)=>a+w*o[i],0),k=n[6]*sm(+n[7],+n[8],late),e=o.map((q,i)=>q+(lum*v(n[5])[i]-q)*k);
    if(hour==='sunset')assert.ok(e[2]>.55*Math.min(e[0],e[1]),`${hour} ${c}: olive`);if(hour==='night')assert.ok(e[2]>e[1]&&e[2]>e[0],`${hour} ${c}: ${e.map(q=>q.toFixed(3))}: grey or olive beside deep blue`);said.push(hour+' '+new T.Color(...e.map(q=>Math.min(1,q))).getHexString());}}
  console.log('     '+said.join(', '));X.setSeaSurf('sunset');X.stepSeaSurf(99);});

 // Dec 27 2026: laid over the finished sea, a whale beside a swimmer cost 1.7 pictures of sea: the sea under it was worked out as well. A near one has a solid core now, drawn before the sea, that shows the water over itself
 ok('a whale that fills the picture hides the sea it covers: solid where the skin is whole, drawn first, see-through round it, and what it shows of the water is the sea\'s own',()=>{
  const num='([\\d.]+)',sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);},quiet=fs.readFileSync(path.join(base,'lib/graphics/seaSwell.ts'),'utf8').match(/isMesh&&\/(.*?)\/\.test\(o\.name\)&&!\/(.*?)\/\.test/),sea=X.SURF_OVER,W=G('warmTrim');assert.ok(quiet,'how the swell finds its animals changed');
  for(const kind of ['whale-shark','humpback']){const scene=new T.Scene(),mesh=new T.Mesh();mesh.name='open-sea-'+kind;scene.add(mesh);const a=K.whaleActor(kind,1,mesh,.9,.1),core=mesh.children.find(o=>o.name.endsWith('sea-core')),eye=new T.PerspectiveCamera();assert.ok(core,kind+' has no solid core');
   const [skin,ring]=mesh.material,[solid]=core.material,s=built(skin),f=s.fragmentShader,v=s.vertexShader;
   // drawn before the sea, solid; the swell does not take it for another animal; its program is made ready with the whale's
   assert.ok(core.renderOrder>0&&core.renderOrder<.39&&mesh.renderOrder>=0,kind+': before the grid of the swell (.39) and the ocean (.4)');assert.equal(solid.blending,T.NoBlending);assert.ok(!solid.transparent&&solid.depthWrite&&solid.depthTest);
   assert.ok(!new RegExp(quiet[1]).test(core.name)||new RegExp(quiet[2]).test(core.name),'the swell would keep the sea calm for '+core.name);assert.equal(W.wtRule(W.wtName(core)+' '+W.wtPath(core)),W.wtRule(W.wtName(mesh)+' '+W.wtPath(mesh)),kind+': its program would be made ready at another time than the whale\'s');
   // no point of it is taken away in the program: with that the chip cannot leave the sea out
   assert.ok(!/\bdiscard\b/.test(f),kind+': `discard`');assert.equal(built(solid).fragmentShader,f);assert.equal(built(solid).uniforms.uCore.value,1);assert.equal(s.uniforms.uCore.value,0);
   // core and skin lie at the very same depth: the skin has to lose there, and nothing else may move; the band on the water hides nothing
   assert.equal(skin.depthFunc,T.LessDepth,kind+': the skin is laid over its own core');assert.equal(solid.depthFunc,T.LessEqualDepth);assert.ok(skin.depthWrite&&!ring.depthWrite);assert.match(v,/crPush=[^;]*\?0\.:4000\.;\}/,kind+': another depth than the skin\'s: the foot of its fin was cut');
   // near and far shape together, only when it is wholly there, never in the way of a tap
   for(const [far,shape] of [[5,a.model.near],[90,a.model.far]]){eye.position.set(0,far,0);eye.updateMatrixWorld();core.onBeforeRender(null,null,eye);assert.equal(mesh.geometry,shape);assert.equal(core.geometry,shape);assert.deepEqual([...shape.groups].map(g=>g.materialIndex),[0,1]);assert.equal(shape.groups[0].count+shape.groups[1].count,shape.index.count);}
   for(let i=0;i<74;i++){a.show(true,1/30);assert.equal(core.visible,false,'solid while it still fades in');}for(let i=0;i<3;i++)a.show(true,1/30);assert.equal(core.visible,true);a.show(false,1/30);assert.equal(core.visible,false,'solid while it fades away');
   core.visible=true;scene.updateMatrixWorld(true);assert.deepEqual(new T.Raycaster(new T.Vector3(0,20,0),new T.Vector3(0,-1,0)).intersectObject(core).length,0);
   // it ends before the outline grows soft: where a corner is solid the skin has at least .94 of its colour, at every depth
   const q=new RegExp(`clamp\\(\\(k-${num}-${num}\\*m\\)\\*${num},0\\.,1\\.\\)`).exec(v),e=new RegExp(`max\\(smoothstep\\(\\.0,${num}\\+${num}\\*m,k\\)\\*smoothstep\\(0\\.,${num},k0\\)`).exec(f);assert.ok(q&&e,kind+': the edge of the core or of the skin is worked out in another way');const [Q,E]=[q,e].map(n=>n.slice(1).map(Number));
   for(let m=0;m<=1;m+=.05){const k=Q[0]+Q[1]*m+.5/Q[2],soft=sm(0,E[0]+E[1]*m,k)*sm(0,E[2],k);assert.ok(soft>.94,`${kind}: a step of ${((1-soft)*100).toFixed(0)} % where solid meets see-through`);}
   assert.match(v,/step\(\.999,vSeaK\.z\)\*step\(vSeaK\.y,\.001\)/,kind+': solid behind a wave, in the haze or in clear water');assert.match(v,/if\(uCore>\.5&&\(cameraPosition\.y<VEIL_SEA\+\.005\|\|/,kind+': solid for an eye under water');
   // the water it shows: the sea's own words, all of them there, mixed like the picture mixes: in the screen's numbers, never below 0
   for(const [text,from,upto,inside] of [[sea,'float swimFoam','if(deck<4.)',f],[sea,'c=mix(c,mix(uSf[18]','/* the mirror stands',f],[sea,'c=mix(c,uSf[13]','outgoingLight=c;',f],[X.SURF_BASE,'see=smoothstep(44.','/* deeper: more',v]]){const i=text.indexOf(from),j=text.indexOf(upto,i);assert.ok(i>=0&&j>i+20,`the sea no longer says "${from}": a whale has to say it anew`);assert.ok(inside.includes(text.slice(i,j)),`${kind}: "${from}" is not the sea's`);}
   assert.ok(f.includes('mix(linearToOutputTexel(vec4(max(sea,0.),1.)).rgb,linearToOutputTexel(vec4(max(c,0.),1.)).rgb,A)'),kind+': mixed in light it was paler and greener than the skin round it');assert.match(f,/#include <color_fragment>\nvec3 sfV=V/,kind+': without the look\'s own step for colours');
   a.dispose();}
  // the marks of a manta's underside are a tenth of the picture: only where that side is seen, with the width of a point taken before the `if`
  assert.match(built(kinds.manta).fragmentShader,/wq=\(fwidth\(x\)\+fwidth\(s\)\)\/\.2,wl=fwidth\(x\+\.35\*s\);[\s\S]*?if\(up<1\.\)\{bel=mix[\s\S]*?crDot\(q\/\.2,\.2,vec2\(\.8\),wq\)[\s\S]*?,\.018,wl\)[\s\S]*?\}\s*col=mix\(bel,top,up\);/);});

 ok('one program for each kind, as before: nothing new to prepare during play',()=>{
  // a whale's three draws have one key: of the blending three keeps only whether it is the usual one of a solid thing
  assert.match(fs.readFileSync(path.join(base,'node_modules/three/src/renderers/webgl/WebGLPrograms.js'),'utf8'),/opaque: material\.transparent === false && material\.blending === NormalBlending/);assert.equal((fs.readFileSync(path.join(base,'node_modules/three/src/renderers/webgl/WebGLPrograms.js'),'utf8').match(/material\.blending/g)||[]).length,1,'three looks at the blending in another way now');
  for(const k of ['whale-shark','humpback']){const three=['skin','core','ring'].map(p=>K.creatureMaterial(k,K.creatureUniforms(),p)),same=m=>[m.transparent===false&&m.blending===T.NormalBlending,m.transparent,m.premultipliedAlpha,m.alphaToCoverage,m.side,m.toneMapped,m.fog,m.customProgramCacheKey(),built(m).fragmentShader,built(m).vertexShader].join();assert.equal(new Set(three.map(same)).size,1,k+': skin, core and band are not one program');}
  const keys=['whale-shark','humpback','manta','reef-shark'].map(k=>{const a=K.creatureMaterial(k,K.creatureUniforms()).customProgramCacheKey();assert.equal(a,K.creatureMaterial(k,K.creatureUniforms()).customProgramCacheKey());return a;});assert.equal(new Set(keys).size,4);
  assert.equal(new Set(Object.values(open.zoneLife.meshes).map(m=>m.material)).size,1,'turtles, fish and jellies share one');
  // three keeps a program under what stands in its key when it is asked for: blending changed by onBeforeCompile makes the same program a second time, at the next change of the lights, in the middle of play
  const key=m=>[m.blending,m.transparent,m.premultipliedAlpha,m.alphaToCoverage,m.side,m.toneMapped,m.fog,m.customProgramCacheKey()].join(),fresh=G('zoneLife').createZoneLife(new T.Scene());
  for(const [k,m] of [...['whale-shark','humpback','manta','reef-shark'].map(k=>[k,K.creatureMaterial(k,K.creatureUniforms())]),['turtle, fish, jelly',Object.values(fresh.meshes)[0].material]]){const lib=T.ShaderLib[m.isMeshLambertMaterial?'lambert':'basic'],before=key(m);
   m.onBeforeCompile({uniforms:{},vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader},null);assert.equal(key(m),before,k+': its key changed while the program was made');}});
 console.log(bad?`sea-from-above: ${bad} of ${bad+checks} FAILED`:`sea-from-above: ${checks} checks ok`);process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
