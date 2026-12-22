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
 * Field texture (one per plot, RGBA float / half float, updated once per sim step): R sand height, G water depth, B wetness, A foam.
 * SAND-2 (Dec 21 2026): with `DETAIL` defined (the GPU tier, lib/sand/sandDetail.ts) the sand's height, normals, wetness, packing
 * and "fresh" sand come from the 2-3 cm detail texture (uDetail), and the water's depth is the sim's water SURFACE over the fine sand (fine shorelines, lace and wet lines). Without it: v1, plus the
 * beach relief (groundAt), finer foam, and the outer sea following the plot's own edge water (no hard plot edges in the backwash).
 * All positions are in plot metres (x along the shore 0..16, z from the sea 0..12); colours are written as display sRGB (the view
 * draws with tone mapping off).
 */
import {GROUND_GLSL} from './sandDetail';

const FIELD=/* glsl */`
uniform sampler2D uField,uDetail;
uniform float uSea,uTime,uCellM,uDCell;
float beach(float z){return z<12.?max(-1.3,-.5+.1*z):.7+.03*min(z-12.,8.);}
`+GROUND_GLSL+/* glsl */`
// the plot's two outer columns are held at sea level by the sim (its boundary): they are drawn as the first inner column, so a
// backwash on the plot never shows a dry strip at its sides, and the outer sea beside the plot continues that inner water
vec4 fieldAt(vec2 p){return texture2D(uField,clamp(p,vec2(2.5*uCellM,0.),vec2(16.-2.5*uCellM,12.))/vec2(16.,12.));}
#ifdef DETAIL
vec4 detailAt(vec2 p){return texture2D(uDetail,p/vec2(16.,12.));}
float sandH(vec2 p){return detailAt(p).r+groundAt(p);}
#else
float sandH(vec2 p){return fieldAt(p).r;}
#endif
`;
const COMMON=/* glsl */`
precision highp float;
uniform vec2 uCell;      // one field texel in uv
uniform float uWetTo,uAppear;
uniform vec3 uSandCol,uSeaCol,uSun;
varying vec3 vPos;       // plot metres
varying vec3 vWorld;
`+FIELD+/* glsl */`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// the sim's wetness softened over ~2 cells (its 12.5 cm cells would show as a staircase along every wet edge)
float wetAt(vec2 p){float k=uCellM*.75;return .25*(fieldAt(p+vec2(k,k)).b+fieldAt(p+vec2(-k,k)).b+fieldAt(p+vec2(k,-k)).b+fieldAt(p-vec2(k,k)).b);}
void dissolve(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;}
float bands(float l){return .7+.16*smoothstep(.2,.26,l)+.14*smoothstep(.5,.56,l)+.07*smoothstep(.8,.86,l);}
// sand seen from above: p plot xz, h its height, n its normal, wet 0..1 (1 = just soaked, dries over 30 s), shade 0..1 (in the sun
// shadow), built = metres above the beach, pk = packed 0..1, fresh = moved in the last second (turned-over sand: darker, rougher)
vec3 sandLook(vec2 p,float h,vec3 n,float wet,float shade,float built,vec3 view,float pk,float fresh){
 float l=max(dot(n,uSun),0.)*(1.-.75*shade);
 float b=smoothstep(.03,.14,built);
 vec3 c=uSandCol*mix(vec3(1.),vec3(1.03,.97,.88),b);
 float g=noise(p*42.),g2=noise(p*97.),sp=step(.982,hash(floor(p*26.)));
 c*=.965+.07*g+.04*(g2-.5)*(1.+2.*fresh);c*=1.-.16*sp*(1.-wet);
 c*=1.-.05*b*pk*smoothstep(.5,.56,fract(h*12.));// packed sand shows its layers
 c*=1.-.07*fresh;
 c*=bands(l);
 // wet: dark while soaked, drying from the edges in blotches; a glossy film only on sand the water has just left
 float we=clamp(wet*1.7-.55*noise(p*2.3)-.25*noise(p*11.)+.05,0.,1.);
 c*=mix(vec3(1.),vec3(.7,.66,.6),smoothstep(0.,.9,we)*.9);
 float sheen=pow(max(dot(reflect(-uSun,n),view),0.),18.)*smoothstep(.8,1.,wet)*(1.-shade);
 return c+vec3(.9,.95,1.)*smoothstep(.45,.6,sheen)*.2;}
// water of depth d over sand colour 'under'
vec3 waterTint(vec3 under,float d){
 vec3 shallow=mix(uSeaCol,vec3(.42,.86,.82),.62),deep=uSeaCol;
 vec3 c=mix(under,shallow,(1.-exp(-d*7.))*.7);
 return mix(c,deep,1.-exp(-d*1.6));}
float caustic(vec2 p){vec2 q=p*2.6+vec2(uTime*.22,uTime*.16);float a=noise(q+noise(q*1.7+uTime*.3)*1.6),b=noise(q*1.9-vec2(uTime*.2,0.));return smoothstep(.62,.9,1.-abs(a-b)*3.2);}
// foam: bubbles and holes at 2-4 cm (SAND-2), on top of v1's broken white water
float foamLook(vec2 p,float amount){float big=amount*(.3+1.2*noise(p*6.+vec2(0.,uTime*.9)))*(.62+.38*noise(p*21.));
 float holes=smoothstep(.5,.72,noise(p*48.+vec2(uTime*.35,-uTime*.2)))*.55+smoothstep(.62,.8,noise(p*120.-uTime*.5))*.3;
 return smoothstep(.3,.72,big)*(1.-holes*smoothstep(.2,.9,big));}
`;
const VERT_HEAD=/* glsl */`
varying vec3 vPos;varying vec3 vWorld;
`+FIELD;
export const SAND_VERT=VERT_HEAD+/* glsl */`
void main(){vec3 p=vec3(position.x,sandH(position.xz),position.z);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const SAND_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;
#ifdef DETAIL
 vec4 dd=detailAt(p);float e=uDCell,h=dd.r+groundAt(p),pk=dd.g,fresh=dd.a;
#else
 vec4 f=fieldAt(p);float e=uCellM,h=f.r,pk=1.,fresh=0.;
#endif
 float wet=wetAt(p);
 float hl=sandH(p-vec2(e,0.)),hr=sandH(p+vec2(e,0.)),hu=sandH(p-vec2(0.,e)),hd=sandH(p+vec2(0.,e));
 vec3 n=normalize(vec3(hl-hr,2.*e,hu-hd));
 // the sun's shadow through the height field: five steps towards the sun
 vec2 dir=normalize(uSun.xz);float rise=uSun.y/length(uSun.xz),sh=0.;
 for(int i=0;i<5;i++){float s=i==0?.1:i==1?.22:i==2?.4:i==3?.66:1.;sh=max(sh,smoothstep(.0,.07,sandH(p+dir*s)-(h+rise*s)-.02));}
 vec3 view=normalize(cameraPosition-vWorld);
 vec3 c=sandLook(p,h,n,wet,sh,h-groundAt(p),view,pk,fresh);
 gl_FragColor=vec4(c,1.);}`;
export const WATER_VERT=VERT_HEAD+/* glsl */`
void main(){vec4 f=fieldAt(position.xz);vec3 p=vec3(position.x,f.r+f.g+(f.g>.003?.004:-.03),position.z);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const WATER_FRAG=COMMON+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;vec4 f=fieldAt(p);
#ifdef DETAIL
 float d=f.g>.002?f.r+f.g-sandH(p):0.,e2=uDCell;
#else
 float d=f.g,e2=uCellM;
#endif
 if(d<.004)discard;
 float e=uCellM;vec3 view=normalize(cameraPosition-vWorld);
 // the surface: the field's slope + small ripples
 vec4 fl=fieldAt(p-vec2(e,0.)),fr=fieldAt(p+vec2(e,0.)),fu=fieldAt(p-vec2(0.,e)),fd=fieldAt(p+vec2(0.,e));
 vec2 rip=vec2(noise(p*5.+vec2(uTime*.7,0.))-.5,noise(p*5.+vec2(7.,uTime*.6))-.5)*.05+vec2(noise(p*17.-uTime*.9)-.5,noise(p*17.+vec2(3.,uTime*.8))-.5)*.012;
 vec3 n=normalize(vec3(fl.r+fl.g-fr.r-fr.g+rip.x,2.*e,fu.r+fu.g-fd.r-fd.g+rip.y));
 // the sand under it, refracted by the depth
 vec2 q=p-view.xz/max(view.y,.35)*d*.3+n.xz*d*.4;float hq=sandH(q);
 vec3 ns=normalize(vec3(sandH(q-vec2(e2,0.))-sandH(q+vec2(e2,0.)),2.*e2,sandH(q-vec2(0.,e2))-sandH(q+vec2(0.,e2))));
 vec3 under=sandLook(q,hq,ns,1.,0.,hq-groundAt(q),view,1.,0.);
 under*=1.+.55*caustic(q)*smoothstep(.0,.07,d)*exp(-d*2.2);
 vec3 c=waterTint(under,d);
 float spec=pow(max(dot(reflect(-uSun,n),view),0.),70.);c+=vec3(1.)*smoothstep(.35,.55,spec)*.55;
 c+=vec3(.08,.1,.1)*pow(1.-max(dot(n,view),0.),3.);
 // white water: wave fronts (the field's foam) with bubbles and holes; streaks; a lace at the edge
 float fm=foamLook(p,f.a);
 c+=vec3(1.)*.1*smoothstep(.72,.95,noise(vec2(p.x*1.3+uTime*.12,p.y*6.-uTime*.45)))*smoothstep(.05,.25,d);
 float lace=smoothstep(.024,.006,d)*(.45+.55*noise(p*16.+uTime))*(.7+.3*noise(p*60.));
 c=mix(c,vec3(1.),clamp(max(fm*.92,lace*.8),0.,1.));
 // a steep water face (a bore's front, water spilling over a wall) is broken white water, not stretched ripples
 float face=smoothstep(.3,.65,1.-n.y);c=mix(c,vec3(.95,.98,1.)*(.86+.14*noise(vec2(p.x*23.+p.y*9.,vWorld.y*40.-uTime*2.))),face*.8);
 gl_FragColor=vec4(c,1.);}`;
// SAND-2: beside and in front of the plot the outer sea follows the plot's own EDGE water (fading to the open sea level over ~4 m),
// so a wave that arrives unevenly along the plot, or its backwash, never shows the plot's straight edges against a flat sea.
const OUTER_SEA=/* glsl */`
float outerSea(vec2 p,float h){vec2 cp=clamp(p,vec2(.02),vec2(15.98,11.98));vec4 ef=fieldAt(cp);float k=exp(-length(p-cp)/3.5);
 float lv=ef.g>.003?ef.r+ef.g:min(uSea,ef.r-.01);return mix(uSea,lv,k);}
`;
export const OUTER_VERT=VERT_HEAD+OUTER_SEA+/* glsl */`
void main(){vec3 p=position;float h=beach(p.z),s=outerSea(p.xz,h);p.y=max(h,s+(h<s?.004:-.03));
 if(p.x>.01&&p.x<15.99&&p.z>.01&&p.z<11.99)p.y-=3.;// under the plot: the plot's own meshes cover it
 vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const OUTER_FRAG=COMMON+OUTER_SEA+/* glsl */`
void main(){dissolve();
 vec2 p=vPos.xz;float h=beach(p.y),s0=outerSea(p,h),sea=s0+.012*sin(p.x*.8+uTime*.9)*step(h,s0),d=sea-h;
 vec3 view=normalize(cameraPosition-vWorld),n=normalize(vec3(0.,1.,-.1));
 vec3 c;
 if(d>.004){vec3 under=sandLook(p,h,n,1.,0.,0.,view,0.,0.);under*=1.+.55*caustic(p)*smoothstep(0.,.07,d)*exp(-d*2.2);c=waterTint(under,d);
  vec2 rip=vec2(noise(p*5.+vec2(uTime*.7,0.))-.5,noise(p*5.+vec2(7.,uTime*.6))-.5)*.05;vec3 nw=normalize(vec3(rip.x,.25,rip.y));
  float spec=pow(max(dot(reflect(-uSun,nw),view),0.),70.);c+=vec3(1.)*smoothstep(.35,.55,spec)*.55;
  float lace=smoothstep(.024,.006,d)*(.45+.55*noise(p*16.+uTime));c=mix(c,vec3(1.),lace*.85);}
 else{vec2 cp=clamp(p,vec2(0.),vec2(16.,12.));c=sandLook(p,h,n,max(smoothstep(uWetTo+.02,uWetTo-.02,h),wetAt(cp)*exp(-length(p-cp)/2.)),0.,0.,view,0.,0.);}
 // the rim fades into the island's own beach and sea
 float out_=max(max(-p.x,p.x-16.),max(-p.y*.62,p.y-12.));
 gl_FragColor=vec4(c,1.-smoothstep(3.5,8.5,out_));}`;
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
export const PROP_FRAG=/* glsl */`
precision highp float;
uniform float uAppear;
varying vec3 vCol;varying float vL;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){if(uAppear<1.&&hash(floor(gl_FragCoord.xy*.5))>uAppear)discard;
 float b=.7+.16*smoothstep(.2,.26,vL)+.14*smoothstep(.5,.56,vL)+.07*smoothstep(.8,.86,vL);
 gl_FragColor=vec4(vCol*b,1.);}`;
