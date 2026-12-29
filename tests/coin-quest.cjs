const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..');
function environment(initial={},browser=true){
 const data=new Map(Object.entries(initial)),events=new Map(),cache=new Map();let blocked=false;
 const context=vm.createContext({console,Set,Map,localStorage:{getItem:key=>{if(blocked)throw Error('storage blocked');return data.get(key)??null},setItem:(key,value)=>{if(blocked)throw Error('storage blocked');data.set(key,value)}}});
 const window={addEventListener:(name,fn)=>events.set(name,fn),removeEventListener:(name,fn)=>{if(events.get(name)===fn)events.delete(name)}};
 if(browser)context.window=window;
 function load(name){const file=path.resolve(base,name);if(cache.has(file))return cache.get(file);const mod={exports:{}};const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const wrapper=vm.runInContext('(function(exports,module,require){'+code+'\n})',context);wrapper(mod.exports,mod,id=>id==='react'?{useSyncExternalStore:(_s,get,server)=>context.window?get():server()}:id==='three'?require('three'):load(path.resolve(path.dirname(file),id+'.ts')));cache.set(file,mod.exports);return mod.exports;}
 return {load,data,events,hydrate:()=>{context.window=window},block:()=>{blocked=true},storage:key=>events.get('storage')?.({key})};
}
const e=environment(),q=e.load('lib/town/coinQuest.ts'),{COIN_QUEST,COIN_STORAGE_KEY,COIN_REWARD_ID,emptyCoinProgress,sanitizeCoinProgress,applyCoinEvent,coinRewardEarned}=q;
assert.equal(new Set(COIN_QUEST.map(c=>c.teaching)).size,COIN_QUEST.length,'Every found ball teaches a different idea');
const ids=COIN_QUEST.map(c=>c.id),hidden=COIN_QUEST.find(c=>c.kind==='hidden').id,parcel=COIN_QUEST.find(c=>c.kind==='kick').id;
assert.equal(ids.length,129);assert.equal(new Set(ids).size,129);assert(COIN_QUEST.every(c=>Number.isFinite(c.x+c.y+c.z)&&c.clue&&c.detail&&c.teaching));
for(const raw of [null,undefined,false,1,'oops'])assert.equal(sanitizeCoinProgress(raw).collected.length,0);
const dirty=sanitizeCoinProgress({revealed:[parcel,parcel,'fake',4],collected:[hidden,hidden,'fake',null],hint:'fake',celebrated:true});
assert.equal(dirty.collected.length,1);assert(dirty.revealed.includes(hidden));assert.equal(dirty.revealed.length,2);assert.equal(dirty.hint,null);assert.equal(dirty.celebrated,false);
const oldTen=sanitizeCoinProgress({revealed:ids.slice(0,10),collected:ids.slice(0,10),hint:null,celebrated:true});assert.equal(oldTen.collected.length,10,'previous ten collectibles persist');assert(!coinRewardEarned(oldTen),'new goal requires fifty');assert(!oldTen.celebrated);
const nineteen=sanitizeCoinProgress({version:10,collected:ids.slice(0,-1)});assert.equal(nineteen.collected.length,128);assert(!coinRewardEarned(nineteen));
let s=emptyCoinProgress();assert.equal(applyCoinEvent(s,'fake','collect'),s);assert.equal(applyCoinEvent(s,parcel,'collect'),s,'cannot collect closed parcel');
s=applyCoinEvent({...s,hint:hidden},hidden,'collect');assert(s.collected.includes(hidden));assert.equal(s.hint,null);assert.equal(applyCoinEvent(s,hidden,'collect'),s,'duplicate pickup no-op');
s=applyCoinEvent(s,parcel,'reveal');assert.equal(applyCoinEvent(s,parcel,'reveal'),s);assert(!s.collected.includes(parcel));s=applyCoinEvent(s,parcel,'collect');assert(s.collected.includes(parcel));
for(const id of ids){if(s.collected.includes(id))continue;s=applyCoinEvent(s,id,'reveal');if(s.collected.length<COIN_QUEST.length-1)assert(!coinRewardEarned(s));s=applyCoinEvent(s,id,'collect');}
assert(coinRewardEarned(s));assert.equal(s.collected.length,COIN_QUEST.length);
const p=e.load('lib/town/coinProgress.ts');assert(!p.recordCoin(parcel,'collect'));assert(p.recordCoin(hidden,'collect'));assert(!p.recordCoin(hidden,'collect'));assert.equal(JSON.parse(e.data.get(COIN_STORAGE_KEY)).collected.length,1);
p.setCoinHint(parcel);assert.equal(p.readCoinProgress().hint,parcel);p.recordCoin(parcel,'reveal');assert.equal(p.readCoinProgress().collected.length,1);
const reload=environment(Object.fromEntries(e.data)),rp=reload.load('lib/town/coinProgress.ts');assert.equal(rp.readCoinProgress().hint,parcel);assert(rp.readCoinProgress().revealed.includes(parcel));assert(rp.recordCoin(parcel,'collect'));assert.equal(rp.readCoinProgress().hint,null);
let notices=0;const unsubscribe=p.subscribeCoins(()=>notices++);e.data.set(COIN_STORAGE_KEY,reload.data.get(COIN_STORAGE_KEY));e.storage(COIN_STORAGE_KEY);assert.equal(p.readCoinProgress().collected.length,2);assert.equal(notices,1);
// A write merges another tab's saved facts even before its storage event arrives.
const third=ids.find(id=>id!==hidden&&id!==parcel);e.data.set(COIN_STORAGE_KEY,JSON.stringify({revealed:[hidden,parcel,third],collected:[hidden,parcel,third],hint:null,celebrated:false}));p.setCoinHint(ids[4]);assert(p.readCoinProgress().collected.includes(third));p.dismissCoinCelebration();assert(!p.readCoinProgress().celebrated);
for(const id of ids){p.recordCoin(id,'reveal');p.recordCoin(id,'collect');}p.dismissCoinCelebration();assert(p.readCoinProgress().celebrated);assert(coinRewardEarned(p.readCoinProgress()));unsubscribe();assert(!e.events.has('storage'));
// SSR reads must not mark storage loaded before browser hydration.
const ssr=environment({[COIN_STORAGE_KEY]:JSON.stringify(s)},false),sp=ssr.load('lib/town/coinProgress.ts'),custom=ssr.load('lib/town/customization.ts');assert.equal(sp.readCoinProgress().collected.length,0);assert.equal(custom.sanitizeCustomization({costume:COIN_REWARD_ID}).costume,'none');ssr.hydrate();assert.equal(sp.readCoinProgress().collected.length,COIN_QUEST.length);assert.equal(custom.sanitizeCustomization({costume:COIN_REWARD_ID}).costume,COIN_REWARD_ID);
const broken=environment({[COIN_STORAGE_KEY]:'not JSON'}),bp=broken.load('lib/town/coinProgress.ts');assert.equal(bp.readCoinProgress().collected.length,0);broken.block();assert(bp.recordCoin(hidden,'collect'));assert(bp.readCoinProgress().collected.includes(hidden),'private browsing retains session progress');
console.log('PASS coin quest: 129 locations, sanitization, reveal/collect gating, duplicates, hints, persistence, cross-tab merge, completion, SSR hydration, blocked storage');

// Expanding the hunt never takes an already-earned costume away.
const legacy40={revealed:ids.slice(0,40),collected:ids.slice(0,40),hint:null,celebrated:true};
const migrated=sanitizeCoinProgress(legacy40);assert.equal(migrated.version,10);assert(migrated.rewardUnlocked);assert(coinRewardEarned(migrated));assert.equal(migrated.collected.length,40);assert(!migrated.celebrated,'new fifty-ball finale remains available');
assert(!coinRewardEarned(sanitizeCoinProgress({...legacy40,collected:ids.slice(0,39)})),'incomplete old save does not unlock');
assert(!coinRewardEarned(sanitizeCoinProgress({...legacy40,version:2,rewardUnlocked:false})),'new players need all fifty');
const legacyEnv=environment({[COIN_STORAGE_KEY]:JSON.stringify(legacy40)}),legacyProgress=legacyEnv.load('lib/town/coinProgress.ts');assert(coinRewardEarned(legacyProgress.readCoinProgress()));legacyProgress.setCoinHint(ids[40]);const persisted=JSON.parse(legacyEnv.data.get(COIN_STORAGE_KEY));assert.equal(persisted.version,10);assert(persisted.rewardUnlocked);assert(coinRewardEarned(sanitizeCoinProgress(persisted)));
console.log('PASS fifty-ball migration: completed original40 keeps reward, partial40 does not, new saves require50');

assert(!q.allCostumesEarned({...emptyCoinProgress(),collected:ids.slice(0,49)}));assert(q.allCostumesEarned({...emptyCoinProgress(),collected:ids}));assert(!q.allCostumesEarned({...emptyCoinProgress(),collected:ids.slice(0,40),rewardUnlocked:true}),'Legacy fox reward does not skip the new all-costume goal');console.log('PASS all costumes unlock at 50; legacy fox remains separate');

const oldFull=sanitizeCoinProgress({version:2,collected:ids.slice(0,50)});assert(q.allCostumesEarned(oldFull),"previous completed fifty-ball saves keep costumes");assert(!q.allCostumesEarned(sanitizeCoinProgress({version:3,collected:ids.slice(0,50)})),"new saves need fifty-five");
// Three costumes unlock every 10 balls (user, Sep 25 2026), in one fixed order with the Matchday Fox last; nothing ever re-locks.
{const {COSTUME_UNLOCK_ORDER,costumeUnlockBalls,costumeEarned,nextCostumeMilestone,costumesAtMilestone,BALLS_PER_COSTUME_MILESTONE,COSTUMES_PER_MILESTONE}=q;
 const src=require('fs').readFileSync('lib/town/costumes.ts','utf8'),clubIds=[...src.matchAll(/^\s*id:'([^']+)',club:/gm)].map(m=>m[1]);
 assert.equal(COSTUME_UNLOCK_ORDER.length,clubIds.length+1,'every club costume plus the fox');assert.equal(new Set(COSTUME_UNLOCK_ORDER).size,COSTUME_UNLOCK_ORDER.length,'no duplicates');
 assert.deepEqual([...COSTUME_UNLOCK_ORDER].filter(id=>id!==COIN_REWARD_ID).sort(),[...clubIds].sort(),'the order lists exactly the club costumes');
 assert.equal(COSTUME_UNLOCK_ORDER[COSTUME_UNLOCK_ORDER.length-1],COIN_REWARD_ID,'the fox is last');
 assert.equal(BALLS_PER_COSTUME_MILESTONE,10);assert.equal(COSTUMES_PER_MILESTONE,3);assert.equal(COIN_QUEST.length,129);
 // Sep 29 2026, 100 balls; Oct 15 2026, 115; Oct 25 2026, 116 (the East Jetty ball); Nov 13 2026, 128 (the stadium's twelve), then 129 (the big screen's west post): club costumes keep their 10…80 milestones (nothing re-locks); the fox moves to every ball, 115; 90–110 unlock nothing.
 for(let m=10;m<=70;m+=10)assert.equal(costumesAtMilestone(m),3,`${m} balls unlock exactly three`);
 assert.equal(costumesAtMilestone(80),2);assert.equal(costumesAtMilestone(90),0);assert.equal(costumesAtMilestone(100),0);assert.equal(costumesAtMilestone(115),0);assert.equal(costumesAtMilestone(116),0);assert.equal(costumesAtMilestone(128),0);assert.equal(costumesAtMilestone(129),1);
 assert.equal(q.costumeMilestones().join(),'10,20,30,40,50,60,70,80,129');assert.equal(q.costumeMilestoneReached(95),80);assert.equal(q.costumeMilestoneReached(129),129);assert.equal(q.costumeMilestoneReached(9),0);
 assert.equal(COSTUME_UNLOCK_ORDER.map(costumeUnlockBalls).join(),[10,10,10,20,20,20,30,30,30,40,40,40,50,50,50,60,60,60,70,70,70,80,80,129].join(),'stable order');
 const at=n=>({...emptyCoinProgress(),collected:ids.slice(0,n)}),count=n=>COSTUME_UNLOCK_ORDER.filter(id=>costumeEarned(at(n),id)).length;
 assert.equal(count(0),0);assert.equal(count(9),0);assert.equal(count(10),3);assert.equal(count(29),6);assert.equal(count(30),9);assert.equal(count(79),21);assert.equal(count(80),23);assert.equal(count(128),23);assert.equal(count(129),24);
 assert.equal(nextCostumeMilestone(17),20);assert.equal(nextCostumeMilestone(79),80);assert.equal(nextCostumeMilestone(80),129);assert.equal(nextCostumeMilestone(90),129);assert.equal(nextCostumeMilestone(129),null);
 assert(!costumeEarned(at(128),COIN_REWARD_ID)&&costumeEarned(at(129),COIN_REWARD_ID),'the fox needs every ball');
 // Oct 25 2026: a pre-version-7 save that found all 115 keeps the fox and every costume; its finale waits for the 116-ball one.
 {const old115=sanitizeCoinProgress({version:6,collected:q.PRE_JETTY_IDS,celebrated:true});assert.equal(q.PRE_JETTY_IDS.length,115);assert(coinRewardEarned(old115)&&COSTUME_UNLOCK_ORDER.every(id=>costumeEarned(old115,id)),'115-ball saves keep every costume');assert(!old115.celebrated,'the new 116-ball finale stays unseen');
  assert(!coinRewardEarned(sanitizeCoinProgress({version:7,collected:q.PRE_JETTY_IDS})),'version 7 saves need all 116');
  // Nov 13 2026: a pre-version-9 save that found all 116 keeps the fox and every costume; its finale waits for the 128-ball one.
  const old116=sanitizeCoinProgress({version:8,collected:q.PRE_STADIUM_IDS,celebrated:true,pendingLesson:null});assert.equal(q.PRE_STADIUM_IDS.length,116);assert(coinRewardEarned(old116)&&COSTUME_UNLOCK_ORDER.every(id=>costumeEarned(old116,id)),'116-ball saves keep every costume');assert(!old116.celebrated,'the new 128-ball finale stays unseen');
  assert(!coinRewardEarned(sanitizeCoinProgress({version:9,collected:q.PRE_STADIUM_IDS})),'version 9 saves need all 128');
  // Nov 13 2026: a pre-version-10 save that found all 128 keeps the fox and every costume; its finale waits for the 129-ball one.
  const old128=sanitizeCoinProgress({version:9,collected:q.PRE_SCREEN_WEST_IDS,celebrated:true,pendingLesson:null});assert.equal(q.PRE_SCREEN_WEST_IDS.length,128);assert(coinRewardEarned(old128)&&COSTUME_UNLOCK_ORDER.every(id=>costumeEarned(old128,id)),'128-ball saves keep every costume');assert(!old128.celebrated,'the new 129-ball finale is still ahead');assert.equal(old128.version,10);
  assert(!coinRewardEarned(sanitizeCoinProgress({version:10,collected:q.PRE_SCREEN_WEST_IDS})),'new saves need all 129');}
 // Players who found all 80 before Coral Cay keep the fox and every costume (tests/coral-cay-balls.cjs has the full migration).
 {const old80=sanitizeCoinProgress({version:4,collected:q.PRE_CORAL_CAY_IDS});assert(COSTUME_UNLOCK_ORDER.every(id=>costumeEarned(old80,id)),'80-ball saves keep every costume');}
 // Migration: old saves keep what the all-balls rule gave them, and a save with N balls gets every group up to N at once.
 const oldAll=sanitizeCoinProgress({version:3,collected:ids.slice(0,55)});assert(COSTUME_UNLOCK_ORDER.every(id=>costumeEarned(oldAll,id)),'finished 55-ball saves keep every costume');
 assert.equal(COSTUME_UNLOCK_ORDER.filter(id=>costumeEarned(sanitizeCoinProgress({version:4,collected:ids.slice(0,43)}),id)).length,12,'43 balls: four groups at once');
 const store=require('fs').readFileSync('components/VendingMachine.tsx','utf8');const cq=require('fs').readFileSync('lib/town/coinQuest.ts','utf8');assert(!/\b55\b/.test(store)&&/costumeUnlockHint/.test(store)&&/COIN_QUEST\.length|costumeUnlockBalls/.test(cq.slice(cq.indexOf('export function costumeUnlockHint'))),'the vending machine (the Store is retired) takes ball counts from the coin-quest constants (via costumeUnlockHint)');
 console.log('PASS costumes: 3 per 10 balls in a fixed order, fox last, no re-locking, vending total from the constant');}
