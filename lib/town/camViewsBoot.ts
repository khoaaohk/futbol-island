// CAM-P0 (Dec 16 2026): the first-load side of the island camera views (switch lag_camviews, default OFF). Only a key, the loader and
// the C-key rule; the views themselves are the lazy chunk lib/town/camViews/ (loaded on the first press, or at once when this device
// remembers a view other than Classic). Town reads the chunk's runtime through the global `__fiCV` (no import: +0 when it is absent).
export const CAM_VIEW_KEY='fi2-camview-v1';
let p:Promise<typeof import('./camViews/index')>|null=null;
export const loadCamViews=()=>p??=import('./camViews/index');
/** A remembered view other than Classic (try / catch: private mode = Classic). */
export function camViewSaved(){try{const v=localStorage.getItem(CAM_VIEW_KEY);return !!v&&v!=='classic';}catch{return false;}}
