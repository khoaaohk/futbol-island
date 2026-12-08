// Walking start (walk-start job, Dec 7 2026; lib/town/walkStart.ts, _recovery-nov20/WALK-START-DEC7.md): a device's first-ever session
// starts on the ground in walk mode at the square spawn; returning players keep the jetpack arrival; &walkstart=0 / =1 switch it.
// Pure + static source checks: node tests/walk-start.cjs
const fs=require('fs'),path=require('path'),ts=require('typescript'),assert=require('node:assert/strict');const cache=new Map();
const resolveTs=(dir,r)=>{for(const e of ['.ts','.tsx','/index.ts']){const f=path.resolve(dir,r+e);if(fs.existsSync(f))return f;}return path.resolve(dir,r);};
function loadTs(file){file=path.resolve(file);if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 new Function('exports','module','require',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText)(m.exports,m,r=>r.startsWith('@/')?loadTs(resolveTs(process.cwd(),r.slice(2))):r.startsWith('.')?loadTs(resolveTs(path.dirname(file),r)):require(r));
 cache.set(file,m.exports);return m.exports;}
const W=loadTs('lib/town/walkStart.ts'),S=loadTs('lib/saves/snapshot.ts');
const store=o=>k=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:null;
const progressOf=o=>()=>S.hasProgress(new Proxy({},{get:(_,k)=>typeof k==='string'?store(o)(k):null}));
const first=o=>W.isFirstEverSession(store(o),progressOf(o));
// 1. new vs returning
assert.equal(first({}),true,'empty device = first-ever');
assert.equal(first({'fi2-welcome-v1':'completed'}),false,'welcome finished = returning');
assert.equal(first({'fi2-welcome-v1':'dismissed'}),false,'welcome skipped = returning');
assert.equal(first({'futbol-island-quiz-progress-v1':JSON.stringify(['a'])}),false,'quiz progress without a welcome record = returning');
assert.equal(first({'fi2-fishbook-v1':JSON.stringify({species:{sardine:1}})}),false,'a fish caught = returning');
assert.equal(first({'futbol-island-customization-v1':'{}','fi2-sound-muted':'true'}),true,'a chosen look / settings are not progress');
assert.equal(W.isFirstEverSession(()=>{throw new Error('blocked');},()=>false),true,'blocked storage = first-ever (the welcome opens too)');
assert.equal(W.isFirstEverSession(()=>null,()=>{throw new Error('x');}),true,'a throwing progress read = first-ever');
// 2. the switch
assert.equal(W.walkStartParam(''),null);assert.equal(W.walkStartParam('?walkstart=0'),0);assert.equal(W.walkStartParam('?a=1&walkstart=1&b=2'),1);
assert.equal(W.walkStartParam('?walkstart=2'),null,'only 0 / 1');
const dec=(search,returning,fe)=>W.shouldWalkStart({search,returning,firstEver:()=>fe});
assert.equal(dec('',false,true),true,'default: first-ever walks');
assert.equal(dec('',false,false),false,'default: returning flies (today)');
assert.equal(dec('?walkstart=0',false,true),false,'walkstart=0 restores the jetpack start');
assert.equal(dec('?walkstart=1',false,false),true,'walkstart=1 forces the walk start');
assert.equal(dec('?walkstart=1',true,true),false,'an Arcade / room return keeps its own start at the door');
// 3. the spot + facing: the square spawn, facing between Elena (89,-39) and the Arcade door (103,-48) (north-west-ish)
assert.deepEqual({...W.WALK_START},{x:103,z:-20});
const fx=Math.sin(W.WALK_START_YAW),fz=Math.cos(W.WALK_START_YAW);assert.ok(fz<-.9&&fx<0,'faces north, a little west');
// 4. Town wiring (static): the start mode, the facing and the flight height all follow the decision; the jetpack is never locked
const town=fs.readFileSync('components/Town.tsx','utf8');
assert.match(town,/useState<TravelMode>\(returningFromArcade\|\|walkStart\?'walk':'jetpack'\)/);
assert.match(town,/rideRef=useRef<TravelMode>\(returningFromArcade\|\|walkStart\?'walk':'jetpack'\)/);
assert.equal((town.match(/walkStart\?WALK_START_YAW:Math\.atan2\(16,33\)/g)||[]).length,2,'player facing + arrival facing');
assert.match(town,/returningFromArcade\|\|\(walkStart&&!lastSpotJet\)\?fieldSurfaceHeight\(location\.x,location\.z\):INITIAL_FLIGHT_HEIGHT/);
assert.doesNotMatch(town,/walkStart[^;]{0,80}(jetpackLock|lockJetpack|fuelOk\s*=\s*false)/,'no jetpack lock (owner ruling: flying stays free)');
// rc-26: hasProgress lives in its own small module (first-frame JS); its wallet key must stay snapshot.ts's WALLET_KEY_NAME
assert.match(town,/import \{hasProgress\} from '@\/lib\/saves\/hasProgress';/);
assert.ok(fs.readFileSync('lib/saves/hasProgress.ts','utf8').includes("json('"+S.WALLET_KEY_NAME+"')"),'hasProgress reads the wallet key '+S.WALLET_KEY_NAME);
assert.equal(first({[S.WALLET_KEY_NAME]:JSON.stringify({runs:{'quiz-1':1}})}),false,'a wallet run receipt is progress');
console.log('walk-start: ok');
