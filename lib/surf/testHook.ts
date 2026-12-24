/**
 * What only the tests and the phone link of the surf may have: `window.__surfRide` (the whole ride, to step it by hand) and the page's own ?seed= ?level= ?assist= ?slow= ?sky=.
 * The dev server and scripts/surf/static.cjs have them. A production build of the site has not, unless it is built with NEXT_PUBLIC_SURF_TEST=1 (never for players).
 */
export const SURF_TEST=process.env.NODE_ENV!=='production'||process.env.NEXT_PUBLIC_SURF_TEST==='1';
type W={__surfRide?:unknown};
export const showRide=(ride:unknown)=>{if(SURF_TEST)(window as unknown as W).__surfRide=ride;};
export const hideRide=()=>{if(SURF_TEST)delete (window as unknown as W).__surfRide;};
