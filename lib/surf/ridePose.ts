/**
 * The bean on the surfboard: every shape of a ride (sitting, paddling, the pop-up, the stance, the crouch in the tunnel, joy, funny
 * falls) as a few numbers in the BOARD's frame, blended, then solved: the feet are targets on the deck, so they stay on it whatever the
 * body does. Works on the island's own rig (lib/graphics/player.ts) through its joint names; nothing is allocated per frame.
 *
 * Board frame: origin on the water under the board's middle, +y out of the deck, +z the nose. Facing the nose, +x is the left hand side.
 * The wall of the wave is at x = -dir.
 */
import * as T from 'three';
import {CHEST_HEIGHT,LUMBAR_HEIGHT} from '../graphics/spineSurface';
import {RIDE,type RideSim} from './rideSim';
import {duckPose,duckShake} from './duckPose';// DUCK hook

export const DECK=.055,BOARD={length:2.05,width:.56,thick:.1} as const;
const ANKLE=.085,THIGH=.43,SHIN=.4,UPPER=.28,FORE=.28;
/** Pose slots. */
const PX=0,PY=1,PZ=2,TILT=3/* pitch along the board */,YAW=4,LEAN=5/* bend over the hips, towards where the chest looks */,ROLL=6,BEND=7,TWIST=8,HX=9,HY=10,HZ=11,F0=12,F1=17,A0=22,A1=25,N=28;
type State=RideSim['state'];
const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v,mix=(a:number,b:number,k:number)=>a+(b-a)*k,ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
type Joints={pelvis:T.Object3D;torso:T.Object3D;lumbar:T.Object3D;chest:T.Object3D;head:T.Object3D;hip:T.Object3D[];knee:T.Object3D[];ankle:T.Object3D[];shoulder:T.Object3D[];elbow:T.Object3D[];hand:T.Object3D[]};
export function surferJoints(root:T.Object3D):Joints{const g=(n:string)=>{const o=root.getObjectByName(n);if(!o)throw new Error('surfer: no joint '+n);return o;},two=(n:string)=>[g('left-'+n),g('right-'+n)];
 return{pelvis:g('player-pelvis'),torso:g('armor-torso'),lumbar:g('player-lumbar'),chest:g('player-chest'),head:g('player-head'),hip:two('hip'),knee:two('knee'),ankle:two('ankle'),shoulder:two('shoulder'),elbow:two('elbow'),hand:two('hand')};}

/** What a pose is told in, the board's frame (ground or water at y 0). */
export type Hands={body(x:number,y:number,z:number,tilt:number,yaw:number,lean:number,roll:number,bend:number):void;foot(i:number,x:number,y:number,z:number,yaw:number,pitch:number):void;hand(i:number,x:number,y:number,z:number):void;head(x:number,y:number,z:number):void;/** on the belly, arms digging */lying(stroke:number,ready:number):void};
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
const q1=new T.Quaternion(),q2=new T.Quaternion(),qp=new T.Quaternion(),qc=new T.Quaternion(),qi=new T.Quaternion(),qj=new T.Quaternion(),pel=new T.Vector3(),che=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),d=new T.Vector3(),pole=new T.Vector3(),ex=new T.Vector3(),ey=new T.Vector3(),ez=new T.Vector3(),m=new T.Matrix4();

export function createSurferPose(root:T.Object3D){
 const J=surferJoints(root),h=new Float64Array(N),hv=new Float64Array(N),t=new Float64Array(N),calm=new Float64Array(N);let started=false,sinceLand=9,clock=0,lean=0,leanV=0,squat=0,squatV=0,flew=0,lastTh=0,look=0,/** the weight: +1 over the front foot (speed), -1 over the back foot (brake, turn) */fwd=0,/** the turn that is meant, before the board makes it: head, shoulders and front arm go first */lead=0,/** the arms come a little after the body */swing=0,late=0,joyT=9,joyKind=0,joyWas=0;
 for(const o of [J.pelvis,J.lumbar,J.chest,J.head,...J.hip,...J.knee,...J.ankle,...J.shoulder,...J.elbow,...J.hand])o.rotation.reorder('XYZ');
 const foot=(i:number,x:number,y:number,z:number,yaw:number,pitch:number)=>{const o=i?F1:F0;t[o]=x;t[o+1]=y;t[o+2]=z;t[o+3]=yaw;t[o+4]=pitch;};
 const hand=(i:number,x:number,y:number,z:number)=>{const o=i?A1:A0;t[o]=x;t[o+1]=y;t[o+2]=z;};
 const body=(x:number,y:number,z:number,tilt:number,yaw:number,l:number,roll:number,bend:number)=>{t[PX]=x;t[PY]=y;t[PZ]=z;t[TILT]=tilt;t[YAW]=yaw;t[LEAN]=l;t[ROLL]=roll;t[BEND]=bend;t[TWIST]=0;t[HX]=0;t[HY]=0;t[HZ]=0;};

 /** DUCK hook, PADDLE hook. */const hands={body,foot,hand,lying,head:(x:number,y:number,z:number)=>{t[HX]=x;t[HY]=y;t[HZ]=z;}},turned=(q:0|1|2)=>t[HX+q];
 function sitting(s:State,calm:number){const sway=calm*Math.sin(clock*1.3)*.05;
  body(0,DECK+.2,-.12,-.06+sway*.5,0,.08,sway,.05);foot(0,-.45,-.25+calm*.025*Math.sin(clock*2.1),.17+calm*.13*Math.sin(clock*1.7),-.25,.4+calm*.25*Math.sin(clock*1.7+.6));foot(1,.45,-.25-calm*.025*Math.sin(clock*2.1),.17-calm*.13*Math.sin(clock*1.7+.5),.25,.4-calm*.25*Math.sin(clock*1.7+1.1));/* the legs swing gently in the water */
  hand(0,-.25,DECK+.2,.32);hand(1,.25,DECK+.2,.32);t[HY]=.28*calm*Math.sin(clock*.55);t[HX]=-.08;
  if(s.joy>.05)cheer(1);}
 function cheer(k:number){const up=clock*9;hand(0,-.42,t[PY]+.86+.06*Math.sin(up),t[PZ]+.05);hand(1,.42,t[PY]+.86-.06*Math.sin(up),t[PZ]+.05);t[HX]=-.25*k;t[LEAN]*=.4;}
 function lying(stroke:number,ready:number){// on the belly, chest up, arms digging one after the other
  body(0,DECK+.25,-.3,1.36-.16*ready,0,0,.09*Math.sin(clock*6.2)*stroke,-.16);t[HX]=-.95+.1*ready;
  const kick=.06*Math.sin(clock*9)*(.4+stroke);foot(0,-.12,DECK+.12+kick,-1.08,0,1.25);foot(1,.12,DECK+.12-kick,-1.08,0,1.25);
  for(let i=0;i<2;i++){const side=i?1:-1,p=clock*6.2+i*Math.PI,cz=Math.cos(p),sy=Math.sin(p);
   hand(i,side*mix(.3,.45,stroke),mix(DECK+.05,.12+(sy>0?.3:.36)*sy,stroke),mix(.28,.38+.48*cz,stroke));}}
 function standing(s:State,dir:number,tall:number,dt:number){
  const wall=-dir,front=wall<0?1:0,rear=1-front,tube=s.tube,low=clamp(Math.max(tube*.85,s.stall*.7,s.phase==='ride'?.85*ease((.1-s.D)/.8):0),0,1),v=clamp((s.v-4)/6,0,1);
  const y=tall-.07-.14*low-.05*v-squat*1.1+.010*Math.sin(clock*5.3)*v-.028*tube*(.5+.5*Math.sin(clock*2.2)),up_=Math.max(0,lead),dn=Math.max(0,-lead);
  body(wall*-.02,DECK+y,-.09+.09*fwd-.03*low,0,wall*(.94-.08*low),.52+.20*low+.1*v+.1*s.carve,0,.16+.12*low);t[TWIST]=wall*.42*lead*(1-.6*tube);
  foot(front,wall*.02,DECK+ANKLE,.38+.03*low,wall*.68,0);foot(rear,wall*-.02,DECK+ANKLE,-.45-.04*low,wall*1.46,0);
  // Arms hang loose and never at one height: the front hand shows the way and goes first, the back hand swings against it; a wobble windmills them.
  const w=s.wobble,mill=clock*13,sw=clamp(lean*1.1,-.5,.5);
  {/* the leading arm nearly stretched, on an arc round the shoulder: a point fixed over the board folded it up against the head */const a=.26+(lead>0?.95:.8)*lead;hand(front,wall*(.04+.56*Math.sin(a)+.04*Math.sin(clock*1.7))+sw*.12,DECK+y+.2+.04*Math.sin(clock*1.3+1)+w*.3*Math.sin(mill),.16+.56*Math.cos(a)+.05*fwd);}
  hand(rear,-wall*(.20+.16*lead)-sw*.35-swing*.35,DECK+y+.44-.05*v+.05*Math.sin(clock*1.1)-.16*up_+.20*dn+w*.3*Math.cos(mill),-.50+.05*up_);
  if(low>.05){// the crouch in the tunnel: the front arm ahead and low, the other hand trails in the wall
   const k=ease(low*1.2),o=rear?A1:A0,p=front?A1:A0,yy=DECK+y;
   t[o]=mix(t[o],wall*.62,k*tube);t[o+1]=mix(t[o+1],yy+.31+.03*Math.sin(clock*7)+.05*Math.sin(clock*2.1),k*tube);t[o+2]=mix(t[o+2],-.3+.06*Math.sin(clock*1.3),k*tube);
   t[p]=mix(t[p],-wall*.10+.05*Math.sin(clock*1.7),k);t[p+1]=mix(t[p+1],yy+.15+.05*Math.sin(clock*1.9+2),k);t[p+2]=mix(t[p+2],.64+.05*Math.sin(clock*1.1),k);}
  /* eyes along the wave while the board swings under you, and already where you want to go */t[HY]=-t[YAW]*.72+wall*(-look*.8+.5*lead)*(1-.5*tube);t[HX]=-.44-.32*low-.06*v-.26*tube*Math.pow(Math.max(0,Math.sin(clock*1.7)),8);t[HZ]=0;
  const reach=(s as State&{arm?:number}).arm??0,kick=(s as State&{kick?:number}).kick??0,turned=(s as State&{look?:number}).look??0;
  if(turned>.01){t[HY]=mix(t[HY],wall*1.15,turned);t[TWIST]=wall*.5*turned;const o=rear?A1:A0;t[o]=mix(t[o],-wall*.42,turned);t[o+1]-=.16*turned;t[o+2]=mix(t[o+2],-.5,turned);}
  if(s.phase==='air'){// arms wide like wings; grab: one hand on the rail, the other one high; a flip or a turn pulls everything in, head and shoulders first; the ball: the front foot
   const k=ease(Math.min(1,s.pt/.16))*ease((1-s.airU)/.14),A=s.air,o=rear?A1:A0,p=front?A1:A0,g=A.grab*k,c=A.tuck*k*(1-g),f=front?F1:F0,go=A.turn*k,ov=A.over*k,beat=clock*7;
   const to=(i:number,x:number,yy:number,z:number,w:number)=>{t[i]=mix(t[i],x,w);t[i+1]=mix(t[i+1],yy,w);t[i+2]=mix(t[i+2],z,w);};
   const pop=ease(s.pt/.1)*(1-ease((s.pt-.16)/.2)),down=ease((s.airU-.74)/.16);/* off the lip the legs stretch; before the water they reach for it again */
   t[PY]-=k*(.11+.21*g+.1*c+.02*Math.sin(beat*.7))-.1*pop;t[PY]+=.1*down*(1-g);t[LEAN]+=k*(.12+.56*g+(.08+.3*Math.min(1,Math.abs(ov)*1.5))*c)*(1-.6*down);t[HX]+=.3*down;
   if(A.mode===1)to(p,-wall*.5,DECK+y+.2+.05*Math.sin(beat),.44,k);/* the ball has the room in front, the hand is over the knee, not in it */else to(p,wall*.06,DECK+y+.52+.05*Math.sin(beat),.68,k);to(o,-wall*.12,DECK+y+.6+.05*Math.cos(beat*.9),-.66,k);/* wings */
   to(o,wall*.31,DECK+.04,-.02,g);to(p,-wall*.1,DECK+y+.78+.04*Math.sin(beat),.62,g);/* the back hand between the knees at the rail, the front one high */
   to(p,wall*.26-go*.1,DECK+y+.3,.34,c*.9);to(o,-wall*.26-go*.1,DECK+y+.3,-.3,c*.9);
   t[TWIST]+=.6*go*(1-g);t[HY]+=.62*go;t[ROLL]-=.1*go;/* shoulders and head go first, the board comes after */
   if(ov>0){t[HX]-=.5*ov;t[BEND]-=.2*ov;}/* over backwards: chin up, look for the water */
   if(A.tap>.01){t[f]+=wall*.22*A.tap;t[f+1]+=.27*A.tap;t[f+2]+=.17*A.tap;t[f+4]=-.35*A.tap;t[HX]+=.3*A.tap;to(o,-wall*.4,DECK+y+.3,-.55,A.tap*.8);}
   if(A.bike>.01){const b=A.bike;t[f]=mix(t[f],wall*.1,b);t[f+1]=mix(t[f+1],.6,b);t[f+2]=mix(t[f+2],.76,b);t[f+4]=-.9*b;t[LEAN]-=.5*b;t[HX]+=.7*b;/* eyes on the ball */to(p,wall*.6,DECK+y+.32,.1,b);to(o,-wall*.5,DECK+y+.28,-.6,b);}}
  else if(reach>.02){const p=front?A1:A0;t[p]=mix(t[p],wall*.05,reach);t[p+1]=mix(t[p+1],DECK+y+.86,reach);t[p+2]=mix(t[p+2],.12+.06*Math.sin(clock*9),reach);}
  else if(sinceLand<.5&&s.phase==='ride'){const q=1-ease((sinceLand-.2)/.3);/* the landing: arms low and wide, chest over the knees */const to=(i:number,x:number,yy:number,z:number)=>{t[i]=mix(t[i],x,q);t[i+1]=mix(t[i+1],yy,q);t[i+2]=mix(t[i+2],z,q);};const sink=(.17+.07*s.slam)*ease(sinceLand/.07)*(1-ease((sinceLand-.14)/.36));/* the hands sink with the body: left high, the front arm lay across the face */to(front?A1:A0,wall*.3,DECK+y+.24-sink,.64);to(rear?A1:A0,-wall*.06,DECK+y+.38-sink,-.7);t[LEAN]+=.34*q;t[PY]-=sink;}
  else if(s.joy>.12&&!s.inTunnel&&s.phase==='ride'){calm.set(t);/* three ways to be happy, one after the other: both arms up along the board (the body stands sideways); a fist pulled down twice, then high; a look back at the tunnel with an arm that points at it, then both up */const up=clock*9,q=joyT,both=joyKind===0?1:joyKind===2?ease((q-.35)/.25):ease((q-.55)/.2);t[PY]+=.05*ease((q-.1)/.3);
   if(joyKind===1){const beat=.5+.5*Math.cos(q*13.5),high=ease((q-.55)/.2);hand(front,wall*mix(.52,.10,high),DECK+y+mix(mix(.26,.60,beat),.94+.03*Math.sin(up),high),mix(.50,.42,high));t[LEAN]*=mix(.9,.5,high);t[HX]=-.25;}
   else if(both<1){t[HY]=wall*1.15;t[TWIST]=wall*.5;hand(rear,-wall*.12,DECK+y+.58,-.72);hand(front,wall*.16,DECK+y+.3,.5);t[LEAN]*=.8;}
   if(both>0){const to=(i:number,x:number,yy:number,z:number)=>{t[i]=mix(t[i],x,both);t[i+1]=mix(t[i+1],yy,both);t[i+2]=mix(t[i+2],z,both);};to(front?A1:A0,wall*.36,DECK+y+.96+.05*Math.sin(up),.36);to(rear?A1:A0,-wall*.04,DECK+y+.98-.05*Math.sin(up),-.38);/* beside the head and over the pack: straight ahead the arm was hidden behind the head (independent look, Dec 29 2026) */if(joyKind===2){t[HY]=mix(t[HY],-t[YAW]*.72,both);t[TWIST]*=1-both;}t[HX]=-.2;t[LEAN]*=mix(1,.5,both);}
   const j=ease((s.joy-.12)/.3)*ease(joyT/.16)*ease((sinceLand-.5)/.25);for(let i=0;i<N;i++)t[i]=mix(calm[i],t[i],j);/* in and out of it without a jump */}
  if(kick>0){const f=Math.sin(Math.PI*kick),o=front?F1:F0;t[o+1]+=.17*f;t[o+2]+=.2*f;t[o+4]=-.5*f;}
  void dt;}
 function popping(s:State,dir:number){const u=s.pt/RIDE.popup,wall=-dir,front=wall<0?1:0,rear=1-front;
  const push=()=>{lying(0,1);t[PY]+=.24*ease(u/.3);t[TILT]=mix(1.2,1.0,Math.min(1,u/.3));hand(0,-.27,DECK+.03,.26);hand(1,.27,DECK+.03,.26);t[HX]=-.9;};
  if(u<.3)push();else{/* the hips go high and make room, the front foot comes round beside the belly (not through it), then down into the knees */standing(s,dir,mix(.6,.44,ease((u-.42)/.3))+.08*ease((u-.72)/.28),0);const k=ease((u-.28)/.5),by=Math.sin(Math.PI*k);
   t[TILT]=.6*(1-k);t[LEAN]+=.35*(1-k);foot(front,wall*(.02-.17*by),DECK+ANKLE+.1*by,mix(-.7,.38,k),wall*.68,.5*(1-k));foot(rear,-wall*.02,DECK+ANKLE,mix(-1,-.45,k),wall*1.46,.8*(1-k));
   const held=1-ease((k-.3)/.55);/* the hands let go of the deck one breath after the foot has come through */if(held>0)for(let i=0;i<2;i++){const o=i?A1:A0;t[o]=mix(t[o],i?.27:-.27,held);t[o+1]=mix(t[o+1],DECK+.04,held);t[o+2]=mix(t[o+2],.22,held);}
   const j=ease((u-.3)/.24);if(j<1){calm.set(t);push();for(let i=0;i<N;i++)t[i]=i<F0?mix(t[i],calm[i],j):calm[i];}/* the body turns over from the belly to the side in one movement */}}
 function rolling(s:State,dir:number,dt:number){const u=s.pt,m=clock*17;
  if(u<.4){// still on the board: arms like a windmill, knees giving way
   standing(s,dir,s.cause==='lip'?.6-.34*ease(u/.25):.56,dt);const k=ease(u/.12),up=s.cause==='lip'?.95:.5;
   for(let i=0;i<2;i++){const o=i?A1:A0,g=i?1:-1;t[o]=mix(t[o],g*.42+.12*Math.cos(m+i*2),k);t[o+1]=mix(t[o+1],t[PY]+up+.34*Math.sin(m+i*2.4),k);t[o+2]=mix(t[o+2],.3*Math.cos(m+i*2.4),k);}
   if(s.cause==='air')t[LEAN]-=.5*k;t[HX]=-.3;return;}
  // curled up in the foam, soft arms and legs that come after the body; one hand comes out to say hello
  const v=u-.4,loose=.34*(1-ease(v/.8)),p=clock*11;body(0,.62,0,0,0,.55-.3*loose,.15*Math.sin(p),.25);
  foot(0,-.2-loose,.3+loose*Math.sin(p),.3+loose*Math.cos(p),-.3,.5);foot(1,.2+loose,.26-loose*Math.sin(p*1.1),.24-loose*Math.cos(p),.3,.5);
  hand(0,-.28-loose,.72+.5*loose*Math.cos(p*1.2),.34);hand(1,.34+loose,1.02+.25*Math.sin(p*.9),.12);t[HX]=.25;}
 function surfacing(s:State){const u=s.pt;
  if(u<.88){// a cork beside the board: out to the waist, down again, a shake of the head, one thumb up
   const up=ease((u-.06)/.2),bob=.3*Math.exp(-Math.max(0,u-.2)*5)*Math.sin(Math.max(0,u-.12)*13),shake=ease((u-.3)/.08)*(1-ease((u-.62)/.12));body(.68,mix(-1.3,-.12,up)+bob,0,.05*shake*Math.sin(clock*24),0,.05,0,0);
   const kick=(1-up)*.22*Math.sin(clock*13),low=mix(-2.05,-.92,up)+bob;/* still under: the legs hang and kick */foot(0,.5,low,.05+kick,0,.6);foot(1,.86,low,-.1-kick,0,.6);hand(0,.24,DECK+.06,.1);hand(1,1.0,mix(-.2,.98+.04*Math.sin(clock*8),up),.2);t[HX]=-.2;t[HY]=.55*shake*Math.sin(clock*24);}
  else{sitting(s,0);const k=ease((u-.88)/.42);if(k<1){t[PX]=.6*(1-k);t[TILT]=.65*Math.sin(Math.PI*k);t[PY]=mix(-.1,t[PY],k)+.2*Math.sin(Math.PI*k);foot(1,mix(.8,.43,k),-.3+.2*Math.sin(Math.PI*k),-.35*(1-k),.2,.9);}else cheer(.6);}}

 const springs=(s:State,dt:number)=>{// the body follows the turn a little late, and sinks into it
  const want=clamp(-(s.thRate*.13+(s.th-lastTh)*0),-.8,.8);lastTh=s.th;if(s.phase==='air')flew=Math.max(flew,1+s.airTop*.35);else if(flew){if(s.phase==='ride')squatV+=2.3*Math.min(2,flew);flew=0;sinceLand=0;}else sinceLand+=dt;/* a landing goes through the knees, a high one deep */
  leanV+=((want-lean)*150-leanV*17)*dt;lean+=leanV*dt;
  const press=clamp(Math.abs(s.thRate)*.035,0,.12);squatV+=((press-squat)*190-squatV*15)*dt;squat+=squatV*dt;look+=(clamp(s.th*.5,-.4,.4)-look)*(1-Math.exp(-dt*6));
  const mean=s.climb||0,pump=s.pump||0,stall=s.stall||0,carve=s.carve||0;/* friends have no thumb */fwd+=(clamp(.2+.6*pump-.35*mean-stall-.45*carve,-1,1)-fwd)*(1-Math.exp(-dt*6));held+=(mean-held)*(1-Math.exp(-dt*1.8));lead+=(clamp(.55*(mean-.65*held)/* a thumb that only stays there is no new turn */+s.thRate*.07,-1,1)-lead)*(1-Math.exp(-dt*13));late+=(lean-late)*(1-Math.exp(-dt*4));swing=lean-late;if(s.joy>joyWas+.2){joyT=0;joyKind=(joyKind+1)%3;}else joyT+=dt;joyWas=s.joy;};

 /** Where each knee and elbow points now (left and right knee, left and right elbow). Where one belongs may change from one picture to the next (on your belly or on your feet, a hand close to its shoulder): it swings round to
  *  there, it never flips: up to 78 cm in one picture as you stood up, 39 cm in the tunnel (Dec 29 2026). */
 const bends=[0,1,2,3].map(()=>({p:new T.Vector3(),d:new T.Vector3()})),aside=[new T.Vector3(),new T.Vector3()];const SWING=13/* rad/s */,BESIDE=.31/* m from the spine */;let swingMost=9;
 /** Leg or arm: from the joint at `from` to `to`, bending towards `pole`; parent rotation `qPar`. `knee` +1 bends back, -1 forward. `was` = its place in `bends`. */
 const limb=(top:T.Object3D,midJ:T.Object3D,from:T.Vector3,to:T.Vector3,l1:number,l2:number,qPar:T.Quaternion,knee:number,{p:was,d:old}:{p:T.Vector3;d:T.Vector3})=>{
  d.subVectors(to,from);let n=d.length();const most=(l1+l2)*.995;if(n<1e-4){d.set(0,-1,0);n=1e-4;}else d.multiplyScalar(1/n);n=clamp(n,Math.abs(l1-l2)+.08,most);
  const c=(l1*l1+n*n-l2*l2)/(2*l1*n),ang=Math.acos(clamp(c,-1,1));
  pole.addScaledVector(d,-pole.dot(d));if(pole.lengthSq()<1e-6)pole.set(d.y,-d.x,0);pole.normalize();
  if(was.lengthSq()>.01){/* carried along as the limb swings, a foot passing right under its hip turns no knee over */was.addScaledVector(old.add(d),-was.dot(d)/Math.max(.05,old.dot(d)));was.addScaledVector(d,-was.dot(d)).normalize();const turn=Math.atan2(ex.crossVectors(was,pole).dot(d),was.dot(pole));if(Math.abs(turn)>swingMost)pole.copy(was).multiplyScalar(Math.cos(swingMost)).addScaledVector(ey.crossVectors(d,was),Math.sign(turn)*Math.sin(swingMost));}was.copy(pole);old.copy(d);
  ey.copy(d).multiplyScalar(-Math.cos(ang)).addScaledVector(pole,-Math.sin(ang));// joint's +y = away from the thigh
  ez.copy(pole).multiplyScalar(Math.cos(ang)).addScaledVector(d,-Math.sin(ang)).multiplyScalar(knee);ex.crossVectors(ey,ez);m.makeBasis(ex,ey,ez);
  qj.setFromRotationMatrix(m);top.quaternion.copy(qi.copy(qPar).invert()).multiply(qj);
  const k=Math.PI-Math.acos(clamp((l1*l1+l2*l2-n*n)/(2*l1*l2),-1,1));midJ.rotation.set(knee*k,0,0);
  return qj.multiply(q1.setFromAxisAngle(X,knee*k));};// world rotation of the lower part

 let caveS=0,upS=0,see=0,held=0,/** the leading arm goes with the body when that leans up the wave, not with the board */carry=0;
 /** The sky seen from the board, set by whoever draws it before `update`: with it the eyes find the way (y -9 = not told). */
 const sky=new T.Vector3(0,-9,0);
 return{joints:J,sky,
  /** `upX`, `upZ`: where the sky is, seen from the board (roll and pitch the body gives back, rad). */
  update(s:State,dt:number,dir:number,upRoll:number,upPitch:number,reduced:boolean,own=false/** seen through the surfer's own eyes: the hands low and ahead, never an arm across the lens */,touch=0/** 0..1: the back hand is in the wall, at `at` (this body's own frame); `leaning` = metres the hips go towards it */,at?:T.Vector3,leaning=0,/** PADDLE hook (paddleActor.ts): somebody else says where hands, feet and body want to be, and how fast */fill?:(h:Hands)=>number){
   dt=Math.min(dt,.05);clock+=dt*(reduced?.5:1);springs(s,dt);let quick=11;
   if(fill)quick=fill(hands);else switch(s.phase){
    case'sit':sitting(s,reduced?0:1);quick=6;if(s.duck?.t){duckShake(s,hands,turned);if(s.pt<1.1)quick=s.pt<.35?9:26;}/* DUCK hook */break;
    case'duck':duckPose(s,DECK,clock,reduced?.4:1,hands);quick=s.duck.t<.3?17:20;break;// DUCK hook
    case'paddle':lying(clamp(s.paddling*1.3,.25,1),0);quick=9;break;
    case'lift':lying(0,1);quick=12;break;
    case'popup':popping(s,dir);quick=22;break;
    case'kickout':if(s.pt>.6){/* over the back of the wave: sit down, look for the next one */sitting(s,reduced?0:1);quick=5;break;}standing(s,dir,.6,dt);quick=12;break;
    case'ride':case'air':standing(s,dir,.6,dt);quick=s.phase==='air'?26:s.rideTime<1.2?13:18;break;
    case'fall':rolling(s,dir,dt);quick=s.pt<.4?24:13;break;
    case'back':surfacing(s);quick=s.pt<.15?60:16;break;
   }
   if(own&&s.phase!=='paddle'&&s.phase!=='lift'&&s.phase!=='back'){const front=dir>0?0:1,sit=s.phase==='sit'||s.phase==='kickout'&&s.pt>.6,sw=.03*Math.sin(clock*2.3);
    if(sit){hand(0,-.27,DECK+.16+sw,.66);hand(1,.27,DECK+.16-sw,.66);}
    else{hand(front,dir*.16+clamp(lean*.3,-.1,.1),DECK+.5+sw,.72);hand(1-front,-dir*.3,DECK+.42,-.5);}}
   const cut=s.phase==='back'&&s.pt<.04/* another place of the sea, behind the white water: nothing to come from */;if(!started||cut){h.set(t);hv.fill(0);started=true;}{/* a weight on a damped spring, with the delay of 1/quick: it starts softly, whatever is asked of it from one picture to the next */const w0=2*quick,w1=w0*1.35/* boots are back on the deck a little sooner */,e0=Math.exp(-w0*dt),e1=Math.exp(-w1*dt);for(let i=0;i<N;i++){const boot=i>=F0&&i<F1+5,w=boot?w1:w0,e=boot?e1:e0,x=h[i]-t[i],q=(hv[i]+w*x)*dt;hv[i]=(hv[i]-w*q)*e;h[i]=t[i]+(x+q)*e;}}
   swingMost=SWING*dt;if(cut)for(const v of bends)v.p.set(0,0,0);
   carry+=((s.phase==='ride'&&!own?1-s.tube:0)-carry)*(1-Math.exp(-dt*8));const up=upS=s.phase==='fall'?Math.max(0,upS-dt*4)/* thrown off the body lets go of the slope by and by: the head leapt by 70 cm */:s.phase==='ride'||s.phase==='air'?1:s.phase==='kickout'?1-ease((s.pt-.55)/.5):s.phase==='popup'?clamp((s.pt/RIDE.popup-.3)*2,0,1):0;
   const rise=s.phase==='popup'?Math.sin(Math.PI*clamp((s.pt/RIDE.popup-.3)/.6,0,1)):0,steep=ease((.97-s.normal.y)/.45),over=ease((.45-s.normal.y)/.5),room=Math.max(ease((1-s.D)/1.25),.6*steep),cave=caveS=s.phase==='air'?caveS*(1-Math.min(1,dt*9)):caveS<room?Math.min(caveS+dt*4,room):Math.max(caveS-dt*6,room);/* on a wall that hangs over you the body stands off it, not up along it */const roll=h[ROLL]+(upRoll*.62*(1-Math.max(.55*over,1*cave))+lean*(1-.5*Math.max(over,cave)))*up,pitch=h[TILT]+upPitch*.55*up;
   // Turn the upper body round the feet, never the feet themselves.
   q2.setFromAxisAngle(Z,roll).multiply(q1.setFromAxisAngle(X,upPitch*.55*up));
   pel.set(h[PX],h[PY]-DECK,h[PZ]).applyQuaternion(q2);pel.y+=DECK;
   if(up>0){const wallward=mix(.34,.13,steep);pel.x=clamp(pel.x,dir>0?-wallward:-.34,dir>0?.34:wallward);}
   if(touch>0)pel.x-=dir*leaning*touch;
   qp.setFromAxisAngle(Z,roll).multiply(q1.setFromAxisAngle(X,pitch)).multiply(q1.setFromAxisAngle(Y,h[YAW])).multiply(q1.setFromAxisAngle(X,h[LEAN]*(1-.5*cave*up)));
   /* Feet stay on the deck: where a lean would take the hips further than a leg is long, the hips give way (a foot came up by 5 cm). */
   if(up>0)for(let i=0;i<2;i++){const o=i?F1:F0;if(h[o+1]>DECK+ANKLE+.05)continue;d.set(h[o],h[o+1],h[o+2]).sub(a.set(i?.108:-.108,0,0).applyQuaternion(qp)).sub(pel);const n=d.length(),most=(THIGH+SHIN)*.985;if(n>most)pel.addScaledVector(d,up*(1-most/n));}
   J.pelvis.position.copy(pel);J.pelvis.quaternion.copy(qp);J.torso.rotation.set(0,0,0);J.torso.position.set(0,0,0);
   J.lumbar.rotation.set(h[BEND]*.5,h[TWIST]*.5,0);J.chest.rotation.set(h[BEND]*.5,h[TWIST]*.5,0);
   che.set(0,LUMBAR_HEIGHT,0).applyQuaternion(qp).add(pel);qc.copy(qp).multiply(J.lumbar.quaternion);a.set(0,CHEST_HEIGHT-LUMBAR_HEIGHT,0).applyQuaternion(qc);che.add(a);qc.multiply(J.chest.quaternion);
   {/* Eyes: where you go, not where the chest points. Half way between the way along the wave and the nose of the board, further into the turn that is meant; the head stays level while the body leans, and turns no further than a neck does. */
    see+=(((s.phase==='ride'||s.phase==='popup'&&s.pt>.45*RIDE.popup||s.phase==='air'&&s.airU>.74/* coming down: to where it goes on */)&&sky.y>-1&&!own&&!((s as State&{look?:number}).look)&&!(s.joy>.12&&!s.inTunnel)?1:0)-see)*(1-Math.exp(-dt*7));let hx=h[HX],hy=h[HY],hz=h[HZ];
    if(see>.004&&sky.y>-1){const along=Math.atan2(-s.nose.x*dir,s.nose.z*dir),k=.45-.25*s.tube;pole.set(0,0,1).addScaledVector(sky,-sky.z);if(pole.lengthSq()>1e-3){pole.normalize();ex.crossVectors(sky,pole);ey.copy(pole).multiplyScalar(Math.cos(along)).addScaledVector(ex,Math.sin(along)).multiplyScalar(1-k);}else ey.set(0,0,0);
     ey.z+=k;ey.x-=dir*.55*lead*(1-.5*s.tube);ey.addScaledVector(sky,-.13+.30*s.tube*Math.pow(Math.max(0,Math.sin(clock*1.7)),8)/* now and then a look up at the roof */);qi.copy(qc).invert();ey.applyQuaternion(qi).normalize();ez.copy(sky).applyQuaternion(qi);
     const yaw=clamp(Math.atan2(ey.x,Math.hypot(ey.y,ey.z)*(ey.z<0?-1:1)),-1.15,1.15),pit=clamp(Math.atan2(-ey.y,Math.max(.15,ey.z)),-.85,.5);ez.applyAxisAngle(X,-pit).applyAxisAngle(Y,-yaw);const level=.6*clamp(Math.atan2(-ez.x,Math.max(.3,ez.y)),-.6,.6);hx=mix(hx,pit,see);hy=mix(hy,yaw,see);hz=mix(hz,level,see);}
    const most=1,far=Math.hypot(hx,hy,hz);if(far>most){/* a neck stops softly at 75 degrees */const q=(most+.32*(1-Math.exp((most-far)/.32)))/far;hx*=q;hy*=q;hz*=q;}J.head.rotation.set(hx,hy,hz);}
   for(let i=0;i<2;i++){const o=i?F1:F0;
    a.set(i?.108:-.108,0,0).applyQuaternion(qp).add(pel);b.set(h[o],h[o+1],h[o+2]);
    pole.set(0,0,1).applyQuaternion(qp);pole.x+=(i?1:-1)*.95*Math.cos(h[YAW]);pole.z+=(i?1:-1)*-.95*Math.sin(h[YAW]);pole.y+=.25;
    // Riding, the knees open along the board and up: bent forwards they would stick in the wall of the wave.
    if(up>0){const front=i===(dir>0?1:0);/* the back knee tucks in and up, it does not hang out over the tail */pole.lerp(d.set(dir*mix(mix(front?.35:.55,.95,steep),1.5,rise),front?.6:.85,front?.95:-.35),up*.92);}
    const low=limb(J.hip[i],J.knee[i],a,b,THIGH,SHIN,qp,1,bends[i]);
    qi.copy(low).invert();q2.setFromAxisAngle(Y,h[o+3]).multiply(q1.setFromAxisAngle(X,h[o+4]));J.ankle[i].quaternion.copy(qi).multiply(q2);
    const c=i?A1:A0;a.set(i?.235:-.235,.385-CHEST_HEIGHT,0).applyQuaternion(qc).add(che);
    b.set(h[c],h[c+1]-DECK,h[c+2]);if(up>0){if(i===(dir>0?1:0))b.applyQuaternion(q1.setFromAxisAngle(X,upPitch*.55*up*carry));b.applyQuaternion(q1.setFromAxisAngle(Z,roll*.6));}b.y+=DECK;if(touch>0&&at&&i===(dir>0?0:1)){/* to the wall softly, and never further than the arm is long: far off, the hand leapt by a metre */d.subVectors(at,a);const l=d.length(),m=UPPER+FORE;if(l>m)d.multiplyScalar(m/l);b.lerp(d.add(a),ease(touch));}
    {/* a hand on its way from behind to the front goes round the shoulder, not through it: the arm folded up and the elbow leapt by 38 cm */const near=.3-d.subVectors(b,a).length();if(near>0)b.addScaledVector(d.set(i?1:-1,-.25,.25).applyQuaternion(qc),near*1.2*(i===(dir>0?0:1)?1-touch*touch:1));}
    {/* and round the trunk: from the hips to the neck no hand comes closer to its middle than the trunk is thick */d.subVectors(che,pel);const at_=clamp(ex.subVectors(b,pel).dot(d)/d.lengthSq(),0,2);ex.addScaledVector(d,-at_);const l=ex.length();ex.multiplyScalar(1/Math.max(l,.01)).addScaledVector(ey.set(i?1:-1,0,.4).applyQuaternion(qc),Math.max(0,1-l/.27)).normalize().multiplyScalar(Math.max(0,.27-l));
     /* behind the back it keeps to its own side of the backpack: an arm across it is what one sees first from behind */qi.copy(qc).invert();ey.subVectors(b,che).add(ex).applyQuaternion(qi);const miss=(BESIDE-ey.x*(i?1:-1))*ease(-ey.z/.14);if(miss>0)ex.addScaledVector(d.set(i?1:-1,0,0).applyQuaternion(qc),miss);b.add(aside[i].lerp(ex,cut?1:1-Math.exp(-dt*22))/* by and by: the side it goes round may change */);}
    pole.set((i?1:-1)*.5,-.8,-.5).applyQuaternion(qc);
    limb(J.shoulder[i],J.elbow[i],a,b,UPPER,FORE,qc,-1,bends[2+i]);J.hand[i].rotation.set(0,0,0);}
  },
  /** Where a boot's ankle is in the board's frame (tests: on the deck while riding). */
  ankle(i:number,out:T.Vector3){root.updateWorldMatrix(true,true);return root.worldToLocal(J.ankle[i].getWorldPosition(out));},
  get lean(){return lean;},
 };
}
