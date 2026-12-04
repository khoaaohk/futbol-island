/** moves-on-main3 (Dec 4 2026): the skill-move library's bean work (form look, thicker limbs, limb seating, body-mechanics batches
 *  A / B, motion maths phase 1) is ON by default only on the library's pages and its labs. The GAME keeps the bean exactly as main
 *  ships it, so no per-frame cost is added to the phones' optimisation numbers. Each switch's URL flag (`?form=1`, `?motion=1`,
 *  `?math=1`) turns it on anywhere; `=0` turns it off. */
export const LIBRARY_LOOK_PATHS=/^(\/es)?\/learn\/soccer-skill-moves(\/|$)|^\/(form|skill)-lab(\/|$)/;
export function libraryLookDefault(flag:string):boolean{
 try{
  if(typeof location==='undefined')return libraryLookNode;
  const v=typeof URLSearchParams!=='undefined'?new URLSearchParams(location.search).get(flag):null;
  return v==='1'||(v!=='0'&&LIBRARY_LOOK_PATHS.test(location.pathname));
 }catch{return false;}
}
/** Outside a browser (node tests, the gate) the library defaults stay ON, as every moves test was written against them. */
export let libraryLookNode=true;
