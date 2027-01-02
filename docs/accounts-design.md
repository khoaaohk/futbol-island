# Saving a player's game: accounts design (research, Oct 9 2026)

Status: **research and design only.** No code, settings or data were changed. This is not legal advice: items marked
**[LAWYER]** need review by a privacy lawyer before launch.

**The question.** Before they start, how can Futbol Island players make the simplest possible "account", so their progress
survives a cleared browser and can move to another device? Players are children (7v7 age and up, so many are under 13).

**User decisions (Oct 9 2026), built in phase 1 + 2a ([save-codes.md](save-codes.md)):** every recommended default below
(3 words + a 3-digit number with a picture per word where one exists, 12-month deletion, coach-plan text stays on the device,
a `/privacy` page), plus phase 2a "Send my code to a grown-up". Phase 2b (grown-up accounts) is not built; `guardian_id` stays
reserved. **Oct 12 2026:** the "Which island do you want?" chooser is gone (user decision: one code is one island, kids never
choose). Two copies settle themselves, newest wins, and the other is kept on the device for a grown-up (§4.4).

**User decision, Oct 9 2026: a save code is REQUIRED before playing** ("We don't want them to play and then figure that out
later"). This replaces the "skippable, Not now" step in §3.1 and the ICO standard 13 note in §6.1 (Not now as an equal
choice); flag it for the privacy review [LAWYER].
- New players can't reach the island from the welcome without making or typing a code: the save step has no "Not now", no
  Next and no Skip until a code exists, and the welcome's Skip leads to the code step instead of past it.
- Players who already have progress but no code are asked once per visit, on the island's start, until they have one; "Get my
  code" saves their island as it is, so nothing is lost.
- Saving is never a lock: if it isn't set up, is down or is busy, the game says "Saving is taking a break — you can still play
  today", lets them play, and asks again on a later visit.
- A grown-up who deletes the save (behind the ParentGate) is respected: that device is not asked again until a code is made
  or typed there.

---

## 1. Recommendation

**Build a save code: three easy football words plus a number, for example `striker · volley · corner · 427`. Do not
collect a name, email, age, birthday or password.** The game makes the code, and progress is stored on our server under a
keyed hash of it. Typing the code on any device loads that island.

Then, as an optional phase 2, add **"Send my code to a grown-up"**: a single email that is never stored (see §2, option 6).
A full parent account (an attached email, verified parental consent) waits for the coaches' IDP **P1 guardian links**, which
need it anyway, and the save design leaves room for it (`guardian_id`).

Why this one:

- **It is the simplest for kids.** It takes one tap to make ("Get my code") and three words plus a number to restore. Kids
  never type their own details, and there is no password to forget, only a code to photograph or print.
- **It is the simplest legally.** No child or parent contact information is collected, so there is no direct notice and no
  verifiable parental consent flow. COPPA defines personal information as things like a name, contact details, photos, voice,
  geolocation and "a persistent identifier that can be used to recognize a user over time and across different websites or
  online services". A random code that works only on our site, used only to load the player's own progress, fits at most the
  **support-for-internal-operations exception** (§312.5(c)(7): authenticating users and personalising content).
  - Since the 2025 amendments, an operator relying on that exception must say in its online notice which internal operations
    the identifier is used for, and how it is kept from other uses.
  - **[LAWYER]** Confirm this reading. Under GDPR / UK GDPR a pseudonymous code plus progress is probably still personal data,
    but it can be minimal, low-risk and deletable (§6).
- **It is the simplest to build on our stack.** It needs one Supabase table locked down like the analytics tables (RLS on,
  no policies, server-only service key), four small API routes, one onboarding step and a Settings card. That is about
  **8 developer days** (§7).
- **It costs almost nothing:** about **$1 a month extra at 10k players and about $5 at 100k**, on top of the Supabase Pro plan
  the cost model already budgets from 10k players (§7).
- **The real players do something similar.** Most children's products avoid child emails and passwords:
  - Khan Academy Kids, ABCmouse, Duolingo ABC and PBS KIDS put a *parent* email (or none) at the top.
  - Epic and ClassDojo log kids in with class codes and QR codes, and Clever Badges are QR codes for K–2.
  - Toca Boca keeps saves on the device, with no cross-device sync outside Apple Arcade / iCloud.
  - A code-only save has no parent account, which keeps us under the email-collection threshold (§2, option 2).

**The trade-off we accept.** A lost code cannot be recovered by us, because we know nothing about the player. We reduce the
risk with a printable code card, "take a photo" prompts, the code always visible in Settings on any device already linked,
and phase 2's one-time email to a grown-up.

---

## 2. Options compared

Scores: ✅ good · ⚠️ workable with care · ❌ poor.

| | 1. Save code | 2. Parent email magic link | 3. Apple / Google (parent) | 4. Username + picture password | 5. Export file / QR | 6. Hybrid: code, then a grown-up's email |
|---|---|---|---|---|---|---|
| Kid steps to make it | 1 tap, then photo/print | Find a grown-up, type an email, wait for the email | Grown-up signs in on the kid's device | Pick a name and 3 pictures | Tap Export, then find the file later | Same as 1; email is optional |
| Reading level | 3 short words + a number | Needs an adult | Needs an adult | Easy | Hard (files) | Same as 1 |
| Lost login | ❌ gone unless photographed or printed | ✅ new link by email | ✅ provider recovery | ⚠️ reset needs an adult channel we don't have | ❌ file lost = save lost | ✅ once an email is attached |
| Parent involvement | None needed | Required every new device | Required | None | None | Optional |
| Personal info collected | None (code ≈ internal-operations id) | Parent email = online contact information | Email + provider id; SDK data to a third party | Username (PI only if it works as contact info, but kids type real names) | None | Email only if a parent opts in |
| Verifiable parental consent | Not needed **[LAWYER]** | Direct notice + VPC ("email plus" OK for internal use only) | Same as 2; OAuth is not VPC by itself | Not needed if usernames are moderated | Not needed | Only for the opt-in part |
| Brute force / enumeration | ⚠️ fine with 40 bits + limits (§5) | ✅ | ✅ | ❌ about 500 picture combos per name; names can be enumerated | ✅ none | ⚠️ as 1 |
| Build effort | ~8 days | ~12–15 days + email provider + legal | ~15 days + Apple $99/yr + legal | ~10 days + moderation | ~2 days | 8 + ~4 days |
| Running cost at 100k | ≈ $5/mo | + email ($0–20/mo) | ≈ $5/mo | ≈ $5/mo | $0 | ≈ $5–25/mo |

### Option 1: Save code (recommended)

How it works:
- The server makes the code from a curated list of 1,024 easy words and a number from 100 to 999. (Oct 10 2026: replaced by 781 easier words and a number from 1000 to 9999, about 42.0 bits; old codes still restore. See lib/saves/words.ts.)
- It stores only `HMAC-SHA256(pepper, normalised code)` with the save.
- Restoring means typing the code. The words autocomplete after 3 letters, and the number uses a number pad.

What it needs:
- Kid UX: one screen to get the code, one to restore. It suits a 7-year-old who has a grown-up nearby to photograph the code.
- Legal: see §1 and §6.
- Security: about 39.8 bits plus server and WAF limits; worked through in §5.
- Building it: words, endpoints, table, UI and sync (§7).
- The best precedent is class codes and QR badges in schools, where a short code reaches a profile without a child email.

### Option 2: Parent email magic link

- **What COPPA asks.**
  - Asking a child for a parent's email is allowed by the **§312.5(c)(1)** exception, but only to give the parent **direct
    notice** and obtain consent. If consent is not obtained within a reasonable time, the email must be deleted.
  - After consent, the email is stored online contact information linked to the child's record. That brings a written
    **data retention policy** (§312.10: purposes, business need, deletion timeframe, published in the notice), a written
    **information security program** (§312.8, new in 2025), and parental rights to review and delete.
  - The "**email plus**" consent method is allowed only when the operator does not disclose children's information to third
    parties. It must add a confirming step, such as a delayed confirmatory email, or a letter or phone call. The 2025 Rule
    adds an equivalent **text-message** method.
- **Compliance date.** The amended Rule was effective on June 23 2025, and compliance has been required since **April 22
  2026**. The FTC enforces it now.
- **Kid UX.** It is worst for the youngest players. The child has to find a grown-up, the grown-up has to check email, and the
  login lives in the parent's inbox, so every new device needs a parent. That is how Khan Academy (under 13) and Scratch
  (under 16) work, and both are built around a parent account.
- **Cost.** Supabase Auth's built-in email is rate-limited for production, so we would need custom SMTP (Resend, Postmark,
  SES), at about $0–20 a month at our volumes.
- **Verdict.** It is too heavy as the *first* step. It is the right tool for P1 guardian links.

### Option 3: Sign in with Apple / Google (for a parent)

- Pros: no passwords to build, and strong recovery.
- Cons:
  - The parent's account (email and provider id) is personal information, so the consent duties are the same as option 2.
  - The parent has to sign in *on the child's device*, which leaves a parent session on a child's tablet.
  - Google's SDK sends device data to a third party. **App Store Kids Category (1.3)** says kids apps "may not send
    personally identifiable information or device information to third parties". **5.1.4** limits kids' apps to asking for
    birthdate and parental contact only to comply with the law.
  - **4.8** means offering Google login in an iOS app also requires an equivalent privacy-preserving option, in practice Sign
    in with Apple.
  - **5.1.1(v)** says any app that creates accounts must offer account deletion in the app.
- Verdict: it adds third parties and Apple developer setup, and is not simpler. If parent accounts arrive (P1), offer
  magic-link email first and Sign in with Apple second, and never put them in the kid flow.

### Option 4: Username + picture password

- Usernames are personal information under COPPA only when they work as online contact information. But kids type their
  real names, so we would need a moderated or generated username, as PBS KIDS does.
- The security is weak:
  - 3 ordered pictures out of 9 is 504 combinations, which a script can try per username in minutes.
  - "Name taken" answers let an attacker enumerate usernames.
- A *generated* username plus picture password is just option 1 split in two, with less entropy.
- Pictures are still a good idea, as a **memory aid on the save code's words** (an icon beside each word, §3), not as the
  secret.

### Option 5: Device only, with an export/import file or QR

- No server and no personal information at all.
- But:
  - A save is about 10–250 KB of JSON (§4.1), and a QR code holds at most about 3 KB, so one QR cannot hold a save.
  - Files on iPad Safari and Chromebooks are confusing for kids and easy to lose.
  - Nothing syncs between devices.
- Keep it as a **free extra for grown-ups**: "Download a backup file" in For grown-ups (~1–2 days, reusing the print/export
  pattern in `lib/grownups/`).

### Option 6: Hybrid (recommended path)

- **Phase 1** is option 1.
- **Phase 2a: "Send my code to a grown-up".** A grown-up passes the existing ParentGate, types an email, and we send *one*
  email with the code and printable card, then **discard the address straight away**: it is never stored or logged.
  - This is close to COPPA's §312.5(c)(3) one-time-response exception, but the email goes to the parent rather than the
    child. **[LAWYER]** Confirm (c)(3) or (c)(2) covers it.
  - It costs an email provider and about 2 days.
- **Phase 2b: "Add a grown-up to this save".** This is the IDP P1 guardian account:
  - Supabase Auth magic link for the parent, with direct notice and email-plus consent.
  - `guardian_id` on the save, so a lost code can be recovered by signing in as the guardian.
  - The same guardian record later carries coach sharing for the IDP.
  - **[LAWYER]** The full COPPA / GDPR-K consent flow.

### What kids' learning products do (sources at the end)

| Product | How a child gets in | Child email? | Notes |
|---|---|---|---|
| Khan Academy Kids | Parent account (email + password) with child profiles | No | Child profiles can't take an email or full name |
| Khan Academy (under 13) | The child gives a parent email, or the parent adds the child | No | Parent completes setup |
| Scratch | Under-16 sign-up asks for a parent email to confirm | No | Unconfirmed accounts can save but can't share or comment |
| Duolingo ABC | Parent email for consent and updates; parent-only settings screen can delete data | No | Progress syncs across devices |
| PBS KIDS | Account optional; "save progress" is the reason to make one; moderated usernames; parent email for parent features | No | Nothing that identifies a child on its own |
| ABCmouse | Parent account credentials on each tablet | No | |
| Prodigy | Teacher-made student username/password or parent "Add child" | No | School SSO (Google / Clever) also used |
| Epic | Class code, then pick a profile | No | Class code never changes |
| ClassDojo / Clever Badges | Printed QR code per student | No | Clever Badges are designed for K–2 |
| Minecraft Education | School-managed Microsoft 365 account | School account | Accounts can't be self-made |
| Toca Boca | No account for progress; saves stay on the device | No | Cross-device only through Apple Arcade / iCloud |

The pattern: **children never hold an email-and-password identity**. A grown-up holds it, or the child holds a code or
badge. Our save code is the badge pattern without a school in between.

---

## 3. Kid flow, screen by screen

It fits `components/IslandOnboarding.tsx` (today: welcome / pick player → paths → balls → earn → learn → Explore). Every new
screen uses the existing modal shell, `NavigationButton`, `BackButton` and the Skip control.

### 3.1 First run

**Step 0: Welcome / pick your player (existing), plus one link**
- Below the character toggle add a quiet secondary button: **"I have a save code"**. It opens Restore (§3.3).
- This has to be on the very first screen: a returning player on a new device sees onboarding first.

**Step 1 (new): Save your island.** It comes right after picking a player, before the tour, as asked.
- Eyebrow: `KEEP YOUR GAME SAFE`
- Title: **Save your island**
- Copy: *"Get a secret save code. Use it on another phone or tablet to keep your coins, cards and lessons."*
- Note (icon: lock): *"No name or email. Just a code."*
- Buttons: **Get my code** (primary) · **Not now** (secondary; it goes to the next step, and play is never blocked). Skip in
  the header works as before.
- Offline or server error: *"We can't make a code right now. You can get one later in Settings."* Then Next.

**Step 1b (new): Your save code** (only after "Get my code")
- Title: **Your secret code**
- The code is shown big, as four tiles: `striker` `volley` `corner` `427`. Each word tile has its small picture, to help kids
  who read slowly.
- Copy: *"This code opens your island. Show it to a grown-up. Take a photo or write it down. Don't share it with friends."*
- Buttons: **Print a code card** (opens the print sheet, §3.4) · **I saved it** (primary).
- Optional memory check (keep it light, no failing): *"Which word comes first?"* with three word tiles. A wrong tap just
  highlights the right one.
- Then the existing steps continue: paths → balls → earn → learn → **Explore**.

`finishIslandOnboarding` is unchanged. Skipping onboarding skips the save step too; the Settings card and a gentle nudge
cover it later.

**A later nudge** (no guilt, one time only, fits `docs/daily-play.md`'s no-pressure rule)
- When a player *without* a code earns their first card or graduates their first lesson, the welcome-back note area shows
  once: *"Want to keep this? Get a save code in Settings."*
- It never repeats or nags, and there is no streak or loss language.

### 3.2 Settings → "My save code" card

This is a new section in `components/IslandSettings.tsx`, above Support.

With a code:
- Shows `striker · ••• · ••• · •••` and a **Show** button (it stops a friend reading it over a shoulder).
- Status line: *"Saved ✓"*, *"Saving…"* or *"Not saved yet. We'll try again."*
- Buttons:
  - **Show my code**
  - **Print a code card**
  - **Use a different code** (opens Restore)
  - **Delete my save** (behind ParentGate, §4.7)

Without a code: **Get my code** and **I have a save code**.

### 3.3 Restore ("I have a save code")

- **Screen R1.** Title **Type your save code**. Three word boxes and one number box.
  - Each word box autocompletes from the word list: after 3 letters the matching tiles appear with pictures, and a tap fills
    the word.
  - Input is forgiving: any case, spaces or hyphens, and a known typo snaps to the nearest list word.
  - The number box opens a number pad.
  - Button: **Load my island**.
- **If this device already has progress:** *"This device has an island too. Loading your code will swap it."* Buttons:
  **Load my code's island** · **Keep this one**.
  - The replaced local save is kept as a single on-device backup for 7 days: Settings shows "Restore the other island from
    <day>" behind the parent gate (§4.4).
- **Success R2.** *"Welcome back!"* with a summary computed by the existing grown-ups summary code from the downloaded save:
  "🪙 1,240 coins · 36 cards · 12 lessons". Button **Play** reloads the page so every store re-reads the save.
- **Wrong code:** *"That code didn't work. Check each word and try again."* The message is the same whether or not the code
  exists.
- **Too many tries:** *"Let's take a break. Ask a grown-up to help, then try again in 10 minutes."*

### 3.4 What a parent sees

- **For grown-ups → "Saving progress"** (new card):
  - What the code is, and that we hold no name or email.
  - What is saved, and what is not (§4).
  - The 12-month inactivity deletion.
  - Buttons:
    - **Print code card**
    - **Download a backup file** (option 5, optional)
    - **Delete this save**
    - Phase 2: **Send the code to my email** (one-time, not stored)
- **The printable code card.** This reuses the self-contained print path in `lib/grownups/printHtml.ts`: no scripts or
  network, printed from a hidden iframe.
  - It shows the four tiles, their pictures and *"Futbol Island save code. Keep it safe, like a key."*
  - Optional QR code: `https://futbolisland.app/#save=striker-volley-corner-427`. The **fragment** is never sent to the
    server or logs; opening it pre-fills Restore and still asks "Load my island?".
  - A QR library would add about 10 KB; lazy-load it only for printing.
- **Privacy copy updates** are in §6.2.

---

## 4. Data model and sync

### 4.1 Every save key today

These were found by scanning every `localStorage` / `sessionStorage` call and key constant in `app/`, `lib/` and `components/`.
`lib/dev/unlockAll.ts` already defines `SAVE_KEY_PATTERN = /^(fi2-|fi-|fi\.|futbol-island)/` for its reset, so a snapshot can
reuse that prefix rule **with an explicit allowlist** (below) instead of copying by prefix. Many `fi2-*` strings in the code
are DOM event names (`fi2-path-cue`, `fi2-card-added`, `fi2-vending-cue` and so on), not storage.

**A. Progress: synced** (localStorage)

| Area | Keys |
|---|---|
| Character & onboarding | `futbol-island-customization-v1` (character, skin tone choice, kit, costume; no name), `fi2-welcome-v1` |
| Lessons & quizzes | `futbol-island-quiz-progress-v1`, `futbol-island-quiz-growth-v1` (migration marker; must travel with quiz progress), `futbol-island2.progress.v1` (legacy scores), `fi2-quiz-runs-v1` (paused quizzes, max 24), `fi2-lesson-review-v1`, `fi2-football-learning-v1`, `fi2-lesson-format-v1`, `fi2-path-format-v1`, `fi2-path-last-opened-v1`, `fi2-optional-path-stories-v1`, `fi2-life-paths-v1`, `fi2-graduations-v1` |
| Exploration | `futbol-island-quests-v1`, `fi2-passport-v1`, `fi2-club-stories-v1`, `fi2-matchday-coins-v1` (ball hunt), `fi2-explore-activity-v1`, `fi2-east-pier-challenge-v1`, `fi2-summit-kick-v1` (the Summit Kick best score), `fi2-summit-practice-v1` (the Summit 5s practice drill and edited layouts), `fi2-telescope-v1` (the Summit Isle telescope's glints spotted and collected; the telescope was removed on Oct 14 2026, the key is kept so older saves round-trip), `fi2-museum-visits-v1`, `fi2-museum-hof-arena-v1`, `fi2-museum-timeline-order-best`, `fi2-museum-stadiums-best`, `fi2-museum-boots-best` (the museum passport: exhibits stepped inside and finished; Oct 9 2026; museum best scores, Oct 12 2026) |
| Coins & items | `fi2-arcade-wallet-v1` (the coin ledger: runs, spends, packs), `fi2-vending-v1`, `fi2-backpack-v1`, `fi2-home-decor-v1`, `fi2-ride-unlocks-v1`, `fi2-ride-unlock-announced-v1`, `fi2-costume-milestone-v1` |
| Cards & books | `fi2-player-cards-v1`, `fi2-card-offers-v1`, `fi2-card-trade-v1`, `fi2-binder-layout-v1`, `fi2-player-books-v1`, `fi2-book-checks-v1`, `fi2-book-checks-answered-v1` |
| Jobs, fishing, food | `fi2-island-jobs-v1`, `fi2-garden-v1`, `fi2-market-v1` (the basket and today's sales; since the Oct 14 2026 economy rebalance also today's sales per good and Rosa's part-coin tally per good, `byGood` / `tally`, for the same-kind price ladder: synced with the rest of the key so switching devices cannot reset the ladder, and like `soldToday` it resets at local midnight; docs/economy.md), `fi2-fishbook-v1`, `fi2-konbini-v1`, `fi2-konbini-collection-v1`, `fi2-konbini-ball-v1`, `fi2-gashapon-v1` (gashapon capsule toys, Nov 8 2026, docs/gashapon-design.md: toys owned with counts and first-found time, recent spin receipts, today's spin count; a few KB at most), `fi2-stadium-orchard-v1` (Stadium Park orchards, Nov 13 2026: same shape as the Summit forage save), `fi2-summit-forage-v1` (Summit Isle fruit trees, Oct 13 2026; Oct 14 2026: fruit picked per tree today, gone until tomorrow, today's count), `fi2-beachcomb-v1` (beachcombing, Oct 14 2026: the Shellbook, today's taken beach spots, the tips seen), `fi2-dig-v1` (digging, Jan 1 2027: today's dug marks, the book "From the sand", the first line read), `fi2-bug-book-v1` (the Summit Isle Bug book, Oct 20 2026: catch counts for the eight Bug squad bugs and the eight fireflies, and whether the completion bonus was shown, `{version:1,bugs:[8],fireflies:[8],reward}`, at most ~130 bytes; the bonus itself is the wallet's once-ever `learn:book:bug-book`; docs/island-jobs.md §15), `fi2-dive-finds-v1`, `fi2-dive-reef-v1` (Explore v2, Oct 21 2026: each zone's collected reef pickups and the restored zones; the restore reward pays once ever; Explore delight, Oct 21 2026: optional friendship hearts per zone, the zones whose whale was met, and today's sparkle spots found as a date + zone bitmask; under 1.5 KB in full) (diving spots, Oct 16 2026: the finds used per spot, `{version:1,spots:{[spotId]:findIds}}`; synced so a treasure's coins, paid once ever through the Training meter, are never offered again on another device; docs/swimming-research.md "P2 implemented: one spot"), `fi2-fishing-log-v1` (fishing content, Oct 15 2026: legends found and released, kinds caught per spot, today's islander requests, the lure on the line, Fishbook milestone rewards; a few KB; docs/fishing.md "Content systems". The spot records, earned-lure list and derby bests were removed the same day, user decision; old saves still load), `fi2-fishing-secrets-v1` (fishing delight pass, Nov 7 2026: `{version:1,bottle,glint}`, two found-once secret stamps; merge keeps a find from either device; docs/fishing.md "Delight pass"), `fi2-fishing-comeback-v1` (fishing "come back tomorrow", Nov 14 2026: `{version:1,fotdDay,fotdDays,visitorWeek,visitorWeeks}`, the last local day the fish of the day was caught and the last ISO week the weekly visitor was, with totals; merge keeps the later day / week and the larger totals; ~120 bytes; docs/fishing.md "Come back tomorrow"), `fi2-fishing-hooks-v1` (fishing return hooks, Nov 7 2026: the Fishbook sets claimed, Visitor marks per species with the last Pacific day, golden catches per species, catches at each released legend's spot for its chapters; keyed only by catalogue ids, a few KB; merge keeps the larger of everything; docs/fishing.md "Return hooks") |
| The deep sea (Jan 1 2027) | `fi2-under-sea`, `fi2-under-book` (lost footballs and places found under water, the sea life book; known names only, under 1 kB) |
| Island stamp book | `fi2-island-stamps-v1` (Nov 23 2026, lib/town/islandStamps.ts: which of the 8 eki stamps were stamped, when, and each stamp's fixed tilt/offset; the completion reward flag; ≤ ~600 bytes) |
| Kit Shop (Oct 12 2026) | `fi2-shop-jersey-v1`, `fi2-shop-boots-v1`, `fi2-shop-ball-v1`, `fi2-shop-owned-v1` (Nov 15 2026: a Drip FC piece's chosen colours ride inside these designs as one small integer, `cc` on a club sticker and `cc` / `wc` on the shirt's `club` block, cleaned by the same validators; no new key, docs/dripfc-colors.md) |
| Arcade | `fi2-arcade-record-<game>-v1` (one per game), `fi2-strikers-stars-v1`, `fi2-strikers-cup-v1`, `fi2-strikers-tiers-v1`, `fi2-strikers-shape-v1`, `fi2-runner-missions-v1`, `fi2-runner-coach-v1`, `fi2-runner-routes-v1`, `fi2-runner-daily-v1`, `fi2-pass-puzzles-endless-v1` (Pass Puzzles Endless Run best, Nov 10 2026), `fi2-kitrush-v1`, `fi2-snake-v1` (Squad Snake, Nov 10 2026), `fi2-airhockey-v1` (Air Futbol best, top level and today's two-player tally, Nov 11 2026), `fi2-trophydrop-v1` (Trophy Drop best, medal, biggest tier, Daily Drop day and day streak, Nov 17 2026), `fi2-arcade-today-v1`, `fi2-arcade-last-v1` (the last score per scored cabinet and the best at that moment, for the Welcome back "almost your best"; sanitised on the way in and out, Nov 14 2026; Nov 15 2026: also one entry per daily run and elite tier against its own best: `runner_daily`, `runner_cup`, `runner_legend`, `pinball_derby`, `pinball_final`, `kitrush_daily`, `snake_daily`, `lineup_daily`, about 40 bytes each), `fi2-tennis-stars-v1`, `fi2-pinball-stars-v1`, `fi2-pinball-tiers-v1` (Derby Night / World Final bests, Nov 8 2026), `fi2-pass-puzzles-v1`, `fi2-lineup-v1` (Line Up! best, medal, Daily Line-Up day and day streak, Nov 17 2026), `fi2-clearbox-v1` (Clear the Box best, medal, Daily Drill day and day streak, Nov 17 2026), `fi2-streetdash-v1`, `fi2-keepyuppy-v1` (Keepy-Uppy Beat kicking foot, tap-timing offset, stars / best / weak-foot best per track, Trick Book, feats and today's Track of the Day, Nov 21 2026), `fi2-holdtheline-v1` (Hold the Line best, medal, season stars, trap book, clean-sheet run and today's Match of the Day, Nov 21 2026), `fi2-footgolf-v1` (FootGolf Island round best, fewest kicks, best kicks per hole, aces, birdies and today's Daily Hole, Nov 21 2026), `fi2-flickit-v1` (Flick It Tour best, stars and best score per stage, trick-shot count and today's Daily Flick, Nov 21 2026), `fi2-popup-v1` (Pop-Up Shot best, medal, best per arena, best combo, today's Daily Arena and the day streak; unplaced, Nov 21 2026), `fi2-ballblaster-v1` (Street Dash best, longest run, medal, Daily Dash day and day streak, Nov 17 2026), `fi2-rollball-v1` (Roll It In best, medal, most levels and stars, Daily Roll day and day streak, Nov 17 2026), `fi.game.runner.best` |
| Grown-ups & IDP | `fi2-grownups-format-v1`, `fi2-idp-plan-v1` **with free text removed** (see §4.6), `fi2-idp-v2` (IDP v2, Oct 9 2026: ids, dates and picture choices only; no text field exists; docs/idp/DESIGN.md §5) |
| Smart welcome (Nov 14 2026, docs/welcome-suggestions.md) | `fi2-welcome-tally-v1` (decayed minutes and actions per interest, ~120 bytes; never sent to analytics) |

**B. Device preferences: not synced** (each device keeps its own)

`fi-game-end-v1` (the match clock page: the start time typed there, kept four hours), `fi2-sand-v1` (sand castles: paid runs today, no castle is kept), `fi2-sand-wide-v1` and `fi2-sand-props-v1` (castles of earlier test builds: only ever removed), `fi2-tier-v1` (the camera views' device tier), `fi-surf-deck-v1` (the surf deck: somebody there has already said well done for the first wave; Dec 25 2026), `fi2-camview-v1` (the remembered camera view: a per-device view choice, written only while the camera-views test switch is on; Dec 17 2026), `fi2-stadium-seen-v1` (the travel map's stadium NEW tag was seen on this device; Dec 15 2026), `fi2-claw-pending` (a paid Claw Club try not finished yet, refunded on this device the next time the machine opens; Nov 21 2026), `fi2-home-tip-v1` (the day the "Add to your Home Screen" note showed on this phone; once per device, Nov 14 2026), `fi2-welcome-learn-v1` and `fi2-welcome-arm-v1` (smart welcome, Nov 14 2026: taps and ignores per suggestion kind, the 10% holdout arm),
`fi2-music-enabled`, `fi2-runner-hint-v1`, `fi2-music-volume`, `fi2-sound-muted`, `fi2-sound-volume`, `fi2-audio-mix`, `fi2-toy-hints-v1` and `fi2-toy-opened-v1` (the gashapon toy viewer's gesture hints and capsule openings seen; Nov 9 2026), `fi2-voice-enabled`,
`fi2-coach-voice`, `fi2-controls-flipped`, `fi2-battery-saver`, `fi2-time-of-day`, `fi2-time-of-day-v2`, `fi2-cards-field-v1`, `fi-card-dots`,
`fi2-last-visit-day-v1` (welcome-back is per device), `fi2-goal-replays-v1` (Goal replays on or off in live matches, Island settings; Nov 5 2026), `fi2-stick-sprint-v1` (Push stick to sprint on or off in live matches, Island settings; Nov 5 2026), `fi2-match-fx-v1` (Match effects Full or Light in live matches, Island settings; Nov 5 2026), `fi2-match-11-mode-v1` (kid or adult, default kid: the 11v11 live match's balance, "11v11 for grown-ups" in Island settings; read on the device that runs the match, so a shared match plays the owner's mode; Nov 7 2026), `fi2-match-haptics-v1` (Vibration on or off in live matches, Island settings, shown only where the browser can vibrate; Nov 7 2026), `fi2-match-phrases-v1` (Quick phrases on or off in live matches, Island settings: off hides the phrase button and everyone's phrase bubbles; Nov 7 2026), `fi2-npc-fresh-v1` (which NPC chat topics, challenges and openers this device has seen, so they do not repeat; a few hundred bytes, never synced; Nov 1 2026), `fi2-pinball-prefs-v1` and `fi2-pinball-tutorial-v1` (Futbol Pinball's last ladder pick + nudge switch, and its once-only tutorial hint; Oct 26 2026), `fi2-bug-pill-v1` (the Bug squad pill's first-shift tip was seen; Oct 21 2026), `fi2-multiplayer-allowed-v1` (the grown-up's Play-with-friends Allowed/Off switch, per device and never synced; Oct 22 2026), `fi2-bottle-open-date`, `fi2-idp-text-v1` (IDP v2 typed notes and the
strength words: child free text never leaves the device; Oct 9 2026), `fi2-coach-plays-v1` (Coaches Board plays: user decision Oct 9 2026, play names are typed text; coaches move plays between devices with the board's share link), `fi2-fuel-v1` (the energy bar, moved here Oct 12 2026: it refills on each device's first visit of the day and is redrawn as a float while walking, so it changed on every visit with no progress and made two copies of one island look different). `fi2-arcade-boards-v1` (arcade leaderboards, Oct 12 2026: the "This device" top 10s, the remembered three letters and picture, and the ids and claim secrets of this device's own island entries; docs/arcade-leaderboards.md)., `fi2-studio-sheet-v1` (the Kit Shop studios' phone panel size: a per-device layout choice; Oct 14 2026), `fi2-ball-draw-intro` (the Ball Studio's once-per-device draw intro; Oct 26 2026), `fi2-paintings-v1` (the Summit Isle easel's last few paintings, small WebP/JPEG pictures under a 300 KB budget: child-made content never syncs or leaves the device; Oct 14 2026), `fi2-swim-lesson-v1` (the swim lesson toast was shown on this device, Oct 15 2026), `fi2-tennis-r3-hint-v1` (Futbol Tennis: the once-per-device "hold, let go on gold" start-card hint was shown, Oct 26 2026), `fi2-water-firsts-v1` (analytics: this device already sent its first-wade / first-swim counts, Oct 15 2026), `fi2-mp-firsts-v1` (analytics, Oct 22 2026: this device already sent its first-party / first-hosted-party counts), `fi2-party-session-v1` (Party rejoin, Oct 22 2026: the active party's code, resume token and host key so a player who closed the tab can get back in from any tab; cleared when the party ends, is left or after 12 hours; never the first name, never in a save code or restore; docs/multiplayer-design.md "Party rejoin"), `fi2-shark-lesson-v1` and `fi2-ride-lesson-v1` and `fi2-ride-steer-hint-v1`, `fi2-dive-hint-v1`, `fi2-dive-lesson-v1` (the once-per-device dive spot breath lesson toast, Oct 16 2026) (the once-per-device shark and sea-animal ride lesson toasts, Oct 15 2026), `fi2-tree-kick-lesson-v1` (Summit Isle tree kick: the once-per-device strike lesson, Oct 15 2026), `fi2-stall-kick-lesson-v1` (fish stall kick: the once-per-device shooting lesson, Oct 15 2026), `fi2-fish-tutorial-v1` (the fishing ghost-hand tutorial was seen on this device), `fi2-fish-first-catch-v1` and `fi2-fish-run-hint-v1` (Nov 14 2026, fishing reach: this device's guaranteed first catch is done; the first-time run hint seen), `fi2-fish-easy-bite-v1` (Easy bite on in Island settings → Fishing: a longer bite window; Nov 6 2026), `fi2-install-v1` (a random install id for anonymous player counts in /admin, Oct 16 2026: never synced, removed when the save is deleted; §4.6) (the fishing Easy reel preference was removed on Oct 15 2026). (fi2-fish-photos-v1 and fi2-fish-weather-v1, fishing photo mode and the weather switch, were added and removed on Oct 15 2026 with those features: user decision, "too complicated".)

Public island (Nov 11 2026, phase 1, behind `NEXT_PUBLIC_PUBLIC_WORLD`; docs/multiplayer-public-island-plan-2026-11-11.md): `fi2-presence-mode-v1` (the people button's last choice: Just me / With other players / With friends), `fi2-public-hint-v1` (the one-time "other kids are here" card was shown) and `fi2-holdout-v1` (16 random bytes made once on this device that pick the 1-in-10 holdout arm, "Just me" by default; lib/multiplayer/holdout.ts). Device only: never synced, never sent anywhere (the arm itself is counted only as a total, mp:pub_arm_on / mp:pub_arm_hold). Kept apart from the analytics install id on purpose, because that id is sent (as pi) for anonymous player counts. The tab's world slot `fi2-world-session-v1` ({shard, resume token, time}; sessionStorage, per tab; added by the verify pass) is a device key too, never synced. Phase 2 (Nov 12 2026): `fi2-public-since-v1` ('old' / 'new': whether this device already had a finished island tour on its first flag-on visit; picks the one-time hint for existing players vs the first-time card for new players) is a device key, never synced.

Surfing and diving counts (Dec 26 2026): `fi2-sea-days-v1` (the day this device first came to the island and the last days it surfed and dived, so "do they come back" can be counted; no key with Do Not Track; the days are never sent, only a count of one).

**C. Never synced**

- Session-only: `fi2-join-cam-v1` (live-match camera angle), `fi-cv-tab` (sessionStorage: this tab is testing the camera views, so the game's own returns keep the test; removed by a plain /play; Dec 17 2026), `fi2-s2-on` (sessionStorage: the tab's stadium decision repeated on the room / resume return page; Dec 16 2026), `fi2-parent-gate-lock-v1`, `fi2-arcade-departure-v1`, `fi-card-back-tab`, `fi2-dev-unlock-toast`, and the
  analytics `fi-visit` / `fi-visit-off`.
- Developer-only: `fi2-cards-dev-v1`, `fi2-cards-dev-progress-v1`, `fi2-card-trade-dev-v1`, `fi2-ride-dev-paths-v1`,
  `fi2-path-art-source`.

**What already helps:**
- Most stores carry a `version` field and a sanitiser (`sanitizeArcadeWallet`, `sanitizeKonbini`, `sanitizeFishbook` and so
  on), so a restored save is validated by the same code that reads local saves.
- Quiz growth is a precedent for migrations (`migrateQuizGrowth`).
- `welcomeBack.ts` has `hasSavedProgress`, and `lib/grownups/progress.ts` builds a summary from raw saves through a storage
  port, which is reusable for the restore preview.
- The arcade wallet already has `merge()` keyed by run id, used across tabs.

**Size estimate.** This is estimated from the data shapes and has not been measured; measure it in build step 1.

| Part | Size |
|---|---|
| Quiz answers, all 486 questions in 96 lessons | 12.5 KB (computed from `quizManifest.json`) |
| Full card binder (~450 names) | ~7 KB |
| Lesson review records | ~10–15 KB |
| Everything else (fishbook 56 species, jobs, konbini, books, passport, IDP and more) | ~10–20 KB |
| Arcade wallet ledger | **No size cap.** Every coin credit and spend is a receipt of ~100–130 B; at 10–20 a play day that is ~1–2.5 KB a day |

| Player | Raw JSON | gzip |
|---|---|---|
| New player | < 2 KB | |
| Typical month-1 player | ~10–30 KB | |
| Completionist after a year (~70 play days) | ~150–250 KB, mostly the wallet | ~30–50 KB |

Recommendation: before sync, add wallet compaction. Fold receipts older than 90 days into one per-game total plus the ids
that still prevent double credit.

**Limits.**
- Cap a save at **512 KB raw / 192 KB gzip** (gzip cap raised from 128 KB on Oct 15 2026 for the fishing log). The server rejects anything bigger and the client shows "Can't save, ask a
  grown-up". That is far under localStorage's ~5 MB.
- `fetch(..., {keepalive:true})` and `sendBeacon` allow only **64 KB** a request, so the client gzips with the built-in
  `CompressionStream` (Safari 16.4+, Chrome, Firefox).
- If the gzip is still over 64 KB, the save is sent while visible, not on page hide.

### 4.2 Snapshot format

```json
{ "format": 1,                // snapshot envelope version
  "game": "2026-10-09",       // build/day of the client that wrote it (debug only)
  "keys": { "fi2-player-cards-v1": "[\"Marta\",…]", "…": "…" } }  // raw localStorage strings, allowlisted keys only
```

- The values are the raw strings, so each store's own `version` and sanitiser stay the source of truth.
- If the envelope `format` ever changes, the server keeps a converter. Old clients that see a newer `format` show "Please
  refresh to get the latest island" and never overwrite.

### 4.3 When it saves (heat-safe: no polling, no loops)

- **A dirty check.** On each trigger, the client builds the snapshot string and compares a cheap hash (FNV-1a) with the last
  synced hash. If nothing changed, it sends nothing.
- **Triggers:**
  1. `visibilitychange` to hidden, and `pagehide`, with keepalive.
  2. After milestone events the stores already dispatch (lesson complete, graduation, purchase, card added), debounced to at
     most one save every 2 minutes while visible.
  3. On boot, one small `check` request: does the server have a newer revision?
- **Expected traffic:** about 1 check plus 1–3 saves a visit. The model below uses 3 calls a visit.
- **Phone cost:** no work while playing. `JSON.stringify` of ~50 KB plus gzip takes a few ms, only at those moments.

### 4.4 Two devices (conflicts): one code, one island

The server keeps an integer `rev`. Every save sends `base_rev`. **Kids are never asked to choose** (user decision, Oct 12 2026:
the "Which island do you want?" chooser confused players, often over two copies that looked the same). The rule is **newest
wins, with a backup**.

- **Boot `check`, server rev newer, no unsaved local changes:** the client takes the server copy quietly (it applies the copy
  and reloads once, behind the existing loading screen).
- **Boot `check`, server rev newer, local changes too**, **a save that meets a newer `rev` (409)**, or **a remembered page-hide
  conflict:** the client downloads the server copy once (`lib/saves/client.ts` `settleWith`) and:
  1. **It is ours** (identical to this island, our last confirmed save, or a hash in the `sent` list of saves whose answer was
     lost while the page unloaded): take its `rev` and save this island on top. Nothing is set aside.
  2. **Otherwise the copy played most recently wins.** Each snapshot carries `played` (ms): when that island last changed on the
     device that saved it. The device tracks it in `fi2-save-played-v1` `{hash,at}`: whenever the progress fingerprint
     (`progressHash`, the snapshot hash without `PLAYED_IGNORE_KEYS`) moves, the island was played now. It is looked at on every
     save trigger (no timer), and a tab hiding always stamps it. The server pulls a `played` more than 5 minutes in the future
     back to its own clock. Older saves without `played` count from the start of their `game` day.
     - A copy with **no progress** (`hasProgress`) never beats one with progress, whatever the clocks say.
     - A **tie** on the clock goes to more progress (`progressRank`: lessons, quiz answers, cards, coins).
  3. **The loser is kept whole** as the 7-day on-device backup (`fi2-save-backup-v1`, with its `played` time), unless it holds
     nothing of its own: a server copy whose progress fingerprint equals this island's, or this device's copy when its progress
     equals its last confirmed save (`SyncState.p`). That way a trivial copy never pushes out a real one.
  4. **Coins are never added across copies.** One whole island is kept and the other is set aside whole; nothing is merged.
- **When the saved copy wins**, applying it needs a reload. That happens at a start (behind the loading screen) or when the tab
  comes back. During play (a milestone save) it waits: the conflict is remembered silently and settled at the next start or
  return. A page-hide save that meets a conflict also only remembers it (there is no time to download).
- **Coming back to a tab** (`visibilitychange` → visible) **or opening a room** (arcade, Konbini, museum: `resumeCheck`): a
  remembered conflict is settled. One `check` runs as on start when an earlier save was never answered (`sent` is not empty:
  the previous page's page-hide save landed after its page was gone, which in the rooms is nearly every time), or after at
  least a minute away, so a device left open adopts what another device played meanwhile before the kid carries on there.
  Before Oct 12 2026 a room never checked, so hopping from room to room met a silent conflict on every page-hide save and
  nothing reached the server until the island started again.
- **One save job at a time per tab:** the start check and the saves never overlap (a save landing mid-check used to look like
  another device). Other tabs share the `sent` list and the sync state, which is re-read after every download, and a tab whose
  save meets another tab's newer `rev` simply saves again on top of it.
- **Grown-up restore:** Settings → My save code (and For grown-ups → Saving progress) shows **"Restore the other island from
  <day>"** while a backup is held. In Settings it opens the parent gate first. The confirm screen shows the other copy's summary,
  and **Restore the other island** swaps it in, keeps the current one as the backup (so it can be switched back the same way),
  and marks it played now, so it becomes the newest copy on the server too.
- **Known limit:** two devices played at the very same time with one code (two kids sharing a code) keep replacing each other's
  copy on the server. Each device keeps its own island and the other's latest copy in its backup.

**Why the chooser kept appearing (Oct 12 2026 investigation).** Reproduced in `tests/game-saves.cjs` against the old client:
- **Two tabs of one island.** A tab-switch page-hide save met the other tab's save from the same `rev`. The page was still
  alive, so the conflict event opened the chooser right away, over two copies with the same coins, cards and lessons. The same
  happened for two page-hide saves in a row whose answers were lost (an app switch on a tablet).
- **Keys that change by themselves.** `fi2-fuel-v1` refilled on each device's first visit of the day and was redrawn as a float
  while walking, so every visit made the island "changed". It is now a device key (§4.1 B). Card offers re-rolled on view,
  backpack and vending "seen" marks, announced flags and on-mount migrations still sync, but they no longer count as playing
  (`PLAYED_IGNORE_KEYS`).
- **The start check racing a save** in the same tab. Now serialised.
- The old chooser summary (coins · cards · lessons) hid what really differed, which is why the two cards looked identical.
- A dev-only log (`[saves] two copies met: keys that differ`, `NODE_ENV=development`) lists the differing keys whenever two
  copies meet.

### 4.5 Supabase tables and RLS

This follows `supabase/migrations/20261007_analytics.sql`:
- RLS is on with **no policies**.
- `anon` and `authenticated` get no grants.
- Only the server, with `SUPABASE_SERVICE_ROLE_KEY`, can reach the data, through `security definer` functions that do each
  step atomically.

```sql
create table public.game_saves (
  id             uuid primary key default gen_random_uuid(),
  code_hash      bytea not null unique,              -- HMAC-SHA256(SAVE_CODE_PEPPER, normalised code); 32 bytes
  code_version   smallint not null default 1,        -- word-list version (lists only ever grow)
  snapshot       jsonb not null,                     -- §4.2 envelope, allowlisted keys only
  snapshot_bytes integer not null check (snapshot_bytes <= 524288),
  rev            integer not null default 1,
  created_on     date not null default current_date, -- day granularity only
  last_used_on   date not null default current_date, -- drives the 12-month deletion
  guardian_id    uuid null                           -- phase 2b (IDP P1); null for every save in phase 1
);
alter table public.game_saves enable row level security;
revoke all on public.game_saves from anon, authenticated;

create table public.save_throttle (                  -- failed-restore counters; purged nightly
  bucket   text not null,                            -- 'ip:'||hmac(daily salt, ip)  or  'global'
  window   timestamptz not null,                     -- 10-minute window start
  failures integer not null default 0,
  primary key (bucket, window)
);
alter table public.save_throttle enable row level security;
revoke all on public.save_throttle from anon, authenticated;
```

Functions (all `security definer`, callable only by `service_role`):
- `save_create(hash, snapshot)`: inserts; a unique violation (code collision) makes the route generate a new code.
- `save_check(hash)`: returns rev.
- `save_put(hash, base_rev, snapshot)`: compare-and-set; returns the new rev, or a conflict.
- `save_restore(hash, ip_bucket)`: checks the throttle, returns the snapshot or nothing, and records failures.
- `save_delete(hash)`.
- `save_purge()`: run nightly by the existing `/api/cron/analytics`, or a new cron. It deletes saves with
  `last_used_on < now() - 12 months` and throttle rows older than 1 day.

The daily IP salt reuses the analytics salt approach: random per day, deleted nightly, so throttle rows can't be linked
across days.

**API routes** (Node runtime, `no-store`, POST only, the **code only ever in the JSON body**, never in a URL, header or log):

| Route | Purpose |
|---|---|
| `POST /api/save/create` | Body: first snapshot. Returns `{code}`. |
| `POST /api/save/check` | Returns `{rev}`, or a generic "not found". |
| `POST /api/save/sync` | Body: `{code, baseRev, snapshot(gzip)}`. Returns `{rev}`, or 409 `{rev}`. |
| `POST /api/save/restore` | Returns `{rev, snapshot}`, or a generic failure. |
| `POST /api/save/delete` | Deletes the save. |

Request bodies are capped like `/api/visit`'s `readCapped`. The server re-validates each key against the allowlist, drops
unknown keys, and strips IDP free text.

### 4.6 What we never store

- Name, nickname, age, birthday, email, phone, photo, voice or location.
- IP address and user agent: only a day-salted hash, and only inside the throttle table for a day.
- The code itself: only its keyed hash. The client keeps the code in localStorage as `fi2-save-code-v1` so it can sync and
  show "My code".
- Any analytics link: the save id never appears in analytics, and analytics hashes never appear in saves. (Oct 16 2026: one
  one-way link, below.)
  - Oct 15 2026 (live sessions, `supabase/migrations/20261018_analytics_live.sql`): a session's start carries two yes/no
    marks, "this device has played before" and "a save code is active on it" (`analytics_sessions.is_returning` / `has_code`),
    never the code, its hash or the save id. The visit counter records the country and region a device connects from, the
    website that linked to the island and a campaign tag (`?from=` / `utm_*`), and session activity, all without names,
    accounts, IP addresses or precise location; the owner sees this in /admin as anonymous sessions (a 6-hex salted `sid`),
    and day reports hide rows under 3 sessions. `/privacy` §7 says so.
  - Oct 16 2026 (players, `supabase/migrations/20261019_analytics_day_sessions.sql`; user: "i basically want to know by
    individual level"): /admin can also look back at each day's anonymous sessions (the 14 kept days) and group them by player.
    A start carries one player key: the save code when one is active, else the device's random install id (`fi2-install-v1`,
    16 random bytes, a device key in §4.1 B). The server stores only `analytics_sessions.player_id` = HMAC(analytics salt,
    the code's keyed hash, or the install id), never the code, the code hash, the save id or the raw install id; /admin shows
    6 hex of a further hash. Deleting the save removes the install id from the device; analytics rows go after 14 days.
    `/privacy` §7 ("Players") says so in plain words.
- **Free text typed by a child.** The IDP's "My strength" (80 characters) and reflection notes (280 characters) could contain
  a name or a school.
  - In v1 the snapshot keeps the IDP's structured choices (focus, tags, review ticks), and the text stays on the device.
  - The printable report's first name is already never stored (`lib/grownups/report.ts`).
- Device preferences and session data (§4.1 B, C).

### 4.7 Deletion and retention

- **"Delete my save"** is in Settings and For grown-ups, behind ParentGate.
  - Confirm screen: *"This deletes your saved island from our server. This device keeps its game."*
  - The row is deleted immediately (hard delete), and the client removes `fi2-save-code-v1`.
- **Inactivity:** a save not used for 12 months is deleted by the nightly purge.
- **Backups.** Supabase Pro backups roll off after 7 days, so a deleted save is fully gone within 7 days. State this in the
  retention policy.
- A written **data retention policy** (purpose: let the player continue their game; need: until deleted or 12 months
  unused; timeframe: as above) is required by COPPA §312.10 if the code counts as personal information, and is good practice
  anyway (ICO standard 8).

---

## 5. Security

### 5.1 Code entropy

- The code is 3 words from a 1,024-word list (10 bits each) plus a number 100–999 (9.8 bits): **about 39.8 bits, 9.7 × 10¹¹
  codes.**
- The word list must be:
  - easy to read and say (mostly 1–2 syllables): football words, plus island words already in the game (fish, fruit, colours,
    animals);
  - unique in the first 4 letters, so autocomplete is certain;
  - free of homophones and of rude or scary words, including rude combinations: review the generated triples against a
    blocklist;
  - shown with a picture where one exists.
- The server generates codes with `crypto.randomInt`. Kids never choose them, which avoids weak codes like `goal-goal-goal-1`.

Guessing risk (an attacker types random codes):

| Saves stored | Chance one guess hits *some* save | Hits per month at the global cap (12k failed tries a day) |
|---|---|---|
| 10k | 1 in 97 million | ~0.004 |
| 100k | 1 in 9.7 million | ~0.04 (about one every 2 years) |
| 1M | 1 in 970k | ~0.4: move to 4 words or a 4-digit number (old codes keep working) |

A hit reveals only someone's game progress: no personal information. That is why ~40 bits plus limits is proportionate.
Three words plus a 2-digit number (36.5 bits) is 8× weaker; take it only if testing shows kids struggle with 3 digits.

### 5.2 Rate limits and brute force

- **Vercel WAF** (the rules staged today are log-only; publishing them is the user's step):
  - `/api/save/restore` and `/api/save/check`: **60 requests a minute per IP**. A class of 30 behind one school IP must still
    work.
  - `/api/save/create`: **30 a minute per IP**.
  - Under Attack Mode or bot protection, the save routes are treated like the other `/api` routes.
  - WAF rate limiting is about $0.50 per million allowed requests: cents here.
- **Server checks**, in `save_restore` (atomic):
  - **Per IP:** 10 failed restores per 10 minutes, then "take a break" for 10 minutes. Success resets the count.
  - **Global breaker:** more than **500 failed restores in an hour site-wide** (normal is far below that) switches restore to
    "Ask a grown-up". That needs ParentGate plus a short pause (and Vercel BotID, if enabled), until the hour rolls over.
    This caps a distributed attack at about 12k guesses a day.
- **Constant-shape responses.** A wrong code and a throttled code look the same to a script: same status, body and timing,
  with a small fixed delay. There is no "code exists" signal anywhere, including `check` and `delete`.
- **Keyed hashing.** `SAVE_CODE_PEPPER` is a Vercel env secret and is not in Supabase, so a leaked database alone can't be
  brute-forced offline. Rotating the pepper needs a dual-hash migration window; document it.
- **Creation abuse.** Per-IP and global creation caps (for example 2,000 a day site-wide) plus the 512 KB size cap stop
  storage-filling.
- **XSS exposure.** The code sits in localStorage, so any XSS could read it. Keep the existing strict content rules (no
  third-party scripts; the external links are already gated).

---

## 6. Legal checklist and grown-ups copy

### 6.1 Checklist

- [ ] **[LAWYER]** Confirm a server-generated save code, used only to load the player's own progress, is either not
  "personal information" or falls under §312.5(c)(7) support for internal operations, so it needs no parental consent.
- [ ] **[LAWYER]** COPPA online notice (privacy policy page). The 2025 rule requires naming the internal operations the
  identifier serves and how it is kept to them. Include the **written data retention policy** (§312.10) and the **written
  information security program** (§312.8).
- [ ] **[LAWYER]** GDPR / UK GDPR:
  - Lawful basis, probably contract or legitimate interests rather than consent. Article 8's age limits (13–16 by country)
    apply only to consent-based processing.
  - Pseudonymous data is still personal data, so honour erasure (the delete button) and access (the backup download).
- [ ] **ICO Age Appropriate Design Code:**
  - A short **DPIA** (standard 2).
  - High-privacy defaults: saving is opt-in, on a "Get my code" tap (standard 7).
  - Data minimisation, with no free text (standard 8).
  - No nudges: "Not now" is equal and nothing is lost by skipping (standard 13).
  - Child-friendly transparency at the point of use (standard 4).
- [ ] **[LAWYER]** Phase 2a "send the code to a grown-up, email not stored": confirm (c)(2) or (c)(3) fits, and the wording
  of that one email.
- [ ] **[LAWYER]** Phase 2b guardian accounts: direct notice, email-plus or text-plus consent (internal use only, no
  disclosure), parent review and delete, a 25-day-style deletion of unconfirmed parent emails, and EU/UK parental consent.
- [ ] **Supabase:**
  - The DPA is signed.
  - The region is chosen and the subprocessor is disclosed.
  - The project is on **Pro before launch**: Free has no backups and pauses inactive projects.
- [ ] **App Store, if it ever ships:**
  - In-app delete (5.1.1(v), already planned).
  - No third-party login or SDK in the kid flow (1.3, 5.1.4).
  - Parent-only functions behind the parental gate (the existing ParentGate).
  - If any third-party login is added for parents, offer Sign in with Apple too (4.8).
- [ ] Watch US state laws for kids (for example the California Age-Appropriate Design Code, under litigation) **[LAWYER]**.

### 6.2 Grown-ups copy changes (`components/GrownUps.tsx`, "Privacy")

The privacy list has two problems:
- It says "No accounts and no sign-up… saved only in this browser", which becomes false.
- **It still names "Vercel Web Analytics", which was removed on Oct 7 2026** (the counter is now first-party, cookie-free,
  `lib/analytics/*`). Fix this now, independent of accounts.

Proposed text:

> - **No sign-up.** We never ask a child for a name, age, email or photo.
> - **Save code (optional).** If your child taps "Get my code", the game makes a random code (three words and a number) and
>   keeps a copy of their game progress on our server: coins, cards, lessons and settings inside the game. The code is the
>   only way to open it; we can't see who it belongs to. Notes typed into the coach plan stay on this device.
> - **Keep the code safe.** Print the code card or take a photo. We can't recover a lost code.
> - **Delete any time.** "Delete this save" removes it from our server straight away (backups clear within 7 days). Saves
>   not used for 12 months are deleted automatically.
> - Without a save code, progress stays only in this browser; clearing this site's data deletes it.
> - The website counts visits with its own counter: no cookies and no personal identifiers. It never receives progress,
>   plans, notes, names or save codes.
> - No ads and no chat with other players. Printing a report or plan happens on this device.

---

## 7. Build plan, effort and cost

### 7.1 Steps (one developer; about 8 days for phase 1)

| # | Step | Days |
|---|---|---|
| 1 | Snapshot module: key allowlist (§4.1), IDP text stripping, size measurement on real saves, apply-and-reload, 7-day local backup, wallet compaction | 1.5 |
| 2 | Word list (1,024 words + pictures where we have art) and code generation; normalise and autocomplete; offensive-triple check | 1 |
| 3 | Migration (`game_saves`, `save_throttle`, functions, RLS) plus a test on throwaway Postgres like `tests/admin-analytics.cjs` | 1 |
| 4 | API routes, HMAC pepper, throttles, constant-shape responses; WAF rules staged | 1 |
| 5 | Onboarding steps 1/1b, "I have a save code", Restore R1/R2, two-device handling (now automatic, §4.4) | 1.5 |
| 6 | Settings card, For grown-ups card, printable code card (reusing `printHtml`), delete flow | 1 |
| 7 | Sync triggers (hide / milestones / boot check), 409 handling, offline retries; no timers while idle | 0.5 |
| 8 | Privacy page, retention and security policies, copy; e2e on phone + tablet + a school-IP scenario | 0.5 |

Optional extras:
- Option 5 backup file: +1 day.
- Phase 2a email to a grown-up: +2 days, plus an email provider and legal review.
- Phase 2b guardian accounts with IDP P1: +4–6 days for the save side alone.
- Automatic per-key merge (§4.4): +2 days.

### 7.2 Running cost

This uses the investor cost model's assumptions (`costs/body.html`: 6 visits per player a month, server calls at $0.60 per
million plus ~$0.128 per active-CPU hour, Supabase Pro $25 from 10k players, a bigger database server from 50k). The
assumptions below are deliberately high: **every** player has a save, and each visit makes 3 save calls (1 check plus 2
saves).

| | 10k players | 100k players |
|---|---|---|
| Save calls a month (6 visits × 3) | 180k | 1.8M |
| Vercel function calls + CPU (~10 ms active each) | ~$0.20 | ~$1.75 |
| Vercel WAF rate-limit rule (if applied to every save call; restore-only would be cents) | ~$0.10 | ~$0.90 |
| Upload transfer (~30 KB gzip × 2 saves × visits) | ~3.6 GB, inside the 1 TB included | ~36 GB, inside the 1 TB included |
| Supabase rows / storage | 10k rows ≈ 0.1–0.3 GB | 100k rows ≈ 1–3 GB (a year of churned saves ≈ 3–6 GB), inside Pro's 8 GB |
| Supabase writes | ~2.5 an hour | ~1.2M updates a month (~0.5 a second average), fine on the base compute |
| Supabase plan | Pro $25 (already in the model from 10k) | Pro + the +$5 compute step from 50k (already in the model) |
| **Extra cost from saves** | **≈ $0–1 / month** | **≈ $3–6 / month** |

Watch for:
- Disk over 8 GB at about $0.125 per GB a month. That happens only at roughly 1M+ saves or with no wallet compaction.
- Phase 2 email at roughly $0–20 a month.

---

## 8. Open questions for the user

1. **Code shape.** Three words plus a **3-digit** number (recommended, about 40 bits), or plus a 2-digit number (easier, 8×
   weaker)? Do you want a picture beside each word (art for up to 1,024 words, or pictures only where we already have art)?
2. **Where the save step goes.** Right after "pick your player" (recommended), or as the last step before Explore? Either way
   it is skippable, with "I have a save code" on the first screen.
3. **Supabase Pro at launch?** It is recommended regardless of player count: Free has no backups and pauses idle projects,
   and saves are data kids care about.
4. **Retention.** Is 12 months of inactivity before deletion OK? 6 months is more minimal; 24 months is kinder to seasonal
   players.
5. **IDP notes.** Keep the coach-plan free text on the device (recommended), or sync it after a grown-up turns it on?
6. **Two devices.** ~~Is a simple "Which island do you want?" chooser OK for v1?~~ Decided Oct 12 2026: no chooser. Newest
   wins, with a 7-day backup a grown-up can restore (§4.4). Merging was not chosen: one whole copy is always kept.
7. **Phase 2.** Do you want "send my code to a grown-up's email" (one email, address not stored), and which email provider?
   Is there a lawyer or privacy-review budget for that and for the IDP P1 guardian accounts?
8. **Device settings.** Should volume, music, controls and battery saver stay per device (recommended), or travel with the
   save?
9. **Privacy policy page.** There is no standalone privacy policy page today, only the grown-ups section. Do you want one at
   `/privacy` (needed for the COPPA online notice and for any App Store listing)?
10. **Publishing the staged WAF rules.** Can the save routes go straight to enforce mode, rather than log-only like today's
    rules?

---

## Sources

Law and platform rules:
- COPPA Rule text, 16 CFR Part 312:
  - [§312.2 definitions](https://www.law.cornell.edu/cfr/text/16/312.2)
  - [§312.5 consent methods and exceptions](https://www.law.cornell.edu/cfr/text/16/312.5)
  - [§312.10 retention](https://www.law.cornell.edu/cfr/text/16/312.10)
- 2025 amendments, dates and internal-operations disclosure:
  - [Davis Polk](https://www.davispolk.com/insights/client-update/ftc-prioritizes-coppa-enforcement-new-compliance-obligations-take-effect)
  - [Latham & Watkins](https://www.lw.com/en/insights/2025/05/ftc-publishes-updates-to-coppa-rule)
  - [Hunton](https://www.hunton.com/privacy-and-cybersecurity-law-blog/ftc-publishes-final-coppa-rule-amendments)
  - [Lowenstein](https://www.lowenstein.com/news-insights/publications/client-alerts/ftc-finalizes-updates-to-coppa-rule-what-you-need-to-know)
  - [Mondaq](https://mondaq.com/unitedstates/privacy-protection/1771468/enforcement-begins-soon-for-significant-coppa-rule-amendments)
- [ICO Age Appropriate Design Code (PDF)](https://ico.org.uk/media/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services-2-1.pdf)
- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (1.3, 4.8, 5.1.1(v), 5.1.4)

Products:
- Khan Academy:
  - [under-13 login options](https://support.khanacademy.org/hc/en-us/articles/202487460-If-my-child-is-under-age-13-what-login-options-are-there-)
  - [Parent Quick Start](https://support.khanacademy.org/hc/articles/360040168512-Parent-Quick-Start-Guide)
- Scratch, parent email confirmation for under-16s: [Scratch forum](https://scratch.mit.edu/discuss/topic/700120)
- Duolingo ABC:
  - [Common Sense privacy evaluation](https://privacy.commonsense.org/evaluation/Duolingo-ABC---Learn-to-Read)
  - [policy provision: parent email](https://conductatlas.com/platform/duolingo/duolingo-privacy-policy/provision/CA-P-022500/parent-email-notification-of-child-privacy-practices/)
- PBS KIDS:
  - [privacy policy](https://api.pbskids.org/privacy)
  - [Common Sense review](https://privacy.commonsense.org/review/PBS-Kids)
- ABCmouse: [using an account on another tablet](https://support.abcmouse.com/hc/en-us/articles/34386902386839-Using-an-ABCmouse-Account-on-Another-Tablet)
- Prodigy: [parent progress support](https://prodigygame.com/blog/learning-progress-support)
- Epic: [student class-code login](https://support.getepic.com/hc/en-us/articles/115001263046-How-do-my-students-log-into-my-educator-classroom)
- ClassDojo: [student QR code login](https://help.classdojo.com/hc/en-us/articles/360023367251-How-Students-Can-Login-With-an-Individual-QR-Code)
- Clever Badges: [EdSurge](https://edsurge.com/news/2016-04-19-a-clever-use-of-qr-codes-to-help-students-log-in)
- Minecraft Education: [sign-in requires a school account](https://learn.microsoft.com/en-us/training/modules/minecraft-intro-game-based-learning/download-sign-in)
- Toca Boca (Sago Mini help): [moving progress between devices](https://help.sagomini.com/article/761-can-i-transfer-my-toca-boca-jr-classics-progress-from-one-device-to-another)

Pricing:
- Vercel:
  - [pricing](https://vercel.com/pricing)
  - [WAF rate limiting](https://vercel.com/docs/vercel-waf/rate-limiting)
- Supabase:
  - [pricing](https://supabase.com/pricing)
  - [2026 summary](https://makerkit.dev/blog/saas/supabase-pricing)

Some product facts come from vendor help pages that blocked automated reading (Khan Academy, ABCmouse). Their summaries were
taken from search snippets, so re-check them before quoting them publicly.
