/**
 * THE SAND BANK UNDER THE HOUSE ON STILTS (?shore=1; Khoa, Dec 31 2026: "looks like nandos is just floating"): why somebody built here. A pale bank some sixty metres wide round the house, three to four metres under the
 * water, its rim bent like a real one, with a tongue of sand that runs on to North Beach, and gardens of coral and weed on it. One place for both sides: the floor a diver swims over (seaFloor.ts), the picture the
 * surface takes its colour from (scripts/under/sea-above.cjs) and the clear water round the house (town/stilt/bed.ts). Under the house itself the floor stays as it was, 4 m and more. Island metres, pure.
 * After any change: FI_COVE=west node scripts/bake-under.cjs west, then the same with `above`. All of it lies inside two pieces (x -251 to -171).
 */
import {STILT_AT} from '../town/stilt/door';
const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
/** The gardens: u, v from the house, half width. The inner ones are those one sees from the walk (bed.ts); none on a ladder's way or the boats'. */
export const BANK_REEFS:readonly (readonly [number,number,number])[]=[[17,9.5,3.4],[13.6,14,3],[-16.6,8,3.2],[-13,12.6,3.2],[16.5,-6.4,2.8],[-9,-12.4,2.8],/* the outer ones */[28,1,4.6],[24,-15,4.2],[-27,-8,4.4],[-25,17,4.6],[5,25,4.4],[6,-25,3.6],[27,18,3.8],[-22,-20,3.4]];
/** The tongue to the beach: three places of its middle and half its width there. */
const TONGUE=[[3,24,11],[7,36,9],[4,50,10]] as const;
/** 0 the sea as it was .. 1 the bank. */
export function bankShare(x:number,z:number){const u=x-STILT_AT.x,v=z-STILT_AT.z;if(u<-39||u>39||v<-39||v>58)return 0;const a=Math.atan2(v,u),r=Math.hypot(u,v*1.06),R=27.5+2.6*Math.sin(2*a+.6)+2.2*Math.sin(3*a-1.1)+1.3*Math.sin(5*a+2)+.7*Math.sin(9*a);let k=sm(R+10,R-7,r);
 for(let i=0;i<2;i++){const [p,q,w]=TONGUE[i],[s,t,e]=TONGUE[i+1],dx=s-p,dz=t-q,f=Math.max(0,Math.min(1,((u-p)*dx+(v-q)*dz)/(dx*dx+dz*dz))),h=w+(e-w)*f+1.5*Math.sin(v*.31+u*.1);k=Math.max(k,sm(h+6,h-5,Math.hypot(u-p-dx*f,v-q-dz*f))*sm(58,50,v));}return k*sm(39,35,Math.abs(u));}
/** How much of a place is garden. */
export function bankReef(x:number,z:number){const u=x-STILT_AT.x,v=z-STILT_AT.z;let k=0;if(Math.abs(u)<36&&Math.abs(v)<36)for(const [a,b,w] of BANK_REEFS){const d=Math.hypot(u-a,v-b);if(d<w*1.5){const g=Math.atan2(v-b,u-a);k=Math.max(k,sm(w*1.25,w*.7,d*(1+.16*Math.sin(g*3+a)+.10*Math.sin(g*5+b))));}}return k;}
/** Metres of water on the bank where it is whole: `h` = the floor's soft hills (-1..1). Under the house the sand lies a little deeper, as the sea washes it out between posts. */
export const bankDepth=(x:number,z:number,h:number)=>{const q=Math.hypot((x-STILT_AT.x)/19,(z-STILT_AT.z)/15);return 3.25+.32*h+.95*sm(1.35,.85,q);};
