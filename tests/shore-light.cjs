#!/usr/bin/env node
// Light and shade on the raised shores (?shore=1; Dec 31 2026). usage: node tests/shore-light.cjs [-v]
//  1. everything tall that grows there, and every boulder, is in its mesh's list of shadows (a palm: trunk and crown)
//  2. boulders and cliffs carry the mark that keeps their own shadow off them (graphics/islandWind.ts STONE_UV); nothing that grows does
//  3. the words fit into the programs with the switch on; with it off the programs are what they were
const fs=require('node:fs'),path=require('node:path'),V=process.argv.includes('-v'),base=path.resolve(__dirname,'..');
const head=fs.readFileSync(path.join(__dirname,'west-tropic.cjs'),'utf8').split('{// 1')[0].replace("location:{search:'?look=comic'}","location:{search:'?look=comic&shore=1'}").replace(/^#!.*\n/,'');
const run=new Function('require','process','__dirname',head+'\n;return {assert,L,T,J,W,all,palms,kind,art};'),{assert,L,T,all:grown0,kind:kinds0}=run(id=>require(id.startsWith('..')?path.join(__dirname,id):id),process,__dirname);
/* join.ts lays the cliffs' plants without the palms, which come first in the list: so does this test */
const palms0=kinds0.filter(k=>k==='palm').length,all=grown0.slice(palms0),kind=kinds0.slice(palms0);
L('lib/graphics/groundTint.ts');/* the game has it long before the raised town builds: it hands over the ground's paint */
const WIND=L('lib/graphics/islandWind.ts'),WA=L('lib/town/wallArt.ts'),LOOK=L('lib/town/shoreWest/look.ts'),NEAR=L('lib/town/shoreWest/near.ts'),PL=L('lib/town/shoreWest/plants.ts');
const casts=mesh=>{const s=new Set(),ix=mesh.geometry.index.array;for(let i=0;i<mesh.userData.shadowCount;i++)s.add(ix[i]);return s;};
const seen=new Map(),drawn=mesh=>{if(!seen.has(mesh))seen.set(mesh,new Set(mesh.geometry.index.array));return seen.get(mesh);};
const tall=(mesh,parts,what)=>{const P=mesh.geometry.getAttribute('position'),S=casts(mesh),D=drawn(mesh);let lo=1e9,hi=-1e9,l=1e9,h=-1e9;for(const {start,count} of parts)for(let i=start;i<start+count;i++){if(!D.has(i))continue;const y=P.getY(i);lo=Math.min(lo,y);hi=Math.max(hi,y);if(S.has(i)){l=Math.min(l,y);h=Math.max(h,y);}}if(hi-lo<2.5)return 0;assert.ok(h>-1e8,what+' throws no shadow');assert.ok(l<lo+(hi-lo)*.25&&h>lo+(hi-lo)*.7,`${what}: its shadow is only of ${(l-lo).toFixed(1)} to ${(h-lo).toFixed(1)} of ${(hi-lo).toFixed(1)} m`);return 1;};
let n=0,stones=0;
{// 1, 2: the west cliffs
 const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial());mesh.name='island-chunk-west';const rows=NEAR.pairs(all),laid=LOOK.layWest(T,mesh,rows),uv=mesh.geometry.getAttribute('uv'),mix=mesh.geometry.getAttribute('aMix');
 all.forEach((g,k)=>{if(!NEAR.ONLY_NEAR.is(k)&&!'sv'.includes(kind[k])/* stones of a hand's height; strands that lie on the turf over the brink */)n+=tall(mesh,laid.of(k),`${g.kind} at ${g.foot.x.toFixed(0)},${g.foot.z.toFixed(0)}`);});
 let rock=0;for(let i=0;i<uv.count;i++){const own=uv.getY(i)===0&&uv.getX(i)<-.5;assert.equal(own,mix.getW(i)<-.3,'the stone\'s mark at corner '+i);rock+=own;}assert.ok(rock>1000);if(V)console.log('west: tall things',n,'rock corners',rock,'faces in the shadows',mesh.userData.shadowCount/3);}
{// 1, 2: the green hills, the bank, the isles
 const N=L('lib/town/shoreAll/northGreen.ts'),paint=new T.MeshStandardMaterial(),scene=new T.Scene(),c=new T.Mesh(new T.BufferGeometry(),paint);c.name='island-chunk-x';c.userData.pieces={kinds:['palm']};scene.add(c);
 const town={obstacles:[],roofObstacles:[],assets:[],propSpecs:[],setVisible(){},dispose(){}},it=N.plantNorth(scene,town,()=>.1,()=>3600);let r;do r=it.next();while(!r.done);
 for(const m of r.value){if(!m.userData.items)continue;const g=m.geometry,at=g.getAttribute('position'),uv=g.getAttribute('uv'),S=casts(m);for(const s of town.propSpecs)if(s.parts[0]?.attribute===at)n+=tall(m,s.parts,`${s.kind} at ${s.pivot.x.toFixed(0)},${s.pivot.z.toFixed(0)}`);
  let marked=0,cast=0;for(let i=0;i<uv.count;i++)if(uv.getY(i)===0&&uv.getX(i)<-.5){marked++;assert.ok(uv.getX(i)>-40,'the mark is out of its range');if(uv.getX(i)!==-2/* the road's rock faces lie on the bank */){assert.ok(S.has(i),`a boulder in ${m.name} throws no shadow`);cast++;}}stones+=cast;if(V)console.log(m.name,'stones',cast,'marked',marked,'faces in the shadows',m.userData.shadowCount/3);}
 assert.ok(stones>500,'boulders: '+stones);}
{// 3
 const Gate=L('lib/town/shoreHills/shoreGate.ts'),words=on=>{Gate.setShore(on);const m=new T.MeshStandardMaterial();WIND.patchIslandWind(m);WA.patchWalls(m);const s={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};m.onBeforeCompile(s,null);return {...s,key:m.customProgramCacheKey()};},a=words(true),b=words(false);Gate.setShore(undefined);
 assert.ok(a.vertexShader.includes('worldPosition.xyz+=uv.x*')&&a.fragmentShader.includes('#define COMIC_SOFT')&&a.fragmentShader.includes('float bK=')&&a.fragmentShader.includes('float bShade='));assert.ok(!/worldPosition\.xyz\+=|COMIC_SOFT|bK=|bShade=/.test(b.vertexShader+b.fragmentShader));assert.notEqual(a.key,b.key);
 assert.ok(L('lib/graphics/comicLook.ts').comicLightsChunk(T.ShaderChunk.lights_fragment_begin).includes('cW+=COMIC_SOFT;'));}
{// 4: a # word stands first on its line (Dec 31 2026: '{#if' took the whole town out of the picture, and only the browser said so)
 const texts=[];L('lib/town/shoreWest/rockLight.ts').rockLight((a,b)=>texts.push(b));L('lib/town/shoreHills/shoreGate.ts').setShore(true);const m=new T.MeshStandardMaterial();WIND.patchIslandWind(m);WA.patchWalls(m);const s={uniforms:{},vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader};m.onBeforeCompile(s,null);L('lib/town/shoreHills/shoreGate.ts').setShore(undefined);
 for(const t of [...texts,s.vertexShader,s.fragmentShader])for(const l of t.replace(/\/\*[\s\S]*?\*\//g,'').split('\n'))assert.ok(!/\S.*#(if|else|elif|endif|define|undef|include)/.test(l.replace(/^\s*#\w+/,'').replace(/\/\/.*/,'')),'a # word in the middle of a line: '+l.slice(0,120));}
{// 5: West Beach's palms (shoreHills/palmCast.ts): a chunk of palms with a ready list casts with the switch on, and only then
 const Gate=L('lib/town/shoreHills/shoreGate.ts'),{palmsCast}=L('lib/town/shoreHills/palmCast.ts'),{applyChunkMeta}=L('lib/town/prebuiltMeta.ts');
 const made=on=>{Gate.setShore(on);const m=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());applyChunkMeta(m,{key:'-10:-4:x:false:cd',i:0,pieces:{starts:[0],kinds:['palm']},shadowCount:12,cast:false,recv:true,cd:true,sphere:[0,0,0,1],box:[0,0,0,1,1,1],flags:{mAuto:false,mwAuto:false,vis:true,fc:true,ro:0},draw:[0,-1]});return m.castShadow;};
 assert.equal(made(true),true);assert.equal(made(false),false);Gate.setShore(true);assert.ok(!palmsCast(['palm'],undefined)&&!palmsCast(['lamp',''],6));Gate.setShore(undefined);}
console.log(`shore light OK: ${n} tall plants and ${stones} corners of boulders throw a shadow`);
