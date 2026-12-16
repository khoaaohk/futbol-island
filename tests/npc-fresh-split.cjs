// Y1 talk split (Dec 15 2026): the fresh chat book is served as one small file per pool (public/npc-fresh/<ver>/), not inside the talk
// dialog's chunk. Checks: the files + index are up to date with lib/town/npcFresh.ts (same text, byte for byte); every islander the
// game can talk to resolves to the same pool as before (own, else area, else none); the dialog chain never imports the book; the
// loader caches, tolerates 404 / bad JSON / a hung fetch (base content), and retries a miss on the next chat.
const fs=require('fs'),path=require('path'),ts=require('typescript'),assert=require('node:assert/strict'),cp=require('child_process');
const base=path.join(__dirname,'..'),cache=new Map();process.chdir(base);
function load(file,stubs={}){file=path.resolve(file);if(!file.endsWith('.ts')&&fs.existsSync(file+'.ts'))file+='.ts';if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 new Function('exports','module','require','fetch','setTimeout','clearTimeout',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,r=>r.startsWith('.')||r.startsWith('@/')?load(r.startsWith('@/')?path.join(base,r.slice(2)):path.resolve(path.dirname(file),r),stubs):require(r),stubs.fetch,stubs.setTimeout||setTimeout,stubs.clearTimeout||clearTimeout);cache.set(file,m.exports);return m.exports;}

// 1. generated files up to date
cp.execFileSync(process.execPath,['scripts/gen-npc-fresh.cjs','--check'],{stdio:'pipe'});
const {FRESH}=load('lib/town/npcFresh.ts'),IDX=load('lib/town/npcFreshIndex.ts'),dir=path.join('public/npc-fresh',IDX.FRESH_VER);
for(const [id,pool] of Object.entries(FRESH.byNpc))assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,id+'.json'),'utf8')),pool,id);
for(const [a,pool] of Object.entries(FRESH.byArea))assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'area-'+a+'.json'),'utf8')),pool,a);
const sizes=fs.readdirSync(dir).map(f=>fs.statSync(path.join(dir,f)).size);assert(Math.max(...sizes)<12000,'one pool file stays small: '+Math.max(...sizes));

// 2. the dialog chain never imports the book (it would put ~950 KB back into the talk chunk)
const src=f=>fs.readFileSync(f,'utf8');
for(const f of ['components/NpcConversation.tsx','lib/town/npcFreshPicker.ts','lib/town/npcFreshLoad.ts','lib/town/npcOpeners.ts','components/NpcNews.tsx','components/NpcMatchStory.tsx','components/NpcClips.tsx'])
 assert(!/from\s+'(?:\.\/|@\/lib\/town\/)npcFresh(?:\/[^']*)?'/.test(src(f)),f+' imports the fresh book');
assert.match(src('components/NpcConversation.tsx'),/planNpcVisit\(npc,\{book:\{byNpc:fresh\?\{\[npc\.id\]:fresh\}:\{\},byArea:\{\}\}\}\)/,'the plan runs on the loaded pool');
assert.match(src('components/NpcConversation.tsx'),/if\(open&&npc&&ready&&/,'no plan before the pool is in (no stale opener marked seen)');

// 3. same pool as before for every islander the game can open a chat with
const {freshPool}=load('lib/town/npcFreshPicker.ts');
const {NPC_DIALOGUES}=load('lib/town/npcDialogues.ts'),{PRACTICE_NPCS}=load('lib/town/practiceNpcs.ts'),{VOLLEYBALL_NPCS}=load('lib/town/volleyballNpcs.ts');
const ALL=[...NPC_DIALOGUES,...PRACTICE_NPCS,...VOLLEYBALL_NPCS.map((n,i)=>({...n,id:'volleyball-'+i}))];
async function main(){
 let calls=[];const stubs={fetch:url=>{calls.push(url);const f=path.join('public',url.replace(/^\//,''));return Promise.resolve(fs.existsSync(f)?{ok:true,json:()=>Promise.resolve(JSON.parse(fs.readFileSync(f,'utf8')))}:{ok:false,json:()=>Promise.reject(new Error('404'))});}};
 cache.delete(path.resolve('lib/town/npcFreshLoad.ts'));const L=load('lib/town/npcFreshLoad.ts',stubs);
 for(const npc of ALL){const before=freshPool(npc,FRESH),got=await L.loadFresh(npc),after=freshPool(npc,{byNpc:got?{[npc.id]:got}:{},byArea:{}});
  assert.deepEqual(after,before,'same pool for '+npc.id);assert.deepEqual(L.freshNow(npc),npc.fresh||!L.freshFile(npc)?null:got,'cached '+npc.id);}
 const n=calls.length;for(const npc of ALL.slice(0,20))await L.loadFresh(npc);assert.equal(calls.length,n,'each file fetched once per page');
 assert(calls.every(u=>u.startsWith('/npc-fresh/'+IDX.FRESH_VER+'/')),'versioned url');
 // failure modes: 404 / thrown / bad JSON = null (base content) and retried next time; a hung fetch ends at FRESH_LOAD_MS
 cache.delete(path.resolve('lib/town/npcFreshLoad.ts'));let mode='404';const timers=[];
 const L2=load('lib/town/npcFreshLoad.ts',{fetch:()=>mode==='404'?Promise.resolve({ok:false}):mode==='throw'?Promise.reject(new Error('net')):mode==='bad'?Promise.resolve({ok:true,json:()=>Promise.resolve({nope:1})}):mode==='hang'?new Promise(()=>{}):Promise.resolve({ok:true,json:()=>Promise.resolve(FRESH.byNpc.rosa)}),
  setTimeout:(f,ms)=>{timers.push([f,ms]);return timers.length;},clearTimeout:()=>{}});
 const rosa={id:'rosa'};for(mode of ['404','throw','bad']){assert.equal(await L2.loadFresh(rosa),null,mode);assert.equal(L2.freshNow(rosa),undefined,mode+' not cached');}
 mode='hang';const hung=L2.loadFresh(rosa);const t=timers.at(-1);assert.equal(t[1],L2.FRESH_LOAD_MS);t[0]();assert.equal(await hung,null,'hung fetch gives up');
 mode='ok';assert.deepEqual(await L2.loadFresh(rosa),FRESH.byNpc.rosa,'retried after a miss');
 assert.equal(L2.freshFile({id:'x',fresh:{topics:[],challenges:[],openers:[],returning:[]}}),null,'inline pool wins');
 // RC-48: the Talk prompt's islander is warmed before the tap (Town passes nearbyNpc; the closed sheet fetches it)
 const TS=fs.readFileSync('components/Town.tsx','utf8'),NC=fs.readFileSync('components/NpcConversation.tsx','utf8');
 assert(/<NpcConversation npc=\{talkingNpc\} next=\{nearbyNpc\}/.test(TS),'Town passes the prompt islander');
 assert(/useEffect\(\(\)=>\{if\(next\)void loadFresh\(next\);\},\[next\]\)/.test(NC),'sheet prefetches next');
 console.log('npc-fresh-split: ok ('+ALL.length+' islanders, '+sizes.length+' files, max '+Math.max(...sizes)+' B)');}
main().catch(e=>{console.error(e);process.exit(1);});
