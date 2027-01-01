/** The big shoals of the sea (life/shoal.ts). LOCAL metres. */
import type {Shoal} from './life/shoal';
import {BAY} from './coveBay';
/** The shoal that keeps you company (cast.ts puts it where you go). */
export const COMPANY:Shoal={kind:'snapper',x:0,y:0,z:0,rx:4.6,rz:3.2,ry:.25,turn:.5,n:50,fill:.5,w:.85,speed:1.7,size:.50};
/** ... and a few blue ones on its other side: small bright fish over the corals, close together. */
export const BESIDE:Shoal={kind:'fusilier',x:0,y:0,z:0,rx:3.6,rz:2.8,ry:.25,turn:-.4,n:30,fill:.45,w:.7,speed:1.5,size:.42};
export const SHOALS:readonly Shoal[]=[
 // the welcome: a gold shoal that runs along the first swim and opens round you
 {kind:'snapper',x:-2.5,y:-1.4,z:-0.5,rx:5.5,rz:5,ry:.2,turn:.3,n:64,fill:.9,w:.72,speed:1.5,size:.42},
 {kind:'fusilier',x:2,y:-4.5,z:31,rx:15,rz:10,ry:.8,turn:.8,n:88,fill:.52,w:1.6,speed:2.1,size:.40},
 {kind:'fusilier',x:-20,y:-10.0,z:50,rx:5.2,rz:5.2,ry:.6,turn:0,n:96,fill:1,w:2.0,speed:1.9,size:.38},
 {kind:'snapper',x:38,y:-4.5,z:9,rx:9,rz:12,ry:1.2,turn:.2,n:54,fill:.45,w:1.2,speed:1.5,size:.40},
 // the Old Ground: two teams of eleven still play, and their fans circle over the stand
 {kind:'snapper',x:94,y:-14.2,z:146,rx:7.5,rz:4.5,ry:.5,turn:.42,n:11,fill:.9,w:1.6,speed:1.7,size:.72},{kind:'fusilier',x:100,y:-13.6,z:154,rx:8.5,rz:5,ry:.6,turn:.9,n:11,fill:.9,w:1.6,speed:1.7,size:.80},
 {kind:'snapper',x:112,y:-9.5,z:140,rx:15,rz:8,ry:1.2,turn:.42,n:90,fill:.8,w:1.6,speed:2,size:.40},
 // the canyons and the trench
 {kind:'fusilier',x:290,y:-20.5,z:114,rx:28,rz:5.5,ry:1.6,turn:.05,n:102,fill:.42,w:1.8,speed:2.6,size:.46},{kind:'snapper',x:236,y:-13.3,z:113,rx:6,rz:5,ry:.8,turn:.3,n:36,fill:1,w:1.1,speed:1.3,size:.44},
 {kind:'fusilier',x:558,y:-17,z:-120,rx:7,rz:18,ry:1.4,turn:.1,n:90,fill:.5,w:1.5,speed:2,size:.42},
 // the forest: gold in green light
 {kind:'snapper',x:504,y:-7.5,z:-452,rx:12,rz:9,ry:1.4,turn:.4,n:96,fill:.6,w:1.7,speed:1.6,size:.44},
 // one over each of the other reefs
 {kind:'snapper',x:-40,y:-1.4,z:-508,rx:7,rz:6,ry:.25,turn:0,n:46,fill:.7,w:.7,speed:1.4,size:.38},{kind:'fusilier',x:163,y:-1.4,z:-514,rx:7,rz:6,ry:.25,turn:.8,n:42,fill:.6,w:.7,speed:1.5,size:.40},{kind:'fusilier',x:412,y:-1.5,z:-288,rx:8,rz:6,ry:.25,turn:.4,n:46,fill:.7,w:.7,speed:1.5,size:.38},{kind:'snapper',x:486,y:-1.4,z:-232,rx:7,rz:6,ry:.25,turn:1.2,n:42,fill:.6,w:.7,speed:1.2,size:.38},{kind:'fusilier',x:493,y:-1.4,z:-20,rx:8,rz:7,ry:.25,turn:.2,n:46,fill:.7,w:.7,speed:1.5,size:.40},
 // the habitats: rings round the chain of the great float, a stream along the wall, guests over the boulders, small ones among the roots, the cleaners' own
 /* one great ball of fish, turning in three layers round the chain */{kind:'fusilier',x:341,y:-22.5,z:-680,rx:4.4,rz:4.4,ry:3.4,turn:0,n:120,fill:1,w:2.6,speed:2.6,size:.80},{kind:'fusilier',x:341,y:-22,z:-680,rx:6.6,rz:6.4,ry:2.6,turn:.9,n:120,fill:1,w:2.2,speed:3.0,size:.86},{kind:'snapper',x:341,y:-12,z:-680,rx:9.5,rz:9.5,ry:2.4,turn:.4,n:110,fill:.8,w:2.2,speed:2.3,size:.66},
 {kind:'fusilier',x:-841,y:-14.5,z:-198,rx:5.5,rz:24,ry:2.2,turn:.05,n:112,fill:.5,w:1.9,speed:2.4,size:.44},{kind:'snapper',x:-539,y:-8.2,z:-642,rx:10,rz:8.5,ry:1.1,turn:.3,n:84,fill:.6,w:1.6,speed:1.7,size:.42},{kind:'snapper',x:-358.5,y:-4.0,z:-42,rx:2.6,rz:2.4,ry:.5,turn:.2,n:64,fill:.9,w:.8,speed:.9,size:.24},
 {kind:'snapper',x:-879,y:-2.5,z:-677,rx:13,rz:9,ry:.35,turn:.5,n:60,fill:.5,w:.9,speed:1.6,size:.36},{kind:'fusilier',x:-164,y:-24,z:384,rx:15,rz:12.5,ry:1.6,turn:.25,n:92,fill:.55,w:1.8,speed:1.5,size:.40},{kind:'snapper',x:783,y:-7.2,z:-192,rx:6.4,rz:6,ry:1,turn:0,n:66,fill:.8,w:1.1,speed:1.4,size:.32},
 // out in the open, on the ways between the places
 {kind:'fusilier',x:52,y:-7.7,z:92,rx:14,rz:9,ry:1.4,turn:.6,n:80,fill:.6,w:1.6,speed:2.2,size:.42},{kind:'fusilier',x:372,y:-10.2,z:150,rx:18,rz:10,ry:1.6,turn:-.3,n:90,fill:.55,w:1.8,speed:2.4,size:.44},{kind:'snapper',x:160,y:-7,z:196,rx:12,rz:9,ry:1.2,turn:.2,n:64,fill:.6,w:1.5,speed:1.7,size:.44},{kind:'fusilier',x:470,y:-2.6,z:-330,rx:14,rz:10,ry:1.3,turn:1,n:80,fill:.6,w:1.6,speed:2.2,size:.42},
 // ?cove=1: two small ones over the pale sand of the south cove, off the town's beach and off the west beach
 ...(BAY?[{kind:'snapper' as const,x:-355,y:-1.9,z:-70,rx:4.2,rz:2.6,ry:.3,turn:.5,n:3,fill:.7,w:.8,speed:1.2,size:.30},{kind:'fusilier' as const,x:-401,y:-1.7,z:-82,rx:4.6,rz:2.2,ry:.25,turn:.2,n:24,fill:.7,w:.7,speed:1.3,size:.28}]:[]),
];
