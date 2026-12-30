#!/usr/bin/env node
'use strict';
// SPEED-1 (Dec 29 2026, docs/performance-guide.md "Packs or the phone's own build: the line is measured" and "The first download in the
// order the island needs it"; `lag_packfirst`, ON by default):
//  1. the line is read from the page's own files (lib/prebuiltPath.ts lineMbps), never from Chrome's guess;
//  2. the way is chosen once, on that line and this chip, before the island's code runs (lineKnown): who takes the packs, who builds;
//  3. pictures that come late move into the texture the builder already holds (lib/town/islandTextures.ts), after the packs;
//  4. the switch and the gate (lib/town/dlArea.ts packFirst / dlAfterCritical).
// The order of the files on the real island: tests/dl-area.cjs. The loader's chain: tests/landing.cjs, tests/warm-error.cjs.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),assert=require('node:assert/strict');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),T=req('three');
const src=f=>fs.readFileSync(path.join(base,f),'utf8');
const js=f=>ts.transpileModule(src(f),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
let n=0;const ok=async(name,fn)=>{await fn();n++;console.log('ok   '+name);};
const MIN=400*1024,file=(s,e,bytes)=>({transferSize:bytes,responseStart:s+1,responseEnd:e+1});/* + 1: a start of 0 means 'not measured' */
/** A page: the real rule on a made-up browser. `files` = its Resource Timing list (live: push to it). */
function page(search,{conn=null,touch=true,files=[],store=new Map(),build='B1',ua='Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',mem=8}={}){
 const g={},said=[],set=(k,v)=>{g[k]=Object.getOwnPropertyDescriptor(globalThis,k);Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});};
 const ls={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};let now=1000;
 set('navigator',{userAgent:ua,maxTouchPoints:touch?5:0,platform:'',connection:conn??undefined,deviceMemory:mem});set('matchMedia',()=>({matches:touch}));
 set('screen',touch?{width:412,height:915}:{width:1440,height:900});set('location',{search,hostname:'localhost'});set('window',{location:{search,hostname:'localhost'},get localStorage(){if(!store)throw new Error('denied');return ls;},get sessionStorage(){if(!store)throw new Error('denied');return ls;}});
 const perf={now:()=>now,getEntriesByType:t=>t==='resource'?files:[],getEntriesByName:()=>[],mark(){}};
 const cache={},load=f=>{if(cache[f])return cache[f];const m={exports:{}};cache[f]=m.exports;
  if(f==='lib/loadBeacon.ts')return cache[f]=m.exports={beacon:s=>said.push(s)};
  new Function('exports','module','require','process','performance','setTimeout',js(f))(m.exports,m,id=>id.startsWith('.')?load(path.join(path.dirname(f),id)+'.ts'):req(id),{env:{NEXT_PUBLIC_BUILD_ID:build,NEXT_PUBLIC_LOOK_DEFAULT:'comic',NEXT_PUBLIC_PREBUILT_DEFAULT:''}},perf,(fn,ms)=>setTimeout(()=>{now+=ms;fn();},1));return m.exports;};
 return {M:load('lib/prebuiltPath.ts'),load,said,files,done(){for(const k of Object.keys(g))if(g[k])Object.defineProperty(globalThis,k,g[k]);else delete globalThis[k];}};}
/** the game's code (3.3 MB) at so many Mbit/s, in 20 files side by side */
const code=mbps=>{const total=3.3*1048576,ms=total*8/(mbps*1000);return Array.from({length:20},(_,i)=>file(500+ms*i/20,500+ms*(i+1)/20,total/20));};
const GUESS={effectiveType:'3g',downlink:.7,rtt:400},WIFI={effectiveType:'4g',downlink:2.65,rtt:100};

(async()=>{
 await ok('the line: bytes by the time something was arriving; side by side counted once, gaps not at all; the cache and unmeasured files say nothing',()=>{
  const p=page('');try{const L=p.M.lineMbps;
   assert.equal(L([]),null);assert.equal(L([file(0,1000,MIN-1)]),null,'too few bytes');
   assert.equal(L([file(0,1000,500000),file(500,1500,500000)]),1e6*8/1500e3);assert.equal(L([file(500,1500,500000),file(0,1000,500000)]),1e6*8/1500e3,'any order');
   assert.equal(L([file(0,1000,500000),file(5000,6000,500000)]),4,'a pause is not a slow line');assert.equal(L([file(0,1000,500000),file(200,300,500000)]),8,'one inside the other');
   assert.equal(L([file(0,1000,500000),{transferSize:0,responseStart:0,responseEnd:9000},{responseStart:5,responseEnd:9000},{transferSize:9e6,responseStart:0,responseEnd:9000}]),4,'cache, no size, no times');
   assert.ok(Math.abs(L(code(5))-5)<.01);}finally{p.done();}
  const q=page('?pb_line=.4',{files:code(20)});try{assert.equal(q.M.lineMbps(),.4,'&pb_line= pins it');assert.ok(q.M.lineMbps(code(20))>19);}finally{q.done();}});
 await ok('who takes which way: the measured line and the chip decide, whatever Chrome guesses',async()=>{
  // [chip, Mbit/s, phone, the ready-made island?]
  const G=page('').M,first=G.PB_ALL_FIRST_BYTES*8/1000;/* ms at 1 Mbit/s */
  for(const [cpu,mbps,touch] of [[1,20,true],[1,5,true],[1,3.5,true],[1,2,true],[2,3.5,true],[2,2,true],[4,5,true],[4,3,true],[4,1.7,true],[4,1.2,true],[8,1,true],[1,20,false],[1,7,false],[1,5,false],[1,2,false]])for(const conn of [null,GUESS,WIFI]){
   const p=page('?pb_cpu='+cpu,{conn,touch,files:code(mbps)});try{
    assert.equal(p.M.prebuiltWanted(),true,'open until the line is known');await p.M.lineKnown(Promise.resolve());
    const want=first/mbps<=p.M.PB_ALL_GAIN_MS*Math.min(8,Math.max(1,cpu)),k=`${cpu}x ${mbps} Mbit/s ${touch?'phone':'desktop'} ${JSON.stringify(conn)}`;
    assert.equal(p.M.prebuiltWanted(),want,k);assert.equal(p.M.prebuiltPath(),want?'undecided':'device',k);assert.equal(p.M.lineWins(mbps),want);
    if(want)assert.deepEqual(p.said,[`pb:line ${mbps.toFixed(1)} cpu ${cpu.toFixed(1)}`]);else{assert.equal(p.M.prebuiltDecision().why,'slow');assert.equal(p.M.prebuiltSlowWhy(),`line ${mbps.toFixed(1)} cpu ${cpu.toFixed(1)}`,'the reason behind pb:off slow');}
   }finally{p.done();}}
  // what won in the first visits of Dec 29 2026 (chip as the title read it, Mbit/s): the clock, and the build's freeze and memory where the clock is near even
  for(const [cpu,mbps,packs] of [[.6,3,false],[.6,5,true],[.6,10,true],[1.3,1.5,false],[1.3,5,true],[1.3,10,true],[2.5,1.5,true/* since the lanes: 38 s either way (Dec 30, four visits), but no freeze of a second */],[2.5,3,true],[2.5,5,true],[2.5,10,true]]){
   const p=page('?pb_cpu='+cpu,{files:code(mbps)});try{await p.M.lineKnown(Promise.resolve());assert.equal(p.M.prebuiltWanted(),packs,`measured: ${cpu}x ${mbps} Mbit/s`);}finally{p.done();}}});
 await ok('the bug of Dec 29: a phone on a good line that Chrome calls 3g (or 2.7 Mbit/s before any sample) takes the ready-made island',async()=>{
  for(const conn of [GUESS,WIFI,{effectiveType:'4g',downlink:1.75,rtt:150}]){const p=page('?pb_cpu=2',{conn,files:code(9)});try{await p.M.lineKnown(Promise.resolve());assert.equal(p.M.prebuiltWanted(),true,JSON.stringify(conn));}finally{p.done();}}});
 await ok('it waits only while the answer is open: a floor that is high enough ends it, all of the code ends it, 15 s end it',async()=>{
  let p=page('?pb_cpu=4',{files:[]}),end;try{let known=false;const all=new Promise(r=>{end=r;}),k=p.M.lineKnown(all).then(()=>{known=true;});
   await new Promise(r=>setTimeout(r,20));assert.equal(known,false,'nothing measured yet');p.files.push(...code(.5).slice(0,3));await new Promise(r=>setTimeout(r,20));assert.equal(known,false,'the floor says too slow: files are still on their way, wait');
   p.files.length=0;p.files.push(...code(4).slice(0,4));await k;assert.equal(p.M.prebuiltWanted(),true,'fast enough before the last file');}finally{end();p.done();}
  p=page('?pb_cpu=2',{files:code(1)});try{const t=p.load('lib/prebuiltPath.ts');await t.lineKnown(new Promise(()=>{}));assert.equal(t.prebuiltWanted(),false,'15 s without the last file: what is measured counts');}finally{p.done();}});
 await ok('no measure = the ready-made island; no code wave = left to the loader; a forced way, a phone with the packs, little memory, an iPhone: no question',async()=>{
  let p=page('?pb_cpu=1',{files:[{responseStart:1,responseEnd:9}]});try{p.M.prebuiltWanted();assert.equal(p.M.lineTurn(),1,'nobody has asked yet');await p.M.lineKnown(Promise.resolve());assert.equal(p.M.prebuiltWanted(),true);assert.deepEqual(p.said,['pb:line ? cpu 1.0']);assert.equal(p.M.lineTurn(),p.M.PB_TURN_X,'asked: the loader only turns it round for a line that has collapsed since');}finally{p.done();}
  for(const [k,o,q=''] of [['no wave',{none:1}],['forced',{},'&prebuilt=1'],['has the packs',{store:new Map([['fi2-pb-warm-v1','1']])}],['4 GB',{mem:4}],['iPhone',{ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',mem:undefined}]]){
   p=page('?pb_cpu=1'+q,{...o,files:code(1)});try{await p.M.lineKnown(o.none?null:Promise.resolve());assert.equal(p.M.prebuiltWanted(),true,k);assert.equal(p.M.prebuiltPath(),'undecided',k);assert.equal(p.M.lineTurn(),1,k+': the loader\'s question is the first one');}finally{p.done();}}
  p=page('?pb_cpu=8',{conn:{saveData:true},files:code(20)});try{assert.equal(p.M.prebuiltDecision().why,'slow','Save-Data: the smaller download, at once');await p.M.lineKnown(new Promise(()=>{}));assert.equal(p.M.prebuiltSlowWhy(),'savedata');}finally{p.done();}});

 await ok('the way back (/play?from=...), a reload, a second tab: the code is stored and nothing can be measured: the answer this build has measured counts, until the packs are in the cache',async()=>{
  const IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',SAYS='line 1.5 cpu 1.0',wifi={type:'wifi',effectiveType:'4g',downlink:1.45},store=new Map();
  let p=page('?pb_cpu=1',{conn:wifi,files:code(1.5),store});try{await p.M.lineKnown(Promise.resolve());assert.equal(p.M.prebuiltWanted(),false);}finally{p.done();}
  assert.equal(store.get('fi2-pb-line-v1'),'B1|wifi|'+SAYS);
  /** the return page: it asks synchronously, before anything is loaded, and measures nothing (components/root/s2Return.ts) */
  const back=(more=[],o={},q='')=>{const b=page('?from=arcade&pb_cpu=1'+q,{conn:wifi,store:new Map([...store,...more]),...o});try{return [b.M.prebuiltWanted(),b.M.prebuiltDecision().why,b.M.prebuiltSlowWhy(),b.M.prebuiltPath()];}finally{b.done();}};
  assert.deepEqual(back(),[false,'slow',SAYS,'device'],'the same way as before, at once; why: slow = the packs come later (packsLater)');
  // the title again (a reload, a second tab): no waiting, and one that has files to measure does not change its mind in the middle
  p=page('?pb_cpu=1',{conn:wifi,files:[],store:new Map(store)});try{await p.M.lineKnown(new Promise(()=>{}));assert.equal(p.M.prebuiltWanted(),false);assert.deepEqual(p.said,[]);}finally{p.done();}
  const PACKS=[true,'default',null,'undecided'];
  assert.deepEqual(back([['fi2-pb-warm-v1','bB1']]),PACKS,'the packs came in the meantime');assert.deepEqual(back([['fi2-pb-warm-v1','1735000000000']]),PACKS,'... or were there before');
  assert.deepEqual(back([],{build:'B2'}),PACKS,'a new release: not known yet');assert.deepEqual(back([],{conn:{type:'cellular'}}),PACKS,'another connection: not known');assert.deepEqual(back([],{conn:null}),PACKS);
  for(const [k,o,q] of [['iPhone',{ua:IOS,mem:undefined}],['4 GB',{mem:4}],['&pb_choose=0',{},'&pb_choose=0'],['&prebuilt=1',{},'&prebuilt=1']])assert.equal(back([],o,q)[0],true,k+': the packs, as on the first visit');
  assert.equal(back([['fi2-crash-v1','1'],['fi2-crash-build-v1','B1']])[0],true,'a phone that crashed is not sent back to the build that kills it');
  assert.equal(back([],{conn:{type:'wifi',saveData:true}})[2],'savedata');assert.equal(back([],{conn:{type:'wifi',effectiveType:'2g'}})[2],'ect-2g');
  // a new release: its code is downloaded, the line is measured again and the old answer is overwritten or stays unread
  p=page('?pb_cpu=1',{conn:wifi,files:code(20),store,build:'B2'});try{await p.M.lineKnown(Promise.resolve());assert.equal(p.M.prebuiltWanted(),true);}finally{p.done();}
  assert.equal(store.get('fi2-pb-line-v1'),'B1|wifi|'+SAYS,'a phone that takes the packs stores nothing');
  p=page('?pb_cpu=1',{conn:wifi,files:code(1),store,build:'B2'});try{await p.M.lineKnown(Promise.resolve());}finally{p.done();}assert.equal(store.get('fi2-pb-line-v1'),'B2|wifi|line 1.0 cpu 1.0');
  // a store that is blocked (null) or full (private mode of old Safaris): no error, the answer holds for this page, the next page does not know it
  const full=new Map();full.set=()=>{throw new Error('quota');};
  for(const shut of [null,full]){p=page('?pb_cpu=1',{files:code(1),store:shut});try{await p.M.lineKnown(Promise.resolve());assert.equal(p.M.prebuiltWanted(),false);assert.equal(p.M.prebuiltSlowWhy(),'line 1.0 cpu 1.0');}finally{p.done();}
   p=page('?from=arcade&pb_cpu=1',{store:shut});try{assert.equal(p.M.prebuiltWanted(),true);}finally{p.done();}}
  // connections without a kind (a computer, Firefox): one answer for all of them
  const plain=new Map();p=page('?pb_cpu=1',{files:code(1),store:plain});try{await p.M.lineKnown(Promise.resolve());}finally{p.done();}p=page('?from=shop&pb_cpu=1',{store:plain});try{assert.equal(p.M.prebuiltWanted(),false);}finally{p.done();}});

 // ---- the pictures
 const IDS={'tex:comic-plaza:atlas':0,'tex:sign:arcade':1,'tex:comic-facades:atlas':2,'tex:vending:atlas':3},F={wrapS:1001,wrapT:1001,magFilter:1006,minFilter:1008,colorSpace:'srgb',anisotropy:4,generateMipmaps:true,premultiplyAlpha:false,format:1023,type:1009,flipY:true,repeat:[1,1],offset:[0,0],keepCanvas:false};
 const NAMES=['atlas-plaza-comic-plaza','atlas-signs-0','atlas-town-comic-facades','atlas-vending'];
 const MAN={format:'fi-island-textures',v:1,bytes:9,families:{},atlases:NAMES.map((name,i)=>({name,w:512,h:256,file:'/island/p/'+i+'.ktx2',bytes:4,fnv:'',gpu:null,...(i===3?{set:2}:{})})),
  map:Object.fromEntries(Object.entries(IDS).map(([id,a])=>[id,{a,uv:a===1?[0,0,.5,.5]:[0,0,1,1],size:a===1?[512,128]:[512,256],flags:F,...(a===1?{first:'ARCADE'}:{})}]))};
 const real=()=>{const lv=[[512,256],[256,128]].map(([w,h])=>({data:new Uint8Array(w*h),width:w,height:h})),t=new T.CompressedTexture(lv,512,256,T.RGBA_ASTC_4x4_Format,T.UnsignedByteType);return t;};
 /** The real module on a made-up line: `files[i]` answers when told to; `gate()` opens the packs' gate. */
 function pictures({first=true,wanted=true,wasm=true}={}){const said=[],asked=[],later=[],timers=[],sig=new WeakMap(),st={wanted},out={};let open;const gate=new Promise(r=>{open=r;});
  const R=(()=>{const m={exports:{}};new Function('exports','module','require','process',js('lib/graphics/releaseAfterUpload.ts'))(m.exports,m,req,{env:{}});return m.exports;})();
  const map={three:T,'../loadBeacon':{beacon:s=>said.push(s)},'../lagSwitches':{lagOn:()=>false},'../graphics/comicLook':{comicOn:()=>true,urlSearch:()=>''},'../graphics/releaseAfterUpload':R,'./texSigAs':{TEX_SIG_AS:sig},'./texSource':{setTexSource(){}},
   './snapLoad':{snapWanted:()=>st.wanted},'../prebuiltPath':{pbSwitchDefault:()=>st.wanted},'./dlArea':{packFirst:()=>first,dlAfterCritical:()=>first?gate:Promise.resolve(),dlTexWaitOk:(a,b,c)=>b-a<c,dlTexWait(){}},
   './islandPacks':{resolveIslandBase:async()=>'/b/',loadManifest:async()=>({}),pruneIslandSideFiles:async()=>{},islandSideFile:(url,_b,_h,o)=>{asked.push(url);out.io=url==='/m'?null:{retries:o.retries,backoffMs:o.backoffMs};if(url==='/m')return Promise.resolve(new TextEncoder().encode(JSON.stringify(MAN)));return new Promise((r,x)=>later.push({url,ok:()=>r(new Uint8Array(4)),no:()=>x(new Error('net'))}));}},
   'three/examples/jsm/loaders/KTX2Loader.js':{KTX2Loader:class{setTranscoderPath(){return this;}setWorkerLimit(){return this;}detectSupport(){return this;}async init(){st.inits=(st.inits??0)+1;if(st.bad)throw new Error('404');if(st.hang)await new Promise(()=>{});}parse(b,done){st.made=(st.made??0)+1;done(real());}dispose(){st.gone=(st.gone??0)+1;}}}};
  const m={exports:{}};new Function('exports','module','require','process','setTimeout','document','WebAssembly',js('lib/town/islandTextures.ts'))(m.exports,m,id=>{if(id in map)return map[id];throw new Error('import '+id);},{env:{}},(f,ms)=>{timers.push({f,ms});return timers.length;},{createElement:()=>({getContext:()=>({getExtension:()=>null})})},wasm?WebAssembly:undefined);
  return Object.assign(out,{X:m.exports,said,asked,later,timers,sig,st,open,R,go:()=>m.exports.startIslandTextures({manifest:{textures:{file:'/m',bytes:1,v:1}}})});}
 const tick=async()=>{for(let i=0;i<12;i++)await new Promise(r=>setImmediate(r));};
 await ok('pictures: their list at once, the pictures after the packs, what stands near the arrival square first; the build waits for the list only',async()=>{
  const p=pictures();p.go();assert.equal(p.X.texWaiting(0,100),true,'the list is on its way');assert.equal(p.X.texWaiting(0,p.X.LATE_LIST_MS),false,'bounded');await tick();
  assert.equal(p.st.inits,undefined);assert.equal(p.X.texWaiting(0,100),false,'it starts, and asks for the unpacker');assert.equal(p.X.atlasesLoading(),true,'the snapshot waits for that answer ...');await tick();assert.equal(p.st.inits,1);
  assert.deepEqual(p.asked,['/m'],'no picture beside the packs');assert.equal(p.X.atlasesLoading(),false,'... and not for the pictures');
  p.open();await tick();assert.deepEqual(p.asked,['/m','/island/p/2.ktx2','/island/p/1.ktx2','/island/p/0.ktx2']);
  const o=pictures({first:false});o.go();await tick();assert.equal(o.asked.length,4,'&lag_packfirst=0: beside the packs, as before');assert.equal(o.X.texWaiting(0,100),true);assert.equal(o.X.atlasesLoading(),true);assert.equal(o.X.bakedTexture('tex:comic-plaza:atlas'),null,'… and a late picture is drawn on the phone');});
 await ok('a late picture: one flat pixel in the texture that will be it; the atlas moves into the SAME object, uploads once, then lets go of its copy',async()=>{
  const p=pictures();p.go();await tick();const t=p.X.bakedTexture('tex:comic-plaza:atlas'),s=p.X.bakedSign('ARCADE',4,1,'#336699'),f=p.X.atlasTexture('tex:comic-facades:atlas');
  assert.ok(t&&s&&f);assert.deepEqual([...t.mipmaps[0].data],[0,0,0,0],'cut out by its alpha: nothing shows');assert.deepEqual([...s.mipmaps[0].data],[0x33,0x66,0x99,255],'a sign: the colour of its board');assert.equal(f.mipmaps[0].data[3],255,'a wall is never a hole');
  assert.deepEqual([t.image.width,t.image.height,t.mipmaps[0].width],[512,256,1],'it says the size it will have');assert.equal(t.isCompressedTexture,true);assert.equal(t.format,T.RGBAFormat);assert.equal(t.minFilter,T.LinearFilter,'one level');
  assert.equal(p.X.bakedTexture('tex:vending:atlas'),null,'pictures made after the build keep drawing');assert.deepEqual(p.said.filter(x=>/^tex:fallback/.test(x)),['tex:fallback vending late']);
  const m=new T.MeshStandardMaterial({map:t}),copy=m.clone(),keys=JSON.stringify(p.sig.get(t));let gone=0;t.addEventListener('dispose',()=>gone++);
  p.R.releaseSource(t);assert.equal(t.mipmaps[0].data.length,0,'(a builder may have let go of the pixel already: parking)');
  p.open();await tick();const v=t.version;p.later.find(x=>x.url.endsWith('/0.ktx2')).ok();await tick();
  assert.equal(m.map,t);assert.equal(copy.map,t);assert.equal(gone,1,'the pixel leaves the GPU');assert.equal(t.format,T.RGBA_ASTC_4x4_Format);assert.equal(t.mipmaps.length,2);assert.equal(t.minFilter,F.minFilter);assert.ok(t.version>v,'asks for its upload');
  assert.equal(JSON.stringify(p.sig.get(t)),keys,'the same key for the ready-made island');assert.deepEqual([t.wrapS,t.magFilter,t.anisotropy,t.colorSpace,t.flipY],[1001,1006,4,'srgb',false]);
  assert.equal(t.mipmaps[0].data.length,512*256);t.onUpdate(t);assert.equal(t.mipmaps[0].data.length,0,'its CPU copy goes after the upload');
  const again=p.X.bakedTexture('tex:comic-facades:atlas');assert.notEqual(again,f);p.later.find(x=>x.url.endsWith('/2.ktx2')).ok();p.later.find(x=>x.url.endsWith('/1.ktx2')).ok();await tick();
  assert.equal(again.source,f.source,'two users of one atlas: one upload');assert.deepEqual([s.repeat.x,s.repeat.y],[.5,.5]);assert.ok(p.said.some(x=>/^tex:late 4 /.test(x)),p.said.join());});
 await ok('a lost picture is asked for again for about a minute (the download\'s own retries), said when somebody still shows its flat colour; the unpacker goes at the end',async()=>{
  const p=pictures();p.go();await tick();p.X.bakedTexture('tex:comic-plaza:atlas');p.open();await tick();assert.deepEqual(p.io,{retries:6,backoffMs:1000});let wait=0;for(let k=0;k<p.io.retries;k++)wait+=p.io.backoffMs*2**k;assert.equal(wait,63000);
  for(let k=0;k<3;k++){for(const x of p.later.splice(0))if(/\/[23]\.ktx2$/.test(x.url))x.ok();else x.no();await tick();}
  assert.deepEqual(p.said.filter(x=>/^tex:lost/.test(x)),['tex:lost atlas-plaza-comic-plaza'],'nobody holds the signs');assert.equal(p.st.gone,1);assert.equal(p.X.bakedTexture('tex:comic-plaza:atlas'),null,'who asks from now on draws it');
  const o=pictures({first:false});o.go();await tick();assert.equal(o.io.retries,undefined,'&lag_packfirst=0: as before');});
 await ok('an unpacker that cannot work here (a blocked or lost file, no WebAssembly): no flat colour that would stay for good, the phone draws as before; it is tried again',async()=>{
  const p=pictures(),again=async()=>{const t=p.timers.find(x=>!x.did&&x.ms===1000*2**(p.st.inits-1));assert.ok(t,'the next try');t.did=true;t.f();await tick();};
  p.st.bad=true;p.go();await tick();assert.equal(p.st.inits,undefined,'not beside the packs');assert.equal(p.X.atlasesLoading(),true,'the snapshot asks');await tick();assert.equal(p.X.atlasesLoading(),false,'and has its answer');
  assert.equal(p.X.atlasTexture('tex:comic-facades:atlas'),null);assert.ok(p.said.includes('tex:fallback comic-facades late'),p.said.join());
  assert.equal(p.st.gone,1,'the dead one is put away');await again();assert.equal(p.st.inits,2);assert.equal(p.X.atlasTexture('tex:comic-facades:atlas'),null);p.st.bad=false;await again();assert.equal(p.st.inits,3);assert.ok(p.X.atlasTexture('tex:comic-facades:atlas'),'it came: stand-ins from now on');
  p.open();await tick();for(const x of p.later.splice(0))x.ok();await tick();assert.equal(p.st.inits,3,'one unpacker for all');assert.ok(p.said.some(x=>/^tex:late 1 /.test(x)),p.said.join());
  const h=pictures();h.st.hang=true;h.go();await tick();h.X.atlasesLoading();await tick();assert.equal(h.X.atlasesLoading(),true,'no answer yet: the snapshot goes on asking ...');assert.match(src('lib/town/world.ts'),/while\(atlasesLoading\(\)&&performance\.now\(\)-tw<SNAP_TEX_WAIT_MS\)/,'... for a bounded time');assert.ok(h.X.atlasTexture('tex:comic-facades:atlas'),'then stand-ins');
  const w=pictures({wasm:false});w.go();await tick();w.X.atlasesLoading();await tick();assert.equal(w.st.inits,undefined);assert.equal(w.X.bakedTexture('tex:comic-plaza:atlas'),null,'no WebAssembly');
  const o=pictures({first:false});o.st.bad=true;o.go();await tick();for(let k=0;k<2;k++){for(const x of o.later.splice(0))x.ok();await tick();}assert.equal(o.st.inits,1,'&lag_packfirst=0: one try, as before');assert.ok(o.said.includes('tex:fail atlases'));});
 await ok('a line that dies: the phone builds the island itself and draws its pictures; none is downloaded any more',async()=>{
  const p=pictures();p.go();await tick();p.st.wanted=false;assert.equal(p.X.bakedTexture('tex:comic-plaza:atlas'),null);p.open();await tick();assert.deepEqual(p.asked,['/m']);assert.ok(p.said.includes('tex:fail device'));
  const q=pictures();q.go();await tick();q.open();await tick();const k=q.asked.length;q.st.wanted=false;for(const x of q.later.splice(0))x.ok();await tick();assert.equal(q.asked.length,k,'in the middle of them: no further one');});

 await ok('nothing the early download loads reads the town\'s tables: the coast, the rails and the terraces take the surf\'s, the walls\' and the stadium\'s numbers when they are evaluated, and those are handed over later',()=>{
  const res=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):id.startsWith('.')?path.resolve(path.dirname(from),id):null;if(p)for(const e of ['.ts','.tsx'])if(fs.existsSync(p+e))return p+e;return null;};
  const all=root=>{const seen=new Set([path.join(base,root)]);for(const f of seen){const sf=ts.createSourceFile(f,fs.readFileSync(f,'utf8'),ts.ScriptTarget.ES2020,true);
   for(const x of sf.statements)if((ts.isImportDeclaration(x)||ts.isExportDeclaration(x))&&x.moduleSpecifier&&!x.importClause?.isTypeOnly&&!x.isTypeOnly){const r=res(f,x.moduleSpecifier.text);if(r)seen.add(r);}}return [...seen].map(f=>path.relative(base,f));};
  const tables=/lib\/town\/(shoreline|townDepth|trainTrack|elevation|westParkLayout|coralCayElevation|world|stadiumWorld)\.ts$|lib\/surf\//,pre=src('components/root/islandPreload.ts'),early=pre.slice(pre.indexOf('(packFirst()?onIslandKnown:onGameModuleLoaded)('),pre.indexOf('const r=await P.prefetchIsland('));
  const loads=[...early.matchAll(/import\((?:\/\*[^*]*\*\/)?'@\/([^']+)'\)/g)].map(m=>m[1]+'.ts');assert.deepEqual(loads,['lib/town/islandPacks.ts','lib/town/areaResidency.ts','lib/town/lastSpot.ts','lib/town/islandTextures.ts']);
  for(const f of loads.slice(0,3))assert.deepEqual(all(f).filter(x=>tables.test(x)),[],f);
  assert.ok(all(loads[3]).some(x=>tables.test(x)),'the pictures\' module does …');assert.match(early,/if\(packFirst\(\)\)onGameModuleLoaded\(tex\);/,'… so it waits for the game\'s code');});

 // ---- the switch + the gate
 await ok('the size the title counts with fits the baked islands: the arrival area within a tenth, the small files not over it',()=>{
  const p=page('');try{const M=p.M,zip=require('node:zlib'),dir=path.join(base,'public/island');
   for(const cur of ['current.json','current-s2.json']){const id=JSON.parse(fs.readFileSync(path.join(dir,cur),'utf8')).comic,d=path.join(dir,id,'packs'),m=JSON.parse(fs.readFileSync(path.join(d,'manifest5.json'),'utf8')),first=new Set(m.arrival.spawn.packs);
    const bytes=m.packs.filter(x=>first.has(x.id)||x.area==='global').reduce((a,x)=>a+x.bytes,0),counted=M.PB_ALL_FIRST_BYTES-M.PB_SMALL_BYTES,mb=(bytes/1048576).toFixed(2);
    assert.ok(Math.abs(bytes/counted-1)<=.1,`${id}: the first area is ${mb} MB, the rule counts ${(counted/1048576).toFixed(2)}: set PB_ALL_FIRST_BYTES (lib/prebuiltPath.ts) to it`);
    const small=fs.readdirSync(d).filter(f=>f.endsWith('.json')&&f!=='manifest.json'&&f!=='world-index.json'/* the lists of older pages */).reduce((a,f)=>a+zip.gzipSync(fs.readFileSync(path.join(d,f))).length,0);assert.ok(small<=M.PB_SMALL_BYTES,`${id}: small files ${(small/1048576).toFixed(2)} MB`);}
  }finally{p.done();}});
 await ok('the switch: on by default, &lag_packfirst=0 or &lag=0 = the order before; the gate opens at the packs, the first area, the first picture or the cap',async()=>{
  const D=()=>{const m={exports:{}},timers=[];new Function('exports','module','require','setTimeout','clearTimeout',js('lib/town/dlArea.ts'))(m.exports,m,id=>({'../loadBeacon':{beacon(){}},'./prebuiltSignals':{playTapped:()=>false}})[id],(f,ms)=>{timers.push({f,ms});return 1;},()=>{});return {...m.exports,timers};};
  const at=(search,pathname='/play')=>{const g=Object.getOwnPropertyDescriptor(globalThis,'location');Object.defineProperty(globalThis,'location',{value:{search,pathname},configurable:true,writable:true});try{const d=D();return [d.packFirst(),d];}finally{if(g)Object.defineProperty(globalThis,'location',g);else delete globalThis.location;}};
  assert.equal(at('')[0],true);assert.equal(at('?lag_packfirst=0')[0],false);assert.equal(at('?lag=0')[0],false);assert.equal(at('?lag=0&lag_packfirst=1')[0],false);assert.equal(at('?x=1')[0],true);
  for(const name of ['prefetch','phase1','f0','cap']){const [,d]=at('');let open=false;const p=d.dlAfterCritical().then(()=>{open=true;});await null;await null;assert.equal(open,false,name+': waits');d.dlMark('merge');await null;assert.equal(open,false);
   if(name==='cap'){assert.equal(d.timers[0].ms,d.DL_CRITICAL_CAP_MS);d.timers[0].f();}else d.dlMark(name);await p;assert.equal(open,true,name);}
  const [,off]=at('?lag_packfirst=0');let open=false;await off.dlAfterCritical().then(()=>{open=true;});assert.ok(open,'off: nothing waits');});
 console.log(`pack-first: PASS (${n})`);
})().catch(e=>{console.error('pack-first: FAIL',e&&e.stack||e);process.exit(1);});
