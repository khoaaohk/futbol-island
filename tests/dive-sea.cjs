// DIVE-SEA (Dec 23 2026; lib/graphics/diveSea.ts): the dive spots in the water of the new sea. Without the switch the room is the shipped one (same shader words, same numbers; `BASE=<commit>` compares with that commit's
// room, byte for byte); with it: no lamp / tone curve per pixel, one read of one small picture, the same draws and triangles, the sea's colours by the hour.
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const base=path.resolve(__dirname,'..'),T=require('node:module').createRequire(base+'/package.json')('three');
const js=new Map(),comp=(file,src)=>{const k=file+src.length;if(!js.has(k))js.set(k,ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText);return js.get(k);};
const find=p=>fs.existsSync(p+'.ts')?p+'.ts':fs.existsSync(p+'.tsx')?p+'.tsx':p+'/index.ts';
function world(search,over={}){const G={Math,Map,Set,WeakMap,Uint8Array,Uint16Array,Uint32Array,Int8Array,Int16Array,Int32Array,Float32Array,Float64Array,console,JSON,Number,Object,Array,String,Symbol,Error,Promise,Date,RegExp,isFinite,parseFloat,parseInt,URLSearchParams,process,performance};G.window={location:{search}};G.location=G.window.location;
 const got=new Map(),load=f=>{f=path.resolve(base,f);if(got.has(f))return got.get(f);const mod={exports:{}};got.set(f,mod.exports);const rel=path.relative(base,f);
  vm.runInNewContext(comp(f,over[rel]??fs.readFileSync(f,'utf8')),{...G,exports:mod.exports,module:mod,require:id=>id==='three'?T:id.startsWith('@/')?load(find(path.resolve(base,id.slice(2)))):id.startsWith('.')?load(find(path.resolve(path.dirname(f),id))):require(id)});got.set(f,mod.exports);return mod.exports;};return load;}
const md=a=>crypto.createHash('md5').update(a).digest('hex').slice(0,12);
/** Every material's finished words and numbers, every shape. */
function print(room){const out=[],num=v=>v&&v.isTexture?'tex':v&&v.toArray?v.toArray().join():String(v);room.scene.traverse(o=>{if(o.isLight)out.push(['lamp',o.color.getHexString(),o.groundColor.getHexString(),o.intensity].join());const m=o.material;if(!m)return;
  const L=m.isShaderMaterial?{uniforms:m.uniforms,vertexShader:m.vertexShader,fragmentShader:m.fragmentShader}:{uniforms:{},vertexShader:T.ShaderLib[m.isMeshBasicMaterial?'basic':'lambert'].vertexShader,fragmentShader:T.ShaderLib[m.isMeshBasicMaterial?'basic':'lambert'].fragmentShader};if(!m.isShaderMaterial)m.onBeforeCompile(L,{});
  out.push([o.name,m.name,m.customProgramCacheKey().length,m.toneMapped,JSON.stringify(m.defines??{}),md(L.vertexShader),md(L.fragmentShader),Object.keys(L.uniforms).sort().map(k=>k+'='+num(L.uniforms[k].value)).join('|'),Object.keys(o.geometry.attributes).sort().map(k=>k+md(Buffer.from(o.geometry.attributes[k].array.buffer))).join()].join(' '));
  o.userData.fs=L.fragmentShader;o.userData.vs=L.vertexShader;o.userData.u=L.uniforms;});out.push(room.scene.background.getHexString());return out;}
let n=0;const ok=(name,f)=>{f();n++;console.log('ok  ',name);};
const opt={phone:true,reduced:false,found:[]},step={x:4,y:1.6,z:2,yaw:2.4};

ok('without the switch: nothing of it in the room'+(process.env.BASE?', byte for byte the room of '+process.env.BASE:''),()=>{
 for(const search of ['','?look=comic']){const now=world(search),was=process.env.BASE?world(search,{'lib/graphics/diveRoom.ts':execFileSync('git',['show',process.env.BASE+':lib/graphics/diveRoom.ts'],{cwd:base,maxBuffer:1e8}).toString()}):null;
  for(const s of now('lib/town/water/diveSpots.ts').DIVE_SPOTS)for(const lite of [false,true]){const make=l=>{const r=l('lib/graphics/diveRoom.ts').createDiveRoom(s,{...opt,lite});r.frame(3,.016,step);return r;},a=make(now),p=print(a);assert(!/dsNet|vDsK|dsA/.test(a.scene.children.map(o=>(o.userData.fs??'')+(o.userData.vs??'')).join()),s.id);
   if(was){const b=make(was);assert.deepEqual(p,print(b),search+' '+s.id);b.dispose();}a.dispose();}}});

const on=world('?look=comic&sea_surf=1'),M=on('lib/graphics/seaSurfText.ts'),S=on('lib/graphics/seaSurf.ts').SEA_SURF,R=on('lib/graphics/diveRoom.ts'),{DIVE_SPOTS}=on('lib/town/water/diveSpots.ts');
ok('with it: every hour and zone has its colours, the same draws and triangles, no lamp, tone curve or fog left in a pixel',()=>{
 const tones={};for(const mode of ['day','sunset','night'])for(const s of DIVE_SPOTS)for(const lite of [false,true]){if(lite&&mode!=='day')continue;
  S.m=null;const o=R.createDiveRoom(s,{...opt,lite}),was=o.stats();o.dispose();S.m=M;M.setSeaSurf(mode);const r=R.createDiveRoom(s,{...opt,lite});r.frame(3,.016,step);print(r);assert.deepEqual({...r.stats()},{...was},s.id);if(!lite)(tones[mode]??=new Set()).add(r.scene.background.getHexString());
  r.scene.traverse(x=>{const f=x.userData.fs;if(!f||!x.material.isMeshLambertMaterial||!x.name.startsWith('dive-'))return;assert(!/<(lights_lambert_fragment|lights_fragment_\w+|tonemapping_fragment|fog_fragment|normal_fragment_begin)>/.test(f),x.name);assert(f.includes('vDsK')&&x.userData.vs.includes('vDsK='),x.name);assert(!f.includes('vDvAbs;}'),x.name+': the water took its share twice');});
  const reef=r.scene.children.find(x=>x.name==='dive-reef'),reads=(reef.userData.fs.match(/texture\w*\(/g)??[]).length;assert.equal(reads,lite?0:1);if(!lite)assert(reef.userData.fs.includes('textureLod(dsNet'),'its smaller copy by hand (letting the chip choose was the dear part)');
  const c=reef.geometry.attributes.color.array;for(let i=0;i<c.length;i++)assert(c[i]>=0&&c[i]<=1.151,'light '+c[i]);
  const roof=r.scene.children.find(x=>x.name==='dive-surface');assert(roof.userData.fs.includes('uWhale.w>0.'),'the whale still passes');const t=roof.userData.u.dsNet.value;assert(t.image.data.byteLength<=65536);let gone=0;t.addEventListener('dispose',()=>gone++);r.dispose();assert.equal(gone,1,'its picture goes with the room');}
 const all=['day','sunset','night'].flatMap(m=>[...tones[m]]);assert.equal(new Set(all).size,all.length,'no hour has the water of another');S.m=null;});
ok('the hour: the veil on the water line and the water ahead are one colour, darker towards the night',()=>{const L=h=>{const c=new T.Color(h);return c.r*.3+c.g*.55+c.b*.15;},A=M.SEA_UNDER.ahead;assert(L(A.day)>L(A.sunset)&&L(A.sunset)>L(A.night));M.setSeaSurf('night');assert.equal(M.SEA_UNDER.mode,'night');M.setSeaSurf('day');assert.equal(M.SEA_UNDER.mode,'day');});
console.log(n+' passed');
