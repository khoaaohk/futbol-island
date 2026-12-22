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
 * With `DETAIL` (the GPU tier, lib/sand/sandDetail.ts) the sand's height, packing and "fresh" sand come from the 2-3 cm texture.
 * All positions are in plot metres (x along the shore 0..16, z from the sea 0..12); colours are written as display sRGB (the view
 * draws with tone mapping off).
 */
import {GROUND_GLSL} from './sandDetail';
import {PHYS_GROUND_GLSL} from './sandPhysicsCore';/* SAND-9: `PHYS` = the wide GPU engine (sandEnginePhysics.ts): uField holds level, depth, wet, built; uPack how packed; uArea its rectangle */

const FIELD=/* glsl */`
uniform sampler2D uField,uDetail,uRaw,uFoam;
uniform float uSea,uTime,uCellM,uDCell,uSwell,uAlone;
uniform vec2 uPlot,uEdge;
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
// the water's depth over sand of height h: its level, but never more than about its own depth (a thin sheet ends where it ends)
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
// SAND-4: ONE look for the beach, piles, walls and towers (the drums call it too, TOWER_FRAG). p plot xz, n its normal, wet 0..1 (1 = the water is there or has just left; dry after 30 s), shade 0..1 (in the
// sun shadow), built = metres above the beach, pk = packed 0..1, fresh = moved in the last second, px = metres a pixel covers
vec3 sandLook(vec2 p,vec3 n,float wet,float shade,float built,vec3 view,float pk,float fresh,float px){
 float b=smoothstep(.03,.14,built),l=max(dot(n,uSun),0.)*(1.-shade*mix(.85,.4,b*(1.-smoothstep(.3,.6,pk))));
 vec3 c=uSandCol*mix(vec3(1.),vec3(1.02,.985,.95),b);
 vec2 gq=n.y>.6||built<.06?p:abs(n.x)>abs(n.z)?vec2(p.y,built+7.3):vec2(p.x,built+3.7);// a steep side has its grain on the side, not smeared down it
 // grains fade out before they get smaller than a pixel (no shimmer when the camera moves)
 float k1=1.-smoothstep(.006,.016,px),k2=1.-smoothstep(.003,.008,px),k3=1.-smoothstep(.007,.02,px);
 vec2 gp=gq*26.,gi=floor(gp);float gh=hash(gi),gd=length(fract(gp)-.25-.5*vec2(hash(gi+3.1),hash(gi+7.7))),line=smoothstep(.02,.12,wet)*(1.-smoothstep(.25,.6,wet)),
  sp=step(.984-.1*line,gh)*smoothstep(.2,.1,gd),sh2=step(.996,hash(gi+11.3))*smoothstep(.16,.08,gd);
 c*=.965+.07*mix(.5,noise(gq*42.),k1)+.04*(noise(gq*97.)-.5)*k2*(1.+2.*fresh)+.035*(noise(p*3.1)-.5);
 c*=1.-(.14*(1.-wet)+.2*line)*sp*k3;c+=vec3(.1,.09,.07)*sh2*(1.-wet)*k3;// line: the grains the water leaves at its highest mark
 float ly=built*12.+.5*noise(p*2.3)+.25*noise(gq*vec2(5.,2.));c*=1.-.075*b*pk*smoothstep(.45,.7,abs(fract(ly)*2.-1.))*(.25+.75*noise(vec2(gq.x*3.1,floor(ly)*4.7)));// packed sand shows its layers: uneven, here and there
 c*=1.-.07*fresh;
 // light and shade: warm in the sun, cooler in the shade
 // loose sand (piles, slumped mounds) is soft: its light has no bands and its far side is never black
 float loose=b*(1.-smoothstep(.3,.6,pk)),lit=mix(bands(l),.81+.2*smoothstep(0.,1.,l),loose);c*=mix(vec3(.8,.785,.785)/* shaded sand stays warm */,vec3(1.),smoothstep(.7,.9,lit))*max(lit,.84);
 // wet: dark as the water passes, dry again in about ten seconds, in blotches; a faint damp stays; a film shines where it has just left
 float we=smoothstep(0.,1.,(wet-.5)*2.1-.3*noise(p*1.7)+.06);
 c*=mix(vec3(1.),vec3(.79,.75,.7),clamp(we+.12*smoothstep(.1,.7,wet),0.,1.));
 float sheen=pow(max(dot(reflect(-uSun,n),view),0.),14.)*smoothstep(.9,1.,wet)*(1.-shade);
 return c+vec3(.8,.92,1.)*sheen*.16;}
// ---- the sea: one look for the plot's water and the sea round it
vec2 ripple(vec2 p){vec2 q=vec2(p.x*.6,p.y);return vec2(noise(q*2.3+vec2(uTime*.35,uTime*.2))-.5,noise(q*2.3+vec2(7.,uTime*.5))-.5+.35*(noise(q*6.+vec2(3.,uTime*.7))-.5));}
float caustic(vec2 p){vec2 q=p*1.7+vec2(uTime*.12,uTime*.09);q+=.9*vec2(noise(q*1.3+uTime*.16),noise(q*1.3+9.-uTime*.14));float a=1.-abs(2.*noise(q*1.6)-1.),b=1.-abs(2.*noise(q*1.6+17.3)-1.);return smoothstep(.72,1.,a*.62+b*.5);}
// foam lace: distance to the nearest cell wall of a jittered grid (0 on the wall)
float lace(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+vec2(hash(i+g),hash(i+g+19.7))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
// fo = the foam texture, q = the place this water came from (the pattern is fixed there, so it rides), d = depth, away = metres to the
// water's edge, moving 0..1. Returns how white.
float whiteAt(vec4 fo,vec2 q,float d,float away,float px){
 float n=noise(q*2.1+3.),m=noise(q*5.7),w=0.,sq=length(fwidth(q))*3.4,aa=min(sq,.5)+.02;
 // the crest: solid only where the water breaks hard
 w=smoothstep(.5,.78,fo.r*1.05+.34*(m-.5));
 // what it leaves: a net that thins, then tears into a few streaks
 float g=fo.g*smoothstep(.1,.45,fo.g+.5*n-.12);
 if(g>.03){float e=lace(q*vec2(2.6,3.8)+.7*vec2(n,m)),t=.03+.4*g*g;
  float net=(1.-smoothstep(t,t+.07+aa,e))*smoothstep(.25,.5,m+g*.6);/* where the water squeezed the pattern finer than a pixel or two: its even grey */
  w=max(w,mix(net,.3*g,smoothstep(.12,.4,sq))*smoothstep(.03,.3,g)*.9);}
 // the edge: a thin line of uneven width, broken, stronger while the water carries foam
 float act=clamp(.18+fo.r*1.6+fo.g*.35,0.,1.),wide=(.012+.085*n*n)*act;
 w=max(w,(1.-smoothstep(wide,wide+.012+px,away))*smoothstep(.3,.5,m*.55+n*.35+act*.3)*(.5+.45*act)*(.12+.88*smoothstep(.03,.3,fo.r+.25*fo.g)));/* only a front that is running up draws a line: a sheet that drains or lies still just thins out */
 return w;}
vec3 seaLook(vec2 p,float d,vec3 n,vec3 view,vec3 under,float shade,float white){
 under*=1.+.2*caustic(p)*smoothstep(.01,.09,d)*exp(-d*2.2)*(1.-.7*shade);
 vec3 pale=mix(uSeaCol,vec3(.55,.9,.84),.6),mid=mix(uSeaCol,vec3(.3,.8,.82),.45),deep=uSeaCol*vec3(.72,.86,1.);
 vec3 c=mix(under,pale,(.08*smoothstep(.004,.02,d)+.28*smoothstep(.012,.07,d)));// a see-through sheet over wet sand
 c=mix(c,mid,smoothstep(.02,.24,d)*.66);c=mix(c,deep,smoothstep(.2,1.3,d)*.72);
 c*=1.+.9*clamp(dot(n,uSun)-uSun.y,-.16,.16);// a wave's two sides
 c*=1.-.2*shade;
 float spec=pow(max(dot(reflect(-uSun,n),view),0.),90.);
#ifdef PHYS
 spec*=smoothstep(.45,.75,noise(p*3.7+vec2(uTime*.5,-uTime*.3)));/* a real wave's long flank would shine as one pane: broken into glints */
#endif
 #ifdef PHYS
 c+=vec3(1.)*smoothstep(.2,1.,spec)*.12*(1.-shade);/* soft: hard-edged it stood as pale blobs on a long wave's flank */
#else
 c+=vec3(1.)*smoothstep(.35,.7,spec)*.2*(1.-shade);
#endif
 return mix(c,vec3(.97,.99,1.)*(1.-.16*shade),white);}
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
void main(){vec2 p=LO+vAt*(HI-LO),dir=normalize(uSun.xz);float rise=uSun.y/length(uSun.xz)-.1*dir.y,h=-9.,far=0.;
 for(int i=0;i<15;i++){float s=.05+.075*float(i),b=builtAt(p+dir*s)-rise*s;if(b>h){h=b;far=s;}}
 // the goal: its posts and its bar
 vec2 l=uGoalAt+vec2(-.9,.1),r=uGoalAt+vec2(.9,.1),t=-dir*.88/rise;float d=min(min(seg(p,l,l+t),seg(p,r,r+t)),seg(p,l+t,r+t));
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
 vec2 p=vPos.xz;float px=length(fwidth(vPos));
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
 vec4 f=fieldAt(p);vec3 view=normalize(cameraPosition-vWorld);
 vec3 c=sandLook(p,n,f.b,shadeAt(p,built),built,view,pk,fresh,px)*contact(p,built);
#ifdef SURFACE
 // foam the water left on the sand: a few streaks that fade in half a second
 vec4 fo=texture2D(uFoam,UV(p));if(fo.g>.06&&built<.2)c=mix(c,vec3(.96,.98,.97),.55*whiteAt(vec4(0.,fo.gba),p-fo.ba,0.,9.,px));
#endif
 gl_FragColor=vec4(c,1.);}`;
// the water's skin lies on the sand where there is none (and is cut away there per pixel), so no edge ever follows the mesh
export const WATER_VERT=VERT_HEAD+/* glsl */`
void main(){vec2 q=position.xz;vec4 f=fieldAt(q);float h=sandH(q);vec3 p=vec3(q.x,f.g>.0002?max(f.r,h)+.012:h-.2,q.y);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const WATER_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;vec4 f=fieldAt(p);float h=sandH(p),d=depthOver(f,h);
 if(d<.004)discard;
 float px=length(fwidth(p)),e=uCellM*1.5;vec3 view=normalize(cameraPosition-vWorld);
 vec4 fl=fieldAt(p-vec2(e,0.)),fr=fieldAt(p+vec2(e,0.)),fu=fieldAt(p-vec2(0.,e)),fd=fieldAt(p+vec2(0.,e));vec2 rip=ripple(p)*smoothstep(.01,.12,d)*.05;
 vec2 fall=vec2(fl.r-fr.r,fu.r-fd.r);
#ifdef PHYS
 {float s=length(fall)/(2.*e);fall/=1.+s*s*18.;}/* a standing step in the backwash is a soft fold, not a dark crack */
#endif
 vec3 n=normalize(vec3(fall.x+rip.x,2.*e,fall.y+rip.y));
 float away=(d-.004)/max(length(vec2(fl.g-fr.g,fu.g-fd.g))/(2.*e),.035);
 // the sand under it, shifted by the depth
 vec2 q=p-view.xz/max(view.y,.35)*d*.3+n.xz*d*.3;float b0=builtAt(q),e2=uCellM*.5,b=max(b0,0.);
 vec3 ns=normalize(vec3(builtAt(q-vec2(e2,0.))-b0,e2,builtAt(q-vec2(0.,e2))-b0-.1*e2));
 float sh=shadeAt(p,f.r-slopeAt(p));
#ifdef SURFACE
 vec4 fo=texture2D(uFoam,UV(p));
#else
 vec4 fo=vec4(f.a,f.a,0.,0.);
#endif
 fo.rg*=SEAWARD(p);// the sim holds the first metres as open sea
 float white=whiteAt(fo,p-fo.ba,d,away,px);vec3 below=sandLook(q,ns,1.-.26*smoothstep(.004,.035,d),sh*.6,b,view,1.,0.,px);
#ifdef PHYS
 vec3 wat=seaLook(p,d,n,view,below,sh,0.);
 wat=mix(wat,uSandCol*.86,.5*smoothstep(.002,.03,texture2D(uPack,UV(p)).a*(.35+1.1*noise((p-fo.ba)*2.6))));/* the sand it carries clouds it, in streaks, under the foam */
 wat=mix(wat,seaLook(p,d,n,view,below,sh,1.),white);
#else
 vec3 wat=seaLook(p,d,n,view,below,sh,white);
#endif
 gl_FragColor=vec4(wat,1.);}`;
// beside the plot: q = where this place looks into the plot (mirrored at the side, at most 3 m in, moved along the front's own slope)
const OUTER_SEA=/* glsl */`
vec2 insideOf(vec2 p){vec2 a=LO,b=HI;float o=max(max(a.x-p.x,p.x-b.x),0.),s=3.*(1.-exp(-o/3.));return vec2(p.x<a.x?a.x+s:p.x>b.x?b.x-s:p.x,clamp(p.y-2.*s*(p.x<a.x?uEdge.x:uEdge.y),a.y,b.y));}
// while the Wave button is held the far sea gathers: a long hump out there grows and creeps in
float swellAt(vec2 p){p.y=SY(p);float c=-4.6+1.9*uSwell+.4*sin(p.x*.23+.8),u=(p.y-c)/(1.3+.3*sin(p.x*.31));return uSwell*.62*exp(-u*u)*(.85+.15*sin(p.x*.4+2.));}
float outerDepth(vec2 p,vec4 f,vec2 q){float sy=SY(p),h=slopeAt(p),lv=mix(uSea,f.r,exp(min(sy,0.)/3.5))+(sy<0.?swellAt(p):0.),back=INLAND(p);
 return mix(depthOver(f,slopeAt(q)),lv-h,smoothstep(.08,.3,f.g))-.05*back;}
`;
export const OUTER_VERT=VERT_HEAD+OUTER_SEA+/* glsl */`
void main(){vec3 p=position;vec2 q=insideOf(p.xz);float d=outerDepth(p.xz,fieldAt(q),q);p.y=slopeAt(p.xz)+max(d,0.)+(d>.002?.012:.002);
 if(p.x>LO.x+.01&&p.x<HI.x-.01&&p.z>LO.y+.01&&p.z<HI.y-.01)p.y-=3.;// under the plot: the plot's own meshes cover it
 vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const OUTER_FRAG=COMMON+OUTER_SEA+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz,q=insideOf(p);if(min(min(p.x-LO.x,HI.x-p.x),min(p.y-LO.y,HI.y-p.y))>.05)discard;/* the skirt under the plot's rim closes the seam, no more */
vec4 f=fieldAt(q);float d=outerDepth(p,f,q),px=length(fwidth(p)),e=uCellM*1.5;
 // the rim: sand fades into the island's own beach within 8.5 m, the sea goes on to the edge of the picture (SAND-6: the island's shallows
 // and beach showed through as a pale haze in the far corner). Inland it ends within 4.5 m: the railway runs 5 m behind two of the beaches
 float far=smoothstep(.0,.05,d)*(1.-smoothstep(4.,8.,SY(p)+LO.y)),side=max(max(LO.x-p.x,p.x-HI.x),0.);
#ifdef PHYS
#define RIM vec2(.2,1.6)
#else
#define RIM vec2(1.8,4.5)
#endif
 float a=(1.-smoothstep(mix(mix(3.5,18.,uAlone),22.,far),mix(mix(8.5,28.,uAlone),32.,far),side))*(1.-smoothstep(mix(RIM.x,10.,uAlone),mix(RIM.y,12.8,uAlone),INLAND(p)))*(1.-smoothstep(28.,44.,-SY(p)-LO.y));if(a<.004)discard;
 vec3 view=normalize(cameraPosition-vWorld),n=normalize(vec3(0.,1.,-.1)),c;
#ifdef SURFACE
 vec4 fo=texture2D(uFoam,UV(q));if(p.x<LO.x||p.x>HI.x)fo.b=-fo.b;
#else
 vec4 fo=vec4(f.a,f.a,0.,0.);
#endif
 fo.rg*=SEAWARD(q);
 if(d>.004){float flip=p.x<LO.x||p.x>HI.x?-1.:1.,sy=SY(p);vec4 fl=fieldAt(q-vec2(e,0.)),fr=fieldAt(q+vec2(e,0.)),fu=fieldAt(q-vec2(0.,e)),fd=fieldAt(q+vec2(0.,e));
  vec2 rip=ripple(p)*smoothstep(.01,.12,d)*.05;float k=exp(min(sy,0.)/2.);vec3 nw=normalize(vec3((fl.r-fr.r)*flip*k+rip.x,2.*e,(fu.r-fd.r)*k+rip.y+(sy<0.?(swellAt(p-vec2(0.,e))-swellAt(p+vec2(0.,e))):0.)));
  float away=(d-.004)/max(length(vec2(fl.g-fr.g,fu.g-fd.g))/(2.*e),.035);
  c=seaLook(p,d,nw,view,sandLook(p,n,1.-.26*smoothstep(.004,.035,d),0.,0.,view,0.,0.,px),0.,whiteAt(fo,p-fo.ba,d,away,px));}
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
 vec2 out1=normalize(vN.xz+1e-4);float wet=fieldAt(p).b,foot=vPos.y-sandH(p+out1*.1);if(foot<.0&&abs(vN.y)<.5)discard;
 wet=max(wet,fieldAt(p+normalize(n.xz+1e-4)*.16).b*(1.-smoothstep(.02,.22,foot+.06*noise(p*9.))));// damp climbs into its foot
 gl_FragColor=vec4(sandLook(p,n,wet,shadeAt(p,built),max(built,.15),normalize(cameraPosition-vWorld),1.,0.,px)*contact(p,built)*(1.-.12*(1.-smoothstep(0.,.1,foot))),1.);}`;
export const PROP_VERT=/* glsl */`
uniform vec3 uSun;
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
 gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);}`;
/** SAND-9 (the wide engine): a tower's drum lies ON the sand that carries it. Every corner goes down with the sand below it, the side the water
 * gnawed draws in, battlements round off first, and where the sand has gone the drum is under the sand's own surface: what is left to see is the
 * sand. Untouched, it is the drum exactly, so there is no moment at which one is swapped for the other. */
export const TOWER_VERT=VERT_HEAD+DRUM_AT+/* glsl */`
varying vec3 vN;
void main(){
 vec4 q=instanceMatrix*vec4(position,1.);vec2 c=instanceMatrix[3].xz,a=q.xz-c;float r=length(a),foot=instanceMatrix[3].y,top=foot+instanceMatrix[1].y,g=groundAt(c);
 vec2 e=r>1e-4?a/r:vec2(0.);a+=e*.006*(sin(q.x*21.+q.z*13.+c.x*5.)+sin(q.z*27.-q.y*17.+c.y*3.));/* patted by hand: no edge is quite even */if(position.y>1.001){float t=floor(atan(position.x,position.z)/1.0471976+.5)*1.0471976;e=vec2(sin(t),cos(t));r=.31;}/* a battlement sinks as one piece, never as fins *//* the core, and the rim with some slack: the field's cells are 5-8 cm */float rs=position.y>1.001?.42:r,lim=min(sandH(c+e*min(rs*.4,.15))+.04,sandH(c+e*min(rs*.62,.25))+.2),gone=top-lim;{float s=.24*smoothstep(.5,.78,gone/max(.1,top-g));lim-=s;gone+=s;}/* most of it gone: the drum leaves the rest to the sand, a soft mound with no rim */
 // the side: how much sand is left at its middle radius, against a whole drum
 float side=builtAt(c+e*.33),whole=min(.44,max(.05,top-.04-g)),thin=r>.02?smoothstep(.17,.42,whole-side)*smoothstep(.0,.05,r):0.;
 q.xz=c+a*(1.-.34*thin);
 float body=min(q.y,top),crown=max(0.,q.y-top)*(1.-smoothstep(.015,.09,gone));
 q.y=min(body,lim-.07*smoothstep(.03,.16,gone))+crown;
 vec3 n=normalize(mat3(instanceMatrix)*normal);float k=smoothstep(.02,.12,gone);
 if(k>0.){float d=.09;vec2 p=q.xz;n=normalize(mix(n,normalize(vec3(sandH(p-vec2(d,0.))-sandH(p+vec2(d,0.)),2.*d,sandH(p-vec2(0.,d))-sandH(p+vec2(0.,d)))),k));}
 vN=n;// SAND-4's sand (TOWER_FRAG) lights it and wets its foot
 vec4 w=modelMatrix*vec4(q.xyz,1.);vPos=q.xyz;vWorld=w.xyz;gl_Position=drumAt(w,1.-smoothstep(.0,.06,gone));/* a worn drum lies under its sand */}`;
export const PROP_FRAG=/* glsl */`
precision highp float;
uniform float uAppear;
varying vec3 vCol;varying float vL;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;
 float b=.7+.16*smoothstep(.0,.4,vL)+.14*smoothstep(.3,.72,vL)+.07*smoothstep(.66,.96,vL);// soft: a round tower shades round
 gl_FragColor=vec4(vCol*b,1.);}`;
