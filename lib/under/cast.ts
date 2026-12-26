/**
 * The animals of the big sea: who is awake now. Kinds, places and numbers are in castList.ts and shoals.ts; each animal's own body and mind in life/. As you come near a place its
 * cast is made (one a picture, their shapes are already on the graphics chip), far behind you it is let go. What is out of sight is not drawn and hardly worked out.
 */
import * as T from 'three';
import type {WaterUniforms} from './water';
import {ahead,hash,type Built,type Life,type LifeOptions,type Tier,type V3} from './life/kit';
import {createTurtle,turtleModel} from './life/turtle';
import {createDolphins,dolphinModel} from './life/dolphin';
import {createOctopus,octopusModel} from './life/octopus';
import {createJellies,jellyModel,type JellySpot} from './life/jelly';
import {createEagleRays,createStingray,eagleRayModel,stingrayModel} from './life/rays';
import {createSeahorses,seahorseModel} from './life/seahorse';
import {createEels,eelModel} from './life/eel';
import {createMoray,morayModel} from './life/moray';
import {crabModel,createCrabs} from './life/crab';
import {createSchool,fishModel,shoalModel} from './life/fish';
import {whole} from './shapes';
import {createShoal,shoalMaterial,type ShoalMesh} from './life/shoal';
import type {Giant,GiantKind} from './life/giants';
import {offStream} from './currentLine';
import {around,type CastEntry,type CastKind} from './castList';
import {CLEAR,isMore,MORE_KINDS,PASS,type MoreKind} from './castMore';
import {BESIDE,COMPANY,SHOALS} from './shoals';
import {ORIGIN} from './stretch';
/** How far each is to be seen (m), and how near the lens may come to those that stand on the floor. */
export const SEE:Record<CastKind,number>={turtle:62,dolphin:62,octopus:40,jelly:62,eagle:62,stingray:44,seahorse:22,moray:36,crab:24,angel:34,parrot:38,clown:18,lantern:34,eel:34,
 'reef-shark':62,hammerhead:62,sunfish:62,sailfish:62,barracuda:46,puffer:36,lionfish:36,cuttlefish:40,nautilus:42,angler:50,lobster:26,starfish:28};
/** The lens gives way to an animal of size `r` at (x, y, z). Where it would like to be bends round it from far off, softly (no edge that is suddenly there: at the jets' speed that threw it 8 cm from one picture to the next); the lens itself (`lens`) is only kept out of its body. */
export function giveWay(p:{x:number;y:number;z:number},x:number,y:number,z:number,r:number,lens:boolean){const dx=p.x-x,dy=p.y-y-r*.4,dz=p.z-z,d=Math.hypot(dx,dy,dz),q=1.45+r*.5+(lens?-.7:.9)-d;if(q<=0||d<.01)return;const s=lens?q*.6:.75*q*q/(q+1.1),w=s/d;p.x+=dx*w;p.y+=Math.max(0,dy*w)+s*.5;p.z+=dz*w;}
const FIRM:Partial<Record<CastKind,number>>={octopus:1.0,stingray:.9,seahorse:.5,moray:.9,crab:.45,jelly:.9,lobster:.5,angler:.8};
const ROOM:Partial<Record<CastKind,number>>={octopus:1.7,stingray:2.2,seahorse:.9,crab:1.2,eel:3.4,lobster:1.3,puffer:1.8,cuttlefish:1.9,nautilus:1.6,angler:2};
/** How far a roamer's round may drift from home towards you (m). */
const LEASH:Partial<Record<CastKind,number>>={turtle:18,dolphin:24,eagle:20,angel:13,parrot:15,lantern:9},/** The second cast is curious too, further for a while when you whistle; they are not among those who swim along (`come`). */DRIFT:Partial<Record<CastKind,number>>={puffer:5,cuttlefish:6,sunfish:14,'reef-shark':14,barracuda:14,hammerhead:12,sailfish:16},/** The large ones pass a little further in front of you, and stay where the sea is this deep. */FRONT=12.5,DEEP=-7,/** Those off the beaches come along further. */HOST=1.7;
/** The most animals (of all sorts) that are awake at once, by quality. */
export const AWAKE=[12,9,6] as const;
const FISH={angel:{scale:.78,n:9},parrot:{scale:.98,n:11},clown:{scale:.36,n:6},lantern:{scale:.31,n:38}} as const;
/** The colour of the sand a stingray hides in (linear). */
const SAND:V3=[.70,.57,.37];
/** The shapes by the names their makers ask for (`once`): made ahead, a patch a step, so that no picture on the island waits for a whole animal. */
const MODELS:readonly (readonly [string,()=>Built])[]=[['turtle',turtleModel],['dolphin',dolphinModel],['octopus',octopusModel],['jelly',jellyModel],['eagle-ray',eagleRayModel],['stingray',stingrayModel],['seahorse',seahorseModel],['moraytrue',()=>morayModel(true)],['morayfalse',()=>morayModel(false)],['crab',crabModel],['eel',eelModel],...(['angel','parrot','clown','lantern'] as const).map(k=>['fish-'+k,()=>fishModel(k)] as const)];
/** The shoals' own shapes: they are there from the first picture. */
export function* shoalShapes():Generator<void,void>{for(const k of new Set([...SHOALS,BESIDE,COMPANY].map(s=>s.kind)))yield* ahead('shoal-'+k,()=>shoalModel(k));}
/** The sonar calls them: how far it is heard (m), how many come, for how long they stay (s), how near they come (m); from far off they hurry (so many times as fast). */
export const CALL={/** So fast the ring runs out (m/s, actions.ts PING.speed): each answers when it gets there. */ring:20,reach:75,most:3,stay:22,near:[4.2,5,5.8],hurry:8} as const;
/** So far a giant's middle stays off the middle of the stream (m): half its length, the tunnel, and what it leans aside for you. */
export const GIANT_OFF=20;
export type CastHost={U:WaterUniforms;tier:Tier;/** y of the floor (local metres), remembered for what stands still. */floor(x:number,z:number):number;here(x:number,z:number):boolean;/** The nearest plant of a kind within some metres. */find(kind:'anemone'|'rock'|'grass',x:number,z:number,within:number):{x:number;y:number;z:number;s:number}|null;/** The nearest bare floor: nothing hard within r metres. */free(x:number,z:number,r:number):{x:number;z:number};/** The hard round things within m metres that reach higher than `low`, into `out` (x, y, z, radius ...); `stones` = another number whenever some came or went. */rocks?(x:number,z:number,m:number,low:number,out:number[]):void;stones?():number;/** Something came or went. */changed():void;/** One you called is with you now. */met?(kind:CastKind,x:number,y:number,z:number):void;/** Soft shine of living lamps here (null = gone). */shine(id:string,l:[number,number,number,T.Color][]|null):void};
const ACT=new T.Vector3(),JELLY_SHINE=['#ffc27a','#bfe4ff','#ff9be4','#7dffd8'].map(h=>new T.Color(h)),ANGLER_SHINE=new T.Color('#8dffe4').multiplyScalar(.8);
export function createCast(o:CastHost){
 const {U,tier}=o,group=new T.Group(),live=new Map<string,{e:CastEntry;a:Life;x:number;z:number;y:number;/** The middle of its round now (the animal reads it). */at:V3;/** When the ring of the whistle gets there, when it got there last. */due?:number;heard?:number;/** The hard things round its round (second cast), and where that was: written again when a piece of floor has come, or when it has drifted. */rocks?:number[]|null;rx?:number;rz?:number;/** One who comes by: so long it is on its way to you and may leave home further. */until?:number}>(),proto:T.Object3D[]=[],proto2:T.Object3D[]=[],kept:{dispose():void}[]=[];group.name='under-cast';
 let lastAt:V3=[0,0,0],metAt=-9,hosted=false;/** The second cast (its own file), and may it wake. */let more:typeof import('./life/more')|null=null,all=false,lastRocks:number[]|null=null,stones=-1;const off=(x:number,z:number)=>offStream(x+ORIGIN.x,z+ORIGIN.z);const make=(e:CastEntry,goal:V3|null=null):Life=>{const x=e.x-ORIGIN.x,z=e.z-ORIGIN.z,base={U,tier,floor:o.floor,seed:1+(Math.abs(Math.round(e.x*7+e.z*3))%97),...(e.n?{n:tier>1?Math.max(1,Math.ceil(e.n/2)):e.n}:{}),...(e.range?{range:e.range}:{})},f=o.floor(x,z),over=(f:number)=>Math.min(-1.3,e.down?Math.max(f+1.6,-e.down):f+(e.up??0)),y=over(f),scale=(v:number)=>e.big?{scale:v*e.big}:{};let at:V3=[x,y,z];
  if(e.by){const p=o.find(e.by,x,z,e.by==='anemone'?14:9);if(p)at=e.by==='anemone'?[p.x,p.y+.55*p.s,p.z]:e.by==='rock'?[p.x+1.6*p.s,y,p.z+.6*p.s]:[p.x,y,p.z];}
  else if(ROOM[e.kind]){const p=o.free(x,z,ROOM[e.kind]!),F=o.floor(p.x,p.z);at=[p.x,e.up?over(F):F,p.z];}
  if(isMore(e.kind)){// a rock's neighbour stands on bare floor beside it, and over the floor that is there
   if(e.by==='rock'){const p=o.find('rock',x,z,9),q=o.free(p?p.x+1.5*p.s+.4:x,p?p.z+.5*p.s:z,1);at=[q.x,over(o.floor(q.x,q.z)),q.z];}
   lastAt=at;return second(e.kind,e,{...base,at,...scale(1)});}
  if(goal)at=goal;lastAt=at;switch(e.kind){
   case'turtle':return createTurtle({...base,at,...scale(1.2)});case'dolphin':return createDolphins({...base,at});case'octopus':return createOctopus({...base,at,range:e.range??3.4,...scale(1.5)});
   case'jelly':{const n=Math.max(2,Math.round((e.n??6)*[1,.8,.5][tier])),w=e.wide??9,spots=Array.from({length:n},(_,i):JellySpot=>{const s=base.seed+i*3,X=x+(hash(s)-.5)*w,Z=z+(hash(s+1)-.5)*w;return [X,Math.min(-1.6,o.floor(X,Z)+(e.up??5)*.55+hash(s+2)*(e.tall??4)),Z,(.55+.75*hash(s+7))*(e.big??1),(Math.floor(hash(s+11)*3.99)) as 0|1|2|3];});o.shine(e.id,spots.map(q=>[q[0],q[1],q[2],JELLY_SHINE[q[4]].clone().multiplyScalar(.62)]));return createJellies({U,tier,spots,fine:3});}
   case'eagle':return createEagleRays({...base,at});case'stingray':return createStingray({...base,at,range:e.range??6,sand:SAND});case'seahorse':return createSeahorses({...base,at});case'eel':return createEels({...base,at,sand:SAND});case'moray':return createMoray({...base,at,yaw:e.yaw??0,den:e.den});case'crab':return createCrabs({...base,at,range:e.range??2.4});
   default:return createSchool({...base,at,kind:e.kind as keyof typeof FISH,scale:FISH[e.kind as keyof typeof FISH].scale,...(e.kind==='clown'?{range:.25}:{}),...(e.n||tier?{}:{n:FISH[e.kind as keyof typeof FISH].n})});}};
 /** Stone is only in the way of those who swim low enough for it. */
 function hard(e:CastEntry,at:V3,out:number[]){o.rocks?.(at[0],at[2],(e.range??3)+7,at[1]-6,out);}
 function second(k:MoreKind,e:CastEntry,b:LifeOptions&{at:V3;range?:number}):Life{const spots:[number,number][]=[];
  // stars lie on bare sand, each on its own
  if(k==='starfish'){const n=b.n??[6,5,3][tier],s=b.seed!;for(let i=0;i<n;i++){const a=i*2.39996+s,r=3.1*Math.sqrt((i+.4)/n),q=o.free(b.at[0]+Math.cos(a)*r,b.at[2]+Math.sin(a)*r,.5);if(!spots.some(p=>(p[0]-q.x)**2+(p[1]-q.z)**2<1.1))spots.push([q.x,q.z]);}}
  // the lamp stands still at `at`: so can the glow round it
  if(k==='angler')o.shine(e.id,[[b.at[0],b.at[1],b.at[2],ANGLER_SHINE]]);
  const rocks=lastRocks=[] as number[];hard(e,b.at,rocks);
  return more!.CREATE[k]({...b,off,clear:CLEAR[k],rocks,...(spots.length?{spots}:{})});}
 /** As you go down (nobody looks yet) the first who roams near is already on its way to you: where, or null. */
 const greets=(e:CastEntry,who:{x:number;z:number;yaw:number}):V3|null=>{const l0=LEASH[e.kind];if(!l0||l0<18||hosted||U.uTime.value-metAt>2.2)return null;const L=l0*HOST,hx=e.x-ORIGIN.x,hz=e.z-ORIGIN.z;let X=who.x+Math.sin(who.yaw+.3)*13-hx,Z=who.z+Math.cos(who.yaw+.3)*13-hz;const l=Math.hypot(X,Z),k=Math.min(1,L/Math.max(l,.01));if(l>L+4)return null;X=hx+X*k;Z=hz+Z*k;if(!o.here(X,Z)||o.floor(X,Z)>-2)return null;hosted=true;return [X,Math.min(-1.2,o.floor(X,Z)+(e.up??2)),Z];};
 // those that were called: where each is now, when it goes again, whether it has said hello
 const called=new Map<string,{slot:number;until:number;hello:number}>(),HERE:V3=[0,0,0],find_=(g:T.Object3D):boolean=>{const m=((g as T.InstancedMesh).isInstancedMesh?g:g.children.find(c=>(c as T.InstancedMesh).isInstancedMesh)) as T.InstancedMesh|undefined;if(!m)return false;const a=m.instanceMatrix.array;for(let i=0;i<m.count;i++){const j=i*16;if(Math.abs(a[j])+Math.abs(a[j+1])+Math.abs(a[j+2])<.05)continue;HERE[0]=a[j+12];HERE[1]=a[j+13];HERE[2]=a[j+14];return true;}return false;};
 const drop=(id:string)=>{const k=live.get(id);if(!k)return;live.delete(id);called.delete(id);group.remove(k.a.group);k.a.dispose();if(k.e.kind==='jelly'||k.e.kind==='angler')o.shine(id,null);o.changed();};
 // the shoals: one shader a kind, a mesh each, all there from the start (a few kB), asleep when far
 const paints=new Map<string,ReturnType<typeof shoalMaterial>>(),share=[1,.7,.45][tier],shoals:ShoalMesh[]=SHOALS.map(s=>{let m=paints.get(s.kind);if(!m)paints.set(s.kind,m=shoalMaterial(U,s.kind));const e=createShoal(m,s,share,tier);group.add(e.mesh);return e;});
 // company: a shoal of its own that is always somewhere near the way you swim, wherever nobody else is; it moves only while it is out of sight
 const [beside,company]=[BESIDE,COMPANY].map(c=>{const s={...c,y:-90},e=createShoal(paints.get(s.kind)!,s,share,tier);group.add(e.mesh);shoals.push(e);return e;}),settle=(who:{x:number;y:number;z:number;yaw:number},far:number)=>{const R=company.R;for(const a of [0,.5,-.5,1,-1,1.6,-1.6]){const X=who.x+Math.sin(who.yaw+a)*far,Z=who.z+Math.cos(who.yaw+a)*far;if(!o.here(X,Z))continue;const f=o.floor(X,Z);if(f>-2.6||Math.max(o.floor(X+6,Z),o.floor(X-6,Z),o.floor(X,Z+5),o.floor(X,Z-5))>-1.9||SHOALS.some(q=>Math.hypot(q.x-X,q.z-Z)<R+30))continue;const y=Math.min(-1.25,Math.max(f+1.5,Math.min(f+4.5,who.y)));company.to(X,y,Z);/* the blue ones on the side with water */let there=false;for(const e of [1,-1]){const x=X+Math.cos(who.yaw+a)*7.5*e,z=Z-Math.sin(who.yaw+a)*7.5*e;if(!o.here(x,z)||o.floor(x,z)>-2.4)continue;beside.to(x,Math.min(-1.2,Math.max(o.floor(x,z)+1.2,y-.4)),z);there=true;break;}if(!there)beside.to(X,-90,Z);return true;}return false;};let look=0;
 // the great ones, one at a time
 const giants=new Map<GiantKind,Giant>();let rest=16,turn=0,ask=0,side=1,awake=false;
 // nobody new before you for a while: one that suits the depth comes by, out of the haze ahead. It takes the place of the farthest one awake, so there are never more than before
 const passing:{e:CastEntry;until:number}[]=[],met=new Map<string,number>();let alone=0,passed=0;
 const company_=(who:{x:number;y:number;z:number;yaw:number;vx:number;vz:number},dt:number)=>{const v=Math.hypot(who.vx,who.vz);if(!all||v>9){alone=0;return;}const a=v>.8?Math.atan2(who.vx,who.vz):who.yaw,fx=Math.sin(a),fz=Math.cos(a),now=U.uTime.value;
  for(const k of live.values()){if(!isMore(k.e.kind))continue;const x=k.at[0]-who.x,z=k.at[2]-who.z,d=Math.hypot(x,z),on=k.e.id.startsWith('pass');/* who lies deep below you is no company */if(d<(on?70:26)&&Math.abs(k.at[1]-who.y)<16&&x*fx+z*fz>d*(on?.3:.64)){alone=0;return;}}
  if((alone+=dt)<2.4)return;alone=1.2;/* those that came by before and are out of sight have gone home */for(let i=passing.length-1;i>=0;i--){const k=live.get(passing[i].e.id);if(!k||Math.hypot(k.at[0]-who.x,k.at[2]-who.z)>SEE[k.e.kind])passing.splice(i,1);}if(passing.length>2)return;const l=[...PASS].sort((p,q)=>(met.get(p.kind)??0)-(met.get(q.kind)??0));
  /* straight ahead first, whoever it is */for(const turn of [.08,-.16,.32,-.45])for(const p of l){const far=Math.min(U.uSight.value,SEE[p.kind])+p.range*.8+1,x=who.x+Math.sin(a+turn)*far,z=who.z+Math.cos(a+turn)*far;if(!o.here(x,z))continue;const f=-o.floor(x,z);if(f<p.from||f>p.to||/* those of the floor only when you swim near it */p.up&&f+who.y>8||off(x,z)<(CLEAR[p.kind]??6)+p.range+3)continue;
    const e:CastEntry={id:'pass'+passed++,kind:p.kind,x:x+ORIGIN.x,z:z+ORIGIN.z,range:p.range,...(p.n?{n:p.n}:{}),...(p.up?{up:p.up}:{down:Math.max(2.4,Math.min(f-2.5,-who.y+.4))})};passing.push({e,until:now+25});alone=0;return;}};
 const wants=(who:{x:number;y:number;z:number;yaw:number;vx:number;vz:number})=>{const lead=1.6,X=who.x+ORIGIN.x,Z=who.z+ORIGIN.z,sight=U.uSight.value,l=[...around(X,Z,112).filter(e=>all||!isMore(e.kind)),...passing.map(q=>q.e)].map(e=>{const reach=(e.kind==='jelly'?(e.wide??9)*.5:e.range??3)*.8,see=Math.min(sight,SEE[e.kind])+reach,d=Math.min(Math.hypot(e.x-X,e.z-Z),Math.hypot(e.x-X-who.vx*lead,e.z-Z-who.vz*lead))-see;return {e,d};});return l;};
 return{group,live,shoals,giants,
  /** The great ones come as a file of their own, with the last things. */
  async load(chew:<R>(w:Generator<void,R>)=>R|Promise<R>=w=>whole(w)){const m=await import('./life/giants');for(const k of m.GIANTS)giants.set(k,await chew(m.giantSteps(U,k,tier)));},
  /** The second cast's file and shapes: they come when the first animals are awake, so nobody waits for them. */
  async loadMore(chew:<R>(w:Generator<void,R>)=>R|Promise<R>=w=>whole(w)){const m=await import('./life/more');for(const [n,make_] of m.MODELS)await chew(ahead(n,make_));more=m;},
  /** Every animal's shader and shape once, before the dive: they stay for good. What comes back is to be drawn once, then hidden. */
  warm():T.Object3D[]{return [...whole(this.warming()),...(more?whole(this.warmingMore()):[])];},
  /** The same in steps: a patch of a shape, then an animal. */
  *warming():Generator<void,T.Object3D[]>{for(const [n,make_] of MODELS)yield* ahead(n,make_);for(const k of Object.keys(SEE) as CastKind[]){if(isMore(k))continue;yield;const a=make({id:'proto-'+k,kind:k,x:ORIGIN.x+6,z:ORIGIN.z+20,up:4,...(k==='jelly'?{n:4}:{})});if(k==='jelly')o.shine('proto-jelly',null);a.group.traverse(m=>{m.visible=true;if((m as T.InstancedMesh).isInstancedMesh)proto.push(m);});kept.push(a);}
   for(const g of giants.values())proto.push(g.mesh);return proto;},
  /** The second cast's: one of each kind. */
  *warmingMore():Generator<void,T.Object3D[]>{if(more)for(const k of MORE_KINDS){yield;const a=make({id:'proto-'+k,kind:k,x:ORIGIN.x+6,z:ORIGIN.z+20,up:4});if(k==='angler')o.shine('proto-angler',null);a.group.traverse(m=>{m.visible=true;if((m as T.InstancedMesh).isInstancedMesh)proto2.push(m);});kept.push(a);}return proto2;},
  warmedMore(){all=!!more;/* its file did not come: the first animals are there as ever */for(const m of proto2){m.removeFromParent();m.visible=false;}o.changed();},
  /** The moment they have been drawn once. */
  warmed(){awake=true;for(const m of proto){if(!(m.name.startsWith('life-')&&[...giants.values()].some(g=>g.mesh===m)))m.removeFromParent();m.visible=false;}for(const g of giants.values())group.add(g.mesh);o.changed();},
  meet(t:number,who:{x:number;y:number;z:number;yaw:number}){for(const m of paints.values())m.uniforms.uShift.value=t;metAt=t;hosted=false;settle({...who,y:-2.4},15);},
  /** Pictures: let this one pass now. */
  call(k:GiantKind,who:{x:number;y:number;z:number;yaw:number},s=1){for(const g of giants.values())g.stop();giants.get(k)?.start(who,s);rest=60;},
  /** The sonar: the nearest that roam come to you, stay a while and say hello. Is nobody near, a turtle or the dolphins come out of the blue. How many heard it. */
  come(who:{x:number;y:number;z:number;yaw:number},t:number):number{if(!awake)return 0;const l:{id:string;d:number}[]=[];for(const [id,k] of live){if(!LEASH[k.e.kind]||!find_(k.a.group))continue;const d=Math.hypot(HERE[0]-who.x,HERE[1]-who.y,HERE[2]-who.z);if(d<CALL.reach)l.push({id,d});}
   l.sort((a,b)=>a.d-b.d);called.clear();this.hear(who,t);
   if(!l.length){const kind:CastKind=turn%2?'turtle':'dolphin';for(const a of [.5,-.5,1.1,-1.1,1.9,-1.9,3.1]){const X=who.x+Math.sin(who.yaw+a)*34,Z=who.z+Math.cos(who.yaw+a)*34;if(!o.here(X,Z)||o.floor(X,Z)>-2.6)continue;const e:CastEntry={id:'called',kind,x:X+ORIGIN.x,z:Z+ORIGIN.z,up:2};drop('called');const at:V3=[X,Math.min(-1.2,Math.max(o.floor(X,Z)+1.6,who.y)),Z];live.set(e.id,{e,a:make(e,at),at:lastAt,x:X,z:Z,y:o.floor(X,Z)});const k=live.get(e.id)!;group.add(k.a.group);k.a.update(t,0,who);o.changed();l.push({id:e.id,d:34});turn++;break;}}
   l.slice(0,CALL.most).forEach((q,i)=>called.set(q.id,{slot:i,until:t+CALL.stay,hello:-1}));return Math.min(l.length,CALL.most);},
  /** Every animal that lives within so many metres, the nearest first (the sonar): where it is now, or its home while it is not made. */
  nearby(x:number,z:number,reach:number):{id:string;kind:CastKind;x:number;y:number;z:number;d:number}[]{const l:{id:string;kind:CastKind;x:number;y:number;z:number;d:number}[]=[],put=(id:string,kind:CastKind,X:number,Y:number,Z:number)=>{const d=Math.hypot(X-x,Z-z);if(d<reach)l.push({id,kind,x:X,y:Y,z:Z,d});};
   for(const [id,k] of live)if(find_(k.a.group))put(id,k.e.kind,HERE[0],HERE[1],HERE[2]);for(const e of around(x+ORIGIN.x,z+ORIGIN.z,reach)){const X=e.x-ORIGIN.x,Z=e.z-ORIGIN.z;if(live.has(e.id)||!o.here(X,Z)||!all&&isMore(e.kind))continue;const f=o.floor(X,Z);if(f<(e.kind==='eel'?-6:-1.3))put(e.id,e.kind,X,Math.min(-1.3,e.down?Math.max(f+1.6,-e.down):f+(e.up??.4)),Z);}return l.sort((a,b)=>a.d-b.d);},
  /** The ring of the whistle or the sonar: the second cast answers it where it is, each in its own way, when it gets there. */
  hear(who:{x:number;y:number;z:number},t:number){for(const k of live.values())if(k.a.hear&&find_(k.a.group)){const d=Math.hypot(HERE[0]-who.x,HERE[1]-who.y,HERE[2]-who.z);if(d<CALL.reach)k.due=t+d/CALL.ring;}},
  /** Who is on the way to you or with you (tests). */get called(){return called;},
  /** What to make now, or null (one at a time; the world does it between two pictures). */
  next(who:{x:number;y:number;z:number;yaw:number;vx:number;vz:number},dt:number):(()=>void)|null{ask-=dt;if(ask>0||!awake)return null;ask=.12;if((look+=.12)>1){look=0;const s=company.s,far=Math.min(U.uSight.value,60)+company.R;if(Math.hypot(s.x-who.x,s.z-who.z)>far+4&&Math.hypot(who.vx,who.vz)>.8)settle(who,far+2);}company_(who,.12);const l=wants(who);for(const id of [...live.keys()]){const k=l.find(q=>q.e.id===id);if(called.has(id)?false:!k||k.d>26)drop(id);}
   const now=U.uTime.value,rank=(q:{e:CastEntry;d:number})=>q.d-(passing.some(p=>p.e===q.e&&p.until>now)?60:0);const near=l.filter(q=>q.d<8).sort((a,b)=>rank(a)-rank(b)||a.e.id.localeCompare(b.e.id)).slice(0,AWAKE[tier]);for(const q of near){if(live.has(q.e.id)||!o.here(q.e.x-ORIGIN.x,q.e.z-ORIGIN.z)||/* on dry land; garden eels want real depth */o.floor(q.e.x-ORIGIN.x,q.e.z-ORIGIN.z)>(q.e.kind==='eel'?-6:-1.3))continue;if(live.size>=AWAKE[tier]){let far='',d=-1e9;for(const id of live.keys())if(!near.some(n=>n.e.id===id)&&!called.has(id)){const v=l.find(n=>n.e.id===id)?.d??1e9;if(v>d){d=v;far=id;}}if(!far)return null;drop(far);}
    const e=q.e;return()=>{if(live.has(e.id))return;lastRocks=null;const a=make(e,greets(e,who));met.set(e.kind,(met.get(e.kind)??0)+1);live.set(e.id,{e,a,until:passing.find(p=>p.e===e)?.until,at:lastAt,rocks:lastRocks,rx:lastAt[0],rz:lastAt[2],x:e.x-ORIGIN.x,z:e.z-ORIGIN.z,y:o.floor(e.x-ORIGIN.x,e.z-ORIGIN.z)});group.add(a.group);a.update(U.uTime.value,0,who);o.changed();};}return null;},
  frame(dt:number,t:number,who:{x:number;y:number;z:number;yaw:number}){const c=U.uCam.value;const fx=Math.sin(who.yaw),fz=Math.cos(who.yaw),S=o.stones?.()??0;if(S!==stones){stones=S;for(const k of live.values())if(k.rocks){k.rx=k.at[0];k.rz=k.at[2];hard(k.e,k.at,k.rocks);}}for(const [id,k] of live){if(k.due&&t>=k.due){k.due=0;k.heard=t;k.a.hear?.(t);}
    const c_=called.get(id);if(c_&&dt>0){if(t>c_.until)called.delete(id);else if(find_(k.a.group)){/* it is led by where it is now: its round is laid so that its way comes past you, each on its own side */const A=k.at,w=who.yaw+[.55,-.65,.05][c_.slot]+.35*Math.sin(t*.4+c_.slot*2),r=CALL.near[c_.slot],X=who.x+Math.sin(w)*r-HERE[0],Y=who.y+.35-.3*c_.slot-HERE[1],Z=who.z+Math.cos(w)*r-HERE[2],d=Math.hypot(who.x-HERE[0],who.y-HERE[1],who.z-HERE[2]),e=Math.min(1,dt*1.5);
      A[0]+=X*e;A[1]+=Y*e;A[2]+=Z*e;/* too near: its round is moved away from you */const p=Math.max(0,4.4-d)*dt*9/Math.max(.3,d);A[0]-=(who.x-HERE[0])*p;A[2]-=(who.z-HERE[2])*p;const l=Math.hypot(A[0]-who.x,A[2]-who.z);if(l>15){A[0]=who.x+(A[0]-who.x)*15/l;A[2]=who.z+(A[2]-who.z)*15/l;}A[1]=Math.min(-1.1,Math.max(o.floor(A[0],A[2])+1,Math.max(who.y-3,Math.min(who.y+3,A[1]))));
      const far=Math.max(0,Math.min(1,(d-7)/24));k.a.update(t,dt*(1+(CALL.hurry-1)*far),who);if(c_.hello<0&&d<7.5){c_.hello=t;c_.until=Math.max(c_.until,t+12);o.met?.(k.e.kind,HERE[0],HERE[1],HERE[2]);}/* hello: it rocks from side to side, twice */const g=k.a.group,h=t-c_.hello,q=c_.hello<0||h>1.8?0:Math.sin(h*7)*.34*Math.sin(Math.min(1,h/1.8)*Math.PI);if(q||g.rotation.z){g.rotation.set(0,0,q);g.position.set(HERE[0],HERE[1],HERE[2]).applyEuler(g.rotation).multiplyScalar(-1).add(ACT.set(HERE[0],HERE[1],HERE[2]));g.updateMatrix();}continue;}}
    // the roamers are curious: their round drifts to the water in front of you, never far from home
    const eager=!!k.heard&&t-k.heard<12,D=DRIFT[k.e.kind],L0=D?(D>9&&k.until&&t<k.until?42:D*(eager?2.4:1)):LEASH[k.e.kind],L=L0&&!D&&k.e.id.startsWith('beach')?L0*HOST:L0,big=D&&D>9;if(L&&dt>0&&Math.hypot(who.x-k.x,who.z-k.z)<L+(big?38:26)){const A=k.at,side=(hash(k.e.x)-.5)*7;const F=big?FRONT:8.5;let X=who.x+fx*F+fz*side-k.x,Z=who.z+fz*F-fx*side-k.z;const l=Math.hypot(X,Z);if(l>L){X*=L/l;Z*=L/l;}const dx=k.x+X-A[0],dz=k.z+Z-A[2],d=Math.hypot(dx,dz),s=Math.min(1,(L===L0&&!eager&&!big?1.3:2.6)*dt/Math.max(d,.01)),nx=A[0]+dx*s,nz=A[2]+dz*s,f=o.floor(nx,nz);
     /* a large one's round never moves into shallow water, nor nearer to the Current than it may swim */if(!big||(f<DEEP||f<o.floor(A[0],A[2]))&&(off(nx,nz)>(CLEAR[k.e.kind as MoreKind]??0)+4||off(nx,nz)>=off(A[0],A[2]))){A[0]=nx;A[2]=nz;
      const y=Math.min(-1.1,Math.max(f+Math.min(1.4,-f*.4),Math.min(k.e.down?-1.1:f+(k.e.up??2)+3.5,who.y+.3+1.6*(hash(k.e.z)-.3))));A[1]+=Math.max(-.7*dt,Math.min(.7*dt,y-A[1]));}
     if(k.rocks&&(A[0]-k.rx!)**2+(A[2]-k.rz!)**2>9){k.rx=A[0];k.rz=A[2];hard(k.e,A,k.rocks);}}
    k.a.update(t,dt,who);}for(const s of shoals)s.look(c,Math.min(U.uSight.value,60));
   let on=false;for(const g of giants.values()){if(g.on)on=true;g.frame(dt,t,who,(x,z)=>o.here(x,z)?o.floor(x,z):null);}
   if(!on&&dt>0&&awake){rest-=dt;if(rest<0&&giants.size){const f=o.floor(who.x,who.z);if(f<-10.5&&who.y<-4.2&&who.y-f>1){const deep=f<-17,order:readonly GiantKind[]=deep?['whale-shark','manta','humpback']:['manta','whale-shark'];const g=giants.get(order[turn++%order.length])!;let ok=false;/* the giants never swim into the Current: they are larger than it. Is one side's way not clear of it, the other is tried, else nobody comes for now */for(let i=0;i<2&&!ok;i++){side=-side;g.start(who,side);ok=g.free((x,z)=>offStream(x+ORIGIN.x,z+ORIGIN.z)>GIANT_OFF);}if(ok)rest=26+18*hash(t);else{g.stop();rest=3;}}else rest=3;}}},
  /** The lens goes round those that live on the floor. */
  keepOff(p:{x:number;y:number;z:number},lens:boolean){for(const k of live.values()){const r=FIRM[k.e.kind];if(!r)continue;const m=(k.a.group as T.InstancedMesh).isInstancedMesh?k.a.group as T.InstancedMesh:k.a.group.children.find(c=>(c as T.InstancedMesh).isInstancedMesh) as T.InstancedMesh|undefined;if(!m?.visible)continue;const a=m.instanceMatrix.array;for(let i=0;i<m.count;i++)giveWay(p,a[i*16+12],a[i*16+13],a[i*16+14],r,lens);}},
  /** The nearest animal of a kind within 30 m (the reef's friend, reefLife.ts), and how it answers: it leans and grows a little round its own middle. */
  friend(kind:CastKind,x:number,z:number){let d=30,best:{x:number;y:number;z:number;m:T.Object3D}|null=null;for(const v of live.values()){if(v.e.kind!==kind)continue;v.a.group.traverse(o_=>{const i=o_ as T.InstancedMesh;if(!i.isInstancedMesh)return;const a=i.instanceMatrix.array;for(let n=0;n<i.count;n++){if(Math.hypot(a[n*16],a[n*16+1],a[n*16+2])<.05)continue;const q=Math.hypot(a[n*16+12]-x,a[n*16+14]-z);if(q<d){d=q;best={x:a[n*16+12],y:a[n*16+13],z:a[n*16+14],m:v.a.group};}}});}
   const b=best as {x:number;y:number;z:number;m:T.Object3D}|null;return b&&{x:b.x,y:b.y,z:b.z,act(tilt:number,s:number){const g=b.m;g.scale.setScalar(s);g.rotation.set(0,0,tilt);g.position.set(b.x,b.y,b.z).applyEuler(g.rotation).multiplyScalar(-s).add(ACT.set(b.x,b.y,b.z));g.updateMatrix();}};},
  /** Nearest animal to the lens (pictures, tests). */
  nearest(){const c=U.uCam.value;let d=99,id='';for(const [k,v] of live)v.a.group.traverse(m=>{const i=m as T.InstancedMesh;if(!i.isInstancedMesh||!i.visible)return;const a=i.instanceMatrix.array;for(let n=0;n<i.count;n++){if(Math.hypot(a[n*16],a[n*16+1],a[n*16+2])<.05)continue;const q=Math.hypot(a[n*16+12]-c.x,a[n*16+13]-c.y,a[n*16+14]-c.z);if(q<d){d=q;id=k;}}});return{d,id};},
  dispose(){for(const id of [...live.keys()])drop(id);for(const s of shoals)s.dispose();for(const m of paints.values())m.dispose();for(const k of kept)k.dispose();for(const g of giants.values())g.dispose();}};}
export type Cast=ReturnType<typeof createCast>;
