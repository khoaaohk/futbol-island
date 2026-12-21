// LIGHT-2 (Dec 20 2026, _recovery-nov20/LIGHT-2.md): round 2 of the low-view character light (lib/graphics/beanLow.ts), DARK until the
// owner compares: `?lag_light2=1` (lib/lagSwitches.ts 'light2'). The lazy camera views hand this look to Town's low-view light setter (beanLow.ts) instead of
// LIGHT-1's BEAN_LOW_LOOK. A = (on, shade-side darkening, warm rim, cool rim), B = (own-hue keep, dark lift luma, key toward the
// shoulder, sun wrap), C = (on, bounce fill, rim widening, face lift), D = (dark-kit floor by the ambient level, -, -, -).
// `&light2v=a0,a1,..,d3` (16 numbers) overrides it for tuning by eye (no rebuild).
export const LIGHT2_LOOK={A:[1,.28,.55,.45],B:[.5,.18,.6,.22],C:[1,.5,.09,.22],D:[.9,0,0,0]};/* tuned by eye on the build (desk, coast kit, plaza / front / night lamp): the middle of three strengths */
type L2={A:number[];B:number[];C:number[];D:number[]};
export function light2Wanted(q=typeof location==='undefined'?'':location.search){try{const p=new URLSearchParams(q);return p.get('lag')!=='0'&&p.get('lag_light2')!=='0';/* REL-14 owner Dec 20: go with the recommendation: on (was ==='1') */}catch{return false;}}
export function light2Look(q=typeof location==='undefined'?'':location.search):L2{
 const L:L2={A:[...LIGHT2_LOOK.A],B:[...LIGHT2_LOOK.B],C:[...LIGHT2_LOOK.C],D:[...LIGHT2_LOOK.D]};
 try{const v=new URLSearchParams(q).get('light2v');if(v){const n=v.split(',').map(Number);if(n.length===16&&n.every(Number.isFinite))for(let i=0;i<16;i++)[L.A,L.B,L.C,L.D][i>>2][i&3]=n[i];}}catch{/* keep the look */}
 L.A[0]=1;L.C[0]=1;return L;}
