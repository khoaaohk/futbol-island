// North Beach's curved coconut palms at the sand's edge, in the manner of West Beach (?shore=1; Khoa, Dec 31 2026: "the new palms should be for all palms and not just that beach").
// Four loose groups where no parasol, pitch, chair or sand castle place stands; one of each lies out over the water. They ride in the north hills' mesh (northGreen.ts): no draw more. Checked by tests/north-beach-palms.cjs.
import type {Coco} from '../shoreWest/tropic';
/** x, z, length, how steep it leaves the sand and how steep it ends (degrees), the way (degrees, 270 = straight out to sea), bow, coconuts, crown. */
const ROWS=[
 [-36.5,-227.9,9.6,25,61,262,.25,4,1.02],[-34.2,-225.2,7.4,50,82,283,-.16,3,.96],
 [109.6,-236.9,10.2,20,57,277,-.28,4,1.04],[112.4,-234.2,7.8,44,81,254,.2,5,.97],
 [135.4,-234.1,9,29,65,259,.22,4,1],[138.3,-231.4,9.9,56,85,287,-.12,5,1.05],[132.8,-230.6,6.6,40,80,240,.14,3,.94],
 [168.2,-228.1,9.8,23,59,284,-.25,4,1.03],[165.9,-225.9,7.2,47,83,262,.18,3,.95],
] as const;
export const northBeachPalms=():Coco[]=>ROWS.map(([x,z,length,foot,tip,to,bow,nuts,crown],k)=>({x,z,length,foot,tip,to:to*Math.PI/180,bow,nuts,dry:k%3===1?1:0,crown}));
