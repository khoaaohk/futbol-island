/** RING-2 (owner Dec 17/18 2026: "remove the ring that's below the player, for walking, riding and flying"): set by the lazy camera
 *  views (lib/town/camViews/index.ts) while they run; the island party then does not draw MY colour ring (remoteAvatars addLocalRing).
 *  Friends' rings, duets and bumps still get my spot. No imports (the camera chunk and the Node tests load it). Views off = never set. */
export const meRingOff={on:false};
