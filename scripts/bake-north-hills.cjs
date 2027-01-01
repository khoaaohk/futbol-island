#!/usr/bin/env node
// The green hills between the rails and the north street (?shore=1): node scripts/bake-north-hills.cjs [--dry] -> lib/town/shoreAll/north.data.ts
// What the hills ADD to the raised town's own grid (plateau.data.ts, scripts/bake-shore-all.cjs), on the same 2 m corners, in centimetres; may be less than 0 (the
// uneven foot line). index.ts plateau() adds the two: one height for everybody. When plateau.data.ts is baked again, run this once more (10 s): it reads that ground,
// the ways and houses on it, and keeps them.
const fs=require('fs'),path=require('path'),zlib=require('zlib'),base=path.join(__dirname,'..'),dry=process.argv.includes('--dry');
const log=console.log;console.log=()=>{};process.argv.push('--dry');const P=require('./bake-shore-all.cjs');console.log=log;
const {W,N,X0,Z0,idx,cx,cz,isl,room,foot,today,out,load}=P,B={x0:-142,x1:146,z0:-206,z1:-132},E=load('lib/town/elevation.ts'),sm=E.smooth;
const K=JSON.parse(fs.readFileSync(path.join(__dirname,'shore-all/north-keep.json'),'utf8'));/* what stands there and keeps its own level ground: x, z, radius */
/** The tops: place, height over the beach, how far they reach west, east, north (rails), south (street), and the way their long side turns (degrees). `p`: 1 = a pointed top, more = a flat one. */
const TOPS=[
 {id:'north-west lawn',x:-121,z:-166,h:7.4,w:17,e:19,n:23,s:21,turn:-24,p:1.2},{id:'its low shoulder',x:-125,z:-183,h:4.9,w:7,e:12,n:9,s:11,turn:20,p:1},
 /* north of the link to Stadium Road, a shoulder beside it (Dec 31 2026: it lay across that street) */{id:'Old Town hill',x:-71,z:-180,h:6.6,w:14,e:11,n:14,s:13,turn:8,p:1.2},{id:'its spur to the sand',x:-57.5,z:-185,h:4.7,w:8,e:7,n:10,s:12,turn:-28,p:1},
 {id:'the long one',x:-24,z:-179.5,h:6.3,w:15,e:17,n:15,s:12,turn:9,p:1.35},
 {id:'the high one',x:14,z:-183,h:9.4,w:14,e:18,n:15,s:15,turn:-9,p:1.2},{id:'its back',x:32,z:-177.5,h:6.4,w:12,e:11,n:13,s:10,turn:-16,p:1.1},
 {id:'the one by the street',x:53,z:-178,h:7.3,w:12,e:14,n:17,s:11.5,turn:22,p:1.1},{id:'the knoll by the rails',x:68,z:-190.5,h:4.9,w:9,e:7,n:8,s:9,turn:-10,p:1},
 {id:'the east hill',x:107,z:-185.5,h:8.3,w:13,e:17,n:14.5,s:13.5,turn:-20,p:1.2},{id:'its shoulder',x:94,z:-178,h:5.6,w:8,e:11,n:9,s:8,turn:30,p:1},{id:'the last one',x:129,z:-189.5,h:5.3,w:12,e:13,n:9.5,s:13,turn:12,p:1},
];
/** Hollows: place, depth, reach. */
const DIPS=[[-2.5,-184,1.3,9],[-10,-193,1.1,7],[41,-190,1.2,8],[-74,-180,.9,7],[36,-170.5,.5,6],[88,-191,.8,6],[117,-178,.7,7],[-34,-190,.7,6],[-118,-181,.8,7]];
/** The footpath over the ridge, from the west crossing's path to the east one's: corners of its line; `y`: it wants to be this high there. */
const WAY=[{x:-44,z:-176.5},{x:-37,z:-175.6},{x:-30,z:-178.6},{x:-23,z:-183.6,y:5.9},{x:-14,z:-181.4},{x:-7,z:-176.4},{x:2,z:-173.6},{x:12,z:-173.6},{x:21,z:-177},{x:25,z:-184,y:7.8},{x:31,z:-187.1},{x:38,z:-183.8},{x:43.6,z:-178.4},{x:50,z:-174.6,y:6.2},{x:58,z:-176.8},{x:64,z:-182.6},{x:70.6,z:-182.4},{x:76.6,z:-179,y:2.45},{x:79,z:-179.6}];
const MOST=.088,HALF=2.1,SOFT=4.2;
const noise=(()=>{const g=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v);};return (x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=sm(x-i),v=sm(z-j);return (g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v-.5;};})();
/** Where the hills begin on the rails' side: metres of level sand past the kept strip. */
const footline=x=>2.6+2.2*Math.sin(x*.083+1.1)+1.5*Math.sin(x*.19+.4)+1.6*noise(x*.11,3)*2;
const nx=W/2,out2=new Float32Array(N),was=new Float32Array(N);for(let i=0;i<N;i++)was[i]=out2[i]=out[i]+today[i];
const box=(f)=>{for(let z=B.z0;z<B.z1;z++)for(let x=B.x0;x<B.x1;x++){const i=idx(x+.5,z+.5);if(i>=0)f(i,x+.5,z+.5);}};
// what keeps its ground, and how far everything is from it: ways and street and houses; the strip along the rails; single things
const near=(mark,most)=>{const d=new Float32Array(N).fill(1e3),q=[];const pts=[];for(let z=B.z0-14;z<B.z1+14;z++)for(let x=B.x0-14;x<B.x1+14;x++){const i=idx(x+.5,z+.5);if(i>=0&&mark(i,x+.5,z+.5))pts.push([x+.5,z+.5]);}void q;const cell=new Map();for(const p of pts){const k=Math.floor(p[0]/8)+','+Math.floor(p[1]/8);(cell.get(k)??cell.set(k,[]).get(k)).push(p);}
 box((i,x,z)=>{let b=most*most;const r=Math.ceil(most/8);for(let a=-r;a<=r;a++)for(let c=-r;c<=r;c++)for(const p of cell.get((Math.floor(x/8)+a)+','+(Math.floor(z/8)+c))??[]){const e=(p[0]-x)**2+(p[1]-z)**2;if(e<b)b=e;}d[i]=Math.sqrt(b);});return d;};
/** Gate A's trail to Kick-about Sands (lib/town/shoreAll/ways.ts): the hill opens round it as at the crossings; the town's own ground keeps its grade. */
const TRAIL=load('lib/town/shoreAll/ways.ts').northWay().filter(p=>p[0]>B.x0-8).map(p=>[p[0],p[1]]),HALFWAY=load('lib/town/westParkLayout.ts').TRAIL_WIDTH/2,dTrail=(x,z)=>TRAIL.reduce((m,[a,b])=>Math.min(m,Math.hypot(x-a,z-b)),99)-HALFWAY;
const dFoot=near(i=>foot[i],40),dWay=near((i,x,z)=>[2,3,4,5].includes(room[i])||dTrail(x,z)<=0,26),/** Level lanes beside the street: the ride ramp's run-up and landing (lib/town/rideRamps.ts). */LANES=[[43.5,104,-170.9,-165]],lane=(x,z)=>LANES.reduce((m,[a,b,c,d])=>Math.min(m,Math.hypot(Math.max(0,a-x,x-b),Math.max(0,c-z,z-d))),99),dStreet=near(i=>P.streets[i],30),dThing=(x,z)=>K.things.reduce((a,[u,v,r])=>Math.min(a,Math.hypot(x-u,z-v)-r),lane(x,z));
const hill=(t,x,z)=>{const a=t.turn*Math.PI/180,dx=x-t.x,dz=z-t.z,u=dx*Math.cos(a)+dz*Math.sin(a),v=-dx*Math.sin(a)+dz*Math.cos(a),ang=Math.atan2(v,u),wob=1+.10*Math.sin(ang*3+t.x)+.07*Math.sin(ang*5+t.z),r=Math.hypot(u/(u<0?t.w:t.e),v/(v<0?t.n:t.s))/wob;return r>=1.6?0:Math.exp(-Math.pow(r*1.28,2*t.p)*.9)*(r>1.2?sm((1.6-r)/.4):1);};
box((i,x,z)=>{if(!isl[i])return;if(foot[i]||dWay[i]<=0)return;const b=was[i];let s=0,k=0;for(const t of TOPS){const q=hill(t,x,z);if(!q)continue;const h=t.h*q;s+=Math.pow(h,5);k=Math.max(k,q);}
 let h=Math.pow(Math.pow(Math.max(0,b*(1-.55*sm(k*1.3))),5)+s,.2);h+=(.9*noise(x*.085,z*.085)+.5*noise(x*.19+7,z*.19))*sm(k*1.6)*Math.min(1,dFoot[i]/9);for(const [u,v,q,r] of DIPS)h-=q*Math.exp(-((x-u)**2+(z-v)**2)/(r*r*.5));
 // from the rails: level sand up to an uneven line, then up as steep as the place has it
 const f=dFoot[i]-Math.max(.3,footline(x)),steep=.6+.2*Math.sin(x*.12+2)+.25*noise(x*.07,9)+.42*Math.exp(-(((x-13)/12)**2))+.2*Math.exp(-(((x-107)/10)**2));const cap=f<=0?.12*sm(dFoot[i]/3):.12+steep*f*sm(.35+f/7);if(cap<h)h=h>0?Math.pow(Math.pow(cap,-4)+Math.pow(h,-4),-.25):h;
 // ways, street, houses, things: the ground beside them stays as it was, then may rise
 const w=Math.min(dWay[i]-2.2,dThing(x,z)),most=b+(w<=0?0:.52*w*sm(.3+w/6)),least=b-(w<=0?0:.35*w),/* beside Stadium Road's link: a level strip, then softer */u=dStreet[i]-2.4,soft=b+(u<=0?0:.36*u*u/(u+1.8));h=Math.max(least,Math.min(h,most,soft));out2[i]=Math.max(today[i],h);});
const blur=(a,n,keep)=>{for(let k=0;k<n;k++){const o=a.slice();box(i=>{if(!isl[i]||foot[i]||keep&&keep(i))return;a[i]=.4*o[i]+.15*(o[i-1]+o[i+1]+o[i-W]+o[i+W]);});}};
blur(out2,5,i=>dWay[i]<1.2);
// ---- the footpath: a soft line through its corners, a height along it that never climbs more than MOST, the ground shaped to it
const line=[];for(let k=0;k<WAY.length-1;k++){const a=WAY[Math.max(0,k-1)],b=WAY[k],c=WAY[k+1],d=WAY[Math.min(WAY.length-1,k+2)],m=Math.ceil(Math.hypot(c.x-b.x,c.z-b.z)/.5);for(let q=0;q<m;q++){const t=q/m,g=(p)=>.5*(2*b[p]+(c[p]-a[p])*t+(2*a[p]-5*b[p]+4*c[p]-d[p])*t*t+(3*b[p]-a[p]-3*c[p]+d[p])*t*t*t);line.push({x:g('x'),z:g('z'),want:q===0?b.y:undefined});}}line.push({...WAY[WAY.length-1]});
let s=0;line.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-line[i-1].x,p.z-line[i-1].z);p.s=s;p.y=out2[idx(p.x,p.z)];});
{const w=[];line.forEach((p,i)=>{if(p.want!==undefined)w.push([i,p.want-p.y]);});/* pulled to the heights it wants, over 14 m */const y0=line.map(p=>p.y);for(const [i,d] of w)line.forEach(p=>{p.y+=d*sm(1-Math.abs(p.s-line[i].s)/14);});void y0;
 const y1=line.map(p=>p.y),end=[line[0],line[line.length-1]].map(p=>[p.s,was[idx(p.x,p.z)]]);/* the nearest line that nowhere climbs more */const lip=()=>{const o=line.map(p=>p.y);line.forEach(p=>{let a=1e9,b=-1e9;line.forEach((q,i)=>{const d=MOST*Math.abs(p.s-q.s);a=Math.min(a,o[i]+d);b=Math.max(b,o[i]-d);});p.y=(a+b)/2;for(const [e,h] of end)p.y=Math.max(h-MOST*Math.abs(p.s-e),Math.min(h+MOST*Math.abs(p.s-e),p.y));});};void y1;lip();for(let k=0;k<40;k++){const o=line.map(p=>p.y);for(let i=2;i<line.length-2;i++)line[i].y=(o[i-2]+o[i-1]+o[i]+o[i+1]+o[i+2])/5;}lip();
 let m=0;for(let i=1;i<line.length;i++)m=Math.max(m,Math.abs(line[i].y-line[i-1].y)/(line[i].s-line[i-1].s));log('footpath',s.toFixed(0),'m, steepest',(m*100).toFixed(1),'%, highest',Math.max(...line.map(p=>p.y)).toFixed(2),'at the wanted places',WAY.filter(p=>p.y).map(p=>{const q=line.find(l=>l.want===p.y&&Math.abs(l.x-p.x)<.1);return q.y.toFixed(2)+'/'+p.y;}).join(' '));}
const pathAt=(x,z)=>{let b=1e9,q=null;for(const p of line){const d=(p.x-x)**2+(p.z-z)**2;if(d<b){b=d;q=p;}}return [Math.sqrt(b),q.y];};
const shapeWay=()=>box((i,x,z)=>{if(foot[i]||!isl[i])return;const [d,y]=pathAt(x,z);if(d>HALF+SOFT)return;const k=sm(1-(d-HALF)/SOFT);out2[i]+=(y-out2[i])*k*sm((dWay[i]+.3)/1.6);});
shapeWay();blur(out2,5,i=>dWay[i]<1.2);shapeWay();
// the lanes stay as they were: smoothing must not creep into them
box((i,x,z)=>{const d=lane(x,z),e=dTrail(x,z)-2;if(d<2.5||e<2.5)out2[i]=was[i]+(out2[i]-was[i])*sm(Math.max(0,Math.min(d,e))/2.5);});
// ---- the 2 m corners: what is added to the raised town's own
const GX=Math.ceil((B.x1-B.x0)/2)+1,GZ=Math.ceil((B.z1-B.z0)/2)+1,cm=new Int16Array(GX*GZ),R=load('lib/town/shoreAll/index.ts'),low=(x,z)=>{for(const [a,b] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]){const i=idx(x+a,z+b);if(i<0||foot[i])return true;}return false;};
let grown=0;for(let j=0;j<GZ;j++)for(let i=0;i<GX;i++){const x=B.x0+i*2,z=B.z0+j*2;if(low(x,z)||!i||!j||i===GX-1||j===GZ-1)continue;let a=0,b=0,w=0;for(const [u,v] of [[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]]){const q=idx(x+u,z+v);a+=out2[q]/4;b+=was[q]/4;w=Math.max(w,dWay[q]<=0?1:0);}
 const have=R.town(x,z);let d=Math.round(100*(a-b));if(w)d=0;/* never under the ground of before */d=Math.max(d,-Math.round(100*have));if(Math.abs(d)<2)d=0;cm[j*GX+i]=d;if(d)grown++;}
const d=new Int16Array(cm.length);for(let i=0;i<cm.length;i++)d[i]=cm[i]-(i%GX?cm[i-1]:0);let t='';for(let i=0;i<d.length;){let n=1;while(i+n<d.length&&d[i+n]===d[i])n++;t+=(t?' ':'')+(n>2?d[i].toString(36)+'*'+n.toString(36):Array(n).fill(d[i].toString(36)).join(' '));i+=n;}
const way=line.filter((_,i)=>i%2===0||i===line.length-1).map(p=>[Math.round(p.x*10),Math.round(p.z*10)]).flat();
// ---- the lawn's edge: down to the sand, never straight; tongues of sand run up into the hollows (x, how far up, how wide)
const lift=(x,z)=>{const fx=(x-B.x0)/2,fz=(z-B.z0)/2,i=Math.floor(fx),j=Math.floor(fz),o=j*GX+i,u=fx-i,v=fz-j;return R.town(x,z)+((cm[o]*(1-u)+cm[o+1]*u)*(1-v)+(cm[o+GX]*(1-u)+cm[o+GX+1]*u)*v)/100;},at=(x,z)=>lift(x,z)+today[idx(x,z)];
const SLIPS=[[-52,3,3.5],[-34,3.5,3],[-6.5,9.5,4.6],[1.5,5,2.2],[41,12,4.2],[45.5,6,2],[60,3.5,2.6],[88,7,4.5],[116,6.5,3.2],[134,4,3]];
const green=[];for(let x=-66;x<=137;x+=1.6+1.3*(noise(x*.9,1)+.5)){let z=-200.6;const want=.42+.55*(noise(x*.21,4)+.5)+.5*noise(x*.6,8);while(z<-178&&at(x,z)<want)z+=.25;for(const [u,q,r] of SLIPS)z+=q*Math.exp(-(((x-u)/r)**2));z+=1.1*noise(x*.45,6);z=Math.max(-199.4,Math.min(-177,z));const e=sm((x+66)/6)*sm((137-x)/6);green.push([Math.round(x*10),Math.round((-180.5*(1-e)+z*e)*10)]);}
const edge=x=>{const i=green.findIndex(p=>p[0]/10>x);if(i<1)return -181;const [a,b]=[green[i-1],green[i]],t=(x*10-a[0])/(b[0]-a[0]);return (a[1]+(b[1]-a[1])*t)/10;};
// ---- what grows there. A place is good when nothing that matters is within `r` of it
let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;},put=[];const good=(x,z,r,own=r*.8)=>{const i=idx(x,z);return i>=0&&isl[i]&&dTrail(x,z)>Math.max(2,r)&&dFoot[i]>r&&dWay[i]>r+.4&&dThing(x,z)>r&&pathAt(x,z)[0]>1.5+r&&K.plants.every(([u,v,q])=>Math.hypot(x-u,z-v)>q+r*.5)&&put.every(([u,v,q])=>Math.hypot(x-u,z-v)>Math.min(q,own));};
/** Kept low for the view: what one sees of the sea through the saddles from the street (from x, to x). */const LOOK=[[-12,-1],[38,45],[74,86],[-50,-40],[-100,-88]],inLook=x=>LOOK.some(([a,b])=>x>a&&x<b);
/** Groups of palms: x, z, how many, how wide, the shortest and the tallest (metres of trunk). */
const GROUPS=[[13.4,-183.2,1,0,9.8,9.8],[17,-181,2,1.6,6.2,7.6],[22,-190,3,4,5.6,9],[-.5,-187.5,2,2.4,6,8.4],[-28,-186.5,4,3.6,6,9.4],[-18.5,-177,1,0,8.8,8.8],[-37,-184,2,2,5.4,7.2],[53,-180.6,2,1.8,7.2,9.4],[49,-189,3,3,5.6,8],[67,-188.5,3,2.8,5.4,8.6],[30,-172.5,1,0,7.8,7.8],
 [106.5,-184.6,1,0,9.6,9.6],[100,-190,3,4,5.8,8.8],[113,-180,2,2,6.4,8.4],[93.6,-177.4,1,0,7.4,7.4],[124,-190.5,2,3,5.6,8.4],
 [-70,-180.5,2,2,7,9.6],[-61,-185.5,3,3,5.8,8.6],[-78,-179,3,3,6,8.8],[-74,-143.5,2,2.2,6,8],[-120.6,-167,1,0,9.4,9.4],[-129,-181.5,3,3.4,5.6,8.4],[-111.5,-172.5,2,2,6.4,8.2],[-133,-164,2,2,6,7.6]];
const palms=[],plants=[],rocks=[];for(const [x,z,n,w,l0,l1] of GROUPS){let k=0;const main=-90+80*(rnd()-.5);for(let t=0;t<60&&k<n;t++){const a=rnd()*6.283,d=n===1?t*.12:w*Math.sqrt(rnd()),u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;if(!good(u,v,1.1,1.5))continue;const l=n===1?l1:l0+(l1-l0)*(k/(n-1||1)*.7+.3*rnd()),tall=l>8.4,foot=n===1?66+14*rnd():tall?60+16*rnd():44+22*rnd(),out=n===1?main:main+(k-(n-1)/2)*62+30*(rnd()-.5);
  palms.push([Math.round(u*10),Math.round(v*10),Math.round(l*10),Math.round(foot),Math.round(80+8*rnd()),Math.round(out),Math.round((rnd()-.5)*55),2+Math.floor(rnd()*4),rnd()<.35?1:0]);put.push([u,v,1.3]);k++;}if(k<n)log('palms: only',k,'of',n,'at',x,z);}
seed=551293184;/* what follows stays where it stood, whatever is changed above; the same twice more below */
/** Clumps: x, z, how many big ones, small ones, a flower (1 red hibiscus, 2 violet, 3 gold), tree? */
const CLUMPS=[[9,-187.5,2,2,1],[20.5,-187.6,1,3,2],[5.6,-179.5,1,2,2],[34,-176.4,1,2,3,1],[-30.5,-183.6,1,3,1],[-15.5,-186.5,1,2,2],[-37.5,-180.6,1,2,3],[47,-186,1,3,1],[56.6,-184.6,1,2,2],[58,-172.6,1,2,1],[64.6,-187,1,3,3],[33,-193,1,3,1],
 [96.6,-187.4,1,2,1],[102.4,-192.6,1,3,2],[104,-177.4,1,2,1,1],[122,-187.6,1,3,1],[116,-175.4,1,2,2],
 [-63.6,-183,2,3,1],[-57.4,-187.6,1,2,3],[-75.6,-181,1,3,2],[-80,-174,1,2,1],[-66,-174.5,1,2,2,1],[-59,-173,1,2,1],[-76,-146,1,2,3],[-126,-184,2,3,1],[-132,-179,1,2,2],[-113.6,-176,1,2,1],[-124.6,-160,1,2,2,1],[-116,-157,1,2,3]];
for(const [x,z,big,small,fl,tree] of CLUMPS){const add=(kind,r,size,tone,more,w)=>{for(let t=0;t<40;t++){const a=rnd()*6.283,d=w*(.25+.75*rnd()),u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;if(!good(u,v,r)||inLook(u)&&size>.9&&kind!==2||v<edge(u)+.3)continue;plants.push([kind,Math.round(u*10),Math.round(v*10),Math.round(size*100),tone,more]);put.push([u,v,r]);return;}};
 if(tree)add(4,1.6,2.7+.7*rnd(),0,Math.round(rnd()*360),1.5);for(let k=0;k<big;k++)add(0,1,1.25+.45*rnd(),k%2?1:2,0,1.6);add(0,.8,.9+.35*rnd(),1,fl===3?1:fl,2.4);for(let k=0;k<small;k++){const q=rnd();q<.35?add(1,.7,.9+.35*rnd(),k%2?1:2,0,2.8):q<.85?add(2,.5,.9+.3*rnd(),k%2,[0,2,3][Math.floor(rnd()*3)],3.2):add(2,.5,.8+.25*rnd(),0,0,3);}}
seed=205882624;
// beach grass and creepers where the lawn ends
for(let x=-62;x<136;x+=3+9*rnd()*rnd()+2*rnd()){const z=edge(x)-.5+1.6*(rnd()-.4);if(!good(x,z,.5))continue;const q=rnd();plants.push(q<.72?[2,Math.round(x*10),Math.round(z*10),Math.round(75+45*rnd()),rnd()<.5?0:1,rnd()<.25?2:0]:[3,Math.round(x*10),Math.round(z*10),Math.round(180+90*rnd()),1,Math.round(250+40*rnd())]);put.push([x,z,.6]);}
seed=1840464640;
/** Outcrops: x, z, radius, height, the way they lie. */
for(const [x,z,r,h,a] of [[3.6,-186.4,1.7,2,70],[6.4,-191,1.2,1.4,20],[17.4,-193.4,1.1,1.2,-15],[37.6,-189.6,1.2,1.4,50],[44.6,-181.6,1.2,1.5,110],[94.4,-186.4,1.5,1.9,80],[98,-194,1,1.1,10],[118.4,-184,1,1.2,95],[-54.6,-186.4,1.1,1.3,60],[-85.5,-173.5,1.1,1.2,100],[-136,-176.4,1.2,1.4,40],[-13.4,-189,1,1.1,30]]){let best=null;for(let t=0;t<50&&!best;t++){const u=x+(rnd()-.5)*t*.12,v=z+(rnd()-.5)*t*.12;if(good(u,v,r+.3,r*.8))best=[u,v];}if(!best){log('no place for the rock at',x,z);continue;}rocks.push([Math.round(best[0]*10),Math.round(best[1]*10),Math.round(r*100),Math.round(h*100),a]);put.push([...best,r+.2]);}
const rows=l=>l.map(r=>r.join(',')).join(';');log('palms',palms.length,'plants',plants.length,'rocks',rocks.length,'lawn edge',green.length,'corners');
const text=`// Written by scripts/bake-north-hills.cjs: what the north hills add to the raised town, centimetres on its 2 m corners, each the difference from its neighbour in the row, base 36, value*times.
export const NORTH={x0:${B.x0},z0:${B.z0},step:2,nx:${GX},nz:${GZ}} as const;
export const ADD='${t}';
/** The footpath's middle line and the lawn's edge, tenths of a metre. */
export const WAY=[${way}] as const;
export const GREEN=[${green.flat()}] as const;
/** x, z (tenths), length (tenths), foot, tip, to (degrees), bow (hundredths), coconuts, dry fronds */
export const PALMS='${rows(palms)}';
/** kind (bush, leaf, tuft, creeper, tree), x, z (tenths), size (hundredths), tone, flower or way */
export const PLANTS='${rows(plants)}';
/** x, z (tenths), radius, height (hundredths), turn */
export const ROCKS='${rows(rocks)}';
`;
log('corners',grown,'data',text.length,'gzip',zlib.gzipSync(text).length);if(!dry)fs.writeFileSync(base+'/lib/town/shoreAll/north.data.ts',text);
{let o=[0,0,0,0];box((i,x,z)=>{if(out2[i]-was[i]>.3||was[i]-out2[i]>.3){const g=Math.hypot(out2[i+1]-out2[i-1],out2[i+W]-out2[i-W])/2;o[0]++;if(g>.3)o[1]++;if(g>.6)o[2]++;if(g>o[3])o[3]=g;}});log('changed m2',o[0],'over 30 %',o[1],'over 60 %',o[2],'steepest',o[3].toFixed(2));
 for(const q of TOPS){let m=0,at='';box((i,x,z)=>{if(Math.hypot(x-q.x,z-q.z)<8&&out2[i]>m){m=out2[i];at=x+','+z;}});log(q.id.padEnd(24),'top',m.toFixed(1),'at',at);}}
const DRAW=process.argv.find(a=>a.startsWith('--draw='));if(DRAW){const f=DRAW.slice(7),n=(B.x1-B.x0)*(B.z1-B.z0),a=new Float32Array(n*3);let k=0;box((i,x,z)=>{a[k]=out2[i];a[k+n]=was[i];a[k+2*n]=foot[i]?9:room[i]===1&&z<edge(x)&&x>-66?9:room[i]+(pathAt(x,z)[0]<1?20:0);k++;});fs.writeFileSync(f,Buffer.from(a.buffer));fs.writeFileSync(f+'.json',JSON.stringify({palms,plants,rocks,keep:K}));}
