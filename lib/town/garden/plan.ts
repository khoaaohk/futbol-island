/** The Community Garden's plan (GARDEN, Dec 30 2026): which plot is what, and the places others need. World metres. Plain numbers, free to load. */
export type Bed={x:number;z:number;is:'cut'|'salad'|'zinc'|'dug'|'herbs'|'sun'|'pitch'|'beans'|'roots'|'berries'|'tomato'|'pumpkin'};
/** Row by row from the north, west to east: the same twelve places and corner spots as jobs/garden.ts (strawberry, tomato, carrot in turn). */
export const BEDS:readonly Bed[]=[
 {x:192,z:-28,is:'dug'},{x:202,z:-28,is:'salad'},{x:212,z:-28,is:'zinc'},{x:222,z:-28,is:'cut'},
 {x:192,z:-17,is:'herbs'},{x:202,z:-17,is:'sun'},{x:212,z:-17,is:'pitch'},{x:222,z:-17,is:'beans'},
 {x:192,z:-6,is:'roots'},{x:202,z:-6,is:'berries'},{x:212,z:-6,is:'tomato'},{x:222,z:-6,is:'pumpkin'}];
/** The whole of it: where the old paving lay; it is gone, so the ground is the island lawn (its top, y). */
export const FLOOR={x0:187,x1:229,z0:-34,z1:4,y:-.112} as const;
/** The three fruit trees (jobs/garden.ts hangs their fruit 1.55 m out, 2.35 and 2.7 m up). */
export const TREES=[{x:186,z:-34,is:'orange'},{x:230,z:-34,is:'cherry'},{x:230,z:4,is:'orange'}] as const;
/** Gravel ways: a middle line and its half width. */
export const WAYS:readonly {p:readonly (readonly [number,number])[];w:number}[]=[
 {p:[[207,5.2],[207.1,1.5],[206.8,-3],[207.2,-8],[207,-11.6],[206.8,-17],[207.2,-22.5],[207,-31.5]],w:1.45},
 {p:[[186.6,-14.6],[188.4,-13.2],[191,-11.7],[197,-11.3],[203,-11.7],[207,-11.5],[212,-11.2],[218,-11.7],[224,-11.3],[227.4,-11.6]],w:1.35}];
/** Round stones to step on, in the grass between the beds. */
export const STEPS:readonly (readonly [number,number])[]=[[197.1,-30.2],[196.8,-28.7],[197.2,-27.2],[196.9,-25.7],[197.1,-24.2],[198.4,-22.6],[200,-22.3],[201.6,-22.7],[203.2,-22.4],[204.7,-22.6],[196.8,-22.6],[195.2,-22.3],[193.6,-22.7],[192,-22.4],[190.4,-22.6],[189,-22.3],[197,-21],[197.2,-19.5],[196.9,-18],[197.1,-16.5],[196.9,-15],[197.1,-13.6],[196.9,-9],[197.2,-7.5],[196.9,-6],[197.1,-4.5],[196.9,-3],[197.1,-1.5],[198.6,-.6],[200.2,-.9],[201.8,-.6],[203.4,-.8],[204.9,-.6],[195.5,-.7],[194,-.5],
 [217.1,-30.2],[216.8,-28.7],[217.2,-27.2],[216.9,-25.7],[214.6,-22.6],[213,-22.3],[211.4,-22.7],[209.8,-22.4],[219.4,-22.4],[221,-22.7],[222.6,-22.3],[224.2,-22.6],[225.5,-22.4],[216.9,-20.4],[217.1,-19],[216.8,-17.5],[217.1,-16],[216.9,-14.5],[217.1,-13],[216.9,-9.6],[217.2,-8],[216.9,-6.5],[217.1,-5],[216.8,-3.5],[217.1,-2],[218.5,-1.2],[220,-1],[215.4,-.8],[213.8,-1],[212.2,-.7],[210.6,-1],[209.2,-.8]];
/** Flower beds beside the paths, x, z, half length, half width, turn (nothing solid: one brushes through). */
export const BORDERS:readonly (readonly [number,number,number,number,number])[]=[[188.1,-28,2.6,.42,1.5708],[188.1,-6,2.4,.42,1.5708],[192,-33.6,2.7,.42,0],[212,-33.6,2.7,.42,0],[222,-33.6,2.7,.42,0],[198.6,4.1,1.9,.45,0],[204.2,4.15,.9,.4,0],[209.8,4.15,.9,.4,0]];
