/**
 * THE COVE'S ROCK (PLANTS-COVE, Dec 30 2026; owner: "a lot of sharp angles and no depth", "rocks and surfaces like that"). The crag, the headland's rock faces and the stones in the water keep their shape (shoreHills/headland.ts); what was
 * one grey fold beside another becomes rock that lies in beds: cut along uneven lines (no texture: the paint may step there), each bed dark at its foot and light at its worn edge, its light turned a little down and up there as if it stood
 * out; below the tide line dark and wet; a little green where soil would stay. Gentle folds are round, long edges of stones and crag bow a hand's width. Rock is what the ground's paint leaves alone (`mix`, shoreHills/skinMaterial.ts), so new
 * stones get the look too. No material, texture or draw of its own.
 */
import type {Shell} from './shoreHills/loft';
type RGB=readonly [number,number,number];type V=number[];
const lin=(h:string):RGB=>[1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}) as unknown as RGB;
export const STONE={/** the tide line, and the beds' feet (metres over the sea) */beds:[.10,1.45,3.75,5.7,8.8],/** closer to a line than this a corner lies on it */snap:.16,/** the beds' tones, from the wet one up */tones:['#454f57','#8f867e','#b9a88c','#948b85','#c0ae90','#a49a8f'].map(lin),
 light:lin('#ddd0b4'),joint:lin('#534e59'),moss:lin('#5c9a50'),/** an edge longer than this (metres) is bowed, by at most */edge:2.7,bow:.4,/** 1 = as round as a pebble */round:.8,/** cosine of the sharpest fold that is still round */fold:.42} as const;
const mix=(a:RGB,b:RGB,t:number):RGB=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t],sm=(a:number,b:number,v:number)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Slow uneven waves over the rock, 0 to 1. */
const drift=(x:number,y:number,z:number)=>.5+.22*Math.sin(x*.83+y*.47+z*.31)+.16*Math.sin(z*1.27-y*.9+x*.4+1.7)+.12*Math.sin(x*2.3-z*1.9+y*1.4+.6);
/** Where bed `k` begins at a place: the tide line runs level, the beds dip a little and wave. */
export const bedAt=(k:number,x:number,z:number)=>k?STONE.beds[k]+.075*(x+20)-.05*(z-218)+(.22+.12*(k%2))*Math.sin(x*(.40+.09*k)+z*.31+k*1.9)+.13*Math.sin(x*1.5-z*1.05+k*2.4):STONE.beds[0]+.08*Math.sin(x*1.3+z*.9)+.05*Math.sin(z*2.7-x*1.1);
/** The paint of a corner of a face in bed `k`: how high it lies in it, which way it looks, how hollow it lies (-1 an edge, 1 a joint). */
export function stonePaint(k:number,x:number,y:number,z:number,ny:number,hollow:number):RGB{const foot=k?bedAt(k-1,x,z):-1.5,top=k<STONE.beds.length?bedAt(k,x,z):foot+2.6,t=Math.max(0,Math.min(1,(y-foot)/(top-foot))),d=drift(x,y,z);
 if(!k)return mix(STONE.tones[0],[.045,.062,.078],.55*(1-t));
 let c=mix(STONE.tones[k],STONE.tones[k%2?2:3],.5*sm(.35,.75,d));c=mix(c,STONE.light,sm(.62,1,t)*.5*sm(.2,.8,d)+sm(.5,.9,ny)*.5+Math.max(0,-hollow)*.3);c=mix(c,STONE.joint,(1-sm(0,.45,t))*.62*(1-sm(.55,.9,ny)));c=mix(c,STONE.joint,sm(.1,.6,hollow)*.6);
 const green=sm(.45,.8,ny)*sm(.42,.62,d)+(1-sm(0,.2,t))*sm(.50,.66,d)*.8+sm(.15,.6,hollow)*sm(.45,.7,d)*.7;return mix(c,STONE.moss,Math.min(1,green*(k>1?1:.35))*.7);}
/** Every other face is passed on as it is. */
export function stone(s:Shell):Shell{const P=s.pos,I=s.index,n=I.length/3,at=new Map<number,number>(),X:V[]=[],out:Shell={pos:[],nor:[],col:[],mix:[],shore:[],index:[]},kept=new Map<number,number>(),other=new Set<number>();let F:V[]=[];
 const M=1<<20,key=(a:number,b:number)=>a<b?a*M+b:b*M+a,place=(v:number)=>{const p=[P[v*3],P[v*3+1],P[v*3+2]],w=p.reduce((r,q)=>r*32768+Math.round(q*40)+16384,0);let i=at.get(w);if(i===undefined){at.set(w,i=X.length);X.push(p);}return i;};
 for(let t=0;t<n;t++){const v=[I[t*3],I[t*3+1],I[t*3+2]],f=v.map(place);if(v.every(q=>s.mix[q*4+3]<.3)){F.push(f);continue;}
  for(let k=0;k<3;k++){other.add(key(f[k],f[(k+1)%3]));const q0=v[k];let q=kept.get(q0);if(q===undefined){kept.set(q0,q=out.shore.length);for(let e=0;e<3;e++){out.pos.push(P[q0*3+e]);out.nor.push(s.nor[q0*3+e]);out.col.push(s.col[q0*3+e]);}for(let e=0;e<4;e++)out.mix.push(s.mix[q0*4+e]);out.shore.push(s.shore[q0]);}out.index.push(q);}}
 const cross=([a,b,c]:V)=>{const [A,B,C]=[X[a],X[b],X[c]],u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];},unit=(v:V)=>{const l=Math.hypot(v[0],v[1],v[2])||1;return [v[0]/l,v[1]/l,v[2]/l];};
 // the round of every corner, and how hollow it lies
 const N:V[]=X.map(()=>[0,0,0]),H=X.map(()=>[0,0]),E=new Map<number,number>();for(const f of F){const c=cross(f),l=Math.hypot(c[0],c[1],c[2])||1;for(let k=0;k<3;k++){for(let q=0;q<3;q++)N[f[k]][q]+=c[q]/Math.sqrt(l);const e=key(f[k],f[(k+1)%3]);E.set(e,(E.get(e)??0)+1);}}
 N.forEach((v,i)=>{N[i]=unit(v);});for(const e of E.keys()){const a=Math.floor(e/M),b=e%M,d=unit([X[b][0]-X[a][0],X[b][1]-X[a][1],X[b][2]-X[a][2]]),w=(i:number)=>d[0]*N[i][0]+d[1]*N[i][1]+d[2]*N[i][2];H[a][0]+=w(a);H[b][0]-=w(b);H[a][1]++;H[b][1]++;}
 const hollow=H.map(([v,k])=>k?Math.max(-1,Math.min(1,v/k*2.2)):0);
 /** Cuts the faces at the places `cut` names on their edges; both faces of an edge get the same one. */
 const split=(cut:(a:number,b:number)=>number)=>{const G:V[]=[];for(const f of F){const m=[cut(f[0],f[1]),cut(f[1],f[2]),cut(f[2],f[0])],many=m.filter(v=>v>=0).length;if(!many){G.push(f);continue;}if(many===3){G.push([f[0],m[0],m[2]],[m[0],f[1],m[1]],[m[2],m[1],f[2]],m);continue;}
   const k=many===1?m.findIndex(v=>v>=0):m.findIndex((v,i)=>v>=0&&m[(i+1)%3]>=0),[a,b,c]=[f[k],f[(k+1)%3],f[(k+2)%3]],x=m[k],y=m[(k+1)%3];if(many===1)G.push([a,x,c],[x,b,c]);else G.push([x,b,y],[a,x,y],[a,y,c]);}F=G;};
 // the middle of a long edge, bowed out to where the round of its two ends would carry it
 const bow=new Map<number,number>();split((a,b)=>{const e=key(a,b);let i=bow.get(e);if(i!==undefined)return i;i=-1;const A=X[a],B=X[b],na=N[a],nb=N[b];
  if(E.get(e)===2&&!other.has(e)&&Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])>STONE.edge&&na[0]*nb[0]+na[1]*nb[1]+na[2]*nb[2]<.93){const q=[0,1,2].map(k=>(A[k]+B[k])/2),p=[0,0,0];for(const [V,m] of [[A,na],[B,nb]]){const d=(q[0]-V[0])*m[0]+(q[1]-V[1])*m[1]+(q[2]-V[2])*m[2];for(let k=0;k<3;k++)p[k]-=d*m[k]*.35;}
   const u=Math.min(1,STONE.bow/(Math.hypot(p[0],p[1],p[2])||1));i=X.length;X.push(q.map((v,k)=>v+p[k]*u));hollow.push((hollow[a]+hollow[b])/2);}bow.set(e,i);return i;});
 // the beds
 STONE.beds.forEach((_,k)=>{const over=X.map(p=>{const v=p[1]-bedAt(k,p[0],p[2]);return Math.abs(v)<STONE.snap?0:v;}),cuts=new Map<number,number>();split((a,b)=>{if(over[a]*over[b]>=0)return -1;const e=key(a,b);let i=cuts.get(e);if(i===undefined){const [p,q]=a<b?[a,b]:[b,a],t=over[p]/(over[p]-over[q]);i=X.length;X.push(X[p].map((v,w)=>v+(X[q][w]-v)*t));hollow.push(hollow[p]+(hollow[q]-hollow[p])*t);cuts.set(e,i);}return i;});});
 // light: round over gentle folds, an edge where it is sharp; at a bed's foot turned down, at its worn edge up
 const C=F.map(cross),U=C.map(unit),by:V[]=X.map(()=>[]);F.forEach((f,t)=>{for(const i of f)by[i].push(t);});const same=new Map<number,number>();
 F.forEach((f,t)=>{const u=U[t],mid=[0,1,2].map(q=>(X[f[0]][q]+X[f[1]][q]+X[f[2]][q])/3);let k=0;while(k<STONE.beds.length&&mid[1]>bedAt(k,mid[0],mid[2]))k++;
  for(const i of f){const w=[0,0,0],p=X[i];for(const o of by[i]){const v=U[o];if(o===t||u[0]*v[0]+u[1]*v[1]+u[2]*v[2]>STONE.fold)for(let q=0;q<3;q++)w[q]+=C[o][q];}const r=unit(w),c=[0,1,2].map(q=>u[q]*(1-STONE.round)+r[q]*STONE.round),paint=stonePaint(k,p[0],p[1],p[2],unit(c)[1],hollow[i]);
   if(k&&c[1]<.75){if(Math.abs(p[1]-bedAt(k-1,p[0],p[2]))<STONE.snap)c[1]-=.32;else if(k<STONE.beds.length&&Math.abs(p[1]-bedAt(k,p[0],p[2]))<STONE.snap)c[1]+=.42;}const m=unit(c),id=m.reduce((r,v)=>r*128+Math.round(v*50)+64,i*8+k);let j=same.get(id);
   if(j===undefined){same.set(id,j=out.shore.length);out.pos.push(p[0],p[1],p[2]);out.nor.push(m[0],m[1],m[2]);out.col.push(paint[0],paint[1],paint[2]);out.mix.push(0,9,.3,-1);out.shore.push(-9);/* as loft.ts rockCorner: the west cliffs' stone is painted on it (the colour here is what shows without that paint) */}out.index.push(j);}});
 return out;}
