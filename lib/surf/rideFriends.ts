/**
 * What you see of the two friends and the football (rules: rideMates.ts). Everything in ONE draw: each friend is one instance of one small
 * mesh whose parts follow the joints of the island's bean; the joints are moved by the same pose code as the surfer (ridePose.ts), on a
 * skeleton without meshes. No pictures, no shadows, nothing allocated per frame.
 */
import * as T from 'three';
import {CHEST_HEIGHT,LUMBAR_HEIGHT} from '../graphics/spineSurface';
import {MATES,type Mate,type Mates} from './rideMates';
import {boardFrame,boardGeometry} from './rideSurfer';
import {createSurferPose} from './ridePose';
import type {RideSim} from './rideSim';

const JOINTS=['player-chest','player-head','player-pelvis','left-hip','right-hip','left-knee','right-knee','left-ankle','right-ankle','left-shoulder','right-shoulder','left-elbow','right-elbow','left-hand','right-hand'] as const;
const BOARD_PART=JOINTS.length,BALL_PART=BOARD_PART+1,PARTS=BALL_PART+1;
/** What a point is painted with (uTone, per friend) or, from 8 on, the same for everybody. */
const SKIN=0,HAIR=1,SHIRT=2,SHORTS=3,SOCK=4,BOOT=5,DECKC=6,STRIPE=7,EYE=8,WHITE=9,BALL=10;
export const FRIEND_LOOKS=[['#8a5a3c','#241812','#e8524a','#fff4dc','#e8524a','#25313c','#ffe27a','#3d8fbf'],['#f0b48a','#c8702e','#4a78d0','#22345e','#f4f4ee','#7a3fa0','#d6f3e6','#ec7fa6']] as const;

/** The bean's skeleton: the same places as lib/graphics/player.ts, no meshes. */
export function skeleton(){const g=(n:string,p:T.Object3D|null,x=0,y=0,z=0)=>{const o=new T.Object3D();o.name=n;o.position.set(x,y,z);p?.add(o);return o;};
 const root=g('friend',null),pelvis=g('player-pelvis',root),torso=g('armor-torso',pelvis),lumbar=g('player-lumbar',torso,0,LUMBAR_HEIGHT),chest=g('player-chest',lumbar,0,CHEST_HEIGHT-LUMBAR_HEIGHT);g('player-head',chest,0,.69-CHEST_HEIGHT,.005);
 for(const s of [-1,1]){const n=s<0?'left-':'right-',hip=g(n+'hip',pelvis,s*.108),knee=g(n+'knee',hip,0,-.43);g(n+'ankle',knee,0,-.4);const sh=g(n+'shoulder',chest,s*.235,.385-CHEST_HEIGHT),el=g(n+'elbow',sh,0,-.28);g(n+'hand',el,0,-.265);}
 return root;}

function body(){
 const pos:number[]=[],nor:number[]=[],tag:number[]=[],idx:number[]=[],v=new T.Vector3();
 const add=(g:T.BufferGeometry,part:number,tone:number|((x:number,y:number,z:number)=>number))=>{const p=g.attributes.position,n=g.attributes.normal,o=pos.length/3;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));v.set(n.getX(i),n.getY(i),n.getZ(i)).normalize();nor.push(v.x,v.y,v.z);tag.push(part,typeof tone==='number'?tone:tone(p.getX(i),p.getY(i),p.getZ(i)));}
  const k=g.index;if(k)for(let i=0;i<k.count;i++)idx.push(o+k.getX(i));else for(let i=0;i<p.count;i++)idx.push(o+i);g.dispose();};
 const egg=(rings:readonly (readonly [number,number])[],part:number,tone:number,y0:number)=>add(new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y-y0)),14),part,tone);
 // the bean: trousers, shirt, face, hair, one egg cut where the colours change, so every edge is clean (radius, height over the hips)
 egg(EGG.slice(0,3),2,SHORTS,0);egg(EGG.slice(2,7),0,SHIRT,CHEST_HEIGHT);egg(EGG.slice(6,8),1,SKIN,.69);egg([[.215,.62],[.232,.68],...EGG.slice(9)],1,HAIR,.69);
 const ball=(part:number,tone:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,w=8,h=6)=>{const g=new T.SphereGeometry(1,w,h);g.scale(sx,sy,sz);g.translate(x,y,z);add(g,part,tone);};
 // the hair comes down at the back, two eyes and a smile in front (+z)
 ball(1,SKIN,0,-.035,.03,.222,.14,.2,10,7);ball(1,HAIR,0,-.0,-.085,.205,.18,.165,10,7);for(const s of [-1,1]){ball(1,WHITE,s*.078,-.05,.214,.037,.047,.02);ball(1,EYE,s*.076,-.052,.231,.021,.03,.012,7,5);}
 const smile=new T.TorusGeometry(.045,.0085,4,8,Math.PI*.8);smile.rotateZ(Math.PI*1.1);smile.translate(0,-.108,.222);add(smile,1,EYE);
 const tube=(part:number,tone:number,from:number,to:number,a:number,b:number)=>{const g=new T.CylinderGeometry(a,b,from-to,9,1,true);g.translate(0,(from+to)/2,0);add(g,part,tone);};
 for(let i=0;i<2;i++){tube(3+i,SHORTS,-.02,-.2,.106,.098);tube(3+i,SKIN,-.19,-.43,.078,.064);ball(5+i,SKIN,0,0,.004,.066,.068,.066);tube(5+i,SKIN,0,-.14,.066,.06);tube(5+i,SOCK,-.13,-.4,.064,.045);ball(7+i,BOOT,0,-.025,.062,.071,.056,.145,9,6);
  ball(9+i,SHIRT,0,-.05,0,.094,.12,.092,9,6);tube(9+i,SKIN,-.1,-.28,.06,.05);ball(11+i,SKIN,0,0,0,.05,.05,.05,7,5);tube(11+i,SKIN,0,-.255,.05,.036);ball(13+i,SKIN,0,0,0,.043,.063,.042,7,5);}
 const b=boardGeometry();add(b,BOARD_PART,(x,_y,z)=>Math.abs(x)<.04||Math.abs(z)>.72?STRIPE:DECKC);
 ball(BALL_PART,BALL,0,0,0,.13,.13,.13,16,12);
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('tag',new T.Float32BufferAttribute(tag,2));g.setIndex(idx);g.instanceCount=MATES;return g;}
/** The egg from below: [radius, height over the hips]. */
const EGG:readonly (readonly [number,number])[]=[[0,-.13],[.13,-.115],[.222,-.03],[.25,.1],[.26,.24],[.258,.38],[.246,.5],[.236,.58],[.252,.6],[.226,.74],[.16,.87],[.075,.94],[0,.955]];

const VERT=`attribute vec2 tag;uniform mat4 uPart[${PARTS*MATES}];uniform vec3 uTone[${8*MATES}];varying vec3 vC,vN,vL;varying float vB;
void main(){int part=int(tag.x+.5),tone=int(tag.y+.5);mat4 m=uPart[gl_InstanceID*${PARTS}+part];vC=tone<8?uTone[gl_InstanceID*8+tone]:tone==8?vec3(.02,.02,.03):vec3(.93);vB=tone==10?1.:0.;vL=position;
 vN=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);}`;
const FRAG=`varying vec3 vC,vN,vL;varying float vB;uniform vec3 uSunDir,uSunCol2,uSkyCol,uGround;
const float P=1.618034;
float patch_(vec3 d){d=abs(d);float a=max(max(dot(d,normalize(vec3(0.,1.,P))),dot(d,normalize(vec3(1.,P,0.)))),dot(d,normalize(vec3(P,0.,1.))));float w=fwidth(a)+.002;return smoothstep(.945-w,.945+w,a);}
void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),c=vC;if(vB>.5)c=mix(c,vec3(.045,.05,.07),patch_(normalize(vL)));
 vec3 light=mix(uGround,uSkyCol,n.y*.5+.5)+uSunCol2*max(dot(n,uSunDir),0.);gl_FragColor=vec4(c*light,1.);
 #include <colorspace_fragment>
}`;

export function createFriends(light:{sky:T.HemisphereLight;sun:T.DirectionalLight}){
 const parts=new Float32Array(PARTS*MATES*16),k=1/Math.PI,tones=FRIEND_LOOKS.flatMap(l=>l.map(c=>new T.Color(c)));
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uPart:{value:parts},uTone:{value:tones},uSunDir:{value:light.sun.position.clone().normalize()},uSunCol2:{value:light.sun.color.clone().multiplyScalar(light.sun.intensity*k)},uSkyCol:{value:light.sky.color.clone().multiplyScalar(light.sky.intensity*k)},uGround:{value:light.sky.groundColor.clone().multiplyScalar(light.sky.intensity*k)}},vertexShader:VERT,fragmentShader:FRAG});
 const mesh=new T.Mesh(body(),mat);mesh.frustumCulled=false;mesh.name='surf-friends';
 const crew=Array.from({length:MATES},()=>{const root=skeleton(),joints=JOINTS.map(n=>root.getObjectByName(n)!);return{root,joints,pose:createSurferPose(root),tilt:0};});
 const q=new T.Quaternion(),e=new T.Quaternion(),up=new T.Vector3(),AZ=new T.Vector3(0,0,1),one=new T.Matrix4(),size=new T.Vector3(),at=new T.Vector3(),AX=new T.Vector3(.8,.3,.5).normalize();
 const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
 return{mesh,crew,
  update(S:RideSim['state'],M:Mates,dt:number,reduced:boolean){let any=false;
   for(let i=0;i<MATES;i++){const m=M.all[i],c=crew[i],o=i*PARTS*16;if(m.seen<=0){parts.fill(0,o,o+(PARTS-1)*16);continue;}any=true;
    const riding=m.phase==='ride'||m.phase==='popup'||m.phase==='lift';c.tilt+=((riding?.3:0)-c.tilt)*(1-Math.exp(-dt*6));boardFrame(m,c.tilt,q);if(riding)q.multiply(e.setFromAxisAngle(AZ,c.pose.lean*.55));
    c.root.position.set(m.pos.x,m.pos.y,m.pos.z);c.root.quaternion.copy(q);c.root.scale.setScalar(Math.max(.001,m.seen));up.set(0,1,0).applyQuaternion(e.copy(q).invert());
    c.pose.update(m as unknown as RideSim['state'],dt,S.spec.dir,clamp(Math.atan2(-up.x,up.y),-1.25,1.25),clamp(Math.atan2(up.z,Math.max(.2,up.y)),-.9,.9),reduced);
    c.root.updateMatrixWorld(true);for(let j=0;j<BOARD_PART;j++)c.joints[j].matrixWorld.toArray(parts,o+j*16);c.root.matrixWorld.toArray(parts,o+BOARD_PART*16);}
   const b=M.ball,o=BALL_PART*16;if(b.place==='none'||b.pos.y<-5)parts.fill(0,o,o+16);else{any=true;one.compose(at.set(b.pos.x,b.pos.y,b.pos.z),q.setFromAxisAngle(AX,b.spin),size.setScalar(1)).toArray(parts,o);}
   mesh.visible=any;},
  dispose(){mesh.removeFromParent();mesh.geometry.dispose();mat.dispose();},
 };
}
export type Friends=ReturnType<typeof createFriends>;
export type {Mate};
