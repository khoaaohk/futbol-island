/** THE ECHO (lane C's second quiet find): call in the hall and the cave answers twice, softer each time. Light runs over the rock, the pool rings, and the sweepers under it dart on. Nothing here runs by itself: whoever mounts it says when somebody
 *  called and asks `frame` once a picture while it is `on`. Made on the spot, no file; follows the island's own sound switch. */
import {getSoundVolume,isSoundEnabled} from '../games/sound';
import {FINDS} from './caveBook';
/** When the answers come (s after the call) and how loud they are. */
export const ANSWERS:readonly (readonly [number,number])[]=[[.62,.45],[1.36,.18]];
/** So long after a call nobody is heard again (s). */
const REST=2.2;
export interface Echo{/** An answer is still to come. */readonly on:boolean;/** Somebody called (the emote button, in the hall); false = the cave is still answering. */call(t:number):boolean;frame(t:number):void;dispose():void}
/** `light` = the hall's ring (hall.group.userData.call), `below` = CaveLife.call, `say` = the one line, the first time only; `met` tells whether it was said before. */
export function createEcho(o:{light():void;below():void;say(line:string):void;met():boolean;again?:(loud:number)=>void}):Echo{
 let from=-99,next=ANSWERS.length,ctx:AudioContext|null=null,told=false;
 /** "Hey oh": two round notes, dull as a voice that comes back from a wall. */
 const voice=(loud:number)=>{if(!isSoundEnabled())return;const v=getSoundVolume()*loud;if(v<=0)return;try{ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume();const c=ctx,t=c.currentTime,low=c.createBiquadFilter();low.type='lowpass';low.frequency.value=500+900*loud;low.connect(c.destination);
  for(const [at,f,l] of [[0,392,.16],[.17,294,.34]] as const)for(const [m,g] of [[1,.20],[2,.06],[3,.03]] as const){const s=c.createOscillator(),a=c.createGain();s.type='sine';s.frequency.setValueAtTime(f*m*1.04,t+at);s.frequency.exponentialRampToValueAtTime(f*m,t+at+.06);a.gain.setValueAtTime(0,t+at);a.gain.linearRampToValueAtTime(g*v,t+at+.03);a.gain.exponentialRampToValueAtTime(.0005,t+at+l);s.connect(a).connect(low);s.start(t+at);s.stop(t+at+l+.02);}}catch{/* no sound here: the light still answers */}};
 return{get on(){return next<ANSWERS.length;},call(t){if(t-from<REST)return false;from=t;next=0;o.light();voice(.9);return true;},
  frame(t){while(next<ANSWERS.length&&t>=from+ANSWERS[next][0]){const loud=ANSWERS[next][1];next++;(o.again??voice)(loud);if(next===1)o.below();else{o.light();if(!told){told=true;if(!o.met())o.say(FINDS.echo.line);}}}},
  dispose(){next=ANSWERS.length;void ctx?.close().catch(()=>{});ctx=null;}};}
