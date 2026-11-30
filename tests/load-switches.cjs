// Load-crash kill switches (lib/loadSwitches.ts, audit/LOADCRASH-NOV30.md). Run: node tests/load-switches.cjs
// Defaults are the current behaviour; each switch turns only its own system off; ?bare=1 turns all four off; the ES5 boot test
// agrees with the TS reader; the wiring is present in each owner file; RESUME_BOOT does not replace with resume=0 / bare=1.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'..'),req=require('node:module').createRequire(base+'/package.json'),ts=req('typescript');
const load=f=>{const m={exports:{}};const code=ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('exports','module','require',code)(m.exports,m,id=>id==='./loadSwitches'||id==='../loadSwitches'?load('lib/loadSwitches.ts'):req(id));return m.exports;};
const S=load('lib/loadSwitches.ts');let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok   '+name);};
const names=['mp','marks','resume','warm'];
ok('defaults: nothing off (no window, empty, unrelated keys, other values)',()=>{for(const k of names){assert.equal(S.loadSwitchOff(k),false);
 for(const q of ['','?look=classic','?mp=1&marks=00&resume=false&warm=no&bare=0',`?${k}=`])assert.equal(S.loadSwitchOff(k,q),false,k+' '+q);}});
ok('each switch is its own',()=>{for(const k of names)for(const j of names)assert.equal(S.loadSwitchOff(j,`?look=classic&${k}=0`),j===k);});
ok('bare=1 turns all four off',()=>{for(const k of names)assert.equal(S.loadSwitchOff(k,'?bare=1&look=classic'),true);});
ok('ES5 boot test agrees',()=>{const re=eval(S.RESUME_OFF_ES5.replace('.test(location.search)',''));
 for(const q of ['','?resume=0','?a=1&resume=0','?resume=00','?bare=1','?bare=10','?xresume=0','?resume=0&x=1'])assert.equal(re.test(q),S.loadSwitchOff('resume',q),q);});
ok('wiring present',()=>{const r=f=>fs.readFileSync(path.join(base,f),'utf8');
 assert.match(r('lib/multiplayer/config.ts'),/NEXT_PUBLIC_MULTIPLAYER === '1' && !loadSwitchOff\('mp'\)/);
 assert.match(r('lib/multiplayer/publicFlag.ts'),/!loadSwitchOff\('mp'\)/);
 assert.match(r('lib/graphics/geometryCopies.ts'),/if\(installed\|\|loadSwitchOff\('marks'\)\)return;/);
 assert.match(r('components/root/islandPreload.ts'),/if\(loadSwitchOff\('warm'\)\)return;/);});
ok('RESUME_BOOT: a died-and-stable marker resumes, but not with resume=0 / bare=1',()=>{
 const P=load('lib/playSession.ts');
 for(const [search,want] of [['',true],['?look=classic',true],['?resume=0',false],['?look=classic&bare=1',false]]){
  const st=new Map([[P.PLAY_MARK_KEY,JSON.stringify({v:1,at:Date.now()-5000,ok:1})]]);let replaced=null;
  const S2={getItem:k=>st.get(k)??null,setItem:(k,v)=>st.set(k,String(v)),removeItem:k=>st.delete(k)};
  const ctx={sessionStorage:S2,localStorage:S2,location:{search,hash:'',replace:u=>{replaced=u;}},performance:{getEntriesByType:()=>[{type:'reload'}]},window:{},JSON,Date,Number,String};
  ctx.window=ctx;vm.runInNewContext(P.RESUME_BOOT,ctx);assert.equal(!!replaced,want,search);}});
console.log(n+' passed');
