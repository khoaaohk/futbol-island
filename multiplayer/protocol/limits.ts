// Rate limits, world bounds, speed checks and pose clamping (design 4.4 / 4.5).
import { Mode, Zone, type PoseBody } from './types';
import { RoomCode, roomOf } from './rooms';

export const RATE = {
  pose: [17, 24], // pose v1.3 (Nov 27 2026): 15 Hz near poses from Cap.Anim clients (v1.2: [12, 16] for 10 Hz; [8, 12] for 5 Hz)
  ball: [12, 16],
  emote: [0.5, 2],
  ping: [0.33, 2],
  control: [1, 3],
  closeAbovePerSec: 45, // pose v1.3: 15 Hz poses + 10 Hz balls + match frames (~13 Hz) is ~38 frames/s (was 30)
  emotePerMin: 10,
} as const;

/** Relay v1.7 (Cap.Kit): the relay forwards at most KIT_RATE[0] kit changes per second per member (burst KIT_RATE[1]); a faster change
 *  is kept and forwarded on a later tick (the latest kit always wins). The client sends at most one C.Kit per KIT_GAP_MS. */
export const KIT_RATE = [0.2, 3] as const;
export const KIT_GAP_MS = 5000;
/** Relay v1.8 (Cap.Match): C.Match In / Snap per member per second (burst); Join / Leave much rarer. A sender over it is dropped
 *  silently (never bad()). The client sends In / Snap every MATCH_GAP_MS (+ at once on a button press). */
export const MATCH_RATE = [16, 24] as const;
export const MATCH_JOIN_RATE = [0.5, 4] as const;
export const MATCH_GAP_MS = 80;
/** Relay flood guard (Nov 5 2026, burst guard): a per-socket token bucket, RATE.closeAbovePerSec frames/s sustained (unchanged, 30)
 *  with FLOOD_BURST frames of headroom; a frame with no token left closes the socket (CLOSE.Flood). Was a fixed 1 s window of 30
 *  frames, which closed a phone flushing its backlog after a ~1.5 s cellular stall (poses 10 Hz + match frames 12-13 Hz). 120 frames
 *  = a ~5 s stall of normal play; a hostile 200 frames/s is closed after ~0.7 s, 1000+/s after ~120 frames. Every per-kind bucket
 *  (pose, ball, emote, ping, control, MATCH_RATE...) still applies per frame inside it, and the size / validation checks are unchanged. */
export const FLOOD_BURST = 120;
/** Relay silent-owner promotion (Nov 5 2026): a live field's owner who sends no C.Match frame for this long while another joiner is on
 *  the field (and that joiner was heard on C.Match within the same span) is dropped from the field exactly like a Leave: the earliest
 *  remaining joiner owns it, a bot plays the silent owner's slot, his later frames are ignored until he Joins again (as a friend).
 *  An owner snapshots every 83 ms whenever anyone else plays, so 6 s is ~72 missed frames (a locked / suspended phone). */
export const MATCH_OWNER_SILENT_MS = 6000;

/** Relay v1.4 (Cap.EmoteAsk): the shared ball emotes' request + accept rules (owner, Oct 23 2026). The relay enforces them; the client
 *  mirrors them (lib/multiplayer/emoteAsk.ts) so a greyed button never sends. Times in ms, distances in m. */
export const EMOTE_ASK = {
  /** The friend's card closes itself after this (counts as a No). The relay keeps the ask open a little longer for a late tap. */
  timeoutMs: 8000, graceMs: 1500,
  /** At most one ask per sender -> receiver pair every cooldownMs. */
  cooldownMs: 20000,
  /** This many No / timed-out answers in a row from the same friend block that sender from asking them for blockMs. */
  declinesToBlock: 2, blockMs: 120000,
  /** Ask range (the relay allows rangeM + slackM for interpolation lag); both on the ground within yM of each other. */
  rangeM: 9, slackM: 3, yM: 4,
} as const;

/** Decimetres. The playable world with some margin: the islands and, since Dec 26 2026, the whole grown sea (x -890 .. 1270, z -732 .. 710 m, floor
 *  down to -60.5 m; the tests hold it round the game's own FLIGHT_BOUNDS). Absolute units. Only Cap.Sea clients take a body outside OLD_BOUNDS. */
export const WORLD_BOUNDS = { minX: -9000, maxX: 12800, minZ: -7400, maxZ: 7200, minY: -650, maxY: 2000 } as const;
/** The box of every client and relay built before Cap.Sea. They hold it for good: these numbers must never change. */
export const OLD_BOUNDS = { minX: -5000, maxX: 10000, minZ: -6000, maxZ: 6000, minY: -400, maxY: 2000 } as const;

/** A diver of the big sea as people above the water see them: at the surface over the spot, a swimmer (the sea is not see-through that far down).
 *  Decimetres. The island's own duck dive (root to -30) stays as it is; only the sea zone is touched, so a friend in a room (rooms.ts: y -400 .. -300,
 *  Indoors) is never taken for a diver. */
export const SEA_TOP_Y = -14, SEA_DEEP_Y = -32;
export const seaTop = (y: number, zone: number): number => (zone === Zone.Sea && y < SEA_DEEP_Y ? SEA_TOP_Y : y);

/** The fastest anyone moves in the sea (lib/under: sailfish 22 m/s, the Current 24 to 28 and a few across it). Agreed with Cap.Sea: an old relay holds a
 *  swimmer to MAX_SPEED_MS. */
export const SEA_SPEED_MS = 30;

export const MAX_SPEED_MS: Record<Mode, number> = {
  [Mode.Walk]: 3.7 * 1.7,
  [Mode.Run]: 3.7 * 1.7,
  [Mode.Scooter]: 14,
  [Mode.Bike]: 20,
  [Mode.Moped]: 28,
  [Mode.Jetpack]: 34,
  [Mode.Parachute]: 6,
  [Mode.Zipline]: 6,
  [Mode.Swim]: 3,
  [Mode.Dive]: 6,
  [Mode.AnimalRide]: 6,
  [Mode.Fishing]: 6,
  [Mode.Busy]: 6,
  [Mode.Idle]: 6,
};

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const inRange = (n: unknown, lo: number, hi: number): boolean => isInt(n) && n >= lo && n <= hi;

/** Returns a fresh copy of the body if valid, else null. */
export function clampPose(body: PoseBody): PoseBody | null {
  if (!Array.isArray(body) || body.length !== 8) return null;
  const [x, y, z, yaw, sp, mode, zone, flags] = body;
  const B = WORLD_BOUNDS;
  if (!inRange(x, B.minX, B.maxX) || !inRange(y, B.minY, B.maxY) || !inRange(z, B.minZ, B.maxZ)) return null;
  if (!inRange(yaw, 0, 255) || !inRange(sp, 0, 255)) return null;
  if (!inRange(mode, Mode.Walk, Mode.Idle) || !inRange(zone, Zone.Main, Zone.Indoors)) return null;
  if (!inRange(flags, 0, 3)) return null;
  return [x, y, z, yaw, sp, mode, zone, flags];
}

/**
 * Relay v1.1 (docs/multiplayer-rooms-design.md 2.3 item 1, "ROOM_BOUNDS"; renamed so it never shadows the client's roomPos ROOM_BOUNDS): half extents (m) of each room's floor, room-local and centred on 0,
 * = the client clamp (lib/multiplayer/roomPos.ts ROOM_BOUNDS, lib/multiplayer/rooms/*.ts) + a 3 m margin, rounded up. A room pose
 * (roomOf(body) >= 0) outside its room is DROPPED by the relay (never bad(): a layout change must never kick anyone). Rooms with
 * no entry (future codes 33..63) are only held to ROOM_XZ_MAX / WORLD_BOUNDS, so a new room never needs a relay deploy first.
 * tests/mp-rooms.cjs keeps every client clamp + 3 m inside these.
 */
export const RELAY_ROOM_BOUNDS: Readonly<Record<number, { hx: number; hz: number }>> = (() => {
  const t: Record<number, { hx: number; hz: number }> = {
    [RoomCode.Konbini]: { hx: 11, hz: 10 }, // client clamp |x| 7.4, |z| 6.3 (+3 = 9.3, so 10, not the 9 in the design table)
    [RoomCode.KonbiniCay]: { hx: 11, hz: 10 },
    [RoomCode.Museum]: { hx: 25, hz: 22 }, // |x| 21, |z| 18
    [RoomCode.Arcade]: { hx: 18, hz: 16 }, // |x| 14, |z| 12
    [RoomCode.Shop]: { hx: 12, hz: 10 }, // |x| 8, |z| 7
  };
  for (let a = 1; a <= 7; a++) t[RoomCode.Reef + a] = { hx: 28, hz: 28 }; // Reef spots 41..47 (Phase 5, reserved)
  return t;
})();

/** True unless `body` is a room pose standing outside its room's RELAY_ROOM_BOUNDS (island poses and unknown rooms: true). */
export function roomBoundsOk(body: ArrayLike<number>): boolean {
  const room = roomOf(body);
  if (room < 0) return true;
  const b = RELAY_ROOM_BOUNDS[room];
  if (!b) return true;
  return Math.abs(body[0]) <= b.hx * 10 && Math.abs(body[2]) <= b.hz * 10;
}

/** Distance (m) <= MAX_SPEED_MS[next mode] * 1.5 * dt + 2 (in the sea SEA_SPEED_MS: its rides). Always true with Warp (caller limits Warp to 1 per 5 s). */
export function speedOk(prev: PoseBody, next: PoseBody, dtMs: number): boolean {
  if (next[7] & 1) return true;
  const dx = (next[0] - prev[0]) / 10;
  const dy = (next[1] - prev[1]) / 10;
  const dz = (next[2] - prev[2]) / 10;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const max = Math.max(MAX_SPEED_MS[next[5]] ?? 6, next[6] === Zone.Sea ? SEA_SPEED_MS : 0);
  return dist <= max * 1.5 * (Math.max(0, dtMs) / 1000) + 2;
}

export class TokenBucket {
  private tokens: number;
  private last = -1;
  constructor(private perSec: number, private burst: number) {
    this.tokens = burst;
  }
  take(nowMs: number): boolean {
    if (this.last >= 0 && nowMs > this.last) {
      this.tokens = Math.min(this.burst, this.tokens + ((nowMs - this.last) / 1000) * this.perSec);
    }
    this.last = nowMs;
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }
}
