/**
 * What you see of the two friends and the football (rules: rideMates.ts). The friends ARE two people from the island: Reef from the surf shop
 * and Tavita from the beach, built by the island's own makers (createPlayer + npcDress, as lib/graphics/islandNpcs.ts), moved by the same pose
 * code as the surfer (ridePose.ts) and drawn by the island's own player batch, light bodies when both are far. Boards and ball: one more draw.
 */
import * as T from 'three';
import {beanFarGeometry} from '../graphics/beanSkin';
import {createPlayer} from '../graphics/player';
import {playerBatch} from '../graphics/playerBatch';
import {DEFAULT_CUSTOMIZATION} from '../town/customization';
import {npcDress} from '../town/beanLooks';
import {MATES,type Mate,type Mates} from './rideMates';
import {boardFrame,boardGeometry} from './rideSurfer';
import {createSurferPose} from './ridePose';
import type {RideSim} from './rideSim';

/** Who they are: the same fields as in the island's register (tests compare them), so they look the same here and there. `tall` = their size there. */
export const SURF_FRIENDS=[{id:'cay-reef',name:'Reef',role:'Surf Shop owner',character:'female',face:'warm',clothing:'classic',body:'balanced',look:undefined,tall:1},{id:'folk-tavita',name:'Tavita',role:'Teen on a rest day',character:'male',face:'deep',clothing:'sunset',body:'strong',look:{skin:6,hair:'curls'},tall:.88}] as const;
const BOARD_PART=0,BALL_PART=1,PARTS=2,DECKC=0,STRIPE=1,BALL=10;
const BOARDS=[['#ffe27a','#3d8fbf'],['#d6f3e6','#ec7fa6']] as const;

/** Board and ball in one mesh; an instance shows the part it has a place for. */
function body(){
 const pos:number[]=[],nor:number[]=[],tag:number[]=[],idx:number[]=[];
 const add=(g:T.BufferGeometry,part:number,tone:(x:number,z:number)=>number)=>{const p=g.attributes.position,n=g.attributes.normal,o=pos.length/3;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));tag.push(part,tone(p.getX(i),p.getZ(i)));}
  const k=g.index!;for(let i=0;i<k.count;i++)idx.push(o+k.getX(i));g.dispose();};
 add(boardGeometry(14,6),BOARD_PART,(x,z)=>Math.abs(x)<.04||Math.abs(z)>.72?STRIPE:DECKC);add(new T.SphereGeometry(.13,16,12),BALL_PART,()=>BALL);
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('tag',new T.Float32BufferAttribute(tag,2));g.setIndex(idx);g.instanceCount=MATES;return g;}

const VERT=`attribute vec2 tag;uniform mat4 uPart[${PARTS*MATES}];uniform vec3 uTone[${2*MATES}];varying vec3 vC,vN,vL;varying float vB;
void main(){int part=int(tag.x+.5),tone=int(tag.y+.5);mat4 m=uPart[gl_InstanceID*${PARTS}+part];vC=tone<2?uTone[gl_InstanceID*2+tone]:vec3(.93);vB=tone==10?1.:0.;vL=position;
 vN=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.);}`;
const FRAG=`varying vec3 vC,vN,vL;varying float vB;uniform vec3 uSunDir,uSunCol2,uSkyCol,uGround;
const float P=1.618034;
float patch_(vec3 d){d=abs(d);float a=max(max(dot(d,normalize(vec3(0.,1.,P))),dot(d,normalize(vec3(1.,P,0.)))),dot(d,normalize(vec3(P,0.,1.))));float w=fwidth(a)+.002;return smoothstep(.945-w,.945+w,a);}
void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),c=vC;if(vB>.5)c=mix(c,vec3(.045,.05,.07),patch_(normalize(vL)));
 vec3 light=mix(uGround,uSkyCol,n.y*.5+.5)+uSunCol2*max(dot(n,uSunDir),0.);gl_FragColor=vec4(c*light,1.);
 #include <colorspace_fragment>
}`;

export function createFriends(light:{sky:T.HemisphereLight;sun:T.DirectionalLight}){
 const parts=new Float32Array(PARTS*MATES*16),k=1/Math.PI,tones=BOARDS.flatMap(l=>l.map(c=>new T.Color(c)));
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uPart:{value:parts},uTone:{value:tones},uSunDir:{value:light.sun.position.clone().normalize()},uSunCol2:{value:light.sun.color.clone().multiplyScalar(light.sun.intensity*k)},uSkyCol:{value:light.sky.color.clone().multiplyScalar(light.sky.intensity*k)},uGround:{value:light.sky.groundColor.clone().multiplyScalar(light.sky.intensity*k)}},vertexShader:VERT,fragmentShader:FRAG});
 const mesh=new T.Mesh(body(),mat);mesh.frustumCulled=false;mesh.name='surf-friends';
 const people=new T.Group();people.name='surf-friends-people';people.add(mesh);const batch=playerBatch(people as unknown as T.Scene,MATES+1,{far:beanFarGeometry});
 const crew=SURF_FRIENDS.map(d=>{const rig=createPlayer('surf-'+d.id,'home'),root=new T.Group();rig.setAppearance({...DEFAULT_CUSTOMIZATION,character:d.character,face:d.face,clothing:d.clothing,body:d.body});const dress=npcDress(d as unknown as Parameters<typeof npcDress>[0]);rig.setBeanLook(dress.look,dress.outfit);rig.root.scale.setScalar(d.tall);root.add(rig.root);return{root,rig,name:d.name,pose:createSurferPose(rig.root),tilt:0};});
 const q=new T.Quaternion(),e=new T.Quaternion(),up=new T.Vector3(),AZ=new T.Vector3(0,0,1),one=new T.Matrix4(),size=new T.Vector3(),at=new T.Vector3(),AX=new T.Vector3(.8,.3,.5).normalize();
 const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
 return{root:people,mesh,crew,
  update(S:RideSim['state'],M:Mates,dt:number,reduced:boolean,lens?:T.Vector3,you?:T.Object3D|null/** the surfer too, drawn with the friends (rideUnder.ts); then everybody is a light body */){let any=false,far=!!lens;for(const m of M.all)if(lens&&m.seen>0&&Math.hypot(m.pos.x-lens.x,m.pos.y-lens.y,m.pos.z-lens.z)<(you?0:6))far=false;batch.begin();
   for(let i=0;i<MATES;i++){const m=M.all[i],c=crew[i],o=i*PARTS*16;if(m.seen<=0){parts.fill(0,o,o+(PARTS-1)*16);continue;}any=true;
    const riding=m.phase==='ride'||m.phase==='popup'||m.phase==='lift';c.tilt+=((riding?.3:0)-c.tilt)*(1-Math.exp(-dt*6));boardFrame(m,c.tilt,q);if(riding)q.multiply(e.setFromAxisAngle(AZ,c.pose.lean*.55));
    c.root.position.set(m.pos.x,m.pos.y,m.pos.z);c.root.quaternion.copy(q);c.root.scale.setScalar(clamp(m.seen*8,.001,1)/* who is nearly gone lies deep under the water: rideMates.ts */);up.set(0,1,0).applyQuaternion(e.copy(q).invert());
    c.pose.update(m as unknown as RideSim['state'],dt,S.spec.dir,clamp(Math.atan2(-up.x,up.y),-1.25,1.25),clamp(Math.atan2(up.z,Math.max(.2,up.y)),-.9,.9),reduced);
    c.root.updateMatrix();c.root.matrixWorld.copy(c.root.matrix);c.root.matrixWorld.toArray(parts,o+BOARD_PART*16);batch.draw(c.rig.root,{far});}if(you)batch.draw(you,{far:true});batch.end();
   const b=M.ball,o=BALL_PART*16;if(b.place==='none'||b.pos.y<-5)parts.fill(0,o,o+16);else{any=true;one.compose(at.set(b.pos.x,b.pos.y,b.pos.z),q.setFromAxisAngle(AX,b.spin),size.setScalar(1)).toArray(parts,o);}
   mesh.visible=any;},
  relight(){const u=mat.uniforms;u.uSunDir.value.copy(light.sun.position).normalize();u.uSunCol2.value.copy(light.sun.color).multiplyScalar(light.sun.intensity*k);u.uSkyCol.value.copy(light.sky.color).multiplyScalar(light.sky.intensity*k);u.uGround.value.copy(light.sky.groundColor).multiplyScalar(light.sky.intensity*k);},
  dispose(){people.removeFromParent();batch.dispose();for(const c of crew)c.rig.dispose();mesh.removeFromParent();mesh.geometry.dispose();mat.dispose();},
 };
}
export type Friends=ReturnType<typeof createFriends>;
export type {Mate};
