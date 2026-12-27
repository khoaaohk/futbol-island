// What a client built before Cap.Sea is told about a friend out in the grown sea (Dec 26 2026).
//
// Such a client (an old tab) checks every body of a packet against OLD_BOUNDS and drops the WHOLE packet for one that lies outside, with everybody
// else's news in it. So it never gets one: the friend is HELD at the old border, on the point nearest to where they really are, and a diver deep
// down at the surface over their spot. Why held and not left out of the packet: left out, a friend would stay frozen at the last place the old tab
// heard of (or, in a newcomer's roster, have no place at all) and look broken; held, they swim along the edge on the right side and come in where
// they really come in. It is also exactly what an old tab has always seen, because until now every sender held itself at that border.
// Pure; nothing is copied for a friend inside the old box (the same array comes back), so the common case costs seven comparisons a pose.
import { OLD_BOUNDS, ROOM_Y_MAX, seaTop, type PoseBody } from '../../protocol';

const B = OLD_BOUNDS;
const hold = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const holdX = (x: number): number => hold(x, B.minX, B.maxX);
export const holdZ = (z: number): number => hold(z, B.minZ, B.maxZ);

/** The pose for a client without Cap.Sea: `p` itself wherever the old box holds it as it is. Anything else too deep for the old box goes just ABOVE
 *  the rooms' reserved heights (rooms.ts), never into them: held at the box's own floor it would lie in that band. */
export function heldPose(p: PoseBody): PoseBody {
  const x = holdX(p[0]), z = holdZ(p[2]), top = seaTop(p[1], p[6]), y = top < B.minY ? ROOM_Y_MAX + 1 : top;
  return x === p[0] && y === p[1] && z === p[2] ? p : [x, y, z, p[3], p[4], p[5], p[6], p[7]];
}

/** A ball [state, x, y, z] for a client without Cap.Sea: held at the old border like its owner. */
export function heldBall(b: number[]): number[] {
  const x = holdX(b[1]), y = hold(b[2], B.minY, B.maxY), z = holdZ(b[3]);
  return x === b[1] && y === b[2] && z === b[3] ? b : [b[0], x, y, z];
}
