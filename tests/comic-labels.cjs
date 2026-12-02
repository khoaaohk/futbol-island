// Comic look: in-world labels, balloons and job markers (Nov 29 2026, lib/graphics/comicPlates.ts). Run: node tests/comic-labels.cjs
// 1. OFF: without `?look=comic` comicPlates() is false and every caller keeps its old drawing (the old strings are still there, behind
//    the switch), so the look off is exactly as before.
// 2. ON: plates / balloons draw with the island's sign face (never IslandBrush), ink text, a hard offset shadow (no blur); kinds have
//    distinct tab colours AND marks (a friend is not told apart by colour alone); balloon tones are distinct by SHAPE.
// 3. Legibility: the name's letter height at the phone's default island camera (fov 40, ~35 m back, 844 px tall) is at least the
//    bound below, and no comic font is smaller than the old one.
// 4. Cost: same canvas sizes (texture memory unchanged), one instanced draw for the JOB markers, no per-frame redraw.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createLoader}=require('./summit-harness.cjs');
const ROOT=path.resolve(__dirname,'..'),src=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let failed=0,n=0;const ok=(name,fn)=>{try{fn();n++;}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};

/** A recording 2D context: every call and property write, measureText ~ .55 em a character. */
function rec(){const calls=[],st={font:'10px sans-serif'};const g=new Proxy({},{get(_t,k){if(k==='calls')return calls;if(k==='measureText')return s=>({width:String(s).length*(parseFloat((/(\d+(?:\.\d+)?)px/.exec(st.font)||[0,10])[1]))*.55});
 if(k in st)return st[k];return (...a)=>{calls.push([k,...a]);};},set(_t,k,v){st[k]=v;calls.push(['='+String(k),v]);return true;}});return g;}

const FILES={npc:'lib/graphics/islandNpcs.ts',coach:'lib/town/coachPractice.ts',remote:'lib/graphics/remoteAvatars.ts',emote:'lib/graphics/emoteBubbles.ts',chatter:'lib/graphics/chatterBubbles.ts',bump:'lib/graphics/friendBump.ts',tumble:'lib/graphics/ballTumble.ts',traffic:'lib/graphics/streetTraffic.ts',truck:'lib/graphics/truckReactions.ts',hint:'lib/multiplayer/townBridge.ts',badge:'lib/town/jobs/jobBadges.ts',jobs:'lib/town/jobs/jobScene.ts'};

// ---- OFF ----
const off=createLoader()('lib/graphics/comicPlates.ts');
ok('OFF: comicPlates() is false without the switch',()=>assert.equal(off.comicPlates(),false));
ok('OFF: every caller branches on comicPlates() and keeps its old drawing',()=>{
 const old={npc:"ctx.fillStyle='#294f43'",coach:"ctx.fillStyle='#294f43'",remote:"g.fillStyle='rgba(20,34,46,.8)'",emote:"g.fillStyle = '#3a2a12'",chatter:"g.fillStyle = '#3a2a12'",bump:"g.strokeStyle='#ffc93c'",tumble:"g.strokeStyle = '#ffc93c'",traffic:"ctx.fillStyle='#fff8e5'",truck:"ctx.fillStyle='#f5eed6'",hint:"g.fillStyle = 'rgba(20,34,46,.78)'",badge:"g.fillStyle='rgba(46,232,120,.9)'",jobs:"g.font='900 50px Arial, sans-serif'"};
 for(const [k,f] of Object.entries(FILES)){const s=src(f);assert(/comicPlates\(\)/.test(s),f+' checks the switch');assert(s.includes(old[k]),f+' keeps the old drawing');}});

// ---- ON ----
global.window={location:{search:'?look=comic'},matchMedia:()=>({matches:true}),devicePixelRatio:3};
const P=createLoader()('lib/graphics/comicPlates.ts');
ok('ON: comicPlates() is true with ?look=comic',()=>assert.equal(P.comicPlates(),true));
const fonts=g=>g.calls.filter(c=>c[0]==='=font').map(c=>c[1]);
ok('plates use the island sign face, never IslandBrush; ink text; hard (unblurred) shadow',()=>{
 const g=rec();P.drawTag(g,{name:'Rohan',status:'LET’S TALK',kind:'neighbour',namePx:44,statusPx:26,box:{x:10,y:10,w:492,h:132}});
 assert(fonts(g).every(f=>/Trebuchet MS/.test(f)&&!/IslandBrush/i.test(f)));assert(g.calls.some(c=>c[0]==='fillText'&&c[1]==='Rohan'));
 assert(g.calls.some(c=>c[0]==='=fillStyle'&&c[1]===P.PLATE_INK));assert(!g.calls.some(c=>c[0]==='=shadowBlur'&&c[1]>0),'no blurred shadow');
 assert(g.calls.some(c=>c[0]==='translate'&&c[1]===0&&c[2]>0),'offset print shadow');});
ok('kinds: distinct tab colours AND distinct marks; the friend has its own mark',()=>{
 const K=P.TAG_KIND,ks=Object.keys(K);assert.equal(new Set(ks.map(k=>K[k].tab)).size,ks.length);assert.equal(new Set(ks.map(k=>K[k].mark)).size,ks.length);assert.equal(K.friend.mark,'heart');
 const sig=kind=>{const g=rec();P.drawTag(g,{name:'Ana',kind,namePx:60,box:{x:8,y:10,w:300,h:104}});return g.calls.filter(c=>/^(arc|bezierCurveTo|rect|lineTo)$/.test(c[0])).map(c=>c[0]).join();};
 assert.notEqual(sig('friend'),sig('neighbour'));assert.notEqual(sig('coach'),sig('shop'));});
ok('npcKind reads the free-text role',()=>{assert.equal(P.npcKind('Turtle Sandbar restart coach'),'coach');assert.equal(P.npcKind('Surf Shop owner'),'shop');assert.equal(P.npcKind('Park ranger'),'helper');assert.equal(P.npcKind('Trainspotter'),'neighbour');});
ok('balloon tones are distinct by shape (burst spikes, cloud scallops, smooth body; whisper dashed)',()=>{
 const box={x:40,y:26,w:400,h:100},spread=o=>{const cx=box.x+box.w/2,cy=box.y+box.h/2,d=o.pts.map(p=>Math.hypot((p[0]-cx)/box.w,(p[1]-cy)/box.h));let alt=0;for(let i=1;i<d.length;i++)alt+=Math.abs(d[i]-d[i-1]);return alt/d.length;};
 const sp=P.balloonOutline(box,'speech',.3),sh=P.balloonOutline(box,'shout',.3),th=P.balloonOutline(box,'thought',.3);
 assert.equal(sp.kind,'smooth');assert.equal(sh.kind,'burst');assert.equal(th.kind,'cloud');assert(spread(sh)>spread(sp)*3,'the burst zig-zags');
 const dash=t=>{const g=rec();P.drawBalloon(g,box,t,'Hi there',16);return g.calls.some(c=>c[0]==='setLineDash'&&c[1].length);};assert(dash('whisper'));assert(!dash('speech'));
 const puffs=t=>{const g=rec();P.drawBalloon(g,box,t,'Hmm',18);return g.calls.filter(c=>c[0]==='arc').length;};assert(puffs('thought')>=2,'thought: two trailing puffs');assert.equal(puffs('speech'),0);});
ok('balloon + tail stay inside the callers\' canvases',()=>{
 for(const [W,H,box,tail,tone] of [[512,128,{x:100,y:40,w:312,h:66},18,'thought'],[512,128,{x:60,y:6,w:392,h:100},18,'thought'],[768,192,{x:40,y:26,w:688,h:120},22,'shout'],[256,96,{x:60,y:16,w:136,h:50},12,'shout'],[512,96,{x:100,y:10,w:312,h:62},16,'speech']]){
  const o=P.balloonOutline(box,tone,.5);for(const p of o.pts)assert(p[0]>=0&&p[0]<=W&&p[1]>=0&&p[1]<=H,`${tone} point ${p} in ${W}x${H}`);
  const bottom=box.y+box.h+tail+(tone==='thought'?tail*.2:0);assert(bottom<=H+1,`${tone} tail fits (${bottom} <= ${H})`);}});
ok('pop-in overshoots, and none with reduced motion',()=>{let max=0;for(let t=0;t<.22;t+=.01)max=Math.max(max,P.popScale(t,false));assert(max>1.02);assert.equal(P.popScale(0,true),1);assert.equal(P.popScale(.5,false),1);});

// ---- Legibility ----
const pxAt=(worldH,d=35,fov=40,screenH=844)=>worldH/(2*d*Math.tan(fov*Math.PI/360))*screenH;
ok('legibility: name letters >= 6.5 px (townsfolk) / 9 px (friends) at the phone island camera; never smaller than before',()=>{
 const g=rec(),cap=P.drawTag(g,{name:'Malia',status:'LET’S TALK',kind:'shop',namePx:44,statusPx:26,box:{x:10,y:10,w:492,h:132}});
 const npc=pxAt(cap/160*1.094);assert(npc>=6.5,'townsfolk '+npc.toFixed(1));
 const R=src(FILES.remote),fp=+/LABEL_FONT_PX=(\d+)/.exec(R)[1],ww=+/LABEL_WORLD_W=([\d.]+)/.exec(R)[1];const fr=pxAt(fp*.72/512*ww);assert(fr>=9,'friend '+fr.toFixed(1));
 assert(/namePx:44,statusPx:26/.test(src(FILES.npc)),'townsfolk name 44 px (was 43), status 26 (was 25)');
 assert(/namePx:LABEL_FONT_PX/.test(R));assert(/plateFont\(40\)/.test(src(FILES.traffic)),'traffic text stays 40 px');});

// ---- Cost ----
ok('cost: same canvas sizes, one shared tag canvas, one instanced JOB draw, no per-frame redraw',()=>{
 const npc=src(FILES.npc);assert.equal((npc.match(/document\.createElement\('canvas'\)/g)||[]).length,1);assert(/tagCanvas\.width=512;tagCanvas\.height=160;/.test(npc));
 const b=src(FILES.badge);assert(/c\.width=256;c\.height=128;/.test(b));assert.equal((b.match(/new T\.InstancedMesh\(/g)||[]).length,1);
 assert(/canvas\.width=1024;canvas\.height=ATLAS_ROWS\*128;/.test(src(FILES.jobs)),'the board atlas keeps its size');
 assert(/(canvas\.width=768;canvas\.height=192;|const makeSpeechCanvas=\(\)=>\{const c=document\.createElement\('canvas'\);c\.width=768;c\.height=192;)/.test(src(FILES.traffic)),'the driver speech picture keeps 768x192 (mem_lazyfx makes it lazily)');
 const p=src('lib/graphics/comicPlates.ts');assert(!/requestAnimationFrame|setInterval/.test(p));assert(!/from 'three'/.test(p),'pure canvas: no three objects made here');
 // the comic board parts join the merged sign mesh (no new mesh / draw)
 assert(/if\(comicBoards\)g\.computeVertexNormals\(\);/.test(src(FILES.jobs)));});
ok('job markers: the pin sign draws once into the badge canvas; the boards draw pinned cards',()=>{
 const g=rec();P.drawJobPin(g);assert(g.calls.some(c=>c[0]==='fillText'&&c[1]==='JOB'));assert(fonts(g).every(f=>/Trebuchet MS/.test(f)));
 const a=rec();P.drawJobCard(a,0,0,512,128,'RAKE THE LEAVES','Island job · Groundskeeper','#c8742c','leaf-rake');assert(a.calls.some(c=>c[0]==='fillText'&&c[1]==='RAKE THE LEAVES'));assert(a.calls.some(c=>c[0]==='rotate'),'the card sits at a slight tilt');});

if(failed){console.log(`comic-labels: ${failed} FAILED`);process.exit(1);}console.log(`comic-labels: ${n} checks passed`);
