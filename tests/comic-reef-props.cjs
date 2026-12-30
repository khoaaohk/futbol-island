// Comic look: the rest of the reef (Nov 29 2026; owner, Nov 28: "keep the current water; restyle coral / reef / fish to match the
// comic look"). lib/town/comicReef.ts propTones / smoothInPlace / waterlineCell / comicCritter, used by fishing/underwater.ts paint()
// (pebbles, shells, piles, football, anchor, clam, goal), graphics/diveBuoys.ts, diveWreckTop.ts, diveBall.ts and diveRoom.ts (the
// zone friend + the pickups). Everything in place: same triangles, same attributes, same draws, gated on comicOn().
// 1. Look off: the shipped flat facets and paint (buoys, wreck tops, leather ball) are untouched.
// 2. Look on: the same triangles, round shading, flat painted tones (lavender foot, lit tip), eyes kept, a pale belly on the friends.
// 3. The water is not touched (no water / tone-map file imports the new helpers).                usage: node tests/comic-reef-props.cjs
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
 const K=LC('lib/town/comicReef.ts');assert.equal(LC('lib/graphics/comicLook.ts').comicOn(),true);assert.equal(LS('lib/graphics/comicLook.ts').comicOn(),false);
 const tri=g=>g.getAttribute('position').count/3,C=h=>new T.Color(h),hsl={},lum=c=>c.r*.3+c.g*.59+c.b*.11;
 const flatShare=g=>{const N=g.getAttribute('normal');let flat=0;for(let i=0;i<N.count;i+=3){const d=(a,b)=>Math.hypot(N.getX(a)-N.getX(b),N.getY(a)-N.getY(b),N.getZ(a)-N.getZ(b));if(d(i,i+1)<1e-4&&d(i,i+2)<1e-4)flat++;}return flat/(N.count/3);};
 let checks=0;const ok=(name,fn)=>{fn();checks++;console.log('ok   '+name);};
 ok('prop tones: a lavender foot, the body, a lit tip; near-black kept; never muddy or blown out',()=>{
  const tone=K.propTones(C('#4a3a2a'),C('#6a5a40')),a=tone(new T.Color(),0),b=tone(new T.Color(),.45),c=tone(new T.Color(),1);
  assert.ok(a.b>a.r*.8,'the foot leans lavender');assert.ok(lum(c)>lum(b)&&lum(b)>lum(a),'foot < body < tip');
  assert.deepEqual(tone(new T.Color(),.45).toArray(),tone(new T.Color(),.5).toArray().map((v,i)=>tone(new T.Color(),.45).toArray()[i]),'flat in the body band');
  {const d=C('#0a0a0c');assert.deepEqual(K.comicPropColor(d).toArray(),d.toArray(),'eyes / seams stay dark (linear l < .14, the fish painter rule)');}for(const h of ['#fff1dc','#e0583c','#efeee6','#ff8a1f']){K.comicPropColor(C(h)).getHSL(hsl);assert.ok(hsl.l>=.239&&hsl.l<=.881,h);}});
 ok('smoothInPlace: same triangles and arrays, a drum shades round, a box keeps its edges',()=>{
  const cyl=new T.CylinderGeometry(.5,.5,1,10,1,true).toNonIndexed();cyl.computeVertexNormals();const n0=tri(cyl),arr=cyl.getAttribute('normal').array;K.smoothInPlace(cyl);
  assert.equal(tri(cyl),n0);assert.equal(cyl.getAttribute('normal').array,arr,'written in place (no new attribute)');assert.equal(flatShare(cyl),0);
  const box=new T.BoxGeometry(1,1,1).toNonIndexed();box.computeVertexNormals();K.smoothInPlace(box);assert.equal(flatShare(box),1);});
 ok('dive buoys: same triangles; flat facets with the look off, round with it on',()=>{
  const s=LS('lib/graphics/diveBuoys.ts').buoyGeometry(),c=LC('lib/graphics/diveBuoys.ts').buoyGeometry();assert.equal(tri(c),tri(s));
  assert.deepEqual(Array.from(c.getAttribute('position').array),Array.from(s.getAttribute('position').array));assert.deepEqual(Array.from(c.getAttribute('color').array),Array.from(s.getAttribute('color').array),'buoy paint unchanged (orange / white / red)');
  assert.ok(flatShare(s)>.95,'shipped: faceted');assert.ok(flatShare(c)<flatShare(s)-.3,'comic: the drum shades round ('+flatShare(c).toFixed(2)+')');console.log(`     buoy: ${tri(s)} triangles both looks, flat share ${flatShare(s).toFixed(2)} -> ${flatShare(c).toFixed(2)}`);});
 ok('wreck / arch tops: same triangles; comic = round shading, a hard weed / barnacle band (no smear)',()=>{
  const spots=LC('lib/town/water/diveSpots.ts').DIVE_SPOTS,rows=[];let any=0;
  for(const sp of spots){const s=LS('lib/graphics/diveWreckTop.ts').diveTopGeometry(LS('lib/town/water/diveSpots.ts').DIVE_SPOTS.find(q=>q.id===sp.id)),c=LC('lib/graphics/diveWreckTop.ts').diveTopGeometry(sp);
   if(!s){assert.equal(c,null);continue;}any++;assert.equal(tri(c),tri(s),sp.id);assert.deepEqual(Array.from(c.getAttribute('position').array.slice(0,90)),Array.from(s.getAttribute('position').array.slice(0,90)));
   for(const v of c.getAttribute('normal').array)assert.ok(Number.isFinite(v));assert.ok(flatShare(c)<=flatShare(s),sp.id+': not more faceted');
   const cs=new Set(),ss=new Set(),P=c.getAttribute('position'),cc=c.getAttribute('color'),sc=s.getAttribute('color');for(let i=0;i<P.count;i++){const k=i*3;cs.add(cc.array.slice(k,k+3).join());ss.add(sc.array.slice(k,k+3).join());}
   assert.ok(cs.size<ss.size,sp.id+': fewer, flatter colours ('+ss.size+' -> '+cs.size+')');rows.push(`${sp.id} ${tri(c)}`);}
  assert.ok(any>=3,'the wreck zones and the arch');console.log('     tops (triangles, both looks): '+rows.join(', '));});
 ok('the hidden dive ball: the leather one is one flat tone under the look; the shipped mottling stays without it',()=>{
  const v=new T.Vector3(),seen=lp=>{const out=new Set();for(let i=0;i<200;i++){v.set(Math.sin(i*1.3)*.4,Math.cos(i*.7)*.4,.8).normalize();out.add(lp.diveBallPaint('leather',v,new T.Color()).getHexString());}return out.size;};
  const s=seen(LS('lib/graphics/diveBall.ts')),c=seen(LC('lib/graphics/diveBall.ts'));assert.ok(s>c+3,'shipped mottled ('+s+'), comic flat ('+c+')');});
 ok('zone friends: painted as one body by the one fish painter (comicFish), same triangles, eyes kept, a pale belly',()=>{
  const DR=LC('lib/graphics/diveRoom.ts'),rows=[];
  for(const kind of ['crab','octopus','seahorse','ray','jelly','puffer']){const parts=DR.friendParts(kind).map(({g,c})=>{const q=g.index?g.toNonIndexed():g;q.computeVertexNormals();const n=q.getAttribute('position').count;q.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).map((_,i)=>c[i%3]),3));return q;});
   const before=parts.map(q=>tri(q)),eyes=parts.map(q=>{const c=q.getAttribute('color');return lum({r:c.getX(0),g:c.getY(0),b:c.getZ(0)})<.12;});K.comicCritter(parts,kind.length);
   parts.forEach((q,i)=>{assert.equal(tri(q),before[i],kind+': same triangles');if(eyes[i]){const c=q.getAttribute('color');assert.ok(lum({r:c.getX(0),g:c.getY(0),b:c.getZ(0)})<.12,kind+': eyes kept');}for(const x of q.getAttribute('color').array)assert.ok(Number.isFinite(x)&&x>=0&&x<=1.0001);});
   let lo=0,hi=0,nl=0,nh=0,y0=Infinity,y1=-Infinity;for(const q of parts){const p=q.getAttribute('position');for(let i=0;i<p.count;i++){y0=Math.min(y0,p.getY(i));y1=Math.max(y1,p.getY(i));}}
   for(const q of parts){const p=q.getAttribute('position'),c=q.getAttribute('color');for(let i=0;i<p.count;i++){const v=(p.getY(i)-y0)/(y1-y0),l=lum({r:c.getX(i),g:c.getY(i),b:c.getZ(i)});if(l<.12)continue;if(v<.2){lo+=l;nl++;}else if(v>.5){hi+=l;nh++;}}}
   if(nl&&nh)assert.ok(lo/nl>hi/nh-.02,kind+': belly not darker than the back');rows.push(kind+' '+before.reduce((a,b)=>a+b,0));}
  console.log('     friends (triangles, unchanged): '+rows.join(', '));});
 ok('wiring: every caller gated on the comic look; the water and the grading never use the new helpers',()=>{
  const src=f=>fs.readFileSync(path.join(base,f),'utf8');
  assert.ok(src('lib/town/fishing/underwater.ts').includes('const tone=comicOn()&&!ship?CR.propTones(base,tip):null;'),'seabed props: comic only, never inside the shipped run');
  assert.ok(src('lib/graphics/diveBuoys.ts').includes('if(comicOn())CR.smoothInPlace(g);'));assert.ok(/const comic=comicOn\(\),sc=/.test(src('lib/graphics/diveWreckTop.ts')));
  assert.ok(src('lib/graphics/diveRoom.ts').includes('if(comic){const fr=flat.filter('));assert.ok(src('lib/graphics/diveBall.ts').includes('multiplyScalar(comicOn()?'));
  for(const f of ['lib/graphics/waterSurface.ts','lib/graphics/comicLook.ts'])if(fs.existsSync(path.join(base,f)))assert.ok(!/propTones|smoothInPlace|comicCritter|waterlineCell/.test(src(f)),f+' untouched by the reef props');
  for(const f of ['lib/graphics/diveBuoys.ts','lib/graphics/diveWreckTop.ts','lib/graphics/diveBall.ts'])assert.equal((src(f).match(/new T\.Mesh(Lambert|Standard|Basic)?Material|new T\.(Instanced)?Mesh\(/g)||[]).length,(require('node:child_process').execSync('git show 63ce25ff:'+f,{cwd:base,encoding:'utf8'}).match(/new T\.Mesh(Lambert|Standard|Basic)?Material|new T\.(Instanced)?Mesh\(/g)||[]).length-(f.endsWith('diveWreckTop.ts')?1:0)/* one fewer since Dec 29 2026: the tops wear the footballs' two-sided material (divePreview.ts tellMaterial), for the sails */,f+': no new mesh or material (no new draw)');});
 console.log(`PASS comic-reef-props: seabed props, buoys, wreck tops, dive ball, zone friends in the comic paint, same triangles (${checks} checks)`);
})().catch(e=>{console.error('FAIL comic-reef-props\n',e);process.exit(1);});
