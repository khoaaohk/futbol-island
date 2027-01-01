/** Which strokes of the garden are drawn from here (GARDEN, Dec 30 2026): the largest as seen from the eye first, until the budget of triangles is full. So the plot one stands at has its berries and tags, the far ones their frames, crops and colours, and the cost is the same everywhere. Pure numbers, no three.js. */
export type Units={n:number;/** x y z size, four a stroke */at:Float32Array;/** first index, index count, two a stroke */run:Uint32Array;casts:Uint8Array;/** 0 always, 1 from near, 2 from far (the greenhouse: kit.ts Form) */when:Uint8Array;/** the thing each belongs to */of:Uint16Array};
/** Metres at which a plant's single leaves give way to its stand-in. */
export const NEAR=17;
export type Eye={x:number;y:number;z:number;/** level look direction */dx:number;dz:number;/** cosine of the half angle kept */cone:number};
export const BUDGET={all:11200,shadow:3500} as const;
const B=192,fill=new Uint32Array(B),fillCast=new Uint32Array(B);let bucket=new Uint8Array(0);
/** Copies the chosen strokes from `all` to `out`, casters first. Returns [indices that cast, indices in all]. */
export function pickUnits(u:Units,eye:Eye,all:ArrayLike<number>,out:Uint16Array|Uint32Array,budget:{all:number;shadow:number}=BUDGET):[number,number]{
 if(bucket.length<u.n)bucket=new Uint8Array(u.n);fill.fill(0);fillCast.fill(0);const a=u.at,r=u.run;
 for(let i=0;i<u.n;i++){const x=a[i*4]-eye.x,y=a[i*4+1]-eye.y,z=a[i*4+2]-eye.z,s=a[i*4+3],d=Math.sqrt(x*x+y*y+z*z)+.01,l=Math.hypot(x,z);let b=Math.round(150+20*Math.log2(s/d));if(b<1)b=1;else if(b>B-1)b=B-1;
  if(l>6+s&&(x*eye.dx+z*eye.dz)<eye.cone*l-s)b=0;// behind one's back
  {const w=u.when[i];if(w&&(d<NEAR)!==(w===1))b=0;}bucket[i]=b;fill[b]+=r[i*2+1];if(u.casts[i]&&s>.22)fillCast[b]+=r[i*2+1];}
 const cut=(f:Uint32Array,max:number)=>{let t=0,b=B-1;for(;b>0;b--){t+=f[b];if(t>max)break;}return b+1;},from=cut(fill,budget.all*3),fromCast=Math.max(from,cut(fillCast,budget.shadow*3));let k=0,cast=0;
 for(let pass=0;pass<2;pass++){for(let i=0;i<u.n;i++){const b=bucket[i];if(b<from)continue;const c=u.casts[i]&&a[i*4+3]>.22&&b>=fromCast;if(!!c!==!pass)continue;for(let j=r[i*2],e=j+r[i*2+1];j<e;j++)out[k++]=all[j];}if(!pass)cast=k;}
 return [cast,k];}

/** The greenhouse's things (GREENFIX, Dec 31 2026): one is drawn whole or not at all, in its simple form, its full one, or with what one sees only from a step away. */
export type Things={n:number;/** x y z and half its size, four a thing */at:Float32Array;/** what it counts for more than its size */worth:Float32Array;/** corners of its simple form, its full form, its last details */cost:Uint32Array;/** its strokes: from..to in list */span:Uint32Array;list:Uint32Array;/** drawn last time as: 0 not, 1 simple, 2 full, 3 with details */now:Uint8Array};
export function thingsOf(u:Units,box:(i:number)=>readonly [number,number,number,number,number,number],worth:(thing:number)=>number=()=>1):Things{const ids=[...new Set(Array.from(u.of))],n=ids.length,slot=new Map(ids.map((v,i)=>[v,i])),lists:number[][]=ids.map(()=>[]);for(let i=0;i<u.n;i++)lists[slot.get(u.of[i])!].push(i);
 const t:Things={n,at:new Float32Array(n*4),worth:new Float32Array(n),cost:new Uint32Array(n*3),span:new Uint32Array(n*2),list:new Uint32Array(lists.flat()),now:new Uint8Array(n)};let k=0;
 lists.forEach((l,i)=>{t.span[i*2]=k;k+=l.length;t.span[i*2+1]=k;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const j of l){const b=box(j);for(let q=0;q<3;q++){lo[q]=Math.min(lo[q],b[q]);hi[q]=Math.max(hi[q],b[q+3]);}const w=u.when[j],c=u.run[j*2+1];for(let v=1;v<4;v++)if(inForm(w,v))t.cost[i*3+v-1]+=c;}
  for(let q=0;q<3;q++)t.at[i*4+q]=(lo[q]+hi[q])/2;t.at[i*4+3]=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])/2;t.worth[i]=worth(ids[i]);});return t;}
/** Does a stroke belong to this form (1 simple, 2 full, 3 with details)? */
export const inForm=(when:number,form:number)=>when===0||(when===5?form===3:when===2||when===4?form===1:form>=2);
/** Closer than this many metres to its edge a thing may show its last details. */
export const STEP=2.6;
/** Rather this much over the budget (a look along the whole house) than a bed missing. */
export const SPARE=1.16,/** and this much for what one stands at */NEAREST=1.06;
/** Size over distance: below SMALL a thing may be left out, from FULL on it is worth all its leaves. */
export const SMALL=.24,FULL=.11,CLOSE=.55;
const order:number[]=[],rank=new Float32Array(1024);
/** Copies whole things to `out`, casters first. Every one in sight in its simple form (the smallest left out if even that is too much), then the largest as seen in full until the budget is used up. */
export function pickThings(t:Things,u:Units,eye:Eye,all:ArrayLike<number>,out:Uint16Array|Uint32Array,budget:{all:number;shadow:number}):[number,number]{const a=t.at,max=budget.all*3;let used=0;order.length=0;
 for(let i=0;i<t.n;i++){const x=a[i*4]-eye.x,y=a[i*4+1]-eye.y,z=a[i*4+2]-eye.z,s=a[i*4+3],l=Math.hypot(x,z);if(l>s*.8&&x*eye.dx+z*eye.dz<eye.cone*l-s*.8){t.now[i]=0;continue;}/* a crown the eye is in would only hide the view */if(s>2.2&&s<4.5&&l<1.2&&Math.abs(y)<1.2){t.now[i]=0;continue;}const d=Math.max(.5,Math.hypot(x,y,z)-s*.6);rank[i]=s/d*t.worth[i]*(t.now[i]>1?1.25:t.now[i]?1.12:1);t.now[i]=0;order.push(i);}
 order.sort((p,q)=>rank[q]-rank[p]);const more=(i:number,v:number,room:number)=>{const c=t.cost[i*3+v-1]-(v>1?t.cost[i*3+v-2]:0);if(used+c>room)return false;used+=c;t.now[i]=v;return true;};
 /* everything there is comes before the finer leaves of any one */for(const i of order)if(rank[i]>=SMALL)more(i,1,max*SPARE);for(const i of order)if(!t.now[i]&&!more(i,1,max))break;
 for(const e of [2.4,1.2,CLOSE])for(const i of order)if(t.now[i]===1&&rank[i]>=e*t.worth[i])more(i,2,max*NEAREST);/* what one stands at */for(const i of order)if(t.now[i]===1&&rank[i]>=FULL*t.worth[i])more(i,2,max);for(const i of order)if(t.now[i]===2&&rank[i]>=.9*t.worth[i])more(i,3,max);
 {let n=0;for(const i of order)if(t.now[i])order[n++]=i;order.length=n;}
 /* shadows: the largest strokes of what is drawn */fillCast.fill(0);if(bucket.length<u.n)bucket=new Uint8Array(u.n);for(const i of order)for(let j=t.span[i*2];j<t.span[i*2+1];j++){const q=t.list[j];bucket[q]=0;if(!inForm(u.when[q],t.now[i])||!u.casts[q]||u.at[q*4+3]<.22)continue;const b=Math.max(1,Math.min(B-1,Math.round(150+20*Math.log2(u.at[q*4+3]/(Math.hypot(u.at[q*4]-eye.x,u.at[q*4+2]-eye.z)+1)))));bucket[q]=b;fillCast[b]+=u.run[q*2+1];}
 let c=0,b=B-1;for(;b>0;b--){c+=fillCast[b];if(c>budget.shadow*3)break;}const from=b+1;let k=0,cast=0;
 for(let pass=0;pass<2;pass++){for(const i of order)for(let j=t.span[i*2];j<t.span[i*2+1];j++){const q=t.list[j];if(!inForm(u.when[q],t.now[i])||(bucket[q]>=from&&bucket[q]>0)!==!pass)continue;for(let m=u.run[q*2],e=m+u.run[q*2+1];m<e;m++)out[k++]=all[m];}if(!pass)cast=k;}
 return [cast,k];}
