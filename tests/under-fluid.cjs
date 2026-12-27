/** Every animal that has a body (lib/under/life/body.ts) swims fluidly, in whatever it does (owner, Dec 27 2026: "The dolphins for example are swimming weird at times and need to swimming fluidly", "Also not just dolphins but all the other creatures").
 *  Measured on the matrices they are drawn with: alone, with you beside them, chased, ridden past, bumped, playing, with a ball, close over the floor and close under the surface; at 60 and at 20 pictures a second. What the skins shove (a bump) is no swimming and is judged for itself.
 *  node tests/under-fluid.cjs [kinds] [LONG=1: ten minutes of every state instead of one] */
const assert=require('assert/strict'),only=process.argv.slice(2).filter(a=>!a.startsWith('-'));process.argv.length=2;
const {sea,load,charge,GO,IDLE,KINDS,CAST,ROW,AROW}=require('./under-bump.cjs'),{HERE,BROW}=load('lib/under/life/body.ts');
const TAU=Math.PI*2,wrap=a=>a-TAU*Math.round(a/TAU),LONG=!!process.env.LONG;let bad=0;const ok=(n,f)=>{try{const m=f();console.log('ok   '+n+(m?'\n     '+m:''));}catch(e){bad++;console.log('BAD  '+n+'\n     '+String(e.message).split('\n').slice(0,14).join('\n     '));}};
/** What happens round it. On rails (`hang`, `loop`, `ring`) nothing stops you: there you are never led through one, that is what the bumps are for. */
const STATES={alone:{far:1},floor:{far:1,y:-8.2},top:{far:1,y:-1.3},beside:{hang:[3,0,2]},topside:{hang:[2,0,2],y:-1.3},slow:{loop:2.2},fast:{loop:4.3},past:{loop:12},round:{ring:[7,.55]},bump:{bump:1},on:{bump:1,on:1},ball:{ball:1}},PLAYED=['bump','on','ball'];
function film(kind,state,seed,fps,secs,each){const o=STATES[state],dt=1/fps,w=sea(kind,{seed,y:o.y??-5}),S=w.S,rows=new Map();let t=0,next=2,before=null,/** What the skins shoved it by before it was drawn (`held`: you were pressed against it). */early=null;
 const put=(x,y,z,yaw,v=0)=>{S.x=x;S.y=y;S.z=z;S.yaw=yaw;S.vx=Math.sin(yaw)*v;S.vz=Math.cos(yaw)*v;S.speed=v;w.H.x=x;w.H.y=y;w.H.z=z;w.H.yaw=yaw;};
 if(o.far)put(900,-5,900,0);else if(o.hang)put(o.hang[0],(o.y??-5)+o.hang[1],o.hang[2],0);else if(o.bump)w.rest(1.5);else put(0,-5,-8,0);
 {const real=w.bumps.settle.bind(w.bumps);w.bumps.settle=()=>{before=Float32Array.from(w.M());real();};const hold=w.bumps.held.bind(w.bumps);w.bumps.held=()=>{const act=Float64Array.from(w.K.act);hold();early=[];for(let k=0;k<w.K.n;k++){const r=k*ROW,a=k*AROW;early[k]=Math.hypot(w.K.row[r],w.K.row[r+1],w.K.row[r+2])+Math.hypot(...[1,2,3].map(i=>w.K.act[a+i]-act[a+i]));}};}
 if(o.bump)try{charge(w,'swim',5);}catch{}
 for(let f=0;f<secs*fps;f++){t+=dt;
  if(o.bump){if(w.told.length&&w.aim>=0)w.aim=-1;w.step(dt,o.on||w.aim>=0?GO:IDLE);if(w.told.length&&t>next+12&&!o.on){next=t;w.told.length=0;try{charge(w,'swim',5);}catch{}}}
  else{if(o.loop){/* a long loop with round ends */const L=56,r=4.5,all=2*L+TAU*r,q=(t*o.loop)%all,v=o.loop;if(q<L)put(0,-5,-28+q,0,v);else if(q<L+Math.PI*r){const a=(q-L)/r;put(r-r*Math.cos(a),-5,28+r*Math.sin(a),a,v);}else if(q<2*L+Math.PI*r)put(2*r,-5,28-(q-L-Math.PI*r),Math.PI,v);else{const a=(q-2*L-Math.PI*r)/r;put(r+r*Math.cos(a),-5,-28-r*Math.sin(a),Math.PI+a,v);}}
   if(o.ring){const a=t*o.ring[1],r=o.ring[0];put(Math.cos(a)*r,-5,Math.sin(a)*r,-a,r*o.ring[1]);}
   w.U.uTime.value+=dt;w.bumps.held();if(o.far)w.U.uCam.value.set(0,(o.y??-5)+12,0);else w.U.uCam.value.set(S.x-Math.sin(S.yaw)*5,S.y+1.1,S.z-Math.cos(S.yaw)*5);w.live(dt);w.bumps.look();w.bumps.settle();
   if(o.ball&&t>next){next=t+9;const m=w.M(),j=w.at()*16;w.bumps.sweep(.2,m[j+12],m[j+13]+1.2,m[j+14]-1.2,m[j+12],m[j+13],m[j+14]);w.bumps.knock('ball',0,-.7,.7,.6,1.2);}}
  const m=w.M(),g=w.mesh.geometry.attributes;for(let i=0;i<w.mesh.count;i++){const who=w.mesh.who[i];if(who<0)continue;const j=i*16;let l=rows.get(who);if(!l)rows.set(who,l=[]);const s=Math.hypot(m[j+8],m[j+9],m[j+10])||1,h=Math.hypot(m[j+4],m[j+5],m[j+6])||1,R=w.K.row,r=who*ROW;
   l.push({t,p:[m[j+12],m[j+13],m[j+14]],n:[m[j+8]/s,m[j+9]/s,m[j+10]/s],u:[m[j+4]/h,m[j+5]/h,m[j+6]/h],q:g.iA.array[i*4],a:g.iA.array[i*4+1],b:g.iB.array[i*4],mode:w.K.act[who*AROW],on:w.mesh.visible,/* so close to you that the water before you shoves it (act.ts, who does not play) */wash:w.K.trait?.t!=='play'&&Math.hypot(m[j+12]-HERE[0],m[j+13]-HERE[1],m[j+14]-HERE[2])<HERE[9]*.72+w.K.swim.r*.42+.5,push:Math.hypot(m[j+12]-before[j+12],m[j+13]-before[j+13],m[j+14]-before[j+14])+(early?.[who]??0),shove:Math.hypot(R[r+3],R[r+4],R[r+5])+Math.hypot(R[r],R[r+1],R[r+2])*2});}each?.(t,w,before);}
 return{rows,w};}
/** The worst of one animal's film; `own` = it swims by itself, `play` = it answers a touch or a ball. */
function judge(l,dt,cruise,out){const V=[],n=l.length;for(let i=1;i<n;i++)V.push([0,1,2].map(k=>(l[i].p[k]-l[i-1].p[k])/dt));
 const put=(k,v,i)=>{const o=out[k]??={v:0,t:0,n:0};if(v>o.v){o.v=v;o.t=l[i].t;}o.n++;};
 for(let i=2;i<n;i++){const a=l[i-1],b=l[i],z=l[i-2];if(!a.on||!b.on||!z.on)continue;/* shoved by a skin now or a moment ago */let touched=false;for(let g=Math.max(0,i-4);g<=Math.min(n-1,i+2)&&!touched;g++)touched=l[g].push>.0005||l[g].shove>.2||l[g].mode===1/* (touched, and it has not begun its answer: it only rocks) */;out.seen=(out.seen??0)+1;if(touched){out.touched=(out.touched??0)+1;continue;}
  const m=b.mode>1||a.mode>1||z.mode>1?'play ':'own ',v=V[i-1],u=V[i-2],sp=Math.hypot(...v),turn=(p,q)=>Math.abs(p.n[1])>.9||Math.abs(q.n[1])>.9?NaN:wrap(Math.atan2(q.n[0],q.n[2])-Math.atan2(p.n[0],p.n[2]))/dt,y1=turn(a,b),y0=turn(z,a);
  put(m+'jump',Math.hypot(v[0]-u[0],v[1]-u[1],v[2]-u[2])/dt,i);if(!isNaN(y1)){put(m+'turn',Math.abs(y1),i);if(!isNaN(y0))put(m+'swing',Math.abs(y1-y0)/dt,i);}
  /* how the back turned about the nose */const roll=(p,q)=>{const c=q.n,d=p.u[0]*c[0]+p.u[1]*c[1]+p.u[2]*c[2],e=p.u.map((v,k)=>v-d*c[k]),L=Math.hypot(...e)||1,x=e.map(v=>v/L);return Math.atan2((x[1]*q.u[2]-x[2]*q.u[1])*c[0]+(x[2]*q.u[0]-x[0]*q.u[2])*c[1]+(x[0]*q.u[1]-x[1]*q.u[0])*c[2],x[0]*q.u[0]+x[1]*q.u[1]+x[2]*q.u[2])/dt;};put(m+'roll',Math.abs(roll(a,b)),i);
  /* it goes where its nose points: while it swims, not while it hangs there and turns */if(sp>Math.max(.3,cruise*.4)/* (slower than a foot a second is a drift) */&&!b.wash)put(m+'slide',Math.acos(Math.max(-1,Math.min(1,(v[0]*b.n[0]+v[1]*b.n[1]+v[2]*b.n[2])/sp)))*57.3,i);
  const beat=Math.abs(wrap(b.q-a.q))/dt,was=Math.abs(wrap(a.q-z.q))/dt;put('beat',beat,i);put('stroke',Math.abs(b.a-a.a)/dt,i);
  /* its back bends the way it turns */if(!isNaN(y1)&&Math.abs(y1)>.35&&Math.abs(b.b)>.02)(out.bend??=[0,0])[Math.sign(y1)===Math.sign(b.b)?0:1]++;}
 return out;}
/** Who has a body, by its table, and who has none yet (that list may only get shorter). */
/** Whole turns of its own about its nose, on purpose (rad/s). */const SPINS={'sea-lion':8};const own=[],none=[];for(const k of KINDS){if(k==='eel')continue;const w=sea(k,{});(w.K?.swim?own:none).push(k);}
const kinds=own.filter(k=>!only.length||only.some(o=>k===o));
module.exports={film,judge,own,none,STATES};if(require.main===module){
ok('who swims by the shared body',()=>{for(const k of ['dolphin','orca','manatee','sea-lion'])assert(own.includes(k),k+' has none');return own.length+' of '+(own.length+none.length)+' kinds: '+own.join(', ');});
const secs=LONG?600:60;for(const fps of [60,20])for(const kind of kinds){const t=sea(kind,{}).K.swim,big=t.r>1.5;ok(kind+', '+fps+' pictures a second: no jump in its speed, no jerk in its turn, nose first, one steady beat, in '+Object.keys(STATES).length+' states'+(LONG?' of ten minutes':''),()=>{
 const wrong=[],all={};for(const st of Object.keys(STATES)){const out={};for(const seed of [3,7]){const {rows}=film(kind,st,seed,fps,secs/(fps===20?2:1));for(const l of rows.values())judge(l,1/fps,t.cruise,out);}
  /* what a body like that can do (its table), and a little for the picture it is measured in */const push=t.push,LIM={'own jump':Math.max(4,push*2.6),'own turn':t.turn*1.04+.02,'own swing':t.turn*8,'own slide':fps===20?34:30,'play jump':Math.max(20,push*6.4),'play turn':t.turn*3.1,'play swing':t.turn*22,'play slide':fps===20?62:52,'own roll':SPINS[kind]??5.2,'play roll':17,beat:(t.beat??16)*1.02+.1,stroke:9};
  for(const [k,lim] of Object.entries(LIM)){const o=out[k];if(!o)continue;if(!(all[k]?.v>=o.v))all[k]={...o,st};if(o.v>lim)wrong.push(st+': '+k+' '+o.v.toFixed(1)+' (at most '+lim.toFixed(1)+') at '+o.t.toFixed(2)+' s');}
  if(out.bend&&out.bend[1]>(out.bend[0]+out.bend[1])*.12)wrong.push(st+': its back bends to the outside of its turn in '+(out.bend[1]/(out.bend[0]+out.bend[1])*100).toFixed(0)+' % of the pictures');
  if(!PLAYED.includes(st)&&(out.touched??0)>out.seen*.12)wrong.push(st+': something shoves it in '+(out.touched/out.seen*100).toFixed(0)+' % of the pictures');}
 assert(!wrong.length,wrong.length+' faults\n'+wrong.join('\n'));return Object.entries(all).map(([k,o])=>k+' '+o.v.toFixed(o.v<10?1:0)).join(', ');});}
console.log(bad?bad+' failed':'under-fluid: all ok');process.exit(bad?1:0);}
