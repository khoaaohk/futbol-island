/**
 * The moon's way on the water (Dec 26 2026; owner: "take a look at the moon reflection off the water": it was solid white patches with hard edges by the player that ended far below the horizon). One small piece of
 * shader text, read by every sheet of the island's sea (the ocean, the swell's sheet, the strip along the beach): the light hangs on the place and the eye alone, so it runs on where one sheet ends and the next begins.
 *  - Where: a flat mirror throws the moon to the eye at one place; every ripple leans, so the light spreads round it. q = the slope a ripple needs to throw it here, less the lean of the wave under it (`w`): the way bends
 *    and breaks with the sea's own waves. Aside it fades softly, towards the eye it thins out, away from it it runs to the horizon and goes into the haze with the sea.
 *  - What: first of all one soft light, a veil of silver, strongest in the middle and far out; on it the glints, short broken strokes, flat along the crest of the ripples, no two alike: a few bright, most faint. A row of the
 *    sea is cut into cells; each cell has its own number, and a stroke is what lies between two numbers, so neighbours melt into each other and every end is soft. They drift and swell in and out in a second or more (no flicker),
 *    half on their own and half with their group: a slow swell runs through the rows towards the eye, whole groups light up and go, and at the sides only the tops of the groups are left: they fray. The rows bend, are not
 *    equally high, and a stroke lies anywhere in its row (never over the row's edge). Near the eye the cells are large and the strokes stand apart; further out they are finer and closer, but never thinner than two points of a phone's screen: cells twice as large take over with the distance,
 *    softly (one to four of them are looked at). A cell's number is made of whole parts of 1024: they add up exactly, so both neighbours get the same one, also where a phone's compiler takes the sum apart.
 *  - Cost: only at night (one test of a number that is the same for the whole picture), and only inside the way (a third of a phone's picture when one looks at the moon; about two of the four looks on average); no picture is read. Hot, slow, saving or with motion off (uSunGlitter 0) there is none, as there was none before.
 * The clock runs to and fro (it starts again every 3500 s: no jump). Lazy: seaSurfText.ts is the only reader.
 */
export const MOON_WAY={/** over this narrowness (seaTone.ts uSf[12].z: day 1, sunset 0, night 40) the light on the water is the moon's */from:9,/** how fast it fades aside, and towards the eye */aside:23,near:18,/** how far the sea's own waves bend it */lean:1,
 /** the silver that lies on the water: broad, and in the middle */veil:[.1,.33],/** a glint at the sides, and what the middle adds */light:[.64,.2],/** how many there are, and how many more far out */many:[.76,.8],/** this share of a glint's swell is its group's */group:.6,
 /** smallest cell, m: across, along the way; the same as a share of the eye's height (what lies near is large and stands apart); and at least so many points of the screen, so many thousandths of the distance (far out they are fine and close) */cell:[.13,.09],high:[.055,.05],points:[10,6],eye:[.007,.0042]}as const;
const f=(v:number)=>{const s=String(Math.round(v*1e4)/1e4);return s.includes('.')?s.replace(/^0/,''):s+'.';},v2=(a:readonly number[])=>`vec2(${a.map(f).join(',')})`,M=MOON_WAY;
/** xz = the place, v = from there to the eye, l = how far that is (m), u = how wide a point of the screen is there (m), w = the lean of the water. Needs uSf, uWaterTime. */
export const MOON_GLSL=/* glsl */`
float moonBit(vec2 p,vec2 s,vec2 t,float D){vec2 g=p/s;float a=g.x*.5,y=sin(a+g.y*.6+s.x);g.y+=.5*y;float r=floor(g.y),q=sin(r*1.7+s.y);a=sin(t.x+r*.6+a+1.3*y);g.x+=9.*q;float i=floor(g.x),f=g.x-i;f*=f*(3.-2.*f);
vec2 x=fract(vec2(i,i+1.)*.0732421875+r*.1083984375);x*=x+33.33;x*=x+x;vec4 h=fract(vec4(x,x*1.618));vec2 b=clamp(${f(2.5*(.5-M.group/2))}*sin(h.xy*t.y+t.x)+${f(2.5*M.group/2)}*a+2.5*D-1.25,0.,1.);b*=b*(3.-2.*b)*(.1+.9*h.zw*h.zw*h.zw);
float v=mix(b.x,b.y,f)*(.8+.2*q),w=.14+.25*v,e=(fract(g.y)-.5+(mix(h.x,h.y,f)-.5)*(.8-1.6*w))/w;e=max(1.-e*e,0.);return v*e*e;}
float moonWay(vec2 xz,vec3 v,float l,float u,vec2 w){vec3 h=v+uSf[11];vec2 m=uSf[15].xy,q=h.xz/h.y+w*${f(M.lean)};float o=q.x*m.y-q.y*m.x,a=dot(q,m),n=max(a+.02,0.),E=1.25*exp(-o*o*${f(M.aside)}-n*n*${f(M.near)})-.25,s=0.;
if(E>0.){float far=clamp(.43-3.6*a,0.,1.),C=E*E,t=abs(uWaterTime-1750.);vec2 p=vec2(xz.x*m.y-xz.y*m.x,dot(xz,m))+t*vec2(.14,-.22),e=log2(max(max(${v2(M.cell)},l*min(v.y,.4)*${v2(M.high)}),(1.-.3*far)*max(u*${v2(M.points)},l*${v2(M.eye)})/vec2(1.,max(v.y,.004)))),i=exp2(floor(e)),k=fract(e),A=clamp(4.-6.*k,0.,1.),B=clamp(6.*k-2.,0.,1.);
s=C*(${f(M.veil[0])}+${f(M.veil[1])}*C)*(.1+.9*far*far);float D=E*(${f(M.many[0])}+${f(M.many[1])}*far)*pow((A.x+B.x)*(A.y+B.y),-.62),g=0.;
for(int j=0;j<4;j++){vec2 b=vec2(j&1,j>>1),c=mix(A,B,b);if(c.x*c.y>0.)g=max(g,c.x*c.y*moonBit(p,i*(1.+b),vec2(1.1*t,6.2832+1.7*t),D));}s+=(1.-s)*(${f(M.light[0])}+${f(M.light[1])}*C)*g;}
return s*clamp(l*.3-.8,0.,1.)*min(uSf[12].z*.05-.45,1.);}
`;
/** The sea's own line, inside its uSunGlitter gate (sfV, sfL = to the eye, sfW = the lean of its waves, c = its colour so far, sp = how much light: it closes the see-through water too), and the strip's along the beach (moonU: read before anything can leave the program early). How wide a point is comes from the way one looks, not from the step over the water: that one jumps from triangle to triangle where the sheet is bent. */
export const MOON_SEA=`if(uSf[12].z>${f(M.from)}){sp=moonWay(vWaterXZ,sfV,sfL,sfL*length(dFdx(sfV)),sfW);c=mix(c,uSf[6],sp);}else `;
export const MOON_STRIP=`if(uSf[12].z>${f(M.from)}&&uSunGlitter>0.){vec3 v=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);float l=length(v),mk=moonWay(vWaterXZ,v/l,l,moonU,vec2(0.))*max(cover*(1.-.7*foam),.6*film);diffuseColor.rgb=mix(diffuseColor.rgb,uSf[6],mk);diffuseColor.a=max(diffuseColor.a,mk*own);}`;
export const MOON_POINT=`float moonU=0.;if(uSf[12].z>${f(M.from)}){vec3 v=cameraPosition-vec3(vWaterXZ.x,-.43,vWaterXZ.y);moonU=length(v)*length(dFdx(normalize(v)));}`;
