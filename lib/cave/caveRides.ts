// WHAT ONE RIDES IN THE SEA CAVE (?shore=1&cave=1; Jan 2 2027, Khoa: "For the caverns, allow changing to the other vehicles"): the manta, the submarine and the sailfish go the whole way, pool to sea.
// In here each is a smaller, slower, nimbler one of itself (INSIDE); it changes little by little as one comes in through the mouth, and back outside. Its real outline (BODY) is held between floor, roof and walls as one
// stiff thing: what touches moves it aside and turns it a little, so it slides along. Pure sums, nothing made per call. lib/under/drive.ts and swim.ts ask through `place.cave`; without the cave, or out at sea, they get their own numbers back.
import {HULLS,type Hull,type HullSpec} from '../under/drive';
import {MANTA} from '../under/swim';
import {PILLARS} from './shape';
import type {CavePlan} from './types';
export type Ride='manta'|Hull;
/** size: as part of the real one. The rest: metres a second, radians a second, and how fast it answers. */
export const INSIDE={
 sub:{size:.70,top:6.4,rush:8.6,go:1.7,coast:1.3,turn:1.95,turnEase:5,grip:15,back:1.8,lift:2},
 sailfish:{size:.64,top:8,rush:10.4,go:2.1,coast:1.5,turn:2.35,turnEase:7,grip:17,back:2,lift:2.2},
 manta:{size:.70,top:5.5,rush:7.2,go:1.7,turn:1.9,turnEase:5},
} as const;
/** The outline as balls: x (side), y (up), z (nose), radius; metres of the full size, round the point that drive.ts / swim.ts move. tests/cave-rides.cjs lays the real models over it. */
type Ball=readonly [number,number,number,number];
export const BODY:Readonly<Record<Ride,readonly Ball[]>>={
 sub:[[0,-.05,.02,.95],[1.08,-.05,.02,.05],[-1.08,-.05,.02,.05],[0,-.05,1.1,.05],[0,-1.13,.02,.05],[0,-.05,-1.38,.05],[.76,-.05,.78,.05],[-.76,-.05,.78,.05],[.67,-.72,.54,.05],[-.67,-.72,.54,.05],[0,-.7,.88,.05],[0,-.5,1.0,.08],[.3,-.48,.97,.08],[-.3,-.48,.97,.08],[.67,-.72,-.5,.05],[-.67,-.72,-.5,.05],[.59,.49,.74,.05],[-.59,.49,.74,.05],[0,1.52,.04,.05],[.62,1.15,.04,.08],[-.62,1.15,.04,.08],[0,1.15,.68,.08],[.40,1.18,.46,.10],[-.40,1.18,.46,.10],[0,1.15,-.6,.08],[.6,1.49,-.44,.1],[-1.49,-.37,-.62,.04],[1.49,-.37,-.62,.04],[-1.25,-.3,-.4,.12],[1.25,-.3,-.4,.12],[-.38,.38,-1.2,.1],[.38,.38,-1.2,.1],[-.38,-.38,-1.2,.1],[.38,-.38,-1.2,.1],[-.87,.48,-.53,.23],[.87,.48,-.53,.23],[0,.64,-.93,.23]],
 sailfish:[[1.19,-.43,-.23,.07],[-1.19,-.43,-.23,.07],[0,.04,.1,.56],[0,0,.85,.46],[0,0,1.55,.24],[0,0,2.15,.12],[0,0,2.55,.10],[0,.60,-.10,.38],[0,.02,-.80,.48],[0,.12,-1.55,.36],[0,.95,-1.15,.24],[0,.95,-1.80,.28],[0,.55,-2.05,.24],[0,-.58,-2.08,.24],[-1.12,-.42,-.15,.20],[1.12,-.42,-.15,.20],[-.55,-.46,.1,.30],[.55,-.46,.1,.30]],
 manta:[[0,-.30,.1,.46],[-.32,-.40,1.1,.28],[.32,-.40,1.1,.28],[-.26,-.42,1.34,.10],[.26,-.42,1.34,.10],[-.5,-.38,.62,.34],[.5,-.38,.62,.34],[-.55,-.38,-.55,.32],[.55,-.38,-.55,.32],[-.98,-.34,-.0,.42],[.98,-.34,-.0,.42],[-1.22,-.28,.0,.14],[1.22,-.28,.0,.14],[-1.35,-.25,-.25,.20],[1.35,-.25,-.25,.20],[-1.67,-.15,-.45,.05],[1.67,-.15,-.45,.05],[0,-.30,-1.1,.26],[0,-.30,-2.2,.16],[0,.10,.75,.30],[0,.05,-.6,.30]],
};
/** How hard it is to turn: metres squared (full size). */
const INERT:Readonly<Record<Ride,readonly [number,number]>>={sub:[1.8,6],sailfish:[2.6,7],manta:[2.4,7]};
export type Pose={x:number;y:number;z:number;yaw:number;pitch:number;roll:number;/** It has hung there for a while: now it is only moved aside, so that the nose can come round. */stiff?:boolean;way?:number};
type Mutable<T>={-readonly [K in keyof T]:T[K]};
const sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);},mix=(a:number,b:number,k:number)=>a+(b-a)*k;
/** Eight ways, as cosines; two steps on are the sines. */
const ROUND=Float64Array.from({length:10},(_,i)=>Math.cos((i-2)*Math.PI/4));
/** Seconds to become the small one. */
export const SHRINK=1.1;
export type CaveRides=ReturnType<typeof createCaveRides>;
export function createCaveRides(plan:CavePlan,at:{x:number;z:number},/** Metres past the mouth where the sea takes over. */past:(x:number,z:number)=>number,sill:number){
 const E=plan.nodes.E,p={x:0,y:0,z:0};let raw=0,k=0,cap=99;
 const specs:Record<Hull,Mutable<HullSpec>>={sub:{...HULLS.sub},sailfish:{...HULLS.sailfish,ends:HULLS.sailfish.ends.map(e=>[e[0],e[1]] as [number,number])}},ray:{-readonly [K in keyof typeof MANTA]:number}={...MANTA};
 const blend=()=>{for(const w of ['sub','sailfish'] as const){const a=HULLS[w],c=INSIDE[w],o=specs[w],s=mix(1,c.size,k);o.top=mix(a.top,c.top,k);o.rush=mix(a.rush,c.rush,k);o.go=mix(a.go,c.go,k);o.coast=mix(a.coast,c.coast,k);o.turn=mix(a.turn,c.turn,k);o.turnEase=mix(a.turnEase,c.turnEase,k);o.grip=mix(a.grip,c.grip,k);o.back=mix(a.back,c.back,k);o.lift=mix(a.lift,c.lift,k);
   o.body=a.body*s;o.long=a.long*s;o.gap=a.gap*s;o.hard=a.hard*s;o.seat=a.seat*s;o.rest=a.rest*s;o.ceil=a.ceil*mix(1,.8,k);for(let i=0;i<a.ends.length;i++){const e=o.ends[i] as [number,number];e[0]=a.ends[i][0]*s;e[1]=a.ends[i][1]*s;}}
  const c=INSIDE.manta,s=mix(1,c.size,k);ray.top=mix(MANTA.top,c.top,k);ray.rush=mix(MANTA.rush,c.rush,k);ray.go=mix(MANTA.go,c.go,k);ray.turn=mix(MANTA.turn,c.turn,k);ray.turnEase=mix(MANTA.turnEase,c.turnEase,k);ray.body=MANTA.body*s;ray.floorGap=MANTA.floorGap*s;/* (the Night Pitch lies deeper than it likes) */ray.deep=MANTA.deep+20*k;};
 const /** Where the middle was last. */mid={x:0,z:0};
 /** Is there room for a ball: over the floor, under the roof, off the pillars, in its middle and a little to each side (beside a wall the roof comes down steeply, and where two ways meet the floor has steps)? */
 const fits=(x:number,y:number,z:number,r:number)=>{const c=plan.room(x,y,z,r);if(c<0)return false;const s=.75*r,h=.66*r;if(!c)for(let i=0;i<4;i++){const X=i===0?x+s:i===1?x-s:x,Z=i===2?z+s:i===3?z-s:z;if(past(X,Z)>sill-.02)continue;if(plan.room(X,y,Z,h)<0)return false;}
  for(let i=0;i<PILLARS.length;i++){const b=PILLARS[i],X=x-b[0],Z=z-b[1],q=b[2]+r;if(X*X+Z*Z<q*q)return false;}return true;};
 /** A ball back inside by the shortest way; (cx, cz) = the middle of what it belongs to. true = it moved. */
 const free=(o:{x:number;y:number;z:number},r:number,cx=mid.x,cz=mid.z)=>{const x=o.x,y=o.y,z=o.z;if(fits(x,y,z,r))return false;let bx=0,by=0,bz=0;
  /* nearly always it is a hand's breadth; only if there is no room so near, further */for(let most=.45;most<4;most*=6.5){let best=most;for(let j=0;j<12;j++){let hx=0,hy=0,hz=0;if(j===1||j===2)hy=j===1?-1:1;else if(!j){hx=plan.q(x-.04,z)-plan.q(x+.04,z);hz=plan.q(x,z-.04)-plan.q(x,z+.04);}else if(j===3){hx=cx-x;hz=cz-z;if(hx*hx+hz*hz>36)continue;}else{hx=ROUND[j-4];hz=ROUND[j-2];}const l=Math.sqrt(hx*hx+hy*hy+hz*hz);if(l<1e-4)continue;hx/=l;hy/=l;hz/=l;
   let a=0,b=-1;for(let s=.04;s<best;s*=1.6){if(fits(x+hx*s,y+hy*s,z+hz*s,r)){b=s;break;}a=s;}if(b<0)continue;for(let i=0;i<5;i++){const m=(a+b)/2;if(fits(x+hx*m,y+hy*m,z+hz*m,r))b=m;else a=m;}if(b<best){best=b;bx=hx;by=hy;bz=hz;}}
  if(best<most){o.x=x+bx*best;o.y=y+by*best;o.z=z+bz*best;return true;}}return plan.keepIn(o,r);};
 const was:Pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0},came:Pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0},spot:Pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0},good:Pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0},tried:Pose={x:0,y:0,z:0,yaw:0,pitch:0,roll:0},far=(a:Pose,b:Pose)=>Math.sqrt((a.x-b.x)*(a.x-b.x)+(a.y-b.y)*(a.y-b.y)+(a.z-b.z)*(a.z-b.z));let left=false,from:Ride|''='',/** How long it has not gone where it was pushed (s). */hung=0,/** ... and which way round it gets out of there. */round=0,cool=0,/** `good` is clear of the rock. */clean=false,step=1/60;const stand=(a:Pose,b:Pose)=>{a.x=b.x;a.y=b.y;a.z=b.z;a.yaw=b.yaw;a.pitch=b.pitch;};
 /** One after the other, each ball back inside: what touches shifts the whole and turns it a little. `left` = something still stood in the rock at the end. */
 const press=(w:Ride,e:number,o:Pose,most:number)=>{const size=(1-(1-INSIDE[w].size)*k)*e,B=BODY[w],I=INERT[w],iy=I[0]*size*size,ip=I[1]*size*size;let any=false;
   left=true;for(let n=0;n<most;n++){let moved=false;const turn=n<most-2&&!o.stiff;for(let i=0;i<B.length;i++){const b=B[i],cy=Math.cos(o.yaw),sy=Math.sin(o.yaw),cp=Math.cos(o.pitch),sp=Math.sin(o.pitch),cr=Math.cos(o.roll),sr=Math.sin(o.roll);
     // rolled, tipped, turned (the order of the models: YXZ)
     const bx=b[0]*size,by=b[1]*size,bz=b[2]*size,x1=bx*cr-by*sr,y1=bx*sr+by*cr,y2=y1*cp+bz*sp,z2=bz*cp-y1*sp,ax=x1*cy+z2*sy,az=z2*cy-x1*sy;
     const x=o.x+ax+at.x,y=o.y+y2,z=o.z+az+at.z,r=b[3]*size+.06;if(past(x,z)>sill-.02)continue;p.x=x;p.y=y;p.z=z;if(!free(p,r,i?o.x+at.x:mid.x,i?o.z+at.z:mid.z))continue;
     const dx=p.x-x,dy=p.y-y,dz=p.z-z,d=Math.sqrt(dx*dx+dy*dy+dz*dz);if(d<2e-4)continue;moved=any=true;if(!turn){o.x+=dx;o.y+=dy;o.z+=dz;continue;}
     const nx=dx/d,ny=dy/d,nz=dz/d,ty=az*nx-ax*nz,fx=sy*cp,fz=cy*cp,l=ax*fx+y2*sp+az*fz,u=y1,tp=l*(ny*cp-sp*(nx*sy+nz*cy))-u*(nx*fx+ny*sp+nz*fz),f=d/(1+ty*ty/iy+tp*tp/ip);
     o.x+=nx*f;o.y+=ny*f;o.z+=nz*f;o.yaw+=Math.max(-.05,Math.min(.05,f*ty/iy));o.pitch+=Math.max(-.04,Math.min(.04,f*tp/ip));}
    if(!moved){left=false;break;}}
   return any;};
 return{
  free,
  /** 0 = as in the open sea .. 1 = as in the cave. */get k(){return k;},
  size:(w:Ride)=>1-(1-INSIDE[w].size)*k,
  spec:(w:Hull):HullSpec=>k>0?specs[w]:HULLS[w],
  manta:():typeof MANTA=>k>0?ray as typeof MANTA:MANTA,
  /** In here nothing is refused for want of room: it moves to where there is some while it opens. */
  snug:()=>k>.35,
  /** Once a picture. `inside` = the cave has the swimmer; out at sea only who makes for the mouth changes. */
  look(s:{x:number;y:number;z:number;yaw?:number},inside:boolean,dt:number){if(dt>0)step=Math.min(.05,dt);if(cool>0&&(cool-=dt)<=0)round=0;let to=inside?1:0;if(!inside){const X=E.x-at.x-s.x,Z=E.z-at.z-s.z,d=Math.sqrt(X*X+Z*Z);if(d<26&&past(s.x+at.x,s.z+at.z)>-.5)to=sm(-.7,-1.5,s.y)*Math.max(sm(8.5,5,d),sm(26,13,d)*sm(.72,.95,(Math.sin(s.yaw??0)*X+Math.cos(s.yaw??0)*Z)/(d||1)));}
   const was=k;raw=dt>0?raw+Math.max(-dt/SHRINK,Math.min(dt/SHRINK,to-raw)):to;k=raw*raw*(3-2*raw);if(k!==was)blend();cap=k>0?mix(26,10.6,sm(0,.6,raw)):99;},
  /** Nobody comes racing in from the sea (m/s). */
  most:()=>cap,
  /** The outline, open by `e` (0..1), back between the walls: writes the pose (local metres). true = it touched. */
  fit(w:Ride,e:number,o:Pose):boolean{if(k<=0||e<=0)return false;was.x=o.x;was.y=o.y;was.z=o.z;was.yaw=o.yaw;was.pitch=o.pitch;was.roll=o.roll;const any=press(w,e,o,9);/* still opening: softly */if(any&&e<.95){const d=far(o,was),m=e<.5?.07:.1;if(d>m){const f=m/d;o.x=was.x+(o.x-was.x)*f;o.y=was.y+(o.y-was.y)*f;o.z=was.z+(o.z-was.z)*f;}}
   if(any&&from===w&&far(good,was)<1.2){const went=far(good,was);
    /* still in the rock, or thrown aside (a tail over the step where two ways meet): then it does not go there, it stays where it last was */
    if(left||far(o,was)>.16){let found=false;for(let i=0;i<4&&!found;i++){const f=i===0?.5:i===1?.2:0,g=i===2?1:f/* (on the spot, but the nose comes round) */;tried.x=good.x+(was.x-good.x)*f;tried.y=good.y+(was.y-good.y)*f;tried.z=good.z+(was.z-good.z)*f;tried.yaw=good.yaw+Math.atan2(Math.sin(was.yaw-good.yaw),Math.cos(was.yaw-good.yaw))*g;tried.pitch=good.pitch+(was.pitch-good.pitch)*f;tried.roll=was.roll;press(w,e,tried,4);found=!left&&far(tried,good)<.16+went*f;}
     if(!found){stand(tried,good);if(!clean){tried.pitch*=.96;press(w,e,tried,6);}else left=false;}o.x=tried.x;o.y=tried.y;o.z=tried.z;o.yaw=tried.yaw;o.pitch=tried.pitch;}
    /* pushed on and on into a corner: its nose comes round to where there is water, and it drifts toward the middle */
/* (asked twice a picture: the second time it has gone nowhere) */if(far(spot,o)>.8){stand(came,spot);stand(spot,o);hung=0;}else if(went>.5*step)hung=Math.min(1.2,hung+step);if(hung>.6&&went>.5*step){/* back where it came from: there was room */const bx=came.x-good.x,by=came.y-good.y,bz=came.z-good.z,l=Math.sqrt(bx*bx+by*by+bz*bz),b=l>.02&&l<4?Math.min(1,1.6*step/l):0,held=left,turn=(round=round||o.way||1)*2.4*step;cool=2;let out=false;for(let i=0;i<4&&!out;i++){/* and round as it goes; else only back, else only round */stand(tried,good);if(i<2||i===3)tried.yaw+=i===1?turn*.4:turn;if(i<3){tried.x+=bx*b;tried.y+=by*b;tried.z+=bz*b;if(i===2){tried.yaw+=Math.atan2(Math.sin(came.yaw-good.yaw),Math.cos(came.yaw-good.yaw))*b;tried.pitch+=(came.pitch-good.pitch)*b;}}if(i!==2)tried.pitch*=.97;press(w,e,tried,5);out=!left||i===2&&b>0;}if(out)stand(o,tried);left=!out&&held;}
    /* once out of it, on the same way round for a while: else it would go straight back in */if(round)o.way=round;
    /* whatever it was: never a leap */const d=far(good,o),m=went+.12;if(d>m){const f=m/d;o.x=good.x+(o.x-good.x)*f;o.y=good.y+(o.y-good.y)*f;o.z=good.z+(o.z-good.z)*f;}
   }else if(!(from===w&&far(spot,o)<.8)){stand(came,spot);stand(spot,o);hung=0;}
   {from=w;clean=!left;stand(good,o);}mid.x=o.x+at.x;mid.z=o.z+at.z;return any;},
 };}
