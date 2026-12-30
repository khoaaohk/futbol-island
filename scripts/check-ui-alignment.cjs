// UI alignment safeguard (owner, Nov 24 2026: "ALL new designs"). Every visible button / pill / chip / badge / toast / tag whose
// text is one centred line: the text's box (a DOM Range's client rects: the font's ascent + descent box of the glyphs) must sit in
// the middle of the element's content box (border + padding removed). FAIL when off by more than 1.5 px vertically, or more than
// 2 px horizontally when the text is centred and alone. Measured twice 400 ms apart; only offenders seen both times count (no
// animation frames). Whole pages (below the fold too). Covers the site templates and the game states, phone 390x844 + desktop 1280x800.
// Allowlist: scripts/ui-align-allowlist.json  [{ "match": "<regex on the element descriptor>", "where": "<optional regex on the
// state>", "reason": "..." }]. A matched offender is listed as allowed, never as a failure.
// Needs a dev or production server: NEXT_DIST_DIR=.next-align npx next dev -p 9189   (never 8092 / 9160)
// Run: npm run check:ui-align -- --port=9189 | --url=https://futbolisland.app [--only=site|game] [--vp=phone|desktop] [--json=<file>] [--shots=<dir>] [--report]
//      [--paths=/marketing,/marketing/overview]: measure only these site pages (no discovery, no game rooms; use with --only=site).
//      [--states=map]: only the game's screens whose name matches (a look while fixing; the whole list before a release; use with --only=game).
//      --offline: no address but this machine's (a production build carries the live relay's).   --report: print and exit 0 even with offenders. ONE headless Chrome (--mute-audio), closed at the end.
const { chromium } = require('playwright');
const { approachTrain, seekTrain } = require('./dev/release/train-platform.cjs');
const fs = require('fs'), path = require('path');
const arg = (k, d) => { const a = process.argv.find((s) => s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const has = (k) => process.argv.includes(`--${k}`);
const port = arg('port'), only = arg('only', ''), vpOnly = arg('vp', ''), jsonOut = arg('json', ''), shots = arg('shots', '');
// --url=<origin> (Nov 24 2026 live audit): measure a deployed site instead (e.g. https://futbolisland.app). The game states that
// move the player through __fi2.teleport / location are left off there by design (lib/dev/debugHooks.ts): they show as "not covered".
const urlArg = arg('url', '').replace(/\/$/, '');
if (!urlArg && (!port || ['8092', '9160', '8800'].includes(port))) { console.error('give --port=<n> (not 8092 / 9160 / 8800) or --url=<origin>'); process.exit(2); }
if (shots) fs.mkdirSync(shots, { recursive: true });
const url = urlArg || `http://localhost:${port}`;
const statesOnly = arg('states', ''), gameQs = arg('qs', '');// --qs=look=comic: extra query for the game room (/play), e.g. the comic look (Nov 29 2026)
const allow = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'ui-align-allowlist.json'), 'utf8')); } catch { return []; } })();
const VIEWPORTS = [{ name: 'phone', vp: { width: 390, height: 844 }, mobile: true }, { name: 'desktop', vp: { width: 1280, height: 800 }, mobile: false }, { name: 'tablet', vp: { width: 820, height: 1180 }, mobile: true, opt: true },
  // LANDSCAPE (Dec 21 2026): the island plays sideways too: --vp=land (844x390) / --vp=land2 (932x430), on request like the tablet
  { name: 'land', vp: { width: 844, height: 390 }, mobile: true, opt: true }, { name: 'land2', vp: { width: 932, height: 430 }, mobile: true, opt: true }]
  .filter((v) => vpOnly ? v.name === vpOnly : !v.opt);// --vp=tablet (820x1180) only on request
const found = new Map(); const covered = []; const missed = []; let checkedTotal = 0;

// ---- the in-page measurement (no closures: runs in the page)
function measureInPage(where) {
  const KIND = /(pill|chip|badge|toast|btn|button|cta)/i, TAG = /(^|[_-])tags?([_-]|$)|Tag(s)?([_-]|$)/;
  // `where` (Dec 27 2026, both sides of the map): the host of a shadow root to measure in place of the page; the names on the map's papers (drawn as SVG) are measured with it
  const base = where ? document.querySelector(where)?.shadowRoot : document; if (!base) return { checked: 0, out: [], skip: { 'no such root': 1 } };
  const els = new Set(base.querySelectorAll('button,[role="button"],a,span,div,li,p,output,label'));
  const out = []; let checked = 0; const skip = {};const S = (k) => { skip[k] = (skip[k] || 0) + 1; };
  const vw = innerWidth;
  const visible = (el) => { if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e); if (+c.opacity < .05) return false; if (c.transform && c.transform !== 'none') { const m = c.transform.match(/matrix\(([^,]+),([^,]+),([^,]+),([^,]+)/); if (m && (Math.abs(Math.hypot(+m[1], +m[2]) - 1) > .01 || Math.abs(Math.hypot(+m[3], +m[4]) - 1) > .01)) return false; } } return true; };
  for (const el of els) {
    const cls = typeof el.className === 'string' ? el.className : '';
    const isBtn = el.tagName === 'BUTTON' || el.getAttribute('role') === 'button';
    if (!isBtn && !KIND.test(cls) && !TAG.test(cls) && !el.matches('.ud-spot > span')/* a name on the sea's map */) continue;
    if (el.closest('svg')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 12 || r.height < 12 || r.right <= 0 || r.left >= vw) { S('size/offscreen'); continue; }
    // its text nodes (visible ones), as client rects
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), rects = [], parents = new Set(); let text = '', n;
    while ((n = tw.nextNode())) { if (!n.textContent.trim()) continue; const pe = n.parentElement, pr = pe.getBoundingClientRect(); if (pr.width <= 2 || pr.height <= 2) continue; const pc = getComputedStyle(pe); if (pc.visibility === 'hidden' || pc.position === 'absolute' && pc.clip && pc.clip !== 'auto') continue;
      const rg = document.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) if (q.width > .5 && q.height > .5) rects.push(q); text += n.textContent; parents.add(pe); }
    text = text.replace(/\s+/g, ' ').trim();
    if (!rects.length || !text || text.length > 48) { S('no text / long'); continue; }
    if (!visible(el)) { S('hidden'); continue; }
    // one line: every text rect overlaps the first one's band
    const t0 = Math.min(...rects.map((q) => q.top)), b0 = Math.max(...rects.map((q) => q.bottom)), h0 = Math.max(...rects.map((q) => q.height));
    if (b0 - t0 > h0 * 1.45) { S('multi-line'); continue; }
    // a layout with something stacked above / below the text (icon over a label, two rows): not a single-line control
    let stacked = false, sideKids = false;
    for (const k of el.querySelectorAll('*')) { const kr = k.getBoundingClientRect(); if (kr.width < 2 || kr.height < 2) continue;
      const kidText = [...k.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      if (kr.bottom <= t0 + 1 || kr.top >= b0 - 1) { stacked = true; break; }
      if (!kidText && !k.querySelector('*') && k.textContent.trim() === '' ) sideKids = true; }
    if (stacked) { S('stacked'); continue; }
    const cs = getComputedStyle(el), px = (v) => parseFloat(v) || 0;
    const cl = r.left + px(cs.borderLeftWidth) + px(cs.paddingLeft), cr = r.right - px(cs.borderRightWidth) - px(cs.paddingRight);
    const ct = r.top + px(cs.borderTopWidth) + px(cs.paddingTop), cb = r.bottom - px(cs.borderBottomWidth) - px(cs.paddingBottom);
    if (cb - ct < 4) continue;
    const tl = Math.min(...rects.map((q) => q.left)), tr = Math.max(...rects.map((q) => q.right));
    // text taller than its box (clipped / overflowing line-height): the box is the line, skip
    if (b0 - t0 > (cb - ct) + 1) { S('text>box'); continue; }
    checked++;
    const dy = ((t0 + b0) / 2) - ((ct + cb) / 2);
    const centred = cs.textAlign === 'center' || ((cs.display.includes('flex') || cs.display.includes('grid')) && (cs.justifyContent === 'center' || cs.placeContent?.includes('center') || cs.justifyItems === 'center')) || el.tagName === 'BUTTON' && cs.textAlign !== 'left' && cs.textAlign !== 'start' && !cs.display.includes('flex');
    const fits = tr - tl <= cr - cl + .5;
    // horizontal only for one text run (a label + a count badge in its own span is laid out on purpose)
    const dx = centred && !sideKids && fits && parents.size === 1 ? ((tl + tr) / 2) - ((cl + cr) / 2) : 0;
    if (Math.abs(dy) > 1.5 || Math.abs(dx) > 2) {
      const tok = cls.split(/\s+/).filter(Boolean).map((c) => c.replace(/__[A-Za-z0-9_-]{4,6}$/, '').replace(/^[A-Za-z0-9]+-module(__|_)/, '')).slice(0, 2).join('.');
      const data = [...el.attributes].map((a) => a.name).filter((a) => a.startsWith('data-')).slice(0, 1).join('');
      out.push({ d: `${el.tagName.toLowerCase()}${tok ? '.' + tok : ''}${data ? '[' + data + ']' : ''} "${text.slice(0, 28)}"`, dy: +dy.toFixed(1), dx: +dx.toFixed(1), h: Math.round(r.height) });
    }
  }
  if (!where) for (const g of document.querySelectorAll('dialog[open] g[data-map-label]')) { const paper = [...g.children].filter((e) => e.tagName === 'rect').pop(), t = g.querySelector('text'), withSign = [...g.children].some((e) => e.tagName === 'g' || e.tagName === 'path'); if (!paper || !t) continue;
    const a = paper.getBoundingClientRect(), b = t.getBoundingClientRect(); if (!a.width || a.right <= 0 || a.left >= vw) continue; checked++; const dy = (b.top + b.bottom) / 2 - (a.top + a.bottom) / 2, dx = withSign ? 0 : (b.left + b.right) / 2 - (a.left + a.right) / 2;/* a station's paper holds its train and its name */
    if (Math.abs(dy) > 1.5 || Math.abs(dx) > 2) out.push({ d: `map name "${t.textContent.slice(0, 28)}"`, dy: +dy.toFixed(1), dx: +dx.toFixed(1), h: Math.round(a.height) }); }
  return { checked, out, skip };
}

async function measure(p, state, vpName, root) {
  const a = await p.evaluate(measureInPage, root).catch((e) => ({ checked: 0, out: [], err: e.message }));
  await p.waitForTimeout(400);
  const b = await p.evaluate(measureInPage, root).catch(() => ({ checked: 0, out: [] }));
  const keep = a.out.filter((o) => b.out.some((q) => q.d === o.d && Math.abs(q.dy - o.dy) < .6 && Math.abs(q.dx - o.dx) < .6));
  checkedTotal += a.checked; if (has('debug')) console.log(state, vpName, a.checked, JSON.stringify(a.skip)); covered.push(`${state}/${vpName}(${a.checked})`);
  for (const o of keep) {
    const key = o.d; const rule = allow.find((r) => new RegExp(r.match).test(o.d) && (!r.where || new RegExp(r.where).test(state)));
    const prev = found.get(key); const where = `${state}/${vpName}`;
    if (prev) { if (!prev.where.includes(where)) prev.where.push(where); if (Math.abs(o.dy) + Math.abs(o.dx) > Math.abs(prev.dy) + Math.abs(prev.dx)) Object.assign(prev, { dy: o.dy, dx: o.dx }); }
    else found.set(key, { ...o, where: [where], allowed: rule ? rule.reason : '' });
  }
  if (shots) await p.screenshot({ path: path.join(shots, `${vpName}-${state.replace(/\W+/g, '-')}.png`) }).catch(() => {});
}

async function newPage(b, v) {
  const ctx = await b.newContext({ viewport: v.vp, isMobile: v.mobile, hasTouch: v.mobile, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { try { localStorage.setItem('fi2-welcome-v1', 'completed'); localStorage.setItem('fi2-public-hint-v1', 'card hint'); } catch { /* */ }
    const n = Date.now.bind(Date); window.__skew = 0; Date.now = () => n() + window.__skew; });
  await ctx.route('**/api/build-id', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  const p = await ctx.newPage(); return { ctx, p };
}
const go = async (p, u) => { await p.goto(url + u, { timeout: 300000, waitUntil: 'domcontentloaded' }); await p.waitForLoadState('load', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1800); };
const firstLink = (p, prefix) => p.evaluate((pre) => { const a = [...document.querySelectorAll('a[href]')].map((x) => x.getAttribute('href')).find((h) => h.startsWith(pre) && h.length > pre.length && !h.includes('#')); return a || null; }, prefix);

async function site(b, v) {
  const { ctx, p } = await newPage(b, v);
  const pathsArg = arg('paths', '');
  if (pathsArg) { for (const u of pathsArg.split(',')) { try { await go(p, u); await measure(p, u, v.name); } catch (e) { missed.push(`${u}/${v.name}: ${e.message.slice(0, 60)}`); } } await ctx.close(); return; }
  const fixed = [['home', '/'], ['games', '/games'], ['library', '/library'], ['marketing', '/marketing'], ['books', '/books'], ['tools', '/tools'], ['skill-moves', '/learn/soccer-skill-moves']/* Nov 26 2026: the skill-moves hub */];
  const discover = [['game-page', '/games', '/games/'], ['book', '/books', '/books/'], ['tool', '/tools', '/tools/'], ['rule', '/learn/soccer-rules', '/learn/soccer-rules/'],
    ['term', '/learn/soccer-terms', '/learn/soccer-terms/'], ['quiz', '/learn/quizzes', '/learn/quizzes/'], ['skill-move', '/learn/soccer-skill-moves', '/learn/soccer-skill-moves/'], ['es-home', null, '/es'], ['es-games', '/es', '/es/games'], ['es-learn', '/es', '/es/learn/']];
  for (const [name, u] of fixed) { try { await go(p, u); await measure(p, name, v.name); } catch (e) { missed.push(`${name}/${v.name}: ${e.message.slice(0, 60)}`); } }
  for (const [name, from, pre] of discover) {
    try { let u = pre; if (from) { await go(p, from); u = await firstLink(p, pre); } if (!u) { missed.push(`${name}/${v.name}: no ${pre} link`); continue; } await go(p, u); await measure(p, `${name} ${u}`, v.name); }
    catch (e) { missed.push(`${name}/${v.name}: ${e.message.slice(0, 60)}`); }
  }
  for (const [name, u] of [['arcade-room', '/arcade'], ['arcade-cabinet', '/arcade?game=kitrush'], ['museum', '/museum'], ['konbini', '/konbini'], ['kit-shop', '/shop']]) {
    try { await go(p, u); await p.waitForTimeout(4000); for (let i = 0; i < 3; i++) await p.click('button:visible:has-text("Skip")', { timeout: 400 }).catch(() => {}); await measure(p, name, v.name); }
    catch (e) { missed.push(`${name}/${v.name}: ${e.message.slice(0, 60)}`); }
  }
  await ctx.close();
}

async function game(b, v) {
  const { ctx, p } = await newPage(b, v); const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  const tryState = async (name, fn, root) => { if (statesOnly && !new RegExp(statesOnly).test(name)) return; try { const ok = await fn(); if (ok === false) { missed.push(`${name}/${v.name}: not reached`); return; } await measure(p, name, v.name, root); } catch (e) { missed.push(`${name}/${v.name}: ${e.message.slice(0, 70)}`); } };
  const esc = async () => { for (let i = 0; i < 3; i++) { if (!(await p.locator('dialog[open]').count())) break; await p.keyboard.press('Escape'); await p.waitForTimeout(500); } };
  await p.goto(url + '/play?from=arcade' + (gameQs ? '&' + gameQs : ''), { timeout: 300000 }); await p.waitForTimeout(3000);
  for (let i = 0; i < 90 && !(await p.evaluate(() => !!window.__fi2)); i++) {
    for (const t of ['I saved it', 'Get my code', 'Play']) await p.click(`button:visible:has-text("${t}")`, { timeout: 300 }).catch(() => {});
    if (i === 0) await p.click('[data-title-start]', { timeout: 4000 }).catch(() => {});
    await p.waitForTimeout(2000);
  }
  const ready = () => p.waitForFunction(() => !!window.__fi2 && !!window.__fi2.trainRide && !!window.__fi2.trains && !!window.__fi2.renderer && !document.querySelector('[data-island-return-loading]'), null, { timeout: 300000 });
  // a dev server can restart mid-load (memory threshold): one reload
  await ready().catch(async () => { await p.reload({ timeout: 300000 }); await p.waitForTimeout(3000); for (const t of ['I saved it', 'Get my code', 'Play']) await p.click(`button:visible:has-text("${t}")`, { timeout: 500 }).catch(() => {}); await ready(); });
  await p.waitForTimeout(3000); await esc();
  await tryState('island-hud', async () => true);
  // the map, and its other side (Dec 27 2026): the sheet turned over on land, turned back again
  const seaButton = (root, sel) => p.evaluate(([r, q]) => { const e = document.querySelector(r)?.shadowRoot?.querySelector(q); e?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 })); return !!e; }, [root, sel]);
  const seaMap = (root) => p.waitForFunction((r) => { const e = document.querySelector(r)?.shadowRoot?.querySelector('.ud-chart'); return e && e.hasAttribute('data-on') && e.querySelector('.ud-spot'); }, root, { timeout: 15000 }).then(() => p.waitForTimeout(700)).then(() => true);
  const turnOver = () => p.evaluate(() => { const e = [...document.querySelectorAll('dialog[open] button')].find((x) => x.textContent.trim() === 'Sea map'); e?.click(); return !!e; });
  // what both sides share stands at the same place of the screen (owner: "both maps need to look the same"): Done, title, key, frame, arrows, the turn's button
  const sheet = (root) => p.evaluate((q) => { const r = q ? document.querySelector(q)?.shadowRoot : document.querySelector('dialog[open]'); if (!r) return null; const out = {}, put = (k, e) => { const b = e?.getBoundingClientRect(); if (b?.width) out[k] = [b.left, b.top, b.right, b.bottom]; }, btn = (t) => [...r.querySelectorAll('button')].find((e) => e.textContent.trim() === t);
    put('Done', btn('Done')); const words = document.createRange(); words.selectNodeContents(r.querySelector('h2')); put('title', words); put('frame', r.querySelector(q ? '.ud-frame' : '[class*="frame"]')); for (const d of ['up', 'left', 'right', 'down']) put('arrow ' + d, r.querySelector(q ? `.ud-go-way[data-way=${d}]` : `button[data-dir=${d}]`));
    const k = r.querySelector(q ? '.ud-key' : '[data-map-legend]')?.getBoundingClientRect(), t = btn(q ? 'Island map' : 'Sea map')?.getBoundingClientRect(); if (k) out.key = [k.top, k.bottom]; if (t) out.turn = [t.left, t.top, t.bottom]; return out; }, root); let island = null;
  // the header at every width (owner, Dec 29 2026: the switch stands across from Done): title whole, on one line, in the middle, clear of both buttons, the same on both sides
  const HEADERS = { phone: [[320, 568], [320, 640], [360, 640], [375, 667], [390, 844], [430, 932]], land: [[568, 320], [667, 375], [844, 390]], tablet: [[768, 1024], [820, 1180]], desktop: [[1024, 768], [1280, 800], [1440, 900]] };
  const header = (root) => p.evaluate((q) => { const r = q ? document.querySelector(q)?.shadowRoot : document.querySelector('dialog[open]'); if (!r) return null; const words = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g; }, box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, btn = (t) => [...r.querySelectorAll('button')].find((e) => e.textContent.trim() === t), h = r.querySelector('h2'), t = btn(q ? 'Island map' : 'Sea map');
    return { title: box(words(h)), rows: Math.max(...[h, t].map((e) => new Set([...words(e).getClientRects()].map((c) => Math.round(c.top))).size)), turn: box(t), text: box(words(t)), done: box(btn('Done')) }; }, root);
  const headers = async () => { const say = (what, d, off) => found.set(what, { d: what + ': ' + d, dy: +off.toFixed(1), dx: 0, h: 0, where: ['travel-map-sea/' + v.name], allowed: '' });
    for (const [w, h] of HEADERS[v.name] || []) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(600); const both = [await header(null), await header('[data-sea-side]')];
      both.forEach((q, i) => { const at = `map header ${w}x${h}, ${i ? 'sea' : 'island'}`; checkedTotal += 4; if (!q) return say(at, 'not there', 99); const off = (q.title[0] + q.title[2]) / 2 - (q.turn[0] + q.done[2]) / 2, gap = Math.min(q.title[0] - q.turn[2], q.done[0] - q.title[2]);
        if (q.rows !== 1) say(at + ' lines', q.rows + ' lines', q.rows); if (Math.abs(off) > 1.5) say(at + ' middle', `title ${off.toFixed(1)} px off the middle`, off); if (gap < 6) say(at + ' gap', `${gap.toFixed(1)} px between the title and a button`, 6 - gap); if (q.turn[0] < 0 || q.done[2] > w || q.text[0] < q.turn[0] + 3 || q.text[2] > q.turn[2] - 3) say(at + ' edge', 'a button leaves the window, or its words the button', 9); });
      if (both[0] && both[1]) for (const k of ['title', 'done']) { const off = Math.max(...both[0][k].map((n, i) => Math.abs(n - both[1][k][i]))); checkedTotal++; if (off > 1) say(`map header ${w}x${h}, both sides: ${k}`, 'not the same place', off); } }
    await p.setViewportSize(v.vp); await p.waitForTimeout(600); };
  await tryState('travel-map', async () => { /* sideways the round map is folded away: its own button all the same */if (v.name.startsWith('land')) await p.evaluate(() => document.getElementById('corner-map').click()); else await p.click('[aria-label="View map"]', { timeout: 5000 }); await p.waitForTimeout(1500); island = await sheet(null); return true; });
  await tryState('travel-map-sea', async () => { if (!(await turnOver()) || !(await seaMap('[data-sea-side]'))) return false; const sea = await sheet('[data-sea-side]');
    for (const k of new Set([...Object.keys(island || {}), ...Object.keys(sea || {})])) { const a = island?.[k], b = sea?.[k], off = a && b ? Math.max(...a.map((n, i) => Math.abs(n - b[i]))) : 99; checkedTotal++; if (off > 1) found.set(`both sides of the map: ${k} (${v.name})`, { d: `both sides of the map: ${k}, island ${JSON.stringify(a?.map(Math.round))} sea ${JSON.stringify(b?.map(Math.round))}`, dy: +off.toFixed(1), dx: 0, h: 0, where: ['travel-map-sea/' + v.name], allowed: '' }); }
    await headers(); return true; }, '[data-sea-side]');
  await tryState('travel-map-back', async () => { if (!(await seaButton('[data-sea-side]', '.ud-turn'))) return false; await p.waitForTimeout(700); return true; }); await esc(); await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  await tryState('backpack', async () => {
    const xy = await p.evaluate(() => { const f = window.__fi2, V = f.camera.position.constructor, w = new V(); f.player.root.getWorldPosition(w); w.y += .9; const s = w.project(f.camera), r = f.renderer.domElement.getBoundingClientRect(); return { x: r.left + (s.x + 1) / 2 * r.width, y: r.top + (1 - s.y) / 2 * r.height }; });
    if (v.mobile) await p.touchscreen.tap(xy.x, xy.y); else await p.mouse.click(xy.x, xy.y);
    await p.waitForTimeout(1500); const tg = p.locator('[data-view-toggle] button:has-text("Backpack"), [data-view-toggle] [role="radio"]:has-text("Backpack")').first();
    if (!(await tg.count())) return false; await tg.click(); await p.waitForTimeout(1200); return !!(await p.$('[data-backpack]')); }); await esc();
  await tryState('stamp-book', async () => { await p.evaluate(() => window.dispatchEvent(new CustomEvent('fi2-open-stamp-book', { detail: {} }))); await p.waitForTimeout(1500); return !!(await p.$('[data-stamp-book]')); }); await esc();
  const fuelShown = () => p.evaluate(() => { const e = document.querySelector('[data-job-wallet]'); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; });
  // ---- the Summit 5s practice pitch (Nov 24 2026): the practice HUD (camera, Exit, drill card, toast) and the drill editor's tray
  await tryState('practice-hud', async () => { await p.evaluate(() => { const f = window.__fi2, c = f.practice.pitch; f.teleport(c.x - 6, c.z + 2, 0); }); await p.waitForTimeout(1200); if (await fuelShown()) missed.push(`practice-fuel/${v.name}: the energy (fuel) readout shows while practising`); return !!(await p.$('[data-practice-card]')); });
  await tryState('practice-edit', async () => { await p.click('[data-practice-edit]', { timeout: 3000 }); await p.waitForTimeout(900); await p.click('[data-practice-add="cone-blue"]', { timeout: 3000 }); await p.waitForTimeout(500); return !!(await p.$('[data-practice-selected]')); });
  await p.click('[data-practice-done]', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(400); await p.click('[data-practice-exit]', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(800);
  // ---- the Café by the Sea (Nov 24 2026, lib/town/seasideCafe.ts): the Visit café pill on its deck
  await tryState('cafe-visit', async () => { await p.evaluate(() => window.__fi2.teleport(707, -90.2, Math.PI)); await p.waitForTimeout(2500); return !!(await p.$('[data-cafe-go]:not([hidden])')); });
  // ---- the café's view seat (Nov 25 2026, lib/town/cafeSeat.ts): the Sit pill by the bench, then Stand up while seated (the view note toast)
  await tryState('cafe-sit', async () => { await p.evaluate(() => window.__fi2.teleport(711.6, -90.4, 0)); await p.waitForTimeout(2500); return !!(await p.$('[data-cafe-sit]:not([hidden])')); });
  await tryState('cafe-seated', async () => { await p.click('[data-cafe-sit]', { timeout: 3000 }); await p.waitForTimeout(1500); return !!(await p.$('[data-cafe-sit]:not([hidden])')); });
  await p.click('[data-cafe-sit]', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(800);
  // the balance board on the surf deck (Dec 25 2026): the pill beside it, then the drill's plate and its buttons
  await tryState('surf-board-pill', async () => { await p.evaluate(() => window.__fi2.teleport(80.3, -424.7, 0)); await p.waitForFunction(() => window.__surfIsle?.people?.ready, null, { timeout: 30000 }); await p.waitForTimeout(2500); return !!(await p.$('[data-surf-board]:not([hidden])')); });
  await tryState('surf-board-ready', async () => { await p.evaluate(() => document.querySelector('[data-surf-board]').click()); await p.waitForSelector('[data-deck-drill=ready]', { timeout: 9000 }); await p.waitForTimeout(500); return true; });
  await tryState('surf-board-run', async () => { await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(300); return !!(await p.$('[data-deck-drill=run]')); });
  await tryState('surf-board-fell', async () => { await p.keyboard.down('ArrowRight'); await p.waitForSelector('[data-deck-drill=fell]', { timeout: 9000 }); await p.keyboard.up('ArrowRight'); await p.waitForTimeout(700); return true; });
  await p.click('[data-drill-done]', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(1200);
  // ---- the Island Line: Board pill at South, the ride HUD at the stop (Get off pill, toasts), Talk, moving, the next arrival
  await tryState('train-board', async () => {
    await p.evaluate(seekTrain, 'south'); await p.waitForTimeout(500);
    await p.waitForFunction(approachTrain, { move: true, from: 'south' }, { timeout: 5000 });
    await p.waitForSelector('[data-train-board]', { state: 'visible', timeout: 5000 }); return true; });
  let k = -1, toasts = 0;
  const pollToast = async () => { const t = await p.evaluate(() => [...document.querySelectorAll('[class*="toast"]')].some((e) => e.getBoundingClientRect().height > 8 && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > .5)); if (t && toasts < 3) { toasts++; await measure(p, `train-toast-${toasts}`, v.name); } };
  await tryState('train-ride-stop', async () => { await p.evaluate(() => { document.querySelector('[data-train-board]')?.click(); if (!window.__fi2.trainRide.active) window.__fi2.trainRide.board(); }); await p.waitForTimeout(1600);
    k = await p.evaluate(() => window.__fi2.trainRide.active ? window.__fi2.trainRide.train : -1); return k >= 0; });
  if (k >= 0) {
    await tryState('npc-conversation', async () => { const el = await p.$('.npc-talk-prompt'); if (!el) return false; if (v.mobile) await el.tap(); else await p.keyboard.press('e'); await p.waitForSelector('dialog[open] #npc-conversation-title', { timeout: 10000 }); await p.waitForTimeout(800); return true; });
    await p.click('dialog[open] header button', { timeout: 2000 }).catch(async () => { await p.keyboard.press('Escape'); }); await p.waitForTimeout(800);
    for (let i = 0; i < 30 && !(await p.evaluate((k) => window.__fi2.trains.states[k].at < 0, k)); i++) { await pollToast(); await p.waitForTimeout(700); }
    for (let i = 0; i < 6; i++) { await pollToast(); await p.waitForTimeout(500); }
    await tryState('train-ride-moving', async () => { await p.waitForTimeout(600); return true; });
    // Owner Nov 25 2026: no energy (fuel) readout while riding, in every camera view.
    for (const view of ['seat', 'driver', 'front', 'back', 'left', 'right', 'above', 'inside', 'seat']) { await p.evaluate((vw) => window.__fi2.trainRide.setView(vw), view); await p.waitForTimeout(700); if (await fuelShown()) missed.push(`train-fuel/${v.name}: the energy (fuel) readout shows in the ${view} view`); }
    // jump the clock to 5 s before the next stop, then catch the arrival / leaving toasts and the Get off pill at that stop
    await p.evaluate((k) => { const s = window.__fi2.trains.sched, P = s.trainPhase(k, s.clock()); const nx = s.stops.map((x) => x.arrive).filter((a) => a > P + 8).sort((a, b) => a - b)[0]; if (nx != null) window.__skew += (nx - 5 - P) * 1000; }, k);
    let getoff = false;
    for (let i = 0; i < 40 && (toasts < 3 || !getoff); i++) {
      const st = await p.evaluate(() => ({ toast: [...document.querySelectorAll('[class*="toast"]')].some((e) => e.getBoundingClientRect().height > 8 && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > .5), off: [...document.querySelectorAll('button')].some((b) => /^Get off/.test(b.textContent.trim()) && b.getBoundingClientRect().height > 8) }));
      if (st.toast && toasts < 3) { toasts++; await measure(p, `train-toast-${toasts}`, v.name); }
      if (st.off && !getoff) { getoff = true; await measure(p, 'train-getoff-pill', v.name); }
      await p.waitForTimeout(500);
    }
    if (!toasts) missed.push(`train-toast/${v.name}: no toast seen`); if (!getoff) missed.push(`train-getoff-pill/${v.name}: not seen`);
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /^Get off/.test(x.textContent.trim())); b?.click(); }); await p.waitForTimeout(2500);
  }
  // ---- under water (Dec 27 2026): the sea's map, a place of it with its bubble, the sheet turned over to the island; then up again
  await tryState('sea-map', async () => { await p.evaluate(() => { window.__fi2.trainRide?.getOff?.(true);/* still in the seat after the train's screens: the dive never came (Dec 28 2026) */ }); await p.waitForTimeout(1500); await p.evaluate(() => { window.__fi2.selectRide('walk'); window.__fi2.teleport(349, 238, Math.PI); });
    await p.waitForFunction(() => { const r = window.__underIsle?.room; return r?.phase === 'ready' && r.world.ready && r.stats.all; }, null, { timeout: 90000 }); await p.waitForTimeout(800);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => /^Dive: a quick/.test(e.getAttribute('aria-label') || '') && e.getBoundingClientRect().width)?.click()); await p.waitForTimeout(3500);
    return await seaButton('[data-under-host]', '.ud-map') && await seaMap('[data-under-host]'); }, '[data-under-host]');
  await tryState('sea-map-place', async () => { if (!(await seaButton('[data-under-host]', '.ud-spot[data-id]'))) return false; await p.waitForTimeout(600); return true; }, '[data-under-host]');
  await tryState('sea-map-turned', async () => { if (!(await seaButton('[data-under-host]', '.ud-turn'))) return false; await p.waitForSelector('dialog[open] svg.island-overview', { timeout: 9000 }); await p.waitForTimeout(700); return true; });
  for (let i = 0; i < 4; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(900); } await p.waitForTimeout(2500);
  // ---- a live game (Dec 29 2026: the pitch bar's Play, the join card, the match; last: it leaves the island state changed)
  await tryState('live-join-card', async () => {
    const ok = await p.waitForFunction(() => window.__fi2.games && window.__fi2.liveJoin && window.__fi2.games.entries.length > 0, null, { timeout: 60000 }).then(() => true).catch(() => false); if (!ok) return false;
    await p.evaluate(() => { const f = window.__fi2, u = f.games.entries.find((e) => e.venue.id === '7v7').venue, off = u.width / 2 - 1.5, x = u.x + (u.yaw ? 4 : off), z = u.z + (u.yaw ? off : 4); f.rideRef.current = 'walk'; f.flight.height = 0; if (f.teleport) f.teleport(x, z); else { f.location.x = x; f.location.z = z; } });
    for (let i = 0; i < 16 && !(await p.evaluate(() => window.__fi2.liveJoin.picking)); i++) { await p.evaluate(() => { const e = document.querySelector('.field-learn-card:not([hidden]) [data-join-play]'); if (e && e.getBoundingClientRect().width) e.click(); }); await p.waitForTimeout(700); }
    await p.waitForTimeout(700); return await p.evaluate(() => window.__fi2.liveJoin.picking); });
  await tryState('live-game-hud', async () => {
    await p.evaluate(() => document.querySelector('[data-join-start]')?.click());
    const ok = await p.waitForFunction(() => window.__fi2.liveJoin?.joined, null, { timeout: 15000 }).then(() => true).catch(() => false); await p.waitForTimeout(2500); return ok; });
  if (errs.length) console.log(`  page errors (${v.name}): ${errs.slice(0, 3).join(' | ')}`);
  await ctx.close();
}

(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...(has('offline') ? ['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost'] : [])] });// --offline: a build with the live relay's address stays on this machine
  try { for (const v of VIEWPORTS) { if (only !== 'game') await site(b, v).catch((e) => missed.push(`site/${v.name}: ${e.message.slice(0, 80)}`)); if (only !== 'site') await game(b, v).catch((e) => missed.push(`game/${v.name}: ${e.message.slice(0, 80)}`)); } }
  finally { await b.close(); }
  const rows = [...found.values()].sort((a, b) => (!!a.allowed - !!b.allowed) || (Math.abs(b.dy) + Math.abs(b.dx)) - (Math.abs(a.dy) + Math.abs(a.dx)));
  const fails = rows.filter((r) => !r.allowed), allowed = rows.filter((r) => r.allowed);
  console.log(`checked ${checkedTotal} single-line controls in ${covered.length} states; ${fails.length} FAIL, ${allowed.length} allowed`);
  if (fails.length) { console.log('FAIL  dy    dx    element  (states)'); for (const r of fails) console.log(`FAIL ${String(r.dy).padStart(5)} ${String(r.dx).padStart(5)}  ${r.d}  (${r.where.slice(0, 3).join(', ')}${r.where.length > 3 ? ` +${r.where.length - 3}` : ''})`); }
  for (const r of allowed) console.log(`allow ${String(r.dy).padStart(4)} ${String(r.dx).padStart(5)}  ${r.d}  [${r.allowed}]`);
  if (missed.length) console.log(`not covered (${missed.length}): ${missed.join(' ; ')}`);
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ checked: checkedTotal, covered, missed, fails, allowed }, null, 1));
  process.exit(fails.length && !has('report') ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
