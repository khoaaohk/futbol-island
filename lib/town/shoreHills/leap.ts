// Off the lookout into the sea (HILLS-3, Dec 30 2026): whoever walks or rides on over the brink of the headland jumps, as from the surf deck
// (lib/surf/islandEdge.ts): one arc down to clear water, never onto the rocks at its foot, the stones or the crag. Where there is no such water
// that way he stays at the brink as before.
import type {RoofJumpPlan} from '../rooftopJump';
import {HEADLAND_STONES} from './headland';
import {newLandDistance} from './bay';
type P={x:number;z:number};
export type LeapGround={stands(x:number,z:number):boolean;solid(x:number,z:number,y:number):boolean;splash(x:number,z:number):boolean};
/** Lower than this there is no jump (the beach, the gully); how close the brink is; how long one pushes on (s); metres off the rock one comes down; round a stone. */
export const LEAP={low:2.4,brink:.7,push:.1,clear:2.3,stone:1.3} as const;
/** The turns tried from the way one pushes, nearest first (rad). */
const TURNS=[0,.22,-.22,.44,-.44,.7,-.7,.96,-.96];
let held=0,from=0,since=0;
/** `h`: the height one stands at. Answer: the jump to start, or null. */
export function planLeap(dt:number,p:P,ix:number,iz:number,v:P,mode:string,h:number,g:LeapGround):RoofJumpPlan|null{since+=dt;const l=Math.hypot(ix,iz);
 if(mode==='jetpack'||l<.45||h<LEAP.low||!g.stands(p.x,p.z)||g.stands(p.x+ix/l*LEAP.brink,p.z+iz/l*LEAP.brink)&&g.stands(p.x+ix/l*LEAP.brink*.5,p.z+iz/l*LEAP.brink*.5)){held=0;return null;}
 held+=dt;if(held<LEAP.push)return null;held=0;const sp=Math.min(9,Math.hypot(v.x,v.z)),want=3.2+Math.max(sp,2)*.42;
 for(const a of TURNS){const c=Math.cos(a),s=Math.sin(a),dx=(ix*c-iz*s)/l,dz=(ix*s+iz*c)/l;
  far:for(let far=want;far<want+5;far+=.7){const x=p.x+dx*far,z=p.z+dz*far;if(newLandDistance(x,z)<LEAP.clear||!g.splash(x,z))continue;
   for(const [u,w,,r] of HEADLAND_STONES)if((x+dx*.4-u)**2+(z+dz*.4-w)**2<(r+LEAP.stone)**2)continue far;
   const time=Math.min(1.25,.52+h*.052+far*.02),plan:RoofJumpPlan={kind:'launch',fromX:p.x,fromZ:p.z,toX:x,toZ:z,h0:h,h1:.3,apex:(h-.3)*.36+.35,duration:time,dirX:dx,dirZ:dz,speed:Math.max(sp,2),gap:far,drop:h,mode:mode as RoofJumpPlan['mode']};
   for(let k=2;k<=9;k++){const t=k/10,y=plan.h0+(plan.h1-plan.h0)*t+plan.apex*4*t*(1-t);if(g.solid(p.x+dx*far*t,p.z+dz*far*t,y-.1))continue far;}
   from=h;since=0;return plan;}}
 return null;}
/** The height a splash counts from: the lookout's, not the last bit of the arc's. */
export const leapHeight=(h:number)=>since<3&&from>h?from:h;
