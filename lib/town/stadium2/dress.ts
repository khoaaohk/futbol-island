// Stadium 2 dress (stadium-dress, Dec 10 2026; owner: "fix the surrounding space ... make sure they look good with the new stadium ...
// focus on memory, lag, and load times"): the block-out's flat walls broken into believable parts with GEOMETRY + VERTEX COLOUR ONLY.
// Pure (no three.js): mount.ts appends these pieces to the bowl's own merged meshes, so the dress adds 0 draws, 0 materials, 0 textures,
// 0 programs. Ground-floor pieces join 'outer' (drawn whenever the region is); anything above the concourse joins its side's tall mesh
// (hidden with it when it would block the camera: nothing floats). Gate names reuse the label atlas's existing cells (no new text).
// Not here: colliders (none added: every piece stands <= 0.6 m proud of a wall that already collides) and the land around (landscape.ts).
import {s2Params,sideDepths,worldBox,s2World,spans,s2Gates,s2Facade,outYaw,s2Corners,cornerXZ,cornerDU,cornerWallU,cornerCutT,cornerAxis,type S2Side,type WBox} from './layout';
import {s2PlazaJoints__steps,PLAZA_JOINT,S2_COURT,S2_COURT_ON,FC_WALK,WALK_JOINT,LAND_C,LAND_Y,S2_INLAY,s2WayfindParts} from './landscape';
import {groundLift} from '../elevation';
import {partTris,type Part,type LabelPart,type Group} from './parts';
import {S2N,S2N_WARM,type S2Mark} from './night';import {S2C_DRESS} from './palette';
import {s2Drain} from './standsParts';import {FACE} from './faceGate';
/** = mount.ts S2_GROUND_EPS (a box this close to the datum is built without its bottom; mount.ts imports this file). */
const S2_GROUND_EPS=.07;
/** night-N2 (NIGHT-SPEC N2): the glazing's own night mark (the panes between the lit ones: dim warm, never a black hole; entrances.ts lays
 *  the lit clusters over them) and the sills under the two upper bands: a warm line (the light falling on the ledge under each lit row).
 *  The bowl's paint() writes `night` into uv (0 by day and at Sunset). */
export const DRESS_NIGHT={pane:[S2N.window.dim,S2N_WARM] as S2Mark,sill:[.15,S2N_WARM] as S2Mark} as const;

/** The dress palette (vertex colours on the island's shared paint). GLAZE = the island's window glass (world.ts windowSources). */
export const DRESS_C={plinth:'#8d8474',pier:'#e8dfcd',glaze:'#3e5f73',glazeDark:'#365b56',coping:'#efe9dc',frame:'#244d49',cream:'#f4efe2',rib:'#cdc6b5',roofEdge:'#244d49'} as const;
/** Rhythm: a pier every BAY m along each stand face; roof ribs every RIB m. */
/** polish2-P3: the sills under the glazing bands (0.25 m ledge, 0.18 m proud), the head line over them, the panes' mullions. */
export const DRESS_SILL={h:.25,proud:.18,headH:.12,headProud:.1,mullion:.14,mullionProud:.08} as const;
/** polish2-P3 (audit A8: "GATE A" hard to read from the approach): the gate name over each corner gate, 1.3 x (was 9 x 1.125 m). */
export const GATE_NAME={w:11.7,h:1.46} as const;
/** ROUND4-Q3: the 5-a-side court's lines (the dress cream: white on the green, as a pitch's lines) and the foot of a piece standing on the
 *  plaza (the paving lies 5 cm under the datum there: the court's goals and step seats start IN it). */
export const COURT_LINE='#f4efe2';// ROUND4: move to palette.ts as courtLine
const FOOT=-.06;
export const DRESS_RHYTHM={bay:8,rib:6,pierW:1,pierProud:.35,cornerPier:6} as const;
/** sign-centre (owner Dec 14: "this mls sign needs to be more centered"): the pier rhythm is CENTRED on each side (a pier on a = 0, then
 *  every BAY m; the side's two ends close the first / last bay). The east + west sides (span 56 = 7 bays) are unchanged; the north + south
 *  (span 38) had their piers at -38 + 8k: the side's centre (its name board, its screen) fell 2 m off the nearest pier, the board's one end on a
 *  pier, the other mid-bay, and a 4 m blank strip at one end. false = that old rhythm (one switch). */
export const S2_PIERS_CENTRED=true;
/** The pier line along a side: both ends (-span, span) + the rhythm's piers between (dress.ts piers / panes / mullions, entrances.ts windows). */
export function s2PierLine(span:number):number[]{const B=DRESS_RHYTHM.bay,out:number[]=[];
 if(!S2_PIERS_CENTRED){for(let a=-span;a<=span+1e-6;a+=B)out.push(a);return out;}
 out.push(-span);for(let k=Math.ceil((-span+1e-6)/B);k*B<span-1e-6;k++)out.push(k*B);out.push(span);return out;}
/** ROUND3-R3 (audit #6, R-17 / A-14: the train arrives at the WEST side and sees no stadium name): the WEST NAME BOARD over the West Gate,
 *  a cream box (`proud` m off the wall: in front of the piers) round a dark panel, between the upper glazing band (13.8) and the top band
 *  (18.4), local heights h0..h1. `sign` = where the MLS GO lock-up goes: the Main Entrance fascia's own material and canvas (mount.ts
 *  fascia, 26 x 4.4) on a second quad at the same aspect, 12 m wide (ROUND3-R3.md: the merge line in mount.ts; 0 draws: one merged geometry). */
export const WEST_BOARD={a:6.55,h0:14.6,h1:17.6,proud:.5,panel:{a:6.2,h0:14.95,h1:17.25,proud:.53},sign:{w:12,h:12*4.4/26,hc:16.1,proud:.56}} as const;
/** The west board's sign quad in world terms (mount.ts: PlaneGeometry(w, h).rotateY(yaw).translate(x, y, z), merged with the fascia's). */
export function s2WestBoardSign(){const P=s2Params(),s=P.sides.find(q=>q.id==='west')!,B=WEST_BOARD.sign,c=s2World(s,s.wall+B.proud,0,B.hc);return {x:c.x,y:c.y,z:c.z,w:B.w,h:B.h,yaw:outYaw(s)};}


/* ---- week-W3 (WEEK-AUDIT-DEC14 fix 6 / T1, owner principle: everything teaches football): THE LAWS OF THE GAME WALK -------------------
   The north, west and south facades (about 600 m of the same bay with nothing at eye level) carry one board per Law of the Game (IFAB's
   17 Laws, in order) plus a title board where the walk starts (the north side's east end, coming round from the Main Entrance by Gate A):
   north (east -> west) title + Laws 1-5, west (north -> south) Laws 6-11, south (west -> east) Laws 12-17. Each board sits on a BAY CENTRE
   between two piers at a child's eye height (0.92-1.98 m), on the bays that carry the facade's MLS GO band marks above (north / south: every
   other bay from the centre, +-4 / +-20 / +-35, mount.ts bandMarkAs) and every other bay on the west (+-12 / +-28 / +-44, the West Gate
   in the middle): symmetric about each side's centre line. A board = a cream frame round a black face, the Law's NUMBER (yellow block
   digits) and a PICTOGRAM, all flat vertex-coloured quads on the dress paint (+0 draws / materials / textures / programs); no atlas cell
   was free (the label atlas's 8 rows are full: 6 names + 2 mark rows): the Law's NAME is ready as label quads (s2LawLabels) behind
   S2_LAW_WORDS for when the atlas owner adds the rows (WEEK-W3.md). Over each board, under the ground glazing's sill, a slim WASHER
   fitting whose underside glows warm at night (the night patch: no light); its pool on the walk is the land's glow-spot batch
   (nightOutside.ts S2_PERIM_POOLS). Paid for by the facade's buried faces (piers: one box, not two; their tops in the coping). */
/** The 17 Laws (IFAB Laws of the Game: number, official name) + the board's words (<= 5 words a 9-year-old can read) + its pictogram. */
export const LAWS_OF_THE_GAME=[
 {n:1,name:'The Field of Play',words:'THE FIELD OF PLAY',pic:'field'},
 {n:2,name:'The Ball',words:'THE BALL',pic:'ball'},
 {n:3,name:'The Players',words:'THE PLAYERS',pic:'players'},
 {n:4,name:"The Players' Equipment",words:"THE PLAYERS' EQUIPMENT",pic:'kit'},
 {n:5,name:'The Referee',words:'THE REFEREE',pic:'referee'},
 {n:6,name:'The Other Match Officials',words:'THE OTHER MATCH OFFICIALS',pic:'flag'},
 {n:7,name:'The Duration of the Match',words:'HOW LONG A MATCH LASTS',pic:'clock'},
 {n:8,name:'The Start and Restart of Play',words:'START AND RESTART OF PLAY',pic:'kickoff'},
 {n:9,name:'The Ball In and Out of Play',words:'IS THE BALL IN PLAY?',pic:'inout'},
 {n:10,name:'Determining the Outcome of a Match',words:'HOW A MATCH IS WON',pic:'goal'},
 {n:11,name:'Offside',words:'OFFSIDE',pic:'offside'},
 {n:12,name:'Fouls and Misconduct',words:'FOULS AND MISCONDUCT',pic:'cards'},
 {n:13,name:'Free Kicks',words:'FREE KICKS',pic:'wall'},
 {n:14,name:'The Penalty Kick',words:'THE PENALTY KICK',pic:'penalty'},
 {n:15,name:'The Throw-in',words:'THE THROW-IN',pic:'throw'},
 {n:16,name:'The Goal Kick',words:'THE GOAL KICK',pic:'goalkick'},
 {n:17,name:'The Corner Kick',words:'THE CORNER KICK',pic:'corner'},
] as const;
/** The title board (n 0): where the walk starts. */
export const LAW_TITLE={n:0,name:'The Laws of the Game',words:'THE 17 LAWS OF THE GAME',pic:'book'} as const;
/** The bays (side-local a, the walk's order on each side) and the board's shape (m; side-local a / h / proud from the wall line). */
export const LAW_WALK={north:[35,20,4,-4,-20,-35],west:[-44,-28,-12,12,28,44],south:[-35,-20,-4,4,20,35]} as const;
/* night-D (NIGHT-C: "the boards are small on the phone: 25-45 px"): the board uses ALL the height the bay gives (the base course's top
   is 0.85, the washer under the sill starts at 1.99) and is wider (3.4 m of the 7 m between the piers); the content band fills the face:
   number + pictogram 1.30x (0.74 -> 0.965 m tall). Only sizes changed: +0 triangles a Law board. */
export const LAW_BOARD={w:3.4,h0:.88,h1:1.985,frame:.04,face:.06,inset:.05,ink:.08,over:.095,
 /** the content band (number + pictogram): the whole face while the words are off; the upper part when they are on */
 band:{full:[.95,1.915] as const,words:[1.3,1.9] as const},digit:{w:.27,t:.07,gap:.07,u0:-1.41},pic:{u:.68,w:1.36},
 /** the words strip (8 : 1 = the label atlas's cell) */words:{hc:1.12,w:2.72,h:.34},
 /** the washer fitting under the sill (the sill's front face bottom is 2.05) */light:{w:2.2,h0:1.99,h1:2.05,proud:.14}} as const;
/** the pictograms are drawn for a 0.74 m band (lawPic's metres): scaled by the band's height / 0.74 */
const LAW_PIC_K=(LAW_BOARD.band.full[1]-LAW_BOARD.band.full[0])/.74;
/** The Law's name on the board as label quads: OFF until the label atlas has rows for them (WEEK-W3.md: the atlas owner's edit). */
export const S2_LAW_WORDS=false;
/* night-E (coordinator: the boards read as small BLACK boxes low on the wall, like vents): a light TEACHING board in the ring's tactics
   boards' look: a slim dark frame (inkDeep, the tactics boards' frame tone), a cream face, the number in the sign ink (dark green), the pictogram in
   colour with its cream strokes drawn dark (lawPicC). Colours only: +0 triangles / materials. */
export const LAW_C={frame:'#1d2b2a'/* S2C.inkDeep */,face:'#f4efe2',digit:'#244d49'/* S2C.ink */,gold:'#e09a1c',cream:'#f4efe2',field:'#2e8048',green:'#5fbf4e',blue:'#3f8fd0',yellow:'#f2c230',red:'#d9483b',ink:'#161a19',light:'#fffbe8'} as const;// week-W3: move to palette.ts as law* roles
/** night: the boards lit (own colour, the indoor wall level) and the washers' undersides (warm lit) */
export const LAW_NIGHT={board:[S2N.indoor.wall,1000] as S2Mark,washer:[S2N.window.lit,S2N_WARM] as S2Mark} as const;
export type LawBoard={n:number;name:string;words:string;pic:string;side:'north'|'west'|'south';a:number;x:number;y:number;z:number;yaw:number;nx:number;nz:number};
/** Every board in walk order (title first), world centre of its face (at the board's mid height) and outward normal. */
export function s2LawBoards():LawBoard[]{const P=s2Params(),out:LawBoard[]=[],list=[LAW_TITLE,...LAWS_OF_THE_GAME];let i=0;
 for(const id of ['north','west','south'] as const){const s=P.sides.find(q=>q.id===id)!;for(const a of LAW_WALK[id]){const L=list[i++],c=s2World(s,s.wall+LAW_BOARD.face,a,(LAW_BOARD.h0+LAW_BOARD.h1)/2),o=s2World(s,s.wall+LAW_BOARD.face+1,a,0),m=s2World(s,s.wall+LAW_BOARD.face,a,0);
  out.push({n:L.n,name:L.name,words:L.words,pic:L.pic,side:id,a,x:c.x,y:c.y,z:c.z,yaw:outYaw(s),nx:o.x-m.x,nz:o.z-m.z});}}
 return out;}
/** The Law's words as label quads (mount.ts buildLabels: the text = the atlas cell) */
export function s2LawLabels():LabelPart[]{const B=LAW_BOARD.words;return s2LawBoards().map(b=>{const c=[b.x+b.nx*(LAW_BOARD.ink-LAW_BOARD.face),b.z+b.nz*(LAW_BOARD.ink-LAW_BOARD.face)];
 return {kind:'label',text:b.n?'LAW '+b.n+'  '+b.words:b.words,x:c[0],y:s2Params().baseY+B.hc,z:c[1],w:B.w,h:B.h,yaw:b.yaw};});}
/** Block digits (7 segments, the two upright pairs merged into one bar when both are lit): rects in the digit's box (0..1 x 0..1). */
const SEG:Record<string,string>={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg'};
function digitRects(ch:string,t:number,w:number,h:number):[number,number,number,number][]{const S=SEG[ch],r:[number,number,number,number][]=[],has=(k:string)=>S.includes(k),m=h/2;
 if(has('a'))r.push([0,w,h-t,h]);if(has('g'))r.push([0,w,m-t/2,m+t/2]);if(has('d'))r.push([0,w,0,t]);
 for(const [up,lo,u0] of [['f','e',0],['b','c',w-t]] as const){if(has(up)&&has(lo))r.push([u0,u0+t,0,h]);else if(has(up))r.push([u0,u0+t,m,h]);else if(has(lo))r.push([u0,u0+t,0,m]);}
 return r;}
/** A pictogram: flat shapes in metres round the picture's centre (u right as the viewer sees it, v up), each on a layer (0 = on the face, 1 = over a layer-0 shape). */
type Shape={c:string;layer:0|1;tri:[number,number][]};
function lawPic(pic:string,W:number,H:number):Shape[]{const out:Shape[]=[],C=LAW_C;
 const R=(u0:number,u1:number,v0:number,v1:number,c:string,layer:0|1=0)=>out.push({c,layer,tri:[[u0,v0],[u1,v0],[u1,v1],[u0,v0],[u1,v1],[u0,v1]]});
 const T3=(a:[number,number],b:[number,number],c2:[number,number],c:string,layer:0|1=0)=>out.push({c,layer,tri:[a,b,c2]});
 const ngon=(u:number,v:number,r:number,n:number,c:string,layer:0|1=0,rot=0)=>{const p=Array.from({length:n},(_,k)=>[u+r*Math.cos(rot+k/n*Math.PI*2),v+r*Math.sin(rot+k/n*Math.PI*2)] as [number,number]);const tri:[number,number][]=[];for(let k=1;k+1<n;k++)tri.push(p[0],p[k],p[k+1]);out.push({c,layer,tri});};
 const ring=(u:number,v:number,r:number,t:number,n:number,c:string,layer:0|1=0,k0=0,k1=n,rot=0)=>{const tri:[number,number][]=[];for(let k=k0;k<k1;k++){const a=rot+k/n*Math.PI*2,b=rot+(k+1)/n*Math.PI*2,P=(rr:number,x:number):[number,number]=>[u+rr*Math.cos(x),v+rr*Math.sin(x)];tri.push(P(r-t,a),P(r,a),P(r,b),P(r-t,a),P(r,b),P(r-t,b));}out.push({c,layer,tri});};
 /* every shape adds an EVEN number of triangles (the coplanar sweep reads a mesh piece two triangles at a time: a pair must stay in one shape) */
 const diamond=(u:number,v:number,ru:number,rv:number,c:string,layer:0|1=0)=>out.push({c,layer,tri:[[u,v-rv],[u+ru,v],[u,v+rv],[u,v-rv],[u,v+rv],[u-ru,v]]});void T3;
 const fig=(u:number,v:number,s:number,c:string,layer:0|1=0)=>{R(u-.045*s,u+.045*s,v-.2*s,v+.07*s,c,layer);R(u-.035*s,u+.035*s,v+.1*s,v+.17*s,c,layer);};// body (+ legs) and head
 const ball=(u:number,v:number,r:number,layer:0|1=0)=>{ngon(u,v,r,6,C.cream,layer,Math.PI/6);};
 const goal=(u:number,v:number,w:number,h:number,c:string=C.cream)=>{const t=.035;R(u-w/2,u-w/2+t,v,v+h,c);R(u+w/2-t,u+w/2,v,v+h,c);R(u-w/2,u+w/2,v+h-t,v+h,c);};
 const h=H/2,w=W/2;
 switch(pic){
  case 'field':R(-w+.02,w-.02,-h+.02,h-.02,C.field);R(-.012,.012,-h+.02,h-.02,C.cream,1);ring(0,0,.11,.024,6,C.cream,1,0,6,Math.PI/6);R(-w+.02,-w+.1,-.09,.09,C.cream,1);R(w-.1,w-.02,-.09,.09,C.cream,1);break;
  case 'ball':ngon(0,0,h-.02,8,C.cream,0,Math.PI/8);ngon(0,0,.08,6,C.ink,1,Math.PI/2);break;
  case 'players':for(const [u,c] of [[-.36,C.green],[-.12,C.green],[.12,C.blue],[.36,C.blue]] as const)fig(u,-.02,1.05,c);break;
  case 'kit':R(-.38,-.06,-h+.02,.1,C.green);R(-.48,.04,.02,.14,C.green);R(.1,.3,-h+.02,-.1,C.cream);R(.3,.44,-h+.02,-.14,C.cream);R(.16,.26,-.06,.2,C.yellow);break;
  case 'referee':fig(-.12,-.02,1.1,C.yellow);R(-.07,.13,.04,.1,C.yellow);R(.13,.21,.02,.09,C.cream);R(.22,.34,-.2,-.04,C.red);break;
  case 'flag':R(-.3,-.27,-h+.02,h-.02,C.cream);R(-.27,.03,.03,h-.02,C.yellow);R(-.12,.03,.03,.12,C.red,1);fig(.26,-.02,1.05,C.yellow);break;
  case 'clock':ngon(0,0,h-.02,8,C.cream,0,Math.PI/8);R(-.012,.012,0,.16,C.ink,1);R(-.012,.12,-.012,.012,C.ink,1);break;
  case 'kickoff':R(-.012,.012,-h+.02,h-.02,C.cream);ring(0,0,h-.02,.03,8,C.cream,0,0,8,Math.PI/8);ball(0,0,.06);break;
  case 'inout':R(-w+.04,-.04,-h+.02,h-.02,C.field);R(-.04,0,-h+.02,h-.02,C.cream);ball(.2,0,.12);diamond(.42,0,.05,.06,C.yellow);break;
  case 'goal':goal(0,-h+.02,.62,.4);ball(.1,-.08,.1);break;
  case 'offside':fig(-.36,-.02,1,C.green);fig(-.02,-.02,1,C.blue);for(const v of [-.2,-.04,.12])R(.07,.095,v,v+.1,C.yellow);fig(.28,-.02,1,C.green);break;
  case 'cards':out.push({c:C.yellow,layer:0,tri:[[-.3,-.2],[-.06,-.16],[-.12,.2],[-.3,-.2],[-.12,.2],[-.36,.16]]});out.push({c:C.red,layer:0,tri:[[.06,-.16],[.3,-.2],[.36,.16],[.06,-.16],[.36,.16],[.12,.2]]});break;
  case 'wall':for(const u of [-.3,-.18,-.06])fig(u,-.02,1.05,C.blue);ball(.3,-.16,.06);break;
  case 'penalty':goal(0,-.08,.64,.3);fig(0,-.04,.75,C.yellow);R(-.03,.03,-h+.02,-h+.06,C.cream);ball(.24,-.17,.05);break;
  case 'throw':R(-w+.04,-.3,-h+.02,h-.02,C.field);R(-.3,-.27,-h+.02,h-.02,C.cream);fig(.02,-.06,1,C.green);R(-.04,-.01,.06,.17,C.green);R(.05,.08,.06,.17,C.green);ball(.02,.19,.05);break;
  case 'goalkick':goal(-.2,-.08,.36,.26);R(-.44,.2,-.12,-.09,C.cream);R(.17,.2,-.12,.22,C.cream);ball(-.02,-.2,.05);diamond(.09,-.2,.05,.06,C.yellow);break;
  case 'corner':R(-.36,w-.06,-h+.02,-h+.05,C.cream);R(-.36,-.33,-h+.02,h-.02,C.cream);R(-.34,-.32,.02,h-.02,C.cream);R(-.32,-.15,.1,h-.02,C.yellow);ring(-.36,-h+.02,.16,.03,12,C.cream,0,0,3);ball(-.16,-.1,.05);break;
  case 'book':T3([-.4,-.16],[-.02,-.2],[-.02,.2],C.cream);T3([-.4,-.16],[-.02,.2],[-.4,.24],C.cream);T3([.02,-.2],[.4,-.16],[.4,.24],C.cream);T3([.02,-.2],[.4,.24],[.02,.2],C.cream);
   for(const v of [.1,0,-.1]){R(-.34,-.08,v,v+.025,C.ink,1);R(.08,.34,v,v+.025,C.ink,1);}break;}
 return out;}
/** night-E: the space between the number and the pictogram (m) */
export const LAW_GAP=.32;
/** night-E: the pictograms were drawn for a black face: on the cream face their cream strokes (layer 0) are drawn dark, the dark details
 *  over them (layer 1) cream, and yellow a deeper gold (yellow on cream did not read); cream over a coloured shape (the field's lines) stays. */
export function lawPicC(c:string,layer:0|1):string{if(layer===0){if(c===LAW_C.cream)return LAW_C.ink;if(c===LAW_C.yellow)return LAW_C.gold;return c;}return c===LAW_C.ink?LAW_C.cream:c;}
/** The boards + washers as paint pieces (one mesh piece per colour and layer: few parts, 'outer' group). */
export function s2LawParts():Part[]{const P=s2Params(),B=LAW_BOARD,acc=new Map<string,{c:string;night:S2Mark;pos:number[]}>();
 const put=(key:string,c:string,night:S2Mark,tri:number[][])=>{let e=acc.get(key);if(!e){e={c,night,pos:[]};acc.set(key,e);}for(const v of tri)e.pos.push(...v);};
 for(const b of s2LawBoards()){const s=P.sides.find(q=>q.id===b.side)!,o0=s2World(s,s.wall,b.a,0),o1=s2World(s,s.wall,b.a+1,0),out=[b.nx,b.nz];
  /* the viewer's right (facing the wall from the walk, looking along -out) = (-out) x up = (nz, -nx) in xz; as side-local a: its sign along
     the side's a axis. night-C: was out x up = the viewer's LEFT: every number + pictogram came out mirrored (number right, picture left). */
  const rs=Math.sign(out[1]*(o1.x-o0.x)-out[0]*(o1.z-o0.z))||1;
  const V=(u:number,hh:number,d:number)=>{const p=s2World(s,s.wall+d,b.a+rs*u,hh);return [p.x,P.baseY+hh,p.z];};
  /* a face toward the walk: wound so its normal points out (front-facing from the walk) */
  const quad=(u0:number,u1:number,h0:number,h1:number,d:number)=>{const q=[V(u0,h0,d),V(u1,h0,d),V(u1,h1,d),V(u0,h1,d)],e1=[q[1][0]-q[0][0],q[1][2]-q[0][2]],e2=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]];
   const nx=e1[1]*e2[1]-0,nz=-(e1[0]*e2[1]);/* (e1 x e2) for e1 horizontal: x = e1z*e2y, z = -e1x*e2y */const flip=nx*out[0]+nz*out[1]<0;return (flip?[0,2,1,0,3,2]:[0,1,2,0,2,3]).map(i=>q[i]);};
  const flat=(tri:[number,number][],d:number)=>{/* triangles in (u, h): wound to face out */const outT:number[][]=[];for(let i=0;i+2<tri.length;i+=3){let t=[tri[i],tri[i+1],tri[i+2]];
    const cr=(t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]);/* counter-clockwise in (u right, h up) = facing the viewer */if(cr<0)t=[t[0],t[2],t[1]];for(const [u,hh] of t)outT.push(V(u,hh,d));}return outT;};
  const W2=B.w/2,BN=LAW_NIGHT.board;
  put('frame',LAW_C.frame,BN,quad(-W2,W2,B.h0,B.h1,B.frame));put('face',LAW_C.face,BN,quad(-W2+B.inset,W2-B.inset,B.h0+B.inset,B.h1-B.inset,B.face));
  const [v0,v1]=S2_LAW_WORDS?B.band.words:B.band.full,Hc=v1-v0,D=B.digit,str=String(b.n),K=LAW_PIC_K,shapes=lawPic(b.pic,B.pic.w/K,Hc/K);
  /* night-E (owner's standard: centred): the number + pictogram GROUP is centred on the board (was: the number right-aligned in a fixed
     two-digit column, so Laws 1-9 sat off-centre with a gap on their left). Group = the number's width + LAW_GAP + the pictogram's drawn width. */
  const dw=D.w*Hc/.6,dt=D.t*Hc/.6,dg=D.gap*Hc/.6,Ht=Hc*.7,tw=D.w*Ht/.6,tt=D.t*Ht/.6,tg=D.gap*Ht/.6,
   glyph:[string,number][]=b.n?[...str].map(ch=>[ch,dw] as [string,number]):[['1',tt],['-',tw*.7],['1',tt],['7',tw]],gap=b.n?dg:tg,
   nw=glyph.reduce((n,[,w])=>n+w,0)+gap*(glyph.length-1),pu=shapes.flatMap(sh=>sh.tri.map(([u])=>u*K)),p0=Math.min(...pu),p1=Math.max(...pu),
   /* the number's DRAWN extent (a "1" is one bar at its box's right): its leading blank (lead) is left out of the group */
   lead=b.n?dw-(glyph[0][0]==='1'?dt:dw):0,vis=nw-lead,left=-(vis+LAW_GAP+p1-p0)/2-lead;
  const rect=(a0:number,a1:number,y0:number,y1:number)=>put('digit',LAW_C.digit,BN,flat([[a0,y0],[a1,y0],[a1,y1],[a0,y0],[a1,y1],[a0,y1]],B.ink));
  if(b.n)glyph.forEach(([ch],k)=>{const ux=left+k*(dw+dg);for(const [a0,a1,y0,y1] of digitRects(ch,dt,dw,Hc))rect(ux+a0,ux+a1,v0+y0,v0+y1);});
  else{/* night-D (NIGHT-C: the title showed "17" and read like a second Law 17): the title board reads "1-17" (the walk = Laws 1 to 17)
    in smaller block digits, a dash between, beside the rule-book pictogram. +4 triangles (title only). */
   const y0=v0+(Hc-Ht)/2;let ux=left;
   for(const [ch,w] of glyph){if(ch==='-')rect(ux,ux+w,y0+Ht/2-tt/2,y0+Ht/2+tt/2);else for(const [a0,a1,ya,yb] of digitRects(ch,tt,ch==='1'?tt:tw,Ht))rect(ux+a0,ux+a1,y0+ya,y0+yb);ux+=w+tg;}}
  const pc=left+nw+LAW_GAP-p0,pv=(v0+v1)/2;/* left + nw = the number's right edge (every last glyph fills its box's right) */for(const sh of shapes){const c=lawPicC(sh.c,sh.layer);put('pic'+c+sh.layer,c,BN,flat(sh.tri.map(([u,v])=>[pc+u*K,pv+v*K] as [number,number]),sh.layer?B.over:B.ink));}
  /* the washer: a slim fitting under the sill, its front (cream) and its lit underside */
  const L=B.light;put('washer-front',LAW_C.cream,[0,0],quad(-L.w/2,L.w/2,L.h0,L.h1,L.proud));
  {const q=[V(-L.w/2,L.h0,0),V(L.w/2,L.h0,0),V(L.w/2,L.h0,L.proud),V(-L.w/2,L.h0,L.proud)],e1=[q[1][0]-q[0][0],q[1][1]-q[0][1],q[1][2]-q[0][2]],e2=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]],ny=e1[2]*e2[0]-e1[0]*e2[2];
   put('washer',LAW_C.light,LAW_NIGHT.washer,(ny>0?[0,2,1,0,3,2]:[0,1,2,0,2,3]).map(i=>q[i]));}}
 const parts:Part[]=[];for(const e of acc.values())parts.push((e.night[0]>0?{kind:'mesh',group:'outer',far:false,c:e.c,pos:e.pos,id:'dress',night:e.night}:{kind:'mesh',group:'outer',far:false,c:e.c,pos:e.pos,id:'dress'}) as Part);
 /* night-B (build pictures: no board seen on any side): the face winding came out INTO the wall (the quad helper's cross product has both
    signs swapped; the pictogram rule likewise), so the single-sided paint culled every front from outside. Any triangle whose normal points
    into the wall (dot with its board's outward normal < -0.5) is turned to face out; tops / undersides / sides are left as built. */
 {const BS=s2LawBoards();for(const p of parts){const q=(p as {pos?:number[]}).pos;if(!q)continue;for(let k=0;k+8<q.length;k+=9){const ux=q[k+3]-q[k],uy=q[k+4]-q[k+1],uz=q[k+5]-q[k+2],vx=q[k+6]-q[k],vy=q[k+7]-q[k+1],vz=q[k+8]-q[k+2];
  const nx=uy*vz-uz*vy,nz=ux*vy-uy*vx,l=Math.hypot(nx,uz*vx-ux*vz,nz)||1,cx=(q[k]+q[k+3]+q[k+6])/3,cz=(q[k+2]+q[k+5]+q[k+8])/3;let b=BS[0],bd=1e9;for(const c of BS){const d=Math.hypot(c.x-cx,c.z-cz);if(d<bd){bd=d;b=c;}}
  if((nx*b.nx+nz*b.nz)/l<-.5)for(let e=0;e<3;e++){const t=q[k+3+e];q[k+3+e]=q[k+6+e];q[k+6+e]=t;}}}}
 return parts;}

export function s2Dress():{parts:Part[];labels:LabelPart[]}{return s2Drain(s2Dress__steps());}
/** w2b: the same build as a generator (yields per side and between its numbered blocks): identical output. */
export function* s2Dress__steps():Generator<void,{parts:Part[];labels:LabelPart[]},unknown>{
 const P=s2Params(),parts:Part[]=[],labels:LabelPart[]=[],C=DRESS_C,R=DRESS_RHYTHM,top=P.outer.top,floor=P.concourse.top,face1=!FACE.m;/* false with ?shore=1: the outside is face.ts's, so no piers, glass rows, sills and mullions here */
 const box=(group:Group,b:WBox,c:string,far=false)=>{if(b.w>1e-3&&b.d>1e-3&&b.y1-b.y0>1e-3)parts.push({kind:'box',group,far,box:b,c,id:'dress'});};
 // a piece on the face of side s: proud p (from the wall line out), along a0..a1, local heights h0..h1; split at the concourse line so
 // the part above it hides with the side's tall mesh
 /* ROUND4-Q3 (spec R3 / Q3-12: "a box that stands against a wall does not emit its hidden back face"): a piece on a wall is built as a
    FIVE-sided box (its front, top, two ends and, off the ground, its underside): the face on the wall line was never seen and lay in the
    wall's own plane (the offline scan's 14 + 9 + 8 + 9 coplanar pairs a side). -2 triangles a box; the bottom is left out at the ground
    as mount.ts noBottom does for a box (S2_GROUND_EPS). Same vertex paint and flat normals as the box (mount.ts pieceGeometry). */
 const wallBox=(group:Group,s:S2Side,d0:number,d1:number,a0:number,a1:number,h0:number,h1:number,c:string,far=false,noTop=false)=>{if(d1-d0<=1e-3||a1-a0<=1e-3||h1-h0<=1e-3)return;
  const W=(d:number,a:number,h:number)=>{const p=s2World(s,d,a,h);return [p.x,P.baseY+h,p.z];},o0=s2World(s,d0,a0,h0),o1=s2World(s,d0+1,a0,h0),o2=s2World(s,d0,a0+1,h0);
  const out=[o1.x-o0.x,0,o1.z-o0.z],al=[o2.x-o0.x,0,o2.z-o0.z],pos:number[]=[];
  const q=(v:number[][],n:readonly number[])=>{const e1=[v[1][0]-v[0][0],v[1][1]-v[0][1],v[1][2]-v[0][2]],e2=[v[2][0]-v[0][0],v[2][1]-v[0][1],v[2][2]-v[0][2]],nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
   for(const i of (nn[0]*n[0]+nn[1]*n[1]+nn[2]*n[2]<0?[0,2,1,0,3,2]:[0,1,2,0,2,3]))pos.push(...v[i]);};
  q([W(d1,a0,h0),W(d1,a1,h0),W(d1,a1,h1),W(d1,a0,h1)],out);// front
  if(!noTop)q([W(d0,a0,h1),W(d1,a0,h1),W(d1,a1,h1),W(d0,a1,h1)],[0,1,0]);// top (week-W3: not where it is buried in the coping)
  if(h0>S2_GROUND_EPS)q([W(d0,a0,h0),W(d0,a1,h0),W(d1,a1,h0),W(d1,a0,h0)],[0,-1,0]);// underside (off the ground only)
  q([W(d0,a0,h0),W(d1,a0,h0),W(d1,a0,h1),W(d0,a0,h1)],[-al[0],0,-al[2]]);q([W(d0,a1,h0),W(d0,a1,h1),W(d1,a1,h1),W(d1,a1,h0)],al);// the two ends
  parts.push({kind:'mesh',group,far,c,pos,id:'dress'} as Part);};
 /* week-W3 (pays for the Laws of the Game boards): the split at the concourse line made TWO boxes in the SAME group ('outer' both sides
    since stadium-shape), with a buried top + underside between them and the front / ends drawn twice: one box now (-10 triangles a piece
    that crosses the line; the same faces seen) */
 const face=(s:S2Side,p0:number,p1:number,a0:number,a1:number,h0:number,h1:number,c:string,far=false,noTop=false)=>wallBox('outer',s,s.wall+p0,s.wall+p1,a0,a1,h0,h1,c,far,noTop);
 /* stadium-shape (the roofs' and stand ends' triangles pay for the corners): a glazing band 5 cm proud shows only its face: ONE quad
    (2 triangles) at the proud line instead of a 12-triangle box */
 const pane=(s:S2Side,p:number,a0:number,a1:number,h0:number,h1:number,c:string)=>{const g:Group=h1<=floor+1e-6?'outer':s.id as Group,q=[[a0,h0],[a1,h0],[a1,h1],[a0,h1]].map(([a,h])=>s2World(s,s.wall+p,a,h));
  const o=s2World(s,s.wall+p+1,(a0+a1)/2,h0),m=s2World(s,s.wall+p,(a0+a1)/2,h0),e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z];
  const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],flip=n[0]*(o.x-m.x)+n[2]*(o.z-m.z)<0,v=(i:number)=>[q[i].x,q[i].y,q[i].z],order=flip?[0,2,1,0,3,2]:[0,1,2,0,2,3];
  parts.push({kind:'mesh',group:g,far:false,c,pos:order.flatMap(v),id:'dress',night:DRESS_NIGHT.pane} as Part);};
 const fac=s2Facade(),signHalf=fac.frame.w/2+.6,signLo=fac.frame.y-fac.frame.h/2-P.baseY-.6;
 for(const s of P.sides){yield;const D=sideDepths(s),east=s.id==='east',cuts=s.passages.map(p=>[p.a-p.half,p.a+p.half] as const),
   storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1),Math.max(st.a0,st.a1)] as const),inCut=(a:number,list:readonly (readonly [number,number])[],pad=0)=>list.some(([c0,c1])=>a>c0-pad&&a<c1+pad);
  // 1. BASE COURSE: a darker plinth along the ground floor (round the passages and the store recesses)
  for(const [a0,a1] of spans(-s.span,s.span,[...cuts,...storeCuts]))face(s,0,.22,a0,a1,0,.85,C.plinth);
  // 2. PIERS on a regular rhythm, full height; on the entrance face they stop at the concourse where the sign / partner frames hang
  const piers=s2PierLine(s.span);/* sign-centre */
  if(face1)for(const a of piers){if(inCut(a,cuts,1)||Math.abs(Math.abs(a)-s.span)<1e-6)continue;/* stadium-shape: none on the stand's ends (the corner's facade carries on) */const h0=inCut(a,storeCuts,.6)?P.store.sign.h1+.3:0,h1=east&&Math.abs(a)<signHalf+4.5?floor:top;
   face(s,0,R.pierProud,a-R.pierW/2,a+R.pierW/2,h0,h1,C.pier,false,h1>=top-1e-6/* week-W3: a full-height pier's top is buried in the coping (.5 proud, from top - .1) */);}
  // 3. GLAZING BANDS between the piers (the island's window colour): ground floor (not on the store recesses / passages), the upper
  //    concourse (not on the entrance face: the partner frames), and the light gap under the roof on every face
  if(face1)for(let k=0;k+1<piers.length;k++){const a0=piers[k]+R.pierW/2+.35,a1=piers[k+1]-R.pierW/2-.35,mid=(a0+a1)/2;
   if(!inCut(mid,[...cuts,...storeCuts],R.bay/2))pane(s,.05,a0,a1,2.3,5.9,C.glaze);
   if(!east)pane(s,.05,a0,a1,11.6,13.8,C.glazeDark);
   pane(s,.05,a0,a1,18.4,21.4,C.glaze);// above the sign's frame (its top is 18.35 on the entrance face)
  }
  // 4. CORNICE: a coping proud of the wall at the outer block's top, the length of the stand
  face(s,0,.5,-s.span,s.span,top-.1,top+.1+P.outer.parapet,C.coping);/* stadium-shape2: the rim walk's outer parapet (was 0.5 m over the rim) *//* stadium-shape: ends at the corners (their coping continues it) */
  // 5. (stadium-shape: no roof: its edge fascia, accent stripe and ribs went with it)
  // 6. PASSAGES (Main Entrance, West Gate): a portal frame (two pylons + head), a cantilevered canopy above the name, tie rods
  for(const p of s.passages){const T='outer' as Group,ph=p.h,cw=p.half+1.5,depth=east?5:3.5,cy=east?8.8:8.2;
   for(const sg of [-1,1]){face(s,0,.6,sg*(p.half+.25),sg*(p.half+1.15),0,ph+1.2,C.pier);face(s,.6,.66,sg*(p.half+.35),sg*(p.half+1.05),.9,ph+.8,s.accent,true);}
   face(s,0,.6,-p.half-1.15,p.half+1.15,ph+.2,ph+1.2,C.pier);
   wallBox(T,s,s.wall,s.wall+depth,-cw,cw,cy,cy+.35,S2C_DRESS.signBlack);/* round4-merge (owner Dec 13): the canopy black (its lit soffit + cream front edge stay) */
   wallBox(T,s,s.wall,s.wall+depth,-cw+.1,cw-.1,cy-.05,cy,C.cream,true);// the canopy's light soffit (near only)
   box(T,worldBox(s,s.wall+depth-.12,s.wall+depth+.05,-cw-.03,cw+.03,cy-.25,cy+.45),C.cream);/* fix5: 3 cm past the canopy's ends (coplanar) */
   for(const sg of [-1,1]){const a=s2World(s,s.wall,sg*(cw-.6),cy+3),b=s2World(s,s.wall+depth-.2,sg*(cw-.6),cy+.35);
    parts.push({kind:'beam',group:T,far:true,a:[a.x,a.y,a.z],b:[b.x,b.y,b.z],t:.14,c:S2C_DRESS.signBlack});}}
  // 7. (stadium-shape: no perimeter walls between the stands: the corner stands close the bowl, their dress is corners.ts)
 }
 // 8. CORNER GATES A-D: each a portal readable from a distance: two tall pylons over the posts, a head beam, the side's accent band, and the
 //    gate's name large on both faces (the atlas's own "GATE A".. cells, scaled: no new text)
 //    stadium-shape: on the corner facet over the tunnel mouth (oriented boxes in the gate's frame); the name faces out only (the tunnel's
 //    inner mouth carries it too: corners.ts)
 yield;for(const g of s2Gates()){if(g.passage)continue;const G=P.gate,h=g.width/2,PY=9,yaw=Math.atan2(-g.alongZ,g.alongX);
  /* week-W3 (pays for the Laws boards): the pylons, their bands and plinths and the head beam as raw faces WITHOUT the two that are
     never seen: the back (d0 <= 0: in the corner's wall) and, standing on the ground, the bottom (-4 triangles a piece, 24 + 4 pieces).
     Same faces, positions and flat normals as the oriented box they were (mount.ts paints a mesh exactly as a box). */
  const gl=Math.hypot(g.outX,g.outZ)||1,ml=Math.hypot(g.alongX,g.alongZ)||1,OX=g.outX/gl,OZ=g.outZ/gl,AX=g.alongX/ml,AZ=g.alongZ/ml;
  const ob=(a0:number,a1:number,d0:number,d1:number,y0:number,y1:number,c:string)=>{const at=(a:number,d:number,y:number)=>[g.x+g.alongX*a+g.outX*d,P.baseY+y,g.z+g.alongZ*a+g.outZ*d];void yaw;
   const pos:number[]=[],q=(v:number[][],n:readonly number[])=>{const e1=[v[1][0]-v[0][0],v[1][1]-v[0][1],v[1][2]-v[0][2]],e2=[v[2][0]-v[0][0],v[2][1]-v[0][1],v[2][2]-v[0][2]],nn=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
    for(const i of (nn[0]*n[0]+nn[1]*n[1]+nn[2]*n[2]<0?[0,2,1,0,3,2]:[0,1,2,0,2,3]))pos.push(...v[i]);};
   q([at(a0,d1,y0),at(a1,d1,y0),at(a1,d1,y1),at(a0,d1,y1)],[OX,0,OZ]);// front
   if(d0>1e-6)q([at(a0,d0,y0),at(a1,d0,y0),at(a1,d0,y1),at(a0,d0,y1)],[-OX,0,-OZ]);// back (only off the wall)
   q([at(a0,d0,y1),at(a1,d0,y1),at(a1,d1,y1),at(a0,d1,y1)],[0,1,0]);// top
   if(y0>S2_GROUND_EPS)q([at(a0,d0,y0),at(a1,d0,y0),at(a1,d1,y0),at(a0,d1,y0)],[0,-1,0]);// underside (off the ground only)
   q([at(a0,d0,y0),at(a0,d1,y0),at(a0,d1,y1),at(a0,d0,y1)],[-AX,0,-AZ]);q([at(a1,d0,y0),at(a1,d1,y0),at(a1,d1,y1),at(a1,d0,y1)],[AX,0,AZ]);// the two ends
   parts.push({kind:'mesh',group:'outer',far:false,c,pos,id:'dress'} as Part);};
  for(const sg of [-1,1]){const a=sg*(h+G.post/2+.3);
   ob(a-.68,a+.68,-.1,1.26,0,PY,C.pier);ob(a-.74,a+.74,-.16,1.32,PY-2.6,PY-2,P.sides[0].accent);ob(a-.78,a+.78,-.2,1.36,0,.7,C.plinth);}
  ob(-h-G.post-.68,h+G.post+.68,0,1.1,PY-1.5,PY+.03,C.frame);
  labels.push({kind:'label',text:g.name,x:g.x+g.outX*1.12,y:P.baseY+PY-.75,z:g.z+g.outZ*1.12,w:Math.min(GATE_NAME.w,2*(h+G.post/2+.3-.68-.03))/* round4-merge (Q4 line): clear of the pylons (was 0.73 m into each) */,h:GATE_NAME.h,yaw:Math.atan2(g.outX,g.outZ)});}
 // 9. THE SIGN PANEL: a cream picture frame round the fascia's dark frame and a ledge under it (the sign's art itself is the old gate sign)
 yield;{const s=P.sides.find(q=>q.id==='east')!,f=fac.frame,cy=f.y-P.baseY,hw=f.w/2,hh=f.h/2,b=.45,T='east' as Group;
  for(const [a0,a1,h0,h1] of [[-hw-b,hw+b,cy+hh,cy+hh+b],[-hw-b,hw+b,cy-hh-b,cy-hh],[-hw-b,-hw,cy-hh,cy+hh],[hw,hw+b,cy-hh,cy+hh]] as const)
   wallBox(T,s,s.wall,s.wall+.22,a0,a1,h0,h1,C.cream);
  wallBox(T,s,s.wall,s.wall+.7,-hw-b-.3,hw+b+.3,signLo+.1,signLo+.42,S2C_DRESS.signBlack);/* round4-merge: the ledge under the sign black (owner) */
  // stadium-fix2 (VERIFY-DEC11 #7): the ledge read as floating: three corbels (wall to the ledge's outer edge) carry it
  for(const a of [-hw+1.5,0,hw-1.5])wallBox(T,s,s.wall,s.wall+.62,a-.18,a+.18,signLo-1.1,signLo+.1,S2C_DRESS.signBlack);}
 // 10. stadium-fix2 (VERIFY-DEC11 #5 / #2): every side's GROUND CONCOURSE (behind the lower tier, under the slab) gets a paved floor (it
 //     was the island's grass), and each STAND END a clean end wall in the facade's stone with the coping: four steps along the rake instead
 //     of the 30 raw row teeth, open 3.6 m high over the concourse (the walkers' way round); the OPEN CORNERS between the stands are paved
 //     (the aprons to gates A-D: they were bare grass). Vertex colours on the dress's paint: 0 new materials. No seats.
 for(const s of P.sides){yield;const D=sideDepths(s),T=s.id as Group,U=P.upper,top=P.outer.top;
  box('outer',worldBox(s,D.lowerBack,D.outerStart,-s.span,s.span,0,.06),C.rib);
  /* stadium-fix5 (REVIEW-DEC11 #6 "green floor at the base of the wall"; sweep: both passages): the Main Entrance / West Gate passages through
     the lower deck and the outer block were the island's grass: paved like the concourse; the east facade's foot (wall line to the forecourt's
     4 m walk, the full footprint) showed a grass strip between the paving and the wall: paved too */
  for(const p of s.passages)for(const [d0,d1] of [[s.inner,D.lowerBack],[D.outerStart,s.wall]])box('outer',worldBox(s,d0,d1,p.a-p.half,p.a+p.half,0,.06),C.rib);
  /* polish2-P3 (audit A6, A-19: "a straight pale strip ends in a square cut on the grass" at Gate B): the east foot's 4.2 m rib strip
     ran the full footprint (z -156..49), past the corners onto the lawn, and lay over the shop walk / perimeter walk that pave this foot
     now (stadium-ground2): not laid */
  /* stadium-shape: the stand-end walls and the open corners' paving are gone: the corner stands continue every level (corners.ts) */
 }
 // 11. polish2-P3 FACADE DEPTH (audit A4: "every window is a plain dark rectangle with no sill or frame"; "on the rounded corners no
 //     columns at all"): a cream SILL (a 0.25 m ledge 0.18 m proud: top + front faces only) under each of the three glazing bands and a thin
 //     HEAD line over it, as ONE run per straight side / band (round the cuts) and one per corner facet; a MULLION (front face only) in the
 //     middle of every straight-side pane; PIERS on the corners' gate facets (the joints either side of the gate, and above the portal's
 //     head). Vertex colour on the dress paint, quads not boxes (the faces you can see only): ~+1.1k triangles, 0 draws.
 yield;if(face1){const S=DRESS_SILL;
  const quad=(g:Group,c:string,q:number[][],out:readonly number[],night?:S2Mark)=>{const e1=[q[1][0]-q[0][0],q[1][1]-q[0][1],q[1][2]-q[0][2]],e2=[q[2][0]-q[0][0],q[2][1]-q[0][1],q[2][2]-q[0][2]];
   const n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],flip=n[0]*out[0]+n[1]*out[1]+n[2]*out[2]<0,order=flip?[0,2,1,0,3,2]:[0,1,2,0,2,3];
   parts.push((night?{kind:'mesh',group:g,far:false,c,pos:order.flatMap(i=>q[i]),id:'dress',night}:{kind:'mesh',group:g,far:false,c,pos:order.flatMap(i=>q[i]),id:'dress'}) as Part);};
  /** a ledge along the wall from (ax, az) to (bx, bz) (world, on the wall line), outward normal (nx, nz), its top at world y */
  const ledge=(g:Group,ax:number,az:number,bx:number,bz:number,nx:number,nz:number,y:number)=>{const p=S.proud,nm=y-P.baseY>11?DRESS_NIGHT.sill:undefined;
   quad(g,C.cream,[[ax,y,az],[bx,y,bz],[bx+nx*p,y,bz+nz*p],[ax+nx*p,y,az+nz*p]],[0,1,0],nm);
   quad(g,C.cream,[[ax+nx*p,y,az+nz*p],[bx+nx*p,y,bz+nz*p],[bx+nx*p,y-S.h,bz+nz*p],[ax+nx*p,y-S.h,az+nz*p]],[nx,0,nz],nm);};
  const strip=(g:Group,c:string,ax:number,az:number,bx:number,bz:number,nx:number,nz:number,p:number,y0:number,y1:number)=>quad(g,c,[[ax+nx*p,y0,az+nz*p],[bx+nx*p,y0,bz+nz*p],[bx+nx*p,y1,bz+nz*p],[ax+nx*p,y1,az+nz*p]],[nx,0,nz]);
  const band=(s:S2Side,a0:number,a1:number,h0:number,h1:number)=>{const g:Group=h1<=floor+1e-6?'outer':s.id as Group,A=s2World(s,s.wall,a0,h0),B=s2World(s,s.wall,a1,h0),o=s2World(s,s.wall+1,a0,h0),nx=o.x-A.x,nz=o.z-A.z;
   ledge(g,A.x,A.z,B.x,B.z,nx,nz,A.y);strip(g,C.cream,A.x,A.z,B.x,B.z,nx,nz,S.headProud,A.y+(h1-h0),A.y+(h1-h0)+S.headH);};
  for(const s of P.sides){const east=s.id==='east',cuts=s.passages.map(p=>[p.a-p.half-1.2,p.a+p.half+1.2] as const),storeCuts=s.stores.map(st=>[Math.min(st.a0,st.a1)-.6,Math.max(st.a0,st.a1)+.6] as const);
   for(const [a0,a1] of spans(-s.span+.6,s.span-.6,[...cuts,...storeCuts]))if(a1-a0>2)band(s,a0,a1,2.3,5.9);
   if(!east)band(s,-s.span+.6,s.span-.6,11.6,13.8);
   band(s,-s.span+.6,s.span-.6,18.4,21.4);
   // mullions: one in the middle of every pane (the panes' own rule in 3.)
   const piers=s2PierLine(s.span);/* sign-centre */const inCut=(a:number,list:readonly (readonly [number,number])[])=>list.some(([c0,c1])=>a>c0&&a<c1);
   for(let k=0;k+1<piers.length;k++){const mid=(piers[k]+piers[k+1])/2;
    for(const [h0,h1,on] of [[2.3,5.9,!inCut(mid,[...cuts,...storeCuts])],[11.6,13.8,!east],[18.4,21.4,true]] as const){if(!on)continue;const g:Group=h1<=floor+1e-6?'outer':s.id as Group,
     A=s2World(s,s.wall,mid-S.mullion/2,h0),B=s2World(s,s.wall,mid+S.mullion/2,h0),o=s2World(s,s.wall+1,mid,h0);strip(g,C.cream,A.x,A.z,B.x,B.z,o.x-A.x,o.z-A.z,S.mullionProud,A.y,A.y+(h1-h0));}}}
  // the corners: one ledge per facet under each band (the ground band round the gate's tunnel cut), piers on the gate facet
  for(const q of s2Corners()){const wU=cornerWallU(q),[dE,dN]=cornerDU(q,wU),F=P.corner.facets.length-1,g=s2Gates().find(e=>!e.passage&&Math.hypot(e.x-cornerXZ(q,.5,dE,dN).x,e.z-cornerXZ(q,.5,dE,dN).z)<20);
   const cut=g?(g.width/2+P.gate.post+1.4):0,ts=[cornerCutT(q,dE,dN,-cut),cornerCutT(q,dE,dN,cut)].sort((a,b)=>a-b);
   const run=(t0:number,t1:number,h0:number,h1:number)=>{const tt=[t0];for(let k=1;k<F;k++)if(k/F>t0+1e-6&&k/F<t1-1e-6)tt.push(k/F);tt.push(t1);
    for(let i=0;i+1<tt.length;i++){const a=cornerXZ(q,tt[i],dE,dN),b=cornerXZ(q,tt[i+1],dE,dN),l=Math.hypot(b.x-a.x,b.z-a.z);if(l<.3)continue;let nx=(b.z-a.z)/l,nz=-(b.x-a.x)/l;const mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;if(nx*(mx-P.centre.x)+nz*(mz-P.centre.z)<0){nx=-nx;nz=-nz;}
     ledge('outer',a.x,a.z,b.x,b.z,nx,nz,P.baseY+h0);strip('outer',C.cream,a.x,a.z,b.x,b.z,nx,nz,S.headProud,P.baseY+h1,P.baseY+h1+S.headH);}};
   run(0,ts[0],2.3,5.9);run(ts[1],1,2.3,5.9);run(0,1,11.6,13.8);run(0,1,18.4,21.4);
   // piers: the gate facet's two joints full height (where clear of the gate's pylons) and one over the portal's head
   const A=cornerAxis(q),pier=(t:number,y0:number,y1:number)=>{const p=cornerXZ(q,t,dE,dN),[pE,pN]=cornerDU(q,wU-.5),pi=cornerXZ(q,t,pE,pN);let dx=p.x-pi.x,dz=p.z-pi.z;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
    parts.push({kind:'obox',group:'outer',far:false,x:p.x+dx*.19,z:p.z+dz*.19,yaw:Math.atan2(-dx,-dz)+Math.PI,w:1,d:.35,y0:P.baseY+y0,y1:P.baseY+y1,c:C.pier,id:'dress'});};
   for(const k of [Math.floor(F/2),Math.floor(F/2)+1]){const t=k/F,p=cornerXZ(q,t,dE,dN),off=Math.abs((p.x-A.x)*A.tx+(p.z-A.z)*A.tz);pier(t,off>cut+.2?0:9.1,top-.07);}
   pier(A.tMid,9.1,top-.07);}}
 // 12. polish2-P3 THE PLAZA'S JOINT GRID (audit A5: "the paving lines are there but too pale to see"): one flat quad per joint run, in the
 //     darker joint tone, 12 mm over the apron (landscape.ts PLAZA_JOINT, s2PlazaJoints: the forecourt + the globe's square, off the walks)
 yield;for(const r of yield* s2PlazaJoints__steps()){const y=P.baseY+PLAZA_JOINT.y;parts.push({kind:'mesh',group:'outer',far:false,c:PLAZA_JOINT.c,id:'dress',pos:[r.x0,y,r.z0,r.x0,y,r.z1,r.x1,y,r.z1,r.x0,y,r.z0,r.x1,y,r.z1,r.x1,y,r.z0]});}yield;/* w2b: before the wayfinding (kept at the line start: tests/stadium2-polish.cjs reads it) */
 // 12b. week-W4 PLAZA WAYFINDING (W4's data, landscape.ts s2WayfindParts): connected by night-B (Dec 15); was a commented hook needing
 //     `s2WayfindParts` to the './landscape' import (line 8) + `import {groundLift} from '../elevation';` (565 tris of the shared land + dress cap)
 for(const w of s2WayfindParts(groundLift))parts.push({kind:'mesh',group:'outer',far:false,c:w.c,id:'dress',pos:w.pos});
 // 13. ROUND3-R3 THE 5-A-SIDE COURT (landscape.ts S2_COURT; audit #5 "the south half is an empty slab"): flat paint on the paving (the joint
 //     level, its lines 12 mm over it), two goals (3 bars each), two rows of step seats behind the west goal (their collider: landscapeBuild)
 yield;if(S2_COURT_ON){const K=S2_COURT,flat=(x0:number,x1:number,z0:number,z1:number,y:number,c:string)=>parts.push({kind:'mesh',group:'outer',far:false,c,id:'dress',pos:[x0,y,z0,x0,y,z1,x1,y,z1,x0,y,z0,x1,y,z1,x1,y,z0]});
  /* ROUND4-Q3 (audit #12, EL-01 / TD-plaza-4: "no visible outline: the lines lie half on the paving in a paving colour"): every line
     wholly INSIDE the green (its outer edge on the green's edge) in the line cream (COURT_LINE), and a BORDER course (K.border m, the walk
     edge's stone, the edge band's level) round the green: the plaza's joints end on its outer line (landscape.ts s2PlazaJoints) */
  const yF=P.baseY+PLAZA_JOINT.y,yL=yF+.02/* ROUND3-R3 stack: 20 mm over the court's paint */,L=K.line,h=L/2,X0=K.x-K.w/2,X1=K.x+K.w/2,Z0=K.z-K.d/2,Z1=K.z+K.d/2,LC=COURT_LINE,b=K.border,yB=P.baseY+LAND_Y.edge;
  flat(X0,X1,Z0,Z1,yF,LAND_C.pitGrass);
  flat(X0-b,X1+b,Z0-b,Z0,yB,LAND_C.walkEdge);flat(X0-b,X1+b,Z1,Z1+b,yB,LAND_C.walkEdge);flat(X0-b,X0,Z0,Z1,yB,LAND_C.walkEdge);flat(X1,X1+b,Z0,Z1,yB,LAND_C.walkEdge);// the border course
  flat(X0,X1,Z0,Z0+L,yL,LC);flat(X0,X1,Z1-L,Z1,yL,LC);flat(X0,X0+L,Z0+L,Z1-L,yL,LC);flat(X1-L,X1,Z0+L,Z1-L,yL,LC);// touch + goal lines
  flat(K.x-h,K.x+h,Z0+L,Z1-L,yL,LC);// halfway line (its ends on the touchlines)
  for(const sg of [-1,1]){const g=sg<0?X0+L:X1-L,f=(sg<0?X0:X1)-sg*K.box.d,bz=K.box.w/2;// the penalty box: its front line and two sides (from the goal line's inner edge)
   flat(f-h,f+h,K.z-bz-h,K.z+bz+h,yL,LC);for(const zz of [K.z-bz,K.z+bz])flat(Math.min(g,f),Math.max(g,f),zz-h,zz+h,yL,LC);
   // the goal: two posts and the bar (white), on the goal line
   const G=K.goal,t=.12,gl=sg<0?X0:X1;for(const zz of [K.z-G.w/2,K.z+G.w/2])parts.push({kind:'obox',group:'outer',far:false,x:gl+sg*t/2,z:zz,yaw:0,w:t,d:t,y0:P.baseY+FOOT,y1:P.baseY+G.h,c:C.cream,id:'dress'});/* ROUND4-Q3 (T5): the posts stand IN the paving (it lies 5 cm under the datum) */
   parts.push({kind:'obox',group:'outer',far:false,x:gl+sg*t/2,z:K.z,yaw:0,w:t,d:G.w+t,y0:P.baseY+G.h-t,y1:P.baseY+G.h,c:C.cream,id:'dress'});}
  {const n=K.circleSides,r0=K.circleR-h,r1=K.circleR+h,pos:number[]=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+1)/n*Math.PI*2,p=(r:number,t:number)=>[K.x+Math.cos(t)*r,yL,K.z+Math.sin(t)*r];
    const A=p(r0,a),B=p(r1,a),C2=p(r1,b),D=p(r0,b);pos.push(...A,...C2,...B,...A,...D,...C2);}parts.push({kind:'mesh',group:'outer',far:false,c:LC,id:'dress',pos});}// centre circle (ROUND4-Q3: 24 segments, was 12)
  const S=K.seats,xm=S.x1-S.row;// two rows: the front (court side) one step, the back one two
  box('outer',{x:(xm+S.x1)/2,z:(S.z0+S.z1)/2,w:S.x1-xm,d:S.z1-S.z0,y0:P.baseY+FOOT,y1:P.baseY+S.rise},LAND_C.kerb);
  box('outer',{x:(S.x0+xm)/2,z:(S.z0+S.z1)/2,w:xm-S.x0,d:S.z1-S.z0,y0:P.baseY+FOOT,y1:P.baseY+2*S.rise},LAND_C.kerb);}
 // 14. ROUND3-R3 THE CENTRAL WALK'S JOINTS (A-02-phone: "a blank tan slab"): two long joints 5 m apart on its axis, a cross joint half way
 //     between each pair of the baked 6 m bands (a 3 m rhythm), a 0.7 m border course inside each edge strip (the edge tone)
 {const W=FC_WALK,J=WALK_JOINT,y=P.baseY+J.y,h=J.w/2,cz=(W.minZ+W.maxZ)/2,c=LAND_C.walkEdge,q=(x0:number,x1:number,z0:number,z1:number)=>parts.push({kind:'mesh',group:'outer',far:false,c,id:'dress',pos:[x0,y,z0,x0,y,z1,x1,y,z1,x0,y,z0,x1,y,z1,x1,y,z0]});
  /* ROUND4-Q3 (audit #9: the cross joints read as dashes): the long joints and border courses end on the stadium plaza's band (x walkEnd);
     every cross joint runs from one border course's inner edge to the other's (touching both) */
  const xe=S2_INLAY.walkEnd;for(const dz of J.lines)q(W.minX,xe,cz+dz-h,cz+dz+h);q(W.minX,xe,W.minZ+.3,W.minZ+.3+J.border);q(W.minX,xe,W.maxZ-.3-J.border,W.maxZ-.3);
  for(let x=W.minX+3;x<xe-1;x+=6)q(x-h,x+h,W.minZ+.3+J.border,W.maxZ-.3-J.border);}
 // 14b. ROUND4-Q5 (owner Dec 13: border strips only where paving meets grass): the Q3 band on the square's west edge + its two ends is gone:
 //      the large panels and the brick meet on the one straight line x -132.5 (landscape.ts S2_INLAY), the walk ends square on it.
 // 15. ROUND3-R3 THE WEST NAME BOARD (WEST_BOARD; the sign quad itself is the fascia's: mount.ts, see ROUND3-R3.md)
 yield;{const s=P.sides.find(q=>q.id==='west')!,B=WEST_BOARD;face(s,0,B.proud,-B.a,B.a,B.h0,B.h1,C.cream);
  const Q=B.panel,q=[[-Q.a,Q.h0],[Q.a,Q.h0],[Q.a,Q.h1],[-Q.a,Q.h1]].map(([a,hh])=>s2World(s,s.wall+Q.proud,a,hh)),o=s2World(s,s.wall+Q.proud+1,0,Q.h0),m=s2World(s,s.wall+Q.proud,0,Q.h0);
  const e1=[q[1].x-q[0].x,q[1].y-q[0].y,q[1].z-q[0].z],e2=[q[2].x-q[0].x,q[2].y-q[0].y,q[2].z-q[0].z],n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]],flip=n[0]*(o.x-m.x)+n[2]*(o.z-m.z)<0;
  parts.push({kind:'mesh',group:'outer',far:false,c:S2C_DRESS.signBlack/* round4-merge: the panel behind the sign black */,id:'dress',pos:(flip?[0,2,1,0,3,2]:[0,1,2,0,2,3]).flatMap(i=>[q[i].x,q[i].y,q[i].z])});}
 // 16. week-W3 THE LAWS OF THE GAME WALK (s2LawParts) + the boards' words when the atlas has their rows (S2_LAW_WORDS)
 yield;parts.push(...s2LawParts());if(S2_LAW_WORDS)labels.push(...s2LawLabels());
 return {parts,labels};
}

/** The dress's own counts (tests/stadium2-dress.cjs): triangles as mount.ts builds them (box 12, beam 12), per group. */
export function s2DressStats(){const {parts,labels}=s2Dress(),byGroup:Record<string,number>={};let tris=0;
 for(const p of parts){const t=partTris(p);tris+=t;byGroup[p.group]=(byGroup[p.group]??0)+t;}
 return {pieces:parts.length,tris,byGroup,labels:labels.length,labelTexts:[...new Set(labels.map(l=>l.text))]};}
