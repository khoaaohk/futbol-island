# Brazilian Portuguese (pt-BR) pilot: handoff (Dec 21 2026, branch `pt-pilot`)

Owner, Dec 20 2026: "do the portuguese at 3 am when the resets start over". A SEO pilot: the pages that already earn the most in
search (Search Console, 28 days to Dec 19), in natural Brazilian Portuguese, built like the Spanish section (docs/i18n/HANDOFF.md).

## Architecture (same as /es)
- URLs: `/pt` + the English path, English slugs kept. List: `lib/i18n/ptPaths.ts` (`PT_PAGES`, `hasPt`, `toPt`, `ptToEn`; plain data).
- hreflang: `lib/i18n/esPaths.ts languageAlternates` now returns en / es (where Spanish exists) / `pt-BR` (where pt exists) / x-default,
  the same set on all three versions (English `pageMeta`, `esMeta`, `ptMeta`) and in the sitemap entries. x-default = English.
- Sitemaps: `/pt` pages go to `pt-<family>` sitemaps (`lib/site/sitemaps.ts`), listed in /sitemap.xml after the es ones. lastmod =
  the English page's date (as /es).
- Rendering: `app/pt/[[...path]]/page.tsx` -> `components/pt/routes.tsx`; nothing prerendered (on demand, like /es). `<html lang="pt-BR">`
  (`app/pt/layout.tsx`), header `components/pt/SiteNavPt.tsx`, footer with EN | ES | PT.
- Data: `lib/i18n/pt/{rules,terms,positions,charts}.ts` in the Spanish shapes (`lib/i18n/es/types.ts`), merged by `lib/i18n/pt/registry.ts`
  (throws when not 1:1). Pages: `components/pt/pages/GuidesPt.tsx`, `ChartsPt.tsx`, parts `components/pt/PtParts.tsx`, words `lib/i18n/pt/ui.ts`.
- Shared components got an optional pt branch only (English and Spanish output unchanged): GuideQuiz, PlayBar, MotionToggle, OnThisPage,
  KeepReading, HubParts CardGrid, DiagramPicture, RailBack (Rail.pt), HtmlShell, LangSwitch (EN | ES | PT).
- Glossary + banned words: `lib/i18n/pt-glossary.ts`. Test: `tests/pt-pages.cjs` (structure 1:1, hreflang both ways, titles / descriptions,
  no "3D", banned words, no English left, facts parity of numbers, sitemaps, document shell).

## Left out of pt pages (until those families have pt pages)
Lesson / drill / book lists, game cards, the card-rules and rule-play decks, the Spanish "En español" blocks, CloseWin and TestYourself.
Links go to pt pages where they exist, else to English pages marked "(em inglês)". Rules and terms crumbs point to the English hubs.

## Next candidates
Formation 4-3-3 (`/learn/soccer-formations/11v11-4-3-3`), the /games hub + soccer-tennis-game (futetênis), rules / terms hubs,
types-of-midfielders / types-of-defenders (gap pages), the playing-time calculator. A native Brazilian coach should review first:
the position names (volante vs meio-campista central), "passe em profundidade", "em condição", the diagram letters (GOL ZAG LD LE VOL MC MEI PD PE CA).
