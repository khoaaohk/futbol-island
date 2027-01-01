// The only thing Town.tsx calls (docs/multiplayer-design.md 5.1, 5.2). Wires the party connection + store + interp to the remote
// avatars and sends the local pose. With the flag off createPartyRuntime returns null (Town does nothing); outside a party the
// per-frame cost is one boolean check; inside, update() allocates nothing (scratch objects below).
import type * as THREE from 'three';
import {comicPlates, drawChip, plateFont} from '../graphics/comicPlates';
import { Activity, BallState, Cap, Mode, PoseFlag, RoomCode, S, Zone, presenceOf, reefArea, roomOf, SEA_DEEP_Y, SEA_TOP_Y, seaTop, shielded, type MemberId, type PoseBody } from '../../multiplayer/protocol';
import { ballTouches, byteToDir, createKnockGate, dirToByte, fastBall, knockable } from '../town/ballKnock';
import { arcadeDoorHintText } from '../town/arcadeDoorHint';
import { bounceOffField, fieldHit, type FieldBall } from '../town/forceFieldBounce';
import { DIVING, NOT_BUSY, type LocalSeat, type LocalTrain, armEntryWarp, entryWarp, entryWarpDue, fillLocalBody, islandJump, localPoseState, roomActivity, roomText } from './presence';
import { multiplayerEnabled } from './config';
import { meRingOff } from './meRingFlag';
import { POSE_EXT_LEN, encodeExt } from '../../multiplayer/protocol';
import { localAnimOf } from './localAnim';
import type { RemotePose } from './interp';
import { wireLift } from './wireHeight';
import type { LocalBump } from '../graphics/friendBump';
import { beginSeatFrame, clearRemoteSeats, seatFriend } from '../town/stadiumSeatShare';
import { clearSea, createFriendCore, elsewhere, SLEEP_SAMPLE_MS, hiddenFriends, mutedFriends, onFriendFilters } from './roomParty';
import { displayName, partyStore } from './store';
import { reefHintText } from './reefParty';
import { reefCounts, reefFlagCount } from './reefCounts';
import { isHiddenStranger, onHiddenStrangers } from './strangers';
import * as T3 from 'three';

// The shared parts (one connection per page, Hide / Mute, the look, the friend core) live in roomParty.ts, used by rooms too.
import type { RiderSpots } from '../graphics/rideSplash';
export { meRingOff } from './meRingFlag';
export { partyConnection, setHiddenFriends, setMutedFriends, hiddenFriends, mutedFriends, partyLook } from './roomParty';

/** activity: NOT_BUSY (-1) while playing, else the Activity code (lib/multiplayer/presence.ts townActivity); optional for old callers. */
export type LocalPoseSource = () => { x: number; y: number; z: number; facing: number; speed: number; mode: Mode;
  zone: Zone; warp: boolean; hidden: boolean; activity?: number; pitch?: number;
  /** Pose v1.3: the horizontal velocity (m/s) the sim moves me at (the pose tail's velocity; vertical comes from the y track). */
  vx?: number; vz?: number;
  /** The stadium seat I sit in (sent as the seated pose, multiplayer/protocol/seat.ts); null / absent = not seated. */
  seat?: LocalSeat | null; train?: LocalTrain | null };
export interface PartyRuntime { update(dt: number, nowMs: number, camera: THREE.Camera): void; dispose(): void;
  /** The friends' latest interpolated poses (read-only, reused objects): the emote button looks for a friend flying nearby.
   *  Friends inside a force field (busy / away) and friends indoors are NOT listed: nothing can emote at them or pick them. */
  friends(): Iterable<RemotePose>;
  /** The friends drawn on the island right now (active, not hidden by me, on the island not indoors, the friend layer shown): each with
   *  its member id and interpolated pose (reused objects). No allocation; pass a stable callback (the park pond's remote splashes). */
  eachDrawn(cb: (id: MemberId, p: RemotePose) => void): void;
  /** The island ball against busy friends' force fields: bounces it off (mutates `ball`) and shakes the dome. True on a hit. */
  ballVsFields(ball: FieldBall): boolean;
  /** True while the party draws the local player's colour ring (the island's own cream foot ring then stays hidden: one ring only). */
  readonly meRing: boolean;
  /** Friend bumps: the local player's cosmetic overlay this frame (Town applies it around renderer.render only); null when not drawn. */
  readonly localBump: LocalBump | null;
  /** Friends drawn on a scooter / bike / moped last frame (rideSplash.ts); null when no friend is drawn. */
  readonly riders: RiderSpots | null;
  /** Heat checks: friends drawn as rigs last frame, and rigs alive (the demote / re-admit leak counter). */
  readonly shown: number; readonly rigs: number;
  /** Checks (scripts/probe-mp-idle.cjs): the stranger layer's counts and the friend core's poses / ids. */
  debugDraw(): Record<string, unknown>;
  /** Tests / headless checks only: friends' emote state (remoteAvatars.debugEmotes). */
  debugEmotes(): { id: MemberId; emote: number; age: number; x: number; z: number; yaw: number }[];
  /** Relay v1.4 two-ball duets: a friend's avatar plays its half with `partner` (-1 = me) as `role` (remoteAvatars.duet). */
  duet(id: MemberId, partner: number, role: number, emote: number, seed: number): boolean;
  endDuet(id: MemberId): void;
  /** A friend's interpolated pose this frame (reused object; null when not drawn / unknown). */
  friendPose(id: MemberId): RemotePose | null;
  /** Hide friends' name labels near the townsperson whose tag shows (remoteAvatars.avoidLabelsNear); on=false clears it. */
  avoidLabelsNear(x: number, y: number, z: number, on: boolean): void;
  /** Tap on a player (remotePick.ts; allocates, on a tap only): who was drawn last frame, and that frame's camera. */
  tapSpots(): ReturnType<import('../graphics/remoteAvatars').RemoteAvatars['tapSpots']>;
  /** The nearest friend I may ask for a ball emote: active (not busy / away / indoors), on foot, not hidden or muted, within `range` m
   *  (and 4 m in height) of x, y, z; -1 = none. */
  nearestAskable(x: number, y: number, z: number, range: number): MemberId;
  /** A friend's shown name (typed first name, else the colour name). */
  nameOf(id: MemberId): string;
  /** My member id in the live party (null when not in one). */
  readonly you: MemberId | null;
  /** Live feel: the local ball for friends (relay v1.2; visual only on their side). state = BallState; metres. Call every frame:
   *  the connection throttles (state changes, a moving Free ball at most 10 Hz). */
  ball(state: BallState, x: number, y: number, z: number): void;
  /** Relay v1.6 (Cap.Hit): MY kicked ball at x, y, z moving vx, vz against my friends' drawn bodies (on foot, outside the force field,
   *  not hidden). A touch fast enough sends C.Hit (the shooter decides; the tumble plays on every screen only when S.Hit comes back) and
   *  returns true so the ball bounces off them like off a townsperson. False on an old relay (friends are then never knocked over). */
  ballVsFriends(x: number, y: number, z: number, vx: number, vz: number): boolean;
  /** Friends' drawn balls moving fast enough to knock a townsperson over (each screen knocks its OWN townspeople with them).
   *  cb gets the ball spot and its estimated velocity (from the interpolated samples). No allocation. */
  eachFastFriendBall(cb: (x: number, y: number, z: number, vx: number, vz: number) => void): void;
  /** Friends tumbling right now after a ball knock-over (tests / headless checks). */
  readonly tumbling: number;
  /** Shared reefs: while a room layer lives in this page (the dive room's reefParty.ts), the connection's beat and pagehide send ITS pose
   *  instead of the island's (the island loop is frozen under the water). null = back on the island: the next island pose is a Warp. */
  setRoomLayer(layer: { sendNow(): void } | null): void;
  /** Others counted at room `room`'s door hint right now (the dive prompt's "Dive in: 2 friends exploring"); 0 without a hint there. */
  roomCount(room: number): number;
  /** Hide the hint at room `room`'s door while something else says the same (the dive prompt's invite at a reef flag); -1 = none. */
  muteRoomHint(room: number): void }
/** A room door on the island (docs/multiplayer-rooms-design.md, owner decision 1): a small "3 in the Konbini" hint over it while party
 *  friends are in THAT room. Client-only, from the roster. */
export type RoomDoorHint = { room: number; x: number; y: number; z: number };

// Town helper: assembles the local pose from values Town already has, into one reused object (no allocation per call).
const SUMMIT = { x: 640, z: 130, r: 150 }, CAY = { x: 612, z: -160, r: 120 };
const localOut = { vx: 0, vz: 0, x: 0, y: 0, z: 0, facing: 0, speed: 0, mode: Mode.Idle as Mode, zone: Zone.Main as Zone, warp: false, hidden: false, activity: NOT_BUSY, pitch: 0, seat: null as LocalSeat | null, train: null as LocalTrain | null };
export function partyLocal(
  loc: { x: number; z: number }, root: { position: { y: number }; rotation: { y: number } }, vel: { x: number; z: number },
  ride: string, swimming: boolean, diving: boolean, hidden: boolean, activity = NOT_BUSY, pitch = 0, seat: LocalSeat | null = null,
  train: LocalTrain | null = null,
) {
  const o = localOut, speed = Math.hypot(vel.x, vel.z);
  o.x = loc.x; o.y = root.position.y; o.z = loc.z; o.facing = root.rotation.y; o.speed = speed; o.hidden = hidden; o.vx = vel.x; o.vz = vel.z;
  o.mode = diving ? Mode.Dive : swimming ? Mode.Swim : ride === 'scooter' ? Mode.Scooter : ride === 'bike' ? Mode.Bike
    : ride === 'moped' ? Mode.Moped : ride === 'jetpack' ? Mode.Jetpack : speed > 2.6 ? Mode.Run : speed > 0.15 ? Mode.Walk : Mode.Idle;
  const sx = loc.x - SUMMIT.x, sz = loc.z - SUMMIT.z, cx = loc.x - CAY.x, cz = loc.z - CAY.z;
  o.zone = swimming || diving ? Zone.Sea : sx * sx + sz * sz < SUMMIT.r * SUMMIT.r ? Zone.Summit : cx * cx + cz * cz < CAY.r * CAY.r ? Zone.Cay : Zone.Main;
  o.warp = false; o.activity = activity; o.pitch = pitch; o.seat = seat; o.train = train;
  if (seat || train) { o.mode = Mode.Idle; o.speed = 0; }
  return o;
}


const HINT_W = 320, HINT_H = 64, HINT_SCREEN = .16, HINT_RANGE = 120;
function hintTexture(text: string): T3.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = HINT_W; canvas.height = HINT_H; const g = canvas.getContext('2d');
  if (g && comicPlates()) { g.font = plateFont(26, 700); const w = Math.min(HINT_W - 10, g.measureText(text).width + 32); drawChip(g, {x: HINT_W / 2 - w / 2, y: 8, w, h: HINT_H - 18}, text, 26); }
  else if (g) {
    g.font = '700 26px system-ui, "Apple Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(HINT_W - 8, g.measureText(text).width + 32), x0 = HINT_W / 2 - w / 2;
    g.fillStyle = 'rgba(20,34,46,.78)'; g.beginPath(); if (g.roundRect) g.roundRect(x0, 8, w, HINT_H - 16, 22); else g.rect(x0, 8, w, HINT_H - 16); g.fill();
    g.fillStyle = '#ffffff'; g.fillText(text, HINT_W / 2, 33, HINT_W - 24);
  }
  const t = new T3.CanvasTexture(canvas); t.colorSpace = T3.SRGBColorSpace; return t;
}
/** The door hint's words: "3 in the Konbini" (pure, exported for tests). */
export function doorHintText(n: number, room: number): string {
  if (room === RoomCode.Arcade) return arcadeDoorHintText(n); // "2 in the Arcade" (the building's sign name)
  if (reefArea(room) > 0) return reefHintText(n); // "2 exploring" over a dive flag (shared reefs)
  return n > 0 ? `${n} ${DOOR_WORDS[room] ?? roomText(room).replace(/^In /, 'in ')}` : '';
}
/** Door hints that name the building as its sign does ("2 in the Museum"; the party list keeps "In the museum"). */
const DOOR_WORDS: Partial<Record<number, string>> = { [RoomCode.Museum]: 'in the Museum' };
/** Is this member counted at room `room`'s door? Their room pose says so, or (Arcade only) a LEGACY door pose: an old client in the
 *  Arcade sends Busy + Indoors + Activity.Arcade at the island door (lib/town/arcadeDoorHint.ts). */
export function atRoomDoor(m: { room: number; presence: string; activity: number }, room: number): boolean {
  return m.room === room || (room === RoomCode.Arcade && m.room < 0 && m.presence === 'indoors' && m.activity === Activity.Arcade);
}


export function createPartyRuntime(ctx: { scene: THREE.Scene; viewGate: { addUnitRoots(r: THREE.Object3D[]): void };
  local: LocalPoseSource; phone: boolean; reducedMotion: () => boolean;
  /** Pose v1.3: the local rig's stride phase (PlayerRig.gaitPhase) for the pose tail; absent = no gait sent. */
  gaitPhase?: () => number | undefined;
  /** Island Line riders (train Phase 3): put friend `id` riding seat code `code` into that moving seat (x, y, z, yaw); false = not drawn
   *  there (left seated = false). Returns 1 seated, 2 standing in the aisle (p.speed = their walking speed), 0 not drawn there.
   *  Called for every sampled riding friend, allocation-free. */
  trainSeat?: (id: MemberId, code: number, p: RemotePose) => number; // 0: not drawn there, 1: seated, 2: standing in the aisle, 3: on the roof
  /** The ground height under x, z (flying friends' plumes settle on it). */
  groundAt?: (x: number, z: number) => number;
  /** Dry land at x, z (the island's onLand): a remote's swim / dive pose is drawn only off land (a modified client cannot swim on a street). */
  landAt?: (x: number, z: number) => boolean;
  /** A friend's emote was shown (Town counts it; this file stays analytics-free, tests/mp-isolation.cjs). Never says which friend. */
  onEmoteSeen?: () => void;
  /** Any friend's emote arrived (my character glances at a friend who waves nearby). */
  onFriendEmote?: (id: MemberId) => void;
  /** Room doors for the "3 in the Konbini" hint (none = no hint). */
  doors?: readonly RoomDoorHint[];
  /** Relay v1.6: someone was knocked over by a friend's ball (S.Hit), already checked here: victim -1 = ME (Town plays the local tumble
   *  overlay; it still checks rides / Battery saver), else that friend (their avatar already tumbles). dir = the wire byte; x, y, z = the spot. */
  onKnock?: (victim: number, dir: number, x: number, y: number, z: number) => void }): PartyRuntime | null {
  if (!multiplayerEnabled()) return null;
  // The island keeps a friend's last ISLAND spot: a room pose (room-local x / z, design 2.2) is drawn as "indoors at their last island
  // spot", so they fade out where they went in (at the door) as today; a friend first heard inside a room stays roster-only here.
  const lastIsland = new Map<MemberId, number[]>(), door: PoseBody = [0, 0, 0, 0, 0, Mode.Busy, Zone.Indoors, 0];
  const ew = entryWarp(); // the first pose after a Welcome (back from a room page) warps, + one retry (design 2.2)
  const st = localPoseState();
  let meRingOn = false; // the party draws my colour ring (the island's cream foot ring then stays hidden)
  const hints: { d: RoomDoorHint; sprite: T3.Sprite; n: number }[] = [];
  let ready = false; // the core's first sync runs inside createFriendCore (before `avatars` below exists)
  const core = createFriendCore({ scene: ctx.scene, phone: ctx.phone, onEmoteSeen: ctx.onEmoteSeen, onFriendEmote: ctx.onFriendEmote, groundAt: ctx.groundAt, landAt: ctx.landAt,
    admit(id, b) {
      const room = roomOf(b);
      // (at the top of the water: a door pose below never gets a diver's depth, with Indoors it would read as a room)
      if (room < 0) { let k = lastIsland.get(id); if (!k) lastIsland.set(id, k = b.slice()); for (let i = 0; i < 8; i++) k[i] = b[i]; k[1] = seaTop(b[1], b[6]); return b; }
      const k = lastIsland.get(id);
      if (!k) return null;
      door[0] = k[0]; door[1] = k[1]; door[2] = k[2]; door[3] = k[3]; door[4] = roomActivity(room); door[5] = Mode.Busy; door[6] = Zone.Indoors; door[7] = b[7] & 2;
      return door;
    },
    onSync(live, welcome) {
      if (welcome) armEntryWarp(ew);
      if (!live) { st.lastX = st.lastZ = NaN; meRingOn = false; lastIsland.clear(); }
      // Bug sweep Oct 22: forget the island spot of a friend who left (ids are reused: a newcomer first heard in a room must not
      // fade in at the old friend's door).
      else if (ready) for (const id of Array.from(lastIsland.keys())) if (core.ids.indexOf(id) < 0) lastIsland.delete(id);
      syncHints();
    } });
  const { conn, avatars, poses, active, ids } = core;
  // QA Nov 14 2026: a stranger I hid (or reported) on the public island is out of everything here, not only the drawing: no ask card
  // offered to them, no splashes / ripples, no invisible ball or force field, and
  // (QA round 4) no count in the door hints ("2 players in the Arcade"). hiddenFriends() is the party's own list; strangers.ts
  // keeps the public one (ids are reused, so it counts only while this connection is a world).
  const hiddenNow = (id: MemberId) => hiddenFriends().has(id) || (conn.kind === 'world' && isHiddenStranger(id));
  // The labels are the only units the view gate can measure: register the LABEL group (each sprite sits at its friend). Registering the
  // whole root made the batch, the rings and the force fields units at the world origin, so the gate hid every friend whenever the
  // origin was off screen (found Oct 22 2026 with the presence check); the remote layer already culls itself per friend.
  ctx.viewGate.addUnitRoots([avatars.labels]);
  const body: PoseBody = [0, 0, 0, 0, 0, Mode.Idle, Zone.Main, 0];
  const ring = { x: 0, y: 0, z: 0, hex: '', mode: 0, pitch: 0, yaw: 0, off: false };
  let drawnLast = false; // the friend layer drew something last frame
  let jumpX = NaN, jumpZ = NaN; // the local spot last frame: a teleport sends Warp (presence.ts islandJump)
  let lastUpdateAt = -1e12;
  // Door hints: one screen-sized sprite per door, its texture redrawn only when that room's count changes (store emits on room flips).
  function syncHints() {
    if (!ready || !ctx.doors?.length) return;
    const s = partyStore.get(), live = s.status === 'live' || s.status === 'reconnecting';
    for (let i = 0; i < ctx.doors.length; i++) {
      const d = ctx.doors[i];
      let h = hints[i];
      if (!h) { const sp = new T3.Sprite(new T3.SpriteMaterial({ toneMapped: !comicPlates(), transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false })); sp.renderOrder = 4; sp.scale.set(HINT_SCREEN, HINT_SCREEN * HINT_H / HINT_W, 1); sp.position.set(d.x, d.y, d.z); sp.visible = false; sp.raycast = () => {}; sp.name = 'party-door-hint'; avatars.root.add(sp); h = hints[i] = { d, sprite: sp, n: 0 }; }
      let n = 0;
      if (live) for (const m of s.members) if (m.id !== s.you && atRoomDoor(m, d.room) && !hiddenNow(m.id)) n++;
      // A dive flag on the public island: strangers in a reef are not in my roster (the relay hides them), so take the relay's count
      // (Cap.Reef, S.Reef: others only, me left out) when larger; 0 from a party or an older relay leaves the roster count.
      if (live && reefArea(d.room) > 0) n = reefFlagCount(n, reefCounts.get(d.room));
      if (n !== h.n) {
        h.n = n; const mat = h.sprite.material as T3.SpriteMaterial; mat.map?.dispose(); mat.map = n > 0 ? hintTexture(doorHintText(n, d.room)) : null; mat.needsUpdate = true;
        h.sprite.userData.text = doorHintText(n, d.room);
      }
      h.sprite.visible = n > 0;
    }
  }
  ready = true;
  syncHints();

  // Ball knock-overs (relay v1.6, Cap.Hit; lib/town/ballKnock.ts). The shooter's gate mirrors the relay's cooldowns; friends' balls are
  // tracked (last sample -> velocity) so every screen can knock its own townspeople with them.
  const gate = createKnockGate();
  type BallTrack = { x: number; y: number; z: number; vx: number; vz: number; ok: boolean; fast: boolean };
  const tracks = new Map<MemberId, BallTrack>();
  let trackDt = 0;
  const liftBall = (b: { state: number; x: number; y: number; z: number }) => { if (b.state !== BallState.None) b.y += wireLift(b.x, b.z); }; // sampled anew each frame
  const track = (b: { state: number; x: number; y: number; z: number }, id: MemberId) => {
    let q = tracks.get(id);
    if (!q) { q = { x: 0, y: 0, z: 0, vx: 0, vz: 0, ok: false, fast: false }; tracks.set(id, q); }
    if (b.state !== BallState.Free || hiddenNow(id)) { q.ok = false; q.fast = false; return; }
    if (q.ok && trackDt > 0) { q.vx = (b.x - q.x) / trackDt; q.vz = (b.z - q.z) / trackDt; q.fast = fastBall(q.vx, q.vz); } else q.fast = false;
    q.x = b.x; q.y = b.y; q.z = b.z; q.ok = true;
  };
  const offHit = conn.onMessage((m) => {
    if (m[0] !== S.Hit || !core.live) return;
    const victim = m[2], d = m[3];
    if (victim === core.you) {
      const l = ctx.local();
      if ((l.activity ?? NOT_BUSY) >= 0 || l.seat || !knockable(l.mode, l.zone, l.hidden ? PoseFlag.Hidden : 0)) return; // busy / riding / swimming / seated now
      ctx.onKnock?.(-1, d, l.x, l.y, l.z); return;
    }
    const p = poses.get(victim);
    if (!p || p.seated || hiddenFriends().has(victim) || shielded(presenceOf(p.mode, p.zone, p.flags ?? 0)) || !knockable(p.mode, p.zone, p.flags ?? 0)) return;
    if (avatars.tumble(victim, byteToDir(d), ctx.reducedMotion())) ctx.onKnock?.(victim, d, p.x, p.y, p.z);
  });
  const offFilters = onFriendFilters(syncHints), offStrangers = onHiddenStrangers(syncHints); // a Hide / Report recounts the door hints
  const offReef = reefCounts.subscribe(syncHints); // the relay's reef counts (S.Reef, at most 1/s and only on a change) redraw the flag hints

  // Me while the island loop sleeps (Settings, map, a waiting quiz) or the page is leaving for a room: the frame loop is not running,
  // so the connection's own 5 s beat tick (no new timer) and pagehide send the Busy / Indoors pose. The connection's delta check sends
  // nothing when it did not change, and then the beat itself keeps the slot alive. (The loop also runs one frame after a menu opens.)
  const wireY = (l: ReturnType<LocalPoseSource>) => l.zone === Zone.Indoors ? l.y : l.y - wireLift(l.x, l.z);
  function fill(nowMs: number, l: ReturnType<LocalPoseSource>): PoseBody {
    fillLocalBody(st, l, body, wireLift); // the wire speaks the old island's heights (wireHeight.ts)
    if (entryWarpDue(ew, nowMs)) body[7] |= 1;
    return body;
  }
  // Pose v1.3 (Cap.Anim): the tail for the pose just filled, or null (busy / seated / on a train / indoors: the body is frozen or coded).
  // The vertical velocity is tracked from the drawn y every frame (sendLocal runs every frame); nothing allocates.
  const extBuf: number[] = new Array(POSE_EXT_LEN).fill(0);
  let tailY = NaN, tailAt = 0, tailVy = 0;
  function tail(nowMs: number, l: ReturnType<LocalPoseSource>): number[] | null {
    const dt = (nowMs - tailAt) / 1000, y = wireY(l);
    if (tailY === tailY && dt > 0 && dt < 0.25) tailVy += ((y - tailY) / dt - tailVy) * Math.min(1, dt * 20); else tailVy = 0;
    tailY = y; tailAt = nowMs;
    if (!conn.anim || body[5] === Mode.Busy || body[6] === Zone.Indoors || l.seat || l.train || (body[7] & 1)) return null;
    const foot = body[5] === Mode.Walk || body[5] === Mode.Run || body[5] === Mode.Idle;
    return encodeExt(localAnimOf(l.facing, l.pitch ?? 0, l.vx ?? 0, tailVy, l.vz ?? 0, ctx.gaitPhase?.(), foot), extBuf);
  }
  let mutedHint = -1; // a door hint hidden while the dive prompt's invite says the same
  let roomLayer: { sendNow(): void } | null = null; // shared reefs: the dive room's layer owns the pose meanwhile
  function sendLocal(nowMs: number) {
    if (conn.status !== 'live') return;
    if (roomLayer) { roomLayer.sendNow(); return; }
    const l = ctx.local();
    const b = fill(nowMs, l);
    conn.sendPose(b, nowMs, tail(nowMs, l));
  }
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  conn.onBeforeBeat(() => { if (core.live && now() - lastUpdateAt > SLEEP_SAMPLE_MS) sendLocal(now()); });
  const onPageHide = () => { if (core.live) sendLocal(now()); };
  if (typeof window !== 'undefined') window.addEventListener('pagehide', onPageHide);
  // eachDrawn's one forEach callback (no closure per call).
  let drawnCb: ((id: MemberId, p: RemotePose) => void) | null = null, drawnHid: ReadonlySet<number> = hiddenFriends();
  let drawnWorld = false;
  // One sample adapter (no closure per frame): stadium seats first, then Island Line riders (drawn seated in their moving seat).
  /** Somebody deep in the big sea (the relay tells the depth): the island's water is not see-through that far down, and a swimmer at the top was somebody who was not there when you swam to them (owner, Dec 29 2026).
   *  So no body: their name stands over the spot and says that they dive; you see them when you dive. It goes as the water clears on your way down, for then their own body shows (lib/under/pals.ts). */
  const adaptFriend = (id: MemberId, p: RemotePose) => { if (p.zone !== Zone.Indoors) p.y += wireLift(p.x, p.z); seatFriend(id, p); p.say = ''; p.sit = null; if ((p.sunk = p.zone === Zone.Sea && p.y < SEA_DEEP_Y / 10)) { p.y = SEA_TOP_Y / 10; p.mode = Mode.Dive; p.flags = 0; p.say = DIVING; p.fade *= 1 - clearSea.k; } else elsewhere.f?.(id, p); const code = p.train ?? -1; if (code >= 0) { const r = ctx.trainSeat?.(id, code, p) ?? 0; if (r === 1) { p.seated = true; p.fade = 1; } else if (r === 2 || r === 3) { p.seated = false; p.fade = 1; } else p.train = -1; p.roof = r === 3; } else p.roof = false; };
  const eachDrawnOne = (p: RemotePose, id: MemberId) => { if (drawnCb && p.zone !== Zone.Indoors && !drawnHid.has(id) && !(drawnWorld && isHiddenStranger(id))) drawnCb(id, p); };

  return {
    get meRing() { return meRingOn; },
    get localBump() { return core.live && meRingOn ? avatars.localBump : null; },
    get riders() { return core.live && avatars.root.visible && avatars.riders.n > 0 ? avatars.riders : null; },
    get shown() { return avatars.shown; },
    debugDraw() { return { ...avatars.debugPublic(), poses: core.poses.size, ids: core.ids.length, live: core.live }; },
    get rigs() { return avatars.rigs; },
    get tumbling() { return avatars.tumbling; },
    setRoomLayer(layer) {
      if (layer === roomLayer) return;
      const back = roomLayer !== null && layer === null;
      roomLayer = layer;
      if (back) { armEntryWarp(ew); jumpX = jumpZ = NaN; } // reef -> island is a jump: Warp (+ the retry), as after a room page
    },
    roomCount(room) { for (const h of hints) if (h.d.room === room) return h.n; return 0; },
    muteRoomHint(room) { mutedHint = room; },
    debugEmotes: () => avatars.debugEmotes(),
    duet: (id, partner, role, emote, seed) => avatars.duet(id, partner, role, emote, seed),
    endDuet: (id) => avatars.endDuet(id),
    friendPose: (id) => poses.get(id) ?? null,
    avoidLabelsNear: (x, y, z, on) => avatars.avoidLabelsNear(x, y, z, on),
    tapSpots: () => avatars.tapSpots(),
    get you() { return core.you; },
    nearestAskable(x, y, z, range) {
      let best = -1, bd = range * range;
      const mut = mutedFriends();
      active.forEach((p, id) => {
        if (hiddenNow(id) || mut.has(id) || p.seated || !(p.mode === Mode.Walk || p.mode === Mode.Run || p.mode === Mode.Idle) || Math.abs(p.y - y) > 4) return;
        const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
        if (d <= bd) { bd = d; best = id; }
      });
      return best;
    },
    nameOf(id) { const m = partyStore.get().members.find((q) => q.id === id); return m ? displayName(m) : 'Your friend'; },
    friends: () => active.values(),
    eachDrawn(cb) {
      if (!core.live || !avatars.root.visible || !active.size) return;
      drawnCb = cb; drawnHid = hiddenFriends(); drawnWorld = conn.kind === 'world'; active.forEach(eachDrawnOne); drawnCb = null;
    },
    ball(state, x, y, z) {
      if (!core.live || conn.status !== 'live') return;
      conn.sendBall(state, x, y - wireLift(x, z), z, now());
    },
    ballVsFriends(x, y, z, vx, vz) {
      if (!core.live || conn.status !== 'live' || !(conn.caps & Cap.Hit) || !fastBall(vx, vz)) return false;
      const hid = hiddenFriends(), t = now();
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i], p = poses.get(id);
        if (!p || p.fade < .99 || p.seated || hid.has(id) || !knockable(p.mode, p.zone, p.flags ?? 0) || !ballTouches(x, y, z, p.x, p.y, p.z)) continue;
        if (!gate.allow(id, t)) return true; // just knocked over: the ball still bounces off them, nothing is sent
        if (!conn.sendHit(id, dirToByte(vx, vz))) return false;
        gate.note(id, t); return true;
      }
      return false;
    },
    eachFastFriendBall(cb) {
      if (!core.live) return;
      tracks.forEach((q) => { if (q.fast) cb(q.x, q.y, q.z, q.vx, q.vz); });
    },
    ballVsFields(ball) {
      if (!core.live) return false;
      let hit = false;
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i], p = poses.get(id);
        if (!p || p.zone === Zone.Indoors || hiddenNow(id) || !shielded(presenceOf(p.mode, p.zone, p.flags ?? 0))) continue;
        if (bounceOffField(ball, p.x, p.y + 1.0, p.z)) { avatars.bumpField(id, fieldHit.nx, fieldHit.ny, fieldHit.nz); hit = true; }
      }
      return hit;
    },
    update(dt, nowMs, camera) {
      const live = core.live, meHex = core.meHex;
      // The party is over (or never started): draw one last EMPTY frame so the colour ring and every friend layer disappear at once,
      // then sleep (the instanced ring mesh keeps its last count until it is told to draw nothing). Ghost (owner, Oct 23 2026): the
      // plume particles, bump bursts and field pops fade over LATER frames, so one frame froze a flying friend's plume on screen for good
      // (jets live 24 after the host ended): that frame flushes them (reduced = no fade) and the whole friend layer is then hidden.
      // Public island ("Just me"): strangers fade out over ~1 s (remoteAvatars keeps them as leaving entries), so keep drawing until
      // the fade ends, then the flush below hides the layer and the bridge sleeps again. Reduced motion: vanish at once, as before.
      if (!live && drawnLast && avatars.fading && !ctx.reducedMotion()) { avatars.root.visible = true; avatars.update(dt, poses, camera, false, null); return; }
      if (!live) { if (drawnLast) { drawnLast = false; avatars.root.visible = true; avatars.update(dt, poses, camera, true, null); } avatars.root.visible = false; beginSeatFrame(); return; }
      drawnLast = true;
      // Friends: sample the interpolators into preallocated poses (friends() lists the 'active' ones).
      beginSeatFrame(nowMs, core.you); core.sample(nowMs, adaptFriend); // stadium seats: seated friends snap onto (and take) their seat; train riders sit in their moving seat
      if (core.balls.size) { core.balls.forEach(liftBall); trackDt = dt; core.balls.forEach(track); }
      // Me: my own colour ring only while the party is live (a kid sees which colour they are).
      const l = ctx.local();
      if (jumpX === jumpX && islandJump(jumpX, jumpZ, l.x, l.z, dt)) armEntryWarp(ew);
      jumpX = l.x; jumpZ = l.z;
      // While I am busy (a lesson's learning view, a quiz, a menu) the island's people are hidden (islandNpcs does the same): so are my
      // friends and my own ring; the friend layer skips its whole update (no posing work behind the lesson).
      const busyMe = (l.activity ?? NOT_BUSY) >= 0;
      avatars.root.visible = !busyMe;
      if (busyMe) meRingOn = false;
      if (!busyMe) {
        const showRing = conn.status === 'live' && meHex !== '' && !l.hidden && l.zone !== Zone.Indoors;
        meRingOn = showRing;
        if (showRing) { ring.x = l.x; ring.y = l.y; ring.z = l.z; ring.hex = meHex; ring.mode = l.mode; ring.pitch = l.pitch ?? 0; ring.yaw = l.facing; ring.off = meRingOff.on; }
        avatars.update(dt, poses, camera, ctx.reducedMotion(), showRing ? ring : null, core.balls);
        if (hints.length) for (const h of hints) if (h.n > 0) { const dx = h.d.x - camera.position.x, dz = h.d.z - camera.position.z; h.sprite.visible = h.d.room !== mutedHint && dx * dx + dz * dz < HINT_RANGE * HINT_RANGE; }
      }
      // Me: one pose per frame into the connection, which applies the 5 Hz / 1 Hz throttle and delta suppression.
      lastUpdateAt = nowMs;
      if (conn.status === 'live') conn.sendPose(fill(nowMs, l), nowMs);
    },
    dispose() {
      for (const h of hints) { const m = h.sprite.material as T3.SpriteMaterial; m.map?.dispose(); m.dispose(); }
      offFilters(); offStrangers(); offReef(); offHit(); clearRemoteSeats(); core.dispose(); lastIsland.clear(); tracks.clear();
      conn.onBeforeBeat(null); if (typeof window !== 'undefined') window.removeEventListener('pagehide', onPageHide);
    },
  };
}
