/** SAND-13: the dressing of sandDress.ts in the building view: one mesh in the props' own look (light, night, seen through the water), one of soft
 * shadows that lie on the sand. Two draws a frame, no work of its own but a sway in the vertex shader. */
import * as T from 'three';
import type {SandSpot} from './sandSpots';
import {dressItems,dressSteps,dressShadows,dressRocks,dressObstacles,dressKind,type DressItem} from './sandDress';

/** what the engine needs to know of it; the summit cove's two island boulders are solid for the water too (where the island shows: not on phones) */
/** SAND-20 (owner: the water as see-through as the island's): what lies on the sea bed before the castle, so one sees that one looks through: a few stones, shells, blades of weed; coral bits on the reef's
 *  beach. Nothing here is solid, and it lies below the waterline only, where nobody builds. */
export function bedItems(spot:SandSpot,tall:boolean):DressItem[]{let s=spot.id.split('').reduce((h,c)=>(h*33+c.charCodeAt(0))>>>0,11);const r=()=>(s=(s*1664525+1013904223)>>>0)/4294967296,o:DressItem[]=[],reef=dressKind(spot)==='coral';
 if(spot.bar)return o;const put=(k:DressItem['k'],x:number,z:number,size:number)=>{if(z<1.9&&z>-2.4&&x>.3&&x<15.7)o.push({k,x,z,s:size,a:r()*6.283,q:r()});};
 for(let i=0;i<(tall?5:8);i++){const x=1+14*(i+r())/(tall?5:8),z=-1.9+3.6*r();put('pebble',x,z,.12+.13*r());for(let j=0;j<3;j++)put('pebble',x+(r()-.5)*.9,z+(r()-.5)*.8,.06+.1*r());if(i%2&&z<1)for(let j=0;j<3;j++)put('tuft',x+.35+(r()-.5)*.5,z+.3+(r()-.5)*.4,.16+.1*r());put(reef?(r()<.5?'stag':'rubble'):r()<.7?'shell':'star',x-.6+r()*.5,z-.5+r(),reef?.2+.16*r():.11+.05*r());}
 return o;}
export function dressFor(spot:SandSpot,tall:boolean){const items=dressItems(spot,tall),rocks=dressRocks(items);if(!tall&&dressKind(spot)==='rock')rocks.push({x:-.5,z:6.5,r:1.25},{x:-6.1,z:6.1,r:1.05});return {items:[...items,...bedItems(spot,tall)],dress:dressObstacles(spot,items),rocks};}
type Opts={spot:SandSpot;items:readonly DressItem[];uniforms:Record<string,T.IUniform>;defines:Record<string,unknown>;vert:string;frag:string;ground:(x:number,z:number)=>number;sun:T.Vector3};
export function* createDress(o:Opts){const g=yield* dressSteps(o.items,o.ground,false);yield;const s=g?dressShadows(o.items,o.sun):null;yield;const meshes:T.Mesh[]=[],mats:T.Material[]=[];
 if(g){const m=new T.ShaderMaterial({uniforms:{...o.uniforms,uProp:{value:1}},defines:{...o.defines},vertexColors:true,side:T.DoubleSide,toneMapped:false,
   vertexShader:'attribute float bend;\n'+o.vert.replace('vec4 w=m*vec4(position,1.);','vec4 w=m*vec4(position,1.);w.xz+=bend*(.10*sin(uTime*1.35+position.x*.55+position.z*.4)+.04*sin(uTime*3.1+position.x*2.1))*vec2(.8,.6);'),fragmentShader:o.frag}),k=new T.Mesh(g,m);k.userData.order=2;meshes.push(k);mats.push(m);}
 if(s){const m=new T.ShaderMaterial({uniforms:o.uniforms,defines:{...o.defines},transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,
   vertexShader:'attribute float dark;attribute float green;varying float vD;varying float vIn;varying float vG;\n'+o.vert.slice(0,o.vert.indexOf('uniform vec3 uSun;'))+'void main(){vec2 at=position.xz;/* SAND-14: palm shade moves with the wind */if(green<0.)at+=vec2(.13*sin(uTime*1.1+position.z*.7)+.05*sin(uTime*2.7+position.x*1.9),.1*sin(uTime*.9+position.x*.6));vec3 p=vec3(at.x,sandH(at)+.012,at.y);vD=dark;vG=max(green,0.);vec4 f=fieldAt(p.xz);vIn=1.-smoothstep(.0,.05,f.g);vPos=p;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
   fragmentShader:'uniform vec3 uLight,uSandCol,uShadeK;varying float vD;varying float vIn;varying float vG;void main(){gl_FragColor=vec4(vG>1.5?mix(vec3(.60,.50,.36),vec3(.60,.74,.66),smoothstep(.25,.6,vD))*uLight:mix(uSandCol*uShadeK*.85,mix(vec3(.64,.65,.38),vec3(.44,.64,.28),smoothstep(.1,1.,vD))/* turfTone */*uLight,vG),(vG>1.5?smoothstep(.0,.3,vD)*.8:min(vD*1.35,1.)*(1.-.26*vG))*(.35+.65*vIn));}'}),k=new T.Mesh(s,m);k.userData.order=1;meshes.unshift(k);mats.push(m);}
 return {meshes,dispose(){for(const m of meshes)m.geometry.dispose();for(const m of mats)m.dispose();}};}
