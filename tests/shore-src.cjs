// lib/graphics/islandShore.ts as the source checks know it: the old strip's text (oldStripText.ts, its own file since Dec 23 2026) put back in its place.
const fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
module.exports=()=>{const o=read('lib/graphics/oldStripText.ts'),i=o.indexOf('const STRIP_VERT_GLSL='),j=o.lastIndexOf('\nreturn {vert:'),s=read('lib/graphics/islandShore.ts'),k=s.indexOf('/* OLD-STRIP');if(i<0||j<0||k<0)throw new Error('shore-src');return s.slice(0,k)+o.slice(i,j)+s.slice(k);};
