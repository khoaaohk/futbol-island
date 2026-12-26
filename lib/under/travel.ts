/**
 * The one button for how you travel under water: swimming -> manta glider -> submarine -> sailfish -> swimming. Pure (no three.js, no DOM, no clock).
 * The last press is where you want to go (`goal`); everything on the way there is folded or opened here, one thing at a time, and a press half
 * way simply changes the goal. No room for the next one: you swim on.
 */
import {SWIM,MANTA,type SwimState} from './swim';
import {CALM,SAIL,SUB,isHull,type Submarine,type Travel} from './drive';
/** The ways, in the order of the button, slowest first (owner, Dec 26 2026: swimming, manta, submarine, and a fourth as the fastest; all under the Current's 24).
 *  A new one is one line here plus its own body. */
export const TRAVEL:readonly {id:Travel;name:string;cruise:number;rush:number;/** What it is for, said once. */say:string}[]=[
 {id:'swim',name:'Swimming',cruise:SWIM.top,rush:SWIM.top,say:'The ball is at your feet. Take a close look.'},
 {id:'manta',name:'Manta glider',cruise:MANTA.top,rush:MANTA.rush,say:'Glide over the reef, like a long switch of play. Come up quickly, and it leaps.'},
 {id:'sub',name:'Submarine',cruise:SUB.top,rush:SUB.rush,say:'Endless air. Take it to the deep places.'},
 {id:'sailfish',name:'Sailfish',cruise:SAIL.top,rush:SAIL.rush,say:'Burst into open space, like a winger. Endless air. Boost up to the light, and it leaps.'},
];
export const WAYS:readonly Travel[]=TRAVEL.map(w=>w.id);
export const wayOf=(id:Travel)=>TRAVEL.find(w=>w.id===id)!;
export type TravelEvent='wing-come'|'wing-in'|'wing-out';
export function createTravel(craft:Submarine,s:SwimState,on:(e:TravelEvent)=>void=()=>{},calm=false){
 let goal:Travel='swim',g=0,gone=0;const H=craft.state;
 return{
  get goal(){return goal;},
  /** Nothing is changing now. */
  get settled(){return isHull(goal)?H.mode==='sub'&&H.hull===goal:!craft.busy&&g===(goal==='manta'?1:0);},
  /** What you travel in right now (null = changing). */
  get now():Travel|null{return this.settled?goal:null;},
  /** A way that is not there (any more): you swim. */
  go(way:Travel){goal=WAYS.includes(way)?way:'swim';},
  next(){goal=WAYS[(WAYS.indexOf(goal)+1)%WAYS.length];return goal;},
  /** It found no room (drive.ts 'sub-tight', 'sail-tight'). */
  refused(){goal='swim';},
  /** At once (pictures and tests). */
  cut(way:Travel){goal=way;g=gone=way==='manta'?1:0;s.wing=g;},
  step(dt:number){/* in the air nothing folds */const air=s.air;
   if(craft.busy){if(!air&&craft.goal!==goal)craft.go(goal);}else if(isHull(goal)&&g===0)craft.go(goal);
   const wing=air&&g>0||goal==='manta'&&!craft.busy;
   g=wing?Math.min(1,g+dt/(calm?CALM/2:MANTA.open)):Math.max(0,g-dt/(calm?CALM/2:MANTA.shut));if(g>0&&gone===0)on('wing-come');if(g===1&&gone<1)on('wing-in');if(g<gone&&gone===1)on('wing-out');gone=g;s.wing=g*g*(3-2*g);},
 };}
export type Traveller=ReturnType<typeof createTravel>;
