// "QASM & import" tab (Member 2). Left: the QASM of the chosen algorithm.
// Right: the user's own circuit. Move the blocks below to change the layout.
import type { AlgorithmParams, NoiseSettings } from '../../api/types'
import { useCircuitPreview } from '../../hooks/useCircuitPreview'
import Section from '../ui/Section'
import CircuitPreview from './CircuitPreview'
import ErrorList from './ErrorList'
import ExportPanel from './ExportPanel'
import GateBox from './GateBox'
import ImportBox from './ImportBox'
import { previewRequest, type OwnCircuit } from './ownCircuit'
import RunCircuitPanel, { type CircuitRunState } from './run/RunCircuitPanel'
import './QasmTab.css'

export interface QasmTabState {
  /** The chosen algorithm's inputs, or null while one is invalid. */
  params: AlgorithmParams | null
  numQubits: number
  ownCircuit: OwnCircuit
  onChange: (ownCircuit: OwnCircuit) => void
  noise: NoiseSettings | null
  circuitRun: CircuitRunState
}

export default function QasmTab({ params, numQubits, ownCircuit, onChange, noise, circuitRun }: QasmTabState) {
  const preview = useCircuitPreview(previewRequest(ownCircuit, numQubits))
  // Errors are shown under the box they belong to, once the answer is current.
  const errors = !preview.loading && preview.response && !preview.response.ok ? preview.response.errors : []
  const errorsFor = (source: OwnCircuit['source']) => (ownCircuit.source === source ? errors : [])

  return (
    <div className="qasm-columns">
      <Section title="Circuit (generated QASM)">
        <ExportPanel params={params} />
      </Section>

      <div>
        <Section title="Your own circuit">
          <GateBox text={ownCircuit.gates} numQubits={numQubits} invalid={errorsFor('gates').length > 0}
            onChange={(gates) => onChange({ ...ownCircuit, gates, source: 'gates' })} />
          <ErrorList id="gate-errors" errors={errorsFor('gates')} />
        </Section>
        <Section title="Or paste OpenQASM">
          <ImportBox text={ownCircuit.qasm} invalid={errorsFor('qasm').length > 0}
            onChange={(qasm) => onChange({ ...ownCircuit, qasm, source: 'qasm' })} />
          <ErrorList id="qasm-errors" errors={errorsFor('qasm')} />
        </Section>
        <Section title={`Preview of your ${ownCircuit.source === 'gates' ? 'gate text' : 'QASM'}`}>
          {preview.failure && <p className="error" role="alert">{preview.failure}</p>}
          <CircuitPreview {...preview} />
        </Section>
        <Section title="Run your circuit">
          <RunCircuitPanel expected={ownCircuit.expected}
            onExpectedChange={(expected) => onChange({ ...ownCircuit, expected })}
            noise={noise} circuitReady={!preview.loading && !!preview.response?.ok} state={circuitRun} />
        </Section>
      </div>
    </div>
  )
}
