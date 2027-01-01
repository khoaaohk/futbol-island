/** The rocks beside the house on stilts, for a diver (lib/town/stilt/rocks.ts; what stands over the water line the ceiling hides): the same places, wider at the foot, solid. */
import {ROCKS} from '../town/stilt/plan';
import {rgb,type Shape} from './shapes';
const WET=.43,STONE=rgb('#a07c58'),WEED=rgb('#6f8f55');
/** Draws them and gives back their solid cores as poles [u, y, v, u, y, v, r]. */
export function rocksBelow(o:Shape,X:number,Z:number,floor:(x:number,z:number)=>number){return ROCKS.map((r,i)=>{const g=floor(X+r.u,Z+r.v),top=r.top+WET,h=(top-g)/2;o.blob([X+r.u,g+h-.2,Z+r.v],[r.r*1.12,h+.2,r.r],{c:i%2?STONE:WEED,tip:[0,.2],ao:[.7,1],pat:.25,ps:1.2},{seg:12,rings:9,rough:.12,seed:i+3});return [r.u,g-.2,r.v,r.u,.3,r.v,r.r*.9] as [number,number,number,number,number,number,number];});}
