#!/usr/bin/env node
// stadium-land-b (Dec 10 2026, _recovery-nov20/stadium/LAND-B-DEC10.md): the switch-on bake can never delete, rename or change the
// DEFAULT bake, and a page with lag_stadium2 on but no switch-on bake served ignores the switch (never builds the west on the phone).
//   node tests/stadium2-bake-safety.cjs                 unit checks (jail, page gate, pack resolver fallback): fast, no bake
//   node tests/stadium2-bake-safety.cjs --record=<f>    write a fingerprint of public/island (every file + sha256)
//   node tests/stadium2-bake-safety.cjs --check=<f> [--strict]  after another prebuild (--strict: after the switch-on bake ALONE): every DEFAULT file of <f> still there, byte-identical;
//                                                       current.json unchanged; current-s2.json present with its packs in /island/p/
//                                                       (--no-s2: the s2 pointer is not required)
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os'),crypto=require('node:crypto'),ts=require('typescript');
const {spawnSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..'),ISL=path.join(ROOT,'public/island'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8');
const args=process.argv.slice(2),arg=k=>{const a=args.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):null;};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const list=(d,rel='')=>{let o=[];for(const e of fs.readdirSync(path.join(d,rel),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const r=rel?rel+'/'+e.name:e.name;if(e.isDirectory())o=o.concat(list(d,r));else o.push(r);}return o;};
const own=r=>/^[a-z]+s2-/.test(r)||r==='current-s2.json';
// a re-run DEFAULT bake rewrites its own timestamps (manifest / world-index `made`, current.json info `ms`): --check compares JSON files
// with those fields blanked (norm); the switch-on bake alone (no default re-bake in between) must leave even those bytes (--strict)
const norm=(r,b)=>{if(!/\.json$/.test(r))return sha(b);try{return sha(JSON.stringify(JSON.parse(b.toString('utf8')),(k,v)=>k==='made'||k==='ms'?0:v));}catch{return sha(b);}};
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

if(arg('record')){const f={};for(const r of list(ISL)){const b=fs.readFileSync(path.join(ISL,r));f[r]=sha(b)+' '+norm(r,b);}fs.writeFileSync(arg('record'),JSON.stringify(f));
 const cur=fs.existsSync(path.join(ISL,'current.json'))?JSON.parse(fs.readFileSync(path.join(ISL,'current.json'),'utf8')).comic:null;
 console.log(`recorded ${Object.keys(f).length} files (${Object.keys(f).filter(own).length} switch-on), current.json comic=${cur}`);process.exit(0);}
if(arg('check')){
 const rec=JSON.parse(fs.readFileSync(arg('check'),'utf8'));(async()=>{
 await ok('every DEFAULT file of the record is still there and byte-identical (current.json included; --strict: timestamps too)',()=>{
  const strict=args.includes('--strict'),miss=[],diff=[];for(const [r,h0] of Object.entries(rec)){if(own(r))continue;const [h,hn]=h0.split(' '),p=path.join(ISL,r);if(!fs.existsSync(p)){miss.push(r);continue;}const b=fs.readFileSync(p);if(strict?sha(b)!==h:norm(r,b)!==(hn??h))diff.push(r);}
  assert.deepEqual({miss:miss.slice(0,5),diff:diff.slice(0,5)},{miss:[],diff:[]},`${miss.length} missing, ${diff.length} changed`);
  assert.ok(rec['current.json'],'record has current.json');});
 await ok('the default bake folder named by current.json exists with its manifest and every pack it names',()=>{
  const id=JSON.parse(fs.readFileSync(path.join(ISL,'current.json'),'utf8')).comic;assert.match(id,/^comic-/);
  for(const list of ['manifest5.json','manifest.json'/* pages from before Dec 30 2026 */])for(const p of JSON.parse(fs.readFileSync(path.join(ISL,id,'packs',list),'utf8')).packs)assert.ok(fs.existsSync(path.join(ISL,p.file.startsWith('/island/')?p.file.slice(8):path.join(id,'packs',p.file))),'pack '+p.file);});
 if(!args.includes('--no-s2'))await ok('current-s2.json present; its bake folder + every pack exist; it is NOT the default id',()=>{
  const s2=JSON.parse(fs.readFileSync(path.join(ISL,'current-s2.json'),'utf8')).comic,d=JSON.parse(fs.readFileSync(path.join(ISL,'current.json'),'utf8')).comic;
  assert.match(s2,/^comics2-/);assert.notEqual(s2,d);
  for(const list of ['manifest5.json','manifest.json'/* pages from before Dec 30 2026 */])for(const p of JSON.parse(fs.readFileSync(path.join(ISL,s2,'packs',list),'utf8')).packs)assert.ok(fs.existsSync(path.join(ISL,p.file.startsWith('/island/')?p.file.slice(8):path.join(s2,'packs',p.file))),'pack '+p.file);});
 console.log(failed?`\n${failed} FAILED`:'\nbake safety (live): all ok');process.exit(failed?1:0);})();
}else(async()=>{
 await ok('jail: the switch-on bake cannot delete / rename / overwrite the default bake, current.json or an existing shared pack',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'fi-s2jail-')),isl=path.join(tmp,'public/island');
  try{fs.mkdirSync(path.join(isl,'comic-aaaa/packs'),{recursive:true});fs.mkdirSync(path.join(isl,'comics2-old/packs'),{recursive:true});fs.mkdirSync(path.join(isl,'p'));
   fs.writeFileSync(path.join(isl,'comic-aaaa/packs/manifest.json'),'{}');fs.writeFileSync(path.join(isl,'current.json'),'{"comic":"comic-aaaa"}');fs.writeFileSync(path.join(isl,'p/shared.bin'),'x');
   const probe=`const fs=require('node:fs'),path=require('node:path');require(${JSON.stringify(path.join(ROOT,'scripts/bake-s2-jail.cjs'))}).install(${JSON.stringify(isl)},'comic');
    const I=${JSON.stringify(isl)},r={};const t=(k,f)=>{try{f();r[k]='ok';}catch(e){r[k]=e.code==='S2_JAIL'?'refused':'err '+e.message;}};
    t('rm default',()=>fs.rmSync(path.join(I,'comic-aaaa'),{recursive:true,force:true}));
    t('rename default',()=>fs.renameSync(path.join(I,'comic-aaaa'),path.join(I,'x')));
    t('write current.json',()=>fs.writeFileSync(path.join(I,'current.json'),'{}'));
    t('rm current.json',()=>fs.rmSync(path.join(I,'current.json')));
    t('overwrite shared',()=>fs.writeFileSync(path.join(I,'p/shared.bin'),'y'));
    t('rm shared',()=>fs.rmSync(path.join(I,'p/shared.bin')));
    t('copy onto shared',()=>fs.copyFileSync(path.join(I,'current.json'),path.join(I,'p/shared.bin')));
    t('write default manifest',()=>fs.writeFileSync(path.join(I,'comic-aaaa/packs/manifest.json'),'{}'));
    t('rm island root',()=>fs.rmSync(I,{recursive:true,force:true}));
    t('rename island root',()=>fs.renameSync(I,I+'.x'));
    t('new shared pack',()=>fs.writeFileSync(path.join(I,'p/new.bin'),'n'));
    t('own folder',()=>{fs.rmSync(path.join(I,'comics2-new'),{recursive:true,force:true});fs.mkdirSync(path.join(I,'comics2-new/packs'),{recursive:true});fs.writeFileSync(path.join(I,'comics2-new/packs/manifest.json'),'{}');});
    t('own old folder cleanup',()=>{for(const d of fs.readdirSync(I))if(d!=='comics2-new'&&d.startsWith('comics2-'))fs.rmSync(path.join(I,d),{recursive:true,force:true});});
    t('the bake cleanup with the OLD (Dec 10) prefix',()=>{for(const d of fs.readdirSync(I))if(d!=='comics2-new'&&d.startsWith('comic'))fs.rmSync(path.join(I,d),{recursive:true,force:true});});
    t('own pointer',()=>fs.writeFileSync(path.join(I,'current-s2.json'),'{"comic":"comics2-new"}'));
    t('scratch',()=>{fs.mkdirSync(path.join(I,'_tmp'),{recursive:true});fs.rmSync(path.join(I,'_tmp'),{recursive:true,force:true});});
    t('outside the island',()=>{fs.writeFileSync(path.join(I,'../../outside.txt'),'o');});
    console.log(JSON.stringify(r));`;
   const q=spawnSync(process.execPath,['-e',probe],{encoding:'utf8'});assert.equal(q.status,0,q.stderr);const r=JSON.parse(q.stdout.trim().split('\n').pop());
   for(const k of ['rm default','rename default','write current.json','rm current.json','overwrite shared','rm shared','copy onto shared','write default manifest','rm island root','rename island root','the bake cleanup with the OLD (Dec 10) prefix'])assert.equal(r[k],'refused',k);
   for(const k of ['new shared pack','own folder','own old folder cleanup','own pointer','scratch','outside the island'])assert.equal(r[k],'ok',k);
   assert.equal(fs.readFileSync(path.join(isl,'current.json'),'utf8'),'{"comic":"comic-aaaa"}');assert.equal(fs.readFileSync(path.join(isl,'p/shared.bin'),'utf8'),'x');
   assert.ok(fs.existsSync(path.join(isl,'comic-aaaa/packs/manifest.json')));assert.ok(!fs.existsSync(path.join(isl,'comics2-old')));
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}});
 await ok('bake-island.cjs installs the jail for FI_STADIUM2, never prunes the shared store in it, cleans only <look>s2- folders; the wrapper hashes the default around it',()=>{
  for(const f of ['scripts/bake-island.cjs','scripts/bake-island-build.cjs','scripts/bake-s2-jail.cjs']){const q=spawnSync(process.execPath,['--check',path.join(ROOT,f)],{encoding:'utf8'});assert.equal(q.status,0,f+' does not parse: '+q.stderr);}
  const b=read('scripts/bake-island.cjs'),w=read('scripts/bake-island-build.cjs');
  assert.match(b,/if\(S2BAKE\)require\('\.\/bake-s2-jail\.cjs'\)\.install\(path\.join\(base,'public\/island'\),look\)/);
  assert.match(b,/if\(stableOn&&!S2BAKE\)S\.pruneShared\(root\)/);
  assert.match(b,/d\.startsWith\(look\+\(S2BAKE\?'s2':''\)\+'-'\)/);
  assert.ok(b.indexOf("require('./bake-s2-jail.cjs')")<b.indexOf('P.writePacks('),'jail before the first write');
  assert.match(w,/STADIUM2 BAKE CHANGED THE DEFAULT BAKE/);assert.match(w,/if\(process\.env\.FI_BAKE_S2!=='1'\)return;/);});
 const plain=(p,ctx={})=>{const m={exports:{}};const c={module:m,exports:m.exports,URLSearchParams,Math,Map,Set,WeakMap,Promise,TextDecoder,Uint8Array,ArrayBuffer,setTimeout,clearTimeout,AbortController,Error,JSON,require:()=>({}),...ctx};c.globalThis=c;
  vm.runInNewContext(ts.transpileModule(read(p),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,c);return {M:m.exports,G:c};};
 const res=(ok2,json)=>Promise.resolve({ok:ok2,json:async()=>json});
 await ok('page gate: switch on + no switch-on bake served = the switch is IGNORED (flag set, stadium2On() false); a bake = on; prebuilt=0 = on (dev)',async()=>{
  const q='?lag_stadium2=1';
  {const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search:q}}});const g=await M.stadium2BakeGate(()=>res(false,null));assert.deepEqual({...g},{on:false,why:'no pointer'});assert.equal(G.__fiStadium2Off,true);const Gt=plain('lib/town/stadium2Gate.ts',{window:{location:{search:q}},__fiStadium2Off:true}).M;assert.equal(Gt.stadium2On(),false,'the flag turns the switch off');assert.equal(Gt.stadium2On(q),true,'explicit q still parses');}
  {const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search:q}}});const g=await M.stadium2BakeGate(()=>Promise.reject(new Error('net')));assert.equal(g.on,false);assert.equal(g.why,'fetch failed');assert.equal(G.__fiStadium2Off,true);}
  {const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search:q}}});const g=await M.stadium2BakeGate(()=>res(true,{classic:'x'}));assert.equal(g.on,false);assert.equal(g.why,'no comic bake');assert.equal(G.__fiStadium2Off,true);}
  {const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search:q}}});const g=await M.stadium2BakeGate(()=>res(true,{comic:'comics2-df2ae1cf7e'}));assert.equal(g.on,true);assert.equal(G.__fiStadium2Off,undefined);}
  {const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search:q+'&prebuilt=0'}}});let n=0;const g=await M.stadium2BakeGate(()=>{n++;return res(false,null);});assert.equal(g.on,true);assert.equal(n,0);assert.equal(G.__fiStadium2Off,undefined);}
  /* release-rc (Dec 14 2026, DEFAULT FLIP): no query = ON (asks for the pointer); off only with lag_stadium2=0 or lag=0 (no fetch at all) */
  {const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search:''}}});let n=0;const g=await M.stadium2BakeGate(()=>{n++;return res(true,{comic:'comics2-df2ae1cf7e'});});assert.equal(g.on,true,'default (no query) = on');assert.equal(n,1);assert.equal(G.__fiStadium2Off,undefined);}
  for(const off of ['?lag_stadium2=0','?lag=0','?look=comic&lag_stadium2=0','?lag_stadium2=1&lag=0']){const {M}=plain('lib/town/stadium2Land.ts',{window:{location:{search:off}}});let n=0;const g=await M.stadium2BakeGate(()=>{n++;return res(true,{comic:'comics2-df2ae1cf7e'});});assert.equal(g.on,false,off+' = off');assert.equal(n,0,off+': no fetch at all');}
  for(const [q2,on] of [['',true],['?look=comic',true],['?lag_stadium2=1',true],['?lag_stadium2=0',false],['?lag=0',false],['?x=1&lag=0&y=2',false],['?lag_stadium2=01',true]])assert.equal(!/[?&](lag_stadium2|lag)=0(&|$)/.test(q2),on,'page regex '+q2);});
 await ok('stadium entry skips the pointer only on a device-built phone and honors explicit overrides',async()=>{
  const cases=[
   ['?pb_all=0',true,false,0,false,'device phone'],
   ['',true,false,0,false,'device phone'],
   ['?prebuilt=0',true,false,0,true,'prebuilt=0'],
   ['?lag_stadium2=0',true,false,0,false,'switch off'],
   ['',true,true,1,true,'bake comics2-demo'],
   ['',false,false,1,true,'bake comics2-demo'],
   ['',false,true,1,true,'bake comics2-demo'],
  ];
  for(const [search,phone,wanted,requests,on,why] of cases){
   const calls=[],notes=[],saved={};
   const {M,G}=plain('lib/town/stadium2Land.ts',{window:{location:{search}},
    matchMedia:q=>({matches:q==='(pointer:coarse)'&&phone}),sessionStorage:{setItem:(k,v)=>{saved[k]=v;}},
    fetch:u=>{calls.push(u);return res(true,{comic:'comics2-demo'});}});
   await M.s2Enter(M,s=>notes.push(s),()=>wanted);
   assert.deepEqual(calls,requests?['/island/current-s2.json']:[],search+' '+why);
   assert.deepEqual(notes,['s2:'+(on?'on ':'off ')+why]);
   assert.equal(G.__fiStadium2Land,on?M:undefined);
   assert.equal(saved[M.S2_RETURN_KEY],on?'1':'0');
   if(why==='device phone')assert.equal(G.__fiStadium2Off,true);
  }
 });
 await ok('loader: the numbers are fetched only after the gate says on; a beacon line names the decision',()=>{
  const s=read('components/root/gameLoader.ts');
  assert.match(s,/!\/\[\?&\]\(lag_stadium2\|lag\)=0\(&\|\$\)\/\.test\(location\.search\)\?\(math0\?\?Promise\.resolve\(\)\)\.then\(\(\)=>import\('@\/lib\/town\/stadium2Land'\)\)\.then\(m=>lineKnown\(chunksIn\(\)\)\.then\(\(\)=>m\.s2Enter\(m,beacon,prebuiltWanted\)\)\)/);
  /* stadium-trim (Dec 11 2026): the decision moved from the loader into the lazy land chunk (stadium2Land.s2Enter, stadium-merge2). Same
   * property: the island's modules see the switch-on numbers (the handed-over global) ONLY when the bake gate says on; a page whose
   * switch-on bake is missing (__fiStadium2Off) never asks the gate and beacons 's2:off no bake'; the beacon names on / off + why (<= 32). */
  const L=read('lib/town/stadium2Land.ts');
  assert.match(L,/let line='s2:off no bake';\n if\(!G\.__fiStadium2Off\)\{const g=await stadium2BakeGate\(/);
  assert.match(L,/line='s2:'\+\(g\.on\?'on ':'off '\)\+g\.why;\n  if\(g\.on\)G\.__fiStadium2Land=m;if\(g\.on\)import\('\.\/stadium2\/mapArt'\)\.then\(a=>\{S2RT\.map=a;\},\(\)=>\{[^}]*\}\);\}/);
  assert.match(L,/beacon\(line\.slice\(0,32\)\)/);
  assert.equal((L.match(/__fiStadium2Land=/g)||[]).length,1,'the land object is handed over in one place only');});
 await ok('pack resolver: switch in the URL, numbers NOT handed over, no current-s2.json = the default bake (never PrebuiltUnavailable = device build); numbers handed over = still fails (no world / bake mismatch)',async()=>{
  const served={'/island/current.json':{comic:'comic-4539bb1d58'}};
  const fetch=async(u)=>{const k=String(u).replace(/^https?:\/\/[^/]+/,'').split('?')[0];const j=served[k];if(!j)return {ok:false,status:404,headers:{get:()=>null},body:null,arrayBuffer:async()=>new ArrayBuffer(0)};const b=new TextEncoder().encode(JSON.stringify(j));
   return {ok:true,status:200,headers:{get:h=>/length/i.test(h)?String(b.length):null},body:null,arrayBuffer:async()=>b.buffer};};
  {const {M,G}=plain('lib/town/islandPacks.ts',{location:{search:'?lag_stadium2=1'},fetch,TextEncoder,performance,console,Date,Number,String,Object,Array,Boolean,DOMException:globalThis.DOMException});
   const base=await M.resolveIslandBase('comic',{retries:0});assert.equal(base,'/island/comic-4539bb1d58/packs/');assert.equal(G.__fiStadium2Off,true);}
  {const {M,G}=plain('lib/town/islandPacks.ts',{location:{search:'?lag_stadium2=1'},fetch,TextEncoder,performance,console,Date,Number,String,Object,Array,Boolean,DOMException:globalThis.DOMException,__fiStadium2Land:{}});
   await assert.rejects(()=>M.resolveIslandBase('comic',{retries:0}),e=>/no-manifest|current/.test(String(e&&(e.reason||e.message))));assert.equal(G.__fiStadium2Off,undefined);}
  {served['/island/current-s2.json']={comic:'comics2-df2ae1cf7e'};const {M}=plain('lib/town/islandPacks.ts',{location:{search:'?lag_stadium2=1'},fetch,TextEncoder,performance,console,Date,Number,String,Object,Array,Boolean,DOMException:globalThis.DOMException});
   assert.equal(await M.resolveIslandBase('comic',{retries:0}),'/island/comics2-df2ae1cf7e/packs/');}});
 console.log(failed?`\n${failed} FAILED`:'\nbake safety (unit): all ok');process.exit(failed?1:0);
})();
