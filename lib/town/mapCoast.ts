/**
 * The islands' shapes as SVG paths, island metres (x east, z south), built once from the world's own data: the one source for both sides of the map (Dec 27 2026),
 * the island's (components/IslandMapComic.tsx) and the sea's (lib/under/seaChartLines.ts), so a coast lies on the same line of the picture on both.
 */
import {ISLAND_SHORE,INTERIOR_GRASS} from './shoreline';import {cove} from './shoreHills/gate';import './coveHook';
import {CAY_SHORE,CAY_LAWN,CAUSEWAY_PATH,CAUSEWAY_BEACHES,SANDBARS,COURT_BEACH} from './coralCay';
import {EAST_PIER,JETTY_PATH} from './eastPier';
import {SUMMIT_SHORE,SUMMIT_LAWN,SANDBAR_PATH,sandbarHalfWidth} from './summitIsle';

const f=(v:number)=>Math.round(v*100)/100;
export const poly=(pts:readonly {x:number;z:number}[])=>'M'+pts.map(p=>`${f(p.x)} ${f(p.z)}`).join('L')+'Z';
export const line=(pts:readonly {x:number;z:number}[])=>pts.map(p=>`${f(p.x)},${f(p.z)}`).join(' ');
const SUMMIT_BAR=(()=>{const side=(sign:number)=>SANDBAR_PATH.map((p,i)=>{const q=SANDBAR_PATH[Math.min(SANDBAR_PATH.length-1,i+1)],o=SANDBAR_PATH[Math.max(0,i-1)],tx=q.x-o.x,tz=q.z-o.z,l=Math.hypot(tx,tz)||1,w=sandbarHalfWidth(p.s)*sign;return {x:p.x+tz/l*w,z:p.z-tx/l*w};});return [...side(1),...side(-1).reverse()];})();
/** Every coast as ONE path: the sea's shallows bands, the foam line and the land's ink outline are strokes of it. */
export const COASTS=[poly(cove()?.wholeCoast()??ISLAND_SHORE),...(cove()?.WEST?.islands()??[]).map(poly),poly(CAY_SHORE),poly(SUMMIT_SHORE.filter((_,i)=>i%2===0)),poly(SUMMIT_BAR),...SANDBARS.map(s=>poly(s.outline)),...CAUSEWAY_BEACHES.map(poly),poly(COURT_BEACH)].join('');
export const GRASS=poly(INTERIOR_GRASS)+poly(CAY_LAWN)+(cove()?poly(cove()!.mapGrass()):'')+(cove()?.WEST?.green()??[]).map(poly).join('');
export const SUMMIT_GRASS=poly(SUMMIT_LAWN);
export const JETTY=line(JETTY_PATH.filter((p,i)=>p.x>=EAST_PIER.wallX&&(i%3===0||i===JETTY_PATH.length-1)));
export const CAUSEWAY=line(CAUSEWAY_PATH);
