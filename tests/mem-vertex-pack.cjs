#!/usr/bin/env node
// lib/graphics/vertexPack.ts (Nov 30 2026, memory lane C): compact vertex formats for the merged island chunks.
// Round-trip bounds (normals Int16n, colours Uint16n, uv half float only when exact), the uv presence rule (all-zero uv dropped only
// when allowed, the material's generic uv set to 0), Float32 fallbacks (colour above 1, normal outside [-1,1], inexact uv), the merge
// matches mergeGeometries for position / index, the source geometries keep their attributes, the switch, and world.ts wiring.
'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript');
const ROOT=path.resolve(__dirname,'..');
(async()=>{
const T=await import('three'),BGU=await import('three/examples/jsm/utils/BufferGeometryUtils.js');
const src=ts.transpileModule(fs.readFileSync(path.join(ROOT,'lib/graphics/vertexPack.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const m={exports:{}};vm.runInNewContext(src,{module:m,exports:m.exports,require:id=>id==='three'?T:{},URLSearchParams,Object,Math,Float32Array,Int16Array,Uint16Array,Int8Array,Uint8Array});
const P=m.exports;
// 1. scalar round trips
let worstN=0;for(let i=0;i<=20000;i++){const v=-1+i/10000;worstN=Math.max(worstN,Math.abs(P.unpackNormal(P.packNormal(v))-v));}
assert.ok(worstN<=1/65534+1e-12,'normal error '+worstN);
let worstC=0;for(let i=0;i<=20000;i++){const v=i/20000;worstC=Math.max(worstC,Math.abs(P.packUnit16(v)/65535-v));}
assert.ok(worstC<=1/131070+1e-12,'colour error '+worstC);
assert.ok(worstC*255<.01,'colour error is under 1/100 of an 8-bit level');
assert.equal(P.exactHalf(0),0);assert.equal(P.exactHalf(.5),T.DataUtils.toHalfFloat(.5));assert.equal(P.exactHalf(.1),-1);assert.equal(P.exactHalf(70000),-1);assert.equal(P.exactHalf(123.25),T.DataUtils.toHalfFloat(123.25));
// 2. a batch: random unit normals, colours in [0,1], all-zero uv
const piece=(n,{color=()=>Math.random(),uv=()=>0,normal}={})=>{const g=new T.BufferGeometry(),p=new Float32Array(n*3),nr=new Float32Array(n*3),c=new Float32Array(n*3),u=new Float32Array(n*2);
 for(let i=0;i<n;i++){p.set([Math.random()*500,Math.random()*30,Math.random()*500],i*3);const v=normal?normal(i):new T.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize();nr.set([v.x,v.y,v.z],i*3);c.set([color(),color(),color()],i*3);u.set([uv(i),uv(i)],i*2);}
 g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nr,3));g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('uv',new T.BufferAttribute(u,2));g.setIndex(Array.from({length:n},(_,i)=>i));return g;};
const parts=[piece(300),piece(500)],ref=BGU.mergeGeometries(parts.map(g=>g.clone()));const mat=new T.MeshStandardMaterial({vertexColors:true});
const out=P.mergePacked(parts,BGU.mergeGeometries,{material:mat,dropZeroUv:true});
assert.ok(out.getAttribute('normal').array instanceof Int16Array&&out.getAttribute('normal').normalized,'normal Int16 normalized');
assert.ok(out.getAttribute('color').array instanceof Uint16Array&&out.getAttribute('color').normalized,'colour Uint16 normalized');
assert.equal(out.getAttribute('uv'),undefined,'all-zero uv dropped');assert.equal(JSON.stringify(mat.defaultAttributeValues.uv),"[0,0]",'generic uv set to 0');
assert.deepEqual(Array.from(out.getAttribute('position').array),Array.from(ref.getAttribute('position').array),'positions unchanged');
assert.deepEqual(Array.from(out.index.array),Array.from(ref.index.array),'index unchanged');
let dn=0,dc=0,dl=0;const a=out.getAttribute('normal'),b=ref.getAttribute('normal'),ca=out.getAttribute('color'),cb=ref.getAttribute('color');
for(let i=0;i<a.count;i++){for(let k=0;k<3;k++){dn=Math.max(dn,Math.abs(a.getComponent(i,k)-b.getComponent(i,k)));dc=Math.max(dc,Math.abs(ca.getComponent(i,k)-cb.getComponent(i,k)));}
 dl=Math.max(dl,Math.abs(new T.Vector3().fromBufferAttribute(a,i).length()-1));}
assert.ok(dn<=1/65534+1e-9&&dc<=1/131070+1e-9,'merged errors '+dn+' '+dc);assert.ok(dl<1e-4,'normal length '+dl);
for(const g of parts)for(const k of ['normal','color','uv'])assert.ok(g.getAttribute(k),'source keeps '+k);
// 3. uv kept: not allowed to drop -> half float (zeros are exact); inexact uv -> Float32; exact simple weights -> half float
{const o=P.mergePacked([piece(50),piece(60)],BGU.mergeGeometries,{dropZeroUv:false});const u=o.getAttribute('uv');assert.ok(u.isFloat16BufferAttribute&&u.getX(5)===0,'zero uv kept as half');}
{const o=P.mergePacked([piece(50,{uv:i=>i*.1+.013})],BGU.mergeGeometries,{dropZeroUv:true});const u=o.getAttribute('uv');assert.ok(u.array instanceof Float32Array&&!u.isFloat16BufferAttribute,'inexact uv stays Float32');}
{const o=P.mergePacked([piece(50,{uv:i=>(i%5)*.25})],BGU.mergeGeometries,{dropZeroUv:true});const u=o.getAttribute('uv');assert.ok(u.isFloat16BufferAttribute,'exact weights as half');for(let i=0;i<50;i++)assert.equal(u.getX(i),(i%5)*.25);}
// 4. fallbacks: a colour above 1 keeps the batch's colours Float32 (no clamp); a normal outside [-1,1] keeps Float32
{const o=P.mergePacked([piece(40),piece(40,{color:()=>1.08})],BGU.mergeGeometries,{dropZeroUv:true});assert.ok(o.getAttribute('color').array instanceof Float32Array,'colour > 1 stays Float32');assert.ok(Math.abs(o.getAttribute('color').getX(45)-1.08)<1e-6);}
{const o=P.mergePacked([piece(40,{normal:()=>new T.Vector3(1.5,0,0)})],BGU.mergeGeometries,{dropZeroUv:true});assert.ok(o.getAttribute('normal').array instanceof Float32Array,'normal > 1 stays Float32');}
// 5. the material samples uv -> no drop rule
assert.equal(P.samplesUv(new T.MeshStandardMaterial()),false);assert.equal(P.samplesUv(new T.MeshStandardMaterial({map:new T.Texture()})),true);assert.equal(P.samplesUv(new T.ShaderMaterial()),true);
assert.equal(P.attributeScale(a),1/32767);assert.equal(P.attributeScale(ca),1/65535);assert.equal(P.attributeScale(ref.getAttribute('position')),1);
// 6. switches: on unless mem_<name>=0
assert.equal(P.memOn('pack',''),false,'pack off by default');assert.equal(P.memOn('pack','?mem_pack=0'),false);assert.equal(P.memOn('pack','?x=1&mem_pack=1'),true);assert.equal(P.memOn('uv',''),true);assert.equal(P.memOn('uv','?mem_uv=0'),false);assert.equal(P.memOn('direct',''),true);assert.equal(P.memOn('direct','?mem_direct=0'),false);assert.equal(P.memOn('free2','?mem_free2=0'),false);
// 7. world.ts wiring
const w=fs.readFileSync(path.join(ROOT,'lib/town/world.ts'),'utf8');
// Combined branch (Nov 30): world.ts also imports memOn from lib/memSwitches.ts (lane B, every switch default ON). A second `memOn` import
// made the merged file read `pack` through the lane B reader (ON), so vertexPack's reader is imported as geoMemOn and must stay the one used.
assert.match(w,/import \{memOn as geoMemOn,[^}]*\} from '\.\.\/graphics\/vertexPack'/,'vertexPack memOn imported under its own name');assert.equal((w.match(/import \{memOn[,}]/g)||[]).length,1,'only one plain memOn import in world.ts');
assert.match(w,/packChunks=geoMemOn\('pack'\),packUv=geoMemOn\('uv'\)/);assert.match(w,/const directMerge=geoMemOn\('direct'\)/);assert.match(w,/const baked:T\.BufferGeometry\|null=null;/);assert.match(w,/const merged=baked\?\?\(direct\?mergeDirect\(batch\.pieces,material,packChunks&&!neon,packUv&&!neon,dropUv\)/);assert.match(w,/dropUv=!fadeMaterials\.has\(material as T\.Material\)&&!samplesUv\(material as T\.Material\)/);
console.log('mem-vertex-pack: ok (normal err '+worstN.toExponential(2)+', colour err '+worstC.toExponential(2)+')');
})().catch(e=>{console.error(e);process.exit(1);});
