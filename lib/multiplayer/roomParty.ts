// The party friend layer, shared by the island (townBridge.ts createPartyRuntime) and every room page (createRoomParty below):
// docs/multiplayer-rooms-design.md 3.2. One connection per page, the store, the interpolators, Hide / Mute and ONE remote avatar
// layer (createRemoteAvatars: one batch of 8, one instanced ring, labels <= 8, remoteCap 5/5/3/1/0, Battery saver 0) live in
// createFriendCore; the island adds its zones, view gate and ball fields, a room adds its room filter, wake rule and room pose.
// No analytics imports (tests/mp-isolation.cjs): counts leave through callbacks only. No timers or loops of its own: the room's
// frame loop calls update(), the connection's 5 s beat carries the pose while that loop sleeps.
import type * as THREE from 'three';
import { BallState, Mode, S, Zone, presenceOf, reefArea, roomLocalY, roomOf, shielded, type Kit, type Look, type MemberId, type PoseBody } from '../../multiplayer/protocol';
import { emoteSeconds } from '../town/emoteReact';
import { createRemoteAvatars, remoteCap, type RemoteAvatars, type RemoteBall } from '../graphics/remoteAvatars';
import { batterySaverOn, type HeatTier } from '../graphics/heatTier';
import { loadCustomization } from '../town/customization';
import { multiplayerEnabled } from './config';
import { createPartyConnection, type PartyConnection } from './connection';
import { bindConnection, onBalls, onPoses } from './index';
import { liveClock } from './liveClock';
import { createInterp, seedable, type Interp, type RemotePose } from './interp';
import { lookToWire } from './look';
import { armEntryWarp, fillRoomBody, roomPoseState, type RoomLocal } from './presence';
import { displayName, partyStore } from './store';
import { attachWorldConnection } from './publicWorld';
import { hiddenStrangers, onHiddenStrangers } from './strangers';
import { memoPoses, startPoseMemo } from './poseMemo';
/** For a layer that is made late and loaded late (the sea): through here, so that the memo stays in one part with this file. */
export { memoPoses };

// One connection per page, shared by the page's friend layer and its party UI (PartyHost on the island, RoomPartyChip in rooms).
let shared: PartyConnection | null = null;
let unbind: (() => void) | null = null;
export function partyConnection(): PartyConnection {
  if (!shared) { shared = createPartyConnection(); unbind = bindConnection(shared); attachWorldConnection(shared); startPoseMemo(shared); }
  return shared;
}
// Local Hide / Mute choices from the party sheet (PartyHost) or the room roster. Module-level so a layer created later still applies them.
let hiddenIds: ReadonlySet<MemberId> = new Set();
let mutedIds: ReadonlySet<MemberId> = new Set();
const filterSubs = new Set<() => void>();
export function setHiddenFriends(ids: ReadonlySet<MemberId>): void { hiddenIds = ids; for (const f of Array.from(filterSubs)) f(); }
export function setMutedFriends(ids: ReadonlySet<MemberId>): void { mutedIds = ids; for (const f of Array.from(filterSubs)) f(); }
export function hiddenFriends(): ReadonlySet<MemberId> { return hiddenIds; }
/** Multiplayer slice 2 (lib/multiplayer/matchLink.ts): friends playing MY live match are drawn on their slot rig in the match, so their
 *  island avatar is hidden meanwhile (not a user choice: hiddenFriends() stays the party sheet's Hide list). */
let matchIds: ReadonlySet<MemberId> = new Set();
export function setMatchFriends(ids: ReadonlySet<MemberId>): void { matchIds = ids; for (const f of Array.from(filterSubs)) f(); }
/** The moment the big sea's picture and the island's are one (lib/under/isleRoom.ts: you go down or come up), 0..1: how clear the top of the water is. For the island a friend
 *  deep below is a swimmer over the spot (townBridge.ts admit); that one goes as the water clears, for then their own body shows through it: one friend, not two. */
export const clearSea = { k: 0 };
/** Whom the island draws in another place than the wire says: who surfs sits on a board in the water (lib/surf/pointSurfers.ts sets it; it rewrites the sampled pose). */
export const elsewhere: { f: ((id: MemberId, p: RemotePose) => void) | null } = { f: null };
/** Hide / Mute changed (the island's door hints recount). */
export function onFriendFilters(fn: () => void): () => void { filterSubs.add(fn); return () => { filterSubs.delete(fn); }; }
export function mutedFriends(): ReadonlySet<MemberId> { return mutedIds; }
/** The local player's look on the wire (what PartyHost passes to join, and what a room page resumes with). */
export function partyLook(): Look { return lookToWire(loadCustomization()); }

/** The frame loop counts as asleep (Settings, map, a covered room) after this long without update(): the beat tick samples the pose then. */
export const SLEEP_SAMPLE_MS = 500;

// ---- the shared core -------------------------------------------------------------------------------------------------------
export interface FriendCore {
  readonly conn: PartyConnection;
  readonly avatars: RemoteAvatars;
  readonly interp: Interp;
  /** Sampled friends (preallocated poses), what avatars.update draws. */
  readonly poses: Map<MemberId, RemotePose>;
  /** Live feel: friends' sampled balls (state None = no ball), on the same timeline as their poses. Relay v1.2 only. */
  readonly balls: Map<MemberId, RemoteBall>;
  /** Friends outside any force field (what friends() / friendsHere() list). */
  readonly active: Map<MemberId, RemotePose>;
  readonly ids: MemberId[];
  readonly live: boolean;
  readonly you: MemberId | null;
  /** My colour (hex) while in a party, '' otherwise. */
  readonly meHex: string;
  /** Samples every known friend's interpolator into its pose; `adapt` may rewrite a sampled pose (rooms: room-local y, speed). */
  sample(nowMs: number, adapt?: (id: MemberId, p: RemotePose) => void): void;
  dispose(): void;
}
/** What the core asks of whoever draws the friends (createRemoteAvatars on land; the sea's own layer, lib/under/pals.ts). */
export type FriendLayer = Pick<RemoteAvatars, 'upsert' | 'setKit' | 'remove' | 'emote' | 'setHidden' | 'setMuted' | 'setEmoteLag' | 'dispose'>;
export function createFriendCore(ctx: {
  scene: THREE.Scene; phone: boolean; fieldScale?: number;
  /** Another drawing layer in place of createRemoteAvatars (the sea); `avatars` is that layer then. */
  layer?: () => FriendLayer;
  /** Rigs drawn at once by heat tier (default remoteCap; Battery saver always 0). A shared reef passes reefCap (3 on phones). */
  cap?: (tier: HeatTier, phone: boolean) => number;
  /** Names keep a constant screen size up close (remoteAvatars closeLabels; the dive room's near camera). */
  closeLabels?: boolean;
  /** The island's ground height under x, z (where a flying friend's plume settles). */
  groundAt?: (x: number, z: number) => number;
  /** Dry land at x, z (the island's onLand): a remote's swim / dive pose is drawn only off land (a modified client cannot swim on a street). */
  landAt?: (x: number, z: number) => boolean;
  /** A friend's emote was shown (the page counts it; this file stays analytics-free, tests/mp-isolation.cjs). Never says which friend. */
  onEmoteSeen?: () => void;
  /** Any friend's emote arrived (rooms: wake when the sender is here). */
  onFriendEmote?: (id: MemberId) => void;
  /** Which poses reach the interpolators: the body to push (may be a rewritten scratch copy), or null to keep that friend roster-only. */
  admit: (id: MemberId, body: PoseBody, recvMs: number) => PoseBody | null;
  /** After every store sync (membership / status / emotes changed). `welcome` = the status just turned live (a Welcome). */
  onSync?: (live: boolean, welcome: boolean) => void;
}): FriendCore {
  const conn = partyConnection();
  const avatars = ctx.layer ? ctx.layer() as RemoteAvatars : createRemoteAvatars(ctx.scene, { phone: ctx.phone, maxFor: (tier, phone) => (batterySaverOn() ? 0 : ctx.cap ? ctx.cap(tier, phone) : remoteCap(tier, phone, false)), fieldScale: ctx.fieldScale, groundAt: ctx.groundAt, landAt: ctx.landAt, closeLabels: ctx.closeLabels });
  const interp = createInterp();
  // Friends' balls ride their own interpolators (the ball state in the mode slot), sampled at the same render time as the bodies,
  // so a shot leaves the friend's foot when their kick plays here.
  const ballInterp = createInterp();
  const balls = new Map<MemberId, RemoteBall>();
  const ballBody: PoseBody = [0, 0, 0, 0, 0, Mode.Walk, Zone.Main, 0], ballScratch: RemotePose = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, mode: Mode.Walk, zone: Zone.Main, fade: 1 };
  const poses = new Map<MemberId, RemotePose>();
  const spare = new Map<MemberId, RemotePose>(); // one preallocated pose per known friend
  const active = new Map<MemberId, RemotePose>();
  const known = new Set<MemberId>();
  const ids: MemberId[] = [];
  // Relay v1.7 (Cap.Kit): friends' worn Kit Shop gear from S.Kit (may arrive before the roster lists them); applied on arrival and on sync.
  const kits = new Map<MemberId, Kit | null>();
  let live = false, you: MemberId | null = null, meHex = '', lastEmoteAt = -1, wasLive = false;

  // Membership / status / emotes change rarely: sync here, never per frame.
  function sync() {
    const s = partyStore.get();
    you = s.you;
    live = s.status === 'live' || s.status === 'reconnecting';
    const welcome = s.status === 'live' && !wasLive;
    wasLive = s.status === 'live';
    const want = live ? s.members : [];
    known.clear();
    meHex = '';
    for (const m of want) {
      if (m.id === s.you) { meHex = m.colourHex; continue; } // the Welcome roster includes the local player
      known.add(m.id);
      if (!spare.has(m.id)) { spare.set(m.id, { x: 0, y: 0, z: 0, yaw: 0, speed: 0, mode: Mode.Idle, zone: Zone.Main, fade: 1 }); ids.push(m.id); }
      // Label: the typed first name if set, else the made-up colour name.
      avatars.upsert(m.id, m.look, displayName(m), { hex: m.colourHex });
      avatars.setKit(m.id, kits.get(m.id) ?? null); // a no-op unless it changed
    }
    if (!live) kits.clear();
    else if (kits.size > want.length) for (const id of Array.from(kits.keys())) if (!want.some((m) => m.id === id)) kits.delete(id);
    for (let i = ids.length - 1; i >= 0; i--) {
      const id = ids[i];
      if (known.has(id)) continue;
      avatars.remove(id); interp.drop(id); ballInterp.drop(id); balls.delete(id); poses.delete(id); active.delete(id); spare.delete(id); ids.splice(i, 1);
    }
    const e = s.lastEmote;
    if (e && e.at !== lastEmoteAt) { lastEmoteAt = e.at; if (e.id !== s.you && avatars.emote(e.id, e.emote)) ctx.onEmoteSeen?.(); if (e.id !== s.you) ctx.onFriendEmote?.(e.id); }
    ctx.onSync?.(live, welcome);
  }
  // Public island: strangers hidden or reported (strangers.ts, this page session) are hidden too, only while in a world.
  const applyFilters = () => {
    const extra = conn.kind === 'world' ? hiddenStrangers() : null;
    if (matchIds.size || (extra && extra.size)) avatars.setHidden(new Set([...Array.from(hiddenIds), ...Array.from(matchIds), ...(extra ? Array.from(extra) : [])]));
    else avatars.setHidden(hiddenIds);
    avatars.setMuted(mutedIds);
  };
  filterSubs.add(applyFilters);
  const offStrangers = onHiddenStrangers(applyFilters);
  let lastKind = conn.kind;
  const offKind = typeof conn.onStatus !== 'function' ? () => {} : conn.onStatus(() => { if (conn.kind !== lastKind) { lastKind = conn.kind; applyFilters(); } });
  const offStore = partyStore.subscribe(sync);
  const offPoses = onPoses((id, b, recvMs, ext, ageMs) => {
    if (id === you || !known.has(id)) return;
    const body = ctx.admit(id, b, recvMs);
    if (body) interp.push(id, body, recvMs, body === b ? ext : null, ageMs); // pose v1.3 tail (an admitted room pose re-mapped to the island: none)
  });
  const offBalls = onBalls((id, state, x, y, z, tMs) => {
    if (id === you || !known.has(id)) return;
    ballBody[0] = Math.round(x * 10); ballBody[1] = Math.round(y * 10); ballBody[2] = Math.round(z * 10); ballBody[5] = state as PoseBody[5];
    ballInterp.push(id, ballBody, tMs);
  });
  // A friend who stands still never sends a pose: the Welcome / Joined roster carries everyone's last pose, so seed the interpolators
  // from it (a still friend already in the room shows at once instead of on their first step).
  const offSeed = conn.onMessage((m) => {
    if (m[0] === S.Kit) { if (m[1] !== you) { kits.set(m[1], m[2]); if (known.has(m[1])) avatars.setKit(m[1], m[2]); } return; }
    if (m[0] !== S.Welcome && m[0] !== S.Joined) return;
    const list = m[0] === S.Welcome ? m[7] : [m[1]], t = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const info of list) {
      const pose = info[4];
      if (!pose || info[0] === you || !known.has(info[0])) continue;
      if (!seedable(pose)) continue; // a moving roster pose has no timestamp: wait for the first stamped snapshot (interp.ts seedable)
      const b = ctx.admit(info[0], pose.slice() as PoseBody, t);
      if (b) interp.push(info[0], b, t);
    }
  });
  sync();
  applyFilters();

  return {
    conn, avatars, interp, poses, active, ids, balls,
    get live() { return live; },
    get you() { return you; },
    get meHex() { return meHex; },
    sample(nowMs, adapt) {
      const delay = liveClock.delay(nowMs);
      interp.setDelay(delay); ballInterp.setDelay(delay);
      avatars.setEmoteLag?.(liveClock.live ? delay / 1000 : 0); // pose v1.3: a friend's emote starts where their body is drawn
      for (let i = 0; i < ids.length; i++) {
        const id = ids[i], p = spare.get(id)!;
        if (interp.sample(id, nowMs, p)) {
          if (adapt) adapt(id, p);
          if (!poses.has(id)) poses.set(id, p);
          if (presenceOf(p.mode, p.zone, p.flags ?? 0) === 'active') { if (!active.has(id)) active.set(id, p); } else if (active.has(id)) active.delete(id);
        } else if (poses.has(id)) { poses.delete(id); active.delete(id); }
        if (ballInterp.sample(id, nowMs, ballScratch) && ballScratch.mode !== BallState.None) {
          let b = balls.get(id);
          if (!b) { b = { state: 0, x: 0, y: 0, z: 0 }; balls.set(id, b); }
          b.state = ballScratch.mode; b.x = ballScratch.x; b.y = ballScratch.y; b.z = ballScratch.z;
        } else if (balls.has(id)) balls.get(id)!.state = BallState.None;
      }
    },
    dispose() {
      offStore(); offPoses(); offBalls(); offSeed(); offStrangers(); offKind(); filterSubs.delete(applyFilters); avatars.dispose(); kits.clear(); poses.clear(); balls.clear(); active.clear(); spare.clear(); ids.length = 0; known.clear();
      // The shared connection (and its binding) belongs to the page: it closes on unload and via leave().
      void unbind;
    },
  };
}

// ---- rooms ---------------------------------------------------------------------------------------------------------------
/** Room-only: how long the loop keeps running after the last same-room pose CHANGE (the interpolators render 250 ms in the past). */
export const ROOM_SETTLE_MS = 250 + 300;
/** Seconds a friend's emote keeps a room awake (the longest wire emote, Pass it). */
export const ROOM_EMOTE_AWAKE_S = Math.max(emoteSeconds(6), 4.5);
/** Force field obstacle radius (m) around a busy friend in a room (design 3.4): walking into it nudges you out. */
export const ROOM_FIELD_R = 0.6;
/** Rooms draw the dome at ~0.8 m instead of the island's 1.15 m (small rooms, aisles). */
export const ROOM_FIELD_SCALE = 0.8 / 1.15;
/** Walk-cycle speed by mode (the speed byte is the room code in a room pose, design 2.2). */
const MODE_SPEED: Partial<Record<number, number>> = { [Mode.Walk]: 2, [Mode.Run]: 4.2 };
/** Shared reefs (Phase 5): friends drawn as rigs in the dive room. Phones and heat tier 2+ draw the nearest REEF_PHONE_CAP (the dive
 *  room is the heaviest water scene); desktop keeps remoteCap's 5; Battery saver 0 (createFriendCore). The rest: ring + label only. */
export const REEF_PHONE_CAP = 3;
export function reefCap(tier: number, phone: boolean): number {
  const base = remoteCap(tier as HeatTier, phone, false);
  return phone || tier >= 2 ? Math.min(REEF_PHONE_CAP, base) : base;
}
/** A diver's stroke speed (m/s) from the interpolated position delta, smoothed (the speed byte carries the room code). Pure. */
export function diveSpeedFrom(prev: { x: number; y: number; z: number; v: number; has: boolean }, x: number, y: number, z: number, dt: number): number {
  if (!prev.has || !(dt > 0)) { prev.has = true; prev.x = x; prev.y = y; prev.z = z; prev.v = 0; return 0; }
  const d = Math.hypot(x - prev.x, y - prev.y, z - prev.z), raw = Math.min(8, d / Math.max(dt, 1 / 120)), k = 1 - Math.exp(-dt * 8);
  prev.v += (raw - prev.v) * k; prev.x = x; prev.y = y; prev.z = z;
  return prev.v;
}

export interface RoomParty {
  /** Call once per room frame (dt s, nowMs = performance.now(), the room camera). `hideFriends`: the room's own camera is zoomed onto a
   *  shelf / exhibit (the local player is hidden there too). Returns true while friends still move / fade / emote: keep frames. */
  update(dt: number, nowMs: number, camera: THREE.Camera, hideFriends?: boolean): boolean;
  /** Friends in THIS room outside a force field (friend-pair emotes pick from these only). Reused objects. */
  friendsHere(): Iterable<RemotePose>;
  /** The nearest friend here within `maxM` (a high five turns to face them), or null. */
  nearestFriend(x: number, z: number, maxM: number): RemotePose | null;
  /** Busy friends' force fields as obstacles: pushes `p` (room-local) out of every field (+ radius r). True when it moved. */
  pushOut(p: { x: number; z: number }, r: number): boolean;
  /** Sends an emote to the party (rate limits as on the island); false when not sent (not live, away, too soon). */
  sendEmote(e: number): boolean;
  /** Sends the local room pose now (a busy flag flipped while the room's loop is stopped: a game replaced the Arcade hub, an overlay
   *  covers it). The connection's delta check drops it when nothing changed; otherwise the 5 s beat would carry it late. */
  sendNow(): void;
  /** The next pose is a Warp (+ one retry 5.5 s later, as after a Welcome): the local player jumps (the Arcade: hub spot <-> the
   *  cabinet of a running game); without it the relay drops the jump as too fast and friends keep the old spot. */
  warpNext(): void;
  /** True while the party draws the local player's colour ring (the room's own foot disc then hides: one ring only). */
  readonly meRing: boolean;
  readonly room: number;
  /** Friends drawn as rigs last frame (heat checks). */
  readonly shown: number;
  /** Rigs alive (heat checks: the demote / re-admit leak counter). */
  readonly rigs: number;
  /** Check hook (scripts/check-mp-rooms.cjs; allocates, never per frame): every sampled friend with its drawn presence. */
  debugFriends(): { id: number; x: number; z: number; presence: string; fade: number; gone: boolean }[];
  /** Tap on a player (remotePick.ts; allocates, on a tap only): who was drawn last frame, and that frame's camera. */
  tapSpots(): ReturnType<RemoteAvatars['tapSpots']>;
  dispose(): void;
}

export interface RoomPartyCtx {
  scene: THREE.Scene;
  /** The room code (RoomCode.*; the two Konbinis are different codes). */
  room: number;
  /** The local player, room-local metres (read once per frame and from the beat while the loop sleeps). */
  local: () => RoomLocal;
  phone: boolean;
  reducedMotion: () => boolean;
  /** The room's own wake (remote-only: phones cap those frames at 20 fps). Called when a SAME-ROOM friend's pose changed. */
  wake: () => void;
  /** The busy kind at a room-local spot for a busy friend there (STATION.* code), or 0 = plain "Busy". */
  station?: (x: number, z: number) => number;
  onEmoteSeen?: () => void;
  /** Rigs by heat tier (default remoteCap; a shared reef passes reefCap). */
  cap?: (tier: HeatTier, phone: boolean) => number;
  /** Shared reefs: names keep the island's screen size up close (remoteAvatars closeLabels). */
  closeLabels?: boolean;
  /** False: this layer does not take the connection's beat hook (a shared reef inside the island page: the island runtime keeps the
   *  hook and asks this layer for the pose through sendNow while it is active, townBridge.ts setRoomLayer). Default true. */
  ownBeat?: boolean;
}

/** Null when multiplayer is off or this tab holds no party and no world slot (a room without either costs nothing). Public island:
 *  in a world the relay sends only members in the same room, so the same layer draws strangers here (Hide / Report from the roster). */
export function createRoomParty(ctx: RoomPartyCtx): RoomParty | null {
  if (!multiplayerEnabled()) return null;
  const conn0 = partyConnection();
  if (!conn0.hasSession() && !(typeof conn0.hasWorldSession === 'function' && conn0.hasWorldSession()) && conn0.status !== 'live' && conn0.status !== 'reconnecting' && conn0.status !== 'connecting') return null;
  const room = ctx.room;
  const last = new Map<MemberId, number[]>(); // the last same-room body per friend (change detection: wake only on a change)
  const gone = new Set<MemberId>(); // left this room (or went to the island): fade out at their last room spot
  const fieldX: number[] = [], fieldZ: number[] = [];
  let lastChangeAt = -1e12, emoteUntil = -1e12, meRingOn = false, drawnLast = false, lastUpdateAt = -1e12;
  const st = roomPoseState();
  const body: PoseBody = [0, 0, 0, 0, 0, Mode.Idle, Zone.Indoors, 0];
  const ring = { x: 0, y: 0, z: 0, hex: '', mode: 0, pitch: 0, yaw: 0 };
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const wake = () => { if (!batterySaverOn()) ctx.wake(); }; // Battery saver: no remote wake at all (the roster still updates)
  let coreIds: MemberId[] | null = null;

  const core = createFriendCore({
    scene: ctx.scene, phone: ctx.phone, fieldScale: ROOM_FIELD_SCALE, onEmoteSeen: ctx.onEmoteSeen, cap: ctx.cap, closeLabels: ctx.closeLabels,
    onFriendEmote(id) { if (last.has(id) && !gone.has(id)) { emoteUntil = now() + ROOM_EMOTE_AWAKE_S * 1000; wake(); } },
    admit(id, b, recvMs) {
      if (roomOf(b) !== room) {
        // Somewhere else (the island, the other Konbini, another room): roster only. A friend who was HERE fades out at their spot.
        if (last.has(id) && !gone.has(id)) { gone.add(id); lastChangeAt = recvMs; wake(); }
        return null;
      }
      const prev = last.get(id);
      let changed = !prev || gone.has(id);
      if (prev) { for (let k = 0; k < 8; k++) if (prev[k] !== b[k]) { changed = true; prev[k] = b[k]; } } else last.set(id, b.slice());
      gone.delete(id);
      if (changed) { lastChangeAt = recvMs; wake(); }
      return b;
    },
    onSync(live, welcome) {
      if (welcome) { armEntryWarp(st.warp); wake(); } // the first pose after every Welcome is a Warp (+ one retry 5.5 s later)
      if (!live) { meRingOn = false; if (drawnLast) ctx.wake(); } // Leave / End: one last empty frame clears the friends and my ring
      if (coreIds) for (const id of Array.from(last.keys())) if (coreIds.indexOf(id) < 0) { last.delete(id); gone.delete(id); }
    },
  });
  const { conn, avatars, poses, active, ids } = core;
  coreIds = ids;
  // Rooms party (in-page room, ownBeat false): no Welcome arrives for a layer made mid-session, and the relay never re-sends a pose this
  // page already had, so seed same-room friends from the page's pose memo (poseMemo.ts) as a room page seeds from its Welcome.
  if (ctx.ownBeat === false) {
    const t0 = now();
    for (const [id, b0] of Array.from(memoPoses())) {
      if (id === core.you || ids.indexOf(id) < 0 || roomOf(b0 as PoseBody) !== room || !seedable(b0 as PoseBody)) continue;
      const b = b0.slice() as PoseBody;
      last.set(id, b.slice()); core.interp.push(id, b, t0); lastChangeAt = t0;
    }
    if (last.size) wake();
  }

  // A sampled room pose -> what the avatar layer draws: room-local height, a walk speed from the mode, no door fade while here (zone
  // Main = "standing in this room"), the busy kind from this room's own layout. A friend who left keeps zone Indoors: the door fade.
  const dives = new Map<MemberId, { x: number; y: number; z: number; v: number; has: boolean }>(); // reef: one per diver, made once
  let adaptDt = 0;
  function adapt(id: MemberId, p: RemotePose) {
    p.y = roomLocalY(p.y * 10);
    if (gone.has(id)) { p.zone = Zone.Indoors; const d0 = dives.get(id); if (d0) d0.has = false; return; }
    p.zone = Zone.Main;
    const busy = p.mode === Mode.Busy;
    if (p.mode === Mode.Dive) {
      // A diver (shared reef): zone Sea (the remote layer draws the wet body off land; the dive room has no land), the stroke from the delta.
      p.zone = Zone.Sea;
      let d = dives.get(id);
      if (!d) { d = { x: 0, y: 0, z: 0, v: 0, has: false }; dives.set(id, d); }
      p.speed = diveSpeedFrom(d, p.x, p.y, p.z, adaptDt);
      p.activity = 0;
      return;
    }
    p.speed = busy ? 0 : MODE_SPEED[p.mode] ?? 0;
    p.activity = busy ? ctx.station?.(p.x, p.z) ?? 0 : 0;
  }
  function sendLocal(nowMs: number) {
    if (conn.status !== 'live') return;
    conn.sendPose(fillRoomBody(st, ctx.local(), room, body, nowMs), nowMs);
  }
  // A covered room (overlay, reveal, the cashier) stops its loop: the connection's own 5 s beat sends the Busy room pose (no new timer).
  if (ctx.ownBeat !== false) conn.onBeforeBeat(() => { if (core.live && now() - lastUpdateAt > SLEEP_SAMPLE_MS) sendLocal(now()); });

  return {
    room,
    get meRing() { return meRingOn; },
    get shown() { return avatars.shown; },
    get rigs() { return avatars.rigs; },
    tapSpots: () => avatars.tapSpots(),
    debugFriends() { return ids.filter((id) => poses.has(id)).map((id) => { const p = poses.get(id)!; return { id, x: +p.x.toFixed(2), z: +p.z.toFixed(2), presence: presenceOf(p.mode, p.zone, p.flags ?? 0), fade: +p.fade.toFixed(2), gone: gone.has(id) }; }); },
    friendsHere: () => active.values(),
    nearestFriend(x, z, maxM) {
      let best: RemotePose | null = null, bd = maxM * maxM;
      for (const p of active.values()) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; best = p; } }
      return best;
    },
    pushOut(p, r) {
      let moved = false;
      for (let i = 0; i < fieldX.length; i++) {
        const dx = p.x - fieldX[i], dz = p.z - fieldZ[i], d = Math.hypot(dx, dz), min = ROOM_FIELD_R + r;
        if (d < min) { const k = d > 1e-4 ? min / d : 0; p.x = d > 1e-4 ? fieldX[i] + dx * k : fieldX[i] + min; p.z = d > 1e-4 ? fieldZ[i] + dz * k : p.z; moved = true; }
      }
      return moved;
    },
    sendNow() { if (core.live) sendLocal(now()); },
    warpNext() { armEntryWarp(st.warp); },
    sendEmote(e) { return conn.status === 'live' && conn.sendEmote(e as Parameters<PartyConnection['sendEmote']>[0]); },
    update(dt, nowMs, camera, hideFriends = false) {
      lastUpdateAt = nowMs;
      const live = core.live;
      // Public island ("Just me"): keep the room awake while strangers fade out (~1 s), then flush, hide and sleep as before.
      if (!live && drawnLast && avatars.fading && !ctx.reducedMotion() && !hideFriends) { avatars.root.visible = true; avatars.update(dt, poses, camera, false, null); return true; }
      if (!live) {
        if (drawnLast) { drawnLast = false; avatars.root.visible = true; avatars.update(dt, poses, camera, true, null); } // flush every fade (townBridge: ghost plume)
        avatars.root.visible = false;
        fieldX.length = fieldZ.length = 0; meRingOn = false;
        return false;
      }
      drawnLast = true;
      adaptDt = dt;
      core.sample(nowMs, adapt);
      // Busy friends here: their fields are obstacles (and no emotes to / from them: remoteAvatars already ignores those).
      fieldX.length = fieldZ.length = 0;
      let fading = false;
      for (let i = 0; i < ids.length; i++) {
        const p = poses.get(ids[i]);
        if (!p) continue;
        if (p.fade < 1 || gone.has(ids[i])) fading = true;
        if (!gone.has(ids[i]) && shielded(presenceOf(p.mode, p.zone, p.flags ?? 0))) { fieldX.push(p.x); fieldZ.push(p.z); }
      }
      const l = ctx.local();
      avatars.root.visible = !hideFriends;
      const showRing = conn.status === 'live' && core.meHex !== '' && !l.hidden && !l.busy && !hideFriends && reefArea(room) < 0; // no ring under my own diver
      meRingOn = showRing;
      if (showRing) { ring.x = l.x; ring.y = l.y; ring.z = l.z; ring.hex = core.meHex; ring.mode = Mode.Walk; ring.pitch = 0; ring.yaw = l.facing; }
      if (!hideFriends) avatars.update(dt, poses, camera, ctx.reducedMotion(), showRing ? ring : null);
      if (conn.status === 'live') conn.sendPose(fillRoomBody(st, l, room, body, nowMs), nowMs);
      if (batterySaverOn()) return false;
      return nowMs - lastChangeAt < ROOM_SETTLE_MS || nowMs < emoteUntil || (fading && nowMs - lastChangeAt < ROOM_SETTLE_MS + 700);
    },
    dispose() {
      core.dispose(); if (ctx.ownBeat !== false) conn.onBeforeBeat(null); last.clear(); gone.clear(); dives.clear();
      // The connection is NOT closed (party persistence): the next page resumes the slot. Only Leave / End / the grown-up switch close it.
    },
  };
}
