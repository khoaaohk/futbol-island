/** Drops on the glass after the lens came out of the water: 22 small squares in one draw, only while they run. Bright rim below, dark above, as a drop turns the picture over. */
import * as T from 'three';
import {dice} from '../under/shapes';
export function createDrops(scene:T.Scene){
 const g=new T.InstancedBufferGeometry(),r=dice(8),n=22,A=new Float32Array(n*4);g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);for(let i=0;i<n*4;i++)A[i]=r();g.setAttribute('aA',new T.InstancedBufferAttribute(A,4));g.instanceCount=n;
 const u={uK:{value:new T.Vector2(0,1)}},m=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:false,depthWrite:false,vertexShader:`uniform vec2 uK;attribute vec4 aA;varying vec2 q;varying float vA;void main(){q=position.xy;float t=1.-uK.x,go=max(0.,t-aA.w*.45),s=mix(.018,.050,aA.z*aA.z),run=step(.45,aA.z);
 vec2 p=vec2(aA.x*2.-1.,aA.y*2.-.9-run*go*go*(1.2+2.4*aA.z));p.x+=sin(p.y*9.+aA.x*20.)*.012*run;float slim=mix(1.,1.7,run*min(1.,go*4.));vA=smoothstep(0.,.05,t)*smoothstep(0.,.35,uK.x*(1.25-.5*aA.w)-.12);
 gl_Position=vA<.01?vec4(2.,2.,2.,1.):vec4(p+q*vec2(s/max(uK.y,.6)/1.,s*slim),0.,1.);}`,
 fragmentShader:`varying vec2 q;varying float vA;void main(){float r=length(q);if(r>1.)discard;float rim=smoothstep(.55,.98,r),lo=smoothstep(.3,-.9,q.y),hi=smoothstep(.1,.9,q.y),spark=smoothstep(.26,.08,length(q-vec2(-.32,.42)));vec3 c=mix(vec3(.10,.30,.42),vec3(.92,.98,1.),clamp(lo*.9+spark,0.,1.));gl_FragColor=vec4(c,vA*smoothstep(1.,.86,r)*clamp(rim*(.30+.35*lo+.25*hi)+.10+spark*.8,0.,1.));
#include <colorspace_fragment>
}`});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=98;mesh.visible=false;mesh.name='shot-drops';scene.add(mesh);
 return{mesh,set(k:number,aspect:number){mesh.visible=k>.001;u.uK.value.set(k,aspect);},dispose(){mesh.removeFromParent();g.dispose();m.dispose();}};
}
