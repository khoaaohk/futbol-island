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
/** One closed body: deck and underside meet in a round rail, at the point of the nose and along the squared-off tail. Three fins stand under it. */
export function boardGeometry(rows=20,cols=8){
 const pos:number[]=[],uv:number[]=[],index:number[]=[],L=BOARD.length,ends=[0,.008,.028,.07],at:number[]=[];
 for(const e of ends)at.push(e/L);for(let r=1;r<rows-5;r++)at.push(ends[3]/L+(1-(ends[3]+.09)/L)*r/(rows-5));for(const e of [.09,.04,.012,0])at.push(1-e/L);
 const last=at.length-1,wide=(u:number,r:number)=>r===last?0:outline(Math.max(u,.035))*BOARD.width/2*([.8,.92,.98][r]??1),full=(u:number,r:number)=>r===0||r===last?0:Math.min(1,Math.pow(Math.min(u*L/.07,(1-u)*L/.16,1),.5));
 for(const side of [1,-1])at.forEach((u,r)=>{const hw=wide(u,r),k=full(u,r);for(let c=0;c<=cols;c++){const a=c===0?-1:c===cols?1:Math.sin((c/cols-.5)*Math.PI),round=Math.pow(Math.max(0,1-Math.pow(Math.abs(a),3)),.5);
   pos.push(a*hw,DECK-BOARD.thick/2+rocker(u)+side*BOARD.thick/2*round*k,(u-.5)*L);uv.push(side>0?(a*hw/BOARD.width+.5)*.5:.5+(a*hw/BOARD.width+.5)*.5,u);}});
 const w=cols+1,n=(last+1)*w;for(let s=0;s<2;s++)for(let r=0;r<last;r++)for(let c=0;c<cols;c++){const i=s*n+r*w+c,j=i+w,end=r===last-1;if(s===0){index.push(i,j,i+1);if(!end)index.push(i+1,j,j+1);}else{index.push(i,i+1,j);if(!end)index.push(i+1,j+1,j);}}
 const body=pos.length/3;
 // swept back, dark, big enough to read in a jump
 for(const [x,z,h] of [[0,-.84,.23],[-.16,-.64,.17],[.16,-.64,.17]] as const){const i=pos.length/3,y=DECK-BOARD.thick*.8;for(const [fx,fy,fz] of [[-.012,0,.13],[-.012,0,-.07],[-.003,-h,-.13],[.012,0,.13],[.012,0,-.07],[.003,-h,-.13]]){pos.push(x+fx,fy+y,z+fz);uv.push(.75,1-150/512);}index.push(i,i+1,i+2,i+3,i+5,i+4,i,i+2,i+3,i+3,i+2,i+5,i+1,i+4,i+2,i+4,i+5,i+2);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();g.userData.body=body;
 // deck and underside have their own picture, so the rail is there twice: one round normal for both
 const N=g.getAttribute('normal'),seen=new Map<string,number[]>();for(let i=0;i<body;i++){const k=[0,1,2].map(q=>Math.round(pos[i*3+q]*1e5)).join();const same=seen.get(k);if(same)same.push(i);else seen.set(k,[i]);}
 seen.forEach(same=>{if(same.length>1){let x=0,y=0,z=0;for(const i of same){x+=N.getX(i);y+=N.getY(i);z+=N.getZ(i);}const l=Math.hypot(x,y,z);if(l<.2){x=y=0;z=-1;}const m=1/Math.hypot(x,y,z);for(const i of same)N.setXYZ(i,x*m,y*m,z*m);}});
 return g;}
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

const DROPS=260;
/** Water in the air: one instanced quad per drop, drawn out along its flight and lit from above, or (soft = 1) a puff of fine mist. One draw. */
const DROP_VERT=`attribute vec3 at,way;attribute vec3 look;varying vec2 q;varying vec2 k;varying float n,long_;uniform float mistTop;
void main(){vec4 p=viewMatrix*vec4(at,1.);vec3 v=(viewMatrix*vec4(way,0.)).xyz;float soft=look.y,s=look.x*smoothstep(mix(2.,.35,soft),mix(5.5,1.5,soft),-p.z),l=length(v.xy);vec2 ax=l>.3?v.xy/l:vec2(0.,1.);
 float draw=mix(1.+min(l*.26,2.6),1.,soft);s=min(s,mix(.006,.6,soft)*-p.z);p.xy+=ax*position.y*s*draw+vec2(ax.y,-ax.x)*position.x*s*mix(.8,1.,soft);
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
/** Tricks on top of that: turned round the board's up (a slide along the lip puts it across), flipped backwards over the board's long side round the middle of the body (the surfer stands sideways: that IS a backflip, and from behind you see bean and board side by side, never only the board's belly). `up` = where the sky is for the body (it leans with the wave, not with the flip). */
export function trickFrame(s:Pick<State,'air'|'slide'|'spec'|'phase'>,q:T.Quaternion,pos:T.Vector3,up:T.Vector3){const a=s.air,yaw=a.spin-s.spec.dir*.95*s.slide;if(yaw)q.multiply(bq.setFromAxisAngle(BY,yaw));if(a.spin&&s.phase!=='air')pos.add(bu.set(0,.1*Math.abs(Math.sin(a.spin)),0).applyQuaternion(q));up.set(0,1,0).applyQuaternion(bq.copy(q).invert());
 if(a.flip){pos.add(bu.set(0,TRICK.pivot,0).applyQuaternion(q));q.multiply(bq.setFromAxisAngle(BZ,s.spec.dir*a.flip));pos.sub(bu.set(0,TRICK.pivot,0).applyQuaternion(q));}}
/** Which way the body straightens up; never jumps, also on a wall that hangs over. */
export const rollOf=(up:T.Vector3)=>clamp(Math.asin(clamp(-up.x,-1,1)),-1.25,1.25);
export const pitchOf=(up:T.Vector3)=>clamp(Math.asin(clamp(up.z,-1,1)),-.9,.9);
const BZ=new T.Vector3(0,0,1),BY=new T.Vector3(0,1,0),bq=new T.Quaternion();
const bn=new T.Vector3(),bf=new T.Vector3(),br=new T.Vector3(),bu=new T.Vector3(),bm=new T.Matrix4();
export function createSurfer(rigRoot:T.Object3D,colours:BoardColours=DEFAULT_BOARD,water:Water={foam:new T.Color('#ffffff'),shade:new T.Color('#8fcfe6'),sun:new T.Color('#fff3cf')}){
 const root=new T.Group(),mount=new T.Group();root.name='surfer';mount.name='surfer-mount';root.add(mount);mount.add(rigRoot);rigRoot.position.set(0,0,0);rigRoot.rotation.set(0,0,0);
 const pose=createSurferPose(rigRoot);
 const board=new T.Mesh(boardGeometry(),new T.MeshStandardMaterial({map:boardPicture(colours),roughness:.38,emissive:'#ffffff',emissiveIntensity:.24}));board.material.emissiveMap=board.material.map;/* the underside keeps its colours in a jump, against the sky */board.name='surfboard';mount.add(board);
 const weed=new T.Mesh(new T.TorusGeometry(.17,.035,5,12,4.2),new T.MeshStandardMaterial({color:'#4d8f5b',roughness:.8}));weed.name='seaweed';weed.rotation.set(1.35,0,.6);weed.position.set(0,.16,0);weed.visible=false;pose.joints.head.add(weed);
 /** With the lens at your own eyes nothing of your head may be in the picture, whatever you wear: everything but arms and legs goes. */
 const parts:T.Object3D[]=[];rigRoot.traverse(m=>{if((m as T.Mesh).isMesh&&m.name!=='bean-limbs')parts.push(m);});const shown=parts.map(()=>true);let eyes=false;
 // drops
 const dp=new Float32Array(DROPS*3),dv=new Float32Array(DROPS*3),dk=new Float32Array(DROPS*3),dl=new Float32Array(DROPS),dt0=new Float32Array(DROPS),ds=new Float32Array(DROPS),dg=new T.InstancedBufferGeometry();
 dg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));dg.setIndex([0,1,2,0,2,3]);dg.instanceCount=DROPS;
 const ia=(n:string,a:Float32Array)=>{const k=new T.InstancedBufferAttribute(a,3).setUsage(T.DynamicDrawUsage);dg.setAttribute(n,k);return k;},aAt=ia('at',dp),aWay=ia('way',dv),aLook=ia('look',dk);
 const drops=new T.Mesh(dg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{foam:{value:water.foam},shade:{value:water.shade},sun:{value:water.sun}},vertexShader:DROP_VERT.replace('uniform float mistTop;',''),fragmentShader:DROP_FRAG}));drops.frustumCulled=false;drops.name='surf-spray';drops.renderOrder=4;root.add(drops);
 // where you come down: the board's own shadow on the water with a soft neon green line round it (owner, Dec 23) that closes as you fall. Only while you fly.
 const mark=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{k:{value:0}},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;uniform float k;/* a rounded board: below 0 inside */float b(vec2 p,float s){p/=s;float l=length(vec2(p.x/.32,p.y));return(l-1.)*l/max(length(vec2(p.x/.1024,p.y)),.001)*s;}void main(){float s=mix(.93,.62,k),d=b(q,s),e=abs(d),line=1.-smoothstep(.008,.03,e),glow=exp(-e*e*170.),in_=1.-smoothstep(-.05,.01,d),sh=(1.-smoothstep(-.10,.05,b(q,.58)))*.30,a=smoothstep(.0,.14,k)*(1.-smoothstep(.97,1.,max(abs(q.x),abs(q.y))));float g=clamp(line*.45+glow*.30+in_*.07,0.,.62);gl_FragColor=vec4(mix(vec3(.01,.13,.24),mix(vec3(.03,1.,.22),vec3(.45,1.,.55),line*.5),g/max(g+sh*(1.-g),.001)),(g+sh*(1.-g))*a);\n#include <colorspace_fragment>\n}'}));mark.visible=false;mark.name='surf-landing';mark.renderOrder=2;root.add(mark);
 let next=0,due=0,seed=1,big=1;const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
 const w=wavePoint(),n=new T.Vector3(),f=new T.Vector3(),r=new T.Vector3(),up=new T.Vector3(),q=new T.Quaternion(),turn=new T.Quaternion(),AX=new T.Vector3(.3,.2,1).normalize(),AZ=new T.Vector3(0,0,1),tilt={v:0};
 const spray=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number)=>{const i=next;next=(next+1)%DROPS;dp[i*3]=x;dp[i*3+1]=y;dp[i*3+2]=z;dv[i*3]=vx;dv[i*3+1]=vy;dv[i*3+2]=vz;dl[i]=dt0[i]=.45+rnd()*.5;ds[i]=Math.min(size*.6,.022)*big;dk[i*3+1]=0;};
 /** A puff of fine mist: grows, thins, hardly falls. */
 const mist=(x:number,y:number,z:number,vx:number,vy:number,vz:number,size:number,life:number)=>{spray(x,y,z,vx,vy,vz,size);const i=(next+DROPS-1)%DROPS;ds[i]=size*big;dl[i]=dt0[i]=life;dk[i*3+1]=1;};
 const burst=(s:State,count:number,force:number)=>{for(let i=0;i<count;i++)spray(s.pos.x+(rnd()-.5)*.8,s.pos.y+.1,s.pos.z+(rnd()-.5)*1.2,(rnd()-.35)*force,(.5+rnd())*force,(rnd()-.5)*force,.025+rnd()*rnd()*.08);};
 /** The breath of the tunnel as it lets you go: mist and drops shot past you out of the mouth. `k` 0..1 = how long you were in. */
 const spit=(s:State,k:number)=>{const d=s.spec.dir,H=s.spec.H,run=s.v;
  for(let i=0;i<110+60*k;i++){const a=rnd()*6.28,q=(.35+.65*rnd())*H*.42;spray(H*.5+Math.cos(a)*q,H*.48+Math.sin(a)*q*.85,s.pos.z-d*(.6+rnd()*2.6),Math.cos(a)*(1+2*rnd()),Math.sin(a)*1.6+1.5*rnd(),d*(run+1.5+rnd()*(5+4*k)),.007+rnd()*rnd()*.022);}
  for(let i=0;i<12+8*k;i++){const a=rnd()*6.28,q=(.4+.6*rnd())*H*.42;mist(H*.5+Math.cos(a)*q,H*.5+Math.sin(a)*q*.8,s.pos.z-d*(.8+rnd()*2.4),Math.cos(a)*1.1,Math.sin(a)*.7+.5,d*(run+.6+rnd()*(3+2*k)),.35+rnd()*.5,.9+rnd()*.7);}};
 /** A fan of water thrown off the top or up by a landing. */
 const fan=(s:State,count:number,force:number)=>{for(let i=0;i<count*.6;i++){const u=rnd(),a=(u-.5)*2.6;spray(s.pos.x-s.nose.x*.6+(rnd()-.5)*.3,s.pos.y+.08,s.pos.z-s.nose.z*.6+(rnd()-.5)*.5,-Math.cos(a)*force*(.25+.4*rnd())+s.normal.x*force*.35,force*(.55+.6*rnd()),Math.sin(a)*force*.8+s.spec.dir*s.v*.45,.01+rnd()*rnd()*.045);if(i%3===0)mist(s.pos.x-s.nose.x*.7,s.pos.y+.25,s.pos.z-s.nose.z*.7,-.5-rnd(),force*(.3+.3*rnd()),(rnd()-.5)*force*.9+s.spec.dir*s.v*.45,.22+rnd()*.34,.8);}};
 return{root,pose,board,burst,spit,fan,spray,
  update(s:State,dt:number,reduced:boolean,own:boolean/** the lens is at the surfer's own head */){
   dt=Math.min(dt,.05);big=Math.pow(Math.max(1,s.spec.H/2.8),.55);/* seen from further away: bigger drops */const dir=s.spec.dir,riding=s.phase==='ride'||s.phase==='popup'||s.phase==='kickout'||s.phase==='lift'||s.phase==='air';
   tilt.v+=((riding?.3:0)-tilt.v)*(1-Math.exp(-dt*6));
   boardFrame(s,tilt.v,q);n.copy(bn);f.copy(bf);
   mark.visible=s.phase==='air'&&s.airU<.98;if(mark.visible){const L=s.landing;mark.position.set(L.x+L.nx*.05,L.y+L.ny*.05,L.z);up.set(L.nx,L.ny,L.nz);r.set(0,0,dir).addScaledVector(up,-L.nz*dir).normalize();mark.quaternion.setFromRotationMatrix(bm.makeBasis(bu.crossVectors(r,up),r,up));mark.scale.setScalar(.95+.7*(big-1));(mark.material as T.ShaderMaterial).uniforms.k.value=s.airU;}
   if(riding)q.multiply(turn.setFromAxisAngle(AZ,pose.lean*.62));
   mount.position.set(s.pos.x,s.pos.y,s.pos.z);if(riding||s.phase==='fall')trickFrame(s,q,mount.position,up);else up.set(0,1,0).applyQuaternion(turn.copy(q).invert());mount.quaternion.copy(q);
   pose.update(s,dt,dir,rollOf(up),pitchOf(up),reduced,own);
   // falls: the bean turns over like a soft toy, the board hops away and comes back by its leash
   if(s.phase==='fall'){const u=s.pt,a=reduced?.6:u*7.4;rigRoot.quaternion.setFromAxisAngle(AX,-dir*a);r.set(0,.75,0).applyQuaternion(rigRoot.quaternion);rigRoot.position.set(-r.x,.55-r.y+.5*Math.sin(Math.min(1,u/.8)*Math.PI),-r.z);
    board.position.set(dir*1.1*Math.min(1,u*2),.15+.9*Math.sin(Math.min(1,u/.9)*Math.PI),-.9*u*dir);board.quaternion.setFromAxisAngle(AZ,reduced?.5:u*4.2);}
   else{rigRoot.position.set(0,0,0);rigRoot.quaternion.identity();board.position.set(0,0,0);board.quaternion.identity();}
   weed.visible=s.phase==='back'&&s.pt<2.1;
   if(own!==eyes){eyes=own;for(let i=0;i<parts.length;i++)if(own)shown[i]=parts[i].visible;else parts[i].visible=shown[i];}if(eyes)for(let i=0;i<parts.length;i++)parts[i].visible=false;/* a flip turns the board through the lens: not drawn while it is upside down */mount.visible=!eyes||Math.abs(s.air.flip-Math.round(s.air.flip/6.2832)*6.2832)<.35;
   // spray: off the tail, to the outside of the turn, more the harder you turn
   if(riding&&s.phase!=='lift'&&s.phase!=='air'){due+=dt*(4+80*Math.pow(s.carve,1.4)+26*clamp(s.v/s.spec.peelSpeed-.75,0,1)+40*s.slide)*(reduced?.4:1);const side=s.thRate>0?1:-1;
    while(due>1){due--;const p=(1.2+4.6*s.carve*(.4+rnd()*.6))*big;r.crossVectors(n,f);const out=side*dir*(.5+rnd()*.6);
     spray(s.pos.x-f.x*.75+(rnd()-.5)*.16,s.pos.y-f.y*.75+.03,s.pos.z-f.z*.75+(rnd()-.5)*.16,r.x*p*out+n.x*p*.7-f.x*1.6,Math.abs(r.y*p*out)*.4+n.y*p*.55+.5,r.z*p*out-f.z*1.6,.014+rnd()*rnd()*.03*(1+s.carve));if(s.carve>.25&&rnd()<.34)mist(s.pos.x-f.x*.8,s.pos.y-f.y*.8+.1,s.pos.z-f.z*.8,r.x*p*out*.7+n.x*p*.5,n.y*p*.5+.8,r.z*p*out*.7-f.z*1.2,.16+.3*rnd()*s.carve,.55+rnd()*.4);}}
   else if(s.phase==='air'&&s.pt<.4&&!reduced){due+=dt*90*(1-s.pt/.4);while(due>1){due--;spray(s.pos.x-f.x*.7+(rnd()-.5)*.3,s.pos.y-f.y*.7,s.pos.z-f.z*.7+(rnd()-.5)*.3,(rnd()-.5)*1.6,1+rnd()*2,dir*s.v*.7+(rnd()-.5)*1.6,.015+rnd()*rnd()*.045);}}// water running off the board
   else if(s.phase==='paddle'&&s.paddling>.4){due+=dt*16;while(due>1){due--;const sd=rnd()<.5?-1:1;spray(s.pos.x+sd*.4*s.nose.z,s.pos.y+.05,s.pos.z-sd*.4*s.nose.x,(rnd()-.5)*.8,1+rnd(),(rnd()-.5)*.8,.018+rnd()*.03);}}
   else if(s.phase==='fall'){due+=dt*70;while(due>1){due--;spray(s.pos.x+(rnd()-.5)*1.6,s.pos.y+rnd()*.5,s.pos.z+(rnd()-.5)*1.6,(rnd()-.3)*3,1.5+rnd()*2.6,(rnd()-.5)*3,.03+rnd()*rnd()*.1);}}
   // the foam behind you: it spits past before it takes you
   if(s.foamNear>.05&&s.phase==='ride'){due+=dt*70*s.foamNear;while(due>1){due--;const a=rnd()*6.28,q=.5+rnd()*.9;spray(s.pos.x+.7+Math.cos(a)*q,s.pos.y+.6+Math.sin(a)*q*.8,s.pos.z-dir*(1.1+rnd()),(rnd()-.5)*1.4,(rnd()-.2)*1.6,dir*(5+rnd()*5),.02+rnd()*rnd()*.07);}}
   for(let i=0;i<DROPS;i++){const o=i*3;if(dl[i]<=0){dk[o]=0;continue;}dl[i]-=dt;const soft=dk[o+1]>.5,slow=soft?1-dt*1.1:1-dt*.25;dv[o]*=slow;dv[o+2]*=slow;dv[o+1]-=(soft?.9:8.6)*dt;dp[o]+=dv[o]*dt;dp[o+1]+=dv[o+1]*dt;dp[o+2]+=dv[o+2]*dt;const left=Math.max(0,dl[i]/dt0[i]);dk[o+2]=left;dk[o]=dl[i]<=0?0:soft?ds[i]*(1.9-.9*left):ds[i];}
   aAt.needsUpdate=aWay.needsUpdate=aLook.needsUpdate=true;
  },
  dispose(){root.removeFromParent();for(const o of [board,drops,mark,weed]){o.geometry.dispose();const k=o.material as T.Material&{map?:T.Texture};k.map?.dispose();k.dispose();}},
 };
}
