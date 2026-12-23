// In the camera views' chunk (not in the first load): trainRide.ts reaches it through globalThis.__fiRide.
// RIDE-CLEAR (Dec 23 2026; owner, photo at Kick-about Sands: "The train is seeing through the stations"). The ride camera knew the five
// station houses, the tunnel, the bank and the bridge (trainCamClear.ts) and nothing else: the two halts' shelters (22 s of every stop there),
// the name boards in the outside views, buildings, crowns. Here it looks at the same solids as the walking camera (index.ts armCtx) and AHEAD:
// where the train will be over the next 4 s, which small change of the wanted framing (nearer, higher / lower, round to a side) keeps the
// train in sight all that time. The change is eased in the train's own frame, so it is done before the solid arrives; nothing jumps.
// Cost: a few candidates a frame, against boxes gathered per place; an open line = one candidate, then a rest of .2 s.
import type {ArmCtx,Box} from './core';
type V={x:number;y:number;z:number};type Tp={x:number;z:number;tx:number;tz:number};
export type RideAsk={/** the riders' own view (Seat), or one of the train from outside */seat:boolean;side:boolean;/** a new view, a new ride: no easing */snap:boolean;dt:number;/** the player turned the view: only nearer / higher, never round */held:boolean;/** 0 in the open .. 1 in the tunnel (it has its own framing) */bore:number;
 /** the nose (m along the line), its speed, the pivot's place along the line from the nose, the bed's height there */s:number;v:number;u:number;/** the pivot, the wanted camera and look point (both changed in place) */h:V;c:V;l:V;/** the player */p:V;/** Summit Isle: bare ground stands beside the line (asked with `free`, which is dear: elsewhere only once a frame, by the net) */hill:boolean;
 at(s:number,o:Tp):Tp;bed(s:number):number;/** trainCamClear.ts: how far along pivot -> camera is clear of rock, bank, station roofs */free(px:number,py:number,pz:number,cx:number,cy:number,cz:number):number};
export type RideClear={step(o:RideAsk):void;readonly state:{a:number;e:number;f:number;arm:number;cost:number;ta:number;te:number;tf:number}};
export const RC={/** looked at: s from now, and what each moment weighs */ahead:[0,.4,.9,1.4,2,2.7,3.5,4.4],w:[1,1,1,1,.9,.8,.6,.4],/** candidates a frame; rest between two rounds (s) */step:10,rest:.1,/** gain that is worth a move; a change stays this long (s); back only after this long */gain:.35,/** going round costs this much a radian: not to one side and back */swing:.6,hold:1.5,back:4,/** s between two moves round: the second one waits (nearer / higher goes on) */turns:4,/** s after the player's last turn */still:1.2,
 pad:.3,/** boxes narrower than this both ways are posts: seen past; but at a stop, one near the lens in the middle of the picture costs `thin` (East: a pole before the seat view) */post:.7,thin:1.7,/** the seat's lens: at least this far from the line's middle */car:2.15,omega:3.4,turn:1.9,/** m/s round the pivot */round:17,lift:1,zoom:1.1,/** m a frame at 30 fps the net may pull in */pull:.7} as const;
type Cand={a:number;e:number;f:number;m:boolean;/** down, under a roof */d:boolean;k:number};
const cands=(F:readonly number[],kf:readonly number[],E:readonly number[],ke:readonly number[],A:readonly number[],ka:readonly number[],flip:number,max:number,down:number)=>{const o:Cand[]=[];
 F.forEach((f,i)=>{const es=E.map((e,j)=>({e,k:ke[j],d:false}));if(down)es.push({e:0,k:down,d:true});for(const q of es){const push=(a:number,m:boolean,k:number)=>{k+=kf[i]+q.k;if(k<=max)o.push({a,e:q.e,f,m,d:q.d,k});};A.forEach((a,j)=>{push(a,false,ka[j]);if(a)push(-a,false,ka[j]+.01);});push(0,true,flip);}});return o.sort((p,q)=>p.k-q.k);};
const SEAT=cands([1,.8,.65,.54,.46,.39,.32,.27],[0,.12,.25,.4,.6,.9,1.35,1.9],[0,-.1,.15,.3],[0,.08,.3,.7],[0,.4,.8],[0,.9,1.6],2.9,3.8,.55),OUT=cands([1,.8,.62,.48],[0,.3,.7,1.2],[0,.2,.4,.65,.9],[0,.25,.5,.8,1.1],[0,.35,.7],[0,.6,1.1],2.5,3.8,0);
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
export function createRideClear(ctxOf:()=>ArmCtx|undefined):RideClear{
 const S={a:0,e:0,f:0,arm:1,cost:0,ta:0,te:0,tf:0};let va=0,ve=0,vf=0,cur:Cand=SEAT[0],round=-1,best:Cand=SEAT[0],bestK=1e9,curK=0,rest=0,age=9,ageA=9,az0=0,el0=0,len=0,lp=0,hb=0,rl=0,ru=0,ry=0,snapN=0,v0=0,brakes=false,/** the way round the view stood at when the player took it: it stays, the drag goes on from what is seen */ha=0,held=false,/** s since the player last turned it: then a solid in the way may move the view round, and it comes back after */still=9,pz=0;
 const q:Tp={x:0,z:0,tx:1,tz:0},near:Box[][]=RC.ahead.map(()=>[]),posts:Box[]=[];
 /** m from now: a slow train that brakes stops short of it, one that stands is about to pull away (.8 m/s2) */const way=(o:RideAsk,i:number)=>{const t=RC.ahead[i];if(o.v>=5)return o.v*t;if(!brakes)return o.v*t+.4*t*t;const u=Math.min(t,o.v/.8);return o.v*u-.4*u*u;};
 const gather=(o:RideAsk)=>{const ctx=ctxOf(),r=len/2+3;posts.length=0;for(let i=0;i<RC.ahead.length;i++){const B=near[i];B.length=0;if(!ctx)continue;o.at(o.s+way(o,i)+o.u,q);const c=Math.cos(az0)*len/2,x=Math.sin(az0)*len/2;const R=o.seat?len+3:r+len*.7;
   const cx=q.x+(o.seat?0:q.tx*c-q.tz*x),cz=q.z+(o.seat?0:q.tz*c+q.tx*x);
   for(const g of [ctx.walls,ctx.roofs,ctx.crowns])if(g)for(const b of g.query(cx,cz,R))if((b as {name?:string}).name!=='train-car'){if(b.w>RC.post||b.d>RC.post)B.push(b);else if(!i&&o.v<.05)posts.push(b);}}};
 /** the segment (lens -> a point) through a box; the last .3 m before the point are not asked */
 const cut=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,b:Box)=>{let t0=0,t1=1;const dx=bx-ax,dy=by-ay,dz=bz-az,hw=b.w/2+.08,hd=b.d/2+.08,lo=(b.floor??0)-.08,hi=(b.top??12)+.08;
  if(Math.abs(dx)<1e-6){if(Math.abs(ax-b.x)>hw)return false;}else{const p=(b.x-hw-ax)/dx,r=(b.x+hw-ax)/dx;t0=Math.max(t0,Math.min(p,r));t1=Math.min(t1,Math.max(p,r));if(t0>t1)return false;}
  if(Math.abs(dz)<1e-6){if(Math.abs(az-b.z)>hd)return false;}else{const p=(b.z-hd-az)/dz,r=(b.z+hd-az)/dz;t0=Math.max(t0,Math.min(p,r));t1=Math.min(t1,Math.max(p,r));if(t0>t1)return false;}
  if(Math.abs(dy)<1e-6){if(ay<lo||ay>hi)return false;}else{const p=(lo-ay)/dy,r=(hi-ay)/dy;t0=Math.max(t0,Math.min(p,r));t1=Math.min(t1,Math.max(p,r));}
  return t0<=t1&&t0<.985;};
 const inBox=(x:number,y:number,z:number,b:Box,m:number)=>Math.abs(x-b.x)<b.w/2+m&&Math.abs(z-b.z)<b.d/2+m&&y>(b.floor??0)-m&&y<(b.top??12)+m;
 const SP=[0,0, 2.2,0, -2.2,0, 0,-.65, 1.6,-1.5, -1.6,-1.5],TP=[0,0, -5.5,0, 5.5,0, -10.5,0, 10.5,0],NP=[0,0, 3.8,0, -4,0, -8,.3];
 /** what candidate c costs at moment i (0: everything in sight); L = the lens there */
 const L={x:0,y:0,z:0};
 function place(o:RideAsk,A:number,E:number,lg:number,s:number){o.at(s+o.u,q);const y=o.bed(s+o.u)+hb,ce=Math.cos(E)*lg,a=Math.cos(A)*ce,x=Math.sin(A)*ce+lp;L.x=q.x+q.tx*a-q.tz*x;L.y=y+Math.sin(E)*lg;L.z=q.z+q.tz*a+q.tx*x;return y;}
 const azOf=(c:Cand)=>c.m?-2*az0-ha:c.a+ha,elOf=(c:Cand,o:RideAsk)=>c.d?Math.min(0,.03-el0):Math.min(c.e,Math.max(0,(o.seat?Math.max(.46,el0):1.45)-el0));
 function costAt(o:RideAsk,c:Cand,i:number){const A=az0+azOf(c),E=el0+elOf(c,o),lg=len*c.f,B=near[i],s=o.s+way(o,i),y=place(o,A,E,lg,s);
  if(o.seat&&Math.abs(Math.sin(A)*Math.cos(E)*lg+lp)<RC.car&&L.y-y<2.6)return 9;
  for(const b of B)if(inBox(L.x,L.y,L.z,b,RC.pad))return 8;
  const P=o.seat?SP:o.side?TP:NP,sd=Math.sign(Math.sin(A)*lg)*(o.seat?.5:1.3);let hid=0,hard=false,low=0;const n=P.length+2;
  for(let j=0;j<n;j+=2){const own=j===P.length;if(own&&o.seat)break;const du=own?ru:P[j],dy=own?ry:P[j+1],x=own?rl:o.seat?lp+sd:sd,bx=q.x+q.tx*du-q.tz*x,bz=q.z+q.tz*du+q.tx*x;
   for(const b of B)if(cut(L.x,L.y,L.z,bx,y+dy,bz,b)){if(o.seat&&j>=8)low++;else{hid++;if(!j||own)hard=true;}break;}}
  let k=(hard||hid>=2?5:0)+hid*.5+low*.2;
  if(k<5&&o.hill&&(i===0||i===3)){const hx=q.x-q.tz*lp,hz=q.z+q.tx*lp;if(o.free(hx,y,hz,L.x,L.y,L.z)<1)k+=5;}
  /* a post: near the lens (the first 60 % of the way) and near the middle of the picture */
  if(k<5&&i===0&&posts.length){const px=q.x-q.tz*lp-L.x,pz=q.z+q.tx*lp-L.z,d=Math.hypot(px,pz)||1;for(const b of posts){const u=((b.x-L.x)*px+(b.z-L.z)*pz)/d,w=Math.abs((b.x-L.x)*pz-(b.z-L.z)*px)/d;if(u>-.3&&u<d*.6&&w<u*.36+.35&&(b.top??12)>L.y-u*.5){k+=RC.thin*Math.min(1,1.3-u/d);break;}}}
  return k;}
 function costOf(o:RideAsk,c:Cand,limit:number){let k=c.k+RC.swing*(c.m?cur.m?0:Math.PI:Math.abs(c.a+ha-S.ta));for(let i=0;i<RC.ahead.length;i++){k+=costAt(o,c,i)*RC.w[i];if(k>limit)break;}return k;}
 const ease=(x:number,v:number,to:number,cap:number,h:number)=>{const w=RC.omega;let nv=v+(w*w*(to-x)-2*w*v)*h;nv=Math.max(-cap,Math.min(cap,nv));return nv;};
 return {state:S,step(o){
  const s=o.s,h=Math.min(o.dt,.05);o.at(s+o.u,q);const nx=-q.tz,nz=q.tx;lp=(o.h.x-q.x)*nx+(o.h.z-q.z)*nz;hb=o.h.y-o.bed(s+o.u);
  const dx=o.c.x-o.h.x,dy=o.c.y-o.h.y,dz=o.c.z-o.h.z,a=dx*q.tx+dz*q.tz,x=dx*nx+dz*nz,hl=Math.sqrt(a*a+x*x);len=Math.sqrt(hl*hl+dy*dy)||1;az0=Math.atan2(x,a);el0=Math.atan2(dy,hl);
  ru=(o.p.x-q.x)*q.tx+(o.p.z-q.z)*q.tz;rl=(o.p.x-q.x)*nx+(o.p.z-q.z)*nz;ry=o.p.y-o.h.y;
  if(Math.abs(o.v-v0)>1e-4)brakes=o.v<v0;else if(o.v<.05)brakes=false;v0=o.v;const list=o.seat?SEAT:OUT;if(o.snap){cur=list[0];round=-1;rest=0;age=ageA=9;snapN=1;held=false;ha=0;}
  still=o.held&&Math.abs(wrap(az0-pz))>.004?0:still+h;pz=az0;
  if(o.held!==held||o.held&&!still&&S.ta!==ha){held=o.held;ha=held?S.a:0;cur=held?{...cur,a:0,m:false}:list[0];round=-1;rest=0;}
  age+=h;ageA+=h;rest-=h;const bore=o.bore>.5;
  if(bore){cur=list[0];round=-1;rest=0;}
  else if(round<0&&rest<=0){gather(o);curK=costOf(o,cur,1e9);best=cur;bestK=curK;S.cost=curK-cur.k;round=0;}
  if(!bore&&round>=0){let n=snapN?1e3:RC.step;for(;round<list.length&&n>0;round++){const c=list[round];if(c.k>=bestK-(c===cur?0:RC.gain)){round=list.length;break;}if(c===cur||o.held&&(c.a||c.m)&&(still<RC.still||S.cost<2.5&&!cur.a&&!cur.m)||ageA<RC.turns&&(c.a!==cur.a||c.m!==cur.m))continue;const k=costOf(o,c,bestK);if(k<bestK-RC.gain){best=c;bestK=k;}n--;}
   if(round>=list.length){round=-1;rest=RC.rest;const bad=S.cost>=2.5;if(best!==cur&&(snapN||bad||age>(best.k<cur.k?RC.back:RC.hold))){if(best.a!==cur.a||best.m!==cur.m)ageA=0;cur=best;age=0;}snapN=0;}}
  /* the nearest way round from the last target: at a right angle to the train both ways are equal */const raw=azOf(cur),ta=S.ta=cur.m?S.ta+wrap(raw-S.ta):raw;const te=S.te=elOf(cur,o),tf=S.tf=Math.log(cur.f);
  if(o.snap){S.a=ta;S.e=te;S.f=tf;va=ve=vf=0;S.arm=1;}
  else{const R=len*Math.exp(S.f);va=ease(S.a,va,ta,Math.min(RC.turn,RC.round/R),h);ve=ease(S.e,ve,te,Math.min(RC.lift,RC.round/len),h);vf=ease(S.f,vf,tf,Math.min(RC.zoom,RC.round/len),h);
   /* round, up and nearer AT ONCE keep to one speed too */const k=Math.min(1,RC.round/(R*Math.hypot(va,ve,vf)+1e-6));va*=k;ve*=k;vf*=k;S.a+=va*h;S.e+=ve*h;S.f+=vf*h;}
  const w=1-o.bore,A=S.a*w,f=Math.exp(S.f*w);place(o,az0+A,Math.max(-.05,Math.min(1.45,el0+S.e*w)),len*f,s);
  /* the net: never IN something on the way (the lens before the first box that holds it), rock and bank as before; a pull of at most RC.pull m a frame */
  let t=o.free(o.h.x,o.h.y,o.h.z,L.x,L.y,L.z);const B=near[0];if(!bore)for(let i=0;i<4;i++){let hit=false;for(const b of B)if(inBox(o.h.x+(L.x-o.h.x)*t,o.h.y+(L.y-o.h.y)*t,o.h.z+(L.z-o.h.z)*t,b,.2)){hit=true;break;}if(!hit)break;t=Math.max(.2,t-.12);}
  if(o.snap)S.arm=t;else{const m=Math.min(RC.pull*h*30,Math.max(.4*h*30,.93*h*30-len*f*Math.hypot(va,ve,vf)*h))/(len*f),d=(t-S.arm)*(1-Math.exp(-(t<S.arm?14:2.5)*h));S.arm+=Math.max(-m,Math.min(m,d));}
  o.c.x=o.h.x+(L.x-o.h.x)*S.arm;o.c.y=o.h.y+(L.y-o.h.y)*S.arm;o.c.z=o.h.z+(L.z-o.h.z)*S.arm;
  /* nearer or from another side: the look goes to the player / the train's middle */
  const g=Math.max(0,1-Math.abs(A)/1.1)*Math.min(1,Math.max(0,(f*S.arm-.2)/.8));o.l.x=o.h.x+(o.l.x-o.h.x)*g;o.l.y=o.h.y+(o.l.y-o.h.y)*g;o.l.z=o.h.z+(o.l.z-o.h.z)*g;
 }};
}
