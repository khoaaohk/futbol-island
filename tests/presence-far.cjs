#!/usr/bin/env node
'use strict';
// presence-far (Dec 22 2026): the presence tour's row "in view not drawn (game frame)" (scripts/dev/release/island-presence-page.js __ipGame) must
// not call a piece lost that the game hides on purpose: the low views switch what is past their content distance off for the length of the render
// and on again after (camViews/content.ts before(), userData.viewGated). It read 14-15 "lost" pieces by the north station at 185-232 m on a
// middle-tier phone (content distance 180 m). A piece that is missing for any other reason, or hidden close by, must still be reported.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), T = require('three'), base = path.resolve(__dirname, '..');
const w = globalThis.window = globalThis; globalThis.location = { search: '' }; globalThis.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 4);
new Function(fs.readFileSync(path.join(base, 'scripts/dev/release/island-presence-page.js'), 'utf8'))();
(async () => {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(66, .587, .5, 1034), root = new T.Group(); camera.position.set(0, 3, 0); camera.lookAt(0, 3, -10); camera.updateMatrixWorld(true); scene.add(root);
  const chunk = (name, z) => { const m = new T.Mesh(new T.BoxGeometry(4, 4, 4), new T.MeshStandardMaterial()); m.name = 'island-chunk-' + name; m.position.set(0, 3, z); root.add(m); m.updateMatrixWorld(true); return m; };
  const near = chunk('0:0:a', -40), mid = chunk('0:-3:b', -150), far1 = chunk('-1:-5:c', -200), far2 = chunk('-1:-5:d', -230); chunk('0:3:behind', 90);
  let hide = [], skip = null; const order = () => [near, mid, far1, far2];
  const renderer = { renderBufferDirect() {}, render(sc, cam) { for (const o of hide) { o.visible = false; o.userData.viewGated = true; } for (const o of order()) if (o.visible && o !== skip) this.renderBufferDirect(cam, sc, o.geometry, o.material, o); for (const o of hide) { o.visible = true; o.userData.viewGated = false; } } };
  w.__fi2 = { scene, camera, renderer }; const loop = setInterval(() => renderer.render(scene, camera), 5), run = async (h, s = null) => { hide = h; skip = s; const r = await w.__ipGame(0, 0, 400, 1000); assert.equal(r.inview, 4); return r; };
  let r = await run([]); assert.deepEqual([r.drawn, r.far, r.farFrom, r.lost], [4, 0, null, 0], 'all drawn');
  r = await run([far1, far2]); assert.deepEqual([r.drawn, r.far, r.lost], [2, 2, 0], 'past the content distance: not lost'); assert.ok(r.farFrom >= 195 && r.farFrom <= 200, 'nearest hidden ' + r.farFrom);
  r = await run([far1, far2], mid); assert.deepEqual([r.far, r.lost, r.lostNames], [2, 1, ['0:-3:b']], 'visible but not drawn: lost');
  r = await run([near, far1]); assert.deepEqual([r.far, r.lost, r.lostNames], [1, 1, ['0:0:a']], 'hidden 40 m away: lost');
  hide = []; near.visible = false; r = await w.__ipGame(0, 0, 400, 1000); assert.equal(r.inview, 3, 'switched off for good: not live (the other rows count it)'); near.visible = true;
  assert.equal(renderer.renderBufferDirect.length, 0, 'the hooks are taken off again'); clearInterval(loop); console.log('presence-far: ok (hidden far pieces are named as far, not lost; a real gap and a near one still count)');
})().catch(e => { console.error(e); process.exit(1); });
