// Easy live matches (owner, Dec 29 2026: "Keep it simple, and make the controls way easier to use. For example easy to switch players,
// easy to shoot and know where to shoot on goals. Easier to pass and receive."). docs/performance-guide.md "Easy live matches".
//  1. SWITCH: I pass and I am now the player who receives; when the other team has the ball one press on Switch makes me the free
//     team-mate nearest the ball. Only the marker moves, the look stays on the player I joined with. A keeper stays a keeper.
//  2. PASS: a tap plays the ball to the team-mate with the ring, when the thumb goes DOWN. Holding does nothing extra.
//  3. RECEIVE: my player runs to meet the ball; pulling the stick clearly away wins at once.
//  4. SHOOT: one bright mark in the goal, in the corner away from the keeper; the stick moves it to the other side; a tap shoots there.
// ONE switch for all of it: `?match_easy=0` plays the game before it (one locked player, hold for power, long ball and aim).
// Pure rules, no three.js: the sim, the live HUD runtime, matchLink, the tests and the offline match tool run the same code.
import type {JoinMode,JoinModes,ModeView} from '../liveControls';

let flag:boolean|null=null;
/** Easy live matches on? (default on; `?match_easy=0` = the game before them) */
export function matchEasy():boolean{
  if(flag===null){flag=true;try{if(typeof location!=='undefined')flag=new URLSearchParams(location.search).get('match_easy')!=='0';}catch{}}
  return flag;
}
/** Tests: force the switch (null = read the address again). */
export function setMatchEasy(on:boolean|null){flag=on;}

export const EASY={
  /** A press this soon (ms) after its button changed its word, or after I became another player, was meant for the word before: it does not count. */
  wordMs:250,
  /** Following the ball (real s): never twice within `gap`, nor in the first `join` s; my own pass may leave the foot up to `pass` s
   *  after the press, and with friends (the relay's limit) the change may come up to `late` s after that, one by Switch up to `wait` s.
   *  A player outside the picture becomes me when he is in it (the ball takes the picture there), or after `see` s. */
  follow:{gap:.35,join:1.5,pass:.9,late:2.5,wait:.9,see:.9},
  /** Switch pressed again within this (real s) goes on to the NEXT nearest player instead of back and forth. */
  nextWithin:2.5,
  /** Tackle pressed far from the ball: he runs at it for `run` real s (or as long as it is held); a stick pushed past `steer` still steers. */
  chase:{run:.9,steer:.3,every:.35},
  /** The one mark: how far across (AIM_MARKS x), how high, the strike's power. A keeper within `mid` units of the middle leaves both
   *  corners open: the far post. The stick's sideways part past `on` picks its side, under `off` gives the choice back to the keeper rule.
   *  Once pressed the mark stands still until the ball is struck (at most `hold` s). `big` = × the strike's pace on the 11v11 and in the
   *  stadium: from 12 to 20 m their keeper had the time to walk over to the mark (1 goal in 8 shots; now 1 in 3). */
  shot:{x:1,h:.5,power:.85,mid:3,on:.6,off:.35,hold:3,big:1.25},
  /** Meeting a pass: the stick wins when it is pushed (`mag`) away from the run (cos under `pull`) and is a fresh push (let go under
   *  `idle`, or turned past `turn` since the ball set off); it is led again when let go or pointing back at the run (cos over `back`). */
  led:{mag:.5,pull:-.2,back:.3,idle:.25,turn:.77},
  /** headedTo: at least this pace (sim units / s), within `t` sim s, no farther past me than `miss`. */
  headed:{pace:20,t:1.2,miss:14},
  /** Pass: a team-mate farther than `m` metres is off a phone's screen: `w` score points less per unit beyond it. An upright phone sees
   *  far ahead and little to the sides: beyond `side` metres across, a unit counts `sideW` times. One who is not in the picture at all costs `unseen` more (half as much as a
   *  defender in the lane): the child passes to somebody, not to an arrow. */
  near:{m:18,w:.5,side:8,sideW:8,unseen:20},
  /** The relay lets 4 roster changes through at once, then one every 2 s, and drops the rest without a word (roomCore MATCH_JOIN_RATE).
   *  We hold ourselves to it: `gapMs` between two changes of player, `keep` always left for Leave, back to the old player after `waitMs`. */
  net:{burst:4,perS:.5,keep:1,gapMs:2000,waitMs:2500},
} as const;

// ---- the two buttons ----
/** `incoming`: the ball is on its way to me from my own side. */
export type EasyModeView=ModeView&{incoming:boolean};
/** The words of the buttons for this moment. I have it (or it is on its way to me): Pass, Shoot when close enough, a small Trick on the
 *  ball. I do not: Tackle (far away: run to the ball) and Switch. A team-mate has it: Call and Switch. The keeper keeps Save / Throw. */
export function easyModes(v:EasyModeView,inRange:boolean,out:JoinModes):JoinModes{
  out.a=out.b=out.c='';
  if(v.restart&&!v.onBall)return out;
  if(v.keeper){if(v.possession==='mine')out.a=v.hands?'throw':'pass';else out.a=v.possession==='team'?'call':'save';return out;}
  if(v.possession==='mine'){out.a='pass';out.b=inRange?'shoot':'';out.c='trick';}
  else if(v.incoming){out.a='pass';out.b=inRange?'shoot':'';}
  else if(v.possession==='team'){out.a='call';out.b='switch';}
  else{out.a='tackle';out.b='switch';}
  return out;
}
/** What the match says when I leave it: what my side of it was worth, or what to try next time. One line, 40 characters at most. */
export const leaveLine=(passes:number,saves:number,keeper=false)=>saves>passes?`Good game! You made ${saves} save${saves>1?'s':''}.`:passes?`Good game! ${passes} pass${passes>1?'es':''} found a teammate.`:keeper?'Good game! Next time, stand in line with the ball.':'Good game! Next time, look up and pass.';
/** What a press on a button means: the word it shows, or '' while the word is too new (EASY.wordMs). A button that said nothing had
 *  no old word to mean. Times in seconds. */
export function createEasyButtons(){
  let a:JoinMode='',b:JoinMode='',aAt=-9,bAt=-9,movedAt=-9;
  return {
    show(m:JoinModes,now:number){if(m.a!==a){if(a!=='')aAt=now;a=m.a;}if(m.b!==b){if(b!=='')bAt=now;b=m.b;}},
    moved(now:number){movedAt=now;},
    press(which:'a'|'b',now:number):JoinMode{return now-Math.max(which==='a'?aAt:bAt,movedAt)<EASY.wordMs/1000?'':which==='a'?a:b;},
    reset(){a=b='';aAt=bAt=movedAt=-9;},
  };
}

// ---- which player I am ----
export type FollowView={me:string;/** slot with the ball / the slot it is on its way to (null: nobody, or a friend's match does not say) */owner:string|null;target:string|null;restart:boolean;keeper:boolean;/** friends play here too */shared:boolean;/** a computer team-mate, not a keeper, nobody's */free(id:string):boolean};
export type SlotPlayer={x:number;y:number};
export function createFollow(){
  let at=-9,joinAt=-9,passAt=-9,leftAt=-9,passTo:string|null=null,open=false,nextAt=-9;const tried=new Set<string>();
  return {
    joined(now:number){joinAt=at=now;passTo=null;open=false;passAt=leftAt=nextAt=-9;tried.clear();},
    /** I am another player now (by a pass, by Switch, or put back by the relay). */
    moved(now:number){at=now;passTo=null;open=false;leftAt=-9;},
    /** I pressed Pass: `to` wears the ring (null: the ball is still on its way to me, the ring comes with it). */
    passed(now:number,to:string|null){passAt=now;passTo=to;open=to===null;leftAt=-9;},
    /** Who wears the ring, every tick: fills in a pass that was pressed before the ball came. */
    ring(to:string|null,now:number){if(open&&to){passTo=to;passAt=now;open=false;}},
    /** No pass after all (I shot). */
    drop(){passTo=null;open=false;leftAt=-9;},
    /** Who I should become now (null = stay). Alone: whoever of my side has the ball or is about to get it. With friends: only the
     *  player I passed to myself. Never at a restart, never away from a keeper, nothing by itself in defence. */
    next(v:FollowView,now:number):string|null{
      if(passTo&&leftAt<0){if(v.owner!==v.me)leftAt=now;else if(now-passAt>EASY.follow.pass)passTo=null;}
      if(passTo&&leftAt>=0&&(now-leftAt>EASY.follow.late||(v.owner!==null&&v.owner!==passTo)))passTo=null;
      if(v.keeper||v.restart||now-joinAt<EASY.follow.join||now-at<EASY.follow.gap)return null;
      const mine=passTo&&leftAt>=0?passTo:null,to=v.shared?mine:v.owner??v.target??mine;
      return to&&to!==v.me&&v.free(to)?to:null;
    },
    /** The Switch button: the free team-mate nearest the ball in metres (`sx`, `sy` = metres per unit); pressed again soon = the next. */
    press(ids:readonly string[],players:Readonly<Record<string,SlotPlayer>>,me:string,ball:SlotPlayer,sx:number,sy:number,free:(id:string)=>boolean,now:number):string|null{
      if(now-nextAt>EASY.nextWithin)tried.clear();nextAt=now;tried.add(me);
      for(let round=0;round<2;round++){
        let best:string|null=null,bd=Infinity;
        for(const id of ids){if(id===me||tried.has(id)||!free(id))continue;const p=players[id],d=Math.hypot((p.x-ball.x)*sx,(p.y-ball.y)*sy);if(d<bd){bd=d;best=id;}}
        if(best)return best;
        tried.clear();tried.add(me);
      }
      return null;
    },
    /** The ball changed sides: the next Switch starts at the nearest again. */
    fresh(){tried.clear();},
  };
}

// ---- where the shot goes ----
/** The mark's side of the goal (-1 / +1 in sim x): away from the keeper, unless the stick is pushed clearly to one side. Holds its
 *  side while the keeper stands about in the middle, so it does not hop. */
export function createShotMark(){
  let side:-1|0|1=0,own:-1|0|1=0;
  return {
    get side():-1|1{return side===0?1:side;},
    reset(){side=own=0;},
    /** `mx` = the stick's sideways part in sim space (-1..1), `x` = where I stand, `keeperX` NaN without a keeper. */
    update(x:number,keeperX:number,mx:number,centre=135):-1|1{
      const S=EASY.shot,off=keeperX-centre;
      if(Math.abs(mx)>=S.on)own=mx>0?1:-1;else if(Math.abs(mx)<S.off||mx*own<0)own=0;
      if(own)side=own;
      else if(Number.isFinite(off)&&Math.abs(off)>S.mid)side=off>0?-1:1;
      else if(side===0)side=x>centre?-1:1;
      return side as -1|1;
    },
  };
}

// ---- meeting a pass ----
/** Where to meet a ball rolling (or dropping) at velocity (vx, vy) with decay `k` for a player at (px, py) who runs `speed`: the first
 *  point of its path he can reach in time, so he comes to the ball instead of waiting for it. `from` = seconds until it can be played
 *  (a high ball: when it is low enough), `end` = seconds until a high ball lands (Infinity: on the ground). Writes `out`, returns the seconds. */
export function meetPoint(out:{x:number;y:number},px:number,py:number,bx:number,by:number,vx:number,vy:number,k:number,speed:number,reach:number,from=0,end=Infinity):number{
  const last=Math.min(end,from+2);let t=from;
  for(;;){
    const f=k>1e-6?(1-Math.exp(-k*t))/k:t;out.x=bx+vx*f;out.y=by+vy*f;
    if(t>=last||Math.hypot(out.x-px,out.y-py)-reach<=speed*Math.max(0,t-.04))return t;
    t=Math.min(last,t+.03);
  }
}
/** Is he led to the ball this step? `s` remembers how the stick stood when the ball set off (`start`). */
export type LedState={x0:number;y0:number;fresh:boolean;off:boolean};
export const createLed=():LedState=>({x0:0,y0:0,fresh:true,off:false});
export function ledStart(s:LedState,mx:number,my:number){const m=Math.hypot(mx,my);s.off=false;s.fresh=m<EASY.led.idle;s.x0=m?mx/m:0;s.y0=m?my/m:0;}
export function ledStep(s:LedState,mx:number,my:number,dx:number,dy:number):boolean{
  const L=EASY.led,m=Math.hypot(mx,my),d=Math.hypot(dx,dy);
  if(m<L.idle){s.fresh=true;s.off=false;return true;}
  if(!s.fresh&&(mx*s.x0+my*s.y0)/m<L.turn)s.fresh=true;
  if(d<.01)return !s.off;
  const cos=(mx*dx+my*dy)/(m*d);
  if(s.off){if(cos>L.back)s.off=false;}else if(s.fresh&&m>=L.mag&&cos<L.pull)s.off=true;
  return !s.off;
}

/** On a friend's phone the match does not say who a pass is for: is the loose ball rolling (or flying) to me? It passes within `EASY.headed`
 *  units of me in the next moments. */
export function headedTo(b:{x:number;y:number;vx:number;vy:number},p:SlotPlayer):boolean{
  const v2=b.vx*b.vx+b.vy*b.vy,H=EASY.headed;if(v2<H.pace*H.pace)return false;
  const dx=p.x-b.x,dy=p.y-b.y,t=Math.max(0,Math.min(H.t,(dx*b.vx+dy*b.vy)/v2));
  return t>0&&Math.hypot(dx-b.vx*t,dy-b.vy*t)<H.miss;
}

// ---- the relay's limit ----
/** Our own count of the relay's roster budget (Join, Leave and Watch share it; EASY.net). Times in ms. */
export function createSlotBudget(){
  const N=EASY.net;let tokens:number=N.burst,at=-1,last=-1e9;
  const fill=(now:number)=>{if(at>=0)tokens=Math.min(N.burst,tokens+Math.max(0,now-at)/1000*N.perS);at=now;};
  return {
    /** A Join, Leave or Watch goes out now. */
    spend(now:number,change=false){fill(now);tokens=Math.max(0,tokens-1);if(change)last=now;},
    /** May a change of player go out now (one stays back for Leave)? */
    can(now:number){fill(now);return tokens>=1+N.keep&&now-last>=N.gapMs;},
    get tokens(){return tokens;},
  };
}
