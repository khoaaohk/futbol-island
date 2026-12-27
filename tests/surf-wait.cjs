// Waiting for a wave: nothing between two pictures but an even way (owner, Dec 27 2026: "while waiting the waves coming in are not smooth, there is a small glitch at times").
// The sea is worked out here as it is drawn: the rows of the net and of the wave's own mesh, straight out from the lens, in points of an upright phone's picture (760 high). node tests/surf-wait.cjs [-v]
const assert=require('assert'),fs=require('fs'),path=require('path'),{load}=require('../scripts/surf/bundle.cjs');
const W=load('lib/surf/waveShape.ts'),{seaNet,netRow,ROW,NET}=load('lib/surf/surfWave.ts'),{createRideSim}=load('lib/surf/rideSim.ts'),{createRideCamera}=load('lib/surf/rideCamera.ts'),{createLensFloat,floatOn,onOpenSea}=load('lib/surf/rideFloat.ts');
const v=process.argv.includes('-v'),mix=(a,b,k)=>a+(b-a)*k,soft=(a,b,x)=>{const q=Math.min(1,Math.max(0,(x-a)/(b-a)));return q*q*(3-2*q);},say=(...a)=>console.log('ok',...a);
const at=(L,x)=>{let a=0,b=L.length-1;if(x<L[0][0]||x>L[b][0])return null;while(b-a>1){const m=(a+b)>>1;if(L[m][0]<x)a=m;else b=m;}const p=L[a],q=L[b];return p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]||1);};
/** The water's line at one place along the crest. */
function line(net,x0,z,S,sea){const H=S.spec.H,b=[0,0],f=[0,0],D=W.dOfZ(z,S.waveTime,S.spec),L=[];W.sideView(D,0,S.spec,b);W.sideView(D,1,S.spec,f);
 const places={lens:x0,back:b[0]*H,front:f[0]*H,H,gap:sea.gap,...W.swellPlaces(z,S.waveTime,S.spec,sea)};let last=-1e9;
 for(const [a,kind] of net.rows){const x=netRow(a,kind,places);assert(x>=last-1e-6,`rows of the net fold: ${last.toFixed(2)} ${x.toFixed(2)}, lens ${x0.toFixed(1)}, H ${H.toFixed(1)}`);last=x;if(x>places.back)continue;L.push([x,W.swellAt(x,z,S.waveTime,S.spec,sea).y+b[1]*H*Math.exp((x-places.back)/(1.2*H))]);}
 let far=places.back;for(let k=0;k<=96;k+=k<28?8:k<40||k>90?2:1){const p=W.waveAt(D,k/96,S.waveTime,S.spec).pos;if(p.x>far||!k){far=p.x;L.push([p.x,p.y]);}}return L;}
const most={sea:0,change:0,lens:0,you:0,speed:0};
for(const [level,tier,secs] of [[0,1,48],[0,0,24],[2,1,36],[3,1,30],[0,2,24]]){const net=seaNet(tier),sim=createRideSim({seed:5}),S=sim.state,afloat=createLensFloat(),now={},cam=createRideCamera((x,z,s)=>afloat.at(x,z,s,now)),C=cam.view,none={x:0,y:0,hold:false};if(level===3)sim.big(true);else if(level)S.level=level;
 let no=0,lag=0,clock=0,A=null,B=null,changes=0;const got={sea:[0],change:[0],lens:[0],you:[0],speed:[0]},note=(k,q,where)=>{if(q>got[k][0])got[k]=[q,where];};
 for(let n=0;n<secs*60;n++){const wave=S.waveNo;W.setWaveForm(S.spec.H,no,clock,lag);S.missed=0;sim.update(1/60,none);clock=S.time;const change=S.waveNo!==wave;if(change)changes++;if(S.sea.no!==no){no=S.sea.no;lag=1;W.setWaveForm(S.spec.H,no,clock,1);}else lag=Math.max(0,lag-1/360);
  Object.assign(now,S.sea,{lag,run:((S.seaX%96)+96)%96,clock:S.time});if(onOpenSea(S))floatOn(S,S,now);afloat.step(S,1/60);cam.update(S,1/60,390/760,false);
  const F=380/Math.tan(C.fov*Math.PI/360),L=line(net,C.x,C.z,S,now),run=S.seaX,h=[],seen=[];let top=-9;for(let d=12;d<=80;d+=2){const y=at(L,C.x-d),a=y===null?null:(y-C.y)/d*F;h.push(a);seen.push(a!==null&&a>=top-.5);if(a!==null)top=Math.max(top,a);}
  const G={h,seen,change,lens:C.y,you:S.pos.y,t:S.time,speed:[0,1,2].map(k=>[run-k*S.sea.gap,k+no])};
  if(A&&B&&S.phase==='sit'&&n>60){const c=change||B.change,place=`t ${S.time.toFixed(2)} x ${S.x.toFixed(1)}`;for(let i=0;i<h.length;i++)if(A.h[i]!==null&&B.h[i]!==null&&h[i]!==null&&(!c||seen[i]&&B.seen[i]))note(c?'change':'sea',Math.abs(A.h[i]-2*B.h[i]+h[i]),place+` at ${12+2*i} m`);
   note('lens',Math.abs(A.lens-2*B.lens+C.y)*100,place);note('you',Math.abs(A.you-2*B.you+S.pos.y)*100,place);
   for(const [x,k] of G.speed){const b=B.speed.find(q=>q[1]===k),a=A.speed.find(q=>q[1]===k);if(a&&b&&Math.abs(x-run-S.x)<60/* further out a change of speed cannot be seen */)note('speed',Math.abs(a[0]-2*b[0]+x)*60,place+' swell '+k);}}
  A=B;B=G;}
 assert(changes>=2,'no whole sets: '+changes);if(v)console.log('  level',level,'tier',tier,'waves',changes,JSON.stringify(got,(k,q)=>typeof q==='number'?+q.toFixed(2):q));for(const k in most){most[k]=Math.max(most[k],got[k][0]);}
 const where=k=>` (level ${level}, weight ${tier}, ${got[k][1]})`;
 assert(got.sea[0]<1.4,'the drawn sea steps by '+got.sea[0].toFixed(2)+' points'+where('sea'));// 8.7 to 11.4 before: the net stood still and hopped by 2.2 m, a swell had three rows
 assert(got.change[0]<1.3,'the sea steps by '+got.change[0].toFixed(2)+' points as the next wave takes its turn'+where('change'));// 6 before
 assert(got.lens[0]<1,'the lens steps by '+got.lens[0].toFixed(2)+' cm'+where('lens'));// 4.5 before
 assert(got.you[0]<.9,'you step by '+got.you[0].toFixed(2)+' cm'+where('you'));// 3 to 8 before
 assert(got.speed[0]<.5,'a coming sea changes its speed by '+got.speed[0].toFixed(2)+' m/s in one picture'+where('speed'));}// 5 before
say('waiting, the sea keeps to an even way: most points off it',most.sea.toFixed(2),'as the next wave takes its turn',most.change.toFixed(2),'lens cm',most.lens.toFixed(2),'you cm',most.you.toFixed(2),'speed m/s',most.speed.toFixed(2));
// The shader lays the rows by the very rule tested above, and at a change of wave the pattern of the water stays where it is and then glides (it moved by 13 m in one picture).
{const src=fs.readFileSync(path.join(__dirname,'../lib/surf/surfWave.ts'),'utf8'),vert=src.slice(src.indexOf('const VERT'),src.indexOf('const FRAG')),numbers={'${T3(NET.reach)}':NET.reach,'${ROW.TO}.':ROW.TO,'${ROW.SWELL}.':ROW.SWELL,'${ROW.FAR}.':ROW.FAR,'${T3(NET.swells + .55)}':NET.swells+.55};
 const js=t=>{for(const [k,n] of Object.entries(numbers))t=t.split(k).join(String(n));return t.replace(/\/\*.*?\*\//g,'').replace(/\/\/.*$/gm,'').replace(/\bfloat (?=\w+\()/g,'function ').replace(/\(float (\w+), float (\w+), float (\w+)\)/g,'($1,$2,$3)').replace(/\(float (\w+), float (\w+)\)/g,'($1,$2)').replace(/\(float (\w+)\)/g,'($1)').replace(/\bfloat /g,'let ').replace(/(\d)\.(?!\d)/g,'$1').replace('int(mod(k - 1.0, 8.0) + 0.5)','(k - 1) % 8');};
 const rows=js(vert.slice(vert.indexOf('{// the rows'),vert.indexOf('if(ox<=back)'))).trim(),{floor,min,max,abs,sin}=Math,place=free=>-.024+.074*free;
 const make=new Function('uSea','uSeaD','uSet','swellPlace','mix','smoothstep','floor','min','max','abs','sin',js(W.SWELL_ROWS_GLSL)+';return(position,wide,uLens,uRun,dir,D,H,front,back)=>{let ox;'+rows+';return ox;}');let n=0;
 for(const H of [1.3,2.8,6.6,9])for(const dir of [1,-1])for(const lag of [0,.4,1]){const spec={...W.DEFAULT_WAVE,H,dir},sea={...W.seaOf(spec,0),lag,no:3},time=7,rule=make({x:sea.gap,y:sea.no,z:lag},{x:sea.first,y:sea.each},sea.heights,place,mix,soft,floor,min,max,abs,sin);
  for(const lens of [-30,-6,4,18,45])for(const z of [-40,-6,0,9,55]){const D=dir*z/H,at={lens,back:-4*H,front:2.2*H,H,gap:sea.gap,...W.swellPlaces(z+W.peelZ(time,spec),time,spec,sea)};for(const [a,kind] of seaNet(1).rows){const g=rule({x:a},kind,{x:lens},{z:W.peelZ(time,spec)},dir,D,H,2.2*H,-4*H),c=netRow(a,kind,at);n++;assert(Math.abs(g-c)<2e-3*Math.max(1,Math.abs(c)),`the shader lays row ${a} (${kind}) at ${g}, the rule at ${c}: H ${H}, lens ${lens}, z ${z}`);}}}
 say('the shader lays the rows by this rule',n);
 const t0=W.waveTable(1),N=W.WAVE_ROWS,ARC0=t0.data[(N-1)*4]-t0.arc[N-1],text=l=>vert.split('\n').find(q=>q.includes(l)).replace('${T3(ARC0 - .1)}',(ARC0-.1).toFixed(4)).replace(/\/\*.*?\*\//g,'').replace(/q\.x/g,'qx').replace(/P\.x/g,'Px').replace(/uSea\.z/g,'lag').replace(/\bfloat /g,'let ').replace(/(\d)\.(?!\d)/g,'$1');
 const flow=new Function('qx','Px','H','e','t','tip','b','lag','exp','max','mix','smoothstep',text('float drawn=')+text(' flow=mix(flow,sea')+'return flow;');let still=0,glide=0;
 for(const H of [2.8,6.6])for(let k=0;k<N;k++){const x=t0.data[k*4]*H,q=t0.arc[k]+ARC0,f=lag=>flow(q,x,H,0,k/(N-1),0,0,lag,Math.exp,Math.max,mix,soft);still=Math.max(still,Math.abs(f(1)-x));for(let lag=1;lag>1/180;lag-=1/180)glide=Math.max(glide,Math.abs(f(lag)-f(lag-1/180))*30);}
 assert(still<1e-6,'the pattern moves by '+still.toFixed(2)+' m in the picture in which the next wave takes its turn');assert(glide<4.5,'afterwards it runs at '+glide.toFixed(1)+' m/s');say('the pattern of the water stays where it is as the next wave takes its turn; then it glides, m/s at most',glide.toFixed(1));}
