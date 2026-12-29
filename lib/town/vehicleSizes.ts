/** The street vehicles' sizes in metres (Dec 28 2026): ONE table for the drawn bodies (lib/graphics/vehicleShapes.ts), the colliders, following
 *  distances, wheel spin and steering (streetTraffic.ts), the pickups' ground checks (truckCollisions.ts), ramp pose (truckRampPose.ts), landing
 *  outline (truckLandingGlow.ts) and cover (movingCover.ts). Until then each of them had its own numbers.
 *  Proportions: from real cars (wheelbase about 0.6 of the length, a tyre 0.42-0.45 of the height), shortened a little to stand beside a 1.62 m bean.
 *  The widths of the boxes are the ones the lanes were tuned for (Nov 18 2026): 1.9 m, a pickup 2.1 m. 4.7 m is as long as a pickup can be: at 4.8 its
 *  rear corner comes nearer than .1 m to the kerb in the bend from the stadium road into town (tests/stadium2-road-traffic.cjs). */
export type VehicleStyle='sedan'|'hatch'|'van'|'wagon'|'jeep'|'taxi'|'pickup';
type Size={/** the box round it, centred on the group */w:number;l:number;/** half the wheelbase */axle:number;/** the tyre's radius */r:number};
export const VEHICLE_SIZE:Readonly<Record<VehicleStyle,Size>>={
 hatch:{w:1.9,l:3.7,axle:1.18,r:.3},sedan:{w:1.9,l:4.24,axle:1.3,r:.32},taxi:{w:1.9,l:4.24,axle:1.29,r:.32},wagon:{w:1.9,l:4.28,axle:1.32,r:.32},
 van:{w:1.9,l:4.32,axle:1.36,r:.34},jeep:{w:1.9,l:3.9,axle:1.18,r:.39},pickup:{w:2.1,l:4.7,axle:1.45,r:.39}};
/** The pickup's bed. `point`: where the rider's bed point is (its height is the one the bean's seat contract is written for); `ball`: the middle and radius
 *  of the big football in its ring, `front` / `back`: where the bed starts behind the cab and ends at the tailgate. */
export const PICKUP_BED={front:-.25,back:-2.16,point:{y:.98,z:-1.59},ball:{y:1.4,z:-.81,r:.52}} as const;
/** Half width, half depth, top and middle (z) of what stands up from it: the cab (roof lights included) and the ball. */
export const PICKUP_CAB={hw:.88,hd:.68,y1:1.95,at:.47} as const;
/** Circles along the pickup that stand for it in the ground checks: together they cover its length and width. */
export const TRUCK_PROBES:readonly number[]=[-1.3,-.43,.43,1.3],TRUCK_PROBE_R=1.05;
