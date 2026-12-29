/**
 * Comic look: SUMMIT ISLE's hillside (Nov 28 2026; owner, from the train approaching the tunnel: "is the summit looking good?", then
 * "move the summit hillside up the list, since that's most visible"). Everything here runs only under the comic look and lands in
 * draws the island already makes (the terrain's vertex colours, the sector ground pieces, the baked sector props): no new draw call.
 *
 *  1. `summitHillPaint`: a HILL-SCALE colour layer in the terrain's vertex colours (the island-wide grass paint is tuned for close
 *     views and vanishes past ~60 m): three tone bands that follow the folds and a painted light from the south-west (sunlit
 *     shoulder, mid slope, cool shaded folds), contour bands (the grid's rings ARE contours), drier grass near the top, scree and
 *     bare-earth patches (`SCREE`), a worn verge along the trails and the goat track. Nov 29 2026: the tones are shifts of the island's
 *     lawn green, and up close (`SUMMIT_GRASS_FADE`, `summitHillMaterial`) the slopes cross-fade per pixel into the island's own brush
 *     grass; the trails get the island path's ragged edge, lip and downhill shadow (`SUMMIT_TRAIL_EDGE`), and verge stones, tufts and
 *     log steps (in the dressing).
 *  2. `summitHillRibbons`: the goat track, a worn zig-zag footpath up the west face (the face the train and the main island see),
 *     drawn like the trails (a draped ribbon in the ground pieces). Visual only: no carve, no map line.
 *  3. `summitDomeCrown` / `summitDomeLobe`: Summit's leaf-cluster crowns read spiky from the train; each cluster is redrawn as one
 *     closed rounded mass in the crown's own three tones (same lobes, trunk, collider and rig).
 *  4. `dressSummitHill`: life at hill scale, by data (bearing in degrees round the peak, height in metres): tree clumps (pines and
 *     round trees, no fruit rig), rock outcrops, gorse drifts, alpine flower drifts, a post-and-rail fence on the trail's steep side,
 *     stone benches and a wayside shrine on the goat track, and the cuttings outside both tunnel portals (coursed stone retaining
 *     walls stepping down with the bank, a coping, a drain with a culvert, ivy, planting on top).
 * Bearings: 0 = +x (east), 90 = +z (south); the west portal and the station are at ~150, Coral Cay looks at ~260.
 */
import * as T from 'three';
import {comicPine,comicTree} from './comicTrees';
import {heightPoint,summitSlope,terraceWeight,summitGround,summitTrailDistance,SUMMIT_PATHS,SUMMIT_PATH_WIDTH,SUMMIT_LANDMARKS,SUMMIT_PEAK,isleJitter as jit,type IslePoint} from './summitIsle';
import {TUNNEL,trackAt,trackNearest,inTunnelS} from './trainTrack';
import {trunkCollider,type Obstacle} from './simulation';
import {applyGroundTint} from '../graphics/groundTint';
import {comicGroundTile,comicTileUv,comicGrassToneGlsl,comicTileBias} from '../graphics/comicGround';

const D2R=Math.PI/180;
type V=[number,number,number];
const lin=(()=>{const m=new Map<string,V>(),c=new T.Color();return (hex:string):V=>{let v=m.get(hex);if(!v){c.set(hex);v=[c.r,c.g,c.b];m.set(hex,v);}return v;};})();
const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const at=(deg:number,h:number):IslePoint=>heightPoint(deg*D2R,h);
/** Smooth 2D value noise (0..1), ~`s` m a cell. */
const vnoise=(x:number,z:number,s:number,k=0)=>{const fx=x/s,fz=z/s,ix=Math.floor(fx),iz=Math.floor(fz),tx=fx-ix,tz=fz-iz,u=tx*tx*(3-2*tx),v=tz*tz*(3-2*tz),h=(a:number,b:number)=>jit(a*17.13+b*3.71+k*5.3,k+2);
 return (h(ix,iz)*(1-u)+h(ix+1,iz)*u)*(1-v)+(h(ix,iz+1)*(1-u)+h(ix+1,iz+1)*u)*v;};

// ------------------------------------------------------------------------------------------------------------------ data
/** The goat track: [bearing, height] corners of a zig-zag up the west face, from the cutting's shoulder to the terrace's edge. The
 *  corners were searched so the line clears every shipped collider (bushes, trunks, rocks) by 1.1 m, the trails by 5 m and the open
 *  Island Line by 9.5 m (tests/comic-summit.cjs holds it there): no shipped thing moves for it. */
export const GOAT_TRACK:readonly (readonly [number,number])[]=[[128.7,3.5],[142,12.5],[129.8,16.7],[164.5,22],[139.3,27.9],[155.5,35.1],[142.8,40.8],[153.4,46.6]];
/** Tree clumps: [bearing, height, trees, kind (0 pines, 1 mixed, 2 round), spread m]. Open grass between them. */
export const HILL_CLUMPS:readonly (readonly [number,number,number,number,number])[]=[
 [167,7,3,2,5],[173,10,5,1,7],[127,12,5,0,6],[177,24,4,0,6],[130,27,6,0,7],[152,32,3,0,4.5],[187,37,4,0,5],[121,39,3,0,5],[197,14,5,1,7],[110,20,5,1,7],
 [216,22,5,0,6],[237,10,4,2,6],[250,30,5,0,6],[268,16,6,1,7],[285,34,4,0,5],[300,12,5,1,7],[318,26,5,0,6],[338,10,4,2,6],[355,32,4,0,5],
 [15,18,5,1,7],[38,30,4,0,5],[55,10,5,2,6],[75,24,5,0,6],[95,12,4,1,6],[100,36,3,0,5]];
/** Rock outcrops: [bearing, height, rocks, size m]. The first rock is the big rounded one. */
export const HILL_OUTCROPS:readonly (readonly [number,number,number,number])[]=[
 [157,19,4,1.7],[136,16,3,1.4],[170,34,5,2],[126,32,3,1.5],[150,41,4,1.6],[190,22,3,1.6],[205,38,4,1.8],[240,24,3,1.5],[262,40,4,1.8],
 [290,22,3,1.5],[325,38,4,1.7],[350,20,3,1.4],[25,36,4,1.7],[60,26,3,1.5],[88,38,3,1.6],[112,9,3,1.3]];
/** Painted scree / bare-earth patches: [bearing, height, radius m, kind (0 scree, 1 earth)]. Outcrops over 30 m add their own scree. */
export const SCREE:readonly (readonly [number,number,number,number])[]=[[146,26,7,1],[168,21,6,1],[182,30,9,0],[120,24,7,1],[160,37,8,0],[255,22,8,1],[300,30,9,0],[40,22,8,1],[80,32,8,0],[225,34,8,0]];
/** Gorse drifts: [bearing, height, bushes, spread m]. */
export const HILL_GORSE:readonly (readonly [number,number,number,number])[]=[[158,6,6,5],[143,6.5,5,5],[162,11,7,6],[138,23,6,5],[179,17,7,6],[149,37,6,5],[124,18,6,5],[200,28,6,6],[228,16,7,6],[275,26,6,6],[310,18,6,6],[345,26,6,5],[30,14,6,6],[70,16,6,6],[105,28,6,5]];
/** Alpine flower drifts: [bearing, height, colour (0 pink, 1 gold, 2 white), spread m]. */
export const HILL_FLOWERS:readonly (readonly [number,number,number,number])[]=[[163,7,1,6],[156,13,0,6],[140,30,1,6],[172,27,2,6],[158,44,0,5],[128,7,1,6],[185,12,2,6],[210,30,0,6],[245,14,1,6],[280,14,2,6],[320,12,0,6],[10,28,1,6],[50,20,2,6],[90,20,0,6],[115,32,1,6]];
/** Goat-track furniture: [corner index of GOAT_TRACK, kind]. */
const GOAT_SPOTS:readonly (readonly [number,'bench'|'shrine'])[]=[[3,'bench'],[5,'shrine'],[6,'bench']];
/** Hill greens and stones (the look's own: the lawn, the tree kit's greens, Summit's rock greys, the trail's sand). */
/** Nov 29 2026 (owner: "why is the summit grass looks different than the rest of the island"): the grass tones are small shifts of the
 *  island's own lawn green (INTERIOR_GRASS_COLOR '#608870', the same cool green under the main island's brush strokes), no more
 *  yellow-olive: the sunlit shoulder a lighter lawn, the dry top a lighter, slightly warmer lawn, the folds a deeper, cooler lawn. */
export const SUMMIT_LAWN='#608870';
/** The island's lawn wears a tone of the hour in its shader (groundTint.ts GRASS_TONE); the hill's paint is baked, its far stand-in too, so it holds the sunlit one itself (Dec 28 2026: beside the fresh lawns the hill was a dull olive). */
const HILL_TONE=[1,1.25,.64],green=(hex:string):[number,number,number]=>{const c=lin(hex);return [c[0]*HILL_TONE[0],c[1]*HILL_TONE[1],c[2]*HILL_TONE[2]];};
const TONE={sun:green('#76a07f'),dry:green('#7fa384'),cool:green('#4c7866'),deep:green('#3e6758'),lawn:green(SUMMIT_LAWN),scree:lin('#a8a397'),screeD:lin('#878b7e'),earth:lin('#b5a680'),worn:lin('#c4c39c')};
const STONE=['#aaa395','#9b9488','#b6ae9f','#8d8679'],COPING='#c4bcab',TIMBER='#9d805b',RAIL='#eddfbb';
const FLOWER=[['#f08fb4','#f6c3d2'],['#f4cc4c','#f4cc7c'],['#fdfaf0','#f6efe0']] as const;

// ------------------------------------------------------------------------------------------------------------------ goat track
let goatLine:IslePoint[]|null=null;
/** The goat track's centre line (a point every ~1.5 m; bearing and height are interpolated, so each leg lies on the hill). */
export function goatTrack():IslePoint[]{if(goatLine)return goatLine;const out:IslePoint[]=[];
 for(let i=1;i<GOAT_TRACK.length;i++){const [a0,h0]=GOAT_TRACK[i-1],[a1,h1]=GOAT_TRACK[i],p=at(a0,h0),q=at(a1,h1),n=Math.max(2,Math.ceil(Math.hypot(q.x-p.x,q.z-p.z)/1.5));
  for(let k=i===1?0:1;k<=n;k++){const u=k/n,e=u*u*(3-2*u);out.push(at(a0+(a1-a0)*u,h0+(h1-h0)*(.35*u+.65*e)));}}
 return goatLine=out.filter(p=>{const hit=trackNearest(p.x,p.z,9);return !hit||inTunnelS(hit.s);});}
const goatDistance=(x:number,z:number)=>{let d=1e9;for(const p of goatTrack()){const e=(p.x-x)*(p.x-x)+(p.z-z)*(p.z-z);if(e<d)d=e;}return Math.sqrt(d);};
/** Ribbons the terrain build drapes into its ground pieces (summitIsleWorld.ts): centre line, half width, lift, colour by row / edge. */
export function summitHillRibbons():{line:IslePoint[];half:number;lift:number;tone:(i:number,f:number)=>T.Color}[]{const c=new T.Color();
 return [{line:goatTrack(),half:.5,lift:.05,tone:(i,f)=>c.setRGB(...TONE.worn).multiplyScalar((f?.8:.93)*(.94+.1*jit(Math.floor(i/5),31))).clone()}];}

/**
 * NEAR = THE ISLAND'S GRASS (Nov 29 2026, owner: "why is the summit grass looks different than the rest of the island", "the trail on
 * the summit looks flat", "make sure to see it by here at least [the flying camera, ground 40-60 m away] ... or earlier when
 * approaching. also make it fade in and not abrupt"). The hill-scale paint above is for the far view; up close the slopes now show
 * the main island's own lawn: the same painted grass tile (same world-space UV, so the strokes line up with Coral Cay's), the same
 * tone fields and the same lawn green, with the hill's bands kept as small light / dark shifts of it. A per-pixel cross-fade by
 * camera distance (wobbled by the ground's mottle and the tile's tuft noise, so no ring sweeps the hill): fully the island's grass
 * within `full` m, fully the hill bands past `gone` m. Scree, bare earth and rock patches (vertex colours that are not green) keep
 * their paint. The trails and the goat track (aTrail: across in m, + = the downhill side; half width) get the island path's edge:
 * the grass eats the edge raggedly (the tile's tuft noise), a thin dark lip on the grass side and a broader shadow on the downhill
 * side, a lighter worn centre and dirt strokes; with distance the ribbon fades back to its plain painted strip.
 * Cost: the same single texture read (the grass tile is bound in place of the shared detail tile), ~30 ALU on Summit's slopes only.
 */
/** `steep`: the tile is read straight down (the lawn's own UV), so on a steep bank its strokes would stretch down the fall line: they fade
 *  out between these heights of the world normal (smooth vertex normal; 0.56 = about 56 degrees: only the cut banks and the steepest crests). */
export const SUMMIT_GRASS_FADE={full:75,gone:190,wobble:.12,tuft:10,shift:.7,steep:[.32,.56]} as const;
/** Trail edge (m and multipliers): the grass reaches `from` m inside the ribbon's edge, ± `noise` m ragged; `lip` dark line, `shadow` on the downhill side over `shadowW` m. */
export const SUMMIT_TRAIL_EDGE={from:.28,noise:.75,sharp:5,lip:.22,shadow:.3,shadowW:.55,worn:.09,stroke:.07} as const;
const g3=(hex:string)=>{const v=lin(hex);return `vec3(${v.map(n=>n.toFixed(4)).join(',')})`;},g1=(v:number)=>{const t=v.toFixed(4).replace(/0+$/,'');return t.endsWith('.')?t+'0':t;};
/** The slopes' own copy of Summit's ground material (same shader and vertex colours as summit-isle-ground) that marks its pixels as
 *  HILL ground: alpha 0.25 in the look's target, which the ink pass reads (comicLook.ts: no ink where one fold stands in front of another).
 *  It also carries the near grass and the trail edge (above). */
export function summitHillMaterial():T.MeshStandardMaterial{const m=applyGroundTint(new T.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.95}),'mixed');m.name='summit-isle-hill';
 const oc=m.onBeforeCompile,ck=m.customProgramCacheKey;m.customProgramCacheKey=()=>ck.call(m)+'-hill2';
 const F=SUMMIT_GRASS_FADE,E=SUMMIT_TRAIL_EDGE,tile=comicGroundTile('grass');
 m.onBeforeCompile=(sh,r)=>{oc.call(m,sh,r);const hour=sh.fragmentShader.includes('uGrassTone');sh.fragmentShader=sh.fragmentShader.replace('gl_FragColor.a=uComicMark;','gl_FragColor.a=uComicMark+.25*(1.-uComicMark);');
  if(!tile)return;
  // the island's painted grass tile in place of the shared detail tile, read at the lawn's own UV (one read, as before)
  sh.uniforms.uGroundTile=tile;
  sh.fragmentShader=sh.fragmentShader.replace(/texture2D\(uGroundTile,mat2\(\.83,\.56,-\.56,\.83\)\*vGT\.xz\*[\d.]+\+n\*\.11\)/,`texture2D(uGroundTile,${comicTileUv('grass')},${g1(comicTileBias())})`);
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aTrail;varying vec2 vTrail;').replace('#include <project_vertex>','#include <project_vertex>\nvTrail=aTrail;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTrail;').replace('if(uGroundGrain>0.){',`
#ifdef COMIC_LOOK
{gt=mix(vec4(.5),gt,smoothstep(${g1(F.steep[0])},${g1(F.steep[1])},abs(dot(normalize(vNormal),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])))));
 ${comicGrassToneGlsl()}
 float nk=1.-smoothstep(${g1(F.full)},${g1(F.gone)},distance(vGT,cameraPosition)*(1.+${g1(F.wobble)}*n)+(gt.a-.5)*${g1(F.tuft)});
 vec3 lawn=${g3(SUMMIT_LAWN)}*cg${hour?'*uGrassTone':''};
 if(vTrail.y>.01){float hw=clamp(vTrail.y,.5,1.),ed=vTrail.y-abs(vTrail.x),er=(ed+((gt.a-.5)*${g1(E.noise)}-${g1(E.from)})*hw)*${g1(E.sharp)},dn=step(0.,vTrail.x);
  vec3 path=diffuseColor.rgb*(1.+${g1(E.worn)}*clamp(ed-.35,0.,1.)*nk)*(1.+${g1(E.stroke)}*gs*nk);
  float tsh=1.-${g1(E.lip)}*clamp(er+1.5,0.,1.)-${g1(E.shadow)}*dn*clamp(1.+er/(${g1(E.sharp*E.shadowW)}),0.,1.);
  diffuseColor.rgb=mix(path,lawn*tsh,(1.-clamp(er,0.,1.))*nk);}
 else{vec3 vc=vColor.rgb;float gw=smoothstep(.02,.12,(vc.g-vc.r)/(vc.r+vc.g+vc.b+1e-4)),k=clamp(dot(vc,vec3(.2126,.7152,.0722))/${g1(LAWN_LUM)},.7,1.35);
  diffuseColor.rgb=mix(diffuseColor.rgb${hour?`*mix(vec3(1.),uGrassTone*vec3(${HILL_TONE.map(v=>g1(1/v)).join()}),gw)`:''},lawn*mix(1.,k,${g1(F.shift)}),nk*gw);}}
#endif
if(uGroundGrain>0.){`);};return m;}

// ------------------------------------------------------------------------------------------------------------------ 1. the paint
let screeSpots:{x:number;z:number;r:number;k:number}[]|null=null;
const spots=()=>screeSpots??=[...SCREE.map(([a,h,r,k])=>({...at(a,h),r,k})),...HILL_OUTCROPS.filter(o=>o[1]>=30).map(([a,h,,s])=>({...at(a,h-2),r:4.5*s,k:0}))];
/** The painted light: low from the south-west (the side the train, the station and the main island look from). */
const LX=-.78,LZ=.62;
const lum=(r:number,g:number,b:number)=>.2126*r+.7152*g+.0722*b,LAWN_LUM=lum(...TONE.lawn),PLAIN_LUM=lum(...lin(SUMMIT_LAWN));
/**
 * The hill-scale layer on one terrain vertex colour `c` (already the shipped slope colour): x, z, height h, slope, fold shade
 * (ridgeShade: 0.5 neutral, low in the gullies), the ring's index (rings are contours).
 */
export function summitHillPaint(c:T.Color,x:number,z:number,h:number,slope:number,shade:number,ring:number){
 const e=1.2,gx=(summitGround(x+e,z)-summitGround(x-e,z))/(2*e),gz=(summitGround(x,z+e)-summitGround(x,z-e))/(2*e),gl=Math.hypot(gx,gz,1);
 const facing=-(gx*LX+gz*LZ)/gl,n1=vnoise(x,z,26,1),n2=vnoise(x,z,9,2);
 // the shipped slope colour (light meadow, scrub, yellow-green crests) takes the lawn's hue and keeps most of its lightness
 {const L=lum(c.r,c.g,c.b)/PLAIN_LUM,[lr,lg,lb]=TONE.lawn,k=Math.max(.7,Math.min(1.3,L));c.lerp(new T.Color(lr*k,lg*k,lb*k),.85);}
 // three bands with soft painted edges: the fold shade leads, the painted light and a broad wander move the edges
 const t=.5+(shade-.5)*2.1+facing*.42+(n1-.5)*.62+(n2-.5)*.12,sun=sm(.63,.71,t),cool=1-sm(.3,.38,t),deep=1-sm(.08,.17,t);
 const k=new T.Color();
 c.lerp(k.setRGB(...TONE.sun),.8*sun).lerp(k.setRGB(...TONE.cool),.78*cool).lerp(k.setRGB(...TONE.deep),.6*deep);
 // contours: every other ring a touch lighter (sheep tracks), and two broad bands round the hill that wander with the bearing
 const a=Math.atan2(z-SUMMIT_PEAK.z,x-SUMMIT_PEAK.x),band=sm(.35,.75,Math.sin(h*.33+1.4*Math.sin(a*3+.6)+2.2*n1));
 c.multiplyScalar((ring%2?1.035:.975)*(.94+.13*band));
 // drier, paler grass toward the top
 c.lerp(k.setRGB(...TONE.dry),.34*sm(30,46,h)*(.5+.5*sun)*(1-cool));
 // scree and bare earth: the data patches, with a ragged edge; a little more on the steepest sunlit crests
 let sc=0,ea=0;for(const s of spots()){const d=Math.hypot(x-s.x,z-s.z)/s.r;if(d>1.5)continue;const w=1-sm(.55,1.05,d+(n2-.5)*.7);if(s.k)ea=Math.max(ea,w);else sc=Math.max(sc,w);}
 sc=Math.max(sc,.55*sm(.95,1.3,slope)*sm(.55,.75,shade)*sm(22,36,h));
 if(ea>0)c.lerp(k.setRGB(...TONE.earth),.62*ea);
 if(sc>0)c.lerp(k.setRGB(...(n2>.5?TONE.scree:TONE.screeD)),.72*sc);
 // worn verges: the trails and the goat track read from the sea as a pale line with a rubbed edge
 const td=Math.min(summitTrailDistance(x,z),goatDistance(x,z)*1.6);if(td<7)c.lerp(k.setRGB(...TONE.earth),.28*(1-td/7));
}

// ------------------------------------------------------------------------------------------------------------------ 4. the dressing
/** A triangle soup in WORLD space with a colour per vertex; faces are turned to look away from an inside point. */
class Soup{p:number[]=[];c:number[]=[];
 tri(a:V,b:V,c:V,col:V,inside:V,k=1){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,d=nx*((a[0]+b[0]+c[0])/3-inside[0])+ny*((a[1]+b[1]+c[1])/3-inside[1])+nz*((a[2]+b[2]+c[2])/3-inside[2]);
  if(d<0)this.p.push(...a,...c,...b);else this.p.push(...a,...b,...c);for(let i=0;i<3;i++)this.c.push(col[0]*k,col[1]*k,col[2]*k);}
 quad(a:V,b:V,c:V,d:V,col:V,inside:V,k=1){this.tri(a,b,c,col,inside,k);this.tri(a,c,d,col,inside,k);}
 /** A box: centre, half sizes along (ux, uz) / up / across, top a little lighter, no bottom. */
 box(cx:number,cy:number,cz:number,hl:number,hh:number,hw:number,ux:number,uz:number,hex:string,topHex=hex){const C=lin(hex),Tp=lin(topHex),I:V=[cx,cy,cz],P=(l:number,y:number,w:number):V=>[cx+ux*l*hl-uz*w*hw,cy+y*hh,cz+uz*l*hl+ux*w*hw];
  for(const s of [-1,1]){this.quad(P(-1,-1,s),P(1,-1,s),P(1,1,s),P(-1,1,s),C,I,s>0?1:.9);this.quad(P(s,-1,-1),P(s,-1,1),P(s,1,1),P(s,1,-1),C,I,.82);}
  this.quad(P(-1,1,-1),P(1,1,-1),P(1,1,1),P(-1,1,1),Tp,I,1.08);return this;}
 get triangles(){return this.p.length/9;}
}
/** A rounded leaf mass: a seven-sided dome in three painted tones (shaded skirt, body, lit cap), a little uneven. 35 triangles. */
function dome(s:Soup,x:number,y:number,z:number,rx:number,ry:number,rz:number,seed:number,top:V,mid:V,under:V,cap:V=top,n=7,closed=false){
 const a0=jit(seed,1)*6.28,ring=(el:number,rr:number,k:number):V[]=>Array.from({length:n},(_,i)=>{const a=a0+(i+k*.5)/n*6.2832,j=.9+.2*jit(seed+i*3.1+k*7.7,2);return [x+Math.cos(a)*rx*rr*j,y+ry*el*(.92+.16*jit(seed+i+k*5,3)),z+Math.sin(a)*rz*rr*j] as V;});
 const R0=ring(-.14,.84,0),R1=ring(.36,1,1),R2=ring(.8,.58,2),ap:V=[x+(jit(seed,4)-.5)*rx*.2,y+ry,z+(jit(seed,5)-.5)*rz*.2],I:V=[x,y+ry*.2,z];
 for(let i=0;i<n;i++){const j=(i+1)%n,v=.94+.12*jit(seed+i,6);
  s.tri(R0[i],R0[j],R1[i],under,I,v);s.tri(R1[i],R0[j],R1[j],i%2?under:mid,I,v);s.tri(R1[i],R1[j],R2[i],mid,I,v);s.tri(R2[i],R1[j],R2[j],i%3?top:mid,I,v);s.tri(R2[i],R2[j],ap,jit(seed+i,7)>.3?cap:top,I,1.02);if(closed)s.tri(R0[i],R0[j],[x,y-ry*.3,z],under,I,.9);}}
// ------------------------------------------------------------------------------------------------------------------ 3. crowns
/** A crown's own three tones, read from the kit's colours: its brightest, its mean and its darkest. */
function tonesOf(shade:Float32Array):[V,V,V]{let hi=-1,lo=9,hc:V=[0,0,0],lc:V=[0,0,0];const mc:V=[0,0,0],n=shade.length/3;
 for(let i=0;i<n;i++){const r=shade[i*3],g=shade[i*3+1],b=shade[i*3+2],l=.3*r+.6*g+.1*b;mc[0]+=r/n;mc[1]+=g/n;mc[2]+=b/n;if(l>hi){hi=l;hc=[r,g,b];}if(l<lo){lo=l;lc=[r,g,b];}}
 return [hc,mc,lc];}
const soupGeo=(s:Soup,like:T.BufferGeometry)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.p,3));g.computeVertexNormals();g.computeBoundingBox();(g as unknown as {type:string}).type=like.type;g.userData.leafShade=new Float32Array(s.c);return g;};
/**
 * Summit's leaf-cluster crowns read as spikes from the train (a star of light blades over a dark belly, inked on every blade). Here a
 * crown is redrawn as ONE closed rounded mass per cluster, in the cluster's own frame (`lobes`: the builder's matrices) and the
 * crown's own three tones banded by height (lit cap, body, shaded skirt: the park trees' recipe). 42 triangles a mass. The caller
 * swaps the tree's `leaves` / `shade` for these BEFORE the rig copies them, so the trunk, collider, fruit rig and sway are unchanged.
 */
export function summitDomeCrown(leaves:T.BufferGeometry,lobes:readonly T.Matrix4[],shade:Float32Array,n=7):{leaves:T.BufferGeometry;shade:Float32Array}{
 const [hc,mc,lc]=tonesOf(shade),s=new Soup();
 lobes.forEach((m,k)=>{const e=m.elements,rx=Math.hypot(e[0],e[1],e[2])*1.06,ry=Math.hypot(e[4],e[5],e[6]),rz=Math.hypot(e[8],e[9],e[10])*1.06;dome(s,e[12],e[13]-ry*.34,e[14],rx,ry*1.3,rz,k*7.3+e[12]*3.1+e[14]*1.7,hc,mc,lc,hc,n,true);});
 const g=soupGeo(s,leaves);return {leaves:g,shade:g.userData.leafShade as Float32Array};}
/** The same for ONE closed leaf mass in its own space (an orchard lobe): its dome is read from its bounding box. */
export function summitDomeLobe(g:T.BufferGeometry,shade:Float32Array):T.BufferGeometry{g.computeBoundingBox();const b=g.boundingBox!,[hc,mc,lc]=tonesOf(shade),s=new Soup(),ry=b.max.y-b.min.y;
 dome(s,(b.min.x+b.max.x)/2,b.min.y+ry*.12,(b.min.z+b.max.z)/2,(b.max.x-b.min.x)/2.06,ry*.88,(b.max.z-b.min.z)/2.06,b.max.x*5.1+b.max.y*3.3,hc,mc,lc,hc,6,true);return soupGeo(s,g);}

const SHRUB={top:lin('#93c97a'),mid:lin('#5fa25a'),under:lin('#44795a')},GORSE={top:lin('#8fb468'),mid:lin('#5f9a5c'),under:lin('#44795a'),gold:lin('#f4cc4c')};
/** Comic look: a shipped Summit bush (an icosahedron lump in the shipped look) as a rounded painted shrub; world-space soup for the sector piece. */
export function summitShrubSoup(x:number,y:number,z:number,r:number,seed:number):{pos:number[];col:number[]}{const s=new Soup();dome(s,x,y-.1,z,r*1.05,r*.95,r*1.05,seed,SHRUB.top,SHRUB.mid,SHRUB.under);
 if(jit(seed,9)>.4){const a=jit(seed,10)*6.28;dome(s,x+Math.cos(a)*r*.8,y-.1,z+Math.sin(a)*r*.8,r*.6,r*.55,r*.6,seed+5,SHRUB.top,SHRUB.mid,SHRUB.under,SHRUB.top,6);}return {pos:s.p,col:s.c};}
export type SummitHillTools={
 /** the drawn ground's height */
 yAt:(x:number,z:number)=>number;
 /** bake a geometry into the sector prop piece at (x, z): flat colour / with a colour per vertex (the trees' leaves) */
 bake:(x:number,z:number,g:T.BufferGeometry,hex:string,m:T.Matrix4)=>void;
 shaded:(x:number,z:number,g:T.BufferGeometry,hex:string,shade:Float32Array,m:T.Matrix4)=>void;
 /** bake a world-space soup (positions, linear colours) into the sector prop piece at (x, z) */
 soup:(x:number,z:number,pos:number[],col:number[])=>void;
 obstacles:Obstacle[];
 assets:{kind:string;x:number;z:number;w:number;d:number;visualW?:number;visualD?:number;canopyHeight?:number;baseY?:number}[];
 rockSite:(x:number,z:number,reach:number,top:number)=>void;
 /** near a trail's points / the Island Line outside the tunnel */
 pathNear:(x:number,z:number,r:number)=>boolean;
 nearLine:(x:number,z:number,r:number)=>boolean;
};
export type SummitHillStats={triangles:number;trees:number;rocks:number;bushes:number;flowers:number;posts:number;walls:number;steps:number;stones:number;tufts:number;spots:{kind:string;x:number;z:number}[];treeSpots:{x:number;z:number;r:number}[]};
/** What the last build added (tests/comic-summit.cjs, the dev console). */
export const SUMMIT_HILL_STATS:SummitHillStats={triangles:0,trees:0,rocks:0,bushes:0,flowers:0,posts:0,walls:0,steps:0,stones:0,tufts:0,spots:[],treeSpots:[]};

export function dressSummitHill(t:SummitHillTools):SummitHillStats{
 const S=SUMMIT_HILL_STATS;Object.assign(S,{triangles:0,trees:0,rocks:0,bushes:0,flowers:0,posts:0,walls:0,steps:0,stones:0,tufts:0,spots:[],treeSpots:[]});
 const M=new T.Matrix4(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0),mat=(x:number,y:number,z:number,ry=0,sx=1,sy=sx,sz=sx)=>M.compose(new T.Vector3(x,y,z),Q.setFromAxisAngle(UP,ry),new T.Vector3(sx,sy,sz));
 const tris=(g:T.BufferGeometry)=>(g.index?g.index.count:g.getAttribute('position').count)/3;
 const isle=t.obstacles.filter(o=>Math.abs(o.x-SUMMIT_PEAK.x)<200&&Math.abs(o.z-SUMMIT_PEAK.z)<200),mine:{x:number;z:number;r:number}[]=[];
 const marks=Object.values(SUMMIT_LANDMARKS) as IslePoint[];
 /** Free ground for a thing of radius r: on the island's slopes (walkable or not: most of the hill is too steep to walk), off the trails, the goat track, the line, the terrace, the
  *  landmarks and everything already standing (shipped colliders and this build's own). */
 const free=(x:number,z:number,r:number,maxSlope=.8)=>summitGround(x,z)>1.1&&terraceWeight(x,z)<=0&&summitSlope(x,z)<=maxSlope&&summitTrailDistance(x,z)>r+3.6&&!t.pathNear(x,z,r+3)&&goatDistance(x,z)>r+1.5
  &&!t.nearLine(x,z,r+4.5)&&!marks.some(m=>Math.hypot(m.x-x,m.z-z)<r+7)&&!isle.some(o=>Math.abs(o.x-x)<o.w/2+r+.5&&Math.abs(o.z-z)<o.d/2+r+.5)&&!mine.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+r);
 const put=(s:Soup,x:number,z:number)=>{if(!s.p.length)return;S.triangles+=s.triangles;t.soup(x,z,s.p,s.c);};

 // ---- trees: a pine (the park conifer on a bare trunk) and a round tree (the tree kit's own, crown eased round); no fruit rig
 const pine=(x:number,z:number,s:number,low=false)=>{const y=t.yAt(x,z),p=comicPine(x,z,s,{base:1.5,low}),th=1.9*s;
  const tg=new T.CylinderGeometry(.09*s,.2*s,th+.5,5,1,true);S.triangles+=tris(tg)+p.triangles;t.bake(x,z,tg,'#8a6a48',mat(x,y+th/2-.25,z));t.shaded(x,z,p.leaves,p.paint,p.shade,mat(x,y-.1,z));
  t.obstacles.push(trunkCollider(x,z,.2*s));t.assets.push({kind:'tree',x,z,w:.5*s,d:.5*s,visualW:3.2*s,visualD:3.2*s,canopyHeight:y+p.top,baseY:y});S.trees++;S.treeSpots.push({x,z,r:1.6*s});};
 const round=(x:number,z:number,s:number)=>{const y=t.yAt(x,z),tr=comicTree(x,z,s,{trunkFoot:.2,trunkTop:.13,context:'summit',species:jit(x,z)>.6?'tall':'shade',low:true}),dc=summitDomeCrown(tr.leaves,tr.lobes,tr.shade);tr.leaves.dispose();tr.leaves=dc.leaves;tr.shade=dc.shade;tr.triangles=dc.leaves.getAttribute('position').count/3+tr.bark.getAttribute('position').count/3;
  S.triangles+=tr.triangles;t.bake(x,z,tr.bark,'#8a6a48',mat(x,y,z));t.shaded(x,z,tr.leaves,tr.paint,tr.shade,mat(x,y,z));
  t.obstacles.push(trunkCollider(x,z,.2*s));t.assets.push({kind:'tree',x,z,w:.5*s,d:.5*s,visualW:3.6*s,visualD:3.6*s,canopyHeight:y+tr.leaves.boundingBox!.max.y,baseY:y});S.trees++;S.treeSpots.push({x,z,r:1.8*s});};
 HILL_CLUMPS.forEach(([a,h,n,kind,spread],ci)=>{const c=at(a,h);let placed=0;
  for(let j=0;j<n*4&&placed<n;j++){const ang=jit(ci*13+j,61)*Math.PI*2,rad=spread*Math.sqrt(jit(ci*13+j,62))*(placed?1:.3),x=c.x+Math.cos(ang)*rad,z=c.z+Math.sin(ang)*rad;
   if(!free(x,z,1.5,1.12))continue;const big=placed===0,isPine=kind===0||kind===1&&jit(ci*13+j,63)<.6,s=(isPine?(big?1.45:.95+.4*jit(ci*13+j,64)):(big?1.2:.85+.3*jit(ci*13+j,64)))*(h>30?.85:1);
   if(isPine)pine(x,z,s,!big&&!(a>105&&a<205));/* heat: the full three-skirt pine for each clump's big tree and on the west face (the train's view); two skirts elsewhere */else round(x,z,s);mine.push({x,z,r:isPine?1.5:1.9});placed++;}});

 // ---- rock outcrops: a big rounded rock (lit top, mid sides, dark foot, a moss cap) and smaller ones leaning on it; all solid
 const rock=(s:Soup,x:number,z:number,r:number,seed:number,detail:number)=>{const y=t.yAt(x,z),g=new T.IcosahedronGeometry(1,detail),P=g.getAttribute('position'),sx=r*(1+.35*jit(seed,3)),sy=r*(.62+.22*jit(seed,8)),sz=r*(1+.3*jit(seed,4)),yaw=jit(seed,5)*6.28,cs=Math.cos(yaw),sn=Math.sin(yaw);
  const W=(i:number):V=>{const px=P.getX(i),py=P.getY(i),pz=P.getZ(i),b=1+.2*(jit(Math.round(px*50)*7.1+Math.round(py*50)*3.3+Math.round(pz*50)*1.7+seed,9)-.5),lx=px*sx*b,lz=pz*sz*b;return [x+lx*cs-lz*sn,y+sy*.28+Math.max(-.5,py)*sy*b,z+lx*sn+lz*cs];};
  const I:V=[x,y+sy*.2,z],top=lin('#b1b3a6'),mid=lin('#9b9e90'),low=lin('#7d8175'),moss=lin('#6fae5e'),mossy=jit(seed,12)>.45;
  for(let i=0;i<P.count;i+=3){const a=W(i),b=W(i+1),c=W(i+2),ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],ny=Math.abs(uz*vx-ux*vz)/(Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)||1),cy=(a[1]+b[1]+c[1])/3-y;
   s.tri(a,b,c,ny>.72&&mossy&&detail?moss:ny>.5?top:cy<sy*.3?low:mid,I,.94+.12*jit(seed+i,14));}
  g.dispose();const reach=Math.max(sx,sz)*1.08;t.rockSite(x,z,reach,y+sy*1.4);if(reach>=.5)t.obstacles.push({x,z,w:reach*2,d:reach*2,cornerRadius:reach});S.rocks++;return reach;};
 HILL_OUTCROPS.forEach(([a,h,n,size],oi)=>{const c=at(a,h);let cx=c.x,cz=c.z,ok=false;
  for(let j=0;j<10&&!ok;j++){cx=c.x+(jit(oi*7+j,71)-.5)*j*1.6;cz=c.z+(jit(oi*7+j,72)-.5)*j*1.6;ok=free(cx,cz,size*1.3,1.5);}
  if(!ok)return;const s=new Soup(),own:{x:number;z:number;r:number}[]=[{x:cx,z:cz,r:rock(s,cx,cz,size,oi*31+1,1)}];
  for(let k=1;k<n;k++){const ang=jit(oi*7+k,73)*6.28,r=size*(.38+.3*jit(oi*7+k,74)),d=size*1.25+r*.8+jit(oi*7+k,75)*1.2,x=cx+Math.cos(ang)*d,z=cz+Math.sin(ang)*d;if(free(x,z,r,1.6))own.push({x,z,r:rock(s,x,z,r,oi*31+k*5,0)});}
  mine.push(...own);
  put(s,cx,cz);S.spots.push({kind:'outcrop',x:cx,z:cz});});

 // ---- gorse: low cushions in drifts, their lit tops in flower (the look's yellow); too low to block
 HILL_GORSE.forEach(([a,h,n,spread],gi)=>{const c=at(a,h),s=new Soup();
  for(let j=0,placed=0;j<n*3&&placed<n;j++){const ang=jit(gi*11+j,81)*6.28,rad=spread*Math.sqrt(jit(gi*11+j,82)),x=c.x+Math.cos(ang)*rad*1.5,z=c.z+Math.sin(ang)*rad*.8;
   if(!free(x,z,.3,1.2))continue;const r=.8+.55*jit(gi*11+j,83);dome(s,x,t.yAt(x,z),z,r,r*.62,r,gi*37+j,GORSE.top,GORSE.mid,GORSE.under,GORSE.gold,6);mine.push({x,z,r:.4});S.bushes++;placed++;}
  put(s,c.x,c.z);});

 // ---- alpine flowers: drifts of small bright dabs in one colour (with a paler one mixed in), strung along the contour
 HILL_FLOWERS.forEach(([a,h,ck,spread],fi)=>{const c=at(a,h),s=new Soup(),[c1,c2]=FLOWER[ck%3];
  for(let j=0;j<44;j++){const ang=jit(fi*17+j,91)*6.28,rad=spread*.8*jit(fi*17+j,92),x=c.x+Math.cos(ang)*rad*1.5,z=c.z+Math.sin(ang)*rad*.75;
   if(terraceWeight(x,z)>0||summitTrailDistance(x,z)<2.2||t.nearLine(x,z,9)||goatDistance(x,z)<.9||summitGround(x,z)<1.2||summitSlope(x,z)>1.3)continue;
   const y=t.yAt(x,z),r=.15+.14*jit(fi*17+j,93),col=lin(jit(fi*17+j,94)>.3?c1:c2),a0=jit(fi*17+j,95)*6.28,top:V=[x,y+r*.9+.05,z],I:V=[x,y-.2,z],R:V[]=[0,1,2].map(q=>[x+Math.cos(a0+q*2.094)*r,t.yAt(x+Math.cos(a0+q*2.094)*r,z+Math.sin(a0+q*2.094)*r)+.03,z+Math.sin(a0+q*2.094)*r] as V);
   if(R.some(v=>Math.abs(v[1]-y)>.3))continue;// a bank's lip: no stretched petals
   for(let q=0;q<3;q++)s.tri(top,R[q],R[(q+1)%3],col,I,.92+.16*jit(fi*17+j+q,96));S.flowers++;}
  put(s,c.x,c.z);});

 // ---- a post-and-rail fence on the climb's steep side (no collider: thin, and 2.4 m off the tread's centre)
 {const s=new Soup(),path=SUMMIT_PATHS[1]??[],line:IslePoint[]=[];let acc=0;
  for(let i=1;i<path.length;i++){const p=path[i-1],q=path[i],l=Math.hypot(q.x-p.x,q.z-p.z);for(let d=4.6-acc;d<=l;d+=4.6)line.push({x:p.x+(q.x-p.x)*d/l,z:p.z+(q.z-p.z)*d/l});acc=(acc+l)%4.6;}
  let prev:{x:number;y:number;z:number;i:number}|null=null;
  line.forEach((p,i)=>{const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1,nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l;
   const side=summitGround(p.x+nx*5,p.z+nz*5)<summitGround(p.x-nx*5,p.z-nz*5)?1:-1,x=p.x+nx*side*2.4,z=p.z+nz*side*2.4,drop=summitGround(x,z)-summitGround(p.x+nx*side*6,p.z+nz*side*6);
   if(drop<1.5||terraceWeight(x,z)>0||summitTrailDistance(x,z)<2.1||t.nearLine(x,z,4)||goatDistance(x,z)<1.2||isle.some(o=>Math.abs(o.x-x)<o.w/2+.4&&Math.abs(o.z-z)<o.d/2+.4)){prev=null;return;}
   const y=t.yAt(x,z);s.box(x,y+.5,z,.085,.62,.085,1,0,TIMBER,'#c9a777');S.posts++;
   if(prev&&prev.i===i-1&&Math.hypot(prev.x-x,prev.z-z)<6.5)for(const ry of [.95,.55]){const mx=(prev.x+x)/2,mz=(prev.z+z)/2,my=(prev.y+y)/2+ry,dx=x-prev.x,dz=z-prev.z,dl=Math.hypot(dx,dz)||1,sl=(y-prev.y)/dl,ux=dx/dl,uz=dz/dl;
    const A=(e:number,dy:number,w:number):V=>[mx+ux*e*dl/2-uz*w,my+sl*e*dl/2+dy,mz+uz*e*dl/2+ux*w],I:V=[mx,my,mz],C=lin(RAIL);
    s.quad(A(-1,-.05,.035),A(1,-.05,.035),A(1,.05,.035),A(-1,.05,.035),C,I,.96);s.quad(A(-1,-.05,-.035),A(1,-.05,-.035),A(1,.05,-.035),A(-1,.05,-.035),C,I,.86);s.quad(A(-1,.05,-.035),A(1,.05,-.035),A(1,.05,.035),A(-1,.05,.035),C,I,1.06);}
   prev={x,y,z,i};if(s.triangles>900){put(s,x,z);s.p=[];s.c=[];}});
  if(line.length)put(s,line[line.length-1].x,line[line.length-1].z);}

 // ---- the trails' verges and steps (Nov 29 2026, owner: "the trail on the summit looks flat"; the island path's treatment): small
 // stones and grass tufts along both edges, and on the steep stretches of the trails a log step across the tread every ~1.5 m (like the
 // island's plank steps). Visual only: no collider, no carve, low enough to walk over (a log's top 0.13 m over the tread).
 {const s=new Soup(),TUFT=[lin('#5d8c69'),lin('#76a079'),lin('#4a7860')];let flush=0;
  const lines:[IslePoint[],number,boolean][]=[...SUMMIT_PATHS.map(p=>[p,SUMMIT_PATH_WIDTH/2,true] as [IslePoint[],number,boolean]),[goatTrack(),.5,false]];
  lines.forEach(([path,half,main],li)=>{let carry=0,lastStep=-9,run=0;
   for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],l=Math.hypot(b.x-a.x,b.z-a.z);if(l<1e-3)continue;const tx=(b.x-a.x)/l,tz=(b.z-a.z)/l;
    for(let d=carry;d<l;d+=.9){const x=a.x+tx*d,z=a.z+tz*d,seed=li*7919+i*131+Math.round(d*10);run+=.9;
     if(terraceWeight(x,z)>0||t.nearLine(x,z,3)||summitGround(x,z)<1.2)continue;
     // a log step: the climb is steep here (rise over 1.6 m of run)
     const rise=Math.abs(summitGround(x+tx*.8,z+tz*.8)-summitGround(x-tx*.8,z-tz*.8))/1.6;
     if(main&&rise>.2&&run-lastStep>=1.45&&!isle.some(o=>Math.abs(o.x-x)<o.w/2+.3&&Math.abs(o.z-z)<o.d/2+.3)){const y=t.yAt(x,z);s.box(x,y+.075,z,half*.86,.065,.1,-tz,tx,TIMBER,'#b0916a');lastStep=run;S.steps++;}
     // verge things, either side, on the edge or just past it
     for(const side of [-1,1]){const r=jit(seed+side*3,121);if(r>.42)continue;const off=half+(r<.12?.12:.02)+.3*jit(seed+side,122),vx=x-tz*side*off,vz=z+tx*side*off;
      if(summitTrailDistance(vx,vz)<half-.05&&main||goatDistance(vx,vz)<.45||mine.some(o=>Math.hypot(o.x-vx,o.z-vz)<o.r+.2)||isle.some(o=>Math.abs(o.x-vx)<o.w/2+.2&&Math.abs(o.z-vz)<o.d/2+.2))continue;
      const vy=t.yAt(vx,vz),I:V=[vx,vy-.2,vz],a0=jit(seed+side,123)*6.28;
      if(r<.12){// a stone: a squat four-sided pyramid in the rock greys, lit top
       const sr=.13+.16*jit(seed+side,124),sh=sr*(.45+.25*jit(seed+side,125)),R=[0,1,2,3].map(q=>[vx+Math.cos(a0+q*1.571)*sr*(.8+.4*jit(seed+q,126)),vy-.03,vz+Math.sin(a0+q*1.571)*sr*(.8+.4*jit(seed+q,127))] as V),top:V=[vx,vy+sh,vz];
       for(let q=0;q<4;q++)s.tri(R[q],R[(q+1)%4],top,lin(STONE[(q+Math.floor(r*40))%4]),I,q%2?.9:1.06);S.stones++;}
      else{// a grass tuft: two leaning blades of three faces
       for(let q=0;q<2;q++){const bx=vx+Math.cos(a0+q*2.6)*.07,bz=vz+Math.sin(a0+q*2.6)*.07,h=.22+.16*jit(seed+q,128),lean=.08+.06*jit(seed+q,129),ap:V=[bx+Math.cos(a0+q*2.6)*lean,vy+h,bz+Math.sin(a0+q*2.6)*lean],
        B=[0,1,2].map(k=>[bx+Math.cos(a0+k*2.094)*.05,vy-.02,bz+Math.sin(a0+k*2.094)*.05] as V),Ib:V=[bx,vy-.1,bz];
        for(let k=0;k<3;k++)s.tri(B[k],B[(k+1)%3],ap,TUFT[(k+q)%3],Ib);}S.tufts++;}}
     if(s.triangles-flush>1200){put(s,x,z);s.p=[];s.c=[];flush=0;}}
    carry=(carry-l)%.9;if(carry<0)carry+=.9;}});
  if(s.p.length){const g=goatTrack()[0];put(s,g.x,g.z);}}

 // ---- the goat track's corners: stone benches at two viewpoints, a wayside shrine half way (a stone house with a red roof)
 for(const [ci,kind] of GOAT_SPOTS){const [ba,bh]=GOAT_TRACK[ci],c=at(ba,bh),dir=Math.sign(GOAT_TRACK[ci][0]-GOAT_TRACK[ci-1][0])||1,p=at(ba+dir*2.2,bh+.3);let x=p.x,z=p.z;
  for(let j=0;j<8&&!(goatDistance(x,z)>1.6&&summitTrailDistance(x,z)>4&&!mine.some(o=>Math.hypot(o.x-x,o.z-z)<o.r+1.2));j++){const q=at(ba+dir*(2.2+j*.7),bh+.3+j*.2);x=q.x;z=q.z;}
  const y=t.yAt(x,z),s=new Soup(),out=Math.atan2(z-SUMMIT_PEAK.z,x-SUMMIT_PEAK.x),ux=-Math.sin(out),uz=Math.cos(out),ox=Math.cos(out),oz=Math.sin(out);void c;
  if(kind==='bench'){for(const e of [-.75,.75])s.box(x+ux*e,y+.12,z+uz*e,.2,.36,.3,ux,uz,STONE[1],STONE[2]);s.box(x,y+.53,z,1.1,.07,.3,ux,uz,'#b98a5c','#d8b585');
   t.obstacles.push({x,z,w:1.6,d:1.6,cornerRadius:.8});}
  else{const yb=Math.min(y,t.yAt(x+ox*.6,z+oz*.6))-.2;s.box(x,yb+.4,z,.62,.6,.55,ux,uz,STONE[3],STONE[0]);s.box(x,yb+1.45,z,.45,.5,.4,ux,uz,STONE[0],STONE[2]);
   const P=(l:number,hy:number,w:number):V=>[x+ux*l+ox*w,yb+hy,z+uz*l+oz*w],I:V=[x,yb+1.6,z],red=lin('#c8693f'),redD=lin('#a4522f'),dark=lin('#2c302e'),gold=lin('#d9ab4c');
   // the niche (toward the sea), its gold lamp, the gabled roof with broad eaves
   s.quad(P(-.24,1.1,.405),P(.24,1.1,.405),P(.24,1.75,.405),P(-.24,1.75,.405),dark,I);s.quad(P(-.07,1.2,.42),P(.07,1.2,.42),P(.07,1.42,.42),P(-.07,1.42,.42),gold,I);
   for(const sd of [-1,1]){s.quad(P(sd*.72,1.88,-.62),P(sd*.72,1.88,.62),P(0,2.5,.62),P(0,2.5,-.62),sd>0?red:redD,[x,yb+1.2,z]);s.tri(P(-.72,1.88,sd*.6),P(.72,1.88,sd*.6),P(0,2.5,sd*.6),lin(STONE[2]),I);}
   s.box(x+ox*.95,yb+.42,z+oz*.95,.5,.1,.3,ux,uz,STONE[2],STONE[2]);// an offering step
   t.obstacles.push({x,z,w:1.5,d:1.5,cornerRadius:.75});}
  mine.push({x,z,r:1.2});put(s,x,z);S.spots.push({kind,x,z});}

 // ---- the cuttings outside both portals: coursed retaining walls that step down with the bank, a coping, a drain, ivy, planting
 for(const [portal,w] of [[TUNNEL.west,1],[TUNNEL.east,-1]] as const){
  for(const side of [-1,1]){const s=new Soup(),D0=4.42,TH=.55,L=2.3,CH=.52;let prevN=99,ended=false,lastX=portal.x,lastZ=portal.z;
   for(let k=0;k<9&&!ended;k++){const out=.35+k*L,c=trackAt(portal.s-w*(out+L/2)),tx=c.tx,tz=c.tz,nx=tz*side,nz=-tx*side;
    if(inTunnelS(portal.s-w*(out+L/2)))continue;
    const fx=c.x+nx*D0,fz=c.z+nz*D0,foot=Math.min(t.yAt(fx,fz),t.yAt(c.x,c.z)+.4)-.35;let behind=1e9;for(const e of [-.9,0,.9])behind=Math.min(behind,t.yAt(c.x+nx*(D0+TH+.9)+tx*e,c.z+nz*(D0+TH+.9)+tz*e));
    let n=Math.floor((behind+.12-foot)/CH);n=Math.min(n,prevN,10);if(n<2){ended=true;break;}prevN=n;S.walls++;lastX=fx;lastZ=fz;
    const P=(l:number,y:number,d:number):V=>[c.x+nx*(D0+d)+tx*l*L/2,foot+y,c.z+nz*(D0+d)+tz*l*L/2],I:V=[c.x+nx*(D0+TH*2),foot+n*CH/2,c.z+nz*(D0+TH*2)];
    // the face: courses in running bond, two or three stones a course, tones from the portal's own stone; a damp darker foot
    for(let r=0;r<n;r++){const cuts=r%2?[-1,-.1,1]:[-1,-.55,.4,1];for(let b=0;b<cuts.length-1;b++){const tone=lin(STONE[Math.floor(jit(k*7+r*3+b+side*40+w*90,101)*4)%4]),v=(r===0?.82:.94+.12*jit(k*5+r+b*3+side,102));
      s.quad(P(cuts[b],r*CH,0),P(cuts[b+1],r*CH,0),P(cuts[b+1],(r+1)*CH,0),P(cuts[b],(r+1)*CH,0),tone,I,v);}}
    // its ends (a step shows the wall's thickness) and the coping, proud of the face
    for(const e of [-1,1])s.quad(P(e,0,0),P(e,0,TH),P(e,n*CH,TH),P(e,n*CH,0),lin(STONE[3]),I,.9);
    s.box(c.x+nx*(D0+TH/2-.06),foot+n*CH+.09,c.z+nz*(D0+TH/2-.06),L/2+.05,.1,TH/2+.12,tx,tz,COPING,'#d6cfbf');
    // the drain: a dark channel along the wall's foot, and at the first bay a culvert mouth in a stone ring
    s.box(c.x+nx*(D0-.26),foot+.38,c.z+nz*(D0-.26),L/2,.05,.16,tx,tz,'#6f6a60','#4a4640');
    if(k===1){const R=(a:number,r:number,d:number):V=>P(Math.cos(a)*r/(L/2),.95+Math.sin(a)*r,d);for(let q=0;q<8;q++){const a0=q*.7854,a1=a0+.7854;s.quad(R(a0,.3,-.05),R(a1,.3,-.05),R(a1,.46,-.05),R(a0,.46,-.05),lin(COPING),I,q%2?1:.9);s.tri(P(0,.95,-.04),R(a0,.3,-.04),R(a1,.3,-.04),lin('#2c302e'),I);}}
    // ivy over the coping: a leafy cap and tongues of leaves hanging down the face
    if(jit(k*3+side*7+w*11,103)>.42&&n>=3){const u0=(jit(k+side*5,104)-.5)*.8,g1=lin('#4f8a5c'),g2=lin('#6fae5e'),g3=lin('#356f58'),drop=Math.min(n*CH-.3,1.1+1.5*jit(k+side,105));
     for(let q=0;q<5;q++){const u=u0+(q-2)*.2,dl=drop*(.45+.55*jit(k*9+q+side,106)),wv=.16+.06*jit(k+q,107),top=n*CH+.2;
      s.quad(P(u-wv,top,-.1),P(u+wv,top,-.1),P(u+wv*.8,top-dl*.6,-.07),P(u-wv*.8,top-dl*.6,-.07),q%2?g1:g2,I,.95+.1*jit(q+k,108));s.tri(P(u-wv*.8,top-dl*.6,-.07),P(u+wv*.8,top-dl*.6,-.07),P(u+(jit(q,109)-.5)*.1,top-dl,-.06),q%2?g3:g1,I);}
     dome(s,c.x+nx*(D0+TH/2-.05)+tx*u0*L/2,foot+n*CH+.14,c.z+nz*(D0+TH/2-.05)+tz*u0*L/2,.66,.34,.44,k*17+side*3+w,lin('#6fae5e'),lin('#4f8a5c'),lin('#356f58'),lin('#6fae5e'),6);}
    // planting on top: a shrub behind the coping every other bay
    if(k%2===0){const bx=c.x+nx*(D0+TH+1.3),bz=c.z+nz*(D0+TH+1.3);if(!isle.some(o=>Math.abs(o.x-bx)<o.w/2+.8&&Math.abs(o.z-bz)<o.d/2+.8)&&!mine.some(o=>Math.hypot(o.x-bx,o.z-bz)<o.r+.6)){const r=.9+.35*jit(k+side*3,110);dome(s,bx,t.yAt(bx,bz),bz,r,r*.8,r,k*13+side*5+w*3,SHRUB.top,SHRUB.mid,SHRUB.under);mine.push({x:bx,z:bz,r:.8});S.bushes++;}}
   }
   // the wall's end: a low pier
   if(prevN<99){const e=trackNearest(lastX,lastZ,8);if(e){const q=trackAt(e.s-w*(L/2+.25)),nx=q.tz*side,nz=-q.tx*side,px=q.x+nx*(D0+.2),pz=q.z+nz*(D0+.2),py=t.yAt(px,pz);s.box(px,py+.3,pz,.3,.55,.34,q.tx,q.tz,STONE[0],COPING);s.box(px,py+.9,pz,.36,.06,.4,q.tx,q.tz,COPING,'#d6cfbf');}}
   put(s,lastX,lastZ);S.spots.push({kind:'cutting',x:lastX,z:lastZ});}}
 return S;
}
