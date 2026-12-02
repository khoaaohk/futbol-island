#!/usr/bin/env node
'use strict';
// title-smooth (Dec 2 2026), one-off codemod: turn named island builders into generators with pace yields, so a title (idle) warm slice
// can stop INSIDE them (lib/fastload.ts paceDue; false after Play / in Town's own build, so nothing changes there).
//   node scripts/dev/title-smooth/stepify.cjs <file>:<fn>[,<fn>] ... [--world]
// For each <fn> in <file>: `export function fn(a){body}` -> `export function* fn__steps(a){body + yields}` plus a wrapper
// `export function fn(...a){return drainSteps(fn__steps(...a));}` (same name, same result: tests and other callers unchanged).
// Yields: `if(paceDue())yield;` after each top-level statement and first thing in every loop body of the generator itself (never
// inside nested functions). --world: in lib/town/world.ts buildTownStepsInner, calls to the converted builders become
// `(yield* fn__steps(...))` and every loop body there gets the same first-line yield.
const fs = require('fs'), path = require('path');
const ts = require(path.join(__dirname, '../../../node_modules/typescript'));
const ROOT = path.join(__dirname, '../../..');
const args = process.argv.slice(2), world = args.includes('--world'), only = args.includes('--world-only'), callsOnly = args.includes('--calls-only'), wrapLoops = args.includes('--wrap-loops');
const YIELD = 'if(paceDue())yield;';
const edits = new Map(); // file -> [{pos, end, text}]
const add = (f, pos, end, text) => { if (!edits.has(f)) edits.set(f, []); edits.get(f).push({ pos, end, text }); };
const parse = f => ts.createSourceFile(f, fs.readFileSync(path.join(ROOT, f), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
// a nested generator (world.ts staticRegion / ferryBlock, driven by yield*) is part of the same step chain: not a boundary
const isFn = n => ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n)) && !n.asteriskToken) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isSetAccessor(n) || ts.isConstructorDeclaration(n) || ts.isClassDeclaration(n);
const isLoop = n => ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n);
// first-line yields in every block-bodied loop of `body` that is not inside a nested function
function loopYields(f, sf, body) {
  const visit = n => { if (n !== body && isFn(n)) return; if (isLoop(n) && n.statement && ts.isBlock(n.statement)) add(f, n.statement.getStart(sf) + 1, n.statement.getStart(sf) + 1, YIELD); ts.forEachChild(n, visit); };
  visit(body);
}
const converted = new Map(); // fn -> file
for (const a of args.filter(a => !a.startsWith('--'))) {
  const [f, list] = a.split(':'); const sf = parse(f), names = list.split(',');
  if (only || callsOnly) { for (const n of names) converted.set(n, f); continue; }
  for (const name of names) {
    const fn = sf.statements.find(s => ts.isFunctionDeclaration(s) && s.name && s.name.text === name);
    if (!fn) throw new Error(`${f}: no function ${name}`);
    const src = sf.text, kw = src.indexOf('function', fn.getStart(sf));
    add(f, kw, kw + 'function'.length + 1 + name.length, `function* ${name}__steps`);
    if (fn.type) add(f, fn.type.getStart(sf), fn.type.end, `Generator<unknown,${fn.type.getText(sf)},unknown>`);
    const stmts = fn.body.statements;
    for (let i = 0; i < stmts.length - 1; i++) { const s = stmts[i]; if (ts.isReturnStatement(s)) continue; add(f, s.end, s.end, YIELD); }
    loopYields(f, sf, fn.body);
    add(f, fn.end, fn.end, `\n/** title-smooth: the same build in one call (other callers, tests); the warm uses ${name}__steps. */\nexport function ${name}(...a:Parameters<typeof ${name}__steps>){return drainSteps(${name}__steps(...a));}`);
    converted.set(name, f);
  }
  // imports: paceDue + drainSteps from lib/fastload
  const rel = path.relative(path.dirname(path.join(ROOT, f)), path.join(ROOT, 'lib/fastload')).replace(/\\/g, '/');
  add(f, 0, 0, `import {paceDue,drainSteps} from '${rel.startsWith('.') ? rel : './' + rel}';/* title-smooth: pace yields inside this builder (idle title slices only) */\n`);
}
if (world || only || callsOnly || wrapLoops) {
  const f = 'lib/town/world.ts', sf = parse(f);
  const gen = sf.statements.find(s => ts.isFunctionDeclaration(s) && s.name && s.name.text === 'buildTownStepsInner');
  const visit = n => {
    if (n !== gen.body && isFn(n)) return;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && converted.has(n.expression.text)) {
      add(f, n.getStart(sf), n.expression.end, `(yield* ${n.expression.text}__steps`); add(f, n.end, n.end, ')');
    }
    ts.forEachChild(n, visit);
  };
  if (!wrapLoops) visit(gen.body);
  if (world || only) loopYields(f, sf, gen.body);
  // --wrap-loops: loops whose body is ONE statement (no block) get `{if(paceDue())yield;<statement>}`
  if (wrapLoops) { const v2 = n => { if (n !== gen.body && isFn(n)) return; if (isLoop(n) && n.statement && !ts.isBlock(n.statement)) { add(f, n.statement.getStart(sf), n.statement.getStart(sf), '{' + YIELD); add(f, n.statement.end, n.statement.end, '}'); } ts.forEachChild(n, v2); }; v2(gen.body); }
  // add the __steps names to the import that brings each builder in
  if (!wrapLoops) for (const imp of sf.statements.filter(ts.isImportDeclaration)) {
    const nb = imp.importClause && imp.importClause.namedBindings; if (!nb || !ts.isNamedImports(nb)) continue;
    const extra = nb.elements.filter(e => converted.has(e.name.text)).map(e => e.name.text + '__steps');
    if (extra.length) add(f, nb.elements.end, nb.elements.end, ',' + extra.join(','));
  }
}
for (const [f, list] of edits) {
  let s = fs.readFileSync(path.join(ROOT, f), 'utf8');
  list.sort((a, b) => b.pos - a.pos || b.end - a.end);
  for (const e of list) s = s.slice(0, e.pos) + e.text + s.slice(e.end);
  fs.writeFileSync(path.join(ROOT, f), s);
  console.log('stepify', f, list.length, 'edits');
}
