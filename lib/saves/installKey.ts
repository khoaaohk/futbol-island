/**
 * The install id's device key, without lib/saves/snapshot.ts (asset-stable2, Dec 8 2026; _recovery-nov20/ASSET-STABLE2-DEC8.md).
 * lib/analytics/deviceMarks.ts runs on every marketing page; importing snapshot.ts put the game's whole save-key registry (edited by
 * most game releases: pushes 26 and 27 renamed that marketing chunk) into it. Same value as snapshot.ts INSTALL_ID_KEY
 * (tests/marketing-no-game-code.cjs checks they agree).
 */
export const INSTALL_ID_KEY='fi2-install-v1';
