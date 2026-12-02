#!/usr/bin/env node
// Snapshot mode, static COMPLETENESS scan of lib/town/world.ts (Dec 1 2026, snap-bake): which names the code AFTER the resume point
// (wBeacon('w:batch-prep')) reads that the SKIPPED region (after wBeacon(<start>) up to the resume point) produces:
//   made:    top-level declarations of the build function inside the region, read after it
//   changed: top-level declarations made before the region that the region assigns or mutates (push / set / add / splice / delete /
//            length= / property writes / passed to a call as an argument object field or argument), read after it
// tests/snap-bake.cjs (f) asserts every name is covered (table / handles / leftovers / baked data / LIVE / not needed).
// usage: node scripts/snap-region-scan.cjs [--start=w:cafe-school]
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..'),ts=require('node:module').createRequire(base+'/package.json')('typescript');
function scan({file=path.join(base,'lib/town/world.ts'),start='w:cafe-school',resume='w:batch-prep'}={}){
 const src=fs.readFileSync(file,'utf8'),sf=ts.createSourceFile(file,src,ts.ScriptTarget.ES2020,true,ts.ScriptKind.TS);
 let body=null;const find=n=>{if(body)return;if((ts.isFunctionDeclaration(n)||ts.isFunctionExpression(n))&&n.body&&n.body.getText(sf).includes(`wBeacon('${resume}')`)&&n.body.statements.some(s=>s.getText(sf).includes(`wBeacon('${resume}')`)))body=n.body;else ts.forEachChild(n,find);};find(sf);
 if(!body)throw new Error('scan: build function not found');
 const st=body.statements,iS=st.findIndex(s=>s.getText(sf).includes(`wBeacon('${start}')`)),iR=st.findIndex(s=>s.getText(sf).includes(`wBeacon('${resume}')`));
 if(iS<0||iR<0||iR<=iS)throw new Error('scan: beacons not found as top-level statements');
 const line=n=>sf.getLineAndCharacterOfPosition(n.getStart(sf)).line+1;
 const names=(b,out)=>{if(ts.isIdentifier(b))out.push(b.text);else if(ts.isObjectBindingPattern(b)||ts.isArrayBindingPattern(b))for(const e of b.elements)if(!ts.isOmittedExpression(e))names(e.name,out);return out;};
 const declsOf=s=>{const out=[];if(ts.isVariableStatement(s))for(const d of s.declarationList.declarations)names(d.name,out);else if((ts.isFunctionDeclaration(s)||ts.isClassDeclaration(s))&&s.name)out.push(s.name.text);return out;};
 const declLine=new Map(),before=new Set(),inRegion=new Set();
 st.forEach((s,i)=>{for(const n of declsOf(s)){if(i<=iS)before.add(n);else if(i<iR)inRegion.add(n);declLine.set(n,line(s));}});
 // the region's statement (iS) itself runs before the beacon: statements iS+1 .. iR-1 plus the tail of iS after the beacon are the region
 const reads=new Map();const isRef=id=>{const p=id.parent;if(ts.isPropertyAccessExpression(p)&&p.name===id)return false;if(ts.isPropertyAssignment(p)&&p.name===id)return false;if((ts.isVariableDeclaration(p)||ts.isParameter(p)||ts.isBindingElement(p)||ts.isFunctionDeclaration(p))&&p.name===id)return false;return true;};
 const walkReads=n=>{if(ts.isIdentifier(n)&&isRef(n)){const a=reads.get(n.text)||[];if(a.length<4)a.push(line(n));reads.set(n.text,a);}ts.forEachChild(n,walkReads);};
 for(let i=iR;i<st.length;i++)walkReads(st[i]);
 // closures declared before the region (arrow consts / function declarations): what each reads and writes, so a later call of one
 // counts as a read of its free names, and a region call of one counts as the region writing what it writes (to a fixpoint)
 const fnBody=new Map();for(let i=0;i<=iS;i++){const s=st[i];if(ts.isFunctionDeclaration(s)&&s.name&&s.body)fnBody.set(s.name.text,s.body);
  else if(ts.isVariableStatement(s))for(const d of s.declarationList.declarations)if(ts.isIdentifier(d.name)&&d.initializer&&(ts.isArrowFunction(d.initializer)||ts.isFunctionExpression(d.initializer)))fnBody.set(d.name.text,d.initializer.body);}
 const fnReads=new Map(),fnCalls=new Map();for(const [f,b] of fnBody){const r=new Set(),c=new Set();const w=n=>{if(ts.isIdentifier(n)&&isRef(n)){r.add(n.text);if(ts.isCallExpression(n.parent)&&n.parent.expression===n)c.add(n.text);}ts.forEachChild(n,w);};w(b);fnReads.set(f,r);fnCalls.set(f,c);}
 for(let grew=true;grew;){grew=false;for(const [f,r] of fnReads)if(reads.has(f))for(const n of r)if(!reads.has(n)){reads.set(n,['via '+f]);grew=true;}}
 const changed=new Map();const root=e=>{while(ts.isPropertyAccessExpression(e)||ts.isElementAccessExpression(e)||ts.isNonNullExpression(e)||ts.isParenthesizedExpression(e))e=e.expression;return ts.isIdentifier(e)?e.text:null;};
 const note=(n,how,node)=>{if(!n||!before.has(n))return;const a=changed.get(n)||new Set();a.add(how+'@'+line(node));changed.set(n,a);};
 const walkW=n=>{
  if(ts.isBinaryExpression(n)&&n.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&n.operatorToken.kind<=ts.SyntaxKind.LastAssignment)note(root(n.left),ts.isIdentifier(n.left)?'assign':'write',n);
  if((ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n))&&(n.operator===ts.SyntaxKind.PlusPlusToken||n.operator===ts.SyntaxKind.MinusMinusToken))note(root(n.operand),'assign',n);
  if(ts.isCallExpression(n)){const c=n.expression;if(ts.isPropertyAccessExpression(c)&&/^(push|unshift|splice|set|add|delete|clear|fill|sort|pop|shift)$/.test(c.name.text))note(root(c.expression),c.name.text,n);
   for(const a of n.arguments){if(ts.isIdentifier(a))note(a.text,'arg',n);else if(ts.isObjectLiteralExpression(a))for(const p of a.properties){if(ts.isShorthandPropertyAssignment(p))note(p.name.text,'arg',n);else if(ts.isPropertyAssignment(p)&&ts.isIdentifier(p.initializer))note(p.initializer.text,'arg',n);}}}
  ts.forEachChild(n,walkW);};
 for(let i=iS+1;i<iR;i++)walkW(st[i]);
 // region calls of pre-region closures: the closure's own writes count (transitively through the closures it calls)
 const regionCalls=new Set();const wc=n=>{if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression))regionCalls.add(n.expression.text);if(ts.isIdentifier(n)&&fnBody.has(n.text)&&isRef(n))regionCalls.add(n.text);ts.forEachChild(n,wc);};for(let i=iS+1;i<iR;i++)wc(st[i]);
 const seen=new Set(),queue=[...regionCalls].filter(f=>fnBody.has(f));while(queue.length){const f=queue.pop();if(seen.has(f))continue;seen.add(f);const b=fnBody.get(f);
  const save=note;walkWIn(b,f);for(const g of fnCalls.get(f)||[])if(fnBody.has(g)&&!seen.has(g))queue.push(g);}
 function walkWIn(b,f){const w=n=>{
  if(ts.isBinaryExpression(n)&&n.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&n.operatorToken.kind<=ts.SyntaxKind.LastAssignment)note(root(n.left),'via '+f,n);
  if(ts.isCallExpression(n)){const c=n.expression;if(ts.isPropertyAccessExpression(c)&&/^(push|unshift|splice|set|add|delete|clear|fill|sort|pop|shift)$/.test(c.name.text))note(root(c.expression),'via '+f,n);}
  ts.forEachChild(n,w);};w(b);}
 const made=[...inRegion].filter(n=>reads.has(n)).map(n=>({name:n,decl:declLine.get(n),readAt:reads.get(n)}));
 const chg=[...changed].filter(([n])=>reads.has(n)).map(([n,h])=>({name:n,decl:declLine.get(n),how:[...h].slice(0,4),readAt:reads.get(n)}));
 return {region:[line(st[iS]),line(st[iR])],made,changed:chg};}
module.exports={scan};
if(require.main===module){const a=process.argv.slice(2),start=(a.find(x=>x.startsWith('--start='))||'--start=w:cafe-school').slice(8);const r=scan({start});
 console.log('region lines',r.region.join('-'),'made',r.made.length,'changed',r.changed.length);for(const m of r.made)console.log('made   ',m.name.padEnd(28),m.decl,'read',m.readAt.join(','));for(const c of r.changed)console.log('changed',c.name.padEnd(28),c.decl,c.how.join(' '),'read',c.readAt.join(','));}
