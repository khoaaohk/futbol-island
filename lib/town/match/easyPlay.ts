// The child's hands in an easy live match: presses and the stick in, the engine's controls out. The rules are easyMatch.ts.
// One object per page. liveJoinRuntime feeds it every tick; the tests and the offline match tool feed the same object against a real
// MatchSim, so what is measured is what is played. Pure, no three.js, no allocation per call.
import type {JoinMode,JoinModes} from '../liveControls';
import {pickSlot,type SlotCandidate} from '../liveJoin';
import type {HumanTeam} from './humanInputs';
import {EASY,createEasyButtons,createFollow,createShotMark,easyModes,type EasyModeView,type FollowView,type SlotPlayer} from './easyMatch';

/** What the hands read from the match (MatchSim, or a friend's puppet of it). */
export type EasyMatch={readonly ids:readonly string[];readonly players:Readonly<Record<string,SlotPlayer>>;readonly ball:Readonly<SlotPlayer>&{readonly owner:string|null;readonly target:string|null}};
/** One tick (reused by the caller). */
export type EasyTick={
  /** Real seconds. */now:number;me:string;view:EasyModeView;
  /** Close enough to shoot; the carrier within reach of a tackle (both settled by the caller). */inRange:boolean;near:boolean;
  /** How far the stick is pushed (0..1) and its part along the goal line as the child sees it (-1..1, + = toward sim x +). */stick:number;side:number;
  simX:number;/** The keeper I shoot at (sim x; NaN = none). */keeperX:number;
  /** Who a Pass goes to now: he wears the ring. */ring:string|null;
  /** Metres per sim unit across and along. */sx:number;sy:number;
  /** Counts my shots: the mark lets go once the ball is struck. */shots:number;
  /** Friends play here too / a goal replay is on. */shared:boolean;replay:boolean;
  /** A computer team-mate I may become; may a change go out now (matchLink holds to the relay's limit)? */free(id:string):boolean;may():boolean;
  /** Is he in the picture (absent = always)? */seen?(id:string):boolean;
};
export type EasyOut={
  pass:boolean;through:boolean;shoot:boolean;tackle:boolean;press:boolean;call:boolean;save:boolean;trick:boolean;sprint:boolean;
  shootPower:number;aimX:number;aimH:number;
  /** Run at the ball by himself this tick (Tackle pressed far away, the stick at rest). */run:boolean;
  /** What a press did this tick (the teaching lines), '' = nothing. */did:JoinMode;
  /** The player I should become after this tick's controls went out. */to:string|null;
};

/** Start as "Player": the free one nearest to the ball, never the one who has it, so the first second already shows where the game is. */
export function startSlot(s:EasyMatch,team:HumanTeam,taken:Iterable<string>):string|null{
  return pickSlot(Object.values(s.players) as SlotCandidate[],team,s.ball.x,s.ball.y,new Set(taken),s.ball.owner?new Set([s.ball.owner]):undefined);
}
export function createEasyPlay(){
  const S=EASY.shot,C=EASY.chase,btn=createEasyButtons(),fol=createFollow(),mark=createShotMark(),modes:JoinModes={a:'',b:'',c:''};
  const out:EasyOut={pass:false,through:false,shoot:false,tackle:false,press:false,call:false,save:false,trick:false,sprint:false,shootPower:S.power,aimX:NaN,aimH:NaN,run:false,did:'',to:null};
  const fv:FollowView={me:'',owner:null,target:null,restart:false,keeper:false,shared:false,free:()=>false};
  let todoA:JoinMode='',todoB:JoinMode='',todoT=false,holdA=false,chase=-9,fired=-9,wantAt=-9,armAt=-9,armSide:-1|1=1,armShots=-1,theirs=false,lookFor='',lookAt=-9;
  const nobody=()=>{todoA=todoB='';todoT=false;chase=wantAt=armAt=-9;mark.reset();};
  function next(i:EasyTick,m:EasyMatch){const to=fol.press(m.ids,m.players,i.me,m.ball,i.sx,i.sy,i.free,i.now);if(to)out.to=to;}
  function act(what:JoinMode,i:EasyTick,m:EasyMatch){
    if(!what)return;out.did=what;
    switch(what){
      case 'pass':case 'throw':out.pass=true;fol.passed(i.now,i.ring);return;
      case 'kick':out.through=true;return;
      case 'shoot':out.shoot=true;armSide=mark.side;armAt=i.now;armShots=i.shots;fol.drop();return;
      case 'tackle':out.tackle=true;out.press=!i.near;chase=i.now+C.run;fired=i.now;return;
      case 'switch':if(i.may())next(i,m);else wantAt=i.now;return;
      case 'call':out.call=true;return;
      case 'save':out.save=true;return;
      case 'trick':out.trick=true;return;
    }
  }
  return {
    /** The buttons' words for now (one reused object). */
    show(v:EasyModeView,inRange:boolean,now:number):JoinModes{easyModes(v,inRange,modes);btn.show(modes,now);return modes;},
    /** A thumb or a key goes DOWN on a button: it means the word shown (never the word that just left: EASY.wordMs). Played on the next tick. */
    press(which:'a'|'b'|'t',now:number){if(which==='t'){todoT=true;return;}const what=btn.press(which,now);if(which==='a'){holdA=true;if(what)todoA=what;}else if(what)todoB=what;},
    /** The big button let go. */
    lift(){holdA=false;},
    joined(now:number){btn.reset();fol.joined(now);nobody();holdA=false;},
    /** I am another player now. */
    moved(now:number){fol.moved(now);btn.moved(now);nobody();},
    /** Let go of everything (the page was hidden). */
    release(){nobody();holdA=false;},
    tick(i:EasyTick,m:EasyMatch):EasyOut{
      const o=out,v=i.view,now=i.now,pos=v.possession,opp=pos==='opp';
      o.pass=o.through=o.shoot=o.tackle=o.press=o.call=o.save=o.trick=o.sprint=o.run=false;o.did='';o.to=null;
      if(opp!==theirs){theirs=opp;fol.fresh();}
      mark.update(i.simX,i.keeperX,i.side);fol.ring(i.ring,now);
      if(armAt>0&&(i.shots!==armShots||opp||pos==='team'||now-armAt>EASY.shot.hold))armAt=-9;
      const a=todoA,b=todoB,t=todoT;todoA=todoB='';todoT=false;act(a,i,m);act(b,i,m);if(t&&modes.c==='trick')act('trick',i,m);
      // Switch pressed a moment before the relay's limit lets it out: it still counts, for a short while.
      if(wantAt>0){if(now-wantAt>EASY.follow.wait||pos==='mine')wantAt=-9;else if(i.may()){wantAt=-9;next(i,m);}}
      // Tackle, far from the ball: he runs at it (the stick still steers) and tackles once he is there.
      if(pos==='mine'||pos==='team'||v.keeper||v.restart||v.incoming)chase=-9;
      else if(chase>now||chase>0&&holdA){o.sprint=true;o.run=i.stick<C.steer;if(i.near&&now-fired>C.every){fired=now;o.tackle=true;if(!holdA)chase=-9;}}
      else chase=-9;
      if(o.shoot){o.shootPower=S.power;o.aimX=armSide*S.x;o.aimH=S.h;}else o.aimX=o.aimH=NaN;
      if(!o.to&&!i.replay){fv.me=i.me;fv.owner=m.ball.owner;fv.target=m.ball.target;fv.restart=v.restart;fv.keeper=v.keeper;fv.shared=i.shared;fv.free=i.free;
        const to=fol.next(fv,now);if(to!==lookFor){lookFor=to??'';lookAt=now;}
        if(to&&i.may()&&(!i.seen||i.seen(to)||now-lookAt>EASY.follow.see))o.to=to;}
      return o;
    },
    /** Is the bright mark up: I have the ball (or it is on its way to me) and the goal is close enough. */
    aiming(v:EasyModeView,inRange:boolean){return !v.keeper&&inRange&&(v.onBall||v.incoming&&!v.restart)||armAt>0;},
    /** Shoot is pressed and the ball not struck yet: the mark stays where it was. */
    get armed(){return armAt>0;},
    /** The mark's side of the goal (sim x) and the words shown last. */
    get side():-1|1{return armAt>0?armSide:mark.side;},
    get modes(){return modes;},
  };
}
export type EasyPlay=ReturnType<typeof createEasyPlay>;
