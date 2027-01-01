// The raised town (?shore=1): what the game asks of it. Heights: plateau.data.ts (scripts/bake-shore-all.cjs), a 2 m grid ADDED to the island's own
// ground. LEVEL m over the whole town, slopes on the town side of the rails, half-height terraces where there is little room, three green hills.
// The beach, the rails, the stations, the sea wall, the pond and everything on the sea's side are exactly 0.
import {CM,GRID,WALLS as RAW} from './plateau.data';
import {ADD,GREEN,NORTH,WAY} from './north.data';
import {cove} from '../shoreHills/gate';
import {islesLift} from './isles';
export {islesLift,cayHill,CAY_HILL,isleRock,roadLift,bank as roadBank,DUNES,SPURS} from './isles';
export {sandStrips,onGreen,FROM as ISLE_FROM,TO as ISLE_TO} from './isleBanks';
export {raiseTown,raiseGround,raiseRecords,raiseRuns,raiseCove,raiseFar} from './raise';
export {buildWalls} from './lowWalls'/* not walls.ts: next.config.mjs swaps every request that ends in /walls for walls.web in the browser */;
export {stadiumTrails,onSteps} from './ways';
/** Lays a flat pool of light on the raised slope: turns q from level to the plateau's lie across `size` metres. Null where it is even. */
export function lean<Q extends {set:(x:number,y:number,z:number,w:number)=>Q;normalize:()=>Q}>(q:Q,x:number,z:number,size:number):Q|null{const e=size/3,a=(townLift(x-e,z)-townLift(x+e,z))/(2*e),b=(townLift(x,z-e)-townLift(x,z+e))/(2*e);if(Math.abs(a)+Math.abs(b)<.004)return null;return q.set(b,0,-a,Math.hypot(a,1,b)+1).normalize();}
export {terraceTop,terraceDip} from './terraceTop';
export {lampWays,wayMatrix,dressWays,spareWays,addLampWays,addNightGlows,SPARE as SPARE_WAYS} from './lampWays';
export {plantNorth,wayLine,LANE,WAY_HALF} from './northGreen';
export {hillLawn} from './northLawn';
export {roadVerge} from './verge';
export {softPath,greenPath,edges,within} from './pathEnds';
export {pathSkin} from './pathSkin';
export {stringLights,FAR_GLSL} from './stringLights';
export {lawnRim,lendWind} from './lawnRim';
export const LEVEL=3.5;
export type Wall={id:string;axis:'x'|'z';at:number;from:number;to:number;/** the high side lies towards + or - */up:1|-1;low:readonly number[]};
export const WALLS=RAW as unknown as readonly Wall[];
const {x0:X0,z0:Z0,step:S,nx:NX,nz:NZ}=GRID;
export const BOX={minX:X0+S,maxX:X0+(NX-2)*S,minZ:Z0+S,maxZ:Z0+(NZ-2)*S};
let grid:Float32Array|null=null,hills:Float32Array|null=null;
function read(text:string,nx:number,nz:number){const h=new Float32Array(nx*nz);let i=0,v=0;for(const w of text.split(' ')){const [a,b]=w.split('*'),d=parseInt(a,36);for(let n=b?parseInt(b,36):1;n>0;n--){v=i%nx?v+d:d;h[i++]=v/100;}}return h;}
/** What the green hills on the north shore add (scripts/bake-north-hills.cjs), on the town's own 2 m corners; 0 outside their box. */
function north(x:number,z:number){const {x0,z0,step,nx,nz}=NORTH,fx=(x-x0)/step,fz=(z-z0)/step;if(fx<0||fz<0||fx>=nx-1||fz>=nz-1)return 0;const g=hills??=read(ADD,nx,nz),i=Math.floor(fx),j=Math.floor(fz),o=j*nx+i,tx=fx-i,tz=fz-j;return (g[o]+(g[o+1]-g[o])*tx)*(1-tz)+(g[o+nx]+(g[o+nx+1]-g[o+nx])*tx)*tz;}
/** Metres the town's ground lies over the old one at (x, z), the cove not counted. On a wall's line: the upper side. */
export const plateau=(x:number,z:number)=>town(x,z)+north(x,z);
/** The same without the north hills (their own bake builds on it). */
export function town(x:number,z:number){
 if(x<=BOX.minX||x>=BOX.maxX||z<=BOX.minZ||z>=BOX.maxZ)return 0;const g=grid??=read(CM,NX,NZ),fx=(x-X0)/S,fz=(z-Z0)/S,i=Math.floor(fx),j=Math.floor(fz),o=j*NX+i,tx=fx-i,tz=fz-j;let a=g[o],b=g[o+1],c=g[o+NX],d=g[o+NX+1];
 for(const w of WALLS){if(w.axis==='z'){if(x<w.from||x>=w.to)continue;const k=i-(w.from-X0)/S,q=(w.at-Z0)/S;if(w.up<0&&j===q){a=w.low[k]/100;b=w.low[k+1]/100;}else if(w.up>0&&j===q-1){c=w.low[k]/100;d=w.low[k+1]/100;}}
  else{if(z<w.from||z>=w.to)continue;const k=j-(w.from-Z0)/S,q=(w.at-X0)/S;if(w.up<0&&i===q){a=w.low[k]/100;c=w.low[k+1]/100;}else if(w.up>0&&i===q-1){b=w.low[k]/100;d=w.low[k+1]/100;}}}
 return (a+(b-a)*tx)*(1-tz)+(c+(d-c)*tx)*tz;}
/** What the town adds to the regions' sum: where the cove already raised the ground the higher of the two counts, never both. */
export function townLift(x:number,z:number){const p=plateau(x,z),h=p+islesLift(x,z,p);if(!h)return 0;const c=cove()?.coveGround(x,z)??0;return c>0?Math.max(0,h-c):h;}
/** For the height function (elevation.ts setLate). */
export const REGION={id:'town',ground:townLift};
/** The lawn's edge on the north shore, in place, before anybody reads it (coveHook.ts): it wanders down the hills to the sand instead of running straight. */
export function greenNorth(ring:{x:number;z:number}[]){const a=GREEN[0]/10,b=GREEN[GREEN.length-2]/10,own=ring.map((p,i)=>p.z<-150&&p.x>a&&p.x<b?i:-1).filter(i=>i>=0);if(!own.length||own[own.length-1]-own[0]>40)return;const put:{x:number;z:number}[]=[];for(let i=0;i<GREEN.length;i+=2)put.push({x:GREEN[i]/10,z:GREEN[i+1]/10});const s=[0],n=ring.length,i0=own[0]-1,i1=own[0]+own.length;ring.forEach((p,i)=>{const q=ring[(i+1)%n];s.push(s[i]+Math.hypot(q.x-p.x,q.z-p.z));});if(i0<0||i1>n)return;const line=[ring[i0],...put,ring[i1%n]],l=[0];for(let i=1;i<line.length;i++)l.push(l[i-1]+Math.hypot(line[i].x-line[i-1].x,line[i].z-line[i-1].z));
 /* metres along the outline as it was, for the lawn's soft rim (surfaceEdges.ts lawnFringe) */const run=[...s.slice(0,i0+1),...l.slice(1,-1).map(d=>s[i0]+(s[i1]-s[i0])*d/l[l.length-1]),...s.slice(i1)];ring.splice(own[0],own.length,...put);Object.assign(ring,{run});}
/** Where the lawn's own trees and beds keep away (world.ts lawnLife): the footpath over the hills, and the tops that have a palm of their own. */
export const northKeep=()=>{const o:{x:number;z:number}[]=[{x:14,z:-183},{x:11,z:-185},{x:9,z:-181},{x:17,z:-180},{x:6,z:-183},{x:13,z:-188},{x:53,z:-181},{x:107,z:-185},{x:-70,z:-180},{x:-121,z:-167},{x:-18.5,z:-177}];for(let i=0;i<WAY.length;i+=4)o.push({x:WAY[i]/10,z:WAY[i+1]/10});/* the run-up and landing of the ride ramp beside the north street (rideRamps.ts) */for(let x=46;x<104;x+=2.8)o.push({x,z:-168.6});return o;};
/** On the north hills' steep ground the lawn's rim is cut closer (raise.ts raiseGround). */
export const fineLawn=(x:number,z:number)=>x>NORTH.x0&&x<NORTH.x0+NORTH.nx*2&&(z<-165||x<-57&&z<-137)?x>28&&x<50&&z<-183?3:6:12;
/** How much lower the sand under the lawn lies on a slope, by the metres to the lawn's edge (raise.ts raiseGround). On the north hills only at first: by the
 *  stadium's foot a strip of it lay over the lawn (owner, Dec 31 2026). */
export const underLawn=(edge:(x:number,z:number)=>number)=>(x:number,z:number)=>.16*Math.max(0,Math.min(1,(edge(x,z)-1)/1.2));
/** Metres to the nearest wall, on its line's length. */
export function wallNear(x:number,z:number,r:number){for(const w of WALLS){const u=w.axis==='x'?x-w.at:z-w.at,v=w.axis==='x'?z:x;if(Math.abs(u)<r&&v>w.from-r&&v<w.to+r)return w;}return null;}
