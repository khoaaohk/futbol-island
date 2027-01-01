/** The Community Garden's new look (GARDEN, Dec 30 2026): `?garden=1`, off without it. This file is all the island build knows of it; the garden itself (mount.ts) is fetched when the island stands. */
import {newIsland} from '../../newIsland';
let on:boolean|null=null;
export const gardenOn=()=>on??=(()=>{try{return typeof window!=='undefined'&&newIsland(window.location.search,'garden');}catch{return false;}})();
/** The old beds, paving and fruit trees keep a cell of their own in the merge (world.ts), so one step takes them out. A number for whoever reads cells as numbers. */
export const GARDEN_CELL='4.1:-1';
/** The name boards hang higher (Dec 31 2026): the lens goes about 3.1 m over the ground, so the board over the gate (from 1.85 m) and the two over the greenhouse's south door (from 2.75 m)
 *  filled half the picture for a second when one walked through. They are baked into the island's pieces: their corners are raised as a piece arrives, once per list, the posts' tops with them
 *  (yard.ts sets its arch by the same number). x0, x1, z0, z1, from, to (over the ground there), up. */
export const GATE_UP=1.9;
export const BOARDS:readonly (readonly number[])[]=[[200.2,213.8,5.2,5.7,1.2,3.2,GATE_UP],[195.7,208.3,28.15,28.32,2.72,4.42,1]];
type List={count:number;isFloat16BufferAttribute?:boolean;getX(i:number):number;getY(i:number):number;getZ(i:number):number;setY(i:number,y:number):unknown};
const raised=new WeakSet<object>();
export function raiseBoards(p:List|undefined,b:readonly number[]|undefined,own:object,half:{fromHalfFloat(v:number):number;toHalfFloat(v:number):number},ground:(x:number,z:number)=>number){let n=0;if(!p||!b||raised.has(own))return n;
 for(const [x0,x1,z0,z1,lo,hi,up] of BOARDS){if(b[3]<x0||b[0]>x1||b[5]<z0||b[2]>z1)continue;const h=!!p.isFloat16BufferAttribute,rd=(v:number)=>h?half.fromHalfFloat(v):v;
  for(let i=0;i<p.count;i++){const x=rd(p.getX(i));if(x<x0||x>x1)continue;const z=rd(p.getZ(i));if(z<z0||z>z1)continue;const y=rd(p.getY(i)),g=ground(x,z);/* the land falls half a metre along the house */if(y-g<lo||y-g>hi)continue;p.setY(i,h?half.toHalfFloat(y+up):y+up);n++;}}
 if(n)raised.add(own);return n;}
/** New things one can bump into: x, z, width, depth (plan.ts THINGS stand in them; the twelve beds keep their boxes). */
export const GARDEN_SOLIDS:readonly (readonly [number,number,number,number])[]=[
 [232.4,-28.6,2.4,2.8],[232.5,-23.4,1.5,3.4],[231.5,-30.35,.7,.7],// shed, compost, water butt: on the grass east of the paths
 [217,-22.5,.7,.7],// bird bath
 [233,-20.6,.6,.6],// bee hive
 [189.4,-.35,.14,.14],[192.6,-.35,.14,.14],[189.4,2.15,.14,.14],[192.6,2.15,.14,.14],// pergola over the west bench
 [186.7,-28,.12,5],[186.7,-6,.12,4.6],[192,-34.4,5,.12],[212,-34.4,5,.12],[222,-34.4,5,.12]];// low fences beside beds, never across a way
/** The greenhouse's own things (glass.ts), in place of its eight benches: x, z, width, depth. The door way (x 200.2..203.8) and the cross way (z 16.8..20.9) stay free. */
/** What stands by a pane is solid up to it: a gap narrower than the walker is a trap (tests/obstacle-pockets.cjs). */
const snug=(l:readonly (readonly [number,number,number,number])[]):[number,number,number,number][]=>l.map(([x,z,w,d])=>{let a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;if(a<188.8)a=188;if(b>215.2)b=216;if(c<10.8)c=10;if(e>27.2)e=28;return [(a+b)/2,(c+e)/2,b-a,e-c];});
export const GLASS_SOLIDS:readonly (readonly [number,number,number,number])[]=snug([
 [194.3,23.1,4.2,2.4],[194.3,23.1,2.4,4.2],// lily pond
 [189.6,13.6,2.6,6.2],[189.5,24.5,2.4,6.6],[195.5,11.5,6,2.4],[195.2,27.3,5.4,.9],// jungle corners and borders
 [194.6,13.15,2,.95],// bench by the water
 [208.7,10.95,5,1.2],[208.6,14.9,3.4,3],[212.9,14.2,1.1,3.6],[215.2,14,.9,5.6],// potting bench, rondo bed, seed trays, shelves of cacti
 [209.6,23.7,2.8,1.6],[209.6,23.7,1.6,2.8],[214.4,25.3,2.6,4.6],[208.5,27.3,6,.9],// fig in its round seat, climbers' corner, herbs
 [199.05,11,1.1,.8],[205.1,26.9,.8,.8],// tubs by the doors
 [198.7,14.2,1.9,2.8],[198.7,24.6,1.9,4.6],[189.3,18.9,1.8,2.2],[214.8,18.9,1.6,2],[205.05,15.2,1.5,1.7],[205.1,23.3,1.6,2.6]]);// islands beside the door way, the cross way's two ends
