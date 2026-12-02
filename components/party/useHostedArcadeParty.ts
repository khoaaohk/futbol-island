'use client';
// Rooms party (Dec 2 2026): the in-page Arcade's friend layer (lib/rooms/arcadeInpageParty.ts) while the room is the view (`on` = hosted
// and active). The standalone /arcade page keeps useArcadeRoomParty (resume + own beat). Flag off, the grown-up switch Off, `room_party=0`
// or no island party runtime: nothing is loaded and the room shows no friends (the island's presence still says "in the Arcade").
import { useEffect, useState, useSyncExternalStore } from 'react';
import { multiplayerEnabled } from '@/lib/multiplayer/config';
import { multiplayerLock, subscribeMultiplayerAllowed } from '@/lib/multiplayerAllowed';
import { inpagePartyOn } from '@/lib/rooms/inpageParty';
import type { IslandPartyBridge, RoomPartyHandle } from './useRoomParty';

export function useHostedArcadeParty(island: IslandPartyBridge | null, on: boolean): RoomPartyHandle | null {
  const lock = useSyncExternalStore(subscribeMultiplayerAllowed, multiplayerLock, () => 'all' as const);
  const allowed = lock !== 'off';
  const [handle, setHandle] = useState<RoomPartyHandle | null>(null);
  useEffect(() => {
    // The island owns the connection: the switch Off is the island's to act on (it leaves); here we only stay out.
    if (!on || !island || !allowed || !multiplayerEnabled() || !inpagePartyOn()) return;
    let dead = false, stop: (() => void) | null = null;
    import('@/lib/rooms/arcadeInpageParty').then((m) => { if (!dead) stop = m.startHostedArcadeParty(island, setHandle); }).catch(() => {});
    return () => { dead = true; stop?.(); setHandle(null); };
  }, [on, island, allowed, lock]);
  return handle;
}
