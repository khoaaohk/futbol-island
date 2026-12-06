// Solo ball skills for the move library's 3D viewer (Nov 26 2026: "air ball + juggling loop foundation"). Pure maths and data,
// no three.js, no allocation per sample. This is an ADAPTER, not new motion: every solo skill is a list of beats in the freestyle
// trick format (freestyleTricks.ts `TrickBeat`), sampled by the game's own `sampleTrick` and posed by the rig through
// `PlayerMotion.trick`, so the bean in the viewer moves exactly as the island's freestylers do (the sole pull-back + toe flick
// that starts every trick, the laces / thigh postures, the around-the-world circle). No keyframe, posture or contact time of the
// game is changed here; the lists below only choose WHICH existing beats play and in what order.
//
// A solo skill has two clips:
//  - `rep`: one teaching repetition with the `steps` track (same rules as skillMoves.ts steps: p rises from 0, each step's first
//    contact sits inside it, 5-7 steps, `show` = the clearest pose);
//  - `loop` (optional): keep-ups for counting, built from `cycle` beats repeated up to `SOLO_LOOP_TOUCHES` touches. Tricks start
//    and end standing with the sole on the ball at TRICK_REST, so both clips loop by construction.
// Everything is a pure function of progress p (0..1): seeking backward gives the same pose, ball and touch count as playing forward.
// Sides: `side` is the rig side of the trick foot, as in skillMoves.ts (the viewer's "Right foot" = -1).
import {createTrickCtx,createTrickFrame,sampleTrick,TRICK_R,TRICK_REST,type TrickBeat,type TrickContact,type TrickCtx,type TrickDef,type TrickFrame,type TrickStance} from './freestyleTricks';
import type {SkillStep} from './librarySkillMoves';
import {buildJuggle,juggleDef,sampleJuggle,type JuggleClip,type JuggleSpec} from './libraryJuggle';

export type SoloSkillId='lacesKeepUps'|'toeFlick'|'thighKeepUps'|'aroundWorld'|'alternatingKeepUps'|'footThighLadder'|'toeStall'|'toeBounce'|'crossover'|'heelFlick';
/** The body part a contact glows on (the viewer's touch glow and the tests). `toe` = the scoop that starts a flick-up. */
export type SoloPart='laces'|'thigh'|'head'|'chest'|'neck'|'sole'|'inside'|'outside'|'heel'|'toe';
export type SoloContact={p:number;t:number;part:SoloPart;/** -1 | 1 = which leg relative to the trick foot (1 = the trick foot), 0 = no leg */s:-1|0|1;/** counts as a keep-up touch */counts:boolean;hold:boolean};
/** One flight of the ball (a beat that sends it through the air): from p0 to p1, apex height `top` (ball centre, metres) at pTop. */
export type SoloFlight={p0:number;p1:number;pTop:number;top:number};
export type SoloClip={def:TrickDef;seconds:number;contacts:readonly SoloContact[];touches:readonly number[];flights:readonly SoloFlight[];steps:readonly SkillStep[];/** (batch 4) a juggling clip (libraryJuggle.ts): ballistic ball, seamless loop; `def` is its beats twin */jug?:JuggleClip;
 /** (batch 4b) frame 0 = the last frame (pose, ball and its velocity): the viewer wraps straight to the start, no hold, no dip */seamless?:boolean};
export type SoloSkill={id:SoloSkillId;label:string;teach:string;/** the view the viewer opens in */view:'side'|'front';rep:SoloClip;loop:SoloClip|null};

export const SOLO_LOOP_TOUCHES=20,SOLO_LOOP_SECONDS=30;
export const SOLO_BALL_R=TRICK_R;

// ------------------------------------------------------------------------------------------------ beats (the trick vocabulary)
type B=TrickBeat;type P3=readonly [number,number,number];
const R0:P3=[TRICK_REST.x,TRICK_REST.y,TRICK_REST.z];
const J=(c:TrickContact,s:-1|0|1,d:number,h:number,st:TrickStance='stand',more:Partial<B>={}):B=>({c,s,d,h,st,...more});
const H=(c:TrickContact,s:-1|0|1,d:number,st:TrickStance='stand',more:Partial<B>={}):B=>({c,s,d,st,hold:true,...more});
/** The freestylers' own start (freestyleTricks.ts `intro`): sole drag-back, the boot slides behind the ball, toe flick-up. */
const intro=(st:TrickStance='stand',h=.32):B[]=>[H('sole',1,.38,'stand',{at:R0,to:[0,.19,.42]}),J('ground',0,.3,0,'stand',{at:[0,.19,.42]}),J('scoop',1,.5,h,st,{at:[0,.19,.42]})];
/** The freestylers' own finish (`outro`): the ball lands in front with a small bounce and the trick foot steps on it. */
const outro=():B[]=>[J('ground',0,.34,.07,'stand',{at:R0}),H('sole',1,.36,'stand',{at:R0,to:R0})];
const L1=(d=.5,h=.45,st:TrickStance='stand',more:Partial<B>={})=>J('laces',1,d,h,st,more);
/** A laces touch on the OTHER foot (freestyleTricks.ts `L2`). */
const L2=(d=.5,h=.45,st:TrickStance='stand',more:Partial<B>={})=>J('laces',-1,d,h,st,more);

const mkDef=(id:string,label:string,purpose:string,beats:B[]):TrickDef=>{const starts:number[]=[];let t=0;for(const b of beats){starts.push(t);t+=b.d;}return {id,label,purpose,category:'lower',beats,seconds:t,starts,pair:false,followSt:'stand'};};
const COUNTED:readonly TrickContact[]=['laces','thigh','head','chest'];
const partOf=(c:TrickContact):SoloPart|null=>c==='ground'?null:c==='scoop'?'toe':c;
const CTX=createTrickCtx();
const scratch=createTrickFrame();
function clip(def:TrickDef,steps:readonly SkillStep[]):SoloClip{
 const T=def.seconds,contacts:SoloContact[]=[],flights:SoloFlight[]=[];
 def.beats.forEach((b,i)=>{
  const part=partOf(b.c),t=def.starts[i];
  // a hold that continues the same contact (the sole resting on the ball after a roll) is not a new touch; popping the ball
  // off a stall is (toe stall: the hold, then a laces touch on the same foot)
  const prev=i>0?def.beats[i-1]:null,same=!!prev&&!!prev.hold&&!!b.hold&&prev.c===b.c&&prev.s===b.s;
  if(part&&!same&&!(i===0&&b.hold))contacts.push({p:t/T,t,part,s:b.s,counts:!b.hold&&COUNTED.includes(b.c),hold:!!b.hold});
  if(!b.hold&&(b.h??0)>.05){let top=0,pTop=t/T;for(let k=0;k<=24;k++){const τ=t+b.d*k/24,y=sampleTrick(def,Math.min(τ,T-1e-6),1,CTX,scratch).ball.y;if(y>top){top=y;pTop=τ/T;}}
   flights.push({p0:t/T,p1:(t+b.d)/T,pTop,top});}
 });
 return {def,seconds:T,contacts,touches:contacts.filter(c=>c.counts).map(c=>c.p),flights,steps};
}
/** Repeat `cycle` until `n` counted touches, between `head` and `tail`. */
const loopBeats=(head:B[],cycle:B[],tail:B[],n=SOLO_LOOP_TOUCHES):B[]=>{const out=[...head];let k=0;const per=cycle.filter(b=>!b.hold&&COUNTED.includes(b.c)).length||1;while(k+per<=n){out.push(...cycle);k+=per;}return [...out,...tail];};
const LOOP_STEP=(name:string,say:string):SkillStep[]=>[{p:0,name,say}];

// ------------------------------------------------------------------------------------------------ (batch 4) juggling clips
// The air moves on the JUGGLING FOUNDATION (libraryJuggle.ts): a whole number of touch cycles, ballistic ball, loops with no reset.
function jclip(spec:JuggleSpec,reps:number,steps:(J:JuggleClip)=>SkillStep[]):SoloClip{
 const J=buildJuggle(spec,reps),def=juggleDef(J,spec.id,spec.label),T=J.T,contacts:SoloContact[]=[],flights:SoloFlight[]=[],f=createTrickFrame(),c=createTrickCtx();
 // (night2) a stall's catch is a HOLD contact (not counted, no flight of its own); the pop off the foot is the counted touch
 def.beats.forEach((b,i)=>{if(i===0)return;contacts.push({p:def.starts[i]/T,t:def.starts[i],part:b.c as SoloPart,s:b.s,counts:!b.hold,hold:!!b.hold});});
 const top=(p:number)=>sampleJuggle(J,p*T,1,c,f).ball.y;
 flights.push({p0:0,p1:contacts[0].p,pTop:1e-6,top:top(0)});
 contacts.forEach((ct,i)=>{if(ct.hold)return;const p1=i+1<contacts.length?contacts[i+1].p:1;let best=ct.p,y=0;for(let k=1;k<=48;k++){const q=ct.p+(p1-ct.p)*k/48,v=top(q);if(v>y){y=v;best=q;}}flights.push({p0:ct.p,p1,pTop:best,top:y});});
 return {def,seconds:T,contacts,touches:contacts.filter(x=>x.counts).map(x=>x.p),flights,steps:steps(J),jug:J,seamless:true};
}
/** Steps for a juggling clip, timed on its touches: [touch index (-1 = the clip start), seconds after it, name, say, show (s after the touch)]. */
const jst=(rows:readonly [number,number,string,string,number][])=>(J:JuggleClip):SkillStep[]=>rows.map(([k,dt,name,say,show])=>{const t0=k<0?0:J.at[k];return {p:+((t0+dt)/J.T).toFixed(4),name,say,show:+((t0+show)/J.T).toFixed(4)};});
// (batch 4c) lower apex (24 cm: chest, under the chin) and the body leans back so the ball on the thigh (knee turned out, JUGGLE_THIGH)
// stays clear of the belly with the viewer's own bean (A1 with RIG_ID=you)
// (fix-air, audit dec5d C: ring on the knee, apex at the nose) the ball meets the thigh at .70 of its length (was .86): the hips turn
// toward the touching leg and tip back (JUGGLE_THIGH.yaw, hipPitch) so the belly clears it; a 13 cm bounce (apex at the chest, below
// the chin). .65 is not reachable on this bean: the egg belly sits over the top of the thigh (tools in skill-moves/fix-air-dec5).
const THIGH:JuggleSpec={id:'jugThigh',label:'Thigh keep-ups',touches:[{part:'thigh',s:1,rise:.13},{part:'thigh',s:-1,rise:.13}],lean:-.2,hipPitch:-.3};
const ALT:JuggleSpec={id:'jugAlt',label:'Alternating-feet keep-ups',touches:[{part:'laces',s:1,rise:.42},{part:'laces',s:-1,rise:.42}],lean:.07};
// (batch 4c) the circle's pop is met further out (thigh 60 deg) and lower (30 cm): over the top the leg is long and the knee stays in
// front of the belly (A26; the old 60 cm pop met at the usual reach folded the knee into it)
const ATW:JuggleSpec={id:'jugAtw',label:'Around the world',touches:[{part:'laces',s:1,rise:.3,fx:'atw',hip:60*Math.PI/180},{part:'laces',s:1,rise:.42}],lean:.07};
/** (batch 4b) thigh (a small lift) -> laces of the same leg (more lift, back up to thigh height) -> the same pair on the other leg */
// (fix-air, audit dec5d C) the thigh touches as thigh keep-ups (mid-thigh, hips turned + tipped back); thigh -> chest (13 cm), foot ->
// just over the raised thigh (the ball drops onto it), not to the head
const LADDER:JuggleSpec={id:'jugLadder',label:'Foot-thigh ladder',touches:[{part:'thigh',s:1,rise:.13},{part:'laces',s:1,rise:.68},{part:'thigh',s:-1,rise:.13},{part:'laces',s:-1,rise:.68}],lean:-.2,hipPitch:-.3};
/** (batch 4b) tiny low taps foot to foot: the ball between ankle and knee height */
const BOUNCE:JuggleSpec={id:'jugBounce',label:'Toe bounce',touches:[{part:'laces',s:1,rise:.12,low:true},{part:'laces',s:-1,rise:.12,low:true}],lean:.1,apexRange:['ankle','knee']};
/** (air2) a pop (the trick foot goes straight down), the OTHER leg goes up on its own side of the ball, over the top ACROSS the body
 *  (toward the standing foot: the legs cross; night2 truth table, Dec 5), round and under the ball
 *  and touches it (JUGGLE_CROSS), then one touch with the trick foot before the next pop (was: a full circle back to the grass) */
const CROSS:JuggleSpec={id:'jugCross',label:'Crossover',touches:[{part:'laces',s:1,rise:.44,fx:'cross'},{part:'laces',s:-1,rise:.42},{part:'laces',s:1,rise:.42}],lean:.04};
/** (night2) toe stall: catch the dropping ball on the laces of the raised foot (ankle locked, toe a touch up), hold it 1.5 s, pop it
 *  up off the same foot, two laces touches, catch again. The stall is the FIRST touch (a special touch never ends the cycle). */
const STALL:JuggleSpec={id:'jugStall',label:'Toe stall',touches:[{part:'laces',s:1,rise:.42,hold:1.5},{part:'laces',s:1,rise:.42},{part:'laces',s:1,rise:.42}],lean:.07};
/** (night2) the toe stall's Practice loop: a shorter hold (.8 s) and three touches between stalls, so 16 counted touches fit 30 s at 0.5x */
const STALL_LOOP:JuggleSpec={...STALL,id:'jugStallLoop',touches:[{part:'laces',s:1,rise:.42,hold:.8},{part:'laces',s:1,rise:.42},{part:'laces',s:1,rise:.42},{part:'laces',s:1,rise:.42}]};
const LACES:JuggleSpec={id:'jugLaces',label:'Laces keep-ups',touches:[{part:'laces',s:1,rise:.42}],lean:.07};
// ------------------------------------------------------------------------------------------------ the skills
// Step times: p = seconds into the clip / the clip's length. Intro: sole drag 0-.38 s, the boot goes behind the ball .38-.68 s,
// the toe lifts it at .68 s, first touch at 1.18 s.
const st=(T:number,rows:readonly [number,string,string,number?][]):SkillStep[]=>rows.map(([t,name,say,show])=>({p:+(t/T).toFixed(4),name,say,...(show===undefined?{}:{show:+(show/T).toFixed(4)})}));

const lacesRep=mkDef('soloLaces','Laces keep-ups','Soft touches with a firm ankle: the base of every good first touch.',[...intro(),L1(.5,.45),L1(.5,.48),L1(.5,.45),L1(.5,.42),...outro()]);
const lacesLoop=mkDef('soloLacesLoop','Laces keep-ups','Count your touches.',loopBeats(intro(),[L1(.5,.45),L1(.5,.48)],outro()));
const flickRep=mkDef('soloToeFlick','Pull-back toe flick','Lift a ball off the ground without your hands: how every keep-up starts.',[...intro(),L1(.5,.45),...outro()]);
const thighBeat=(s:-1|1,h=.5)=>J('thigh',s,.6,h,'low');
const thighRep=mkDef('soloThigh','Thigh keep-ups','Cushion a dropping ball on the flat top of the thigh.',[...intro('low'),thighBeat(1),thighBeat(1),thighBeat(1,.4),L1(.5,.45),...outro()]);
const thighLoop=mkDef('soloThighLoop','Thigh keep-ups','Count your touches.',loopBeats(intro('low'),[thighBeat(1),thighBeat(-1)],[thighBeat(1,.4),L1(.5,.45),...outro()],SOLO_LOOP_TOUCHES-2));
const atw=()=>L1(.68,.6,'stand',{fx:'atw'});
const atwRep=mkDef('soloAtw','Around the world','The foot circles the ball in the air and comes back underneath it.',[...intro(),L1(.5,.45),atw(),L1(.5,.45),...outro()]);
const atwLoop=mkDef('soloAtwLoop','Around the world','Count your touches.',loopBeats(intro(),[L1(.5,.45),atw(),L1(.5,.45)],outro(),18));

// ---- batch 2 (Nov 26 2026, branch moves-air-2): composed from the same tricks (freestyleTricks.ts keepUps :57, toeStall :59,
// crossover :67, heelFlick :69, thighFoot :74); only the order and the heights / durations of existing beats are chosen here.
const altRep=mkDef('soloAlt','Alternating-feet keep-ups','One touch on each foot: the quickest way to train your weaker foot.',[...intro(),L1(.5,.45),L2(.5,.45),L1(.5,.45),L2(.55,.4),...outro()]);
const altLoop=mkDef('soloAltLoop','Alternating-feet keep-ups','Count your touches.',loopBeats(intro(),[L1(.5,.45),L2(.5,.45)],outro()));
const heelRep=mkDef('soloHeel','Heel flick-up','Roll the ball behind you and flick it over your head with your heel.',
 [H('sole',1,.45,'stand',{at:R0,to:[.32,.19,.18]}),H('sole',1,.5,'stand',{at:[.32,.19,.18],to:[.27,.19,-.47]}),J('ground',0,.4,0,'stand',{at:[.27,.19,-.47]}),
  J('heel',1,1.05,2.15,'stand',{at:[.27,.19,-.47],fx:'late'}),L1(.5,.45),L2(.55,.4),...outro()]);

export const SOLO_SKILLS:Readonly<Record<SoloSkillId,SoloSkill>>={
 lacesKeepUps:{id:'lacesKeepUps',label:'Laces keep-ups',teach:'Small touches on the laces with a locked ankle keep the ball up.',view:'front',
  rep:jclip(LACES,4,jst([
   [-1,0,'Watch it drop','The ball is at the top, about waist high. Keep your eyes on it, arms out, standing knee a little bent.',.02],
   [0,-.06,'Lock your ankle','Lift your foot under the ball, toes a little up, ankle firm. Meet it on your laces when it has dropped below your knee, about shin height.',0],
   [0,.08,'Keep it small','The ball goes straight up, no higher than your waist. A small touch is easy to reach again.',.3],
   [1,-.06,'Same foot again','Bring the same foot back under the ball and touch it up again. Keep your standing foot still.',0],
   [2,-.06,'Same height','Try to make every touch the same height. Count each touch out loud.',.15],
   [3,-.06,'And again','Touch number four. Can you do 5 in a row? Then 10?',0]])),
  loop:jclip(LACES,20,()=>LOOP_STEP('Keep it up','Count each touch out loud. Small touches, locked ankle, eyes on the ball.'))},
 toeFlick:{id:'toeFlick',label:'Pull-back toe flick',teach:'Roll the ball back with the sole, slip the toe under it and lift.',view:'side',
  rep:clip(flickRep,st(flickRep.seconds,[
   [0,'Sole on the ball','Stand over the ball and rest the sole of your kicking foot on top of it. Bend your standing knee a little.',.04],
   [.1,'Roll it back','Pull the ball back toward you with your sole. A short, gentle roll is enough.',.3],
   [.38,'Toe under the ball','As the ball rolls, drop your foot behind it and slide your toe under it, pointing down at the ground.',.62],
   [.66,'Lift it','Lift your toe and your knee together. The ball pops up off your foot to just above your knee.',.9],
   [1.12,'First touch','Meet the ball on your laces with a locked ankle. That is your first keep-up.',1.18],
   [1.68,'Bring it down','Let the ball land in front of you and step on it with your sole. Then try the flick again.',2.2]])),
  loop:null},
 thighKeepUps:{id:'thighKeepUps',label:'Thigh keep-ups',teach:'Lift the knee so the thigh is flat, and let the ball bounce softly off the top of it.',view:'side',
  rep:jclip(THIGH,2,jst([
   [-1,0,'Watch it drop','The ball is at the top, about chin high. Eyes on it, arms out to the sides, both feet on the ground.',.02],
   [0,-.12,'Make a table','Lift your knee until your thigh is flat like a table. Turn your hips a little toward it and lean back a little. Meet the ball mid-thigh, not on your knee.',0],
   [0,.06,'Soft bounce','Let the ball bounce up gently, no higher than your chin. Do not kick up at it with your knee.',.16],
   [1,-.12,'Other thigh','Put that foot down and lift your other thigh under the ball. Flat thigh, soft bounce.',0],
   [2,-.12,'Keep swapping','One thigh, then the other. Each foot goes back down so you always have a leg to stand on.',0],
   [3,-.12,'Count them','Touch number four. Can you do 5 in a row? Then 10?',0]])),
  loop:jclip(THIGH,10,()=>LOOP_STEP('Keep it up','Count each touch out loud. One thigh, then the other: flat thigh, soft bounce.'))},
 aroundWorld:{id:'aroundWorld',label:'Around the world',teach:'Kick the ball up, circle the same foot around it, and touch it again before it lands.',view:'front',
  rep:jclip(ATW,2,jst([
   [-1,0,'Watch it drop','The ball is at the top, about waist high. Eyes on it, arms out, standing knee a little bent.',.02],
   [0,-.12,'Pop it up','Meet it a little further out in front, on your laces, and send it straight up to about your waist. Lean back a little.',0],
   [0,.08,'Circle the ball','While the ball is up, swing the same foot round it in one quick circle: up the inside, over the top and out, back under. The usual (outside) way.',.3],
   [1,-.12,'Back underneath','Bring your foot back under the ball before it drops and touch it up again with your laces.',0],
   [2,-.12,'Pop and circle','The pop touch again, and the same foot goes round the ball once more. Keep your eyes on the ball.',.3],
   [3,-.12,'Clean touch','Touch it up again. One circle and a clean touch is one around the world. Can you do 3?',0]])),
  loop:jclip(ATW,9,()=>LOOP_STEP('Keep it going','One normal touch, then one circle. Count your touches out loud.'))},
 alternatingKeepUps:{id:'alternatingKeepUps',label:'Alternating-feet keep-ups',teach:'One touch on each foot in turn: first foot, other foot, first foot.',view:'front',
  rep:jclip(ALT,2,jst([
   [-1,0,'Watch it drop','The ball is at the top, about waist high and a little toward your first foot. Eyes on it, arms out.',.02],
   [0,-.12,'First foot','Lift your first foot under the ball, toes a little up, ankle firm. Tap it up on your laces.',0],
   [0,.06,'A little across','The touch sends the ball straight up and a little toward your other foot. Put the first foot down.',.3],
   [1,-.12,'Now the other foot','Lift the other foot under the ball and tap it up on those laces, no higher than your waist.',0],
   [2,-.12,'Back and forth','First foot, other foot: one touch each. Each foot goes back down so you can stand on it.',0],
   [3,-.12,'Count them','Touch number four, two on each foot. Can you do 5 in a row? Then 10?',0]])),
  loop:jclip(ALT,10,()=>LOOP_STEP('Keep it up','Count each touch out loud. First foot, other foot, every time.'))},
 footThighLadder:{id:'footThighLadder',label:'Foot-thigh ladder',teach:'Thigh, foot, thigh, foot: pick the surface that fits the height of the ball.',view:'side',
  rep:jclip(LADDER,2,jst([
   [-1,0,'Watch it drop','The ball is at the top, just above thigh height. A high ball is a thigh ball. Eyes on it, arms out.',.01],
   [0,-.03,'Thigh first','Lift your knee until your thigh is flat and meet the ball on the middle of it. A small, soft touch, no higher than your chin.',0],
   [1,-.12,'Then the foot','The ball drops below your knee: tap it on the laces of the same leg, a bit harder, so it rises just above thigh height again.',0],
   [2,-.12,'Switch legs','Put that foot down. Now the same pair on your other leg: flat thigh first.',0],
   [3,-.12,'Other foot','Then the laces of that leg, a bit harder again. High ball: thigh. Low ball: foot.',0],
   [4,-.12,'Count them','Thigh, foot, other thigh, other foot. Count every touch out loud. Can you do 8?',0]])),
  loop:jclip(LADDER,5,()=>LOOP_STEP('Keep it up','Thigh, foot, other thigh, other foot. Count every touch out loud.'))},
 toeStall:{id:'toeStall',label:'Toe stall',teach:'Raise the foot under a dropping ball, lock the ankle and let the ball stop on your laces. Hold it, then pop it up.',view:'front',
  // (night2) rebuilt on the juggling foundation: a hold contact on the laces (was the old freestyle beats)
  rep:jclip(STALL,2,jst([
   [-1,0,'Watch it drop','The ball is at the top, about waist high. Eyes on it, arms out, standing knee a little bent.',.02],
   [0,-.14,'Foot under it','Lift your foot under the falling ball, toes a little up, ankle locked. As it lands on your laces, let your foot give a little.',.04],
   [0,.36,'Hold it still','Keep your foot up and still, ankle locked. The ball rests on top of your laces. Count a quick one, two.',.9],
   [0,1.38,'Pop it up','Lift your foot to pop the ball straight up off your laces, about waist high.',1.65],/* pub3 (audit H): the still shows the pop, .15 s after it leaves the foot (ball well clear of it) */
   [1,-.12,'Two touches','Two normal touches on your laces, the same foot, to keep it going.',-.03],/* pub3: the still shows the touch, the foot meeting the ball */
   [3,-.14,'Stall again','Foot under the ball, ankle locked: stop it on your laces again. Can you hold 3 stalls in a row?',.5]])),
  loop:jclip(STALL_LOOP,4,()=>LOOP_STEP('Stall and go','Stop the ball on your laces, hold it, pop it up, then three touches. Count your touches out loud.'))},
 toeBounce:{id:'toeBounce',label:'Toe bounce',teach:'Very low, quick touches from one foot to the other.',view:'front',
  rep:jclip(BOUNCE,3,jst([
   [-1,0,'Light feet','The ball is up at about shin height. Stand light on the balls of your feet, knees bent, arms out.',.02],
   [0,-.08,'Tiny tap','Tap the ball with the front of your foot, just off the grass. It goes up no higher than your knee.',0],
   [1,-.08,'Quick swap','Put that foot down, and the other foot taps the ball before it drops far. It hardly goes up at all.',0],
   [2,-.08,'Tiny and fast','Keep every touch tiny. The lower the ball, the faster your feet have to move.',0],
   [3,-.08,'Same rhythm','Tap, tap, tap: try to make every touch the same height and the same beat.',0],
   [5,-.08,'Count them','Count each touch out loud. 6 in a row is a good start, then 12, then 20.',0]])),
  loop:jclip(BOUNCE,10,()=>LOOP_STEP('Tap, tap, tap','Tiny touches, foot to foot. Count each one out loud.'))},
 crossover:{id:'crossover',label:'Crossover',teach:'Pop the ball up, put that foot down, and swing your OTHER leg over the top of the ball across your body (your legs cross), then back under it to touch it up.',view:'front',
  rep:jclip(CROSS,2,jst([
   [-1,0,'Watch it drop','The ball is at the top, about waist high. Eyes on it, arms out, standing knee a little bent.',.02],
   [0,-.12,'Pop it up','Meet it on the laces of your first foot and send it straight up to about your waist. Put that foot straight back down: now you stand on it.',0],
   [0,.1,'Over the top','Lift your OTHER leg on its own side of the ball and swing it over the top, across your body toward your standing foot. Your legs cross. Lean back a little.',.28],
   [1,-.14,'Round and touch','That leg comes down to about the height of your standing shin, swings back under the ball and touches it up on its laces before it drops below your knee.',0],
   [2,-.12,'First foot again','Put it down. Your first foot touches the ball up once more, then you pop it for the next one.',0],
   [3,-.12,'Count them','Pop, over the top, touch: that is one crossover. Can you do 3 in a row?',.28]])),
  loop:jclip(CROSS,6,()=>LOOP_STEP('Keep it going','Pop it up, the other leg goes over the top and touches it, then one touch with your first foot. Count your touches out loud.'))},
 heelFlick:{id:'heelFlick',label:'Heel flick-up',teach:'Roll the ball behind your standing leg, then flick it up and over with your heel.',view:'side',
  rep:clip(heelRep,st(heelRep.seconds,[
   [0,'Sole on the ball','Rest the sole of your kicking foot on top of the ball. Roll it a little out to the side.',.2],
   [.45,'Roll it behind','Keep your sole on it and roll it back beside you, until it is just behind your heels.',.8],
   [.95,'Heel to the ball','Lift your sole off, then set your heel against the ball, low down, on the side nearest you.',1.2],
   [1.35,'Flick up and over','Kick your heel up fast behind you. The ball pops up behind you, then drops over your head to the front.',1.6],
   [2.1,'Find it in front','Look up and find the ball as it drops in front of you. Get your foot ready under it.',2.3],
   [2.38,'Touch and land','Meet it on your laces, one touch on each foot, then let it land and step on it.',2.9]])),
  loop:null},
};
export const SOLO_SKILL_IDS=Object.keys(SOLO_SKILLS) as SoloSkillId[];
export const soloClip=(id:SoloSkillId,loop:boolean):SoloClip=>{const s=SOLO_SKILLS[id];return loop&&s.loop?s.loop:s.rep;};

// ------------------------------------------------------------------------------------------------ sampling (pure, seekable)
export type SoloFrame=TrickFrame;
export const createSoloFrame=createTrickFrame;
export const createSoloCtx=(o:Partial<TrickCtx>={})=>createTrickCtx(o);
/** Pose and ball at progress p (0..1) of a clip, trick foot `side`. Writes into `out` (no allocation). */
export function sampleSolo(c:SoloClip,p:number,side:-1|1,ctx:TrickCtx,out:SoloFrame):SoloFrame{if(c.jug)return sampleJuggle(c.jug,(p<0?0:p>1?1:p)*c.seconds,side,ctx,out);return sampleTrick(c.def,(p<0?0:p>1?1:p)*c.seconds,side,ctx,out);}
/** Keep-up touches made by progress p (the viewer's counter): a pure count of the clip's touch times, so it is the same
 *  whether the clip was played or scrubbed to p from either direction. */
export function soloTouchCount(c:SoloClip,p:number){let n=0;for(let i=0;i<c.touches.length;i++)if(c.touches[i]<=p+1e-9)n++;return n;}
/** Touch-glow strength 0..1 at progress p and the contact it belongs to (-1 = none): quick in, slower out, around each contact. */
export function soloGlow(c:SoloClip,p:number,out:{k:number;i:number}){
 out.k=0;out.i=-1;const T=c.seconds;
 for(let i=0;i<c.contacts.length;i++){const dt=(p-c.contacts[i].p)*T,k=dt<-.06?0:dt<0?1+dt/.06:dt<.22?1-dt/.22:0;if(k>out.k){out.k=k;out.i=i;}}
 return out;
}
/** Where the glow sits relative to the ball's centre for each body part (the point of the ball that touches the part). */
export const SOLO_GLOW_AT:Readonly<Record<SoloPart,P3>>={laces:[0,-.17,-.04],thigh:[0,-.18,0],head:[0,-.18,0],chest:[0,-.05,-.18],neck:[0,-.17,.05],sole:[0,.17,0],inside:[0,-.06,0],outside:[0,-.06,0],heel:[0,-.1,.14],toe:[0,-.15,-.1]};
/** The highest point the ball's top reaches in a clip (for framing), and the ball's horizontal reach. */
export function soloBounds(c:SoloClip,side:-1|1,ctx:TrickCtx=CTX){
 let top=0,x0=0,x1=0,z0=0,z1=0;const n=Math.max(60,Math.ceil(c.seconds*30));
 for(let i=0;i<=n;i++){const b=sampleSolo(c,i/n,side,ctx,scratch).ball;if(b.y+SOLO_BALL_R>top)top=b.y+SOLO_BALL_R;x0=Math.min(x0,b.x);x1=Math.max(x1,b.x);z0=Math.min(z0,b.z);z1=Math.max(z1,b.z);}
 // every flight again at the resolution its apex was found with, so the bounds always contain the highest point
 for(const f of c.flights)for(let k=0;k<=24;k++){const y=sampleSolo(c,Math.min(1-1e-9,f.p0+(f.p1-f.p0)*k/24),side,ctx,scratch).ball.y+SOLO_BALL_R;if(y>top)top=y;}
 return {top,x0,x1,z0,z1};
}
