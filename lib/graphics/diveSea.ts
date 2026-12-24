import * as T from 'three';
import {SEA_SURF} from './seaSurf';
import {DIVE_SUN} from '../town/water/diveCurrent';
import {DIVE_SURFACE_Y} from '../town/water/diveSpots';
/**
 * DIVE-SEA (Dec 23 2026; _recovery-nov20/DIVE-MATCH.md): the dive spots in the water of the new sea. Only with `sea_surf` (SEA_SURF.m is there); without it diveSea() is null and the room is,
 * shader text for shader text, the one it was. Owner: "Make sure all the experiences are consistent and go together".
 *  - The water's colours are those of the surf's own under-water light (lib/surf/duckLight.ts MOOD, which mixes them from the same table as the sea above: surfLight.ts), by time of day, with a touch of the
 *    zone's own tint. The time is the one you dive at.
 *  - Things are lit as in the surf: a key from above, the water all round, the sand throwing light back; then the water swallows red first. The reef's light does not move, so it is worked out once into its
 *    vertex colours; what swims and sways has it per vertex. No lamp and no tone curve per pixel any more: that pays for the net of light (one 128 x 128 picture, 64 KB, painted here, one read; its smaller copy is picked by hand: letting the chip work it out cost more than the whole rest of the light, Mac GPU).
 *  - The diver's body keeps its own material under the room's one lamp, which takes the colour of the hour.
 */
type V3=[number,number,number];
/** (Straight ahead: seaSurfText.ts SEA_UNDER.) up, down, glow, key (screen colours); key strength, strength of the shafts, sky in the window (two colours); the lamp on the diver: from above, from below, strength; bubbles */
const MOOD={
 day:{up:'#5de0e2',down:'#0a6a99',glow:'#d3efdb',key:'#fff0cc',sun:2.,ray:.62,sky:['#a9dcf9','#6cbcf5'],lamp:['#e4fbff','#ecdcb0',2.75],fizz:'#e0f7ff'},
 sunset:{up:'#58c2ba',down:'#1a4a80',glow:'#ffbf6a',key:'#f8c08a',sun:1.6,ray:.8,sky:['#ffc48a','#f08fa6'],lamp:['#ffdcc0','#8fb0ba',2.3],fizz:'#ffeedd'},
 night:{up:'#3485af',down:'#0a1d4c',glow:'#9bc0e8',key:'#7f98f0',sun:.85,ray:.4,sky:['#28306a','#171e58'],lamp:['#8fabe8','#3a5590',1.7],fizz:'#a9c4ee'},
} as const;
const lin=(h:string)=>new T.Color(h),v3=(c:T.Color):V3=>[c.r,c.g,c.b],SUN=new T.Vector3(-DIVE_SUN.x-.12,1,-DIVE_SUN.z-.05).normalize(),f=(v:number)=>v.toFixed(4),g3=(v:V3|T.Vector3)=>`vec3(${(Array.isArray(v)?v:v.toArray()).map(f).join(',')})`;
/** Red goes first, then green (a metre of water between you and it); nothing on the first metres. */
const KEEP:V3=[.078,.040,.033];
/** The water itself in one direction: light above, deep below, bright towards the sun (duckLight.ts waterTint). */
const TINT=`uniform vec3 dsA,dsU,dsD,dsG;uniform float dsFar;
vec3 dsTint(vec3 d){vec3 c=mix(dsA,dsU,smoothstep(.02,.95,d.y)*.8);c=mix(c,dsD,smoothstep(.05,-.8,d.y));float s=dot(d,${g3(SUN)}),k=.5+.5*s,g=max(s,0.);g*=g;return c*(.86+.4*k*k)+mix(dsU,dsG,g)*(g*.07+g*g*g*g*.30);}
vec3 dsKeep(float w){return exp(-max(0.,w-3.)*${g3(KEEP)})*(1.-smoothstep(dsFar*.55,dsFar*.96,w));}
`;
/** After the light: a soft shoulder, as in the surf (nothing burns out). */
const SOFT='c=max(mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.26),0.);c=c*(1.+c*.12)/(1.+c*.30);';
/** In place of three's lamps, tone curve and fog. */
const dry=(fs:string,out:string)=>{for(const n of ['normal_fragment_begin','normal_fragment_maps','lights_lambert_fragment','lights_fragment_begin','lights_fragment_maps','lights_fragment_end','envmap_fragment','tonemapping_fragment','fog_fragment'])fs=fs.replace(`#include <${n}>`,'');
 const done=fs.replace(/vec3 outgoingLight = [^;]+;/,()=>out);if(done===fs)throw new Error('diveSea: light');return done;};

/** The nets of light, one read for both: R, G = thin bright threads round uneven cells (two of them: the light goes from one to the other and back, so its cells open and close), B = soft lumps. Tiles. */
function paintNet(){const N=128,C=6,d=new Uint8Array(N*N*4),W=Math.PI*2/N;let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let c=0;c<2;c++){const px:number[]=[],py:number[]=[];for(let i=0;i<C*C;i++){px.push(.12+.76*r());py.push(.12+.76*r());}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=(x/N+.022*Math.sin(y*W*2+1+c)+.012*Math.sin((x+y)*W*3))*C,v=(y/N+.022*Math.sin(x*W*2+2-c)+.012*Math.sin((x-y)*W*3+4))*C,i=Math.floor(u),j=Math.floor(v);let a=9,b=9;
   for(let k=j-1;k<=j+1;k++)for(let h=i-1;h<=i+1;h++){const q=(k+C)%C*C+(h+C)%C,X=h+px[q]-u,Y=k+py[q]-v,e=X*X+Y*Y;if(e<a){b=a;a=e;}else if(e<b)b=e;}
   const t=Math.max(0,1-(Math.sqrt(b)-Math.sqrt(a))*2.1),o=(y*N+x)*4;d[o+c]=255*(t*t*t*.86+t*.14);d[o+2]=127.5+127.5*(.5*Math.sin(x*W+1.3*Math.sin(y*W+1))+.3*Math.sin(y*W*2+Math.sin(x*W*2)+2)+.2*Math.sin((x*2-y*3)*W));}}
 const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}

export function diveSea(o:{water:string;far:number;time:{value:number};lite:boolean;still:boolean}){
 const M=SEA_SURF.m;if(!M)return null;
 const hour=M.SEA_UNDER.mode,m=MOOD[hour],own=lin(o.water),lum=(c:T.Color)=>c.r*.3+c.g*.55+c.b*.15;
 const A=lin(M.SEA_UNDER.ahead[hour]);own.multiplyScalar(lum(A)/lum(own));A.lerp(own,.16);const U=lin(m.up),D=lin(m.down),G=lin(m.glow),K=lin(m.key).multiplyScalar(m.sun),net=paintNet();
 const uni={dsA:{value:A},dsU:{value:U},dsD:{value:D},dsG:{value:G},dsFar:{value:o.far},dsKey:{value:K}},paint={...uni,dsNet:{value:net}};
 /* the water all round, some of its colour taken out: the sand stays sand (the way to the eye tints it enough) */
 const tone=hour==='night'?1:hour==='day'?.3:.5,fill=(k:(i:number)=>number):V3=>{const c=[k(0),k(1),k(2)],g=c[0]*.3+c[1]*.55+c[2]*.15;return c.map(x=>x*tone+g*(1-tone)) as V3;},dim=hour==='night'?.5:1;
 const low=fill(i=>v3(D)[i]*.55+v3(A)[i]*.25+.02),high=fill(i=>v3(U)[i]*.24+v3(A)[i]*.46+.13*dim);
 const lit=`uniform vec3 dsKey;varying vec3 vDsL,vDsK,vDsF;\n${TINT}
void dsWet(vec3 p,vec3 n){vec3 v=p-cameraPosition;float w=length(v);vec3 k=dsKeep(w);vDsK=k;vDsF=dsTint(v/w)*(1.-k);
 float u=n.y*.5+.5,y=min(p.y-${f(DIVE_SURFACE_Y)},0.);vDsL=mix(${g3(low)},${g3(high)},u*sqrt(u))+dsKey*(exp(y*vec3(.048,.026,.024))*smoothstep(-.4,.95,dot(n,${g3(SUN)}))*.95+vec3(.26,.2,.12)*max(0.,.35-n.y));}
`;
 return {
  ahead:A.clone().multiplyScalar(.98),lamp:m.lamp,ray:v3(G.clone().lerp(U,.35)),rayK:m.ray,fizz:lin(m.fizz),
  /** The sand and the reef: the light once into the colours (they do not move), how much of the net a place gets, the fine ripples of the sand. */
  bake(g:T.BufferGeometry,sand:number){const P=g.getAttribute('position'),N=g.getAttribute('normal'),C=g.getAttribute('color') as T.BufferAttribute,W=g.getAttribute('aDvC'),n=P.count,out=new Float32Array(n*2),c=C.array as Float32Array,key=v3(K),sat=[.3,.55,.15];
   for(let i=0;i<n;i++){const y=Math.min(P.getY(i)-DIVE_SURFACE_Y,0),ny=N.getY(i),u=Math.max(0,ny*.5+.5),h=u*Math.sqrt(u),dl=N.getX(i)*SUN.x+ny*SUN.y+N.getZ(i)*SUN.z,t=Math.max(0,Math.min(1,(dl+.4)/1.35)),b=t*t*(3-2*t),x=P.getX(i),z=P.getZ(i);
    const field=.62+.5*Math.max(0,Math.min(1,.62+.75*Math.sin(x*.41+.8*Math.sin(z*.27))*Math.cos(z*.36)));/* the waves let the sun through in some places and not in others (duckLight.ts field) */
    const E=[Math.exp(y*.048),Math.exp(y*.026),Math.exp(y*.024)],bounce=[.26,.2,.12],l=[0,0,0];let grey=0;
    for(let k=0;k<3;k++){l[k]=c[i*3+k]*(low[k]+(high[k]-low[k])*h+key[k]*(E[k]*b*.72*field+bounce[k]*Math.max(0,.35-ny)));grey+=l[k]*sat[k];}
    for(let k=0;k<3;k++){const q=Math.max(0,grey+(l[k]-grey)*1.26);c[i*3+k]=Math.min(1.15,q*(1+q*.12)/(1+q*.3));}
    out[i*2]=Math.max(0,Math.min(1,(ny+.1)*1.1))*W.getZ(i)*field*Math.exp(y*.10);out[i*2+1]=i<sand?1:0;}
   g.setAttribute('aDs',new T.BufferAttribute(out,2));g.deleteAttribute('aSand');C.needsUpdate=true;},
  reef(mat:T.MeshLambertMaterial,uReef:{value:number}){const netOn=!o.lite;
   mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,paint,{uDiveTime:o.time,uReef});
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>\nattribute vec2 aDs;attribute vec3 aDvC;uniform float uDiveTime;varying vec3 vDsK,vDsF;${netOn?'varying vec4 vDsN,vDsS;':''}\n${TINT}`)
     .replace('#include <fog_vertex>',`{vec3 v=transformed-cameraPosition;float w=length(v);vDsK=dsKeep(w);vDsF=dsTint(v/w)*(1.-vDsK);
${netOn?`float t=${o.still?'0.':'uDiveTime'};vec2 q=aDvC.xy+vec2(sin(aDvC.y*.55+t*.9),cos(aDvC.x*.5-t*.8))*.16;vDsN=vec4(q*.105+t*vec2(.0085,.0055),.5+.42*sin(t*.55+q.x*.21-q.y*.17),log2(.012*w*w+.4));vDsS=vec4(aDs,transformed.x*7.3+transformed.z*2.1,transformed.z*1.9);`:''}}`);
    sh.fragmentShader=dry(sh.fragmentShader.replace('#include <common>',`#include <common>\nuniform float uReef;varying vec3 vDsK,vDsF;${netOn?'uniform sampler2D dsNet;varying vec4 vDsN,vDsS;':''}`),`vec3 outgoingLight=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,uReef);
${netOn?`if(vDsK.g>.12){vec2 n=textureLod(dsNet,vDsN.xy,vDsN.w).rg;outgoingLight*=.86+vDsS.x*(mix(n.x,n.y,vDsN.z)*1.45+n.x*n.y*.9)+vDsS.y*.045*sin(vDsS.z+1.5*sin(vDsS.w));}`:''}
outgoingLight=outgoingLight*vDsK+vDsF;`);};
   mat.customProgramCacheKey=()=>'dive-reef-sea'+(netOn?'':'-lite');},
  /** The water line from below (the room's own sheet): threads of light on a mirror of the water, the sky pressed into one bright round overhead. `whale`: the room's words for the whale's shadow (they darken c). */
  ceiling(uniforms:Record<string,{value:unknown}>,whale:string){Object.assign(uniforms,paint,{dsS0:{value:lin(m.sky[0])},dsS1:{value:lin(m.sky[1])}});
   return `uniform float uDiveTime,uMove;uniform vec3 uCam,dsS0,dsS1;uniform vec4 uWhale;uniform sampler2D dsNet;varying vec3 vW;\n${TINT}
void main(){vec3 v=vW-uCam;float L=length(v),t=uDiveTime*uMove;v/=L;vec2 p=vW.xz;
 float e=exp(-.040*max(0.,L-2.))*(1.-smoothstep(dsFar*.55,dsFar*.96,L));vec3 c=dsTint(v);if(e>.06){vec3 far=c,k=vec3(e*e,e,e);
 vec2 w=vec2(sin(p.y*.62+t*.50),sin(p.x*.55-t*.43)),q=p+w*.42;vec3 g=textureLod(dsNet,q*vec2(.115,.092)+t*vec2(.011,.0075),log2(.011*L*L/max(vW.y-uCam.y,.4)+.4)).rgb;
 float web=mix(g.x,g.y,.5+.4*w.x*w.y)*1.15+g.x*g.y,h=v.y+(g.z-.5)*.22+(web-.3)*.10,open=smoothstep(.55,.80,h),s=max(dot(v,${g3(SUN)}),0.);s*=s;s*=s;
 c=mix(dsA*.86,dsU,.16+.34*g.z+.30*smoothstep(.05,.7,v.y))+(dsU*.55+dsG*.22)*web*1.35*(.55+.45*smoothstep(0.,.5,v.y));
 c=mix(c,mix(dsS0,dsS1,smoothstep(.75,1.,v.y))*(.82+.5*web)+dsG*s*.35,open*.78)+(dsU*.4+dsG*.12)*open*(1.-open)*2.;
 ${whale}
 c=c*k+far*(1.-k);}
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;},
  /** Everything else that takes the room's lamp (fish, plants, finds, balls): the same light per vertex, in their own programs. */
  wet(scene:T.Scene,reef:T.Material){const seen=new Set<T.Material>([reef]);scene.traverse(x=>{const mat=(x as T.Mesh).material as T.MeshLambertMaterial|undefined;if(!mat||Array.isArray(mat)||!mat.isMeshLambertMaterial||!mat.name.startsWith('dive-')||seen.has(mat))return;seen.add(mat);
    const was=mat.onBeforeCompile,key=mat.customProgramCacheKey(),leaf=mat.side===T.DoubleSide;mat.onBeforeCompile=(sh,r)=>{was.call(mat,sh,r);Object.assign(sh.uniforms,uni);
     sh.vertexShader=sh.vertexShader.replace('#include <common>',()=>'#include <common>\n'+lit).replace('#include <fog_vertex>',`{vec4 w=vec4(transformed,1.);vec3 n=objectNormal;\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;n=mat3(instanceMatrix)*n;\n#endif\nw=modelMatrix*w;n=normalize(mat3(modelMatrix)*n);${leaf?'if(dot(n,w.xyz-cameraPosition)>0.)n=-n;n=normalize(n+vec3(0.,.5,0.));':''}dsWet(w.xyz,n);}`);
     sh.fragmentShader=dry(sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vDsL,vDsK,vDsF;'),`vec3 c=diffuseColor.rgb*vDsL+totalEmissiveRadiance;${SOFT}
#ifdef DS_REEF
c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,uReef);
#endif
vec3 outgoingLight=c*vDsK+vDsF;`);};
    mat.customProgramCacheKey=()=>key+'-sea';});},
  dispose(){net.dispose();},
 };
}
export type DiveSea=NonNullable<ReturnType<typeof diveSea>>;
