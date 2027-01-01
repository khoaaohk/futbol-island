/**
 * Swim poses for the procedural rig (P0, Oct 15 2026; docs/swimming-research.md §2.3, docs/body-mechanics/BODY_MECHANICS.md):
 * treading water (idle), the front crawl (moving; faster and flatter on the Swim fast hold, with a breath every third stroke),
 * floating on the back (kept as a shape; the Float toggle became Dive on Oct 19 2026, which levels the crawl under water) and the splash-down entry (feet first, a belly-flop or a clean streamlined entry)
 * with the head-shake on surfacing. Applied from one optional `PlayerMotion.swim` field, like the zipline's pose: the keyframe
 * shapes are module constants, every joint is damped toward its target from a held copy (so wade → swim → float never pop),
 * nothing is allocated per frame, and offscreen posing stays skipped (the rig's host does not call update offscreen).
 *
 * Frame: the rig root sits SWIM_ROOT_DEPTH under the water line (lib/town/water/waterDepth.ts), so the water line is at
 * WATER_LINE above the root (every pelvis height is relative to it, so the body keeps its place against the water whatever the
 * root depth). Pelvis +x is the right hip; pelvis.rotation.x > 0 pitches the body forward (torso toward +z, the legs trailing
 * behind); hip.rotation.x > 0 swings a leg backward. Under the line the ocean opens a clear disc round the swimmer and the body
 * takes the underwater tint (lib/graphics/swimClear.ts, Oct 19 2026).
 */
import type * as T from 'three';

export type EntryStyle='feet'|'belly'|'clean';
export type SwimRigPose={
 /** 0 = not swimming (the rig fades the held pose out over ~.2 s); 1 = in the water. */
 w:number;
 kind:'tread'|'crawl'|'float'|'entry'|'hold';
 /** The stroke clock (rad; 0 with reduced motion), or seconds since the hit for 'entry'. */
 phase:number;
 /** 0..1 how hard the crawl is going; `fast` 1 on the Swim fast hold. */
 effort:number;fast:number;
 entry:EntryStyle;
 /** 1 → 0 over the surfacing head-shake (the splash-down's, and on the way back up from a dive). */
 shake:number;
 /** Dive (Oct 19 2026, waterState.ts DIVE): 0..1 how far under (the crawl levels out, the head lines up with the body) and the
  *  extra body pitch (rad, + = head down on the way down, − = head up on the way back up). Optional: 0 when absent. */
 under?:number;tilt?:number;
 /** Explore delight (Oct 21 2026, diveDelight.ts): a friendly WAVE (0..1: the right arm up and out, the hand swinging) or a HIGH FIVE
  *  (0..1: the right arm reaching straight ahead, palm forward) over any shape; `emoteT` the gesture's clock (s). Optional: 0 when absent. */
 wave?:number;five?:number;emoteT?:number;
 /** The surface glide (Oct 25 2026, waterState.ts GLIDE): 0..1, the stick let go while still carrying: both arms reach ahead together
  *  (a streamline), the flutter kick eases. Optional: 0 when absent. Under the water the crawl's own coast (arms back) applies. */
 glide?:number;
 /** Catching a breath (Oct 25 2026, waterState.ts GASP): 1 → 0 over two deep breaths after coming up (the chest heaves, the chin
  *  lifts). Optional: 0 when absent. */
 gasp?:number;
 /** Natural swimming (Oct 27 2026, lib/town/water/swimMotion.ts): the surface bob (m, + = up; the slow rise and fall plus a heave
  *  with each stroke, 0 under the water and with reduced motion) and the bank into a turn (rad, from the heading's turn rate and the
  *  speed: the body rolls about the swim axis into the arc). Optional: 0 when absent. */
 bob?:number;bank?:number;
};
export type SwimJoints={pelvis:T.Group;torso:T.Group;head:T.Group;legs:{hip:T.Group;knee:T.Group;ankle:T.Group}[];arms:{shoulder:T.Group;elbow:T.Group;hand:T.Group}[]};

/** The water line above the rig root while swimming (= waterDepth.ts SWIM_ROOT_DEPTH; tests pin them equal). */
export const WATER_LINE=1.0;
/** How fast a new swim shape blends in (per second: ~.25 s to 90 %), and the fade-out when swimming ends. */
export const SWIM_SETTLE=9,/** with less motion */SWIM_SETTLE_CALM=14,SWIM_FADE=.2;
/** Treading water (user, Oct 15 2026: "wade in the water more with the arm movements"): one sculling cycle in seconds; with
 *  reduced motion the sculling runs at TREAD_REDUCED of that speed and nothing else moves. */
export const TREAD_CYCLE=1.1,TREAD_REDUCED=.55;
/** Target slots: pelvis y z pitch x roll | torso pitch yaw roll | head pitch yaw roll | per leg hipX hipZ hipY knee ankle (×2) |
 *  per arm shX shZ shY elbow (×2). Pelvis "roll" is pelvis.rotation.y: with the body pitched, the turn about the swim axis. */
const N=5+3+3+10+8;
const P_Y=0,P_Z=1,P_PITCH=2,P_X=3,P_ROLL=4,T_X=5,T_Y=6,T_Z=7,H_X=8,H_Y=9,H_Z=10,LEG=11,ARM=21;
const KIND={tread:0,crawl:1,float:2,entry:3,hold:4} as const,ENTRY={feet:0,belly:1,clean:2} as const;
const TAU=Math.PI*2;
/** The front crawl's arm (Dec 31 2026, the owner: "it looks like it's going backwards": the arms ran a crawl played in reverse). `a` is
 *  the arm's own clock: at 0 the hand enters the water ahead, to `exit` it pulls down and back under the body to the hip, then the
 *  elbow leads it out and it swings forward over the water. The shoulder goes round and round, always the same way: a little slower
 *  ahead (the reach), quicker past the hip. Tests: tests/swim-forward.cjs. */
export const CRAWL={entry:-2.68,ease:.35,exit:2.8,/** flutter kicks per stroke of both arms */kick:3} as const;
/** An angle on the circle, −π..π. */
const wrap=(a:number)=>a-TAU*Math.round(a/TAU);
/** `a` led towards `goal` by k (0..1) as directions, not as numbers: an arm that goes all the way round has no seam to jump at. */
export const mixTurn=(a:number,goal:number,k:number)=>{if(k<=0)return a;if(k>=1)return goal;const d=a-goal;return goal+Math.atan2((1-k)*Math.sin(d),(1-k)*Math.cos(d)+k);};
/** The most a shoulder turns (rad/s): above the quickest stroke, below a snap. */
const ARM_RATE=16;

export function createSwimPoser(j:SwimJoints){
 const held=new Float32Array(N),target=new Float32Array(N);
 // held = target + offset: the offset (where the body was minus the new shape) decays at SWIM_SETTLE, so a new shape blends in
 // over ~.25 s while the stroke itself plays at full amplitude with no lag.
 const offset=new Float32Array(N);
 /** how far each shoulder still has to turn while the stroke fades out: it keeps its way round (the short way may change side while the walk moves) */const way=[0,0];
 let active=false,fade=0,key=-1,tread=0,roll=0;
 /** Read the joints the gait just posed, so the first swim frame blends from the walk instead of snapping. */
 const capture=()=>{
  held[P_Y]=j.pelvis.position.y;held[P_Z]=j.pelvis.position.z;held[P_PITCH]=j.pelvis.rotation.x;held[P_X]=j.pelvis.position.x;held[P_ROLL]=j.pelvis.rotation.y;
  held[T_X]=j.torso.rotation.x;held[T_Y]=j.torso.rotation.y;held[T_Z]=j.torso.rotation.z;
  held[H_X]=j.head.rotation.x;held[H_Y]=j.head.rotation.y;held[H_Z]=j.head.rotation.z;
  for(let i=0;i<2;i++){const l=j.legs[i],o=LEG+i*5;held[o]=l.hip.rotation.x;held[o+1]=l.hip.rotation.z;held[o+2]=l.hip.rotation.y;held[o+3]=l.knee.rotation.x;held[o+4]=l.ankle.rotation.x;
   const a=j.arms[i],q=ARM+i*4;held[q]=a.shoulder.rotation.x;held[q+1]=a.shoulder.rotation.z;held[q+2]=a.shoulder.rotation.y;held[q+3]=a.elbow.rotation.x;}
  key=-1;
 };
 const write=(w:number)=>{
  const mix=(o:T.Euler|T.Vector3,k:'x'|'y'|'z',v:number)=>{o[k]+=(v-o[k])*w;};
  if(j.pelvis.rotation.order!=='XYZ')j.pelvis.rotation.reorder('XYZ');
  mix(j.pelvis.position,'x',held[P_X]);mix(j.pelvis.position,'y',held[P_Y]);mix(j.pelvis.position,'z',held[P_Z]);
  mix(j.pelvis.rotation,'x',held[P_PITCH]);mix(j.pelvis.rotation,'y',held[P_ROLL]);mix(j.pelvis.rotation,'z',0);
  mix(j.torso.rotation,'x',held[T_X]);mix(j.torso.rotation,'y',held[T_Y]);mix(j.torso.rotation,'z',held[T_Z]);
  mix(j.head.rotation,'x',held[H_X]);mix(j.head.rotation,'y',held[H_Y]);mix(j.head.rotation,'z',held[H_Z]);
  for(let i=0;i<2;i++){const l=j.legs[i],o=LEG+i*5;if(l.hip.rotation.order!=='XYZ')l.hip.rotation.reorder('XYZ');
   mix(l.hip.rotation,'x',held[o]);mix(l.hip.rotation,'y',held[o+2]);mix(l.hip.rotation,'z',held[o+1]);mix(l.knee.rotation,'x',held[o+3]);mix(l.knee.rotation,'y',0);mix(l.knee.rotation,'z',0);mix(l.ankle.rotation,'x',held[o+4]);mix(l.ankle.rotation,'y',0);mix(l.ankle.rotation,'z',0);
   const a=j.arms[i],q=ARM+i*4;if(a.shoulder.rotation.order!=='XYZ')a.shoulder.rotation.reorder('XYZ');
   {const d=wrap(held[q]-a.shoulder.rotation.x);a.shoulder.rotation.x+=(way[i]=w<1?way[i]+wrap(d-way[i]):d)*w;}mix(a.shoulder.rotation,'y',held[q+2]);mix(a.shoulder.rotation,'z',held[q+1]);mix(a.elbow.rotation,'x',held[q+3]);mix(a.elbow.rotation,'y',0);mix(a.hand.rotation,'x',0);mix(a.hand.rotation,'y',0);mix(a.hand.rotation,'z',0);}
 };
 /** Fill `target` for the pose. `rollTurn` is the smoothed lean into a turn (rad). */
 const shape=(s:SwimRigPose,reduced:boolean,rollTurn:number)=>{
  const ph=reduced?0:s.phase,bank=reduced||s.kind!=='tread'&&s.kind!=='crawl'?0:s.bank??0;rollTurn+=bank;
  target[P_X]=0;target[P_ROLL]=0;
  for(let i=0;i<2;i++){target[LEG+i*5+2]=0;target[ARM+i*4+2]=0;}
  if(s.kind==='tread'){
   // Treading water, the face up (user, Oct 15 2026: "have the face pop up"; "wade in the water more with the arm
   // movements"). Both hands scull in slow figure-eights at the surface: elbows out, the upper arm sweeping in and out about the
   // body's vertical (shoulder y ±.5 rad; the hands skim the line and dip under on the out-sweep), the elbow folding in on the in-sweep and the hand dipping twice per cycle (shoulder z
   // ±.1 at 2×), one cycle per TREAD_CYCLE s, the arms half a cycle apart. The shoulders roll with each sweep (torso yaw ±.09,
   // roll ±.05; the head counters so the face stays front), the legs eggbeater (alternating knee circles: knee ±.32 with the hip
   // turning in/out ±.3, thighs apart) and the body bobs 4 cm (±2) with each push. Reduced motion: slower sculling only.
   const a0=tread,m=reduced?0:1,sweepL=Math.sin(a0),sweepR=-sweepL;
   target[P_Y]=WATER_LINE-.27+m*.02*Math.sin(2*a0-.6);target[P_Z]=0;target[P_PITCH]=-.04;
   target[T_X]=-.06;target[T_Y]=m*.09*sweepR;target[T_Z]=m*.05*Math.cos(a0)+rollTurn*.3;
   target[H_X]=-.42;target[H_Y]=-.7*target[T_Y];target[H_Z]=-.6*target[T_Z];
   for(let i=0;i<2;i++){const side=i===0?-1:1,o=LEG+i*5,a=a0+i*Math.PI,c=Math.sin(a),sw=i===0?sweepL:sweepR;
    // Eggbeater: thighs forward and apart, shins hanging, each lower leg circling (knee + hip turn in quadrature).
    target[o]=-.55+m*.08*c;target[o+1]=side*.42;target[o+2]=m*side*.3*Math.cos(a);target[o+3]=1.25+m*.32*c;target[o+4]=.25;
    // Sculling: sw = +1 at the in-sweep (hand in front of the chest), -1 at the out-sweep.
    const q=ARM+i*4;target[q]=-.35;target[q+1]=side*(1.25+.1*Math.sin(2*a+.8));target[q+2]=-side*(.25+.5*sw);target[q+3]=-.95-.3*sw;}
  }else if(s.kind==='crawl'){
   // A head-up front crawl (user, Oct 15 2026: "have the face pop up"; "move side to side more when swimming"): the body flat at the
   // line, one hand entering ahead while the other leaves at the hip (crawlArm below), a small quick flutter kick at the surface.
   // The body rolls about the swim axis toward the pulling arm, the recovering arm's shoulder lifting: hips ±.2 rad, shoulders
   // ±.42 (hips + torso); the whole body sways ±3.5 cm; a breath to the side of the lifted arm once per two strokes (the face turns
   // .6 rad, the head otherwise counters the roll so the face stays forward and clear). Swim fast: flatter, quicker (the clock),
   // the roll and sway 20 % smaller. Under water (a dive): the body levels out (pitch toward 1.5), pitched further head-down /
   // head-up by `tilt` on the way, the head in line with the body, no breath; the same arms and kick.
   const fast=s.fast,e=s.effort,rs=1-.2*fast,rec1=Math.sin(ph),uw=s.under??0,pitch=1.4+.04*fast;/* audit Dec 31 2026: was 1.24 + .1, the trunk stood 27 deg out of the water; now 14 */
   target[P_Y]=WATER_LINE+.03;target[P_Z]=.08;target[P_PITCH]=pitch+(1.5-pitch)*uw+(s.tilt??0);
   target[P_X]=.035*rs*Math.cos(ph);target[P_ROLL]=.2*rs*rec1;
   target[T_X]=-.09*(1-uw);/* the back a little arched: the legs flat; the face comes up by the neck (player.ts beanGaze) */target[T_Y]=.22*rs*rec1;target[T_Z]=rollTurn;
   const breathe=reduced?0:Math.pow(Math.max(0,Math.sin(ph-.3)),3)*(1-uw),bodyRoll=target[P_ROLL]+target[T_Y];
   target[H_X]=(-1.55-.1*fast+.08*breathe)*(1-uw)-.45*uw;target[H_Y]=.6*breathe;target[H_Z]=-bodyRoll*(1-.5*breathe);
   for(let i=0;i<2;i++){const side=i===0?-1:1,o=LEG+i*5,k=Math.sin(ph*CRAWL.kick+i*Math.PI);
    target[o]=.11-.21*(1-uw)+.18*k*(.55+.45*e);target[o+1]=side*.06;target[o+3]=.14+.2*Math.max(0,-k);target[o+4]=-.45;
    const q=ARM+i*4,a=ph+i*Math.PI,sn=Math.sin(a),pull=Math.max(0,sn),rec=Math.max(0,-sn);
    target[q]=wrap(CRAWL.entry+a-CRAWL.ease*sn);target[q+1]=side*(.2-.1*pull+.6*rec);target[q+3]=-.12-.25*pull-1.45*Math.max(0,-Math.sin(a+.2));}
   {const gl=Math.max(0,Math.min(1,s.glide??0))*(1-uw);
    if(gl>0)for(let i=0;i<2;i++){const side=i===0?-1:1,q=ARM+i*4,o=LEG+i*5;
     // The glide: arms stretched ahead, hands close (shoulder well forward, elbows straight), the kick easing toward a lazy flutter.
     target[q]=mixTurn(target[q],-2.8,gl);target[q+1]+=(side*.14-target[q+1])*gl;target[q+3]+=(-.08-target[q+3])*gl;
     target[o]=-.08+(target[o]+.08)*(1-.65*gl);/* both legs in the water, not over it */target[o+3]+=(.12-target[o+3])*gl*.6;}
    if(gl>0){target[P_ROLL]*=1-.7*gl;target[T_Y]*=1-.7*gl;}}
   if(uw>.5){// Explore life (Oct 22 2026): under water the body undulates a little with the kick; coasting (the stick let go) the arms
    // sweep back along the body into a streamlined glide and the kick slows (the crawl's arms only turn over while really swimming).
    const g0=Math.max(0,Math.min(1,(uw*(1-e*2.2)-.2)/.55)),g=g0*g0*(3-2*g0);/* no half measures: an arm either swims or trails */target[P_PITCH]+=reduced?0:.05*uw*e*Math.sin(ph*1.5);
    for(let i=0;i<2;i++){const side=i===0?-1:1,q=ARM+i*4,o=LEG+i*5;target[q]=mixTurn(target[q],.15,g);target[q+1]+=(side*.14-target[q+1])*g;target[q+3]+=(-.1-target[q+3])*g;
     target[o]=.12+(target[o]-.12)*(1-.6*g);}}
  }else if(s.kind==='hold'){
   // Hanging on to a manta or the whale shark (water P1b, lib/town/water/animalRides.ts): prone along the animal's back, the head
   // up out of the water (the face ahead), both arms reaching forward and down to the grip, hands close; the legs trailing in
   // the wake with a lazy flutter. `effort` carries the ride's roll into the turns (rad), on top of the poser's own turn lean.
   const k=reduced?0:Math.sin(ph*1.4),lean=Math.max(-.5,Math.min(.5,s.effort));
   target[P_Y]=WATER_LINE+.04;target[P_Z]=.1;target[P_PITCH]=1.12;target[P_ROLL]=lean*.6;
   target[T_X]=-.08;target[T_Y]=0;target[T_Z]=rollTurn+lean*.5;target[H_X]=-1.5;target[H_Y]=0;target[H_Z]=-(lean*.6+rollTurn)*.8;
   for(let i=0;i<2;i++){const side=i===0?-1:1,o=LEG+i*5;target[o]=.08+.1*k*side;target[o+1]=side*.1;target[o+3]=.18;target[o+4]=-.55;
    const q=ARM+i*4;target[q]=-2.55;target[q+1]=side*.16;target[q+3]=-.3;}
  }else if(s.kind==='float'){
   // On the back, a star, drifting: the body lies back along the line, face up, arms and legs apart.
   target[P_Y]=WATER_LINE-.04+(reduced?0:.03*Math.sin(ph));target[P_Z]=-.05;target[P_PITCH]=-1.5;
   target[T_X]=-.12;target[T_Y]=0;target[T_Z]=0;target[H_X]=-.25;target[H_Y]=0;target[H_Z]=0;
   for(let i=0;i<2;i++){const side=i===0?-1:1,o=LEG+i*5;target[o]=-.05;target[o+1]=side*.26;target[o+3]=.06;target[o+4]=.2;
    const q=ARM+i*4;target[q]=-.3;target[q+1]=side*(1.5+(reduced?0:.05*Math.sin(ph+i)));target[q+3]=-.1;}
  }else{
   // Entry: clean = arms together over the head, body straight (a streamlined drop); belly = flat and spread; feet = the fall's
   // upright shape with the arms up. Then the surfacing head-shake (shake 1 → 0).
   const clean=s.entry==='clean',belly=s.entry==='belly',shake=reduced?0:s.shake*Math.sin(s.phase*26)*.3;
   target[P_Y]=belly?WATER_LINE-.1:WATER_LINE-.37;target[P_Z]=0;target[P_PITCH]=belly?1.2:0;
   target[T_X]=belly?.1:0;target[T_Y]=0;target[T_Z]=shake*.3;target[H_X]=belly?-.9:clean?.25:-.15;target[H_Y]=shake;target[H_Z]=-shake*.5;
   for(let i=0;i<2;i++){const side=i===0?-1:1,o=LEG+i*5;target[o]=belly?.1:clean?0:-.2;target[o+1]=side*(belly?.45:clean?.02:.1);target[o+3]=clean?.02:belly?.15:.5;target[o+4]=clean?-.3:0;
    const q=ARM+i*4;target[q]=clean?-2.95:belly?-1.3:-.6;target[q+1]=side*(clean?.12:belly?1.3:2.2);target[q+3]=clean?-.05:belly?-.4:-.6;}
  }
  // Explore delight: the wave / high five take over one arm (the other keeps its stroke), blended by their amounts.
  const wv=Math.max(0,Math.min(1,s.wave??0)),fv=Math.max(0,Math.min(1,s.five??0));
  if(wv>0||fv>0){const q=ARM+4,swing=reduced?0:Math.sin((s.emoteT??0)*11),mixT=(i:number,v:number,k:number)=>{target[i]+=(v-target[i])*k;},arm=(v:number,k:number)=>{if(s.kind==='crawl')target[q]=mixTurn(target[q],v,k);else mixT(q,v,k);};
   arm(-2.5,wv);mixT(q+1,.95+.35*swing,wv);mixT(q+2,0,wv);mixT(q+3,-.75,wv);
   arm(-2.95,fv);mixT(q+1,.3,fv);mixT(q+2,0,fv);mixT(q+3,-.08,fv);
   target[H_X]+=(-.2)*Math.max(wv,fv);}
  // Natural swimming (Oct 27 2026): the surface bob on the everyday shapes, the bank rolls the pelvis into the turn (crawl).
  if(s.kind==='tread'||s.kind==='crawl'){target[P_Y]+=reduced?0:s.bob??0;if(s.kind==='crawl')target[P_ROLL]+=bank*.6;}
  // Catching a breath: two heaves of the chest (the body lifts a little, the back arches, the chin comes up), fading out.
  {const gp=Math.max(0,Math.min(1,s.gasp??0));if(gp>0&&!reduced&&(s.kind==='tread'||s.kind==='crawl')&&(s.under??0)<.3){const h=Math.pow(Math.sin(Math.PI*2*(1-gp)),2)*Math.sqrt(gp);
   target[P_Y]+=.05*h;target[T_X]-=.14*h;target[H_X]-=.3*h;}}
  // The surfacing head-shake on the everyday shapes too (a dive coming back up); the entry shape has its own.
  if(s.kind!=='entry'&&s.shake>0&&!reduced){const sh=s.shake*Math.sin(s.shake*40)*.3;target[H_Y]+=sh;target[H_Z]-=sh*.5;}
 };
 return {
  /** Apply the swim pose over the solved body. Call every rig update (also with `swim` undefined, so the fade-out runs). */
  apply(swim:SwimRigPose|undefined,dt:number,reduced:boolean,turn:number){
   const want=swim&&swim.w>0?Math.min(1,swim.w):0;
   if(want>0){
    if(!active){capture();active=true;}
    const k=1-Math.exp(-dt*(reduced?SWIM_SETTLE_CALM:SWIM_SETTLE));/* less motion: no bob, no roll, but a body that changes its pose in one picture is a jump (Dec 27 2026: at the press on Dive it stood up out of the water) */
    // The sculling clock is the poser's own (the water state's clock stands still with reduced motion; the sculling does not).
    tread=(tread+dt*TAU/TREAD_CYCLE*(reduced?TREAD_REDUCED:1))%TAU;
    roll+=((reduced?0:Math.max(-.35,Math.min(.35,-turn*.18)))-roll)*k;
    shape(swim!,reduced,roll);
    // A new shape (kind, Swim fast, entry style): restart the blend from wherever the body is now.
    const nk=KIND[swim!.kind]*8+(swim!.fast>.5?4:0)+ENTRY[swim!.entry];
    if(nk!==key){key=nk;for(let i=0;i<N;i++)offset[i]=held[i]-target[i];offset[ARM]=wrap(offset[ARM]);offset[ARM+4]=wrap(offset[ARM+4]);}
    const a0=held[ARM],a1=held[ARM+4],most=ARM_RATE*dt;
    for(let i=0;i<N;i++){offset[i]*=1-k;held[i]=target[i]+offset[i];}
    held[ARM]=wrap(a0+Math.max(-most,Math.min(most,wrap(held[ARM]-a0))));held[ARM+4]=wrap(a1+Math.max(-most,Math.min(most,wrap(held[ARM+4]-a1))));
    fade=1;write(want);
   }else if(active){
    fade=reduced?0:Math.max(0,fade-dt/SWIM_FADE);
    if(fade<=0){active=false;return;}
    write(fade*fade);
   }
  },
  get active(){return active;},
 };
}
