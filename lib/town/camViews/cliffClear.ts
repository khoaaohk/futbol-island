/** CLIFF-CAM (Jan 1 2027; owner, on Hidden Beach: "in this area, certain camera angles block the player"). Original and Close stand 42 m / 21 m off in a fixed
 *  direction, whatever the ground does: at the foot of a cliff that is over the clifftop, and the edge hid the player completely. Behind you has its own arm
 *  (oneArm.ts), which comes in and leaves out what is behind the player's back; Eye level is the head. So this is the one rule for the two far views:
 *   - the line from the lens to the player's chest is held against the bare ground (the raised town, the hills, the west's rock with its arch);
 *   - free, as anywhere on level land: not one number changes;
 *   - else the lens goes up round the player, in its own direction, just over the edge, and the steeper it gets the nearer it comes in (any point of a free line
 *     is free). A rim passing under a 42 m line leaves the free part 30 m shorter in one step; the angle over the rim grows evenly. Only where no angle is free
 *     (right at a wall, under the arch) it stands on the player's side of the rock, as far out as there is room;
 *   - quick in (and a moment ahead of the way the player goes), slowly out after a rest. The view's heading never turns, so neither does the steering; the
 *     player stays where they were in the picture.
 *  Pure (no three.js, no clock, no garbage). The ground is read on grids, each corner once: nothing while the player stands, a few a frame while they move. */
export type Hill={/** the top of the bare ground (m), rock included, whoever asks */top(x:number,z:number):number;/** the underside of rock that hangs over there (the arch); NaN = solid down */belly(x:number,z:number):number};
type Pose={x:number;y:number;z:number;lx:number;ly:number;lz:number};
export const CLIFF={/** the point that must be seen (m over the feet) */chest:1,/** the steepest look down (rad) */max:82*Math.PI/180,/** the steepest lens stands this share of its own distance off, at least `least` m */in:.3,least:8,/** under rock / at a wall: a line this long (share, m) is good enough */ok:.3,okM:6,/** the player this far under the middle of the picture at most (rad; half of it is 20 deg) */sink:12*Math.PI/180,/** the lens is never nearer than this (m) */room:3.2,
 /** the line's clearance over the ground: m at the player, more a metre of the way, at most; off a wall or a ceiling */clear:.06,grow:.06,most:.55,off:.35,
 /** looks this far ahead (s); 1/s in, in while hidden, out; s of rest before it goes out */ahead:.35,rate:7,rush:15,/** Behind you: s hidden before it goes up, 1/s */wait:.5,soft:5,out:1.7,hold:.6,
 /** new corners of ground a frame */miss:8,/** flying faster than this (m/s): the plain view */fly:12} as const;
const N=64,LV=4,STEP=[.5,1,2,4],hk=new Int32Array(N*N*LV).fill(-1),ht=new Float32Array(N*N*LV),hb=new Float32Array(N*N*LV);let left=0,src:Hill|null=null;
const U=new Float64Array(64),T=new Float64Array(64),C=new Float64Array(64);let n=0;
/** the corner's slot; -1 = not read yet and no reading left this frame */
function corner(ix:number,iz:number,l:number){const k=(ix+4096)*8192+iz+4096,j=l*N*N+(ix&N-1)*N+(iz&N-1);if(hk[j]===k)return j;if(left<=0)return -1;left--;hk[j]=k;const x=ix*STEP[l],z=iz*STEP[l];ht[j]=src!.top(x,z);hb[j]=src!.belly(x,z);return j;}
/** the highest ground along the line, on the 4 m grid: all that level land costs (99 = not read yet) */
function peak(px:number,pz:number,ux:number,uz:number,D:number){let m=-99;for(let u=0;;u+=4){if(u>D)u=D;const i=Math.floor((px+ux*u)/4),j=Math.floor((pz+uz*u)/4);for(let q=0;q<4;q++){const c=corner(i+(q&1),j+(q>>1),3),h=c<0?99:ht[c];if(h>m)m=h;}if(u>=D)return m;}}
/** the ground along the line: distance, top, underside (NaN = solid) */
function profile(px:number,pz:number,ux:number,uz:number,D:number,plain=false){n=0;for(let u=.5;u<=D&&n<64;u+=u<4?.5:u<16?1:2){const l=u<4?0:u<16?1:2,s=STEP[l],x=(px+ux*u)/s,z=(pz+uz*u)/s,i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j,p=corner(i,j,l),q=corner(i+1,j,l),r=corner(i,j+1,l),t=corner(i+1,j+1,l);if(p<0||q<0||r<0||t<0)continue;
  const c=a<.5?b<.5?p:r:b<.5?q:t,o=ht[c]-3,w=ht[p]>o&&hb[p]!==hb[p]||ht[q]>o&&hb[q]!==hb[q]||ht[r]>o&&hb[r]!==hb[r]||ht[t]>o&&hb[t]!==hb[t]?NaN/* the arch's leg begins here */:hb[c];U[n]=u;C[n]=w;const hi=Math.max(ht[p],ht[q],ht[r],ht[t]),v=(ht[p]*(1-a)+ht[q]*a)*(1-b)+(ht[r]*(1-a)+ht[t]*a)*b,k=Math.min(1,Math.max(0,(hi-Math.min(ht[p],ht[q],ht[r],ht[t]))/s-1.5));
  T[n++]=w===w?ht[c]:plain?v:v+(hi-v)*k/* beside an upright side: its full height */;}
 for(let i=0;i<n;i++)if(C[i]===C[i]&&(i&&T[i-1]>C[i]&&C[i-1]!==C[i-1]||i<n-1&&T[i+1]>C[i]&&C[i+1]!==C[i+1]))T[i]+=1e3;for(let i=0;i<n;i++)if(T[i]>500){T[i]-=1e3;C[i]=NaN;}/* the leg leans out under there */
 if(!plain)/* an upright side is a ramp one step wide on a grid: its full height stands where it begins (not in the player) */for(let i=1;i<n-1;i++)if(T[i+1]>T[i]&&C[i+1]!==C[i+1])T[i]=T[i+1];}
/** how far (m along the line, at most `most`) one sees from the chest (height y) up at angle e */
function free(y:number,e:number,most:number){const t=Math.tan(e),c=Math.cos(e);let u0=0,d0=1;for(let i=0,end=false;i<n&&!end;i++){let u=U[i];if(u>=most*c){u=most*c;end=true;/* the lens itself */}const h=y+u*t;const over=h-T[i]-Math.min(CLIFF.most,CLIFF.clear+CLIFF.grow*u),w=C[i],d=w===w?Math.max(over,w-CLIFF.off-h):over;
  if(d<0)return Math.max(.6,(u0+(u-u0)*d0/(d0-d)-CLIFF.off*.5)/c);u0=u;d0=Math.max(d,1e-3);}return most;}
export type CliffS={/** rad over the view's own angle, its speed; share of its own distance, its speed */e:number;ev:number;k:number;kv:number;/** s since it last went in */rest:number;px:number;py:number;pz:number;vx:number;vz:number;/** for tests: wanted now */we:number;wk:number;/** s hidden (Behind you) */wait:number;/** 0..1: a hill is near */low:number};
export const newCliff=():CliffS=>({e:0,ev:0,k:1,kv:0,rest:9,px:NaN,py:0,pz:0,vx:0,vz:0,we:0,wk:1,wait:0,low:0});
let wE=0,wK=1,near=false;
function want(px:number,y:number,pz:number,ux:number,uz:number,e0:number,L:number,cut:number){wE=0;wK=1;near=false;const D0=L*Math.cos(e0),top=peak(px,pz,ux,uz,D0);if(top<=y-.3)return;near=true;/* ground that high cannot reach the line farther out than this */
 const D=Math.min(D0,Math.max(8,(top+2-y)/Math.tan(Math.max(.2,e0))+4));{const l=cut>0?Math.min(L,cut/Math.cos(e0)):L;profile(px,pz,ux,uz,D,cut>=0);if(free(y,e0,l)>=l)return;if(cut>=0)profile(px,pz,ux,uz,D);}
 const span=Math.max(0,CLIFF.max-e0),close=Math.min(L,Math.max(CLIFF.least,CLIFF.in*L)),len=(s:number)=>L+(close-L)*s,at=(s:number)=>free(y,e0+span*s,len(s))>=len(s),Q=12;
 for(let i=1;i<=Q;i++)if(at(i/Q)){let a=(i-1)/Q,b=i/Q;for(let q=0;q<6;q++){const m=(a+b)/2;if(at(m))b=m;else a=m;}wE=span*b;wK=len(b)/L;return;}
 /* no angle is free: on the player's side of the rock, the flattest with room enough, else the one with most */
 const good=Math.min(L,Math.max(CLIFF.okM,CLIFF.ok*L));let best=0,bs=1;for(let i=0;i<=Q;i++){const f=Math.min(len(i/Q),free(y,e0+span*i/Q,L));if(f>best+.05&&f>1){best=f;bs=i/Q;}if(f>=good)break;}wE=span*bs;wK=Math.min(1,Math.max(CLIFF.room,best)/L);}
const spring=(v:number,sp:number,to:number,o:number,d:number)=>{const b=sp+o*(v-to),e=Math.exp(-o*d);OUT=to+(v-to+b*d)*e;return (sp-b*o*d)*e;};let OUT=0;
/** One drawn frame: moves P (lens and look point) where ground is in the way; true = moved. fast = no help wanted (a flight at speed) */
export function cliffClear(P:Pose,s:CliffS,hill:Hill,px:number,py:number,pz:number,dt:number,snap:boolean,fast=false,/** Behind you: m from the player beyond which nothing is drawn (0 = all is). Its own arm does nearly everything; this is for who stands there hidden all the same: after `wait` s, softly, and never while passing by. -1 = a far view */cut=-1,chest:number=CLIFF.chest){
 const y=py+chest,dx=P.x-px,dy=P.y-y,dz=P.z-pz,hd=Math.hypot(dx,dz),L=Math.hypot(hd,dy);if(!(hd>.5)||!(dy>0)){/* a lens under a low roof */s.e=s.ev=s.kv=0;s.k=1;s.px=px;s.py=py;s.pz=pz;return false;}
 if(src!==hill){src=hill;hk.fill(-1);}snap=snap||s.px!==s.px||!(Math.hypot(px-s.px,pz-s.pz)<=4+Math.hypot(s.vx,s.vz)*dt*2);const d=Math.min(dt,.1);
 if(snap)s.vx=s.vz=0;else if(dt>0){const a=1-Math.exp(-dt/.12);s.vx+=((px-s.px)/dt-s.vx)*a;s.vz+=((pz-s.pz)/dt-s.vz)*a;}s.px=px;s.py=py;s.pz=pz;
 left=snap?1e9:CLIFF.miss;const ux=dx/hd,uz=dz/hd,e0=Math.atan2(dy,hd);let we=0,wk=1,hid=false,up=false;
 if(!fast){want(px,y,pz,ux,uz,e0,L,cut);we=wE;wk=wK;up=near;
  if(cut>=0){s.wait=we||wk<1?s.wait+d:0;if(!snap&&s.wait<CLIFF.wait&&!s.e&&s.k===1){we=0;wk=1;}}else if(!snap&&Math.hypot(s.vx,s.vz)>.5){want(px+s.vx*CLIFF.ahead,y,pz+s.vz*CLIFF.ahead,ux,uz,e0,L,cut);we=Math.max(we,wE);wk=Math.min(wk,wK);}}
 s.we=we;s.wk=wk;
 if(snap){s.e=we;s.k=wk;s.ev=s.kv=0;s.rest=9;}
 else if(s.e||s.k<1||we||wk<1){const into=we>s.e+1e-3||wk<s.k-1e-3;if(into)s.rest=0;else s.rest+=d;
  if(into&&cut<0){profile(px,pz,ux,uz,L*Math.cos(e0),true);hid=free(y,e0+s.e,L*s.k)<L*s.k-.05;}
  const o=into?cut>=0?CLIFF.soft:hid?CLIFF.rush:CLIFF.rate:CLIFF.out,go=into||s.rest>=CLIFF.hold;
  s.ev=spring(s.e,s.ev,we>s.e||go?we:s.e,we>s.e?o:CLIFF.out,d);s.e=OUT;s.kv=spring(s.k,s.kv,wk<s.k||go?wk:s.k,wk<s.k?o:CLIFF.out,d);s.k=Math.max(Math.min(1,CLIFF.room/L),Math.min(1,OUT));
  if(!we&&s.e<1e-3&&Math.abs(s.ev)<1e-2){s.e=0;s.ev=0;}if(wk===1&&s.k>1-1e-3&&Math.abs(s.kv)<1e-2){s.k=1;s.kv=0;}}
 /* Summit's own rule (summitIsle.ts) lifts Original's lens beside the hill and leaves the look: the player went out of the bottom of the picture */
 if(cut<0){s.low=snap?up?1:0:s.low+((up?1:0)-s.low)*(1-Math.exp(-3*d));if(!up&&s.low<1e-3)s.low=0;}const plain=!s.e&&s.k===1,p0=Math.atan2(P.ly-P.y,Math.hypot(P.lx-P.x,P.lz-P.z)),sink=cut<0?Math.max(0,p0+e0-CLIFF.sink)*s.low:0;if(plain&&!(sink>0))return false;
 const e=Math.min(CLIFF.max,e0+Math.max(0,s.e));let l=L*s.k;
 /* never in the rock: the lens itself may not stand under a top (and over an underside) */
 {const c=Math.cos(e),u=l*c,X=px+ux*u,Z=pz+uz*u,Y=y+l*Math.sin(e),j=corner(Math.round(X/.5),Math.round(Z/.5),0);if(j>=0&&Y<ht[j]+.3&&!(Y<hb[j]-.2)){profile(px,pz,ux,uz,u+1);const f=free(y,e,l);if(f<l){l=Math.max(CLIFF.room,f);s.k=l/L;s.kv=Math.min(0,s.kv);}}}
 const fx=P.lx-P.x,fz=P.lz-P.z,fh=Math.hypot(fx,fz)||1,p=Math.max(-1.53,p0-sink-(e-e0)),q=10;
 P.x=px+ux*l*Math.cos(e);P.z=pz+uz*l*Math.cos(e);P.y=y+l*Math.sin(e);P.lx=P.x+fx/fh*q*Math.cos(p);P.lz=P.z+fz/fh*q*Math.cos(p);P.ly=P.y+q*Math.sin(p);return true;}
