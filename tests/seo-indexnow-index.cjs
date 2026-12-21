// SEO-REL-21 (Dec 21 2026): scripts/indexnow.mjs --changed-since follows a sitemap INDEX (/sitemap.xml lists the family sitemaps,
// lib/site/sitemaps.ts) into every child sitemap, and a plain <urlset> still works as before. Fixtures: tests/fixtures/indexnow/
// (an index whose https children are read from the same folder). No network: fetch is poisoned; nothing is ever sent (--dry-run).
// usage: node tests/seo-indexnow-index.cjs
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),fx=path.join(root,'tests/fixtures/indexnow');
(async()=>{
 const realFetch=globalThis.fetch;let calls=0;globalThis.fetch=()=>{calls++;throw new Error('network in a test');};
 const m=await import(path.join(root,'scripts/indexnow.mjs'));
 const read=s=>{assert.ok(!/^https?:/.test(s),'fixture read went to the network: '+s);return fs.readFileSync(s,'utf8');};
 const idx=fs.readFileSync(path.join(fx,'sitemap.xml'),'utf8');
 assert.deepEqual(m.parseSitemapIndex(idx),['https://futbolisland.app/sitemaps/core.xml','https://futbolisland.app/sitemaps/rules.xml'],'index locs');
 assert.equal(m.parseSitemapIndex(fs.readFileSync(path.join(fx,'single.xml'),'utf8')),null,'a urlset is not an index');
 assert.equal(m.childSource('https://futbolisland.app/sitemaps/core.xml','https://futbolisland.app/sitemap.xml'),'https://futbolisland.app/sitemaps/core.xml');
 assert.equal(m.childSource('/sitemaps/core.xml','https://futbolisland.app/sitemap.xml'),'https://futbolisland.app/sitemaps/core.xml','relative child');
 const all=await m.collectEntries(path.join(fx,'sitemap.xml'),read);
 assert.equal(all.length,5,'every child url');
 assert.deepEqual(m.selectUrls(all,{since:'2026-12-18'}),['https://futbolisland.app/','https://futbolisland.app/learn/soccer-terms/red-card'],'changed since, this host only');
 assert.equal(m.selectUrls(all,{since:'2026-12-22'}).length,0);
 // the old single-sitemap behaviour
 const one=await m.collectEntries(path.join(fx,'single.xml'),read);
 assert.deepEqual(m.selectUrls(one,{since:'2026-12-01'}),['https://futbolisland.app/learn/soccer-terms/red-card'],'plain urlset');
 // a loop (an index naming itself) is read once
 const loop=await m.collectEntries('https://x.test/s.xml',s=>s==='https://x.test/s.xml'?'<sitemapindex><sitemap><loc>https://x.test/s.xml</loc></sitemap><sitemap><loc>https://x.test/a.xml</loc></sitemap></sitemapindex>':'<urlset><url><loc>https://futbolisland.app/a</loc></url></urlset>');
 assert.equal(loop.length,1,'index loop');
 globalThis.fetch=realFetch;assert.equal(calls,0,'no network');
 // the CLI end to end, dry run, fetch poisoned in the child too
 const r=spawnSync(process.execPath,['--import','data:text/javascript,globalThis.fetch=()=>{throw new Error("network")}',path.join(root,'scripts/indexnow.mjs'),'--dry-run','--changed-since','2026-12-18','--sitemap',path.join(fx,'sitemap.xml')],{encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/indexnow: 2 of 5 sitemap URLs changed since 2026-12-18.*dry run, nothing sent/);
 console.log('seo-indexnow-index: ok (index -> 2 children, 5 urls, 2 changed since 2026-12-18; single sitemap ok; no network)');
})().catch(e=>{console.error(e);process.exit(1);});
