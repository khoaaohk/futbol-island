/**
 * Spanish ADDITIONS ONLY (owner decision, Dec 5 2026) for the two Spanish pages that lost their main query: the red card and the
 * false nine. Own Spanish text, not a translation of the English blocks (lib/site/protectedAdditions.ts). Rendered below the
 * page's existing sections and after its existing FAQ, inside `data-added` (tests/seo-protected-pages.cjs APPROVED_ADDITIONS).
 * Facts: IFAB Reglas de Juego (Regla 3, Regla 5, Regla 12, protocolo VAR); the formations drawn on this site. No statistics, no quotes.
 */
import type {RuleExtra} from '@/lib/site/rules';

type AddedFaq={q:string;a:string};
export const ADDED_ES:Record<string,{date:string;sections:readonly RuleExtra[];faq:readonly AddedFaq[]}>={
};
