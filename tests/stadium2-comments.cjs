// stadium-fix6 (Dec 11 2026): this file family has twice lost code to a `//` comment on a long one-line statement run (the label
// atlas settings; the bowl meshes' s2Group / matrixAutoUpdate tags: "...vertex colours)mesh.matrixAutoUpdate=false;"), which
// silently disabled the camera drop-out, the outside cull and the LOD. FAILS when the text after a `//` (outside strings and
// block comments) looks like a statement: a member assignment (a.b=...), a tight assignment (x=y), a call ended by `;`, or `;`
// followed by an identifier being assigned / called / dereferenced. Prose in these comments writes `a = b` with spaces.
// usage: node tests/stadium2-comments.cjs   (self-check: the decks bug line must be caught)
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const base=path.resolve(__dirname,'..');
const FILES=[...fs.readdirSync(path.join(base,'lib/town/stadium2')).filter(f=>/\.tsx?$/.test(f)).map(f=>'lib/town/stadium2/'+f),
 ...fs.readdirSync(path.join(base,'lib/town')).filter(f=>/^stadium2\w*\.ts$/.test(f)||f==='pocketBridges.s2.data.ts').map(f=>'lib/town/'+f),
 ...(fs.existsSync(path.join(base,'components/stadium2'))?fs.readdirSync(path.join(base,'components/stadium2')).filter(f=>/\.tsx?$/.test(f)).map(f=>'components/stadium2/'+f):[])];
/** index of a line comment's `//` outside strings, template literals, regex-free code and block comments (-1: none). */
function commentStart(s){let q=null;for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==='\\'){i++;continue;}if(c===q)q=null;continue;}
 if(c==='"'||c==="'"||c==='`'){q=c;continue;}if(c==='/'&&s[i+1]==='*'){const e=s.indexOf('*/',i+2);if(e<0)return -1;i=e+1;continue;}if(c==='/'&&s[i+1]==='/')return i;}return -1;}
const CODE=[/[\w$\]]\.[A-Za-z_$][\w$]*\s*=[^=>]/,/[A-Za-z_$][\w$]*=[^=>\s]/,/[A-Za-z_$][\w$]*\([^()]*\);/,/;[A-Za-z_$][\w$]*\s*[.(=\[]/];
const suspect=line=>{const i=commentStart(line);if(i<0)return null;const c=line.slice(i+2).replace(/`[^`]*`/g,'``').replace(/\b[A-Z][A-Z0-9_]*=\S+/g,'ENV');/* quoted code and ENV=1 settings are prose */const m=CODE.map(r=>r.exec(c)).find(Boolean);return m?m[0]:null;};
// self-check on the two historical bug shapes
assert.ok(suspect("const mesh=new T.Mesh(g,m);mesh.castShadow=false;// F4: no live shadows (baked in the vertex colours)mesh.matrixAutoUpdate=false;mesh.updateMatrix();"));
assert.ok(suspect(" const tex=new T.CanvasTexture(c);// M3: no mip generation on the device tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;"));
assert.equal(suspect("x=1;// a prose comment: the side frame d = out from centre, a = along (see layout.ts)"),null);
assert.equal(suspect("y=2;// run it with `&lag_stadium2=1` (STADIUM2=1 node x.cjs); world.ts then"),null);
assert.equal(suspect("const s='http://a.b/c=d;e()';"),null);
const hits=[];for(const f of FILES){fs.readFileSync(path.join(base,f),'utf8').split('\n').forEach((l,n)=>{const m=suspect(l);if(m)hits.push(`${f}:${n+1}: comment holds code-like text "${m}"`);});}
if(hits.length){console.error(hits.join('\n'));}
assert.equal(hits.length,0,hits.length+' line comment(s) hold a statement: move the code out of the comment (or write the prose with spaces: a = b)');
console.log('stadium2-comments ok: '+FILES.length+' files, 0 statements inside // comments');
