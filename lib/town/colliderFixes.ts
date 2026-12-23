// Collision boxes that do not match what is drawn (GROUND-FIX, Dec 22 2026; owner: "unable to walk through the parking spots", "like there is a
// hidden object"). The boxes come from world.ts and from the baked gameplay pack: one table corrects both, so a fix ships without a bake and the
// next bake simply finds nothing left to correct. Rows: the box as it was pushed, then null (nothing there that blocks a person: a wheel stop, a
// kerb stone, thin air) or the box of what is drawn.
type Box={x:number;z:number;w:number;d:number};
type Row=readonly [x:number,z:number,w:number,d:number,to:null|readonly [x:number,z:number,w:number,d:number]];
const FIXES:readonly Row[]=[
 // The konbini car park's three wheel stops (0.22 m high): stepped and ridden over. The raised edging stays drawn; it never had a box.
 [56.075,-63.55,1.75,.32,null],[59.125,-63.55,1.75,.32,null],[62.175,-63.55,1.75,.32,null],
];
const near=(a:number,b:number)=>Math.abs(a-b)<.006;
/** Correct `list` in place (order kept). One pass at load. */
export function fixColliders<T extends Box>(list:T[]):T[]{
 let n=0;for(let i=0;i<list.length;i++){const o=list[i];let to:Row|undefined;for(const f of FIXES)if(near(f[0],o.x)&&near(f[1],o.z)&&near(f[2],o.w)&&near(f[3],o.d)){to=f;break;}
  if(to){if(!to[4])continue;[o.x,o.z,o.w,o.d]=to[4];}list[n++]=o;}
 list.length=n;return list;
}
