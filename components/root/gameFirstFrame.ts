/**
 * The island's only first-frame picture (lib/graphics/vendingProductArt.ts, vendingMachines.ts). Kept out of the title screen's first
 * load (mediaUrl would pull Next's `process` polyfill into it). chunkwave (Dec 4 2026): its own module so lag_chunkwave=1 can fetch it
 * WITHOUT gamePrefetch.ts's webpack prefetch links (chunkWave.ts already preloads every game file; the prefetch would fetch them twice).
 */
import ballAtlas from '@/lib/graphics/vendingBallAtlas.json';
import {mediaUrl} from '@/lib/media/mediaUrl';
export const FIRST_FRAME_IMAGES=[mediaUrl((ballAtlas as {src:string}).src)];
