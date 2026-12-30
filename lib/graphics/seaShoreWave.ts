/**
 * SHORE-1 (Dec 29 2026; owner: "Can we improve the water too?", "the way the waves move?"): how a wave behaves at the beach by day. Lazy (seaSurfText.ts reads it). Places, sizes and clock stay the shore's own
 * (islandSea.ts uSeaA, the shore field's delay), so the sheet out there (seaCrest.ts), the sea's froth and the strip on the sand are one and the same wave. Nothing is stored, simulated or worked out on the processor.
 *  - Beat of a wave of about 5.4 s (its size makes it a little longer or shorter): .44 of it running up (fast, then slower), a short rest until .50, drained by .86. A tongue drains later in its middle than at its sides.
 *  - Froth is LAID: every wave has its own piece of the picture (`a.w`) that stays where the front left it. Then only the backwash moves it: it is dragged down the sand, less at the rim than below it, so it stretches,
 *    while its life falls and the net opens. Where the next front comes the picture changes to that wave's: under its closed froth, so nothing jumps and nothing slides up and down with the edge.
 *  - Two waves are known at each corner, the newest even and the newest odd one (`a.z`): a place changes its wave only when that slot is long dry, so corners side by side never disagree about what shows.
 *  - uSf[25].x: 0 = the sea of Dec 25 2026 word for word (sunset and night: the owner's locked picture), 1 = this. On the way over (three seconds) the wash comes to rest, changes and rises again.
 */
import {ROLL,WAVES} from './islandSea';
import {LACE_M} from './seaCrest';
import {BREAKS,PEAK_SEED} from './seaPeaks';
const f=(v:number)=>{const s=String(v);return s.includes('.')?s.replace(/^0/,''):s+'.';};
/** seconds: up, rest, down (the shares .44 / .50 / .86 of 5.4 s) */
export const BEAT=[2.38,.32,1.94] as const;
/** the strip's corners: in front of islandSea.ts seaVertex, which becomes seaOld */
export const WAVE_VERT=/* glsl */`
uniform vec3 uSf[26];varying vec4 vWa,vWb;
void seaVertex(vec2 xz,vec4 sh,float reachB,float beach){
float h=abs(2.*uSf[25].x-1.);vWa=vWb=vec4(9.,0.,0.,0.);
if(uSf[25].x<.5){seaOld(xz,sh,reachB*h,beach);vSw.y*=h;vSw2.w*=h;return;}
float lag=seaLag(xz,sh.gb),e=.06+.05*sin(uWaterTime*.9+sh.b*9.),wet=-.25,wk=0.,ua=99.,ub=99.,climb=0.;
if(uWaterDetail>.5)for(int i=0;i<${WAVES};i++){vec4 a=uSeaA[i],b=uSeaB[i];float u=a.x-lag;if(a.y<=0.||u<-2.)continue;
float lob=.5+.5*sin(xz.x*.83+1.4*sin(xz.y*.61+a.w)+a.w*3.)*sin(xz.y*.77+1.2*sin(xz.x*.57-a.w)+a.w*5.),R=h*min(1.35*reachB*a.y*(.5+.3*sin(sh.g*8.+sh.b*3.+a.w)+.8*lob),2.2-max(vBand.w-vis,0.)),
s=.78+.075*b.z,up=clamp(u/(${f(BEAT[0])}*s),0.,1.),v=u-s*(${f(BEAT[0])}+${f(BEAT[1])}*(.4+1.2*lob)),dn=${f(BEAT[2])}*s*(.8+.36*lob),q=clamp(v/dn,0.,1.),E=q*q*(3.-2.*q),run=sin(1.5708*up);
vec4 w=vec4(.06-(u<0.?u*${f(ROLL)}:R*run*(1.-E)),h*(.6+.4*min(a.y,1.))*smoothstep(-1.95,-1.2,u)*(1.-.5*smoothstep(-.2*dn,dn,v))*(1.-smoothstep(.7*dn,dn+2.4,v)),R*(.5*E-.12*run),a.w);
if(a.z<.5){if(u<ua){ua=u;vWa=w;}}else if(u<ub){ub=u;vWb=w;}
if(u>0.){e=min(e,w.x);climb=max(climb,(1.-up)*step(u,ua)*step(u,ub));float dry=smoothstep(dn*.4,b.x*.87+b.y+b.z+6.-u+v,v);wet=min(wet,mix(.06-R*run,-.2,dry*dry));wk=max(wk,1.-dry);}}
vSw=vec4(e,step(ua,ub),climb,min(wet,e));
vSw2=vec4(max(wk,.35),smoothstep(.25,.75,.5+.5*sin(xz.x*.61+2.1*sh.b+1.7*sin(xz.y*.47-uWaterTime*.05))*sin(xz.y*.53+4.*sh.g+uWaterTime*.07)),0.,0.);
vec2 g=vec2(isleSample(xz+vec2(1.5,0.)).r-isleSample(xz-vec2(1.5,0.)).r,isleSample(xz+vec2(0.,1.5)).r-isleSample(xz-vec2(0.,1.5)).r);
vec3 ev=cameraPosition-vec3(xz.x,-.43,xz.y);float lo=1.-ev.y/length(ev);vRide=vec3(g/max(length(g),.6),(.025+.72*lo*lo*lo*lo)*smoothstep(170.,50.,length(ev)));}
`;
/** the strip's pixels: where the froth is read (in place of the riding picture), and whose wave a place belongs to: x = its front, y = the life of its froth, z = how far that was dragged, w = the wave's own number */
const WHOSE=(x:string)=>`mix(vWb,vWa,mix(step(${x},vWb.x),step(vWa.x,${x}),step(.5,vSw.y)))`;/* one or the other, never between: half of two fronts is a front that is nowhere (a dotted line ran along the sand) */
export const WAVE_READ=/* glsl */`vec2 q=(vWaterXZ+vRide.xy)*${(1/LACE_M).toFixed(5)},gx=dFdx(q),gy=dFdy(q);
if(uSf[25].x>.5){gx=dFdx(vWaterXZ)*${(1/LACE_M).toFixed(5)};gy=dFdy(vWaterXZ)*${(1/LACE_M).toFixed(5)};/* a hand's width in front of the front: its torn edge is its own picture's; with the change on the line itself the edge was cut straight there */F=${WHOSE('(vBand.w+.23)')};float w=max(vBand.w-F.x,0.);q=(vWaterXZ-vRide.xy*(F.z*w/(w+1.6)))*${(1/LACE_M).toFixed(5)}+F.w*vec2(.53,-.71);}`;
/** the life of the froth at a place by day: closed at the front, behind it a lace that opens with the distance and with the wave's age; a few threads stay at the water's edge between two waves */
export const WAVE_LIFE=/* glsl */`F=${WHOSE('u')};float wf=max(u-F.x,0.);life=max(F.y*max(1.-smoothstep(.04,.18+.6*F.y*lump,wf),(.90-.13*wf)*(.72+.28*wide)),.46*(1.-smoothstep(.0,.9,wd))*(.6+.5*wide));`;
/** the sea's own froth by day (seaSurfText.ts SURF_CREST; x, y, k, z, m, sz as there): laid by the front where that wave had broken, then it stays: closed, holes, a net, threads, gone in about four seconds */
export const WAVE_LAID=/* glsl */`float pk=wavePeak(vWaterXZ,dot(uSeaS,step(z,vec4(age)))*${PEAK_SEED}.),b=smoothstep(${BREAKS}+1.2,${BREAKS}-.8,d+1.6*(lc.g-.5));
life=b*max(.92*exp(-.30*age)*smoothstep(-.05,.12,age),.0);`;
