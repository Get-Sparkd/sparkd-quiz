# STUCK Audit Quiz — V2 Build Prompt (from Diana)

> Jake: paste this whole file into Claude Code inside this repo. It changes the
> V1 "Bottleneck Finder" into the real STUCK Audit. **Do not rebuild.** Keep the
> stack, the config-driven quiz, the % scoring engine, Mongo, the coach panel and
> the CSV export. Only change what is listed below.
>
> Status: questions and result copy are DRAFTS until Diana approves the voice.
> Build with this copy; Diana edits it later in the coach panel.

---

## 0. What this quiz is for

A free 60–90 second diagnostic for career-driven women in their 30s–40s who are
putting in effort but not seeing results. She finds her biggest "leak", gets a
short fix + training, and Diana gets her contact info, her leak, all her answers,
and where she came from.

Funnel: content / ads / DMs → quiz → result email + DM → application → Loom → close.

**Rules:**
- No pricing and no program details anywhere on the quiz.
- No "Book a strategy call" and no booking embed. The next step is a DM or the application.
- Results are written by Diana. No AI-generated result text.
- Never put API keys in frontend code. Everything secret lives in `.env` / Vercel env.
- This repo is PUBLIC. Never commit `.env`, keys, or lead data.

---

## 1. Rename + branding

- `slug`: `stuck-audit`
- `title`: `The STUCK Audit`
- `hook`: `Find the leak that's keeping you stuck — in under 90 seconds.`
- `subhead`: `You're putting in the work. Something's leaking. Let's find it.`
- `steps`:
  1. `Answer 9 quick questions about your routine`
  2. `See your scores across Effort, Food and Standard`
  3. `Get your #1 leak and how to fix it`
- `ctaLabel`: `Find my leak`
- `freeNote`: `Free · Takes under 90 seconds`
- `submitLabel`: `Show my results`
- `scoringLabel`: `Finding your leak...`
- Keep the current visual style (white, black, gold hairlines, burgundy leopard CTA).

---

## 2. Page order (change from V1)

V1 asks for name + Instagram at the TOP. **Move all contact fields to the bottom.**
People should start answering right away; they give their info once they're invested.

Final order on the scrolling scorecard:

1. The 9 statements (grouped in 3 parts)
2. The 2 qualifier questions
3. The open question
4. "Where should I send your results?" → contact fields + SMS consent
5. `Show my results`

---

## 3. Pillars (replace fuel / move / recover)

Order matters: on a tie, the first pillar in this list wins.

| Order | id | name | tagline |
|---|---|---|---|
| 1 | `food` | FOOD | `What you eat, how much, and your weekends` |
| 2 | `effort` | EFFORT | `How you train and whether it's progressing` |
| 3 | `standard` | STANDARD | `Sleep, consistency, and putting yourself first` |

---

## 4. The 9 statements (DRAFT — Diana approves voice)

Keep the V1 scale: `0 = Not true yet` (red), `1 = Sometimes` (yellow), `2 = Nailed it` (green).
High = good. Lowest % = her leak. 3 statements per pillar (max 6 each).
Cut on Dec 17 to keep the quiz short: f4 (cultural foods), e3 (workouts progress), s3 (Monday restarts).

**FOOD**
- `f1` I know roughly how much protein I eat in a day.
- `f2` I know roughly how many calories I eat — not just "I eat healthy."
- `f3` My weekends look about the same as my weekdays.

**EFFORT**
- `e1` I follow a written training plan every time I work out.
- `e2` I track my weights and try to beat them over time.
- `e4` I lift weights to change my body — not just cardio and classes.

**STANDARD**
- `s1` I sleep 7+ hours most nights.
- `s2` I keep going when life gets busy — holidays, travel, work weeks.
- `s4` I make my workouts a priority, not something I fit in after everyone else.

---

## 5. Qualifiers (replace V1 qualifiers — NOT scored)

Show after the statements, before the contact fields. Both required.

- `ageRange` — `How old are you?` → `Under 30` / `30–39` / `40–49` / `50+`
- `coachingInterest` — `If you had the right plan and the right coach, would you be open to 1:1 coaching?` → `Yes` / `Maybe` / `No, I just want free tips`

## 6. Open question (keep V1)

- `fixOneThing` — `If you could change one thing about your body or routine in the next 30 days, what would it be?`
- Optional. Diana uses these answers for content.

---

## 7. Contact fields + SMS consent

Heading: `Where should I send your results?`

| Field | Required | Notes |
|---|---|---|
| First name | Yes | |
| Email | Yes | validate format |
| Phone | Yes | US format, store as E.164 (`+1XXXXXXXXXX`). **Not in V1 UI — add it.** |
| Instagram handle | Yes | strip a leading `@`, lowercase |
| SMS consent | No | checkbox, **unchecked by default**, separate from everything else |

SMS consent checkbox text, exactly:
> I agree to receive texts from Get Sparkd. Msg & data rates may apply. Reply STOP to opt out.

Store `smsConsent: true/false` and `smsConsentAt` (timestamp, only when true) on the
submission. Nobody gets texted unless `smsConsent === true`. This is what lets us
turn on Sendblue later without re-collecting consent.

---

## 8. Scoring (keep V1 engine, add one rule)

Keep: per pillar `percent = raw / max`, lowest % = leak, ties → first pillar in order.

**Add the "IT'S ALL OF IT" rule (check this FIRST):**
- If **every** pillar scores **2 or less out of 6** (≤ 33%), result = `all`.
- `all` gets no training. It sends her straight to the application.

Store `bottleneckPillarId` as `food` / `effort` / `standard` / `all`.
Add test cases to `backend/tests/scoring.test.js`:
1. All three pillars ≤ 2/6 → `all`
2. One pillar at 3/6, others ≤ 2/6 → NOT `all` (lowest pillar wins)
3. Tie for lowest between effort and standard → `effort`
4. Tie between food and effort → `food`

---

## 9. Source tracking (`?source=`)

- On load, read `source` from the URL query (`quiz.getsparkd.fit/?source=dm`).
- Lowercase + trim it. Allowed values:
  `bio`, `dm`, `story`, `ad`, `email`, `sms`, `podcast`, `app`
- Missing → `direct`. Anything not on the list → `other` (also store the raw value in `sourceRaw`).
- Keep it through the whole page (it's one page, so just keep it in state) and send it with the submission.
- Save `source` on the submission, show it in the coach panel list, and add it as a CSV column.

Test: open `/?source=dm`, submit, confirm `dm` shows in the coach panel and the CSV.

---

## 10. Results screen

Keep the V1 layout (scores card with bars, #1 leak card). Change the copy and the CTA.

- Pill: `Your results`
- Headline: `[Name], your biggest leak is [FOOD / EFFORT / STANDARD]`
- Diagnosis + "what to fix first" from config (Diana's copy — placeholders below)
- Replace "Show me how to fix it → book a call" with:
  - Button 1: `Watch your fix` → the Fix page (training video for that leak)
  - Button 2: `DM me "FOOD LEAK"` (or `EFFORT LEAK` / `STANDARD LEAK`) → opens `https://ig.me/m/getsparkd`
  - Small line under it: `I'll reply personally. Your results are also in your inbox.`

**If result = `all`:**
- Headline: `[Name], it's not one leak — it's all of it.`
- Short copy (Diana writes): you're doing everything on your own and it's all leaking at once; this is exactly what 1:1 coaching fixes.
- One button: `Apply to work with me` → `https://form.typeform.com/to/sD378w1d?source=quiz`
- No training video, no DM button.

### Placeholder result copy (Diana replaces in the coach panel)

- **FOOD** — diagnosis: `You're putting in the work, but your food isn't matching it. "Eating healthy" without knowing your protein and calories — and weekends that undo the week — keeps you stuck.` fixFirst: `Start with protein: hit a palm-sized portion at every meal for 7 days. Keep your rice and tortillas — just measure them.`
- **EFFORT** — diagnosis: `You're showing up, but your training isn't progressing. Same workouts, no plan, no tracking = your body has no reason to change.` fixFirst: `Follow a written plan and write down every weight you lift this week. Next week, beat one number.`
- **STANDARD** — diagnosis: `You know what to do — life keeps winning. Short sleep, Monday restarts and putting yourself last make every other habit fall apart.` fixFirst: `Set one non-negotiable: 3 workouts on your calendar this week, like meetings. No Monday restarts.`

---

## 11. Fix page (`/fix?b=<pillar>`)

- Remove the booking embed, "Book a strategy call" and "What happens on the call".
- Keep: headline, subhead, video embed (`videoUrl` per pillar from config).
- Under the video: the same `DM me "[PILLAR] LEAK"` button + a secondary link `Ready for 1:1 coaching? Apply here` → `https://form.typeform.com/to/sD378w1d?source=quiz`
- Video status (Diana fills in `videoUrl` when ready):
  - EFFORT → existing **3-Day Workout Standard** training
  - STANDARD → existing **Weekend Warrior** training (Diana to confirm the mapping)
  - FOOD → **not filmed yet.** Until it exists, show a placeholder: `Your FOOD training drops soon — check your email.`
- If `videoUrl` is empty, show the placeholder, never a broken player.

---

## 12. Brevo (email list + tags)

Server-side only. Add `BREVO_API_KEY` to `.env.example` (empty value) and to Vercel env.

On every successful submission, the backend creates or updates the Brevo contact
(`updateEnabled: true`) with:

| Brevo attribute | Value |
|---|---|
| `FIRSTNAME` | first name |
| `SMS` | phone (E.164) |
| `INSTAGRAM` | handle |
| `STUCK_LEAK` | `FOOD` / `EFFORT` / `STANDARD` / `ALL` |
| `QUIZ_SOURCE` | source value |
| `AGE_RANGE` | qualifier answer |
| `COACHING_INTEREST` | qualifier answer |
| `SMS_CONSENT` | true / false |

- Add the contact to a list named **STUCK Quiz** (put the list id in env: `BREVO_STUCK_LIST_ID`).
- The custom attributes must be created in Brevo first (Contacts → Settings → attributes). Diana/Jake do this before testing.
- If Brevo fails, **still save the submission in Mongo and still show the result.** Log the error and set `brevoSynced: false` on the submission so we can resend.
- The result emails themselves are built in Brevo (automation triggered by the list + `STUCK_LEAK`), not in this code.

### Result email content (built in Brevo after the hour — for reference)
- Subject: `[Name], your biggest leak is [LEAK]`
- Body: the leak, the fix-first step, the training link (`/fix?b=...`), the DM CTA.
- **FOOD only:** add the Spark'd Sazon free 7-day trial — ONLY once the trial actually exists in Stripe / the App Store. Do not promise it before then.
- **ALL:** the application link, no trial, no training.

---

## 13. Data we keep (Mongo `Submission`)

Add to the model + CSV export: `phone` (already in model), `smsConsent`, `smsConsentAt`,
`source`, `sourceRaw`, `brevoSynced`, `sheetSynced`. Keep everything V1 already stores (all 9
answers, scores, qualifiers, open answer, timestamps).

The coach panel CSV export stays as a backup.

## 13b. Google Sheet (Diana's view) + funnel counts

Sheet: **STUCK Quiz Leads** (in the team@getsparkd.fit Drive). Diana shares it as Editor with the service account. Add `GOOGLE_SERVICE_ACCOUNT_JSON` and `STUCK_SHEET_ID` to env (never commit them).

**Leads tab:** append one row per finished quiz, columns A–W in exactly this order (row 1 already has the headers; never insert or move columns):

A Submitted at (America/Chicago) · B First name · C Email · D Phone · E Instagram · F Source · G Leak · H FOOD score (of 6) · I EFFORT score (of 6) · J STANDARD score (of 6) · K Age range · L Open to coaching · M SMS consent · N One thing to change · O f1 · P f2 · Q f3 · R e1 · S e2 · T e4 · U s1 · V s2 · W s4

Columns X (VA status) and Y (VA notes) are for the VAs. The backend never writes there.

Exact values (the Summary tab counts these strings):
- Leak: `FOOD`, `EFFORT`, `STANDARD`, `ALL`
- SMS consent: `Yes` / `No`
- Age range: `Under 30`, `30–39`, `40–49`, `50+` (en dash)
- Open to coaching: `Yes`, `Maybe`, `No, I just want free tips`
- Source: the lowercase list from section 9
- Answers: 0 / 1 / 2 as numbers

**Funnel counts:** log 3 events in Mongo: `viewed` (landing loads), `started` (first answer tapped), `finished` (submission saved), each with `source` and date. Write one row per date per source to the **Funnel** tab: A Date · B Source · C Viewed · D Started · E Finished (update the row for today/source if it exists). Columns F–G are formulas; don't write there.

If the Sheet write fails, still save to Mongo, still show the result, log it, and set `sheetSynced: false`.

---

## 14. Hosting

- Vercel (already set up in `vercel.json`).
- Custom domain: `quiz.getsparkd.fit`. Add it in Vercel → Domains. Diana adds the CNAME
  in Namecheap (Host `quiz`, value from Vercel). Diana does the Namecheap step herself — no shared passwords.
- Until DNS is live, test on the `*.vercel.app` URL. `?source=` works the same there.

---

## 15. NOT in V2 (do not build now)

- Sendblue texts (later — we're only collecting consent now)
- Follow-up email sequence (built in Brevo, not code)
- Any pricing, checkout, or booking

---

## 16. Done = all of these pass

1. Open `/?source=dm` on a phone. Answer all 9, both qualifiers, fill contact, leave SMS box unchecked → result shows.
2. Coach panel shows that lead with `source = dm`, phone in E.164, `smsConsent = false`, all 9 answers.
3. Same lead appears in Brevo, in the **STUCK Quiz** list, with `STUCK_LEAK` and `QUIZ_SOURCE` filled.
4. Submit again with the SMS box checked → `smsConsent = true` + timestamp, `SMS_CONSENT = true` in Brevo.
5. Answer "Not true yet" to everything → result is **ALL** → only the application button shows, link ends in `?source=quiz`.
6. DM button opens `ig.me/m/getsparkd`.
7. Fix page with no `videoUrl` shows the placeholder, not a broken player.
8. No pricing, no booking, no API keys anywhere in the frontend bundle.
9. `npm test` passes, including the 4 new scoring tests.
10. The test lead shows up as a row on the Leads tab of the Sheet, and the Summary tab's Total leads goes from 0 to 1.
11. The Funnel tab shows today's viewed / started / finished for `dm`.
