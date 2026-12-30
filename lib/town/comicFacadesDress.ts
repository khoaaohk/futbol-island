import {paceDue,drainSteps} from '../fastload';/* title-smooth: pace yields inside this builder (idle title slices only) */
// Comic look: which building wears what (the facade kit is lib/town/comicFacades.ts). One FacadeDef per building, keyed by the
// label world.ts house() is called with; a building without an entry keeps the shared soft-house recipe.
// THE COLOUR RULE (owner, Nov 28: "too colorful, keep it simpler and not too many colors for the same buildings"): a def names ONE
// wall tone and ONE accent (comicFacades.ts WALL_TONES / ACCENTS) and a neutral roof; the kit derives the rest. A STREET is a family:
// three or four related wall tones, accents that sit together. Murals, painted adverts and strung lines are occasional (one a street
// at most). SHAPES ("buildings can have different shapes too"): each def picks a massing (`shape`) and a front roof edge (`parapet`);
// neighbours never share one. The whole town shares ONE 2048 x 1024 lettering atlas and one signs mesh (1 draw call).
// Heights: a shape's masses are VISUAL storeys standing on the existing shell (roof obstacles, landable on top). The shell's
// footprint, collider, door spot and walkable roof height never change, so the minimap, rooftop travel and the roof ramps are as
// before. On Bakery Row the roof ramp run (rideRamps.ts planRoofRamps: BAKERY -> RUA DO SOL -> FISH MARKET -> the cannon) crosses
// the FRONT half of each roof: every mass and solid roof piece stays behind z = -0.4 (`lane`), tests/comic-facades.cjs.
import * as T from 'three';import {bakedTexture} from './islandTextures';
import {releaseAfterUpload} from '../graphics/releaseAfterUpload';
import {HI_SHAPES,facadeParts} from '../graphics/comicHighlight';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {COMIC_PAINT,seedAt,type Kit} from './comicProps';
import {comicFacade,facadePaint,Fac,windowPiece,awning,downpipe,vent,standOff,STANDOFF,PANE_SOURCE,PANE_NIGHT,type Side,type FacadeDef,type FacadeSign,type WallTone,type Accent,type RoofTone,type ShopKind,type ShapeKind,type HangKind} from './comicFacades';
import {DUSK_LIT} from '../graphics/machineNightGlow';
import {comicOn} from '../graphics/comicLook';import {WALLS} from './walls';
import {CLOTH_HUNG} from '../graphics/clothWind';
import {landmarkFront,type LandmarkFront} from './comicLandmarkFronts';
import {KEEPER_HUT} from './eastPier';
import {CAY_HOMES} from './coralCay';

const K=COMIC_PAINT,LANE=[.2,5.2] as const;
const HANG:Record<ShopKind,HangKind|'none'>={bakery:'bun',boots:'boot',fish:'fish',kit:'ball',cafe:'cup',books:'book',grocer:'ball',none:'none'};
type Extra=Partial<Omit<FacadeDef,'label'|'name'|'sub'|'wall'|'accent'|'roofTone'|'shop'|'shape'|'win'>>&Partial<FacadeDef['shop']>;
/** One building in one line: label, our name and strap line, wall tone, accent, roof, shop kind, window style, shape, the rest. */
const B=(label:string,name:string,sub:string,wall:WallTone,accent:Accent,roofTone:RoofTone,kind:ShopKind,win:NonNullable<FacadeDef['win']>,shape:ShapeKind|FacadeDef['shape'],o:Extra={}):FacadeDef=>{
 const {awn,stripes,hang,hangAt,riser,arcade,...rest}=o;
 return {label,name,sub,wall,accent,roofTone,win,shop:{kind,awn:awn??'slope',stripes:stripes??8,hang:hang??HANG[kind],hangAt:hangAt??1,riser:riser??'panel',arcade},shape:typeof shape==='string'?{kind:shape}:shape,parapet:'plain',...rest};};

/** Bakery Row: the three shops facing Palm Street Futsal, one block west of the Town Square (the roof-run street).
 *  Family (Nov 30 recolour, owner: "too many colours"): warm whites cream, sand, stone; muted earth accents brick, olive, slate. Shapes: arcade + gabled attic / U round a roof terrace / corner tower. */
export const BAKERY_ROW:readonly FacadeDef[]=[
 B('BAKERY','THE HOT CROSS BAKERY','EVERY BUN A PINPOINT CROSS','cream','brick','tile','bakery','arch','gable',{arcade:true,awn:'none',lane:LANE,quoins:true,shopSides:['left'],
  rows:[{h:3.9,win:[]},{h:3,win:['arch','arch+balc','arch'],ww:1.2,wh:1.5},{h:2.2,win:['port','shut','shut','port'],ww:.8,wh:1}],
  roof:[['flue',4.1,-4.2,.7,3.9]],ivy:[['front',3.1,4.5,3.95,9.3]],words:{board:['TODAY','Hot cross buns','Half-time pies','Keeper\'s loaf']}}),
 B('RUA DO SOL','STUDS & LACES','BOOT MENDERS · OPEN TILL THE FINAL WHISTLE','sand','olive','slate','boots','bay','U',{awn:'box',stripes:6,hangAt:-1,riser:'plank',parapet:'rail',lane:LANE,
  rows:[{h:3.5,win:[]},{h:2.5,win:['bay','sash+balc','bay']},{h:2.5,win:['shut','french+balc','shut'],ww:.9},{h:2.1,win:['sash','sash','sash','sash'],ww:.85,wh:1.05}],
  span:{kind:'laundry',len:6,y:6.6},words:{board:['BOOT CLINIC','New studs fitted','Fresh laces','Clean boots play better']}}),
 B('FISH MARKET','THE OFFSIDE TRAP','FRESH FISH · CAUGHT ALL DAY','stone','slate','slate','fish','shut',{kind:'tower',side:1},{front:'garden',stripes:10,riser:'tile',parapet:'stepped',lane:LANE,shopSides:['right'],side:{right:'mural'},
  rows:[{h:3.6,win:[]},{h:2.9,win:['shut','sash+balc','shut','sash'],ww:.9},{h:2.9,win:['arch','arch','arch','arch'],ww:1,wh:1.35}],
  words:{mural:['STAY ONSIDE!','level with the last defender'],board:['CATCH OF THE DAY','Sardines','Sea bream','Never caught offside']}}),
];
/** Palm Street: the west side of the futsal block, a road on both sides. Family: seaside whites and one soft blue; accents navy, slate, teal. */
export const PALM_STREET:readonly FacadeDef[]=[
 B('CAFÉ MARÉ','THE FIRST TOUCH','COFFEE THAT NEVER BOUNCES AWAY','white','navy','tile','cafe','arch',{kind:'attic',roof:'mansard'},{front:'garden',awn:'scallop',shopSides:['right','left'],words:{board:['FIRST TOUCH','Flat white','Short pass espresso','Iced one-two']}}),
 B('PALM HOUSE','THE BACK FOUR','ROOMS 1 TO 4 · A TIDY LINE','cream','slate','slate','none','french',{kind:'L',side:-1},{front:'stand',parapet:'rail',shopSides:['right','left']}),
 B('SURF & SOLE','SOLE CONTROL','BEACH BOOTS · SANDALS · STOP IT DEAD','mist','teal','tile','boots','sash',{kind:'terrace',side:1},{awn:'box',stripes:6,riser:'plank',hangAt:-1,shopSides:['right','left'],words:{board:['SOLE CONTROL','Sand studs','Flip-flops','Roll it, stop it']}}),
 B('COAST ROOMS','THE EXTRA TIME INN','ROOMS · LATE CHECK-OUT','linen','navy','slate','none','shut','twin',{front:'porch',shopSides:['right','left']}),
 B('PROMENADE CAFÉ','THE NUTMEG','ICES · THROUGH THE GAP IN SECONDS','white','teal','tile','cafe','bay',{kind:'tower',side:-1},{awn:'box',stripes:1,parapet:'arched',shopSides:['right','left'],words:{board:['THE NUTMEG','Two scoops','Lemon ice','Through the legs!']}}),
];
/** Stadium Road: the west road to the stadium (a road on the east side). Family: sand, coral, linen, stone; accents (Nov 30: three, one earth family) olive, brick, mustard. */
export const STADIUM_ROAD:readonly FacadeDef[]=[
 B('WEST END BOOKS','THE FAR POST','BOOKS · PROGRAMMES · MAPS','linen','olive','slate','books','sash',{kind:'step',roof:'hip'},{shopSides:['right'],words:{board:['THE FAR POST','Match programmes','Old maps','Read the game']}}),
 B('CASA DO SOL','NUMBER TEN','FLATS 1 TO 10 · THE PLAYMAKER\'S HOUSE','blush','brick','tile','none','french','court',{front:'stand',shopSides:['right']}),
 B('MAKERS HOUSE','NEEDLE & NUMBER','SHIRT PRINTERS · NAMES AND NUMBERS','sand','olive','tile','kit','shut','lean',{awn:'box',stripes:1,parapet:'pediment',shopSides:['right'],words:{board:['NAMES & NUMBERS','1 keeper','9 striker','10 playmaker']}}),
 B('THE GROCER','THE ORANGE SLICE','HALF-TIME FRUIT · FRESH VEG','stone','mustard','tile','grocer','shut',{kind:'gable',axis:'z'},{front:'garden',awn:'scallop',riser:'plank',shopSides:['right'],words:{board:['HALF-TIME','Orange slices','Bananas','Water, lots']}}),
 B('MARÉ WORKSHOP','THE BALL PUMP','REPAIRS · PUMPS · PATCHES','blush','brick','zinc','boots','sash','flat',{awn:'none',riser:'plank',hang:'ball',parapet:'stepped',shopSides:['right'],words:{board:['THE BALL PUMP','Pumped while you wait','Patches','Right pressure, true bounce']}}),
 B('COAST APARTMENTS','THE DUGOUT','APARTMENTS · SUBS WELCOME','linen','olive','tile','none','bay','U',{front:'porch',parapet:'rail',shopSides:['right']}),
];
/** Old Town Lane: the tall stucco row north of the futsal block (a road on both sides). Family: pale terracotta, blush, butter, cream; accents (Nov 30: three) plum, rose, mustard (the corner flag's yellow). */
export const OLD_TOWN_LANE:readonly FacadeDef[]=[
 B('RUA 90','THE NINETIETH MINUTE','CLOCKS & WATCHES · PLAY TO THE WHISTLE','clay','plum','slate','none','arch',{kind:'tower',side:1},{shopSides:['right','left']}),
 B('CASA ROSA','CASA ROSA','FLATS · QUIET AFTER FULL TIME','blush','rose','tile','none','french',{kind:'attic',roof:'hip'},{front:'stand',parapet:'rail',shopSides:['right','left']}),
 B('THE CORNER','THE CORNER FLAG','CAFÉ · SWUNG IN FRESH DAILY','butter','mustard','tile','cafe','shut',{kind:'terrace',side:-1},{front:'garden',awn:'scallop',shopSides:['right','left'],words:{board:['CORNER FLAG','Near-post toastie','Far-post cake','Short one: espresso']}}),
 B('PARK CAFÉ','THE HALF VOLLEY','PARK CAFÉ · SERVED BEFORE IT DROPS','cream','rose','tile','cafe','arch','gable',{front:'garden',arcade:true,awn:'none',shopSides:['right','left'],words:{board:['HALF VOLLEY','Soup of the day','Toast','Hit it early']}}),
];
/** Market Street: the three big fronts on the park road. Family: stone, butter, cream; accents teal, brick, navy. */
export const MARKET_STREET:readonly FacadeDef[]=[
 B('PARK VISITOR CENTRE','PARK VISITOR CENTRE','MAPS · TRAILS · FIND SPACE','stone','teal','slate','none','sash',{kind:'step',roof:'mansard'},{parapet:'pediment',shopSides:['left']}),
 B('MERCADO','THE MIDFIELD MARKET','EVERYTHING GOES THROUGH HERE','butter','brick','tile','grocer','arch','court',{front:'garden',arcade:true,awn:'none',riser:'plank',words:{board:['MIDFIELD MARKET','Fruit','Bread','Win it, give it']}}),
 B('RUA NOVA','THE CLEAN SHEET','LAUNDRY · KITS WASHED BY KICK-OFF','cream','navy','slate','kit','shut',{kind:'L',side:1},{awn:'box',stripes:1,shopSides:['right'],words:{board:['CLEAN SHEET','Kits washed','Bibs folded','Nothing gets past us']}}),
];
/** Town Square corner and the park pair. Family: sage, cream, linen; accents olive, teal, brick. */
export const SQUARE_AND_PARK:readonly FacadeDef[]=[
 B('COURTSIDE','THE GIVE & GO','SANDWICHES · PASS IT ON','linen','brick','tile','cafe','sash',{kind:'attic',roof:'mansard'},{awn:'slope',stripes:1,parapet:'arched',shopSides:['left'],words:{board:['GIVE & GO','Cheese toastie','Soup','Pass and move']}}),
 B('PARK LIBRARY','PARK LIBRARY','READ THE GAME','sage','olive','slate','none','arch','gable',{front:'garden',hang:'book',parapet:'pediment'}),
 B('COMMUNITY WORKSHOP','THE BOOT ROOM','COMMUNITY WORKSHOP · FIX IT TOGETHER','cream','teal','zinc','boots','sash','lean',{awn:'none',riser:'plank',words:{board:['THE BOOT ROOM','Bring it','Mend it','Share it']}}),
];
/** The beach fronts (North Beach kitchen and surf hut, the pier pair). Family: white, soft blue, cream (the seaside cafe reference: white walls, one blue). */
export const BEACH_FRONT:readonly FacadeDef[]=[
 B('BEACH KITCHEN','THE BEACH BALL KITCHEN','GRILLED · SERVED ON THE VOLLEY','white','navy','tile','cafe','sash','flat',{awn:'box',stripes:5,parapet:'rail',words:{board:['BEACH KITCHEN','Grilled corn','Fish wrap','Cold water']}}),
 B('SURF & REPAIR','BOARDS & BOOTS','SURF · REPAIR · BAREFOOT FIVES','mist','teal','zinc','boots','sash','lean',{stripes:7,riser:'plank',hangAt:-1,words:{board:['BOARDS & BOOTS','Wax','Laces','Sand in your studs?']}}),
 B('PIER BAKERY','THE CRUSTY CROSSBAR','PIES OFF THE WOODWORK','cream','navy','tile','bakery','sash','gable',{stripes:9,awn:'scallop',words:{board:['OFF THE BAR','Pier pie','Sea-salt roll','Warm buns']}}),
 B('COAST CAFÉ','THE LAST MINUTE','COFFEE · JUST IN TIME','white','teal','slate','cafe','sash',{kind:'attic',roof:'hip'},{awn:'box',stripes:3,hangAt:-1,parapet:'arched',words:{board:['LAST MINUTE','Coffee','Lemonade','Winner: the cake']}}),
];
/** Club Grounds: garden homes and the club's own rooms (roads on the inner sides). Family: sage, cream, butter, stone; accents olive, slate, brick. */
export const CLUB_GROUNDS:readonly FacadeDef[]=[
 B('GARDEN HOUSE','GARDEN HOUSE','HOME OF THE GROUNDS TEAM','cream','olive','tile','none','shut',{kind:'gable',axis:'z'},{front:'porch',shopSides:['right']}),
 B('CLUB COTTAGES','CLUB COTTAGES','NUMBERS 1 TO 4','butter','slate','slate','none','sash','twin',{front:'porch',shopSides:['right']}),
 B('THE NURSERY','THE SEEDLING SQUAD','PLANTS · GROW YOUR GAME','sage','brick','tile','grocer','sash','lean',{awn:'scallop',riser:'plank',shopSides:['right'],words:{board:['SEEDLINGS','Herbs','Tomatoes','Small today, strong later']}}),
 B('CEDAR HOUSE','CEDAR HOUSE','CLUB FAMILIES','stone','olive','slate','none','french',{kind:'L',side:-1},{front:'garden',parapet:'rail',shopSides:['left']}),
 B('LOCAL LIBRARY','READ OF THE GAME','CLUB LIBRARY · TACTICS SHELF','cream','slate','slate','books','arch','gable',{front:'garden',awn:'none',parapet:'pediment',shopSides:['left'],words:{board:['THIS WEEK','Positions','Formations','Quiet, please']}}),
 B('GREEN TERRACE','GREEN TERRACE','NUMBERS 5 TO 9','butter','olive','tile','none','bay',{kind:'terrace',side:-1},{front:'porch',shopSides:['left']}),
 B('CLUB KITCHEN','THE THIRD HALF','CLUB KITCHEN · AFTER THE WHISTLE','cream','brick','tile','cafe','sash',{kind:'attic',roof:'hip'},{awn:'box',stripes:1,shopSides:['left'],words:{board:['THIRD HALF','Pasta','Fruit','Eat, rest, go again']}}),
 B('JUNIOR CLUB','JUNIOR CLUB','UNDER 7s TO UNDER 12s · EVERYONE PLAYS','stone','slate','zinc','none','sash',{kind:'step',roof:'mansard'},{front:'stand',parapet:'stepped'}),
 B('THE GARDEN CAFÉ','THE GARDEN CAFÉ','POST-MATCH TABLES','sage','brick','tile','cafe','arch','flat',{front:'garden',awn:'scallop',parapet:'rail',words:{board:['POST-MATCH','Tea','Scones','Talk it through']}}),
];
/** Eleven Park (owner Nov 28: "are these buildings not part of the buildings check?" "see here how they are just flat?"): the six
 *  school blocks round the pitch, built by world.ts building() until now (plain boxes, windows on one face). One campus family:
 *  clay, sand, cream, linen; accents (Nov 30: three) olive, brick, slate. The west column's right wall and the east column's left wall face the pitch. */
export const ELEVEN_PARK:readonly FacadeDef[]=[
 B('ARTS WING','THE ARTS WING','PAINT · MUSIC · MATCHDAY BANNERS','clay','brick','tile','none','arch',{kind:'gable',axis:'z'},{parapet:'stepped',shopSides:['right'],quoins:true}),
 B('CLASSROOMS','CLASSROOMS','LEARN THE GAME · ROOMS 1 TO 12','sand','olive','slate','none','sash',{kind:'tower',side:1},{shopSides:['right'],parapet:'plain'}),
 B('DINING HALL','THE DINING HALL','FUEL UP · FRUIT, PASTA, WATER','cream','brick','tile','cafe','french',{kind:'attic',roof:'mansard'},{front:'stand',awn:'slope',stripes:10,shopSides:['right'],parapet:'rail',words:{board:['TODAY','Pasta and greens','Fruit','Water before kick-off']}}),
 B('SCHOOL OFFICES','SCHOOL OFFICES','VISITORS REPORT HERE','linen','slate','slate','none','sash',{kind:'step',roof:'mansard'},{parapet:'pediment',shopSides:['left'],quoins:true}),
 B('LIBRARY','SCHOOL LIBRARY','LAWS OF THE GAME · QUIET STUDY','sand','slate','zinc','books','arch','U',{awn:'box',stripes:6,parapet:'arched',shopSides:['left'],words:{board:['NEW IN','Laws of the Game','Great goalkeepers','Shh: reading']}}),
 B('STUDENT CENTRE','STUDENT CENTRE','CLUBS · TEAMS · NOTICEBOARD','clay','olive','tile','none','bay','twin',{parapet:'rail',shopSides:['left']}),
];
/** Island High School: one school in five touching volumes (world.ts keeps its portal, signs, roof parapets, rails, gardens and
 *  stairs). The campus family again; the clock over the portal is the school's. */
const HS=(label:string,name:string,wall:WallTone,parapet:FacadeDef['parapet'],rows:FacadeDef['rows'],o:Extra={}):FacadeDef=>B(label,name,'LEARN THE GAME · PLAY TOGETHER',wall,'olive','slate','none','sash','flat',{parapet,clutter:false,rows,entry:{x:0,w:0,plate:false},...o});
const S4=['sash','sash','sash','sash'],S4B=['sash','sash+box','sash+box','sash'];
export const ISLAND_HIGH:readonly FacadeDef[]=[
 HS('HIGH SCHOOL WEST GARDEN','ISLAND HIGH WEST GARDEN','linen','none',[{h:3.9,win:[]},{h:4.76,win:S4B,ww:1.25,wh:2.2}],{blind:{right:20}}),
 HS('HIGH SCHOOL WEST WING','ISLAND HIGH WEST WING','sand','plain',[{h:3.9,win:[]},{h:3.2,win:S4,ww:1.25,wh:1.8},{h:2.8,win:S4B,ww:1.25,wh:1.6},{h:2.76,win:S4,ww:1.25,wh:1.6}],{blind:{left:9.3,right:20}}),
 HS('ISLAND HIGH SCHOOL','ISLAND HIGH SCHOOL','sand','none',[{h:3.9,win:[]},{h:3.2,win:['sash','sash','blank','blank','blank','sash','sash'],ww:1.25,wh:1.8},{h:3.6,win:['blank']},{h:3.0,win:['sash','sash','sash','clock','sash','sash','sash'],ww:1.25,wh:1.7},{h:2.96,win:['sash','sash+box','sash','sash','sash','sash+box','sash'],ww:1.25,wh:1.6}],{entry:{x:0,w:10.6,plate:false},blind:{left:13.3,right:13.3},quoins:true}),
 HS('HIGH SCHOOL EAST WING','ISLAND HIGH EAST WING','sand','plain',[{h:3.9,win:[]},{h:3.2,win:S4,ww:1.25,wh:1.8},{h:2.8,win:S4B,ww:1.25,wh:1.6},{h:2.76,win:S4,ww:1.25,wh:1.6}],{blind:{right:9.3,left:20}}),
 HS('HIGH SCHOOL EAST GARDEN','ISLAND HIGH EAST GARDEN','linen','none',[{h:3.9,win:[]},{h:4.76,win:S4B,ww:1.25,wh:2.2}],{blind:{left:20}}),
];
/** Town landmarks that keep their own signs and doors (world.ts draws them; `entry` leaves the ground storey clear there). */
export const TOWN_LANDMARKS:readonly FacadeDef[]=[
 B('ARCADE','THE ARCADE','FOOTBALL GAMES · ONE MORE GO','mist','plum','slate','kit','sash',{kind:'attic',roof:'mansard'},{awn:'box',stripes:6,hang:'none',entry:{x:0,w:4.5},clutter:false,
  rows:[{h:4.3,win:[]},{h:1.56,win:['port','port','port','port','port'],wh:.92}]}),
 B('PLAYER DEVELOPMENT','PLAYER DEVELOPMENT','COACHES CENTRE · TRAIN, REVIEW, IMPROVE','linen','olive','slate','none','sash',{kind:'attic',roof:'hip',h:2.4},{parapet:'rail',quoins:true,shopSides:['left','right'],
  rows:[{h:4.1,win:[]},{h:3.06,win:['sash','sash+balc','sash','sash','sash','sash+balc','sash'],wh:1.7}]}),
];
/** Coral Cay village and the hostel (house() from coralCayWorld.ts; the hostel keeps its verandah, hammocks and roof sign).
 *  Family: seaside white, cream, soft blue, blush; accents (Nov 30: three) navy, teal, mustard. */
export const CORAL_CAY:readonly FacadeDef[]=[
 B('COCONUT CAFÉ','THE COCONUT CAFÉ','COLD COCONUTS · THE MATCH ON THE RADIO','cream','mustard','tile','cafe','shut',{kind:'gable',axis:'z'},{awn:'scallop',riser:'plank',shopSides:['left'],words:{board:['COLD TODAY','Coconut water','Mango ice','Share the shade']}}),
 B('SURF SHOP','THE SURF SHOP','BOARDS · WAX · BEACH BALLS','mist','teal','zinc','kit','sash','lean',{awn:'box',stripes:6,riser:'plank',parapet:'stepped',words:{board:['BEACH RULES','Barefoot only','No slide tackles','Three periods']}}),
 B('CAY GUESTHOUSE','CAY GUESTHOUSE','ROOMS WITH A SEA VIEW','blush','navy','tile','none','french',{kind:'attic',roof:'hip'},{front:'stand',parapet:'rail',shopSides:['right']}),
 B('CORAL CAY HOSTEL','CORAL CAY HOSTEL','VISITING TEAMS WELCOME','white','navy','zinc','none','french','flat',{parapet:'none',shopSides:['left'],entry:{x:-4.68,w:1.5,plate:false},clutter:false,
  // the roof's east half is the zipline's landing deck and the east wall carries its stair (zipline.ts): the gabled dormitory stands west of them
  masses:[{x0:-8.4,x1:2.4,z0:-4.9,z1:3.6,h:3.9,roof:'gable',axis:'x'}],
  rows:[{h:3.75,win:[]},{h:3.41,win:['shut','french+balc','shut','french+balc','shut','french+balc'],ww:.95}]}),
];
/** Coverage pass (Nov 28): the small separate-code houses. Coral Cay homes (the four walled ones; the two thatch huts stay organic):
 *  each keeps its own colour family (mint, peach, butter, pink -> sage, clay, butter, blush), a closed gabled tile roof on the whole
 *  footprint, the porch, deck, stilts and garden of coralCayWorld.ts. Names teach a position each. */
const HOME=(label:string,name:string,sub:string,wall:WallTone,accent:Accent,roof:RoofTone,axis:'x'|'z',parapet:FacadeDef['parapet'],w:number,d:number):FacadeDef=>
 B(label,name,sub,wall,accent,roof,'none','shut','flat',{parapet,clutter:false,masses:[{x0:-w/2+.15,x1:w/2-.15,z0:-d/2+.15,z1:d/2-.15,h:axis==='x'?1.6:1.75,roof:'gable',axis}]});
export const CAY_HOMES_DEFS:readonly FacadeDef[]=[
 HOME('CAY HOME 1','THE SWEEPER\'S HOUSE','SWEEPER · TIDIES UP BEHIND THE BACK LINE','sage','teal','tile','x','none',5.4,4.6),
 HOME('CAY HOME 2','THE WING-BACK\'S HOUSE','WING-BACK · UP AND DOWN THE TOUCHLINE','clay','teal','moss','z','plain',4.8,4.2),
 HOME('CAY HOME 3','THE TARGET MAN\'S HOUSE','CENTRE FORWARD · HOLD IT UP, BRING OTHERS IN','butter','slate','tile','x','none',5.4,4.6),
 HOME('CAY HOME 5','THE ANCHOR\'S HOUSE','HOLDING MIDFIELDER · SCREEN THE BACK FOUR','blush','rose','zinc','z','plain',5.4,4.6),
];
/** The lighthouse keeper's hut at the foot of the East Jetty lighthouse: whitewash, brick red (the tower's bands), a tiled gable. */
export const OUTPOSTS:readonly FacadeDef[]=[
 B('KEEPER\'S HUT','THE LAMP KEEPER','KEEP YOUR HEAD UP: SEE THE WHOLE PITCH','white','brick','tile','none','sash','flat',{parapet:'none',clutter:false,masses:[{x0:-1.45,x1:1.45,z0:-1.05,z1:1.05,h:1.5,roof:'gable',axis:'x'}]}),
];
/** Where each small building stands (world), in its own frame (w along its front), on its floor, turned to face its door. */
export const SMALL_BUILDINGS:readonly SmallBuilding[]=[
 ...[0,1,2,4].map(i=>{const h=CAY_HOMES[i],stilt=h.style==='stilt';return {label:'CAY HOME '+(i+1),x:h.x,z:h.z,w:stilt?4.8:5.4,d:stilt?4.2:4.6,h:2.5,floor:(stilt?1.2:.35)+.1,yaw:0 as const};}),
 {label:'KEEPER\'S HUT',x:KEEPER_HUT.x,z:KEEPER_HUT.z,w:KEEPER_HUT.d,d:KEEPER_HUT.w,h:KEEPER_HUT.h,floor:0,yaw:1},
];
export const COMIC_SMALL:ReadonlyMap<string,SmallBuilding>=new Map(SMALL_BUILDINGS.map(b=>[b.label,b]));
/** Every dressed street. Add a street = add a list here; a building's place on the atlas is its place in this order. */
export const FACADE_STREETS:readonly {id:string;name:string;defs:readonly FacadeDef[]}[]=[{id:'bakery-row',name:'Bakery Row',defs:BAKERY_ROW},{id:'palm-street',name:'Palm Street',defs:PALM_STREET},{id:'stadium-road',name:'Stadium Road',defs:STADIUM_ROAD},
 {id:'old-town-lane',name:'Old Town Lane',defs:OLD_TOWN_LANE},{id:'market-street',name:'Market Street',defs:MARKET_STREET},{id:'square-park',name:'Town Square corner and the park',defs:SQUARE_AND_PARK},{id:'beach-front',name:'Beach fronts',defs:BEACH_FRONT},{id:'club-grounds',name:'Club Grounds',defs:CLUB_GROUNDS},
 {id:'eleven-park',name:'Eleven Park school blocks',defs:ELEVEN_PARK},{id:'island-high',name:'Island High School',defs:ISLAND_HIGH},{id:'town-landmarks',name:'Town landmarks',defs:TOWN_LANDMARKS},{id:'coral-cay',name:'Coral Cay',defs:CORAL_CAY},
 {id:'cay-homes',name:'Coral Cay homes',defs:CAY_HOMES_DEFS},{id:'outposts',name:'Outposts (keeper\'s hut)',defs:OUTPOSTS}];
export const ALL_FACADES:readonly FacadeDef[]=FACADE_STREETS.flatMap(s=>s.defs);
/** Roofs that roofLife.ts furnishes (Dec 28 2026): their own small clutter would stand in the middle of the new courts and terraces. */
const FURNISHED=new Set(['CAFÉ MARÉ','PALM HOUSE','SURF & SOLE','PROMENADE CAFÉ','COURTSIDE','FISH MARKET','RUA 90','THE CORNER','CASA ROSA','PARK VISITOR CENTRE','RUA NOVA','WEST END BOOKS','CASA DO SOL','MAKERS HOUSE','THE NURSERY','CEDAR HOUSE','GREEN TERRACE','CLUB KITCHEN','JUNIOR CLUB','THE GARDEN CAFÉ','CLASSROOMS','DINING HALL','SCHOOL OFFICES','LIBRARY','STUDENT CENTRE','MARÉ WORKSHOP','COAST APARTMENTS','BEACH KITCHEN','SURF & REPAIR','COMMUNITY WORKSHOP','COAST CAFÉ','PLAYER DEVELOPMENT','SURF SHOP','CAY GUESTHOUSE']);
for(const d of ALL_FACADES)if(d.clutter===undefined&&FURNISHED.has(d.label))d.clutter='solid';
export const COMIC_FACADES:ReadonlyMap<string,{def:FacadeDef;street:number;slot:number}>=new Map(FACADE_STREETS.flatMap((s,i)=>s.defs.map(def=>[def.label,{def,street:i,slot:ALL_FACADES.indexOf(def)}] as const)));

// ONE lettering atlas for the town: 66 fascias (6 x 11), 48 chalk boards (16 x 3; only buildings with a board take a place), 6 murals / painted adverts, 8 rooftop signs.
export const FACADE_ATLAS={w:2048,h:1024} as const;
const BOARDS=ALL_FACADES.filter(d=>d.words?.board?.length),MURALS=ALL_FACADES.filter(d=>d.words?.mural?.length),ROOFS=ALL_FACADES.filter(d=>d.words?.roof);
/** An atlas region by its key (`fascia:12`, `board:3`, `mural:2`, `roof:1`; the number is the building's slot): x, y, w, h in pixels. */
export function facadeRegion(key:string):readonly [number,number,number,number]{const [k,n]=key.split(':'),s=+n;
 if(k==='fascia')return [(s%6)*341+2,Math.floor(s/6)*47+1,336,45];if(k==='board'){const i=Math.max(0,BOARDS.indexOf(ALL_FACADES[s]));return [(i%16)*128+1,524+Math.floor(i/16)*82,126,80];}
 if(k==='mural'){const i=Math.max(0,MURALS.indexOf(ALL_FACADES[s]));return [(i%6)*340+2,776,300,120];}
 const i=Math.max(0,ROOFS.indexOf(ALL_FACADES[s]));return [(i%4)*510+2,904+Math.floor(i/4)*50,500,46];}
/** Draws the town's lettering (our own names; the signs carry football words) in each building's accent. Plain 2D canvas calls only. */
export function drawFacadeSigns(ctx:CanvasRenderingContext2D,defs:readonly FacadeDef[]=ALL_FACADES,clear=true/* title-smooth: false = add these signs to a partly drawn atlas */){const A=FACADE_ATLAS;
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,chalk=(s:number)=>`700 ${s}px "Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif`;
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{let s=size;ctx.font=font(s);while(s>7&&ctx.measureText(t).width>max){s-=1;ctx.font=font(s);}ctx.fillStyle=col;ctx.fillText(t,x,y);};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 if(clear)ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 for(const d of defs){const P=facadePaint(d.wall,d.accent,d.roofTone),ink=K.cream,soft=P.accent2,slot=ALL_FACADES.indexOf(d),W=d.words??{};
  {const [x,y,w,h]=facadeRegion('fascia:'+slot);ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);text(d.name,x+w/2,y+h*.4,w-78,27,ink);text(d.sub,x+w/2,y+h*.82,w-84,10,soft);ball(x+21,y+h/2,12,ink,P.sign);ball(x+w-21,y+h/2,12,ink,P.sign);}
  if(W.roof){const [x,y,w,h]=facadeRegion('roof:'+slot);ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);ctx.strokeStyle=soft;ctx.lineWidth=3;ctx.strokeRect(x+4,y+4,w-8,h-8);text(W.roof,x+w/2,y+h/2+1,w-40,32,ink);}
  if(W.mural?.length){const [x,y,w,h]=facadeRegion('mural:'+slot),m=W.mural;ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(x+5,y+5,w-10,h-10);
   if(m.length>2){text(m[0],x+w/2,y+h*.24,w-30,30,ink);text(m[1],x+w/2,y+h*.54,w-30,34,soft);text(m[2],x+w/2,y+h*.84,w-30,15,ink);}else{text(m[0],x+w/2,y+h*.38,w-30,44,ink);text(m[1]??'',x+w/2,y+h*.78,w-30,19,soft);}}
  if(W.board?.length){const [x,y,w,h]=facadeRegion('board:'+slot),b=W.board;ctx.fillStyle=K.chalk;ctx.fillRect(x,y,w,h);ctx.strokeStyle='#f6f1df';ctx.lineWidth=2;ctx.strokeRect(x+3,y+3,w-6,h-6);text(b[0],x+w/2,y+15,w-14,13,soft,chalk);b.slice(1).forEach((l,i)=>text(l,x+w/2,y+34+i*16,w-12,11,'#f6f1df',chalk));}}
}

/** Dev override: `&facades=0` builds the street with the shared soft houses (the before picture, cost A/B). */
export function facadesOn(){if(typeof location==='undefined')return true;try{return new URLSearchParams(location.search).get('facades')!=='0';}catch{return true;}}
export type FacadeTools={put:(g:T.BufferGeometry,c:string,x:number,y:number,z:number)=>T.Mesh;lit:(m:T.Mesh,w:number,warm?:boolean)=>T.Mesh;town:T.Group;textures:T.Texture[];materials:T.Material[];nightSigns:T.MeshStandardMaterial[]};
export type FacadePlaced={label:string;slot:number;tris:ReturnType<typeof comicFacade>['tris'];masses:{x:number;z:number;w:number;d:number;floor:number;top:number;kind:string;roof?:{kind:string;ridge:'x'|'z';eave:number}}[];signs:number;spots:number;/** the footprint's centre where the shell ended up (world) */x?:number;z?:number};
// A district can be moved after its houses are built (world.ts shift()): everything that is not a mesh (lettering quads, glow
// spots, the near-detail anchor, the stats) is resolved in finishComicFacades from where the building's shell mesh ended up.
type Deferred={anchor:T.Mesh;ox:number;oz:number;lift:number;fine:T.Mesh|null;near:[number,number,number];signs:FacadeSign[];spots:ReturnType<typeof comicFacade>['spots'];/** none: a wall dress (placeComicWalls), not a building of the kit */rec:FacadePlaced|null};
const deferred:Deferred[]=[];
// Heat trim 1 (Nov 29, comicHeatTrim.ts): lit windows and panes sit flush in the wall (userData.comicFlush): world.ts keeps them out of the shadow pass in the comic look (their shadow is under one shadow-map texel).
/** Build one building's facade at its shell (world.ts house(), comic look). The caller records the footprint, collider and height. */
export function placeComicFacade(t:FacadeTools,def:FacadeDef,slot:number,o:{x:number;z:number;w:number;d:number;h:number;radius:number}):FacadePlaced{
 const B=comicFacade(def,{w:o.w,d:o.d,h:o.h,radius:o.radius,seed:seedAt(o.x,o.z),slot});let lift=0,anchor=null as unknown as T.Mesh;
 B.shell.forEach((p,i)=>{const m=t.put(p.g,p.c,o.x,0,o.z);m.userData.skipRoofObstacle=true;if(!i){lift=m.position.y;anchor=m;}});
 const place=(k:Kit|null,x:number,y:number,z:number)=>{if(!k)return null;const m=t.put(k.geometry,'#ffffff',x,y,z);m.userData.vertexTint=k.tint;m.userData.once=true;/* equal corners once (world.ts mergeDirect): a front is mostly flat quads */return m;};
 const mid=place(B.mid,o.x,0,o.z);if(mid)mid.userData.skipRoofObstacle=true;
 // near-only detail: world.ts's batch keeps `lampNear` pieces in a tail range drawn within LAMP_LOD.near m of this point
 const fine=place(B.fine,o.x,0,o.z);if(fine)fine.userData.skipRoofObstacle=true;
 const lit=place(B.lit,o.x,0,o.z);if(lit){lit.userData.skipRoofObstacle=true;lit.userData.comicFlush=true;t.lit(lit,1+DUSK_LIT,true);}
 // window panes: the lit share goes into the shipped window paint (same glow as the old buildings by time of day); its tint cancels
 // the source colour back to the painted glass. The night-only share: plain paint with the warm night glow (no dusk flag).
 if(B.pane){const src=new T.Color(PANE_SOURCE),tint=B.pane.tint.slice();for(let i=0;i<tint.length;i+=3){tint[i]/=src.r;tint[i+1]/=src.g;tint[i+2]/=src.b;}
  const m=t.put(B.pane.geometry,PANE_SOURCE,o.x,0,o.z);m.userData.vertexTint=tint;m.userData.skipRoofObstacle=true;m.userData.comicFlush=true;}
 const paneN=place(B.paneN,o.x,0,o.z);if(paneN){paneN.userData.skipRoofObstacle=true;paneN.userData.comicFlush=true;t.lit(paneN,PANE_NIGHT,true);}
 // extra storeys and solid roof furniture: NOT skipped, so world.ts's roof scan makes each a roof obstacle (landable on its level top)
 const masses=B.masses.map(m=>{place(m.kit,o.x+(m.x0+m.x1)/2,m.y0,o.z+(m.z0+m.z1)/2);return {x:o.x+(m.x0+m.x1)/2,z:o.z+(m.z0+m.z1)/2,w:m.x1-m.x0,d:m.z1-m.z0,floor:lift+m.y0,top:lift+m.top,kind:m.kind,...(m.roof?{roof:{...m.roof,eave:lift+m.roof.eave}}:{})};});
 const r={label:def.label,slot,tris:B.tris,masses,signs:B.signs.length,spots:B.spots.length};deferred.push({anchor,ox:o.x,oz:o.z,lift,fine,near:[o.x,lift+o.h*.5,o.z+o.d/2],signs:B.signs,spots:B.spots,rec:r});
 // the hover highlight's silhouette (comicHighlight.ts, asked for on the first hover): read after finishComicFacades moved the district
 HI_SHAPES.set(def.label,()=>facadeParts({x:anchor.position.x,y:anchor.position.y,z:anchor.position.z,w:o.w,d:o.d,h:o.h,radius:o.radius},r.masses));return r;}
// ------------------------------------------------------------------------------------------------------- small buildings (coverage)
// Separate-code small buildings that had a box body and loose roof slabs (the lighthouse keeper's hut, the six Coral Cay homes, the
// Summit kiosk...): the full kit on their own footprint, turned to face their door (yaw in quarter turns), standing on their own floor
// (a deck, stilts). Their builders keep the collider, the porch / deck and every gameplay piece; nothing is recorded as a town building
// (the minimap and the roof-landing records are unchanged); the roof is a no-landing strip (the old bodies were not landable either).
export type SmallBuilding={label:string;/** world centre of the footprint */x:number;z:number;/** the BUILDING frame (w along its front) */w:number;d:number;h:number;/** floor height (deck, stilts) */floor:number;/** quarter turns: the front faces +z turned by yaw */yaw:0|1|2|3};
export function placeComicSmall(t:FacadeTools,def:FacadeDef,slot:number,o:SmallBuilding):FacadePlaced{
 const B=comicFacade(def,{w:o.w,d:o.d,h:o.h,radius:0,seed:seedAt(o.x,o.z),slot}),a=o.yaw*Math.PI/2,c=Math.round(Math.cos(a)),s=Math.round(Math.sin(a)),turn=!!(o.yaw&1);
 const R=(x:number,z:number)=>[x*c+z*s,-x*s+z*c] as const;// three.js rotateY(a)
 const put=(g:T.BufferGeometry,col:string,x:number,y:number,z:number)=>{if(o.yaw)g.rotateY(a);return t.put(g,col,o.x+x,o.floor+y,o.z+z);};
 let lift=0,anchor=null as unknown as T.Mesh;
 B.shell.forEach((p,i)=>{const m=put(p.g,p.c,0,0,0);m.userData.skipRoofObstacle=true;if(!i){lift=m.position.y;anchor=m;}});
 const place=(k:Kit|null,x=0,y=0,z=0)=>{if(!k)return null;const m=put(k.geometry,'#ffffff',x,y,z);m.userData.vertexTint=k.tint;return m;};
 const mid=place(B.mid);if(mid)mid.userData.skipRoofObstacle=true;const fine=place(B.fine);if(fine)fine.userData.skipRoofObstacle=true;
 const lit=place(B.lit);if(lit){lit.userData.skipRoofObstacle=true;lit.userData.comicFlush=true;t.lit(lit,1+DUSK_LIT,true);}
 if(B.pane){const src=new T.Color(PANE_SOURCE),tint=B.pane.tint.slice();for(let i=0;i<tint.length;i+=3){tint[i]/=src.r;tint[i+1]/=src.g;tint[i+2]/=src.b;}const m=put(B.pane.geometry,PANE_SOURCE,0,0,0);m.userData.vertexTint=tint;m.userData.skipRoofObstacle=true;m.userData.comicFlush=true;}
 const paneN=place(B.paneN);if(paneN){paneN.userData.skipRoofObstacle=true;paneN.userData.comicFlush=true;t.lit(paneN,PANE_NIGHT,true);}
 const masses=B.masses.map(m=>{const [cx,cz]=R((m.x0+m.x1)/2,(m.z0+m.z1)/2);place(m.kit,cx,m.y0,cz);const w=m.x1-m.x0,d=m.z1-m.z0;
  return {x:o.x+cx,z:o.z+cz,w:turn?d:w,d:turn?w:d,floor:lift+m.y0,top:lift+m.top,kind:m.kind,...(m.roof?{roof:{...m.roof,ridge:(turn?(m.roof.ridge==='x'?'z':'x'):m.roof.ridge) as 'x'|'z',eave:lift+m.roof.eave}}:{})};});
 // not a town building, so its roof is no roof obstacle (as the old box and slabs): a no-landing strip over the whole house, so a parachute
 // or jetpack landing is moved beside it instead of sinking into the roof
 const top=Math.max(o.h+.25,...B.masses.map(m=>m.top)),fw=turn?o.d:o.w,fd=turn?o.w:o.d;anchor.userData.noLanding=[[0,0,fw+.6,fd+.6,0,top]];
 const signs=B.signs.map(q=>{const [x,z]=R(q.x,q.z);return {...q,x,z,yaw:q.yaw+a};});
 const r={label:def.label,slot,tris:B.tris,masses,signs:B.signs.length,spots:B.spots.length};
 deferred.push({anchor,ox:o.x,oz:o.z,lift,fine,near:[o.x,lift+o.h*.5,o.z],signs,spots:[],rec:r});return r;}
// ------------------------------------------------------------------------------------------------------------- wall dress (light)
// Landmarks with a front of their own (the Konbini, the Kit Shop, the History Museum, the Half-Time Café, Rooftop Knockout: glazed
// fronts, signs, doors, stairs and roof courts built by their own code) keep their builders; their BLANK side and back walls get the
// kit's windows (owner Nov 28: no blank walls; the island is seen from the beach, the train and the air). Same window pieces, same
// lit share and window paint as the facades; no shell, no masses, no signs, no ground colliders. 0 draw calls (the chunk's paint batch).
export type WallRow={y:number;h:number;w?:number;kind?:'sash'|'arch'|'shut';/** window centres along the wall (its own frame); else evenly, one per `gap` m */xs?:readonly number[]};
export type WallFace={side:Side;rows:readonly WallRow[];/** a service door (x along the wall) with a small awning */door?:number;gap?:number;/** keep clear of the wall's ends */inset?:number;/** string courses */bands?:readonly number[];/** one clean striped awning sheet in place of the builder's puffed per-stripe boxes (world.ts building() skips them) */awning?:{x0:number;x1:number;y:number;stripes:number}};
export type WallDress={label:string;wall:WallTone;accent:Accent;faces:readonly WallFace[];/** a designed front for a landmark that keeps its own glazing (comicLandmarkFronts.ts) */front?:LandmarkFront};
/** Comic look with this landmark's designed front on: its builder skips the old pieces the front replaces. */
export function landmarkFrontOn(label:string){return comicOn()&&facadesOn()&&!!COMIC_WALLS.get(label)?.front;}
export const WALL_DRESS:readonly WallDress[]=[
 {label:'KONBINI',wall:'white',accent:'teal',front:'konbini',faces:[{side:'left',rows:[{y:1.25,h:1.45}],gap:3.2},{side:'back',rows:[{y:1.25,h:1.45}],door:0,gap:3.2},{side:'right',rows:[{y:1.25,h:1.45}],gap:3.2}]},
 {label:'CORAL CAY KONBINI',wall:'white',accent:'teal',front:'cayKonbini',faces:[{side:'back',rows:[{y:1.25,h:1.45}],door:0,gap:3.2},{side:'right',rows:[{y:1.25,h:1.45}],gap:3.2,inset:1.6}]},
 {label:'KIT SHOP',wall:'linen',accent:'navy',front:'kitShop',faces:[{side:'back',rows:[{y:1.2,h:1.6,w:1.1},{y:4.7,h:1.7,w:1.1}],door:0,gap:3.4,bands:[3.75]},{side:'left',rows:[{y:1.2,h:1.6,w:1.1},{y:4.7,h:1.7,w:1.1}],gap:3.4,bands:[3.75]},{side:'right',rows:[{y:1.2,h:1.6,w:1.1},{y:4.7,h:1.7,w:1.1}],gap:3.4,bands:[3.75]}]},
 {label:'HISTORY MUSEUM',wall:'stone',accent:'slate',front:'museum',faces:[{side:'back',rows:[{y:1,h:2.3,w:1.1,kind:'arch'}],door:9,gap:3.6},{side:'right',rows:[{y:1,h:2.3,w:1.1,kind:'arch'}],gap:3.6}]},
 {label:'HISTORY MUSEUM WEST WING',wall:'stone',accent:'slate',faces:[{side:'left',rows:[{y:1,h:2.3,w:1.1,kind:'arch'}],gap:3.6},{side:'back',rows:[{y:1,h:2.3,w:1.1,kind:'arch'}],gap:3.6},{side:'front',rows:[{y:1,h:2.3,w:1.1,kind:'arch'}],gap:3.6}]},
 {label:'ROOFTOP KNOCKOUT',wall:'sand',accent:'olive',front:'knockout',faces:[
  // the south (stair) wall: windows only where the stair has dropped well below them (the flight rises west from x 6.8 to -8.8)
  {side:'front',rows:[{y:1.3,h:1.6,w:1.1,xs:[9.6,12.6]},{y:4.4,h:1.6,w:1.1,xs:[3.6,6.6,9.6,12.6]},{y:7.3,h:1.5,w:1.1,xs:[-.8,2.2,5.2,9.6,12.6]}],bands:[]},{side:'left',rows:[{y:1.3,h:1.6,w:1.1},{y:4.4,h:1.6,w:1.1},{y:7.3,h:1.5,w:1.1}],gap:4.2,door:-12,bands:[3.6,6.6]},{side:'back',rows:[{y:1.3,h:1.6,w:1.1},{y:4.4,h:1.6,w:1.1},{y:7.3,h:1.5,w:1.1}],gap:4,door:0,bands:[3.6,6.6]},
  // the east wall: the kit's windows instead of building()'s flat panes (world.ts skips those when this face is listed)
  {side:'right',rows:[{y:1.3,h:1.6,w:1.1},{y:4.4,h:1.6,w:1.1},{y:7.3,h:1.5,w:1.1,xs:[-22.3,-18.3,-14.2,14.2,18.3,22.3]/* clear of the 22 m ROOFTOP KNOCKOUT sign */}],gap:4.2,bands:[3.6]}]},
 // the café: the low south block (d 40, h 9) and the tall north wing over its north half (to 18 m); x along the west wall runs south (+) to north (-)
 {label:'HALF-TIME CAFÉ',wall:'clay',accent:'olive',faces:[{side:'left',rows:[{y:6.2,h:1.7,w:1.1,xs:[12,8.7,1.65,-1.65,-8.7,-12]},{y:10.2,h:1.7,w:1.1,xs:[-8.7,-12]}]},
  {side:'back',rows:[{y:1.4,h:1.6,w:1.1},{y:6.2,h:1.7,w:1.1},{y:10.5,h:1.7,w:1.1},{y:14.2,h:1.7,w:1.1}],gap:3.2,inset:4.4,door:0},
  // the south front: one row between the awning and the COFFEE, CLUBS & CONVERSATION board (building() skips its old panes / balconies)
  {side:'front',rows:[{y:3.2,h:1.35,w:1,xs:[-3.7,-1.25,1.25,3.7]}],inset:4.4,awning:{x0:-4.9,x1:4.9,y:2.72,stripes:8}},
  // the east (stair) side: x runs north (+) to south (-); the north wing's three storeys, and the low block's upper storey where the
  // stair has dropped below it (the flight runs z 70 -> 84 = x -3.5 -> -17.5, a solid block under each step)
  {side:'right',rows:[{y:1.4,h:1.6,w:1.1,xs:[15,11.5,8,4.5,1.2]},{y:6.2,h:1.7,w:1.1,xs:[15,11.5,8,4.5,1.2,-11,-14.6]},{y:10.5,h:1.7,w:1.1,xs:[15,11.5,8,4.5,1.2]},{y:14.2,h:1.7,w:1.1,xs:[15,11.5,8,4.5,1.2]}],bands:[]}]},
 // the tall north wing's south face over the terrace: windows either side of the glazed double door and over the CAFE TERRACE board
 {label:'HALF-TIME CAFÉ NORTH WING',wall:'clay',accent:'olive',faces:[{side:'front',rows:[{y:10.3,h:1.7,w:1,xs:[-4.5,4.5]},{y:14.6,h:1.6,w:1,xs:[-4.5,-1.5,1.5,4.5]}]}]},
];
export const COMIC_WALLS:ReadonlyMap<string,WallDress>=new Map(WALL_DRESS.map(d=>[d.label,d]));
/** The wall dress of one landmark as kit layers, in the building's frame (footprint w x d centred on 0, 0; walls from y 0). */
export function comicWalls(dress:WallDress,o:{w:number;d:number;h:number;seed:number;/** the walls' corner radius */radius?:number}){const P=facadePaint(dress.wall,dress.accent,'slate'),f=new Fac();let windows=0;
 for(const F of dress.faces){const run=F.side==='front'||F.side==='back'?o.w:o.d,ins=F.inset??.9,L=-run/2+ins,R=run/2-ins,OUT=.012;
  for(const [i,row] of F.rows.entries()){f.face(F.side,0,0,o.w,o.d,0,OUT);const n=Math.max(1,Math.round((R-L)/(F.gap??3.4))),xs=row.xs??Array.from({length:n},(_,c)=>L+(c+.5)*(R-L)/n);
   for(const [c,x] of xs.entries()){if(F.door!==undefined&&row.y<2.6&&Math.abs(x-F.door)<1.5)continue;windowPiece(f,row.kind??'sash',x,row.y,row.w??1,row.h,P,o.seed+i*17.3+c*7.7+F.side.length*3.1,true);windows++;}}
  f.face(F.side,0,0,o.w,o.d,0,OUT);for(const y of F.bands??[])f.L('mid').bx(L-ins+.1,R+ins-.1,y,y+.12,0,.07,P.trim,{nb:true});
  if(F.awning)awning(f,F.awning.x0,F.awning.x1,F.awning.y,1.28,.52,F.awning.stripes,P.awn[0],P.awn[1],'slope',true);
  if(F.door!==undefined){const x=F.door;f.L('mid').pl(x-.55,x+.55,.02,2.2,.03,P.door).bx(x-.7,x+.7,0,.14,0,.5,P.trim);f.L('fine').pl(x-.4,x+.4,1.35,2,.036,'#3d5160').pl(x-.025,x+.025,1.35,2,.04,P.trim);awning(f,x-.95,x+.95,2.85,.8,.36,4,P.awn[0],P.awn[1],'slope',true);vent(f,x+1.5,2.5,P.trim);}
  if(F.rows.length)/* on the flat of the wall: 35 cm from the corner, or where a round corner has only just begun (2 cm in; it stood 1.5 m free of the café) */downpipe(f,R+ins-Math.max(.35,(o.radius??0)-.4),.1,o.h-.3,P.rail);}
 const banners=dress.front?landmarkFront(f,dress.front,P,o):[];
 const W=WALLS.m,ws=W?.dressShade(f,dress.label,o,.012);
 standOff([],[{s:f.mid,tol:STANDOFF.far},{s:f.pane,tol:STANDOFF.far},{s:f.paneN,tol:STANDOFF.far},{s:f.fine,tol:STANDOFF.fine}]);
 const mid=f.mid.done(),fine=f.fine.done(),pane=f.pane.done(),paneN=f.paneN.done();W?.kitMarks({mid,fine,pane,paneN},ws!,PANE_NIGHT);
 const cloth=banners.map(b=>({kit:b.f.mid.done(),top:b.top,drop:b.drop})),bt=cloth.reduce((n,c)=>n+(c.kit?.triangles??0),0);
 return {mid,fine,pane,paneN,windows,cloth,far:bt+(mid?.triangles??0)+(pane?.triangles??0)+(paneN?.triangles??0),near:(mid?.triangles??0)+(pane?.triangles??0)+(paneN?.triangles??0)+(fine?.triangles??0)+bt};}
/** Dress a landmark's blank walls (world.ts, comic look only). x, z: the footprint's centre; h: its wall height. */
export function placeComicWalls(t:FacadeTools,dress:WallDress,o:{x:number;z:number;w:number;d:number;h:number;radius?:number}){
 const B=comicWalls(dress,{w:o.w,d:o.d,h:o.h,radius:o.radius,seed:seedAt(o.x,o.z)});
 const place=(k:Kit|null)=>{if(!k)return null;const m=t.put(k.geometry,'#ffffff',o.x,0,o.z);m.userData.vertexTint=k.tint;m.userData.skipRoofObstacle=true;return m;};
 const mid=place(B.mid),fine=place(B.fine);
 if(B.pane){const src=new T.Color(PANE_SOURCE),tint=B.pane.tint.slice();for(let i=0;i<tint.length;i+=3){tint[i]/=src.r;tint[i+1]/=src.g;tint[i+2]/=src.b;}const m=t.put(B.pane.geometry,PANE_SOURCE,o.x,0,o.z);m.userData.vertexTint=tint;m.userData.skipRoofObstacle=true;m.userData.comicFlush=true;}
 const paneN=place(B.paneN);if(paneN){paneN.userData.comicFlush=true;t.lit(paneN,PANE_NIGHT,true);}
 // banners: cloth in the wind, hung from their arms (pinned at the hoist)
 for(const c of B.cloth){const m=place(c.kit);if(m){const top=m.position.y+c.top;m.userData.clothAt=[CLOTH_HUNG,.09,(_x:number,y:number)=>[Math.max(0,Math.min(1,(top-y)/c.drop)),0]];}}
 // the hover highlight's silhouette (comicHighlight.ts): the walls' box to the roof slab, the false front's top
 if(mid&&dress.front){const a=mid;HI_SHAPES.set(dress.label,()=>facadeParts({x:a.position.x,y:a.position.y,z:a.position.z,w:o.w,d:o.d,h:o.h,radius:0},[]));}
 if(mid)deferred.push({anchor:mid,ox:o.x,oz:o.z,lift:mid.position.y,fine,near:[o.x,mid.position.y+o.h*.5,o.z],signs:[],spots:[],rec:null});
 return B;}
/** The town stands: houses made after finishComicFacades (or in a build that never comes to it: the finished island) are no longer waited for. Their kits (26 with 5 MB of
 *  lists on the live island) were kept for the whole session, and the next build would have hung their signs a second time. */
export function dropWaitingFacades(){deferred.length=0;}
/** After every house is built: ONE signs mesh for the town (one atlas, one material, 1 draw call). Returns what was placed (stats, tests). */
export function* finishComicFacades__steps(t:FacadeTools):Generator<unknown,FacadePlaced[],unknown>{
 const pending:FacadeSign[]=[],placed:FacadePlaced[]=[];if(paceDue())yield;
 for(const e of deferred){if(paceDue())yield;const dx=e.anchor.position.x-e.ox,dz=e.anchor.position.z-e.oz,x=e.ox+dx,z=e.oz+dz,dy=e.anchor.position.y-e.lift;/* a district raised after it is built (Coral Cay's terraces) */
  if(e.fine)e.fine.userData.lampNear=[e.near[0]+dx,e.near[1]+dy,e.near[2]+dz];
  // (Nov 28, owner: "remove these light spots in front of buildings": no ground glow spots from shop windows or wall lamps; the glow
  //  stays on the building: lit panes, lamp lenses, signs)
  for(const q of e.signs)pending.push({...q,x:x+q.x,y:e.lift+dy+q.y,z:z+q.z});
  if(!e.rec)continue;for(const m of e.rec.masses){if(paceDue())yield;m.x+=dx;m.z+=dz;m.floor+=dy;m.top+=dy;if(m.roof)m.roof.eave+=dy;}e.rec.x=x;e.rec.z=z;placed.push(e.rec);}if(paceDue())yield;
 deferred.length=0;if(paceDue())yield;
 const quads=pending.map(q=>{const r=facadeRegion(q.r),g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
  for(let k=0;k<uv.count;k++)uv.setXY(k,(r[0]+uv.getX(k)*r[2])/FACADE_ATLAS.w,1-(r[1]+(1-uv.getY(k))*r[3])/FACADE_ATLAS.h);
  return g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(q.x,q.y,q.z),new T.Quaternion().setFromEuler(new T.Euler(0,q.yaw,0)),new T.Vector3(1,1,1)));});if(paceDue())yield;
 // tex-load (`&pb_tex=1`, lib/town/islandTextures.ts): the baked atlas, no canvas; null = drawn as before
 const texture=quads.length&&typeof document!=='undefined'?bakedTexture('tex:comic-facades:atlas')??(yield* (function* drawComicAtlas(){const canvas=document.createElement('canvas'),ctx=(canvas.width=FACADE_ATLAS.w,canvas.height=FACADE_ATLAS.h,canvas.getContext('2d'));
  if(!ctx)return null;/* title-smooth: one shop's signs at a time (the same atlas; a title slice may stop between shops) */for(let i=0;i<ALL_FACADES.length;i++){drawFacadeSigns(ctx,[ALL_FACADES[i]],i===0);if(paceDue())yield;}return new T.CanvasTexture(canvas);})()):null;if(paceDue())yield;
 if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);releaseAfterUpload(texture);
  const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});material.name='comic-facade-signs';t.materials.push(material);t.nightSigns.push(material);
  const geo=mergeGeometries(quads)!;const mesh=new T.Mesh(geo,material);mesh.name='comic-facade-signs-town';mesh.userData.skipRoofObstacle=true;mesh.castShadow=false;mesh.receiveShadow=true;t.town.add(mesh);}if(paceDue())yield;
 quads.forEach(q=>q.dispose());if(paceDue())yield;return placed;}
/** title-smooth: the same build in one call (other callers, tests); the warm uses finishComicFacades__steps. */
export function finishComicFacades(...a:Parameters<typeof finishComicFacades__steps>){return drainSteps(finishComicFacades__steps(...a));}
