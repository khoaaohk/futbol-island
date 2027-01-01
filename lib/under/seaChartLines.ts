/**
 * The large map of the sea as lines: sharp at every size, made once. It is the island's own map turned over (owner, Dec 25 2026: "this map needs
 * to look like the main island ui", "simpler and better"; Dec 27: "both maps need to look the same, just inverse the information"): the same water, waves and
 * rings at the same coasts (lib/town/mapCoast.ts, mapSheet.ts), but here the sea floor and the streams are strong, and the land is one quiet shape.
 */
import {SHEET} from './seaChart';
import {SEA_SHAPES} from './seaShapes';
import {cove} from '../town/shoreHills/gate';
import {streamLines} from './currentLine';
import {RAIL_INK,railLines} from './railLine';
import {CAUSEWAY,COASTS,GRASS,JETTY,SUMMIT_GRASS} from '../town/mapCoast';
import {SHORE_RINGS,WAVES} from '../town/mapSheet';
/** The island map's colours (components/IslandMapComic.tsx COMIC_MAP; pinned equal in tests/under-sea.cjs). */
export const CHART_INK={ink:'#2c2433',sea:'#5b8fa8',seaMid:'#7fb2bd',shallows:'#b5d6cc',foam:'#fdfaf0'} as const;
/** The land here: its green and its sand, drawn back towards the water. */
export const QUIET_LAND={green:'#8aae8e',sand:'#c6ccac'} as const;
/** The water (owner, Dec 29 2026: "simplified canyons and things that can show better where to go under water. keep it simple"): light where it is shallow, the island map's own blue, darker where it
 *  is deep, each a small step from the next; and the canyons one swims along, a clear step darker, their bottom once more. Flat shapes cut out of the real sea floor beforehand (seaShapes.ts,
 *  scripts/make-sea-shapes.cjs): the phone reads no file for them and works nothing out. In the order they lie on each other. */
export const CHART_FLOOR=[['shallow','#6ba0b5'],['deep','#4b7f9d'],['canyon','#33607f'],['bottom','#254c69']] as const;
/** The whole map as SVG, island metres; the names are the page's (seaChart.ts), they step aside for each other. */
export function chartSvg():string{const C=CHART_INK,Q=QUIET_LAND,S=SHEET,all=`d="M${S.x} ${S.z}h${S.w}v${S.h}h${-S.w}z"`,way=(p:string,wide:number)=>`<polyline points="${p}" fill="none" stroke="${Q.sand}" stroke-width="${wide}" stroke-linejoin="round" stroke-linecap="round"/>`,floor=(l:readonly (typeof CHART_FLOOR)[number][])=>`<g fill-rule="evenodd">${l.map(([k,tone])=>`<path class="ud-floor" d="${k==='shallow'&&cove()?.SEA_SHALLOW||SEA_SHAPES[k]}" fill="${tone}"/>`).join('')}</g>`;
 return `<svg viewBox="${S.x} ${S.z} ${S.w} ${S.h}" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="ud-wave" width="${WAVES.w}" height="${WAVES.h}" patternUnits="userSpaceOnUse"><path d="${WAVES.d}" fill="none" stroke="${C.foam}" stroke-width="${WAVES.line}" stroke-linecap="round" opacity="${WAVES.see}"/></pattern></defs><path fill="${C.sea}" ${all}/>${floor(CHART_FLOOR.slice(0,2))}<path fill="url(#ud-wave)" ${all}/>${/* no waves on a canyon: a calm dark shape, so that one sees where it leads */floor(CHART_FLOOR.slice(2))}<g class="ud-streams" fill="none" stroke="${C.foam}" stroke-linecap="round" stroke-linejoin="round">${streamLines(0,0,26,300).map(s=>`<path d="${s.line}" stroke-width="7" opacity=".5"/><path d="${s.arrow}" stroke-width="6"/>`).join('')}</g><g stroke-linejoin="round">${SHORE_RINGS.map(([tone,wide])=>`<path d="${COASTS}" fill="${C[tone]}" stroke="${C[tone]}" stroke-width="${wide}"/>`).join('')}<path d="${COASTS}" fill="${Q.sand}"/><path d="${GRASS}${SUMMIT_GRASS}" fill="${Q.green}"/></g>${way(JETTY,9)}${way(CAUSEWAY,15)}${/* the railway over the sea (owner, Dec 29 2026), the island map's little line, quiet: pale bed, dark sleepers */`<g class="ud-rail" fill="none" stroke-linejoin="round">${railLines(0,0).map(d=>`<path d="${d}" stroke="${RAIL_INK.bed}" stroke-width="5" opacity=".55"/><path d="${d}" stroke="${RAIL_INK.tie}" stroke-width="5" stroke-dasharray="1.6 4.8" opacity=".7"/>`).join('')}</g>`}</svg>`;}
