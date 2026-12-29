// The view of a live match (owner, Dec 29 2026: "easy to shoot and know where to shoot on goals"). On an UPRIGHT phone the goal we attack is
// always at the TOP of the screen, so "up" is "forward" for the eyes and for the thumb. A wide screen keeps the island's own diagonal look
// (seen from the other side by the team that would attack toward the lens). The view never turns while we play. It glides and backs off
// a little, just far enough that I, the ball, the team-mate who would get my pass and, close to the goal, the whole goal with the
// mark sit in the free part of the screen (under the score, clear of the stick and the buttons).
// Pure maths, no three.js, no allocation per frame: lib/town/liveJoinRuntime.ts feeds it, the tests and the offline match tool feed the
// same object, so what is measured is what is seen.
//
// How it works: the direction is fixed, so "the point is inside the free part of the screen" is one straight line per edge in the
// camera's own axes (right, up, forward). The closest place that holds every point is therefore a few max / min, no search (`fit`).
import type {JoinCamFrame} from './liveJoinCamera';

const D2R=Math.PI/180;
export const UP={
  /** Upright: how steeply it looks down (the diagonal view: 32°). 36°: players stand up, the length of the pitch still opens up, and the line
   *  from the lens to our own goal line passes over the stadium's end stand (34° does not: tests/live-upright.cjs). */
  pitch:36*D2R,
  /** Upright: lens to player (m), never nearer; short pitches start nearer. (A wide screen starts at the island's own distance.) */
  near:{futsal:37,beach:38,'7v7':39,other:36} as Readonly<Record<string,number>>,
  /** Never farther (m): upright, wide (there also `times` its usual distance: a sideways phone is only 390 px high). A team-mate waiting for my pass draws it back to `mate` at most (wide: `mateWide` x the usual distance). */
  far:92,farWide:72,times:3.1,mate:42,mateWide:1.35,
  /** The goal joins the picture from `soon` m before Shoot can come up, fully `sure` m before it. */
  soon:20,sure:4,
  /** … but not while the game is elsewhere: a ball more than `away` m from me (fully `gone` m) that is neither near that goal nor on its way to me. */
  away:24,gone:38,
  /** Upright: where I stand on the screen when nothing pulls (share of the free height from its top), how low the goal we attack may slide
   *  and how high our own goal line may climb (px from the free part's top / bottom): there the view stops and I run on through the picture. */
  me:.78,goalLow:80,goalLowNear:250,ownHigh:24,
  /** Upright, close to the goal we attack: the lens comes this much nearer than `near` (share), so the goal, the mark and I are bigger when I shoot. */
  closer:.2,
  /** … and the team-mate with the ring counts this much less there (share): the shot comes first, a cue at the edge points at him when he is off the picture. */
  mateNear:.9,
  /** Metres of grass shown past a touchline before the view stops sideways. */
  side:2.5,
  /** Glide (1/s, critically damped: soft start, no overshoot), top speed (its own distance a second, so it looks the same from near and
   *  far), backing off and coming closer (1/s). */
  glide:5,top:.65,out:5,in:1.6,inNear:3,
  /** The team-mate's ring hops from one to the next: the picture follows it at this rate (1/s). */
  hop:2.5,
  /** Where the ball will be this soon (s) has to be in the picture too: the glide needs that long. Its pace is read off its path (1/s);
   *  a hop faster than `throwIn` m/s is a referee's hand, not a pass. */
  lead:.45,pace:14,throwIn:60,
  /** The turn when a match starts, ends or the side changes: seconds for a half turn; a small turn takes at least `turnMin`. */
  turn:1.5,turnMin:.7,
} as const;
/** The island's own look (JOIN_CAM_VIEW: 16, 23, 33 from the player): its direction on the ground and how steeply it looks down. */
export const WIDE={ux:-16/Math.hypot(16,33),uz:-33/Math.hypot(16,33),pitch:Math.atan2(23,Math.hypot(16,33))} as const;
/** An upright screen (the same limit as every other match view). */
export const upright=(aspect:number)=>aspect<.8;

/** One frame's facts (one reused object). World metres; NaN = there is none. */
export type UpInput={
  /** The pitch: its middle, half width, half length, the ground's height; the unit direction we attack; the goal. */
  cx:number;cz:number;hw:number;hl:number;ground:number;ax:number;az:number;goalW:number;goalH:number;format:string;
  /** The view: upright or wide, its unit direction on the ground, how steeply it looks down, its usual distance (m). */
  tall:boolean;ux:number;uz:number;pitch:number;near:number;
  /** Me, the ball, the team-mate with the ring. */
  mx:number;mz:number;bx:number;by:number;bz:number;tx:number;tz:number;
  /** The player the loose ball is on its way to, theirs or ours. */
  nx:number;nz:number;
  /** Shoot comes up this far from the goal line (m). */
  range:number;
  /** The screen (px) and what the score, the stick and the buttons cover from each edge; tan of half the lens's height angle. */
  w:number;h:number;left:number;right:number;top:number;bottom:number;tanV:number;
};
export const createUpInput=():UpInput=>({cx:0,cz:0,hw:1,hl:1,ground:0,ax:0,az:-1,goalW:5,goalH:2,format:'',tall:true,ux:0,uz:-1,pitch:UP.pitch,near:UP.near.other,mx:0,mz:0,bx:NaN,by:0,bz:NaN,tx:NaN,tz:NaN,nx:NaN,nz:NaN,range:0,w:390,h:844,left:14,right:14,top:72,bottom:190,tanV:Math.tan(20*D2R)});
/** Which way the lens looks for the side that attacks along (ax, az): upright = that way; wide = the island's look, or the same from the
 *  other side for who attacks toward it. */
export function aimView(i:UpInput,tall:boolean){
  i.tall=tall;if(tall){i.ux=i.ax;i.uz=i.az;i.pitch=UP.pitch;i.near=UP.near[i.format]??UP.near.other;return i;}
  const back=i.ax*WIDE.ux+i.az*WIDE.uz<-.5?-1:1;i.ux=WIDE.ux*back;i.uz=WIDE.uz*back;i.pitch=WIDE.pitch;return i;
}

const clamp=(v:number,a:number,b:number)=>v<a?a:v>b?b:v;
const smooth=(u:number)=>u*u*(3-2*u);

export function createUpView(){
  let c=1,n=0;// cos / sin of the steepness
  // fit: the four edges' lines (see the top of the file); points are (right r, forward f, up y) from the middle of the pitch, in the VIEW's axes
  let A=0,B=0,C=0,D=0,tl=0,tr=0,tt=0,tb=0;
  const reset=()=>{A=C=-Infinity;B=D=Infinity;};
  const add=(r:number,f:number,y:number)=>{const w=f*c-y*n,v=f*n+y*c;A=Math.max(A,v-tt*w);B=Math.min(B,v+tb*w);C=Math.max(C,r-tr*w);D=Math.min(D,r+tl*w);};
  const fit=()=>Math.min((B-A)/(tt+tb),(D-C)/(tl+tr));// the forward place of the closest lens that holds them all
  // a pitch point (across x, along y toward the goal we attack) in the view's axes
  let k1=1,k2=0;const q={r:0,f:0},turnTo=(x:number,y:number)=>{q.r=x*k1+y*k2;q.f=y*k1-x*k2;return q;};
  // the point q pulled toward me just far enough that a lens `far` m from me still holds us both
  const reach=(y:number,mr:number,mf:number,far:number)=>{
    const span=(tt+tb)*far,df=clamp(q.f-mf,-(span-2.2*(c+tt*n))/(n+tb*c),(span-y*(c+tt*n))/Math.max(.05,n-tt*c));
    const d=far+df*c-y*n;q.f=mf+df;q.r=clamp(q.r,mr-tl*d-tr*far,mr+tr*d+tl*far);
  };
  const last={cx:0,cz:0,ux:0,uz:-1,tl:0,tr:0,tt:0,tb:0};
  const s={
    /** Ready (it has a place of its own). */
    on:false,
    /** The lens in the view's axes: right, up the picture, forward; their speeds. */
    er:0,ev:0,ew:0,vr:0,vv:0,vw:0,
    /** Metres from me to the lens; the team-mate's ring as the picture sees it, from me. */
    dist:0,tr:0,tf:0,tw:0,
    /** The ball's last place on the pitch and its pace. */
    bx:NaN,by:NaN,px:0,py:0,
    /** Where it wants to be this frame (tests, tools). */
    want:{r:0,v:0,w:0,dist:0},
    /** Where I was, and how far outside the free part I may still be (tan units × m): only right after a change of player. */
    mr:NaN,mf:NaN,slack:0,
    reset(){s.on=false;s.vr=s.vv=s.vw=0;s.tw=0;s.bx=s.by=s.mr=s.mf=NaN;s.px=s.py=s.slack=0;},
    /** Is this spot on the ground in the free part of the picture now? (Who gets my pass, who may become me.) */
    sees(x:number,z:number){if(!s.on)return false;const l=last,dx=x-l.cx,dz=z-l.cz,r=-dx*l.uz+dz*l.ux-s.er,f=dx*l.ux+dz*l.uz,d=f*c-s.ew,u=f*n-s.ev;return d>1&&r<=l.tr*d&&r>=-l.tl*d&&u<=l.tt*d&&u>=-l.tb*d;},
    /** One frame: the lens (eye) and a point on its line of sight into `out`. */
    step(i:UpInput,dt:number,reduced:boolean,out:JoinCamFrame){
      const F=i.h/2/i.tanV;tl=(i.w/2-i.left)/F;tr=(i.w/2-i.right)/F;tt=(i.h/2-i.top)/F;tb=(i.h/2-i.bottom)/F;c=Math.cos(i.pitch);n=Math.sin(i.pitch);
      // the pitch's axes: across (-az, ax), along (ax, az); the view's: right (-uz, ux), forward (ux, uz)
      k1=i.ax*i.ux+i.az*i.uz;k2=-i.ax*i.uz+i.az*i.ux;
      const px=-i.az,pz=i.ax,xm=(i.mx-i.cx)*px+(i.mz-i.cz)*pz,ym=(i.mx-i.cx)*i.ax+(i.mz-i.cz)*i.az,far=i.tall?UP.far:Math.max(i.near,Math.min(UP.farWide,i.near*UP.times));
      turnTo(xm,ym);const mr=q.r,mf=q.f,wm=mf*c;
      if(reduced&&!(Math.hypot(mr-s.mr,mf-s.mf)<2))s.on=false;// reduced motion: another player is a cut, not a pan
      // 1. everyone who has to be in the picture
      reset();add(mr,mf,0);add(mr,mf,2.2);
      let br=mr;
      if(Number.isFinite(i.bx+i.bz)){const x=(i.bx-i.cx)*px+(i.bz-i.cz)*pz,a=(i.bx-i.cx)*i.ax+(i.bz-i.cz)*i.az,y=clamp(i.by-i.ground,0,4);
        if(dt>0){const ux=(x-s.bx)/dt,uy=(a-s.by)/dt,k=1-Math.exp(-dt*UP.pace);if(Math.hypot(ux,uy)<UP.throwIn){s.px+=(ux-s.px)*k;s.py+=(uy-s.py)*k;}else s.px=s.py=0;}s.bx=x;s.by=a;
        turnTo(clamp(x+s.px*UP.lead,-i.hw-2,i.hw+2),clamp(a+s.py*UP.lead,-i.hl-2,i.hl+2));reach(0,mr,mf,far);add(q.r,q.f,0);
        if(Number.isFinite(i.nx+i.nz)){turnTo((i.nx-i.cx)*px+(i.nz-i.cz)*pz,(i.nx-i.cx)*i.ax+(i.nz-i.cz)*i.az);reach(0,mr,mf,far);add(q.r,q.f,0);}
        turnTo(x,a);reach(y,mr,mf,far);br=q.r;add(q.r,q.f,0);if(y>.5)add(q.r,q.f,y);}
      // the goal: when I am near it, or when the ball is on its way to one of us who will be (he can shoot at once, a picture cannot jump)
      const ahead=(y:number)=>smooth(clamp(1-(i.hl-y-i.range-UP.sure)/(UP.soon-UP.sure),0,1));let g=ahead(ym);
      if(g>0&&Number.isFinite(s.bx)&&!(Math.hypot(i.nx-i.mx,i.nz-i.mz)<.5))g*=Math.max(ahead(s.by),1-smooth(clamp((Math.hypot(s.bx-xm,s.by-ym)-UP.away)/(UP.gone-UP.away),0,1)));
      if(i.nx===i.tx&&i.nz===i.tz)g=Math.max(g,ahead((i.nx-i.cx)*i.ax+(i.nz-i.cz)*i.az));
      if(g>0){const h=i.goalW/2+.35,top=(i.goalH+.25)*g;for(let k=-1;k<=1;k+=2){for(let e=0;e<=1;e++){turnTo(xm+(k*h-xm)*g,ym+(i.hl-ym)*g);reach(e*top,mr,mf,far);add(q.r,q.f,e*top);}}}
      const all=wm-fit();
      // the team-mate with the ring: only as far as `mate`
      const tOn=Number.isFinite(i.tx+i.tz),hop=!s.on?1:1-Math.exp(-dt*UP.hop);
      if(tOn){turnTo((i.tx-i.cx)*px+(i.tz-i.cz)*pz,(i.tx-i.cx)*i.ax+(i.tz-i.cz)*i.az);const r=q.r-mr,f=q.f-mf;if(s.tw<=.01){s.tr=r;s.tf=f;}else{s.tr+=(r-s.tr)*hop;s.tf+=(f-s.tf)*hop;}}
      s.tw+=((tOn?1:0)-s.tw)*hop;
      const tw=s.tw*(i.tall?1-UP.mateNear*g:1);
      if(tw>.01){q.r=mr+s.tr*tw;q.f=mf+s.tf*tw;reach(0,mr,mf,Math.max(i.tall?UP.mate:i.near*UP.mateWide,Math.min(far,all)));add(q.r,q.f,0);}
      // 2. how far back
      const want=clamp(wm-fit(),i.tall?i.near*(1-UP.closer*g):i.near,far);
      s.dist=!s.on?want:s.dist+(want-s.dist)*(1-Math.exp(-dt*(want>s.dist?UP.out:UP.in+UP.inNear*g)));
      const w=wm-s.dist;let v=mf*n,r=mr;// (wide: I stand in the middle, as everywhere on the island)
      if(i.tall){
        // 3. up and down the picture: I stand low in it; at either end of the pitch the view stops
        v+=(i.top+(i.h-i.top-i.bottom)*UP.me-i.h/2)/F*s.dist;
        const gv=i.hl*n+i.goalH*c,gw=i.hl*c-i.goalH*n,hi=gv-(i.h/2-i.top-UP.goalLow-(UP.goalLowNear-UP.goalLow)*g)/F*(gw-w),lo=-i.hl*n+(i.h/2-i.bottom-UP.ownHigh)/F*(-i.hl*c-w);
        v=lo>hi?(lo+hi)/2:clamp(v,lo,hi);
        // 4. sideways: between me and the ball, and no farther out than the touchline
        const half=(tl+tr)/2*s.dist,lim=Math.max(0,i.hw+UP.side-half);r=clamp((mr+br)/2,-lim,lim);
      }
      {const a=A+tt*w,b=B-tb*w;v=a>b?(a+b)/2:clamp(v,a,b);}
      {const a=C+tr*w,b=D-tl*w;r=a>b?(a+b)/2:clamp(r,a,b);}
      // I am always in the picture, whatever else is not
      v=clamp(v,mf*n+2.2*c-tt*(wm-2.2*n-w),mf*n+tb*(wm-w));r=clamp(r,mr-tr*(wm-w),mr+tl*(wm-w));
      s.want.r=r;s.want.v=v;s.want.w=w;s.want.dist=want;
      // 5. the glide
      if(!s.on||!(dt<.5)){s.on=true;s.er=r;s.ev=v;s.ew=w;s.vr=s.vv=s.vw=0;}
      else if(dt>0){const p=UP.glide,e=Math.exp(-p*dt),dr=s.er-r,dv=s.ev-v,dw=s.ew-w,kr=(s.vr+p*dr)*dt,kv=(s.vv+p*dv)*dt,kw=(s.vw+p*dw)*dt;
        let nr=r+(dr+kr)*e,nv=v+(dv+kv)*e,nw=w+(dw+kw)*e;s.vr=(s.vr-p*kr)*e;s.vv=(s.vv-p*kv)*e;s.vw=(s.vw-p*kw)*e;
        const go=Math.hypot(nr-s.er,nv-s.ev,nw-s.ew),top=UP.top*s.dist,max=top*dt;if(go>max){const k=max/go;nr=s.er+(nr-s.er)*k;nv=s.ev+(nv-s.ev)*k;nw=s.ew+(nw-s.ew)*k;const sp=Math.hypot(s.vr,s.vv,s.vw);if(sp>top){const z=top/sp;s.vr*=z;s.vv*=z;s.vw*=z;}}
        s.er=nr;s.ev=nv;s.ew=nw;}
      // my own player never leaves the picture; one who becomes me from outside it gets there in a glide, not in a jump
      {const d0=wm-s.ew,loR=mr-tr*d0,hiR=mr+tl*d0,loV=mf*n+2.2*c-tt*(d0-2.2*n),hiV=mf*n+tb*d0,offR=s.er<loR?loR-s.er:s.er>hiR?hiR-s.er:0,offV=s.ev<loV?loV-s.ev:s.ev>hiV?hiV-s.ev:0,off=Math.hypot(offR,offV);
        if(!(Math.hypot(mr-s.mr,mf-s.mf)<2))s.slack=off;else s.slack=Math.min(off,Math.max(0,s.slack-UP.top*.7*s.dist*dt));s.mr=mr;s.mf=mf;
        if(off>s.slack){const k=(off-s.slack)/off;s.er+=offR*k;s.ev+=offV*k;}}
      // the lens in the world: from (forward, up the picture) back to (along the ground, height)
      last.cx=i.cx;last.cz=i.cz;last.ux=i.ux;last.uz=i.uz;last.tl=tl;last.tr=tr;last.tt=tt;last.tb=tb;
      const es=s.ew*c+s.ev*n,eh=-s.ew*n+s.ev*c,ls=es+c*s.dist;
      out.ex=i.cx-i.uz*s.er+i.ux*es;out.ey=i.ground+eh;out.ez=i.cz+i.ux*s.er+i.uz*es;
      out.lx=i.cx-i.uz*s.er+i.ux*ls;out.ly=out.ey-n*s.dist;out.lz=i.cz+i.ux*s.er+i.uz*ls;
    },
  };
  return s;
}
/** The near look of the camera button in the same direction: me in the middle, a bit more than half the usual distance. */
export function upClose(mx:number,mz:number,ax:number,az:number,ground:number,out:JoinCamFrame){
  const d=UP.near.other*.55,b=Math.cos(UP.pitch)*d;out.lx=mx+ax*3;out.ly=ground+.6;out.lz=mz+az*3;out.ex=out.lx-ax*b;out.ey=out.ly+Math.sin(UP.pitch)*d;out.ez=out.lz-az*b;
}

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
/** One smooth turn from the lens as it was drawn to where it has to be now: when a match starts or ends, and when the side we play for
 *  changes. The lens swings round me on an arc (never over my head), I keep my place on the way. */
export function createUpTurn(){
  // a lens as seen from a point P: its yaw and pitch, how far P is along its sight, and how far beside / above P it aims
  const a={y:0,p:0,d:1,r:0,u:0},b={y:0,p:0,d:1,r:0,u:0};
  const read=(o:typeof a,ex:number,ey:number,ez:number,fx:number,fy:number,fz:number,x:number,y:number,z:number)=>{
    const l=Math.hypot(fx,fy,fz)||1;fx/=l;fy/=l;fz/=l;o.y=Math.atan2(fx,fz);o.p=Math.asin(clamp(fy,-1,1));
    const dx=x-ex,dy=y-ey,dz=z-ez;o.d=Math.max(4,dx*fx+dy*fy+dz*fz);
    const h=Math.hypot(fx,fz)||1e-6,rx=-fz/h,rz=fx/h;o.r=-(dx*rx+dz*rz);o.u=-(dx*-rz*fy+dy*h+dz*rx*fy);
  };
  const s={
    on:false,t:0,dur:0,
    /** Start from a drawn lens (its place and sight) toward the lens it has to be; (x, y, z) = me. */
    start(e:JoinCamFrame,to:JoinCamFrame,x:number,y:number,z:number){
      read(a,e.ex,e.ey,e.ez,e.lx-e.ex,e.ly-e.ey,e.lz-e.ez,x,y,z);read(b,to.ex,to.ey,to.ez,to.lx-to.ex,to.ly-to.ey,to.lz-to.ez,x,y,z);
      s.on=true;s.t=0;s.dur=Math.max(UP.turnMin,UP.turn*Math.abs(wrap(b.y-a.y))/Math.PI);
    },
    /** One frame: `to` = the lens it has to be now; the lens on the way into `out` (may be the same object). */
    step(dt:number,to:JoinCamFrame,x:number,y:number,z:number,out:JoinCamFrame){
      if(!s.on)return false;s.t+=dt;const w=smooth(clamp(s.t/s.dur,0,1));if(s.t>=s.dur)s.on=false;
      read(b,to.ex,to.ey,to.ez,to.lx-to.ex,to.ly-to.ey,to.lz-to.ez,x,y,z);
      const yaw=a.y+wrap(b.y-a.y)*w,p=a.p+(b.p-a.p)*w,d=a.d+(b.d-a.d)*w,r=a.r+(b.r-a.r)*w,u=a.u+(b.u-a.u)*w;
      const h=Math.cos(p),fx=Math.sin(yaw)*h,fy=Math.sin(p),fz=Math.cos(yaw)*h,rx=-Math.cos(yaw),rz=Math.sin(yaw);
      out.lx=x+rx*r-rz*fy*u;out.ly=y+h*u;out.lz=z+rz*r+rx*fy*u;out.ex=out.lx-fx*d;out.ey=out.ly-fy*d;out.ez=out.lz-fz*d;return true;
    },
  };
  return s;
}

/** Where the pointer at the edge of the screen sits for someone at (nx, ny), seen from (ox, oy) (-1..1, y up): on the line to him, where it leaves the free part of the
 *  screen (`up` / `down` px over and under the middle). From me (`mine`) it keeps 66 px away, down to `low`, or steps aside, so it never lies on me or on my ball. */
export function edgeSpot(o:{x:number;y:number;deg:number},W:number,H:number,up:number,down:number,low:number,nx:number,ny:number,ox=0,oy=0,mine=false){
  const hx=W/2-30,mx=ox*W/2,my=-oy*H/2,sx=clamp(mx,1-hx,hx-1),sy=clamp(my,1-up,down-1),dx=nx*W/2-sx,dy=-ny*H/2-sy,k=Math.max(dx<0?-dx/(hx+sx):dx/(hx-sx),dy<0?-dy/(up+sy):dy/(down-sy),1);
  let x=sx+dx/k,y=sy+dy/k;
  if(mine&&Math.hypot(x-mx,y-my)<66){const q=66/(Math.hypot(dx,dy)||1);x=clamp(mx+dx*q,-hx,hx);y=clamp(my+dy*q,-up,low);
    if(Math.hypot(x-mx,y-my)<56){if(Math.abs(dx)>Math.abs(dy))y=my+62<=low?my+62:my-100;else x=mx<0?mx+62:mx-62;}}
  o.x=Math.round(W/2+x);o.y=Math.round(H/2+y);o.deg=Math.round(Math.atan2(dy,dx)*180/Math.PI);
}
