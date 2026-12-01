// The circuit of the last run (Member 2). It draws the circuit
// the API returned for the run, so it matches what was simulated.
import type { Circuit } from '../../api/types'
import CircuitDiagram from '../circuit/CircuitDiagram'
import { summarize } from '../circuit/summarize'
import Legend from '../ui/Legend'
import Loading from '../ui/Loading'
import './CircuitBox.css'

interface Props {
  /** The circuit of the current result, or null before a run. */
  circuit: Circuit | null
  running: boolean
}

export default function CircuitBox({ circuit, running }: Props) {
  // The fake data has no gates, so there is nothing to draw with it.
  const drawable = circuit && circuit.ops.length > 0 ? circuit : null

  if (running && !drawable) return <Loading text="Running the test..." />

  let message = 'Press Run test to see the circuit.'
  if (circuit) message = 'The sample data has no circuit. Connect the API to see it.'

  if (!drawable) return <p className="circuit-message">{message}</p>

  return (
    <>
      <p className="circuit-message">{summarize(drawable)}.</p>
      <CircuitDiagram circuit={drawable} label={`Circuit with ${summarize(drawable)}`} />
      <Legend items={[
        { label: 'Gate', color: 'var(--accent)' },
        { label: 'Controlled phase', color: 'var(--controlled)' },
        { label: 'Measurement', color: 'var(--ideal)' },
      ]} />
      <p className="circuit-message">Hover over a gate for details. Scroll sideways for long circuits.</p>
    </>
  )
}
