/* island-presence page probe (scripts/dev/release/island-presence.cjs). Injected as an init script; defines window.__ipInv / __ipGame /
 * __ipSabotage. Read-only except: one extra off-screen render per spot with our own camera (into a small render target when one can be
 * made, else into a scissored corner of the canvas that the next game frame redraws), restoring renderer state + renderer.info after.
 * Uses only objects the page already has (window.__fi2.scene / renderer / camera): three's classes come from their constructors. */
(function () {
  const CHUNK = 'island-chunk-';
  // named landmarks that must exist by name (builders: trainRunning.ts island-line-trains, eastPier lighthouse beam, stadiumWorld roofs /
  // logo / nets, fields.ts pitch-surface, fieldLighting floodlights, train tunnel / catenary). ALWAYS = must stay visible up the chain.
  const NAMES = ['island-line-trains', 'train-a', 'train-b', 'train-c', 'train-catenary', 'train-tunnel', 'east-pier-lighthouse-beam',
    'east-pier-lighthouse-sweep', 'stadium-roof-west', 'stadium-roof-east', 'stadium-pitch-logo', 'stadium-goal-nets', 'stadium-floodlights',
    'pitch-surface', 'parking-garage', 'manhole-covers'];
  const ALWAYS = ['island-line-trains', 'train-catenary', 'stadium-roof-west', 'stadium-roof-east', 'stadium-pitch-logo', 'pitch-surface', 'stadium-floodlights'];
  // stadium-S1 (Dec 10 2026): with the DARK `&lag_stadium2=1` the old bowl is not built; the new stadium's named meshes (stadium2/mount.ts)
  // take its rows: the base (lower decks, gates, store fronts), the four tall sides (upper decks + roof ring) and the label atlas.
  const S2_ON = !/[?&](lag_stadium2|lag)=0(&|$)/.test(location.search); // release-rc (Dec 14): ON by default, off only on =0
  if (S2_ON) { const OLD = ['stadium-roof-west', 'stadium-roof-east', 'stadium-pitch-logo', 'stadium-goal-nets', 'stadium-floodlights'], NEW = ['stadium2-base', 'stadium2-east', 'stadium2-west', 'stadium2-north', 'stadium2-south', 'stadium2-labels'];
    for (const L of [NAMES, ALWAYS]) { for (let i = L.length - 1; i >= 0; i--) if (OLD.includes(L[i])) L.splice(i, 1); L.push(...(L === ALWAYS ? NEW.slice(0, 5) : NEW)); } }
  const chain = (o, scene) => { let p = o; for (; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true; } return false; };
  const matOk = m => (Array.isArray(m) ? m.some(x => x && x.visible !== false) : !!m && m.visible !== false);
  const vcount = g => { const a = g && g.attributes && g.attributes.position; return a ? a.count : 0; };
  function planes(cam) { // frustum planes from projection x view (Gribb-Hartmann), normalised
    const e = new cam.matrixWorld.constructor().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    const P = [[e[3] - e[0], e[7] - e[4], e[11] - e[8], e[15] - e[12]], [e[3] + e[0], e[7] + e[4], e[11] + e[8], e[15] + e[12]],
      [e[3] + e[1], e[7] + e[5], e[11] + e[9], e[15] + e[13]], [e[3] - e[1], e[7] - e[5], e[11] - e[9], e[15] - e[13]],
      [e[3] - e[2], e[7] - e[6], e[11] - e[10], e[15] - e[14]], [e[3] + e[2], e[7] + e[6], e[11] + e[10], e[15] + e[14]]];
    return P.map(p => { const l = Math.hypot(p[0], p[1], p[2]) || 1; return p.map(v => v / l); });
  }
  const inF = (pl, c, r) => pl.every(p => p[0] * c.x + p[1] * c.y + p[2] * c.z + p[3] >= -r);
  function chunkList(F) {
    const out = [], scene = F.scene, V = F.camera.position.constructor;
    scene.traverse(o => {
      if (!o.isMesh || !o.name || !o.name.startsWith(CHUNK)) return;
      const g = o.geometry; let c = new V(), r = 0;
      if (g && g.boundingSphere) { c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); r = g.boundingSphere.radius; }
      else if (g) { try { g.computeBoundingSphere(); c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); r = g.boundingSphere.radius; } catch (e) {} }
      const n = vcount(g);
      out.push({ o, c, r, filled: n > 0, slot: !!(g && g.name === 'island-pack-slot'), chain: chain(o, scene), mat: matOk(o.material) });
    });
    return out;
  }
  let RT = null, rtTried = false;
  function rtFor(F, W, H) { // a WebGLRenderTarget from a shadow map's constructor (three's classes are not global)
    if (RT || rtTried) return RT; rtTried = true;
    let C = null; F.scene.traverse(o => { if (!C && o.shadow && o.shadow.map && o.shadow.map.isWebGLRenderTarget) C = o.shadow.map.constructor; });
    if (C) { try { RT = new C(W, H, { depthBuffer: true }); } catch (e) { RT = null; } }
    return RT;
  }
  // one render of `scene` with `cam`; returns {px: Uint8Array|null, drawn:Set, tris}
  function shoot(F, cam, W, H, hide) {
    const R = F.renderer, scene = F.scene, info = R.info && R.info.render ? { ...R.info.render } : null;
    const orig = R.renderBufferDirect, drawn = new Set(); let tris = 0;
    R.renderBufferDirect = function (c, s, g, m, o) {
      if (c === cam && o) { drawn.add(o); if (o.name && o.name.startsWith(CHUNK)) { const ic = g.index ? g.index.count : vcount(g); const dc = g.drawRange && Number.isFinite(g.drawRange.count) ? Math.min(ic, g.drawRange.count) : ic; tris += dc / 3; } }
      return orig.apply(this, arguments);
    };
    const hidden = []; if (hide) for (const h of hide) if (h.visible) { h.visible = false; hidden.push(h); }
    let px = null;
    const prevRT = R.getRenderTarget(), prevAuto = R.autoClear, rt = rtFor(F, W, H);
    try {
      if (rt) { R.setRenderTarget(rt); R.autoClear = true; R.clear(); R.render(scene, cam); px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); }
      else { R.setRenderTarget(null); R.render(scene, cam); } // fallback (no render target class found): draw counts only, no pixels (the next game frame redraws the canvas)
    } finally {
      R.setRenderTarget(prevRT); R.autoClear = prevAuto; R.renderBufferDirect = orig; for (const h of hidden) h.visible = true;
      if (info) Object.assign(R.info.render, info);
    }
    return { px, drawn, tris };
  }
  function mkCam(F, s, W, H) {
    const C = F.camera.constructor, cam = new C(50, W / H, 0.5, 2000), y = s.y || 0, off = s.cam || [0, 70, 90];
    cam.layers.mask = F.camera.layers.mask; cam.position.set(s.x + off[0], y + off[1], s.z + off[2]);
    cam.lookAt(s.x, y, s.z); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    return cam;
  }
  // the inventory: per spot, chunk + live-object + pixel counts from our own camera; plus named landmarks (global)
  window.__ipInv = function (spots, opts) {
    opts = opts || {}; const F = window.__fi2;
    if (!F || !F.scene || !F.renderer || !F.camera) return { err: 'no __fi2.scene/renderer/camera' };
    const W = opts.w || 256, H = opts.h || 160, all = chunkList(F), scene = F.scene, layer = F.camera.layers.mask;
    const chunkMeshes = all.map(c => c.o), res = { spots: {}, total: { chunks: all.length, filled: all.filter(c => c.filled).length, slots: all.filter(c => c.slot).length, live: 0 }, named: {}, rt: true };
    for (const c of all) if (c.filled && c.chain && c.mat && (c.o.layers.mask & layer)) res.total.live++;
    for (const s of spots) {
      const cam = mkCam(F, s, W, H), pl = planes(cam), near = all.filter(c => Math.hypot(c.c.x - s.x, c.c.z - s.z) <= s.r);
      const live = near.filter(c => c.filled && c.chain && c.mat && (c.o.layers.mask & cam.layers.mask));
      const inview = live.filter(c => inF(pl, c.c, 0));
      const a = shoot(F, cam, W, H, null);
      const b = a.px ? shoot(F, cam, W, H, chunkMeshes) : null;
      let cover = null;
      if (a.px && b && b.px) { let d = 0; for (let i = 0; i < a.px.length; i += 4) if (Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]) > 30) d++; cover = +(d / (W * H)).toFixed(4); }
      else res.rt = false;
      const drawnNear = inview.filter(c => a.drawn.has(c.o)).length;
      let liveDrawn = 0; for (const o of a.drawn) if (!(o.name && o.name.startsWith(CHUNK))) liveDrawn++;
      const lostNames = inview.filter(c => !a.drawn.has(c.o)).slice(0, 4).map(c => c.o.name.slice(CHUNK.length, CHUNK.length + 24));
      res.spots[s.id] = { present: near.length, filled: near.filter(c => c.filled).length, slots: near.filter(c => c.slot && !c.filled).length,
        hidden: near.filter(c => c.filled && !(c.chain && c.mat && (c.o.layers.mask & cam.layers.mask))).length,
        live: live.length, inview: inview.length, drawn: drawnNear, lost: inview.length - drawnNear, lostNames,
        tris: Math.round(a.tris), cover, liveDrawn };
    }
    const cnt = {}; for (const n of NAMES) cnt[n] = { present: 0, vis: 0 };
    scene.traverse(o => { if (o.name && cnt[o.name]) { cnt[o.name].present++; if (chain(o, scene)) cnt[o.name].vis++; } });
    res.named = cnt; res.always = ALWAYS;
    // the stadium roofs (and the west chunks) are view-culled by the game: world.ts updateCoralCay hides them while the game camera's
    // frustum misses the west region (westShown). Record that, so a hidden roof with the west out of view is not read as missing.
    { const Wd = F.world; const c = F.camera, d = new c.position.constructor(); c.getWorldDirection(d);
      res.view = { westShown: Wd && typeof Wd.westShown === 'boolean' ? Wd.westShown : null, cam: [c.position.x, c.position.y, c.position.z].map(Math.round), dir: [d.x, d.y, d.z].map(v => +v.toFixed(2)), fov: c.fov, aspect: +(c.aspect || 0).toFixed(3), far: c.far }; }
    const A = window.__fiArea ? window.__fiArea() : null; res.area = A ? { phase: A.phase, resident: A.resident, packs: A.packs, pending: A.pending, queue: A.queue, fills: A.fills, releases: A.releases, fails: A.fails } : null;
    res.pb = F.prebuilt ? F.prebuilt.active + '/' + F.prebuilt.phase : null;
    const p = F.player && F.player.root && F.player.root.position; res.at = p ? [Math.round(p.x), Math.round(p.y), Math.round(p.z)] : null;
    return res;
  };
  // the game's OWN next frame: chunks near (x,z) that are live + inside the game camera's frustum but not drawn by it
  // Dec 22 2026: the low views hide what is past their content distance (camViews/content.ts: 130 m weak, 180 m middle phones) only for the
  // length of the render and show it again after: looked at here it is "visible, not drawn" and read as lost (14-15 pieces by the north
  // station from the Arcade). So the hidden ones (userData.viewGated) are noted DURING the render: `far` = that many, `farFrom` = the nearest
  // one's edge (m from the camera). One hidden nearer than FAR_MIN still counts as lost: the shortest distance in use is 65 m (LAND_GUARD).
  const FAR_MIN = 60;
  window.__ipGame = function (x, z, r, timeoutMs) {
    const F = window.__fi2; if (!F || !F.renderer) return Promise.resolve(null);
    const R = F.renderer, gcam = F.camera, orig = R.renderBufferDirect, drawn = new Set(), gated = new Set(); let frames = 0, looked = false;
    R.renderBufferDirect = function (c, s, g, m, o) {
      if (c === gcam && o) { drawn.add(o); if (!looked) { looked = true; F.scene.traverse(q => { if (!q.visible && q.userData && q.userData.viewGated === true) gated.add(q); }); } }
      return orig.apply(this, arguments);
    };
    const origRender = R.render; let wrapped = true;
    R.render = function (sc, cam) { if (cam === gcam && sc === F.scene) looked = false; const out = origRender.apply(this, arguments); if (cam === gcam && sc === F.scene) frames++; return out; };
    return new Promise(res => {
      const t0 = performance.now();
      const tick = () => {
        if (frames >= 2 || performance.now() - t0 > (timeoutMs || 1500)) {
          if (wrapped) { R.render = origRender; R.renderBufferDirect = orig; wrapped = false; }
          // the planes of the camera as it was drawn last
          if (!frames) { res({ frames: 0, lost: 0, lostNames: [] }); return; }
          const pl = planes(gcam), all = chunkList(F).filter(c => Math.hypot(c.c.x - x, c.c.z - z) <= r);
          const live = all.filter(c => c.filled && c.chain && c.mat && (c.o.layers.mask & gcam.layers.mask)), inview = live.filter(c => inF(pl, c.c, 0));
          const q = gcam.position, edge = c => Math.hypot(c.c.x - q.x, c.c.y - q.y, c.c.z - q.z) - c.r, undrawn = inview.filter(c => !drawn.has(c.o)), far = undrawn.filter(c => gated.has(c.o) && edge(c) >= FAR_MIN), lost = undrawn.filter(c => !far.includes(c));
          res({ frames, near: all.length, live: live.length, inview: inview.length, drawn: inview.length - undrawn.length, far: far.length, farFrom: far.length ? Math.round(Math.min(...far.map(edge))) : null, lost: lost.length, lostNames: lost.slice(0, 4).map(c => c.o.name.slice(13, 37)) });
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  };
  // area-refill (Dec 4 2026): EMPTY island-chunk slots near the player (a released / never refilled pack: the mesh is there, visible, with
  // no vertices). ring = sphere edge within `ring` m of the player (KEEP_R 150); view = in the game camera's frustum within `far` m;
  // n200 = centre within 200 m + radius (the phone script's 414-chunk set). Per pack (window.__fiAreaWhy, when the build has it).
  window.__ipEmpty = function (ring, far) {
    const F = window.__fi2; if (!F || !F.player) return null; const q = F.player.root.position, cam = F.camera;
    try { cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); } catch (e) {}
    const pl = planes(cam), out = { x: Math.round(q.x), z: Math.round(q.z), ring: 0, view: 0, n200: 0, keys: [] };
    for (const c of chunkList(F)) { if (c.filled || !c.slot) continue; const d = Math.hypot(c.c.x - q.x, c.c.z - q.z);
      const inRing = d - c.r <= (ring || 150), inView = d - c.r <= (far || 220) && inF(pl, c.c, c.r), n200 = d < 200 + c.r;
      if (inRing) out.ring++; if (inView) out.view++; if (n200) out.n200++;
      if (inRing || inView) out.keys.push([c.o.name.slice(CHUNK.length), Math.round(d - c.r), inRing ? 'ring' : 'view']); }
    out.why = typeof window.__fiAreaWhy === 'function' ? window.__fiAreaWhy(out.keys.map(k => k[0])) : null; out.keys = out.keys.slice(0, 12);
    out.area = window.__fiArea ? (({ phase, resident, residentMB, pending, queue, fills, releases }) => ({ phase, resident, residentMB: +(residentMB || 0).toFixed(1), pending, queue, fills, releases }))(window.__fiArea()) : null;
    return out;
  };
  // --sabotage self-test: hide (mode 'hide') or dispose (mode 'dispose') every chunk mesh within r of (x,z): the missing-town failure
  window.__ipSabotage = function (x, z, r, mode) {
    const F = window.__fi2; let n = 0;
    for (const c of chunkList(F)) if (Math.hypot(c.c.x - x, c.c.z - z) <= r) {
      if (mode === 'dispose') { try { c.o.geometry.dispose(); c.o.geometry = new c.o.geometry.constructor(); } catch (e) {} } else c.o.layers.mask = 0; // (visible=false is undone by the game's own per-frame visibility code)
      n++;
    }
    return n;
  };
})();
