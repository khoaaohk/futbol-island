// Cache rules of the files in public/ (next.config.mjs headers()), Dec 26 2026. A file whose name is a hash of its content never
// changes, so it is kept for a year and never asked for again; the finished shore field (0.8 MB, every phone) and the camera views'
// far layer had been forgotten and fell under /island's no-cache. This finds the next one: every file outside voice/ (those come from
// the media host) whose name holds a piece of the sha256, sha1 or md5 of its bytes (or of what they unzip to) must be `immutable`,
// and a file that is NOT named by its content must never be. The rule for plain pictures must not reach a page.
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), zlib = require('node:zlib');
const root = path.join(__dirname, '..'), { pathToRegexp } = require('next/dist/compiled/path-to-regexp');
(async () => {
  const rules = (await (await import(path.join(root, 'next.config.mjs'))).default('phase-production-build').headers()).filter(r => !r.has && !r.missing)
    .map(r => ({ re: pathToRegexp(r.source, [], { strict: true, sensitive: false, delimiter: '/' }), cc: r.headers.filter(h => h.key === 'Cache-Control').map(h => h.value), type: r.headers.find(h => h.key === 'Content-Type')?.value })), types = rules.filter(r => r.type);
  const cache = u => { let v = ''; for (const r of rules) if (r.cc.length && r.re.test(u)) v = r.cc[0]; return v; };// the last matching rule wins, as in Next
  const ofBytes = (b, hex) => ['sha256', 'sha1', 'md5'].some(a => crypto.createHash(a).update(b).digest('hex').startsWith(hex));
  const byContent = (file, hex) => { const b = fs.readFileSync(file); if (ofBytes(b, hex)) return true; try { return ofBytes(zlib.gunzipSync(b), hex); } catch { return false; } };

  let named = 0; const forgotten = [], wrong = [], folderNamed = /^\/(?:npc-fresh\/[0-9a-f]{12}|stories\/eleven|basis\/r\d+)\//;// named by what they were made from, or a version folder
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, e.name), u = '/' + path.relative(path.join(root, 'public'), f).split(path.sep).join('/');
      if (e.isDirectory()) { if (u !== '/voice' && u !== '/plays') walk(f); continue; }
      const hex = /(?:^|[-._])([0-9a-f]{8,64})(?=(?:\.[a-z0-9]+)+$)/i.exec(e.name)?.[1], year = /immutable/.test(cache(u)), content = !!hex && /[0-9]/.test(hex) && byContent(f, hex);
      if (content) { named++; if (!year) forgotten.push(u); } else if (year && !folderNamed.test(u)) wrong.push(u);
    }
  })(path.join(root, 'public'));
  assert.deepEqual(forgotten, [], 'named by their content, but not kept for a year');
  assert.deepEqual(wrong.filter(u => !/^\/island\//.test(u)), [], 'kept for a year, but the name is not a hash of the content');

  // made by the bake, so not in a fresh checkout
  for (const u of ['/island/p/shore-field-7ab108abda27.bin.gz', '/island/p/town-shore-9171f76abe4d.bin.gz', '/island/p/leftovers-364026929d34.bin', '/island/far/aaf8490a072638d0.bin', '/island/p/fbcee43928e5fe18.ktx2'])
    assert.match(cache(u), /immutable/, u);
  for (const u of ['/island/current.json', '/island/current-s2.json', '/island/far/current.json', '/island/far/current2.json', '/island/comics2-f163d1e528/packs/manifest.json', '/island/comics2-f163d1e528/packs/manifest5.json', '/island/comics2-f163d1e528/packs/world-index5.json']) assert.equal(cache(u), 'no-cache', u);

  // plain names: a day, so that a changed picture still gets through; pages keep their own header
  for (const u of ['/books/spreads/baggio/best.webp', '/games/clips/airhockey.mp4', '/games/shots/airhockey-1.webp', '/games/airhockey-og.jpg', '/moves/step-over/card.webp', '/audio/stadium/applause.m4a', '/tools/soccer-beep-test.png', '/stadium/mlsgo/band.webp', '/learn/home/fuel_konbini.webp'])
    assert.match(cache(u), /max-age=(?:86400|604800), stale-while-revalidate/, u);
  for (const u of ['/', '/play', '/games', '/games/air-futbol-air-hockey-soccer-game', '/books', '/books/baggio', '/moves', '/tools/soccer-beep-test', '/learn', '/learn/home', '/cards/10/og.png', '/fish/tuna/art.png', '/exhibits/var/og.png', '/learn/soccer-skill-moves/og.png'])
    assert.equal(cache(u), '', 'a page or a picture drawn on the server: ' + u);
  // the sea (Dec 26 2026): what is not packed yet must be of a type that Vercel packs on the way (its list, vercel.com/docs/how-vercel-cdn-works/compression); what is packed already must not be
  const packs = t => /^(?:application\/(?:json|wasm|javascript|xml|tar)|font\/[ot]tf|image\/(?:bmp|svg\+xml)|text\/)/.test(t || ''), type = u => types.filter(r => r.re.test(u)).at(-1)?.type;
  let plain = 0; for (const f of fs.readdirSync(path.join(root, 'public/under'))) { const b = fs.readFileSync(path.join(root, 'public/under', f)), gz = b[0] === 0x1f && b[1] === 0x8b; assert.equal(packs(type('/under/' + f)), !gz, '/under/' + f + ' ' + type('/under/' + f)); if (!gz) plain++; }
  assert(plain > 500, 'the pieces of the sea floor: ' + plain);

  console.log(`cache rules: ${named} files named by their content are kept for a year, none forgotten`);
})().catch(e => { console.error(e); process.exit(1); });
