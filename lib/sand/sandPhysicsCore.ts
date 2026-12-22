/**
 * SAND-5 (Dec 21 2026, `lag_sand`): everything of the new sand + water simulation that needs no GPU: the untouched beach, the surf
 * (waves that never repeat), stroke resampling, the active-tile bookkeeping, the save format (and today's), camera rays against the
 * height copy. PURE: tests/sand-physics.cjs runs it in Node. The simulation itself is lib/sand/sandPhysics.ts.
 *
 * Football purpose (AGENTS.md): unchanged from the sandcastle: the castle is the defence, the sea the attack; waves of different size
 * and pace are the attacks a back line has to read.
 *
 * Metres, seconds. x along the shore, z inland, y up. The sea at rest is SEA; the beach rises BEACH_SLOPE a metre.
 */
export type SandArea={/** sea side, left corner */x0:number;z0:number;/** along the shore, inland */w:number;d:number};
export const PHYS_SEA=-.2,PHYS_LOW=-.5,PHYS_SLOPE=.1,/** the sea floor flattens out here: it caps the wave speed, so the number of sub-steps */FLOOR=-.85;
/** SAND-9: the slope eases into a nearly level back beach from BERM_Z on (as real beaches do, and as the island's own flat beach): the whole
 * back is one step a full wave can flood, and the plot meets the island without a ledge. */
export const BERM_Z=7,BERM_RUN=2.2,BERM_SLOPE=.026;
export const beachRise=(z:number)=>z<=BERM_Z?PHYS_LOW+z*PHYS_SLOPE:PHYS_LOW+BERM_Z*PHYS_SLOPE+BERM_SLOPE*(z-BERM_Z)+(PHYS_SLOPE-BERM_SLOPE)*BERM_RUN*(1-Math.exp(-(z-BERM_Z)/BERM_RUN));
/** SAND-14 (Dec 21 2026; owner: "make each sand castle place different"): a beach's own coast, as numbers on its spot (sandSpots.ts). All of it dies out
 * along the shore and inland, so the castle's ground, the flood of a full wave and the join to the island stay what they were. */
export type Shore={/** the coast line leaves the straight: metres (+ = inland, a bay; - = out to sea, a point), at x, half width */lobes?:readonly (readonly [number,number,number])[];
 /** metres a metre along the shore: the coast runs at a slant */tilt?:number;/** the small bars and cusps: another place of the same pattern (m), and how strong (1 = as ever) */shift?:number;cusps?:number;
 /** the slope at the water line over the usual .1: + = a steep bank, - = a flat */face?:number;/** how deep the sea floor flattens out (m under the sea at rest, .65 = as ever) */deep?:number};
export const PLAIN:readonly number[]=[0,0,0,0,0,0,0,0,0,0,0,0];
/** ... packed for the shaders (three vec4; all noughts = the plain beach) */
export function packShore(s?:Shore):readonly number[]{if(!s)return PLAIN;const l=s.lobes??[],k=(i:number)=>l[i]?[l[i][0],l[i][1],1/l[i][2]]:[0,0,0];return [...k(0),s.tilt??0,...k(1),s.shift??0,(s.cusps??1)-1,s.face??0,PHYS_SEA-FLOOR-(s.deep??PHYS_SEA-FLOOR),0];}
/** How a beach's sea moves (sandSea.ts): times its waves' height over the smallest, their length in time, the gaps between them, their slant. */
export type SeaFeel={height:number;long:number;gap:number;slant:number};
export const FEEL:SeaFeel={height:1,long:1,gap:1,slant:1};
/** The beach that is open. One castle view runs at a time; it says which when it opens and puts the plain one back when it closes. */
let open:readonly number[]=PLAIN,sea:SeaFeel=FEEL;
export function openShore(s?:{shore?:Shore;feel?:Partial<SeaFeel>}|null){open=packShore(s?.shore);sea={...FEEL,...s?.feel};return open;}
export const openFeel=()=>sea;
/** The untouched beach. One formula, twice (JS here, GLSL in PHYS_GROUND_GLSL): keep them in step (the browser test compares them).
 * Slope + bars and cusps, so fronts bend, run-ups end in scallops and the backwash gathers into streams. */
export const sandGround=(x:number,z:number)=>shoreGround(open,x,z);
/** metres the coast lies further inland (+) or out (-) at x */
export function coastAt(S:readonly number[],x:number){const a=(x-S[1])*S[2],b=(x-S[5])*S[6],c=x-8;return S[0]*Math.exp(-a*a)+S[4]*Math.exp(-b*b)+S[3]*c*Math.exp(-c*c/121);}
export function shoreGround(S:readonly number[],x0:number,z0:number){
 const q=Math.max(0,Math.min(1,(z0-4)/7)),z=z0-coastAt(S,x0)*(1-q*q*(3-2*q)),x=x0+S[7],t=z-3,floor=FLOOR+S[10];
 const s=beachRise(z)+S[9]*(t>0?t*Math.exp(-t/1.5):t),k=.09,a=s-floor,base=floor+.5*(a+Math.sqrt(a*a+k*k));
 const bar=Math.exp(-((z-1.2)*(z-1.2))/6);
 return base+(1+S[8])*(.030*Math.sin(x*1.05+Math.sin(z*.55)*1.1+.6)*Math.sin(z*.62+1.1)+.016*Math.sin(x*1.9+Math.sin(z*.8)*1.3)*Math.sin(z*1.4+.7)
  +.011*Math.sin(x*.73+z*1.1+1.7)+.006*Math.sin(x*3.7-z*2.3)+bar*.05*Math.sin(x*.62+2.1));}
/** SAND-13: a sandbar: a low crest along BAR_Z, the beach falls to a sea on BOTH sides (plot z -2 .. 21), saddles about 7 m left and right of
 * the middle where water washes over first. The same two copies: JS here, `BAR` in the GLSL. */
export const BAR_Z=9.5,BAR_TOP=.15,BAR_ROUND=1.7,/** both water lines (m from the crest) */BAR_HALF=4.9;
export function barGround(x:number,z:number){const u=z-BAR_Z,s=BAR_TOP-PHYS_SLOPE*(Math.sqrt(u*u+BAR_ROUND*BAR_ROUND)-BAR_ROUND),k=.09,a=s-FLOOR,base=FLOOR+.5*(a+Math.sqrt(a*a+k*k)),e=Math.abs(u)-8.3;
 return base+.045*Math.cos((x-8)*.45)*Math.exp(-u*u/12)+.020*Math.sin(x*1.05+Math.sin(z*.55)*1.1+.6)*Math.sin(z*.62+1.1)+.012*Math.sin(x*1.9+Math.sin(z*.8)*1.3)*Math.sin(z*1.4+.7)
  +.010*Math.sin(x*.73+z*1.1+1.7)+.005*Math.sin(x*3.7-z*2.3)+.05*Math.exp(-e*e/6)*Math.sin(x*.62+2.1+(u>0?2:0));}
export type GroundFn=(x:number,z:number)=>number;
export const PHYS_GROUND_GLSL=/* glsl */`
#ifdef BAR
float sandGround(vec2 p){float x=p.x,z=p.y,u=z-${BAR_Z.toFixed(2)},s=${BAR_TOP}-${PHYS_SLOPE}*(sqrt(u*u+${(BAR_ROUND*BAR_ROUND).toFixed(4)})-${BAR_ROUND}),a=s-(${FLOOR}),base=${FLOOR}+.5*(a+sqrt(a*a+.0081)),e=abs(u)-8.3;
 return base+.045*cos((x-8.)*.45)*exp(-u*u/12.)+.020*sin(x*1.05+sin(z*.55)*1.1+.6)*sin(z*.62+1.1)+.012*sin(x*1.9+sin(z*.8)*1.3)*sin(z*1.4+.7)
  +.010*sin(x*.73+z*1.1+1.7)+.005*sin(x*3.7-z*2.3)+.05*exp(-e*e/6.)*sin(x*.62+2.1+(u>0.?2.:0.));}
#else
uniform vec4 uShore[3];/* SAND-14: this beach's own coast (packShore); all noughts = the plain one */
float sandGround(vec2 p){vec4 A=uShore[0],B=uShore[1],C=uShore[2];float e=(p.x-A.y)*A.z,f=(p.x-B.y)*B.z,c=p.x-8.,x=p.x+B.w,
  z=p.y-(A.x*exp(-e*e)+B.x*exp(-f*f)+A.w*c*exp(-c*c/121.))*(1.-smoothstep(4.,11.,p.y)),t=z-3.,fl=${FLOOR}+C.z;
 float u=max(0.,z-${BERM_Z.toFixed(2)}),s=${PHYS_LOW}+min(z,${BERM_Z.toFixed(2)})*${PHYS_SLOPE}+${BERM_SLOPE}*u+${((PHYS_SLOPE-BERM_SLOPE)*BERM_RUN).toFixed(6)}*(1.-exp(-u/${BERM_RUN}))+C.y*(t>0.?t*exp(-t/1.5):t),a=s-fl,base=fl+.5*(a+sqrt(a*a+.0081));
 float bar=exp(-((z-1.2)*(z-1.2))/6.);
 return base+(1.+C.x)*(.030*sin(x*1.05+sin(z*.55)*1.1+.6)*sin(z*.62+1.1)+.016*sin(x*1.9+sin(z*.8)*1.3)*sin(z*1.4+.7)
  +.011*sin(x*.73+z*1.1+1.7)+.006*sin(x*3.7-z*2.3)+bar*.05*sin(x*.62+2.1));}
#endif
`;

/** SAND-12: how fast packed sand lets go at a place (about .2 .. 2): hand-sized pieces and larger, so a wall gives way in lumps. */
/** SAND-12: where the backwash gathers (0..1): winding rills that run down the beach and meet */
export function rillAt(x:number,up:number){/* SAND-18: a small river tree: `up` = metres above the waterline. Up the beach many thin rills, two and two they join on the way down, all of them winding */
 up+=.4*Math.sin(x*.9+1)+.2*Math.sin(x*2.3);x+=.12*Math.sin(up*2.3+x*.7);if(up<-1.2||up>9)return 0;const h=(l:number,i:number,k:number)=>{let v=Math.imul(l+13,374761393)+Math.imul(i+977,668265263)+Math.imul(k,1274126177)|0;v=Math.imul(v^v>>>13,1274126177);return ((v^v>>>16)>>>0)/4294967296;},
  E=[-1.2,1.5,3.6,5.8,9],S=[3.4,1.7,.85,.85],at=(l:number,i:number)=>(i+.5+.55*(h(Math.min(l,2),i,1)-.5))*S[l],l=up<E[1]?0:up<E[2]?1:up<E[3]?2:3,t=(up-E[l])/(E[l+1]-E[l]),I=Math.floor(x/S[l]);let m=0;
 for(let i=I-2;i<=I+2;i++){if(l>1&&h(2,i,2)>.72)continue;const down=l===1||l===2?at(l-1,Math.floor(i/2)):at(l,i),X=down+(at(l,i)-down)*t*t*(3-2*t)+(.3+.25*h(l,i,3))*S[Math.min(l,2)]**.5*.5*Math.sin(t*(5+3*h(l,i,4))+h(l,i,5)*6.3)*Math.sin(Math.PI*t),
   w=.17-.03*l,e=(x-X)/w;m=Math.max(m,Math.exp(-e*e*1.6)*(l===3?1-t:l===1&&h(2,2*i,2)>.72&&h(2,2*i+1,2)>.72?1-t*t:1));}
 return m;}
/** SAND-18: where a big wave scoops the beach out (0..1 = the bowl): a few wide, shallow hollows, longer along the shore, none alike. Their water stays as pools. */
export function hollowAt(x:number,z:number){const h=(i:number,j:number,k:number)=>{let v=Math.imul(i+91,374761393)+Math.imul(j+57,668265263)+Math.imul(k,1274126177)|0;v=Math.imul(v^v>>>13,1274126177);return ((v^v>>>16)>>>0)/4294967296;},I=Math.floor(x/2.5),J=Math.floor(z/2);let m=0;
 for(let j=J-1;j<=J+1;j++)for(let i=I-1;i<=I+1;i++){if(h(i,j,1)>.2/* SAND-21: few (.55 left 6-7 % of the beach under water): the moat and dug holes are pools too */)continue;const u=x-(i+.2+.6*h(i,j,2))*2.5,v=z-(j+.2+.6*h(i,j,3))*2,a=(h(i,j,4)-.5)*1.4,c=Math.cos(a),s=Math.sin(a),k=1+.22*Math.sin(3*Math.atan2(v,u)+h(i,j,5)*6.3)+.12*Math.sin(5*Math.atan2(v,u)+h(i,j,6)*6.3),
   q=Math.hypot((u*c+v*s)/(.62+.5*h(i,j,7)),(v*c-u*s)/(.4+.3*h(i,j,8)))/k;if(q<1)m=Math.max(m,(1-q*q)*(1-q*q*q*q)*(.7+.3*h(i,j,9)));}
 return m;}
export function lumpAt(x:number,z:number){const fr=(v:number)=>v-Math.floor(v),hash=(a:number,b:number)=>{let u=fr(a*.1031),v=fr(b*.103);const d=u*(v+33.33)+v*(u+33.33);u+=d;v+=d;return fr((u+v)*u);},
  noise=(a:number,b:number)=>{const i=Math.floor(a),j=Math.floor(b);let f=a-i,g=b-j;f=f*f*(3-2*f);g=g*g*(3-2*g);const p=hash(i,j),q=hash(i,j+1);return (p+(hash(i+1,j)-p)*f)*(1-g)+(q+(hash(i+1,j+1)-q)*f)*g;};
 return .2+1.7*Math.pow(noise(x*1.9+7,z*1.9+7),1.6)+.35*noise(x*4.3,z*4.3);}

// ---- the surf
/** One incoming wave, as it enters at the sea edge. `length` / `speed` = how long it keeps pushing (a surge, or a quick slap). */
export type SandWave={/** sim time its crest enters (s) */t0:number;height:number;length:number;speed:number;/** radians off straight-in, + = towards +x */angle:number;/** any number: shapes the crest line */phase:number;/** SAND-13: a sandbar's other sea: it enters at the far edge */side?:0|1};
export const MAX_WAVES=6;
export const waveSpan=(w:SandWave)=>w.length/Math.max(.2,w.speed);
/** Seconds after t0 until the wave has fully passed the sea edge of a plot `width` wide. */
export const waveOver=(w:SandWave,width:number)=>w.t0+waveSpan(w)*2.2+1.5+Math.abs(Math.sin(w.angle))*width/Math.max(.3,w.speed);
export type SurfMood='calm'|'playful'|'rough';
const MOODS:Record<SurfMood,{gap:[number,number];big:number;mid:number;scale:number}>={calm:{gap:[5,9],big:0,mid:.12,scale:.8},playful:{gap:[3,6.5],big:.08,mid:.27,scale:1},rough:{gap:[2.2,4.6],big:.3,mid:.4,scale:1.15}};
/** Endless surf: `fill(now, ahead, out)` adds the waves entering before now + ahead. Same seed = same sea. */
export function createSurf(seed=1,mood:SurfMood='playful'){
 let s=(seed*2654435761)>>>0||1,next=.8,since=0,m=mood;
 const r=()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;},mix=(a:number,b:number)=>a+(b-a)*r();
 function one():SandWave{const M=MOODS[m],k=r();since++;
  // three families: a quick ripple, a rolling wave, a long slow surge; a big one never comes twice in a row
  let height:number,length:number,speed:number;
  if(k<M.big&&since>3){since=0;height=mix(.2,.28);length=mix(4,6);speed=mix(1.2,1.6);}
  else if(k<M.big+M.mid){height=mix(.11,.18);length=mix(2,3.6);speed=mix(1.1,2);}
  else{height=mix(.05,.105);length=mix(1.1,2.6);speed=mix(1.2,2.4);}
  return {t0:next,height:height*M.scale,length,speed,angle:mix(-.3,.3),phase:r()*50};}
 return {fill(now:number,ahead:number,out:SandWave[]){if(next<now-1)next=now+.5;
   while(next<now+ahead){const w=one();out.push(w);const g=MOODS[m].gap;/* sometimes two arrive close together */next+=r()<.22?mix(1.2,2):mix(g[0],g[1])+waveSpan(w)*.4;}},
  setMood(v:SurfMood){m=v;},get next(){return next;}};}

/** The Wave button: strength 0 (a tap) .. 1 (a full hold: floods the whole beach, then drains). Its push starts at once; it adds to the running surf. */
export function waveOf(strength:number,now:number,phase=0):SandWave{const s=Math.max(0,Math.min(1,strength)),span=1.1+2.7*s/* SAND-12: was 3.4: it kept pouring in long after its crest */;return {t0:now+span*.55,height:.07+.745*Math.pow(s,1.4)/* SAND-12: was .8 and longer: it stood 1.3 m deep over the towers and hid what it did */,length:span,speed:1,angle:.12*Math.sin(phase*7.3)*(1-s*.6),phase};}

// ---- tools
export type SandPt=[number,number];
/** Points along a drag at most `step` apart (the last given point always ends it). */
export function resample(pts:readonly SandPt[],step:number):SandPt[]{const out:SandPt[]=[];if(!pts.length)return out;out.push([pts[0][0],pts[0][1]]);
 let acc=0;for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],L=Math.hypot(bx-ax,bz-az);if(L<1e-6)continue;
  let d=step-acc;while(d<L){out.push([ax+(bx-ax)*d/L,az+(bz-az)*d/L]);d+=step;}acc=L-(d-step);}
 const e=pts[pts.length-1],l=out[out.length-1];if(Math.hypot(e[0]-l[0],e[1]-l[1])>1e-4)out.push([e[0],e[1]]);return out;}

// ---- active tiles
export const TILE=32;
/** Which tiles run. A tile lives `ttl` more steps after it was last touched or seen moving; `wet` tiles that sleep still dry, in turns. */
export function createTiles(cols:number,rows:number){
 const nx=Math.ceil(cols/TILE),nz=Math.ceil(rows/TILE),n=nx*nz,ttl=new Int16Array(n),mask=new Uint8Array(n);
 function touch(x0:number,z0:number,x1:number,z1:number,steps:number){const a=Math.max(0,Math.floor(x0/TILE)),b=Math.min(nx-1,Math.floor(x1/TILE)),c=Math.max(0,Math.floor(z0/TILE)),d=Math.min(nz-1,Math.floor(z1/TILE));
  for(let z=c;z<=d;z++)for(let x=a;x<=b;x++){const i=z*nx+x;if(ttl[i]<steps)ttl[i]=steps;}}
 return {nx,nz,n,ttl,mask,touch,
  /** this tile and its 8 neighbours */spread(i:number,steps:number){const x=i%nx,z=(i-x)/nx;for(let c=Math.max(0,z-1);c<=Math.min(nz-1,z+1);c++)for(let a=Math.max(0,x-1);a<=Math.min(nx-1,x+1);a++){const j=c*nx+a;if(ttl[j]<steps)ttl[j]=steps;}},
  all(steps:number){ttl.fill(steps);},
  /** count one step down; returns how many tiles are active */tick(){let k=0;for(let i=0;i<n;i++){mask[i]=ttl[i]>0?1:0;if(mask[i]){k++;ttl[i]--;}}return k;}};}
export type SandTiles=ReturnType<typeof createTiles>;

// ---- save
/** Built height as a byte: today's coding (lib/sand/sandSim.ts encode), so old saves read as they are. FLAT = the untouched beach. */
export const FLAT=73;
export const toByte=(b:number)=>Math.max(0,Math.min(255,Math.round((b+.5)/1.75*255)));
export const fromByte=(v:number)=>v===FLAT?0:v/255*1.75-.5;
const b64=(b:Uint8Array)=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
const unb64=(s:string)=>{const a=atob(s),b=new Uint8Array(a.length);for(let i=0;i<a.length;i++)b[i]=a.charCodeAt(i);return b;};
/** Runs of FLAT and of any other repeated byte: [value, count] behind an escape (a castle is mostly flat beach). */
export function rle(b:Uint8Array):Uint8Array{const out:number[]=[],ESC=255;for(let i=0;i<b.length;){const v=b[i];let k=1;while(i+k<b.length&&b[i+k]===v&&k<65535)k++;
  if(k>3||v===ESC){out.push(ESC,v,k&255,k>>8);}else for(let j=0;j<k;j++)out.push(v);i+=k;}return Uint8Array.from(out);}
export function unrle(b:Uint8Array,n:number):Uint8Array{const out=new Uint8Array(n);let k=0;for(let i=0;i<b.length&&k<n;){if(b[i]===255&&i+3<b.length){const c=b[i+2]|b[i+3]<<8;out.fill(b[i+1],k,Math.min(n,k+c));k+=c;i+=4;}else out[k++]=b[i++];}return out;}
/** v2: a rectangle in metres (so it loads on any screen), 5 cm cells, height bytes + packed bytes (0..15), both run-length coded. */
export type SandSave2={v:2;a:[number,number,number,number];c:number;r:number;h:string;p:string};
export type SandSave1={/** 16 x 12 m plot */c:number;r:number;h:string;t?:number[][];w?:unknown[]};
export type SandField={area:SandArea;cols:number;rows:number;/** built height (m over the beach) */built:Float32Array;pack:Float32Array|null};
/** SAND-12: the same, some rows at a time with a pause between, so storing a castle never holds up a frame */
export async function encodeSaveSlow(f:SandField,cell:number,pause:()=>Promise<void>):Promise<SandSave2>{const it=encodeRows(f,cell);for(;;){const r=it.next();if(r.done)return r.value;await pause();}}
export function encodeSave(f:SandField,cell=.05):SandSave2{const it=encodeRows(f,cell);for(;;){const r=it.next();if(r.done)return r.value;}}
function* encodeRows(f:SandField,cell:number):Generator<undefined,SandSave2>{
 const c=Math.max(1,Math.round(f.area.w/cell)),r=Math.max(1,Math.round(f.area.d/cell)),h=new Uint8Array(c*r),p=new Uint8Array(c*r);
 for(let z=0;z<r;z++){if(z&&z%80===0)yield;for(let x=0;x<c;x++){const i=z*c+x,u=(x+.5)/c*f.cols-.5,v=(z+.5)/r*f.rows-.5;h[i]=toByte(bilinear(f.built,f.cols,f.rows,u,v));p[i]=f.pack?Math.round(bilinear(f.pack,f.cols,f.rows,u,v)*15):7;}}
 yield;return {v:2,a:[f.area.x0,f.area.z0,f.area.w,f.area.d],c,r,h:b64(rle(h)),p:b64(rle(p))};}
export function decodeSave(s:SandSave2|SandSave1):SandField|null{
 if(!s||typeof s.h!=='string'||!(s.c>0&&s.r>0&&s.c*s.r<=4e6))return null;const n=s.c*s.r;
 try{if('v' in s){if(s.v!==2||!Array.isArray(s.a)||s.a.length!==4||!s.a.every(Number.isFinite))return null;const b=unrle(unb64(s.h),n),q=unrle(unb64(s.p),n);
   return {area:{x0:s.a[0],z0:s.a[1],w:s.a[2],d:s.a[3]},cols:s.c,rows:s.r,built:Float32Array.from(b,fromByte),pack:Float32Array.from(q,v=>v/15)};}
  const b=unb64(s.h);if(b.length!==n)return null;return {area:{x0:0,z0:0,w:16,d:12},cols:s.c,rows:s.r,built:Float32Array.from(b,fromByte),pack:null};}catch{return null;}}
export function bilinear(a:ArrayLike<number>,cols:number,rows:number,u:number,v:number,stride=1,off=0){
 const x=Math.max(0,Math.min(cols-1,u)),z=Math.max(0,Math.min(rows-1,v)),i=Math.min(cols-1,Math.floor(x)),j=Math.min(rows-1,Math.floor(z)),fx=x-i,fz=z-j,i1=Math.min(cols-1,i+1),j1=Math.min(rows-1,j+1),
  g=(X:number,Z:number)=>a[(Z*cols+X)*stride+off];return (g(i,j)*(1-fx)+g(i1,j)*fx)*(1-fz)+(g(i,j1)*(1-fx)+g(i1,j1)*fx)*fz;}

// ---- picking
/** Where a ray (plot space) meets the sand: null = it misses the area. */
export function rayHit(height:(x:number,z:number)=>number,area:SandArea,o:readonly [number,number,number],d:readonly [number,number,number],step=.12):SandPt|null{
 if(d[1]>-1e-4)return null;const top=2.2,low=-1.4;let t=Math.max(0,(top-o[1])/d[1]),p=t;const end=(low-o[1])/d[1];
 for(;t<=end;p=t,t+=step){if(o[1]+d[1]*t<=height(o[0]+d[0]*t,o[2]+d[2]*t)){let a=p,b=t;for(let k=0;k<8;k++){const m=(a+b)/2;if(o[1]+d[1]*m<=height(o[0]+d[0]*m,o[2]+d[2]*m))b=m;else a=m;}
   const x=o[0]+d[0]*b,z=o[2]+d[2]*b;return x>=area.x0&&x<=area.x0+area.w&&z>=area.z0&&z<=area.z0+area.d?[x,z]:null;}}return null;}

// ---- size
export type SandTier='wide'|'phone'|'light';
/** Cell size for a view: 4 cm on desktops, 5 cm on strong phones, 8 cm on weak ones; never over the cell cap (it grows the cell instead). */
export function cellFor(area:SandArea,tier:SandTier){const want=tier==='wide'?.04:tier==='phone'?.05:.08,cap=tier==='wide'?280000:tier==='phone'?90000:32000;return Math.max(want,Math.sqrt(area.w*area.d/cap));}
