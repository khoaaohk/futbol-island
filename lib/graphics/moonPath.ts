/**
 * The moon's way on the water (Dec 26 2026; owner: "take a look at the moon reflection off the water": it was solid white patches with hard edges by the player that ended far below the horizon). One small piece of
 * shader text, read by every sheet of the island's sea (the ocean, the swell's sheet, the strip along the beach): the light hangs on the place and the eye alone, so it runs on where one sheet ends and the next begins.
 *  - Where: a flat mirror throws the moon to the eye at one place; every ripple leans, so the light spreads round it. q = the slope a ripple needs to throw it here, less the lean of the wave under it (`w`): the way bends
 *    and breaks with the sea's own waves. Aside it fades softly, towards the eye it thins out, away from it it runs to the horizon and goes into the haze with the sea.
 *  - What: a thin veil of silver, brighter in the middle, and on it small lights. A light lives in a cell of the sea (they drift, swell in and out in a second or more: no flicker), half on its own and half with its group: a slow
 *    swell runs through the rows towards the eye, so whole groups light up and go, and at the sides only the tops of the groups are left: they fray. Near the eye the cells are large and the lights stand apart; further out they
 *    are finer and closer, but never thinner than two points of a phone's screen: cells twice as large take over with the distance, softly (one to four of them are looked at).
 *  - Cost: only at night (one test of a number that is the same for the whole picture), and only inside the way (a third of a phone's picture when one looks at the moon; about two of the four looks on average); no picture is read. Hot, slow, saving or with motion off (uSunGlitter 0) there is none, as there was none before.
 * The clock runs to and fro (it starts again every 3500 s: no jump). Lazy: seaSurfText.ts is the only reader.
 */
export const MOON_WAY={/** over this narrowness (seaTone.ts uSf[12].z: day 1, sunset 0, night 40) the light on the water is the moon's */from:9,/** how fast it fades aside, and towards the eye */aside:23,near:18,/** how far the sea's own waves bend it */lean:1.3,
 /** the silver that lies on the water: broad, and in the middle */veil:[.08,.24],/** a light at the sides, and what the middle adds */light:[.59,.3],/** how many there are, and how many more far out */many:[.56,1],/** this share of a light's swell is its group's */group:.6,
 /** smallest cell, m: across, along the way; the same as a share of the eye's height (what lies near is large and stands apart); and at least so many points of the screen, so many thousandths of the distance (far out they are fine and close) */cell:[.16,.09],high:[.085,.055],points:[17,5.2],eye:[.012,.0036]}as const;
const f=(v:number)=>{const s=String(Math.round(v*1e4)/1e4);return s.includes('.')?s.replace(/^0/,''):s+'.';},v2=(a:readonly number[])=>`vec2(${a.map(f).join(',')})`,M=MOON_WAY;
/** xz = the place, v = from there to the eye, l = how far that is (m), u = how wide a point of the screen is there (m), w = the lean of the water. Needs uSf, uWaterTime. */
export const MOON_GLSL=/* glsl */`
vec2 moonHash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float moonBit(vec2 p,vec2 s,float t,float D){vec2 g=p/s;float y=sin(g.x*.42+s.x);g.y+=.8*y;float r=floor(g.y),u=t*1.1+r*.6+g.x*.3+1.3*y;g.x+=9.*sin(r*1.7+s.y);vec2 h=moonHash(vec2(floor(g.x),r+3.*s.x)),e=fract(g)-.5;float k=fract(h.x*7.13+h.y*3.7),b=smoothstep(1.-D,1.4-D,.5+${f(.5-M.group/2)}*sin(t*(1.1+1.7*h.y)+6.2832*h.x)+${f(M.group/2)}*sin(u+2.*h.x));e+=(vec2(h.y,k)-.5)*vec2(.32-.3*k,.33);e*=e;return b*(.14+.86*k*k)*smoothstep(1.,.05,e.x*(9.-4.8*k)+e.y*(9.+6.*h.y)+.7-.7*b);}
float moonWay(vec2 xz,vec3 v,float l,float u,vec2 w){vec3 h=v+uSf[11];vec2 m=uSf[15].xy,q=h.xz/h.y+w*${f(M.lean)};float o=q.x*m.y-q.y*m.x,a=dot(q,m),n=max(a+.02,0.),E=1.25*exp(-o*o*${f(M.aside)}-n*n*${f(M.near)})-.25,s=0.;
if(E>0.){float far=clamp(.43-3.6*a,0.,1.),C=E*E,t=abs(uWaterTime-1750.);vec2 p=vec2(xz.x*m.y-xz.y*m.x,dot(xz,m))+t*vec2(.14,-.22),e=log2(max(max(${v2(M.cell)},l*min(v.y,.4)*${v2(M.high)}),(1.-.3*far)*max(u*${v2(M.points)},l*${v2(M.eye)})/vec2(1.,max(v.y,.004)))),i=exp2(floor(e)),k=fract(e),A=clamp(4.-6.*k,0.,1.),B=clamp(6.*k-2.,0.,1.);
s=C*(${f(M.veil[0])}+${f(M.veil[1])}*C*C)*(.05+.95*far*far);float D=E*(${f(M.many[0])}+${f(M.many[1])}*far)*pow((A.x+B.x)*(A.y+B.y),-.62),g=0.;
for(int j=0;j<4;j++){vec2 b=vec2(j&1,j>>1),c=mix(A,B,b);if(c.x*c.y>0.)g=max(g,c.x*c.y*moonBit(p,i*(1.+b),t,D));}s+=(1.-s)*(${f(M.light[0])}+${f(M.light[1])}*C)*g;}
return s*clamp(l*.3-.8,0.,1.)*min(uSf[12].z*.05-.45,1.);}
`;
/** The sea's own line, inside its uSunGlitter gate (sfV, sfL = to the eye, sfW = the lean of its waves, c = its colour so far, sp = how much light: it closes the see-through water too), and the strip's along the beach (moonU: read before anything can leave the program early). How wide a point is comes from the way one looks, not from the step over the water: that one jumps from triangle to triangle where the sheet is bent. */
export const MOON_SEA=`if(uSf[12].z>${f(M.from)}){sp=moonWay(vWaterXZ,sfV,sfL,sfL*length(dFdx(sfV)),sfW);c=mix(c,uSf[6],sp);}else `;
export const MOON_STRIP=`if(uSf[12].z>${f(M.from)}&&uSunGlitter>0.){vec3 v=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);float l=length(v),mk=moonWay(vWaterXZ,v/l,l,moonU,vec2(0.))*max(cover*(1.-.7*foam),.6*film);diffuseColor.rgb=mix(diffuseColor.rgb,uSf[6],mk);diffuseColor.a=max(diffuseColor.a,mk*own);}`;
export const MOON_POINT=`float moonU=0.;if(uSf[12].z>${f(M.from)}){vec3 v=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);moonU=length(v)*length(dFdx(normalize(v)));}`;
