/** What you see of the ride: the bean on its board, the wake it cuts into the wave and the spray of its turns. No textures but one small deck picture. */
import * as T from 'three';
import {BOARD,DECK,createSurferPose} from './ridePose';
import {TROUGH_T,dOfZ,stageOf,tTop,waveAt,wavePoint} from './waveShape';
import type {RideSim} from './rideSim';
type State=RideSim['state'];
export type BoardColours={deck:string;stripe:string;patch:string};
export const DEFAULT_BOARD:BoardColours={deck:'#fff3d6',stripe:'#f0876a',patch:'#1f4638'};
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;

/** The outline: full in front, a soft point at the nose, a cut tail. u 0 tail .. 1 nose, half width 0..1. */
const outline=(u:number)=>Math.pow(clamp(Math.sin(Math.PI*Math.pow(clamp(u*.93+.07,0,1),.86)),0,1),.52);
const rocker=(u:number)=>.17*Math.pow(clamp((u-.55)/.45,0,1),2.2)+.05*Math.pow(clamp((.25-u)/.25,0,1),2);
export function boardGeometry(){
 const rows=22,cols=8,pos:number[]=[],uv:number[]=[],index:number[]=[];
 for(const side of [1,-1])for(let r=0;r<=rows;r++){const u=r/rows,hw=outline(u)*BOARD.width/2*(r===rows?0:1);for(let c=0;c<=cols;c++){const a=c/cols*2-1,round=Math.sqrt(Math.max(0,1-a*a*a*a));
   pos.push(a*hw,DECK-BOARD.thick/2+rocker(u)+side*BOARD.thick/2*round*(side>0?1:.9)*Math.min(1,outline(u)*1.6),(u-.5)*BOARD.length);uv.push(side>0?(a*hw/BOARD.width+.5)*.5:.5+(a*hw/BOARD.width+.5)*.5,u);}}
 const n=(rows+1)*(cols+1);for(let s=0;s<2;s++)for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=s*n+r*(cols+1)+c,j=i+cols+1;if(s===0)index.push(i,j,i+1,i+1,j,j+1);else index.push(i,i+1,j,i+1,j+1,j);}
 // three fins under the tail
 for(const [x,z,h] of [[0,-.86,.17],[-.15,-.68,.12],[.15,-.68,.12]] as const){const i=pos.length/3;for(const [fx,fy,fz] of [[-.008,0,.1],[-.008,0,-.05],[-.004,-h,-.1],[.008,0,.1],[.008,0,-.05],[.004,-h,-.1]]){pos.push(x+fx,fy+.02,z+fz);uv.push(.75,.5);}index.push(i,i+1,i+2,i+3,i+5,i+4,i,i+2,i+3,i+3,i+2,i+5,i+1,i+4,i+2,i+4,i+5,i+2);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g;}
/** Deck (left half) and underside (right half): cream, one stripe, a football's patches round the middle. */
function boardPicture(c:BoardColours){const k=document.createElement('canvas');k.width=256;k.height=512;const g=k.getContext('2d')!;
 const patch=(x:number,y:number,r:number,turn:number)=>{g.beginPath();for(let i=0;i<5;i++){const a=turn+i*Math.PI*.4;g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r*.98);}g.closePath();g.fill();};
 g.fillStyle=c.deck;g.fillRect(0,0,128,512);g.fillStyle=c.stripe;g.fillRect(128,0,128,512);
 g.fillStyle=c.stripe;g.fillRect(0,0,128,92);g.fillRect(0,440,128,72);g.fillRect(58,92,12,348);
 g.fillStyle=c.deck;g.beginPath();g.arc(64,176,47,0,7);g.fill();g.fillStyle=c.patch;patch(64,176,17,-Math.PI/2);g.strokeStyle=c.patch;g.lineWidth=5;g.save();g.beginPath();g.arc(64,176,47,0,7);g.clip();
 for(let i=0;i<5;i++){const a=-Math.PI/2+i*Math.PI*.4;g.beginPath();g.moveTo(64+Math.cos(a)*16,176+Math.sin(a)*16);g.lineTo(64+Math.cos(a)*36,176+Math.sin(a)*36);g.stroke();patch(64+Math.cos(a)*45,176+Math.sin(a)*45,15,a+Math.PI);}
 g.restore();g.beginPath();g.arc(64,176,47,0,7);g.stroke();
 g.fillStyle=c.deck;for(let i=0;i<3;i++)patch(192,150+i*110,22,-Math.PI/2);
 const t=new T.CanvasTexture(k);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}

const WAKE=30,DROPS=110;
export function createSurfer(rigRoot:T.Object3D,colours:BoardColours=DEFAULT_BOARD){
 const root=new T.Group(),mount=new T.Group();root.name='surfer';mount.name='surfer-mount';root.add(mount);mount.add(rigRoot);rigRoot.position.set(0,0,0);rigRoot.rotation.set(0,0,0);
 const pose=createSurferPose(rigRoot);
 const board=new T.Mesh(boardGeometry(),new T.MeshStandardMaterial({map:boardPicture(colours),roughness:.38}));board.name='surfboard';mount.add(board);
 const weed=new T.Mesh(new T.TorusGeometry(.17,.035,5,12,4.2),new T.MeshStandardMaterial({color:'#4d8f5b',roughness:.8}));weed.name='seaweed';weed.rotation.set(1.35,0,.6);weed.position.set(0,.16,0);weed.visible=false;pose.joints.head.add(weed);
 const hidden=['bean-body','bean-hair','bean-hat'].map(n=>rigRoot.getObjectByName(n)).filter(Boolean) as T.Object3D[],shown=hidden.map(()=>true);let eyes=false;
 // the wake: a ribbon that stays with the water, so it climbs the face behind you
 const wz=new Float32Array(WAKE),wt=new Float32Array(WAKE),wa=new Float32Array(WAKE).fill(9),wp=new Float32Array(WAKE*6),wc=new Float32Array(WAKE*2),wg=new T.BufferGeometry();
 wg.setAttribute('position',new T.BufferAttribute(wp,3).setUsage(T.DynamicDrawUsage));wg.setAttribute('fade',new T.BufferAttribute(wc,1).setUsage(T.DynamicDrawUsage));{const i:number[]=[];for(let k=0;k<WAKE-1;k++)i.push(k*2,k*2+1,k*2+2,k*2+1,k*2+3,k*2+2);wg.setIndex(i);}
 const wake=new T.Mesh(wg,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:'attribute float fade;varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=fade*smoothstep(1.6,4.2,-p.z);gl_Position=projectionMatrix*p;}',fragmentShader:'varying float f;void main(){gl_FragColor=vec4(vec3(.96,.99,1.),f*.5);\n#include <colorspace_fragment>\n}'}));wake.frustumCulled=false;wake.name='surf-wake';wake.renderOrder=3;root.add(wake);
 // drops
 const dp=new Float32Array(DROPS*3),dv=new Float32Array(DROPS*3),dl=new Float32Array(DROPS),ds=new Float32Array(DROPS),dg=new T.BufferGeometry();
 dg.setAttribute('position',new T.BufferAttribute(dp,3).setUsage(T.DynamicDrawUsage));dg.setAttribute('size',new T.BufferAttribute(ds,1).setUsage(T.DynamicDrawUsage));
 const scale={value:600},drops=new T.Points(dg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale},vertexShader:'attribute float size;uniform float scale;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(size*scale/max(.4,-p.z),scale*.035)*smoothstep(.5,1.6,-p.z);}',fragmentShader:'void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(.95,.985,1.,.9*(1.-smoothstep(.34,.5,r)));\n#include <colorspace_fragment>\n}'}));drops.frustumCulled=false;drops.name='surf-spray';drops.renderOrder=4;root.add(drops);
 let head=0,next=0,since=0,due=0,seed=1,wave=-1;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
 const w=wavePoint(),n=new T.Vector3(),f=new T.Vector3(),r=new T.Vector3(),up=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),turn=new T.Quaternion(),AX=new T.Vector3(.3,.2,1).normalize(),AZ=new T.Vector3(0,0,1),tilt={v:0};
 const spray=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number)=>{const i=next;next=(next+1)%DROPS;dp[i*3]=x;dp[i*3+1]=y;dp[i*3+2]=z;dv[i*3]=vx;dv[i*3+1]=vy;dv[i*3+2]=vz;dl[i]=.45+rnd()*.5;ds[i]=size;};
 const burst=(s:State,count:number,force:number)=>{for(let i=0;i<count;i++)spray(s.pos.x+(rnd()-.5)*.8,s.pos.y+.1,s.pos.z+(rnd()-.5)*1.2,(rnd()-.35)*force,(.5+rnd())*force,(rnd()-.5)*force,.05+rnd()*.13);};
 return{root,pose,board,burst,
  /** `pixels`: height of the picture in device pixels and the view angle, for the size of the drops. */
  update(s:State,dt:number,reduced:boolean,first:number,pixels=1200,fov=60){
   dt=Math.min(dt,.05);const dir=s.spec.dir,riding=s.phase==='ride'||s.phase==='popup'||s.phase==='kickout'||s.phase==='lift';
   tilt.v+=((riding?.3:0)-tilt.v)*(1-Math.exp(-dt*6));
   n.set(s.normal.x,s.normal.y,s.normal.z);f.set(s.nose.x,s.nose.y,s.nose.z);n.lerp(up.set(0,1,0),tilt.v).addScaledVector(f,-n.dot(f)).normalize();r.crossVectors(n,f);m.makeBasis(r,n,f);q.setFromRotationMatrix(m);
   if(riding)q.multiply(turn.setFromAxisAngle(AZ,pose.lean*.55));
   mount.position.set(s.pos.x,s.pos.y,s.pos.z);mount.quaternion.copy(q);
   up.set(0,1,0).applyQuaternion(turn.copy(q).invert());
   pose.update(s,dt,dir,clamp(Math.atan2(-up.x,up.y),-1.25,1.25),clamp(Math.atan2(up.z,Math.max(.2,up.y)),-.9,.9),reduced);
   // falls: the bean turns over like a soft toy, the board hops away and comes back by its leash
   if(s.phase==='fall'){const u=s.pt,a=reduced?.6:u*7.4;rigRoot.quaternion.setFromAxisAngle(AX,-dir*a);r.set(0,.75,0).applyQuaternion(rigRoot.quaternion);rigRoot.position.set(-r.x,.55-r.y+.5*Math.sin(Math.min(1,u/.8)*Math.PI),-r.z);
    board.position.set(dir*1.1*Math.min(1,u*2),.15+.9*Math.sin(Math.min(1,u/.9)*Math.PI),-.9*u*dir);board.quaternion.setFromAxisAngle(AZ,reduced?.5:u*4.2);}
   else{rigRoot.position.set(0,0,0);rigRoot.quaternion.identity();board.position.set(0,0,0);board.quaternion.identity();}
   weed.visible=s.phase==='back'&&s.pt<2.1;
   const e=first>.55;if(e!==eyes){eyes=e;hidden.forEach((o,i)=>{if(e){shown[i]=o.visible;o.visible=false;}else o.visible=shown[i];});}
   // wake
   if(s.waveNo!==wave){wave=s.waveNo;wa.fill(9);}
   since+=dt;if(riding&&s.phase!=='lift'&&since>.045){since=0;head=(head+1)%WAKE;wz[head]=s.pos.z-dir*.55;wt[head]=s.t;wa[head]=0;}
   for(let k=0;k<WAKE;k++){const i=(head-k+WAKE)%WAKE,o=k*2;wa[i]+=dt;const D=dOfZ(wz[i],s.waveTime,s.spec),b=stageOf(D,s.spec.tunnelLen);wt[i]=Math.max(tTop(b)-.02,wt[i]-dt*.055*(wt[i]>TROUGH_T?1.4:1));
    waveAt(D,wt[i],s.waveTime,s.spec,w);const wide=.05+.13*Math.min(1,wa[i]*1.4),fade=riding&&wa[i]<1.3?Math.pow(1-wa[i]/1.3,1.4)*Math.min(1,k/2+.35):0;
    for(let e2=0;e2<2;e2++){const sd=e2?wide:-wide,j=(o+e2)*3;wp[j]=w.pos.x+w.tangent.x*sd+w.normal.x*.035;wp[j+1]=w.pos.y+w.tangent.y*sd+w.normal.y*.035;wp[j+2]=w.pos.z+w.normal.z*.035;wc[o+e2]=fade;}}
   wg.attributes.position.needsUpdate=true;wg.attributes.fade.needsUpdate=true;wake.visible=riding&&(s.phase!=='kickout'||s.pt<.7);
   // spray: off the tail, to the outside of the turn, more the harder you turn
   if(riding&&s.phase!=='lift'){due+=dt*(5+90*Math.pow(s.carve,1.5)+14*clamp(s.v/8-.6,0,1))*(reduced?.4:1);const side=s.thRate>0?1:-1;
    while(due>1){due--;const p=1.2+4.2*s.carve*(.4+rnd()*.6);r.crossVectors(n,f);const out=side*dir*(.5+rnd()*.6);
     spray(s.pos.x-f.x*.75+(rnd()-.5)*.16,s.pos.y-f.y*.75+.03,s.pos.z-f.z*.75+(rnd()-.5)*.16,r.x*p*out+n.x*p*.7-f.x*1.6,Math.abs(r.y*p*out)*.4+n.y*p*.55+.5,r.z*p*out-f.z*1.6,.035+rnd()*.075*(1+s.carve));}}
   else if(s.phase==='paddle'&&s.paddling>.4){due+=dt*16;while(due>1){due--;const sd=rnd()<.5?-1:1;spray(s.pos.x+sd*.4*s.nose.z,s.pos.y+.05,s.pos.z-sd*.4*s.nose.x,(rnd()-.5)*.8,1+rnd(),(rnd()-.5)*.8,.03+rnd()*.05);}}
   else if(s.phase==='fall'){due+=dt*70;while(due>1){due--;spray(s.pos.x+(rnd()-.5)*1.6,s.pos.y+rnd()*.5,s.pos.z+(rnd()-.5)*1.6,(rnd()-.3)*3,1.5+rnd()*2.6,(rnd()-.5)*3,.08+rnd()*.2);}}
   // the foam behind you: it spits past before it takes you
   if(s.foamNear>.05&&s.phase==='ride'){due+=dt*70*s.foamNear;while(due>1){due--;const a=rnd()*6.28,q=.5+rnd()*.9;spray(s.pos.x+.7+Math.cos(a)*q,s.pos.y+.6+Math.sin(a)*q*.8,s.pos.z-dir*(1.1+rnd()),(rnd()-.5)*1.4,(rnd()-.2)*1.6,dir*(5+rnd()*5),.05+rnd()*.14);}}
   for(let i=0;i<DROPS;i++){if(dl[i]<=0){ds[i]=0;continue;}dl[i]-=dt;dv[i*3+1]-=8*dt;dp[i*3]+=dv[i*3]*dt;dp[i*3+1]+=dv[i*3+1]*dt;dp[i*3+2]+=dv[i*3+2]*dt;if(dl[i]<=0)ds[i]=0;else if(dl[i]<.25)ds[i]*=1-dt*4;}
   scale.value=pixels/2/Math.tan(fov*Math.PI/360);dg.attributes.position.needsUpdate=true;dg.attributes.size.needsUpdate=true;
  },
  dispose(){root.removeFromParent();for(const o of [board,wake,drops,weed]){o.geometry.dispose();const k=o.material as T.Material&{map?:T.Texture};k.map?.dispose();k.dispose();}},
 };
}
