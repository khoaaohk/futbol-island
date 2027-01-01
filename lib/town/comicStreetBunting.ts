import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
/**
 * Street bunting by data (comic look, Nov 28 2026; owner, on Stadium Road by the 7v7 pitch: "add more of the string flags up more
 * along the street. they also need to be moving with the wind. not all the same. it has to be random and realistic").
 *
 * A street gets lines by adding rows to STREET_BUNTING: each line is two anchor points (wall hooks, a lamp-post top, a pole), a sag,
 * the flag shapes it mixes, a flag size and spacing, and its paints. `buntingKit` turns one line into ONE painted Kit (a cord, two
 * hooks, two-sided flags) that goes into the chunk's shared paint batch like every comic prop: no draw call, material or texture.
 * Every flag is its own piece of cloth for the cloth wind (lib/graphics/clothWind.ts): it swings and flutters on its own seed while
 * the cord sways and its sag breathes; the flags ride on the cord.
 *
 * Rules for a new line (tests/comic-cloth-wind.cjs checks them): the lowest point of the cord, less the longest flag and the wind's
 * reach, stays BUNTING_CLEAR m above the ground (riders, the walk camera's subject, the train never pass under these streets);
 * anchors sit on a wall at least BUNTING_PARAPET m under that building's roof line, so nothing is strung over a rooftop.
 *
 * Colours: a street's own family. Stadium Road's (lib/town/comicFacadesDress.ts on the facades branch: walls sand, pale terracotta,
 * linen, stone; accents olive, brick, teal, mustard) is copied here as paints because that data is not on this branch yet: after the
 * merge, STADIUM_ROAD_PAINTS can read the street's defs instead.
 */
import * as T from 'three';
import {KitBuilder,glowSpot,CLOTH_PENNANT,pennantA,rnd,type Kit,type P3} from './comicProps';
import {WALL_TONES as WT,ACCENTS as AC} from './comicFacades';
import {shore} from './shoreAll/gate';

export type BuntingShape='tri'|'small'|'swallow'|'square'|'long';
export type BuntingLine={/** anchors, world metres (y above the street's ground) */a:P3;b:P3;sag:number;shapes:readonly BuntingShape[];/** a flag's drop, m */size:number;/** mean spacing, m */gap:number;paints:readonly string[];seed:number;cord?:string;
 /** Dec 31 2026 (owner: "alternate the strings to have flags and lights"), read only with ?shore=1: this line carries bulbs instead of flags; `tints`: the
  *  colours of a few of them, the others are warm white */kind?:'lights';tints?:readonly string[];
 /** the buildings (or posts) it hangs from: label + roof height, for the height check */from?:readonly [string,number];to?:readonly [string,number]};
export const BUNTING_CLEAR=4.6,BUNTING_PARAPET=.8;
const PI=Math.PI;
/** [half width, drop] of a shape as multiples of the line's size, and its outline (s along the cord, d down), fanned from the first point. */
const SHAPES:Record<BuntingShape,{w:number;h:number;pts:readonly (readonly [number,number])[]}>={
 tri:{w:.5,h:1,pts:[[-1,0],[1,0],[0,1]]},small:{w:.36,h:.7,pts:[[-1,0],[1,0],[0,1]]},long:{w:.34,h:1.35,pts:[[-1,0],[1,0],[0,1]]},
 square:{w:.46,h:.82,pts:[[-1,0],[1,0],[1,1],[-1,1]]},swallow:{w:.44,h:1.1,pts:[[0,.66],[-1,1],[-1,0],[1,0],[1,1]]}};
/** The cord's point at u (0..1) in the line's own space (origin = anchor a). */
export const buntingPoint=(l:BuntingLine,u:number):P3=>[(l.b[0]-l.a[0])*u,(l.b[1]-l.a[1])*u-Math.sin(u*PI)*l.sag,(l.b[2]-l.a[2])*u];
/**
 * No-landing strips along a line (world.ts userData.noLanding: [dx, dz, w, d, floor, top] from anchor a). A cord is not a floor: a jetpack or
 * parachute that came down on one fell through it to the street (tests/roof-landing.cjs with LOOK=comic, at -16.75, -15.9 over the Bakery Row
 * lane); the landing is now moved beside it. A slanting line gets short boxes, so none is wide enough to be a floor itself. Floor =
 * top = the street: a strip is no wall for someone who jumps from roof to roof. The last metre at a wall needs none (nobody lands that near).
 */
export function buntingStrips(l:BuntingLine):number[][]{const dx=l.b[0]-l.a[0],dz=l.b[2]-l.a[2],e=1/(Math.hypot(dx,dz)||1),k=1-2*e;if(k<=0)return [];const n=Math.max(1,Math.ceil(Math.min(Math.abs(dx),Math.abs(dz))*k/.5));
 return Array.from({length:n},(_,i)=>{const u=e+k*(i+.5)/n;return [dx*u,dz*u,Math.abs(dx)*k/n+.06,Math.abs(dz)*k/n+.06,-l.a[1],-l.a[1]];});}
/** Where the flags hang (u along the cord), irregular: seeded spacing, a missing flag now and then. */
export function buntingSlots(l:BuntingLine):{u:number;shape:BuntingShape;scale:number;paint:string}[]{
 const len=Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1],l.b[2]-l.a[2]),out:{u:number;shape:BuntingShape;scale:number;paint:string}[]=[];let s=l.gap*(.5+rnd(l.seed,1)*.4),i=0,last='';
 while(s<len-l.gap*.45){i++;if(rnd(l.seed,i+200)>.07){let paint=l.paints[Math.floor(rnd(l.seed,i+60)*l.paints.length)%l.paints.length];if(paint===last)paint=l.paints[(l.paints.indexOf(paint)+1)%l.paints.length];last=paint;
   const shape=l.shapes[Math.floor(rnd(l.seed,i+20)*l.shapes.length)%l.shapes.length],scale=.86+rnd(l.seed,i+100)*.3,S=SHAPES[shape];
   // motion audit 2: a pennant swings at its full size now (its amp is its drop's .36, the radius of its turn), so one whose tip
   // could reach a wall is left off the cord instead of being damped
   if(Math.min(s,len-s)-S.w*l.size*scale>=S.h*l.size*scale*.45)out.push({u:s/len,shape,scale,paint});}
  s+=l.gap*(.78+rnd(l.seed,i+140)*.5);}
 return out;}
function sheet(pts:readonly P3[]){const p:number[]=[],n:number[]=[],u=new T.Vector3(),v=new T.Vector3();
 for(let i=1;i<pts.length-1;i++){const a=pts[0],b=pts[i],c=pts[i+1];u.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);v.set(c[0]-a[0],c[1]-a[1],c[2]-a[2]);u.cross(v).normalize();
  for(const q of [a,b,c]){p.push(q[0],q[1],q[2]);n.push(u.x,u.y,u.z);}for(const q of [a,c,b]){p.push(q[0],q[1],q[2]);n.push(-u.x,-u.y,-u.z);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;}
// ---- strings of lights (?shore=1): the same cord, anchors, sag and wind; glass bulbs in the paint batch, their light in ONE shared draw (shoreAll/stringLights.ts)
export const isLights=(l:BuntingLine)=>l.kind==='lights'&&!!shore();
/** A bulb: its half width and how far its belly / its lowest point hang under the cord, m (times its scale). */
export const BULB={r:.1,belly:.165,drop:.275} as const;
const GLASS=['#fff6e2','#fdf0d4','#fffaf0'] as const;
/** Where the bulbs hang: .7 to 1 m apart, never even; `tint` = one of the line's own colours, on one bulb in five. */
export function bulbSlots(l:BuntingLine):{u:number;scale:number;tint?:string}[]{const len=Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1],l.b[2]-l.a[2]),out:{u:number;scale:number;tint?:string}[]=[];let s=.5+rnd(l.seed,1)*.3,i=0,own=0;
 while(s<len-.4){i++;const k=l.tints&&i%5===2+Math.floor(rnd(l.seed,7)*3)?l.tints[own++%l.tints.length]:undefined;out.push({u:s/len,scale:.9+rnd(l.seed,i+100)*.2,...(k?{tint:k}:{})});s+=.72+rnd(l.seed,i+140)*.27;}
 return out;}
/** How much a point at u rides on its cord (the flags' own rule, buntingKit). */
const rideAt=(l:BuntingLine,u:number)=>Math.sin(PI*Math.max(0,Math.min(1,u)))*Math.min(1,Math.hypot(l.b[0]-l.a[0],l.b[1]-l.a[1],l.b[2]-l.a[2])/8);
/** Six sides, a belly and a round end, 36 triangles with its cap. No normal of the glass looks down: the baked light would paint its underside brown, and light goes through glass. */
function bulbGlass(k:number,part:'glass'|'cap'){const n=6,R=part==='cap'?[[0,-.012],[.048,.078]]:[[.045,.065],[BULB.r,BULB.belly],[.07,.238],[0,BULB.drop]],p:number[]=[],nn:number[]=[],ix:number[]=[];
 R.forEach(([r,y],j)=>{const a=R[Math.max(0,j-1)],b=R[Math.min(R.length-1,j+1)],ny=b[0]-a[0],nr=b[1]-a[1],h=Math.hypot(ny,nr)||1;for(let i=0;i<n;i++){const t=i/n*PI*2;p.push(Math.cos(t)*r*k,-y*k,Math.sin(t)*r*k);const up=part==='glass'?Math.max(r?0:1,ny/h):ny/h,out=Math.sqrt(1-up*up);nn.push(Math.cos(t)*out,up,Math.sin(t)*out);}});
 for(let j=0;j<R.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;if(R[j][0])ix.push(a,b,c);if(R[j+1][0])ix.push(b,d,c);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));g.setIndex(ix);return g;}
function lightsKit(l:BuntingLine):Kit&{flags:number;bulbs:number}{const b=new KitBuilder(),dx=l.b[0]-l.a[0],dz=l.b[2]-l.a[2],h2=dx*dx+dz*dz||1,len=Math.hypot(Math.sqrt(h2),l.b[1]-l.a[1]),cord='#38302e',N=Math.max(8,Math.round(len/1.6)),at=(x:number,z:number)=>(x*dx+z*dz)/h2,slots=bulbSlots(l);
 let p=buntingPoint(l,0);for(let i=1;i<=N;i++){const q=buntingPoint(l,i/N);b.beam(p,q,.026,.026,cord,4);p=q;}b.cloth(0,CLOTH_PENNANT,0,(x,_y,z)=>[0,pennantA(rideAt(l,at(x,z)))]);
 for(const u of [0,1]){const e=buntingPoint(l,u);b.add(new T.OctahedronGeometry(.07,0),cord,e[0],e[1],e[2]);}
 const m=b.at();slots.forEach((f,i)=>{const c=buntingPoint(l,f.u);b.add(bulbGlass(f.scale,'cap'),cord,c[0],c[1],c[2],0,i).add(bulbGlass(f.scale,'glass'),f.tint??GLASS[Math.floor(rnd(l.seed,i+60)*3)%3],c[0],c[1],c[2],0,i);});
 // a bulb rides on the cord as one stiff thing: every corner of it with the ride of its own middle
 b.cloth(m,CLOTH_PENNANT,0,(x,_y,z)=>{const u=at(x,z);let n=slots[0].u;for(const f of slots)if(Math.abs(f.u-u)<Math.abs(n-u))n=f.u;return [0,pennantA(rideAt(l,n))];});
 return {...b.done(),flags:0,bulbs:slots.length};}
export type StreetBulb={x:number;y:number;z:number;r:number;ride:number;tint?:string};
/** Every bulb over the streets (the middle of its belly) and the walls its lines hang from, on the island's own ground (the raise is the caller's). */
export function streetBulbs():{bulbs:StreetBulb[];hooks:{x:number;y:number;z:number;wall:'x'|'z'}[]}{const bulbs:StreetBulb[]=[],hooks:{x:number;y:number;z:number;wall:'x'|'z'}[]=[];
 for(const lines of Object.values(STREET_BUNTING))for(const l of lines){if(!isLights(l))continue;for(const f of bulbSlots(l)){const c=buntingPoint(l,f.u);bulbs.push({x:l.a[0]+c[0],y:l.a[1]+c[1]-BULB.belly*f.scale,z:l.a[2]+c[2],r:BULB.r*f.scale,ride:rideAt(l,f.u),...(f.tint?{tint:f.tint}:{})});}
  const wall=Math.abs(l.b[0]-l.a[0])>Math.abs(l.b[2]-l.a[2])?'z':'x' as const;for(const e of [l.a,l.b])hooks.push({x:e[0],y:e[1],z:e[2],wall});}
 return {bulbs,hooks};}
/** One line as a Kit (origin = anchor a; place it there unrotated). Flat flags in the cord's own vertical plane, so the shadow at rest is plain. */
export function buntingKit(l:BuntingLine):Kit&{flags:number;bulbs?:number}{if(isLights(l))return lightsKit(l);const b=new KitBuilder(),dx=l.b[0]-l.a[0],dz=l.b[2]-l.a[2],h=Math.hypot(dx,dz)||1,ux=dx/h,uz=dz/h,len=Math.hypot(h,l.b[1]-l.a[1]),cord=l.cord??'#a39488'/* a mid tone: the line is a hair wide */;
 const ride=Math.min(1,len/8),str=(x:number,z:number)=>Math.sin(PI*Math.max(0,Math.min(1,(x*dx+z*dz)/(h*h))))*ride,N=Math.max(8,Math.round(len/1.6));
 let p=buntingPoint(l,0);for(let i=1;i<=N;i++){const q=buntingPoint(l,i/N);b.beam(p,q,.03,.03,cord,4);p=q;}
 b.cloth(0,CLOTH_PENNANT,0,(x,_y,z)=>[0,pennantA(str(x,z))]);// the cord: no flutter of its own, it sways and its sag breathes
 for(const e of [buntingPoint(l,0),buntingPoint(l,1)])b.add(new T.OctahedronGeometry(.07,0),cord,e[0],e[1],e[2]);// wall hooks (still)
 const slots=buntingSlots(l);
 for(const f of slots){const S=SHAPES[f.shape],w=S.w*l.size*f.scale,d=S.h*l.size*f.scale,c=buntingPoint(l,f.u),e=buntingPoint(l,Math.min(1,f.u+.01)),slope=(e[1]-c[1])/(Math.hypot(e[0]-c[0],e[2]-c[2])||1);
  const m=b.at(),top=(s:number)=>c[1]+slope*s-.012;b.addM(sheet(S.pts.map(([s,t])=>[c[0]+ux*s*w,top(s*w)-t*d,c[2]+uz*s*w] as const)),f.paint,new T.Matrix4());
  // readability pass Nov 28: a pennant (clothWind kind 3: it also rocks ALONG the cord, which a camera looking down the street sees);
  // the ones by a wall swing less, so a tip never reaches the wall (the rock is toward the hooks)
  // motion audit 2: amp = .36 of the drop exactly and the side in half-drops, so the swing and the rock about the knot (clothWind.ts)
  // turn the cloth about its real knot with its real radius (a damped amp or a capped one made it a wrong-radius turn: edges +-30 %)
  b.cloth(m,CLOTH_PENNANT,d*.36,(px,py,pz)=>{const s=(px-c[0])*ux+(pz-c[2])*uz;return [(top(s)-py)/d,pennantA(str(px,pz),s/(d*.5))];});}
 return {...b.done(),flags:slots.length};}
/** The lowest a line ever hangs above its ground (m): the cord's lowest point, less its longest flag and the wind's reach down. */
export function buntingClearance(l:BuntingLine):number{let low=Infinity;for(let i=0;i<=40;i++){const u=i/40;low=Math.min(low,l.a[1]+buntingPoint(l,u)[1]);}if(isLights(l))return low-BULB.drop*1.1-.2;
 return low-Math.max(...l.shapes.map(s=>SHAPES[s].h))*l.size*1.16-.2;}

// ------------------------------------------------------------------------------------------------------------------- the streets
/** Stadium Road's family (see the header): muted wall tones and its accents. */
export const STADIUM_ROAD_PAINTS={linen:'#efe6d2',sand:'#e3c68e',clay:'#d99a7a',stone:'#c9c2b4',olive:'#8a9a5b',brick:'#b5553f',teal:'#3f8f8a',mustard:'#d9a83a'} as const;
const R=STADIUM_ROAD_PAINTS,WX=-56.95,EX=-34.05;// the west row's east wall, the east row's west wall (world.ts house(-64, ...) w 14; old town x -29 w 10)
const W=(z:number,y:number):P3=>[WX,y,z],E=(z:number,y:number):P3=>[EX,y,z];
const GROCER=['THE GROCER',9.2] as const,WORKSHOP=['MARÉ WORKSHOP',7.2] as const,DUGOUT=['COAST APARTMENTS',8.7] as const,PALMH=['PALM HOUSE',11.2] as const,SOLE=['SURF & SOLE',9.7] as const,
 INN=['COAST ROOMS',10.7] as const,NUTMEG=['PROMENADE CAFÉ',10.7] as const,MARE=['CAFÉ MARÉ',10.2] as const,BAKERY=['BAKERY',9.7] as const,HALFV=['PARK CAFÉ',7.2] as const,ARTS=['ARTS WING',11.2] as const,CLASS=['CLASSROOMS',13.2] as const;
const BOOKS=['WEST END BOOKS',10] as const,SOL=['CASA DO SOL',11] as const,MAKERS=['MAKERS HOUSE',9] as const,RUA=['RUA 90',10] as const,ROSA=['CASA ROSA',12] as const,CORNER=['THE CORNER',9] as const,CAFE=['PARK CAFÉ',7] as const;
/** Lines by street. Stadium Road (road centre x -45, z -123 to -37.5): nine lines up the street, north to south, beside the shipped
 *  one at z -73: straight across and on the skew, 5.9 to 9.2 m at the hooks, each with its own sag, shapes, size and tones. */
// Dec 31 2026 (owner): going down a street the lines alternate, flags, lights, flags, lights (`kind`, ?shore=1 only). The older string at z -73 (world.ts) keeps its flags.
export const STREET_BUNTING:Readonly<Record<string,readonly BuntingLine[]>>={'stadium-road':[
 {a:W(-113.6,7.6),b:E(-111.8,8.0),sag:.9,shapes:['tri'],size:.62,gap:.92,paints:[R.brick,R.linen,R.mustard,R.linen],seed:11,kind:'lights',from:BOOKS,to:RUA},
 {a:W(-106.2,8.3),b:E(-104.6,7.3),sag:1.15,shapes:['swallow','tri','swallow'],size:.6,gap:1.05,paints:[R.teal,R.sand,R.linen],seed:23,from:BOOKS,to:RUA},
 {a:W(-103.4,6.9),b:E(-96.6,8.7),sag:.8,shapes:['small'],size:.6,gap:.7,paints:[R.olive,R.linen,R.clay,R.mustard],seed:37,kind:'lights',from:BOOKS,to:ROSA},
 {a:W(-95.2,8.9),b:E(-93.1,9.3),sag:1.35,shapes:['square','tri','long'],size:.66,gap:1.1,paints:[R.brick,R.sand,R.teal,R.linen],seed:41,from:SOL,to:ROSA},
 {a:W(-88.1,7.4),b:E(-89.6,8.1),sag:.7,shapes:['tri','small'],size:.56,gap:.84,paints:[R.mustard,R.linen,R.olive],seed:53,kind:'lights',from:SOL,to:ROSA},
 {a:W(-85.6,8.4),b:E(-78.2,7.3),sag:1.0,shapes:['long','tri'],size:.58,gap:.96,paints:[R.clay,R.linen,R.teal,R.sand],seed:67,from:SOL,to:CORNER},
 {a:W(-77.6,7.6),b:E(-76.4,7.0),sag:.6,shapes:['swallow'],size:.52,gap:.9,paints:[R.linen,R.brick,R.linen,R.olive],seed:71,kind:'lights',from:MAKERS,to:CORNER},
 {a:W(-68.6,7.3),b:E(-69.4,7.8),sag:.95,shapes:['tri','square'],size:.6,gap:1.0,paints:[R.teal,R.mustard,R.linen,R.clay],seed:83,kind:'lights',from:MAKERS,to:CORNER},
 {a:W(-67.1,7.0),b:E(-59.6,6.1),sag:.5,shapes:['small','tri'],size:.5,gap:.78,paints:[R.sand,R.brick,R.linen],seed:97,from:MAKERS,to:CAFE},
],
 // Motion audit 2 (Nov 28 2026: only Stadium Road had the new lines; the owner asked for more string flags along the streets): four
 // more streets where fronts face each other, each line on two flat walls (2 m clear of a rounded corner), hooks between 5.8 m and
 // the roof less BUNTING_PARAPET, every cord's lowest flag tip over BUNTING_CLEAR, colours from the two facing streets' families
 // (comicFacadesDress.ts: walls and accents). Clear of the traffic signals (5 m off at the Bakery Row / Old Town corners), the
 // Bakery Row roof-ramp run (it runs east over the Bakery's roofs, not over the lane) and the Island Line (over 25 m away).
 // Palm Street fronts (x -30, west walls x -35.5; the Promenade Café's -37) face Stadium Road's south row (x -64, east walls -57).
 'palm-street':[
 {a:W(-1.0,7.8),b:[-35.45,8.6,-4.5],sag:1.0,shapes:['tri','swallow'],size:.58,gap:.95,paints:[WT.linen,AC.mustard,WT.mist,AC.navy],seed:113,kind:'lights',tints:[AC.mustard,AC.teal,WT.clay],from:GROCER,to:PALMH},
 {a:W(5.8,7.2),b:[-35.45,8.0,10.0],sag:.75,shapes:['square','small'],size:.56,gap:.9,paints:[AC.teal,WT.stone,AC.brick,WT.linen],seed:127,from:GROCER,to:SOLE},
 {a:W(18.5,6.2),b:[-35.45,7.6,15.5],sag:.6,shapes:['small'],size:.5,gap:.72,paints:[WT.clay,AC.slate,WT.linen,AC.teal],seed:131,kind:'lights',tints:[AC.mustard,AC.teal,WT.clay],from:WORKSHOP,to:SOLE},
 {a:W(25.8,6.1),b:[-35.45,7.9,31.0],sag:.85,shapes:['tri','long'],size:.56,gap:1.0,paints:[AC.navy,WT.mist,AC.mustard,WT.stone],seed:149,from:WORKSHOP,to:INN},
 {a:W(39.0,7.5),b:[-35.45,8.8,37.2],sag:1.2,shapes:['swallow','tri','square'],size:.62,gap:1.05,paints:[AC.brick,WT.linen,AC.slate,WT.clay],seed:157,kind:'lights',tints:[AC.mustard,AC.teal,WT.clay],from:DUGOUT,to:INN},
 {a:W(45.8,7.1),b:[-36.95,8.2,50.0],sag:.9,shapes:['tri','small'],size:.54,gap:.85,paints:[WT.white,AC.teal,WT.linen,AC.brick],seed:163,from:DUGOUT,to:NUTMEG}],
 // Bakery Row lane (road x -16): the Café Maré / Palm House east walls (x -24.5) and the Bakery's west wall (x -9).
 'bakery-row':[
 {a:[-24.45,8.0,-27.5],b:[-9.05,7.6,-25.5],sag:.7,shapes:['tri','square'],size:.55,gap:.9,paints:[WT.cream,AC.brick,WT.mist,AC.navy],seed:173,kind:'lights',from:MARE,to:BAKERY},
 {a:[-24.45,6.8,-22.9],b:[-9.05,7.0,-21.2],sag:.5,shapes:['small','tri'],size:.5,gap:.74,paints:[AC.teal,WT.sand,AC.brick,WT.white],seed:181,from:MARE,to:BAKERY},
 {a:[-24.45,8.4,-12.0],b:[-9.05,8.2,-19.8],sag:1.05,shapes:['swallow','small'],size:.56,gap:1.0,paints:[WT.sand,AC.navy,WT.cream,AC.teal],seed:191,kind:'lights',from:PALMH,to:BAKERY}],
 // The Old Town corner (road z -37.5): the Park Café's south wall (z -48.5) to the Café Maré's north wall (z -31.5), north to south.
 'old-town-corner':[
 {a:[-31.8,6.2,-48.45],b:[-32.6,7.4,-31.55],sag:.8,shapes:['tri','long','tri'],size:.56,gap:.95,paints:[WT.cream,AC.mustard,WT.white,AC.navy],seed:197,kind:'lights',from:HALFV,to:MARE},
 {a:[-26.6,6.0,-48.45],b:[-27.4,8.0,-31.55],sag:.95,shapes:['square','swallow'],size:.58,gap:1.0,paints:[AC.teal,WT.stone,AC.mustard,WT.cream],seed:211,from:HALFV,to:MARE}],
 // Eleven Park school: the Arts Wing's south wall (z 55.5) to the Classrooms' north wall (z 71.5), across the school street (z 65).
 'eleven-park':[
 {a:[65.5,7.6,55.55],b:[64.5,8.4,71.45],sag:1.1,shapes:['tri','square','tri'],size:.6,gap:1.0,paints:[WT.clay,AC.teal,WT.sand,AC.olive],seed:223,from:ARTS,to:CLASS},
 {a:[71.8,8.2,55.55],b:[73.6,7.8,71.45],sag:.85,shapes:['small','swallow'],size:.54,gap:.85,paints:[AC.brick,WT.cream,AC.teal,WT.linen],seed:227,kind:'lights',tints:[AC.teal,AC.mustard],from:ARTS,to:CLASS},
 {a:[77.6,7.0,55.55],b:[76.8,8.8,71.45],sag:1.25,shapes:['long','tri'],size:.58,gap:1.0,paints:[AC.olive,WT.sand,AC.mustard,WT.clay],seed:233,from:ARTS,to:CLASS}],
};
export type StreetBuntingTools={put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh};
export type StreetBuntingStats={lines:number;flags:number;triangles:number;/** ?shore=1 */bulbs?:number};
/** The pools of light under a line of bulbs, on the road and on both pavements (the island's one pool draw): places along the line and radii, m. */
export const LIGHT_POOLS=[[.5,6.2],[.2,4],[.8,4]] as const;
/** Hang every street's lines (world.ts, comic look only). */
export function* dressStreetBunting__steps(t:StreetBuntingTools):Generator<unknown,StreetBuntingStats,unknown>{const s:StreetBuntingStats={lines:0,flags:0,triangles:0};if(paceDue())yield;
 for(const lines of Object.values(STREET_BUNTING))for(const l of lines){if(paceDue())yield;const k=buntingKit(l),m=t.put(k.geometry,'#ffffff',l.a[0],l.a[1],l.a[2]);m.userData.vertexTint=k.tint;if(k.cloth)m.userData.cloth=k.cloth;m.userData.skipRoofObstacle=true;m.userData.noLanding=buntingStrips(l);m.name='comic-street-bunting';
  if(k.bulbs){s.bulbs=(s.bulbs??0)+k.bulbs;for(const [u,r] of LIGHT_POOLS){const c=buntingPoint(l,u);glowSpot(l.a[0]+c[0],l.a[1]+c[1]-BULB.belly,l.a[2]+c[2],.03,r);}}
  s.lines++;s.flags+=k.flags;s.triangles+=k.triangles;}if(paceDue())yield;
 return s;}
/** title-smooth: the same build in one call (other callers, tests); the warm uses dressStreetBunting__steps. */
export function dressStreetBunting(...a:Parameters<typeof dressStreetBunting__steps>){return drainSteps(dressStreetBunting__steps(...a));}
