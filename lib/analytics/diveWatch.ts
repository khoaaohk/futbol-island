/**
 * What the sea tells the visit counter (Dec 26 2026; ids: diveCountIds.ts, shown in /admin by app/admin/SeaSection.tsx). Part of the sea's own page
 * (lib/under/page.ts), so it comes with the sea and nobody who stays on land loads it. page.ts says when a dive starts and ends and passes on what
 * happens; `beat` is its own slow beat (150 ms while you dive), of which this uses one a second: no timer, nothing per frame, no request.
 *
 * Counted: time by way of travel, depth, named place and square of 80 m, each ride with its boosts and leaps, and what was done, as totals. Not counted: a way swum, an order, a clock
 * time, words. While you dive the island sleeps, so the visit counter gets its sample from here (tracker.ts islandFrame): without it a
 * thumb that rests on the stick for a minute was booked as nobody there.
 */
import {count,islandFrame} from './tracker';
import {placeAt} from './islandPlaces';
import {DIVE_BALL,DIVE_DEPTHS,DIVE_DID,DIVE_RIDES,DIVE_STREAM,seaKey,squareOf} from './diveCountIds';
import {seaDay} from './seaDays';
import {onPhone,quiet,seaTime,type SeaTime} from './seaTime';
import {NAMES,ORIGIN} from '../under/stretch';
import {SEA_NAMES} from '../under/seaFinds';
import {NOOKS} from '../under/seaPlaces';
import {readBook,readKept} from '../under/saves';
import {idOf} from '../under/seaIds';
/** What it reads of lib/under/underWorld.ts. Local metres. */
export interface SeaSeen{state:{x:number;y:number;z:number;lifting:boolean};travel:{readonly now:string|null};readonly flow:{readonly mode:number}|null}
type Spot={id:string;x:number;z:number;r:number};
const PLACES:readonly Spot[]=[...NAMES,...SEA_NAMES].map(p=>({id:seaKey(p.id),x:p.x,z:p.z,r:p.r})),HIDDEN:readonly Spot[]=NOOKS.map(n=>({id:seaKey(n.id),x:n.x-ORIGIN.x,z:n.z-ORIGIN.z,r:9}));
const near=(l:readonly Spot[],x:number,z:number)=>l.find(p=>(p.x-x)**2+(p.z-z)**2<p.r*p.r)?.id??'';
const HANDS=new Set<string>([...DIVE_BALL,...DIVE_DID]),RIDES=new Set<string>(DIVE_RIDES);
const say=(id:string,n=1)=>count('uw:'+id,n);
/** So long after the water has lifted you up for a breath a dive still ends "out of air" (s). */
const AFTER=12;
export function diveLog(world:()=>SeaSeen|null){
 let time:SeaTime|null=null,sort:string[]=[],last=0,first=false,air=-1e9,deep=0,to='',met=new Set<string>(),been=new Set<string>(),found=new Set<string>(),rode=new Set<string>();
 let stream=0,far=0,x0=0,z0=0,/** How you travel; while a vehicle unfolds or folds there is no answer: then as before. */way='swim';
 const now=()=>performance.now()/1000,band=(d:number)=>DIVE_DEPTHS.findIndex(b=>d<b[1]);
 /** Animals met for the first time on this device: the Sea Book keeps them (saves.ts), here they are only compared. */
 const animals=()=>{for(const id of readBook().seen)if(!met.has(id)){met.add(id);say('a_'+seaKey(id));}};
 const arrive=(id:string)=>{if(!id||been.has(id))return;been.add(id);say('v_'+id);if(first)say('first_place');};
 /** Out of the Current, wherever: how far it was, and the place nearest to it. */
 const out=(x:number,z:number)=>{stream=0;const d=Math.max(1,Math.round(far/100));say('s_m',d);say((DIVE_STREAM.find(b=>far<b[1])??DIVE_STREAM[3])[0]);let best=1e18,id='';for(const p of PLACES){const q=(p.x-x)**2+(p.z-z)**2;if(q<best){best=q;id=p.id;}}say('o_'+id);};
 /** What you ride, when it is a ride and it drives itself (in the Current the water does): a dive with it, once. */
 const riding=()=>{const w=world(),n=w?.travel.now??way;if(w?.flow?.mode===1||!RIDES.has(n))return'';if(!rode.has(n)){rode.add(n);say('r_'+n);}return n;};
 const look=()=>{const w=world();if(!w||!time)return;const S=w.state,x=S.x+ORIGIN.x,z=S.z+ORIGIN.z,on=w.flow?.mode===1;
  islandFrame(x,z,'dive',placeAt);time.settle();/* the second that is over goes where the look before this one saw you */
  if(S.lifting)air=now();
  if(on){if(!stream){stream=1;far=0;say('s_in');}else far+=Math.hypot(S.x-x0,S.z-z0);}else if(stream)out(S.x,S.z);x0=S.x;z0=S.z;
  const d=Math.max(0,band(-S.y)),here=near(PLACES,S.x,S.z);deep=Math.max(deep,d);if(!on){/* carried past at 50 metres a second is not a visit */arrive(here);arrive(near(HIDDEN,S.x,S.z));if(to&&here===to){to='';say('there');}}
  sort=['t','w_'+(on?'stream':way=w.travel.now??way),'z_'+DIVE_DEPTHS[d][0],'p_'+(here&&!on?here:'open')];const q=squareOf(x,z);if(q)sort.push(q);if(first)sort.push('first_t');if(phone)sort.push('phone_t');riding();};
 let phone=false,closed=false;/** Once a dive, however it ends. */const closing=()=>{if(closed)return;closed=true;look();animals();const w=world();if(stream&&w)out(w.state.x,w.state.z);say('m_'+DIVE_DEPTHS[deep][0]);};
 return quiet({
  /** The water is over you. */
  start(){if(time)return;const book=readBook().seen,kept=readKept(),n=seaDay('dive');met=new Set(book);been=new Set();found=new Set();rode=new Set();air=-1e9;deep=stream=0;to='';way='swim';closed=false;phone=onPhone();
   /* the first dive of this device in the big sea: nothing seen, nothing found, no place kept */first=n===1&&!book.length&&!kept.places.length&&!kept.balls.length;
   say('dive');if(n)say('d'+n);if(first)say('first');if(phone)say('phone');sort=['t'];time=seaTime('uw:',()=>sort,closing);last=0;look();},
  /** You are up again; or (`up` false) the island goes away with you still down there. */
  stop(up=true){if(!time)return;closing();if(up){const why=now()-air<AFTER?'air':'up';say('end_'+why);if(first)say('first_'+why);}time.stop();time=null;},
  /** Now and then while you dive. */
  beat(){const t=now();if(time&&t-last>=1){last=t;look();}},
  /** Everything the sea tells its page (underWorld.ts UnderEvent). */
  heard(e:unknown){if(!time)return;if(e==='empty')air=now();else if(e==='goal-ball')say('goal');else if(e==='leap'){say('leap');const r=riding();if(r&&r!=='sub')say('rl_'+r);}else if(e&&typeof e==='object'){const o=e as {did?:string;deep?:number;find?:string;ball?:boolean;bump?:string;touched?:string};
   if(o.did&&HANDS.has(o.did)){say(o.did);const r=o.did==='boost'?riding():'';if(r)say('rb_'+r);}else if(o.bump)say('bump');else if(o.touched){say('pass');const a=idOf(o.touched==='friend'?'puffer':o.touched);if(a)say('b_'+seaKey(a));}else if(o.deep)say('grab');
   else if(o.find&&!found.has(o.find)){found.add(o.find);say('find');if(o.ball)say('ball');const at=o.find.includes(':')?seaKey(o.find.split(':')[0]):HIDDEN.some(h=>h.id===o.find)?o.find:near(PLACES,world()?.state.x??1e9,world()?.state.z??1e9);if(at)say('f_'+at);}}},
  /** The large map is open; a place was chosen on it (null = let go of). */
  map(){if(time)say('map');},pick(id:string|null){to=id===null?'':id==='ball-crate'?'reef':seaKey(id);if(time&&to){say('pick');say('g_'+to);}},
  book(){if(time)say('book');}});
}
export type DiveLog=ReturnType<typeof diveLog>;
