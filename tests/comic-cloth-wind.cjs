// Cloth in the wind (lib/graphics/clothWind.ts, comic look, Nov 28 2026) and street bunting by data (lib/town/comicStreetBunting.ts).
// Builds the cloth kits in Node and checks: every cloth kit carries the pin / seed records; the uv packing round-trips and never
// trips the island wind's or the night glow's flags; pinned vertices do not move (the patch's maths, evaluated in JS at several
// times); every flag moves, neighbours never share a seed and are in different poses; the offset is bounded; reduced motion keeps a
// small slow sway; the new street lines clear the ground and stay under the roof lines; the shipped look is not patched.
// usage: node tests/comic-cloth-wind.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const base=path.resolve(__dirname,'..');
(async()=>{
 const {loadIslandWorld}=require('../scripts/island-world-load.cjs');
 const {L}=await loadIslandWorld(base);
 const C=L('lib/graphics/clothWind.ts'),P=L('lib/town/comicProps.ts'),M=L('lib/town/comicMatchday.ts'),Z=L('lib/town/comicPlaza.ts'),H=L('lib/town/comicHarbour.ts'),B=L('lib/town/comicBeach.ts'),K=L('lib/town/comicPark.ts'),S=L('lib/town/comicStreetBunting.ts');
 const T=require('three');
 const TIMES=[0,.37,1.9,4.4,11.3,63.7,301.2,611.9];
 // 1. packing
 for(const [w,a,s,y,q,k] of [[0,0,0,0,0,0],[1,1,127,63,15,2],[.5,.25,64,31,7,1],[1,0,3,40,9,0],[1,C.pennantA(.5,-1),90,17,11,3]]){const [ux,uy]=C.packCloth(w,a,s,y,q,k),f=Math.fround,v=C.unpackCloth(f(ux),f(uy));
  assert.ok(v,'cloth uv decodes');assert.ok(Math.abs(v.w-w)<.003&&Math.abs(v.a-a)<.003,'w, a survive float32');assert.equal(Math.round(v.s*127),s);assert.equal(Math.round(v.th/Math.PI*(k===0||k===2?32:64)),y,'yaw: half a turn in 64 steps, a pole flag (kind 0) its own direction over the full turn');assert.equal(v.kind,k);
  assert.ok(Math.abs(v.amp-q*q*C.CLOTH_AMP_MAX/225)<1e-9);assert.ok(uy>-500&&uy<500,'never the island wind flag (uv.y < -500) or the night glow flag (uv.y > 500)');}
 assert.equal(C.unpackCloth(0,0),null,'plain paint is not cloth');assert.equal(C.unpackCloth(.5,1),null);assert.equal(C.unpackCloth(300,300),null,'an extrude uv in the band is not cloth (uv.x gate)');
 // 2. every cloth kit: records, pinned vertices still, flags moving, bounded, neighbours differ
 const kits={clubFlag:()=>M.clubFlag(3).body,clubFlagB:()=>M.clubFlag(8,7.6,1).body,bannerMast:()=>M.bannerMast(5).body,clubArch:()=>M.clubArch(2).body,kitStall:()=>M.kitStall(4).body,facePaint:()=>M.facePaintTable(4).body,
  plazaBunting:()=>Z.buntingLine(7,[12,0,3]).body,plazaLamp:()=>Z.plazaLamp(3).body,signalFlags:()=>H.signalFlags(5,[9,0,2]).body,harbourLamp:()=>H.harbourLamp(2).body,parasol:()=>P.parasol(6),awning:()=>P.awning(3,1,.4,7,'#e4505a','#f6efe0'),
  washing:()=>P.hangingShirt('#59c98a','#2c2433'),beachParasol:()=>B.beachParasol(4),sandcastle:()=>B.sandcastle(3),parkKite:()=>K.kite(5).body,
  ...Object.fromEntries(S.STREET_BUNTING['stadium-road'].map((l,i)=>['street'+i,()=>S.buntingKit(l)]))};
 const table=[];let worst=0;
 for(const [name,make] of Object.entries(kits)){const k=make(),n=k.geometry.getAttribute('position').count;
  assert.ok(k.cloth,name+': carries cloth records');assert.equal(k.cloth.length,n*C.CLOTH_STRIDE,name+': one record per vertex');assert.equal(k.tint.length,n*3,name+': tint intact');assert.ok(!k.geometry.getAttribute('uv'),name+': no uv (paint batch)');
  // as world.ts batches it: world space, a zero uv slot, then markCloth
  const g=k.geometry.clone().applyMatrix4(new T.Matrix4().makeRotationY(.7).setPosition(40+name.length*3,2,-60));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));
  const flags=C.markCloth(g,k.cloth);assert.ok(flags>=1,name+': at least one flag');
  const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),byId=new Map();let cloth=0,pinned=0,free=0;
  for(let i=0;i<n;i++){const id=k.cloth[i*C.CLOTH_STRIDE+2],v=C.unpackCloth(uv.getX(i),uv.getY(i));
   if(!id){assert.equal(v,null,name+': a plain vertex stays plain');assert.equal(uv.getX(i),0);continue;}
   assert.ok(v,name+': a cloth vertex decodes');cloth++;const w=k.cloth[i*C.CLOTH_STRIDE],a=k.cloth[i*C.CLOTH_STRIDE+1];assert.ok(w>=0&&w<=1&&a>=0&&a<=1,name+': weights in 0..1');
   const still=v.w===0&&(v.kind===1?v.a===0:v.kind===3?Math.round(v.a*255)<16/* a pennant's a = ride x 16 + side (motion audit 2) */:true);if(still)pinned++;if(v.w>.5)free++;
   let f=byId.get(id);if(!f)byId.set(id,f={seed:v.s,th:v.th,kind:v.kind,tip:null,order:byId.size});assert.equal(v.s,f.seed,name+': one seed per flag');assert.equal(v.th,f.th,name+': one direction per flag (the cloth never tears)');
   if(!f.tip||v.w>f.tip.v.w)f.tip={v,p:[pos.getX(i),pos.getY(i),pos.getZ(i)]};
   for(const t of TIMES)for(const A of [1,C.CLOTH_STILL.amp]){const o=C.clothOffset(pos.getX(i),pos.getY(i),pos.getZ(i),v,t,A),m=Math.hypot(o[0],o[1],o[2]);assert.ok(Number.isFinite(m),name+': finite');
    if(still)assert.equal(m,0,name+': a pinned vertex never moves');assert.ok(m<=C.clothBound(v)*A+1e-9,`${name}: offset ${m.toFixed(3)} within its bound ${C.clothBound(v).toFixed(3)}`);if(m>worst)worst=m;}}
  assert.ok(cloth>0&&pinned>0,name+': has pinned cloth vertices');
  const F=[...byId.values()].filter(f=>f.tip.v.w>.5&&f.tip.v.amp>0);assert.ok(F.length>=1&&free>0,name+': has a free edge');
  for(const f of F){const a=C.clothOffset(...f.tip.p,f.tip.v,1.9),b=C.clothOffset(...f.tip.p,f.tip.v,2.3);assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>1e-4,name+': each flag changes between frames');}
  // neighbours (consecutive flags of one kit): never the same seed; in one frame they are in different poses
  for(let i=1;i<F.length;i++){assert.notEqual(F[i].seed,F[i-1].seed,name+': neighbours have different seeds');
   if(F[i].kind===F[i-1].kind&&F[i].tip.v.amp===F[i-1].tip.v.amp){let d=0;for(const t of TIMES){const a=C.clothOffset(...F[i].tip.p,F[i].tip.v,t),b=C.clothOffset(...F[i-1].tip.p,F[i-1].tip.v,t);d=Math.max(d,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]));}
    assert.ok(d>F[i].tip.v.amp*.05,name+': neighbours are not in step');}}
  table.push({kit:name,triangles:k.triangles,clothVerts:cloth,pinned,flags});}
 assert.ok(worst<=2.4,'nothing moves further than a 2.5 m club flag turning down about its hoist in a lull (readability pass: was 2.2, a kite): '+worst.toFixed(2));
 // 3. nothing faster than a real flag: the quickest term is under 2 Hz at the fastest seed (8.6 rad/s x 1.25)
 {const src=fs.readFileSync(path.join(base,'lib/graphics/clothWind.ts'),'utf8'),js=src.slice(src.indexOf('export function clothOffset('),src.indexOf('export const clothBound'));
  const rates=[...js.matchAll(/t\*([\d.]+)\*sp/g)].map(m=>+m[1]);assert.ok(rates.length>=8&&Math.max(...rates)*1.25/(2*Math.PI)<2,'quickest term '+Math.max(...rates)+' rad/s');}
 // 4. reduced motion / static ambience: a small slow sway, never a stop; the clock eases, it never jumps
 assert.ok(C.CLOTH_STILL.amp>0&&C.CLOTH_STILL.amp<=.35&&C.CLOTH_STILL.rate>0&&C.CLOTH_STILL.rate<=.5);
 {const t0=C.CLOTH_WIND.uClothT.value;for(let i=0;i<600;i++)C.stepClothWind(1/60,true);assert.ok(Math.abs(C.CLOTH_WIND.uClothAmp.value-C.CLOTH_STILL.amp)<.01,'eases to the still amplitude');const dt=C.CLOTH_WIND.uClothT.value-t0;assert.ok(dt>10*C.CLOTH_STILL.rate-.5&&dt<10,'the clock slows');
  for(let i=0;i<600;i++)C.stepClothWind(1/60,false);assert.ok(Math.abs(C.CLOTH_WIND.uClothAmp.value-1)<.01);}
 // 5. the street's lines: clear of the ground, under the roof lines, irregular, mixed
 const lines=S.STREET_BUNTING['stadium-road'];assert.ok(lines.length>=8,'lines up the whole street');let flags=0,tris=0;const shapes=new Set(),sags=new Set(),zs=[];
 for(const [i,l] of lines.entries()){const c=S.buntingClearance(l);assert.ok(c>=S.BUNTING_CLEAR,`line ${i}: lowest flag tip ${c.toFixed(2)} m clears ${S.BUNTING_CLEAR} m`);
  for(const [p,b] of [[l.a,l.from],[l.b,l.to]]){assert.ok(b,'anchor names its building');assert.ok(p[1]<=b[1]-S.BUNTING_PARAPET,`line ${i}: hook ${p[1]} under ${b[0]}'s roof ${b[1]}`);assert.ok(p[1]>=5.8,'hooks above the shop fronts');}
  assert.ok(l.a[2]>=-123&&l.a[2]<=-37.5&&l.b[2]>=-123&&l.b[2]<=-37.5,'on Stadium Road');assert.ok(Math.abs(l.a[2]+73)>2&&Math.abs(l.b[2]+73)>2,'not on top of the shipped line at z -73');
  const sl=S.buntingSlots(l),gaps=sl.slice(1).map((s,k)=>s.u-sl[k].u);assert.ok(Math.max(...gaps)/Math.min(...gaps)>1.25,`line ${i}: irregular spacing`);assert.ok(new Set(sl.map(s=>s.scale.toFixed(2))).size>3,'sizes vary');
  for(const s of sl)shapes.add(s.shape);sags.add(l.sag);zs.push((l.a[2]+l.b[2])/2);const k=S.buntingKit(l);flags+=k.flags;tris+=k.triangles;}
 // 5b. readability pass (Nov 28 2026): at the new amplitudes no pennant or cord ever reaches a wall it hangs from (the rock ALONG the
 // cord is toward the hooks) or comes under the clearance, and every pennant now rocks along its cord as well as across it
 {const WX=-56.95,EX=-34.05;let minY=Infinity,minWall=Infinity,along=0,flagsSeen=0;
  for(const [i,l] of lines.entries()){const k=S.buntingKit(l),n=k.geometry.getAttribute('position').count,g=k.geometry.clone().applyMatrix4(new T.Matrix4().setPosition(l.a[0],l.a[1],l.a[2]));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));C.markCloth(g,k.cloth);
   const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),dx=l.b[0]-l.a[0],dz=l.b[2]-l.a[2],h=Math.hypot(dx,dz),tips=new Map();
   for(let v=0;v<n;v++){const c=C.unpackCloth(uv.getX(v),uv.getY(v));if(!c)continue;assert.equal(c.kind,C.CLOTH_PENNANT,'street bunting is the pennant kind');const p=[pos.getX(v),pos.getY(v),pos.getZ(v)];let a0=Infinity,a1=-Infinity;
    for(let q=0;q<240;q++){const t=q*.31,o=C.clothOffset(p[0],p[1],p[2],c,t,1),x=p[0]+o[0],y=p[1]+o[1];minY=Math.min(minY,y);if(c.w>0)minWall=Math.min(minWall,x-WX,EX-x);/* the cord's ends and the hooks are ON the wall and still */const al=(o[0]*dx+o[2]*dz)/h;a0=Math.min(a0,al);a1=Math.max(a1,al);}
    if(c.w>.95&&c.amp>.1){const id=k.cloth[v*C.CLOTH_STRIDE+2];tips.set(id,Math.max(tips.get(id)||0,a1-a0));}}
   for(const r of tips.values()){flagsSeen++;if(r>.12)along++;}}
  assert.ok(minWall>=.03,`no pennant or cord reaches a wall (closest ${minWall.toFixed(3)} m)`);assert.ok(minY>=S.BUNTING_CLEAR,`lowest any street cloth comes in the wind: ${minY.toFixed(2)} m >= ${S.BUNTING_CLEAR} m`);
  assert.ok(flagsSeen>150&&along>flagsSeen*.9,`pennants rock along the cord (${along} of ${flagsSeen} tips travel more than 12 cm along it)`);
  console.log(`street bunting in the wind: closest to a wall ${minWall.toFixed(2)} m, lowest ${minY.toFixed(2)} m, ${along}/${flagsSeen} tips rock > 12 cm along the cord`);}
 assert.ok(shapes.size>=4,'mixed flag shapes');assert.equal(sags.size,lines.length,'every line its own sag');
 {const d=zs.slice().sort((a,b)=>a-b).map((z,i,a)=>i?z-a[i-1]:0).slice(1);assert.ok(Math.max(...d)/Math.min(...d)>1.5,'lines unevenly spaced up the street');}
 assert.ok(tris<4500,'street bunting triangle ceiling: '+tris);
 // 5c. motion audit 2 (Nov 28 2026): the other streets' lines (data only): clear of the ground, hooks on the walls under the roof
 // lines, never reaching a wall in the wind, each street's own sags, mixed shapes; one triangle budget for all the street bunting
 let allTris=0,allFlags=0,allLines=0;const streets=Object.keys(S.STREET_BUNTING);
 assert.ok(streets.length>=5,`string flags on at least five streets (${streets.join(', ')})`);
 for(const id of streets){const ls=S.STREET_BUNTING[id];const sg=new Set(),sh=new Set();
  for(const [i,l] of ls.entries()){const c=S.buntingClearance(l);assert.ok(c>=S.BUNTING_CLEAR,`${id} ${i}: lowest flag tip ${c.toFixed(2)} m clears ${S.BUNTING_CLEAR} m`);
   for(const [p,b] of [[l.a,l.from],[l.b,l.to]]){assert.ok(b,`${id} ${i}: anchor names its building`);assert.ok(p[1]<=b[1]-S.BUNTING_PARAPET,`${id} ${i}: hook ${p[1]} under ${b[0]}'s roof ${b[1]}`);assert.ok(p[1]>=5.8,`${id} ${i}: hooks above the shop fronts`);}
   sg.add(l.sag);for(const f of S.buntingSlots(l))sh.add(f.shape);
   const k=S.buntingKit(l),n=k.geometry.getAttribute('position').count,g=k.geometry.clone().applyMatrix4(new T.Matrix4().setPosition(l.a[0],l.a[1],l.a[2]));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));C.markCloth(g,k.cloth);
   // the walls: x planes when the line runs mostly along x, else z planes
   const ax=Math.abs(l.b[0]-l.a[0])>=Math.abs(l.b[2]-l.a[2])?0:2,lo=Math.min(l.a[ax],l.b[ax]),hi=Math.max(l.a[ax],l.b[ax]),pos=g.getAttribute('position'),uv=g.getAttribute('uv');let minY=Infinity,minWall=Infinity;
   for(let v=0;v<n;v++){const c2=C.unpackCloth(uv.getX(v),uv.getY(v));if(!c2||c2.w===0)continue;const p=[pos.getX(v),pos.getY(v),pos.getZ(v)];
    for(let q=0;q<120;q++){const o=C.clothOffset(p[0],p[1],p[2],c2,q*.61,1);minY=Math.min(minY,p[1]+o[1]);minWall=Math.min(minWall,p[ax]+o[ax]-lo,hi-p[ax]-o[ax]);}}
   assert.ok(minWall>=.03,`${id} ${i}: no pennant reaches a wall (${minWall.toFixed(3)} m)`);assert.ok(minY>=S.BUNTING_CLEAR,`${id} ${i}: lowest in the wind ${minY.toFixed(2)} m`);
   allTris+=k.triangles;allFlags+=k.flags;allLines++;}
  assert.equal(sg.size,ls.length,`${id}: every line its own sag`);assert.ok(sh.size>=3,`${id}: mixed flag shapes`);}
 assert.ok(allTris<9000,'all street bunting, triangle budget: '+allTris);
 console.log(`street bunting, all streets: ${allLines} lines, ${allFlags} flags, ${allTris} triangles (${streets.join(', ')})`);
 // 6. wiring: comic only, one patch on the shared paint, far-fade pieces left alone, no new material / mesh
 const world=fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8'),src=fs.readFileSync(path.join(base,'lib/graphics/clothWind.ts'),'utf8');
 assert.ok(world.includes('if(comicOn())patchClothWind(shared)'),'the patch is comic-look only');assert.ok(world.includes("if(comicOn()&&comicDevFlag('bunting')!=='0')"),'street bunting is comic-look only');
 assert.ok(/cloth&&paint&&!fade&&material\.userData\.clothWind/.test(world),'only pieces in a patched paint batch are marked');assert.ok(world.includes('stepClothWind(dt,still)')||world.includes('stepClothWind(dt,landStill)')&&world.includes('landStill:boolean=still'),'cloth follows the still flag (TABPX-DEC6: the land flag, = still unless lag_tabwater)');
 assert.ok(!/new T\.(Mesh|[A-Za-z]*Material)\(/.test(src),'clothWind.ts makes no mesh and no material');
 for(const f of ['comicPlazaDress','comicHarbourDress','comicParkDress','comicMatchdayDress','comicBeachDress'])assert.ok(fs.readFileSync(path.join(base,'lib/town/'+f+'.ts'),'utf8').includes('if(k.cloth)m.userData.cloth=k.cloth;'),f+' passes cloth on');
 console.table(table);console.log(`street bunting (stadium-road): ${lines.length} lines, ${flags} flags, ${tris} triangles; furthest any vertex moves: ${worst.toFixed(2)} m`);
 // 7. decals stay on their cloth (motion audit, Nov 28 2026): a number patch / crest lying a few mm over a coarse cloth face (whose
 // inside is interpolated linearly) must not slide through it as the cloth moves (they popped in and out on the washing line)
 for(const [name,k] of [['shirt',P.hangingShirt('#59c98a','#2c2433',.85)],['kitStall',M.kitStall(4).body],['bannerMast',M.bannerMast(5).body]]){const n=k.geometry.getAttribute('position').count;
  const g=k.geometry.clone().applyMatrix4(new T.Matrix4().makeRotationY(.7).setPosition(40,2,-60));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));C.markCloth(g,k.cloth);
  const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),idx=g.index,V=[],R=[];for(let i=0;i<n;i++){V.push(C.unpackCloth(uv.getX(i),uv.getY(i)));R.push(new T.Vector3(pos.getX(i),pos.getY(i),pos.getZ(i)));}
  const TR=new T.Triangle(),pl=new T.Plane(),q=new T.Vector3(),bc=new T.Vector3(),pairs=[];const nt=idx?idx.count/3:n/3;
  for(let t=0;t<nt;t++){const c=[0,1,2].map(j=>idx?idx.getX(3*t+j):3*t+j);if(!c.every(j=>V[j]))continue;TR.set(R[c[0]],R[c[1]],R[c[2]]);if(TR.getArea()<1e-4)continue;TR.getPlane(pl);
   for(let i=0;i<n;i++){if(!V[i]||c.includes(i))continue;const d=pl.distanceToPoint(R[i]);if(Math.abs(d)>.02||Math.abs(d)<1e-5)continue;pl.projectPoint(R[i],q);if(!TR.containsPoint(q))continue;TR.getBarycoord(q,bc);if(Math.min(bc.x,bc.y,bc.z)<.02)continue;pairs.push([i,c,d]);}}
  assert.ok(pairs.length>0,name+': has decals on cloth');const at=(i,t)=>{const o=C.clothOffset(R[i].x,R[i].y,R[i].z,V[i],t,1);return new T.Vector3(R[i].x+o[0],R[i].y+o[1],R[i].z+o[2]);};
  for(const t of TIMES)for(const [i,c,d] of pairs){TR.set(at(c[0],t),at(c[1],t),at(c[2],t));TR.getPlane(pl);assert.ok(Math.abs(pl.distanceToPoint(at(i,t))-d)<.005,`${name}: a decal stays within 5 mm of its cloth (t ${t})`);}}
 // 8. motion audit 2 (Nov 28 2026) failures as checks
 {// a. seeds: every street line hung where it hangs on the island (each line one batch, as world.ts does), plus a plaza line and
  // signal flags beside them: no two flags within 10 m share a seed, none within 4 m is within +-2 (a near phase)
  const F=[];for(const ls of Object.values(S.STREET_BUNTING))for(const l of ls){const k=S.buntingKit(l),n=k.geometry.getAttribute('position').count,g=k.geometry.clone().applyMatrix4(new T.Matrix4().setPosition(l.a[0],l.a[1],l.a[2]));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));C.markCloth(g,k.cloth);
   const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),by=new Map();for(let v=0;v<n;v++){const id=k.cloth[v*C.CLOTH_STRIDE+2],c=C.unpackCloth(uv.getX(v),uv.getY(v));if(!c||!k.cloth[v*C.CLOTH_STRIDE+3])continue;let f=by.get(id);if(!f)by.set(id,f={s:Math.round(c.s*127),x:0,z:0,n:0});f.x+=pos.getX(v);f.z+=pos.getZ(v);f.n++;}
   for(const f of by.values())F.push({s:f.s,x:f.x/f.n,z:f.z/f.n});}
  let same=0,close=0;for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const d=Math.hypot(F[i].x-F[j].x,F[i].z-F[j].z),ds=Math.min(Math.abs(F[i].s-F[j].s),128-Math.abs(F[i].s-F[j].s));if(d<10&&ds===0)same++;if(d<4&&ds<=2)close++;}
  assert.ok(F.length>300,'street pennants seen: '+F.length);assert.equal(same,0,`no two pennants within 10 m share a seed (${same} pairs)`);assert.equal(close,0,`no two within 4 m are within +-2 seeds (${close})`);
  // the same flag rebuilt (a look toggle, a re-batch) gets its seed back
  const l=S.STREET_BUNTING['stadium-road'][0],seedOf=()=>{const k=S.buntingKit(l),n=k.geometry.getAttribute('position').count,g=k.geometry.clone().applyMatrix4(new T.Matrix4().setPosition(l.a[0],l.a[1],l.a[2]));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(n*2),2));C.markCloth(g,k.cloth);const uv=g.getAttribute('uv'),o=[];for(let v=0;v<n;v++){const c=C.unpackCloth(uv.getX(v),uv.getY(v));if(c&&c.w>.9)o.push(c.s);}return o.join();};
  assert.equal(seedOf(),seedOf(),'a rebuilt line keeps its seeds');
  console.log(`seeds: ${F.length} street pennants, 0 equal within 10 m, 0 near within 4 m`);}
 {// b. edges: no cloth piece's triangle edge stretches or shrinks past the bound over 24 s (rims, awnings: +-12 %; pennants +-15 % (harbour signal flags +-18 %), their top edge is sewn to the cord so the rock bends them; hung
  // cloth +-12 %; pole flags +-25 %: their droop is a bend, vertical lines stay vertical)
  const lim={parasol:.12,beachParasol:.12,awning:.12,washing:.12,plazaBunting:.15,signalFlags:.18,street0:.15,street3:.15,street6:.15,clubFlag:.25,bannerMast:.12};
  const mk={parasol:()=>P.parasol(6),beachParasol:()=>B.beachParasol(4),awning:()=>P.awning(3,1,.4,7,'#e4505a','#f6efe0'),washing:()=>P.hangingShirt('#59c98a','#2c2433'),plazaBunting:()=>Z.buntingLine(7,[12,0,3]).body,signalFlags:()=>H.signalFlags(5,[9,0,2]).body,
   street0:()=>S.buntingKit(S.STREET_BUNTING['stadium-road'][0]),street3:()=>S.buntingKit(S.STREET_BUNTING['stadium-road'][3]),street6:()=>S.buntingKit(S.STREET_BUNTING['palm-street'][4]),clubFlag:()=>M.clubFlag(3).body,bannerMast:()=>M.bannerMast(5).body};
  const out=[];for(const [name,make] of Object.entries(mk)){const k=make(),g0=k.geometry.index?k.geometry.toNonIndexed():k.geometry.clone();let cl=k.cloth;
   if(k.geometry.index){const I=k.geometry.index,c2=new Float32Array(I.count*C.CLOTH_STRIDE);for(let i=0;i<I.count;i++)for(let j=0;j<C.CLOTH_STRIDE;j++)c2[i*C.CLOTH_STRIDE+j]=k.cloth[I.getX(i)*C.CLOTH_STRIDE+j];cl=c2;}
   const g=g0.applyMatrix4(new T.Matrix4().makeRotationY(.7).setPosition(-45+name.length,0,-90));const nn=g.getAttribute('position').count;g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(nn*2),2));C.markCloth(g,cl);
   const pos=g.getAttribute('position'),uv=g.getAttribute('uv'),V=[],R=[];for(let i=0;i<nn;i++){V.push(C.unpackCloth(uv.getX(i),uv.getY(i)));R.push([pos.getX(i),pos.getY(i),pos.getZ(i)]);}
   const at=(i,t)=>{const o=C.clothOffset(...R[i],V[i],t,1);return [R[i][0]+o[0],R[i][1]+o[1],R[i][2]+o[2]];};let lo=9,hi=0;
   for(let tr=0;tr<nn/3;tr++){const id=[3*tr,3*tr+1,3*tr+2];if(!id.every(i=>V[i])||id.every(i=>V[i].w===0))continue;const rest=[0,1,2].map(e=>Math.hypot(...[0,1,2].map(c=>R[id[e]][c]-R[id[(e+1)%3]][c])));
    for(let q=0;q<480;q+=4){const t=q*.05,Q=id.map(i=>at(i,t));for(let e=0;e<3;e++){if(rest[e]<.05)continue;const r=Math.hypot(...[0,1,2].map(c=>Q[e][c]-Q[(e+1)%3][c]))/rest[e];lo=Math.min(lo,r);hi=Math.max(hi,r);}}}
   assert.ok(lo>=1-lim[name]-1e-9&&hi<=1+lim[name]+1e-9,`${name}: edges ${lo.toFixed(2)} .. ${hi.toFixed(2)} within +-${lim[name]*100} %`);out.push(`${name} ${lo.toFixed(2)}..${hi.toFixed(2)}`);}
  console.log('edge stretch:',out.join(', '));}
 {// c. gusts: built from several waves travelling down the wind: two points 60 m apart (any direction) are not locked together
  // (|r| < .5; the old single wave gave -.96 .. +.91), and a pole flag's lift out of a lull is eased (10 -> 90 % in >= 1.8 s)
  const N=6000,dt=.1,ser=(x,z)=>Array.from({length:N},(_,i)=>C.clothGust(x,z,i*dt)),corr=(a,b)=>{const n=a.length,ma=a.reduce((p,q)=>p+q)/n,mb=b.reduce((p,q)=>p+q)/n;let s=0,sa=0,sb=0;for(let i=0;i<n;i++){s+=(a[i]-ma)*(b[i]-mb);sa+=(a[i]-ma)**2;sb+=(b[i]-mb)**2;}return s/Math.sqrt(sa*sb);};
  let worstR=0;for(const p0 of [[-45,-90],[-45,20],[70,62],[150,-200]]){const a=ser(...p0);for(let ang=0;ang<360;ang+=30){const r=ang*Math.PI/180;worstR=Math.max(worstR,Math.abs(corr(a,ser(p0[0]+60*Math.cos(r),p0[1]+60*Math.sin(r)))));}}
  assert.ok(worstR<.5,`gusts 60 m apart decorrelated (worst |r| ${worstR.toFixed(2)})`);
  const a=ser(-45,-90),de=a.map(g=>{const D=1-g;return D*D*(3-2*D);});let minRise=1e9;for(let i=0;i<N-1;i++)if(de[i]>.9&&de[i+1]<=.9){let j=i;while(j<N&&de[j]>.1&&de[j]<=.95)j++;if(j<N&&de[j]<=.1)minRise=Math.min(minRise,(j-i)*dt);i=j;}
  assert.ok(minRise>=1.8,`a flag lifts out of a lull over >= 1.8 s (quickest ${minRise.toFixed(1)} s)`);
  // d. lull floors: deep in a calm (G = 0) a street pennant tip still travels >= 11 cm in 2 s (~3 px at the phone play camera's
  // 27 px/m), a parasol rim >= 2.8 cm (the slowest, smallest seed), a pole flag's ripple keeps going; the flag hangs in a bend (the fly end lower than a straight
  // droop: the middle of the cloth sits above the chord from the hoist to the fly)
  let calmT=-1;for(let i=0;i<N;i++)if(a[i]===0){let j=i;while(j<N&&a[j]===0)j++;if(j-i>=25){calmT=i*dt;break;}i=j;}assert.ok(calmT>=0,'a calm spell of 2.5 s exists');
  const p2p=(p,v)=>{let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let q=0;q<=20;q++){const o=C.clothOffset(...p,v,calmT+q*.1,1);for(let c=0;c<3;c++){mn[c]=Math.min(mn[c],o[c]);mx[c]=Math.max(mx[c],o[c]);}}return Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]);};
  const pen={w:1,a:C.pennantA(.6,0),s:.37,th:.4,amp:.2,kind:3},rim={w:1,a:.3,s:.37,th:.4,amp:.067,kind:2},flag={w:1,a:1,s:.37,th:.4,amp:.3,kind:0};
  let pm=1e9;for(let s=0;s<128;s+=5)pm=Math.min(pm,p2p([-45,7,-90],{...pen,s:s/127}));assert.ok(pm>=.11,`calm pennant tip still moves ${(pm*100).toFixed(1)} cm in 2 s`);
  let rm=1e9;for(let s=0;s<128;s+=5)rm=Math.min(rm,p2p([-45,3,-90],{...rim,s:s/127}));assert.ok(rm>=.028,`calm parasol rim still moves ${(rm*100).toFixed(1)} cm in 2 s`);
  const fm=p2p([-45,7,-90],flag);assert.ok(fm>=.15,`calm pole flag ripples ${(fm*100).toFixed(1)} cm`);
  const tip=C.clothOffset(-45,7,-90,flag,calmT,1),mid=C.clothOffset(-45,7,-90,{...flag,a:.5,w:.5},calmT,1),L7=7*flag.amp;
  const yTip=-L7+0,yChord=tip[1]/2;assert.ok(tip[1]<-.4,'in a lull the fly droops');assert.ok(mid[1]>yChord+.02,`the droop bends: the middle (${mid[1].toFixed(2)}) sits above the chord (${yChord.toFixed(2)})`);void yTip;
  console.log(`gusts: worst |r| at 60 m ${worstR.toFixed(2)}, quickest lift ${minRise.toFixed(1)} s; calm: pennant ${(pm*100).toFixed(0)} cm, rim ${(rm*100).toFixed(1)} cm, flag ripple ${(fm*100).toFixed(0)} cm`);}
 console.log('comic-cloth-wind: ok');
})().catch(e=>{console.error(e);process.exit(1);});
