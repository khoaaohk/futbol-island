/**
 * RIDE-SOFT (Dec 30 2026): the lens's height on wheels over the south cove's steep ground (?cove=1 only; index.ts asks for it).
 * At 20 m/s the ground there goes up or down by as much as 1.2 m in 60 ms, and Behind you carried all of it to the lens. Here the lens
 * rides on the mean height of the way, from a moment behind the bike to a moment ahead of it: it is on its way up before the bank comes and
 * does not trail behind on a long slope. The ground, the bike and the player are not touched; the look keeps the player in the picture and
 * the lens keeps its height over the ground (oneArm.ts). On level ground, off wheels and in the air it adds exactly 0.
 */
export const RIDE_SOFT={/** s: the way is read this far to both sides of a spot a little ahead, in n steps each way */reach:.45,n:4,/** 1/s: the spring to the mean height (critically damped); it trails 2 / w s, so the spot is that far ahead */w:14,/** m the lens goes over / under the bike's own height at most */over:2.4,under:1.2,/** of the way behind and the way ahead the higher one counts this much more (the lens stays clear of the slope it comes down), m: how softly it changes over */up:.5,mix:.3,/** m: one place on the way counts no more than this (a cliff, a roof) */step:4,/** 1/s: off the ground what is left goes away at this rate */air:6} as const;
const cap=(d:number)=>{const l=d>0?RIDE_SOFT.over:RIDE_SOFT.under;return l*Math.tanh(d/l);};
export function createRideSoft(){
 let y=0,v=0,was=NaN;
 return {
  /** m to add to the lens over a bike at height h. on = on wheels, on the ground, in the cove; vx, vz = m/s on the way. */
  update(dt:number,on:boolean,x:number,z:number,h:number,vx:number,vz:number,ground:(x:number,z:number)=>number):number{
   const S=RIDE_SOFT;if(!(Math.abs(h-was)<3)){y=h;v=0;}/* the first frame, a teleport */
   const dh=h-was;was=h;
   if(!on){const o=(y-(h-dh))*Math.exp(-S.air*dt);y=Math.abs(o)<1e-3||!(o===o)?h:h+o;v=0;return y===h?0:cap(y-h);}
   if(!(dt>0))return y===h?0:cap(y-h);
   let want=h;
   if(vx*vx+vz*vz>1){const g=ground(x,z),lead=2/S.w,at=(q:number)=>Math.max(-S.step,Math.min(S.step,ground(x+vx*q,z+vz*q)-g));let back=at(lead)*.5,fore=back,all=.5;
    for(let i=1;i<=S.n;i++){const t=S.reach*i/S.n,k=1-i/(S.n+1);all+=k;back+=k*at(lead-t);fore+=k*at(lead+t);}
    back/=all;fore/=all;const d=(back-fore)/2;want+=(back+fore)/2+S.up*(Math.sqrt(d*d+S.mix*S.mix)-S.mix);}
   const e=Math.exp(-S.w*dt),o=y-want,b=v+S.w*o;y=want+(o+b*dt)*e;v=(v-b*S.w*dt)*e;/* exact for any frame time */
   if(want===h&&Math.abs(y-h)<1e-4&&Math.abs(v)<1e-3){y=h;v=0;return 0;}
   return cap(y-h);}};
}
