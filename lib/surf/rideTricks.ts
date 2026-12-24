/**
 * Tricks: what one thumb does while you fly. Pure, fixed step (rideSim calls it), no allocation while flying.
 *
 *   left / right         a whole turn, so the nose always lands first (keep the thumb there for the next one); too low for it = a shifty: out and back
 *   up                   a backflip
 *   up + left / right    a cork: flip and turn in one
 *   down + left / right  a front flip
 *   one after the other  they add up while there is time (right, then up = the same cork; up, then down = the overhead kick)
 *   swipe down           the ball comes flying: juggle it; together with a flip = the overhead kick
 *   thumb still / button grab the board
 *
 * THE RULE a child can see: a turn that is finished before the water lands clean, one that is not ends in a splash. A trick you have not
 * done on this ride pays more, the same one again pays less, and only a landing with something NEW in it lifts the combo: a thumb that merely wiggles stops at two or three, a plan goes to six.
 */
import type {RideEvent,RideInput} from './rideSim';
const PI=Math.PI,clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
export const TRICK={/** Fastest turn and flip (rad/s) and how much faster a late one may run. */spin:11,flip:8.4,hurry:1.5,/** Height of the middle of the body over the deck: everything turns round it. */pivot:.62,
 /** Unfinished by this much (rad) = clean / wobbly; more is a fall. */clean:.5,wobbly:1.05,/** One touch of the ball (s). */beat:.4,/** Height of the ball's middle over the board as it touches the foot. */foot:.54,/** Thumb still this long = grab (s). */rest:.2} as const;
export type BallMode=0|1|2|3;// none, juggled, coming for the overhead kick, gone
/** What one trick is worth the first time. */
const WORTH=(n:string,half:number,grabbed:number,touches:number)=>n==='Overhead kick'?340:n==='Backflip'?190:n==='Double backflip'?420:n==='Grab'?50+90*Math.min(1,grabbed):n[0]==='J'?70*touches:n[0]==='C'?half>2?700:440:n==='Front flip'?230:n==='Double front flip'?480:n==='Shifty'?60:[0,60,170,260,420,520,640][Math.min(6,half)];
export function createTricks(say:(e:RideEvent,k:number)=>void){
 const A={/** Turn round the board's own up, flip round its side; both on top of the ride's heading (rad). */spin:0,flip:0,/** 0..1 */grab:0,/** 0..1 the foot goes to the ball. */tap:0,/** 0..1 the overhead kick's leg. */bike:0,/** 0..1 tucked for a flip (a little for a turn). */tuck:0,/** -1..1 how fast it turns now, and the flip: the body goes ahead of the board with it. */turn:0,over:0,
  mode:0 as BallMode,/** The ball in the board's frame while it is yours, and 0..1 of its way to you. */bx:0,by:0,bz:0,near:0,
  /** The name, large on the screen: `no` counts up with every new name, `points` once it is landed. */name:'',no:0,points:0,fresh:false,/** The last landing: 2 clean, 1 wobbly, 0 a fall; and whether the hand was still on the board. */q:2,held:false,/** Clean landings with something new in them, one after the other; all tricks and different ones of this ride. */combo:0,tricks:0,kinds:0};
 let power=1,spinTo=0,flipTo=0,vs=0,vf=0,home=false,lastX=0,lastY=0,rest=0,grabbed=0,touches=0,beat=0,struck=false,lastOne='',way=1,own=false,shy=0,shied=false;
 const seen=new Map<string,number>();
 const parts=()=>{const h=Math.round(Math.abs(spinTo)/(2*PI))*360,l:string[]=[],cork=!struck&&flipTo<0&&h>0;if(struck)l.push('Overhead kick');else if(cork)l.push('Cork '+h);else if(flipTo)l.push(flipTo>0?flipTo>7?'Double front flip':'Front flip':flipTo<-7?'Double backflip':'Backflip');if(touches>0&&!struck)l.push(touches>1?'Juggle x'+touches:'Juggle');if(h&&!cork)l.push(String(h));else if(shied&&!h)l.push('Shifty');if(grabbed>.22)l.push('Grab');return l;};
 let sign=-1;/* the name is only put together again when something in it changed */
 const rename=()=>{const now=Math.round(spinTo/PI)*64+Math.round(flipTo)*4096+touches*4+(grabbed>.22?1:0)+(struck?2:0)+(shied?1e6:0);if(now===sign)return;sign=now;const n=parts().slice(0,2).join(' + ');if(n!==A.name){A.name=n;if(n){A.no++;A.points=0;}}};
 const names:string[]=[];
 return{air:A,/** What the last clean landing was made of. */names,
  newRide(){seen.clear();lastOne='';A.combo=0;A.tricks=0;A.kinds=0;A.name='';A.points=0;A.spin=A.flip=A.grab=A.tap=A.bike=A.tuck=A.turn=A.over=0;A.mode=0;},
  /** `carve`: how fast the board was turning as it left the lip; it goes on turning a little. */
  start(i:RideInput,carve=0,up=6/* m/s off the lip: a faster throw turns faster */){power=.86+.3*clamp(up/10,0,1);spinTo=flipTo=vf=0;vs=clamp(carve*.5,-2.5,2.5);A.spin=A.flip=0;A.mode=0;A.near=0;home=Math.hypot(i.x,i.y)<.35;lastX=Math.abs(i.x)>.35&&i.y>.35?Math.sign(i.x):0;lastY=1;rest=0;own=false;shy=0;shied=false;grabbed=0;touches=0;beat=0;struck=false;A.name='';A.points=0;sign=-1;},
  /** `left`: seconds until the water. */
  step(i:RideInput,dt:number,left:number,level:number){
   const m=Math.hypot(i.x,i.y);if(m<.35)home=true;
   if(m>.6&&left>.16){const x=Math.abs(i.x)>.5*Math.abs(i.y)?Math.sign(i.x):0,y=Math.abs(i.y)>.5*Math.abs(i.x)?Math.sign(i.y):0,newX=!!x&&(home||x!==lastX),newY=!!y&&(home||y!==lastY);
    /** Is there time for one more whole turn on top of what is still to do? */const time=left>(Math.abs(spinTo-A.spin)+2*PI)/(TRICK.spin*power*1.2)+.12;
    if(newX||newY){home=false;lastX=x;lastY=y;
     if(newX&&y>=0){if(time){spinTo-=x*2*PI;say('spin',.7);}else if(!spinTo&&!shied&&left>.34){shy=-x*1.15;shied=true;say('spin',.4);}}
     if(x&&y<0){if(Math.abs(flipTo-A.flip)<1.2&&left>(level<3?.62:.33)){flipTo+=2*PI;say('flip',1);if(A.mode===1){A.mode=3;say('ballAway',.5);}}}
     else if(!newY);
     else if(y>0){if(Math.abs(flipTo-A.flip)<1.2&&left>(level<3?.62:.33)){flipTo-=2*PI;say('flip',1);}if(A.mode===1&&!touches)A.mode=2;}
     else if(y<0&&A.mode===0){A.mode=flipTo&&A.flip>-2.2?2:1;A.near=0;beat=0;say('ballUp',.6);}}
    else{lastX=x;lastY=y;if(x&&y>=0&&!shied&&Math.abs(spinTo-A.spin)<.5&&time){spinTo-=x*2*PI;say('spin',.7);}}}// kept there: the next turn, only while there is time for it
   if(shy&&(Math.abs(A.spin-spinTo-shy)<.25||left<.3))shy=0;
   // Turn: as fast as it takes to be round in time, up to a limit.
   const late=TRICK.hurry+(level<1?.7:0),run=(to:number,at:number,v:number,top:number)=>{const e=to-at,most=clamp(Math.abs(e)/Math.max(.06,left-.1),top,top*late),want=clamp(e*11,-most,most);return v+(want-v)*(1-Math.exp(-dt*18));};
   vs=run(spinTo+shy,A.spin,vs,TRICK.spin*power*(.88+.4*Math.min(1,A.grab+.6*A.tuck))/* pulled in you turn faster, open slower */);vf=run(flipTo,A.flip,vf,TRICK.flip*power);A.spin+=vs*dt;A.flip+=vf*dt;A.turn=clamp(vs/TRICK.spin,-1,1);A.over=clamp(-vf/TRICK.flip,-1,1);
   // Grab: the button, or a thumb that lies still; a resting thumb lets go by itself in time, a held button is yours to let go.
   rest=i.touch&&m<.3?rest+dt:0;own=i.hold;const g=own||rest>TRICK.rest&&left>.24?1:0;A.grab+=(g-A.grab)*(1-Math.exp(-dt*14));if(A.grab>.6)grabbed+=dt;
   A.tuck+=((Math.abs(flipTo-A.flip)>.6?1:Math.abs(spinTo-A.spin)>.6?.55:0)-A.tuck)*(1-Math.exp(-dt*12));
   // The ball.
   let foot=0;
   if(A.mode===1){A.near=Math.min(1,A.near+dt/.24);foot=touches?0:clamp((A.near-.45)/.4,0,1);/* the foot is there before the ball is */if(A.near>=1){beat+=dt;if(beat>=(touches?TRICK.beat:.02)&&left>.12){beat=0;touches++;say('juggle',.7);}
     const v=touches?beat/TRICK.beat:0;if(touches)foot=Math.max(1-v/.3,left>.2?clamp((v-.6)/.25,0,1):0);A.by=TRICK.foot+.5*4*v*(1-v);if(left<.14&&beat>.1){A.mode=3;say('ballAway',.5);}}else A.by=TRICK.foot;A.bx=.34;A.bz=.6;}
   else if(A.mode===2){const p=clamp(-A.flip/2.75,0,1);A.near=Math.max(A.near,p);A.bx=0;A.by=.67;A.bz=.9;A.bike+=(clamp((p-.45)/.4,0,1)-A.bike)*(1-Math.exp(-dt*26));if(p>=1){A.mode=3;struck=true;A.bike=1;say('bicycle',1);}}
   else A.bike*=Math.exp(-dt*(A.bike>.6?3:8));/* the leg follows through */
   A.tap+=(foot-A.tap)*(1-Math.exp(-dt*40));
   rename();},
  /** On the water: `q` 2 clean, 1 wobbly, 0 a fall; `p` points of the tricks before height and combo. */
  land(level:number,out:{q:number;p:number;again:boolean},slam=0/* a hard landing from high up forgives less */){
   const es=Math.abs(A.spin-Math.round(A.spin/(2*PI))*2*PI)/* the nose has to be in front again: the fins hold a board that lands backwards */,ef=Math.abs(A.flip-Math.round(A.flip/(2*PI))*2*PI),e=Math.max(es,ef);
   const strict=1-(level?.4:0)*slam;let q=e<TRICK.clean*strict?2:e<TRICK.wobbly*strict?1:0;if(q===2&&own&&level>0)q=1;if(q===0&&level<1)q=1;if(q)A.flip-=Math.round(A.flip/(2*PI))*2*PI;/* the last bit is put right on the water, see settle */if(A.mode)A.mode=3;
   const half=Math.round(Math.abs(A.spin)/PI),l=parts();let p=0;A.fresh=false;names.length=0;
   for(const n of l){const key=n[0]==='J'?'Juggle':n,times=seen.get(key)??0;p+=WORTH(n,half,grabbed,touches)*(times?Math.max(.1,.4-.12*times):1.7);if(q===2){seen.set(key,times+1);names.push(key);if(!times)A.fresh=true;}}
   A.kinds=seen.size;const all=l.join();if(q===2&&l.length){A.combo=A.fresh?A.combo+1:Math.max(1,A.combo);A.tricks++;}else if(q<2)A.combo=0;out.again=all===lastOne||!A.fresh;lastOne=all;way=A.spin<0?-1:1;A.q=q;A.held=own;out.q=q;out.p=q===1?p*.3:q?p:0;},
  /** A fall takes the turn it was in with it, round to the end. */
  tumble(dt:number){const e=2*PI*Math.round((A.flip-1)/(2*PI))-A.flip;A.flip+=clamp(e*7,-9,9)*dt;A.spin+=(2*PI*Math.round(A.spin/(2*PI))-A.spin)*Math.min(1,dt*5);},
  setPoints(p:number){A.points=p;if(A.name)A.no++;},
  /** Back on the wave: the last bit of a turn is brought round to the front on the water. */
  settle(dt:number){const k=Math.exp(-dt*12);A.grab*=k;A.tap*=k;A.bike*=k;A.tuck*=k;A.turn*=k;A.over*=k;if(A.flip){A.flip*=Math.exp(-dt*9);if(Math.abs(A.flip)<.005)A.flip=0;}if(A.spin){const full=2*PI*(way<0?Math.floor((A.spin+.6)/(2*PI)):Math.ceil((A.spin-.6)/(2*PI))),e=full-A.spin;A.spin+=clamp(e*9,-7.5,7.5)*dt;if(Math.abs(e)<.01)A.spin=0;}},
 };
}
export type Tricks=ReturnType<typeof createTricks>;
