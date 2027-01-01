/**
 * Look up in the south cove (?cove=1) and you see the shore you came from: its palms leaning over the bay and the headland's rock, small and bowed in the window of the surface as water shows what stands
 * over it. One draw of a few hundred triangles, only in the cove, just under the ceiling (surface.ts): each corner is set where its own light enters the water (Snell), so nothing is mirrored or painted.
 */
import * as T from 'three';
import {cove} from '../town/shoreHills/gate';
import {COVE_PALMS} from '../town/covePalms';
import {sweepLine} from '../town/palmSweep';
import {FINISH,TINT,type WaterUniforms} from './water';
import {ORIGIN} from './stretch';
/** How far from its middle it shows, and where it has gone (m). */
export const SHORE={near:62,far:78} as const;
export function coveShoreShape(){const C=cove()!,pos:number[]=[],col:number[]=[],idx:number[]=[],v=(x:number,y:number,z:number,c:readonly number[])=>{pos.push(x-ORIGIN.x,y,z-ORIGIN.z);col.push(c[0],c[1],c[2]);return pos.length/3-1;},quad=(a:number,b:number,c:number,d:number)=>idx.push(a,b,c,c,b,d);
 const BARK=[.13,.085,.055],LEAF=[.045,.12,.045],TIP=[.10,.22,.07],ROCK=[.19,.165,.14],GREEN=[.08,.17,.07];
 /* the headland: from the water line up to what stands four metres behind it */
 const ring=C.newLand(),n=ring.length,area=ring.reduce((a,p,i)=>{const q=ring[(i+1)%n];return a+p.x*q.z-q.x*p.z;},0)>0?1:-1;let was=-1;
 for(let i=8;i<48;i++){const p=ring[i],a=ring[i-1],b=ring[i+1],l=Math.hypot(b.x-a.x,b.z-a.z)||1,ix=-(b.z-a.z)/l*area,iz=(b.x-a.x)/l*area,rock=C.atRock(p.x,p.z),k=v(p.x,.12,p.z,rock?ROCK:[.62,.50,.34]);let up=0,at=3;for(const m of [2.5,4.5,7]){const h=C.coveGround(p.x+ix*m,p.z+iz*m);if(h>up+.4){up=h;at=m;}}v(p.x+ix*1,Math.max(.15,up*.62),p.z+iz*1,ROCK);v(p.x+ix*at,Math.max(.2,up),p.z+iz*at,GREEN);if(was>=0){quad(was,k,was+1,k+1);quad(was+1,k+1,was+2,k+2);}was=k;}
 for(const c of C.CRAGS){let last=-1;for(const [y,r,ox,oz] of c.rows){if(y<0)continue;const k=pos.length/3;for(let e=0;e<=7;e++)v(c.x+ox+Math.cos(e/7*6.2832)*r*.95,y,c.z+oz+Math.sin(e/7*6.2832)*r*.95,ROCK);if(last>=0)for(let e=0;e<7;e++)quad(last+e,last+e+1,k+e,k+e+1);last=k;}}
 /* the palms: the cove's own (town/covePalms.ts), a bowed trunk and nine leaves that hang */
 for(const p of COVE_PALMS){const l=sweepLine(p),g=Math.max(0,C.coveGround(p.x,p.z)),[ux,uz]=p.to,N=5,at=(t:number)=>{const q=l.at(t);return[p.x+ux*q[0]-uz*q[2],g+q[1],p.z+uz*q[0]+ux*q[2]];};for(let i=0;i<=N;i++){const t=i/N,q=at(t),w=.24-.10*t,k=v(q[0]+uz*w,q[1],q[2]-ux*w,BARK);v(q[0]-uz*w,q[1],q[2]+ux*w,BARK);if(i)quad(k-2,k-1,k,k+1);}
  const c=at(1);for(let e=0;e<9;e++){const a=e/9*6.2832+.3,dx=Math.cos(a),dz=Math.sin(a),R=2.7+.4*Math.sin(e*2.4);for(let i=0;i<=4;i++){const t=i/4,w=.36*Math.sin(Math.PI*Math.min(1,t*.86+.12)),y=c[1]+.55*Math.sin(t*2.1)-1.7*t*t,k=v(c[0]+dx*R*t-dz*w,y,c[2]+dz*R*t+dx*w,i<3?LEAF:TIP);v(c[0]+dx*R*t+dz*w,y-.05,c[2]+dz*R*t-dx*w,i<3?LEAF:TIP);if(i)quad(k-2,k-1,k,k+1);}}}
 return{pos,col,idx};}
export interface CoveShore{mesh:T.Mesh;see(x:number,y:number,z:number):void;dispose():void}
export function createCoveShore(U:WaterUniforms):CoveShore|null{const C=cove();if(!C)return null;const s=coveShoreShape(),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(s.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(s.col,3));g.setIndex(s.idx);
 const uIn={value:0},m=new T.ShaderMaterial({uniforms:{...U,uIn},vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`uniform vec3 uCam,uAhead,uUp,uDown,uGlow,uSide,uFog,uOutCol,uKey,uAbove,uSunDir;uniform vec2 uOutDir;uniform float uTime,uSight,uIn;varying vec4 vC;
${TINT}
void main(){vec3 P=position;vec2 d=P.xz-uCam.xz;float D=max(length(d),.05),h=max(.05,-uCam.y),lo=0.,hi=D;
 for(int i=0;i<9;i++){float s=(lo+hi)*.5,r=D-s;if(1.333*s/sqrt(s*s+h*h)<r/sqrt(r*r+P.y*P.y))lo=s;else hi=s;}
 float s=(lo+hi)*.5,L=length(vec2(s,h));/* the swell moves it a little, more the higher it stands */vec2 q=uCam.xz+d/D*s+.012*h*vec2(sin(q0(P)+uTime*1.3),cos(q0(P)*1.3+uTime*1.1))*min(1.,P.y*.4);
 vec3 at=vec3(q.x,-.035,q.y),v=(at-uCam)/L,keep=exp(-max(0.,L-2.)*uFog);vC=vec4(mix(waterTint(v),color*(uAbove*.55+uKey*.75),keep),uIn*smoothstep(.55,.70,v.y)*smoothstep(.25,.8,h));gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);gl_Position.z-=.0004*gl_Position.w;}`.replace('void main','float q0(vec3 p){return p.x*.9+p.z*.7+p.y*1.1;}\nvoid main'),
 fragmentShader:'varying vec4 vC;void main(){if(vC.a<.01)discard;gl_FragColor=vec4(vC.rgb,vC.a);'+FINISH+'}'});
 const mesh=new T.Mesh(g,m);mesh.name='under-cove-shore';mesh.frustumCulled=false;mesh.renderOrder=3;mesh.visible=false;const cx=-8-ORIGIN.x,cz=185-ORIGIN.z;
 return{mesh,see(x,y,z){const d=Math.hypot(x-cx,z-cz);uIn.value=Math.max(0,Math.min(1,(SHORE.far-d)/(SHORE.far-SHORE.near)));mesh.visible=y<-.2&&uIn.value>0;},dispose(){g.dispose();m.dispose();}};}
