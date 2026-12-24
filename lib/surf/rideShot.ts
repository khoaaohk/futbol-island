/**
 * Slow motion. In the tunnel the camera button does more than change the view (owner, Dec 23): time runs at a fifth and the lens leaves its
 * place: into the wall of the wave behind the surfer, along inside it with the surfer seen through the water, out again ahead of them, and round them in one
 * curve past the Side and the Close view to where it came from. Pure numbers (tests/surf-shot.cjs flies it), drawn by duckHost.ts while it is under water.
 *
 * Inside the wall the place is built ON the surface: a point of the wave's face and `d`, metres in front of it (+) or behind it (-). So the wash over the
 * glass follows the real distance to the water, and the lens never rests on the line. The ride itself goes on, in slow time and safely (S.shot).
 */
import {TIP_T,nearestT,sideView,waveAt,wavePoint} from './waveShape';
import type {RideSim} from './rideSim';
type State=RideSim['state'];type View={x:number;y:number;z:number;lx:number;ly:number;lz:number;fov:number;roll:number;inside:number};
const mix=(a:number,b:number,k:number)=>a+(b-a)*k,ease=(u:number)=>u<=0?0:u>=1?1:u*u*u*(u*(6*u-15)+10),part=(t:number,a:number,b:number)=>ease((t-a)/(b-a)),
 /** Starts and ends softly, even in between: for turning round somebody. */glide=(u:number)=>{const s=.24,p=1/(1-s);return u<=0?0:u>=1?1:u<s?p*u*u/2/s:u>1-s?1-p*(1-u)*(1-u)/2/s:p*(u-s/2);};
export const SHOT={/** Seconds of the flight; it is flown at `easy` of that, and at `wet` going through the water, which you want to see (owner, Dec 23): about 8.5 s in all. */length:6,easy:.85,wet:.5,/** Speed of the ride meanwhile. */pace:.2,/** A tap: seconds until the glass is covered, and until it is clear again. */cover:.12,clear:.26,/** The water line crosses the glass. */line:.6,
 /** The lens keeps this far from the surfer's middle, and from water it does not mean to go through. */body:1.35,dry:.45,/** Seconds of the ride's own time in which you still cannot fall afterwards. */grace:.6} as const;
/** When (s): towards the wall, through it, out again, round, home. */
const T={lead:1.2,wall:[0,1],in:[.7,1.75],out:[2.0,3.0],leave:[2.75,3.6],round:[2.25,5.75],home:[4.6,6]} as const;
export function createShot(){
 const w=wavePoint(),q=[0,0,0,0];let t=-1,dive=false,grace=0,skip=-1,d=1,veil=0,clearing=false,way=1,wet=0,under=false,line=1,want=false,fresh=false,was_=false,from=0,since=0;const side={x:0,y:-1};
 /** How fast the flight runs now; the ride slows down with it, so the wave goes no further than before. */
 const flow=()=>dive?mix(SHOT.easy,SHOT.wet,part(t,T.in[0]-.25,T.in[0]+.25)*(1-part(t,T.out[1]-.35,T.out[1]+.2))):SHOT.easy;
 const L={/** The water line after the lens changed sides, 0..1, and the side of the picture it comes from. */get line(){return line;},side,/** Something of it is still on the glass: draw it until this is false. The water line runs longer than the wash; it once stopped half way with the old picture above it (owner, Dec 23). */get busy(){return t>=0||veil>0||wet>0||line<1;},/** Running. */get on(){return t>=0;},get t(){return t;},get under(){return under;},/** The wash over the glass, as duckCamera's. */get veil(){return veil;},get clearing(){return clearing;},get way(){return way;},/** 1 just out of the water .. 0 dry: drops run off the glass. */get wet(){return wet;},
  get pace(){return skip>=0?1:t>SHOT.length-.7?mix(SHOT.pace*SHOT.easy,1,(t-SHOT.length+.7)/.7):SHOT.pace*flow();},
  skip(){if(t>=0&&skip<0)skip=0;},
  /** Every frame, before the ride's camera: which of its views it holds. The flight leaves from the view you had and lands in the one you chose; the change itself
   *  happens while the lens is inside the wall, where neither shows. Your own eyes glide to Behind first and from there last. */
  view(chosen:number,S:State){const tube=S.phase==='ride'&&S.inTunnel;if(tube&&!was_)fresh=true;was_=tube;if(!tube&&t<0)want=false;S.film=tube&&fresh&&t<0&&!want;
   const seat=(v:number)=>v===3?0:v;return t>=0?seat(dive&&t<2?from:chosen):want?seat(from):chosen;},
  /** The camera button inside the tunnel: once for every tunnel it starts the flight. False = only another view. */
  ask(now:number,S:State){if(!S.film)return false;want=true;fresh=false;S.film=false;from=now;since=0;return true;},
  /** For films and tests: now. */
  begin(through:boolean){t=0;dive=through;skip=-1;veil=wet=0;under=false;},
  /** Starts it: at once when the lens is under the roof, or after half a second wherever it is. */
  look(S:State,inside:number,dt:number,through:boolean){if(!want||t>=0||veil>0||S.phase!=='ride')return false;since+=dt;if((inside<.85||from===3)&&since<.5)return false;want=false;L.begin(through);return true;},
  /** Moves `C` in place. `dt` = real time, `ride` = the ride's own. */
  update(C:View,S:State,dt:number,ride:number,aspect:number){line=Math.min(1,line+dt/SHOT.line);
   if(t<0){veil=skip>=0?Math.max(0,1-(skip+=dt)/SHOT.clear):0;if(veil<=0)skip=-1;clearing=true;under=false;wet=Math.max(0,wet-dt/1.9);grace=Math.max(0,grace-ride);S.shot=grace>0?1:0;return L;}
   t+=dt*(dive&&skip<0?flow():1);if(S.phase!=='ride'&&S.phase!=='air'&&S.phase!=='popup')L.skip();
   if(skip>=0){skip+=dt;const k=skip/SHOT.cover;veil=Math.max(veil,Math.min(1,k));clearing=false;if(k>=1){t=-1;line=0;side.x=0;side.y=-1;skip=0;veil=1;wet=0;under=false;grace=SHOT.grace;clearing=true;way=-1;S.shot=1;return L;}}
   if(t>=SHOT.length){t=-1;grace=SHOT.grace;S.shot=1;veil=0;under=false;return L;}
   const P=S.pos,n=S.normal,H=S.spec.H,dir=S.spec.dir,tall=aspect<.8,mx=P.x+n.x*.7,my=P.y+n.y*.7,mz=P.z+n.z*.7,tube=C.inside;
   // round the surfer: angle from straight behind over the sea side (the wall) to ahead, over the beach side and home
   const bx=C.x-P.x,bf=dir*(C.z-P.z),r0=Math.hypot(bx,bf),a0=Math.atan2(-bx,-bf);
   let a:number,r:number,up:number,off:number,along=0;
   if(dive){const k=glide((t-T.round[0])/(T.round[1]-T.round[0]));along=mix(from===1?-3.6:3.7,Math.max(-3.6,Math.min(3.7,bf))/* home is ahead of you (Side) or behind you */,k);a=mix(Math.PI-.05,a0+2*Math.PI,k);off=1-part(t,T.home[0],T.home[1]);const close=Math.exp(-Math.pow((k-.72)/.16,2));r=mix(tall?4.3:4.6,r0,part(t,T.home[0]-.6,T.home[1]))-(tall?1.0:1.5)*close;up=1.15-.45*close;}
   else{const k=Math.sin(Math.PI*ease(t/SHOT.length));a=a0-.85*k;r=mix(r0,Math.min(r0,tall?4.6:5),k);up=1.15;off=k;}
   let x=P.x-r*Math.sin(a),y=Math.max(P.y+up,.6),z=P.z-dir*r*Math.cos(a);
   // under the roof there is no way round outside: along the middle of the tube, past the surfer's shoulder
   if(tube>0){x=mix(x,Math.max(.1615*H+.05*H,P.x+.6),tube);y=mix(y,Math.max(.42*H,P.y+1.5),tube);z=mix(z,P.z+dir*(dive?along:-Math.cos(a)*Math.min(r,3.6)),tube);}
   // the wall: a point of the wave's face beside the surfer, and how far in front of it or behind it
   d=1;let wall=0;if(dive){wall=part(t,T.wall[0],T.wall[1])*(1-part(t,T.leave[0],T.leave[1]));
    if(wall>0){const f=mix(from===1?3.6:-2.7,from===1?-3.4:3.9/* from the Side you are ahead already: through the wall the other way */,glide((t-.45)/(T.out[1]+.05))),D=S.D+f/H;sideView(S.D,S.t,S.spec,q);const tw=Math.max(TIP_T+.09,S.t-(.75+.06*H)/(H*Math.max(.5,Math.hypot(q[2],q[3]))));waveAt(D,tw,S.waveTime,S.spec,w);
     const deep=1.15+.12*H,nx=w.normal.x,ny=w.normal.y,nz=w.normal.z;let most=deep;
     // no deeper than the wave is thick there
     for(let i=0;i<4;i++){const px=w.pos.x-nx*most,py=w.pos.y-ny*most,tb=nearestT(D,px,py,S.spec,0,TIP_T);sideView(D,tb,S.spec,q);const gap=Math.hypot(px-q[0]*H,py-q[1]*H);if(gap<.95)most=Math.max(.79,most-(1-gap));else break;}
     d=mix(mix(1.05,-most,glide((t-T.in[0])/(T.in[1]-T.in[0]))),1.25,glide((t-T.out[0])/(T.out[1]-T.out[0])));
     x=mix(x,w.pos.x+nx*d,wall);y=mix(y,w.pos.y+ny*d,wall);z=mix(z,w.pos.z+nz*d,wall);}
    if(t<2)off=1;}
   // from the lens's own place and back to it
   const go=dive?Math.min(ease(t/T.lead),off):off;x=mix(C.x,x,go);y=mix(C.y,y,go);z=mix(C.z,z,go);
   // never through the body or the board
   for(let i=-1;i<=1;i++){const cx=i?P.x+S.nose.x*.7*i:mx,cy=i?P.y+S.nose.y*.7*i:my+.1,cz=i?P.z+S.nose.z*.7*i:mz,vx=x-cx,vy=y-cy,vz=z-cz,l=Math.hypot(vx,vy,vz)||1,need=i?1.1:SHOT.body;if(l<need){x+=vx/l*(need-l);y+=vy/l*(need-l);z+=vz/l*(need-l);}}
   // nor into water it does not mean
   {const k=1-wall;if(k>.02){const De=S.D+dir*(z-P.z)/H;for(let i=0;i<3;i++){const tn=nearestT(De,x,y,S.spec,.02,1);waveAt(De,tn,S.waveTime,S.spec,w);const m=1/(Math.hypot(w.normal.x,w.normal.y)||1),vx=w.normal.x*m,vy=w.normal.y*m,air=(x-w.pos.x)*vx+(y-w.pos.y)*vy;if(air<SHOT.dry){x+=vx*(SHOT.dry-air)*k;y+=vy*(SHOT.dry-air)*k;}else break;}}}
   // the wash over the glass comes and goes with the distance to the water
   const was=under;under=wall>.999&&d<(t<(T.in[1]+T.out[0])/2?.34:0)/* going in, before the near end of the picture cuts the wall open */;if(skip<0){veil=wall>.9?1-ease((Math.abs(d)-.2)/.62):0;clearing=t>(T.in[0]+T.in[1])/2&&(t<(T.in[1]+T.out[0])/2||d>0&&t>T.out[0]);way=t<(T.in[1]+T.out[0])/2?1:-1;}
   if(was!==under){line=0;const o=under?-1:1,lx=C.lx-C.x,lz=C.lz-C.z,h=Math.hypot(lx,lz)||1,v=w.normal;side.x=o*(-v.x*lz+v.z*lx)/h;side.y=o*v.y;}
   if(was&&!under)wet=1;else wet=Math.max(0,wet-dt/1.9);
   S.shot=under?2:1;
   // looks at the surfer all the way, from its own direction and back to it
   let ux=mx-x,uy=my+.15-y,uz=mz-z;const l=Math.hypot(ux,uy,uz)||1,g=dive?Math.min(ease(t/.8),off):off,bx1=C.lx-C.x,by1=C.ly-C.y,bz1=C.lz-C.z;ux=mix(bx1,ux/l,g);uy=mix(by1,uy/l,g);uz=mix(bz1,uz/l,g);const m=1/(Math.hypot(ux,uy,uz)||1);
   C.x=x;C.y=y;C.z=z;C.lx=x+ux*m;C.ly=y+uy*m;C.lz=z+uz*m;C.fov=mix(C.fov,(tall?72:58)+(tall?9:4)*wall,go);C.roll*=1-go;return L;}};
 return L;
}
export type Shot=ReturnType<typeof createShot>;
