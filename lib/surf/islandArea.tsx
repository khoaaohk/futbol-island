/**
 * SURF-ISLE (Dec 23 2026): the numbers of the surf sea and its map pin, on unless `?surf_sea=0`. The page's loader
 * (components/root/gameLoader.ts) fetches this file ONLY with the switch and hands it over on `globalThis.__fiSurf` BEFORE the island's
 * modules are evaluated (the way lag_stadium2 hands over its coast), because FLIGHT_BOUNDS and the maps read it as they load. Switch
 * off: never requested, `__fiSurf` stays undefined and every reader keeps today's numbers.
 * No island imports here: anything shared with the game's chunk would move bytes about for everybody.
 */
import type {ReactNode,SVGProps} from 'react';
/** The world's north edge with the surf sea. It was -318; the relay takes up to -600 (multiplayer/protocol/limits.ts), so nothing changes there. */
export const SURF_MIN_Z=-560;
/** How much further north that is than Coral Cay's edge, the old one (tests/surf-isle.cjs pins it to coralCay.ts). */
export const SURF_NORTH=242;
/** The Point: a deck 20 x 14 m, 187 m off North Beach, its floor as high as the deep-sea boats' (so climbing aboard already fits). */
export const POINT={x:80,z:-430,w:20,d:14,y:.76} as const;
/** Where the map trip sets you down. */
export const POINT_ARRIVAL={x:81.5,z:-427.5} as const;
/** Whales keep to the deep blue past the shelf (owner, Dec 24 2026): one row far out in the north, the only deep water inside the world. x of each loop's middle; the
 *  island's own list (seaLifeAreas.ts) gives the rest, in its order; the last is Summit Isle's whale shark. */
export const WHALE_ROW={z:-540,rx:34,rz:6,x:[-60,220,-330,500,-200,640,360,780]} as const;
export const whaleLoop=(i:number,n=96)=>Array.from({length:n},(_,k)=>({x:WHALE_ROW.x[i]+Math.cos(k/n*2*Math.PI)*WHALE_ROW.rx,z:WHALE_ROW.z+Math.sin(k/n*2*Math.PI)*WHALE_ROW.rz}));
/** Counted as `surf_platform` / `surf_sea` (lib/analytics/islandPlaces.ts); saved as "sea" until the database step is in (lib/analytics/seaStep.ts). */
export const inSurfSea=(z:number)=>z<-322;
/** The travel map: the frame it opens on is today's; the extra sea is panned to. */
type PinProps=SVGProps<SVGGElement>;
/** The pin: a small wave, paper like every sign of the map (lib/town/mapSheet.ts PAPER: the same numbers, not imported; tests/two-maps.cjs holds them to it), `r` round; its name lies with the others' (mapLayout.ts). `go` = IslandOverview's own button properties. */
export function pointPin(go:PinProps,small:boolean,r=9.5):ReactNode{const u=r/9.5;
 // on the small map: the deck is a small deck in its pale water, not a sign
 if(small)return <g key="surf-point" data-surf-pin="" {...go} transform={`translate(${POINT.x} ${POINT.z})`}>
  <ellipse rx="30" ry="24" fill="#7fb2bd"/><ellipse rx="19" ry="15" fill="#b5d6cc"/><rect x={-POINT.w/2} y={-POINT.d/2} width={POINT.w} height={POINT.d} rx="1.5" fill="#dba76c" stroke="#fff7db" strokeWidth="1.6"/>
  <path d="M-5-7V7M0-7V7M5-7V7" stroke="#a9744a" strokeWidth=".6"/><path d="M-5.5-7H7.5" stroke="#ee7b52" strokeWidth="2.4"/></g>;
 return <g key="surf-point" data-surf-pin="" {...go} transform={`translate(${POINT.x} ${POINT.z})`}>
  <circle cy={1.9*u} r={r+.6*u} fill="#1b3247" opacity=".3"/><circle r={r} fill="#2f9fc4" stroke="#fdfaf0" strokeWidth={1.8*u}/>
  <path d="M-7 4C-3 4-1 0 0-3c1-4 6-5 8-1-3-1-4 1-3 3 1 3 3 4 4 4-2 3-6 4-9 4-4 0-6-1-7-3Z" transform={`scale(${r/11})`} fill="#fff"/></g>;}
