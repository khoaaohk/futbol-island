/**
 * Other players on the map (Nov 13 2026; the relay's S.Map, lib/multiplayer/mapDots.ts). Pure rules, no React and no network: where
 * each anonymous dot goes (the centre of its MAP_DOTS.cellM cell, in world metres = map units, kept on the map like a friend's dot)
 * and its count badge. The cell I stand in is left out, so a dot never sits on "You" and never points at someone right beside me
 * (they are on screen anyway). Drawn by components/PlayerMapDots.tsx and on the sea's side of the map by lib/under/seaChart.ts;
 * tests/mp-map-dots.cjs, tests/map-everyone.cjs.
 */
import {MAP_DOTS,type MapCell} from '../../multiplayer/protocol';
import {friendMapPoint} from './friendMarks';

type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
export type PlayerDot={key:string;x:number;z:number;n:number};

/** The dots to draw for `cells`; `me` = my island spot (null = unknown: nothing left out). Keeps the relay's order. */
export function playerDots(cells:readonly MapCell[],me:{x:number;z:number}|null,bounds:Bounds):PlayerDot[]{
 const C=MAP_DOTS.cellM,mx=me?Math.floor(me.x/C):NaN,mz=me?Math.floor(me.z/C):NaN,out:PlayerDot[]=[];
 for(const [cx,cz,n] of cells){
  if(cx===mx&&cz===mz)continue;
  const p=friendMapPoint((cx+.5)*C,(cz+.5)*C,bounds);
  out.push({key:cx+','+cz,x:p.x,z:p.z,n});
 }
 return out;
}

/** The count badge: none for one player, the number up to 9, then "9+". */
export const playerBadge=(n:number):string|null=>n<=1?null:n>9?'9+':String(n);

/** One dot round (0,0), 26 map units across, its count at its shoulder: one drawing for both sides of the map (SVG text). Nov 21 2026 (owner: "make the other players
 *  indicator not a white color, more visible on the map"): violet stands apart from the teal sea, the sand, the green land, your pink marker and the friends' gold dots. */
export function playerMark(n:number):string{const b=playerBadge(n),w=b&&b.length>1?15:11;
 return '<circle r="13" fill="#7a4fe0" opacity=".3"/><circle r="6.5" fill="#7a4fe0" stroke="#ffffff" stroke-width="2"/>'+(b?`<g transform="translate(7 -7)"><rect x="${-w/2}" y="-5.5" width="${w}" height="11" rx="5.5" fill="#4b2a9e"/><text y="3.4" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="900" style="font-family:Arial,Helvetica,sans-serif">${b}</text></g>`:'');}
