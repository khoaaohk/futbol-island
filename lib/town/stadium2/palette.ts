// stadium-polish (Dec 11 2026): ONE palette for the MLS GO Stadium, and the ONE baked-light rule. Pure (no three.js).
// Roles decide a colour, not the builder that happens to draw the piece. The builders (parts / corners / dress / skybox / stands /
// decks) still name their legacy hex; `s2Tone` maps each to its role here, so the whole bowl changes in one table
// (tests/stadium2-polish.cjs pins the roles and that no legacy red / orange / black / navy reaches a vertex).
export const S2C={
 /* structure: one warm concrete on every side */
 wall:'#d9d0bc',base:'#a2977f',trim:'#f1ebdd',roof:'#e7e2d5',slab:'#d9d1bf',soffit:'#b9ae98',
 /* seats + steps (kept: the bowl's calm field) */
 seatA:'#d8cfbd',seatB:'#cec4af',treadA:'#d6ccb6',treadB:'#c9bea6',paving:'#cfc3a8',riser:'#a89d86',
 /* ink: sign boards, bands, posts, rails, floodlight heads; glass: every window */
 ink:'#244d49',inkSoft:'#4b6663',inkDeep:'#1d2b2a',glass:'#2f5d62',glassLight:'#9ccdd0',
 /* brand: MLS GO green (small areas), its variants for wayfinding / a few crowd cards */
 brand:'#5fbf4e',brandDeep:'#2e8048',blue:'#3f8fd0',yellow:'#f2c230',purple:'#8f6ad8',lavender:'#c4acf2'/* night-D: the rooftop flower strip */,
 /* signage + small things */
 cream:'#f4efe2',steel:'#dcd8cc',wood:'#a67d55',woodDark:'#6b4e36',
 /* stadium-open (owner Dec 12: the mid concourse "should feel more open"): its ceiling (the upper deck's soffit) and back wall in a LIT
    light concrete, and the light strips under the soffit at the bay rhythm (vertex colour only: no lights) */
 lit:'#efe8d8',lamp:'#fff4d6',
} as const;
export type S2Role=keyof typeof S2C;
/** THE ONE LINE for the owner's yes / no (coordinator, Dec 11): the building's band accent (the band round the facade, the band
 *  between the decks, the entrance and shop jambs, and the paint under the MLS GO marks on those bands). The polish sets it to ink;
 *  the old look is S2_ACCENT='#d6453d' (red). tests/stadium2-polish.cjs then needs '#d6453d' taken off its banned list. */
export const S2_ACCENT:string=S2C.ink;
const R=S2C;
/** stadium-fix14 (owner Dec 12 05:10: "the top band green on the building should match the green of the mls go branding"): the CROWN's
 *  paint, MATCHED TO THE LOGO BY MEASUREMENT (not by hex). The MLS GO mark on the fascia renders (day, desktop, read back from the frame)
 *  sRGB 136,203,106; the crown painted the brand hex through the baked light rendered 62,116,42 (dark olive: the island's light + the
 *  comic tone curve darken and desaturate lit paint). The crown's vertex colour is this LINEAR value (no baked light; the colour attribute
 *  is Float32, so > 1 is allowed: same paint, same program) and renders 138,204,106 (sunny east face and shaded north face alike).
 *  Re-measure (stadium/fix14/crown.cjs) if the island's lights or the tone curve change. The crown stays the 'brand' role. */
export const S2_CROWN_LINEAR:readonly [number,number,number]=[.2,3.3,.14];
/** legacy hex -> role, for everything that is not a crowd card */
const STRUCT:Record<string,string>={
 '#bdb39d':R.wall,'#d9d1bf':R.slab,'#e8dfcd':R.trim,'#efe9dc':R.trim,'#ece3cf':R.trim,'#f4efe2':R.cream,'#f4f1e6':R.cream,'#f7f3e3':R.cream,'#efe7d2':R.cream,
 '#e9e4d6':R.steel,'#d9d6cc':R.steel,'#cdc6b5':R.soffit,'#8d8474':R.base,'#a59c8b':R.base,'#7d7466':R.base,'#a89d86':R.riser,'#b9ad8f':R.paving,
 '#244d49':R.ink,'#385a4e':R.ink,'#2d3550':R.ink,'#53605f':R.inkSoft,'#1d2b2a':R.inkDeep,'#3a3a3a':R.inkDeep,
 '#3e5f73':R.glass,'#365b56':R.glass,'#a9d3d6':R.glassLight,'#7fb3b8':R.glassLight,
 '#d6453d':S2_ACCENT,/* the old team accent: see S2_ACCENT */'#8c2f39':R.brandDeep,'#6f2430':R.ink,/* the VIP chairs: burgundy -> the brand's deep green on ink */
 '#ede6d6':R.lit,'#fffbe8':R.lamp,/* stadium-open */
 '#e3b341':R.yellow,'#e98a3a':R.yellow,'#2f9a5a':R.brandDeep,'#2f6fb5':R.blue,'#7a4fa0':R.purple,'#7a5638':R.wood,'#5a4636':R.woodDark,'#3b2b25':R.woodDark,
};
/** legacy crowd-card hex -> the brand-weighted crowd: greens 3/8, cream 2/8, ink 1/8, blue 1/8, yellow 1/8 (no red, orange, black) */
const CROWD:Record<string,string>={'#d6453d':R.brand,'#2f9a5a':R.brandDeep,'#7a4fa0':'#7fcf6e','#f4f1e6':R.cream,'#e98a3a':'#e6dcc4','#3a3a3a':R.ink,'#2f6fb5':R.blue,'#f2c230':R.yellow};
/** The colour a piece is painted: `kind` = the part's kind ('card' = a crowd card), `id` = its optional part id. */
export function s2Tone(c:string,kind:string,id?:string):string{const k=c.toLowerCase();
 if(kind==='card')return CROWD[k]??c;
 return STRUCT[k]??c;}
/** Two faces take their role from where they are, on every side and corner alike (one rule instead of an id on every builder):
 *  the CROWN = the rim parapet's outward face (the face's LOWEST vertex h >= rim - .15, so a pier that only reaches the rim is not one; vertical, facing away from the pitch): the brand's green line round
 *  the whole stadium; the ROOF = the rooftop's upward faces in the wall colour (h >= rim - .6): lighter and cooler than the plaza.
 *  Returns the role colour, or null to keep the piece's own. `tone` = s2Tone's result; `h` = the lowest vertex of the vertex's triangle. */
export function s2Face(tone:string,ny:number,h:number,rim:number,outward:boolean):string|null{
 if(ny>.7){if(h>=rim-.6&&h<=rim+.05&&(tone===R.wall||tone===R.slab))return R.roof;
  if(S2_UPPER_SEATS_GREEN&&h>=S2_UPPER_TIER_FROM&&h<rim-.6&&(tone===R.seatA||tone===R.seatB))return tone===R.seatA?S2C_SEAT_UP.seatUpA:S2C_SEAT_UP.seatUpB;/* round3-R2: the upper tier's row tops (end of file) */
  /* polish2-P1 (owner Dec 12: "should the interior have some type of texture for the flooring so it's different from the wall?"): every
     raised walking floor (the mid concourse slab + its corners, the hall stair's landing, the upper cross aisle + landings, the rim stair's
     steps: the upward paving / slab faces from 5 m to under the roof) is the DECK paving, darker + cooler than the lit wall beside it */
  return h>=5&&h<rim-.6&&(tone===R.paving||tone===R.slab)?S2C_WALK.deck:null;}
 if(ny<-.5)return null;return outward&&h>=rim-.15&&tone===R.trim?R.brand:null;}
/** The baked light of one vertex (multiplies its colour; the island's lights then shade the face as they do every building).
 *  ny = the face normal's y, h = the vertex height above the terrace (m), rim = the rim's height. Undersides are dark; tops are
 *  light and a touch lighter higher up (light falls into the bowl); walls run from a dark foot to a light top in ONE continuous ramp
 *  by absolute height, so stacked pieces never band at a joint; a crowd card is flat. */
export function s2Light(ny:number,h:number,rim:number,kind:string,tone?:string):number{
 if(kind==='card')return .9;
 /* stadium-open: the mid concourse's lit ceiling + back wall read bright (an underside lit from the strips, not dark); the strips glow */
 if(tone===R.lamp)return 1.55;if(tone===R.lit)return ny<-.5?1.12:1.02;const t=Math.max(0,Math.min(1,h/rim));
 if(ny<-.5)return .6;if(ny>.7)return .97+.07*t;
 return (h<.12?.66:.74)+.14*t;}
/** stadium-entrances (Dec 12 2026, owner: the ring / tunnels / Main Entrance "blend in with the floor"): the walk-in spaces' FLOOR role, one
 *  rule everywhere (ring, corner bays, the ring -> pitch tunnels): a cooler, darker paving than the warm wall, so floor and wall never
 *  read as one surface (the skirting is the ink role, the glow the brand role). Added here at the end (merge-safe). */
export const S2C_WALK={floor:'#868c82',
 /** polish2-P1 (POLISH2-SPEC design system): the interior paving's second slab tone + border course, its joints, and the raised DECK paving
  *  (mid concourse, upper aisle, landings: s2Face) that replaces the wall-coloured paving on upward faces */
 floorDark:'#757b72',joint:'#666c64',deck:'#9a9f93'} as const;
export type S2WalkRole=keyof typeof S2C_WALK;
/** A role's hex: S2C or the walk-in floor. */
export const s2RoleHex=(r:S2Role|S2WalkRole):string=>(S2C as Record<string,string>)[r]??S2C_WALK[r as S2WalkRole];
/** polish2-merge (POLISH2-SPEC design system): the outdoor dress roles the polish2 packages used as local constants, moved here.
 *  hedge = the one hedge green (rooftop planters + the land's hedges); inkRoundel = the ink pre-darkened for the rooftop roundel disc
 *  (matches the band cell's ink plate under the up-face light); plazaJoint = the visible 5 m plaza joint grid; signBlack = round4-merge (owner Dec 13:
 *  "make the logo and stadium color background black so the logo stands out more. also change the green overhang color to black"): the
 *  near-black of the four name signs' background (canvas), their frames / panels, the sign ledge and the two entrance canopies. */
export const S2C_DRESS={hedge:'#5d8a4f',lawn:'#5f7f52'/* round3 R1: the rooftop lawns (= landscape.ts LAND_C.pitGrass) */,inkRoundel:'#1f4441',plazaJoint:'#b39d77',signBlack:'#161a19'/* ROUND4-Q7: the round4-merge mow-stripe roles (lawnMowA / lawnMowB / lawnWorn) removed: the roof lawn draws on the island's grass material */} as const;
/** round3-R2 (ROUND3-SPEC R2.1, owner decision "bowl contrast"; audit #2: the upper tier read as empty pale concrete): the UPPER TIER's
 *  row tops (the upward faces in the seat colours from S2_UPPER_TIER_FROM m over the terrace to under the roof: the upper deck's rows on
 *  the four sides AND the corners, never the cross aisle, the steps (tread / paving roles) or a riser) are a calm deep green, alternating
 *  row by row as the seats do (+0 triangles: s2Face repaints existing faces). Darker paint up there also gives the bowl its night grade
 *  (front rows pale + lit, top rows dark green: paint cannot go darker than the island's moonlight, so the top rows' paint does it).
 *  THE ONE LINE for the owner: S2_UPPER_SEATS_GREEN=false = the pale seats as before. */
export const S2_UPPER_SEATS_GREEN:boolean=true;
export const S2C_SEAT_UP={seatUpA:'#3f8a56',seatUpB:'#357a4b'} as const;
/** the upper tier starts here (m over the terrace): its soffit is 13.5, its first row top 14.7; the lower deck's last row top is 7
 *  (tests/stadium2-night.cjs pins it against s2Params) */
export const S2_UPPER_TIER_FROM=13.5;
