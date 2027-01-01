// Off the west's brinks into the sea, as off the cove's lookout (shoreHills/leap.ts): from up to 22 m, so the arc reaches further out and it asks for deep water. Where there is none that way one stays at the brink.
import type {RoofJumpPlan} from '../rooftopJump';
type P={x:number;z:number};
export type LeapGround={stands(x:number,z:number):boolean;solid(x:number,z:number,y:number):boolean;/** metres to rock or sand */rock(x:number,z:number):number;/** deep enough for a jump from h */splash(x:number,z:number,h:number):boolean};
export const LEAP={low:2.4,brink:.7,push:.1,clear:2.6,out:15} as const;
const TURNS=[0,.22,-.22,.44,-.44,.7,-.7,.96,-.96];let held=0;
export function planLeap(dt:number,p:P,ix:number,iz:number,v:P,mode:string,h:number,g:LeapGround):RoofJumpPlan|null{const l=Math.hypot(ix,iz);
 if(mode==='jetpack'||l<.45||h<LEAP.low||!g.stands(p.x,p.z)||g.stands(p.x+ix/l*LEAP.brink,p.z+iz/l*LEAP.brink)&&g.stands(p.x+ix/l*LEAP.brink*.5,p.z+iz/l*LEAP.brink*.5)){held=0;return null;}
 held+=dt;if(held<LEAP.push)return null;held=0;const sp=Math.min(9,Math.hypot(v.x,v.z)),want=3.2+Math.max(sp,2)*.42;
 for(const a of TURNS){const c=Math.cos(a),s=Math.sin(a),dx=(ix*c-iz*s)/l,dz=(ix*s+iz*c)/l;
  far:for(let far=want;far<LEAP.out;far+=.8){const x=p.x+dx*far,z=p.z+dz*far;if(g.rock(x,z)<LEAP.clear||!g.splash(x,z,h))continue;
   const time=Math.min(2,.52+h*.05+far*.02),plan:RoofJumpPlan={kind:'launch',fromX:p.x,fromZ:p.z,toX:x,toZ:z,h0:h,h1:.3,apex:(h-.3)*.3+.5,duration:time,dirX:dx,dirZ:dz,speed:Math.max(sp,2),gap:far,drop:h,mode:mode as RoofJumpPlan['mode']};
   for(let k=2;k<=19;k++){const t=k/20,y=plan.h0+(plan.h1-plan.h0)*t+plan.apex*4*t*(1-t);if(g.solid(p.x+dx*far*t,p.z+dz*far*t,y-.1))continue far;}
   return plan;}}
 return null;}
