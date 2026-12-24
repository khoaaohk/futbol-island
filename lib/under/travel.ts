/**
 * The one button for how you travel under water: swimming -> water jetpack -> submarine -> swimming. Pure (no three.js, no DOM, no clock).
 * The last press is where you want to go (`goal`); everything on the way there is folded or opened here, one thing at a time, and a press half
 * way simply changes the goal. No room for the submarine: you swim on.
 */
import {SWIM,JET,type SwimState} from './swim';
import {SUB,type Submarine,type Travel} from './drive';
/** The ways, in the order of the button, slowest first. A new one (the manta racer: 13, boosting 18 m/s) is one line here plus its own body.
 *  Each boosts to less than the next one's own speed. */
export const TRAVEL:readonly {id:Travel;name:string;cruise:number;rush:number;/** What it is for, said once. */say:string}[]=[
 {id:'swim',name:'Swimming',cruise:SWIM.top,rush:SWIM.top,say:'The ball is at your feet. Take a close look.'},
 {id:'jet',name:'Water jetpack',cruise:JET.top,rush:JET.rush,say:'Quick turns. Stop, look, then go.'},
 {id:'sub',name:'Submarine',cruise:SUB.top,rush:SUB.rush,say:'Endless air. Take it to the deep places.'},
];
export const WAYS:readonly Travel[]=TRAVEL.map(w=>w.id);
export const wayOf=(id:Travel)=>TRAVEL.find(w=>w.id===id)!;
/** Seconds for the jets to come out of the pack, to go back in, and to go in when something else waits. */
export const JETS={open:.55,shut:.4,hurry:.25,calm:.2} as const;
export type TravelEvent='jet-come'|'jet-in'|'jet-out';
export function createTravel(craft:Submarine,s:SwimState,on:(e:TravelEvent)=>void=()=>{},calm=false){
 let goal:Travel='swim',k=0,was=0;
 return{
  get goal(){return goal;},
  /** Nothing is changing now. */
  get settled(){return goal==='sub'?craft.state.mode==='sub':!craft.busy&&k===(goal==='jet'?1:0);},
  /** What you travel in right now (null = changing). */
  get now():Travel|null{return this.settled?goal:null;},
  go(way:Travel){goal=way;},
  next(){goal=WAYS[(WAYS.indexOf(goal)+1)%WAYS.length];return goal;},
  /** The submarine found no room (drive.ts 'sub-tight'). */
  refused(){goal='swim';},
  /** At once (pictures and tests). */
  cut(way:Travel){goal=way;k=was=way==='jet'?1:0;s.jet=k;},
  step(dt:number){
   if(goal==='sub'){if(craft.goal!=='sub'&&k===0)craft.toggle();}else if(craft.goal==='sub')craft.toggle();
   const to=goal==='jet'&&!craft.busy?1:0,sec=calm?JETS.calm:to?JETS.open:goal==='sub'?JETS.hurry:JETS.shut;
   k=to?Math.min(1,k+dt/sec):Math.max(0,k-dt/sec);
   if(k>0&&was===0)on('jet-come');if(k===1&&was<1)on('jet-in');if(k<was&&was===1)on('jet-out');was=k;s.jet=k*k*(3-2*k);},
 };}
export type Traveller=ReturnType<typeof createTravel>;
