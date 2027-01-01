import { ChunkWavePlugin } from './scripts/chunk-wave-plugin.mjs';
import fs from 'node:fs';
import path from 'node:path';
// Dec 5 2026 (owner; ~/Desktop/SEO/Futbol SEO releases vs crawling Dec 5.md): no Vercel `?dpl=` query on the site's assets. With
// Skew Protection on, Vercel sets NEXT_DEPLOYMENT_ID for the build and Next 14.2 appends `?dpl=<deployment id>` to every script, style
// and next/image URL (server/config.js reads the env var AFTER this file is loaded, and every webpack build worker loads this file
// again, so deleting it here turns it off everywhere). Every release therefore changed all ~340 JS/CSS URLs of the 1,200 marketing
// pages, and Googlebot re-fetched them instead of HTML. Without the query an unchanged file keeps its URL across releases. The
// Vercel setting stays ON: the game pins its own lazy chunks to its deployment (lib/gameDeployPin.ts, the same `?dpl=` Vercel
// routes on, added only once the game is loaded), and a chunk that is still missing goes through retryImport / buildUpdate.
delete process.env.NEXT_DEPLOYMENT_ID;
// Player photo masks and splash art are small static files: let browsers and the CDN reuse them for a week (a replaced
// photo refreshes in the background within a day via stale-while-revalidate) instead of re-checking on every card view.
// Public assets (Oct 7 2026 scaling pass). Without a rule Next sends `max-age=0, must-revalidate`, so every return visit
// re-checked every clip. When several rules match, the LAST one wins, so broad rules come first:
//  1. Audio, stories, lessons, museum, plays, music, models, vending, voice: one day, then served stale for a week while it refreshes.
//     NOT immutable: e.g. public/voice/kokoro_<coach>/<hash>.m4a is named by the FNV hash of the line TEXT and
//     scripts/plays/kokoro-lessons.py re-voices files in place under the same name.
//  2. JSON under those folders (lesson data, timelines, narration timing) changes between deploys under the same name: 5 min + SWR.
//  3. Content-addressed files (name = hash of the bytes or of every encoding input, never rewritten): one year, immutable.
//     stories/eleven/<film>/<part>-<sha256[:12]>.m4a (scripts/build-eleven-narration.py skips existing targets) and
//     stories/paths/chapters/ink-<sha256(bytes)[:12]>.webp (scripts/bake-path-art.mjs).
const ASSET_DIRS = 'voice|stories|lessons|museum|plays|music|models|vending|arcade-loading|fonts|title';
const cacheAssets = [
  { source: `/:dir(${ASSET_DIRS})/:path*`, headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
  { source: `/:dir(${ASSET_DIRS})/:path*.json`, headers: [{ key: 'Cache-Control', value: 'public, max-age=300, stale-while-revalidate=86400' }] },
  { source: '/stories/eleven/:film/:file([a-z0-9]+-[0-9a-f]{12}\\.m4a)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  { source: '/stories/paths/chapters/:file(ink-[0-9a-f]{12}\\.webp)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  //  4. Pre-built island (Nov 30 2026, scripts/bake-island-packs.cjs, lib/town/islandPacks.ts). Packs are named by the sha256 of
  //     their bytes: one year, immutable. They are PRE-GZIPPED and decoded on the device with DecompressionStream, so they go out
  //     as opaque application/octet-stream (not on Vercel's compression list: sent as-is) with NO Content-Encoding. The manifest
  //     and current.json (the pointer to the current bake) revalidate every time (cheap 304s).
  { source: '/island/:path*', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  // release-2: the gameplay data + chunk metadata are named by the sha1 of their decoded JSON (world-index.json, no-cache, points at them)
  { source: '/island/:bake/packs/:file((?:gameplay|chunks-meta)-[0-9a-f]{12}\\.json\\.gz)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  { source: '/island/:bake/packs/:file(p[0-9]+-[0-9a-f]{12}\\.bin)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  // packs-stable (Dec 1 2026): content-addressed packs + data files shared by every bake (scripts/bake-island-stable.cjs)
  { source: '/island/p/:file([0-9a-f]{16}\\.bin)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  { source: '/island/p/:file((?:gameplay|chunks-meta)-[0-9a-f]{12}\\.json\\.gz)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  // rc-area (Dec 2 2026): the snapshot files (scripts/bake-island-snap.cjs) and the town-bake files (scripts/bake-town.cjs) are named by the
  // sha1 of their decoded bytes too: immutable like the rest of /island/p/ (they were served no-cache by the catch-all above)
  { source: '/island/p/:file((?:materials|handles|town)-[0-9a-f]{12}\\.json\\.gz)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  { source: '/island/p/:file((?:leftovers-[0-9a-f]{12}\\.bin|(?:town-shore|shore-field)-[0-9a-f]{12}\\.bin\\.gz))', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  // project review (Dec 26 2026): these too are named by a hash of their content and were asked for again on every visit: the finished
  // shore field (above: 0.8 MB, a phone waits for the answer before it may use its copy), the camera views' far layer, the surf's
  // pictures of the island and the welcome music. tests/cache-headers.cjs finds the next one.
  { source: '/island/far/:file([0-9a-f]{16}\\.bin)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  // round 26 (Dec 26 2026): the shapes of the sea's animals, named by the sha256 of what they unzip to (scripts/bake-animals.cjs)
  { source: '/under/:file(animals-[0-9a-f]{12}\\.bin)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  // the pieces of the sea floor are plain numbers: 4.1 MB, 1.7 with gzip. Vercel packs only the types on its list
  // (vercel.com/docs/how-vercel-cdn-works/compression) and what a .bin gets by itself is not on it; wasm is, and the game reads bytes
  { source: '/under/:file(sea\\.bin|above\\.bin|-?[0-9]+_-?[0-9]+\\.bin)', headers: [{ key: 'Content-Type', value: 'application/wasm' }] },
  { source: '/under/:dir(cove|west)/:file(above\\.bin|-?[0-9]+_-?[0-9]+\\.bin)', headers: [{ key: 'Content-Type', value: 'application/wasm' }] },// the pieces of ?cove=1 and ?shore=1: the same numbers, packed the same way
  { source: '/surf/:file([a-z-]+-[0-9a-f]{12}\\.webp)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  { source: '/music/:file([a-z0-9-]+\\.[a-z0-9]+-[0-9a-f]{8}\\.(?:m4a|webm|ogg))', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  // tex-load (Dec 1 2026, lib/town/islandTextures.ts, `&pb_tex=1`): the picture atlases (KTX2 UASTC) + their runtime manifest, named by
  // the sha256 of their bytes (scripts/tex-bake/publish.cjs, committed), and three r169's Basis transcoder under a versioned path.
  { source: '/island/p/:file([0-9a-f]{16}\\.ktx2)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'image/ktx2' }] },
  // tex-more (Dec 2 2026): lossless pictures (gzip of exact RGBA bytes, decompressed on the device: no Content-Encoding)
  { source: '/island/p/:file([0-9a-f]{16}\\.rgbz)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }, { key: 'Content-Type', value: 'application/octet-stream' }] },
  { source: '/island/p/:file([0-9a-f]{16}\\.json)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  { source: '/basis/:ver(r[0-9]+)/:file(basis_transcoder\\.(?:js|wasm))', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  // First-visit diet (Dec 1 2026): the vending ball atlas is named by sha256(bytes)[:12] (scripts/pack-vending-atlas.py), never rewritten.
  // Y1 (Dec 15 2026): one islander's fresh chat pool per file, in a folder named by the sha1 of the whole book (scripts/gen-npc-fresh.cjs)
  { source: '/npc-fresh/:ver([0-9a-f]{12})/:file([a-z0-9_-]+\\.json)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  { source: '/vending/products/:file(balls-[0-9a-f]{12}\\.webp)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
  // Fetched on every first visit and revalidated on every return (max-age=0): plain names, so the same day + SWR as the asset folders
  // (a replaced file still refreshes within a day), not immutable. (app/favicon.ico is left alone: Next's metadata route sends its own
  // max-age=0 too, and two Cache-Control headers would conflict.)
  { source: '/stadium/dripfc/:file([a-z0-9-]+\\.webp)', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
];
// Security headers on every response (Nov 8 2026). The rule is FIRST so the specific rules below still win; Next sends the
// headers of every matching rule, and none of these keys (no Cache-Control, no X-Robots-Tag) collides with a later rule.
//  - Frames: only our own pages may frame the site (the certificate/print iframes are same-origin about:blank; nothing embeds
//    the game or /marketing elsewhere). YouTube clips are frames we embed, not the other way round.
//  - Permissions: TitleScene's tilt reads deviceorientation (accelerometer + gyroscope); clip players and the phone controller
//    go fullscreen (YouTube's own frame keeps its fullscreen button). Nothing uses the camera, mic, location, Payment Request
//    (Stripe is a redirect to its own checkout), USB, MIDI or screen capture. Screen orientation lock and vibrate are not policies.
//  - CSP is REPORT-ONLY (never enforcing): it lists what the site actually loads, so violations show in the console without
//    breaking anything. Sources: Supabase realtime (https + wss), the multiplayer relay (party.futbolisland.app, or
//    NEXT_PUBLIC_MULTIPLAYER_URL), /learn clips on the Cloudflare media worker, YouTube's iframe API + nocookie player + ytimg
//    thumbnails, blob:/data: for canvas exports, narration buffers and the QR code, vercel.live (the preview-deploy toolbar).
//    Next's inline bootstrap scripts and inline styles need 'unsafe-inline'; dev also needs 'unsafe-eval' (React refresh).
const relayOrigin = (() => { try { const u = new URL(process.env.NEXT_PUBLIC_MULTIPLAYER_URL || ''); return /^https?:$/.test(u.protocol) ? u.origin : ''; } catch { return ''; } })();
const RELAY = ['https://party.futbolisland.app', 'wss://party.futbolisland.app', ...(relayOrigin ? [relayOrigin, relayOrigin.replace(/^http/, 'ws')] : [])].join(' ');
const MEDIA_HOST = 'https://futbol-media.khoa0aohk.workers.dev';// lib/site/learnMedia.ts MEDIA_BASE
const YT = 'https://www.youtube.com https://www.youtube-nocookie.com';
const csp = (dev, frameAncestors = "'self'") => [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://www.youtube.com https://s.ytimg.com https://vercel.live`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://i.ytimg.com https://vercel.live",
  "font-src 'self' data:",
  `media-src 'self' blob: data: ${MEDIA_HOST}`,
  `connect-src 'self' blob: data: https://*.supabase.co wss://*.supabase.co ${RELAY} ${MEDIA_HOST} https://vercel.live`,
  `frame-src 'self' ${YT} https://vercel.live`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  `frame-ancestors ${frameAncestors}`,
  // Nov 10 2026: still report-only; violations go to our own counter (app/api/csp-report: daily counts, no URLs or user agents).
  'report-uri /api/csp-report',
  'report-to csp',
].join('; ');
// mem_unload (Dec 3 2026, _recovery-nov20/MEM-UNLOAD-DEC2.md): /play is its own browsing-context group (COOP same-origin), so WebKit
// gives a game page that is entered from, or left for, any other page (a site page, about:blank, the old arcade / room pages) a FRESH
// web process. Measured (WebKit iPhone profile): the old game page's JS heap (~500-900 MB of "WebKit malloc") stayed in the shared
// process for 90 s+ and through the next island load (second-load peak +300..+1100 MB): the iPhone XS lost 3 of 3 second loads.
// No window.opener use on the site (external links open noopener); iframes (YouTube, certificates) are unaffected. MEM_UNLOAD_COOP=0 at build = off.
// DARK until a real iPhone has run it (Dec 3 2026 rule): the header is sent only when the request carries ?mu_coop=1 (default: no header =
// the old behaviour for everyone). THE ONE-LINE FLIP: set COOP_PLAY_FOR_EVERYONE = true (the `has` rule goes away: every /play gets it,
// and NEXT_PUBLIC_MU_COOP_ALL turns the client half on without the query: lib/muCoop.ts).
const COOP_PLAY_FOR_EVERYONE = false;
const playProcessHeaders = process.env.MEM_UNLOAD_COOP === '0' ? [] : [{ source: '/play', ...(COOP_PLAY_FOR_EVERYONE ? {} : { has: [{ type: 'query', key: 'mu_coop', value: '1' }] }), headers: [{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin' }] }];
const securityHeaders = dev => ({ source: '/:path*', headers: [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: `accelerometer=(self), gyroscope=(self), fullscreen=(self "https://www.youtube.com" "https://www.youtube-nocookie.com"), camera=(), microphone=(), geolocation=(), payment=(), usb=(), midi=(), display-capture=()` },
  { key: 'Content-Security-Policy-Report-Only', value: csp(dev) },
  { key: 'Reporting-Endpoints', value: 'csp="/api/csp-report"' },
] });
// Framing (seo-extras, Nov 15 2026): SAMEORIGIN everywhere EXCEPT the kid-safe club embeds at /embed/* (app/embed), which any
// site may frame (frame-ancestors *). The embeds are noindex (header + meta) with a canonical to the tool page.
export const EMBED_SOURCE = '/embed/:path*';
const frameHeaders = dev => [
  { source: '/:path((?!embed(?:/|$)).*)', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
  { source: EMBED_SOURCE, headers: [{ key: 'Content-Security-Policy-Report-Only', value: csp(dev, '*') }, { key: 'X-Robots-Tag', value: 'noindex' }] },
];
const cacheStatic = [
  ...cacheAssets,
  { source: '/players/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
  // project review (Dec 26 2026): the pictures, clips and sounds of these folders came with max-age=0, so a second look at /games asked
  // 29 times "still the same?" and every book 6 times. A day + SWR like the asset folders above. Files only: /games, /books and /tools
  // are pages as well (and /learn, /cards, /fish and /exhibits draw pictures on the server: not here).
  { source: '/:dir(books|games|moves|tools|audio|stadium)/:path*/:file([^/]+\\.(?:webp|jpg|png|mp4|webm|m4a))', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
  // /learn stills and clips (Nov 2 2026 QA): only the files, never the /learn page or /learn/lessons routes. Nov 3: a week + a
  // month of SWR so a return visit plays at once (the names are not content-hashed, so not `immutable`: a recapture under the
  // same name reaches everyone within a week).
  { source: '/learn/:file([a-z0-9_]+\\.webp)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
  { source: '/learn/:dir(home|sm|sections)/:file([a-z0-9_-]+\\.webp)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
  { source: '/learn/video/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }] },
  // robots.txt, llms.txt, llms-full.txt (Nov 8 2026, AI search): an hour fresh, a day at the CDN, a week stale while it refreshes.
  { source: '/:file(robots\\.txt|llms\\.txt|llms-full\\.txt)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' }] },
  { source: '/splash/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
  // /shop flags and the /marketing PDF (Nov 10 2026 load-time pass): only the static FILES, by extension (/shop and /marketing are
  // page routes and keep Next's defaults). Plain names that may be replaced in place, so a day + a week of SWR, like ASSET_DIRS.
  { source: '/shop/flags/:file([a-z-]+\\.(?:svg|txt))', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
  { source: '/marketing/:file([a-z0-9-]+\\.pdf)', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
  // Admin analytics (Oct 7 2026): never indexed, never cached.
  { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'no-store' }] },
  { source: '/admin', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'no-store' }] },
  // The coach app (Nov 16 2026, docs/coach-app/HANDOFF.md): a tool, not a page to rank (the /tools pages are its front doors).
  { source: '/coach', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/coach/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/coach-sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'X-Robots-Tag', value: 'noindex' }] },
  // Scan Trainer (Nov 16 2026, docs/scan-trainer/HANDOFF.md): the same; its front door is /tools/soccer-scanning-trainer.
  { source: '/scan', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/scan/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/scan-sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/board', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/api/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
  // Everything UNDER /marketing (the print page and the PDF; Nov 4 2026, lib/site/marketing.ts) is never indexed or followed. The /marketing page itself is open to search since Nov 6 2026 (owner).
  { source: '/marketing/:path+', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] },
  // Nov 14 2026 (seo-boost, Search Console "Duplicate without user-selected canonical"): three kinds of non-HTML copies of the
  // site's words had no canonical of their own.
  //  - React Server Component payloads (`?_rsc=…` with the RSC request header): the same page as text/x-component. Never indexed.
  //  - llms.txt and llms-full.txt: plain-text copies of the pages for AI assistants. Still crawled and read (robots.txt allows
  //    every bot), just never listed as a search result of their own, so the HTML pages are the ones that rank.
  //  (The printable field SVG/PNG files send a Link rel=canonical to their sheet page instead: files/[file]/route.tsx.)
  { source: '/:path*', has: [{ type: 'header', key: 'rsc' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/:path*', has: [{ type: 'query', key: '_rsc' }], headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/:file(llms\\.txt|llms-full\\.txt)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  // Nov 26 2026 (Search Console Nov 22, "Crawled, currently not indexed": 181 `/_next/static/…?dpl=…` scripts / styles / media, 12
  // /games/clips videos, 9 /voice/books narrations, a web manifest): files that are not pages say so, so they leave the page
  // reports. The `?dpl=` is Vercel Skew Protection's deployment id (one URL per release); nothing in the repo adds it.
  //  - Safe for rendering: robots.txt still allows /_next/static (Googlebot fetches and runs these files); noindex only keeps a
  //    file out of the index. Video/image search is untouched: the clips' .mp4 (the video sitemap's content_loc) and .webp
  //    (posters, image sitemap) stay indexable; only the .webm twin of each clip and the narration audio are marked.
  { source: '/_next/static/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/games/clips/:file([a-z0-9-]+\\.webm)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/:dir(voice|stories|music|lessons|museum)/:file(.+\\.(?:m4a|mp3|ogg|opus|wav))', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/:file(manifest\\.webmanifest)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  // Dec 4 2026 (Search Console Nov 29, "Crawled, currently not indexed" 618: only 60 are pages): the rest of the non-page files
  // Google fetched get the same header: 46 book narration data files (/voice/books/<id>/narration.json), the coach and scan app
  // manifests (/coach/manifest.webmanifest, /scan/manifest.webmanifest) and the RSS feed (still read as a feed / sitemap).
  { source: '/voice/:path*/:file([a-z0-9_-]+\\.json)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/:dir(coach|scan)/:file(manifest\\.webmanifest)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  { source: '/:file(feed\\.xml)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
];
// The game is at /play (Nov 3 2026, owner: the feature tour is the home page `/`, the game moved from `/`). /play is prerendered
// static (CDN-cached). The only query it used to read on the server, ?from=arcade|konbini|museum|shop (spawn outside that door,
// walking, return loading screen), is a rewrite to the equally static /island-return, so neither page renders per request. The
// URL in the address bar stays /play?from=…; ?store=, ?panel=, ?party=, ?coffee= … are read on the client (they always were).
const GAME_FROM = 'arcade|konbini|museum|shop|e2e|resume';// lib/rootView.ts GAME_FROM
const rewrites = { beforeFiles: [{ source: '/play', has: [{ type: 'query', key: 'from', value: '^(arcade|konbini|museum|shop|resume)$' }], destination: '/island-return' }] };
// Links the game made before Nov 3 2026 pointed at `/` with a query only the game reads: a saved arcade/shop return, a Stripe
// success/cancel URL (?coffee=, ?panel=about), a shared party invite (?party=), the Konbini store (?store=), a lesson link
// (?lesson=), and the dev/test switches (?preview=, ?unlock=, ?testCoins=). Each redirects to /play with the SAME query (Next
// passes the query through). Any other `/?…` (e.g. the printed QR card's /?from=flyer, a visit-counter tag) stays on the home page.
const GAME_QUERY_TO_PLAY = [
 { type: 'query', key: 'from', value: `^(${GAME_FROM})$` },
 ...['panel', 'party', 'store', 'coffee', 'lesson', 'preview', 'unlock', 'testCoins'].map(key => ({ type: 'query', key })),
].map(has => ({ source: '/', has: [has], destination: '/play', permanent: true }));
// Nov 2 2026: /learn became the feature tour and the lesson index moved to /learn/lessons. Old lesson URLs /learn/<id> keep
// working with a permanent redirect (search results and shared links); /learn/lessons itself is excluded from the pattern.
// Nov 3 2026: the feature tour moved to the home page, so /learn itself is a permanent redirect to `/`.
// Nov 8 2026 (SEO): the topic hubs live at /learn/<slug> too, so the old-lesson redirect leaves them alone. Keep in step with
// lib/site/hubs.ts HUBS (tests/seo-pages.cjs checks it): the second lookahead lists their slugs.
// Nov 10 2026 (SEO, docs/seo/DISCOVERY.md): https://www.futbolisland.app answered 200 with a full copy of every page. One
// permanent redirect to the apex, FIRST so it wins before any path rule. It only fires when the Host header is exactly
// www.futbolisland.app (Next anchors a `has` value as ^…$), so the apex, *.vercel.app previews and localhost never match and
// the destination (apex) can never match it again: no loop.
export const WWW_TO_APEX = { source: '/:path*', has: [{ type: 'host', value: 'www\\.futbolisland\\.app' }], destination: 'https://futbolisland.app/:path*', permanent: true };
// Nov 18 2026: two arcade games were replaced (Clear the Box by Roll It In, Street Dash by Ball Blaster); their /games pages
// redirect permanently to the game that took the cabinet's place, so search results and shared links still land on a game.
// Nov 22 2026: Hold the Line (/games/soccer-defending-game) was replaced by Pop-Up Shot (/games/soccer-target-game) the same way.
export const RETIRED_GAME_PAGES = [['soccer-tap-puzzle-game', 'soccer-ball-rolling-puzzle-game'], ['soccer-side-scroller-game', 'soccer-shooting-game'], ['soccer-defending-game', 'soccer-target-game']].map(([from, to]) => ({ source: `/games/${from}`, destination: `/games/${to}`, permanent: true }));
// Nov 22 2026: and the retired game's watch page goes to its successor's (lib/site/videos.ts), so the indexed video URL stays alive.
export const RETIRED_WATCH_PAGES = [['hold-the-line-gameplay', 'pop-up-shot-gameplay']].map(([from, to]) => ({ source: `/videos/${from}`, destination: `/videos/${to}`, permanent: true }));
const redirects = [WWW_TO_APEX, { source: '/learn', missing: [{ type: 'query', key: 'q' }], destination: '/library', permanent: true }/* /learn?q= is the guide search (seo-extras); Nov 20 2026: plain /learn goes to the Library (it went to / before) */, { source: '/es/learn', missing: [{ type: 'query', key: 'q' }], destination: '/es/library', permanent: true }/* Spanish search, same rule */, { source: '/learn/:slug((?!lessons$)(?!(?:football-rules-for-kids|soccer-quiz-for-kids|passing-and-support|futsal-for-kids|7v7-9v9-11v11|soccer-formations|soccer-positions|7v7-soccer-formations|8v8-soccer-formations|9v9-soccer-formations|11v11-soccer-formations|soccer-rules|soccer-ball-size-by-age|soccer-field-size-by-age|soccer-age-groups|soccer-terms|soccer-drills|soccer-practice-plans|quizzes|soccer-skill-moves)$)[A-Za-z0-9_-]+)', destination: '/learn/lessons/:slug', permanent: true }, ...GAME_QUERY_TO_PLAY, ...RETIRED_GAME_PAGES, ...RETIRED_WATCH_PAGES];
// One id per release, inlined into the client and into /api/build-id, so an open tab can see that a newer release is live
// (lib/buildUpdate.ts, Nov 20 2026). Vercel gives every deployment its own id; local builds get one per start.
// Nov 30 2026: the local id is fixed once per process tree. next.config is evaluated again in each webpack build worker, so a
// Date.now() id differed between the client bundle and /api/build-id: every local production build saw a "new release" and
// could reload itself (lib/buildUpdate.ts; audit/RIDE-RELOAD-NOV30.md). Workers inherit process.env from the build process.
if (!process.env.FI_LOCAL_BUILD_ID) process.env.FI_LOCAL_BUILD_ID = `local-${Date.now().toString(36)}`;
const BUILD_ID = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || process.env.FI_LOCAL_BUILD_ID;
// Dec 5 2026 (asset-stable): the client gets the id from the webpack runtime (`self.__FI_BUILD__`), not inlined into each chunk that
// reads NEXT_PUBLIC_BUILD_ID: that put a new id into shared chunks every marketing page loads (app/error.tsx -> lib/playSession,
// HtmlShell -> NetSaveNotice -> lib/buildUpdate), so their content hashes and URLs changed on every release. The webpack runtime
// changes on every release anyway (it lists every lazy chunk's hash). The server bundle (/api/build-id, the boot scripts) keeps the
// inlined value. tests/marketing-assets-stable.cjs checks that no other client chunk carries the id.
const BUILD_ID_EXPR = '((typeof self!=="undefined"&&self.__FI_BUILD__)||"")';
class BuildIdRuntimePlugin { apply(compiler) { const { RuntimeModule } = compiler.webpack; class M extends RuntimeModule { constructor() { super('fi build id', RuntimeModule.STAGE_BASIC); } generate() { return `if(typeof self!=="undefined")self.__FI_BUILD__=${JSON.stringify(BUILD_ID)};`; /* guarded: CSS modules are also run in Node at build time (no `self`) */ } } compiler.hooks.thisCompilation.tap('FiBuildId', c => { c.hooks.additionalTreeRuntimeRequirements.tap('FiBuildId', chunk => { c.addRuntimeModule(chunk, new M()); }); }); } }
class SortIncludedChunkIds { apply(compiler) { compiler.hooks.compilation.tap('FiSortIds', c => c.hooks.afterOptimizeChunkIds.tap('FiSortIds', chunks => { for (const ch of chunks) if (Array.isArray(ch.ids) && ch.ids.length > 2) { const [h, ...t] = ch.ids; ch.ids = [h, ...t.sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }))]; } })); } }
// asset-stable2 (Dec 8 2026, _recovery-nov20/ASSET-STABLE2-DEC8.md): writes <distDir>/fi-chunk-modules.json = every client JS file -> the source
// modules inside it (paths relative to the repo; concatenated modules expanded). Not served (only static/ is). tests/marketing-no-game-code.cjs
// reads it to fail when a file a marketing page loads contains game-only code (the Dec 5 leak: Icon -> lib/lagSwitches.ts renamed a marketing
// chunk on 8 of the 11 pushes 17-27). Read-only: it changes no chunk, id or hash.
class ChunkModulesReport { apply(compiler) { let rep = null; compiler.hooks.thisCompilation.tap('FiChunkModules', c => c.hooks.afterProcessAssets.tap('FiChunkModules', () => { const root = compiler.context, out = {}; const rel = r => { const p = String(r).split('?')[0]; return p.startsWith(root + path.sep) ? p.slice(root.length + 1).split(path.sep).join('/') : p; }; for (const ch of c.chunks) { const mods = new Set(); for (const m of c.chunkGraph.getChunkModulesIterable(ch)) for (const x of (Array.isArray(m.modules) ? m.modules : [m])) if (x.resource) mods.add(rel(x.resource)); for (const f of ch.files) if (f.endsWith('.js')) out[f] = [...mods].sort(); } rep = out; })); compiler.hooks.afterEmit.tap('FiChunkModules', () => { if (rep) fs.writeFileSync(path.join(compiler.outputPath, 'fi-chunk-modules.json'), JSON.stringify(rep)); }); } }
const clientBuildIdFromRuntime = config => { let n = 0; for (const p of config.plugins) if (p?.definitions && 'process.env.NEXT_PUBLIC_BUILD_ID' in p.definitions) { p.definitions['process.env.NEXT_PUBLIC_BUILD_ID'] = BUILD_ID_EXPR; n++; } if (!n) throw new Error('next.config: NEXT_PUBLIC_BUILD_ID define not found (asset-stable)'); config.plugins.push(new BuildIdRuntimePlugin()); };
// Deploy time (Dec 3 2026, _recovery-nov20/DEPLOY-TIME-DEC3.md). Every page function on Vercel was ~802 MB: lib/site/learnMedia.ts and
// guideVideos.ts read files under `path.join(process.cwd(),'public')` with a computed name, so Next's file tracer copied ALL of public/
// (~17,000 files, 814 MB: voice, plays, players, books, clips ...) into 94 page / route functions, and "Deploying outputs" spent ~27
// minutes uploading them. The functions never read those folders at run time: the CDN serves public/, and the only server reads of
// public/ are public/learn (learnMedia, guideVideos), public/lessons (lessons, lessonFrames) and the IslandBrush font under
// public/stories/films (ogImage). JSON imported from public/ (books registry, cast files) is bundled by webpack, not read from disk.
// So: (1) every function drops the folders nothing reads at run time; (2) public/learn (135 MB) is dropped only from families whose
// pages are all prerendered at build (dynamicParams=false or no params) and never render on a request; `/`, /admin, /api/admin/* and
// /es/* (renders on request, reads public/learn through the Spanish hubs) keep it. Prerendered HTML is unchanged (it is rendered at build
// time from the real public/ folder); only the function bundles shrink. A new public/ folder is traced as before until it is listed here.
const PUBLIC_NOT_READ_AT_RUNTIME = ['voice', 'plays', 'players', 'books', 'games', 'museum', 'island', 'marketing', 'shop', 'vending', 'audio', 'tools', 'stadium', 'scan', 'coach', 'music', 'og', 'basis', 'stories/eleven', 'stories/island-tutorial', 'stories/narration', 'stories/paths', 'under', 'surf'].map(d => `public/${d}/**`);
// Route keys are matched anywhere in the route (picomatch `contains`); the release tool trace-excludes-check.cjs proves none of these
// matches a request-time route.
const PRERENDERED_ONLY_FAMILIES = ['/books', '/cards', '/exhibits', '/fish', '/games', '/learn', '/tools', '/videos', '/about', '/library', '/marketing', '/safe-football-game-for-kids', '/sitemap', '/feed.xml'];
export const TRACE_EXCLUDES = { '**': PUBLIC_NOT_READ_AT_RUNTIME, ...Object.fromEntries(PRERENDERED_ONLY_FAMILIES.map(k => [k, ['public/learn/**']])) };
// The Vercel build skipped nothing before: `next build` re-ran ESLint + the type check (~2.5-3 min of every deploy). Every release already
// runs `tsc` and the test suite locally before the push (release gate), so on Vercel only (VERCEL=1 is set by Vercel itself) the
// duplicate is skipped. Local builds keep both checks.
const VERCEL_BUILD_CHECKS = process.env.VERCEL === '1' ? { typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true } } : {};
export default phase => ({ reactStrictMode: true, /* rc-28: FI_SRCMAP=1 = source maps for a bundle analysis build only (never for a release build) */ productionBrowserSourceMaps: process.env.FI_SRCMAP === "1", env: { NEXT_PUBLIC_BUILD_ID: BUILD_ID, /* mem_unload: the client half (reload bounce, WebKit pagehide fix) follows the same flip, lib/muCoop.ts */ NEXT_PUBLIC_MU_COOP_ALL: COOP_PLAY_FOR_EVERYONE && process.env.MEM_UNLOAD_COOP !== '0' ? '1' : '', /* comic look default (owner, Nov 29 2026): on for Vercel builds; locally only when passed */ NEXT_PUBLIC_LOOK_DEFAULT: process.env.NEXT_PUBLIC_LOOK_DEFAULT ?? (process.env.VERCEL ? 'comic' : ''), /* the new island (lib/newIsland.ts, Jan 1 2027): the same way; its bake too (bake-island-build.cjs) */ NEXT_PUBLIC_NEW_ISLAND: process.env.NEXT_PUBLIC_NEW_ISLAND ?? (process.env.VERCEL ? '1' : '') },experimental: { outputFileTracingIncludes: { '/admin': ['./data/seo/**'] }, outputFileTracingExcludes: TRACE_EXCLUDES, webpackBuildWorker: true }, ...VERCEL_BUILD_CHECKS, /* Production builds compile without webpack's persistent cache (Nov 16 2026). Next keeps that cache fully in memory in production (maxMemoryGenerations: Infinity) and Vercel restores .next/cache before each build, so every deploy loaded the previous packs (2.6 GB from one clean build, growing each deploy) on top of a fresh ~4.5 GB compile: the SEO release was SIGKILLed (OOM) on the 8 GB build machine. Dev keeps its cache. webpackBuildWorker stays on explicitly (a webpack hook would otherwise turn it off). */ webpack(config, { dev, isServer, webpack: wp }) { if (!dev) config.cache = false; /* rc-28 (Dec 8 2026, bundle trim): the client build takes lib/town/pocketBridgesSync.web.ts (null) for pocketBridgesSync.ts, so the 383 pocket-bridge rows load as their own lazy chunk (lib/town/pocketBridges.ts); Node (bake, tests) keeps the synchronous file. */ if (!isServer) config.plugins.push(new wp.NormalModuleReplacementPlugin(/[\\/]pocketBridgesSync$/, r => { r.request = r.request + '.web'; })); /* Omit shader notes from client bundles, keeping runtime markers (scripts/shader-comments.cjs). */ if (!isServer) config.module.rules.push({ test: /[\\/]lib[\\/]graphics[\\/](beanSkin|beanCostumes|waterSurface)\.ts$/, enforce: 'pre', loader: path.resolve('scripts/shader-comments.cjs') }); /* island-sea-2 (Dec 23 2026): the shore strip's old text loads only with lag_islandsea off (components/root/gameLoader.ts). Dec 25 2026: the walls' light (lib/town/wallArt.ts) is handed over there too. Dec 28 2026: the roofs' furniture (lib/town/townDress.ts) is fetched only by a device that builds the island itself. */ if (!isServer) config.plugins.push(new wp.NormalModuleReplacementPlugin(/[\\/](oldStrip|walls|townDress)$/, r => { r.request = r.request + '.web'; })); /* trim-dec22: the fish tales and chapters load with the fishing UI (lib/town/fishing/fishTales.ts, the one file that gets the real tables). */ if (!isServer) config.plugins.push(new wp.NormalModuleReplacementPlugin(/[\\/]fish(Stories|Chapters)$/, r => { if (!/[\\/]fishTales\.ts$/.test(r.contextInfo?.issuer || '')) r.request = r.request + '.web'; })); /* First-visit diet (Dec 1 2026, _recovery-nov20/FIRST-VISIT-BYTES-DEC1.md #4): Next 14.2's CssChunkingPlugin merges small CSS modules ACROSS chunk groups (any module under 30 KB joins its neighbours), so the room / HUD / dialog CSS of the lazily loaded game chunk was merged into the /play title's render-blocking stylesheets. Without it each chunk keeps its own CSS: the title blocks only on its own CSS, and webpack's CSS loader fetches a lazy chunk's CSS together with its JS (the import resolves after both), so nothing renders unstyled. */ if (!dev && !isServer) config.plugins = config.plugins.filter(p => p?.constructor?.name !== 'CssChunkingPlugin'); /* chunkwave (Dec 4 2026, _recovery-nov20/CHUNK-WAVE-DEC4.md): writes the game's chunk list into components/root/chunkWave.ts (used only with lag_chunkwave=1) */ if (!dev && !isServer) config.plugins.push(new ChunkWavePlugin()); /* asset-stable (Dec 5 2026): the build id lives in the webpack runtime only, see BuildIdRuntimePlugin */ if (!dev && !isServer) clientBuildIdFromRuntime(config); if (!dev && !isServer) config.plugins.push(new SortIncludedChunkIds()); /* asset-stable2: chunk -> modules report for the marketing gate */ if (!dev && !isServer) config.plugins.push(new ChunkModulesReport()); return config; }, distDir: process.env.NEXT_DIST_DIR || (phase === 'phase-development-server' ? '.next-dev' : '.next'), async headers() { return [securityHeaders(phase === 'phase-development-server'), ...frameHeaders(phase === 'phase-development-server'), ...cacheStatic, ...playProcessHeaders]; }, async rewrites() { return rewrites; }, async redirects() { return redirects; } });
