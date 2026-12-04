// ZERO GAME COST for the skill-moves library (Dec 4 2026, optimisation week on real phones).
//
// The library's bean work (body mechanics A / B, motion maths, feet, the skill-move re-keys, the form look, the pop guard, the
// 52-texel bean row) lives in its OWN modules: lib/graphics/libraryPlayer.ts, libraryBeanSkin.ts, librarySkillMoves.ts (+ beanMath,
// popGuard, soloSkills, skillClearance, beanFormStage, libraryLook). The game's lib/graphics/player.ts, beanSkin.ts and
// skillMoves.ts are main's files, so on /play, rooms and the arcade the bean's update and shaders are main's path.
//
//  1. No game module imports a library module (only the library pages / labs and the library modules themselves may).
//  2. The game's player.ts / beanSkin.ts / skillMoves.ts never read a library switch.
//  3. Benchmark: the game rig's update() against the BASE ref's (default origin/main; MOVES_COST_BASE=<ref>): 10 child processes,
//     each timing base and branch in alternating blocks; the median branch / base ratio may not exceed 1 + noise (the larger of
//     3 % and the ratios' own spread). Skipped (with a message) when the base ref is not in this clone.
// MOVES_COST_RUNS=<n> changes the run count. Prints MOVES_GAME_COST_PASS.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const LIB_MODULES=['libraryPlayer','libraryBeanSkin','librarySkillMoves','beanMath','popGuard','soloSkills','skillClearance','beanFormStage','libraryLook'];
const ALLOWED=[/^components\/site\/moves\//,/^components\/FormLab\.tsx$/,/^components\/SkillLab\.tsx$/,/^app\/form-lab\//,/^app\/skill-lab\//,/^lib\/site\/skillMovePages(Air)?\.ts$/,
 new RegExp('^lib/graphics/('+LIB_MODULES.join('|')+')\\.ts$')];
// ---- 1. import graph
{
 const walk=(d,out)=>{for(const e of fs.readdirSync(path.join(ROOT,d),{withFileTypes:true})){const p=path.posix.join(d,e.name);
  if(e.isDirectory()){if(!/node_modules|^\.|\/\./.test(p))walk(p,out);}else if(/\.(ts|tsx)$/.test(e.name))out.push(p);}return out;};
 const files=['lib','components','app'].flatMap(d=>walk(d,[]));const re=new RegExp(`from\\s+['"][^'"]*\\b(${LIB_MODULES.join('|')})['"]|import\\(\\s*['"][^'"]*\\b(${LIB_MODULES.join('|')})['"]`);
 const bad=files.filter(f=>!ALLOWED.some(a=>a.test(f))&&re.test(fs.readFileSync(path.join(ROOT,f),'utf8')));
 assert.deepEqual(bad,[],'game / site modules must not import the library\'s bean modules: '+bad.join(', '));
 assert(files.length>500,'walked the source tree');
}
// ---- 2. the game's three modules read no library switch
for(const f of ['player.ts','beanSkin.ts','skillMoves.ts']){const s=fs.readFileSync(path.join(ROOT,'lib/graphics',f),'utf8');
 assert(!/libraryLook|beanMath|popGuard|BEAN_MOTION|uBeanForm/.test(s),`lib/graphics/${f} is main's game module (no library switch inside)`);}
// ---- 3. benchmark vs the base ref
const RUNS=+(process.env.MOVES_COST_RUNS||10),BASE=process.env.MOVES_COST_BASE||'origin/main';
const has=spawnSync('git',['rev-parse','--verify','--quiet',BASE+'^{commit}'],{cwd:ROOT,encoding:'utf8'});
if(has.status!==0){console.log(`MOVES_GAME_COST_PASS (imports + sources; benchmark skipped: ${BASE} not in this clone)`);process.exit(0);}
const baseSha=has.stdout.trim().slice(0,9),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'moves-cost-'));
try{
 const ar=spawnSync('sh',['-c',`git archive ${baseSha} lib | tar -x -C "${tmp}"`],{cwd:ROOT,encoding:'utf8',maxBuffer:1<<28});assert.equal(ar.status,0,ar.stderr);
 const same=['player.ts','beanSkin.ts','skillMoves.ts'].map(f=>fs.readFileSync(path.join(ROOT,'lib/graphics',f),'utf8')===fs.readFileSync(path.join(tmp,'lib/graphics',f),'utf8'));
 // One child per run loads BOTH module graphs (base and branch), warms both, then times them in alternating blocks: the machine's
 // load (other agents, thermal state) hits both sides alike, so the per-run ratio is far steadier than separate processes.
 const bench=`
const fs=require('fs'),path=require('path'),ts=require('typescript'),T=require('three');
function graph(SRC){const loaded=new Map();const load=file=>{file=path.resolve(file);if(loaded.has(file))return loaded.get(file);const m={exports:{}};loaded.set(file,m.exports);
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('module','exports','require',code)(m,m.exports,n=>{if(n==='three')return T;if(n.startsWith('.')||n.startsWith('@/')){const base=n.startsWith('@/')?path.join(SRC,n.slice(2)):path.resolve(path.dirname(file),n);
  for(const c of [base,base+'.ts',base+'.tsx',path.join(base,'index.ts')])if(fs.existsSync(c)&&fs.statSync(c).isFile())return load(c);}return require(n);});
 loaded.set(file,m.exports);return m.exports;};return load(path.join(SRC,'lib/graphics/player.ts'));}
function stepper(P){const rigs=[...Array(8)].map((_,i)=>P.createPlayer('npc-'+i,'neutral',true,true)),mo=rigs.map(()=>({travelMode:'walk',facing:0,called:0}));let t=0;
 return ()=>{t+=1/60;for(let i=0;i<rigs.length;i++){mo[i].travelMode=(t+i)%6<3?'walk':'run';rigs[i].update(Math.sin(t+i)*3*(1+(t%6>3)),Math.cos(t+i)*3,1/60,t,false,mo[i]);}};}
const A=stepper(graph(process.argv[1])),B=stepper(graph(process.argv[2]));for(let i=0;i<6000;i++){A();B();}
const time=s=>{const N=1500,a=process.hrtime.bigint();for(let i=0;i<N;i++)s();return Number(process.hrtime.bigint()-a)/1e3/N/8;};
const ra=[],rb=[];for(let r=0;r<8;r++){if(r%2){rb.push(time(B));ra.push(time(A));}else{ra.push(time(A));rb.push(time(B));}}
const med=v=>{v.sort((x,y)=>x-y);return (v[3]+v[4])/2;};console.log(JSON.stringify([med(ra),med(rb)]));`;
 const run=(i)=>{const order=i%2?[ROOT,tmp]:[tmp,ROOT];const r=spawnSync(process.execPath,['-e',bench,order[0],order[1]],{cwd:ROOT,encoding:'utf8',timeout:240000,env:{...process.env,NODE_PATH:path.join(ROOT,'node_modules')}});
  assert.equal(r.status,0,r.stderr);const [x,y]=JSON.parse(r.stdout.trim().split('\n').pop());return i%2?{base:y,branch:x}:{base:x,branch:y};};
 const R=[...Array(RUNS)].map((_,i)=>run(i)),A=R.map(r=>r.base),B=R.map(r=>r.branch),ratios=R.map(r=>r.branch/r.base);
 const med=v=>{const s=[...v].sort((a,b)=>a-b);return s.length%2?s[s.length>>1]:(s[s.length/2-1]+s[s.length/2])/2;};
 const q=(v,p)=>{const s=[...v].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.max(0,Math.round(p*(s.length-1))))];};
 const mA=med(A),mB=med(B),ratio=med(ratios),noise=Math.max(.03,q(ratios,.75)-q(ratios,.25));
 const info={base:baseSha,identicalSource:{player:same[0],beanSkin:same[1],skillMoves:same[2]},runs:RUNS,baseMedianUs:+mA.toFixed(3),branchMedianUs:+mB.toFixed(3),ratio:+ratio.toFixed(3),noise:+noise.toFixed(3),ratios:ratios.map(x=>+x.toFixed(3))};
 assert(ratio<=1+noise,`the game rig's update is ${((ratio-1)*100).toFixed(1)} % slower than ${baseSha} (noise ${(noise*100).toFixed(1)} %): ${JSON.stringify(info)}`);
 console.log('MOVES_GAME_COST_PASS',JSON.stringify(info));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
