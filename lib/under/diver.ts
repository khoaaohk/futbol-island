/** Our bean as a diver: the island's own rig and swim poses, plus mask, snorkel and fins made here. Loaded as its own part: on the island the
 *  rig is already there. */
import {plungeAt,type Plunge} from './plunge';
import * as T from 'three';
import {createPlayer} from '../graphics/player';
import {beanBodyDims} from '../graphics/beanSkin';
import {BEAN_PRESETS,DEFAULT_CUSTOMIZATION,beanLookFor,playerOutfit,sanitizeCustomization,type CharacterCustomization} from '../town/customization';
import {mixTurn,type SwimRigPose} from '../graphics/swimPose';
import type {IdlePose} from './currentIdle';
import type {SwimState} from './swim';
import {foldedPack} from './pack';
import {whole} from './shapes';
/** While the submarine or the sailfish opens round you, carries you or folds up: 0..1 whole, 0..1 upright, 0..1 seated, how the seat is turned, the wheel (-1..1); `low` = the racer's seat: legs stretched out into the nose. */
export type Ride={k:number;up:number;seat:number;turn:T.Quaternion;wheel:number;low?:boolean;/** How big it is (1), and how far you have become as small as it is (0..1). */size?:number;on?:number};
/** The look chosen on the island, read only. */
function ownLook():CharacterCustomization{try{const raw=localStorage.getItem('futbol-island-customization-v1');if(raw)return{...sanitizeCustomization(JSON.parse(raw)),costume:'none'} as CharacterCustomization;}catch{/* private browsing */}return{...DEFAULT_CUSTOMIZATION,...BEAN_PRESETS.male} as CharacterCustomization;}
/** A joint goes so far towards this turn. */
/** So long after a kick you look after the ball (s): the longest way back in the open is about 4.6 s. */
const BALL_AWAY=4.5;
const bend=(o:T.Object3D,x:number,y:number,z:number,k:number)=>{o.rotation.x+=(x-o.rotation.x)*k;o.rotation.y+=(y-o.rotation.y)*k;o.rotation.z+=(z-o.rotation.z)*k;};
function merged(parts:{g:T.BufferGeometry;c:string}[]){const pos:number[]=[],nor:number[]=[],col:number[]=[],ix:number[]=[];for(const {g,c} of parts){const b=pos.length/3,k=new T.Color(c),p=g.getAttribute('position'),n=g.getAttribute('normal');for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(k.r,k.g,k.b);}for(const i of Array.from(g.index!.array))ix.push(i+b);g.dispose();}
 const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('normal',new T.Float32BufferAttribute(nor,3));o.setAttribute('color',new T.Float32BufferAttribute(col,3));o.setIndex(ix);return o;}
type Build=Parameters<typeof beanBodyDims>[0];
/** The mask follows the bean's own face: a rounded frame round both eyes, a strap round the back, the snorkel at the side; and its pane. Both hang on the chest joint. */
/** The glass of the mask: a thin film, and a little light of its own. A friend's mask has the same (palSkin.ts). */
export const GLASS={color:'#a8f0ff',opacity:.30,emissive:'#2a9ec0',emissiveIntensity:.35} as const;
export function maskShape(build:Build='regular'){const d=beanBodyDims(build),yc=d.attach.headTop.y-d.attach.chest.headTop.y,span=d.H-d.y0,v=new T.Vector3();
  const on=(a:number,y:number,out:number)=>{const u=Math.max(.05,Math.min(.98,(y-d.y0)/span));d.point(u,a,v);const l=Math.hypot(v.x,v.z)||1;return new T.Vector3(v.x*(1+out/l),v.y-yc,v.z*(1+out/l));};
  const yF=d.faceY+d.faceRY*.10,ha=.92,hh=Math.max(.085,d.faceRY*.62),oval=(t:number,k:number,out:number)=>{const c=Math.cos(t),s=Math.sin(t),q=2/3.4;return on(Math.sign(c)*Math.abs(c)**q*ha*k,yF+Math.sign(s)*Math.abs(s)**q*hh*k,out);};
  const ring:T.Vector3[]=[];for(let i=0;i<28;i++)ring.push(oval(i/28*Math.PI*2,1,.035));
  const strap:T.Vector3[]=[];for(let i=0;i<=16;i++)strap.push(on(ha+(Math.PI*2-2*ha)*i/16,yF+.012,.012));
  const sn=[on(1.18,yF-.10,.05),on(1.22,yF+.02,.07),on(1.25,yF+.16,.07),on(1.28,yF+.30,.09)],top=sn[3].clone();top.y+=.12;sn.push(top);
  const frame=merged([{g:new T.TubeGeometry(new T.CatmullRomCurve3(ring,true),32,.022,5,true),c:'#ffc531'},{g:new T.TubeGeometry(new T.CatmullRomCurve3(strap),16,.017,4),c:'#1f3a5f'},{g:new T.TubeGeometry(new T.CatmullRomCurve3(sn),11,.027,6),c:'#ff6b4a'},{g:new T.TubeGeometry(new T.LineCurve3(top.clone().setY(top.y-.07),top.clone().setY(top.y+.005)),1,.033,7),c:'#fff4d8'}]);
  const p:number[]=[],ix:number[]=[];const mid=on(0,yF,.045);p.push(mid.x,mid.y,mid.z);for(const k of [.55,.97])for(let i=0;i<=28;i++){const q=oval(i/28*Math.PI*2,k,.036);p.push(q.x,q.y,q.z);}for(let i=0;i<28;i++){ix.push(0,1+i,2+i,1+i,30+i,31+i,1+i,31+i,2+i);}
  const pane=new T.BufferGeometry();pane.setAttribute('position',new T.Float32BufferAttribute(p,3));pane.setIndex(ix);pane.computeVertexNormals();return{frame,pane};}
/** A fin: a long soft blade with ribs, on the ankle. */
export function finShape(){const p:number[]=[],c:number[]=[],ix:number[]=[],A=new T.Color('#ffc531'),B=new T.Color('#ff8a2a');const nu=6,nv=6;for(const up of [1,-1]){const b=p.length/3;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const v=j/nv,u=i/nu*2-1,w=.065+.085*Math.sin(Math.min(1,v*1.05)*1.75)-.02*v*v,rib=(i===0||i===3||i===nu)?.014:0;p.push(u*w,-.035+up*(.010+rib+.022*(1-v))-.03*v*v,-.06+.60*v-.045*u*u*v+.02*Math.cos(u*6)*v);const k=rib?A:B;c.push(k.r,k.g,k.b);}
   for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=b+j*(nu+1)+i;if(up>0)ix.push(q,q+nu+1,q+nu+2,q,q+nu+2,q+1);else ix.push(q,q+nu+2,q+nu+1,q,q+1,q+nu+2);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();return g;}
/** Somebody else's body (palSkin.ts draws it, mask and fins with it, as one thing): only the rig and how it moves. */
export type Who={look:CharacterCustomization;outfit:ReturnType<typeof playerOutfit>};
export const createDiver=(who?:Who)=>whole(diverSteps(who));
/** The same a step a picture: on the island it is made while you walk about. */
export function* diverSteps(who?:Who){
 const rig=createPlayer('diver','home'),look=who?.look??ownLook(),root=new T.Group();yield;rig.setAppearance(look);yield;rig.setBeanLook(beanLookFor(look),who?.outfit??{...playerOutfit(look),number:10});
 /* What the bean's skin hides (the old body under it, a hat you do not wear) is never seen on the diver, whose look is made once: out of the tree. It was 39 of the 67 things in here, five shader programs and their first drawings. The rig still gives them back. */
 const under:T.Object3D[]=[],/* no joint hangs on it */bare=(m:T.Object3D):boolean=>m instanceof T.Mesh&&m.children.every(bare);rig.root.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=false;m.receiveShadow=false;m.frustumCulled=false;if(!m.visible&&bare(m))under.push(m);}});for(const m of under)m.removeFromParent();root.add(rig.root);root.name='diver';
 const joint=(n:string)=>{const o=rig.root.getObjectByName(n);if(!o)throw new Error('diver: no joint '+n);return o;};
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),glass=new T.MeshLambertMaterial({...GLASS,transparent:true,depthWrite:false}),gone:{dispose():void}[]=[mat,glass];
 const mask=new T.Group(),worn:T.Object3D[]=[mask],fins:T.Object3D[]=[];
 yield;const build=(look as {build?:Build}).build??'regular',chest=joint('player-chest');if(!who){const {frame,pane:g}=maskShape(build),pane=new T.Mesh(g,glass);pane.renderOrder=12;mask.add(new T.Mesh(frame,mat),pane);chest.add(mask);gone.push(frame,g);
  yield;const fin=finShape();gone.push(fin);for(const n of ['left-ankle','right-ankle']){const f=new T.Mesh(fin,mat);worn.push(f);fins.push(f);joint(n).add(f);}}
 yield;// The backpack you wear on the island. When something comes out of it, the pack itself goes along (sub.ts) and the straps slip off.
 const pack=who?null:foldedPack(rig.root,playerOutfit(look)),packMesh=pack?new T.Mesh(pack.geometry,mat):null;if(pack&&packMesh){packMesh.name='diver-pack';packMesh.frustumCulled=false;packMesh.position.copy(pack.at);joint('armor-torso').add(packMesh);gone.push(pack.geometry);}
 let kicked=9,aims=false,/** 1 = at rest you turn round to the lens, 0 = to the ball. */facing=1,hello='',helloT=0;
 const wear=(k:number)=>{if(!pack||!packMesh)return;const all=pack.geometry.getAttribute('position').count,off=Math.min(1,k/.16);packMesh.visible=off<1;if(k>0)pack.geometry.setDrawRange(pack.body,all-pack.body);else pack.geometry.setDrawRange(0,all);packMesh.scale.setScalar(1-.45*off*off);};
 const arms=['left','right'].map(n=>({shoulder:joint(n+'-shoulder'),elbow:joint(n+'-elbow'),hand:joint(n+'-hand')})),own=new T.Quaternion(),Y=new T.Vector3(0,1,0);
 /** What you do while the Current carries you (currentIdle.ts), where the turtle is, where your ball lies on you (from your middle): from one hand over the arms and the chest to the other. */
 let idle:IdlePose|null=null,mate:{x:number;y:number;z:number}|null=null;const aim={arm:0,x:0,z:0,look:0,k:1},onMe=new T.Vector3(),over=[new T.Vector3(),new T.Vector3()],mid=new T.Vector3(),dir=new T.Vector3(),pelvis=joint('player-pelvis'),torso=joint('armor-torso');
 const lay=(p:number,s:SwimState)=>{const [L,R]=over;arms[0].hand.getWorldPosition(L);arms[1].hand.getWorldPosition(R);head.localToWorld(mid.set(0,.065,0));dir.set(0,0,1).transformDirection(head.matrixWorld);/* along both arms, and between them down in front of the chest */const q=1-p,w=16*p*p*q*q;onMe.copy(L).multiplyScalar(q*(q-p)).addScaledVector(mid,4*p*q).addScaledVector(R,p*(p-q)).addScaledVector(dir,.53*w);onMe.x-=s.x;onMe.y+=.30-.34*w-s.y;onMe.z-=s.z;};
 /** Upright, treading water: the shape of swimPose.ts 'tread', but it comes as softly as you ask (k), and slower: the water carries you. */
 const DEG=Math.PI/180,PL:Plunge={tip:0,leg:0,knee:0,arm:0,wide:0,elbow:0,chin:0,lift:0,k:0};let /** s since you began to fold, -1 = not. */tuck=-1,/** s since you broke through the top. */bobs=-1;
 const stand=(k:number,t:number)=>{const a=t*3.9,w=Math.sin(a),c=Math.cos(a);pelvis.position.y+=(.73+.02*Math.sin(2*a)-pelvis.position.y)*k;pelvis.position.z*=1-k;bend(pelvis,-.04,0,0,k);bend(torso,-.06,-.09*w,.05*c,k);bend(head,-.32,.06*w,-.03*c,k);for(let i=0;i<2;i++){const e=i?1:-1,n=-e*w;bend(hips[i],-.55+.08*n,-.3*c,e*.42,k);bend(knees[i],1.25+.32*n,0,0,k);bend(ankles[i],.5,0,0,k);reach(arms[i].shoulder,-.35,-e*(.25+.5*n),e*(1.25+.1*Math.sin(2*a)),k);bend(arms[i].elbow,-.95-.3*n,0,0,k);}};
 const pose:SwimRigPose={w:1,kind:'tread',phase:0,effort:0,fast:0,entry:'clean',shake:0,under:0,tilt:0,glide:0,bank:0,bob:0},motion={facing:0,swim:pose,turnSmoothing:5};
 /** A shoulder towards a turn. While the arms really swim (the crawl, with effort) they go all the way round: led as a direction then, without a seam; trailing arms as ever. */
 const reach=(o:T.Object3D,x:number,y:number,z:number,k:number)=>{const r=o.rotation.x;bend(o,x,y,z,k);const m=pose.kind==='crawl'?Math.max(0,Math.min(1,(pose.effort-.2)*10)):0;if(m>0){const d=mixTurn(r,x,k)-o.rotation.x;o.rotation.x+=Math.atan2(Math.sin(d),Math.cos(d))*m;}};
 const hips=['left-hip','right-hip'].map(joint),knees=['left-knee','right-knee'].map(joint),ankles=['left-ankle','right-ankle'].map(joint),head=chest;let phase=0,joy=0,calm=0,/** s of calm before you rest: longer after a dive. */wait=.5,rest=0,gaze=0,face:'happy'|'neutral'='neutral';
 const mouth=new T.Vector3(),MOUTH=new T.Vector3();{const d=beanBodyDims(build);MOUTH.set(.05,d.faceY-d.faceRY*.55-(d.attach.headTop.y-d.attach.chest.headTop.y),.36);}
 const show=(e:'happy'|'neutral')=>{if(e!==face){face=e;rig.setExpression(e);}};
 return{root,rig,/** Shirt and shorts: the submarine wears them too. */colours:{colour:playerOutfit(look).shirt,second:playerOutfit(look).shorts},/** The backpack: its model and where it is. */pack,packMesh,/** Where the bubbles come from (world). */mouth,face:show,
  /** Mask and fins: 0 = still in the backpack .. 1 = on you. */gear(k:number){for(const m of worn){m.visible=k>.02;m.scale.setScalar(Math.max(.02,k));}},/** You just dived: you glide on, and only rest after a while. `folds`: from the top of the water, seen all the way: head first, the legs after you (plunge.ts). */dived(folds=false){wait=4.5;calm=0;tuck=folds?0:-1;bobs=-1;},/** Head down, on your way under. */get folds(){return tuck>=0&&tuck<1;},/** Up through the top of the water: it carries you a hand's breadth too far, and back. */breach(){bobs=0;},
  /** A pass: one leg swings through. */
  kick(){kicked=0;},
  /** The kick is being held: you turn to where it will go, and stay turned while the ball is away (at rest you hang there with your face to the lens, and would play behind your own back). */aim(on:boolean){aims=on;},
  /** A wave, or a high five, to the reef's friend: the island's own arm (swimPose.ts). */
  greet(k:'wave'|'five'){hello=k;helloT=0;},
  /** Give it once: from then on the diver does what it says; `turtle` = where the one beside you is. */idles(p:IdlePose|null,turtle:{x:number;y:number;z:number}|null=null){idle=p;mate=turtle;},/** Where your ball lies while it is on you, from your middle (world). */onMe,
  /** A found football: a happy turn. */
  cheer(){joy=1.6;show('happy');},
  frame(s:SwimState,dt:number,reduced:boolean,side=1,ride:Ride|null=null,/** 0..1: you lie on the manta. */lie=0){const up=ride?.up??0,seat=ride?.seat??0;
   const top=s.atTop,I=idle&&idle.act?idle:null;joy=Math.max(0,joy-dt);kicked+=dt;{const f=aims||kicked<BALL_AWAY?0:1;/* quick, not a flip */facing+=Math.max(-3.6*dt,Math.min(3.6*dt,(f-facing)*(1-Math.exp(-dt*(f?1.6:10)))));}
   // Swimming: flat in the water, long kicks from the hip, arms back in the glide, a few strokes when setting off; the head looks where
   // you steer. Resting: the body comes upright, turns half round to you, looks about and waves once.
   calm=ride||lie>.1||s.effort>.25||s.speed>1.1||top?0:calm+dt;const k0=calm>wait?1:0;if(k0)wait=.5;rest+=(k0-rest)*(1-Math.exp(-dt*(k0>rest?1.5:5)));show(joy>0||rest>.6||I?.glad||seat>.5&&s.speed>5?'happy':'neutral');const q=I?Math.max(rest,I.up):rest;/* upright in what you do there */
   gaze+=((s.yawV*.55+rest*.45*Math.sin(s.time*.7))-gaze)*(1-Math.exp(-dt*3));
   pose.kind=!top&&rest<.5&&(s.under>.12||s.speed>1.2)?'crawl':'tread';pose.under=Math.min(1,s.under*1.6)*(1-rest)*(1-up);if(up>.3)pose.kind='tread';
   pose.wave=calm>2.2&&calm<4.6&&!reduced?facing*Math.sin(Math.min(1,(calm-2.2)/.4,(4.6-calm)/.4)*1.5708):0;pose.emoteT=calm;pose.five=0;if(hello){helloT+=dt;const a=Math.max(0,Math.min(1,helloT/.18,(1.2-helloT)/.3));if(helloT>1.2)hello='';else{pose.emoteT=helloT;if(hello==='wave')pose.wave=a;else pose.five=a;}}
   pose.effort=top?Math.min(1,s.speed/3):.12+.30*s.effort*Math.max(0,1-s.speed/3.6);phase+=dt*(top?4.4:2.4+3.0*s.effort);pose.phase=phase;pose.bob=top?.05*Math.sin(s.time*1.6):0;
   const flat=Math.min(1,s.under*1.4)*(1-q)*(1-up),spin=joy>0&&!reduced?(1-joy/1.6):0,turn=spin*spin*(3-2*spin)*Math.PI*2;
   root.position.set(s.x,s.y+q*.10*Math.sin(s.time*1.3),s.z);root.rotation.set(-s.pitch*flat+(I?I.nod:0),s.yaw-rest*2.7*facing*side+(I&&!ride?I.turn:0),s.roll*1.3-turn*(1-rest)+s.spin+(I&&!ride?I.roll:0),'YXZ');rig.root.position.y=-1;
   if(s.loop){const R=.8*Math.max(0,Math.min(1,(-s.y-.4)/2)),f=R*Math.sin(s.loop);root.rotation.x-=s.loop;root.position.x+=Math.sin(s.yaw)*f;root.position.z+=Math.cos(s.yaw)*f;root.position.y+=R*(1-Math.cos(s.loop));}
   rig.update(0,0,dt,s.time,reduced,motion);rig.root.position.set(0,-1,0);
   if(ride){own.copy(root.quaternion);root.quaternion.slerpQuaternions(own,ride.turn,seat);if(I?.turn)/* round on the seat, to the lens */root.quaternion.multiply(own.setFromAxisAngle(Y,I.turn*seat));root.scale.setScalar((1-.06*seat)*(1-(1-(ride.size??1))*(ride.on??seat)));/* dry in the dome: the mask comes off, your own face shows */const off=Math.max(.001,1-Math.max(0,seat-.35)/.5);mask.visible=off>.01;mask.scale.setScalar(off);
    // seated: knees up (in the racer the legs lie out into the nose, the fins put away), both hands on the wheel, the head leads into the turn
    const low=ride.low===true;    const m=(o:T.Object3D,x:number,y:number,z:number)=>{o.rotation.x+=(x-o.rotation.x)*seat;o.rotation.y+=(y-o.rotation.y)*seat;o.rotation.z+=(z-o.rotation.z)*seat;};for(let i=0;i<2;i++){const e=i?1:-1;m(hips[i],low?-1.22:-1.35,0,e*(low?.05:.16));m(knees[i],low?.30:1.75,0,0);m(ankles[i],.2,0,0);m(arms[i].shoulder,(low?-.66:-1.02)+e*ride.wheel*(low?.12:.22),0,e*(low?-.12:.20));m(arms[i].elbow,low?-.40:-.62,0,0);if(low)fins[i].scale.setScalar(Math.max(.02,1-seat*1.6));}
    m(head,-.04-s.pitch*.25,-ride.wheel*.42+.06*Math.sin(s.time*.8),0);}else{root.scale.setScalar(/* as small as the manta in the sea cave */1-(1-(s.size??1))*lie);mask.visible=true;mask.scale.setScalar(1);}
   if(s.under>.2&&!reduced&&up<.5){const k=s.under*(.45+.55*s.effort)*(1-.55*rest)*(1-.95*lie);for(let i=0;i<2;i++){const a=phase*1.5+i*Math.PI,w=Math.sin(a);hips[i].rotation.x+=(.17*w*k-.10)*(1-rest)+.16*w*rest;knees[i].rotation.x+=.34*Math.max(0,-Math.sin(a-.8))*k;ankles[i].rotation.x=(.95+.45*s.effort+.42*Math.sin(a-1.3)*k)*(1-.45*rest);}head.rotation.x-=.16*s.under*(1-rest);head.rotation.y+=gaze*(1-.3*rest);}
   if(bobs>=0){bobs+=dt;root.position.y+=.24*Math.exp(-3.4*bobs)*Math.sin(7.6*bobs);if(bobs>1.6)bobs=-1;}
  // head first through the top of the water: the trunk leads, the legs follow
   if(tuck>=0){tuck+=dt;if(ride||lie>0||!plungeAt(tuck,PL))tuck=-1;else{const k=PL.k,q=PL;root.rotation.x*=1-k;root.position.y+=q.lift*k;bend(pelvis,q.tip*DEG,0,0,k);bend(torso,.10,0,0,k);bend(head,q.chin*DEG,0,0,k);
    for(let i=0;i<2;i++){const e=i?1:-1;bend(hips[i],(q.leg-q.tip)*DEG,0,e*.07,k);bend(knees[i],q.knee*DEG,0,0,k);bend(ankles[i],.9,0,0,k);reach(arms[i].shoulder,-q.arm*DEG,0,e*q.wide*DEG,k);bend(arms[i].elbow,-q.elbow*DEG,0,0,k);}}}
   // on the manta: flat, legs long, both hands on the handles, the head up and into the turn
   if(lie>0){const m=(o:T.Object3D,x:number,y:number,z:number)=>{o.rotation.x+=(x-o.rotation.x)*lie;o.rotation.y+=(y-o.rotation.y)*lie;o.rotation.z+=(z-o.rotation.z)*lie;};for(let i=0;i<2;i++){const e=i?1:-1;reach(arms[i].shoulder,-1.95,0,e*.13,lie);m(arms[i].elbow,-.5,0,0);m(hips[i],.06,0,e*.07);m(knees[i],.05,0,0);}m(head,-.40-s.pitch*.2,gaze*.25,0);}
   if(kicked<.5){const u=kicked/.5,a=u<.35?.55*Math.sin(u/.35*1.571):.55-1.95*Math.sin(Math.min(1,(u-.35)/.3)*1.571)*(u<.65?1:Math.max(0,1-(u-.65)/.35)),q=Math.sin(Math.min(1,u*5)*1.571);hips[1].rotation.x+=(a-hips[1].rotation.x)*q;knees[1].rotation.x+=((u<.4?1.1:.1)-knees[1].rotation.x)*q;}
   // what you do while the Current carries you: arms, legs and head go over to it
   if(I){if(I.up>0&&!ride)stand(I.up,s.time);for(let i=0;i<2;i++){const a=I.arms[i],l=I.legs[i];if(a.k>0){reach(arms[i].shoulder,a.x,a.y,a.z,a.k);bend(arms[i].elbow,a.b,0,0,a.k);}if(l.k>0){bend(hips[i],l.x,l.y,l.z,l.k);bend(knees[i],l.b,0,0,l.k);ankles[i].rotation.x+=(l.a-ankles[i].rotation.x)*l.k;}}const h=I.head;head.rotation.x+=h.x*h.k;head.rotation.y+=h.y*h.k;head.rotation.z+=h.z*h.k;
    if(I.point>0&&mate){/* one arm points at the turtle, the whole time the same one; you look at it, at the lens, at it again. When it swims off the arm follows less and less and sinks */const first=I.near&&I.point<.02,there=()=>{head.updateWorldMatrix(true,false);dir.set(mate!.x-s.x,mate!.y-s.y-.3,mate!.z-s.z).normalize().applyQuaternion(head.getWorldQuaternion(own).invert());};aim.k=first?1:aim.k+((I.near?1:0)-aim.k)*(1-Math.exp(-dt*10));const n=first?1:(1-Math.exp(-dt*16))*aim.k;
     there();aim.look+=(Math.max(-.75,Math.min(.75,Math.atan2(dir.x,Math.max(.2,dir.z))))-aim.look)*n;head.rotation.y+=aim.look*I.look;there();if(first)aim.arm=dir.x>0?1:0;const e=aim.arm?1:-1,a=Math.atan2(-dir.z,-dir.y);if(first)aim.x=a>2.2?a-6.2832:a;else aim.x+=Math.max(-.4,Math.min(.4,Math.atan2(Math.sin(a-aim.x),Math.cos(a-aim.x))))*n;aim.z+=(e*Math.asin(Math.max(-.3,Math.min(.98,dir.x*e)))-aim.z)*n;reach(arms[aim.arm].shoulder,aim.x,0,aim.z,I.point);bend(arms[aim.arm].elbow,-.05,0,0,I.point);}}
   wear(Math.max(ride?.k??0,lie*.4));root.updateMatrixWorld();if(I&&I.ball>0)lay(I.at,s);mouth.copy(MOUTH);head.localToWorld(mouth);
  },
  dispose(){rig.dispose();gone.forEach(g=>g.dispose());}};}
export type Diver=ReturnType<typeof createDiver>;
