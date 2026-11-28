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
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {COMIC_PAINT,seedAt,type Kit} from './comicProps';
import {comicFacade,facadePaint,PANE_SOURCE,PANE_NIGHT,type FacadeDef,type FacadeSign,type WallTone,type Accent,type RoofTone,type ShopKind,type ShapeKind,type HangKind} from './comicFacades';
import {DUSK_LIT} from '../graphics/machineNightGlow';

const K=COMIC_PAINT,LANE=[.2,5.2] as const;
const HANG:Record<ShopKind,HangKind|'none'>={bakery:'bun',boots:'boot',fish:'fish',kit:'ball',cafe:'cup',books:'book',grocer:'ball',none:'none'};
type Extra=Partial<Omit<FacadeDef,'label'|'name'|'sub'|'wall'|'accent'|'roofTone'|'shop'|'shape'|'win'>>&Partial<FacadeDef['shop']>;
/** One building in one line: label, our name and strap line, wall tone, accent, roof, shop kind, window style, shape, the rest. */
const B=(label:string,name:string,sub:string,wall:WallTone,accent:Accent,roofTone:RoofTone,kind:ShopKind,win:NonNullable<FacadeDef['win']>,shape:ShapeKind|FacadeDef['shape'],o:Extra={}):FacadeDef=>{
 const {awn,stripes,hang,hangAt,riser,arcade,...rest}=o;
 return {label,name,sub,wall,accent,roofTone,win,shop:{kind,awn:awn??'slope',stripes:stripes??8,hang:hang??HANG[kind],hangAt:hangAt??1,riser:riser??'panel',arcade},shape:typeof shape==='string'?{kind:shape}:shape,parapet:'plain',...rest};};

/** Bakery Row: the three shops facing Palm Street Futsal, one block west of the Town Square (the roof-run street).
 *  Family: cream, sand, soft grey-blue; accents brick, teal, navy. Shapes: arcade + gabled attic / U round a roof terrace / corner tower. */
export const BAKERY_ROW:readonly FacadeDef[]=[
 B('BAKERY','THE HOT CROSS BAKERY','EVERY BUN A PINPOINT CROSS','cream','brick','tile','bakery','arch','gable',{arcade:true,awn:'none',lane:LANE,quoins:true,shopSides:['left'],
  rows:[{h:3.9,win:[]},{h:3,win:['arch','arch+balc','arch'],ww:1.2,wh:1.5},{h:2.2,win:['port','shut','shut','port'],ww:.8,wh:1}],
  roof:[['flue',4.1,-4.2,.7,3.9]],ivy:[['front',3.1,4.5,3.95,9.3]],words:{board:['TODAY','Hot cross buns','Half-time pies','Keeper\'s loaf']}}),
 B('RUA DO SOL','STUDS & LACES','BOOT MENDERS · OPEN TILL THE FINAL WHISTLE','sand','teal','slate','boots','bay','U',{awn:'box',stripes:6,hangAt:-1,riser:'plank',parapet:'rail',lane:LANE,
  rows:[{h:3.5,win:[]},{h:2.5,win:['bay','sash+balc','bay']},{h:2.5,win:['shut','french+balc','shut'],ww:.9},{h:2.1,win:['sash','sash','sash','sash'],ww:.85,wh:1.05}],
  span:{kind:'laundry',len:6,y:6.6},words:{board:['BOOT CLINIC','New studs fitted','Fresh laces','Clean boots play better']}}),
 B('FISH MARKET','THE OFFSIDE TRAP','FRESH FISH · CAUGHT ALL DAY','mist','navy','slate','fish','shut',{kind:'tower',side:1},{stripes:10,riser:'tile',parapet:'stepped',lane:LANE,shopSides:['right'],side:{right:'mural'},
  rows:[{h:3.6,win:[]},{h:2.9,win:['shut','sash+balc','shut','sash'],ww:.9},{h:2.9,win:['arch','arch','arch','arch'],ww:1,wh:1.35}],
  words:{mural:['STAY ONSIDE!','level with the last defender'],board:['CATCH OF THE DAY','Sardines','Sea bream','Never caught offside']}}),
];
/** Palm Street: the west side of the futsal block, a road on both sides. Family: seaside whites and one soft blue; accents navy, slate, teal. */
export const PALM_STREET:readonly FacadeDef[]=[
 B('CAFÉ MARÉ','THE FIRST TOUCH','COFFEE THAT NEVER BOUNCES AWAY','white','navy','tile','cafe','arch',{kind:'attic',roof:'mansard'},{awn:'scallop',shopSides:['right','left'],words:{board:['FIRST TOUCH','Flat white','Short pass espresso','Iced one-two']}}),
 B('PALM HOUSE','THE BACK FOUR','ROOMS 1 TO 4 · A TIDY LINE','cream','slate','slate','none','french',{kind:'L',side:-1},{parapet:'rail',shopSides:['right','left']}),
 B('SURF & SOLE','SOLE CONTROL','BEACH BOOTS · SANDALS · STOP IT DEAD','mist','teal','tile','boots','sash',{kind:'terrace',side:1},{awn:'box',stripes:6,riser:'plank',hangAt:-1,shopSides:['right','left'],words:{board:['SOLE CONTROL','Sand studs','Flip-flops','Roll it, stop it']}}),
 B('COAST ROOMS','THE EXTRA TIME INN','ROOMS · LATE CHECK-OUT','linen','navy','slate','none','shut','twin',{shopSides:['right','left']}),
 B('PROMENADE CAFÉ','THE NUTMEG','ICES · THROUGH THE GAP IN SECONDS','white','teal','tile','cafe','bay',{kind:'tower',side:-1},{awn:'box',stripes:1,parapet:'arched',shopSides:['right','left'],words:{board:['THE NUTMEG','Two scoops','Lemon ice','Through the legs!']}}),
];
/** Stadium Road: the west road to the stadium (a road on the east side). Family: sand, pale terracotta, linen, stone; accents olive, brick, teal, mustard. */
export const STADIUM_ROAD:readonly FacadeDef[]=[
 B('WEST END BOOKS','THE FAR POST','BOOKS · PROGRAMMES · MAPS','linen','olive','slate','books','sash',{kind:'step',roof:'hip'},{shopSides:['right'],words:{board:['THE FAR POST','Match programmes','Old maps','Read the game']}}),
 B('CASA DO SOL','NUMBER TEN','FLATS 1 TO 10 · THE PLAYMAKER\'S HOUSE','clay','brick','tile','none','french','court',{shopSides:['right']}),
 B('MAKERS HOUSE','NEEDLE & NUMBER','SHIRT PRINTERS · NAMES AND NUMBERS','sand','teal','tile','kit','shut','lean',{awn:'box',stripes:1,parapet:'pediment',shopSides:['right'],words:{board:['NAMES & NUMBERS','1 keeper','9 striker','10 playmaker']}}),
 B('THE GROCER','THE ORANGE SLICE','HALF-TIME FRUIT · FRESH VEG','stone','mustard','tile','grocer','shut',{kind:'gable',axis:'z'},{awn:'scallop',riser:'plank',shopSides:['right'],words:{board:['HALF-TIME','Orange slices','Bananas','Water, lots']}}),
 B('MARÉ WORKSHOP','THE BALL PUMP','REPAIRS · PUMPS · PATCHES','clay','slate','zinc','boots','sash','flat',{awn:'none',riser:'plank',hang:'ball',parapet:'stepped',shopSides:['right'],words:{board:['THE BALL PUMP','Pumped while you wait','Patches','Right pressure, true bounce']}}),
 B('COAST APARTMENTS','THE DUGOUT','APARTMENTS · SUBS WELCOME','linen','brick','tile','none','bay','U',{parapet:'rail',shopSides:['right']}),
];
/** Old Town Lane: the tall stucco row north of the futsal block (a road on both sides). Family: pale terracotta, blush, sand, cream; accents plum, rose, olive, mustard. */
export const OLD_TOWN_LANE:readonly FacadeDef[]=[
 B('RUA 90','THE NINETIETH MINUTE','CLOCKS & WATCHES · PLAY TO THE WHISTLE','clay','plum','slate','none','arch',{kind:'tower',side:1},{shopSides:['right','left']}),
 B('CASA ROSA','CASA ROSA','FLATS · QUIET AFTER FULL TIME','blush','rose','tile','none','french',{kind:'attic',roof:'hip'},{parapet:'rail',shopSides:['right','left']}),
 B('THE CORNER','THE CORNER FLAG','CAFÉ · SWUNG IN FRESH DAILY','sand','olive','tile','cafe','shut',{kind:'terrace',side:-1},{awn:'scallop',shopSides:['right','left'],words:{board:['CORNER FLAG','Near-post toastie','Far-post cake','Short one: espresso']}}),
 B('PARK CAFÉ','THE HALF VOLLEY','PARK CAFÉ · SERVED BEFORE IT DROPS','cream','mustard','tile','cafe','arch','gable',{arcade:true,awn:'none',shopSides:['right','left'],words:{board:['HALF VOLLEY','Soup of the day','Toast','Hit it early']}}),
];
/** Market Street: the three big fronts on the park road. Family: stone, sand, cream; accents teal, brick, navy. */
export const MARKET_STREET:readonly FacadeDef[]=[
 B('PARK VISITOR CENTRE','PARK VISITOR CENTRE','MAPS · TRAILS · FIND SPACE','stone','teal','slate','none','sash',{kind:'step',roof:'mansard'},{parapet:'pediment',shopSides:['left']}),
 B('MERCADO','THE MIDFIELD MARKET','EVERYTHING GOES THROUGH HERE','sand','brick','tile','grocer','arch','court',{arcade:true,awn:'none',riser:'plank',words:{board:['MIDFIELD MARKET','Fruit','Bread','Win it, give it']}}),
 B('RUA NOVA','THE CLEAN SHEET','LAUNDRY · KITS WASHED BY KICK-OFF','cream','navy','slate','kit','shut',{kind:'L',side:1},{awn:'box',stripes:1,shopSides:['right'],words:{board:['CLEAN SHEET','Kits washed','Bibs folded','Nothing gets past us']}}),
];
/** Town Square corner and the park pair. Family: sage, cream, linen; accents olive, teal, brick. */
export const SQUARE_AND_PARK:readonly FacadeDef[]=[
 B('COURTSIDE','THE GIVE & GO','SANDWICHES · PASS IT ON','linen','brick','tile','cafe','sash',{kind:'attic',roof:'mansard'},{awn:'slope',stripes:1,parapet:'arched',shopSides:['left'],words:{board:['GIVE & GO','Cheese toastie','Soup','Pass and move']}}),
 B('PARK LIBRARY','PARK LIBRARY','READ THE GAME','sage','olive','slate','none','arch','gable',{hang:'book',parapet:'pediment'}),
 B('COMMUNITY WORKSHOP','THE BOOT ROOM','COMMUNITY WORKSHOP · FIX IT TOGETHER','cream','teal','zinc','boots','sash','lean',{awn:'none',riser:'plank',words:{board:['THE BOOT ROOM','Bring it','Mend it','Share it']}}),
];
/** The beach fronts (North Beach kitchen and surf hut, the pier pair). Family: white, soft blue, cream (the seaside cafe reference: white walls, one blue). */
export const BEACH_FRONT:readonly FacadeDef[]=[
 B('BEACH KITCHEN','THE BEACH BALL KITCHEN','GRILLED · SERVED ON THE VOLLEY','white','navy','tile','cafe','sash','flat',{awn:'box',stripes:1,parapet:'rail',words:{board:['BEACH KITCHEN','Grilled corn','Fish wrap','Cold water']}}),
 B('SURF & REPAIR','BOARDS & BOOTS','SURF · REPAIR · BAREFOOT FIVES','mist','teal','zinc','boots','sash','lean',{riser:'plank',hangAt:-1,words:{board:['BOARDS & BOOTS','Wax','Laces','Sand in your studs?']}}),
 B('PIER BAKERY','THE CRUSTY CROSSBAR','PIES OFF THE WOODWORK','cream','navy','tile','bakery','sash','gable',{awn:'scallop',words:{board:['OFF THE BAR','Pier pie','Sea-salt roll','Warm buns']}}),
 B('COAST CAFÉ','THE LAST MINUTE','COFFEE · JUST IN TIME','white','teal','slate','cafe','sash',{kind:'attic',roof:'hip'},{awn:'box',stripes:1,hangAt:-1,parapet:'arched',words:{board:['LAST MINUTE','Coffee','Lemonade','Winner: the cake']}}),
];
/** Club Grounds: garden homes and the club's own rooms (roads on the inner sides). Family: sage, cream, butter, stone; accents olive, slate, brick. */
export const CLUB_GROUNDS:readonly FacadeDef[]=[
 B('GARDEN HOUSE','GARDEN HOUSE','HOME OF THE GROUNDS TEAM','cream','olive','tile','none','shut',{kind:'gable',axis:'z'},{shopSides:['right']}),
 B('CLUB COTTAGES','CLUB COTTAGES','NUMBERS 1 TO 4','butter','slate','slate','none','sash','twin',{shopSides:['right']}),
 B('THE NURSERY','THE SEEDLING SQUAD','PLANTS · GROW YOUR GAME','sage','brick','tile','grocer','sash','lean',{awn:'scallop',riser:'plank',shopSides:['right'],words:{board:['SEEDLINGS','Herbs','Tomatoes','Small today, strong later']}}),
 B('CEDAR HOUSE','CEDAR HOUSE','CLUB FAMILIES','stone','olive','slate','none','french',{kind:'L',side:-1},{parapet:'rail',shopSides:['left']}),
 B('LOCAL LIBRARY','READ OF THE GAME','CLUB LIBRARY · TACTICS SHELF','cream','slate','slate','books','arch','gable',{awn:'none',parapet:'pediment',shopSides:['left'],words:{board:['THIS WEEK','Positions','Formations','Quiet, please']}}),
 B('GREEN TERRACE','GREEN TERRACE','NUMBERS 5 TO 9','butter','olive','tile','none','bay',{kind:'terrace',side:-1},{shopSides:['left']}),
 B('CLUB KITCHEN','THE THIRD HALF','CLUB KITCHEN · AFTER THE WHISTLE','cream','brick','tile','cafe','sash',{kind:'attic',roof:'hip'},{awn:'box',stripes:1,shopSides:['left'],words:{board:['THIRD HALF','Pasta','Fruit','Eat, rest, go again']}}),
 B('JUNIOR CLUB','JUNIOR CLUB','UNDER 7s TO UNDER 12s · EVERYONE PLAYS','stone','slate','zinc','none','sash',{kind:'step',roof:'mansard'},{parapet:'stepped'}),
 B('THE GARDEN CAFÉ','THE GARDEN CAFÉ','POST-MATCH TABLES','sage','brick','tile','cafe','arch','flat',{awn:'scallop',parapet:'rail',words:{board:['POST-MATCH','Tea','Scones','Talk it through']}}),
];
/** Every dressed street. Add a street = add a list here; a building's place on the atlas is its place in this order. */
export const FACADE_STREETS:readonly {id:string;name:string;defs:readonly FacadeDef[]}[]=[{id:'bakery-row',name:'Bakery Row',defs:BAKERY_ROW},{id:'palm-street',name:'Palm Street',defs:PALM_STREET},{id:'stadium-road',name:'Stadium Road',defs:STADIUM_ROAD},
 {id:'old-town-lane',name:'Old Town Lane',defs:OLD_TOWN_LANE},{id:'market-street',name:'Market Street',defs:MARKET_STREET},{id:'square-park',name:'Town Square corner and the park',defs:SQUARE_AND_PARK},{id:'beach-front',name:'Beach fronts',defs:BEACH_FRONT},{id:'club-grounds',name:'Club Grounds',defs:CLUB_GROUNDS}];
export const ALL_FACADES:readonly FacadeDef[]=FACADE_STREETS.flatMap(s=>s.defs);
export const COMIC_FACADES:ReadonlyMap<string,{def:FacadeDef;street:number;slot:number}>=new Map(FACADE_STREETS.flatMap((s,i)=>s.defs.map(def=>[def.label,{def,street:i,slot:ALL_FACADES.indexOf(def)}] as const)));

// ONE lettering atlas for the town: 50 fascias (5 x 10), 48 chalk boards (16 x 3), 6 murals / painted adverts, 8 rooftop signs.
export const FACADE_ATLAS={w:2048,h:1024} as const;
const MURALS=ALL_FACADES.filter(d=>d.words?.mural?.length),ROOFS=ALL_FACADES.filter(d=>d.words?.roof);
/** An atlas region by its key (`fascia:12`, `board:3`, `mural:2`, `roof:1`; the number is the building's slot): x, y, w, h in pixels. */
export function facadeRegion(key:string):readonly [number,number,number,number]{const [k,n]=key.split(':'),s=+n;
 if(k==='fascia')return [(s%5)*409+2,Math.floor(s/5)*52+1,404,50];if(k==='board')return [(s%16)*128+1,524+Math.floor(s/16)*82,126,80];
 if(k==='mural'){const i=Math.max(0,MURALS.indexOf(ALL_FACADES[s]));return [(i%6)*340+2,776,300,120];}
 const i=Math.max(0,ROOFS.indexOf(ALL_FACADES[s]));return [(i%4)*510+2,904+Math.floor(i/4)*50,500,46];}
/** Draws the town's lettering (our own names; the signs carry football words) in each building's accent. Plain 2D canvas calls only. */
export function drawFacadeSigns(ctx:CanvasRenderingContext2D,defs:readonly FacadeDef[]=ALL_FACADES){const A=FACADE_ATLAS;
 const sans=(s:number)=>`800 ${s}px "Trebuchet MS", "Avenir Next", system-ui, sans-serif`,chalk=(s:number)=>`700 ${s}px "Chalkboard SE", "Marker Felt", "Trebuchet MS", sans-serif`;
 const text=(t:string,x:number,y:number,max:number,size:number,col:string,font=sans)=>{let s=size;ctx.font=font(s);while(s>7&&ctx.measureText(t).width>max){s-=1;ctx.font=font(s);}ctx.fillStyle=col;ctx.fillText(t,x,y);};
 const ball=(cx:number,cy:number,r:number,a:string,b:string)=>{ctx.fillStyle=a;ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();ctx.fillStyle=b;for(let i=0;i<5;i++){const q=i*1.2566-1.5708;ctx.beginPath();ctx.arc(cx+Math.cos(q)*r*.62,cy+Math.sin(q)*r*.62,r*.2,0,7);ctx.fill();}ctx.beginPath();ctx.arc(cx,cy,r*.24,0,7);ctx.fill();};
 ctx.clearRect(0,0,A.w,A.h);ctx.textAlign='center';ctx.textBaseline='middle';
 for(const d of defs){const P=facadePaint(d.wall,d.accent,d.roofTone),ink=K.cream,soft=P.accent2,slot=ALL_FACADES.indexOf(d),W=d.words??{};
  {const [x,y,w,h]=facadeRegion('fascia:'+slot);ctx.fillStyle=P.sign;ctx.fillRect(x,y,w,h);text(d.name,x+w/2,y+h*.4,w-90,30,ink);text(d.sub,x+w/2,y+h*.82,w-96,11,soft);ball(x+24,y+h/2,14,ink,P.sign);ball(x+w-24,y+h/2,14,ink,P.sign);}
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
type Deferred={anchor:T.Mesh;ox:number;oz:number;lift:number;fine:T.Mesh|null;near:[number,number,number];signs:FacadeSign[];spots:ReturnType<typeof comicFacade>['spots'];rec:FacadePlaced};
const deferred:Deferred[]=[];
/** Build one building's facade at its shell (world.ts house(), comic look). The caller records the footprint, collider and height. */
export function placeComicFacade(t:FacadeTools,def:FacadeDef,slot:number,o:{x:number;z:number;w:number;d:number;h:number;radius:number}):FacadePlaced{
 const B=comicFacade(def,{w:o.w,d:o.d,h:o.h,radius:o.radius,seed:seedAt(o.x,o.z),slot});let lift=0,anchor=null as unknown as T.Mesh;
 B.shell.forEach((p,i)=>{const m=t.put(p.g,p.c,o.x,0,o.z);m.userData.skipRoofObstacle=true;if(!i){lift=m.position.y;anchor=m;}});
 const place=(k:Kit|null,x:number,y:number,z:number)=>{if(!k)return null;const m=t.put(k.geometry,'#ffffff',x,y,z);m.userData.vertexTint=k.tint;return m;};
 const mid=place(B.mid,o.x,0,o.z);if(mid)mid.userData.skipRoofObstacle=true;
 // near-only detail: world.ts's batch keeps `lampNear` pieces in a tail range drawn within LAMP_LOD.near m of this point
 const fine=place(B.fine,o.x,0,o.z);if(fine)fine.userData.skipRoofObstacle=true;
 const lit=place(B.lit,o.x,0,o.z);if(lit){lit.userData.skipRoofObstacle=true;t.lit(lit,1+DUSK_LIT,true);}
 // window panes: the lit share goes into the shipped window paint (same glow as the old buildings by time of day); its tint cancels
 // the source colour back to the painted glass. The night-only share: plain paint with the warm night glow (no dusk flag).
 if(B.pane){const src=new T.Color(PANE_SOURCE),tint=B.pane.tint.slice();for(let i=0;i<tint.length;i+=3){tint[i]/=src.r;tint[i+1]/=src.g;tint[i+2]/=src.b;}
  const m=t.put(B.pane.geometry,PANE_SOURCE,o.x,0,o.z);m.userData.vertexTint=tint;m.userData.skipRoofObstacle=true;}
 const paneN=place(B.paneN,o.x,0,o.z);if(paneN){paneN.userData.skipRoofObstacle=true;t.lit(paneN,PANE_NIGHT,true);}
 // extra storeys and solid roof furniture: NOT skipped, so world.ts's roof scan makes each a roof obstacle (landable on its level top)
 const masses=B.masses.map(m=>{place(m.kit,o.x+(m.x0+m.x1)/2,m.y0,o.z+(m.z0+m.z1)/2);return {x:o.x+(m.x0+m.x1)/2,z:o.z+(m.z0+m.z1)/2,w:m.x1-m.x0,d:m.z1-m.z0,floor:lift+m.y0,top:lift+m.top,kind:m.kind,...(m.roof?{roof:{...m.roof,eave:lift+m.roof.eave}}:{})};});
 const r={label:def.label,slot,tris:B.tris,masses,signs:B.signs.length,spots:B.spots.length};deferred.push({anchor,ox:o.x,oz:o.z,lift,fine,near:[o.x,lift+o.h*.5,o.z+o.d/2],signs:B.signs,spots:B.spots,rec:r});return r;}
/** After every house is built: ONE signs mesh for the town (one atlas, one material, 1 draw call). Returns what was placed (stats, tests). */
export function finishComicFacades(t:FacadeTools):FacadePlaced[]{
 const pending:FacadeSign[]=[],placed:FacadePlaced[]=[];
 for(const e of deferred){const dx=e.anchor.position.x-e.ox,dz=e.anchor.position.z-e.oz,x=e.ox+dx,z=e.oz+dz;
  if(e.fine)e.fine.userData.lampNear=[e.near[0]+dx,e.near[1],e.near[2]+dz];
  // (Nov 28, owner: "remove these light spots in front of buildings": no ground glow spots from shop windows or wall lamps; the glow
  //  stays on the building: lit panes, lamp lenses, signs)
  for(const q of e.signs)pending.push({...q,x:x+q.x,y:e.lift+q.y,z:z+q.z});
  for(const m of e.rec.masses){m.x+=dx;m.z+=dz;}e.rec.x=x;e.rec.z=z;placed.push(e.rec);}
 deferred.length=0;
 const quads=pending.map(q=>{const r=facadeRegion(q.r),g=new T.PlaneGeometry(q.w,q.h),uv=g.getAttribute('uv') as T.BufferAttribute;
  for(let k=0;k<uv.count;k++)uv.setXY(k,(r[0]+uv.getX(k)*r[2])/FACADE_ATLAS.w,1-(r[1]+(1-uv.getY(k))*r[3])/FACADE_ATLAS.h);
  return g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(q.x,q.y,q.z),new T.Quaternion().setFromEuler(new T.Euler(0,q.yaw,0)),new T.Vector3(1,1,1)));});
 const canvas=quads.length&&typeof document!=='undefined'?document.createElement('canvas'):null,ctx=canvas?(canvas.width=FACADE_ATLAS.w,canvas.height=FACADE_ATLAS.h,canvas.getContext('2d')):null;
 if(ctx&&canvas){drawFacadeSigns(ctx);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;t.textures.push(texture);
  const material=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:'#ffe1aa',emissiveIntensity:0,roughness:.9});material.name='comic-facade-signs';t.materials.push(material);t.nightSigns.push(material);
  const geo=mergeGeometries(quads)!;const mesh=new T.Mesh(geo,material);mesh.name='comic-facade-signs-town';mesh.userData.skipRoofObstacle=true;mesh.castShadow=false;mesh.receiveShadow=true;t.town.add(mesh);}
 quads.forEach(q=>q.dispose());return placed;}
