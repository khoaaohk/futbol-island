// prog-bg cache-key evidence: compares three's program cache keys (renderer.info.programs[].cacheKey, Town's renderer) of a normal
// load (A: fastload-2 / &fl_prog=0) with a fl_prog load (B), both captured by tests/_prog.cjs (same profile, same walk).
//  - critical: A's programs made after warm:taken up to frame 0 (link gate + frame 0) -> how many B made BEFORE warm:taken (warmed)
//  - waste: B keys that A never made in its whole run (programs the warm compiled that a normal load does not use)
// ShaderMaterial keys start with three's per-page shader id (a counter in compile order): not comparable across loads, so they are
// counted apart (their presence in B's critical window is still a fair count).
// usage: node tests/_prog-keys.cjs <A.json> <B.json>
const fs=require('fs');const [a,b]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
const keys=(r,f)=>{const by=new Map(r.progs.map(g=>[g.id,g]));return r.keys.filter(k=>k.r===0&&f(by.get(k.id)||{},r.marks)).map(k=>k.key);};
const crit=keys(a,(g,M)=>g.link>M['warm:taken']&&g.link<=M['town:frame0-end']);
const bWarm=new Set(keys(b,(g,M)=>g.link&&g.link<=M['warm:taken'])),bCrit=keys(b,(g,M)=>g.link>M['warm:taken']&&g.link<=M['town:frame0-end']);
const aAll=new Set(keys(a,()=>true)),bAll=keys(b,()=>true);
const short=k=>{const p=k.split(',');return p[0].slice(0,10)+'|'+p[p.length-1].slice(0,36);};
const res={criticalA:crit.length,warmedInB:crit.filter(k=>bWarm.has(k)).length,criticalB:bCrit.length,
 stillCritical:bCrit.map(short),waste:bAll.filter(k=>!aAll.has(k)&&!/^\d/.test(k)).map(short),shaderMaterialsB:bAll.filter(k=>/^\d/.test(k)).length,shaderMaterialsA:[...aAll].filter(k=>/^\d/.test(k)).length,programsA:aAll.size,programsB:bAll.length};
console.log(JSON.stringify(res,null,1));
