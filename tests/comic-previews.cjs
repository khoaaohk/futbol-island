// The comic look on the small 3D PREVIEW views (Nov 29 2026, coverage audit batch A; lib/graphics/comicPreviewLook.ts): the character
// preview (title / creator / wardrobe / position guide), the shop / backpack / costume pictures and the gashapon toy viewer.
// - the helper does nothing without `?look=comic` (and with the review switch `&previews=0`): null, the renderer untouched;
// - under the look it wraps THIS renderer's render: the island's chunks + AgX are in place only while it draws, then restored;
// - thumbnails (`ink:'none'`, the default): the scene is drawn ONCE, no render target, no full-screen pass; the hero canvas
//   (`ink:'pass'`): one target, one full-screen triangle, the island composite with the picture's alpha kept;
// - no WebGL context of its own; dispose puts everything back; sample kit / ball colours are not touched; the 2D ink draws the
//   picture last, unchanged; the ink line is relatively thicker on a thumbnail than on a hero canvas;
// - each preview goes through the helper under the look and not without it; the CSS stages are scoped to the look.
// usage: node tests/comic-previews.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8'),count=(s,re)=>(s.match(re)||[]).length;
const T=require('three');
(async()=>{
 // a small module loader (the helper and what it imports only; scripts/island-world-load.cjs would build the whole town)
 const ts=require('typescript'),vm=require('node:vm');
 const loader=(search,document)=>{const cache=new Map(),storage={getItem:()=>null,setItem(){},removeItem(){}};
  const sandbox={console,Math,URLSearchParams,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,WeakSet,Date,JSON,Array,Object,Promise,
   window:{matchMedia:()=>({matches:false}),location:{search},localStorage:storage,addEventListener(){},removeEventListener(){},devicePixelRatio:1},localStorage:storage,navigator:{userAgent:'node'},document:document??{createElement:()=>({width:0,height:0,style:{},getContext:()=>null}),addEventListener(){}},setTimeout,clearTimeout,queueMicrotask,process:{env:{NODE_ENV:'test'}}};
  const resolve=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);};
  const load=file=>{if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
   const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
   vm.runInNewContext(out,{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
  return rel=>load(path.join(base,rel));};
 const world=async(search,document)=>{const L=loader(search,document);return {P:L('lib/graphics/comicPreviewLook.ts'),C:L('lib/graphics/comicLook.ts'),I:L('lib/graphics/islandLighting.ts')};};
 // a stand-in renderer: records what a draw sees (the chunk table, the tone curve, the target)
 const fake=()=>{const seen=[],r={toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1,info:{render:{calls:0,triangles:0}},domElement:{clientHeight:300},target:null,targets:[],
  render(scene,camera){seen.push({lit:T.ShaderChunk.lights_fragment_begin.includes('#define COMIC_LIT'),tone:r.toneMapping,target:r.target,scene});},compile(){return new Set();},
  getRenderTarget(){return r.target;},setRenderTarget(t){r.target=t;if(t)r.targets.push(t);},getCurrentViewport(v){return v.set(0,0,600,600);},getPixelRatio(){return 2;}};return {r,seen};};
 const kit=()=>[new T.MeshStandardMaterial({color:'#e2604a'}),new T.MeshStandardMaterial({color:'#2a5bd7'}),new T.MeshStandardMaterial({color:'#f2c230'}),new T.MeshStandardMaterial({color:'#ffffff'})];
 const cam=new T.PerspectiveCamera(32,1,.1,20),chunk0=T.ShaderChunk.lights_fragment_begin;

 // 1. off: nothing
 for(const search of ['','?look=comic&previews=0','?look=paper']){const {P}=await world(search),{r}=fake(),own=r.render,scene=new T.Scene();
  assert.equal(P.comicPreviewOn(),false,`"${search}": the previews' switch is off`);
  assert.equal(P.installComicPreviewLook(r,scene,{ink:'pass',plinth:{radius:1}}),null,`"${search}": no look`);
  assert.equal(r.render,own,'the renderer is untouched');assert.equal(scene.children.length,0,'nothing is added to the scene');}

 // 2. on, thumbnail path: one draw, no target, chunks only while drawing
 {const {P,I}=await world('?look=comic'),{r,seen}=fake(),own=r.render,scene=new T.Scene(),mats=kit(),hex=mats.map(m=>m.color.getHex());
  mats.forEach(m=>scene.add(new T.Mesh(new T.SphereGeometry(.3,8,6),m)));
  assert.equal(P.comicPreviewOn(),true,'?look=comic turns the previews on');
  const before={...P.COMIC_PREVIEW_STATS},look=P.installComicPreviewLook(r,scene,{});
  assert.ok(look,'the look installs');assert.equal(P.installComicPreviewLook(r,scene,{}),look,'idempotent per renderer');
  assert.notEqual(r.render,own,'render is wrapped');
  r.render(scene,cam);
  assert.equal(seen.length,1,'a thumbnail frame draws the scene once: no extra pass');
  assert.equal(seen[0].lit,true,'the island chunks are in place while it draws');assert.equal(seen[0].tone,T.AgXToneMapping,'AgX while it draws');assert.equal(seen[0].target,null,'straight to the canvas');
  assert.equal(r.targets.length,0,'no render target for thumbnails');assert.equal(look.pass,false);
  assert.equal(T.ShaderChunk.lights_fragment_begin,chunk0,'the chunk table is restored after the draw');assert.equal(r.toneMapping,T.ACESFilmicToneMapping,'the tone curve is restored');
  assert.equal(P.COMIC_PREVIEW_STATS.passFrames,before.passFrames,'no pass frame counted');
  // lights: the look's Day preset, key under the island's sun, a rim
  const D=I.COMIC_LIGHT_PRESETS.day;assert.ok(look.hemi&&look.key&&look.rim,'hemisphere, key and rim');
  assert.equal(look.hemi.intensity,D.hemi);assert.ok(look.key.intensity>0&&look.key.intensity<=D.direct,'key at or under the island sun');assert.ok(look.rim.intensity<look.key.intensity,'the rim is the weaker light');
  assert.equal('#'+look.key.color.getHexString(),D.sun.toLowerCase(),'the key is the look\'s sun colour');
  // colours of the subject are not touched
  assert.deepEqual(mats.map(m=>m.color.getHex()),hex,'sample kit / ball colours unchanged');
  look.dispose();assert.equal(r.render,own,'dispose restores render');assert.equal(scene.children.filter(o=>o.isLight).length,0,'dispose removes the lights it made');
  assert.equal(P.COMIC_PREVIEW_STATS.live,before.live,'live count back');}

 // 3. on, hero path: one target, one triangle, adopted lights, stand
 {const {P}=await world('?look=comic'),{r,seen}=fake(),scene=new T.Scene(),hemi=new T.HemisphereLight(),key=new T.DirectionalLight();key.position.set(-3,6,4);scene.add(hemi,key);
  const look=P.installComicPreviewLook(r,scene,{ink:'pass',lights:{hemi,key},plinth:{radius:1.7,height:.16},ground:{radius:.6},height:()=>300});
  assert.equal(look.key,key,'the preview\'s own key is adopted');assert.deepEqual(key.position.toArray(),[-3,6,4],'its position (shadow set-up) stays');
  assert.ok(look.plinth&&look.plinth.parent===scene&&look.ground,'stand and contact shade added');
  r.render(scene,cam);
  assert.equal(seen.length,2,'hero frame: the scene, then ONE full-screen triangle');assert.ok(seen[0].target&&seen[0].target.isWebGLRenderTarget,'the scene goes into the target');
  assert.equal(seen[1].target,null,'the composite goes to the canvas');assert.notEqual(seen[1].scene,scene);
  r.render(scene,cam);assert.equal(new Set(r.targets).size,1,'one target, reused');assert.equal(look.pass,true);
  // an orthographic / off-screen draw is passed through
  r.target={};r.render(scene,cam);assert.equal(seen.length,5,'a draw into another target is not composited');r.target=null;
  look.dispose();assert.equal(scene.children.includes(hemi)&&scene.children.includes(key),true,'adopted lights stay in the scene');
  assert.equal(scene.getObjectByName('comic-preview-plinth'),undefined,'the stand is removed');}

 // 4. the composite: the island's program, alpha kept; ink width by canvas height
 {const {P,C}=await world('?look=comic');
  for(const smooth of [false,true]){const f=P.previewCompositeFrag(smooth),src=smooth?C.COMIC_SMOOTH_FRAG:C.COMIC_COMPOSITE_FRAG;assert.ok(f,'composite available');
   assert.ok(f.startsWith(src.slice(0,src.lastIndexOf('}'))),'it is the island composite');assert.match(f,/gl_FragColor\.a=max\(px\.a,e\*\.88\);\s*\}$/,'plus one line: the picture\'s alpha and the ink');}
  const w=P.comicPreviewInkPx;assert.ok(w(100)>=1&&w(900)<=3,'between 1 and 3 CSS px');assert.ok(w(100)<w(480),'a taller canvas gets a wider line');
  assert.ok(w(100)/100>w(480)/480*1.8,'relatively thicker on a thumbnail than on a hero canvas');}

 // 5. the 2D ink: the picture is drawn last, untouched
 {const calls=[],ctxOf=c=>({canvas:c,globalAlpha:1,globalCompositeOperation:'source-over',fillStyle:'',drawImage(...a){calls.push({on:c,a,alpha:this.globalAlpha});},fillRect(){}});
  const document={createElement:()=>{const c={width:0,height:0};c.getContext=()=>c.ctx??(c.ctx=ctxOf(c));return c;}};
  const {P}=await world('?look=comic',document),src={tag:'snapshot'},out=P.comicCutoutInk(src,340,220,120);
  const mine=calls.filter(c=>c.on===out),last=mine[mine.length-1];assert.equal(mine.length,9,'eight ink copies + the picture');assert.equal(last.a[0],src,'the picture is drawn last');assert.equal(last.alpha,1,'at full strength');
  assert.deepEqual(last.a.slice(1),[0,0,340,220],'in place');assert.ok(mine.slice(0,8).every(c=>c.a[0]!==src),'the ink copies are the tinted silhouette, not the picture');}

 // 6. each preview goes through the helper, only under the look; no extra context
 const helper=read('lib/graphics/comicPreviewLook.ts');
 assert.equal(count(helper,/new T\.WebGLRenderer\(/g),0,'the helper makes no renderer / context');assert.equal(count(helper,/getContext\('webgl/g),0);
 assert.equal(count(helper,/new T\.WebGLRenderTarget\(/g),1,'one render target (hero pass only)');
 assert.match(helper,/if\(!comicPreviewOn\(\)\)return null;/,'null without the switch');
 const cp=read('components/CharacterPreview.tsx');
 assert.match(cp,/installComicPreviewLook\(renderer,scene,\{ink:(fullLook\?'pass':'none'|(light\?'none':)?'pass'),lights:\{hemi,key:sun\}/,'character preview: the helper with the ink pass (one hero canvas) and its own lights');
 assert.match(cp,/if\(comic\)(?:\{if\(element\))?element\.dataset\.comicTone=male\?'sky':'coral';\}?else scene\.background=new T\.Color\(male\?'#a9cfe5':'#e8b6aa'\);/,'the shipped backdrop colours stay without the look');/* {if(element)...}: lag_lookkeep (4f1116c9d) keeps the stage while the host is detached */
 /* lag_lookkeep (4f1116c9d): the stage splits into detach() (host class + tone off, every close) and dispose() (look freed; also when a kept stage is released) */assert.match(cp,/const dispose=\(\)=>\{disposed=true;if\(comic\)comic\.dispose\(\);/,'disposed with the preview');assert.match(cp,/const detach=\(\)=>\{disposed=true;if\(comic&&element\)\{element\.classList\.remove\(stage\.stage\);delete element\.dataset\.comicTone;\}/,'host stage class removed on detach');assert.match(cp,/return\(\)=>\{s\.detach\(\);if\(!keep\|\|!parkKept\(s\)\)s\.dispose\(\);\};/,'every close detaches; not kept = disposed');
 assert.equal(count(cp,/new T\.WebGLRenderer\(/g),1,'character preview: still one renderer');
 for(const host of ['components/IslandOnboarding.tsx','components/CharacterCustomizer.tsx','components/PositionGuide.tsx'])assert.match(read(host),/<CharacterPreview /,host+' shows the shared character preview');
 const tv=read('lib/gashapon/toyViewer.ts');
 assert.match(tv,/const look=real\?installComicPreviewLook\(renderer as T\.WebGLRenderer,scene,\{ink:'pass',lights:\{hemi:sHemi,key:sKey\}/,'toy viewer: the helper on the real renderer only');
 assert.match(tv,/look\?\.dispose\(\);scene\.clear\(\);renderer\.dispose\(\);/,'disposed with the viewer');assert.equal(count(tv,/new T\.WebGLRenderer\(/g),1,'toy viewer: still one renderer');
 assert.match(read('components/GashaponToyViewer.tsx'),/data-look=\{comicPreviewOn\(\)\?'comic':undefined\}/,'toy viewer stage only under the look');
 const toyCss=read('components/GashaponToyViewer.module.css').split('\n').filter(l=>/data-look/.test(l));assert.ok(toyCss.length>=2&&toyCss.every(l=>l.startsWith('.root[data-look=comic]')),'toy stage CSS scoped to data-look=comic');
 const sp=read('components/StorePreviews.tsx'),cs=read('components/CostumePreviews.tsx');
 for(const [n,s] of [['StorePreviews',sp],['CostumePreviews',cs]]){
  assert.match(s,/comic:boolean\|'ink'=comicPreviewOn\(\)\?'ink':false\)/,n+': the look is the default under the switch, off without it');
  assert.equal(count(s,/new T\.WebGLRenderer\(/g),1,n+': still one temporary renderer');assert.match(s,/renderer\??\.forceContextLoss\(\)/,n+': the temporary context is still released');
  assert.equal(count(s,/WebGLRenderTarget|EffectComposer/g),0,n+': no render pass for thumbnails');
  assert.match(s,/comicCutoutInk\(/,n+': inked in 2D');}
 assert.match(sp,/if\(comic!=='ink'\)return c\.toDataURL\('image\/png'\);/,'store pictures: untouched snapshot unless the look asks for ink');
 assert.match(cs,/if\(comic==='ink'\)\{const k=comicCutoutInk\(/,'costume pictures: ink only under the look');
 const stage=read('components/ComicPreviewStage.module.css');assert.ok(!/animation|transition/.test(stage),'the stage is static (reduced motion needs no branch)');
 assert.ok(!/animation|requestAnimationFrame|setInterval/.test(helper),'the helper animates nothing');
 console.log('comic previews: ok (off = untouched; thumbnails 1 draw, 0 targets; hero 1 target + 1 triangle; colours kept; 4 views through the helper)');
})().catch(e=>{console.error(e);process.exit(1);});
