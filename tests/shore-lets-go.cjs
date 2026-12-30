// What the island needs only while its shore is made is let go afterwards (Dec 26 2026): counted in a browser, 45 s after the first
// picture, 21 MB of work arrays were still held by functions that had long ended: the baked shore planes and the unzipped shore file, the sea
// floor painter's arrays, the height map of the wave line, the unpack buffers of the area packs. Here each is made, used, and must
// then be free for the garbage collector while its owner lives on.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('three');
require('node:v8').setFlagsFromString('--expose-gc');const gc=require('node:vm').runInNewContext('gc');
const base=path.resolve(__dirname,'..'),wait=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,what)=>{for(let i=0;i<600&&!f();i++)await wait(10);assert(f(),'in time: '+what);};
globalThis.window={location:{search:'?look=comic&grade=2&pb_town=1',hostname:'localhost'},addEventListener(){},removeEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false}),localStorage:{getItem:()=>null,setItem(){},removeItem(){}}};globalThis.location=window.location;

// every array of 60 KB or more made from here on, weakly
const BIG=6e4,made=[],note=x=>{if(x.byteLength>=BIG)made.push([x.byteLength,new WeakRef(x)]);return x;};
for(const k of ['Float32Array','Uint8Array','Uint16Array']){const C=global[k];global[k]=new Proxy(C,{construct:(t,a,nt)=>note(Reflect.construct(t,a,nt===global[k]?t:nt))});}
{const P=Object.getPrototypeOf(Float32Array.prototype),slice=P.slice;P.slice=function(...a){return note(slice.apply(this,a));};}
/** What is still held (but for the sizes in `ours`): asked again for up to 6 s, a compile job of the engine may hold an array a little longer. */
const alive=async(ours=new Set())=>{for(let i=0;;i++){await wait(i<4?5:100);gc();const left=made.map(([n,w])=>w.deref()&&!ours.has(n)?n:0).filter(Boolean);if(i>60||i>2&&!left.length)return left;}};
const {createLoader}=require('./summit-harness.cjs'),load=createLoader();

(async()=>{
 const W=load('lib/graphics/waterSurface.ts'),X=load('lib/graphics/seaSurfText.ts');load('lib/graphics/seaSurf.ts').SEA_SURF.m=X;
 {// the sea floor (lib/graphics/seaFloorPaint.ts)
  const P=load('lib/graphics/seaFloorPaint.ts'),U=W.WATER_UNIFORMS,to=T.DataUtils.toHalfFloat,w=240,h=90,f={distance:(x,z)=>-z-60,lift:()=>-1};
  let was=new Uint16Array(w*h*4);for(let i=0;i<w*h;i++){was[i*4]=to(f.distance(0,-180+Math.floor(i/w)*2+1));was[i*4+3]=to(1);}
  const old=new T.DataTexture(was,w,h,T.RGBAFormat,T.HalfFloatType);W.setIsleField(old,new T.Vector4(-240,-180,w*2,h*2));made.length=0;
  const end=P.paintSeaFloor(f,old,was);await until(()=>U.uIsleTex.value!==old,'the floor');assert(made.length>=5,'the painter works with big arrays: '+made.length);
  const now=U.uIsleTex.value;now.onUpdate(now);/* what three does after the upload */assert.deepEqual(await alive(),[],'the painted floor keeps none of them');end();was=null;
 }
 {// the wave line along the coast (lib/graphics/seaCrest.ts)
  const C=load('lib/graphics/seaCrest.ts'),field={distance:(x,z)=>Math.hypot(x-120,z)-90,lift:()=>.2};made.length=0;
  let tiles=[{positions:new Float32Array(3*9000).fill(-300)}];const crest=C.createSeaCrest({field,tiles,water:W.WATER_UNIFORMS,sea:{uSeaA:{value:[]}},surf:X.SEA_SURF_UNIFORMS,foam:X.FROTH});tiles=null;
  await until(()=>crest.columns,'the wave line');assert(crest.columns.n>60,'a wave round the island: '+crest.columns.n);const kept=new Set([crest.columns.data.byteLength,crest.mesh.geometry.attributes.p0.data.array.byteLength]);
  assert(made.some(([n])=>n>3e6),'the strip\'s heights are a big array');assert.deepEqual(await alive(kept),[],'the wave line keeps only its columns');crest.dispose();
 }
 {// the baked planes and the shore file (lib/town/townBake.ts, islandShore.ts)
  const L=createLoader(),TB=L('lib/town/townBake.ts'),S=L('lib/graphics/islandShore.ts'),{NX,NZ,MIN_X,MIN_Z}=S.SHORE_GRID;
  let planes=new Uint8Array(NX*NZ*4);for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const r=Math.hypot(MIN_X+i-120,MIN_Z+NZ-j);if(r<90){const k=j*NX+i;planes[k]=100;planes[3*NX*NZ+k]=255;}}
  const weak=new WeakRef(planes);TB.setTownBake({v:TB.TOWN_BAKE_V,gameplay:'g',shore:{w:NX,h:NZ,raw:planes.length}},'g',planes);planes=null;assert(TB.townShoreReady());TB.setShoreFieldFile(Promise.resolve(null));
  const shore=S.createIslandShore(new T.Group());let how='';shore.bake(null,null,h=>{how=h;});await until(()=>how,'the shore');assert(shore.field&&shore.stats.tiles>0);
  assert.equal(TB.townShoreReady(),false);assert.equal(TB.shoreFieldFile(),null);assert.equal(TB.townShore(NX,NZ),null);for(let i=0;i<60&&weak.deref();i++){await wait(100);gc();}assert.equal(weak.deref(),undefined,'the planes are gone, the shore stands');shore.dispose();
 }
 {// the unpack buffers of the area packs (lib/town/islandPacks.ts): used again while packs come in, gone 20 s after the last
  const dir=path.join(base,'public/island'),cur=(()=>{try{return JSON.parse(fs.readFileSync(path.join(dir,'current.json'),'utf8')).comic;}catch{return null;}})(),mf=cur&&path.join(dir,cur,'packs/manifest5.json');
  if(!mf||!fs.existsSync(mf))console.log('  (no baked island here: the unpack buffers are not looked at)');
  else{const L=createLoader()('lib/town/islandPacks.ts'),raw=JSON.parse(fs.readFileSync(mf,'utf8')),p=[...raw.packs].sort((a,b)=>a.bytes-b.bytes)[0],file=path.join(base,'public',p.file.replace(/^\//,'')),real=global.setTimeout,later=[];
   if(fs.existsSync(file)){const bytes=fs.readFileSync(file),get=()=>L.fetchAreaPack({...raw,base:'/island/'+cur+'/packs/'},p.id,{caches:null,fetchImpl:async()=>new Response(bytes)}),made0=L.areaPoolStats.made;
    global.setTimeout=(f,ms,...a)=>ms===20000?(later.push(f),{unref(){}}):real(f,ms,...a);try{(await get()).done();(await get()).done();assert.equal(L.areaPoolStats.made-made0,1,'the second pack uses the buffer of the first');assert(later.length>0);later.at(-1)();(await get()).done();assert.equal(L.areaPoolStats.made-made0,2,'after 20 s the pool had let go of it');}finally{global.setTimeout=real;}}}
 }
 {// the pack of odd pieces (lib/town/snapData.ts placeSnapLeftovers): 46 small index lists held its whole unzipped block
  const L=createLoader(),SD=L('lib/town/snapData.ts');const block=new ArrayBuffer(4e6),index=new Uint16Array(block,2e6,900);for(let i=0;i<900;i++)index[i]=i%300;
  const chunk={key:'k',count:300,attributes:{position:{array:new Float32Array(900),itemSize:3}},index:{array:index,type:'u16'},sphere:[0,0,0,1],box:[0,0,0,1,1,1]},scene=new T.Scene(),rec={kind:'mesh',type:'Mesh',name:'n',path:'n#0',parent:'',chunk:'k',mat:'m',pos:[0,0,0],quat:[0,0,0,1],scale:[1,1,1],vis:true,ro:0,fc:true};
  SD.placeSnapLeftovers(scene,{leftovers:[rec]},new Map([['k',chunk]]),()=>new T.MeshBasicMaterial(),()=>null);const got=scene.children[0].geometry.index;assert.equal(got.count,900);assert.equal(got.array[899],299);
  assert.equal(got.array.buffer.byteLength,got.array.byteLength,'a small index list has a block of its own');
 }
 console.log('shore-lets-go: the work arrays of the shore, the sea floor, the wave line and the packs are let go');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
