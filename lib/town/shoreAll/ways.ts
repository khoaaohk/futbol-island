// The ways up to the raised stadium (?shore=1): their places and heights, for the ground's bake (scripts/shore-all/stadium.cjs) and for what is drawn on
// them (stadium.ts). Pure numbers. Heights are world metres; `share` = part of the whole rise.
/** The green bank on the promenade, over the retaining wall: x of its foot, its low wall, its top; between z0 and z1; `runs`: the low wall from..to. */
export const BANK={foot:-386,wall:-382,top:-376,z0:-152,z1:36,runs:[[-140,-82],[-24,18]] as readonly (readonly [number,number])[]} as const;
/** Flights laid over the slope: `lo` / `hi` the place of the lowest and the highest step along the way. */
export const STEPS={
 /** Down from the ring walk at the West Gate, straight on into the flight to the station. */
 west:{lo:-384,hi:-376,z0:-74,z1:-33},
 /** From the forecourt down to the balcony over the pond. */
 pond:{x:-182,half:2.25,hi:44,lo:54}} as const;
/** On the wide west steps, or within r of them (no tree, no hedge). */
export const onSteps=(x:number,z:number,r:number)=>x>STEPS.west.lo-r&&x<STEPS.west.hi+.5+r&&z>STEPS.west.z0-.5-r&&z<STEPS.west.z1+.5+r;
type P2=readonly [number,number];type C4=readonly [P2,P2,P2,P2];
/** The ride way (at most 8 %): from the rail crossing south of West Beach station round the corner up to the ring walk. One cubic, like the park's trails. */
export const RIDE_CURVE:C4=[[-396.4,-1],[-388.6,50],[-370,121],[-335,54.2]];
/** Gate A's trail to Kick-about Sands: today's runs straight into the terrace's wall (nobody gets through); here it goes round the wall's east end. Its
 *  last stretch on to the crossing is today's. */
export const NORTH_LEGS:readonly C4[]=[[[-211.2,-148.9],[-194,-165.5],[-128,-151],[-130.5,-167]],[[-130.5,-167],[-132,-176.6],[-163,-182],[-152,-200]]];
type Way=readonly (readonly [number,number,number,number])[];
/** x, z, height, metres along: up from `from` m after the start to `flat` m before the end. */
function climb(legs:readonly C4[],from:number,flat:number,down=false):Way{const o:[number,number,number,number][]=[];let s=0;
 for(const C of legs)for(let i=o.length?1:0;i<=200;i++){const t=i/200,u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t,x=a*C[0][0]+b*C[1][0]+c*C[2][0]+d*C[3][0],z=a*C[0][1]+b*C[1][1]+c*C[2][1]+d*C[3][1],p=o[o.length-1];if(p)s+=Math.hypot(x-p[0],z-p[1]);o.push([x,z,0,s]);}
 for(const p of o){const t=Math.max(0,Math.min(1,((down?s-p[3]:p[3])-from)/(s-from-flat))),e=.06;p[2]=7.7*(t<e?t*t/(2*e*(1-e)):t<1-e?(t-e/2)/(1-e):1-(1-t)*(1-t)/(2*e*(1-e)));}return o;}
export const rideWay=()=>climb([RIDE_CURVE],20,8),northWay=()=>climb(NORTH_LEGS,8,7,true);
/** The park's trails with the stadium raised (westParkLayout.ts PARK_TRAILS, changed in place). */
export function stadiumTrails(t:{id:string;curve:C4;from:string;to:string;legs?:readonly C4[]}[]){const n=t.find(q=>q.id==='north');if(n)n.legs=NORTH_LEGS;if(!t.some(q=>q.id==='stadium-ride'))t.push({id:'stadium-ride',curve:RIDE_CURVE,from:'crossing',to:'ring'});}
