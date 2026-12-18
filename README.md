# SPARK'D Quiz — The Bottleneck Finder

Diana's lead-gen quiz for Get Sparkd. One scrolling scorecard, 12 statements,
3 pillars, a #1 bottleneck result, and a per-bottleneck Fix page.
Free — no payment anywhere.

**Style:** Spark'd Sazon's actual design system, copied from the Sazon repo —
not an approximation. Tokens in `src/styles/theme.css` (espresso `#111110`,
burgundy `#6E1423`, gold `#A07C2C`, hairline gold `#E2D3AC`, 24px cards with
Sazon's soft shadows, 28px buttons, 20px inputs on `#FAF8F4`); bundled
Fraunces + DM Sans in `src/styles/fonts.css` + `src/assets/fonts/` (no
runtime font URLs); Sazon's real `src/assets/leopard.svg` on primary CTAs
only; Jake's real SPARK'D mark (`src/assets/sparkd-mark.png`) in a live-type
lockup — SPARK'D in black, QUIZ in gold letterspaced serif — on every
screen. Animations use Sazon's motion system (`src/lib/motion.js`, the
`motion` package): its five springs, tap scales, fadeUp/stagger entrances,
AnimatedOutlet-style page transitions, animated progress + score bars, and
a burgundy-ring scoring spinner, all reduced-motion aware. Red/yellow/green
appear only as functional answer/score tones.

## The flow (what shipped)

1. **Landing** — single viewport, no nav/footer. 3 pillar pills, headline,
   subhead, "How it works" (3 steps), one CTA, "Free · Takes under 3 minutes".
2. **Scorecard** — ONE long scrolling page, all statements visible (no
   one-at-a-time, no Back/Next). Sticky progress bar: "X of 12 answered".
   - Top: **About you** — Name, Instagram handle, plus config-driven
     qualifier dropdowns.
   - Statements grouped in 3 parts with **uneven counts (seed: 6 / 2 / 4)**.
     Any count per pillar is supported.
   - Each statement: 3 pills, values **0 / 1 / 2** — "Not true yet" /
     "Sometimes" / "Nailed it" — selected pill color-codes red / yellow /
     green. Labels and tones are editable in config.
   - Bottom: one open-ended question, then Email ("Where should we send
     your results?"), then **Show my results**. A brief "Scoring your
     results..." interstitial follows.
3. **Results** — "Your results" pill, "Your #1 bottleneck is [Pillar]",
   a line personalized with the lead's name, the bottleneck card
   (diagnosis + what to fix first), a scores card (every pillar as X/Y with
   a bar at % of max; lowest tagged "#1 bottleneck"), and a "What's next?"
   card with **Show me how to fix it**.
4. **Fix page** (`/fix?b=<pillar-id>`) — per-bottleneck headline/subhead,
   video placeholder or embed (config `videoUrl` per pillar), "Book a
   strategy call" CTA, "What happens on the call" (3 steps, step 2 names
   the bottleneck), and a booking embed placeholder (config
   `bookingEmbedUrl` — Calendly/iClosed-style).

## Scoring (read this before editing questions)

- Per pillar: `percent = raw / max`, where `max = statements in pillar x 2`.
- **Bottleneck = lowest PERCENTAGE of max — not lowest raw sum.** Pillar
  maxima differ because statement counts are uneven.
- **Ties:** the pillar that appears first in `pillars` order wins.
- Scoring runs on the backend (`POST /api/submissions`) and is the single
  source of truth. Covered by `backend/tests/scoring.test.js`, including a
  case where the raw-lowest pillar differs from the %-lowest pillar.

## How Diana edits the quiz

Everything is config-driven — no code changes needed:

- **Coach panel:** open `/#/admin`, enter the `ADMIN_TOKEN`, "Edit quiz
  config", edit the JSON (title, hook, pillars, statements, scale labels,
  qualifiers, open question, diagnoses, fix headlines, video/booking URLs),
  save. Changes are stored in Mongo (`QuizConfig`) and served by
  `GET /api/quiz`.
- **Seed file:** `backend/src/data/seedQuiz.js` (mirrored as the frontend
  fallback in `src/config/quizConfig.js`) is the template quiz with
  placeholder coaching copy — replace it with Diana's real pillars,
  statements and copy, then re-seed a fresh database.
- Coach panel also lists submissions (with qualifier answers and the
  open-ended answer), shows one submission's full answers, and exports
  leads as CSV.

## Stack (same as Spark'd Sazon)

- One repo, one root `.env` (see `.env.example`; never commit a real `.env`)
- React + Vite frontend at repo root; Node + Express backend in `backend/`
- MongoDB via mongoose: `QuizConfig`, `Submission`
- Vercel Services (`vercel.json`): frontend + `/api` + `/health` on one domain
- Auth for the coach panel: `x-admin-token` header matching `ADMIN_TOKEN`,
  or — when no token is set — an `x-coach-email` in `COACH_EMAILS`
  (Diana's coach email goes in env, never in code)

## Run locally

```bash
cp .env.example .env   # fill in MONGODB_URI, ADMIN_TOKEN, COACH_EMAILS
npm run setup
npm run dev            # client :5173, server :4000
npm test               # backend scoring tests
npm run build          # frontend build
```

Without `MONGODB_URI` the quiz still renders and scores from the seed
(submissions return `stored: false` and the panel is unavailable) — useful
for demos, not for collecting leads.

## API

| Route | Auth | Purpose |
|---|---|---|
| `GET /health` | — | `{ status, db }` |
| `GET /api/quiz` | — | Active quiz config |
| `POST /api/submissions` | — | Score + store a lead, return result |
| `GET /api/admin/submissions` | coach | List submissions |
| `GET /api/admin/submissions/:id` | coach | One submission + answers |
| `GET /api/admin/submissions/export.csv` | coach | Leads CSV |
| `PUT /api/admin/quiz` | coach | Replace the quiz config |
