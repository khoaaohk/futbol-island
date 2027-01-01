/**
 * The light of the bulbs strung over the streets (?shore=1, Dec 31 2026; owner: "alternate the strings to have flags and lights"). The glass is paint
 * (comicStreetBunting.ts); its glow is here: ONE instanced draw for the whole island, two triangles a bulb, additive, no real light and no texture. It is in
 * the glow spots' group (world.ts): on screen at Night, and at Sunset only with &sunsetlights=1 (owner, Dec 9: no lights at Sunset, for the heat). A bulb's quad faces the camera: a warm core as large as the glass and a
 * small soft halo; to 30 m it shrinks slower than the glass, so the row is still a row of lights from the far end of the street; beyond that FAR_GLSL. Where a line is hooked to a wall
 * a larger, faint quad lies on that wall. A quad moves by the cloth wind's own words with the ride of its bulb: glass and light sway as one thing. No blinking.
 * Everything comes from the caller: this chunk is loaded before the island's own modules and must not load them.
 */
import type * as THREE from 'three';
type Bulbs={bulbs:readonly {x:number;y:number;z:number;r:number;ride:number;tint?:string}[];hooks:readonly {x:number;y:number;z:number;wall:'x'|'z'}[]};
type Uniform={value:number};
/**
 * From afar (Dec 31 2026: from 100 m on the glows added up to solid white bars, brighter than the stadium's globe). Beyond 30 m the halo goes out (none at 150), the core stops growing but never gets
 * smaller than a pixel and a half across, its light falls with the distance, and bulbs whose neighbours come closer than a few pixels go out by turns, so what is left is a row of single small warm points.
 * `d` metres, `px` metres a pixel covers there, `core` the glass's radius, `rank` the bulb's place in its row: 0 the last to go out, 3 the first. Gives: core's radius (m), its strength, the halo's strength, its radius (m).
 * tests/string-lights.cjs reckons with these very words.
 */
export const FAR_GLSL=`vec4 bulbFar(float d,float px,float core,float halo,float rank){float grow=1.+min(d,30.)*.011,away=max(d/30.,1.);
 float least=5.*exp2(rank-3.),stay=rank<.5?1.:smoothstep(least*.7,least,.85/px);
 float wide=max(core*grow/mix(1.,grow,.45),px*.85);
 return vec4(wide,stay/pow(away,.45),(1.-smoothstep(40.,150.,d))/(grow*grow),halo*grow);}`;
/** Metres: the halo's radius, a wall's patch (half width). */
export const HALO=.52,WALL_GLOW=2.3;
export function stringLights(T:typeof THREE,quad:THREE.BufferGeometry,l:Bulbs,lift:(x:number,z:number)=>number,wind:{glsl:string;uniforms:Record<string,Uniform>;slot:(ride:number)=>readonly [number,number]},lit:{night:Uniform;dusk:Uniform}):THREE.InstancedMesh{
 const material=new T.ShaderMaterial({name:'string-lights',transparent:true,depthWrite:false,side:T.DoubleSide/* the flat quad is stood up in the shader */,blending:T.AdditiveBlending,toneMapped:false,uniforms:{...wind.uniforms,uNight:lit.night,uDusk:lit.dusk,uPx:{value:.0025}},
  /* the instance matrix carries, column by column: size, the core's share of it, along the wall x, z (a bulb: its rank) | colour, strength | cloth slot | place */
  vertexShader:`varying vec2 vP;varying vec3 vC;varying float vCore;varying float vFar;varying float vLit;uniform float uPx;\n${wind.glsl}\n${FAR_GLSL}
void main(){mat4 I=instanceMatrix;vec3 c=I[3].xyz;vec2 q=position.xz*2.;float size=I[0].x;vP=q;vCore=I[0].y;vec4 mv;
 if(vCore>0.){c+=clothWind(c,I[2].xy);mv=viewMatrix*vec4(c,1.);float d=length(mv.xyz);vec4 b=bulbFar(d,uPx*d/projectionMatrix[1][1],vCore*size,size,I[0].z);float R=b.z>0.?max(b.w,b.x*1.3):b.x*1.3;vCore=b.x/R;vLit=b.y;vFar=b.z;mv.xy+=q*(b.y>0.?R:0.);vC=I[1].rgb*smoothstep(.5,2.5,d);}
 else{vFar=vLit=1.;c.xz+=I[0].zw*q.x*size;c.y+=q.y*size;mv=viewMatrix*vec4(c,1.);vC=I[1].rgb*min(1.,pow(30./max(length(mv.xyz),30.),.8));}
 mv.xyz*=1.-min(.32/max(length(mv.xyz),1e-3),.5);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uNight;uniform float uDusk;varying vec2 vP;varying vec3 vC;varying float vCore;varying float vFar;varying float vLit;
void main(){float r2=dot(vP,vP);if(r2>=1.)discard;float f=1.-r2,on=max(uNight,uDusk);vec3 c;
 if(vCore>0.){float r=sqrt(r2);c=vC*(.15*vFar*f*f*f)+mix(vC,vec3(1.,.86,.56),.7)*(vLit*smoothstep(vCore*1.25,vCore*.55,r));}else c=vC*(f*f);
 gl_FragColor=vec4(c*on,1.);\n#include <colorspace_fragment>\n}`});
 const n=l.bulbs.length+l.hooks.length,m=new T.InstancedMesh(quad,material,n),A=m.instanceMatrix.array as Float32Array,warm=new T.Color('#ffc36b'),c=new T.Color(),box=new T.Box3(),v=new T.Vector3();let o=0;
 const put=(...e:number[])=>{for(let i=0;i<16;i++)A[o+i]=e[i];box.expandByPoint(v.set(e[12],e[13],e[14]));o+=16;};
 for(const [k,b] of l.bulbs.entries()){c.copy(warm);if(b.tint)c.lerp(new T.Color(b.tint),.6);const [sx,sy]=wind.slot(b.ride);put(HALO,b.r/HALO,k%2?3:k%4?2:k%8?1:0,0,c.r,c.g,c.b,0,sx,sy,0,0,b.x,b.y+lift(b.x,b.z),b.z,1);}
 for(const h of l.hooks){const x=h.wall==='x'?1:0;put(WALL_GLOW,0,x,1-x,warm.r*.1,warm.g*.1,warm.b*.1,0,0,0,0,0,h.x,h.y+lift(h.x,h.z)-.5,h.z,1);}
 m.instanceMatrix.needsUpdate=true;m.boundingSphere=box.getBoundingSphere(new T.Sphere());m.boundingSphere.radius+=WALL_GLOW+1;m.matrixAutoUpdate=false;m.raycast=()=>{};m.name='string-lights';const view=new T.Vector4();m.onBeforeRender=r=>{material.uniforms.uPx.value=2/Math.max(1,r.getCurrentViewport(view).w);};return m;}
