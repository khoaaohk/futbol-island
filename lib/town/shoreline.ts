// Shared by the rendered foundation and walking boundary.
import type {S2Land} from './stadium2Gate';
// West Stadium (Nov 12 2026, docs/stadium/PLAN.md): the west coast is pushed about 230 m out for Stadium Park and the stadium
// (centre -205,-30); every anchor east of x -72 is unchanged. Nov 13 2026 (owner, the bigger pond): the south coast below Stadium
// Park's pond moved out ~20 m ([-150,130] → [-155,150], [-262,120] → [-262,126]) for a wider beach between the pond and the sea. Old west anchors: [-85,-160] … [-45,112],[-85,112],[-96,70],[-99,-40].
// Nov 23 2026 (owner, Island Line: "extend the beach for the entire south area"): the south and south-west coast from the Ferry Dock
// round to the west curve now runs ~16 m outside the train line (a wide beach outside the rails, never the line at the waterline).
// Old anchors: [227,219],[145,224],[65,220],[40,211],[33,177],[25,155],[12,133],[-5,120]. Points are trainTrack.ts's line offset seaward.
const anchors0=[[-190,-222],[-72,-228],[80,-243],[209,-218],[239,-150],[246,-30],[240,110],[242,190],[233,246],[176,239],[116,240],[54,240],[26,226],[17,197],[17,158],[6,134],[-16,121],[-45,112],[-155,150],[-262,126],[-322,50],[-330,-80],[-300,-190]];
/* lag_stadium2 (Dec 10 2026, stadium-land; _recovery-nov20/stadium/LAYOUT-CONTRACT.md): the west extension's headland replaces the four
 * west anchors (stadium2Land.ts S2_COAST_WEST; the coast x at z -50 goes -331.8 -> -421.4); everything that follows the coast (sand,
 * lawn, onIsland, the maps, the west terrace's natural ground) follows. Switch off: s2Land() is null and the table is today's. */
const S2=(globalThis as {__fiStadium2Land?:S2Land|null}).__fiStadium2Land||null/* stadium2Gate.ts s2Land(), read inline: no runtime import */,anchors=S2?S2.s2Coast(anchors0):anchors0;
export const ISLAND_SHORE: {x:number;z:number}[]=[];
for(let i=0;i<anchors.length;i++)for(let j=0;j<8;j++){
 const t=j/8,p0=anchors[(i+anchors.length-1)%anchors.length],p1=anchors[i],p2=anchors[(i+1)%anchors.length],p3=anchors[(i+2)%anchors.length];
 const at=(k:number)=>.5*(2*p1[k]+(-p0[k]+p2[k])*t+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*t*t+(-p0[k]+3*p1[k]-3*p2[k]+p3[k])*t*t*t);
 ISLAND_SHORE.push({x:at(0),z:at(1)});
}
export function onIsland(x:number,z:number){
 let inside=false;
 for(let i=0,j=ISLAND_SHORE.length-1;i<ISLAND_SHORE.length;j=i++){
  const a=ISLAND_SHORE[i],b=ISLAND_SHORE[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}

/** Shared coastline widths keep the 3D sand and both maps in agreement. */
/** WEST_BEACH_X: west of this the coast is the new West Beach (wider sand, palms; westPark.ts). */
export const WEST_BEACH_X=-110;
/** The pond beach (Nov 13 2026, owner: "extend the beach south of [the pond] to make room for it"): the West Beach's 9 m of sand
 *  widens by up to POND_BEACH_EXTRA m on the south coast below Stadium Park's pond (x -225 … -112), eased in and out so the grass
 *  line stays one smooth curve. */
export const POND_BEACH_EXTRA=5;
const easeBand=(a:number,b:number,v:number)=>{const k=Math.min(1,Math.max(0,(v-a)/(b-a)));return k*k*(3-2*k);};
export const shoreSandWidth=(p:{x:number;z:number})=>p.z< -195?Math.min(36,5+(-p.z-195)*.75):p.x<WEST_BEACH_X?9+(p.z>100?POND_BEACH_EXTRA*easeBand(-112,-140,p.x)*easeBand(-225,-195,p.x):0):p.z>95&&p.x>-30&&p.x<245?22/* Nov 23 2026: the south beach the Island Line runs along (sand from the water past the rails) */:5;
export const SHORE_SAND=ISLAND_SHORE.map((p,i)=>{const previous=ISLAND_SHORE[(i+ISLAND_SHORE.length-1)%ISLAND_SHORE.length],next=ISLAND_SHORE[(i+1)%ISLAND_SHORE.length],dx=next.x-previous.x,dz=next.z-previous.z,length=Math.hypot(dx,dz),width=shoreSandWidth(p);return {outer:p,inner:{x:p.x-dz/length*width,z:p.z+dx/length*width}};});
/* Nov 23 2026 (owner: "this part of the island is glitchy"): where the beach is wide and the coast bends tightly (the South
 * beach's SE corner at (236,242), the cove at (-16,121)) the inner edge, offset straight in from each point, ran backwards and
 * the sand ribbon folded over itself: three coplanar layers with different wet-band shading, flickering. Untangle: an inner point
 * on a reversed (or nearly) inner segment moves to its neighbours' midpoint until every inner segment runs the same way as its
 * coast segment. Straight and gently curved coast keeps its exact widths. */
{const n=SHORE_SAND.length,ok=(i:number)=>{const k=(i+1)%n,a=SHORE_SAND[i],b=SHORE_SAND[k],ax=b.outer.x-a.outer.x,az=b.outer.z-a.outer.z,bx=b.inner.x-a.inner.x,bz=b.inner.z-a.inner.z;return ax*bx+az*bz>.3*(ax*ax+az*az);};
 for(let pass=0;pass<200;pass++){let bad=false;for(let i=0;i<n;i++){if(ok(i))continue;bad=true;
   for(const j of [i,(i+1)%n]){const p=SHORE_SAND[(j+n-1)%n].inner,q=SHORE_SAND[(j+1)%n].inner,c=SHORE_SAND[j].inner;c.x=(c.x+p.x+q.x)/3;c.z=(c.z+p.z+q.z)/3;}}
  if(!bad)break;}}
export const NORTH_BEACH_UMBRELLAS=[{x:-48,z:-218},{x:-15,z:-224},{x:22,z:-229},{x:62,z:-229},{x:105,z:-227},{x:145,z:-220},{x:181,z:-218}];// Nov 23 2026: the last one 7 m seaward, off the Island Line (was 178,-211)
// Dec 31 2026 (owner: "remove the path strip on the beach"): the east path ends under the crossing's deck, on the line itself (z -207); beyond the rails
// it is plain sand (it ran on to z -219 and just stopped). One record for the paving, the walk surface, both maps and everything that keeps off paths.
export const NORTH_BEACH_PATHS=[{x:-45,z:-185,w:3,d:52},{x:80,z:-183,w:3,d:48}];

/** Distance to the coast lets offshore landing searches skip empty ocean. */
export function distanceToShore(x:number,z:number){
 let squared=Infinity;
 for(let i=0;i<ISLAND_SHORE.length;i++){
  const a=ISLAND_SHORE[i],b=ISLAND_SHORE[(i+1)%ISLAND_SHORE.length],dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
  squared=Math.min(squared,(x-a.x-t*dx)**2+(z-a.z-t*dz)**2);
 }
 return Math.sqrt(squared);
}

/** The Palm Coast promenade (world.ts path()): the footpath between the south lawn and the beach. */
export const PALM_COAST_PROMENADE={x:2.75,z:90,w:104.5,d:4} as const;
/** Southern lawn meets the coastal sand and pier; northern beach keeps its setback. */
export const INTERIOR_GRASS_COLOR='#608870';// Nov 21 2026: was '#6e9678', the same green as every pitch; lawn a step darker and cooler, pitches '#7ba476' (lib/town/venues.ts)
/** West of x -100 the lawn keeps a fixed 8 m of dry sand behind the beach ribbon (West Beach, 17 m of sand in all) instead of the
 *  centre-scaled setback, which would leave 40+ m of bare sand on the far west coast; blended over 40 m so the edge stays smooth. */
export const INTERIOR_GRASS=SHORE_SAND.map(({outer,inner})=>{
 const south=Math.max(0,Math.min(1,(inner.z-110)/35)),scale=.9+.1*south;
 const scaled={x:85+(inner.x-85)*scale,z:-10+(inner.z+10)*scale},west=Math.max(0,Math.min(1,(-inner.x-100)/40));
 if(!west)return scaled;
 const dx=inner.x-outer.x,dz=inner.z-outer.z,length=Math.hypot(dx,dz)||1,set={x:inner.x+dx/length*8,z:inner.z+dz/length*8};
 return {x:scaled.x+(set.x-scaled.x)*west,z:scaled.z+(set.z-scaled.z)*west};
}).map(p=>{const r=PALM_COAST_PROMENADE;/* sand in the grass (owner, Nov 26 2026): over the cove (-16,121) the scaled inner edge dipped up to 9 m inland of
 the Palm Coast promenade, so beach sand filled the south of the lawn block behind it (torn edge with ?surf=1). The lawn reaches the promenade's
 centre line along its whole length; the sand begins on its beach side (tests/path-on-road.cjs). */
 return Math.abs(p.x-r.x)<=r.w/2&&p.z<r.z&&p.z>r.z-12?{x:p.x,z:r.z}:p;});
