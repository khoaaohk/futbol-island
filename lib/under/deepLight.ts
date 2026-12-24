/**
 * The light under water, one text for all who are down there (the surf's duck dive, lib/surf/duckLight.ts, and the big sea, water.ts): a warm key from above,
 * the turquoise all round, the pale sand throwing light back up, a fine net of light, wide fields of light and shade; and the twin skin for players and boards.
 * No imports but three.js: both sides read it.
 */
import * as T from 'three';
/** The water itself in one direction: light above, deep below, bright round the sun, dark away from it. `ahead` = the colour straight ahead (GLSL). */
export const TINT_GLSL=(ahead='uAhead')=>`vec3 waterTint(vec3 d){
 vec3 c=mix(${ahead},uUp,smoothstep(.02-.14*uThru,.95-.33*uThru,d.y));c=mix(c,uDown,smoothstep(.05*uThru,-.8+.15*uThru,d.y));
 float s=dot(d,uSunDir),side=.5+.5*s,g=max(s,0.);g*=g;return c*(uSides.x+uSides.y*side*side)+mix(uUp,uGlow,g)*(g*.09+g*g*g*g*.42);}`;
export const NET_GLSL=/* glsl */`/** The net of light: two nets that slide over each other, so its cells open and close. Fine and sharp near the surface, wide and faint below. */
float lightNet(vec3 p){
 vec2 q=p.xz-uSlant*p.y,wob=vec2(sin(q.y*.9+uTime*.9),cos(q.x*.8-uTime*.8))*.10;
 float a=texture2D(uTex,(q+wob)*.158+uTime*vec2(.0105,.0065)).r,c=texture2D(uTex,(q.yx-wob)*.127+vec2(.37,.11)-uTime*vec2(.0075,.0095)).r,m=min(a,c);
 return (m*1.9+(a+c)*.30+a*c*1.6)*exp(p.y*.085);}
/** Things close to the glass stay a little dark: they frame the picture. */
float near(vec3 p){return mix(.50,1.,smoothstep(1.2,4.6,distance(p,uCam)));}
/** The waves let the sun through in some places and not in others: wide fields of light and shade that wander. */
float field(vec3 p){vec2 q=p.xz-uSlant*p.y;return .30+.80*smoothstep(-.45,.50,sin(q.x*.71+.8*sin(q.y*.47)+uTime*.16)*cos(q.y*.63-uTime*.11)+.12);}`;
export const DEEP_GLSL=/* glsl */`
uniform vec3 uCam,uSunDir,uAhead,uUp,uDown,uGlow,uDiver,uLightC,uKey;uniform float uTime,uRay,uSight,uThru,uFloor;uniform vec2 uSlant,uSides;uniform sampler2D uTex;
${TINT_GLSL()}
vec3 inWater(vec3 col,vec3 p){
 vec3 v=p-uCam;float w=length(v);vec3 d=v/w;
 vec3 keep=exp(-max(0.,w-2.)*vec3(.150,.068,.050)-uThru*w*vec3(.030,.014,.010))*(1.-smoothstep(uSight*.66,uSight*.97,w));
 return col*keep+waterTint(d)*(1.-keep);}
${NET_GLSL}
/** Key, fill, bounce, net. */
vec3 lightUp(vec3 alb,vec3 n,vec3 p,float ao){
 float nl=dot(n,uSunDir),b=smoothstep(-.40,.95,nl),up=n.y*.5+.5;vec3 sun=uKey*exp(p.y*vec3(.048,.026,.024))*field(p);
 vec3 l=mix(uDown*.55+uAhead*.25+.02,uUp*.24+uAhead*.46+.13,up*sqrt(up))*ao;// the water all round
 l+=sun*b*(.62+1.55*lightNet(p)*smoothstep(-.25,.35,nl))*mix(ao,1.,.35);
 l+=uKey*vec3(.52,.40,.24)*(max(0.,.35-n.y)*exp(-max(0.,p.y-uFloor)*.30))*(.35+.65*ao);// the sand throws it back
 vec3 c=alb*l*uLightC;return max(vec3(0.),mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.16));}
`;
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
 root.traverse(o=>{const mesh=o as T.Mesh,dry=mesh.material as T.MeshStandardMaterial;if(mesh.isMesh&&/-wet$/.test(mesh.name)){veils.push(mesh);return;}const plain=!!(dry as unknown as T.MeshLambertMaterial|undefined)?.isMeshLambertMaterial&&!dry.transparent;/* fins, mask and pack of the diver */if(!mesh.isMesh||Array.isArray(dry)||!dry.isMeshStandardMaterial&&!plain)return;let wet=twins.get(dry);
  if(!wet){const w=wet=plain?new T.MeshStandardMaterial({vertexColors:dry.vertexColors,side:dry.side}):new T.MeshStandardMaterial().copy(dry);w.color=dry.color;w.emissive=dry.emissive;w.fog=false;w.onBeforeCompile=(s,r)=>{dry.onBeforeCompile.call(dry,s,r);for(const n of names)s.uniforms[own(n)]=U[n];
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
