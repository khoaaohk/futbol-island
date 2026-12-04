// arcade-approach (Dec 4 2026, rc-lag12): tapping the FootGolf Island cabinet from the east walked the player into the air hockey table
// and stopped there with no Play prompt (walking up by hand worked). Cause: walkTo()'s front point (1.3 m out in front of the play spot)
// was INSIDE the table, and the removed north lounge's invisible collider still closed the way in from the north.
// (the browser probe _recovery-nov20/rc-lag12/fg.cjs found the direct walk from (4,-2) / (0,-6) stuck at the table: from-line check)
// 1 the old front point for FootGolf is inside the table (the bug); 2 arcadeApproachFront gives FootGolf a free front, a free line to the
//   play spot and (from the east, along the aisle) a free line from the aisle; 3 every other upright keeps its usual front (no change);
// 4 at FootGolf's play spot the Play prompt picks FootGolf (nearest(), arcadeRoomScene.ts); 5 the stale north lounge collider is gone.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
function loadTs(file,map={}){const code=ts.transpileModule(fs.readFileSync(path.join(ROOT,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};new Function('exports','module','require',code)(mod.exports,mod,id=>map[id]??require(id));return mod.exports;}
const C=loadTs('lib/arcade/arcadeCatalog.ts',{'../numberWord':{numberWord:n=>String(n)}}),A=loadTs('lib/arcade/arcadeApproach.ts');
const cabs=C.arcadeHubCabinets();
// the room's static colliders on the west side (arcadeRoomProps.ts colliders + arcadeRoomScene.ts extra lounge boxes), axis aligned
const boxes=[{x:-10,z:-1,hx:1.55,hz:2.4,n:'air hockey table'},{x:-12,z:8,hx:1.615,hz:1.596,n:'claw'},{x:-13,z:2.5,hx:1.2,hz:2,n:'south lounge'}];
const inBox=(px,pz,b,pad)=>Math.abs(px-b.x)<b.hx+pad&&Math.abs(pz-b.z)<b.hz+pad;
const free=(px,pz)=>!(px< -13.7||px>13.7||pz< -10.7||pz>11.1)&&!cabs.some(c=>Math.hypot(px-c.x,pz-c.z)<1.5)&&!boxes.some(b=>inBox(px,pz,b,.4));
const fg=cabs.find(c=>c.id==='footgolf'),dest={x:fg.x+Math.sin(fg.yaw)*C.arcadeStand('footgolf'),z:fg.z+Math.cos(fg.yaw)*C.arcadeStand('footgolf')};
const old={x:dest.x+Math.sin(fg.yaw)*1.3,z:dest.z+Math.cos(fg.yaw)*1.3};
assert.ok(inBox(old.x,old.z,boxes[0],0),'1 the old FootGolf front point is inside the air hockey table (the bug)');
console.log('1 old FootGolf front (%s, %s) is inside the air hockey table: reproduced',old.x.toFixed(2),old.z.toFixed(2));
const aisle=-2.2;/* GASHA_AISLE on the cabinet's side (dest.x < 0) */
const f=A.arcadeApproachFront(fg.yaw,dest,free,aisle);assert.ok(f,'2 a free approach exists');
assert.ok(free(f.x,f.z)&&A.arcadeLineFree(f,dest,free)&&A.arcadeLineFree({x:aisle,z:f.z},f,free),'2 front, front -> spot and aisle -> front are free');
assert.ok(!inBox(f.x,f.z,boxes[0],.3),'2 the new front is outside the table (player radius)');
// direct walks (player north of the gashapon line): the line from the player must be free too, else null = the aisle route
for(const [px,pz] of [[0,-6],[4,-2],[-6,-6]]){const fd=A.arcadeApproachFront(fg.yaw,dest,free,null,1.3,{x:px,z:pz});
 if(fd)assert.ok(A.arcadeLineFree({x:px,z:pz},fd,free,.25,.6)&&A.arcadeLineFree(fd,dest,free),`2 direct from (${px},${pz}): free line`);
 else assert.ok(A.arcadeApproachFront(fg.yaw,dest,free,aisle),`2 direct from (${px},${pz}) blocked: the aisle route exists`);
 console.log('2 direct from (%d, %d): %s',px,pz,fd?`front (${fd.x.toFixed(2)}, ${fd.z.toFixed(2)})`:'no free line: aisle route');}
console.log('2 FootGolf approach from the east: aisle (%s, %s) -> front (%s, %s) -> spot (%s, %s), all free',aisle,f.z.toFixed(2),f.x.toFixed(2),f.z.toFixed(2),dest.x.toFixed(2),dest.z.toFixed(2));
let same=0;for(const c of cabs){if(c.id===C.ARCADE_TABLE_ID||c.id==='footgolf')continue;const d={x:c.x+Math.sin(c.yaw)*1.8,z:c.z+Math.cos(c.yaw)*1.8},u={x:d.x+Math.sin(c.yaw)*1.3,z:d.z+Math.cos(c.yaw)*1.3};
 if(!free(u.x,u.z))continue;/* only cabinets whose usual front is free in this west-side model must be unchanged */
 const g=A.arcadeApproachFront(c.yaw,d,free,d.x<0?-2.2:2.2);assert.ok(g&&Math.abs(g.x-u.x)<1e-9&&Math.abs(g.z-u.z)<1e-9,c.id+': usual front unchanged');same++;}
assert.ok(same>=8,'3 most uprights checked ('+same+')');console.log('3 %d other uprights keep their usual front point',same);
const near=(x,z)=>{let best=null,distance=2.3;for(const c of cabs){const tx=c.x+Math.sin(c.yaw)*1.45,tz=c.z+Math.cos(c.yaw)*1.45,d=c.id===C.ARCADE_TABLE_ID?1.1+Math.hypot(Math.max(0,Math.abs(x-c.x)-C.ARCADE_TABLE_HALF.x),Math.max(0,Math.abs(z-c.z)-C.ARCADE_TABLE_HALF.z)):Math.hypot(x-tx,z-tz);if(d<distance){distance=d;best=c.id;}}return best;};
assert.equal(near(dest.x,dest.z),'footgolf','4 Play prompt at the play spot');assert.equal(near(-8.0,-1.9),'airhockey','4 (stuck by the table = the air hockey prompt, the bug)');
console.log('4 at the FootGolf spot the prompt is FootGolf (stuck at the table it was the air hockey one)');
const src=fs.readFileSync(path.join(ROOT,'lib/arcade/arcadeRoomScene.ts'),'utf8');
assert.ok(!/\{x:-13,z:-6,halfX:1\.2,halfZ:2,yaw:0\}/.test(src),'5 the removed north lounge has no collider');assert.ok(/arcadeApproachFront\(c\.yaw,dest,staticFree/.test(src),'5 walkTo uses the approach');
console.log('5 the north lounge collider is gone; walkTo uses arcadeApproachFront: ok');
