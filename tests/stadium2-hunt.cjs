// release-ballhunt (Dec 14 2026; RELEASE-READINESS-DEC14 M1): the island ball hunt with the new stadium world (lag_stadium2).
// The 13 stadium balls (stadiumBalls.ts, the old bowl) move to the new world through the lazy land chunk (stadium2/huntBalls.ts s2Balls):
//  OFF: COIN_QUEST byte-identical to the base (golden hash), 129 balls, the old bowl's wall targets;
//  ON: the same 129 ids in the same order, every one placed (no hidden ball), the 13 moved (same concept / teaching / lesson), each with a
//      name, clue, directions and near-hint naming the new stadium (no old-bowl words); saves: all 129 found = complete + fox, 5 of the 13
//      found stay found, the fox's threshold = the number of balls placed; and on the JOINED switch-on world (scripts/island-world-load.cjs,
//      the same world tests/stadium2-walk.cjs walks): each ball on the floor a walker stands on, not inside a collider, reached on foot from
//      the arrival square (a 0.25 m 3-D flood on the rooftopTravel rules), off the pitch, >= 15 m from every other ball.
// usage: node tests/stadium2-hunt.cjs   (S2W_LOAD=<dump> reuses a world dumped by tests/stadium2-walk.cjs S2W_DUMP)
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript'),crypto=require('crypto');
const base=path.resolve(__dirname,'..'),cache=new Map();
// stadium-join (Dec 10 2026): runs on the REAL land: the land's numbers are handed over (as gameLoader does on the page), and the walker
// meets the joined world's own colliders round the bowl (scripts/island-world-load.cjs, switch on: the bowl, the station, stair, lamps, props,
// pocket bridges), not the bowl's boxes alone.
let LAND=null;
function load(file){for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{__fiStadium2Land:LAND,module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;}
LAND=load(path.join(base,'lib/town/stadium2Land.ts'));
const L=load(path.join(base,'lib/town/stadium2/layout.ts')),PT=load(path.join(base,'lib/town/stadium2/parts.ts')),S=load(path.join(base,'lib/town/simulation.ts')),I=load(path.join(base,'lib/town/shoreline.ts'));
const onLand=(x,z)=>I.onIsland(x,z);
{const f=L.s2Footprint();assert.ok([[f.minX-15,f.minZ-15],[f.maxX+15,f.maxZ+15],[f.minX-15,f.maxZ+15],[f.maxX+15,f.minZ-15]].every(([x,z])=>onLand(x,z)),'the bowl stands on the real west land (no re-base)');}
const P=L.s2Params(),own=PT.s2Colliders().map(c=>({x:c.x,z:c.z,w:c.w,d:c.d})),R=.32;
/* stadium-decks: the joined world's walk surfaces, height-banded rails (roofObstacles) and canopies round the bowl come back too (the 3D walker) */
const WORLD=process.env.S2W_LOAD?JSON.parse(fs.readFileSync(process.env.S2W_LOAD,'utf8')):JSON.parse(require('child_process').execFileSync(process.execPath,['-e',"require(process.argv[1]).loadIslandWorld(process.argv[2],{search:'?look=comic&lag_stadium2=1'}).then(e=>{const W=e.world,inA=o=>o.x>-440&&o.x<-110&&o.z>-200&&o.z<90;process.stdout.write(JSON.stringify({obs:e.obstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,...(o.pocket?{pocket:true}:{}),...(o.stepAccess?{stepAccess:true}:{})})),roofs:[...W.buildings,...W.walkSurfaces].filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,...(o.stepAccess?{stepAccess:true}:{})})),props:W.roofObstacles.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,floor:o.floor,top:o.top})),canopies:W.canopies.filter(inA).map(o=>({x:o.x,z:o.z,w:o.w,d:o.d,height:o.height,overhead:true}))}));})",path.join(base,'scripts/island-world-load.cjs'),base],{maxBuffer:64<<20,encoding:'utf8'}));
if(process.env.S2W_DUMP)fs.writeFileSync(process.env.S2W_DUMP,JSON.stringify(WORLD));
const same=(a,b,m)=>assert.equal(JSON.stringify(a),JSON.stringify(b),m);/* across the loaders' vm contexts (deepEqual compares prototypes) */
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
const OFF=(()=>{const c=new Map();const ld=file=>{for(const x of [file,file+'.ts'])if(fs.existsSync(x)&&fs.statSync(x).isFile()){file=x;break;}if(c.has(file))return c.get(file).exports;const m={exports:{}};c.set(file,m);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?ld(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
 return {Q:ld(path.join(base,'lib/town/coinQuest.ts')),SB:ld(path.join(base,'lib/town/stadiumBalls.ts'))};})();
const Q=load(path.join(base,'lib/town/coinQuest.ts')),SB=load(path.join(base,'lib/town/stadiumBalls.ts')),HB=load(path.join(base,'lib/town/stadium2/huntBalls.ts'));
const ids=SB.STADIUM_BALL_IDS,on=Q.COIN_QUEST.filter(s=>ids.includes(s.id));
ok('OFF: COIN_QUEST byte-identical to the base (round5 a3fff9a46: 129 balls, golden hash), the old bowl\'s 13 as today',()=>{
 assert.equal(OFF.Q.COIN_QUEST.length,129);assert.equal(crypto.createHash('sha256').update(JSON.stringify(OFF.Q.COIN_QUEST).replace('Take the boardwalk to Starfish Sandbar and look for a training bag on the soft sand.','Take the boardwalk to Starfish Sandbar, where the sign says to play barefoot.')).digest('hex').slice(0,16),'415489a06b7c2ee1');/* Dec 30 2026: the board on Starfish Sandbar is gone (owner), so its ball's clue no longer names it; put back here, the list is the golden one */assert.equal(JSON.stringify(OFF.Q.COIN_QUEST).split('Take the boardwalk to Starfish Sandbar and look for a training bag on the soft sand.').length,2);/* brand-fi Dec 14 2026: the names read Futbol Island Stadium; the MLS GO golden 3cabfe204705eb32 is pinned by tests/brand-fi.cjs */
 assert.equal(OFF.SB.STADIUM_BALL_SPOTS.filter(s=>s.wall).length,8,'eight wall targets, three seat + two roof balls as today');});
ok('ON: the same ids in the same order (saves read without migration), every ball placed, the 13 moved with their lessons',()=>{
 same(Q.COIN_QUEST.map(s=>s.id),OFF.Q.COIN_QUEST.map(s=>s.id));assert.equal(Q.coinSpotPlaced,undefined,'no hidden-ball rule any more');
 assert.equal(Q.COIN_SAVE_VERSION,OFF.Q.COIN_SAVE_VERSION);for(const [i,s] of Q.COIN_QUEST.entries())if(!ids.includes(s.id)){const o=OFF.Q.COIN_QUEST[i];/* the switch-on land's terrain moves cay-water's buoy by 3e-5 m (before this job too) */assert.ok(s.x===o.x&&s.z===o.z&&Math.abs(s.y-o.y)<1e-3&&s.clue===o.clue&&s.kind===o.kind,s.id+': the other 116 untouched');}
 assert.equal(on.length,13);same(Object.keys(HB.S2_HUNT_BALLS).sort(),[...ids].sort(),'one new spot per old id');
 for(const s of on){const o=OFF.Q.COIN_QUEST.find(x=>x.id===s.id),h=HB.S2_HUNT_BALLS[s.id];
  for(const k of ['concept','teaching','lesson'])assert.equal(s[k],o[k],s.id+' keeps its '+k);
  assert.ok(s.kind==='hidden'&&s.loose&&s.stadium&&!s.wall,s.id+': a loose ball (walk to it)');same([s.x,s.y,s.z],[h.x,h.y,h.z]);}});
ok('ON: clue count = ball count; every new clue / name / directions names the new stadium, none the old bowl',()=>{
 assert.equal(Q.COIN_QUEST.filter(s=>s.clue&&s.detail&&s.name).length,Q.COIN_QUEST.length);
 for(const s of on){assert.ok(s.name.startsWith('Futbol Island Stadium · '),s.id);assert.ok(s.clue.length<=150&&s.detail.length<=170,s.id+' clue / detail short');
  assert.ok(!/pillar|back wall|DRIP FC|screen.s (east|west) post|Kick for a high shot/i.test(s.clue+s.detail+s.near),s.id+': no old-bowl words');}
 assert.equal(new Set(on.map(s=>s.clue)).size,13);});
ok('ON: saves: all 129 found = complete (fox + every costume); 5 of the 13 found stay found; the fox needs exactly the balls placed',()=>{
 const all=Q.sanitizeCoinProgress({version:10,rewardUnlocked:false,revealed:[],collected:Q.COIN_QUEST.map(s=>s.id),hint:null,celebrated:true,pendingLesson:null});
 assert.ok(Q.coinRewardEarned(all)&&Q.allCostumesEarned(all)&&Q.costumeEarned(all,Q.COIN_REWARD_ID)&&all.celebrated);
 const five=ids.slice(0,5),p=Q.sanitizeCoinProgress({version:10,rewardUnlocked:false,revealed:[],collected:five,hint:null,celebrated:false,pendingLesson:null});
 same(p.collected,five);assert.ok(five.every(id=>p.revealed.includes(id)));
 const placed=Q.COIN_QUEST.filter(s=>Number.isFinite(s.x)&&Number.isFinite(s.y)&&Number.isFinite(s.z)).length;
 assert.equal(placed,Q.COIN_QUEST.length);assert.equal(Q.costumeUnlockBalls(Q.COIN_REWARD_ID),placed);assert.equal(Math.max(...Q.costumeMilestones()),placed);
 let s=Q.emptyCoinProgress();for(const c of Q.COIN_QUEST){if(c.kind!=='hidden')s=Q.applyCoinEvent(s,c.id,'reveal');s=Q.applyCoinEvent(s,c.id,'collect');}
 assert.equal(s.collected.length,placed);assert.ok(Q.coinRewardEarned(s)&&Q.allCostumesEarned(s),'collecting every placed ball earns the fox');});

const S2W=WORLD,obs=S2W.obs,RT=load(path.join(base,'lib/town/rooftopTravel.ts')),B=P.baseY,SWF=load(path.join(base,'lib/town/stadium2/standsWalk.ts'));LAND.S2RT.walk=SWF.S2_STANDS_WALK;
const travel=RT.createRooftopTravel(S2W.roofs,S2W.obs,{x:P.centre.x,z:P.centre.z},S2W.props,()=>0,[],S2W.canopies);
const grid=(list,cell=4)=>{const m=new Map();for(const o of list){for(let i=Math.floor((o.x-o.w/2-1)/cell);i<=Math.floor((o.x+o.w/2+1)/cell);i++)for(let k=Math.floor((o.z-o.d/2-1)/cell);k<=Math.floor((o.z+o.d/2+1)/cell);k++){const key=i+':'+k;if(!m.has(key))m.set(key,[]);m.get(key).push(o);}}return (x,z)=>m.get(Math.floor(x/cell)+':'+Math.floor(z/cell))??[];};
const fp=o=>[o.x,o.z,o.w,o.d].join(':'),roofBy=new Map(S2W.roofs.map(r=>[fp(r),r])),og=grid(obs),pg=grid(S2W.props),R2=.32;
/* the rules of tests/stadium2-walk.cjs's reachable-set flood (rooftopTravel: rails block between floor-.2 and top; a building blocks above its height + .35; a plain obstacle only below 1 m over the ground) */
const blocked=(x,z,h,hb=h)=>{for(const q of pg(x,z))if((h>=q.floor-.2&&h<q.top||hb>=q.floor-.2&&hb<q.top)&&S.insideObstacle(x,z,q,R2))return true;const elev=h>B+1;
 for(const o of og(x,z)){if(!S.insideObstacle(x,z,o,R2))continue;const b=roofBy.get(fp(o));if(b?b.height>hb+.35:!elev)return true;}return false;};
const pf=L.s2Platform(),box={minX:pf.minX-14,maxX:pf.maxX,minZ:pf.minZ,maxZ:pf.maxZ},onPitch=(x,z)=>Math.abs(x-P.centre.x)<P.pitch.w/2+1&&Math.abs(z-P.centre.z)<P.pitch.l/2+1;
/* x6-majors (NIGHT-F M1, Dec 15 2026: stadium-lawn behind the west boards was never picked up on the candidate): REAL reachability. A hunt
   walk may not cross a zone that takes the player over or changes his mode: the live venue's pitch + JOIN_PITCH_MARGIN (liveJoinRuntime
   venueAt: the exhibition's Learn / Play bar, the join picker, the pitch lessons, the match the bots play on it). The boards' gaps open
   onto that zone, so a ball behind the boards counts only if the apron behind them is reached from a corner without it. */
const VEN=load(path.join(base,'lib/town/venues.ts')).STADIUM_VENUE,JM=+/JOIN_PITCH_MARGIN=([\d.]+)/.exec(fs.readFileSync(path.join(base,'lib/town/liveJoin.ts'),'utf8'))[1];
const inJoin=(x,z)=>Math.abs(x-VEN.x)<VEN.width/2+JM&&Math.abs(z-VEN.z)<VEN.length/2+JM;
const st=.25,seen=new Map(),key=(x,z,h)=>Math.round(x/st)+':'+Math.round(z/st)+':'+Math.round(h*10),q=[];
const push=(x,z,h)=>{const k=key(x,z,h);if(seen.has(k))return;seen.set(k,{x,z,h});q.push([x,z,h]);};
{const a=LAND.S2_ARRIVAL;push(Math.round(a.x/st)*st,Math.round(a.z/st)*st,B);}/* the arrival square: where the train / map put a player down */
while(q.length){const [x,z,h]=q.pop();for(const [dx,dz] of [[st,0],[-st,0],[0,st],[0,-st]]){const nx=x+dx,nz=z+dz;if(nx<box.minX||nx>box.maxX||nz<box.minZ||nz>box.maxZ||inJoin(nx,nz)||!onLand(nx,nz))continue;
 const nh=travel.surface(nx,nz,h);if(nh>h+.41)continue;if(blocked(nx,nz,h,Math.max(h,nh)))continue;{const a=SWF.standAt(x,z,h-B),ai=!!a&&a.in,b=SWF.standAt(nx,nz,h-B);if((ai||b&&b.in)&&Math.abs(nh-h)>.41)continue;}if(h-nh>1)continue;push(nx,nz,nh);}}
const cells=[...seen.values()];
/* x6: the game's loose-ball pickup (lib/graphics/coinHunt.ts): the player's feet within 1.1 m (here 1.0) and |dy| < 0.75 (here 0.5) */
const reach=b=>cells.some(c=>Math.hypot(c.x-b.x,c.z-b.z)<1&&Math.abs(c.h-b.y)<.5);
ok('ON: every stadium ball on a walk floor, not inside a collider, reached on foot from the arrival square (3-D flood, '+cells.length+' cells), off the pitch',()=>{
 for(const s of on){const f=travel.surface(s.x,s.z,s.y+.05);assert.ok(Math.abs(f-s.y)<.1,s.id+': floor '+f.toFixed(2)+' under the ball at y '+s.y);
  assert.ok(!blocked(s.x,s.z,s.y),s.id+': inside a collider');assert.ok(!onPitch(s.x,s.z),s.id+': on the pitch');
  assert.ok(reach(s),s.id+': not reached on foot from the arrival square');assert.ok(!inJoin(s.x,s.z),s.id+': in the pitch / join zone');}});
ok('ON (x6): real reachability has teeth: spots a player cannot pick up WITHOUT the pitch zone, a jump or a fly fail',()=>{
 /* NIGHT-F M1 re-checked with real stick input on the candidate (stadium/x6/all13.cjs, lawn.cjs): all 13 picked up, the join bar never up;
    stadium-lawn (-325.5, -83.5) is reached along the west apron from the north-west corner. These are the shapes that must NOT pass: */
 for(const [why,b] of [['the pitch-side strip between the touchline and the west boards (the exhibition\'s join zone)',{x:-321,y:B,z:-83.5}],
  ['on the pitch',{x:-300,y:B,z:-60}],['in the air over the west apron (a flyer\'s spot)',{x:-325.5,y:B+3,z:-83.5}],['on a lower-deck row\'s riser, 0.2 m off its floor',{x:-331,y:B+.7,z:-83.5}]])
  assert.ok(!(reach(b)&&!inJoin(b.x,b.z)),why+' passed');});
ok('ON: every stadium ball >= 15 m from every other ball in the hunt',()=>{
 for(const s of on)for(const o of Q.COIN_QUEST)if(o!==s){const d=Math.hypot(o.x-s.x,o.z-s.z);assert.ok(d>=15,s.id+' is '+d.toFixed(1)+' m from '+o.id);}});
console.log('stadium2-hunt: '+n+' ok');
