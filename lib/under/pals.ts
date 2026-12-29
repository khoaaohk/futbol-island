/** The other players who are down here too, each in their own look with mask and fins, swimming the way they swim: the friends of your party, or on the public island everybody (owner, Dec 29 2026: "you
 *  should be able to see anyone that's playing on the public game"); one connection is in a party or in a world, never both. Loaded when the first of them is near (isleRoom.ts), nothing of it is drawn
 *  while nobody is. The wire says where they are, which way they face and how fast; it does not say what carries them, so whoever is fast is drawn stretched out, with a string of bubbles. Names, status
 *  lines, emotes, Hide and Mute go by the island's rules (remoteAvatars.ts), with its own pictures. Nobody is solid, and nobody is drawn inside you: whom the reports put there goes round you (`apart`).
 *  Strangers go by the island's rules for strangers (remotePublic.ts): the generated name, never one that was typed; the visit's Hide and Report list; six emotes a minute (connection.ts); more than half
 *  see-through when they come very close to you or between you and your lens; a tap on them opens the island's card (tapSpots; isleRoom.ts). */
import * as T from 'three';
import {PoseFlag,Emote,Zone,presenceOf,roomOf,type Kit,type Look,type MemberId,type PoseBody} from '../../multiplayer/protocol';
import {BD,beanSkinOf} from '../graphics/beanSkin';
import {comicPlates,solidPlate} from '../graphics/comicPlates';
import {batterySaverOn} from '../graphics/heatTier';
import {LABEL_CLOSE_MIN,LABEL_FAR_GROW,LABEL_H,LABEL_NEAR_M,LABEL_W,LABEL_WORLD_W,OCCLUDE_HALF_W,PERSONAL_ALPHA,PERSONAL_SPACE_M,iconTexture,makeLabelTexture,statusTexture,stepPersonal} from '../graphics/remoteAvatars';
import {publicDraw,strangerLabel} from '../graphics/remotePublic';
import type {TapSpot} from '../graphics/remotePick';
import {seedable} from '../multiplayer/interp';
import {kitKey,kitOutfit} from '../multiplayer/kit';
import {wireToLook} from '../multiplayer/look';
import {presenceIconAt,presenceTextAt} from '../multiplayer/presence';
import {createFriendCore,hiddenFriends,memoPoses,type FriendLayer} from '../multiplayer/roomParty';
import {playerOutfit,type CharacterCustomization} from '../town/customization';
import {cycleFrame,type BubbleFrame} from '../town/emoteBubbleMotion';
import {emoteSeconds} from '../town/emoteReact';
import {offStream} from './currentLine';
import {createDeepSkin} from './deepLight';
import {diverSteps,type Diver} from './diver';
import type {createMotes} from './motes';
import {palMaterial,palSteps} from './palSkin';
import {CARRIED,palStep,palSwim,type PalSwim} from './palSwim';
import {ORIGIN} from './stretch';
import type {Travel} from './drive';
import {SWIM,type SwimState} from './swim';
import type {waterUniforms} from './water';
/** Bodies at once, nearest first, by how hard the sea is on this device (its `tier`); the others keep their name. Battery saver: names only, as on land. */
export const PAL_CAP={phone:[3,2,1],desk:[5,3,1]} as const;
export const palCap=(tier:number,phone:boolean,saver:boolean)=>saver?0:PAL_CAP[phone?'phone':'desk'][Math.max(0,Math.min(2,tier))];
/** So far from the middle of you nobody else is drawn (m): an arm's length, and round what carries you its own size. */
export const ROOM={swim:.95,manta:1.5,sub:2.1,sailfish:1.7} as const satisfies Record<Travel,number>;
/** As on land: names to 25 m from you, eight at most; status lines to 70 m. Written on the glass as large as through the island's lens (40 degrees). */
export const TAG={range:25,most:8,status:70,land:Math.tan(20*Math.PI/180)} as const;
/** How late the island's smoothing shows somebody who reports four times a second, as every diver does (s; multiplayer/interp.ts: one interval, the relay's step and a little). */const LATE=.32;
/** The simpler body from here on (m), and back; a friend who hides behind the edge of your sight; bubbles you can still make out. */
const FAR=8.5,NEAR=7,BREATH=35,/** Appear, go (s). */IN=.7,OUT=.5,/** A body nobody needs is kept so long (s). */KEEP=20;
type Body={d:Diver;row:Float32Array;sync():void;mesh:T.Mesh;torso:T.Object3D;m:ReturnType<typeof palMaterial>;deep:ReturnType<typeof createDeepSkin>;key:string;far:boolean};
type Pal={id:MemberId;look:Look;lookKey:string;kit:Kit|null;/** As the party has it. */name:string;/** As their tag was painted. */called:string;hex:string;/** 1 .. PERSONAL_ALPHA: how much of a stranger is drawn who is in your way; how far they are drawn from where they are, to leave you your place (m). */solid:number;ox:number;oy:number;oz:number;/** Still in the party. */known:boolean;/** In the sea now, and not hidden. */here:boolean;o:PalSwim;veil:number;shown:number;/** From you, from the lens (m). */d:number;eye:number;want:boolean;body:Body|null;making:boolean;stale:boolean;unused:number;/** Times their body could not be made. */bad:number;tag:T.Sprite|null;status:T.Sprite|null;bubble:T.Sprite|null;line:string;pr:string;act:number;em:number;age:number;greeted:number;breath:number;trail:number;/** s since their figure was last posed. */owed:number;lx:number;ly:number;lz:number};
export type PalsPlace={scene:T.Scene;U:ReturnType<typeof waterUniforms>;camera:T.PerspectiveCamera;/** You. */S:SwimState;motes:Pick<ReturnType<typeof createMotes>,'puff'>;phone:boolean;reduced:boolean;tier():number;/** The Current's wall is all round you. */sealed():boolean;/** So much room you need, with what carries you (m, from your middle to theirs). */room():number;/** y of the ground, and out of the rocks near you (writes p). */floor(x:number,z:number):number;push(p:{x:number;y:number;z:number},r:number):void;/** A step a picture. */steps<R>(w:Generator<void,R>,name:string):R|Promise<R>;/** Something new hangs in the scene: its program is built beside the game. */added():Promise<void>|void};
export function createPals(at:PalsPlace){
 const {U,S,camera}=at,root=new T.Group();root.name='pals';at.scene.add(root);
 const by=new Map<MemberId,Pal>(),list:Pal[]=[],gone=new Set<MemberId>(),shapes=new Map<string,T.BufferGeometry>(),scratch=[0,0,0,0,0,0,0,0] as unknown as PoseBody;let muted:ReadonlySet<MemberId>=new Set(),lag=0,next=0,making=false,dead=false,drawn=0,tags=0,beat=0,spun=0,over=false;
 // ---- the body of one friend, a step at a time
 /** Of whom the shapes are being made or already are, near and far: together they come and go. */let busy='';const name=(key:string,far:boolean)=>far?key+' far':key;function* shape(key:string,far:boolean):Generator<void,T.BufferGeometry>{const k=name(key,far),[build,hair,hat]=key.split(' ');let g=shapes.get(k);if(!g)shapes.set(k,g=yield* palSteps(build as Parameters<typeof palSteps>[0],+hair,+hat,far));return g;}
 function* make(e:Pal):Generator<void,Body|null>{const look={...wireToLook(e.look),costume:'none'} as CharacterCustomization,d=yield* diverSteps({look,outfit:kitOutfit(playerOutfit(look),e.kit)}),skin=beanSkinOf(d.rig);if(!skin){d.dispose();return null;}d.aim(true);/* they do not turn round to your lens at rest */yield;
  const row=skin.data,key=[(look as {build?:string}).build??'regular',Math.round(row[BD.hair*4+3]),Math.round(row[BD.hat1*4+3])].join(' '),near=yield* shape(busy=key,false);yield;yield* shape(key,true);yield;
  const m=palMaterial(row),mesh=new T.Mesh(near,m.material),box=new T.Group();mesh.name='pal';mesh.matrixAutoUpdate=false;mesh.visible=false;mesh.layers.enable(1);/* the Current has a layer of its own (current.ts) */box.add(mesh);const deep=createDeepSkin(box,{...U,uKey:U.uSkinKey});deep.put();
  return{d,row,sync:d.rig.root.userData.beanSync as ()=>void,mesh,torso:skin.meshes[0].parent!,m,deep,key,far:false};}
 /** What stands over them: a stranger's generated name, whatever came with the look; a friend's own. */const nameOf=(e:Pal)=>publicDraw.isPublic()?strangerLabel(publicDraw.nameIdx(e.id),e.hex):e.name,/** Your party's Hide, and in the world the visit's own list (Hide, Report). Not what the island hides for a match: see `setHidden`. */unseen=(id:MemberId)=>hiddenFriends().has(id)||publicDraw.isPublic()&&publicDraw.hidden(id);
 const undress=(e:Pal)=>{const b=e.body;if(!b)return;e.body=null;b.mesh.visible=false;b.mesh.removeFromParent();b.deep.dispose();b.m.dispose();b.d.dispose();for(const [k,g] of shapes){const wears=(key:string)=>k===key||k===name(key,true);if(!wears(busy)&&!list.some(q=>q.body&&wears(q.body.key))){g.dispose();shapes.delete(k);}}};
 const build=async(e:Pal)=>{making=e.making=true;e.stale=false;try{const b=await at.steps(make(e),'friend');if(!b)return;if(dead||!by.has(e.id)||by.get(e.id)!==e){b.deep.dispose();b.m.dispose();b.d.dispose();return;}undress(e);root.add(b.mesh);await at.added();if(dead||by.get(e.id)!==e){b.mesh.removeFromParent();b.deep.dispose();b.m.dispose();b.d.dispose();return;}e.body=b;e.veil=1;e.unused=0;e.owed=9;}catch(x){console.warn(x);e.bad++;}finally{making=e.making=false;busy='';}};
 // ---- names, status lines, emotes: the island's own pictures
 /** Names and signs are painted after the beams of light and the Current's wall, which you see through (currentLook.ts: 11): it lies behind them, painted later it washed them out. And before the water as you see it from above (surface.ts: 20). */const SIGN=13;
 const sprite=(name:string,o:T.SpriteMaterialParameters={})=>{const s=solidPlate(new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false,toneMapped:!comicPlates(),...o})));s.name=name;s.visible=false;s.raycast=()=>{};s.renderOrder=SIGN;s.layers.enable(1);root.add(s);return s;};
 /** What names and signs are drawn with (one keeps its size on the glass, the other shrinks with distance): never seen, so that both programs are built before the first of them is (underWorld.ts addPals). */const blank=new T.DataTexture(new Uint8Array(4),1,1),signs=[sprite('pal-sign',{map:blank}),sprite('pal-sign',{map:blank,sizeAttenuation:false})];
 const bare=(e:Pal)=>{for(const s of [e.tag,e.status,e.bubble])if(s){s.removeFromParent();(s.material as T.SpriteMaterial).dispose();}(e.tag?.material as T.SpriteMaterial|undefined)?.map?.dispose();e.tag=e.status=e.bubble=null;};
 const paint=(e:Pal)=>{const m=e.tag!.material as T.SpriteMaterial;m.map?.dispose();m.map=makeLabelTexture(e.called=nameOf(e),{hex:e.hex});m.needsUpdate=true;};
 const drop=(e:Pal)=>{undress(e);bare(e);by.delete(e.id);list.splice(list.indexOf(e),1);};
 const layer:FriendLayer={
  upsert(id,look,name,style){let e=by.get(id);if(e&&!e.known){drop(e);e=undefined;}const hex=style?.hex??'#ffffff',key=String(look);if(!e){e={id,look,lookKey:key,kit:null,name,called:'',hex,solid:1,ox:0,oy:0,oz:0,known:true,here:false,o:palSwim((next++*2.7)%9),veil:1,shown:0,d:1e9,eye:1e9,want:false,body:null,making:false,stale:false,unused:0,bad:0,tag:null,status:null,bubble:null,line:'',pr:'active',act:-1,em:-1,age:0,greeted:-9,breath:1+(next*1.3)%2,trail:0,owed:0,lx:0,ly:0,lz:0};by.set(id,e);list.push(e);return;}
   if(key!==e.lookKey){e.look=look;e.lookKey=key;e.stale=true;}const other=hex!==e.hex;e.name=name;e.hex=hex;if(e.tag&&(other||nameOf(e)!==e.called))paint(e);},
  setKit(id,kit){const e=by.get(id);if(e&&kitKey(kit)!==kitKey(e.kit)){e.kit=kit;e.stale=true;}},
  remove(id){const e=by.get(id);if(e)e.known=false;},
  emote(id,x){const e=by.get(id);if(!e||!e.here||e.pr!=='active'||muted.has(id))return false;e.em=x;e.age=-lag;e.greeted=-9;return true;},
  /* who is drawn in another place just now (roomParty.ts setMatchFriends: the island hides who swims below) is not hidden here: only your own Hide counts */setHidden(){},setMuted(ids){muted=ids;},setEmoteLag(s){lag=s;},
  dispose(){for(const e of list.slice())drop(e);root.removeFromParent();blank.dispose();for(const s of signs)(s.material as T.SpriteMaterial).dispose();for(const g of shapes.values())g.dispose();shapes.clear();}};
 const core=createFriendCore({scene:at.scene,phone:at.phone,layer:()=>layer,admit(id,b){if(b[6]!==Zone.Sea||roomOf(b)>=0){gone.add(id);return null;}if(gone.delete(id))core.interp.drop(id);/* they were on land in between */for(let k=0;k<8;k++)scratch[k]=b[k];/* a copy: the tail of the pose is made for the island's swimmer at the top */
  /* the mark of a jump comes once more 5.5 s after it, in case the relay did not take the first (presence.ts). Whoever still is where they were has not jumped: they would be gone from the water for almost a second */const p=core.poses.get(id);if(p&&Math.hypot(b[0]/10-p.x,b[1]/10-p.y,b[2]/10-p.z)<3+p.speed)scratch[7]&=~PoseFlag.Warp;return scratch;}});
 /* who was down here before this was loaded: from what the page remembers, as a room does */for(const [id,b] of memoPoses())if(id!==core.you&&core.ids.includes(id)){if(b[6]!==Zone.Sea)gone.add(id);else if(seedable(b as PoseBody))core.interp.push(id,b.slice() as PoseBody,performance.now());}
 const keep=(p:{x:number;y:number;z:number})=>{p.y=Math.max(p.y,at.floor(p.x,p.z)+SWIM.floorGap);at.push(p,.4);};
 // ---- who gets a body
 const order:Pal[]=[],dist=(e:Pal)=>e.d-(e.want?3:0),nearer=(a:Pal,b:Pal)=>dist(a)-dist(b);
 const choose=(sight:number)=>{const cap=palCap(at.tier(),at.phone,batterySaverOn());order.length=0;for(const e of list)if(e.here&&e.eye<sight+14)order.push(e);order.sort(nearer);for(const e of list)e.want=false;for(let i=0;i<order.length&&i<cap;i++)order[i].want=true;
  /* as many again are kept for a while: with six friends swimming round you on a phone one was made anew every four seconds, the nearest three change so often */let spare=0;for(const e of list)if(e.body&&!e.want&&(e.unused>KEEP||e.veil>=1&&++spare>cap&&e.unused>1))undress(e);for(const e of order)if(e.tag&&nameOf(e)!==e.called)paint(e);if(!making)for(const e of order)if(e.want&&(!e.body||e.stale)&&e.bad<2){void build(e);break;}};
 /** Nobody is in your place, however close the reports put them (you feel nothing of it, nor do they): who swims through you is drawn going round you on the side they come from, who hangs in you beside you. */
 const apart=(e:Pal,dt:number)=>{const s=e.o.s,R=at.room();let x=s.x-S.x,y=s.y-S.y,z=s.z-S.z,X=0,Y=0,Z=0;if(x*x+y*y+z*z<R*R){const vx=s.vx-S.vx,vy=s.vy-S.vy,vz=s.vz-S.vz,v=Math.hypot(vx,vy,vz),k=v>.5?1/v:0,a=(x*vx+y*vy+z*vz)*k;x-=a*vx*k;y-=a*vy*k;z-=a*vz*k;let l=Math.hypot(x,y,z);const w=Math.sqrt(Math.max(0,R*R-a*a));
  if(l<.05){/* right through the middle: to the side, each to their own */const q=e.id&1?1:-1;x=Math.cos(S.yaw)*q;y=.2;z=-Math.sin(S.yaw)*q;l=Math.hypot(x,y,z);X=x/l*w;Y=y/l*w;Z=z/l*w;}else{X=x/l*(w-l);Y=y/l*(w-l);Z=z/l*(w-l);}if(s.y+Y>SWIM.rest)Y=SWIM.rest-s.y;}
  const g=1-Math.exp(-9*dt);e.ox+=(X-e.ox)*g;e.oy+=(Y-e.oy)*g;e.oz+=(Z-e.oz)*g;};
 /** Between your lens and you, no further off the line than on land in a room (m): your own picture is behind them. */const between=(x:number,y:number,z:number)=>{const c=camera.position,ux=S.x-c.x,uy=S.y-c.y,uz=S.z-c.z,L=ux*ux+uy*uy+uz*uz;if(L<.04)return false;const x0=x-c.x,y0=y-c.y,z0=z-c.z,u=(x0*ux+y0*uy+z0*uz)/L;if(u<-.1||u>1)return false;const a=x0-ux*u,b=y0-uy*u,d=z0-uz*u;return a*a+b*b+d*d<OCCLUDE_HALF_W*OCCLUDE_HALF_W;};
 const box=new T.Frustum(),PV=new T.Matrix4(),ball=new T.Sphere(new T.Vector3(),1.7),bf:BubbleFrame={visible:false,dx:0,dy:0,scale:1,opacity:0},inv=new T.Matrix4(),near:Pal[]=[];
 /** Where a name hangs: over the head, but under the body of whoever floats at the top (over it there is no water); -1..1, its strength in between. */const high=(s:SwimState)=>{const k=Math.max(0,Math.min(1,(-s.y-.95)/.8));return k*k*(3-2*k)*2-1;};
 const pals={root,core,signs,list:list as readonly Pal[],/** Drawings nobody else counts (underWorld.ts weigh: sprites). */get tags(){return tags;},/** Friends whose body is drawn. */get drawn(){return drawn;},
  /** The island is in the picture too and your lens is over the water (you go down or come up): whoever floats at the top has their name from the island then. Their body is in both, at one place, as yours is. */get over(){return over;},set over(v:boolean){over=v;},
  frame(dt:number,t:number){drawn=tags=0;if(!list.length)return;const now=performance.now(),sight=U.uSight.value,c=camera.position,strangers=publicDraw.isPublic(),sealed=at.sealed();core.sample(now);
   PV.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);box.setFromProjectionMatrix(PV);const wide=Math.tan(camera.fov*Math.PI/360)/TAG.land;near.length=0;let trailing:Pal|null=null;
   for(let i=list.length-1;i>=0;i--){const e=list[i],s=e.o.s,p=core.live&&e.known?core.poses.get(e.id):undefined,pr=p?presenceOf(p.mode,p.zone,p.flags??0):'';let came=1;
    e.here=!!p&&p.zone===Zone.Sea&&!gone.has(e.id)&&!unseen(e.id);if(e.here){came=p!.fade;if(palStep(e.o,p!,dt,Math.max(LATE,lag),keep))e.veil=1;/* somewhere else at once: they come out of the haze there */const act=p!.activity??0;if(pr!==e.pr||act!==e.act){e.pr=pr;e.act=act;e.line=pr==='active'?'':presenceIconAt(pr as 'busy',act,p!.x,p!.z)+' '+presenceTextAt(pr as 'busy',act,p!.x,p!.z);}}else{s.time+=dt;s.effort*=Math.exp(-3*dt);}
    e.d=Math.hypot(s.x-S.x,s.y-S.y,s.z-S.z);apart(e,dt);const X=s.x+e.ox,Y=s.y+e.oy,Z=s.z+e.oz;e.eye=Math.hypot(X-c.x,Y-c.y,Z-c.z);e.solid=strangers?stepPersonal(e.solid,e.d<PERSONAL_SPACE_M||e.eye<PERSONAL_SPACE_M||between(X,Y,Z)?PERSONAL_ALPHA:1,dt,at.reduced):1;
    const see=e.here&&e.eye<sight+2&&(!sealed||offStream(s.x+ORIGIN.x,s.z+ORIGIN.z)<5.5),to=see&&e.want&&e.body&&!e.stale?1-came:1;e.veil=Math.max(e.here?1-came:0,e.veil+Math.max(-dt/IN,Math.min(dt/OUT,to-e.veil)));
    ball.center.set(X,Y,Z);const view=box.intersectsSphere(ball),b=e.body;e.unused=e.want?0:e.unused+dt;
    if(b){const on=e.veil<1&&view,fresh=(e.owed+=dt)>1;b.mesh.visible=on;if(on){drawn++;if(e.eye>FAR!==b.far&&(e.eye>FAR||e.eye<NEAR)){b.far=e.eye>FAR;b.mesh.geometry=shapes.get(name(b.key,b.far))!;}
      /* far off every second picture is enough for the legs; the place goes on in each. Just come into the picture: they hang or swim from the first on, and do not lie down and rise again before you (every part of the pose eases by dt: three long steps are its end) */const M=b.mesh.matrix.elements;if(fresh)for(let k=0;k<3;k++)b.d.frame(s,1,at.reduced,0);if(fresh||e.eye<16||(beat+i&1)===0){b.d.frame(s,Math.min(.1,e.owed),at.reduced,0);b.sync();e.owed=0;b.mesh.matrix.copy(b.d.rig.root.matrixWorld);b.m.uniforms.palTorso.value.copy(inv.copy(b.mesh.matrix).invert()).multiply(b.torso.matrixWorld);M[12]+=e.ox;M[13]+=e.oy;M[14]+=e.oz;}
      else{M[12]+=X-e.lx;M[13]+=Y-e.ly;M[14]+=Z-e.lz;}e.lx=X;e.ly=Y;e.lz=Z;b.mesh.matrixWorldNeedsUpdate=true;b.m.uniforms.palGear.value=Math.max(.001,e.o.gear);b.m.uniforms.palVeil.value=e.veil;b.m.uniforms.palThin.value=1-e.solid;
      if(e.eye<BREATH&&s.under>.4&&e.veil<.5){e.breath-=dt*(.7+.7*s.effort);if(e.breath<0){e.breath=2.7;const m=b.d.mouth;at.motes.puff(m.x+e.ox,m.y+e.oy,m.z+e.oz,t,7);}if(e.o.carried>.5&&(!trailing||e.eye<trailing.eye))trailing=e;}}}
    // the emote runs on while you look away
    if(e.em>=0){e.age+=dt;if(e.age>=0&&b&&(e.em===Emote.Wave||e.em===Emote.Thanks?e.age-e.greeted>1.3&&e.age<2.7:e.greeted<0)){e.greeted=e.age;if(e.em===Emote.Wave||e.em===Emote.Thanks)b.d.greet('wave');else if(e.em===Emote.HighFive)b.d.greet('five');else b.d.cheer();}if(e.age>=emoteSeconds(e.em)||!e.here)e.em=-1;}
    e.shown=Math.max(0,Math.min(1,e.shown+(see&&came>.5&&!(over&&s.y>-.4)?dt/.3:-dt/.25)));if(e.shown>0&&view)near.push(e);else{if(e.tag)e.tag.visible=false;if(e.status)e.status.visible=false;if(e.bubble)e.bubble.visible=false;}
    if(!e.known&&e.veil>=1&&e.shown<=0&&!e.making)drop(e);}
   /* what carries them is not told: a wound string of bubbles behind them, one every half a metre however few pictures there are. All bubbles of the sea share one store (motes.ts BREATH): 28 a second live out their five seconds */
   if(trailing){const s=trailing.o.s,v=Math.max(CARRIED,s.speed),n=dt*Math.min(28,v*2);trailing.trail+=n;while(trailing.trail>=1){trailing.trail-=1;const k=1.15/v+dt*Math.min(1,trailing.trail/Math.max(1,n)),a=(spun=(spun+1)%360)*2.4,q=Math.cos(a)*.3;at.motes.puff(s.x-s.vx*k+q*Math.cos(s.yaw),s.y-s.vy*k+Math.sin(a)*.3,s.z-s.vz*k-q*Math.sin(s.yaw),t,1,1,1.4);}}
   near.sort(nearer);let n=0;for(let i=0;i<near.length;i++){const e=near[i],s=e.o.s,q=high(s),up=q>0?1.32:-1.2,name=e.d<TAG.range&&n<TAG.most;if(name)n++;
    if(name){if(!e.tag){e.tag=sprite('pal-name');paint(e);}const w=LABEL_WORLD_W*wide*Math.min(LABEL_FAR_GROW,Math.max(LABEL_CLOSE_MIN,e.eye/LABEL_NEAR_M));e.tag.scale.set(w,w*LABEL_H/LABEL_W,1);e.tag.position.set(s.x+e.ox,s.y+e.oy+up+(q>0?w*.06:0),s.z+e.oz);const a=e.shown*Math.min(1,Math.abs(q)*1.6)*Math.min(1,(TAG.range-e.d)/2);(e.tag.material as T.SpriteMaterial).opacity=a;e.tag.visible=a>.02;if(e.tag.visible)tags++;}else if(e.tag)e.tag.visible=false;
    const line=e.pr!=='active'&&!!e.line&&e.d<TAG.status;if(line){if(!e.status){e.status=sprite('pal-status',{depthTest:false,sizeAttenuation:false});e.status.renderOrder=SIGN+.5;}const m=e.status.material as T.SpriteMaterial,map=statusTexture(e.line);if(m.map!==map){m.map=map;m.needsUpdate=true;}const k=.21*wide;e.status.scale.set(k,k*.2,1);e.status.position.set(s.x+e.ox,s.y+e.oy+up+Math.sign(up)*(.05*e.eye*wide*TAG.land*2+.06),s.z);m.opacity=e.shown;tags++;}if(e.status)e.status.visible=line;
    let pop=false;if(e.em>=0&&e.age>=0&&e.d<TAG.status){const f=cycleFrame(e.age,emoteSeconds(e.em),at.reduced,bf);if(f.visible){pop=true;const b=e.bubble??=sprite('pal-emote'),m=b.material as T.SpriteMaterial,map=iconTexture(e.em);if(m.map!==map){m.map=map;m.needsUpdate=true;}b.position.set(s.x+e.ox+f.dx,s.y+e.oy+(q>0?1.85+f.dy:-1.7+f.dy*.4),s.z+e.oz);b.scale.setScalar(.6*f.scale);m.opacity=f.opacity*e.shown;tags++;}}if(e.bubble)e.bubble.visible=pop;}
   if(beat++%12===0)choose(sight);},
  /** You swim at the top and may dive here: their bodies are made meanwhile, in the island's pictures. */near(){core.sample(performance.now());for(const e of list){const p=core.live&&e.known?core.poses.get(e.id):undefined;if(e.here=!!p&&p.zone===Zone.Sea&&!gone.has(e.id)&&!unseen(e.id)){/* nobody sees them yet: they are where they are when you go down, not on their way there from where you first met */e.o.set=false;e.owed=9;palStep(e.o,p!,0,Math.max(LATE,lag),keep);e.d=e.eye=Math.hypot(e.o.s.x-S.x,e.o.s.y-S.y,e.o.s.z-S.z);}}choose(U.uSight.value);},
  /** For a tap (remotePick.ts, as on land): who is to be seen, by body or by name, and the lens. It measures somebody who stands, from the feet up 2.1 m; here they lie in the water, so it is told a place under them. */
  tapSpots():{camera:T.Camera;spots:TapSpot[]}{const spots:TapSpot[]=[];for(const e of list)if(e.here){const k=Math.max(e.body?.mesh.visible?1-e.veil:0,e.tag?.visible?(e.tag.material as T.SpriteMaterial).opacity:0);if(k>0){const s=e.o.s;spots.push({id:e.id,x:s.x+e.ox,y:s.y+e.oy-1.05*Math.min(1,k),z:s.z+e.oz,k,d:e.d});}}return{camera,spots};},
  dispose(){if(dead)return;dead=true;core.dispose();}};
 return pals;}
export type Pals=ReturnType<typeof createPals>;
