// (batch 4c, Dec 5 2026; audit dec5b "foot inside the ball") The move viewer's gold touch glow is drawn with the depth test OFF (it
// shows on the touching leg even where the body hides it). It used to be drawn AFTER the ball (renderOrder 3), so it washed over the
// ball and the boot behind it read as a see-through outline inside the ball. The ball must fully occlude what is behind it: it is
// queued after every depth-test-free overlay (transparent queue, opacity 1, depth written and tested). Source-level check: node has
// no WebGL, the pixel check is the acceptance strips (batch4c-dec5/HANDOFF.md).
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../components/site/moves/SkillMoveViewer.tsx'),'utf8');
const num=re=>{const m=src.match(re);assert(m,'not found: '+re);return Number(m[1]);};
const ballOrder=num(/ball\.renderOrder=([\d.]+)/);
assert(/ball\.material\.transparent=true/.test(src),'the ball is in the transparent queue so it draws after the overlays');
assert(!/ball\.material\.opacity=/.test(src)&&!/ball\.material\.depthWrite=false/.test(src),'the ball stays opaque and writes depth');
// every sprite / mesh drawn with depthTest:false must come BEFORE the ball
const free=[...src.matchAll(/depthTest:false[^;]*;[^\n]*?(\w+)\.renderOrder=([\d.]+)/g)].map(m=>[m[1],Number(m[2])]);
assert(free.length>=1,'found the depth-test-free overlays');
for(const [n,o] of free)assert(o<ballOrder,`${n} (renderOrder ${o}, depthTest off) must draw before the ball (${ballOrder})`);
console.log(`skill-move-ball-occludes: the ball (renderOrder ${ballOrder}) draws after ${free.map(([n,o])=>n+' '+o).join(', ')}: nothing is drawn over it through the depth test`);
