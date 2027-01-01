// The same water round the cove's new land: writes the cove's cells of the shore map just before it is applied (islandShore.ts apply). Cells and
// quads outside bay.ts COVE_LIMIT are never touched, so the sea there is the shipped file's, bit for bit.
import {toHalf} from './half';
import {outward} from './outward';
import {COVE_LIMIT,EDGE,EDGE_SOUTH} from './bay';
import {HEAD,DATA} from './shorePatch.data';
type Tile={positions:Float32Array;lifts:Float32Array;shores:Float32Array;viss:Float32Array;opens:Float32Array;beaches:Float32Array;indices:Uint16Array|Uint32Array};
type Field={tex:Uint16Array;coarse:Float32Array;high2:Float32Array;tiles:Tile[]};
let done:WeakSet<object>|null=null;
export function patchShore(f:Field,g:{MIN_X:number;MIN_Z:number;TX:number;TZ:number}){
 if((done??=new WeakSet()).has(f))return;done.add(f);const s=atob(DATA),b=new Uint8Array(s.length);for(let i=0;i<b.length;i++)b[i]=s.charCodeAt(i);
 const n=HEAD.w*HEAD.h,dist=new Int16Array(b.buffer,0,n),high=new Int16Array(b.buffer,n*2,n),vert=new Int16Array(b.buffer,n*4,HEAD.verts*7),quad=new Uint16Array(b.buffer,n*4+HEAD.verts*14,HEAD.quads*4),x0=(HEAD.x-g.MIN_X)/2,z0=(HEAD.z-g.MIN_Z)/2;
 /* near its limit the file goes back to today's numbers within 7 to 12 m, up to 24 m from one cell to the next: lines in the sea. Only what lies further in is taken; from there the way grows outwards */
 const L=COVE_LIMIT,true0=(k:number)=>{const x=g.MIN_X+k%g.TX*2+1,z=g.MIN_Z+Math.floor(k/g.TX)*2+1;return x>L.minX+EDGE&&x<L.maxX-EDGE&&z<L.maxZ-EDGE_SOUTH;},near=new Uint8Array(g.TX*g.TZ);
 for(let y=0;y<HEAD.h;y++)for(let x=0;x<HEAD.w;x++){const k=(z0+y)*g.TX+x0+x,q=y*HEAD.w+x;if(x0+x<0||x0+x>=g.TX)continue;if(dist[q]!==32767){const d=dist[q]/400;if(!true0(k))continue;near[k]=d<f.coarse[k]?1:0;f.coarse[k]=d;f.tex[k*4]=toHalf(d);}if(high[q]!==32767)f.high2[k]=high[q]/1000;}
 outward(f.coarse,f.tex,near,g.TX,g.TZ,k=>!true0(k),v=>v<60?1.45:2.4);
 const W=HEAD.win;for(const t of f.tiles){const P=t.positions,out:number[]=[];let cut=false;for(let i=0;i<t.indices.length;i+=6){let x=0,z=0;for(let q=0;q<6;q++){const v=t.indices[i+q];x+=P[v*3]/6;z+=P[v*3+2]/6;}if(x>W.x0&&x<W.x1&&z>W.z0&&z<W.z1){cut=true;continue;}for(let q=0;q<6;q++)out.push(t.indices[i+q]);}if(cut)t.indices=t.indices instanceof Uint32Array?Uint32Array.from(out):Uint16Array.from(out);}
 f.tiles=f.tiles.filter(t=>t.indices.length);
 const m=HEAD.verts,col=(i:number,k=1000)=>Float32Array.from({length:m},(_,v)=>vert[v*7+i]/k),positions=new Float32Array(m*3);for(let v=0;v<m;v++){positions[v*3]=W.x0+vert[v*7]/2;positions[v*3+1]=vert[v*7+2]/1000;positions[v*3+2]=W.z0+vert[v*7+1]/2;}
 const indices=new Uint16Array(HEAD.quads*6);for(let i=0;i<HEAD.quads;i++){const a=quad[i*4],b2=quad[i*4+1],c=quad[i*4+2],d=quad[i*4+3];indices.set([a,c,b2,b2,c,d],i*6);}
 f.tiles.push({positions,lifts:col(3),shores:col(4),viss:col(5),opens:Float32Array.from({length:m},(_,v)=>vert[v*7+6]>255?1:0),beaches:Float32Array.from({length:m},(_,v)=>(vert[v*7+6]&255)/255),indices});}
