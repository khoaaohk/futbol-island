// CAM-W1 (Dec 16 2026): the comic look's facing term. Owner, low camera beside the Palm Street garage: "there is shadows showing
// through the futsal court": the garage ceiling (a down-facing plane whose light normals parkingGarage.ts sets UP for a pale sky
// fill) took the sun and the shadow map's lookup (pushed up by the normal bias through the 3 cm gap into the deck slab) found only
// the goals / rails / players standing on the court above. Run: node tests/comic-facing.cjs
//  1. The default grade's lights chunk carries ONE facing line: in the non-ground branch, behind three's receiveShadow uniform.
//  2. The rule (a JS mirror of the GLSL on real geometry): a face whose true orientation points away from the sun gets no cast
//     shadow (no sun at all), an up-facing one keeps it; honest normals change nothing (already the shade band).
//  3. The slab shades what is under it: the court deck casts (world.ts `put` rule), covers the garage, sits above the ceiling, and
//     the sun ray from the garage floor's middle passes through it.
//  4. Cost per fragment (tests/glsl-program-cost.cjs counter) for a shadow-receiving vertex-colour Standard program and for a
//     non-receiver / the ground: printed, and bounded.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('three');
const {createLoader,ROOT}=require('./summit-harness.cjs');
const P=require('./glsl-program-cost.cjs');
let failed=0;const ok=(name,fn)=>{try{fn();console.log('ok   '+name);}catch(e){failed++;console.log('FAIL '+name+'\n  '+(e&&e.stack||e));}};
global.window={location:{search:'?look=comic'},matchMedia:()=>({matches:true}),devicePixelRatio:3};
const load=createLoader();load('lib/graphics/shadowEdgeFade.ts');
const C=load('lib/graphics/comicLook.ts'),SH=load('lib/graphics/islandShadows.ts'),G=load('lib/town/parkingGarage.ts');
const stock={...T.ShaderChunk},chunks={...stock,...C.comicChunks(stock)};
// Dec 31 2026: a soft boulder (COMIC_SOFT > 0, lib/town/shoreAll/roundStone.ts) leaves the line out; every other program must still compile the plain "if(receiveShadow)" one
const FACING=/[ \t]*#ifdef COMIC_SOFT\n[ \t]*if\(receiveShadow&&COMIC_SOFT<=0\.\)\n[ \t]*#else\n[ \t]*if\(receiveShadow\)\n[ \t]*#endif\n[ \t]*\{vec3 cG=cross\(dFdx\(vViewPosition\),dFdy\(vViewPosition\)\);cSh\*=step\([^;]*\);\}\n/;
const L=new T.Vector3(...SH.SUN_OFFSET).normalize(),K=C.COMIC_FACING_AWAY;

ok('1. one facing line, default grade, non-ground branch, receivers only',()=>{
 assert.equal(C.comicGrade2(),false,'default grade');
 const s=chunks.lights_fragment_begin,m=FACING.exec(s);assert(m,'the facing line');
 assert(/^\s*if\(receiveShadow\)\s*\{vec3 cG/.test(P.preprocess(m[0],{})),'a program without COMIC_SOFT: every shadow receiver, no other condition');
 assert.equal(s.split('dFdx(vViewPosition)').length,2,'once');
 const g=s.indexOf('#ifdef COMIC_GROUND_BAND'),e=s.indexOf('#else',g),end=s.indexOf('#endif',e);
 assert(m.index>e&&m.index<end,'inside the #else of COMIC_GROUND_BAND (the ground keeps its program)');
 assert(new RegExp('step\\(-0?'+String(K).replace('.','\\.')+'\\*length\\(cG\\)').test(m[0]),'threshold = COMIC_FACING_AWAY');
 assert(/vec3 geometryPosition = - vViewPosition;/.test(stock.lights_fragment_begin),'vViewPosition exists wherever this chunk compiles');
 assert(/uniform bool receiveShadow;/.test(stock.lights_pars_begin),'receiveShadow is declared for every lit program');
 assert(!/\/\/ one clean cut|\/\/ warm bounce|\/\/ Ground \(groundTint/.test(s),'the band\'s GLSL comments moved out (byte-neutral first load)');
});

// JS mirror of the GLSL: cG = cross(dFdx(vViewPosition), dFdy(vViewPosition)) is the triangle's TRUE normal turned toward the camera
// (three's flat-shading normal); keep = step(-K*|cG|, cG.L). cSh (shadow coverage) *= keep, then the band uses cNL (light normal).
function shade(tri,lightNormal,eye,cover){
 const [a,b,c]=tri,n=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a)).normalize();
 if(n.dot(new T.Vector3().subVectors(eye,a))<0)n.negate();// derivatives always give the camera-facing side
 const keep=n.dot(L)>=-K?1:0,cNL=Math.max(0,lightNormal.dot(L)),cL=cNL*cover*keep;
 return {keep,cNL,lit:cL>.06};// .06 = the band's shade cut
}
function ceilingTris(){
 const g=new T.PlaneGeometry(4,4);g.rotateX(Math.PI/2);g.translate(11,G.GARAGE.ceilingY,18);// parkingGarage.ts: the same plane, the same turn
 const p=g.getAttribute('position'),ix=g.index.array,out=[];for(let i=0;i<ix.length;i+=3)out.push([0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,ix[i+k])));return out;}
ok('2. a down-facing face under the sun gets no cast shadow (no sun); an up-facing one keeps it',()=>{
 const eye=new T.Vector3(8,1.6,30),up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0);
 for(const tri of ceilingTris()){
  // the garage ceiling: lying normal UP (pale fill) -> before CAM-W1 it was lit wherever the lookup missed the slab
  const lit=shade(tri,up,eye,1),hit=shade(tri,up,eye,0);assert.equal(lit.keep,0,'true face points down, away from the sun');
  assert.equal(lit.lit,false,'ceiling: in the shade band whether or not the lookup sees the slab');assert.equal(lit.lit,hit.lit,'so no goal / rail / player outline can show');
  assert(up.dot(L)>.06,'(before: the up normal alone would have lit it)');
  // honest normal: already shade, unchanged
  assert.equal(shade(tri,down,eye,1).lit,false);}
 // the court top seen from above: true face up, keeps the shadow (lit where uncovered, shade where a goal covers it)
 const court=[new T.Vector3(0,6,0),new T.Vector3(0,6,4),new T.Vector3(4,6,0)],from=new T.Vector3(2,20,2);
 assert.equal(shade(court,up,from,1).keep,1);assert.equal(shade(court,up,from,1).lit,true);assert.equal(shade(court,up,from,0).lit,false,'a goal\'s shadow still shows on the court');
 // smooth-normal safety: a low-poly trunk facet (30 degree bends) at the threshold is already at the band's shade cut
 const th=Math.acos(-K/Math.hypot(L.x,L.z)),bent=Math.hypot(L.x,L.z)*Math.cos(th-Math.PI/6);assert(bent<.07,`a forced facet's bent normal stays within the shade cut (${bent.toFixed(3)})`);
});

ok('3. the court slab casts and covers the garage: the floor under it is in its shadow',()=>{
 const w=fs.readFileSync(path.join(ROOT,'lib/town/world.ts'),'utf8');
 const m=/box\(28,\.35,56,'#d2bc94',11,5\.825,18\)/.exec(w);assert(m,'the court deck (world.ts)');
 assert(/m\.castShadow=!\(g instanceof T\.BoxGeometry&&g\.parameters\.height<=\.2&&y<\.2\)/.test(w),'put(): every box taller than .2 m casts');
 const G0=G.GARAGE,bottom=5.825-.175;assert(bottom>G0.ceilingY&&bottom-G0.ceilingY<.05,'deck underside just above the ceiling paint');
 assert(11-14<=G0.minX&&11+14>=G0.maxX&&18-28<=G0.minZ&&18+28>=G0.maxZ,'deck covers the footprint');
 for(const [x,z] of [[11,18],[0,0],[20,40],[2,-8]]){const t=(bottom-G0.floorY)/L.y,hx=x+L.x*t,hz=z+L.z*t;
  const under=hx>=-3&&hx<=25&&hz>=-10&&hz<=46;if(x===11)assert(under,'the middle of the floor is shaded by the slab');}
});

ok('4. cost per fragment (static counter; worst-case path)',()=>{
 const before={...chunks,lights_fragment_begin:chunks.lights_fragment_begin.replace(FACING,'')};
 const mat=()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
 const cost=(ch,drop=[])=>{const p=P.patched(T,mat(),'physical','ACESFilmicToneMapping',ch);return P.programCost(p.source,p.defines,drop);};
 const b=cost(before),a=cost(after()),nr=cost(chunks,[/if\s*\(\s*receiveShadow\s*\)/g]);
 function after(){return chunks;}
 console.log(`     receiver (vertex-colour Standard): ALU ${b.alu} -> ${a.alu} (+${a.alu-b.alu}), tex ${b.tex} -> ${a.tex}; non-receiver path ${nr.alu}`);
 assert.equal(a.tex,b.tex,'no texture reads');assert(a.alu-b.alu<=16,'at most 16 ALU on a shadow receiver');assert.equal(nr.alu,b.alu,'non-receivers (the sea) pay a uniform branch only');
 const ground=s=>P.preprocess(s,{COMIC_GROUND_BAND:''});
 assert.equal(ground(chunks.lights_fragment_begin),ground(before.lights_fragment_begin),'the ground program (COMIC_GROUND_BAND) compiles the same source');
});
if(failed){console.log(failed+' failed');process.exit(1);}console.log('comic-facing: all ok');
