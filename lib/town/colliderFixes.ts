// Collision boxes that do not match what is drawn (GROUND-FIX, Dec 22 2026; owner: "unable to walk through the parking spots", "like there is a
// hidden object", "these signs should not be able to walk through"). The boxes come from world.ts and from the baked gameplay pack: this file
// corrects both, so a fix ships without a bake and the next bake simply finds nothing left to correct.
import {comicOn} from '../graphics/comicLook';
import {COLLIDER_ADDS} from './colliderFixes.data';
type Box={x:number;z:number;w:number;d:number;cornerRadius?:number;turn?:{hw:number;hl:number;x:number;z:number};noCam?:boolean;train?:boolean;pocket?:boolean};
/** The box as it was pushed, then null (nothing there that blocks a person: a wheel stop, a kerb stone, thin air) or the box of what is drawn. */
type Row=readonly [x:number,z:number,w:number,d:number,to:null|readonly [x:number,z:number,w:number,d:number]];
const FIXES:readonly Row[]=[
 // The konbini car park's three wheel stops (0.22 m high): stepped and ridden over. The raised edging stays drawn; it never had a box.
 [56.075,-63.55,1.75,.32,null],[59.125,-63.55,1.75,.32,null],[62.175,-63.55,1.75,.32,null],
];
const near=(a:number,b:number)=>Math.abs(a-b)<.006;
/** A row of COLLIDER_ADDS as a box: [x, z, size] round, [x, z, w, d] straight, [x, z, half length, half width, degrees] turned on the spot.
 *  `noCam`: the camera ignores it (a post or a board the player walks round must not move the view); not on anything wide enough to hide them. */
export function addedBox(r:readonly number[]):Box{
 const [x,z,a,b,deg]=r;let o:Box;
 if(b===undefined)o={x,z,w:a,d:a,cornerRadius:a/2};
 else if(deg===undefined)o={x,z,w:a,d:b};
 else{const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180),C=Math.abs(c),S=Math.abs(s);o={x,z,w:2*(a*C+b*S),d:2*(a*S+b*C),turn:{hl:a,hw:b,x:c,z:s}};}
 if(Math.max(o.w,o.d)<=2.6)o.noCam=true;return o;
}
/** The added boxes that belong on this island (comic look only: what they stand for is its dressing). A group counts only where its anchor, the
 *  station's house, stands: not without the railway, nor where a switch moved the station (the old stadium's North and West stops). */
export function addedColliders(list:readonly Box[]):Box[]{
 if(!comicOn())return [];const at=(a:readonly number[])=>list.some(o=>Math.abs(o.x-a[0])<.02&&Math.abs(o.z-a[1])<.02);
 return COLLIDER_ADDS.filter(g=>at(g.anchor)).flatMap(g=>[...g.rows.map(r=>({...addedBox(r),train:true})),...g.fills.map(r=>({...addedBox(r),train:true,pocket:true}))]);
}
/** Correct `list` in place (order kept), then add the boxes of things drawn without one. One pass at load; a second call changes nothing. */
export function fixColliders<T extends Box>(list:T[]):T[]{
 const adds=addedColliders(list);
 const at=new Map<number,number[]>(),cell=(x:number,z:number)=>Math.floor(x)*4096+Math.floor(z);
 adds.forEach((o,i)=>{for(const k of new Set([cell(o.x-.01,o.z-.01),cell(o.x+.01,o.z-.01),cell(o.x-.01,o.z+.01),cell(o.x+.01,o.z+.01)])){const l=at.get(k);if(l)l.push(i);else at.set(k,[i]);}});
 const there=new Set<number>();
 let n=0;for(let i=0;i<list.length;i++){const o=list[i];let to:Row|undefined;for(const f of FIXES)if(near(f[0],o.x)&&near(f[1],o.z)&&near(f[2],o.w)&&near(f[3],o.d)){to=f;break;}
  if(to){if(!to[4])continue;[o.x,o.z,o.w,o.d]=to[4];}
  const l=at.get(cell(o.x,o.z));if(l)for(const k of l){const a=adds[k];if(near(a.x,o.x)&&near(a.z,o.z)&&near(a.w,o.w)&&near(a.d,o.d))there.add(k);}
  list[n++]=o;}
 list.length=n;adds.forEach((o,i)=>{if(!there.has(i))list.push(o as T);});return list;
}
