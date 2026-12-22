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
import {GROUND_GLSL} from './sandDetail';
import {PHYS_GROUND_GLSL} from './sandPhysicsCore';/* SAND-9: `PHYS` = the wide GPU engine (sandEnginePhysics.ts): uField holds level, depth, wet, built; uPack how packed; uArea its rectangle */

const FIELD=/* glsl */`
uniform sampler2D uField,uDetail,uRaw,uFoam,uFlow;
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
 vec4 v=texture2D(uFlow,UV(p));return vec3(v.rg,1.-exp(-v.a*140.));
#elif defined(SURFACE)
 vec4 v=texture2D(uFlow,p/uPlot);return vec3(v.rg,1.-exp(-v.b*14.));
#else
 return vec3(0.);
#endif
}
#define BEND .75 /* a ray is bent this much steeper under water: what lies below is shifted by the depth */
// the water's depth over sand of height h: its level, but never more than about its own depth (a thin sheet ends where it ends)
float depthOver(vec4 f,float h){return f.g<.0015?0.:min(f.r-h,f.g*1.8);}
`;
const COMMON=/* glsl */`
#ifdef PHYS
#define SEAWARD(p) smoothstep(uArea.y+1.6,uArea.y+2.6,(p).y)
#else
#define SEAWARD(p) smoothstep(2.2,2.8,(p).y)
#endif
precision highp float;
uniform vec2 uCell;      // one field texel in uv
uniform float uWetTo,uAppear;
uniform vec3 uSandCol,uSeaCol,uSun;
varying vec3 vPos;       // plot metres
varying vec3 vWorld;
`+FIELD+/* glsl */`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void dissolve(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;}
// SAND-4: soft steps: with hard ones a low rim of dug sand drew a dark scratch along the moat
float bands(float l){return .7+.16*smoothstep(.08,.34,l)+.14*smoothstep(.3,.58,l)+.07*smoothstep(.72,.96,l);}
// in the shade of what is built: h = metres over the untouched slope, softer with the distance
float shadeAt(vec2 p,float h){vec2 dir=normalize(uSun.xz);float rise=uSun.y/length(uSun.xz)-.1*dir.y,sh=0.;
 for(int i=0;i<5;i++){float s=i==0?.09:i==1?.2:i==2?.38:i==3?.64:1.;sh=max(sh,smoothstep(.0,.05+.07*s,builtAt(p+dir*s)-(h+rise*s)-.03));}return sh;}
// sand seen from above: p plot xz, n its normal, wet 0..1 (1 = the water is there or has just left; dry after 30 s), shade 0..1 (in the
// sun shadow), built = metres above the beach, pk = packed 0..1, fresh = moved in the last second, px = metres a pixel covers
vec3 sandLook(vec2 p,vec3 n,float wet,float shade,float built,vec3 view,float pk,float fresh,float px){
 float b=smoothstep(.03,.14,built),l=max(dot(n,uSun),0.)*(1.-shade*mix(.85,.4,b*(1.-smoothstep(.3,.6,pk))));
 vec3 c=uSandCol*mix(vec3(1.),vec3(1.03,.97,.88),b);
 // grains fade out before they get smaller than a pixel (no shimmer when the camera moves)
 float k1=1.-smoothstep(.006,.016,px),k2=1.-smoothstep(.003,.008,px),k3=1.-smoothstep(.007,.02,px);
 vec2 gp=p*26.,gi=floor(gp);float gh=hash(gi),gd=length(fract(gp)-.25-.5*vec2(hash(gi+3.1),hash(gi+7.7))),line=smoothstep(.02,.12,wet)*(1.-smoothstep(.25,.6,wet)),
  sp=step(.984-.1*line,gh)*smoothstep(.2,.1,gd),sh2=step(.996,hash(gi+11.3))*smoothstep(.16,.08,gd);
 c*=.965+.07*mix(.5,noise(p*42.),k1)+.04*(noise(p*97.)-.5)*k2*(1.+2.*fresh)+.035*(noise(p*3.1)-.5);
 c*=1.-(.14*(1.-wet)+.2*line)*sp*k3;c+=vec3(.1,.09,.07)*sh2*(1.-wet)*k3;// line: the grains the water leaves at its highest mark
 c*=1.-.05*b*pk*smoothstep(.5,.56,fract(built*12.));// packed sand shows its layers
 c*=1.-.07*fresh;
 // light and shade: warm in the sun, cooler in the shade
 // loose sand (piles, slumped mounds) is soft: its light has no bands and its far side is never black
 float loose=b*(1.-smoothstep(.3,.6,pk)),lit=mix(bands(l),.74+.32*smoothstep(0.,1.,l),loose);c*=mix(vec3(.66,.66,.76),vec3(1.),smoothstep(.7,.9,lit))*max(lit,.84);
 // wet: dark as the water passes, dry again in about ten seconds, in blotches; a faint damp stays; a film shines where it has just left
 float up=clamp((slopeAt(p)+built-uSea-.05)*1.7,0.,1.),we=wet>1.5?1.:smoothstep(0.,1.,(wet-.5-.17*up*(1.-smoothstep(.93,1.,wet)))*2.1-.3*noise(p*1.7)+.06);/* the beach dries from the top down */
 c*=mix(vec3(1.),vec3(.79,.75,.7),clamp(we+.12*smoothstep(.1,.7,wet),0.,1.));
 float film=wet>1.5?0.:smoothstep(.8,.98,wet),sheen=pow(max(dot(reflect(-uSun,n),view),0.),14.)*film*(1.-shade);
 return mix(c,vec3(.72,.86,.93),film*(.05+.5*pow(1.-max(dot(n,view),0.),3.)))+vec3(.8,.92,1.)*sheen*.2;}/* glossy while the water has only just left */
// ---- the sea: one look for the plot's water and the sea round it
vec2 ripple(vec2 p){vec2 q=vec2(p.x*.6,p.y);return vec2(noise(q*2.3+vec2(uTime*.35,uTime*.2))-.5,noise(q*2.3+vec2(7.,uTime*.5))-.5+.35*(noise(q*6.+vec2(3.,uTime*.7))-.5));}
float caustic(vec2 p){vec2 q=p*2.5+vec2(uTime*.14,uTime*.1);q+=.9*vec2(noise(q*1.3+uTime*.16),noise(q*1.3+9.-uTime*.14));float a=1.-abs(2.*noise(q*1.6)-1.),b=1.-abs(2.*noise(q*1.6+17.3)-1.);return smoothstep(.72,1.,a*.62+b*.5);}
// foam lace on a jittered grid: x = distance to the nearest cell's middle (round holes), y = to the nearest cell wall (0 on the wall)
vec2 lace(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+vec2(hash(i+g),hash(i+g+19.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}a=sqrt(a);return vec2(a,sqrt(b)-a);}
// the swell between the waves: long low lines that roll in from the deep and die in the shallows. The slope they add along x, z
vec2 swellLines(vec2 p,float d){float bend=1.6*noise(p*vec2(.16,.1)+vec2(uTime*.02,3.)),y=p.y+2.*bend,a=y*1.9-uTime*1.25,b=y*3.1-uTime*1.7+2.*bend;
 return vec2(.25,1.)*(-cos(a)*(.6+.4*sin(a))*.13-cos(b)*.05)*smoothstep(.15,.6,d)*(.35+.9*noise(p*vec2(.22,.5)+vec2(5.,-uTime*.55)));}
// where the bent ray through surface point p (water level lv) meets the sand. x, y = the place, z = the water's depth over it
vec3 bedUnder(vec2 p,float lv,vec3 view,vec2 rip){vec2 k=view.xz/max(view.y,.3)*BEND-rip,q=p;float t=lv-sandH(p);for(int i=0;i<3;i++){q=p-k*t;t=mix(t,max(lv-sandH(q),0.),.75);}return vec3(p-k*t,t);}
float pathOf(float d,vec3 view){float k=length(view.xz)/max(view.y,.3)*BEND;return d*sqrt(1.+k*k);}
// c seen through L metres of water: red goes first, then the water's own turquoise takes over, blue only in the deep. silt 0..1 = clouded by sand
vec3 throughWater(vec3 c,float L,float silt){
 vec3 turq=mix(uSeaCol,vec3(.2,.85,.95),.75),deep=uSeaCol*vec3(.45,.74,.98),S=mix(turq,deep,1.-exp(-max(L-.8,0.)*.6));
 c=mix(c*mix(vec3(1.),vec3(1.1,1.12,1.32),smoothstep(0.,.18,L))*exp(-vec3(1.4,.24,.03)*L),S,1.-exp(-L*L*1.15/(L+.35)))/* the first hand's breadth stays clear */;return mix(c,uSandCol*vec3(.8,.79,.74),silt*(1.-exp(-L*9.))*.72);}
// fo = the foam texture, q = the place this water came from (the pattern is fixed there, so it rides), d = depth, away = metres to the
// water's edge, v = the water's velocity. Returns how white, and how light the white is (its own small shadows).
vec2 whiteAt(vec4 fo,vec2 q,float d,float away,float px,vec2 v){
 vec2 o=fo.r>.22?q+fo.ba:q;float n=noise(o*2.1+3.),m=noise(o*6.3),w=0.,sq=length(fwidth(q))*3.4,aa=min(sq,.5)+.02,back=smoothstep(.12,.5,-v.y)*(1.-smoothstep(.12,.3,d)),e=.3;
 // between the waves a few loose patches drift in the shallows
 float g=max(fo.g,.4*smoothstep(.55,.85,noise(q*.42+vec2(uTime*.012,4.)))*smoothstep(.03,.1,d)*(1.-smoothstep(.4,.9,d)));
 g*=smoothstep(.02,.34,g+.45*n-.12);
 float k=fo.r+.35*(n-.5)+.25*(m-.5);
 if(k>.4){
  // the crest: churned froth, its bubbles boil where they are (what rides would be pulled into shreds by the breaking water)
  vec2 at=q+fo.ba,a=at*vec2(5.4,6.6)+vec2(uTime*.5,-uTime*.9);float b=noise(at*2.6+vec2(uTime*.8,0.)),c=noise(at*13.-uTime);vec2 l=lace(a+1.3*vec2(b,c));e=.3;m=.35+.65*l.x*(.6+.6*c);
  float R=mix(.52,-.06,smoothstep(.4,.95,k))+.4*(b-.5);w=smoothstep(R,R+.32+min(length(fwidth(at))*5.,.5),l.x)*smoothstep(.4,.6,k)*.97;sq=0.;}
 else if(g>.02){
  // lace: froth with round holes. Fresh = nearly closed, old = big holes with torn threads between; running back = drawn out along the flow
  vec2 l=lace(q*mix(vec2(4.1,4.9),vec2(5.4,2.9),back)+1.1*vec2(n,m)+.35*vec2(noise(q*9.),noise(q*9.+5.)));e=l.y;
  float R=mix(.72,.16,min(1.,g*.95+fo.r*.5))+.3*(m-.5),soft=.16+aa,body=smoothstep(R,R+soft,l.x),thread=(1.-smoothstep(.02,.1+aa,l.y))*smoothstep(.35,.6,m*.6+n*.4+g*.3)*.7;
  w=mix(max(body,thread),.42*g,smoothstep(.12,.36,sq))*smoothstep(.02,.3,g)*(.62+.36*g);}
 // the edge: bubbles in a line of uneven width, broken, stronger while the water carries foam
 float act=clamp(.2+fo.r*1.6+fo.g*.6,0.,1.),wide=(.015+.13*n*n+.05*m*m)*act;
 w=max(w,(1.-smoothstep(wide,wide+.012+px,away))*smoothstep(.28,.5,m*.55+n*.35+act*.3)*(.5+.5*act)*(.1+.9*smoothstep(.03,.25,fo.r+.4*fo.g)));/* a sheet that lies still just thins out */
 return vec2(w,1.-(.12*smoothstep(.12,.5,e)+.14*(1.-m))*(1.-.7*smoothstep(.15,.45,sq)));}
// a thin sheet ends in fingers that draw back, it does not fade where it lies
float filmDepth(vec2 p,float d){return d-(.007*noise(p*vec2(6.,2.2))+.03*(1.-smoothstep(.25,.7,abs(HI.y-p.y))))*(1.-smoothstep(.01,.04,d));}/* and none is left on the plot's own back rim */
// n = the wave's own slope, nr = with the small ripples; L = metres of water the eye looks through; under = the lit sand there
vec3 seaLook(vec2 bed,float d,float L,vec3 n,vec3 nr,vec3 view,vec3 under,float shade,vec2 white,float silt){
 under*=1.+vec3(.12,.14,.17)*caustic(bed)*smoothstep(.02,.2,d)*exp(-d*1.6)*(1.-.8*shade);
 vec3 c=throughWater(under,L,silt);
 c*=1.+.6*clamp(dot(n,uSun)-uSun.y,-.09,.16)*smoothstep(.02,.15,d);// a wave's two sides
 float low=1.-max(dot(nr,view),0.);c=mix(c,vec3(.7,.87,.95),.03+.75*low*low*low*low);// the sky, only where the eye skims the water
 // glints: small sparks where a ripple faces the sun, never a pane
 float spec=pow(max(dot(reflect(-uSun,nr),view),0.),120.)*smoothstep(.5,.95,noise(bed*vec2(11.,17.)+vec2(uTime*.9,-uTime*.7)));c+=vec3(.4)*smoothstep(.05,.9,spec)*(1.-shade);
 return mix(c,vec3(.98,.995,1.)*white.y*(1.-.16*shade),white.x);}
`;
const VERT_HEAD=/* glsl */`
varying vec3 vPos;varying vec3 vWorld;
`+FIELD;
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
 vec2 p=vPos.xz;float px=length(fwidth(p));
#ifdef DETAIL
 vec4 dd=detailAt(p);float built=dd.r,pk=dd.g,fresh=dd.a,e=mix(.11,uDCell,smoothstep(.3,.6,pk));e=mix(uDCell,e,smoothstep(.02,.1,built));/* loose piles are lit round */
#else
 float e=uCellM,built=builtAt(p),pk=1.,fresh=0.;
#endif
#ifdef PHYS
 vec3 n=normalize(vec3(builtAt(p-vec2(e,0.))-builtAt(p+vec2(e,0.))-2.*e*vRise.x,2.*e,builtAt(p-vec2(0.,e))-builtAt(p+vec2(0.,e))-2.*e*vRise.y));
#else
 vec3 n=normalize(vec3(sandH(p-vec2(e,0.))-sandH(p+vec2(e,0.)),2.*e,sandH(p-vec2(0.,e))-sandH(p+vec2(0.,e))));
#endif
 // the contact shadow: how much higher the sand stands round this point, near and a little further
 float ao=0.;for(int i=0;i<4;i++){vec2 o=i==0?vec2(1.,.3):i==1?vec2(-.3,1.):i==2?vec2(-1.,-.3):vec2(.3,-1.);ao+=clamp((builtAt(p+o*.13)-built-.03)*2.6,0.,1.)+clamp((builtAt(p+o*.3)-built-.05)*1.3,0.,1.);}
 vec4 f=fieldAt(p);vec3 view=normalize(uEye-vPos);
 vec3 c=sandLook(p,n,f.b,shadeAt(p,built),built,view,pk,fresh,px)*(1.-.34*clamp(ao*.4,0.,1.));
#ifdef SURFACE
 // foam the water left on the sand: a few streaks that fade in half a second
 vec4 fo=texture2D(uFoam,UV(p));if(fo.g>.06&&built<.2){vec2 wh=whiteAt(vec4(0.,fo.gba),p-fo.ba,0.,9.,px,flowAt(p).xy);c=mix(c,vec3(.97,.99,.98)*wh.y,.7*wh.x);}
#endif
 gl_FragColor=vec4(c,1.);}`;
// the water's skin lies on the sand where there is none (and is cut away there per pixel), so no edge ever follows the mesh
export const WATER_VERT=VERT_HEAD+/* glsl */`
void main(){vec2 q=position.xz;vec4 f=fieldAt(q);float h=sandH(q);vec3 p=vec3(q.x,f.g>.0002?max(f.r,h)+.012:h-.2,q.y);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const WATER_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;vec4 f=fieldAt(p);float d=filmDepth(p,depthOver(f,sandH(p)));
 if(d<.003)discard;
 float px=length(fwidth(p)),e=max(uCellM*1.5,.24);vec3 view=normalize(uEye-vPos),fw=flowAt(p);
 vec4 fl=fieldAt(p-vec2(e,0.)),fr=fieldAt(p+vec2(e,0.)),fu=fieldAt(p-vec2(0.,e)),fd=fieldAt(p+vec2(0.,e));vec2 rip=ripple(p)*smoothstep(.01,.12,d);
 vec3 n=normalize(vec3(fl.r-fr.r,2.*e,fu.r-fd.r));n.xz+=swellLines(p,d);n=normalize(n);vec3 nr=normalize(n+vec3(rip.x,0.,rip.y)*.16);
 float away=(d-.003)/max(length(vec2(fl.g-fr.g,fu.g-fd.g))/(2.*e),.035);
 // the sand under it, where the bent ray meets it
 vec3 bed=bedUnder(p,f.r,view,(n.xz+rip*.22)*.3);vec2 q=bed.xy;bed.z=max(bed.z,d*.5);/* its colour follows the water a little further round: no hard line where a wave steps down */float deep=mix(bed.z,.25*(fl.g+fr.g+fu.g+fd.g),.55*smoothstep(.05,.3,d));float b0=builtAt(q),e2=uCellM*.4,b=max(b0,0.),pk=1.;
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
 gl_FragColor=vec4(seaLook(q,bed.z,pathOf(deep,view),n,nr,view,sandLook(q,ns,2.,sh*.75,b,view,pk,0.,px),sh*.5,whiteAt(fo,p-fo.ba,d,away,px,fw.xy),fw.z),1.);}`;
// beside the plot: q = where this place looks into the plot (mirrored at the side, at most 3 m in, moved along the front's own slope)
const OUTER_SEA=/* glsl */`
vec2 insideOf(vec2 p){vec2 a=LO,b=HI;float o=max(max(a.x-p.x,p.x-b.x),0.),s=3.*(1.-exp(-o/3.));return vec2(p.x<a.x?a.x+s:p.x>b.x?b.x-s:p.x,clamp(p.y-2.*s*(p.x<a.x?uEdge.x:uEdge.y),a.y,b.y));}
// while the Wave button is held the far sea gathers: a long hump out there grows and creeps in
float swellAt(vec2 p){p.y-=LO.y;float c=-4.6+1.9*uSwell+.4*sin(p.x*.23+.8),u=(p.y-c)/(1.3+.3*sin(p.x*.31));return uSwell*.62*exp(-u*u)*(.85+.15*sin(p.x*.4+2.));}
float outerDepth(vec2 p,vec4 f,vec2 q){float sy=p.y-LO.y,h=slopeAt(p),lv=mix(uSea,f.r,exp(min(sy,0.)/3.5))+(sy<0.?swellAt(p):0.),back=max(p.y-HI.y,0.);
 return mix(depthOver(f,slopeAt(q)),lv-h,smoothstep(.08,.3,f.g))-.05*back;}
`;
export const OUTER_VERT=VERT_HEAD+OUTER_SEA+/* glsl */`
void main(){vec3 p=position;vec2 q=insideOf(p.xz);float d=outerDepth(p.xz,fieldAt(q),q);p.y=slopeAt(p.xz)+max(d,0.)+(d>.002?.012:.002);
 if(p.x>LO.x+.01&&p.x<HI.x-.01&&p.z>LO.y+.01&&p.z<HI.y-.01)p.y-=3.;// under the plot: the plot's own meshes cover it
 vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const OUTER_FRAG=COMMON+OUTER_SEA+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz,q=insideOf(p);if(min(min(p.x-LO.x,HI.x-p.x),min(p.y-LO.y,HI.y-p.y))>.05)discard;/* the skirt under the plot's rim closes the seam, no more */
vec4 f=fieldAt(q);float d=outerDepth(p,f,q);d=min(d,filmDepth(p,d));float px=length(fwidth(p)),e=uCellM*1.5;
 // the rim: sand fades into the island's own beach within 8.5 m, the sea goes on to the edge of the picture (SAND-6: the island's shallows
 // and beach showed through as a pale haze in the far corner). Inland it ends within 4.5 m: the railway runs 5 m behind two of the beaches
 float far=smoothstep(.0,.05,d)*(1.-smoothstep(4.,8.,p.y)),side=max(max(LO.x-p.x,p.x-HI.x),0.);
#ifdef PHYS
#define RIM vec2(.2,1.6)
#else
#define RIM vec2(1.8,4.5)
#endif
 float a=(1.-smoothstep(mix(mix(3.5,18.,uAlone),22.,far),mix(mix(8.5,28.,uAlone),32.,far),side))*(1.-smoothstep(mix(RIM.x,10.,uAlone),mix(RIM.y,12.8,uAlone),p.y-HI.y))*(1.-smoothstep(28.,44.,-p.y));if(a<.004)discard;
 vec3 view=normalize(uEye-vPos),n=normalize(vec3(0.,1.,-.1)),c;
#ifdef SURFACE
 vec4 fo=texture2D(uFoam,UV(q));if(p.x<LO.x||p.x>HI.x)fo.b=-fo.b;
#else
 vec4 fo=vec4(f.a,f.a,0.,0.);
#endif
 fo.rg*=SEAWARD(q);
 if(d>.003){float flip=p.x<LO.x||p.x>HI.x?-1.:1.,sy=p.y-LO.y;vec4 fl=fieldAt(q-vec2(e,0.)),fr=fieldAt(q+vec2(e,0.)),fu=fieldAt(q-vec2(0.,e)),fd=fieldAt(q+vec2(0.,e));
  vec2 rip=ripple(p)*smoothstep(.01,.12,d);float k=exp(min(sy,0.)/2.);vec3 nw=normalize(vec3((fl.r-fr.r)*flip*k,2.*e,(fu.r-fd.r)*k+(sy<0.?(swellAt(p-vec2(0.,e))-swellAt(p+vec2(0.,e))):0.)));
  float away=(d-.003)/max(length(vec2(fl.g-fr.g,fu.g-fd.g))/(2.*e),.035),L=pathOf(d,view)+.16*max(-sy-.5,0.)/* the open sea falls away: bluer and bluer */;vec3 fw=flowAt(q);
  nw.xz+=swellLines(p,d);nw=normalize(nw);
  vec2 bed=p-(view.xz/max(view.y,.3)*BEND-(nw.xz+rip*.22)*.3)*d;
  c=seaLook(bed,d,L,nw,normalize(nw+vec3(rip.x,0.,rip.y)*.16),view,sandLook(bed,n,2.,0.,0.,view,0.,0.,px),0.,whiteAt(fo,p-fo.ba,d,away,px,fw.xy),fw.z);}
 else c=sandLook(p,n,f.b,0.,0.,view,0.,0.,px);
 // the rim fades into the island's own beach and sea
 gl_FragColor=vec4(c,a);}`;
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
 c*=instanceColor;
 #endif
 vCol=c;vec3 n=normalize(mat3(m)*normal);vL=max(dot(n,normalize(mat3(modelMatrix)*uSun)),0.);
 vec4 w=m*vec4(position,1.);vWorld=w.xyz;vPos=(uToPlot*w).xyz;gl_Position=projectionMatrix*viewMatrix*w;
 if(uProp>.5){vec4 f=fieldAt(vPos.xz);float under=f.r-vPos.y;
  if(f.g>.01&&under>0.){float up=under*(1.-BEND);w.y+=up;gl_Position=projectionMatrix*viewMatrix*w;
   vec4 s=projectionMatrix*viewMatrix*mix(w,vec4(cameraPosition,1.),clamp((under-up+.06)/max(cameraPosition.y-w.y,.5),0.,.9));gl_Position.z=s.z/s.w*gl_Position.w;}}}`;
export const PROP_FRAG=COMMON+/* glsl */`
uniform float uProp;
varying vec3 vCol;varying float vL;
void main(){dissolve();
 float b=.7+.16*smoothstep(.0,.4,vL)+.14*smoothstep(.3,.72,vL)+.07*smoothstep(.66,.96,vL);// soft: a round tower shades round
 vec3 c=vCol*b;
 if(uProp>.5){vec2 p=vPos.xz;vec4 f=fieldAt(p);float d=f.r-vPos.y;
  if(f.g>.01&&d>0.){if(vPos.y<sandH(p)-.01)discard;/* in the sand */
   vec3 view=normalize(uEye-vPos);p+=view.xz/max(view.y,.3)*BEND*d;/* where the line of sight enters the water */
   c=throughWater(c,pathOf(d,view),flowAt(p).z);
#ifdef SURFACE
   vec4 fo=texture2D(uFoam,UV(p));vec2 wh=whiteAt(fo,p-fo.ba,d,9.,length(fwidth(p)),flowAt(p).xy);c=mix(c,vec3(.98,.995,1.)*wh.y,wh.x);
#endif
  }}
 gl_FragColor=vec4(c,1.);}`;
