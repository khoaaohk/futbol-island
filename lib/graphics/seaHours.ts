/**
 * The colour of the water five metres down, by time of day (Dec 24 2026): ONE table for every place where you are under the sea, so that the dive spots,
 * the surf's duck dive and the big sea show the same water at the same hour. Readers: diveSea.ts (dive spots, `sea_surf`) and lib/under/water.ts (row 5 of
 * its depth table). `ahead` is also seaSurfText.ts SEA_UNDER (that file loads with the island, this one does not); tests/under-isle.cjs keeps them equal.
 * Screen colours: straight ahead, up, down, the glow round the light.
 */
export const SEA_HOURS={
 day:{ahead:'#2fcbe4',up:'#90f0f4',down:'#189cca',glow:'#d3f4e2'},
 sunset:{ahead:'#3cbac8',up:'#9ae4de',down:'#2782ae',glow:'#ffd096'},
 night:{ahead:'#195a9a',up:'#4c9ecc',down:'#0f3270',glow:'#a8caee'},
} as const;
