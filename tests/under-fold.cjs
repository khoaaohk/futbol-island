// Done and Back in the sea's windows fold away like every other Done of the game (owner, Dec 26 2026).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),m={exports:{}};
let later=null;new Function('exports','module','require','setTimeout','clearTimeout',ts.transpileModule(read('lib/under/fold.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m.exports,m,require,(f,ms)=>{later={f,ms};return 1;},()=>{later=null;});
const {folds,FOLD_MS,FOLD_CSS}=m.exports;
const button=()=>{const a=new Map(),l=[];return{a,setAttribute:(k,v)=>a.set(k,v),removeAttribute:k=>a.delete(k),addEventListener:(_,f)=>l.push(f),click:()=>l.forEach(f=>f()),innerHTML:''};};
{let gone=0;const b=button(),flat=folds(b,'done',()=>gone++,()=>false);assert.equal(b.a.get('aria-label'),'Done');assert(/>Done<\/span>/.test(b.innerHTML));
 b.click();assert(b.a.has('data-closing'),'it folds');assert.equal(gone,0,'the window waits for it');assert.equal(later.ms,FOLD_MS);b.click();assert.equal(gone,0,'a second tap does nothing');
 later.f();assert.equal(gone,1);assert(b.a.has('data-departing'));flat();assert(!b.a.has('data-closing')&&!b.a.has('data-departing'),'whole again');b.click();assert(b.a.has('data-closing'),'and it works again');flat();assert.equal(later,null,'shut another way: nothing comes after');}
{let gone=0;const b=button();folds(b,'back',()=>gone++,()=>true);b.click();assert.equal(gone,1,'calm: at once');assert(!b.a.has('data-closing'));assert.equal(b.a.get('aria-label'),'Back');}
const D=read('components/DoneButton.module.css'),T=read('components/DoneButton.tsx'),I=read('components/Icon.tsx');
assert(T.includes(`},${FOLD_MS});`),'the same time as the shared button');assert(/data-closing=true\]\{width:44px/.test(D)&&/data-closing\]\{width:44px/.test(FOLD_CSS));assert(D.includes('width 220ms cubic-bezier(.22,.7,.3,1)')&&FOLD_CSS.includes('width 220ms cubic-bezier(.22,.7,.3,1)'));
for(const n of ['back','check']){const d=new RegExp(`\\b${n}: *'([^']*)'`).exec(I)[1];assert(read('lib/under/fold.ts').includes(d),'the sign '+n);}
for(const [f,n] of [['bookDoor',/folds\([^;]*'done'/],['seaBook',/folds\(back,'back'/],['seaChart',/folds\(shut,'done'/]])assert(n.test(read(`lib/under/${f}.ts`)),f);
console.log('under-fold: all good');
