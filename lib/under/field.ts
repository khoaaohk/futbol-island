/**
 * Everything that grows and lies on the floor, drawn as copies of the kit's models. Once in a while (when the eye has moved or turned a
 * little) `look` picks what is in view and near enough, and which of its two models it gets. Nothing is allocated after a piece arrives.
 */
import * as T from 'three';
import {HUES,KINDS,kindOf} from './kinds';
import {kitGeometry} from './kit';
import {SCALE_STEP,STRETCH_STEP,THING,type Piece} from './tile';
import {FINISH,WATER_GLSL,glColor,type WaterUniforms} from './water';
import {ORIGIN} from './stretch';
import {PIECE} from './seaRegions';

/** The one shader of plants, rocks, wood and wrecks. `one` = a single model with a matrix (wrecks), not copies. */
export function thingMaterial(U:WaterUniforms,rays:number,o:{one?:boolean}={}){
 const m=new T.ShaderMaterial({uniforms:o.one?{...U,uA:{value:new T.Color('#fff')},uB:{value:new T.Color('#fff')}}:U,side:T.DoubleSide,vertexShader:/* glsl */`
attribute vec3 color,aP;attribute vec4 aM;
${o.one?'uniform vec3 uA,uB;':'attribute vec4 iP,iR;attribute vec3 iA,iB;'}
uniform float uTime;uniform vec3 uCam,uDiver;varying vec3 vP,vN,vC,vT;varying vec4 vS;
void main(){
 vec3 p=position,n=normal;
 ${o.one?'vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*n;vec3 iA=uA,iB=uB;':`
 float c=cos(iR.x),s=sin(iR.x),st=abs(iR.w);
 // a low plant between the eye and the diver ducks out of the way (iR.w < 0 = it may)
 if(iR.w<0.){vec3 a=(uDiver-uCam)*.72,q=iP.xyz+vec3(0.,.4*iP.w*st,0.)-uCam;p*=mix(.12,1.,smoothstep(.55,1.2,length(q-a*clamp(dot(q,a)/max(dot(a,a),.01),0.,1.))/(.6+.95*iP.w)));}
 p.y*=st;n.y/=max(st,.2);p=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);n=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
 p*=iP.w;p.x+=p.y*iR.y;p.z+=p.y*iR.z;
 // the sea breathes: everything soft leans the same slow way, a little late the higher it is
 float k=aM.w,tall=max(1.,st*.12);float f=k*k*(3.-2.*k);
 vec2 sway=vec2(sin(uTime*.85+iP.x*.16+iP.z*.11-k*1.4),cos(uTime*.62+iP.x*.09-iP.z*.17-k*1.2))*vec2(.16,.10)*(1.+tall)+vec2(sin(uTime*2.1+k*7.+iP.x),0.)*.03*tall;
 p.xz+=sway*f*iP.w;vP=p+iP.xyz;
 vec3 dv=vP-uDiver;float dl=length(dv);vP.xz+=dv.xz/max(dl,.05)*(1.-smoothstep(.3,1.7,dl))*f*.7;
 // leaves move out of the eye's way
 vec3 ev=vP-uCam;float el=length(ev);vP.xz+=ev.xz/max(length(ev.xz),.05)*(1.-smoothstep(.6,2.6,el))*step(.01,k)*1.7;
 vN=n;`}
 float slot=aM.x;vC=slot>.75?iA:slot>.25?iB:color;
 vS=vec4(aM.y,aM.z,aP.z,aM.w);vT=vec3(aP.xy${o.one?'':'*vec2(iP.w,iP.w*abs(iR.w))'},slot);
 gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
fragmentShader:WATER_GLSL(rays)+/* glsl */`
uniform sampler2D uCarpet;varying vec3 vP,vN,vC,vT;varying vec4 vS;
void main(){
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 float net=vS.z>.01?texture2D(uTex,vT.xy*.21).r:0.;
 vec3 alb=vC;alb*=1.-vS.z*.45*smoothstep(.12,.5,net);
${o.one?'':` // rocks wear the same living carpet as the ground on their upper sides
 if(vT.z<.2&&vS.z>.33&&vS.z<.37){float cap=smoothstep(.55,.78,n.y);vec2 u=vT.xy*2.;vec4 k=mix(texture2D(uCarpet,u*.42),texture2D(uCarpet,vP.xz*.42),cap);float r=texture2D(uTex,vP.xz*.047+.4).g*1.5+(k.b-.5)*.14-.25,g=smoothstep(.30,.62,n.y*.75+k.a*.35+(texture2D(uTex,mix(u,vP.xz,cap)*.09).g-.5)*1.1);
  vec3 co=mix(${glColor('#cc7a84')},${glColor('#d99a5c')},smoothstep(.34,.36,r));co=mix(co,${glColor('#4c9a7c')},smoothstep(.45,.47,r));co=mix(co,${glColor('#8a6cc0')},smoothstep(.56,.58,r));co*=.36+.8*k.a;alb=mix(alb,co,g*smoothstep(.10,.3,k.a));}`}
 float tip=clamp(vS.x,0.,1.);alb=mix(alb,mix(alb,vec3(1.,.95,.86),.50),tip*tip*.85);
 vec3 l=lightUp(alb,n,vP,vS.y);
 // the light that comes through and round thin things
 vec3 v=normalize(uCam-vP);float rim=pow(1.-abs(dot(n,v)),3.);l+=alb*uUp*rim*.55*vS.y+alb*(max(0.,-dot(n,uSunDir))*.22)*exp(vP.y*.06);
 gl_FragColor=vec4(inWater(l,vP),1.);${FINISH}}`});
 return m;}
/** The lamps of the deep: the same model, but its first colour shines by itself and breathes slowly. */
function glowMaterial(U:WaterUniforms){const m=thingMaterial(U,0);m.fragmentShader=m.fragmentShader.replace('gl_FragColor=vec4(inWater(l,vP),1.)','float beat=.72+.28*sin(uTime*1.3+vP.x*.7+vP.z*.5);if(vT.z>.75)l=vC*(1.15+.9*beat)+vec3(.20)*beat*smoothstep(.4,1.,n.y);gl_FragColor=vec4(inWater(l,vP),1.)');return m;}

type Batch={mesh:T.Mesh;geo:T.InstancedBufferGeometry;p:Float32Array;r:Float32Array;a:Uint8Array;b:Uint8Array;max:number;n:number;tris:number};
const MAX_THINGS=4096,F=16;/* x y z scale | yaw tx tz stretch | radius kind lod-far see | hueA hueB ducks - */
export function createField(U:WaterUniforms,rays:number){
 const group=new T.Group(),plain=thingMaterial(U,rays),glow=glowMaterial(U),kGlow=kindOf('glow'),batches:(Batch|null)[][]=[];group.name='under-field';
 const hues=HUES.map(h=>{const c=new T.Color(h);return[c.r*255,c.g*255,c.b*255] as const;});
 KINDS.forEach((k,i)=>{const row:(Batch|null)[]=[null,null];for(const lod of [0,1] as const){if(lod===0&&k.near===0)continue;
  const max=lod?(k.id==='grass'||k.id==='buds'?260:220):k.id==='kelp'?24:40,geo=new T.InstancedBufferGeometry();kitGeometry(k.id,lod,geo);
  const p=new Float32Array(max*4),r=new Float32Array(max*4),a=new Uint8Array(max*3),b=new Uint8Array(max*3),at=(n:string,v:Float32Array|Uint8Array,s:number)=>{const q=new T.InstancedBufferAttribute(v,s,v instanceof Uint8Array);q.setUsage(T.DynamicDrawUsage);geo.setAttribute(n,q);};
  at('iP',p,4);at('iR',r,4);at('iA',a,3);at('iB',b,3);geo.instanceCount=0;const mesh=new T.Mesh(geo,i===kGlow?glow:plain);mesh.frustumCulled=false;mesh.visible=false;mesh.name='under-'+k.id+lod;group.add(mesh);
  row[lod]={mesh,geo,p,r,a,b,max,n:0,tris:geo.index!.count/3};}batches.push(row);});
 const all=new Float32Array(MAX_THINGS*F),blocks:{x:number;z:number;from:number;to:number;t0:number}[]=[];let count=0;
 const M=new T.Matrix4(),planes=new Float32Array(20),last={x:1e9,y:0,z:0,fx:0,fy:0,fz:0};let seen=1,dirty=true;
 /** Round things you bump into: x, y, z, radius. */
 const solids:number[]=[];const lights:number[]=[];
 return{group,solids,lights,
  add(p:Piece){const from=count,ox=p.x0-ORIGIN.x,oz=p.z0-ORIGIN.z,v=p.things;
   for(let k=0;k<p.count&&count<MAX_THINGS;k++,count++){const o=k*THING,q=count*F,kind=v.getUint8(o),K=KINDS[kind],s=v.getUint8(o+12)*SCALE_STEP,st=v.getUint8(o+13)*STRETCH_STEP;
    all[q]=ox+v.getUint16(o+4,true)/65535*PIECE;all[q+1]=v.getInt16(o+8,true)/100;all[q+2]=oz+v.getUint16(o+6,true)/65535*PIECE;all[q+3]=s;all[q+4]=v.getUint8(o+3)/256*6.283185;all[q+5]=v.getInt8(o+10)/90;all[q+6]=v.getInt8(o+11)/90;all[q+7]=st;
    all[q+8]=Math.max(K.r,st*.5)*s;all[q+9]=kind;all[q+10]=K.near*(K.id==='rock'?Math.max(1,s*.7):1);all[q+11]=K.see;all[q+12]=v.getUint8(o+1);all[q+13]=v.getUint8(o+2);all[q+14]=st>3||K.id==='rock'||K.id==='heap'||K.id==='bouquet'||K.id==='crate'?1:-1;
    if(K.id==='rock'&&s>.75||K.id==='heap'||K.id==='bouquet')solids.push(all[q],all[q+1]+(K.id==='rock'?.05:.1)*s,all[q+2],s*(K.id==='rock'?.86:.95));if(K.id==='rock'&&st>1.3)solids.push(all[q],all[q+1]+.45*s*st,all[q+2],s*.55);
    if(kind===kGlow)lights.push(all[q],all[q+1]+.8*s,all[q+2],v.getUint8(o+1));}
   blocks.push({x:ox+PIECE/2,z:oz+PIECE/2,from,to:count,t0:U.uTime.value});dirty=true;},
  /** `detail` 0..1 pulls the full models closer to the eye when a view gets too heavy. */
  look(cam:T.PerspectiveCamera,far:number,detail=1){if(detail<seen){dirty=true;}seen=detail;
   const e=cam.matrixWorld.elements,x=e[12],y=e[13],z=e[14],fx=-e[8],fy=-e[9],fz=-e[10];
   if(!dirty&&Math.abs(x-last.x)+Math.abs(y-last.y)+Math.abs(z-last.z)<.7&&fx*last.fx+fy*last.fy+fz*last.fz>.9985)return;
   dirty=false;last.x=x;last.y=y;last.z=z;last.fx=fx;last.fy=fy;last.fz=fz;
   M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);const m=M.elements;
   for(let i=0;i<4;i++){const a=i>>1,s=i&1?-1:1;let A=m[3]+s*m[a],B=m[7]+s*m[4+a],C=m[11]+s*m[8+a],D=m[15]+s*m[12+a];const l=1/Math.hypot(A,B,C);planes[i*4]=A*l;planes[i*4+1]=B*l;planes[i*4+2]=C*l;planes[i*4+3]=D*l;}
   for(const row of batches)for(const b of row)if(b)b.n=0;
   for(const bl of blocks){if(Math.hypot(Math.max(0,Math.abs(bl.x-x)-PIECE/2),Math.max(0,Math.abs(bl.z-z)-PIECE/2))>far)continue;
    for(let q=bl.from*F,end=bl.to*F;q<end;q+=F){const px=all[q],py=all[q+1],pz=all[q+2],R=all[q+8],st=all[q+3]*all[q+7],dx=px-x,dz=pz-z,dy=py-y,d2=dx*dx+dy*dy+dz*dz,see=Math.min(far,all[q+11]);if(d2>(see+R)*(see+R))continue;
     // tall things: test the middle of their height
     const cy=py+st*.45,rr=R+1.1+Math.sqrt(d2)*.05;let out=false;for(let i=0;i<16;i+=4)if(planes[i]*px+planes[i+1]*cy+planes[i+2]*pz+planes[i+3]<-rr){out=true;break;}if(out)continue;
     const row=batches[all[q+9]],nr=all[q+10]*detail,hx=Math.sqrt(dx*dx+dz*dz+Math.max(0,Math.abs(py+st*.4-y)-st*.4)**2);let b=nr>0&&hx<nr?row[0]:row[1];if(b&&b===row[0]&&b.n>=b.max)b=row[1];if(!b||b.n>=b.max)continue;
     const k=b.n++,o=k*4,c=k*3,A=hues[all[q+12]]??hues[0],B=hues[all[q+13]]??hues[0];b.p[o]=px;b.p[o+1]=py;b.p[o+2]=pz;
     // no popping: a thing grows out of the haze over the last part of its range
     const d=Math.sqrt(d2),t=Math.max(0,Math.min(1,(see+R-d)/(see*.16)));b.p[o+3]=all[q+3]*(see>50?1:t*t*(3-2*t));
     b.r[o]=all[q+4];b.r[o+1]=all[q+5];b.r[o+2]=all[q+6];b.r[o+3]=all[q+7]*all[q+14];b.a[c]=A[0];b.a[c+1]=A[1];b.a[c+2]=A[2];b.b[c]=B[0];b.b[c+1]=B[1];b.b[c+2]=B[2];}}
   for(const row of batches)for(const b of row)if(b){b.mesh.visible=b.n>0;b.geo.instanceCount=b.n;if(b.n)for(const n of ['iP','iR','iA','iB']){const at=b.geo.getAttribute(n) as T.InstancedBufferAttribute;at.clearUpdateRanges();at.addUpdateRange(0,b.n*at.itemSize);at.needsUpdate=true;}}
  },
  get count(){return count;},
  plain,
  dispose(){for(const row of batches)for(const b of row)b?.geo.dispose();plain.dispose();glow.dispose();},
 };}
export type Field=ReturnType<typeof createField>;
