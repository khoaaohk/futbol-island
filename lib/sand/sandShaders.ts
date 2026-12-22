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
 // grains: round, soft specks (a few dark grains, fewer pale shell bits), not square pixels
 vec2 gp=p*26.,gi=floor(gp);float gh=hash(gi),gd=length(fract(gp)-.25-.5*vec2(hash(gi+3.1),hash(gi+7.7))),sp=step(.984,gh)*smoothstep(.2,.1,gd),sh2=step(.996,hash(gi+11.3))*smoothstep(.16,.08,gd);
 float g=noise(p*42.),g2=noise(p*97.);
 c*=.965+.07*g+.04*(g2-.5)*(1.+2.*fresh);c*=1.-.14*sp*(1.-wet);c+=vec3(.1,.09,.07)*sh2*(1.-wet);
 c*=1.-.05*b*pk*smoothstep(.5,.56,fract(h*12.));// packed sand shows its layers
 c*=1.-.07*fresh;
 c*=bands(l);
 // wet: dark while soaked, drying from the edges in blotches; a glossy film only on sand the water has just left
 float we=clamp(wet*1.3-.3*noise(p*1.7)+.05,0.,1.);// dries gradually, the edge wanders a little
 c*=mix(vec3(1.),vec3(.76,.72,.66),smoothstep(0.,.9,we)*.85);
 float sheen=pow(max(dot(reflect(-uSun,n),view),0.),18.)*smoothstep(.8,1.,wet)*(1.-shade);
 return c+vec3(.9,.95,1.)*smoothstep(.45,.6,sheen)*.2;}
// SAND-2 water (owner: "one calm, clear sea in the island's comic style"): ONE look for the plot's water and the sea round it.
// Pale and see-through over sand at the edge, teal further out; foam only as soft-edged white shapes from the sim's foam (a crest on
// each incoming front, a burst where it hits a wall) and a thin lace at the run-up edge that fades as the water drains back.
// the sim's foam softened over ~2 cells (its 12.5 cm cells drew a saw-tooth crest)
// (faded in the last metre at the plot's sides: the sim's boundary columns feed water in there all the time)
float foamAt(vec2 p){float k=uCellM*.8;return smoothstep(.3,1.3,min(p.x,16.-p.x))*.25*(fieldAt(p+vec2(k,k)).a+fieldAt(p+vec2(-k,k)).a+fieldAt(p+vec2(k,-k)).a+fieldAt(p-vec2(k,k)).a);}
vec2 ripple(vec2 p){return vec2(noise(p*4.+vec2(uTime*.5,0.))-.5,noise(p*4.+vec2(7.,uTime*.45))-.5)*.045;}
float caustic(vec2 p){vec2 q=p*2.6+vec2(uTime*.22,uTime*.16);float a=noise(q+noise(q*1.7+uTime*.3)*1.6),b=noise(q*1.9-vec2(uTime*.2,0.));return smoothstep(.62,.9,1.-abs(a-b)*3.2);}
vec3 seaLook(vec2 p,float d,vec3 n,vec3 view,float foam,vec3 under){
 under*=1.+.16*caustic(p)*smoothstep(0.,.06,d)*exp(-d*2.5);/* faint comic lines, not a mesh of squiggles */
 vec3 shallow=mix(uSeaCol,vec3(.5,.88,.84),.55),deep=uSeaCol*vec3(.86,.95,1.);
 vec3 c=mix(under,shallow,smoothstep(0.,.3,d)*.72);
 c=mix(c,deep,smoothstep(.12,1.,d)*.85);
 float spec=pow(max(dot(reflect(-uSun,n),view),0.),60.);c+=vec3(1.)*smoothstep(.55,.8,spec)*.14;/* a soft glint, not glitter */
 // the sim renews foam (0.9) where water is ARRIVING and it fades in ~1 s: only the freshest is drawn, as a soft crest band
 float fm=smoothstep(.52,.66,foam*(.92+.16*noise(p*1.8+vec2(0.,uTime*.25))))*smoothstep(.015,.04,d)*(1.-smoothstep(.2,.45,d));
 float lace=smoothstep(.012,.005,d)*smoothstep(.35,.7,foam);
 return mix(c,vec3(.97,.99,1.),max(fm,lace)*.92);}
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
 vec4 fl=fieldAt(p-vec2(e,0.)),fr=fieldAt(p+vec2(e,0.)),fu=fieldAt(p-vec2(0.,e)),fd=fieldAt(p+vec2(0.,e));vec2 rip=ripple(p);
 vec3 n=normalize(vec3(fl.r+fl.g-fr.r-fr.g+rip.x,2.*e,fu.r+fu.g-fd.r-fd.g+rip.y));
 vec2 q=p-view.xz/max(view.y,.35)*d*.3+n.xz*d*.3;float hq=sandH(q);
 vec3 ns=normalize(vec3(sandH(q-vec2(e2,0.))-sandH(q+vec2(e2,0.)),2.*e2,sandH(q-vec2(0.,e2))-sandH(q+vec2(0.,e2))));
 // crest from the water's own state: where the surface is steep (a front, water piling on a wall) the foam builds, so a quick
 // small wave gets a thin crest and a big one a full white roll, whatever their speed or spacing
 vec3 ns0=normalize(vec3(fl.r+fl.g-fr.r-fr.g,2.*e,fu.r+fu.g-fd.r-fd.g));float steep=smoothstep(.015,.1,1.-ns0.y)*smoothstep(.02,.05,d)*(1.-smoothstep(.1,.2,d))*smoothstep(2.4,3.4,p.y);/* not on the sim's held open-sea rows */
 float zone=smoothstep(2.4,3.4,p.y);/* the sim holds the first 2.2 m as open sea: a front there is its boundary, not a wave */
 vec3 c=seaLook(p,d,n,view,zone*max(foamAt(p),.68+.25*steep*(.7+.3*noise(p*2.5)))*step(.001,steep)+foamAt(p)*(1.-step(.001,steep)),sandLook(q,hq,ns,1.,0.,hq-groundAt(q),view,1.,0.));
 gl_FragColor=vec4(c,1.);}`;
// SAND-2: beside and in front of the plot the outer sea CONTINUES the plot's own edge water: its level, its foam and its wet sand
// (fading to the open sea level over ~4 m), drawn by the same seaLook, so there is no border between the two.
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
 vec2 p=vPos.xz,cp=clamp(p,vec2(0.),vec2(16.,12.));float h=beach(p.y),d=outerSea(p,h)-h;
 vec3 view=normalize(cameraPosition-vWorld),n=normalize(vec3(0.,1.,-.1));
 vec3 c;
 if(d>.004){vec2 rip=ripple(p);vec3 nw=normalize(vec3(rip.x,2.*uCellM,rip.y));
  c=seaLook(p,d,nw,view,foamAt(cp)*exp(-length(p-cp)/4.),sandLook(p,h,n,1.,0.,0.,view,0.,0.));}
 else c=sandLook(p,h,n,wetAt(cp),0.,0.,view,0.,0.);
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
