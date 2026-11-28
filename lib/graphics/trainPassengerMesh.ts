/**
 * Island Line passengers (train Gameplay 3; look pass Nov 24 2026, owner: "the npcs don't look good"): the passengers are the
 * island's own bean characters, not a separate figure. They reuse the islanders' bean skin (lib/graphics/beanSkin.ts) as-is:
 * the SAME shared body / limbs / hair / headwear geometry and the SAME BeanMaterial programs the town's batched islanders use
 * (playerBatch: BEAN_ROW_TEXTURE + instancing), so faces, blush, hair styles, hats, casual outfits and skin tones match exactly,
 * and no new bean program is compiled. Each part is ONE InstancedMesh for every passenger on every train, reading a per-instance
 * row (gl_InstanceID) from two small float textures, like playerBatch: the static texels (colours, face cell, hair / hat style,
 * shape) and the pose texels (spine, limb control points, hand / foot frames, neck gaze).
 *  - Poses are BAKED once, on first sight, from a real rig: one hidden createPlayer rig (never added to the scene, disposed
 *    straight after) is posed with the island's own seated-bench solve (npcSeatPose 'bench': bottom on the seat, thighs along
 *    it, lower legs hanging, hands on the lap) and a few variants (hands round a box on the lap, a phone, a newspaper / notebook
 *    held up; standing with a hand up on the strap, a phone in the other, arms down, a ball held in front), adult and kid
 *    (AGE_PROFILES.kid height). The static rows are baked the same way (rig.setBeanLook per cast member: the islanders' code).
 *  - Props (ball, bento, newspaper, phone, notebook, camera, scarf in island team colours, backpack) are one more instanced mesh:
 *    every prop in every baked hand spot in one geometry; per-instance flags keep this passenger's props, the rest collapse to a
 *    point in the vertex shader (no fragments).
 * Draws: body, limbs, hair, hat, props = at most 5 for every passenger on every train (the hat mesh only while someone wears
 * one); no shadow pass. Far tier (trainPassengers.ts NEAR_RANGE): instances are ordered near first, the limbs and props draw only
 * the near ones (behind a window at 30–45 m the bodies and heads read; arms and props would not).
 * Frames: the limbs and the instance root = the rig root (on the car floor, +z = facing, y up, metres before the kid scale); the
 * body / hair / hat / props = the baked torso frame (root × torso of that pose). No allocation per frame.
 */
import * as T from 'three';
import {comicOn} from './comicLook';
import {createPlayer} from './player';
import {BD,BEAN_SHAPES,BeanMaterial,beanGeometries,beanPoint,beanRadius,beanSkinOf} from './beanSkin';
import {characterStyle,setCharacterStyle} from './characterStyle';
import {npcSeatPose,restHand} from './npcSeatPose';
import {createTrickPose,type TrickPose} from './trickPose';
import type {BeanBuild,BeanLook,Outfit} from './beanLook';
import {AGE_PROFILES} from '../town/townsfolkCast';

/** Baked poses (bake index = pose + PAX_POSES for a kid). Seated: lap (hands on the thighs), hold (both hands round a box / ball /
 *  bag on the lap), phone (one hand up, head down), read (newspaper / notebook up in both hands). Standing: strap (one hand up on
 *  the strap), strapPhone (+ a phone in the other), stand (arms down: walking on / off, kids), standHold (a ball in front). */
export const PAX_POSE={lap:0,hold:1,phone:2,read:3,strap:4,strapPhone:5,stand:6,standHold:7} as const;
export const PAX_POSES=8,PAX_KID_SCALE=AGE_PROFILES.kid.height;
/** AAA 4 (Nov 25 2026): more bakes after the 16 above, so idles and walks BLEND (createPassengerMesh set(): two bakes and a weight).
 *  Extras (seated, + PAX_EXTRAS for a kid): a talking hand (chatting with the neighbour), the scarf held up high in two swings (a fan
 *  waving it as the train passes the stadium), legs swung forward (a kid on the bench; lap or hold). Walk: PAX_WALK_FRAMES bakes over
 *  one stride (two steps) of a planted-foot cycle, arms swinging or a ball held in front, adult and kid: the host picks the frame
 *  pair from the distance walked (PAX_STRIDE m a cycle), so the feet never slide. */
export const PAX_EXTRA={talk:0,cheerA:1,cheerB:2,swing:3,swingHold:4} as const;
export const PAX_EXTRAS=5,PAX_EXTRA0=2*PAX_POSES,PAX_WALK_FRAMES=8,PAX_WALK0=PAX_EXTRA0+2*PAX_EXTRAS,PAX_BAKES=PAX_WALK0+4*PAX_WALK_FRAMES;
/** Stride (m per cycle, before the kid scale) of the baked walk; the stance foot moves back at exactly the root's speed. */
export const PAX_STRIDE=.9,PAX_STANCE=.62;
export const paxExtra=(x:number,kid:boolean)=>PAX_EXTRA0+(kid?PAX_EXTRAS:0)+x;
export const paxWalk=(f:number,kid:boolean,ball:boolean)=>PAX_WALK0+((kid?2:0)+(ball?1:0))*PAX_WALK_FRAMES+((f%PAX_WALK_FRAMES)+PAX_WALK_FRAMES)%PAX_WALK_FRAMES;
export const paxSeated=(bake:number)=>bake<PAX_EXTRA0?bake%PAX_POSES<4:bake<PAX_WALK0;
/** Prop bits (PaxLook.props). */
/** Comic look (owner 270: a rider's bag stood alone in the aisle and read as a stray object): a seated rider's bag is tucked back
 *  under the knees, against the seat base, instead of standing in front of the feet. */
const BAG_TUCK=-.19;
export const PAX_PROP={ball:0,bento:1,paper:2,phone:3,notebook:4,camera:5,scarf:6,bag:7} as const;
export type PaxProp=keyof typeof PAX_PROP;
export const propMask=(list:readonly PaxProp[])=>list.reduce((m,p)=>m|1<<PAX_PROP[p],0);
const has=(mask:number,p:PaxProp)=>(mask>>PAX_PROP[p]&1)===1;
/** The pose for a passenger's props: seated / standing, a kid, walking through the doors. */
export function paxPoseFor(mask:number,seated:boolean,kid:boolean,walking=false){
 const P=PAX_POSE,ball=has(mask,'ball');let p:number;
 if(walking)p=ball?P.standHold:P.stand;
 else if(seated)p=has(mask,'paper')||has(mask,'notebook')?P.read:has(mask,'phone')?P.phone:ball||has(mask,'bento')?P.hold:P.lap;
 else p=kid?(ball?P.standHold:P.stand):has(mask,'phone')?P.strapPhone:P.strap;
 return p+(kid?PAX_POSES:0);
}
/** Neck gaze pitch each pose rests at (+ = looking down: a phone, a page, the box on the lap). */
export const PAX_GAZE_PITCH=[.06,.22,.42,.3,0,.36,0,.12] as const;
/** A cast member's look: the islander bean look + outfit, a kid, props, the prop colours (scarf stripes / bag / bento lid). */
export type PaxLook={look:BeanLook;outfit:Outfit;kid:boolean;props:number;propA:string;propB:string};
/** Strap handle height over the car floor (trainCarModel STRAP_GRIP_Y − CAR_FLOOR_Y, + the loop) where the strap hand closes. */
export const PAX_STRAP_HAND={y:1.5,z:.24,x:.23} as const;
/** The seated bake fits the envelope of every build (npcSeatPose: none can clip the backrest), so a slimmer bean sits a little off
 *  it: how far (m, before the kid scale) each build's root slides back so its own back meets the backrest like the widest one. */
export const PAX_SEAT_BACK:Record<BeanBuild,number>=(()=>{const deep=(s:typeof BEAN_SHAPES.regular)=>{let z=0;for(let u=.15;u<=.6;u+=.05)z=Math.min(z,beanPoint(s,u,Math.PI).z);return z;};
 const all=Object.values(BEAN_SHAPES).map(deep),env=Math.min(...all),o={} as Record<BeanBuild,number>;for(const k of Object.keys(BEAN_SHAPES) as BeanBuild[])o[k]=Math.max(0,deep(BEAN_SHAPES[k])-env);return o;})();
const STATIC_W=BD.lumbar,DYN_W=BD.size-BD.lumbar,ROWS_MIN=64;
type Bake={dyn:Float32Array;torso:T.Matrix4;hands:[T.Vector3,T.Vector3];feet:[T.Vector3,T.Vector3];/** AAA 4: what it is (hand props) */kind?:'base'|'extra'|'walk';pose?:number;kid?:boolean;ball?:boolean;/** torso frame split for blends */tp?:T.Vector3;tq?:T.Quaternion};

// ---------------------------------------------------------------- the bake (one hidden rig, once)
/** Arms relaxed by the sides (standing). */
function relaxArms(o:TrickPose){for(const a of o.arms){a.sx=.08;a.sz=.1;a.el=-.32;a.w=1;}}
/** AAA 4: frame f of the walk cycle (PAX_WALK_FRAMES a stride): each foot planted for PAX_STANCE of the cycle, sliding back at a
 *  constant rate (so a linear blend between two frames keeps it planted), lifted and swung forward the rest; the pelvis bobs twice a
 *  cycle; the arms swing against the legs (or hold a ball in front). Rig-local metres before the kid scale. */
function walkPose(f:number,ball:boolean){
 const o=standPose(),ph=f/PAX_WALK_FRAMES,A=PAX_STANCE*PAX_STRIDE/2,zs=[0,0];
 o.pelvisY=.875+.02*Math.cos((ph-.31)*Math.PI*4);o.torsoPitch=.05;
 for(const [i,l] of o.legs.entries()){const u=(ph+i*.5)%1;
  if(u<PAX_STANCE){l.z=A-2*A*(u/PAX_STANCE);l.y=.075;l.toe=0;}
  else{const q=(u-PAX_STANCE)/(1-PAX_STANCE),e=q*q*(3-2*q);l.z=-A+2*A*e;l.y=.075+.09*Math.sin(Math.PI*q);l.toe=.2*Math.sin(Math.PI*q);}
  zs[i]=l.z/A;}
 o.pelvisYaw=.07*zs[1];o.torsoYaw=-.1*zs[1];
 if(ball){for(const [i,a] of o.arms.entries())restHand(o,i?1:-1,.27,o.pelvisY+.12,a);}
 else for(const [i,a] of o.arms.entries()){const z=zs[1-i];a.sx=.04-.3*z;a.sz=.1;a.el=-.3-.18*Math.max(0,z);a.w=1;}
 return o;
}
function standPose(){const o=createTrickPose();o.w=1;o.pelvisY=.9;o.headPitch=0;for(const [i,l] of o.legs.entries()){l.x=i?.11:-.11;l.y=.075;l.z=0;l.toe=0;l.w=1;}relaxArms(o);return o;}
export type PaxBaked={statics:Float32Array;hats:Uint8Array;bakes:Bake[]};
/** Bakes every pose (adult and kid) and every cast member's static row from one hidden rig. Pure CPU, ~90 ms in all, once.
 *  A generator (cost trim Nov 24): it yields after the rig, the static rows and every pose, so the island can run it in idle slices
 *  (trainPassengers: requestIdleCallback) long before the first train comes near; bakePassengers runs it in one go. */
export function bakePassengers(looks:readonly PaxLook[]):PaxBaked{const it=bakeSteps(looks);for(;;){const r=it.next();if(r.done)return r.value;}}
export function* bakeSteps(looks:readonly PaxLook[]):Generator<void,PaxBaked,void>{
 const was=characterStyle();setCharacterStyle('bean');
 let rig:ReturnType<typeof createPlayer>;try{rig=createPlayer('train-pax-bake','home',true,true);}finally{setCharacterStyle(was==='bean'?undefined:was);}
 const skin=beanSkinOf(rig);if(!skin){rig.dispose();throw new Error('train passengers: no bean skin');}
 try{// the rig is disposed however the bake ends (done, thrown, or abandoned: return())
 yield;
 const statics=new Float32Array(Math.max(1,looks.length)*STATIC_W*4),hats=new Uint8Array(looks.length);
 looks.forEach((d,i)=>{rig.setBeanLook(d.look,{...d.outfit,number:null});statics.set(skin.data.subarray(0,STATIC_W*4),i*STATIC_W*4);hats[i]=skin.data[BD.hat1*4+3]>.5?1:0;});
 yield;
 const inv=new T.Matrix4(),bakes:Bake[]=[],v=new T.Vector3();
 const at=(f:number,lx:number,ly:number,lz:number,out:T.Vector3)=>{const d=skin.data,r=(k:number)=>d[(f+k)*4]*lx+d[(f+k)*4+1]*ly+d[(f+k)*4+2]*lz+d[(f+k)*4+3];return out.set(r(0),r(1),r(2));};
 const run=(o:TrickPose,gaze:number):Bake=>{
  for(let i=0;i<8;i++)rig.update(0,0,1/30,i/30,true,{trick:o});rig.root.updateMatrixWorld(true);skin.sync();
  inv.copy(rig.root.matrixWorld).invert();const torso=skin.meshes[0].matrixWorld.clone().premultiply(inv);
  const dyn=skin.data.slice(STATIC_W*4,BD.size*4);dyn[3]=gaze;dyn[7]=0;
  // mitten centres (2 cm down the hand joint, beanSkin limbGeometry) and the soles, root frame
  return {dyn,torso,hands:[at(BD.frames,0,-.02,0,new T.Vector3()),at(BD.frames+3,0,-.02,0,new T.Vector3())],feet:[at(BD.frames+6,0,0,.05,new T.Vector3()),at(BD.frames+9,0,0,.05,new T.Vector3())]};
 };
 {
  const adultX:Bake[]=[],kidX:Bake[]=[],adultW:Bake[]=[],kidW:Bake[]=[];
  for(const kid of [false,true]){
   const scale=kid?PAX_KID_SCALE:1;if(kid)rig.setProfile(AGE_PROFILES.kid);
   const seat=()=>npcSeatPose('bench',scale);
   const lap=run(seat(),PAX_GAZE_PITCH[0]);yield;
   // the top of the lap between the hands: where a box / ball rests
   const mid=v.copy(lap.hands[0]).add(lap.hands[1]).multiplyScalar(.5);const lapY=mid.y-.01,lapZ=mid.z+.03;
   const hold=seat();for(const [i,a] of hold.arms.entries())restHand(hold,i?1:-1,lapZ,lapY+.07,a);
   const phone=seat();restHand(phone,1,phone.pelvisZ+.3,phone.pelvisY+.36,phone.arms[1]);
   const read=seat();for(const [i,a] of read.arms.entries())restHand(read,i?1:-1,read.pelvisZ+.33,read.pelvisY+.3,a);
   const strap=standPose(),H=PAX_STRAP_HAND;restHand(strap,1,H.z/scale,H.y/scale,strap.arms[1]);
   const strapPhone=standPose();restHand(strapPhone,1,H.z/scale,H.y/scale,strapPhone.arms[1]);restHand(strapPhone,-1,.3,strapPhone.pelvisY+.36,strapPhone.arms[0]);
   const standHold=standPose();for(const [i,a] of standHold.arms.entries())restHand(standHold,i?1:-1,.27,standHold.pelvisY+.12,a);
   const tag=(b:Bake,kind:'base'|'extra'|'walk',pose:number,ball=false)=>{b.kind=kind;b.pose=pose;b.kid=kid;b.ball=ball;return b;};
   bakes.push(tag(lap,'base',0));
   for(const [o,i] of [[hold,1],[phone,2],[read,3],[strap,4],[strapPhone,5],[standPose(),6],[standHold,7]] as const){bakes.push(tag(run(o,PAX_GAZE_PITCH[i]),'base',i));yield;}
   // AAA 4: the extras (seated) and the walk cycle, kept aside so the base indices stay pose + PAX_POSES × kid
   const talk=seat();restHand(talk,1,talk.pelvisZ+.36,talk.pelvisY+.34,talk.arms[1]);talk.headYaw=0;
   const cheer=(sx:number,sz:number,el:number)=>{const o=seat();const a=o.arms[1];a.sx=sx;a.sz=sz;a.el=el;a.w=1;o.torsoRoll=-.05;return o;};
   const swing=(o:ReturnType<typeof seat>)=>{for(const l of o.legs){l.z+=.17;l.y+=.15;l.toe=-.2;}return o;};
   const swingHold=swing(seat());for(const [i,a] of swingHold.arms.entries())restHand(swingHold,i?1:-1,lapZ,lapY+.07,a);
   const ex=kid?kidX:adultX;
   for(const [o,i] of [[talk,0],[cheer(-2.55,.42,-.3),1],[cheer(-2.8,.08,-.75),2],[swing(seat()),3],[swingHold,4]] as const){ex.push(tag(run(o,.06),'extra',i));yield;}
   const wk=kid?kidW:adultW;
   for(const ball of [false,true])for(let f=0;f<PAX_WALK_FRAMES;f++){wk.push(tag(run(walkPose(f,ball),0),'walk',f,ball));if(f%2)yield;}
  }
  bakes.push(...adultX,...kidX,...adultW,...kidW);
  }
  for(const b of bakes){const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();b.torso.decompose(p,q,s);b.tp=p;b.tq=q;}
 return {statics,hats,bakes};
 }finally{rig.dispose();}
}

// ---------------------------------------------------------------- props (one geometry, every prop in every baked spot)
/** aPax: x colour code (0 prop colour A, 1 B, 2 white, 3 ink, 4 print grey, 5 screen, 6 wood), y prop bit, z selector (a bake
 *  index; 20 any pose, 21 standing only, 22 seated only; ≥ 20 = worn on the body: follows the build's width / height). */
const C={A:0,B:1,white:2,ink:3,print:4,screen:5,wood:6,case:7} as const,ANY=100,STANDING=101,SEATED=102;
function tagged(g:T.BufferGeometry,colour:number|((tri:number,c:T.Vector3)=>number),bit:number,sel:number){
 const out=g.index?g.toNonIndexed():g;if(out!==g)g.dispose();for(const k of Object.keys(out.attributes))if(k!=='position'&&k!=='normal')out.deleteAttribute(k);if(!out.getAttribute('normal'))out.computeVertexNormals();
 const pos=out.getAttribute('position'),n=pos.count,a=new Float32Array(n*3),c=new T.Vector3();
 for(let t=0;t<n/3;t++){let code:number;if(typeof colour==='number')code=colour;else{c.set(0,0,0);for(let k=0;k<3;k++)c.x+=pos.getX(t*3+k)/3,c.y+=pos.getY(t*3+k)/3,c.z+=pos.getZ(t*3+k)/3;code=colour(t,c);}
  for(let k=0;k<3;k++){const i=(t*3+k)*3;a[i]=code;a[i+1]=bit;a[i+2]=sel;}}
 out.setAttribute('aPax',new T.BufferAttribute(a,3));return out;
}
const box=(w:number,h:number,d:number)=>new T.BoxGeometry(w,h,d);
const place=(g:T.BufferGeometry,x:number,y:number,z:number,rx=0,ry=0,rz=0)=>{g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1)));return g;};
/** A football: white with 12 dark patches (the triangles round the icosahedron's corners). */
function football(r:number){
 const g=new T.IcosahedronGeometry(r,1),corners=new T.IcosahedronGeometry(1,0),cp=corners.getAttribute('position'),dirs:T.Vector3[]=[];
 for(let i=0;i<cp.count;i++){const d=new T.Vector3(cp.getX(i),cp.getY(i),cp.getZ(i)).normalize();if(!dirs.some(e=>e.distanceTo(d)<1e-3))dirs.push(d);}corners.dispose();
 return {g,colour:(_t:number,c:T.Vector3)=>{const d=c.clone().normalize();return dirs.some(e=>e.dot(d)>.94)?C.ink:C.white;}};
}
/** The worn props (torso frame of the regular build): scarf (striped ring + two tails), camera on the chest, backpack (standing). */
function wornProps(out:T.BufferGeometry[]){
 const s=BEAN_SHAPES.regular,ring=(u:number,band:number,off:number,thick:number,segs:number,colour:(i:number)=>number,bit:number)=>{
  const p=new T.Vector3();for(let i=0;i<segs;i++){const a0=i/segs*Math.PI*2,a1=(i+1)/segs*Math.PI*2,pts:T.Vector3[]=[];
   for(const a of [a0,a1]){beanPoint(s,u,a,p);const cx=s.leanX*u*u*(s.H+.13),cz=s.leanZ*u*u*(s.H+.13),dx=p.x-cx,dz=p.z-cz,l=Math.hypot(dx,dz)||1;
    for(const [o,dy] of [[off,band/2],[off,-band/2],[off+thick,-band/2],[off+thick,band/2]] as const)pts.push(new T.Vector3(p.x+dx/l*o,p.y+dy,p.z+dz/l*o));}
   const g=new T.BufferGeometry(),v:number[]=[],q=(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3)=>v.push(...a.toArray(),...b.toArray(),...c.toArray(),...a.toArray(),...c.toArray(),...d.toArray());
   const [A0,B0,C0,D0,A1,B1,C1,D1]=pts;q(D0,C0,C1,D1);q(A0,D0,D1,A1);q(B0,A0,A1,B1);q(C0,B0,B1,C1);
   g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeVertexNormals();out.push(tagged(g,colour(i),bit,ANY));}
 };
 // scarf: a striped band round the neck line, then two striped tails down the chest (left of the face)
 ring(.6,.085,.0,.035,20,i=>i%4<2?C.A:C.B,PAX_PROP.scarf);
 const front=beanPoint(s,.56,.42,new T.Vector3()),tailTop=front.y-.02;
 for(const [k,dx,rz] of [[0,0,.05],[1,.075,-.06]] as const)for(let j=0;j<4;j++){
  const g=place(box(.072,.075,.022),front.x+dx-.03,tailTop-.04-j*.075,front.z+.03+(.012*j)+k*.008,-.12,.35,rz);out.push(tagged(g,j%2?C.B:C.A,PAX_PROP.scarf,ANY));}
 // camera on a strap: a thin dark band round the neck, the body on the chest with its lens
 ring(.63,.016,.012,.012,14,()=>C.ink,PAX_PROP.camera);
 const chest=beanPoint(s,.44,0,new T.Vector3());
 out.push(tagged(place(box(.11,.075,.05),chest.x,chest.y,chest.z+.03),C.ink,PAX_PROP.camera,ANY));
 {const l=new T.CylinderGeometry(.026,.03,.045,10);l.rotateX(Math.PI/2);place(l,chest.x,chest.y-.004,chest.z+.075);out.push(tagged(l,C.print,PAX_PROP.camera,ANY));}
 out.push(tagged(place(box(.028,.016,.008),chest.x-.032,chest.y+.045,chest.z+.03),C.print,PAX_PROP.camera,ANY));
 // backpack (standing / walking): on the upper back, two straps over the shoulders
 const back=beanPoint(s,.44,Math.PI,new T.Vector3()),bw=beanRadius(s,.44);
 out.push(tagged(place(box(.27,.32,.13),back.x,back.y,back.z-.075),C.A,PAX_PROP.bag,STANDING));
 out.push(tagged(place(box(.24,.12,.02),back.x,back.y+.06,back.z-.15),C.B,PAX_PROP.bag,STANDING));
 for(const sx of [-1,1]){const f=beanPoint(s,.5,sx*.42,new T.Vector3());out.push(tagged(place(box(.035,.24,.012),f.x,f.y-.02,f.z+.006,-.08,sx*.42,0),C.B,PAX_PROP.bag,STANDING));
  out.push(tagged(place(box(.035,.02,bw*2*s.D),sx*.11,beanPoint(s,.62,0).y+.005,(back.z+f.z)/2),C.B,PAX_PROP.bag,STANDING));}
}
/** The hand-held props of one bake (its hands, in the root frame → that bake's torso frame). */
function handProps(out:T.BufferGeometry[],b:Bake,bi:number){
 const P0=PAX_POSE,X=PAX_EXTRA,kind=b.kind??'base',kid=!!b.kid;
 // AAA 4: extras and walk frames map onto the base pose whose props they carry (a held ball, a bag at the feet); -1 none
 // walk frames: only frame 0 of the ball set carries the ball (the whole set draws it: one prop selector a set, so the subset index
 // is not rebuilt every step)
 if(kind==='walk'&&(b.pose??0)!==0)return;
 const pose=kind==='base'?b.pose??bi%PAX_POSES:kind==='walk'?(b.ball?P0.standHold:-1):b.pose===X.swingHold?P0.hold:b.pose===X.swing?-1:P0.lap;
 if(kind==='base'&&kid&&pose!==P0.hold&&pose!==P0.lap&&pose!==P0.standHold)return;
 if(kind==='extra'&&(b.pose===X.cheerA||b.pose===X.cheerB)){// the scarf held up in the raised hand: striped, hanging from the fist
  const toT=b.torso.clone().invert(),h=b.hands[1];for(let j=0;j<5;j++){const g=place(box(.085,.1,.02),h.x+.02,h.y-.06-j*.1,h.z+.01*j,0,0,b.pose===X.cheerA?.12:-.1);g.applyMatrix4(toT);out.push(tagged(g,j%2?C.B:C.A,PAX_PROP.scarf,bi));}}
 if(pose<0)return;
 const toTorso=b.torso.clone().invert(),P=PAX_POSE,add=(g:T.BufferGeometry,colour:Parameters<typeof tagged>[1],bit:number)=>{g.applyMatrix4(toTorso);out.push(tagged(g,colour,bit,bi));};
 const [L,R]=b.hands,mid=L.clone().add(R).multiplyScalar(.5);
 if(pose===P.hold||pose===P.standHold){
  const f=football(.1);place(f.g,mid.x,mid.y+(pose===P.hold?.035:.0),mid.z+.02);add(f.g,f.colour,PAX_PROP.ball);
 }
 if(kind!=='base'){if(pose<4&&pose>=0&&kind==='extra'){const f=b.feet[0].clone().add(b.feet[1]).multiplyScalar(.5);{const bz=comicOn()?BAG_TUCK:.13;add(place(box(.28,.3,.13),f.x,.15,f.z+bz,-.08),C.A,PAX_PROP.bag);add(place(box(.25,.1,.02),f.x,.24,f.z+bz+.07,-.08),C.B,PAX_PROP.bag);}}return;}
 if(pose===P.hold){
  add(place(box(.2,.075,.14),mid.x,mid.y+.0,mid.z+.01),C.wood,PAX_PROP.bento);
  add(place(box(.212,.022,.152),mid.x,mid.y+.048,mid.z+.01),C.A,PAX_PROP.bento);
  add(place(box(.03,.1,.156),mid.x,mid.y+.02,mid.z+.01),C.B,PAX_PROP.bento);
 }
 if(pose===P.read){
  // a newspaper held open in both hands, its top tipped back toward the face; or a small notebook
  const tilt=-.55;
  add(place(box(.46,.32,.006),mid.x,mid.y+.1,mid.z+.03,tilt),C.white,PAX_PROP.paper);
  const sheet=new T.Matrix4().compose(new T.Vector3(mid.x,mid.y+.1,mid.z+.03),new T.Quaternion().setFromEuler(new T.Euler(tilt,0,0)),new T.Vector3(1,1,1));
  for(const side of [-1,1]){add(place(box(.4,.036,.002),0,.11,side*.0045).applyMatrix4(sheet),C.print,PAX_PROP.paper);
   for(const cx of [-.11,.11])add(place(box(.18,.17,.002),cx,-.03,side*.0045).applyMatrix4(sheet),C.print,PAX_PROP.paper);}
  add(place(box(.17,.23,.012),mid.x,mid.y+.06,mid.z+.02,-.95),C.A,PAX_PROP.notebook);
  add(place(box(.155,.215,.004).translate(0,0,-.008),mid.x,mid.y+.06,mid.z+.02,-.95),C.white,PAX_PROP.notebook);
 }
 const phoneHand=pose===P.phone?R:pose===P.strapPhone?L:null;
 if(phoneHand){// a bright case on the back (it reads from across the aisle), the lit screen toward the face
  add(place(box(.08,.155,.014),phoneHand.x,phoneHand.y+.055,phoneHand.z+.035,-.55),C.case,PAX_PROP.phone);
  add(place(box(.066,.13,.002).translate(0,0,-.008),phoneHand.x,phoneHand.y+.055,phoneHand.z+.035,-.55),C.screen,PAX_PROP.phone);}
 // seated with a bag: it stands on the floor against the shins
 if(pose<4){const f=b.feet[0].clone().add(b.feet[1]).multiplyScalar(.5);
  {const bz=comicOn()?BAG_TUCK:.13;add(place(box(.28,.3,.13),f.x,.15,f.z+bz,-.08),C.A,PAX_PROP.bag);add(place(box(.25,.1,.02),f.x,.24,f.z+bz+.07,-.08),C.B,PAX_PROP.bag);}}
}
function propGeometry(bakes:readonly Bake[]){
 const parts:T.BufferGeometry[]=[];wornProps(parts);bakes.forEach((b,i)=>handProps(parts,b,i));
 const pos:number[]=[],nrm:number[]=[],pax:number[]=[];
 for(const g of parts){const p=g.getAttribute('position').array,n=g.getAttribute('normal').array,a=g.getAttribute('aPax').array;for(let i=0;i<p.length;i++){pos.push(p[i]);nrm.push(n[i]);pax.push(a[i]);}g.dispose();}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));g.setAttribute('aPax',new T.Float32BufferAttribute(pax,3));
 g.boundingSphere=new T.Sphere(new T.Vector3(0,.5,.2),1.4);return g;
}
const PROP_VERT_HEAD=`attribute vec3 aPax;attribute vec4 iPose;attribute vec3 iColA;attribute vec3 iColB;varying vec3 vPax;
`;
const PROP_VERT_BODY=`
 {float sel=aPax.z,b=iPose.x;if(b>${PAX_WALK0}.-.5)b=${PAX_WALK0}.+floor((b-${PAX_WALK0}.+.5)/${PAX_WALK_FRAMES}.)*${PAX_WALK_FRAMES}.;bool seated=b<${PAX_EXTRA0}.-.5?mod(b,${PAX_POSES}.)<3.5:b<${PAX_WALK0}.-.5;
  float xe=mod(b-${PAX_EXTRA0}.,${PAX_EXTRAS}.);bool cheer=b>${PAX_EXTRA0}.-.5&&b<${PAX_WALK0}.-.5&&xe>.5&&xe<2.5;
  bool on=mod(floor(iPose.y/exp2(aPax.y)+.5),2.)>.5&&(sel<99.5?abs(sel-b)<.5:sel<100.5?!(cheer&&abs(aPax.y-${PAX_PROP.scarf}.)<.5):sel<101.5?!seated:seated);
  if(!on)transformed=vec3(0.);else if(sel>99.5){transformed.xz*=iPose.z;transformed.y+=iPose.w;}
  float c=aPax.x;vPax=c<.5?iColA:c<1.5?iColB:c<2.5?vec3(.95,.93,.88):c<3.5?vec3(.12,.12,.14):c<4.5?vec3(.55,.53,.5):c<5.5?vec3(.55,.8,.98):c<6.5?vec3(.62,.4,.22):vec3(.3,.77,.78);}
`;
function propMaterial(){
 const m=new T.MeshLambertMaterial({color:0xffffff});
 m.onBeforeCompile=sh=>{sh.vertexShader=PROP_VERT_HEAD+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>'+PROP_VERT_BODY);
  sh.fragmentShader='varying vec3 vPax;\n'+sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4( diffuse*vPax, opacity );');};
 m.customProgramCacheKey=()=>'train-pax-props-2';return m;
}

// ---------------------------------------------------------------- the meshes
/** Per-build fit of the worn props (scarf / camera / backpack): width scale and height shift against the regular bean. */
const WORN_FIT:Record<BeanBuild,[number,number]>=(()=>{const r=BEAN_SHAPES.regular,y=(s:typeof r,u:number)=>-.13+u*(s.H+.13);const o={} as Record<BeanBuild,[number,number]>;
 for(const k of Object.keys(BEAN_SHAPES) as BeanBuild[]){const s=BEAN_SHAPES[k];o[k]=[beanRadius(s,.6)/beanRadius(r,.6),y(s,.6)-y(r,.6)];}return o;})();
/** Cost trim (Nov 24): a view of a shared geometry that indexes only the triangle groups in use (its own index; the vertex
 *  attributes stay the shared ones). Hair / hat: a group = a style (beanAnchor.w); props: a group = prop bit × bake selector.
 *  Still ONE draw per part, but the styles / props nobody on screen wears cost no vertex work and count no triangles (the full
 *  hair + hat sets are 3676 + 1952 tris per instance). use(mask) rebuilds the index only when the set changes (a roster change). */
export function subsetView(base:T.BufferGeometry,groupOf:(vertex:number)=>number){
 const n=base.index?base.index.count:base.getAttribute('position').count,src=(i:number)=>base.index?base.index.getX(i):i;
 const groups=new Map<number,number[]>();for(let t=0;t<n;t+=3){const k=groupOf(src(t));let l=groups.get(k);if(!l)groups.set(k,l=[]);l.push(src(t),src(t+1),src(t+2));}
 const g=new T.BufferGeometry();for(const [name,attr] of Object.entries(base.attributes))g.setAttribute(name,attr);
 const idx=new T.BufferAttribute(new Uint32Array(Math.max(3,n)),1);idx.setUsage(T.DynamicDrawUsage);g.setIndex(idx);g.setDrawRange(0,0);
 g.boundingSphere=base.boundingSphere?.clone()??null;g.name=(base.name||'pax')+'-subset';
 let key=-1;
 return {geometry:g,groups:[...groups.keys()],
  /** Keep the groups `keep` says yes to (key: any number naming that set; same key = no work). Returns the triangles kept. */
  use(k:number,keep:(group:number)=>boolean){if(k===key)return g.drawRange.count/3;key=k;let c=0;const a=idx.array as Uint32Array;
   for(const [gk,l] of groups)if(keep(gk)){a.set(l,c);c+=l.length;}g.setDrawRange(0,c);idx.needsUpdate=true;return c/3;},
  /** Drops the view without releasing the shared attributes (only its own index leaves the GPU). */
  dispose(){for(const k of Object.keys(g.attributes))g.deleteAttribute(k);g.dispose();}};
}
/** Every passenger part: room for `max` instances; looks = the cast (static rows baked now, or handed in from bakeSteps). */
export function createPassengerMesh(max:number,looks:readonly PaxLook[],pre?:PaxBaked){
 const baked=pre??bakePassengers(looks),{statics,hats,bakes}=baked,shared=beanGeometries(),rows=Math.max(ROWS_MIN,1<<Math.ceil(Math.log2(Math.max(1,max))));
 const styleOf=(geo:T.BufferGeometry)=>{const an=geo.getAttribute('beanAnchor');return (v:number)=>Math.round(an.getW(v));};
 const hairV=subsetView(shared.hair,styleOf(shared.hair)),hatV=subsetView(shared.hat,styleOf(shared.hat));
 const castHair=looks.map((_,i)=>Math.round(statics[(i*STATIC_W+BD.hair)*4+3])),castHat=looks.map((_,i)=>Math.round(statics[(i*STATIC_W+BD.hat1)*4+3]));
 const geos={body:shared.body,limbs:shared.limbs,hair:hairV.geometry,hat:hatV.geometry};
 const tex=(w:number)=>{const t=new T.DataTexture(new Float32Array(w*rows*4),w,rows,T.RGBAFormat,T.FloatType);t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;t.needsUpdate=true;t.name='train-pax-rows';return t;};
 const fixed=tex(STATIC_W),pose=tex(DYN_W),fixedA=fixed.image.data as unknown as Float32Array,poseA=pose.image.data as unknown as Float32Array;
 const group=new T.Group();group.name='train-passengers';
 const part=(kind:'body'|'limbs'|'hair'|'hat',geo:T.BufferGeometry)=>{const mat=new BeanMaterial(kind,fixed);mat.setBeanData(fixed,pose);
  const m=new T.InstancedMesh(geo,mat,max);m.name='train-pax-'+kind;m.frustumCulled=false;m.count=0;m.castShadow=m.receiveShadow=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(m);return m;};
 const body=part('body',geos.body),limbs=part('limbs',geos.limbs),hair=part('hair',geos.hair),hat=part('hat',geos.hat);
 hair.instanceMatrix=hat.instanceMatrix=body.instanceMatrix;// one torso-frame matrix buffer for body, hair and hat
 const pg=propGeometry(bakes),attr=(n:number)=>{const a=new T.InstancedBufferAttribute(new Float32Array(max*n),n);a.setUsage(T.DynamicDrawUsage);return a;};
 const iPose=attr(4),iColA=attr(3),iColB=attr(3);pg.setAttribute('iPose',iPose);pg.setAttribute('iColA',iColA);pg.setAttribute('iColB',iColB);
 const pax=pg.getAttribute('aPax'),propV=subsetView(pg,v=>pax.getY(v)*128+pax.getZ(v));
 const props=new T.InstancedMesh(propV.geometry,propMaterial(),max);props.name='train-pax-props';props.frustumCulled=false;props.count=0;props.castShadow=props.receiveShadow=false;props.instanceMatrix=body.instanceMatrix;group.add(props);
 // what each instance row holds now (rows are rewritten only when that changes: a texture upload only then)
 const rowCast=new Int32Array(max).fill(-1),rowBake=new Int32Array(max).fill(-1),rowB2=new Int32Array(max).fill(-1),rowW=new Float32Array(max),rowGP=new Float32Array(max),rowGY=new Float32Array(max),rowHat=new Uint8Array(max);
 const tm=new T.Matrix4(),col=new T.Color(),bp=new T.Vector3(),bq=new T.Quaternion(),one=new T.Vector3(1,1,1);let fixedDirty=false,poseDirty=false,lpm=-1,llo=-1,lhi=-1,propKey=0;
 const fits=looks.map(l=>WORN_FIT[l.look.build]??WORN_FIT.regular),colA=looks.map(l=>new T.Color(l.propA)),colB=looks.map(l=>new T.Color(l.propB));
 return {
  group,bakes,statics,
  /** Instance n: cast member ci in bake bi (paxPoseFor) at `root` (the rig-root matrix in the world, kid scale included), neck
   *  gaze pitch / yaw (rad; + pitch = down, + yaw = toward the passenger's +x). */
  set(n:number,ci:number,bi:number,root:T.Matrix4,gazeP:number,gazeY:number,bi2=-1,w=0){
   // AAA 4: a blend of two bakes (bi → bi2 by w, quantised to 1/64): the pose row is their lerp, the torso frame lerp + slerp; the
   // props follow the nearer bake. w 0 (or no bi2) = the plain bake, as before (the row is rewritten only when this changes).
   const wq=bi2>=0?Math.round(Math.max(0,Math.min(1,w))*64)/64:0,b2=wq>0?bi2:-1;
   limbs.setMatrixAt(n,root);
   if(b2<0)tm.multiplyMatrices(root,bakes[bi].torso);else{const A=bakes[bi],B=bakes[b2];bp.lerpVectors(A.tp!,B.tp!,wq);bq.slerpQuaternions(A.tq!,B.tq!,wq);tm.compose(bp,bq,one).premultiply(root);}
   body.setMatrixAt(n,tm);
   if(rowCast[n]!==ci){rowCast[n]=ci;fixedA.set(statics.subarray(ci*STATIC_W*4,(ci+1)*STATIC_W*4),n*STATIC_W*4);rowHat[n]=hats[ci];fixedDirty=true;}
   const gp=Math.round(gazeP*50)/50,gy=Math.round(gazeY*50)/50;
   if(rowBake[n]!==bi||rowB2[n]!==b2||rowW[n]!==wq||rowGP[n]!==gp||rowGY[n]!==gy){rowBake[n]=bi;rowB2[n]=b2;rowW[n]=wq;rowGP[n]=gp;rowGY[n]=gy;const o=n*DYN_W*4;
    if(b2<0)poseA.set(bakes[bi].dyn,o);else{const a=bakes[bi].dyn,c=bakes[b2].dyn;for(let i=0;i<a.length;i++)poseA[o+i]=a[i]+(c[i]-a[i])*wq;}
    poseA[o+3]=gp;poseA[o+7]=gy;poseDirty=true;}
   const L=looks[ci],f=fits[ci],a=iPose.array as Float32Array;a[n*4]=b2>=0&&wq>=.5?b2:bi;a[n*4+1]=L.props;a[n*4+2]=f[0];a[n*4+3]=f[1];
   col.copy(colA[ci]).toArray(iColA.array as Float32Array,n*3);col.copy(colB[ci]).toArray(iColB.array as Float32Array,n*3);
  },
  /** After the frame's set() calls: nAll instances (the first nNear with limbs and props); withHats false = the hat draw is skipped
   *  (hot / low heat tiers: trainPassengers HAT_TIER). */
  commit(nAll:number,nNear:number,withHats=true){
   body.count=hair.count=hat.count=nAll;limbs.count=props.count=nNear;
   // the styles / props of the riders shown now (bitmasks; the subsets re-index only when these change)
   let hm=0,tm2=0,pm=0,lo=0,hi=0;const ia=iPose.array as Float32Array;
   for(let i=0;i<nAll;i++){const c=rowCast[i];if(c<0)continue;hm|=1<<castHair[c];if(withHats&&rowHat[i])tm2|=1<<castHat[c];if(i<nNear){pm|=looks[c].props;let pb=ia[i*4];if(pb>=PAX_WALK0)pb=PAX_WALK0+Math.floor((pb-PAX_WALK0)/PAX_WALK_FRAMES)*PAX_WALK_FRAMES;if(pb<30)lo|=1<<pb;else hi|=1<<(pb-30);}}
   if(pm!==lpm||lo!==llo||hi!==lhi){lpm=pm;llo=lo;lhi=hi;propKey++;}
   const hairTris=hm?hairV.use(hm,k=>(hm>>k&1)===1):0,hatTris=tm2?hatV.use(tm2,k=>(tm2>>k&1)===1):0;
   const propTris=pm?propV.use(propKey,k=>{const bit=Math.floor(k/128),sel=k%128;return (pm>>bit&1)===1&&(sel>=ANY||(sel<30?(lo>>sel&1):(hi>>(sel-30)&1))===1);}):0;
   body.visible=nAll>0;hair.visible=hairTris>0;hat.visible=hatTris>0;limbs.visible=nNear>0;props.visible=propTris>0&&nNear>0;group.visible=nAll>0;
   if(nAll>0){body.instanceMatrix.needsUpdate=true;limbs.instanceMatrix.needsUpdate=nNear>0;}
   if(nNear>0)iPose.needsUpdate=iColA.needsUpdate=iColB.needsUpdate=true;
   if(fixedDirty){fixed.needsUpdate=true;fixedDirty=false;}if(poseDirty){pose.needsUpdate=true;poseDirty=false;}
  },
  dispose(){group.removeFromParent();for(const m of [body,limbs,hair,hat,props])(m.material as T.Material).dispose();pg.dispose();propV.dispose();hairV.dispose();hatV.dispose();fixed.dispose();pose.dispose();},
 };
}
export type PassengerMesh=ReturnType<typeof createPassengerMesh>;
