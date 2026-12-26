// The two public report routes (app/api/csp-report, app/api/error-report) never take in more than their limit, also when the body comes in
// pieces without a content-length (Dec 26 2026: req.text() read all of it first and looked at the size afterwards).
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),base=path.resolve(__dirname,'..');
const cache=new Map();
function load(file){file=path.resolve(file);for(const e of ['','.ts','.tsx','/index.ts'])if(fs.existsSync(file+e)&&fs.statSync(file+e).isFile()){file+=e;break;}
 if(cache.has(file))return cache.get(file);const mod={exports:{}};cache.set(file,mod.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const r=id=>id.startsWith('@/')?load(path.join(base,id.slice(2))):id.startsWith('.')?load(path.resolve(path.dirname(file),id)):require(id);
 new Function('exports','module','require',code)(mod.exports,mod,r);cache.set(file,mod.exports);return mod.exports;}
for(const k of Object.keys(process.env))if(/SUPABASE/.test(k))delete process.env[k];// the memory store: nothing leaves this machine
const store=load(path.join(base,'lib/siteReports.ts')).getReportStore();assert.ok(store.data instanceof Map,'the memory store');
const piece=1024,url='https://example.test/api/x',ip=n=>({'x-forwarded-for':'203.0.113.'+n,host:'example.test'});
/** a body in pieces of 1 KB: how many were asked for, and was the rest called off */
const inPieces=(text,total)=>{const s={pulled:0,cancelled:false},bytes=new TextEncoder().encode(text);let at=0;
 s.body=new ReadableStream({pull(c){s.pulled++;if(at>=total){c.close();return;}const b=new Uint8Array(piece).fill(32);b.set(bytes.subarray(at,at+piece));at+=piece;c.enqueue(b);if(s.pulled>5000)throw new Error('it reads for ever');},cancel(){s.cancelled=true;}},{highWaterMark:0});return s;};
const send=(route,body,n)=>route.POST(new Request(url,{method:'POST',body,duplex:'half',headers:ip(n)}));
(async()=>{
 const csp=load(path.join(base,'app/api/csp-report/route.ts')),err=load(path.join(base,'app/api/error-report/route.ts'));
 const report=JSON.stringify({'csp-report':{'document-uri':'https://example.test/play','effective-directive':'script-src-elem','blocked-uri':'https://evil.example.com/x.js'}}),fault=JSON.stringify({m:'TypeError: x is not a function',f:'/_next/static/chunks/a.js',l:12,r:'/play'});
 for(const [name,route,text,cap] of [['csp-report',csp,report,16384],['error-report',err,fault,2048]]){
  const was=store.data.size;
  // 4 MB behind a good first piece: answered as always, nothing kept, and no more than one piece over the limit was read
  const big=inPieces(text,4<<20),a=await send(route,big.body,1);assert.equal(a.status,204,name);assert.equal(store.data.size,was,name+': a body that is too long is not kept');
  assert.ok(big.pulled<=cap/piece+1,`${name}: read ${big.pulled} KB of a 4 MB body`);assert.ok(big.cancelled,name+': the rest is called off');
  // a normal one in pieces, and one with a length, are kept as before
  const small=inPieces(text,piece),b=await send(route,small.body,2);assert.equal(b.status,204);assert.equal(store.data.size,was+1,name+': a report in pieces is kept');
  await send(route,text,3);assert.equal(store.data.size,was+1,name+': the same report again only counts up');
  assert.equal((await send(route,undefined,4)).status,204,name+': an empty one');
 }
 console.log('report-body-cap: both routes stop reading at their limit');
})().catch(e=>{console.error(e);process.exit(1);});
