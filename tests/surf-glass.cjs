// Run: node tests/surf-glass.cjs
// The water on the lens in the surf (owner, Dec 27 2026: "waterline camera (diving under + water draining off the lens)"): lib/surf/duckGlass.ts leads the line over the glass when the
// lens changes sides (duck dive, flight through the wall, fall), with the island's own water line (lib/under/waterline.ts). A stand-in notes what is asked of it.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),loaded=new Map(),at=p=>fs.existsSync(p+'.ts')?p+'.ts':p+'/index.ts',read=f=>fs.readFileSync(path.join(base,f),'utf8');
function load(rel){const f=path.join(base,rel);if(loaded.has(f))return loaded.get(f).exports;const m={exports:{}};loaded.set(f,m);const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInThisContext('(function(exports,require,module){'+js+'\n})',{filename:f})(m.exports,r=>r.startsWith('@/')?load(path.relative(base,at(path.join(base,r.slice(2))))):r.startsWith('.')?load(path.relative(base,at(path.join(path.dirname(f),r)))):require(r),m);return m.exports;}
const {createGlass}=load('lib/surf/duckGlass.ts'),{GLASS,LASTS}=load('lib/under/waterline.ts'),{DIP}=load('lib/under/isleSeam.ts');let bad=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){bad++;console.log('FAIL '+n+'\n  '+String(e.message).split('\n')[0]);}};
const P=1/60,L={x:1,y:1,z:1};
/** A crossing: `keep` pictures before it, the line for `T` s, then `after` s. Gives every picture's calls. */
function film({way=1,side=[0,-1],T=.26,after=1.5,aspect=390/844,calm=false,keep=3}){const renderer={},log=[];let now=[];const note=n=>(...a)=>now.push([n,...a.map(v=>v&&typeof v==='object'&&'tx' in v?{...v}:v)]);
 GLASS.set(renderer,Object.fromEntries(['tint','line','cross','bubbles','drain','copy','practise','dispose'].map(n=>[n,note(n)])));const G=createGlass({renderer,camera:{aspect}},calm),go=(k,last)=>{now=[];G.set(k,way,...side,last);G.over(P,L,L);log.push({k,calls:now});};
 G.ready();for(let i=0;i<keep;i++)go(1,true);for(let t=0;t<T;t+=P)go(t/T,false);for(let t=0;t<after;t+=P)go(1,false);return log;}
const height=(g,x,y)=>g.y+(g.r*g.tx*x+g.u*g.ty*y)*DIP.glass,corners=[[-1,-1],[-1,1],[1,-1],[1,1]],named=(l,n)=>l.calls.filter(c=>c[0]===n);
ok('the picture from before is kept while the lens is about to change sides, then never again until the next time',()=>{const f=film({});assert(f.slice(0,3).every(l=>named(l,'copy').length===1));assert(f.slice(3).every(l=>!named(l,'copy').length));});
for(const [n,side] of [['from below',[0,-1]],['through the wall, from the side',[.9,-.3]]])for(const aspect of [390/844,1280/720,844/390])ok(`down, ${n}, ${aspect<1?'upright':'wide '+aspect.toFixed(1)}: the line comes from outside the picture, crosses it at one speed and leaves it whole`,()=>{const f=film({side,aspect}).slice(3).filter(l=>l.k<1),g=f.map(l=>{const c=named(l,'cross');assert.equal(c.length,1);return c[0][1];});
 assert(corners.every(([x,y])=>height(g[0],x,y)>.053),'nothing of it in the first picture');const steps=[];for(let i=1;i<g.length;i++)steps.push(g[i-1].y-g[i].y);assert(steps.every(v=>v>0)&&Math.max(...steps)<1.25*Math.min(...steps),'one speed');const end=g.at(-1).y-steps.at(-1);assert(corners.every(([x,y])=>height({...g.at(-1),y:end},x,y)<-.03),'through before it is taken away');
 /* the water lies on the side the new picture comes from */const m=g[g.length>>1];assert(height(m,side[0],side[1])<height(m,-side[0],-side[1])-.2);});
ok('going down it takes bubbles along: from the first picture of the line on, thinning out, gone after a second; nothing runs off',()=>{const f=film({}).slice(3),b=f.map(l=>named(l,'cross')[0]?.[3]??named(l,'bubbles')[0]?.[2]);const last=b.findLastIndex(v=>v!==undefined);assert(b[0]>=0&&b.slice(0,last).every((v,i)=>!i||v>b[i-1]));assert(last*P<LASTS.bubbles+.02&&last*P>.9);assert(f.slice(last+1).every(l=>!l.calls.length),'then the glass costs nothing');assert(f.every(l=>!named(l,'drain').length));});
ok('coming up the line falls over the kept picture, then film and drops run off: gone after a little more than a second',()=>{const f=film({way:-1,side:[0,1]}).slice(3),l=f.filter(q=>q.k<1);assert(l.every(q=>named(q,'line').length===1&&!named(q,'drain').length),'the kept picture is still needed: no other copy yet');const g=l.map(q=>named(q,'line')[0][1]);assert(corners.every(([x,y])=>height(g[0],x,y)<-.03));assert(g.every((q,i)=>!i||q.y>g[i-1].y));
 const d=f.map(q=>named(q,'drain')[0]?.[2]),first=d.findIndex(v=>v!==undefined),last=d.findLastIndex(v=>v!==undefined);assert(d[first]>=.24&&d[first]<LASTS.film,'the film is still running when the line has left: '+d[first]);assert(last*P<LASTS.drops+.02);assert(f.slice(last+1).every(q=>!q.calls.length),'then the glass costs nothing');});
ok('less motion: one picture fades into the other, nothing runs and nothing rises',()=>{for(const way of [1,-1]){const f=film({way,side:[0,-way],calm:true}).slice(3),l=f.filter(q=>q.k<1),a=l.map(q=>named(q,'line')[0][5]);assert(l.every(q=>!named(q,'cross').length&&!named(q,'bubbles').length));assert(a[0]===1&&a.every((v,i)=>v>=0&&(!i||v<a[i-1])));if(way>0)assert(f.every(q=>!named(q,'bubbles').length));}});
ok('a slow frame cannot carry an old wave across the lens on a dive or a fall',()=>{
 // Use the actual ride, camera and host. Only drawing and audio are stubbed.
 const noop=()=>{};
 loaded.set(path.join(base,'lib/surf/duckWorld.ts'),{exports:{createDuckWorld:()=>({ready:true,prepare:noop,through:noop,dive:noop,tick:noop,bubbles:noop,draw:noop,leave:noop,uniforms:{uUp:{value:L},uAhead:{value:L}}})}});
 loaded.set(path.join(base,'lib/surf/duckAudio.ts'),{exports:{createDuckAudio:()=>({})}});
 const {createDuckHost}=load('lib/surf/duckHost.ts'),{createRideSim}=load('lib/surf/rideSim.ts'),{createRideCamera}=load('lib/surf/rideCamera.ts');
 for(const fall of [false,true])for(const rate of [20,10,30,60]){
  const renderer={},aspect=390/844,cam=createRideCamera(),sim=createRideSim({seed:4}),S=sim.state,dt=1/rate;
  let frame=0,saved=-1,wet=false,changes=0;
  GLASS.set(renderer,{copy(){saved=frame;},tint:noop,cross:noop,line:noop,drain:noop,bubbles:noop});
  const host=createDuckHost({renderer,camera:{aspect}},{wash:{mesh:{layers:{set:noop}}}});
  for(;frame<rate*16&&changes<2;frame++){
   if(fall&&frame===rate)sim.fall('lip');
   sim.update(dt,{x:0,y:0,hold:false,dive:!fall&&(S.phase==='duck'||S.duck.lead>0&&S.duck.lead<1.1)});
   cam.update(S,dt,aspect,false);host.move(cam.view,S,dt,aspect,false);
   const now=host.draw(S,dt);
   if(now!==wet){
    assert.equal(saved,frame-1,(fall?'fall':'dive')+' at '+rate+' fps, '+(now?'down':'up')+' uses a frame '+(frame-saved)+' frames old');
    wet=now;changes++;
   }
   host.over(dt);
  }
  assert.equal(changes,2,'missing waterline crossing');
 }
});
ok('one pair of programs: the room makes it and lends it to the ride; the old ones are gone; the ride draws it after every picture, whoever drew that',()=>{const r=read('lib/surf/islandRoom.ts'),h=read('lib/surf/duckHost.ts');assert(/GLASS\.set\(face,glass\)/.test(r));assert(!fs.existsSync(path.join(base,'lib/surf/shotDrops.ts'))&&!/createVeil/.test(read('lib/surf/duckWater.ts')+read('lib/surf/duckWorld.ts')));assert(/if\(!duck\.draw\(S,dt\*slow,real\)\)draw\(dt\);duck\.over\(real\);/.test(read('lib/surf/rideHost.ts')));
 /* made and used once before the first dive, not in it */assert(/if\(under\.ready&&!kept\)\{kept=true;glass\.ready\(\);\}/.test(h)&&/\{glass:glass\.ask\}/.test(h));});
if(bad){console.log(bad+' failed');process.exit(1);}console.log('surf-glass: all good');
