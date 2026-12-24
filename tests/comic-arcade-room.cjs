// Comic look inside the Arcade room (Nov 28 2026): the arcade-interior kit (lib/town/comicArcadeInterior.ts), the room's dressing
// (lib/arcade/arcadeComicDress.ts) and the scene's switch points (lib/arcade/arcadeRoomScene.ts, arcadeRoomProps.ts).
// Builds every kit in Node (one tint per vertex, finite, no uv, same seed = same prop, a triangle budget each), then the room at
// Day / Sunset / Night: at most four merged meshes, a triangle ceiling far under the shipped room, one marquee + one kick-panel
// print per machine with the game's real name, print cells inside the atlas and not overlapping, every machine its own identity
// and no two row neighbours with the same roof piece / crest / silhouette, nothing standing on the walkable floor, pools by time
// of day. Then the source rules and the cost pins: nothing runs without ?look=comic, the canvas MSAA switch, one look, no new
// light, no per-machine sign texture under the look.
// usage: node tests/comic-arcade-room.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(base,f),'utf8');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const K=L('lib/town/comicArcadeInterior.ts'),D=L('lib/arcade/arcadeComicDress.ts'),C=L('lib/arcade/arcadeCatalog.ts');
 const over=[],rows=[];
 const ok=(name,k,max)=>{const n=k.geometry.getAttribute('position');assert.equal(k.tint.length,n.count*3,name+': one tint per vertex');assert.equal(k.triangles,n.count/3);
  for(let i=0;i<n.array.length;i++)assert.ok(Number.isFinite(n.array[i]),name+': finite positions');assert.ok(k.geometry.getAttribute('normal'),name+': normals');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv');
  if(k.triangles>max)over.push(`${name}: ${k.triangles} > ${max}`);rows.push(`${name} ${k.triangles}`);return k;};
 const same=(a,b)=>{const p=a.geometry.getAttribute('position').array,q=b.geometry.getAttribute('position').array;return p.length===q.length&&p.every((v,i)=>v===q[i])&&a.tint.every((v,i)=>v===b.tint[i]);};
 // 1. every kit
 const lanes=D.ARCADE_LANES,spec={style:0,body:'#243c5e',side:'#19b5a5',trim:'#60e9f2',deck:'#16263e',controls:'stick',topper:'boot',crest:'flat',seed:2};
 const kits={arcadeCarpet:[()=>K.arcadeCarpet(32,24,{lanes,seed:23}),3200],floorChevron:[()=>K.floorChevron('#ffc83a'),10],arcadeStool:[()=>K.arcadeStool('#f0452e'),130],arcadeBin:[()=>K.arcadeBin('#19b5a5'),140],
  arcadePlant:[()=>K.arcadePlant(3,'#ff65c8'),160],arcadeSofa:[()=>K.arcadeSofa('#6a3f9a','#ff65c8'),110],tubeFrame:[()=>K.tubeFrame(18.9,3.9,'#60e9f2','#ff65c8'),100],wallBurst:[()=>K.wallBurst(2.5,'#8a5fa0',12,3),30],wallBall:[()=>K.wallBall(.95),60]};
 for(const [name,[make,max]] of Object.entries(kits)){const a=ok(name,make(),max);assert.ok(same(a,make()),name+': the same seed builds the same prop');}
 for(let style=0;style<K.CABINET_STYLES;style++)for(const [crest,controls] of [['flat','stick'],['peak','twin'],['arch','ball'],['ears','dome']]){const k=K.arcadeCabinet({...spec,style,crest,controls});ok(`cabinet ${style} ${crest}`,k.body,340);ok(`cabinet ${style} ${crest} glow`,k.glow,160);
  // the envelope the room's glow outline, colliders and screen were made for
  const p=k.body.geometry.getAttribute('position');let mx=0,mz=-9,nz=9,my=0;for(let i=0;i<p.count;i++){mx=Math.max(mx,Math.abs(p.getX(i)));mz=Math.max(mz,p.getZ(i));nz=Math.min(nz,p.getZ(i));my=Math.max(my,p.getY(i));}
  assert.ok(mx<=K.CABINET.w/2+.01&&nz>=-.7&&mz<=1.35&&my<=3.6,`cabinet ${style} ${crest}: inside the shipped envelope (${mx.toFixed(2)}, ${nz.toFixed(2)}..${mz.toFixed(2)}, ${my.toFixed(2)})`);
  for(let i=0;i<p.count;i++)assert.ok(!(Math.abs(p.getX(i))<.68&&p.getY(i)>1.45&&p.getY(i)<2.5&&p.getZ(i)>K.CABINET.screenZ&&p.getZ(i)<.86),'nothing on the screen (the stick on the deck stands clear of it)');}
 for(const t of ['ball','cup','cones','pennant','beacon','boot','star']){const k=K.cabinetTopper(t,'#ffc83a',3);if(k.body)ok('topper '+t,k.body,140);if(k.glow)ok('topper '+t+' glow',k.glow,70);assert.ok(k.body||k.glow);}
 for(const kind of ['change','tickets']){const k=K.tokenMachine(kind,'#2f8fd8');ok('tokenMachine '+kind,k.body,160);ok('tokenMachine '+kind+' glow',k.glow,40);}
 {const t=K.wallTrim(31.4,3);ok('wallTrim',t.body,90);ok('wallTrim glow',t.glow,30);}
 assert.deepEqual(over,[],'every kit inside its triangle budget');
 assert.equal(K.carpetWear(0,10,lanes),1,'the door line is fully worn');assert.equal(K.carpetWear(8,6,lanes),0,'a quiet corner is not');
 // 2. the print atlas: cells inside, none overlapping
 const P=K.ARCADE_PRINT,rects=[P.sign,P.board,...P.marquee,...P.art,...P.poster,...P.label,P.wide,P.wide2,P.mat];
 for(const r of rects)assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=K.ARCADE_PRINT_W&&r.y+r.h<=K.ARCADE_PRINT_H,'print cell inside the atlas');
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i],b=rects[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,`print cells ${i} and ${j} do not overlap`);}
 // 3. the dressed room at three times of day
 const cabinets=C.arcadeHubCabinets(),gasha=[{x:-.6,z:.5,color:'#ff65c8'},{x:.6,z:.5,color:'#7b5cff'}];
 assert.ok(cabinets.length<=P.marquee.length,'a marquee cell for every machine');
 const S=D.arcadePrintSpec(cabinets,C.ARCADE_GAME_WORD);
 assert.deepEqual(S.machines.map(m=>m.title),cabinets.map(c=>c.short),'marquees carry the games\' real names, in catalog order');
 assert.ok(S.sign.sub.startsWith(C.ARCADE_GAME_WORD.toUpperCase()+' GAMES'),'the sign counts the games from the catalog');
 assert.equal(new Set(S.board.rows.map(r=>r[0])).size,S.board.rows.length,'ten different beans on the board');
 for(const r of S.board.rows)assert.ok(cabinets.some(c=>c.short===r[1]),'each score names a game in the room');
 for(let i=1;i<S.board.rows.length;i++)assert.ok(+S.board.rows[i][2]<+S.board.rows[i-1][2],'scores in order');
 // identities: all different, row neighbours differ in roof piece, crest and silhouette
 for(const c of cabinets)assert.ok(D.ARCADE_MACHINES[c.id],c.id+': has an identity');
 const sig=c=>{const m=D.ARCADE_MACHINES[c.id];return [m.style,m.crest,m.topper,m.side,m.art].join('|');};
 assert.equal(new Set(cabinets.map(sig)).size,cabinets.length,'no two machines alike');assert.equal(new Set(cabinets.map(c=>D.ARCADE_MACHINES[c.id].art)).size,cabinets.length,'an emblem per game');
 for(let i=1;i<C.ARCADE_ROW.length;i++){const a=D.ARCADE_MACHINES[C.ARCADE_ROW[i-1]],b=D.ARCADE_MACHINES[C.ARCADE_ROW[i]];for(const k of ['topper','crest','style','controls'])assert.notEqual(a[k],b[k],`row neighbours ${C.ARCADE_ROW[i-1]} / ${C.ARCADE_ROW[i]}: different ${k}`);}
 const tris={};
 for(const time of ['day','sunset','night']){const R=D.dressArcade(cabinets,time,gasha),d=R.dress;
  assert.ok(d.body&&d.glow&&d.pool&&!d.glass,time+': body, glow and pool meshes only');for(const [n,k] of [['body',d.body],['glow',d.glow],['pool',d.pool]])ok(`${time} ${n}`,k,99999);
  assert.ok(d.triangles<=17500,`${time}: the whole dressed room is ${d.triangles} triangles (ceiling 17,500; the shipped static room is ~190,000)`);tris[time]=d.triangles;
  assert.equal(R.placed.cabinet,cabinets.length-1,'every upright machine has its comic cabinet');assert.equal(R.placed['table sign'],1);
  // prints: a marquee and a kick panel per upright, the table's marquee, side art on the four wall machines
  const count=r=>d.prints.filter(p=>p.r===r).length;cabinets.forEach((c,i)=>{assert.equal(count(P.marquee[i]),1,c.id+': one marquee');assert.equal(count(P.art[i]),c.id==='airhockey'?0:c.yaw!==0?2:1,c.id+': kick-panel art (+ side art on a wall machine)');});
  for(const r of [P.sign,P.board,P.wide,P.wide2,P.mat,...P.poster,P.label[0],P.label[1],P.label[2]])assert.equal(count(r),1,'room print placed once');
  for(const p of d.prints)assert.ok(Math.abs(p.x)<16&&p.z>-12&&p.z<12.5&&p.y>0&&p.y<8,'print inside the room');
  // nothing new stands on the walkable floor (the scene clamps the player to |x| <= 14, -11 <= z <= 12)
  for(const s of R.standing)assert.ok(Math.abs(s.x)-s.r>=14||s.z+s.r<=-11||s.z-s.r>=12,`${s.name} at ${s.x},${s.z}: off the walkable floor`);
  assert.ok(R.standing.length>=10,'room furniture placed');
  assert.equal(R.light,D.ARCADE_COMIC_LIGHT[time]);}
 assert.ok(tris.night<tris.sunset,'no door light at night');
 const Lt=D.ARCADE_COMIC_LIGHT;assert.ok(Lt.night.pool>Lt.sunset.pool&&Lt.sunset.pool>Lt.day.pool,'the machines light the room at night, the door by day');assert.ok(Lt.night.hemi<Lt.day.hemi*.5,'a dark room at night');
 // 4. source rules + cost pins
 const scene=read('lib/arcade/arcadeRoomScene.ts'),props=read('lib/arcade/arcadeRoomProps.ts'),kit=read('lib/town/comicArcadeInterior.ts'),dress=read('lib/arcade/arcadeComicDress.ts'),count=(s,re)=>(s.match(re)||[]).length;
 assert.match(scene,/new T\.WebGLRenderer\(\{canvas,antialias:comicRoomCanvasAntialias\(\),powerPreference:'low-power'\}\)/,'renderer antialias from comicRoomCanvasAntialias()');
 assert.equal(count(scene,/installComicRoomLook\(renderer\)/g),1,'the room look installed once');assert.match(scene,/roomLook\?\.dispose\(\)/,'and disposed');
 assert.match(scene,/const comicDress=comic\?yield\* dressArcadeSteps\(/,'the dressing only under the look');
 assert.match(scene,/function box\([^)]*\)\{if\(comic\)return skipped as never;/,'under the look the shipped boxes are not built');
 assert.match(scene,/=>\{if\(comic\)return skipped as never;const c=document\.createElement\('canvas'\);c\.width=768;/,'nor the per-machine sign textures');
 assert.match(scene,/if\(!comic\)scene\.add\(pool\)/,'nor the per-machine pool quads');assert.match(scene,/if\(!comic\)\{marqueeTube\(/,'nor the tube sign');
 assert.match(scene,/comic\?new T\.BufferGeometry\(\):new RoundedBoxGeometry\(1,1,1,2,\.055\)/,'the shipped rounded box is untouched without the look');
 assert.equal(count(scene,/'arcade-(dress|glow|pools|print)'/g),4,'four comic meshes: lit, glow, pools, print');assert.equal(count(scene,/paintArcadePrint\(/g),1,'one print atlas');
 assert.match(props,/if\(comic&&parent===root\)\{/,'props: the static furniture is one vertex-coloured mesh under the look');assert.match(props,/color=gold\)\{if\(comic\)return new T\.Mesh\(\) as never;/,'props: no sign textures under the look');
 for(const [n,s] of [['scene',scene],['props',props],['kit',kit],['dress',dress]]){assert.equal(count(s,/new T\.(Point|Spot|RectArea)Light\(/g),0,n+': no real-time lamp');assert.ok(!/castShadow|shadowMap/.test(s.replace(/^ function (applyRoomState|restoreIslandState)\(\).*$/gm,'')),n+': no shadow maps');/* rooms R5: the hosted room only switches the island renderer's shadow map OFF while it draws (and back) */}
 assert.equal(count(scene,/new T\.HemisphereLight\(/g),2,'one hemisphere light either way');assert.equal(count(scene,/new T\.DirectionalLight\(/g),1,'one directional light');
 assert.ok(!/toneMapping=|ColorManagement|comicLook'/.test(kit+dress),'kit and dressing leave tone mapping, grading and the look alone');
 // the look follows the player through the door both ways and across the room's own URL rewrites
 assert.match(read('components/Town.tsx'),/window\.location\.assign\(withComicQuery\('\/arcade'\+arcadeQueryRef\.current\)\)/,'island -> Arcade carries the look');
 const room=read('components/ArcadeRoom.tsx');assert.match(room,/m\.withComicQuery\(destination\)/,'Arcade -> island carries the look');assert.equal(count(room,/history\.replaceState\(null,'',keepLook\(/g),2,'opening and closing a game keep the look on the URL');
 assert.ok(!/from '@\/lib\/graphics\/comicRoomLook'/.test(room),'the room shell does not import the look statically (load split)');
 assert.match(read('tests/comic-room-cost.cjs'),/lib\/arcade\/arcadeRoomScene\.ts/,'the Arcade room is in the room cost pins');
 if(process.env.ROWS)console.log(rows.join(', '));
 console.log(`comic arcade room: ok (${rows.length} kit builds; dressed room ${tris.day} / ${tris.sunset} / ${tris.night} triangles day / sunset / night, ${cabinets.length} machines)`);
})().catch(e=>{console.error(e);process.exit(1);});
