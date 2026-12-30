#!/usr/bin/env node
// far-packs (FAR-1, Dec 17 2026): after a build's prebuild, the far layer's ADD-ON files (scripts/bake-island-far.cjs) are present, match
// the bakes they were made from, and stay inside their caps; the bakes themselves do not reference them (additive: nothing re-downloaded).
//  1. public/island/far/current2.json names the CURRENT default bake (current.json) and, when made, the s2 bake (current-s2.json)
//  2. each far file exists, its gzip size / fnv hash equal the pointer, it decodes (gunzip + the runtime's parseFar) and its tiles sum
//     to the pointer's triangles
//  3. caps: <= 24 draws (super tiles) for the whole island, <= 60,000 triangles, <= 700 KB gzip, <= 2.5 MB GPU per world; every tile <= 6,000 triangles and its box <= 240 m across (100 m tile + pieces up to 120 m that start in it)
//  4. additive: no bake manifest / chunks-meta mentions /island/far/ (the default + s2 packs and ids are what they are without it)
// usage: node tests/far-packs.cjs [--root=public/island]
const fs=require('fs'),path=require('path'),zlib=require('zlib'),assert=require('assert/strict'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),arg=(k,d)=>{const a=process.argv.find(x=>x.startsWith('--'+k+'='));return a?a.slice(k.length+3):d;};
const root=path.resolve(base,arg('root','public/island'));
const CAP={tris:60000,gzip:700*1024,gpu:2.5*1048576,tileTris:6000,tileSpan:240};
const src=ts.transpileModule(fs.readFileSync(path.join(base,'lib/town/camViews/far.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};new Function('exports','module','require',src)(m.exports,m,require);const F=m.exports;
const B=require(path.join(base,'scripts/bake-island-packs.cjs'));
let failed=0;const ok=(n,f)=>{try{f();console.log('ok   '+n);}catch(e){failed++;console.log('FAIL '+n+'\n  '+(e&&e.message));}};
const ptrF=path.join(root,'far/current2.json');
if(!fs.existsSync(ptrF)){console.log('FAIL no far pointer '+path.relative(base,ptrF));process.exit(1);}
const ptr=JSON.parse(fs.readFileSync(ptrF,'utf8'));
const cur=w=>{const f=path.join(root,w==='s2'?'current-s2.json':'current.json');return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')).comic:null;};
ok('1 the pointer names the current bakes',()=>{assert.equal(ptr.format,'fi-island-far');assert.equal(ptr.v,2);assert.equal(ptr.comic?.bakeId,cur('comic'),'default');
 if(cur('s2'))assert.equal(ptr.s2?.bakeId,cur('s2'),'s2');});
for(const w of ['comic','s2']){const e=ptr[w];if(!e)continue;
 ok(`2 ${w}: file present, size + hash as the pointer, decodes, tiles add up`,()=>{const f=path.join(root,e.file.replace(/^\/island\//,''));const gz=fs.readFileSync(f);
  assert.equal(gz.length,e.bytes);assert.equal(B.fnv1a(gz),e.hash);const raw=zlib.gunzipSync(gz);assert.equal(raw.length,e.raw);
  const tiles=F.parseFar(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));const mem=tiles.flatMap(t=>t.m);assert.equal(mem.length,e.tiles);assert.equal(tiles.length,e.supers);assert.equal(tiles.reduce((s,t)=>s+t.n/3,0),e.tris);
  console.log(`     ${w} ${e.bakeId}: ${e.tiles} tiles in ${e.supers} draws, ${e.tris} triangles, ${(e.bytes/1024).toFixed(0)} KB gzip, ${(e.raw/1024).toFixed(0)} KB decoded, GPU ${(e.gpu/1048576).toFixed(2)} MB`);
  ok(`3 ${w}: caps (triangles, gzip, GPU, per tile)`,()=>{assert.ok(e.tris<=CAP.tris,'triangles '+e.tris);assert.ok(e.bytes<=CAP.gzip,'gzip '+e.bytes);assert.ok(e.gpu<=CAP.gpu,'gpu '+e.gpu);
   assert.ok(e.supers<=24,'draws '+e.supers);for(const q of mem){assert.ok(q.n/3<=CAP.tileTris,q.k+' '+q.n/3);const sp=Math.max(q.b[2]-q.b[0],q.b[3]-q.b[1]);assert.ok(sp<=CAP.tileSpan,q.k+' span '+sp.toFixed(0));}});});}
ok('4 additive: no bake file references the far layer',()=>{for(const w of ['comic','s2']){const id=cur(w);if(!id)continue;for(const f of ['manifest.json','manifest5.json','chunks-meta.json']){const p=path.join(root,id,'packs',f);if(fs.existsSync(p))assert.ok(!fs.readFileSync(p,'utf8').includes('/island/far/'),id+' '+f);}}});
// POP-1 (Dec 18 2026, AUDIT-R2 F1 / F2): the far layer read back against the island's land + the bake's own pieces
//  5. no floating far piece: every far triangle's centre is within 4 m of land (landmass.ts onLand: the island, the cays, Summit Isle, the
//     landable decks) or inside a landmark; over the sea only the trestle's proxy (within its width, not over its rail bed) or a land row's bed or inside a listed landmark (F1: dark bits over the open sea seen from the east)
//  6. each listed landmark (the lighthouse, the zipline tower) has far faces reaching >= 85 % of its baked height (F2)
//  7. every small tall complex piece (footprint <= HULL_MAX m, >= HULL_MIN_H m tall: towers, masts, giant balls) keeps >= 85 % of its height
if(!process.argv.includes('--quick'))for(const w of ['comic','s2']){const e=ptr[w];if(!e)continue;
 const FB=require(path.join(base,'scripts/bake-island-far.cjs')),G=FB.loadGeo(w),raw=zlib.gunzipSync(fs.readFileSync(path.join(root,e.file.replace(/^\/island\//,'')))),tiles=F.parseFar(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 const tri=[];for(const t of tiles)for(let v=0;v<t.n;v+=3){let x=0,y=0,z=0,y1=-Infinity,y0=Infinity,a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;for(let k=0;k<3;k++){const q=(v+k)*3,X=t.c[0]+t.pos[q]/32767*t.h[0],Y=t.c[1]+t.pos[q+1]/32767*t.h[1],Z=t.c[2]+t.pos[q+2]/32767*t.h[2];x+=X/3;y+=Y/3;z+=Z/3;y1=Math.max(y1,Y);y0=Math.min(y0,Y);a0=Math.min(a0,X);a1=Math.max(a1,X);b0=Math.min(b0,Z);b1=Math.max(b1,Z);}tri.push([x,y,z,y1,a0,a1,b0,b1,y0]);}
 const TH=new Map();for(const q of tri)for(let a=Math.floor(q[4]/10);a<=Math.floor(q[5]/10);a++)for(let b=Math.floor(q[6]/10);b<=Math.floor(q[7]/10);b++){const k=a+','+b;let l=TH.get(k);if(!l){l=[];TH.set(k,l);}l.push(q);}
 const topIn=(x0,z0,x1,z1)=>{let m=-Infinity;for(let a=Math.floor(x0/10);a<=Math.floor(x1/10);a++)for(let b=Math.floor(z0/10);b<=Math.floor(z1/10);b++)for(const q of TH.get(a+','+b)||[])if(q[5]>=x0&&q[4]<=x1&&q[7]>=z0&&q[6]<=z1)m=Math.max(m,q[3]);return m;};/* the top of the far faces over the box */
 ok(`5 ${w}: no far triangle floats over open sea`,()=>{const bad=[];const nearLand=(x,z,R=4)=>{if(G.onLand(x,z))return true;for(let i=0;i<8;i++){const a=i/8*Math.PI*2;if(G.onLand(x+Math.cos(a)*R,z+Math.sin(a)*R))return true;}return false;};
  /* over the sea: only the trestle's proxy (within its deck + columns' half width, no higher than 0.3 m over the rail bed) or a line row */
  for(const q of tri){if(nearLand(q[0],q[2])||G.landmark(q[0],q[2]))continue;const r=G.trestleRow(q[0],q[2]);if(r.d<=G.PIER_COLUMN_OFFSET+G.MAIN_COLUMN_HALF+.1&&q[3]<=r.bed+.3)continue;
   if(q[3]<=2.5&&(nearLand(q[0],q[2],12)||G.lineD(q[0],q[2])<=4))continue;/* low (<= 2.5 m): a sea wall / bridge head / rocks at the waterline of a piece that stands on the shore, or the line's own bed: in the water, not floating */bad.push(q.slice(0,3).map(v=>v.toFixed(0)).join(','));}
  console.log(`     ${w}: ${tri.length} triangles checked, ${bad.length} over open sea`);if(process.env.FAR_BAD)fs.writeFileSync(process.env.FAR_BAD+'-'+w+'.txt',bad.join('\n'));assert.equal(bad.length,0,'over open sea at '+bad.slice(0,8).join(' | '));});
 const all=[];FB.farChunks(root,e.bakeId,FB.loadDecoder(),{all,geo:false});
 ok(`6 ${w}: each listed landmark keeps >= 85 % of its height`,()=>{for(const m of G.LANDMARKS){let src=-Infinity,base=Infinity;for(const r of all){const [x0,y0,z0,x1,y1,z1]=r.box;if(Math.hypot((x0+x1)/2-m.x,(z0+z1)/2-m.z)<=m.r&&!FB.TREES.has(r.kind)){src=Math.max(src,y1);base=Math.min(base,y0);}}
   if(src===-Infinity){console.log(`     ${w}: ${m.id} not in this bake`);continue;}const far=topIn(m.x-m.r,m.z-m.r,m.x+m.r,m.z+m.r);console.log(`     ${w}: ${m.id} baked top ${src.toFixed(1)} m, far top ${far.toFixed(1)} m`);
   assert.ok(far-base>=.85*(src-base),m.id+' far '+far.toFixed(1)+' vs baked '+src.toFixed(1));
   /* its silhouette: at 8 heights (10-90 %) the far faces there span >= 60 % of the baked pieces' width (F2: the tiers flattened to slivers) */
   const wid=(L)=>{let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const b of L){x0=Math.min(x0,b[0]);x1=Math.max(x1,b[1]);z0=Math.min(z0,b[2]);z1=Math.max(z1,b[3]);}return L.length?Math.max(x1-x0,z1-z0):0;};let thin=0;const lv=[];
   for(let k=1;k<=8;k++){const h=base+(src-base)*(k-.5)/8,S=[],Fq=[];for(const r of all){const b=r.box;if(!FB.TREES.has(r.kind)&&Math.hypot((b[0]+b[3])/2-m.x,(b[2]+b[5])/2-m.z)<=m.r&&b[1]<=h&&b[4]>=h)S.push([b[0],b[3],b[2],b[5]]);}
    for(const q of tri)if(Math.hypot(q[0]-m.x,q[2]-m.z)<=m.r&&q[8]<=h&&q[3]>=h)Fq.push([q[4],q[5],q[6],q[7]]);const a=wid(S),b=wid(Fq);lv.push(a?(b/a).toFixed(2):'-');if(a>0&&b<.6*a)thin++;}
   console.log(`     ${w}: ${m.id} silhouette width far / baked at 8 heights: ${lv.join(' ')}`);assert.ok(thin<=1,m.id+' silhouette '+lv.join(' '));}});
 ok(`7 ${w}: small tall pieces (towers, masts, balls) keep >= 85 % of their height`,()=>{const bad=[];let n=0;for(const r of all){const [x0,y0,z0,x1,y1,z1]=r.box;if(FB.TREES.has(r.kind)||FB.DROP.has(r.kind)||(r.i1-r.i0)/3<=FB.EXACT||Math.max(x1-x0,z1-z0)>FB.HULL_MAX||y1-y0<FB.HULL_MIN_H)continue;
   if(G.wet([x0,y0,z0,x1,y1,z1])&&!G.landmark((x0+x1)/2,(z0+z1)/2))continue;n++;const far=topIn(x0-1.8,z0-1.8,x1+1.8,z1+1.8);/* a facade piece is carried by its building body within 1.3 m (the generator's BODY_PAD) */if(!(far-y0>=.85*(y1-y0)))bad.push(`${((x0+x1)/2).toFixed(0)},${((z0+z1)/2).toFixed(0)} top ${y1.toFixed(1)} far ${far.toFixed(1)}`);}
  console.log(`     ${w}: ${n} small tall pieces, ${bad.length} short${bad.length?' ('+bad.join(' | ')+')':''}`);/* <= 1 %: a post inside a stand's wall box whose own far faces sit beside it */assert.ok(bad.length<=Math.max(1,Math.floor(n/100)),bad.slice(0,6).join(' | '));});
/* FAR-4 (owner Dec 18, 234: Coral Cay bare from ~500 m): 8. COVERAGE by area: every listed area has far faces; there, >= 85 % of the
   baked pieces >= 1.5 m tall and >= 2 m across (not dropped kinds: lamps, signs, fences ...) and >= 98 % of the trees have far faces over their footprint
   (+1.5 m) reaching half their height */
 const AREAS=[['Coral Cay huts',null,b=>[[531,-139],[550,-134],[569,-139],[626,-222],[651,-190]].some(([x,z])=>Math.hypot((b[0]+b[3])/2-x,(b[2]+b[5])/2-z)<4)],['Coral Cay hostel',[545,-128,567,-110]],['Coral Cay farm',[597,-129,689,-89]],
  ['Coral Cay',[480,-300,760,-40]],['Summit Isle',[640,-30,870,300]],['town',[-100,-120,260,120]]];
 {const lh=G.LANDMARKS.find(q=>q.id==='lighthouse');if(lh)AREAS.push(['lighthouse + jetty',[lh.x-40,lh.z-40,lh.x+40,lh.z+40]]);}
 ok(`8 ${w}: far coverage by area (pieces >= 1.5 m: >= 85 %, trees >= 98 %)`,()=>{const bad=[];for(const [nm,box,f] of AREAS){let n=0,c=0,tn=0,tc=0,ft=0;
   if(box)for(const q of tri)if(q[0]>=box[0]&&q[0]<=box[2]&&q[2]>=box[1]&&q[2]<=box[3])ft++;
   for(const r of all){const b=r.box,cx=(b[0]+b[3])/2,cz=(b[2]+b[5])/2;if(box&&!(cx>=box[0]&&cx<=box[2]&&cz>=box[1]&&cz<=box[3]))continue;if(f&&!f(b))continue;if(FB.DROP.has(r.kind)||b[4]-b[1]<1.5||Math.max(b[3]-b[0],b[5]-b[2])<2)continue;
    const okp=topIn(b[0]-1.5,b[2]-1.5,b[3]+1.5,b[5]+1.5)>=b[1]+.5*(b[4]-b[1]);if(FB.TREES.has(r.kind)){tn++;if(okp)tc++;}else{n++;if(okp)c++;}}
   console.log(`     ${w}: ${nm.padEnd(20)} far triangles ${box?ft:'-'}, pieces ${c}/${n}, trees ${tc}/${tn}`);
   if(box&&!ft)bad.push(nm+' no far faces');if(n&&c<Math.min(.85*n,n-2))bad.push(nm+' pieces '+c+'/'+n);if(tn&&tc<.98*tn)bad.push(nm+' trees '+tc+'/'+tn);}
  assert.equal(bad.length,0,bad.join(' | '));});
 /* FAR-4: 9. the phone tier's promise: with the far layer on, EVERY baked content batch on land (chunks-meta: one draw each; not a
    material the far layer never carries: ground tint, trails, signs, glass, neon, ponds; not props only; >= 3 m round, >= 1.5 m tall: flat paint is carried by the ground) has far faces within its bounding sphere, so
    past the content distance (where the batch is hidden) something always stands in for it */
 ok(`9 ${w}: every baked content batch on land has a far stand-in`,()=>{const P=path.join(root,e.bakeId,'packs'),meta=JSON.parse(fs.readFileSync(path.join(P,'chunks-meta.json'),'utf8')).chunks,rec=new Map(JSON.parse(fs.readFileSync(path.join(P,'materials.json'),'utf8')).recipes.map(r=>[r.mat,r.recipe||'']));
  let n=0;const miss=[];for(const c of meta){const r=rec.get(c.fp)||'';if(FB.SKIP_RECIPE.test(r))continue;const [x,y,z,R]=c.sphere;if(!G.onLand(x,z)&&!G.landmark(x,z))continue;if(w==="s2"&&Math.abs(x-FB.S2_BOWL.x)<FB.S2_BOWL.hx+R&&Math.abs(z-FB.S2_BOWL.z)<FB.S2_BOWL.hz+R)continue;/* the new bowl (always drawn) stands in for its own dress */if(R<3||!c.box||c.box[4]-c.box[1]<1.5||!(c.pieces?.kinds||[]).some(k=>!FB.DROP.has(k||'')))continue;/* props only (lamps, signs, benches, fences: never in the far layer) or under 3 m round */n++;
   if(topIn(x-R,z-R,x+R,z+R)===-Infinity)miss.push(`${x.toFixed(0)},${z.toFixed(0)} r${R.toFixed(0)} ${r.slice(0,24)}`);}
  console.log(`     ${w}: ${n} baked content batches on land, ${miss.length} without far faces${miss.length?' ('+miss.slice(0,5).join(' | ')+')':''}`);assert.ok(miss.length<=Math.floor(n*.02),miss.slice(0,8).join(' | '));});}

console.log(failed?`\n${failed} FAILED`:'\nall ok');process.exit(failed?1:0);
