/**
 * REEF-TROPICAL (Dec 23 2026, part of sea_surf, on since Dec 24; _recovery-nov20/REEF-TROPICAL.md). Owner: "the coral area of the ocean doesn't look great yet, need to be more tropical". A lazy piece, handed
 * over through reefSwitch.ts before the island is built; clearWindow.ts (the see-through window over the shallows) then draws this reef in place of its even scatter.
 *  - Bodies: the reef is a set of patches on a world grid (seeded: the same reef at the same place every time): small gardens and sea grass meadows near the beach, spurs that run out to sea with sand channels
 *    between them, a broken wall of big heads outside; stretches of coast that are thick with it and stretches of clean sand. `patchAt` is the one place that decides.
 *  - Map: the patches are painted into ONE small picture round the window (256 x 256, 1 m a texel, redrawn when the window steps on): the living turf, each patch in its leading colour. The bed reads it, so a reef
 *    keeps its shape as far as one sees, also past the last modelled coral.
 *  - Corals: five clusters (heads, staghorn, tables, sponges, grass), one instanced draw each, two colours a piece; nearest patches first until the triangle budget is spent (REEF.budget, not above the old scatter's).
 *  - Light: own small programs in the surf water's colours (uSf, seaSurfText.ts): no lamps, no tone mapping, 2 to 4 picture reads for the bed and 1 for a coral (the old ones: 5 and 3, and the whole lamp block).
 */
import * as T from 'three';
import {SEA_SURF} from '../../graphics/seaSurf';
import {FOAM_M} from '../../graphics/islandSea';
import {CLEAR_WIN_GLSL,CLEAR_WIN_UNIFORMS,WATER_UNIFORMS,clearWinNoise} from '../../graphics/waterSurface';
import {UW_SURFACE,uwDepthAt} from '../fishing/underwater';
import {distanceToLandableDeck} from '../landableDecks';
import {Shape,dice,rgb,type Paint,type V3} from '../../under/shapes';

export const REEF={cell:9.2,map:256,floor:4.2,/** triangles of coral and grass: [desktop tier 0, phones and tier 1] */budget:[22000,7800] as const,/** west of the new stadium coast */west:800,/** see scatter: less coral west of x (phones); under `few` patches `each` triangles a patch and no fish */sparse:{x:-360,less:850,few:8,each:148},maxPieces:260,/** from here on a patch is one piece (m from the look point) */off:[62,34] as const,top:.42} as const;
/** The middle-sized bays of the lagoon's edge (JS and GLSL the same). */
const bay=(x:number,z:number)=>.5+.5*Math.sin(x*.24+1.7*Math.sin(z*.2))*Math.sin(z*.29+1.7*Math.sin(x*.17));
/** The uneven outer edge of the lagoon: bays, tongues, broken pieces (JS and GLSL the same). Never under .85: seeRect.ts counts on it. */
export const reefK=(x:number,z:number)=>.85+.15*clearWinNoise(x,z)+.34*bay(x,z);
const WIN_D='float n=clearWinW(xz,.07,.045,31.);return d>0.?d*(.85+.35*n):d;',WIN_D_TO='float n=clearWinW(xz,.07,.045,31.),m=.5+.5*sin(xz.x*.24+1.7*sin(xz.y*.2))*sin(xz.y*.29+1.7*sin(xz.x*.17));return d>0.?d*(.85+.15*n+.34*m):d;';
export const REEF_WIN_GLSL=CLEAR_WIN_GLSL.replace(WIN_D,WIN_D_TO);
/** The ocean's finished source: the uneven edge, and less of the sea's own colour over the bed (the depth colours it). */
export const reefOcean=(s:{fragmentShader:string})=>{s.fragmentShader=s.fragmentShader.replace(WIN_D,WIN_D_TO).replace('mix(0.08,0.26,','mix(0.03,0.12,').replace('max(max(fo,sfA),uSeaBlue.w)','max(max(fo,sfA),uSeaBlue.w*.32)');};

const lin=(h:string)=>new T.Color(h);
/** Colour families: [lead, second, accent, turf]. */
export const FAMILIES=[['#ff5c9a','#ffa93f','#a874f2','#c0587f'],['#ff7626','#ffcb3d','#ee4680','#c46a3a'],['#8a55ee','#ff69b8','#3fcfc6','#8058b8'],['#ffbe1f','#ff6244','#7b62ee','#b89038'],['#0fbfae','#ffc94a','#ff629b','#2f9486'],['#ee3a68','#ff8d4d','#ffd86a','#b94a64']].map(f=>f.map(lin));
const GRASS=['#5fbf6a','#8ccf4e','#3fae7c'].map(lin),MEADOW=lin('#4f9a62');
const hash=(i:number,j:number,k:number)=>{let h=Math.imul(i|0,73856093)^Math.imul(j|0,19349663)^Math.imul(k,83492791);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
const sm=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};

// ---- the bodies -------------------------------------------------------------------------------------------------------------------
type Field={distance(x:number,z:number):number;lift(x:number,z:number):number};
/** One patch: middle, half sizes, turn (its long side), colour family, sort (0 garden, 1 spur, 2 wall, 3 meadow), shore distance, seed cell. */
export type Patch={x:number;z:number;a:number;b:number;c:number;s:number;fam:number;sort:0|1|2|3;d:number;i:number;j:number;far:number;/** pieces tried so far */done:number};
/** How thick the reef is on this stretch of coast (0 clean sand .. 1). */
export const reefRegion=(x:number,z:number)=>sm(.10,.38,clearWinNoise(x,z,.052,.083,57));
export function patchAt(f:Field,i:number,j:number,out:Patch):boolean{
 const C=REEF.cell,x=(i+.18+.64*hash(i,j,1))*C,z=(j+.18+.64*hash(i,j,2))*C,d=f.distance(x,z);if(!(d>3.4)||d*reefK(x,z)>20)return false;
 const g=reefRegion(x,z),h=hash(i,j,3),q=hash(i,j,4),inner=d<8,wall=d>13;
 if(h>(inner?.08+.50*g:wall?.14+.86*g:.05+.75*g))return false;
 // which way the sea lies: spurs run out to it, the wall runs along the coast
 const gx=f.distance(x+3,z)-f.distance(x-3,z),gz=f.distance(x,z+3)-f.distance(x,z-3),l=Math.hypot(gx,gz)||1,turn=(hash(i,j,5)-.5)*1.1,ct=Math.cos(turn),st=Math.sin(turn);let c=gx/l*ct-gz/l*st,s=gx/l*st+gz/l*ct;
 out.sort=inner?(q<.30?3:0):wall?2:q<.08?3:1;const r=hash(i,j,6);
 if(out.sort===0){out.a=1.7+r*1.3;out.b=1.4+r*.8;}else if(out.sort===3){out.a=3+r*2.4;out.b=1.8+r*1.2;[c,s]=[-s,c];}else if(out.sort===1){out.a=4.2+r*2.8;out.b=2.2+r*1.2;}else{out.a=4.8+r*3.6;out.b=2.7+r*1.5;[c,s]=[-s,c];}
 out.x=x;out.z=z;out.c=c;out.s=s;out.d=d;out.i=i;out.j=j;
 // neighbours share a colour more often than not: a garden, not confetti
 const n=clearWinNoise(x,z,.031,.058,91);out.fam=Math.floor((n*.999*FAMILIES.length*1.6+(hash(i,j,7)<.3?1+hash(i,j,8)*3:0)))%FAMILIES.length;out.far=out.done=0;return true;}

// ---- the clusters -----------------------------------------------------------------------------------------------------------------
export type ReefKind='head'|'stag'|'table'|'mass'|'grass';
export const REEF_KINDS:ReefKind[]=['head','stag','table','mass','grass'];
const ROCK=rgb('#7a7596');
const dome=(s:Shape,at:V3,r:number,P:Paint,seg:number,rings:number,flat=.78)=>s.blob(at,[r,r*flat,r],{tip:[0,.34],pat:1.8,ps:1.5/Math.max(.35,r),...P},{seg,rings,rough:.07,freq:1.3,seed:r*9+at[0]*3,low:.8});
const plate=(s:Shape,at:V3,r:number,h:number,P:Paint,seg:number,w:number)=>s.lathe(at,[[r*.20,-.1],[r*.93,h-r*.07],[r,h+r*.05],[0,h-r*.12]],seg,{tip:[-.75,.75],pat:.4,ps:1.4,ao:[.30,1],...P},{wob:(a,v)=>1+(.09*Math.sin(a*2+w)+.06*Math.sin(a*5+w*2))*Math.min(1,v*2)});
function finger(s:Shape,at:V3,a:number,out:number,h:number,r:number,P:Paint){const x=Math.cos(a),z=Math.sin(a),m:V3=[at[0]+x*out*.45,at[1]+h*.55,at[2]+z*out*.45];s.tube([at,m,[at[0]+x*out,at[1]+h,at[2]+z*out]],[r*1.25,r,r*.8],4,{tip:[0,.8],ao:[.5,1],sway:[0,.12],...P});
 const b=a+(Math.sin(a*7)>0?.9:-.9),q=.34*h+out*.12;s.tube([m,[m[0]+Math.cos(b)*q*.7,m[1]+q,m[2]+Math.sin(b)*q*.7]],[r*.9,r*.7],3,{tip:[.2,.8],sway:[.06,.14],...P});}
const MAKE:Record<ReefKind,()=>Shape>={
 // an old round head with younger ones leaning on it, and a small plate at its side
 head:()=>{const s=new Shape();s.blob([.05,-.30,.05],[1.02,.62,.94],{c:ROCK,tip:[0,.1],ao:[.75,.9]},{seg:9,rings:2,rough:.14,seed:3,low:.95});dome(s,[-.10,.10,0],.70,{slot:1},13,4);dome(s,[.62,-.06,.34],.40,{slot:.5},9,3);dome(s,[-.52,-.10,.58],.30,{slot:1},7,2);for(let i=0;i<3;i++){const a=i*2.1-.6,r=.15-.02*i,h=.78-.17*i;s.lathe([.40+Math.cos(a)*.17,-.05,-.62+Math.sin(a)*.17],[[r*.8,0],[r*1.25,h],[r*.8,h*.97],[0,h*.7]],7,{slot:.5,tip:[-.1,.6],ao:[.5,1]},{lean:[Math.cos(a)*.14,Math.sin(a)*.14-.1]});}return s.ground(.45,.5);},
 stag:()=>{const s=new Shape(),d=dice(11),b=s.n;for(let i=0;i<7;i++){const a=i*2.4+d()*.4,o=i?.45+.42*d():.08,q=i?.10+.18*d():0;finger(s,[Math.cos(a)*q,-.05,Math.sin(a)*q],a,o,(.92-.34*o)*(.85+.3*d()),.088,{slot:i%4===3?.5:1});}s.soft(b,[0,-.2,0],.35);return s.ground(.45,.45);},
 table:()=>{const s=new Shape();plate(s,[0,-.03,0],1,.62,{slot:1},22,1);plate(s,[.74,-.03,.46],.58,.34,{slot:1},11,4);plate(s,[-.60,-.03,.52],.44,.86,{slot:.5},10,2);return s.ground(.4,.5);},
 // a whole patch in one piece, for the ones further off: crowded lumps and plates in two colours (stretched to the patch's own half sizes)
 mass:()=>{const s=new Shape(),d=dice(23);for(let i=0;i<9;i++){const a=i*2.4,q=i?.30+.60*Math.sqrt(i/9):.05,r=(i?.30:.40)*(.85+.4*d()),slot=i%3===2?.5:1;if(i%4===3)plate(s,[Math.cos(a)*q,-.03,Math.sin(a)*q],r*1.1,.34+.2*d(),{slot},8,i);else dome(s,[Math.cos(a)*q,-.10,Math.sin(a)*q],r,{slot},7,2,1.25-.5*q);}return s.ground(.4,.45);},
 grass:()=>{const s=new Shape(),d=dice(5);for(let i=0;i<9;i++){const a=i*2.4,q=.05+.52*Math.sqrt(i/9),h=.5+d()*.45,x=Math.cos(a)*q,z=Math.sin(a)*q,b=a+1.57+(d()-.5),f=s.n;s.sheet(1,2,(u,v)=>{const w=(u-.5)*.10*(1-v*v*.9);return[x+Math.cos(b)*w+Math.cos(a)*v*v*.26,h*(v-.1*v*v)-.03,z+Math.sin(b)*w+Math.sin(a)*v*v*.26];},{slot:1,tip:[0,.55],ao:[.45,1],sway:[0,1]});s.soft(f,[0,-.4,0],.8);}return s;},
};
/** Which clusters a sort of patch grows, and how big: [kind, share, smallest, biggest]. */
const GROW:Record<0|1|2,readonly (readonly [ReefKind,number,number,number])[]>={
 0:[['stag',.34,.75,1.15],['head',.24,.6,1.0],['table',.42,.6,1.0]],
 1:[['head',.30,1.0,1.7],['stag',.30,1.1,1.7],['table',.40,.9,1.6]],
 2:[['head',.40,1.5,2.5],['table',.32,1.3,2.3],['stag',.28,1.5,2.2]]};

// ---- the light --------------------------------------------------------------------------------------------------------------------
const flat=new T.DataTexture(new Uint8Array([128,128,128,30]),1,1);flat.needsUpdate=true;
/** The froth picture of the surf sea (its A = the light net). seaSurfText.ts keeps it to itself: its strip patch hands it over in the uniforms. */
function froth():T.IUniform{const s={uniforms:{} as Record<string,T.IUniform>,vertexShader:'',fragmentShader:''};try{SEA_SURF.m?.surfStrip(s as never);}catch{/* only its uniforms are wanted */}return s.uniforms.uWaterNoise??{value:flat};}
const LIGHT=/* glsl */`
uniform vec3 uSf[20];uniform float uWaterTime,uWaterDetail;uniform sampler2D uFroth;
const float RY=${UW_SURFACE.toFixed(3)};
/** 1 at sunset (uSf[12].x = calm: 0 day, .5 sunset, .75 night). */
float dusk(){float c=uSf[12].x;return c*2.*(1.-smoothstep(.54,.68,c));}
/** The light net the waves throw on the bed: two slow copies of one picture, bright where both have a line. */
float net(vec2 p){if(uWaterDetail<.5)return .12;vec2 q=p*.165;float t=uWaterTime,a=texture2D(uFroth,q+t*vec2(.012,.008)).a,b=texture2D(uFroth,vec2(q.y,-q.x)*.83+t*vec2(-.010,.012)).a;return min(a,b)*1.7+min(max(a,b),.4)*.34;}
/** What h metres of clear water leave of a colour, and the sea's own light in it. */
vec3 under(vec3 c,vec3 p,float h){vec3 v=normalize(cameraPosition-p);float L=h*(1.+.5*(1.-clamp(v.y*1.4,0.,1.)));vec3 k=exp(-mix(vec3(.27,.075,.020),vec3(.13,.085,.035),dusk())*L);return c*k+mix(uSf[2],uSf[1],smoothstep(1.5,6.,h))*(1.-k)*mix(vec3(.6,.92,1.5),vec3(1.5,.80,1.25),dusk());}
vec3 lamp(vec3 alb,vec3 n,float n2,float ao){float s=dot(n,normalize(uSf[11]+vec3(0.,.75,0.))),b=smoothstep(-.35,.95,s);
 vec3 amb=mix(uSf[1]*.32+.05,uSf[10]*.50,n.y*.5+.5);float w=dusk();return alb*(amb*ao*mix(vec3(1.),vec3(1.55,1.12,1.12),w)+uSf[6]*uSf[10]*(b*(.50+n2*1.1))*mix(ao,1.,.4)*mix(vec3(1.),vec3(1.72,1.36,1.38),w));}
`;
const BED_V=(floor:number)=>/* glsl */`
uniform sampler2D uIsleTex;uniform vec4 uIsleBox;uniform float uIsle;varying vec3 vP;
vec4 isle(vec2 xz){vec2 uv=(xz-uIsleBox.xy)/uIsleBox.zw;vec4 s=texture2D(uIsleTex,clamp(uv,0.,1.));return mix(vec4(40.,.5,.5,1.),s,uIsle*smoothstep(0.,.03,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))));}
void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;if(position.y>-.01)p.y-=.05+${floor.toFixed(2)}*(1.-exp(-max(isle(p.xz).r,0.)/3.4));vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const BED_F=(floor:number)=>LIGHT+REEF_WIN_GLSL+/* glsl */`
uniform sampler2D uIsleTex,uReefMap;uniform vec4 uIsleBox;uniform vec2 uReefAt;uniform float uIsle;varying vec3 vP;
void main(){
 vec2 q=vP.xz,uv=(q-uIsleBox.xy)/uIsleBox.zw;vec4 f=mix(vec4(40.,.5,.5,1.),texture2D(uIsleTex,clamp(uv,0.,1.)),uIsle*smoothstep(0.,.03,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y))));
 float d=f.r,h=min(RY-vP.y,.05+${floor.toFixed(2)}*(1.-exp(-max(d,0.)/3.4))),c=net(q)*smoothstep(.1,1.,h);
 vec3 sand=mix(uSf[9],vec3(dot(uSf[9],vec3(.35,.45,.2)))*vec3(1.02,1.,.98),.7*smoothstep(.2,2.,h))*mix(.86,1.04,smoothstep(.25,.75,f.g*.55+f.b*.45));
 vec4 m=texture2D(uReefMap,(q-uReefAt)*${(1/REEF.map).toFixed(8)});vec2 gx=dFdx(q),gy=dFdy(q);vec3 alb=sand;float on=0.;
 // the living turf of a patch (two reads, only there): a dark crowded ground with small bright heads on it
 if(m.a>.02){vec4 w=textureGrad(uFroth,q*.21,gx*.21,gy*.21),w2=textureGrad(uFroth,q.yx*.093+.3,gx.yx*.093,gy.yx*.093);float a=m.a+(w.g-.5)*.55;on=smoothstep(.34,.56,a);
  vec3 turf=m.rgb/m.a*(.55+.6*w.g);turf=mix(turf,(turf.gbr*.5+turf*1.3)*(.55+.9*w2.b),smoothstep(.40,.52,w2.r)*.85);alb=mix(sand*(1.-.26*smoothstep(.04,.40,a)),turf,on*.94);}
 alb=mix(alb,uSf[2],.42*(1.-on)*smoothstep(3.2,.6,h));
 vec3 col=lamp(alb,vec3(0.,1.,0.),c*(1.-.45*on),1.);
 col=under(col,vP,h);
 // out to sea the floor goes over into the sea's own colour (seaSurfText.ts SURF_BASE, the same ramp): no rim where the window ends
 float dk=smoothstep(.8,7.,.3+.2*max(d,0.)),k=clearWinD(q,d);vec3 sea=mix(uSf[2],uSf[1],.1+.75*dk);
 col=mix(col,sea,smoothstep(12.,25.,k)*.92);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const CORAL_V=/* glsl */`
attribute vec4 aM,aB;attribute vec3 aP;uniform float uGrow,uWaterTime,uWaterDetail,uShore;uniform vec4 uShoreBox,uClearWin;varying vec3 vP,vN,vC,vL;varying vec3 vT;
void main(){
 vec3 q=position;vec2 at=instanceMatrix[3].xz,s=(at-uShoreBox.xy)/uShoreBox.zw;
 q*=(1.-uShore*smoothstep(0.,.14,min(min(s.x,s.y),min(1.-s.x,1.-s.y))))*(1.-smoothstep(.85,1.,distance(at,uClearWin.xy)/max(uClearWin.w,1.)));
 {float g=clamp((uGrow-aB.w)*1.1,0.,1.);q*=g*(2.-g);}
 vec3 p=(instanceMatrix*vec4(q,1.)).xyz;if(uWaterDetail>.5){float t=uWaterTime,h=min(max(RYV-p.y,0.),2.5);p.xz+=aM.w*vec2(sin(t*1.256637+at.x*.7+p.x*.6),cos(t*1.570796+at.y*.6+p.z*.5))*.11;p.xz+=vec2(sin(p.x*1.7+p.z*.9+t*1.256637),cos(p.z*1.9-p.x*.7+t*1.570796))*h*.022;}
 vP=p;vN=normalize(mat3(instanceMatrix)*normal);vC=aM.x<.25?color:aM.x<.75?aB.rgb:instanceColor;vT=vec3(aM.yz,aP.z);vL=position;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`.replace('RYV',`(${UW_SURFACE.toFixed(3)})`);
const CORAL_F=LIGHT+/* glsl */`
varying vec3 vP,vN,vC,vL;varying vec3 vT;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float h=max(RY-vP.y,0.);
 vec3 alb=mix(vC,vec3(1.,.93,.84),vT.x*(vT.z>.35&&vT.z<1.?.38:.58));
 // the skin: winding grooves on the heads, growth rings and a crowd of small cups on the plates (by place on the model: no seam, no star at the top)
 vec3 l=vL;float gv=vT.z>1.?smoothstep(.15,.6,abs(sin(l.x*8.+1.9*sin(l.z*6.5+l.y*3.)+l.y*5.))):vT.z>.35?.62+.2*sin(length(l.xz)*21.+1.5*sin(l.x*5.+l.z*4.))+.28*sin(l.x*17.)*sin(l.z*17.):1.;alb*=.70+.30*mix(gv,.72,clamp(distance(vP,cameraPosition)*.03-.35,0.,1.));/* calm far off: no shimmer */
 alb=mix(vec3(dot(alb,vec3(.3,.55,.15))),alb,1.30);alb=max(alb,0.);
 vec3 col=lamp(alb,n,uWaterDetail<.5?.12:texture2D(uFroth,vP.xz*.118+uWaterTime*vec2(.012,.008)).a*max(n.y,0.)*.8,vT.y);
 col+=alb*alb*vT.x*max(uSf[12].x-.55,0.)*.9;// at night the tips keep a little light of their own
 gl_FragColor=vec4(under(col,vP,h*.45),1.);
 #include <colorspace_fragment>
}`;
/** The small animals keep their loops (clearWindow.ts LIFE_GLSL); their light is this file's: clear two-tone bodies, no veil. */
export function reefLife(s:{uniforms:Record<string,unknown>;fragmentShader:string}){
 s.uniforms.uSf=SEA_SURF.m!.SEA_SURF_UNIFORMS.uSf;let f=s.fragmentShader;const cut=(a:string,b:string,to:string)=>{const i=f.indexOf(a),j=f.indexOf(b,i+1);if(i<0||j<0)throw new Error('reefLife: '+a);f=f.slice(0,i)+to+'\n'+f.slice(j);};
 cut('#include <specularmap_fragment>','#include <opaque_fragment>','vec3 fN=normalize((vec4(normalize(vNormal),0.)*viewMatrix).xyz);float fH=max(UW_Y-vCwPos.y,0.);vec3 outgoingLight=diffuseColor.rgb*(uSf[10]*(.62+.18*fN.y)+uSf[6]*uSf[10]*.55*smoothstep(-.3,.9,dot(fN,normalize(uSf[11]+vec3(0.,.75,0.)))));{vec3 k=exp(-vec3(.20,.035,.022)*fH);outgoingLight=outgoingLight*k+uSf[1]*(1.-k)*.5;}');
 cut('#include <tonemapping_fragment>','#include <colorspace_fragment>','');s.fragmentShader='uniform vec3 uSf[20];\n'+f;}

// ---- what clearWindow.ts holds ----------------------------------------------------------------------------------------------------
export type ReefHost={group:T.Group;boostAt(x:number,z:number):{b:number;clear:boolean;lane:boolean};west:number|null};
export function createTropicalReef(H:ReefHost){
 const S=SEA_SURF.m!.SEA_SURF_UNIFORMS,W=WATER_UNIFORMS,N=REEF.map,px=new Uint8Array(N*N*4),map=new T.DataTexture(px,N,N);map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
 const share={uSf:S.uSf,uFroth:froth(),uWaterTime:W.uWaterTime,uWaterDetail:W.uWaterDetail,uClearWin:CLEAR_WIN_UNIFORMS.uClearWin,uShore:W.uShore,uShoreBox:W.uShoreBox},uReefAt={value:new T.Vector2()};
 const bed=new T.ShaderMaterial({uniforms:{...share,uIsleTex:W.uIsleTex,uIsleBox:W.uIsleBox,uIsle:W.uIsle,uReefMap:{value:map},uReefAt},vertexShader:BED_V(REEF.floor),fragmentShader:BED_F(REEF.floor)});bed.name='reef-bed';
 const grown={value:0},coral=new T.ShaderMaterial({uniforms:{...share,uGrow:grown},vertexShader:CORAL_V,fragmentShader:CORAL_F,vertexColors:true,side:T.DoubleSide});coral.name='reef-coral';
 const meshes={} as Record<ReefKind,T.InstancedMesh>,tris={} as Record<ReefKind,number>,tall={} as Record<ReefKind,number>;
 for(const k of REEF_KINDS){const g=MAKE[k]().geometry(),m=new T.InstancedMesh(g,coral,REEF.maxPieces);g.computeBoundingBox();tall[k]=g.boundingBox!.max.y;tris[k]=g.index!.count/3;g.setAttribute('aB',new T.InstancedBufferAttribute(new Float32Array(REEF.maxPieces*4),4));
  m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(REEF.maxPieces*3),3);m.name='clear-window-reef-'+k;m.count=0;m.castShadow=m.receiveShadow=false;m.raycast=()=>{};m.matrixAutoUpdate=false;meshes[k]=m;H.group.add(m);}
 const pool:Patch[]=[],list:Patch[]=[],M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),V=new T.Vector3(),UP=new T.Vector3(0,1,0),C=new T.Color();let used=0,westUsed=0,pieces=0,fresh=true;
 /** A piece that was not there before the window stepped on grows up in a second (key: its patch and number); the first set of all stands at once. */
 let had=new Map<number,number>(),has=new Map<number,number>();const born=(p:Patch,n:number)=>{const key=((p.i+512)*1024+p.j+512)*32+Math.min(n,31),t=had.get(key)??(fresh?-9:grown.value);has.set(key,t);return t;};
 const get=()=>pool[list.length]??=({} as Patch);
 function splat(p:Patch,x0:number,z0:number){const R=Math.ceil(Math.max(p.a,p.b)*1.5),i0=Math.round(p.x-x0),j0=Math.round(p.z-z0),h=p.i*1.7+p.j*2.9,t=p.sort===3?MEADOW:FAMILIES[p.fam][3];
  for(let j=Math.max(0,j0-R);j<=Math.min(N-1,j0+R);j++)for(let i=Math.max(0,i0-R);i<=Math.min(N-1,i0+R);i++){const dx=i+.5+x0-p.x,dz=j+.5+z0-p.z,u=(dx*p.c+dz*p.s)/p.a,v=(-dx*p.s+dz*p.c)/p.b,r=Math.hypot(u,v),g=Math.atan2(v,u),q=r*(1+.20*Math.sin(g*3+h)+.13*Math.sin(g*5+h*1.7));if(q>1.25)continue;
   const a=(1-sm(.45,1.25,q))*(p.sort===3?.8:1),o=(j*N+i)*4,was=px[o+3]/255,all=a+was*(1-a);if(all<=0)continue;
   px[o]=(t.r*a+px[o]/255*(1-a))*255;px[o+1]=(t.g*a+px[o+1]/255*(1-a))*255;px[o+2]=(t.b*a+px[o+2]/255*(1-a))*255;px[o+3]=all*255;}}
 /** Piece n of a patch: 0 = the big one in the middle, then outward on a sunflower. Returns false when nothing may stand there. */
 function grow(f:Field,p:Patch,n:number,total:number,budget:number):boolean{
  const i=p.i,j=p.j,k=20+n*9,a=n*2.4+hash(i,j,9)*6.28,q=n?Math.sqrt(n/total)*.92:0,u=Math.cos(a)*q*p.a,v=Math.sin(a)*q*p.b,x=p.x+u*p.c-v*p.s+(hash(i,j,k)-.5)*.7,z=p.z+u*p.s+v*p.c+(hash(i,j,k+1)-.5)*.7;
  if(H.west!==null&&x<H.west&&westUsed>REEF.west)return false;const b=H.boostAt(x,z);if(b.clear||b.lane)return false;
  const d=f.distance(x,z);if(d<2||d*reefK(x,z)>19.5||f.lift(x,z)>-.45||distanceToLandableDeck(x,z)<2.5)return false;const depth=uwDepthAt(d,REEF.floor);if(depth<(p.sort===3?.6:.9))return false;
  let kind:ReefKind='grass',s=.95+hash(i,j,k+2)*.7;if(p.sort!==3){let r=n?hash(i,j,k+3):hash(i,j,k+3)*(p.sort===2?.68:.5);const G=GROW[p.sort];let e=G[0];for(const c of G){e=c;if((r-=c[1])<0)break;}kind=e[0];s=e[2]+(e[3]-e[2])*(n?hash(i,j,k+2)*(1-.45*q):.75+.25*hash(i,j,k+2));}
  const m=meshes[kind];if(used+tris[kind]>budget||m.count>=REEF.maxPieces)return false;const sy=Math.min(s*(.85+.3*hash(i,j,k+4)),(depth-REEF.top)/tall[kind]);if(sy<.32)return false;if(sy<s*.5)s=sy*2;
  P.set(x,UW_SURFACE-depth-.05,z);Q.setFromAxisAngle(UP,hash(i,j,k+5)*6.283);V.set(s,sy,s);m.setMatrixAt(m.count,M.compose(P,Q,V));
  const F=FAMILIES[p.fam],r=hash(i,j,k+6),A=kind==='grass'?GRASS[Math.floor(r*3)]:r<.62?F[0]:r<.88?F[1]:F[2],B=kind==='grass'?A:r<.62?(hash(i,j,k+7)<.6?F[1]:F[2]):F[0],l=.90+.2*hash(i,j,k+8);
  m.setColorAt(m.count,C.copy(A).multiplyScalar(l));(m.geometry.getAttribute('aB') as T.InstancedBufferAttribute).setXYZW(m.count,B.r,B.g,B.b,born(p,n));m.count++;used+=tris[kind];if(H.west!==null&&x<H.west)westUsed+=tris[kind];pieces++;return true;}
 /** A patch further off: one piece for all of it. */
 function lump(f:Field,p:Patch,budget:number):void{
  const d=f.distance(p.x,p.z);if(d<2||f.lift(p.x,p.z)>-.45||distanceToLandableDeck(p.x,p.z)<4)return;const b=H.boostAt(p.x,p.z);if(b.clear||b.lane||(H.west!==null&&p.x<H.west&&westUsed>REEF.west))return;
  const m=meshes.mass;if(used+tris.mass>budget||m.count>=REEF.maxPieces)return;const near=Math.min(d,f.distance(p.x-p.c*p.a*.7,p.z-p.s*p.a*.7),f.distance(p.x+p.s*p.b,p.z-p.c*p.b),f.distance(p.x-p.s*p.b,p.z+p.c*p.b)),depth=uwDepthAt(near,REEF.floor),y=Math.min(1.1+p.b*.42,(depth-REEF.top)/tall.mass);if(y<.4)return;
  P.set(p.x,UW_SURFACE-uwDepthAt(d,REEF.floor)-.05,p.z);Q.setFromAxisAngle(UP,Math.atan2(-p.s,p.c));V.set(p.a*.86,y,p.b*.9);m.setMatrixAt(m.count,M.compose(P,Q,V));const F=FAMILIES[p.fam],B=F[hash(p.i,p.j,11)<.6?1:2];m.setColorAt(m.count,C.copy(F[0]));(m.geometry.getAttribute('aB') as T.InstancedBufferAttribute).setXYZW(m.count,B.r,B.g,B.b,born(p,31));m.count++;used+=tris.mass;pieces++;if(H.west!==null&&p.x<H.west)westUsed+=tris.mass;}
 return {bed,meshes,tris,patches:list,get pieces(){return pieces;},get used(){return used;},/** Every frame: the clock of what grows. */tick(dt:number){grown.value+=dt;},/** The window is shut: the next set stands at once. */rest(){fresh=true;had.clear();},
  /** (cx, cz) = the window's middle; (ex, ez) = where the detail goes first: a little ahead of the player; spent = triangles others (turtles) already took. */
  scatter(f:Field,cx:number,cz:number,radius:number,row:number,ex=cx,ez=cz,spent=0){
   const c=REEF.cell,n=Math.ceil(radius/c)+1,ci=Math.round(cx/c),cj=Math.round(cz/c);list.length=0;used=westUsed=pieces=0;has.clear();for(const k of REEF_KINDS)meshes[k].count=0;px.fill(0);
   for(let j=cj-n;j<=cj+n;j++)for(let i=ci-n;i<=ci+n;i++){const p=get();if(!patchAt(f,i,j,p))continue;if(Math.hypot(p.x-cx,p.z-cz)>radius+6)continue;p.far=Math.hypot(p.x-ex,p.z-ez);list.push(p);}
   list.sort((a,b)=>a.far-b.far);const x0=cx-N/2,z0=cz-N/2;for(const p of list)splat(p,x0,z0);uReefAt.value.set(x0,z0);map.needsUpdate=true;
   // the open west coast had less than the others, and a window with a few patches at its rim nearly nothing: not more now
   const budget=Math.min(REEF.budget[row<1?0:1]-(row>0&&cx<REEF.sparse.x?REEF.sparse.less:0)-spent,list.length<REEF.sparse.few?list.length*REEF.sparse.each:1e9);
   // near the player whole gardens (their hearts first), then one piece for each patch further off, then what is left fills up
   const size=(p:Patch)=>Math.max(3,Math.round(p.a*p.b*(p.sort===0?1.6:p.sort===3?.6:.8))),off=row<1?REEF.off[0]:REEF.off[1],one=(p:Patch)=>p.sort!==3&&(p.far>off&&p.sort!==0||H.west!==null&&p.x<H.west),bare=(p:Patch)=>p.sort===3&&H.west!==null&&p.x<H.west;
   const fill=(p:Patch,to:number,cap:number)=>{while(p.done<to&&used+300<=cap)grow(f,p,p.done++,size(p),budget);};
   for(const p of list)if(!one(p)&&!bare(p))fill(p,2,budget*.5);
   for(const p of list)if(!one(p)&&!bare(p))fill(p,size(p),budget*.72);
   for(const p of list)if(one(p))lump(f,p,budget);
   for(const p of list)if(!one(p)&&!bare(p))fill(p,size(p),budget);
   for(const k of REEF_KINDS){const m=meshes[k];m.instanceMatrix.needsUpdate=true;m.instanceColor!.needsUpdate=true;m.geometry.getAttribute('aB').needsUpdate=true;m.visible=m.count>0;if(m.count)m.computeBoundingSphere();}
   const t=had;had=has;has=t;fresh=false;
  },
  /** Schools over the patches: one colour a school, tight loops round the corals (the loop itself runs in clearWindow.ts LIFE_GLSL). */
  schools(f:Field,L:{mesh:T.InstancedMesh;a:T.InstancedBufferAttribute;b:T.InstancedBufferAttribute;want:number;found:number},per:number,colours:readonly T.Color[]){
   if(list.length<REEF.sparse.few)return;
   for(const p of list){if(L.found+per>L.want)break;if(H.west!==null&&p.x<H.west||p.sort===3||p.d<7||hash(p.i,p.j,61)>.6)continue;if(uwDepthAt(p.d,REEF.floor)<2.6||f.lift(p.x,p.z)>-.45||!(f.distance(p.x+4,p.z)>5&&f.distance(p.x-4,p.z)>5&&f.distance(p.x,p.z+4)>5&&f.distance(p.x,p.z-4)>5))continue;
    const h=hash(p.i,p.j,62),R=Math.min(5.5,p.a*.85),dir=h<.5?-1:1,T0=[50,70][h*17%2|0],rot=Math.atan2(p.s,p.c),ph=hash(p.i,p.j,63)*6.283,col=colours[Math.floor(hash(p.i,p.j,64)*colours.length)];M.makeTranslation(p.x,UW_SURFACE,p.z);
    for(let m=0;m<per;m++){const q=L.found+m,a=hash(p.i,p.j,70+m*3),b=hash(p.i,p.j,71+m*3);L.mesh.setMatrixAt(q,M);L.a.setXYZW(q,ph+(a-.5)*1.1,dir*6.2832/T0,.62+b*.3,R*(.86+a*.28));L.b.setXYZW(q,.55+hash(p.i,p.j,72+m*3)*.7,.7,rot,.12+b*.3);L.mesh.setColorAt(q,col);}
    L.found+=per;}},
  dispose(){map.dispose();bed.dispose();coral.dispose();for(const k of REEF_KINDS){meshes[k].geometry.dispose();meshes[k].dispose();}}};
}
export type TropicalReef=ReturnType<typeof createTropicalReef>;
