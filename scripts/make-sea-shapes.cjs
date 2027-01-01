// The simple shapes of the sea's large map (owner, Dec 29 2026: "add simplified canyons and things that can show better where to go under water. keep it simple"),
// cut out of the real sea floor and written down as a few soft lines, so that a phone computes nothing: public/under/sea.bin -> lib/under/seaShapes.ts.
//   node scripts/make-sea-shapes.cjs cove     the same for ?cove=1: public/under/cove/sea.bin -> lib/town/shoreHills/seaShallow.data.ts (only `shallow` differs, and it comes with the switch alone)
//   node scripts/make-sea-shapes.cjs          writes the file      (run it after `node scripts/bake-under.cjs list`; tests/sea-shapes.cjs compares)
// Few and large: what is smaller than `least` belongs to what lies round it. A canyon is where the floor lies deeper than anything wide near it: nothing in the open sea, the whole wall between
// two reefs. Its bottom is cut out once more. Island metres, x east, z south; the lines run on past the sheet's edge.
const fs=require('node:fs'),path=require('node:path'),base=path.resolve(__dirname,'..');
/** The sheet (lib/under/seaChart.ts SHEET) and the corner of the file (CHART_AT), its cells; tests/sea-shapes.cjs holds these to the code. */
const SHEET={x:-898,z:-568,w:2176,h:1286},AT={x:-971,z:-698},CELL=8;
/** The water in three steps, metres of depth over a wide stretch: lighter than the sea's own tone up to here, darker from there on. */
const SHALLOW=10.5,DEEP=30,LEAST={shallow:14000,deep:42000};
/** The canyons one swims along: where to look (x, x, z, z); how much deeper (m) than its surroundings it is at its edge, and where its bottom begins; `not` = a side arm
 *  left out. One ribbon each, the largest one there. */
const CANYONS=[
 {id:'ball-crate',box:[250,452,110,444],not:[352,460,90,216],edge:4.4,bottom:7.4},   // from Ball Crate Reef down to The Old Ground
 {id:'nursery',box:[6,186,330,576],edge:4.6,bottom:7.4},        // between the coral gardens of the south, on to The Night Garden
 {id:'long-canyon',box:[494,774,270,392],edge:5.4,bottom:9.6},
 {id:'trench',box:[680,1000,310,474],edge:10,bottom:19},
 {id:'quiet-canyon',box:[836,972,-34,312],edge:3.2,bottom:5.6},
 {id:'blue-hole',box:[900,1024,-326,-198],edge:8,bottom:13}];
/** Deep water too small for the wide look, but a place has its name from it: The Drop-off. */
const BASINS=[{id:'drop-off',box:[-720,-430,-150,150],deep:28,least:9000}];

function shapes(bin){
 const cols=bin.readUInt16LE(0),rows=bin.readUInt16LE(2),PAD=6,i0=Math.round((SHEET.x-AT.x)/CELL),j0=Math.round((SHEET.z-AT.z)/CELL),W=Math.round(SHEET.w/CELL),H=Math.ceil(SHEET.h/CELL),w=W+2*PAD,h=H+2*PAD,N=w*h;
 const lim=(a,n)=>a<0?0:a>=n?n-1:a,D=new Float32Array(N),land=new Uint8Array(N);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const v=bin[4+(j0+lim(j-PAD,H))*cols+i0+lim(i-PAD,W)];if(v===255)land[j*w+i]=1;else D[j*w+i]=v/4;}
 if(j0+H>rows||i0+W>cols)throw new Error('the file is smaller than the sheet');
 const xOf=k=>AT.x+(i0-PAD+k%w+.5)*CELL,zOf=k=>AT.z+(j0-PAD+Math.floor(k/w)+.5)*CELL;
 /** Soft over 2R+1 cells, three times; `wet`: over the water alone, land takes no part. */
 const soft=(f,R)=>{const pass=(s,dx)=>{const r=new Float32Array(N),n=dx?w:h,m=dx?h:w;for(let b=0;b<m;b++){const g=a=>dx?s[b*w+lim(a,n)]:s[lim(a,n)*w+b];let t=0;for(let a=-R;a<=R;a++)t+=g(a);for(let a=0;a<n;a++){r[dx?b*w+a:a*w+b]=t/(2*R+1);t+=g(a+R+1)-g(a-R);}}return r;};for(let k=0;k<3;k++)f=pass(pass(f,1),0);return f;};
 const wet=R=>{const a=soft(D,R),g=soft(Float32Array.from(land,l=>1-l),R);return a.map((v,k)=>g[k]>.02?v/g[k]:0);};
 /** The shallowest (deepest) within R cells: one after the other they fill every hole a disc of that size does not fit into. */
 const reach=(f,R,min)=>{const l=[];for(let b=-R;b<=R;b++)for(let a=-R;a<=R;a++)if(a*a+b*b<=R*R+1)l.push([a,b]);return f.map((_,k)=>{const i=k%w,j=(k-i)/w;let m=min?1e9:-1e9;for(const [a,b] of l){const v=f[lim(j+b,h)*w+lim(i+a,w)];if(min?v<m:v>m)m=v;}return m;});};
 /** f < 0 is inside. Parts, and holes in them, smaller than `least` square metres change sides; 0: only the largest part stays. */
 const clean=(f,least)=>{const seen=new Uint8Array(N),r=Float32Array.from(f),parts=[],sheet=k=>{const i=k%w,j=(k-i)/w;return i>=PAD&&j>=PAD&&i<PAD+W&&j<PAD+H;};
  for(let s=0;s<N;s++){if(seen[s])continue;const side=f[s]<0,part=[s];seen[s]=1;let n=0;for(let q=0;q<part.length;q++){const k=part[q],i=k%w,j=(k-i)/w;if(sheet(k))n++;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=i+a,z=j+b,m=z*w+x;if(x>=0&&z>=0&&x<w&&z<h&&!seen[m]&&(f[m]<0)===side){seen[m]=1;part.push(m);}}}parts.push({side,part,n});}
  const most=Math.max(...parts.filter(p=>p.side).map(p=>p.n));for(const p of parts)if(least?p.n*CELL*CELL<least:p.side&&p.n<most)for(const k of p.part)r[k]=-f[k];return r;};
 const inBox=(k,[a,b,c,d],e=0)=>{const x=xOf(k),z=zOf(k),m=Math.min(x-a,b-x,z-c,d-z);return e?Math.max(0,Math.min(1,m/e)):m>0?1:0;};
 const near=soft(D,1),mid=wet(2),wide=wet(5),over=soft(reach(reach(near,6,true),6,false),1),cut=near.map((v,k)=>Math.max(0,v-over[k]));
 const shallow=clean(wet(3).map((v,k)=>land[k]?-1:v-SHALLOW),LEAST.shallow),deep=clean(wide.map(v=>DEEP-v),LEAST.deep);
 const line=(l,far)=>l.map(q=>curve(thin(q.p,far))).join(''),at=(i,j)=>[AT.x+(i0-PAD+i-.5)*CELL,AT.z+(j0-PAD+j-.5)*CELL],round=f=>loops(f,w,h,at);
 /* each canyon by its own measures, then all of them as one: where two meet they are one shape */
 const all=l=>soft(l.reduce((a,f)=>a.map((v,k)=>Math.min(v,f[k]))),1),ribbon=(c,by)=>clean(cut.map((v,k)=>(by-v*inBox(k,c.box,26)*(c.not?1-inBox(k,c.not,20):1))/by),0);
 const basins=BASINS.flatMap(b=>round(mid.map((v,k)=>inBox(k,b.box)?b.deep-v:1)).filter(q=>q.area>b.least));
 return{shallow:line(round(shallow),7),deep:line([...round(deep),...basins],7),canyon:line(round(all(CANYONS.map(c=>ribbon(c,c.edge)))),3),bottom:line(round(all(CANYONS.map(c=>ribbon(c,c.bottom)))),3)};}

/** The closed lines round everything where f < 0: points between the middles of the cells. `area` > 0: round something, < 0: round a hole in it. */
function loops(f,w,h,at=(i,j)=>[i,j]){const W=w+2,g=(i,j)=>i<1||j<1||i>w||j>h?1:f[(j-1)*w+i-1],next=new Map(),pt=new Map(),T=(i,j)=>2*(j*W+i),L=(i,j)=>2*(j*W+i)+1;
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const a=g(i,j),b=g(i+1,j),c=g(i+1,j+1),d=g(i,j+1),s=(a<0?1:0)|(b<0?2:0)|(c<0?4:0)|(d<0?8:0);if(!s||s===15)continue;const t=T(i,j),l=L(i,j),r=L(i+1,j),u=T(i,j+1),k=(p,q)=>p/(p-q),go=(p,q)=>next.set(p,q);
  if((a<0)!==(b<0))pt.set(t,[i+k(a,b),j]);if((a<0)!==(d<0))pt.set(l,[i,j+k(a,d)]);if((b<0)!==(c<0))pt.set(r,[i+1,j+k(b,c)]);if((d<0)!==(c<0))pt.set(u,[i+k(d,c),j+1]);
  if(s===1)go(l,t);else if(s===14)go(t,l);else if(s===2)go(t,r);else if(s===13)go(r,t);else if(s===4)go(r,u);else if(s===11)go(u,r);else if(s===8)go(u,l);else if(s===7)go(l,u);else if(s===3)go(l,r);else if(s===12)go(r,l);else if(s===6)go(t,u);else if(s===9)go(u,t);else if(s===5){go(l,t);go(r,u);}else{go(t,r);go(u,l);}}
 const out=[];for(const first of [...next.keys()]){if(!next.has(first))continue;const p=[];let e=first;while(e!==undefined&&next.has(e)){p.push(at(...pt.get(e)));const n=next.get(e);next.delete(e);e=n;}let a=0;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];a+=p[i][0]*q[1]-q[0]*p[i][1];}out.push({p,area:-a/2});}return out;}
/** The same closed line with as few points as stay within `far` metres of it (Douglas and Peucker). */
function thin(p,far){let b=0,m=-1;p.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0][0],q[1]-p[0][1]);if(d>m){m=d;b=i;}});
 const run=l=>{if(l.length<3)return l;const [x0,z0]=l[0],[x1,z1]=l[l.length-1],L=Math.hypot(x1-x0,z1-z0)||1e-6;let k=0,m=0;for(let i=1;i<l.length-1;i++){const d=Math.abs((l[i][0]-x0)*(z1-z0)-(l[i][1]-z0)*(x1-x0))/L;if(d>m){m=d;k=i;}}return m>far?[...run(l.slice(0,k+1)).slice(0,-1),...run(l.slice(k))]:[l[0],l[l.length-1]];};
 return[...run(p.slice(0,b+1)).slice(0,-1),...run([...p.slice(b),p[0]]).slice(0,-1)];}
/** Round corners: a curve from the middle of one piece of the line to the middle of the next. Whole metres. */
function curve(p){const n=p.length,r=Math.round,mid=i=>`${r((p[i%n][0]+p[(i+1)%n][0])/2)} ${r((p[i%n][1]+p[(i+1)%n][1])/2)}`;let d='M'+mid(n-1);for(let i=0;i<n;i++)d+=`Q${r(p[i][0])} ${r(p[i][1])} ${mid(i)}`;return (d+'z').replace(/ -/g,'-');}

const bin=(of='')=>fs.readFileSync(path.join(base,'public/under',of,'sea.bin')),FILE=path.join(base,'lib/under/seaShapes.ts');
const text=s=>`/** Made by scripts/make-sea-shapes.cjs out of the real sea floor (public/under/sea.bin): do not edit. The shapes of the sea's large map, one line of SVG each, island metres (seaChartLines.ts draws them). */
export const SEA_SHAPES={
${Object.entries(s).map(([k,d])=>` ${k}:'${d}'`).join(',\n')}} as const;\n`;
module.exports={shapes,loops,thin,curve,bin,text,FILE,SHEET,AT,CELL,CANYONS,BASINS,SHALLOW,DEEP,LEAST};
const COVE_FILE=path.join(base,'lib/town/shoreHills/seaShallow.data.ts'),coveText=()=>{const a=shapes(bin()),b=shapes(bin('cove')),k=Object.keys(a).filter(k=>a[k]!==b[k]);if(k.some(k=>k!=='shallow'))throw new Error('more than the shallows differs: '+k);return `/** Made by scripts/make-sea-shapes.cjs cove: do not edit. The shallows of the sea's large map with the south cove's new shore (?cove=1; lib/under/seaChartLines.ts). */\nexport const SEA_SHALLOW='${b.shallow}';\n`;};
module.exports.coveText=coveText;module.exports.COVE_FILE=COVE_FILE;
if(require.main===module&&process.argv[2]==='cove')fs.writeFileSync(COVE_FILE,coveText());
else if(require.main===module){const s=shapes(bin());fs.writeFileSync(FILE,text(s));console.log(Object.entries(s).map(([k,d])=>`${k} ${d.split('M').length-1} parts ${d.length}`).join(', '),'gzip',require('node:zlib').gzipSync(text(s)).length);}
