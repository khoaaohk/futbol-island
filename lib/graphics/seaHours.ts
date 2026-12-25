/**
 * The colour of the water five metres down, by time of day (Dec 24 2026): ONE table for every place where you are under the sea, so that the dive spots,
 * the surf's duck dive and the big sea show the same water at the same hour. Readers: diveSea.ts (dive spots, `sea_surf`) and lib/under/water.ts (row 5 of
 * its depth table). `ahead` is also seaSurfText.ts SEA_UNDER (that file loads with the island, this one does not); tests/under-isle.cjs keeps them equal.
 * Screen colours: straight ahead, up, down, the glow round the light.
 */
export const SEA_HOURS={
 day:{ahead:'#119cbe',up:'#5fdfe1',down:'#0a709b',glow:'#d5edd4'},
 sunset:{ahead:'#0b6c90',up:'#57c2b9',down:'#1c4b81',glow:'#ffbf6a'},
 night:{ahead:'#114075',up:'#3486af',down:'#0a1e4e',glow:'#9bbaea'},
} as const;
