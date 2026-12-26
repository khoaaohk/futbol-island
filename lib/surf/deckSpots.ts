/**
 * Where the teachers of The Point stand (lib/surf/deckTalk.ts), deck metres: x east, z south, the middle of the deck 0, 0; yaw 0 looks south, toward the island's camera.
 * Nobody stands where you arrive, on the way to the gate, at the steps, or under the ball (tests/surf-npcs.cjs). Pure.
 */
export type DeckSpot={x:number;z:number;yaw:number;/** how they sit; without it they stand */pose?:'bench';/** m over the planks to the ground under their own feet */lift:number};
/** Seat top of the pose 'bench' over the sitter's own ground (lib/graphics/npcSeatPose.ts BENCH.seatTop). */
const SEAT=.64;
export const DECK_SPOTS:Readonly<Record<string,DeckSpot>>={
 'surf-keola':{x:5.4,z:-4.7,yaw:.35,lift:0},
 'surf-vasco':{x:-3.1,z:4.4,yaw:.5,lift:0},
 /* on the edge, the feet over the water: the rim there is .08 high */'surf-umi':{x:9.72,z:-1.95,yaw:Math.PI/2,pose:'bench',lift:.1-SEAT},
 /* on the bench in the shade: its seat is .53 high */'surf-ziggy':{x:-5.7,z:-4.25,yaw:0,pose:'bench',lift:.535-SEAT}};
/** The free balance board beside Vasco: yours. */
export const BOARD_SPOT={x:-.9,z:4.7,yaw:.72} as const;
/** m: how thick the rollers under the two boards are, half of it. */
export const BOARD_ROLLER=.085;
