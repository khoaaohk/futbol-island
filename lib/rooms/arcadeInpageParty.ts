// Rooms party (Dec 2 2026): the Arcade hub's party layer INSIDE the island page (in-page Arcade room, components/ArcadeRoom.tsx hosted).
// The standalone /arcade page resumes the stored party and owns the connection's beat (arcadeRoomParty.ts startArcadeParty). In-page the
// island already holds the ONE connection (lib/multiplayer/roomParty.ts partyConnection, a module singleton per page): this layer joins
// the same socket, never resumes / leaves it, and hands its pose to the island runtime (townBridge.ts setRoomLayer, as the Konbini /
// Museum / Kit Shop in-page rooms and the shared reefs do), so the island's 5 s beat carries the Arcade room pose while the island loop
// sleeps. The wire is unchanged: the same room pose (RoomCode.Arcade in the speed byte, room-local metres), the same emotes, so in-page
// and /arcade players see each other. Leaving: the layer detaches, the island runtime gets its beat back and arms the Warp (+ retry) so
// friends see you at the door at once. Loaded only with multiplayer on (dynamic import from components/party/useHostedArcadeParty.ts).
import { createArcadeParty } from '../arcade/arcadeRoomParty';
import { attachArcadeLayer } from '../arcade/arcadeRoomHooks';
import { RoomCode } from '../multiplayer/roomPos';
import type { IslandPartyBridge, RoomPartyHandle } from '../../components/party/useRoomParty';

/** Creates + attaches the in-page Arcade layer on the island's connection. Returns the cleanup (detach, beat back to the island, dispose;
 *  the connection stays open: it is the island's). No party / world session: nothing is created (the room works alone). */
export function startHostedArcadeParty(island: IslandPartyBridge, onHandle: (h: RoomPartyHandle | null) => void, env?: { phone?: boolean; reduced?: boolean }): () => void {
  const mm = (q: string) => { try { return typeof matchMedia === 'function' && matchMedia(q).matches; } catch { return false; } };
  const p = createArcadeParty({ phone: env?.phone ?? mm('(pointer:coarse)'), reduced: env?.reduced ?? mm('(prefers-reduced-motion:reduce)'), ownBeat: false });
  if (!p) return () => {};
  island.setRoomLayer(p.party); // the island's beat now asks this layer for the pose (sendNow) while the room is the view
  p.party.warpNext(); // the first Arcade pose is a jump from the island door (+ one retry 5.5 s later), as after a room page's Welcome
  const detach = attachArcadeLayer(p.layer);
  onHandle({ layer: p.party, room: RoomCode.Arcade, emote: (kind) => p.emote(kind) });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    detach();
    island.setRoomLayer(null); // island presence resumes: the runtime arms its Warp, the next island frame sends the door spot
    p.dispose();
    onHandle(null);
  };
}
