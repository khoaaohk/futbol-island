import type {MapLayout} from './mapLayout';
/** The sand castle beaches on the island maps (owner, Dec 22 2026: "a small castle indicator on the map ... don't add a legend"): a small
 * drawn castle, no key entry, no name, no tap. PURE. The places are lib/sand/sandSpots.ts's, copied so the map does not load the sand game
 * (tests/map-layout.cjs compares them). */
export const CASTLE_BEACHES:readonly {id:string;x:number;z:number}[]=[
 {id:'north-west',x:-132.88,z:-217.47},{id:'north-east',x:77.88,z:-236.65},{id:'palm-coast',x:-10.21,z:116.95},{id:'south-east',x:138,z:233.07},
 {id:'coral-cay',x:579.92,z:-258.68},{id:'summit',x:523.93,z:223.22},{id:'pond-beach',x:-170.13,z:146.21},{id:'sandbar',x:610.55,z:-29}];
export type CastleMark={id:string;x:number;z:number;r:number};
/** Half the mark's width in map units: a little smaller than the lettered marks. */
export const castleR=(layout:Pick<MapLayout,'pins'>|null)=>layout?(layout.pins[0]?.r??9.5)*.85:5;
/** Where the marks stand: at the beach, or the nearest free place beside it when a name or another mark is there. */
export function castleMarks(layout:Pick<MapLayout,'pins'|'labels'>|null):CastleMark[]{const r=castleR(layout);if(!layout)return CASTLE_BEACHES.map(b=>({...b,r}));
 const free=(x:number,z:number)=>!layout.pins.some(p=>!p.hidden&&Math.hypot(p.x-x,p.z-z)<r+p.r+1)&&!layout.labels.some(l=>!l.hidden&&Math.abs(l.x-x)<l.w/2+r+1&&Math.abs(l.z-z)<l.h/2+r+1);
 return CASTLE_BEACHES.map(b=>{for(let d=0;d<=44;d+=2)for(let i=0;i<(d?16:1);i++){const a=i*Math.PI/8,x=b.x+Math.cos(a)*d,z=b.z+Math.sin(a)*d;if(free(x,z))return {id:b.id,x,z,r};}return {...b,r};});}
