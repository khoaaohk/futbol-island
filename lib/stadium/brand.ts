/**
 * THE STADIUM BRAND SWITCH (owner Dec 14 2026: "swap out all the MLS GO Stadium Branding to be called 'Futbol Island Stadium'. Save the
 * MLS GO Stadium changes until we get final clearance"). Every player-visible stadium name, line and mark in BOTH worlds (the new stadium
 * and the old one) reads from here. 'fi' = "Futbol Island Stadium" with the game's own wordmark lettered where the MLS GO mark sat (no
 * MLS GO file is downloaded); 'mlsgo' = the Dec 11-14 MLS GO Stadium name + marks exactly as they were.
 * To bring MLS GO back: change 'fi' to 'mlsgo' on the next line (tests/brand-fi.cjs pins both).
 * Pure: no DOM, no three.js.
 */
export const STADIUM_BRAND=('fi') as 'fi'|'mlsgo';
export const MLSGO=STADIUM_BRAND==='mlsgo';
export const STADIUM_NAME=MLSGO?'MLS GO Stadium':'Futbol Island Stadium';
/** Upper-case form for screen headers, bars, murals and the map label. */
export const STADIUM_NAME_CAPS=STADIUM_NAME.toUpperCase();
/** The mark's words, lettered where a mark is drawn as text (fallbacks, murals). */
export const BRAND_WORD=MLSGO?'MLS GO':'FUTBOL ISLAND';
