/**
 * The pictures the surf page downloads (public/surf; the name carries the content, so they may be kept for ever):
 *  sky     the island's own cloud picture (lib/graphics/comicSky.ts comicSkyAtlas, 2048 x 512, 137 kB, lossless but for the last bits). Working it out on the
 *          page took 430 ms in one piece. Inside the island game it is not loaded at all: hand over the texture the game already holds (SurfOptions.clouds).
 *  island  the real island as the game draws it from the break (80, 3, -430), 200 degrees round south, land only; one for each time of day, only the one in use.
 * Made by surf/lab/water/bake.sh and island.sh in the recovery folder. Decoded off the main thread; without them the sky is clear and the horizon empty, nothing breaks.
 */
import * as T from 'three';
import type { SurfSky } from './surfLight';
export const SKY_PICTURE = 'sky-c1486d624c7f.webp';
export const ISLAND_PICTURES: Record<SurfSky, string> = { day: 'island-day-49650eb85568.webp', sunset: 'island-sunset-2ff59edbfe52.webp', night: 'island-night-8f41d4bc0cdc.webp' };
/** The island picture: half its width in degrees, lowest and highest degree, height of the eye, points in height, distance it is drawn at. */
export const CARD = { wide: 100, low: -1.6, high: 9, eye: 3, points: 191, far: 188 } as const;

export async function loadPicture(url: string, smooth: boolean): Promise<T.Texture | null> {
  try {
    const answer = await fetch(url); if (!answer.ok) return null;
    const blob = await answer.blob(); let image: ImageBitmap | HTMLImageElement;
    try { image = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    catch { const at = URL.createObjectURL(blob); image = new Image(); image.src = at; try { await image.decode(); } finally { URL.revokeObjectURL(at); } }
    const t = new T.Texture(image as unknown as HTMLImageElement); t.flipY = false; t.premultiplyAlpha = false; t.wrapS = smooth ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping;
    t.generateMipmaps = smooth; t.minFilter = smooth ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true;
    t.onUpdate = (() => { if ('close' in image) image.close(); }) as unknown as T.Texture['onUpdate']; // the graphics chip has it: the page need not keep 4 MB
    return t;
  } catch { return null; }
}
