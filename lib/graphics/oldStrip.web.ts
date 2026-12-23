// Dec 23 2026: the client build's stand-in for oldStrip.ts: empty until components/root/gameLoader.ts has loaded the text (only with lag_islandsea off).
export const OLD_STRIP:{make:typeof import('./oldStripText').oldStripText|null}={make:null};
export const loadOldStrip=()=>import('./oldStripText').then(m=>{OLD_STRIP.make=m.oldStripText;});
