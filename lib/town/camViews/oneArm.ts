/** ONE-ARM (Dec 22 2026, owner: "issues when turning and the camera changes and is glitchy", walking and riding): Behind you on the ground,
 *  one single camera arm instead of the ladder of correctors in core.ts post() (spring arm, lift, sideways shift, held spot + swing, crane,
 *  side step, under-roof pose, turn-speed limiter, phone wall slide), which took over from each other in the middle of a turn.
 *  The rules, all of them:
 *   - the view ALWAYS looks along the player's heading and the lens is ALWAYS straight behind them: nothing here can turn the view;
 *   - free are the arm's LENGTH, and the lens's HEIGHT + pitch that follow from it (short arm = over the head and looking down, never at it);
 *   - only BIG things shorten the arm (a wall, a house, a train car, a steep hill); a post, lamp, sign, trunk, person never does; roofs,
 *     awnings and leaves lower the lens so that it stays under them;
 *   - it shortens BEFORE the wall is behind the player: for every direction they could have turned to in the next .8 s (at the hardest turn
 *     they can make) the arm must be able to get short enough in time at ONE.in m/s; it grows back slowly, after a rest.
 *  Pure (no three.js, no clock); core.ts owns the state and calls it once per drawn frame. tests/camviews-ride.cjs pins it. */
import type {ArmCtx,Box,Grid,Pose} from './core';
export const ONE={
 /** the lens keeps this far from a wall at rest (m); in the middle of a turn at least `thin`; less when the player touches it */gap:.4,thin:.12,
 /** m/s, m/s2: the arm shortens at most / grows at most this fast (from under `near` m: up to `outNear`: the lens waits where it is while the player walks away), grows only `hold` s after it last shortened */
 in:8.2,inAcc:110,out:2.4,outAcc:6,outNear:5,near:2.2,hold:.7,
 /** the hardest turn (rad/s, rad/s2, 1/s: core.ts CTL.a2) and how it is played ahead: n steps of dt s; lag = s until the arm is at speed (and half a frame) */w:3,acc:10.5,spring:18,n:8,dt:.1,lag:.045,/** 1/s: the way the player moves follows the heading (a ride slides on for a moment) */slide:5,
 /** where the sight line starts (m over the feet); a thing lower than `low` over the feet is looked over */head:1.6,low:1.75,
 /** a thing whose underside is higher than this over the feet is a roof (leaves: `leaf`): the lens goes under it, else it is a wall */over:1.8,leaf:1.6,
 /** the longest side of a small thing (m); small things in a row (a curved or turned wall made of pieces) are one big thing */big:2.6,
 /** the lens's height over the feet on a short arm, how much higher than its own height it may go for rising ground (m) */top:3.15,raise:.9,
 /** clearance under a roof / leaves, the slope at which the lens comes down toward it, the lowest it goes (m); m/s down / up again, up a hill */pad:.25,slope:.7,min:1.35,down:6,up:1.6,lift:6,hAcc:40,/** the look up / down follows at most this fast (rad/s, rad/s2) */nod:2.4,nodAcc:24,
 /** the steepest look down (rad); from where it bends toward it (rad); the chest (m over the feet) keeps its place in the picture until then */pitch:-55*Math.PI/180,soft:.5,chest:1.1,
 /** the lens nearer than this to the head (m): the body is hidden (core.ts NEAR_HIDE); under a low roof (lens lower than hideLow m) from hideFar, back at hideBack; the look then is the plain one */hide:.7,hideLow:2.45,hideFar:1.5,hideBack:1.75,
 /** a moving train's cars are seen this far ahead of themselves (s): the arm is short when they come by */train:.9,
 /** lens over the ground (m); the ground is read on a grid (2 m; 1 m on hills and roofs), at most `miss` new cells a frame */ground:.5,miss:5,
 /** a kerb or a step under the feet reaches the lens at this rate (per s) and never lags more than stepMax m */step:9,stepMax:.45,
} as const;
export type OneS={on:boolean;/** drawn: length, its speed, s since it last shortened, full length */r:number;v:number;rest:number;R:number;/** height offsets: roof (<= 0), hill (>= 0) and their speeds, kerb */y:number;yv:number;g:number;gv:number;e:number;/** the look down on top of the plain one (rad) and its speed */q:number;qv:number;
 px:number;py:number;pz:number;vx:number;vz:number;/** the body is hidden */hide:boolean;/** last frame, for the tests */goal:number;hard:number;cut:number};
export const newOne=():OneS=>({on:false,r:NaN,v:0,rest:9,R:0,y:0,yv:0,g:0,gv:0,e:0,q:0,qv:0,px:NaN,py:0,pz:0,vx:0,vz:0,hide:false,goal:NaN,hard:NaN,cut:0});
/* the big things and the roofs round the player, relative to the feet (reused arrays: no garbage per frame) */
const B:number[]=[],K:number[]=[];let bn=0,kn=0;const BW=8,KW=5;
const STATION=6;/* a station house has no height: core.ts STATION_TOP */
/* what a box is, found out once: its top, part of something big, only an outline (a turned house's square box: its wall pieces carry the shape) */
type Fact={top:number;big:boolean;hollow:boolean};const facts=new WeakMap<Box,Fact>();type Ob=Box&{/** a moving train's car: m/s */vx?:number;vz?:number;height?:number;cornerRadius?:number;name?:string;train?:boolean;stepAccess?:boolean};
const touch=(a:Box,b:Box)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+.3&&Math.abs(a.z-b.z)<(a.d+b.d)/2+.3;
function row(o:Box,g:Grid){const q=[o];let x0=o.x-o.w/2,x1=o.x+o.w/2,z0=o.z-o.d/2,z1=o.z+o.d/2;for(let i=0;i<q.length&&q.length<9;i++)for(const b of g.query(q[i].x,q[i].z,Math.max(q[i].w,q[i].d)/2+.3)){if(q.includes(b)||!touch(q[i],b))continue;q.push(b);x0=Math.min(x0,b.x-b.w/2);x1=Math.max(x1,b.x+b.w/2);z0=Math.min(z0,b.z-b.d/2);z1=Math.max(z1,b.z+b.d/2);if(Math.max(x1-x0,z1-z0)>=ONE.big)return true;}return false;}
function fact(o:Ob,ctx:ArmCtx,g:Grid,obs:boolean,fy:number):Fact{let f=facts.get(o);if(f)return f;const L=Math.max(o.w,o.d),m=Math.min(o.w,o.d);let top=o.top??(obs?o.height:undefined)??NaN,hollow=false;
 if(top!==top){if(!obs)top=fy+12;else{const s=ctx.ground;if(!s)top=fy+(m<2?1.1:2.4);else{const a=o.w/2+.6,b=o.d/2+.6,c=s(o.x,o.z),out=Math.max((s(o.x-a,o.z)+s(o.x+a,o.z))/2,(s(o.x,o.z-b)+s(o.x,o.z+b))/2);/* beside it, a slope evened out */top=c-out>.5?c:c+(o.train&&m>=2?STATION:c>1.5&&(o.cornerRadius??0)>=m*.49?m<3.5?2.8:.36*m+.1/* Summit's boulders: no height given; measured against SUMMIT_ROCK_SITES */:m<2?1.1:2.4);}}}
 if(!obs&&!o.name&&m>=4&&ctx.obs){const p=ctx.obs.query(o.x,o.z,L/2).filter(b=>Math.max(b.w,b.d)<=1.6&&Math.abs(b.x-o.x)<o.w/2&&Math.abs(b.z-o.z)<o.d/2);if(p.length>=5){hollow=true;for(const b of p)facts.set(b,{top,big:true,hollow:false});}}
 f={top,big:L>=ONE.big||row(o,g),hollow};facts.set(o,f);return f;}
/** the box as the arm sees it (tests, the survey): its top, or null = the arm does not see it (small, thin, an outline) */
export function oneSees(o:Box,ctx:ArmCtx,g:Grid,obs:boolean,fy:number){if(!obs&&seeThrough(o)||(o as Ob).stepAccess)return null;const f=fact(o,ctx,g,obs,fy);return f.big&&!f.hollow?f.top:null;}
const seeThrough=(o:Ob)=>!o.name&&Math.min(o.w,o.d)<=.15&&(o.top??99)-(o.floor??0)<=4.5;
const put=(o:Box,a:number,px:number,pz:number)=>{const i=kn++*KW;K[i]=o.x-o.w/2-px;K[i+1]=o.x+o.w/2-px;K[i+2]=o.z-o.d/2-pz;K[i+3]=o.z+o.d/2-pz;K[i+4]=a;};
function wall(o:Ob,top:number,px:number,py:number,pz:number,T=0){const i=bn++*BW,u=(o.vx??0)*T,v=(o.vz??0)*T,x0=o.x-o.w/2-px+Math.min(0,u),x1=o.x+o.w/2-px+Math.max(0,u),z0=o.z-o.d/2-pz+Math.min(0,v),z1=o.z+o.d/2-pz+Math.max(0,v),D=Math.hypot(Math.max(x0,0,-x1),Math.max(z0,0,-z1));
 B[i]=x0;B[i+1]=x1;B[i+2]=z0;B[i+3]=z1;B[i+4]=top-py;B[i+5]=Math.min(ONE.gap,D*.45);B[i+6]=Math.min(ONE.thin,D*.45);B[i+7]=T;if(!T&&(o.vx||o.vz))wall(o,top,px,py,pz,ONE.train);}
function gather(ctx:ArmCtx,px:number,py:number,pz:number,fy:number,q:number){bn=kn=0;const low=py+ONE.low;
 if(ctx.walls)for(const o of ctx.walls.query(px,pz,q) as Ob[]){if((o.top??99)<low||seeThrough(o))continue;const a=(o.floor??-50)-py;if(a>ONE.over){if(Math.max(o.w,o.d)>=1.2)put(o,a,px,pz);continue;}const f=fact(o,ctx,ctx.walls,false,fy);if(f.big&&!f.hollow&&f.top>=low)wall(o,f.top,px,py,pz);}
 if(ctx.roofs)for(const o of ctx.roofs.query(px,pz,q)){const a=(o.floor??-50)-py;if(a>ONE.over&&Math.max(o.w,o.d)>=1.2)put(o,a,px,pz);}
 if(ctx.canopy)for(const o of ctx.canopy.query(px,pz,q)){const a=(o.floor??-50)-py;if(a>1.5)put(o,Math.max(a,ONE.over),px,pz);}
 if(ctx.crowns)for(const o of ctx.crowns.query(px,pz,q)){const a=(o.floor??-50)-py,t=o.top??fy+7;if(t<low)continue;if(a>=ONE.leaf)put(o,a,px,pz);else if(Math.max(o.w,o.d)>=ONE.big)wall(o,t,px,py,pz);}
 if(ctx.obs)for(const o of ctx.obs.query(px,pz,q) as Ob[]){if(o.stepAccess||(o.top??o.height??99)<low)continue;const f=fact(o,ctx,ctx.obs,true,fy);if(f.big&&f.top>=low)wall(o,f.top,px,py,pz);}}
/** the arm's room straight behind the heading `h` for a player moved by (ox, oz): m from the player to the lens; y0 = the lens's height at the full arm R; g = which clearance (5 = at rest, 6 = in a turn); real = without what a moving train will cover next */
function room(ox:number,oz:number,h:number,R:number,y0:number,g:number,real=false){const sx=-Math.sin(h),sz=-Math.cos(h);let r=R;
 for(let i=0;i<bn;i++){const j=i*BW;if(real&&B[j+7])continue;const e=B[j+g],x0=B[j]-ox-e,x1=B[j+1]-ox+e,z0=B[j+2]-oz-e,z1=B[j+3]-oz+e;
  if(x0<0&&x1>0&&z0<0&&z1>0){/* in the box's outline (past the clearance, a turned thing's corner): free toward the near edge, short into it */
   const tx=sx>0?x1/sx:sx<0?x0/sx:99,tz=sz>0?z1/sz:sz<0?z0/sz:99,ex=Math.min(tx,tz);if(ex<.8)continue;const l=.35+Math.max(0,1.6-ex)/.8*(R-.35);if(l<r)r=l;continue;}
  let a=0,b=r+.6;if(sx>1e-9||sx<-1e-9){let u=x0/sx,v=x1/sx;if(u>v){const s=u;u=v;v=s;}if(u>a)a=u;if(v<b)b=v;}else if(x0>0||x1<0)continue;
  if(sz>1e-9||sz<-1e-9){let u=z0/sz,v=z1/sz;if(u>v){const s=u;u=v;v=s;}if(u>a)a=u;if(v<b)b=v;}else if(z0>0||z1<0)continue;
  if(a>b||a>=r)continue;
  /* a wall lower than the sight line to the full arm at its place is looked over (eased over .45 m of height) */
  const line=ONE.head+(y0-ONE.head)*a/R,f=Math.min(1,Math.max(0,(B[j+4]-line+.3)/.45));if(f<=0)continue;const l=a+(R-a)*(1-f);if(l<r)r=l;}
 return Math.max(.12,r);}
/** the spot (from the player) is in a wall */
function solid(x:number,z:number){for(let i=0;i<bn;i++){const j=i*BW;if(!B[j+7]&&x>B[j]&&x<B[j+1]&&z>B[j+2]&&z<B[j+3])return true;}return false;}
/** how high the lens may be (m over the feet) with the arm r long along `h`: under every roof / awning / crown between the head and the lens */
function lid(ox:number,oz:number,h:number,r:number){if(!kn)return 99;const sx=-Math.sin(h),sz=-Math.cos(h);let y=99;
 for(let t=1;t<=6;t++){const f=t/6,x=ox+sx*r*f,z=oz+sz*r*f;for(let i=0;i<kn;i++){const j=i*KW,dx=Math.max(K[j]-x,0,x-K[j+1]),dz=Math.max(K[j+2]-z,0,z-K[j+3]);if(dx>3||dz>3)continue;
   const l=ONE.head+(K[j+4]-ONE.pad+ONE.slope*Math.hypot(dx,dz)-ONE.head)/f;if(l<y)y=l;}}
 return y;}
/* the ground round the player on a coarse grid, each cell asked once (ground() is the dear part: 10 us on a Mac) */
const HN=1024,hk=new Float64Array(HN).fill(NaN),hv=new Float32Array(HN);let hc:ArmCtx|null=null,miss=0;
function cell(ctx:ArmCtx,ix:number,iz:number,lv:number,py:number){const k=((lv+64)*4096+ix+2048)*4096+iz+2048,j=(ix&31)<<5|iz&31;if(hk[j]===k)return hv[j];if(miss>=ONE.miss)return py;miss++;hk[j]=k;const c=lv?1:2;return hv[j]=ctx.ground!(ix*c,iz*c);}
function land(ctx:ArmCtx,x:number,z:number,lv:number,py:number){const c=lv?1:2,u=x/c,w=z/c,i=Math.floor(u),j=Math.floor(w),a=u-i,b=w-j;return (cell(ctx,i,j,lv,py)*(1-a)+cell(ctx,i+1,j,lv,py)*a)*(1-b)+(cell(ctx,i,j+1,lv,py)*(1-a)+cell(ctx,i+1,j+1,lv,py)*a)*b-py;}
/** how far the arm reaches before the ground behind would cover the lens, or the player, even with the lens lifted by ONE.raise (n samples); need = the height the lens needs there (m over the feet) */
let need=0;function hill(ctx:ArmCtx,ox:number,oz:number,h:number,R:number,y0:number,lv:number,py:number,n:number){const sx=-Math.sin(h),sz=-Math.cos(h),lim=y0+ONE.raise;let m=-9,p=-lim,q=0;need=0;
 for(let i=1;i<=n;i++){const u=R*i/n,g=land(ctx,ox+sx*u,oz+sz*u,lv,py);m=Math.max(m,(g+.05-ONE.head)/u);const w=Math.max(g+ONE.ground,ONE.head+m*u),e=w-lim;if(e>0){need=lim;return Math.max(.8,q+(u-q)*(-p)/(e-p));}need=w;p=e;q=u;}return R;}
const smooth=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
/** smooth minimum: exactly min(a, b) when they are k or more apart */
const smin=(a:number,b:number,k:number)=>{const d=Math.max(0,k-Math.abs(a-b))/k;return Math.min(a,b)-d*d*k*.25;};
/** one step of an offset toward its goal: at most dn / up m/s, starting and stopping softly: [value, speed] */
function glide(v:number,sp:number,to:number,dn:number,up:number,d:number,acc:number=ONE.hAcc):[number,number]{const e=to-v,m=Math.sqrt(2*acc*Math.abs(e)),want=e<0?-Math.min(dn,m,-e/Math.max(d,1e-3)):Math.min(up,m*.5,e/Math.max(d,1e-3)),a=acc*d;sp+=Math.max(-a,Math.min(a,want-sp));const n=v+sp*d;return (e<0&&n<to||e>=0&&n>to)?[to,0]:[n,sp];}
/** One drawn frame. `P` = Behind you's own pose for this heading (view tilt included), moved in place. w, wa: the turn's rate and acceleration now (rad/s, rad/s2);
 *  `tg`: how much is still to turn in a turn-round (rad, signed) and its top rate. `snap`: a jump (arrival, view change): no easing. */
export function oneArm(P:Pose,s:OneS,ctx:ArmCtx,px:number,py:number,pz:number,h:number,fy:number,dt:number,w:number,wa:number,snap:boolean,tg=0,tgMax=0){
 const sx=-Math.sin(h),sz=-Math.cos(h),R=Math.hypot(P.x-px,P.z-pz),y0=P.y-py;if(!(R>.5))return;
 snap=snap||!s.on||s.px!==s.px;s.on=true;const d=Math.min(dt,.1);
 /* the player's own speed (production gives none to the camera) and kerbs under the feet */
 if(snap){s.vx=s.vz=0;s.e=0;}else if(dt>0){const a=1-Math.exp(-dt/.08);s.vx+=((px-s.px)/dt-s.vx)*a;s.vz+=((pz-s.pz)/dt-s.vz)*a;const j=py-s.py;if(Math.abs(j)<1.2)s.e-=j;s.e*=Math.exp(-ONE.step*d);s.e=Math.max(-ONE.stepMax,Math.min(ONE.stepMax,s.e));if(Math.abs(s.e)<1e-4)s.e=0;}
 s.px=px;s.py=py;s.pz=pz;const sp=Math.hypot(s.vx,s.vz),lv=Math.round(py/1.5),gr=!!ctx.ground;if(hc!==ctx){hc=ctx;hk.fill(NaN);}miss=0;
 gather(ctx,px,py,pz,fy,R+1+Math.min(4,sp*.5));
 /* length: now, and for a turn as hard as it can be to either side from the turn there is */
 let rise=0;const hl=gr?hill(ctx,px,pz,h,R,y0,lv,py,5):R;rise=hl>=R?need:-9;if(gr&&Math.abs(w)>.2){/* and where the turn is in a moment */hill(ctx,px,pz,h+w*.2,R,y0,lv,py,5);rise=Math.max(rise,need-ONE.lift*.12);}const late=ONE.lag+d/2,yL=y0+s.y,now=Math.min(hl,room(0,0,h,R,yL,5)),hard=Math.min(hl+.4,room(0,0,h,R,yL,6,true));let g=now;
 for(const sd of [1,-1]){let a=h,v=w,c=wa,ox=0,oz=0,ux=s.vx,uz=s.vz,go=sp>.3;for(let i=1;i<=ONE.n;i++){const t=i*ONE.dt;for(let q=0;q<3;q++){/* core.ts rateStep: the turn's own spring */const k=ONE.dt/3,o=ONE.spring;c+=(o*o*(sd*ONE.w-v)-2*o*c)*k;c=Math.max(-ONE.acc,Math.min(ONE.acc,c));v+=c*k;a+=v*k;
    if(go){ux+=(Math.sin(a)*sp-ux)*ONE.slide*k;uz+=(Math.cos(a)*sp-uz)*ONE.slide*k;const nx=ox+ux*k,nz=oz+uz*k;if(solid(nx,nz))go=false;/* a wall ahead stops them */else{ox=nx;oz=nz;}}}
   const add=ONE.in*(t-late);if(add>=R)break;let m=bn?room(ox,oz,a,R,yL,6):R;if(gr&&i&1)m=Math.min(m,hill(ctx,px+ox,pz+oz,a,R,y0,lv,py,3));if(m+add<g)g=m+add;}}
 if(tg!==0){/* a turn-round sweeps its whole half circle */const T=Math.abs(tg),n=Math.ceil(T/.2);for(let i=1;i<=n;i++){const m=Math.min(room(0,0,h+tg*i/n,R,yL,6),gr?hill(ctx,px,pz,h+tg*i/n,R,y0,lv,py,3):R)+ONE.in*Math.max(0,T*i/n/Math.max(1,tgMax)-late);if(m<g)g=m;}}
 s.goal=g;s.hard=hard;s.cut=0;
 if(snap){s.r=g;s.v=0;s.rest=9;}
 else{if(s.r>=s.R-1e-3)s.r=R;/* the full arm follows the plain one (a ride's speed) */const e=g-s.r;let dv=0;
  if(e<-.002){dv=Math.max(-ONE.in,e*22);s.rest=0;}
  else{s.rest+=d;if(e>.002){if(s.rest>=ONE.hold)dv=Math.min(ONE.out,e*3);if(s.r<ONE.near)dv=Math.max(dv,Math.min(ONE.outNear,e*6,-(s.vx*sx+s.vz*sz)));}}
  const ac=(dv<s.v?ONE.inAcc:s.v<0?ONE.inAcc*.5:ONE.outAcc)*d;s.v+=Math.max(-ac,Math.min(ac,dv-s.v));if(e>=0&&s.v<0)s.v=0;s.r+=s.v*d;if((e>=0)===(s.r>g)){s.r=g;s.v=0;}
  /* the lens is never in the wall: past the turn's clearance the arm is cut */
  if(s.r>hard){s.cut=s.r-hard;s.r=hard;s.v=Math.max(s.v,-ONE.in);}}
 if(s.r>R)s.r=R;s.R=R;const r=s.r;
 /* height: the arm's own, under whatever is over it, over rising ground */
 const own=y0+(Math.max(ONE.top,y0)-y0)*smooth((2.8-r)/2);
 {let l=lid(0,0,h,r);if(kn&&!snap)for(let i=1;i<=3;i++){const t=i*.13;l=Math.min(l,lid(s.vx*t,s.vz*t,h+w*t,r)+ONE.down*t*.8);}/* where the turn and the walk are in a moment */
  const c=Math.min(own,Math.max(ONE.min,l))-own;if(snap){s.y=c;s.yv=0;}else [s.y,s.yv]=glide(s.y,s.yv,c,ONE.down,ONE.up,d);}
 const x=px+sx*r,z=pz+sz*r;
 {const f=gr?ctx.ground!(x,z)-py+ONE.ground:-9,c=Math.max(0,Math.min(ONE.raise+.6,Math.max(f<own+ONE.raise+.6?f:-9,rise)-own-s.y));if(snap){s.g=c;s.gv=0;}else [s.g,s.gv]=glide(s.g,s.gv,c,ONE.up,ONE.lift,d);}
 const y=own+s.y+s.g,dh=Math.hypot(r,y-ONE.head),low=y<ONE.hideLow;s.hide=dh<ONE.hide||low&&dh<(s.hide?ONE.hideBack:ONE.hideFar);
 if(r>=R-1e-4&&Math.abs(y+s.e-y0)<1e-4&&s.q===0)return;
 /* where it looks: the view's own pitch; as the lens comes nearer / goes up or down the chest keeps its place in the picture, down to the steepest look */
 const pB=Math.atan2(P.ly-P.y,Math.hypot(P.lx-P.x,P.lz-P.z)),c0=Math.atan2(y0-ONE.chest,R),cB=Math.atan2(y-ONE.chest,r),M=Math.max(0,pB-ONE.pitch),dc=cB-c0,qT=dc>0?smin(dc,M,ONE.soft)*smooth((y-2)/.9)/* a lens held low by a roof looks ahead, not at the floor */:dc;
 if(snap){s.q=qT;s.qv=0;}else{[s.q,s.qv]=glide(s.q,s.qv,qT,ONE.nod,ONE.nod,d,ONE.nodAcc);if(Math.abs(s.q)<1e-5&&qT===0)s.q=s.qv=0;}
 const p=pB-s.q;
 const Y=py+s.e+y,q=r+2.5;P.fov+=10*smooth((1-r)/.8);
 P.x=x;P.y=Y;P.z=z;P.lx=x-sx*q;P.lz=z-sz*q;P.ly=Y+Math.tan(p)*q;}
