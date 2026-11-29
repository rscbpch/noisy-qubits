import type { GatePreview } from '../../hooks/useGatePreview'
import CircuitDiagram from '../circuit/CircuitDiagram'
import { summarize } from '../circuit/summarize'

export default function CircuitPreview({ empty, loading, response, failure }: GatePreview) {
  const circuit = response?.ok ? response.circuit : null

  if (circuit) {
    return (
      // Dimmed while the drawing still shows older text.
      <div className={loading ? 'preview-outdated' : undefined} aria-busy={loading}>
        <CircuitDiagram circuit={circuit} label={`Preview: ${summarize(circuit)}`} />
        <p className="preview-message">
          {summarize(circuit)}. Preview only: running your own circuit is not available yet.
        </p>
      </div>
    )
  }

  let message = 'Fix the errors above to see the preview.'
  if (empty) message = 'Type a gate to see the preview.'
  else if (loading && !response) message = 'Checking...'
  else if (failure) message = 'The preview is not available.'
  return <p className="preview-message">{message}</p>
}
