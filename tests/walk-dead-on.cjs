// PLAY-SNAGS2 (Dec 7 2026): a walker meeting a round (or small) collider dead-on slides round it instead of stopping; a flat wall still
// stops it; a cup (the inside of a curved bench) stops it without rocking; the crease between two overlapping discs (a curved bench's
// seats) no longer catches it; it never ends inside a collider. lib/town/simulation.ts slideAlong / contactNormal (SMALL_BOX, capsule).
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path'),ts=require('typescript');
const base=path.resolve(__dirname,'..');const cache=new Map();
function load(file){file=path.resolve(file);for(const c of [file,file+'.ts'])if(fs.existsSync(c)&&fs.statSync(c).isFile()){file=c;break;}if(cache.has(file))return cache.get(file);const m={exports:{}};cache.set(file,m.exports);
 const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(out,{module:m,exports:m.exports,console,Math,performance,require:id=>id.startsWith('.')||id.startsWith('@/')?load(id.startsWith('@/')?path.join(base,id.slice(2)):path.join(path.dirname(file),id)):require(id)});cache.set(file,m.exports);return m.exports;}
const S=load(path.join(base,'lib/town/simulation.ts'));
const X=103,Z=-17;// a clear spot on the island (the spawn street), colliders placed round it
function walk(obs,from,dir,secs=4,mode='walk'){const p={x:X+from[0],z:Z+from[1]},v={x:0,z:0},trail=[];for(let f=0;f<secs*30;f++){S.stepPlayer(p,v,{x:dir[0],z:dir[1],sprint:false},1/30,obs,mode);trail.push([p.x-X,p.z-Z]);
  for(const o of obs)assert.ok(!S.insideObstacle(p.x,p.z,o,(mode==='walk'?.32:.8)-.02),'never inside a collider ('+mode+')');}return trail;}
const at=(dx,dz,w,d,round)=>({x:X+dx,z:Z+dz,w,d,...(round?{cornerRadius:w/2}:{})});
const last=t=>t[t.length-1];const spread=(t,n=30)=>{const s=t.slice(-n);return Math.max(...s.map(q=>Math.hypot(q[0]-s[0][0],q[1]-s[0][1])));};
let n=0;const ok=(name,fn)=>{fn();n++;console.log('ok  ',name);};
ok('dead-on into a round trunk: slides round and walks on past it',()=>{const t=walk([at(0,0,1,1,true)],[0,-3],[0,1]);assert.ok(last(t)[1]>2,'past the trunk '+last(t)[1].toFixed(2));});
ok('dead-on into a small box (a 0.4 m bollard): slides round',()=>{const t=walk([at(0,0,.4,.4)],[0,-3],[0,1]);assert.ok(last(t)[1]>2);});
ok('dead-on into a flat wall (6 x 1 box): stops, no creeping, no jitter',()=>{const t=walk([at(0,0,6,1)],[0,-3],[0,1]);assert.ok(last(t)[1]<-.8&&Math.abs(last(t)[0])<.01,'stopped at the wall');assert.ok(spread(t)<.005,'still');});
ok('the crease between two overlapping discs (curved-bench seats 0.5 m apart): slides out along them',()=>{const t=walk([at(-.25,0,.7,.7,true),at(.25,0,.7,.7,true)],[0,-3],[0,1],5);assert.ok(last(t)[1]>1.5,'past the pair '+last(t).map(q=>q.toFixed(2)));});
ok('a cup (the inside of an arc of discs): stops without rocking',()=>{const obs=[];for(let k=-3;k<=3;k++){const a=Math.PI/2+k*.12;obs.push(at(Math.cos(a)*4,Math.sin(a)*4-4+1.2,.7,.7,true));}
  const t=walk(obs,[0,-2],[0,1],5);assert.ok(spread(t)<.05,'no rocking: '+spread(t).toFixed(3));});
ok('rides unchanged: a bike dead-on into a trunk still goes round it',()=>{const t=walk([at(0,0,1,1,true)],[0,-6],[0,1],4,'bike');assert.ok(last(t)[1]>2);});
console.log('walk-dead-on: '+n+' ok');
