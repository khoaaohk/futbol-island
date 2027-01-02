// The cave's twelve animals by id (lane C). Pure data, as small as it can be: lib/under/seaIds.ts reads it, and counts them only with the cave's switch on. An id never changes.
export const CAVE_IDS=['disco-clam','banded-shrimp','cleaner-shrimp','pineapplefish','sweeper','comet','soldierfish','cardinalfish','swell-shark','epaulette-shark','basket-star','comb-jelly'] as const;
export type CaveId=(typeof CAVE_IDS)[number];
