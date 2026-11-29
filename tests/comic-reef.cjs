// Comic look reef kit and the under-water feel (lib/town/comicReef.ts; Nov 28 2026, owner: "fix the coral to match the style and also
// have it kind of blurred since it's in the water", "also blur farther things away").
// 1. Every kit piece builds in Node: one non-indexed geometry with position / normal / color / aSway, finite, unit normals, round
//    shading (hardly a flat-shaded triangle on the round forms), the same seed gives the same piece, inside its triangle budget.
// 2. The instanced kit (clear-water window, dive shoal preview): four shapes with the shipped kit's attributes, and NOT dearer than
//    the shipped kit at the window's own mix of kinds; the fishing seabeds (one merged mesh per spot) build from the kit at every
//    shore spot, desktop and phone, at or under the shipped triangle totals.
// 3. Palette: every theme colour lands in a reef hue family, saturated and mid-light (never muddy); rocks are cool.
// 4. Fish repaint: same triangles, pale belly, dark source paint (eyes) kept.
// 5. The feel is wired and gated: the composite's under-water ink test and ranges, `&uwblur`, the sea level mark and the dive room's
//    ranges exist only under the comic look; the shipped builders are untouched without it.          usage: node tests/comic-reef.cjs
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const base=path.resolve(__dirname,'..'),T=require(path.join(base,'node_modules/three'));
(async()=>{
 const utils=await import(path.join(base,'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'));
 // a small module loader (the pattern of scripts/island-world-load.cjs, without building the town): one context per look
 const loader=search=>{const cache=new Map(),storage={getItem:()=>null,setItem(){},removeItem(){}};
  const sandbox={console:{log(){},warn(){},error:console.error,info(){}},Math,URLSearchParams,performance,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,Uint8ClampedArray,Float64Array,Map,Set,WeakMap,WeakSet,Date,JSON,Array,Object,Promise,Number,String,Symbol,Error,
   window:{matchMedia:()=>({matches:false}),location:{search},localStorage:storage,addEventListener(){},devicePixelRatio:1},localStorage:storage,navigator:{userAgent:'node'},document:{createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>({data:new Uint8ClampedArray(4),addColorStop(){}})}),style:{}}),addEventListener(){}},setTimeout,clearTimeout,queueMicrotask,process:{env:{}}};
  const resolve=(from,id)=>{const p=id.startsWith('@/')?path.join(base,id.slice(2)):path.resolve(path.dirname(from),id);for(const c of [p+'.ts',p+'.tsx',path.join(p,'index.ts'),p])if(fs.existsSync(c)&&fs.statSync(c).isFile())return c;throw new Error('cannot resolve '+id+' from '+from);};
  const load=file=>{if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);if(file.endsWith('.json')){m.exports=JSON.parse(fs.readFileSync(file,'utf8'));return m.exports;}
   const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
   vm.runInNewContext(out,{...sandbox,module:m,exports:m.exports,require:id=>id==='three'?T:id.includes('BufferGeometryUtils')?utils:(id.startsWith('.')||id.startsWith('@/'))?load(resolve(file,id)):require(require.resolve(id,{paths:[base]}))});return m.exports;};
  return rel=>load(path.join(base,rel));};
 const LC=loader('?look=comic'),LS=loader('');
 const K=LC('lib/town/comicReef.ts'),look=LC('lib/graphics/comicLook.ts');assert.equal(look.comicOn(),true);assert.equal(LS('lib/graphics/comicLook.ts').comicOn(),false);
 const rngOf=seed=>{let s=seed;return ()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};},tri=g=>g.getAttribute('position').count/3,C=h=>new T.Color(h);
 let checks=0;const ok=(name,fn)=>{fn();checks++;console.log('ok   '+name);};
 const sound=(name,g)=>{assert.ok(!g.index,name+': non-indexed');for(const a of ['position','normal','color','aSway'])assert.ok(g.getAttribute(a),name+': '+a);assert.ok(!g.getAttribute('uv'),name+': no uv');
  const P=g.getAttribute('position'),N=g.getAttribute('normal'),Cc=g.getAttribute('color'),S=g.getAttribute('aSway');assert.equal(P.count%3,0);assert.equal(N.count,P.count);assert.equal(Cc.count,P.count);assert.equal(S.count,P.count);
  for(let i=0;i<P.count;i++){for(const v of [P.getX(i),P.getY(i),P.getZ(i),Cc.getX(i),Cc.getY(i),Cc.getZ(i),S.getX(i)])assert.ok(Number.isFinite(v),name+': finite');
   const l=Math.hypot(N.getX(i),N.getY(i),N.getZ(i));assert.ok(Math.abs(l-1)<1e-3,name+': unit normal ('+l+')');assert.ok(S.getX(i)>=0&&S.getX(i)<=1.0001,name+': sway 0..1');assert.ok(Cc.getX(i)>=0&&Cc.getX(i)<=1.0001&&Cc.getY(i)<=1.0001&&Cc.getZ(i)<=1.0001,name+': colour 0..1');}
  return tri(g);};
 const flatShare=g=>{const N=g.getAttribute('normal');let flat=0;for(let i=0;i<N.count;i+=3){const d=(a,b)=>Math.hypot(N.getX(a)-N.getX(b),N.getY(a)-N.getY(b),N.getZ(a)-N.getZ(b));if(d(i,i+1)<1e-4&&d(i,i+2)<1e-4)flat++;}return flat/(N.count/3);};
 const pink=C('#f2709c'),green=C('#5fb07a'),tip=C('#d8f0c0'),stone=C('#6f7fa6');
 // [builder, triangle ceiling, round (flat-shaded share must be small)]
 const pieces={boulder:[r=>K.boulder(r,1,stone,green),60,true],boulderBig:[r=>K.boulder(r,1,stone,null,.6,10,5),95,true],brain:[r=>K.brain(r,.5,pink),60,true],branch:[r=>K.branch(r,1,pink),140,true],stag:[r=>K.stag(r,1,pink),170,true],
  fan:[r=>K.fan(r,1,pink),110,false],barrel:[r=>K.barrel(r,1,pink),90,true],plate:[r=>K.plate(r,.5,pink),65,true],table:[r=>K.table(r,.6,pink),75,true],tube:[r=>K.tube(r,1,pink),130,true],soft:[r=>K.soft(r,1,pink),70,true],
  bubble:[r=>K.bubble(r,.5,pink),125,true],grass:[r=>K.grass(r,.6,green,tip),64,false],kelp:[r=>K.kelp(r,2,green,tip),80,false],star:[r=>K.star(r,.15,pink),10,false],urchin:[r=>K.urchin(r,C('#3a2a4a'),C('#c9a0e0')),50,false],
  anemone:[r=>K.mergePieces(K.anemone(r,.5,pink,C('#c25fd1'))),125,true]};
 ok('every kit piece: one painted, smooth, deterministic geometry inside its budget',()=>{const rows=[];
  for(const [name,[build,max,round]] of Object.entries(pieces)){let most=0;for(const seed of [7,1234,99991]){const g=build(rngOf(seed)),n=sound(name,g);most=Math.max(most,n);assert.ok(n<=max,`${name}: ${n} triangles > ${max}`);
    if(round)assert.ok(flatShare(g)<.2,`${name}: ${(flatShare(g)*100).toFixed(0)} % of its triangles are flat shaded (faceted)`);
    const h=build(rngOf(seed));assert.deepEqual(Array.from(h.getAttribute('position').array.slice(0,60)),Array.from(g.getAttribute('position').array.slice(0,60)),name+': same seed, same piece');
    g.computeBoundingBox();assert.ok(g.boundingBox.min.y>-.3,name+': stands on y 0 ('+g.boundingBox.min.y+')');}rows.push(name+' '+most);}
  console.log('     triangles (most of three seeds): '+rows.join(', '));
  K.KIT.two=false;const one=tri(K.fan(rngOf(7),1,pink)),g1=tri(K.grass(rngOf(7),.6,green,tip));K.KIT.two=true;assert.equal(tri(K.fan(rngOf(7),1,pink)),one*2,'two windings by default (the reef materials cull back faces), one for a double-sided material');assert.equal(tri(K.grass(rngOf(7),.6,green,tip)),g1*2);});
 ok('smooth normals: a box keeps its edges, a blob shades round; the dive room smooths its own pieces with it',()=>{
  const box=K.comicSmooth(new T.BoxGeometry(1,1,1),.05);assert.equal(flatShare(box),1,'box edges stay edges');const ico=K.comicSmooth(new T.IcosahedronGeometry(1,0),.05);assert.equal(flatShare(ico),0,'an icosahedron lump shades round');assert.equal(tri(ico),20,'same triangles');});
 const uwC=LC('lib/town/fishing/underwater.ts'),uwS=LS('lib/town/fishing/underwater.ts');
 ok('the instanced kit: shipped attributes, not dearer than the shipped kit at the window\'s mix (45 % fan, 40 % branch, 15 % mound)',()=>{
  const c=uwC.clearReefKit(),s=uwS.clearReefKit(),n={},m={};for(const k of ['mound','branch','fan','grass']){n[k]=sound('kit.'+k,c[k]);m[k]=tri(s[k]);for(const a of ['position','normal','color','aSway'])assert.ok(s[k].getAttribute(a));
   c[k].computeBoundingBox();const b=c[k].boundingBox;assert.ok(b.max.x-b.min.x>(k==='grass'?.3:.7)&&b.max.x-b.min.x<1.9,k+' about 1 m across ('+(b.max.x-b.min.x).toFixed(2)+')');}
  const mix=o=>.45*o.fan+.4*o.branch+.15*o.mound;console.log(`     kit triangles shipped -> comic: mound ${m.mound} -> ${n.mound}, branch ${m.branch} -> ${n.branch}, fan ${m.fan} -> ${n.fan}, grass ${m.grass} -> ${n.grass}; at the window's mix ${mix(m).toFixed(0)} -> ${mix(n).toFixed(0)}`);
  assert.ok(mix(n)<=mix(m),'coral formations dearer than shipped');assert.ok(n.grass<=m.grass,'grass dearer than shipped');
  assert.equal(tri(LS('lib/town/fishing/underwater.ts').clearReefKit().mound),m.mound);assert.notEqual(JSON.stringify(Array.from(s.mound.getAttribute('position').array.slice(0,30))),JSON.stringify(Array.from(c.mound.getAttribute('position').array.slice(0,30))),'the comic kit is its own shapes');});
 ok('fishing seabeds: every shore spot builds from the kit (desktop + phone), at or under the shipped triangles',()=>{
  const n=64,size=80,lift=new Float32Array(n*n).fill(-3),field={box:new T.Vector4(-40,-40,size,size),n,size,lift,distance:(x,z)=>z+8},spots=LC('lib/town/fishing/fishSpots.ts').FISH_SPOTS.filter(s=>!s.deep);assert.ok(spots.length>10);
  const tot={c:[0,0],s:[0,0]};let worst=0,worstId='';
  for(const s of spots)for(const phone of [false,true]){const a=uwC.buildSeabedProps(field,uwC.reefTheme(s),{x:0,z:-9},{x:0,z:1},phone,uwC.reefSeed(s.id),phone?4.5:9,25),b=uwS.buildSeabedProps(field,uwS.reefTheme(s),{x:0,z:-9},{x:0,z:1},phone,uwS.reefSeed(s.id),phone?4.5:9,25);
   const g=a.mesh.geometry;for(const at of ['position','normal','color','aSway'])assert.ok(g.getAttribute(at),s.id+': '+at);for(const v of g.getAttribute('position').array)assert.ok(Number.isFinite(v));for(const v of g.getAttribute('color').array)assert.ok(Number.isFinite(v));
   {const at=new Set(b.pieces.map(q=>q.x.toFixed(3)+','+q.z.toFixed(3))),same=a.pieces.filter(q=>at.has(q.x.toFixed(3)+','+q.z.toFixed(3))).length;assert.ok(Math.abs(a.pieces.length-b.pieces.length)<=Math.max(3,b.pieces.length*.05)&&same>=a.pieces.length*.9,s.id+`: the shipped places (the shipped builder still advances the seeded random; a piece's own height can drop it): ${a.pieces.length} vs ${b.pieces.length}, ${same} in the same place`);}tot.c[+phone]+=a.triangles;tot.s[+phone]+=b.triangles;const q=a.triangles/b.triangles;if(q>worst){worst=q;worstId=s.id+(phone?' phone':'');}a.dispose();b.dispose();}
  console.log(`     ${spots.length} spots, triangles shipped -> comic: desktop ${tot.s[0]} -> ${tot.c[0]}, phone ${tot.s[1]} -> ${tot.c[1]}; worst spot ${worstId} x${worst.toFixed(2)}`);
  assert.ok(tot.c[0]<=tot.s[0]&&tot.c[1]<=tot.s[1],'the comic seabeds are dearer than the shipped ones');assert.ok(worst<=1.25,'one spot is over +25 %: '+worstId);});
 ok('palette: theme colours land in a reef hue family, saturated and mid-light; rocks are cool; greens stay green',()=>{
  const hsl={},dive=LC('lib/town/water/diveSpots.ts').DIVE_SPOTS,all=[...uwC.CLEAR_CORAL.accents,...uwC.CLEAR_CORAL.teal,...Object.values(uwC.CORAL_FAMILIES).flat(),...dive.flatMap(d=>d.theme.coral)];assert.ok(all.length>60);
  for(const h of all){const c=K.comicCoral(C(h));c.getHSL(hsl);if(C(h).getHSL({}).s<.12){assert.ok(hsl.l>.7,h+': a white stays pale');continue;}
   const deg=hsl.h*360,near=Math.min(...K.REEF_HUES.map(q=>Math.abs(((deg-q+540)%360)-180)));assert.ok(near<=32,`${h}: hue ${deg.toFixed(0)} is ${near.toFixed(0)} deg from a family`);assert.ok(hsl.s>=.59&&hsl.l>=.53&&hsl.l<=.69,`${h}: muddy (s ${hsl.s.toFixed(2)}, l ${hsl.l.toFixed(2)})`);}
  for(const h of ['#6d7f7e','#5d6a63','#6a6f82','#7f8d84','#3a2f2a']){K.comicRock(C(h)).getHSL(hsl);assert.ok(hsl.h>.55&&hsl.h<.72&&hsl.s<=.25&&hsl.l>=.43,'rock '+h+' is cool mid stone');}
  for(const h of ['#6a9c58','#6a5a1e','#d8bc3a','#5aa652']){K.comicGreen(C(h)).getHSL(hsl);assert.ok(hsl.h*360>=55&&hsl.h*360<=166,'green '+h+' ('+(hsl.h*360).toFixed(0)+')');}
  assert.equal(K.REEF_PALETTE.coral.length>=10,true);});
 ok('fish repaint: same triangles, a pale belly, the eye kept, a pattern by seed; the neutral variant stays light for instance colours',()=>{
  const body=new T.SphereGeometry(1,8,6).toNonIndexed();body.scale(1,.45,.3);const n=body.getAttribute('position').count,col=new Float32Array(n*3);for(let i=0;i<n;i++){const eye=i<3;col.set(eye?[.02,.02,.03]:[.42,.5,.55],i*3);}body.setAttribute('color',new T.BufferAttribute(col,3));
  const before=tri(body);const seen=new Set();for(const seed of [0,1,2,3]){const g=body.clone();K.comicFish(g,seed);assert.equal(tri(g),before);const c=g.getAttribute('color'),p=g.getAttribute('position');assert.ok(c.getX(0)<.05,'eye kept');let belly=0,back=0,nb=0,nk=0;
    for(let i=3;i<n;i++){const l=c.getX(i)*.3+c.getY(i)*.59+c.getZ(i)*.11;assert.ok(Number.isFinite(l));if(p.getY(i)<-.25){belly+=l;nb++;}else if(p.getY(i)>.25){back+=l;nk++;}}assert.ok(belly/nb>back/nk+.08,'belly paler than the back (seed '+seed+')');seen.add(Array.from(c.array.slice(9,400)).map(v=>v.toFixed(2)).join());}
  assert.equal(seen.size,4,'four patterns');const g=body.clone();K.comicFish(g,1,true);const c=g.getAttribute('color');let hi=0;for(let i=3;i<n;i++)hi=Math.max(hi,c.getX(i));assert.ok(hi>.9,'neutral paint stays light');
  const tt=body.clone();K.comicTwoTone(tt,C('#3f5f8f'),C('#f2efe6'));const q=tt.getAttribute('color'),pp=tt.getAttribute('position');let top=-1,bot=-1;for(let i=0;i<n;i++){if(pp.getY(i)>.4)top=q.getZ(i)-q.getX(i);if(pp.getY(i)<-.4)bot=q.getX(i);}assert.ok(top>.1&&bot>.7,'two-tone: a deep back, a pale belly');});
 ok('the under-water feel: wired in the one composite pass, cheaper than before, gated on the comic look',()=>{
  const F=look.COMIC_COMPOSITE_FRAG,src=f=>fs.readFileSync(path.join(base,f),'utf8'),CL=src('lib/graphics/comicLook.ts');
  assert.ok(F.includes('step(z*vUwRow,uUw.x)'),'under the sea surface: (almost) no ink');assert.ok(F.includes('smoothstep(uRange.x,uRange.y,1./c)')&&F.includes('smoothstep(uRange.z,uRange.w,z)*uUw.z'),'depth and ink ranges are uniforms (the dive room sets its own)');
  assert.ok(F.includes('uLin.x-d*uLin.y'),'the depth read\'s constants come from the CPU');assert.equal((F.match(/texture2D\(tDepth/g)||[]).length,2,'no extra depth read');assert.ok(!/texture2D\(tColor[^;]*\);[^]*texture2D\(tColor[^;]*uUw/.test(F),'no extra colour read for the under-water test');
  const U=look.COMIC_UNDERWATER;assert.ok(U.inkTo<=15&&U.inkFrom>=2&&U.inkFrom<U.inkTo,'dive ink: near the camera only');assert.ok(U.from>=5,'the near reef stays readable');assert.ok(U.line<1&&U.tint>0&&U.mix>look.COMIC_DEPTH.mix,'thin, tinted lines; a stronger fade than on land');assert.ok(U.skin>0&&U.skin<.2);
  assert.ok(/comicUwBlurOn\(\)[^]*?get\('uwblur'\)[^]*?!comicPhone\(\)/.test(CL),'&uwblur=1 / 0; default on off phones only');assert.equal(look.comicUwBlurOn(),true,'this test\'s window is a desktop');
  assert.ok(/ud\.comicSea===undefined\?-1e9/.test(CL)&&/if\(dv\)\{u\.uRange\.value\.set\(dv\.from,dv\.to,U\.inkFrom,U\.inkTo\)/.test(CL),'sea level and dive ranges come from the scene');
  assert.ok(src('lib/town/world.ts').includes('if(comicOn())scene.userData.comicSea=water.position.y;'),'the sea level mark only under the comic look');
  const DR=src('lib/graphics/diveRoom.ts');assert.ok(/const comic=comicOn\(\)/.test(DR)&&/if\(comic\)\{scene\.userData\.comicDive=/.test(DR),'the dive room marks its ranges only under the comic look');
  for(const m of ['if(comic){const c=kc(base);','if(comic)comicAdd(S);','if(comic)comicAdd(W);','if(comic)comicRockAt('])assert.ok(DR.includes(m),'dive room: '+m);assert.ok(DR.includes("solid(boxOf('crate',cm,1.1,.7,.8,0,.3,0));"),'the crates keep their solid');
  assert.equal(DR.split("solid(diveSolidRound('brain-coral',x,y+.1,z,.55*s,.34*s,.55*s));").length-1,2,'the kit\'s brain coral keeps the shipped solid');assert.equal(DR.split("solid(boxOf('table-coral',").length-1,2,'and the table coral its box');
  for(const f of ['lib/town/fishing/underwater.ts','lib/town/water/clearWindow.ts','lib/town/water/clearCreatures.ts','lib/graphics/divePreview.ts'])assert.ok(/comicOn\(\)/.test(src(f)),f+' is gated');
  const KS=src('lib/town/comicReef.ts');assert.ok(!/from '\.\/fishing|from '\.\.\/graphics|document\.|window\./.test(KS),'the kit is pure three.js (no game imports, no DOM)');});
 console.log(`PASS comic-reef: kit pieces, instanced kit and seabeds inside the shipped triangles, palette, fish repaint, under-water composite (${checks} checks)`);
})().catch(e=>{console.error('FAIL comic-reef\n',e);process.exit(1);});
