// Bundles one TypeScript entry for node or the browser with whatever esbuild this Mac has (no new dependency). Dev tool only.
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..');
const found=['esbuild','/opt/homebrew/lib/node_modules/vercel/node_modules/esbuild'].map(p=>{try{return require(p);}catch{return null;}}).find(Boolean);
if(!found)throw new Error('no esbuild found');
exports.bundle=(entry,outfile,extra={})=>{fs.mkdirSync(path.dirname(outfile),{recursive:true});return found.buildSync({absWorkingDir:root,entryPoints:[entry],outfile,bundle:true,format:'cjs',platform:'node',logLevel:'warning',preserveSymlinks:true,tsconfig:path.join(root,'tsconfig.json'),...extra});};
exports.load=(entry)=>{const out=path.join(require('os').tmpdir(),'surf-'+process.pid+'-'+entry.replace(/\W+/g,'_')+'.cjs');exports.bundle(entry,out);const m=require(out);fs.unlinkSync(out);return m;};
