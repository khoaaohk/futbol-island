/** What is to be found in the whole sea: the island's own finds of the seven reefs (diveSpots.ts: same places, same words) and the lost ball of
 *  each big place. LOCAL metres, like stretch.ts. No three.js. */
import {DIVE_SPOTS,diveWreckIslandScale} from '../town/water/diveSpots';
import {BIG_PLACES,NOOKS,type Mood} from './seaPlaces';
import {ORIGIN} from './stretch';
import {BAY} from './coveBay';
export type SeaFind={id:string;x:number;z:number;up:number;near:number;title:string;line:string;credit?:string;/** Your hands take it. */ball:boolean;/** Shines and turns by itself (the others lie in their chest). */lost:boolean};
export type ReefSpot={id:string;name:string;line:string;x:number;z:number;r:number;finds:readonly SeaFind[];relic:SeaFind;clam:SeaFind;chest:SeaFind};
/** The six reefs beside Ball Crate Reef (which has its own models, stretch.ts). */
export const REEFS:readonly ReefSpot[]=DIVE_SPOTS.filter(s=>s.id!=='ball-crate').map(s=>{const k=diveWreckIslandScale(s),X=s.x-ORIGIN.x,Z=s.z-ORIGIN.z,finds=s.finds.map(f=>({id:s.id+':'+f.id,x:X+f.x*k,z:Z+f.z*k,up:f.kind==='ball'?.62:f.kind==='clam'?.6:.9,near:f.kind==='ball'?2.6:2.8,title:f.title,line:f.text,credit:f.credit,ball:f.kind==='ball',lost:false})),of=(q:string)=>finds.find(f=>f.id.endsWith(':'+q))!;return{id:s.id,name:s.name,line:s.theme.tagline,x:X,z:Z,r:24,finds,relic:of('relic'),clam:of('clam'),chest:of('hidden-ball')};});
export const PLACE_BALLS:readonly SeaFind[]=BIG_PLACES.map(p=>({id:p.id+':ball',x:p.ball.x-ORIGIN.x,z:p.ball.z-ORIGIN.z,up:p.ball.up,near:2.8,title:p.ball.title,line:p.ball.line,ball:true,lost:true}));
/** One in each hidden place; last in the list, so what is kept already keeps its order. */
export const NOOK_BALLS:readonly SeaFind[]=NOOKS.map(p=>({id:p.id,x:p.x-ORIGIN.x,z:p.z-ORIGIN.z,up:p.up,near:2.8,title:p.title,line:p.line,ball:true,lost:true}));
export const SEA_FINDS:readonly SeaFind[]=[...REEFS.flatMap(r=>r.finds),...PLACE_BALLS,...NOOK_BALLS];
/** Three places of the open plains, island metres (plains.ts, castList.ts: what lives there). Each line says something true about the sea and what a player makes of it. */
export const PLAINS:readonly {id:string;name:string;line:string;x:number;z:number;r:number}[]=[
 {id:'eel-garden',name:'Eel Garden',x:386,z:444,r:22,line:'Every garden eel keeps to its own hole. Hold your place, and the team covers the whole pitch.'},
 {id:'nursery',name:'The Nursery',x:-46,z:348,r:30,line:'Young fish grow up in the shelter of sea grass. Football clubs call that an academy.'},
 {id:'sand-waves',name:'Sand Waves',x:186,z:-300,r:30,line:'Moving water builds these waves grain by grain. Practice works the same way.'},
 ...(BAY?[{id:'south-cove',name:'South Cove',x:-32,z:168,r:44,line:'You saw these corals from above and knew the way. In football that is called scanning: look first, then play.'}]:[]),
];
/** Names shown as you arrive, after those of the first stretch (stretch.ts NAMES). */
export const SEA_NAMES:readonly {id:string;name:string;line:string;x:number;z:number;r:number;mood?:Mood;shade?:Mood}[]=[...REEFS.map(r=>({id:r.id,name:r.name,line:r.line,x:r.x,z:r.z,r:r.r})),...BIG_PLACES.map(p=>({id:p.id,name:p.name,line:p.line,x:p.x-ORIGIN.x,z:p.z-ORIGIN.z,r:p.r,mood:p.mood,shade:p.shade})),...PLAINS.map(p=>({...p,x:p.x-ORIGIN.x,z:p.z-ORIGIN.z}))];
/** Footballs to find in all: the three lost ones and the stitched one of the first stretch, and these. */
export const BALLS_IN_ALL=4+SEA_FINDS.filter(f=>f.ball).length;
