// mem_unload COOP test switch (lib/muCoop.ts, next.config.mjs, public/mu-r.html; MEM-UNLOAD-DEC2.md "FINISHED"). Run: node tests/mu-coop.cjs
// COOP on /play is DARK (?mu_coop=1); the game's rebuilt links back to /play keep the switch; a reload of a tab that ran the game
// bounces once through mu-r.html (replace both ways, no loop, nothing without the switch).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=f=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;new Function('exports','module','require',code)(m.exports,m,req);return m.exports;};
const r=f=>fs.readFileSync(path.join(base,f),'utf8');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const M=load('lib/muCoop.ts');
const withSearch=(s,fn)=>{const w=globalThis.location;globalThis.location={search:s};try{return fn();}finally{globalThis.location=w;}};
ok('keepMuCoop: adds mu_coop=1 only when this page has it; keeps hash; never twice',()=>{
 withSearch('',()=>assert.equal(M.keepMuCoop('/play?from=arcade'),'/play?from=arcade'));
 withSearch('?mu_coop=0',()=>assert.equal(M.keepMuCoop('/play'),'/play'));
 withSearch('?beacon=1&mu_coop=1',()=>{assert.equal(M.keepMuCoop('/play?from=arcade'),'/play?from=arcade&mu_coop=1');assert.equal(M.keepMuCoop('/play'),'/play?mu_coop=1');
  assert.equal(M.keepMuCoop('/play#x'),'/play?mu_coop=1#x');assert.equal(M.keepMuCoop('/play?mu_coop=1'),'/play?mu_coop=1');});
});
const runBoot=({search='?mu_coop=1',type='reload',ss={'fi2-playing-v1':'{}'},now=1e6})=>{const m=new Map(Object.entries(ss)),out={replaced:null};
 const sb={location:{search,hash:'',replace:u=>{out.replaced=u;}},performance:{getEntriesByType:()=>[{type}]},sessionStorage:{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))},Date:{now:()=>now}};
 sb.window=sb;vm.runInNewContext(M.MU_BOUNCE_BOOT,sb);out.flag=sb.fiMB;out.ss=m;return out;};
ok('bounce: only a reload, with ?mu_coop=1, in a tab that ran the game; replace to mu-r.html with the same query',()=>{
 let o=runBoot({search:'?mu_coop=1&beacon=1'});assert.equal(o.replaced,'/mu-r.html?mu_coop=1&beacon=1');assert.equal(o.flag,1);assert.equal(o.ss.get('fi2-mu-bounce'),'1000000');
 assert.equal(runBoot({ss:{'fi2-in-game':'1'}}).replaced,'/mu-r.html?mu_coop=1');
 for(const c of [{search:''},{search:'?mu_coop=0'},{search:'?mu_coop=1&mu_bounce=0'},{type:'navigate'},{type:'back_forward'},{ss:{}}]){const x=runBoot(c);assert.equal(x.replaced,null,JSON.stringify(c));assert.equal(x.flag,0);}
});
ok('bounce: no loop (a second reload within 10 s stays; after 10 s bounces again)',()=>{
 assert.equal(runBoot({ss:{'fi2-playing-v1':'{}','fi2-mu-bounce':String(1e6-5000)}}).replaced,null);
 assert.equal(runBoot({ss:{'fi2-playing-v1':'{}','fi2-mu-bounce':String(1e6-11000)}}).replaced,'/mu-r.html?mu_coop=1');
 assert.equal(runBoot({ss:{'fi2-playing-v1':'{}','fi2-mu-bounce':String(1e6+60000)}}).replaced,'/mu-r.html?mu_coop=1','a clock moved back is not a guard');
});
ok('mu-r.html: replaces straight back to /play with the same query (+mu_coop=1), nothing else',()=>{
 const h=r('public/mu-r.html'),js=h.match(/<script>([\s\S]*?)<\/script>/)[1];assert.equal((h.match(/<script/g)||[]).length,1);assert.match(h,/noindex/);
 for(const [s,want] of [['?mu_coop=1&fps=1','/play?mu_coop=1&fps=1'],['','/play?mu_coop=1']]){let got=null;vm.runInNewContext(js,{location:{search:s,hash:'',replace:u=>{got=u;}}});assert.equal(got,want);}
});
ok('wiring: ROOT_VIEW_BOOT bounces first and skips the crash / resume boot on the page that bounces; links keep the switch; COOP dark',()=>{
 assert.match(r('lib/rootView.ts'),/ROOT_VIEW_BOOT=MU_BOUNCE_BOOT\+'if\(!fiMB\)\{'\+CRASH_BOOT\+RESUME_BOOT\+/);assert.match(r('lib/rootView.ts'),/`\+'\}';/);
 assert.match(r('lib/graphics/comicRoomLook.ts'),/withComicQuery\(url:string\):string\{url=keepMuCoop\(url\);/);
 assert.match(r('components/privacy/PrivacySheetPage.tsx'),/location\.assign\(carryQuery\(keepMuCoop\('\/play'\)\)\)/);
 assert.match(r('next.config.mjs'),/const COOP_PLAY_FOR_EVERYONE = false;/);
 assert.match(r('app/island-return/page.tsx'),/<script dangerouslySetInnerHTML=\{\{__html:MU_BOUNCE_BOOT\}\}\/><IslandReturnWarm\/>/,'the room-return / resume page (/play?from=…) has it too');
});
ok('WebKit + ?mu_coop=1: beforeunload runs the page pagehide listeners once (a real pagehide after it is swallowed; pageshow re-arms); not in Chrome / without the switch',()=>{
 const mk=(ua,search='?mu_coop=1')=>{const L={};const sb={location:{search,hash:'',replace(){}},navigator:{userAgent:ua},performance:{getEntriesByType:()=>[{type:'navigate'}]},sessionStorage:{getItem:()=>null,setItem(){}},Date};
  sb.addEventListener=(t,f)=>{(L[t]=L[t]||[]).push(f);};
  sb.PageTransitionEvent=class{constructor(t,o){this.type=t;this.persisted=o.persisted;this.isTrusted=false;this.stopped=false;}stopImmediatePropagation(){this.stopped=true;}};
  sb.dispatchEvent=e=>{for(const f of L[e.type]||[]){if(e.stopped)break;f(e);}};sb.window=sb;vm.runInNewContext(M.MU_BOUNCE_BOOT,sb);return {L,sb};};
 const SAFARI='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
 const {L,sb}=mk(SAFARI);let runs=0;sb.addEventListener('pagehide',()=>runs++);
 const real=()=>{const e={type:'pagehide',isTrusted:true,stopped:false,stopImmediatePropagation(){this.stopped=true;}};sb.dispatchEvent(e);};
 sb.dispatchEvent({type:'beforeunload',defaultPrevented:false});assert.equal(runs,1,'synthetic pagehide ran the listeners');
 sb.dispatchEvent({type:'beforeunload',defaultPrevented:false});assert.equal(runs,1,'once');real();assert.equal(runs,1,'the real pagehide after it is swallowed');
 sb.dispatchEvent({type:'pageshow'});real();assert.equal(runs,2,'after a restore a plain pagehide runs');
 sb.dispatchEvent({type:'beforeunload',defaultPrevented:true});assert.equal(runs,2,'a cancelled leave runs nothing');
 assert.equal(mk('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36').L.beforeunload,undefined,'Chrome: none');
 assert.equal(mk(SAFARI,'').L.beforeunload,undefined,'no switch: none');assert(mk(SAFARI,'?mu_coop=1&mu_bounce=0').L.beforeunload,'mu_bounce=0 keeps the pagehide fix');
 assert(mk('Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1').L.beforeunload,'Chrome on iOS is WebKit: on');
});
ok('the flip (NEXT_PUBLIC_MU_COOP_ALL=1, from next.config COOP_PLAY_FOR_EVERYONE): bounce + pagehide fix without the query; links unchanged',()=>{
 process.env.NEXT_PUBLIC_MU_COOP_ALL='1';let A;try{A=load('lib/muCoop.ts');}finally{delete process.env.NEXT_PUBLIC_MU_COOP_ALL;}
 assert.equal(A.MU_COOP_ALL,true);withSearch('',()=>{assert.equal(A.muCoopOn(),true);assert.equal(A.keepMuCoop('/play?from=arcade'),'/play?from=arcade');});
 const m=new Map([['fi2-playing-v1','{}']]);let got=null;vm.runInNewContext(A.MU_BOUNCE_BOOT,{location:{search:'',hash:'',replace:u=>{got=u;}},navigator:{userAgent:'x'},performance:{getEntriesByType:()=>[{type:'reload'}]},sessionStorage:{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v)},Date});
 assert.equal(got,'/mu-r.html');assert.match(r('next.config.mjs'),/NEXT_PUBLIC_MU_COOP_ALL: COOP_PLAY_FOR_EVERYONE && process\.env\.MEM_UNLOAD_COOP !== '0' \? '1' : ''/);
 assert.equal(M.MU_COOP_ALL,false,'default build: dark');
});
console.log(`mu-coop: ${n} passed`);
