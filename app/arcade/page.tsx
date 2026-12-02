import {noindexMeta} from '@/lib/site/seo';
import ArcadeRoom from '@/components/ArcadeRoom';
import SaveSync from '@/components/saves/LazySaveSync';
import {arcadeCabinets,ARCADE_GAME_COUNT} from '@/lib/arcade/arcadeCatalog';
import {NumberWord} from '@/lib/numberWord';
// SEO (Nov 8 2026): a canvas game room with almost no text, kept out of search (noindex, links followed) with its own canonical.
// Nov 10 2026: the canonical is /arcade for every ?game=<id> deep link too (Next writes the path, never the query), so the six deep
// links cannot become six thin indexable URLs; the indexable page of each game is its reading page /games/<slug> (lib/site/games.ts).
// Nov 17 2026: the count and the names come from the catalog, so a new cabinet never leaves this text behind.
const NAMES=arcadeCabinets.map(c=>c.name),LIST=`${NAMES.slice(0,-1).join(', ')} and ${NAMES.at(-1)}`,N=NumberWord(ARCADE_GAME_COUNT);
export const metadata=noindexMeta(`The Arcade: ${N} Football Games · Futbol Island`,`The Futbol Island arcade: ${LIST}. ${N} free football games, one skill at a time.`,'/arcade');
import {preloadIslandBrush} from '@/lib/islandBrushPreload';
// rc-door (Dec 2 2026, owner: "remove the black arcade loading screens ... should be fast and not waiting"): a game deep link
// (/arcade?game=<id>: a cabinet's Play from the in-page arcade, an SEO game page's Play) marks <html> before the first paint, so the
// page opens on the arcade door light's tint and goes straight to the game's card (no near-black ArcadeLoading, no navy room
// background). ArcadeRoom drops the mark when the query holds no game or the player goes back to the room; plain /arcade is unchanged.
const ARCADE_DEEPLINK_BOOT="try{if(/[?&]game=[a-z]/.test(location.search))document.documentElement.setAttribute('data-arcade-deeplink','')}catch(e){}";
export default function ArcadePage(){preloadIslandBrush();return <><script dangerouslySetInnerHTML={{__html:ARCADE_DEEPLINK_BOOT}}/><ArcadeRoom/><SaveSync boot={false}/></>;}
