# Practice dashboard: backend architecture

## The three parts

```
Browser (React, npm run dev :5173)
   │  record / upload, show dashboard
   ▼
Our backend (Flask, backend/app.py :5000)          ← this folder
   │  converts audio, splits long recordings, measures active playing,
   │  calculates tempo / rushing / rhythm, saves history, builds the dashboard
   ▼
Evaluation model (stft_hmm_v3, ui/server.py :8001)  ← the other team's repo, branch shreema-hmm
      grades ONE recording against ONE score: which notes were ok / wrong / missing,
      late, held too long or extra, and when each note was played
```

The evaluation API stays unchanged and is used as-is. It answers "which notes
were right, and when were they played?" for one recording. Everything about
*how* the student plays over time (tempo shape, rhythm, practice habits,
progress) is calculated here.

## Running it

Three terminals:

```bash
# 1. evaluation model (their repo, branch shreema-hmm, cloned to ~/Desktop/cadence-v3)
cd cadence-v3
python ui/server.py --port 8001

# 2. our backend
cd phl-practice-app-2/backend
pip install -r requirements.txt        # also needs ffmpeg installed
EVAL_API_URL=http://127.0.0.1:8001 python app.py     # http://127.0.0.1:5000

# 3. frontend
cd phl-practice-app-2/frontend
npm run dev
```

Their API uses port 8001 here because some laptops already have another
program (Splunk) on port 8000. Any free port works, as long as `EVAL_API_URL`
matches it. Both terminals need the `piano` conda environment active, so that
Python 3.11 and ffmpeg are found.

Settings (environment variables, all optional):

| Variable | Default | Meaning |
|---|---|---|
| `EVAL_API_URL` | `http://127.0.0.1:8000` | where the evaluation API runs |
| `PIANO_EVAL_API_TOKEN` | none | passed on if their API requires a token |
| `CADENCE_DB` | `backend/data/cadence.db` | accounts + practice history file (SQLite) |
| `HOST` | `127.0.0.1` | set to `0.0.0.0` so other computers can reach the backend (turns debug mode off) |
| `SESSION_GAP_MINUTES` | `30` | a longer break starts a new practice session |

## Files

| File | Job |
|---|---|
| `app.py` | HTTP routes |
| `analytics/eval_client.py` | the only code that talks to the evaluation model; translates its results |
| `scores/*.toml` | our own pieces (e.g. the 16-bar `ode_to_joy.toml` participants play); listed first |
| `analytics/audio.py` | convert to WAV, detect playing vs silence, cut long recordings into takes |
| `analytics/ingest.py` | what happens to one upload, start to finish |
| `analytics/takes.py` | one evaluated take → summary (run-through or passage, accuracy, tempo, rhythm, errors per bar) |
| `analytics/tempo.py` | tempo curve, rushing/dragging, stability, early/late notes |
| `analytics/store.py` | accounts, sign-in tokens, sessions, uploads and takes in SQLite |
| `show_users.py` | prints every username and password |
| `analytics/dashboard.py` | builds the dashboard JSON, one key per card |
| `tests/test_tempo.py` | checks the tempo maths on synthetic recordings |
| `docs/sample_dashboard.json` | a real dashboard response, for building the UI without running anything |

## Pieces

The piece list is our own scores (`backend/scores/*.toml`) followed by the
model's built-in pieces (its practice drills are hidden). A score file lists
each note as `[pitch, beats]`; a tied note is one longer note. The model grades
against exactly these notes, so they must match the sheet music participants
read: same key, same octave. After adding or editing a score, restart the
backend (the piece list is cached for 5 minutes).

Pieces that start with a pickup note show the pickup as part of bar 1.

## Accounts

Each participant signs up with a username and password. Everything they record
is saved to their account, so "vs last", "vs baseline", history and
"Compared to last practice" only ever compare a person with themselves.

Kept deliberately simple for the pilot:
- **Passwords are stored in plain text** so the study team can tell someone
  their password. List everyone with `python show_users.py` (from `backend/`).
  The sign-up page tells participants not to reuse a password from elsewhere.
- Signing in gives the browser a random token (kept in `localStorage`, sent as
  `Authorization: Bearer <token>`). It lasts until they sign out.
- Usernames are not case-sensitive ("Alice" and "alice" are the same account).
  Any non-empty username and password are accepted.
- No password reset and no lockout.
- Practice recorded before accounts existed belongs to no one, so nobody sees it.

## Running it for the pilot (one shared server)

1. **Backend reachable from other computers:** start it with
   `HOST=0.0.0.0 EVAL_API_URL=http://127.0.0.1:8001 python app.py`.
   The evaluation API can stay private (`--port 8001` on 127.0.0.1); only our
   backend talks to it.
2. **Frontend pointing at the server:** create `frontend/.env` with
   `VITE_API_URL=http://<server address>:5000`, then `npm run build` and serve
   the `frontend/dist` folder (or run `npm run dev -- --host` for an informal pilot).
3. **Use HTTPS if participants connect over the internet or public Wi-Fi.**
   Without it, passwords travel unencrypted. On a trusted local network for a
   short pilot, plain HTTP is an accepted risk.
4. **Back up `backend/data/cadence.db` daily, and keep the copies private.** It
   holds every account (including passwords) and every take.
5. The Flask development server is fine for a handful of participants. For more
   than ~20 people practising at once, run it under a production server
   (e.g. `waitress-serve --port 5000 app:app`).

## Endpoints

| Method & path | What it does |
|---|---|
| `POST /api/auth/signup` | JSON `{ username, password }` → `{ token, user }` |
| `POST /api/auth/login` | JSON `{ username, password }` → `{ token, user }` |
| `POST /api/auth/logout` | ends this sign-in |
| `GET /api/auth/me` | who is signed in |
| `GET /api/health` | our status, plus whether the evaluation API is reachable |
| `GET /api/scores` | pieces you can practise (passed through from the evaluation API) |
| `POST /api/takes` | upload a recording. Form fields: `file`, `score_id`, `mode` = `take`, `session` or `auto`. Returns `{ upload, takes, dashboard }` |
| `GET /api/dashboard/<score_id>` | the dashboard for the latest take (`?take_id=N` for an older one). 404 `NO_TAKES` if nothing was recorded yet |
| `GET /api/takes?score_id=…` | list of saved takes |
| `DELETE /api/history/<score_id>` | wipe your own saved practice for a piece |

Everything below `/api/scores` requires sign-in (`Authorization: Bearer <token>`)
and only reads or writes the signed-in user's own practice; without it you get
401 `NOT_SIGNED_IN`.

Any audio format works for uploads (browser `.webm`, phone `.m4a`, `.mp3`,
`.wav`). The backend converts it before sending it to the evaluation API.
Errors come back as `{ "error": { "code", "message" } }`.

## Dashboard: which field feeds which card

Frontend: `const d = useDashboard()` (in `frontend/src/useDashboard.js`), then
read `d.dashboard`. Sign-in lives in `frontend/src/useAuth.js`; the token is
attached to every request by `frontend/src/api.js`. All fields below are inside `d.dashboard`.

| Card in the design | Fields |
|---|---|
| **Title** | `score.title`, `score.section` |
| **Sheet music highlight** | `sheet.highlight` = `[{ type: "tempo" \| "pitch" \| "rhythm", start_bar, end_bar }]`. Note level: `sheet.events[]` with `bar`, `status` (`ok`/`wrong`/`missing`), `expected`/`observed` (MIDI, `midiToName()` in `api.js`), `timing` (`on_time`/`early`/`late`) |
| **Tempo Across the Piece** | `tempo.curve` = `[{ beat, bar, bpm }]` (line). `tempo.bars` = `[{ bar, bpm, status }]` (`status` is `rushing` / `dragging` / `steady`). `tempo.regions` for the shaded "Rushing · m. 3–4" boxes. `tempo.target_bpm` for a reference line. X axis: `take.total_bars` bars |
| **Note accuracy** | `note_accuracy.accuracy` (%), `.wrong_pct`, `.missed_pct`, `.extra`, `.vs_last`, `.vs_baseline` (percentage points; `null` = nothing to compare yet) |
| **Active playing** | `active_playing.active_minutes` "of" `.recorded_minutes`, `.run_throughs`, `.passage_repeats`, `.passages` (`[{ text: "Measures 1–2", count }]`, most practised first), `.active_pct` |
| **Tempo stability** | `tempo.stability` (0–100), `tempo.stability_vs_baseline`, `tempo.summary` ("Rushing, up to 124 bpm"), `tempo.average_bpm`, `tempo.vs_target_pct` |
| **Top Problem Areas** | `problem_areas` = up to 3 of `{ rank, type, label, text, detail }`, e.g. `{ label: "Rushing", text: "Measure 4", detail: "up to 124 bpm (+13% vs your tempo)" }`. Types: `tempo`, `pitch`, `rhythm` |
| **Compared to Last Practice** | `comparison` (`null` until there are two sessions). Chart: `comparison.bars` = `[{ bar, last_bpm, this_bpm }]`. Text: `comparison.tempo.text` ("More steady"), `comparison.tempo.stability_change_pct`, `comparison.pitch.improvement_pct` (% fewer wrong/missed notes), `comparison.pitch.most_improved` (`["Measures 2–3"]`) |
| **Rhythm tab (optional)** | `rhythm.on_time_pct`, `.early`, `.late`, `.notes[]` with `offset_ms` |
| **Progress page (optional)** | `history` = one entry per session: `accuracy`, `stability`, `average_bpm`, `on_time_pct`, `active_minutes` |

## How the numbers are worked out

**Tempo curve.** The evaluation API reports, for every note, its position in
the score (`start_beat`) and when it was played (`start_seconds`). Over a
sliding window of half a bar either side, we fit a straight line through
(beat, time). The slope is seconds per beat, and 60 ÷ slope = BPM at that
point. Missed notes have no time and are skipped.

**Rushing / dragging.** Each bar's tempo is compared with the player's *own*
typical tempo in that take (the median of the curve). More than 10% faster is
rushing, and more than 10% slower is dragging. This measures *speeding up and
slowing down*. Being faster or slower than the written tempo overall is a
separate number: `tempo.vs_target_pct`.

**Tempo stability.** It's based on how much the tempo curve varies:
`100 × (1 − 2.5 × coefficient of variation)`, clamped to 0–100. A perfectly
even take scores 100, about ±4% wobble scores 90, and about ±20% scores 50.

**Rhythm (early / late).** Each note is compared with where its neighbours on
*both* sides say it should land, not counting the note itself. It's "on
time" within 15% of a beat (at least 50 ms). So a gradual tempo change isn't
penalised, but a single rushed or hesitant note is. Notes at the very start
or end of a take have no neighbour on one side and aren't judged.

**Run-through vs passage.** The evaluation API always grades against the whole
score, so bars that weren't attempted come back as "missing". We find the
longest stretch of the score that was played. If it covers at least 80%, the
take is a run-through. Otherwise it's a passage (e.g. bars 1–2), and accuracy,
tempo and rhythm are calculated over that stretch only. Fewer than 3 matched
notes means the take wasn't this piece, and it's marked `unmatched`.

**Active playing.** The recording is cut into 50 ms frames. Frames within
35 dB of the loudest playing count as sound. Pauses under 2.5 s count as part
of playing (rests, breaths), and anything longer counts as idle. Active
minutes are summed over the session's recordings.

**Practice sessions.** Recordings of the same piece less than 30 minutes apart
belong to one session. A long recording (`mode: "session"`, or `auto` with a
recording over 45 s that has pauses) is split at the pauses. Each part is
graded separately and counted as a run-through or a passage repeat. So a
student can leave the recorder on for a whole practice and still get
"3 run-throughs, 21 passage repeats".

**Comparisons.** `vs_last` and `vs_baseline` compare with the previous and the
first take of the *same kind* (e.g. run-through of bars 1–4). The
"Compared to Last Practice" card compares the averages of this session with
the previous session, using run-throughs when there are any.

## Known limits

- **Note times have some noise.** They come from the model's alignment (about 23 ms per frame), so a single bar's BPM can wobble a few percent. That's one reason the rushing threshold is 10%.
- **Short pieces.** The supported pieces are short (Ode to Joy is 4 bars), so charts have 4 bars, not 264.
- **Extra notes have no location.** The evaluation API counts extra notes but doesn't say where they were, so they appear in `note_accuracy.extra` but not on the sheet or in the problem areas.
- **Their own tempo and rhythm fields aren't used.** `timing.average_bpm` from the evaluation API didn't match the note times in our tests, and their `rhythm_score` is the share of notes not missed. Both are ignored, and this backend's own values are used instead.
- **Partial takes are approximate.** Passage detection relies on the model marking unplayed bars as missing. It worked in our tests, but a passage that repeats a pattern from elsewhere in the piece could be placed in the wrong bars.
- **Active time depends on the room.** It counts *sound*, so talking or other noise during practice counts as playing.
- **History lives in one SQLite file** on the machine running the backend; back it up.

All thresholds are constants at the top of `analytics/tempo.py`,
`analytics/audio.py`, `analytics/takes.py` and `analytics/ingest.py`.
