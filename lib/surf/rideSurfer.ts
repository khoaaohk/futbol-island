/** What you see of the ride: the bean on its board, the wake it cuts into the wave and the spray of its turns. No textures but one small deck picture. */
import * as T from 'three';
import {BOARD,DECK,createSurferPose} from './ridePose';
import {TROUGH_T,dOfZ,stageOf,tTop,waveAt,wavePoint} from './waveShape';
import type {RideSim} from './rideSim';
import {TRICK} from './rideTricks';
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

const WAKE=60,LIFE=3.2,DROPS=230;
/** Water in the air: one instanced quad per drop, drawn out along its flight and lit from above, or (soft = 1) a puff of fine mist. One draw. */
const DROP_VERT=`attribute vec3 at,way;attribute vec3 look;varying vec2 q;varying vec2 k;varying float n,long_;uniform float mistTop;
void main(){vec4 p=viewMatrix*vec4(at,1.);vec3 v=(viewMatrix*vec4(way,0.)).xyz;float soft=look.y,s=look.x*smoothstep(.35,1.5,-p.z),l=length(v.xy);vec2 ax=l>.3?v.xy/l:vec2(0.,1.);
 float draw=mix(1.+min(l*.26,2.6),1.,soft);s=min(s,mix(.018,.6,soft)*-p.z);p.xy+=ax*position.y*s*draw+vec2(ax.y,-ax.x)*position.x*s*mix(.8,1.,soft);
 long_=draw;q=position.xy;k=vec2(soft,look.z);n=ax.y*position.y-ax.x*position.x;gl_Position=projectionMatrix*p;}`;
const DROP_FRAG=`varying vec2 q;varying vec2 k;varying float n,long_;uniform vec3 foam,shade,sun;
void main(){// a drop is round at both ends however long its flight draws it
 vec2 e=vec2(q.x,max(0.,abs(q.y)*long_-(long_-1.)));float r=dot(e,e);if(r>1.)discard;float a;vec3 c;
 if(k.x>.5){float lump=.75+.25*sin(q.x*5.+k.y*40.)*sin(q.y*4.+k.y*70.);a=(1.-r)*(1.-r)*.24*lump*min(1.,k.y*2.2);c=mix(foam,sun,.35);}
 else{// a drop is a little lens: bright rim on top, the sea's colour inside
  c=mix(shade,foam,smoothstep(-.55,.45,n+.25*r));a=(.95-.35*smoothstep(.55,1.,r))*smoothstep(0.,.22,k.y);}
 gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;
export type Water={foam:T.Color;shade:T.Color;sun:T.Color};
/** How the board lies on the water: its own slope, stood up a little so a steep wall still reads as riding. */
export function boardFrame(s:Pick<State,'normal'|'nose'>,tilt:number,out:T.Quaternion){bn.set(s.normal.x,s.normal.y,s.normal.z);bf.set(s.nose.x,s.nose.y,s.nose.z);bn.lerp(bu.set(0,1,0),tilt).addScaledVector(bf,-bn.dot(bf)).normalize();br.crossVectors(bn,bf);return out.setFromRotationMatrix(bm.makeBasis(br,bn,bf));}
/** Tricks on top of that: turned round the board's up (a slide along the lip puts it across), flipped round the middle of the body. `up` = where the sky is for the body (it leans with the wave, not with the flip). */
export function trickFrame(s:Pick<State,'air'|'slide'|'spec'|'phase'>,q:T.Quaternion,pos:T.Vector3,up:T.Vector3){const a=s.air,yaw=a.spin-s.spec.dir*.95*s.slide;if(yaw)q.multiply(bq.setFromAxisAngle(BY,yaw));if(a.spin&&s.phase!=='air')pos.add(bu.set(0,.1*Math.abs(Math.sin(a.spin)),0).applyQuaternion(q));up.set(0,1,0).applyQuaternion(bq.copy(q).invert());
 if(a.flip){pos.add(bu.set(0,TRICK.pivot,0).applyQuaternion(q));q.multiply(bq.setFromAxisAngle(BX,a.flip));pos.sub(bu.set(0,TRICK.pivot,0).applyQuaternion(q));}}
/** Which way the body straightens up; never jumps, also on a wall that hangs over. */
export const rollOf=(up:T.Vector3)=>clamp(Math.asin(clamp(-up.x,-1,1)),-1.25,1.25);
const BX=new T.Vector3(1,0,0),BY=new T.Vector3(0,1,0),bq=new T.Quaternion();
const bn=new T.Vector3(),bf=new T.Vector3(),br=new T.Vector3(),bu=new T.Vector3(),bm=new T.Matrix4();
export function createSurfer(rigRoot:T.Object3D,colours:BoardColours=DEFAULT_BOARD,water:Water={foam:new T.Color('#ffffff'),shade:new T.Color('#8fcfe6'),sun:new T.Color('#fff3cf')}){
 const root=new T.Group(),mount=new T.Group();root.name='surfer';mount.name='surfer-mount';root.add(mount);mount.add(rigRoot);rigRoot.position.set(0,0,0);rigRoot.rotation.set(0,0,0);
 const pose=createSurferPose(rigRoot);
 const board=new T.Mesh(boardGeometry(),new T.MeshStandardMaterial({map:boardPicture(colours),roughness:.38}));board.name='surfboard';mount.add(board);
 const weed=new T.Mesh(new T.TorusGeometry(.17,.035,5,12,4.2),new T.MeshStandardMaterial({color:'#4d8f5b',roughness:.8}));weed.name='seaweed';weed.rotation.set(1.35,0,.6);weed.position.set(0,.16,0);weed.visible=false;pose.joints.head.add(weed);
 const hidden=['bean-body','bean-hair','bean-hat'].map(n=>rigRoot.getObjectByName(n)).filter(Boolean) as T.Object3D[],shown=hidden.map(()=>true);let eyes=false;
 // the wake: a ribbon that stays with the water, so it climbs the face behind you
 const wz=new Float32Array(WAKE),wt=new Float32Array(WAKE),wa=new Float32Array(WAKE).fill(9),ws=new Float32Array(WAKE),gapped=new Uint8Array(WAKE),wp=new Float32Array(WAKE*6),wc=new Float32Array(WAKE*2),wg=new T.BufferGeometry();
 wg.setAttribute('position',new T.BufferAttribute(wp,3).setUsage(T.DynamicDrawUsage));wg.setAttribute('fade',new T.BufferAttribute(wc,1).setUsage(T.DynamicDrawUsage));{const i:number[]=[];for(let k=0;k<WAKE-1;k++)i.push(k*2,k*2+1,k*2+2,k*2+1,k*2+3,k*2+2);wg.setIndex(i);}
 const wake=new T.Mesh(wg,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:'attribute float fade;varying float f,c,l;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=fade*smoothstep(1.6,4.2,-p.z);c=float(gl_VertexID%2)*2.-1.;l=position.z;gl_Position=projectionMatrix*p;}',fragmentShader:'varying float f,c,l;void main(){float w=sin(l*5.1+3.*c)*.5+sin(l*11.7-5.*c)*.3+sin(l*2.3)*.35,core=1.-smoothstep(.25,.95,abs(c)+.18*w),a=smoothstep(.12,.42,f*core*(1.+.45*w));if(a<.02)discard;gl_FragColor=vec4(mix(vec3(.72,.92,.97),vec3(1.),smoothstep(.2,.7,f*core)),a*.88);\n#include <colorspace_fragment>\n}'}));wake.frustumCulled=false;wake.name='surf-wake';wake.renderOrder=3;root.add(wake);
 // drops
 const dp=new Float32Array(DROPS*3),dv=new Float32Array(DROPS*3),dk=new Float32Array(DROPS*3),dl=new Float32Array(DROPS),dt0=new Float32Array(DROPS),ds=new Float32Array(DROPS),dg=new T.InstancedBufferGeometry();
 dg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));dg.setIndex([0,1,2,0,2,3]);dg.instanceCount=DROPS;
 const ia=(n:string,a:Float32Array)=>{const k=new T.InstancedBufferAttribute(a,3).setUsage(T.DynamicDrawUsage);dg.setAttribute(n,k);return k;},aAt=ia('at',dp),aWay=ia('way',dv),aLook=ia('look',dk);
 const drops=new T.Mesh(dg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{foam:{value:water.foam},shade:{value:water.shade},sun:{value:water.sun}},vertexShader:DROP_VERT.replace('uniform float mistTop;',''),fragmentShader:DROP_FRAG}));drops.frustumCulled=false;drops.name='surf-spray';drops.renderOrder=4;root.add(drops);
 // where you come down: a soft shadow with a ring on the water, only while you fly
 const mark=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{k:{value:0}},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform float k;void main(){float r=length(q),w=fwidth(r)*1.5,e=abs(r-mix(.92,.55,k));float ring=1.-smoothstep(.05,.05+w,e),sh=(1.-smoothstep(.1,.6,r))*.34;gl_FragColor=mix(vec4(.02,.16,.24,sh),vec4(1.,.97,.86,.92),ring);\n#include <colorspace_fragment>\n}'}));mark.visible=false;mark.name='surf-landing';mark.renderOrder=2;root.add(mark);
 let flown=0,head=0,next=0,since=0,due=0,seed=1,wave=-1;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
 const w=wavePoint(),n=new T.Vector3(),f=new T.Vector3(),r=new T.Vector3(),up=new T.Vector3(),q=new T.Quaternion(),turn=new T.Quaternion(),AX=new T.Vector3(.3,.2,1).normalize(),AZ=new T.Vector3(0,0,1),tilt={v:0};
 const spray=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number)=>{const i=next;next=(next+1)%DROPS;dp[i*3]=x;dp[i*3+1]=y;dp[i*3+2]=z;dv[i*3]=vx;dv[i*3+1]=vy;dv[i*3+2]=vz;dl[i]=dt0[i]=.45+rnd()*.5;ds[i]=size;dk[i*3+1]=0;};
 /** A puff of fine mist: grows, thins, hardly falls. */
 const mist=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number)=>{spray(x,y,z,vx,vy,vz,size);const i=(next+DROPS-1)%DROPS;dl[i]=dt0[i]=life;dk[i*3+1]=1;};
 const burst=(s:State,count:number,force:number)=>{for(let i=0;i<count;i++)spray(s.pos.x+(rnd()-.5)*.8,s.pos.y+.1,s.pos.z+(rnd()-.5)*1.2,(rnd()-.35)*force,(.5+rnd())*force,(rnd()-.5)*force,.025+rnd()*rnd()*.08);};
 /** The breath of the tunnel as it lets you go: mist and drops shot past you out of the mouth. `k` 0..1 = how long you were in. */
 const spit=(s:State,k:number)=>{const d=s.spec.dir,H=s.spec.H,run=s.v;
  for(let i=0;i<110+60*k;i++){const a=rnd()*6.28,q=(.35+.65*rnd())*H*.42;spray(H*.5+Math.cos(a)*q,H*.48+Math.sin(a)*q*.85,s.pos.z-d*(.6+rnd()*2.6),Math.cos(a)*(1+2*rnd()),Math.sin(a)*1.6+1.5*rnd(),d*(run+1.5+rnd()*(5+4*k)),.007+rnd()*rnd()*.022);}
  for(let i=0;i<12+8*k;i++){const a=rnd()*6.28,q=(.4+.6*rnd())*H*.42;mist(H*.5+Math.cos(a)*q,H*.5+Math.sin(a)*q*.8,s.pos.z-d*(.8+rnd()*2.4),Math.cos(a)*1.1,Math.sin(a)*.7+.5,d*(run+.6+rnd()*(3+2*k)),.35+rnd()*.5,.9+rnd()*.7);}};
 /** A fan of water thrown off the top or up by a landing. */
 const fan=(s:State,count:number,force:number)=>{for(let i=0;i<count;i++){const u=rnd(),a=(u-.5)*2.6;spray(s.pos.x-s.nose.x*.6+(rnd()-.5)*.3,s.pos.y+.08,s.pos.z-s.nose.z*.6+(rnd()-.5)*.5,-Math.cos(a)*force*(.25+.4*rnd())+s.normal.x*force*.35,force*(.55+.6*rnd()),Math.sin(a)*force*.8+s.spec.dir*s.v*.45,.01+rnd()*rnd()*.045);if(i%6===0)mist(s.pos.x-s.nose.x*.7,s.pos.y+.25,s.pos.z-s.nose.z*.7,-.5-rnd(),force*(.3+.3*rnd()),(rnd()-.5)*force*.9+s.spec.dir*s.v*.45,.22+rnd()*.34,.8);}};
 return{root,pose,board,burst,spit,fan,spray,
  update(s:State,dt:number,reduced:boolean,first:number){
   dt=Math.min(dt,.05);const dir=s.spec.dir,riding=s.phase==='ride'||s.phase==='popup'||s.phase==='kickout'||s.phase==='lift'||s.phase==='air';
   tilt.v+=((riding?.3:0)-tilt.v)*(1-Math.exp(-dt*6));
   boardFrame(s,tilt.v,q);n.copy(bn);f.copy(bf);
   mark.visible=s.phase==='air'&&s.airU<.98;if(mark.visible){const L=s.landing;mark.position.set(L.x+L.nx*.05,L.y+L.ny*.05,L.z);mark.quaternion.setFromUnitVectors(AZ,up.set(L.nx,L.ny,L.nz));mark.scale.setScalar(.62);(mark.material as T.ShaderMaterial).uniforms.k.value=s.airU;}
   if(riding)q.multiply(turn.setFromAxisAngle(AZ,pose.lean*.62));
   mount.position.set(s.pos.x,s.pos.y,s.pos.z);if(riding||s.phase==='fall')trickFrame(s,q,mount.position,up);else up.set(0,1,0).applyQuaternion(turn.copy(q).invert());mount.quaternion.copy(q);
   pose.update(s,dt,dir,rollOf(up),clamp(Math.atan2(up.z,Math.max(.2,up.y)),-.9,.9),reduced);
   // falls: the bean turns over like a soft toy, the board hops away and comes back by its leash
   if(s.phase==='fall'){const u=s.pt,a=reduced?.6:u*7.4;rigRoot.quaternion.setFromAxisAngle(AX,-dir*a);r.set(0,.75,0).applyQuaternion(rigRoot.quaternion);rigRoot.position.set(-r.x,.55-r.y+.5*Math.sin(Math.min(1,u/.8)*Math.PI),-r.z);
    board.position.set(dir*1.1*Math.min(1,u*2),.15+.9*Math.sin(Math.min(1,u/.9)*Math.PI),-.9*u*dir);board.quaternion.setFromAxisAngle(AZ,reduced?.5:u*4.2);}
   else{rigRoot.position.set(0,0,0);rigRoot.quaternion.identity();board.position.set(0,0,0);board.quaternion.identity();}
   weed.visible=s.phase==='back'&&s.pt<2.1;
   const e=first>.55;if(e!==eyes){eyes=e;hidden.forEach((o,i)=>{if(e){shown[i]=o.visible;o.visible=false;}else o.visible=shown[i];});}
   // wake
   if(s.waveNo!==wave){wave=s.waveNo;wa.fill(9);}
   since+=dt;if(riding&&s.phase!=='lift'&&s.phase!=='air'&&since>.053){since=0;head=(head+1)%WAKE;wz[head]=s.pos.z-dir*.55;wt[head]=s.t;wa[head]=0;ws[head]=.75+.5*clamp(s.v/s.spec.peelSpeed-.7,0,1)+.5*s.carve;gapped[head]=flown;flown=0;}if(s.phase==='air')flown=1;
   for(let k=0;k<WAKE;k++){const i=(head-k+WAKE)%WAKE,o=k*2;wa[i]+=dt;const D=dOfZ(wz[i],s.waveTime,s.spec),b=stageOf(D,s.spec.tunnelLen);wt[i]=Math.max(tTop(b)-.02,wt[i]-dt*.055*(wt[i]>TROUGH_T?1.4:1));
    waveAt(D,wt[i],s.waveTime,s.spec,w);const wide=(.06+.2*Math.min(1,wa[i]*1.1)+.05*wa[i])*ws[i],fade=riding&&wa[i]<LIFE?Math.pow(1-wa[i]/LIFE,1.2)*Math.min(1,k/2+.35)*clamp((D+1.3)/.5,0,1)*(gapped[i]?0:1):0;
    for(let e2=0;e2<2;e2++){const sd=e2?wide:-wide,j=(o+e2)*3;wp[j]=w.pos.x+w.tangent.x*sd+w.normal.x*.035;wp[j+1]=w.pos.y+w.tangent.y*sd+w.normal.y*.035;wp[j+2]=w.pos.z+w.normal.z*.035;wc[o+e2]=fade;}}
   wg.attributes.position.needsUpdate=true;wg.attributes.fade.needsUpdate=true;wake.visible=riding&&(s.phase!=='kickout'||s.pt<.7);
   // spray: off the tail, to the outside of the turn, more the harder you turn
   if(riding&&s.phase!=='lift'&&s.phase!=='air'){due+=dt*(5+90*Math.pow(s.carve,1.5)+26*clamp(s.v/s.spec.peelSpeed-.75,0,1)+40*s.slide)*(reduced?.4:1);const side=s.thRate>0?1:-1;
    while(due>1){due--;const p=1.2+4.2*s.carve*(.4+rnd()*.6);r.crossVectors(n,f);const out=side*dir*(.5+rnd()*.6);
     spray(s.pos.x-f.x*.75+(rnd()-.5)*.16,s.pos.y-f.y*.75+.03,s.pos.z-f.z*.75+(rnd()-.5)*.16,r.x*p*out+n.x*p*.7-f.x*1.6,Math.abs(r.y*p*out)*.4+n.y*p*.55+.5,r.z*p*out-f.z*1.6,.02+rnd()*rnd()*.05*(1+s.carve));}}
   else if(s.phase==='air'&&s.pt<.4&&!reduced){due+=dt*90*(1-s.pt/.4);while(due>1){due--;spray(s.pos.x-f.x*.7+(rnd()-.5)*.3,s.pos.y-f.y*.7,s.pos.z-f.z*.7+(rnd()-.5)*.3,(rnd()-.5)*1.6,1+rnd()*2,dir*s.v*.7+(rnd()-.5)*1.6,.015+rnd()*rnd()*.045);}}// water running off the board
   else if(s.phase==='paddle'&&s.paddling>.4){due+=dt*16;while(due>1){due--;const sd=rnd()<.5?-1:1;spray(s.pos.x+sd*.4*s.nose.z,s.pos.y+.05,s.pos.z-sd*.4*s.nose.x,(rnd()-.5)*.8,1+rnd(),(rnd()-.5)*.8,.018+rnd()*.03);}}
   else if(s.phase==='fall'){due+=dt*70;while(due>1){due--;spray(s.pos.x+(rnd()-.5)*1.6,s.pos.y+rnd()*.5,s.pos.z+(rnd()-.5)*1.6,(rnd()-.3)*3,1.5+rnd()*2.6,(rnd()-.5)*3,.03+rnd()*rnd()*.1);}}
   // the foam behind you: it spits past before it takes you
   if(s.foamNear>.05&&s.phase==='ride'){due+=dt*70*s.foamNear;while(due>1){due--;const a=rnd()*6.28,q=.5+rnd()*.9;spray(s.pos.x+.7+Math.cos(a)*q,s.pos.y+.6+Math.sin(a)*q*.8,s.pos.z-dir*(1.1+rnd()),(rnd()-.5)*1.4,(rnd()-.2)*1.6,dir*(5+rnd()*5),.02+rnd()*rnd()*.07);}}
   for(let i=0;i<DROPS;i++){const o=i*3;if(dl[i]<=0){dk[o]=0;continue;}dl[i]-=dt;const soft=dk[o+1]>.5,slow=soft?1-dt*1.1:1-dt*.25;dv[o]*=slow;dv[o+2]*=slow;dv[o+1]-=(soft?.9:8.6)*dt;dp[o]+=dv[o]*dt;dp[o+1]+=dv[o+1]*dt;dp[o+2]+=dv[o+2]*dt;const left=Math.max(0,dl[i]/dt0[i]);dk[o+2]=left;dk[o]=dl[i]<=0?0:soft?ds[i]*(1.9-.9*left):ds[i];}
   aAt.needsUpdate=aWay.needsUpdate=aLook.needsUpdate=true;
  },
  dispose(){root.removeFromParent();for(const o of [board,wake,drops,mark,weed]){o.geometry.dispose();const k=o.material as T.Material&{map?:T.Texture};k.map?.dispose();k.dispose();}},
 };
}
