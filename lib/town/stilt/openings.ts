/** THE OPENINGS of the house on stilts, for the outside (lib/town/stilt) and the inside (lib/rooms/legendHome) alike. Khoa, Dec 31 2026: "more open and see more ocean". No imports.
 *  Side = the way it looks in the WORLD: 'west' = the sunset sea, 'north' = the open sea, 'south' = the front door and the island, 'east' = the closed side (the long shore).
 *  from / to = share of that side (0..1), so the two may differ in metres: west and east run from SOUTH (0) to NORTH (1); north and south run from WEST (0) to EAST (1).
 *  y0 / y1 = metres over the deck's floor (STILT_LEVELS.deck); the upper floor lies at +3, the eave at +5.25, the ridge at +9.1.
 *  kind: 'open' = no glass, no wall: folding shutters pushed to the ends, a bamboo blind rolled up under the lintel, a low rope at 0.42 m; 'gable' = open up to the thatch; 'door' | 'window' | 'round'. */
export type StiltOpening={id:string;side:'west'|'north'|'south'|'east';from:number;to:number;y0:number;y1:number;kind:'open'|'gable'|'door'|'window'|'round'};
export const STILT_OPENINGS:readonly StiltOpening[]=[
 // the sunset side: open from post to post; two floors high where the room is high, one floor high under the gallery's arm by the front door
 {id:'west-hall',side:'west',from:.02,to:.245,y0:0,y1:2.72,kind:'open'},
 {id:'west-great',side:'west',from:.255,to:.985,y0:0,y1:5.1,kind:'open'},
 {id:'balcony-door',side:'west',from:.055,to:.2,y0:3,y1:5.1,kind:'door'},
 {id:'west-gable',side:'west',from:.1,to:.9,y0:5.4,y1:8.5,kind:'gable'},
 // the open sea: the western half open, two floors high, meeting the sunset side at one slim corner post
 {id:'north-great',side:'north',from:.015,to:.49,y0:0,y1:5.1,kind:'open'},
 {id:'north-upper',side:'north',from:.68,to:.86,y0:3.9,y1:5,kind:'window'},
 // the front: the door, the kitchen window
 {id:'front-door',side:'south',from:.364,to:.502,y0:0,y1:2.25,kind:'door'},
 {id:'kitchen-window',side:'south',from:.69,to:.845,y0:1.25,y1:2.25,kind:'window'},
 /* over the awning, with the flower box: upstairs in the front door's wall */{id:'front-upper',side:'south',from:.1333,to:.3,y0:3.75,y1:4.95,kind:'window'},
 // the closed side with the memorabilia
 {id:'east-window',side:'east',from:.145,to:.273,y0:1.1,y1:2.15,kind:'window'},
 {id:'east-round',side:'east',from:.458,to:.56,y0:6.7,y1:7.82,kind:'round'}];
/** One place to sit, feet over the water: on the edge of the floor of 'west-great', at this share of the west side; nothing in front of it (no rope for a metre either way). */
export const STILT_SEAT={side:'west',at:.76} as const;
