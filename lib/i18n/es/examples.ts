/**
 * The Spanish pages' own worked examples (Dec 4 2026, not-indexed pass, batch 3). Each entry is written for ONE Spanish page, in
 * Spanish, and is not a translation of an English section (the English twins have their own, or none). Keyed by the page's slug
 * (its last path segment), so scripts/gen-lastmod.cjs sees the change in that page's fingerprint only. Rendered by the existing
 * GuideParts RuleExtraSection: paragraphs or steps or a table, then 2 to 3 specific next pages (Spanish paths only).
 * SOURCES: IFAB Laws of the Game (Law 3 substitutes, Law 7 duration, Law 11 offside, Law 15 throw-in, Law 16 goal kick), U.S. Soccer
 * small-sided standards and US Youth Soccer Rule 303 (formats, game length, ball sizes, return substitutions), the FIFA Futsal Laws
 * (futsal ball), all already listed in lib/site/rules.ts and lib/site/sizes.ts; age groups from lib/site/sizes.ts (August 1 cut-off).
 */
export type ExampleEs={id:string;title:string;intro?:string;steps?:string[];head?:string[];rows?:string[][];paras?:string[];links?:{path:string;name:string}[];note?:string};
const D='/es/learn/soccer-drills/',R='/es/learn/soccer-rules/',T='/es/learn/soccer-terms/',P='/es/learn/soccer-positions/',F='/es/learn/soccer-formations/';

export const EXAMPLES_ES:Readonly<Record<string,ExampleEs>>={
 // ---- reglas -------------------------------------------------------------------------------------------------------------------
 // ---- posiciones ---------------------------------------------------------------------------------------------------------------
 // ---- palabras ------------------------------------------------------------------------------------------------------------------
 // ---- formaciones y comparaciones ---------------------------------------------------------------------------------------------
 // ---- guía de ejercicios ---------------------------------------------------------------------------------------------------------
 // ---- ejercicios ---------------------------------------------------------------------------------------------------------------
 // ---- tablas de medidas y formatos --------------------------------------------------------------------------------------------

};
/** The Spanish page's own worked example, by its slug (last path segment), or null. */
export const esExample=(slug:string):ExampleEs|null=>EXAMPLES_ES[slug]??null;
