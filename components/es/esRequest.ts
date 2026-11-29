import * as React from 'react';
/**
 * The English path of the Spanish page being rendered (Nov 27 2026, ai-visibility). app/es/[[...path]]/page.tsx sets it once per
 * request before rendering; EsGuideEnd reads it to show "Última actualización" (the same date as the English page's sitemap
 * <lastmod> and JSON-LD dateModified, lib/site/lastmod.ts) without threading a path through 26 call sites. React's cache() is
 * per request on the server, so two renders never share it; outside a request (tests) it is simply null.
 */
/* React.cache exists in the Next server build (React canary); the plain `react` the node tests load has none, and there the ref is
 * just a fresh object per call (always null). */
const cache:<T>(f:()=>T)=>()=>T=(React as unknown as {cache?:<T>(f:()=>T)=>()=>T}).cache??(f=>f);
export const esPageRef=cache(():{en:string|null}=>({en:null}));
