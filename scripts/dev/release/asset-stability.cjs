#!/usr/bin/env node
/**
 * asset-stability (Dec 5 2026, owner: game releases must not make Googlebot re-fetch the marketing pages' assets;
 * ~/Desktop/SEO/Futbol SEO releases vs crawling Dec 5.md). Builds nothing: reads two finished `next build` output dirs.
 *
 *   node scripts/dev/release/asset-stability.cjs <oldDist> <newDist> [--allow=N]
 *   node scripts/dev/release/asset-stability.cjs <dist>                 (one build: only the single-build checks)
 *   --path-ids-ok: builds made in two DIFFERENT folders (e.g. the live worktree vs a release candidate's): a page chunk that differs
 *     ONLY in its entry module id (absolute path in the next-app-loader request; Vercel always builds in one folder) is not counted.
 *
 * For each marketing route below it lists the JS / CSS files the page loads (the prerendered HTML's references; /es pages render
 * on request, so their files come from app-build-manifest.json) and FAILS when:
 *  - any reference carries `?dpl=` (Vercel Skew Protection's query: next.config.mjs turns it off; it renamed every asset each release);
 *  - the build id (`self.__FI_BUILD__`, set in the webpack runtime only) appears in any other file a marketing page loads;
 *  - between the two builds, a CSS file name changed, or more than N (default 0) JS files changed besides the webpack runtime
 *    (it lists every lazy chunk's hash, so it changes whenever the game changes; one 34 KB file shared by every page).
 * Use it on two builds of the SAME worktree path (module ids of the app entries depend on the absolute path).
 */
const fs=require('fs'),path=require('path');
const ROUTES=[
 ['/',['/layout','/(site)/layout','/(site)/page'],'index.html'],
 ['/learn/soccer-positions',['/layout','/(site)/layout','/(site)/learn/soccer-positions/page'],'learn/soccer-positions.html'],
 ['drill',['/layout','/(site)/layout','/(site)/learn/soccer-drills/[slug]/page'],'learn/soccer-drills/at-home.html'],
 ['term',['/layout','/(site)/layout','/(site)/learn/soccer-terms/[slug]/page'],'learn/soccer-terms/assist.html'],
 ['skill moves hub',['/layout','/(site)/layout','/(site)/learn/soccer-skill-moves/page'],'learn/soccer-skill-moves.html'],
 ['skill move',['/layout','/(site)/layout','/(site)/learn/soccer-skill-moves/[slug]/page'],'learn/soccer-skill-moves/step-over.html'],/* push 16: the move page; its lazily loaded 3D viewer chunks are checked in the browser (RC-FINAL16-DEC5.md) */
 ['/games',['/layout','/(site)/layout','/(site)/games/page'],'games.html'],/* asset-stable2 (Dec 8 2026): the hubs */
 ['/library',['/layout','/(site)/layout','/(site)/library/page'],'library.html'],
 ['/es/*',['/layout','/es/layout','/es/[[...path]]/page'],null],
];
const RX=/\/_next\/(static\/[A-Za-z0-9_\-./()[\]@%~]+?\.(?:js|css))(\?[^"'\\\s]*)?/g;
const runtime=f=>/^static\/chunks\/webpack-[0-9a-f]+\.js$/.test(f);
function pageFiles(dist,keys,html){
 const out=new Map();// file -> query
 const add=(f,q='')=>{f=f.replace(/\\/g,'');if(!out.has(f)||q)out.set(f,q);};
 const bm=JSON.parse(fs.readFileSync(path.join(dist,'build-manifest.json'),'utf8'));
 for(const f of [...(bm.rootMainFiles||[]),...(bm.polyfillFiles||[])])add(f);
 const am=JSON.parse(fs.readFileSync(path.join(dist,'app-build-manifest.json'),'utf8')).pages;
 let known=!!am[keys[keys.length-1]];for(const k of keys)if(am[k])for(const f of am[k])add(f);// the route exists when its page does
 const hp=html&&path.join(dist,'server/app',html);
 if(hp&&fs.existsSync(hp)){known=true;for(const m of fs.readFileSync(hp,'utf8').matchAll(RX))add(decodeURI(m[1].replace(/\\/g,'')),m[2]||'');}
 return known?out:null;
}
function buildId(dist){
 for(const f of fs.readdirSync(path.join(dist,'static/chunks')))if(runtime('static/chunks/'+f)){const m=/self\.__FI_BUILD__="([^"]+)"/.exec(fs.readFileSync(path.join(dist,'static/chunks',f),'utf8'));if(m)return m[1];}
 return null;
}
// asset-stable2: a page / layout chunk whose only difference is its entry module id (`{12345:function` + `.s=12345`). That id hashes the
// next-app-loader request, whose query carries absolute paths, so two builds made in DIFFERENT folders differ there (not a code change).
function sameButEntryId(fa,fb){try{const A=fs.readFileSync(fa,'utf8'),B=fs.readFileSync(fb,'utf8');const ea=/\.s=(\d+)\)/.exec(A),eb=/\.s=(\d+)\)/.exec(B);if(!ea||!eb)return false;
 const norm=(t,id)=>t.split(new RegExp(`\\b${id}\\b`)).join('<E>');return norm(A,ea[1])===norm(B,eb[1]);}catch{return false;}}
function check(distA,distB,allow=0,pathIdsOk=false){
 const errs=[],rows=[];
 const dists=distB?[distA,distB]:[distA];
 const ids=dists.map(buildId);
 dists.forEach((d,i)=>{if(!ids[i])errs.push(`${d}: no self.__FI_BUILD__ in the webpack runtime (next.config.mjs BuildIdRuntimePlugin)`);});
 for(const [name,keys,html] of ROUTES){
  const sets=dists.map(d=>pageFiles(d,keys,html));
  if(sets.some(s=>!s)){rows.push(`${name}: not in this build (skipped)`);continue;}
  sets.forEach((s,i)=>{for(const [f,q] of s){
   if(/(^|[?&])dpl=/.test(q))errs.push(`${name}: ${f}${q} carries ?dpl=`);
   const p=path.join(dists[i],f);
   if(ids[i]&&!runtime(f)&&f.endsWith('.js')&&fs.existsSync(p)&&fs.readFileSync(p,'utf8').includes(ids[i]))errs.push(`${name}: ${f} contains the build id ${ids[i]}`);
  }});
  if(!distB){rows.push(`${name}: ${sets[0].size} files`);continue;}
  const [a,b]=sets.map(s=>new Set(s.keys()));
  const changed=[...b].filter(f=>!a.has(f));
  const gone=[...a].filter(f=>!b.has(f));
  const pathOnly=changed.filter(f=>{const base=f.replace(/-[0-9a-f]{16}\.js$/,'');const old=gone.find(g=>g.replace(/-[0-9a-f]{16}\.js$/,'')===base);if(old&&f.endsWith('.js')&&!runtime(f)&&sameButEntryId(path.join(distA,old),path.join(distB,f)))return true;
   const nb=/\/(\d+)-[0-9a-f]{16}\.js$/.exec(f);/* a chunk NAMED by such a path-hashed module id (a layout's client-reference chunk): same content but its own id */
   return !!nb&&gone.some(g=>{const na=/\/(\d+)-[0-9a-f]{16}\.js$/.exec(g);if(!na)return false;try{const A=fs.readFileSync(path.join(distA,g),'utf8'),B=fs.readFileSync(path.join(distB,f),'utf8');return A.split(new RegExp(`\\b${na[1]}\\b`)).join('<C>')===B.split(new RegExp(`\\b${nb[1]}\\b`)).join('<C>');}catch{return false;}});});
  const kb=changed.reduce((t,f)=>t+(fs.existsSync(path.join(distB,f))?fs.statSync(path.join(distB,f)).size:0),0)/1024;
  const css=changed.filter(f=>f.endsWith('.css')),other=changed.filter(f=>f.endsWith('.js')&&!runtime(f)&&!(pathIdsOk&&pathOnly.includes(f)));
  if(pathOnly.length)rows.push(`${name}: ${pathOnly.length} of the renamed files differ ONLY in their entry module id (the next-app-loader query holds the worktree's absolute path: builds from two different folders; Vercel always builds in one): ${pathOnly.map(f=>f.replace('static/chunks/','')).join(', ')}`);
  rows.push(`${name}: ${b.size} files, ${changed.length} new names (${kb.toFixed(1)} KB)${changed.length?': '+changed.map(f=>f.replace('static/chunks/','')).join(', '):''}`);
  if(css.length)errs.push(`${name}: CSS renamed: ${css.join(', ')}`);
  if(other.length>allow)errs.push(`${name}: ${other.length} JS files renamed besides the webpack runtime (allowed ${allow}): ${other.join(', ')}`);
 }
 return {errs,rows};
}
module.exports={check,pageFiles,buildId,ROUTES};
if(require.main===module){
 const args=process.argv.slice(2),allow=Number((args.find(a=>a.startsWith('--allow='))||'--allow=0').slice(8)),pathIdsOk=args.includes('--path-ids-ok');
 const [a,b]=args.filter(x=>!x.startsWith('--'));
 if(!a){console.error('usage: asset-stability.cjs <oldDist> [newDist] [--allow=N]');process.exit(2);}
 const {errs,rows}=check(a,b,allow,pathIdsOk);
 for(const r of rows)console.log('  '+r);
 if(errs.length){console.log(`asset-stability: FAIL (${errs.length})`);for(const e of errs)console.log('  x '+e);process.exit(1);}
 console.log('asset-stability: ok');
}
