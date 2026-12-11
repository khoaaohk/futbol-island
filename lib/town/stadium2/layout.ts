// Stadium 2 (stadium-S1, Dec 10 2026; owner: "plan on expanding it ... make the island bigger westward"): THE LAYOUT, the one source
// of every dimension of the new two-deck stadium (the plan: ~/Desktop/Futbol Union Stadium research Dec 10.md, Concept B + section 3's
// heights). Pure data + helpers: no three.js, no DOM, so the tests, the colliders and the builder (build.ts) read the same numbers.
//
// ONE COORDINATE CONVENTION (build rule 7: the sponsor card once sat 4.2 m too high because the terrace height was added twice):
//  - every number in S2_PARAMS is LOCAL: metres from the stadium's centre spot (+x east, +z south) and metres ABOVE ITS GROUND;
//  - the ground's world height (S2_PARAMS.baseY) is added in exactly one place, `s2World` / `worldBox`; nothing else adds it;
//  - a side is described in its own frame: `d` = distance out from the centre (towards that side's back wall), `a` = along the side.
// SCALE (owner: "a lot of changes"): a stand section, a gate or a store bay is one entry in S2_PARAMS; every mesh, collider, anchor and
// pin is derived from it. The land (coast, railway, West station, ground height) belongs to the stadium-land job: its contract
// (_recovery-nov20/stadium/LAYOUT-CONTRACT.md) sets centre / footprint / baseY; until then these are the plan's Concept B numbers.

import {S2_STADIUM,S2_FORECOURT,S2_ALLOWED,inS2Allowed} from '../stadium2Land';
import {STADIUM_OLD} from '../westParkLayout';
export type SideId='east'|'west'|'north'|'south';
export type S2Side={id:SideId;axis:'x'|'z';out:1|-1;
 /** centre -> the front of the lower deck (pitch half + run-off) */inner:number;
 /** half the stand's length along the side */span:number;
 /** centre -> the outer (back) wall = half the footprint */wall:number;
 /** openings through the lower deck and the outer block at ground level (along-side centre, half width, clear height) */
 passages:readonly {id:string;name:string;a:number;half:number;h:number}[];
 /** store bays in this side's facade */stores:readonly S2StoreDef[];
 accent:string};
export type S2StoreDef={id:string;label:string;a0:number;a1:number};
export type S2GateDef={id:string;name:string;side:SideId;/** along the side */a:number;/** clear opening */width:number;/** a passage through a stand (no turnstiles) */passage?:boolean};

export const S2_PARAMS={
 /** world centre of the pitch (Concept B: ~40 m west of today's (-205, -30)) */
 centre:{x:S2_STADIUM.x as number,z:S2_STADIUM.z as number},
 /** world height of the stadium's ground (the new land's level; today's west terrace is 4.2 m: the contract confirms) */
 baseY:4.2,
 /** Concept B: about 165 x 205 m outside */
 footprint:{halfX:S2_STADIUM.bowlW/2,halfZ:S2_STADIUM.bowlL/2},
 pitch:{w:63,l:100},
 /** lower deck: 14 rows, 0.5 m rise -> back row 7.0 m (plan section 3) */
 lower:{rows:14,rowDepth:1,rise:.5},
 /** mid concourse: 6 m wide, floor 7.5 m (a slab over the ground concourse) */
 concourse:{width:6,top:7.5,thick:.5},
 /** upper deck: front row 10.5 m, 16 rows at 0.7 m (back row 21.7 m), hanging `overhang` m out over the lower deck's back rows */
 upper:{rows:16,rowDepth:1,rise:.7,frontY:10.5,soffit:10,overhang:6,parapet:1.1},
 /** the outer block (back of the stands, the facade) rises to the roof; the roof edge is 26-28 m with trusses on top */
 outer:{top:22.6},
 roof:{y:26,thick:.6,frontPast:4,trussTop:28,trussEvery:12},
 /** ground-level perimeter between the stands: solid low walls (no see-through fence) */
 cornerWall:{h:3.2,thick:.6},
 /** a gate: posts + header + turnstile islands a player walks between (lanes >= 2.3 m: no pocket) */
 gate:{post:1,postH:5.2,headerY:4.4,turnstile:{w:.7,d:1.4,off:2.35,h:1.05}},
 sides:[
  {id:'east',axis:'x',out:1,inner:40,span:56,wall:S2_STADIUM.bowlW/2,accent:'#d6453d',
   passages:[{id:'main',name:'MAIN ENTRANCE',a:0,half:6,h:6.4}],
   // the contract's store bands (forecourt z -103.5..-73.5 north, -33.5..-3.5 south): the shop fronts face them from the facade
   stores:[{id:'store-1',label:'STORE 1',a0:21,a1:47},{id:'store-2',label:'STORE 2',a0:-47,a1:-21}]},
  // the West station's way in (contract: "a west gate / opening at (-370, -53.5)"): a passage through the west stand like the main one
  {id:'west',axis:'x',out:-1,inner:40,span:56,wall:S2_STADIUM.bowlW/2,accent:'#2f6fb5',passages:[{id:'gate-w',name:'WEST GATE',a:0,half:5,h:6.4}],stores:[]},
  {id:'north',axis:'z',out:-1,inner:57.5,span:38,wall:S2_STADIUM.bowlL/2,accent:'#f2c230',passages:[],stores:[]},
  {id:'south',axis:'z',out:1,inner:57.5,span:38,wall:S2_STADIUM.bowlL/2,accent:'#2f9a5a',passages:[],stores:[]},
 ] as readonly S2Side[],
 /** the four corner gates (in the long walls, in the open corners) + the main entrance (the east passage) */
 gates:[
  {id:'gate-a',name:'GATE A',side:'east',a:-79.25,width:10},
  {id:'gate-b',name:'GATE B',side:'east',a:79.25,width:10},
  {id:'gate-c',name:'GATE C',side:'west',a:79.25,width:10},
  {id:'gate-d',name:'GATE D',side:'west',a:-79.25,width:10},
 ] as readonly S2GateDef[],
 /** the store fronts (S2 builds the rooms): recess depth, window / door / sign zone sizes, the "Store partner" tag */
 store:{recess:1.5,window:{h0:.6,h1:4.4,margin:1.5},door:{w:2.4,h:3.2},sign:{h0:5.2,h1:7},tag:{w:3.2,h:.7}},
 /** "DRIP FC Stadium" over the main entrance (the old gate sign, moved and scaled x2: 26 x 4.4 m) and the partner frames under it */
 fascia:{w:26,h:4.4,y:15.2,frame:.5},
 partnerFrames:[] as readonly {id:string;a:number;w:number;h:number;y:number}[],/* stadium-fix1: the two empty "Store partner" frames left the facade (meant to go in the join; the shops carry their own) */
 /** the fan plaza in front of the main entrance (Concept B: about 60 m deep) */
 forecourt:{minX:S2_FORECOURT.minX as number,maxX:S2_FORECOURT.maxX as number,minZ:S2_FORECOURT.minZ as number,maxZ:S2_FORECOURT.maxZ as number},
 /** the land's allowed area (contract): the bowl and its ring walk stay inside */
 allowed:{...S2_ALLOWED},
 /** far tiers / crowd LOD: beyond this the side meshes draw their shell only */
 lodFar:230,
 /** F3 (owner Dec 10): the stadium's own budget caps (plan section 5: fixed <= 130k triangles, crowd <= 40k, <= +6 draws, 0 new programs,
  *  0 new see-through area, <= 1 atlas (4 MB), geometry <= +6 MB). tests/stadium2-layout.cjs fails a build that exceeds them; the whole-frame
  *  GL caps per view (scripts/gfx-budget.cjs GFX_VIEWS=stadium2) are measured against `frame`. */
 budget:{fixedTris:130000,crowdTris:40000,outsideTris:60000,draws:7,newPrograms:0,transparentM2:0,atlasMB:4,geometryMB:6,
  frame:{plaza:{tris:180000,draws:80},inside:{tris:160000,draws:80}}},
};
export type S2Params=typeof S2_PARAMS;
let P:S2Params=S2_PARAMS;
/** The parameters in force. */
export const s2Params=():S2Params=>P;
/** Re-base the layout (the land contract's centre / baseY / footprint; tests move it): every helper below follows. */
export function s2Configure(patch:Partial<S2Params>|null){P=patch?{...S2_PARAMS,...patch}:S2_PARAMS;}
export const sideById=(id:SideId)=>P.sides.find(s=>s.id===id)!;
/** Lower deck back, concourse back, upper front / back, outer block start (all `d`, local). */
export function sideDepths(s:S2Side){
 const lowerBack=s.inner+P.lower.rows*P.lower.rowDepth,concourseBack=lowerBack+P.concourse.width;
 const upperFront=lowerBack-P.upper.overhang,upperBack=upperFront+P.upper.rows*P.upper.rowDepth;
 return {lowerBack,concourseBack,upperFront,upperBack,outerStart:Math.max(concourseBack,upperBack),roofFront:upperFront-P.roof.frontPast};
}
/** Row i's top (local height). */
export const lowerRowTop=(i:number)=>P.lower.rise*(i+1);
export const upperRowTop=(i:number)=>P.upper.frontY+P.upper.rise*(i+1);

/** Local (side frame) -> world x / z, and a local height -> world y (THE one place baseY is added). */
export function s2World(s:S2Side,d:number,a:number,h=0){const c=P.centre;
 return s.axis==='x'?{x:c.x+d*s.out,z:c.z+a,y:P.baseY+h}:{x:c.x+a,z:c.z+d*s.out,y:P.baseY+h};}
/** A world box from a side-frame rectangle (d0..d1 out, a0..a1 along) and local heights h0..h1. */
export type WBox={x:number;z:number;w:number;d:number;y0:number;y1:number};
export function worldBox(s:S2Side,d0:number,d1:number,a0:number,a1:number,h0:number,h1:number):WBox{
 const p=s2World(s,(d0+d1)/2,(a0+a1)/2,h0),ext=Math.abs(d1-d0),along=Math.abs(a1-a0);
 return s.axis==='x'?{x:p.x,z:p.z,w:ext,d:along,y0:p.y,y1:P.baseY+h1}:{x:p.x,z:p.z,w:along,d:ext,y0:p.y,y1:P.baseY+h1};}
/** The yaw a plane needs to face OUT of a side (its +z normal pointing away from the pitch). */
export const outYaw=(s:S2Side)=>s.axis==='x'?(s.out>0?Math.PI/2:-Math.PI/2):(s.out>0?0:Math.PI);

/** Split [from, to] round the cuts (each [c0, c1]). */
export function spans(from:number,to:number,cuts:readonly (readonly [number,number])[]){const out:[number,number][]=[];let at=from;
 for(const [c0,c1] of [...cuts].sort((p,q)=>p[0]-q[0])){if(c0>at)out.push([at,Math.min(c0,to)]);at=Math.max(at,c1);}if(to>at)out.push([at,to]);return out.filter(([p,q])=>q-p>1e-6);}

/** The corner wall runs (long sides, beyond the stand to the footprint's corner; ends, beyond the stand to the corner) round the gates. */
export function cornerRuns(s:S2Side){const half=s.axis==='x'?P.footprint.halfZ:P.footprint.halfX,gates=P.gates.filter(g=>g.side===s.id);
 const cut=gates.map(g=>[g.a-g.width/2-P.gate.post,g.a+g.width/2+P.gate.post] as const);
 return [...spans(-half,-s.span,cut),...spans(s.span,half,cut)];}

/** Gates: world anchor (the opening's centre on the wall line, on the ground), the way OUT (unit), the opening width. */
export type S2Gate=S2GateDef&{x:number;z:number;y:number;outX:number;outZ:number;alongX:number;alongZ:number};
export function s2Gates():S2Gate[]{
 const list:S2GateDef[]=[...P.gates,...P.sides.flatMap(s=>s.passages.map(p=>({id:p.id,name:p.name,side:s.id,a:p.a,width:p.half*2,passage:true})))];
 return list.map(g=>{const s=sideById(g.side),p=s2World(s,s.wall,g.a),o=s2World(s,s.wall+1,g.a),q=s2World(s,s.wall,g.a+1);
  return {...g,x:p.x,z:p.z,y:p.y,outX:o.x-p.x,outZ:o.z-p.z,alongX:q.x-p.x,alongZ:q.z-p.z};});
}

/** Store fronts (for job S2: the rooms / tap panels hang off these): door, window, sign zone, partner tag; world, facing out. */
export type S2Store={id:string;label:string;side:SideId;yaw:number;
 door:{x:number;z:number;y:number;w:number;h:number};window:{x:number;z:number;y:number;w:number;h:number};
 sign:{x:number;z:number;y:number;w:number;h:number};tag:{x:number;z:number;y:number;w:number;h:number};
 /** the recess floor (where a player stands at the window) */front:{x:number;z:number;y:number}};
export function s2Stores():S2Store[]{const out:S2Store[]=[],S=P.store;
 for(const s of P.sides)for(const st of s.stores){const lo=Math.min(st.a0,st.a1),hi=Math.max(st.a0,st.a1),face=s.wall-S.recess,mid=(lo+hi)/2;
  // door at the end of the bay nearest the main entrance, window filling the rest
  const doorA=Math.abs(lo)<Math.abs(hi)?lo+S.window.margin+S.door.w/2:hi-S.window.margin-S.door.w/2,dir=Math.sign(mid-doorA);
  const w0=doorA+dir*(S.door.w/2+.8),w1=(dir>0?hi:lo)-dir*S.window.margin,wm=(w0+w1)/2,ww=Math.abs(w1-w0);
  const at=(a:number,h:number)=>s2World(s,face+.02,a,h);
  out.push({id:st.id,label:st.label,side:s.id,yaw:outYaw(s),
   door:{...at(doorA,S.door.h/2),w:S.door.w,h:S.door.h},window:{...at(wm,(S.window.h0+S.window.h1)/2),w:ww,h:S.window.h1-S.window.h0},
   sign:{...at(mid,(S.sign.h0+S.sign.h1)/2),w:hi-lo-1,h:S.sign.h1-S.sign.h0},
   tag:{...at(hi-.6-S.tag.w/2,S.sign.h0-.2-S.tag.h/2),w:S.tag.w,h:S.tag.h},
   front:s2World(s,s.wall+.8,mid,0)});}
 return out;}

/** The fascia (Drip FC's sign) and the empty partner frames, on the east facade, world, facing out. */
export function s2Facade(){const s=sideById('east'),F=P.fascia,at=(a:number,h:number)=>s2World(s,s.wall+.06,a,h);
 return {yaw:outYaw(s),sign:{...at(0,F.y),w:F.w,h:F.h},frame:{...s2World(s,s.wall+.03,0,F.y),w:F.w+2*F.frame,h:F.h+2*F.frame},
  partners:P.partnerFrames.map(f=>({id:f.id,label:'Store partner',...at(f.a,f.y),w:f.w,h:f.h}))};}

/** The forecourt (fan plaza) rectangle in front of the main entrance, world. */
export function s2Forecourt(){return {...P.forecourt,y:P.baseY};}

/** The whole footprint (world rectangle) and the stand-in platform under it (`&s1_platform=1`, until the new land exists). */
export function s2Footprint(){const c=P.centre,f=P.footprint;return {minX:c.x-f.halfX,maxX:c.x+f.halfX,minZ:c.z-f.halfZ,maxZ:c.z+f.halfZ};}
export function s2Platform(){const f=s2Footprint(),fc=s2Forecourt(),m=8;return {minX:f.minX-m,maxX:fc.maxX,minZ:f.minZ-m,maxZ:f.maxZ+m,y:P.baseY};}

/** The camera / region boxes of each side's tall part (upper deck + outer block + roof), world (y absolute). */
export function sideTallBox(s:S2Side){const D=sideDepths(s);return worldBox(s,D.roofFront,s.wall+.6,-s.span-1,s.span+1,P.upper.soffit-.5,P.roof.trussTop+.2);}

/** Named parts for the fly-around presence list (used only with the switch on): world centre + top height. */
export function s2PresenceParts(){const out:{id:string;x:number;z:number;top:number}[]=[];
 for(const s of P.sides){const D=sideDepths(s),u=s2World(s,(D.upperFront+D.upperBack)/2,0),r=s2World(s,(D.roofFront+s.wall)/2,0);
  out.push({id:'upper-deck-'+s.id,x:u.x,z:u.z,top:P.baseY+upperRowTop(P.upper.rows-1)},{id:'roof-'+s.id,x:r.x,z:r.z,top:P.baseY+P.roof.trussTop});}
 for(const g of s2Gates())out.push({id:g.id,x:g.x,z:g.z,top:g.y+P.gate.postH});
 for(const st of s2Stores())out.push({id:st.id,x:st.sign.x,z:st.sign.z,top:st.sign.y+st.sign.h/2});
 const f=s2Facade();out.push({id:'fascia',x:f.sign.x,z:f.sign.z,top:f.sign.y+f.sign.h/2});
 return out;}

/** stadium-S1b (INTEGRATION F7; S1c moved it here from pocketBridges.ts, which must keep no imports: tests/bundle-trim.cjs): the generated
 *  walk-pocket boxes that closed gaps between the OLD bowl's / old gate's colliders (not built with the switch on) are dropped: inside the
 *  new stadium's allowed area or the old bowl's footprint + 6 m (41 of 383 on Dec 7's table). The new bowl's own colliders leave no
 *  pocket (tests/stadium2-walk.cjs). world.ts applies it at the bridge step when the new bowl is mounted. */
export const s2BridgeDropped=(x:number,z:number)=>inS2Allowed(x,z)||Math.abs(x-STADIUM_OLD.x)<STADIUM_OLD.bowlW/2+6&&Math.abs(z-STADIUM_OLD.z)<STADIUM_OLD.bowlL/2+6;
export const s2Bridges=<R extends readonly [number,number,number,number]>(rows:readonly R[]):readonly R[]=>rows.filter(b=>!s2BridgeDropped(b[0],b[1]));
