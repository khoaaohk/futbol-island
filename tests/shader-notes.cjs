// A comment inside shader text is part of a string, so the build cannot take it out and every player downloads it (Dec 26 2026: 27 KB of them in
// the first download, which is full). In the files below a note is written as  ${/* the note */''}  : it stays where it is in the source, and the
// build drops it whole. lib/graphics/waterSurface.ts (another 5 KB) is not in the list yet: other sea files find their place in its text by
// pieces that hold its comments.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),K=ts.SyntaxKind,base=path.resolve(__dirname,'..');
const FILES=['lib/town/fishing/underwater.ts','lib/graphics/beanSkin.ts','lib/graphics/libraryBeanSkin.ts','lib/town/water/clearWindow.ts','lib/graphics/comicSky.ts','lib/town/trainWorld.ts','lib/graphics/pondWater.ts','lib/museum/wcBalls/glsl.ts','lib/graphics/shirtNumbers.ts','lib/graphics/skyDome.ts','lib/graphics/beanCostumes.ts'];
// texts the game itself looks for in the finished shader (beanCostumes.ts puts its lines in front of this one): these must be shipped
const MARKERS=[{text:'// Derivatives outside the region branches',in:['lib/graphics/beanSkin.ts','lib/graphics/libraryBeanSkin.ts'],by:'lib/graphics/beanCostumes.ts'}];
const SHADER=/\b(vec[234]|float|uniform|varying|gl_|texture2D|mix\()/;
const pieces=file=>{const s=fs.readFileSync(path.join(base,file),'utf8'),sf=ts.createSourceFile(file,s,ts.ScriptTarget.ES2020,true),out=[];
 const v=n=>{if([K.NoSubstitutionTemplateLiteral,K.TemplateHead,K.TemplateMiddle,K.TemplateTail].includes(n.kind)&&SHADER.test(n.text))out.push([n.text,sf.getLineAndCharacterOfPosition(n.getStart()).line+1]);ts.forEachChild(n,v);};v(sf);return out;};
const shipped=[];let notes=0;
for(const f of FILES){notes+=(fs.readFileSync(path.join(base,f),'utf8').match(/\$\{\/\*[\s\S]*?\*\/''\}/g)||[]).length;
 for(const [text,line] of pieces(f))for(const m of text.matchAll(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g)){if(MARKERS.some(k=>m[0].startsWith(k.text)))continue;
  if(m[0].startsWith('//')&&m.index+m[0].length===text.length)continue;// it runs into a ${value}: one line of its own
  shipped.push(`${f}:${line+text.slice(0,m.index).split('\n').length-1} ${m[0].slice(0,60)}`);}}
assert.deepEqual(shipped,[],"notes that every player would download; write them as ${/* note */''}");
for(const k of MARKERS){assert.ok(fs.readFileSync(path.join(base,k.by),'utf8').includes(k.text),k.by+' still looks for '+k.text);for(const f of k.in)assert.ok(pieces(f).some(([t])=>t.includes(k.text)),f+' ships the text that '+k.by+' looks for');}
assert.ok(notes>120,'the notes are still in the source: '+notes);
(async()=>{// what all this rests on: the build's own minifier takes such a note out whole
 const swc=await require(path.join(base,'node_modules/next/dist/build/swc/index.js')).loadBindings();
 const src="export const a=`uniform float x;${/* one */''}\n ${/* two */''}\n void main(){gl_FragColor=vec4(x);}`;",js=await swc.transform(src,{jsc:{parser:{syntax:'typescript'},target:'es2020'},module:{type:'es6'}}),min=await swc.minify(js.code,{compress:true,mangle:true,module:true});
 assert.ok(!/one|two|\$\{/.test(min.code)&&/void main/.test(min.code),'the minifier drops the notes: '+min.code);
 console.log(`shader-notes: ${notes} notes in ${FILES.length} files, none of them shipped`);
})().catch(e=>{console.error(e);process.exit(1);});
