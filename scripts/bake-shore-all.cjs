// The raised town's ground (?shore=1): node scripts/bake-shore-all.cjs [--dry] -> lib/town/shoreAll/plateau.data.ts
// Plans on a 1 m grid what is kept (rails + 4.5 m, stations, sea wall, pond, everything on the sea's side), what is level town (streets, houses,
// pitches, squares), the half-height terraces and the ramps, spreads the ground between them, adds the three green hills and writes a 2 m grid in
// centimetres. Two low walls lie on grid lines: the grid holds their upper side, `low` the lower one. Heights are ADDED to the island's own.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),base=path.join(__dirname,'..'),ts=require(base+'/node_modules/typescript');
const cache=new Map();globalThis.__fiStadium2Land=null;const load=rel=>{const res=(from,s)=>{const b=s.startsWith('@/')?path.join(base,s.slice(2)):path.resolve(path.dirname(from),s);for(const e of ['.ts','.tsx','/index.ts',''])if(fs.existsSync(b+e)&&fs.statSync(b+e).isFile())return b+e;throw new Error('no '+s);},go=f=>{if(cache.has(f))return cache.get(f).exports;const m={exports:{}};cache.set(f,m);if(f.endsWith('.json'))return m.exports=JSON.parse(fs.readFileSync(f,'utf8'));const js=ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.React}}).outputText;new Function('exports','module','require',js)(m.exports,m,s=>s.startsWith('.')||s.startsWith('@/')?go(res(f,s)):require(require.resolve(s,{paths:[base]})));return m.exports;};return go(path.join(base,rel));};
globalThis.__fiStadium2Land=load('lib/town/stadium2Land.ts');
const SH=load('lib/town/shoreline.ts'),TT=load('lib/town/trainTrack.ts'),E=load('lib/town/elevation.ts'),WE=load('lib/town/westElevation.ts'),TL=load('lib/town/trainLayout.ts'),WP=load('lib/town/westParkLayout.ts');
const w=JSON.parse(fs.readFileSync(path.join(__dirname,'shore-all/places.json'),'utf8'));for(const l of [w.buildings,w.roads,w.areas,w.venues])for(const o of l){o.x??=0;o.z??=0;}
const H=3.5,X0=-430,Z0=-260,W=690,D=520,N=W*D,smooth=E.smooth,easeA=(t,a)=>{t=Math.max(0,Math.min(1,t));return t<a?t*t/(2*a*(1-a)):t<1-a?(t-a/2)/(1-a):1-(1-t)*(1-t)/(2*a*(1-a));},ramp=t=>easeA(t,.08);
const cx=i=>X0+i%W+.5,cz=i=>Z0+Math.floor(i/W)+.5,idx=(x,z)=>{const i=Math.floor(x-X0),j=Math.floor(z-Z0);return i<0||j<0||i>=W||j>=D?-1:j*W+i;},inR=(x,z,a,b,c,d)=>x>=a&&x<=b&&z>=c&&z<=d;
const inside=(x,z)=>E.insidePolygon(SH.ISLAND_SHORE,x,z),toSea=(x,z)=>{const d=E.ringDistance(SH.ISLAND_SHORE,x,z);return inside(x,z)?d:-d;};
const boxDist=(x,z,r)=>{let u=x-r.x,v=z-r.z;if(r.yaw){const c=Math.cos(r.yaw),s=Math.sin(r.yaw);[u,v]=[u*c-v*s,u*s+v*c];}return Math.hypot(Math.max(0,Math.abs(u)-r.w/2),Math.max(0,Math.abs(v)-r.d/2));};
const rects=[...w.buildings.map(b=>({k:'building',...b})),...w.roads.map(r=>({k:'street',...r})),...w.venues.map(v=>({k:'pitch',x:v.x,z:v.z,w:v.width+6,d:v.length+6})),...w.areas.map(a=>({k:a.kind,...a}))];
/** exact distance to the marked cells, with the cell it belongs to */
function edt(mark){const INF=1e12,g=new Float64Array(N),at=new Int32Array(N),n=Math.max(W,D),v=new Int32Array(n),z=new Float64Array(n+1),f=new Float64Array(n),d=new Float64Array(n),who=new Int32Array(n);
 const line=len=>{let k=0;v[0]=0;z[0]=-INF;z[1]=INF;for(let q=1;q<len;q++){let s;for(;;){const p=v[k];s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p);if(s<=z[k]&&k>0)k--;else break;}k++;v[k]=q;z[k]=s;z[k+1]=INF;}k=0;for(let q=0;q<len;q++){while(z[k+1]<q)k++;const p=v[k];d[q]=(q-p)*(q-p)+f[p];who[q]=p;}};
 const col=new Int32Array(N);for(let x=0;x<W;x++){for(let j=0;j<D;j++)f[j]=mark[j*W+x]?0:1e9;line(D);for(let j=0;j<D;j++){g[j*W+x]=d[j];col[j*W+x]=who[j];}}
 for(let j=0;j<D;j++){for(let x=0;x<W;x++)f[x]=g[j*W+x];line(W);for(let x=0;x<W;x++){const p=who[x];at[j*W+x]=col[j*W+p]*W+p;}for(let x=0;x<W;x++){const q=at[j*W+x],qx=q%W,qj=(q-qx)/W;g[j*W+x]=Math.hypot(x-qx,j-qj);}}
 return {d:Float32Array.from(g),at};}
// ---- a 1 m map of what stands there: 1 free, 2 paved, 3 street, 4 pitch, 5 house, 6 water
const room=new Uint8Array(N),isl=new Uint8Array(N);for(let i=0;i<N;i++)if(inside(cx(i),cz(i)))room[i]=isl[i]=1;
{const paint=(r,c)=>{const q=Math.hypot(r.w,r.d)/2+1;for(let z=Math.floor(r.z-q);z<=r.z+q;z++)for(let x=Math.floor(r.x-q);x<=r.x+q;x++){if(boxDist(x+.5,z+.5,r)>0)continue;const k=idx(x+.5,z+.5);if(k>=0&&room[k]&&room[k]<c)room[k]=c;}};
 for(const r of rects){const c={path:2,paving:2,'cafe-patio':2,court:2,garage:5,street:3,pitch:4,building:5}[r.k];if(c)paint(r,c);}
 const pond=w.pond.map(p=>({x:p[0],z:p[1]}));for(let i=0;i<N;i++)if(cx(i)>-196&&cx(i)<-107&&cz(i)>59&&cz(i)<126&&E.insidePolygon(pond,cx(i),cz(i)))room[i]=6;paint({x:-287.5,z:-53.5,w:166,d:214},5);}
const foot=new Uint8Array(N),SR=require('./shore-all/streets.cjs')({load,ramp,smooth,isl,room,foot,cx,cz,idx,N,H,edt});SR.mark();
const R=[];for(let i=0;i<TT.TRACK.n;i++){const x=TT.TRACK.x[i],z=TT.TRACK.z[i];if(!inside(x,z))continue;let nx=-TT.TRACK.tz[i],nz=TT.TRACK.tx[i];if(toSea(x+nx*4,z+nz*4)<toSea(x-nx*4,z-nz*4)){nx=-nx;nz=-nz;}R.push({x,z,nx,nz});}
// ---- kept (foot), level town (hard), given heights (mid, as a part of H)
const hard=new Uint8Array(N),mid=new Float32Array(N).fill(-1),narrow=new Uint8Array(N),railD=new Float32Array(N).fill(1e3);
{const st=['north','sands','west','lily','south'].map(id=>{const s=TT.TRAIN_STATIONS.find(q=>q.id===id),p=TT.trackAt(s.s),n=TT.leftNormal(p.tx,p.tz);return {p,n:{x:n.x*s.side,z:n.z*s.side},back:TL.stationHouseFront(s)+TL.STATION_HOUSE_DEPTH(s)};});
 for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(!isl[i]){foot[i]=1;continue;}let b=1e9,k=null;for(const p of R){const d=(p.x-x)**2+(p.z-z)**2;if(d<b){b=d;k=p;}}const d=Math.sqrt(b),town=(x-k.x)*k.nx+(z-k.z)*k.nz>=0||(d>60&&x>-380);railD[i]=town?d:-d;
  if(!town||d<=5.6/* 4.5 m kept, whatever the 2 m grid does */||toSea(x,z)<=4.2){foot[i]=1;continue;}
  for(const s of st){const u=(x-s.p.x)*s.p.tx+(z-s.p.z)*s.p.tz,v=(x-s.p.x)*s.n.x+(z-s.p.z)*s.n.z;if((Math.abs(u)<17.5&&v<7)||(Math.abs(u)<8.5&&v<s.back+2.2))foot[i]=1;}
  if(WP.pondQ(x,z,WP.POND_RIM)<1.1)foot[i]=1;}}
{const free=new Uint8Array(N);for(let i=0;i<N;i++)free[i]=room[i]!==2;const a=edt(free).d,core=new Uint8Array(N);for(let i=0;i<N;i++)core[i]=a[i]>4?1:0;const b=edt(core).d;for(let i=0;i<N;i++){const sq=room[i]===2&&b[i]<=4.6;if(room[i]===2&&!sq)narrow[i]=1;const x=cx(i),z=cz(i);if(sq&&!foot[i]&&!(x<-40&&x>-80&&z>74)&&!(x>214&&z>4)&&!(x>198&&z<-150))hard[i]=1;}}
for(const r of rects){const m=r.k==='street'?2:r.k==='building'?2.3:r.k==='pitch'?2:-1;if(m<0||r.x>245||r.x<-430)continue;for(let z=Math.floor(r.z-r.d/2-m);z<r.z+r.d/2+m;z++)for(let x=Math.floor(r.x-r.w/2-m);x<r.x+r.w/2+m;x++){const i=idx(x+.5,z+.5);if(i>=0&&!foot[i]&&boxDist(x+.5,z+.5,r)<=m&&!(r.k==='street'&&x>202&&z<-150))hard[i]=1;}}
// ---- the stadium goes up with the town (Dec 30 2026, evening): the bowl, its ring walk, the forecourt, Stadium Plaza and the hillside road by the
// whole height, exactly level; the lawns round them carry the slope. scripts/shore-all/stadium.cjs has the shapes and the ways.
const ST=require('./shore-all/stadium.cjs')({load,E,WP,WE,smooth,easeA,ramp,H,isl,room,foot,hard,mid,narrow,today:null,cx,cz,idx,N,W,X0,Z0});ST.fixed();
const LOW=.34,HALF=.5;
/** The walls: on grid lines (even metres). `up`: +1 = the high side lies towards +x / +z. */
const WALLS=[...ST.WALLS,{id:'beach-kitchen',axis:'z',at:78,from:-76,to:-36,up:-1}/* along the two houses' street side: the link to Stadium Road lies level above it (it ran down the middle of that street, z 74) */,{id:'boardwalk',axis:'x',at:50,from:114,to:186,up:1},{id:'kit-shop',axis:'z',at:-188,from:146,to:188,up:1}];
const endFade=(v,a,b,l)=>smooth(Math.min(v-a,b-v)/l);
for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(foot[i])continue;let m=-1,free=false;
 const prom=x<-42?LOW:x<-33?LOW+(HALF-LOW)*(x+42)/9:x<48?HALF:HALF+.2*ramp((x-48)/7);
 const back=LOW+(1-(1-HALF)*ramp((Math.max(z,79)-71)/17)-LOW)*ramp((x+47.5)/10.5);/* the path behind Surf & Repair climbs to the way down from the street */
 if(SR.on[i]||inR(x,z,-78,-36,68,78))m=-1;
 else if(inR(x,z,-47.5,-37,78,82.5))m=back;
 else if(inR(x,z,-76,-40,78,89.5)&&(x<-41||z<88))m=LOW;
 else if(inR(x,z,-41,56,71,88)&&(z>74||x>-37)){const p=x<-33?LOW+(HALF-LOW)*Math.max(0,x+42)/9:prom;m=1-(1-p)*ramp((z-71)/17);}
 else if(inR(x,z,-42,56,88,93))m=prom;
 else if(inR(x,z,42.6,50,93,212)&&(x<49||(z>112&&z<188)))m=z<190?HALF:HALF*(1-ramp((z-190)/20.5));
 else if(inR(x,z,50,52,112,188))m=HALF+(1-HALF)*endFade(z,113,187,9);
 else if(inR(x,z,49,68,183,190))m=HALF+(1-HALF)*ramp((x-49)/18);
 else if(inR(x,z,217,230.5,4,199)&&(x<225||room[i]===2))m=z<24?1-(1-HALF)*ramp((z-4)/20):HALF+(.8-HALF)*ramp((z-171)/22);
 else if(inR(x,z,148,186,-188,-185))m=1-.4*(1-endFade(x,146,188,8))*smooth((-185-z)/3);
 else if(inR(x,z,148,186,-190.5,-188))m=.6-.05*(-188-z)/2.5;
 else if(inR(x,z,202,240,-167,-151))m=1-ramp((x-202)/31.5);
 if(m>=0){mid[i]=m;hard[i]=0;}}
const today=new Float32Array(N);for(let i=0;i<N;i++)if(isl[i])today[i]=E.regionLift(cx(i),cz(i));ST.given(today);
const isM=Uint8Array.from(mid,v=>v>=0?1:0),dF=edt(foot),dM=edt(isM),dP=edt(narrow).d;
const HILLS=[{id:'south-west corner',x:-300,z:92,a:70,b:42,top:2.4},{id:'north-west lawn',x:-117,z:-160,a:30,b:34,top:4.5},{id:'Old Town lawn',x:-71,z:-163,a:26,b:44,top:4.5}];
const h=new Float32Array(N),top=new Uint8Array(N),fix=new Uint8Array(N),open=6.5*H,way=9.83*H;
for(let i=0;i<N;i++)top[i]=hard[i]||(isl[i]&&!isM[i]&&dF.d[i]>=open+(way-open)*smooth(1-Math.max(0,dP[i]-2)/12))?1:0;const dT=edt(top).d;
for(let i=0;i<N;i++){if(foot[i]){fix[i]=1;continue;}if(isM[i]){h[i]=mid[i];fix[i]=1;continue;}if(top[i]){h[i]=1;fix[i]=hard[i];continue;}const a=1/dF.d[i],b=1/dT[i],c=dM.d[i]<60?1/dM.d[i]:0;h[i]=(b+c*mid[dM.at[i]])/(a+b+c);}
let p=h,q=new Float32Array(N);for(let k=0;k<36;k++){for(let i=0;i<N;i++){if(fix[i]||i<W||i>=N-W||!isl[i]){q[i]=p[i];continue;}q[i]=.5*p[i]+.125*(p[i-1]+p[i+1]+p[i-W]+p[i+W]);}[p,q]=[q,p];}
const out=new Float32Array(N);for(let i=0;i<N;i++)if(isl[i])out[i]=H*p[i];ST.fade(out,isM);
// the way from Lily Pond station up to the plaza (x -96): one even climb between the pond and the town, 11 %
{const free=new Uint8Array(N);for(let i=0;i<N;i++){const x=cx(i),z=cz(i);if(!isl[i]||foot[i]||x<-118||x>-74||z<70||z>112)continue;const q=WP.pondQ(x,z,WP.POND_RIM),pd=(q-1)*Math.hypot(x-WP.PARK_POND.x,z-WP.PARK_POND.z)/q,most=Math.min(SR.CORNER.south*ramp((108.5-z)/27.5),.2*Math.max(0,pd-1)),v=Math.max(0,Math.min(out[i],most-today[i])),k=smooth((-74-x)/12)*smooth((z-70)/4);out[i]+=(v-out[i])*k;free[i]=1;}
 for(let k=0;k<14;k++){const o=out.slice();for(let i=W;i<N-W;i++)if(free[i])out[i]=.5*o[i]+.125*(o[i-1]+o[i+1]+o[i-W]+o[i+W]);}}
{const stay=new Uint8Array(N);for(let i=0;i<N;i++)stay[i]=!foot[i]&&!isM[i]&&(narrow[i]||room[i]===2||room[i]===6||[3,4,5].includes(room[i])||(hard[i]&&cx(i)>-128)||ST.keepsHill(cx(i),cz(i)))?1:0;const dS=edt(stay),side=.25,b0=new Float32Array(N),roof=new Float32Array(N);
 for(let i=0;i<N;i++)b0[i]=out[i]+today[i];for(let i=0;i<N;i++){if(!isl[i]||foot[i]||stay[i]||isM[i])continue;roof[i]=Math.max(0,Math.min(side*dF.d[i],b0[dS.at[i]]+side*Math.max(0,dS.d[i]-2.5),dM.d[i]<80?b0[dM.at[i]]+side*dM.d[i]:1e9)-b0[i]);}
 let a=new Float32Array(N),b=new Float32Array(N);for(const g of HILLS)for(let i=0;i<N;i++){if(!roof[i])continue;const r=Math.hypot((cx(i)-g.x)/g.a,(cz(i)-g.z)/g.b);if(r<1)a[i]=Math.max(a[i],g.top*(1-Math.exp(-roof[i]*1.25/g.top))*smooth((1-r)/.35));}
 for(let k=0;k<70;k++){for(let i=W;i<N-W;i++)b[i]=roof[i]?.4*a[i]+.15*(a[i-1]+a[i+1]+a[i-W]+a[i+W]):0;[a,b]=[b,a];}for(let i=0;i<N;i++)out[i]+=a[i];
 for(const g of HILLS){let m=0,at=0;for(let i=0;i<N;i++)if(Math.hypot((cx(i)-g.x)/g.a,(cz(i)-g.z)/g.b)<1&&a[i]>.3&&out[i]+today[i]>m){m=out[i]+today[i];at=i;}if(!process.env.QUIET)console.log('hill',g.id,m.toFixed(1),'m at',cx(at),cz(at));}}
SR.lay(out,today,(x,z)=>x>-76&&z>78);
// ---- the 2 m grid; a corner on a wall has two heights
const nx=W/2,nz=D/2,cm=new Int16Array(nx*nz),cell=(i,j)=>i<0||j<0||i>=W||j>=D?0:out[j*W+i];
const node=(x,z,dx=0,dz=0)=>{const i=x-X0,j=z-Z0;let s=0;/* the four cells round it, or the two on one side carried out to the line */
 if(dx){const a=dx>0?i:i-1,b=dx>0?i+1:i-2;for(const k of [j-1,j])s+=1.5*cell(a,k)-.5*cell(b,k);return s/2;}if(dz){const a=dz>0?j:j-1,b=dz>0?j+1:j-2;for(const k of [i-1,i])s+=1.5*cell(k,a)-.5*cell(k,b);return s/2;}
 return (cell(i-1,j-1)+cell(i,j-1)+cell(i-1,j)+cell(i,j))/4;};
const isFoot=(x,z)=>{for(const [a,b] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]){const i=idx(x+a,z+b);if(i<0||foot[i])return true;}return false;};
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=X0+i*2,z=Z0+j*2;cm[j*nx+i]=isFoot(x,z)?0:Math.round(100*node(x,z));}
const walls=WALLS.map(g=>{const low=[],hi=[];for(let s=g.from;s<=g.to;s+=2){const x=g.axis==='x'?g.at:s,z=g.axis==='x'?s:g.at,u=g.axis==='x'?[g.up,0]:[0,g.up],i=(z-Z0)/2*nx+(x-X0)/2,end=s===g.from||s===g.to;const a=Math.round(100*node(x,z,...u)),b=Math.round(100*node(x,z,-u[0],-u[1]));if(!end)cm[i]=a;hi.push(cm[i]);low.push(end?cm[i]:Math.min(b,a));}console.log('wall',g.id,'high',Math.max(...hi)/100,'tallest',Math.max(...hi.map((v,k)=>v-low[k]))/100,hi.map((v,k)=>v-low[k]).join(' '));return {...g,low};});
// written as differences from the corner before (rows), runs shortened by the page's own gzip
const d=new Int16Array(cm.length);for(let i=0;i<cm.length;i++)d[i]=cm[i]-(i%nx?cm[i-1]:0);let s='';{let i=0;while(i<d.length){let n=1;while(i+n<d.length&&d[i+n]===d[i])n++;s+=(s?' ':'')+(n>2?d[i].toString(36)+'*'+n.toString(36):Array(n).fill(d[i].toString(36)).join(' '));i+=n;}}
const text=`// Written by scripts/bake-shore-all.cjs: centimetres on a 2 m grid, each the difference from its neighbour in the row, base 36, value*times.\nexport const GRID={x0:${X0},z0:${Z0},step:2,nx:${nx},nz:${nz}} as const;\nexport const WALLS=${JSON.stringify(walls)} as const;\nexport const CM='${s}';\n`;
console.log('data',text.length,'gzip',zlib.gzipSync(text).length);if(!process.argv.includes('--dry'))fs.writeFileSync(base+'/lib/town/shoreAll/plateau.data.ts',text);
module.exports={ST,streets:SR.on,WALLS:walls,W,D,N,X0,Z0,idx,cx,cz,isl,room,foot,hard,mid,out,today,railD,narrow,H,inside,load};
{const t=new Float32Array(N);for(let i=0;i<N;i++)t[i]=out[i]+today[i];let o3=0,o6=0;const by=new Map();for(let i=W+1;i<N-W-1;i++){if(!isl[i]||foot[i]||cx(i)<-128||room[i]===5||WALLS.some(q=>{const u=q.axis==='x'?cx(i)-q.at:cz(i)-q.at,v=q.axis==='x'?cz(i):cx(i);return Math.abs(u)<1.1&&v>q.from&&v<q.to;}))continue;const g=Math.hypot(t[i+1]-t[i-1],t[i+W]-t[i-W])/2;if(g>.3){o3++;const k=Math.floor(cx(i)/16)*16+','+Math.floor(cz(i)/16)*16,q=by.get(k)||{n:0,m:0};q.n++;q.m=Math.max(q.m,g);by.set(k,q);}if(g>.6)o6++;}
 console.log('over 30 %:',o3,'m2, over 60 %:',o6);console.log([...by].filter(([,q])=>q.n>12).sort((a,b)=>b[1].n-a[1].n).slice(0,20).map(([k,q])=>`${k}: ${q.n} (${Math.round(q.m*100)}%)`).join(' | '));
 const pw=new Map();for(let i=W+1;i<N-W-1;i++){if(!narrow[i]||foot[i]||cx(i)<-128)continue;const g=Math.hypot(t[i+1]-t[i-1],t[i+W]-t[i-W])/2;if(g>.125){const k=Math.floor(cx(i)/8)*8+','+Math.floor(cz(i)/8)*8,q=pw.get(k)||{n:0,m:0};q.n++;q.m=Math.max(q.m,g);pw.set(k,q);}}console.log('paved ways over 12 %:',[...pw].sort((a,b)=>b[1].m-a[1].m).slice(0,40).map(([k,q])=>`${k}: ${q.n} (${Math.round(q.m*100)}%)`).join(' | '));}
