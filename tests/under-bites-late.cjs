// The pieces of the sea always go in (Dec 27 2026): they lay in a list that nobody asked for any more when the last beat before had been a late one, and Dive waited for good on a slow phone.
// Every order of events, with the real queue and the real lines of the hook. From the Deep Lab's tests (branch station-lab).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),vm=require('node:vm');
const ROOT=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const loader=(globals,stubs={})=>{const box=vm.createContext({console,Math,...globals}),cache=new Map(),load=rel=>{const base=path.join(ROOT,rel),file=[base,base+'.ts'].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 vm.runInContext(`(function(exports,module,require){${js}\n})`,box,{filename:file})(m.exports,m,id=>{const k=Object.keys(stubs).find(k=>id.endsWith(k));return k?stubs[k]:load(path.relative(ROOT,path.resolve(path.dirname(file),id)));});return m.exports;};return load;};
let n=0;const ok=async(name,f)=>{await f();n++;if(process.argv.includes('-v'))console.log('ok',name);};
const rnd=s=>()=>{s=s*1664525+1013904223>>>0;return s/4294967296;};
(async()=>{
// ---- 1. The queue in the island's pictures: the lines of isleRoom.ts themselves
const src=read('lib/under/isleRoom.ts'),cut=(a,b)=>{const i=src.indexOf(a);assert(i>=0,'not found: '+a);const j=src.indexOf(b,i);assert(j>i,'not found: '+b);return src.slice(i,j+b.length);};
const num=k=>+new RegExp('\\b'+k+'=(\\d+)').exec(src)[1],{createBites}=loader({performance:{now:()=>0},queueMicrotask})('lib/under/bites.ts');
const spareSrc=cut('spare=()=>{',"Math.min(HURRY,left)));}"),hookSrc=cut('const behind=beat>LATE','requestAnimationFrame(spare);');
/** One phone: a picture of the island every `every` beats that costs `pic` ms, `rest` ms of other things in the beats, pieces that come at `at` (ms). Gives the time until the last one was in (ms), or Infinity. */
const phone=({pic,rest,every,at,old=false,noise=0,seed=1})=>{const R=rnd(seed),jobs=[],micro=[];let t=0,tl=0,rafs=[],done=0,last=0,ready=0;const want=at.length*7;
 const one=()=>{const j=jobs.shift();if(!j)return false;t+=j;done++;ready=t;return true;};
 const work=createBites({alive:()=>true,beat:()=>tl,now:()=>t,soon:f=>micro.push(f)});if(old)work.also(one);else work.also(one,()=>jobs.length>0);
 const run=new Function('work','clock','LATE','BUDGET','HURRY','GENTLE','requestAnimationFrame',`const performance={now:()=>clock.now},document={timeline:clock},stats={born:0},phase='ready',waiting=false;let at=0,pace=33,tight=false,skips=0;const ${spareSrc};return beat=>{const now=clock.now;${hookSrc}};`)(work,{get now(){return t;},get currentTime(){return tl;}},num('LATE'),num('BUDGET'),num('HURRY'),num('GENTLE'),f=>rafs.push(f));
 const flush=()=>{while(micro.length)micro.shift()();};
 for(let b=1;b<4000&&done<want;b++){if(t>b*16.667)continue;tl=b*16.667;t=tl;const mine=rafs;rafs=[];while(at.length&&at[0]<=t){at.shift();for(const c of [2,2,2,1.5,1.5,3,4])jobs.push(c);}
  t+=rest*(1+noise*(R()-.5));if(b%every===0){const beat=last?tl-last:0;last=tl;run(beat);flush();t+=pic*(1+noise*(R()-.5));}for(const f of mine){f();flush();}}
 return done<want?Infinity:ready;};
await ok('whatever comes, and however late the beats are: the pieces go in',()=>{let locked=0,all=0;for(const every of [1,2])for(const pic of [3,8,14,22,30,48])for(const rest of [0,2,4,7,11,15])for(let s=1;s<=6;s++){const R=rnd(s*77+pic),at=[0,1,2,3].map(()=>300+R()*14000).sort((a,b)=>a-b),end=at[3],o={pic,rest,every,noise:s%2?.8:0,seed:s};all++;
   const t=phone({...o,at:[...at]});assert(t<end+4000,`picture ${pic} ms, the rest ${rest} ms, every ${every}: the last piece came at ${end.toFixed(0)} ms and was in at ${t.toFixed(0)}`);if(phone({...o,at:[...at],old:true})===Infinity)locked++;}
 assert(locked>all*.1,`the old rule stood still in ${locked} of ${all}: this test sees what it is for`);if(process.argv.includes('-v'))console.log(`   the old rule stood still in ${locked} of ${all}`);});
await ok('the sea tells the queue when a piece waits',()=>{assert(/isle\.also\(one,\(\)=>jobs\.length>0\)/.test(read('lib/under/underWorld.ts')));});
console.log('PASS under-bites-late: '+n+' checks');
})().catch(e=>{console.error(e);process.exit(1);});
