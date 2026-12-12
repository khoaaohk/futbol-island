// stadium-fix14 (owner J, Dec 12: "fix this stadium glow"): inside the bowl the far end dissolved into the sky's colour. Cause: the
// island's horizon haze (lib/graphics/horizonHaze.ts) fades from 0.68 of the camera's far plane to the far plane; the seat view pulls
// the far plane in to SEAT_FAR 175 m (stadiumSit.ts, heat), so the haze started ~119 m out: the far stand (120-190 m from a low row)
// sat in the haze band, at sunset a flat orange. Fix, switch-on only and with no new program: while the player is INSIDE the bowl the
// fog's near distance reads as at least (far - CLEAR_TAIL) (only the last metres before the far plane still soften), eased over ~0.5 s
// on entering / leaving; outside nothing changes (the getter passes the haze's own value through). Lives in the lazy bowl chunk:
// horizonHaze.ts (first load) is untouched.
import type {Fog} from 'three';
/* stadium-corners: and never nearer than BOWL_CRISP (the bowl's corner-to-corner diagonal + margin) while the far plane allows it: from every
   seat (far = stadiumSit S2_SEAT_FAR 260) and pitch-side spot the whole bowl is crisp */
const CLEAR_TAIL=14,EASE_MS=500,BOWL_CRISP=235;
type Hooked={fog:Fog;near:number};let hooked:Hooked|null=null,k=0,want=0,last=0;
/** Per frame from the bowl's update: `inside` = the player is inside the bowl (mount.ts view 'inside'). */
export function s2BowlHaze(fog:unknown,inside:boolean,now:number){
 want=inside?1:0;const dt=last?Math.min(100,now-last):16;last=now;k+=Math.sign(want-k)*Math.min(Math.abs(want-k),dt/EASE_MS);
 const f=fog as Fog|null;if(!f||!(f as {isFog?:boolean}).isFog){if(hooked)unhook();return;}
 if(hooked&&hooked.fog!==f)unhook();
 if(k>0&&!hooked){const h:Hooked={fog:f,near:f.near};hooked=h;
  Object.defineProperty(f,'near',{configurable:true,enumerable:true,get(){const clear=Math.max(h.near,Math.min(h.fog.far-2,Math.max(h.fog.far-CLEAR_TAIL,BOWL_CRISP)));return h.near+(clear-h.near)*k;},set(v:number){h.near=v;}});}
 else if(k<=0&&hooked)unhook();}
function unhook(){if(!hooked)return;const {fog,near}=hooked;delete (fog as {near?:number}).near;fog.near=near;hooked=null;}
