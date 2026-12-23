// trim-dec22: the client build's stand-in for fishChapters.ts (next.config.mjs swaps it in): the unlock counts, and empty tables that fishTales.ts fills.
export const SPECIES_CHAPTER_AT=[1,3,5] as const;
export const LEGEND_CHAPTER_AT=[0,5,15] as const;
export const SPECIES_CHAPTERS:Record<string,readonly [string,string]>={};
export const LEGEND_CHAPTERS:Record<string,readonly [string,string]>={};
