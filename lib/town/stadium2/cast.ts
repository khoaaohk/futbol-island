// stadium-S1b (lag_stadium2; INTEGRATION E1/E2/C11, owner ruling Dec 10; lazy chunk): the stadium cast was authored on the OLD bowl's
// stands, concourse, gantry, ring and screen. When the new bowl is mounted (world.ts, before Town builds the islanders), everyone whose
// spot or route is not on walkable ground for the new bowl (outside its walls clear of the store bands, or the pitch side inside the
// boards) is PARKED on the forecourt (a fixed spot, no route), so no NPC walks or stands through a wall; Beatrix (the ring guide) is one.
// Their talks are unchanged.
import {STADIUM} from '../westParkLayout';
import {STADIUM_BASE} from '../westElevation';
import {STADIUM_NPCS,STADIUM_NPC_ROUTES} from '../stadiumNpcs';
import {s2DeckSpots} from './layout';
import {parkConcourseCast,gateGreeterSpots} from './concourseData';
import {s2SkyboxSpots,S2_SKYBOX} from './skybox';
const raisedHost=(id:string)=>id===S2_SKYBOX.host.npc;
export const S2_NPC_PARK:readonly {x:number;z:number}[]=(()=>{const out:{x:number;z:number}[]=[];for(const z of [-98,-91,-84,-77,-30,-23,-16,-9])for(const x of [-160,-152,-144])out.push({x,z});return out;})();
export function s2NpcGroundOk(x:number,z:number){const S=STADIUM,dx=Math.abs(x-S.x),dz=Math.abs(z-S.z);
 if(dx>S.bowlW/2+3||dz>S.bowlL/2+3)return !(x>-191&&x<-164&&(z>-104.5&&z<-72.5||z>-34.5&&z<-2.5));
 return dx<38.5&&dz<56;}
export const S2_NPC_PARKED:string[]=[];
let done=false;
/** stadium-decks: the coaches who used to watch from the old stands' aisles stand at the mid concourse's hang-out spots (layout.ts
 *  decks.spots: east side, by the benches, facing the pitch, on the concourse's floor). Their talks are unchanged (offside, a keeper's
 *  angles, set pieces: no league or club names). */
export const S2_NPC_DECK:string[]=[];
export function parkStadium2Cast(){if(done)return S2_NPC_PARKED;done=true;let k=0;
 const spots=new Map<string,{x:number;z:number;floor:number}>([...s2DeckSpots(),...s2SkyboxSpots()/* stadium-skybox: the host behind the VIP bar */].map(sp=>[sp.npc,sp])),face=(STADIUM_NPCS.find(d=>d.id==='stadium-coach-mireille') as {workYaw?:number}|undefined)?.workYaw;
 for(const d of STADIUM_NPCS){const sp=spots.get(d.id);if(!sp)continue;const m=d as {x:number;z:number;floor?:unknown;workYaw?:number};
  m.x=sp.x;m.z=sp.z;const y=sp.floor;m.floor=()=>y;if(face!==undefined)m.workYaw=face;/* the east stand's facing (the pitch) */
  if(STADIUM_NPC_ROUTES[d.id]){if(raisedHost(d.id))delete STADIUM_NPC_ROUTES[d.id];else STADIUM_NPC_ROUTES[d.id]=[{x:sp.x,z:sp.z}];}S2_NPC_DECK.push(d.id);}/* stadium-skybox: the host stands still (no route: routes are ground-level) */
 for(const d of STADIUM_NPCS){if(S2_NPC_DECK.includes(d.id))continue;const r=STADIUM_NPC_ROUTES[d.id],pts=r??[{x:d.x,z:d.z}],fl=(d as {floor?:()=>number}).floor;
  const raised=typeof fl==='function'&&fl()>STADIUM_BASE+.3;
  if(!raised&&pts.every(p=>s2NpcGroundOk(p.x,p.z)))continue;const p=S2_NPC_PARK[k++%S2_NPC_PARK.length];
  const m=d as {x:number;z:number;floor?:unknown};m.x=p.x;m.z=p.z;m.floor=undefined;if(r)STADIUM_NPC_ROUTES[d.id]=[{x:p.x,z:p.z}];S2_NPC_PARKED.push(d.id);}
 /* stadium-concourse: six of the parked cast stand in the ground ring instead (at four counters + two junctions; their own talks) */
 S2_NPC_RING.push(...parkConcourseCast(STADIUM_NPCS as unknown as Parameters<typeof parkConcourseCast>[0],STADIUM_NPC_ROUTES,S2_NPC_PARKED));
 /* stadium-entrances2: the Main Entrance's greeters stand beside the door frame (outside the pylons), not in the opening */
 for(const g of gateGreeterSpots()){const d=STADIUM_NPCS.find(n=>n.id===g.npc) as {x:number;z:number}|undefined;if(!d||S2_NPC_PARKED.includes(g.npc))continue;
  d.x=g.route[0].x;d.z=g.route[0].z;if(STADIUM_NPC_ROUTES[g.npc])STADIUM_NPC_ROUTES[g.npc]=g.route as typeof STADIUM_NPC_ROUTES[string];}
 return S2_NPC_PARKED;}
export const S2_NPC_RING:string[]=[];
/** polish2-merge (P1 C-03 / C6): an NPC standing on a stadium level above another walkable level (the mid concourse's deck spots, the VIP
 *  host) casts no shadow: the slab under it casts none, so its shadow fell through onto the ring floor (Coach Gustavo over the Hot Food
 *  stand). Stadium only (S2_NPC_DECK is empty with the switch off); called with the roof-fade update, it looks every 90th frame (the rigs
 *  are made / re-dressed by the townsfolk at their own time) and costs a walk over the townsfolk root's direct children. */
let npcRoot:{children:{userData:Record<string,unknown>;traverse:(f:(o:{castShadow:boolean})=>void)=>void}[]}|null=null,npcTick=0;
export function s2DeckNpcNoShadow(scene:{getObjectByName:(n:string)=>unknown}|null){if(!S2_NPC_DECK.length||!scene||(npcTick++%90))return;
 npcRoot??=(scene.getObjectByName('island-townsfolk') as typeof npcRoot)??null;if(!npcRoot)return;
 for(const c of npcRoot.children)if(S2_NPC_DECK.includes(c.userData.npcId as string))c.traverse(o=>{o.castShadow=false;});}
