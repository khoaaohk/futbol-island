import type {WebGLRenderer} from 'three';
/** Rooms R4: which renderer the Kit Shop studios draw on (lib/shop/studioRenderer.ts). Kept apart (no three / look imports) so the
 *  /shop page's own chunk does not grow: ShopRoom sets it while the in-page shop UI is mounted; null = the studios' own renderers. */
let host:WebGLRenderer|null=null;
export function setStudioHost(r:WebGLRenderer|null){host=r;}
export function studioHost():WebGLRenderer|null{return host;}
