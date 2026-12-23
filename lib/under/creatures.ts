/** The big and the glowing ones: a sea turtle, a manta ray, a far-off whale, jellyfish. One model each; the flapping is in the shader. */
import * as T from 'three';
import {Shape,rgb,type Paint,type V3} from './shapes';
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
// aM.w (sway) = how far out on a wing or fin this corner is; the shader moves it up and down, a little later the further out.
function body(s:Shape,rows:[number,number,number,number][],seg:number,top:V3,low:V3,split=0){// z, half width, half height, y
 for(const [c,up] of [[top,1],[low,-1]] as const)s.sheet(seg,rows.length-1,(u,v)=>{const r=rows[Math.round(v*(rows.length-1))],a=(up>0?0:Math.PI)+u*Math.PI;return[Math.cos(a)*r[1],r[3]+Math.sin(a)*r[2]*(up>0?1:.8)+split*r[2],r[0]];},{c,ao:[1,1],pat:up>0?.0:0});}
function fin(s:Shape,side:number,root:V3,span:number,chord:number,sweep:number,c:V3,o:{taper?:number;k0?:number;drop?:number;nu?:number;nv?:number;tip?:[number,number]}={}){
 s.sheet(o.nu??2,o.nv??4,(u,v)=>{const w=chord*(1-(o.taper??.72)*v)*(1-.25*v*v);return[root[0]+side*span*v,root[1]-(o.drop??0)*v,root[2]+(.5-u)*w-sweep*v*v];},{c,sway:[o.k0??.15,1],tip:o.tip??[0,.15]});}
export function turtleShape(){const s=new Shape(),SH=rgb('#6f8a3a'),SH2=rgb('#b8c25a'),SK=rgb('#7fc28f'),BE=rgb('#ffe9b0');
 body(s,[[.78,.04,.02,0],[.62,.34,.17,0],[.25,.56,.30,0],[-.2,.58,.32,0],[-.6,.36,.18,0],[-.82,.05,.03,0]],10,SH,BE);
 // the shell's plates: raised pads in a lighter green
 for(const [x,z,r] of [[0,.36,.17],[0,.02,.19],[0,-.32,.17],[.27,.2,.14],[-.27,.2,.14],[.29,-.12,.15],[-.29,-.12,.15],[.2,-.42,.11],[-.2,-.42,.11]] as const){const y=.30*Math.sqrt(Math.max(0,1-(x/.6)**2-(z/.86)**2));s.blob([x,y-.01,z],[r,.045,r],{c:SH2,tip:[0,.3]},{seg:6,rings:3,low:.6});}
 s.blob([0,.05,.98],[.17,.16,.24],{c:SK,tip:[0,.2]},{seg:9,rings:6});for(const x of [-1,1]){s.blob([x*.135,.09,1.08],[.045,.05,.05],{c:rgb('#0d1b26')},{seg:6,rings:4});s.blob([x*.155,.11,1.10],[.016,.016,.016],{c:[1,1,1]},{seg:4,rings:3});}
 for(const x of [-1,1]){fin(s,x,[x*.42,-.04,.46],1.0,.60,.50,SK,{drop:.05,nv:5,taper:.42});fin(s,x,[x*.34,-.05,-.55],.48,.42,.30,SK,{k0:.05,nv:3,taper:.4});}return s;}
export function mantaShape(){const s=new Shape(),T0=rgb('#274b78'),W=rgb('#f4fbff');
 for(const [c,up] of [[T0,1],[W,-1]] as const)s.sheet(16,8,(u,v)=>{const x=(u-.5)*2,ax=Math.abs(x),z0=.78-.95*Math.pow(ax,1.35)-(ax<.14?.05:0),z1=-.72+.50*ax-.12*ax*ax,z=z0+(z1-z0)*v,th=.19*Math.pow(1-ax,1.4)*Math.sin(Math.PI*Math.min(1,v*.92+.06));return[x*1.75,up*th,z*1.05];},{c,sway:[0,0],tip:[0,0]});
 for(let i=0;i<s.n;i++){const ax=Math.abs(s.pos[i*3])/1.75;s.m[i*4+3]=ax*ax*.9+ax*.1;const x=s.pos[i*3],z=s.pos[i*3+2],y=s.pos[i*3+1];if(y>.0&&Math.abs(Math.abs(x)-.62)<.2&&z>.02&&z<.42){s.col[i*3]=.85;s.col[i*3+1]=.93;s.col[i*3+2]=1;}}
 for(const x of [-1,1])s.sheet(2,3,(u,v)=>[x*(.26+.05*Math.sin(v*3))+(u-.5)*.10,-.02-.05*v,.72+.36*v],{c:T0});s.tube([[0,.0,-.7],[0,.01,-1.3],[0,.0,-2.1]],[.05,.03,.01],4,{c:T0});return s;}
export function whaleShape(){const s=new Shape(),B=rgb('#2f5f92'),L=rgb('#cfe6ef');
 body(s,[[5.6,.15,.12,-.1],[5.0,.85,.62,-.12],[3.6,1.35,1.10,-.05],[1.4,1.5,1.35,0],[-1.2,1.15,1.10,.08],[-3.6,.55,.60,.2],[-5.4,.17,.22,.28]],10,B,L);
 for(const x of [-1,1]){fin(s,x,[x*1.15,-.55,2.2],2.9,1.0,1.5,B,{drop:.7,k0:0});s.sheet(2,3,(u,v)=>[x*1.75*v,.28,-5.2-(1.15*v*v)+(.5-u)*1.0*(1-.7*v)],{c:B});}s.sheet(1,2,(u,v)=>[0,1.05+.42*v,-1.6-.5*v+(.5-u)*.9*(1-v)],{c:B});return s;}
export function jellyShape(){const s=new Shape(),P:Paint={slot:1,tip:[.1,.7]};s.blob([0,0,0],[.5,.44,.5],{...P,sway:[.5,0]},{seg:10,rings:4,low:.85});
 for(let i=0;i<7;i++){const a=i/7*6.283,x=Math.cos(a)*.33,z=Math.sin(a)*.33;s.sheet(1,4,(u,v)=>[x*(1+.25*v)+(u-.5)*.05*(1-v),-.1-1.35*v*(.7+.3*(i%2)),z*(1+.25*v)+(u-.5)*.05],{slot:.5,sway:[.5,1],tip:[.4,0]});}
 for(let i=0;i<3;i++){const a=i*2.1;s.sheet(1,4,(u,v)=>[Math.cos(a)*.1+(u-.5)*.2*(1-v*.7)+.05*Math.sin(v*9+i),-.05-1.0*v,Math.sin(a)*.1+(u-.5)*.1],{slot:1,sway:[.4,.9],tip:[.8,.2]});}return s;}

function creatureMaterial(U:WaterUniforms,beat:number,amp:number,wave:number,o:{fade?:number}={}){return new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:/* glsl */`
attribute vec3 color;attribute vec4 aM;uniform float uTime;varying vec3 vP,vN,vC;varying vec2 vS;
void main(){vec3 p=position;float k=aM.w;p.y+=sin(uTime*${beat.toFixed(2)}-k*1.5)*k*${amp.toFixed(2)};p.${wave>=0?'y':'x'}+=sin(uTime*${beat.toFixed(2)}+p.z*.45)*${Math.abs(wave).toFixed(3)}*smoothstep(1.,-5.,p.z);
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vS=aM.yz;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:WATER_GLSL(o.fade?0:2)+/* glsl */`varying vec3 vP,vN,vC;varying vec2 vS;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 a=mix(vC,vec3(1.,.97,.9),clamp(vS.x,0.,1.)*.6);vec3 l=lightUp(a,n,vP,1.)+a*uUp*.10;
 ${o.fade?`vec3 v=vP-uCam;float w=length(v);vec3 k=exp(-w*vec3(.050,.027,.021)*${o.fade.toFixed(2)});gl_FragColor=vec4(mix(waterTint(v/w),l*.8,k*(1.-smoothstep(62.,92.,w))),1.);`:'gl_FragColor=vec4(inWater(l,vP),1.);'}${FINISH}}`});}

/** Swims round a loop at a given height; writes the mesh's place. */
type Path={x:number;y:number;z:number;rx:number;rz:number;ry:number;speed:number;phase:number;bank:number};
export function createCreatures(U:WaterUniforms,jellies:readonly [number,number,number,number,string][]){
 const group=new T.Group(),kill:{dispose():void}[]=[],one=(shape:Shape,m:T.ShaderMaterial,name:string)=>{const g=shape.geometry(),e=new T.Mesh(g,m);e.name='under-'+name;g.computeBoundingSphere();g.boundingSphere!.radius*=1.3;group.add(e);kill.push(g,m);return e;};
 const turtle=one(turtleShape(),creatureMaterial(U,1.7,.40,0),'turtle'),manta=one(mantaShape(),creatureMaterial(U,1.35,.85,0),'manta'),whale=one(whaleShape(),creatureMaterial(U,.75,.75,.45,{fade:.62}),'whale');
 const paths:[T.Mesh,Path,number][]=[[turtle,{x:3,y:-3.1,z:12,rx:11,rz:9.5,ry:.45,speed:.95,phase:2.2,bank:.28},.85],[manta,{x:-14,y:-13.6,z:47,rx:21,rz:14,ry:1.6,speed:1.9,phase:1.2,bank:.4},1.35],[whale,{x:-20,y:-9.5,z:70,rx:70,rz:62,ry:2.5,speed:2.3,phase:4.4,bank:.1},1.5]];
 // jellyfish: copies
 const jg=new T.InstancedBufferGeometry();jellyShape().geometry(jg);const n=jellies.length,iJ=new Float32Array(n*4),iC=new Float32Array(n*3);jellies.forEach((j,i)=>{iJ.set(j.slice(0,4) as number[],i*4);const c=new T.Color(j[4]);iC.set([c.r,c.g,c.b],i*3);});jg.setAttribute('iJ',new T.InstancedBufferAttribute(iJ,4));jg.setAttribute('iC',new T.InstancedBufferAttribute(iC,3));jg.instanceCount=n;
 const jm=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:/* glsl */`attribute vec4 aM,iJ;attribute vec3 iC;uniform float uTime;uniform vec3 uCam;varying vec3 vP,vN,vC;varying float vT;
void main(){float ph=iJ.x*1.7+iJ.z,b=sin(uTime*1.7+ph),k=aM.w;vec3 p=position;float bell=step(-.09,p.y);p.xz*=1.+.13*b*(bell>.5?1.-p.y*1.6:.5);p.y*=1.-.12*b*bell;float hang=max(0.,-p.y);p.x+=sin(uTime*1.2+ph+hang*3.)*.16*hang;p.z+=cos(uTime*.9+ph+hang*2.4)*.13*hang;
 vec3 o=iJ.xyz+vec3(sin(uTime*.13+ph)*1.6,sin(uTime*.31+ph)*.9-cos(uTime*1.7+ph)*.07,cos(uTime*.11+ph*2.)*1.6);vP=o+p*iJ.w;vN=normal;vC=iC;vT=aM.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:WATER_GLSL(0)+/* glsl */`varying vec3 vP,vN,vC;varying float vT;void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);float r=1.-abs(dot(n,v));vec3 c=vC*(.42+.95*r*r+vT*.35)+vec3(.10,.12,.16)*r;gl_FragColor=vec4(inWater(c,vP),1.);${FINISH}}`});
 const jm1=new T.Mesh(jg,jm);jm1.frustumCulled=false;jm1.name='under-jellies';jm1.visible=n>0;group.add(jm1);kill.push(jg,jm);
 const e=new T.Euler(0,0,0,'YXZ');
 return{group,turtle,manta,whale,
  frame(t:number,diver:{x:number;y:number;z:number}){for(const [m,p,s] of paths){const w=p.speed/((p.rx+p.rz)/2),a=p.phase+t*w,x=p.x+Math.cos(a)*p.rx,z=p.z+Math.sin(a)*p.rz,y=p.y+Math.sin(a*2.3)*p.ry,vx=-Math.sin(a)*p.rx,vz=Math.cos(a)*p.rz,vy=Math.cos(a*2.3)*2.3*p.ry,l=Math.hypot(vx,vz);
    m.position.set(x,y,z);const near=m===whale?0:Math.max(0,1-Math.hypot(x-diver.x,y-diver.y,z-diver.z)/3.2);m.position.y+=near*1.1;e.set(-Math.atan2(vy,l),Math.atan2(vx,vz),p.bank*(1+near));m.quaternion.setFromEuler(e);m.scale.setScalar(s);}},
  dispose(){kill.forEach(k=>k.dispose());}};}
