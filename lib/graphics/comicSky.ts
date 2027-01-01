import {SEA_SURF} from './seaSurf';
import * as T from 'three';
import {releaseAfterUpload} from './releaseAfterUpload';
import {bakedPx} from '../town/texSource';
import type {TimeOfDay} from './islandLighting';
/**
 * The comic look's sky (`?look=comic`, rollout stage 1, Nov 27 2026; owner: "fix the sky more to match with the comic / Japanese anime
 * style", then "the clouds are thresholded-noise amoeba blobs ... rebuild: clouds as DESIGNED SHAPES"). Same contract as the live dome
 * (skyDome.ts createSkyDome: ONE draw on layer 1, at the far plane, drawn last among the opaques; the horizon stop IS the scene
 * background / fog colour so the far sea melts into it), a different painting:
 *  - Gradient: three clean stops (horizon -> mid -> zenith), computed, no noise or dither.
 *  - Clouds: AUTHORED, as a background painter draws them (rebuilt Nov 28 2026; owner: "does the clouds look right?" on flat lavender
 *    slabs with a gold bar under each). Every cloud is a set of round lobes on a flat lens-shaped base: body masses, small billows
 *    on their outlines, written once at load into a panorama atlas (2048 x 512 RGBA, azimuth x elevation) as four soft distance
 *    fields: A the silhouette, R / B the lit side of every billow with the light on the left / right (the shader picks by which
 *    side of the sky the sun is), G the shaded base. The shader thresholds each field one screen pixel wide, so the edges stay crisp
 *    from a small texture and the tones are flat cel paint: body, lit crescents, shaded base, and a thin rim on the edge facing
 *    the sun / moon. Designs: one towering cumulus, three hero cumulus (none wider than ~21 deg), medium clouds, small puffs, high
 *    cirrus strokes; far layer: two lumpy banks low on the horizon and four ranks of puffs, smaller and flatter toward the horizon.
 *    Two parallax layers: the top half of the atlas is the near layer (once round), the bottom half the far layer (twice round, hazed).
 *  - Sun (lighting 2, Nov 28 2026; owner 297 "the sun doesn't look good": a big flat disc in a flat halo disc, squashed, high up):
 *    drawn like the moon, in the picture plane (COMIC_SUN): small, a gold-white core that grades into a glow fading to nothing, BEHIND
 *    the clouds; low over the horizon at Sunset (in the sky's low warm glow), high and small at Day. Night: the comic moon
 *    (COMIC_MOON: cream, maria, a graded glow), small stars with a faint milky band, a faint rim on the clouds. Cirrus: soft filled
 *    wisps at every time of day.
 * Cost per sky pixel (tests/comic-look.cjs, static count): 2 texture reads, 300 ALU or fewer (the slab clouds: 2 / 305; the live sky: 5 / 401). Drift: one time
 * uniform, frozen on the still path (reduced motion, heat tier >= 2, Battery saver), like the live dome.
 */
type Look={mid:string;zenith:string;glow:string;top:string;lit:string;body:string;under:string;disc:string;/** the sun's / moon's radius: tan of its half angle in the picture plane */discSize:number;/** its height over the horizon, deg, on the light's bearing */elev:number;stars:number;low:number};
/** Cloud tones per time of day: `top` = the thin rim on the edge facing the sun / moon, `lit` = the lobes facing it, `body`, `under` =
 *  the shaded base. Sunset uses the SAME four cloud colours it had (gold, peach, lavender; the base is the lavender deepened toward
 *  the zenith violet), moved: gold was a bar under each cloud, now it is the rim. `low` = the soft glow low under the sun. */
export const COMIC_SKY:Record<TimeOfDay,Look>={
 day:{mid:'#62b2d8',zenith:'#1e68bc',glow:'#ffe2a6',top:'#fff6e0',lit:'#fff0d2',body:'#f1e1d6',under:'#c2b0c4',disc:'#fffdf2',discSize:.021,elev:46,stars:0,low:.05},
 sunset:{mid:'#f48fa8',zenith:'#6858c2',glow:'#ffe2a8',top:'#ffd391',lit:'#f5aa9c',body:'#b497da',under:'#927bcf',disc:'#fff3cf',discSize:.03,elev:7.5,stars:0,low:.2},
 night:{mid:'#171e58',zenith:'#090d36',glow:'#aab8f2',top:'#5a66ad',lit:'#343d78',body:'#252d66',under:'#171d4a',disc:'#fff1d2',discSize:.04,elev:21,stars:1,low:0},// Nov 28 (owner 288): the rim was #8f9de0 (bright line art): now a faint moon-side edge; the moon soft cream (was #f4f6ff)
};
/** 2048 x 512 RGBA8, no mips: 4 MB (was 1024 x 512, 2 MB). The top half is the near layer (once round the horizon, elevation sin
 *  0 .. 0.62), the bottom half the far layer (twice round, 0 .. 0.3). */
export const COMIC_SKY_ATLAS={w:2048,h:512} as const;
/** Elevation (sin) the near / far layers span, and their azimuth wraps. */
export const COMIC_SKY_LAYERS={nearTop:.62,farTop:.3,nearWrap:1,farWrap:2} as const;
/** One lobe: x, y (above the base), radius, x stretch, cap (0 none: bases and tails; 1 a lit cap toward the light; 2 lit all over:
 *  cirrus). All in "row units" (one atlas row tall), so a lobe is round on screen; `sx` squeezes x into texels at paint time. */
type Lobe=readonly [number,number,number,number,number];
type Cloud={lobes:Lobe[];wob:number};
type Rand=()=>number;
/** Small billows on a lobe's outline between two angles (what makes the edge read as drawn cauliflower, not a circle). */
function bumps(rand:Rand,out:Lobe[],g:number,x:number,y:number,r:number,n:number,a0:number,a1:number,k=1){
 for(let i=0;i<n;i++){const a=a0+(a1-a0)*((i+.5)/n)+(rand()-.5)*.4,rb=r*(.3+.26*rand())*k,d=r-rb*.3;if(rb<2.6)continue;out.push([x+Math.cos(a)*d,y+Math.sin(a)*d,rb,1,g]);
  if(rb>6&&rand()<.45){const a2=a+(rand()-.5)*1.3,r2=rb*(.4+.2*rand());out.push([x+Math.cos(a)*d+Math.cos(a2)*(rb-r2*.3),y+Math.sin(a)*d+Math.sin(a2)*(rb-r2*.3),r2,1,g]);}}}
/** A cumulus: a row of base lobes (flat-ish underside), three body masses leaning to one side, billows on each, a thin tail trailing
 *  off the other side. W x H in row units. */
function cumulus(rand:Rand,W:number,H:number,lean:number):Cloud{
 const L:Lobe[]=[],n=Math.max(3,Math.min(7,Math.round(W/(H*.5)))),hb=H*.1;
 L.push([-lean*W*.06,hb*.55,hb,W*.5/hb,0]);// the flat base: one long lens, tapering to a point at each end
 for(let i=0;i<n;i++){const t=i/(n-1),arch=Math.sin(Math.PI*(.12+.76*t)),r=H*(.13+.17*arch)*(.85+.3*rand()),x=(t-.5)*W*.74;L.push([x,r*.8,r,1.15,0]);if(arch>.5)bumps(rand,L,0,x,r*.8,r,2,.5,2.6,.9);}
 const cores=[[lean*W*.13,H*.5,H*.33,5],[-lean*W*.2,H*.36,H*.25,4],[lean*W*.33,H*.29,H*.2,3]] as const;
 cores.forEach(([x,y,r,nb],g)=>{const cx=x+(rand()-.5)*H*.1,cy=y+(rand()-.5)*H*.06;L.push([cx,cy,r,1,g+1]);bumps(rand,L,g+1,cx,cy,r,nb,.25,2.9);});
 return {lobes:L,wob:H*.02};
}
/** A towering cumulus (owner: "at least one towering cumulus: crisp lobed edge, white top, pale lavender-blue shadow"): tiers of
 *  billows stacked and drifting to one side, each with side puffs and its own small billows, on a low bank. */
function tower(rand:Rand,W:number,H:number,lean:number):Cloud{
 const L:Lobe[]=[],tiers=4,hb=W*.13;L.push([-lean*W*.15,hb*.55,hb,W*1.05/hb,0]);
 for(let i=0;i<=tiers;i++){const head=i===tiers,t=i/tiers,r=head?W*.4:W*(.54-.26*t)*(.85+.3*rand()),y=head?H*.82:H*(.17+.62*t),sd=i%2?1:-1,ox=lean*W*(.09*i+(head?.1:0))+sd*W*.12*(.5+.8*rand());
  L.push([ox,y,r,1,i*2+1]);bumps(rand,L,i*2+1,ox,y,r,head?6:4,head?-.2:.15,head?3.3:3.,1.05);
  if(!head){const pr=r*(.5+.25*rand()),px=ox+sd*r*(.9+.3*rand()),py=y-r*(.1+.3*rand());L.push([px,py,pr,1,i*2+2]);bumps(rand,L,i*2+2,px,py,pr,3,sd>0?-.3:1.2,sd>0?1.9:3.4);
   if(rand()<.6){const qr=r*(.3+.2*rand());L.push([ox-sd*r*(.9+.2*rand()),y+r*(.1-.4*rand()),qr,1,i*2+1]);}}}
 for(let i=0;i<6;i++){const r=W*.2*(.8+.5*rand());L.push([(i/5-.5)*W*1.45,r*.75,r,1.2,0]);}
 return {lobes:L,wob:W*.03};
}
/** A small fair-weather puff: two to four base lobes and one or two heads. `H / W` small = flat (toward the horizon). */
function puff(rand:Rand,W:number,H:number):Cloud{
 const L:Lobe[]=[],hb=H*.14,n=2+(rand()<.5?1:0)+(W>H*2.6?1:0),sd=rand()<.5?-1:1,order=[.42,.3,.25,.2];let x=-sd*W*.2*(.5+rand());
 L.push([0,hb*.55,hb,W*.38/hb,0]);if(rand()<.5)order.reverse();
 for(let i=0;i<n;i++){const r=H*order[i]*(.85+.3*rand()),y=H*.1+r*(.7+.2*rand());L.push([x,y,r,1.1,i+1]);if(r>9)bumps(rand,L,i+1,x,y,r,3,.3,2.85,.8);x+=sd*r*(1.05+.4*rand());}
 return {lobes:L,wob:0};
}
/** High cirrus: a few thin, curved, tapering brush strokes fanning from one side. Lit all over (they catch the light). */
function cirrus(rand:Rand,len:number,dir:number):Cloud{
 const L:Lobe[]=[],strokes=3+Math.floor(rand()*2);
 for(let k=0;k<strokes;k++){const l=len*(.42+.34*rand()),x0=dir*k*len*.17+(rand()-.5)*len*.1,y0=k*4.6+rand()*2,curve=(.13+.12*rand()),th=1.6+.8*rand();
  for(let s=0;s<=1;s+=2/l){const r=th*Math.pow(Math.sin(Math.PI*Math.min(1,.06+s*.94)),.6)*(1-.45*s);if(r>.75)L.push([x0+dir*s*l,y0+3+curve*s*s*l+.05*s*l,r,2.6,2]);}}
 return {lobes:L,wob:-9};
}
/** A distant bank low on the horizon: a lumpy skyline with one or two rises, tapering out at both ends (never a straight bar). */
function bank(rand:Rand,W:number,H:number):Cloud{
 const L:Lobe[]=[],n=Math.round(W/(H*.8)),p1=.25+.2*rand(),p2=.7+.15*rand(),hb=H*.2;L.push([0,hb*.55,hb,W*.52/hb,0]);
 for(let i=0;i<n;i++){const t=i/(n-1),env=Math.pow(Math.sin(Math.PI*t),.6)*(.3+.7*Math.max(Math.exp(-((t-p1)**2)/.012),.75*Math.exp(-((t-p2)**2)/.008))),r=H*.46*env*(.75+.5*rand())+H*.1;
  const y=r*.7+H*.22*env*rand();const g=y>H*.3?1+i%6:0;L.push([(t-.5)*W*.9,y,r,1.3,g]);if(env>.42)bumps(rand,L,g,(t-.5)*W*.9,y,r,3,.4,2.7);}
 return {lobes:L,wob:0};
}
/** The atlas (RGBA8), each channel a soft distance field (0.5 = the edge, `soft` rows to either side) the shader thresholds:
 *  A the silhouette; R / B the lit lobes with the light on the atlas' -x / +x side (the shader picks by which side the sun is);
 *  G the shaded base (the silhouette minus every lobe pushed up: a scalloped band under the cloud and under each overhang). */
export function comicSkyAtlas():Uint8Array{
 const {w,h}=COMIC_SKY_ATLAS,data=new Uint8Array(w*h*4);let seed=20261128;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const paint=(c:Cloud,cx:number,y0:number,rowMin:number,rowMax:number,sx:number,soft:number)=>{
  let x0=1e9,x1=-1e9,y1=0,mx=0,my=0;for(const [x,y,r,ax] of c.lobes){x0=Math.min(x0,x-r*ax);x1=Math.max(x1,x+r*ax);y1=Math.max(y1,y+r);mx+=x;my+=y;}
  const n=c.lobes.length,wisp=c.wob<0,hw=Math.max(1,(x1-x0)/2),hh=Math.max(1,y1/2),up=Math.min(y1*.12,7);mx/=n;my/=n;
  // Lit side, per billow (a group: one body lobe and the small billows on it): the billow minus itself pushed away from the light
  // = a crescent along its edge toward the light, with the same lobed line on its inner side. Billows on the side of the cloud
  // facing the light get a wide crescent, the far side a sliver: every billow shows inside the cloud, drawn, as a painter would.
  const G=1+Math.max(0,...c.lobes.map(l=>l[4])),gx=new Float32Array(G),gy=new Float32Array(G),gr=new Float32Array(G),seen=new Uint8Array(G);
  for(const [x,y,r,,g] of c.lobes)if(g>0&&!seen[g]){seen[g]=1;gx[g]=x;gy[g]=y;gr[g]=r;}
  const P=new Float32Array(n*7);c.lobes.forEach(([x,y,r,ax,g],i)=>{P.set([x,y,r,1/ax,g],i*7);[-1,1].forEach((sd,j)=>{P[i*7+5+j]=g>0?gr[g]*(.14+.5*Math.max(0,Math.min(1,.5+sd*.8*(gx[g]-mx)/hw+.35*(gy[g]-my)/hh))):0;});});
  const sg=new Float32Array(G),la=new Float32Array(G),lb=new Float32Array(G);
  // Dec 26 2026: a lobe changes nothing further than `soft` from itself and from its pushed copies, so each row looks only at the lobes that reach
  // it: the same picture to the byte (tests/sky-atlas.cjs) in a third of the time (it is worked out on the phone's main thread behind the loading screen)
  const reach=new Float64Array(n),near=new Int32Array(n);for(let i=0;i<n;i++){const q=i*7,shift=Math.hypot(.8*P[q+3],.6);reach[i]=P[q+2]+soft+Math.max(P[q+2]*.5,up,P[q+5]*shift,P[q+6]*shift)+.01;}
  for(let ty=Math.max(rowMin,Math.floor(y0-soft-1));ty<=Math.min(rowMax,Math.ceil(y0+y1+soft+1));ty++){
  const uy=ty+.5-y0;let m=0,xa=1e9,xb=-1e9;for(let i=0;i<n;i++)if(Math.abs(uy-P[i*7+1])<reach[i]){near[m++]=i;const w2=reach[i]/P[i*7+3];xa=Math.min(xa,P[i*7]-w2);xb=Math.max(xb,P[i*7]+w2);}
  if(m)for(let tx=Math.floor(cx+(x0-soft)/sx-1);tx<=Math.ceil(cx+(x1+soft)/sx+1);tx++){
   const ux=(tx+.5-cx)*sx;if(ux<xa||ux>xb)continue;let sil=1e9,sh=1e9,cl=1e9,cr=1e9;for(let g=1;g<G;g++)sg[g]=la[g]=lb[g]=1e9;
   for(let q=0;q<m;q++){const i=near[q]*7,r=P[i+2],k=P[i+3],g=P[i+4],dx=(ux-P[i])*k;if(dx>reach[near[q]]||dx<-reach[near[q]])continue;const dy=uy-P[i+1],d=Math.sqrt(dx*dx+dy*dy)-r;if(d<sil)sil=d;if(wisp||d>r+soft+up)continue;
    const dy2=dy-Math.max(r*.5,up);sh=Math.min(sh,Math.sqrt(dx*dx+dy2*dy2)-r);if(g<1)continue;if(d<sg[g])sg[g]=d;
    const a=P[i+5],b=P[i+6],xa=dx-.8*a*k,ya=dy+.6*a,xb=dx+.8*b*k,yb=dy+.6*b;la[g]=Math.min(la[g],Math.sqrt(xa*xa+ya*ya)-r);lb[g]=Math.min(lb[g],Math.sqrt(xb*xb+yb*yb)-r);}
   if(sil>=soft)continue;// outside: A would be 0
   for(let g=1;g<G;g++){cl=Math.min(cl,Math.max(sg[g],-la[g]));cr=Math.min(cr,Math.max(sg[g],-lb[g]));}
   sil=Math.max(sil,c.wob*(1+Math.sin(ux*.11+cx))-uy);if(wisp&&sil<0)sil*=3;/* a wisp's field climbs fast inside: no room for a rim, it is lit all over */const A=Math.max(0,Math.min(1,.5-sil/(2*soft)))*255;if(A<=0)continue;
   const o=(ty*w+((tx%w)+w)%w)*4;if(A<data[o+3])continue;// nearer / later clouds overwrite where they are more solid
   const f=(d:number)=>Math.max(0,Math.min(1,.5-d/(2*soft)))*255;
   data[o]=wisp?A:f(cl);data[o+1]=wisp?COMIC_SKY_WISP_MARK:f(Math.max(sil,-sh));data[o+2]=wisp?A:f(cr);data[o+3]=A;}}};
 const H=h/2,NS=1.27,FS=1.31;// row units per texel along x: near layer, far layer (so lobes come out round on screen)
 // ---- near layer (rows H .. h-1): 1 row ~ 0.14 deg, 1 texel ~ 0.18 deg. A tower, three heroes, medium clouds, puffs, cirrus.
 {const W=COMIC_SKY_TOWER;paint(tower(rand,W.width,W.height,1),W.x,H+W.y0,H,h-2,NS,3);}
 for(const [cx,y0,cw,ch,lean] of COMIC_SKY_HEROES)paint(cumulus(rand,cw,ch,lean),cx,H+y0,H,h-2,NS,3);
 for(const [cx,y0,cw,ch,lean] of [[90,118,78,40,1],[520,96,84,44,-1],[690,34,64,30,1],[1100,86,72,38,1],[1530,28,66,32,-1],[1630,100,80,42,1],[1975,104,70,36,-1],[420,22,58,26,1],[330,176,60,28,-1],[1150,164,56,26,1],[1790,170,62,30,-1],[690,178,50,24,1]] as const)paint(cumulus(rand,cw,ch,lean),cx,H+y0,H,h-2,NS,3);
 for(const [cx,y0,cw,ch] of [[30,56,34,15],[172,22,26,11],[395,82,30,14],[452,150,36,17],[600,150,28,13],[790,80,32,15],[1010,40,30,13],[1040,150,34,16],[1215,26,28,12],[1235,140,30,14],[1460,96,34,16],[1700,62,26,12],[1930,36,30,13],[1885,160,30,14],[330,140,26,12]] as const)paint(puff(rand,cw,ch),cx,H+y0,H,h-2,NS,2.5);
 for(const [cx,y0,len,dir] of [[200,134,130,1],[760,112,150,-1],[1250,126,130,1],[1640,150,140,-1],[480,196,150,-1],[1010,188,140,1],[1500,204,150,1],[1960,190,130,-1]] as const)paint(cirrus(rand,len,dir),cx,H+y0,H,h-2,NS,2.5);
 // ---- far layer (rows 0 .. H-1, twice round): 1 row ~ 0.067 deg. Two low banks, then ranks of puffs: small and flat by the
 // horizon, larger and rounder higher up (depth).
 paint(bank(rand,470,40),330,3,0,H-2,FS,2.5);paint(bank(rand,380,30),1420,3,0,H-2,FS,2.5);
 const ranks=[[34,6,52,14,.3],[66,6,56,14,.38],[110,5,68,10,.48],[160,4,86,12,.56]] as const;// row, count, width, +-, height / width
 for(const [row,count,cw,dw,flat] of ranks)for(let i=0;i<count;i++){const g=(i+.5+(rand()-.5)*.9)/count,wd=cw+(rand()-.5)*2*dw;paint(puff(rand,wd,wd*flat*(.85+.3*rand())),g*w+row*7,row+(rand()-.5)*row*.3,0,H-2,FS,2.5);}
 return data;
}
/** A wisp's G value in the atlas (0.25: under every threshold the shaded-base test uses, so Day / Sunset draw it as before); the
 *  Night shader reads it to draw cirrus as soft filled wisps (a wide threshold, part see-through, no rim). */
export const COMIC_SKY_WISP_MARK=64;
/** The comic moon (Nov 28 2026; owner 288: "a huge flat white squashed ellipse inside a big flat grey halo disc"): drawn in the
 *  camera's own picture plane, so it is a ROUND disc of the same size anywhere on screen (the old one was round on the sky sphere,
 *  which a wide lens stretches toward the frame's edge). `radius` = tan of its half angle (0.04: ~4.6 deg across, a real moon drawn
 *  large); `elevation` deg above the horizon, on the moonlight's own bearing (the light's 36 deg put it out of most views). */
export const COMIC_MOON={radius:.04,elevation:21} as const;
/** The comic sun (lighting 2): the same picture-plane drawing as the moon (one body, one code path; its place and size slide between
 *  the times of day). Radius = tan of the half angle: Day 0.021 (~2.4 deg across, mostly glow), Sunset 0.03 (~3.4 deg; the old disc
 *  was ~5.8 deg in a 12.5 deg halo). Elevation deg, on the bearing the sunlight and the cloud rims already use: Sunset 7.5 (in the
 *  sky's low warm glow; the light itself stays where it was: lighting and shadows are not part of this), Day 46. */
export const COMIC_SUN={day:{radius:.021,elevation:46},sunset:{radius:.03,elevation:7.5}} as const;
/** The towering cumulus (near layer; texel x of the atlas, rows above the layer's base, width / height in rows). */
export const COMIC_SKY_TOWER={x:892,y0:10,width:60,height:128} as const;
/** The hero cumulus: x, base row, width, height (rows), lean. The widest is ~21 deg x 11 deg: under a sixth of a view's sky. */
export const COMIC_SKY_HEROES=[[250,48,150,78,1],[1330,62,130,66,-1],[1800,40,140,72,1]] as const;
const VERT=/* glsl */`
varying vec3 vSkyDir,vViewDir,vMoonV;uniform vec3 uMoonDir;
void main(){vSkyDir=position;vViewDir=(viewMatrix*vec4(position,0.)).xyz;vMoonV=(viewMatrix*vec4(uMoonDir,0.)).xyz;${/* for the moon: both in the camera's frame (linear in position: exact per pixel) */''}vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}`;
const FRAG=/* glsl */`
uniform vec3 uHorizon,uMidSky,uZenith,uGlow,uTop,uLit,uBody,uUnder,uDiscCol;uniform vec2 uSunXZ;uniform float uTime,uDisc,uDiscSize,uStars,uLow,uSoft;uniform sampler2D uAtlas;
varying vec3 vSkyDir,vViewDir,vMoonV;
${/* One layer of painted clouds: thresholded fields -> flat tones (body, lit lobes, shaded base, a thin rim toward the light), premultiplied. */''}
${/* w: half the width of one screen pixel in field units (from the elevation's derivative, so the tone edges INSIDE a cloud, where */''}
${/* the silhouette field is flat, are as clean as its outline). */''}
vec4 comicClouds(vec2 uv,float haze,float side,float w){
 vec4 t=texture2D(uAtlas,uv);float l=mix(t.r,t.b,side),wp=clamp(1.-abs(t.g-.25)*16.,0.,1.)*step(t.a-.02,l),ws=w+wp*.4,a=smoothstep(.5-ws,.5+ws,t.a)*(1.-.4*wp);${/* wp: a cirrus wisp = soft, part see-through (every time of day since lighting 2) */''}
 vec3 c=mix(uBody,uLit,smoothstep(.5-w,.5+w,l));c=mix(c,uUnder,smoothstep(.5-w,.5+w,t.g));
 c=mix(c,uTop,clamp(l*16.-5.8,0.,1.)*clamp((.69-t.a)/w,0.,1.)*(1.-wp));${/* the rim: about one texel deep, only where the edge faces the light */''}
 return vec4(mix(c,uHorizon,haze)*a,a);}
void main(){
 vec3 d=normalize(vSkyDir);float e=d.y,eu=max(e,0.),hs=mix(1.,smoothstep(0.,.08,eu),uSoft);
 vec3 col=mix(mix(uHorizon,uMidSky,smoothstep(0.,.2,eu)),uZenith,smoothstep(.1,.8,eu));
 ${/* The sun / moon: ONE body drawn in the camera's picture plane (always round, the same size anywhere on screen). q = picture-plane */''}
 ${/* offset in body radii. Sun (n = 0): a soft-edged gold-white core, a tight halo and a wide veil, each one smooth curve out to nothing */''}
 ${/* (no ring, no halo disc), drawn BEHIND the clouds. Moon (n = 1): a crisp cream disc with maria, in front, exactly as before. */''}
 vec3 bG=vec3(0.);vec4 bD=vec4(0.);float n=uStars;
 {vec3 vm=vMoonV,vd=vViewDir;
  if(vm.z<-.05&&vd.z<-.05){vec2 q=(vm.xy/vm.z-vd.xy/vd.z)*uDiscSize,qa=(q-vec2(-.14,.34))*vec2(1.5,2.5),qb=q-vec2(.36,-.3);float d2=dot(q,q),dm=sqrt(d2);
   bG=uGlow*(uDisc*(mix(.46,.26,n)/(1.+d2*mix(.3,.12,n))+(1.-n)*.13/(1.+d2*.022)));
   float ma=clamp(max(1.-dot(qa,qa),1.-dot(qb,qb)*9.)*1.6,0.,1.);${/* the moon: a long sea across the upper left, a small one lower right */''}
   bD=vec4(mix(uDiscCol,mix(uDiscCol*(1.-ma*vec3(.1,.09,.04)),vec3(1.),clamp(dm*7.-5.9,0.,1.)*.55),n),mix(clamp((1.12-dm)*3.2,0.,1.),clamp((1.-dm)/fwidth(dm)+.5,0.,1.),n)*uDisc);}}
 col+=bG*(1.-n)*hs;col=mix(col,bD.rgb,bD.a*(1.-n));
 if(uStars>.01){vec3 p=d*150.,c=floor(p),f=fract(p)-.5;float h=fract(sin(dot(c,vec3(12.99,78.23,37.72)))*43758.55);
  float band=exp(-abs(dot(d,vec3(.52,.3,.8)))*7.);${/* a faint milky band */''}
  col+=vec3(.9,.93,1.)*step(.9955-.004*band,h)*(1.-smoothstep(.05,.2,length(f)))*smoothstep(.02,.16,e)*uStars+vec3(.1,.11,.2)*band*uStars*.5*hs;}
 float az=atan(d.z,d.x)*.1591549+.5;
 if(e>.002){vec2 dn=normalize(d.xz+1e-5);float fw=fwidth(e),ahead=max(dot(dn,uSunXZ),0.),side=smoothstep(-.3,.3,dn.x*uSunXZ.y-dn.y*uSunXZ.x);
  col+=uGlow*(ahead*ahead*ahead*exp(-e*9.)*min(e*20.,1.)*hs*uLow);${/* a soft warm glow low under the sun (0 at the horizon: meets the fog) */''}
  ${/* far layer, then the near layer over it */''}
  {vec2 uv=vec2(az*${COMIC_SKY_LAYERS.farWrap.toFixed(1)}+uTime*.00035,e*${(.5/COMIC_SKY_LAYERS.farTop).toFixed(4)});if(uv.y<.497){vec4 p=comicClouds(uv,.5*exp(-e*7.),side,max(fw*136.,.012))*smoothstep(.002,.02,e);col=col*(1.-p.a)+p.rgb;}}
  {vec2 uv=vec2(az*${COMIC_SKY_LAYERS.nearWrap.toFixed(1)}+uTime*.0007,.5+e*${(.5/COMIC_SKY_LAYERS.nearTop).toFixed(4)});if(uv.y<.997&&uv.y>.503){vec4 p=comicClouds(uv,.2*exp(-e*5.),side,max(fw*55.,.012))*smoothstep(.01,.05,e);col=col*(1.-p.a)+p.rgb;}}}
 col+=bG*n*hs;col=mix(col,bD.rgb,bD.a*n);${/* the moon and its glow: in front of the clouds */''}
 gl_FragColor=vec4(e<0.?uHorizon:col,1.);}`;
export const COMIC_SKY_FRAG=FRAG;
/** The cloud picture of the sky that lives on the page now (a walk-in room with a view borrows it: lib/rooms/legendHome); null = none. */
export const skyClouds:{t:T.Texture|null}={t:null};
export function createComicSky(background:T.Color,sun:T.Vector3,/** The clouds of another sky on this renderer (the sea's: lib/under): not painted and sent twice. */clouds?:T.Texture|null){
 const V3=()=>new T.Vector3(),{w,h}=COMIC_SKY_ATLAS,moon=new T.Vector3();
 const atlas=clouds??new T.DataTexture(bakedPx('tex:sky:atlas')??comicSkyAtlas(),w,h,T.RGBAFormat);if(!clouds){/* tex-more (pb_tex): the exact bytes, downloaded (lossless), else computed */atlas.wrapS=T.RepeatWrapping;atlas.wrapT=T.ClampToEdgeWrapping;atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;releaseAfterUpload(atlas);skyClouds.t=atlas;}
 const u={uHorizon:{value:V3()},uMidSky:{value:V3()},uZenith:{value:V3()},uGlow:{value:V3()},uTop:{value:V3()},uLit:{value:V3()},uBody:{value:V3()},uUnder:{value:V3()},uDiscCol:{value:V3()},uMoonDir:{value:moon},uSunXZ:{value:new T.Vector2(sun.x,sun.z).normalize()},
  uTime:{value:0},uDisc:{value:1},uDiscSize:{value:1},uStars:{value:0},uLow:{value:0},/** CAM-P0h: 1 = the low views' soft horizon (camViews/content.ts sets it for their renders only; 0 = bit-identical) */uSoft:{value:0},uAtlas:{value:atlas}};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:SEA_SURF.m?.surfSky(FRAG)??FRAG,depthWrite:false,fog:false,side:T.BackSide});
 const mesh=new T.Mesh(new T.SphereGeometry(100,32,16),mat);mesh.name='sky-dome';mesh.frustumCulled=false;mesh.renderOrder=1e6;mesh.matrixAutoUpdate=false;
 mesh.layers.set(1);mesh.castShadow=mesh.receiveShadow=false;
 const keys=['mid','zenith','glow','top','lit','body','under','disc'] as const;
 const target=Object.fromEntries(Object.entries(COMIC_SKY).map(([k,l])=>[k,{c:keys.map(n=>new T.Color(l[n])),size:l.discSize,elev:l.elev,stars:l.stars,low:l.low}])) as Record<TimeOfDay,{c:T.Color[];size:number;elev:number;stars:number;low:number}>;
 const cur={c:keys.map(()=>new T.Color()),size:.03,elev:20,stars:0,low:0},tmp=new T.Color(),out=[u.uMidSky,u.uZenith,u.uGlow,u.uTop,u.uLit,u.uBody,u.uUnder,u.uDiscCol];let first=true;
 const glowOut=new T.Vector3();
 const srgb=(c:T.Color,v:T.Vector3)=>{c.getRGB(tmp as unknown as T.RGB,T.SRGBColorSpace);v.set(tmp.r,tmp.g,tmp.b);};
 return {mesh,glow:glowOut,
  update(camera:T.Camera,mode:TimeOfDay,dt:number,animate:boolean){void camera;
   const t=target[mode]??target.sunset,k=first?1:1-Math.exp(-Math.max(0,dt)*4);first=false;
   for(let i=0;i<keys.length;i++){cur.c[i].lerp(t.c[i],k);srgb(cur.c[i],out[i].value);}
   cur.size+=(t.size-cur.size)*k;cur.elev+=(t.elev-cur.elev)*k;{const me=cur.elev*Math.PI/180,sh=Math.hypot(sun.x,sun.z)||1,c=Math.cos(me)/sh;moon.set(sun.x*c,Math.sin(me),sun.z*c);}/* the body: on the light's bearing, at the time of day's height */cur.stars+=(t.stars-cur.stars)*k;cur.low+=(t.low-cur.low)*k;
   srgb(background,u.uHorizon.value);glowOut.copy(u.uGlow.value);u.uDiscSize.value=1/cur.size;u.uStars.value=cur.stars;u.uLow.value=cur.low;
   if(animate&&dt>0)u.uTime.value=(u.uTime.value+Math.min(dt,.1))%100000;},
  dispose(){mesh.geometry.dispose();mat.dispose();if(!clouds){atlas.dispose();if(skyClouds.t===atlas)skyClouds.t=null;}mesh.removeFromParent();},
 };
}
