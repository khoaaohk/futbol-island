/** The near form thins out with the distance, its smallest things first and each at its own distance: its parts (runs of triangles that share corners) lie in one row, the large ones first, and only the front of the row is drawn. So nothing is left for the
 *  change to the far form to take away at once. */
import type {Kit} from './kit';
/** A part is gone where its size (the root of its two longest sides, m) is under this share of the distance: a phone, a computer. Two hundredths of a degree: under a point or two of the picture. */
export const THIN={phone:.0058,desk:.0036} as const;
export function bySize(K:Pick<Kit,'pos'|'main'|'fine'>){const runs:{from:number;to:number;l:number[];k:number}[]=[];for(const [l,q] of [[K.main,1],[K.fine,.6]] as const){let hi=-1,i0=0;const close=(to:number)=>{if(to<=i0)return;const lo=[1e9,1e9,1e9],up=[-1e9,-1e9,-1e9];for(let i=i0;i<to;i++)for(let a=0;a<3;a++){const v=K.pos[l[i]*3+a];if(v<lo[a])lo[a]=v;if(v>up[a])up[a]=v;}const s=up.map((v,a)=>v-lo[a]).sort((a,b)=>b-a);runs.push({from:i0,to,l,k:Math.sqrt(s[0]*Math.max(s[1],.01))*q});};
  for(let i=0;i<l.length;i+=3){const x=Math.min(l[i],l[i+1],l[i+2]);if(x>hi){close(i);i0=i;}hi=Math.max(hi,l[i],l[i+1],l[i+2]);}close(l.length);}
 runs.sort((a,b)=>b.k-a.k);const index:number[]=[],ends:number[]=[],keys:number[]=[];for(const r of runs){for(let i=r.from;i<r.to;i++)index.push(r.l[i]);ends.push(index.length);keys.push(r.k);}
 return {index,/** how many corners of the row to draw d metres away */upTo(d:number,thin:number){const k=d<14?0:d*thin;let a=0,b=keys.length;while(a<b){const m=(a+b)>>1;if(keys[m]>=k)a=m+1;else b=m;}return a?ends[a-1]:0;}};}
