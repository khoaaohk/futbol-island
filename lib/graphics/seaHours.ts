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
/**
 * What the island itself shows at each hour: its sky (`low` = the horizon, `mid`, `zenith`: comicSky.ts COMIC_SKY, islandLighting.ts), its sun or moon, the colour of its shade
 * (islandLighting.ts `upper`), its sea (seaSurfText.ts LOOK, the surf's surfLight.ts). Everything you see below in the big sea is mixed out of these (lib/under/water.ts):
 * change an hour here and it changes down there too. Written down once more because those files load with the island; tests/under-isle.cjs holds every number against its original.
 */
export const ISLE_HOURS={
 day:{low:'#bfe6fb',mid:'#6cbcf5',zenith:'#1d6fdc',sun:'#fff3cf',shade:'#bdb9f6',deep:'#0a62a6',body:'#12b4cc',shallow:'#74dbdf',elev:46},
 sunset:{low:'#ffc48a',mid:'#f48fa8',zenith:'#6858c2',sun:'#ffc06a',shade:'#c79ad6',deep:'#1f679c',body:'#22adba',shallow:'#78d2cb',elev:7.5},
 night:{low:'#28306a',mid:'#171e58',zenith:'#090d36',sun:'#c4cffa',shade:'#6f73d8',deep:'#103a78',body:'#1f7cb0',shallow:'#4aa3c8',elev:21},
} as const;
/** Which way the island's sun and moon stand (islandLighting.ts ISLAND_SUN_POSITION, level). */
export const ISLE_SUN=[-288,198] as const;
