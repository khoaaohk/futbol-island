#!/usr/bin/env node
// Writes the list of facts and sources in docs/under/SEA-BOOK.md from lib/under/seaPages.ts (between its two marks). Run it after a text has changed: node scripts/under/sea-book-doc.cjs
const fs=require('fs'),path=require('path'),vm=require('vm'),ts=require('typescript'),base=path.resolve(__dirname,'../..'),doc=path.join(base,'docs/under/SEA-BOOK.md');
const load=f=>{const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(base,f),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{module:m,exports:m.exports,require:()=>({})});return m.exports;};
const {SEA_IDS,NAMES,LIVING}=load('lib/under/seaIds.ts'),{PAGES,PARTS}=load('lib/under/seaPages.ts'),lines=[],fact=f=>`- ${f[0]} [${f[1]}](${f[2]})`;
for(const id of SEA_IDS){const p=PAGES[id];lines.push(`### ${NAMES[id]} (\`${id}\`)${LIVING.has(id)?'':': not in the sea yet'}`,'','The animal:',...p.about.map(fact),'',`Football, "${p.title}":`,...p.story.map(fact),...(p.like?['',`Our comparison: ${p.like}`]:[]),'',`Our tip: ${p.play}`,'');}
for(const p of PARTS)lines.push(`### Team photo: ${p.name}`,'',`Football, "${p.title}":`,...p.story.map(fact),'',`Our tip: ${p.play}`,'');
const was=fs.readFileSync(doc,'utf8'),A='<!-- facts: written by scripts/under/sea-book-doc.cjs -->',B='<!-- end of facts -->',i=was.indexOf(A),j=was.indexOf(B);if(i<0||j<i)throw new Error('the marks are gone from '+doc);
fs.writeFileSync(doc,was.slice(0,i+A.length)+'\n\n'+lines.join('\n')+was.slice(j));console.log(SEA_IDS.length+' animals and '+PARTS.length+' team photos written');
