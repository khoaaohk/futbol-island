/** SAND-13: the dressing of sandDress.ts in the building view: one mesh in the props' own look (light, night, seen through the water), one of soft
 * shadows that lie on the sand. Two draws a frame, no work of its own but a sway in the vertex shader. */
import * as T from 'three';
import type {SandSpot} from './sandSpots';
import {dressItems,dressGeometry,dressShadows,dressRocks,dressObstacles,dressKind,type DressItem} from './sandDress';

/** what the engine needs to know of it; the summit cove's two island boulders are solid for the water too (where the island shows: not on phones) */
export function dressFor(spot:SandSpot,tall:boolean){const items=dressItems(spot,tall),rocks=dressRocks(items);if(!tall&&dressKind(spot)==='rock')rocks.push({x:-.5,z:6.5,r:1.25},{x:-6.1,z:6.1,r:1.05});return {items,dress:dressObstacles(spot,items),rocks};}
type Opts={spot:SandSpot;items:readonly DressItem[];uniforms:Record<string,T.IUniform>;defines:Record<string,unknown>;vert:string;frag:string;ground:(x:number,z:number)=>number;sun:T.Vector3};
/** a beach's own sand, a touch beside the island's (the rim still meets it) */
const TINT:Partial<Record<ReturnType<typeof dressKind>,readonly [number,number,number]>>={/* SAND-14: each its own */coral:[1.03,1.035,1.1],rock:[.935,.95,1],bare:[1.02,1.025,1.045],dune:[1.01,1,.955],strand:[.975,.985,1.02],palm:[1.03,1.03,1.06],creeper:[1.01,.98,.925],lawn:[.975,.975,.94]};
export function createDress(o:Opts){const g=dressGeometry(o.items,o.ground,false),s=g?dressShadows(o.items,o.sun):null,meshes:T.Mesh[]=[],mats:T.Material[]=[];
 if(g){const m=new T.ShaderMaterial({uniforms:{...o.uniforms,uProp:{value:1}},defines:{...o.defines},vertexColors:true,side:T.DoubleSide,toneMapped:false,
   vertexShader:'attribute float bend;\n'+o.vert.replace('vec4 w=m*vec4(position,1.);','vec4 w=m*vec4(position,1.);w.xz+=bend*(.10*sin(uTime*1.35+position.x*.55+position.z*.4)+.04*sin(uTime*3.1+position.x*2.1))*vec2(.8,.6);').replace('if(uProp>.5){','if(false){/* no lift: what is under water is simply under it, else a stone\'s far side shows as a blue shard */'),fragmentShader:o.frag}),k=new T.Mesh(g,m);k.userData.order=2;meshes.push(k);mats.push(m);}
 if(s){const m=new T.ShaderMaterial({uniforms:o.uniforms,defines:{...o.defines},transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
   vertexShader:'attribute float dark;attribute float green;varying float vD;varying float vIn;varying float vG;\n'+o.vert.slice(0,o.vert.indexOf('uniform vec3 uSun;'))+'void main(){vec2 at=position.xz;/* SAND-14: palm shade moves with the wind */if(green<0.)at+=vec2(.13*sin(uTime*1.1+position.z*.7)+.05*sin(uTime*2.7+position.x*1.9),.1*sin(uTime*.9+position.x*.6));vec3 p=vec3(at.x,sandH(at)+.012,at.y);vD=dark;vG=max(green,0.);vec4 f=fieldAt(p.xz);vIn=1.-smoothstep(.0,.05,f.g);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:'uniform vec3 uLight;varying float vD;varying float vIn;varying float vG;void main(){gl_FragColor=vec4(vG>1.5?mix(vec3(.60,.50,.36),vec3(.60,.74,.66),smoothstep(.25,.6,vD))*uLight:mix(vec3(.30,.22,.17),vec3(.44,.64,.28)*uLight,vG),(vG>1.5?smoothstep(.0,.3,vD)*.8:vD)*(.35+.65*vIn));}'}),k=new T.Mesh(s,m);k.userData.order=1;meshes.unshift(k);mats.push(m);}
 return {meshes,tint(c:T.Vector3){const t=TINT[dressKind(o.spot)];if(t)c.set(Math.min(1,c.x*t[0]),Math.min(1,c.y*t[1]),Math.min(1,c.z*t[2]));},dispose(){for(const m of meshes)m.geometry.dispose();for(const m of mats)m.dispose();}};}
