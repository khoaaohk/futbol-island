/**
 * Start-page counters (Oct 9 2026): the ONLY ids the title screen may put on the beat's counter channel (`k:{id:n}`,
 * lib/analytics/countIds.ts). Fixed buckets, totals only: which button or link was tapped, never typed text, a code, an order of
 * taps or an id of anyone. Pure and tiny: the tracker bundle (countIds.ts), the click listener (startEvents.ts), the server
 * report (startReport.ts) and the tests import it. Labels live on the server (startReport.ts).
 *
 *   st:<step>      the title screen: view, Start, code made / saved, "I have a save code", restored, Play from each card, tilt, Back, Guides
 *   sg:<step>      For grown-ups: sheet opened, each link in it, Donate → grown-up check → amount tier, donation completed
 *   sp:open        the Privacy link in the bottom row (sg:privacy is the "Read the privacy policy" link inside For grown-ups)
 *   sp:<section>   a table-of-contents entry of the privacy policy (components/privacy/PrivacyPolicy.tsx, #pp-<section>)
 */
export const START_TITLE_IDS=['view','start','created','word','word_ok','saved','play_ready','have','restored','restore_fail','play_restored',
 'returning','play_returning','other_code','break','play_break','tilt',
 'friends',// friends: "Join friends" tapped (Oct 22 2026, the Play with friends funnel)
 // Nov 14 2026 (retention): new = the new-player buttons (Start) were shown, the true base of the Start step (st:view also counts
 // every returning visit); home_tip / home_add = the in-game "Add to your Home Screen" note shown / its Add tapped (or the browser's
 // own install accepted); home_open = this visit opened from the Home Screen icon (display-mode standalone).
 'new','home_tip','home_add','home_open',
 // Nov 15 2026 (owner): the returning card's outcomes (lib/analytics/returningCard.ts): Join friends from it, left the page while it
 // was up, and one band of how long it had been on screen then (< 5 s, 5-15 s, 15-60 s, > 1 min).
 'ret_friends','ret_left','ret_t5','ret_t15','ret_t60','ret_tmore',
 // Nov 25 2026 (title-screen audit, M3): the title screen's exits that had no counter: the top-left Back (to the tour at /) and the
 // bottom-row Guides link (/learn/lessons). Tap totals only, like every id here (For grown-ups = sg:open, Privacy = sp:open).
 'back','guides',
 // Dec 29 2026 (new title screen): how long the first picture took to arrive, from the start of the visit, one band a visit (< 1 s, 1-3 s, 3-6 s, more).
 'pic_1','pic_3','pic_6','pic_more'] as const;
/** The non-profits (components/DonationLinks.tsx NONPROFITS, slugged: lower case, non-letters → _) and the Stripe tiers. */
export const START_NONPROFITS=['fc_yap','street_soccer_san_diego','ronin_futsal'] as const;
export const START_AMOUNTS=[5,10,15,25] as const;
export const START_GROWN_IDS=['open','wsv','instagram',...START_NONPROFITS,'privacy','donate','gate_ok','gate_no',...START_AMOUNTS.map(a=>'amt_'+a),'paid'] as const;
/** The privacy policy's table of contents, in order (tests check it matches PrivacyPolicy.tsx). */
export const PRIVACY_SECTION_IDS=['short','children','device','codes','plan','email','visits','friends','tech','never','use','cookies','services','sharing',
 'retention','security','rights','regions','changes','contact'] as const;
export const START_COUNT_IDS:readonly string[]=[...START_TITLE_IDS.map(s=>'st:'+s),...START_GROWN_IDS.map(s=>'sg:'+s),'sp:open',...PRIVACY_SECTION_IDS.map(s=>'sp:'+s)];
const SET=new Set(START_COUNT_IDS);
export const isStartId=(id:unknown):id is string=>typeof id==='string'&&SET.has(id);
/** The slug a non-profit's name becomes in its `sg:` id. */
export const nonprofitSlug=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
