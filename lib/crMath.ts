// @ts-nocheck: a verbatim port of scripts/crMath.cjs (same code; tests/prebuilt-exact.cjs runs Chrome's recorded values against both).
// Client use (Nov 30 2026, integration lane 2): world.ts installs it on Math ONLY around each builder slice of an image-mode build
// (?prebuilt=1), so every engine (JavaScriptCore on the iPhone too) builds exactly the baked island. Never for ?prebuilt=0 / the game loop.
// Correctly rounded Math functions in plain JS (Nov 30 2026, prebuilt island "exact" lane).
// WHY: the island's geometry calls Math.sin / cos / atan2 / exp / … millions of times (sin-hash scatter: fract(sin(x)·43758)
// amplifies a last-bit difference into a different tree lean, a moved bollard, a missing kerb piece). Chrome (V8 in Chrome 158,
// measured Nov 30 2026) returns the CORRECTLY ROUNDED result for these functions; Node 20 / 22 / 25 still use fdlibm, which is off
// by one ulp in ~2% of calls (atan2 ~17%). So the Node bake built a slightly different island from the one Chrome builds.
// The bake installs these functions while it builds (scripts/worldSandbox.cjs), so Node returns exactly Chrome's numbers.
// Method: double-double arithmetic (~106 bits) for the value, then rounding to the nearest double; a result too close to a
// rounding midpoint to decide (probability ~2^-45 per call) falls back to the native value and is counted (stats.ambiguous).

const f64=new Float64Array(1),u32=new Uint32Array(f64.buffer);// little-endian: u32[1] = high word
function nextUp(x){f64[0]=x;if(x>=0){u32[0]=u32[0]+1;if(u32[0]===0)u32[1]=u32[1]+1;}else{if(u32[0]===0)u32[1]=u32[1]-1;u32[0]=u32[0]-1;}return f64[0];}
function nextDown(x){return -nextUp(-x);}
// ---- double-double primitives (a = [hi, lo]) ----
function twoSum(a,b){const s=a+b,bb=s-a;return [s,(a-(s-bb))+(b-bb)];}
function qts(a,b){const s=a+b;return [s,b-(s-a)];}
const SPLIT=134217729;
function twoProd(a,b){const p=a*b;let t=SPLIT*a;const ah=t-(t-a),al=a-ah;t=SPLIT*b;const bh=t-(t-b),bl=b-bh;return [p,((ah*bh-p)+ah*bl+al*bh)+al*bl];}
function add(a,b){let [s,e]=twoSum(a[0],b[0]);const [t,f]=twoSum(a[1],b[1]);e+=t;[s,e]=qts(s,e);e+=f;return qts(s,e);}
function add1(a,b){let [s,e]=twoSum(a[0],b);e+=a[1];return qts(s,e);}
function mul(a,b){let [p,e]=twoProd(a[0],b[0]);e+=a[0]*b[1]+a[1]*b[0];return qts(p,e);}
function mul1(a,b){let [p,e]=twoProd(a[0],b);e+=a[1]*b;return qts(p,e);}
function neg(a){return [-a[0],-a[1]];}
function div(a,b){const q1=a[0]/b[0];let r=add(a,neg(mul1(b,q1)));const q2=r[0]/b[0];r=add(r,neg(mul1(b,q2)));const q3=r[0]/b[0];let q=qts(q1,q2);return add1(q,q3);}
function sqrtdd(a){if(a[0]<=0)return [0,0];const x=Math.sqrt(a[0]);const [p,e]=twoProd(x,x);const r=((a[0]-p)-e+a[1])/(2*x);return qts(x,r);}
// ---- constants from BigInt fixed point (F fractional bits) ----
const F=360n,ONE=1n<<F;
const blen=n=>(n<0n?-n:n).toString(2).length;
function top64(n){/* n ~ m * 2^s with m < 2^64 (truncated), as [Number(m), s] */const s=Math.max(0,blen(n)-64);return [n>>BigInt(s),s];}
function bigToDD(n){const [m,s]=top64(n);const hi=Number(m)*2**(s-Number(F));const rem=n-(BigInt(Number(m))<<BigInt(s));const [m2,s2]=top64(rem);return qts(hi,Number(m2)*2**(s2-Number(F)));}
function bigAtanInv(k){/* atan(1/k) */const kk=BigInt(k),k2=kk*kk;let t=ONE/kk,s=0n,i=1n,sg=1n;while(t>0n){s+=sg*(t/i);t/=k2;i+=2n;sg=-sg;}return s;}
const PI_B=4n*(4n*bigAtanInv(5)-bigAtanInv(239));
const LN2_B=(()=>{/* ln2 = sum 1/(k 2^k) */let s=0n;for(let k=1n;k<400n;k++)s+=ONE/(k<<k);return s;})();
// pi/2 and ln2 in 30-bit pieces (k * piece is exact for k < 2^23)
function pieces(b,n){const out=[];let rest=b;for(let i=0;i<n;i++){let lead=rest;let e=0n;while((lead>>e)>=(1n<<30n))e++;const top=(lead>>e)<<e;out.push(Number(top)*2**-Number(F));rest-=top;if(rest<=0n)break;}return out;}
const PIO2P=pieces(PI_B/2n,8),LN2P=pieces(LN2_B,7);
const PI_DD=bigToDD(PI_B),PIO2_DD=bigToDD(PI_B/2n),PIO4_DD=bigToDD(PI_B/4n),LN2_DD=bigToDD(LN2_B);
// 1/n! for Taylor series
const INVF=[];{let f=1n;for(let n=0;n<40;n++){if(n>0)f*=BigInt(n);INVF.push(bigToDD(ONE/f));}}
// atan(j/8), j = 0..8
const ATAN_T=[];for(let j=0;j<=8;j++){/* atan(j/8) via atan(x) = 2 atan(x / (1 + sqrt(1 + x^2))) in dd from a series on a small arg */ATAN_T.push(null);}
// ---- rounding of a dd result ----
const stats={calls:0,ambiguous:0,big:0};
function round(r,fallback){const H=r[0],L=r[1];if(!isFinite(H)||H===0)return H;const up=nextUp(H),dn=nextDown(H),tol=Math.abs(H)*2**-98;
 if(L>0){if((up-H)/2-L<tol){stats.ambiguous++;return fallback();}}else if(L<0){if((H-dn)/2+L<tol){stats.ambiguous++;return fallback();}}else{/* exact */}
 return H;}
// ---- kernels on |r| <= ~0.8 (dd) ----
// prebuilt-2 (Nov 30): sinK / cosK with the double-double steps written out on scalars (the SAME operations in the same order as
// mul / add above, so bit-identical results) instead of a fresh [hi, lo] array per step: the series is 15 mul + 15 add per call and the
// arrays were most of the image-mode build's crMath cost (sin: 2.8 M calls per island).
let SH=0,SL=0;
function mulS(a0,a1,b0,b1){const p=a0*b0;let t=SPLIT*a0;const ah=t-(t-a0),al=a0-ah;t=SPLIT*b0;const bh=t-(t-b0),bl=b0-bh;let e=((ah*bh-p)+ah*bl+al*bh)+al*bl;e+=a0*b1+a1*b0;const s=p+e;SH=s;SL=e-(s-p);}
function addS(a0,a1,b0,b1){let s=a0+b0;const bb=s-a0;let e=(a0-(s-bb))+(b0-bb);const t=a1+b1,bt=t-a1,f=(a1-(t-bt))+(b1-bt);e+=t;let s2=s+e;e=e-(s2-s);s=s2;e+=f;s2=s+e;SH=s2;SL=e-(s2-s);}
function sinK(r){mulS(r[0],r[1],r[0],r[1]);const q0=SH,q1=SL;let h=INVF[29][0],l=INVF[29][1];
 for(let n=27;n>=1;n-=2){mulS(h,l,q0,q1);const c=INVF[n];if(n%4===1)addS(c[0],c[1],SH,SL);else addS(-c[0],-c[1],SH,SL);h=SH;l=SL;}
 mulS(h,l,r[0],r[1]);return [SH,SL];}
// careful: series sin = r - r^3/3! + r^5/5! ...; Horner coefficient sign by n: n=1 +, 3 -, 5 +, ... (n%4===1 -> +)
function cosK(r){mulS(r[0],r[1],r[0],r[1]);const q0=SH,q1=SL;let h=-INVF[30][0],l=-INVF[30][1];
 for(let n=28;n>=0;n-=2){mulS(h,l,q0,q1);const c=INVF[n];if(n%4===0)addS(c[0],c[1],SH,SL);else addS(-c[0],-c[1],SH,SL);h=SH;l=SL;}
 return [h,l];}
function expK(r){/* |r| <= 0.35: Taylor */let s=INVF[27];for(let n=26;n>=0;n--){s=mul(s,r);s=add(INVF[n],s);}return s;}
// ---- argument reduction for sin/cos: x = k pi/2 + r ----
// |x| >= 2^22: exact reduction with BigInt (x = M * 2^E, pi/2 to 360 bits; good to |x| < 2^200)
function reduceBig(x){f64[0]=Math.abs(x);const hw=u32[1],e=((hw>>>20)&2047)-1075,M=(BigInt(hw&0xfffff|0x100000)<<32n)|BigInt(u32[0]);
 const X=M<<BigInt(e+Number(F)),P=PI_B/2n;let k=X/P;if((X-k*P)*2n>P)k+=1n;const R=X-k*P;let r=bigToDD(R);let q=Number(k%4n);if(x<0){r=neg(r);q=(4-q)%4;}return {k:q,r};}
function reduce(x){const k=Math.round(x*0.6366197723675814);let r=twoSum(x,-k*PIO2P[0]);for(let i=1;i<PIO2P.length;i++)r=add1(r,-k*PIO2P[i]);return {k,r};}
function trig(x,which,native){stats.calls++;if(!isFinite(x)||x===0)return native(x);if(Math.abs(x)>=2**200){stats.big++;return native(x);}
 const {k,r}=Math.abs(x)>=4194304?reduceBig(x):reduce(x),q=((k%4)+4)%4;let v;
 if(which===0)v=q===0?sinK(r):q===1?cosK(r):q===2?neg(sinK(r)):neg(cosK(r));
 else if(which===1)v=q===0?cosK(r):q===1?neg(sinK(r)):q===2?neg(cosK(r)):sinK(r);
 else{const s=sinK(r),c=cosK(r);v=(q&1)?neg(div(c,s)):div(s,c);}
 return round(v,()=>native(x));}
function expdd(x){/* x dd, |x| < 709 */const k=Math.round(x[0]/0.6931471805599453);let r=add(x,[-k*LN2P[0],0]);for(let i=1;i<LN2P.length;i++)r=add1(r,-k*LN2P[i]);
 // halve twice for faster convergence, square back
 r=[r[0]/4,r[1]/4];let e=expK(r);e=mul(e,e);e=mul(e,e);return {e,k};}
function scale(d,k){/* d * 2^k, k may be large */let a=d[0],b=d[1];while(k>1000){a*=2**1000;b*=2**1000;k-=1000;}while(k<-1000){a*=2**-1000;b*=2**-1000;k+=1000;}const s=2**k;return [a*s,b*s];}
function exp(x,native){stats.calls++;if(!isFinite(x)||x===0||x>709||x<-708)return native(x);const {e,k}=expdd([x,0]);return round(scale(e,k),()=>native(x));}
function logdd(x){/* x > 0 double: Newton from the native log: l = l0 + (x e^-l0 - 1) - (..)^2/2 */const l0=ORIG.log(x);const {e,k}=expdd([-l0,0]);const u=add1(mul1(scale(e,k),x),-1);const u2=mul(u,u);return add(add1(u,l0),[-u2[0]/2,-u2[1]/2]);}
function log(x,native){stats.calls++;if(!(x>0)||!isFinite(x)||x===1||x<2.2250738585072014e-308)return native(x);return round(logdd(x),()=>native(x));}
// atan of a dd y/x ratio t (any sign): reduce |t| > 1 by pi/2 - atan(1/t); then t' = (t - c)/(1 + t c) with c = j/8 (exact),
// atan(c) from the dd table, series on |t'| <= 1/16.
const ATAN_C=[];for(let n=1;n<=41;n+=2){const c=div([1,0],[n,0]);ATAN_C[n]=((n-1)/2)%2?neg(c):c;}
function atanSeries(t){const t2=mul(t,t);let s=ATAN_C[41];for(let n=39;n>=1;n-=2){s=mul(s,t2);s=add(ATAN_C[n],s);}return mul(s,t);}
// the series coefficients alternate: t - t^3/3 + t^5/5 ...; Horner over t^2 with c_n = (-1)^((n-1)/2) / n (s seeded with c_41 sign +)
function atanSmallBig(j){/* atan(j/8) to dd via series after two half-angle steps, computed once */let t=[j/8,0];for(let h=0;h<3;h++)t=div(t,add1(sqrtdd(add1(mul(t,t),1)),1));const a=atanSeries(t);return [a[0]*8,a[1]*8];}
for(let j=0;j<=8;j++)ATAN_T[j]=j===0?[0,0]:atanSmallBig(j);
function atanPos(t){/* t dd >= 0 */let inv=false;if(t[0]>1){t=div([1,0],t);inv=true;}const j=Math.round(t[0]*8);const c=j/8;let a;
 if(j===0)a=atanSeries(t);else{const u=div(add1(t,-c),add1(mul1(t,c),1));a=add(ATAN_T[j],atanSeries(u));}
 return inv?add(PIO2_DD,neg(a)):a;}
function atanDD(t){return t[0]<0?neg(atanPos(neg(t))):atanPos(t);}
function atan(x,native){stats.calls++;if(!isFinite(x)||x===0||Math.abs(x)>1e300||Math.abs(x)<1e-300)return native(x);return round(atanDD([x,0]),()=>native(x));}
function atan2(y,x,native){stats.calls++;if(!isFinite(y)||!isFinite(x)||y===0||x===0)return native(y,x);const ay=Math.abs(y),ax=Math.abs(x);
 if(ay/ax>1e290||ay/ax<1e-290||ax<1e-290||ay<1e-290||ax>1e290||ay>1e290)return native(y,x);
 let a=atanPos(div([ay,0],[ax,0]));if(x<0)a=add(PI_DD,neg(a));if(y<0)a=neg(a);return round(a,()=>native(y,x));}
function asin(x,native){stats.calls++;if(!(Math.abs(x)<1)||x===0||Math.abs(x)<1e-150)return native(x);const c=sqrtdd(mul(add1([1,0],-x),add1([1,0],x)));
 let a=atanPos(div([Math.abs(x),0],c));if(x<0)a=neg(a);return round(a,()=>native(x));}
function acos(x,native){stats.calls++;if(!(Math.abs(x)<1)||x===0)return native(x);const s=sqrtdd(mul(add1([1,0],-x),add1([1,0],x)));
 let a=atanPos(div(s,[Math.abs(x),0]));if(x<0)a=add(PI_DD,neg(a));return round(a,()=>native(x));}
function cbrt(x,native){stats.calls++;if(!isFinite(x)||x===0||Math.abs(x)<1e-300||Math.abs(x)>1e300)return native(x);const ax=Math.abs(x);let g=[ORIG.cbrt(ax),0];
 for(let i=0;i<2;i++){const g2=mul(g,g);g=add(g,neg(div(add1(mul(g2,g),-ax),mul1(g2,3))));}if(x<0)g=neg(g);return round(g,()=>native(x));}
// pow: Chrome's pow is not correctly rounded (it equals Apple libm's on macOS: ~0.3% of random arguments differ from the correctly
// rounded value); the build's pow calls are three.js's sRGB <-> linear colour conversions and centripetal Catmull-Rom (float32 results),
// where correctly rounded gives Chrome's bytes exactly (measured: 0 chunk differences). Integer exponents too: exact or correctly rounded.
function powCR(x,y,native){stats.calls++;if(!(x>0)||!isFinite(x)||!isFinite(y)||y===0||x===1||y===1)return native(x,y);
 const l=logdd(x),t=mul1(l,y);if(Math.abs(t[0])>708)return native(x,y);const {e,k}=expdd(t);return round(scale(e,k),()=>native(x,y));}
// install / uninstall on a Math object (the bake's realm Math and the vm sandbox's Math both)
const NAMES=['sin','cos','tan','exp','log','atan','atan2','asin','acos','cbrt','pow'];
// prebuilt-2 (Nov 30): MEMOISED. The builders call these with the same arguments again and again (ring segments sin(2 pi i / n), the
// sRGB conversions' pow(x, 2.4), repeated props), and a double-double evaluation costs microseconds; a Map hit is ~50 ns. The functions
// are pure, so the results are bit-for-bit the same. Each table is cleared when it reaches MEMO_MAX entries (bounded memory).
const MEMO_MAX=1<<16;
function memo1(f){let m=new Map();return x=>{x=+x;if(x===0)return f(x);/* Map keys: -0 is 0 */let r=m.get(x);if(r===undefined){r=f(x);if(m.size>=MEMO_MAX)m=new Map();m.set(x,r);}return r;};}
function memo2(f){let m=new Map(),n=0;return (a,b)=>{a=+a;b=+b;if(a===0||b===0)return f(a,b);let row=m.get(a);if(row===undefined){if(n>=MEMO_MAX){m=new Map();n=0;}row=new Map();m.set(a,row);}let r=row.get(b);if(r===undefined){r=f(a,b);row.set(b,r);n++;}return r;};}
function makeFns(N){return {sin:memo1(x=>trig(x,0,N.sin)),cos:memo1(x=>trig(x,1,N.cos)),tan:memo1(x=>trig(x,2,N.tan)),exp:memo1(x=>exp(x,N.exp)),log:memo1(x=>log(x,N.log)),atan:memo1(x=>atan(x,N.atan)),
 atan2:memo2((y,x)=>atan2(y,x,N.atan2)),asin:memo1(x=>asin(x,N.asin)),acos:memo1(x=>acos(x,N.acos)),cbrt:memo1(x=>cbrt(x,N.cbrt)),pow:memo2((x,y)=>powCR(x,y,N.pow))};}
const ORIG={};for(const k of NAMES)ORIG[k]=Math[k];// the engine's own functions, captured at load (fallbacks)
let shared=null;// one set of memo tables for the page (install runs around every builder slice)
function install(M){const saved={};for(const k of NAMES)saved[k]=M[k];const f=shared??=makeFns(ORIG);for(const k of NAMES)M[k]=f[k];return ()=>{for(const k of NAMES)M[k]=saved[k];};}
export {powCR as _powCR,install,makeFns,stats,NAMES};
