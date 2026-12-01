/**
 * Motion maths for the title screen (Oct 9 2026). Pure functions, no DOM, so tests/landing.cjs runs them in Node.
 *
 * Heat rules (AGENTS.md, docs/performance-guide.md "Landing page (was /start)" and "Title screen at /"):
 *  - no parallax and no frame loop on the title (removed Dec 1 2026, owner: "remove parallax for all. we will redo this screen");
 *  - ambient CSS loops calm (pause) after CALM_MS without input, and pause while the tab is hidden.
 */
export const CALM_MS=8000;
export type Box={left:number;top:number;width:number;height:number};
/** FLIP: the transform that puts an element laid out at `to` exactly over `from` (origin top-left). */
export function invert(from:Box,to:Box){
 return {x:from.left-to.left,y:from.top-to.top,sx:from.width/Math.max(to.width,1),sy:from.height/Math.max(to.height,1)};
}
export const flipTransform=(i:ReturnType<typeof invert>)=>`translate(${i.x}px, ${i.y}px) scale(${i.sx}, ${i.sy})`;
/** The game's springy settle as a CSS easing (one overshoot). */
export const SPRING_EASE='cubic-bezier(.2,1.28,.32,1)';
