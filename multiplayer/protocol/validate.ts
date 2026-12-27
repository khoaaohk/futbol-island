// parseClient / parseServer / encode. Never throw on bad input; return null.
import { C, S, Emote, MatchKind, MATCH_FIELDS, MATCH_SLOT_MAX, MATCH_SNAP_MAX, KIT_INDEX_MAX, KIT_LEN, KIT_MAX_BYTES, KIT_CLUB_LEN, KIT_CLUB_MAX_BYTES, KIT_CLUB_COLOR_LEN, KIT_CLUB_COLOR_MAX_BYTES, CLUB_PALETTE_LEN, CLUB_NO_BACKING_IDX, Cap, LIVE_POSE_STRIDE, LIVE_BALL_STRIDE, LOOK_LEN, MAX_INBOUND_BYTES, MAX_MEMBER_ID, WORLD_HARD, CAPS_MAX, CAPS_PARTY_HI, ISLAND_GOAL, MAP_DOTS, type ClientMsg, type ServerMsg, type MemberInfo, type NameIdx, type PoseBody } from './types';
import { normalizeCode } from './codes';
import { POSE_EXT_LEN, LIVE_EXT_STRIDE, extOk } from './anim';
import { REEF_COUNTS_MAX } from './rooms';
import { clampPose, WORLD_BOUNDS } from './limits';
import { NAME_COLOURS, RESERVED_NAME_SLOTS, normalizeNick } from './names';

const TOKEN_RE = /^[A-Za-z0-9_-]{16,32}$/;
const MAX_SERVER_BYTES = 8192; // a full 24-member Welcome is ~3.6 KB, a 23-member Poses batch ~1.1 KB
const MAX_INT = Number.MAX_SAFE_INTEGER;

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const inRange = (n: unknown, lo: number, hi: number): n is number => isInt(n) && n >= lo && n <= hi;
const isBit = (n: unknown): n is 0 | 1 => n === 0 || n === 1;
const isAskEmote = (n: unknown): boolean => n === Emote.JuggleWithMe || n === Emote.PassBall;
const isToken = (s: unknown): s is string => typeof s === 'string' && TOKEN_RE.test(s);
const isTokenOrNull = (s: unknown): boolean => s === null || isToken(s);

function utf8Len(s: string): number {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      n += 4;
      i++;
    } else n += 3;
  }
  return n;
}

function isLook(v: unknown): boolean {
  if (!Array.isArray(v) || v.length !== LOOK_LEN) return false;
  for (let i = 0; i < v.length; i++) if (!inRange(v[i], 0, 63)) return false;
  return true;
}

function isName(v: unknown): v is NameIdx {
  return Array.isArray(v) && v.length === 2 && inRange(v[0], 0, NAME_COLOURS.length - 1) && inRange(v[1], 0, RESERVED_NAME_SLOTS - 1);
}

function isPose(v: unknown): boolean {
  return Array.isArray(v) && v.length === 8 && clampPose(v as PoseBody) !== null;
}

function isNickField(v: unknown): boolean {
  return v === null || (typeof v === 'string' && normalizeNick(v) === v);
}

function isMember(v: unknown): v is MemberInfo {
  return Array.isArray(v) && (v.length === 5 || (v.length === 6 && isNickField(v[5]))) && inRange(v[0], 0, MAX_MEMBER_ID) && isName(v[1]) && isLook(v[2]) && isBit(v[3]) &&
    (v[4] === null || isPose(v[4]));
}

/** Relay v1.7: a worn kit (types.ts Kit). Exact length, integers only, every slot in its range, the "worn" groups all-or-nothing,
 *  and at most KIT_MAX_BYTES as JSON. Exported: the relay re-checks a kit restored from a hibernation attachment with it. */
export function isKit(v: unknown): boolean {
  if (!Array.isArray(v) || (v.length !== KIT_LEN && v.length !== KIT_CLUB_LEN && v.length !== KIT_CLUB_COLOR_LEN)) return false;
  const col = (n: unknown) => inRange(n, 0, 0xffffff), idx = (n: unknown) => inRange(n, 0, KIT_INDEX_MAX);
  const jersey = v[0] !== -1, ball = v[7] !== -1;
  for (let i = 0; i <= 4; i++) if (jersey ? !col(v[i]) : v[i] !== -1) return false;
  if (!(jersey ? inRange(v[5], -1, 99) : v[5] === -1)) return false;
  if (!(v[6] === -1 || col(v[6]))) return false;
  if (ball) {
    if (!idx(v[7]) || !col(v[8]) || !col(v[9]) || !col(v[10]) || !idx(v[11]) || !col(v[12]) || !col(v[13]) || !inRange(v[14], 0, 3) || !inRange(v[15], 0, 9999) || !idx(v[16])) return false;
  } else for (let i = 8; i <= 16; i++) if (v[i] !== -1) return false;
  if (!jersey && !ball && v[6] === -1) return false; // nothing worn travels as null, never as an all -1 kit
  if (v.length >= KIT_CLUB_LEN) { // Cap.KitClub: the Drip FC slots (types.ts), each 0 / -1 when its item is not worn
    if (!(jersey ? inRange(v[17], 0, 7) : v[17] === 0) || !(v[6] !== -1 ? inRange(v[18], 0, 3) : v[18] === 0)) return false;
    for (let i = 19; i <= 21; i++) if (!(v[i] === -1 || (ball && col(v[i]) && ((v[i] as number) & 3) !== 3))) return false;
  }
  if (v.length === KIT_CLUB_COLOR_LEN) { // Cap.KitClubColor: one palette code per worn club piece, -1 = absent / club colours
    const shirt = v[17] as number, boot = v[18] as number;
    const on = [(shirt & 3) !== 0, (shirt & 4) !== 0, (boot & 1) !== 0, (boot & 2) !== 0, v[19] !== -1, v[20] !== -1, v[21] !== -1];
    let any = false;
    for (let i = 0; i < 7; i++) {
      const c = v[KIT_CLUB_LEN + i];
      if (c === -1) continue;
      if (!on[i] || !isClubCode(c, i < 2)) return false;
      any = true;
    }
    if (!any) return false; // no colour set travels as the KIT_CLUB_LEN kit
    return utf8Len(JSON.stringify(v)) <= KIT_CLUB_COLOR_MAX_BYTES;
  }
  if (v.length === KIT_CLUB_LEN) return utf8Len(JSON.stringify(v)) <= KIT_CLUB_MAX_BYTES;
  return utf8Len(JSON.stringify(v)) <= KIT_MAX_BYTES;
}
const isKitOrNull = (v: unknown): boolean => v === null || isKit(v);
/** Cap.KitClubColor: a club piece's palette code (types.ts): art < CLUB_PALETTE_LEN, backing < CLUB_PALETTE_LEN or (shirt prints only)
 *  CLUB_NO_BACKING_IDX. Nothing else: no free colour ever travels. */
export function isClubCode(c: unknown, backingOptional: boolean): boolean {
  if (!inRange(c, 0, 255)) return false;
  const art = c & 15, bg = c >> 4;
  return art < CLUB_PALETTE_LEN && (bg < CLUB_PALETTE_LEN || (backingOptional && bg === CLUB_NO_BACKING_IDX));
}
/** What a member with `caps` may be sent (or may send) of `kit`: the colour kit only with Cap.KitClubColor, the club kit only with
 *  Cap.KitClub, else the first KIT_LEN slots. A valid longer kit cut this way stays valid. The kit itself when nothing is cut. */
export function kitForCaps<K extends number[] | null>(kit: K, caps: number): K {
  if (!kit) return kit;
  const max = caps & Cap.KitClubColor && caps & Cap.KitClub ? KIT_CLUB_COLOR_LEN : caps & Cap.KitClub ? KIT_CLUB_LEN : KIT_LEN;
  return (kit.length > max ? kit.slice(0, max) : kit) as K;
}

/** Relay v1.8 (Cap.Match): every value after the kind is an integer in a sane range (the shapes are in types.ts MatchKind). */
const SNAP_ABS = 100_000;
function intsIn(a: unknown[], from: number, lo: number, hi: number): boolean {
  for (let i = from; i < a.length; i++) if (!inRange(a[i], lo, hi)) return false;
  return true;
}
const isField = (n: unknown) => inRange(n, 0, MATCH_FIELDS.length - 1);
function matchClientOk(a: unknown[]): boolean {
  switch (a[1]) {
    case MatchKind.Join: return a.length === 5 && isField(a[2]) && isBit(a[3]) && inRange(a[4], 0, MATCH_SLOT_MAX);
    case MatchKind.Leave: return a.length === 2;
    case MatchKind.In: return a.length === 11 && inRange(a[2], 0, MAX_INT) && intsIn(a, 3, -1000, 1023);
    case MatchKind.Snap: return a.length >= 4 && a.length <= MATCH_SNAP_MAX + 3 && isField(a[2]) && intsIn(a, 3, -SNAP_ABS, SNAP_ABS);
    case MatchKind.Watch: return a.length === 3 && (a[2] === -1 || isField(a[2]));
    default: return false;
  }
}
function matchServerOk(a: unknown[]): boolean {
  switch (a[1]) {
    case MatchKind.Join: {
      if (a.length < 4 || (a.length - 4) % 3 !== 0 || (a.length - 4) / 3 > WORLD_HARD || !isField(a[2]) || !inRange(a[3], -1, MAX_MEMBER_ID)) return false;
      for (let i = 4; i < a.length; i += 3) if (!inRange(a[i], 0, MAX_MEMBER_ID) || !isBit(a[i + 1]) || !inRange(a[i + 2], 0, MATCH_SLOT_MAX)) return false;
      return true;
    }
    case MatchKind.In: return a.length === 12 && inRange(a[2], 0, MAX_MEMBER_ID) && inRange(a[3], 0, MAX_INT) && intsIn(a, 4, -1000, 1023);
    case MatchKind.Watch: return a.length === 4 && isField(a[2]) && inRange(a[3], 0, WORLD_HARD);
    case MatchKind.Snap: return a.length >= 4 && a.length <= MATCH_SNAP_MAX + 3 && isField(a[2]) && intsIn(a, 3, -SNAP_ABS, SNAP_ABS);
    default: return false;
  }
}

const MAX_AGE_MS = 60_000;
/** Map dots: S.Map's cells, each [cellX, cellZ, count] inside WORLD_BOUNDS, count 1..WORLD_HARD, at most MAP_DOTS.maxCells. */
const MAP_CELL_DM = MAP_DOTS.cellM * 10;
export const MAP_CELL_RANGE = {
  minX: Math.floor(WORLD_BOUNDS.minX / MAP_CELL_DM), maxX: Math.floor(WORLD_BOUNDS.maxX / MAP_CELL_DM),
  minZ: Math.floor(WORLD_BOUNDS.minZ / MAP_CELL_DM), maxZ: Math.floor(WORLD_BOUNDS.maxZ / MAP_CELL_DM),
} as const;
function mapCellsOk(v: unknown): boolean {
  if (!Array.isArray(v) || v.length > MAP_DOTS.maxCells) return false;
  const R = MAP_CELL_RANGE;
  return v.every((c) => Array.isArray(c) && c.length === 3 && inRange(c[0], R.minX, R.maxX) && inRange(c[1], R.minZ, R.maxZ) && inRange(c[2], 1, WORLD_HARD));
}

/** A ball position (decimetres): inside WORLD_BOUNDS. */
function isBallXYZ(x: unknown, y: unknown, z: unknown): boolean {
  return inBoundsXZ(x, z) && inRange(y, WORLD_BOUNDS.minY, WORLD_BOUNDS.maxY);
}

function inBoundsXZ(x: unknown, z: unknown): boolean {
  return inRange(x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX) && inRange(z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ);
}

function parseJsonArray(raw: unknown): unknown[] | null {
  if (typeof raw !== 'string') return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  return Array.isArray(v) && v.length > 0 ? v : null;
}

export function parseClient(raw: string): ClientMsg | null {
  if (typeof raw !== 'string' || raw.length > MAX_INBOUND_BYTES || utf8Len(raw) > MAX_INBOUND_BYTES) return null;
  const a = parseJsonArray(raw);
  if (!a) return null;
  switch (a[0]) {
    case C.Hello: {
      // slot 5 is the reserved old animal index: null or an integer 0..31 is accepted and ignored.
      const animalOk = a.length < 6 || a[5] === null || inRange(a[5], 0, RESERVED_NAME_SLOTS - 1);
      // nick (7th element): a string or null parses; it is normalised here and a bad one becomes null, which the relay then REFUSES (BadName) for a 7-element Hello.
      const nickOk = a.length < 7 || a[6] === null || typeof a[6] === 'string';
      if (a.length >= 5 && a.length <= 7 && animalOk && nickOk && inRange(a[1], 0, 65535) && isLook(a[2]) &&
        isTokenOrNull(a[3]) && isTokenOrNull(a[4])) {
        if (a.length === 7) a[6] = normalizeNick(a[6]);
        return a as ClientMsg;
      }
      return null;
    }
    case C.Pose:
      // pose v1.3 (Cap.Anim): + a POSE_EXT_LEN tail; the relay keeps the tail only from a Cap.Anim member (roomCore pose())
      if ((a.length === 10 || (a.length === 10 + POSE_EXT_LEN && extOk(a, 10))) && inRange(a[1], 0, 0x7fffffff) && clampPose(a.slice(2, 10) as PoseBody)) return a as ClientMsg;
      return null;
    case C.Emote:
      return a.length === 2 && inRange(a[1], 0, 9) ? (a as ClientMsg) : null;
    case C.Ping:
      return a.length === 4 && inRange(a[1], 0, 1) && inBoundsXZ(a[2], a[3]) ? (a as ClientMsg) : null;
    case C.Kick:
    case C.ResetName:
      return a.length === 2 && inRange(a[1], 0, MAX_MEMBER_ID) ? (a as ClientMsg) : null;
    case C.Lock:
      return a.length === 2 && isBit(a[1]) ? (a as ClientMsg) : null;
    case C.Rotate:
    case C.End:
    case C.Leave:
      return a.length === 1 ? (a as ClientMsg) : null;
    case C.Beat:
      return a.length === 2 && inRange(a[1], 0, MAX_INT) ? (a as ClientMsg) : null;
    case C.Caps: // relay v2.0: up to CAPS_MAX (a client only sends bits the relay offered, so an old relay still sees <= 255)
      return a.length === 2 && inRange(a[1], 0, CAPS_MAX) ? (a as ClientMsg) : null;
    case C.Goal: // phase 3 (Cap.Goal): [61]
      return a.length === 1 ? (a as ClientMsg) : null;
    case C.Report: // relay v2.0 (Cap.Report): [60, member, ReportReason]
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, 3) ? (a as ClientMsg) : null;
    case C.Rename: {
      if (a.length !== 2) return null;
      const n = normalizeNick(a[1]);
      if (n === null) return null;
      a[1] = n;
      return a as ClientMsg;
    }
    case C.EmoteAsk:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && isAskEmote(a[2]) ? (a as ClientMsg) : null;
    case C.EmoteAnswer:
    case C.NameLock:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && isBit(a[2]) ? (a as ClientMsg) : null;
    case C.Hit:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, 255) ? (a as ClientMsg) : null;
    case C.Kit:
      return a.length === 2 && isKitOrNull(a[1]) ? (a as ClientMsg) : null;
    case C.Ball:
      return a.length === 5 && inRange(a[1], 0, 3) && isBallXYZ(a[2], a[3], a[4]) ? (a as ClientMsg) : null;
    case C.Match:
      return matchClientOk(a) ? (a as ClientMsg) : null;
    default:
      return null;
  }
}

export function parseServer(raw: string): ServerMsg | null {
  if (typeof raw !== 'string' || raw.length > MAX_SERVER_BYTES) return null;
  const a = parseJsonArray(raw);
  if (!a) return null;
  switch (a[0]) {
    case S.Welcome:
      if (a.length === 8 && inRange(a[1], 0, 65535) && inRange(a[2], 0, MAX_MEMBER_ID) && isToken(a[3]) && inRange(a[4], 0, MAX_INT) &&
        inRange(a[5], 0, MAX_INT) && isBit(a[6]) && Array.isArray(a[7]) && a[7].length <= WORLD_HARD && a[7].every(isMember)) {
        return a as ServerMsg;
      }
      return null;
    case S.Joined:
      return a.length === 2 && isMember(a[1]) ? (a as ServerMsg) : null;
    case S.Left:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, 4) ? (a as ServerMsg) : null; // 4 = Far (relay v2.0 world)
    case S.Poses: {
      if (a.length < 2 || !inRange(a[1], 0, MAX_INT) || (a.length - 2) % 9 !== 0 || (a.length - 2) / 9 > WORLD_HARD) return null;
      for (let i = 2; i < a.length; i += 9) {
        if (!inRange(a[i], 0, MAX_MEMBER_ID) || !isPose(a.slice(i + 1, i + 9))) return null;
      }
      return a as ServerMsg;
    }
    case S.Emote:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, 9) ? (a as ServerMsg) : null;
    case S.Ping:
      return a.length === 5 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, 1) && inBoundsXZ(a[3], a[4]) ? (a as ServerMsg) : null;
    case S.Host:
      return a.length === 2 && inRange(a[1], 0, MAX_MEMBER_ID) ? (a as ServerMsg) : null;
    case S.Code:
      return a.length === 3 && typeof a[1] === 'string' && normalizeCode(a[1]) === a[1] && inRange(a[2], 0, MAX_INT)
        ? (a as ServerMsg) : null;
    case S.Ended:
      return a.length === 2 && inRange(a[1], 0, 2) ? (a as ServerMsg) : null;
    case S.Error:
      return a.length === 2 && inRange(a[1], 0, 9) ? (a as ServerMsg) : null; // 0..BadName (9: a lapsed resume, Party rejoin)
    case S.Beat:
      return a.length === 2 && inRange(a[1], 0, MAX_INT) ? (a as ServerMsg) : null;
    case S.Renamed:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && a[2] === null ? (a as ServerMsg) : null;
    case S.Caps:
      return a.length === 2 && inRange(a[1], 0, CAPS_MAX) ? (a as ServerMsg) : null;
    case S.CapsX: // pose v1.3 (Nov 27 2026): only bits above 0xffff; one this build does not know is the reader's to ignore (CAPS_X_ALL), no reason to lose the known ones
      return a.length === 2 && inRange(a[1], 0, 0x7fffffff) && ((a[1] as number) & 0xffff) === 0 ? (a as ServerMsg) : null;
    case S.CapsHi: // party Drip FC kits (Nov 16 2026): only the bits above 255 a party may agree
      return a.length === 2 && inRange(a[1], 0, CAPS_MAX) && (a[1] & ~CAPS_PARTY_HI) === 0 ? (a as ServerMsg) : null;
    case S.Quiet: // relay v2.0 world
      return a.length === 2 && inRange(a[1], 0, 255) ? (a as ServerMsg) : null;
    case S.World: // relay v2.0 world
      return a.length === 2 && inRange(a[1], 0, WORLD_HARD) ? (a as ServerMsg) : null;
    case S.Goal: // phase 3 world (Cap.Goal)
      return a.length === 2 && inRange(a[1], 0, ISLAND_GOAL.max) ? (a as ServerMsg) : null;
    case S.Map: // map dots (Cap.Map)
      return a.length === 2 && mapCellsOk(a[1]) ? (a as ServerMsg) : null;
    case S.Reef: // reef counts (Cap.Reef): 1..REEF_COUNTS_MAX counts (a later relay may add reefs; a client reads the ones it knows)
      return a.length === 2 && Array.isArray(a[1]) && a[1].length >= 1 && a[1].length <= REEF_COUNTS_MAX && a[1].every((n: unknown) => inRange(n, 0, WORLD_HARD)) ? (a as ServerMsg) : null;
    case S.NameLock:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && isBit(a[2]) ? (a as ServerMsg) : null;
    case S.EmoteAsk:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && isAskEmote(a[2]) ? (a as ServerMsg) : null;
    case S.EmoteAnswer:
      return a.length === 4 && inRange(a[1], 0, MAX_MEMBER_ID) && isAskEmote(a[2]) && inRange(a[3], 0, 2) ? (a as ServerMsg) : null;
    case S.Duet:
      return a.length === 5 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, MAX_MEMBER_ID) && a[1] !== a[2] && isAskEmote(a[3]) && inRange(a[4], 0, 255) ? (a as ServerMsg) : null;
    case S.Hit:
      return a.length === 4 && inRange(a[1], 0, MAX_MEMBER_ID) && inRange(a[2], 0, MAX_MEMBER_ID) && a[1] !== a[2] && inRange(a[3], 0, 255) ? (a as ServerMsg) : null;
    case S.Kit:
      return a.length === 3 && inRange(a[1], 0, MAX_MEMBER_ID) && isKitOrNull(a[2]) ? (a as ServerMsg) : null;
    case S.Match: // relay v1.8; the roster travels as kind Join (MatchKind.Join = 0 = "Roster")
      return matchServerOk(a) ? (a as ServerMsg) : null;
    case S.Live: {
      // pose v1.3: a 5th slot (Cap.Anim recipients only) = flat [id, ...PoseExt] for entries of the poses list
      if ((a.length !== 4 && !(a.length === 5 && Array.isArray(a[4]))) || !inRange(a[1], 0, MAX_INT) || !Array.isArray(a[2]) || !Array.isArray(a[3])) return null;
      if (a.length === 5) {
        const x = a[4] as unknown[];
        if (x.length % LIVE_EXT_STRIDE !== 0 || x.length / LIVE_EXT_STRIDE > WORLD_HARD) return null;
        for (let i = 0; i < x.length; i += LIVE_EXT_STRIDE) if (!inRange(x[i], 0, MAX_MEMBER_ID) || !extOk(x, i + 1)) return null;
      }
      const p = a[2] as unknown[], b = a[3] as unknown[];
      if (p.length % LIVE_POSE_STRIDE !== 0 || p.length / LIVE_POSE_STRIDE > WORLD_HARD) return null;
      if (b.length % LIVE_BALL_STRIDE !== 0 || b.length / LIVE_BALL_STRIDE > WORLD_HARD) return null;
      for (let i = 0; i < p.length; i += LIVE_POSE_STRIDE) {
        if (!inRange(p[i], 0, MAX_MEMBER_ID) || !isPose(p.slice(i + 1, i + 9)) || !inRange(p[i + 9], 0, MAX_AGE_MS)) return null;
      }
      for (let i = 0; i < b.length; i += LIVE_BALL_STRIDE) {
        if (!inRange(b[i], 0, MAX_MEMBER_ID) || !inRange(b[i + 1], 0, 3) || !isBallXYZ(b[i + 2], b[i + 3], b[i + 4]) || !inRange(b[i + 5], 0, MAX_AGE_MS)) return null;
      }
      return a as ServerMsg;
    }
    default:
      return null;
  }
}

/** JSON.stringify; throws if the frame is over the size cap (client messages 512 B, server messages 8 KB). */
export function encode(msg: ClientMsg | ServerMsg): string {
  const s = JSON.stringify(msg);
  const op = msg[0] as number; // client ids 0..19 and 60+ (C.Report), server ids 20..59
  const cap = op < 20 || op >= 60 ? MAX_INBOUND_BYTES : MAX_SERVER_BYTES;
  if (utf8Len(s) > cap) throw new Error('multiplayer frame too large');
  return s;
}
