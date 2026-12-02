// Rooms party (Dec 2 2026, _recovery-nov20/ROOMS-PARTY-HANDOFF.md): the last pose the relay delivered for each member, page-wide.
// Why: a friend layer created MID-SESSION on the same connection (an in-page room: lib/multiplayer/roomParty.ts createRoomParty with
// ownBeat:false) gets no Welcome roster, and the relay never re-sends a pose this page already had (roomCore `seen`); a friend standing
// still in that room would only show on their next 10 s still-resend (connection.ts STILL_RESEND_MS). The new layer seeds from here
// instead, exactly as a room page seeds from its Welcome. Started once with the page's connection (partyConnection). No timers; one
// 8-number array per member, reused (no allocation per pose). Nothing is sent: it only remembers what was received.
import { S, type MemberId, type PoseBody } from '../../multiplayer/protocol';
import type { PartyConnection } from './connection';
import { onPoses } from './index';

const last = new Map<MemberId, number[]>();
let started = false;
const put = (id: MemberId, b: readonly number[]) => {
  let a = last.get(id);
  if (!a) { a = new Array(8).fill(0); last.set(id, a); }
  for (let k = 0; k < 8; k++) a[k] = b[k];
};
/** Idempotent: one subscription per page (the connection is a page singleton). */
export function startPoseMemo(conn: PartyConnection): void {
  if (started) return;
  started = true;
  onPoses((id, b) => put(id, b));
  conn.onMessage((m) => {
    if (m[0] === S.Welcome) { last.clear(); for (const info of m[7]) if (info[4]) put(info[0], info[4]); } // a (re)join: ids may change
    else if (m[0] === S.Joined) { if (m[1][4]) put(m[1][0], m[1][4]); }
    else if (m[0] === S.Left) last.delete(m[1]);
  });
}
/** The remembered bodies (read-only; copy before keeping one). */
export function memoPoses(): ReadonlyMap<MemberId, Readonly<PoseBody> | readonly number[]> { return last; }
