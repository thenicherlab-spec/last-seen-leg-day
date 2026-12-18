# LAST SEEN: LEG DAY

**Your Hevy log, investigated. Every joke is evidence.**

Deadlift. Last seen 73 days ago. Was wearing 140 kg × 3. Family is worried.
Calves: no confirmed sighting in 96 days. Bench press is a person of interest —
seen at the scene 5× in 14 days. Upper body has an alibi. Leg day does not.

Built for **Hevy Labs** (Funniest Idea, with a real utility loop inside it).
Not a dashboard, not an AI coach: a missing-persons board computed entirely from
your own Hevy history, plus a **Rescue Mission** that writes the comeback session
back into Hevy as a routine.

## What it does

- **Cold cases** — exercises you did regularly (at least twice; hotel-gym one-offs
  don't count) and haven't logged in 21+ days, with last-seen date and last top set.
- **Wanted muscles** — primary muscle groups untouched for 14+ days. Cardio, neck and
  full-body are excluded on purpose: nobody gets shamed for not training neck.
- **Person of interest** — whatever keeps showing up instead.
- **Evidence wall** — workouts and leg days in 28 days, open cases, longest silence.
- **Wanted poster PNG** — 1080×1350, drawn on canvas in your browser, made to be sent
  to a friend.
- **Rescue Mission** — up to five missing exercises, one heavy compound maximum
  (a reunion, not a punishment), re-entry loads at 65–75% of your last logged top set
  depending on how long they've been gone. **Nothing is written until you confirm.**
- **Demo mode** — Alex, a clearly fictional lifter with devoted arms, so judges and
  curious people see the full board before connecting anything. Empty and thin accounts
  get an honest "not enough evidence yet", never a broken board.

Deterministic maths. **No AI at runtime, no database, no leaderboard, no comparison to
anyone else.** Hevy tokens live in one encrypted (AES-256-GCM), http-only cookie;
workouts are read, investigated, and forgotten. Not medical or coaching advice.

## Stack

No dependencies, no build step. Vanilla HTML/CSS/JS (`public/`), one shared logic file
that also runs in Node for tests (`public/logic.js`), and five small Netlify Functions
for OAuth and the Hevy API (`netlify/functions/`, shared code in `netlify/lib.js`).
Scopes: `read-workout`, `read-exercise`, `modify-routine` (the last one only for the
confirmed rescue routine).

```
public/index.html   the board
public/logic.js     investigation logic + demo data (browser + Node)
public/app.js       rendering, poster canvas, rescue confirmation
netlify/lib.js      encrypted session, OAuth, Hevy API client
netlify/functions/  auth · callback · data · rescue · logout
test/logic.test.js  node test/logic.test.js
```

## Deploy (Netlify, free tier)

1. Push this folder to GitHub (see below) or drag it into Netlify. `netlify.toml`
   already sets publish = `public`, functions = `netlify/functions`, and the routes
   `/api/*` + `/oauth/callback`.
2. In **Netlify → Site configuration → Environment variables** set:
   - `HEVY_CLIENT_SECRET` — from the Hevy developer portal. **Never commit this.**
   - `SESSION_SECRET` — optional but recommended; any long random string.
   - `HEVY_CLIENT_ID` — optional; defaults to the registered app's public client ID.
3. Redeploy, note the site URL, then in the **Hevy developer portal** replace the
   placeholder redirect URI with exactly:
   `https://YOUR-SITE.netlify.app/oauth/callback`
   (The app derives its redirect from Netlify's `URL` env, so if you later add a
   custom domain, add that callback in Hevy too and make it the primary domain.)
4. Test in order: demo board → Connect Hevy → consent → your board → poster PNG →
   Rescue (confirm) → check the routine appears in Hevy → disconnect.
5. **Apply for Hevy integration review early.** An unreviewed OAuth app works for
   10 accounts; don't burn slots on testers, and don't let judges be account #11.

Local demo only (no OAuth): `python3 -m http.server -d public 8791` then
`http://127.0.0.1:8791/?demo=1`. Full local OAuth needs `netlify dev` and a
`http://localhost:8888/oauth/callback` redirect registered in Hevy, if the portal
allows localhost.

## GitHub (submission needs a repo)

```bash
cd hevy-last-seen
git init && git add -A && git commit -m "LAST SEEN: LEG DAY — Hevy Labs"
gh repo create last-seen-leg-day --public --source=. --push   # or create in the UI
```

`.gitignore` already excludes `.env*`. The client secret exists only in Netlify env.

## Submission checklist (Hevy Labs)

- [ ] Live link judges can use with their own Hevy accounts (integration review applied for)
- [ ] Public repo (this folder)
- [ ] Three screenshots — **retake in a real browser after deploy**; `screenshots/` here
      are previews rendered from the verified demo data, not browser captures
- [ ] Category: Funniest Idea (Staff Favorite is automatic)
- [ ] Closes **17 Jan 2027, 10:59 EAT** (16 Jan 23:59 PST). Judged as submitted.

## Honest limitations

- Reads up to 200 workouts (Hevy pages at 10) — about a year for most lifters. A lift
  abandoned before that window won't appear as a cold case.
- Weights are shown in kg, as Hevy's API stores them. Pound users will notice; a unit
  toggle is the first post-launch fix if judges ask.
- Routine creation follows Hevy's documented `POST /v1/routines` shape but has not yet
  been exercised against a live account — first real rescue is the test, and failures
  surface as a plain error with nothing created.
- Refresh tokens are single-use; the session cookie is rewritten whenever a refresh
  happens. Using the app in two browsers at once can invalidate one of them (reconnect fixes it).

## Licence / credit

Original code for Hevy Labs. Not affiliated with Hevy. Alex the demo lifter is fictional;
any resemblance to your training is the entire point.
