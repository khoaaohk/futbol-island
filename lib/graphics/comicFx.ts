/**
 * Comic look effects kit (Nov 29 2026, coverage audit batch D: "effects still in the old style inside the comic world").
 * Only with `?look=comic` (and not `&fx=0`, the before / after switch); with the look off nothing here runs and every effect is
 * exactly the shipped one. The language is in docs/comic-style.md "Effects".
 *
 * How an effect converts: it keeps its pool, its instance count and its draw call, and swaps
 *   - its geometry (a sphere / icosahedron / ring) for ONE quad whose UVs point at a drawn shape of the shared atlas (`fxQuad`),
 *   - its material (soft / additive / translucent basic) for `fxMaterial`: flat colour, not tone mapped, never additive.
 * The atlas is ONE 512 px canvas of 16 drawn shapes, built once on first use (`fxStats.atlasBuilds`), never redrawn. It is a MASK,
 * not a picture: R = tone (1 light, lower = the shade band), G = paint (0 = ink line), B = keep-white (a highlight the tint does
 * not colour). The shader paints it: ink stays ink whatever the tint, the shade band is the tint x lavender (never grey), so one
 * atlas serves every colour (team colours, power levels, coin gold) through the material's / instance's colour.
 * Timing: opacity is not a fade here. `opacity` (the value each effect already animates) is CUT: the shape is solid until it drops
 * under `cut`, then gone (pop off), or, with `dash`, the ring first breaks into dashes. `fade:true` keeps a real fade for the few
 * big fills that need one (a boundary wall). Shapes shrink / grow with the scale the effect already animates.
 * Ink pass: these draw with depthWrite off, so the depth based ink pass never outlines the quad or the shape (a pass line round a
 * 0.3 s particle would crawl); the ink is IN the drawing. The blend keeps the target's alpha (the ink pass's ground marker), like
 * comicHighlight.ts.
 * Billboards: `billboard:true` faces the camera in the vertex shader (centre from the instance / model matrix, size from its x / y
 * scale, `spin:true` its roll from the matrix's z rotation), so instanced pools need no camera in their update.
 */
import * as T from 'three';
import {comicOn,urlSearch} from './comicLook';
import {bakedPx} from '../town/texSource';
import {instanceColorAlways,progsOn,whiteInstanceColor} from './progMerge';

let flag:boolean|null=null;
/** The comic effects are on: the look is on and `&fx=0` is not set. */
export const comicFx=():boolean=>{if(!comicOn())return false;if(flag===null){try{flag=new URLSearchParams(urlSearch()).get('fx')!=='0';}catch{flag=true;}}return flag;};
export const FX_INK='#231a2e';
/** The limited palette: effects keep their meaning colour; anything decorative picks from here. */
export const FX_PALETTE={white:'#ffffff',cream:'#fff4d8',yellow:'#ffd257',accent:'#ff7a4d',water:'#dff6ff',dust:'#f1e4c6'} as const;
export const FX_CELLS=['burst','twinkle','puff','ring','dash','drop','streak','crown','bit','dot','ticks','target','star','shard','disc','ripple'] as const;
export type FxCell=typeof FX_CELLS[number];
export const FX_ATLAS={size:512,cell:128,pad:6} as const;
export const fxStats={atlasBuilds:0,materials:0,quads:0};

type G=CanvasRenderingContext2D;
const LIGHT='rgb(255,255,0)',SHADE='rgb(150,255,0)',WHITE='rgb(255,255,255)',INKC='rgb(0,0,0)';
const rnd=(seed:number)=>{let s=seed*9301+49297;return()=>{s=(s*9301+49297)%233280;return s/233280;};};
/** Stroke-then-fill: an ink line of `ink` px outside the shape, a light fill, a shade band (the shape minus itself shifted up-left),
 *  and an optional keep-white highlight. */
function paint(g:G,path:(g:G)=>void,ink=5,shade=7,hi?:(g:G)=>void){
 g.lineJoin='round';g.lineCap='round';
 g.beginPath();path(g);g.strokeStyle=INKC;g.fillStyle=INKC;g.lineWidth=ink*2;g.stroke();g.fill();
 g.beginPath();path(g);g.fillStyle=shade>0?SHADE:LIGHT;g.fill();
 if(shade>0){g.save();g.beginPath();path(g);g.clip();g.translate(-shade*.7,-shade);g.beginPath();path(g);g.fillStyle=LIGHT;g.fill();g.restore();}
 if(hi){g.beginPath();hi(g);g.fillStyle=WHITE;g.fill();}
}
/** A drawn line (ring, arc): ink under, light on top; `wob` makes the hand wander. */
function line(g:G,r:number,w:number,ink:number,seed:number,dash?:number[],wob=1.4){
 const trace=()=>{g.beginPath();for(let i=0;i<=72;i++){const a=i/72*Math.PI*2,rr=r+Math.sin(a*3+seed)*wob+Math.sin(a*5+seed*2.3)*wob*.5;i?g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr):g.moveTo(Math.cos(a)*rr,Math.sin(a)*rr);}g.closePath();};
 g.lineJoin='round';g.lineCap=dash?'butt':'round';g.setLineDash(dash??[]);
 trace();g.strokeStyle=INKC;g.lineWidth=w+ink*2;g.stroke();trace();g.strokeStyle=LIGHT;g.lineWidth=w;g.stroke();g.setLineDash([]);
}
const poly=(pts:number[][])=>(g:G)=>{pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();};
const spiky=(n:number,r1:number,r0:number,seed:number,jit=.14)=>{const r=rnd(seed),pts:number[][]=[];for(let i=0;i<n*2;i++){const a=i/(n*2)*Math.PI*2-Math.PI/2+(r()-.5)*jit,rr=(i%2?r0:r1)*(1+(r()-.5)*jit*2);pts.push([Math.cos(a)*rr,Math.sin(a)*rr]);}return pts;};
const DRAW:Record<FxCell,(g:G)=>void>={
 // the "POW" star without the word: uneven points, a white core
 burst:g=>paint(g,poly(spiky(11,54,29,7,.2)),5,0,poly(spiky(11,30,15,7,.2))),
 // four-point twinkle with pinched waists
 twinkle:g=>paint(g,g2=>{const R=54,w=7;g2.moveTo(0,-R);g2.quadraticCurveTo(w,-w,R*.82,0);g2.quadraticCurveTo(w,w,0,R);g2.quadraticCurveTo(-w,w,-R*.82,0);g2.quadraticCurveTo(-w,-w,0,-R);g2.closePath();},4.5,0,g2=>{g2.arc(0,0,9,0,Math.PI*2);}),
 // scalloped cloud: a ring of bumps round a body
 puff:g=>paint(g,g2=>{const b=[[0,2,30],[-26,6,20],[24,8,21],[-12,-20,21],[14,-18,19],[-2,24,18],[30,-6,13],[-33,-8,12]];for(const [x,y,r] of b){g2.moveTo(x+r,y);g2.arc(x,y,r,0,Math.PI*2);}},5,9),
 // rings as drawn double lines; the dashed twin is what a ring breaks into
 ring:g=>{line(g,49,7,3.5,1.3);line(g,34,3,2.5,4.1);},
 dash:g=>{line(g,49,7,3.5,1.3,[30,21.3]);line(g,34,3,2.5,4.1,[16,19.6]);},
 drop:g=>paint(g,g2=>{g2.moveTo(0,-50);g2.bezierCurveTo(10,-22,30,-2,30,20);g2.arc(0,20,30,0,Math.PI);g2.bezierCurveTo(-30,-2,-10,-22,0,-50);g2.closePath();},5,8,g2=>{g2.ellipse(-10,14,6,10,.4,0,Math.PI*2);}),
 // a tapered stroke, head at +x; the tail stays blunt (a pointed tail is all ink once it is small, and overlapping tails smear dark)
 streak:g=>paint(g,g2=>{g2.moveTo(-56,-4.5);g2.quadraticCurveTo(10,-14,46,-11);g2.arc(46,0,11,-Math.PI/2,Math.PI/2);g2.quadraticCurveTo(10,14,-56,4.5);g2.closePath();},3.5,0,g2=>{g2.moveTo(-30,0);g2.quadraticCurveTo(14,-5,44,-4);g2.arc(44,0,4,-Math.PI/2,Math.PI/2);g2.quadraticCurveTo(14,5,-30,0);g2.closePath();}),
 // a splash crown from the side, with thrown droplets
 crown:g=>{paint(g,poly([[-46,40],[-52,-2],[-34,14],[-27,-26],[-12,10],[0,-36],[12,10],[27,-26],[34,14],[52,-2],[46,40],[0,48]]),5,8);for(const [x,y,r] of [[-38,-38,6],[0,-50,5],[40,-36,6],[-17,-44,4],[19,-46,4]])paint(g,g2=>{g2.arc(x,y,r,0,Math.PI*2);},3.5,0);},
 // a flat paper bit with a folded corner: two tones, thin line
 bit:g=>{paint(g,poly([[-40,-26],[36,-34],[42,24],[-34,32]]),3.5,0);g.beginPath();poly([[-40,-26],[4,-30],[-36,30],[-34,32]])(g);g.fillStyle=SHADE;g.fill();},
 // a ball: disc, shade crescent, highlight
 dot:g=>paint(g,g2=>{g2.arc(0,0,44,0,Math.PI*2);},5,11,g2=>{g2.ellipse(-15,-17,10,6,-.6,0,Math.PI*2);}),
 // impact ticks: tapered strokes thrown out from an empty centre
 ticks:g=>{const r=rnd(3);for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2+(r()-.5)*.2,r0=24+r()*5,r1=50+r()*7,w=6;g.save();g.rotate(a);paint(g,poly([[r0,0],[r1-6,-w],[r1,0],[r1-6,w]]),3.5,0);g.restore();}},
 // a target: one bold ring and four ticks pointing in
 target:g=>{line(g,44,8,3.5,2.2);for(let i=0;i<4;i++){g.save();g.rotate(i*Math.PI/2+Math.PI/4);paint(g,poly([[14,0],[30,-5.5],[30,5.5]]),3,0);g.restore();}},
 star:g=>paint(g,poly(spiky(5,54,24,1,0)),5,8),
 shard:g=>paint(g,poly([[0,-56],[20,-4],[0,56],[-20,-4]]),4.5,0,poly([[0,-40],[9,-4],[0,18],[-3,-4]])),
 // a flat pool: no line, one tone (ground tints under markers)
 disc:g=>{g.beginPath();g.arc(0,0,52,0,Math.PI*2);g.fillStyle=LIGHT;g.fill();},
 // a single thin drawn ring, open in two places (water ripples)
 ripple:g=>line(g,50,4.5,2.5,5.7,[118,39],2.2),
};
let atlas:T.Texture|null=null;
/** The shared mask atlas (built once, on first use). */
export function fxAtlas():T.Texture{
 if(atlas)return atlas;fxStats.atlasBuilds++;
 // tex-more (Dec 2 2026, pb_tex): the exact bytes this canvas uploads (rows bottom-up = its flipY), downloaded; no canvas, no draw
 {const px=bakedPx('tex:comic-fx:atlas'),n=FX_ATLAS.size;if(px){const t=new T.DataTexture(px,n,n,T.RGBAFormat,T.UnsignedByteType);t.flipY=false;t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=2;t.name='comic-fx-atlas';t.needsUpdate=true;atlas=t;return t;}}
 const {size,cell}=FX_ATLAS,canvas=document.createElement('canvas');canvas.width=canvas.height=size;const g=canvas.getContext('2d') as G|null;
 if(g)FX_CELLS.forEach((name,i)=>{const cx=(i%4)*cell+cell/2,cy=Math.floor(i/4)*cell+cell/2;g.save();g.beginPath();g.rect(cx-cell/2+1,cy-cell/2+1,cell-2,cell-2);g.clip();g.translate(cx,cy);g.scale(.92,.92);DRAW[name](g);g.restore();});
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=2;t.name='comic-fx-atlas';t.userData.keepCanvas=true;/* mem_canvas opt-out: module cache, outlives one island renderer */atlas=t;return t;
}
/** A quad (XY plane, like RingGeometry / PlaneGeometry) of half-size `half` showing `cell`; `hx` stretches x (streaks). */
export function fxQuad(cell:FxCell,half=1,hx=1):T.BufferGeometry{
 fxStats.quads++;const i=FX_CELLS.indexOf(cell),n=4,u0=(i%n)/n,v0=1-(Math.floor(i/n)+1)/n,s=1/n,e=.5/FX_ATLAS.size,w=half*hx,geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array([-w,-half,0,w,-half,0,w,half,0,-w,half,0]),3));
 geo.setAttribute('normal',new T.BufferAttribute(new Float32Array([0,0,1,0,0,1,0,0,1,0,0,1]),3));
 geo.setAttribute('uv',new T.BufferAttribute(new Float32Array([u0+e,v0+e,u0+s-e,v0+e,u0+s-e,v0+s-e,u0+e,v0+s-e]),2));
 const d=cell==='ring'||cell==='target'||cell==='ripple'?1:0;geo.setAttribute('fxp',new T.BufferAttribute(new Float32Array([-1,-1,d,1,-1,d,1,1,d,-1,1,d]),3));
 geo.setIndex([0,1,2,0,2,3]);geo.userData.fxCell=cell;return geo;
}
export type FxOpts={color?:T.ColorRepresentation;opacity?:number;/** face the camera in the vertex shader */billboard?:boolean;/** billboard roll from the matrix's z rotation */spin?:boolean;
 /** opacity under this = gone (default .1) */cut?:number;/** keep a real fade (big fills only) */fade?:boolean;/** under this opacity the shape breaks into `dashN` dashes */dash?:number;dashN?:number;
 /** instanced: the instance's z scale is its opacity (pools with no per-instance opacity) */zfade?:boolean;vertexColors?:boolean;depthTest?:boolean;name?:string;
 /** keep three's two-pass draw (back faces, then front faces) under lag_progs: an instanced pool whose quads are NOT all parallel, or
  *  crossed / non-planar geometry, where the draw order of overlapping back / front faces is part of the picture (see fxMaterial) */twoPass?:boolean};
/** Normal blend that leaves the target's alpha (the ink pass's ground marker) alone. */
export const fxKeepAlpha=<M extends T.Material>(m:M):M=>{m.blending=T.CustomBlending;m.blendEquation=T.AddEquation;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.ZeroFactor;m.blendDstAlpha=T.OneFactor;m.transparent=true;m.depthWrite=false;return m;};
const f=(n:number)=>n.toFixed(4);
const BILLBOARD=`
#ifdef USE_INSTANCING
 mat4 fxM=modelMatrix*instanceMatrix;
#else
 mat4 fxM=modelMatrix;
#endif
vFxFade=length(fxM[2].xyz);vFxP=fxp;
#ifdef FX_BILLBOARD
 vec2 fxS=vec2(length(fxM[0].xyz),length(fxM[1].xyz));
 vec4 mvPosition=viewMatrix*vec4(fxM[3].xyz,1.);
 vec2 fxQ=transformed.xy*fxS;
 #ifdef FX_SPIN
  vec2 fxR=normalize(fxM[0].xy+vec2(1e-6,0.));fxQ=vec2(fxQ.x*fxR.x-fxQ.y*fxR.y,fxQ.x*fxR.y+fxQ.y*fxR.x);
 #endif
 mvPosition.xy+=fxQ;
#else
 vec4 mvPosition=viewMatrix*fxM*vec4(transformed,1.);
#endif
gl_Position=projectionMatrix*mvPosition;`;
/** The comic effect material: flat, not tone mapped, never additive; see the file header. */
export function fxMaterial(o:FxOpts={}):T.MeshBasicMaterial{
 fxStats.materials++;
 const m=fxKeepAlpha(new T.MeshBasicMaterial({color:o.color??'#ffffff',map:fxAtlas(),opacity:o.opacity??1,side:T.DoubleSide,toneMapped:false,vertexColors:!!o.vertexColors,depthTest:o.depthTest??true}));
 m.name=o.name??'comic-fx';m.userData.comicFx=true;
 const d:Record<string,string|number>={FX_CUT:f(o.cut??.1)};if(o.billboard)d.FX_BILLBOARD=1;if(o.spin)d.FX_SPIN=1;if(o.fade)d.FX_FADE=1;if(o.zfade)d.FX_ZFADE=1;if(o.dash){d.FX_DASH=f(o.dash);d.FX_DASHN=f(o.dashN??9);}
 if(progsOn())return fxMaterialMerged(m,o);
 m.defines=d;const key='comic-fx|'+Object.entries(d).map(e=>e.join(':')).join('|');m.customProgramCacheKey=()=>key;
 m.onBeforeCompile=sh=>{
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 fxp;varying float vFxFade;varying vec3 vFxP;').replace('#include <project_vertex>',BILLBOARD);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFxFade;varying vec3 vFxP;')
   .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( diffuse, 1.0 );')
   .replace('#include <map_fragment>',`vec4 fxT=texture2D(map,vMapUv);float fxO=opacity,fxA=fxT.a;
#ifdef FX_ZFADE
 fxO*=vFxFade;
#endif
#ifdef FX_DASH
 if(vFxP.z>.5&&fxO<FX_DASH){float fxAng=atan(vFxP.y,vFxP.x);if(fract(fxAng*FX_DASHN/6.2831853+.13)>.56)fxA=0.;}
#endif
#ifdef FX_FADE
 fxA*=fxO;
#else
 fxA*=step(FX_CUT,fxO);
#endif
if(fxA<.03)discard;diffuseColor.a=fxA;`)
   .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(.0168,.0103,.0273),mix(diffuseColor.rgb*mix(vec3(.62,.58,.84),vec3(1.),fxT.r),vec3(1.),fxT.b),fxT.g);');
 };
 return m;
}
/** lag_progs: the material's settings as uniforms (values exactly the old defines', `f()` rounded), one shared program key. */
export type FxSettings={uFxCut:{value:number};uFxDash:{value:number};uFxDashN:{value:number};uFxMode:{value:T.Vector4}};
export function fxSettings(o:FxOpts):FxSettings{
 const v=(n:number)=>Number(f(n));
 // dash off = 0: `fxO<0.` only for a negative opacity, which the cut / fade below discards anyway (the old no-dash result)
 return {uFxCut:{value:v(o.cut??.1)},uFxDash:{value:o.dash?v(o.dash):0},uFxDashN:{value:o.dash?v(o.dashN??9):9},uFxMode:{value:new T.Vector4(o.billboard?1:0,o.spin?1:0,o.fade?1:0,o.zfade?1:0)}};
}
/** The merged key: the VERTEX flags (billboard, spin) stay defines, so the vertex code is the old one byte for byte: with them as
 *  uniform branches the GPU compiler (ANGLE / Metal fast math) fuses the billboard sums differently and 0.006 % of the sheet's bytes
 *  moved by 1 / 255 (fx-sheet, Dec 2). Fragment settings (cut, dash, dashN, fade, zfade) are uniforms: bit-identical. */
export const fxMergedKey=(o:FxOpts)=>'comic-fx|u2'+(o.billboard?'|B':'')+(o.billboard&&o.spin?'|S':'');
/**
 * lag_progs (Dec 2 2026, _recovery-nov20/FEWER-PROGRAMS-DEC2.md merges 1, 2, 6): the same shader with its settings as uniforms
 * (fade / zfade are uniform branches: all pixels of a draw take the same path; billboard / spin stay defines: vertex code unchanged),
 * so the comic-fx materials share three programs per render state (plain / billboard / billboard+spin) instead of one per
 * (cut, dash, dashN, flags) value; drawn in ONE pass (forceSinglePass) instead of
 * three's back-then-front pair for transparent DoubleSide, which also drops the `flipSided` twin program and the two
 * `needsUpdate` key rebuilds per draw. One pass is the same picture when no back-facing fragment of the draw overlaps a
 * front-facing one drawn after it: a billboard (always faces the camera), a single flat quad / ring mesh (one plane), or an
 * instanced pool whose quads are all parallel (all face the same way). Pools that are not (tumbling / yawed quads, the crossed
 * streak) pass `twoPass:true`. Instanced draws always carry an instanceColor (white = x 1.0), merging the with / without twins.
 */
function fxMaterialMerged(m:T.MeshBasicMaterial,o:FxOpts):T.MeshBasicMaterial{
 const u=fxSettings(o),d:Record<string,number>={};if(o.billboard){d.FX_BILLBOARD=1;if(o.spin)d.FX_SPIN=1;}m.userData.fxSettings=u;m.defines=d;
 const key=fxMergedKey(o);m.customProgramCacheKey=()=>key;m.forceSinglePass=!o.twoPass;
 instanceColorAlways(m);
 m.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,u);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 fxp;varying float vFxFade;varying vec3 vFxP;').replace('#include <project_vertex>',BILLBOARD);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vFxFade;varying vec3 vFxP;uniform vec4 uFxMode;uniform float uFxCut,uFxDash,uFxDashN;')
   .replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( diffuse, 1.0 );')
   .replace('#include <map_fragment>',`vec4 fxT=texture2D(map,vMapUv);float fxO=opacity,fxA=fxT.a;
if(uFxMode.w>.5)fxO*=vFxFade;
if(vFxP.z>.5&&fxO<uFxDash){float fxAng=atan(vFxP.y,vFxP.x);if(fract(fxAng*uFxDashN/6.2831853+.13)>.56)fxA=0.;}
if(uFxMode.z>.5)fxA*=fxO;else fxA*=step(uFxCut,fxO);
if(fxA<.03)discard;diffuseColor.a=fxA;`)
   .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(vec3(.0168,.0103,.0273),mix(diffuseColor.rgb*mix(vec3(.62,.58,.84),vec3(1.),fxT.r),vec3(1.),fxT.b),fxT.g);');
 };
 return m;
}
/** lag_progs: an instanced pool of a comic-fx material gets its white instanceColor at creation (before any compile / warm). */
export const fxInst=<M extends T.InstancedMesh>(mesh:M):M=>{const mt=mesh.material as T.Material;if(!Array.isArray(mt)&&mt.userData?.comicFx&&mt.userData.fxSettings)whiteInstanceColor(mesh);return mesh;};
/**
 * A tapered stroke for ribbons (the kick trail): flat colour with an ink edge, the tail broken into speed-line dashes. The
 * geometry needs `uv` (u along the ribbon 0 head .. 1 tail, v across 0 / 1). One draw, the ribbon's own.
 */
export function fxStrokeMaterial(color:T.ColorRepresentation='#ffffff'):T.ShaderMaterial{
 fxStats.materials++;
 const m=fxKeepAlpha(new T.ShaderMaterial({uniforms:{color:{value:new T.Color(color)},opacity:{value:1}},side:T.DoubleSide,toneMapped:false,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 color;uniform float opacity;varying vec2 vUv;
void main(){float u=vUv.x,v=abs(vUv.y-.5)*2.;if(opacity<.1)discard;
 if(u>.42&&fract(u*7.)>mix(.82,.45,(u-.42)/.58))discard;// the tail breaks into shorter and shorter strokes
 float edge=mix(.62,.3,u);vec3 c=v>edge?vec3(.0168,.0103,.0273):v<.22*(1.-u)?vec3(1.):color;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`}));
 m.name='comic-fx-stroke';m.userData.comicFx=true;return m;
}
/** Two crossed quads (one lying flat, one upright) with the cell's +x along local +z: a streak that reads from above and from the side. */
export function fxCross(cell:FxCell,half=1,hx=1):T.BufferGeometry{
 const a=fxQuad(cell,half,hx),b=a.clone();a.rotateX(-Math.PI/2);a.rotateY(-Math.PI/2);b.rotateY(-Math.PI/2);
 const geo=new T.BufferGeometry();for(const k of ['position','normal','uv','fxp']){const p=a.getAttribute(k),q=b.getAttribute(k),arr=new Float32Array(p.array.length*2);arr.set(p.array as Float32Array);arr.set(q.array as Float32Array,p.array.length);geo.setAttribute(k,new T.BufferAttribute(arr,p.itemSize));}
 geo.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);a.dispose();b.dispose();geo.userData.fxCell=cell;return geo;
}
/** Hold a time on a drawing rate ("on twos" at 24 fps = 12 drawings a second). */
export const fxStep=(t:number,fps=12)=>Math.floor(t*fps)/fps;
/** Snap envelope over a 0..1 life: fast attack with a small overshoot, short hold, quick decay to 0. */
export const fxSnap=(t:number)=>t<=0||t>=1?0:t<.14?1.18*(t/.14):t<.26?1.18-.18*(t-.14)/.12:t<.62?1:Math.max(0,1-(t-.62)/.38);
/** A stable per-instance roll (radians) so nothing looks stamped. */
export const fxRoll=(i:number)=>((i*2.399963)%(Math.PI*2))-Math.PI;
/** 1 while an effect should show under a cut material, 0 otherwise (for code that used to fade a shared opacity). */
export const fxOn=(v:number)=>v>.1?1:0;
try{if(process.env.NODE_ENV!=='production'&&typeof window!=='undefined')(window as unknown as {__comicFx?:unknown}).__comicFx={stats:fxStats,cells:FX_CELLS};}catch{}
