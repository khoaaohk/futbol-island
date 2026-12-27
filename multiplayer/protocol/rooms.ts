// Room poses on the v1 wire (docs/multiplayer-rooms-design.md 2.2). A friend inside a room page (Konbini, Museum, Arcade, Kit Shop)
// sends a NORMAL pose body, so the deployed relay and old clients keep parsing every frame (no new Zone values, no version bump):
//  - zone = Zone.Indoors (old clients: the friend fades out at the island door, as before);
//  - y_dm in the reserved band [ROOM_Y_MIN, ROOM_Y_MAX] marks "x / z are room-local metres * 10". Since Dec 26 2026 divers of the big sea pass
//    through the same heights (down to -61 m): the ZONE tells them apart (Sea, never Indoors), so every reader asks roomOf, never the height;
//  - the speed byte (body[4]) carries the ROOM CODE in every mode (Konbini = 8 = Activity.Konbini, so an old client still prints
//    "In the Konbini" while that friend is Busy). Receivers derive the walk cycle from the mode or the position delta.
// Pure TS, no imports beyond the protocol types: shared by the client, the dev relay and (Phase 4) the worker.
import { Mode, Zone, type PoseBody } from './types';

export const ROOM_Y_MIN = -400, ROOM_Y_MAX = -300, ROOM_Y_MID = -350; // dm (inside OLD_BOUNDS, whose minY is -400: every client ever built parses it)
/** Room-local x / z are clamped to +-ROOM_XZ_MAX dm (38 m): every room is smaller, and this sits well inside WORLD_BOUNDS. */
export const ROOM_XZ_MAX = 380;

/** Room codes, carried in the speed byte while the pose is a room pose. 5..8 = the Activity codes of the four rooms. */
export const RoomCode = {
  Arcade: 5, Museum: 6, Shop: 7, Konbini: 8,
  /** The Coral Cay Konbini: a separate room (friends in one Konbini never see the other). New rooms use 32..63: old clients read
   *  unknown codes as plain "Busy". */
  KonbiniCay: 32,
  /** Shared reefs (Phase 5, built Nov 21 2026): 40 + dive spot area (1..7) = 41..47 (reefRoom / reefArea below). */
  Reef: 40,
} as const;
export type RoomCode = (typeof RoomCode)[keyof typeof RoomCode];

/** A valid room code (5..8, 32..63). */
export function isRoomCode(c: number): boolean {
  return Number.isInteger(c) && ((c >= RoomCode.Arcade && c <= RoomCode.Konbini) || (c >= 32 && c <= 63));
}

/** Dive spots have areas 1..REEF_AREAS (lib/town/water/diveSpots.ts DIVE_SPOTS[].area). */
export const REEF_AREAS = 7;
/** S.Reef (Cap.Reef) carries one count per reef, index i = reef room RoomCode.Reef + 1 + i; a validator accepts up to this many so a
 *  later relay may add reefs without breaking a client (codes stay below 48 + the next room block). */
export const REEF_COUNTS_MAX = 16;
/** The room code of a dive spot's reef (41..47), or -1 for an area outside 1..REEF_AREAS. Divers in the same reef share it. */
export function reefRoom(area: number): number {
  return Number.isInteger(area) && area >= 1 && area <= REEF_AREAS ? RoomCode.Reef + area : -1;
}
/** The dive spot area (1..7) of a reef room code, or -1 when the code is not a reef. */
export function reefArea(room: number): number {
  const a = room - RoomCode.Reef;
  return Number.isInteger(a) && a >= 1 && a <= REEF_AREAS ? a : -1;
}

const TAU = Math.PI * 2;
const clampI = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Room-local pose -> wire body (writes `out`, returns it). x / z: room metres * 10 (clamped to +-ROOM_XZ_MAX); y: ROOM_Y_MID + y * 10
 *  clamped to the band; yaw: radians -> 0..255; speed byte = the room code; zone = Indoors. */
export function roomBody(out: PoseBody, room: number, x: number, y: number, z: number, yaw: number, mode: number, flags: number): PoseBody {
  out[0] = clampI(Math.round(x * 10), -ROOM_XZ_MAX, ROOM_XZ_MAX);
  out[1] = clampI(ROOM_Y_MID + Math.round(y * 10), ROOM_Y_MIN, ROOM_Y_MAX);
  out[2] = clampI(Math.round(z * 10), -ROOM_XZ_MAX, ROOM_XZ_MAX);
  out[3] = Math.round((((yaw % TAU) + TAU) % TAU / TAU) * 256) & 255;
  out[4] = isRoomCode(room) ? room : 0;
  out[5] = mode as Mode;
  out[6] = Zone.Indoors;
  out[7] = flags & 3;
  return out;
}

/** The room a body is in (its room code), or -1: an island pose, or a legacy door pose (Indoors with y above the band). */
export function roomOf(body: ArrayLike<number>): number {
  if (body[6] !== Zone.Indoors) return -1;
  const y = body[1];
  if (!(y >= ROOM_Y_MIN && y <= ROOM_Y_MAX)) return -1;
  const c = body[4];
  return isRoomCode(c) ? c : -1;
}

/** Room-local height (m) from the wire y (dm) of a room pose. */
export function roomLocalY(yDm: number): number {
  return (yDm - ROOM_Y_MID) / 10;
}
