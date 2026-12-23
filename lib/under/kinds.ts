/** The things that grow and lie on the sea floor, by number (the pieces store the number). `see` = how far they are drawn (m),
 *  `near` = under this distance the full model is used, `r` = how wide one is at scale 1. No three.js: the bake reads this too. */
export const KINDS=[
 {id:'rock',see:66,near:11,r:1.05},{id:'heap',see:62,near:14,r:1.35},{id:'bouquet',see:62,near:14,r:1.35},{id:'stag',see:44,near:10,r:.8},
 {id:'table',see:54,near:11,r:1},{id:'tubes',see:46,near:11,r:.55},{id:'fan',see:50,near:12,r:.7},{id:'brain',see:42,near:9,r:.75},
 {id:'lettuce',see:44,near:11,r:.75},{id:'anemone',see:32,near:9,r:.45},{id:'grass',see:27,near:0,r:.4},{id:'kelp',see:62,near:13,r:.6},
 {id:'star',see:15,near:0,r:.2},{id:'glow',see:58,near:12,r:.5},{id:'buds',see:27,near:0,r:.4},{id:'crate',see:50,near:0,r:.6},
] as const;
export type KindId=(typeof KINDS)[number]['id'];
export const kindOf=(id:KindId)=>KINDS.findIndex(k=>k.id===id);
/** Strong clear colours; a piece stores two of them per plant. */
export const HUES=['#ff5d73','#ff8a3d','#ffc53d','#ff7fc4','#b06cf5','#7a5bf0','#27cdb8','#3fb0ff','#f43f8e','#ffe27a','#8be04e','#ff9d86','#fff0dc','#4a8f3c','#8ea83a','#5fffe0','#a97bff'] as const;
export const H={red:0,orange:1,gold:2,pink:3,lilac:4,violet:5,teal:6,sky:7,rose:8,lemon:9,lime:10,peach:11,cream:12,kelp:13,olive:14,glow:15,glowViolet:16} as const;
