// (batch 4c, Dec 5 2026; audit dec5b "foot inside the ball") The move viewer's gold touch glow is drawn with the depth test OFF (it
// shows on the touching leg even where the body hides it). It used to be drawn AFTER the ball (renderOrder 3), so it washed over the
// ball and the boot behind it read as a see-through outline inside the ball. The ball must fully occlude what is behind it: it is
// queued after every depth-test-free overlay (transparent queue, opacity 1, depth written and tested).
// (fix-air, Dec 5 2026; audit dec5d C "the height marker is drawn THROUGH the ball" in alternating / thigh / toe bounce) The same
// holds for EVERY helper overlay, depth-tested or not: the air trail (a camera-facing ribbon through the ball's centre) was drawn
// after the ball (renderOrder 2 > 1.8); near a touch the part of it on the camera's side of the ball is nearer than the ball's front,
// so it passed the depth test and showed as a cream arch / pole / sliver inside the ball. Now every overlay (air trail + up-arrows,
// drop line, touch glow, ground path + its x-ray, the gold touch marks + halos, blob shadows, grass) must draw BEFORE the ball.
// Source-level check (node has no WebGL); the per-frame geometry (what WOULD show inside the ball's disc with a given draw order) is
// check `m` of tests/skill-move-framing-air.cjs, the pixel check is the acceptance strips.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
/** The viewer's draw order: { ball, overlays: [{name, order, depthTest}] } read from SkillMoveViewer.tsx (constants resolved). */
function drawOrder(file=path.join(__dirname,'../components/site/moves/SkillMoveViewer.tsx')){
 const src=fs.readFileSync(file,'utf8');
 const consts={};for(const m of src.matchAll(/\b([A-Z][A-Z0-9_]*)=(-?[\d.]+)(?=[,;])/g))consts[m[1]]=Number(m[2]);
 const val=v=>/^-?[\d.]+$/.test(v)?Number(v):consts[v];
 const orders={};for(const m of src.matchAll(/\b(\w+)\.renderOrder=([\w.-]+)/g)){const v=val(m[2]);assert(v!==undefined,'unresolved renderOrder '+m[0]);orders[m[1]]=v;}
 assert(orders.ball!==undefined,'ball.renderOrder not found');
 // depthTest:false materials and the object they belong to (same statement)
 const free=new Set([...src.matchAll(/depthTest:false[^;]*;[^\n]*?(\w+)\.renderOrder=/g)].map(m=>m[1]));
 const overlays=Object.entries(orders).filter(([n])=>n!=='ball').map(([name,order])=>({name,order,depthTest:!free.has(name)}));
 return {src,ball:orders.ball,overlays};}
module.exports={drawOrder};
if(require.main===module){
 const {src,ball,overlays}=drawOrder(process.env.VIEWER||undefined);
 assert(/ball\.material\.transparent=true/.test(src),'the ball is in the transparent queue so it draws after the overlays');
 assert(!/ball\.material\.opacity=/.test(src)&&!/ball\.material\.depthWrite=false/.test(src),'the ball stays opaque and writes depth');
 const bad=overlays.filter(o=>o.order>=ball);
 assert(!bad.length,`overlay(s) drawn AFTER the ball (renderOrder >= ${ball}): ${bad.map(o=>`${o.name} ${o.order}${o.depthTest?'':' (depthTest off)'}`).join(', ')}: the part of them on the camera's side of the ball (or all of it, depth test off) is drawn inside the ball`);
 // every helper overlay the viewer draws must have an explicit draw order (a new overlay without one is reported, not silently 0)
 const REQUIRED=['airMesh','drop','glowSprite','pathMesh','xrayMesh','grass','blob','ballBlob'];
 for(const n of REQUIRED)assert(overlays.some(o=>o.name===n),`overlay ${n} has no explicit renderOrder in SkillMoveViewer.tsx`);
 // every transparent / sprite object created in the viewer (other than the ball) is one of the known overlays
 const made=[...src.matchAll(/(?:const|let)\s+(\w+)=(?:clip\?)?new T\.(?:Mesh|Sprite)\(/g)].map(m=>m[1]).filter(n=>n!=='ball'&&n!=='m'&&n!=='h');
 for(const n of made)assert(REQUIRED.includes(n)||overlays.some(o=>o.name===n),`new overlay ${n}: give it a renderOrder below the ball's and add it to REQUIRED`);
 // the touch marks / halos have no renderOrder (0, opaque marks in the opaque queue): below the ball by construction
 assert(ball>0,'ball renderOrder > 0 (the default 0 overlays draw first)');
 console.log(`skill-move-ball-occludes: the ball (renderOrder ${ball}) draws after every helper overlay: ${overlays.sort((a,b)=>a.order-b.order).map(o=>`${o.name} ${o.order}${o.depthTest?'':' (no depth test)'}`).join(', ')}, touch marks 0`);}
