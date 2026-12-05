/**
 * Loaded once on idle by islandPreload.ts (never part of the title screen's first load). Its only job is webpack's prefetch runtime:
 * when THIS chunk arrives, webpack adds <link rel="prefetch"> for every file of the game's chunk group (the magic comment below), so
 * the browser fetches them at idle priority into the HTTP cache. The import is never called here. Browsers without rel=prefetch
 * (Safari) get the same files from islandPreload.ts with low-priority fetches, using those links' URLs.
 */
export const prefetchedGame=()=>import(/* webpackPrefetch: true */ './Game');
export {FIRST_FRAME_IMAGES} from './gameFirstFrame';
