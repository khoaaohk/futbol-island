/** The editorial layer of one book's web page (/books/<id>): only wording and pictures; every fact in it is in the book's own
 *  text (lib/books/stories/<id>.ts) and checked against its sources. One file per book so books can be written in parallel. */
export type BookFaq={q:string;a:string};
export type BookFact={icon:'tag'|'shirt'|'clock'|'steps'|'cards'|'deck';label:string;value:string;href?:string};
/** Optional (Dec 4 2026, not-indexed pass b5): what this book gives a young player to try, from the book and the player card's checked style
 *  only (GuideParts RuleExtraSection: paragraphs or a table, then 2-3 specific next pages). */
export type BookYoung={id:string;title:string;intro?:string;paras?:string[];head?:string[];rows?:string[][];links?:{path:string;name:string}[]};
export type BookPageSpec={summary:string;facts:BookFact[];faq:BookFaq[];young?:BookYoung;
 exhibits?:string[];published:string;
 /** What the source check found that the page leaves out or words carefully (for the owner; never shown). */
 sourceNotes?:string};
