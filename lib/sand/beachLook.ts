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

/** beachWater(c,L,sand,sea): the bed's colour c seen through L metres of water. Two things kept apart, as the island's sea does it: the water's OWN colour comes slowly with depth (its ramp from sand to
 *  sea), while what lies on the bed (ripples, stones, drowned walls: c against the plain sand) stays readable: the island's clear window lets .84 through at 5 cm, .80 at 15 and 30, .72 at 60
 *  (waterSurface.ts CLEAR_WIN .2 .. .42 over the shore distance, times underwater.ts uwTrans for the bed at that depth). `sand` = plain wet sand, `sea` = the sea's colour, both in display colours. */
export const BEACH_WATER_GLSL=/* glsl */`
vec3 beachWater(vec3 c,float L,vec3 sand,vec3 sea){
 float tint=1.-exp(-2.5*L),keep=.92*exp(-.36*L)*smoothstep(4.5,1.5,L);
 return mix(sand,sea,tint)*(1.+.3*tint*(1.-tint))/* a little light comes back out of shallow water */*mix(vec3(1.),min(c/max(sand,vec3(.02)),1.7),keep);}
`;
