/**
 * The two pictures the surf page downloads (public/surf, 153 kB together; the name carries the content, so they may be kept for ever):
 *  sky     the island's own cloud picture (lib/graphics/comicSky.ts comicSkyAtlas, 2048 x 512, lossless but for the last bits). Working it out on the
 *          page took 430 ms in one piece. Inside the island game it is not loaded at all: hand over the texture the game already holds (SurfOptions.clouds).
 *  summit  Summit Isle from the sea, from its real ground (lib/town/summitIsle.ts): R light, G trails and sand, B height, A cover.
 * Made by surf/lab/water/bake.sh in the recovery folder. They are decoded off the main thread; without them the sky is clear and the horizon empty, nothing breaks.
 */
import * as T from 'three';
export const SKY_PICTURE = 'sky-c1486d624c7f.webp', SUMMIT_PICTURE = 'summit-1708f4ad042e.webp';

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
