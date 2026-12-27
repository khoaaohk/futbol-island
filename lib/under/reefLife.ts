/**
 * What the seven dive spots keep for you in the big sea, as in the island's old dive rooms: eight things to clear up or pick up, the reef's friend (wave, high five), today's sparkle and
 * the whale that goes over. Same save (`fi2-dive-reef-v1`), same coins (once), same words, same rules (diveJourney.ts, diveDelight.ts, diveSparkle.ts); only the place is new. One reef is
 * awake at a time: the one you are at. 2 draws at most, no lamp, no own loop. Loaded with the island's side of the sea only.
 */
import * as T from 'three';
import type {SeaPorts} from '../town/sandLazy';
import {DIVE_SPOTS,diveTaskFinds,diveWreckIslandScale,type DiveSpot} from '../town/water/diveSpots';
import {addPickup,DIVE_REEF_KEY,journeyPickups,markRestored,markWhale,parseDiveReef,REEF_RESTORE_CARD,REEF_RESTORE_COINS,reefRunId,setHearts,type DivePickup,type DiveReefSave} from '../town/water/diveJourney';
import {DIVE_FRIENDS,EMOTE,emoteAmount,emoteHeart,emoteNote,friendDoneNote,friendFarNote,friendRunId,WHALE,WHALE_NOTE,whalePlan,whalePose,whaleRunId,type DiveEmote} from '../town/water/diveDelight';
import {localDate,markSparkle,SPARKLE,sparkleCardTitle,sparkleDone,sparkleRunId,sparkleSpot} from '../town/water/diveSparkle';
import {Shape,rgb,type V3} from './shapes';
import {FINISH,WATER_GLSL,type WaterUniforms} from './water';
import {ORIGIN} from './stretch';
import {jolt,knocks} from './life/kit';
import type {SeaMark} from './seaMap';
import type {CastKind} from './castList';
/** What the sea lends to this file. */
export type ReefHost={scene:T.Scene;U:WaterUniforms;/** The material of things that stand on the floor. */solid:T.Material;floor(x:number,z:number):number;here(x:number,z:number):boolean;free(x:number,z:number,r:number):{x:number;z:number};shine(id:string,l:[number,number,number,T.Color][]|null):void;puff(x:number,y:number,z:number,n:number,wide?:number):void;cheer():void;/** The diver's own arm. */greet(kind:DiveEmote):void;changed():void;/** The nearest animal of a kind (null = none within reach), and how it answers: `tilt` rad, `s` size. */animal(kind:CastKind,x:number,z:number):Animal|null;say(title:string,line:string,credit?:string):void;/** Somebody you can bump into (bump.ts). */join?(kind:string,m:T.Object3D):void};
export type Animal={x:number;y:number;z:number;act(tilt:number,s:number):void};
export type Who={x:number;y:number;z:number;yaw:number;under:number};
/** A reef wakes this near (m), a pickup is reached this near, friends greet this near (they are bigger here than in the old rooms). */
export const REEF_AT={wake:40,sleep:52,pick:1.7,greet:4.6,see:13,again:2000} as const;
/** The friend of each reef among the animals that live there (castList.ts); the pufferfish has its own model here. */
export const FRIEND_KIND:Readonly<Record<string,CastKind|null>>={'captains-cup':'crab','pauls-grotto':'octopus','kelp-trawler':'seahorse','ray-meadow':'stingray','moon-arch':'jelly','ball-crate':null,'turtle-pool':'turtle'};
/** Where a room's point lies in the sea (local metres). */
export const reefPoint=(s:DiveSpot,p:{x:number;z:number})=>{const k=diveWreckIslandScale(s);return{x:s.x-ORIGIN.x+p.x*k,z:s.z-ORIGIN.z+p.z*k};};
export const reefCount=(s:DiveSpot,save:DiveReefSave,found:readonly string[])=>{const t=diveTaskFinds(s);return{n:(save.zones[s.id]?.length??0)+t.filter(f=>found.includes(f.id)).length,total:journeyPickups(s).length+t.length};};
export const readReef=():DiveReefSave=>{try{return parseDiveReef(JSON.parse(localStorage.getItem(DIVE_REEF_KEY)??'null'),DIVE_SPOTS);}catch{return parseDiveReef(null,DIVE_SPOTS);}};
const write=(s:DiveReefSave)=>{try{localStorage.setItem(DIVE_REEF_KEY,JSON.stringify(s));}catch{/* private mode */}};
const PALE=rgb('#fff3dc'),DARK=rgb('#22384a');
/** One thing to pick up, about 0.5 m, standing on y = 0. Tells litter from treasure at a glance: litter is grey, sharp and man-made. */
export function pickupShape(p:Pick<DivePickup,'kind'|'name'|'color'>):Shape{const s=new Shape(),c=rgb(p.color);
 if(/can$/.test(p.name)){s.lathe([0,0,0],[[0,0],[.15,0],[.17,.03],[.17,.42],[.14,.47],[.13,.45],[0,.45]],14,{c:rgb('#a9b8c2'),tip:[0,.1]});s.lathe([0,.09,0],[[.176,0],[.176,.27]],14,{c:rgb('#d8574a')});s.lathe([0,.19,0],[[.180,0],[.180,.07]],14,{c:PALE});s.box([.03,.48,0],[.10,.02,.05],{c:DARK});const o=new Shape();o.add(s,[0,.17,-.2],.5,1,1.35);return o;}
 if(/bottle$/.test(p.name)){s.lathe([0,0,0],[[0,0],[.13,0],[.16,.04],[.16,.36],[.06,.52],[.06,.60],[0,.60]],14,{c,tip:[.1,.3]});s.lathe([0,.58,0],[[0,.09],[.075,.09],[.075,0]].reverse() as [number,number][],10,{c:rgb('#e2574a')});s.lathe([0,.12,0],[[.166,0],[.166,.16]],14,{c:rgb('#3f8fd0')});const o=new Shape();o.add(s,[0,.15,-.28],-.6,1,1.42);return o;}
 if(/net$/.test(p.name)){for(let i=0;i<6;i++){const a=i*1.05,q:V3[]=[];for(let k=0;k<=8;k++){const t=k/8*2-1;q.push([Math.cos(a)*t*.42+Math.sin(k*2+i)*.05,.05+.26*(1-t*t)*(.6+.4*Math.sin(i*2.1)),Math.sin(a)*t*.42]);}s.tube(q,q.map(()=>.022),5,{c,ao:[.8,1]});}for(const r of [.18,.32]){const q:V3[]=[];for(let k=0;k<=14;k++){const a=k/14*6.283;q.push([Math.cos(a)*r,.33-r*.7+.03*Math.sin(a*3),Math.sin(a)*r]);}s.tube(q,q.map(()=>.02),5,{c});}for(let i=0;i<3;i++)s.blob([Math.cos(i*2.1)*.42,.09,Math.sin(i*2.1)*.42],[.09,.09,.09],{c:rgb('#ff9a3a')},{seg:10,rings:6});return s;}
 if(/cap$/.test(p.name)){s.lathe([0,0,0],[[0,.03],[.26,.03],[.30,0],[.28,.12],[.22,.16],[0,.17]],22,{c,tip:[0,.25]},{wob:(a,k)=>1+(k<.6?.05*Math.cos(a*11):0)});const o=new Shape();o.add(s,[0,.12,0],0,1,.5);return o;}
 if(/shell$/.test(p.name)){const q:V3[]=[],r:number[]=[];for(let k=0;k<=30;k++){const t=k/30,a=t*15,R=.26*(1-t)+.02;q.push([Math.cos(a)*R*.55,.14+t*.42,Math.sin(a)*R*.55]);r.push(.16*(1-t)+.012);}s.tube(q,r,8,{c,tip:[0,.5]},{ball:true});const o=new Shape();o.add(s,[0,.10,-.16],.4,1.1,1.0);return o;}
 if(/starfish$/.test(p.name)){for(let i=0;i<5;i++){const a=i*1.2566;s.tube([[0,.09,0],[Math.cos(a)*.18,.09,Math.sin(a)*.18],[Math.cos(a+.1)*.36,.05,Math.sin(a+.1)*.36]],[.13,.10,.035],8,{c,tip:[0,.35]},{ball:true,flat:.7});}s.blob([0,.10,0],[.15,.09,.15],{c},{seg:12,rings:6});return s;}
 if(/glass$/.test(p.name)){for(const [x,z,r,h,k] of [[0,0,.20,.13,'#7fd6c2'],[.24,.10,.13,.09,'#8fd0f0'],[-.12,.25,.12,.09,'#bfe89a']] as const)s.blob([x,h*.8,z],[r,h,r*.8],{c:rgb(k),tip:[.2,.6]},{seg:12,rings:7,rough:.12,seed:4});return s;}
 // a lost kit badge: a shield with a ball on it
 s.sheet(10,6,(u,v)=>{const w=.24*(1-Math.pow(v,2.6)*.96),x=(u-.5)*2*w;return[x,.52-.50*v,.05-.08*(x/.24)*(x/.24)];},{c,tip:[0,.2]});s.sheet(10,6,(u,v)=>{const w=.24*(1-Math.pow(v,2.6)*.96),x=(.5-u)*2*w;return[x,.52-.50*v,.0-.08*(x/.24)*(x/.24)];},{c});s.blob([0,.32,.055],[.11,.11,.035],{c:PALE},{seg:12,rings:6});s.blob([0,.32,.085],[.045,.045,.02],{c:DARK},{seg:5,rings:3});return s;}
/** Puff the pufferfish: a round golden body with soft spikes, big kind eyes, small fins. About 0.7 m. */
export function pufferShape():Shape{const s=new Shape(),Y=rgb('#f4b63c'),B=rgb('#fff6dc'),O=rgb('#d9822a');s.blob([0,0,0],[.36,.33,.40],{c:Y,tip:[0,.1]},{seg:20,rings:12});for(let i=0;i<s.n;i++){const y=s.pos[i*3+1],k=Math.max(0,Math.min(1,(.02-y)/.12));for(let j=0;j<3;j++)s.col[i*3+j]+=(B[j]-s.col[i*3+j])*k;}
 for(let i=0;i<34;i++){const h=1-2*(i+.5)/34,a=i*2.4,q=Math.sqrt(1-h*h),n:V3=[Math.cos(a)*q,h,Math.sin(a)*q];if(n[2]>.62)continue;s.tube([[n[0]*.34,n[1]*.31,n[2]*.38],[n[0]*.45,n[1]*.41,n[2]*.50]],[.028,.004],5,{c:h>0?O:B});}
 for(const x of [-1,1]){s.blob([x*.20,.13,.27],[.105,.115,.09],{c:[1,1,1]},{seg:14,rings:9});s.blob([x*.215,.135,.335],[.062,.074,.04],{c:rgb('#14202e')},{seg:12,rings:7});s.blob([x*.23,.165,.368],[.02,.024,.012],{c:[1,1,1]},{seg:6,rings:4});s.sheet(4,3,(u,v)=>[x*(.33+.22*v),(u-.5)*.22*(1-.3*v)-.02,.02-.10*v],{c:O,sway:[0,.5]});}
 s.tube([[-.06,-.03,.392],[0,-.055,.402],[.06,-.03,.392]],[.018,.024,.018],6,{c:rgb('#e8786a')},{ball:true});s.sheet(4,3,(u,v)=>[0,(u-.5)*(.12+.22*v),-.38-.22*v],{c:O,sway:[0,1]});s.sheet(3,2,(u,v)=>[0,.30+.14*v,-.05-.16*u-.08*v],{c:O});return s;}
/** A whale seen from below against the light: a soft dark shape just under the surface. */
const whaleMaterial=(U:WaterUniforms)=>new T.ShaderMaterial({uniforms:{...U,uK:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'varying vec2 q;varying vec3 vP;void main(){q=position.xz;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:WATER_GLSL(0)+/* glsl */`uniform float uK;varying vec2 q;varying vec3 vP;
float el(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y);}
void main(){float beat=sin(uTime*1.5);vec2 p=q;p.x+=.25*sin(p.y*.3-uTime*1.5)*smoothstep(2.,-7.,p.y);float ax=abs(p.x);
 float d=el(p-vec2(0.,1.6),vec2(1.75,5.2));d=min(d,max(ax-1.15*smoothstep(-7.2,-1.,p.y)-.22,max(-7.2-p.y,p.y)));
 vec2 f=vec2(ax-1.5,p.y-2.6);f=mat2(.80,.60,-.60,.80)*f;d=min(d,el(f-vec2(1.7,0.),vec2(2.,.52)));
 vec2 t=vec2(ax-.9,p.y+7.3+.35*ax);t.y+=.15*beat;d=min(d,el(t,vec2(1.35,.50)));
 float a=smoothstep(.30,-.45,d)*uK;if(a<.01)discard;vec3 v=vP-uCam;float w=length(v);a*=1.-smoothstep(uSight*.55,uSight*.95,w);gl_FragColor=vec4(mix(uDown,uAhead,.35)*.62,a*.86);${FINISH}}`});
export function createReefLife(h:ReefHost,sea:SeaPorts,calm:boolean){
 const D=sea.dive,ports=D.ports,shapes=new Map<string,Shape>();let save=readReef(),spot:DiveSpot|null=null,picks:{p:DivePickup;x:number;y:number;z:number;got:boolean}[]=[],things:T.Mesh|null=null,from:number[]=[],spark:{x:number;y:number;z:number;fact:string;treasure:string}|null=null,friendKnown=false,home={x:0,y:0,z:0},animal:Animal|null=null,near=false;
 let look=0,time=0,spin=0,first=true,lastHi=-1e9,mine={x:0,z:0},hi='' as ''|DiveEmote,hiT=0,rest=0,met=false,dust=0,today='';const whale={at:-1,t:-1,stamped:false,cx:0,cz:0,yaw:0},wp={x:0,z:0,k:0},heart={n:0,done:false},greeted=new Set<string>();
 const whaleMat=whaleMaterial(h.U),whaleGeo=new T.PlaneGeometry(9,19).rotateX(-Math.PI/2),over=new T.Mesh(whaleGeo,whaleMat);over.name='under-reef-whale';over.visible=false;over.renderOrder=6;h.scene.add(over);
 const puffMesh=new T.Mesh(pufferShape().geometry(),h.solid);puffMesh.name='under-reef-friend';puffMesh.visible=false;puffMesh.geometry.computeBoundingSphere();h.scene.add(puffMesh);
 /** You can bump into it like any animal of the sea (bump.ts): it rolls away like a ball, rounder than ever. */const K=knocks(1),Q=new Float64Array(8);h.join?.('friend',Object.assign(puffMesh,{knock:K,who:Int16Array.of(0)}));
 const warm=new T.Color('#ffd98a'),cool=new T.Color('#bff4ff'),found=(s:DiveSpot)=>D.saved().spots[s.id]??[],count=(s:DiveSpot)=>reefCount(s,save,found(s));
 const lights=()=>{h.shine('reef',spot?[...picks.filter(p=>!p.got).map(p=>[p.x,p.y+.35,p.z,(p.p.kind==='litter'?cool:warm).clone().multiplyScalar(.42)] as [number,number,number,T.Color]),...(spark?[[spark.x,spark.y+.5,spark.z,new T.Color('#fff2b0')],[spark.x+.35,spark.y+.25,spark.z+.2,warm],[spark.x-.3,spark.y+.8,spark.z-.15,cool]] as [number,number,number,T.Color][]:[])]:null);};
 const away=()=>{if(things){h.scene.remove(things);things.geometry.dispose();things=null;}puffMesh.visible=over.visible=false;spot=null;picks=[];spark=null;animal=null;near=false;hi='';whale.t=-1;h.shine('reef',null);h.changed();};
 const cost=(s:DiveSpot,p:{x:number;z:number},r:number)=>{const q=reefPoint(s,p),f=h.free(q.x,q.z,r);return{x:f.x,y:h.floor(f.x,f.z),z:f.z};};
 const arrive=(s:DiveSpot)=>{away();spot=s;save=readReef();const have=save.zones[s.id]??[],all=new Shape();from=[];
  picks=journeyPickups(s).map(p=>{const q=cost(s,p,.55);from.push(all.idx.length);if(!have.includes(p.i)){let g=shapes.get(p.name);if(!g)shapes.set(p.name,g=pickupShape(p));all.add(g,[q.x,q.y,q.z],p.i*1.9,1.25);}return{p,...q,got:have.includes(p.i)};});from.push(all.idx.length);
  if(all.n){things=new T.Mesh(all.geometry(),h.solid);things.name='under-reef-things';things.matrixAutoUpdate=false;things.geometry.computeBoundingSphere();h.scene.add(things);}
  today=ports.date?.()??localDate();if(!sparkleDone(save.spark,s.id,today)){const q=sparkleSpot(s,today),at=cost(s,q,.8);spark={...at,fact:q.fact,treasure:q.treasure};}
  if(!FRIEND_KIND[s.id]){home=cost(s,{x:5.5,z:7.5},1);home.y+=1.5;puffMesh.visible=true;}friendKnown=false;
  const rnd=ports.rand??Math.random;whale.at=calm||ports.calm?.()?-1:whalePlan(rnd(),rnd(),!!save.whale?.includes(s.id));whale.t=-1;whale.stamped=false;time=0;first=true;lights();h.changed();};
 /** The spot whose reef may wake here. */const woken=(x:number,z:number)=>{let best:DiveSpot|null=null,m=1e9;for(const s of DIVE_SPOTS){const d=Math.hypot(s.x-ORIGIN.x-x,s.z-ORIGIN.z-z);if(d<m){m=d;best=s;}}return best&&m<REEF_AT.wake&&h.here(best.x-ORIGIN.x,best.z-ORIGIN.z)&&picksHere(best)?best:null;};
  const left=()=>{const c=count(spot!);return c.n>=c.total?'All '+c.total+' found here.':`Reef ${c.n} of ${c.total}.`;};
 /** Everything found: the reef is itself again, once. */
 const whole=()=>{const s=spot!,c=count(s);if(c.n<c.total||save.restored.includes(s.id))return;save=markRestored(save,s.id);write(save);ports.credit(reefRunId(s.id),REEF_RESTORE_COINS,`Reef restored · ${s.name}`);h.say(`${REEF_RESTORE_CARD.title}  +${REEF_RESTORE_COINS}`,REEF_RESTORE_CARD.text,REEF_RESTORE_CARD.credit);h.cheer();ports.restored?.(s);};
 const take=(i:number)=>{const q=picks[i],s=spot!;q.got=true;save=addPickup(readReef(),s.id,q.p.i);write(save);if(things){const g=things.geometry.index!;(g.array as Uint16Array|Uint32Array).fill(0,from[i],from[i+1]);g.needsUpdate=true;}h.puff(q.x,q.y+.3,q.z,12,2);h.cheer();lights();
  h.say(q.p.kind==='litter'?`You cleared ${q.p.name}`:`You found ${q.p.name}!`,q.p.kind==='litter'?`The reef says thank you! ${left()}`:left());ports.picked?.(q.p.kind,first);first=false;};
 const F=()=>DIVE_FRIENDS[spot!.id];
 return{/** Before a dive, a bite each: the shapes of what lies at this reef, then the reef itself (all of it was in the first picture below). */
   *prepare(at:{x:number;z:number}):Generator<void,void>{const s=woken(at.x,at.z);if(!s||s===spot)return;for(const p of journeyPickups(s))if(!shapes.has(p.name)){shapes.set(p.name,pickupShape(p));yield;}arrive(s);yield;},
   get spot(){return spot;},get picks(){return picks;},get spark(){return spark;},whale,/** Tests and pictures: the friend's place. */get friendAt(){return animal??home;},
  /** The Say hi button may show. */get near(){return near;},get friend(){return spot?F().name:'';},
  /** A tap waves, a second one within two seconds is the high five. */
  hi(){if(!spot||!near||rest>0&&performance.now()-lastHi>REEF_AT.again)return false;const again=performance.now()-lastHi<REEF_AT.again,kind:DiveEmote=again?'five':'wave';lastHi=again?-1e9:performance.now();if(!again&&hi)return false;hi=kind;hiT=0;met=false;rest=EMOTE.cooldown;h.greet(kind);
   const f=F(),s=spot;save=readReef();emoteHeart(save.hearts?.[s.id]??0,heart);save=setHearts(save,s.id,heart.n);write(save);if(heart.done)ports.credit(friendRunId(s.id),EMOTE.coins,`Reef Pal · ${s.name}`);if(heart.done)h.say(`Best friends with ${f.name}  +${EMOTE.coins}`,friendDoneNote(f).split('! ').slice(1).join('! '));else h.say(emoteNote(f,kind),`Hearts: ${heart.n} of ${EMOTE.hearts}`);ports.emote?.(kind,'start',!greeted.has(s.id));greeted.add(s.id);return true;},
  marks():SeaMark[]{if(!spot)return[];/* the next one only: eight signs would cover the round map */const l:SeaMark[]=[];let m=1e9,n:typeof picks[number]|null=null;for(const p of picks){const d=Math.hypot(p.x-mine.x,p.z-mine.z);if(!p.got&&d<m){m=d;n=p;}}if(n)l.push({id:'reef'+n.p.i,kind:'find',x:n.x,z:n.z});if(spark)l.push({id:'spark',kind:'glow',x:spark.x,z:spark.z});return l;},
  /** What there still is to do at a place, by its name ('' = nothing to tell). */
  told(name:string){const s=DIVE_SPOTS.find(q=>q.name===name);if(!s)return'';const c=count(s);return c.n>=c.total?'Clean and complete':`Reef ${c.n} of ${c.total}`;},
  /** Once a picture. `slow` = you swim (arms free). */
  frame(dt:number,who:Who,slow:boolean){if(dt<=0)return;look-=dt;if(look<=0){look=.4;if(time===0&&spot){/* got ready a while ago: something found since, on the island's own dive? */const have=readReef().zones[spot.id]??[];if(picks.some(p=>p.got!==have.includes(p.p.i)))away();}let best:DiveSpot|null=null,m=1e9;for(const s of DIVE_SPOTS){const d=Math.hypot(s.x-ORIGIN.x-who.x,s.z-ORIGIN.z-who.z);if(d<m){m=d;best=s;}}if(spot&&(spot!==best||m>REEF_AT.sleep))away();if(!spot&&best&&m<REEF_AT.wake&&h.here(best.x-ORIGIN.x,best.z-ORIGIN.z)&&picksHere(best))arrive(best);else if(spot)whole();
    if(spot){const k=FRIEND_KIND[spot.id];animal=k?h.animal(k,who.x,who.z):{x:home.x,y:home.y,z:home.z,act(){}};}}
   if(!spot)return;mine.x=who.x;mine.z=who.z;time+=dt;rest=Math.max(0,rest-dt);
   for(let i=0;i<picks.length;i++){const p=picks[i];if(!p.got&&who.under>.4&&Math.hypot(p.x-who.x,p.y+.28-who.y+.2,p.z-who.z)<(slow?REEF_AT.pick:REEF_AT.pick+.9)){take(i);whole();break;}}
   if(spark){dust-=dt;if(dust<0){dust=.55;h.puff(spark.x,spark.y+.15,spark.z,2,2.6);}if(who.under>.4&&Math.hypot(spark.x-who.x,spark.z-who.z)<SPARKLE.reach&&who.y-spark.y<SPARKLE.high){const q=spark,s=spot;spark=null;save=readReef();save={...save,spark:markSparkle(save.spark,s.id,today)};write(save);ports.credit(sparkleRunId(s.id,today),SPARKLE.coins,`Today’s sparkle · ${s.name}`);h.puff(q.x,q.y+.4,q.z,26,3.2);h.cheer();lights();h.say(`${sparkleCardTitle(q.treasure)}  +${SPARKLE.coins}`,q.fact);ports.sparkle?.();}}
   // the friend: knows you when you come near, answers a wave, puffs up for a high five
   {const a=animal,d=a?Math.hypot(a.x-who.x,a.y-who.y,a.z-who.z):99;near=slow&&who.under>.4&&d<REEF_AT.greet;if(!friendKnown&&d<REEF_AT.see&&d>REEF_AT.greet&&(save.hearts?.[spot.id]??0)<EMOTE.hearts&&time>4){friendKnown=true;h.say(F().name,friendFarNote(F()));}
    let k=0;if(hi){hiT+=dt;k=emoteAmount(hiT);if(hi==='five'&&!met&&hiT>=EMOTE.meet&&a){met=true;h.puff((a.x+who.x)/2,(a.y+who.y)/2+.2,(a.z+who.z)/2,14,2.4);ports.emote?.('five','meet',false);}if(hiT>EMOTE.dur)hi='';}
    const wag=calm?0:Math.sin(hiT*10)*k;if(puffMesh.visible&&a){const b=calm?0:Math.sin(h.U.uTime.value*1.1),t=Math.atan2(who.x-home.x,who.z-home.z),turn=puffMesh.rotation.y;let e=t-turn;while(e>Math.PI)e-=6.2832;while(e<-Math.PI)e+=6.2832;puffMesh.position.set(home.x,home.y+.14*b,home.z);puffMesh.rotation.set(0,turn+/* round to you in one soft bow, no jerk when you come nearer */(spin+=(Math.max(-1.5,Math.min(1.5,e*(d<9?2.2:.4)))-spin)*(1-Math.exp(-dt*3)))*dt,wag*.30);puffMesh.scale.setScalar(1.15*(1+.42*k));
    if(K.live[0]){Q.fill(0);Q[0]=puffMesh.position.x;Q[1]=puffMesh.position.y;Q[2]=puffMesh.position.z;Q[3]=puffMesh.rotation.x;Q[4]=puffMesh.rotation.y;Q[5]=puffMesh.rotation.z;K.news[0]=0;jolt(K,0,Q,h.U.uTime.value,.5);puffMesh.position.set(Q[0],Q[1],Q[2]);puffMesh.rotation.set(Q[3],Q[4],Q[5]);puffMesh.scale.multiplyScalar(1+.34*K.hit[0]);}}else a?.act(wag*.26,1+.10*k);}
   // the whale goes over, once in a visit
   if(whale.at>=0&&whale.t<0&&time>whale.at&&!hi&&who.under>.5&&!whale.stamped){whale.t=0;whale.cx=who.x+Math.sin(who.yaw)*9;whale.cz=who.z+Math.cos(who.yaw)*9;whale.yaw=who.yaw+Math.PI/2;ports.whale?.('pass');h.changed();}
   if(whale.t>=0){whale.t+=dt;const u=whale.t/WHALE.dur;whalePose(u,whale.cx,whale.cz,whale.yaw,wp);over.visible=u<1;over.position.set(wp.x,-.42,wp.z);over.rotation.y=whale.yaw;whaleMat.uniforms.uK.value=wp.k;
    if(!whale.stamped&&u>=.45){whale.stamped=true;save=readReef();if(!save.whale?.includes(spot.id)){save=markWhale(save,spot.id);write(save);ports.credit(whaleRunId(spot.id),WHALE.coins,`Whale friend · ${spot.name}`);const w=WHALE_NOTE.split('! ');h.say(`${w[0]}!  +${WHALE.coins}`,w[1]);ports.whale?.('stamp');}}
    if(u>=1){whale.t=-1;over.visible=false;h.changed();}}},
  /** Drawn once before the dive, so that nothing is made while you swim. */warm:[over,puffMesh] as T.Object3D[],
  dispose(){away();h.scene.remove(over,puffMesh);whaleGeo.dispose();whaleMat.dispose();puffMesh.geometry.dispose();}};
 function picksHere(s:DiveSpot){return journeyPickups(s).every(p=>{const q=reefPoint(s,p);return h.here(q.x,q.z);});}}
export type ReefLife=ReturnType<typeof createReefLife>;
