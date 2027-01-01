// Collision boxes that do not match what is drawn (GROUND-FIX, Dec 22 2026; owner: "unable to walk through the parking spots", "like there is a
// hidden object", "these signs should not be able to walk through"). The boxes come from world.ts and from the baked gameplay pack: this file
// corrects both, so a fix ships without a bake and the next bake simply finds nothing left to correct.
import {lateLift} from './elevation';
import {comicOn} from '../graphics/comicLook';
import {COLLIDER_FIXES_SYNC} from './pocketBridgesSync';
import type {ColliderFixes} from './colliderFixes.data';
type Box={x:number;z:number;w:number;d:number;cornerRadius?:number;turn?:{hw:number;hl:number;x:number;z:number};noCam?:boolean;/** what is drawn on it ends here (world height): read by the camera's arm only */height?:number;train?:boolean;pocket?:boolean;/** a tree's box after the trunk rule */trunk?:boolean};
/** Boxes with nothing there that blocks a person (a wheel stop, a kerb stone, thin air), as they were pushed. Both looks. */
const GONE:readonly (readonly [x:number,z:number,w:number,d:number])[]=[
 // The konbini car park's three wheel stops (0.22 m high): stepped and ridden over. The raised edging stays drawn; it never had a box.
 [56.075,-63.55,1.75,.32],[59.125,-63.55,1.75,.32],[62.175,-63.55,1.75,.32],
];
const near=(a:number,b:number)=>Math.abs(a-b)<.006,same=(a:Box,x:number,z:number,w:number,d:number)=>near(a.x,x)&&near(a.z,z)&&near(a.w,w)&&near(a.d,d);
/** The generated rows: here at once in Node (bake, tests); in the browser a small chunk of its own that starts with the game code, like the
 *  pocket fills (pocketBridges.ts), so nothing of it is in the first download. */
let data:ColliderFixes|null=COLLIDER_FIXES_SYNC,pending:Promise<void>|null=null;
export function startColliderFixes():void{if(!data&&!pending)pending=import('./colliderFixes.data').then(m=>{data=m.COLLIDER_FIXES;},()=>{/* no rows: the boxes stay as built */});}
/** A row of the tables as a box: [x, z, size] round, [x, z, w, d] straight, [x, z, half length, half width, degrees] turned on the spot; in cm.
 *  `noCam`: the camera ignores it (a post or a board the player walks round must not move the view); not on anything wide enough to hide them. */
export function rowBox(r:readonly number[]):Box{
 const [x,z,a,b]=[r[0]/100,r[1]/100,r[2]/100,r[3]/100],deg=r[4];let o:Box;
 if(r.length<4)o={x,z,w:a,d:a,cornerRadius:a/2};
 else if(deg===undefined)o={x,z,w:a,d:b};
 else{const c=Math.cos(deg*Math.PI/180),s=Math.sin(deg*Math.PI/180),C=Math.abs(c),S=Math.abs(s);o={x,z,w:2*(a*C+b*S),d:2*(a*S+b*C),turn:{hl:a,hw:b,x:c,z:s}};}
 if(Math.max(o.w,o.d)<=2.6)o.noCam=true;return o;
}
/** The added boxes that belong on this island (comic look only: what they stand for is its dressing). A group counts only where its anchor, the
 *  station's house or a wall of the stadium, stands: not without the railway, nor where a switch moved the station (the old stadium's stops). */
export function addedColliders(list:readonly Box[]):Box[]{
 if(!comicOn()||!data)return [];const at=(a:readonly number[])=>list.some(o=>Math.abs(o.x-a[0]/100)<.02&&Math.abs(o.z-a[1]/100)<.02);
 const own=(r:readonly number[],train?:boolean):Box=>train?{...rowBox(r),train}:rowBox(r);
 return data.adds.filter(g=>!g.anchor||at(g.anchor)).flatMap(g=>[...g.rows.map(r=>own(r,g.train)),...g.fills.map(r=>({...own(r,g.train),pocket:true}))]);
}
/** Take the GONE boxes out of `list` in place (order kept). */
export function fixColliders<T extends Box>(list:T[]):T[]{
 let n=0;for(const o of list)if(!GONE.some(f=>same(o,...f)))list[n++]=o;list.length=n;return list;
}
/** A tree's box is its trunk. world.ts pushes the trunk's radius + .3 m (TRUNK_CLEARANCE), 0.2 to 0.3 m of air all round (605 trees, measured from
 *  the drawn island): .1 is left of it here, the player's own .32 m comes on top. `feet`: where a trunk leans, its middle between shin and waist. */
export const TRUNK_AIR=.1,TRUNK_BUILT=.3;
const TREES=new Set(['tree','palm','fruit-tree','small-tree']),key=(x:number,z:number)=>Math.round(x*100)*2e5+Math.round(z*100);
function trunks(list:readonly Box[],assets:readonly {kind?:string;x:number;z:number}[],feet:readonly (readonly number[])[]){
 const at=new Map<number,readonly number[]|null>();for(const a of assets)if(TREES.has(a.kind??''))at.set(key(a.x,a.z),null);for(const f of feet){const k=f[0]*2e5+f[1];if(at.has(k))at.set(k,f);}
 for(const o of list){if(o.trunk||o.cornerRadius===undefined||o.w<.8||o.w>1.5||Math.abs(o.cornerRadius-o.w/2)>1e-6)continue;const f=at.get(key(o.x,o.z));if(f===undefined)continue;
  o.w=o.d=o.w-2*(TRUNK_BUILT-TRUNK_AIR);o.cornerRadius=o.w/2;o.trunk=true;if(f){o.x+=f[2]/100;o.z+=f[3]/100;}}
}
/** The stadium district's terrace wall round its bends (westTerrain.ts: rounded boxes of 1.7 m, each a turned piece now, none over 2.6 m long: so
 *  all had become `noCam` and the camera looked through 150 pieces of one long wall; at (-362,-174) only the player's hat showed). Its hedge
 *  ends 1.05 m over the terrace (WALL.copingH + hedgeH, 4.2 m): tests/camera-walls.cjs holds that number to what is drawn. */
export const WEST_WALL_TOP=5.25;
const terraceWall=(b:readonly number[])=>b[2]===170&&b[3]===170&&b[0]< -13000;
/** Boxes far bigger than what is drawn in them (a market stall: 7 x 6 m round four posts and a counter): the old box goes, the boxes of what is
 *  drawn come. The rows of one island variant find nothing in the other. A third entry: big closed boulders, which the camera must not enter. */
function swap(list:Box[],swaps:ColliderFixes['swaps']){
 const at=new Map<number,ColliderFixes['swaps'][number][]>(),come:Box[]=[];for(const s of swaps){const k=s[0][0]*2e5+s[0][1],l=at.get(k);if(l)l.push(s);else at.set(k,[s]);}
 let n=0;for(const o of list){const s=o.pocket||o.trunk||o.noCam?undefined:at.get(key(o.x,o.z))?.find(([b])=>Math.abs(o.w*100-b[2])<.6&&Math.abs(o.d*100-b[3])<.6);
  if(!s){list[n++]=o;if(terraceWall([o.x*100,0,Math.round(o.w*100),Math.round(o.d*100)]))o.height=WEST_WALL_TOP+lateLift(o.x,o.z);}else for(const r of s[1]){const b=rowBox(r);if(s[2])delete b.noCam;if(terraceWall(s[0])){delete b.noCam;b.height=WEST_WALL_TOP+lateLift(b.x,b.z);}if(o.train)b.train=true;come.push(b);}}
 list.length=n;for(const b of come)list.push(b);
}
/** Are the pocket fills in `list` these ones already (with those that come with the added boxes)? */
function hasFills(list:readonly Box[],fills:readonly (readonly [number,number,number,number])[]):boolean{
 const row=(...r:number[])=>r.map(v=>Math.round(v*1000)).join(),want=new Set(fills.map(b=>row(...b)));for(const a of addedColliders(list))if(a.pocket)want.add(row(a.x,a.z,a.w,a.d));
 const has=new Set<string>();for(const o of list)if(o.pocket)has.add(row(o.x,o.z,o.w,o.d));if(has.size!==want.size)return false;for(const k of want)if(!has.has(k))return false;return true;
}
/** The last step of the island's boxes, comic look: trees, oversized boxes, then the boxes of things drawn without one. `fills`: the pocket fills that belong to the
 *  corrected boxes; given (the baked pack), they replace those in the list unless the pack was baked with them. In place; a second call changes nothing,
 *  the order included (tests/prebuilt-data.cjs).
 *  Rows still on their way in the browser: the same step runs when they are here (the obstacle grids index the list again when its length changes). */
export function fixIsland(list:Box[],assets:readonly {kind?:string;x:number;z:number}[],fills?:()=>readonly (readonly [number,number,number,number])[]|null):void{
 if(!comicOn())return;if(!data){startColliderFixes();void pending?.then(()=>{if(data)fixIsland(list,assets,fills);});return;}
 fixColliders(list);trunks(list,assets,data.feet);swap(list,data.swaps);
 const F=fills?.();if(F&&!hasFills(list,F)){let n=0;for(const o of list)if(!o.pocket)list[n++]=o;list.length=n;for(const b of F)list.push({x:b[0],z:b[1],w:b[2],d:b[3],pocket:true});}
 const by=new Map<number,Box[]>();for(const o of list){const k=key(o.x,o.z),l=by.get(k);if(l)l.push(o);else by.set(k,[o]);}
 for(const a of addedColliders(list))if(!by.get(key(a.x,a.z))?.some(o=>same(o,a.x,a.z,a.w,a.d))){list.push(a);const k=key(a.x,a.z),l=by.get(k);if(l)l.push(a);else by.set(k,[a]);}
 for(const [x,z,h] of data.tops)for(const o of by.get(key(x/100,z/100))??[])if(!o.pocket&&!o.trunk&&Math.abs(o.x*100-x)<1&&Math.abs(o.z*100-z)<1){delete o.noCam;o.height=h/100+lateLift(o.x,o.z);}/* what the camera must stop at */
}
