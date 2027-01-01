/** ONE-ARM (Dec 22 2026, owner: "issues when turning and the camera changes and is glitchy", walking and riding): Behind you on the ground,
 *  one single camera arm instead of the ladder of correctors in core.ts post() (spring arm, lift, sideways shift, held spot + swing, crane,
 *  side step, under-roof pose, turn-speed limiter, phone wall slide), which took over from each other in the middle of a turn.
 *  The rules, all of them:
 *   - the view ALWAYS looks along the player's heading and the lens is ALWAYS straight behind them: nothing here can turn the view;
 *   - free are the arm's LENGTH, and the lens's HEIGHT + pitch that follow from it (short arm = over the head and looking down, never at it);
 *   - only BIG things shorten the arm (a wall, a house, a train car, a steep hill); a post, lamp, sign, trunk, person never does; roofs,
 *     awnings and leaves lower the lens so that it stays under them;
 *   - bare ground (ctx.soil) never calls for that plane and is never cut where it is in the picture; a lens that stands in a steep bank looks
 *     out of it (the ground is drawn from above only), and index.ts closes the gap under the player's feet (s.gap);
 *   - it shortens BEFORE the wall is behind the player: for every direction they could have turned to in the next .8 s (at the hardest turn
 *     they can make) the arm must be able to get short enough in time at ONE.in m/s; it grows back slowly, after a rest.
 *  Pure (no three.js, no clock); core.ts owns the state and calls it once per drawn frame. tests/camviews-ride.cjs pins it. */
import type {ArmCtx,Box,Grid,Pose} from './core';
export const ONE={
 /** the lens keeps this far from a wall at rest (m); in the middle of a turn at least `thin`; less when the player touches it */gap:.4,thin:.12,
 /** m/s, m/s2: the arm shortens at most / grows at most this fast, grows only `hold` s after it last shortened; inBack = in a turn-round (180 deg in .8 s) */
 in:6.6,inBack:10.5,/** something that was not foreseen (a step up beside a tree, a cliff): pulled in at this rate, never cut */pull:8.8,/** a leap off a cliff (over a drop deeper than `deep`, or twice that `ahead` m on, down faster than `from` m/s): the lens stays `clear` m over the drawn edge until it is past it (`side` m round it), and the arm gets short before the edge is between lens and player (it looks `see` s ahead); 1/s: how it comes down after */leap:{deep:3,ahead:3,from:1.2,clear:1.25,side:.7,soon:.12,rise:14,see:.4,back:5,nod:4.5,nodAcc:34},/** falling past a cliff's brink: the arm looks this far ahead (s) and is pulled in faster by this share of the fall */fallSee:.3,fallPull:1.2,inAcc:110,out:2.4,outAcc:6,hold:.7,
 /** the hardest turn (rad/s, rad/s2, 1/s: core.ts CTL.a2) and how it is played ahead: n steps of dt s; lag = s until the arm is at speed (and half a frame) */w:3,acc:10.5,spring:18,n:8,dt:.1,lag:.045,/** 1/s: the way the player moves follows the heading (a ride slides on for a moment) */slide:5,/** m per m on the way: the guessed way is this unsure to the sides */drift:.15,/** m/s: a walk, before it is up to speed */walk:4,
 /** where the sight line starts (m over the feet); a thing lower than `low` over the feet is looked over */head:1.6,low:1.75,
 /** a thing whose underside is higher than this over the feet is a roof (leaves: `leaf`): the lens goes under it, else it is a wall */over:1.8,leaf:1.5,
 /** the player is up on something from this much over the bare earth (m); a roof reaches this far past its house's outline */on:1.6,eave:1.4,/** where the sight line starts on a roof: the shins (a ridge behind the player hid them to the waist) */shin:.3,
 /** the longest side of a small thing (m); small things in a row (a curved or turned wall made of pieces) are one big thing */big:2.6,
 /** the shortest arm (m, for a picture 66 deg high; longer for a flatter one): nearer than this the picture is only a cap. With a wall, a train or a hill closer behind than that the lens stands IN it, and nothing behind the player's back is drawn (core.ts: the near plane is laid there), so the player is always seen whole */floor:2.2,/** that plane keeps this far from the wall's face, and at least this far from the player's middle (on foot, on a ride) */face:.05,/* (the backpack reaches .45 m behind their middle when they lean, a ball at the heel .5; the bike .95, the moped .87, the scooter .6; a wall that is nearer than this shows nothing: its face looks the other way) */back:.5,backRide:.97,
 /** the lens's height over the feet on a short arm, how much higher than its own height it may go for rising ground (m) */top:2.85,raise:.9,
 /** clearance under a roof / leaves, the slope at which the lens comes down toward it, the lowest it goes (m); m/s down / up again, up a hill */pad:.25,slope:.7,min:1.35,/** ground that needs the lens this much over its highest place, or rises this much a metre, is a cliff or a roof (the walkable ground counts the roofs): no lift for it */cliff:1.2,wall:1.25,down:6,up:1.6,/** s: back up only so long after a roof last pushed it down */stay:.5,lift:9,hAcc:50,/** the look up / down follows at most this fast (rad/s, rad/s2) */nod:2,nodAcc:20,
 /** the player's chest (m over the feet) may sink to this much of the half picture under its middle on a short arm, not lower: head and hips stay in the picture */chest:1.1,sink:.34,
 /** small things (a crown under `big`, a kiosk, a board; not a post under `slim` m) between the lens and the player are not drawn (near plane, up to where the ground would be cut), for at least `keep` s; one that stands too near the player for that makes the arm so much shorter that it can be, once it has hidden them for `wait` s */slim:.55,keep:.3,wait:.15,
 /** a moving train's cars are seen this far ahead of themselves (s): the arm is short when they come by */train:.9,
 /** lens over the ground (m); the ground is read on a grid (2 m; 1 m on hills and roofs), at most `miss` new cells a frame */ground:.5,miss:5,
 /** a kerb or a step under the feet reaches the lens at this rate (per s) and never lags more than stepMax m */step:9,stepMax:.45,
} as const;
/** VIEW-FIX (Dec 31 2026): rock beside or behind a player who leaps off a cliff gives way: nothing nearer to the lens than a plane in front of the player is drawn, never so far that the water at the foot of the picture would be cut. side = where rock is looked for
 *  (m to either side of the arm, and m more a metre toward the player), over = it stands this much over the sight line, body = the plane stays this far in front of the player, in / out = m/s it moves, stay = s after the leap it may still be needed, sea = the highest water */
export const GIVE={side:.35,cone:.3,over:.2,body:1.15,in:26,out:9,stay:3,sea:.35} as const;
export type OneS={/** VIEW-FIX: m from the lens the rock gives way to, s left for it, seen (kept until the leap is over), the small things' own near distance */rk:number;rt:number;rh:boolean;nk:number;on:boolean;/** a leap off a cliff: on, m the lens is held over its own height, its speed */leap:boolean;h:number;hv:number;/** drawn: length, its speed, s since it last shortened, full length */r:number;v:number;rest:number;R:number;/** height offsets: roof (<= 0), hill (>= 0) and their speeds, kerb */y:number;yv:number;/** s since a roof last pushed the lens down */yr:number;g:number;gv:number;e:number;/** the look down on top of the plain one (rad) and its speed; the look drawn last */q:number;qv:number;pit:number;
 px:number;py:number;pz:number;vx:number;vz:number;/** m/s2: the ride is getting faster */a:number;/** the picture's width over its height */asp:number;/** a steep bank or an upright side of bare ground was under the arm in the last second: the near distance stays short, for a crest right under the lens */steep:number;/** ... and right beside the lens */side:boolean;/** the lens looks out of a bank, or something is cut away on uneven bare ground: the picture may be open under the player's feet (index.ts closes it) */gap:boolean;/** nothing nearer to the lens than this plane is drawn: m behind the player's middle, upright, square to the view (0 = off); its least distance */clip:number;back:number;/** m from the lens: small things nearer than this are not drawn (0 = off), s left */near:number;nt:number;/** s a small thing has hidden the player */vt:number;/** last frame, for the tests */goal:number;hard:number;cut:number};
export const newOne=():OneS=>({rk:0,rt:0,rh:false,nk:0,on:false,leap:false,h:0,hv:0,r:NaN,v:0,rest:9,R:0,y:0,yv:0,yr:9,g:0,gv:0,e:0,q:0,qv:0,pit:-.3,px:NaN,py:0,pz:0,vx:0,vz:0,a:0,clip:0,back:.35,asp:.46,gap:false,steep:0,side:false,near:0,nt:0,vt:0,goal:NaN,hard:NaN,cut:0});
/* the big things and the roofs round the player, relative to the feet (reused arrays: no garbage per frame) */
const B:number[]=[],K:number[]=[],S:number[]=[];let bn=0,kn=0,sn=0;const BW=8,KW=5,SW=7;
const STATION=6;/* a station house has no height: core.ts STATION_TOP */
/* what a box is, found out once: its top, part of something big, only an outline (a turned house's square box: its wall pieces carry the shape) */
type Fact={top:number;big:boolean;hollow:boolean};const facts=new WeakMap<Box,Fact>();type Ob=Box&{/** a moving train's car: m/s */vx?:number;vz?:number;height?:number;cornerRadius?:number;name?:string;train?:boolean;stepAccess?:boolean;/** a crown with no room for the lens under it */low?:boolean;/** VIEW-FIX: where its leaves really end (m, world): between the lens and the player they are not drawn, whatever its width; the lens still goes under `floor` */hang?:number;/** ... and half its trunk's width */trunk?:number};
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
 B[i]=x0;B[i+1]=x1;B[i+2]=z0;B[i+3]=z1;B[i+4]=top-py;B[i+5]=Math.min(ONE.gap,D*.45);B[i+6]=Math.min(ONE.thin,D*.45);B[i+7]=T;trainB[bn-1]=!!o.train;if(!T&&(o.vx||o.vz))wall(o,top,px,py,pz,ONE.train);}
/** big enough to be a roof, or a tile of one (a turned platform roof is made of 1 m tiles) */
const roof=(o:Box,ctx:ArmCtx,g:Grid,fy:number)=>Math.max(o.w,o.d)>=1.2||fact(o,ctx,g,false,fy).big;
const small=(o:Box,a:number,t:number,px:number,py:number,pz:number,/** half the width of a trunk: not drawn between lens and player, but it never shortens the arm */trunk=0)=>{if(!trunk&&Math.max(o.w,o.d)<ONE.slim)return;const i=sn++*SW;const w=trunk||o.w/2,d=trunk||o.d/2;S[i]=o.x-w-px;S[i+1]=o.x+w-px;S[i+2]=o.z-d-pz;S[i+3]=o.z+d-pz;S[i+6]=trunk;S[i+4]=a-py;S[i+5]=t-py;};
/** the cars of one train are one closed body: what is between two of them (the drawn coupling) is no window */
function couple(){const n=bn,o=.05;for(let i=0;i<n;i++)if(trainB[i])for(let k=i+1;k<n;k++)if(trainB[k]&&B[i*BW+7]===B[k*BW+7]){const a=i*BW,b=k*BW;let x0=Math.max(B[a],B[b]),x1=Math.min(B[a+1],B[b+1]),z0=Math.max(B[a+2],B[b+2]),z1=Math.min(B[a+3],B[b+3]);const gx=x0-x1,gz=z0-z1;if(gx<=0&&gz<=0||gx>2||gz>2)continue;if(gx>0){const t=x0;x0=x1-o;x1=t+o;}if(gz>0){const t=z0;z0=z1-o;z1=t+o;}
  const j=bn++*BW,D=Math.hypot(Math.max(x0,0,-x1),Math.max(z0,0,-z1));B[j]=x0;B[j+1]=x1;B[j+2]=z0;B[j+3]=z1;B[j+4]=Math.min(B[a+4],B[b+4]);B[j+5]=Math.min(ONE.gap,D*.45);B[j+6]=Math.min(ONE.thin,D*.45);B[j+7]=B[a+7];trainB[bn-1]=false;}}
const trainB:boolean[]=[];
/** ROOF-4 (Dec 30 2026, owner: "when walking on slanted roofs, it shows through"): the thing the player stands on is no wall. A house comes as one box without a
 *  height; its top is then read from the floor over its middle, and on a pitched roof that is the ridge: lower on the slope the whole house was a wall as high as the
 *  ridge with the player in it, so the arm went to its shortest and all but the half metre behind the player's back was cut out of the picture, the roof under the lens
 *  with it. How the roof rises behind the player is hill()'s to say; storeys and chimneys have boxes (and heights) of their own. */
const under=(o:Ob,ctx:ArmCtx,px:number,pz:number,fy:number)=>{if(o.top!==undefined||o.height!==undefined)return false;const a=o.w/2,b=o.d/2,x=Math.max(o.x-a,Math.min(o.x+a,px)),z=Math.max(o.z-b,Math.min(o.z+b,pz)),e=Math.hypot(px-x,pz-z);
 return e<=0||e<ONE.eave&&!!ctx.ground&&Math.abs(ctx.ground(x+(x-px)/e*.1,z+(z-pz)/e*.1)-fy)<ONE.wall*(e+.1)/* on its eaves: the same roof goes on inside its outline (an awning's does not) */;};
function gather(ctx:ArmCtx,px:number,py:number,pz:number,fy:number,q:number,up:boolean){bn=kn=sn=0;const low=py+ONE.low;
 if(ctx.walls)for(const o of ctx.walls.query(px,pz,q) as Ob[]){if((o.top??99)<low||seeThrough(o))continue;const a=(o.floor??-50)-py;if(a>ONE.over){if(roof(o,ctx,ctx.walls,fy))put(o,a,px,pz);continue;}const f=fact(o,ctx,ctx.walls,false,fy);if(f.big&&!f.hollow){if(f.top>=low)wall(o,f.top,px,py,pz);}else if(!f.hollow)small(o,o.floor??fy,f.top,px,py,pz);}
 if(ctx.roofs)for(const o of ctx.roofs.query(px,pz,q)){const a=(o.floor??-50)-py;if(a>ONE.over&&roof(o,ctx,ctx.roofs,fy))put(o,a,px,pz);}
 if(ctx.canopy)for(const o of ctx.canopy.query(px,pz,q)){const a=(o.floor??-50)-py;if(a>1.5)put(o,Math.max(a,ONE.over),px,pz);}
 if(ctx.crowns)for(const o of ctx.crowns.query(px,pz,q)){const a=(o.floor??-50)-py,t=o.top??fy+7;if(t<low)continue;{const H=(o as Ob).hang;if(H!==undefined||Math.max(o.w,o.d)<ONE.big)small(o,H??o.floor??fy,t,px,py,pz);const w=(o as Ob).trunk;if(w&&H!==undefined)small(o,fy-9,H,px,py,pz,w);}if(a>=ONE.leaf&&!(o as Ob).low)put(o,a,px,pz);else if(Math.max(o.w,o.d)>=ONE.big)wall(o,t,px,py,pz);}
 if(ctx.obs)for(const o of ctx.obs.query(px,pz,q) as Ob[]){if(o.stepAccess||(o.top??o.height??99)<low||up&&under(o,ctx,px,pz,fy))continue;const f=fact(o,ctx,ctx.obs,true,fy);if(f.top>=low){if(f.big)wall(o,f.top,px,py,pz);else small(o,fy,f.top,px,py,pz);}}couple();}
/** the arm's room straight behind the heading `h` for a player moved by (ox, oz): m from the player to the lens; y0 = the lens's height at the full arm R; g = which clearance (5 = at rest, 6 = in a turn); real = without what a moving train will cover next */
function room(ox:number,oz:number,h:number,R:number,y0:number,g:number,real=false){const sx=-Math.sin(h),sz=-Math.cos(h);let r=R;
 for(let i=0;i<bn;i++){const j=i*BW;if(real&&B[j+7])continue;const l=free(j,ox,oz,sx,sz,R,y0,B[j+g],r);if(l<r)r=l;}
 return Math.max(.12,r);}
/** the same for one box: the way free toward (sx, sz), r = nothing nearer than that */
function free(j:number,ox:number,oz:number,sx:number,sz:number,R:number,y0:number,e:number,r:number){const x0=B[j]-ox-e,x1=B[j+1]-ox+e,z0=B[j+2]-oz-e,z1=B[j+3]-oz+e;
 if(x0<0&&x1>0&&z0<0&&z1>0){/* in the box's outline (past the clearance, a turned thing's corner): free toward the near edge, short into it */
  const tx=sx>0?x1/sx:sx<0?x0/sx:99,tz=sz>0?z1/sz:sz<0?z0/sz:99,ex=Math.min(tx,tz);return ex<.8?r:.35+Math.max(0,1.6-ex)/.8*(R-.35);}
 let a=0,b=r+.6;if(sx>1e-9||sx<-1e-9){let u=x0/sx,v=x1/sx;if(u>v){const s=u;u=v;v=s;}if(u>a)a=u;if(v<b)b=v;}else if(x0>0||x1<0)return r;
 if(sz>1e-9||sz<-1e-9){let u=z0/sz,v=z1/sz;if(u>v){const s=u;u=v;v=s;}if(u>a)a=u;if(v<b)b=v;}else if(z0>0||z1<0)return r;
 if(a>b||a>=r)return r;
 /* a wall lower than the sight line to the full arm at its place is looked over (eased over .45 m of height) */
 const line=ONE.head+(y0-ONE.head)*a/R,f=Math.min(1,Math.max(0,(B[j+4]-line+.3)/.45));return f<=0?r:a+(R-a)*(1-f);}
/** a piece of a turn, from direction (ax, az) at t0 to (bx, bz) at t1 while the player goes from (o0x, o0z) to (ox, oz): the longest arm now that is short enough in time for everything on the way (each box at ITS nearest direction, so no corner falls between two steps); `best` = the bound so far; far = how much wider the boxes are taken per second ahead (the guess of the way drifts) */
function sweep(o0x:number,o0z:number,ox:number,oz:number,ax:number,az:number,bx:number,bz:number,t0:number,t1:number,rate:number,R:number,y0:number,best:number,far:number){const mx=(o0x+ox)/2,mz=(o0z+oz)/2,wide=ONE.thin+far*t1,sd=ax*bz-az*bx,o=Math.abs(sd)>1e-6;
 for(let i=0;i<bn;i++){const j=i*BW,x0=B[j]-mx,x1=B[j+1]-mx,z0=B[j+2]-mz,z1=B[j+3]-mz,cx=x0>0?x0:x1<0?x1:0,cz=z0>0?z0:z1<0?z1:0,e=Math.min(wide,Math.hypot(cx,cz)*.45);let f=1;
  if(o&&(cx||cz)){const p=(ax*cz-az*cx)*sd,q=(cx*bz-cz*bx)*sd;/* the nearest point: between the two directions, or nearer one of them */if(p>=0&&q>=0&&(ax+bx)*cx+(az+bz)*cz>0)f=p/Math.max(1e-9,p+q);else if(ax*cx+az*cz>bx*cx+bz*cz)f=0;}
  const add=rate*(t0+(t1-t0)*f-late);if(add+.12>=best)continue;let sx=ax+(bx-ax)*f,sz=az+(bz-az)*f;const n=Math.hypot(sx,sz)||1;sx/=n;sz/=n;const l=Math.max(.12,free(j,o0x+(ox-o0x)*f,o0z+(oz-o0z)*f,sx,sz,R,y0,e,R))+add;if(l<best)best=l;}
 return best;}
let late=0;
/** m from the player to the near side of the first small thing on the line to the full arm (99 = none) */
function veil(sx:number,sz:number,R:number,y0:number){let d=99;for(let t=0;t<2;t++){const ty=t?.9:1.55;for(let k=0;k<sn;k++){if(S[k*SW+6])continue;const b=line(k*SW,sx*R,y0,sz*R,ty);if(b>=0)d=Math.min(d,Math.max(.35,(1-b)*R));}}return d;}
/** where the line from a lens at (x, y, z) to the player's axis at height ty leaves small thing j (0 = the lens, 1 = the player), -1 = it does not meet it */
function line(j:number,x:number,y:number,z:number,ty:number){let a=0,b=1;for(let q=0;q<3;q++){const o=q===0?x:q===1?z:y,v=q===0?-x:q===1?-z:ty-y,lo=S[j+q*2],hi=S[j+q*2+1];if(Math.abs(v)<1e-6){if(o<=lo||o>=hi)return -1;continue;}let u=(lo-o)/v,w=(hi-o)/v;if(u>w){const e=u;u=w;w=e;}if(u>a)a=u;if(w<b)b=w;if(a>=b)return -1;}return b;}
/** the spot (from the player) is in a wall */
function solid(x:number,z:number){for(let i=0;i<bn;i++){const j=i*BW;if(!B[j+7]&&x>B[j]&&x<B[j+1]&&z>B[j+2]&&z<B[j+3])return true;}return false;}
/** how high the lens may be (m over the feet) with the arm r long along `h`: under every roof / awning / crown between the head and the lens */
function lid(ox:number,oz:number,h:number,r:number){if(!kn)return 99;const sx=-Math.sin(h),sz=-Math.cos(h);let y=99;
 for(let t=1;t<=6;t++){const f=t/6,x=ox+sx*r*f,z=oz+sz*r*f;for(let i=0;i<kn;i++){const j=i*KW,dx=Math.max(K[j]-x,0,x-K[j+1]),dz=Math.max(K[j+2]-z,0,z-K[j+3]);if(dx>3||dz>3)continue;
   const l=ONE.head+(K[j+4]-ONE.pad+ONE.slope*Math.hypot(dx,dz)-ONE.head)/f;if(l<y)y=l;}}
 return y;}
/* the ground round the player on a coarse grid, each cell asked once (ground() is the dear part: 10 us on a Mac) */
const HN=2048,hk=new Float64Array(HN).fill(NaN),hv=new Float32Array(HN),hs=new Uint8Array(HN)/* 1 = bare earth, 2 = not (not a roof, a deck, a stand), 0 = nobody asked yet */;let hc:ArmCtx|null=null,miss=0;
const key=(ix:number,iz:number,lv:number,c:number)=>((lv*2+c+127)*4096+ix+2048)*4096+iz+2048,slot=(ix:number,iz:number,c:number)=>(c-1)<<10|(ix&31)<<5|iz&31;
function cell(ctx:ArmCtx,ix:number,iz:number,lv:number,c:number,py:number){const k=key(ix,iz,lv,c),j=slot(ix,iz,c);if(hk[j]===k)return hv[j];if(miss>=ONE.miss*c)return py;miss++;hk[j]=k;hs[j]=0;return hv[j]=ctx.ground!(ix*c,iz*c);}
/** how steep the last cell asked was (m a metre): a house's edge or a cliff, not a hill, when it is over ONE.wall; rough = bare ground steeper than 45 deg was among them */let edge=0,rough=false,li=0,lj=0,ll=0,lc=1;
function land(ctx:ArmCtx,x:number,z:number,lv:number,c:number,py:number){const u=x/c,w=z/c,i=Math.floor(u),j=Math.floor(w),a=u-i,b=w-j,p=cell(ctx,i,j,lv,c,py),q=cell(ctx,i+1,j,lv,c,py),r=cell(ctx,i,j+1,lv,c,py),t=cell(ctx,i+1,j+1,lv,c,py);li=i;lj=j;ll=lv;lc=c;edge=(Math.max(p,q,r,t)-Math.min(p,q,r,t))/c;if(edge>1&&!rough&&dirt(ctx))rough=true;return (p*(1-a)+q*a)*(1-b)+(r*(1-a)+t*a)*b-py;}
/** the last cell asked is bare earth at all four corners (each corner is asked once) */
function dirt(ctx:ArmCtx){if(!ctx.soil)return false;for(let n=0;n<4;n++){const x=li+(n&1),z=lj+(n>>1),j=slot(x,z,lc);if(hk[j]!==key(x,z,ll,lc))return false;if(!hs[j])hs[j]=hv[j]-ctx.soil(x*lc,z*lc)<.3?1:2;if(hs[j]===2)return false;}return true;}
/** how far the arm reaches before the ground behind would cover the lens, or the player, even with the lens lifted by ONE.raise (n samples); need = the height the lens needs there (m over the feet) */
let need=0,earth=false,from:number=ONE.head;function hill(ctx:ArmCtx,ox:number,oz:number,h:number,R:number,y0:number,lv:number,py:number,n:number){const sx=-Math.sin(h),sz=-Math.cos(h),lim=y0+ONE.raise,c=n>3&&lv?1:2;let m=-9,p=-lim,q=0,b=0,wl=false;need=0;earth=false;
 for(let i=1;i<=n;i++){const u=R*i/n,g=land(ctx,ox+sx*u,oz+sz*u,lv,c,py);if(edge>ONE.wall||g-b>(u-q)*ONE.wall)wl=true;b=g;m=Math.max(m,(g+(from===ONE.shin?.35:.05)-from)/u);const w=Math.max(g+ONE.ground,from+m*u),e=w-(wl?y0:lim);/* no lift for an upright side: it must be clear without one */if(e>0){/* a house's roof or a cliff is not climbed over: the height it needed so far */earth=dirt(ctx);if(e<ONE.cliff&&!wl)need=lim;return Math.max(.8,q+(u-q)*(-p)/(e-p));}if(!wl)need=w;p=e;q=u;}return R;}
/** where the lowest line of sight of a lens (r m behind, y over the feet, a drop of tb a metre, side = its spread to the left and right a metre) comes to the drawn ground: m behind the player, the farthest of the picture's left, middle and right (a lens inside a bank: after it came out; it never does: near the lens). A roof or a deck higher than the feet is a building, the ground in front of it is level */
function meets(ctx:ArmCtx,px:number,pz:number,sx:number,sz:number,r:number,y:number,tb:number,side:number,lv:number,py:number){const c=lv?1:2;land(ctx,px,pz,lv,c,py);const on=!dirt(ctx),G=(u:number,o:number)=>{const X=px+sx*u+sz*o,Z=pz+sz*u-sx*o,g=land(ctx,X,Z,lv,c,py);return on?Math.min(0,g):!lv&&edge>ONE.wall?dirt(ctx)?ctx.soil!(X,Z)-py/* a retaining wall down at sea level: the big cells blur its upright side */:Math.min(0,g):g<.3||dirt(ctx)?g:0;},e0=y-G(r,0);let far=-9;
 for(let k=-1;k<=1;k++){let e=e0,d=0;for(let j=1,m=e0>0?5:12;j<=m;j++){/* from inside a bank in finer steps: it may come out at an upright side and reach the ground soon after */let D=j<m?r*j/m:r+.4,n=y-D*tb-G(r-D,k*side*D);if(n<=0&&e>0){if(e-n>(tb+2.5)*(D-d))for(let q=0;q<3;q++){/* an upright side: closer */const M=(d+D)/2,v=y-M*tb-G(r-M,k*side*M);if(v<=0){D=M;n=v;}else{d=M;e=v;}}far=Math.max(far,r-d-(D-d)*e/(e-n)+.05);break;}if(n<=0&&j===m)far=Math.max(far,r-1.5);e=n;d=D;}}return far;}
/** how far from the lens (depth, m) things can be left out of the picture: the ground at its foot stays, and so does the player */
const foot=(y:number,p:number,half:number)=>y/Math.sin(Math.max(.2,Math.min(1.5,half-p)))*Math.cos(half)-.15,r9=(r:number,y:number,t:number)=>(r===r?r:6.5)*Math.cos(t)+(y-1.6)*Math.sin(t)-.75;
const smooth=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u);
/** one step of an offset toward its goal: at most dn / up m/s, starting and stopping softly: [value, speed] */
function glide(v:number,sp:number,to:number,dn:number,up:number,d:number,acc:number=ONE.hAcc):[number,number]{const e=to-v,m=Math.sqrt(2*acc*Math.abs(e)),want=e<0?-Math.min(dn,m,-e/Math.max(d,1e-3)):Math.min(up,m*.5,e/Math.max(d,1e-3)),a=acc*d;sp+=Math.max(-a,Math.min(a,want-sp));const n=v+sp*d;return (e<0&&n<to||e>=0&&n>to)&&Math.abs(sp)<a*1.6?[to,0]:[n,sp];}
/** One drawn frame. `P` = Behind you's own pose for this heading (view tilt included), moved in place. w, wa: the turn's rate and acceleration now (rad/s, rad/s2);
 *  `tg`: how much is still to turn in a turn-round (rad, signed) and its top rate; `aim`: where the player walks meanwhile (a heading; NaN = nobody knows: they are taken to stand). `snap`: a jump (arrival, view change): no easing. */
export function oneArm(P:Pose,s:OneS,ctx:ArmCtx,px:number,py:number,pz:number,h:number,fy:number,dt:number,w:number,wa:number,snap:boolean,tg=0,tgMax=0,aim=NaN,/** RIDE-SOFT (rideSoft.ts): m the lens rides over the bike's own height on steep ground; 0 anywhere else */soft=0){
 const sx=-Math.sin(h),sz=-Math.cos(h),R=Math.hypot(P.x-px,P.z-pz),y0=P.y-py;if(!(R>.5))return;
 snap=snap||!s.on||s.px!==s.px;s.on=true;const d=Math.min(dt,.1);
 /* the player's own speed (production gives none to the camera) and kerbs under the feet */
 let fall=0;/* m/s down past a cliff's brink: the edge comes between lens and player within a moment */if(snap){s.vx=s.vz=s.a=0;s.e=0;}else if(dt>0){const a=1-Math.exp(-dt/.08),o=Math.hypot(s.vx,s.vz);s.vx+=((px-s.px)/dt-s.vx)*a;s.vz+=((pz-s.pz)/dt-s.vz)*a;s.a+=((Math.hypot(s.vx,s.vz)-o)/dt-s.a)*a;const j=py+soft-s.py;fall=j<-3*dt&&ctx.brink?.(px,pz,py)?Math.min(24,-j/dt):0;if(Math.abs(j)<1.2)s.e-=j;s.e*=Math.exp(-ONE.step*d);s.e=Math.max(-ONE.stepMax,Math.min(ONE.stepMax,s.e));if(Math.abs(s.e)<1e-4)s.e=0;}
 const py0=s.py;s.px=px;s.py=py+soft;s.pz=pz;let lag=s.e+soft;const sp=Math.hypot(s.vx,s.vz),lv=Math.round(py/1.5),gr=!!ctx.ground;if(hc!==ctx){hc=ctx;hk.fill(NaN);}miss=0;
 /* a leap off a cliff (the west's, ?shore=1: only there is a brink known): from the first moment over the drop until the water */
 if(snap){s.leap=false;s.h=s.hv=0;}else if(ctx.brink&&gr&&(s.leap||py-py0<-ONE.leap.from*dt)&&ctx.brink(px,pz,99)){const q=ONE.leap.ahead/Math.max(1,Math.hypot(s.vx,s.vz));s.leap=py-ctx.ground!(px,pz)>ONE.leap.deep||py-ctx.ground!(px+s.vx*q,pz+s.vz*q)>ONE.leap.deep*2;}else s.leap=false;
 const up=!!ctx.soil&&fy-ctx.soil(px,pz)>ONE.on;from=(up&&Math.abs(py-fy)<.5?ONE.shin:ONE.head)-fall*ONE.fallSee;gather(ctx,px,py,pz,fy,R+1+Math.min(4,sp*.5),up);
 /* length: now, and for a turn as hard as it can be to either side from the turn there is */
 rough=false;let rise=0;const hl=gr?hill(ctx,px,pz,h,R,y0,lv,py,5):R;rise=hl>=R&&!s.leap?need:-9;const hw=earth||s.leap?99:hl;if(gr&&Math.abs(w)>.2){/* and where the turn is in a moment */hill(ctx,px+s.vx*.2,pz+s.vz*.2,h+w*.2,R,y0,lv,py,4);rise=Math.max(rise,need-ONE.lift*.1);}late=ONE.lag+d/2;const drift=sp*ONE.drift,yL=y0+s.y,now=Math.min(hl,room(0,0,h,R,yL,5)),F=Math.min(R,ONE.floor*.65/Math.tan(P.fov*Math.PI/360)),wallAt=room(0,0,h,R,yL,6,true),hard=Math.max(F,Math.min(hl+.4,wallAt)),seen=Math.min(hw,wallAt);let g=now;
 for(const sd of [1,-1]){const go=sp>.3;let a=h,v=w,c=wa,ox=0,oz=0,ux=s.vx,uz=s.vz,lx=sx,lz=sz,v1=sp;for(let i=1;i<=ONE.n;i++){const t=i*ONE.dt,o0x=ox,o0z=oz;for(let q=0;q<3;q++){/* core.ts rateStep: the turn's own spring */const k=ONE.dt/3,o=ONE.spring;c+=(o*o*(sd*ONE.w-v)-2*o*c)*k;c=Math.max(-ONE.acc,Math.min(ONE.acc,c));v+=c*k;a+=v*k;
    if(go){if(s.a>1&&v1<sp+4)v1+=s.a*k;ux+=(Math.sin(a)*v1-ux)*ONE.slide*k;uz+=(Math.cos(a)*v1-uz)*ONE.slide*k;const nx=ox+ux*k,nz=oz+uz*k;/* they slide along a wall, as they do in Town */if(solid(nx,oz))ux=0;else ox=nx;if(solid(ox,nz))uz=0;else oz=nz;}}
   const nx=-Math.sin(a),nz=-Math.cos(a);if(bn)g=sweep(o0x,o0z,ox,oz,lx,lz,nx,nz,t-ONE.dt,t,ONE.in,R,yL,g,drift);lx=nx;lz=nz;const add=ONE.in*(t-late);if(add>=R)break;
   if(gr&&i&1){const m=hill(ctx,px+ox,pz+oz,a,R,y0,lv,py,3);if(m+add<g)g=m+add;if(need>-9)rise=Math.max(rise,need-ONE.lift*.7*(t-.05));}}}
 if(tg!==0){/* a turn-round sweeps its whole half circle */const T=Math.abs(tg),n=Math.ceil(T/.4),q=T/n/Math.max(1,tgMax),go=aim===aim&&sp>.3,v1=Math.max(sp,ONE.walk);let lx=sx,lz=sz,ox=0,oz=0,ux=s.vx,uz=s.vz;for(let i=1;i<=n;i++){const a=h+tg*i/n,nx=-Math.sin(a),nz=-Math.cos(a),o0x=ox,o0z=oz;
   if(go){/* and the player goes where the thumb pulled */const k=Math.min(1,ONE.slide*q);ux+=(Math.sin(aim)*v1-ux)*k;uz+=(Math.cos(aim)*v1-uz)*k;const mx=ox+ux*q,mz=oz+uz*q;if(solid(mx,oz))ux=0;else ox=mx;if(solid(ox,mz))uz=0;else oz=mz;}
   g=sweep(o0x,o0z,ox,oz,lx,lz,nx,nz,q*(i-1),q*i,ONE.inBack,R,yL,g,go?drift:0);lx=nx;lz=nz;if(gr)g=Math.min(g,hill(ctx,px+ox,pz+oz,a,R,y0,lv,py,3)+ONE.inBack*Math.max(0,q*i-late));}}
  /* a small thing (a narrow tree, a kiosk) hides the player and stands too near them to be left out of the picture: a shorter arm, after a moment (an arrival: at once) */
 let veiled=99;if(sn){const v=veil(sx,sz,R,y0),t=-s.pit,most=foot(yL,s.pit,P.fov*Math.PI/360),far=v+Math.min(most,r9(s.r,yL,t))/(Math.cos(t)+Math.max(0,yL-.9)/Math.max(2,s.r===s.r?Math.min(s.r,4):4)*Math.sin(t))-.2;
  if(far<R&&(snap||s.vt>=ONE.wait||far<s.r-.05)){s.vt=snap?1:Math.min(1,s.vt+d);if(s.vt>=ONE.wait){g=Math.min(g,far);if(far<F)veiled=v;}}else s.vt=Math.max(0,s.vt-d*2);}else s.vt=0;
 if(s.leap){/* the edge behind the player: a sight line from where they are in a moment */const foot=py+Math.min(0,(py-py0)/Math.max(dt,1e-3))*ONE.leap.see-.6;for(let u=.5;u<=R+.5;u+=.75)if(ctx.ground!(px+sx*u,pz+sz*u)>foot+1.2+(y0-1.2)*u/R){g=Math.min(g,u-ONE.leap.side);break;}}
 g=Math.max(F,g);s.goal=g;s.hard=hard;s.cut=0;
 if(snap){s.r=g;s.v=0;s.rest=9;}
 else{if(s.r>=s.R-1e-3)s.r=R;/* the full arm follows the plain one (a ride's speed) */const e=g-s.r;let dv=0;
  if(e<-.002){dv=Math.max(tg?-ONE.inBack:-ONE.in,e*22);s.rest=0;}
  else{s.rest+=d;if(e>.002&&s.rest>=ONE.hold)dv=Math.min(ONE.out,e*3);}
  const ac=(dv<s.v?ONE.inAcc:s.v<0?ONE.inAcc*.5:ONE.outAcc)*d;s.v+=Math.max(-ac,Math.min(ac,dv-s.v));if(e>=0&&s.v<0)s.v=0;s.r+=s.v*d;if((e>=0)===(s.r>g)){s.r=g;s.v=0;}
  if(s.r>hard){/* not foreseen: pulled in fast, never cut (what is in between is not drawn, as far as the ground allows) */s.cut=s.r-hard;const most=(ONE.pull+fall*ONE.fallPull)*d+Math.min(0,s.v*d);if(most>0)s.r=Math.max(hard,s.r-most);s.rest=0;}}
 if(s.r>R)s.r=R;s.R=R;const r=s.r;
 /* the shortest arm stands in the wall: nothing behind the player's back is drawn (the nearest face over the width of the body) */
 const x=px+sx*r,z=pz+sz*r,f0=gr?ctx.ground!(x,z)-py:-9,own=y0+(Math.min(ONE.top,y0)-y0)*smooth((F*2-r)/F),cut0=Math.min(seen,veiled),box=r>cut0+.02,rl=box?Math.min(r,cut0+.1):r;
 /* height: the arm's own, under whatever is over it, over rising ground */
 {let l=lid(0,0,h,rl);if(kn&&!snap)for(let i=1;i<=4;i++){const t=i*.1;l=Math.min(l,lid(s.vx*t,s.vz*t,h+t*Math.max(-ONE.w,Math.min(ONE.w,w+wa*t*.5)),rl)+ONE.down*t*.6);}/* where the turn and the walk are in a moment */
  let c=Math.min(own,Math.max(ONE.min,l))-own;if(snap){s.y=c;s.yv=0;s.yr=9;}else{if(c<s.y-.002)s.yr=0;else{s.yr+=d;if(s.yr<ONE.stay)c=s.y;/* not up between two trees */}[s.y,s.yv]=glide(s.y,s.yv,c,ONE.down,ONE.up,d);}}
 {const f=f0>r*ONE.wall?-9:f0+ONE.ground,c=Math.max(0,Math.min(ONE.raise+.6,Math.max(f<own+ONE.raise+.6?f:-9,rise)-own-s.y));if(snap){s.g=c;s.gv=0;}else [s.g,s.gv]=glide(s.g,s.gv,c,ONE.up,ONE.lift,d);}
 if(s.leap||s.h||s.hv){/* held over the edge while the player falls; past it down after them, softly */const L=ONE.leap,e=Math.exp(-L.back*d),b=s.hv+L.back*s.h,o=s.h;s.h=(o+b*d)*e;s.hv=(s.hv-b*L.back*d)*e;if(s.leap){let t=-99;for(let i=0;i<5;i++)t=Math.max(t,ctx.ground!(x+(i===1?sx:i===2?-sx:i===3?sz:i===4?-sz:0)*L.side,z+(i===1?sz:i===2?-sz:i===3?-sx:i===4?sx:0)*L.side));t+=L.clear-py-own-s.y-s.g;/* and where it is in a moment: up in time, not at the last one */const vy=(py-py0)/Math.max(dt,1e-3);for(let i=1;i<=3;i++){const q=i*L.soon,X=x+(s.vx+sx*s.v)*q,Z=z+(s.vz+sz*s.v)*q;let u=-99;for(let j=-1;j<=1;j++)u=Math.max(u,ctx.ground!(X+sz*L.side*j,Z-sx*L.side*j));s.hv=Math.max(s.hv,Math.min(L.rise,(u+L.clear-py-vy*q-own-s.y-s.g-s.h)/q));}if(t>s.h){s.h=t;s.hv=Math.max(s.hv,Math.min(20,(t-o)/Math.max(d,1e-3)));}}if(!s.leap&&Math.abs(s.h)<1e-3&&Math.abs(s.hv)<1e-2)s.h=s.hv=0;}
 const y=own+s.y+s.g+Math.max(0,s.h);if(soft<0)lag=Math.max(lag,Math.min(s.e,f0+ONE.ground-y));/* never into the ground behind */const soil=f0>.3&&!!ctx.soil&&f0+py-ctx.soil(x,z)<.3,eye=y+lag,open=box||soil&&f0+.05>eye,half=P.fov*Math.PI/360,pB=Math.atan2(P.ly-P.y,Math.hypot(P.lx-P.x,P.lz-P.z));
 /* where it looks: the view's own pitch; on a short arm the chest sinks a little under the middle of the picture, no further than ONE.sink */
 {const c0=Math.atan2(y0-ONE.chest,R),dc=Math.atan2(y+(lag-soft)*smooth(Math.abs(lag-soft)*4)+soft*.4/* the look follows part of it: a calm nod, the wheels still in the picture */-ONE.chest,r)-c0,free=Math.max(0,Math.atan(ONE.sink*Math.tan(half))-c0-pB),qT=dc>0?Math.max(dc*(1-Math.min(1,free/.38)),dc-free):dc*.5/* the lens went down under a roof: the look comes up half as much, a calm nod */;
  if(snap){s.q=qT;s.qv=0;}else{[s.q,s.qv]=glide(s.q,s.qv,qT,s.h>0?ONE.leap.nod:ONE.nod,s.h>0?ONE.leap.nod:ONE.nod,d,s.h>0?ONE.leap.nodAcc:ONE.nodAcc);if(Math.abs(s.q)<1e-5&&qT===0)s.q=s.qv=0;}}
 const p=pB-s.q;s.pit=p;
 /* where the lowest line of sight comes to the ground: nothing nearer to the player than that may be cut away */
 const th=Math.tan(half),A=Math.max(.2,Math.cos(p)+th*Math.sin(p)),tb=Math.tan(Math.min(1.45,half-p)),md=!open&&!sn&&!(s.near>0)?0:gr?meets(ctx,px,pz,sx,sz,r,eye,tb,th*s.asp/A,lv,py):r-eye/tb,most=Math.max(0,Math.min((r-md)/A-.15,r9(r,y,-p)));
 s.clip=open?Math.max(Math.min(s.back,r-.1),!box?0:Math.min(cut0,room(sz*.4,-sx*.4,h,R,yL,6,true),room(-sz*.4,sx*.4,h,R,yL,6,true))-ONE.face,Math.min(r-.06,md)):0;s.steep=rough?1:Math.max(0,s.steep-d);s.side=rough&&(land(ctx,x,z,lv,2,py),edge>1.4)&&dirt(ctx);
 /* a small thing between the lens and the player is not drawn: the near plane goes behind it, up to where the ground at the foot of the picture would be cut */
 if(s.rk>0)s.near=s.nk;{let n=0;if(sn){const c=Math.cos(p),i=Math.sin(p);for(let t=0;t<2;t++){const ty=t?.9:1.55;for(let k=0;k<sn;k++){const b=line(k*SW,sx*r,y,sz*r,ty);if(b<0)continue;const z=b*(r*c+(ty-y)*i)+.08;if(z<=most+.3&&z>n)n=Math.min(z,most);}}}
  if(n>0){s.near=s.nt>0?Math.max(s.near,n):n;s.nt=ONE.keep;}else if(s.nt>0){s.nt-=d;if(s.nt<=0)s.near=0;}if(s.near>most)s.near=most;/* (the arm may have got shorter since) */}
 s.gap=(soil||s.steep>0)&&(open||s.near>0||s.side||soil&&f0+.6>eye);
 give(s,ctx,px,py,pz,sx,sz,r,y+lag,p,half,d);if(s.rk>0||s.rt>0&&!s.leap){s.gap=false;/* the plane behind the back may not cut the water at the foot of the picture */if(s.clip>0)s.clip=Math.max(s.clip,Math.min(r-.06,r-(py+eye-GIVE.sea)/tb));}/* over the sea there is no hill to close under the feet: its lower copy stood in the picture as a brown splinter */
 if(r>=R-1e-4&&Math.abs(y+lag-y0)<1e-4&&s.q===0)return;
 const Y=py+lag+y,q=r+2.5;
 P.x=x;P.y=Y;P.z=z;P.lx=x-sx*q;P.lz=z-sz*q;P.ly=Y+Math.tan(p)*q;}

/** VIEW-FIX: see GIVE. y = the lens over the feet, p = its pitch, half = half the picture's height (rad). Asks the ground only during a leap off the west cliffs and shortly after */
function give(s:OneS,ctx:ArmCtx,px:number,py:number,pz:number,sx:number,sz:number,r:number,y:number,p:number,half:number,d:number){
 s.nk=s.near;if(s.leap)s.rt=GIVE.stay;else if(s.rt>0)s.rt=Math.max(0,s.rt-d);if(!(s.rt>0)){s.rk=0;s.rh=false;return;}
 const D=Math.hypot(r,y-1)*.25;let hit=s.leap&&s.rh;for(let k=1;k<=2&&!hit;k++){const u=r*(1-k*.25),w=GIVE.side+GIVE.cone*k*D,line=py+1+(y-1)*u/r+GIVE.over;for(let q=-1;q<=1&&!hit;q+=2)hit=ctx.ground!(px+sx*u+sz*w*q,pz+sz*u-sx*w*q)>line;}
 const c=Math.cos(p),i=-Math.sin(p),to=hit?Math.max(0,Math.min(r*c+(y-1.1)*i-GIVE.body,foot(py+y-GIVE.sea,p,half))):0;s.rh=hit;
 s.rk=to>s.rk?Math.min(to,s.rk+GIVE.in*d):Math.max(to,s.rk-GIVE.out*d);if(s.rk>s.near)s.near=s.rk;}

/** the near plane laid upright, square to the view, `at` m in front of the lens (Lengyel): nothing between the lens and it is drawn. e = the camera's projection matrix (column major), p = the view's pitch (rad) */
export function backPlane(e:number[],p:number,at:number){const y=-Math.sin(p),z=-Math.cos(p),qy=(Math.sign(y)+e[9])/e[5],qw=(1+e[10])/e[14],k=2/(y*qy-z-at*qw);e[2]=0;e[6]=y*k;e[10]=z*k+1;e[14]=-at*k;}
