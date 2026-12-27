import {lagOn} from './lagSwitches';
/**
 * THE CONDUCTOR (calm-start, Dec 26 2026; `&lag_calm=0` = every job at its own pace, as before). Measured on 72a6b9bf5: in the first five seconds after control the stadium's slices, two rooms, the shore's
 * pictures, the crest columns, the free passes and the warm-ups all ran on their own timers, several inside one picture (50 to 270 ms frames on a phone that draws the island in 12). Now every background
 * job asks here for each small piece of its work: `const ms=await conductor.turn('stadium',{rank:3,now})` comes back when it may work, with how long it may take (-1 = the island is gone: stop).
 *  - before control: the card's waiting pictures (`card`, the main thread is idle there), or small pieces on a title that has nothing left to prepare (`title`): never a wait for the player.
 *  - HOLD_MS after control: only what is needed now (`now` answers the milliseconds it needs: a door the player walks up to, the sea in view, the stadium on the flight's way).
 *  - then ONE turn per drawn picture, in the task after it, lowest rank first, one job to its end before the next of its rank; only after CALM_PICTURES pictures on time; TURN_MS while the view moves,
 *    STILL_MS when it stands. After STARVE_MS without a calm moment a small turn comes in any picture, then sooner and sooner (down to STARVE_MIN_MS): everything is made in the end, also on a phone that is
 *    never calm and for a player who never stands still.
 *  - no pictures for ASLEEP_MS (the map, the settings, a quiz: the island's loop sleeps): turns from a timer. A hidden page: nothing.
 */
export const HOLD_MS=4000,TURN_MS=4,STILL_MS=9,CARD_MS=12,/** behind the drawn island, while the card waits for the sea only: nobody sees these pictures, and each costs as much as it shows (at 40 ms a turn two thirds of a slow machine went into them; the card's own bar moves without the page) */CARD_SEA_MS=300,TITLE_MS=5,TITLE_GAP_MS=12,AWAY_MS=8,AWAY_GAP_MS=16,CALM_PICTURES=3,LATE_X=1.5,STARVE_MS=1500,STARVE_MIN_MS=100,ASLEEP_MS=250,/** a first draw waits this long at most for the driver to be done with everybody's programs */DRIVER_MS=2000;
type Timer=unknown;
export type TurnAsk={/** lower first (default 5) */rank?:number;/** milliseconds needed at once: ahead of all others, in any picture; 0 = it can wait */now?:()=>number;
 /** The piece draws something for the first time. The driver builds its pipeline behind every program it still compiles, whoever asked for them (real iPhone XS, Dec 6: the Arcade's glass, 26 ms alone, stood
  *  0.75 to 1.7 s in that queue, and the picture with it): the turn comes when none is on its way (DRIVER_MS at most), and the background hands over no new one meanwhile (`drawing`). */draws?:boolean};
type Ask=TurnAsk&{name:string;at:number;/** passed over since: the driver is busy */held?:number;go:(ms:number)=>void};
export type ConductorDeps={now?:()=>number;setTimer?:(fn:()=>void,ms:number)=>Timer;clearTimer?:(t:Timer)=>void;hidden?:()=>boolean;on?:()=>boolean};
export type Conductor=ReturnType<typeof createConductor>;
export function createConductor(d:ConductorDeps={}){
 const clock=d.now??(()=>performance.now()),setT=d.setTimer??((fn:()=>void,ms:number)=>setTimeout(fn,ms)),clearT=d.clearTimer??((t:Timer)=>clearTimeout(t as ReturnType<typeof setTimeout>)),hidden=d.hidden??(()=>typeof document!=='undefined'&&document.hidden);
 let asks:Ask[]=[],control=-1,pic=-1e9,card=-1e9,on:boolean|undefined,given=false,calm=0,last='',timer:Timer|null=null,fed=-1e9,hunger=STARVE_MS,isle=0,idle=false,tapped=false,sea=0,most=Infinity,links:()=>number=()=>0,seen:()=>boolean=()=>false,rush=false;const gaps:number[]=[],stats:Record<string,{n:number;first:number;last:number;now:number}>={};
 const quiet=()=>control>=0&&clock()-control<HOLD_MS;
 /** One turn, in its own task (after the picture, never inside it). */
 const give=(a:Ask,ms:number,now=false)=>{asks.splice(asks.indexOf(a),1);given=true;last=a.name;const t=clock();if(!now)fed=t;const s=stats[a.name]??={n:0,first:t,last:t,now:0};s.n++;s.last=t;if(now)s.now++;const of=isle;setT(()=>{given=false;a.go(of===isle?ms:-1);if(asks.length)arm();},0);};
 const compiling=()=>{try{return links()>0;}catch{return false;}};
 const pick=(upTo=Infinity)=>{let b:Ask|null=null,c:boolean|undefined;const t=clock();for(const a of asks){if((a.rank??5)>upTo)continue;if(a.draws&&(c??=compiling())&&t-(a.held??=t)<DRIVER_MS)continue;if(!b||(a.rank??5)<(b.rank??5)||a.rank===b.rank&&b.name!==last&&(a.name===last||a.at<b.at))b=a;}return b;};
 const urgent=()=>{let b:Ask|null=null,m=0;for(const a of asks){let n=0;try{n=a.now?.()??0;}catch{/* it can wait */}if(n>0&&(!b||(a.rank??5)<(b.rank??5))){b=a;m=n;}}return b&&{a:b,ms:m};};
 /** No picture gave a turn: the title, or a sleeping island. */
 const tick=()=>{timer=null;if(!asks.length)return;const t=clock();if(!given&&!hidden()){
   if(control<0){const a=sea?pick(0):t-card>100&&pick(most);if(a)give(a,sea||TITLE_MS);}
   else if(t-pic>=ASLEEP_MS){const u=urgent();if(u)give(u.a,u.ms,true);else if(!quiet()){const a=pick();if(a)give(a,AWAY_MS);}}}
  arm();};
 const arm=()=>{if(timer!==null||!asks.length||control<0&&!idle&&!(sea&&pick(0)))return;/* (before control only a title at rest ticks: the card gives its turns itself, and the sea's behind the drawn island run on) */timer=setT(tick,hidden()?1000:control<0?sea?0:TITLE_GAP_MS:clock()-pic>=ASLEEP_MS?AWAY_GAP_MS:ASLEEP_MS);};
 return {
  /** false: `&lag_calm=0` (the jobs then keep their own pace) */
  get on(){return on??=d.on?d.on():true;},
  /** the first seconds after control */
  get quiet(){return quiet();},
  /** milliseconds of them still to go (all of them before control) */
  hold(){return control<0?HOLD_MS:Math.max(0,control+HOLD_MS-clock());},
  get waiting(){return asks.map(a=>a.name);},stats,
  /** The island's renderer tells (lib/graphics/driverQueue.ts): how many programs the driver still compiles; whether something in view waits for its own. */
  driver(compiles:()=>number,inView:()=>boolean=()=>false){links=compiles;seen=inView;},
  /** The player is about to stand at a door (components/rooms/RoomLayer.tsx): its room's programs go to the driver at full pace. */
  get rush(){return rush;},set rush(v:boolean){rush=v;},
  /** A first draw waits for the driver: the load warm and the rooms' queue hand over nothing new. */
  get drawing(){return asks.some(a=>a.draws)||seen();},
  turn(name:string,o:TurnAsk={}):Promise<number>{return new Promise(go=>{asks.push({...o,name,at:clock(),go});arm();});},
  /** The title is at rest (true), or the player tapped Play (false; it stays so for this island): from the tap to the card's wait the main thread belongs to the loading. `upTo`: the title still prepares
   *  the island; only jobs up to this rank take turns between its own steps (0 = what the first picture shows: the sea; under the card its pictures stand in the driver's queue in front of everything else). */
  title(free:boolean,upTo=Infinity){if(!free)tapped=true;most=upTo;idle=free&&!tapped;if(idle)arm();else if(control<0&&timer!==null){clearT(timer);timer=null;}},
  /** The loading card waits: one long turn per waiting picture. `upTo`: the island is being drawn behind it already: only jobs up to this rank (0 = what the first picture shows).
   *  A longer turn than usual (CARD_SEA_MS): nothing but the sea is left, and its turns run on from here without pictures. Behind a driver that still makes the first draws none comes for 1 to 2 s (4 beside other
   *  programs): the sea had one turn in all that time, and the card went without it. */
  card(upTo?:number,ms=CARD_MS){card=clock();sea=ms>CARD_MS?ms:0;const a=!given&&!hidden()&&pick(upTo);if(a)give(a,ms);},
  /** `game:interactive`. */
  control(){sea=0;if(control<0)control=clock();if(asks.length)arm();},
  /** At the end of each drawn island picture. `stands`: the view did not move in it. */
  frame(stands:boolean){const t=clock(),gap=t-pic;pic=t;if(gap<ASLEEP_MS){gaps.push(gap);if(gaps.length>15)gaps.shift();const usual=[...gaps].sort((a,b)=>a-b)[gaps.length>>1];calm=gap<=usual*LATE_X+2?calm+1:0;}else calm=0;
   if(!asks.length||given||control<0||hidden())return;
   const u=urgent();if(u){give(u.a,u.ms,true);return;}if(quiet())return;
   const a=pick();if(!a)return;if(calm>=CALM_PICTURES){hunger=STARVE_MS;give(a,stands?STILL_MS:TURN_MS);}
   else if(t-Math.max(fed,Math.min(...asks.map(x=>x.at)),control+HOLD_MS)>=hunger){hunger=Math.max(STARVE_MIN_MS,hunger/2);give(a,TURN_MS);}},
  /** The island goes (or a new one is made): every waiting job is told so. */
  reset(){isle++;sea=0;idle=tapped=rush=false;const w=asks;asks=[];control=-1;pic=card=-1e9;calm=0;last='';fed=-1e9;hunger=STARVE_MS;gaps.length=0;if(timer!==null)clearT(timer);timer=null;for(const a of w)a.go(-1);},
 };
}
/** The island's own. */
export const conductor=createConductor({on:()=>lagOn('calm')});
/** A generator of small steps (a plain `yield` = the page may draw here) worked off in turns. false = the island is gone. */
export async function inTurns(name:string,steps:{next():{done?:boolean}},o?:TurnAsk,c:Pick<Conductor,'turn'>=conductor):Promise<boolean>{
 for(;;){const ms=await c.turn(name,o);if(ms<0)return false;const t=performance.now();do{if(steps.next().done)return true;}while(performance.now()-t<ms);}}
