#!/usr/bin/env node
// Lag field (Dec 2 2026, lib/perf/frameStats.ts + frameStatIds.ts + lib/analytics/smoothReport.ts): frame-time bands, units and
// carry, segment switching (place / state), the report's shape (allowlisted ids only; FAILS on any identifying key), sampling,
// `lag_field=0` sends nothing, the ?fps=1 readout's numbers, a real tracker beat -> ingest -> memory store -> admin report, and
// the per-frame cost (< 0.05 ms). Run: node tests/lag-field.cjs
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');process.chdir(ROOT);
const STUBS={'lib/buildUpdate.ts':{BUILD_ID:'dpl_Ab3xYz9QrSt'},'lib/prebuiltPath.ts':{prebuiltPath:()=>'packs'},'lib/graphics/comicLook.ts':{comicOn:()=>true}};
function loader(globals={}){
 const loaded=new Map();
 const resolve=(from,id)=>{const base=id.startsWith('@/')?path.join(ROOT,id.slice(2)):path.resolve(path.dirname(from),id);
  for(const f of [base,base+'.ts',base+'.tsx'])if(fs.existsSync(f)&&fs.statSync(f).isFile())return f;throw Error('cannot resolve '+id+' from '+from);};
 const load=file=>{file=path.resolve(file);const rel=path.relative(ROOT,file);if(STUBS[rel])return STUBS[rel];if(loaded.has(file))return loaded.get(file);
  if(file.endsWith('.css')){const px=new Proxy({},{get:(_,k)=>k==='__esModule'?false:String(k)});return {default:px};}
  if(file.endsWith('.json')){const v=JSON.parse(fs.readFileSync(file,'utf8'));loaded.set(file,{default:v});return {default:v};}
  const m={exports:{}};loaded.set(file,m.exports);
  const ctx={module:m,exports:m.exports,Buffer,URL,URLSearchParams,TextDecoder,TextEncoder,Date,Math,JSON,Intl,Float64Array,Float32Array,process:{env:{},cwd:()=>ROOT},console,setTimeout,clearTimeout,
   performance,...globals,require:id=>id.startsWith('.')||id.startsWith('@/')?load(resolve(file,id)):require(id)};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText,ctx);
  loaded.set(file,m.exports);return m.exports;};
 return load;
}
const L=loader(),ID=L('lib/perf/frameStatIds.ts'),FS=L('lib/perf/frameStats.ts'),K=L('lib/analytics/countIds.ts'),RD=L('lib/perf/fpsReadout.ts');
const J=x=>JSON.parse(JSON.stringify(x)),deq=(a,b,m)=>assert.deepStrictEqual(J(a),J(b),m);
let passed=0;const ok=(name,fn)=>Promise.resolve().then(fn).then(()=>{passed++;console.log('ok   '+name);},e=>{console.error('FAIL',name);throw e;});
const DIMS={device:'iphone',screen:'393x852',build:'Ab3xYz9Q',path:'pb',look:'comic'};
const FORBIDDEN=['id','uid','save','party','ip','ua','user','player','session','code','fp','hash','agent'];
// Dec 2 owner option B: the privacy policy does not cover these device details: no key token may even START with one.
const FORBIDDEN_DIMS=['browser','chrome','safari','firefox','crios','fxios','edge','samsung','dpr','mem'];
/** The schema check: every key is an allowlisted fs: id, every token of it a coarse word, every value a small whole number. */
function assertReportShape(rep){
 for(const [k,v] of Object.entries(rep)){
  assert(K.isCountId(k)&&ID.isFrameStatId(k),'allowlisted: '+k);assert(K.COUNT_KEY_RE.test(k),'shape: '+k);
  for(const tok of k.toLowerCase().split(/[:_]/)){assert(!FORBIDDEN.includes(tok),'forbidden key token "'+tok+'" in '+k);assert(!FORBIDDEN_DIMS.some(f=>tok.startsWith(f)),'dropped dimension "'+tok+'" in '+k);}
  assert(!/^fs:[rx]_/.test(k),'no browser / pixel-ratio / memory row: '+k);
  assert(Number.isInteger(v)&&v>=1&&v<=50,'value '+k+'='+v);
 }
}

(async()=>{
await ok('bands: edges of ≤20 / ≤36 / ≤52 / ≤100 / ≤250 / >250; worst bands; labels',()=>{
 deq([10,20,20.01,36,36.5,52,53,100,101,250,251,4000].map(ID.bucketOf),[0,0,1,1,2,2,3,3,4,4,5,5]);
 deq([100,251,500,501,1001,2001].map(ID.worstBand),[0,1,1,2,3,4]);
 deq([...ID.FRAME_BUCKETS],[20,36,52,100,250]);assert.equal(ID.BUCKET_LABELS.length,6);
});

await ok('ids: allowlist accepts the rows, refuses forged ones; screen / device / browser / dpr / build labels are coarse',()=>{
 for(const id of ['fs:d_iphone_393x852:t','fs:d_android_s400x900:b5','fs:p_stadium:s36','fs:s_match:w4','fs:g_pb_comic:z2','fs:b_Ab3xYz9Q:t',
  'fs:q_2_5:t','fs:q_1_25:t','fs:h_3:t','fs:gv:up','fs:gv:down','fs:p_room_konbini:t'])assert(K.isCountId(id),id);
 for(const id of ['fs:d_iphone_393x852:s36','fs:p_mars:t','fs:s_dancing:t','fs:b_toolongbuildid:t','fs:r_safari18:z2','fs:gv:t','fs:d_nokia_393x852:t','fs:x_dpr9:t',
  'fs:r_safari18:t','fs:r_chrome131:s36','fs:x_dpr3:t','fs:x_dpr2_5:t','fs:x_mem4:z1','fs:x_mem8:t',
  'fs:id_1:t','fs:p_spawn:uid','fs:p_spawn','fs:p_spawn:t:x','fs:q_2_6:t'])assert(!K.isCountId(id),'refused: '+id);
 assert.equal(ID.screenClass(393,852),'393x852');assert.equal(ID.screenClass(852,393),'393x852','landscape = same class');
 assert.equal(ID.screenClass(412,915),'412x915');assert.equal(ID.screenClass(1512,982),'s1000x1500');assert.equal(ID.screenClass(401,871),'s400x900');
 for(const [f,d] of [['iphone_61','iphone'],['iphone_67','iphone'],['ipad_large','ipad'],['android_phone','android'],['android_tablet','android'],['desktop','desktop']])assert.equal(ID.deviceClassOf(f),d);
 for(const f of ['browserLabel','dprLabel','memLabel','BROWSERS'])assert.equal(ID[f],undefined,'removed: '+f);
 assert.equal(ID.buildLabel('dpl_Ab3xYz9QrStUvW'),'Ab3xYz9Q');assert.equal(ID.buildLabel('local-mi4x2k'),'localmi4');assert.equal(ID.buildLabel(''),'none');
 deq([3,2.5,2,1.5,1.25,1.75].map(ID.ratioLabel),['3','2_5','2','1_5','1_25','1_75']);
 deq(['island_square','field_9v9','sea','cay_town','summit_isle','stadium_plaza','old_town',null].map(ID.zoneOfPlace),['spawn','pitch','coast','cay','summit','stadium','street','other']);
 assert.equal(ID.roomZone('/konbini'),'room_konbini');assert.equal(ID.roomZone('/play'),null);
});

await ok('histogram: frame time per band, s36 / s52, freezes and worst; units with carry; final rounding; caps at 50',()=>{
 const s=FS.createFrameStats();s.setWhere('street','walking');
 for(let i=0;i<300;i++)s.frame(1,33.3,0);// 9.99 s of 30 fps
 for(let i=0;i<50;i++)s.frame(2,40,0);// 2 s of 25 fps frames
 s.frame(4,180,180);s.frame(5,1200,1200);// two freezes
 let r=s.fold(DIMS,false,()=>0);assertReportShape(r);
 // total 9.99+2+0.18+1.2 = 13.37 s -> 2 units, 3.37 s carried
 assert.equal(r['fs:d_iphone_393x852:t'],2);assert.equal(r['fs:d_iphone_393x852:b1'],1,'9.99 s in ≤36 ms = 1 unit (+4.99 s carried)');
 assert.equal(r['fs:d_iphone_393x852:b2'],undefined,'2 s < 1 unit: carried');assert.equal(r['fs:d_iphone_393x852:z1'],2);assert.equal(r['fs:d_iphone_393x852:z2'],1);
 assert.equal(r['fs:d_iphone_393x852:w1'],1);assert.equal(r['fs:d_iphone_393x852:w3'],1);assert.equal(r['fs:d_iphone_393x852:w4'],undefined);
 assert.equal(r['fs:p_street:t'],2);assert.equal(r['fs:s_walking:t'],2);assert.equal(r['fs:p_street:z1'],2);
 for(const row of ['g_pb_comic','b_Ab3xYz9Q'])assert.equal(r[`fs:${row}:t`],2,row);
 // worst marks are sent once per session and row
 s.frame(5,3000,3000);r=s.fold(DIMS,false,()=>0);assert.equal(r['fs:d_iphone_393x852:w4'],1);assert.equal(r['fs:d_iphone_393x852:w1'],undefined,'w1 not again');
 // the carried remainder (3.37 + 3 s = 6.37 s -> 1 unit, 1.37 s left); final rounds 1.37/5 up when rand < .274
 assert.equal(r['fs:d_iphone_393x852:t'],1);
 r=s.fold(DIMS,true,()=>0.8);assert.equal(r['fs:d_iphone_393x852:t'],1,'final: 1.37 s (0.274 unit) rounds up when the offset is >= .726');
 r=s.fold(DIMS,true,()=>0.8);deq(r,{},'nothing left after a final fold');
 // caps: 400 s in one band -> 50 now, 30 next time
 const c=FS.createFrameStats();for(let i=0;i<12000;i++)c.frame(1,33.3333333,0);
 r=c.fold(DIMS,false,()=>0);assert.equal(r['fs:d_iphone_393x852:t'],50);r=c.fold(DIMS,false,()=>0);assert.equal(r['fs:d_iphone_393x852:t'],29);
 // unbiased: many sessions of 2 s each, final rounding -> about 2/5 of a unit each
 let sum=0;for(let k=0;k<4000;k++){const x=FS.createFrameStats();for(let i=0;i<60;i++)x.frame(1,33.3333,0);sum+=x.fold(DIMS,true)['fs:d_iphone_393x852:t']||0;}
 assert(Math.abs(sum/4000-0.4)<0.04,'final rounding is unbiased: '+sum/4000);
});

await ok('segments: place and state switch independently; each keeps its own time; heat / sharpness shares; governor steps',()=>{
 const s=FS.createFrameStats();
 s.setWhere('spawn','standing');for(let i=0;i<300;i++)s.frame(1,33.4,0);
 s.setWhere('spawn','walking');for(let i=0;i<300;i++)s.frame(3,60,0);
 s.setWhere('stadium','walking');for(let i=0;i<150;i++)s.frame(1,33.4,0);
 s.setWhere('stadium','match');s.frame(5,400,400);
 s.share('q_2_5',12000);s.share('h_1',12000);s.governor(false);s.governor(false);s.governor(true);
 const r=s.fold(DIMS,true,()=>0);assertReportShape(r);
 assert.equal(r['fs:p_spawm:t'],undefined);assert.equal(r['fs:p_spawn:t'],5,'10.02 + 18 s = 28.02 s at spawn -> 5');assert.equal(r['fs:p_spawn:s36'],3,'18 s slow at spawn (3.6 units, final rounds down at offset 0)');
 assert.equal(r['fs:s_standing:t'],2);assert.equal(r['fs:s_standing:s36'],undefined);assert.equal(r['fs:s_walking:t'],4,'18 + 5.01 s walking');
 assert.equal(r['fs:p_stadium:t'],1);assert.equal(r['fs:s_match:z2'],1);assert.equal(r['fs:s_match:w1'],1);assert.equal(r['fs:p_spawn:w1'],undefined);
 assert.equal(r['fs:q_2_5:t'],2);assert.equal(r['fs:h_1:t'],2);assert.equal(r['fs:gv:down'],2);assert.equal(r['fs:gv:up'],1);
 assert.equal(r['fs:d_iphone_393x852:b3'],3);assert.equal(r['fs:d_iphone_393x852:b1'],3,'10.02 + 5.01 s = 15.03 s');
});

const BAD_UA='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
function pageGlobals(search){
 const listeners={},d={visibilityState:'visible',hidden:false,body:null,addEventListener(){},removeEventListener(){}};
 return {g:{location:{search,pathname:'/play',hostname:'futbolisland.app'},window:{devicePixelRatio:3,location:{search}},document:d,
  navigator:{userAgent:BAD_UA,maxTouchPoints:5,platform:'iPhone'},screen:{width:393,height:852},matchMedia:()=>({matches:true}),localStorage:{getItem:()=>null,setItem(){}}},listeners,d};
}
function trackerEnv(){
 const Lr={};let t=0;const sent=[],store={};
 const add=(k,f)=>{(Lr[k]??=[]).push(f);},rm=(k,f)=>{Lr[k]=(Lr[k]||[]).filter(x=>x!==f);};
 const w={location:{hostname:'futbolisland.app',origin:'https://futbolisland.app',pathname:'/play',search:''},addEventListener:add,removeEventListener:rm,setTimeout:()=>1,clearTimeout:()=>{}};
 const d={visibilityState:'visible',referrer:'',addEventListener:add,removeEventListener:rm};
 return {sent,advance:ms=>{t+=ms;},d,
  e:{window:w,document:d,navigator:{sendBeacon:(u,b)=>{sent.push(JSON.parse(b));return true;},maxTouchPoints:5},storage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},now:()=>t,random:k=>new Uint8Array(k).map((_,i)=>(i*37+11)&255)},
  hide(){d.visibilityState='hidden';for(const f of Lr.visibilitychange||[])f({type:'visibilitychange'});}};
}
/** A page: fresh module instances, a running tracker, 60 s of island frames, then a hide. Returns the beats sent. */
function playPage(search,frames=1800){
 const P=pageGlobals(search),Lp=loader(P.g),T=Lp('lib/analytics/tracker.ts'),F=Lp('lib/perf/frameStats.ts');
 const x=trackerEnv(),tr=T.startTracker(x.e);tr.pageview('/play');
 const rend={getPixelRatio:()=>2.5,domElement:{width:983,height:2130}},gov={log:[]};
 // fold(final) rounds every remainder with ONE Math.random offset (unbiased dithering, by design): 60.8 s = 12.16 units -> 12 or 13 (p 0.16),
 // i.e. minutes 1 or 1.083: the old intermittent failure. Pin the offset for this page so the admin-report numbers are exact.
 const mr=Math.random;Math.random=()=>0.5;try{
 let now=1000;for(let i=0;i<frames;i++){now+=i%600===599?320:33.3;F.fieldWhere(i<900?0:200,0,'walk',false,()=>i<900?'island_square':'stadium');F.fieldFrame(now,i%600===599?320:33.3,33.3,0,rend,gov);}
 x.advance(60000);P.d.visibilityState='hidden';P.d.hidden=true;x.hide();tr.stop();
 }finally{Math.random=mr;}
 return {sent:x.sent,F};
}

let beats=null;
await ok('a real beat: fs: ids ride the existing beacon on hide; exact JSON shape; nothing identifying in it',()=>{
 const {sent}=playPage('');beats=sent;
 const withFs=sent.filter(b=>Object.keys(b.k||{}).some(k=>k.startsWith('fs:')));assert(withFs.length>=1,'a beat carries fs: ids');
 const fsOnly=Object.fromEntries(Object.entries(Object.assign({},...withFs.map(b=>b.k))).filter(([k])=>k.startsWith('fs:')));
 assertReportShape(fsOnly);
 assert([12,13].includes(fsOnly['fs:d_iphone_393x852:t']),'~60.8 s of play -> 12 units (+0.8 s rounded at random on the hide)');assert.equal(fsOnly['fs:d_iphone_393x852:z1'],3,'three 320 ms freezes');
 assert(fsOnly['fs:p_spawn:t']>=5&&fsOnly['fs:p_stadium:t']>=5,'two places');assert(fsOnly['fs:b_Ab3xYz9Q:t']>0&&fsOnly['fs:g_pb_comic:t']>0);
 assert(fsOnly['fs:q_2_5:t']>0,'sharpness share');
 const all=JSON.stringify(sent);for(const bad of [BAD_UA,'iPhone OS','Mozilla','dpl_','393,852','983','2130'])assert(!all.includes(bad),'not sent: '+bad);
 for(const b of sent)for(const k of Object.keys(b))assert(['v','t','s','p','e','a','n','pl','ac','m','c','k','r','u','f','rt','hc','ph','pi','tp'].includes(k),'beat key '+k);
 console.log('     example report (the fs: part of the hide beat): '+JSON.stringify(fsOnly));
});

await ok('lag_field=0 sends nothing; sampling: SAMPLE_RATE share of sessions; fps=1 alone still sends nothing with lag_field=0',()=>{
 for(const q of ['?lag_field=0','?lag=0','?fps=1&lag_field=0']){const {sent}=playPage(q,300);assert(!JSON.stringify(sent).includes('fs:'),q);}
 assert.equal(FS.SAMPLE_RATE,1,'starts at 100 %');
 assert.equal(FS.fieldWanted('',()=>.9,1),true);assert.equal(FS.fieldWanted('',()=>.1,.25),true);assert.equal(FS.fieldWanted('',()=>.3,.25),false);
 assert.equal(FS.fieldWanted('?lag_field=0',()=>0,1),false);assert.equal(FS.fieldWanted('?lag_field=1',()=>0,1),true);
});

await ok('ingest -> memory store -> admin report: the Smoothness rows (device, place, state, graphics, build, browser)',async()=>{
 const L2=loader(),I=L2('lib/analytics/ingest.ts'),S=L2('lib/analytics/store.ts'),R=L2('lib/analytics/report.ts'),C=L2('lib/analytics/core.ts');
 const store=S.createMemoryStore(),now=new Date('2026-12-02T20:00:00Z');
 const m=new Map(Object.entries({host:'futbolisland.app','user-agent':BAD_UA,'x-forwarded-for':'203.0.113.7',origin:'https://futbolisland.app'}));const h={get:k=>m.get(k.toLowerCase())??null};
 for(const b of beats)assert.equal((await I.handleIngest({body:JSON.stringify(b),headers:h,store,limiter:I.createLimiter({capacity:1e6}),now,vercelEnv:'production'})).reason,'ok');
 // a forged fs: id is dropped by the server's allowlist
 const s0=beats[0].s;await I.handleIngest({body:JSON.stringify({v:1,t:'beat',s:s0,p:'/play',e:1000,k:{'fs:p_mars:t':9,'fs:id_1:t':9,'fs:r_safari18:t':9,'fs:x_dpr3:t':9,'fs:x_mem8:t':9}}),headers:h,store,limiter:I.createLimiter({capacity:1e6}),now,vercelEnv:'production'});
 const raw=JSON.stringify(store.data);for(const bad of ['fs:p_mars','fs:id_1','fs:r_','fs:x_'])assert(!raw.includes(bad),'server dropped '+bad);
 const day=C.dayIn('pacific',now),rep=await R.buildReport(store,{from:day,to:day},now),sm=rep.smooth;
 assert(sm&&sm.hasData);const d=sm.devices.find(r=>r.id==='d_iphone_393x852');assert(d,'device row');
 assert.equal(d.label,'iPhone · 393x852');assert.equal(d.sessions,1);assert.equal(d.minutes,1);assert.equal(d.freeze100,3);assert.equal(d.worstLabel,'> 250 ms');
 assert(d.slow36!==null&&d.slow36<0.1);assert.equal(d.bands.length,6);
 assert(sm.places.some(r=>r.id==='p_spawn')&&sm.places.some(r=>r.id==='p_stadium'));assert(sm.states.some(r=>r.id==='s_walking'||r.id==='s_standing'));
 assert(sm.graphics[0].label.startsWith('Pre-built island'));assert(sm.builds[0].label==='Build Ab3xYz9Q');assert.equal(sm.browsers,undefined);assert.equal(sm.extras,undefined);
 assert(sm.sharpness.some(x=>x.id==='q_2_5'&&x.share>0.9));
});

await ok('admin: the Smoothness section renders seeded rows with the dashboard styles (server render)',()=>{
 const L3=loader(),SR=L3('lib/analytics/smoothReport.ts');
 const counts={'fs:d_iphone_393x852:t':120,'fs:d_iphone_393x852:b1':100,'fs:d_iphone_393x852:b2':12,'fs:d_iphone_393x852:b3':6,'fs:d_iphone_393x852:b4':2,'fs:d_iphone_393x852:z1':30,'fs:d_iphone_393x852:z2':4,'fs:d_iphone_393x852:w2':2,
  'fs:d_desktop_s960x1500:t':60,'fs:d_desktop_s960x1500:b0':60,'fs:p_stadium:t':40,'fs:p_stadium:s36':10,'fs:p_stadium:s52':4,'fs:s_match:t':20,'fs:s_match:z1':6,'fs:gv:down':3,'fs:h_0:t':150,'fs:h_1:t':30};
 const sm=SR.buildSmooth({counts,countSessions:{'fs:d_iphone_393x852:t':9,'fs:d_desktop_s960x1500:t':2,'fs:p_stadium:t':5,'fs:s_match:t':3}});
 const d=sm.devices[0];assert.equal(d.id,'d_iphone_393x852');assert.equal(d.minutes,10);assert.equal(d.sessions,9);
 assert.equal(Math.round(d.slow36*1000),167);assert.equal(Math.round(d.slow52*1000),67);assert.equal(d.freeze100,3);assert.equal(d.freeze250,.4);assert.equal(d.worstLabel,'> 500 ms');
 assert.equal(sm.devices[1].label,'Desktop · ≈ 960x1500');assert.equal(sm.devices[1].slow36,0);
 assert.equal(sm.places[0].slow36,.25);assert.equal(sm.governor.down,3);assert.equal(Math.round(sm.heat.find(x=>x.id==='h_1').share*100),17);
 const empty=SR.buildSmooth({counts:{'sf:v_cards':3},countSessions:{}});assert.equal(empty.hasData,false);
 // render the section (react-dom/server) to check it is plain and complete
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 const L4=loader({React}),Sec=L4('app/admin/SmoothnessSection.tsx').default;
 const html=renderToStaticMarkup(React.createElement(Sec,{report:{smooth:sm},rangeText:'Dec 2'}));
 for(const s of ['Smoothness','By device and screen','iPhone · 393x852','16.7%','6.7%','3.00','0.40','&gt; 500 ms','By place','Stadium &amp; West Park','25%','Heat governor steps: 3 down'])assert(html.includes(s),'renders '+s);
 assert(renderToStaticMarkup(React.createElement(Sec,{report:{smooth:empty},rangeText:'Dec 2'})).includes('No smoothness counted'));
});

await ok('?fps=1 readout: fps, p50 / p95 over 5 s, freezes in 60 s with the worst; text only',()=>{
 const r=RD.createFpsReadout(null);let now=0;
 for(let i=0;i<300;i++){now+=i%100===99?150:33.3;r.frame(now,i%100===99?150:33.3,i%100===99?150:0);}
 const txt=r.text({now,ratio:2.5,mp:2.1,tier:1,zone:'street',state:'walking',gov:'1 severe: p90 120 ms',cost:.0021,sending:true});
 const [l1,l2,l3,l4]=txt.split('\n');
 assert.match(l1,/^2\d fps · p50 33\.3 · p95 33\.3 ms \(5 s\)$/,l1);assert.equal(l2,'freezes >100 ms (60 s): 3 · worst 150 ms');assert.equal(l3,'sharp 2.50 · 2.1 MP · heat 1');assert.equal(l4,'street · walking');
 assert(txt.includes('gov: 1 severe')&&txt.includes('lag field on · 0.002 ms/frame'));
 assert.equal(RD.percentile(new Float32Array([5,1,4,2,3]),5,.5),3);
});

await ok('cost: one frame of the lag field < 0.05 ms (measured), and the hooks never throw into the game loop',()=>{
 const {F}=playPage('',10);
 const rend={getPixelRatio:()=>2.5,domElement:{width:983,height:2130}},gov={log:[]};
 let now=1e6;const N=200000;const t0=performance.now();
 for(let i=0;i<N;i++){now+=33.3;F.fieldWhere(i&1023,0,'walk',false,()=>'town');F.fieldFrame(now,33.3,33.3,0,rend,gov);}
 const per=(performance.now()-t0)/N;console.log(`     cost per frame (fieldWhere + fieldFrame): ${(per*1000).toFixed(2)} µs`);
 assert(per<0.05,'per frame '+per+' ms');
 // garbage in: never throws
 F.fieldFrame(NaN,NaN,NaN,9,null,null);F.fieldFrame(1,-5,0,0,{getPixelRatio(){throw Error('x');}},{log:null});F.fieldWhere(NaN,NaN,null,false,()=>{throw Error('lookup');});
 // the wiring: one hook line in islandHeat.afterRender and one in Town beside islandFrame, each guarded
 const heat=fs.readFileSync('lib/graphics/islandHeat.ts','utf8'),town=fs.readFileSync('components/Town.tsx','utf8');
 assert.equal((heat.match(/fieldFrame\(/g)||[]).length,1);assert.equal((town.match(/fieldWhere\(/g)||[]).length,1);
 const fsrc=fs.readFileSync('lib/perf/frameStats.ts','utf8');assert(!/requestAnimationFrame|setInterval/.test(fsrc),'no loop or timer of its own');
});

await ok('minutes played (first-step Dec 2): m_<bucket> rows by session frame time, mh_<bucket>_<tier> shares, admin table, schema',()=>{
 deq([0,119999,120000,299999,300000,600000,1199999,1200000,1e9].map(ID.minuteIndex),[0,0,1,1,2,3,3,4,4]);
 const s=FS.createFrameStats();s.setWhere('street','walking');
 for(let i=0;i<3600*4;i++)s.frame(1,33.3333333,0);// 8 min of 30 fps
 s.frame(5,1200,1200);// a freeze in minute 8
 const r=s.fold(DIMS,true,()=>.5);assertReportShape(r);
 assert.equal(r['fs:m_0_2:t'],24);assert.equal(r['fs:m_2_5:t'],36);assert.equal(r['fs:m_5_10:t'],36,'3 min + the freeze');assert.equal(r['fs:m_10_20:t'],undefined);
 assert.equal(r['fs:m_5_10:z1'],1);assert.equal(r['fs:m_0_2:z1'],undefined,'the freeze is in its own minute bucket');assert.equal(r['fs:m_5_10:w3'],1);
 for(const bad of ['fs:m_3:t','fs:m_0_2:b1','fs:mh_0_2_5:t','fs:mh_20p_4:s36','fs:m_20:t'])assert(!ID.isFrameStatId(bad),'not allowlisted: '+bad);
 for(const good of ['fs:m_20p:t','fs:m_10_20:s52','fs:mh_0_2_0:t','fs:mh_20p_4:t'])assert(ID.isFrameStatId(good)&&K.isCountId(good),'allowlisted: '+good);
 s.share('mh_2_5_1',6000);const r2=s.fold(DIMS,true,()=>0);assertReportShape(r2);assert.equal(r2['fs:mh_2_5_1:t'],1);
 const L5=loader(),SR=L5('lib/analytics/smoothReport.ts');
 const sm=SR.buildSmooth({counts:{'fs:d_iphone_393x852:t':10,'fs:m_10_20:t':4,'fs:m_10_20:s36':2,'fs:m_0_2:t':6,'fs:mh_10_20_0:t':1,'fs:mh_10_20_2:t':3},countSessions:{}});
 deq(sm.byMinutes.map(x=>[x.id,x.label]),[['m_0_2','Minutes 0–2'],['m_10_20','Minutes 10–20']]);assert.equal(sm.byMinutes[1].slow36,.5);
 assert.equal(sm.minuteHeat.length,1);assert.equal(sm.minuteHeat[0].heat.find(x=>x.id==='mh_10_20_2').share,.75);
});

console.log(`lag-field: ${passed} passed`);
})().catch(e=>{console.error(e);process.exit(1);});
