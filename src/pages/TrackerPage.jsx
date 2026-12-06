import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import ActionFeed from '../components/ActionFeed.jsx'
import ActionForm from '../components/ActionForm.jsx'
import DealPrompt from '../components/DealPrompt.jsx'
import HandResult from '../components/HandResult.jsx'
import LiveTable from '../components/LiveTable.jsx'
import PageNotice from '../components/PageNotice.jsx'
import ReadSpotlight from '../components/ReadSpotlight.jsx'
import ShowdownPanel from '../components/ShowdownPanel.jsx'
import TableSetup from '../components/TableSetup.jsx'
import TrackerCamera from '../components/TrackerCamera.jsx'
import { formatChips } from '../helpers/cards.js'
import { createFaceCollector } from '../helpers/faceCollector.js'
import { ME } from '../helpers/table.js'
import {
  apiErrorText,
  createOpponent,
  deleteAction,
  endSession,
  getSession,
  listOpponents,
  logAction,
  startHand,
  updateHand,
} from '../helpers/tracker.js'
import './TrackerPage.css'

// The hand being played: the newest one that has not been finished.
function openHand(session) {
  return [...session.hand_list].reverse().find((hand) => !hand.ended_at) ?? null
}

const resultText = (hand) =>
  hand.result
    ? `${hand.result.winners.map((winner) => `${winner.name} won ${formatChips(winner.amount)}`).join(', ')}.`
    : 'Ended without a result.'

// Live tracking for one session. Deal a hand, then log each player's action in turn. The server
// follows the pot, the turn order and the streets, and reads every bet an opponent makes.
function TrackerSession({ sessionId }) {
  const navigate = useNavigate()
  const [collector] = useState(createFaceCollector)

  const [state, setState] = useState({ loading: true, error: null })
  const [session, setSession] = useState(null)
  const [opponents, setOpponents] = useState([])
  const [hand, setHand] = useState(null)
  const [lastHand, setLastHand] = useState(null)
  const [subject, setSubject] = useState('') // Opponent the camera is pointed at.
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState(null)
  const [pageError, setPageError] = useState(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([getSession(sessionId), listOpponents()])
      .then(([detail, profiles]) => {
        if (cancelled) return
        setSession(detail)
        setOpponents(profiles.map((profile) => profile.opponent))
        setHand(openHand(detail))
        setLastHand(detail.hand_list.filter((h) => h.ended_at).at(-1) ?? null)
        setState({ loading: false, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState({ loading: false, error })
      })
    return () => {
      cancelled = true
    }
  }, [sessionId])

  // Runs one server change with the buttons locked, and shows what went wrong if it fails.
  const run = useCallback(async (work) => {
    setBusy(true)
    setPageError(null)
    try {
      return await work()
    } catch (error) {
      setPageError(apiErrorText(error))
      return undefined
    } finally {
      setBusy(false)
    }
  }, [])

  const beginHand = (setup) =>
    run(async () => {
      const created = await startHand(sessionId, setup)
      setHand(created)
      setFormError(null)
      setSession((current) => ({ ...current, hands: created.number }))
    })

  const change = (changes) => run(async () => setHand(await updateHand(hand.id, changes)))

  // With winners the pots are paid. Without, the hand stops with no result.
  const finishHand = (winners) =>
    run(async () => {
      setLastHand(await updateHand(hand.id, { finish: true, winners }))
      setHand(null)
    })

  const closeSession = () =>
    run(async () => {
      if (hand) await updateHand(hand.id, { finish: true })
      await endSession(sessionId)
      navigate(`/sessions/${sessionId}`)
    })

  async function submitAction(fields) {
    setBusy(true)
    setFormError(null)
    try {
      const face = fields.playerId === subject ? collector.summary() : null
      setHand(await logAction({ handId: hand.id, face, ...fields }))
    } catch (error) {
      setFormError(apiErrorText(error))
    } finally {
      setBusy(false)
    }
  }

  // Takes back the newest thing entered: board cards nobody has acted on, or the last action.
  const undo = () =>
    run(async () => {
      const last = hand.actions.at(-1)
      const boardIsNewest = hand.board.length > 0 && last.street !== hand.table.street
      const shorter = hand.board.slice(0, hand.board.length === 3 ? 0 : -1)
      setHand(boardIsNewest ? await updateHand(hand.id, { board: shorter }) : await deleteAction(last.id))
      setFormError(null)
    })

  async function addOpponent(name) {
    try {
      const created = await createOpponent(name)
      setOpponents((current) => [...current, created])
      return created
    } catch (error) {
      return { error: apiErrorText(error) }
    }
  }

  if (state.loading) return <PageNotice kind="loading" />
  if (state.error) {
    const notFound = state.error.response?.status === 404
    return (
      <div className="trackerpage">
        <PageNotice
          kind="error"
          title={notFound ? 'Session not found' : 'Couldn’t load this session'}
          text={notFound ? 'It may have been deleted.' : apiErrorText(state.error)}
          action={{ to: '/sessions', label: 'Back to sessions' }}
        />
      </div>
    )
  }

  const ended = Boolean(session.ended_at)
  const table = hand?.table
  const handOver = table?.phase === 'won' || table?.phase === 'showdown'
  const shownCards = hand ? Object.values(hand.shown).flat() : []
  const seatedOpponents = table ? table.seats.filter((seat) => seat.id !== ME) : []
  return (
    <div className="trackerpage">
      <header className="trackerpage-header">
        <div>
          <div className="trackerpage-eyebrow">TRACKING{hand ? ` · HAND ${hand.number}` : ''}</div>
          <h1 className="trackerpage-title">{session.label || 'Untitled session'}</h1>
        </div>
        <div className="trackerpage-header-actions">
          {hand && (
            <button className="trackerpage-button" type="button" disabled={busy} onClick={() => finishHand()}>
              End hand early
            </button>
          )}
          {!ended && (
            <button className="trackerpage-button trackerpage-danger" type="button" disabled={busy} onClick={closeSession}>
              End session
            </button>
          )}
        </div>
      </header>

      {pageError && (
        <p className="trackerpage-error" role="alert">
          {pageError}
        </p>
      )}

      {ended && (
        <PageNotice
          kind="empty"
          title="This session has ended"
          text="Open the review to see how the reads held up."
          action={{ to: `/sessions/${sessionId}`, label: 'Review session' }}
        />
      )}

      {!ended && hand && !table && (
        <p className="trackerpage-result">
          This hand was started before the tracker followed the pot. End it above, then deal a new one.
        </p>
      )}

      {!ended && !hand && (
        <>
          {lastHand && (
            <p className="trackerpage-result" role="status">
              Hand {lastHand.number}: {resultText(lastHand)}
            </p>
          )}
          <TableSetup
            key={lastHand?.id ?? 'first'}
            opponents={opponents}
            last={lastHand?.setup ?? null}
            handNumber={session.hands + 1}
            onStart={beginHand}
            onAddOpponent={addOpponent}
            busy={busy}
          />
          {session.hands > 0 && (
            <Link className="trackerpage-link" to={`/sessions/${sessionId}`}>
              Review this session so far
            </Link>
          )}
        </>
      )}
      {!ended && table && <LiveTable key={hand.id} hand={hand} onMyCards={(myCards) => change({ myCards })} busy={busy} />}

      {!ended && (
        <div className="trackerpage-layout">
          <div className="trackerpage-side">
            <TrackerCamera
              key="camera"
              collector={collector}
              players={opponents}
              subject={subject}
              onSubject={setSubject}
            />
          </div>

          <div className="trackerpage-main">
            {table && (
              <>
                <ReadSpotlight actions={hand.actions} />
                {table.phase === 'betting' && (
                  <ActionForm
                    key={`${hand.id}-${hand.actions.length}-${hand.board.length}`}
                    table={table}
                    onSubmit={submitAction}
                    busy={busy}
                    error={formError}
                  />
                )}
                {table.phase === 'deal' && (
                  <DealPrompt
                    street={table.nextStreet}
                    used={[...hand.board, ...hand.my_cards, ...shownCards]}
                    onDeal={(cards) => change({ board: [...hand.board, ...cards] })}
                    busy={busy}
                  />
                )}
                {handOver && (
                  <>
                    <HandResult table={table} onFinish={finishHand} busy={busy} />
                    <ShowdownPanel
                      players={seatedOpponents}
                      shown={hand.shown}
                      board={hand.board}
                      myCards={hand.my_cards}
                      onShow={(shown) => change({ shown })}
                      busy={busy}
                    />
                  </>
                )}
                <section className="trackerpage-feed" aria-label="This hand">
                  <div className="trackerpage-feed-head">
                    <h2 className="trackerpage-subtitle">This hand</h2>
                    <button
                      className="trackerpage-button"
                      type="button"
                      disabled={busy || hand.actions.length === 0}
                      onClick={undo}
                    >
                      Undo last
                    </button>
                  </div>
                  <ActionFeed actions={hand.actions} />
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// Keyed by session, so opening a different session starts from a clean slate.
function TrackerPage() {
  const { sessionId } = useParams()
  return <TrackerSession key={sessionId} sessionId={sessionId} />
}

export default TrackerPage
