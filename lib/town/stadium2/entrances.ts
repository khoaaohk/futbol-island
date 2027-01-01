// stadium-entrances (Dec 12 2026; owner on the Main Entrance from the high camera: "fix the entrance, it's not a flat color like that.
// blends in with the ground too much, maybe have it glow like the building hover glow so users know you can enter?").
//
// Every way INTO the bowl (Main Entrance, West Gate, Gates A-D) and the two shop doors gets the same "you can go in here" read:
//  1. THE OPENING READS AS A VOID: the passage's floor, walls and ceiling are overlaid with a baked dark gradient (the threshold a little
//     lighter, ink / inkDeep within), so the mouth reads as depth, not as a tan wall panel the colour of the forecourt.
//  2. A GLOW FRAME + THRESHOLD: an ink mat across the mouth with a brand-green edge line, a green threshold line, green chevrons on the
//     mat pointing in, and green strips up the portal's inner edges. The island's "can enter" cue (lib/graphics/buildingGlow.ts +
//     comicHighlight.ts) is a hover-only shader outline; it is NOT reused as a shader here (a ShaderMaterial = a new program on the XS).
//     Its language is: a bright, untoned colour hugging the way in, and the machine night glow (lib/graphics/machineNightGlow.ts, the
//     patch every island paint batch already carries) for the lit-at-night read. So: the green pieces are painted ABOVE white (vertex
//     colour x GLOW_GAIN: brighter than any lit concrete by day) and carry the machine-glow mark in their uv (weight, 1000 = glow in
//     their own colour), which emits at NIGHT only (uMachineNight = STADIUM_NIGHT: 0 by day and at Sunset). Sunset rule (owner Dec 9,
//     sunsetLights.ts: artificial lights treat Sunset like Day): followed: no emission at Sunset, only the bright paint. The weight
//     avoids the comic dusk band (fract(w*100) in .25..75 = lit at comic dusk) on purpose.
//  3. HIERARCHY: Main Entrance widest (deepest mat, three chevrons, the canopy's soffit lit warm at night), West Gate second, A-D smaller.
// COST: ONE mesh on the bowl's own shared paint (the island's linked vertex-colour paint: 0 materials, 0 textures, 0 programs), +1 draw,
// <= ENTRANCE_CAP triangles, no collider (everything is a skin <= 9 cm off a surface that already exists or lies on the floor), nothing
// per frame (the night share is the shared uniform the island already writes). Pure geometry below; three.js only in buildEntrances.
import {FACE} from './faceGate';
import {shoreOn} from '../shoreHills/shoreGate';
import {s2Params,s2Gates,s2Stores,sideById,sideDepths,s2Corners,cornerAxis,cornerDU,cornerXZ,cornerTunnel,s2PassageMouths,deckFrame,s2World,cornerWallU,s2Facade,type S2Gate} from './layout';
import {s2RoleHex,s2Light,type S2Role,type S2WalkRole} from './palette';
import {DRESS_RHYTHM,s2PierLine} from './dress';
import {concoursePlan,RING_LANE} from './concourseData';
import {S2N,S2N_OWN,S2N_WARM,r2} from './night';
import {LAND_Y,LAND_C,WALK_JOINT} from './landscape';
import {s2Drain} from './standsParts';

/** polish2-P1 (POLISH2-SPEC P1.8, owner decision 4 "warm lit windows at night": PENDING): every third pane of the facade's two upper
 *  glazing bands (dress.ts 3) gets a warm-lit pane over it: by day the glass's own colour at the bowl's baked light (looks unchanged), at
 *  NIGHT a lit interior (the machine glow's warm white, flag 2000); at Sunset nothing (the island's rule: uMachineNight = 0). The owner's
 *  "no" = this one line false. */
export const S2_NIGHT_WINDOWS=true;
/** The triangle cap of this file's mesh (coordinator: its own counted budget, <= 700). */
export const ENTRANCE_CAP=1400-240/* the coordinator's 1,400 for entrances + shop signs + ring: the signs take 232 */;
/** Paint gain of the glowing pieces (vertex colour x gain: brighter than lit white concrete in daylight; tone mapping rolls it off). */
export const GLOW_GAIN=1.6;
/** Machine-glow weight at night (machineNightGlow.ts: emission = colour x weight x night). fract(w*100) = 0: never in the comic dusk band. */
export const GLOW_NIGHT=1.5,SOFFIT_NIGHT=1.2;
/** machineNightGlow.ts flags (kept as numbers here: this file stays pure for the Node tests). */
export const GLOW_FLAG=1000,GLOW_WARM_FLAG=2000;
/** Floor lift of the overlays (the paving is at 4-6 cm; the stadium-ground apron sits under 8 cm). */
export const Y_FLOOR=.075,Y_MAT=.085,Y_LINE=.092;

export type EntranceKind=/* round3-R2 */'screen'|'mat'|'line'|'chevron'|'frame'|'void'|'soffit'|'gateframe'|'floor'|'skirting'|/* polish2-P1 */'fade'|'panel'|'band'|'joint'|'window'|/* night-N2 */'spill'|'edge';
type Role=S2Role|S2WalkRole|/* night-N2: the land's walk paving (landscape.ts LAND_C.walk): the spill lies on it in its colour */'landWalk';
/** The ring's floor skin over the 6 cm paving (concourse.ts RF: its floor marks ride on it). */
export const RING_FLOOR_Y=.065;
/** The corner gates' frame (replaces parts.ts's posts + the 4.4 m header that floated mid-mouth, owner Dec 12): the header's depth. */
export const GATE_HEADER_D=.8;
/** stadium-entrances2: the hall floor's fade from the mouth's dark to the walk-in floor role (m past the dark run) */
export const FADE=5;
/** polish2-P1 (POLISH2-SPEC design system): the mouth's darkest wall stop (ink x this, was near-black inkDeep x .45), held to the mat's inner edge (>= 2 m),
 *  then faded to the wall field over the next metres (`fade` quads); panel joints every PANEL m (wall x JOINT_F); the cap band's depth */
export const MOUTH_INK=.75,PANEL=4,JOINT_F=.64,JOINT_W=.05,CAP=.4;
/** ROUND4-Q1 (R1: a piece on a wall stands >= 15 mm proud of the paint under it; audit: the skirting lay IN the plane of the mouth's dark
 *  wall run, the worst glitch in the stadium): the wall layers' offsets from the wall face (m). WALL_PAINT = the void / fade run and the
 *  cap band; SKIRT = the ink dado + cream line (15 mm over the paint); FRAME = the tunnels' green ring-side jambs (15 mm over the skirting);
 *  RETURN = the skirting's 0.3 m return round the hall's corner onto the ring wall; END_CAP = the ink end cap where a stair slot opens the wall */
export const WALL_PAINT=.03,SKIRT=.06,FRAME_OFF=.075,RETURN=.3,END_CAP=.06;/* round4-merge (Q5's finding: the Main Entrance mouth flickered at night from the south plaza, 96 m off): the skirting 3 cm over the paint (was 1.5 cm), the frame 1.5 cm over it */
/** the walls' wall-field factor (the bowl's s2Light at mid height, so the fade ends on the wall's own tone) */
const FIELD_F=.78;
/** each passage's cap-band role: the quarter it opens from (four different colours on the four corner gates) */
const CAP_ROLE:Record<string,Role>={main:'brandDeep','gate-w':'purple','gate-a':'blue','gate-b':'brandDeep','gate-c':'yellow','gate-d':'purple'};
/** One quad: corners p0..p3 (world), their colours (palette role x baked factor), the side it faces (world normal), glow weight + flag. */
export type EntranceQuad={gate:string;kind:EntranceKind;p:[number,number,number][];role:Role[];f:number[];n:[number,number,number];glow:number;flag:number;
 /** night-N2: per-corner glow weights (a soft gradient: spill, mouths); absent = `glow` on every corner */g?:number[]};
/* night-N2 (NIGHT-SPEC N2, owner Dec 12 "nothing gives off light"): the night marks of this mesh's pieces. Every overlay that covers a
   bowl floor / wall (ring floor, hall floors, skirting, bands, joints) takes the INDOOR level (S2N.indoor, own colour) so it is lit like the
   bowl under it (N1); the mouths' dark run (void / fade: the ink read by day) glows WARM at the indoor level (a lit opening at night, never
   a black hole); spill = warm gradients (weight per corner) on the ground the light falls on. Day and Sunset: unchanged (night factor 0). */
const IN_W=S2N.indoor.wall,IN_F=S2N.indoor.floor,IN_C=S2N.indoor.ceiling;
/** the mouths' lit run (warm, the indoor level) and the threshold mat (warm: the light at the door) */
export const MOUTH_NIGHT={wall:.2,floor:.16,ceil:.22,mat:.2,end:.08} as const;void IN_C;
/** spill: Main Entrance / West Gate / corner gates onto the forecourt walk (weight at the door, m out, half width at the door / at mid);
 *  corner tunnel mouths into the trench (weight at the mouth, m toward the pitch); the passages' floor (ring end, pitch end) */
export const SPILL={main:{w:.7,len:15,h0:4.6,h1:5.4},west:{w:.5,len:11,h0:4.2,h1:5.6},gate:{w:.45,len:10,h0:3.6,h1:5},mouth:{w:.45,len:6},passage:{ring:.3,pitch:.34},
 /** 6 mm over the walk paving (LAND_Y.walk), 8 mm under its edge band (LAND_Y.edge): the walk's own colour, so by day it is the walk */y:LAND_Y.walk+.006,
 /** the forecourt's central walk lies 3 cm higher (the land's lift there: build 1 drew the Main Entrance's spill under it): 6 mm over it */yMain:WALK_JOINT.y-.015/* ROUND4-Q1 (T1): 15 mm UNDER the central walk's joints + border courses (dress.ts 14: WALK_JOINT.y; it lay 4 mm under them), 5 mm over the walk (its own colour) */} as const;

type Frame={x:number;z:number;y:number;ox:number;oz:number;ax:number;az:number};
const W=(F:Frame,d:number,a:number,y:number):[number,number,number]=>[F.x+F.ox*d+F.ax*a,F.y+y,F.z+F.oz*d+F.az*a];
const N=(F:Frame,d:number,a:number,y:number):[number,number,number]=>[F.ox*d+F.ax*a,y,F.oz*d+F.az*a];

/** The six mouths: (frame, mouth half width, inner half width, interior depth, ceiling, lintel, portal pieces) from the one layout. */
export function entranceMouths(){const P=s2Params(),G=P.gate,slab=P.concourse.top-P.concourse.thick;
 return s2Gates().map((g:S2Gate)=>{const l=Math.hypot(g.outX,g.outZ),m=Math.hypot(g.alongX,g.alongZ);
  const F:Frame={x:g.x,z:g.z,y:P.baseY,ox:g.outX/l,oz:g.outZ/l,ax:g.alongX/m,az:g.alongZ/m};
  if(g.passage){const s=sideById(g.side),pass=s.passages.find(q=>q.id===g.id)!,D=sideDepths(s);
   return {id:g.id,name:g.name,rank:g.id==='main'?0:1,F,half:pass.half,inner:pass.half,depth:s.wall-D.outerStart,start:0,ceil:slab,lintel:pass.h,
    /* dress.ts 6: pylons a half+.25..half+1.15, 0..0.6 proud, head bottom at h+.2; accent band on the pylon front at .6-.66 */
    portal:{inner:pass.half+.25,front:.66,top:pass.h+.2},post:0,mat:g.id==='main'?{half:pass.half+1.2,d:3.4,chev:[-3.6,0,3.6]}:{half:pass.half+1.1,d:2.8,chev:[-2.4,2.4]}};}
  /* a corner gate: posts at +-(w/2 .. w/2+1) d +-.5, header 4.4 d +-.4, turnstiles against the posts (lane 8.6 m); dress pylons
     a w/2+.5+.3 -+ .68 (inner face 5.12), d -.1..1.26, plinth to .7; the tunnel (half 6, ceiling the slab) behind the mouth's last 1.3 m */
  const h=g.width/2;return {id:g.id,name:g.name,rank:2,F,half:h,inner:P.corner.tunnelHalf,depth:sideById('east').wall-sideDepths(sideById('east')).outerStart-2.5,start:-(G.post+.3),ceil:slab,lintel:slab-GATE_HEADER_D,
   /* the frame: posts h..h+post (d +-post/2) floor -> the opening's top (the tunnel ceiling), the header tight under it */
   portal:{inner:h,front:G.post/2,top:slab-GATE_HEADER_D},post:G.post,mat:{half:h-.1,d:2.6,chev:[-2.2,2.2]}};});
}

/** Every quad of the entrance cues (world space). */
export function entranceQuads():EntranceQuad[]{return s2Drain(entranceQuads__steps());}
/** w2b: the same list as a generator (yields per mouth and between the stores / night windows / west screen / ring skin): identical output. */
export function* entranceQuads__steps():Generator<void,EntranceQuad[],unknown>{const out:EntranceQuad[]=[];
 const quad=(gate:string,kind:EntranceKind,p:[number,number,number][],role:Role[],f:number[],want:[number,number,number],glow=0,flag=0,g?:number[])=>{
  // wind the quad so its geometric normal faces `want` (backface culling hides it from the other side: from inside / behind)
  const e1=[p[1][0]-p[0][0],p[1][1]-p[0][1],p[1][2]-p[0][2]];let e2=[p[3][0]-p[0][0],p[3][1]-p[0][1],p[3][2]-p[0][2]];
  let n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];
  if(Math.hypot(n[0],n[1],n[2])<1e-9){/* night-N2: a fan's apex quad (p0 p1 p3 in a line): wind by its first real triangle */e2=[p[2][0]-p[0][0],p[2][1]-p[0][1],p[2][2]-p[0][2]];n=[e1[1]*e2[2]-e1[2]*e2[1],e1[2]*e2[0]-e1[0]*e2[2],e1[0]*e2[1]-e1[1]*e2[0]];}
  if(n[0]*want[0]+n[1]*want[1]+n[2]*want[2]<0){p=[p[0],p[3],p[2],p[1]];role=[role[0],role[3],role[2],role[1]];f=[f[0],f[3],f[2],f[1]];if(g)g=[g[0],g[3],g[2],g[1]];}
  const q:EntranceQuad={gate,kind,p,role,f,n:want,glow,flag};if(g)q.g=g.map(r2);out.push(q);};
 const G=GLOW_GAIN;
 for(const M of entranceMouths()){yield;const F=M.F,id=M.id,up=N(F,0,0,1),down=N(F,0,0,-1),outN=N(F,1,0,0);
  // 1. THE VOID: floor (3 runs: threshold -> ink -> inkDeep, then back up toward the ring so the far end has no hard edge)
  const f0=-M.mat.d;/* the void floor starts at the mat's inner edge (the mat sits inside the wall line) *//* a corner's void floor starts under the mat's inner edge (no paving strip between them) */
  /* owner Dec 12 (the hall inside the Main Entrance: "not a basement"): the dark read is the MOUTH (its first DARK m: what the plaza sees);
     past it the hall takes the walk-in rule (floor role, ink skirting, light strips under the ceiling) */
  const dk=f0-4,fl:[number,number,Role,number,Role,number][]=[[f0,dk,'inkDeep',.7,'ink',.75]];
  /* stadium-entrances2 (after the pictures: from the owner's high camera the mouth showed 4 m of dark, then a lit grey floor with joint
     lines = "a floor going in", not depth): the floor fades ink -> floor over the next FADE m instead of stepping, so the opening reads deep
     from outside while the hall past it stays a lit walk-in floor (the walls keep the walk-in rule) */
  const dg=dk-FADE;quad(id,'floor',[W(F,dk,-(M.inner-.02),RING_FLOOR_Y),W(F,dk,M.inner-.02,RING_FLOOR_Y),W(F,dg,M.inner-.02,RING_FLOOR_Y),W(F,dg,-(M.inner-.02),RING_FLOOR_Y)],['ink','ink','floor','floor'],[.75,.75,1,1],up,0,S2N_WARM,[MOUTH_NIGHT.floor,MOUTH_NIGHT.floor,MOUTH_NIGHT.end,MOUTH_NIGHT.end]);
  /* ROUND4-Q1 item 10: a hall's floor ends ON the ring floor's outer edge (ringOuterD: it ran 5 cm on under the ring's slab, two shades in one plane) */
  const dEndF=M.rank<2?Math.max(-M.depth,ringOuterD(F)):-M.depth;
  quad(id,'floor',[W(F,dg,-(M.inner-.02),RING_FLOOR_Y),W(F,dg,M.inner-.02,RING_FLOOR_Y),W(F,dEndF,M.inner-.02,RING_FLOOR_Y),W(F,dEndF,-(M.inner-.02),RING_FLOOR_Y)],['floor','floor','floor','floor'],[1,1,1,1],up,IN_F,S2N_OWN);
  for(let d=dk-3;d>-M.depth+.5;d-=3)quad(id,'floor',[W(F,d+.03,-(M.inner-.05),RING_FLOOR_Y+.008),W(F,d+.03,M.inner-.05,RING_FLOOR_Y+.008),W(F,d-.03,M.inner-.05,RING_FLOOR_Y+.008),W(F,d-.03,-(M.inner-.05),RING_FLOOR_Y+.008)],['joint','joint','joint','joint'],[1,1,1,1],up,IN_F,S2N_OWN);/* the ring's paving joints carried through; round3-finish (owner picture 1 (iii): "two stray dark-teal lines on the floor at the hall junction"): in the ring's own joint role (grey), not ink */
  const fh=M.inner-.02;
  for(const [d0,d1,r0,f0,r1,f1] of fl)quad(id,'void',[W(F,d0,-fh,Y_FLOOR),W(F,d0,fh,Y_FLOOR),W(F,d1,fh,Y_FLOOR),W(F,d1,-fh,Y_FLOOR)],[r0,r0,r1,r1],[f0,f0,f1,f1],up,MOUTH_NIGHT.floor,S2N_WARM);
  // the side walls (the jambs' reveal and the passage walls), facing into the passage: dark from the mouth in, a touch lighter at the foot
  /* polish2-P1 (audit B1 "near-black, then jump to a light wall"): the mouth's first walls are ink x MOUTH_INK (a dark green wall, not a
     hole) to the mat's inner edge, then fade to the wall's own field over FADE m; past it the hall's walls take the design system: the skirting (ink
     dado + cream line), panel joints every PANEL m and the quarter's cap band under the ceiling. On the hall stair's side the stair's
     slot opens the wall: everything there ends square at the slot (B5: the dado no longer runs on in the air past the first tread) */
  const dm=Math.min(M.start-2,-M.mat.d)/* dark to the mat's inner edge (>= 2 m), then FADE m to the field */,dF=dm-FADE,G0=s2Gates().find(g=>g.id===id)!,sd=G0.passage?sideById(G0.side):null,FS=sd?deckFrame(sd):null;
  for(const sg of [-1,1]){const a=sg*(M.inner-.03),inward=N(F,0,-sg,0);
   /* the far end of this wall's run: the stair slot's near edge when the slot opens this wall (side frame a beyond the wall is in it) */
   /* polish2-merge (P1 C-05/C-08/C-12/C-15): a corner gate passage's walls run on 3.3 m past its nominal end to the ring line (the shorter wall's 3.4 m) */
   let dEnd=-M.depth-(M.rank===2?3.3:0);if(sd&&FS&&FS.stairs){const p=W(F,-M.depth+.5,sg*(M.inner+.3),0),c=s2Params().centre,sa=sd.axis==='x'?p[2]-c.z:p[0]-c.x;
    if(sa>=FS.stair.a0-.05&&sa<=FS.stair.a1)dEnd=-(sd.wall-FS.stair.d1);}
   /* ROUND4-Q1 item 1: the skirting SKIRT m off the wall (15 mm over the void / fade paint at WALL_PAINT: they were one plane, 12 walls) */
   {const as=sg*(M.inner-SKIRT),slot=dEnd>-M.depth-(M.rank===2?3.3:0)+1e-6,de=!slot&&M.rank<2?dEnd-SKIRT:dEnd/* to the return's plane */;
    quad(id,'skirting',[W(F,dk,as,0),W(F,de,as,0),W(F,de,as,1),W(F,dk,as,1)],['ink','ink','ink','ink'],[.9,.9,.9,.9],inward,IN_W,S2N_OWN);
    quad(id,'skirting',[W(F,dk,as,1),W(F,de,as,1),W(F,de,as,1.1),W(F,dk,as,1.1)],['cream','cream','cream','cream'],[1,1,1,1],inward,IN_W,S2N_OWN);
    /* item 9 (EL-31): where the hall stair's slot opens the wall the skirting ends on an ink end cap (END_CAP over the wall face, facing
       the slot); on the halls' other wall it turns the corner onto the ring's outer wall for RETURN m (both bands, SKIRT proud of it) */
    if(slot)quad(id,'skirting',[W(F,dEnd,sg*M.inner,0),W(F,dEnd,sg*(M.inner-END_CAP),0),W(F,dEnd,sg*(M.inner-END_CAP),1.1),W(F,dEnd,sg*M.inner,1.1)],['ink','ink','ink','ink'],[.9,.9,.9,.9],N(F,-1,0,0),IN_W,S2N_OWN);
    else if(M.rank<2){const dr=dEnd-SKIRT,toRing=N(F,-1,0,0);
     quad(id,'skirting',[W(F,dr,sg*(M.inner-SKIRT),0),W(F,dr,sg*(M.inner+RETURN),0),W(F,dr,sg*(M.inner+RETURN),1),W(F,dr,sg*(M.inner-SKIRT),1)],['ink','ink','ink','ink'],[.9,.9,.9,.9],toRing,IN_W,S2N_OWN);
     quad(id,'skirting',[W(F,dr,sg*(M.inner-SKIRT),1),W(F,dr,sg*(M.inner+RETURN),1),W(F,dr,sg*(M.inner+RETURN),1.1),W(F,dr,sg*(M.inner-SKIRT),1.1)],['cream','cream','cream','cream'],[1,1,1,1],toRing,IN_W,S2N_OWN);}}
   {const top=M.start>-1.01&&M.rank<2?M.lintel:M.ceil,I=MOUTH_INK;
    quad(id,'void',[W(F,M.start,a,0),W(F,dm,a,0),W(F,dm,a,M.ceil-.03),W(F,M.start,a,Math.min(top,M.ceil)-.03)],['ink','ink','ink','ink'],[I,I,I,I],inward,MOUTH_NIGHT.wall,S2N_WARM);
    quad(id,'fade',[W(F,dm,a,0),W(F,dF,a,0),W(F,dF,a,M.ceil-.03),W(F,dm,a,M.ceil-.03)],['ink','wall','wall','ink'],[I,FIELD_F,FIELD_F,I],inward,0,S2N_WARM,[MOUTH_NIGHT.wall,MOUTH_NIGHT.end,MOUTH_NIGHT.end,MOUTH_NIGHT.wall]);}
   const ac=sg*(M.inner-.04),cr=CAP_ROLE[id]??'ink';
   quad(id,'band',[W(F,dk,ac,M.ceil-.03-CAP),W(F,dEnd,ac,M.ceil-.03-CAP),W(F,dEnd,ac,M.ceil-.04),W(F,dk,ac,M.ceil-.04)],[cr,cr,cr,cr],[1,1,1,1],inward,IN_W,S2N_OWN);
   const art=M.rank<2&&sg*(F.ax*F.oz-F.az*F.ox)>0;/* the halls' welcome supergraphic covers the leaver's-left wall (concourse.ts 11): no joints behind it */
   if(!art)for(let d=dk-2;d>dEnd+.5;d-=PANEL)quad(id,'panel',[W(F,d+JOINT_W,ac,1.1),W(F,d-JOINT_W,ac,1.1),W(F,d-JOINT_W,ac,M.ceil-.03-CAP),W(F,d+JOINT_W,ac,M.ceil-.03-CAP)],['wall','wall','wall','wall'],[JOINT_F,JOINT_F,JOINT_F,JOINT_F],inward,IN_W,S2N_OWN);}
  // the ceiling (the slab's underside through the passage) and, on the two passages, the lintel's underside (the facade's last metre)
  {const c0=M.rank<2?-1:M.start;quad(id,'fade',[W(F,c0,-fh,M.ceil-.03),W(F,c0,fh,M.ceil-.03),W(F,dk,fh,M.ceil-.03),W(F,dk,-fh,M.ceil-.03)],['ink','ink','slab','slab'],[.7,.7,.6,.6],down,0,S2N_WARM,[MOUTH_NIGHT.ceil,MOUTH_NIGHT.ceil,MOUTH_NIGHT.end,MOUTH_NIGHT.end]);/* polish2-P1: ink -> the slab's underside (was inkDeep x .45) */
   for(const o of [-M.inner*.5,M.inner*.5])quad(id,'soffit',[W(F,dk-1,o-.28,M.ceil-.025),W(F,dk-1,o+.28,M.ceil-.025),W(F,-M.depth+.5,o+.28,M.ceil-.025),W(F,-M.depth+.5,o-.28,M.ceil-.025)],['cream','cream','cream','cream'],[1.2,1.2,1.2,1.2],down,SOFFIT_NIGHT,GLOW_WARM_FLAG);/* the ring's light strips, carried through the hall */
   if(M.rank<2)quad(id,'void',[W(F,0,-fh,M.lintel-.03),W(F,0,fh,M.lintel-.03),W(F,-1,fh,M.lintel-.03),W(F,-1,-fh,M.lintel-.03)],['ink','ink','ink','ink'],[.6,.6,.55,.55],down,MOUTH_NIGHT.ceil,S2N_WARM);}
  // 2. THE THRESHOLD: an ink mat across the mouth, a green edge line at its outer edge, a green threshold line, chevrons pointing in
  const T=M.mat,m0=0;/* coordinator Dec 12: outside the wall line is stadium-ground's paving: the mat runs from the wall line IN (d 0 .. -T.d) */
  quad(id,'mat',[W(F,m0,-T.half,Y_MAT),W(F,m0,T.half,Y_MAT),W(F,-T.d,T.half,Y_MAT),W(F,-T.d,-T.half,Y_MAT)],['ink','ink','ink','ink'],[.8,.8,.8,.8],up,MOUTH_NIGHT.mat,S2N_WARM);
  // night-N2: THE SPILL onto the forecourt walk (NIGHT-SPEC N2.2 / R3: the island's glow spots are built before this chunk mounts, so
  // the spill is this mesh's own warm gradient on the walk, painted in the walk's colour = the walk by day): a soft fan from the door
  spill(quad,id,F,M.rank===0?SPILL.main:M.id==='gate-w'?SPILL.west:SPILL.gate,M.rank===2?Math.min(M.half-.2,SPILL.gate.h0):undefined);
  const lw=M.rank===0?.32:.24;
  quad(id,'line',[W(F,-T.d,-T.half,Y_LINE),W(F,-T.d,T.half,Y_LINE),W(F,-T.d+lw*.6,T.half,Y_LINE),W(F,-T.d+lw*.6,-T.half,Y_LINE)],['brand','brand','brand','brand'],[G,G,G,G],up,GLOW_NIGHT,GLOW_FLAG);
  quad(id,'line',[W(F,-lw,-T.half,Y_LINE),W(F,-lw,T.half,Y_LINE),W(F,-.01,T.half,Y_LINE),W(F,-.01,-T.half,Y_LINE)],['brand','brand','brand','brand'],[G,G,G,G],up,GLOW_NIGHT,GLOW_FLAG);
  const cw=M.rank===0?2.4:M.rank===1?2.1:1.8,cd=cw*.45,ct=M.rank===0?.36:.3,cm=-T.d/2+cd/2-.05;
  for(const a of T.chev)for(const sg of [-1,1]){/* one arm: from the apex (d cm-cd, a) out to (cm, a + sg*cw/2), ct wide along d */
   const ap=cm-cd,ex=cm;quad(id,'chevron',[W(F,ap,a,Y_LINE),W(F,ex,a+sg*cw/2,Y_LINE),W(F,ex+ct,a+sg*cw/2,Y_LINE),W(F,ap+ct,a,Y_LINE)],['brand','brand','brand','brand'],[G,G,G,G],up,GLOW_NIGHT,GLOW_FLAG);}
  // 3. THE GLOW FRAME: green strips up the portal's inner faces (facing the opening) and its front faces (facing out), a bar under the head
  const pi=M.portal.inner,sw=M.rank===0?.5:M.rank===1?.4:.36,y0=0,yT=M.portal.top;
  if(M.rank===2){/* THE CORNER GATE FRAME (parts.ts's posts + header skipped: isOldGateFrame): ink posts floor -> header, the header under the
     tunnel's ceiling; green strips on the posts' inner faces (above the turnstiles) and the header's underside + front */
   const h=M.half,pd=M.post/2,top=M.ceil,hb=top-GATE_HEADER_D,inkF=[.85,.85,.85,.85];
   const boxQ=(a0:number,a1:number,d0:number,d1:number,y0:number,y1:number,faces:string)=>{
    if(faces.includes('o'))quad(id,'gateframe',[W(F,d1,a0,y0),W(F,d1,a1,y0),W(F,d1,a1,y1),W(F,d1,a0,y1)],['ink','ink','ink','ink'],inkF,outN);
    if(faces.includes('i'))quad(id,'gateframe',[W(F,d0,a0,y0),W(F,d0,a1,y0),W(F,d0,a1,y1),W(F,d0,a0,y1)],['ink','ink','ink','ink'],inkF,N(F,-1,0,0));
    if(faces.includes('l'))quad(id,'gateframe',[W(F,d0,a0,y0),W(F,d1,a0,y0),W(F,d1,a0,y1),W(F,d0,a0,y1)],['ink','ink','ink','ink'],inkF,N(F,0,-1,0));
    if(faces.includes('r'))quad(id,'gateframe',[W(F,d0,a1,y0),W(F,d1,a1,y0),W(F,d1,a1,y1),W(F,d0,a1,y1)],['ink','ink','ink','ink'],inkF,N(F,0,1,0));
    if(faces.includes('b'))quad(id,'gateframe',[W(F,d0,a0,y0),W(F,d0,a1,y0),W(F,d1,a1,y0),W(F,d1,a0,y0)],['ink','ink','ink','ink'],inkF,down);};
   boxQ(-h-2*pd,-h,-pd,pd,0,hb,'oilr');boxQ(h,h+2*pd,-pd,pd,0,hb,'oilr');boxQ(-h-2*pd,h+2*pd,-.4,.4,hb,top-.01,'oib');
   for(const sg of [-1,1])quad(id,'frame',[W(F,-pd,sg*(h-.02),1.07),W(F,pd,sg*(h-.02),1.07),W(F,pd,sg*(h-.02),hb),W(F,-pd,sg*(h-.02),hb)],['brand','brand','brand','brand'],[G,G,G,G],N(F,0,-sg,0),GLOW_NIGHT,GLOW_FLAG);
   quad(id,'frame',[W(F,.42,-h,hb),W(F,.42,h,hb),W(F,.42,h,hb+.3),W(F,.42,-h,hb+.3)],['brand','brand','brand','brand'],[G,G,G,G],outN,GLOW_NIGHT,GLOW_FLAG);
   quad(id,'frame',[W(F,-.4,-h,hb-.02),W(F,-.4,h,hb-.02),W(F,.4,h,hb-.02),W(F,.4,-h,hb-.02)],['brand','brand','brand','brand'],[G,G,G,G],down,GLOW_NIGHT,GLOW_FLAG);}
  else for(const sg of [-1,1]){const a=sg*(pi-.02),inward=N(F,0,-sg,0),d0=0;
   quad(id,'frame',[W(F,d0,a,y0),W(F,M.portal.front,a,y0),W(F,M.portal.front,a,yT),W(F,d0,a,yT)],['brand','brand','brand','brand'],[G,G,G,G],inward,GLOW_NIGHT,GLOW_FLAG);
   const df=M.portal.front+.03,yF=M.portal.top;
   quad(id,'frame',[W(F,df,sg*pi,y0),W(F,df,sg*(pi+sw),y0),W(F,df,sg*(pi+sw),yF),W(F,df,sg*pi,yF)],['brand','brand','brand','brand'],[G,G,G,G],outN,GLOW_NIGHT,GLOW_FLAG);}
  if(M.rank<2){/* stadium-entrances2 (owner: "EXIT / PLAZA over the way out with your frame"): the same green frame seen from INSIDE: a strip up
     each hall wall at the facade's inner face (d -1 .. -1.45) and a band on the lintel's inner face (d -1, lintel .. ceiling); the hall's
     EXIT board (concourse.ts 11) hangs 4.4 m in */
   for(const sg of [-1,1])quad(id,'frame',[W(F,-1,sg*(M.inner-.045),0),W(F,-1.45,sg*(M.inner-.045),0),W(F,-1.45,sg*(M.inner-.045),M.ceil-.04),W(F,-1,sg*(M.inner-.045),M.ceil-.04)],['brand','brand','brand','brand'],[G,G,G,G],N(F,0,-sg,0),GLOW_NIGHT,GLOW_FLAG);
   /* ROUND4-Q1 (hallW-08 night: 1 cm off the lintel's inner face fought from across the bowl): 15 mm proud */
   quad(id,'frame',[W(F,-1.015,-(M.inner-.04),M.lintel),W(F,-1.015,M.inner-.04,M.lintel),W(F,-1.015,M.inner-.04,M.ceil-.04),W(F,-1.015,-(M.inner-.04),M.ceil-.04)],['brand','brand','brand','brand'],[G,G,G,G],N(F,-1,0,0),GLOW_NIGHT,GLOW_FLAG);}
  if(M.rank<2){/* the portal head's underside */quad(id,'frame',[W(F,0,-pi,M.portal.top-.02),W(F,0,pi,M.portal.top-.02),W(F,M.portal.front,pi,M.portal.top-.02),W(F,M.portal.front,-pi,M.portal.top-.02)],['brand','brand','brand','brand'],[G,G,G,G],down,GLOW_NIGHT,GLOW_FLAG);}
  // the Main Entrance's canopy: its soffit lit (cream above white by day, a warm lit underside at night): dress.ts 6 (cw = half+1.5, cy 8.8, 5 m deep)
  /* night-N2: the West Gate's canopy (dress.ts 6: 3.5 m deep, cy 8.2) gets the same lit soffit; both canopies' front fascia a warm edge
     strip (S2N.mainSpill.edge: not a black bar at night; cream paint by day, as dress.ts's fascia) */
  if(M.rank<2){const east=M.rank===0,cy0=east?8.8:8.2,dep=east?5:3.5,cy=cy0-.05-.03,cw=M.half+1.3,ce=M.half+1.5+.03;
   const rim=s2Params().outer.top,fs=east?1.25:s2Light(-1,cy0-.05,rim,'box')/* West: the dress soffit's own day shade (unchanged by day) */,fe=s2Light(0,cy0+.1,rim,'box');
   quad(id,'soffit',[W(F,.2,-cw,cy),W(F,.2,cw,cy),W(F,dep-.2,cw,cy),W(F,dep-.2,-cw,cy)],['cream','cream','cream','cream'],[fs,fs,fs,fs],down,SOFFIT_NIGHT,GLOW_WARM_FLAG);
   quad(id,'edge',[W(F,dep+.07,-ce,cy0-.25),W(F,dep+.07,ce,cy0-.25),W(F,dep+.07,ce,cy0+.45),W(F,dep+.07,-ce,cy0+.45)],['cream','cream','cream','cream'],[fe,fe,fe,fe],outN,S2N.mainSpill.edge,GLOW_WARM_FLAG);}
 }
 // 4. THE SHOP DOORS (Club Shop, Matchday Store): the same language, smaller: green strips on the door's cream jambs + head, a mat with a line
 //    and one chevron in front of the shop front's solid strip (storeFronts.ts STORE_FRONT.solid .95 m)
 yield;for(const st of s2Stores()){const P=s2Params(),s=sideById(st.side),door=st.door,id='door-'+st.id;
  const F:Frame={x:door.x,z:door.z,y:P.baseY,ox:s.axis==='x'?s.out:0,oz:s.axis==='z'?s.out:0,ax:s.axis==='x'?0:1,az:s.axis==='x'?1:0},outN=N(F,1,0,0),up=N(F,0,0,1);
  const hw=door.w/2,J=.15,zf=.32,G2=GLOW_GAIN;/* storeFronts.ts buildFront 3: jambs 0.15 wide, 0..0.3 out of the door plane (+2 cm) */
  for(const sg of [-1,1])quad(id,'frame',[W(F,zf,sg*hw,0),W(F,zf,sg*(hw+J),0),W(F,zf,sg*(hw+J),door.h+J),W(F,zf,sg*hw,door.h+J)],['brand','brand','brand','brand'],[G2,G2,G2,G2],outN,GLOW_NIGHT,GLOW_FLAG);
  quad(id,'frame',[W(F,zf,-hw,door.h),W(F,zf,hw,door.h),W(F,zf,hw,door.h+J),W(F,zf,-hw,door.h+J)],['brand','brand','brand','brand'],[G2,G2,G2,G2],outN,GLOW_NIGHT,GLOW_FLAG);
  const m0=.97,m1=P.store.recess-.04,mh=hw+.5;/* the recess floor in front of the solid strip, inside the wall line */
  quad(id,'mat',[W(F,m0,-mh,Y_MAT),W(F,m0,mh,Y_MAT),W(F,m1,mh,Y_MAT),W(F,m1,-mh,Y_MAT)],['ink','ink','ink','ink'],[.8,.8,.8,.8],up,MOUTH_NIGHT.mat,S2N_WARM);/* night-N2: the shop's lit doorway on its mat */
  quad(id,'line',[W(F,m1-.12,-mh,Y_LINE),W(F,m1-.12,mh,Y_LINE),W(F,m1,mh,Y_LINE),W(F,m1,-mh,Y_LINE)],['brand','brand','brand','brand'],[G2,G2,G2,G2],up,GLOW_NIGHT,GLOW_FLAG);
  const cm=m0+.32,cd=.22;for(const sg of [-1,1])quad(id,'chevron',[W(F,cm-cd,0,Y_LINE),W(F,cm,sg*.6,Y_LINE),W(F,cm+.12,sg*.6,Y_LINE),W(F,cm-cd+.12,0,Y_LINE)],['brand','brand','brand','brand'],[G2,G2,G2,G2],up,GLOW_NIGHT,GLOW_FLAG);}
 yield;if(S2_NIGHT_WINDOWS&&!FACE.m)nightWindows(quad);
 yield;if(S2_WEST_SCREEN)westScreen(quad);
 yield;ringSkin(quad);
 return out;
}

type QuadFn=(gate:string,kind:EntranceKind,p:[number,number,number][],role:Role[],f:number[],want:[number,number,number],glow?:number,flag?:number,g?:number[])=>void;
/** night-N2: the spill fan in front of a way in (frame F: d out from the wall line): a row at the door (d .15: the walk starts 0.1 m out)
 *  half width h0, weights [edge, w, edge], a row at 45 % of the length half width h1 (0 at its edges), the apex at `len` (0): 3 quads,
 *  6 triangles (ROUND4-Q1: was 4 quads with 2 zero-area triangles), on the walk in the walk's colour (LAND_C.walk: role 'landWalk'), 6 mm over it. */
function spill(quad:QuadFn,id:string,F:Frame,S:{w:number;len:number;h0:number;h1:number},h0=S.h0){
 const y=S===SPILL.main?SPILL.yMain:SPILL.y,d0=.15,soft=shoreOn()/* ?shore=1: no weight along the door jambs and half of it in the middle: the lamp map lays the light round the door (nightLight.ts), without the fan's cut edges */,dm=S.len*.45,e=soft?0:r2(S.w*.35),wm=r2(S.w*(soft?.3:.5)),up:[number,number,number]=[0,1,0],R:Role[]=['landWalk','landWalk','landWalk','landWalk'],f=[1,1,1,1];
 const L0=W(F,d0,-h0,y),C0=W(F,d0,0,y),R0=W(F,d0,h0,y),L1=W(F,dm,-S.h1,y),C1=W(F,dm,0,y),R1=W(F,dm,S.h1,y),X=W(F,S.len,0,y);
 quad(id,'spill',[L0,C0,C1,L1],R,f,up,0,S2N_WARM,[e,S.w,wm,0]);quad(id,'spill',[C0,R0,R1,C1],R,f,up,0,S2N_WARM,[S.w,e,0,wm]);
 /* ROUND4-Q1: the apex as ONE quad C1 R1 X L1 (its triangles C1 R1 X + C1 X L1: the two apex quads drew a zero-area triangle each) */
 quad(id,'spill',[C1,R1,X,L1],R,f,up,0,S2N_WARM,[wm,0,0,0]);}

/** night-N2 (NIGHT-SPEC section 3 "Window pattern"; owner Dec 12: "flat cream rectangles scattered at random"): the lit panes of the
 *  facade's two upper glazing bands (dress.ts 3: 11.6-13.8 m, not on the entrance face; 18.4-21.4 m) in CLUSTERS, counted bay by bay
 *  outward from each side's centre (the Main Entrance / West Gate / the stand's middle) on BOTH halves: top row lit-lit-dark-lit-dark-dark,
 *  lower row dark-lit-lit-dark-dark-dark; the 2 bays at each end of a stand dark (S2N.windowPattern.cornerDark); on the entrance face the
 *  3 bays each side of the sign all lit. The rounded corners (round the building: owner "the south / west / north sides had none") take the
 *  same counting outward from their gate on the top row only (the lit pair over the gate + one each side). Lit = S2N.window.lit warm;
 *  the panes between = S2N.window.dim warm via the glass's own mark (dress.ts / corners.ts). Neighbouring lit panes are ONE quad (the pier
 *  between them stands 0.35 m proud over it and hides the join): fewer triangles than one per pane. */
export function windowPlan(){const P=s2Params(),R=DRESS_RHYTHM,WP=S2N.windowPattern,rows=S2N.window.rows,out:{side:string;row:number;a0:number;a1:number;bays:number}[]=[];
 for(const s of P.sides){const piers=s2PierLine(s.span)/* sign-centre */;const n=piers.length-1;
  const mids=Array.from({length:n},(_,i)=>(piers[i]+piers[i+1])/2),pos=mids.map((m,i)=>[m,i] as const).filter(([m])=>m>=0).map(([,i])=>i),neg=mids.map((m,i)=>[m,i] as const).filter(([m])=>m<0).map(([,i])=>i).reverse();
  const idx=new Array<number>(n);pos.forEach((i,k)=>idx[i]=k);neg.forEach((i,k)=>idx[i]=k);
  for(let r=0;r<rows.length;r++){if(s.id==='east'&&r===0)continue;const pat=r?WP.top:WP.low;let run:number[]=[];
   const lit=(i:number)=>i>=WP.cornerDark&&i<n-WP.cornerDark&&(s.id==='east'&&r===1&&idx[i]<WP.eastSignLit?true:pat[idx[i]%pat.length]===1);
   const flush=()=>{if(run.length)out.push({side:s.id,row:r,a0:piers[run[0]]+R.pierW/2+.35,a1:piers[run[run.length-1]+1]-R.pierW/2-.35,bays:run.length});run=[];};
   for(let i=0;i<n;i++){if(lit(i))run.push(i);else flush();}flush();}}
 return out;}
/** the corners' lit panes (top row): t ranges on the facade ring (bays of 0.1 in t between the piers; joined within one facet) */
export const CORNER_WINDOWS:readonly (readonly [number,number,number])[]=[[.4,.6,2],[.3,.4,1],[.6,.7,1]];
function nightWindows(quad:QuadFn){
 const P=s2Params(),rim=P.outer.top,[lo,hi]=[S2N.window.rows[0],S2N.window.rows[1]],lit=S2N.window.lit,G=[S2N.window.litLow,S2N.window.litLow,lit,lit];
 for(const w of windowPlan()){const s=sideById(w.side as never),[h0,h1]=w.row?hi:lo,n:[number,number,number]=s.axis==='x'?[s.out,0,0]:[0,0,s.out];
  const at=(a:number,h:number):[number,number,number]=>{const v=s2World(s,s.wall+.07,a,h);return [v.x,v.y,v.z];},f0=s2Light(0,h0,rim,'mesh'),f1=s2Light(0,h1,rim,'mesh');
  quad('windows','window',[at(w.a0,h0),at(w.a1,h0),at(w.a1,h1),at(w.a0,h1)],['glass','glass','glass','glass'],[f0,f0,f1,f1],n,lit,GLOW_WARM_FLAG,G);}
 /* the corners: on the outer wall's facet ring 7 cm out (the glazing band is 5 cm), inset 0.85 m from the piers (pier half + 0.35) */
 for(const q of s2Corners()){const u=cornerWallU(q)+.07,[dE,dN]=cornerDU(q,u),[h0,h1]=hi,f0=s2Light(0,h0,rim,'mesh'),f1=s2Light(0,h1,rim,'mesh'),C=P.centre;
  for(const [t0,t1] of CORNER_WINDOWS){const A=cornerXZ(q,t0,dE,dN),B=cornerXZ(q,t1,dE,dN),l=Math.hypot(B.x-A.x,B.z-A.z),k=.85/l;
   const a=cornerXZ(q,t0+(t1-t0)*k,dE,dN),b=cornerXZ(q,t1-(t1-t0)*k,dE,dN),Y=P.baseY;let nx=b.z-a.z,nz=-(b.x-a.x);const m=Math.hypot(nx,nz)||1;nx/=m;nz/=m;
   if(nx*((a.x+b.x)/2-C.x)+nz*((a.z+b.z)/2-C.z)<0){nx=-nx;nz=-nz;}
   quad('windows','window',[[a.x,Y+h0,a.z],[b.x,Y+h0,b.z],[b.x,Y+h1,b.z],[a.x,Y+h1,a.z]],['glass','glass','glass','glass'],[f0,f0,f1,f1],[nx,0,nz],lit,GLOW_WARM_FLAG,G);}}}
/** round3-R2 (ROUND3-SPEC R2.3, owner decision D5; R-11 / R-08: from the pitch the West passage ended on a bright sky rectangle by day and
 *  a black hole at night): a GLAZED SCREEN across the West Gate, on the facade line 1 m inside. A centre panel a -2..2 from the floor to
 *  2.8 m (ink, a brand-deep band at 1 m), two doorways a -4.6..-2 and 2..4.6 clear to 2.8 m (2.6 m lanes >= the 2.3 m rule) between
 *  lit green jambs, a green door head at 2.8 m, and over it a transom of GLASS across the full width to the ceiling with 3 mullions.
 *  The glass is the facade's glass role with the lit window mark (warm, graded litLow at its foot -> lit at its head, like the facade's
 *  panes): dark teal by day, a warm lit glass wall at night. Every face is drawn for both sides. 36 triangles. The centre panel's walk
 *  rail lives in layout.ts (R1's file: see ROUND3-R2.md). The owner's "no" = this one line false. */
export const S2_WEST_SCREEN=true;
export const WEST_SCREEN={d:-1,panel:2,door:4.6,clear:2.8,band:[1,1.25] as readonly [number,number],head:.15,mullion:.12,proud:.02} as const;
/** week-W3 (WEEK-AUDIT-DEC14 fix 4, A-02: "by day the gate reads SHUT: dark teal panels fill the top 60 % and the doorway shows a solid
 *  green block"): the screen's glass is the LIGHT glass role by day (a glazed screen you see into, as the Main Entrance's open hall reads),
 *  the centre panel glazed too (its brand-deep push bar kept), so the two lanes between the lit jambs read as the dark ways in; at night
 *  the glass keeps its warm lit mark (the flag's own warm colour: unchanged). `glass` = the role, `f` = its day factor x the baked light;
 *  CHEV = two chevrons on the apron outside (one per lane, pointing in), the gates' own mat chevrons' language, 15 mm over the spill. */
export const WEST_OPEN={glass:'glassLight' as Role,f:1,panelF:.82,chev:{d:2.2,w:1.9,len:.85,t:.32}} as const;
function westScreen(quad:QuadFn){const M=entranceMouths().find(m=>m.id==='gate-w');if(!M)return;const F=M.F,S=WEST_SCREEN,G=GLOW_GAIN,
 top=Math.min(M.ceil,M.lintel)-.03/* ROUND4-Q1 item 4: the transom stops under the lintel (it ran on up the lintel's inner face, coplanar, 4.3 + 1.5 m2) */,edge=M.inner-.02,outN=N(F,1,0,0),inN=N(F,-1,0,0),lit=S2N.window.lit,lo=S2N.window.litLow;
 /* one flat piece, both faces: each face `proud` m toward its own side (so the band / jambs / mullions sit on the panel and the glass) */
 const both=(a0:number,a1:number,y0:number,y1:number,role:Role,f0:number,f1:number,proud:number,glow=0,flag=0,g?:number[])=>{
  for(const [sg,n] of [[1,outN],[-1,inN]] as const){const d=S.d+sg*proud;
   quad('screen-w','screen',[W(F,d,a0,y0),W(F,d,a1,y0),W(F,d,a1,y1),W(F,d,a0,y1)],[role,role,role,role],[f0,f0,f1,f1],n,glow,flag,g);}};
 const fp=s2Light(0,1.4,s2Params().outer.top,'mesh');
 const O=WEST_OPEN;both(-S.panel,S.panel,0,S.clear,O.glass,fp*O.panelF,fp*O.panelF,0);// the centre panel (week-W3: glazed, was ink)
 both(-S.panel,S.panel,S.band[0],S.band[1],'brandDeep',fp,fp,S.proud);// its band
 both(-edge,edge,S.clear+S.head,top,O.glass,s2Light(0,S.clear,s2Params().outer.top,'mesh')*O.f,s2Light(0,top,s2Params().outer.top,'mesh')*O.f,0,lit,GLOW_WARM_FLAG,[lo,lo,lit,lit]);// the transom glass (week-W3: the light glass by day)
 both(-edge,edge,S.clear,S.clear+S.head,'brand',G,G,S.proud,GLOW_NIGHT,GLOW_FLAG);// the lit door head
 for(const sg of [-1,1])both(sg>0?S.door:-edge,sg>0?edge:-S.door,0,S.clear,'brand',G,G,S.proud,GLOW_NIGHT,GLOW_FLAG);// the lit outer jambs
 for(const a of [-S.panel,0,S.panel])both(a-S.mullion/2,a+S.mullion/2,S.clear+S.head,top,'ink',fp,fp,S.proud);// 3 mullions
 /* week-W3: the apron chevrons (outside the wall line, on the West Gate's walk apron), one per lane centre, apex toward the door */
 const C=O.chev,y=SPILL.y+.016,up:[number,number,number]=[0,1,0];
 for(const lane of [-(S.panel+S.door)/2,(S.panel+S.door)/2])for(const sg of [-1,1]){const ap=C.d,ex=C.d+C.len;
  quad('apron-w','chevron',[W(F,ap,lane,y),W(F,ex,lane+sg*C.w/2,y),W(F,ex+C.t,lane+sg*C.w/2,y),W(F,ap+C.t,lane,y)],['brand','brand','brand','brand'],[G,G,G,G],up,GLOW_NIGHT,GLOW_FLAG);}
}
/** the lit windows' night weight (= S2N.window.lit; fract(w*100) = 0: never in the comic dusk band) */
export const WINDOW_NIGHT=S2N.window.lit;

/** Counts for the tests / hand-back. */
export function entranceStats(){const q=entranceQuads(),by:Record<string,number>={};for(const x of q)by[x.gate]=(by[x.gate]??0)+2;return {quads:q.length,tris:q.length*2,byGate:by};}

/** The colour (sRGB hex of the role) x factor, as linear rgb, for a quad corner: `toLinear` is three's sRGB -> linear (passed in: pure). */
export function cornerRgb(role:Role,f:number,toLinear:(hex:string)=>[number,number,number]):[number,number,number]{const c=toLinear(role==='landWalk'?LAND_C.walk:s2RoleHex(role));return [c[0]*f,c[1]*f,c[2]*f];}

/** Build the ONE mesh (three.js passed in by mount.ts, which already holds it): non-indexed, flat normals, colour, uv = the glow mark. */
export function buildEntrances(T:typeof import('three'),paint:import('three').Material):import('three').Mesh|null{return s2Drain(buildEntrances__steps(T,paint));}
/** w2b: the same mesh as a generator (the quads sliced; the fill one step): identical output. */
export function* buildEntrances__steps(T:typeof import('three'),paint:import('three').Material):Generator<void,import('three').Mesh|null,unknown>{
 const q=yield* entranceQuads__steps();yield;if(!q.length)return null;const n=q.length*6,pos=new Float32Array(n*3),nor=new Float32Array(n*3),col=new Float32Array(n*3),uv=new Float32Array(n*2);
 const lin=new Map<string,[number,number,number]>(),toLin=(hex:string)=>{let c=lin.get(hex);if(!c){const k=new T.Color(hex);c=[k.r,k.g,k.b];lin.set(hex,c);}return c;};
 let v=0,k=0;for(const x of q){if(!(++k&127))yield;/* w2b */for(const i of [0,1,2,0,2,3]){const p=x.p[i],c=cornerRgb(x.role[i],x.f[i],toLin);
  const w=x.g?x.g[i]:x.glow,lit=x.g?Math.max(...x.g)>0:x.glow>0;
  pos.set(p,v*3);nor.set(x.n,v*3);col.set(c,v*3);uv[v*2]=lit?w:0;uv[v*2+1]=lit?x.flag:0;v++;}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));
 g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeBoundingSphere();g.computeBoundingBox();
 const mesh=new T.Mesh(g,paint);mesh.name='stadium2-entrances';mesh.castShadow=false;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.updateMatrix();
 mesh.userData.skipRoofObstacle=true;mesh.userData.ownDraw=true;mesh.userData.s2Group='entrances';mesh.raycast=()=>{};
 return mesh;}

/** THE WALK-IN RULE inside (owner Dec 12: the ring's corner "very blank and blends in with the floor"; the tunnels' "walls blend in with
 *  the floor"): one floor role (S2C_WALK.floor: cooler + darker than the warm wall) over the whole ground ring and the four ring -> pitch
 *  tunnels, an ink skirting (0..1 m) on both tunnel walls (the ring walls carry concourse.ts's ink dado already), and the ring-side
 *  portal of each tunnel framed in the enterable green (jamb faces + head). Everything from the layout's descriptors at run time
 *  (concoursePlan's ring segments; the corners' axis, vomHalf, lowerBack) so it follows stadium-open's geometry after the merge. */
/** ROUND4-Q1: the ring floor's outer edge (RING_W from the inner wall) in a hall's frame d (the inner-wall segment the hall looks along) */
export const RING_W=10.05;
function ringOuterD(F:Frame):number{const {segs}=concoursePlan();let best=-1e9;
 for(const sg of segs){if(sg.wall!=='in')continue;const k=F.ox*sg.nx+F.oz*sg.nz;if(k<.9)continue;/* the hall runs along this segment's normal */
  const u=(F.x-sg.x0)*sg.tx+(F.z-sg.z0)*sg.tz;if(u<0||u>sg.len)continue;const d=(RING_W-((F.x-sg.x0)*sg.nx+(F.z-sg.z0)*sg.nz))/k;if(d>best)best=d;}return best;}
/** ROUND4-Q1 items 8 + 10: the ring's inner-wall segments as a closed chain with MITRED joints: the offset point `o` m into the corridor
 *  at a segment's end lies on the bisector shared with its neighbour (n + n') / (1 + n.n'): neighbours meet on one edge, no overlap, no gap */
export function ringMitre(){const {segs}=concoursePlan(),ins=segs.filter(s=>s.wall==='in').sort((a,b)=>a.i-b.i),n=ins.length;
 const mit=(a:typeof ins[number],b:typeof ins[number])=>{const k=1+a.nx*b.nx+a.nz*b.nz;return [(a.nx+b.nx)/k,(a.nz+b.nz)/k] as const;};
 return ins.map((sg,i)=>{const pv=ins[(i+n-1)%n],nx=ins[(i+1)%n],m0=mit(pv,sg),m1=mit(sg,nx);
  /** the point `a` along, `o` into the corridor (ends mitred; between them the segment's own normal) */
  const at=(a:number,o:number):[number,number]=>a<=1e-6?[sg.x0+m0[0]*o,sg.z0+m0[1]*o]:a>=sg.len-1e-6?[sg.x0+sg.tx*sg.len+m1[0]*o,sg.z0+sg.tz*sg.len+m1[1]*o]:[sg.x0+sg.tx*a+sg.nx*o,sg.z0+sg.tz*a+sg.nz*o];
  return {sg,at};});}
function ringSkin(quad:QuadFn){
 const P=s2Params(),Y=P.baseY,up:[number,number,number]=[0,1,0],G=GLOW_GAIN,fl:Role[]=['floor','floor','floor','floor'],ff=[1,1,1,1];
 // the ring floor: one quad per inner-wall segment across the 10 m corridor; ROUND4-Q1 item 10: the facets' ends MITRED with their
 // neighbours (ringMitre: they reached 0.12 / 1.8 m past the joint over the next slab, two shades in one plane, 12 places)
 for(const {sg,at:mt} of ringMitre()){
  const at=(a:number,o:number):[number,number,number]=>{const p=mt(a,o);return [p[0],Y+RING_FLOOR_Y,p[1]];};
  /* polish2-P1 (audit C1 "one flat grey"): the straight runs are two-tone SLABS, 6 m long in two lanes (split RING_LANE m from the inner
     wall), running bond (the outer lane's ends 3 m off the inner lane's), slab factor 1.0 / 0.93 in the floor role; concourse.ts draws the
     joints on their edges + the border courses; a corner keeps one quad per facet */
  if(!sg.side){quad('ring','floor',[at(0,0),at(sg.len,0),at(sg.len,RING_W),at(0,RING_W)],fl,ff,up,IN_F,S2N_OWN);continue;}
  for(const [o0,o1,sh] of [[0,RING_LANE,0],[RING_LANE,RING_W,3]] as const){let k=0;for(let a=-sh;a<sg.len-1e-6;a+=6,k++){const a0=Math.max(0,a),a1=Math.min(sg.len,a+6);if(a1-a0<.05)continue;
   const f=(k+(sh?1:0))%2?.93:1;quad('ring','floor',[at(a0,o0),at(a1,o0),at(a1,o1),at(a0,o1)],fl,[f,f,f,f],up,IN_F,S2N_OWN);}}}
 /* merge-b: the tunnels ring -> pitch from stadium-corners' BOX (layout.ts cornerTunnel: the same W(o,s) frame corners.ts draws in). The
    floor + walls themselves are now painted in the floor / wall roles by corners.ts (no overlay quad: no 5 mm z-fight); here the ink
    skirting + cream line run the FULL length of both walls (the trench's wing walls from the stands' front + the tunnel to the ring) and
    the ring-side portal's green jambs + head. */
 const vc=P.corner.vomCeil;
 for(const q of s2Corners()){const T=cornerTunnel(q),{A,half}=T,id='tunnel-'+q.id,fr=T.front,bk=T.back;
  const V=(o:number,s:number,y:number):[number,number,number]=>{const p=T.W(o,s);return [p.x,Y+y,p.z];};
  for(const e of [-1,1] as const){const o=e*(half-SKIRT)/* ROUND4-Q1 items 1 + 3: 15 mm over the trench's wing band (3 cm) */,sF=(e<0?fr[0]:fr[fr.length-1]).s,sB=(e<0?bk[0]:bk[bk.length-1]).s,inw:[number,number,number]=[-e*A.tx,0,-e*A.tz];
   quad(id,'skirting',[V(o,sF,0),V(o,sB,0),V(o,sB,1),V(o,sF,1)],['ink','ink','ink','ink'],[.9,.9,.9,.9],inw,IN_W,S2N_OWN);
   quad(id,'skirting',[V(o,sF,1),V(o,sB,1),V(o,sB,1.1),V(o,sF,1.1)],['cream','cream','cream','cream'],[1,1,1,1],inw,IN_W,S2N_OWN);
   /* polish2-P1 (audit C5 "the flattest room on the ground floor"): the covered tunnel's walls (mouth sM .. the ring sB): panel joints every
      PANEL m and the quarter's cap band under the ceiling */
   {const sM=T.sM(e*half),oc=e*(half-.04),cr=CAP_ROLE['gate-'+'abcd'['ne,se,sw,nw'.split(',').indexOf(q.id)]]??'ink';
    /* ROUND4-Q1 item 2: the band starts where the ring-side green jamb ends (sB + .6: they overlapped in one plane over the band's height) */
    quad(id,'band',[V(oc,sB+.6,vc-.03-CAP),V(oc,sM,vc-.03-CAP),V(oc,sM,vc-.04),V(oc,sB+.6,vc-.04)],[cr,cr,cr,cr],[1,1,1,1],inw,IN_W,S2N_OWN);
    for(let s=sB+2;s<sM-.5;s+=PANEL)quad(id,'panel',[V(oc,s-JOINT_W,1.1),V(oc,s+JOINT_W,1.1),V(oc,s+JOINT_W,vc-.03-CAP),V(oc,s-JOINT_W,vc-.03-CAP)],['wall','wall','wall','wall'],[JOINT_F,JOINT_F,JOINT_F,JOINT_F],inw,IN_W,S2N_OWN);}
   const oj=e*(half-FRAME_OFF)/* ROUND4-Q1 item 1: 15 mm over the skirting */;quad(id,'frame',[V(oj,sB+.6,0),V(oj,sB,0),V(oj,sB,vc-.03),V(oj,sB+.6,vc-.03)],['brand','brand','brand','brand'],[G,G,G,G],inw,GLOW_NIGHT,GLOW_FLAG);}
  /* polish2-P1: the floor's cross joints every 3 m (ring -> the stands' front) and one light strip down the ceiling (4 m lit / 2 m dark,
     the halls' warm night mark) */
  {const s0=Math.max(...bk.map(b=>b.s)),s1=Math.min(...fr.map(f=>f.s)),sMc=T.sM(0);
   for(let s=s0+3;s<s1-.5;s+=3)quad(id,'joint',[V(-half+.05,s-.03,RING_FLOOR_Y+.008),V(half-.05,s-.03,RING_FLOOR_Y+.008),V(half-.05,s+.03,RING_FLOOR_Y+.008),V(-half+.05,s+.03,RING_FLOOR_Y+.008)],['joint','joint','joint','joint'],[1,1,1,1],up,IN_F,S2N_OWN);
   for(let s=s0+.6;s<sMc-.8;s+=6){const e2=Math.min(s+4,sMc-.6);if(e2-s<1)continue;quad(id,'soffit',[V(-.28,s,vc-.025),V(.28,s,vc-.025),V(.28,e2,vc-.025),V(-.28,e2,vc-.025)],['cream','cream','cream','cream'],[1.2,1.2,1.2,1.2],[0,-1,0],SOFFIT_NIGHT,GLOW_WARM_FLAG);}}
  const sl=bk[0].s,sr=bk[bk.length-1].s;
  quad(id,'frame',[V(-half,sl+.6,vc-.04),V(-half,sl,vc-.04),V(half,sr,vc-.04),V(half,sr+.6,vc-.04)],['brand','brand','brand','brand'],[G,G,G,G],[0,-1,0],GLOW_NIGHT,GLOW_FLAG);
  /* night-N2: THE TUNNEL MOUTH'S SPILL into the trench (toward the pitch): a warm gradient from the mouth's chord (SPILL.mouth.w) to 0
     SPILL.mouth.len m on (never past the stands' front), 1.5 cm over the trench floor in its own floor role (= the floor by day) */
  {const sF=Math.min(...fr.map(f=>f.s)),hw=half-.05,L=Math.min(SPILL.mouth.len,sF-Math.max(T.sM(-hw),T.sM(hw))-.1),w=SPILL.mouth.w;
   /* ROUND4-Q1 (T1): 5 mm UNDER the floor's cross joints (RING_FLOOR_Y + .008; it lay 2 mm over them and hid them in the floor's colour), 8 mm over the trench floor */
   const ys=RING_FLOOR_Y+.003;if(L>1)quad(id,'spill',[V(-hw,T.sM(-hw)+.02,ys),V(hw,T.sM(hw)+.02,ys),V(hw,T.sM(hw)+L,ys),V(-hw,T.sM(-hw)+L,ys)],fl,ff,up,0,S2N_WARM,[w,w,0,0]);}}
 /* merge-b: the two straight passages (Main Entrance, West Gate) through the lower deck, pitch mouth -> the ground ring's line: the floor
    role over the passage + the ink skirting + cream line on both wing walls (s2PassageMouths) */
 for(const m of s2PassageMouths()){const a=m.centreLine.pitch,b=m.mouthRing,L=Math.hypot(b.x-a.x,b.z-a.z),ux=(b.x-a.x)/L,uz=(b.z-a.z)/L,cx=-uz,cz=ux,hw=m.width/2,id='passage-'+m.id;
  const V=(u:number,c:number,y:number):[number,number,number]=>[a.x+ux*u+cx*c,Y+y,a.z+uz*u+cz*c];
  /* night-N2: the passage floor lit like the ring it leads from, a touch more toward the pitch mouth (the light spilling out) */
  quad(id,'floor',[V(0,-hw+.02,RING_FLOOR_Y),V(0,hw-.02,RING_FLOOR_Y),V(L,hw-.02,RING_FLOOR_Y),V(L,-hw+.02,RING_FLOOR_Y)],fl,ff,up,0,S2N_OWN,[SPILL.passage.pitch,SPILL.passage.pitch,SPILL.passage.ring,SPILL.passage.ring]);
  for(const sg of [-1,1]){const c=sg*(hw-SKIRT)/* ROUND4-Q1: 15 mm over the wing walls' band (3 cm) */,inw:[number,number,number]=[-cx*sg,0,-cz*sg];
   quad(id,'skirting',[V(0,c,0),V(L,c,0),V(L,c,1),V(0,c,1)],['ink','ink','ink','ink'],[.9,.9,.9,.9],inw,IN_W,S2N_OWN);
   quad(id,'skirting',[V(0,c,1),V(L,c,1),V(L,c,1.1),V(0,c,1.1)],['cream','cream','cream','cream'],[1,1,1,1],inw,IN_W,S2N_OWN);}}
}

/** parts.ts's corner-gate posts + floating header (mount.ts drops them; entrances.ts builds the frame to the opening's top). */
export function isOldGateFrame(p:{kind:string;id?:string;y0?:number;y1?:number;w?:number}):boolean{if(p.kind!=='obox')return false;
 if(p.id&&/^gate-[a-d]-post$/.test(p.id))return true;const P=s2Params(),G=P.gate;
 return !p.id&&Math.abs((p.y0??0)-(P.baseY+G.headerY))<1e-6&&Math.abs((p.y1??0)-(P.baseY+G.headerY+.8))<1e-6&&s2Gates().some(g=>!g.passage&&Math.abs((p.w??0)-(g.width+2*G.post))<1e-6);}
