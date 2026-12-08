/**
 * The machines that sell another machine's six toys (the DRIP FC Stadium four, Nov 13 2026). No imports (asset-stable2, Dec 8 2026;
 * _recovery-nov20/ASSET-STABLE2-DEC8.md): lib/gashapon/toys.ts is reached from every marketing page (analytics count ids), and its old
 * `gashaponSetOf` import from ./machines pulled the machines' world positions (lib/town/elevation, coralCay, summitIsle, stadiumShops ...)
 * into a chunk every marketing page loads. machines.ts reads its `set` fields from here (one list).
 */
export const GASHAPON_SHARED_SET:Readonly<Record<string,string>>={'gs-stadium-trophies':'gs-oldtown','gs-stadium-boots':'gs-eleven','gs-stadium-pixel':'gs-arcade-pixel','gs-stadium-beach':'gs-westbeach'};
/** The machine whose six toys this machine sells (itself, unless it shares a set). */
export const gashaponSetOf=(id:string):string=>GASHAPON_SHARED_SET[id]??id;
