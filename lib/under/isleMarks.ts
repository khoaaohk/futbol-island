/**
 * The other side of the sheet, for the sea's large map (seaChart.ts): the few places of the islands one steers by, as quiet marks (lib/town/mapSheet.ts).
 * Island metres; tests/two-maps.cjs holds each to the real place. The Point stands out in the water, so it takes the sea's tone.
 */
import {SIDES,type Quiet} from '../town/mapSheet';
export const ABOVE:readonly (Quiet&{/** it lies on water: the sea's tones */sea?:1;/** its name stays so far (m) from its middle and lies on water */off?:number})[]=[
 {id:'stadium',name:'Stadium',x:-288,z:-54,glyph:'fM0-5.2C4.4-5.2 7.2-3.2 7.2 0S4.4 5.2 0 5.2-7.2 3.2-7.2 0-4.4-5.2 0-5.2z~M-3.6-2.1H-.5V2.1H-3.6zM.5-2.1H3.6V2.1H.5z'},
 {id:'square',name:'Arcade',x:103,z:-48,glyph:'fM-2.7-4.2a2.7 2.7 0 1 1 3.7 2.5V2.2H5.8V6H-5.8V2.2H-1V-1.7A2.7 2.7 0 0 1-2.7-4.2z'},
 {id:'surf',name:'The Point',x:80,z:-430,sea:1,glyph:'fM-7.2 4.4C-3.4 4.4-1.5.6-.6-2.2.5-6 5.5-7 7.4-3.3 4.5-4.2 3.5-2.3 4.4-.5 5.2 1.2 6.6 2 7.6 2.1 6 4.2 2 5.2-1 5.2-4 5.2-6 5.1-7.2 4.4z'},
 {id:'lighthouse',name:'Lighthouse',x:343,z:68,off:27,glyph:'fM-2.9 6.4-1.9-2.8H1.9L2.9 6.4zM-2.5-6.3 0-8.2 2.5-6.3V-3.7H-2.5z'},
 {id:'cay',name:'Coral Cay',x:588,z:-153,glyph:SIDES.land.glyph},
 {id:'summit',name:'Summit Isle',x:632,z:118,glyph:'fM-7.3 5.4-1.9-5.8 1.4.3 3.2-2.4 7.3 5.4z'}];
