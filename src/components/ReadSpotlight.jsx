import AnimatedNumber from './AnimatedNumber.jsx'
import { getLikelihoodTone } from '../helpers/format.js'
import { readText } from '../helpers/settings.js'
import './ReadSpotlight.css'

// Prototype A: one big read for the newest scored bet in the hand, reasons always open.
// Built for a quick glance at the table: a single number, a single player, no clicking.
function ReadSpotlight({ actions }) {
  const latest = [...actions].reverse().find((action) => action.probability !== null)
  if (!latest) {
    return <p className="readspotlight-empty">The read for each bet or raise appears here as you log it.</p>
  }

  const reasons = latest.reasons ?? []
  const percent = Math.round(latest.probability * 100)
  const tone = getLikelihoodTone(percent)
  return (
    <section className={`readspotlight readspotlight-${tone}`} aria-label="Latest read" aria-live="polite">
      <div className="readspotlight-who">
        LATEST READ · <strong>{latest.opponent_name}</strong>
      </div>
      <div className="readspotlight-value">
        <AnimatedNumber value={percent} format={readText} />
      </div>
      <div className="readspotlight-track">
        <div className="readspotlight-fill" style={{ width: `${percent}%` }}></div>
      </div>
      {reasons.length > 0 ? (
        <ul className="readspotlight-reasons">
          {reasons.map((reason) => (
            <li key={reason.code || reason.description}>{reason.description}</li>
          ))}
        </ul>
      ) : (
        <p className="readspotlight-note">No single factor moved this read much.</p>
      )}
      <p className="readspotlight-note">Unvalidated estimate, not a probability.</p>
    </section>
  )
}

export default ReadSpotlight
