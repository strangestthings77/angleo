<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Angleo

Website + blog of Nicole Kurek — business English trainer, Polish-language audience. Content
and URLs migrated from the Webflow site at angleo.pl; redesigned as a premium editorial site.

## Stack

- Next.js 16.4.2 (App Router, `cacheComponents` on), React 19.3.0
- Tailwind 4 — `@import 'tailwindcss'` in `app/globals.css`; tokens in
  `app/styles/tokens.css`. **No `tailwind.config.*`.**
- TypeScript (strict), ESLint + Prettier
- Content: MDX in repo (`@next/mdx`) — post bodies in `content/blog/*.mdx`, post metadata
  in `content/blog/posts.ts`, site copy in `content/site.ts`
- Booking: custom UI on Cal.com API v2 (`lib/cal.ts`, server only) — see "Booking" below
- Auth + DB: Supabase (`@supabase/ssr`), student area under `/panel`, admin under `/admin`
- Hosting: Vercel

## Commands

```bash
pnpm dev            # dev server
pnpm build          # production build — run before claiming things compile
pnpm check          # format:check + lint + typecheck — the gate
pnpm test           # vitest (lib/*.test.ts)
pnpm dict:import    # (re)load the EN→PL dictionary into Supabase
pnpm check:meta     # meta & OG audit (needs a build + running server)
```

`check:meta` runs `scripts/check-meta.mts` through `tsx` (ESM, for top-level await) rather than
`node --experimental-strip-types`, because the pinned Node (`.nvmrc`) is 20.x.

<!-- BEGIN:altalogy/tooling -->

Formatting and linting are enforced by a pre-commit hook and by CI. After editing files,
run `pnpm check` and fix what it reports. Never commit with `--no-verify`.

- **Formatting is Prettier's** — don't hand-format, don't argue with its output.
- **Tailwind class order is automatic.** Write classes in any order; the formatter sorts.

<!-- END:altalogy/tooling -->

## Project structure

```text
app/                           # Routes + root layout (html/body/fonts)
  page.tsx                     # / — landing: hero, credentials, offer, topics, blog, quote, CTA
  blog/page.tsx                # /blog — featured + all posts, category chips
  blog/[slug]/                 # /blog/<slug> — article
  blog-post-categories/[slug]/ # category listing (old Webflow URL kept)
  o-mnie/ · umow-lekcje/       # about · booking (custom Cal.com calendar)
  api/booking/                 # POST create booking · slots/ GET availability
  styles/                      # tokens.css, utilities/layout.css
components/
  ui/                          # Section, Container, Button, Icon
  text/                        # Heading, Text, Eyebrow, Accent (*word* → italic accent)
  blog/                        # PostCard/PostGrid, FeaturedPost, PostMeta, CategoryChips
  marketing/                   # InkPanel, PageHero, SectionHeader, BookingCta, ContactList
  booking/                     # BookingWidget ('use client'): MonthCalendar, TimeSlots, BookingForm, BookingSuccess
sections/                      # Route-specific blocks: home/, blog/, about/, contact/
layouts/                       # MainLayout, Header, MobileMenu ('use client'), Footer
content/
  site.ts                      # All page copy, contact details
  blog/posts.ts                # Post metadata (newest first) + featuredSlug
  blog/categories.ts           # Categories (order = chips, topics, footer)
  blog/<slug>.mdx              # Post bodies
mdx-components.tsx             # Article typography + <Figure>
lib/
  blog.ts                      # Post/category helpers, formatDate (pl-PL), plural(), seoTitle()
  booking.ts                   # zod schemas + shared booking types
  cal.ts                       # Cal.com API v2 client ('server-only')
  rate-limit.ts                # Per-instance limiter for the booking routes
  metadata.ts                  # buildMetadata()
  meta-audit/                  # Meta & OG audit module
scripts/                       # check-meta.mts
public/images/                 # Portrait + blog/ covers and inline images
.altalogy/                     # Our working record
```

Import via `@/`. Never `../` across top-level folders.

```text
page → MainLayout → sections → Section → container → content
```

## Adding a blog post

1. Add the body as `content/blog/<slug>.mdx` (plain Markdown; images via
   `<Figure src="/images/blog/…" width={…} height={…} alt="…" />`).
2. Add an entry to `posts` in `content/blog/posts.ts` (keep newest first). `excerpt` is the
   card copy; `description` must be 50–160 chars for the meta audit.
3. Put the cover in `public/images/blog/<slug>.jpg` (≤1600px wide).

Titles over 60 chars are trimmed for `<title>` by `seoTitle()`; the on-page title is untouched.

## Booking (Cal.com)

Custom booking flow on `/umow-lekcje#rezerwacja`; Cal.com is only the backend (availability,
calendar sync, Google Meet link, confirmation/reschedule emails).

```text
BookingWidget (client) → GET /api/booking/slots → lib/cal.ts → Cal.com GET /v2/slots
                       → POST /api/booking      → lib/cal.ts → Cal.com POST /v2/bookings
```

- **Env:** `CAL_API_KEY` (server only — never `NEXT_PUBLIC_`), `CAL_EVENT_TYPE_ID`.
- **Only `/umow-lekcje` talks to Cal.com, and only on www.angleo.pl.** `calEnabled()` (`lib/cal.ts`)
  is true on Vercel production or with `CAL_ENABLED=1`; elsewhere (dev, builds, previews) the
  booking page shows a note instead of the calendar. Every environment shares one API key and
  its limit (120 requests / min) — a 2026-12 burst of 130 `/panel` renders, each calling Cal.com,
  hit it. Nothing else may call Cal.com: lesson length is copy (`site.booking.lessonLength`,
  FAQ answer) — keep it in step with the event type's duration (45 min).
- **Booking window = Cal.com's setting** (event type → Limits → "Limit future bookings"; Nicole
  changes it there, the site follows within minutes). `getBookingHorizonDays()` (`lib/cal.ts`)
  turns it into an outer bound — calendar/business days as set, 90 for rolling windows, a date
  range's end, 60 when unset — and Cal.com's `/slots` trims to the exact rule itself. The widget
  fetches that range once and only pages to the last month with a free slot; the slots route
  clamps to it and the booking route rejects starts beyond it.
- **API versions:** slots `2024-09-04`, bookings `2026-02-25`, event types `2024-06-14`
  (`cal-api-version` header; wrong value silently falls back to an older contract).
- **Plan:** hosted API v2 needs a paid Cal.com plan (Teams+); the free plan has no API access.
- **Signed-in booking:** `/umow-lekcje` reads the session (`getViewer()`, inside Suspense). Signed-in
  users don't see name/email fields; `/api/booking` takes both from the account and ignores
  client values. The timing trap applies to anonymous visitors only.
- **Spam:** honeypot field `website`, 3 s timing trap (`renderedAt`), rate limit 5 bookings /
  10 min / IP and 60 slot queries / min / IP (per instance — best effort on serverless).
- **Time zones:** the widget uses the visitor's browser time zone; Cal returns slots grouped
  by local date in that zone. Date math in `components/booking/dates.ts` is UTC-only.
- The event type (for the booking window) is read via `getEventType()`, `'use cache'` with
  `cacheLife('minutes')`.

## SEO

- **Domain:** `https://www.angleo.pl` (apex redirects to www). `lib/site-url.ts` hard-wires it for
  production — never trust `NEXT_PUBLIC_SITE_URL` / `SITE_URL` (they once pointed at
  angleo.vercel.app, so canonicals and the sitemap sent Google there). `next-sitemap.config.js`
  mirrors it; `angleo.vercel.app` 308-redirects to www (`next.config.ts`).
- **Target phrases:** "lekcje angielskiego (biznesowego) online", "angielski biznesowy". Home
  `<title>`/description live in `site.title` / `site.description`; titles ≤ 60, descriptions
  50–160 chars (`pnpm check:meta` against a running build).
- **Structured data** (`lib/structured-data.ts`, rendered by `components/seo/JsonLd.tsx`):
  organisation + Nicole + website on every page (root layout), `FAQPage` built from the FAQ
  exactly as rendered (`sections/home/Faq.tsx`), `ProfilePage` on `/o-mnie`, `BlogPosting` +
  breadcrumbs on posts. Facts only — no prices, ratings or reviews.
- **Share image:** `public/og.jpg` 1200×630 (re-render from a temporary page with headless Chrome
  if the hero changes). SVG previews don't work on Facebook / LinkedIn.
- **Renamed slugs:** posts with English Webflow-template slugs were given Polish ones (2026-11);
  `renamedPosts` in `next.config.ts` 308s the old post URLs and cover paths. Renaming a post
  again → add the old slug there, never just drop it.
- **City searches** ("Kraków lekcje angielskiego"): lessons are online-only, so no per-city
  pages (doorway-page risk). The FAQ "dostępne w moim mieście?" answer names the cities and
  `site.citiesServed` lists them as `areaServed` in the structured data — keep the two in step.
- **Google Analytics (GA4 `G-KMVJQJ71Y8`, `lib/analytics.ts`):** `CookieConsent` (root layout)
  shows a Polish banner; gtag.js loads **only after "Akceptuję"** and **only on www.angleo.pl**
  (never localhost/previews). Choice in `localStorage` (`angleo-cookie-consent`); footer
  "Ustawienia cookies" reopens it; revoking clears `_ga*` cookies. Route changes are counted by
  GA4's enhanced measurement (history events) — no manual `page_view`.
- **Privacy policy** `/polityka-prywatnosci` (text in `content/legal/polityka-prywatnosci.mdx`,
  linked from the footer and the cookie banner). It lists every tool that touches personal data
  (Cal.com, Google, Supabase, Vercel) — adding a tool or a new data field → update it and bump
  `UPDATED` in the page.
- **Polish line breaks:** `bindShortWords()` keeps one-letter words off line ends (`Accent`).
- **Unlaunched pages** must 404 (not render empty) and stay out of the sitemap.

## Auth & student area (Supabase)

```text
proxy.ts → lib/supabase/proxy.ts   refreshes the session cookie; /panel, /admin → /logowanie if signed out
                                   (never redirects away from /logowanie — that caused a reload loop)
lib/supabase/server.ts             server client (Server Components, Actions, Route Handlers)
lib/supabase/client.ts             browser client — only for autosave RPCs (exercises, word status) + Realtime
lib/auth.ts                        DAL: getCurrentUser, requireUser, requireAdmin, getMyWords, getStudents
lib/exercise.ts · lib/exercises.ts gap-fill format/parser (shared) · exercise reads (server-only)
lib/auth-actions.ts                Server Actions: signIn, signUp, signOut
app/auth/callback/route.ts         email-link landing (PKCE code or token_hash) → session
supabase/migrations/               schema as code — profiles (role), is_admin(), words + RLS
```

- **Routes:** `/logowanie`, `/rejestracja`, `/reset-hasla`, `/nowe-haslo`, `/panel` (student: exercises + words), `/panel/cwiczenia/[id]`,
  `/zaproszenie/[token]` (invited student sets a password), `/admin` (admin: all students), `/admin/uczniowie/[id]` (one student),
  `/admin/uczniowie/[id]/cwiczenia/[exerciseId]` (live view). All `noindex` and excluded from the sitemap.
- **Sign-up with approval** — **off since 2026-12** (`SIGN_UP_ENABLED = false` in `lib/student-area.ts`;
  accounts start only from Nicole's links, see "Accounts Nicole creates"; kept for re-enabling): `/rejestracja` (name,
  e-mail, password) → Supabase sends the confirmation link → `/auth/callback` → `/panel`, which
  shows `WaitingForApproval` until Nicole approves the account. `profiles.approved_at` (null =
  waiting; migration `20261207120000`, older accounts were set approved); `CurrentUser.approved`.
  Nicole sees a brass "Do zatwierdzenia: N" badge in the header on every page (`PendingSignupsBadge`,
  counted in the browser via `useAccount`; nothing for anyone else) linking to `/admin#do-zatwierdzenia`, where
  `/admin` lists waiting sign-ups at the top (`PendingStudents`): **Zatwierdź** →
  `approve_student()`, **Odrzuć** → `reject_student()` deletes the account (waiting ones only —
  approved accounts can't be deleted that way). Both are security definer, admin only. Accounts
  Nicole adds in Supabase → Authentication → Users also start as waiting — approve them in
  `/admin`. With it off, Supabase → Authentication → "Allow new users to sign up" can be **off** too (the real
  lock; the admin API behind the links ignores it).
  `STUDENT_AREA_ENABLED` hides sign-in and `/panel`.
- **Accounts Nicole creates — the only way in** (`AddStudentForm` on `/admin`, `lib/invite-actions.ts`): a name only →
  `createStudent()` makes an empty account with the secret key (`lib/supabase/admin.ts`): no
  password, approved at once, and a stand-in e-mail `uczen-<uuid>@konta.angleo.pl` (Supabase needs
  one; confirmed, so nothing is ever sent; `isPlaceholderEmail()` hides it in the admin UI) — plus a
  one-time link in `student_invites` (migration `20261208130000`, admin-read only, 30 days). Her
  page for that student opens, where she adds words. `InviteLink` there (until it's used): copy,
  "Wyślij e-mailem" (`mailto:` with a ready Polish message, no recipient — the site sends no
  e-mail), "Nowy link" (old one stops working). The student opens `/zaproszenie/<token>` (public,
  noindex, outside the sitemap), types **their own e-mail and a password** → `acceptInvite()` sets
  both on the account (and `profiles.email`), uses up the link, signs in → `/panel`. The e-mail
  isn't verified (a typo means Nicole fixes it in Supabase). Later sign-ins are `/logowanie`.
  A taken e-mail is caught by a `profiles.email` check first (Supabase only says "Error updating
  user"). Setting the sign-in cookie re-renders the page as "link used", so `UsedInvite` sends a
  signed-in browser on to `/panel` (the form's own redirect is gone by then).
  `/admin` marks such students "czeka na ucznia". Needs `SUPABASE_SECRET_KEY` (server only) —
  without it both forms say so.
- **Removing a student:** "Usuń ucznia" at the bottom of `/admin/uczniowie/[id]`
  (`DeleteStudentButton`: a second step lists what goes — words, lessons, exercises) →
  `deleteStudent()` → `delete_student()` (migration `20261208140000`, security definer, admin only,
  students only) deletes the auth user; everything of theirs cascades. No undo.
- **Password reset:** "Nie pamiętasz hasła?" on `/logowanie` → `/reset-hasla` (`requestPasswordReset`,
  same answer whether the address exists) → e-mail link → `/auth/callback?next=/nowe-haslo` (a
  failed link goes back to `/reset-hasla?blad=link`) → `/nowe-haslo` (`updatePassword`, typed twice)
  → `/panel` or `/admin`. The default e-mail link is PKCE: it works in the browser that asked for
  it. Supabase → Authentication → URL Configuration must allow `<site>/auth/callback**`.
- **Roles:** every sign-up gets a `profiles` row with `role = 'student'` (trigger). Promote an
  admin from the terminal (uses the CLI login, no DB password):
  `pnpm exec supabase db query --linked "update public.profiles set role = 'admin' where email = '…';"`
  — or run the same `update` in the Supabase SQL editor. Current admin: Nicole Kurek.
  There are no update policies, so users can never change their own role.
- **Practice goal** (`PracticeGoal`, beside the panel tabs while `PANEL_PROGRESS_CARD` is off):
  "Cel: 30 słówek w 3 dni" — words practised today + the two days before (`goalProgress()`,
  `GOAL_WORDS` / `GOAL_DAYS` in `lib/practice.ts`, tested; same `practice_days` log, 1 per Nauka
  rating / Sprawdzian answer). Yellow (`--warning`) with "Brakuje N słówek — wystarczy jedna
  runda." until met, green "Cel zaliczony — brawo!" after; three day chips (green = practised,
  yellow = not). Moves live with `PRACTICE_EVENT`. Added 2026-12 — it does show
  what's missing, unlike the rewards-only card below.
- **Progress card — rewards only (no levels, lesson counts, dates, daily streak, or "words left
  before the lesson" — all tried and dropped 2026-12; the last made students dread the lesson):**
  `BadgeCard` beside the panel tabs (`Tabs` `aside`) — **hidden for now** (`PANEL_PROGRESS_CARD` in
  `lib/student-area.ts`; practice is still logged). Circle = words the student knows ("umiesz":
  Umiem + Za łatwe, `lib/mastery.ts` — only ever grows; Umiem in Nauka or a good Sprawdzian
  answer adds one). Bar = the same count on numbered stones that get further apart set by set: 5 · 10 · 15 · 20 · 25,
  then 35 · 45 · 55 · 65 · 75, then 90 … 150, each set's step +5 (`badgeTrack()`, tested); the
  path into the next stone fills partly. Every stone is a badge; the star pill shows the count,
  and passing one on the page pops it ("Nowa odznaka — 10 słówek!"). Below, one line: weeks in a row with _any_
  practice (3 words is enough; alive until Sunday). Never show what's missing. Practice log:
  `practice_days` (one row per student per Warsaw day, `words` practised, migration
  `20261206210000`; a good-answers column was tried and dropped, `20261206230000`); the only write
  is `log_practice(1)` from `usePractice()` (each Nauka rating, each Sprawdzian answer) →
  `PRACTICE_EVENT`. Ratings move the card live through `WORD_STATUS_EVENT` (`announceStatus()` /
  `useRated()`, shared by Nauka, Sprawdzian and the card). Streak rules in `lib/practice.ts`
  (tested). Nicole sees `MasteryBar` on the admin student page and a mastered count in the
  `/admin` list. `profiles.lessons_completed` and `set_student_lessons()` are left in the DB but
  unused; `level_steps` was dropped (`20261206200000`).
- **Words:** added by the admin per student (`words.student_id`); the starter set was removed
  (migration `20261018170000`). `student_id = null` would still show to every student. `WordCard` (Słówka, for
  checking) shows the English word with the Polish translation blurred until hover (pointer) or
  tap/Enter (touch, keyboard) — no flip. `WordBoard` switches "Lista" (`WordList`, one row per
  word — the default) / "Kafelki" (tiles) and "Pokaż / Ukryj tłumaczenia" unblurs all; a tap then hides just that one
  (state kept in `WordBoard`, shared by both views; not saved between visits).
  **Live toast:** `NewWordToasts` on `/panel` listens for `words` inserts for the student (Realtime,
  migration `20261120120000`; joins with the student's token like `LiveExerciseView`), shows
  "Nowe słówko" top-right for 10 s and `router.refresh()`es so the Słówka tab updates. Inserts are
  batched (1 s): one refresh per batch, and a batch of 3+ (bulk import) shows no toasts.
  **Categories:** optional `words.category` (free text, 1–60 chars, migration `20261206120000`).
  `AddWordForm` keeps the last category between saves and suggests the student's existing ones.
  `CategoryFilter` (Sprawdzian, Słówka — not Nauka): "Wszystkie", "Nowe · <day>" (Nicole's latest
  batch = every word added on the most recent Warsaw calendar day, from `words.created_at`; hidden
  when all words share that day), "Do powtórki", "Umiem", "Za łatwe", the categories oldest
  first, "Pozostałe" = none — keys and counts in `lib/word-categories.ts`. Cards and the admin
  list show "dodane <day>" (`formatAdded()`).
  No bulk rename UI: rename with `update public.words set category = '…' where category = '…'`.
  **Editing:** the admin word list is a table edited in place (`WordTable`): click a field, Enter
  or leaving it saves that one field (`updateWordField()`), Escape undoes; ✕ deletes after a
  confirm. The student's rating stays. Stacked rows below `lg`.
  **Pasting many:** "Wklej kilka słówek naraz" (`PasteWords`, above the table): entries split by
  `,` `;` or new lines, translation after " - " / "=" / ":" (`parseWordList()`, `lib/word-paste.ts`,
  tested). Several translations of one word: "deadline - termin / ostateczny termin" (a comma
  would start a new word). Up to 500 at once (`MAX_PASTE`, was 50); past that the form says so
  and puts the rest back in the box after adding. Missing translations are filled from the
  dictionary's first meaning (marked "ze słownika"; English in queries of 100 terms, Polish 8
  words at a time), words already on the list are flagged; Nicole checks, then `addWords()`
  inserts them last-first so they sit at the top of the list (newest first) in pasted order.
  **Language:** both forms have "Wpisuję po angielsku / po polsku" (`LanguagePicker`). Polish first →
  Podpowiedz / the paste fill suggest English (`suggestEnglish()`, `fillTranslations(…, 'pl')` →
  `lookupPolish()`); saved the same way either way (`term` = EN, `translation` = PL).
- **Nauka** (`WordStudy`): flashcards PL → EN — question box (first meaning large, alternatives
  small), answer box blurred until "Sprawdź", then "Umiem" / "Do powtórki" / "Za łatwe — nie
  pokazuj więcej"; "Wróć" returns to the start. No category picker (removed 2026-12 — Nauka just
  goes through every word not yet known); instead the start shows "Przerobione: N z M słówek" + a
  percent and bar (done = rated at least once; `StudyProgress`, from `masteryFor()`).
  **Rounds of 30** (was 50 until 2026-12) (`ROUND_SIZE`, `pickRound()` in `lib/word-round.ts`, tested) in both Nauka and
  Sprawdzian — 500 at once was too many. Nauka takes "do powtórki" words first, then unrated ones;
  Sprawdzian takes words not yet asked first ("Następne 30") — remembered per browser in
  localStorage (`useAskedWords`, `angleo-quiz-asked`), and its start shows "Sprawdzone: N z M" + percent
  for the chosen category; when a list is done it starts over. Saved in `words.learning_status`
  (`known` / `repeat` / `easy`, migrations `20261206140000`, `20261206160000`) through
  `set_word_status()` — the student's only write on `words`, own words, that column only.
  Known and easy words leave Nauka; a repeat card comes back 4 cards later; easy words are out of
  every tab except the "Za łatwe" filter in Słówka / Sprawdzian. The admin's
  word list shows the rating. A right Sprawdzian answer (or "Miałem(-am) rację") sets Umiem too
  (never downgrades Za łatwe).
- **Lessons (notes):** `lessons` table — numbered per student (`create_lesson()` = max + 1, admin
  only), optional topic, one shared Tiptap document (`content` jsonb, StarterKit minus link/code).
  Not the same as `lessons_completed` (an old, unused counter). `LessonEditor` is shared by
  `/panel/lekcje/[id]` and `/admin/uczniowie/[id]/lekcje/[lessonId]`: autosave through
  `save_lesson_content()` (throttled 400 ms, no direct table writes), the other side follows via
  Realtime. Last write wins; a side with unsaved typing ignores incoming versions. Tiptap pinned
  to 3.32.3; content styles in `app/styles/utilities/editor.css` (`.lesson-prose`).
- **Panel tabs:** Nauka (`WordStudy`) · Sprawdzian (`WordQuiz`, PL → EN typing: Polish meaning shown, English typed; the English example appears only after answering; same layout as Nauka — Polish box | English box with the input, full-width pill buttons from `components/words/buttons.ts`) · Słówka (tiles, translation blurred until hover/tap).
  **Per student:** Nicole switches what each student sees on their admin page ("Uczeń widzi":
  Słówka = the three word tabs, Ćwiczenia, Lekcje — `PanelTabSwitches`) → `set_panel_tab()`
  (admin only) → `profiles.panel_words / panel_exercises / panel_lessons` (migration
  `20261207130000`; new students: words only). The admin page marks hidden sections "ukryte u
  ucznia"; with nothing on, /panel shows a short note. The lesson/exercise routes still work.
  `components/ui/Tabs.tsx` is the accessible tabs primitive (arrow keys, `#hash` deep link); a tab's
  optional `hint` adds a line under its label (the student panel uses them: "fiszki: polski →
  angielski", "wpisujesz po angielsku", "cała lista"), with one "Zacznij od Nauki…" line above.
  `CategoryFilter` is a dropdown ("Które słówka?"), options grouped Postęp / Tematy
  (`CategoryOption.kind`) — chips were tried and dropped (2026-12): category names read as words.
- **Word test answers** (`lib/answer-check.ts`, tested in `answer-check.test.ts`): case, spacing,
  punctuation and Polish diacritics are ignored; `a / b` = alternatives; `(…)` = optional part;
  small typos → "Prawie dobrze" (none for ≤4 letters). Sprawdzian checks English (`lang: 'en'`):
  leading "to" / articles and someone/something are optional, and typing another of the
  student's own words is wrong, never a typo (employer ≠ employee). Polish answers (`lang: 'pl'`)
  also accept another form of the word → "form" ("nuda" for "nudny", rough stemmer `stem()`).
  "Other" = a different English word with the same Polish meaning: one of the student's own
  words (`synonym()` in `WordQuiz`) or, on a miss, a dictionary lookup of the typed word in the
  browser (`meansPrompt()`). On a miss the student can overrule ("Miałem(-am) rację") —
  self-study, so honesty-based. Results aren't stored.
- **Dictionary (EN→PL):** `public.dictionary` — 122k senses from Polish Wiktionary via kaikki.org
  (CC BY-SA 4.0, credit via `DICTIONARY_CREDIT`). Refresh with `pnpm dict:import` (streams the
  ~130 MB dump, ~2 min, replaces the table). Lookup key = `normaliseTerm()` ("to loop someone in"
  → "loop in"). Used for the admin's **Podpowiedz** chips (`suggestTranslations`) and for the
  test's "other" verdict: the typed English word is looked up and counts when one of its senses
  matches the Polish prompt ("firm" for "firma" when the lesson taught "company").
  Readable by signed-in users only (RLS).
  **PL→EN** (`public.dictionary_pl`, migration `20261208120000`): English Wiktionary's Polish words
  (kaikki.org "Polish" dump, ~76k words, 16 MB — the free plan has 500 MB, so keep it lean: one row
  per word + part of speech, ≤ 8 senses, no proper names / "inflection of" lines). `term_norm` =
  `foldPolish()` (no Polish letters — "robic" finds "robić"). `lookupPolish()` turns senses into
  short options (`senseOptions()`: "to make (to cause …)" → "make") and merges them with the EN→PL
  table read backwards (`reverseMatches()`, "nieprzekraczalny termin" → deadline); both tested.
  `pnpm dict:import pl` / `en` refreshes one table only. Used when Nicole adds words in Polish;
  credit `DICTIONARY_CREDIT_PL` (English Wiktionary + Wikisłownik).
- **Exercises (gap-fill):** the admin writes text with `[[answer]]` gaps on the student's page —
  `[[enquiry|q]]` reveals a letter, `[[attend|3]]` the 3rd letter, `[[enquiry/inquiry]]`
  accepts several answers (`lib/exercise.ts`, tested). Stored as `exercises` (template + hints
  public, `answers` column **not granted** to students) and `exercise_attempts` (one row per
  exercise). The student's typing autosaves through `save_exercise_answers()` (throttled to one save per
  200 ms; no direct table writes — a silent 0-row update once hid all typing); the admin's
  **Podgląd na żywo** subscribes to that row via Supabase Realtime (`postgres_changes`, RLS
  applies — the channel must join with the admin's token, see `LiveExerciseView`; polls every 2 s
  while disconnected) and shows each gap as it's typed, coloured right/wrong. **Sprawdź odpowiedzi** →
  `submit_exercise()` grades in the DB (`normalise_gap()`: case, spaces, edge punctuation; no
  typo tolerance — spelling is the point), stores the score and locks the attempt;
  `exercise_answers()` reveals answers only to the admin or after submitting.
  **Pozwól poprawić** (`reopen_exercise()`) unlocks it. **Edytuj** (`…/[exerciseId]/edytuj`)
  rebuilds the `[[…]]` text with `toSource()` (no stored source — answers stay in one column);
  `update_exercise()` keeps typed answers by gap number and re-grades a submitted attempt
  (`grade_exercise()`, shared with `submit_exercise()`). Keep `normaliseGap()` in sync with SQL.
- **Session checks:** proxy and `getCurrentUser()` both use `auth.getClaims()` so they agree.
  A signed-in visitor on `/logowanie` is sent on by the page (`RedirectIfSignedIn`, same check
  as `/panel`), never by the proxy.
  A failed profile read throws (→ `app/panel/error.tsx`), it never redirects.
- **Signed in, on every page:** the header's account link (`AccountNavLink`) becomes a pill —
  brass initial + "Strefa ucznia" (Nicole: "Panel admina") — linking to `/panel` (`/admin`).
  Phones: beside the menu button; tablets (md–lg): the initial only; the "Business English" tag
  by the logo shows from `xl` to make room at `lg`. Signed out: the usual "Strefa ucznia" link.
  **Read in the browser** (`useAccount`): the session cookie is already there, so the pill shows
  as soon as the page hydrates, and name + admin role (one profile read per page load) are kept
  in `localStorage` (`angleo-account`) for the next page. Never read the session on the server in
  the header — public pages aren't in the proxy matcher, a server read there can't refresh the
  cookie (rotated refresh tokens get lost → signed out), and it made the pill wait ~1–3 s.
  `SignOutButton` clears it on "Wyloguj". Display only — pages still check on the server.
- **One browser = one account.** The session is one cookie per site; to test admin and student
  side by side in dev, open the student at `http://127.0.0.1:3000` (own cookies; allowed in
  `allowedDevOrigins`, `next.config.ts` — without it nothing hydrates there), or use a private window.
- **RLS is the security boundary.** The publishable key is public; every table has RLS on.
  Admin reads go through `public.is_admin()` (security definer — avoids recursive policies).
- **Cache Components:** anything reading the session lives inside `<Suspense>` (see
  `app/panel/page.tsx`); never call `getCurrentUser()` at a layout's top level.
- **Schema changes:** add a migration in `supabase/migrations/`, then `pnpm db:push`
  (needs `pnpm exec supabase login` + `pnpm db:link` once per machine).
- **Env:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`
  (server only — admin API for accounts Nicole creates; Supabase → Project Settings → API Keys).
- **Email:** Supabase's built-in mailer is rate-limited (testing only). Set custom SMTP in
  Supabase → Auth → SMTP before real students sign up.

## Design direction

> Premium, editorial business-English brand. Warm ivory paper, deep ink-navy type, one brass
> accent used sparingly (eyebrows, italic accent words, numerals, list markers). Large
> Instrument Serif display headlines with an italic accent word; Geist for everything else.
> Heroes are light (ivory, hairline bottom border, brass-outlined portrait) — a dark hero was
> tried and rejected. Ink with film grain (`InkPanel`) is reserved for accents: the offer
> lead card and the CTA band that closes each page. Content sits on ivory with hairline
> borders, bento cards and soft rounded imagery. Motion is calm and CSS-only (see Motion).
> Deliberately _not_ a playful language-school look, not corporate-blue, not loud gradients.

**This is the reference for any judgement call.** Check against it before guessing.

- **Figma:** — (none; designed in code. Previous Webflow look is in git history, `6dbf2f3`.)

## Design system

Tokens in `app/styles/tokens.css`. **Extend the tokens before reaching for an arbitrary
value.**

| Token                  | Tailwind                            | Usage                                      |
| ---------------------- | ----------------------------------- | ------------------------------------------ |
| `--background`         | `bg-background`                     | Ivory page (#f7f4ee); text on ink          |
| `--surface`            | `bg-surface`                        | White cards                                |
| `--surface-muted`      | `bg-surface-muted`                  | Alternate bands, author box                |
| `--foreground`         | `text-foreground` / `bg-foreground` | Ink navy (#0e1726): type, CTA band, footer |
| `--foreground-muted`   | `text-foreground-muted`             | Secondary copy                             |
| `--border`             | `border-border`                     | Hairlines                                  |
| `--accent`             | `text-accent`                       | Brass on ivory (#8c6a35, AA)               |
| `--accent-light`       | `text-accent-light`                 | Brass on ink                               |
| `--warning`            | `bg-warning` / `border-warning`     | Yellow: practice goal not met (no text)    |
| `--inverse-muted`      | `text-inverse-muted`                | Secondary text on ink                      |
| `--text-display-*`     | `text-display-xl/lg/md/sm`          | Serif headlines (80/60/44/34px)            |
| `--text-title`         | `text-title`                        | Card titles (26px serif)                   |
| `--text-lead`/`-prose` | `text-lead` / `text-prose`          | Intro copy (19px) / article body (18px)    |
| `--tracking-display`   | `tracking-display`                  | Serif headlines (-0.02em)                  |
| `--tracking-eyebrow`   | `tracking-eyebrow`                  | Uppercase labels (0.16em)                  |
| `--radius-arch`        | `rounded-t-arch`                    | Arched portrait top                        |
| `--shadow-card`        | `shadow-card`                       | Featured card, floating badge              |
| `--ease-out-soft`      | `ease-out-soft`                     | Hover transforms                           |
| `bg-grain` (utility)   | `bg-grain`                          | Inline SVG noise on ink panels (InkPanel)  |

- **Words being learned** (Słówka tiles/list, Nauka and Sprawdzian boxes) are Geist semibold, not
  the serif — Instrument Serif is too narrow to read phrases like "report to someone" (2026-12).
- **Typography:** `Heading` (serif; `size` xl/lg/md/sm; `<em>` → brass italic),
  `Text` (lead/body), `Eyebrow`. Copy strings in `content/site.ts` mark the accent word
  with `*asterisks*`, rendered by `<Accent text=… />`. One `h1` per page.
- **Spacing:** `px-container`, `py-section` / `pt-section` / `pb-section`, `max-w-content`
  (1232px), `max-w-reading` (680px article column).
- **Buttons:** `Button` variants `primary` (ink), `secondary` (outline), `light` (on ink);
  `arrow` adds the animated arrow. Height 48px (44px+ tap target).
- **Dates:** Polish long format via `formatDate()` ("27 lipca 2025"); counts via `articles()`.

## Motion

All in `app/styles/motion.css` — no animation library. Every effect is disabled under
`prefers-reduced-motion`.

| Utility / API                     | What it does                                                                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------- |
| `animate-rise` + `rise-step-N`    | Hero entrance: fade + 14px rise + blur, staggered N × 90ms                                    |
| `animate-portrait`, `animate-pop` | Portrait settle (scale .96→1), floating cards/bubbles pop                                     |
| `reveal`                          | Scroll-driven entrance (`animation-timeline: view()`); unsupported browsers just show content |
| `header-scrolled`                 | Header gains shadow over the first 120px of scroll (`scroll(root)`)                           |
| `details-animate`                 | `<details>` open/close via `::details-content` + `interpolate-size`                           |
| `animate-fade`                    | 280ms fade for UI state swaps (booking steps, times, menu icon)                               |
| `animate-beacon`                  | Soft expanding ring, looping — marks the next stone on the card's path (`BadgeCard`)          |
| `animate-fill-in/-x/ring-fill`    | Card path fills in place on load, stone → path → stone (`fill-step-N` × 110ms); ring too      |
| `animate-grow-x`                  | A bar filling from the left on load (`MasteryBar`)                                            |
| `<ViewTransition>`                | In `MainLayout`: route-change crossfade (`.page` class); header anchored via `vt-header`      |

Rules: animate only transform/opacity (accordion height and the streak ring's stroke are the exceptions); hovers use
Tailwind `hover:` (pointer devices only); buttons press to `scale-97`; no marquees/carousels.

## Conventions

- Prefer Server Components; `'use client'` only when the component needs it.
- **No arbitrary Tailwind values** (`text-[#333]`) — use tokens.
- **No inline `style={...}`** unless unavoidable (CSS variables for animation).
- Images through `next/image` with explicit dimensions.
- PascalCase components, `useThing.ts` hooks, lowercase modules.
- Copy is Polish; `<html lang="pl">`.

<!-- BEGIN:altalogy/code-review -->

## AI code review (`/review`)

### 1. Context

```bash
git diff main...HEAD
git log main...HEAD --oneline
```

### 2. Checklist

- **Code quality** — clear naming; no dead code, commented blocks, or debug logs; reuse
  existing logic.
- **TypeScript** — no implicit `any`; no unjustified `as`.
- **React / Next.js** — no unnecessary `'use client'`; correct list keys; dynamic import
  for heavy client bundles.
- **Tailwind** — token classes only; no redundant class stacks.
- **Accessibility** — visible focus states, labelled controls, one `h1`, alt text,
  `prefers-reduced-motion` respected.
- **Performance** — images sized and modern-format; no large client bundles.
- **Security** — no secrets; input sanitised; no unsafe `dangerouslySetInnerHTML`.
- **Meta** — new routes have title, description, canonical, OG tags.

### 3. Output

- 2–3 sentence summary of what changed.
- Issues by severity: 🔴 Critical · 🟡 Warning · 🟢 Suggestion — file + line, problem, fix.
- Verdict: **Approve** / **Approve with suggestions** / **Needs changes**.

<!-- END:altalogy/code-review -->

## Documenting new features

After a non-trivial feature ships, add to `## Features`: routes, sections, content paths,
new tokens, one-line gotchas. When a section outgrows this file, move it to
`docs/specs/<feature>.md` and link it below.

## Features

| Route                                                 | Sections                                                                                                              | Notes                                                                      |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `/`                                                   | Hero, Credentials, Offer, Topics, LatestPosts, Quote, BookingCta                                                      | `#tematy` anchor; featured = `featuredSlug`                                |
| `/blog`                                               | BlogHeader + CategoryChips, FeaturedPost, PostGrid                                                                    |                                                                            |
| `/blog/[slug]`                                        | ArticleHeader, MDX body, AuthorBox, RelatedPosts, BookingCta                                                          | Unknown slug → `notFound()` (200 + noindex, PPR)                           |
| `/blog-post-categories/[slug]`                        | BlogHeader (active chip), PostGrid                                                                                    | Old Webflow URL scheme kept, incl. `logistyka-2`                           |
| `/o-mnie`                                             | AboutHero, AboutDetails, Quote, BookingCta                                                                            |                                                                            |
| `/umow-lekcje`                                        | Header, ContactCards                                                                                                  | Booking = Google Apps Script calendar                                      |
| `/cwiczenia`                                          | ExercisesPreview, public exercise cards                                                                               | Public in every environment                                                |
| `/cwiczenia/[slug]`                                   | PublicExercisePlayer                                                                                                  | No login required                                                          |
| `/panel`                                              | Name, Tabs (Nauka/Sprawdzian/Słówka) + BadgeCard beside them                                                          | Session read inside `<Suspense>`                                           |
| `/panel/cwiczenia/[id]`                               | ExercisePlayer                                                                                                        | Autosave + submit; result view once submitted                              |
| `/panel/lekcje/[id]`                                  | LessonEditor                                                                                                          | Shared notes, live with the admin                                          |
| `/admin/uczniowie/[id]/lekcje/[lessonId]`             | LessonEditor, DeleteLessonButton                                                                                      | Same document as the student's                                             |
| `/admin/uczniowie/[id]`                               | Name + MasteryBar + PanelTabSwitches, then Tabs: Słówka (WordTable) · Dodaj słówko (AddWordForm) · Ćwiczenia · Lekcje | Tab in the URL hash (`#slowka`, `#dodaj-slowko`, …); words edited in place |
| `/admin/uczniowie/[id]/cwiczenia/[exerciseId]`        | LiveExerciseView                                                                                                      | Realtime on `exercise_attempts`                                            |
| `/admin/uczniowie/[id]/cwiczenia/[exerciseId]/edytuj` | ExerciseForm (edit mode)                                                                                              | Warns if the student started / submitted                                   |

<!-- BEGIN:altalogy/mcp -->

## When this file doesn't answer it

The Dev Guidelines MCP has the general guidance — checklists, flows, tool research, stack
reasoning. **Reach for it only when this file and the code don't answer the question.**
Regular work should not need it. If you look something up that a future task would also
need, add it here afterwards.

<!-- END:altalogy/mcp -->

## Related docs

- `README.md` — run + deploy, written for the client's developer
- `.altalogy/BUILD.md` — the plan and the decisions behind it
- `.altalogy/CHECKLIST.md` — the Ready for Dev and Hand-off gates
