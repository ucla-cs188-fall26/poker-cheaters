<p align="center">
  <img src="docs/brand/tell-pixel-logo.png" width="772" alt="Tell logo: a pixel-art badge of a dealer with a playing-card head, next to gold TELL lettering and the line Catch the bluff">
</p>

# Tell

A course project that estimates whether a poker player is bluffing. Specialist models read the player's face, their speech and the board. A decision model combines those outputs into a bluff score and its top 2-3 reasons. The working app is a card tracker on Vercel (see [Card tracker](#card-tracker)); the Python prediction backend is kept alongside it.

## The name

<img src="docs/brand/tell-pixel-emblem.png" width="192" align="right" alt="Tell emblem: the dealer in a black suit and red tie, his head the ace of diamonds, winking behind a monocle, inside a gold ring">

In poker, a *tell* is a change in a player's behaviour that gives away what they are holding: a glance, a pause, a shift in their voice. Reading tells is what this app does, so that is its name. The repository is still called `poker-cheaters`.

The mascot is a dealer whose head is the ace of diamonds. He winks with one eye and watches you with the other through a monocle. Both logo images are in [`docs/brand/`](docs/brand/).

<br clear="right">

## Setup

You need Node 22+, Docker, and Python 3.12 or 3.13.

**Backend**

```sh
docker compose up -d --wait            # start Postgres

cd backend
python3.13 -m venv .venv               # or python3.12
source .venv/bin/activate
pip install -e ".[dev]"                # add facial or speech to install those models' libraries
alembic upgrade head
uvicorn app.main:app --reload
```

API docs are at http://localhost:8000/docs, and the health check is at http://localhost:8000/api/health.

**Frontend**

```sh
npm install
npm run dev
```

Vite forwards `/api` requests to the backend on port 8000.

**Tests**

```sh
cd backend && source .venv/bin/activate && pytest
```

## How a prediction works

```
                            ┌─ facial model ────┐
POST /api/predictions  ───▶ ├─ speech model ────┼─▶ decision model ─▶ score + top reasons
(game state + clips)        └─ statistics model ┘
```

Try it with a state-only request, using the `id` returned by the first command as the session ID:

```sh
curl -X POST localhost:8000/api/sessions -H 'Content-Type: application/json' -d '{"label": "demo"}'

curl -X POST localhost:8000/api/predictions \
  -F session_id=<session id> \
  -F 'state={"street":"river","pot_size":100,"bet_size":150,"big_blind":2,"num_active_players":2,"target_position":"late","board":["Kd","7c","2h","9s","3d"],"observer_hole_cards":["Ah","Qs"]}'
```

To record what really happened, send `{"was_bluff": true, "outcome_source": "self_report"}` to `POST /api/predictions/<id>/outcome`. Those labels become the training data.

## Card tracker

The app you can run today. One person logs a game, hand by hand, and gets a bluff read on every bet. It runs on Vercel alone: the React frontend plus serverless functions in `api/`, with a Neon Postgres database.

1. **Start a session** on the Track page (`/sessions`).
2. **Seat the table**: tap a + on the six-seat table to add each player, tap a player to give them the button, set the blinds, and deal. After that the button moves by itself each hand.
3. **Log each action in turn.** The tracker knows whose turn it is, what they owe and what is in the pot, so you only enter bet sizes. It asks for the flop, turn and river when the betting closes, and handles all-ins and side pots. An opponent's bets and raises come back with a bluff estimate and the top reasons behind it.
4. **Optional face read:** turn the camera on, choose who it is pointed at, calibrate their relaxed face for 10 seconds, and each bet they make carries their recent expression changes. The video is processed in your browser and never recorded or uploaded; only derived scores are sent.
5. **Pay the pot.** At the end of the hand, enter any cards that were shown and confirm who won. The pot resets for the next hand. Shown cards are what matters for the reads: that is what labels each of their bets as a bluff or a value bet, and fills their profile (bluff rate, how readable they are, and the tells that showed up).

To run it locally:

1. Install the Vercel CLI (`npm i -g vercel`) and run `vercel dev`. Plain `npm run dev` serves only the frontend.
2. Copy `.env.example` to `.env.local` and fill it in. Vercel won't pull Sensitive values, so copy the Google OAuth client and the Neon connection string from their consoles.
3. Run `db/schema.sql` against the Neon database (SQL editor or `psql`). It is safe to run again: every statement is `if not exists`.

Things to know:

- The statistics weights were fitted on public hand histories, and the face weighting is hand-set. The estimate is uncalibrated, so it is not a probability, and the screens say so.
- A bet is scored as a bluff by a simple hand-strength rule (`api/_lib/bluffRule.js`). Agree on it as a team before using the labels for training.
- Bets an opponent never showed down on stay unscored.
- Each user sees only their own sessions and opponents.
- Stack sizes aren't tracked, so mark a bet or call as all in yourself. Straddles aren't supported.

## The prediction backend (not currently used)

The FastAPI service described under Setup (upload prediction endpoints, models, Alembic, local Postgres) is kept for the prediction/ML work but is not deployed and not called by the app. The live multiplayer rooms that were built on it were removed, and can be found in git history (`f0fc29a`).

## Current status

- **Statistics model:** working, using hand-written poker rules.
- **Card tracker scoring** (`api/_lib/scoring.js`): features of the bet and board with weights fitted on public hands, plus the face score from the browser, fused as log-odds.
- **Facial and speech models:** stubs that don't affect the score. See [AGENTS.md](AGENTS.md) for how to implement them.
- **Decision model:** a weighted baseline with hand-set weights. Its output is an unvalidated score rather than a true probability, so responses report `calibrated: false`.

## Before collecting data

- **Define a bluff.** Agree on a written rule before labelling anything, since hands that don't reach showdown have no cards to check.
- **Get consent.** Faces and voices are biometric data, so everyone recorded must agree, and you should ask the instructor whether collecting a dataset needs IRB review. Raw clips are deleted after each request, and only model outputs are stored.
- **Keep it to research and demos.** Using this in real-money games would likely break the rules.
