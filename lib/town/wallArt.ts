/**
 * WALLS WITH LIGHT IN THEM (Dec 25 2026, the owner: "how are we able to render the underwater world and make it more beautiful than the main island? ... our buildings are so flat"). What the sea turtle has and a wall had
 * not: shade painted into the corners, marks at two sizes, light that changes over the shape, a colour that goes from warm (lit) to cool (shaded).
 *
 * How it is cheap: a wall piece says WHERE ON THE WALL each corner is, in the texture slot that plain paint never uses (uv):
 *   uv.x = how far under the ledge above (cornice, string course, eave), counted in lengths of that ledge's own cast shade (1 = where its shade ends),
 *   uv.y = WALL_UV + metres above the ground.
 * Two numbers that run straight over a flat wall, so no extra corner is needed, and one short sum in the shared paint shader draws the ledge's cast shade (it takes the SUN away, so it is the same shade as a real shadow at every
 * hour and never doubles one), the soft shade under it, the darker warm foot, and the plaster (the island's own ground tile, read twice; the mip chain takes the fine marks away far off, so nothing flickers).
 * Panes carry uv.y = GLASS_UV + metres below the pane's head, uv.x = how much of the sky they mirror (0: the dark room behind; mirrorOf): the glass shows the sky of the hour, darker toward the sill, with a glint that glides as you walk.
 * Small ledges (sills, hoods, frames, boards, balconies) paint their cast shade as thin pieces of the SAME wall, marked "no sun here": the wall's colour, so the colour rule (one wall tone, one accent) is untouched.
 *
 * Loaded beside the game chunk, not in it (lib/town/walls.web.ts, components/root/gameLoader.ts); `?lag_walls=0` = none of it.
 * This file imports nothing from comicFacades.ts (that file asks for this one): what it needs is handed in.
 */
import {cutHole} from './viewHole';
import * as T from 'three';
import type {softPrism,Corners} from './buildingShapes';import {SWAY_FLAG} from '../graphics/islandWind';import {leafBack,stoneBack} from '../graphics/backLight';import {shoreOn} from './shoreHills/shoreGate';import type {Bough} from './palmArt';
export {palmPieces} from './palmArt';import {paintName} from './groundPaint';
import type {Fac,FacadeBuild,FacadePaint,FacadeRow,Soup} from './comicFacades';

// ---- the marks -------------------------------------------------------------------------------------------------------------------
/** uv.y of a wall (+ metres above the ground), of glass (+ metres below the pane's head) and of glass that also lights at night (the warm machine glow's own range, machineNightGlow.ts). */
/** walls.ts puts its WALLS in here: the two files do not import each other in a ring (Dec 26 2026). */
export const own:{w:Walls|null}={w:null};
export const WALL_UV=330,GLASS_UV=421,GLASS_NIGHT_UV=2002,/** a wall (or pale trim: + PAINT_UV - WALL_UV) that also glows at night, warm / in its own colour (machineNightGlow.ts flags 2000 / 1000): + metres above the ground, its glow weight stays in uv.x */WALL_NIGHT_UV=2060,WALL_OWN_UV=1060;
/** The pale stone and trim of a building: light and colour back after the film curve, nothing else (the accents, awnings and roofs keep the paint they had: "too colorful", owner Nov 28). */
export const PAINT_UV=395;/* cloth in the wind (clothWind.ts) uses 256 to 384 too, with an x of a million and more: never a wall */
/** A leaf (below SWAY_FLAG, islandWind.ts: it still sways, markSway keeps it): LEAF_UV + 100 v, v = -1 and 1 at the two corners of a blade's foot, 0 at its tip: v = 0 is the vein down its middle, and its two halves catch the light differently. */
export const LEAF_UV=-1300;
/** A tree's, bush's or shrub's crown: small painted leaves in rows, each tilted its own way, on a round crown (its corner normals point away from its cluster's middle). */
export const CROWN_UV=-1100;
/** uv.x of a wall piece the sun does not reach (a painted cast shade). */
export const NO_SUN=1000;
/** The same in the kit's near parts, which come in at 60 m: 2000 = cast shade, 3000 = soft shade. Both fade into the wall from 34 to 50 m (the switch counts from the middle of a house), so nothing jumps. */
const NEAR_SUN=2000,NEAR_SOFT=3000;
/** The glass paints of the kit (comicFacades.ts FACADE.glass, glassSky, glassD, streak: tests/walls.cjs compares them). */
export const GLASS_PAINT={low:'#3d5160',sky:'#5d7787',dark:'#2c3e4c',streak:'#8ea4b1'} as const;
/** The way the sunlight travels (lib/graphics/islandLighting.ts ISLAND_SUN_POSITION, turned round, length 1): it never changes. */
const SUN=[.6687,-.5851,-.4597] as const;

// ---- the colours (found by trying: the paint that shows the wanted colour on a sunny wall by day, scripts/dev/beauty/lab.ts fit(); the gold light and the film curve lie between the two) ------
/** Four families that stay apart in the golden sun and in the violet shade (Dec 28 2026, owner: "cream / coral / soft yellow / pale blue"; under the low sun all ten were one peach): cream (white, cream, linen),
 *  soft yellow (sand, butter), coral (clay, blush), pale blue (mist, stone; sage leans to green). A house keeps its one tone and its one accent. */
export const TONES:Partial<Record<string,string>>={
 white:'#fcfaf6',cream:'#fdf3d6',linen:'#f6e6cc',sand:'#f7dd9e',butter:'#fbd485',clay:'#eb9b85',blush:'#f5a994',mist:'#98ccf4',stone:'#aecfef',sage:'#a4dccd'};

/** The hand-over (walls.ts, walls.web.ts): m = this file or nothing (`?lag_walls=0`); g = the ground's noise tile and its on / off uniform, put there by groundTint.ts. */
export type Walls={m:typeof import('./wallArt')|null;g?:readonly [()=>{value:T.Texture|null},{value:number}]};

// ---- the shader ------------------------------------------------------------------------------------------------------------------
const f3=(n:number)=>n.toFixed(4),v3=(a:readonly number[])=>`vec3(${a.map(f3).join(',')})`,/** a minus b (or 1): 1 + t * less(a) is mix(1, a, t) for one sum less */less=(a:readonly number[],b?:readonly number[])=>a.map((n,i)=>n-(b?b[i]:1));
/** Look of the wall and of the glass, by hour (linear colour). */
export const LOOK={
 patchA:[1.05,1.025,.985],patchB:[.945,.955,.985],stroke:.2,/** pictures of the noise tile a metre (across, up) */tile:[.17,.62],
 foot:[.72,.63,.60],footFall:.42,
 ledge:[.52,.51,.67],ledgeSun:.12,
 low:[1.07,1,.93],high:[.97,1,1.05],
 sunDay:[1,1.14,1.7]/* red stays */,/** the low sun is gold: this much green and blue comes back on a painted wall, or a blue house is a beige one */sunDusk:[.05,.45],shadeDay:[1.17,1.36,1.95]/* a cream wall's shade came out brown beige (178,144,124) */,/* what looks up (awnings, treads, sills) already has the sky's blue in its shade: this much less of it, or white cloth is lavender */shadeUp:.34,
 /** The sea writes its colours straight to the screen; the land goes through the film curve (AgX), which greys what is bright. So a wall gets back, after the curve, some light where the sun is on it and some colour: [in the shade, in the sun]. */
 pop:[.97,1.26],rich:[1.05,1.16],
 /** Leaves: the vein, the lighter half, the brush dabs, the light that comes through a leaf seen against the sun; light and colour back after the curve; and the crown's own light, painted into its corner colours (round, not a heap of flat faces): [in its shade, in its sun], the heart of the crown, a blade's foot and tip. */
 leaf:{vein:.20,half:.09,through:1.1,glow:[1.1,1.15,.3],pop:[1,1.13],rich:[1.06,1.12],shade:[.50,.74,.98],sun:[1.02,1.10,1.0],heart:.6,/* the gold sun is taken back from the green by day, or it turns to lime and olive */day:[.90,1.10,1.55],dusk:[.80,1.04,1.02],/* blossom (more red than green) keeps its pink: its red and green */petal:[1.06,1.03],petalShade:[.80,.56,.68],blade:[.88,1.1],
  /** leaves a metre (across, down), their tilt, tip to root, one leaf to the next; how much of the crown's one colour the corners take */size:[3.4,3.0],tilt:1.15,root:.36,vary:.30,even:.6},
 /** the dark of the room behind the glass, as a share of the sky in it */room:.17,
 day:{sky:[.10,.36,.66],edge:[.62,.84,.92]},
 dusk:{sky:[.22,.20,.46],edge:[1,.47,.22],bounce:[.18,.09,-.025],rim:[.09,.035,-.06]},
 night:{sky:[.03,.045,.15],edge:[.10,.13,.32]},
} as const;
const hour=(k:'sky'|'edge')=>`(${v3(LOOK.dusk[k])}+hDay*${v3(less(LOOK.day[k],LOOK.dusk[k]))}+hNight*${v3(less(LOOK.night[k],LOOK.dusk[k]))})`;
const CROWN=()=>/* glsl */`
float wLeaf=1.;
if(vWall.y>450.&&uWallGrain>0.){
 vec3 V=vViewPosition*mat3(viewMatrix),g=abs(cross(dFdx(V),dFdy(V)))/* from the camera: small numbers, or their rounding speckles a face that looks half way between two sides; 1.1 breaks the tie of a regular ball */,P=cameraPosition-V-vWall.xyx*vec3(1.,1.,.675)/* the leaves stay on a crown that sways, up and down too (the mark's 500 only shifts the pattern) */;
 vec2 q=(g.y>max(g.x,g.z)*1.3?P.xz:g.x*1.1>g.z?P.zy:P.xy)*vec2(${f3(LOOK.leaf.size[0])},${f3(LOOK.leaf.size[1])});
 float nr=1.-smoothstep(.2,.55,max(fwidth(q.x),fwidth(q.y)));
 if(nr>0.){
  q+=(texture2D(uWallTile,P.xy*.11+P.z*.07).ra-.5)*1.1;
  float r=floor(q.y),o=q.x+.5*mod(r,2.);vec2 f=vec2(fract(o),q.y-r);
  if(f.y<abs(f.x-.5)*1.2){r-=1.;o=q.x+.5*mod(r,2.);f=vec2(fract(o),f.y+1.);}
  vec3 h=fract(fract(sin(dot(vec2(floor(o),r),vec2(12.9898,78.233)))*43758.5453)*vec3(1.,17.3,91.7));
  wLeaf=1.+nr*(${f3(LOOK.leaf.root*2)}*(.52-min(f.y*.667,1.))+${f3(LOOK.leaf.vary)}*(h.x-.5));
  normal=normalize(normal+(viewMatrix*vec4((h-.5)*(nr*${f3(LOOK.leaf.tilt)}),0.)).xyz);
 }
}
`;
/** Sunset warms the ground fill lowest on the wall, and only the direct light on stone trim. The sun's blue
 * separates midday from sunset. Only moonlight has more blue than red. P.y + t stays at the window head,
 * so panes vary between floors without a stripe where the two halves meet. The reflected ray is already
 * unit length. Its projection toward the setting sun (-288, 198 in XZ) picks up more of the warm horizon.
 * Both Standard and the phone's Lambert paint carry indirectDiffuse. Leave lamp emission to the night patch. */
/** The low sun behind leaves and stones, before the leaves' own words (graphics/backLight.ts). A stone's mark: islandWind.ts STONE_UV. */
const BACK=()=>`#if defined( COMIC_LIT ) && !defined( COMIC_SKIP )
if(vWall.y>150.){${leafBack()}}else if(vWall.y<-50.&&vWall.x<-.5){${stoneBack('9.')}}
#endif
`;
const FRAG=()=>/* glsl */`
vec2 wPop=vec2(1.);
#if defined( COMIC_LIT ) && !defined( COMIC_SKIP )
if(vWall.y>150.){
 float v=(vWall.y-300.)*.01,fw=fwidth(v),nr=vWall.y>450.?0.:1.-smoothstep(.22,.6,fw);
 float th=0.;
#if NUM_DIR_LIGHTS > 0
 th=max(-dot(geometryViewDir,directionalLights[0].direction),0.);
#endif
 float hN=smoothstep(.9,1.4,comicSun.b/max(comicSun.r,1e-4)),hD=smoothstep(.8,1.15,comicSun.b)*(1.-hN);
 vec3 lf=mix(mix(${v3(LOOK.leaf.dusk)},vec3(1.),hN),${v3(LOOK.leaf.day)},hD);if(diffuseColor.r>diffuseColor.g)lf.rg=vec2(${f3(LOOK.leaf.petal[0])},${f3(LOOK.leaf.petal[1])});lf*=(wLeaf+nr*(${f3(LOOK.leaf.vein)}*(1.-smoothstep(.05,fw*1.5+.07,abs(v)))+${f3(LOOK.leaf.half)}*clamp(v/(fw+.02),-1.,1.)));
 reflectedLight.directDiffuse=reflectedLight.directDiffuse*lf+diffuseColor.rgb*RECIPROCAL_PI*comicSun*${v3(LOOK.leaf.glow)}*(${f3(LOOK.leaf.through)}*th*th*th*(1.-comicLit)*lf);
 reflectedLight.indirectDiffuse*=lf;
 wPop=mix(vec2(${f3(LOOK.leaf.pop[0])},${f3(LOOK.leaf.rich[0])}),vec2(${f3(LOOK.leaf.pop[1])},${f3(LOOK.leaf.rich[1])}),comicLit);
}else if(vWall.y>-5.){
 float hNight=saturate(3.*(comicSun.b-comicSun.r)),hDay=saturate((comicSun.b-.8)*2.86)/* no blue sun is this strong: never day and night at once */,dusk=1.-hDay-hNight,lit=comicLit;
 bool matte=vWall.y<85.;
 if(matte){reflectedLight.directDiffuse.gb*=1.+hDay*vec2(${f3(LOOK.sunDay[1]-1)},${f3(LOOK.sunDay[2]-1)})+dusk*vec2(${f3(LOOK.sunDusk[0])},${f3(LOOK.sunDusk[1])});reflectedLight.indirectDiffuse*=1.+hDay*${v3(less(LOOK.shadeDay))};}
 if(matte&&vWall.y>55.){reflectedLight.directDiffuse*=1.+dusk*${v3(LOOK.dusk.rim)};reflectedLight.indirectDiffuse.b*=1.-${f3(LOOK.shadeUp)}*hDay*max(dot(geometryNormal,viewMatrix[1].xyz),0.);}
 else if(vWall.y<85.){
  float e=vWall.x,h=vWall.y,sn=1.;vec2 w=vec2(.5);vec3 P=(cameraPosition-vViewPosition*mat3(viewMatrix));
  if(uWallGrain>0.&&vViewPosition.z<70.)w=mix(texture2D(uWallTile,vec2(P.x-P.z,P.y)*vec2(${f3(LOOK.tile[0])},${f3(LOOK.tile[1])})).ra,w,clamp(vViewPosition.z*.04-1.8,0.,1.));
  if(e<-500.){float far=clamp(vViewPosition.z*.0625-2.125,0.,1.);if(e<${f3(-NEAR_SOFT+500)})e=mix(e+${f3(NEAR_SOFT)},9.,far);else{bool fade=e<${f3(-NEAR_SUN+500)};sn=fade?far:0.;e+=fade?${f3(NEAR_SUN)}:${f3(NO_SUN)};}}
  sn*=clamp((e+w.x*.3-1.15)/(fwidth(e)*1.4+.04)+.5,0.,1.);
  float ao=max(1.-e*.25,0.),ft=max(1.-(h+w.x*.5)*${f3(LOOK.footFall)},0.);ao*=ao;
  vec3 wt=(${v3(LOOK.patchA)}+${v3(less(LOOK.patchB,LOOK.patchA))}*saturate(w.y*6.-2.5))*(${f3(1-LOOK.stroke/2)}+w.x*${f3(LOOK.stroke)})*(1.+ft*ft*${v3(less(LOOK.foot))});
  reflectedLight.directDiffuse*=wt*(sn*(1.-${f3(LOOK.ledgeSun)}*ao));
  reflectedLight.indirectDiffuse*=wt*(1.+ao*${v3(less(LOOK.ledge))})*(${v3(LOOK.high)}+max(1.-h*.17,0.)*(${v3(less(LOOK.low,LOOK.high))}+dusk*${v3(LOOK.dusk.bounce)}));
  lit*=sn;
 }else{
  float t=vWall.y-${f3(GLASS_UV-WALL_UV)};vec3 P=cameraPosition-vViewPosition*mat3(viewMatrix),rv=reflect(-geometryViewDir,geometryNormal)*mat3(viewMatrix);
  float x=P.x-P.z,pane=abs(fract(x*.08+(P.y+t)*.21)-.5),sheen=pane*.7+max(rv.z*.19-rv.x*.28,0.);
  vec3 gE=${hour('edge')}*(.62+sheen),gS=${hour('sky')},g=mix(mix(gE,gS,saturate(rv.y*1.6+.8-sheen-vWall.x)),gS*${f3(LOOK.room)},smoothstep(.1,1.,t*.62-rv.y*.7-vWall.x));
  float b=x*.23+P.y*.17+(rv.x+rv.z)*.4;
  g+=gE*((.08+pane*.64)*saturate((.092-abs(fract(b)-.108))/(.028+fwidth(b))));
  g*=clamp(t*3.85+.27675,.45,1.);
  reflectedLight.directDiffuse*=.2;reflectedLight.indirectDiffuse*=.3;wPop=vec2(1.08,1.2);
  reflectedLight.indirectDiffuse+=g*(1.-.88*saturate(dot(totalEmissiveRadiance,vec3(.7))));
 }
 if(matte)wPop=mix(vec2(${f3(LOOK.pop[0])},${f3(LOOK.rich[0])}),vec2(${f3(LOOK.pop[1])},${f3(LOOK.rich[1])}),lit);
}
#endif
`;
/** Coral Cay's garden plants (lib/graphics/farmDecor.ts: four shapes, one material, one instance a leaf or ball): round balls with a light and a deep side and small leaves, blades with a middle vein. No draw and no program more. */
export function gardenPlants(G:Record<'blob'|'stem'|'blade'|'cone',T.BufferGeometry>,m:T.MeshStandardMaterial){const L=LOOK.leaf;
 for(const [k,g] of Object.entries(G)){const p=g.getAttribute('position'),N=g.getAttribute('normal'),u=g.getAttribute('uv'),c=new Float32Array(p.count*3).fill(1);
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),l=Math.hypot(x,y,z)||1;
   if(k==='blob'){N.setXYZ(i,x/l,y/l,z/l);u.setXY(i,0,CROWN_UV);const s=.5-.5*(x*SUN[0]+y*SUN[1]+z*SUN[2])/l;for(let q=0;q<3;q++)c[i*3+q]=(L.shade[q]+(L.sun[q]-L.shade[q])*s*s*(3-2*s))*(.78+.22*(y/l+1)/2);}
   else if(k==='blade'){u.setXY(i,0,LEAF_UV+Math.sign(x)*100);c.fill(.72+.36*(y+.5),i*3,i*3+3);}}
  g.setAttribute('color',new T.BufferAttribute(c,3));}
 m.flatShading=false;m.vertexColors=true;patchWalls(m);}
/** The shared paint (and the window paint) read the marks. Called by patchMachineGlowPaint (machineNightGlow.ts), so the device build, the ready-made island and its snapshot all get it by the same recipe. */
export function patchWalls<M extends T.Material>(m:M,summit?:1):M{
 if(m.userData.walls)return m;m.userData.walls=1;
 const previous=m.onBeforeCompile,previousKey=m.customProgramCacheKey.bind(m);
 m.onBeforeCompile=(s,r)=>{previous.call(m,s,r);const g=own.w?.g;/* `?`: a way in that forgot to hand WALLS over loses the grain, never the island (Dec 26 2026: /play?from=... did) *//* the ground's own noise tile and its switch (lib/graphics/groundTint.ts): no texture of its own */s.uniforms.uWallTile=g?g[0]():{value:null};s.uniforms.uWallGrain=g?g[1]:{value:0};
  // two numbers a corner: how far under a ledge (a crown: how far the wind has moved it), and what it is. The place itself comes from the pixel's own view position: every number a corner sends is written to memory on a phone.
  const wind=s.vertexShader.includes('vec3 islandWind(')?'if(vWall.y>450.){vec3 k=islandWind((modelMatrix*vec4(position,1.)).xyz,uv);vWall=vec2(k.x,500.+k.y);}':'';
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vWall;')
   .replace('#include <begin_vertex>',summit?'#include <begin_vertex>\nvWall=vec2(0.,fract(aTree)>.3?340.:fract(aTree)>.1?500.:-99.);':`#include <begin_vertex>\nvWall=vec2(uv.y>500.?(uv.y>${f3(GLASS_NIGHT_UV-1)}&&uv.y<${f3(GLASS_NIGHT_UV+50)}?0.:9.):uv.y<${f3(CROWN_UV+50)}?0.:uv.x,uv.x>1e5?-99.:uv.y>${f3(WALL_NIGHT_UV-5)}&&uv.y<${f3(WALL_NIGHT_UV+90)}?uv.y-${f3(WALL_NIGHT_UV)}:uv.y>${f3(WALL_OWN_UV-5)}&&uv.y<${f3(WALL_OWN_UV+90)}?uv.y-${f3(WALL_OWN_UV)}:uv.y>${f3(GLASS_NIGHT_UV-1)}&&uv.y<${f3(GLASS_NIGHT_UV+50)}?uv.y-${f3(GLASS_NIGHT_UV-GLASS_UV+WALL_UV)}:uv.y>${f3(WALL_UV-10)}&&uv.y<480.?uv.y-${f3(WALL_UV)}:uv.y<${f3(CROWN_UV+50)}?uv.y+${f3(300-LEAF_UV)}:uv.y<${f3(SWAY_FLAG/2)}?-199.:-99.);${wind}`);
  cutHole(s,'vWall.y<-50.||vWall.y>250.'/* no wall: plain paint, leaves */,'vWall.y<-150.'/* a trunk (plain paint that sways, SWAY_FLAG) is not sawn through */);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWall;uniform sampler2D uWallTile;uniform float uWallGrain;'+(shoreOn()?'\n#define COMIC_SOFT (vWall.y<-50.&&vWall.x<-.5?.16:0.)\n':'')).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+CROWN()).replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+(shoreOn()?BACK():'')+FRAG())
   .replace('#include <tonemapping_fragment>','#include <tonemapping_fragment>\nif(vWall.y>-5.)gl_FragColor.rgb=max(mix(vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722))),gl_FragColor.rgb,wPop.y),0.)*wPop.x;');};
 m.customProgramCacheKey=()=>previousKey()+'|walls-1'+(shoreOn()?'-back1':'');return m;
}

// ---- the kit's walls -------------------------------------------------------------------------------------------------------------
/** What the pen notes while it draws (Fac.B): the frame it draws in (origin, x axis), a box on that wall (x0, x1, y0, y1) and how far it stands out; win: a window's frame round an opening. */
export type Note=readonly [ox:number,oy:number,oz:number,ux:number,uz:number,x0:number,x1:number,y0:number,y1:number,z:number,win?:number];
/** A flat piece of wall between two ledges, in the pen's frame: |x| <= hw, y0..y1 (the ledge's underside), L: the length of that ledge's cast shade, foot: height of y 0 above the ground it stands on. */
type Wall={ox:number;oy:number;oz:number;ux:number;uz:number;hw:number;y0:number;y1:number;L:number;c:string};
const col=new T.Color(),lin=new Map<string,readonly [number,number,number]>();
const rgb=(hex:string)=>{let v=lin.get(hex);if(!v){col.set(hex);v=[col.r,col.g,col.b];lin.set(hex,v);}return v;};
const same=(t:ArrayLike<number>,o:number,c:readonly number[])=>Math.abs(t[o]-c[0])+Math.abs(t[o+1]-c[1])+Math.abs(t[o+2]-c[2])<2e-3;
/** The lengths of cast shade that are painted: a string course, the cornice, a house's eave (a little longer than the sun's angle gives: a painter's line). */
export const CAST={course:.17,cornice:.36,eave:.3} as const;
type Pre={p:number[];n:number[];t:number[];m:number[]};
const pre=():Pre=>({p:[],n:[],t:[],m:[]});
/** A convex patch of wall (the pen's x, y) cut to its wall and laid on it, with the wall's own marks (or its own shade `e`). */
function lay(out:Pre,w:Wall,poly:readonly (readonly [number,number,number?])[],soft:boolean){
 let P=poly.map(q=>[q[0],q[1],q[2]??0]);
 for(const [k,s,lim] of [[0,1,w.hw],[0,-1,w.hw],[1,1,w.y1],[1,-1,-w.y0]] as const){const Q:number[][]=[];for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],da=lim-s*a[k],db=lim-s*b[k];if(da>=0)Q.push(a);if(da*db<0){const u=da/(da-db);Q.push(a.map((v,j)=>v+(b[j]-v)*u));}}P=Q;if(P.length<3)return;}
 let area=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];area+=a[0]*b[1]-b[0]*a[1];}if(Math.abs(area)<4e-4)return;if(area<0)P.reverse();
 const c=rgb(w.c),put=(q:number[])=>{out.p.push(w.ox+q[0]*w.ux,w.oy+q[1],w.oz+q[0]*w.uz);out.n.push(-w.uz,0,w.ux);out.t.push(c[0],c[1],c[2]);out.m.push(soft?q[2]:(w.y1-q[1])/w.L-NO_SUN,WALL_UV+w.oy+q[1]);};
 for(let i=1;i<P.length-1;i++){put(P[0]);put(P[i]);put(P[i+1]);}}
/** The cast shade (sunny walls) or the soft shade under it (walls turned away) of everything the pen noted on these walls. */
function shades(notes:readonly Note[],walls:readonly Wall[]):{near:Pre;far:Pre}{const near=pre(),far=pre();
 for(const [ox,oy,oz,ux,uz,x0,x1,y0,y1,z,win] of notes){const k=-(SUN[0]*-uz+SUN[2]*ux),ym=(y0+y1)/2;
  for(const w of walls){if(Math.abs(w.ox-ox)+Math.abs(w.oz-oz)+Math.abs(w.oy-oy)>2e-3||w.ux!==ux||w.uz!==uz||ym<w.y0-.2||ym>w.y1+.4)continue;const out=z>.5?far:near;
   if(k>.06){const sx=(SUN[0]*ux+SUN[2]*uz)/k*z,sy=SUN[1]/k*z,e=sx>0?x1:x0;
    lay(out,w,[[e,y1],[e+sx,y1+sy],[e+sx,y0+sy],[e,y0]],false);if(!win)lay(out,w,[[x0,y0],[x1,y0],[x1+sx,y0+sy],[x0+sx,y0+sy]],false);}
   else if(!win&&z>.09&&x1-x0>.4){const D=Math.min(1.6,z*2.6),s=Math.min(.35,z*.9);
    lay(out,w,[[x0,y0,0],[x1,y0,0],[x1,y0-D,4],[x0,y0-D,4]],true);if(out===near){lay(out,w,[[x0-s,y0,4],[x0,y0,0],[x0,y0-D,4],[x0-s,y0-D,4]],true);lay(out,w,[[x1,y0,0],[x1+s,y0,4],[x1+s,y0-D,4],[x1,y0-D,4]],true);}}
   break;}}
 return {near,far};}
const ahead=(s:Soup,q:Pre)=>{s.p=q.p.concat(s.p);s.n=q.n.concat(s.n);s.t=q.t.concat(s.t);};
/** The shell's wall in one piece per storey, so every storey knows its own ledge. */
function wallRings(prism:typeof softPrism,w:number,d:number,o:number,cs:Corners,cuts:readonly {y0:number;y1:number;L:number;ledge:number}[]):T.BufferGeometry{const p:number[]=[],n:number[]=[],m:number[]=[],ix:number[]=[];
 for(const c of cuts){const g=prism(w,d,[{o,y:c.y0},{o,y:c.y1}],cs),P=g.getAttribute('position'),N=g.getAttribute('normal'),b=p.length/3;
  for(let i=0;i<P.count;i++){p.push(P.getX(i),P.getY(i),P.getZ(i));n.push(N.getX(i),N.getY(i),N.getZ(i));m.push((c.ledge-P.getY(i))/c.L,WALL_UV+P.getY(i));}for(let i=0;i<g.index!.count;i++)ix.push(b+g.index!.getX(i));g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setIndex(ix);g.userData.wall=new Float32Array(m);return g;}
type Done={near:number[];far:number[];walls:Wall[]};
const sideWalls=(f:Fac,cx:number,cz:number,w:number,d:number,y:number,out:number,y0:number,y1:number,L:number,c:string):Wall[]=>(['front','right','left','back'] as const).map(s=>{f.face(s,cx,cz,w,d,y,out);return {ox:f.ox,oy:f.oy,oz:f.oz,ux:f.ux,uz:f.uz,hw:(s==='front'||s==='back'?w:d)/2+out,y0,y1,L,c};});
/** One building of the kit: its walls cut by storey, its shades laid under everything the pen drew. Before the flicker pass (standOff). */
export function kitShade(f:Fac,b:{prism:typeof softPrism;w:number;d:number;h:number;cs:Corners;rows:readonly FacadeRow[];skin:number;P:FacadePaint;shell:{g:T.BufferGeometry;c:string}[];masses:FacadeBuild['masses']}):Done{
 const {w,d,h,rows,P,skin}=b,H0=rows[0].h,walls:Wall[]=[],cuts:{y0:number;y1:number;L:number;ledge:number}[]=[];let y=0;
 rows.forEach((r,i)=>{const last=i===rows.length-1,y1=last?h:y+r.h,L=last?CAST.cornice:CAST.course,ledge=last?h-.34:y1-.08;if(!i&&!last){/* behind the ground storey's skin: never seen */}else cuts.push({y0:y,y1,L,ledge});
  walls.push(...sideWalls(f,0,0,w,d,0,i?0:skin,y+(i?.1:.0),ledge,L,i||last?P.wall:P.base));y=y1;});
 const S=b.shell;S[1].g.dispose();S[1].g=wallRings(b.prism,w,d,0,b.cs,cuts);if(rows.length>1){S[2].g.dispose();S[2].g=wallRings(b.prism,w,d,skin,b.cs,[{y0:.3,y1:H0,L:CAST.course,ledge:H0-.08}]);}
 for(const m of b.masses)if(m.roof){const top=m.roof.eave-.05-m.y0;walls.push(...sideWalls(f,(m.x0+m.x1)/2,(m.z0+m.z1)/2,m.x1-m.x0,m.z1-m.z0,m.y0,0,0,top-.09,CAST.eave,''));}
 const s=shades(f.B,walls.filter(q=>q.c));ahead(f.fine,s.near);ahead(f.mid,s.far);return {near:s.near.m,far:s.far.m,walls};}
/** Pale and nearly grey = stone, trim, frames, white cloth (linear colour). */
function trims(t:ArrayLike<number>,m:Float32Array){for(let i=0;i<t.length;i+=3)if(Math.min(t[i],t[i+1],t[i+2])>.42)m[i/3*2+1]=PAINT_UV;return m;}
/** A landmark's dress (comicFacadesDress.ts comicWalls): the shade under its windows and bands, on the wall its own builder made. */
export function dressShade(f:Fac,label:string,o:{w:number;d:number;h:number},out:number):Done{const c=DRESS_WALL[label],walls=c?sideWalls(f,0,0,o.w,o.d,0,out,0,o.h,CAST.cornice,tone(c)):[],s=shades(f.B,walls);ahead(f.fine,s.near);ahead(f.mid,s.far);return {near:s.near.m,far:s.far.m,walls};}
/** Marks of one finished layer: the shades first (as laid), then every pane of glass. night: the panes that light only at night (their glow weight stays in uv.x). */
/** About every third pane mirrors the sky of the hour instead of showing the dark room behind it: more of them on the side of the sunset. 0 = none; else how much, .85 to 1.1 (shader: vWall.x of a pane). */
export function mirrorOf(x:number,y:number,z:number,nx:number,nz:number){const q=(n:number)=>Math.round(n*4);let i=Math.imul(q(x)*73856093^q(y)*19349663^q(z)*83492791,2654435761);i=Math.imul(i^i>>>15,1540483477);const h=((i^i>>>13)>>>0)/4294967296,share=.34+.2*(-nx*.82+nz*.57);return h<share?.85+.25*h/share:0;}
/** The foot of a mirroring pane shows the horizon, its head the sky above it. */
const mirrorAt=(m:number,below:number,height:number)=>m*(.45+.55*Math.min(1,below/Math.max(.3,height)));
type Pane=readonly [x:number,z:number,head:number,foot:number,mirror:number];
function markKit(k:{geometry:T.BufferGeometry;tint:Float32Array}|null,head:readonly number[],night=0,own:readonly (readonly number[])[]=[],panes:Pane[]=[],salt=0/* two houses with the same window grid mirror in different panes */){if(!k)return;const PN=k.geometry.getAttribute('normal').array;const p=k.geometry.getAttribute('position').array,t=k.tint,nt=t.length/9,m=new Float32Array(nt*6);if(!night)trims(t,m);
 if(own.length){const n=k.geometry.getAttribute('normal').array;for(let v=0;v<nt*3;v++)if(own.some(c=>same(t,v*3,c))){const up=Math.abs(n[v*3+1])<.5;m[v*2]=9;m[v*2+1]=up?WALL_UV+Math.max(0,p[v*3+1]):PAINT_UV;}}m.set(head);
 const lo=rgb(GLASS_PAINT.low),sky=rgb(GLASS_PAINT.sky),dk=rgb(GLASS_PAINT.dark),st=rgb(GLASS_PAINT.streak),Y=(v:number)=>p[v*3+1],quad=(i:number)=>i+1<nt&&p[i*9]===p[i*9+9]&&Y(i*3)===Y(i*3+3)&&p[i*9+2]===p[i*9+11]&&p[i*9+6]===p[i*9+12]&&Y(i*3+2)===Y(i*3+4);
 const set=(i:number,n:number,top:number,streak=false)=>{let M=0,foot=1e9;const a=i*9;if(!night)if(streak){let best=.8;for(const q of panes){const d=Math.abs(p[a]-q[0])+Math.abs(p[a+2]-q[1])+Math.abs(top-q[2]);if(d<best){best=d;M=q[4];foot=q[3];}}}
  else{for(let v=i*3;v<(i+n)*3;v++)foot=Math.min(foot,Y(v));M=mirrorOf(p[a]+salt,top,p[a+2],PN[a],PN[a+2]);panes.push([p[a],p[a+2],top,foot,M]);}
  for(let v=i*3;v<(i+n)*3;v++){m[v*2]=night||M&&mirrorAt(M,top-Y(v),top-foot);m[v*2+1]=(night?GLASS_NIGHT_UV:GLASS_UV)+top-Y(v);}};
 for(let i=head.length/6;i<nt;){const o=i*9,a=same(t,o,lo),b=!a&&same(t,o,sky);
  if(a||b||same(t,o,dk)){if(quad(i)){const y1=Math.max(Y(i*3),Y(i*3+1),Y(i*3+2)),j=i+2;
     if(a&&j<nt&&same(t,j*9,sky)&&quad(j)&&Math.abs(Y(j*3)-y1)<2e-3&&Math.abs(p[j*9]-p[o])<.03){const head=Math.max(Y(j*3),Y(j*3+2)),k2=j+2,r=k2<nt&&same(t,k2*9,sky)&&!quad(k2)&&Math.abs(Y(k2*3)-head)<2e-3?Math.hypot(p[k2*9+3]-p[k2*9],Y(k2*3+1)-Y(k2*3),p[k2*9+5]-p[k2*9+2]):0;
      let n=4;if(r)while(i+n<nt&&same(t,(i+n)*9,sky)&&!quad(i+n)&&Math.abs(Y((i+n)*3)-head)<2e-3)n++;set(i,n,head+r);i+=n;continue;}
     set(i,2,y1);i+=2;continue;}
    set(i,1,Y(i*3)+Math.hypot(p[o+3]-p[o],Y(i*3+1)-Y(i*3),p[o+5]-p[o+2]));i++;continue;}
  if(same(t,o,st)&&quad(i)){const lowY=Math.min(Y(i*3),Y(i*3+2)),hi=Math.max(Y(i*3),Y(i*3+2)),h=(hi-lowY)/.82;set(i,2,hi+h*.1,true);i+=2;continue;}
  i++;}
 k.geometry.userData.wall=m;}
/** After the layers are made: their marks. */
export function kitMarks(b:Pick<FacadeBuild,'mid'|'fine'|'pane'|'paneN'>&{masses?:FacadeBuild['masses'];shell?:FacadeBuild['shell'];paint?:FacadePaint},s:Done,nightWeight:number){
 for(const q of b.shell??[])if(!q.g.userData.wall){const P=q.g.getAttribute('position'),m=new Float32Array(P.count*2);/* plinth, string courses, cornice, deck: stone in the same light */for(let i=0;i<P.count;i++){m[i*2]=9;m[i*2+1]=WALL_UV+P.getY(i);}q.g.userData.wall=m;}
 const own=b.paint?[rgb(b.paint.wall),rgb(b.paint.base)]:[];const panes:Pane[]=[]/* the glints lie on them: the same mirror */,salt=b.paint?[...b.paint.wall+b.paint.accent].reduce((n,c)=>(n*31+c.charCodeAt(0))%997,7):0;markKit(b.mid,s.far,0,own,panes,salt);markKit(b.pane,[],0,[],panes,salt);markKit(b.fine,s.near.map((v,i)=>i%2?v:v<-500?v-NEAR_SUN+NO_SUN:v-NEAR_SOFT),0,own,panes);markKit(b.paneN,[],nightWeight);
 for(const q of b.masses??[]){if(!q.roof){q.kit.geometry.userData.wall=trims(q.kit.tint,new Float32Array(q.kit.tint.length/3*2));continue;}const p=q.kit.geometry.getAttribute('position').array,n=q.kit.geometry.getAttribute('normal').array,t=q.kit.tint,m=trims(t,new Float32Array(t.length/3*2)),ledge=q.roof.eave-.05-q.y0-.09;
  // the walls of an extra storey: the first paint it is drawn with, upright
  const c=[t[0],t[1],t[2]];for(let i=0;i<t.length;i+=9){const over=Math.max(p[i+1],p[i+4],p[i+7])>ledge+.2;/* a gable end stands over its ledge: no shade from it */for(let v=i;v<i+9;v+=3)if(Math.abs(n[v+1])<.2&&same(t,v,c)){m[v/3*2]=over?6:(ledge-p[v+1])/CAST.eave;m[v/3*2+1]=WALL_UV+p[v+1];}}q.kit.geometry.userData.wall=m;}}

// ---- in the town's batches -------------------------------------------------------------------------------------------------------
/** Buildings with a builder of their own (world.ts building(), the stations, the garage, the lighthouse, the huts). A record of world.buildings is found by its name; the rest stand here: centre, half sizes and, where one wall is made of
 *  several stacked pieces, the height of its foot and of the ledge over it. L: the length of the cast shade under the eave. */
type Place={id:string;x:number;z:number;w:number;d:number;y0?:number;y1?:number;L?:number};
export const PLACES:readonly Place[]=[
 {id:'garage',x:11,z:20,w:24,d:33},{id:'lighthouse',x:343,z:68,w:3.2,d:3.2,y0:.9,y1:11.4,L:.4/* the sun reaches the wall under the gallery */},{id:'knock-stair',x:55,z:178,w:14,d:4},{id:'cafe-stair',x:211,z:150,w:4,d:12},{id:'school-ramps',x:135,z:10,w:52,d:12},
 {id:'station-north',x:15,z:-199,w:17,d:9,L:.7},{id:'station-west',x:-397,z:-53,w:8,d:17,L:.7},{id:'station-south',x:161,z:216,w:17,d:9,L:.7},{id:'station-summit',x:505,z:195,w:14,d:14,L:.7},{id:'station-cay',x:588,z:-80,w:16,d:10,L:.7},
];
/** Paints of those builders that stood in the paths' own tan: the tone they wear with the walls' light on, by building. */
export const RETONE:Record<string,Record<string,string>>={
 '*':{'eddfbb':'#f6eee2','d2bc94':'#e9dcd0'},garage:{'d6b58a':'#ece2d8'},hut:{'d6b58a':'#ecd6bb','e2c69a':'#f0dcc0'},'ROOFTOP KNOCKOUT':{'d6b58a':'sand'},'HALF-TIME CAFÉ':{'d6b58a':'clay'}};
/** The Summit's huts are baked into the hill's own prop pieces (summitIsleWorld.ts): their walls take the light paint, no marks. */
export const SUMMIT_HUT:Record<string,string>={'#e7cfa4':'#f4e2cb','#d6b58a':'#ecd2b6','#e2c69a':'#f1dcc2','#cdb48c':'#e9d6bd'};
/** Paints that are panes in those builders. */
const PANES=new Set(['365b56','3d625c','274c48','284e50','3e5f73','759f98','3f6670','335660','5f8794','87b1ad']);
const tone=(v:string)=>TONES[v]??v;
/** The wall paint a landmark's painted shades must match (its own box, retoned). */
export const DRESS_WALL:Record<string,string>={'KONBINI':'#eee9d8','CORAL CAY KONBINI':'#f1ecdd','KIT SHOP':'#f4f2ed','HISTORY MUSEUM':'#f2efe8','HISTORY MUSEUM WEST WING':'#f2efe8','ROOFTOP KNOCKOUT':'sand','HALF-TIME CAFÉ':'clay','HALF-TIME CAFÉ NORTH WING':'clay'};
/** The thatched huts' round walls (thatchHut.ts), Coral Cay and the Summit. */
const HUT_PAINT=new Set(['d6b58a','e2c69a']),hexOf=(o:T.Mesh)=>paintName((o.material as T.MeshStandardMaterial).color.getHexString());
const place=(x:number,z:number)=>PLACES.find(p=>Math.abs(x-p.x)<=p.w&&Math.abs(z-p.z)<=p.d);
/** The marks of a piece nobody marked: tall pale walls, panes by their paint, pale trims. P, N: world positions and normals; t: the piece's own colours by corner (its paint times its tint). */
/** I: the shape's own index. The chunk's writer marks a piece before it joins the index, so `geom` has none there (tests/mem-direct-merge.cjs). */
function classify(geom:T.BufferGeometry,I:T.BufferAttribute|null,hex:string,t:Float32Array,at:Place|undefined):Float32Array|null{const P=geom.getAttribute('position'),N=geom.getAttribute('normal');if(!N)return null;
 const b=geom.boundingBox!,H=b.max.y-b.min.y,wide=Math.max(b.max.x-b.min.x,b.max.z-b.min.z),m=new Float32Array(P.count*2),L=at?.L??.34,pane=PANES.has(hex),y0=at?.y0??b.min.y,y1=at?.y1??b.max.y;let any=false;
 const set=(i:number,u:number,v:number)=>{m[i*2]=u;m[i*2+1]=v;any=true;};
 const one=t.length<3||(()=>{for(let i=3;i<t.length;i++)if(Math.abs(t[i]-t[i%3])>1e-4)return false;return true;})();
 if(one){const low=Math.min(t[0],t[1],t[2]),pale=low>.3,broad=()=>{const n=I?I.count:P.count,v=(k:number)=>I?I.getX(k):k;for(let k=0;k+2<n;k+=3){const a=v(k),b=v(k+1),c=v(k+2),y=[P.getY(a),P.getY(b),P.getY(c)];if(Math.abs(N.getY(a))<.5&&Math.max(...y)-Math.min(...y)>.6&&Math.hypot(P.getX(a)-P.getX(b),P.getZ(a)-P.getZ(b))+Math.hypot(P.getX(c)-P.getX(b),P.getZ(c)-P.getZ(b))>.2)return true;}return false;},wall=low>.24&&H>=1.9&&wide>=1.6&&broad()/* a ladder, a rail or a goal frame (up to .1 m) is no wall */;
  for(let i=0;i<P.count;i++){const up=Math.abs(N.getY(i))<.5,y=P.getY(i);if(pane){if(up){const M=mirrorOf(b.min.x,b.max.y,b.min.z,N.getX(i),N.getZ(i));set(i,M&&mirrorAt(M,b.max.y-y,H),GLASS_UV+Math.min(9,b.max.y-y));}}else if(wall&&up)set(i,y>y1+.02?9:(y1-y)/L,WALL_UV+Math.max(0,y-y0));else if(pale)set(i,0,PAINT_UV);}
  return any?m:null;}
 // a whole house in one piece (the stations, the dressing kits): by triangle
 const n=(I?I.count:P.count)/3,v=(k:number)=>I?I.getX(k):k,box=!!I&&P.count===24&&wide>=1.6;/* one tinted box, such as a column of a flight of stairs (2.6 x 9 x .5 m): its narrow sides are wall too */
 for(let k=0;k<n;k++){const a=v(k*3),q=v(k*3+1),c=v(k*3+2),mn=Math.min(t[a*3],t[a*3+1],t[a*3+2]);if(mn<.3)continue;const lo=Math.min(P.getY(a),P.getY(q),P.getY(c)),hi=Math.max(P.getY(a),P.getY(q),P.getY(c));
  const face=Math.hypot(P.getX(a)-P.getX(q),P.getZ(a)-P.getZ(q))+Math.hypot(P.getX(c)-P.getX(q),P.getZ(c)-P.getZ(q))>1.6,big=Math.abs(N.getY(a))<.3&&hi-lo>1.4&&(face||box);
  for(const i of [a,q,c])if(big)set(i,face?(hi-P.getY(i))/L:9,WALL_UV+P.getY(i)-b.min.y);else if(!m[i*2+1])set(i,0,PAINT_UV);}
 return any?m:null;}
/** THE STADIUM'S OUTSIDE (lib/town/stadium2/mount.ts, after its meshes are joined): the faces that look away from the pitch, by their paint: concrete = wall, glass = glass. Its corner colours keep their baked light (a ramp by height,
 *  the crown's measured green is no wall paint and stays); a face with a night mark keeps the mark's weight (uv.x) and says "wall" / "glass" in the warm glow's own range. y0: the plaza. */
export const BOWL={wall:'#d9d0bc',base:'#a2977f',trim:'#f1ebdd',glass:'#2f5d62',glassLight:'#9ccdd0',steel:'#dcd8cc',slab:'#d9d1bf',cream:'#f4efe2'} as const;
const BOWL_TO:Partial<Record<keyof typeof BOWL,string>>={wall:'#eee4d6',slab:'#eee4d6',base:'#c9baa9',trim:'#f8f4ec',cream:'#f8f4ec',steel:'#ece7de'};
let bowlDirs:{k:keyof typeof BOWL;d:number[];m:readonly number[]|null}[]|null=null;
/** more: further paints that stand in the walls' light (stadium2/face.ts, only with ?shore=1). */
export function* bowlOutside(g:T.BufferGeometry,y0:number,outside:(x:number,z:number,nx:number,nz:number,deep:number)=>boolean,more?:Readonly<Record<string,string>>):Generator<void,number>{
 const own0=bowlDirs??=(Object.keys(BOWL) as (keyof typeof BOWL)[]).map(k=>{const c=rgb(BOWL[k]),l=Math.hypot(...c),to=BOWL_TO[k],q=to?rgb(to):null;return {k,d:c.map(v=>v/l),m:q?q.map((v,i)=>v/c[i]):null};});
 const D=more?[...own0,...Object.values(more).map(h=>{const c=rgb(h),l=Math.hypot(...c);return {k:'wall' as const,d:c.map(v=>v/l),m:null};})]:own0;
 const P=g.getAttribute('position').array,N=g.getAttribute('normal').array,C=g.getAttribute('color').array as Float32Array,U=g.getAttribute('uv').array as Float32Array;let n=0;
 for(let t=0;t<P.length;t+=9){if(!(t%4500))yield;if(Math.abs(N[t+1])>.5)continue;const w=U[t/3*2+1],own=w>500&&w<1500;if(w<-1||w>2001)continue;
  if(!outside((P[t]+P[t+3]+P[t+6])/3,(P[t+2]+P[t+5]+P[t+8])/3,N[t],N[t+2],own?2:.2))continue;/* own: the back wall of an open bay, two metres in, lit with the ring at night */
  const l=Math.hypot(C[t],C[t+1],C[t+2])||1,q=D.find(q=>Math.abs(q.d[0]-C[t]/l)+Math.abs(q.d[1]-C[t+1]/l)+Math.abs(q.d[2]-C[t+2]/l)<.02);if(!q)continue;
  const glass=q.k==='glass'||q.k==='glassLight';if(glass&&own)continue;const top=glass?Math.max(P[t+1],P[t+4],P[t+7]):0;n++;
  for(let v=t/3;v<t/3+3;v++){const y=P[v*3+1],f=U[v*2+1],lit=f>1500;U[v*2+1]=glass?(lit?GLASS_NIGHT_UV:GLASS_UV)+Math.min(9,top-y):(lit?WALL_NIGHT_UV:f>500?WALL_OWN_UV:WALL_UV)+Math.max(0,y-y0);if(f<500)U[v*2]=glass?0:9;if(q.m)for(let k=0;k<3;k++)C[v*3+k]*=q.m[k];}}
 return n;}
// ---- the leaves --------------------------------------------------------------------------------------------------------------------
/** The shapes that are leaves (broadleafTrees.ts FOLIAGE_TYPE, world.ts PALM_FROND_TYPE). */
export const LEAF_SHAPES:ReadonlySet<string>=new Set(['BroadleafIcosahedronClumps','PalmFrondPlane']);
/** The paints of small clipped shrubs and blossom made of one ball (20 faces). */
const SHRUBS:ReadonlySet<string>=new Set(['739568','477c6a','5b8c5c','5b895e','8baa69','7a9e67','4c7550','4f7f55','6f9a62','547b50','3f7a4f','5f9a5a','f08fb4','f07aa0','e4505a','c2458f']);
/** Leaves painted as ONE round thing: the sunny side warm and light, the far side deep and cool, the heart dark. C: linear corner colours, N: corner normals, three corners a face (no index).
 *  hub (a palm's frond, by itself): the crown's middle; every leaflet darker at its foot than at its tip, its vein marked. Otherwise a crown of clusters: every cluster gets round normals and the dark where it meets its neighbour. */
export function paintLeaves(P:Float32Array,C:Float32Array,N:Float32Array|null,U:Float32Array|null,hub?:readonly [number,number,number],pull=true){
 const n=P.length/3,L=LOOK.leaf,box=(a:number,b:number)=>{const m=[1e9,1e9,1e9,-1e9,-1e9,-1e9];for(let i=a;i<b;i++)for(let q=0;q<3;q++){const v=P[i*3+q];if(v<m[q])m[q]=v;if(v>m[q+3])m[q+3]=v;}return m;},m=box(0,n),half=(q:number)=>Math.max(.05,(m[q+3]-m[q])/2);
 const cx=hub?hub[0]:(m[0]+m[3])/2,cy=hub?hub[2]-.4:m[1]+(m[4]-m[1])*.42,cz=hub?hub[1]:(m[2]+m[5])/2,hx=hub?2.6:half(0),hy=hub?2:Math.max(.05,m[4]-cy),hz=hub?2.6:half(2);
 // the clusters: the builders (comicTrees.ts) draw four faces a step and begin each with the cluster's own top corner
 const G:number[][]=[];if(!hub){let a=0;for(let i=12;i<=n;i+=12)if(i>=n||Math.abs(P[i*3]-P[a*3])+Math.abs(P[i*3+1]-P[a*3+1])+Math.abs(P[i*3+2]-P[a*3+2])>1e-3){const b=box(a,i);G.push([a,i,(b[0]+b[3])/2,b[1]+(b[4]-b[1])*.4,(b[2]+b[5])/2,Math.max(.05,(b[3]-b[0]+b[5]-b[2])/4),Math.max(.05,(b[4]-b[1])*.6)]);a=i;}
  if(G.length>n/36){/* closed masses (comicSummit.ts dome): every mass is one connected run */G.length=0;let a=0;const close=(i:number)=>{const b=box(a,i);G.push([a,i,(b[0]+b[3])/2,b[1]+(b[4]-b[1])*.4,(b[2]+b[5])/2,Math.max(.05,(b[3]-b[0]+b[5]-b[2])/4),Math.max(.05,(b[4]-b[1])*.6)]);a=i;};
   for(let t=3;t<n;t+=3){let hit=false;for(let i=t;i<t+3&&!hit;i++)for(let j=t-1;j>=a&&!hit;j--)hit=Math.abs(P[i*3]-P[j*3])+Math.abs(P[i*3+1]-P[j*3+1])+Math.abs(P[i*3+2]-P[j*3+2])<1e-4;if(!hit)close(t);}close(n);}
  if(!G.length||G.length>n/36)G.splice(0,1e6,[0,n,cx,cy,cz,Math.max(hx,hz),hy]);}
 // Corners that share a place must come out equal (normal, tone, mark): the island's packs store equal corners once, so a round crown is a smaller download than a faceted one. Hence the cluster's own
 // mean instead of a tint per face; a face of another paint (a flower) keeps it.
 const M=G.map(g=>{const c=[0,0,0];for(let i=g[0];i<g[1];i++)for(let q=0;q<3;q++)c[q]+=C[i*3+q]/(g[1]-g[0]);return c;}),step=(v:number,k:number)=>Math.round(v*k)/k;
 // the crown's one colour: its blossom and its green each by themselves, or pink and green make grey
 const one=[[0,0,0,0],[0,0,0,0]],pink=(c:number[])=>one[c[0]>c[1]?1:0];M.forEach((c,i)=>{const o=pink(c),w=G[i][1]-G[i][0];o[3]+=w;for(let q=0;q<3;q++)o[q]+=c[q]*w;});
 let g=0;for(let t=0;t+2<n;t+=3){while(g+1<G.length&&t>=G[g][1])g++;const K=G[g],B=M[g];
  for(let j=0;j<3;j++){const i=t+j,x=P[i*3],y=P[i*3+1],z=P[i*3+2],dx=(x-cx)/hx,dy=(y-cy)/hy,dz=(z-cz)/hz,r=Math.hypot(dx,dy,dz)||1;let nx=dx/r,ny=dy/r,nz=dz/r,f=1;
   if(K){const ex=(x-K[2])/K[5],ey=(y-K[3])/K[6],ez=(z-K[4])/K[5],e=Math.hypot(ex,ey,ez)||1;const w=hx>4.5||hz>4.5?0:.45;nx=nx*w+ex/e*(1-w);ny=ny*w+ey/e*(1-w);nz=nz*w+ez/e*(1-w);const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    for(const O of G)if(O!==K){const d=Math.hypot((x-O[2])/O[5],(y-O[3])/O[6],(z-O[4])/O[5]);if(d<1)f*=.66+.34*d*d;}
    if(N){let a=0;for(let q=0;q<3;q++){const w=q?q>1?nz:ny:nx;N[i*3+q]=w;a+=w*w;}a=Math.sqrt(a)||1;for(let q=0;q<3;q++)N[i*3+q]/=a;}
    if(e>1&&pull){const q=(1+(e-1)*.15)/e;P[i*3]=K[2]+(x-K[2])*q;P[i*3+1]=K[3]+(y-K[3])*q;P[i*3+2]=K[4]+(z-K[4])*q;}
   }
   const s=.5-.5*(nx*SUN[0]+ny*SUN[1]+nz*SUN[2]),e=step(s*s*(3-2*s),16),h=Math.min(1,Math.max(0,(r-.2)/.7));f=step(f*(L.heart+(1-L.heart)*h*h*(3-2*h)),24);
    const own=K&&C[i*3]>C[i*3+1]!==B[0]>B[1],mean=K?pink(B):null;
   for(let q=0;q<3;q++){const b=own||!K?C[i*3+q]:B[q],c=mean&&!own?b+(mean[q]/mean[3]-b)*L.even:b,d=(K&&B[0]>B[1]!==own?L.petalShade:L.shade)[q];C[i*3+q]=c*f*(d+(L.sun[q]-d)*e);}
   if(U){U[i*2]=0;U[i*2+1]=K?CROWN_UV:LEAF_UV+100*U[i*2+1];}}}
}
/** Summit Isle merges its own props (summitIsleWorld.ts bakeShaded): a crown or a palm's frond is painted before it goes in; what is added to its tree number marks its leaves for the shader (.25 a crown, .4 a frond, without its veins; the sway compares tree numbers to the half). */
export function summitLeaves(g:T.BufferGeometry,shade:Float32Array):number{const p=g.getAttribute('position'),frond=g.type==='PalmFrondPlane';if(g.index||!LEAF_SHAPES.has(g.type))return 0;
 paintLeaves(p.array as Float32Array,shade,g.getAttribute('normal').array as Float32Array,null,frond?[0,0,0]:undefined,false);return frond?.4:.25;}
/** Trees and shrubs inside a kit (comicPlants.ts shadeTree, leafMound: one geometry with its tints): their faces are found by the leaf paints, whatever their brightness. */
const hue=(r:number,g:number,b:number)=>Math.round(r/g*40)*1000+Math.round(b/g*40),HUES=new Set<number>();
function kitLeaves(P:Float32Array,C:Float32Array,N:Float32Array,U:Float32Array,tint:Float32Array){
 if(!HUES.size)for(const c of ['#9ccf6a','#6fae5e','#4f8a5c','#a6d26e','#74b062','#8fc866','#5fa25a','#44795a','#93c97a','#68a868','#48856a']){const q=rgb(c);for(const d of [-.012,0,.012])for(const e of [-.012,0,.012])HUES.add(hue(q[0]+d*q[1],q[1],q[2]+e*q[1]));}
 const I:number[]=[];for(let i=0;i+2<tint.length/3;i+=3)if(tint[i*3+1]>.1&&HUES.has(hue(tint[i*3],tint[i*3+1],tint[i*3+2])))I.push(i,i+1,i+2);if(I.length<36)return;
 const cut=(A:Float32Array,w:number)=>{const o=new Float32Array(I.length*w);I.forEach((i,k)=>{for(let q=0;q<w;q++)o[k*w+q]=A[i*w+q];});return o;},p=cut(P,3),c=cut(C,3),n=cut(N,3),u=cut(U,2);
 paintLeaves(p,c,n,u,undefined,false);I.forEach((i,k)=>{for(let q=0;q<3;q++){C[i*3+q]=c[k*3+q];N[i*3+q]=n[k*3+q];}U[i*2]=u[k*2];U[i*2+1]=u[k*2+1];});}
/**
 * Boughs for the wind (islandWind.ts): a piece's `userData.boughs` = [hub x, y, z, azimuth, corners] in the piece's own frame, one entry for every run of corners in a row that moves as one (a palm's frond, a tree's leaf mass).
 * The run turns about its hub, up and down along its azimuth, in its own time. In the uv slot: x = the hub in quarter metres inside a box of 16 m (8 m high), + .5; y = the leaf mark + (1 to 31)/32, the azimuth.
 * markSway adds how far the hub leans. A corner may be at most 8 m beside its hub and 4 m above or below it. Same numbers on every corner of a run, so the packs store them in next to nothing.
 */
export function windBoughs(g:T.BufferGeometry,e:ArrayLike<number>,B:readonly Bough[]){const u=g.getAttribute('uv'),mod=(v:number,k:number)=>((Math.round(v*4)%k)+k)%k;let i=0;
 for(const [x,y,z,a,n] of B){const at=(q:number)=>e[q]*x+e[q+4]*y+e[q+8]*z+e[q+12],c=Math.cos(a),s=Math.sin(a),X=e[0]*c+e[8]*s,Z=e[2]*c+e[10]*s,l=Math.abs(X)+Math.abs(Z)||1,q=Z>=0?1-X/l:3+X/l,hub=mod(at(0),64)+64*mod(at(2),64)+4096*mod(at(1),32)+.5,way=(1+Math.round(q*7.75)%31)/32;
  for(const end=i+n;i<end;i++)u.setXY(i,hub,Math.min(Math.floor(u.getY(i)),SWAY_FLAG)+way);}}
/** The last step of a painted piece (world.ts finishPiece): its marks go into the uv slot, and the old foot-to-4-m ramp in its corner colours comes out again (the shader's foot is the wall's foot now). */
export function finishWall(geom:T.BufferGeometry,colors:Float32Array,object:T.Mesh,home?:string){marks(geom,colors,object,home);const b=object.userData.boughs as Bough[]|undefined;if(b)windBoughs(geom,object.matrixWorld.elements,b);}
function marks(geom:T.BufferGeometry,colors:Float32Array,object:T.Mesh,home?:string){const v=(a:T.BufferAttribute|T.InterleavedBufferAttribute)=>{const f=a.array as Float32Array;return f.length===a.count*3?f:f.subarray(0,a.count*3);};
 if(LEAF_SHAPES.has(object.geometry.type)||object.geometry.type==='IcosahedronGeometry'&&SHRUBS.has(hexOf(object))&&(geom.computeBoundingBox(),geom.boundingBox!.max.x-geom.boundingBox!.min.x>.6)/* a bush, not a fruit */){const p=geom.getAttribute('position'),u=geom.getAttribute('uv'),e=object.matrixWorld.elements;if(!object.geometry.index&&p.count%3===0){paintLeaves(v(p),colors,v(geom.getAttribute('normal')),u.array as Float32Array,object.geometry.type==='PalmFrondPlane'?[e[12],e[14],e[13]]:undefined);}return;}
 const tn=object.userData.vertexTint as Float32Array|undefined;if(tn&&!home&&!object.geometry.index&&tn.length>=108&&!object.userData.machineGlow)kitLeaves(v(geom.getAttribute('position')),colors,v(geom.getAttribute('normal')),geom.getAttribute('uv').array as Float32Array,tn);
 let W=object.geometry.userData.wall as Float32Array|null|undefined;
 const uv=geom.getAttribute('uv'),P=geom.getAttribute('position');geom.computeBoundingBox();const b=geom.boundingBox!,gy=b.min.y;
 if(!W){const cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2,H=b.max.y-gy,hut=!home&&HUT_PAINT.has(hexOf(object))&&H>2.4&&H<3.4&&b.max.x-b.min.x>4&&b.max.x-b.min.x<6?{id:'hut',x:0,z:0,w:0,d:0,L:1.1}:undefined,at=home?undefined:place(cx,cz)??hut,
  // The high stadium terrace has ground panels in the same sand colour as plaster.
  id=home??at?.id??(hexOf(object) in RETONE['*']&&(H>=1.6||gy>1.8&&!(H<.15&&object.userData.paintNoShadow&&object.geometry.type==='PlaneGeometry'))?'*':undefined);if(!id||object.userData.clothAt||object.userData.cloth||object.userData.swayRock||uv.getY(0)<-500)return;
  const c=(object.material as T.MeshStandardMaterial).color,hex=hexOf(object),to=RETONE[id]?.[hex]??RETONE['*'][hex],tint=object.userData.vertexTint as Float32Array|undefined,t=new Float32Array(P.count*3),q=to?rgb(tone(to)):[c.r,c.g,c.b];
  if(to)for(let i=0;i<colors.length;i+=3){colors[i]*=q[0]/c.r;colors[i+1]*=q[1]/c.g;colors[i+2]*=q[2]/c.b;}
  for(let i=0;i<t.length;i++)t[i]=q[i%3]*(tint&&tint.length===t.length?tint[i]:1);W=classify(geom,object.geometry.index,hex,t,at);if(!W)return;}
 for(let i=0;i<uv.count;i++){const y=W[i*2+1],o=uv.getY(i);if(!y)continue;
  if(o>500&&y<500){/* it glows at night: both in one mark (a pale board that glows in its own colour is a sign's board: it stays the colour of the sign's plate) */const glass=y>=GLASS_UV-1,k=o>2500||o<1500&&(glass||y===PAINT_UV)?0:o>1500?glass?GLASS_NIGHT_UV-GLASS_UV:WALL_NIGHT_UV-WALL_UV:WALL_OWN_UV-WALL_UV;if(!k)continue;uv.setY(i,y+k);}else uv.setXY(i,W[i*2],y);
  if(y===PAINT_UV){const w=colors[i*3+2]/colors[i*3];if(w>.86&&w<.93)colors[i*3+2]*=.88;}/* white cloth and frames (K.white): their shade by day was lavender. Here and not in the kit: its paints are the houses' own rule (tests/comic-facades.cjs); and not on a sign's board (above), which has the colour of its plate */
  if(y>=WALL_UV-5&&y<PAINT_UV-5){const u=Math.min(1,(P.getY(i)-gy)*.25),f=.68+.32*u*u*(3-2*u);for(let k=0;k<3;k++)colors[i*3+k]/=f;}}}
