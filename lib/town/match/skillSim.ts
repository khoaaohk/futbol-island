// SIMULATION copy of the skill-move numbers the match sim reads (Nov 26 2026, frozen from live 9b0ce430).
//
// Rule (owner, Nov 26): movement work is PRESENTATION ONLY. lib/graphics/skillMoves.ts is presentation: its keys, contacts and
// ball paths get re-keyed for looks (the Cruyff turn got a plant step and a second push contact, which moved its last contact
// .36 -> .44 and its exit -.25 -> -.28: every AI-only match changed). The sim must not follow those edits, so everything it
// needs is pinned here: when the ball is released (`contact`, the fraction of `seconds`), where the take-on exits (`end`, the
// ball at the end of the move; `run`, the body's travel) and the height the rainbow leaves the heel (`contactY`).
// The rig still plays the current skillMoves.ts pose; the host starts it so THIS contact lands on the sim's touch.
// Changing a number here changes gameplay and the network `skill` lead: it needs the owner's say-so and a new
// tests/fixtures/live-match-summary.json. A re-key in skillMoves.ts never needs an edit here. tests/presentation-only.cjs pins it.
import {SKILL_MOVES,skillBall,skillFrame,type SkillMove} from '../../graphics/skillMoves';
export type SkillSim={seconds:number;contact:number;endX:number;endZ:number;runX:number;runZ:number;contactY:number};
export const SKILL_SIM:Partial<Record<SkillMove,SkillSim>>={
 rainbowFlick:{seconds:2.4,contact:0.43,endX:0.03,endZ:0.9,runX:0,runZ:0.25,contactY:0.42},
 stepover:{seconds:1.15,contact:0.58,endX:-0.95,endZ:1.45,runX:-0.6,runZ:0.95,contactY:0.19},
 bodyFeint:{seconds:1.05,contact:0.56,endX:-0.8,endZ:1.45,runX:-0.6199999999999999,runZ:0.95,contactY:0.19},
 dragBack:{seconds:1.1,contact:0.46,endX:-0.25,endZ:-1.15,runX:-0.18,runZ:-0.7,contactY:0.19},
 cruyffTurn:{seconds:1.3,contact:0.36,endX:-0.25,endZ:-1.3,runX:-0.18,runZ:-0.75,contactY:0.19},
 croqueta:{seconds:0.95,contact:0.56,endX:-0.48,endZ:1.15,runX:-0.42,runZ:0.7,contactY:0.19},
 shield:{seconds:1.6,contact:0.2,endX:-0.32,endZ:0.26,runX:0,runZ:0,contactY:0.19},
 insideCut:{seconds:1,contact:0.42,endX:-1.15,endZ:0.95,runX:-0.8499999999999999,runZ:0.5,contactY:0.19},
 outsideCut:{seconds:1,contact:0.4,endX:1.15,endZ:1.05,runX:0.8,runZ:0.55,contactY:0.19},
 fakeShot:{seconds:1.35,contact:0.56,endX:-1.2,endZ:0.55,runX:-0.9,runZ:0.28,contactY:0.19},
 nutmeg:{seconds:1.6,contact:0.34,endX:0.03,endZ:2.85,runX:-0.08000000000000002,runZ:2.3,contactY:0.19},
 elastico:{seconds:1,contact:0.5,endX:-0.72,endZ:1.3,runX:-0.55,runZ:0.8,contactY:0.19},
 roulette:{seconds:1.3,contact:0.52,endX:0.56,endZ:1.1,runX:0.5,runZ:0.6,contactY:0.19},
 scissors:{seconds:1.15,contact:0.6,endX:0.95,endZ:1.45,runX:0.6,runZ:0.95,contactY:0.19},
};
/** The sim's numbers for a move. A move added after the freeze has no row: it reads its authored spec once, and should get a row here before it ships in a match. */
export function skillSim(m:SkillMove):SkillSim{
 const pinned=SKILL_SIM[m];if(pinned)return pinned;
 const s=SKILL_MOVES[m],c=s.contacts,contact=c.length?c[c.length-1].p:s.phases[0],e=skillBall(m,1,1,{x:0,y:0,z:0})||{x:0,y:0,z:1},f=skillFrame(m,1,1),b=skillBall(m,contact,1,{x:0,y:0,z:0});
 return SKILL_SIM[m]={seconds:s.seconds,contact,endX:e.x,endZ:e.z,runX:f.x,runZ:f.z,contactY:b?b.y:0};
}
