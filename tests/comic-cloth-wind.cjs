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
  assert.ok(v,'cloth uv decodes');assert.ok(Math.abs(v.w-w)<.003&&Math.abs(v.a-a)<.003,'w, a survive float32');assert.equal(Math.round(v.s*127),s);assert.equal(Math.round(v.th/Math.PI*(k===0?32:64)),y,'yaw: half a turn in 64 steps, a pole flag (kind 0) its own direction over the full turn');assert.equal(v.kind,k);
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
   const still=v.w===0&&(v.kind===1?v.a===0:v.kind===3?Math.round(v.a*255)<4/* a pennant's a = ride x 4 + side */:true);if(still)pinned++;if(v.w>.5)free++;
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
 // 6. wiring: comic only, one patch on the shared paint, far-fade pieces left alone, no new material / mesh
 const world=fs.readFileSync(path.join(base,'lib/town/world.ts'),'utf8'),src=fs.readFileSync(path.join(base,'lib/graphics/clothWind.ts'),'utf8');
 assert.ok(world.includes('if(comicOn())patchClothWind(shared)'),'the patch is comic-look only');assert.ok(world.includes("if(comicOn()&&comicDevFlag('bunting')!=='0')"),'street bunting is comic-look only');
 assert.ok(/cloth&&paint&&!fade&&material\.userData\.clothWind/.test(world),'only pieces in a patched paint batch are marked');assert.ok(world.includes('stepClothWind(dt,still)'));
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
 console.log('comic-cloth-wind: ok');
})().catch(e=>{console.error(e);process.exit(1);});
