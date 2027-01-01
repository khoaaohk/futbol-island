// The east beach, from the library street to the market (?shore=1; Jan 1 2027): it was a bare strip 15 m wide with one ruled edge. Curved coconut palms in loose, uneven groups and a few alone, all leaning out to the sea,
// and low bushes, broad leaves, tufts and beach vines where the lawn ends, in clumps with open sand between them. The shapes are the north shore's (../covePalms.ts, ../covePlants.ts, ../shoreWest/tropic.ts);
// northGreen.ts lays them in one mesh of their own, so that nothing of them is drawn when the strip is out of the picture. Checked by tests/east-green.cjs.
// KEPT FREE: the end of the street at z -61 and the cafe's patio (z -67 to -38: low tufts only), the round of Ellis on the scooter (8 m about 234,-100), Ingrid's place, the garden's ways, shed, hive, benches
// and picking places, 3 m along the sea wall. From z 13 on stand the market's stalls and from z 30 the promenade's planks: nothing there.
import type {Coco} from '../shoreWest/tropic';
import type {Row} from '../covePlants';
/** x, z, length, how steep it leaves the sand and how steep it ends (degrees), the way (degrees, 0 = straight out to sea), bow, coconuts, crown. */
const PALMS=[
 [233.2,-125.3,9.4,38,76,-16,.22,4,1.02],[235.7,-121.9,8.1,48,82,11,-.18,3,.97],[231.6,-120.4,7,55,84,29,.15,3,.94],
 [235.2,-112.4,9.9,33,70,9,-.24,4,1.04],
 [236.9,-88.9,10.2,36,73,-12,.24,5,1.04],[233.7,-86.1,7.9,52,83,21,-.16,3,.96],
 [235.4,-78.9,8.7,45,80,-27,.2,4,1],[237.8,-75.4,9.8,34,71,8,-.26,4,1.03],[233.3,-74.6,6.8,49,83,30,.14,3,.93],
 [238,-33,9.1,40,77,17,.21,4,1.01],
 [236.4,-15.9,8.4,49,82,-24,-.17,3,.98],[238.6,-12.6,10,35,72,6,.25,5,1.05],[235.1,-10.1,7.3,55,84,28,-.14,3,.95],
 [238.1,3.4,9.3,39,75,-15,.23,4,1.02],[236,7.3,7.6,51,83,23,-.19,3,.96],
] as const;
export const eastPalms=():Coco[]=>PALMS.map(([x,z,length,foot,tip,to,bow,nuts,crown],k)=>({x,z,length,foot,tip,to:to*Math.PI/180,bow,nuts,dry:k%3===1?1:0,crown}));
/** Kind, x, z, size, tone, flower or the way a vine runs (degrees): families of different size on both sides of the lawn's edge, a few tufts out on the sand and at the palms' feet. */
export const EAST_PLANTS:readonly Row[]=[
 ['bush',219.9,-127.2,1.4,2],['bush',221.6,-125.4,1,1,'red'],['tuft',224.9,-126.6,1.1,0,'violet'],['leaf',222.7,-123.1,1.05,2],['creeper',224.6,-124.3,2.6,1,10],['tuft',226.8,-122.2,.95,1],
 ['bush',222.3,-118,1.1,1],['tuft',224.4,-114.9,1,0,'gold'],['tuft',224.9,-118.3,.9,1],
 ['bush',221.4,-107.6,1.5,2],['bush',223.2,-109.2,.95,0],['leaf',223.9,-106.4,1.1,1],['tuft',226.2,-108.1,1.1,0,'violet'],
 ['tuft',224.6,-98.2,1,1],['tuft',225.3,-96.7,.85,0,'gold'],
 ['bush',222.9,-90.3,1.25,1,'red'],['leaf',224.9,-91.8,.95,2],['creeper',225.8,-89.4,2.8,1,-15],['tuft',228.3,-91,1.05,0],
 ['bush',223.2,-82.7,1,0],['tuft',226.5,-81.6,1.1,1,'violet'],
 ['bush',223.5,-75.6,1.55,2],['bush',225.1,-73.7,1.05,1],['leaf',225.7,-76.9,1.1,1],['tuft',228.4,-75.1,1.1,0,'gold'],['creeper',226.7,-72.2,2.4,1,20],['tuft',225.9,-70.8,.9,1],
 ['tuft',226.5,-65.9,.95,0],['tuft',227.6,-55.3,.9,1],['tuft',229.6,-50.8,1,0,'violet'],['tuft',230.3,-41.6,.9,1],
 ['bush',228.8,-20.3,1,1],['tuft',228.2,-18.6,1,0,'gold'],['creeper',229.4,-18.9,2.2,1,-10],
 ['bush',227.6,-5.2,1.2,2],['leaf',228.9,-3.9,1,1],['tuft',229.6,-5.8,1.1,0,'violet'],
 ['bush',226.1,8.4,1.1,1,'red'],['tuft',227.7,9.3,1,0],['tuft',226.9,6.6,.9,1],
 // the lawn's very edge, between the families
 ['tuft',220.9,-130.1,1,1],['tuft',221.4,-119.6,1.1,0],['tuft',222.9,-112.4,1,1,'violet'],['tuft',223.9,-103.2,1.05,0],['tuft',223.6,-86.6,1.1,1],['tuft',224.4,-79.4,1,0,'gold'],['tuft',224.9,-68.9,1.05,1],['tuft',226.3,-31.2,1,0],['tuft',226.7,-16,1.05,1],['tuft',225.9,-.9,.95,0,'violet'],
 // at the palms' feet
 ['tuft',232.1,-124.1,1,1],['tuft',234.3,-120.7,.9,0],['tuft',234.1,-113.3,.95,1],['tuft',235.4,-87.6,1.05,0],['tuft',234.3,-77.4,.95,1],['tuft',236.5,-76.1,.85,0],['tuft',236.9,-34.1,1,1],['tuft',235.4,-14.3,1,0],['tuft',237.2,-11.4,.9,1],['tuft',236.9,5,1,0],
];
/** Three groups of stones in the lawn's edge, among the bushes: x, z, half width, height, turn (northGreen.ts outcrop). */
export const EAST_ROCKS:readonly {x:number;z:number;r:number;h:number;a:number}[]=[{x:225.6,z:-121.2,r:.62,h:.58,a:25},{x:227.9,z:-85.2,r:.7,h:.62,a:140},{x:228.4,z:-69.6,r:.55,h:.5,a:75}];
/** The strip's box: what stands in it goes into the strip's own mesh. */
export const inEast=(x:number,z:number)=>x>218&&x<245&&z>-132&&z<16;
