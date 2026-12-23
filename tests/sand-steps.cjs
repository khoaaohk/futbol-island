// The sand castle opens in steps (lib/sand/sandSteps.ts, Dec 23 2026): no freeze, the same result as in one go, programs awaited, nothing left behind.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),ts=require('typescript'),R=path.join(__dirname,'..');
const cache={},load=f=>{if(cache[f])return cache[f].exports;const m=cache[f]={exports:{}};new Function('exports','require','module',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:1,target:9,esModuleInterop:true}}).outputText)(m.exports,n=>n.startsWith('.')?load(path.join(path.dirname(f),n)+'.ts'):require(n),m);return m.exports;};
const S=load(R+'/lib/sand/sandSteps.ts'),D=load(R+'/lib/sand/sandDress.ts'),P=load(R+'/lib/sand/sandSpots.ts'),T=require('three');
(async()=>{let clock=0,spent=0,longest=0;const asked=[],used=[];
 const prog=(name,at)=>({isReady:()=>clock>=at,getUniforms(){used.push([name,clock]);clock+=3;},getAttributes(){}}),mats=new Map();
 const ports=(o={})=>({compile:(x)=>{asked.push([x.material.name,clock]);clock+=4;assert.equal(x.children.length,0,'one thing at a time');},carry:m=>{const scene=new T.Scene();for(const q of m)scene.add(new T.Mesh(new T.BufferGeometry(),q));return {scene,cam:new T.Camera()};},programs:m=>[mats.get(m)],target(){},wanted:()=>true,now:()=>clock,pause:async ms=>{longest=Math.max(longest,clock-spent);clock+=Math.max(ms,1);spent=clock;},...o});
 const mk=(n,at)=>{const m=new T.MeshBasicMaterial();m.name=n;mats.set(m,prog(n,at));return m;},M=[mk('a',50),mk('b',300),mk('c',90),mk('d',90),mk('e',90)];
 let drawn=0;const steps=function*(){for(let i=0;i<20;i++){clock+=5;yield;}yield {mats:M};drawn=clock;clock+=5;yield;return 'castle';};
 assert.equal(S.atOnce(steps()),'castle');assert.equal(asked.length,0,'in one go nothing is asked for before');clock=spent=drawn=0;
 assert.equal(await S.slowly(steps(),ports()),'castle');assert.deepEqual(asked.map(a=>a[0]),['a','b','c','d','e']);assert.ok(asked.at(-1)[1]<300,'all asked for before the first one is waited for');
 assert.ok(drawn>=300&&drawn<340,'drawn when the last one is there: '+drawn);for(const [n,t] of used)assert.ok(t>={a:50,b:300,c:90,d:90,e:90}[n],n+' not touched before it is ready');assert.ok(longest<S.PIECE_MS+8,'longest piece '+longest);
 clock=spent=0;const never=mk('never',1e9);drawn=0;await S.slowly((function*(){yield {mats:[never]};drawn=clock;return 1;})(),ports());assert.ok(drawn>=S.LINK_WAIT_MS&&drawn<S.LINK_WAIT_MS+100,'a driver that never answers does not hold the castle for ever');
 let shut=false;clock=spent=0;assert.equal(await S.slowly((function*(){try{for(;;){clock+=5;yield;}}finally{shut=true;}})(),ports({wanted:()=>clock<100})),null);assert.ok(shut,'left: the steps are closed');
 // the beach's dressing: the same points however often the page draws in between, in pieces
 let most=0;for(const spot of P.SAND_SPOTS){const items=D.dressItems(spot,true,true);if(!items.length)continue;const whole=D.dressGeometry(items,()=>0,true),g=D.dressSteps(items,()=>0,true);let r,n=0,t=performance.now();do{t=performance.now();r=g.next();most=Math.max(most,performance.now()-t);n++;}while(!r.done);assert.ok(n>items.length);
  for(const k of ['position','normal','color','bend'])assert.deepEqual(r.value.attributes[k].array,whole.attributes[k].array,spot.id+' '+k);}
 const isl=fs.readFileSync(R+'/lib/sand/sandIsland.ts','utf8');assert.match(isl,/await R\.sandRoomSoon\(/);assert.match(isl,/engine:P\?\.physicsEngineSteps/);assert.match(isl,/if\(!wanted\(\)\)\{room\.close\(\);return;\}/,'the player went into a place meanwhile: the castle does not open over it');assert.match(isl,/await soon\(D\.dressSteps\(/);
 console.log('sand steps: ok, longest piece of dressing',most.toFixed(1),'ms');})().catch(e=>{console.error(e);process.exit(1);});
