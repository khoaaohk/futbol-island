// Comic sea animals (lib/graphics/comicSeaLife.ts; Nov 28 2026 night, owner: "we need to improve the water, fish, and coral").
// 1. Every species has its comic program under the look (own cache key, the painted pattern spliced in) and none has it without the look.
// 2. Counts per heat tier are unchanged (openSeaCounts, zoneLifeCounts, summitSeaLifeCounts, the instanced counts the builders set).
// 3. Triangle budget: every species' comic geometry has exactly the shipped triangles (paint only); no new mesh / draw in any builder.
// 4. Paint: the body marker is white under the look (the fragment paints it), the shipped paint is untouched without it; turtle cleaner.
//    usage: node tests/comic-sealife.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
(async()=>{
 const utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 // a small module loader (the pattern of scripts/island-world-load.cjs, without building the town): one context per look
 const loader=search=>{const cache=new Map(),storage={getItem:()=>null,setItem(){},removeItem(){}};
  const sandbox={console:{log(){},warn(){},error:console.error,info(){}},Math,URLSearchParams,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,WeakSet,Date,JSON,Array,Object,Promise,Number,String,Symbol,Error,
   window:{matchMedia:()=>({matches:false}),location:{search},localStorage:storage,addEventListener(){},devicePixelRatio:1},localStorage:storage,navigator:{userAgent:'node'},document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({data:new Uint8ClampedArray(4),addColorStop(){}})}),style:{}}),addEventListener(){}},setTimeout,clearTimeout,queueMicrotask,process:{env:{}}};
  const resolve=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);};
  const load=file=>{if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
   const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
   vm.runInNewContext(out,{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
  return rel=>load(path.join(base,rel));};
 const LC=loader('?look=comic'),LS=loader('');
 let checks=0;const ok=(name,fn)=>{fn();checks++;console.log('ok   '+name);};
 const tri=g=>g.getAttribute('position').count/3;
 // run a material's onBeforeCompile on its own shader lib source; return the patched sources
 const compiled=(m,lib)=>{const sh={uniforms:{},vertexShader:T.ShaderLib[lib].vertexShader,fragmentShader:T.ShaderLib[lib].fragmentShader};m.onBeforeCompile(sh,null);return sh;};
 const meshes=(root)=>{const out=[];root.traverse(o=>{if(o.isMesh)out.push(o);});return out;};
 ok('whale shark + humpback: comic program under the look only, same triangles, body painted by the fragment',()=>{
  for(const kind of ['whale-shark','humpback']){const c=LC('lib/graphics/whaleShark.ts').createWhaleSharkShared(kind),s=LS('lib/graphics/whaleShark.ts').createWhaleSharkShared(kind);
   assert.equal(tri(c.geometry),tri(s.geometry),kind+' triangles');assert.match(c.material.customProgramCacheKey(),/-comic$/);assert.doesNotMatch(s.material.customProgramCacheKey(),/comic/);
   const cf=compiled(c.material,'basic').fragmentShader,sf=compiled(s.material,'basic').fragmentShader;assert.match(cf,/csBand\(vVeilN\)/);assert.match(cf,/csEye/);assert.doesNotMatch(sf,/csBand/);
   const col=c.geometry.getAttribute('color');let white=0;for(let i=0;i<c.geometry.userData.bodyVerts;i++)if(col.getX(i)+col.getY(i)+col.getZ(i)>2.99)white++;assert.ok(white>c.geometry.userData.bodyVerts*.9,kind+' body marker');
   const sc=s.geometry.getAttribute('color');let sw=0;for(let i=0;i<sc.count;i++)if(sc.getX(i)+sc.getY(i)+sc.getZ(i)>2.99)sw++;assert.equal(sw,0,kind+' shipped paint untouched');}});
 ok('sharks: comic program (tail beat + gills + eye), counts and triangles as shipped',()=>{
  const c=LC('lib/graphics/caySharks.ts').createCaySharks(new T.Scene(),{phone:false}),s=LS('lib/graphics/caySharks.ts').createCaySharks(new T.Scene(),{phone:false});
  const mc=meshes(c.root),ms=meshes(s.root);assert.equal(mc.length,ms.length,'same meshes');mc.forEach((m,i)=>{assert.equal(m.count,ms[i].count,m.name+' count');assert.equal(tri(m.geometry),tri(ms[i].geometry),m.name+' tris');});
  assert.equal(mc[0].material.customProgramCacheKey(),'shark-body-sea-comic');assert.equal(ms[0].material.customProgramCacheKey(),'shark-body-sea');
  const sh=compiled(mc[0].material,'basic');assert.match(sh.vertexShader,/uCsTime/);assert.match(sh.fragmentShader,/gill/);});
 ok('rays: comic program on both materials (lit one keeps its own light), counts and triangles as shipped',()=>{
  for(const opt of [{},{name:'open-sea-rays',groups:LS('lib/town/seaLifeAreas.ts').OPEN_SEA_RAY_GROUPS}]){
   const c=LC('lib/graphics/cayMantas.ts').createCayMantas(new T.Scene(),{phone:false,...opt}),s=LS('lib/graphics/cayMantas.ts').createCayMantas(new T.Scene(),{phone:false,...opt});
   const mc=meshes(c.root),ms=meshes(s.root);assert.equal(mc.length,ms.length);mc.forEach((m,i)=>{assert.equal(m.count,ms[i].count,m.name);assert.equal(tri(m.geometry),tri(ms[i].geometry));});
   const keys=new Set(mc.map(m=>m.material.customProgramCacheKey()));assert.deepEqual([...keys].sort(),['manta-wing-wave-sea-comic','manta-wing-wave-sea-comic-lit']);
   assert.deepEqual([...new Set(ms.map(m=>m.material.customProgramCacheKey()))],['manta-wing-wave-sea']);
   const u=mc.find(m=>!m.material.isMeshLambertMaterial),l=mc.find(m=>m.material.isMeshLambertMaterial);assert.match(compiled(u.material,'basic').fragmentShader,/csBand/);assert.doesNotMatch(compiled(l.material,'lambert').fragmentShader,/\*csBand/);
   assert.equal(typeof c.setFx,'function');}});
 ok('zone life: fish wag + jelly pulse / rim glow under the look only; turtle paint cleaner; counts and triangles as shipped',()=>{
  const c=LC('lib/graphics/zoneLife.ts').createZoneLife(new T.Scene(),{phone:false}),s=LS('lib/graphics/zoneLife.ts').createZoneLife(new T.Scene(),{phone:false});
  const mc=meshes(c.root),ms=meshes(s.root);assert.equal(mc.length,ms.length);mc.forEach((m,i)=>{assert.equal(m.instanceMatrix.count,ms[i].instanceMatrix.count,m.name);assert.equal(tri(m.geometry),tri(ms[i].geometry),m.name);
   assert.equal(!!m.geometry.getAttribute('aCsWag'),!/turtle/.test(m.name),m.name+' aCsWag');assert.equal(!!ms[i].geometry.getAttribute('aCsWag'),false);});
  assert.equal(mc[0].material.customProgramCacheKey(),'zone-life-sea-turtle-comic');const sh=compiled(mc[0].material,'lambert');assert.match(sh.vertexShader,/aCsWag/);assert.match(sh.vertexShader,/transformed=stP;\s*\{float csPh/);assert.match(sh.fragmentShader,/vCsWag<0\./);
  const tc=LC('lib/graphics/seaTurtle.ts').seaTurtleGeometry(),ts2=LS('lib/graphics/seaTurtle.ts').seaTurtleGeometry();assert.equal(tri(tc),tri(ts2));
  const sat=g=>{const a=g.getAttribute('color'),k=new T.Color(),h={};let s=0;for(let i=0;i<a.count;i++){k.fromBufferAttribute(a,i).getHSL(h);s+=h.s;}return s/a.count;};assert.ok(sat(tc)>sat(ts2)*1.1,'comic turtle paint is cleaner / more saturated');});
 ok('counts per heat tier are the shipped ones (nothing new on the lowest tier)',()=>{
  const A=LC('lib/town/seaLifeAreas.ts'),B=LS('lib/town/seaLifeAreas.ts'),SA=LC('lib/town/summitSeaLife.ts'),SB=LS('lib/town/summitSeaLife.ts');
  const J=JSON.stringify;for(const tier of [0,1,2,3,4])for(const ph of [false,true]){assert.equal(J(A.openSeaCounts(tier,ph)),J(B.openSeaCounts(tier,ph)));assert.equal(J(A.zoneLifeCounts(tier,ph)),J(B.zoneLifeCounts(tier,ph)));assert.equal(J(SA.summitSeaLifeCounts(tier,ph)),J(SB.summitSeaLifeCounts(tier,ph)));}});
 console.log(`comic-sealife: ${checks} checks ok`);
})().catch(e=>{console.error(e);process.exit(1);});
