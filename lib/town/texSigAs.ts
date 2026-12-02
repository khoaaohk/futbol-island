/** tex-load (Dec 1 2026, `&pb_tex=1`): a baked picture (a CompressedTexture from lib/town/islandTextures.ts) stands in for the canvas
 *  texture a builder made before. The pre-built island matches chunk materials by a fingerprint of their settings
 *  (lib/town/prebuiltMeta.ts textureSig), so the baked texture registers here the settings of the canvas texture it replaces (kind
 *  'canvas', RGBA8, flipY, generated mips, its own repeat / offset, userData) and its fingerprint stays the one the bake recorded.
 *  Tiny on purpose: prebuiltMeta reads it without importing the loader. */
export const TEX_SIG_AS=new WeakMap<object,Record<string,unknown>>();
