// The two lists of a baked island (public/island/<bake>/packs) and their names: MANIFEST = its packs, INDEX = its data files. The names go with the form of
// what they list, as the page asks for them (lib/town/islandPacks.ts MANIFEST_FILE, INDEX_FILE).
//
// Beside them, under the names of before, stands the SAME island in the form of before: manifest v4 with packs of header v3, the shore field's file v2, the
// far layer's file v1. They are for pages that were open when the lanes came out (Dec 30 2026). A page keeps its code until it is loaded again; one that
// meets a list v5 refuses it and builds the whole island itself, which is slow and needs memory a phone has not got. Nobody else downloads them.
// To be dropped one release later: OLD_SHORE (bake-town.cjs), write(false) (bake-island-stable.cjs), `old` (bake-island-far.cjs), tests/old-pages.cjs.
const fs=require('node:fs'),path=require('node:path');
const MANIFEST='manifest5.json',INDEX='world-index5.json',MANIFEST_OLD='manifest.json',INDEX_OLD='world-index.json';
/** The key the bake keeps the old shore file under until the lists are written. */
const OLD_SHORE='shore-field-old';
const newest=(dir,a,b)=>{const f=path.join(dir,a);return fs.existsSync(f)?f:path.join(dir,b);};
/** The list a page of today gets from a bake folder (while the bake runs there is only the one under the old name). */
const manifestFile=dir=>newest(dir,MANIFEST,MANIFEST_OLD),indexFile=dir=>newest(dir,INDEX,INDEX_OLD);
/** All lists in a bake folder. */
const listsIn=dir=>{try{return fs.readdirSync(dir).filter(f=>/^(manifest|world-index)\d*\.json$/.test(f)).map(f=>path.join(dir,f));}catch{return [];}};
/** Both data lists of a finished bake: only the shore field's file differs. */
function writeIndex(dir,wi){const {[OLD_SHORE]:old,...files}=wi.files,put=(f,files)=>fs.writeFileSync(path.join(dir,f),JSON.stringify({...wi,files},null,1));put(INDEX,files);put(INDEX_OLD,old?{...files,'shore-field':old}:files);}
module.exports={MANIFEST,INDEX,MANIFEST_OLD,INDEX_OLD,OLD_SHORE,manifestFile,indexFile,listsIn,writeIndex};
