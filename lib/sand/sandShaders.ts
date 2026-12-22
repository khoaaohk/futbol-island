/**
 * SANDCASTLE (Dec 21 2026, `lag_sand`): the four shader programs of the sandcastle view (lib/sand/sandRoom.ts). They exist only while
 * the player is building (the island's own frame loop is paused then); nothing here is compiled at island load.
 *  - SAND   the plot's sand: the height field as a mesh; per-pixel normals from the field, 3 comic light bands, a sun shadow marched
 *           through the height field (towers and walls shade the beach), wet / dry colour + a sheen on wet sand, grain;
 *  - WATER  the plot's water surface (sand + water depth): OPAQUE, it draws the sand under itself (refracted by the depth, with
 *           caustics), tints it by depth, then sparkle, white water on wave fronts and a foam lace at the edge;
 *  - OUTER  the beach and sea round the plot, analytic (the same slope, the same sea level), fading at its rim into the island's own
 *           beach and sea (the two colours are read back from the island's frame when you sit down);
 *  - PROP   towers, flags, the goal, crumbs, the brush ring: vertex colour x instance colour, the same light bands.
 * SAND-6 (Dec 21 2026): the water reads two small textures that lib/sand/sandSurface.ts refreshes for every drawn frame (`SURFACE`):
 *  uField (R water level, G depth, B wet, A white water being made) and uFoam (R fresh foam, G lace, BA how far this water has
 *  travelled). Without half-float targets it reads the sim's texture uRaw (R sand height, G depth, B wet, A foam) directly.
 *  Foam = a crest where the water breaks, a thin broken line at the edge, and a lace that tears as it fades: all from those values, none
 *  of it scrolls. Beside the plot the outer sea goes on with the plot's own water, mirrored at the side and sheared by the front's own
 *  slope (uEdge), so a front runs straight on. uPlot = the plot's size in metres.
 * SAND-6, second round (clear water): the look of the water is in shared functions, so any engine gets the same sea: `bedUnder` (where the
 *  bent ray meets the sand), `throughWater` (absorption along that ray, red first, and carried sand), `whiteAt` (the foam), `seaLook`
 *  (surface light, sky at low angles, foam on top). `flowAt(p)` = the water's velocity (m/s along x, z) and the sand it carries (0..1).
 *  Props are drawn over the water with the same tint where they stand below it (PROP_VERT / PROP_FRAG, uProp 1): no copy of the picture.
 * With `DETAIL` (the GPU tier, lib/sand/sandDetail.ts) the sand's height, packing and "fresh" sand come from the 2-3 cm texture.
 * All positions are in plot metres (x along the shore 0..16, z from the sea 0..12); colours are written as display sRGB (the view
 * draws with tone mapping off).
 */
import {BEACH_TONE_GLSL,BED_TONE_GLSL,BEACH_WATER_GLSL} from './beachLook';
import {GROUND_GLSL} from './sandDetail';
import {FOAM_TILE} from './sandFoam';
import {PHYS_GROUND_GLSL} from './sandPhysicsCore';/* SAND-9: `PHYS` = the wide GPU engine (sandEnginePhysics.ts): uField holds level, depth, wet, built; uPack how packed; uArea its rectangle */

const FIELD=/* glsl */`
uniform sampler2D uField,uDetail,uRaw,uFoam,uFlow,uLace;
uniform float uSea,uTime,uCellM,uDCell,uSwell,uAlone;
uniform vec2 uPlot,uEdge;uniform vec3 uEye;// the camera in plot metres

float beach(float z){return z<uPlot.y?max(-1.3,-.5+.1*z):-.5+.1*uPlot.y+.03*min(z-uPlot.y,8.);}
#ifdef PHYS
uniform sampler2D uPack;uniform vec4 uArea;
#define LO uArea.xy
#define HI (uArea.xy+uArea.zw)
#define UV(p) (((p)-uArea.xy)/uArea.zw)
`+PHYS_GROUND_GLSL+/* glsl */`
#define groundAt(p) sandGround(p)
#define slopeAt(p) sandGround(p)
#else
#define LO vec2(0.)
#define HI uPlot
#define UV(p) ((p)/uPlot)
#define slopeAt(p) beach((p).y)
`+GROUND_GLSL+/* glsl */`
#endif
#ifdef BAR
#define SY(p) min((p).y-LO.y,HI.y-(p).y)/* SAND-13: a sandbar: metres inside either sea edge */
#define INLAND(p) 0.
#else
#define SY(p) ((p).y-LO.y)
#define INLAND(p) max((p).y-HI.y,0.)
#endif
vec4 fieldAt(vec2 p){
#ifdef SURFACE
 return texture2D(uField,UV(p));
#else
 vec4 r=texture2D(uRaw,clamp(p,vec2(3.5*uCellM,0.),vec2(uPlot.x-3.5*uCellM,uPlot.y))/uPlot);return vec4(r.r+r.g,r.gba);
#endif
}
// built = the sand's height over the untouched slope (what throws a shadow)
#ifdef PHYS
vec4 detailAt(vec2 p){return vec4(texture2D(uField,UV(p)).a,texture2D(uPack,UV(p)).b,0.,0.);}
float builtAt(vec2 p){return texture2D(uField,UV(p)).a;}
float sandH(vec2 p){return builtAt(p)+groundAt(p);}
#elif defined(DETAIL)
vec4 detailAt(vec2 p){return texture2D(uDetail,p/uPlot);}
float builtAt(vec2 p){return detailAt(p).r;}
float sandH(vec2 p){return detailAt(p).r+groundAt(p);}
#else
float sandH(vec2 p){return texture2D(uRaw,p/uPlot).r;}
float builtAt(vec2 p){return sandH(p)-beach(p.y);}
#endif
// the water's velocity (m/s along x, z) and how clouded it is with carried sand, 0..1
vec3 flowAt(vec2 p){
#ifdef PHYS
 vec4 v=texture2D(uFlow,UV(p));return vec3(v.rg,1.-exp(-v.a*60.));
#elif defined(SURFACE)
 vec4 v=texture2D(uFlow,p/uPlot);return vec3(v.rg,1.-exp(-v.b*14.));
#else
 return vec3(0.);
#endif
}
#define BEND .75 /* a ray is bent this much steeper under water: what lies below is shifted by the depth */
// the water's depth over sand of height h: its level, but never more than about its own depth (a thin sheet ends where it ends)
float humpOf(vec4 f,float h){return max(f.r-h-f.g-.012,0.)*smoothstep(.02,.05,f.g);}// SAND-17: how much of the level is the crest drawn for the eye (VIEW, sandEnginePhysics.ts)
float depthOver(vec4 f,float h){return f.g<.0015?0.:min(f.r-h,f.g*1.8);}
`;
const COMMON=/* glsl */`
#ifdef PHYS
#define SEAWARD(p) smoothstep(1.6,2.6,SY(p))
#else
#define SEAWARD(p) smoothstep(2.2,2.8,(p).y)
#endif
precision highp float;
uniform vec2 uCell;      // one field texel in uv
uniform float uWetTo,uAppear;
uniform vec3 uShadeK,uDim,uSky;uniform float uDay;// SAND-20, all measured in the island's picture (sandLight.ts): shaded sand : sunlit sand; what a white thing is in the shade; the sky over the sea; how light it is, 1 = day
uniform vec3 uSandCol,uSeaCol,uDeepCol,uLight/* a white thing in the sun */,uSun;// the island's own sand, water by the shore and open water, read off its picture
varying vec3 vPos;       // plot metres
varying vec3 vWorld;
`+FIELD+/* glsl */`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void dissolve(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;}
// SAND-4: soft steps: with hard ones a low rim of dug sand drew a dark scratch along the moat
float bands(float l){return .7+.16*smoothstep(.08,.34,l)+.14*smoothstep(.3,.58,l)+.07*smoothstep(.72,.96,l);}
// in the shade of what is built: h = metres over the untouched slope, softer with the distance
#ifdef BAKED
uniform sampler2D uShade;// sandShade.ts
float shadeAt(vec2 p,float h){vec3 s=texture2D(uShade,UV(p)).rgb;return max(smoothstep(0.,.05+.16*s.g,s.r-h-.03),s.b*(1.-smoothstep(.04,.16,h)));}
#else
float shadeAt(vec2 p,float h){vec2 dir=normalize(uSun.xz);float rise=uSun.y/length(uSun.xz)-.1*dir.y,sh=0.;
 for(int i=0;i<6;i++){float s=i==0?.09:i==1?.2:i==2?.34:i==3?.5:i==4?.7:.93;sh=max(sh,smoothstep(.0,.05+.2*s/* far off only a broad mass throws a shadow: a battlement's tip left torn scraps */,builtAt(p+dir*s)-(h+rise*s)-.05));}return sh;}
#endif
// the contact shadow: how much higher the sand stands round this point, near and a little further
float contact(vec2 p,float built){float ao=0.;for(int i=0;i<4;i++){vec2 o=i==0?vec2(1.,.3):i==1?vec2(-.3,1.):i==2?vec2(-1.,-.3):vec2(.3,-1.);ao+=clamp((builtAt(p+o*.13)-built-.03)*2.6,0.,1.)+clamp((builtAt(p+o*.3)-built-.05)*1.3,0.,1.);}
 return 1.-clamp(ao*.4,0.,1.)*mix(.3,.1,smoothstep(.03,.14,built));}
uniform vec4 uPlace;/* the plot's corner on the island, and which way its x runs */uniform sampler2D uRipple;
`+BEACH_TONE_GLSL+BED_TONE_GLSL+BEACH_WATER_GLSL+/* glsl */`
float gLift=0.;// SAND-17: 0..1 this water was thrown up the beach by a wave: clear and light, whatever its depth
vec3 cool(float a){return vec3(a,a,mix(a,1.,.3));}// the corner shade is cool too
float gCrest=0.;// SAND-17: 0..1 how much of a standing crest this place is
// SAND-4: ONE look for the beach, piles, walls and towers (the drums call it too, TOWER_FRAG). p plot xz, n its normal, wet 0..1 (1 = the water is there or has just left; dry after 30 s), shade 0..1 (in the
// sun shadow), built = metres above the beach, pk = packed 0..1, fresh = moved in the last second, px = metres a pixel covers
vec3 sandLook(vec2 p,vec3 n,float wet,float shade,float built,vec3 view,float pk,float fresh,float px){
 float b=smoothstep(.03,.14,built),l=max(dot(n,uSun),0.)*(1.-shade*mix(.85,.4,b*(1.-smoothstep(.3,.6,pk))));
 vec3 c=uSandCol;/* SAND-20: built or not, it is the island's own sand */
#ifdef BAR
 {/* SAND-13: the tide's ripples: low uneven lines along the bar, finest on its crest, gone where water runs or somebody built */
  float w=1.7*noise(p*vec2(.45,.6))+.5*noise(p*vec2(1.9,1.3)),y=p.y*4.2+p.x*.35+1.7*w,q=fract(y),e=1.-smoothstep(.02,.06,px),up=smoothstep(.12,.3,q)*(1.-smoothstep(.55,.98,q));
  c*=1.+e*(1.-b)*(1.-smoothstep(.3,.9,wet))*(.35+.65*smoothstep(.3,.7,noise(p*.5+9.)))*(.055*up-.035);}
#endif
 vec2 gq=n.y>.6||built<.06?p:abs(n.x)>abs(n.z)?vec2(p.y,built+7.3):vec2(p.x,built+3.7);// a steep side has its grain on the side, not smeared down it
 // grains fade out before they get smaller than a pixel (no shimmer when the camera moves)
 float k1=1.-smoothstep(.006,.016,px),k2=1.-smoothstep(.003,.008,px),k3=1.-smoothstep(.007,.02,px);
 // SAND-12: what comes out as nothing here is not worked out at all (same picture: a phone's pixels are wider than a grain, most sand is flat or under water)
 float g1=k1>0.?noise(gq*42.):.5,g2=k2>0.?noise(gq*97.)-.5:0.;c*=.965+.07*mix(.5,g1,k1)+.04*g2*k2*(1.+2.*fresh);
 if(b<.99){vec2 q=uPlace.xy+p.x*uPlace.zw+p.y*vec2(-uPlace.w,uPlace.z);vec3 t=beachTone(q,px,uRipple);float sea=smoothstep(2.05,2.7,wet);if(sea>0.)t=mix(t,bedTone(q,t,texture2D(uLace,q*.075).g,smoothstep(.02,-.25,slopeAt(p)-uSea),px,uRipple),sea);c*=mix(t,vec3(1.),b);}// SAND-20: the island's own broad fields of light and dark and its wind lines, going on where they are outside, and on under the water
 if(k3>0.){vec2 gp=gq*26.,gi=floor(gp);float gh=hash(gi),gd=length(fract(gp)-.25-.5*vec2(hash(gi+3.1),hash(gi+7.7))),line=smoothstep(.02,.12,wet)*(1.-smoothstep(.25,.6,wet))*(1.-b),
  sp=step(.984-.1*line,gh)*smoothstep(.2,.1,gd),sh2=step(.996,hash(gi+11.3))*smoothstep(.16,.08,gd);
 c*=1.-(.14*(1.-wet)+.2*line)*sp*k3;c+=vec3(.1,.09,.07)*sh2*(1.-wet)*k3;}// line: the grains the water leaves at its highest mark
 float lay=max(pk,.45*smoothstep(.05,.12,built));/* SAND-20: a ruin still shows a little of them */if(b*lay>0.&&n.y<.86){float ly=built*12.+.5*noise(p*2.3)+.25*noise(gq*vec2(5.,2.));c*=1.-.075*b*lay*(1.-smoothstep(.45,.86,n.y))/* on steep sides only: on a worn top they were rings */*smoothstep(.45,.7,abs(fract(ly)*2.-1.))*(.25+.75*noise(vec2(gq.x*3.1,floor(ly)*4.7)));}// packed sand shows its layers: uneven, here and there
 c*=1.-.07*fresh;
 // light and shade: warm in the sun, cooler in the shade
 // loose sand (piles, slumped mounds) is soft: its light has no bands and its far side is never black
 float loose=b*(1.-smoothstep(.3,.6,pk)),lit=mix(bands(l),.81+.2*smoothstep(0.,1.,l),loose);c*=mix(uShadeK*1.19,vec3(1.),smoothstep(.7,.9,lit))*max(lit,.84);
 float high=slopeAt(p)+built-uSea,up=clamp((high-.05)*1.7,0.,1.),day=smoothstep(.5,.85,uDay);
 // wet: dark as the water passes, dry again in about ten seconds, in blotches; a faint damp stays; a film shines where it has just left
 vec3 WET=mix(vec3(.85,.86,.9),mix(vec3(.93,.94,.955),vec3(.94,.95,.965),clamp(wet-2.,0.,1.)/* under water the sea tints it */),day);/* SAND-15: the same sand and hue, darker and a little fuller, never grey or orange; by night only darker */
 const vec3 HI_WET=vec3(.945,.95,.955);
 if(wet>1.5)return c*mix(mix(WET,HI_WET,gLift*day),vec3(.95,.94,.92),gLift*clamp(wet*1.25-2.5,0.,1.));/* SAND-17: up the beach the clear water leaves the sand light: no khaki; seen through water. SAND-20: at the very edge it is the wet sand's own tone: no step where the water ends */
 if(wet>.015){/* SAND-20: wet sand is tone, not texture: broad soft patches (m) that dry one by one and wind the border, and a grain one hardly sees. Two reads */
  float m=texture2D(uLace,p*vec2(.17,.21)+.31).g-.5,g=texture2D(uLace,gq*.71+vec2(.17,.6)).g-.5,mid=1.-smoothstep(.86,1.,wet),we=smoothstep(0.,1.,(wet-.6-mix(.27,.14,b)*up*(1.-smoothstep(.93,1.,wet)))*2.1-.04+(1.1*m+.7*b*(noise(p*2.7)-.5))*mid);/* the beach dries from the top down */
  float damp=clamp(we+.2*smoothstep(.02,.75,wet+.9*m*mid)*(1.-.5*b),0.,1.);
  c*=mix(vec3(1.),mix(WET,HI_WET,smoothstep(0.,.25,up)*day),damp)*(1.+damp*(.1*g+.07*m)*(1.-.6*b)*smoothstep(.86,.985,n.y)/* calm on slopes: the light alone models a mound */);
  // what each wave left at its highest: thin uneven lines along the shore's own contour, by the waterline only
  float low=damp*(1.-b)*smoothstep(.0,.03,high)*(1.-smoothstep(.1,.2,high))*(1.-smoothstep(.02,.06,px));if(low>.02){float q=fract(slopeAt(p)*17.+2.2*m+.5*g);c*=1.+low*.05*(q-.5)*smoothstep(0.,.12,q)*smoothstep(-.12,.2,g+m);}
  if(uDay<.72)c+=smoothstep(.72,.62,uDay)*we*vec3(.012,.02,.034)*(1.+1.4*m);/* moonlit, not black */
 }
 return c;}/* what shines on it: gloss */
// ---- the sea: one look for the plot's water and the sea round it
vec2 ripple(vec2 p){vec2 q=vec2(p.x*.6,p.y);return vec2(noise(q*2.3+vec2(uTime*.35,uTime*.2))-.5,noise(q*2.3+vec2(7.,uTime*.5))-.5+.35*(noise(q*6.+vec2(3.,uTime*.7))-.5));}
float caustic(vec2 p){vec2 w=.05*vec2(sin(p.y*1.7+uTime*.7),sin(p.x*1.1-uTime*.5));float a=texture2D(uLace,p*vec2(.2,.33)+w+uTime*vec2(.01,.022)).a,b=texture2D(uLace,p*vec2(.31,.45)-w+vec2(.37,.6)+uTime*vec2(-.013,.015)).a;return sqrt(a*b)+.25*min(a,b);}/* two scales that drift past each other: the lines merge, break and flicker */
// the swell between the waves: long low lines that roll in from the deep and die in the shallows. The slope they add along x, z
vec2 swellLines(vec2 p,float d){if(d<=.15)return vec2(0.);
#ifdef BAR
 float side=p.y>9.5?-1.:1.;p.y*=side;/* each sea's swell runs to its own shore */
#endif
 float bend=1.6*noise(p*vec2(.16,.1)+vec2(uTime*.02,3.)),y=p.y+2.*bend,a=y*1.9-uTime*1.25,b=y*3.1-uTime*1.7+2.*bend;

#ifdef BAR
 vec2 way=vec2(.25,side);
#else
 const vec2 way=vec2(.25,1.);
#endif
 return way*(-cos(a)*(.6+.4*sin(a))*.13-cos(b)*.05)*smoothstep(.15,.6,d)*(.35+.9*noise(p*vec2(.22,.5)+vec2(5.,-uTime*.55)));}
// where the bent ray through surface point p (water level lv) meets the sand. x, y = the place, z = the water's depth over it
vec3 bedUnder(vec2 p,float lv,vec3 view,vec2 rip){vec2 k=view.xz/max(view.y,.3)*BEND-rip,q=p;float t=lv-sandH(p);for(int i=0;i<2;i++){q=p-k*t;t=mix(t,max(lv-sandH(q),0.),.75);}return vec3(p-k*t,t);}
float pathOf(float d,vec3 view){float k=length(view.xz)/max(view.y,.3)*BEND;return d*sqrt(1.+k*k);}
// c seen through L metres of water. silt 0..1 = clouded by sand: only a breath of it, the water stays clear
#ifdef BAR
#define OUTAT(p) max(0.,2.-SY(p))
#else
#define OUTAT(p) max(0.,-(p).y)
#endif
vec3 throughWater(vec3 c,float L,float silt,vec2 p){c=beachWater(c,L,clamp((uSea-slopeAt(p))*10.,0.,3.)+OUTAT(p),gLift,uSandCol*.95,uSeaCol,uDeepCol);return mix(c,uSandCol*.95,silt*(1.-exp(-L*9.))*mix(.025,.0,gLift));}
// The foam. fo = the foam texture (R fresh, G what is left, BA how far this water came), q = the place this water came from (the froth is
// fixed there, so it rides), d = depth, away = metres to the water's edge, adv = how fast the water runs towards the dry side (m/s), px = metres a pixel covers.
// Returns how covering it is, how lit it is (0 its shaded underside .. 1 the sun's side), and the soft shadow it throws beside itself.
vec3 froth(vec4 fo,vec2 q,float d,float away,float px,float adv,vec3 wn){
 vec2 at=q+fo.ba;float patches=0.;if(d>.03&&d<.9)patches=.34*smoothstep(.46,.64,noise(q*vec2(.36,.85)+vec2(uTime*.11,4.-uTime*.07))*noise(q*vec2(.45,.55)+vec2(30.-uTime*.09,uTime*.1)))/* two maps that pass each other: patches drift, die and come up elsewhere */*smoothstep(.03,.12,d)*(1.-smoothstep(.4,.9,d));
 if(patches<.03&&away>1.&&fo.r<.1&&fo.g<.02)return vec3(0.,1.,0.);/* SAND-17: open water with no froth near it: nothing more to work out (same picture) */
 float n=noise(at*.9+vec2(uTime*.05,3.)),m=noise(at*3.1);
 // how much life is in it: breaking water, what it left, the line of bubbles at the edge, loose patches between the waves
 float act=clamp(.1+.4*smoothstep(.05,.4,adv)+fo.r*1.3+fo.g*.7,0.,1.),wide=smoothstep(.3,.72,noise(at*vec2(.55,.3)+vec2(uTime*.07,9.))),gap=smoothstep(.3,.62,noise(at*vec2(.8,.6)+vec2(17.-uTime*.05,uTime*.06))*.7+.45*m-.12),rim=(1.-smoothstep(0.,.01+(.06+.75*wide)*(.2+m)*act*gap,away))*act*(.25+.75*wide)*gap*smoothstep(-.02,.22,adv);/* SAND-15: only where the water still climbs, thick here, nothing there: it was an even white string */
 float life=max(max(min(1.,fo.g*(.85+.6*n)),rim),max(patches,smoothstep(.1,.9,fo.r)*(.1+.7*wide+.35*m+.4*smoothstep(.75,1.,fo.r))));if(life<.03)return vec3(0.,1.,0.);
 // where the water would pull the froth into strings, and where it breaks, the froth stands in place and boils
 mat2 P=mat2(dFdx(at),dFdy(at)),Q=mat2(dFdx(q),dFdy(q));float det=P[0].x*P[1].y-P[1].x*P[0].y;mat2 J=abs(det)<1e-12?mat2(1.):Q*mat2(P[1].y,-P[0].y,-P[1].x,P[0].x)/det;
 float tr=dot(J[0],J[0])+dot(J[1],J[1]),dj=J[0].x*J[1].y-J[1].x*J[0].y,big=.5*(tr+sqrt(max(tr*tr-4.*dj*dj,0.))),pull=max(big,big/max(dj*dj,1e-4));/* the square of how far it is pulled, or squeezed */
 float still=max(smoothstep(1.3,3.,pull),smoothstep(.15,.45,fo.r));
 vec2 a=(q+.22*vec2(m,n))/${FOAM_TILE.toFixed(1)},b=(at+.3*vec2(m,n)+uTime*vec2(.05,-.09))/${FOAM_TILE.toFixed(1)},sun=normalize(uSun.xz)*${(.05/FOAM_TILE).toFixed(4)};
 vec3 t=mix(texture2D(uLace,a).rgb,texture2D(uLace,b).rgb,still),t2=mix(texture2D(uLace,a+sun).rgb,texture2D(uLace,b+sun).rgb,still);
 // SAND-20: on a steep side the pattern lies on the side itself, not drawn down it from above into long streaks
 float side=smoothstep(.86,.62,wn.y);if(side>.01){vec2 s=(abs(wn.x)>abs(wn.z)?vec2(q.y,vPos.y*1.1):vec2(q.x,vPos.y*1.1))+.2*vec2(m,n)+uTime*vec2(.04,.1);float lod=log2(max(px*${(512/FOAM_TILE).toFixed(1)},1.));
  t=mix(t,textureLod(uLace,s/${FOAM_TILE.toFixed(1)}+.37,lod).rgb,side);t2=mix(t2,textureLod(uLace,s/${FOAM_TILE.toFixed(1)}+.37+vec2(0.,.011),lod).rgb,side);}
 // SAND-20 (owner's picture 35): thick white only where it breaks or runs into something; behind that it tears open at once, into patches of every size, then threads, then nothing. open = how much of
 // the water is open here
 float bulk=max(gCrest,smoothstep(.1,.24,d)),fresh=smoothstep(.3,.8,fo.r)*(.3+.7*bulk),cover=clamp(mix(.05+.5*life*life+.3*(wide-.4)*life,.97,fresh),0.,.97),open=1.-cover,soft=.09+.08*(1.-life)+min(px*3.,.25);
 float w=smoothstep(open-.4*soft,open+soft,t.r),w2=smoothstep(open-.4*soft,open+1.6*soft,t2.r),thin=smoothstep(.06,.3,life);
 float lit=clamp(.82+1.5*(t.g-t2.g)+.5*(w-w2)-.16*(1.-t.b)*smoothstep(.022,.01,px)-.22*(1.-smoothstep(open,open+.35,t.r))*(1.-fresh)-.25*fresh*smoothstep(.55,.3,t.g),0.,1.);
 return vec3(w*thin*(.5+.48*smoothstep(.1,.6,life))*mix(mix(.22,1.,smoothstep(.01,.07,d)),1.,smoothstep(.15,.6,adv)*smoothstep(.006,.035,d))/* what lies on a last film is only a veil; a front that runs up stays white */,lit,w2*(1.-w)*thin*.12);}
// SAND-20: froth, and the island's thin white line where the resting sea ends: a hand wide, swelling and thinning, gone here and there. Not round a pool or a moat
vec3 whiteAt(vec4 fo,vec2 q,float d,float away,float px,float adv,vec3 wn){vec3 w=froth(fo,q,d,away,px,adv,wn);if(away<.4){float a=noise(q*vec2(1.3,1.1)+vec2(uTime*.05,2.)),g=noise(q*vec2(.5,.45)+vec2(7.,uTime*.06)),
 l=smoothstep(.0,.05,away)*(1.-smoothstep(.03+.09*a,.07+.2*a,away))*smoothstep(.2,.45,g+.25*a)*(1.-smoothstep(.1,.2,abs(vPos.y-uSea)));if(l*.85>w.x)w=vec3(l*.85,max(w.y,.9),w.z);}return w;}
// the foam laid over c: warm white in the sun, pale blue-grey underneath
// SAND-15: the film of water on sand it has just left. The sand keeps its own colour; the sky is only a few soft streaks that glide with the
// draining water, strongest beside the waterline (near), and a sheen where the eye skims the beach. Never an even layer: that turned it to grey mud
vec3 gloss(vec3 c,vec2 p,vec3 n,vec3 view,float film,float near){film*=film*smoothstep(.8,.96,n.y);/* water does not stand on a wall, and the lip of a film is no mirror */if(film<.02)return c;
 float s=smoothstep(.36,.74,texture2D(uLace,p*vec2(.075,.1)+uTime*vec2(.003,.007)).g),k=1.-max(dot(n,view),0.);/* SAND-20: a broad soft sheen; the long bright streaks (two reads, .26) were pale rectangles in the wet sand */
 return c+film*(near*(.012+.075*s)+.65*k*k*k*k*(.4+.6*s))*mix(uSky,uLight,.4);}
vec3 foamOn(vec3 c,vec3 wh,float shade){return mix(c*(1.-wh.z),mix(mix(uDim,uLight,.42),uLight,smoothstep(0.,1.,wh.y))*(1.-.12*shade)/* SAND-20: in the island's own light, soft and bright */,wh.x);}
// a thin sheet ends in fingers that draw back, it does not fade where it lies
float filmDepth(vec2 p,float d){return d-(.007*noise(p*vec2(6.,2.2))+.03*(1.-smoothstep(.25,.7,abs(HI.y-p.y))))*(1.-smoothstep(.01,.04,d));}/* and none is left on the plot's own back rim */
// n = the wave's own slope, nr = with the small ripples; L = metres of water the eye looks through; under = the lit sand there
vec3 seaLook(vec2 bed,float d,float L,vec3 n,vec3 nr,vec3 view,vec3 under,float shade,vec3 white,float silt){
 under*=1.+vec3(.2,.205,.195)*(caustic(bed)-.12)*smoothstep(.03,.14,d)*exp(-d*2.2)*(1.-.8*shade);
 vec3 c=throughWater(under,L,silt,bed);
 c*=1.+.42*clamp(dot(n,uSun)-uSun.y,-.05,.16)*smoothstep(.05,.2,d)*(1.-.7*smoothstep(.3,.9,d));// a wave's two sides
 if(gCrest>0.){/* the crest: thin water with the sun behind it, light turquoise at the top, one side bright, the other in its own shade */
  c=mix(c,min(uSeaCol*vec3(1.05,1.2,1.15),1.),.5*gCrest);c*=1.+gCrest*clamp(1.1*(dot(n,uSun)-uSun.y),-.3,.2);}
 float low=1.-max(dot(nr,view),0.);c=mix(c,uSky,.025+.72*low*low*low*low);// the sky, only where the eye skims the water
 // glints: small sparks where a ripple faces the sun, never a pane
 float spec=dot(reflect(-uSun,nr),view);if(spec>.93){spec=pow(spec,120.)*texture2D(uLace,bed*vec2(.9,1.3)+uTime*vec2(.05,-.07)).a;c+=.34*uLight*smoothstep(.0,.8,spec)*(1.-shade);}
 // SAND-20: the island's sea has small light ticks that come and go on its skin
 if(d>.05){vec2 s=(bed+.15*nr.xz)*vec2(1.7,4.6),i=floor(s);float h=hash(i);if(h>.86){float a=fract(uTime*.3+h*37.);s=fract(s)-.5-.3*vec2(hash(i+5.)-.5,hash(i+9.)-.5);c+=.22*uLight*smoothstep(.3,.05,abs(s.x))*smoothstep(.16,.04,abs(s.y+.25*s.x*s.x))*smoothstep(0.,.2,a)*smoothstep(.55,.2,a)*smoothstep(.05,.2,d)*(1.-.7*shade);}}
 // SAND-15: by night the moon lays a path over the sea towards the eye: short bright dashes across it that come and go, close in the middle, few at its sides
 if(uDay<.72){vec2 a=normalize(uEye.xz-vec2(8.,1.5)),g=vec2(bed.x*a.y-bed.y*a.x,dot(bed,a)+.5*d);float o=(view.x*a.y-view.z*a.x)/max(length(view.xz),.01)+.5*nr.x*a.y,w=exp(-o*o*mix(95.,22.,smoothstep(17.,6.,length(uEye.xz-bed)))/* it widens towards the eye */)*smoothstep(.72,.62,uDay)*smoothstep(.02,.15,d)*(.5+.5*smoothstep(.25,.7,noise(g*vec2(.7,1.5)+vec2(3.,uTime*.35))+.5*n.z))/* and breaks up where waves pass */;
  if(w>.02){g.x+=.9*noise(g*vec2(.6,2.3));float s=noise(g*vec2(4.2,16.)+vec2(uTime*.23,uTime*.8))*.6+noise(g*vec2(7.3,21.)-vec2(uTime*.4,uTime*1.1))*.4;c+=vec3(.8,.9,1.)*(1.-shade)*(.11*w+(.03+.1*noise(g*vec2(1.3,3.1)+uTime*.2))*smoothstep(.84-.3*w,.97-.28*w,s)*min(1.,w*1.5));}}
 return foamOn(c,white,shade);}
`;
const VERT_HEAD=/* glsl */`
varying vec3 vPos;varying vec3 vWorld;
`+FIELD;
/** SAND-4: the shadow texture (sandShade.ts) */
export const SHADE_VERT=/* glsl */`varying vec2 vAt;void main(){vAt=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const SHADE_FRAG=/* glsl */`
precision highp float;
uniform vec3 uSun;uniform vec2 uGoalAt;varying vec2 vAt;
`+FIELD+/* glsl */`
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){vec2 p=LO+vAt*(HI-LO),dir=normalize(uSun.xz);float rise=.66*(uSun.y/length(uSun.xz)-.1*dir.y)/* Dec 22: as long as the same castle's shadow on the island, seen from the same camera (its battlements and flags throw too, and the beach falls away) */,h=-9.,far=0.;
 for(int i=0;i<18;i++){/* Dec 22: steps grow, out to 2.1 m: a tower's shadow was cut off at 1.1 m, half as long as on the island */float n=float(i),s=.05+.06*n+.0036*n*n,b=builtAt(p+dir*s)-rise*s;if(b>h){h=b;far=s;}}
 // the goal: its posts and its bar
 vec2 l=uGoalAt+vec2(-.9,.1),r=uGoalAt+vec2(.9,.1),t=-dir*.7/rise;float d=min(min(seg(p,l,l+t),seg(p,r,r+t)),seg(p,l+t,r+t));
 gl_FragColor=vec4(h,far,.6*(1.-smoothstep(.03,.1,d)),1.);}`;
export const SAND_VERT=VERT_HEAD+/* glsl */`
#ifdef PHYS
varying vec2 vRise;/* the untouched beach's own slope: worked out a corner, not a pixel */
#endif
void main(){
#ifdef PHYS
 {float g=groundAt(position.xz);vRise=vec2(groundAt(position.xz+vec2(.1,0.))-g,groundAt(position.xz+vec2(0.,.1))-g)*10.;}
#endif
 vec3 p=vec3(position.x,sandH(position.xz),position.z);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SAND_FRAG=COMMON+/* glsl */`
#ifdef PHYS
varying vec2 vRise;
#endif
void main(){dissolve();
 vec2 p=vPos.xz;float px=length(fwidth(vPos));vec4 f=fieldAt(p);
#ifdef PHYS
 if(f.g>.06){gl_FragColor=vec4(uSandCol*.6*uLight,1.);return;}/* SAND-12: under water: the water draws the sand it lets through itself, this is never seen. Saves half of a flooded picture */
#endif
#ifdef DETAIL
 vec4 dd=detailAt(p);float built=dd.r,pk=dd.g,fresh=dd.a,e=mix(.11,uDCell,smoothstep(.3,.6,pk));e=mix(uDCell,e,smoothstep(.02,.1,built));/* loose piles are lit round */
#else
 float e=uCellM,built=builtAt(p),pk=1.,fresh=0.;
#endif
#ifdef PHYS
 e=mix(e,uDCell*1.3,smoothstep(-.02,-.06,built));float bL=builtAt(p-vec2(e,0.)),bR=builtAt(p+vec2(e,0.)),bD=builtAt(p-vec2(0.,e)),bU=builtAt(p+vec2(0.,e));
 vec3 n=normalize(vec3(bL-bR-2.*e*vRise.x,2.*e,bD-bU-2.*e*vRise.y));
#else
 vec3 n=normalize(vec3(sandH(p-vec2(e,0.))-sandH(p+vec2(e,0.)),2.*e,sandH(p-vec2(0.,e))-sandH(p+vec2(0.,e))));
#endif
 vec3 view=normalize(uEye-vPos);
 // SAND-20: what a wave leaves of a wall is plain smooth wet sand in soft rounded slumps, with a few larger crumbs at its foot only (a fine crumble all over looked like fur)
 float worn=smoothstep(.03,.1,built)*(1.-smoothstep(.35,.65,pk));if(worn>.01)n=normalize(n+vec3(noise(p*2.6)-.5,0.,noise(p*2.6+31.)-.5)*.1*worn);
 float foot=smoothstep(.015,.035,built)*(1.-smoothstep(.07,.12,built))*(1.-smoothstep(.35,.65,pk))*smoothstep(.985,.95,n.y)*(1.-smoothstep(.012,.03,px));if(foot>.01){vec2 q=p*7.,i=floor(q);float h=hash(i+2.7);if(h>.8){vec2 o=fract(q)-.35-.3*vec2(hash(i+5.1),hash(i+8.3));float r=.16+.8*(h-.8);n=normalize(n+vec3(o.x,0.,o.y)/r*.55*foot*smoothstep(r,r*.7,length(o)));}}
 vec3 c=sandLook(p,n,f.b,shadeAt(p,built),built,view,pk,fresh,px)*cool(contact(p,built));
#ifdef PHYS
 {/* a trench: a damp browner floor, darker sides, a light crumbly lip */float pit=smoothstep(.03,.15,-built),lip=smoothstep(.015,.07,-min(min(bL,bR),min(bD,bU)))*(1.-pit);
  if(pit+lip>.01){c=mix(c,c*vec3(.86,.82,.8),.8*pit);c*=1.+.12*lip*(.5+noise(p*19.))-.3*pit*(1.-n.y);}}
#endif
#ifdef SURFACE
 // the film the water leaves is a mirror of the sky until it sinks in; the front that comes throws a soft shadow before it
#ifdef PHYS
 float film=clamp(1.+1000.*f.g,0.,1.)*smoothstep(.72,.97,f.b);/* SAND-17: only on sand that is really wet: before a wave that climbs dry sand it drew a pale string */
#else
 float film=smoothstep(.78,.99,f.b);
#endif
 film*=1.-smoothstep(.05,.2,built);
#ifdef BAR
 float sea=p.y>9.5?.55:-.55;
#else
 const float sea=-.55;
#endif
 if(film>.14)c=gloss(c,p,n,view,film,.36+.32*(smoothstep(0.,.12,fieldAt(p+vec2(.25,sea)).g)+smoothstep(0.,.12,fieldAt(p+vec2(-.3,sea*1.7)).g)));
 /* SAND-17: the shadow of the water that comes: as long as its crest is high */
 {vec2 s=normalize(uSun.xz);vec4 b=fieldAt(p+s*.45);if(b.g>.01||f.b>.9){vec4 a=fieldAt(p+s*.12);c*=1.-.3*max(smoothstep(.0,.26,(a.r-vPos.y-.09)*step(.01,a.g)*step(a.a,.3)),smoothstep(.0,.4,(b.r-vPos.y-.34)*step(.01,b.g)*step(b.a,.3)));}}
 // what foam leaves on the sand: a faint broken lace that thins out where it lies. One read: no dashes, no hard edge
 vec4 fo=texture2D(uFoam,UV(p));if(fo.g>.03&&built<.3&&f.g<.003){vec3 t=texture2D(uLace,p/3.7).rgb;float o=1.05-.75*min(fo.g,1.);
  c=mix(c,vec3(.97,.98,.97)*uLight,smoothstep(o-.1,o+.25,t.r)*smoothstep(.03,.5,fo.g)*.42*(1.-smoothstep(.02,.07,built))*smoothstep(.9,.975,n.y));}
#endif
 gl_FragColor=vec4(c,1.);}`;
// the water's skin lies on the sand where there is none (and is cut away there per pixel), so no edge ever follows the mesh
export const WATER_VERT=VERT_HEAD+/* glsl */`
void main(){vec2 q=position.xz;vec4 f=fieldAt(q);float h=sandH(q);vec3 p=vec3(q.x,f.g>.0002?max(f.r,h)+.012:h-.2,q.y);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const WATER_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;vec4 f=fieldAt(p);float h0=sandH(p),hump=humpOf(f,h0);f.r-=hump;gCrest=smoothstep(.03,.3,hump);float d=filmDepth(p,depthOver(f,h0));
 if(d<.003)discard;
 float px=length(fwidth(p)),e=max(uCellM*1.5,.24);vec3 view=normalize(uEye-vPos),fw=flowAt(p);
 vec4 fl=fieldAt(p-vec2(e,0.)),fr=fieldAt(p+vec2(e,0.)),fu=fieldAt(p-vec2(0.,e)),fd=fieldAt(p+vec2(0.,e));vec2 rip=ripple(p)*smoothstep(.01,.12,d);
 vec2 fall=vec2(fl.r-fr.r,fu.r-fd.r);
#ifdef PHYS
 {float s=length(fall)/(2.*e);fall/=1.+s*s*18.;}/* SAND-9: a standing step in the backwash is a soft fold, not a dark crack */
#endif
 vec3 n=normalize(vec3(fall.x,2.*e,fall.y));n.xz+=swellLines(p,d);n=normalize(n);vec3 nr=normalize(n+vec3(rip.x,0.,rip.y)*.16);
 float away=(d-.003)/max(length(vec2(fl.g-fr.g,fu.g-fd.g))/(2.*e),.035);
 // the sand under it, where the bent ray meets it
 vec3 bed=bedUnder(p,f.r,view,(n.xz+rip*.22)*.3);vec2 q=bed.xy;bed.z=max(bed.z,d*.5);/* its colour follows the water a little further round: no hard line where a wave steps down */gLift=smoothstep(.02,.18,f.r-uSea)*smoothstep(-.4,-.06,h0-uSea);float lift=1.-.42*gLift;/* SAND-17: water a wave throws up the beach is clear: sand, light lines and drowned walls show through it; the sea at rest is as it was */float deep=mix(bed.z,.25*(fl.g+fr.g+fu.g+fd.g),.55*smoothstep(.05,.3,d));deep=max(deep,.55*(uSea-f.r+d))*lift;/* the drained sea bed keeps the sea's tint: no bare brown patches with an edge */float b0=builtAt(q),soft=smoothstep(.04,.2,bed.z),e2=mix(uCellM*.4,.13,soft);/* SAND-21: a drowned wall is seen soft: its steep side stepped cell by cell into a comb of dark teeth */if(soft>0.)b0=mix(b0,.25*(builtAt(q+vec2(.09,.04))+builtAt(q+vec2(-.04,.09))+builtAt(q-vec2(.09,.04))+builtAt(q-vec2(-.04,.09))),soft);float b=max(b0,0.),pk=1.;
#if defined(DETAIL)||defined(PHYS)
 pk=detailAt(q).g;
#endif
 vec3 ns=normalize(vec3(builtAt(q-vec2(e2,0.))-b0,e2,builtAt(q-vec2(0.,e2))-b0-.1*e2));float sh=shadeAt(q,b0);
#ifdef SURFACE
 vec4 fo=texture2D(uFoam,UV(p));
#else
 vec4 fo=vec4(f.a,f.a,0.,0.);
#endif
 fo.rg*=SEAWARD(p);// the sim holds the first metres as open sea
 vec2 fall2=vec2(fl.g-fr.g,fu.g-fd.g);float adv=dot(fw.xy,fall2)/max(length(fall2),1e-4);
 vec3 white=whiteAt(fo,p-fo.ba,d,away,px,adv,n),c=seaLook(q,bed.z*lift,pathOf(deep,view),n,nr,view,sandLook(q,ns,2.+smoothstep(.0,.12,bed.z),sh*.75,b,view,pk,0.,px+.03*smoothstep(.3,.6,bed.z)/* no single grains under half a metre of sea */),sh*.5,white,fw.z);
 gl_FragColor=vec4(gloss(c,p,n,view,.8*(1.-smoothstep(.004,.05,d)),.35),1.);
#ifdef PHYS
 gl_FragColor.a=max(smoothstep(.003,.04,d)*smoothstep(0.,.13,away)/* SAND-17: the last hand's breadth fades into the sand, no lip */,white.x);/* SAND-12: the last of a puddle fades out into the wet sand under it, no outline */
#endif
}`;
// beside the plot: q = where this place looks into the plot (mirrored at the side, at most 3 m in, moved along the front's own slope)
const OUTER_SEA=/* glsl */`
vec2 insideOf(vec2 p){vec2 a=LO,b=HI;float o=max(max(a.x-p.x,p.x-b.x),0.),s=3.*(1.-exp(-o/3.));return vec2(p.x<a.x?a.x+s:p.x>b.x?b.x-s:p.x,clamp(p.y-2.*s*(p.x<a.x?uEdge.x:uEdge.y),a.y,b.y));}
// while the Wave button is held the far sea gathers: a long hump out there grows and creeps in
float swellAt(vec2 p){p.y=SY(p);float c=-4.6+1.9*uSwell+.4*sin(p.x*.23+.8),u=(p.y-c)/(1.3+.3*sin(p.x*.31));return uSwell*.62*exp(-u*u)*(.85+.15*sin(p.x*.4+2.));}
float outerDepth(vec2 p,vec4 f,float h,float hq){float sy=SY(p),lv=mix(uSea,f.r,exp(min(sy,0.)/3.5))+(sy<0.?swellAt(p):0.),back=INLAND(p);
 return mix(depthOver(f,hq),lv-h,smoothstep(.08,.3,f.g))-.05*back;}
`;
export const OUTER_VERT=VERT_HEAD+OUTER_SEA+/* glsl */`
void main(){vec3 p=position;vec2 q=insideOf(p.xz);float h=slopeAt(p.xz),d=outerDepth(p.xz,fieldAt(q),h,slopeAt(q));p.y=h+max(d,0.)+(d>.002?.012:.002);
 if(p.x>LO.x+.01&&p.x<HI.x-.01&&p.z>LO.y+.01&&p.z<HI.y-.01)p.y-=3.;// under the plot: the plot's own meshes cover it
 vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const OUTER_FRAG=COMMON+OUTER_SEA+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz,q=insideOf(p);if(min(min(p.x-LO.x,HI.x-p.x),min(p.y-LO.y,HI.y-p.y))>.05)discard;/* the skirt under the plot's rim closes the seam, no more */
vec4 f=fieldAt(q);float hp=slopeAt(p),hq=slopeAt(q),hump=f.g>.02&&SY(p)>-9.?humpOf(f,hq+builtAt(q))*exp(min(SY(p),0.)/3.5):0.,d=outerDepth(p,f,hp,hq)-hump;f.r-=hump;gCrest=smoothstep(.03,.3,hump);d=min(d,filmDepth(p,d));float px=length(fwidth(p)),e=uCellM*1.5;
 // the rim: sand fades into the island's own beach within 8.5 m, the sea goes on to the edge of the picture (SAND-6: the island's shallows
 // and beach showed through as a pale haze in the far corner). Inland it ends within 4.5 m: the railway runs 5 m behind two of the beaches
 float far=smoothstep(.0,.05,d)*(1.-smoothstep(4.,8.,SY(p)+LO.y)),side=max(max(LO.x-p.x,p.x-HI.x),0.);
#ifdef PHYS
#define RIM vec2(.2,1.6)
#else
#define RIM vec2(1.8,4.5)
#endif
 float a=(1.-smoothstep(mix(mix(3.5,18.,uAlone),22.,far),mix(mix(8.5,28.,uAlone),32.,far),side))*(1.-smoothstep(mix(RIM.x,10.,uAlone),mix(RIM.y,12.8,uAlone),INLAND(p)))*(1.-smoothstep(28.,44.,-SY(p)-LO.y));if(a<.004)discard;
 vec3 view=normalize(uEye-vPos),n=normalize(vec3(0.,1.,-.1)),c;
#ifdef SURFACE
 vec4 fo=texture2D(uFoam,UV(q));if(p.x<LO.x||p.x>HI.x)fo.b=-fo.b;
#else
 vec4 fo=vec4(f.a,f.a,0.,0.);
#endif
 fo.rg*=SEAWARD(q);
 if(d>.003){float flip=p.x<LO.x||p.x>HI.x?-1.:1.,sy=SY(p);vec4 fl=fieldAt(q-vec2(e,0.)),fr=fieldAt(q+vec2(e,0.)),fu=fieldAt(q-vec2(0.,e)),fd=fieldAt(q+vec2(0.,e));
  vec2 rip=ripple(p)*smoothstep(.01,.12,d);float k=exp(min(sy,0.)/2.);vec2 fall=vec2((fl.r-fr.r)*flip*k,(fu.r-fd.r)*k+(sy<0.?(swellAt(p-vec2(0.,e))-swellAt(p+vec2(0.,e))):0.));
#ifdef PHYS
  {float s=length(fall)/(2.*e);fall/=1.+s*s*18.;}/* SAND-20: folded exactly as the plot folds its own (WATER_FRAG): without it the crest's shaded side was a dark wedge from the plot's edge on */
#endif
  vec3 nw=normalize(vec3(fall.x,2.*e,fall.y));
  float away=(d-.003)/max(length(vec2(fl.g-fr.g,fu.g-fd.g))/(2.*e),.035),L=pathOf(d,view)+.16*max(-sy-.5,0.)/* the open sea falls away: bluer and bluer */;L=max(L,.6*(uSea-f.r+d));gLift=smoothstep(.02,.18,f.r-uSea)*smoothstep(-.4,-.06,hp-uSea);L*=1.-.42*gLift;vec3 fw=flowAt(q);
  nw.xz+=swellLines(p,d);nw=normalize(nw);
  vec2 bed=p-(view.xz/max(view.y,.3)*BEND-(nw.xz+rip*.22)*.3)*d;
  c=seaLook(bed,d,L,nw,normalize(nw+vec3(rip.x,0.,rip.y)*.16),view,sandLook(bed,n,2.+smoothstep(.0,.12,d),0.,0.,view,0.,0.,px+.03*smoothstep(.3,.6,d)),0.,whiteAt(fo,p-fo.ba,d,away,px,fw.y,nw),fw.z);}
 else c=sandLook(p,n,f.b,0.,0.,view,0.,0.,px);
 // the rim fades into the island's own beach and sea
 gl_FragColor=vec4(c,a);}`;
// SAND-4: towers. The drum is a mesh (a height field cannot draw a clean one), its sand is sandLook, as the walls'
const DRUM_AT=/* glsl */`
// a drum is drawn a hand nearer than it is, so the corners of the sand's mesh do not bite into its foot (TOWER_FRAG cuts it along the smooth sand)
vec4 drumAt(vec4 w,float k){vec4 a=projectionMatrix*viewMatrix*w,b=projectionMatrix*viewMatrix*vec4(w.xyz+normalize(cameraPosition-w.xyz)*.09*k,1.);a.z=b.z/b.w*a.w;return a;}
`;
export const DRUM_VERT=DRUM_AT+/* glsl */`
varying vec3 vPos;varying vec3 vWorld;varying vec3 vN;
void main(){
 mat4 m=mat4(1.);
 #ifdef USE_INSTANCING
 m=instanceMatrix;
 #endif
 vec3 q=(m*vec4(position,1.)).xyz,c=m[3].xyz;mat3 r=mat3(m);
 vN=normalize(r*(normal/vec3(dot(r[0],r[0]),dot(r[1],r[1]),dot(r[2],r[2]))));
 // patted by hand: no edge is quite even, no two towers are the same
 float a=sin(q.x*21.+q.z*13.+c.x*5.)+sin(q.z*27.-q.y*17.+c.z*3.),b=sin(q.x*17.-q.z*23.+c.z*7.);
 q.xz+=normalize(q.xz-c.xz+1e-4)*a*.006;q.y+=b*.009;
 vPos=q;vec4 w=modelMatrix*vec4(q,1.);vWorld=w.xyz;gl_Position=drumAt(w,1.);}`;
export const TOWER_FRAG=COMMON+/* glsl */`
varying vec3 vN;
void main(){dissolve();
 vec2 p=vPos.xz;float built=vPos.y-slopeAt(p),px=length(fwidth(vPos));vec3 n=normalize(vN);
 float e=vPos.y*19.,g=1.-smoothstep(.006,.02,px);n=normalize(n+.22*g*vec3(noise(vec2(p.y*17.,e))-.5,0.,noise(vec2(p.x*17.,e+5.))-.5));
 vec2 out1=normalize(vN.xz+1e-4);float wet=fieldAt(p).b,foot=vPos.y-sandH(p+out1*.1);if(foot<.0&&abs(n.y)<.5&&dot(vN,vN)<1.2)discard;
 wet=max(wet,fieldAt(p+normalize(n.xz+1e-4)*.16).b*(1.-smoothstep(.02,.22,foot+.06*noise(p*9.))));// damp climbs into its foot
 gl_FragColor=vec4(sandLook(p,n,wet,shadeAt(p,built),max(built,.15),normalize(cameraPosition-vWorld),1.,0.,px)*cool(contact(p,built)*(1.-.12*(1.-smoothstep(0.,.1,foot)))),1.);}`;
// Props: towers, flags, the goal, the ball. Below the water they are drawn over it, tinted like the sand there: the vertex is bent up as the
// sand is, and only its depth is moved to the water's surface on the same line of sight, so waves in front still cover it.
export const PROP_VERT=VERT_HEAD+/* glsl */`
uniform vec3 uSun;uniform mat4 uToPlot;uniform float uProp;
varying vec3 vCol;varying float vL;
void main(){
 mat4 m=modelMatrix;
 #ifdef USE_INSTANCING
 m=m*instanceMatrix;
 #endif
 vec3 c=vec3(1.);
 #ifdef USE_COLOR
 c=color;
 #endif
 #ifdef USE_INSTANCING_COLOR
 c=c.r<0.?abs(c):c*instanceColor;/* SAND-20: a negative red = this part keeps its own colour (a flag's pole) */
 #endif
 vCol=c;vec3 n=normalize(mat3(m)*normal);vL=max(dot(n,normalize(mat3(modelMatrix)*uSun)),0.);
 vec4 w=m*vec4(position,1.);vWorld=w.xyz;vPos=(uToPlot*w).xyz;gl_Position=projectionMatrix*viewMatrix*w;
 if(uProp>.5){vec4 f=fieldAt(vPos.xz);float under=f.r-vPos.y;
  if(f.g>.01&&under>0.){float up=under*(1.-BEND);w.y+=up;gl_Position=projectionMatrix*viewMatrix*w;
   vec4 s=projectionMatrix*viewMatrix*mix(w,vec4(cameraPosition,1.),clamp(((under-up)*.93+.06)/max(cameraPosition.y-w.y,.5),0.,.9)/* SAND-20: just over the water's skin, and what lies deeper stays behind what lies higher */);gl_Position.z=s.z/s.w*gl_Position.w;}}}`;
/** SAND-9 (the wide engine): a tower's drum lies ON the sand that carries it. Every corner goes down with the sand below it, the side the water
 * gnawed draws in, battlements round off first, and where the sand has gone the drum is under the sand's own surface: what is left to see is the
 * sand. Untouched, it is the drum exactly, so there is no moment at which one is swapped for the other. */
export const TOWER_VERT=VERT_HEAD+DRUM_AT+/* glsl */`
varying vec3 vN;
void main(){
 vec4 q=instanceMatrix*vec4(position,1.);float S=length(instanceMatrix[0].xyz);/* SAND-24: 1, a small tower .65 */vec2 c=instanceMatrix[3].xz,a=q.xz-c;float r=length(a),foot=instanceMatrix[3].y,top=foot+instanceMatrix[1].y,g=groundAt(c);
 vec2 e=r>1e-4?a/r:vec2(0.);a+=e*.006*(sin(q.x*21.+q.z*13.+c.x*5.)+sin(q.z*27.-q.y*17.+c.y*3.));/* patted by hand: no edge is quite even */if(position.y>1.001){float t=floor(atan(position.x,position.z)/1.0471976+.5)*1.0471976;e=vec2(sin(t),cos(t));r=.31*S;}/* a battlement sinks as one piece, never as fins *//* the core, and the rim with some slack: the field's cells are 5-8 cm */float rs=position.y>1.001?.42*S:r,lim=min(sandH(c+e*min(rs*.4,.15*S))+.04,sandH(c+e*min(rs*.62,.25*S))+.2*S),gone=top-lim;{float s=.24*S*smoothstep(.5,.78,gone/max(.1,top-g));lim-=s;gone+=s;}/* most of it gone: the drum leaves the rest to the sand, a soft mound with no rim */
 // the side: how much sand is left at its middle radius, against a whole drum
 float side=builtAt(c+e*.33*S),whole=min(.44*S,max(.05,top-.04-g)),thin=r>.02?smoothstep(.17,.42,(whole-side)/S)*smoothstep(.0,.05,r):0.;
 q.xz=c+a*(1.-.34*thin);
 float body=min(q.y,top),crown=max(0.,q.y-top)*(1.-smoothstep(.015,.09,gone));
 q.y=min(body,lim-.07*smoothstep(.03,.16,gone))+crown;
 /* SAND-12: once one side has gone, the whole drum gives way to the sand's own surface, or its other half stands there as a thin shell */{float full=min(.5*S,max(.05,top-.04-g)),R=.3*S,l=min(min(builtAt(c+vec2(R,0.)),builtAt(c-vec2(R,0.))),min(builtAt(c+vec2(0.,R)),builtAt(c-vec2(0.,R)))),m=smoothstep(.06,.2,(full-l)/S);q.y=mix(q.y,min(q.y,sandH(q.xz)-.06-.6*smoothstep(.7,1.,m)),m);gone=max(gone,m*.2);}
 vec3 n=normalize(mat3(instanceMatrix)*normal);float k=smoothstep(.02,.12,gone);
 if(k>0.){float d=.09;vec2 p=q.xz;n=normalize(mix(n,normalize(vec3(sandH(p-vec2(d,0.))-sandH(p+vec2(d,0.)),2.*d,sandH(p-vec2(0.,d))-sandH(p+vec2(0.,d)))),k));}
 vN=n*(1.+4.*smoothstep(.0,.05,gone));/* longer = worn: TOWER_FRAG cuts nothing out of it */// SAND-4's sand (TOWER_FRAG) lights it and wets its foot
 vec4 w=modelMatrix*vec4(q.xyz,1.);vPos=q.xyz;vWorld=w.xyz;gl_Position=drumAt(w,1.-smoothstep(.0,.06,gone));/* a worn drum lies under its sand */}`;
export const PROP_FRAG=COMMON+/* glsl */`
uniform float uProp;
varying vec3 vCol;varying float vL;
void main(){dissolve();
 float b=.5*smoothstep(.0,.3,vL)+.5*smoothstep(.2,.6,vL);// soft: a round thing shades round
 vec3 c=mix(mix(vCol,vec3(dot(vCol,vec3(.2126,.7152,.0722))),.55)*uDim,vCol*uLight,b);/* SAND-20: in the shade a thing gives most of its own colour up to the island's (comicLook.ts: wash) */
 if(uProp>.5){vec2 p=vPos.xz;vec4 f=fieldAt(p);float d=f.r-vPos.y;
  if(f.g>.01&&d>0.){if(vPos.y<sandH(p)-.01)discard;/* in the sand */
   vec3 view=normalize(uEye-vPos);p+=view.xz/max(view.y,.3)*BEND*d;/* where the line of sight enters the water */
   c=throughWater(c,pathOf(d,view),flowAt(p).z,p);
#ifdef SURFACE
   vec4 fo=texture2D(uFoam,UV(p));c=foamOn(c,whiteAt(fo,p-fo.ba,d,9.,length(fwidth(p)),0.,vec3(0.,1.,0.)),0.);
#endif
  }}
 gl_FragColor=vec4(c,1.);}`;
