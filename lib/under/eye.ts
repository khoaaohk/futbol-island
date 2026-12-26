/**
 * The eye: all the camera code of the under-water world. The island's own views (isleViews.ts: Behind you, Close, Original, Eye level): the lens
 * hangs on a stiff arm straight behind the way you go, turns after you at the island's pace, and always looks through YOU: whatever moves it
 * (a rock to go round, a roof, a floor), you stay in the middle of the picture. Never in the floor, a wreck, a rock or the water line, always with
 * a free line to you: when something solid is in between it goes round or over it and comes closer meanwhile, then back to its own place.
 * The water hides what is far: Close and Original keep the island's slope and the size you have in the picture, from nearer by with Behind you's lens.
 * Views change nothing about steering: the thumb always turns YOU. A finger looks round (`orbit`); double tap = back. The horizon never tilts.
 */
import * as T from 'three';
import type {SwimState} from './swim';
import {BEHIND,CLOSE_K,EYE,FOLLOW,ORBIT,PORTRAIT_DROP,portraitK,TURN,VIEW_LABEL,VIEWS,type EyeView} from './isleViews';
export type {EyeView};
export type EyePlace={floor(x:number,z:number):number;/** Out of rocks and wrecks (writes p); soft plants do not count. */push(p:{x:number;y:number;z:number},r:number):void;/** 0..1: how far you see from a toward b. *//** The highest the lens may be here (under a cave's roof). */roof?(x:number,z:number):number;/** Joined to the island: the lens may not leave the water (only a leap takes it out). */sealed?():boolean;sight(a:T.Vector3,b:T.Vector3,r:number,/** More room at a's end: all of you must show, not a tip. */wide:number):number};
export type EyeNow={/** Steered now. */hold:boolean;/** Neither swimming freely nor driving. */changing:boolean;/** 0 swimming .. 1 in the submarine. */craft:number;/** 1 = a slim one (the sailfish): from as far off as the submarine you saw a small drop with a line down its middle; nearer and a little higher you see its back and its sail. */slim?:number;reduced:boolean;/** In the submarine: where your eyes are (world). */seat?:T.Vector3|null};
/** In the island's order, with its names. */
export const EYE_VIEWS:readonly {id:EyeView;name:string}[]=VIEWS.map(id=>({id,name:VIEW_LABEL[id]}));
/** The view after this one. */
export const nextView=(v:EyeView):EyeView=>VIEWS[(VIEWS.indexOf(v)+1)%VIEWS.length];
/** Your middle is this far over your feet, where the island measures from. */
const MID=1,TAN=(deg:number)=>Math.tan(deg*Math.PI/360);
/** A view's arm from your middle (m): back, up; how far over (+) or under (-) your middle it looks; its lens. `k` = portraitK. */
export function armOf(v:EyeView,k:number){const fov=BEHIND.fov+(BEHIND.fovPortrait-BEHIND.fov)*k;
 if(v==='behind'||v==='eye'){const back=BEHIND.back,up=BEHIND.up-MID,to=BEHIND.look-PORTRAIT_DROP.behind*k-MID;return{back,up,aim:up+(to-up)*back/(back+BEHIND.ahead),fov};}
 const s=(v==='close'?CLOSE_K:1)*TAN(FOLLOW.fov)/TAN(fov),back=Math.hypot(FOLLOW.x,FOLLOW.z)*s;return{back,up:FOLLOW.y*s,aim:-.85,fov};}
/** Ways round something: turned by, raised by. */
const ROUND:readonly (readonly [number,number])[]=[[0,0],[.5,0],[-.5,0],[0,1.5],[1,.2],[-1,.2],[.6,1.5],[-.6,1.5],[1.6,.5],[-1.6,.5]];
const soft=(x:number)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);},wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** How much of the line from you (a) to the lens (b) is free over the floor, 0..1. Without a step: it was told in fifths of the way, so where the floor rises behind you the lens was called in
 *  by 1.3 m from one picture to the next (kicks of 8 to 11 cm on the way down, Dec 24 2026); and what only grazes the line calls it in only a little. */
export function overFloor(a:T.Vector3,b:T.Vector3,r:number,floor:(x:number,z:number)=>number){let m=1,was=1;for(let k=1;k<=5;k++){const t=k/5,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,c=a.y+(b.y-a.y)*t-floor(x,z)-r;if(c<0)m=Math.min(m,grazed(t-.2+(was>0?.2*was/(was-c):0),-c));was=c;}return m;}
/** Something reaches `deep` m into the line and shuts it at `at` (0..1): a touch counts little, from .4 m on it counts whole. */
export const grazed=(at:number,deep:number)=>1-(1-at)*Math.min(1,deep/.4);
/** Goes to a place with a soft start and a soft end (critically damped; k = how fast). A plain easing starts at full speed: a kick. */
const glide=(s:{x:number;v:number},to:number,k:number,dt:number)=>{const e=Math.exp(-k*dt),d=s.x-to,t=(s.v+k*d)*dt;s.v=(s.v-k*t)*e;return s.x=to+(d+t)*e;};
export function createEye(camera:T.PerspectiveCamera,S:SwimState,place:EyePlace){
 const eye=new T.Vector3(),arm=new T.Vector3(),want=new T.Vector3(),look=new T.Vector3(),me=new T.Vector3(),tryAt=new T.Vector3(),head=new T.Vector3(),hop=new T.Vector3(),was=new T.Vector3(),aside=new T.Vector3(),roof=-.42,/** The last .3 m to the ceiling and to the bed are glided out: no dead stop there. */GLIDE=.3,REST=.34,ceil=(y:number)=>y>roof-GLIDE?roof-GLIDE*Math.exp((roof-GLIDE-y)/GLIDE):y,E=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-dt*k));
 /** A change of your speed the lens goes along with (m/s, in a second; the tightest turn at full speed is 24, so you stay in the middle in it); what is more (a rock stops you dead) it takes up itself and runs out softly. And how fast the arm comes after its place: that much later it is there, so the place is worked out for then. */const JOLT=27,ARM=9;
 const old=new T.Vector3(),pace=new T.Vector3(),flow=new T.Vector3(),lead=new T.Vector3(),kept=new T.Vector3(),slip=new T.Vector3(),jolt=new T.Vector3();let X=S.x,Y=S.y,Z=S.z;
 const near_={x:1,v:0},/** Let go of the ceiling softly, too (it set off at full speed: 5.5 cm coming up). */wide_={x:0,v:0},leap_={x:0,v:0},turn_={x:0,v:0},rise_={x:0,v:0};let ready=false,pull=1,turn=0,rise=0,pick=0,next=1,since=9,view:EyeView='behind',back=0,high=0,aim=0,h=S.yaw,pt=0,/** Your own tilt as the lens takes it: a dive tips you over in one picture, the arm set off with a jolt (8 cm). */tilt=0,within=0,ox=0,oy=0,home=false,wasFov=0,dip=0,yaw0=S.yaw,seated=false,bulk=0,/** Put somewhere else at once: no speed. */fresh=false,/** Less motion: a leap does not lift the eye. */less=false,/** 0 = kept under the line .. 1 = as free as it was: on the way out onto the island (`wide`) and while you fly (`leapt`). */out=0,wide=0,leapt=0,/** How "Behind you" stands now: a leap is seen from there in every view. */back_=0,high_=0;const free=ROUND.map(()=>1);
 /** Where the eye would like to be: `yaw` = the way it looks, `tip` = how far it is let down (rad), `up` = raised by (m). */
 const at=(o:T.Vector3,yaw:number,tip:number,up:number)=>{const r=Math.hypot(back,high),e=Math.max(-1.1,Math.min(1.35,Math.atan2(high,back)-tip)),c=Math.cos(e)*r,base=(less?Math.min(0,Y):Y)+up;o.set(X-Math.sin(yaw)*c,base+Math.sin(e)*r,Z-Math.cos(yaw)*c);
  // little water overhead: nearer, so that it still looks down at you and not along the ceiling
  const room=roof-Y,lack=o.y-Y-room,near=soft(lack/.8)*(1-soft(2*wide));if(near>0&&c>BEHIND.back){/* as much nearer as water is lacking: all of it at the first centimetre threw the lens .86 m, wherever a boost took you up or down past 2.9 m */const f=c+(Math.max(BEHIND.back+(c-BEHIND.back)*.12,Math.min(c,Math.max(0,room)/.42))-c)*near;o.x=X-Math.sin(yaw)*f;o.z=Z-Math.cos(yaw)*f;}
  /* a leap is seen from as low as "Behind you" stands, in every view: "Original" stands 12 to 18 m up, the lens climbed there in .3 s and fell back through the line with 1,400 m/s2 */if(leapt>0)o.y=Math.min(o.y,base+Math.sin(Math.max(-1.1,Math.min(1.35,Math.atan2(high_,back_)-tip)))*Math.hypot(back_,high_));};
 const bound=(o:T.Vector3,k:number,over:number)=>{o.y=(1-k)*Math.max(o.y,over)+k*Math.min(o.y,roof);if(k>.9&&place.roof)o.y=Math.min(o.y,Math.max(Y+.25,Math.min(place.roof(o.x,o.z),place.roof((o.x+X)/2,(o.z+Z)/2))));const f=Math.max(place.floor(o.x,o.z)+.75,place.floor((o.x+X)/2,(o.z+Z)/2)+.55);/* over a rising bank it may stand out of the water at first; how far, sinks with the dive (it was cut from 9 m to the ceiling in one picture: 21 cm on a steep shore) */if(o.y<f+1.2){const top=k<.5?1.48+(1-2*k)*8:roof+1.9*(1-soft(2*k-1)),d=(top-f)/.2,g=d>9?f:top-.2*Math.log(1+Math.exp(d));/* and it does not land on that height, it comes to rest on it */if(o.y<g+1.2)o.y=g+REST*Math.log(1+Math.exp((o.y-g)/REST));}if(k>.5){/* on the way through the surface it comes on little by little: at once, it threw the lens down */const top=Math.max(roof,o.y);aside.copy(o);place.push(aside,.55);o.lerp(aside,k*2-1);if(o.y>top)o.y=top;}};
 return{/** At once, without a way there. */cut(){ready=false;out=0;pull=near_.x=1;turn=rise=turn_.x=rise_.x=near_.v=turn_.v=rise_.v=0;pick=0;h=yaw0=S.yaw;ox=oy=0;home=false;},
  get view(){return view;},set view(v:EyeView){view=v;},/** 0 outside .. 1 you look out of your own eyes. */get within(){return within;},/** The way it looks (yaw). */get heading(){return h+turn;},/** Where the look-round finger points: turned (as yaw), tilted (up is plus). */get turned(){return ox;},get tilted(){return within>.5?-oy:oy;},
  /** A finger looks round: by how much (rad). It stays there, as on the island, until you go on or call it back (`reset`). */
  orbit(a:number,b:number){const n=Math.max(-ORBIT.max,Math.min(ORBIT.max,ox+a));h+=n-ox;ox=n;oy=Math.max(-.7,Math.min(.9,oy+b));home=false;},
  /** Double tap: back behind you. true = it was turned away. */
  reset(){const was=Math.abs(ox)>.08||Math.abs(oy)>.05;home=was;return was;},
  frame(dt:number,N:EyeNow){less=N.reduced;const w=N.craft,g=S.wing,k1=ready,far=Math.abs(S.x-old.x)+Math.abs(S.y-old.y)+Math.abs(S.z-old.z)>3;
   if(!k1||far){kept.set(0,0,0);slip.set(0,0,0);flow.set(0,0,0);pace.set(0,0,0);old.set(S.x,S.y,S.z);fresh=true;}else if(dt>.004){jolt.copy(pace);pace.set(S.x-old.x,S.y-old.y,S.z-old.z).divideScalar(dt);old.set(S.x,S.y,S.z);if(fresh)fresh=false;else{jolt.sub(pace);const l=jolt.length(),m=JOLT*dt;if(l>m)kept.addScaledVector(jolt,1-m/l);}
    slip.addScaledVector(kept,dt).multiplyScalar(Math.exp(-dt*4)).clampLength(0,.7);kept.multiplyScalar(Math.exp(-dt*8));flow.lerp(pace,1-Math.exp(-dt*5));}
   lead.copy(flow).divideScalar(ARM).clampLength(0,.9);X=S.x;Y=S.y;Z=S.z;
   const shut=!!place.sealed?.(),kp=portraitK(camera.aspect),V=armOf(view,kp);
   /* in shallow water the dome stands out of the sea: you see it from outside, under the line */const dry=shut&&!!N.seat&&w>.02&&N.seat.y>(within>.5?-.42:-.52);/* in a leap it goes out after you and comes back in with you, both from rest to rest; the way down begins a moment before you touch the water (at the touch itself it had to fall 4.7 m in .2 s, off at a stroke) */const fly=shut&&S.air&&!(S.vy<0&&S.y<-S.vy*.16);if(k1){wide=glide(wide_,shut?0:1,shut?9:7,dt);leapt=glide(leap_,fly?1:0,fly?22:9,dt);}else{wide=wide_.x=shut?0:1;leapt=leap_.x=wide_.v=leap_.v=0;}if(shut&&wide<.004&&wide_.v>-.05)wide=wide_.x=wide_.v=0;if(!fly&&leapt<.004&&leap_.v>-.05)leapt=leap_.x=leap_.v=0;out=wide+leapt-wide*leapt;/* while something unfolds or folds you see it from outside */const to_=view==='eye'&&!N.changing&&!dry?1:0,step=dt/(N.reduced?.12:.42);within=k1?to_>within?Math.min(to_,within+step):Math.max(to_,within-step):to_;
   {/* you turn to where the finger looks: the eye keeps its place meanwhile */const d=wrap(S.yaw-yaw0);yaw0=S.yaw;if(N.hold&&ox*d>0)ox-=Math.sign(ox)*Math.min(Math.abs(ox),Math.abs(d));if(home||N.hold&&Math.abs(ox)<.3){ox=E(ox,0,ORBIT.back,dt);if(Math.abs(ox)<.002)ox=0;}if(home){oy=E(oy,0,ORBIT.back,dt);if(Math.abs(oy)<.002)oy=0;if(!ox&&!oy)home=false;}else if(N.hold)oy=E(oy,0,.35,dt);}
   {const d=wrap(S.yaw+ox-h),m=TURN.max*dt;h=k1?wrap(h+Math.max(-m,Math.min(m,d*(1-Math.exp(-TURN.rate*dt))))):S.yaw+ox;}
   // a big thing unfolds round you or folds away: room for it first, whatever the view; the room goes slowly
   bulk=N.changing?(k1?E(bulk,1,14,dt):1):E(bulk,0,1.6,dt);
   const rush=N.reduced?0:S.boost,B=Math.max(w,bulk),/* a larger thing under you: the length it adds, no more */slim=(N.slim??0)*B,more=(V.back+1.9*B-1.4*slim+1.5*g)/V.back*(1+(.16-.07*slim)*rush);back=k1?E(back,V.back*more,7,dt):V.back*more;high=k1?E(high,V.up*more+.25*B+.6*slim,7,dt):V.up*more+.25*B+.6*slim;{const m=(BEHIND.back+1.9*B-1.4*slim+1.5*g)/BEHIND.back*(1+(.16-.07*slim)*rush),u=(BEHIND.up-MID)*m+.25*B+.6*slim;back_=k1?E(back_,BEHIND.back*m,7,dt):BEHIND.back*m;high_=k1?E(high_,u,7,dt):u;}aim=k1?E(aim,V.aim,7,dt):V.aim;
   const own=S.pitch-(within>.5?-oy:oy)*Math.min(1,S.effort);tilt=k1&&!far?E(tilt,own,10,dt):own;pt=tilt*.45+oy;
   // at the surface the eye floats over the water; under it, under the ceiling: in between it goes straight through
   /* over a way of 1.8 m where there is that much water (all of it in one metre dropped the lens through the surface with a kick) */const deep=Math.max(0,Math.min(1,(-S.y-.25-.45*w)/Math.max(1,Math.min(1.8,-place.floor(S.x,S.z)-1.1)))),k0=deep*deep*(3-2*deep),k=1-(1-k0)*out,over=.72+.75*w;
   me.set(S.x,S.y+.35+.25*w,S.z);const see=(i:number)=>{at(tryAt,h+ROUND[i][0],pt,ROUND[i][1]);bound(tryAt,k,over);free[i]=place.sight(me,tryAt,.22,.12+.45*w);};
   // the way it takes now and two others a picture: it changes only when its own is shut, or the straight one is free again for a while
   if(k1){see(0);if(pick)see(pick);if(free[0]<1||pick)for(let n=0;n<2;n++){next=next%(ROUND.length-1)+1;if(next!==pick)see(next);}
    since=free[0]>=1?since+dt:0;if(pick&&since>.35)pick=0;else if(free[pick]<1){let best=pick,m=free[pick]*3-.6;for(let i=0;i<ROUND.length;i++){const c=free[i]*3-Math.abs(ROUND[i][0]-turn)*.45-Math.abs(ROUND[i][1]-rise)*.18-Math.abs(ROUND[i][0])*.1;if(c>m){m=c;best=i;}}pick=best;}
    turn=glide(turn_,ROUND[pick][0],4.4,dt);rise=glide(rise_,ROUND[pick][1],4.4,dt);}
   X+=lead.x;Y+=lead.y;Z+=lead.z;at(want,h+turn,pt,rise);bound(want,k,over);want.sub(lead);X=S.x;Y=S.y;Z=S.z;
   // still something in between: it comes closer, quickly in, slowly out
   /* in the end it hangs under the ceiling: is there room for that line? (beside a steep shore it stood over the bank and was pulled under water at the last moment) */tryAt.copy(want);if(tryAt.y>roof)tryAt.y+=(roof-tryAt.y)*k;const open=place.sight(me,tryAt,.2,.10+.40*w),near=open>=1?1:Math.max(Math.min(1,(2.2+1.2*w)/Math.max(1,me.distanceTo(want))),open-.03);
   if(k1)pull=glide(near_,near,near<pull?(/* from over the water nothing is cut through: no rush */eye.y>roof?4:7):2.2,dt);else{pull=near_.x=near;near_.v=0;}want.lerpVectors(me,want,pull);
   // stiff on you: only its own way round is eased, never the way you go
   tryAt.set(want.x-S.x,want.y-S.y,want.z-S.z);if(k1){tryAt.sub(arm).multiplyScalar(1-Math.exp(-dt*ARM)).clampLength(0,16*dt);arm.add(tryAt);}else arm.copy(tryAt);eye.set(S.x+arm.x+slip.x,S.y+arm.y+slip.y,S.z+arm.z+slip.z);
   /* led under the ceiling (all at once it was a kick of 10 cm at the moment you are under); it never comes over it, see below */dip=k*k*k;if(dip>.001)eye.y+=(ceil(eye.y)-eye.y)*dip;
   // and on its way it never cuts through a rock or a hull
   if(eye.y<=roof){for(let i=0;i<2;i++)place.push(eye,.2);eye.y=Math.min(roof,eye.y);}ready=true;
   const bed=place.floor(eye.x,eye.z)+.45;if(eye.y<bed+GLIDE)eye.y=bed+GLIDE*Math.exp((eye.y-bed-GLIDE)/GLIDE);if(shut&&eye.y>roof)eye.y=roof+(eye.y-roof)*soft(out);camera.position.copy(eye);look.set(S.x+slip.x,S.y+slip.y+aim*pull,S.z+slip.z);
   if(within<=0){hop.set(0,0,0);seated=!!N.seat&&w>.02;}if(within>0){const u=soft(within),a=S.yaw+ox,p=Math.max(-1.3,Math.min(1.3,own-oy-EYE.down/EYE.ahead)),c=Math.cos(S.pitch);
    if(N.seat&&w>.02)head.copy(N.seat);else{head.set(S.x+Math.sin(S.yaw)*c*.52,S.y+.2+Math.sin(S.pitch)*.52,S.z+Math.cos(S.yaw)*c*.52);place.push(head,.16);const f=place.floor(head.x,head.z)+.3;if(head.y<f)head.y=f;/* never along the water line: quickly through it */if(head.y>-.16)head.y=-.16+(head.y+.16)*1.8;}
    // from your own head to the seat (and back) in one soft move
    const sits=!!N.seat&&w>.02;if(sits!==seated&&hop.lengthSq()<9)hop.add(was).sub(head).clampLength(0,3);seated=sits;hop.multiplyScalar(Math.exp(-dt*7));was.copy(head);head.add(hop);
    camera.position.lerp(head,u);if(!N.reduced)camera.position.y+=(.45+(sits?.55:0))*Math.sin(Math.PI*u)*(camera.position.y<-1.6?1:0);/* over the backpack behind the seat, not through it */tryAt.set(head.x+Math.sin(a)*Math.cos(p)*6,head.y+Math.sin(p)*6,head.z+Math.cos(a)*Math.cos(p)*6);tryAt.lerpVectors(look,tryAt,u);camera.lookAt(tryAt);}
   else camera.lookAt(look);/* out of your own eyes, too, you come up through the line (it stood .4 m under it and in the next picture 1 m over it) */if(shut&&within>0&&camera.position.y>roof)camera.position.y=roof+(camera.position.y-roof)*soft(out);
   const fov=V.fov+(EYE.fov+(EYE.fovPortrait-EYE.fov)*kp-V.fov)*soft(within)+5.5*rush+(N.reduced?0:3.5*(S.surge||0));if(Math.abs(fov-wasFov)>.03){wasFov=fov;camera.fov=fov;camera.updateProjectionMatrix();}}};}
export type Eye=ReturnType<typeof createEye>;
