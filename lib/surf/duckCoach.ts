/** The words round a duck dive: one short line at a time, about what is happening now. Pure. [text, seconds, how important] */
import {DUCK,DUCK_LINES} from './duckSim';
import type {RideEvent,RideSim} from './rideSim';
type State=RideSim['state'];type Say=[string,number,number];
export function createDuckCoach(){let football=0,told=0,offered=0;
 return{
  event(e:RideEvent,S:State):Say|null{
   if(e==='duckUp'){const g=S.duck.grade,t=told++;return g==='clean'?(t%2?[DUCK_LINES[football++%DUCK_LINES.length],3.4,5]:['Clean dive! The wave went right over you.',2.6,5]):g==='good'?['Through! A bit closer to the wave is even better.',2.8,5]:g==='late'?['Splash! It gave you a ride back. Go down a bit sooner.',3,5]:g==='early'?['Up too soon! Stay down till it has passed.',3,5]:null;}
   if(e==='duckRolled')return['Whee! Hold on to the board.',1.4,5];
   return null;},
  line(S:State):Say|null{
   if(S.phase==='duck'){const K=S.duck;return K.rolled<.1&&K.t>.5&&K.t<1.5&&S.duck.dives<3?['Look up!',.3,3]:null;}
   if(S.phase!=='sit'&&S.phase!=='paddle')return null;
   if(S.letGo&&S.duck.lead<DUCK.offer&&S.duck.lead>.1)return[S.duck.now?'Now! Hold to dive under it':S.duck.guest?'White water! Get ready to dive':'Get ready to dive under it',.3,3];
   if(S.duck.guest&&S.eta<9&&S.duck.lead>DUCK.offer&&S.duck.lead<9)return['A broken wave. Nothing to ride: dive under it!',.3,2];
   // a wave you could take: now and then say that you need not
   if(!S.letGo&&S.stands>2&&!S.duck.cleans&&S.eta>5&&S.eta<8&&offered<240){offered++;return['No wave for you? Swipe down to dive under it.',.3,2];}
   return null;}};}
