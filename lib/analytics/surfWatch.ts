/**
 * What the surf deck tells the visit counter (Dec 26 2026; ids: surfCountIds.ts, shown in /admin by app/admin/SeaSection.tsx). It looks at the ride once a
 * second and compares the ride's own counts with the last look (lib/surf/rideSim.ts S), so nothing is called from the ride's 120 steps a second and
 * no file of the ride knows about it. islandPlace.ts makes it when somebody first stands on the deck, and says when a visit starts and ends.
 *
 * While you surf the island sleeps and asks nobody where you are: here the visit counter gets its sample instead (tracker.ts islandFrame), or a
 * thumb that rests on the stick for a minute would be taken for nobody there.
 */
import {count,islandFrame} from './tracker';
import {placeAt} from './islandPlaces';
import {SURF_POINTS,SURF_TEACHERS} from './surfCountIds';
import {seaDay} from './seaDays';
import {onPhone,seaTime,type SeaTime} from './seaTime';
/** What it reads of lib/surf/islandRoom.ts. */
export interface SurfSeen{readonly state:{phase:string};ride:{input:{hold:boolean;touch?:boolean};state:{phase:string;stands:number;missed:number;level:number;turns:number;cuts:number;slides:number;result:{no:number;points:number;cause:string;tube:number;airs:number;giant:boolean}}}}
/** Beside the deck, in the water the ride starts from. */
const SEA={x:66,z:-444};
const say=(id:string)=>count('wv:'+id);
export function surfLog(){
 let room:SurfSeen|null=null,time:SeaTime|null=null,timer:ReturnType<typeof setInterval>|undefined,phone=false,seen=new Set<string>(),step=0,playing=0,paddled=false;
 let was={stands:0,missed:0,no:0,level:0,turns:0,cuts:0,slides:0},fell=false;
 /** Once a visit. */
 const once=(id:string)=>{if(!seen.has(id)){seen.add(id);say(id);}};
 const look=()=>{const r=room;if(!r)return;const S=r.ride.state,R=S.result,I=r.ride.input;
  /* a hand on the stick is somebody playing: a metre and a bit from side to side is what the counter takes for moving */if(I.hold||I.touch)step=1.2-step;
  islandFrame(SEA.x+step,SEA.z,'surf',placeAt);time?.settle();
  if(r.state.phase==='play'){once('play');/* the first look still sees the strokes of the way out */if(playing++&&(S.phase==='paddle'||S.phase==='lift'))paddled=true;}
  if(paddled||S.stands)once('try');
  if(S.missed>was.missed&&paddled)say('miss');/* it goes back to 0 with the next ride */if(S.missed!==was.missed){was.missed=S.missed;paddled=false;}
  if(R.no>was.no){/* a ride is over (before the next one is looked at) */was.no=R.no;say('ride');say('end_'+(R.cause||'ok'));say('w_'+Math.min(3,Math.max(0,was.level)));say((SURF_POINTS.find(p=>R.points<p[2])??SURF_POINTS[SURF_POINTS.length-1])[0]);
   if(S.turns>was.turns)say('m_turn');if(S.cuts>was.cuts)say('m_cut');if(S.slides>was.slides)say('m_slide');if(R.airs>0)say('m_air');if(R.tube>.5)say('m_tunnel');if(R.giant)say('m_giant');was.turns=S.turns;was.cuts=S.cuts;was.slides=S.slides;
   if(R.no===1&&R.cause){fell=true;say('fall1');}}
  if(S.stands>was.stands){count('wv:up',S.stands-was.stands);if(phone)count('wv:phone_up',S.stands-was.stands);once('up1');if(S.stands>1){once('up2');if(fell)once('fall1_up');}was.stands=S.stands;paddled=false;}
  /* the next bigger wave comes when a ride is over: the last look before that knew its size */was.level=S.level;};
 const stop=(done=true)=>{if(!room)return;look();clearInterval(timer);time?.stop();time=null;room=null;if(done)say('left');};
 say('deck');
 return{
  start(r:SurfSeen){if(room)return;room=r;seen=new Set();fell=paddled=false;playing=0;was={stands:0,missed:0,no:0,level:r.ride.state.level,turns:0,cuts:0,slides:0};phone=onPhone();once('open');if(phone)say('phone');const d=seaDay('surf');if(d)say('d'+d);
   time=seaTime('wv:',()=>{const p=room?.ride.state.phase;return p==='ride'||p==='popup'||p==='air'?['t','r']:['t'];},look);timer=setInterval(look,1000);},
  /** Back on the deck (`done`), or the island goes away. */stop};
}
export type SurfLog=ReturnType<typeof surfLog>;
/** The teachers on the deck: `n` = which of them (1 ..), `end` = heard to the end. One call when a talk starts, one when it is over. */
export function surfTalk(n:number,end=false){if(end)say('talk_end');else{say('talk');if(n>=1&&n<=SURF_TEACHERS)say('talk_'+n);}}
/** The balance drill: tried, done. */
export function surfDrill(done=false){say(done?'drill_ok':'drill');}
