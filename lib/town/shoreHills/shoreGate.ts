/**
 * The whole shore's switch (Dec 30 2026, owner: "the cove looks good, apply to the rest of the main island"): `?shore=1`, off by default. It brings the south cove with it (gate.ts coveWanted), so the same lazy chunk
 * (./index) is there before the island's modules evaluate; `?cove=1` alone keeps meaning the cove and nothing else. No imports. Everything that belongs to the rest of the shore asks `shoreOn()`.
 */
export const SHORE_KEY='__fiShoreOn';/* not '__fiShore': that global holds the raised town's module (../shoreAll/gate.ts) */
export {shoreWanted} from '../shoreAll/gate';import {shoreWanted} from '../shoreAll/gate';
/** The page's address says it; Node checks and drafts, which have none, say it with setShore. */
export const shoreOn=():boolean=>(globalThis as {[SHORE_KEY]?:boolean})[SHORE_KEY]??(typeof window!=='undefined'&&shoreWanted(window.location?.search??''));
export function setShore(on:boolean|undefined){(globalThis as {[SHORE_KEY]?:boolean})[SHORE_KEY]=on;}
