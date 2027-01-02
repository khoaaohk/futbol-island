// THE MOUTH IN THE NORTH SHORE (?shore=1&cave=1; Jan 2 2027): the cliff's wall under water (lib/under/westWall.ts) is opened there, and its edge is given a rim of broken stone. The wall's large faces are cut small near the hole, and then cut exactly along one uneven line
// (`f` = 0: half a metre and more outside the plan's channel, so nothing of it ever stands where one swims); along that line a rim runs round: a worn edge that stands out of the cliff and turns in, two metres deep into the rock, behind the cave's own skin (caveRock.ts). So from
// neither side one looks behind the wall. Once, when the sea is made.
import {ORIGIN} from '../under/stretch';
import type {CaveShape} from './caveRock';
type Wall={p:Float32Array;m:Float32Array;i:Uint16Array};
const roll=(a:number,b:number,c:number)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s);};
/** Uneven in steps of a metre and a half: blocks that have broken out, with soft ways between. */
const torn=(x:number,y:number,z:number)=>.5+.27*Math.sin(x*1.9+2.1*Math.sin(y*1.3+.6))+.23*Math.sin(z*2.3-y*2.9+1.2*Math.sin(x*.9));
/** Local metres, as wallShape() gives it. */
export function cutWall(w:Wall,shape:CaveShape):Wall{const E=shape.plan.nodes.E,ex=E.x-ORIGIN.x,ez=E.z-ORIGIN.z,near:number[]=[],I:number[]=[];
 for(let t=0;t<w.i.length;t+=3){let on=false;for(let q=0;q<3;q++){const v=w.i[t+q]*3;if(Math.hypot(w.p[v]-ex,w.p[v+2]-ez)<13)on=true;}(on?near:I).push(w.i[t],w.i[t+1],w.i[t+2]);}if(!near.length)return w;
 const P=Array.from(w.p),M=Array.from(w.m),F=new Map<number,number>(),mid=new Map<number,number>();let cut=false;
 /** Above 0 = open: metres to the line, as far as 1 m to either side. */
 const f=(x:number,y:number,z:number)=>{const X=x+ORIGIN.x,Z=z+ORIGIN.z;if(Math.hypot(x-ex,z-ez)>9)return -1;const c=shape.column(X,Z,.45),n=.75*torn(X,y,Z);return Math.max(-1,Math.min(1,c.d+n,c.top+.35+n-y,y-c.bot+1.4));},at=(v:number)=>{let r=F.get(v);if(r===undefined){r=f(P[v*3],P[v*3+1],P[v*3+2]);if(Math.abs(r)<.02)r=-.02;F.set(v,r);}return r;},
  /** A corner on the line from a to b. */on=(a:number,b:number,k:number,keep:Map<number,number>)=>{const key=a<b?a*65536+b:b*65536+a;let v=keep.get(key);if(v===undefined){v=P.length/3;for(let q=0;q<3;q++)P.push(P[a*3+q]+(P[b*3+q]-P[a*3+q])*k);for(let q=0;q<2;q++)M.push(M[a*2+q]+(M[b*2+q]-M[a*2+q])*k);keep.set(key,v);}return v;},half=(a:number,b:number)=>on(a,b,.5,mid),edge=new Map<number,number>(),rim:number[]=[],
  cross=(a:number,b:number)=>{const v=on(a,b,at(a)/(at(a)-at(b)),edge);F.set(v,0);return v;};
 const put=(a:number,b:number,c:number,n:number)=>{const x=(P[a*3]+P[b*3]+P[c*3])/3,y=(P[a*3+1]+P[b*3+1]+P[c*3+1])/3,z=(P[a*3+2]+P[b*3+2]+P[c*3+2])/3,e=Math.max(Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),Math.hypot(P[c*3]-P[b*3],P[c*3+1]-P[b*3+1],P[c*3+2]-P[b*3+2]),Math.hypot(P[a*3]-P[c*3],P[a*3+1]-P[c*3+1],P[a*3+2]-P[c*3+2]));
  if(n<6&&e>.9&&Math.hypot(x-ex,z-ez)<7+e&&y<1+e&&shape.ring(x+ORIGIN.x,y,z+ORIGIN.z)<1.3+e*.75){const d=half(a,b),g=half(b,c),h=half(c,a);put(a,d,h,n+1);put(d,b,g,n+1);put(h,g,c,n+1);put(d,g,h,n+1);return;}
  const A=at(a)>0,B=at(b)>0,C=at(c)>0,k=+A+ +B+ +C;if(k===0){I.push(a,b,c);return;}cut=true;if(k===3)return;
  /* turned so that the first corner is the one that stands alone */const [p,q,r]=A===B?[c,a,b]:B===C?[a,b,c]:[b,c,a],s=cross(p,q),t=cross(p,r);if(k===1){I.push(s,q,r,s,r,t);rim.push(t,s);}else{I.push(p,s,t);rim.push(s,t);}};
 for(let t=0;t<near.length;t+=3)put(near[t],near[t+1],near[t+2],0);if(!cut)return w;
 // ---- the line from end to end, and on it a place every three quarters of a metre, unevenly
 const next=new Map<number,number>(),into=new Set<number>();for(let e=0;e<rim.length;e+=2){next.set(rim[e],rim[e+1]);into.add(rim[e+1]);}const {x:ox,z:oz}=shape.sea,far=(a:number,b:number)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
 while(next.size){let v=-1;for(const k of next.keys()){if(v<0)v=k;if(!into.has(k)){v=k;break;}}const line=[v];for(;;){let to=next.get(v);if(to!==undefined)next.delete(v);else{/* where large faces meet small ones it goes on a hand further */let d=.6;for(const k of next.keys()){const q=far(v,k);if(q<d){d=q;to=k;}}if(to===undefined)break;}line.push(to);v=to;}
  const all=[0];for(let n=1;n<line.length;n++)all.push(all[n-1]+far(line[n-1],line[n]));const long=all[all.length-1];if(long<1.2)continue;const ring=far(line[0],v)<.6,n=Math.max(2,Math.round(long/.75)),rows:number[]=[];
  for(let q=0;q<(ring?n:n+1);q++){const t=long*Math.min(1,Math.max(0,(q+(q&&q<n?.5*(roll(q,n,3)-.5):0))/n));let k=1;while(k<line.length-1&&all[k]<t)k++;const a=line[k-1],b=line[k],m=(t-all[k-1])/((all[k]-all[k-1])||1),at3=(o:number)=>P[a*3+o]+(P[b*3+o]-P[a*3+o])*m;rows.push(row(at3(0),at3(1),at3(2),M[a*2],M[a*2+1]+(M[b*2+1]-M[a*2+1])*m,q));}
  for(let q=0;q<(ring?n:n-0);q++){const a=rows[q],b=rows[(q+1)%rows.length];for(let o=0;o<4;o++)if((q+o)%2)I.push(a+o,b+o,b+o+1,a+o,b+o+1,a+o+1);else I.push(a+o,b+o,a+o+1,b+o,b+o+1,a+o+1);}}
 /** Five corners across the rim. g = from the cliff toward the middle of the hole, along the wall; out = to the sea. The last three lie in the shade (+50: westWall.ts). */
 function row(x:number,y:number,z:number,m:number,h:number,q:number){const d=.4;let gx=f(x+d,y,z)-f(x-d,y,z),gy=f(x,y+d,z)-f(x,y-d,z),gz=f(x,y,z+d)-f(x,y,z-d);const k=gx*ox+gz*oz;gx-=k*ox;gz-=k*oz;const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l;const a=roll(q,1,5),b=roll(q,7,2),r=P.length/3;
  for(const [u,o,s] of [[-.8-.5*b,-.15,0],[-.36-.25*b,.20+.5*a,0],[.06+.34*b,.14+.34*a,12],[.10+.2*a,-.8,50],[-1.25,-2.9,50]]){let px=x+gx*u+ox*o,py=y+gy*u+.2*(a-.5),pz=z+gz*u+oz*o;/* never in the way of a swimmer */for(let n=0;n<16;n++){const c=shape.column(px+ORIGIN.x,pz+ORIGIN.z,.25);if(c.d<=0||py>c.top+.15||py<c.bot)break;px-=gx*.14;py-=gy*.14;pz-=gz*.14;}P.push(px,py,pz);M.push(m,h+gy*u+s);}return r;}
 if(P.length/3>65535)throw new Error('cave: the cliff has too many corners');return{p:new Float32Array(P),m:new Float32Array(M),i:new Uint16Array(I)};}
