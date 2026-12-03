/**
 * `?shader_salt=<n>` (Dec 3 2026, DEV / phone-test only, LOADWARM-DEC3.md "how the phones test cold"): never linked, no effect without the
 * parameter. With it, every shader source handed to WebGL (three's materials, raw ShaderMaterials, depth materials, post passes: the
 * lowest common point, WebGL(2)RenderingContext.prototype.shaderSource) gets one never-true statement carrying the number before its last
 * '}' (vertex: `if(gl_Position.w==-N.5)gl_Position.x+=1.0;`, fragment: `if(gl_FragCoord.x< -N.5)<out>.r+=1.0;`), so Safari's / ANGLE's /
 * the OS shader cache cannot hit: every run with a NEW number behaves like a first visit (cold). The same as
 * _recovery-nov20/smooth-warm2/salt.cjs from outside. Below three: three's program cache keys are unchanged; the added code is dead (the
 * picture is identical). Installed once per page; `window.__fiSalt` counts injected / skipped sources.
 */
const SALT_RE=/^[0-9]{1,9}$/;
let installed=false;
/** Pure: the salted source (or the same source when there is nothing safe to add). `type`: GL VERTEX_SHADER 0x8B31 / FRAGMENT_SHADER 0x8B30. */
export function saltSource(src:string,type:number|undefined,n:string):string{
 const i=typeof src==='string'?src.lastIndexOf('}'):-1;if(i<=0||!SALT_RE.test(n))return src;
 let add='';
 if(type===0x8B31)add=`if(gl_Position.w==-${n}.5)gl_Position.x+=1.0;`;
 else if(type===0x8B30){const m=src.match(/\bout\s+(?:highp\s+|mediump\s+|lowp\s+)?vec4\s+(\w+)\s*;/);
  const name=m?m[1]:(!/#version\s+300/.test(src)&&/gl_FragColor/.test(src)?'gl_FragColor':'');if(name)add=`if(gl_FragCoord.x< -${n}.5)${name}.r+=1.0;`;}
 return add?src.slice(0,i)+add+src.slice(i):src;
}
/** The URL's salt, or null (no parameter / not digits). */
export function shaderSaltParam(search?:string):string|null{
 try{const q=search??(typeof window!=='undefined'?window.location.search:'');const v=new URLSearchParams(q).get('shader_salt');return v&&SALT_RE.test(v)?v:null;}catch{return null;}
}
/** At renderer creation: patch shaderSource once when (and only when) the page URL has `shader_salt=<digits>`. Returns true when active. */
export function installShaderSalt():boolean{
 if(installed)return true;const n=shaderSaltParam();if(!n||typeof window==='undefined')return false;
 const W=window as any,H=W.__fiSalt={salt:n,inj:0,skip:0};
 for(const G of [W.WebGL2RenderingContext&&W.WebGL2RenderingContext.prototype,W.WebGLRenderingContext&&W.WebGLRenderingContext.prototype]){
  if(!G)continue;const types=new WeakMap<object,number>(),cs=G.createShader,ss=G.shaderSource;
  G.createShader=function(this:unknown,t:number){const s=cs.apply(this,arguments as any);try{if(s)types.set(s,t);}catch{}return s;};
  G.shaderSource=function(this:unknown,sh:object,src:string){let out=src;try{out=saltSource(src,types.get(sh),n);if(out!==src)H.inj++;else H.skip++;}catch{out=src;}return ss.call(this,sh,out);};
 }
 installed=true;return true;
}
