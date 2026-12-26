/**
 * What you can do under water, as the island's round buttons: which button stands where, its key, its picture and its words, for each way to
 * travel. Pure (no three.js, no DOM, no clock); the test page and later the island's own HUD read the same list.
 * A button is only in the list while it does something.
 */
import type {Travel} from './drive';
/** Three columns, two rows, every button always in its own place; a place without anything to do stays empty (owner, Dec 24 and 25 2026).
 *  Left: Up over Down (Q, Z), over them, beside the map: `second` (J), the sonar. Middle: the travel mode (R), on the very place of the island's ride button; under it,
 *  left of the shot: `third` (K: the turn, a leap, the submarine's ball), or `hand` (F) while something is in reach. Right: the map smaller or back, as on the island (M is the large map, there and here);
 *  under it `main` (Space), on the place of the island's Boost. With a mouse the map's button stands under the map, `second` over `main`. */
export type Slot='main'|'second'|'third'|'hand';
export type ActId='kick'|'roll'|'take'|'boost'|'ping'|'grab'|'fire'|'leap'|'hi';
export type Act={id:ActId;slot:Slot;icon:string;label:string;key:string;/** Works for as long as it is held (kick: fills up while held). */hold?:boolean;/** On now. */on?:boolean;/** Wants to be seen: something is in reach. */call?:boolean;/** Rests for a moment. */rest?:boolean};
export const SLOT_KEY:Record<Slot,string>={main:'Space',second:'J',third:'K',hand:'F'};
export type ActScene={/** null = changing right now. */way:Travel|null;/** Your ball is at your feet. */ball:boolean;/** A lost football is in reach. */find:boolean;/** A training ball is in reach of the submarine. */deep:boolean;/** Training balls on board. */held:number;boosting:boolean;pingRest:boolean;/** The racer is fast and near enough to the surface to fly out. */leap?:boolean;/** 0..1: at the surface nothing rolls. */under:number;/** The reef's friend is near: its name. */friend?:string;/** The Current carries you: only a push helps. */ride?:boolean};
/** The held pair, as in the island's dive spots (components/DiveHud.tsx). */
export const RISE=[{dir:'up',icon:'up',label:'Up (hold)',key:'Q'},{dir:'down',icon:'down',label:'Down (hold)',key:'Z'}] as const;
const act=(id:ActId,slot:Slot,icon:string,label:string,more:Partial<Act>={}):Act=>({id,slot,icon,label,key:SLOT_KEY[slot],...more});
export function actionsFor(s:ActScene):Act[]{const o:Act[]=[];if(!s.way)return o;const boost=()=>act('boost','main','boost','Boost',{hold:true,on:s.boosting}),roll=(label:string)=>{if(s.under>.6)o.push(act('roll','third','spin',label));};
 /* the same button in all four ways (owner, Dec 25 2026: "that will allow to see creatures nearby"); beside the map it writes on. It calls them too: there is no whistle (owner, Dec 25 2026: "just the sonar and that should call nearby creatures") */o.push(act('ping','second','ping','Sonar: find the animals near you and call them over',{rest:s.pingRest}));
 if(s.way==='swim'){if(s.ride)o.push(boost());else if(s.ball)o.push(act('kick','main','shoot','Pass the ball. Hold for a longer pass',{hold:true}));if(s.friend)o.push(act('hi','third','wave',`Say hi to ${s.friend}: tap to wave, tap again for a high five`,{call:true}));else roll('Roll to the side');}
 else if(s.way==='jet'){o.push(boost());roll('Barrel roll. With Up: a loop');}
 else if(s.way==='manta'){o.push(boost());if(s.leap)o.push(act('leap','third','leap','Leap out of the water'));else roll('Barrel roll');}
 else{o.push(boost());if(s.held>0)o.push(act('fire','third','fire','Fire a training ball'));/* the lamp has no button: it goes on by itself where it is dark */}
 if(s.find)o.push(act('take','hand','hand','Pick up the football',{call:true}));
 else if(s.way==='sub'&&s.deep)o.push(act('grab','hand','hand','Take the training ball on board',{call:true}));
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
