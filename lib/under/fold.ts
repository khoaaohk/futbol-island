// Done and Back in the sea's windows go as everywhere in the game (components/DoneButton.tsx; owner, Dec 26 2026: "done btn and back btn
// should animate and shrink like the other btns in the game"): the word fades, the button folds from 76 px to a round 44 with its sign, then
// the window goes. The same times and curves; plain elements, because the sea's page is not React.
const SIGN={done:'m5 12 4 4L19 6',back:'M20 12H5m6-6-6 6 6 6'} as const;
export const FOLD_MS=240;
export const FOLD_CSS=`.ud-done{position:relative;overflow:hidden;justify-self:end;transition:width 220ms cubic-bezier(.22,.7,.3,1),opacity 140ms ease,translate .16s,box-shadow .16s,filter .16s}.ud-done.ub-back{justify-self:start}
.ud-done>span{position:absolute;inset:0;display:grid;place-items:center;transition:opacity 160ms ease;white-space:nowrap}.ud-done>span+span{opacity:0}.ud-done svg{width:22px;height:22px}
.ud-done[data-closing]{width:44px;pointer-events:none}.ud-done[data-closing]>span{opacity:0}.ud-done[data-closing]>span+span{opacity:1;transition-delay:100ms}.ud-done[data-departing]{opacity:0}
@media(prefers-reduced-motion:reduce){.ud-done,.ud-done>span{transition:none}}`;
/** Gives the button its word and its sign; a press folds it, then `go`. `flat` = it is whole again at once (its window opens, or is shut another way). */
export function folds(b:HTMLButtonElement,kind:keyof typeof SIGN,go:()=>void,still:()=>boolean){
 const word=kind==='done'?'Done':'Back';let t:ReturnType<typeof setTimeout>|undefined;
 b.setAttribute('aria-label',word);b.innerHTML=`<span aria-hidden="true">${word}</span><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${SIGN[kind]}"/></svg></span>`;
 const flat=()=>{clearTimeout(t);t=undefined;b.removeAttribute('data-closing');b.removeAttribute('data-departing');};
 b.addEventListener('click',()=>{if(t!==undefined)return;if(still()){go();return;}b.setAttribute('data-closing','');t=setTimeout(()=>{b.setAttribute('data-departing','');go();},FOLD_MS);});
 return flat;}
