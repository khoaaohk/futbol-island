// The road to Coral Cay and the two sand islets beside it, with the raised town (?shore=1; owner, Dec 31 2026: "we also need to increase the elevation for the road and
// smaller islands"; Dec 30: "it can't be flat"). ONE height, islesLift, on top of what is there; index.ts adds it to the town's, so everybody who asks for the town's lift has it.
// The road leaves the main island high and rises and falls in long uneven waves down to 0 before the railway's level crossing. Across it is level, pavement to pavement; beside it
// the land falls to the old beach and is exactly 0 where that meets the sea. Worked out at the point asked for (no grid: the pavement's edge stays a clean line).
import {CAUSEWAY,CAUSEWAY_PATH,CAUSEWAY_LENGTH,SANDBARS,causewayFrame,causewayWaterline,insideRing,MAIN_SHORE_X,onCauseway,onSandbarStop,type RoadSide,type Sandbar} from '../coralCay';
import {TRACK} from '../trainTrack';
/** Metres along the road, height over the old one: the tops and the bottoms. Between two: a straight climb with soft ends. */
export const ROAD:readonly (readonly [number,number])[]=[[0,3.5],[36,2.5],[68,4.4],[146,1.25],[213,5.3],[274,1.7],[288,1.75],[318,0]];
/** The share of a climb that eases in, and out again: its steepest is 1 / (1 - EASE) of the middle. */const EASE=.18;
const ramp=(t:number)=>t<=0?0:t>=1?1:t<EASE?t*t/(2*EASE*(1-EASE)):t<1-EASE?(t-EASE/2)/(1-EASE):1-(1-t)*(1-t)/(2*EASE*(1-EASE));
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function roadLift(s:number){if(s<=0)return ROAD[0][1];for(let i=1;i<ROAD.length;i++)if(s<ROAD[i][0]){const [a,p]=ROAD[i-1],[b,q]=ROAD[i];return p+(q-p)*ramp((s-a)/(b-a));}return 0;}
/** Half the paved width, and a hand of level verge beside it. */export const PAVED=CAUSEWAY.deckHalf,VERGE=.12;
export const wave=(s:number,k:number)=>.5+.27*Math.sin(s/7.3+k*2.1)+.16*Math.sin(s/3.1+k*4.7)+.07*Math.sin(s/1.45+k);
/** Where something stands on the beach beside the road: the beach reaches in to a rock face there. Along, side, half its width, how far out the face ends. */
const COVES:readonly (readonly [number,RoadSide,number,number])[]=[[182.5,1,3.4,3],[56,-1,1.6,1.7]];
/** Level ledges at the pavement's height for what stands beside it: along, side, half its width, how far out. */
const LEDGES:readonly (readonly [number,RoadSide,number,number])[]=[[259.6,-1,1.9,3.3]/* the drinks machine */];
/** Beside the two crests the land stands higher than the road (coordinator, Dec 31: from the air the road alone reads flat): a green knoll on the side with the wide beach, a rock
 *  face to the sea behind it; the other side stays open for the view. Along, side, its reach to either end, height over the road, how far its top lies from the pavement. */
export const KNOLLS:readonly (readonly [s:number,side:RoadSide,before:number,after:number,up:number,out:number])[]=[[75,-1,17,17,3.2,3.9],[209,-1,21,17,2.9,5.2]];
const beside=(s:number,q:readonly [number,RoadSide,number,number])=>soft((q[2]+9-Math.abs(s-q[0]))/9);
/** The bank on one side at s: where its top begins, where its foot is (metres off the centre line). Behind the foot the beach is as it was. */
export function bank(s:number,side:RoadSide,x=1e3){const top=PAVED+VERGE,H=roadLift(s);
 if(x<MAIN_SHORE_X)return {top,foot:top+Math.max(1.75,Math.min(9.5,(MAIN_SHORE_X-.8-x)*.75)),crown:top,up:0};
 const W=causewayWaterline(s,side)-PAVED,beach=W>3.2?clamp(W*.2,.8,2.2):.18,run=W-VERGE-beach;
 /* the wide banks come and go: here a spur of land runs out, there the beach reaches further in; never steeper than about 35 degrees for it */
 let ledge=0,reach=Math.max(Math.min(run,H*1.9),run*(1-.36*wave(s,side)));for(const q of LEDGES)if(q[1]===side)ledge=Math.max(ledge,q[3]*beside(s,q));for(const q of COVES)if(q[1]===side)reach+=(Math.min(reach,q[3])-reach)*beside(s,q);
 let up=0,crown=top+ledge;for(const k of KNOLLS)if(k[1]===side){const t=(s-k[0])/(s<k[0]?k[2]:k[3]);if(Math.abs(t)>=1)continue;let a=soft((1-Math.abs(t))*1.25)*(.9+.14*Math.sin(s*.55+k[0]));for(const q of COVES)if(q[1]===side)a*=1-beside(s,q);up=k[4]*a;crown=top+k[5]*Math.min(1,a*1.1);reach+=(run-reach)*Math.min(1,a*1.3);}
 return {top:top+ledge,foot:top+Math.max(reach,ledge?Math.min(run,ledge+Math.max(2,H*1.1)):0),crown,up};}
/** Share of the road's height at u (0 the top of the bank, 1 its foot): rounded brow, long slope, soft foot. */
const fall=(u:number)=>u<=0?1:u>=1?0:1-(u<.22?u*u/(.44*.7):u<.62?(u-.11)/.7:1-(1-u)*(1-u)/(.76*.7));
/** The islets' hills (Dec 31 2026, second form: the first looked like a heap dropped on the sand). A hill fills the room there is: everywhere it comes up out of the beach with a
 *  long hollow foot, from the water's edge, the rails and whatever stands on the sand; its top is broad and round, with a lower back beside it. */
type Hill={x:number;z:number;h:number;/** its reach along x and z */a:number;b:number;/** metres the foot takes to come up */foot:number;/** the back: x, z, height, reach */back:readonly [number,number,number,number];/** what the foot stays clear of: x, z, metres */keep:readonly (readonly [number,number,number])[]};
export const DUNES:Readonly<Record<string,readonly Hill[]>>={starfish:[{x:343.2,z:-227.6,h:3.9,a:14.5,b:11,foot:5.6,back:[335.6,-225.2,.7,5],keep:[[342.5,-219.6,2.3],[348.3,-216.6,2.6],[332,-219.5,.8]]}],turtle:[{x:457.4,z:-96.2,h:3.9,a:18,b:15,foot:7.6,back:[451,-94.6,1.1,6],keep:[[448.9,-100.2,2.5],[454,-105,2.6],[444,-100.5,1],[445.4,-94,2]]}]};
const soft=(t:number)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function ringNear(p:readonly {x:number;z:number}[],x:number,z:number){let best=1e9;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i],dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);best=Math.min(best,(x-a.x-t*dx)**2+(z-a.z-t*dz)**2);}return Math.sqrt(best);}
const rails:number[]=[];for(let i=0;i<TRACK.n;i++)if(TRACK.x[i]>300&&TRACK.x[i]<390&&TRACK.z[i]<-195)rails.push(TRACK.x[i],TRACK.z[i]);
const railNear=(x:number,z:number)=>{let b=1e9;for(let i=0;i<rails.length;i+=2)b=Math.min(b,(rails[i]-x)**2+(rails[i+1]-z)**2);return Math.sqrt(b);};
/** An islet's own ground: 0 on its beach (BEACH m from the water) and beside the rails. */
const BEACH=1.1,RAILS=8;
/** Metres of free sand round a place, rounded off where two limits meet (no crease runs up the hill). */
function room(b:Sandbar,q:Hill,x:number,z:number){let s=0;const add=(d:number)=>{if(d<=0){s=1e9;return;}const v=1/(d*d);s+=v*v;};add(ringNear(b.outline,x,z)-BEACH);if(b.id==='starfish')add(railNear(x,z)-RAILS);for(const p of q.keep)add(Math.hypot(p[0]-x,p[1]-z)-p[2]);return s>1e8?0:1/Math.sqrt(Math.sqrt(s));}
export function duneLift(b:Sandbar,x:number,z:number){if(Math.abs(x-b.x)>24||Math.abs(z-b.z)>17||!insideRing(b.outline,x,z))return 0;let h=0;
 for(const q of DUNES[b.id]??[]){const u=((x-q.x)/q.a)**2+((z-q.z)/q.b)**2;if(u>=1)continue;const e=room(b,q,x,z);if(e<=0)continue;const [bx,bz,bh,br]=q.back,v=((x-bx)**2+(z-bz)**2)/(br*br);
  h=Math.max(h,(q.h*(1-u)**2+(v<1?bh*(1-v)**2:0))*soft(e/(q.foot*(1+.16*Math.sin(x*.55+z*.3)+.1*Math.sin(x*.27-z*.6)))));}
 return h;}
/** The wooden bridges: from the pavement's edge to the sand, straight with soft ends. Beside the planks there is the sea. */
export const SPUR_SIDE=.3;
export type Spur={id:string;x:number;half:number;z0:number;z1:number;h0:number;h1:number};
export const SPURS:readonly Spur[]=SANDBARS.map(b=>{const near=b.spur.roadZ+b.side*(PAVED+VERGE),far=b.side>0?b.spur.z1:b.spur.z0,end=b.id==='starfish'?-209:far;return {id:b.id,x:b.spur.x,half:b.spur.half+SPUR_SIDE,z0:near,z1:end,h0:roadLift(b.spur.s),h1:duneLift(b,b.spur.x,far)};});
const spurLift=(q:Spur,z:number)=>{const t=(z-q.z0)/(q.z1-q.z0);return q.h0+(q.h1-q.h0)*(t<=0?0:t>=1?1:t+(soft(t)-t)*.5);};
/** For each metre of x the road's z, for a quick no. */
const X0=Math.floor(CAUSEWAY.roadStart),X1=Math.ceil(CAUSEWAY_PATH.find(p=>p.s>=318)?.x??490),MID=(()=>{const o=new Float32Array(X1-X0+1);let j=0;for(let i=0;i<o.length;i++){while(j<CAUSEWAY_PATH.length-1&&CAUSEWAY_PATH[j].x<X0+i)j++;o[i]=CAUSEWAY_PATH[j].z;}return o;})();
export const ISLES_BOX={minX:X0,maxX:X1+6,minZ:-246,maxZ:-78} as const;
/** What the road and the islets stand higher than `town` (the raised town's own ground there, 0 over the sea). */
/** Coral Cay (Dec 31 2026): its middle lies 3 to 5 m high but spread over 200 m, so from the air it reads flat. One clear hill in its empty north, over the raised interior:
 *  a summit off its middle, a shoulder to the south-east, steeper to the north (the sea). Nothing is raised at the beaches, the railway, the boulevard, a building or a hut. */
export const CAY_HILL=[{x:584,z:-213,up:5.6,w:24,e:23,n:15,s:23},{x:603,z:-203,up:1.9,w:14,e:15,n:12,s:15}] as const;
export function cayHill(x:number,z:number){if(x<556||x>622||z<-232||z>-186)return 0;let h=0;for(const q of CAY_HILL){const r=Math.hypot((x-q.x)/(x<q.x?q.w:q.e),(z-q.z)/(z<q.z?q.n:q.s));if(r<1)h+=q.up*soft((1-r)*1.06)*(1+.07*Math.sin(x*.31+z*.17)*r);}return h;}
export function islesLift(x:number,z:number,town=0){if(x>540)return cayHill(x,z);if(x<X0||x>ISLES_BOX.maxX||z<ISLES_BOX.minZ||z>ISLES_BOX.maxZ)return 0;
 let road=0;const i=Math.min(MID.length-1,Math.floor(x-X0));
 if(Math.abs(z-MID[i])<34){const f=causewayFrame(x,z);if(f.s<CAUSEWAY_LENGTH&&f.dist<24){const H=roadLift(f.s);if(H>0){if(f.dist<=PAVED+VERGE)return Math.max(0,H-town);const b=bank(f.s,f.d>=0?1:-1,x),u=(f.dist-b.crown)/(b.foot-b.crown);
   if(u<1){road=u<=0?H+b.up*soft((f.dist-b.top)/(b.crown-b.top||1)):(H+b.up)*fall(u);if(u>0&&x>=MAIN_SHORE_X&&b.foot-b.crown>3)road*=1+.1*Math.sin(x*.7+z*.35)*4*u*(1-u);}}}}
 for(let k=0;k<SANDBARS.length;k++){const q=SPURS[k],b=SANDBARS[k];if(Math.abs(x-q.x)<=q.half&&(z-q.z0)*b.side>=0&&(z-q.z1)*b.side<=0)return spurLift(q,z);const d=duneLift(b,x,z);if(d>road)road=d;}
 return Math.max(0,road-town);}
/** Raised ground beside the ways where nobody stands (the rock behind the rails, the sides of the bridges): to a swimmer a wall. */
export const isleRock=(x:number,z:number)=>x>MAIN_SHORE_X&&islesLift(x,z)>.3&&!onCauseway(x,z)&&!onSandbarStop(x,z);
