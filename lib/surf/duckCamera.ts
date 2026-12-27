/**
 * The lens in a duck dive. Until it dives it is rideCamera.ts's own lens; then it slides under behind the surfer, looks out and up at the wave rolling over
 * both of you, and comes up on the back of the wave. Pure numbers (node tests it).
 *
 * The lens is always clearly on ONE side of the water: `under` says which. It never rests on the line, so the surface never cuts the picture in two. The
 * moment it changes sides a wash of water and bubbles runs over the glass (`veil`: 0 clear .. 1 all covered); behind it the lens steps across.
 */
import {goneOf} from './duckSim';
import {dOfZ,sideView} from './waveShape';
import type {RideSim} from './rideSim';
type State=RideSim['state'];
type View={x:number;y:number;z:number;lx:number;ly:number;lz:number;fov:number;roll:number;first:number};
const mix=(a:number,b:number,k:number)=>a+(b-a)*k,ease=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
export const DUCK_LENS={/** Nearest to the water from above and from below (m). */air:.32,wet:.36,/** The wash: seconds to cover, seconds to clear going down and coming up. */cover:.10,down:.42,up:.55,/** the water line crosses the glass */line:.26} as const;
const view=[0,0,0,0];
/** Highest and lowest water within reach of the lens. */
export function waterAt(x:number,z:number,S:Pick<State,'spec'|'waveTime'>,out:{top:number;low:number}){const H=S.spec.H,D=dOfZ(z,S.waveTime,S.spec);let top=-9,low=9;for(let k=0;k<=34;k++){sideView(D,k/34,S.spec,view);const near=Math.abs(view[0]*H-x);if(near<.32*H+.3){top=Math.max(top,view[1]*H);low=Math.min(low,view[1]*H);}}out.top=top<-8?0:top;out.low=low>8?0:low;return out;}
export function createDuckCamera(){
 const w={top:0,low:0};let k=0,under=false,veil=0,phase:0|1|2=0,way=1,from=0,ez=0,look=0,held=0;const seen=[1,0,0,0];/* where the lens looked in the last picture, and whether that counts */const eye=[0,0,0,1,0,0];/* your own eyes when you went down: place from the board, direction */
 const L={/** 0..1 on its way under. */get k(){return k;},get under(){return under;},/** 0..1 how much of the glass is washed over; `clearing` = it is running off again; `way` 1 down, -1 up. */get veil(){return veil;},get clearing(){return phase===2;},get way(){return way;},/** The water line after the change of sides, 0..1 (duckGlass.ts). */get line(){return phase===2?Math.min(1,from/DUCK_LENS.line):1;},
  /** Changes `C` in place. `floor` = height of the sea floor (negative). `ready` = the underwater picture is built; until then the lens stays above. */
  update(C:View,S:State,dt:number,aspect:number,reduced:boolean,floor:number,ready:boolean){
   const K=S.duck,H=S.spec.H,dir=S.spec.dir,tall=aspect<.8,P=S.pos,duck=S.phase==='duck',gone=goneOf(H);
   const clear=C0x(S)<gone*.75||C0x(S)>3.4*H||!duck&&S.phase!=='sit';// is the lens itself behind the wave (or the wave far off)?
   if(duck)held=1;else held=Math.max(0,held-dt/.8);
   if(!duck&&held<=0){const m=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1);eye[0]=C.x-P.x;eye[1]=C.y-P.y;eye[2]=C.z-P.z;eye[3]=(C.lx-C.x)*m;eye[4]=(C.ly-C.y)*m;eye[5]=(C.lz-C.z)*m;}
   const want=ready&&duck&&(K.t>.20&&K.rise<0||under&&(!clear||K.rolled>.2||K.rise>=0&&K.rise<.18))||under&&phase===0&&!clear&&S.phase==='sit'&&S.pt<2.5?1:0;
   k=Math.max(0,Math.min(1,k+(want>k?dt/.68:-dt/(under?.62:.9))));if(!under&&k<=0&&phase===0&&(held<=0||C.first<=0)){veil=0;seen[3]=0;return L;}
   if(!seen[3]){const l=1/(Math.hypot(C.lx-C.x,C.ly-C.y,C.lz-C.z)||1);seen[0]=(C.lx-C.x)*l;seen[1]=(C.ly-C.y)*l;seen[2]=(C.lz-C.z)*l;seen[3]=1;}
   const e=ease(k);look+=((K.over)-look)*(1-Math.exp(-dt*5));
   // under: a little below and behind, on the side where the wave is still clean, so the breaking part rolls across the picture
   const back=(tall?3.5:3.2)+.10*H,ux=P.x+back,uz=P.z+dir*(tall?.85:1.7),deep=duck?-K.deep:Math.min(P.y,-K.deep),uy=Math.max(floor+.75,mix(P.y,deep,.65)-(tall?.42:.30)-.22*look);
   ez+=(dir*(tall?.35:.9)-ez)*(1-Math.exp(-dt*3));
   // looks past the surfer at the belly of the wave, and up after it as it passes
   const ax=P.x-3.2,ay=Math.max(P.y,-K.deep-.1)+(tall?.55:.42)+(reduced?.35:.95)*look*(tall?1:.75),az=P.z-ez*1.5;
   // Through your own eyes nothing swings round (owner, Dec 23): the lens stays in your head, goes down with you and keeps its direction.
   const own=C.first*ease(held),flat=1/(Math.hypot(eye[3],eye[5])||1);
   let x=mix(mix(C.x,ux,e),P.x+eye[0]+eye[3]*flat*1.0*e,own),y=mix(mix(C.y,uy,e),P.y+mix(eye[1],.5,e),own),z=mix(mix(C.z,uz,e),P.z+eye[2]+eye[5]*flat*1.0*e,own);waterAt(x,z,S,w);
   // which side of the water, and the wash that hides the step across
   if(phase===0){if(!under&&want&&(y<w.top+.75||k>.62)){phase=1;way=1;from=0;}else if(under&&!want&&(y>w.low-.75||k<.45)){phase=1;way=-1;from=0;}}
   if(phase===1){
    // The previous side must have been drawn with at least half the cover so duckHost could save it, even after a long frame.
    const saved=veil>=.5;from+=dt;veil=Math.min(1,from/DUCK_LENS.cover);if(veil>=1&&saved){under=way>0;phase=2;from=0;}}
   else if(phase===2){from+=dt;const long=way>0?DUCK_LENS.down:DUCK_LENS.up;veil=Math.max(0,1-from/long);if(veil<=0)phase=0;}else veil=0;
   if(under)y=Math.max(floor+.6,Math.min(y,Math.min(0,w.low)-DUCK_LENS.wet));else y=Math.max(y,w.top+DUCK_LENS.air);
   const bx=C.lx-C.x,by=C.ly-C.y,bz=C.lz-C.z;let vx=ax-x,vy=ay-y,vz=az-z;const n=1/Math.hypot(vx,vy,vz),o=e*(1-own);vx=mix(bx,vx*n,o);vy=mix(by,vy*n,o);vz=mix(bz,vz*n,o);vx=mix(vx,eye[3],own);vy=mix(vy,eye[4],own);vz=mix(vz,eye[5],own);let m=1/(Math.hypot(vx,vy,vz)||1);vx*=m;vy*=m;vz*=m;m=1;
   // still over the water and nothing washed over the glass: the look comes round, it does not whip
   if(seen[3]&&!under){const turn=Math.acos(Math.max(-1,Math.min(1,vx*seen[0]+vy*seen[1]+vz*seen[2]))),most=(.98+16*veil**4)*dt;if(turn>most){const f=most/turn;vx=seen[0]+(vx-seen[0])*f;vy=seen[1]+(vy-seen[1])*f;vz=seen[2]+(vz-seen[2])*f;m=1/Math.hypot(vx,vy,vz);}}
   seen[0]=vx*m;seen[1]=vy*m;seen[2]=vz*m;seen[3]=1;
   C.x=x;C.y=y;C.z=z;C.lx=x+vx*m;C.ly=y+vy*m;C.lz=z+vz*m;C.fov=mix(C.fov,(tall?74:58)+(reduced?0:5*look),o);
   if(!reduced)C.roll=mix(C.roll,dir*(.05*look*Math.sin(K.t*5.1)+.09*K.rolled*Math.sin(K.t*6.3)),o);
   return L;},
  reset(){seen[3]=0;k=veil=look=held=0;under=false;phase=0;}};
 /** Where the lens is when it is down there. */
 const C0x=(S:State)=>S.pos.x+3.5+.1*S.spec.H;
 return L;
}
export type DuckCamera=ReturnType<typeof createDuckCamera>;
