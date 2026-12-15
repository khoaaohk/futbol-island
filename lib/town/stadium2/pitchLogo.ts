// round3-R2 (ROUND3-SPEC R2.6 / R2.7 + the owner's screen-back note, Dec 12 2026). Lazy (stadium2 chunk): called ONCE by mount.ts after
// the bowl is mounted (see ROUND3-R2.md for the one line). Pure apart from the three.js namespace passed in (no import of three or of any
// first-load module).
//  1. THE CENTRE-CIRCLE MARK showed only on some loads: in SNAPSHOT mode (the pre-built path, default on) the island's static builders are
//     skipped and stadiumWorld.ts pitchLogo()'s image callback never runs, so the baked mesh stays hidden with no picture (the bake ran
//     before the picture loaded: handles.json `vis:false`, the same in the default bake). Day / night had nothing to do with it: a load
//     that fell back to image mode showed it. Here the picture is given to the mesh the scene actually holds, so every load agrees.
//  2. THE SCREEN BACKS: the mark was a 113 x 62 px label-atlas cell on its band's dark-green ground stretched to 15 m (13 cm a texel,
//     a visible green box). Both backs now take the centre mark's own picture (the MLS GO art with its transparent ground, 512 px across
//     on the device: 2.3 cm a texel at 12 m) as two more quads IN THE SAME MESH: +0 draws, +0 textures, +0 programs, +4 triangles.
//     parts.ts S2_SCREEN_BACK_ATLAS=false takes the old atlas marks off the backs (land the two together).
import {s2ScreenBacks} from './parts';
import {brandArt} from '../../stadium/dripfc';/* brand.ts: 'fi' = the wordmark lettered, no download */
/** the backs' mark: width (m), lift off the back (m); the picture is drawn at `px` across (= stadiumWorld.ts PITCH_LOGO.px) */
export const S2_BACK_LOGO={w:11.5,proud:.11,/* round3-finish: 8 cm outside the frame's back face (d 83.25 -> 83.33; no z-fight) */px:512,url:'/stadium/mlsgo/logo.webp',aspect:902/476} as const;
/** round4-Q4 (ROUND4-SPEC Q2-2 / R2; the height ORDER is Q2's: stadiumWorld.ts:232 lays the logo, first-load code that may not import
 *  this lazy file): the centre logo's height over the island root with the switch on. Lines: lineBox at ly = -.026, 8 mm thick (top -.022);
 *  the logo at ly + .019 = -.007, 15 mm over the line tops. Q2 sets `pitchLogo(ly+.019)` in its STADIUM2 branch and stops the halfway
 *  line at the logo's box; nothing here moves the baked mesh. tests/stadium2-decals.cjs pins the gap. */
/* round4-merge: Q2's stack wins (stadiumWorld.ts STADIUM2 branch pitchLogo(-.03); mount.ts lines 8 mm thick, tops -.014): the logo lies
   16 mm UNDER the line tops (the white lines read over it), 15 mm over the stripes (-.045); tests/stadium2-pitch-lines.cjs measures it. */
export const S2_PITCH_LOGO={lineY:-.022,lineTop:-.014,y:-.03} as const;
/** texel size at the wall (m): the owner's "one texel <= 2.5 cm" rule (tests/stadium2-screens.cjs) */
export const s2BackLogoTexel=()=>S2_BACK_LOGO.w/S2_BACK_LOGO.px;
type Three=typeof import('three');
const DONE=new WeakSet<object>(),BACK=new WeakMap<object,import('three').Mesh>();
/** The world corners of each back's quad, in the order bottom-left, bottom-right, top-right, top-left AS SEEN FROM BEHIND THE SCREEN. */
export function s2BackLogoQuads(){const L=S2_BACK_LOGO,hw=L.w/2,hh=L.w/L.aspect/2;
 return s2ScreenBacks().map(b=>{const k=b.yaw===0?1:-1,z=b.z+k*(L.proud-.03);/* yaw 0 faces +z: the reader's right = +x; yaw pi: -x */
  return [[b.x-k*hw,b.y-hh,z],[b.x+k*hw,b.y-hh,z],[b.x+k*hw,b.y+hh,z],[b.x-k*hw,b.y+hh,z]] as [number,number,number][];});}
/** mount.ts, once the bowl is in the scene: `root` = the scene (or the island root holding 'stadium-pitch-logo'). Returns what it did. */
export function s2PitchLogoAndBacks(T:Three,root:import('three').Object3D,backs=true):string{
 let mesh:import('three').Mesh|null=null;root.traverse(o=>{if(!mesh&&o.name==='stadium-pitch-logo'&&(o as import('three').Mesh).isMesh)mesh=o as import('three').Mesh;});
 const m=mesh as import('three').Mesh|null;if(!m)return 'no logo mesh';
 /* round3-finish: the guard is a module WeakSet + the backs mesh's own name, NOT userData: the island bake persisted `s2Backs:true` on the
    baked centre mesh (handles.json udv), so on the pre-built path this returned 'done before' and both backs stayed blank */
 if(DONE.has(m))return 'done before';DONE.add(m);let had=false;root.traverse(o=>{if(o.name==='stadium2-screen-back-logos')had=true;});if(had)backs=false;
 const mat=m.material as import('three').MeshLambertMaterial;
 /* round3-merge: the backs are their OWN mesh on the same material (same program; +1 draw where a back is in view): inside the centre
    logo's mesh they vanished whenever the island's region pass put the baked centre mesh back to its baked `vis:false` (the rim, the
    rooftop: exactly where the backs are seen) */
 if(backs){const pos:number[]=[],uv:number[]=[],UV=[[0,0],[1,0],[1,1],[0,1]];
  for(const q of s2BackLogoQuads())for(const i of [0,1,2,0,2,3]){pos.push(q[i][0],q[i][1],q[i][2]);uv.push(UV[i][0],UV[i][1]);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();g.computeBoundingSphere();const bm=new T.Mesh(g,mat);bm.name='stadium2-screen-back-logos';bm.castShadow=bm.receiveShadow=false;
  bm.matrixAutoUpdate=false;bm.updateMatrix();bm.userData.skipRoofObstacle=true;bm.userData.ownDraw=true;bm.visible=!!mat.map;root.add(bm);BACK.set(m,bm);}
 if(mat.map){m.visible=true;return 'backs added; picture already in';}
 if(typeof Image==='undefined'||typeof document==='undefined')return 'no picture (no DOM)';
 brandArt('logo',img=>{if(!img)return;let src=img;try{const cv=document.createElement('canvas');cv.width=S2_BACK_LOGO.px;cv.height=Math.round(S2_BACK_LOGO.px/S2_BACK_LOGO.aspect);const c=cv.getContext('2d');if(c){c.imageSmoothingQuality='high';c.drawImage(img,0,0,cv.width,cv.height);src=cv;}}catch{/* the file as is */}
  const tex=new T.Texture(src as HTMLCanvasElement);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.needsUpdate=true;/* = stadiumWorld.ts pitchLogo(): the picture as emissive (brand colours, not dulled by the turf light) */
  mat.map=tex;mat.color.set('#000000');mat.emissive.set('#ffffff');mat.emissiveMap=tex;mat.needsUpdate=true;m.visible=true;const bk=BACK.get(m);if(bk)bk.visible=true;mat.addEventListener('dispose',()=>tex.dispose());});
 return 'backs added; picture loading';}
