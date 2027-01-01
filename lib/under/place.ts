/**
 * Where everything on the sea floor stands. Runs only when the pieces are baked (scripts/bake-under.cjs), never in the game.
 * Deterministic. The seven reefs follow today's layout (diveLayout.ts: coral heads, rocks, sand lanes), so the reef seen from above and
 * the reef you swim in stay the same place; the rest is written here.
 */
import {DIVE_SPOTS,diveBlobR,diveWreckIslandScale} from '../town/water/diveSpots';
import {diveLayout,laneDist} from '../town/water/diveLayout';
import {onLand} from '../town/landmass';
import {edgeAt,floorNormalAt,hills,patchList,placeMask,reefShare,seaDepthAt,shoreDistance} from './seaFloor';
import {roomUnder} from './currentLine';
import {CHIMNEYS,PILES,SPRINGS} from './habitats';
import {plantHabitats} from './habitatPlants';
import {homeAt} from './relief';
import {hasPiece} from './seaPieces';
import {PIECE,PIECE_X0,PIECE_Z0,SEA_PLACES,SURF_Z} from './seaRegions';
import {H,kindOf,KINDS,type KindId} from './kinds';
import {depthIn,encodePiece,slideOf,slidOf,type Near,type Piece,type Thing} from './tile';
import {GARDEN,growAll,LOOKS_N,REACH,type Garden as Line} from './gardens';
import {lookAt,looksNear,type Look} from './looks';
import {Vector3} from 'three';
import {dice,whole} from './shapes';
import {wreckFrames} from './wrecks';
import {BEACH_KINDS,BEACH_REEF} from './beachReef';
import {COVE_REEF} from './coveReef';
import {WEST_REEF,WEST_TURF} from './westReef';
import {cove} from '../town/shoreHills/gate';
import {BAY,BAY_GARDENS,BAY_SAND,bayAt,ownSteps as coveSteps} from './coveBay';
import {BIG_PLACES,caveAt,caveHill,MARKS,nookAt,onPitch,PLANNED,PITCH,pitchPoint} from './seaPlaces';
import {BOW,GLOW,GOAL,LOST,ORIGIN,REEF_FINDS,START,STERN,VENTS} from './stretch';

const sm=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const WARM=[H.red,H.orange,H.rose,H.gold,H.peach],COOL=[H.lilac,H.violet,H.teal,H.sky],DEEP=[H.lilac,H.violet,H.teal,H.pink,H.rose];
/** A garden = one hero and two families in two or three colours that belong together; open sand round it. */
type Garden={hero:KindId;ha:number;hb:number;a:KindId;ca:number;b:KindId;cb:number};
/** Gardens set by hand: x, z, seed, look (gardens.ts). */
export const BY_HAND:readonly (readonly [number,number,number,number])[]=[[130,378.5,23,3]];
const GARDENS:readonly Garden[]=[
 {hero:'heap',ha:H.violet,hb:H.lilac,a:'stag',ca:H.lilac,b:'lettuce',cb:H.teal},
 {hero:'bouquet',ha:H.peach,hb:H.rose,a:'anemone',ca:H.rose,b:'table',cb:H.peach},
 {hero:'bouquet',ha:H.teal,hb:H.violet,a:'lettuce',ca:H.teal,b:'tubes',cb:H.violet},
 {hero:'heap',ha:H.orange,hb:H.gold,a:'tubes',ca:H.orange,b:'brain',cb:H.peach},
 {hero:'heap',ha:H.sky,hb:H.violet,a:'stag',ca:H.sky,b:'fan',cb:H.violet},
 {hero:'bouquet',ha:H.pink,hb:H.lilac,a:'table',ca:H.lilac,b:'anemone',cb:H.pink},
 {hero:'heap',ha:H.teal,hb:H.violet,a:'brain',ca:H.violet,b:'stag',cb:H.teal},
 {hero:'bouquet',ha:H.red,hb:H.peach,a:'fan',ca:H.red,b:'lettuce',cb:H.peach},
];
const deep_=(d:number,G:Garden)=>d>13?H.violet:G.ca;
/** The three gardens of a place of its own (looks.ts): its first kind in its colour in all of them. */
const ownGarden=(l:Look,n:number):Garden=>{const [k,q,e]=l.kinds,[m,s,o]=l.hues,c=(id:KindId,h:number)=>id==='glow'?l.lamp||H.glow:h;return[{hero:'heap',ha:m,hb:o,a:k,ca:c(k,m),b:q,cb:c(q,s)},{hero:'bouquet',ha:s,hb:m,a:k,ca:c(k,s),b:e,cb:c(e,o)},{hero:'heap',ha:o,hb:s,a:q,ca:c(q,m),b:k,cb:c(k,m)}][n%3] as Garden;};
type P2={x:number;z:number;r:number};
const KELP=SEA_PLACES.find(p=>p.id==='kelp-forest')!,CANYONS=SEA_PLACES.filter(p=>p.kind==='canyon'),DUNES=SEA_PLACES.find(p=>p.kind==='dunes')!,CLEARING=BIG_PLACES.find(p=>p.id==='kelp-forest')!.ball;
/** Paul's old pitch, the lines one sees from the air (diveLayout.ts): metres of the spot's own plan to island metres. */
const GROTTO=DIVE_SPOTS.find(q=>q.id==='pauls-grotto')!,OLD=diveLayout(GROTTO).pitch!,OLD_K=diveWreckIslandScale(GROTTO);
/** The arch stands 6 m behind its flag since Dec 29 2026; the plan of the plants keeps the room it had (PLANNED, last()). */
const ARCH=MARKS.find(q=>q.id==='moon-arch')!;
/** On a line of Paul's old pitch: nothing else grows there (what stands between them has taken the pitch over). */
const onOld=(x:number,z:number)=>{const u=(x-GROTTO.x)/OLD_K,v=(z-GROTTO.z)/OLD_K,w=.36/OLD_K;if(Math.abs(u-OLD.cx)>OLD.half+w||v<OLD.z0-w||v>OLD.z1+w)return false;return Math.abs(Math.hypot(u-OLD.cx,v-OLD.cz)-OLD.circle)<w||OLD.lines.some(([a,b])=>{const X=b.x-a.x,Z=b.z-a.z,t=Math.max(0,Math.min(1,((u-a.x)*X+(v-a.z)*Z)/(X*X+Z*Z)));return Math.hypot(u-a.x-X*t,v-a.z-Z*t)<w;});};
/** Free of the paths, the wrecks, the goal: `gap` metres round a thing. Local metres. */
function clear(lx:number,lz:number,gap:number){
 for(const m of PLANNED){const X=lx+ORIGIN.x-m.x,Z=lz+ORIGIN.z-m.z,c=Math.cos(m.yaw),s=Math.sin(m.yaw);if(m.kind==='ship'&&Math.abs(X*s+Z*c)<9.4+gap&&Math.abs(X*c-Z*s)<4.2+gap)return false;if(m.kind==='columns'&&Math.hypot(X,Z)<10.5+gap)return false;if(m.kind==='cup'&&Math.hypot(X,Z)<7+gap)return false;if(m.kind==='stack'&&Math.hypot(X,Z)<4.6*m.s+gap)return false;if(m.kind==='anchor'&&Math.hypot(X,Z)<3.4+gap)return false;if(m.kind==='drill'&&Math.abs(X*c-Z*s)<7.5+gap&&X*s+Z*c>-11-gap&&X*s+Z*c<(m.n===1?6:15)+gap)return false;if(m.kind==='ribs'&&Math.abs(X*s+Z*c)<12+gap&&Math.abs(X*c-Z*s)<4.6+gap)return false;if((m.kind==='arch'||m.kind==='gate')&&Math.abs(X*s+Z*c)<3*m.s+gap&&Math.abs(X*c-Z*s)<(m.kind==='arch'?18:10)*m.s+gap)return false;}
 for(const [X,Z,s] of PILES)if(Math.hypot(lx+ORIGIN.x-X,lz+ORIGIN.z-Z)<3.4*s+gap)return false;for(const [X,Z] of CHIMNEYS)if(Math.hypot(lx+ORIGIN.x-X,lz+ORIGIN.z-Z)<1.8+gap)return false;for(const q of SPRINGS)if(Math.hypot(lx+ORIGIN.x-q.x,lz+ORIGIN.z-q.z)<1.3+gap)return false;
 for(const p of BIG_PLACES)if(Math.hypot(lx+ORIGIN.x-p.ball.x,lz+ORIGIN.z-p.ball.z)<1.2+gap)return false;
 const box=(o:{x:number;z:number;yaw:number},hu:number,hv:number)=>{const c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=lx-o.x,dz=lz-o.z;return Math.abs(dx*s+dz*c)<hu+gap&&Math.abs(dx*c-dz*s)<hv+gap;};
 if(box(BOW,6.2,1.9)||box(STERN,9.4,4.2)||box(GOAL,2.4,3))return false;
 if(Math.hypot(lx-START.x,lz-START.z)<1.6+gap)return false;
 for(const b of LOST)if(Math.hypot(lx-b.x,lz-b.z)<.7+gap)return false;for(const b of REEF_FINDS)if(b.id!=='coral'&&Math.hypot(lx-b.x,lz-b.z)<1.0+gap)return false;for(const v of VENTS)if(Math.hypot(lx-v.x,lz-v.z)<.6+gap)return false;
 return true;}

/** A piece that throws its dice once more: here the first throw put so much beside the Kelp Forest's lane that a weak phone had no triangles left for the near stems (tests/under-morph.cjs). */
const AGAIN:Readonly<Record<string,number>>={'10_-4':7};
/** Everything in the piece (i, j), in piece metres. */
export function placeThings(i:number,j:number,pitch=false):Thing[]{
 const x0=PIECE_X0+i*PIECE,z0=PIECE_Z0+j*PIECE,r=dice(((i+50)*7919+(j+50)*104729+(AGAIN[i+'_'+j]??0))>>>0),out:Thing[]=[],big:P2[]=[],nor:[number,number,number]=[0,1,0];
 const inside=(x:number,z:number)=>x>=x0&&x<x0+PIECE&&z>=z0&&z<z0+PIECE;
 /** Whose look a thing here has, by dice; the garden number n of the open sea, or the place's own; one of a list, or the place's own colours. */
 const near=looksNear(x0-12,z0-12,PIECE+24),whose=(x:number,z:number,dice:number)=>near.length?lookAt(near,x,z,dice):null,garden=(n:number,x:number,z:number,dice:number)=>{const l=whose(x,z,dice);return l&&!l.all?ownGarden(l,n):GARDENS[n%GARDENS.length];},bare=(x:number,z:number,dice:number)=>whose(x,z,dice)?.bare??0,hash=(a:number,b:number,c:number)=>{let h=Math.imul(a+400,374761393)^Math.imul(b+400,668265263)^Math.imul(c,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
 const put=(id:KindId,x:number,z:number,s:number,a:number,b=a,o:{st?:number;sink?:number;y?:number;lean?:number;yaw?:number}={})=>{
  if(!inside(x,z)||onLand(x,z))return false;const d=seaDepthAt(x,z);if(d<1)return false;floorNormalAt(x,z,nor);const L=o.lean??.5,k=KINDS[kindOf(id)];
  // Nothing reaches the water line (the crowns stay half a metre under it).
  if(id!=='kelp'){const tall=(id==='rock'?.75:id==='heap'||id==='bouquet'?1.3:id==='star'||id==='buds'?.1:1.15)*(o.st??1);s=Math.min(s,(d-.55)/tall,/* nor into the Current */roomUnder(x,z,d)/tall);if(s<.18)return false;}else if(roomUnder(x,z,d)<99)return false;
  out.push({kind:kindOf(id),a,b,x:x-x0,z:z-z0,y:(o.y??-d)-(o.sink??.02)*s,yaw:o.yaw??r()*6.283,tx:nor[2]*L,tz:-nor[0]*L,s,st:o.st??1});if(id==='rock'||id==='heap'||id==='bouquet')big.push({x,z,r:k.r*s*.8});return true;};
 const free=(x:number,z:number,gap:number)=>!big.some(b=>Math.hypot(b.x-x,b.z-z)<b.r+gap)&&clear(x-ORIGIN.x,z-ORIGIN.z,gap);
 /** Room to its neighbours: colonies touch, they do not grow into one another. */
 const apart=(x:number,z:number,gap:number)=>!out.some(t=>Math.abs(t.x+x0-x)<gap&&Math.abs(t.z+z0-z)<gap&&Math.hypot(t.x+x0-x,t.z+z0-z)<gap);
 const of=(l:readonly number[])=>l[Math.floor(r()*l.length)];
 /** The colour of a sea fan that belongs to a garden: any warm one out in the open sea, the place's own where there is a place. */const warm=(G:Garden)=>GARDENS.includes(G)?of(WARM):G.hb;

 // 1. The reefs: today's coral heads as rich heaps, today's rocks, then colonies: every few metres one kind and one colour takes over.
 for(const s of DIVE_SPOTS){if(s.x+34<x0||s.x-34>x0+PIECE||s.z+34<z0||s.z-34>z0+PIECE)continue;
  const L=diveLayout(s),k=diveWreckIslandScale(s),X=(q:{x:number})=>s.x+q.x*k,Z=(q:{z:number})=>s.z+q.z*k;
  L.clusters.forEach((c,n)=>{const x=X(c),z=Z(c),G=garden(n*3+s.blob,x,z,.45),R=c.r*k;if(!clear(x-ORIGIN.x,z-ORIGIN.z,.8))return;put(G.hero,x,z,Math.min(1.9,R*.80),G.ha,G.hb,{lean:.6,sink:.14});
   // one family fills one side, the other a smaller side, buttons at the hem; big ones near the hero, small ones out on the sand
   const a0=r()*6.283;for(const [id,hue,from,wide,count] of [[G.a,G.ca,0,2.1,9],[G.b,G.cb,2.9,1.2,4],['buds',G.ca,1.6,3.6,4]] as const)for(let q=0;q<count;q++){const t=(q+.5)/count,a=a0+from+(r()-.5)*wide,d=R*(.85+t*1.05)+r()*.4,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(free(px,pz,id==='buds'?.1:.24)&&apart(px,pz,id==='buds'?.4:.85-.3*t))put(id,px,pz,(1.12-.55*t)*(id==='table'?1.05:.92)*(.9+r()*.25),hue,id==='tubes'||id==='stag'?hue:G.hb);}
   for(let q=0;q<4;q++){const a=a0+4.6+(r()-.5)*1.2,d=R*(1.1+r()*.6),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(free(px,pz,.1))put('grass',px,pz,.8+r()*.5,H.lime,H.kelp);}});
  for(const q of L.rocks){const x=X(q),z=Z(q);if(free(x,z,.3))put('rock',x,z,q.s*k*1.1,H.teal,H.pink,{sink:.1});}
  for(const g of L.grass)for(let q=0;q<15;q++){const a=r()*6.283,d=g.r*k*Math.sqrt(r());const x=X(g)+Math.cos(a)*d,z=Z(g)+Math.sin(a)*d;if(free(x,z,0))put('grass',x,z,.8+r()*.6,r()<.5?H.lime:H.kelp,H.kelp);}
  for(const q of L.crates){const x=X(q),z=Z(q);if(clear(x-ORIGIN.x,z-ORIGIN.z,.2))put('crate',x,z,.75+r()*.25,0,0,{yaw:q.yaw,sink:.12,lean:.9});}
  const lane=(x:number,z:number)=>{let b=99;for(const l of L.lanes)b=Math.min(b,laneDist(l.pts,(x-s.x)/k,(z-s.z)/k)*k-l.w*k*.42);return b;};
  // between the gardens: beds of ONE kind and ONE colour, then sand
  for(let gz=-31;gz<31;gz+=1.35)for(let gx=-31;gx<31;gx+=1.35){const x=s.x+gx+r()*1.0,z=s.z+gz+r()*1.0,q=Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)),d1=r(),d2=r();if(!inside(x,z)||q>1.3)continue;
   const u=x/8.5,v=z/8.5,i0=Math.floor(u),j0=Math.floor(v),h=(n:number)=>{const w=Math.sin(i0*127.1+j0*311.7+s.blob*7.3+n*74.7)*43758.5453;return w-Math.floor(w);},cx=(i0+.3+.4*h(1))*8.5,cz=(j0+.3+.4*h(2))*8.5,rr=1.5+1.5*h(3),e=Math.hypot(x-cx,z-cz)/rr;
   if(lane(x,z)<.35){if(d1<.02)put('star',x,z,.8+d2*.7,of([H.orange,H.rose]),0);continue;}
   if(h(4)<.72*(1-bare(cx,cz,h(9)))&&e<1&&d1<.85-.45*e&&free(x,z,.3)&&apart(x,z,.75)){const G=garden(Math.floor(h(5)*7.99),cx,cz,h(8)),w=h(6)<.5;put(h(7)<.22?'grass':w?G.a:G.b,x,z,(1.0-.42*e)*(.85+d2*.35),h(7)<.22?H.lime:w?G.ca:G.cb,G.hb);}
   else if(d1>.985&&free(x,z,.3))put(d2<.5?'star':'grass',x,z,.8+d2*.5,d2<.5?H.orange:H.lime,H.kelp);}
 }

 // 1b. The beaches: the corals a swimmer sees through the water from above, at the same places, in the same colours. In the shallows they grow wide instead of tall.
 const beach:P2[]=[],/* in the cove its own (?cove=1) */BEACH_REEF=REEF_SEEN;for(let q=0;q<BEACH_REEF.length;q+=7){const x=BEACH_REEF[q+1]/10,z=BEACH_REEF[q+2]/10;if(x<x0-6||x>x0+PIECE+6||z<z0-6||z>z0+PIECE+6)continue;beach.push({x,z,r:0});if(!inside(x,z))continue;const id=BEACH_KINDS[BEACH_REEF[q]],s=BEACH_REEF[q+3]/20,d=seaDepthAt(x,z),tall=id==='heap'?1.3:1.15;if(d<1.05)continue;put(id,x,z,s,BEACH_REEF[q+5],BEACH_REEF[q+6],{yaw:BEACH_REEF[q+4]/10,st:Math.max(.42,Math.min(1,(d-.56)/(tall*s))),sink:.1,lean:.6});}
 const nearBeach=(x:number,z:number)=>beach.some(b=>Math.abs(b.x-x)<4&&Math.abs(b.z-z)<4);

 // 1c. The patch reefs off the shores (reefShape.ts: at random places): in the middle of each a garden (gardens.ts); one line of the file.
 const plots:P2[]=[];for(const q of patchList()){if(q.x<x0-9||q.x>x0+PIECE+9||q.z<z0-9||q.z>z0+PIECE+9)continue;const px=q.x-x0,pz=q.z-z0;if(px<REACH+.2||pz<REACH+.2||px>PIECE-REACH-.2||pz>PIECE-REACH-.2)continue;plots.push({x:q.x,z:q.z,r:0});
  out.push({kind:GARDEN,a:q.seed%LOOKS_N,b:0,x:px,z:pz,y:-seaDepthAt(q.x,q.z),yaw:(q.seed%64)/64*6.283185,tx:0,tz:0,s:1,st:1});}
 const inPlot=(x:number,z:number,m:number)=>plots.some(q=>Math.abs(q.x-x)<m&&Math.abs(q.z-z)<m&&Math.hypot(q.x-x,q.z-z)<m);

 // 1d. Gardens where there was only sand (owner, Dec 24 2026: "a beautiful place to explore", and "some areas where it's just flat sand"): one line of the file each.
 const ran=(a:number,b:number,c:number)=>{let h=Math.imul(a+400,374761393)^Math.imul(b+400,668265263)^Math.imul(c,2246822519);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;};
 const islet=(x:number,z:number,seed:number,look:number)=>{const px=x-x0,pz=z-z0;if(px<REACH+.2||pz<REACH+.2||px>PIECE-REACH-.2||pz>PIECE-REACH-.2||inPlot(x,z,2*REACH+2.5)||!clear(x-ORIGIN.x,z-ORIGIN.z,REACH*.75)||onLand(x,z))return;for(const [a,b] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]])if(reefShare(x+a,z+b)>.05||caveHill(x+a,z+b)>.02||caveAt(x+a,z+b).k<1.6||nookAt(x+a,z+b).crown<9)return;
  plots.push({x,z,r:0});out.push({kind:GARDEN,a:look%LOOKS_N,b:0,x:px,z:pz,y:-seaDepthAt(x,z),yaw:(seed%64)/64*6.283185,tx:0,tz:0,s:1,st:1});};
 // at the foot of both walls of a canyon, the colours changing along the way; the lane in the middle stays free to swim
 CANYONS.forEach((p,n)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw),step=p.id==='trench'?19:12.5;for(let k=0,u=-p.rx*.84;u<p.rx*.84;u+=step,k++)for(const side of [-1,1]){if(ran(k,side,n+11)<.18)continue;const v=side*(9.6+2.4*ran(k,side,n+21))+9*Math.sin(u*.045+p.x),U=u+(ran(k,side,n+31)-.5)*5,x=p.x+U*s+v*c,z=p.z+U*c-v*s;if(inside(x,z)&&seaDepthAt(x,z)>13)islet(x,z,Math.floor(ran(k,side,n+41)*64),Math.floor(k/3)+(side>0?0:2));}});
 // on the plains: in loose groups, with wide bare sand between them
 const FAR=27;for(let J=Math.floor(z0/FAR);J<=Math.floor((z0+PIECE)/FAR);J++)for(let I=Math.floor(x0/FAR);I<=Math.floor((x0+PIECE)/FAR);I++){if(ran(I,J,1)>.52)continue;const x=(I+.18+.64*ran(I,J,2))*FAR,z=(J+.18+.64*ran(I,J,3))*FAR;if(!inside(x,z)||hills(x,z,88,141)<-.12)continue;const d=seaDepthAt(x,z);if(d<9.5||d>34)continue;floorNormalAt(x,z,nor);if(1-nor[1]>.06||placeMask(DUNES,x,z)>.08||placeMask(KELP,x,z)>.05||CANYONS.some(p=>placeMask(p,x,z)>.03))continue;const P=onPitch(x,z);if(Math.abs(P.u)<PITCH.l+12&&Math.abs(P.v)<PITCH.w+24)continue;let q=9;for(const s of DIVE_SPOTS)q=Math.min(q,Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)));if(q<1.5)continue;islet(x,z,Math.floor(ran(I,J,4)*64),Math.floor(ran(I,J,5)*60));}

 // 2. The slopes and the open floor: rocks in families, plants thinning out with depth, stars on bare sand.
 const cell=2.4;for(let gz=0;gz<PIECE;gz+=cell)for(let gx=0;gx<PIECE;gx+=cell){const x=x0+gx+r()*cell*.9,z=z0+gz+r()*cell*.9,a=r(),b=r(),c=r();if(z<SURF_Z+7&&z>SURF_Z-11&&x>-306&&x<900)continue;/* the level lane the surf coast stands on stays bare; on both sides of it the sea is planted since Dec 25 2026 */const d=seaDepthAt(x,z);if(d<2.2||beach.length&&nearBeach(x,z)||plots.length&&inPlot(x,z,6.4))continue;
  const lx=x-ORIGIN.x,lz=z-ORIGIN.z;let q=9;for(const s of DIVE_SPOTS)q=Math.min(q,Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)));if(q<1.24)continue;const share=reefShare(x,z);if(share>.30)continue;/* the reefs grow by themselves (gardens.ts) */
  floorNormalAt(x,z,nor);const steep=1-nor[1],pt=hills(x,z,12,5),/* where the sea grew in the west, south and east (Dec 25 2026) the lamps of the deep stand in smaller groves, with more dark calm sand between them */rare=.18*Math.max(sm(545,600,z),sm(1100,1150,x),sm(-720,-770,x)),wood=placeMask(KELP,x,z),lane=hills(x,z,11,61),kelp=(Math.hypot(x-CLEARING.x,z-CLEARING.z)<11?0:wood*sm(-.40,-.14,lane)*1.5)+sm(24,12,Math.hypot(lx-44,(lz-9)*.8)),glow=Math.max(sm(19,9,Math.hypot(lx-GLOW.x,lz-GLOW.z)),.62*sm(25,33,d)*sm(-.1+rare,.35+rare,hills(x,z,14,44))),near=sm(2.3,1.2,q);
  {const P=onPitch(x,z);if(Math.abs(P.u)<PITCH.l+3&&Math.abs(P.v)<PITCH.w+15){if(Math.abs(P.v)<PITCH.w+1.5){if(a<.02)put('star',x,z,1+b,H.orange,0);else if(a>.955&&Math.abs(P.v)>PITCH.w-2)put('grass',x,z,.8+b*.6,H.lime,H.kelp);}continue;}}
  {const m=caveHill(x,z);if(m>.25&&a<.50&&apart(x,z,1.3)){const G=garden(Math.floor((x+z)/16)&7,x,z,c);if(b<.26)put('rock',x,z,1.1+c*1.6,G.ha,G.hb,{sink:.25});else if(b<.46)put('fan',x,z,1+c*.8,warm(G),G.hb);else if(b<.80)put(b<.63?G.a:G.b,x,z,.9+c*.8,b<.63?G.ca:G.cb,G.hb);else put('grass',x,z,1+c*.6,H.lime,H.kelp);continue;}}
  {const N=nookAt(x,z);if(N.crown<7){if(N.crown>2.7&&N.crown<4.5&&a<.55&&apart(x,z,1.1))put(b<.42?'glow':b<.66?'anemone':b<.82?'tubes':'fan',x,z,.8+c*.7,b<.42?(c<.5?H.glow:H.glowViolet):of([H.pink,H.rose,H.violet]),of([H.lilac,H.orange]),{lean:.2});continue;}if(N.shade>.25){if(a<.4&&apart(x,z,1))put(b<.5?'glow':'anemone',x,z,.6+c*.5,b<.5?H.glow:H.pink,H.lilac,{lean:.2});continue;}}
  {const C=caveAt(x,z);if(C.k<1.02){if(C.k>.70&&C.k<.93&&a<.42&&apart(x,z,1.1)){if(b<.58)put('glow',x,z,.75+c*.9,c<.8?H.gold:H.glowViolet,H.lilac,{lean:.2});else if(b<.72)put('anemone',x,z,.9+c*.5,of([H.violet,H.lilac]),H.sky);else if(b<.86)put('tubes',x,z,.9+c*.5,of([H.violet,H.sky]),H.pink);else put('rock',x,z,.5+c*.5,H.teal,H.violet,{sink:.1});}else if(C.hole>.3&&a<.30&&apart(x,z,.9))put(b<.4?'grass':b<.7?'lettuce':'stag',x,z,.8+c*.5,b<.4?H.lime:of([H.lilac,H.pink]),H.kelp);continue;}
   if(C.k<1.55){if(a<.46&&free(x,z,.1)){if(b<.5)put('rock',x,z,1.2+c*1.5,H.teal,H.violet,{sink:.1});else if(b<.7)put(b<.6?'heap':'bouquet',x,z,1+c*.7,of(COOL),of(DEEP),{lean:.5,sink:.14});else put(b<.85?'fan':'stag',x,z,1+c*.5,of(DEEP),H.lilac);}continue;}}
  if(placeMask(DUNES,x,z)>.55){if(a<.009)put('star',x,z,1+b*.6,of([H.orange,H.rose]),0);else if(a<.05)put('shell',x,z,1+b*.7,of([H.bone,H.peach]),H.peach);else if(a>.991&&a<.994)put('spar',x,z,1+b*.5,0,0,{sink:.12});else if(a>.9965)put('crate',x,z,.8+b*.3,0,0,{sink:.5,lean:.9});continue;}
  // canyon walls: a hanging garden, fans across the current, colour in bands
  if(steep>.10&&d>12&&CANYONS.some(p=>placeMask(p,x,z)>.06)){if(a<.52&&apart(x,z,1.35)){const band=hills(x,z,18,77),l=whose(x,z,hash(Math.floor(x/9),Math.floor(z/9),71));/* each canyon wears its own (all three had the same three bands of colour); between the canyon and the open sea the bands come back */
   if(l&&a<.52*(1-l.bare)){const id=b<.62?l.kinds[0]:b<.80?l.kinds[1]:b<.90?l.kinds[2]:'rock',h=c<.62?l.hues[0]:c<.88?l.hues[1]:l.hues[2];put(id,x,z,id==='fan'?1.3+c*1.1:id==='table'?1.2+c*.8:.95+c*.7,id==='glow'?l.lamp||H.glow:h,l.hues[1],{lean:id==='table'?.2:.85});}
   else if(!l)put(b<.50?'fan':b<.64?'tubes':b<.75?'table':b<.84?'stag':b<.92?'rock':'heap',x,z,b<.50?1.3+c*1.:.95+c*.7,band>.15?of([H.rose,H.pink,H.red]):band>-.2?of([H.violet,H.lilac]):of([H.gold,H.orange]),H.lilac,{lean:.85});}continue;}
  if(kelp>.25&&a<(wood>.3?.93:.62)*Math.min(1,kelp)&&free(x,z,.5)){const h=Math.min(d-.9,8.5+c*5.5);{const w=wood>.3?1.30+b*.6:1.25+b*.5;put('kelp',x,z,w,H.kelp,H.kelp,{st:h/w,lean:0});}continue;}
  if(glow>.2){if(a<.60*glow&&/* the habitats have lamps of their own, or none */homeAt(x,z).k<.5&&free(x,z,.15)){put(b<.62?'glow':b<.8?'lettuce':'fan',x,z,.9+c*.95,b<.62?(c<.55?H.glow:H.glowViolet):of([H.pink,H.lilac,H.sky,H.violet]),H.lilac);}continue;}
  // slopes and floor: small groups with room between them; one colour family a place
  /* the plains: flat sand, bare as the owner asked; a shell, a star, now and then a ribbon of sea grass */if(near<.05&&steep<.10&&wood<.1){/* round a garden the sand is not bare at once: a few tufts, a fan, a stone run out from it */if(plots.length&&a>.015&&a<.21&&inPlot(x,z,11.5)&&free(x,z,.3)){const G=garden(Math.floor((x+z)/16)&7,x,z,c);put(b<.60?'grass':b<.80?'fan':'rock',x,z,b<.60?1.1+c*.9:b<.80?.8+c*.6:.4+c*.7,b<.60?(c<.6?H.kelp:H.lime):b<.80?warm(G):G.ha,b<.60?H.kelp:G.hb,b<.80?undefined:{sink:.2});}else if(a<.012){/* shells, stars and meadows grow by themselves now, in families (plains.ts): a lone one everywhere was seen by nobody and left no sand bare. The dice are thrown as before, so all the rest stays where it was */const h=b<.62?(c<.5?H.bone:H.peach):of([H.orange,H.rose]);if(a<.003)put(b<.62?'shell':'star',x,z,1+c*.7,h,H.rose);}else if(d<23&&Math.abs(hills(x,z,34,91))<.06&&hills(x,z,60,17)>-.06&&a<.5&&share<.02){const h=r()<.6?H.kelp:H.lime;if(hills(x,z,60,17)>.30)put('grass',x,z,1.4+c*.8,h,H.kelp);}else if(a>.9988)put('spar',x,z,.9+c*.6,0,0,{sink:.12});continue;}
  const u=Math.floor(x/15),v=Math.floor(z/15),w0=Math.sin(u*91.7+v*47.3)*9631.7,sq=whose(u*15+7.5,v*15+7.5,hash(u,v,72)),G=sq&&!sq.all?ownGarden(sq,Math.floor((w0-Math.floor(w0))*7.99)):GARDENS[Math.floor((w0-Math.floor(w0))*7.99)],dens=(1-(sq?.bare??0))*(.045+.12*sm(19,24,d)*(1-.7*sm(32,46,d))+.17*near+.06*sm(.04,.16,steep)*(1-.6*sm(.30,.9,steep))+.29*sm(.25,.75,pt))*(1-.72*sm(-.5,-1.5,edgeAt(x,z)))/* sand lies in the hollows */;if(a>dens*.62||!free(x,z,.5)){if(wood>.4&&b<.26)put(b<.18?'grass':b<.22?G.a:G.b,x,z,.9+c*.7,b<.18?(c<.5?H.lime:H.kelp):b<.22?G.ca:G.cb,b<.18?H.kelp:G.hb);
   // the open sand: ribbons of sea grass, families of stones, shells and stars, now and then a piece of an old boat
   else if(steep<.10&&clear(lx,lz,.4)){const band=Math.abs(hills(x,z,34,91)),fam=hills(x,z,19,133);if(d<19&&band<.075&&hills(x,z,60,17)>-.25){if(b<.54)put('grass',x,z,1.5+c*.9,r()<.6?H.kelp:H.lime,H.kelp);}
    else if(fam>.55&&b<.22&&free(x,z,.1)){if(b<.13)put('rock',x,z,.45+c*c*1.5,H.teal,H.violet,{sink:.16});else put(b<.17?G.b:'fan',x,z,.8+c*.6,b<.17?G.cb:deep_(d,G),G.hb);}
    else if(b<.027)put('shell',x,z,.9+c*.8,c<.5?H.bone:H.peach,c<.3?H.rose:H.peach);else if(b<.038)put('star',x,z,1+c*.6,of([H.orange,H.rose]),0);else if(b>.9955)put('spar',x,z,.9+c*.6,0,0,{sink:.12});else if(b>.993)put('crate',x,z,.8+c*.3,0,0,{sink:.4,lean:.9});}
   continue;}const deep=d>13;
  if(b<.22&&d<12.5)put('brain',x,z,.7+c*.6,G.hb,G.ha,{lean:.6});else if(b<.22)put('rock',x,z,.7+c*c*2.1,H.teal,H.violet,{sink:.12});
  else if(b<.36)put(G.hero,x,z,.9+c*.7,deep&&!sq?of(DEEP):G.ha,deep&&!sq?H.violet:G.hb,{lean:.8,sink:.14});
  else if(b<.62)put(G.a,x,z,.9+c*.6,G.ca,G.hb,{lean:.7});
  else if(b<.84)put(G.b,x,z,.85+c*.6,G.cb,G.hb,{lean:.7});else if(d<9)put('grass',x,z,1.1,H.lime);else put('buds',x,z,1.3,G.ca,G.hb);
 }
 // 3. The Glow Corner's walls: tall rocks round the hollow, open to the bay (east), a stone bridge over the way in.
 for(let n=0;n<15;n++){const a=.62+n/14*5.0,q=14.2+1.8*r(),x=ORIGIN.x+GLOW.x+Math.cos(a)*q,z=ORIGIN.z+GLOW.z+Math.sin(a)*q;put('rock',x,z,3.1+r()*2.1,H.teal,H.violet,{sink:.16,st:1.15+r()*.75,lean:.1});
  for(let m=0;m<4;m++){const b=a+Math.PI+(r()-.5)*1.3,px=x+Math.cos(b)*(3.2+r()*1.4),pz=z+Math.sin(b)*(3.2+r()*1.4);put(r()<.7?'glow':'fan',px,pz,1+r()*.7,r()<.5?H.glow:H.glowViolet,H.lilac);}}
 // 4. A few landmarks along the way down, so there is always a next thing to swim to.
 for(const [x,z,s,st] of [[-15,30,2.3,1.5],[-19,33,1.5,1.2],[11,27,1.7,1.1],[-38,40,2.8,1.7],[-34,44,1.8,1],[6,57,2.6,1.5],[10,61,1.7,1],[-5,78,2.7,1.8],[-36,80,3.2,1.6],[25,2,2,1.4],[29,-6,1.6,1],[31,24,2.4,1.5],[58,14,2.6,1.7],[-24,-8,2,1.4],[-28,4,1.6,1]] as const){
  const x1=ORIGIN.x+x,z1=ORIGIN.z+z;put('rock',x1,z1,s,H.teal,H.pink,{sink:.14,st,lean:.2});
  const G=GARDENS[Math.floor(r()*7.99)],a0=r()*6.283;for(let m=0;m<6;m++){const a=a0+m*.42,q=s*(1.0+r()*.35);put(m<4?G.a:G.b,x1+Math.cos(a)*q,z1+Math.sin(a)*q,1.15-m*.1,m<4?G.ca:G.cb,G.hb);}}
 // 4b. The Old Ground: gardens have taken over parts of the stand, soft corals sit in the seats, kelp grows behind it.
 if(Math.abs(x0+40-PITCH.x)<130&&Math.abs(z0+40-PITCH.z)<130){const R=dice(90210),W=PITCH.w,on=(u:number,v:number)=>{const p=pitchPoint(u,v);return p;};
  for(let n=0;n<54;n++){const q=R(),u=-24+R()*47,row=Math.floor(R()*7),grp=Math.sin(u*.45+row*.5)>-.1,p=on(u,W+4.4+row*1.15),G=garden(Math.floor((u+26)/8),PITCH.x,PITCH.z,.4);if(!grp)continue;const d=seaDepthAt(p.x,p.z);put(q<.35?G.a:q<.7?G.b:q<.85?'fan':'anemone',p.x,p.z,.7+R()*.7,q<.35?G.ca:q<.7?G.cb:of(WARM),G.hb,{y:-d+.55+row*.62+(u>8?-.7+(u-15.5)*-.05:0),lean:0});}
  for(let n=0;n<34;n++){const u=-29+R()*56,p=on(u,W+15+R()*5),d=seaDepthAt(p.x,p.z);put('kelp',p.x,p.z,1.2+R()*.5,H.kelp,H.kelp,{st:(7+R()*5)/1.4,lean:0});}
  for(const [u,v,s] of [[-31,8,1.7],[-33,-3,2.2],[-30,-12,1.4],[33,6,1.9],[35,-6,2.3],[31,-14,1.5],[-12,-24,1.8],[2,-26,2.2],[16,-24,1.6]] as const){const p=on(u,v),G=garden(Math.floor(R()*7.99),PITCH.x,PITCH.z,.4);put(G.hero,p.x,p.z,s,G.ha,G.hb,{lean:.5,sink:.14});for(let m=0;m<7;m++){const a=m*.9+R(),k=on(u+Math.cos(a)*s*1.5,v+Math.sin(a)*s*1.5);put(m<4?G.a:G.b,k.x,k.z,.9+R()*.4,m<4?G.ca:G.cb,G.hb);}}}
 // 4c. The pitch itself: small pale corals have grown along the old lines, a red fan is a corner flag, and two teams of coral stand in their places, wide and with room between them.
 if(Math.abs(x0+40-PITCH.x)<90&&Math.abs(z0+40-PITCH.z)<90){const R=dice(4433),l=PITCH.l,w=PITCH.w,dot=(u:number,v:number)=>{const p=pitchPoint(u+(R()-.5)*.16,v+(R()-.5)*.16);if(R()>.22)put('buds',p.x,p.z,.80+R()*.45,R()<.8?H.cream:H.lemon,H.lemon);},row=(u0:number,v0:number,u1:number,v1:number)=>{const n=Math.round(Math.hypot(u1-u0,v1-v0)/.95);for(let q=0;q<=n;q++)dot(u0+(u1-u0)*q/n,v0+(v1-v0)*q/n);};
  row(-l,-w,l,-w);row(-l,w,l,w);row(0,-w,0,w);for(const e of [-1,1]){row(e*l,-w,e*l,w);row(e*(l-7.5),-8,e*(l-7.5),8);row(e*l,-8,e*(l-7.5),-8);row(e*l,8,e*(l-7.5),8);}for(let q=0;q<30;q++)dot(Math.cos(q/30*6.283)*4.6,Math.sin(q/30*6.283)*4.6);
  for(const a of [-1,1])for(const b of [-1,1]){const p=pitchPoint(a*(l+1.2),b*(w+1.2));put('fan',p.x,p.z,1.7,H.red,H.gold,{lean:0});for(let q=0;q<4;q++){const k=pitchPoint(a*l+(R()-.5)*1.6,b*w+(R()-.5)*1.6);put('grass',k.x,k.z,.8+R()*.5,H.lime,H.kelp);}}
  for(const [e,kind,a,b] of [[-1,'tubes',H.rose,H.pink],[1,'stag',H.sky,H.violet]] as const)for(const [u,v] of [[22,0],[15.5,-11],[17,-3.8],[17,3.8],[15.5,11],[9.5,-6.5],[11,0],[9.5,6.5],[3.6,-12],[7,-2.4],[3.6,12]] as const){const p=pitchPoint(e*u,v*e);put(kind,p.x,p.z,1.5+R()*.3,a,b,{lean:.1,st:1.25});put('buds',p.x+.7,p.z+.3,1.2,a,b);put('grass',p.x-.5,p.z+.6,.9,H.lime,H.kelp);}}
 // 4d. Golden Dunes: green ribbons in the hollows and a few gardens on old rocks, far apart, so there is always one to swim to.
 if(Math.abs(x0+40-DUNES.x)<110&&Math.abs(z0+40-DUNES.z)<110){const R=dice(7177),cup=BIG_PLACES.find(p=>p.id==='dunes')!;
  for(const [dx,dz,s,g] of [[-15,-13,1.8,3],[31,-8,2.4,1],[-34,4,1.9,5],[25,22,2.3,7],[-4,-31,2.2,2]] as const){const x=cup.x+dx,z=cup.z+dz,G=garden(g,x,z,.4),a0=R()*6.283;if(!clear(x-ORIGIN.x,z-ORIGIN.z,s*1.6))continue;put('rock',x,z,s,H.gold,H.orange,{sink:.16,st:1.25+R()*.4,lean:.2});put('rock',x+Math.cos(a0+2)*s*1.3,z+Math.sin(a0+2)*s*1.3,s*.5,H.gold,H.orange,{sink:.16,lean:.2});
   put(G.hero,x+Math.cos(a0)*s*1.35,z+Math.sin(a0)*s*1.35,.9+R()*.4,G.ha,G.hb,{lean:.6,sink:.14});for(let q=0;q<7;q++){const a=a0+.8+q*.42+R()*.2,d=s*(1.15+R()*.7);if(q%4===3)put('fan',x+Math.cos(a)*d,z+Math.sin(a)*d,1.1+R()*.5,G.ca,G.hb);else put(q<8?G.a:G.b,x+Math.cos(a)*d,z+Math.sin(a)*d,.75+R()*.6,q<8?G.ca:G.cb,G.hb);}
   for(let q=0;q<9;q++){const a=R()*6.283,d=s*(2.0+R()*1.4);put('grass',x+Math.cos(a)*d,z+Math.sin(a)*d,1+R()*.9,R()<.6?H.lime:H.kelp,H.kelp);}for(let q=0;q<5;q++){const a=R()*6.283,d=s*(2.2+R()*2);put(q<3?'shell':'star',x+Math.cos(a)*d,z+Math.sin(a)*d,1.2+R()*.7,of([H.bone,H.peach,H.orange]),H.peach);}}
  for(let q=0;q<950;q++){const x=DUNES.x+(R()-.5)*2*(DUNES.rx+6),z=DUNES.z+(R()-.5)*2*(DUNES.rz+6),h=R(),e=R();if(!inside(x,z)||placeMask(DUNES,x,z)<.5)continue;if(Math.abs(hills(x,z,23,57))<.04&&hills(x,z,48,19)>.05&&clear(x-ORIGIN.x,z-ORIGIN.z,.5))put('grass',x,z,1.2+h*1.0,e<.6?H.lime:H.kelp,H.kelp);}}
 // 5. What the sea has planted on the wreck in the bay (in the ship's own frame: across, height, along).
 {const c=Math.cos(STERN.yaw),n=Math.sin(STERN.yaw),f=wreckFrames((x,z)=>-seaDepthAt(ORIGIN.x+x,ORIGIN.z+z)).stern,at=new Vector3();for(const [u,v,y,id,s] of [[4.6,1.0,4.05,'fan',.8],[5.5,-.7,4.25,'lettuce',.7],[-6.6,1.5,3.75,'stag',.8],[-6.9,-1.0,3.8,'anemone',.8],[1.2,-2.0,3.45,'anemone',.6],[-.6,2.05,3.45,'tubes',.55]] as const){at.set(v,y,u).applyMatrix4(f);
  put(id,ORIGIN.x+at.x,ORIGIN.z+at.z,s,of(WARM),of(COOL),{y:at.y,lean:0});}
  for(const [u,v,s] of [[2.6,5.4,.9],[4.2,6.4,.8],[1.0,7.0,1],[9.6,2.4,.8],[-4.4,5.6,.9],[5.8,4.6,.7]] as const)put('crate',ORIGIN.x+STERN.x+n*u+c*v,ORIGIN.z+STERN.z+c*u-n*v,s,0,0,{sink:.14,lean:1.1});}
 // 6. What only one place has (looks.ts: its idea). Kelp round the trawler, thick on the seaward side; branches in thickets over the whole Grotto; lamps along the Trench and in the lee of its ship.
 {const s=DIVE_SPOTS.find(q=>q.id==='kelp-trawler')!;if(Math.abs(x0+40-s.x)<90&&Math.abs(z0+40-s.z)<90){const R=dice(6151);for(let q=0;q<230;q++){const a=R()*6.283,f=7.5+R()*25,h=R(),e=R(),x=s.x+Math.cos(a)*f,z=s.z+Math.sin(a)*f;if(hills(x,z,9,211)<-.10||!inside(x,z))continue;const d=seaDepthAt(x,z);if(d<2||!free(x,z,.35)||!apart(x,z,1.05))continue;/* young ones on its shallow top */const g=Math.min(1.15+e*.5,.50+.17*d);put('kelp',x,z,g,H.kelp,H.kelp,{st:Math.min(d-(d<4?.6:.9),8.5+h*5)/g,lean:0});}}}
 {const s=DIVE_SPOTS.find(q=>q.id==='pauls-grotto')!;if(Math.abs(x0+40-s.x)<80&&Math.abs(z0+40-s.z)<80){const R=dice(8088);for(let q=0;q<26;q++){const a=R()*6.283,f=5+R()*21,cx=s.x+Math.cos(a)*f,cz=s.z+Math.sin(a)*f,h=R()<.7?H.pink:H.lilac;for(let n=0;n<7;n++){const b=n*2.4+R()*.5,g=n?.75*Math.sqrt(n)+R()*.2:0,x=cx+Math.cos(b)*g,z=cz+Math.sin(b)*g;if(free(x,z,.2)&&apart(x,z,.55))put('stag',x,z,(1.35-.28*Math.sqrt(n))*(.85+R()*.4),h,n%3?h:H.peach,{lean:.6});}}}}
 {const s=DIVE_SPOTS.find(q=>q.id==='captains-cup')!;if(Math.abs(x0+40-s.x)<80&&Math.abs(z0+40-s.z)<80){const R=dice(2718);/* fans in rows, all across the current, as real ones stand */for(let q=0;q<30;q++){const a=R()*6.283,f=5+R()*20,cx=s.x+Math.cos(a)*f,cz=s.z+Math.sin(a)*f,h=R()<.72?H.red:H.rose,n0=2+Math.floor(R()*3);for(let n=0;n<n0;n++){const g=(n-(n0-1)/2)*1.25,x=cx+g*.8+(R()-.5)*.6,z=cz+g*.6+(R()-.5)*.6;if(free(x,z,.25)&&apart(x,z,.8))put('fan',x,z,1.35+R()*.95,h,H.orange,{lean:.35,yaw:.72+(R()-.5)*.6});}}}}
 /* The Kelp Forest hangs in curtains: rows of stems that wander, with the lanes to weave through between them. */
 if(Math.abs(x0+40-KELP.x)<KELP.rx+40&&Math.abs(z0+40-KELP.z)<KELP.rx+40){/* the lanes between them are wide and bare: as many stems as the forest had before its curtains, or the weak phones have too few triangles for the near ones */const R=dice(4242);for(let q=0;q<26;q++){const a=R()*6.283,f=Math.sqrt(R())*.92;let x=KELP.x+Math.cos(a)*f*KELP.rx,z=KELP.z+Math.sin(a)*f*KELP.rz,w=R()*6.283;for(let n=0;n<15;n++){w+=(R()-.5)*.5;x+=Math.cos(w)*1.2;z+=Math.sin(w)*1.2;const e=R(),h=R(),d=inside(x,z)?seaDepthAt(x,z):0;if(d<5||placeMask(KELP,x,z)<.35||hills(x,z,11,61)<-.40||Math.hypot(x-CLEARING.x,z-CLEARING.z)<10.5||!free(x,z,.4)||!apart(x,z,.9))continue;const s=1.2+e*.55;put('kelp',x,z,s,H.kelp,H.kelp,{st:Math.min(d-.9,8.5+h*5.5)/s,lean:0});}}}
 /* The Ball Crate's own: a stack of crates one sees from afar. */
 {const X=360.8,Z=233.4,s=1.12;if(inside(X,Z)){const d=seaDepthAt(X,Z)+.12;for(const [u,v,up,yaw] of [[-1.18,-.1,0,.1],[.02,.05,0,-.06],[1.2,-.12,0,.2],[-.55,1.12,0,-.25],[.66,1.18,0,.05],[-.56,.22,1,.35],[.62,.12,1,-.12],[.05,.25,2,.6]] as const)put('crate',X+u*s,Z+v*s,s,0,0,{y:-d+up*.93*s,sink:0,lean:0,yaw});}}
 {const s=BIG_PLACES.find(q=>q.id==='trench')!;if(Math.abs(x0+40-s.x)<120&&Math.abs(z0+40-s.z)<120){const R=dice(5566);for(let q=0;q<46;q++){const a=R()*6.283,f=6+R()*50,cx=s.x+Math.cos(a)*f,cz=s.z+Math.sin(a)*f*.8,n0=2+Math.floor(R()*4),h=R()<.62?H.glow:H.glowViolet;for(let n=0;n<n0;n++){const x=cx+(R()-.5)*3.4,z=cz+(R()-.5)*3.4;if(inside(x,z)&&seaDepthAt(x,z)>34&&free(x,z,.2)&&apart(x,z,.7))put('glow',x,z,.8+R()*1.1,h,H.lilac,{lean:.5});}}}}
 // 7. The eight habitats (habitatPlants.ts), with dice of their own.
 plantHabitats({x0,z0,inside,put,free,apart,depth:seaDepthAt,steep(x,z){floorNormalAt(x,z,nor);return 1-nor[1];},dice});
 // 9. A garden by hand, beside the meadow at 120, 380: colour behind the green. Last of all, and what stood there makes room: the rest of the piece stays as it is.
 for(const [x,z,seed,look] of [...BY_HAND,...BAY_GARDENS]){const n=out.length;islet(x,z,seed,look);if(out.length>n){const own=out.pop()!;for(let k=out.length-1;k>=0;k--)if(out[k].kind!==GARDEN&&Math.hypot(out[k].x+x0-x,out[k].z+z0-z)<REACH)out.splice(k,1);out.push(own);}}
 // 10. ?cove=1: the pale sand of the bay between its corals, where the surface shows nothing but sand: every eight metres or so a shell with a star or two, a tuft of short sea grass, now and then a stone the waves have
 // rounded, all too small to be seen from above (few shells: one has 339 triangles); with dice of their own, so nothing else moves. Close to the beach only shells and stars.
 const family=(cx:number,cz:number,what:number,n:number,R:()=>number,shells=1)=>{for(let q=0;q<n;q++){const a=q*2.4+R()*1.2,f=what===1?.28*Math.sqrt(q)+.1*R():(.35+.42*q)*(.7+.6*R()),x=cx+Math.cos(a)*f,z=cz+Math.sin(a)*f,big=R(),hue=R(),turn=R()*6.283,d=seaDepthAt(x,z);
   if(!inside(x,z)||onLand(x,z)||d<.5||!free(x,z,.1)||plots.length&&inPlot(x,z,REACH)||beach.some(b=>Math.hypot(b.x-x,b.z-z)<1.1))continue;floorNormalAt(x,z,nor);
   const id:KindId=what===1?'grass':what===2&&!q&&shells>0&&(cx<-54||shells>1)?'rock':q||what===2||!shells?'star':'shell',s=id==='grass'?.55+.35*big:id==='rock'?.20+.18*big:id==='star'?.9+.5*big:.9+.7*big,[p,e]=id==='grass'?[hue<.6?H.lime:H.kelp,H.kelp]:id==='rock'?[H.bone,H.peach]:id==='star'?[hue<.5?H.orange:H.rose,H.peach]:hue<.5?[H.bone,H.rose]:[H.peach,H.cream];
   out.push({kind:kindOf(id),a:p,b:e,x:x-x0,z:z-z0,y:-d-(id==='rock'?.10:.02)*s,yaw:turn,tx:nor[2]*.8,tz:-nor[0]*.8,s,st:1});}};
 if(BAY)for(let J=Math.floor(z0/SPREAD);J<=Math.floor((z0+PIECE)/SPREAD);J++)for(let I=Math.floor(x0/SPREAD);I<=Math.floor((x0+PIECE)/SPREAD);I++){const R=dice(((I+90)*92821+(J+90)*68917)>>>0),cx=(I+.15+.7*R())*SPREAD,cz=(J+.15+.7*R())*SPREAD,sort=R(),d0=seaDepthAt(cx,cz);if(sort>.88||bayAt(cx,cz)<.4||d0<.55||d0>6.6||/* where corals stand close there is enough to see */beach.filter(b=>Math.hypot(b.x-cx,b.z-cz)<8).length>4)continue;
  if(sort>.44&&beach.some(b=>Math.hypot(b.x-cx,b.z-cz)<13))continue;const shoal=d0<1.7,what=shoal||sort<.46?0:sort<.82?1:2,n=what===0?2+Math.floor(R()*1.6)+(shoal?1:0):what===1?3+Math.floor(R()*2):2;family(cx,cz,what,n,R,/* the east side has the most corals: stars only, a shell costs five of them */cx>-30?0:1);}
 if(BAY)BAY_SAND.forEach(([x,z,what],k)=>{if(inside(x,z))family(x,z,what,what===1?4:3,dice(k*7331+11),2);});
 // Paul's old pitch: small pale corals have grown along its lines (as on the Old Ground), sand between them. Seen from the air it had lines, and down here there was not one (owner, Dec 29 2026)
 if(pitch){const R=dice(1961),k=OLD_K,dot=(u:number,v:number)=>{if(R()>.08)put('buds',GROTTO.x+u*k+(R()-.5)*.08,GROTTO.z+v*k+(R()-.5)*.08,.40+R()*.16,H.cream,H.cream,{yaw:R()*6.283});},row=(u0:number,v0:number,u1:number,v1:number)=>{const n=Math.max(1,Math.round(Math.hypot(u1-u0,v1-v0)*k/.36));for(let q=0;q<=n;q++)dot(u0+(u1-u0)*q/n,v0+(v1-v0)*q/n);};
  for(const [a,b] of OLD.lines)row(a.x,a.z,b.x,b.z);for(let q=0,n=Math.round(OLD.circle*k*6.283/.36);q<n;q++){const a=q/n*6.283;dot(OLD.cx+Math.cos(a)*OLD.circle,OLD.cz+Math.sin(a)*OLD.circle);}}
 return out;}

/** So far apart lie the small things on the sand of the south cove (m). */
const SPREAD=7.6;
/** What stands at the beaches: in the cove (?cove=1) the corals of its own surface. */
const IN_COVE=(x:number,z:number)=>cove()!.inLimit(x,z),WEST=!!cove()?.WEST;
const REEF_SEEN:readonly number[]=BAY?[...BEACH_REEF.filter((_,k)=>{const x=BEACH_REEF[k-k%7+1]/10;return !IN_COVE(x,BEACH_REEF[k-k%7+2]/10)&&!(WEST&&x<-345);}),...COVE_REEF,...(WEST?WEST_REEF:[])]:BEACH_REEF;
/** ?shore=1: the patches the surface paints on the sand of the west coast lie on the floor below too: how much of a place is living rock (0..1); with `room`, whether a patch of any sort lies within so many metres. The rim wanders as the painted one's does (reefTropical.ts splat). */
export function westTurf(x:number,z:number,room=-1){let m=0;if(WEST&&x<-330)for(let q=0;q<WEST_TURF.length;q+=6){const dx=x-WEST_TURF[q]/10,dz=z-WEST_TURF[q+1]/10;if(dx*dx+dz*dz>196)continue;const a=WEST_TURF[q+2]/10+Math.max(0,room),b=WEST_TURF[q+3]/10+Math.max(0,room),c=Math.cos(WEST_TURF[q+4]/100),n=Math.sin(WEST_TURF[q+4]/100),u=(dx*c+dz*n)/a,v=(-dx*n+dz*c)/b,g=Math.atan2(v,u),r=Math.hypot(u,v)*(1+.20*Math.sin(g*3+q)+.13*Math.sin(g*5+q*1.7));if(room>=0?r<1.25:!WEST_TURF[q+5])m=Math.max(m,room>=0?1:1-sm(.45,1.2,r));}return m;}

export type Baked={bytes:ArrayBuffer;things:number};
/** `n` = steps along a side (64 near a reef, 32 on the open floor). */
/** How much of each corner is reef, without the weak tails: where nothing firmer than half a reef stood near, the painted corals lay on the bare sand like a smear (the owner's picture of Dec 24 2026). */
export function firmReef(x0:number,z0:number,st:number,n:number){const R=Math.ceil(4.5/st),w=n+1+2*R,raw=new Float32Array(w*w),row=new Float32Array(w*w),o=new Float32Array((n+1)*(n+1));for(let b=0;b<w;b++)for(let a=0;a<w;a++)raw[b*w+a]=reefShare(x0+(a-R)*st,z0+(b-R)*st);
 for(let b=0;b<w;b++)for(let a=0;a<=n;a++){let m=0;for(let q=0;q<=2*R;q++)m=Math.max(m,raw[b*w+a+q]);row[b*w+a]=m;}for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){let m=0;for(let q=0;q<=2*R;q++)m=Math.max(m,row[(b+q)*w+a]);o[b*(n+1)+a]=raw[(b+R)*w+a+R]*sm(.55,.80,m);}return o;}
/** How much the ground of a piece bends between two corners of its coarsest grid: metres that nine in ten places stay under, and the most. */
const bends=(i:number,j:number):[number,number]=>{const l:number[]=[],e=PIECE/56,x0=PIECE_X0+i*PIECE,z0=PIECE_Z0+j*PIECE;for(let b=2.5;b<PIECE;b+=5)for(let a=2.5;a<PIECE;a+=5){const x=x0+a,z=z0+b,h=seaDepthAt(x,z);l.push(Math.max(Math.abs(seaDepthAt(x+e,z)+seaDepthAt(x-e,z)-2*h),Math.abs(seaDepthAt(x,z+e)+seaDepthAt(x,z-e)-2*h))/2);}l.sort((p,q)=>p-q);return[l[Math.floor(l.length*.9)],l[l.length-1]];};
/** Each piece's own once. */
const once=<V,>(f:(i:number,j:number)=>V)=>{const m=new Map<string,V>();return(i:number,j:number)=>{const k=i+'_'+j;let v=m.get(k);if(v===undefined)m.set(k,v=f(i,j));return v;};};
/** The most that a piece's sides climb over half a step of a grid of `n`. */
const climbs=(i:number,j:number,n:number)=>{const x0=PIECE_X0+i*PIECE,z0=PIECE_Z0+j*PIECE,st=PIECE/n;let m=0;for(const far of [0,PIECE])for(let t=0;t<n;t++)m=Math.max(m,Math.abs(seaDepthAt(x0+far,z0+t*st)-seaDepthAt(x0+far,z0+(t+1)*st)),Math.abs(seaDepthAt(x0+t*st,z0+far)-seaDepthAt(x0+(t+1)*st,z0+far)));return m/2;};
/** Steps along a side of a piece: finer where the floor has shape, and where a side climbs more in half a step than a finer neighbour can be told (ground.ts: 2.25 m). Never one twice as fine as another (tile.ts halfway). */
const ownSteps=once((i,j)=>{if((i===3||i===4)&&j===2)return 50;/* steep: its corner by the first reef */if(j===-1&&(i===6||i===7))return 44;/* and the sill of the strait runs through their side */const x=PIECE_X0+i*80+40,z=PIECE_Z0+j*80+40;if(SEA_PLACES.some(p=>p.kind!=='dunes'&&Math.hypot(x-p.x,z-p.z)<Math.max(p.rx,p.rz)+30))return 44;
 const [b,m]=bends(i,j);let n=b>.38||m>.86?44:b>.22||m>.62?40:b>.09||m>.44?34:28;while(n<44&&climbs(i,j,n)>2.2)n=STEPS[STEPS.indexOf(n)+1];return DIVE_SPOTS.some(s=>Math.hypot(s.x-x,s.z-z)<74)||i>=2&&i<=4&&j>=1&&j<=3?Math.max(40,n):n;});
/** ... and never more than one step coarser than a neighbour: where 28 met 44 the floor folded along the side. */
const STEPS=[28,34,40,44];
export function stepsOf(i:number,j:number){const C=coveSteps(i,j);if(C)return C;/* ?cove=1: the grid of the shipped piece, which its neighbours are stitched to */let n=ownSteps(i,j);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(hasPiece(i+a,j+b))n=Math.max(n,STEPS[Math.max(0,STEPS.findIndex(s=>s>=Math.min(44,ownSteps(i+a,j+b)))-1)]);return n;}
/** The bare floor of a piece: its depth and how much of it is reef. */
type Floor={P:Piece;share:Float32Array};
const steps=once((i,j)=>hasPiece(i,j)?stepsOf(i,j):0);
const floorOf=once((i,j):Floor=>{const n=steps(i,j),x0=PIECE_X0+i*PIECE,z0=PIECE_Z0+j*PIECE,st=PIECE/n,h=new Uint16Array((n+3)*(n+3)),g=new Uint8Array((n+1)*(n+1)*3),share=firmReef(x0,z0,st,n);if(WEST&&x0<-330)for(let k=0;k<share.length;k++)share[k]=Math.max(share[k],.62*westTurf(x0+k%(n+1)*st,z0+Math.floor(k/(n+1))*st));for(let b=-1;b<=n+1;b++)for(let a=-1;a<=n+1;a++)h[(b+1)*(n+3)+a+1]=Math.round(Math.min(63,seaDepthAt(x0+a*st,z0+b*st))*1024);
 for(let k=0;k<share.length;k++)g[k*3+1]=Math.round(share[k]*15)/15*255;const P:Piece={i,j,n,x0,z0,step:st,h,ground:g,things:new DataView(new ArrayBuffer(0)),count:0,bytes:0,near:[0,0,0,0],slid:null};return{P,share};});
/** West, east, north, south. */
const SIDES=[[-1,0],[1,0],[0,-1],[0,1]] as const;
/** The place in `h` of a corner: `r` rows in from side k (-1 = the row past it, which is only there for the light), `t` along it. */
const rowIn=(k:number,n:number,r:number,t:number)=>{const a=k===0?r:k===1?n-r:t,b=k===2?r:k===3?n-r:t;return(b+1)*(n+3)+a+1;};
/** The same place in `ground`, on the side itself. */
const onSide=(k:number,n:number,t:number)=>(k===0?t*(n+1):k===1?t*(n+1)+n:k===2?t:n*(n+1)+t)*3;
/** Between two corners of the neighbour: `u` in its steps. */
const between=(u:number,c:number,f:(q:number)=>number)=>{const q=Math.max(0,Math.min(c-1,Math.floor(u+1e-9))),k=u-q;return f(q)*(1-k)+f(q+1)*k;};
/** Four pieces meet in a corner: all of them take what the coarsest one has there. `of` = a piece's ground bytes, `e` = which of the three. */
const inCorners=(g:Uint8Array,i:number,j:number,of:(i:number,j:number)=>Uint8Array,e:readonly number[])=>{const n=steps(i,j);for(const b of [0,1])for(const a of [0,1]){let c=n,at=-1;for(let q=0;q<4;q++){const m=steps(i+a-1+(q&1),j+b-1+(q>>1));if(m>0&&m<c){c=m;at=q;}}if(at<0)continue;const N=of(i+a-1+(at&1),j+b-1+(at>>1)),o=((at>>1?0:c)*(c+1)+(at&1?0:c))*3,k=(b*n*(n+1)+a*n)*3;for(const q of e)g[k+q]=N[o+q];}return g;};
const FADE=4;
/** The floor as it is drawn: where the neighbour is coarser, this side lies on that one's line (tile.ts slideOf; the two were up to half a metre apart), and four rows further in the floor is its own again. */
const reefs=once((i,j)=>inCorners(floorOf(i,j).P.ground.slice(),i,j,(a,b)=>floorOf(a,b).P.ground,[1]));
const settled=once((i,j):Piece=>{const {P}=floorOf(i,j),n=P.n,h=P.h.slice(),ground=reefs(i,j).slice(),near=SIDES.map(([a,b])=>{const c=steps(i+a,j+b);return c<n?c:0;}) as unknown as Near;
 near.forEach((c,k)=>{if(!c)return;const N=floorOf(i+SIDES[k][0],j+SIDES[k][1]).P,line=(t:number)=>between(t*c/n,c,q=>N.h[rowIn(k^1,c,0,q)]),lack=(t:number)=>line(t)-1024*seaDepthAt(P.x0+(k===0?0:k===1?PIECE:t*P.step),P.z0+(k===2?0:k===3?PIECE:t*P.step));
  /* the mean over one step of the neighbour, not its every bend: that would run into this piece as ripples. Nothing at the corners: there four pieces meet and agree already */
  for(let t=1;t<n;t++){const w=Math.min(n/c/2,t,n-t);let m=0;for(let q=0;q<8;q++)m+=lack(t+w*((q+.5)/4-1))/8;for(let r=1;r<=FADE;r++){const o=rowIn(k,n,r,t);h[o]=Math.max(0,Math.round(h[o]+m*(1-sm(0,FADE+1,r))));}}});
 near.forEach((c,k)=>{if(!c)return;const N=floorOf(i+SIDES[k][0],j+SIDES[k][1]).P,G=reefs(N.i,N.j),s=slideOf(n,c);for(let t=0;t<=n;t++){h[rowIn(k,n,0,t)]=Math.round(between(s[t]*c/n,c,q=>N.h[rowIn(k^1,c,0,q)]));ground[onSide(k,n,t)+1]=Math.round(between(s[t]*c/n,c,q=>G[onSide(k^1,c,q)+1]));}});
 return{...P,h,ground,near,slid:slidOf(n,near)};});
/** And the row past each side, from which the light on the side comes: what the neighbour really has there, or, where that one is coarser, what gives its slope. So the light runs on over the side too (it jumped by up to 16 degrees). */
const lit=once((i,j):Piece=>{const P=settled(i,j),n=P.n,h=P.h.slice(),one=(a:number,b:number)=>{const s=[0,1,2,3].map(q=>steps(i+a-1+(q&1),j+b-1+(q>>1))).filter(c=>c>0);return s.every(c=>c===n);},/* where pieces of different fineness meet in a corner, all of them take the slope measured over the same three metres */lean=(a:number,b:number,k:number)=>{const x=P.x0+a*PIECE,z=P.z0+b*PIECE,e=1.5;return 1024/3*(k<2?seaDepthAt(x+e,z)-seaDepthAt(x-e,z):seaDepthAt(x,z+e)-seaDepthAt(x,z-e))*(k&1?1:-1);};
 SIDES.forEach(([a,b],k)=>{const c=steps(i+a,j+b),end=(t:number)=>k<2?[k,t?1:0] as const:[t?1:0,k-2] as const;for(const t of [0,n]){const [x,z]=end(t);if(!one(x,z))h[rowIn(k,n,-1,t)]=Math.max(0,Math.round(h[rowIn(k,n,1,t)]+2*P.step*lean(x,z,k)));else if(c===n)h[rowIn(k,n,-1,t)]=settled(i+a,j+b).h[rowIn(k^1,n,1,t)];}
  if(!c||c>n)return;const N=settled(i+a,j+b);if(c===n){for(let t=1;t<n;t++)h[rowIn(k,n,-1,t)]=N.h[rowIn(k^1,n,1,t)];return;}
  /* the neighbour's slope across the side, in our steps */const s=slideOf(n,c),out=(q:number)=>{if(q===0||q===c){const [x,z]=end(q);if(!one(x,z))return P.step*lean(x,z,k);}return(N.h[rowIn(k^1,c,1,q)]-N.h[rowIn(k^1,c,-1,q)])/2*c/n;};for(let t=1;t<n;t++)h[rowIn(k,n,-1,t)]=Math.max(0,Math.round(h[rowIn(k,n,1,t)]+2*between(s[t]*c/n,c,out)));});
 return{...P,h};});
/** What the file puts into a piece. It was placed on the true floor: where the drawn one was moved to meet a neighbour, it moves along. */
const onFloor=(i:number,j:number,l:Thing[]):Thing[]=>{const P=lit(i,j);/* on the floor as it is drawn: over an edge the straight lines between two corners lie a hand under the real one, and a coral would hang in the water. By a side that lies on a coarser neighbour's line nothing sits deeper or higher than elsewhere */const side=(x:number,z:number)=>P.near.some((c,k)=>c>0&&(k===0?x:k===1?PIECE-x:k===2?z:PIECE-z)<8.2);return l.map(t=>{if(t.kind===GARDEN)return t;const f=depthIn(P,P.x0+t.x,P.z0+t.z),d=seaDepthAt(P.x0+t.x,P.z0+t.z);let y=t.y-Math.max(-.9,Math.min(.9,f-d));if(side(t.x,t.z)&&Math.abs(y+f)<1.2)y=-f+Math.max(-.6,Math.min(.17,y+f));return{...t,y};});};
const things=once((i,j)=>onFloor(i,j,placeThings(i,j)));
/** What is written into a piece. Two dive spots were changed after the sea was planned (Dec 29 2026): the arch stands elsewhere, and corals mark the lines of Paul's old pitch. That is cut out of the finished piece, and added to it, here at the end.
 *  All plants of a piece draw from one row of dice, and what stands in one piece makes room and shade in the next: when one coral was refused while they were placed, every later one moved, and the sand of the pieces around with them. */
const last=(i:number,j:number):Thing[]=>{const {x0,z0}=lit(i,j),T0=things(i,j),by=(q:{x:number;z:number})=>Math.abs(x0+40-q.x)<60&&Math.abs(z0+40-q.z)<60,lines=by(GROTTO);if(!lines&&!by(ARCH))return T0;
 const c=Math.cos(ARCH.yaw),n=Math.sin(ARCH.yaw),l=T0.filter(t=>{const x=x0+t.x,z=z0+t.z,X=x-ARCH.x,Z=z-ARCH.z,gap=t.kind===GARDEN?REACH*.75:.3;return!(Math.abs(X*n+Z*c)<3*ARCH.s+gap&&Math.abs(X*c-Z*n)<18*ARCH.s+gap)&&!(lines&&onOld(x,z));});
 return lines?l.concat(onFloor(i,j,placeThings(i,j,true)).slice(T0.length)):l;};
type Shade={x:number;z:number;r:number;w:number};
/** What will stand in a piece when it is read, the gardens as they grow there, and how it shades the ground under it. (The same of a piece next door: what grows there shades the ground on this side of the border too. Each piece knew only its own, and the living crust round a garden ended in a straight cut, Dec 25 2026.) */
const standing=once((i,j):Shade[]=>{if(!hasPiece(i,j))return[];const P=lit(i,j),T0=things(i,j),lines:Line[]=T0.filter(t=>t.kind===GARDEN).map(t=>({x:t.x,z:t.z,look:t.a,seed:Math.round(t.yaw/6.283185*256)&255}));
 return[...T0.filter(t=>t.kind!==GARDEN),...whole(growAll(P,lines,T0.filter(t=>t.kind!==GARDEN&&KINDS[t.kind].r>.4).map(t=>({x:t.x,z:t.z,r:KINDS[t.kind].r*t.s})))).map(q=>({...q,soft:1}))].map(t=>{const k=KINDS[t.kind];return{x:t.x,z:t.z,r:k.r*t.s*1.2,w:(k.id==='rock'||k.id==='heap'||k.id==='bouquet'?.62:k.id==='star'||k.id==='grass'?.06:k.id==='turf'?.13:.30)*('soft' in t?.62:1)};});});
/** Rock, reef and shade of every corner of a piece. */
const paint=once((i,j)=>{const P=lit(i,j),{share}=floorOf(i,j),{x0,z0,step:st,n}=P,g=P.ground.slice(),nor:[number,number,number]=[0,1,0],shade=new Float32Array((n+1)*(n+1));
 for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)for(const s of standing(i+di,j+dj)){const x=s.x+di*PIECE,z=s.z+dj*PIECE,R=s.r+st*.5;if(x<-R||x>PIECE+R||z<-R||z>PIECE+R)continue;
  for(let b=Math.max(0,Math.floor((z-R)/st));b<=Math.min(n,Math.ceil((z+R)/st));b++)for(let a=Math.max(0,Math.floor((x-R)/st));a<=Math.min(n,Math.ceil((x+R)/st));a++){const q=Math.hypot(a*st-x,b*st-z)/R;if(q<1)shade[b*(n+1)+a]=Math.min(.8,shade[b*(n+1)+a]+s.w*(1-q*q));}}
 /* 16 steps of shade, rock and reef are enough for the eye, with the corners' softness between them, and pack smaller */for(let k=0;k<shade.length;k++)shade[k]=Math.round(shade[k]*15)/15;
 for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){const x=x0+a*st,z=z0+b*st,k=b*(n+1)+a;floorNormalAt(x,z,nor);let q=9;for(const s of DIVE_SPOTS)q=Math.min(q,Math.hypot(x-s.x,z-s.z)/diveBlobR(s,Math.atan2(z-s.z,x-s.x)));
  const steep=1-nor[1],rock=sm(.12,.30,steep+.04*hills(x,z,5,8))*(1-share[k])*/* the steep face of a dune is sand: it wore a purple stripe */(1-sm(.02,.30,placeMask(DUNES,x,z)))*/* and so is the slope that comes up to a beach: the first thing a diver sees there */sm(8,17,shoreDistance(x,z));
  g[k*3]=Math.round(rock*8)/8*255;shade[k]=Math.max(shade[k],nookAt(x,z).shade);g[k*3+2]=shade[k]*255;const C=caveAt(x,z);if(C.k<3){const in_=sm(1.25,.62,C.k)*(1-C.hole);g[k*3+2]=Math.max(shade[k],in_)*255;g[k*3]=Math.max(rock,sm(.34,1.12,C.k)*(1-sm(1.3,2.9,C.k)))*255;}}
 return g;});
const painted=once((i,j)=>inCorners(paint(i,j).slice(),i,j,paint,[0,2]));
export function bakePiece(i:number,j:number):Baked{const P=lit(i,j),n=P.n,g=painted(i,j).slice(),T0=last(i,j);
 /* the paint on a side runs on into the coarser neighbour's as well */P.near.forEach((c,k)=>{if(!c)return;const N=painted(i+SIDES[k][0],j+SIDES[k][1]),s=slideOf(n,c);for(let t=0;t<=n;t++)for(const e of [0,2])g[onSide(k,n,t)+e]=Math.round(between(s[t]*c/n,c,q=>N[onSide(k^1,c,q)+e]));});
 return{bytes:encodePiece(n,P.h,g,T0,P.near),things:T0.length};}
