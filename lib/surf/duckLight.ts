/**
 * The light under water in the surf (duck dive, the second after a fall, the slow-motion shot): one text of GLSL that every material down there shares, so
 * sand, corals, fish, board and surfer stand in the same light. It takes the place of lib/under's WATER_GLSL (same names, same uniforms, `tinted`).
 *
 * What it does: the sun comes from above (bent at the surface) as a warm key, the water fills from all sides in its own turquoise, the pale sand throws warm
 * light back up, a fine net of light runs over whatever looks up. On the way to the eye the water swallows red first, then green, and what is left is a clear
 * blue, brighter towards the sun and deep away from it. Shafts are not worked out per pixel: they are a few soft planes in one draw (duckWater.ts createClouds).
 */
import * as T from 'three';
import {WATER_GLSL} from '../under/water';
import {SURF_LIGHT} from './surfLight';

export type Mood={ahead:string;up:string;down:string;glow:string;/** Light on things, all of it. */light:string;/** The sun or the moon on things, its brightness, and in the shafts. */key:string;sun:number;ray:number;/** Foam from below: lit, in the shade. */foam:string;shade:string;/** Brightness of the sky in the window. */sky:number;/** Plankton that glows by itself. */bio:number};
const mix=(a:number,b:number,k:number)=>'#'+new T.Color(a).lerp(new T.Color(b),k).getHexString(),hex=(a:number)=>'#'+new T.Color(a).getHexString(),{day,sunset,night}=SURF_LIGHT;
/** All out of the surf's own table of the times of day (surfLight.ts), so the dive has the evening you came from. */
export const MOOD:Record<string,Mood>={
 day:{ahead:mix(day.body,day.deep,.12),up:mix(day.shallow,day.leaf,.45),down:mix(day.deep,day.body,.25),glow:mix(day.glow,day.leaf,.35),light:'#ffffff',key:hex(day.sunCol),sun:1.55,ray:.55,foam:'#f4feff',shade:'#6fc3dc',sky:1.25,bio:0},
 sunset:{ahead:mix(sunset.gem,day.deep,.70),up:mix(sunset.shallow,sunset.leaf,.4),down:mix(sunset.deep,day.deep,.55),glow:mix(sunset.sunCol,sunset.gold,.4),light:'#ffffff',key:mix(sunset.glow,sunset.rose,.25),sun:1.30,ray:.90,foam:'#ffeedd',shade:'#7f8fc4',sky:1.45,bio:0},
 night:{ahead:mix(night.body,night.deep,.55),up:mix(night.shallow,night.leaf,.4),down:mix(night.deep,night.zenith,.35),glow:mix(night.glow,night.gold,.4),light:'#8fa6d8',key:hex(night.sunCol),sun:1.15,ray:.45,foam:'#c5dcf6',shade:'#3a5f9c',sky:1.6,bio:1},
};
/** Inside the wall, in the slow-motion shot (rideShot.ts): turquoise, light above, deep blue green below. */
export const SHOT_MOOD:Record<string,Mood>={
 day:{ahead:'#17a9bd',up:'#a8f6ea',down:'#075471',glow:'#fff3c8',light:'#ffffff',key:hex(day.sunCol),sun:1.25,ray:.7,foam:'#f6fffb',shade:'#7ecfd8',sky:1,bio:0},
 sunset:{ahead:'#12849c',up:'#6fe0cf',down:'#0a3560',glow:'#ffb98a',light:'#ffffff',key:mix(sunset.foam,sunset.rose,.20),sun:1.12,ray:.7,foam:'#fff4e8',shade:'#6cb6c0',sky:1,bio:0},
 night:{ahead:'#11557c',up:'#62aecb',down:'#07224a',glow:'#a8c4f4',light:'#a4bce8',key:hex(night.sunCol),sun:1.15,ray:.6,foam:'#cfe6f8',shade:'#41719f',sky:1,bio:1},
};

export const DEEP_GLSL=/* glsl */`
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uDiver,uLightC,uKey;uniform float uTime,uRay,uSight,uThru,uFloor;uniform vec2 uSlant,uSides;uniform sampler2D uTex;
/** The water itself in one direction: light above, deep below, bright round the sun, dark away from it. */
vec3 waterTint(vec3 d){
 vec3 c=mix(uAhead,uUp,smoothstep(.02-.14*uThru,.95-.33*uThru,d.y));c=mix(c,uDown,smoothstep(.05*uThru,-.8+.15*uThru,d.y));
 float s=dot(d,uSunDir),side=.5+.5*s,g=max(s,0.);g*=g;return c*(uSides.x+uSides.y*side*side)+mix(uUp,uGlow,g)*(g*.09+g*g*g*g*.42);}
vec3 inWater(vec3 col,vec3 p){
 vec3 v=p-uCam;float w=length(v);vec3 d=v/w;
 vec3 keep=exp(-max(0.,w-2.)*vec3(.150,.068,.050)-uThru*w*vec3(.030,.014,.010))*(1.-smoothstep(uSight*.66,uSight*.97,w));
 return col*keep+waterTint(d)*(1.-keep);}
/** The net of light: two nets that slide over each other, so its cells open and close. Fine and sharp near the surface, wide and faint below. */
float lightNet(vec3 p){
 vec2 q=p.xz-uSlant*p.y,wob=vec2(sin(q.y*.9+uTime*.9),cos(q.x*.8-uTime*.8))*.10;
 float a=texture2D(uTex,(q+wob)*.158+uTime*vec2(.0105,.0065)).r,c=texture2D(uTex,(q.yx-wob)*.127+vec2(.37,.11)-uTime*vec2(.0075,.0095)).r,m=min(a,c);
 return (m*1.9+(a+c)*.30+a*c*1.6)*exp(p.y*.085);}
/** Things close to the glass stay a little dark: they frame the picture. */
float near(vec3 p){return mix(.50,1.,smoothstep(1.2,4.6,distance(p,uCam)));}
/** The waves let the sun through in some places and not in others: wide fields of light and shade that wander. */
float field(vec3 p){vec2 q=p.xz-uSlant*p.y;return .30+.80*smoothstep(-.45,.50,sin(q.x*.71+.8*sin(q.y*.47)+uTime*.16)*cos(q.y*.63-uTime*.11)+.12);}
/** Key, fill, bounce, net. */
vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.40,.95,nl),up=n.y*.5+.5;vec3 sun=uKey*exp(p.y*vec3(.048,.026,.024))*field(p);
 vec3 l=mix(uDown*.55+uAhead*.25+.02,uUp*.24+uAhead*.46+.13,up*sqrt(up))*ao;// the water all round
 l+=sun*b*(.62+1.55*lightNet(p)*smoothstep(-.25,.35,nl))*mix(ao,1.,.35);
 l+=uKey*vec3(.52,.40,.24)*(max(0.,.35-n.y)*exp(-max(0.,p.y-uFloor)*.30))*(.35+.65*ao);// the sand throws it back
 vec3 c=alb*l*uLightC;return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.16));}
`;
/** lib/under's own light out, this one in. */
export const tinted=(fs:string)=>{for(const n of [0,2,3])fs=fs.replace(WATER_GLSL(n),()=>DEEP_GLSL);return fs;};

type Set=Record<string,{value:unknown}>;
/** The names of this file inside a shader of three.js, where others may use the same ones. */
const own=(s:string)=>s.replace(/\bu([A-Z]\w*)/g,'dk$1');
/**
 * The surfer and the board in that light. Their own materials belong to the ride and stay as they are: each gets a twin for down here (same pictures, same
 * colours, same patches), put on when they go under and taken off again. Nothing of the ride is compiled anew.
 */
export function createDeepSkin(root:T.Object3D,U:Set){
 const on=own(DEEP_GLSL),names=[...new Set(DEEP_GLSL.match(/\bu[A-Z]\w*/g)!)],pairs:{mesh:T.Mesh;dry:T.MeshStandardMaterial;wet:T.MeshStandardMaterial}[]=[],twins=new Map<T.Material,T.MeshStandardMaterial>();
 const veils:T.Mesh[]=[];/* the legs as seen from above the water (rideUnder): clear in here, yet they would hide the light behind them */
 root.traverse(o=>{const mesh=o as T.Mesh,dry=mesh.material as T.MeshStandardMaterial;if(mesh.isMesh&&/-wet$/.test(mesh.name)){veils.push(mesh);return;}if(!mesh.isMesh||Array.isArray(dry)||!dry.isMeshStandardMaterial)return;let wet=twins.get(dry);
  if(!wet){const w=wet=new T.MeshStandardMaterial().copy(dry);w.color=dry.color;w.emissive=dry.emissive;w.fog=false;w.onBeforeCompile=(s,r)=>{dry.onBeforeCompile.call(dry,s,r);for(const n of names)s.uniforms[own(n)]=U[n];
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+on).replace('#include <lights_fragment_begin>','').replace('#include <lights_fragment_maps>','').replace('#include <lights_fragment_end>','')/* the lamps of the ride do not shine down here */.replace('#include <opaque_fragment>',`{mat3 dkV=mat3(viewMatrix);vec3 dkN=normalize(normal*dkV),dkP=cameraPosition-vViewPosition*dkV,dkE=normalize(cameraPosition-dkP);
 float dkR=1.-max(dot(dkN,dkE),0.);dkR*=dkR*dkR;vec3 dkC=lightUp(diffuseColor.rgb,dkN,dkP,.80);float dkL=dot(dkN,dkSunDir);vec2 dkQ=dkP.xz-dkSlant*dkP.y;
 dkC+=diffuseColor.rgb*(.05+dkKey*(.08+smoothstep(.05,.95,dkL)*(.35+1.3*texture2D(dkTex,dkQ*.36+dkTime*vec2(.021,-.016)).r)))*dkLightC;// you stay readable from every side; a finer net than on the reef
 dkC+=(dkUp*(.20+.45*max(dkN.y,0.))+dkKey*.55*smoothstep(-.1,.8,dot(dkN,dkSunDir)))*dkR*.60*mix(diffuseColor.rgb,vec3(1.),.30)*dkLightC;// a thin rim: the bright water behind
 vec3 dkH=normalize(dkE+dkSunDir);dkC+=dkKey*pow(max(dot(dkN,dkH),0.),38.)*.05*dkLightC;
 outgoingLight=inWater(dkC,dkP);outgoingLight=outgoingLight*(1.+outgoingLight*.12)/(1.+outgoingLight*.30);}
#include <opaque_fragment>`);};
   w.customProgramCacheKey=()=>'deep '+dry.customProgramCacheKey();twins.set(dry,w);}
  pairs.push({mesh,dry,wet});});
 return{/** Their pictures may have changed since. */sync(){for(const {dry,wet} of pairs){wet.opacity=dry.opacity;if(wet.map!==dry.map){wet.map=dry.map;wet.needsUpdate=true;}}},
  put(){this.sync();for(const m of veils)m.layers.mask=0;for(const p of pairs)if(p.mesh.material===p.dry)p.mesh.material=p.wet;},off(){for(const m of veils)m.layers.mask=1;for(const p of pairs)if(p.mesh.material===p.wet)p.mesh.material=p.dry;},
  dispose(){this.off();for(const w of twins.values())w.dispose();}};
}
