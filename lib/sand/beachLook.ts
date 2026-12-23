// SAND-20 (owner Dec 22 2026, "the colors need to match more with the island" and the sand must look the same in both places): the look of the beach's sand as small functions with their colours as inputs,
// free of the room, so that the island's ground shader can use this very source later. Today it repeats, in display colours, what the island draws: lib/graphics/groundTint.ts (groundMottle, comicSandGlsl,
// the ripples of its detail tile). Same formula in world metres, so a field of light sand or a wind line goes on where the island left it.
import * as T from 'three';

function tileNoise(n:number,cell:number,seed:number){const g=n/cell,lat=new Float32Array(g*g),out=new Float32Array(n*n);let s=seed|0;
 for(let i=0;i<lat.length;i++){s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;lat[i]=((t^t>>>14)>>>0)/4294967296;}
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,sx=tx*tx*(3-2*tx),sy=ty*ty*(3-2*ty),jx=(ix+1)%g,jy=(iy+1)%g;
  out[y*n+x]=(lat[iy*g+ix]*(1-sx)+lat[iy*g+jx]*sx)*(1-sy)+(lat[jy*g+ix]*(1-sx)+lat[jy*g+jx]*sx)*sy;}return out;}
/** The wind ripples of the island's detail tile (its G channel): 64 x 64 over 6.4 m, eight warped lines. */
export function rippleTileData(){const n=64,b=tileNoise(n,8,23),w=tileNoise(n,16,37),f=new Float32Array(n*n),out=new Uint8Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;f[i]=.5+.5*Math.sin((y+(w[i]-.5)*9)*Math.PI*2*8/n)*(.55+.45*b[i]);}
 let mean=0;for(const v of f)mean+=v;mean/=f.length;let shift=.5-mean;for(let k=0;k<3;k++){let m=0;for(const v of f)m+=Math.min(1,Math.max(0,v+shift));shift+=.5-m/f.length;}
 for(let i=0;i<f.length;i++)out[i]=Math.round(Math.min(1,Math.max(0,f[i]+shift))*255);return out;}
export function rippleTile(){const t=new T.DataTexture(rippleTileData(),64,64,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.needsUpdate=true;return t;}

/** beachTone(q): multiplier on the sunlit sand's colour at world place q (m), px = metres a pixel covers. Broad dry and damp fields, a soft lee edge, broken wind lines. The island's numbers are for linear colour before its tone curve:
 *  the power .36 is what they come out as on the screen (that curve is flat up where sunlit sand is). */
export const BEACH_TONE_GLSL=/* glsl */`
vec3 beachTone(vec2 q,float px,sampler2D tile){
 float n=sin(q.x*.31+sin(q.y*.23)*1.3)*.4+sin(q.y*.47-q.x*.29+1.7)*.3+sin(q.x*.83+q.y*.71+.9)*.3;
 float dry=clamp(n*5.-.5,0.,1.),damp=clamp(-n*4.5-.36,0.,1.),r=textureLod(tile,mat2(.83,.56,-.56,.83)*q*.15625+n*.11,log2(max(px*10.,.01))).r*2.-1.;
 vec3 m=(1.+vec3(.05,.045,.02)*dry-vec3(.07,.075,.06)*damp-vec3(.32,.416,.224)*(dry*(1.-dry)))*(1.-clamp(abs(r)*4.-2.,0.,1.)*clamp(n*2.+.6,0.,1.)*(r>0.?.085:-.045));
 return pow(m,vec3(.36));}
`;

/** flood 0..1 = water a wave has thrown up the beach: thin, yet as teal as the shore (thin water never looks like sand soup, and a sea drawn thin by a wave keeps its colour).
 *  beachWater(c, L, D, flood, sand, sea, deep): the bed's colour c seen through L metres of water, D metres offshore of the resting waterline. Read off the island's own shore (owner's picture 36): its water
 *  turns teal with the distance from the edge, whatever the depth (this plot's bed falls only 10 cm a metre): blue is there at once, red goes over two or three metres, and green is brighter than both sand and
 *  sea on the way. So sand and sea are never averaged (that gave olive). What lies on the bed (c against the plain sand) stays readable: .84 at 5 cm, .80 at 30, .72 at 60 (waterSurface.ts CLEAR_WIN). */
export const BEACH_WATER_GLSL=/* glsl */`
vec3 beachWater(vec3 c,float L,float D,float flood,vec3 sand,vec3 sea,vec3 deep){
 float o=min(D,6.),x=max(L*mix(3.2,11.,flood),.3*o*smoothstep(0.,.05,L))+.05*o*o/* Dec 22: the island's shore fades from sand to sea over about four metres (it was 5, 13, .5, .06) */,t=1.-exp(-x),tb=1.-exp(-6.*x),keep=.94*exp(-.36*L)*smoothstep(4.5,1.5,L);
 sea=mix(sea,deep,smoothstep(2.,6.,D));
 vec3 w=mix(sand,sea,vec3(t,t,tb))+sea*vec3(0.,.075,.02)*tb*(1.-t);
 return w*mix(vec3(1.),min(c/max(sand,vec3(.02)),1.7),keep);}
`;
/** bedTone(q, tone): the sea bed: the beach's own fields and wind lines (tone = beachTone there) go on under water, stronger, with the small ripples the water makes (20 cm apart), light and dark patches, and
 *  here and there a dark one of weed. g = a slow soft noise 0..1 at that place, deep 0..1 = this is the sea's own bed, not a beach a wave has flooded. */
export const BED_TONE_GLSL=/* glsl */`
vec3 bedTone(vec2 q,vec3 tone,float g,float deep,float px,sampler2D tile){
 float r=textureLod(tile,q*.62+.6*g,log2(max(px*40.,.01))).r-.5;
 return pow(tone,vec3(1.4))*(1.+.045*r*smoothstep(.42,.58,g)*deep/* in some places only, hardly there: never stripes */+.24*(g-.5))*mix(vec3(1.),vec3(.76,.86,.8),.26*deep*smoothstep(.42,.28,g));}
`;
