/**
 * What you can do under water, as the island's round buttons: which button stands where, its key, its picture and its words, for each way to
 * travel. Pure (no three.js, no DOM, no clock); the test page and later the island's own HUD read the same list.
 * A button is only in the list while it does something.
 */
import type {Travel} from './drive';
/** Three columns, two rows, every button always in its own place; a place without anything to do stays empty (owner, Dec 24 and 25 2026).
 *  Six on a phone, never more (owner, Dec 26 2026). Right, under the thumb: Up over Down (Q, Z). Left: the travel mode (R) over `second` (J), the sonar, where the turn
 *  was (there is no turn any more); while something is there only now, `hand` (F: pick up) or `third` (K: a wave, a leap, the submarine's ball), it takes the sonar's place.
 *  Middle: the map smaller or back (M is the large map) over `main` (Space). With a mouse the map's button stands under the map, and `third` and `hand` have its place. */
export type Slot='main'|'second'|'third'|'hand';
export type ActId='kick'|'take'|'boost'|'ping'|'grab'|'fire'|'leap'|'hi';
export type Act={id:ActId;slot:Slot;icon:string;label:string;key:string;/** Works for as long as it is held (kick: fills up while held). */hold?:boolean;/** On now. */on?:boolean;/** Wants to be seen: something is in reach. */call?:boolean;/** Rests for a moment. */rest?:boolean};
export const SLOT_KEY:Record<Slot,string>={main:'Space',second:'J',third:'K',hand:'F'};
export type ActScene={/** null = changing right now. */way:Travel|null;/** What you change into: its buttons stand there already, resting. */next?:Travel;/** Your ball is at your feet. */ball:boolean;/** A lost football is in reach. */find:boolean;/** A training ball is in reach of the submarine. */deep:boolean;/** Training balls on board. */held:number;boosting:boolean;pingRest:boolean;/** The manta or the sailfish is fast and near enough to the surface to fly out. */leap?:boolean;/** 0..1: at the surface nothing rolls. */under:number;/** The reef's friend is near: its name. */friend?:string;/** The Current carries you: only a push helps. */ride?:boolean};
/** The held pair, as in the island's dive spots (components/DiveHud.tsx). */
export const RISE=[{dir:'up',icon:'up',label:'Up (hold)',key:'Q'},{dir:'down',icon:'down',label:'Down (hold)',key:'Z'}] as const;
const PASS_IT='Pass the ball. Hold for a longer pass',act=(id:ActId,slot:Slot,icon:string,label:string,more:Partial<Act>={}):Act=>({id,slot,icon,label,key:SLOT_KEY[slot],...more});
/** Six buttons in fixed places, always (owner, Dec 26 2026): `main` and `second` never leave a hole. The shot rests, dimmed, while the ball is away, and so do both while you change from one ride to the next. */
export function actionsFor(s:ActScene):Act[]{const o:Act[]=[],way=s.way??s.next,busy=!s.way;if(!way)return o;const boost=()=>act('boost','main','boost','Boost',{hold:true,on:!busy&&s.boosting,rest:busy});
 /* the same button in all four ways (owner, Dec 25 2026: "that will allow to see creatures nearby"); beside the map it writes on. It calls them too: there is no whistle (owner, Dec 25 2026: "just the sonar and that should call nearby creatures") */o.push(act('ping','second','ping','Sonar: find the animals near you and call them over',{rest:busy||s.pingRest}));if(busy){o.push(way==='swim'&&!s.ride?act('kick','main','shoot',PASS_IT,{hold:true,rest:true}):boost());return o;}
 if(way==='swim'){o.push(s.ride?boost():act('kick','main','shoot',PASS_IT,{hold:true,rest:!s.ball}));if(s.friend)o.push(act('hi','third','wave',`Say hi to ${s.friend}: tap to wave, tap again for a high five`,{call:true}));}
 else if(way==='manta'||way==='sailfish'){o.push(boost());if(s.leap)o.push(act('leap','third','leap','Leap out of the water'));}
 else{o.push(boost());if(s.held>0)o.push(act('fire','third','fire','Fire a training ball'));/* the lamp has no button: it goes on by itself where it is dark */}
 if(s.find)o.push(act('take','hand','hand','Pick up the football',{call:true}));
 else if(way==='sub'&&s.deep)o.push(act('grab','hand','hand','Take the training ball on board',{call:true}));
 return o.some(a=>a.slot==='hand')?o.filter(a=>a.slot!=='third'):o;}
/** Boost as when flying on the island: one press runs for a while and ends by itself, a press meanwhile carries it on; held, it stays on. It
 *  costs nothing extra, as there. */
export const RUSH={press:1.9} as const;
export function createRush(){let left=0,held=false;return{press(){left=RUSH.press;held=true;},release(){held=false;},off(){left=0;held=false;},step(dt:number){left=Math.max(0,left-dt);return held||left>0;},get on(){return held||left>0;}};}
/** The sonar: a ring of light that runs out from you; what it has passed shows on the map for a while. */
export const PING={speed:20,reach:58,show:28,rest:4} as const;
export function createPing(){let t=99,x=0,y=0,z=0;return{
 fire(a:number,b:number,c:number){if(t<PING.rest)return false;t=0;x=a;y=b;z=c;return true;},step(dt:number){t=Math.min(99,t+dt);},
 get x(){return x;},get y(){return y;},get z(){return z;},/** Metres; past the reach there is no ring. */get r(){return t*PING.speed;},get live(){return t*PING.speed<PING.reach;},/** 1 = strong .. 0 = gone. */get glow(){return Math.max(0,1-t*PING.speed/PING.reach);},
 get rests(){return t<PING.rest;},
 /** Does the map show something at this place now? */
 shows(a:number,c:number){const d=Math.hypot(a-x,c-z);return d<PING.reach&&t*PING.speed>=d&&t<d/PING.speed+PING.show;}};}
/** One long press fills a pass from soft to firm. */
export const PASS={fill:.8,soft:9.2,firm:25,/** The water takes this share of its speed a second ... */drag:.75,/** ... and this much more the faster it is: a hard shot flashes away and then hangs in the water. */quad:.035} as const;
export const passPower=(held:number)=>Math.max(0,Math.min(1,(held-.12)/PASS.fill));
