/**
 * release-ballhunt (Dec 14 2026; RELEASE-READINESS-DEC14 M1): the island ball hunt's 13 stadium balls in the NEW MLS GO Stadium world
 * (lag_stadium2). The old bowl they hung on (stadiumBalls.ts: gate pillars, back walls, roofs, seats, screen posts) is not built with
 * the switch on, so each ball id moves to a new spot here: same id, same order, same concept / teaching / lesson, so a save's found
 * balls stay found and the hunt stays at every ball (COIN_QUEST.length). Only place, name, clue, directions and the near-hint change,
 * and every one is a LOOSE ball (picked up by walking to it: no parcel, no collider, no target), on the floor a child walks on.
 *
 * Lazy chunk only (re-exported by ../stadium2Land.ts, handed over on `__fiStadium2Land`; stadiumBalls.ts maps through `s2Balls` at
 * module load): +0 first-load bytes for the data. Switch off: never loaded, the 13 stay exactly where they are.
 * Spots: world metres (the bowl's centre -287.5, -53.5; the terrace y 4.2; mid concourse +7.5, upper walkway +14.7, rooftop +26.1).
 * tests/stadium2-hunt.cjs checks each against the joined switch-on world: on the walk surface, not inside a collider, reached on
 * foot from the arrival square, >= 15 m from every other ball.
 */
import {stadiumUp} from '../shoreAll/gate';import {STADIUM_NAME} from '../../stadium/dripfc';/* Dec 14 2026: the stadium's name (the switch) */
export type S2HuntSpot={x:number;y:number;z:number;name:string;clue:string;detail:string;near:string};
const near='A ball is resting here. Walk over to pick it up!';
const N=`${STADIUM_NAME} · `;
export const S2_HUNT_BALLS:Readonly<Record<string,S2HuntSpot>>={
 'stadium-gate':{x:-214.1,y:4.2,z:-146.1,name:N+'Gate A',near,
  clue:'Stewards in bright jackets meet the fans at the stadium’s corner gates. Look just outside Gate A, the north-east corner.',
  detail:`Walk round the outside of ${STADIUM_NAME} to its north-east corner. The ball rests on the ground just outside Gate A.`},
 'stadium-plaza-flags':{x:-328.3,y:4.2,z:7.9,name:N+'Gate C tunnel',near,
  clue:'Teams walk out to the pitch through a tunnel. The corner tunnel from Gate C, at the south-west corner, is hiding a ball.',
  detail:'Go in through Gate C at the stadium’s south-west corner and walk down its tunnel towards the pitch. The ball rests half-way along.'},
 'stadium-plaza-street':{x:-175,y:4.2,z:-30,name:N+'Main Entrance forecourt',near,
  clue:'Late fans hurry across the forecourt to the Main Entrance, worried the match is nearly over. A ball waits on their way in.',
  detail:'Stand on the wide forecourt east of the Main Entrance. The ball rests on the paving, south of the entrance’s middle.'},
 'stadium-lawn':{x:-325.5,y:4.2,z:-83.5,name:N+'west touchline',near,
  clue:'Inside the stadium, stand behind the boards by the west touchline and look at the light and dark stripes in the grass.',
  detail:'Walk into the stadium and go to the west side of the pitch, behind the advertising boards. The ball rests there, north of the halfway line.'},
 'stadium-pond':{x:-337,y:18.9,z:-53.5,name:N+'west upper walkway',near,
  clue:'High in the west stand, level with the halfway line, you can see the whole centre circle. A ball waits on the walkway.',
  detail:'Climb the west stand’s stairs to the upper walkway, the one between the two tiers of seats. The ball rests on it, level with the halfway line.'},
 'stadium-orchard':{x:-249.5,y:4.2,z:-9.5,name:N+'south-east corner flag',near,
  clue:'Near the south-east corner flag and its little corner arc, a ball is hiding behind the boards.',
  detail:'Walk into the stadium and go to the east side of the pitch, behind the boards, right down at the south end by the corner flag.'},
 'stadium-west-roof':{x:-360.8,y:30.3,z:-73.5,name:N+'west rooftop garden',near,
  clue:'Right at the top of the stadium, on the rooftop garden over the west stand, you can watch both goal lines at once.',
  detail:'Climb all the way up the west stand to the rooftop garden at the very top. The ball rests up there, a little north of the middle.'},
 'stadium-east-roof':{x:-214.3,y:30.3,z:-33.5,name:N+'east rooftop garden',near,
  clue:'On the rooftop over the east stand, tall masts stand in a row. A ball rests between them, high above the pitch.',
  detail:'Climb all the way up the east stand to the rooftop garden at the very top. The ball rests between the masts, south of the Main Entrance.'},
 'stadium-west-stand':{x:-287.5,y:11.7,z:-131.5,name:N+'north stand concourse',near,
  clue:'Half-way up the north stand, the concourse runs behind thousands of numbered seats. A ball waits there, right behind the goal.',
  detail:'Climb the north stand’s stairs to the middle concourse, behind the lower seats. The ball rests in the middle, behind the goal.'},
 'stadium-east-stand':{x:-249.5,y:4.2,z:-63.5,name:N+'east touchline, halfway',near,
  clue:'By the halfway line on the east side of the pitch, where the coaches call to their players, a ball rests behind the boards.',
  detail:'Walk into the stadium through the Main Entrance and turn to the pitch. Behind the boards near the halfway line, the ball rests on the ground.'},
 'stadium-north-stand':{x:-380,y:4.2,z:-42,name:N+'West Gate walk',near,
  clue:'Fans in every team’s colours walk up from the West station to the West Gate. One of them left a ball on the way.',
  detail:'Take the train to the West station and walk up towards the stadium’s West Gate. The ball rests on the walk, just before the gate.'},
 'stadium-screen':{x:-287.5,y:18.9,z:13.5,name:N+'south upper walkway',near,
  clue:'Big screens at the stadium show replays of the big moments. Climb to the south stand’s upper walkway to find a ball.',
  detail:'Climb the south stand’s stairs to the upper walkway, between the two tiers of seats. The ball rests in its middle, behind the goal.'},
 'stadium-screen-west':{x:-152.3,y:4.2,z:-89.8,name:N+'World Globe',near,
  clue:'On the forecourt east of the stadium, the World Globe floats over its pool. Its kiosks count players and minutes, like a scoreboard.',
  detail:'Walk to the World Globe on the forecourt. The ball rests on the ground beside the pool, between two of the kiosks.'},
};
/** Every stadium ball moved to its new spot (no wall target: a loose ball). Anything not in the table is returned unchanged. */
export function s2Balls<T extends {id:string;wall?:unknown}>(spots:T[]):T[]{
 const up=stadiumUp();return spots.map(s=>{const n=S2_HUNT_BALLS[s.id];if(!n)return s;const o={...s,...n,y:n.y+up,...(up&&n.x===-380?{x:-373.4}:{})/* the West Gate walk: beside the new steps, not on them */,kind:'hidden',loose:true,stadium:true} as T;delete o.wall;return o;});}
