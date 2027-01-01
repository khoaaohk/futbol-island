// THE WEST CLIFFS' triangles, unpacked (mesh.data.ts, written by scripts/west/bake.cjs). Heights as drawn: DROP under the height one walks at, like the island's sand. No three.js.
import {DATA,PARTS} from './mesh.data';
export const DROP=.105;
/** `mix`, `shore`: what the cove's ground program reads (shoreHills/skinMaterial.ts). On rock mix = 0, metres under the green brink (6 = none), the layers' start, -1. */
/** Two rocks side by side have their beds at different heights: of all starts that mean the same the one nearest to 0, so that between them a bed bends by half of one at most (five of them ran together in rings). */
const nearTurn=(p:number)=>{const o=p/1.1;return (o-Math.round(o))*1.1;};
export type Part={id:string;pos:Float32Array;nor:Float32Array;mix:Float32Array;shore:Float32Array;index:Uint16Array};
let parts:Part[]|null=null;
export const westParts=():Part[]=>parts??=(()=>{const s=atob(DATA),b=new Uint8Array(s.length);for(let i=0;i<b.length;i++)b[i]=s.charCodeAt(i);let at=0;
 return PARTS.map(P=>{const row=(wide:boolean,n:number=P.corners)=>{const o=new Int32Array(n);let l=0;for(let i=0;i<n;i++){const z=b[at+i]|(wide?b[at+n+i]<<8:0);l+=z&1?-(z+1)/2:z/2;o[i]=l;}at+=wide?2*n:n;return o;};
  const n=P.corners,m0=P.places,x=row(true,m0),y=row(true,m0),z=row(true,m0),d=row(false,m0),place=new Uint16Array(n);{let top=0;for(let i=0;i<n;i++){const k=b[at+i]|b[at+n+i]<<8;place[i]=k?top-k:top++;}at+=2*n;}
  const u=row(false),v=row(false),g=row(false),t=row(false),w=row(false),pos=new Float32Array(n*3),nor=new Float32Array(n*3),mix=new Float32Array(n*4),shore=new Float32Array(n),index=new Uint16Array(P.faces*3);
  for(let i=0;i<n;i++){const j=place[i];pos[i*3]=P.x+x[j]/50;pos[i*3+1]=y[j]/50-5-DROP;pos[i*3+2]=P.z+z[j]/50;let a=(u[i]-30)/30,c=(v[i]-30)/30;const h=1-Math.abs(a)-Math.abs(c);if(h<0){const q=a;a=(1-Math.abs(c))*(q<0?-1:1);c=(1-Math.abs(q))*(c<0?-1:1);}const l=Math.hypot(a,h,c)||1;nor[i*3]=a/l;nor[i*3+1]=h/l;nor[i*3+2]=c/l;
   const rock=g[i]===0;mix[i*4]=rock?0:(g[i]-61)/10;mix[i*4+1]=(t[i]-60)/10;mix[i*4+2]=rock?nearTurn(w[i]/4):.62;mix[i*4+3]=rock?-1:w[i]/50;shore[i]=(d[place[i]]-24)/8;}
  const m=P.faces*3;let top=0;for(let i=0;i<m;i++){const k=b[at+i]|b[at+m+i]<<8;/* 0 = a new corner, the next number */index[i]=top-k;if(!k)top++;}at+=2*m;return {id:P.id,pos,nor,mix,shore,index};});})();
