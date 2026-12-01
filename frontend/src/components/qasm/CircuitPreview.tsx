import type { ValidateResponse } from '../../api/types'
import type { RequestState } from '../../hooks/useDebouncedRequest'
import CircuitDiagram from '../circuit/CircuitDiagram'
import { summarize } from '../circuit/summarize'
import Loading from '../ui/Loading'
import './qasm.css'

export default function CircuitPreview({ idle, loading, response, failure }: RequestState<ValidateResponse>) {
  const circuit = response?.ok ? response.circuit : null

  if (circuit && !failure) {
    return (
      // Dimmed while the drawing still shows older text.
      <div className={loading ? 'preview-outdated' : undefined} aria-busy={loading}>
        <CircuitDiagram circuit={circuit} label={`Preview: ${summarize(circuit)}`} />
        <p className="preview-message">{summarize(circuit)}.</p>
      </div>
    )
  }

  if (!idle && loading && !response && !failure) return <Loading text="Checking your circuit..." />

  let message = 'Fix the errors above to see the preview.'
  if (idle) message = 'Type gates or paste QASM to see the preview.'
  else if (failure) message = 'The preview is not available.'
  return <p className="preview-message">{message}</p>
}
