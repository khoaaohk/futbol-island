/** The big and the glowing ones: a sea turtle, a manta ray, a far-off whale, jellyfish. One model each; the flapping is in the shader. */
import * as T from 'three';
import {Shape,rgb,type Paint,type V3} from './shapes';
const WHITE:V3=[1,1,1];
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
// aM.w (sway) = how far out on a wing or fin this corner is; the shader moves it up and down, a little later the further out.
function body(s:Shape,rows:[number,number,number,number][],seg:number,top:V3,low:V3,split=0){// z, half width, half height, y
 for(const [c,up] of [[top,1],[low,-1]] as const)s.sheet(seg,rows.length-1,(u,v)=>{const r=rows[Math.round(v*(rows.length-1))],a=(up>0?0:Math.PI)+u*Math.PI;return[Math.cos(a)*r[1],r[3]+Math.sin(a)*r[2]*(up>0?1:.8)+split*r[2],r[0]];},{c,ao:[1,1],pat:up>0?.0:0});}
function fin(s:Shape,side:number,root:V3,span:number,chord:number,sweep:number,c:V3,o:{taper?:number;k0?:number;drop?:number;nu?:number;nv?:number;tip?:[number,number]}={}){
 s.sheet(o.nu??2,o.nv??4,(u,v)=>{const w=chord*(1-(o.taper??.72)*v)*(1-.25*v*v);return[root[0]+side*span*v,root[1]-(o.drop??0)*v,root[2]+(.5-u)*w-sweep*v*v];},{c,sway:[o.k0??.15,1],tip:o.tip??[0,.15]});}
/** The plates of the shell (x, z): five down the middle, four on each side, small ones round the hem are drawn by the shader. */
const PLATES:readonly [number,number][]=[[0,.50],[0,.22],[0,-.08],[0,-.38],[0,-.64],[.30,.36],[.36,.06],[.34,-.25],[.24,-.52],[-.30,.36],[-.36,.06],[-.34,-.25],[-.24,-.52]];
export function turtleShape(){const s=new Shape(),SK=rgb('#57b39a'),SK2=rgb('#8fd8b8'),BE=rgb('#ffeec4'),EYE=rgb('#14202e'),SH=rgb('#b9743a');
 // the shell: one smooth dome with a soft rim (slot 1 = the shader paints the plates), a cream belly under it
 const shell:[number,number][]=[[.60,-.02],[.655,.00],[.65,.045],[.60,.10],[.50,.185],[.36,.265],[.18,.315],[0,.33]],n0=s.n;s.lathe([0,0,-.06],shell,28,{c:SH,slot:1},{wob:a=>1+.05*Math.cos(2*a)*-1});for(let i=n0;i<s.n;i++){const z=s.pos[i*3+2]+.06;s.pos[i*3+2]=z*(z>0?1.22:1.34)-.06;s.pos[i*3]*=z<0?1-.22*Math.min(1,z*z*2.2):1;}
 s.blob([0,-.02,-.08],[.57,.17,.72],{c:BE},{seg:20,rings:8});
 // head and neck, big kind eyes, a small smile, warm cheeks
 s.blob([0,.03,.80],[.17,.14,.26],{c:SK},{seg:14,rings:8});s.blob([0,.13,1.07],[.225,.205,.25],{c:SK,tip:[0,.25]},{seg:18,rings:12});s.blob([0,.055,1.17],[.165,.115,.19],{c:SK2},{seg:14,rings:8});
 for(const x of [-1,1]){s.blob([x*.165,.175,1.17],[.070,.088,.076],{c:WHITE},{seg:12,rings:8});s.blob([x*.186,.172,1.195],[.056,.070,.060],{c:EYE},{seg:12,rings:8});s.blob([x*.212,.206,1.235],[.020,.023,.018],{c:WHITE},{seg:7,rings:5});s.blob([x*.175,.075,1.205],[.040,.026,.034],{c:rgb('#f59a8c')},{seg:8,rings:5});}
 s.tube([[-.10,.055,1.325],[-.05,.030,1.352],[0,.022,1.360],[.05,.030,1.352],[.10,.055,1.325]],[.008,.011,.012,.011,.008],5,{c:EYE});
 // flippers: soft paddles, thick at the shoulder, thin at the tip; aM.w = how far out, the shader waves them
 const paddle=(x:number,path:V3[],r:number[],k:(t:number)=>number,thin:number)=>{const o=new Shape();o.tube(path,r,12,{c:SK,tip:[0,.3]},{ball:true});for(let i=0;i<o.n;i++){const q=Math.hypot(o.pos[i*3]-path[0][0],o.pos[i*3+2]-path[0][2]),t=Math.min(1,q/1.25);o.pos[i*3+1]=o.pos[i*3+1]*(thin+.5*Math.max(0,.3-t))+path[0][1]*0-.06-.10*t*t;o.pos[i*3]*=x;o.m[i*4+3]=k(t);}if(x<0)for(let i=0;i<o.idx.length;i+=3){const h=o.idx[i];o.idx[i]=o.idx[i+1];o.idx[i+1]=h;}s.add(o);};
 for(const x of [-1,1]){paddle(x,[[.36,0,.44],[.62,0,.58],[.92,0,.50],[1.20,0,.26],[1.40,0,-.06]],[.13,.19,.215,.17,.07],t=>t*t*(1.6-.6*t),.20);paddle(x,[[.26,0,-.62],[.42,0,-.82],[.56,0,-1.04]],[.10,.135,.08],t=>.35*t,.26);}
 s.tube([[0,-.03,-.86],[0,-.04,-1.06]],[.07,.015],8,{c:SK});return s;}
export function mantaShape(){const s=new Shape(),T0=rgb('#274b78'),W=rgb('#f4fbff');
 for(const [c,up] of [[T0,1],[W,-1]] as const)s.sheet(16,8,(u,v)=>{const x=(u-.5)*2,ax=Math.abs(x),z0=.78-.95*Math.pow(ax,1.35)-(ax<.14?.05:0),z1=-.72+.50*ax-.12*ax*ax,z=z0+(z1-z0)*v,th=.19*Math.pow(1-ax,1.4)*Math.sin(Math.PI*Math.min(1,v*.92+.06));return[x*1.75,up*th,z*1.05];},{c,sway:[0,0],tip:[0,0]});
 for(let i=0;i<s.n;i++){const ax=Math.abs(s.pos[i*3])/1.75;s.m[i*4+3]=ax*ax*.9+ax*.1;const x=s.pos[i*3],z=s.pos[i*3+2],y=s.pos[i*3+1];if(y>.0&&Math.abs(Math.abs(x)-.62)<.2&&z>.02&&z<.42){s.col[i*3]=.85;s.col[i*3+1]=.93;s.col[i*3+2]=1;}}
 for(const x of [-1,1])s.sheet(2,3,(u,v)=>[x*(.26+.05*Math.sin(v*3))+(u-.5)*.10,-.02-.05*v,.72+.36*v],{c:T0});s.tube([[0,.0,-.7],[0,.01,-1.3],[0,.0,-2.1]],[.05,.03,.01],4,{c:T0});return s;}
export function whaleShape(){const s=new Shape(),B=rgb('#2f5f92'),L=rgb('#d8eef4');
 // one smooth body, pale under the chin and belly, then long arms, a small back fin and the wide tail
 const P:V3[]=[],R:number[]=[];for(const [z,r,y] of [[-5.6,.13,.30],[-4.9,.26,.27],[-3.9,.50,.20],[-2.6,.86,.12],[-1.2,1.20,.05],[.3,1.46,0],[1.8,1.58,-.03],[3.2,1.48,-.06],[4.4,1.18,-.10],[5.3,.74,-.14],[5.8,.34,-.16]] as const){P.push([0,y,z]);R.push(r);}
 s.tube(P,R,18,{c:B},{ball:true});for(let i=0;i<s.n;i++){const y=s.pos[i*3+1],k=Math.max(0,Math.min(1,(-.12-y)/.55)),q=k*k*(3-2*k)*Math.max(0,Math.min(1,(s.pos[i*3+2]+3.6)/2));for(let j=0;j<3;j++)s.col[i*3+j]+=(L[j]-s.col[i*3+j])*q;s.pos[i*3+1]=y*.88;}
 for(const x of [-1,1]){fin(s,x,[x*1.15,-.55,2.2],3.1,1.05,1.7,B,{drop:.8,k0:0,nu:3,nv:7,taper:.55});s.sheet(3,6,(u,v)=>[x*1.95*v,.26+.10*v*v,-5.35-(1.05*v*v)+(.5-u)*1.05*(1-.75*v*v)],{c:B});}s.sheet(2,4,(u,v)=>[0,1.10+.50*v,-1.7-.6*v+(.5-u)*1.0*(1-v*.9)],{c:B});return s;}
export function jellyShape(){const s=new Shape(),P:Paint={slot:1,tip:[.1,.7]};s.blob([0,0,0],[.5,.44,.5],{...P,sway:[.5,0]},{seg:10,rings:4,low:.85});
 for(let i=0;i<7;i++){const a=i/7*6.283,x=Math.cos(a)*.33,z=Math.sin(a)*.33;s.sheet(1,4,(u,v)=>[x*(1+.25*v)+(u-.5)*.05*(1-v),-.1-1.35*v*(.7+.3*(i%2)),z*(1+.25*v)+(u-.5)*.05],{slot:.5,sway:[.5,1],tip:[.4,0]});}
 for(let i=0;i<3;i++){const a=i*2.1;s.sheet(1,4,(u,v)=>[Math.cos(a)*.1+(u-.5)*.2*(1-v*.7)+.05*Math.sin(v*9+i),-.05-1.0*v,Math.sin(a)*.1+(u-.5)*.1],{slot:1,sway:[.4,.9],tip:[.8,.2]});}return s;}

export function creatureMaterial(U:WaterUniforms,beat:number,amp:number,wave:number,o:{fade?:number;shell?:boolean}={}){return new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:/* glsl */`
attribute vec3 color;attribute vec4 aM;uniform float uTime;varying vec3 vP,vN,vC,vL;varying vec3 vS;
void main(){vec3 p=position;vL=p;float k=aM.w;p.y+=sin(uTime*${beat.toFixed(2)}-k*1.5)*k*${amp.toFixed(2)};p.${wave>=0?'y':'x'}+=sin(uTime*${beat.toFixed(2)}+p.z*.45)*${Math.abs(wave).toFixed(3)}*smoothstep(1.,-5.,p.z);
 vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vS=aM.yzx;gl_Position=projectionMatrix*viewMatrix*w;}`,fragmentShader:WATER_GLSL(o.fade?0:2)+/* glsl */`varying vec3 vP,vN,vC,vL;varying vec3 vS;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 a=mix(vC,vec3(1.,.97,.9),clamp(vS.x,0.,1.)*.6);
 ${o.shell?`if(vS.z>.5){vec2 q=vL.xz;float d1=9.,d2=9.;vec2 c=vec2(0.);${PLATES.map(p=>`{vec2 e=q-vec2(${p[0].toFixed(3)},${p[1].toFixed(3)});float d=length(e);if(d<d1){d2=d1;d1=d;c=e;}else d2=min(d2,d);}`).join('')}
  float hem=smoothstep(.115,.095,vL.y),seam=1.-smoothstep(.012,.034,d2-d1);float ray=.5+.5*sin(atan(c.y,c.x)*11.);
  vec3 plate=mix(vec3(.60,.25,.075),vec3(.90,.55,.17),smoothstep(.20,.02,d1)*.8+.35*ray*smoothstep(.03,.15,d1));
  float hs=1.-smoothstep(.05,.13,abs(fract(atan(q.y+.06,q.x)*3.183)-.5));plate=mix(plate,mix(vec3(.80,.46,.15),vec3(.98,.83,.52),hs),hem);
  a=mix(plate,vec3(1.,.84,.50),max(seam*(1.-hem),smoothstep(.02,.0,abs(vL.y-.105))*.9));}
 else if(vC.g>vC.r*1.25&&vC.g<.62){float w=texture2D(uTex,vL.xz*.55+vL.y*.2).r;a=mix(a*.86,mix(a,vec3(.86,.96,.72),.62),smoothstep(.12,.42,w));}`:''}
 vec3 l=lightUp(a,n,vP,1.)+a*uUp*.24;
 ${o.fade?`vec3 v=vP-uCam;float w=length(v);vec3 k=exp(-w*vec3(.050,.027,.021)*${o.fade.toFixed(2)});gl_FragColor=vec4(mix(waterTint(v/w),l*.8,k*(1.-smoothstep(62.,92.,w))),1.);`:'gl_FragColor=vec4(inWater(l,vP),1.);'}${FINISH}}`});}

/** Swims round a loop at a given height; writes the mesh's place. */
type Path={x:number;y:number;z:number;rx:number;rz:number;ry:number;speed:number;phase:number;bank:number};
export type Swimmer={x:number;y:number;z:number;yaw:number};
export function createCreatures(U:WaterUniforms,jellies:readonly [number,number,number,number,string][]){
 const group=new T.Group(),kill:{dispose():void}[]=[],one=(shape:Shape,m:T.ShaderMaterial,name:string)=>{const g=shape.geometry(),e=new T.Mesh(g,m);e.name='under-'+name;g.computeBoundingSphere();g.boundingSphere!.radius*=1.3;group.add(e);kill.push(g,m);return e;};
 const turtle=one(turtleShape(),creatureMaterial(U,1.35,.42,0,{shell:true}),'turtle'),manta=one(mantaShape(),creatureMaterial(U,1.35,.85,0),'manta'),whale=one(whaleShape(),creatureMaterial(U,.75,.75,.45,{fade:.62}),'whale');
 const paths:[T.Mesh,Path,number][]=[[turtle,{x:3,y:-3.0,z:11,rx:10,rz:9,ry:.4,speed:.95,phase:2.2,bank:.22},.95]];
 /** Moments on the way down, not wallpaper: a manta comes from behind you and glides on ahead; a whale crosses far out in the blue. */
 type Pass={m:T.Mesh;s:number;speed:number;len:number;wait:number;t:number;x:number;y:number;z:number;yaw:number;turn:number;ready(d:Swimmer):boolean;from(d:Swimmer,p:Pass):void};
 const passes:Pass[]=[
  {m:manta,s:1.35,speed:6.0,len:20,wait:30,t:-1,x:0,y:0,z:0,yaw:0,turn:0,ready:d=>d.y<-5.4&&d.z>20,from(d,p){const c=Math.cos(d.yaw),n=Math.sin(d.yaw),side=d.x>-8?-1:1;p.yaw=d.yaw-side*.16;p.turn=side*.035;p.x=d.x-n*9-c*side*5.2;p.z=d.z-c*9+n*side*5.2;p.y=Math.min(-2.2,d.y+3.1);}},
  {m:whale,s:1.7,speed:6,len:30,wait:50,t:-1,x:0,y:0,z:0,yaw:0,turn:0,ready:d=>d.y<-8.5&&Math.cos(d.yaw)>-.2&&d.z>30,from(d,p){const c=Math.cos(d.yaw),n=Math.sin(d.yaw);p.yaw=d.yaw+1.75;p.turn=0;p.x=d.x+n*40-c*68;p.z=d.z+c*40+n*68;p.y=Math.min(-6.5,d.y+4.5);}},
 ];for(const p of passes)p.m.visible=false;
 // jellyfish: copies
 const jg=new T.InstancedBufferGeometry();jellyShape().geometry(jg);const n=jellies.length,iJ=new Float32Array(n*4),iC=new Float32Array(n*3);jellies.forEach((j,i)=>{iJ.set(j.slice(0,4) as number[],i*4);const c=new T.Color(j[4]);iC.set([c.r,c.g,c.b],i*3);});jg.setAttribute('iJ',new T.InstancedBufferAttribute(iJ,4));jg.setAttribute('iC',new T.InstancedBufferAttribute(iC,3));jg.instanceCount=n;
 const jm=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:/* glsl */`attribute vec4 aM,iJ;attribute vec3 iC;uniform float uTime;uniform vec3 uCam;varying vec3 vP,vN,vC;varying float vT;
void main(){float ph=iJ.x*1.7+iJ.z,b=sin(uTime*1.7+ph),k=aM.w;vec3 p=position;float bell=step(-.09,p.y);p.xz*=1.+.13*b*(bell>.5?1.-p.y*1.6:.5);p.y*=1.-.12*b*bell;float hang=max(0.,-p.y);p.x+=sin(uTime*1.2+ph+hang*3.)*.16*hang;p.z+=cos(uTime*.9+ph+hang*2.4)*.13*hang;
 vec3 o=iJ.xyz+vec3(sin(uTime*.13+ph)*1.6,sin(uTime*.31+ph)*.9-cos(uTime*1.7+ph)*.07,cos(uTime*.11+ph*2.)*1.6);vP=o+p*iJ.w;vN=normal;vC=iC;vT=aM.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
 fragmentShader:WATER_GLSL(0)+/* glsl */`varying vec3 vP,vN,vC;varying float vT;void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);float r=1.-abs(dot(n,v));vec3 c=vC*(.42+.95*r*r+vT*.35)+vec3(.10,.12,.16)*r;gl_FragColor=vec4(inWater(c,vP),1.);${FINISH}}`});
 const jm1=new T.Mesh(jg,jm);jm1.frustumCulled=false;jm1.name='under-jellies';jm1.visible=n>0;group.add(jm1);kill.push(jg,jm);
 const e=new T.Euler(0,0,0,'YXZ');
 return{group,turtle,manta,whale,passes,
  /** The jellyfish stand over the floor: again when more of it is here. */
  settle(j:readonly (readonly [number,number,number,number,string])[]){j.forEach((q,i)=>{iJ[i*4+1]=q[1];});jg.getAttribute('iJ').needsUpdate=true;},
  frame(t:number,diver:Swimmer,dt=0){
   for(const p of passes){if(p.t<0){p.t=Math.min(-.001,p.t+dt);if(p.t>-.01&&dt>0&&p.ready(diver)){p.t=0;p.from(diver,p);p.m.visible=true;p.m.scale.setScalar(p.s);}continue;}
    p.t+=dt;if(p.t>p.len){p.t=-p.wait;p.m.visible=false;continue;}
    p.yaw+=p.turn*dt;p.x+=Math.sin(p.yaw)*p.speed*dt;p.z+=Math.cos(p.yaw)*p.speed*dt;p.m.position.set(p.x,p.y+.5*Math.sin(p.t*.5),p.z);e.set(-.07*Math.cos(p.t*.5),p.yaw,-p.turn*6);p.m.quaternion.setFromEuler(e);}
   for(const [m,p,s] of paths){const w=p.speed/((p.rx+p.rz)/2),a=p.phase+t*w,x=p.x+Math.cos(a)*p.rx,z=p.z+Math.sin(a)*p.rz,y=p.y+Math.sin(a*2.3)*p.ry,vx=-Math.sin(a)*p.rx,vz=Math.cos(a)*p.rz,vy=Math.cos(a*2.3)*2.3*p.ry,l=Math.hypot(vx,vz);
    m.position.set(x,y,z);const near=Math.max(0,1-Math.hypot(x-diver.x,y-diver.y,z-diver.z)/3.2);m.position.y+=near*1.1;e.set(-Math.atan2(vy,l),Math.atan2(vx,vz),p.bank*(1+near));m.quaternion.setFromEuler(e);m.scale.setScalar(s);}},
  dispose(){kill.forEach(k=>k.dispose());}};}
