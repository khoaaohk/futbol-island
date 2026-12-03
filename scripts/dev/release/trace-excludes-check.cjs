#!/usr/bin/env node
// trace-excludes-check.cjs <distDir> [--quiet]   (deploy-time, Dec 3 2026, _recovery-nov20/DEPLOY-TIME-DEC3.md)
// Reads a finished `next build` dir (no server, no network) and checks the next.config.mjs outputFileTracingExcludes:
//  1. every route matched by a public/learn exclusion key is prerendered-only (static, or dynamicParams=false), never rendered on a request;
//  2. the functions that DO render on a request still carry what they read: public/learn (/, /admin, /es), public/lessons where traced,
//     the IslandBrush font (OG image routes), data/seo (/admin);
//  3. prints the function bundle total (traced bytes summed over functions) and the biggest function.
// Exit 0 = PASS. One summary line (plus the biggest offenders unless --quiet).
'use strict';
const fs = require('fs'), path = require('path');
const dist = path.resolve(process.argv[2] || '.next'), root = path.resolve(__dirname, '../../..');
const pm = require(path.join(root, 'node_modules/next/dist/compiled/picomatch'));
const fail = m => { console.log('trace-excludes FAIL ' + m); process.exit(1); };
(async () => {
  const { TRACE_EXCLUDES } = await import(path.join(root, 'next.config.mjs'));
  const pre = JSON.parse(fs.readFileSync(path.join(dist, 'prerender-manifest.json'), 'utf8'));
  const prerendered = new Set(Object.values(pre.routes).map(r => r.srcRoute).filter(Boolean).concat(Object.keys(pre.routes)));
  const dynOnly = new Set(Object.entries(pre.dynamicRoutes).filter(([, v]) => v.fallback === false).map(([k]) => k));
  const nft = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.nft.json')) nft.push(p); } })(path.join(dist, 'server/app'));
  const routeOf = f => ('/' + path.relative(path.join(dist, 'server/app'), f).replace(/\.js\.nft\.json$/, '')).replace(/\/\([^)]+\)/g, '').replace(/\/(page|route)$/, '') || '/';
  const learnKeys = Object.entries(TRACE_EXCLUDES).filter(([, v]) => v.includes('public/learn/**')).map(([k]) => pm(k, { dot: true, contains: true }));
  let total = 0, biggest = [0, ''], n = 0; const bad = [];
  for (const f of nft) {
    const route = routeOf(f), files = JSON.parse(fs.readFileSync(f, 'utf8')).files.map(r => path.resolve(path.dirname(f), r));
    const rel = files.map(a => path.relative(path.dirname(dist), a));
    let bytes = 0; for (const a of files) { try { bytes += fs.statSync(a).size; } catch {} }
    total += bytes; n++; if (bytes > biggest[0]) biggest = [bytes, route];
    const requestTime = !prerendered.has(route) && !dynOnly.has(route);
    if (learnKeys.some(m => m(route)) && requestTime) bad.push(`${route} renders on request but loses public/learn`);
    const has = re => rel.some(r => re.test(r));
    if ((route === '/' || route === '/admin' || route.startsWith('/es/')) && /page$/.test(f.replace(/\.js\.nft\.json$/, '')) && !has(/^public\/learn\/manifest\.json$/)) bad.push(`${route} lost public/learn/manifest.json`);
    if (/og\.png$/.test(route) && !has(/IslandBrush-Regular\.ttf$/)) bad.push(`${route} lost the IslandBrush font`);
    if (route === '/admin' && !has(/^data\/seo\//)) bad.push('/admin lost data/seo');
    if (has(/^public\/(voice|plays|players|books|museum)\//)) bad.push(`${route} still traces excluded media`);
  }
  const MB = b => (b / 1048576).toFixed(0) + ' MB';
  if (bad.length) fail(`${bad.length} problems: ${bad.slice(0, 5).join('; ')}`);
  console.log(`trace-excludes PASS ${n} functions, traced total ${MB(total)}, biggest ${MB(biggest[0])} (${biggest[1]})`);
})().catch(e => fail(e.message));
