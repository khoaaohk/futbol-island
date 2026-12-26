/**
 * The database step of the sea (Dec 26 2026): supabase/migrations/20261226_analytics_sea.sql adds two places (the surf deck, the sea round it) and
 * two activities (surfing, diving) to what the database takes. It drops a name it does not know, and the minutes with it. So until
 * the step is in, the server books the four under the names used before: nobody's minutes are lost, and nothing has to be switched on after.
 * `store.seaStep()` asks the database (a small function the same file adds) and remembers the answer.
 */
export const SEA_STEP_FILE='supabase/migrations/20261226_analytics_sea.sql';
export const SEA_STEP_OK='OK, surf and sea analytics installed';
export const SEA_STEP_PLACES={surf_platform:'sea',surf_sea:'sea'} as const,SEA_STEP_ACTIVITIES={surf:'swim',dive:'swim'} as const;
type Split=Record<string,number>;
const fold=(o:Split,names:Record<string,string>):Split=>{const r:Split={};for(const [k,v] of Object.entries(o)){const n=names[k]??k;r[n]=(r[n]||0)+v;}return r;};
/** Does this beat carry one of the four names? (Only then the database is asked.) */
export const needsSeaStep=(e:{placeMs:Split;activityMs:Split})=>Object.keys(SEA_STEP_PLACES).some(k=>e.placeMs[k])||Object.keys(SEA_STEP_ACTIVITIES).some(k=>e.activityMs[k]);
export const beforeSeaStep=<E extends {placeMs:Split;activityMs:Split}>(e:E):E=>({...e,placeMs:fold(e.placeMs,SEA_STEP_PLACES),activityMs:fold(e.activityMs,SEA_STEP_ACTIVITIES)});
