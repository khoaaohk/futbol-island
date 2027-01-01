// How the ball and the mark in the goal look in a match I play in (owner Dec 29 2026: "easy to shoot and know where to shoot on goals"; the easy matches, lib/town/match/easyMatch.ts).
// The ball: white like my ring and my arrow, a small dark rim, and never under BALL_LOOK.px on the screen, so it is the first thing to find after me. It stays the field's own
// mesh (no extra draw): lib/town/fieldRuntime.ts calls `dress` once it has placed the ball, and the game itself never sees the bigger size. ballReset puts the plain ball back after I leave.
// The mark: `markRoom` says how big it may be, so it lies inside the goal mouth, never on a post, the bar or the line. In the lazy match chunk.
import * as T from 'three';
import {liveWorldX,liveWorldZ,type LiveVenue,venueFloor} from '../town/venues';
import {shotMouthX} from '../town/shotPlacement';
import {SHOT_AIM,aimAcross} from '../town/match/humanInputs';
import {EASY} from '../town/match/easyMatch';

/** `px`: the ball's width on the screen, at least (CSS px, rim included); `max`: never drawn more than this many times its size; `rim`: the dark edge (px); `front`: it is drawn over whatever stands
 *  less than this in front of it (m): I run up the screen, so my own legs would hide the ball at my feet. */
export const BALL_LOOK={px:15,max:2.1,radius:.19,rim:1.5,front:1.9} as const;

/** How much bigger the ball is drawn from `dist` m away (1 = as it is). `proj` = projectionMatrix.elements[5]. */
export function joinBallScale(dist:number,viewH:number,proj:number){
  const px=BALL_LOOK.radius*proj*viewH/Math.max(1,dist);
  return Math.min(BALL_LOOK.max,Math.max(1,BALL_LOOK.px/px));
}

export function createJoinBall(){
  const rim={value:.6},at=new T.Vector3();let mat:T.MeshBasicMaterial|null=null,viewH=844,aspect=0,base=1;
  const make=(map:T.Texture|null)=>{// unlit: white by day, at sunset and at night, like the rings; the cream of the texture brought up to white
    const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:true,toneMapped:false,fog:false});m.name='join-ball';m.color.setRGB(1,1.1,1.4,T.LinearSRGBColorSpace);
    m.onBeforeCompile=s=>{s.uniforms.uRim=rim;
      s.vertexShader='varying vec3 vJn;varying vec3 vJv;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvJn=normalMatrix*normal;vJv=-mvPosition.xyz;{vec4 near=projectionMatrix*vec4(mvPosition.xyz*(1.-'+BALL_LOOK.front.toFixed(2)+'/length(mvPosition.xyz)),1.);gl_Position.z=near.z/near.w*gl_Position.w;}');
      s.fragmentShader='uniform float uRim;varying vec3 vJn;varying vec3 vJv;\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec3 jn=normalize(vJn);diffuseColor.rgb=mix(vec3(.012,.045,.04),min(diffuseColor.rgb,vec3(1.))*(.74+.26*smoothstep(-.8,.35,jn.y)),smoothstep(uRim-.1,uRim+.05,dot(jn,normalize(vJv))));');};
    m.customProgramCacheKey=()=>'join-ball';return m;
  };
  return {
    /** After the field has placed its ball for this frame (its own look comes back each frame from ballReset: the fade in the net and the pop on the centre spot are kept). */
    dress(ball:T.Mesh,camera:T.Camera){
      if(!ball.visible)return;const was=ball.material as T.MeshStandardMaterial;if(!mat)mat=make(was.map);
      const a=(camera as T.PerspectiveCamera).aspect;if(a!==aspect){aspect=a;if(typeof innerHeight==='number')viewH=innerHeight||viewH;}
      at.copy(ball.position);if(ball.parent)at.y+=ball.parent.position.y;const proj=camera.projectionMatrix.elements[5]||1,dist=at.distanceTo(camera.position),k=joinBallScale(dist,viewH,proj);
      if((was as T.Material)!==mat){base=ball.scale.x;mat.opacity=was.opacity;ball.material=mat;}
      const edge=Math.max(.5,1-BALL_LOOK.rim/Math.max(3,BALL_LOOK.radius*k*proj*viewH/2/Math.max(1,dist)));rim.value=Math.sqrt(1-edge*edge);// the same thin edge at every size
      ball.scale.setScalar(base*k);ball.position.y+=BALL_LOOK.radius*(k-1);// it grows from the ground up
    },
    dispose(){mat?.dispose();mat=null;},
  };
}

/** Where my shot goes: the same share of the goal as the strike (aimAcross) and the same height, drawn where shotPlacement draws the ball crossing. `at` = that point,
 *  `mouth` = the four corners of the goal it has to stay inside (x y z each, in order). */
export function markSpot(fv:LiveVenue,gold:boolean,side:-1|1,at:Float32Array,mouth:Float32Array){
  const gy=gold?10:390,y0=venueFloor(fv),x=135+shotMouthX(135+side*EASY.shot.x*SHOT_AIM.goalHalf*aimAcross(EASY.shot.power),fv.goalWidth)/fv.width*250;
  at[0]=liveWorldX(fv,x,gy);at[1]=y0+.295+(fv.goalHeight-.545)*SHOT_AIM.mid;at[2]=liveWorldZ(fv,x,gy);
  for(let i=0;i<4;i++){const px=135+(i===0||i===3?-1:1)*fv.goalWidth/2/fv.width*250;mouth[i*3]=liveWorldX(fv,px,gy);mouth[i*3+1]=y0+(i<2?0:fv.goalHeight);mouth[i*3+2]=liveWorldZ(fv,px,gy);}
}
const V=new T.Vector3();let vx=0,vy=0,vd=0;
function seen(c:T.Camera,a:ArrayLike<number>,i:number){V.set(a[i],a[i+1],a[i+2]).applyMatrix4(c.matrixWorldInverse);vd=Math.max(.01,-V.z);vx=V.x/vd;vy=V.y/vd;}
/** The room round the mark (m, the radius of a disc that faces the camera): to the nearest edge of the goal mouth as the camera sees it. `mouth` = its four corners in order, x y z each. */
export function markRoom(camera:T.Camera,at:ArrayLike<number>,mouth:ArrayLike<number>){
  seen(camera,at,0);const deep=vd,x=vx,y=vy;let best=Infinity;seen(camera,mouth,9);let ax=vx,ay=vy;
  for(let i=0;i<12;i+=3){seen(camera,mouth,i);const dx=vx-ax,dy=vy-ay,l=Math.hypot(dx,dy);if(l>1e-6)best=Math.min(best,Math.abs(dx*(ay-y)-(ax-x)*dy)/l);ax=vx;ay=vy;}
  return best<Infinity?best*deep:0;
}
/** The mark's size when its room is the limit: it breathes inside the room and fills it when the shot is on its way. MARK_R = the ring's outer edge at size 1; MARK_POST = the post and a finger of air (m).
 *  `low`: the size it always has, for a goal seen almost from the side. */
export const MARK_R=.37,MARK_POST=.17;
export function markSize(want:number,room:number,armed:boolean,time:number,reduced:boolean,low=0){
  const cap=room>0?Math.max(.2,(room-MARK_POST)/MARK_R):Infinity;
  return Math.max(low,Math.min(want*(armed?1.18:reduced?1:1+.07*Math.sin(time*6)),cap*(armed?1:reduced?.92:.9+.05*Math.sin(time*6))));
}
