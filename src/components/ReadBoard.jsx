import { useState } from 'react'
import { getLikelihoodTone } from '../helpers/format.js'
import { readText } from '../helpers/settings.js'
import './ReadBoard.css'

// Prototype B: one row per opponent who has bet this hand, with a dot for every scored bet
// (oldest to newest). Rows are sorted so the player to watch is on top.
function groupByOpponent(actions) {
  const rows = new Map()
  for (const action of actions) {
    if (action.probability === null) continue
    const key = action.opponent_id ?? action.opponent_name
    const row = rows.get(key) ?? { key, name: action.opponent_name, reads: [], reasons: [] }
    row.reads.push(Math.round(action.probability * 100))
    row.reasons = action.reasons ?? [] // The reasoning for the newest bet.
    rows.set(key, row)
  }
  return [...rows.values()]
    .map((row) => ({
      ...row,
      latest: row.reads.at(-1),
      average: Math.round(row.reads.reduce((sum, read) => sum + read, 0) / row.reads.length),
    }))
    .sort((a, b) => b.latest - a.latest)
}

function ReadBoard({ actions }) {
  const [openKey, setOpenKey] = useState(null) // Row whose reasoning is showing.
  const rows = groupByOpponent(actions)
  if (rows.length === 0) {
    return <p className="readboard-empty">Reads for every opponent who bets will line up here.</p>
  }
  return (
    <section className="readboard" aria-label="Reads by opponent">
      <h2 className="readboard-title">Reads this hand</h2>
      <ul className="readboard-list">
        {rows.map((row) => (
          <li className="readboard-item" key={row.key}>
            <button
              className="readboard-row"
              type="button"
              aria-expanded={openKey === row.key}
              onClick={() => setOpenKey(openKey === row.key ? null : row.key)}
            >
              <span className="readboard-name">{row.name}</span>
              <span className="readboard-dots" aria-hidden="true">
                {row.reads.map((read, index) => (
                  <span
                    className={`readboard-dot readboard-${getLikelihoodTone(read)}`}
                    key={index}
                    title={readText(read)}
                    style={{ height: `${8 + read * 0.2}px` }}
                  ></span>
                ))}
              </span>
              <span className={`readboard-latest readboard-${getLikelihoodTone(row.latest)}`}>{readText(row.latest)}</span>
              <span className="readboard-avg">{row.reads.length > 1 ? `avg ${readText(row.average)}` : '1 bet'}</span>
            </button>
            {openKey === row.key && (
              <div className="readboard-why">
                <span className="readboard-why-label">WHY · LATEST BET</span>
                {row.reasons.length > 0 ? (
                  <ul className="readboard-reasons">
                    {row.reasons.map((reason) => (
                      <li key={reason.code || reason.description}>{reason.description}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="readboard-reasons">No single factor moved this read much.</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="readboard-note">Unvalidated estimates, not probabilities. Highest latest read first. Tap a row for why.</p>
    </section>
  )
}

export default ReadBoard
