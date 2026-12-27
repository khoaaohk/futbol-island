/** The one line of help on screen: never two, each at most a few times, always about the thing happening now. Pure. */
import type {RideEvent,RideSim} from './rideSim';
import {createDuckCoach} from './duckCoach';// DUCK hook
type State=RideSim['state'];
/** Football lines: one short thought between waves, never a promise that surfing makes you a better player. */
export const FOOTBALL_LINES=['Look first, then go. Like scanning the pitch.','Wait for your wave, like timing your run.','Knees bent, stay low. Good balance for a shot, too.','You fell? Up again. Next ball, next wave.','Stay close to the wave, like the ball at your feet.','Look up before you pass. Is your friend ready?','A good pass waits for the right moment.'] as const;
/** What the thumb can do up there, easiest first. */
const TIPS=[['spin','Flying! Swipe left or right to spin!'],['flip','Swipe up for a backflip!'],['juggle','Swipe down: juggle the ball!'],['grab','Hold still to grab the board!'],['bicycle','Up, then down: overhead kick!']] as const;
/** The real move behind a trick on the wave. */
export const MOVES:readonly(readonly string[])[]=[['Overhead kick: eyes on the ball, then hit it.','On grass it is the bicycle kick. Try it on sand first!','Hips up first, then the kick. That is the bicycle kick.'],['Juggling: small, soft touches. Same on the pitch.','Lock your ankle and the ball stays close.'],['Head first, then the body. That is how you turn with the ball.','Look over your shoulder before you turn. On the pitch, too.']];
/** 12345 -> 12,345. Never toLocaleString during a ride: its first call loads the phone's language tables (45 to 60 ms on a slowed Mac, once in the first turn and once as you sat down again). */
export const points=(v:number)=>String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g,',');
export function createCoach(){
 const did=new Set<string>(),shownTips=new Map<string,number>(),real=[0,0,0];let later='',laterAt=0;
 let line='',falls=0,until=0,strength=0,football=0,rides=0,tunnels=0,held=0,turns=0,soft=0,airs=0,closes=0,balls=0,level=0,best=0,told=0,filmed=0,filming=false,grown=false,moved=false,talked=false;const duck=createDuckCoach();// DUCK hook
 /** act = something to do this very moment: the points on the screen give way to it. */const say=(now:number,text:string,seconds:number,power=1,act=false)=>{if(now<until&&power<strength)return;if(text===line&&now<until)return;line=text;until=now+seconds;strength=power;urgent=act;said=now;long_=seconds;};
 let lowTips=0,lowAt=-1,clock=0,urgent=false,said=-9,long_=0;
 return{get line(){return line;},get football(){return football;},/** Seconds the words still stand. */get left(){return line?until-clock:0;},/** They ask for something this very moment. */get urgent(){return !!line&&urgent;},/** A whole sentence, said this very moment: it waits until the points that came with it are read. */get fresh(){return !!line&&clock-said<.15&&long_>2.3;},/** They stand at least so long from now (s). */stay(s:number){if(line&&!urgent)until=Math.max(until,clock+s);},/** Said long enough: something else took their place. */hush(){line='';until=0;strength=0;},
  event(e:RideEvent,S:State,k=1){const t=S.time;{const d=duck.event(e,S);if(d)say(t,d[0],d[1],d[2]);}// DUCK hook
   if(e==='missed')say(t,S.missed>=1?'That one got away. Watch this one!':'Hold to paddle',3,3);
   else if(e==='early'&&S.letGo)say(t,'Too early! Wait for yours.',2.4,3);
   else if(e==='stand')say(t,S.grade==='perfect'?'Perfect! You are up!':S.grade==='good'?'You are up!':'Whoa! You are up!',1.8,4);
   else if(e==='lipNear')say(t,'Up! Get close to the wave!',1.6,5,true);
   else if(e==='tunnelIn'){tunnels++;if(tunnels<3)say(t,'You are in the tunnel!',.9,5);}
   else if(e==='foamNear')say(t,'Let go! Shoot out!',2,6,true);
   else if(e==='tunnelOut')say(t,`${S.lastTube.toFixed(1)} seconds in the tunnel!`,2.8,6);
   else if(e==='fall')say(t,++falls%4===0?'Everybody falls. Up, and the next ball!':S.cause==='air'?'Finish the trick before the water':S.cause==='lip'?'Stay close to the wave':'Let go a bit sooner',2.6,8);
   else if(e==='sit'){rides++;talked=false;until=Math.min(until,t+.4);const n=S.lastScore,first=n>best;if(n>0&&n!==told){line='';until=0;say(t,`${points(n)} points${first&&best>0?'. Your best ride!':first?' for your first ride!':'.'}${S.result.high>=1.5?` ${S.result.highBest&&rides>1?'Your highest jump':'Highest jump'}: ${S.result.high.toFixed(1)} m!`:''}`,3.2,3);told=n;}best=Math.max(best,n);grown=S.level>level;level=S.level;}
   else if(e==='kickout')say(t,'Out over the back. Nice ride!',2.4,5);
   else if(e==='closing'){if(closes++<4)say(t,'It closes ahead! Go fast, stay low!',1.7,4,true);}
   else if(e==='made'){if(closes<6)say(t,'You made it through!',1.5,3);}
   else if(e==='turn'){soft=0;if(turns++<3)say(t,'Clean turn!',1.2,3);}
   else if(e==='snap'){if(++soft===3&&turns<2)say(t,'At the top: thumb down for a clean turn',2.4,2);}
   else if(e==='air'){airs++;/* one lesson a jump, only for what you have not done yet; then the trick's own name is all there is to read */const next=TIPS.find(q=>!did.has(q[0])&&(shownTips.get(q[0])??0)<2);if(next&&airs<=8){shownTips.set(next[0],(shownTips.get(next[0])??0)+1);say(t,next[1],1.3,6);}}
   else if(e==='spin'||e==='flip'||e==='juggle')did.add(e);
   else if(e==='bicycle'){did.add('juggle');did.add('bicycle');}
   else if(e==='trick'){const n=S.air.name;if(n.includes('Grab'))did.add('grab');/* the same move on the pitch, now and then, once the points have been read */const m=n.includes('Overhead')?0:n.includes('Juggle')?1:/^\d/.test(n)?2:-1;if(m>=0&&real[m]++%3===0){const l=MOVES[m];later=l[(real[m]-1)/3%l.length];laterAt=t+1.8;}}
   else if(e==='land')if(k>.5){/* the height comes from the way down: said a few times, when a jump was low */if(S.airTop<.3*S.spec.H&&S.airTop<1.6&&S.spec.H>2&&lowTips<3&&airs>lowAt+1){lowTips++;lowAt=airs;later='Low jump. Drop down first for speed!';laterAt=t+(S.air.name?1.6:.2);}else if(S.slam>.6)say(t,'Hard landing! Point the nose down.',1.6,6);else if(S.air.combo<2)say(t,S.airTop>4?'What a jump!':'Clean landing!',1.2,6);}else{later=S.air.held?'Wobbly! Let go of the board before the water.':'Wobbly! Finish the trick a bit sooner.';laterAt=t+(S.air.name?1.5:0);}
   else if(e==='ballComing')say(t,'Ball! Stay level to catch it.',1.6,5,true);
   else if(e==='touch')say(t,balls++<3?'Good touch! Wait for a raised arm.':'Good touch!',1.8,5);
   else if(e==='ready'){if(balls<5)say(t,'Arm up! Pass now!',1.3,5,true);}
   else if(e==='give')say(t,k>.9?'Perfect moment!':'Good pass!',1.2,5);
   else if(e==='giveEarly')say(t,'Too early. Wait for the raised arm.',2.2,5);
   else if(e==='ballLost')say(t,'It slipped away. Another one is coming.',2,5);
   else if(e==='oneTwo')say(t,'One-two! You got it back.',1.8,6);},
  /** Once a frame. */
  update(S:State,x:number,y:number,hold:boolean){if(!!S.shot!==filming){filming=!filming;if(filming)filmed++;}const t=clock=S.time;
   if(S.phase==='ride'){if(Math.hypot(x,y)>.4)moved=true;if(hold)held++;}
   {const d=duck.line(S);if(d)say(t,d[0],d[1],d[2]);}// DUCK hook
   if(S.phase==='sit'||S.phase==='paddle'){
    if(S.letGo&&!S.duck.guest/* the white water has its own words: dive */&&S.eta<5&&S.eta>.3)say(t,'Too small. Let this one go.',1,2);
    else if(!S.letGo&&S.eta<4.4&&S.eta>1.7&&S.stands<3)say(t,S.paddling>.5?'Keep holding ...':'This one is yours. Hold to paddle!',.3,2);
    else if(!S.letGo&&S.eta<=1.7&&S.eta>-.2&&S.paddling>.3&&S.stands<5)say(t,S.eta<RING_SOON?'Let go!':'Let go when the ring closes',.3,3);
    else if(S.phase==='sit'&&!talked&&rides>0&&S.eta>4.5&&t>until){talked=true;say(t,FOOTBALL_LINES[football++%FOOTBALL_LINES.length],3.2,1);}}
   else if(S.phase==='lift')say(t,'Let go to stand up!',.3,4);
   else if(S.phase==='ride'){
    if(!moved&&S.rideTime>2.4&&S.rideTime<7)say(t,'Slide your thumb: up and down the wave',.3,2);
    else if(airs===0&&!S.inTunnel&&S.D>.2&&S.rideTime>4.5&&S.rideTime<12&&S.s<.45)say(t,'Go down for speed, then up and off the top!',.3,2);
    else if(held<40&&S.tubeTime<=0&&S.rideTime>7&&S.D>-.2)say(t,'Hold the button: slow down for the tunnel',.3,2);
    /* the tunnel itself is what one came to see: one line in it, a second and a half, and only the first times */else if(S.film&&filmed<2&&(tunnels===1||tunnels===3||tunnels===5)&&S.tubeTime>(tunnels<3?.9:.3)&&S.tubeTime<2.4)say(t,'Tap the camera for slow motion!',.3,4);
    else if(S.inTunnel&&S.tubeTime>1.2&&S.tubeTime<2.8&&(tunnels===2||tunnels===4))say(t,'Stay low. Look at the light!',.3,3);}
   if(later&&t>laterAt){if(S.phase==='ride'&&!S.inTunnel&&S.lipNear<.1)say(t,later,2.6,2);if(S.phase!=='air'||t>laterAt+4)later='';}
   if(t>until){line='';strength=0;if(grown&&S.phase==='sit'){grown=false;say(t,'Well surfed! Bigger waves are coming.',2.6,3);}}},
 };
}
const RING_SOON=.32;
