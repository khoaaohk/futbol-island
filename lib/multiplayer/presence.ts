// Presence for the island (docs/multiplayer-design.md 4.4.1): what the local player is doing (Town flags -> Activity) and the
// kid-facing words / icon friends see over the force field and in the party list. Pure: no three.js, no React.
import { MARKET_STAND } from '../town/fishing/fishSpots';
import { Activity, MAX_SPEED_MS, Mode, OLD_BOUNDS, ROOM_ACTIVITIES, RoomCode, SEA_SPEED_MS, SEAT_SPEED_Q, WORLD_BOUNDS, riderBytes, riderRoofCode, riderSeatCode, riderStandCode, Zone, reefArea, roomBody, roomOf, type Presence, type PoseBody } from '../../multiplayer/protocol';

/** The Town state that makes a player "busy". One object, reused: Town writes the fields, townActivity reads them (no allocation). */
export interface TownFlags {
  lesson: boolean; quiz: boolean; learning: boolean; settings: boolean; map: boolean; arcade: boolean; museum: boolean;
  shop: boolean; konbini: boolean; reef: boolean; fishing: boolean; vending: boolean; chat: boolean; wardrobe: boolean; other: boolean;
  /** The vending machine zoom (in the island loop; `vending` is its store sheet). */
  zoom: boolean;
}
export function townFlags(): TownFlags {
  return { lesson: false, quiz: false, learning: false, settings: false, map: false, arcade: false, museum: false, shop: false,
    konbini: false, reef: false, fishing: false, vending: false, chat: false, wardrobe: false, other: false, zoom: false };
}

/** NOT_BUSY: playing on the island. Otherwise the Activity code (Activity.None = busy in some other full-screen menu: "Busy"). */
export const NOT_BUSY = -1;
/** Priority: a room (the page is leaving) > quiz > lesson > the rest. `other` = any other full-screen menu (shown as plain "Busy"). */
export function townActivity(f: TownFlags): number {
  if (f.arcade) return Activity.Arcade;
  if (f.museum) return Activity.Museum;
  if (f.shop) return Activity.Shop;
  if (f.konbini) return Activity.Konbini;
  if (f.quiz) return Activity.Quiz;
  if (f.lesson || f.learning) return Activity.Lesson;
  if (f.reef) return Activity.Reef;
  if (f.fishing) return Activity.Fishing;
  if (f.settings) return Activity.Settings;
  if (f.map) return Activity.Map;
  if (f.wardrobe) return Activity.Wardrobe;
  if (f.chat) return Activity.Chat;
  if (f.vending || f.zoom) return Activity.Vending;
  return f.other ? Activity.None : NOT_BUSY;
}
export const isRoom = (a: number): boolean => ROOM_ACTIVITIES.indexOf(a) >= 0;
export const isBusy = (a: number): boolean => a >= 0;

const TEXT: Record<number, string> = {
  [Activity.None]: 'Busy', [Activity.Lesson]: 'Taking a lesson', [Activity.Quiz]: 'Quiz time', [Activity.Settings]: 'In Settings',
  [Activity.Map]: 'Looking at the map', [Activity.Arcade]: 'Playing arcade', [Activity.Museum]: 'In the museum', [Activity.Shop]: 'In the Kit Shop',
  [Activity.Konbini]: 'In the Konbini', [Activity.Reef]: 'Exploring the reef', [Activity.Fishing]: 'Fishing', [Activity.Vending]: 'Getting a drink',
  [Activity.Chat]: 'Chatting', [Activity.Wardrobe]: 'Changing clothes',
  // Stations inside a room (docs/multiplayer-rooms-design.md 3.4): LOCAL codes, never on the wire; a receiver looks up the
  // nearest station in its own copy of the room layout, so the words are always its own.
  [101]: 'At the counter', [102]: 'Looking at the shelves', [103]: 'Having a snack',
};
const ICON: Record<number, string> = {
  [Activity.None]: '⏳', [Activity.Lesson]: '\u{1F4D6}', [Activity.Quiz]: '❓', [Activity.Settings]: '⚙️',
  [Activity.Map]: '\u{1F5FA}️', [Activity.Arcade]: '\u{1F579}️', [Activity.Museum]: '\u{1F3DB}️', [Activity.Shop]: '\u{1F6CD}️',
  [Activity.Konbini]: '\u{1F3EA}', [Activity.Reef]: '\u{1F420}', [Activity.Fishing]: '\u{1F3A3}', [Activity.Vending]: '\u{1F964}',
  [Activity.Chat]: '\u{1F4AC}', [Activity.Wardrobe]: '\u{1F455}',
  [101]: '\u{1F6CE}️', [102]: '\u{1F440}', [103]: '\u{1F359}',
};
export const AWAY_TEXT = 'Away', AWAY_ICON = '\u{1F4A4}';
/** A room registers its own local station lines (codes 101+; the Arcade uses 120+ in lib/arcade/arcadeRoomParty.ts) when its party
 *  layer is created: the words come from the receiver's own copy of the room (never the wire). Idempotent. */
export function setStationText(code: number, text: string, icon: string): void { if (code > 100) { TEXT[code] = text; ICON[code] = icon; } }

/** The words over a friend's field / under their name in the party list ('' when they are just playing). */
export function presenceText(p: Presence, activity: number): string {
  if (p === 'away') return AWAY_TEXT;
  if (p === 'busy' || p === 'indoors') return TEXT[activity] ?? TEXT[Activity.None];
  return '';
}
/** Position-aware words (Oct 24 2026, owner): Fishing next to Rosa's market stand is a SALE, not fishing (the stand lives in the fishing flow,
 *  and the wire has no separate code, so the receiver decides from where the friend stands). */
const STAND_R2 = 7 * 7;
export const atRosaStand = (x: number, z: number): boolean => (x - MARKET_STAND.x) ** 2 + (z - MARKET_STAND.z) ** 2 <= STAND_R2;
/** SURF-ISLE: busy on The Point's deck (lib/surf/islandArea.tsx POINT) = out surfing. Nothing new on the wire. */
export const onThePoint = (p: Presence, a: number, x: number, z: number): boolean => p === 'busy' && a === Activity.None && Math.abs(x - 80) <= 11 && Math.abs(z + 430) <= 8;
/** Somebody deep under the sea, seen from the island: it draws no swimmer over them (townBridge.ts), it says where they are. */
export const DIVING = '\u{1F93F} Diving';
export function presenceTextAt(p: Presence, activity: number, x: number, z: number): string {
  if (onThePoint(p, activity, x, z)) return 'Surfing';
  if (p === 'busy' && activity === Activity.Fishing && atRosaStand(x, z)) return `Selling to ${MARKET_STAND.seller}`;
  return presenceText(p, activity);
}
export function presenceIconAt(p: Presence, activity: number, x: number, z: number): string {
  if (onThePoint(p, activity, x, z)) return '\u{1F3C4}';
  if (p === 'busy' && activity === Activity.Fishing && atRosaStand(x, z)) return '\u{1F41F}';
  return presenceIcon(p, activity);
}
export function presenceIcon(p: Presence, activity: number): string {
  if (p === 'away') return AWAY_ICON;
  if (p === 'busy' || p === 'indoors') return ICON[activity] ?? ICON[Activity.None];
  return '';
}

// ---- the local pose on the wire ----
const WARP_M = 25, TAU = Math.PI * 2;
/** Coming back from an activity this far (m) from where they went busy: the first pose is a warp (friends cut, no slide). */
export const BACK_WARP_M = 1;

/**
 * The pose the local player sends (pure; the runtime keeps one `st` per page). Busy (design 4.4.1): mode Busy, the Activity in the
 * speed byte, the position frozen at the last outdoor pose (scripted lesson motion and teleports are never sent); a room on another
 * page is Zone.Indoors at that spot (the door). Back from busy far from the anchor: warp once.
 */
export type LocalPoseState = { busy: boolean; ax: number; ay: number; az: number; afacing: number; azone: number; has: boolean;
  px: number; py: number; pz: number; pfacing: number; pzone: number; lastX: number; lastZ: number };
export function localPoseState(): LocalPoseState {
  return { busy: false, ax: 0, ay: 0, az: 0, afacing: 0, azone: 0, has: false, px: 0, py: 0, pz: 0, pfacing: 0, pzone: 0, lastX: NaN, lastZ: NaN };
}
/** seat: the stadium seat I sit in (stadiumSit.seat while seated), sent as the seated pose (multiplayer/protocol/seat.ts); null / absent = not seated. */
export type LocalSeat = { x: number; y: number; z: number; yaw: number };
/** train (Phase 3, multiplayer/protocol/seat.ts trainWire): riding seat `seat` of train `train`; x, y, z, yaw = where I sat at the last
 *  platform (it changes once per stop). Receivers draw me in the moving seat from the shared clock. */
export type LocalTrain = { train: number; seat: number; x: number; y: number; z: number; yaw: number;
  /** Standing in the aisle (Nov 24 2026): the train-frame spot (u along, sx across) and facing (rad, train frame); seat is then ignored. */
  standing?: boolean; u?: number; sx?: number; face?: number;
  /** On the roof (trainRoof.ts): u and face as standing; x, y, z = where I really am (it moves with the train; old clients draw that). */
  roof?: boolean };
const riderOut = { q: 0, yaw: 0 };
export type LocalPose = { x: number; y: number; z: number; facing: number; speed: number; mode: number; zone: number; warp: boolean; hidden: boolean; activity?: number; seat?: LocalSeat | null; train?: LocalTrain | null };
/** `lift`: what the ground was raised at x, z (wireHeight.ts); taken off at the place that is SENT (a seat, a train, where a busy player stood). */
export function fillLocalBody(st: LocalPoseState, l: LocalPose, body: PoseBody, lift?: (x: number, z: number) => number): PoseBody {
  const act = l.activity ?? NOT_BUSY, busy = act >= 0;
  let x = l.x, y = l.y, z = l.z, facing = l.facing, speedQ = Math.min(255, Math.round(l.speed * 4)), mode: number = l.mode, zone: number = l.zone, warp = l.warp;
  if (busy) {
    if (!st.busy) { // freeze at the last real outdoor pose (the frame before), not where a lesson may already have moved them
      st.busy = true;
      if (st.has) { st.ax = st.px; st.ay = st.py; st.az = st.pz; st.afacing = st.pfacing; st.azone = st.pzone; }
      else { st.ax = l.x; st.ay = l.y; st.az = l.z; st.afacing = l.facing; st.azone = l.zone; }
    }
    x = st.ax; y = st.ay; z = st.az; facing = st.afacing; mode = Mode.Busy; speedQ = act; zone = st.azone; warp = false;
    if (isRoom(act)) { zone = Zone.Indoors; y = Math.max(y, -2); } // a door on the island: straight from a dive the depth would read as the rooms' reserved heights (rooms.ts)
  } else {
    if (st.busy) { st.busy = false; if (Math.hypot(l.x - st.ax, l.z - st.az) > BACK_WARP_M) warp = true; }
    st.px = l.x; st.py = l.y; st.pz = l.z; st.pfacing = l.facing; st.pzone = l.zone; st.has = true;
    const seat = l.seat, tr = l.train;
    if (tr) { x = tr.x; y = tr.y; z = tr.z; mode = Mode.Idle; riderBytes(tr.train > 2 ? -1 : tr.roof ? riderRoofCode(tr.train, tr.u ?? 0, tr.face ?? 0) : tr.standing ? riderStandCode(tr.train, tr.u ?? 0, tr.sx ?? 0, tr.face ?? 0) : riderSeatCode(tr.train, tr.seat), riderOut); speedQ = riderOut.q; facing = riderOut.yaw * TAU / 256; } // round4-Q9: the wire carries trains 0 … 2 (seat.ts TRAIN_WIRE_TRAINS = 3, untouched; the literal keeps first-load JS flat, pinned by tests/stadium2-trains4.cjs); code -1 = speed byte 1 = a plain Idle pose at the last platform (as an old client draws any rider) for a rider of the switch-on 4th train. On the Island Line: the seat or the standing spot (seat.ts), at the last stop's pose
    else if (seat && l.zone === Zone.Main) { x = seat.x; y = seat.y; z = seat.z; facing = seat.yaw; mode = Mode.Idle; speedQ = SEAT_SPEED_Q; } // seated: the seat, still
    else if (mode === Mode.Idle && speedQ === SEAT_SPEED_Q) speedQ = 0; // a plain Idle never looks seated
  }
  warp = warp || (st.lastX === st.lastX && Math.hypot(x - st.lastX, z - st.lastZ) > WARP_M);
  st.lastX = x; st.lastZ = z;
  if (lift && zone !== Zone.Indoors) y -= lift(x, z);
  body[0] = Math.round(x * 10); body[1] = Math.round(y * 10); body[2] = Math.round(z * 10);
  body[3] = Math.round(((facing % TAU) + TAU) % TAU / TAU * 256) & 255;
  body[4] = speedQ; body[5] = mode as Mode; body[6] = zone as Zone;
  body[7] = (warp ? 1 : 0) | (l.hidden ? 2 : 0);
  return body;
}

// ---- rooms (docs/multiplayer-rooms-design.md 2.2, 2.4, 3.4) ----
/** Busy kinds inside a room: local Activity-like codes (101+), shown over a busy friend's field. Never sent. */
export const STATION = { Counter: 101, Shelves: 102, Snack: 103,
  // The Kit Shop (Phase 4, lib/multiplayer/rooms/shop.ts registers the words: the clerk's name lives in the shop's cast).
  // 104..106, below the 110+ range the Museum's defineStationLines fills (MUSEUM_STATION_BASE 120 + exhibit index): at 120..122
  // a Museum visit overwrote the Kit Shop's words in the shared table (verifier, Oct 22 2026).
  ShopDesign: 104, ShopKit: 105, ShopClerk: 106 } as const;
/** A room page adds its own station lines once (local codes >= 110, never on the wire), e.g. the Museum's "Looking at <exhibit>"
 *  (lib/multiplayer/rooms/museum.ts museumStationLines). Codes below 110 are refused (the wire Activities and the Konbini's). */
export function defineStationLines(lines: Readonly<Record<number, readonly [text: string, icon: string]>>): void {
  for (const k of Object.keys(lines)) { const c = +k; if (c >= 110 && c < 256) { TEXT[c] = lines[c][0]; ICON[c] = lines[c][1]; } }
}
/** A room registers the words / icon of its own local station codes (101+; never on the wire). The first definition wins only
 *  until a later call replaces it, so a room module can be imported twice (HMR, tests) without harm. */
export function defineStationText(code: number, text: string, icon: string): void {
  if (code < 101) return; // the wire Activities are fixed
  TEXT[code] = text; ICON[code] = icon;
}

/** The Activity a room code reads as in the party list ("In the Konbini"): both Konbinis are the Konbini; unknown rooms: None. */
export function roomActivity(room: number): number {
  if (room === RoomCode.KonbiniCay) return Activity.Konbini;
  if (reefArea(room) > 0) return Activity.Reef; // shared reefs 41..47 read "Exploring the reef"
  return room >= Activity.Arcade && room <= Activity.Konbini ? room : Activity.None;
}
/** "In the Konbini" / "In the museum" / ... for a room code ('' for an island pose, room -1). */
export function roomText(room: number): string {
  if (room < 0) return '';
  if (room === RoomCode.Shop) return 'In the Kit Shop';
  if (room === RoomCode.Arcade) return 'In the arcade';
  return TEXT[roomActivity(room)] ?? TEXT[Activity.None];
}

/** Entry warp (design 2.2): the relay accepts one Warp per 5 s and compares every other pose with the last ACCEPTED one, so the
 *  first pose after a Welcome (door -> room, room -> island) carries Warp, and ONE retry Warp follows ENTRY_RETRY_MS later in case
 *  the first one landed inside a 5 s window and was dropped. */
export const ENTRY_RETRY_MS = 5500;
/** Island teleports (E2E finding, Oct 22 2026): Town never set Warp on the island, so a jump (the map, a fast travel, a reset, a test
 *  hook) failed the relay's speed check, the pose was DROPPED and, standing still afterwards (delta suppression sends nothing), friends
 *  kept seeing the old spot. A frame-to-frame move longer than ISLAND_JUMP_M + the fastest ride (jetpack 34 m/s, x 1.2) is a teleport:
 *  the next pose carries Warp (+ the one retry, as after a room page). Pure, for tests/mp-client.cjs. */
export const ISLAND_JUMP_M = 10;
export function islandJump(px: number, pz: number, x: number, z: number, dtSec: number): boolean {
  const dx = x - px, dz = z - pz, lim = ISLAND_JUMP_M + 41 * Math.max(0, Math.min(1, dtSec));
  return dx * dx + dz * dz > lim * lim;
}
/**
 * Relay-safe poses (owner bug, Oct 24 2026: "when my friend uses boost when flying, he is gone on his screen, but on mine he is
 * still at the same spot"). The jetpack boost (jetpackActions 'dash') moves 128 m/s for .45 s (58 m) and the sky dive blast climbs
 * 180 m in 1.05 s (peak ~320 m/s, up to ~210 m high), while the relay (multiplayer/relay/src/roomCore.ts pose(), deployed) keeps
 * only poses within MAX_SPEED_MS[mode] * 1.5 * dt + 2 m of the last ACCEPTED one (jetpack: 51 m/s), allows one Warp per 5 s,
 * and counts a y over WORLD_BOUNDS.maxY (200 m) as a bad frame (5 = kicked). Each boosted pose was dropped, the later ones too
 * (they are compared with the pre-boost spot), and once the flyer slowed or hovered the delta-suppressed sender had nothing new to
 * send: friends kept the pre-boost spot. This governor sits in front of the socket: it clamps to the relay's box, and a move the relay
 * would refuse is sent as Warp when one is free (lag > POSE_WARP_LAG_M) or else capped to the relay's speed (with POSE_SAFE margin
 * for network jitter), so friends see the flyer catch up instead of freezing. Client only: the deployed relay is unchanged.
 */
export const POSE_SAFE = 0.75, POSE_WARP_LAG_M = 20, POSE_WARP_GAP_MS = 5300;
const RELAY_WARP = 1;
/** Live QA round 4 (Nov 12 2026): the sky dive blast spent the one Warp per 5 s on its way UP, so after landing the watcher saw the
 *  walking player hang up to 114 m in the air until the next Warp was free (~1.85 s). A lag that is mostly vertical while still in the
 *  air (jetpack / parachute) now keeps the Warp for the landing: the capped catch-up follows the flight, and the first ground pose
 *  that is still far off warps at once. A horizontal lag (the jetpack boost) or one over POSE_AIR_HOLD_MAX_M still warps right away. */
export const POSE_AIR_HOLD_MAX_M = 250;
function airHold(mode: number, dx: number, dy: number, dz: number, d: number): boolean {
  return (mode === Mode.Jetpack || mode === Mode.Parachute) && d < POSE_AIR_HOLD_MAX_M && Math.abs(dy) >= Math.hypot(dx, dz);
}
export type PoseGovernor = { has: boolean; x: number; y: number; z: number; at: number; room: number; warpAt: number };
export function poseGovernor(): PoseGovernor { return { has: false, x: 0, y: 0, z: 0, at: 0, room: -1, warpAt: -1e12 }; }
/** Forget the last sent pose (a new socket: the relay treats the next pose as the first one). Keeps warpAt (the relay member may resume). */
export function resetPoseGovernor(g: PoseGovernor): void { g.has = false; }
export const clampI = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? Math.round(v) : 0));
/** The body to send now (a fresh array; `body` is untouched). Pure but for reading `g`; call commitPose(g, out, nowMs) once it is sent. */
/** In a live match (Nov 5 2026): the human's sprint is up to 9 m/s (11v11 8.99, 9v9 8.08), over Run's 7.08 m/s check; the relay allows 9.44 m/s + 2 m, so the governor's limit is 9.34 m/s + 1 m. */
export const LIVE_MATCH_POSE_MS = 8.3;
/** sea: this relay agreed to Cap.Sea (Dec 26 2026): positions all over the grown sea and the speeds of the rides down there; an older one: the old box. */
export function governPose(g: PoseGovernor, body: PoseBody, nowMs: number, live = false, sea = false): PoseBody {
  const B = sea ? WORLD_BOUNDS : OLD_BOUNDS, out = body.slice() as PoseBody;
  out[0] = clampI(out[0], B.minX, B.maxX); out[1] = clampI(out[1], B.minY, B.maxY); out[2] = clampI(out[2], B.minZ, B.maxZ);
  if (!g.has || (out[7] & RELAY_WARP) || roomOf(out) !== g.room) return out; // first pose, an explicit Warp, a room flip: no speed check
  const dx = (out[0] - g.x) / 10, dy = (out[1] - g.y) / 10, dz = (out[2] - g.z) / 10, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const dt = Math.max(0, nowMs - g.at) / 1000, limit = Math.max(MAX_SPEED_MS[out[5] as Mode] ?? 6, live ? LIVE_MATCH_POSE_MS : sea && out[6] === Zone.Sea ? SEA_SPEED_MS : 0) * 1.5 * POSE_SAFE * dt + 1;
  if (d <= limit) return out;
  if (d > POSE_WARP_LAG_M && nowMs - g.warpAt >= POSE_WARP_GAP_MS && !airHold(out[5], dx, dy, dz, d)) { out[7] |= RELAY_WARP; return out; }
  const k = limit / d; // capped: the furthest point toward the real spot the relay still keeps
  out[0] = Math.round(g.x + dx * k * 10); out[1] = Math.round(g.y + dy * k * 10); out[2] = Math.round(g.z + dz * k * 10);
  return out;
}
export function commitPose(g: PoseGovernor, out: PoseBody, nowMs: number): void {
  g.has = true; g.x = out[0]; g.y = out[1]; g.z = out[2]; g.at = nowMs; g.room = roomOf(out);
  if (out[7] & RELAY_WARP) g.warpAt = nowMs;
}
export type EntryWarp = { stage: 0 | 1 | 2; retryAt: number };
export function entryWarp(): EntryWarp { return { stage: 2, retryAt: 0 }; }
/** Arm on every Welcome (the status turned live). */
export function armEntryWarp(w: EntryWarp): void { w.stage = 0; w.retryAt = 0; }
/** True when this pose must carry Warp (call once per pose actually built for sending). */
export function entryWarpDue(w: EntryWarp, nowMs: number): boolean {
  if (w.stage === 0) { w.stage = 1; w.retryAt = nowMs + ENTRY_RETRY_MS; return true; }
  if (w.stage === 1 && nowMs >= w.retryAt) { w.stage = 2; return true; }
  return false;
}

/** What a room page knows about the local player (room-local metres). `busy` = an overlay, the shelf zoom, the counter, eating. */
export type RoomLocal = { x: number; y: number; z: number; facing: number; speed: number; busy: boolean; hidden: boolean };
export type RoomPoseState = { warp: EntryWarp };
export function roomPoseState(): RoomPoseState { return { warp: entryWarp() }; }
/** The room pose the local player sends (pure). Busy in a room = mode Busy at the room-local spot (no frozen outdoor anchor: the spot
 *  IS the anchor); the speed byte is the room code in every case; zone Indoors; y in the reserved band. A shared reef (41..47) sends
 *  Mode.Dive whatever the speed (receivers take the stroke from the position delta, roomParty.ts adapt). */
export function fillRoomBody(st: RoomPoseState, l: RoomLocal, room: number, body: PoseBody, nowMs: number): PoseBody {
  const mode = l.busy ? Mode.Busy : reefArea(room) > 0 ? Mode.Dive : l.speed > 2.6 ? Mode.Run : l.speed > 0.15 ? Mode.Walk : Mode.Idle;
  const warp = entryWarpDue(st.warp, nowMs);
  return roomBody(body, room, l.x, l.y, l.z, l.facing, mode, (warp ? 1 : 0) | (l.hidden ? 2 : 0));
}
