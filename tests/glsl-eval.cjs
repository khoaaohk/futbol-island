// Runs small GLSL functions on the processor (Dec 26 2026), so that a test can ask what a piece of the sea's shader text really answers instead of reading its letters. Only what those pieces use: float / int / bool / vec2..4,
// swizzles (read and write), + - * / & >>, comparisons, ?:, if / else, for, return, global values, the usual built-ins. No matrices, no textures. const {moonWay}=run(TEXT,{uSf:[[..],..],cameraPosition:[x,y,z],..}) ; vectors are plain arrays.
const map=(f,...a)=>{const n=Math.max(...a.map(x=>Array.isArray(x)?x.length:0));if(!n)return f(...a);const o=new Array(n);for(let i=0;i<n;i++)o[i]=f(...a.map(x=>Array.isArray(x)?x[i]:x));return o;},op=f=>(a,b)=>map(f,a,b);
const add=op((a,b)=>a+b),sub=op((a,b)=>a-b),mul=op((a,b)=>a*b),div=op((a,b)=>a/b),dot=(a,b)=>Array.isArray(a)?a.reduce((s,x,i)=>s+x*b[i],0):a*b,len=a=>Math.sqrt(dot(a,a));
const vec=n=>(...a)=>{const f=a.flat();return f.length===1?new Array(n).fill(+f[0]):f.slice(0,n).map(Number);},one=f=>(...a)=>map(f,...a);
const B={vec2:vec(2),vec3:vec(3),vec4:vec(4),float:Number,int:x=>Math.trunc(x),dot,length:len,distance:(a,b)=>len(sub(a,b)),normalize:a=>div(a,len(a)),sin:one(Math.sin),cos:one(Math.cos),exp:one(Math.exp),exp2:one(x=>2**x),log2:one(Math.log2),sqrt:one(Math.sqrt),pow:one(Math.pow),abs:one(Math.abs),
 floor:one(Math.floor),fract:one(x=>x-Math.floor(x)),min:one(Math.min),max:one(Math.max),clamp:one((x,a,b)=>Math.min(b,Math.max(a,x))),mix:one((a,b,t)=>a+(b-a)*t),step:one((e,x)=>x<e?0:1),smoothstep:one((a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);})};
const AX={x:0,y:1,z:2,w:3,r:0,g:1,b:2,a:3},read=(v,s)=>s.length===1?v[AX[s]]:[...s].map(c=>v[AX[c]]),write=(v,s,x)=>{const o=v.slice();[...s].forEach((c,i)=>{o[AX[c]]=Array.isArray(x)?x[i]:x;});return o;};
const TYPE=/^(float|int|bool|vec2|vec3|vec4|void)$/,PREC=[['||'],['&&'],['==','!='],['<','>','<=','>='],['&'],['>>'],['+','-'],['*','/']],FN={'+':'add','-':'sub','*':'mul','/':'div'};
function run(src,uniforms={}){
 const t=src.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/\/\/[^\n]*/g,' ').match(/\d*\.?\d+(?:e-?\d+)?\.?|\d+\.|[A-Za-z_]\w*|[+\-*/]=|==|!=|<=|>=|&&|\|\||>>|\+\+|\S/g);let i=0;
 const eat=x=>{if(t[i]!==x)throw new Error(`glsl-eval: ${x} expected, ${t.slice(i,i+8).join(' ')}`);i++;},is=x=>t[i]===x&&(i++,true);
 const expr=()=>{const c=bin(0);if(!is('?'))return c;const a=expr();eat(':');return `(${c}?${a}:${expr()})`;};
 const bin=l=>{if(l===PREC.length)return unary();let a=bin(l+1);while(PREC[l].includes(t[i])){const o=t[i++],b=bin(l+1);a=FN[o]?`${FN[o]}(${a},${b})`:`(${a}${o}${b})`;}return a;};
 const unary=()=>is('-')?`sub(0,${unary()})`:is('+')?unary():is('!')?`!${unary()}`:post();
 const post=()=>{let a;if(is('(')){a=`(${expr()})`;eat(')');}else a=t[i++];if(/^[\d.]/.test(a))a=String(+a);for(;;){if(is('.'))a=`read(${a},'${t[i++]}')`;else if(is('[')){a=`${a}[${expr()}]`;eat(']');}else if(is('(')){const g=[];while(!is(')')){g.push(expr());is(',');}a=`${a}(${g.join(',')})`;}else return a;}};
 const assign=()=>{const v=t[i++];if(is('++'))return `${v}++`;const s=is('.')?t[i++]:'',o=t[i++],x=expr();const now=s?`read(${v},'${s}')`:v,val=o==='='?x:FN[o[0]]&&o[1]==='='?`${FN[o[0]]}(${now},${x})`:null;if(!val)throw new Error('glsl-eval: '+v+' '+o);return s?`${v}=write(${v},'${s}',${val})`:`${v}=${val}`;};
 const decl=()=>{i++;const d=[];do{const n=t[i++];d.push(is('=')?`${n}=${expr()}`:n);}while(is(','));return 'let '+d.join(',');};
 const stmt=()=>{if(is('{')){const o=[];while(!is('}'))o.push(stmt());return `{${o.join('')}}`;}if(is('if')){eat('(');const c=expr();eat(')');const a=stmt();return `if(${c})${a}${is('else')?' else '+stmt():''}`;}
  if(is('for')){eat('(');const a=decl();eat(';');const c=expr();eat(';');const n=assign();eat(')');return `for(${a};${c};${n})${stmt()}`;}if(is('return')){const x=t[i]===';'?'':expr();eat(';');return `return ${x};`;}
  const x=TYPE.test(t[i])&&t[i+1]!=='('?decl():assign();eat(';');return x+';';};
 const out=[],names=[];while(i<t.length){if(!TYPE.test(t[i]))throw new Error('glsl-eval: '+t.slice(i,i+6).join(' '));if(t[i+2]!=='('){out.push(decl()+';');eat(';');continue;}i++;const n=t[i++],p=[];eat('(');while(!is(')')){i++;p.push(t[i++]);is(',');}names.push(n);out.push(`function ${n}(${p.join(',')})${stmt()}`);}
 const keys=Object.keys(uniforms).filter(k=>!(k in B));return new Function('B','add','sub','mul','div','read','write','U',`const {${Object.keys(B).join(',')}}=B;${keys.length?`let {${keys.join(',')}}=U;`:''}${out.join('\n')}\nreturn {${names.join(',')},set(u){${keys.length?`({${keys.join(',')}}={${keys.join(',')},...u});`:''}}};`)(B,add,sub,mul,div,read,write,uniforms);
}
module.exports={run};
if(require.main===module){const assert=require('node:assert/strict'),{f,g}=run('float k=2.;vec2 g(vec2 p){p.x+=1.;p*=k;return p.yx;}float f(vec3 v,float a){float s=0.;for(int i=0;i<3;i++){vec2 q=vec2(i&1,i>>1);if(q.x>.5)s+=v.y;else s-=q.y*a;}return s>0.?s:-s+smoothstep(0.,1.,.5)+dot(v,vec3(1.,0.,.5));}');assert.deepEqual(g([1,2]),[4,4]);assert.equal(f([1,9,4],2),7);assert.equal(f([1,1,4],2),1+.5+3);console.log('ok   glsl-eval');}
