// THE WEST CLIFFS, the shape (Dec 30 2026; owner: "yes build the cliffs", west/plan.jpg without the two small headlands). Node only: scripts/west/bake.cjs lays it into triangles.
// x east, z south, y up (heights one walks at), metres; the sea stands at -.43.
// foot = outline of the rock at the water (goes on inland under the green side), top = heights placed by hand [x, z, h], smooth in between.
const SEA=-.43;
const hyp=Math.hypot,sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(a,b,c)=>{const s=Math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return s-Math.floor(s);};
const noise=(x,y,z)=>{const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=x-i,v=y-j,w=z-k,f=t=>t*t*(3-2*t),U=f(u),V=f(v),W=f(w);let r=0;for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)r+=hash(i+a,j+b,k+c)*(a?U:1-U)*(b?V:1-V)*(c?W:1-W);return r*2-1;};
const railsAway=require('./load.cjs').island().seaSide;
const LANDS=[
 {id:'north',name:'North Head',seed:1,
  foot:[[-366,-222],[-374,-231],[-387,-233],[-393,-243],[-407,-245],[-414,-256],[-428,-259],[-438,-249],[-452,-246],[-457,-233],[-451,-221],[-456,-211],[-444,-206],[-433,-203],[-427,-195],[-433,-186],[-446,-183],[-458,-187],[-470,-179],[-473,-165],[-464,-154],[-467,-140],[-477,-131],[-479,-117],[-469,-108],[-468,-94],[-472,-80],[-470,-68],[-471,-54],[-463,-45],[-453,-49],[-449,-61],[-453,-72],[-452,-83],[-446,-90],[-450,-99],[-441,-105],[-444,-113],[-435,-118],[-428,-125],[-419,-123.6],[-410.5,-121.4],[-404,-126],[-399,-131],[-386,-170],[-358,-206]],
  top:[[-448,-236,20],[-420,-246,20.5],[-428,-250,18],[-404,-238,12],[-392,-230,7],[-380,-226,3.5],[-370,-219,1],[-446,-215,13.5],[-436,-210,14.5],[-424,-206,15],
   [-442,-179,8],[-462,-178,10],[-467,-168,11],[-465,-134,16],[-471,-124,20],[-467,-115,14],[-448,-112,6],[-452,-97,8.4],[-454,-88,12],[-468,-100,18],[-464,-82,16.6],[-464,-62,17.6],[-460,-51,13.5],[-455,-56,13],
   [-404,-137,0],[-400,-154,0],[-395,-170,0],[-387,-184,0],[-376,-196,0],[-362,-205,0],[-392,-198,4],[-384,-210,4],[-374,-210,1.6]],
  /* the arch: centre x, z; along the ridge (unit), half width, spring height */arch:{x:-461,z:-70,ax:.05,az:1,half:11.5,top:14.2}},
 {id:'south',name:'South Head',seed:7,
  foot:[[-416,58],[-425,55],[-433,60],[-441,57],[-449,65],[-444,75],[-447,85],[-439,92],[-437,103],[-442,112],[-433,121],[-424,123],[-422,132],[-412,138],[-400,137],[-390,128],[-396,100],[-406,70]],
  top:[[-398,120,0],[-401,106,0],[-405,90,0],[-408,75,0],[-411,62,0],[-404,136,.3],[-440,67,14],[-438,61,13],[-441,80,13.4],[-438,107,11.5],[-428,116,7.5],[-420,125,3.6],[-424,59,8],[-417,62,3.6]]},
 {id:'islet',name:'The Nutmeg',seed:4,/* 10 m further out than drawn: a boat fits through the channel */
  foot:[[-470,72],[-480,78],[-489,91],[-486,104],[-492,114],[-482,127],[-469,128],[-460,121],[-461,110],[-457,100],[-463,87]],
  top:[[-476,82,10],[-483,94,13.5],[-481,106,10],[-485,115,10.6],[-472,121,4],[-465,98,5],[-466,112,4],[-468,86,7]]},
];
/** x, z, radius at the foot, height, lean */
const STACKS=[[-467,-32,6,12,1,1],[-480,-43,4.4,4.8,-.6,2],[-468,-262,5.4,9.5,-.6,3],[-504,127,5,6,.3,4],
 /* a horn of bare rock on the North Head */[-442,-240,7,24.4,-.5,6],[-459,-262,2.6,2.6,0,7]];
/** the new water line of the sand, between the rocks (only outwards: no sand of today is taken) */
const SAND=[
 [[-419.5,-128],[-424,-118],[-427,-106],[-425,-94],[-429,-83],[-436,-73],[-437,-64],[-431,-56],[-424,-47],[-421.6,-37],[-424,-26],[-431,-16],[-430,-5],[-424,5],[-421.6,16],[-421.4,28],[-424,39],[-426,50],[-418,60]]];
/** Fallen stones, half buried where rock runs out in sand, and at the feet of the faces: x, z, radius, how much stands over the ground or the water, turn. */
const STONES=[
 // South Head's north foot, where the beach ends
 [-420.5,56.2,1.9,1.5,1],[-423.6,54.9,1.2,.8,2],[-418.4,57.6,1.0,.7,3],[-427.2,55.2,2.3,1.5,4],[-429.6,53.2,1.1,.5,5],[-416.4,59.6,.8,.5,6],[-432.6,56.4,1.5,.8,7],
 // the hidden beach
 [-443.4,-201.4,2.0,1.4,8],[-445.6,-199,1.1,.6,9],[-431.6,-201,1.3,1.0,10],[-444.6,-187.8,1.8,1.2,11],[-447.2,-189.6,1,.5,12],[-431.2,-190.6,1.0,.7,13],
 // the arch's legs
 [-452.4,-87.4,2.1,1.3,14],[-449.6,-90.4,1.2,.6,15],[-450.6,-52.4,1.9,1.1,16],[-448.6,-55,1.0,.5,17],[-473.6,-84.4,2.2,1.4,18],[-474.8,-56,1.7,1,19],
 // where the arm leaves West Beach
 [-436.6,-116.4,1.8,1.2,20],[-439.8,-113.4,1.1,.6,21],[-432.6,-119.4,1.1,.8,22],[-425.6,-121.8,.8,.5,23],
 // North Head, the islet
 [-396.6,-246.4,1.9,1.1,24],[-399,-248.4,1.1,.5,25],[-461.4,86.4,1.9,1.1,26],[-455.4,101.4,1.6,.8,27],[-425.6,133.4,1.5,1.0,28],[-428,131.6,.9,.5,29]];
const HIDDEN=[/* pocket beaches: x, z, radius */[-437,-194.5,8.5]];
/** The ways up: x, z; the ground is made to climb evenly along them, from h0 to h1. */
const PATHS={north:[[-411,-124],[-428,-131],[-444,-134],[-456,-143],[-458,-158],[-450,-171],[-436,-179],[-421,-184],[-410,-197],[-405,-213],[-416,-226],[-430,-231]],arch:[[-456,-143],[-460,-130],[-461,-116],[-459,-102],[-461,-88],[-462,-70],[-462,-56]],south:[[-399,133],[-411,127],[-416,111],[-413,95],[-416,81],[-427,73],[-433,84],[-433,96],[-430,105]]};
/** Heights along a way: [part of its length, height]; at most 14.5 %. The Crossbar is reached before the arch and is level over it. */
const CLIMB={north:[[0,0],[.284,6.6],[1,22]],arch:[[0,6.6],[.06,6.95],[.96,17.5],[1,17.5]],south:[[0,.45],[1,12.6]]};
const round=P=>[P[0],...P.slice(1).flatMap((b,i)=>{const a=P[i];return [[a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]];}),P[P.length-1]];
for(const k in PATHS)PATHS[k]=round(round(PATHS[k]));
const WAYS=[];
const along=(P,g)=>{let l=0;const at=[0];for(let i=1;i<P.length;i++)at.push(l+=hyp(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const n=Math.round(l/3);for(let k=0;k<=n;k++){const s=l*k/n;let i=1;while(i<P.length-1&&at[i]<s)i++;const t=(s-at[i-1])/(at[i]-at[i-1]);g(P[i-1][0]+(P[i][0]-P[i-1][0])*t,P[i-1][1]+(P[i][1]-P[i-1][1])*t,s/l);}return l;};
{const Lof={north:'north',arch:'north',south:'south'};for(const k in PATHS){const L=LANDS.find(q=>q.id===Lof[k]),C=CLIMB[k],add=[];
 along(PATHS[k],(x,z,t)=>{let i=1;while(i<C.length-1&&C[i][0]<t)i++;const [t0,a]=C[i-1],[t1,b]=C[i];add.push([x,z,a+(b-a)*(t-t0)/(t1-t0),1]);});WAYS.push({id:k,land:Lof[k],p:add});
 const few=add.filter((_,i)=>i%2===0);L.top=[...L.top.filter(q=>q[3]||add.every(p=>hyp(p[0]-q[0],p[1]-q[1])>4.5)),...few.filter(p=>L.top.every(q=>!q[3]||hyp(p[0]-q[0],p[1]-q[1])>3))];}}
/** The ways lie level across: [how much of the way, height]. */
const wayAt=(id,x,z)=>{let W=0,S=0,top=0;for(const w of WAYS){if(w.land!==id)continue;let best=1e9,y=0;for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),d=hyp(x-a[0]-t*dx,z-a[1]-t*dz);if(d<best){best=d;y=a[2]+(b[2]-a[2])*t;}}const k=1-sm(1.5,5.5,best),q=k/(1.0001-k);top=Math.max(top,k);W+=q;S+=q*y;}return W>0?[top,S/W]:[0,0];};
/** Metres from the middle of the nearest way, + on its left, and how far along. */
const wayNear=(x,z)=>{let o={d:1e9,s:1,id:''};for(const w of WAYS)for(let i=1;i<w.p.length;i++){const a=w.p[i-1],b=w.p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz))),d=hyp(x-a[0]-t*dx,z-a[1]-t*dz);if(d<o.d)o={d,s:dx*(z-a[1])-dz*(x-a[0])>0?1:-1,id:w.id,m:(i-1+t)*3,end:i===1&&t===0||i===w.p.length-1&&t===1};}return o;};
const wayDist=(x,z)=>wayNear(x,z).d;
const inside=(P,x,z)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
const edge=(P,x,z,closed=true)=>{let b=1e9;for(let i=closed?0:1,n=P.length;i<n;i++){const a=P[(i+n-1)%n],q=P[i],dx=q[0]-a[0],dz=q[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));b=Math.min(b,hyp(x-a[0]-t*dx,z-a[1]-t*dz));}return b;};
const sd=(P,x,z)=>(inside(P,x,z)?1:-1)*edge(P,x,z);
const solve=(A,b)=>{const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i+1;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];if(!f)continue;for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i];}}for(let i=n-1;i>=0;i--){for(let c=i+1;c<n;c++)b[i]-=A[i][c]*b[c];b[i]/=A[i][i];}return b;};
const phi=r=>-Math.sqrt(r*r+16);
for(const L of LANDS){const p=L.top,n=p.length,A=p.map((a,i)=>[...p.map((b,j)=>phi(hyp(a[0]-b[0],a[1]-b[1]))-(i===j?(a[3]?.05:.8):0)),1]);A.push([...p.map(()=>1),0]);const w=solve(A,[...p.map(a=>a[2]),0]);
 L.h=(x,z)=>{let s=w[n];for(let i=0;i<n;i++)s+=w[i]*phi(hyp(x-p[i][0],z-p[i][1]));const e=x>-425?sm(6.2,11,railsAway(x,z)):1;if(e<1&&s>0)s*=e;/* raised ground keeps 6 m from the rails */const q=wayAt(L.id,x,z);return s+(q[1]-s)*q[0];};
 L.box=[Math.min(...L.foot.map(q=>q[0]))-6,Math.max(...L.foot.map(q=>q[0]))+6,Math.min(...L.foot.map(q=>q[1]))-6,Math.max(...L.foot.map(q=>q[1]))+6];}
/** The stone is broken into blocks, some 15 by 12 m, along two slanting sets of cracks. Each block has slipped up or down (`o`), its beds lean its own way (`a`, `b`), its face stands further out or further back (`f`) and is turned a little (`u`, `v`).
 *  The layers' colours ask the same questions for each pixel (lib/town/shoreWest/look.ts LAYERS): the same numbers must stand in both. */
const BLOCK=[15,12],fr=v=>v-Math.floor(v),dice=(i,j,s)=>{const k=fr(Math.sin(i*12.9898+j*78.233+s*3.1)*437.585);return [k,fr(k*57.31),fr(k*131.17),fr(k*311.7)];};
const blockAt=(x,y,z,s)=>[(x*.80+z*.60+2.2*Math.sin(z*.11+s)+.16*y)/BLOCK[0],(z*.80-x*.60+2.2*Math.sin(x*.13+s*2)-.11*y)/BLOCK[1]];
/** The number of the bed at a height and how far up in it: beds from 2 to some 9 m thick. */
const bedOf=(x,y,z,s,g=blockAt(x,y,z,s))=>{const i=Math.floor(g[0]),j=Math.floor(g[1]),k=dice(i,j,s),h=y+.105+(k[0]-.5)*4.4+(k[1]-.5)*.34*(g[0]-i-.5)*BLOCK[0]+(k[2]-.5)*.34*(g[1]-j-.5)*BLOCK[1]+.05*x-.04*z+s*3,q=h/3.6+.17*Math.sin(h*.93+1)+.045*Math.sin(h*2.1+2),n=Math.floor(q);return {n,f:q-n,k};};
const beds=(x,y,z,s)=>{const {n,f}=bedOf(x,y,z,s),o=fr(Math.sin(n*12.99)*437.58),m=fr(Math.sin((n+1)*12.99)*437.58);return (o+(m-o)*sm(.72,1,f))*3-1.1;};
/** The faces of the blocks: flat, folded sharply where two of them meet, a notch in the crack between. */
const faces=(x,y,z,s)=>{const g=blockAt(x,y,z,s),i=Math.floor(g[0]-.5),j=Math.floor(g[1]-.5),a=g[0]-.5-i,b=g[1]-.5-j,U=sm(.43,.57,a),V=sm(.41,.59,b);let r=0;for(let p=0;p<2;p++)for(let q=0;q<2;q++){const w=(p?U:1-U)*(q?V:1-V);if(!w)continue;const k=dice(i+p,j+q,s+5);r+=w*(k[0]*3.4-1.2+(k[1]-.5)*.46*(g[0]-i-p-.5)*BLOCK[0]+(k[2]-.5)*.46*(g[1]-j-q-.5)*BLOCK[1]);}
 const c=Math.min(Math.abs(a-.5)*BLOCK[0],Math.abs(b-.5)*BLOCK[1]);return r+1.1*Math.exp(-c*c/1.1);};
/** How far the rock steps back at height y. Under the water line it goes straight down and a little back, never out: a foot that leant out showed through the clear water as a grey slab with a hard edge (owner, Dec 30 2026). */
const inset=(x,h,z,s)=>{const y=Math.max(h,-.3);return .13*Math.max(0,y)+beds(x,y,z,s)+faces(x,y,z,s)+noise(x/10+s,y/30,z/10)*1.1-1.5*sm(1,-1.5,y)+.3*(y-h);};
const base=require('./load.cjs').island().shore;
const sandPolys=SAND.map(s=>s);// each closes over today's land
const inPoly=(x,z)=>inside(base,x,z);
/** Metres inside the sand's water line (negative = out at sea). */
const shoreD=(x,z)=>{let d=sd(base,x,z);for(const s of sandPolys){const v=sd(s,x,z);if(v>-12)d=d>0||v>0?Math.max(d,v,d>-1.5&&v>-1.5?1:-9e9):Math.max(d,v);}return d;};
const sandY=(x,z,d)=>{let y=Math.max(-7,(d<0?-.125+d*.268:d<.5?-.125+d*.04:-.105+.05*sm(.5,4.6,d))+.105);for(const h of HIDDEN){if(!h[2])continue;const r=hyp(x-h[0],z-h[1]);if(r<h[2]+16)y=Math.max(y,Math.min(1.1,(h[2]-r)*.2));}return y;};
const topAt=(x,z)=>{let b=-9,w=null;for(const L of LANDS){if(x<L.box[0]||x>L.box[1]||z<L.box[2]||z>L.box[3])continue;const d=sd(L.foot,x,z);if(d<=0)continue;const h=L.h(x,z);if(h>b){b=h;w=L;}}return {h:b,L:w};};
/** > 0 in the ground. */
function solid(x,y,z,c){// c: cached per column {land:[[L,d,h]],d}
 let v=c.sand-y;
 for(const [L,d,h] of c.land){const t=Math.min(d-Math.min(inset(x,y,z,L.seed),c.way<4?d-1.4+c.way*.5+Math.max(0,h-y-1.2)*.9:99),h-y);let r=t;const A=L.arch;
  if(A){const u=(x-A.x)*A.ax+(z-A.z)*A.az,q=Math.max(0,y+1),lean=noise(x/7,y/6,9)*1.1,k=Math.pow(Math.pow(Math.abs(u+lean-.05*y)/A.half,2.3)+Math.pow(q/(A.top+1),2.3),1/2.3);if(Math.abs((x-A.x)*A.az)<22)r=Math.min(r,(k-1)*A.half*.8);}
  if(r>v)v=r;}
 for(const s of c.st){const [sx,sz,R,H,ln,sd2]=s,k=Math.max(0,(y+1)/(H+1)),r=R*(1-.42*k-.12*(k>.8?1:0))*(1+.3*noise(x/4+sd2,y/9,z/4)),t=Math.min(r-hyp(x-sx-ln*k*2,(z-sz)*1.25)-(beds(x,y,z,sd2)+.5*faces(x,y,z,sd2))*.5,H-y+(x-sx)*.45);if(t>v)v=t;}
 return v;}
const column=(x,z)=>{const land=[];for(const L of LANDS){if(x<L.box[0]||x>L.box[1]||z<L.box[2]||z>L.box[3])continue;const d=sd(L.foot,x,z);if(d>-4)land.push([L,d,L.h(x,z)]);}const d=shoreD(x,z);return {land,d,way:wayDist(x,z),sand:sandY(x,z,d),st:STACKS.filter(s=>hyp(x-s[0],z-s[1])<s[2]+5)};};
module.exports={STONES,bedOf,blockAt,WAYS,wayAt,wayNear,wayDist,sandY,SEA,LANDS,STACKS,SAND,HIDDEN,PATHS,solid,column,topAt,shoreD,sd,inside,edge,hyp,sm,noise,hash,base,inPoly};
/** Surface nets over a box: [x0,x1,z0,z1], cell cx (plan) and cy (height). -> {pos, tri} */
module.exports.mesh=(B,cx,cy,y0=-3.4,y1=26)=>{const nx=Math.ceil((B[1]-B[0])/cx)+1,nz=Math.ceil((B[3]-B[2])/cx)+1,ny=Math.ceil((y1-y0)/cy)+1,V=new Float32Array(nx*ny*nz),id=(i,j,k)=>(k*nx+i)*ny+j;
 for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const x=B[0]+i*cx,z=B[2]+k*cx,c=column(x,z);if(!c.land.length&&!c.st.length){for(let j=0;j<ny;j++)V[id(i,j,k)]=c.sand-(y0+j*cy);continue;}for(let j=0;j<ny;j++)V[id(i,j,k)]=solid(x,y0+j*cy,z,c);}
 const at=new Int32Array(nx*ny*nz).fill(-1),pos=[],tri=[];
 for(let k=0;k<nz-1;k++)for(let i=0;i<nx-1;i++)for(let j=0;j<ny-1;j++){let s=0;const g=[];for(let q=0;q<8;q++){const v=V[id(i+(q&1),j+((q>>1)&1),k+(q>>2))];g.push(v);if(v>0)s++;}if(!s||s===8)continue;let X=0,Y=0,Z=0,n=0;
  for(const [a,b] of [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]]){if((g[a]>0)===(g[b]>0))continue;const t=g[a]/(g[a]-g[b]);X+=(a&1)+((b&1)-(a&1))*t;Y+=((a>>1)&1)+(((b>>1)&1)-((a>>1)&1))*t;Z+=(a>>2)+((b>>2)-(a>>2))*t;n++;}
  at[id(i,j,k)]=pos.length/3;pos.push(B[0]+(i+X/n)*cx,y0+(j+Y/n)*cy,B[2]+(k+Z/n)*cx);}
 const quad=(a,b,c,d,f)=>{if(a<0||b<0||c<0||d<0)return;f?tri.push(a,b,c,a,c,d):tri.push(a,c,b,a,d,c);};
 for(let k=1;k<nz-1;k++)for(let i=1;i<nx-1;i++)for(let j=1;j<ny-1;j++){const v=V[id(i,j,k)]>0;
  if(v!==(V[id(i+1,j,k)]>0))quad(at[id(i,j-1,k-1)],at[id(i,j,k-1)],at[id(i,j,k)],at[id(i,j-1,k)],v);
  if(v!==(V[id(i,j+1,k)]>0))quad(at[id(i-1,j,k-1)],at[id(i-1,j,k)],at[id(i,j,k)],at[id(i,j,k-1)],v);
  if(v!==(V[id(i,j,k+1)]>0))quad(at[id(i-1,j-1,k)],at[id(i,j-1,k)],at[id(i,j,k)],at[id(i-1,j,k)],v);}
 return {pos,tri};};
