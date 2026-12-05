import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {BEAN_SHAPES,beanPoint} from '@/lib/graphics/beanSkin';
/**
 * The move viewer's ghost defender (viewer pass 2, Nov 26 2026; owner: "the see through mannequin needs to be simpler but look
 * more like the bean character"; it read as "an egg on bent stilts"). The bean's own body (beanSkin's regular bean surface, no
 * face) on the rig's own limb lengths (thigh .43, shin .40, upper arm .28, forearm .255) in a low side-on defending stance.
 * Four poses share one topology: `set` is the geometry and `lunge`, `leanX` (weight toward local +x) and `chase` are morph
 * targets, so the scripted reactions (lib/graphics/skillMoves.ts `skillDefender`) blend instead of popping.
 * Look: one flat translucent tint with a Fresnel edge (the silhouette reads over grass and sky). Cost: 2 draws (a depth-only
 * pre-pass, then the colour pass, so overlapping parts never double up), one merged geometry, no per-frame allocation.
 * The ghost faces local +z; the host sets position, rotation.y and scale.x (= side, a mirror) and the three influences.
 */
type V=[number,number,number];
type Pose={h:number;ox:number;pitch:number;roll:number;yaw:number;feet:[V,V];hands:[V,V]};
// Local metres, ghost facing +z. Feet are ankle points (ankle .075 above the grass). The left foot (−x) leads in the stance.
const POSES:Record<'set'|'lunge'|'leanX'|'chase'|'wide',Pose>={
 set:{h:.6,ox:0,pitch:.3,roll:0,yaw:.42,feet:[[-.24,.075,.22],[.22,.075,-.18]],hands:[[-.48,.62,.2],[.48,.68,-.04]]},
 lunge:{h:.5,ox:0,pitch:.55,roll:0,yaw:.16,feet:[[-.12,.075,.55],[.2,.075,-.32]],hands:[[-.44,.6,.32],[.46,.84,-.2]]},
 leanX:{h:.57,ox:.12,pitch:.24,roll:-.26,yaw:.3,feet:[[-.12,.075,.14],[.38,.075,-.04]],hands:[[-.5,.8,.12],[.52,.56,.04]]},
 // (dec4d) square-on and wide (the nutmeg): the .38 m ball rolls between the legs, 32 mm clear of the thighs and more of the
 // shins and boots (tools/nutlegs.cjs in _recovery-nov20/skill-moves/resume-dec4d measures it against these capsules per frame)
 wide:{h:.6,ox:0,pitch:.15,roll:0,yaw:0,feet:[[-.46,.075,.04],[.46,.075,-.04]],hands:[[-.5,.66,.16],[.5,.66,.16]]},
 chase:{h:.78,ox:0,pitch:.32,roll:0,yaw:0,feet:[[-.1,.075,.34],[.12,.22,-.3]],hands:[[-.3,.78,-.16],[.28,.98,.26]]},
};
const THIGH=.43,SHIN=.40,UPPER=.28,FORE=.255,HIP_X=.108,SHOULDER:V=[.235,.45,0];
const Y=new T.Vector3(0,1,0);
function poseGeometry(P:Pose){
 const parts:T.BufferGeometry[]=[];
 const add=(g:T.BufferGeometry,m:T.Matrix4)=>{const x=g.index?g.toNonIndexed():g;if(x!==g)g.dispose();x.deleteAttribute('uv');x.applyMatrix4(m);parts.push(x);};
 const body=new T.Matrix4().compose(new T.Vector3(P.ox,P.h,0),new T.Quaternion().setFromEuler(new T.Euler(P.pitch,P.yaw,P.roll,'YXZ')),new T.Vector3(1,1,1));
 const at=(v:V)=>new T.Vector3(...v).applyMatrix4(body);
 // the bean (torso space, as the rig's bean surface), lowered on bent legs
 const s=BEAN_SHAPES.regular,R=18,U=16,pos:number[]=[],idx:number[]=[],q=new T.Vector3();
 for(let i=0;i<=U;i++)for(let j=0;j<=R;j++){beanPoint(s,i/U,j/R*Math.PI*2,q);pos.push(q.x,q.y,q.z);}
 for(let i=0;i<U;i++)for(let j=0;j<R;j++){const a=i*(R+1)+j,b=a+R+1;idx.push(a,a+1,b,a+1,b+1,b);}
 const bean=new T.BufferGeometry();bean.setAttribute('position',new T.Float32BufferAttribute(pos,3));bean.setIndex(idx);bean.computeVertexNormals();add(bean,body);
 const limb=(a:T.Vector3,b:T.Vector3,r:number)=>{const d=b.clone().sub(a),l=Math.max(.01,d.length());
  add(new T.CapsuleGeometry(r,l,3,8),new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(Y,d.normalize()),new T.Vector3(1,1,1)));};
 // two-bone legs: the knee bends forward (the body's facing), boots point the way the body faces
 const fwd=new T.Vector3(Math.sin(P.yaw),0,Math.cos(P.yaw));
 P.feet.forEach((f,i)=>{const hip=at([i?HIP_X:-HIP_X,0,0]),ank=new T.Vector3(...f),d=ank.clone().sub(hip),L=Math.min(d.length(),THIGH+SHIN-.005);d.normalize();
  const along=(L*L+THIGH*THIGH-SHIN*SHIN)/(2*L),up=Math.sqrt(Math.max(0,THIGH*THIGH-along*along)),side=fwd.clone().addScaledVector(d,-fwd.dot(d)).normalize();
  const knee=hip.clone().addScaledVector(d,along).addScaledVector(side,up),foot=hip.clone().addScaledVector(d,L);
  limb(hip,knee,.095);limb(knee,foot,.072);
  add(new T.SphereGeometry(1,12,8),new T.Matrix4().compose(foot.clone().add(new T.Vector3(fwd.x*.06,-.025,fwd.z*.06)),new T.Quaternion().setFromAxisAngle(Y,P.yaw),new T.Vector3(.08,.06,.155)));});
 // arms out a little for balance: the elbow sits between shoulder and hand, pushed out and down
 P.hands.forEach((h,i)=>{const sh=at([i?SHOULDER[0]:-SHOULDER[0],SHOULDER[1],SHOULDER[2]]),hand=new T.Vector3(...h),d=hand.clone().sub(sh),L=Math.min(d.length(),UPPER+FORE-.005);d.normalize();
  const along=(L*L+UPPER*UPPER-FORE*FORE)/(2*L),off=Math.sqrt(Math.max(0,UPPER*UPPER-along*along)),out=new T.Vector3(i?1:-1,-.6,0).addScaledVector(d,-new T.Vector3(i?1:-1,-.6,0).dot(d)).normalize();
  const elbow=sh.clone().addScaledVector(d,along).addScaledVector(out,off),tip=sh.clone().addScaledVector(d,L);
  limb(sh,elbow,.068);limb(elbow,tip,.054);add(new T.SphereGeometry(.058,8,6),new T.Matrix4().makeTranslation(tip.x,tip.y,tip.z));});
 const g=mergeGeometries(parts)!;parts.forEach(x=>x.dispose());return g;
}
export function createGhostDefender(){
 const base=poseGeometry(POSES.set),targets=(['lunge','leanX','chase','wide'] as const).map(k=>poseGeometry(POSES[k]));
 base.morphAttributes.position=targets.map(t=>t.getAttribute('position') as T.BufferAttribute);
 base.morphAttributes.normal=targets.map(t=>t.getAttribute('normal') as T.BufferAttribute);
 // (dec4i, audit V3) uFade 0..1: the body thins to a faint Fresnel outline while the ghost stands between the camera and the
 // bean / ball (the viewer sets it per frame), so the move stays visible and the defender is still there to beat.
 // (dec4o item 4) the faded rim is lighter (x .3 at full fade, was x .55): the outline over the body feint's torso read as a shape.
 // (dec4q item 1) thinner when faded: body x .08 (was .12), rim x .2 (was .3), so a ball over a thinned ghost sits on <= 8 % navy.
 const fade={value:0};
 // (dec4q item 1b) uOut 0..1: the whole ghost fades out once the take-away has beaten it (moveCams.ghostOut); 0 = hidden
 const out={value:1};
 // (dec4p item 2, audit dec4d: "white ball on a pale shape") a DARK navy tint instead of the pale blue: the white ball and the
 // boots read on top of it (contrast vs the white ball ~3.5:1 over grass, ~2.2:1 over the backdrop; the pale fill was ~1.3:1)
 const mat=new T.MeshLambertMaterial({color:'#1c2a66',emissive:'#0b1238',transparent:true,opacity:.42,depthWrite:false,depthFunc:T.LessEqualDepth});
 // Fresnel edge: the rim of the silhouette is denser and a little deeper in colour, so the shape reads on any background.
 mat.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`#include <opaque_fragment>
  float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.2);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.04,.06,.22),rim*.6);gl_FragColor.a=min(1.,gl_FragColor.a*(.75*(1.-.92*uFade)+2.1*rim*(1.-.8*uFade)))*uOut;`);
  sh.uniforms.uFade=fade;sh.uniforms.uOut=out;sh.fragmentShader='uniform float uFade,uOut;\n'+sh.fragmentShader;};
 // (dec4p 2b) the depth pre-pass is TRANSPARENT so it renders in three's transparent list, after the (transparent, alpha-mapped)
 // grass: as an opaque material it drew first, its depth then hid the grass behind the ghost, and the translucent ghost blended over
 // the pale stage backdrop (#cfe3dc): the "pale shape" of audits dec4c / dec4d, worst when faded (seen in resume-dec4p/live strips)
 const depth=new T.MeshBasicMaterial({colorWrite:false,transparent:true});
 const group=new T.Group(),pre=new T.Mesh(base,depth),col=new T.Mesh(base,mat);pre.renderOrder=2;col.renderOrder=3;group.add(pre,col);
 const infl=[0,0,0,0];pre.morphTargetInfluences=infl;col.morphTargetInfluences=infl;
 return {group,
  /** start-frame pose from skillDefender (side applied): x, z, face, lunge, lean (toward world +x), chase */
  set(d:{x:number;z:number;face:number;lunge:number;lean:number;chase:number;wide?:number},side:-1|1){
   group.position.set(d.x,0,d.z);group.rotation.set(0,d.face,0);group.scale.set(side,1,1);
   // lean is toward start-frame +x (side applied); the geometry's leanX target leans toward local +x, which the side mirror
   // flips: local = lean·side·cos(face) (the facing's sideways part)
   infl[0]=d.lunge;infl[1]=d.lean*side*Math.cos(d.face);infl[2]=d.chase;infl[3]=d.wide??0;},
  /** 0 = full ghost, 1 = faint outline (it hides the move from this camera) */
  fade(k:number){fade.value=k;},
  /** (dec4q) 1 = drawn, 0 = gone (the defender has been beaten); the group hides itself below 1 % */
  out(k:number){out.value=k;group.visible=group.visible&&k>.01;},
  dispose(){base.dispose();targets.forEach(t=>t.dispose());mat.dispose();depth.dispose();}};
}
