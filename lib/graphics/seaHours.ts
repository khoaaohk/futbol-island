/**
 * The colour of the water five metres down, by time of day (Dec 24 2026): ONE table for every place where you are under the sea, so that the dive spots,
 * the surf's duck dive and the big sea show the same water at the same hour. Readers: diveSea.ts (dive spots, `sea_surf`) and lib/under/water.ts (row 5 of
 * its depth table). `ahead` is also seaSurfText.ts SEA_UNDER (that file loads with the island, this one does not); tests/under-isle.cjs keeps them equal.
 * Screen colours: straight ahead, up, down, the glow round the light.
 */
export const SEA_HOURS={
 day:{ahead:'#119bbf',up:'#5de0e2',down:'#0a6a99',glow:'#d3efdb'},
 sunset:{ahead:'#0c6a90',up:'#58c2ba',down:'#1a4a80',glow:'#ffbf6a'},
 night:{ahead:'#113d74',up:'#3485af',down:'#0a1d4c',glow:'#9bc0e8'},
} as const;
