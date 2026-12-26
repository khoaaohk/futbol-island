/**
 * The one button for how you travel under water: swimming -> water jetpack -> submarine -> manta racer -> swimming. Pure (no three.js, no DOM, no clock).
 * The last press is where you want to go (`goal`); everything on the way there is folded or opened here, one thing at a time, and a press half
 * way simply changes the goal. No room for the submarine: you swim on.
 */
import {SWIM,JET,MANTA,type SwimState} from './swim';
import {SUB,type Submarine,type Travel} from './drive';
/** The ways, in the order of the button, slowest first. A new one is one line here plus its own body.
 *  Each boosts to less than the next one's own speed. */
export const TRAVEL:readonly {id:Travel;name:string;cruise:number;rush:number;/** What it is for, said once. */say:string}[]=[
 {id:'swim',name:'Swimming',cruise:SWIM.top,rush:SWIM.top,say:'The ball is at your feet. Take a close look.'},
 {id:'jet',name:'Water jetpack',cruise:JET.top,rush:JET.rush,say:'Let go, and you hang still. Up and the turn button together make a loop.'},
 {id:'sub',name:'Submarine',cruise:SUB.top,rush:SUB.rush,say:'Endless air. Take it to the deep places.'},
 {id:'manta',name:'Manta racer',cruise:MANTA.top,rush:MANTA.rush,say:'Fast across open water, like a long switch of play. Come up quickly, and it leaps.'},
];
export const WAYS:readonly Travel[]=TRAVEL.map(w=>w.id);
export const wayOf=(id:Travel)=>TRAVEL.find(w=>w.id===id)!;
/** Seconds for the jets to come out of the pack, to go back in, and to go in when something else waits. */
export const JETS={open:.55,shut:.4,hurry:.25,calm:.2} as const;
export type TravelEvent='jet-come'|'jet-in'|'jet-out'|'wing-come'|'wing-in'|'wing-out';
export function createTravel(craft:Submarine,s:SwimState,on:(e:TravelEvent)=>void=()=>{},calm=false){
 let goal:Travel='swim',k=0,was=0,g=0,gone=0;
 return{
  get goal(){return goal;},
  /** Nothing is changing now. */
  get settled(){return goal==='sub'?craft.state.mode==='sub':!craft.busy&&k===(goal==='jet'?1:0)&&g===(goal==='manta'?1:0);},
  /** What you travel in right now (null = changing). */
  get now():Travel|null{return this.settled?goal:null;},
  go(way:Travel){goal=way;},
  next(){goal=WAYS[(WAYS.indexOf(goal)+1)%WAYS.length];return goal;},
  /** The submarine found no room (drive.ts 'sub-tight'). */
  refused(){goal='swim';},
  /** At once (pictures and tests). */
  cut(way:Travel){goal=way;k=was=way==='jet'?1:0;s.jet=k;g=gone=way==='manta'?1:0;s.wing=g;},
  step(dt:number){
   if(goal==='sub'){if(craft.goal!=='sub'&&k===0&&g===0)craft.toggle();}else if(craft.goal==='sub')craft.toggle();
   const to=goal==='jet'&&!craft.busy&&g===0?1:0,sec=calm?JETS.calm:to?JETS.open:goal!=='swim'?JETS.hurry:JETS.shut,wing=/* in the air nothing folds */s.air||goal==='manta'&&!craft.busy&&k===0?1:0;
   g=wing?Math.min(1,g+dt/(calm?JETS.calm:MANTA.open)):Math.max(0,g-dt/(calm?JETS.calm:MANTA.shut));if(g>0&&gone===0)on('wing-come');if(g===1&&gone<1)on('wing-in');if(g<gone&&gone===1)on('wing-out');gone=g;s.wing=g*g*(3-2*g);
   k=to?Math.min(1,k+dt/sec):Math.max(0,k-dt/sec);
   if(k>0&&was===0)on('jet-come');if(k===1&&was<1)on('jet-in');if(k<was&&was===1)on('jet-out');was=k;s.jet=k*k*(3-2*k);},
 };}
export type Traveller=ReturnType<typeof createTravel>;
