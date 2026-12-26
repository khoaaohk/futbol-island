// Summit Isle painting easel (Oct 14 2026; user: "an easel that is a place to paint the view … so the user can just relax and paint",
// then "the painting is supposed to be relaxing, to take in the views"). Run: node tests/paint-easel.cjs
//  1. placement: the circled grass left of the pitch fence (gentle, walkable, facing the main island); clear of the fence (≥ 3 m), the
//     trails (≥ 4 m), the lookout flag and cairn, the orchard and the island's trees, the hidden balls, huts,
//     caves and riddle board, the beaches, Summit Kick and the Ball Cannon; its colliders never block the trail
//  2. the static prop: built with the island's batched tools (no materials or meshes of its own), colliders for easel, stool and table
//  3. painting maths: palette, brush sizes, stamp spacing, flood fill, bounded undo
//  4. the save: newest first, at most 5, under the byte budget (oldest rotated out), junk refused, a full device handled; the key is
//     DEVICE-only (never synced) in lib/saves/snapshot.ts and docs/accounts-design.md table B
//  5. the painting framing: the easel's board IS the paper, large in the foreground (phone: lower middle above the tray; wide: lower
//     left beside the palette board), the main island in view above it; the trace camera in front of the easel
//  6. the 3D runtime: idle = no rAF/timers/meshes; the prompt through the HUD arbiter; sitting eases the same camera to the board,
//     holds the player, hides them; two snapshot renders on arrival; screen points map to the paper through the board's plane (UVs
//     round-trip); the board texture uploads once per island frame while painting and never at rest; the 20 fps cap and
//     sleep-when-still; Just look pulls back to the full view; Done leaves the painting on the board; leaving restores the camera
//  8. picture styles (the pink button, Oct 15 2026): the cycle order; each style a distinct picture of a small fixture, far from the
//     source and from each other; one filter run and one upload per style change (cached), nothing per frame or at rest; the save
//     composites the style's picture + paint
// 11. the snapshot (Oct 15 2026, "each style is blank"): an offscreen render target read back (never the drawing buffer), 1024×768,
//     a blank/uniform capture rejected and retried on the next frames (bounded), the style pictures scaled to the paper
//  9. less skyline (Oct 15 2026): the seated phone horizon in the top ~25–30% of the screen, desktop too; the view snapshot and
//     Just look aimed lower
// 10. "My paintings": hang on easel, delete (the easel then shows the next newest or a bare board), the device-only line
//  7. heat + UI wiring: no separate paper, no Back; Done saves and leaves (Escape too); hit-tests only from pointer events, rAF only
//     while a finger is down, no timers; the phone row and the wide palette board; 44 px controls; the HUD steps aside; analytics; Town
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {ROOT,createLoader,runtime}=require('./summit-harness.cjs');
const read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
let failed=0;const ok=async(name,fn)=>{try{await fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
const load=createLoader();
const E=load('lib/town/paintEasel.ts'),PS=load('lib/town/paintStyles.ts'),SI=load('lib/town/summitIsle.ts'),SB=load('lib/town/summitBalls.ts'),SK=load('lib/town/summitKick.ts');
const T=require('three');
/** A small stand-in for the view: sky, a sea gradient, an island of blocks, a lighthouse, sand. */
function fixture(W,H){const d=new Uint8ClampedArray(W*H*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,v=y/H;let c;
 if(v<.22)c=[165,210,235];else if(v<.82)c=[60+v*40,150+v*30,205];else c=[232,218,180];
 if(v>.3&&v<.42&&x>W*.1&&x<W*.9)c=((x/8|0)%3===0)?[210,190,150]:((x/8|0)%3===1)?[190,90,70]:[120,170,110];
 if(x>W*.48&&x<W*.52&&v>.42&&v<.6)c=((y/4|0)%2)?[240,240,240]:[200,40,40];
 if(x<W*.15&&v>.7)c=[110,70,40];d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255;}
 return {data:d,width:W,height:H};}
const s=E.easelSpot();
const pieces=()=>[{x:s.x,z:s.z,what:'easel'},...['stand','stool','table'].map(k=>({...E.easelPoint(s,E.EASEL_LAYOUT[k].f,E.EASEL_LAYOUT[k].r),what:k}))];
// The island's own colliders (trees, palms, bushes, rocks, the fence, props) from the real build, and the easel's.
const islandObstacles=[],easelObstacles=[];
{const town=new T.Group(),mk=g=>{const m=new T.Mesh(g,new T.MeshStandardMaterial());town.add(m);return m;};
 const tools=obstacles=>({box:(w,h,d,c,x,y,z)=>{const m=mk(new T.BoxGeometry(w,h,d));m.position.set(x,y,z);return m;},cylinder:(r,h,c,x,y,z)=>{const m=mk(new T.CylinderGeometry(r,r,h,8));m.position.set(x,y,z);return m;},
  put:(g,c,x,y,z)=>{const m=mk(g);m.position.set(x,y,z);return m;},sign:(t,w,h,x,y,z)=>{const m=mk(new T.PlaneGeometry(w,h));m.position.set(x,y,z);return m;},town,obstacles,assets:[],surfaceAreas:[]});
 load('lib/town/summitIsleWorld.ts').buildSummitIsle(tools(islandObstacles));load('lib/town/summitActivitiesWorld.ts').buildSummitActivityProps(tools(islandObstacles));
 globalThis.__easelBuild=load('lib/town/paintEaselWorld.ts').buildPaintEasel(tools(easelObstacles));globalThis.__easelMeshes=town.children.length;}

(async()=>{
await ok('placement: the circled grass left of the pitch fence, gentle, facing the view',()=>{
 const P=SI.SUMMIT_PITCH,F=SI.SUMMIT_FENCE,west=P.x-F.halfX;
 assert(SI.onSummitIsle(s.x,s.z),'walkable');
 assert(west-s.x>=10&&west-s.x<=14,`10–14 m west of the fence's west side (${(west-s.x).toFixed(1)} m)`);
 assert(Math.abs(s.z-P.z)<=6,`about level with the pitch's centre (${(s.z-P.z).toFixed(1)} m)`);
 assert(SI.summitSlope(s.x,s.z)<=E.EASEL_MAX_SLOPE,'gentle ground');assert(s.ground>SI.SUMMIT_HEIGHT*.85,'high on the upper slope (the view)');
 assert(SI.terraceWeight(s.x,s.z)===0,'off the summit terrace');
 // Facing the main island across the sea (west-south-west), and the line of sight is clear of the mountain.
 const V=load('lib/town/venues.ts'),sq=V.ISLAND_SQUARE,face=Math.atan2(sq.x-s.x,sq.z-s.z);assert(Math.abs(Math.atan2(Math.sin(face-s.yaw),Math.cos(face-s.yaw)))<1e-9,'faces the main island');
 assert(s.fx<-.9,'out to the west');
 const cam=E.easelCamera(s);for(let i=8;i<200;i++){const t=i/200,x=cam.x+(sq.x-cam.x)*t,z=cam.z+(sq.z-cam.z)*t,y=cam.y+(3-cam.y)*t;assert(SI.summitGround(x,z)<y,'the view to the main island is not hidden by the hill');}
 for(const p of pieces())for(const [ax,az] of [[1,0],[-1,0],[0,1],[0,-1]])assert(SI.onSummitIsle(p.x+ax*.8,p.z+az*.8),`walkable round the ${p.what}`);
 const src=read('lib/town/paintEasel.ts');assert(/P\.x-F\.halfX\+EASEL_TARGET\.dx/.test(src)&&/const P=SUMMIT_PITCH,F=SUMMIT_FENCE/.test(src),'derived from the pitch fence (follows the island)');
});

await ok('clearances: fence, trails, lookout, orchard and trees, hunt spots, beaches, Summit Kick, Ball Cannon',()=>{
 const P=SI.SUMMIT_PITCH,F=SI.SUMMIT_FENCE,L=SI.SUMMIT_LANDMARKS.lookout;
 const all=[...pieces(),...easelObstacles.map(o=>({x:o.x,z:o.z,r:Math.max(o.w,o.d)/2,what:'collider'}))];
 for(const p of all){const r=p.r??0;
  const fence=Math.max(Math.abs(p.x-P.x)-F.halfX,Math.abs(p.z-P.z)-F.halfZ)-r;assert(fence>=3,`${p.what} ≥ 3 m from the pitch fence (${fence.toFixed(1)})`);
  assert(SI.summitTrailDistance(p.x,p.z)-r>=4+1,`${p.what} ≥ 4 m from the trail tread`);
  assert(Math.hypot(p.x-L.x,p.z-L.z)>=12&&Math.hypot(p.x-(L.x+3.6),p.z-L.z)>=12,`${p.what} clear of the lookout flag and cairn`);}
 // The orchard clear zones (lookout, Summit Kick, kiosk, fishing spots, hikers, sandbar landing): the easel sits in none.
 for(const z of load('lib/town/summitOrchard.ts').orchardClearZones().filter(z=>!/telescope/.test(z.what)))assert(Math.hypot(z.x-s.x,z.z-s.z)>=z.r,`outside the ${z.what} clear zone`);
 // Trees, palms, bushes and rocks (orchard included: they are the island's colliders): open grass round the easel.
 const near=islandObstacles.filter(o=>Math.hypot(o.x-s.x,o.z-s.z)<4.5);assert.deepEqual(near.map(o=>[o.x,o.z]),[],'no tree, bush, rock or prop within 4.5 m');
 for(const o of easelObstacles)for(const q of islandObstacles)assert(!(Math.abs(o.x-q.x)<(o.w+q.w)/2+.6&&Math.abs(o.z-q.z)<(o.d+q.d)/2+.6),'the easel\'s colliders keep clear of the island\'s');
 // The hidden balls, huts, caves and riddle board (summitBalls.ts, read as it is now).
 for(const b of SB.SUMMIT_BALL_SPOTS)assert(Math.hypot(b.x-s.x,b.z-s.z)>=10,`≥ 10 m from the hidden ball ${b.id}`);
 for(const h of SB.SUMMIT_HUTS)assert(Math.hypot(h.x-s.x,h.z-s.z)>=15,'clear of '+h.name);
 for(const c of SB.SUMMIT_CAVES)assert(Math.hypot(c.x-s.x,c.z-s.z)>=15,'clear of '+c.name);
 assert(Math.hypot(SB.RIDDLE_BOARD.x-s.x,SB.RIDDLE_BOARD.z-s.z)>=15,'clear of the riddle board');
 // The beaches (beach finds) are far below; Summit Kick's post and spot are on the other side of the fence.
 assert(SI.distanceToSummitShore(s.x,s.z)>40,'far above the beaches');
 const K=SK.kickLayout();assert(Math.hypot(K.post.x-s.x,K.post.z-s.z)>=15&&Math.hypot(K.spot.x-s.x,K.spot.z-s.z)>=15,'clear of Summit Kick');
 // The Ball Cannon by the sandbar landing (if it is built yet).
 if(fs.existsSync(path.join(ROOT,'lib/town/ballCannon.ts'))){const C=load('lib/town/ballCannon.ts').cannonLayout();for(const q of [C,C.seat,C.stand,C.trap])assert(Math.hypot(q.x-s.x,q.z-s.z)>=30,'clear of the Ball Cannon');}
 assert(Math.hypot(SI.SUMMIT_LANDMARKS.sandbarLanding.x-s.x,SI.SUMMIT_LANDMARKS.sandbarLanding.z-s.z)>60,'far from the sandbar landing');
 // The trail stays open to a ride (the easel's colliders, with a ride's 0.8 m radius, never touch a trail point).
 const {blocked}=load('lib/town/simulation.ts');for(const line of SI.SUMMIT_PATHS)for(const q of line)assert(!blocked(q.x,q.z,easelObstacles,.8),'the trail is never blocked');
});

await ok('the static prop: batched island tools, colliders for easel, stool and table',()=>{
 assert(globalThis.__easelMeshes>0,'pieces built');assert.equal(easelObstacles.length,3,'three colliders: stool, table, easel');
 const src=read('lib/town/paintEaselWorld.ts');assert(!/new T\.Mesh\(|Material\(|scene\.add|requestAnimationFrame/.test(src),'only the island\'s batched box/cylinder/put tools: no meshes, materials or loops of its own');
 assert(/(?:\(yield\* )?buildPaintEasel(?:__steps)?\(\{box,cylinder,put,obstacles\}\)/.test(read('lib/town/world.ts')),'built inside buildTown with the shared tools');
 const C=E.canvasPose(s);assert(C.nx*s.fx+C.nz*s.fz<0&&C.ny>0,'the painted face looks back at the painter (and a little up), the easel faces the view');
 assert(Math.abs(C.w/C.h-E.PAINT_W/E.PAINT_H)<1e-9,'the board has the painting\'s 4:3 shape');
});

await ok('painting maths: palette, sizes, stamps, flood fill, bounded undo',()=>{
 assert.equal(E.PAINT_PALETTE.length,12,'twelve colours');for(const c of E.PAINT_PALETTE)assert(/^#[0-9a-f]{6}$/.test(c.hex)&&c.name);
 for(const id of ['sky','sea','sand','grass','sunset','pink','foam','ink'])assert(E.PAINT_PALETTE.some(c=>c.id===id),'has '+id);
 assert.deepEqual(E.PAINT_TOOLS.map(t=>t.id),['brush','water','fill','eraser','pick']);
 assert(E.brushRadius('brush',0)<E.brushRadius('brush',1)&&E.brushRadius('brush',1)<E.brushRadius('brush',2),'three sizes');
 assert(E.brushRadius('water',1)>E.brushRadius('brush',1)&&E.BRUSH.water.alpha<.2,'watercolour: wider, low opacity');
 // Stamps: even spacing across calls (the carry), none lost on a slow stroke.
 let carry=0,pts=[],a={x:0,y:0};for(let i=1;i<=50;i++){const b={x:i*.7,y:0},r=E.stampsAlong(a,b,4,carry);carry=r.carry;pts.push(...r.points);a=b;}
 assert(pts.length>=8&&pts.length<=9,'35 px at 4 px spacing: ~8 stamps');for(let i=1;i<pts.length;i++)assert(Math.abs(pts[i].x-pts[i-1].x-4)<1e-9,'even spacing');
 // Flood fill: fills the enclosed region only, with tolerance; filling with the same colour does nothing.
 const w=8,h=6,d=new Uint8ClampedArray(w*h*4);const px=(x,y,c)=>{const i=(y*w+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=c[3];};
 for(let y=0;y<h;y++)px(4,y,[0,0,0,255]);// a wall down the middle
 px(1,1,[20,0,0,10]);// near-transparent speck within tolerance
 const n=E.floodFill(d,w,h,0,0,[63,191,180,255]);assert.equal(n,4*h,'the left half only');
 assert.equal(d[(1*w+1)*4],63,'the near-colour speck is filled too (tolerance)');assert.equal(d[(0*w+6)*4+3],0,'the right half untouched');
 assert.equal(E.floodFill(d,w,h,0,0,[63,191,180,255]),0,'same colour: no change');assert.equal(E.floodFill(d,w,h,-1,0,[1,2,3,255]),0,'off the canvas: nothing');
 const u=E.createUndo(3);for(let i=1;i<=5;i++)u.push(i);assert.equal(u.size,3,'bounded');assert.equal(u.pop(),5);assert.equal(u.pop(),4);assert.equal(u.pop(),3);assert.equal(u.pop(),null);
 assert(E.UNDO_LIMIT>=5&&E.UNDO_LIMIT<=10,'a handful of undo steps (each a 512×384 snapshot, ~0.8 MB)');
 assert.equal(E.rgbToHex(...Object.values(E.hexToRgb('#3fbfb4'))),'#3fbfb4');
});

await ok('the save: newest first, ≤ 5, under the budget, junk refused, a full device handled',()=>{
 const img=n=>'data:image/webp;base64,'+'A'.repeat(n);
 let sv=E.emptyPaintSave();for(let i=0;i<7;i++){const r=E.addPainting(sv,{id:'p-'+i,at:1000+i,img:img(1000)});assert(r.added);sv=r.save;}
 assert.deepEqual(sv.items.map(p=>p.id),['p-6','p-5','p-4','p-3','p-2'],'the newest five, newest first');
 // Bigger pictures: the oldest rotate out until the total fits.
 let big=E.emptyPaintSave();for(let i=0;i<5;i++)big=E.addPainting(big,{id:'b-'+i,at:i,img:img(80*1024)}).save;
 assert(E.paintSaveBytes(big)<=E.PAINT_BUDGET.totalBytes,'under the total budget');assert.equal(big.items[0].id,'b-4','the newest kept');assert(big.items.length<5,'the oldest rotated out');
 assert.equal(E.addPainting(sv,{id:'x',at:9,img:img(E.PAINT_BUDGET.itemBytes)}).added,false,'a picture over the per-item budget is refused');
 assert.equal(E.addPainting(sv,{id:'x',at:9,img:'javascript:alert(1)'}).added,false,'not a picture: refused');
 assert.equal(E.addPainting(sv,{id:'BAD ID',at:9,img:img(10)}).added,false,'a bad id: refused');
 assert.deepEqual(E.sanitizePaintSave({items:[{id:'a',at:1,img:img(10)},{id:'a',at:2,img:img(10)},{id:'b',at:'x',img:img(10)},{id:'c',at:3,img:'data:text/html;base64,AA'},null,5]}).items.map(p=>p.id),['a'],'junk dropped, duplicates once');
 assert.deepEqual(E.sanitizePaintSave('junk'),E.emptyPaintSave());
 // Storage: read/write round trip; a full device drops the oldest and still saves the newest; a broken read is an empty save.
 const mem=new Map(),store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 assert.deepEqual(E.writePaintings(sv,store),sv);assert.deepEqual(E.readPaintings(store).items.map(p=>p.id),sv.items.map(p=>p.id));
 const full={getItem:()=>null,setItem:(k,v)=>{if(v.length>3000)throw new Error('QuotaExceededError');mem.set('full',v);}};
 const stored=E.writePaintings(sv,full);assert(stored&&stored.items.length===2&&stored.items[0].id==='p-6','full: the oldest dropped until it fits');
 assert.equal(E.writePaintings(sv,{getItem:()=>null,setItem:()=>{throw new Error('blocked');}}),null,'storage blocked: nothing (no throw)');
 assert.deepEqual(E.readPaintings({getItem:()=>{throw new Error('x');},setItem(){}}),E.emptyPaintSave());
 assert(/^p-[a-z0-9]+-[a-z0-9]+$/.test(E.newPaintingId(Date.now(),.5)));
});

await ok('the key is DEVICE-only: never synced, never sent',()=>{
 const S=load('lib/saves/snapshot.ts');assert.equal(E.PAINT_SAVE_KEY,'fi2-paintings-v1');
 assert(S.DEVICE_KEYS.includes(E.PAINT_SAVE_KEY),'in DEVICE_KEYS');assert(!S.SYNC_KEYS.includes(E.PAINT_SAVE_KEY)&&!S.isSyncKey(E.PAINT_SAVE_KEY),'never synced');
 const doc=read('docs/accounts-design.md'),b=doc.slice(doc.indexOf('**B. Device preferences'),doc.indexOf('**C. Never synced**'));assert(b.includes('`fi2-paintings-v1`'),'docs/accounts-design.md table B');
 // A snapshot of a device with paintings never carries them.
 const mem=new Map([[E.PAINT_SAVE_KEY,'{"version":1,"items":[]}'],['fi2-telescope-v1','{}']]),port={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k),get length(){return mem.size;},key:i=>[...mem.keys()][i]??null};
 assert(!(E.PAINT_SAVE_KEY in S.buildSnapshot(port,Date.now()).keys),'not in a save snapshot');
 for(const f of ['lib/town/paintEasel.ts','lib/graphics/paintEasel.ts','components/PaintEasel.tsx','components/PaintEaselStudio.tsx'])assert(!/fetch\(|sendBeacon|XMLHttpRequest/.test(read(f)),f+': no network');
});

await ok('the painting framing: the board large in the foreground (phone: lower middle; wide: lower left), the view open above',()=>{
 const T3=require('three');
 const frame=(W,H)=>{const P=E.easelPaintCamera(s,W/H),cam=new T3.PerspectiveCamera(P.fov,W/H,.35,1300);cam.position.set(P.x,P.y,P.z);
  cam.lookAt(P.x+Math.sin(P.yaw)*Math.cos(P.pitch),P.y+Math.sin(P.pitch),P.z+Math.cos(P.yaw)*Math.cos(P.pitch));cam.updateMatrixWorld();cam.updateProjectionMatrix();
  const C=E.canvasPose(s),n=new T3.Vector3(C.nx,C.ny,C.nz),r=new T3.Vector3(s.rx,0,s.rz),u=new T3.Vector3().crossVectors(n,r).normalize();
  let l=1,rt=-1,t=-1,b=1;for(const [a,c] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const p=new T3.Vector3(C.x,C.y,C.z).addScaledVector(r,a*C.w/2).addScaledVector(u,c*C.h/2).project(cam);
   assert(p.z>-1&&p.z<1,'the board is inside the near/far planes');l=Math.min(l,p.x);rt=Math.max(rt,p.x);t=Math.max(t,p.y);b=Math.min(b,p.y);}
  // Screen fractions (0 top/left … 1 bottom/right).
  const sq=load('lib/town/venues.ts').ISLAND_SQUARE,isl=new T3.Vector3(sq.x,3,sq.z).project(cam);
  // The horizon: a point far out along the view direction, level with the eye.
  const hz=new T3.Vector3(P.x+Math.sin(P.yaw)*1000,P.y,P.z+Math.cos(P.yaw)*1000).project(cam);
  return {left:(l+1)/2,right:(rt+1)/2,top:(1-t)/2,bottom:(1-b)/2,P,island:{x:(isl.x+1)/2,y:(1-isl.y)/2},horizon:(1-hz.y)/2};};
 const ph=frame(390,844);
 assert(ph.right-ph.left>=.8,`phone: the board spans most of the width (${(ph.right-ph.left).toFixed(2)})`);
 assert(Math.abs((ph.left+ph.right)/2-.5)<.02,'phone: centred');
 assert(ph.bottom<=.9&&ph.bottom>=.84,`phone: its lower edge just above the one-row tray (${ph.bottom.toFixed(2)})`);
 assert(ph.top>=.5,`phone: the upper half is the view (${ph.top.toFixed(2)})`);
 assert(ph.island.y>.15&&ph.island.y<ph.top&&ph.island.x>.3&&ph.island.x<.7,'phone: the main island in view above the board');
 const dk=frame(1440,900);
 assert(dk.left>=.05&&dk.right<=.55,`desktop: the board on the left (${dk.left.toFixed(2)}–${dk.right.toFixed(2)})`);
 assert(dk.bottom<=.93&&dk.top>=.3,'desktop: in the lower part');
 assert(dk.island.y<dk.top&&dk.island.x>.35&&dk.island.x<.75,'desktop: the main island in view, beside and above the board');
 for(const f of [ph,dk])assert(f.P.y>SI.summitGround(f.P.x,f.P.z)+.6,'the eye is above the ground');
 // Less skyline (Oct 15 2026): the horizon high on the screen, the sky a band at the top, the island just under it.
 assert(ph.horizon>=.22&&ph.horizon<=.3,`phone: the horizon in the top ~25–30% (${ph.horizon.toFixed(3)}; was 0.38)`);
 assert(dk.horizon>=.2&&dk.horizon<=.3,`desktop: the horizon in the top ~20–30% (${dk.horizon.toFixed(3)}; was 0.29)`);
 assert(ph.island.y>ph.horizon&&ph.island.y-ph.horizon<.12,'phone: the main island just under the horizon, above the board');
 // Just look: a little more sky than painting, much less than before (the horizon was 0.45 down a phone).
 for(const [W,H,max] of [[390,844,.36],[1440,900,.36]]){const fov=E.easelFov(W/H,1),L=E.easelCamera(s,fov),cam=new T3.PerspectiveCamera(fov,W/H,.35,1300);cam.position.set(L.x,L.y,L.z);
  cam.lookAt(L.x+Math.sin(L.yaw)*Math.cos(L.pitch),L.y+Math.sin(L.pitch),L.z+Math.cos(L.yaw)*Math.cos(L.pitch));cam.updateMatrixWorld();
  const hz=new T3.Vector3(L.x+Math.sin(L.yaw)*1000,L.y,L.z+Math.cos(L.yaw)*1000).project(cam),y=(1-hz.y)/2;
  assert(y>=.25&&y<=max,`Just look ${W}×${H}: the horizon at ${y.toFixed(3)} of the screen`);}
 // The view snapshot (trace and the styles): a 4:3 crop with the horizon ~20% from its top (was ~42%).
 for(const a of [390/844,1440/900]){const V=E.easelViewCamera(s,a),tanV=Math.tan(V.fov*Math.PI/360),cropTan=Math.tan(E.VIEW_SHOT.halfDeg*Math.PI/180)/(E.PAINT_W/E.PAINT_H);
  const y=.5-Math.tan(-V.pitch)/cropTan/2;assert(Math.abs(y-E.VIEW_SHOT.horizon)<1e-9&&y<=.25,`snapshot: the horizon ${y.toFixed(2)} from the top`);void tanV;}
 // The trace camera stands in front of the easel (the easel behind it), facing the view.
 const V=E.easelViewCamera(s,390/844);assert((V.x-s.x)*s.fx+(V.z-s.z)*s.fz>0,'trace: in front of the easel');
 assert.deepEqual(E.boardToPaper(0,0,1,.75),{x:E.PAINT_W/2,y:E.PAINT_H/2});assert.deepEqual(E.boardToPaper(-.5,.375,1,.75),{x:0,y:0},'top left is the paper\'s (0, 0)');
});

await ok('3D runtime: seat, the board is the paper, strokes map to its UVs, one upload per frame while painting, none at rest, Just look, Done',async()=>{
 const {env,T:T3,load:rl}=await runtime();
 const rt=rl('lib/graphics/paintEasel.ts'),store=rl('lib/town/paintEaselStore.ts');
 globalThis.Image=class{set src(v){this._s=v;this.onload&&this.onload();}get src(){return this._s;}};
 const scene=new T3.Scene(),camera=new T3.PerspectiveCamera(40,390/844,1,500);camera.position.set(s.x+18,s.ground+23,s.z+30);camera.lookAt(s.x,s.ground,s.z);camera.updateMatrixWorld();
 // The renderer stub: renders count, and a read-back of our own render target (the view fixture, bottom row first as WebGL gives
 // it). The first `blankReads` read-backs come back uniform (the scene not drawn yet), to see the capture reject and retry them.
 let renders=0,wakes=0,reads=0,blankReads=0,targetsSet=[];
 const viewFx=fixture(E.VIEW_W,E.VIEW_H);
 const renderer={domElement:{width:390,height:844,getBoundingClientRect:()=>({left:0,top:0,width:390,height:844})},render:()=>{renders++;},
  getRenderTarget:()=>null,setRenderTarget(t){targetsSet.push(t);},getSize(v){v.x=390;v.y=844;return v;},
  readRenderTargetPixels(rt,x,y,w,h,buf){reads++;if(reads<=blankReads){buf.fill(200);return;}
   if(w===E.VIEW_W&&h===E.VIEW_H){for(let row=0;row<h;row++)buf.set(viewFx.data.subarray((h-1-row)*w*4,(h-row)*w*4),row*w*4);}else buf.fill(120);}};
 const player=new T3.Group();scene.add(player);
 // Canvases that hold pixels enough for the style filter (a fixture view, and the pictures it makes).
 const fx=fixture(E.PAINT_W,E.PAINT_H);
 document.createElement=()=>{const c={width:0,height:0};const g=new Proxy({getImageData:(x,y,w,h)=>({data:fx.data.slice(0,w*h*4),width:w,height:h}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),putImageData(img){c.pixels=img;}},
  {get:(o,k)=>k in o?o[k]:k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});c.getContext=()=>g;return c;};
 globalThis.performance??={now:()=>Date.now()};
 const easel=rt.createPaintEasel(scene,renderer,{wake:()=>{wakes++;},player:()=>player});const before=scene.children.length;
 const btn={hidden:true,dataset:{},style:{}};
 const ctx=(x,z,extra={})=>({x,z,onGround:true,canEnter:true,camera,width:390,height:844,focusKey:null,ui:()=>btn,place(){},hide(e,h){e.hidden=h;},...extra});
 await env.watchTimers(async()=>{for(let i=0;i<100;i++){easel.update(ctx(120,40));easel.applyCamera(camera,1/30,false);}});
 assert.equal(env.counts.raf+env.counts.timeout+env.counts.interval,0,'idle: no rAF or timers');assert.equal(scene.children.length,before,'idle: nothing added');
 assert.equal(easel.update(ctx(120,40)),null,'off Summit Isle: nothing (one compare)');assert.equal(easel.frameMs,0);assert.equal(easel.focused,false);
 const st=easel.stand;
 assert.equal(easel.update(ctx(st.x,st.z))?.key,'easel','"Paint the view" wants the focus beside the easel');
 assert.equal(easel.update(ctx(s.x+E.EASEL_REACH+1,s.z)),null,'not from further away');
 assert.equal(easel.update(ctx(st.x,st.z,{onGround:false})),null,'not while flying');
 easel.update(ctx(st.x,st.z,{focusKey:'telescope'}));assert.equal(btn.hidden,true,'another prompt has the focus: hidden');
 easel.update(ctx(st.x,st.z,{focusKey:'easel'}));assert.equal(btn.hidden,false,'Paint the view shows');
 // Sit down: the paper is the easel's board.
 store.easelActions.open();const view=store.easelStore.get();assert(view.seated&&easel.seated,'seated');assert(wakes>0,'wakes the island loop');
 assert(view.sheet&&view.sheet.width===E.PAINT_W&&view.sheet.height===E.PAINT_H,'the paper canvas (512×384) for the UI to paint into');
 const board=scene.getObjectByName('paint-easel-board');assert(board,'the board quad');assert.equal(scene.children.filter(c=>c.name==='paint-easel-board').length,1,'one quad');
 const tex=board.material.map;assert(tex&&tex.isCanvasTexture,'its texture is a canvas');assert(tex.image.width>=512&&tex.image.width<=768,'crisp but cheap (512–768 px)');
 assert(board.material.isMeshBasicMaterial&&board.material.toneMapped===false,'seated: the paint\'s true colours');
 assert(env.counts.events.some(e=>e==='fi2-vending-cue:category'),'a soft cue');
 const input={x:1,z:0,kick:true,juggle:true,shotPower:.4};assert.equal(easel.holdPlayer(input),true);assert.equal(input.kick,false);assert.equal(input.shotPower,0);
 assert.equal(easel.update(ctx(st.x,st.z,{focusKey:'easel'})),null,'no prompt while seated');assert.equal(btn.hidden,true);
 assert.equal(store.easelActions.hit(195,600),null,'no painting before the camera arrives');
 await env.watchTimers(async()=>{for(let i=0;i<20;i++)easel.applyCamera(camera,1/30,false);});
 assert(!easel.focused&&store.easelStore.get().arrived===false,'still easing in');assert.equal(renders,0,'no snapshot before arriving');
 blankReads=2;// the first two snapshots come back uniform (nothing drawn yet): rejected, taken again on the next frames
 await env.watchTimers(async()=>{for(let i=0;i<60;i++)easel.applyCamera(camera,1/30,false);});
 assert.equal(env.counts.raf+env.counts.timeout+env.counts.interval,0,'seated: no loops of its own');
 assert(store.easelStore.get().arrived&&easel.focused,'arrived: Town\'s focus mode holds the background still');
 assert.equal(easel.capture.tries,3,'two blank snapshots rejected, the third accepted');assert(easel.capture.ok&&easel.capture.spread>PS.CAPTURE_MIN_SPREAD,'the accepted snapshot has a real spread');
 assert(targetsSet.length>=4&&targetsSet.filter(t=>t&&t.isWebGLRenderTarget).every(t=>t.isXRRenderTarget===true&&t.texture.colorSpace==='srgb'&&t.texture.internalFormat==='RGBA8'&&t.samples===4),'rendered into an offscreen target that three treats like the screen (tone mapping, sRGB), multisampled');
 assert(targetsSet[targetsSet.length-1]===null,'the render target is reset to the screen afterwards');
 const P=E.easelPaintCamera(s,390/844);assert(camera.position.distanceTo(new T3.Vector3(P.x,P.y,P.z))<1e-6,'the camera at the painting framing');
 const dir=new T3.Vector3();camera.getWorldDirection(dir);assert(dir.x<-.85&&dir.y<-.2&&dir.y>-.45,'looking out west over the sea, tilted down to the scenery (little sky)');
 assert.equal(camera.far,E.EASEL_CAMERA.far,'a longer far plane (the main island is ~500 m away)');assert(camera.near<.5,'a near plane in front of the board');
 assert(!camera.view||!camera.view.enabled,'no view offset (the tray is slim)');
 assert.equal(player.visible,false,'the painter is hidden (the camera stands at their head)');
 assert.equal(renders,4,'two blank tries (one view render each), then the view and the screen: four renders, never the drawing buffer');
 const cap=store.easelStore.get().capture;assert(cap&&cap.view&&cap.rect.height===844,'the snapshots');
 assert(cap.view.width===E.VIEW_W&&cap.view.height===E.VIEW_H&&E.VIEW_W>=1024,'the view snapshot at 1024×768 (the styles\' source)');
 assert(easel.snapshot===cap.view,'the snapshot is the view canvas');
 const rtSrc0=read('lib/graphics/paintEasel.ts');assert(!/drawImage\(renderer\.domElement/.test(rtSrc0)&&/readRenderTargetPixels\(/.test(rtSrc0),'the capture reads back its own target, not the WebGL canvas');
 const br=store.easelStore.get().boardRect;assert(br&&br.right-br.left>300&&br.bottom<844*.9&&br.top>844*.5,'where the board sits on screen');
 // Strokes map to the board's UVs: a paper point, placed on the board in 3D and projected to the screen, hits back to itself.
 const C=E.canvasPose(s),n=new T3.Vector3(C.nx,C.ny,C.nz),r=new T3.Vector3(s.rx,0,s.rz),u=new T3.Vector3().crossVectors(n,r).normalize(),w=C.w,h=C.h;
 const onScreen=(px,py)=>{const p=new T3.Vector3(C.x,C.y,C.z).addScaledVector(n,.0205).addScaledVector(r,(px/E.PAINT_W-.5)*w).addScaledVector(u,(.5-py/E.PAINT_H)*h).project(camera);
  return {x:(p.x+1)/2*390,y:(1-p.y)/2*844};};
 for(const [px,py] of [[256,192],[40,30],[480,350],[100,300],[400,60]]){const q=onScreen(px,py),hit=store.easelActions.hit(q.x,q.y);
  assert(hit&&Math.abs(hit.x-px)<.5&&Math.abs(hit.y-py)<.5&&hit.inside,`paper (${px}, ${py}) ⇄ screen (${q.x.toFixed(0)}, ${q.y.toFixed(0)}) ⇄ ${hit&&hit.x.toFixed(1)}, ${hit&&hit.y.toFixed(1)}`);}
 const lt=onScreen(0,0),rb=onScreen(E.PAINT_W,E.PAINT_H);assert(lt.x<rb.x&&lt.y<rb.y,'the paper\'s top left is the board\'s top left on screen (not mirrored)');
 const sky=store.easelActions.hit(195,120);assert(!sky||!sky.inside,'a tap on the sky is not on the board');
 // The texture uploads only while painting: none at rest, one per island frame however many strokes arrive.
 const v0=tex.version;await env.watchTimers(async()=>{for(let i=0;i<40;i++)easel.applyCamera(camera,1/20,false);});
 assert.equal(tex.version,v0,'at rest: no uploads');assert.equal(renders,4,'…and no more snapshots');assert.equal(easel.still(true),true,'at rest: the loop may sleep');
 const rev=easel.revision,w0=wakes;store.easelActions.painted();store.easelActions.painted();store.easelActions.painted();
 assert(easel.revision!==rev&&wakes>w0,'painting wakes the island (a new sleep key)');assert.equal(easel.still(true),false,'paper waiting: draw a frame');assert.equal(tex.version,v0,'nothing uploads outside the island\'s frame');
 easel.applyCamera(camera,1/20,false);assert.equal(tex.version,v0+1,'one upload for the frame');assert.equal(easel.still(true),true,'then still again');
 for(let i=0;i<10;i++)easel.applyCamera(camera,1/20,false);assert.equal(tex.version,v0+1,'nothing more until the next stroke');
 // The pink button: each style change is one upload on the next frame; an art style is one filter run, cached; none per frame.
 assert.equal(store.easelStore.get().style,'off');assert.equal(store.easelStore.get().layer,null,'Blank paper: no picture');
 store.easelActions.style('trace');easel.applyCamera(camera,1/20,false);assert.equal(tex.version,v0+2,'trace on: one upload');
 assert.equal(store.easelStore.get().layer,null,'Trace: a guide, no picture (not saved)');assert.equal(easel.styleRuns,0,'Trace: no filter');
 store.easelActions.style('trace');easel.applyCamera(camera,1/20,false);assert.equal(tex.version,v0+2,'trace already on: none');
 let ver=tex.version;const runs=[];
 for(const id of ['pastel','watercolour','sketch','oil','comic','dots']){const r0=easel.styleRuns;
  await env.watchTimers(async()=>{store.easelActions.style(id);});
  assert.equal(easel.styleRuns,r0+1,id+': one filter run');assert.equal(easel.style,id);
  const view=store.easelStore.get();assert(view.style===id&&view.layer&&view.layer.width===E.PAINT_W&&view.layer.height===E.PAINT_H,id+': its picture, scaled to the paper\'s size');
  assert(typeof easel.styleMs[id]==='number','its run time is kept');
  runs.push(view.layer);assert.equal(tex.version,ver,id+': nothing uploads outside the island\'s frame');
  await env.watchTimers(async()=>{for(let i=0;i<30;i++)easel.applyCamera(camera,1/20,false);});ver++;
  assert.equal(tex.version,ver,id+': one upload, then nothing per frame');assert.equal(easel.styleRuns,r0+1,id+': no filter per frame');
  assert.equal(easel.still(true),true,id+': at rest, the loop may sleep');}
 assert.equal(env.counts.raf+env.counts.timeout+env.counts.interval,0,'styles: no loops or timers');
 assert.equal(new Set(runs).size,6,'a picture per style');
 // Round the cycle again: cached, no filter runs.
 const rAll=easel.styleRuns;for(const id of ['off','trace','pastel','watercolour','sketch','oil','comic','dots'])store.easelActions.style(id);
 assert.equal(easel.styleRuns,rAll,'cycling round again reuses the pictures');store.easelActions.style('off');easel.applyCamera(camera,1/20,false);
 assert.equal(easel.frameMs,1000/20,'the 20 fps idle cap while seated');
 assert.equal(easel.still(false),false,'water and life still move: keep drawing at 20 fps');
 // Just look: the tray goes, the camera pulls back to the full view and drifts gently (not with reduced motion); no painting.
 store.easelActions.setMode('look');assert.equal(store.easelStore.get().mode,'look');assert.equal(store.easelActions.hit(195,600),null,'no painting in Just look');
 for(let i=0;i<120;i++)easel.applyCamera(camera,1/20,false);
 const L=E.easelCamera(s);assert(camera.position.distanceTo(new T3.Vector3(L.x,L.y,L.z))<1e-3,'back at the full view');
 const q0=camera.quaternion.clone();for(let i=0;i<60;i++)easel.applyCamera(camera,1/20,false);
 assert(camera.quaternion.angleTo(q0)>1e-4,'a slow drift');assert.equal(easel.still(true),false,'drifting: keep drawing (at 20 fps)');
 const q2=camera.quaternion.clone();easel.applyCamera(camera,1/20,true);easel.applyCamera(camera,1/20,true);const q3=camera.quaternion.clone();easel.applyCamera(camera,1/20,true);assert(camera.quaternion.angleTo(q3)<1e-9,'reduced motion: no drift');void q2;
 assert.equal(easel.still(true),true,'reduced motion in Just look: still, may sleep');
 store.easelActions.setMode('paint');for(let i=0;i<120;i++)easel.applyCamera(camera,1/30,false);assert.equal(renders,4,'back to painting, same screen: the snapshots are reused');
 assert(camera.position.distanceTo(new T3.Vector3(P.x,P.y,P.z))<1e-3,'back at the board');
 // Done: the UI saves (and hangs the new painting), then leaves: the board keeps the painting, lit like the world.
 store.easelActions.hang('data:image/webp;base64,AAAA');store.easelActions.exit();assert(!store.easelStore.get().seated&&!easel.seated);
 assert.equal(store.easelStore.get().style,'off','the style resets for the next seat');
 assert.equal(easel.holdPlayer({x:0,z:0,kick:true,juggle:false}),false,'free to walk');
 assert(board.visible&&board.material.isMeshLambertMaterial,'the painting stays on the easel in the world');
 for(let i=0;i<40;i++){camera.position.set(s.x+18,s.ground+23,s.z+30);camera.lookAt(s.x,s.ground,s.z);easel.applyCamera(camera,1/30,false);}
 assert.equal(camera.fov,40,'the normal FOV is back');assert.equal(camera.far,500,'and the far plane');assert.equal(camera.near,1,'and the near plane');
 assert.equal(easel.frameMs,0,'no cap after leaving');assert.equal(easel.focused,false,'focus mode off');
 const v1=tex.version;await env.watchTimers(async()=>{for(let i=0;i<60;i++){easel.update(ctx(st.x,st.z));easel.applyCamera(camera,1/30,false);}});
 assert.equal(tex.version,v1,'after leaving: no uploads');assert.equal(env.counts.raf+env.counts.timeout+env.counts.interval,0,'and no loops');
 // My paintings: "Hang on easel" shows another one; deleting the last leaves a bare board.
 store.easelActions.hang('data:image/webp;base64,BBBB');assert(board.visible,'hung: the easel shows it');
 store.easelActions.hang(null);assert.equal(board.visible,false,'none left: a bare board');
 store.easelActions.hang('data:image/webp;base64,CCCC');assert(board.visible,'the next newest hangs again');
 easel.dispose();assert.equal(scene.children.length,before,'nothing left behind');
});

await ok('picture styles: the cycle order, each a distinct picture, deterministic, the paper\'s size',()=>{
 assert.deepEqual(PS.PAINT_STYLES.map(x=>x.id),['off','trace','pastel','watercolour','sketch','oil','comic','dots'],'Blank paper, Trace, Pastel, Watercolour, Sketch, then Oil, Comic and Dots');
 let id='off';const seen=[];for(let i=0;i<8;i++){seen.push(id);id=PS.nextPaintStyle(id);}assert.equal(id,'off','round to Blank paper');assert.equal(new Set(seen).size,8);
 assert.deepEqual(PS.PAINT_STYLES.map(x=>x.layer),['none','guide','picture','picture','picture','picture','picture','picture'],'Trace a guide; the art styles a picture');
 for(const x of PS.PAINT_STYLES)assert(x.name&&x.name.length<=12,'a short name for the label: '+x.name);
 const W=1024,H=768,src=fixture(W,H),out={};// the capture's size: the rule for the styles' working sizes holds
 assert.equal(PS.applyPaintStyle('off',src),null);assert.equal(PS.applyPaintStyle('trace',src),null);
 const diff=(a,b)=>{let d=0;for(let i=0;i<a.length;i+=4)d+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return d/(a.length/4)/3;};
 const sat=d=>{let t=0;for(let i=0;i<d.length;i+=4)t+=Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2]);return t/(d.length/4);};
 const mean=d=>{let t=0;for(let i=0;i<d.length;i+=4)t+=d[i]+d[i+1]+d[i+2];return t/(d.length/4)/3;};
 // Compared at the source's size (a style may work at a whole-number fraction of it: the board shows 512×384 anyway).
 const atSize=(r,w,h)=>{if(r.width===w&&r.height===h)return r.data;const d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=((Math.floor(y*r.height/h))*r.width+Math.floor(x*r.width/w))*4,i=(y*w+x)*4;d[i]=r.data[j];d[i+1]=r.data[j+1];d[i+2]=r.data[j+2];d[i+3]=r.data[j+3];}return d;};
 const sizes={};
 for(const x of PS.PAINT_STYLES.filter(x=>x.layer==='picture')){const r=PS.applyPaintStyle(x.id,src);
  assert(r&&r.width>0&&Math.abs(r.width/r.height-W/H)<.02&&W%r.width===0&&r.width>=W/2,x.id+': the source\'s shape, at its size or half of it');for(let i=3;i<r.data.length;i+=4)assert.equal(r.data[i],255,x.id+': opaque');
  assert.deepEqual(r.data,PS.applyPaintStyle(x.id,src).data,x.id+': the same every time (seeded)');
  out[x.id]=atSize(r,W,H);sizes[x.id]=r.width;assert(diff(out[x.id],src.data)>14,`${x.id}: far from the photo (${diff(out[x.id],src.data).toFixed(1)})`);}
 assert(sizes.sketch===W&&sizes.comic===W&&sizes.dots===W,'the edge styles keep the full size (clean lines, round dots)');
 assert(sizes.pastel===W/2&&sizes.watercolour===W/2&&sizes.oil===W/2,'the soft styles work at half size (cost)');
 const ids=Object.keys(out);for(let i=0;i<ids.length;i++)for(let j=i+1;j<ids.length;j++){const d=diff(out[ids[i]],out[ids[j]]);assert(d>12,`${ids[i]} vs ${ids[j]}: distinct pictures (${d.toFixed(1)})`);}
 // Each reads as its style: pastel lighter and softer, sketch nearly grey on cream, comic with black ink, dots on cream paper.
 assert(mean(out.pastel)>mean(src.data)+10&&sat(out.pastel)<sat(src.data),'pastel: lighter, muted');
 assert(sat(out.sketch)<sat(src.data)*.35,'sketch: graphite on paper (little colour)');
 const darkShare=d=>{let n=0;for(let i=0;i<d.length;i+=4)if(d[i]<40&&d[i+1]<40&&d[i+2]<50)n++;return n/(d.length/4);};
 assert(darkShare(out.comic)>.02,'comic: bold black outlines');assert(darkShare(out.pastel)<.005&&darkShare(out.watercolour)<.005,'pastel and watercolour: no hard black');
 const corner=(d,x,y)=>{const i=(y*W+x)*4;return [d[i],d[i+1],d[i+2]];};
 assert(corner(out.watercolour,0,H-1).every((c,k)=>Math.abs(c-[251,246,234][k])<14),'watercolour: the wash runs out before the paper\'s edge');
 assert([...Array(40).keys()].some(y=>corner(out.comic,W>>1,y).every(c=>c<=40))&&[...Array(40).keys()].some(y=>corner(out.comic,W>>1,H-1-y).every(c=>c<=40)),'comic: a thin black panel border, inset a little');
 // Posterised: few distinct colour levels per channel away from the ink.
 {let on=0,n=0;const d=out.comic;for(let i=0;i<d.length;i+=16){const l=.299*d[i]+.587*d[i+1]+.114*d[i+2];if(l<112||d[i]<=40)continue;n++;if(d[i]%51===0&&d[i+1]%51===0&&d[i+2]%51===0)on++;}assert(on/n>.85,`comic: posterised to 6 levels a channel outside the halftone and the ink (${(on/n*100).toFixed(0)}% on the grid)`);}
 // The snapshot guard: a blank or uniform capture has no spread; a real view has plenty; GPU rows are flipped and made opaque.
 assert.equal(PS.pixelSpread({data:new Uint8ClampedArray(64*48*4).fill(200),width:64,height:48}),0,'uniform: no spread');
 assert(PS.pixelSpread(src)>PS.CAPTURE_MIN_SPREAD*3,'the fixture view: a real spread');assert(PS.CAPTURE_MIN_SPREAD>=3&&PS.CAPTURE_MIN_SPREAD<=12);
 {const raw=new Uint8Array([1,2,3,0, 4,5,6,0, 7,8,9,0, 10,11,12,0]),dst=new Uint8ClampedArray(16);PS.flipRows(raw,dst,2,2);assert.deepEqual([...dst],[7,8,9,255,10,11,12,255,1,2,3,255,4,5,6,255],'rows flipped, opaque');}
 assert(sat(out.oil)>sat(src.data)*.9&&sat(out.comic)>sat(src.data)*.9,'oil and comic keep their colour');
});

await ok('the style picture is saved with the paint (what you see is what you save); Trace is not',()=>{
 const ui=(read('components/PaintEasel.tsx')+read('components/PaintEaselStudio.tsx')).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');
 assert(/const composed=useCallback\(\(withPaper=true\)=>\{[^]*?g\.fillRect\(0,0,PAINT_W,PAINT_H\);\}if\(layer\)g\.drawImage\(layer,0,0,PAINT_W,PAINT_H\);g\.drawImage\(sheet,0,0\);return out;\}/.test(ui),'paper, then the style picture, then the paint');
 assert(/const doSave=useCallback\(\(\)=>\{const out=composed\(\);/.test(ui),'Save encodes that composite');
 assert(/const layer=v\.layer;/.test(ui),'the picture is the runtime\'s (null for Blank paper and Trace)');
 const rtSrc=read('lib/graphics/paintEasel.ts');assert(/if\(style==='trace'&&viewCanvas\)\{g\.globalAlpha=TRACE_ALPHA;[^}]*\}\s*else if\(layer\)g\.drawImage\(layer,0,0,PAINT_W,PAINT_H\);\s*if\(sheet\)g\.drawImage\(sheet,0,0\);/.test(rtSrc),'the board shows the same layers in the same order');
 assert(PS.TRACE_ALPHA>0&&PS.TRACE_ALPHA<.5,'Trace stays faint');
 // The paint is never altered by a style: the style is its own layer, the eraser only takes off paint.
 assert(!/sheet[^;\n]*(putImageData|drawImage)\(\s*layer/.test(rtSrc)&&!/styled[^;\n]*sheet/.test(rtSrc),'the runtime never draws a style into the paint');
 assert(/region\?floodFill\(region\.data,PAINT_W,PAINT_H,h\.x,h\.y,\[r,G,b,255\],undefined,img\.data\)/.test(ui),'fill over a picture: the shape you see, painted into your paint');
 // floodFill with a target: the region from one buffer, the colour into another.
 const w=6,h=2,a=new Uint8ClampedArray(w*h*4),t=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++){const i=(y*w+3)*4;a[i]=a[i+1]=a[i+2]=0;a[i+3]=255;}
 for(let i=0;i<w*h;i++)if(i%w!==3){a[i*4]=200;a[i*4+3]=255;}
 assert.equal(E.floodFill(a,w,h,0,0,[1,2,3,255],40,t),6,'the left of the line');assert.equal(t[3],255);assert.equal(t[(3)*4+3],0,'not past the line');assert.equal(a[0],200,'the picture untouched');
});

await ok('My paintings: hang on easel, delete (the easel shows the next newest or a bare board), the device-only line',()=>{
 const img=n=>'data:image/webp;base64,'+'A'.repeat(n);
 let sv=E.emptyPaintSave();for(let i=0;i<3;i++)sv=E.addPainting(sv,{id:'p-'+i,at:100+i,img:img(10+i)}).save;
 assert.equal(E.hungPainting(sv).id,'p-2','unset: the newest hangs on the easel');
 sv=E.hangPainting(sv,'p-0');assert.equal(sv.hung,'p-0');assert.equal(E.hungPainting(sv).id,'p-0','Hang on easel: that one');
 assert.equal(E.hangPainting(sv,'nope'),sv,'not in the save: refused');
 sv=E.addPainting(sv,{id:'p-3',at:200,img:img(20)}).save;assert.equal(E.hungPainting(sv).id,'p-0','a new save keeps the hung one (the UI hangs a fresh save itself)');
 const kept=E.removePainting(sv,'p-2');assert.equal(kept.hung,'p-0','deleting another keeps the hung one');assert.deepEqual(kept.items.map(p=>p.id),['p-3','p-1','p-0']);
 const gone=E.removePainting(sv,'p-0');assert.equal(gone.hung,undefined,'deleting the hung one…');assert.equal(E.hungPainting(gone).id,'p-3','…the next newest hangs');
 let all=sv;for(const p of sv.items)all=E.removePainting(all,p.id);assert.equal(E.hungPainting(all),null,'none left: a bare board');
 // The hung id survives a reload and the budget, and is dropped when it names nothing.
 const mem=new Map(),store={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};E.writePaintings(sv,store);assert.equal(E.readPaintings(store).hung,'p-0','kept on reload');
 assert.equal(E.sanitizePaintSave({version:1,items:sv.items,hung:'ghost'}).hung,undefined,'a hung id naming nothing is dropped');
 let rot=E.hangPainting(E.addPainting(E.emptyPaintSave(),{id:'old',at:1,img:img(10)}).save,'old');for(let i=0;i<5;i++)rot=E.addPainting(rot,{id:'n-'+i,at:10+i,img:img(10)}).save;
 assert.equal(rot.hung,undefined,'the hung one rotated out: the newest hangs');assert.equal(E.hungPainting(rot).id,'n-4');
 // The UI: its own tray button on phones, the gallery on the desktop board, per-painting actions, delete by a second tap.
 const ui=(read('components/PaintEasel.tsx')+read('components/PaintEaselStudio.tsx')),code=ui.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');
 for(const id of ['data-easel-gallery-open','data-easel-pop="gallery"','data-easel-keep','data-easel-hang','data-easel-delete','data-easel-hung','data-easel-gallery-note','data-easel-thumb'])assert(ui.includes(id),id);
 assert(/Saved on this device · up to \$\{PAINT_BUDGET\.max\} paintings/.test(ui),'the clarity line');
 assert(/const remove=\(p:Painting\)=>\{if\(!confirmDelete\)\{setConfirmDelete\(true\);return;\}/.test(code)&&/'Delete\?'/.test(code),'delete asks for a second tap (no popup)');
 assert(/removePainting\(readPaintings\(\),p\.id\),stored=writePaintings\(next\)\?\?next;[^]*?easelActions\.hang\(hungPainting\(stored\)\?\.img\?\?null\)/.test(code),'delete: written, and the easel shows the next newest (or nothing)');
 assert(/const hang=\(p:Painting\)=>\{const stored=writePaintings\(hangPainting\(readPaintings\(\),p\.id\)\);[^]*?easelActions\.hang\(/.test(code),'Hang on easel: written and shown');
 assert(/writePaintings\(hangPainting\(r\.save,id\)\)/.test(code),'a new save hangs on the easel');
 const css=read('components/PaintEasel.module.css');assert(/\.gact\{[^}]*min-height:var\(--btn-icon\)/.test(css),'the painting actions are 44 px');
 assert(/data-easel-tray="board"[^]*?My paintings[^]*?\{gallery\}/.test(ui),'desktop: My paintings on the palette board');
});

await ok('heat and UI wiring: drawing on the board only on pointer events, no Back, Done saves, the tray, 44 px, HUD aside, counts, Town',()=>{
 const ui=(read('components/PaintEasel.tsx')+read('components/PaintEaselStudio.tsx')),code=ui.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,''),rtSrc=read('lib/graphics/paintEasel.ts').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,'');
 assert(!/setInterval|setTimeout/.test(code),'the painting UI starts no timers');
 const rafs=code.match(/requestAnimationFrame\(/g)||[];assert.equal(rafs.length,1,'one requestAnimationFrame call…');
 assert(/const move=[^;]*;[\s\S]*?if\(!s\.raf\)s\.raf=requestAnimationFrame\(flush\)/.test(code),'…only in the pointer-move handler, while a finger is down (coalesced)');
 assert(/getCoalescedEvents/.test(code)&&/cancelAnimationFrame\(s\.raf\);flush\(\)/.test(code),'coalesced points, flushed on lift');
 // The paper is the board: no separate paper canvas in the UI; the board's plane is intersected only from pointer events.
 assert(!/<canvas/.test(code),'no separate paper on screen: the easel\'s board is the paper');
 const hits=[...code.matchAll(/easelActions\.hit\(/g)].length;assert.equal(hits,2,'the board is hit-tested in two places…');
 assert(/const down=\(e:RPointerEvent[^]*?easelActions\.hit\(e\.clientX,e\.clientY\)/.test(code)&&/const move=\(e:RPointerEvent[^]*?easelActions\.hit\(q\.clientX,q\.clientY\)/.test(code),'…pointer down and pointer move only');
 assert(/onPointerDown=\{down\} onPointerMove=\{move\} onPointerUp=\{up\}/.test(code),'on the surface over the island');
 assert(!/\bhit\(/.test(rtSrc.slice(rtSrc.indexOf('return {'))),'the runtime never hit-tests per frame');
 assert(/s\.pending\.length=0;easelActions\.painted\(\);/.test(code),'one painted() per drawn frame');
 assert(/if\(boardDirty\)\{boardDirty=false;composite\(\);\}/.test(rtSrc),'the board composites and uploads only when the paper changed');
 // The pink button: a style cycler with its name shown by one CSS fade (no timers), its icon per style, 44 px.
 assert(/const cycleStyle=\(\)=>\{easelActions\.style\(nextPaintStyle\(v\.style\)\);setStyleTaps/.test(code),'the pink button cycles the styles');
 assert(/<StyleIcon id=\{v\.style\}\/>/.test(code)&&/function StyleIcon/.test(code),'an icon per style');
 assert(/\.toast\{[^}]*animation:toastOut/.test(read('components/PaintEasel.module.css')),'the style name fades by CSS');
 assert(!/\bstyleLayer\(/.test(rtSrc.slice(rtSrc.indexOf('applyCamera('))),'no style work in the per-frame camera step');
 assert.equal((rtSrc.match(/needsUpdate=true/g)||[]).length,2,'two upload sites: the paper (composite) and a saved picture');
 assert(!/preserveDrawingBuffer/.test(read('components/Town.tsx')),'no preserveDrawingBuffer on the island (the capture does not need it)');
 // No Back; Done (top right) saves unsaved work and leaves; Escape does the same.
 assert(!/BackButton/.test(ui),'no Back button');
 assert(/<DoneButton[^>]*onDone=\{done\}/.test(ui),'Done');assert(/\.done\{grid-column:3;justify-self:end\}/.test(read('components/PaintEasel.module.css')),'Done top right');
 assert(/const done=useCallback\(\(\)=>\{if\(statusRef\.current==='dirty'\)doSave\(\);easelActions\.exit\(\);\}/.test(code),'Done saves unsaved work, then leaves');
 assert(/if\(k==='escape'\)\{e\.preventDefault\(\);e\.stopPropagation\(\);done\(\);return;\}/.test(code),'Escape: the same as Done');
 assert(/data-easel-just-look/.test(ui)&&/Just look/.test(ui)&&/data-easel-look-back/.test(ui)&&/Tap to paint again/.test(ui),'Just look and the way back');
 for(const id of ['data-easel-undo','data-easel-clear','data-easel-style','data-easel-style-name','data-easel-save','data-easel-size','data-easel-gallery','data-easel-tools','data-easel-colours','data-easel-tray="row"','data-easel-tray="board"'])assert(ui.includes(id),id);
 assert(/Tap again to clear/.test(ui),'clear asks for a second tap (no popup)');
 assert(!/data-easel-card/.test(ui),'no separate painting card');
 const css=read('components/PaintEasel.module.css');
 for(const sel of ['.tool,.act','.swatch','.look','.save'])assert(new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\{[^}]*(var\\(--btn-icon\\)|var\\(--btn-height\\))').test(css),sel+' is at least 44 px');
 assert(/\.thumb\{[^}]*width:68px;height:51px/.test(css),'gallery thumbnails 68×51');
 assert(/@media \(max-width:600px\),\(pointer:coarse\)/.test(css),'the one phone query for the header anchors');
 assert(/@media \(prefers-reduced-motion:reduce\)\{[^@]*animation:none[^@]*transition:none/.test(css),'reduced motion: no animation or transition');
 assert(!/backdrop-filter/.test(css),'no backdrop blur over the live view');
 assert(/html\[data-easel=on\] \.town-app>:not\(\.town-scene\):not\(\[data-easel-ui\]\)\{visibility:hidden!important;pointer-events:none!important\}/.test(read('app/globals.css')),'the island HUD steps aside while painting');
 const ids=load('lib/analytics/countIds.ts');for(const e of ['easel_open','easel_save'])assert(load('lib/analytics/countNames.ts').SUMMIT_COUNT_EVENTS.some(([k])=>k===e),'count id su:'+e);
 assert(/countEaselOpen\(\)/.test(read('lib/graphics/paintEasel.ts'))&&/countEaselSave\(\)/.test(ui),'counted where it happens');
 assert(/paintSound\.seaStart\(\)/.test(ui)&&/paintSound\.seaStop\(\)/.test(ui)&&/paintSound\.brush\(/.test(ui),'the sea and the brush sounds');
 const town=read('components/Town.tsx')+read('lib/town/frame/focusFrame.ts');// Nov 10 2026 split: focus mode is a frame step there
 assert(/createPaintEasel\(scene,renderer,\{wake:\(\)=>wakeLoopRef\.current\(\),player:\(\)=>player\.root\}\)/.test(town),'created with a wake port');
 assert(/if\(easel\.holdPlayer\(input\.current\)\)\{velocity\.x=velocity\.z=0;return;\}/.test(town),'seated: no walking');
 assert(/const focusWanted=focusAllowed&&\(fishing\.focused\|\|easel\.focused\)/.test(town)&&/focus\.enter\(s\.x,s\.z,!easel\.focused&&/.test(town),'focus mode holds the background still (no backdrop, nothing hidden at the easel: the view is far)');
 assert(/const easelStill=!paused&&!quizWaiting&&!aimWaiting&&easel\.still\(reduced\|\|heat\.staticAmbience\)/.test(town)&&/if\(!paused&&!quizWaiting&&!aimWaiting&&!easelStill\)\{idleSince=0;/.test(town)&&/easelStill\?`easel:\$\{easel\.revision\}`/.test(town),'sleeps when nothing moves; a command wakes it');
 assert(/if\(easel\.frameMs\)\{const slot=(?:frameCapSlot|capSlot)\(now,easelSlot,Math\.max\(easel\.frameMs,heat\.frameMs\)(,FRAME_SLOT_TOLERANCE_MS,gridLate)?\);if\(slot<0\)return;easelSlot=slot;\}/.test(town),'the 20 fps cap while seated');
 assert(/easel\.applyCamera\(camera,dt,reduced\)/.test(town)&&/const easelWant=easel\.update\(/.test(town)&&/if\(easelWant\)cands\.push\(\{kind:'enter',key:easelWant\.key/.test(town),'camera, prompt and the HUD arbiter');
 assert(/easel\.dispose\(\)/.test(town)&&/<PaintEasel\/>/.test(town),'disposed; the UI mounted');
 assert(!/settingsRef\.current=[^;]*easel/i.test(town),'the island is not paused while painting (the view stays live)');
});
console.log(failed?`\npaint-easel: ${failed} failed`:'\npaint-easel: all passed');process.exit(failed?1:0);
})();
