#!/usr/bin/env node
// lib/graphics/canvasRelease.ts (mem_canvas, Nov 30 2026): a canvas texture drawn by the ISLAND renderer has its canvas set to 1x1 right
// after the upload; size reads stay original, the 2D state survives, three cannot re-upload the empty canvas (complete:false, needsUpdate
// dropped = a counted miss), the first drawing call restores it, a canvas restored twice is kept, opt-outs and other renderers never
// release, &mem_canvas=0 / &mem=0 = today; the pre-frame-0 gate uploads in bounded slices; wiring in Town / islandWarm / opt-out sites.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');const T=require('three');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
// --- a DOM stand-in: a canvas whose backing resets the 2D state on every width / height assignment (as browsers do)
const DEF={fillStyle:'#000000',font:'10px sans-serif',textAlign:'start',lineWidth:1,globalAlpha:1};
class Ctx{constructor(c){this.canvas=c;this.ops=[];this._reset();}
 _reset(){Object.assign(this,DEF);this.m=[1,0,0,1,0,0];}
 getTransform(){return this.m.slice();}setTransform(m){this.m=Array.isArray(m)?m.slice():[...arguments];}
 measureText(s){return {width:s.length*parseInt(this.font,10)};}}
for(const k of ['clearRect','fillRect','strokeRect','fillText','strokeText','drawImage','putImageData','getImageData','beginPath','moveTo','lineTo','rect','roundRect','arc','arcTo','ellipse','quadraticCurveTo','bezierCurveTo','closePath','fill','stroke','clip','save','restore','translate','rotate','scale','transform','resetTransform','createPattern','setLineDash','reset'])
 Ctx.prototype[k]=function(...a){this.ops.push([k,this.canvas._w,this.canvas._h,...a]);};
class HTMLCanvasElement{constructor(){this._w=300;this._h=150;this._g=null;this.isConnected=false;}
 getContext(id){if(id!=='2d')return null;return this._g??=new Ctx(this);}}
for(const k of ['width','height'])Object.defineProperty(HTMLCanvasElement.prototype,k,{configurable:true,get(){return this['_'+k[0]];},set(v){this['_'+k[0]]=v;this._g?._reset();}});
const canvas=(w,h)=>{const c=new HTMLCanvasElement();c.width=w;c.height=h;return c;};
const win={location:{search:''}};
Object.assign(globalThis,{HTMLCanvasElement,window:win,document:{createElement:()=>new HTMLCanvasElement()}});
const warns=[];console.warn=(...a)=>warns.push(a.join(' '));
// --- load the TS modules (CommonJS transpile, relative imports resolved here)
const cache={};
function load(rel){const f=path.join(ROOT,rel);if(cache[f])return cache[f].exports;const m={exports:{}};cache[f]=m;
 const code=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','module','require',code)(m.exports,m,id=>id==='three'?T:load(path.relative(ROOT,path.resolve(path.dirname(f),id))+'.ts'));return m.exports;}
const C=load('lib/graphics/canvasRelease.ts'),RA=load('lib/graphics/releaseAfterUpload.ts');
// an island renderer stand-in: initTexture = three's upload (version recorded, then onUpdate); render uploads the textures it is given
const gl=()=>{const up=new Map();const r={uploads:0,up,
 initTexture(t){if(t.version>0&&up.get(t)!==t.version&&t.image&&t.image.complete!==false){up.set(t,t.version);r.uploads++;if(t.onUpdate)t.onUpdate(t);}},
 render(list){for(const t of list)r.initTexture(t);},getContext:()=>({flush(){}})};return r;};
const island=gl();C.bindCanvasRelease(island);
const tex=(w,h,name='sign')=>{const c=canvas(w,h);const g=c.getContext('2d');g.fillRect(0,0,w,h);const t=new T.CanvasTexture(c);t.name=name;return {c,g,t};};

ok('released after the island upload, not before; original size kept; bytes counted',()=>{const {c,t}=tex(256,128);
 assert.equal(c._w,256,'nothing before the upload');island.initTexture(t);
 assert.equal(c._w,1);assert.equal(c._h,1);assert.equal(c.width,256,'width reads the original');assert.equal(c.height,128);
 assert.equal(t.image.width,256,'texture.image.width for layout / UV maths');assert.ok(C.isCanvasReleased(c));
 assert.ok(C.canvasReleaseStats.released>=1&&C.canvasReleaseStats.bytes>=256*128*4);assert.ok(C.canvasReleasedAny());});
ok('2D state survives the release (font / fill / transform), measureText does not restore',()=>{const {c,g,t}=tex(200,100);
 g.font='40px sans-serif';g.fillStyle='#ff0000';g.setTransform([2,0,0,2,5,5]);island.initTexture(t);
 assert.equal(g.font,'40px sans-serif');assert.equal(g.fillStyle,'#ff0000');assert.deepEqual(g.getTransform(),[2,0,0,2,5,5]);
 assert.equal(g.measureText('ab').width,80);assert.ok(C.isCanvasReleased(c),'measureText keeps it released');});
ok('three cannot re-upload a released canvas: complete=false, needsUpdate dropped, each counted as a miss',()=>{const {c,t}=tex(64,64,'reused');
 island.initTexture(t);const v=t.version,m0=C.canvasReleaseStats.missed;t.needsUpdate=true;assert.equal(t.version,v,'needsUpdate dropped');
 assert.equal(t.image.complete,false);assert.equal(C.canvasReleaseStats.missed,m0+2);assert.ok(C.canvasReleaseStats.missedNames.includes('reused'));
 const before=island.uploads;island.render([t]);assert.equal(island.uploads,before,'no upload of the 1x1 canvas');assert.equal(c._w,1);});
ok('the first drawing call restores size and state; the redraw then uploads and the canvas is released again',()=>{const {c,g,t}=tex(320,160);
 island.initTexture(t);g.fillStyle='#00ff00';g.fillRect(0,0,c.width,c.height);
 assert.equal(c._w,320);assert.equal(c._h,160);assert.equal(g.fillStyle,'#00ff00','state set by the redraw kept');
 const last=g.ops.at(-1);assert.deepEqual(last.slice(0,7),['fillRect',320,160,0,0,320,160],'drawn at full size with the original width');
 assert.equal(c.complete,undefined);t.needsUpdate=true;island.initTexture(t);assert.equal(c._w,1,'released again after the new upload (1 restore)');});
ok('a canvas restored twice is kept (no per-frame release / restore churn)',()=>{const {c,g,t}=tex(128,128);
 for(let i=0;i<5;i++){island.initTexture(t);g.clearRect(0,0,c.width,c.height);t.needsUpdate=true;}island.initTexture(t);
 assert.equal(c._w,128,'kept full size');assert.ok(!C.isCanvasReleased(c));
 const r=C.canvasReleaseStats.restored;g.fillRect(0,0,1,1);assert.equal(C.canvasReleaseStats.restored,r,'no restore needed');});
ok('a size assignment un-releases (the new size wins, the other side keeps its original)',()=>{const {c,t}=tex(300,300);island.initTexture(t);
 c.width=512;assert.equal(c._w,512);assert.equal(c._h,300);assert.ok(!C.isCanvasReleased(c));});
ok('opt-outs: keepCanvas, tiny canvases, canvases on the page, two textures on one canvas (scene scan)',()=>{
 const a=tex(256,256);C.keepCanvas(a.t);island.initTexture(a.t);assert.equal(a.c._w,256);
 const b=tex(8,8);island.initTexture(b.t);assert.equal(b.c._w,8);
 const d=tex(256,256);d.c.isConnected=true;island.initTexture(d.t);assert.equal(d.c._w,256);
 const e=tex(256,256),t2=new T.CanvasTexture(e.c);const scene=new T.Scene();
 scene.add(new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:e.t})),new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:t2})));
 C.sceneCanvasTextures(scene);assert.equal(e.t.userData.keepCanvas,true);assert.equal(t2.userData.keepCanvas,true);});
ok('another renderer (room / preview) never releases; a data texture is untouched',()=>{const other=gl();const {c,t}=tex(256,256);other.initTexture(t);assert.equal(c._w,256);
 const dt=new T.DataTexture(new Uint8Array(16*16*4),16,16);dt.needsUpdate=true;island.initTexture(dt);assert.ok(dt.image.data);});
ok('mem_tex textures are left to releaseAfterUpload (its thumbnail stays right)',()=>{const {c,t}=tex(256,256);RA.releaseAfterUpload(t);assert.ok(RA.isReleaseManaged(t));
 island.initTexture(t);assert.ok(!C.isCanvasReleased(c));assert.ok(t.image.released,'mem_tex stub');});
ok('thumbnail kept for the colour readers (fishing backdrop)',()=>{const {c,t}=tex(256,256);island.initTexture(t);const th=C.canvasThumbnail(t);
 assert.ok(th);assert.equal(th._w,8);assert.ok(th.getContext('2d').ops.some(o=>o[0]==='drawImage'&&o[3]===c));});
ok('pre-frame-0 gate: visible scene only, not-yet-uploaded only, slices within bytes and time',()=>{const scene=new T.Scene();const big=[];
 for(let i=0;i<6;i++){const x=tex(1024,1024,'atlas'+i);x.t.generateMipmaps=false;big.push(x);scene.add(new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:x.t})));}
 const hidden=tex(512,512,'hidden');const hm=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:hidden.t}));hm.visible=false;scene.add(hm);
 const done=tex(256,256);island.initTexture(done.t);scene.add(new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:done.t})));
 let clock=0;const g=C.createCanvasUploadGate(island,scene,()=>clock);assert.ok(g.pending());const u0=island.uploads;let steps=0;
 while(g.pending()&&steps<20){g.step();steps++;}
 assert.equal(island.uploads-u0,6,'six visible atlases, not the hidden one, not the uploaded one');assert.equal(hidden.c._w,512);
 assert.equal(steps,2,'4 MB each: 3 per 12 MB slice');assert.ok(g.stats.maxSliceBytes<=C.CANVAS_SLICE_BYTES);for(const b of big)assert.equal(b.c._w,1);
 // time budget: a slow upload ends the slice
 const s2=new T.Scene();for(let i=0;i<4;i++){const x=tex(128,128);s2.add(new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:x.t})));}
 const slow={...island,initTexture(t){clock+=30;island.initTexture(t);}};C.bindCanvasRelease(slow);const g2=C.createCanvasUploadGate(slow,s2,()=>clock);let k=0;while(g2.pending()&&k<10){g2.step();k++;}
 assert.equal(k,2,'two 30 ms uploads per 40 ms slice');});
ok('switch off (&mem_canvas=0 / &mem=0): nothing bound, no gate; &cx=texfree changes nothing',()=>{
 assert.equal(C.canvasReleaseEnabled('?mem_canvas=0'),false);assert.equal(C.canvasReleaseEnabled('?mem=0'),false);assert.equal(C.canvasReleaseEnabled(''),true);
 assert.equal(C.canvasReleaseEnabled('?cx=texfree'),true);
 const r=gl();assert.equal(C.createCanvasUploadGate(r,new T.Scene()),null,'an unbound renderer gets no gate');
 // a fresh module with the switch off: binding does nothing, uploads keep the canvas
 for(const k of Object.keys(cache))delete cache[k];win.location.search='?mem_canvas=0';
 const OFF=load('lib/graphics/canvasRelease.ts');const r2=gl();OFF.bindCanvasRelease(r2);const {c,t}=tex(256,256);r2.initTexture(t);
 assert.equal(c._w,256);assert.equal(OFF.createCanvasUploadGate(r2,new T.Scene()),null);});
ok('wiring: Town binds before baseRender, runs the gate before frame 0, counts it for a lost context; warm renderer bound; cx test paths gone',()=>{
 const town=fs.readFileSync(path.join(ROOT,'components/Town.tsx'),'utf8'),warm=fs.readFileSync(path.join(ROOT,'lib/town/islandWarm.ts'),'utf8');
 assert.ok(town.indexOf('bindCanvasRelease(renderer)')<town.indexOf('const baseRender=renderer.render'));
 assert.match(town,/createCanvasUploadGate\(renderer,scene\)/);assert.match(town,/freedAny=\(\)=>[^;]*canvasReleasedAny\(\)/);
 assert.match(warm,/configureIslandRenderer\(r:T\.WebGLRenderer\)\{\n(?: installShaderSalt\(\);[^\n]*\n)?(?: installNoBlock\(r\);[^\n]*\n)? bindCanvasRelease\(r\)/);
 const all=['lib','components'].flatMap(d=>fs.readdirSync(path.join(ROOT,d),{recursive:true}).filter(f=>/\.tsx?$/.test(f)).map(f=>path.join(d,f)));
 for(const f of all){const s=fs.readFileSync(path.join(ROOT,f),'utf8');assert.doesNotMatch(s,/cxTex\(|cxFreeAll|cxKeep|tex34|texnomip/,f);}
 for(const f of ['lib/graphics/vendingMachines.ts','lib/town/trainRunning.ts','lib/graphics/shopBallSkin.ts','lib/graphics/backNameTexture.ts','lib/graphics/shirtNumbers.ts','lib/graphics/comicFx.ts','lib/graphics/remoteAvatars.ts','lib/graphics/emoteBubbles.ts','lib/graphics/friendBump.ts','lib/graphics/beanCostumes.ts'])
  assert.match(fs.readFileSync(path.join(ROOT,f),'utf8'),/userData\.keepCanvas ?= ?true/,f+' opts out');
 assert.match(fs.readFileSync(path.join(ROOT,'lib/graphics/fishingBackdrop.ts'),'utf8'),/canvasThumbnail\(texture\)\?\?texture\.image/);});
ok('partial-redraw opt-outs (Dec 1 scan, audit/CANVAS-REDRAW-SCAN-DEC1.md): the cafe sign atlas, the vending close-up face, the train boards',()=>{
 const line=(f,re)=>{const l=fs.readFileSync(path.join(ROOT,f),'utf8').split('\n').find(x=>re.test(x));assert.ok(l,f+': creation line found');return l;};
 for(const [f,re] of [['lib/town/seasideCafeWorld.ts',/new T\.CanvasTexture\(canvas\)/],['lib/graphics/vendingMachines.ts',/texture\.name='vending-closeup'/],['lib/graphics/vendingMachines.ts',/map\.name='vending-atlas'|map=new T\.CanvasTexture\(canvas\)/],['lib/town/trainRunning.ts',/new T\.CanvasTexture\(cv\)/]]){
  const l=line(f,re);assert.match(l.slice(l.search(/new T\.CanvasTexture\(/)),/^new T\.CanvasTexture\(\w+\);(\w+\.[\w.]+=[^;]+;){0,3}\w+\.userData\.keepCanvas=true;/,f+': keepCanvas right on the creation');}
 // and keepCanvas really keeps: a café-like atlas redrawn in part after the upload keeps its first picture
 const a=tex(512,512);a.t.userData.keepCanvas=true;island.initTexture(a.t);assert.equal(a.c._w,512,'not released');assert.ok(!C.isCanvasReleased(a.c));});
ok('hidden-only textures: never uploaded; a blank one is released losslessly and comes back blank when three asks for it',()=>{
 // getImageData stand-in: a canvas reads blank until something is drawn on it
 Ctx.prototype.getImageData=function(x,y,w,h){this.ops.push(['getImageData']);const d=new Uint8ClampedArray(w*h*4);if(this.ops.some(o=>o[0]==='fillRect'||o[0]==='fillText'))d[3]=255;return {data:d};};
 const scene=new T.Scene();const blankC=canvas(768,192),bt=new T.CanvasTexture(blankC);bt.name='bubble';const drawn=tex(640,320,'burst');
 for(const t of [bt,drawn.t]){const s=new T.Sprite(new T.SpriteMaterial({map:t}));s.visible=false;scene.add(s);}
 const u0=island.uploads,g=C.createCanvasUploadGate(island,scene,()=>0);let k=0;while(g.pending()&&k<10){g.step();k++;}
 assert.equal(island.uploads,u0,'nothing hidden uploaded');assert.ok(C.isCanvasReleased(blankC),'blank pool released');assert.equal(drawn.c._w,640,'drawn hidden canvas kept');
 assert.equal(blankC.width,768);const m0=C.canvasReleaseStats.missed;island.initTexture(bt);
 assert.equal(C.canvasReleaseStats.missed,m0,'not a miss');assert.equal(island.uploads,u0+1,'three uploaded the restored blank canvas');assert.equal(blankC._w,1,'and it is released again after that upload');
 const b2=canvas(256,256),t3=new T.CanvasTexture(b2);C.releaseCanvas(t3,true);t3.needsUpdate=true;assert.ok(!C.isCanvasReleased(b2),'needsUpdate on a blank release restores it');assert.equal(b2._w,256);});
console.log(`\n${n} canvas-release checks passed`);
