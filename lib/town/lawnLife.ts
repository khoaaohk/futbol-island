import * as T from 'three';
import {KitBuilder,PaintSoup,rnd,pick,seedAt,type Kit} from './comicProps';
import {leafMound,shadeTree} from './comicPlants';
import type {TreeSpecies} from './comicTrees';
import {COMIC_FACADES} from './comicFacadesDress';
import {VENUES} from './venues';import {fieldLightLayout} from './fieldLightLayout';

/**
 * Life on the lawns (Dec 28 2026, comic look only; owner: "Lawns: groups of palms, bushes, flowers; softer edges grass / path", "paths to
 * the doors"; Dec 29: no drills and nothing painted for football on a lawn or a roof). The houses stood on a bare green sheet. Now: groups of palms near the coast and of
 * leafy or blossoming trees inland, each with bushes and flowers at its foot; flower beds between them; stepping stones from the pavement
 * to every front door with a bed on each side; tufts and daisies along the paving.
 *
 * planLawns() is pure: it looks for free lawn between everything the island already has, so nothing new can stand on a road, a path, a
 * pitch, a doorstep or a prop. RULE for what is solid (a trunk, a bush): at least GAP m of free ground all round it, or it touches its own
 * neighbour. So no way through can close (tests/lawn-life.cjs). Cost: the island's own paint batches (0 draws, world.ts placeGuest); beds, stones and
 * tufts stay out of the shadow pass; tufts and single flowers are drawn near only (lampPost.ts LAMP_LOD). The trees are the island's street
 * trees (100 to 150 triangles, their own wind); HEROES of them, one a neighbourhood, are the crafted one (330 to 420). Made by the bake, never by a phone that gets the
 * ready-made island (townDress.ts).
 */
export type Rect={x:number;z:number;w:number;d:number};
export type House=Rect&{label:string;/** the ground storey is a shop: goods stand in front of it */shop:boolean};
export type LawnWorld={/** grass here (not a path laid on it) */lawn:(x:number,z:number)=>boolean;/** roads, paths, squares, pitches */paved:readonly Rect[];/** walls, props, trees, landmarks: what a plant must stand clear of */taken:readonly Rect[];houses:readonly House[];/** never here (doors, meeting points, the train's bed) */keep:readonly Rect[];/** the middles of the crossings */corners:readonly {x:number;z:number}[]};
export type LawnKind='palms'|'tree'|'bed'|'stones'|'door'|'edge';
export type LawnItem={k:LawnKind;x:number;z:number;/** palms, tree: how many; stones: the way's points; edge: the tufts */pts?:readonly (readonly [number,number])[];n?:number;/** tree: the crafted one */hero?:boolean};
/** Free ground round everything solid (m): a bean on a bike is .8 wide. */
export const GAP=1.3;
/** Crafted trees: at most this many, on the lawns with the most room, HERO_APART m from each other. */
export const HEROES=8,HERO_APART=45;
/** Where the plan looks: the town's side of the main island and Coral Cay's village (the stadium's grounds keep their own planting). */
export const LAWN_AREAS:readonly (readonly [number,number,number,number])[]=[[-74,232,-190,206],[520,648,-204,-92]];
/** Put up after the town: the passing wall of the coaches' ground. */
const LATE:readonly Rect[]=[{x:138.5,z:-26.5,w:2.94,d:.2}];
/** Two townspeople of Coral Cay stroll over this lawn (tests/town-bake.cjs: their ways stay as they were). */
const STROLL:readonly Rect[]=[{x:563.5,z:-163,w:13,d:13}];
const CAP=9;
/** Distance to the nearest of many rectangles, up to CAP m. */
export class Near{private cells=new Map<number,Rect[]>();
 constructor(list:Iterable<Rect>=[]){for(const r of list)this.add(r);}
 add(r:Rect){for(let i=Math.floor((r.x-r.w/2-CAP)/16);i<=Math.floor((r.x+r.w/2+CAP)/16);i++)for(let j=Math.floor((r.z-r.d/2-CAP)/16);j<=Math.floor((r.z+r.d/2+CAP)/16);j++){const k=i*4096+j,l=this.cells.get(k);if(l)l.push(r);else this.cells.set(k,[r]);}}
 at(x:number,z:number){let best=CAP;for(const r of this.cells.get(Math.floor(x/16)*4096+Math.floor(z/16))??[]){const dx=Math.max(0,Math.abs(x-r.x)-r.w/2),dz=Math.max(0,Math.abs(z-r.z)-r.d/2),d=Math.hypot(dx,dz);if(d<best)best=d;}return best;}}
const spot=(x:number,z:number,k:number)=>rnd(Math.round(x*4)*.731+Math.round(z*4)*.217,k);
export function planLawns(w:LawnWorld):LawnItem[]{
 const paved=new Near(w.paved),taken=new Near([...w.taken,...w.houses]),keep=new Near(w.keep),mine=new Near(),out:LawnItem[]=[];
 const grass=(x:number,z:number,r:number)=>{if(!w.lawn(x,z))return false;for(let i=0;i<8;i++)if(!w.lawn(x+Math.cos(i*.785)*r,z+Math.sin(i*.785)*r))return false;return true;};
 const room=(x:number,z:number)=>Math.min(paved.at(x,z),taken.at(x,z),keep.at(x,z));
 const spots:{x:number;z:number;c:number}[]=[];
 for(const [x0,x1,z0,z1] of LAWN_AREAS)for(let gx=x0;gx<x1;gx+=2.5)for(let gz=z0;gz<z1;gz+=2.5){const x=+(gx+(spot(gx,gz,1)-.5)*1.6).toFixed(2),z=+(gz+(spot(gx,gz,2)-.5)*1.6).toFixed(2),c=room(x,z);if(c>=1.7&&grass(x,z,Math.min(c,3)))spots.push({x,z,c});}
 const far=(x:number,z:number,d:number,of:readonly LawnItem[])=>of.every(o=>Math.hypot(o.x-x,o.z-z)>=d);
 const add=(it:LawnItem,r:number)=>{out.push(it);mine.add({x:it.x,z:it.z,w:r*2,d:r*2});};
 /** Street corners stay open: cars, riders and players see each other coming. */
 const corner=(x:number,z:number)=>w.corners.some(j=>Math.max(Math.abs(j.x-x),Math.abs(j.z-z))<13);
 // 1. groups of trees where there is room for their crowns, 15 m and more apart
 const groups:LawnItem[]=[],order=(k:number)=>[...spots].sort((a,b)=>Math.min(b.c,6)+spot(b.x,b.z,k)*3-Math.min(a.c,6)-spot(a.x,a.z,k)*3);
 let palmsN=0;for(const s of order(4)){if(s.c<3.4||groups.length>=50||corner(s.x,s.z))continue;if(!far(s.x,s.z,15,groups)||mine.at(s.x,s.z)<3)continue;
  const coast=s.x>196||s.z>62||s.z<-150||s.x<-52,palms=palmsN<23&&(coast?spot(s.x,s.z,5)<.7:spot(s.x,s.z,5)<.14),it:LawnItem={k:palms?'palms':'tree',x:s.x,z:s.z,n:s.c>=(palms?6.4:5.3)?3:2}/* a second trunk stands 3 m off: GAP to the next thing */;if(palms)palmsN++;else{const big=groups.filter(o=>o.hero);if(it.n===3&&big.length<HEROES&&far(s.x,s.z,HERO_APART,big))it.hero=true;}groups.push(it);add(it,palms?2.2:1.4);}
 // 2. beds of flowers and low bushes between them, where people pass
 const beds:LawnItem[]=[];for(const s of order(6)){if(beds.length>=84)break;const wide=s.c>=2.7;if(s.c>7.5||!far(s.x,s.z,8.5,beds)||mine.at(s.x,s.z)<(wide?4.4:4))continue;const it:LawnItem={k:'bed',x:s.x,z:s.z,n:(spot(s.x,s.z,10)<.5&&!corner(s.x,s.z)?1:0)+(wide?2:0)};/* 1: a bush in the middle, 2: a wide bed */beds.push(it);add(it,wide?1.7:1.1);}
 // 3. every front door (it is in the south wall, a quarter of the width left of the middle): stones to the nearest paving, a bed on each side
 for(const h of w.houses){const door=+(h.x-h.w*.26).toFixed(2),z0=h.z+h.d/2,on=(x:number,z:number,r:number)=>w.lawn(x,z)&&paved.at(x,z)>r&&taken.at(x,z)>Math.min(r,.12)&&mine.at(x,z)>.2;
  if(!w.lawn(door,z0+.9))continue;
  const ways:[number,number][][]=[];const walk=(dx:number,dz:number,zz:number)=>{const p:[number,number][]=[];for(let i=0;i<16;i++){const x=door+dx*(i*.95+(dx?.0:0)),z=dz?z0+1.15+i*.95:zz;if(paved.at(x,z)<=.25){ways.push(p);return;}if(!w.lawn(x,z)||taken.at(x,z)<.2)return;p.push([+x.toFixed(2),+z.toFixed(2)]);}};
  walk(0,1,0);walk(1,0,z0+1.5);walk(-1,0,z0+1.5);ways.sort((a,b)=>a.length-b.length);
  if(ways.length&&ways[0].length)out.push({k:'stones',x:door,z:z0+1.2,pts:ways[0]});
  for(const s of [-1,1]){const x=+(door+s*1.72).toFixed(2),z=+(z0+.52).toFixed(2);if(Math.abs(x-h.x)<h.w/2-.5&&on(x,z,.5)&&on(x+.6,z,.3)&&on(x-.6,z,.3)&&!(h.shop&&s*-1<0))add({k:'door',x,z},.7);}}
 // 4. the paving's edges: a tuft or a few daisies every two or three metres, half over the line
 const tufts:[number,number][]=[];for(const r of w.paved){if(Math.min(r.w,r.d)<1)continue;const P=2*(r.w+r.d);for(let s=spot(r.x,r.z,7)*2;s<P;s+=1.7+2.1*spot(r.x+s,r.z,8)){let x:number,z:number;const o=.16+.3*spot(r.x,r.z+s,9);
   if(s<r.w){x=r.x-r.w/2+s;z=r.z-r.d/2-o;}else if(s<r.w+r.d){x=r.x+r.w/2+o;z=r.z-r.d/2+s-r.w;}else if(s<2*r.w+r.d){x=r.x-r.w/2+s-r.w-r.d;z=r.z+r.d/2+o;}else{x=r.x-r.w/2-o;z=r.z-r.d/2+s-2*r.w-r.d;}
   if(!LAWN_AREAS.some(a=>x>a[0]&&x<a[1]&&z>a[2]&&z<a[3])||!w.lawn(x,z)||paved.at(x,z)<.1||taken.at(x,z)<.35||keep.at(x,z)<.2)continue;tufts.push([+x.toFixed(2),+z.toFixed(2)]);}}
 const tiles=new Map<string,[number,number][]>();for(const t of tufts){const k=Math.floor(t[0]/14)+','+Math.floor(t[1]/14),l=tiles.get(k);if(l)l.push(t);else tiles.set(k,[t]);}
 for(const l of tiles.values())out.push({k:'edge',x:+(l.reduce((n,t)=>n+t[0],0)/l.length).toFixed(2),z:+(l.reduce((n,t)=>n+t[1],0)/l.length).toFixed(2),pts:l});
 return out;}

// ------------------------------------------------------------------------------------------------------------------------ the plants
const BLOOM:readonly (readonly [string,string])[]=[['#f0628f','#ffd257'],['#fbc531','#f0628f'],['#a678e0','#ffd9e4'],['#ff8551','#ffe08a'],['#e5507c','#fdf6e3']],/* no leaf paint of a tree crown (wallArt.ts kitLeaves would shade a row of tufts as one crown) */BLADE=['#86ab3f','#98b94a','#749a3a'];
type V=[number,number,number];
/** A blossom: a shallow round cap, seen from above and from every side (5 triangles). Its light runs over it as over a ball, so a corner is one corner for every petal beside it (Dec 29 2026: a flower kept 27, now 11). */
function bloom(g:PaintSoup,x:number,y:number,z:number,r:number,c:string,a:number,n=5){const top:V=[x,y+r*.42,z],R=Array.from({length:n},(_,k):V=>[x+Math.cos(a+k*6.2832/n)*r,y,z+Math.sin(a+k*6.2832/n)*r]),from=g.n.length;for(let k=0;k<n;k++)g.tri(top,R[k],R[(k+1)%n],c,[x,y-r,z]);
 for(let i=from;i<g.n.length;i+=3){const dx=g.p[i]-x,dy=g.p[i+1]-y+r*1.1,dz=g.p[i+2]-z,l=Math.hypot(dx,dy,dz);g.n[i]=dx/l;g.n[i+1]=dy/l;g.n[i+2]=dz/l;}}
/** One flower: a round head of six petals and its heart (9 triangles). */
function flower(g:PaintSoup,x:number,y:number,z:number,r:number,petal:string,heart:string,a:number){bloom(g,x,y,z,r,petal,a,6);bloom(g,x,y+r*.34,z,r*.42,heart,a+.5,3);}
/** A tuft of grass: four narrow blades round one foot, the first tall and nearly upright, the others lower and leaning out (8 triangles, both faces). Two broad ones read as litter beside a path. */
function tuft(g:PaintSoup,x:number,z:number,s:number,seed:number){for(let k=0;k<4;k++){const a=rnd(seed,0)*6.28+k*2.09+(rnd(seed,k+1)-.5)*.8,c=Math.cos(a),n=Math.sin(a),h=(k?.11+.1*rnd(seed,k+4):.22+.08*rnd(seed,4))*s,r=k?.045*s:0,o=(k?.13+.05*rnd(seed,k+12):.04)*s,w=.05*s;g.blade([x+c*r-n*w,-.01,z+n*r+c*w],[x+c*r+n*w,-.01,z+n*r-c*w],[x+c*o,h,z+n*o],BLADE[Math.floor(rnd(seed,k+8)*3)]);/* light shines through a blade: it has the light of the lawn it stands on, whichever way it turns (by its own two sides every other one stood nearly black in the sun), and both faces share three corners */const e=g.n.length;for(let i=0;i<18;i++)g.n[e-18+i]=i%3===1?1:0;}}
const mounds=(seed:number,list:readonly (readonly [number,number,number,number])[]):Kit=>{const b=new KitBuilder();list.forEach(([x,z,r,sy],i)=>leafMound(b,x,r*sy*.62,z,r,sy,seed+i*3.7,-.02));return b.done();};
export type LawnTools={put:(g:T.BufferGeometry,colour:string,x:number,y:number,z:number)=>T.Mesh;palm:(x:number,z:number,height:number,yaw:number)=>void;/** a street tree with its trunk's collider: its size (1 = the streets') and kind; returns its triangles */tree:(x:number,z:number,size:number,species:TreeSpecies)=>number;/** how high over the grass the crown of such a tree begins */crown:(x:number,z:number,size:number,species:TreeSpecies)=>number;/** a collider at the ground */solid:(x:number,z:number,w:number,d:number)=>void;/** the drawn height of the grass; null: no grass */ground:(x:number,z:number)=>number|null};
/** Builds the plan. Returns the triangles by kind (near: drawn near only). */
export function buildLawnLife(t:LawnTools,plan:readonly LawnItem[]){const n:Record<LawnKind,number>&{near:number;pieces:number}={palms:0,tree:0,bed:0,stones:0,door:0,edge:0,near:0,pieces:0};
 const put=(k:Kit,it:LawnItem,o:{near?:boolean;cast?:boolean}={})=>{if(!k.triangles)return;const m=t.put(k.geometry,'#ffffff',it.x,t.ground(it.x,it.z)??-.112,it.z);m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;if(!o.cast)m.userData.comicFlush=true;if(o.near){m.userData.lampNear=[it.x,m.position.y+.4,it.z];n.near+=k.triangles;}if(k.noLand)m.userData.noLanding=k.noLand;n[it.k]+=k.triangles;n.pieces++;};
 for(const it of plan){const s=seedAt(it.x,it.z),[c1,c2]=pick(BLOOM,s,1),turn=rnd(s,2)*6.28,at=(a:number,r:number):[number,number]=>[Math.cos(turn+a)*r,Math.sin(turn+a)*r];
  /** Single flowers at the edge of the cushions `list`, on the outer side (Dec 29 2026: strewn wide and three-sided they read as orange scraps
   *  from above): round, one a cushion, a hand's breadth from its leaves, every other one in a tuft. Near only; the colour that stays is the cushions'. */
  const posies=(list:readonly (readonly [number,number,number])[])=>{const g=new PaintSoup();list.forEach(([x,z,r],i)=>{const a=(Math.hypot(x,z)<.1?rnd(s,20+i)*6.28:Math.atan2(z,x))+(rnd(s,50+i)-.5)*1.5,q=r+.08+.12*rnd(s,80+i),X=x+Math.cos(a)*q,Z=z+Math.sin(a)*q;flower(g,X,.09+.08*rnd(s,110+i),Z,.1+.03*rnd(s,140+i),i%2?c2:c1,i%2?c1:c2,a);if(i%2===0)tuft(g,X+Math.cos(a+1.6)*.1,Z+Math.sin(a+1.6)*.1,.9,s+i);});return g.done();};
  /** Low flowering cushions: a mound of leaves with four round flowers, a patch of colour from the air (Dec 29 2026: were six five-sided caps
   *  half as wide as the mound, orange paper from close by). */
  const cushion=(list:readonly (readonly [number,number,number])[])=>{const g=new PaintSoup();for(const [i,[x,z,r]] of list.entries()){const own=i%3===2?c2:c1,other=i%3===2?c1:c2;for(let k=0;k<4;k++){const a=k*2.0944+i,q=k?r*.74:0,c=k===3?other:own;flower(g,x+Math.cos(a)*q,r*(k?.5-.1*(k%2):.84),z+Math.sin(a)*q,r*(k?.4:.46),c,c===own?other:own,a);}}return g.done();};
  if(it.k==='palms'){const m=it.n??2,list:[number,number,number,number][]=[];for(let i=0;i<m;i++){const [px,pz]=at(i*6.283/m,m>2?1.75:1.35),h=[7.4,5.6,6.5][i]*(.92+.2*rnd(s,30+i));t.palm(+(it.x+px).toFixed(2),+(it.z+pz).toFixed(2),h,Math.atan2(-pz,px));}
   list.push([0,0,.5,.62],[...at(.9,.75),.4,.6] as [number,number,number,number]);/* low cushions, not solid: a box between two trunks would leave gaps nobody fits through (tests/obstacle-pockets.cjs) */put(mounds(s,list),it);const c=[at(2.4,1.05),at(3.6,1.2),at(5.2,1.1)].map(([x,z],i)=>[x,z,.4+.07*i] as const);const b=new PaintSoup();b.kit(mounds(s+9,c.map(([x,z,r])=>[x,z,r,.6] as const)),0,0,0);b.kit(cushion(c),0,0,0);put(b.done(),it);put(posies(c),it,{near:true});}
  else if(it.k==='tree'){const m=it.n??2,h=4.6+1.5*rnd(s,3),sp=rnd(s,4),plant=(x:number,z:number,size:number,kind:TreeSpecies)=>{/* the shape comes from the place: a few centimetres aside is another tree, taken when its leaves begin over a player's head */const g0=t.ground(x,z)??0;let X=x,Z=z,high=0,need=1.75;for(let k=0;k<8;k++)need=Math.max(need,1.75+(t.ground(x+Math.cos(k*.785)*1.5,z+Math.sin(k*.785)*1.5)??g0)-g0);/* the ground beside it may be higher */for(let i=0;i<25&&high<need;i++){const k=(i+12)%25,q=+(x+(k%5-2)*.03).toFixed(2),r=+(z+(Math.floor(k/5)-2)*.03).toFixed(2),y=t.crown(q,r,size,kind);if(y>high){high=y;X=q;Z=r;}}n.tree+=t.tree(X,Z,size,kind);n.pieces+=2;};
   if(it.hero){put(shadeTree(s,h,{species:sp<.4?'blossom':sp<.6?'fruit':'shade',ball:rnd(s,5)<.35}),it,{cast:true});t.solid(it.x,it.z,.5,.5);}else plant(it.x,it.z,h/5,sp<.3?'blossom':sp<.55?'fruit':'shade');
   if(m>2){const [px,pz]=at(1.2,3);plant(+(it.x+px).toFixed(2),+(it.z+pz).toFixed(2),Math.max(.92,h*.17),sp<.3?'blossom':'fruit');}
   const c=[at(2.9,1.15),at(3.9,1),at(4.9,1.2)].map(([x,z],i)=>[x,z,.42+.07*i] as const),b=new PaintSoup();b.kit(mounds(s+9,c.map(([x,z,r])=>[x,z,r,.6] as const)),0,0,0);b.kit(cushion(c),0,0,0);put(b.done(),it);put(posies(c),it,{near:true});}
  else if(it.k==='bed'){const big=((it.n??0)&1)>0,q=(it.n??0)&2?1.5:1,c:[number,number,number][]=[[...at(0,.75*q),.36*q],[...at(1.5,.7*q),.42*q],[...at(3,.8*q),.34*q],[...at(4.5,.72*q),.4*q]] as [number,number,number][],b=new PaintSoup();
   if(big){b.kit(mounds(s,[[0,0,.6*q,.95]]),0,0,0);t.solid(it.x,it.z,.8*q,.8*q);}else c.push([0,0,.44*q]);b.kit(mounds(s+9,c.map(([x,z,r])=>[x,z,r,.6] as const)),0,0,0);b.kit(cushion(c),0,0,0);put(b.done(),it);put(posies(c.slice(0,4)),it,{near:true});}
  else if(it.k==='door'){const c:[number,number,number][]=[[-.48,0,.27],[.02,.04,.33],[.5,-.02,.26]],b=new PaintSoup();b.kit(mounds(s+9,c.map(([x,z,r])=>[x,z,r,.75] as const)),0,0,0);b.kit(cushion(c),0,0,0);put(b.done(),it);}
  else if(it.k==='stones'){const g=new PaintSoup();for(const [i,[x,z]] of (it.pts??[]).entries()){const r=.34+.07*rnd(s,i),a0=rnd(s,i+40)*6.28,dx=x-it.x+(rnd(s,i+60)-.5)*.12,dz=z-it.z+(rnd(s,i+70)-.5)*.12,c=['#cfd3da','#c3c8d1','#d8d9dc'][i%3],P=(k:number,q:number,y:number):V=>{const a=a0+k*1.047,e=r*(.9+.2*rnd(s,i*7+k%6));return [dx+Math.cos(a)*e*q,y,dz+Math.sin(a)*e*q];};for(let k=0;k<6;k++){g.quad(P(k,1.06,0),P(k+1,1.06,0),P(k+1,1,.05),P(k,1,.05),'#a9aeb8',[dx,0,dz]);g.tri([dx,.052,dz],P(k,1,.05),P(k+1,1,.05),c,[dx,-9,dz]);}}put(g.done(),it);}
  else{const g=new PaintSoup();for(const [i,[x,z]] of (it.pts??[]).entries()){const q=s+i*2.3,X=x-it.x,Z=z-it.z;tuft(g,X,Z,1+.5*rnd(q,1),q);if(rnd(q,2)<.36){const c=rnd(q,3)<.6?'#fdfaf0':'#f6d56a';for(let k=0;k<2;k++)bloom(g,X+(rnd(q,k+5)-.5)*.4,.13+.08*rnd(q,k+7),Z+(rnd(q,k+9)-.5)*.4,.075,c,q+k,3);}}put(g.done(),it,{near:true});}}
 return n;}

type Rough=Partial<Rect>&{x:number;z:number;visualW?:number;visualD?:number;baseY?:number;floor?:number;width?:number;length?:number;kind?:string};
/** What world.ts hands over: its own lists as they are. */
export type LawnSource=LawnTools&{roads:readonly Rect[];junctions:readonly {x:number;z:number}[];areas:readonly (Rect&{kind:string})[];buildings:readonly (Rect&{label?:string;name?:string})[];obstacles:readonly Rough[];assets:readonly Rough[];points:readonly {x:number;z:number}[];houses:readonly {label:string;x?:number;z?:number}[];/** the built town: what lies or stands on the grass without being in any of these lists (a painted practice ground, a picnic cloth) */town:T.Object3D};
/** Every low thing drawn on or just over the ground, by its box. */
function drawn(town:T.Object3D):Rect[]{const out:Rect[]=[],b=new T.Box3();for(const c of town.children)c.traverse(o=>{const m=o as T.Mesh;if(!m.isMesh||!m.geometry)return;b.setFromObject(m);const w=b.max.x-b.min.x,d=b.max.z-b.min.z,h=b.max.y-b.min.y;if(b.min.y>2.2||b.max.y<-.2||w>34||d>34||(h>.4?w>9||d>9:w*d>700))return;out.push({x:(b.min.x+b.max.x)/2,z:(b.min.z+b.max.z)/2,w,d});});return out;}
export function lawnWorld(s:LawnSource):LawnWorld{const grow=(r:Rect,m:number):Rect=>({x:r.x,z:r.z,w:r.w+m,d:r.d+m}),pitches=VENUES.filter(v=>!((v.elevation??0)>0));
 return {lawn:(x,z)=>s.ground(x,z)!==null,corners:s.junctions,
  paved:[...s.roads.map(r=>grow(r,.5)),...s.junctions.map(j=>({x:j.x,z:j.z,w:12.6,d:12.6})),...s.areas.filter(a=>a.kind!=='garden'&&a.kind!=='grass'),...pitches.map(v=>({x:v.x,z:v.z,w:v.width+6,d:v.length+6}))],
  taken:[...LATE,...drawn(s.town),...s.buildings,...s.obstacles.filter(o=>!((o.floor??0)>2.2)).map(o=>({x:o.x,z:o.z,w:o.w??1,d:o.d??1})),...s.assets.filter(a=>!((a.baseY??0)>2.2)).map(a=>({x:a.x,z:a.z,w:Math.max(a.w??.4,(a.visualW??0)*.55),d:Math.max(a.d??.4,(a.visualD??0)*.55)})),...pitches.flatMap(v=>fieldLightLayout(v).posts.map(p=>({x:v.x+p.x,z:v.z+p.z,w:1,d:1})))],
  /* the run-off behind and beside a pitch stays open, a goal mouth most of all; so do meeting points and sign posts */
  keep:[...STROLL,...pitches.map(v=>({x:v.x,z:v.z,w:v.width+11,d:v.length+15})),...s.points.map(p=>({x:p.x,z:p.z,w:3,d:3}))],
  houses:s.houses.flatMap(h=>{const def=COMIC_FACADES.get(h.label)?.def,b=s.buildings.find(q=>Math.abs(q.x-(h.x??1e9))<.6&&Math.abs(q.z-(h.z??1e9))<.6);return b&&def&&!def.entry?[{label:h.label,x:b.x,z:b.z,w:b.w,d:b.d,shop:def.shop.kind!=='none'}]:[];})};}
export function lawnLife(s:LawnSource){const plan=planLawns(lawnWorld(s));return {plan,...buildLawnLife(s,plan)};}
