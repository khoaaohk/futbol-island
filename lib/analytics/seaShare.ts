/** Small sums and words that the report of the surf and the sea (seaReport.ts, server) and its admin tab (app/admin/SeaSection.tsx, browser) share. */
/** `n` of `of`. */
export type Share={n:number;of:number};
export const pct=(s:Share)=>s.of?Math.round(100*s.n/s.of):0;
export const one=(n:number)=>(n<9.95?n.toFixed(1):n.toFixed(0)).replace(/\.0$/,'');
/** "42 s", "3.4 min"; no time yet: a dash. */
export const lasts=(sec:number|null)=>sec===null?'–':sec<59.5?`${Math.round(sec)} s`:`${one(sec/60)} min`;
