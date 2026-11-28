import * as T from 'three';
import type {TimeOfDay} from './islandLighting';
/**
 * The comic look's sky (`?look=comic`, rollout stage 1, Nov 27 2026; owner: "fix the sky more to match with the comic / Japanese anime
 * style", then "the clouds are thresholded-noise amoeba blobs ... rebuild: clouds as DESIGNED SHAPES"). Same contract as the live dome
 * (skyDome.ts createSkyDome: ONE draw on layer 1, at the far plane, drawn last among the opaques; the horizon stop IS the scene
 * background / fog colour so the far sea melts into it), a different painting:
 *  - Gradient: three clean stops (horizon -> mid -> zenith), computed, no noise or dither.
 *  - Clouds: AUTHORED cumulus. Each cloud is a flat base plus billowing lobes (circles), written once at load into a small panorama
 *    atlas (1024 x 512 RGBA, azimuth x elevation) as three soft distance fields: A = the silhouette, R = the lit top (the same shape
 *    pushed toward the light), G = the underside (a band above the flat base). The shader thresholds each field (fwidth wide), so
 *    edges stay crisp at any zoom from a small texture and the three tones (top / body / underside) are flat, like cel paint.
 *    Two parallax layers: the top half of the atlas is the near layer (a few large hero clouds, lots of open sky), the bottom half
 *    the far layer (smaller flat-bottomed clouds and long thin bands hugging the horizon), wrapped twice round and hazed.
 *  - Sun: a clean disc, a flat pale halo ring, a faint wide glow. Night: a big clean moon, small stars with a faint milky band.
 *  - One contrail (a thin straight streak).
 * Cost per sky pixel: 2 texture reads + ~95 ALU (the live sky: 5 reads + ~120 ALU; tests/comic-look.cjs states both). Drift: one time
 * uniform, frozen on the still path (reduced motion, heat tier >= 2, Battery saver), like the live dome.
 */
type Look={mid:string;zenith:string;glow:string;top:string;body:string;under:string;disc:string;discSize:number;stars:number};
export const COMIC_SKY:Record<TimeOfDay,Look>={
 day:{mid:'#6cbcf5',zenith:'#1d6fdc',glow:'#fff6dc',top:'#ffffff',body:'#e2e5ff',under:'#a9b1ee',disc:'#fffdf2',discSize:1,stars:0},
 // golden hour: peach -> pink -> violet; clouds warm underneath, violet on top
 sunset:{mid:'#f48fa8',zenith:'#6858c2',glow:'#ffe2a8',top:'#b497da',body:'#f5aa9c',under:'#ffd391',disc:'#fff3cf',discSize:1.15,stars:0},
 // night: rich navy, dark blue cloud silhouettes with a pale rim (the "top" tone), a big clean moon
 night:{mid:'#171e58',zenith:'#090d36',glow:'#aab8f2',top:'#8f9de0',body:'#252d66',under:'#171d4a',disc:'#f4f6ff',discSize:1.5,stars:1},
};
export const COMIC_SKY_ATLAS={w:1024,h:512} as const;
type Lobe=readonly [number,number,number];// x, y (above the base), radius; in texels
/** One cloud: a base line at y0 from x0 to x1 with lobes on it. Returns its lobes (deterministic). */
function cumulus(rand:()=>number,cx:number,y0:number,width:number,height:number):{y0:number;lobes:Lobe[]}{
 const lobes:Lobe[]=[],n=Math.max(4,Math.round(width/(height*.42)));
 for(let i=0;i<n;i++){const t=n===1?.5:i/(n-1),arch=Math.sin(Math.PI*(.08+.84*t)),r=height*(.22+.34*arch)*(.8+.4*rand());
  lobes.push([cx+(t-.5)*width+(rand()-.5)*height*.2,r*.55,r]);
  if(arch>.55&&rand()<.8)lobes.push([cx+(t-.5)*width*.8+(rand()-.5)*height*.3,height*(.38+.3*rand())*arch,height*(.2+.2*rand())]);}
 // one towering head, off centre (a cumulus builds up on one side)
 const side=rand()<.5?-.18:.2;lobes.push([cx+side*width,height*.66,height*.3],[cx+side*width*.6,height*.84,height*.2]);
 return {y0,lobes};
}
/** A towering cumulus (rollout Nov 27 night; owner: "at least one towering cumulus: crisp lobed edge, white top, pale lavender-blue
 *  shadow"): tiers of billows stacked and drifting to one side, each with side puffs, on a low bank. The near layer's texels are
 *  ~2.5 x wider than tall on screen (1024 texels round the horizon, 256 rows to elevation sin 0.62), so its lobes are laid out in
 *  square units and squeezed by `sx` along x: they come out round, not as wide ovals. */
export const COMIC_SKY_TOWER={x:446,y0:8,width:66,height:204,sx:2.5} as const;
function tower(rand:()=>number,cx:number,y0:number,width:number,height:number,sx:number):{y0:number;lobes:Lobe[]}{
 const lobes:Lobe[]=[],W=width*sx,tiers=6;let ox=0;
 for(let i=0;i<tiers;i++){const t=i/(tiers-1),r=W*(.3-.17*t)*(.9+.2*rand()),y=height*(.1+.74*t);ox+=(rand()-.35)*W*.1;lobes.push([ox,y,r]);
  for(const sd of [-1,1])if(rand()<.85)lobes.push([ox+sd*r*(.85+.3*rand()),y-r*(.15+.3*rand()),r*(.45+.25*rand())]);
  if(rand()<.6)lobes.push([ox+(rand()-.5)*r,y+r*.7,r*.5]);}
 for(let i=0;i<5;i++)lobes.push([(i/4-.5)*W*1.25,height*.06,W*.14*(.8+.5*rand())]);
 return {y0,lobes:lobes.map(([x,y,r])=>[cx+x/sx,y,r] as const)};
}
/** The atlas (RGBA8): A silhouette, R lit top, G underside; each a soft field (0.5 = the edge, `soft` texels to either side). */
export function comicSkyAtlas():Uint8Array{
 const {w,h}=COMIC_SKY_ATLAS,data=new Uint8Array(w*h*4);let seed=20261127;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const paint=(c:{y0:number;lobes:Lobe[]},rowMin:number,rowMax:number,soft:number,lx:number,ly:number,under:number,sx=1,shrink=1)=>{
  let x0=1e9,x1=-1e9,y1=0;for(const [x,y,r] of c.lobes){x0=Math.min(x0,x-r/sx);x1=Math.max(x1,x+r/sx);y1=Math.max(y1,y+r);}
  const sd=(px:number,py:number,k=1)=>{let d=1e9;for(const [x,y,r] of c.lobes)d=Math.min(d,Math.hypot((px-x)*sx,py-y)-r*k);return Math.max(d,-py);};// union of lobes, cut flat at the base
  for(let ty=Math.max(rowMin,Math.floor(c.y0-soft-1));ty<=Math.min(rowMax,Math.ceil(c.y0+y1+soft+1));ty++)for(let tx=Math.floor(x0-soft-1);tx<=Math.ceil(x1+soft+1);tx++){
   const px=tx+.5,py=ty+.5-c.y0,a=.5-sd(px,py)/(2*soft);if(a<=0)continue;
   const top=.5-sd(px-lx,py-ly,shrink)/(2*soft)-.02,un=.5+(under*(.75+.25*Math.sin(px*.09+c.y0))-py)/(2*soft);
   const o=(ty*w+((tx%w)+w)%w)*4,A=Math.min(1,a)*255;if(A<data[o+3])continue;// nearer / later clouds overwrite where they are more solid
   data[o]=Math.max(0,Math.min(1,top))*255;data[o+1]=Math.max(0,Math.min(1,un))*255;data[o+2]=0;data[o+3]=A;}};
 const H=h/2;
 // near layer (rows H .. h-1): elevation 0 .. COMIC_SKY_NEAR_TOP. Five hero clouds with wide gaps, bases at different heights.
 for(const [cx,y0,cw,ch] of [[90,30,150,72],[330,84,110,50],[530,22,190,96],[770,64,120,56],[930,120,90,40]] as const)paint(cumulus(rand,cx,H+y0,cw,ch),H,h-1,3,-ch*.07,ch*.09,ch*.16);
 {const W=COMIC_SKY_TOWER;paint(tower(rand,W.x,H+W.y0,W.width,W.height,W.sx),H,h-1,2.2,-4/W.sx,5,W.height*.035,W.sx,.8);}
 // far layer (rows 0 .. H-1): small flat-bottomed clouds in two ranks and long thin bands just above the horizon
 for(let i=0;i<9;i++){const cx=40+i*113+rand()*40,ch=34+rand()*26;paint(cumulus(rand,cx,46+rand()*70,ch*(1.9+rand()),ch),0,H-1,2.5,-ch*.07,ch*.09,ch*.2);}
 for(let i=0;i<7;i++){const cx=70+i*146+rand()*50,ch=16+rand()*10;paint(cumulus(rand,cx,14+rand()*22,ch*(4+2*rand()),ch),0,H-1,2,-1.5,2,ch*.3);}
 return data;
}
const VERT=/* glsl */`
varying vec3 vSkyDir;
void main(){vSkyDir=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}`;
/** Elevation (sin) the near / far layers span, and their azimuth wraps. */
export const COMIC_SKY_LAYERS={nearTop:.62,farTop:.3,nearWrap:1,farWrap:2} as const;
const FRAG=/* glsl */`
uniform vec3 uHorizon,uMidSky,uZenith,uGlow,uTop,uBody,uUnder,uDiscCol,uSunDir;uniform float uTime,uDisc,uDiscSize,uStars;uniform sampler2D uAtlas;
varying vec3 vSkyDir;
// One layer of painted clouds: three thresholded fields -> flat tones, premultiplied.
vec4 comicClouds(vec2 uv,float haze,float sunSide){
 vec4 t=texture2D(uAtlas,uv);float w=max(fwidth(t.a)*.8,.012),a=smoothstep(.5-w,.5+w,t.a);
 vec3 c=mix(uBody,uTop,smoothstep(.5-w,.5+w,t.r));c=mix(c,uUnder,smoothstep(.5-w,.5+w,t.g));
 c+=uGlow*(sunSide*.16*smoothstep(.5-w,.5+w,t.r));// the side toward the sun is a touch warmer
 return vec4(mix(c,uHorizon,haze)*a,a);}
void main(){
 vec3 d=normalize(vSkyDir);float e=d.y,eu=max(e,0.);
 vec3 col=mix(mix(uHorizon,uMidSky,smoothstep(0.,.2,eu)),uZenith,smoothstep(.1,.8,eu));
 float mu=dot(d,uSunDir),mp=max(mu,0.);
 col+=uGlow*(mp*mp*mp*mp*mp*mp*mp*mp*.2*uDisc);// a faint wide glow
 if(uStars>.01){vec3 p=d*150.,c=floor(p),f=fract(p)-.5;float h=fract(sin(dot(c,vec3(12.99,78.23,37.72)))*43758.55);
  float band=exp(-abs(dot(d,vec3(.52,.3,.8)))*7.);// a faint milky band
  col+=vec3(.9,.93,1.)*step(.9955-.004*band,h)*(1.-smoothstep(.05,.2,length(f)))*smoothstep(.02,.16,e)*uStars+vec3(.1,.11,.2)*band*uStars*.5;}
 // contrail: one thin straight streak, high on the side away from the sun
 float az=atan(d.z,d.x)*.1591549+.5;
 {float ce=.34+(az-.2)*.5,cw=fwidth(e)*1.2+.0012;col=mix(col,uTop,(1.-smoothstep(0.,cw,abs(e-ce)))*step(.14,az)*step(az,.3)*smoothstep(.14,.2,az)*.5*(1.-uStars));}
 if(e>.002){float sunSide=max(dot(normalize(d.xz+1e-5),normalize(uSunDir.xz)),0.);
  // far layer, then the near layer over it
  {vec2 uv=vec2(az*${COMIC_SKY_LAYERS.farWrap.toFixed(1)}+uTime*.00035,e*${(.5/COMIC_SKY_LAYERS.farTop).toFixed(4)});if(uv.y<.497){vec4 p=comicClouds(uv,.45*exp(-e*6.),sunSide)*smoothstep(.002,.02,e);col=col*(1.-p.a)+p.rgb;}}
  {vec2 uv=vec2(az*${COMIC_SKY_LAYERS.nearWrap.toFixed(1)}+uTime*.0007,.5+e*${(.5/COMIC_SKY_LAYERS.nearTop).toFixed(4)});if(uv.y<.997&&uv.y>.503){vec4 p=comicClouds(uv,.2*exp(-e*5.),sunSide)*smoothstep(.01,.05,e);col=col*(1.-p.a)+p.rgb;}}}
 // sun / moon: a flat halo ring, then the disc (in front of the clouds: a graphic sun)
 float r0=1.-.0052*uDiscSize,r1=1.-.0011*uDiscSize;
 col=mix(col,mix(col,uDiscCol,.38),smoothstep(r0-.0003,r0,mu)*uDisc);col=mix(col,uDiscCol,smoothstep(r1-.00012,r1,mu)*uDisc);
 gl_FragColor=vec4(e<0.?uHorizon:col,1.);}`;
export const COMIC_SKY_FRAG=FRAG;
export function createComicSky(background:T.Color,sun:T.Vector3){
 const V3=()=>new T.Vector3(),{w,h}=COMIC_SKY_ATLAS;
 const atlas=new T.DataTexture(comicSkyAtlas(),w,h,T.RGBAFormat);atlas.wrapS=T.RepeatWrapping;atlas.wrapT=T.ClampToEdgeWrapping;atlas.magFilter=T.LinearFilter;atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;
 const u={uHorizon:{value:V3()},uMidSky:{value:V3()},uZenith:{value:V3()},uGlow:{value:V3()},uTop:{value:V3()},uBody:{value:V3()},uUnder:{value:V3()},uDiscCol:{value:V3()},uSunDir:{value:sun},
  uTime:{value:0},uDisc:{value:1},uDiscSize:{value:1},uStars:{value:0},uAtlas:{value:atlas}};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader:VERT,fragmentShader:FRAG,depthWrite:false,fog:false,side:T.BackSide});
 const mesh=new T.Mesh(new T.SphereGeometry(100,32,16),mat);mesh.name='sky-dome';mesh.frustumCulled=false;mesh.renderOrder=1e6;mesh.matrixAutoUpdate=false;
 mesh.layers.set(1);mesh.castShadow=mesh.receiveShadow=false;
 const keys=['mid','zenith','glow','top','body','under','disc'] as const;
 const target=Object.fromEntries(Object.entries(COMIC_SKY).map(([k,l])=>[k,{c:keys.map(n=>new T.Color(l[n])),size:l.discSize,stars:l.stars}])) as Record<TimeOfDay,{c:T.Color[];size:number;stars:number}>;
 const cur={c:keys.map(()=>new T.Color()),size:1,stars:0},tmp=new T.Color(),out=[u.uMidSky,u.uZenith,u.uGlow,u.uTop,u.uBody,u.uUnder,u.uDiscCol];let first=true;
 const glowOut=new T.Vector3();
 const srgb=(c:T.Color,v:T.Vector3)=>{c.getRGB(tmp as unknown as T.RGB,T.SRGBColorSpace);v.set(tmp.r,tmp.g,tmp.b);};
 return {mesh,glow:glowOut,
  update(camera:T.Camera,mode:TimeOfDay,dt:number,animate:boolean){void camera;
   const t=target[mode]??target.sunset,k=first?1:1-Math.exp(-Math.max(0,dt)*4);first=false;
   for(let i=0;i<keys.length;i++){cur.c[i].lerp(t.c[i],k);srgb(cur.c[i],out[i].value);}
   cur.size+=(t.size-cur.size)*k;cur.stars+=(t.stars-cur.stars)*k;
   srgb(background,u.uHorizon.value);glowOut.copy(u.uGlow.value);u.uDiscSize.value=cur.size;u.uStars.value=cur.stars;
   if(animate&&dt>0)u.uTime.value=(u.uTime.value+Math.min(dt,.1))%100000;},
  dispose(){mesh.geometry.dispose();mat.dispose();atlas.dispose();mesh.removeFromParent();},
 };
}
