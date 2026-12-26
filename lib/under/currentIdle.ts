/**
 * What you do while the Current carries you and you let go of everything (owner, Dec 26 2026: "if idle in the current, have animation where the player turns around and waves and does other actions
 * or even do like a spin"). Pure numbers, no three.js, nothing thrown away: which small act comes when, and how the body stands in it from picture to picture. The diver (diver.ts), the
 * submarine and the ball only put it on; where you are and how fast you go is never touched. Four calm seconds, then an act, a few calm seconds, another one, never the same twice running.
 * Any steering, any button: a quarter of a second and you swim again.
 */
export type IdleAct='wave'|'back'|'spin'|'ball'|'point'|'dip';
/** The sailfish's pilot lies back under low glass, legs in the nose, and cannot turn round on the seat. */
export type IdleWay='swim'|'sub'|'manta'|'sailfish';
/** `k` = how much of it is on you (0..1); the shoulder's or hip's turn (rad, x y z); `b` = elbow or knee; `a` = ankle. */
export type Limb={k:number;x:number;y:number;z:number;b:number;a:number};
export type IdlePose={act:IdleAct|'';/** Seconds into it. */t:number;/** Turned round (as yaw), rolled round your long axis, tipped (+ = head down), how upright you are (0 = flat in the water). */turn:number;roll:number;nod:number;up:number;/** In the order of the rig: 0 = its left, 1 = its right. */arms:[Limb,Limb];legs:[Limb,Limb];head:Limb;
 /** The ball: 0 = at your feet .. 1 = on you; where on you: 0 = in one hand .. .5 = on your chest .. 1 = in the other. */ball:number;at:number;/** 0..1: an arm points at the turtle; you look at it. */point:number;look:number;/** The turtle comes beside you. */near:boolean;/** The sailfish greets with its whole self (its pilot's arm is a speck on a phone): it turns its flank to the lens (as yaw), and the sail goes up (0..1). */flank:number;sail:number;/** A happy face. */glad:boolean;/** You were called back: you swim again. */leaving:boolean};
export const IDLE={/** So long you have to be still first (s); between two acts at least, and at most so much more. */after:4,calm:3.2,more:3.4,/** Back to swimming in (s). */back:.25,/** How long each act is (s). */long:{wave:5.6,back:7.8,spin:3.6,ball:7.2,point:6.0,dip:3.2}} as const;
/** What each way of travelling can do; the first one comes first. */
export const ACTS:Record<IdleWay,readonly IdleAct[]>={swim:['wave','back','spin','ball','point'],sub:['wave','dip'],manta:['dip','wave'],sailfish:['dip','wave']};
const TAU=Math.PI*2,one=(a:number,b:number,v:number)=>Math.max(0,Math.min(1,(v-a)/(b-a))),/** From rest to rest, soft at both ends. */S=(a:number,b:number,v:number)=>{const t=one(a,b,v);return t*t*t*(t*(t*6-15)+10);},/** There at b, gone again from c to d. */E=(a:number,b:number,c:number,d:number,v:number)=>S(a,b,v)*(1-S(c,d,v)),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** How you lie on your back: rolled a little towards the lens, across the stream, feet low. */
export const BACK={roll:-.6,turn:1.15,nod:-.28};
const limb=():Limb=>({k:0,x:0,y:0,z:0,b:0,a:0}),put=(l:Limb,k:number,x:number,y:number,z:number,b:number,a=0)=>{l.k=k;l.x=x;l.y=y;l.z=z;l.b=b;l.a=a;};
export function createIdle(calm=false,seed=1){
 const P:IdlePose={act:'',t:0,turn:0,roll:0,nod:0,up:0,arms:[limb(),limb()],legs:[limb(),limb()],head:limb(),ball:0,at:0,point:0,look:0,near:false,flank:0,sail:0,glad:false,leaving:false},all=[...P.arms,...P.legs,P.head],last:Record<IdleAct,number>={wave:-9,back:-9,spin:-9,ball:-9,point:-9,dip:-9};
 /* what runs on from picture to picture, in one place: nothing is made anew for it. gone = s since something called you back (-1 = nothing did); R, T = the whole turns you go back to */
 const m={quiet:0,pause:0,len:0,gone:-1,aim:0,R:0,T:0};let n=0,side=1,way:IdleWay='swim',before:IdleAct|''='';
 const dice=(k:number)=>{const v=Math.sin((n+seed)*12.9898+k*78.233)*43758.5453;return v-Math.floor(v);};
 const rest=()=>{P.act='';P.t=P.turn=P.roll=P.nod=P.up=P.ball=P.at=P.point=P.look=P.flank=P.sail=0;P.near=P.glad=P.leaving=false;for(const l of all)l.k=0;m.gone=-1;};
 /** You come upright and round to the lens (by b), and on round and flat again (from c to d); where the lens is at your side: there and back. */
 const round=(t:number,b:number,c:number,d:number)=>{P.turn=m.aim*S(0,b,t)+((Math.abs(m.aim)>2.2?Math.sign(m.aim)*TAU:0)-m.aim)*S(c,d,t);P.up=E(0,b-.1,c+.1,d,t);};
 /** Waving: one arm up and out, the hand swinging. Flat in the water (`flat`) up is where your back is: the arm goes out to the side first (from the handle, or from along your body), then up. */
 const waves=(t:number,k:number,flat:boolean)=>{const w=Math.sin(t*(calm?6:10)),q=calm?.45:1;if(flat){const from=way==='manta'?-1.95:.15,u=E(.8,1.5,3.2,3.9,t);put(P.arms[1],k,from+(1.55-from)*E(.45,1.05,3.6,4.2,t)+.55*u,0,1.5-1.12*u+.42*w*q*u,-.30-.20*w*q*u);}else if(way==='sailfish'){/* low glass, close round your head: the hand waves before your brow (at the side there is no room for it), the one away from the lens, as you are half turned to it */const i=side>0?0:1,e=i?1:-1,v=w*q;put(P.arms[i],k,-1.41+.045*v,e*(-.11+.08*v),e*(-.06+.13*v),-1.23-.12*v);}else if(way==='sub')/* there is glass round you: the elbow stays bent */put(P.arms[1],k,-2.30,0,.58+.20*w*q,-1.28-.34*Math.sin(t*10+.7)*q);else put(P.arms[1],k,-2.62,0,.80+.36*w*q,-.62-.28*Math.sin(t*10+.7)*q);};
 const draw=()=>{const t=P.t,act=P.act;for(const l of all)l.k=0;P.turn=P.roll=P.nod=P.up=P.ball=P.at=P.point=P.look=P.flank=P.sail=0;P.near=false;P.glad=act!=='dip';
  if(act==='wave'){const flat=way==='manta'||calm&&way!=='sub'&&way!=='sailfish',k=flat?E(.1,.75,3.9,4.6,t):E(.8,1.5,4.0,4.8,t);waves(t,k,flat);if(flat)put(P.head,E(.2,1.1,3.6,4.6,t),-.35,-.55,0,0);else if(way==='sailfish'){/* it leans over so that the lens looks in to you, and you look over your shoulder at it */const g=E(.2,1.2,4.1,5.2,t);P.roll=-side*g*(.18+.24*Math.abs(Math.sin(m.aim)));/* its side to the lens, unless the lens is there already; the sail up, down, up */P.flank=calm?0:side*.85*Math.abs(Math.cos(m.aim))*E(.2,1.5,3.9,5.4,t);P.sail=calm?0:E(.7,1.4,1.9,2.5,t)+E(2.4,3.0,3.7,4.5,t);put(P.head,g,-.10,side>0?Math.max(-.1,Math.min(.45,m.aim)):Math.max(-.45,Math.min(.1,m.aim)),0,0);}else{round(t,1.5,4.1,5.6);put(P.arms[0],k*.8,-.35,0,-.75,-.7);put(P.head,k,-.10,0,.13*Math.sin(t*2.6),0);}if(way==='sub')P.up=0;if(flat&&t>4.5)P.glad=false;}
  else if(act==='back'){const k=E(.5,1.6,5.7,7.5,t);P.roll=side*((Math.PI+BACK.roll)*S(0,1.5,t)+(Math.PI-BACK.roll)*S(6.2,7.8,t)+.06*Math.sin(t*1.5)*E(1.4,2.4,5.2,6.2,t));P.turn=side*BACK.turn*E(.1,1.8,6.0,7.7,t);P.nod=BACK.nod*E(.4,1.8,6.0,7.4,t);
   for(let i=0;i<2;i++){const e=i?1:-1;/* both hands behind the head, elbows out */put(P.arms[i],k,-2.55,-e*1.18,e*1.20,-1.47);}put(P.legs[0],k,-.16+.03*Math.sin(t*1.5),0,.07,.30,.55);put(P.legs[1],k,-.30+.03*Math.sin(t*1.5),0,-.15,.62,.55+.18*Math.sin(t*3.1));put(P.head,k,.30,.22*Math.sin(t*.9),0,0);}
  else if(act==='spin'){const k=E(0,.8,2.8,3.6,t);P.roll=side*TAU*S(0,3.6,t);for(let i=0;i<2;i++){const e=i?1:-1;/* arms wide, so that you see it turn */put(P.arms[i],k,-.35,0,e*1.40,-.12);put(P.legs[i],k,.05,0,e*.10,.04,1.25);}}
  else if(act==='ball'){const lean=.26*(S(1.5,2.2,t)-2*S(3.3,4.0,t)+S(5.0,5.7,t))*side,k=E(.6,1.6,5.5,6.6,t);round(t,1.5,5.7,7.2);P.at=side>0?S(1.8,3.3,t)-S(3.7,5.2,t):1-S(1.8,3.3,t)+S(3.7,5.2,t);P.ball=E(.6,1.7,5.3,6.3,t);
   for(let i=0;i<2;i++){const e=i?1:-1;put(P.arms[i],k,-.12,0,e*(1.46-e*lean*.9),-.10);}put(P.head,E(1.0,1.7,5.3,6.1,t),.12,(P.at-.5)*-.9,-lean*.55,0);}
  else if(act==='point'){round(t,1.5,4.5,6.0);P.point=E(1.2,2.0,4.2,5.0,t);/* at it, at you ("did you see?"), at it again */P.look=P.point*(1-E(2.3,3.0,3.4,4.1,t));P.near=t<4.6;put(P.head,E(.9,1.6,4.2,4.9,t),-.06,0,0,0);}
  else if(act==='dip')P.roll=side*(way==='sub'?.19:.51)*Math.sin(TAU*t/3.2)*E(0,.7,2.5,3.2,t);};
 return{pose:P,/** What it does now ('' = you just drift). */get act(){return P.act;},
  /** Once a picture. `on` = the stream has you and you can be seen; `busy` = you steer or press something; `ball` = your ball is with you; `mate` = a turtle rides ahead; `lens` = where the lens is, seen from the way you look (rad); `room` = seconds left in this stream. */
  step(dt:number,on:boolean,busy:boolean,by:IdleWay,ball:boolean,mate:boolean,lens:number,room:number){
   m.quiet=on&&!busy&&by===way?m.quiet+dt:0;way=by;m.pause-=dt;
   if(P.act){P.t+=dt;m.aim+=wrap(lens-m.aim)*(1-Math.exp(-dt*4));if(m.gone<0&&(!m.quiet||room<.6)){m.gone=0;P.leaving=true;/* round or back, whichever is nearer */draw();m.R=Math.round(P.roll/TAU)*TAU;m.T=Math.round(P.turn/TAU)*TAU;}
    if(m.gone>=0)m.gone+=dt;if(m.gone>=IDLE.back||P.t>=m.len){before=P.act;last[P.act]=n;rest();m.pause=IDLE.calm+IDLE.more*dice(1);return P;}
    draw();if(m.gone>=0){const q=1-S(0,IDLE.back,m.gone);P.roll=m.R+(P.roll-m.R)*q;P.turn=m.T+(P.turn-m.T)*q;P.nod*=q;P.up*=q;P.ball*=q;P.point*=q;P.look*=q;P.flank*=q;P.sail*=q;for(const l of all)l.k*=q;P.near=false;}return P;}
   if(m.quiet<IDLE.after||m.pause>0)return P;
   n++;let best:IdleAct|''='',top=-1e9;const list=ACTS[way];for(let i=0;i<list.length;i++){const a=list[i];if(calm&&a!=='wave'||!calm&&a===before&&list.length>1||a==='ball'&&!ball||a==='point'&&!mate||IDLE.long[a]>room-.8)continue;/* what was longest ago comes first, with a little luck; the very first one is the list's own first */const w=Math.min(9,n-last[a])+2.4*dice(3+i)+(n===1&&!i?99:0);if(w>top){top=w;best=a;}}
   if(!best){n--;return P;}begin(best,lens,dice(2)<.5?-1:1,0);return P;},
  /** At once (pictures and tests): this act, so far into it. */play(a:IdleAct,at=0,by:IdleWay='swim',lens=Math.PI,s=1){way=by;m.quiet=99;begin(a,lens,s,at);return P;},
  /** Nothing of it is left. */cut(){rest();m.quiet=m.pause=0;before='';}};
 function begin(a:IdleAct,lens:number,s:number,at:number){P.act=a;P.t=at;P.leaving=false;m.len=IDLE.long[a];m.gone=-1;side=s;/* straight behind you either way round is as near */m.aim=Math.abs(lens)>2.6?s*Math.abs(lens):lens;/* in the sailfish: the side the lens is on */if(way==='sailfish')side=m.aim<0?-1:1;draw();}}
export type CurrentIdle=ReturnType<typeof createIdle>;
