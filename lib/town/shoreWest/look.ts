// The west cliffs as one sees them: one mesh in the cove's own ground program (shoreHills/skinMaterial.ts); its words get one more branch, for rock. The layers of the stone are worked out
// for each pixel along the same beds the shape steps back by (scripts/west/shape.cjs `beds`), so a ledge and its shadow line lie together and no triangle is spent on them. No picture, no material more.
import {cave} from '../../cave/gate';
import type * as THREE from 'three';
import {DataTexture,Vector4} from 'three';
import type {Part} from '../coveParts';
import {patchIslandWind} from '../../graphics/islandWind';
import {budgetPhone} from '../../graphics/detailBudget';
import {SEA_SURF} from '../../graphics/seaSurf';
import {westParts} from './mesh';
import {SKETCH,type Grown} from './plants';
import {newLandDistance} from './index';
import type {Crash} from './crash';
import {layBrink} from './brink';
import {rockLight,STONE_OWN} from './rockLight';
import {cutHole} from '../viewHole';
type Mat=THREE.MeshStandardMaterial;
export const lin=(h:string)=>`vec3(${[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return (v<=.04045?v/12.92:((v+.055)/1.055)**2.4).toFixed(4);}).join(',')})`;
/** The wet stone after a wave broke on it (crash.ts paints it): r how wet, g how high (of 8 m), b water still running down; a pixel for 2.5 m of ground, box = x, z, size. Black = dry, as it stays without the waves. */
export const WET={w:64,h:168,box:new Vector4(-512,-273,160,420),tex:{value:null as THREE.Texture|null}};
/** The stone's tones: grey-violet, honey, ochre, pale; the light on a worn edge, the joint between two beds, wet rock, the lawn's green where it hangs over. */
const C={grey:'#91807a',honey:'#cda677',ochre:'#b1875f',rose:'#a9705c',pale:'#dfc6a0',light:'#eed9b2',joint:'#574448',wet:'#4a463f'} as const;
/** The beds of the stone at place `p` (island metres), phase `m`, from two looks ra, rb: leaves its colour in `c`. Blocks some 15 by 12 m, slipped against each other, each with its beds leaning its own way; beds from 2 to 9 m thick.
 *  `gq` (a vec2 the caller sets) = where the grain of the stone is read.
 *  The same numbers as scripts/west/shape.cjs blockAt and bedOf, so a ledge and its colour lie together. The same words above the water and below it (lib/under/westWall.ts). */
/** `t`: how far the two looks pull the layers out of line; half of it under water, where they are read from a sharper picture. */
export const LAYERS=(p:string,m:string,t=.5)=>`float ph=floor(${m}*10.+.5)*.1;${''/* one number per body of rock: between two of them it must not run, or the dice below flicker from pixel to pixel */}vec2 bg=vec2((${p}.x*.80+${p}.z*.60+2.2*sin(${p}.z*.11+ph)+.16*${p}.y)/15.,(${p}.z*.80-${p}.x*.60+2.2*sin(${p}.x*.13+ph*2.)-.11*${p}.y)/12.),bi=floor(bg),bf=bg-bi-.5;vec4 bk;bk.x=fract(sin(bi.x*12.9898+bi.y*78.233+ph*3.1)*437.585);bk.yzw=fract(bk.x*vec3(57.31,131.17,311.7));
float hb=${p}.y+.105+(bk.x-.5)*4.4+(bk.y-.5)*5.1*bf.x+(bk.z-.5)*4.08*bf.y+.05*${p}.x-.04*${p}.z+ph*3.+${(.55*t).toFixed(3)}*(ra.a-.5),q=hb/3.6+.17*sin(hb*.93+1.)+.045*sin(hb*2.1+2.),qi=floor(q),f=q-qi,h=fract(sin(qi*12.99)*437.58),g2=fract(h*91.7),px=clamp(fwidth(hb)*.45,.012,.5),fine=clamp(1.25-px*12.,0.,1.);
${''/* the layers inside a bed: of uneven thickness, a few of them only, each line broken off here and there */}float q2=hb*(.38+.62*g2)+.33*sin(hb*1.7+h*9.)+${(.7*t).toFixed(3)}*(rb.a-.5),i2=floor(q2),f2=q2-i2,h2=fract(sin(i2*7.13+qi)*917.3),run=clamp(ra.b*4.+2.2*h2-2.6,0.,1.);
vec3 c=h<.26?mix(${lin(C.grey)},${lin(C.honey)},.45+.4*h2):h<.60?mix(${lin(C.ochre)},${lin(C.honey)},.25+.6*h2):mix(${lin(C.honey)},${lin(C.pale)},.35+.6*h2);
${''/* thick pale beds against thin dark ones */}c=mix(c,mix(${lin(C.grey)},${lin(C.rose)},h),.72*step(.42,g2)*clamp(min(f-.74-.12*h,.93-f)/(.03+px),0.,1.));
c*=(.90+.18*bk.w)*(1.+.22*(ra.b-.5)+.20*(rb.a-.5));
c=mix(c,${lin(C.light)},(.18+.42*h)*smoothstep(.86,.98,f)*(1.-px));
c=mix(c,${lin(C.joint)},(.30+.45*g2)*(1.-smoothstep(.0,.05+.10*g2+px,f))*(.25+.75*run)*(.45+.55*fine)+.20*fine*step(.45,h2)*run*(1.-smoothstep(.03,.20,f2)));
${''/* few cracks, but tall ones: a crack goes up through every bed, wide and in deep cool shade (a gully between two buttresses); most of the joints between the blocks are hardly there: drawn all alike they made a wall of bricks (Khoa, Dec 31 2026) */}
vec2 be=(.5-abs(bf))*vec2(15.,12.),cd=fract(sin(floor(bg+.5)*vec2(17.3,23.9)+ph)*631.7);float tn=.9*(rb.a-.5)+1.1*(ra.a-.5);vec2 gl=smoothstep(.50,.66,cd)*(1.-smoothstep(vec2(.1),1.2+2.2*cd,be+tn));float gu=max(gl.x,gl.y),cr=1.5-1.5*gu;
c*=1.-gu*vec3(.60,.62,.50);
${''/* from near: some layers are broken into stones, some joints closed; where a joint would run along the face itself (par) there is none */}
{float n3=fract(h2*53.7+h*19.1),sz=2.4+4.*n3;vec2 j=(vec2(bg.x*15.,bg.y*12.)+2.2*(ra.gb-.5)+.5*f2)/sz+vec2(h2*7.3+h*3.7,h2*5.1+g2*2.9),ji=floor(j),jf=j-ji,jx=dFdx(j),jy=dFdy(j);float sp=length(vec2(length(dFdx(${p})),length(dFdy(${p})))),near=1.-smoothstep(.015,.07,sp);if(near>0.){vec2 fw=vec2(length(vec2(jx.x,jy.x)),length(vec2(jx.y,jy.y))),par=smoothstep(.45,.8,fw/max(sp,1e-5)*sz),nb=floor(j+.5),open=step(.66,fract(sin(nb*vec2(12.7,31.1)+i2*3.3+qi*7.7)*517.3));vec2 e=(.5-abs(jf-.5)-.012*rb.b)/max(fw,vec2(1e-5));
float o=fract(sin(dot(ji,vec2(41.3,17.9))+qi*5.1+i2*2.3)*913.7),l=max(par.x*open.x*(1.-smoothstep(-.3,1.,e.x)),par.y*open.y*(1.-smoothstep(-.3,1.,e.y))),gr=texture2D(uRock,gq).b-.5;
c*=1.+near*(.11*(o-.5)+.36*gr);c=mix(c,${lin(C.joint)},near*(.30+.8*gr)*l);
float s2=fwidth(f2);c=mix(c,${lin(C.joint)},near*.26*run*step(.3,h2)*(1.-smoothstep(.5*s2,1.8*s2+.02,f2)));}}`;
/** At the foot beside a beach the sand has drifted up against the stone: there the ground's own sand is drawn (its branch in skinMaterial.ts reads `mq`), along a torn line. */
/** What of the stone is a hillside of grass: by its steepness, one clear thing or the other (Khoa, Dec 31 2026, of green blots all over a slope: "don't love the way the green is on the side of this hill"). What one could nearly walk on is lawn, drawn by the
 *  lawn's own words (`mq`), and there the stone's are not worked out at all; what is steep is rock; between them a wide torn change (`gk`). The ribs of stone in it are blocks (brink.ts RIBS). Beside the lawn's edge the grass reaches a little further. */
export const ROCK=`vec4 mq=vMix;float sunw=0.,gk=-1.,sl=-9.;vec3 rk=vec3(0.);if(vMix.w<-.3&&vIn.x>-5.&&vGT.y>2.){sl=(vIn.y-.60)*9.+min((vGT.y-3.)*.6,0.)+1.1*smoothstep(.40,.58,vIn.y)*(1.-smoothstep(.2,2.6,vMix.y));if(sl>1.8)mq=vec4(9.,9.,.62,1.);}
if(mq.w<-.3){vec4 ra=texture2D(uCoveSand,vec2((vGT.x+vGT.z)*.075,vGT.y*.05)),rb=texture2D(uCoveSand,vec2((vGT.x-vGT.z)*.21,vGT.y*.13)+.37);vec2 gq=vec2((vGT.x+vGT.z)*.61,vGT.y*.55),bq=vec2((vGT.x-vGT.z)*.9,vGT.y*.07);
${''/* a stone that lies is looked at from above: read by its height the pictures were drawn out over it into metres of smear */}float lie=smoothstep(.40,.62,vIn.y);{vec2 p1=mat2(.8,.6,-.6,.8)*vGT.xz*.075,p2=vGT.zx*vec2(.19,-.19)+.37,ax=dFdx(p1),ay=dFdy(p1),bx=dFdx(p2),by=dFdy(p2);if(lie>0.){ra=mix(ra,textureGrad(uCoveSand,p1,ax,ay),lie);rb=mix(rb,textureGrad(uCoveSand,p2,bx,by),lie);}}if(lie>.5){gq=vGT.xz*.58;bq=vGT.xz*.33;}
if(vIn.x>-1.2&&vGT.y<.12+.24*clamp(vIn.x,0.,1.5)+.9*(ra.a-.5)+.5*sin(vGT.x*.7+vGT.z*.9)*.4)mq=vec4(-6.,9.,.62,1.);else{
${LAYERS('vGT','vMix.z',1).replaceAll('uRock','uCoveSand')}
c=mix(c,${lin(C.light)},.40*smoothstep(.55,.9,vIn.y));
${''/* large light and shade: rose and ochre towards the sun, violet-brown away from it, darker down towards the water */}
#if NUM_DIR_LIGHTS > 0
sunw=dot(normalize(vNormal),directionalLights[0].direction);
#endif
c*=mix(vec3(.66,.67,.82),vec3(1.03,1.,.96),clamp(sunw*1.25+.3*ra.a+.16,0.,1.))*mix(vec3(.72,.72,.78),vec3(1.),clamp(vGT.y*.16+.8*ra.b-.3,0.,1.));
{float bl=texture2D(uCoveSand,bq).b;${''/* a ledge here and there carries grass, hanging in strands */}if(vGT.y>3.&&fract(h*31.7+bk.x*5.3)>.70)c=mix(c,TURF*(.55+.9*bl),(1.-smoothstep(.34,.52,vIn.y))*min(vGT.y*.5-1.5,1.)*smoothstep(.80,.88,f+.45*(bl-.5))*clamp(5.*ra.b+2.*rb.b-3.1,0.,1.));c*=.70+.30*clamp(vMix.y*1.3+.8*(ra.b-.5)+lie,0.,1.);}${''/* the shade under the turf that hangs over the edge (brink.ts). No green is painted on the stone there: a face whose corners all lie at the lawn's edge was one flat green board (Khoa, Dec 31 2026) */}
${''/* the foot: wet and dark up to where the sea throws its water, along a torn line, a thin shine of water on it that comes and goes; at the water a line of froth that climbs and sinks with the swell and is broken into pieces; under it the stone goes away into the colour of the sea */}
float w0=vGT.y+.43,sw=.5+.5*sin(uWindT*1.15+vGT.x*.21+vGT.z*.27+2.*ra.b),tide=.75+1.7*(ra.a-.5)+.45*(rb.a-.5)+.25*sw;vec4 hit=w0<6.?texture2D(uWet,(vGT.xz-uWetBox.xy)/uWetBox.zw):vec4(0.);float wetH=8.*hit.g*smoothstep(0.,.5,hit.r)*(.70+.62*(rb.b-.3)+.45*(ra.a-.5));tide=max(tide,wetH);c=mix(c*vec3(.40,.41,.46),c,smoothstep(-.10,.16,w0-tide));
if(w0>0.){float up=.02+.9*min(fwidth(vGT.y),.35)+.42*smoothstep(.05,.13,fwidth(vGT.y))${''/* from the air it stays as wide as a line one can see */}+.13*sw*sw*(.35+1.3*ra.b)+.24*hit.b*(.1+1.3*rb.b),brk=0.,r=.5*rb.b+.5*texture2D(uCoveSand,vec2((vGT.x+vGT.z)*.43+.03*uWindT,vGT.y*.6-.05*uWindT)).a;${''/* from far the foot was one thin even line: there it is wide on the open side and thin in the lee, broken in places, and swells and thins as waves pass along the coast (seconds, some 40 m from one to the next) */}float fr=smoothstep(.06,.16,fwidth(vGT.y));if(fr>0.){vec4 lo=texture2D(uCoveSand,vGT.xz*.017+.0015*uWindT);float ps=.5+.5*sin(uWindT*.8-vGT.x*.09-vGT.z*.15+5.*lo.b),op=smoothstep(-415.,-480.,vGT.x);ps*=ps;up=mix(up,.05+.9*min(fwidth(vGT.y),.35)+(.35+.65*op)*(.08+1.35*ps*(.30+.9*lo.a)),fr);brk=fr*(1.3*(lo.b-.5)+.50*(ps-.42));}
c=mix(c,vec3(.80,.98,1.12),(1.-smoothstep(up-.03,up+.02+.3*min(fwidth(vGT.y),.3),w0+(.16+.5*fr)*(r-.5)))*smoothstep(.40,.56,r+brk+.16*sw+.12*hit.b));
if(hit.b>.02&&w0<wetH){${''/* what was thrown up runs down again: narrow threads in pieces that slide down, fewer and lower until they stop */}vec3 fx=dFdx(vGT),fy=dFdy(vGT),fn=normalize(cross(fx,fy)+vec3(0.,1e-9,0.));vec2 tn=normalize(vec2(-fn.z,fn.x)+1e-6);float al=dot(vGT.xz,tn)${''/* along the face. Each thread has a lane of its own: it runs down a step, slips aside on the ledge, runs on, thins and stops */}*1.9+.55*sin(floor(w0*1.7+.5*sin(vGT.x*.9))*7.1)+.18*sin(w0*2.9+vGT.x),id=floor(al),r1=fract(sin(id*12.99)*437.5),r2=fract(r1*91.7),far=length(vec2(length(fx),length(fy))),wd=.03+.05*r2+far*1.1,ln=step(.45,r1)*(1.-smoothstep(wd*.4,wd,abs(al-id-.5-.5*(r2-.5))))*smoothstep(-.1,.6,sin(w0*(2.5+3.*r1)+uWindT*(4.+3.*r2)+r1*40.))*(1.-smoothstep(.35*wetH*hit.b,wetH*(.25+.75*hit.b),w0))*(1.-smoothstep(.30,.62,abs(fn.y)))*(1.-smoothstep(.02,.07,far));c=mix(c,vec3(.66,.80,.86),.55*ln*smoothstep(.02,.4,hit.b));}}gk=smoothstep(0.,.42,sl+1.5*(ra.a-.5)+1.1*(rb.b-.5));if(gk>0.){${''/* the rim of the grass: a little shade under it, then the lawn (TAIL) */}rk=c*(1.-.30*gk);mq=vec4(9.,9.,.62,1.);}diffuseColor.rgb=c;}}
`;
/** Behind the lawn's words: rock and grass laid over each other where both were drawn. */
export const TAIL='if(gk>0.&&gk<1.)diffuseColor.rgb=mix(rk,diffuseColor.rgb,gk);\n';
/** The clear water window's floor (reefTropical.ts REEF.floor). */
const FLOOR=4.2;
/** Under water the stone goes away into what lies there: first the sea's own light on it, then the bed's colour as the clear water window draws it (reefTropical.ts under, sandAt, lamp, seaOver: the same numbers), all of it before its lower edge:
 *  the foot was a dark slab with a cut edge on the pale bed (owner's pictures, Dec 30 2026). Without the surf's colours only a plain turquoise. */
function sink(sh:Parameters<Mat['onBeforeCompile']>[0]){const u=SEA_SURF.m?.SEA_SURF_UNIFORMS.uSf,W=SEA_SURF.m?.WATER_UNIFORMS,at='#include <colorspace_fragment>',F=sh.fragmentShader;if(!u||!W)return;if(!F.includes(at))throw new Error('west rock: '+at);sh.uniforms.uSf=u;sh.uniforms.uIsleTex=W.uIsleTex;sh.uniforms.uIsleBox=W.uIsleBox;
 sh.fragmentShader=(/uniform vec3 uSf\[/.test(F)?F.replace(/uniform vec3 uSf\[\d+\]/,'uniform vec3 uSf[28]'):F.replace('varying vec4 vMix;','varying vec4 vMix;uniform vec3 uSf[28];')).replace(at,()=>`if(vMix.w<-.3&&vGT.y<-.43){float h=-.43-vGT.y,dk=uSf[12].x*2.*(1.-smoothstep(.54,.68,uSf[12].x)),day=1.-min(uSf[12].x*2.,1.);
vec3 v=normalize(cameraPosition-vGT);float L=h*(1.+.5*(1.-clamp(v.y*1.4,0.,1.)));vec3 k=exp(-mix(vec3(.26,.050,.030),vec3(.15,.062,.040),dk)*L),w=mix(uSf[2],uSf[1],smoothstep(1.5,6.,h))*(1.-k)*mix(vec3(.75,.95,1.25),vec3(1.,.95,1.1),dk);
${''/* the bed where this look would meet it, as deep as it is drawn there: with one depth for all (2.8 m) every stone stood in the pale shallows as a prism of dark glass */}vec2 q=vGT.xz;vec4 f=texture2D(uIsleTex,(q-uIsleBox.xy)/uIsleBox.zw);float b=.05+${FLOOR}*(1.-exp(-max(f.r,0.)/3.4));q-=v.xz/max(v.y,.12)*clamp(b-h,0.,3.);f=texture2D(uIsleTex,(q-uIsleBox.xy)/uIsleBox.zw);float d=max(f.r,0.);b=.05+${FLOOR}*(1.-exp(-d/3.4));
float Lb=b*uSf[25].z*(1.+.5*(1.-clamp(v.y*1.4,0.,1.))),s=smoothstep(-.35,.95,normalize(uSf[11]+vec3(0.,.75,0.)).y),far=distance(cameraPosition,vGT);vec3 kb=exp(-mix(vec3(.26,.050,.030),vec3(.15,.062,.040),dk)*Lb),wb=mix(uSf[2],uSf[1],smoothstep(1.5,6.,b*uSf[25].z))*(1.-kb)*mix(vec3(.75,.95,1.25),vec3(1.,.95,1.1),dk);
vec3 bed=mix(uSf[20],uSf[26],.7*smoothstep(.2,2.,b))*(.81+.16*f.g+.12*f.b);bed=mix(bed,uSf[2],uSf[27].z*smoothstep(2.4,.4,b));bed*=uSf[10]*.5*mix(vec3(1.),vec3(1.55,1.12,1.12),dk)+uSf[6]*uSf[10]*s*(.50+.25*(1.-.5*dk))*mix(vec3(1.),vec3(1.60,1.44,1.95),dk);
bed=bed*kb+wb;bed=mix(bed,mix(uSf[21],uSf[2],min(d*.04,1.)),max(max(smoothstep(5.,24.,d)*.92,day*mix(.22+.40*smoothstep(8.,40.,far),.04+.50*smoothstep(12.,46.,far),uSf[25].y)*clamp(b*1.2,0.,1.)),.58*(1.-day)*min(b*1.3,1.)));
float tear=texture2D(uCoveSand,vec2((vGT.x+vGT.z)*.11,(vGT.x-vGT.z)*.11+vGT.y*.23)).a-.5;gl_FragColor.rgb=mix(gl_FragColor.rgb*k+w,bed,smoothstep(.04,1.05,h+.7*tear));}
`+at);}
/** The ground up here (Khoa, Dec 31 2026): a way that is wide where one stops (look-outs, where two ways meet) and thin where nobody walks, its edge torn, stones and tufts in it, brown earth instead of beach sand;
 *  a lawn without the painted large shade fields (they looked like shadows of nothing), with dry and deep patches of several sizes, strokes one can see at one's feet and evening light on the slopes that face the sun. */
const STOPS=[[-456,-143,1.1],[-430,-231,.9],[-461.5,-66,1.0],[-430.5,103,1.0]] as const;
/** The ways' ends up there: x, z, and which way they were going (scripts/west/shape.cjs PATHS). */
const ENDS=[[-430,-231,-.94,-.34],[-462,-56,0,1],[-430,105,.31,.95]] as const;
function ground(cut:(a:string,b:string)=>void){
 cut('float worn=mq.z-mq.y',`
#if NUM_DIR_LIGHTS > 0
sunw=dot(vNormal,directionalLights[0].direction);
#endif
vec2 gp=vGT.xz,gw=fwidth(gp),gtx=dFdx(gp)*.3672,gty=dFdy(gp)*.3672;float sp=gw.x+gw.y,hill=clamp(vGT.y*.55-.9,0.,1.),stop=0.;if(fwidth(mq.y)>2.*sp+.001)stop=-9.;${''/* between two ways the side changes: a thin false way ran there */}else if(abs(mq.y)<4.5){stop=${STOPS.map(([x,z,r])=>`${r.toFixed(1)}*(1.-smoothstep(.8,5.5,distance(gp,vec2(${x.toFixed(1)},${z.toFixed(1)}))))`).join('+')};${''/* where a way ends it runs out in the grass: the net's own numbers went on past the end in pieces */}vec2 we;${ENDS.map(([x,z,a,b])=>`we=gp-vec2(${x.toFixed(1)},${z.toFixed(1)});if(dot(we,we)<290.)stop-=1.3*max(0.,dot(we,vec2(${a.toFixed(2)},${b.toFixed(2)}))-.7+1.6*(gt.a-.5));`).join('')}}float way=.88+.42*n,worn=mq.z*way+stop-abs(mq.y)-1.1*max(gt.a-.62,0.)`);
 cut('torn*0.42-worn','torn*.36-worn');
 /* down at the foot (this coast only: the south cove keeps its own) the lawn thins out into the beach in tufts, as the island's own rim does (shoreAll/lawnRim.ts), without the dark lip */
 cut('ce=min(mq.x+torn,','foot=(1.-hill)*step(gp.x,-330.),tuft=foot>0.&&abs(mq.x)<2.4?textureGrad(uGroundTile,gp*.3672,gtx,gty).r-.5:0.,ce=min((mq.x+.2*foot+torn-1.1*foot*tuft)*(1.-.66*foot),');
 cut('clamp(2.-ce,0.,1.)','clamp(2.-ce,0.,1.)*(1.-foot)');
 cut('vec3 lawn=',`float pt=1.3*n+1.8*(gt.a-.5)+.4*gs,dry=clamp(pt,0.,1.),dew=clamp(-pt,0.,1.);cg+=vec3(.2,.15,.06)*lo*.85;
cg*=1.+hill*(vec3(.25,.11,-.10)*dry-vec3(.13,.03,.07)*dew)+vec3(.20,.12,-.02)*clamp(sunw*1.5-.15,0.,1.);
{float nr=clamp(1.3-sp*20.,0.,1.);if(nr>0.)cg*=1.+nr*vec3(.62,.60,.40)*(texture2D(uGroundTile,mat2(.8,.6,-.6,.8)*gp*.37).r-.5);}
vec3 lawn=`);
 cut('diffuseColor.rgb=mix(diffuseColor.rgb,lawn,ck);',`if(ck<1.){vec4 pb=texture2D(uCoveSand,gp*.83);diffuseColor.rgb*=mix(vec3(1.),vec3(.88,.79,.66)*(.80+.24*clamp(worn*1.8+.3,0.,1.)+.16*(pb.a-.5)),hill);diffuseColor.rgb=mix(diffuseColor.rgb,${lin(C.pale)},hill*.55*smoothstep(.70,.78,pb.b)*clamp(n*3.+.3,0.,1.));}diffuseColor.rgb=mix(diffuseColor.rgb,lawn,ck);`);}
/** The cove's material with the rock branch, and with the island's wind for what grows on the cliffs (marks in the uv slot, as on the island's own pieces). */
export function withRock(m:Mat):Mat{const first=m.onBeforeCompile,key=m.customProgramCacheKey;m.customProgramCacheKey=()=>key.call(m)+'-west15-light2';const wind={userData:{}} as unknown as Mat;patchIslandWind(wind);
 m.onBeforeCompile=(sh,r)=>{first.call(m,sh,r);wind.onBeforeCompile(sh,r);if(!sh.fragmentShader.includes('varying vec4 vMix'))return;const cut=(a:string,b:string)=>{const o=sh.fragmentShader.replace(a,()=>b);if(o===sh.fragmentShader)throw new Error('west rock: '+a);sh.fragmentShader=o;};
  const F=sh.fragmentShader,at=F.indexOf('\nif(vMix.w>.3){'),end=F.indexOf('#endif\nif(uGroundGrain',at);if(at<0||end<0)throw new Error('west rock: the ground has changed');const turf=/vec3 lawn=(vec3\([^)]*\))\*cg(\*uGrassTone)?\s*(#ifdef COMIC_GRADE2\s*\*vec3\([^)]*\)\s*#endif)?/.exec(F);if(!turf)throw new Error('west rock: no lawn');/* what grows on the rock has the lawn's own colour, at every hour */sh.fragmentShader=F.slice(0,at)+'\nvec3 turf='+turf[1]+(turf[2]??'')+'\n'+(turf[3]??'')+'\n;\n'+ROCK.replaceAll('TURF','turf')+F.slice(at+1,end).replaceAll('vMix','mq').replace(/\}\s*$/,()=>TAIL+'}\n')+F.slice(end);cut('varying vec4 vMix;','varying vec4 vMix;uniform float uWindT;uniform sampler2D uWet;uniform vec4 uWetBox;uniform sampler2D uIsleTex;uniform vec4 uIsleBox;');if(!WET.tex.value){const t=WET.tex.value=new DataTexture(new Uint8Array(4),1,1);t.needsUpdate=true;}sh.uniforms.uWet=WET.tex;sh.uniforms.uWetBox={value:WET.box};sink(sh);ground(cut);rockLight(cut);/* the palms give way before the player as on the rest of the island: leaves open, a trunk turns half see-through (Jan 1 2027) */cutHole(sh as never,'false','vColor.r>vColor.g*1.06','vMix.w>-.3&&vMix.w<.3&&vIn.x>8.5');};return m;}
const SAND=[.8796,.6724,.3564],STONE=[.40,.36,.30],LAWN=[.12,.20,.10];
/** The whole coast is ONE mesh: rock, ground, sand and what grows there, one draw and one in the shadows. Its list is written anew for each picture: only the stretches and the plants that are in it, each plant in the form for its distance
 *  (from near, plain, or a few faces from afar: plants.ts SKETCH). A step (BESIDE, metres) beside the picture is listed too, and what has gone out of it stays until it is ASIDE corners. */
const WAKE=130,BESIDE=4,ASIDE=420,STRETCH=32,CASTS=3,view={m:null as THREE.Matrix4|null,f:null as THREE.Frustum|null};
type Item={/** its runs in the list: near, plain, sketch; [from, how many] */runs:(readonly [number,number])[];ball:{x:number;y:number;z:number;r:number};spot?:{x:number;y:number;z:number};near:number};
export type Dressed={mesh:THREE.Mesh;/** where a grown thing's corners are (propReactions.ts) */of:(k:number)=>{attribute:THREE.BufferAttribute;start:number;count:number}[]};
/** Faces in the shadows, for the measurements. */
export const SHADOW={faces:0};
let near2:()=>number=()=>3600;
export const setNear=(f:()=>number)=>{near2=f;};
export function layWest(T:typeof THREE,mesh:THREE.Mesh,grown:readonly Grown[]=[]):Dressed{const whole0=westParts(),L=cave()?.cut(whole0)??whole0/* ?cave=1: the arch is a hole */,n0=L.reduce((a,p)=>a+p.shore.length,0),n=n0+grown.reduce((a,g)=>a+g.parts.reduce((b,p)=>b+p.n,0),0),pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),mix=new Float32Array(n*4),shore=new Float32Array(n).fill(9),uv=new Float32Array(n*2);
 const phone=budgetPhone(),list:number[]=[],items:Item[]=[],cast:number[]=[],stretch=new Map<string,number[]>(),starts:{start:number;count:number}[][]=[];let at=0;
 const ball=(ix:readonly number[]|Uint32Array,o:number)=>{let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;for(const i of ix){const q=(i+o)*3;x0=Math.min(x0,pos[q]);x1=Math.max(x1,pos[q]);y0=Math.min(y0,pos[q+1]);y1=Math.max(y1,pos[q+1]);z0=Math.min(z0,pos[q+2]);z1=Math.max(z1,pos[q+2]);}return {x:(x0+x1)/2,y:(y0+y1)/2,z:(z0+z1)/2,r:Math.hypot(x1-x0,y1-y0,z1-z0)/2};};
 for(const p of L){const m=p.shore.length,P=p.pos;for(let i=0;i<m;i++)if(p.mix[i*4+3]<-.3)uv[(at+i)*2]=-STONE_OWN;pos.set(P,at*3);nor.set(p.nor,at*3);mix.set(p.mix,at*4);shore.set(p.shore,at);for(let i=0;i<m;i++)col.set(p.mix[i*4+3]<0?STONE:p.mix[i*4]>0?LAWN:SAND,(at+i)*3);
  for(let i=0;i<p.index.length;i+=3){const f=[p.index[i],p.index[i+1],p.index[i+2]],[a,b,c]=f.map(q=>q*3),ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],s=-288*(uy*vz-uz*vy)+252*(uz*vx-ux*vz)+198*(ux*vy-uy*vx),x=(P[a]+P[b]+P[c])/3,z=(P[a+2]+P[b+2]+P[c+2])/3;
   /* what looks away from the sun throws the shadow */if(s<0&&Math.max(P[a+1],P[b+1],P[c+1])>CASTS)cast.push(...f.map(q=>q+at));const k=String(Math.floor(z/STRETCH))+(p.id==='south'&&x<-452&&z>60?':isle':'');let l=stretch.get(k);if(!l)stretch.set(k,l=[]);l.push(...f.map(q=>q+at));}at+=m;}
 for(const l of stretch.values()){const r=[list.length,l.length] as const;for(const i of l)list.push(i);items.push({runs:[r,r,r],ball:ball(l,0),near:0});}const land=list.length;
 for(const g of grown){const runs:[number,number][]=[],own:{start:number;count:number}[]=[],base=new Map<Part,number>();for(const p of g.parts){base.set(p,at);own.push({start:at,count:p.n});([pos,nor,col,uv] as const).forEach((o,q)=>{const [a,w]=p.A[q];o.set(a.subarray(0,p.n*w),at*w);});at+=p.n;}
  for(const lods of [[0,2],[0,1],[3]]){const from=list.length;for(const p of g.parts)if(lods.includes(p.lod))for(const i of p.idx)list.push(i+base.get(p)!);runs.push([from,list.length-from]);}
  /* on a phone only the palms throw a shadow, their crowns with every third frond: what stands lower cost 7,000 faces each time the shadow is drawn anew */const far=g.parts.find(p=>p.lod===3);{const high=g.box.max.y-g.box.min.y,y=far?.A[0][0];if(far&&y&&(!phone||high>2.8))for(let i=0;i<far.idx.length;i+=3){if(phone&&i%9>2&&y[far.idx[i]*3+1]>g.box.min.y+high*.55)continue;for(let q=0;q<3;q++)cast.push(far.idx[i+q]+base.get(far)!);}}const b=g.box;items.push({runs,ball:{x:(b.min.x+b.max.x)/2,y:(b.min.y+b.max.y)/2,z:(b.min.z+b.max.z)/2,r:Math.hypot(b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z)/2},spot:g.spot,near:g.near});starts.push(own);}
 const shadow=cast.length;SHADOW.faces=shadow/3;const whole=shadow+list.length,most=items.reduce((a,q)=>a+Math.max(...q.runs.map(r=>r[1])),0),index=new Uint16Array(whole+most);index.set(cast);index.set(list,shadow);
 const g=new T.BufferGeometry(),put=(k:string,a:Float32Array,s:number)=>{const b=new T.BufferAttribute(a,s);g.setAttribute(k,b);return b;},attribute=put('position',pos,3);put('normal',nor,3);put('color',col,3);put('aMix',mix,4);put('aShore',shore,1);put('uv',uv,2);const picture=new T.BufferAttribute(index,1).setUsage(T.DynamicDrawUsage);g.setIndex(picture);g.computeBoundingSphere();g.computeBoundingBox();g.setDrawRange(shadow,land);
 const V=view.m??=new T.Matrix4(),F=view.f??=new T.Frustum(),on=new Uint8Array(items.length)/* 0 not listed, 1 near, 2 plain, 3 sketch */,want=new Uint8Array(items.length);let end=0;
 let crash:Crash|null|undefined;/* the waves that break on the rock (crash.ts): fetched when the eye is within WAKE metres of it, asleep whenever the rock is out of the picture */
 const wake=(r:THREE.WebGLRenderer,cam:THREE.Camera,x:number,y:number,z:number)=>{if(crash)crash.frame(x,y,z);else if(crash===undefined&&mesh.parent&&SEA_SURF.m&&newLandDistance(x,z)<WAKE){crash=null;void import('./crash').then(m=>{if(mesh.parent){/* the game's own splash, softer with the way (it keeps to the sound settings itself) */crash=m.createCrash((k,d)=>document.dispatchEvent(new CustomEvent('fi2-job-cue',{detail:{cue:'splash-far',gain:(.22+.5*k)*(1.15-d/34)}})));crash.warm(r,cam,mesh.parent as THREE.Scene);mesh.parent.add(crash.group);}},()=>{/* no download: the sea as it is */});}};
 const compose=()=>{let w=whole;on.set(want);for(let i=0;i<on.length;i++)if(on[i]){const [a,c]=items[i].runs[on[i]-1];index.copyWithin(w,shadow+a,shadow+a+c);w+=c;}end=w-whole;picture.clearUpdateRanges();picture.addUpdateRange(whole,end);picture.needsUpdate=true;};
 mesh.geometry.dispose();mesh.geometry=g;mesh.userData.shadowCount=shadow;mesh.onBeforeShadow=()=>{g.setDrawRange(0,shadow);};mesh.onAfterShadow=()=>{g.setDrawRange(shadow,land);};
 mesh.onBeforeRender=(renderer,_s,camera)=>{if((camera as THREE.OrthographicCamera).isOrthographicCamera){g.setDrawRange(shadow,land);return;}/* the maps of land and water: the land alone */V.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);F.setFromProjectionMatrix(V);const e=camera.matrixWorld.elements,r2=near2();wake(renderer,camera,e[12],e[13],e[14]);let late=false,aside=0;
  for(let i=0;i<items.length;i++){const q=items[i],b=q.ball;let d=1e9;for(const p of F.planes)d=Math.min(d,p.normal.x*b.x+p.normal.y*b.y+p.normal.z*b.z+p.constant);d+=b.r;const s=q.spot,m=s?(s.x-e[12])**2+(s.y-e[13])**2+(s.z-e[14])**2:0,k=on[i],form=!s?1:m<r2*q.near*(k===1?1.15:1)?1:m<r2*SKETCH*(k===2?1.1:1)?2:3;
   want[i]=d>-BESIDE?form:0;if(!want[i]){if(k)aside+=q.runs[k-1][1];}else if(d>-.6&&k!==form)late=true;}
  if(late||aside>ASIDE)compose();g.setDrawRange(whole,end);};
 return {mesh,of:k=>starts[k].map(r=>({attribute,...r}))};}
export function westMeshes(T:typeof THREE,material:Mat):THREE.Mesh[]{const m=new T.Mesh(new T.BufferGeometry(),material);m.name='island-chunk-west';m.castShadow=m.receiveShadow=true;m.matrixAutoUpdate=false;layWest(T,m);m.updateMatrix();m.add(layBrink(T,material));return [m];}
