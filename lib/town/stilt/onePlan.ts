/** ONE HOUSE (Khoa, Dec 31 2026: "the outside needs to match with the insides"). The measures of Nando's home, for the room (lib/rooms/legendHome) and for the house as it stands in the sea (lib/town/stilt) alike; the openings are in openings.ts, the doors in door.ts. No imports.
 *  The ROOM's frame, metres: +x = the open sea (north), +z = the long shore (east), -x = the front door and the island, -z = the sunset; y = 0 on the ground floor. The house's own frame (plan.ts): u = east, v = south, y the world's. `uv` turns one into the other. */
export const ONE={hw:5.5,hd:4.5,floors:[0,3,5.9],eave:5.25,ridge:9.1,slab:.14,/** how far the straw stands out over the long sides (x) and the gables (z) */over:{x:.75,z:1.1}} as const;
/** Height of the ground floor in the world (STILT_LEVELS.deck). */
export const ONE_Y=1.7;
export type Box3={minX:number;maxX:number;minZ:number;maxZ:number};
/** The inner face of the roof over x. */
export const oneRoofY=(x:number)=>ONE.ridge-(ONE.ridge-ONE.eave)*Math.abs(x)/ONE.hw;
/** Open from the ground floor to the thatch; the loft; the stair, its hole; the ladder; the glass in the floor. */
export const ONE_WELL:Box3={minX:-2.6,maxX:5.5,minZ:-4.5,maxZ:1.1},ONE_LOFT:Box3={minX:-2.25,maxX:2.25,minZ:2.2,maxZ:4.5},ONE_STAIR={x:4.8,half:.62,z0:-.5,z1:3.3} as const,ONE_STAIR_HOLE:Box3={minX:4.12,maxX:5.5,minZ:1.1,maxZ:3.3},/* it comes up through a notch in the loft's floor: 1.2 m free before its foot */ONE_LADDER={x:1.6,foot:2.36,top:2.62} as const,ONE_LADDER_HOLE:Box3={minX:1.2,maxX:2,minZ:2.2,maxZ:2.66},ONE_HATCH={x0:-1.25,x1:1.3,z0:-3.6,z1:-1.95} as const;
/** Front door (in the -x wall, z = its middle), balcony door (in the -z wall, x = its middle), and the balcony before it: along x, how far out. */
export const ONE_DOOR={z:-.6,half:.62} as const,ONE_BALCONY={x:-4.1,half:.68,x0:-5.6,x1:-2.6,out:1.64} as const;
/** The terrace of boards outside, one step under the floor: along the sunset side as far as the place to sit, and along the front. */
export const ONE_TERRACE={west:{x0:-7.3,x1:1.65,out:2},front:{out:1.8}} as const;
/** The round window of the loft. */
export const ONE_ROUND={x:.1,y:7.26,r:.56} as const;
/** The posts one sees at the corners and along the open sides: x, z. */
export const ONE_POSTS:readonly (readonly [number,number])[]=[[-5.42,-4.42],[-2.75,-4.42],[5.43,-4.42],[5.43,-.03],[5.43,1.42],[5.42,4.42],[-5.42,4.42],[-5.42,-1.45],[-5.42,.22]];
/** The big things, by their middle on the floor: x, y, z, size along x, height, along z. What one recognises when looking in. */
export const ONE_THINGS={
 armchair:[2.7,0,.18,1,1.35,.95],radioCrate:[3.62,0,.16,.4,.46,.42],rug:[2,0,-.75,2.9,.02,2.4],workbench:[-5.12,0,-3.05,.8,.86,2.14],hammock:[4.62,0,-3.4,1.1,1,2],board:[1.9,0,4.12,1.25,1.78,.3],bookChest:[-.7,0,4.22,1.9,.95,.42],
 table:[-3.1,0,1.9,1.24,.77,.82],counter:[-5.14,0,2.72,.74,.9,3.56],teaTable:[-.1,0,2.6,.92,.52,.92],bigPlant:[3.25,0,4.1,.55,1.5,.7],bench:[-2.84,3,-.5,.42,.47,1.56],bed:[-1.38,5.9,3.46,1.26,.65,1.98],lineShirts:[-4.26,0,-5.7,2.72,2.6,.1],net:[-5.3,0,-3.3,.1,2.6,1.9]} as const;
/** Nando at his workbench. */
export const ONE_NANDO={x:-3.95,z:-2.75,yaw:-1.85} as const;
/** Lanterns in the room: x, y, z. */
export const ONE_LAMPS:readonly (readonly [number,number,number])[]=[[3.2,2.2,1.6],[-3.1,2.1,2],[-4.7,1.9,-3],[-3.4,5.1,2.9],[3.3,5.1,2.9],[-4.6,5.05,-2.4],[1.25,7.45,4.1]];
/** Room -> house: u, y, v. */
export const uv=(x:number,y:number,z:number):[number,number,number]=>[z,y+ONE_Y,-x];
/** A room's box -> u0, u1, v0, v1. */
export const uvBox=(b:Box3):[number,number,number,number]=>[b.minZ,b.maxZ,-b.maxX,-b.minX];
