/**
 * What the island itself shows at each hour: its sky (`low` = the horizon, `mid`, `zenith`: comicSky.ts COMIC_SKY, islandLighting.ts), its sun or moon, the colour of its shade
 * (islandLighting.ts `upper`), its sea (lib/graphics/seaTone.ts SEA_LOOK, the surf's surfLight.ts). Everything you see below in the big sea is mixed out of these (lib/under/water.ts):
 * change an hour here and it changes down there too. It lies here, with the sea, and not beside SEA_HOURS: that file is part of the island's first download. Written down once more because the island's files load with the island; tests/under-isle.cjs holds every number against its original.
 */
export const ISLE_HOURS={
 day:{low:'#d6e2d0',mid:'#62b2d8',zenith:'#1e68bc',sun:'#ffe2a4',shade:'#bdb9f6',deep:'#085898',body:'#10a3b7',shallow:'#61cfc7',elev:46},
 sunset:{low:'#ffc48a',mid:'#f48fa8',zenith:'#6858c2',sun:'#ffc06a',shade:'#c79ad6',deep:'#1f679c',body:'#22adba',shallow:'#78d2cb',elev:7.5},
 night:{low:'#28306a',mid:'#171e58',zenith:'#090d36',sun:'#c4cffa',shade:'#6f73d8',deep:'#103a78',body:'#1f7cb0',shallow:'#4aa3c8',elev:21},
} as const;
/** Which way the island's sun and moon stand (islandLighting.ts ISLAND_SUN_POSITION, level). */
export const ISLE_SUN=[-288,198] as const;
