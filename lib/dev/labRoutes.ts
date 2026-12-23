import {notFound} from 'next/navigation';
/**
 * Developer review pages (G-16, Sep 30 2026). They exist for building and checking art and motion, not for players:
 *  - /motion-lab  movement review (components/MotionLab.tsx; scripts/check-motion-lab-browser.cjs, check-motion-support-browser.cjs)
 *  - /skill-lab   skill-move review (components/SkillLab.tsx; tests/preview-moves.cjs)
 *  - /splash-lab  splash cast renders (components/SplashLab.tsx; scripts/render-splash-characters.cjs)
 *  - /museum-lab  museum exhibit experiences, one page per exhibit (/museum-lab/<id>; components/museum/experiences)
 *  - /card-lab    holo foil comparison on the large card and the binder preview (components/CardLab.tsx, lib/graphics/holoFoil)
 *  - /toy-lab     the gashapon toy viewer with every toy owned (app/toy-lab; scripts/check-gashapon-toys-browser.cjs)
 *  - /book-lab    one player pop-up book in the game reader (app/book-lab; scripts/capture-book-spreads.cjs makes the /books pictures)
 *  - /preview-lab the small 3D preview views without the island (character preview hosts, shop / costume pictures; app/preview-lab)
 *  - /shop-lab    the Kit Shop studios on their own pages (/shop-lab/jersey, /boots, /ball; components/shop). A local `next start`
 *                 review can opt in with FI_SHOP_LAB=1 / SHOP_LAB=1 (heat measurements); deployed builds never set them.
 *  - /under-lab  the new sea floor round Ball Crate Reef, one thumb to swim (app/under-lab; lib/under/page.ts)
 *  - /form-lab   the skill-move viewer's stage with one bean, for the bean-form sheets and readability metric (components/FormLab.tsx)
 *  - /surf-lab   one surf wave, full screen (app/surf-lab, lib/surf).
 * Production builds answer 404 (Next's notFound), so a shared futbolisland.app link never reaches them. `next dev` keeps them.
 * Not labs: /controller (the phone-as-gamepad companion, linked by QR from the island) and /coffee (donations, parent-gated).
 */
export const LAB_ROUTES=['/motion-lab','/skill-lab','/splash-lab','/museum-lab','/card-lab','/shop-lab','/bits-lab','/toy-lab','/book-lab','/preview-lab','/form-lab','/surf-lab','/under-lab'] as const;
export const labRoutesAllowed=(nodeEnv:string|undefined=process.env.NODE_ENV)=>nodeEnv!=='production';
/** Call at the top of a lab page: 404 in production builds. */
export function guardLabRoute(){if(!labRoutesAllowed())notFound();}
