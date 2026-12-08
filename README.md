<p align="center">
  <img src="docs/brand/tell-pixel-logo.png" width="772" alt="Tell logo: a pixel-art badge of a dealer with a playing-card head, next to gold TELL lettering and the line Catch the bluff">
</p>

# Tell

A course project that estimates whether a poker player is bluffing. The working app, **Tell**, is a card tracker: one person logs a game hand by hand and gets a bluff read, with its main reasons, on each bet an opponent makes.

## Quick start (for graders)

No accounts, API keys or database setup needed. You only need [Node.js](https://nodejs.org) 22.12 or newer.

In a terminal:

```sh
git clone https://github.com/ucla-cs188-fall26/poker-cheaters
cd poker-cheaters
npm install
npm run local
```

Then open **http://localhost:3000**. You are signed in automatically as "Demo User". Press Ctrl+C to stop.

**Try it in two minutes:**

1. Click **Track** and start a session.
2. On the table, tap **+** to seat yourself and two opponents (type a name to create each one), then click **Deal hand 1**.
3. Log each player's action in turn. Call or check until the app asks for the flop, then pick three cards.
4. Have an opponent **bet**. Their bluff read and its reasons appear in the latest read panel.
5. Have the other players fold. Enter the bettor's two cards as shown, then confirm the winner. **Insights** now counts that bet.

Local mode replaces Google sign-in and the hosted database, so those two are not exercised. Everything else runs the same code as the deployed app. Your data is saved in `.local-db/`; delete that folder to start over. If port 3000 is busy, set the `PORT` environment variable to another number.

## The name

<img src="docs/brand/tell-pixel-emblem.png" width="192" align="right" alt="Tell emblem: the dealer in a black suit and red tie, his head the ace of diamonds, winking behind a monocle, inside a gold ring">

In poker, a *tell* is a change in a player's behaviour that gives away what they are holding: a glance, a pause, a shift in their voice. Reading tells is what this app does, so that is its name. The repository is still called `poker-cheaters`.

The mascot is a dealer whose head is the ace of diamonds. He winks with one eye and watches you with the other through a monocle. Both logo images are in [`docs/brand/`](docs/brand/).

<br clear="right">

## How it's built

The deployed app runs on Vercel alone: a React (Vite) frontend plus serverless functions in `api/`, with a Neon Postgres database. Local mode (`scripts/local.js`) runs the same frontend and functions in one Node process with an embedded Postgres. The [Python code in `backend/`](#the-python-backend) holds the weight-training scripts and a prediction service the app doesn't use.

Project conventions are in [AGENTS.md](AGENTS.md).

## Developing with real sign-in and database

For development against Google sign-in and Neon (to just try the app, use the [quick start](#quick-start-for-graders)). You need Node 22.12+, the Vercel CLI (`npm i -g vercel`), a Google OAuth client and a Neon database.

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in. Vercel won't pull Sensitive values, so copy the Google OAuth client and the Neon connection string from their consoles.
3. Run `db/schema.sql` against the Neon database (SQL editor or `psql`). It is safe to run again.
4. `vercel dev`, then open http://localhost:3000.

Plain `npm run dev` serves only the frontend, so sign-in and the tracker don't work there.

Other commands: `npm run build` and `npm run lint`. The app has no JavaScript tests yet.

## Using the tracker

On the deployed app, sign in with Google (local mode signs you in for you). The username and password form on the login page is visual only.

1. **Start a session** on the Track page (`/sessions`).
2. **Seat the table:** tap a + on the six-seat table to add each player, tap a player to give them the button, set the blinds, and deal. After that the button moves by itself each hand.
3. **Log each action in turn.** The tracker knows whose turn it is, what they owe and what is in the pot, so you only enter bet sizes. It asks for the flop, turn and river when the betting closes, and handles all-ins and side pots.
4. **Check the read.** When an opponent bets or raises:
   - the **latest read** panel shows that bet's estimate and the reasons behind it, or says no single factor moved it much;
   - each bet in the **This hand** list keeps its own badge, which you can tap for the reasons.
5. **Optional face read:** turn the camera on, choose who it is pointed at, and calibrate their relaxed face for 10 seconds. Each bet they make then carries their recent expression changes. The video is processed in your browser and never recorded or uploaded; only derived scores are sent.
6. **Pay the pot.** At the end of the hand, enter any cards that were shown and confirm who won. Shown cards are what label a player's bets as bluffs or value bets, and fill their profile.

Other pages:

- **Opponents:** each player's bluff rate, how readable they are, and the tells that showed up.
- **Insights:** how often the reads held up, which signals pointed the right way, and your own play.
- **Settings:** show reads as percentages or as low, medium and high; set starting blinds; choose a camera; or delete all your tracker data.

## How a read is scored

`api/_lib/scoring.js` combines features of the bet and board, the opponent's earlier bluff rate and the browser's face score as log-odds.

- Most statistics weights (`api/_lib/statisticsWeights.js`) were fitted on public hand histories; a few, and the face weighting, are hand-set. See [backend/training/README.md](backend/training/README.md) to refit them.
- The estimate is **uncalibrated**. It is not a probability, even when shown as a percentage.
- A bet is labelled a bluff or value bet by a simple hand-strength rule (`api/_lib/bluffRule.js`) applied to shown cards. It is a working definition that needs team sign-off before the labels are used for training.
- Bets by players who never showed their cards stay unlabelled.

## Limits

- Stack sizes aren't tracked, so mark a bet or call as all in yourself.
- Straddles aren't supported.
- Each user sees only their own sessions and opponents.

## Design prototypes

Three ways of showing the live read were compared:

| Version | What it explores | Status |
|---|---|---|
| Badge in the hand list | A read attached to each action, reasons on tap | Kept |
| Spotlight | One large read for the latest bet, reasons always shown | Chosen and merged ([PROTOTYPE.md](PROTOTYPE.md)) |
| Read board | One row per opponent, comparing reads and trends | Not merged (branch [`prototype/parallel-b-read-board`](https://github.com/ucla-cs188-fall26/poker-cheaters/tree/prototype/parallel-b-read-board)) |

## The Python backend

`backend/` holds two separate things:

- **Training scripts** (`backend/training/statistics/`), which are in use. They are run by hand to fit the weights the tracker scores with, and write them to `api/_lib/statisticsWeights.js`. See [backend/training/README.md](backend/training/README.md).
- **A FastAPI prediction service** (`backend/app/`), which the app doesn't use. It is not deployed or called, and is kept for later prediction and ML work.

Live multiplayer rooms were once started on this service (`f0fc29a`) and later removed (`49a9b0a`).

To run the prediction service, you also need Docker and Python 3.12 or 3.13:

```sh
docker compose up -d --wait            # start Postgres

cd backend
python3.13 -m venv .venv               # or python3.12
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pip install -e ".[dev]"                # add facial or speech to install those models' libraries
alembic upgrade head
uvicorn app.main:app --reload
pytest                                 # tests
```

API docs are at http://localhost:8000/docs.

## Before collecting data

- **Agree on what a bluff is** before using any labels, since hands that don't reach showdown have no cards to check.
- **Get consent.** Faces are biometric data, so everyone on camera must agree, and you should ask the instructor whether collecting a dataset needs IRB review.
- **Keep it to research and demos.** Using this in real-money games would likely break the rules.
