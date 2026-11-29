// Comic look on the vending machines and the island gashapon machines (Nov 29 2026; lib/graphics/vendingComic.ts,
// lib/graphics/vendingMachines.ts, components/VendingFace.module.css, lib/graphics/gashaponMesh.ts, lib/town/gashaponWorld.ts).
// Builds every machine twice in Node, with the look off and on, and checks: where each machine stands, its collider, its pick box
// and the close-up's cut ranges are the same; the look only ADDS triangles, inside a budget, in the same single mesh; the painted
// face says the same things (greeting included) plus the header signs; every item on every page of every machine has a comic
// shading path and takes it only under the look, with its own colours untouched; the comic CSS is scoped to data-look=comic;
// the gashapon machines only gain pieces under the look and keep their footprint.
// usage: node tests/comic-vending.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const T=require('three');
const same=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);// values come from other vm realms
function world(search){
 const log=[],storage=new Map(),localStorage={getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
 const recorder=()=>new Proxy({},{get:(t,k)=>k in t?t[k]:(k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='measureText'?()=>({width:10}):k==='getImageData'?()=>({data:new Uint8Array(4)}):(...a)=>{log.push([String(k),...a]);}),set:(t,k,v)=>{t[k]=v;log.push(['='+String(k),v]);return true;}});
 const ctx=recorder(),document={createElement:()=>({width:0,height:0,getContext:()=>ctx,style:{}})};
 class Image{set src(v){this._src=v;}get src(){return this._src;}}
 const window=search===null?undefined:{location:{search,hostname:'localhost'},matchMedia:()=>({matches:false}),devicePixelRatio:1,innerWidth:1280,innerHeight:800,addEventListener(){},removeEventListener(){}};
 const STUBS={'lib/arcade/arcadeWallet.ts':{readArcadeWallet:()=>({balance:0}),useArcadeWallet:()=>({balance:0,packs:[]}),purchaseMysteryPack:async()=>({ok:false,reason:'stub'}),ARCADE_WALLET_KEY:'fi2-arcade-wallet-v1'}};
 const cache=new Map();
 function load(file){
  if(!path.isAbsolute(file))file=path.join(root,file);
  const rel=path.relative(root,file);if(STUBS[rel])return STUBS[rel];if(cache.has(file))return cache.get(file).exports;
  if(file.endsWith('.json'))return JSON.parse(fs.readFileSync(file,'utf8'));
  const mod={exports:{}};cache.set(file,mod);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true,jsx:ts.JsxEmit.React}}).outputText;
  vm.runInNewContext(out,{exports:mod.exports,module:mod,Math,JSON,Set,Map,WeakSet,WeakMap,Object,Array,Number,String,Symbol,Promise,Error,Float32Array,Uint32Array,Uint16Array,Int32Array,Uint8Array,ArrayBuffer,DataView,console,localStorage,document,Image,window,navigator:undefined,queueMicrotask,setTimeout,clearTimeout,URLSearchParams,URL,process:{env:{NODE_ENV:'test'}},performance,
   require:id=>{
    if(id.startsWith('three/examples/'))return load(path.join(root,'node_modules',id));
    if(!id.startsWith('.')&&!id.startsWith('@/'))return require(id);
    const base=id.startsWith('@/')?path.join(root,id.slice(2)):path.resolve(path.dirname(file),id);
    for(const f of [base,base+'.ts',base+'.tsx',base+'.js',path.join(base,'index.ts')])if(fs.existsSync(f)&&fs.statSync(f).isFile())return load(f);
    throw new Error('Cannot resolve '+id+' from '+file);}});
  return mod.exports;
 }
 return {load,log,ctx};
}
const OFF=world(''),ON=world('?look=comic');
assert.equal(OFF.load('lib/graphics/comicLook.ts').comicOn(),false);assert.equal(ON.load('lib/graphics/comicLook.ts').comicOn(),true);
const tri=g=>g.getAttribute('position').count/3,texts=w=>new Set(w.log.filter(e=>e[0]==='fillText').map(e=>e[1]));
const rows=[];

// 1. The machines: same places, colliders, pick boxes and cut ranges; the look only appends triangles to the one mesh, in budget.
const build=w=>{const V=w.load('lib/graphics/vendingMachines.ts'),scene=new T.Scene();return {V,m:V.createVendingMachines(scene,{coins:()=>96,viewport:()=>({width:1280,height:800,dpr:1})}),scene};};
const a=build(OFF),b=build(ON);
{
 assert.equal(a.m.entries.length,b.m.entries.length);same(a.m.obstacles,b.m.obstacles,'colliders unchanged');
 let off=0,on=0,max=0;
 a.m.entries.forEach((e,i)=>{const f=b.m.entries[i],id=e.machine.id;
  same([f.machine.id,f.mesh.position.toArray(),f.mesh.rotation.y,f.mesh.scale.x],[id,e.mesh.position.toArray(),e.mesh.rotation.y,e.mesh.scale.x],id+': stands where it stood');
  same([f.box.min.toArray(),f.box.max.toArray()],[e.box.min.toArray(),e.box.max.toArray()],id+': the pick box is the shipped one');
  same(f.geometry.userData.cut,e.geometry.userData.cut,id+': the close-up cuts the same vertices');
  assert.equal(e.geometry.userData.comicExtras,undefined,id+': nothing added without the look');
  const [base,extra]=f.geometry.userData.comicExtras;assert.equal(base/3,tri(e.geometry),id+': the shipped parts come first, unchanged in count');assert.equal(base+extra,f.geometry.getAttribute('position').count);
  const p=e.geometry.getAttribute('position').array,q=f.geometry.getAttribute('position').array;for(let k=0;k<p.length;k++)if(p[k]!==q[k])assert.fail(id+': a shipped vertex moved');
  for(const v of f.geometry.getAttribute('position').array)assert.ok(Number.isFinite(v));
  assert.equal(f.mesh.material,b.m.entries[0].mesh.material,'one shared material (merged batch per machine, one draw)');
  off+=tri(e.geometry);on+=tri(f.geometry);max=Math.max(max,extra/3);});
 assert.ok(max<=430,`street extras per machine ${max} <= 430 triangles`);
 assert.equal(a.scene.children.length,b.scene.children.length,'no new scene object (no new draw) on the street');
 rows.push(`street machines: ${a.m.entries.length} draws -> ${b.m.entries.length} draws; triangles ${off} -> ${on} (+${on-off}; at most +${max} a machine)`);
 // header shapes by data: free-standing machines carry a sign (all three shapes in use), the shop-front and drink machines keep a low top
 const C=ON.load('lib/graphics/vendingComic.ts'),shapes=b.m.entries.map(e=>C.vendingHeaderShape(e.machine));
 same([...new Set(shapes.filter(s=>s!=='none'))].sort(),['arch','board','crown']);
 for(const e of b.m.entries)if(e.machine.drinks||/^(plaza|caykonbini|summit|stadium)$/.test(e.machine.id))assert.equal(C.vendingHeaderShape(e.machine),'none',e.machine.id+' keeps a low top');
 // soft pools on the pavement: one a machine outside the stations, 1.25 m in front of it
 const spots=C.vendingGlowSpots(),out=b.m.entries.filter(e=>!e.machine.station);assert.equal(spots.length,out.length);
 spots.forEach((s,i)=>{const m=out[i].machine;assert.ok(Math.abs(Math.hypot(s.x-m.x,s.z-m.z)-1.25)<.02);assert.ok(Math.abs(s.floor-m.y)<.05);});
}
// 2. The close-up: the same four meshes a machine, the inside gains its lit panel / spots / strips / stands in budget.
{
 const kids=(x,id)=>{x.m.focus(id,()=>{});const e=x.m.entries.find(e=>e.machine.id===id),k=e.mesh.children.filter(c=>c.name==='vending-closeup');return k;};
 const p=kids(a,'clubgrounds'),q=kids(b,'clubgrounds');assert.equal(p.length,4);assert.equal(q.length,4,'close-up: four draws, as shipped');
 const t0=p.reduce((n,m)=>n+tri(m.geometry),0),t1=q.reduce((n,m)=>n+tri(m.geometry),0);assert.ok(t1>t0&&t1-t0<=900,`close-up extras ${t1-t0} <= 900`);
 rows.push(`close-up (one machine): 4 draws -> 4 draws; triangles ${t0} -> ${t1}`);
 // 3. The painted face says the same things under the look (the greeting, COINS, PUSH, every price and name), plus the header signs.
 const off=texts(OFF),on=texts(ON);for(const t of off)assert.ok(on.has(t),'still painted under the look: '+t);
 for(const t of ['いらっしゃいませ!','Pick an item','COINS','PUSH'])assert.ok(on.has(t)&&off.has(t),t);
 same([...on].filter(t=>!off.has(t)).sort(),['BALLS · BOOKS · RIDES','DRINKS','ISLAND SHOP','のみもの'].sort(),'the only new text is the header signs');
 assert.ok(!OFF.log.some(e=>e[0]==='=fillStyle'&&e[1]==='#231a2e'),'no ink without the look');
}
// 4. The items: every page of every machine.
{
 const PATH={display:'art',pack:'art',ball:'ball',scooter:'preview',bike:'preview',moped:'preview',jetpack:'preview',costume:'costume'};
 const Cat=ON.load('lib/town/vendingCatalog.ts'),kind=i=>i.kind==='gear'?i.storeItem.category:i.kind;let pages=0,items=0;const seen=new Set();
 for(const m of Cat.VENDING_MACHINES.filter(m=>!m.drinks)){const all=Cat.machineStock(m.id).flatMap(r=>r.items);
  if(m.id==='clubgrounds')assert.equal(Math.ceil(all.length/6),11,'eleven pages on the machine in the owner\'s pictures');
  for(let i=0;i<all.length;i+=6){pages++;for(const it of all.slice(i,i+6)){items++;assert.ok(PATH[kind(it)],`${m.id} page ${i/6+1}: ${it.id} (${kind(it)}) has a comic shading path`);seen.add(kind(it));}}}
 for(const k of Object.keys(PATH))if(k!=='display'||seen.has(k))assert.ok(seen.has(k),k+' is sold');
 rows.push(`items: ${items} slots on ${pages} pages, kinds ${[...seen].join(' ')}`);
 // 4a. flat art (books, packs): ink + band only under the look; every colour the shipped art paints is still painted, in order.
 const art=w=>{const P=w.load('lib/graphics/vendingProductArt.ts'),C2=w.load('lib/town/vendingCatalog.ts'),out={};
  for(const it of new Map(C2.VENDING_MACHINES.filter(m=>!m.drinks).flatMap(m=>C2.machineStock(m.id).flatMap(r=>r.items)).filter(i=>i.kind==='display'||i.kind==='pack').map(i=>[i.id,i])).values()){
   const from=w.log.length;P.drawVendingProduct(w.ctx,it.id,it.kind,64,71,64,false);out[it.id]=w.log.slice(from);}return out;};
 const S0=ON.load('lib/graphics/vendingComic.ts').VENDING_COMIC_STATS,art0=S0.art;assert.ok(art0>0,'the machine glass painted its books and packs through the comic path');const offArt=art(OFF),onArt=art(ON);
 assert.ok(Object.keys(offArt).length>=20);assert.equal(S0.art-art0,Object.keys(onArt).length,'every book and pack took the comic path');assert.equal(OFF.load('lib/graphics/vendingComic.ts').VENDING_COMIC_STATS.art,0);
 for(const id of Object.keys(offArt)){const fills=l=>l.filter(e=>e[0]==='=fillStyle').map(e=>typeof e[1]==='string'?e[1]:'gradient'),f0=fills(offArt[id]),f1=fills(onArt[id]);let k=0;for(const c of f1)if(c===f0[k])k++;
  assert.equal(k,f0.length,id+': its own colours are painted unchanged');
  assert.ok(onArt[id].some(e=>e[0]==='=strokeStyle'&&e[1]==='#231a2e'),id+': inked under the look');assert.ok(!offArt[id].some(e=>e[1]==='#231a2e'),id+': no ink without it');
  const t=l=>l.filter(e=>e[0]==='fillText').map(e=>e[1]);same(t(onArt[id]),t(offArt[id]),id+': cover text unchanged');}
 // 4b. balls: the baked picture is kept; the overlay only shades part of it (partial alpha, clipped to the ball) and inks the edge.
 {const C=ON.load('lib/graphics/vendingComic.ts'),from=ON.log.length;C.comicBallOverlay(ON.ctx,50,50,96);const l=ON.log.slice(from);
  assert.equal(l.find(e=>e[0]==='=globalCompositeOperation')[1],'source-atop','the band is clipped to the ball');
  for(const e of l.filter(e=>e[0]==='=fillStyle')){const m=/^rgba\(\d+,\d+,\d+,(\.\d+)\)$/.exec(e[1]);assert.ok(m&&+m[1]<.7,'a wash, never a repaint: '+e[1]);}
  assert.ok(!l.some(e=>e[0]==='drawImage'||e[0]==='clearRect'||e[0]==='fillRect'),'the picture itself is not redrawn');assert.ok(!l.some(e=>e[0]==='=globalCompositeOperation'&&e[1]!=='source-atop'),'band, highlight and ink all stay inside the ball');
  const src=read('lib/graphics/vendingProductArt.ts');assert.match(src,/if\(vendingComic\(\)\)\{comicBallOnCell\(/,'ball pictures: overlay only under the look');
  assert.match(read('lib/graphics/vendingMachines.ts'),/if\(!vendingComic\(\)\|\|typeof document==='undefined'\)\{c\.drawImage\(img,b\.x,b\.y,b\.w,b\.h,dx,dy,dw,dh\);return;\}/,'machine glass: the shipped ball draw without the look');}
 // 4c. gear and animal costumes: the snapshot is drawn with the look's shader chunks, light and tone curve, then everything is put back; materials keep their colours.
 {const C=ON.load('lib/graphics/vendingComic.ts'),scene=new T.Scene(),mat=new T.MeshStandardMaterial({color:'#e63946'}),mesh=new T.Mesh(new T.BoxGeometry(1,1,1),mat);scene.add(mesh);
  const before={common:T.ShaderChunk.common,lights:T.ShaderChunk.lights_fragment_begin};let during=null;
  const renderer={toneMapping:T.ACESFilmicToneMapping,render(){during={common:T.ShaderChunk.common,lights:T.ShaderChunk.lights_fragment_begin,tone:this.toneMapping};}};
  const cp=C.comicPreview(renderer,scene);assert.equal(cp.render(new T.PerspectiveCamera()),true);
  assert.ok(during.common.includes('#define COMIC_LOOK')&&during.lights.includes('#define COMIC_LIT'),'drawn with the band-shading chunks');assert.equal(during.tone,T.AgXToneMapping,'the look\'s tone curve');
  assert.equal(T.ShaderChunk.common,before.common);assert.equal(T.ShaderChunk.lights_fragment_begin,before.lights);assert.equal(renderer.toneMapping,T.ACESFilmicToneMapping,'put back after the render');
  assert.equal(mat.color.getHexString(),'e63946','item colours are not repainted');
  const L=ON.load('lib/graphics/islandLighting.ts').COMIC_LIGHT_PRESETS.day;assert.equal(cp.hemi.intensity,L.hemi);assert.equal(cp.sun.intensity,L.direct);assert.equal('#'+cp.sun.color.getHexString(),L.sun);
  const sp=read('components/StorePreviews.tsx'),co=read('components/CostumePreviews.tsx'),vmx=read('components/VendingMachine.tsx');
  assert.match(sp,/const cp=comic\?comicPreview\(r,scene\):null;/);assert.match(sp,/useStorePreviews\(open:boolean,onlyItem\?:string,shelfFraming=false,comic:boolean\|'ink'=comicPreviewOn\(\)\?'ink':false\)/,'other panels (backpack, wardrobe): the shipped pictures without the look, the preview look under it (Nov 29, tests/comic-previews.cjs)');
  assert.match(co,/const cp=comic\?comicPreview\(renderer,scene\):null;/);assert.match(co,/useCostumePreviews\(open:boolean,value:CharacterCustomization,comic:boolean\|'ink'=comicPreviewOn\(\)\?'ink':false\)/);assert.match(co,/\.\.\.\(comic\?\[comic==='ink'\?'comic-ink':'comic'\]:\[\]\)/,'comic costume pictures are cached apart');
  assert.match(vmx,/useStorePreviews\(open&&!book&&!gearCache,undefined,true,comicOn\(\)\)/);assert.match(vmx,/useCostumePreviews\(open&&!book,value,comicOn\(\)\)/);}
}
// 5. The in-use face: comic CSS is scoped to data-look=comic (set only by comicOn()), and styles every plate / text part.
{
 const css=read('components/VendingFace.module.css'),at=css.indexOf('Comic look (`?look=comic`');assert.ok(at>0);
 const block=css.slice(css.indexOf('*/',at)+2).replace(/\/\*[\s\S]*?\*\//g,''),rules=block.split('}').map(r=>r.trim()).filter(Boolean);assert.ok(rules.length>=40);
 for(const r of rules)for(const sel of r.slice(0,r.indexOf('{')).split(/,(?![^(]*\))/))assert.ok(sel.trim().startsWith('.face[data-look=comic]'),'scoped: '+sel.trim().slice(0,70));
 assert.ok(!css.slice(0,at).includes('data-look'),'the shipped rules do not know the look');
 for(const part of ['.flip','.label','.shelf','.slot .name','.slot .push','.push[data-lit]','.slot[data-state=equipped] .push::before','.slot[data-state=locked]::after','.reflection','.led','.led::after','.coinSlot','.coinCount','.mouth','.tray','.trayFlap'])
  assert.ok(block.includes('.face[data-look=comic] '+part),'comic rule for '+part);
 assert.ok(!/animation|backdrop-filter|blur\(/.test(block),'no new animation, no blur');
 assert.ok(!/(^|[;{])\s*(left|top|width|height|inset)\s*:/.test(rules.filter(r=>/\.(slot|flip|label|coinSlot|tray|led)\s*\{/.test(r)).map(r=>r.slice(r.indexOf('{'))).join('')),'hit areas (slot, arrows, label, coin, tray) keep their rects');
 const m=/font-size:max\((\d+)px/.exec(rules.find(r=>r.includes('.slot .push{')));assert.ok(m&&+m[1]>=12,'price numerals never under 12 px');
 const face=read('components/VendingFace.tsx');assert.match(face,/data-look=\{comicOn\(\)\?'comic':undefined\}/);
 for(const s of ["s.state==='equipped'?'ON'",">COINS<","v.led.msg"])assert.ok(face.includes(s),'the face still says '+s);
}
// 6. The island gashapon machines: pieces are only ADDED under the look (dome highlight, capsule highlights, the crank), in budget; same footprint.
{
 const G0=OFF.load('lib/graphics/gashaponMesh.ts'),G1=ON.load('lib/graphics/gashaponMesh.ts'),M=OFF.load('lib/gashapon/machines.ts').islandGashaponMachines();assert.ok(M.length>=12);
 let off=0,on=0,max=0;const b0=G0.gashaponBases(),b1=G1.gashaponBases();
 M.forEach((m,i)=>{const p=G0.gashaponPieces(m,i,b0),q=G1.gashaponPieces(m,i,b1),t=l=>l.reduce((n,x)=>n+(x.geometry.index?x.geometry.index.count:x.geometry.getAttribute('position').count)/3,0);
  assert.ok(q.length>p.length,m.id+': comic pieces added');assert.equal(q.filter(x=>x.glass).length,p.filter(x=>x.glass).length,m.id+': the same glass');
  {const left=q.map(x=>x.color+':'+x.geometry.getAttribute('position').count);for(const x of p){const k=left.indexOf(x.color+':'+x.geometry.getAttribute('position').count);assert.ok(k>=0,m.id+': a shipped piece is missing');left.splice(k,1);}}
  assert.ok(q.filter(x=>x.color==='#ffffff').length>=2,m.id+': a dome highlight');
  same(G1.gashaponFootprint(m),G0.gashaponFootprint(m),m.id+': footprint');off+=t(p);on+=t(q);max=Math.max(max,t(q)-t(p));});
 assert.ok(max<=600,`gashapon extras per machine ${max} <= 600 triangles`);
 rows.push(`gashapon machines (${M.length}, in the town's paint batches: no new draw): triangles ${off} -> ${on} (+${on-off}; at most +${max} a machine)`);
 const gw=read('lib/town/gashaponWorld.ts');assert.match(gw,/if\(comicOn\(\)\)glowSpot\(/,'night glow only under the look');
 assert.match(read('lib/graphics/gashaponMesh.ts'),/const comic=comicOn\(\);/);
}
console.log(rows.join('\n'));console.log('comic-vending: ok');
