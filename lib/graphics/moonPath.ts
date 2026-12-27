/**
 * The moon's way on the water (Dec 26 2026; owner: "take a look at the moon reflection off the water": it was solid white patches with hard edges by the player that ended far below the horizon). One small piece of
 * shader text, read by every sheet of the island's sea (the ocean, the swell's sheet, the strip along the beach): the light hangs on the place and the eye alone, so it runs on where one sheet ends and the next begins.
 *  - Where: a flat mirror throws the moon to the eye at one place; every ripple leans, so the light spreads round it. q = the slope a ripple needs to throw it here, less the lean of the wave under it (`w`): the way bends
 *    and breaks with the sea's own waves. Aside it fades softly, towards the eye it thins out, away from it it runs to the horizon and goes into the haze with the sea.
 *  - What: a thin veil of silver and on it small lights. A light lives in a cell of the sea (they drift, swell in and out, 0.2 to 0.45 a second: far under any flicker) and is never thinner than two points of a
 *    phone's screen: cells twice as large take over with the distance, softly (one to four of them are looked at). So nothing glitters on its own, and it grows denser and finer to the eye the further out it lies.
 *  - Cost: only at night (one test of a number that is the same for the whole picture), the lights only inside the way, no picture is read. Hot, slow, saving or with motion off (uSunGlitter 0) there is none, as there was none before.
 * The clock runs to and fro (it starts again every 3500 s: no jump). Lazy: seaSurfText.ts is the only reader.
 */
export const MOON_WAY={/** over this narrowness (seaTone.ts uSf[12].z: day 1, sunset 0, night 40) the light on the water is the moon's */from:9,/** how fast it fades aside, and towards the eye */aside:46,near:22,/** how far the sea's own waves bend it */lean:1.3,/** strongest veil, brightest light */veil:.24,light:.82,
 /** smallest cell, m: across, along the way; and as a share of the distance (radians) */cell:[.16,.09],eye:[.018,.0052]}as const;
const f=(v:number)=>{const s=String(v);return s.includes('.')?s.replace(/^0/,''):s+'.';},v2=(a:readonly number[])=>`vec2(${a.map(f).join(',')})`,M=MOON_WAY;
/** xz = the place, v = from there to the eye, l = how far that is (m), w = the lean of the water there. Needs uSf, uWaterTime. */
export const MOON_GLSL=/* glsl */`
vec2 moonHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float moonBit(vec2 p,vec2 s,float t,float D){vec2 g=p/s;g.y+=.55*sin(g.x*.8+s.x);float r=floor(g.y);g.x+=9.*sin(r*1.7+s.y);vec2 h=moonHash(vec2(floor(g.x),r+3.*s.x)),e=fract(g)-.5;float k=fract(h.x*7.13+h.y*3.7),b=smoothstep(1.-D,1.4-D,.5+.5*sin(t*(1.1+1.7*h.y)+6.2832*h.x));e+=(vec2(h.y,k)-.5)*vec2(.44-.42*k,.4);e*=e;return b*(.3+.7*k*k)*smoothstep(1.,.05,e.x*(8.-5.4*k)+e.y*(7.+6.*h.y)+.4-.4*b);}
float moonWay(vec2 xz,vec3 v,float l,vec2 w){vec3 h=v+uSf[11];vec2 m=uSf[15].xy,q=h.xz/h.y+w*${f(M.lean)};float o=q.x*m.y-q.y*m.x,a=dot(q,m),n=max(a+.02,0.),E=exp(-o*o*${f(M.aside)}-n*n*${f(M.near)}),far=clamp(.43-3.6*a,0.,1.),s=E*E*(.12+.88*far)*${f(M.veil)};
if(E>.02){float t=abs(uWaterTime-1750.);vec2 p=vec2(xz.x*m.y-xz.y*m.x,dot(xz,m))+t*vec2(.22,-.35),e=log2(max(${v2(M.cell)},l*(1.-.3*far)*${v2(M.eye)}/vec2(1.,max(v.y,.004)))),i=exp2(floor(e)),k=fract(e),A=clamp(2.25-3.*k,0.,1.),B=clamp(3.*k-.75,0.,1.);
float D=E*(.48+.62*far)*pow((A.x+B.x)*(A.y+B.y),-.62),g=0.;
for(int j=0;j<4;j++){vec2 b=vec2(j&1,j>>1),c=mix(A,B,b);if(c.x*c.y>0.)g=max(g,c.x*c.y*moonBit(p,i*(1.+b),t,D));}s+=(1.-s)*${f(M.light)}*g;}
return s*clamp(l*.3-.8,0.,1.)*min(uSf[12].z*.05-.45,1.);}
`;
/** The sea's own line, inside its uSunGlitter gate (sfV, sfL = to the eye, sfW = the lean of its waves, c = its colour so far, sp = how much light: it closes the see-through water too), and the strip's along the beach. */
export const MOON_SEA=`if(uSf[12].z>${f(M.from)}){sp=moonWay(vWaterXZ,sfV,sfL,sfW);c=mix(c,uSf[6],sp);}else `;
export const MOON_STRIP=`if(uSf[12].z>${f(M.from)}&&uSunGlitter>0.){vec3 v=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);float l=length(v),mk=moonWay(vWaterXZ,v/l,l,vec2(0.))*max(cover*(1.-.7*foam),.6*film);diffuseColor.rgb=mix(diffuseColor.rgb,uSf[6],mk);diffuseColor.a=max(diffuseColor.a,mk*own);}`;
