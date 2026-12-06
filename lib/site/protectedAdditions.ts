/**
 * ADDITIONS ONLY on protected pages that dropped more than 5 positions on their main query (owner decision, Dec 5 2026:
 * memory feedback_futbol_seo_protected_additions; log in ~/Desktop/SEO/Futbol SEO protected additions Dec 5.md, review Dec 19).
 * Nothing here edits a page's title, description, H1, intro, headings or existing copy: each page renders these blocks BELOW its
 * existing content sections (just before its FAQ), and the extra FAQ entries AFTER its existing ones. Every block is wrapped in
 * `data-added` so tests/seo-protected-pages.cjs (APPROVED_ADDITIONS) can prove the rest of the page is identical to live.
 * Facts: IFAB Laws of the Game (Law 3 The players, Law 5 The referee, Law 12 Fouls and misconduct, the VAR protocol), the
 * common 11v11 formations as drawn on this site (lib/site/formations.ts), U.S. Soccer small-sided standards. No statistics, no quotes.
 */
import type {RuleExtra} from './rules';
import {ADDED_ES} from '@/lib/i18n/es/protectedAdditions';

export type AddedFaq={q:string;a:string};
export type Added={date:string;sections:readonly RuleExtra[];faq:readonly AddedFaq[]};

const ADDED_EN:Record<string,Added>={
};

export const ADDED:Readonly<Record<string,Added>>={...ADDED_EN,...ADDED_ES};
export const addedFor=(path:string):Added|null=>ADDED[path]??null;
/** For scripts/gen-lastmod.cjs: one record per page whose sitemap date must move (an /es twin shares its English page's date). */
export const ADDED_DATES=Object.entries(ADDED).map(([p,a])=>({path:p.replace(/^\/es(?=\/)/,''),page:p,date:a.date,sections:a.sections,faq:a.faq}));
export const addedFaq=(path:string):readonly AddedFaq[]=>ADDED[path]?.faq??[];
