#!/usr/bin/env node
// Crash flight recorder (Nov 30 2026, lib/crashRecord.ts): the record keeps only fixed-vocabulary fields (a name, save code, room code,
// coordinates, user agent or free text fed in never comes out), stays under the size cap, is sent once and cleared, and the error
// report endpoint's parser (lib/siteReports.ts) accepts {c,k} and stores a "crash|" key; wiring in Town / title / error boundary.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const cache=new Map();
function load(rel,extra={}){const abs=path.join(ROOT,rel);if(cache.has(abs))return cache.get(abs);const m={exports:{}};cache.set(abs,m.exports);
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(abs,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,
  {module:m,exports:m.exports,JSON,Math,Number,String,Array,Object,Date,Blob:class{constructor(p){this.p=p;}},...extra,
   require:id=>{if(id.startsWith('./')||id.startsWith('../')){const r=path.relative(ROOT,path.resolve(path.dirname(abs),id));for(const e of ['.ts','.tsx','/index.ts'])if(fs.existsSync(path.join(ROOT,r+e)))return load(r+e,extra);}
    if(id.startsWith('@/'))return load(id.slice(2)+'.ts',extra);return require(id);}});
 cache.set(abs,m.exports);return m.exports;}
const C=load('lib/crashRecord.ts');
const memStore=()=>{const d=new Map();return {getItem:k=>d.has(k)?d.get(k):null,setItem:(k,v)=>d.set(k,String(v)),removeItem:k=>d.delete(k),d};};
const good={v:1,s:42,ph:'playing',pl:'island_square',ac:'walk',rd:'scooter',lk:'comic',r:3,sh:1536,t:0,q:'stepped',ft:2,mp:1,np:1,g:900,tx:120,pr:60,mb:95,cl:0,b:[['enter:island_square',12],['stepup',20]],bd:'abc123',sc:'phone',fm:'iphone_61',os:'ios26'};
const {PLACE_IDS}=load('lib/analytics/islandIds.ts');if(!PLACE_IDS.includes('island_square'))good.pl=PLACE_IDS[0],good.b[0][0]='enter:'+PLACE_IDS[0];
// 1. forbidden fields and values never survive
{const evil={...good,nick:'Khoa',name:'Khoa',code:'MAPLE-TIGER-42',room:'ABCD12',x:12.5,z:-3,ua:'Mozilla/5.0 (iPhone)',note:'hello',
  pl:'Khoa',ac:'MAPLE-TIGER-42',rd:'Mozilla',q:'free text',bd:'has spaces / and stuff',sc:'iPhone 15',fm:'iPhone15,3',os:'iOS 26.1 (23B85)',b:[['enter:Khoa',1],['note:hello',2],['ride:scooter',3],['stepup',4],['tier:9',5],'raw string']};
 const r=C.sanitizeRecord(evil),out=JSON.stringify(r);
 for(const bad of ['Khoa','MAPLE','ABCD12','Mozilla','hello','iPhone','12.5','nick','name','code','room','"x"','"z"','ua','note','free text','spaces'])assert(!out.includes(bad),`no ${bad} in ${out}`);
 assert.equal(JSON.stringify(Object.keys(r).sort()),JSON.stringify(Object.keys(good).sort()),'only the known fields');assert.equal(JSON.stringify(r.b),JSON.stringify([['ride:scooter',3],['stepup',4]]),'only fixed-vocabulary crumbs');
 assert.equal(C.sanitizeRecord({...good,ph:'hacking'}),null);assert.equal(C.sanitizeRecord('x'),null);}
// 2. size cap: crumbs are dropped before the record is
{const l=memStore(),big={...good,b:Array.from({length:40},(_,i)=>['enter:'+PLACE_IDS[i%PLACE_IDS.length],i])};assert.equal(C.writeRecord(big,l),true);
 const s=l.getItem(C.REC_KEY);assert(s.length<=C.REC_MAX_BYTES,`under ${C.REC_MAX_BYTES}: ${s.length}`);assert(JSON.parse(s).b.length<=8);}
// 3. sent once, cleared after sending; nothing when no record; nothing under Do Not Track
{const sent=[];const nav={sendBeacon:(u,b)=>{sent.push([u,b.p[0]]);return true;}};const C2=cache.clear()||load('lib/crashRecord.ts',{navigator:nav});const l=memStore();
 C2.writeRecord(good,l);C2.sendPendingCrash('load',l);C2.sendPendingCrash('load',l);assert.equal(sent.length,1,'once');assert.equal(l.getItem(C2.REC_KEY),null,'cleared');
 const body=JSON.parse(sent[0][1]);assert.equal(sent[0][0],'/api/error-report');assert.equal(body.k,'load');assert.equal(body.c.pl,good.pl);
 C2.writeRecord(good,l);C2.sendPendingCrash(null,l);assert.equal(JSON.parse(sent[1][1]).k,'play','no boot mark: died after the load');
 cache.clear();const C3=load('lib/crashRecord.ts',{navigator:{...nav,doNotTrack:'1'}});C3.writeRecord(good,l);C3.sendPendingCrash(null,l);assert.equal(sent.length,2,'Do Not Track: not sent');assert.equal(l.getItem(C3.REC_KEY),null,'but cleared');}
// 4. the endpoint parser: {c,k} -> a "crash|" err row; extra keys or a bad kind -> nothing; old {m,f,l,r} reports unchanged
{cache.clear();const S=load('lib/siteReports.ts');const C4=load('lib/crashRecord.ts');
 const r=S.parseErrorReport(JSON.stringify({c:good,k:'load'}),'futbolisland.app');assert(r&&r.key.startsWith('crash|load|playing|'),JSON.stringify(r));assert(r.label.length<=240&&r.key.length<=200);
 assert.equal(S.parseErrorReport(JSON.stringify({c:good,k:'load',nick:'Khoa'})),null);assert.equal(S.parseErrorReport(JSON.stringify({c:good,k:'oops'})),null);
 assert(!S.parseErrorReport(JSON.stringify({c:{...good,pl:'Khoa'},k:'play'})).label.includes('Khoa'));
 assert(S.parseErrorReport(JSON.stringify({m:'TypeError: x is undefined',f:'https://futbolisland.app/_next/static/chunks/a.js',l:3,r:'/play'}),'futbolisland.app'),'old reports still parse');
 assert(C4.crashBody(good,'ctx').length<2048,'fits the endpoint 2 KB limit');}
// 5. wiring
{const town=read('components/Town.tsx'),title=read('components/landing/TitleActions.tsx'),err=read('app/error.tsx');
 assert.match(town,/sendPendingCrash\(d\)/);assert.match(town,/markLoading\(\);\n\s*\{const q0=graphicsQuality\(\);writeRecord\(\{v:1,s:0,ph:'loading'/,'a loading record before the heavy build');
 assert.match(town,/if\(document\.hidden\)\{crumb\('hidden'\);clearRecord\(\);\}/,'hidden: no record');assert.match(town,/const recLeave=\(\)=>clearRecord\(\);window\.addEventListener\('pagehide',recLeave\)/);
 assert.match(town,/sendCrash\(record\('playing'\),'ctx'\)/);assert.match(title,/sendPendingCrash\(d\)/);assert.match(err,/sendCrash\(takeRecord\(\),'boundary'\)/);}
// 6. device family: real logical sizes -> buckets; output always from the fixed lists; nothing raw kept
{const F=load('lib/analytics/deviceFamily.ts');const ios=(v,os)=>`Mozilla/5.0 (iPhone; CPU iPhone OS ${os}_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)${v?` Version/${v}.0`:''} Mobile/15E148 Safari/604.1`;
 const and=(n,model)=>`Mozilla/5.0 (Linux; Android ${n}; ${model}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36`;
 const ipad=v=>`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v}.0 Safari/605.1.15`;
 const table=[
  [{ua:ios(17,'17'),w:375,h:667},'iphone_small','ios17','iPhone SE'],[{ua:ios(18,'18'),w:375,h:812},'iphone_small','ios18','13 mini'],
  [{ua:ios(26,'18_6'),w:393,h:852},'iphone_61','ios26','15/16 (iOS 26 Safari freezes the OS token)'],[{ua:ios(17,'17'),w:390,h:844},'iphone_61','ios17','14'],
  [{ua:ios(18,'18'),w:402,h:874},'iphone_63','ios18','16 Pro'],[{ua:ios(18,'18'),w:430,h:932},'iphone_67','ios18','15 Pro Max'],[{ua:ios(26,'18_6'),w:440,h:956},'iphone_67','ios26','16 Pro Max'],
  [{ua:ios(0,'18').replace(' Version/0.0',''),w:393,h:852},'iphone_61','ios18','Chrome on iOS (no Version/)'],[{ua:ios(14,'14'),w:375,h:667},'iphone_small','ios_old','old iOS'],
  [{ua:ipad(18),w:820,h:1180,maxTouch:5},'ipad','ios18','iPad Air (desktop UA)'],[{ua:ipad(17),w:1024,h:1366,maxTouch:5},'ipad_large','ios17','iPad Pro 12.9'],
  [{ua:and(10,'K'),w:412,h:915},'android_phone','android10','Pixel (reduced UA)'],[{ua:and(14,'SM-S918B'),w:384,h:854},'android_phone','android14','Galaxy S23 Ultra'],
  [{ua:and(13,'SM-X700').replace(' Mobile',''),w:800,h:1280},'android_tablet','android13','Galaxy Tab'],
  [{ua:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36',w:1512,h:982,maxTouch:0},'desktop','other','Mac'],
 ];
 for(const [d,fam,os,name] of table){const r=F.deviceFamily({coarse:true,...d});assert.equal(r.family,fam,name);assert.equal(r.os,os,name+' os');
  assert.match(r.family,F.FAMILY_RE);assert.match(r.os,F.OS_RE);const id=F.familyCountId(r);assert.match(id,/^[a-z]{1,2}:[A-Za-z0-9_]{1,40}$/,'a valid count key');
  assert(!/SM-|Pixel|Mozilla|\d{3}x/.test(id+r.os),'no model or raw value');}
 for(const [e] of F.DEVICE_FAMILY_ROWS)assert.match('dv:'+e,/^[a-z]{1,2}:[A-Za-z0-9_]{1,40}$/);
 const ids=load('lib/analytics/countIds.ts').FIXED_COUNT_IDS;for(const [d] of table){const id=F.familyCountId(F.deviceFamily({coarse:true,...d}));assert(ids.includes(id),`${id} is a known count id`);}
 const r=C.sanitizeRecord({...good,fm:'iPhone15,3',os:'iOS 26.1'});assert.equal(r.fm,'desktop');assert.equal(r.os,'other');
 assert.match(read('components/Town.tsx'),/countDeviceFamilyOnce\(firstThisSession\)/);assert.match(read('components/landing/TitleActions.tsx'),/countDeviceFamilyOnce\(firstThisSession\)/);
 assert.match(read('lib/analytics/daily.ts'),/addLabels\('dv:',DEVICE_FAMILY_ROWS\)/);}
console.log('crash-record: ok');
