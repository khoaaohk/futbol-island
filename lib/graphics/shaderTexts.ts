import {lagOn} from '../lagSwitches';
/**
 * lag_shtext (Dec 27 2026, lane PLAY; ON, `&lag_shtext=0` = as before): a finished program lets go of its texts.
 * three deletes the two shaders of a program at its first use, but leaves them attached, and WebGL keeps a deleted shader for as long as a program holds it: the page keeps both texts (about 20 KB and
 * 40 to 90 KB), the graphics process the same texts again and their translations. The island has about 120 programs, every room adds its own, and nothing ever reads the texts again: a linked program does
 * not need its shaders. So, right before three deletes one: its text is emptied and it is taken off its program. Two calls nobody waits for, twice a program, once.
 * three leaves the detach out because iOS 9 and 10 crashed on it (three.js #18402); WebGL 2, which three r169 needs, starts at iOS 15.
 * The rooms draw with the island's renderer, so theirs go too. After a lost context three makes every program anew.
 */
type GL=Pick<WebGL2RenderingContext,'attachShader'|'detachShader'|'deleteShader'|'shaderSource'>;
const DONE=new WeakSet<object>();
export const shaderTextStats={freed:0};
export function freeShaderTexts(renderer:object){
 const gl=(renderer as {getContext?:()=>GL|null}).getContext?.();if(!gl||DONE.has(gl)||typeof gl.detachShader!=='function'||!lagOn('shtext'))return;DONE.add(gl);
 const of=new WeakMap<WebGLShader,WebGLProgram>(),attach=gl.attachShader,del=gl.deleteShader;
 gl.attachShader=function(this:GL,p,s){of.set(s,p);attach.call(this,p,s);};
 gl.deleteShader=function(this:GL,s){const p=s&&of.get(s);if(s&&p){of.delete(s);this.shaderSource(s,'');this.detachShader(p,s);shaderTextStats.freed++;}del.call(this,s);};
}
