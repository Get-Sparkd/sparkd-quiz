# SPARK'D — The STUCK Audit

Diana's free lead-gen quiz for Get Sparkd: a 60–90 second diagnostic for
career-driven women who are putting in effort but not seeing results. She
finds her biggest "leak", gets a short fix + training, and Diana gets her
contact info, her leak, all her answers, and where she came from.
Intended domain: **quiz.getsparkd.fit** (until DNS is live, use the
`*.vercel.app` URL — `?source=` works the same there).

**Style:** Spark'd Sazon's actual design system, copied from the Sazon repo —
tokens in `src/styles/theme.css` (espresso `#111110`, burgundy `#6E1423`,
gold `#A07C2C`, hairline gold `#E2D3AC`, 24px cards, 28px buttons, 20px
inputs on `#FAF8F4`); bundled Fraunces + DM Sans; Sazon's real
`leopard.svg` on primary CTAs only; Jake's real SPARK'D mark in the lockup
(SPARK'D black, STUCK AUDIT in gold letterspaced serif) on every screen;
Sazon's motion system (springs, tap scales, page transitions, reduced-motion
aware). No pricing and no program details anywhere on the quiz. No booking —
the next step is a DM or the application.

## The flow

1. **Landing** — single viewport, no nav/footer. Title, hook, subhead,
   "How it works" (3 steps), one CTA ("Find my leak"), "Free · Takes under
   90 seconds".
2. **Paged quiz** — ONE question per screen (Jake's direction; this
   supersedes the single-page scorecard in Diana's V2 spec §2 — her
   content, scoring and rules are unchanged, only the presentation is
   paged). Calm, mobile-first, lots of white space:
   - Q1–Q12, one statement per screen, pillar shown as a small eyebrow
     ("Part 1 · FOOD"). Large Fraunces statement, 3 big answer pills.
     Tapping an answer selects it (color + spring) and advances after a
     short pause (~420ms). **Back** is always available; earlier answers
     are preserved, and re-answering advances one step forward.
   - Qualifier 1 (ageRange), qualifier 2 (coachingInterest) — same
     treatment, tappable option pills, no advance without a choice.
   - Open question (fixOneThing) on its own screen — optional, with Skip.
   - ONE final contact screen: "Where should I send your results?" —
     first name, email, phone, Instagram, and the SMS consent checkbox
     (unchecked by default). Then "Show my results" → a brief
     "Finding your leak..." interstitial → Results.
   - Sticky progress bar + "Question X of 12" and the compact lockup stay
     on top throughout. Refreshing mid-quiz restarts (state is in-session).
3. **Results** — "Your results" pill, "[Name], your biggest leak is
   [FOOD / EFFORT / STANDARD]", the leak card (Diana's diagnosis + fix
   first), a scores card (X/8 with bars; leak tagged "#1 leak"), then
   **Watch your fix** (Fix page) and **DM me "[PILLAR] LEAK"**
   (https://ig.me/m/getsparkd), with "I'll reply personally. Your results
   are also in your inbox."
   - **If the result is ALL:** "[Name], it's not one leak — it's all of
     it.", Diana's all-of-it copy, and ONE button — **Apply to work with
     me** (Typeform). No training, no DM button.
4. **Fix page** (`/fix?b=<pillar-id>`) — per-leak headline/subhead and the
   training video (config `videoUrl` per pillar). If `videoUrl` is empty,
   a placeholder shows instead (FOOD: "Your FOOD training drops soon —
   check your email."), never a broken player. Under it: the DM button and
   "Ready for 1:1 coaching? Apply here" (same Typeform link).

## The questions (DRAFT — Diana approves the voice)

Pillars in order (ties → first wins): **FOOD** (f1–f4), **EFFORT** (e1–e4),
**STANDARD** (s1–s4) — 4 statements each, max 8 per pillar. Full text lives
in the seed (`backend/src/data/seedQuiz.js`, mirrored in
`src/config/quizConfig.js`) and is editable in the coach panel.

Scale (Sazon voice, Jake's pick): **0 = Not yet** (red) ·
**1 = Some days** (yellow) · **2 = Most days** (green). High = good.

Qualifiers (required, not scored): `ageRange` ("How old are you?") and
`coachingInterest`. Open question `fixOneThing` is optional.

### Question images

Every statement, both qualifiers, and the open question carry a photo that
fills the top of its screen (wide card, 24px radius, gold hairline — the
Sazon treatment). Files live in `src/assets/questions/` (`f1.webp`–`s4.webp`,
`q-age.webp`, `q-coaching.webp`, `q-open.webp`); f1 is Diana's real chicken
burrito bowl photo from Spark'd Sazon, the rest are a generated set in one
consistent warm lifestyle style. In the config, each item has:

- `image` — a bundled file name (e.g. `"e3.webp"`), the item id (`"e3"`),
  or a full `https://` URL Diana pastes in (used as-is). Empty = fall back
  to the bundled asset for that id; nothing found = no photo, never a
  broken image.
- `imageAlt` — short subject description for screen readers.

To swap a photo: edit `image`/`imageAlt` in the coach panel JSON (same as
any other field), or replace the file in `src/assets/questions/` and update
the import map in `src/lib/questionImages.js` if the name changed.

## Scoring

- Per pillar: `percent = raw / max` (max = statements × 2 = 8).
- **Leak = lowest PERCENTAGE of max.** Ties → first pillar in order
  (FOOD beats EFFORT beats STANDARD).
- **"IT'S ALL OF IT" rule, checked FIRST:** if every pillar scores
  **≤ 3/8**, the result is `all` — no training, straight to the application.
- Scoring runs on the backend (`POST /api/submissions`) and is the single
  source of truth. Tests: `backend/tests/` (scoring incl. the 4 V2 cases,
  lead normalization, Brevo payload).

## Contact, consent, source

- Phone is required and stored as **E.164** (`+1XXXXXXXXXX`); Instagram is
  stored without the leading `@`, lowercased.
- SMS consent checkbox text is Diana's, verbatim. Nobody gets texted unless
  `smsConsent === true`; `smsConsentAt` is stored only when consent is given.
  (Sendblue comes later — V2 only collects consent.)
- `?source=` tracking: read on load, kept in state, sent with the
  submission. Allowed: `bio dm story ad email sms podcast app`. Missing →
  `direct`; anything else → `other` with the raw value in `sourceRaw`.
  Shown in the coach panel list and exported as a CSV column.

## Brevo (server-side only)

On every successful submission the backend creates/updates the Brevo
contact (`updateEnabled: true`) with `FIRSTNAME`, `SMS` (E.164),
`INSTAGRAM`, `STUCK_LEAK` (FOOD/EFFORT/STANDARD/ALL), `QUIZ_SOURCE`,
`AGE_RANGE`, `COACHING_INTEREST`, `SMS_CONSENT`, on the list whose id is
`BREVO_STUCK_LIST_ID` ("STUCK Quiz"). Create the custom attributes in Brevo
first (Contacts → Settings → attributes). The result emails are built in
Brevo, not in this code. **If Brevo is unconfigured or fails, the
submission is still saved and the result still shows** — the submission is
flagged `brevoSynced: false` so it can be resent. `BREVO_API_KEY` lives
only in env; never in frontend code (this repo is PUBLIC).

## How Diana edits the quiz

Everything is config-driven — no code changes needed:

- **Coach panel:** open `/#/admin` and sign in with the coach password
  (`ADMIN_PASSWORD`, set in env only — the server exchanges it for the
  internal `ADMIN_TOKEN`; the token is kept in sessionStorage, never
  typed). Then "Edit quiz
  config", edit the JSON (title, hook, pillars, statements, scale labels,
  qualifiers, open question, diagnoses, fix headlines, video URLs, DM /
  apply links), save. Stored in Airtable (Sparkd HQ → **Quiz Config**), served by
  `GET /api/quiz`.
- **Seed file:** `backend/src/data/seedQuiz.js` (mirror:
  `src/config/quizConfig.js`) — edit both. The seed is written to Airtable only
  when the Quiz Config table has no `stuck-audit` row yet.
- Coach panel lists submissions (leak, source, date), shows one
  submission's full record (contact, phone, consent, Brevo flag,
  qualifiers, open answer, all 12 answers), and exports leads as CSV —
  Every submission is also a row in Airtable (Sparkd HQ → **Quiz Leads**):
  leak, coaching interest, age, source, consent, pillar %s, one column per
  question, plus a **VA follow-up** status (Yes/Maybe leads start as "New").

## Stack (same as Spark'd Sazon)

- One repo, one root `.env` (see `.env.example`; never commit a real `.env`,
  keys, or lead data — this repo is PUBLIC)
- React + Vite frontend at repo root; Node + Express backend in `backend/`
- Airtable (REST, no SDK) — Sparkd HQ base: **Quiz Leads** + **Quiz Config**.
  Fields are read/written by field ID, so columns can be renamed safely.
  Old Mongo data: `npm --prefix backend run migrate:mongo` (one-time, re-runnable)
- Vercel Services (`vercel.json`): frontend + `/api` + `/health` on one domain
- Coach panel login: `POST /api/admin/login` checks the typed password
  against `ADMIN_PASSWORD` (timing-safe, rate-limited, fails closed when
  unset) and returns the internal `ADMIN_TOKEN`. API auth stays
  `x-admin-token` matching `ADMIN_TOKEN`, or — when no token is set — an
  `x-coach-email` in `COACH_EMAILS` (env only, never code)

## Run locally

```bash
cp .env.example .env   # fill in AIRTABLE_TOKEN, ADMIN_TOKEN, ADMIN_PASSWORD, COACH_EMAILS, BREVO_*
npm run setup
npm run dev            # client :5173, server :4000
npm test               # backend tests (scoring, lead, brevo)
npm run build          # frontend build
```

Without `AIRTABLE_TOKEN` the quiz still renders and scores from the seed
(submissions return `stored: false` and the panel is unavailable) — useful
for demos, not for collecting leads.

## API

| Route | Auth | Purpose |
|---|---|---|
| `GET /health` | — | `{ status, db }` |
| `GET /api/quiz` | — | Active quiz config |
| `POST /api/submissions` | — | Score + store a lead, sync Brevo, return result |
| `POST /api/admin/login` | password | Exchange `ADMIN_PASSWORD` for the admin token |
| `GET /api/admin/submissions` | coach | List submissions |
| `GET /api/admin/submissions/:id` | coach | One submission + answers |
| `GET /api/admin/submissions/export.csv` | coach | Leads CSV |
| `PUT /api/admin/quiz` | coach | Replace the quiz config |
