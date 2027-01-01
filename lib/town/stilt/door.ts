/** THE HOUSE ON STILTS (?shore=1; Khoa, Dec 31 2026): the home of a retired footballer, out on the shallow bank off North Beach. The measures the outside (lib/town/stilt) and the inside (HOME's room) share. No imports.
 *  World metres; y as the walker's feet have it (the sea lies at -0.43). yaw as the player's: 0 looks to +z (south, to the island), -PI/2 looks to -x (west). The house stands square to the axes: its own u = x - X, v = z - Z. */
export const STILT_AT={x:-211,z:-289,yaw:0} as const;
/** For the maps, world metres [x0, x1, z0, z1]: the walks over the water, the decks, the roof (plan.ts FLOORS, rounded; tests/map-nando.cjs holds them to it). */
export const STILT_MAP={walks:[[-223.4,-197.8,-280.2,-278.5],[-221.6,-198.6,-297.9,-296.2],[-221.6,-220,-296.2,-278.5],[-200.15,-198.5,-296.2,-278.5],[-225.4,-220,-282.4,-276.6],[-200.4,-196,-281,-275.6],[-218,-212,-277.5,-274.7]],decks:[[-217.5,-200.9,-290.7,-281.7]],roof:[-215.5,-206.5,-293,-283.5]} as const;
/** Heights of the floors: the landing at the water, the walkway round the house, the deck with the front door, the balcony, the lookout on the ridge. */
export const STILT_LEVELS={dock:.02,walk:.5,deck:1.7,up:4.7,nest:11.35} as const;
/** The front door, in the wall to the island, under the awning (onePlan.ts ONE_DOOR). x, y, z: the middle of the sill; yaw: the way out; `exit`: where one stands after coming out, looking the way one went: to the island. */
export const STILT_DOOR={x:-211.6,y:1.7,z:-283.5,yaw:0,w:1.24,h:2.25,exit:{x:-211.6,y:1.7,z:-282.3,yaw:0}} as const;
/** The balcony door, upstairs in the wall to the sunset (only from inside: nobody enters there). */
export const STILT_BALCONY={x:-215.5,y:4.7,z:-284.9,yaw:-Math.PI/2,w:1.36,h:2.1,exit:{x:-216.3,y:4.7,z:-284.9,yaw:-Math.PI/2}} as const;
/** How far the lamps are on, 0 to 1 (Khoa, Dec 31 2026: "the lights should be off at sunset"), from the game's own night, WATER_UNIFORMS.uWaterNight.value.y (1 by day, about .84 at sunset, .775 at night): off by day and all through the sunset, on softly as it turns into night. The house outside and the room inside ask this one. */
export const stiltLamps=(nightY:number)=>{const k=Math.min(1,Math.max(0,(.828-nightY)/.045));return k*k*(3-2*k);};
