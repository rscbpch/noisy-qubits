// The collapsible circuit box under the results (Member 2). It draws the circuit
// the API returned for the run, so it matches what was simulated.
import type { Circuit } from '../../api/types'
import CircuitDiagram from '../circuit/CircuitDiagram'
import Collapsible from '../ui/Collapsible'
import Legend from '../ui/Legend'
import './CircuitBox.css'

function summary({ numQubits, ops }: Circuit): string {
  const gates = ops.filter((op) => op.name !== 'barrier' && op.name !== 'measure').length
  return `${numQubits} qubits, ${gates} gates`
}

interface Props {
  /** The circuit of the current result, or null before a run. */
  circuit: Circuit | null
  running: boolean
}

export default function CircuitBox({ circuit, running }: Props) {
  // The fake data has no gates, so there is nothing to draw with it.
  const drawable = circuit && circuit.ops.length > 0 ? circuit : null

  let message = 'Press Run test to see the circuit.'
  if (running) message = 'Running the test...'
  else if (circuit) message = 'The sample data has no circuit. Connect the API to see it.'

  return (
    <Collapsible title="Circuit" note={drawable ? summary(drawable) : undefined}>
      {drawable ? (
        <>
          <CircuitDiagram circuit={drawable} label={`Circuit with ${summary(drawable)}`} />
          <Legend items={[
            { label: 'Gate', color: 'var(--accent)' },
            { label: 'Controlled phase', color: 'var(--controlled)' },
            { label: 'Measurement', color: 'var(--ideal)' },
          ]} />
          <p className="circuit-message">Hover over a gate for details. Scroll sideways for long circuits.</p>
        </>
      ) : (
        <p className="circuit-message">{message}</p>
      )}
    </Collapsible>
  )
}
