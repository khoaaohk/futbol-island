/**
 * How everybody lies on the open sea. Pure (tested in node), nothing allocated. The water is swellAt, exactly what is drawn: a board of two
 * metres rests on the chop at nose, tail and rails, its deck a hand's width over it.
 */
import {dOfZ,sideView,swellAt,type Sea,type SwellPoint,type Vec3Like} from './waveShape';
import type {RideSim} from './rideSim';
type State=RideSim['state'];
/** Sitting on the open sea (not on the wave, not under it). */
/** After a fall: how much deeper you still are than in the pose that comes up (its middle is 1.3 m down) while S.below runs out. */
export const sunkBy=(S:Pick<State,'below'>)=>S.below<=0?0:.75*Math.min(1,S.below/.48);
export const onOpenSea=(S:{phase:string;t:number})=>S.t<0&&(S.phase==='sit'||S.phase==='paddle'||S.phase==='back'||S.phase==='kickout');
const o:SwellPoint={y:0,sx:0,sz:0,D:0,k:0,v:0},L=.8,W=.22,/** slope of the wave at its last bit of back, and the way a board takes to come level behind it (m) */BACK_SLOPE=.0316,LET_GO=1.7;
const back=[0,0,0,0],front=[0,0,0,0];let endZ=NaN,endT=NaN,endOf:State['spec']|null=null;
/** Both edges of the wave at one place along the crest: once a picture for each board (all its points take those at its middle). */
const ends=(z:number,S:Pick<State,'waveTime'|'spec'>)=>{if(z===endZ&&S.waveTime===endT&&S.spec===endOf)return;endZ=z;endT=S.waveTime;endOf=S.spec;const D=dOfZ(z,S.waveTime,S.spec);sideView(D,0,S.spec,back);sideView(D,1,S.spec,front);};
/** Next to the wave the sea is not level yet: the wave's own edge stands a hand over it behind and a little under it in front, and the drawn water runs out from there (surfWave.ts, `fall`). Without it whoever sat
 *  there fell by 3 to 8 cm in one picture when the wave let go of them (up to 8 points of the picture, once a wave; owner, Dec 27 2026: "a small glitch at times"). */
const edgeTail=(x:number,z:number,S:Pick<State,'waveTime'|'spec'>)=>{const H=S.spec.H;if(Math.abs(x)>10*H)return 0;ends(z,S);const b=back[0]*H,f=front[0]*H;return x<=b?back[1]*H*Math.exp((x-b)/(1.2*H)):x>=f?front[1]*H*Math.exp((f-x)/(1.2*H)):(x-b<f-x?back:front)[1]*H/* the end of a board that still lies on the wave */;};
/** zc = the place along the crest whose edges count, the middle of the board. */
export const seaHeight=(x:number,z:number,S:Pick<State,'waveTime'|'spec'>,sea:Sea,zc=z)=>swellAt(x,z,S.waveTime,S.spec,sea,o).y+edgeTail(x,zc,S);
/** Waiting, the lens floats on the chop of its own place. How much of it counts comes and goes by and by: it was switched off in the one picture in which the foot of a wave reached you, and the whole picture
 *  dropped or rose by up to 4.5 cm (4 to 5 points) just as the wave came. */
export function createLensFloat(){let k=1;const waits=(p:string)=>p==='sit'||p==='paddle'||p==='back'||p==='kickout'||p==='duck';
 return{step(S:Pick<State,'phase'>,dt:number){k+=((waits(S.phase)?1:0)-k)*(1-Math.exp(-dt*2.2));},at:(x:number,z:number,S:Pick<State,'waveTime'|'spec'>,sea:Sea)=>k<.003?0:.7*k*swellAt(x,z,S.waveTime,S.spec,sea,o).y};}
/** Height and slope for somebody whose sim put them on a flat sea (y = 0: once per step). The slope is the one between nose and tail, rail and rail. */
export function floatOn(b:{pos:Vec3Like;normal:Vec3Like;nose?:Vec3Like},S:Pick<State,'waveTime'|'spec'>,sea:Sea){
 if(b.pos.y!==0)return;const {x,z}=b.pos;let fx=b.nose?.x??1,fz=b.nose?.z??0;const l=Math.hypot(fx,fz)||1;fx/=l;fz/=l;
 const y=seaHeight(x,z,S,sea),along=(seaHeight(x+fx*L,z+fz*L,S,sea,z)-seaHeight(x-fx*L,z-fz*L,S,sea,z))/(2*L),across=(seaHeight(x-fz*W,z+fx*W,S,sea,z)-seaHeight(x+fz*W,z-fx*W,S,sea,z))/(2*W);
 let sx=along*fx-across*fz;const sz=along*fz+across*fx,gone=back[0]*S.spec.H-x;if(gone>=0&&gone<LET_GO){const q=gone/LET_GO;sx+=(BACK_SLOPE-sx)*(1-q*q*(3-2*q));}/* the board was as steep as the back of the wave and lay level in the next picture: a nod of 2.5 degrees once a wave, plain to see through your own eyes and from the side. A board has a length: it comes level on its way over the edge */
 const m=1/Math.hypot(sx,1,sz);b.pos.y=y||1e-6;b.normal.x=-sx*m;b.normal.y=m;b.normal.z=-sz*m;}
/** How deep the board lies (1 = 5 cm below its resting place) and how far the nose stands up (rad), by what you do. The tail may dip, the deck stays dry. */
export function draught(S:Pick<State,'phase'|'pt'>){return S.phase==='air'||S.phase==='fall'||S.phase==='back'?0:S.phase==='sit'||S.phase==='kickout'&&S.pt>.6?.4:S.phase==='paddle'?.2:1;}
export const noseUp=(S:Pick<State,'phase'|'pt'>,sunk:number)=>S.phase==='sit'||S.phase==='kickout'&&S.pt>.6?.02:.055*sunk;
const ALONG=[.85,.5,.1,-.3,-.62,-.9],LOW=[.035,.032,.03,.03,.028,.012];
/** Metres the board has to come up along its own up so that its deck stays over the water everywhere but at the end of the tail. */
export function floatSeat(at:Vec3Like,f:Vec3Like,n:Vec3Like,deck:number,S:Pick<State,'waveTime'|'spec'>,sea:Sea){
 let need=0;const rx=n.y*f.z-n.z*f.y,ry=n.z*f.x-n.x*f.z,rz=n.x*f.y-n.y*f.x;
 for(let i=0;i<ALONG.length;i++)for(let s=-1;s<2;s+=2){const a=ALONG[i],r=s*.2,x=at.x+f.x*a+n.x*deck+rx*r,z=at.z+f.z*a+n.z*deck+rz*r;need=Math.max(need,seaHeight(x,z,S,sea,at.z)+LOW[i]-(at.y+f.y*a+n.y*deck+ry*r));}
 return Math.min(need/Math.max(.5,n.y),.4);}
