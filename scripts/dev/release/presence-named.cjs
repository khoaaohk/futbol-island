// island-presence named-landmark rows (pure; tests/presence-named.cjs). A = first-visit inventory, X = a later one (B / C), label 'B' | 'C'.
// pixel-roofs (Dec 8 2026): the stadium roofs are VIEW-CULLED by the game (world.ts updateCoralCay: shown = the game camera's frustum
// meets the west region, westShown). At B (2 s after the Arcade exit, camera looking down at the Arcade) the Pixel 7 profile's narrower
// portrait frustum (aspect 0.49 vs iPhone 13 0.59, same pose) misses the west region, so the game hides the roofs by design while the
// stadium is ~250 m off-screen. A roof hidden with westShown === false is therefore not missing; with westShown true (or unknown) it is.
// stadium-S1 (Dec 10 2026, `&lag_stadium2=1` only): the new stadium's meshes are culled with the same west region (world.ts: the roofs' list).
const WEST_CULLED = ['stadium-roof-west', 'stadium-roof-east', 'stadium2-base', 'stadium2-east', 'stadium2-west', 'stadium2-north', 'stadium2-south', 'stadium2-labels'];
function namedRows(A, X, label) {
  const rows = [];
  if (!(X && X.obs && A && A.obs && X.obs.named)) return rows;
  const westOff = !!(X.obs.view && X.obs.view.westShown === false);
  for (const [n, v] of Object.entries(A.obs.named)) {
    const x = X.obs.named[n] || { present: 0, vis: 0 };
    if (x.present < v.present) rows.push({ spot: '(island)', kind: 'named ' + n, expected: v.present, [label]: x.present, vs: 'A' });
    else if ((A.obs.always || []).includes(n) && x.vis < v.vis && !(westOff && WEST_CULLED.includes(n))) rows.push({ spot: '(island)', kind: 'named visible ' + n, expected: v.vis, [label]: x.vis, vs: 'A' });
  }
  // the culling itself must work: west in view => roofs shown (a roof hidden while the west is in view is caught above, westOff false)
  return rows;
}
module.exports = { namedRows, WEST_CULLED };
