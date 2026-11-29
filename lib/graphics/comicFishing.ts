import * as T from 'three';
import {comicOn,urlSearch} from './comicLook';
import {comicFx,fxKeepAlpha,FX_INK} from './comicFx';
/**
 * Comic look in the FISHING VIEW (Nov 29 2026, coverage audit batch I #17). Under `?look=comic` ONLY (`&fishing=0` shows the
 * shipped fishing view inside the comic island, for before / after); with the look off every function here returns null / the
 * shipped value and nothing changes (tests/comic-inert.cjs, tests/comic-fishing.cjs).
 *
 * What it changes (the WATER is not touched: no water shader, tone map, palette or grading change, owner's hard rule):
 * - the catch (held up, reeled, swimming to the float): smooth painted tones from the look's bands (fishModels.ts smooth normals),
 *   a crisp waving countershading line (darker back, pale belly), less self-lift (`COMIC_FISH_*` chunks for fishingVisuals' material);
 * - the rod, reel, line and float: flat paint (no metal shine), an ink line instead of the cream one (it still turns red under strain);
 * - the water signs and splashes in the overlay's ONE draw (fishingOverlay.ts): the same marks DRAWN as comicFx draws (hard edges,
 *   an ink line inside the shape, white cores, cut instead of fade, motion held on twos); same instance pool, same draw;
 * - the ambient fish (fishSchools.ts): smooth band tones and a countershading line in their own Lambert program;
 * - the stalls (fishingKiosk.ts) and the Deep Sea Boats (deepSeaBoat.ts): repainted vertex colours (`comicKioskColor`,
 *   `COMIC_BOAT_LOOK`), still one merged mesh each;
 * - the deep-sea water column (deepSeaScene.ts): flat drawn light shafts and jellies, normal blending instead of additive.
 * Cost: no new draw, material slot, texture or light; triangles unchanged; per frame nothing new on the CPU.
 */
export const comicFishing=():boolean=>{if(!comicOn())return false;if(flag===null){try{flag=new URLSearchParams(urlSearch()).get('fishing')!=='0';}catch{flag=true;}}return flag;};
let flag:boolean|null=null;
/** Tests only: forget the cached switch. */
export const resetComicFishingFlag=()=>{flag=null;};
/** Paint for the angler's kit (sRGB). The rod keeps its navy blank and cork grip; the reel is a flat light grey (no metal). */
export const COMIC_FISHING_PAINT={line:FX_INK,reel:'#c9cfd8',ring:'#e8d6a2',cream:'#fff4d8',ink:FX_INK} as const;

/** fishingVisuals fishMaterial: vertex chunk (object-space position for the countershading line; before the wag). */
export const COMIC_FISH_VERT_HEAD='uniform float uCs;varying vec3 vCfObj;';
export const COMIC_FISH_VERT='vCfObj=position;';
/** Fragment: after the vertex colours, a crisp waving belly line (pale) over a slightly darker back, only for side-on swimmers (uCs 1). */
export const COMIC_FISH_FRAG_HEAD='uniform float uCs;varying vec3 vCfObj;';
export const COMIC_FISH_FRAG=`{float cw=.012*sin(vCfObj.x*24.)-.015,cb=smoothstep(.004,-.004,vCfObj.y-cw)*uCs;
 diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.88,uCs*smoothstep(.02,.1,vCfObj.y)),mix(diffuseColor.rgb,vec3(.93,.9,.82),.42),cb);}`;
/** The catch's self-lift under the look (shipped .12): the bands carry the tones, so less flat glow. */
export const COMIC_FISH_LIFT='.05';

const lin=(h:string)=>{const c=new T.Color(h);return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;};
const INK=lin(FX_INK),CREAM=lin('#fff4d8'),YELLOW=lin('#ffd257'),WATER=lin('#dff6ff'),WHITE='vec3(1.)';
/**
 * The overlay's fragment under the look: every mark of fishingOverlay.ts's FRAG (same kinds, same seeds / ages / alphas), drawn.
 * Kinds: 0 drop-off, 1 ripples, 2 boil, 3 reef edge, 4 passing shadow, 5 upwelling, 6 gull, 7 aim dot, 8 aim target, 9 splash ring,
 * 10 drop, 11 bubble, 12 the bite's "!", 13 fin, 14 wake, 15 sparkle, 16 the bite flash, 17 foam, 18 fish under the surface, 19 jumper.
 * Effects (9, 10, 12, 15, 16, 17, 19) are CUT, not faded (alpha 1 until the animated value drops under .12).
 */
export const COMIC_OVERLAY_FRAG=/* glsl */`
uniform float uTime;uniform vec3 uUwShallow,uUwDeep;varying vec2 vUv;varying float vKind,vSeed,vAlpha;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float tear(vec2 p){float c=length(p-vec2(0.,-.28))-.5;float tri=max(abs(p.x)-(.82-p.y)*.46,-p.y-.28);return min(c,max(tri,p.y-.82));}
void main(){
 vec2 d=vUv*2.-1.;float r=length(d),t=floor(uTime*12.)/12.,a=0.,ang=atan(d.y,d.x),fx=0.;vec3 col=${WHITE};
 if(vKind<.5){a=(r<.45?.19:r<.82?.11:0.);col=vec3(.01,.06,.16);}
 else if(vKind<1.5){float w=fract(r*2.6-t*.35+vSeed);a=step(w,.045)*step(r,.86)*step(.28,fract(ang*.955+vSeed))*.32;col=vec3(.92,.98,1.);}
 else if(vKind<2.5){vec2 g=vUv*9.;vec2 id=floor(g);float h=hash(id+floor(t*2.2+vSeed));float dt=step(length(fract(g)-.5),.17);
  a=dt*step(.78,h)*step(r,.8)*.85+step(r,.7)*.07;col=vec3(.9,.97,1.);}
 else if(vKind<3.5){a=step(abs(r-.72),.05)*step(.05,d.y)*.36;col=vec3(.45,.95,.85);}
 else if(vKind<4.5){float e=length(vec2(d.x/.42,d.y));a=step(e,.8)*.22;col=vec3(0.,.04,.08);}
 else if(vKind<5.5){float sw=step(.5,sin(ang*3.+r*8.-t*.4+vSeed)*.5+.5);a=step(r,.82)*(.24+.1*sw);col=mix(vec3(0.,.07,.11),vec3(.1,.3,.32),sw*.4);}
 else if(vKind<6.5){// a gull (owner Nov 29: read as black slabs from the low fishing camera): a slimmer white V, a thin soft ink
  // edge and dark wing tips, drawn smaller in its quad
  float flap=sin(t*7.+vSeed*3.)*.35;vec2 q=vec2(abs(d.x),d.y)*1.3;float wing=abs(q.y-(q.x*(.55+flap)-.1));
  float fill=step(wing,.035)*step(q.x,.9);a=step(wing,.065)*step(q.x,.95)*.9;col=mix(mix(${INK},${WHITE},.3),${WHITE},fill);col=mix(col,${INK},fill*step(.74,q.x)*.55);}
 else if(vKind<7.5){a=step(r,.82);col=mix(${CREAM},${INK},step(.56,r));}
 else if(vKind<8.5){float ring=step(abs(r-.78),.13),inner=step(abs(r-.78),.07),pip=step(r,.16);a=max(ring,pip)*.95;col=mix(${INK},${CREAM},max(inner,step(r,.1)));}
 else if(vKind<9.5){fx=1.;float k=vSeed,w=.014+.014*(1.-k),dash=step(k*.75,fract(ang*1.273+vSeed*7.));
  float ring=step(abs(r-.9),w),ink=step(abs(r-.9),w*.45),inner=step(abs(r-.7),w*.45)*step(k,.5);a=max(ring,inner)*dash*step(k,.86)*.9;col=${WHITE};}
 else if(vKind<10.5){fx=1.;float s=tear(d*1.1);a=step(s,0.);col=mix(${INK},${WATER},step(s,-.12));col=mix(col,${WHITE},step(length(d-vec2(-.15,-.25)),.16));}
 else if(vKind<11.5){float rim=step(.66,r)*step(r,.9),hi=step(length(d-vec2(-.3,.3)),.2);
  a=(rim*.75+hi*.95)*step(r,.92);col=mix(vec3(.92,1.,1.),mix(uUwShallow,uUwDeep,clamp(vSeed/3.,0.,1.))*2.2,clamp(vSeed/3.5,0.,.6));}
 else if(vKind<12.5){fx=1.;float sp=abs(fract(ang*1.9099+.25)-.5)*2.,R=.7+.26*sp,disc=step(r,R),edge=step(R-.11,r)*disc;
  float bar=step(abs(d.x),.12)*step(-.06,d.y)*step(d.y,.56);float dotm=step(length(d-vec2(0.,-.34)),.14);
  a=disc;col=mix(${YELLOW},${INK},max(max(bar,dotm),edge));}
 else if(vKind<13.5){float y=d.y*.5+.5,x=d.x*.5+.5,lead=.18+y*.42,trail=.92-y*.18*(1.+y);float inside=step(.0,y)*step(y,.96)*step(lead,x)*step(x,trail);
  float core=step(.05,y)*step(y,.9)*step(lead+.05,x)*step(x,trail-.04);a=inside;col=mix(${INK},mix(vec3(.2,.26,.3),vec3(.55,.62,.66),step(x-lead,.1)),core);}
 else if(vKind>18.5){fx=1.;float c=cos(vSeed),s=sin(vSeed);vec2 q=vec2(c*d.x+s*d.y,-s*d.x+c*d.y);float body=length(vec2((q.x-.12)/.62,q.y/.2));
  float tail=step(q.x,-.48)*step(-.92,q.x)*step(abs(q.y),(-.48-q.x)*.9);float in0=max(step(body,1.),tail),in1=max(step(body,.8),step(q.x,-.53)*step(-.86,q.x)*step(abs(q.y),(-.53-q.x)*.75));
  a=in0;col=mix(${INK},mix(vec3(.42,.55,.66),vec3(.93,.96,.97),step(q.y,-.02)),in1);col=mix(col,${INK},step(length(q-vec2(.56,.05)),.06));}
 else if(vKind>17.5){float w=sin(t*7.+vSeed*5.)*.12*(-d.y);vec2 q=vec2(d.x-w*step(d.y,.0),d.y);float body=length(vec2(q.x/.24,(q.y-.18)/.58));
  float tail=step(q.y,-.42)*step(-.95,q.y)*step(abs(q.x),(-.42-q.y)*.7);a=max(step(body,.85),tail*.8)*.4;col=mix(uUwDeep,vec3(.0,.05,.09),.6);}
 else if(vKind>16.5){fx=1.;vec2 g=vUv*5.+vSeed;float n=hash(floor(g))*.5+hash(floor(g*2.1))*.5;float R=.5+.16*sin(ang*5.+vSeed*9.);a=step(r,R)*step(.3,n+.25)*.92;col=${WHITE};}
 else if(vKind>15.5){fx=1.;float k=vSeed,rr=.3+.55*sqrt(k),ring=step(abs(r-rr),.025+.02*(1.-k)),f=abs(fract(ang*1.2732+.0625)-.5),
  rays=step(f*r*5.,.5*(1.-r))*step(rr+.06,r)*step(k,.6);a=max(ring,rays)*step(k,.85);col=mix(${YELLOW},${WHITE},step(abs(r-rr),.012));}
 else if(vKind>14.5){fx=1.;float st=sqrt(abs(d.x))+sqrt(abs(d.y));a=step(st,.95);col=mix(vSeed<1.?${YELLOW}:vec3(.86,1.,.5),${WHITE},step(st,.6));}
 else{vec2 q=vec2(abs(d.x),.5-d.y*.5);float arm=abs(q.x-q.y*.62);float crest=step(arm,.05)*step(.12,q.y)*step(q.y,.85);float ripple=step(0.,sin(q.y*26.-t*9.));
  a=crest*(.55+.45*ripple)*.8*vSeed;col=vec3(.95,1.,.98);}
 gl_FragColor=vec4(col,a*(fx>.5?step(.12,vAlpha):vAlpha));
 #include <colorspace_fragment>
}`;
/** The overlay's material under the look, or null (the shipped one stays). Keeps the target's alpha (the ink pass skips it). */
export function comicOverlayMaterial(uniforms:Record<string,T.IUniform>,vertexShader:string):T.ShaderMaterial|null{
 if(!comicFishing()||!comicFx())return null;
 return fxKeepAlpha(new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:COMIC_OVERLAY_FRAG,transparent:true,depthWrite:false,side:T.DoubleSide}));
}

/**
 * The fishing stalls' paint under the look (fishingKiosk.ts PALETTES order and slots, same counts per type): clean flat kit colours
 * (cream / pastel walls, a darker flat trim, roofs in a club's two colours) instead of the shipped weathered greys and browns. Each
 * set is one of OUR invented clubs' kits, so the stalls along the coast read like a league of little harbour teams.
 */
export const COMIC_KIOSK_PALETTES:Record<string,readonly (readonly string[])[]>={
 // Harbour Rovers (navy / red), Cove Wanderers (teal / orange), Kelp Athletic (green / gold)
 shack:[['#f3e6cc','#2f3f66','#d9483b','#fff3df','#ffd257'],['#d3eae2','#24506b','#2f8f8a','#fff3df','#ef5a2f'],['#e4eed0','#3c5a3a','#4f8a4a','#f4efe2','#ffd257']],
 cart:[['#3f9fd0','#fff7e6','#ef5a2f','#fff7e6','#ffd257'],['#ffc145','#fff7e6','#2a9d8f','#fff7e6','#ef5a2f'],['#ef5a2f','#fff7e6','#3f9fd0','#fff7e6','#ffd257']],
 tiki:[['#e2b877','#9a6a45','#f0c878','#c98f4a','#ef5a2f'],['#d6a868','#83593c','#e8c07a','#b9873f','#d9483b'],['#e0ae6a','#8d5c3c','#f2c070','#d98a3f','#ff8a3c']],
 lighthouse:[['#e04a3c','#fff7e6','#24365a','#fff7e6','#ffd257'],['#2f7fb5','#fff7e6','#d9483b','#fff7e6','#ff8a3c'],['#3f9a62','#fff7e6','#24365a','#fff7e6','#ef5a2f']],
 rowboat:[['#2f7fb5','#fff7e6','#e04a3c','#b98a5a','#ffd257'],['#4f9a72','#fff7e6','#e8b83f','#a88058','#ef5a2f'],['#3f7f4a','#fff7e6','#ffd257','#9a7650','#e04a3c']],
 booth:[['#24365a','#fff7e6','#e04a3c','#ffd257','#ef5a2f'],['#2f8f8a','#fff7e6','#24365a','#ef5a2f','#ffd257'],['#5f6b80','#fff7e6','#e04a3c','#ffd257','#24365a']],
 market:[['#b98a5a','#ef5a2f','#fff7e6','#3f9fd0','#fff7e6'],['#a67d55','#4f9a72','#fff7e6','#ff8a3c','#fff3df']],
};
/** A stall variant with the look's kit paint (fishingWorld.ts builds the posts with it); the shipped variant without the look. */
export const comicKioskPaint=<V extends {type:string;palette:number;paint?:readonly string[]}>(v:V):V=>{const p=comicFishing()?COMIC_KIOSK_PALETTES[v.type]?.[v.palette]:undefined;return p?{...v,paint:p}:v;};
/** The Deep Sea Boats' paint under the look (deepSeaBoatData BOAT_LOOKS keys): the same boats in cleaner, bolder kit colours. */
export const COMIC_BOAT_PAINT:Record<string,Partial<Record<'hull'|'boot'|'stripe'|'trim'|'deck'|'seam'|'cabin'|'cabinBand'|'roof'|'roofEdge'|'flag'|'flagMark'|'fender',string>>>={
 // Captain Marina's No. 11: cream hull, a red boot and a gold sheer stripe like a home kit's trim, teal rails, a red roof.
 'marina-11':{hull:'#fff4e0',boot:'#d9483b',stripe:'#ffc84a',trim:'#1f7f86',deck:'#d8a86e',seam:'#a3784e',cabin:'#fff7e6',cabinBand:'#1f7f86',roof:'#d9583f',roofEdge:'#b2452f',flag:'#1f7f86',flagMark:'#fff7e6',fender:'#ef5a2f'},
 // Skipper Kofi's No. 10: sky-blue hull, navy boot, cream stripe, sunny trim, a teal roof.
 'kofi-10':{hull:'#4f9fd6',boot:'#1f2a44',stripe:'#fff4e0',trim:'#ffc84a',deck:'#c99560',seam:'#956a44',cabin:'#fff4e0',cabinBand:'#4f9fd6',roof:'#1f7f86',roofEdge:'#16656b',flag:'#ffc84a',flagMark:'#d9483b',fender:'#ffc84a'},
};

/**
 * The deep-sea water column under the look (deepSeaScene.ts, same geometry, uniforms and one draw): drawn, not glowing. Light shafts
 * are two flat bands (an edge and a brighter core) with hard ends; plankton are hard dots; a jelly is a flat bell with a darker drawn
 * rim at its skirt and flat tentacles, its pulse a step brighter. Normal blending that keeps the target's alpha (no additive glow).
 */
export const COMIC_DEEP_FRAG=/* glsl */`
uniform float uStrength,uShafts,uTime;uniform vec3 uUwShallow,uUwDeep,uPlankton,uJelly;varying vec2 vUv;varying float vKind,vDepth,vSeed,vPulse;
void main(){
 vec3 col;float a;
 if(vKind<.5){float across=1.-abs(vUv.x*2.-1.);a=(step(.42,across)*.55+step(.78,across)*.45)*step(.28,vUv.y)*step(vUv.y,.88)*.16*uShafts;col=mix(uUwShallow*1.6+vec3(.25,.3,.28),vec3(.85,.97,1.),.5);}
 else if(vKind<1.5){vec2 d=vUv*2.-1.;a=step(length(d),.62)*.7*exp(-vDepth*.28)*step(.3,vDepth)*step(.2,sin(floor(uTime*12.)/12.*1.3+vSeed*7.)+.5);col=uPlankton;}
 else{float bell=step(.5,vUv.y),rim=bell*step(vUv.y,.6);a=(bell*.5+(1.-bell)*.42)*exp(-vDepth*.15);col=mix(uJelly*(.9+.3*step(.4,vPulse)),uJelly*.42,rim);}
 col=mix(col,uUwDeep*2.,clamp(vDepth/7.,0.,.85));
 gl_FragColor=vec4(col,a*uStrength);
 #include <colorspace_fragment>
}`;
/** The column's material under the look, or null (the shipped additive one stays). */
export function comicDeepMaterial(uniforms:Record<string,T.IUniform>,vertexShader:string):T.ShaderMaterial|null{
 if(!comicFishing())return null;
 return fxKeepAlpha(new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:COMIC_DEEP_FRAG,transparent:true,depthWrite:false,side:T.DoubleSide}));
}
