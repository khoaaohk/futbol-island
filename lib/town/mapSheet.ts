/**
 * One map, two sides (owner, Dec 27 2026: the island's map shows "some underwater things so people know that there are things to explore under water", the
 * underwater map "some items for the main island"; "not too much"; "both maps need to look the same, just inverse the information"). The island's map
 * (components/IslandTravelMap.tsx) and the sea's (lib/under/seaChart.ts) are one sheet of paper. What both share lies here once: how large the sheet is drawn, so
 * the same place stands at the same spot of the picture on both sides; the water and "You"; and the QUIET marks of the other world: a disc one tone darker
 * than the ground it lies on, its picture and its name in the map's cream, no line round it, the last to get a name when there is no room.
 * Pure: no React, no DOM, nothing imported (the first download and the sea's own files both read it). Island metres, x east, z south.
 * tests/two-maps.cjs holds every mark to the real place.
 */
/** The islands with the water round them, metres (HOME_BOUNDS without the surf's sea). */
export const ISLES={x:-518,z:-326,w:1390,h:634} as const;
/** A phone held sideways: the window is some 250 points high. */
export const SHORT='(max-height:500px)';
/** Screen points a metre for a window of w x h: the islands fill a wide one as ever; a narrow phone shows 420 m across, never under .70. (Before, at 390: 335 m across on the
 *  island's side, no sea in sight, and 824 m on the sea's, where names had no room.) `short`: all the islands lie in it, on both sides. */
export const sheetScale=(w:number,h:number,short=false)=>short?Math.min(w/ISLES.w,h/ISLES.h):Math.max(.7,Math.min(w/420,Math.max(w/ISLES.w,h/ISLES.h)));
/** Label size step for a frame: labels are world-sized, so a map drawn small gets bigger labels (and fewer of them). `scale` = px per
 *  world unit (IslandTravelMap). Steps, not a continuous value, so the layout is computed a handful of times at most. */
export function mapLabelScale(scale:number):number{if(!(scale>0))return 1;const want=1/scale;return want<=1.04?1:want<=1.2?1.2:want<=1.6?1.5:want<=2.1?2:2.5;}
/** Nothing on the map has a dark line round it (owner: no black strokes). A sign, and the paper a name stands on, has a cream rim and a soft shadow under it: how wide the
 *  rim is, how far down the shadow lies, how much wider it is (metres for a sign 9.5 round), its tone. One flat shape, no blur filter: a phone pays for those. */
export const PAPER={rim:1.8,down:1.9,wide:.6,shade:'#1b3247',see:.3} as const;
/** The quiet marks are so much larger than the others: quiet in tone, but they stand alone, and one has to see that there is something. */
export const QUIET_R=1.25;
/** A mark's radius at label step k, metres: every other sign of both sides. */
export const markR=(k:number)=>Math.round(950*Math.min(1.3,1+(k-1)*.3))/100;
export type Quiet={id:string;name:string;x:number;z:number;/** One-colour picture round (0,0), some 13 units wide; first a letter: s = a line, f = a filled shape; after `~` what is cut out of it. */glyph:string};
/** ?cove=1: the wood stands in the strait (lib/under/coveBay.ts WOOD). Asked when the map is drawn: this file may be read before the switch is. */
const moved=()=>!!(globalThis as {__fiCove?:unknown}).__fiCove;
/** On the island's side: what waits under water, the names of the sea's own map. */
export const BELOW:readonly Quiet[]=[
 {id:'captains-cup',name:'Captain’s Cup Wreck',x:309,z:-291,glyph:'fM-7.2 1.9 6.8-.8 4.8 4.6-4.2 6.2zM-1.3-.4-2.7-7.7 5.4-2z'},
 {id:'ray-meadow',name:'Ray Meadow',x:761,z:-62,glyph:'fM0-5.6C2.8-3.6 5.8-2.2 7.4 1.1 4.8.7 2.6 1.7.8 3.7L0 7.6-.8 3.7C-2.6 1.7-4.8.7-7.4 1.1-5.8-2.2-2.8-3.6 0-5.6z'},
 {id:'ball-crate',name:'Ball Crate Reef',x:349,z:222,glyph:'fM-6 .6H6V6.2H-6zM-4.4-.5a4.4 4.4 0 0 1 8.8 0z~M-6 2.2H6V3H-6zM-6 4H6V4.8H-6zM0-3.7 1.8-2.4 1.1-.5H-1.1L-1.8-2.4z'},
 {id:'old-ground',name:'The Old Ground',x:446,z:372,glyph:'sM-6.2 5V-4.6H6.2V5M-1.3 3.7a1.3 1.3 0 1 0 2.6 0 1.3 1.3 0 1 0-2.6 0'},
 {id:'lantern-caves',name:'Lantern Caves',x:231,z:352,glyph:'fM-6.6 5.6V-.2a6.6 6.2 0 0 1 13.2 0V5.6H3.1V.7a3.1 3.1 0 0 0-6.2 0V5.6z'},
 {id:'mangrove-roots',name:'Mangrove Roots',get x(){return moved()?544:-12;},get z(){return moved()?-27:166;},glyph:'sM0-6.6V-1.6C-3.8-1.2-6.2 1.6-6.4 6M0-1.6C3.8-1.2 6.2 1.6 6.4 6M0-1.6C-1.7.4-2.3 3-2.3 6.2M0-1.6C1.7.4 2.3 3 2.3 6.2'},
 {id:'lobster-rocks',name:'Lobster Rocks',x:-190,z:-420,glyph:'fM-1.5 7C-1.5 4.6-5.2 3.4-5.6-.6-6-4.4-3-7.2.8-6.9-1.4-4.7-1.2-2.4.5-1 .7-3.5 2.6-5.6 5.4-5.5 6.8-1.6 5 2.4 1.9 3.9L2 7z'},
 {id:'whales',name:'Whales',x:500,z:-540,glyph:'fM0 6.6C-.5 3.4-.9 1.5-4.2.1-6.4-.8-7.2-2.8-7-5c2.9-.3 5.7.6 7 3.2C1.3-4.4 4.1-5.3 7-5c.2 2.2-.6 4.2-2.8 5.1C.9 1.5.5 3.4 0 6.6z'}];
/** The tones a quiet mark takes on water and on land, and the cream of its picture and name. */
export const QUIET={sea:'#3d6a88',land:'#5a8470',cream:'#fdfaf0'} as const;
/** A picture in one colour, what is cut out of it in the tone it lies on; a part of the other kind follows after `~~`. */
export const picture=(glyph:string,ink:string,tone:string)=>glyph.split('~~').map(g=>{const [d,cut]=g.slice(1).split('~');
  return `<path d="${d}" transform="scale(.9)" ${g[0]==='s'?`fill="none" stroke="${ink}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`:`fill="${ink}"`}/>${cut?`<path d="${cut}" transform="scale(.9)" fill="${tone}"/>`:''}`;}).join('');
/** One quiet mark round (0,0): a disc 9 units round and its picture (SVG text: React sets it as it is, the sea's page too). */
export const quietMark=(glyph:string,tone:string)=>`<circle r="9" fill="${tone}"/>${picture(glyph,QUIET.cream,tone)}`;
/** The legend's sign for them, 22 units round (0,0): the mark on a piece of its own ground (the key lies on the dark blue, where a disc that quiet would be lost). */
export const onGround=(ground:string,mark:string)=>`<rect x="-11" y="-11" width="22" height="22" rx="7" fill="${ground}"/>${mark}`;
/** The two worlds: what the legend calls the quiet marks, the button that turns the sheet over to them, and one sign for both. */
export const SIDES={sea:{key:'Under water',turn:'Sea map',glyph:'sM-6.2-4.3q3.1-2.8 6.2 0t6.2 0M0-1V6M-3.2 2.9 0 6.1 3.2 2.9'},
 land:{key:'On the island',turn:'Island map',glyph:'sM-.9 6.4C-.7 3 .1.5 1-1.8M1-1.9C-1.2-5.2-4.8-5-6.6-2.3M1-1.9C.6-5.4 3-7 6-6.2M1-1.9C3.8-3.2 6.2-1.8 6.8 1M1-1.9C-1.4-2-3.2-.3-3.4 2'}} as const;
/** You are here, 28 units across: the same on both sides. */
export const YOU_MARK='<circle r="14" fill="#7b4fd6" opacity=".28"/><circle r="9" fill="#7b4fd6" stroke="#fff7db" stroke-width="2.5"/><circle r="3.2" fill="#fff7db"/>';
/** The count badge: none for one player, the number up to 9, then "9+". */
export const playerBadge=(n:number):string|null=>n<=1?null:n>9?'9+':String(n);

/** One dot round (0,0), 26 map units across, its count at its shoulder: one drawing for both sides of the map (SVG text). Nov 21 2026 (owner: "make the other players
 *  indicator not a white color, more visible on the map"): a strong colour stands apart from the teal sea, the sand and the green land. Pink since Dec 29 2026: it was violet, almost the same as "You", who stays violet, larger, with a light middle, on top. */
export function playerMark(n:number):string{const b=playerBadge(n),w=b&&b.length>1?15:11;
 return '<circle r="13" fill="#e23d86" opacity=".3"/><circle r="6.5" fill="#e23d86" stroke="#ffffff" stroke-width="2"/>'+(b?`<g transform="translate(7 -7)"><rect x="${-w/2}" y="-5.5" width="${w}" height="11" rx="5.5" fill="#8c1c4f"/><text y="3.4" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="900" style="font-family:Arial,Helvetica,sans-serif">${b}</text></g>`:'');}
/** The Current on the island's side, all round: its middle line in a few points, x, z (lib/under/currentLine.ts has the real one; the test holds this one to it). */
export const RING:readonly number[]=[-258,-507,-116,-467,66,-357,252,-450,446,-454,813,-490,1170,-467,1189,-401,1206,-414,1207,455,1202,559,1131,648,980,661,91,663,-688,661,-745,637,-823,572,-829,416,-835,-174,-783,-330,-530,-336,-454,-370];
/** Its name stands on that line, turned with it: where (metres), and by how many degrees. */
export const RING_NAME={text:'The Current',x:-46,z:-424.3,turn:30} as const;
/** A closed soft line through the middles of a chain of points. */
export function softRing(p:readonly number[]):string{const n=p.length/2,m=(i:number)=>`${(p[i%n*2]+p[(i+1)%n*2])/2} ${(p[i%n*2+1]+p[(i+1)%n*2+1])/2}`;let d='M'+m(n-1);for(let i=0;i<n;i++)d+=`Q${p[i*2]} ${p[i*2+1]} ${m(i)}`;return d+'z';}
/** The water of both sides: little waves, and three pale rings at every coast, widest first (tone of the map's palette, metres). */
export const WAVES={w:58,h:38,d:'M7 9q3-2.6 6 0t6 0M36 28q3-2.6 6 0t6 0',line:1.2,see:.42} as const,SHORE_RINGS=[['seaMid',60],['shallows',26],['foam',8.4]] as const;
/** A name longer than `most` stands on two lines, broken at the space nearest its middle. The quiet names of both sides break earlier: they are to take little room. */
export const QUIET_LINE=11,twoLines=(n:string,most=15):string[]=>{const m=n.length/2;let k=-1;if(n.length>most)for(let i=0;i<n.length;i++)if(n[i]===' '&&(k<0||Math.abs(i-m)<Math.abs(k-m)))k=i;return k<0?[n]:[n.slice(0,k),n.slice(k+1)];};
type Box=readonly number[];
/** Where the sheet lies when it opens: as wished, or the nearest place to that where the buttons, which lie on the map, cover no sign (a sign cannot step aside as a name does). All in screen
 *  points: `want` = which point of the sheet stands in the window's corner; `w`, `h` = the window, `max` = how far the sheet can go; `keep` = you, and what else has to stay in the picture: a quarter
 *  of the window from its edges, or as near to them as wished; `signs` = left, top, right, bottom on the sheet and how many points of way it is worth not to cover one; `holes` = the buttons;
 *  `show` = of these at least one stands whole and free in the picture if it can be done: the quiet marks with their names, for whoever opens the map has to see that there is another world. */
export function clearOf(want:readonly [number,number],o:{w:number;h:number;max:readonly [number,number];keep:readonly (readonly [number,number])[];signs:readonly Box[];holes:readonly Box[];show:readonly Box[]},far=170,step=10):readonly [number,number]{
 const n=far/step,row=2*n+1,cost=new Float32Array(row*row),room=(q:readonly [number,number],x:number,y:number)=>Math.min(q[0]-x,o.w-q[0]+x,q[1]-y,o.h-q[1]+y),least=o.keep.map(q=>Math.min(o.w/4,o.h/4,room(q,want[0],want[1])));
 /* from each sign and button to the positions at which they meet; it costs more the more of the sign is covered: half of one reads as a fault, a sliver does not */
 for(const s of o.signs)for(const h of o.holes){const X=s[0]-h[2]-want[0],Y=s[1]-h[3]-want[1],W=s[2]-s[0]+h[2]-h[0],H=s[3]-s[1]+h[3]-h[1],area=(s[2]-s[0])*(s[3]-s[1]);
  for(let i=Math.max(-n,Math.floor(X/step)+1);i<=n&&i*step<X+W;i++)for(let j=Math.max(-n,Math.floor(Y/step)+1);j<=n&&j*step<Y+H;j++){const a=i*step-X,b=j*step-Y,part=Math.min(a,W-a,s[2]-s[0],h[2]-h[0])*Math.min(b,H-b,s[3]-s[1],h[3]-h[1])/area;cost[(i+n)*row+j+n]+=s[4]*(.8+1.2*Math.min(1,part*2));}}
 const none=(x:number,y:number)=>o.show.some(s=>s[0]>=x&&s[1]>=y&&s[2]<=x+o.w&&s[3]<=y+o.h&&!o.holes.some(h=>s[0]-x<h[2]&&s[2]-x>h[0]&&s[1]-y<h[3]&&s[3]-y>h[1]))?0:90;
 let best=want,low=cost[n*row+n]+none(want[0],want[1]);
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const d=Math.hypot(i,j)*step,x=want[0]+i*step,y=want[1]+j*step,c=cost[(i+n)*row+j+n]+d;if(c>=low||d>far||x<0||y<0||x>o.max[0]||y>o.max[1]||o.keep.some((q,k)=>room(q,x,y)<least[k]))continue;const m=c+none(x,y);if(m<low){low=m;best=[x,y];}}
 return best;}
type Pt={x:number;z:number};
/** Turning the sheet over. `at` = the middle of the window you came from (it stays the middle); while the sea's map lies under the island's, `you` = where you swim and
 *  `back` = turns back to it, or with null closes it too. */
export const turn:{at:Pt|null;you:Pt|null;back:((at:Pt|null)=>void)|null}={at:null,you:null,back:null};
