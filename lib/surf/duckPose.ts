/**
 * The bean while it duck dives: hands on the rails with straight arms, one knee on the tail that pushes it down while the other leg goes up behind, then flat on
 * the board for the glide, arms and legs out for the way up. Writes targets only; ridePose.ts blends and solves them (its board frame, its own hands and feet).
 */
import {DUCK} from './duckSim';
import type {RideSim} from './rideSim';
type State=RideSim['state'];
const mix=(a:number,b:number,k:number)=>a+(b-a)*k,ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
export interface PoseHands{
 body(x:number,y:number,z:number,tilt:number,yaw:number,lean:number,roll:number,bend:number):void;
 foot(i:number,x:number,y:number,z:number,yaw:number,pitch:number):void;hand(i:number,x:number,y:number,z:number):void;
 head(x:number,y:number,z:number):void;
}
/** Half the board where the hands hold it, and the height of its rail. */
const RAIL=.245;
export function duckPose(s:State,deck:number,clock:number,calm:number,P:PoseHands){
 const K=s.duck,t=K.t,rise=K.rise>=0?K.rise/DUCK.up:-1,roll=K.rolled;
 // push: chest high over straight arms, the nose goes under. tail: the knee presses, the hips follow. flat: along the board
 const push=ease(t/.24)*(1-ease((t-.50)/.40)),tail=ease((t-.24)/.24)*(1-ease((t-.86)/.36)),up=rise<0?0:ease(rise/.35)*(1-ease((rise-.62)/.34)),out=rise<0?0:ease((rise-.55)/.4);
 const y=deck+.265+.10*push+.16*tail+.05*up,z=-.36+.05*push-.02*tail;
 P.body(0,y,z,1.42-.32*push+.10*tail-.24*up-.12*out,0,0,.05*Math.sin(clock*2.1)*calm*(1-push)+roll*.20*Math.sin(clock*9),-.10-.12*push-.10*up);
 P.head(-.62-.22*push-.26*up+.34*tail,roll*.25*Math.sin(clock*11),0);
 for(let i=0;i<2;i++){const side=i?1:-1;P.hand(i,side*RAIL,deck+.03,mix(.34,.30,push)+.02*up);}
 // legs: until the knee pushes they swing out past the rails and back (they come from astride the board), then one kneels and one goes high; in the glide small quick kicks
 const from=1-ease(t/.26),kick=.055*Math.sin(clock*7.5)*(1-tail)*(.35+.65*Math.max(up,1-push))*(.4+.6*calm);
 for(let i=0;i<2;i++){const side=i?1:-1,knee=i===1?tail:0,high=i===0?tail:0,k=side*kick;
  P.foot(i,side*mix(mix(.115,.52,Math.max(from,out)),.10,Math.max(knee,high)),deck+.15+k+.05*Math.max(from,out)+.62*high+.10*knee+roll*.16*Math.sin(clock*10+i*2.4),
   mix(-1.10,-.52,Math.max(from,out))+.10*knee+.10*high,side*.3*Math.max(from,out),1.25+.25*high);}
}
/** Up again: a shake of the head throws the water off, for most of a second. */
export function duckShake(s:State,P:PoseHands,now:(axis:0|1|2)=>number){
 if(!s.duck.dives||s.pt>1.05||s.duck.t<=0)return;const k=Math.sin(Math.PI*Math.min(1,s.pt/1.05))*.9;
 P.head(now(0)+.10*k,now(1)*(1-k)+.62*k*Math.sin(s.pt*24),now(2)+.12*k*Math.sin(s.pt*24+1));
}
