/**
 * The habitats (owner, Dec 25 2026: "the under water is a very large space, we need to grow it more to have different habitats for all these new sea creatures"): eight places,
 * each a kind of water of its own: its floor (relief.ts), its light and colours (looks.ts), what grows there (place.ts), what stands there (habitatMarks.ts), who lives there
 * (castList.ts), one thing true about it and one football lesson at its lost ball. Pure data in ISLAND metres (x east, z south). They are big places like the seven of
 * seaPlaces.ts and stand behind them in every list, so the places that were there keep their numbers.
 */
import type {BigPlace,Mark} from './seaPlaces';
import {inWood,woodX,woodZ} from './coveBay';/* ?cove=1: the wood stands in the strait */
export const HABITATS:readonly BigPlace[]=[
 {id:'mangrove-roots',name:'Mangrove Roots',x:woodX(-12),z:woodZ(166),r:27,mood:[.92,1.10,.90],line:'An old wood by the shore. Young fish hide in its roots.',ball:{x:woodX(-11),z:woodZ(167.5),up:1.1,title:'Turn in small spaces',line:'Bend your knees and stay on your toes. Three tiny steps turn faster than one big one.'}},
 {id:'drop-off',name:'The Drop-off',x:-486,z:20,r:46,mood:[.90,.98,1.12],line:'The reef ends here, and the deep begins.',ball:{x:-494,z:16,up:1.4,title:'Keep three lines',line:'Defence, midfield, attack: the top, the ledge, the foot. Stay near enough to help the next.'}},
 {id:'starfish-flats',name:'Starfish Flats',x:-530,z:-455,r:46,mood:[1.20,1.15,1.05],line:'Five arms on a starfish, five players in a futsal team.',ball:{x:-530,z:-455,up:1,title:'Play in a diamond',line:'One behind, two wide, one ahead, and a keeper. Everybody always has two passes.'}},
 {id:'lobster-rocks',name:'Lobster Rocks',x:-190,z:-420,r:42,mood:[.90,.99,1.02],line:'Spiny lobsters walk in line, each close to the next.',ball:{x:-190,z:-420,up:1.2,title:'Step up together',line:'Your side wins the ball? The whole back line moves up as one, and nobody is left behind.'}},
 {id:'open-blue',name:'The Open Blue',x:690,z:-458,r:62,mood:[.72,.95,1.24],line:'Small fish turn as one. A hunter can hardly pick one out.',ball:{x:694,z:-454,up:20,title:'Hit it long',line:'Laces under the middle of the ball, leg all the way through. It flies over everybody.'}},
 {id:'night-garden',name:'The Night Garden',x:185,z:606,r:50,mood:[.52,.60,1.16],line:'Nobody lit these lamps. The animals glow by themselves.',ball:{x:185,z:606,up:1.4,title:'Look for your colours',line:'In a crowd, find your own shirts first. Then choose the pass.'}},
 {id:'deep-vents',name:'Deep Vents',x:945,z:588,r:44,mood:[.76,.62,.76],line:'Hot water from inside the Earth, and life without sunlight.',ball:{x:948,z:583,up:1.6,title:'Warm up first',line:'Jog, skip, turn, then easy passes. Warm muscles run faster and hurt less.'}},
 {id:'cleaning-station',name:'Cleaning Station',x:1132,z:30,r:36,mood:[1.03,1.01,1.10],line:'Big fish wait their turn here. Small fish clean them.',ball:{x:1134,z:34,up:1.6,title:'After the match',line:'Drink, eat, stretch, sleep. While you rest, your legs grow stronger.'}},
];
/** The trees of the Mangrove Roots: x, z, size, how it is turned. The ground is a little higher at each (relief.ts), and the lanes between them stay open. */
export const TREES:readonly (readonly [number,number,number,number])[]=([
 [-19,150,1.55,.3],[-6,147.5,1.30,1.9],[4.5,155,1.40,3.1],[-28,161,1.35,4.2],[-13,159.5,1.60,.9],[6.5,167,1.35,5.3],[-22,173,1.60,2.4],[-3,176,1.55,3.9],[5,184,1.35,.1],[-28,186,1.30,5.9],[-14,187,1.65,1.2],[-2,194,1.35,2.9]] as const).map(([x,z,s,t])=>[woodX(x),woodZ(z),s,t]);
/** The piles of the Lobster Rocks: x, z, size, which. The first is the hollow one. */
export const PILES:readonly (readonly [number,number,number,number])[]=[[-190,-420,1.15,1],[-217,-437,.95,2],[-164,-441,1.05,3],[-211,-395,1.0,4],[-161,-399,.85,5],[-186,-455,.80,6]];
/** The chimneys of the Deep Vents: x, z, height (m), which. They stand along the crack. */
export const CHIMNEYS:readonly (readonly [number,number,number,number])[]=[[937,596,12.5,1],[957,575,10,2],[926,581,7.5,3],[966,592,8.5,4],[941,612,6,5]];
/** The crack in the floor of the Deep Vents, and the way it runs (rad, from north to east). */
export const RIFT={x:945,z:588,yaw:.78} as const;
/** The rows of the Night Garden: half widths (m) of its floor and its rim, how it is turned; its four tall lamps stand on the second step. */
export const STANDS={x:185,z:606,rx:50,rz:41,yaw:.25,rows:4} as const;
/** The four tall lamps of the Night Garden: x, z, the colour of their light. */
export const PENS:readonly (readonly [number,number,string])[]=[[160,589,'#ff7ac8'],[208,587,'#5fe0ff'],[207,626,'#ffd25a'],[162,625,'#b98cff']];
/** The five of the Starfish Flats: a keeper, one behind, two wide, one ahead. x, z, size (m), how it is turned. */
export const STARS:readonly (readonly [number,number,number,number])[]=[[-530,-437.5,2.9,.2],[-530,-446,3.3,.9],[-541,-455,3.5,.1],[-519,-455,3.5,1.4],[-530,-466,3.7,.5]];
/** Who can pass to whom: every line a row of shells. */
export const PASSES:readonly (readonly [number,number])[]=[[0,1],[1,2],[1,3],[2,4],[3,4],[2,3]];
/** Warm springs at the Deep Vents: they bear you up. x, z and the depth of their mouth (tests/under-habitats.cjs holds them to the floor). */
export const SPRINGS:readonly {x:number;z:number;y:number}[]=[{x:948,z:602,y:-56.4},{x:934,z:573,y:-56.8},{x:962,z:583,y:-51.5}];
export const HABITAT_MARKS:readonly Mark[]=[
 ...inWood<Mark>([{id:'roots-1',kind:'roots',x:-11,z:155,yaw:0,s:1,r:24.5,n:0,pad:0,keep:0},{id:'roots-2',kind:'roots',x:-6,z:171,yaw:0,s:1,r:22.5,n:1,pad:0,keep:0},{id:'roots-3',kind:'roots',x:-9,z:188,yaw:0,s:1,r:24.5,n:2,pad:0,keep:0}]),
 {id:'wall-line',kind:'line',x:-497,z:26,yaw:1.2,s:1,r:4,pad:0,keep:3},
 {id:'five-stars',kind:'stars',x:-530,z:-452,yaw:0,s:1,r:19,pad:0,keep:20},
 {id:'boulders-1',kind:'boulders',x:-190,z:-420,yaw:0,s:1,r:15,n:0,pad:9,keep:0},{id:'boulders-2',kind:'boulders',x:-214,z:-416,yaw:0,s:1,r:31,n:1,pad:0,keep:0},{id:'boulders-3',kind:'boulders',x:-170,z:-431,yaw:0,s:1,r:43,n:2,pad:0,keep:0},
 {id:'giant-ball',kind:'float',x:690,z:-458,yaw:.4,s:1,r:9,pad:5,keep:5},
 {id:'tall-lamps',kind:'pen',x:184,z:606,yaw:0,s:1,r:36,pad:0,keep:0},
 {id:'chimneys',kind:'vent',x:945,z:592,yaw:0,s:1,r:32,pad:0,keep:0},
 {id:'cleaners-rock',kind:'bommie',x:1132,z:30,yaw:.3,s:1,r:20.5,pad:0,keep:0},
];
