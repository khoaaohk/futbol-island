import * as T from 'three';
import {CAMERA_RIDE} from './boatMotion';

/**
 * The low shoreline camera for live fishing (docs/fishing.md, framing reference docs/fishing-visuals-ref.png).
 * Camera-only framing adjustment; fishing visuals do not move this camera. Applied by Town.tsx right after the follow camera
 * (like vending.applyCamera); idle cost when not fishing: one early return.
 *
 * Framing target: from out over the water and off to one side, looking back at the angler. Landscape/desktop: the angler
 * sits in the upper-left third, the float is clear in the lower half, water fills the bottom. Portrait phones look more
 * straight back along the line (and from further) so the angler and the float both fit between the HUD elements.
 */
const easeInOut=(t:number)=>t<.5?2*t*t:1-(-2*t+2)**2/2;
export const CAMERA_IN_S=.9,CAMERA_OUT_S=.8;
/** The Rare / Legendary close-up's distance from the held catch (m). */
export const CLOSE_M=3.4;
type P={x:number;z:number};

export function createFishingCamera(){
 let rideTarget=0,rideY=0,t=0,dir:0|1|-1=0,arrived:(()=>void)|null=null,aspect=0,shot={stand:{x:0,z:0} as P,d:{x:0,z:1} as P,D:6},nudge:{lift?:number;out?:number;look?:number}={},high=0,land:((x:number,z:number)=>number)|null=null;
 const pos=new T.Vector3(),look=new T.Vector3(),follow=new T.Vector3(),mix=new T.Vector3(),viewDir=new T.Vector3(-16,-23,-33).normalize();
 const oFrom=new T.Vector3(),oTo=new T.Vector3(),v=new T.Vector3(),fwd=new T.Vector3(0,0,1),qa=new T.Quaternion(),qb=new T.Quaternion();
 // Nov 14 2026 look-and-feel pass (fishingSpectacle.ts): the bite's small nudge toward the float, and the Rare / Legendary close-up.
 let kickAge=9,kickPower=0;const spot=new T.Vector3(),spotLook=new T.Vector3(),camTo=new T.Vector3();let spotW=0;
 const kickOff=()=>kickAge<.4?kickPower*.32*Math.exp(-kickAge*9)*Math.sin(Math.min(1,kickAge/.05)*Math.PI/2):0;
 function aim(a:number){
  aspect=a;const {stand,d,D}=shot,side={x:-d.z,z:d.x},k=T.MathUtils.clamp(a,.4,1.6),portrait=Math.max(0,1-k);
  const out=D*.75+4.5+portrait*(D*1.1+5)+(nudge.out??0),across=(D*.45+2.6)*T.MathUtils.clamp((k-.5)*2,0,1),lift=3.1+D*.1+portrait*2.2+(nudge.lift??0),f=.45-portrait*.12+portrait*(nudge.lift??0)*.14;
  look.set(stand.x+d.x*D*f,.25+portrait*.3+(nudge.look??0)*(1-portrait),stand.z+d.z*D*f);
  pos.set(look.x+d.x*out+side.x*across,lift,look.z+d.z*out+side.z*across);
  // ?hands=1, from a cliff or a bridge: further out and more from the side, between the feet and the sea, so the angler above and the float below are both in the picture
  if(high>1.5){const f2=.5,o2=out+high*(.55+portrait*1.1),a2=across+high*.75*(1-portrait);look.set(stand.x+d.x*D*f2,high*.5,stand.z+d.z*D*f2);pos.set(look.x+d.x*o2+side.x*a2,high*.62+lift*.55,look.z+d.z*o2+side.z*a2);if(land)swing(a);}
 }
 // A cliff or an arch may stand between that camera and the angler (Hidden Beach, the channel): a few other places round the same point are tried, and the
 // first with a free view of the angler, the float and the sides of the picture is taken. Once a cast, not a frame.
 const eye=new T.PerspectiveCamera(40,1,.1,500),from=new T.Vector3();
 const hidden=(x:number,y:number,z:number)=>{for(let i=0;i<36;i++){const k=i/36*.95;if(land!(eye.position.x+(x-eye.position.x)*k,eye.position.z+(z-eye.position.z)*k)>eye.position.y+(y-eye.position.y)*k-.3)return 1;}return 0;};
 function swing(a:number){const {stand,d,D}=shot;from.copy(pos).sub(look);let best=Infinity;eye.aspect=a;eye.updateProjectionMatrix();
  for(const up of [0,.35,.75,1.15])for(const near of [1,.8,.62])for(const turn of [0,.2,-.2,.4,-.4,.62,-.62,.9,-.9]){const c=Math.cos(turn),n=Math.sin(turn);eye.position.set(look.x+(from.x*c+from.z*n)*near,look.y+from.y*near+high*up,look.z+(from.z*c-from.x*n)*near);eye.lookAt(look);eye.updateMatrixWorld();
   let bad=Math.abs(turn)*.5+(1-near)*.6+up*.9;
   for(const [x,y,z,w] of [[stand.x,high+.9,stand.z,8],[stand.x+d.x*D,0,stand.z+d.z*D,5]] as const){v.set(x,y,z).project(eye);if(Math.abs(v.x)>.78||v.y>.73||v.y<-.86)bad+=20;bad+=w*2*hidden(x,y,z);}
   const r=eye.position.distanceTo(look)*Math.tan(Math.PI/9)*a,rx=eye.matrixWorld.elements[0],rz=eye.matrixWorld.elements[2];for(const s of [-.85,-.45,.45,.85])bad+=1.2*hidden(look.x+rx*r*s,look.y,look.z+rz*r*s);
   if(bad<best){best=bad;pos.copy(eye.position);}if(bad<.01)return;}}
 return {
  /** Ease in toward the shot for an angler at `stand` casting along `d` (unit) to distance `D`; `onArrive` fires once there. */
  begin(stand:P,d:P,D:number,onArrive?:()=>void,spotNudge:{lift?:number;out?:number;look?:number}={},/** m the angler stands over the water (?hands=1) */drop=0,/** height of the land, for a free view from a cliff */ground?:(x:number,z:number)=>number){high=drop;land=ground??null;shot={stand:{...stand},d:{...d},D};nudge=spotNudge;aim(aspect||1.6);dir=1;arrived=onArrive??null;},
  /** Where the shot stands and looks, for tests. */
  get shot(){return {pos,look};},
  /** Ease back to the normal follow camera. */
  end(){dir=-1;arrived=null;rideTarget=0;},
  /** Oct 15 2026 (the deep-sea boats ride the swell, ./boatMotion.ts): the deck's heave in metres. The shot follows CAMERA_RIDE of
   *  it, smoothed, and none of the tilt, so the view stays steady (never seasick); 0 on shore. */
  ride(heave:number){rideTarget=heave;},
  /** The bite's "now!" nudge: a quick dip toward the float that settles in ~0.35 s (none with reduced motion: apply skips it). */
  kick(power=1){kickAge=0;kickPower=power;},
  /** The close-up on a held Rare / Legendary catch: its world point and a weight 0..1 (null / 0 = the normal shot). */
  closeUp(c:{x:number;y:number;z:number;w:number}|null){spotW=c?Math.max(0,Math.min(1,c.w)):0;if(c)spot.set(c.x,c.y,c.z);},
  /** The nudge's current offset (m along the view) and the close-up weight, for tests. */
  get kickOffset(){return kickOff();},
  get closeUpWeight(){return spotW;},
  /** The camera's current ride offset (m), for tests. */
  get rideOffset(){return rideY;},
  get easing(){return dir!==0||t>0;},
  /** Fully on the fishing shot (not easing in or out): the island may freeze its background (lib/graphics/focusMode.ts). */
  get arrived(){return dir===1&&t>=1;},
  /** Blend the already-placed follow camera toward the shot (an orbit: focus, direction and distance are blended). */
  apply(camera:T.PerspectiveCamera,dt:number,reduced:boolean){
   if(dir===0&&t===0)return false;
   if(Math.abs(camera.aspect-aspect)>.01)aim(camera.aspect);
   const step=Math.min(dt,.05);t=reduced?(dir>=0?1:0):T.MathUtils.clamp(t+(dir>=0?step/CAMERA_IN_S:-step/CAMERA_OUT_S),0,1);
   const k=easeInOut(t),hit=viewDir.y<-1e-3?-camera.position.y/viewDir.y:40;follow.copy(camera.position).addScaledVector(viewDir,Math.min(hit,80));
   mix.lerpVectors(follow,look,k);oFrom.copy(camera.position).sub(follow);oTo.copy(pos).sub(look);const len=T.MathUtils.lerp(oFrom.length(),oTo.length(),k);
   qa.setFromUnitVectors(fwd,oFrom.normalize());qb.setFromUnitVectors(fwd,oTo.normalize());qa.slerp(qb,k);
   // The boat ride: a small, damped share of the heave on the shot (position and look move together: no tilt).
   rideY+=((reduced?0:rideTarget*CAMERA_RIDE)-rideY)*(reduced?1:1-Math.exp(-step*2.5));if(rideY!==0)mix.y+=rideY*k;
   camera.position.copy(mix).addScaledVector(v.copy(fwd).applyQuaternion(qa),len);
   // The bite nudge: the camera dips a few cm toward its look point (and a hair down), then settles. Not with reduced motion.
   if(reduced)kickAge=9;if(kickAge<.4){kickAge+=step;const o=kickOff();if(o>0){v.copy(mix).sub(camera.position).normalize();camera.position.addScaledVector(v,o*k);camera.position.y-=o*.25*k;}}
   // The close-up: the camera moves in to CLOSE_M from the held catch (a little above it), along its current line of sight, and looks at it.
   if(spotW>0&&!reduced){const w=spotW*k;camTo.copy(camera.position).sub(spot);const d=camTo.length()||1;camTo.multiplyScalar(CLOSE_M/d).add(spot);camTo.y=Math.max(camTo.y,spot.y+.45);
    camera.position.lerp(camTo,w);spotLook.copy(mix).lerp(spot,w);camera.lookAt(spotLook);}
   else camera.lookAt(mix);
   if(t>=1&&arrived){const fn=arrived;arrived=null;fn();}
   if(dir<0&&t<=0)dir=0;
   return true;
  },
 };
}
